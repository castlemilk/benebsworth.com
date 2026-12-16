'use client'

import React, { useMemo, useRef, useState } from 'react'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import styles from './flame-chart.module.css'
import flameDataRaw from './flame-chart-data.json'

export type FlameNode = {
  n: string
  v: number
  s?: number
  c?: string
  k?: FlameNode[]
}

export type FlameProfileInput = {
  id?: string
  label: string
  dataset?: string
  tree?: FlameNode
  unit?: string
  badge?: string
  badgeTone?: 'win' | 'warn' | 'neutral'
  metric?: string
}

type FlameDatasetEntry = {
  unit: string
  tree: FlameNode
}

const FLAME_DATA = flameDataRaw as Record<string, FlameDatasetEntry>

type CatStyle = {
  label: string
  fill: string
  stroke: string
}

const FLAME_CATS: Record<string, CatStyle> = {
  net: { label: 'VirtioNet', fill: '#225faf', stroke: '#2563eb' },
  fs: { label: 'VirtioFs', fill: '#096b53', stroke: '#059669' },
  hvf: { label: 'HVF / vCPU', fill: '#5348ab', stroke: '#4f46e5' },
  cache: { label: 'Caches', fill: '#94500c', stroke: '#b45309' },
  runtime: { label: 'Lock / Mem / GC', fill: '#ae393e', stroke: '#dc2626' },
  kernel: { label: 'Kernel / Syscall', fill: '#19647c', stroke: '#0284c7' },
  other: { label: 'Other', fill: '#506075', stroke: '#475569' },
}

const CAT_ORDER = ['net', 'fs', 'hvf', 'cache', 'runtime', 'kernel', 'other'] as const

type LayoutRect = {
  node: FlameNode
  x: number
  y: number
  w: number
  depth: number
}

function maxDepthOf(node: FlameNode, depth = 0): number {
  const kids = node.k
  if (!kids || kids.length === 0) return depth
  let best = depth
  for (const ch of kids) {
    const d = maxDepthOf(ch, depth + 1)
    if (d > best) best = d
  }
  return best
}

function collectCats(node: FlameNode, out: Set<string>) {
  if (node.c && FLAME_CATS[node.c]) out.add(node.c)
  if (node.k) {
    for (const ch of node.k) collectCats(ch, out)
  }
}

function sumMatched(node: FlameNode, query: string): number {
  if (node.n.toLowerCase().includes(query)) return node.v
  if (!node.k) return 0
  let total = 0
  for (const ch of node.k) total += sumMatched(ch, query)
  return total
}

function layoutFrames(root: FlameNode, denom: number, width: number, rowH: number, gap: number): LayoutRect[] {
  const out: LayoutRect[] = []
  function walk(n: FlameNode, x: number, depth: number) {
    const w = denom > 0 ? (n.v / denom) * width : 0
    if (w < 1.2) return
    out.push({ node: n, x, y: depth * (rowH + gap), w, depth })
    if (n.k && n.k.length > 0) {
      let cx = x
      for (const ch of n.k) {
        const cw = denom > 0 ? (ch.v / denom) * width : 0
        walk(ch, cx, depth + 1)
        cx += cw
      }
    }
  }
  walk(root, 0, 0)
  return out
}

function shortLabel(name: string, widthPx: number): string {
  const maxChars = Math.floor((widthPx - 10) / 7.8)
  if (maxChars < 4) return ''
  if (name.length <= maxChars) return name
  return `${name.slice(0, maxChars - 1)}\u2026`
}

type TipState = {
  node: FlameNode
  anchorX: number
  anchorY: number
}

export function FlameChart({
  title,
  subtitle,
  footer,
  profiles = [],
  defaultIndex = 0,
  searchPlaceholder = 'Filter frames (e.g. memmove, mutex, WalkDir)...',
}: {
  title: string
  subtitle?: string
  footer?: string
  profiles: FlameProfileInput[]
  defaultIndex?: number
  searchPlaceholder?: string
}) {
  const resolved = useMemo(() => {
    return profiles
      .map((p, idx) => {
        const entry = p.dataset ? FLAME_DATA[p.dataset] : undefined
        const tree = p.tree ?? entry?.tree
        const unit = p.unit ?? entry?.unit ?? 'samples'
        if (!tree) return null
        return {
          id: p.id ?? `p-${idx}`,
          label: p.label,
          badge: p.badge,
          badgeTone: p.badgeTone ?? 'neutral',
          metric: p.metric,
          unit,
          tree,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [profiles])

  const [profileIdx, setProfileIdx] = useState(() =>
    Math.min(Math.max(0, defaultIndex), Math.max(0, resolved.length - 1)),
  )
  const [zoomNode, setZoomNode] = useState<FlameNode | null>(null)
  const [query, setQuery] = useState('')
  const [proportional, setProportional] = useState(false)
  const [tip, setTip] = useState<TipState | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)

  const active = resolved[profileIdx] ?? resolved[0]
  // Lay out frames in CSS pixels. Scaling a desktop viewBox down to a phone
  // would also shrink its labels and the rows people need to tap.
  const [width, setWidth] = useState(640)
  const [vertical, setVertical] = useState(false)
  React.useEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width <= 0) return
      setWidth(Math.round(entry.contentRect.width))
      // Match the container query, even for an embed in a narrow desktop column.
      setVertical(stage.clientWidth <= 34 * parseFloat(getComputedStyle(document.documentElement).fontSize))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [active?.id])
  const ROW_H = 27
  const GAP = 2
  const baselineTotal = resolved[0]?.tree.v || 1
  const profileTotal = active?.tree.v || 1
  const root = zoomNode ?? active?.tree ?? null
  const denom = root
    ? zoomNode
      ? root.v
      : proportional
        ? Math.max(baselineTotal, profileTotal)
        : profileTotal
    : 1

  const maxDepth = useMemo(() => {
    if (resolved.length === 0) return 0
    return Math.max(...resolved.map((p) => maxDepthOf(p.tree, 0)))
  }, [resolved])

  const curDepth = root ? Math.max(maxDepth, maxDepthOf(root, 0)) : maxDepth
  const svgH = (curDepth + 1) * (ROW_H + GAP) + 6

  const rects = useMemo(() => (root ? layoutFrames(root, denom, width, ROW_H, GAP) : []), [root, denom, width])

  const trimmedQuery = query.trim().toLowerCase()
  // Include tiny frames omitted from the plot so keyboard and touch users
  // can inspect every call, even when the frame would be under one pixel.
  const calls = useMemo(() => {
    const rows: FlameNode[] = []
    function add(node: FlameNode) {
      if (!trimmedQuery || node.n.toLowerCase().includes(trimmedQuery)) rows.push(node)
      node.k?.forEach(add)
    }
    if (active) add(active.tree)
    return rows
  }, [active, trimmedQuery])

  const presentCats = useMemo(() => {
    const s = new Set<string>()
    for (const p of resolved) collectCats(p.tree, s)
    return CAT_ORDER.filter((c) => s.has(c))
  }, [resolved])

  const matchedPct = useMemo(() => {
    if (!trimmedQuery || !active) return null
    const mv = sumMatched(active.tree, trimmedQuery)
    return ((mv / profileTotal) * 100).toFixed(1)
  }, [active, trimmedQuery, profileTotal])

  if (!active || !root) return null

  const renderTooltip = () => {
    if (!tip) return null
    const stageW = stageRef.current?.clientWidth ?? 640
    const stageH = stageRef.current?.clientHeight ?? 240
    const estW = Math.min(268, stageW - 20)
    const estH = zoomNode ? 132 : 112
    const px = tip.anchorX * stageW
    const py = tip.anchorY * stageH
    const left = Math.max(10, Math.min(stageW - estW - 10, px - estW / 2))
    const above = py - estH - 14
    const top = above >= 8 ? above : Math.max(8, Math.min(stageH - estH - 8, py + 20))

    const n = tip.node
    const cat = FLAME_CATS[n.c ?? 'other'] ?? FLAME_CATS.other
    const pctTotal = ((n.v / profileTotal) * 100).toFixed(1)
    const selfVal = n.s ?? 0
    const selfPct = ((selfVal / profileTotal) * 100).toFixed(1)
    const badgeCls = n.c === 'runtime' ? 'bg-[#f87171]/20 text-[#fca5a5]' : 'bg-[#00e0b8]/20 text-[#5ff7d9]'

    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute top-0 left-0 z-20 w-[268px] max-w-[calc(100%-20px)] rounded-xl border border-white/15 bg-[#121218]/95 px-3 py-2.5 text-[#ececf0] shadow-2xl backdrop-blur-md transition-transform duration-100"
        style={{ transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)` }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="break-all font-mono text-[0.7rem] font-semibold leading-snug text-white">{n.n}</span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[0.62rem] font-semibold tabular-nums ${badgeCls}`}
          >
            {pctTotal}%
          </span>
        </div>
        <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 font-sans text-[0.72rem] text-[#b4b4c0]">
              <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: cat.fill }} />
              <span>Inclusive</span>
            </span>
            <span className="font-mono text-[0.7rem] font-semibold tabular-nums text-white">
              {n.v.toLocaleString('en-US')} {active.unit} ({pctTotal}%)
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 font-sans text-[0.72rem] text-[#b4b4c0]">
              <span className="h-2 w-2 shrink-0 rounded-[2px] bg-white/35" />
              <span>Self</span>
            </span>
            <span className="font-mono text-[0.7rem] tabular-nums text-[#d4d4de]">
              {selfVal.toLocaleString('en-US')} {active.unit} ({selfPct}%)
            </span>
          </div>
          {zoomNode && (
            <div className="flex items-center justify-between gap-3 font-mono text-[0.64rem] text-[#9b9ba8]">
              <span>Share of zoom</span>
              <span className="text-[#d4d4de]">{((n.v / Math.max(root.v, 1)) * 100).toFixed(1)}%</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 font-mono text-[0.64rem] text-[#9b9ba8]">
            <span>{cat.label}</span>
            <span>Click frame to zoom</span>
          </div>
        </div>
      </div>
    )
  }

  const panel = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-surface px-4 py-2 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setZoomNode(null)
              setTip(null)
            }}
            placeholder="Filter frames"
            title={searchPlaceholder}
            aria-label="Filter flamechart frames"
            className="min-h-11 w-60 max-w-full rounded-md border border-[var(--color-border)] bg-surface-2/60 px-2.5 py-1 font-sans text-base text-fg placeholder:text-muted focus:border-[var(--color-blog)] focus:outline-none"
          />
          {matchedPct !== null && (
            <span className="rounded-full bg-[var(--color-blog)]/15 px-2.5 py-0.5 font-sans text-sm font-semibold tabular-nums text-fg">
              Matched: {matchedPct}%
            </span>
          )}
          {zoomNode && (
            <button
              type="button"
              onClick={() => {
                setZoomNode(null)
                setTip(null)
              }}
              className="min-h-11 rounded-md border border-[var(--color-blog)] bg-[var(--color-blog)]/12 px-2.5 py-1 font-sans text-sm font-medium text-fg transition-colors hover:bg-[var(--color-blog)]/20"
            >
              Reset zoom
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {resolved.length > 1 && (
            <button
              type="button"
              aria-pressed={proportional}
              onClick={() => {
                setProportional((v) => !v)
                setZoomNode(null)
                setTip(null)
              }}
              title="Scale total bar width relative to baseline total CPU samples"
              className={`min-h-11 rounded-md border px-2.5 py-1 font-sans text-sm transition-colors ${
                proportional
                  ? 'border-[var(--color-blog)] bg-[var(--color-blog)]/12 font-semibold text-fg'
                  : 'border-[var(--color-border)] bg-surface-2/50 text-fg/80 hover:border-[var(--color-muted)]'
              }`}
            >
              {proportional ? 'Scale: Proportional CPU' : 'Scale: Fill 100%'}
            </button>
          )}
          <span className="font-sans text-sm tabular-nums text-muted">
            {zoomNode ? `Zoom ${((root.v / profileTotal) * 100).toFixed(1)}% of ` : ''}
            {active.metric ?? `${profileTotal.toLocaleString('en-US')} ${active.unit}`}
          </span>
        </div>
      </div>

      <div ref={stageRef} className="relative px-3 py-3 sm:px-4" onPointerLeave={() => setTip(null)}>
        <svg
          viewBox={`0 0 ${width} ${svgH}`}
          height={svgH}
          preserveAspectRatio="none"
          role="img"
          aria-label={title}
          className="block w-full select-none"
        >
          {proportional && !zoomNode && profileTotal < denom && (
            <rect
              x={0}
              y={0}
              width={width}
              height={ROW_H}
              rx={3}
              fill="var(--color-surface-2, rgba(128,128,128,0.12))"
              stroke="var(--color-border)"
              strokeDasharray="3 3"
            />
          )}
          {rects.map((it, idx) => {
            const n = it.node
            const cat = FLAME_CATS[n.c ?? 'other'] ?? FLAME_CATS.other
            const matched = trimmedQuery ? n.n.toLowerCase().includes(trimmedQuery) : false
            const dimmed = Boolean(trimmedQuery && !matched)
            const lbl = shortLabel(n.n, it.w)

            return (
              <g
                key={`${idx}-${n.n}-${it.depth}`}
                className="cursor-pointer transition-opacity duration-100"
                style={{ opacity: dimmed ? 0.22 : 1 }}
                onPointerEnter={() =>
                  setTip({
                    node: n,
                    anchorX: (it.x + it.w / 2) / width,
                    anchorY: (it.y + ROW_H / 2) / svgH,
                  })
                }
                onClick={() => {
                  setZoomNode(n === active.tree ? null : n)
                  setTip(null)
                }}
              >
                <rect
                  x={it.x.toFixed(1)}
                  y={it.y}
                  width={Math.max(1, it.w - 1).toFixed(1)}
                  height={ROW_H}
                  rx={3}
                  fill={cat.fill}
                  stroke={matched ? '#ffffff' : cat.stroke}
                  strokeWidth={matched ? 1.5 : 0.75}
                />
                {lbl && (
                  <text
                    x={(it.x + 5).toFixed(1)}
                    y={it.y + ROW_H / 2 + 3.5}
                    className="pointer-events-none fill-white font-mono text-[12px] font-medium"
                  >
                    {lbl}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {renderTooltip()}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-surface px-4 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          {presentCats.map((key) => (
            <span key={key} className="inline-flex items-center gap-1.5 font-sans text-xs text-muted">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: FLAME_CATS[key].fill }} />
              {FLAME_CATS[key].label}
            </span>
          ))}
        </div>
        <span className="font-sans text-xs text-muted">Choose a frame to zoom in.</span>
      </div>

      <details className={styles.values}>
        <summary>
          Frame values · {calls.length} {calls.length === 1 ? 'frame' : 'frames'} ({active.unit})
        </summary>
        <div>
          <table aria-label={`Frame values in ${active.unit}`}>
            <thead>
              <tr>
                <th scope="col">Frame</th>
                <th scope="col">Total</th>
                <th scope="col">Self</th>
              </tr>
            </thead>
            <tbody>
              {calls.length === 0 && (
                <tr>
                  <td colSpan={3}>No frames match this filter.</td>
                </tr>
              )}
              {calls.map((call, i) => (
                <tr key={`${call.n}-${i}`}>
                  <th scope="row">
                    <button
                      type="button"
                      aria-pressed={call === root}
                      onClick={() => {
                        setZoomNode(call === root || call === active.tree ? null : call)
                        setTip(null)
                      }}
                    >
                      {call.n}
                    </button>
                  </th>
                  <td>{call.v.toLocaleString('en-US')}</td>
                  <td>{(call.s ?? 0).toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )

  return (
    <figure className={`not-prose ${styles.chart}`}>
      <figcaption>
        <div className={styles.title}>{title}</div>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </figcaption>
      {resolved.length === 1 ? (
        panel
      ) : (
        <Tabs
          orientation={vertical ? 'vertical' : 'horizontal'}
          value={active.id}
          onValueChange={(id) => {
            const next = resolved.findIndex((profile) => profile.id === id)
            if (next < 0) return
            setProfileIdx(next)
            setZoomNode(null)
            setTip(null)
          }}
        >
          <TabsList className={styles.snapshots} aria-label="Profile snapshots">
            {resolved.map((profile) => (
              <TabsTab key={profile.id} value={profile.id} className={styles.snapshot}>
                <span>{profile.label}</span>
                {profile.badge && <strong data-tone={profile.badgeTone}>{profile.badge}</strong>}
              </TabsTab>
            ))}
          </TabsList>
          {resolved.map((profile) => (
            <TabsPanel key={profile.id} value={profile.id}>
              {profile === active && panel}
            </TabsPanel>
          ))}
        </Tabs>
      )}

      {footer && (
        <div className="border-t border-[var(--color-border)] px-4 py-3 font-sans text-sm leading-relaxed text-muted sm:px-5">
          {footer}
        </div>
      )}
    </figure>
  )
}
