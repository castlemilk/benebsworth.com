'use client'

import { useMemo } from 'react'
import type { StudyChart } from '@/lib/gen/study'
import { ScrollReveal } from '@/components/ui/scroll-reveal'

/**
 * XY figure — continuous numeric relationships: crossover curves, scaling
 * laws, growth and collapse relationships. Purpose-built because the
 * vendored line machinery is time-series-only and has no log scales, and
 * the packet content is exactly the content log scales exist for:
 * attention's quadratic against the linear GEMMs, KV cache against context,
 * fleet MTBF collapsing hyperbolically.
 *
 * Dense, honest data comes from the charts.json author — this component is
 * a pure renderer. Series carry end-of-line labels rather than a legend
 * block; markers are dashed verticals at crossings and thresholds.
 * Theme-aware via CSS vars; no animation loop.
 */

const W = 640
const H = 250
const padL = 62
const padR = 118
const padT = 18
const padB = 38

function compact(v: number): string {
  if (v === 0) return '0'
  const abs = Math.abs(v)
  if (abs >= 1e12) return `${+(v / 1e12).toPrecision(2)}T`
  if (abs >= 1e9) return `${+(v / 1e9).toPrecision(2)}B`
  if (abs >= 1e6) return `${+(v / 1e6).toPrecision(2)}M`
  // K-compacting starts at 1e4: 1000-9999 print in full, because four-digit
  // values are often exact quantities (years, context lengths) where 2K is wrong
  if (abs >= 1e4) return `${+(v / 1e3).toPrecision(2)}K`
  // exact integers print in full — toPrecision(2) would corrupt them
  // (2020 -> "2.0e+3" -> 2000), and year/context axes carry exact quantities
  if (abs >= 1) return Number.isInteger(v) ? String(v) : `${+v.toPrecision(2)}`
  // sub-unit magnitudes: exponential notation, trailing mantissa zeros stripped,
  // so log-decade ticks read 1e-6, 1e-7 consistently instead of 0.000001 vs 1e-7
  if (abs < 0.01) {
    const [m, e] = v.toExponential(1).split('e')
    return `${m.replace(/\.0$/, '')}e${e}`
  }
  return `${+v.toPrecision(2)}`
}

function ticksLog(min: number, max: number): number[] {
  const out: number[] = []
  const lo = Math.ceil(Math.log10(min))
  const hi = Math.floor(Math.log10(max))
  for (let e = lo; e <= hi; e++) out.push(10 ** e)
  // a span under ~1.5 decades yields one or zero major ticks, leaving the axis
  // unanchored — fill with the 2x and 5x minor ticks of each spanned decade
  if (out.length < 3) {
    const minors: number[] = []
    for (let e = Math.floor(Math.log10(min)); e <= hi; e++) {
      for (const m of [2, 5]) {
        const v = m * 10 ** e
        if (v >= min && v <= max) minors.push(v)
      }
    }
    out.push(...minors)
    out.sort((a, b) => a - b)
  }
  return out
}

function ticksLinear(min: number, max: number, count = 4): number[] {
  // d3-style nice stepping: 1/2/5 × 10^n steps snapped to round values, so
  // ticks land on 0/100/200/300 rather than 0/81/162/243
  const span = max - min || 1
  const rawStep = span / count
  const mag = 10 ** Math.floor(Math.log10(rawStep))
  const norm = rawStep / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const lo = Math.ceil(min / step - 1e-9) * step
  const out: number[] = []
  for (let v = lo; v <= max + 1e-9; v += step) out.push(+v.toPrecision(10))
  return out
}


type EndLabel = { key: string; x: number; y: number; ly: number; color: string; label: string }

/** Spread end-of-line labels to a minimum vertical separation, keeping them
 * as close as possible to their series' terminal points. */
function endLabels(
  chart: StudyChart,
  model: { xs: number[]; tx: (x: number) => number; ty: (y: number) => number },
): EndLabel[] {
  const MIN_GAP = 12
  const lastX = model.tx(model.xs[model.xs.length - 1])
  const rows = chart.series
    .map((s) => ({
      key: s.key,
      x: lastX,
      y: model.ty(s.values[s.values.length - 1]),
      ly: 0,
      color: s.color || 'var(--chart-1)',
      label: s.label,
    }))
    .sort((a, b) => a.y - b.y)
  for (let i = 0; i < rows.length; i++) {
    rows[i].ly = i === 0 ? rows[i].y : Math.max(rows[i].y, rows[i - 1].ly + MIN_GAP)
  }
  // re-center the stack on the mean terminal position so labels don't drift south
  const meanY = rows.reduce((a, r) => a + r.y, 0) / rows.length
  const meanLy = rows.reduce((a, r) => a + r.ly, 0) / rows.length
  const shift = meanY - meanLy
  for (const r of rows) r.ly = Math.min(Math.max(r.ly + shift, padT + 6), H - padB - 4)
  return rows
}

export function XYFigure({ chart }: { chart: StudyChart }) {
  const model = useMemo(() => {
    const xs = chart.xPoints.map((x) => Number(String(x).replace(/,/g, '')))
    const xLog = chart.xScale === 'log'
    const yLog = chart.yScale === 'log'

    const xMin = Math.min(...xs)
    const xMax = Math.max(...xs)
    let yMin = Infinity
    let yMax = -Infinity
    for (const s of chart.series) {
      for (const v of s.values) {
        if (v < yMin) yMin = v
        if (v > yMax) yMax = v
      }
    }
    if (yLog) {
      yMin = Math.max(yMin, 1e-12)
      // pad a little inside the decades
      yMin = yMin / 1.6
      yMax = yMax * 1.6
    } else {
      const span = yMax - yMin || 1
      yMin = Math.max(0, yMin - span * 0.06)
      yMax = yMax + span * 0.08
    }

    const tx = (x: number) => {
      const f = xLog
        ? (Math.log10(x) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin))
        : (x - xMin) / (xMax - xMin)
      return padL + f * (W - padL - padR)
    }
    const ty = (y: number) => {
      const f = yLog
        ? (Math.log10(y) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))
        : (y - yMin) / (yMax - yMin)
      return padT + (1 - f) * (H - padT - padB)
    }

    const xTicks = xLog ? ticksLog(xMin, xMax) : ticksLinear(xMin, xMax)
    const yTicks = yLog ? ticksLog(yMin, yMax) : ticksLinear(yMin, yMax)

    return { xs, xLog, yLog, xMin, xMax, yMin, yMax, tx, ty, xTicks, yTicks }
  }, [chart])

  const { tx, ty, xTicks, yTicks } = model

  return (
    <ScrollReveal><div role="img" aria-label={`${chart.title}: XY chart, ${chart.yLabel} against ${chart.xLabel}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
        {/* gridlines + y tick labels */}
        {model.yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={padL} y1={ty(v)} x2={W - padR} y2={ty(v)} stroke="var(--foreground)" opacity={0.09} />
            <text x={padL - 7} y={ty(v) + 3.5} fontSize={9.5} fill="var(--foreground)" opacity={0.6} textAnchor="end" fontFamily="var(--font-mono), monospace">
              {compact(v)}
            </text>
          </g>
        ))}
        {/* x ticks */}
        {model.xTicks.map((v) => (
          <text key={`x${v}`} x={tx(v)} y={H - padB + 15} fontSize={9.5} fill="var(--foreground)" opacity={0.6} textAnchor="middle" fontFamily="var(--font-mono), monospace">
            {compact(v)}
          </text>
        ))}
        {/* axis captions */}
        <text x={(padL + W - padR) / 2} y={H - 5} fontSize={10} fill="var(--foreground)" opacity={0.62} textAnchor="middle">
          {chart.xLabel}{model.xLog ? ' · log' : ''}
        </text>
        <text x={padL - 2} y={padT - 7} fontSize={10} fill="var(--foreground)" opacity={0.62}>
          {chart.yLabel}{model.yLog ? ' · log' : ''}
        </text>

        {/* markers: dashed verticals at crossings and thresholds */}
        {(chart.markers ?? []).map((m, i) => (
          <g key={`m${i}`}>
            <line
              x1={tx(m.x)}
              y1={padT}
              x2={tx(m.x)}
              y2={H - padB}
              stroke="var(--foreground)"
              strokeWidth={0.9}
              strokeDasharray="3 4"
              opacity={0.4}
            />
            <text
              x={tx(m.x)}
              y={padT + 10 + i * 11}
              fontSize={9.5}
              fill="var(--foreground)"
              opacity={0.75}
              textAnchor="middle"
              fontStyle="italic"
            >
              {m.label}
            </text>
          </g>
        ))}

        {/* series — end labels are de-collided below */}
        {chart.series.map((s) => {
          const pts = model.xs.map((x, i) => `${tx(x)},${ty(s.values[i])}`).join(' ')
          return (
            <polyline
              key={s.key}
              points={pts}
              fill="none"
              stroke={s.color || 'var(--chart-1)'}
              strokeWidth={2.2}
              opacity={0.92}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )
        })}
        {endLabels(chart, model).map(({ key, x, y, color, label, ly }) => (
          <g key={`lab${key}`}>
            {Math.abs(ly - y) > 4 && (
              <line x1={x + 4} y1={y} x2={x + 5} y2={ly - 3} stroke={color} strokeWidth={0.7} opacity={0.5} />
            )}
            <text x={x + 7} y={ly + 3.5} fontSize={10} fontWeight={600} fill={color} opacity={0.95}>
              {label.length > 18 ? `${label.slice(0, 17)}…` : label}
            </text>
          </g>
        ))}
      </svg>
    </div></ScrollReveal>
  )
}
