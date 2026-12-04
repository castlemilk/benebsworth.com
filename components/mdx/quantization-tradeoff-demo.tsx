'use client'

/**
 * QuantizationTradeoffDemo — calibration is conservation.
 *
 * With a fixed code count, the calibration range spends resolution:
 * narrow buys step size in the dense region and clips the tail, wide
 * saves the tail at a coarser step. The reader sets bit width and range
 * over an illustrative weight distribution (dense cluster + sparse
 * tail) and watches the grid, the clipped mass, and two probe values
 * requantize live.
 *
 * Arithmetic verified against the chapter's three-bit example (unsigned,
 * symmetric zero point, s = u/qmax, q = clip(round(x/s)), xhat = q·s):
 *   range [0,7],  s=1: 3.1 → 3,   9.2 clips to 7
 *   range [0,14], s=2: 3.1 → 4,   9.2 survives at 10
 *
 * Decode payoff panel — weight-streaming floor, 1.5B params, 0.3 GB KV,
 * 50 GB/s: t = (P·bits/8 + KV)/B. FP16 66 ms, INT4 21 ms (3.14x), and
 * the unpacking trap: a materialized FP16 copy adds 6 GB of traffic,
 * erasing the win — compression is real only in the compiled graph.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const PARAMS = 1.5e9
const KV = 0.3e9
const BW = 50e9

function quantize(x: number, u: number, bits: number) {
  const qmax = 2 ** bits - 1
  const s = u / qmax
  const q = Math.max(0, Math.min(qmax, Math.round(x / s)))
  return { xhat: q * s, clipped: x > u, s }
}

// illustrative distribution: dense cluster + sparse tail, x in [0,14]
function density(x: number) {
  const cluster = Math.exp(-((x - 2.2) ** 2) / 1.8) * 1.0
  const tail = Math.exp(-((x - 9.5) ** 2) / 6) * 0.16
  const flat = 0.015
  return cluster + tail + flat
}

export function QuantizationTradeoffDemo() {
  const [bits, setBits] = useState(3)
  const [range, setRange] = useState(7)

  const m = useMemo(() => {
    const qmax = 2 ** bits - 1
    const s = range / qmax
    const p31 = quantize(3.1, range, bits)
    const p92 = quantize(9.2, range, bits)
    // clip mass: integrate density beyond range
    let clipMass = 0
    let total = 0
    const steps = 400
    for (let i = 0; i < steps; i++) {
      const x = (i / steps) * 14
      const d = density(x)
      total += d
      if (x > range) clipMass += d
    }
    // decode floor
    const bytesPerToken = (PARAMS * bits) / 8 + KV
    const floorMs = (bytesPerToken / BW) * 1000
    const fp16Ms = ((PARAMS * 16) / 8 + KV) / BW * 1000
    const trapMs = (((PARAMS * bits) / 8 + 6e9) + KV) / BW * 1000
    return { qmax, s, p31, p92, clipShare: clipMass / total, floorMs, speedup: fp16Ms / floorMs, trapMs, fp16Ms }
  }, [bits, range])

  // distribution path geometry
  const W = 640
  const H = 150
  const padL = 12
  const padB = 20
  const xmax = 14
  const px = (x: number) => padL + (x / xmax) * (W - padL - 16)
  let ymax = 0
  for (let i = 0; i <= 140; i++) ymax = Math.max(ymax, density((i / 140) * xmax))
  const py = (d: number) => H - padB - (d / ymax) * (H - padB - 14)
  const distPath = useMemo(() => {
    const pts: string[] = [`M${px(0)},${H - padB}`]
    for (let i = 0; i <= 200; i++) {
      const x = (i / 200) * xmax
      pts.push(`L${px(x).toFixed(1)},${py(density(x)).toFixed(1)}`)
    }
    pts.push(`L${px(xmax)},${H - padB} Z`)
    return pts.join(' ')
  }, [])

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The calibration trade, live: fixed codes, movable range. Narrow the range and the dense region sharpens while the tail clips red; widen it and the tail survives at a coarser step. The decode floor below prices the same bit width in milliseconds.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          bit width
          <input type="range" min={2} max={8} step={1} value={bits}
            onChange={(e) => setBits(Number(e.target.value))}
            className="w-20 accent-foreground" aria-label="bit width" />
          <span className="font-mono text-foreground">{bits}-bit · {m.qmax + 1} codes</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          calibration range
          <input type="range" min={4} max={14} step={1} value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="calibration range upper bound" />
          <span className="font-mono text-foreground">[0, {range}] · step {m.s.toFixed(2)}</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`weight distribution with quantization grid: step ${m.s.toFixed(2)}, ${(m.clipShare * 100).toFixed(1)} percent of mass clipped`}>
        {/* distribution fill */}
        <path d={distPath} fill="var(--foreground)" opacity={0.1} />
        {/* clipped region highlight */}
        {range < xmax && (
          <rect x={px(range)} y={12} width={px(xmax) - px(range)} height={H - padB - 12} fill="#dc2626" opacity={0.1} />
        )}
        {/* grid lines */}
        {Array.from({ length: m.qmax + 1 }, (_, i) => i * m.s).filter((v) => v <= xmax).map((v) => (
          <line key={v} x1={px(v)} y1={12} x2={px(v)} y2={H - padB} stroke="var(--foreground)" strokeWidth={0.5} opacity={0.25} />
        ))}
        {/* range boundary */}
        <line x1={px(range)} y1={8} x2={px(range)} y2={H - padB} stroke="#dc2626" strokeWidth={1.5} />
        {/* probes */}
        <line x1={px(3.1)} y1={H - padB - 4} x2={px(3.1)} y2={H - padB} stroke="var(--foreground)" strokeWidth={2} opacity={0.85} />
        <line x1={px(9.2)} y1={H - padB - 4} x2={px(9.2)} y2={H - padB} stroke="var(--foreground)" strokeWidth={2} opacity={0.85} />
        <text x={px(3.1)} y={H - 4} fontSize={9} textAnchor="middle" fill="var(--foreground)" opacity={0.7} fontFamily="var(--font-mono), monospace">3.1</text>
        <text x={px(9.2)} y={H - 4} fontSize={9} textAnchor="middle" fill="var(--foreground)" opacity={0.7} fontFamily="var(--font-mono), monospace">9.2</text>
        <text x={Math.min(px(range), W - 20)} y={10} fontSize={9} textAnchor={px(range) > W - 110 ? 'end' : 'middle'} fill="#dc2626" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          {range < xmax ? `clips beyond ${range}` : 'nothing clips'}
        </text>
      </svg>

      {/* probe readouts */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">3.1 → </span>
          <span className="text-foreground whitespace-nowrap">{m.p31.xhat.toFixed(1)}</span>
          <span className="text-muted-foreground"> (err {Math.abs(m.p31.xhat - 3.1).toFixed(1)})</span>
        </div>
        <div>
          <span className="text-muted-foreground">9.2 → </span>
          <span className={m.p92.clipped ? 'font-semibold text-red-600 dark:text-red-400' : 'text-foreground'}>
            {m.p92.xhat.toFixed(1)}{m.p92.clipped ? ' clipped' : ''}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">mass clipped </span>
          <span className={m.clipShare > 0.05 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-foreground'}>
            {(m.clipShare * 100).toFixed(1)}%
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">dense-region error </span>
          <span className="text-foreground whitespace-nowrap">±{(m.s / 2).toFixed(2)}</span>
        </div>
      </div>

      {/* decode payoff */}
      <div className="mt-4 border-t border-border/60 pt-3">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
          <div>
            <span className="text-muted-foreground">decode floor </span>
            <span className="text-foreground whitespace-nowrap">{m.floorMs.toFixed(0)} ms/token</span>
          </div>
          <div>
            <span className="text-muted-foreground">vs FP16 </span>
            <span className={m.speedup > 1.5 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>
              {m.speedup.toFixed(2)}×
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">with unpacking trap </span>
            <span className={m.trapMs > m.fp16Ms ? 'font-semibold text-red-600 dark:text-red-400' : 'text-foreground'}>
              {m.trapMs.toFixed(0)} ms{m.trapMs > m.fp16Ms ? ' — slower than FP16' : ''}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">bandwidth-bound </span>
            <span className="text-foreground whitespace-nowrap">{((PARAMS * bits) / 8 / 1e9).toFixed(2)} GB/token</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {bits === 3 && range === 7
            ? "The book's exact case: narrow range, step 1 — 3.1 rounds beautifully to 3, and 9.2 is destroyed at 7. If the tail concentrates in night-cyclist frames, this is how a 93% recall is manufactured."
            : bits === 3 && range === 14
              ? "The book's other case: wide range, step 2 — 9.2 survives at 10, but 3.1 now costs a full unit of error. Conservation: the codes are fixed, the trade is not optional."
              : m.trapMs > m.fp16Ms
                ? 'The trap is live: unpacking through a materialized FP16 copy adds 6 GB of traffic and the compressed path runs slower than what it compressed. Read the trace, not the ratio.'
                : 'Precision acts directly on the bottleneck here because decode is bandwidth-bound: every bit of width is milliseconds of floor, per token, forever.'}
        </p>
      </div>
    </figure>
  )
}

export default QuantizationTradeoffDemo
