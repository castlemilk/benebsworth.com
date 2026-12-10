'use client'

import React, { useId, useRef, useState } from 'react'

type SeriesSpec = {
  key: string
  label: string
  color?: string
}

type PaletteEntry = {
  solid: string
  from: string
  to: string
  stroke: string
  areaFrom: string
  areaTo: string
}

const PALETTE: PaletteEntry[] = [
  {
    solid: 'var(--color-blog)',
    from: 'color-mix(in srgb, var(--color-blog) 96%, white 4%)',
    to: 'color-mix(in srgb, var(--color-blog) 78%, black 22%)',
    stroke: 'var(--color-blog)',
    areaFrom: 'color-mix(in srgb, var(--color-blog) 28%, transparent)',
    areaTo: 'color-mix(in srgb, var(--color-blog) 0%, transparent)',
  },
  {
    solid: 'var(--color-muted)',
    from: 'color-mix(in srgb, var(--color-muted) 88%, var(--color-fg) 12%)',
    to: 'color-mix(in srgb, var(--color-muted) 70%, transparent)',
    stroke: 'var(--color-muted)',
    areaFrom: 'color-mix(in srgb, var(--color-muted) 20%, transparent)',
    areaTo: 'color-mix(in srgb, var(--color-muted) 0%, transparent)',
  },
  {
    solid: 'var(--color-project)',
    from: 'color-mix(in srgb, var(--color-project) 94%, white 6%)',
    to: 'color-mix(in srgb, var(--color-project) 76%, black 24%)',
    stroke: 'var(--color-project)',
    areaFrom: 'color-mix(in srgb, var(--color-project) 26%, transparent)',
    areaTo: 'color-mix(in srgb, var(--color-project) 0%, transparent)',
  },
  {
    solid: 'var(--color-about)',
    from: 'color-mix(in srgb, var(--color-about) 94%, white 6%)',
    to: 'color-mix(in srgb, var(--color-about) 76%, black 24%)',
    stroke: 'var(--color-about)',
    areaFrom: 'color-mix(in srgb, var(--color-about) 26%, transparent)',
    areaTo: 'color-mix(in srgb, var(--color-about) 0%, transparent)',
  },
]

const WARN_HEX = '#f87171'
const WIN_HEX = '#34d399'

function niceTicks(maxVal: number, count = 4): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxVal) || maxVal <= 0) return { max: 1, ticks: [0, 1] }
  const rough = maxVal / count
  const mag = Math.pow(10, Math.floor(Math.log10(rough)))
  const norm = rough / mag
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag
  const niceMax = Math.ceil(maxVal / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= niceMax + step * 1e-6; v += step) {
    ticks.push(Number(v.toPrecision(10)))
  }
  return { max: niceMax, ticks }
}

function fmtNum(n: number, compact = false): string {
  if (!Number.isFinite(n)) return ''
  if (compact) {
    if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    if (Math.abs(n) >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  }
  if (Math.abs(n) >= 1000) {
    return n.toLocaleString('en-US', { maximumFractionDigits: Number.isInteger(n) ? 0 : 1 })
  }
  if (Number.isInteger(n)) return String(n)
  if (Math.abs(n) < 1) return n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
  if (Math.abs(n) < 10) return n.toFixed(2).replace(/\.?0+$/, '')
  return n.toFixed(1).replace(/\.0$/, '')
}

function fmtVal(n: number, unit = '', compact = false): string {
  const s = fmtNum(n, compact)
  return unit ? `${s} ${unit}` : s
}

function computeDelta(primary: number, reference: number, higherIsBetter: boolean) {
  if (!Number.isFinite(primary) || !Number.isFinite(reference) || reference === 0 || primary === 0) {
    return { text: '', better: false, neutral: true }
  }
  const better = higherIsBetter ? primary >= reference : primary <= reference
  const ratio = higherIsBetter
    ? (better ? primary / reference : reference / primary)
    : (better ? reference / primary : primary / reference)
  const pct = ((primary - reference) / reference) * 100
  if (Math.abs(pct) < 2.5) {
    return { text: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, better: false, neutral: true }
  }
  if (ratio >= 1.5) {
    const rText = ratio >= 10 ? `${ratio.toFixed(ratio >= 100 ? 0 : 1)}x` : `${ratio.toFixed(2).replace(/0$/, '')}x`
    return { text: better ? rText : `${rText} slower`, better, neutral: false }
  }
  return { text: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, better, neutral: false }
}

function roundedTopRect(x: number, y: number, w: number, h: number, r = 5): string {
  if (h <= 0 || w <= 0) return ''
  const rad = Math.min(r, w / 2, h)
  const x2 = x + w
  const y2 = y + h
  return `M${x},${y2} L${x},${y + rad} Q${x},${y} ${x + rad},${y} L${x2 - rad},${y} Q${x2},${y} ${x2},${y + rad} L${x2},${y2} Z`
}

function roundedRightRect(x: number, y: number, w: number, h: number, r = 4): string {
  if (w <= 0 || h <= 0) return ''
  const rad = Math.min(r, h / 2, w)
  const x2 = x + w
  const y2 = y + h
  return `M${x},${y} L${x2 - rad},${y} Q${x2},${y} ${x2},${y + rad} L${x2},${y2 - rad} Q${x2},${y2} ${x2 - rad},${y2} L${x},${y2} Z`
}

function splitLabel(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text]
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if (!cur) cur = w
    else if (cur.length + 1 + w.length <= maxChars) cur += ` ${w}`
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines.length <= 2 ? lines : [lines[0], lines.slice(1).join(' ')]
}

function monotonePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`
  if (pts.length === 2) return `M${pts[0].x},${pts[0].y} L${pts[1].x},${pts[1].y}`
  const n = pts.length
  const dx: number[] = []
  const dy: number[] = []
  const slopes: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(pts[i + 1].x - pts[i].x)
    dy.push(pts[i + 1].y - pts[i].y)
    slopes.push(dx[i] === 0 ? 0 : dy[i] / dx[i])
  }
  const m = new Array<number>(n).fill(0)
  m[0] = slopes[0]
  m[n - 1] = slopes[n - 2]
  for (let i = 1; i < n - 1; i += 1) {
    m[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2
  }
  for (let i = 0; i < n - 1; i += 1) {
    if (slopes[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
    } else {
      const a = m[i] / slopes[i]
      const b = m[i + 1] / slopes[i]
      const s = a * a + b * b
      if (s > 9) {
        const t = 3 / Math.sqrt(s)
        m[i] = t * a * slopes[i]
        m[i + 1] = t * b * slopes[i]
      }
    }
  }
  let d = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = pts[i]
    const p1 = pts[i + 1]
    const hStep = dx[i] / 3
    d += ` C${(p0.x + hStep).toFixed(2)},${(p0.y + m[i] * hStep).toFixed(2)} ${(p1.x - hStep).toFixed(2)},${(p1.y - m[i + 1] * hStep).toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`
  }
  return d
}

type TooltipData = {
  title: string
  sub?: string
  badge?: string
  badgeTone?: 'win' | 'warn' | 'neutral'
  rows: Array<{ label: string; value: string; color?: string; win?: boolean; meta?: boolean }>
  anchorX: number
  anchorY: number
}

function FloatingTooltip({
  tip,
  stageRef,
}: {
  tip: TooltipData | null
  stageRef: React.RefObject<HTMLDivElement | null>
}) {
  if (!tip) return null
  const stageW = stageRef.current?.clientWidth ?? 640
  const stageH = stageRef.current?.clientHeight ?? 280
  const estW = 248
  const estH = 62 + tip.rows.length * 22
  const px = tip.anchorX * stageW
  const py = tip.anchorY * stageH
  const left = Math.max(10, Math.min(stageW - estW - 10, px - estW / 2))
  const above = py - estH - 14
  const top = above >= 8 ? above : Math.max(8, Math.min(stageH - estH - 8, py + 20))

  const badgeCls =
    tip.badgeTone === 'warn'
      ? 'bg-[#f87171]/20 text-[#fca5a5]'
      : tip.badgeTone === 'neutral'
        ? 'bg-white/10 text-[#b4b4c0]'
        : 'bg-[#00e0b8]/20 text-[#5ff7d9]'

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute top-0 left-0 z-20 w-[248px] rounded-xl border border-white/15 bg-[#121218]/95 px-3 py-2.5 text-[#ececf0] shadow-2xl backdrop-blur-md transition-transform duration-100"
      style={{ transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-semibold leading-tight text-white">{tip.title}</span>
        {tip.badge && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[0.62rem] font-semibold tabular-nums ${badgeCls}`}>
            {tip.badge}
          </span>
        )}
      </div>
      {tip.sub && <div className="mt-0.5 font-mono text-[0.64rem] text-[#9b9ba8]">{tip.sub}</div>}
      <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
        {tip.rows.map((r, i) =>
          r.meta ? (
            <div key={i} className="flex items-start justify-between gap-3 font-mono text-[0.64rem] text-[#9b9ba8]">
              <span className="shrink-0">{r.label}</span>
              <span className="text-right text-[#d4d4de]">{r.value}</span>
            </div>
          ) : (
            <div key={i} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5 font-sans text-[0.72rem] text-[#b4b4c0]">
                <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: r.color }} />
                <span className="truncate">{r.label}</span>
              </span>
              <span
                className={`shrink-0 whitespace-nowrap font-mono text-[0.72rem] tabular-nums ${
                  r.win ? 'font-semibold text-white' : 'text-[#c8c8d4]'
                }`}
              >
                {r.value}
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  footer,
  legend,
  pinnedSeries,
  onToggleSeries,
  children,
}: {
  title: string
  subtitle?: string
  footer?: string
  legend?: Array<{ label: string; color: string }>
  pinnedSeries?: number | null
  onToggleSeries?: (idx: number) => void
  children: React.ReactNode
}) {
  return (
    <figure className="not-prose my-10 overflow-visible rounded-2xl border border-[var(--color-border)] bg-surface">
      <figcaption className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-[var(--color-border)] bg-surface-2/50 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold leading-snug text-fg">{title}</div>
          {subtitle && <div className="mt-0.5 font-sans text-xs leading-snug text-muted">{subtitle}</div>}
        </div>
        {legend && legend.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chart series">
            {legend.map((item, idx) => {
              const pressed = pinnedSeries === idx
              const dimmed = pinnedSeries !== null && pinnedSeries !== undefined && !pressed
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onToggleSeries?.(idx)}
                  aria-pressed={pressed}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[0.68rem] transition-all ${
                    pressed
                      ? 'border-[var(--color-blog)] bg-[var(--color-blog)]/12 text-fg'
                      : 'border-[var(--color-border)] bg-surface text-fg/80 hover:border-[var(--color-muted)]'
                  } ${dimmed ? 'opacity-40' : ''}`}
                >
                  <span className="h-2 w-2 rounded-[2px]" style={{ background: item.color }} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </figcaption>
      {children}
      {footer && (
        <div className="rounded-b-2xl border-t border-[var(--color-border)] bg-surface-2/35 px-4 py-2.5 font-mono text-[0.68rem] leading-relaxed text-muted sm:px-5">
          {footer}
        </div>
      )}
    </figure>
  )
}

/* ------------------------------------------------------------------ */
/* 1. BenchmarkBars — Bklit grouped vertical or horizontal comparison  */
/* ------------------------------------------------------------------ */
export type BenchmarkBarRow = {
  label: string
  badge?: string
  neutral?: boolean
  note?: string
  sub?: string
  unit?: string
  [key: string]: string | number | boolean | undefined
}

export function BenchmarkBars({
  title,
  subtitle,
  footer,
  data,
  series,
  unit = '',
  orientation = 'vertical',
  higherIsBetter = true,
  scale = 'global',
  height,
}: {
  title: string
  subtitle?: string
  footer?: string
  data: BenchmarkBarRow[]
  series: SeriesSpec[]
  unit?: string
  orientation?: 'vertical' | 'horizontal'
  higherIsBetter?: boolean
  scale?: 'global' | 'row'
  height?: number
}) {
  const uid = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const [tip, setTip] = useState<TooltipData | null>(null)

  const resolvedSeries = series.map((s, i) => {
    const p = PALETTE[i % PALETTE.length]
    return {
      ...s,
      from: s.color ?? p.from,
      to: s.color ?? p.to,
      solid: s.color ?? p.solid,
    }
  })

  const toggleSeries = (idx: number) => setPinned((cur) => (cur === idx ? null : idx))

  const allVals = data.flatMap((row) => resolvedSeries.map((s) => Number(row[s.key] ?? 0)))
  const { max: axisMax, ticks } = niceTicks(Math.max(...allVals, 1), 4)

  if (orientation === 'horizontal') {
    const nSeries = Math.max(resolvedSeries.length, 1)
    const W = 720
    const labelW = 168
    const valColW = 90
    const deltaColW = 70
    const pad = { top: scale === 'global' ? 28 : 14, right: 14, bottom: scale === 'global' ? 28 : 12, left: 14 }
    const barX = pad.left + labelW + 10
    const plotW = W - barX - valColW - deltaColW - pad.right
    const barH = nSeries <= 2 ? 12 : 9
    const barGap = 4
    const innerH = nSeries * barH + (nSeries - 1) * barGap
    const rowH = Math.max(48, innerH + 22)
    const H = pad.top + data.length * rowH + pad.bottom

    return (
      <ChartCard
        title={title}
        subtitle={subtitle}
        footer={footer}
        legend={resolvedSeries.map((s) => ({ label: s.label, color: s.solid }))}
        pinnedSeries={pinned}
        onToggleSeries={toggleSeries}
      >
        <div
          ref={stageRef}
          className="relative px-2 py-3 sm:px-3"
          onPointerLeave={() => {
            setActive(null)
            setTip(null)
          }}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={title}>
            <defs>
              {resolvedSeries.map((s, si) => (
                <linearGradient key={s.key} id={`${uid}-hg${si}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={s.to} />
                  <stop offset="100%" stopColor={s.from} />
                </linearGradient>
              ))}
            </defs>

            {scale === 'global' && (
              <g>
                {ticks.map((t, ti) => {
                  const gx = barX + (t / axisMax) * plotW
                  return (
                    <g key={ti}>
                      <line
                        x1={gx}
                        y1={pad.top - 4}
                        x2={gx}
                        y2={H - pad.bottom + 2}
                        stroke="var(--color-border)"
                        strokeDasharray={t === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={gx}
                        y={H - 8}
                        textAnchor={ti === 0 ? 'start' : ti === ticks.length - 1 ? 'end' : 'middle'}
                        className="fill-[var(--color-muted)] font-mono text-[10.5px]"
                      >
                        {fmtNum(t, true)}
                      </text>
                    </g>
                  )
                })}
                {unit && (
                  <text x={barX + plotW} y={pad.top - 10} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10px]">
                    {unit} ({higherIsBetter ? 'higher wins' : 'lower wins'})
                  </text>
                )}
              </g>
            )}

            {data.map((row, ri) => {
              const ry = pad.top + ri * rowH
              const vals = resolvedSeries.map((s) => Number(row[s.key] ?? 0))
              const rowMax = scale === 'global' ? axisMax : Math.max(...vals, 1e-9)
              const bestVal = higherIsBetter ? Math.max(...vals) : Math.min(...vals)
              const rowUnit = row.unit ?? unit
              const delta =
                row.badge !== undefined
                  ? { text: row.badge, better: !row.neutral, neutral: !!row.neutral }
                  : resolvedSeries.length >= 2
                    ? computeDelta(vals[0], vals[1], higherIsBetter)
                    : { text: '', better: false, neutral: true }
              const barsTop = ry + (rowH - innerH) / 2
              const lines = splitLabel(row.label, 22)
              const dimmed = active !== null && active !== ri

              const showTip = () => {
                setActive(ri)
                setTip({
                  title: row.label,
                  sub: row.sub ?? row.note ?? (higherIsBetter ? 'Higher wins' : 'Lower wins'),
                  badge: delta.text || undefined,
                  badgeTone: delta.neutral ? 'neutral' : delta.better ? 'win' : 'neutral',
                  rows: resolvedSeries.map((s, si) => ({
                    label: s.label,
                    color: s.solid,
                    value: fmtVal(vals[si], rowUnit),
                    win: vals[si] === bestVal,
                  })),
                  anchorX: (barX + plotW * 0.52) / W,
                  anchorY: (ry + rowH * 0.35) / H,
                })
              }

              return (
                <g
                  key={row.label}
                  tabIndex={0}
                  onPointerEnter={showTip}
                  onFocus={showTip}
                  className="cursor-pointer outline-none transition-opacity duration-150"
                  style={{ opacity: dimmed ? 0.28 : 1 }}
                >
                  <rect
                    x={6}
                    y={ry + 2}
                    width={W - 12}
                    height={rowH - 4}
                    rx={8}
                    fill="var(--color-blog)"
                    opacity={active === ri ? 0.08 : 0}
                  />
                  {ri < data.length - 1 && (
                    <line x1={14} y1={ry + rowH} x2={W - 14} y2={ry + rowH} stroke="var(--color-border)" opacity={0.65} />
                  )}
                  <text
                    x={pad.left}
                    y={lines.length > 1 ? ry + rowH / 2 - 4 : ry + rowH / 2 + 4}
                    className="fill-[var(--color-fg)] font-display text-[12px] font-medium"
                  >
                    {lines.map((ln, li) => (
                      <tspan key={li} x={pad.left} dy={li === 0 ? 0 : 14}>
                        {ln}
                      </tspan>
                    ))}
                  </text>

                  {resolvedSeries.map((s, si) => {
                    const v = vals[si]
                    const by = barsTop + si * (barH + barGap)
                    const bw = Math.max(4, (Math.max(0, v) / rowMax) * plotW)
                    const isWin = v === bestVal
                    const seriesDim = pinned !== null && pinned !== si
                    return (
                      <g key={s.key} style={{ opacity: seriesDim ? 0.16 : 1, transition: 'opacity 150ms ease' }}>
                        <rect x={barX} y={by} width={plotW} height={barH} rx={4} fill="var(--color-surface-2)" />
                        <path d={roundedRightRect(barX, by, bw, barH, 4)} fill={`url(#${uid}-hg${si})`} />
                        <text
                          x={barX + plotW + valColW - 6}
                          y={by + barH - 2}
                          textAnchor="end"
                          className={`font-mono text-[11px] tabular-nums ${isWin ? 'fill-[var(--color-fg)] font-semibold' : 'fill-[var(--color-muted)]'}`}
                        >
                          {fmtVal(v, rowUnit, v >= 10000)}
                        </text>
                      </g>
                    )
                  })}

                  {delta.text && (
                    <g>
                      <rect
                        x={W - pad.right - deltaColW + 4}
                        y={ry + rowH / 2 - 10}
                        width={deltaColW - 4}
                        height={20}
                        rx={10}
                        fill={delta.neutral ? 'var(--color-surface-2)' : 'color-mix(in srgb, var(--color-blog) 14%, transparent)'}
                        stroke={delta.neutral ? 'var(--color-border)' : 'color-mix(in srgb, var(--color-blog) 45%, transparent)'}
                      />
                      <text
                        x={W - pad.right - deltaColW / 2 + 2}
                        y={ry + rowH / 2 + 3.5}
                        textAnchor="middle"
                        className={`font-mono text-[10px] font-semibold tabular-nums ${
                          delta.neutral ? 'fill-[var(--color-muted)]' : 'fill-[var(--color-blog)]'
                        }`}
                      >
                        {delta.text}
                      </text>
                    </g>
                  )}

                  <rect x={6} y={ry} width={W - 12} height={rowH} fill="transparent" />
                </g>
              )
            })}
          </svg>
          <FloatingTooltip tip={tip} stageRef={stageRef} />
        </div>
      </ChartCard>
    )
  }

  // Vertical grouped Bklit bar chart
  const W = 720
  const H = height ?? 320
  const pad = { top: 54, right: 20, bottom: 56, left: 64 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom
  const yScale = (v: number) => pad.top + plotH - (Math.max(0, v) / axisMax) * plotH
  const nGroups = Math.max(data.length, 1)
  const nSeries = Math.max(resolvedSeries.length, 1)
  const groupSpan = plotW / nGroups
  const barGap = nSeries > 2 ? 4 : 7
  const innerGroupW = Math.min(groupSpan * 0.72, nSeries * 44 + (nSeries - 1) * barGap)
  const barW = Math.max(12, Math.min(44, (innerGroupW - barGap * (nSeries - 1)) / nSeries))
  const actualGroupW = barW * nSeries + barGap * (nSeries - 1)

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      footer={footer}
      legend={resolvedSeries.map((s) => ({ label: s.label, color: s.solid }))}
      pinnedSeries={pinned}
      onToggleSeries={toggleSeries}
    >
      <div
        ref={stageRef}
        className="relative px-2 py-3 sm:px-3"
        onPointerLeave={() => {
          setActive(null)
          setTip(null)
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={title}>
          <defs>
            {resolvedSeries.map((s, si) => (
              <linearGradient key={s.key} id={`${uid}-vg${si}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.from} />
                <stop offset="100%" stopColor={s.to} />
              </linearGradient>
            ))}
          </defs>

          <g>
            {ticks.map((t, ti) => {
              const y = yScale(t)
              return (
                <g key={ti}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={W - pad.right}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text x={pad.left - 10} y={y + 4} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10.5px]">
                    {fmtNum(t, true)}
                  </text>
                </g>
              )
            })}
            {unit && (
              <text x={pad.left - 10} y={pad.top - 18} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10px]">
                {unit}
              </text>
            )}
          </g>

          {data.map((row, gi) => {
            const cx = pad.left + groupSpan * gi + groupSpan / 2
            const startX = cx - actualGroupW / 2
            const vals = resolvedSeries.map((s) => Number(row[s.key] ?? 0))
            const bestVal = higherIsBetter ? Math.max(...vals) : Math.min(...vals)
            const topY = Math.min(...vals.map((v) => yScale(v)))
            const delta =
              row.badge !== undefined
                ? { text: row.badge, better: !row.neutral, neutral: !!row.neutral }
                : resolvedSeries.length >= 2
                  ? computeDelta(vals[0], vals[1], higherIsBetter)
                  : { text: '', better: false, neutral: true }
            const lines = splitLabel(row.label, nGroups >= 5 ? 14 : 18)
            const dimmed = active !== null && active !== gi
            const pillW = Math.max(48, delta.text.length * 7.2 + 20)

            const showTip = () => {
              setActive(gi)
              setTip({
                title: row.label,
                sub: row.note ?? (higherIsBetter ? 'Higher wins' : 'Lower wins'),
                badge: delta.text || undefined,
                badgeTone: delta.neutral ? 'neutral' : delta.better ? 'win' : 'neutral',
                rows: resolvedSeries.map((s, si) => ({
                  label: s.label,
                  color: s.solid,
                  value: fmtVal(vals[si], row.unit ?? unit),
                  win: vals[si] === bestVal,
                })),
                anchorX: cx / W,
                anchorY: Math.max(0.14, (topY - 8) / H),
              })
            }

            return (
              <g
                key={row.label}
                tabIndex={0}
                onPointerEnter={showTip}
                onFocus={showTip}
                className="cursor-pointer outline-none transition-opacity duration-150"
                style={{ opacity: dimmed ? 0.28 : 1 }}
              >
                <rect
                  x={pad.left + groupSpan * gi + 4}
                  y={pad.top - 8}
                  width={Math.max(0, groupSpan - 8)}
                  height={plotH + 8}
                  rx={8}
                  fill="var(--color-blog)"
                  opacity={active === gi ? 0.08 : 0}
                />

                {delta.text && (
                  <g>
                    <rect
                      x={cx - pillW / 2}
                      y={Math.max(4, topY - 40)}
                      width={pillW}
                      height={19}
                      rx={9.5}
                      fill={delta.neutral ? 'var(--color-surface-2)' : 'color-mix(in srgb, var(--color-blog) 14%, transparent)'}
                      stroke={delta.neutral ? 'var(--color-border)' : 'color-mix(in srgb, var(--color-blog) 45%, transparent)'}
                    />
                    <text
                      x={cx}
                      y={Math.max(4, topY - 40) + 13}
                      textAnchor="middle"
                      className={`font-mono text-[10px] font-semibold tabular-nums ${
                        delta.neutral ? 'fill-[var(--color-muted)]' : 'fill-[var(--color-blog)]'
                      }`}
                    >
                      {delta.text}
                    </text>
                  </g>
                )}

                {resolvedSeries.map((s, si) => {
                  const v = vals[si]
                  const bx = startX + si * (barW + barGap)
                  const by = yScale(v)
                  const bh = Math.max(2, pad.top + plotH - by)
                  const isWin = v === bestVal
                  const seriesDim = pinned !== null && pinned !== si
                  return (
                    <g key={s.key} style={{ opacity: seriesDim ? 0.16 : 1, transition: 'opacity 150ms ease' }}>
                      <path d={roundedTopRect(bx, by, barW, bh, 5)} fill={`url(#${uid}-vg${si})`} />
                      <text
                        x={bx + barW / 2}
                        y={by - 5}
                        textAnchor="middle"
                        className={`font-mono text-[10.5px] tabular-nums ${isWin ? 'fill-[var(--color-fg)] font-semibold' : 'fill-[var(--color-muted)]'}`}
                      >
                        {fmtNum(v, true)}
                      </text>
                    </g>
                  )
                })}

                <text x={cx} y={pad.top + plotH + 20} textAnchor="middle" className="fill-[var(--color-fg)] font-display text-[12px] font-medium">
                  {lines.map((ln, li) => (
                    <tspan key={li} x={cx} dy={li === 0 ? 0 : 14}>
                      {ln}
                    </tspan>
                  ))}
                </text>

                <rect x={pad.left + groupSpan * gi} y={pad.top - 10} width={groupSpan} height={plotH + 48} fill="transparent" />
              </g>
            )
          })}
        </svg>
        <FloatingTooltip tip={tip} stageRef={stageRef} />
      </div>
    </ChartCard>
  )
}

/* ------------------------------------------------------------------ */
/* 2. BenchmarkDumbbell — paired A/B medians + individual trial dots   */
/* ------------------------------------------------------------------ */
export type DumbbellRow = {
  label: string
  sublabel?: string
  optimized: number
  baseline: number
  optimizedRuns?: number[]
  baselineRuns?: number[]
  badge?: string
  neutral?: boolean
  unit?: string
}

export function BenchmarkDumbbell({
  title,
  subtitle,
  footer,
  unit = 'ms',
  higherIsBetter = false,
  seriesLabels = ['Micropod HVF', 'Baseline'],
  rows,
  scale = 'row',
}: {
  title: string
  subtitle?: string
  footer?: string
  unit?: string
  higherIsBetter?: boolean
  seriesLabels?: [string, string]
  rows: DumbbellRow[]
  scale?: 'global' | 'row'
}) {
  const uid = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [tip, setTip] = useState<TooltipData | null>(null)

  const W = 720
  const labelW = 186
  const deltaW = 92
  const pad = { top: 30, right: 16, bottom: scale === 'global' ? 32 : 16, left: 16 }
  const plotX = pad.left + labelW + 12
  const plotW = W - plotX - deltaW - pad.right
  const rowH = 62
  const H = pad.top + rows.length * rowH + pad.bottom

  const allVals = rows.flatMap((r) => [r.baseline, r.optimized, ...(r.baselineRuns ?? []), ...(r.optimizedRuns ?? [])])
  const { max: globalMax, ticks } = niceTicks(Math.max(...allVals, 1), 4)

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      footer={footer}
      legend={[
        { label: seriesLabels[0], color: 'var(--color-blog)' },
        { label: seriesLabels[1], color: 'var(--color-muted)' },
      ]}
    >
      <div
        ref={stageRef}
        className="relative px-2 py-3 sm:px-3"
        onPointerLeave={() => {
          setActive(null)
          setTip(null)
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={title}>
          <defs>
            <linearGradient id={`${uid}-rail`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-blog)" />
              <stop offset="100%" stopColor="var(--color-muted)" />
            </linearGradient>
          </defs>

          {scale === 'global' ? (
            <g>
              {ticks.map((t, ti) => {
                const gx = plotX + (t / globalMax) * plotW
                return (
                  <g key={ti}>
                    <line x1={gx} y1={pad.top - 4} x2={gx} y2={H - pad.bottom + 4} stroke="var(--color-border)" strokeDasharray={t === 0 ? undefined : '3 3'} />
                    <text
                      x={gx}
                      y={H - 10}
                      textAnchor={ti === 0 ? 'start' : ti === ticks.length - 1 ? 'end' : 'middle'}
                      className="fill-[var(--color-muted)] font-mono text-[10.5px]"
                    >
                      {fmtNum(t, true)}
                      {ti === ticks.length - 1 && unit ? ` ${unit}` : ''}
                    </text>
                  </g>
                )
              })}
            </g>
          ) : (
            <g>
              {[0, 0.25, 0.5, 0.75, 1].map((f, ti) => (
                <line
                  key={ti}
                  x1={plotX + f * plotW}
                  y1={pad.top - 2}
                  x2={plotX + f * plotW}
                  y2={H - pad.bottom + 2}
                  stroke="var(--color-border)"
                  strokeDasharray={ti === 0 ? undefined : '3 3'}
                />
              ))}
              <text x={plotX} y={pad.top - 10} textAnchor="start" className="fill-[var(--color-muted)] font-mono text-[10px]">
                0 (per-row scale)
              </text>
              <text x={plotX + plotW} y={pad.top - 10} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10px]">
                {higherIsBetter ? 'higher wins → · dots = trials' : '← lower wins · dots = trials'}
              </text>
            </g>
          )}

          {rows.map((row, ri) => {
            const ry = pad.top + ri * rowH
            const cy = ry + rowH / 2 + 2
            const rowVals = [row.baseline, row.optimized, ...(row.baselineRuns ?? []), ...(row.optimizedRuns ?? [])]
            const rowMax = scale === 'global' ? globalMax : Math.max(...rowVals, 1) * 1.15
            const xOf = (v: number) => plotX + (Math.max(0, v) / rowMax) * plotW
            const xOpt = xOf(row.optimized)
            const xBase = xOf(row.baseline)
            const leftX = Math.min(xOpt, xBase)
            const rightX = Math.max(xOpt, xBase)
            const crowded = Math.abs(xBase - xOpt) < 54
            const optIsLeft = xOpt <= xBase
            const rowUnit = row.unit ?? unit
            const delta =
              row.badge !== undefined
                ? { text: row.badge, better: !row.neutral, neutral: !!row.neutral }
                : computeDelta(row.optimized, row.baseline, higherIsBetter)
            const dimmed = active !== null && active !== ri

            const showTip = () => {
              setActive(ri)
              const tipRows: TooltipData['rows'] = [
                { label: `${seriesLabels[0]} median`, color: 'var(--color-blog)', value: fmtVal(row.optimized, rowUnit), win: delta.better },
                { label: `${seriesLabels[1]} median`, color: 'var(--color-muted)', value: fmtVal(row.baseline, rowUnit), win: !delta.better && !delta.neutral },
              ]
              if (row.optimizedRuns?.length) {
                tipRows.push({ label: 'HVF runs', value: row.optimizedRuns.map((v) => fmtNum(v)).join(', '), meta: true })
              }
              if (row.baselineRuns?.length) {
                tipRows.push({ label: 'Ref runs', value: row.baselineRuns.map((v) => fmtNum(v)).join(', '), meta: true })
              }
              setTip({
                title: row.label,
                sub: row.sublabel,
                badge: delta.text || undefined,
                badgeTone: delta.neutral ? 'neutral' : delta.better ? 'win' : 'neutral',
                rows: tipRows,
                anchorX: ((xOpt + xBase) / 2) / W,
                anchorY: (ry + 12) / H,
              })
            }

            return (
              <g
                key={row.label}
                tabIndex={0}
                onPointerEnter={showTip}
                onFocus={showTip}
                className="cursor-pointer outline-none transition-opacity duration-150"
                style={{ opacity: dimmed ? 0.28 : 1 }}
              >
                <rect x={6} y={ry + 3} width={W - 12} height={rowH - 6} rx={8} fill="var(--color-blog)" opacity={active === ri ? 0.08 : 0} />
                {ri < rows.length - 1 && (
                  <line x1={14} y1={ry + rowH} x2={W - 14} y2={ry + rowH} stroke="var(--color-border)" opacity={0.65} />
                )}

                <text x={pad.left} y={row.sublabel ? cy - 4 : cy + 4} className="fill-[var(--color-fg)] font-display text-[12px] font-medium">
                  {row.label}
                </text>
                {row.sublabel && (
                  <text x={pad.left} y={cy + 12} className="fill-[var(--color-muted)] font-mono text-[10px]">
                    {row.sublabel}
                  </text>
                )}

                <line x1={plotX} y1={cy} x2={plotX + plotW} y2={cy} stroke="var(--color-border)" strokeDasharray="2 3" />

                {(row.baselineRuns ?? []).map((v, di) => (
                  <circle key={`b${di}`} cx={xOf(v)} cy={cy + (di % 2 === 0 ? -7 : 7)} r={3} fill="var(--color-muted)" opacity={0.45} />
                ))}
                {(row.optimizedRuns ?? []).map((v, di) => (
                  <circle key={`o${di}`} cx={xOf(v)} cy={cy + (di % 2 === 0 ? -7 : 7)} r={3} fill="var(--color-blog)" opacity={0.45} />
                ))}

                <line x1={leftX} y1={cy} x2={rightX} y2={cy} stroke={`url(#${uid}-rail)`} strokeWidth={4} strokeLinecap="round" />

                <circle cx={xBase} cy={cy} r={5.5} fill="var(--color-surface)" stroke="var(--color-muted)" strokeWidth={2.5} />
                <text
                  x={crowded ? (optIsLeft ? xBase + 11 : xBase - 11) : xBase}
                  y={crowded ? cy + 4 : cy - 12}
                  textAnchor={crowded ? (optIsLeft ? 'start' : 'end') : 'middle'}
                  className="fill-[var(--color-muted)] font-mono text-[10.5px] tabular-nums"
                >
                  {fmtVal(row.baseline, scale === 'row' ? rowUnit : '')}
                </text>

                <circle cx={xOpt} cy={cy} r={10} fill="var(--color-blog)" opacity={0.16} />
                <circle cx={xOpt} cy={cy} r={6} fill="var(--color-blog)" stroke="var(--color-surface)" strokeWidth={2} />
                <text
                  x={crowded ? (optIsLeft ? xOpt - 11 : xOpt + 11) : xOpt}
                  y={crowded ? cy + 4 : cy - 12}
                  textAnchor={crowded ? (optIsLeft ? 'end' : 'start') : 'middle'}
                  className="fill-[var(--color-fg)] font-mono text-[10.5px] font-semibold tabular-nums"
                >
                  {fmtVal(row.optimized, scale === 'row' ? rowUnit : '')}
                </text>

                {delta.text && (
                  <g>
                    <rect
                      x={W - pad.right - deltaW + 8}
                      y={cy - 11}
                      width={deltaW - 8}
                      height={22}
                      rx={11}
                      fill="color-mix(in srgb, var(--color-blog) 14%, transparent)"
                      stroke="color-mix(in srgb, var(--color-blog) 45%, transparent)"
                    />
                    <text
                      x={W - pad.right - (deltaW - 8) / 2}
                      y={cy + 3.5}
                      textAnchor="middle"
                      className="fill-[var(--color-blog)] font-mono text-[10px] font-semibold tabular-nums"
                    >
                      {delta.text}
                    </text>
                  </g>
                )}

                <rect x={6} y={ry} width={W - 12} height={rowH} fill="transparent" />
              </g>
            )
          })}
        </svg>
        <FloatingTooltip tip={tip} stageRef={stageRef} />
      </div>
    </ChartCard>
  )
}

/* ------------------------------------------------------------------ */
/* 3. BenchmarkProgression — commit spline + crosshair + callouts      */
/* ------------------------------------------------------------------ */
export type ProgressionPoint = {
  label: string
  commit?: string
  value: number
  note?: string
  callout?: string
  badge?: string
  tone?: 'default' | 'warn' | 'win'
}

export function BenchmarkProgression({
  title,
  subtitle,
  footer,
  unit = 'ms',
  seriesLabel = 'Measured',
  points,
  baselineLine,
  height = 285,
}: {
  title: string
  subtitle?: string
  footer?: string
  unit?: string
  seriesLabel?: string
  points: ProgressionPoint[]
  baselineLine?: { value: number; label: string }
  height?: number
}) {
  const uid = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [tip, setTip] = useState<TooltipData | null>(null)

  const W = 720
  const H = height
  const pad = { top: 46, right: 28, bottom: 58, left: 58 }
  const xInset = 28
  const plotW = W - pad.left - pad.right
  const innerW = Math.max(40, plotW - xInset * 2)
  const plotH = H - pad.top - pad.bottom
  const baseY = pad.top + plotH

  const vals = points.map((p) => p.value)
  if (baselineLine) vals.push(baselineLine.value)
  const { max: yMax, ticks } = niceTicks(Math.max(...vals, 1) * 1.08, 4)

  const n = Math.max(points.length, 1)
  const xOf = (i: number) => (n === 1 ? pad.left + plotW / 2 : pad.left + xInset + (i / (n - 1)) * innerW)
  const yOf = (v: number) => pad.top + plotH - (Math.max(0, v) / yMax) * plotH
  const coords = points.map((p, i) => ({ ...p, x: xOf(i), y: yOf(p.value) }))
  const lineD = monotonePath(coords)
  const areaD = coords.length >= 2 ? `${lineD} L${coords[coords.length - 1].x.toFixed(2)},${baseY} L${coords[0].x.toFixed(2)},${baseY} Z` : ''
  const slotW = n > 1 ? innerW / (n - 1) : plotW

  const legend = [{ label: seriesLabel, color: 'var(--color-blog)' }]
  if (baselineLine) legend.push({ label: baselineLine.label, color: 'var(--color-muted)' })

  return (
    <ChartCard title={title} subtitle={subtitle} footer={footer} legend={legend}>
      <div
        ref={stageRef}
        className="relative px-2 py-3 sm:px-3"
        onPointerLeave={() => {
          setActive(null)
          setTip(null)
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={title}>
          <defs>
            <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-blog)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--color-blog)" stopOpacity={0} />
            </linearGradient>
          </defs>

          <g>
            {ticks.map((t, ti) => {
              const y = yOf(t)
              return (
                <g key={ti}>
                  <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="var(--color-border)" strokeDasharray={t === 0 ? undefined : '3 3'} />
                  <text x={pad.left - 10} y={y + 4} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10.5px]">
                    {fmtNum(t)}
                  </text>
                </g>
              )
            })}
            {unit && (
              <text x={pad.left - 10} y={pad.top - 16} textAnchor="end" className="fill-[var(--color-muted)] font-mono text-[10px]">
                {unit}
              </text>
            )}
          </g>

          {baselineLine && (
            <g>
              <line
                x1={pad.left}
                y1={yOf(baselineLine.value)}
                x2={W - pad.right}
                y2={yOf(baselineLine.value)}
                stroke="var(--color-muted)"
                strokeWidth={1.25}
                strokeDasharray="5 4"
              />
              <text
                x={pad.left + 8}
                y={Math.min(baseY - 6, yOf(baselineLine.value) + 15)}
                textAnchor="start"
                className="fill-[var(--color-muted)] font-mono text-[10px]"
              >
                {baselineLine.label}: {fmtVal(baselineLine.value, unit)}
              </text>
            </g>
          )}

          {areaD && <path d={areaD} fill={`url(#${uid}-area)`} />}
          {lineD && <path d={lineD} fill="none" stroke="var(--color-blog)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}

          {active !== null && coords[active] && (
            <line
              x1={coords[active].x}
              y1={pad.top - 4}
              x2={coords[active].x}
              y2={baseY}
              stroke="var(--color-blog)"
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.75}
            />
          )}

          {coords.map((pt, i) => {
            const isWarn = pt.tone === 'warn'
            const isWin = pt.tone === 'win'
            const dotColor = isWarn ? WARN_HEX : isWin ? WIN_HEX : 'var(--color-blog)'
            const isAct = active === i
            const dimmed = active !== null && !isAct
            const baseVal = baselineLine?.value ?? points[0]?.value ?? pt.value
            const pct = baseVal ? ((pt.value - baseVal) / baseVal) * 100 : 0
            const pctStr = i === 0 && !baselineLine ? 'baseline' : `${pct > 0 ? '+' : ''}${pct.toFixed(1)}% vs base`

            const showTip = () => {
              setActive(i)
              setTip({
                title: pt.label,
                sub: pt.commit ? `commit ${pt.commit}` : undefined,
                badge: pt.badge ?? pctStr,
                badgeTone: isWarn ? 'warn' : isWin ? 'win' : 'neutral',
                rows: [
                  { label: seriesLabel, color: dotColor, value: fmtVal(pt.value, unit), win: isWin },
                  ...(pt.note ? [{ label: 'Cause', value: pt.note, meta: true }] : []),
                ],
                anchorX: pt.x / W,
                anchorY: Math.max(0.16, (pt.y - 10) / H),
              })
            }

            const pillW = pt.callout ? pt.callout.length * 6.4 + 18 : 0
            const pillX = pt.callout ? Math.min(W - pad.right - pillW, Math.max(pad.left + 4, pt.x - pillW / 2)) : 0
            const pillY = Math.max(4, pt.y - 34)
            const bandX = i === 0 ? pad.left : pt.x - slotW / 2
            const bandW = i === 0 || i === n - 1 ? slotW / 2 + xInset : slotW

            return (
              <g
                key={`${pt.label}-${i}`}
                tabIndex={0}
                onPointerEnter={showTip}
                onFocus={showTip}
                className="cursor-pointer outline-none transition-opacity duration-150"
                style={{ opacity: dimmed ? 0.35 : 1 }}
              >
                <circle cx={pt.x} cy={pt.y} r={isAct ? 13 : isWarn || isWin ? 11 : 8} fill={dotColor} opacity={isAct ? 0.28 : 0.18} />
                <circle cx={pt.x} cy={pt.y} r={isAct ? 6.5 : isWarn || isWin ? 5.5 : 4.5} fill={dotColor} stroke="var(--color-surface)" strokeWidth={2} />

                {pt.callout ? (
                  <g>
                    <rect
                      x={pillX}
                      y={pillY}
                      width={pillW}
                      height={20}
                      rx={10}
                      fill={isWarn ? 'color-mix(in srgb, #f87171 16%, var(--color-surface))' : 'color-mix(in srgb, var(--color-blog) 16%, var(--color-surface))'}
                      stroke={isWarn ? 'color-mix(in srgb, #f87171 55%, transparent)' : 'color-mix(in srgb, var(--color-blog) 50%, transparent)'}
                    />
                    <text
                      x={pillX + pillW / 2}
                      y={pillY + 13.5}
                      textAnchor="middle"
                      className="font-mono text-[10px] font-semibold tabular-nums"
                      fill={isWarn ? WARN_HEX : 'var(--color-blog)'}
                    >
                      {pt.callout}
                    </text>
                  </g>
                ) : (
                  <text
                    x={pt.x}
                    y={pt.y - 12}
                    textAnchor="middle"
                    className={`font-mono text-[10.5px] tabular-nums ${isWin ? 'fill-[var(--color-fg)] font-semibold' : 'fill-[var(--color-muted)]'}`}
                  >
                    {fmtNum(pt.value)}
                  </text>
                )}

                <text x={pt.x} y={baseY + 20} textAnchor="middle" className="fill-[var(--color-fg)] font-display text-[12px] font-medium">
                  {pt.label}
                </text>
                {pt.commit && (
                  <text x={pt.x} y={baseY + 35} textAnchor="middle" className="fill-[var(--color-muted)] font-mono text-[10px]">
                    {pt.commit}
                  </text>
                )}

                <rect x={bandX} y={pad.top - 12} width={Math.max(28, bandW)} height={plotH + 54} fill="transparent" />
              </g>
            )
          })}
        </svg>
        <FloatingTooltip tip={tip} stageRef={stageRef} />
      </div>
    </ChartCard>
  )
}

/* ------------------------------------------------------------------ */
/* 4. BenchmarkRings — radial gauges for order-of-magnitude gains      */
/* ------------------------------------------------------------------ */
export type RingItem = {
  label: string
  before: number
  after: number
  beforeLabel: string
  afterLabel: string
  delta: string
  deltaSub?: string
  detail?: string
}

export function BenchmarkRings({
  title,
  subtitle,
  footer,
  items,
}: {
  title: string
  subtitle?: string
  footer?: string
  items: RingItem[]
}) {
  const uid = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [tip, setTip] = useState<TooltipData | null>(null)

  const size = 140
  const cx = size / 2
  const cy = size / 2
  const rOuter = 58
  const rInner = 45
  const cInner = 2 * Math.PI * rInner

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      footer={footer}
      legend={[
        { label: 'Optimised (remaining %)', color: 'var(--color-blog)' },
        { label: 'Baseline (100%)', color: 'var(--color-muted)' },
      ]}
    >
      <div
        ref={stageRef}
        className="relative grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-4 sm:p-4"
        onPointerLeave={() => {
          setActive(null)
          setTip(null)
        }}
      >
        {items.map((item, idx) => {
          const frac = item.before > 0 ? Math.min(1, Math.max(0, item.after / item.before)) : 0
          const visualFrac = Math.max(0.035, frac)
          const dashOffset = cInner * (1 - visualFrac)
          const pctSaved = item.before > 0 ? ((item.before - item.after) / item.before) * 100 : 0
          const isAct = active === idx
          const dimmed = active !== null && !isAct

          const showTip = () => {
            setActive(idx)
            setTip({
              title: item.label,
              sub: item.detail ?? `${pctSaved.toFixed(1)}% drop`,
              badge: item.delta,
              badgeTone: 'win',
              rows: [
                { label: 'Optimised', color: 'var(--color-blog)', value: item.afterLabel, win: true },
                { label: 'Baseline', color: 'var(--color-muted)', value: item.beforeLabel, win: false },
              ],
              anchorX: (idx + 0.5) / Math.max(items.length, 1),
              anchorY: 0.2,
            })
          }

          return (
            <div
              key={item.label}
              tabIndex={0}
              onPointerEnter={showTip}
              onFocus={showTip}
              className={`flex cursor-pointer flex-col items-center rounded-xl border p-3 text-center outline-none transition-all duration-150 ${
                isAct
                  ? 'border-[var(--color-blog)] bg-[var(--color-blog)]/8'
                  : 'border-[var(--color-border)] bg-surface-2/30'
              }`}
              style={{ opacity: dimmed ? 0.34 : 1 }}
            >
              <svg viewBox={`0 0 ${size} ${size}`} className="block h-[116px] w-[116px]" role="img" aria-label={`${item.label}: ${item.beforeLabel} to ${item.afterLabel}`}>
                <defs>
                  <linearGradient id={`${uid}-r${idx}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--color-blog)" />
                    <stop offset="100%" stopColor="color-mix(in srgb, var(--color-blog) 65%, var(--color-project))" />
                  </linearGradient>
                </defs>
                <circle cx={cx} cy={cy} r={rOuter} fill="none" stroke="var(--color-muted)" strokeWidth={6.5} opacity={0.32} />
                <circle cx={cx} cy={cy} r={rInner} fill="none" stroke="var(--color-surface-2)" strokeWidth={7} />
                <circle
                  cx={cx}
                  cy={cy}
                  r={rInner}
                  fill="none"
                  stroke={`url(#${uid}-r${idx})`}
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeDasharray={cInner.toFixed(2)}
                  strokeDashoffset={dashOffset.toFixed(2)}
                  transform={`rotate(-90 ${cx} ${cy})`}
                />
                <text
                  x={cx}
                  y={cy - 1}
                  textAnchor="middle"
                  className="fill-[var(--color-blog)] font-display font-semibold tabular-nums"
                  style={{ fontSize: item.delta.length >= 5 ? '17.5px' : '21px' }}
                >
                  {item.delta}
                </text>
                {item.deltaSub && (
                  <text x={cx} y={cy + 15} textAnchor="middle" className="fill-[var(--color-muted)] font-mono text-[10px]">
                    {item.deltaSub}
                  </text>
                )}
              </svg>
              <div className="mt-1.5 font-display text-xs font-semibold text-fg">{item.label}</div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-1 whitespace-nowrap font-mono text-[0.62rem] tabular-nums">
                <span className="text-muted">{item.beforeLabel}</span>
                <span className="text-muted/60" aria-hidden>→</span>
                <span className="font-semibold text-fg">{item.afterLabel}</span>
              </div>
            </div>
          )
        })}
        <FloatingTooltip tip={tip} stageRef={stageRef} />
      </div>
    </ChartCard>
  )
}
