'use client'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Shuffle } from 'lucide-react'
import styles from './intro.module.css'
import { pack, type Placement } from './packer'
import { shuffle, mulberry32 } from './rng'
import { ARTIFACTS, WORDS } from './artifacts'
import { ArtifactKind } from '@/lib/gen/content'
import { ArtifactTile } from './artifact-tiles'
import type { WordBlobHandle } from './word-blob'
// Code-split the WebGL blob (pulls in `ogl`, ~40KB) into its own async chunk so
// it stays off the home page's initial JS. React.lazy because it forwards
// the imperative ref WordBlob exposes; it only loads after mount, so the
// ~146KB ogl WebGL lib is fetched on demand, not in the initial HTML.
const WordBlob = lazy(() => import('./word-blob').then((m) => ({ default: m.WordBlob })))
import { HomeEmbed, useReducedMotion } from '@/components/lab/home-embed'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { SiteSearch } from '@/components/search/site-search'

const primaryHrefs = new Set(WORDS.map(word => word.href))

/** Parse a computed `rgb(...)`/`rgba(...)` fill into 0..1 rgb for the GL uniform. */
function parseRGB(css: string): [number, number, number] {
  const m = css.match(/(\d+\.?\d*)/g)
  if (!m || m.length < 3) return [1, 1, 1]
  return [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255]
}

/* Snake-draw timing. The body of each word draws over BODY_DUR at constant
 * (linear) speed; words cascade with a START_STAGGER that is < BODY_DUR so they
 * overlap. Because every monotone step is exactly one cell, the head moves at a
 * constant speed and letter i lands precisely when the head passes its cell:
 *   delay(i) = wordStart + (i / (len-1)) * BODY_DUR.
 * Linear easing on body+head is required to keep the head glued to the letters. */
const BODY_DUR = 760 // ms, time for one word's connector to draw fully
const START_STAGGER = 320 // ms between successive words' starts (overlapping cascade)
const HEAD_LEAD = 70 // ms the head fades in ahead of the first letter

type Latest = { title: string; href: string; image: string } | null

export function GridNav({ latest }: { latest: Latest }) {
  const reducedMotion = useReducedMotion()
  const [dims, setDims] = useState<{ cols: number; rows: number }>({ cols: 5, rows: 4 })
  const [seed, setSeed] = useState(1)
  const [cell, setCell] = useState(84)
  const [mounted, setMounted] = useState(false)
  const [blobNeeded, setBlobNeeded] = useState(false)
  const contents = useRef<HTMLElement>(null)

  useEffect(() => {
    const sections = Array.from(contents.current?.querySelectorAll('a') ?? [], link => link.hash)
    const { hash } = window.location
    // Chromium and WebKit may follow the fragment again on Back when the
    // streamed content replaces the loading screen. Keep the offset per entry.
    function rememberPosition() {
      const { hash } = window.location
      if (!sections.includes(hash)) return
      history.replaceState({ ...history.state, homeSection: { hash, top: window.scrollY } }, '')
    }
    // In-app links leave the document alive, so pagehide won't fire.
    function onLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (link instanceof HTMLAnchorElement && link.pathname !== window.location.pathname) rememberPosition()
    }
    document.addEventListener('click', onLink, true)
    window.addEventListener('pagehide', rememberPosition)
    const frame = requestAnimationFrame(() => {
      if (!sections.includes(hash) || hash !== window.location.hash) return
      const saved = history.state?.homeSection
      if (saved?.hash === hash && Number.isFinite(saved.top)) {
        window.scrollTo({ top: saved.top, behavior: 'instant' })
        return
      }
      // A cold load can miss a heading while the streamed main is hidden.
      const navigation = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
      if ((navigation && navigation.type !== 'navigate') || window.scrollY !== 0) return
      const target = document.getElementById(hash.slice(1))
      if (target && target.getBoundingClientRect().top >= window.innerHeight) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    })
    return () => {
      document.removeEventListener('click', onLink, true)
      window.removeEventListener('pagehide', rememberPosition)
      cancelAnimationFrame(frame)
    }
  }, [])

  // Effect chosen from the same seed so SSR/first-paint never read it (gated by
  // `mounted`). When the mount effect flips seed + mounted, this re-derives and
  // the doodle tile swaps in a live mini-embed.
  const embed = LAB_DEMO_EFFECTS[Math.floor(mulberry32(seed + 7)() * LAB_DEMO_EFFECTS.length)]

  useEffect(() => {
    setMounted(true)
    setSeed(Math.floor(Math.random() * 1e9))
    function fit() {
      const w = window.innerWidth, h = window.innerHeight
      const narrow = w < 560
      const cols = narrow ? 4 : 5
      const rows = narrow ? 5 : 4
      const availW = Math.min(w - 32, 590)
      const availH = Math.min(h * .75, 560)
      const PAD_FRAC = 0.5
      const CELL_MIN = 62, CELL_MAX = 220
      const raw = Math.min(availW / (cols + PAD_FRAC * 2), availH / (rows + PAD_FRAC * 2))
      const c = Math.max(CELL_MIN, Math.min(CELL_MAX, Math.floor(raw)))
      setDims({ cols, rows }); setCell(c)
    }
    fit()
    // rAF-throttled (not debounced) so the grid tracks the window live while it's
    // being dragged, at most once per frame. Cheap now that resize reuses the GL
    // context (placement is memoised; only cell/cols/rows recompute).
    let raf = 0
    const onResize = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fit() }) }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); if (raf) cancelAnimationFrame(raf) }
  }, [])

  const { cols, rows } = dims
  const PAD = cell * 0.5
  const W = cols * cell + PAD * 2, H = rows * cell + PAD * 2
  const cx = (c: number) => PAD + c * cell + cell / 2
  const cy = (r: number) => PAD + r * cell + cell / 2

  // Connector path through the centres of a word's cells (monotone right/down).
  const connectorD = (path: [number, number][]) =>
    path.map(([c, r], i) => `${i === 0 ? 'M' : 'L'}${cx(c)} ${cy(r)}`).join(' ')

  const blobRef = useRef<WordBlobHandle>(null)
  const pendingBlobRef = useRef<{ mask: HTMLCanvasElement; rgb: [number, number, number]; shape: number } | null>(null)
  const attachBlobRef = (handle: WordBlobHandle | null) => {
    blobRef.current = handle
    if (handle && pendingBlobRef.current) {
      const { mask, rgb, shape } = pendingBlobRef.current
      pendingBlobRef.current = null
      handle.setActive(mask, rgb, shape)
    }
  }

  const placement = useMemo<Placement | null>(() => {
    let p: Placement | null = null
    for (let s = seed; !p && s < seed + 80; s++) p = pack(cols, rows, WORDS, s)
    return p
  }, [cols, rows, seed])
  if (!placement) return null

  const occ = new Set(Object.values(placement).flat().map(([c, r]) => `${c},${r}`))
  const gaps: [number, number][] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!occ.has(`${c},${r}`)) gaps.push([c, r])

  // Drives the shared WebGL blob behind the words. On hover/focus we render the
  // word's actual glyphs into a soft mask canvas (so the blob follows the text
  // shape) and pass it + the section accent (resolved from the live computed fill,
  // so it tracks the theme) to the shader.
  const activateBlob = (el: Element, shape: number) => {
    const texts = Array.from(el.querySelectorAll('text'))
    if (!texts.length) return
    const cs = getComputedStyle(texts[0])
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const mask = document.createElement('canvas')
    mask.width = Math.round(W * dpr)
    mask.height = Math.round(H * dpr)
    const c = mask.getContext('2d')
    if (!c) return
    c.scale(dpr, dpr)
    c.font = `${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff'
    c.strokeStyle = '#fff'
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = cell * 0.92
    // Blur dilates everything into ONE wide connected region covering the segment.
    c.filter = `blur(${Math.max(4, cell * 0.26)}px)`
    const pts = texts.map((t) => [parseFloat(t.getAttribute('x') || '0'), parseFloat(t.getAttribute('y') || '0')] as const)
    // Thick polyline through the letter cells (consecutive = the word's path) joins
    // the glyphs into a continuous shape; the glyph fills bulge it at each letter.
    c.beginPath()
    pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
    c.stroke()
    texts.forEach((t, i) => c.fillText(t.textContent || '', pts[i][0], pts[i][1]))
    const rgb = parseRGB(cs.fill)
    if (blobRef.current) {
      blobRef.current.setActive(mask, rgb, shape)
    } else {
      pendingBlobRef.current = { mask, rgb, shape }
      setBlobNeeded(true)
    }
  }

  const rng = mulberry32(seed)
  // Resolve the latest post before excluding destinations already in the grid.
  const tiles = ARTIFACTS.map((a) =>
    a.id === 'latest' && latest
      ? {
          ...a, link: latest.href, label: `Latest post: ${latest.title}`,
          kind: latest.image ? ArtifactKind.IMAGE : a.kind, image: latest.image,
        }
      : a,
  ).filter(a => !primaryHrefs.has(a.link))
  // Reserve one gap for the live thumbnail, and randomise its location too.
  const picks = shuffle(tiles, rng).slice(0, gaps.length)
  const live = tiles.find(a => a.id === 'doodle')
  if (live && picks.length && !picks.includes(live)) picks[Math.floor(rng() * picks.length)] = live

  return (
    <section className={styles.intro}>
      <div className={styles.contents}>
        <nav ref={contents} aria-label="On this page">
          <a href="#projects-heading"><span aria-hidden>01</span>Projects</a>
          <a href="#latest-writing-heading"><span aria-hidden>02</span>Writing</a>
          <a href="#from-the-lab-heading"><span aria-hidden>03</span>Lab</a>
          <a href="#elsewhere-heading"><span aria-hidden>04</span>Elsewhere</a>
        </nav>
        <SiteSearch />
        <ThemeToggle variant="editorial" />
      </div>
      <header>
        <h1>Ben Ebsworth</h1>
        <p>I’m a software engineer in Melbourne. I build cloud platforms and write about how they work.</p>
      </header>
      <div className={styles.figure}>
      {/* Reserve both grid orientations before hydration. The SVG viewBox and
          WebGL buffer keep their own resolution independent of this CSS size. */}
      <div className={`${styles.diagram} relative font-mono`}>
      {/* Shared GPU blob, behind the SVG. Deferred until first word hover/focus
          so ogl WebGL never loads during initial homepage paint. */}
      {mounted && blobNeeded && (
        <Suspense fallback={null}>
          <WordBlob ref={attachBlobRef} width={W} height={H} className="absolute inset-0" />
        </Suspense>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="navigation" aria-label="Primary" className="relative block h-full w-full">
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => (
            <circle key={`${c}-${r}`} cx={cx(c)} cy={cy(r)} r={Math.max(1.6, cell * 0.024)} fill="var(--color-dot)" opacity={0.5} />
          )),
        )}
        {WORDS.map((w, order) => {
          const path = placement![w.key]
          const accent = w.accent
          const wordStart = order * START_STAGGER
          const len = path.length
          // Per-letter delay: the head crosses the word over BODY_DUR at constant
          // speed, so letter i settles exactly as the head passes its cell.
          const letterDelay = (i: number) =>
            wordStart + (len > 1 ? (i / (len - 1)) * BODY_DUR : 0)
          const d = connectorD(path)
          return (
            // Re-key by seed so a re-roll remounts the group and replays the draw.
            <Link key={`${w.key}-${seed}`} href={w.href} prefetch={false} aria-label={w.key}
              className="no-underline"
              onMouseEnter={(e) => activateBlob(e.currentTarget, w.shape)}
              onMouseLeave={() => { pendingBlobRef.current = null; blobRef.current?.clear() }}
              onFocus={(e) => activateBlob(e.currentTarget, w.shape)}
              onBlur={() => { pendingBlobRef.current = null; blobRef.current?.clear() }}>
              <g className="word">
                {/* Persistent connector "snake body": draws in, then stays as the
                    structural line linking the letters; brightens on hover/focus. */}
                <path
                  d={d}
                  pathLength={1}
                  className="snake-body motion-safe:animate-[snakedraw_linear_backwards]"
                  stroke={accent}
                  strokeWidth={Math.max(2, cell * 0.05)}
                  style={{ animationDuration: `${BODY_DUR}ms`, animationDelay: `${wordStart}ms` }}
                />
                {/* Bright comet head riding the same retracting dash offset, so it
                    stays glued to the draw front. Decorative → skip under reduced
                    motion (would otherwise leave a static dash at the path end). */}
                {!reducedMotion && (
                  <path
                    d={d}
                    pathLength={1}
                    className="snake-head motion-safe:animate-[snakehead_linear_backwards]"
                    stroke={accent}
                    strokeWidth={Math.max(3, cell * 0.08)}
                    strokeDasharray="0.06 0.94"
                    style={{
                      animationDuration: `${BODY_DUR}ms`,
                      animationDelay: `${Math.max(0, wordStart - HEAD_LEAD)}ms`,
                      filter: `drop-shadow(0 0 ${Math.max(4, cell * 0.09)}px ${accent})`,
                    }}
                  />
                )}
                {path.map(([c, r], i) => (
                  <text key={i} x={cx(c)} y={cy(r)} textAnchor="middle" dominantBaseline="central"
                    fill={accent} fontWeight={700} fontSize={Math.round(cell * 0.46)}
                    className="motion-safe:animate-[glyphsettle_.2s_ease-out_backwards]"
                    style={{ animationDelay: `${letterDelay(i)}ms` }}>{w.text[i]}</text>
                ))}
              </g>
            </Link>
          )
        })}
        {gaps.map(([c, r], i) => {
          const a = picks[i]; if (!a) return null
          const external = a.link.startsWith('http')
          // Lab artifact: after mount, render a live mini-embed via foreignObject
          // and link to the chosen effect's detail page. Before mount (SSR + first
          // paint) it falls through to the static ArtifactTile (ANIM glyph) below,
          // so there is no hydration mismatch and a graceful no-canvas fallback.
          if (a.id === 'doodle' && mounted) {
            const s = cell * 0.84
            const x = cx(c) - s / 2, y = cy(r) - s / 2, rad = s * 0.16
            return (
              <Link key={i} href={`/lab/${embed.slug}/`} aria-label={`Open lab: ${embed.title}`} prefetch={false} className="no-underline">
                <g className="group cursor-pointer">
                  <rect x={x} y={y} width={s} height={s} rx={rad} className="fill-[var(--color-surface)] stroke-[var(--color-border)] [stroke-width:1.5] transition group-hover:stroke-[var(--color-muted)]" />
                  <foreignObject x={x} y={y} width={s} height={s}>
                    <div style={{ position:'relative', width: '100%', height: '100%', borderRadius: `${rad}px`, overflow: 'hidden' }}>
                      <HomeEmbed key={embed.slug} entry={embed} tiny paused={reducedMotion} />
                    </div>
                  </foreignObject>
                </g>
              </Link>
            )
          }
          const inner = <ArtifactTile artifact={a} cx={cx(c)} cy={cy(r)} cell={cell} reducedMotion={reducedMotion} />
          return external
            ? <a key={i} href={a.link} target="_blank" rel="noreferrer" aria-label={a.label} className="no-underline">{inner}</a>
            : <Link key={i} href={a.link} prefetch={false} aria-label={a.label} className="no-underline">{inner}</Link>
        })}
      </svg>
      </div>
      <button type="button" onClick={() => setSeed(Math.floor(Math.random() * 1e9))} className={styles.shuffle}>
        <Shuffle size={15} aria-hidden /> Shuffle grid
      </button>
      </div>
    </section>
  )
}
