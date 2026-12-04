'use client'

/**
 * RooflineExplorerDemo — the workload picks the winner.
 *
 * The chapter's two fictional devices on one log-log roofline: machine A
 * (100 TFLOP/s, 500 GB/s — compute-heavy, ridge at 200) against machine
 * B (50 TFLOP/s, 1,000 GB/s — bandwidth-heavy, ridge at 50). The curves
 * cross at intensity 100 FLOP/byte, NOT at either ridge. A batch slider
 * moves the projection's operating point along I(b) = 4096b/(4096+2b),
 * flipping the winner at batch ~105.
 *
 * Arithmetic verified against the chapter (4096x4096 FP16 projection,
 * one-pass device-memory model, O = 2mkb, D = 2(mk+kb+mb)):
 *   batch 1:   I = 1.00,  A floor 67.14 us vs B 33.57 us — B wins 2x
 *   batch 256: I = 227.6, A floor 85.9 us vs B 171.8 us — A wins 2x
 *   crossover: I = 100 at batch ~105.13 (105 below, 106 above)
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const M = 4096
const K = 4096

const DEVICES = {
  A: { name: 'A · compute machine', peak: 100e12, bw: 500e9, color: '#d4a24e' },
  B: { name: 'B · bandwidth machine', peak: 50e12, bw: 1000e9, color: '#818cf8' },
} as const

function projection(b: number) {
  const O = 2 * M * K * b
  const D = 2 * (M * K + K * b + M * b)
  return { O, D, I: O / D }
}

function floorUs(dev: (typeof DEVICES)[keyof typeof DEVICES], O: number, D: number) {
  return Math.max(D / dev.bw, O / dev.peak) * 1e6
}

const LOGX_MIN = Math.log10(0.5)
const LOGX_MAX = Math.log10(600)
const LOGY_MIN = Math.log10(0.2) // TFLOP/s
const LOGY_MAX = Math.log10(200)

export function RooflineExplorerDemo() {
  const [batch, setBatch] = useState(1)

  const m = useMemo(() => {
    const { O, D, I } = projection(batch)
    const flA = floorUs(DEVICES.A, O, D)
    const flB = floorUs(DEVICES.B, O, D)
    const winner = flA < flB ? 'A' : 'B'
    const margin = Math.max(flA, flB) / Math.min(flA, flB)
    return { O, D, I, flA, flB, winner, margin }
  }, [batch])

  // chart geometry
  const W = 640
  const H = 250
  const padL = 52
  const padB = 30
  const px = (i: number) => padL + ((Math.log10(i) - LOGX_MIN) / (LOGX_MAX - LOGX_MIN)) * (W - padL - 16)
  const py = (t: number) => H - padB - ((Math.log10(t) - LOGY_MIN) / (LOGY_MAX - LOGY_MIN)) * (H - padB - 14)

  // roofline paths in TFLOP/s
  const roofline = (dev: (typeof DEVICES)[keyof typeof DEVICES]) => {
    const pts: string[] = []
    for (let i = 0; i <= 200; i++) {
      const x = 10 ** (LOGX_MIN + (i / 200) * (LOGX_MAX - LOGX_MIN))
      const rate = Math.min(dev.peak, dev.bw * x) / 1e12
      pts.push(`${i === 0 ? 'M' : 'L'}${px(x).toFixed(1)},${py(rate).toFixed(1)}`)
    }
    return pts.join(' ')
  }

  // operating point rate per device at the workload intensity
  const opRate = (dev: (typeof DEVICES)[keyof typeof DEVICES]) => Math.min(dev.peak, dev.bw * m.I) / 1e12

  const ticks = [1, 10, 100]
  const yticks = [1, 10, 100]

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        Two fictional machines, one roofline each, and the same projection's operating point sweeping with batch. The winner flips where the curves cross — intensity 100, batch ≈ 105 — not at either ridge.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          batch size
          <input type="range" min={1} max={512} step={1} value={batch}
            onChange={(e) => setBatch(Number(e.target.value))}
            className="w-44 accent-foreground" aria-label="batch size" />
          <span className="font-mono text-foreground">{batch}</span>
        </label>
        <span className="font-mono text-xs text-muted-foreground">
          intensity <span className="text-foreground whitespace-nowrap">{m.I.toFixed(1)} FLOP/byte</span>
          {m.I < 100 ? ' — bandwidth country' : ' — compute country'}
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`roofline: at batch ${batch}, device ${m.winner} wins by ${m.margin.toFixed(2)} times`}>
        {/* axes */}
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {ticks.map((t) => (
          <text key={t} x={px(t)} y={H - padB + 15} fontSize={9} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {t}
          </text>
        ))}
        {yticks.map((t) => (
          <text key={t} x={padL - 6} y={py(t) + 3} fontSize={9} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {t}
          </text>
        ))}
        <text x={px(10)} y={H - 4} fontSize={9.5} textAnchor="middle" fill="var(--foreground)" opacity={0.6} fontFamily="var(--font-mono), monospace">
          arithmetic intensity (FLOP/byte, log)
        </text>
        <text x={14} y={py(10)} fontSize={9.5} fill="var(--foreground)" opacity={0.6} fontFamily="var(--font-mono), monospace"
          transform={`rotate(-90 14 ${py(10)})`} textAnchor="middle">
          rate (TFLOP/s, log)
        </text>
        {/* crossover line at I = 100 */}
        <line x1={px(100)} y1={8} x2={px(100)} y2={H - padB} stroke="#dc2626" strokeWidth={1} strokeDasharray="4 3" opacity={0.6} />
        <text x={px(100)} y={8} fontSize={9} textAnchor="middle" fill="#dc2626" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          crossover
        </text>
        {/* rooflines */}
        <path d={roofline(DEVICES.A)} fill="none" stroke={DEVICES.A.color} strokeWidth={2} />
        <path d={roofline(DEVICES.B)} fill="none" stroke={DEVICES.B.color} strokeWidth={2} />
        {/* operating points */}
        <circle cx={px(m.I)} cy={py(opRate(DEVICES.A))} r={5} fill={DEVICES.A.color} stroke="var(--background)" strokeWidth={1.5} />
        <circle cx={px(m.I)} cy={py(opRate(DEVICES.B))} r={5} fill={DEVICES.B.color} stroke="var(--background)" strokeWidth={1.5} />
        {/* device labels at plateaus */}
        <text x={W - 24} y={py(100) - 8} fontSize={10} textAnchor="end" fill={DEVICES.A.color} fontFamily="var(--font-mono), monospace" fontWeight={600}>
          A: 100 TF/s · 500 GB/s
        </text>
        <text x={W - 24} y={py(50) + 14} fontSize={10} textAnchor="end" fill={DEVICES.B.color} fontFamily="var(--font-mono), monospace" fontWeight={600}>
          B: 50 TF/s · 1,000 GB/s
        </text>
      </svg>

      {/* floor readouts */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">A floor </span>
          <span className={m.winner === 'A' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>
            {m.flA.toFixed(1)} µs
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">B floor </span>
          <span className={m.winner === 'B' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>
            {m.flB.toFixed(1)} µs
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">winner </span>
          <span className="font-semibold text-foreground">
            {m.winner} by {m.margin.toFixed(2)}×
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">bound by </span>
          <span className="text-foreground whitespace-nowrap">{m.I < 100 ? 'memory supply' : 'matrix compute'}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {batch === 1
          ? 'Batch 1: intensity 1.0, both machines memory-bound, and the 2x bandwidth advantage is a 2x win — this is decode serving in one picture.'
          : batch >= 105 && batch <= 107
            ? 'You are standing on the crossover: one sample of batch size either way flips which machine you should buy.'
            : batch > 107
              ? 'Batched high, the weight read amortizes across columns and compute is the wall — the same matrix now wants the opposite machine.'
              : 'Below the crossover the bandwidth machine wins everywhere, regardless of how much matrix compute A owns.'}
      </p>
    </figure>
  )
}

export default RooflineExplorerDemo
