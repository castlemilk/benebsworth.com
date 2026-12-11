'use client'

import React, { useMemo, useRef, useState } from 'react'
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
  net: { label: 'VirtioNet', fill: '#3b82f6', stroke: '#2563eb' },
  fs: { label: 'VirtioFs', fill: '#10b981', stroke: '#059669' },
  hvf: { label: 'HVF / vCPU', fill: '#6366f1', stroke: '#4f46e5' },
  cache: { label: 'Caches', fill: '#d97706', stroke: '#b45309' },
  runtime: { label: 'Lock / Mem / GC', fill: '#ef4444', stroke: '#dc2626' },
  kernel: { label: 'Kernel / Syscall', fill: '#0ea5e9', stroke: '#0284c7' },
  other: { label: 'Other', fill: '#64748b', stroke: '#475569' },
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

function layoutFrames(
  root: FlameNode,
  denom: number,
  width: number,
  rowH: number,
  gap: number,
): LayoutRect[] {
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
  const maxChars = Math.floor((widthPx - 10) / 6.3)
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
  const W = 740
  const ROW_H = 22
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

  const rects = useMemo(
    () => (root ? layoutFrames(root, denom, W, ROW_H, GAP) : []),
    [root, denom],
  )

  const presentCats = useMemo(() => {
    const s = new Set<string>()
    for (const p of resolved) collectCats(p.tree, s)
    return CAT_ORDER.filter((c) => s.has(c))
  }, [resolved])

  const trimmedQuery = query.trim().toLowerCase()
  const matchedPct = useMemo(() => {
    if (!trimmedQuery || !root) return null
    const mv = sumMatched(root, trimmedQuery)
    return ((mv / profileTotal) * 100).toFixed(1)
  }, [root, trimmedQuery, profileTotal])

  if (!active || !root) return null

  const renderTooltip = () => {
    if (!tip) return null
    const stageW = stageRef.current?.clientWidth ?? 640
    const stageH = stageRef.current?.clientHeight ?? 240
    const estW = 268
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
    const badgeCls =
      n.c === 'runtime'
        ? 'bg-[#f87171]/20 text-[#fca5a5]'
        : 'bg-[#00e0b8]/20 text-[#5ff7d9]'

    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute top-0 left-0 z-20 w-[268px] rounded-xl border border-white/15 bg-[#121218]/95 px-3 py-2.5 text-[#ececf0] shadow-2xl backdrop-blur-md transition-transform duration-100"
        style={{ transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)` }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="break-all font-mono text-[0.7rem] font-semibold leading-snug text-white">
            {n.n}
          </span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[0.62rem] font-semibold tabular-nums ${badgeCls}`}>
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

  return (
    <figure className="not-prose my-10 overflow-visible rounded-2xl border border-[var(--color-border)] bg-surface">
      <figcaption className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-[var(--color-border)] bg-surface-2/50 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold leading-snug text-fg">{title}</div>
          {subtitle && <div className="mt-0.5 font-sans text-xs leading-snug text-muted">{subtitle}</div>}
        </div>
        {resolved.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Profile snapshots">
            {resolved.map((p, idx) => {
              const isSelected = idx === profileIdx
              const badgeCls =
                p.badgeTone === 'win'
                  ? 'bg-[#34d399]/18 text-[#10b981]'
                  : p.badgeTone === 'warn'
                    ? 'bg-[#f87171]/18 text-[#ef4444]'
                    : 'bg-surface-2 text-muted'
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setProfileIdx(idx)
                    setZoomNode(null)
                    setTip(null)
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.68rem] transition-all ${
                    isSelected
                      ? 'border-[var(--color-blog)] bg-[var(--color-blog)]/12 font-semibold text-fg'
                      : 'border-[var(--color-border)] bg-surface text-fg/75 hover:border-[var(--color-muted)] hover:text-fg'
                  }`}
                >
                  <span>{p.label}</span>
                  {p.badge && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[0.6rem] font-semibold tabular-nums ${badgeCls}`}>
                      {p.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </figcaption>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-surface px-4 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label="Filter flamechart frames"
            className="w-60 max-w-full rounded-lg border border-[var(--color-border)] bg-surface-2/60 px-2.5 py-1 font-mono text-[0.72rem] text-fg placeholder:text-muted focus:border-[var(--color-blog)] focus:outline-none"
          />
          {matchedPct !== null && (
            <span className="rounded-full bg-[var(--color-blog)]/15 px-2.5 py-0.5 font-mono text-[0.66rem] font-semibold tabular-nums text-fg">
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
              className="rounded-lg border border-[var(--color-blog)] bg-[var(--color-blog)]/12 px-2.5 py-1 font-mono text-[0.68rem] font-medium text-fg transition-colors hover:bg-[var(--color-blog)]/20"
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
              className={`rounded-lg border px-2.5 py-1 font-mono text-[0.68rem] transition-colors ${
                proportional
                  ? 'border-[var(--color-blog)] bg-[var(--color-blog)]/12 font-semibold text-fg'
                  : 'border-[var(--color-border)] bg-surface-2/50 text-fg/80 hover:border-[var(--color-muted)]'
              }`}
            >
              {proportional ? 'Scale: Proportional CPU' : 'Scale: Fill 100%'}
            </button>
          )}
          <span className="font-mono text-[0.68rem] tabular-nums text-muted">
            {zoomNode ? `Zoom ${((root.v / profileTotal) * 100).toFixed(1)}% of ` : ''}
            {profileTotal.toLocaleString('en-US')} {active.unit}
            {active.metric ? ` \u00b7 ${active.metric}` : ''}
          </span>
        </div>
      </div>

      <div
        ref={stageRef}
        className="relative px-3 py-3 sm:px-4"
        onPointerLeave={() => setTip(null)}
      >
        <svg
          viewBox={`0 0 ${W} ${svgH}`}
          role="img"
          aria-label={title}
          className="block h-auto w-full select-none"
        >
          {proportional && !zoomNode && profileTotal < denom && (
            <rect
              x={0}
              y={0}
              width={W}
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
                    anchorX: (it.x + it.w / 2) / W,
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
                    className="pointer-events-none fill-white font-mono text-[10.5px] font-medium"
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
            <span key={key} className="inline-flex items-center gap-1.5 font-mono text-[0.66rem] text-muted">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: FLAME_CATS[key].fill }} />
              {FLAME_CATS[key].label}
            </span>
          ))}
        </div>
        <span className="font-mono text-[0.65rem] text-muted">
          Click any frame to zoom &middot; hover for self &amp; inclusive %
        </span>
      </div>

      {footer && (
        <div className="rounded-b-2xl border-t border-[var(--color-border)] bg-surface-2/35 px-4 py-2.5 font-mono text-[0.68rem] leading-relaxed text-muted sm:px-5">
          {footer}
        </div>
      )}
    </figure>
  )
}
