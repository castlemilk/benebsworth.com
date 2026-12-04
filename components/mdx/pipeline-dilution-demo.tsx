'use client'

/**
 * PipelineDilutionDemo — where the speedup goes.
 *
 * The granularity boundary made tangible: a request pipeline of host
 * preprocessing plus inference, and a speedup slider applied ONLY to
 * inference (as every real accelerator does). The stage bar shows the
 * inference segment shrinking while preprocessing sits immobile; the
 * readout shows isolated vs end-to-end speedup diverging toward the
 * Amdahl asymptote 1/(1-f).
 *
 * Arithmetic verified against the chapter:
 *   canonical 8 ms preprocess + 10 ms inference at 5x:
 *     e2e = 18/(8+2) = 1.8x, asymptote 18/8 = 2.25x
 *   camera trap 4.5 ms preprocess + 15 ms inference at 7.5x:
 *     e2e = 19.5/(4.5+2) = 3.0x — the isolated 7.5x narrows to 3x
 *     because preprocessing never leaves the host.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

type Preset = { key: string; name: string; pre: number; inf: number; speedup: number }
const PRESETS: Preset[] = [
  { key: 'canonical', name: 'canonical pipeline', pre: 8, inf: 10, speedup: 5 },
  { key: 'camera', name: 'camera trap', pre: 4.5, inf: 15, speedup: 7.5 },
]

export function PipelineDilutionDemo() {
  const [presetKey, setPresetKey] = useState('canonical')
  const [speedup, setSpeedup] = useState(5)

  const preset = PRESETS.find((p) => p.key === presetKey) ?? PRESETS[0]

  const m = useMemo(() => {
    const { pre, inf } = preset
    const baseTotal = pre + inf
    const newInf = inf / speedup
    const newTotal = pre + newInf
    const e2e = baseTotal / newTotal
    const f = inf / baseTotal
    const asymptote = 1 / (1 - f)
    return { pre, inf, baseTotal, newInf, newTotal, e2e, f, asymptote }
  }, [preset, speedup])

  const applyPreset = (key: string) => {
    const p = PRESETS.find((x) => x.key === key)
    if (!p) return
    setPresetKey(key)
    setSpeedup(p.speedup)
  }

  // stage-bar geometry
  const W = 640
  const barX = 20
  const barW = W - 40
  const scale = barW / m.baseTotal
  const preW = m.pre * scale
  const infW = m.inf * scale
  const newInfW = m.newInf * scale

  // dilution curves in their own band (y 148-238): e2e vs isolated speedup 1..20
  const CY_TOP = 148
  const CY_H = 90
  const cx = (s: number) => 30 + ((s - 1) / 19) * (W - 60)
  const cy = (v: number) => CY_TOP + CY_H - ((v - 1) / 19) * CY_H
  const curvePts = useMemo(() => {
    const pts: string[] = []
    for (let i = 0; i <= 100; i++) {
      const sv = 1 + (i / 100) * 19
      const e = m.baseTotal / (m.pre + m.inf / sv)
      pts.push(`${i === 0 ? 'M' : 'L'}${cx(sv).toFixed(1)},${cy(e).toFixed(1)}`)
    }
    return pts.join(' ')
  }, [m.baseTotal, m.pre, m.inf])
  const isoPts = useMemo(() => {
    const pts: string[] = []
    for (let i = 0; i <= 20; i++) {
      const sv = 1 + (i / 20) * 19
      pts.push(`${i === 0 ? 'M' : 'L'}${cx(sv).toFixed(1)},${cy(sv).toFixed(1)}`)
    }
    return pts.join(' ')
  }, [])

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The dilution, live: the speedup applies only to inference — preprocessing never leaves the host. Watch the end-to-end gain peel away from the isolated claim toward its asymptote.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex gap-1.5" role="radiogroup" aria-label="pipeline preset">
          {PRESETS.map((p) => (
            <button key={p.key} role="radio" aria-checked={presetKey === p.key} onClick={() => applyPreset(p.key)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                presetKey === p.key ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-foreground/50'
              }`}>
              {p.name}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          inference speedup
          <input type="range" min={1} max={20} step={0.5} value={speedup}
            onChange={(e) => setSpeedup(Number(e.target.value))}
            className="w-32 accent-foreground" aria-label="inference speedup multiplier" />
          <span className="font-mono text-foreground">{speedup.toFixed(1)}×</span>
        </label>
      </div>

      {/* stage bars: before / after */}
      <svg viewBox={`0 0 ${W} 258`} width="100%" className="block" role="img"
        aria-label={`pipeline: end-to-end speedup ${m.e2e.toFixed(2)} times against isolated ${speedup.toFixed(1)} times`}>
        <text x={barX} y={14} fontSize={9.5} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
          before — {m.baseTotal.toFixed(1)} ms
        </text>
        <rect x={barX} y={20} width={preW} height={16} fill="var(--chart-4)" opacity={0.8} rx={1} />
        <rect x={barX + preW} y={20} width={infW} height={16} fill="var(--chart-1)" opacity={0.85} rx={1} />
        <text x={barX + preW / 2} y={32} fontSize={8.5} textAnchor="middle" fill="var(--background)" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          pre {m.pre}
        </text>
        <text x={barX + preW + infW / 2} y={32} fontSize={8.5} textAnchor="middle" fill="var(--background)" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          inference {m.inf}
        </text>
        <text x={barX} y={58} fontSize={9.5} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
          after — {m.newTotal.toFixed(1)} ms
        </text>
        <rect x={barX} y={64} width={preW} height={16} fill="var(--chart-4)" opacity={0.8} rx={1} />
        <rect x={barX + preW} y={64} width={Math.max(1, newInfW)} height={16} fill="var(--chart-1)" opacity={0.85} rx={1} />
        {newInfW > 40 && (
          <text x={barX + preW + newInfW / 2} y={76} fontSize={8.5} textAnchor="middle" fill="var(--background)" fontFamily="var(--font-mono), monospace" fontWeight={600}>
            {m.newInf.toFixed(1)}
          </text>
        )}
        {/* dilution chart: its own band below the bars */}
        <text x={barX} y={CY_TOP - 8} fontSize={9.5} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
          speedup claimed vs speedup delivered
        </text>
        <line x1={cx(1)} y1={CY_TOP + CY_H} x2={cx(20)} y2={CY_TOP + CY_H} stroke="var(--foreground)" strokeWidth={1} opacity={0.25} />
        <line x1={cx(1)} y1={CY_TOP} x2={cx(1)} y2={CY_TOP + CY_H} stroke="var(--foreground)" strokeWidth={1} opacity={0.25} />
        <path d={isoPts} fill="none" stroke="var(--foreground)" strokeWidth={1.2} opacity={0.4} />
        <path d={curvePts} fill="none" stroke="#dc2626" strokeWidth={1.8} />
        {/* asymptote */}
        {m.asymptote <= 19 && (
          <line x1={cx(1)} y1={cy(m.asymptote)} x2={cx(20)} y2={cy(m.asymptote)} stroke="#dc2626" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.5} />
        )}
        {/* current operating point */}
        <circle cx={cx(speedup)} cy={cy(speedup)} r={3.5} fill="var(--foreground)" opacity={0.5} />
        <circle cx={cx(speedup)} cy={cy(m.e2e)} r={4.5} fill="#dc2626" stroke="var(--background)" strokeWidth={1.5} />
        {[1, 10, 20].map((t) => (
          <text key={t} x={cx(t)} y={CY_TOP + CY_H + 12} fontSize={8} textAnchor="middle" fill="var(--foreground)" opacity={0.5} fontFamily="var(--font-mono), monospace">
            {t}×
          </text>
        ))}
      </svg>

      <div className="mt-1.5 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: 'var(--foreground)', opacity: 0.5 }} />isolated claim</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#dc2626' }} />end-to-end delivered</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 border-t border-dashed" style={{ borderColor: '#dc2626' }} />asymptote — the most the pipeline can ever gain</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">isolated claim </span>
          <span className="text-foreground whitespace-nowrap">{speedup.toFixed(1)}×</span>
        </div>
        <div>
          <span className="text-muted-foreground">end-to-end </span>
          <span className="font-semibold text-red-600 dark:text-red-400">{m.e2e.toFixed(2)}×</span>
        </div>
        <div>
          <span className="text-muted-foreground">asymptote </span>
          <span className="text-foreground whitespace-nowrap">{m.asymptote.toFixed(2)}×</span>
        </div>
        <div>
          <span className="text-muted-foreground">inference share </span>
          <span className="text-foreground whitespace-nowrap">{(m.f * 100).toFixed(0)}% of baseline</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {presetKey === 'camera'
          ? 'The camera trap exactly: the accelerator\'s isolated 7.5× narrows to about 3× end-to-end because JPEG decode, resize and normalize never leave the host. The vendor number is true — inside a boundary your deployment does not share.'
          : speedup >= 5 && speedup <= 5.5
            ? 'The book\'s case: a heroic kernel-level 5× improves the request from 18 ms to 10 — 1.8× where the user lives. Both numbers are honest; only one is the product.'
            : m.e2e > m.asymptote * 0.9
              ? 'You are near the asymptote: further inference speedup buys almost nothing. The preprocessing is now the bottleneck — a different engineering problem entirely.'
              : 'The gap between the two lines is where accelerator marketing lives. The accelerated fraction belongs to a particular change, measured in the baseline request.'}
      </p>
    </figure>
  )
}

export default PipelineDilutionDemo
