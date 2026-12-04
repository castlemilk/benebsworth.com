'use client'

/**
 * FloorIsBandwidthDemo — bandwidth is baked into the package.
 *
 * The procurement question made answerable: part A (4,000 TFLOP/s FP8,
 * 8 TB/s HBM3) vs part B (2,000 TFLOP/s, 16 TB/s HBM4) serving a 2 TB
 * model. Batch-1 decode intensity is 1 FLOP/B, hundreds of times below
 * both ridges, so per-token time is bytes/bandwidth: A floors at 250 ms
 * and fails the 150 ms SLO; B delivers 125 ms and passes. But batch the
 * workload and the answer flips — above batch ~250 the memory term
 * amortizes away and A's superior peak wins. The same model is a
 * different purchase at different batch sizes.
 *
 * Model: per-token ms = max(compute_per_token, memory_per_batch / batch)
 *   compute/token: A 0.5 ms (2e12 FLOP @ 4e15), B 1.0 ms (@ 2e15)
 *   memory/batch:  A 250 ms (2e12 B @ 8e12 B/s), B 125 ms (@ 16e12)
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const W_BYTES = 2e12
const FLOOR_MS = 150
const PARTS = {
  A: { r: 4e15, bw: 8e12, computeMs: 2e12 / 4e15 * 1000, memMs: W_BYTES / 8e12 * 1000, color: '#7c86ff', label: 'A — 4,000 TFLOP/s · 8 TB/s' },
  B: { r: 2e15, bw: 16e12, computeMs: 2e12 / 2e15 * 1000, memMs: W_BYTES / 16e12 * 1000, color: '#d4a24e', label: 'B — 2,000 TFLOP/s · 16 TB/s' },
}
const perToken = (p: typeof PARTS.A, batch: number) => Math.max(p.computeMs, p.memMs / batch)

export function FloorIsBandwidthDemo() {
  const [logBatch, setLogBatch] = useState(0) // 2^0 = batch 1
  const batch = Math.round(Math.pow(2, logBatch))

  const m = useMemo(() => {
    const aMs = perToken(PARTS.A, batch)
    const bMs = perToken(PARTS.B, batch)
    const winner = aMs <= bMs ? 'A' : 'B'
    const aUtil = (PARTS.A.computeMs / aMs) * 100
    return { aMs, bMs, winner, aUtil, aPass: aMs <= FLOOR_MS, bPass: bMs <= FLOOR_MS }
  }, [batch])

  const W = 640
  const H = 200
  const padL = 46
  const padB = 26
  const bMax = 1024
  // log-log: x batch 1..1024, y latency 0.1..400 ms
  const lx = (b: number) => padL + (Math.log2(b) / Math.log2(bMax)) * (W - padL - 16)
  const yMin = 0.1
  const yMax = 400
  const ly = (ms: number) => H - padB - ((Math.log10(ms) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * (H - padB - 12)
  const curve = (p: typeof PARTS.A) => {
    const pts: string[] = []
    for (let i = 0; i <= 140; i++) {
      const b = Math.pow(2, (i / 140) * Math.log2(bMax))
      pts.push(`${i === 0 ? 'M' : 'L'}${lx(b).toFixed(1)},${ly(perToken(p, b)).toFixed(1)}`)
    }
    return pts.join(' ')
  }

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The procurement question, live: per-token latency against batch size for both parts serving the 2 TB model. At batch 1 the floor is pure bandwidth — B passes, A fails. Slide the batch up and the answer flips.
      </figcaption>

      <label className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        batch size
        <input type="range" min={0} max={10} step={0.1} value={logBatch}
          onChange={(e) => setLogBatch(Number(e.target.value))}
          className="w-36 accent-foreground" aria-label="batch size, log scale" />
        <span className="font-mono text-foreground">{batch}</span>
      </label>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`at batch ${batch}: part A ${m.aMs.toFixed(1)} ms, part B ${m.bMs.toFixed(1)} ms per token`}>
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[1, 8, 64, 512].map((b) => (
          <text key={b} x={lx(b)} y={H - padB + 13} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {b}
          </text>
        ))}
        <text x={W / 2} y={H - 2} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.5} fontFamily="var(--font-mono), monospace">
          batch size →
        </text>
        {[1, 10, 100].map((ms) => (
          <text key={ms} x={padL - 5} y={ly(ms) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {ms}ms
          </text>
        ))}
        {/* 150 ms floor */}
        <line x1={padL} y1={ly(FLOOR_MS)} x2={W - 16} y2={ly(FLOOR_MS)} stroke="#dc2626" strokeWidth={1.2} strokeDasharray="6 4" />
        <text x={W - 20} y={ly(FLOOR_MS) - 5} fontSize={9} textAnchor="end" fill="#dc2626" fontFamily="var(--font-mono), monospace">
          150 ms floor
        </text>
        {/* batch 250 crossover marker */}
        <line x1={lx(250)} y1={8} x2={lx(250)} y2={H - padB} stroke="var(--foreground)" strokeWidth={0.8} strokeDasharray="2 3" opacity={0.35} />
        <text x={lx(250)} y={16} fontSize={8} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
          crossover
        </text>
        {/* curves */}
        <path d={curve(PARTS.A)} fill="none" stroke={PARTS.A.color} strokeWidth={2.5} />
        <path d={curve(PARTS.B)} fill="none" stroke={PARTS.B.color} strokeWidth={2.5} />
        {/* operating points */}
        <circle cx={lx(batch)} cy={ly(m.aMs)} r={5.5} fill={PARTS.A.color} stroke="var(--background)" strokeWidth={1.5} />
        <circle cx={lx(batch)} cy={ly(m.bMs)} r={5.5} fill={PARTS.B.color} stroke="var(--background)" strokeWidth={1.5} />
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: PARTS.A.color }} />{PARTS.A.label}</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: PARTS.B.color }} />{PARTS.B.label}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
        <div>
          <span className="text-muted-foreground">A per-token </span>
          <span className="whitespace-nowrap" style={{ color: m.aPass ? 'var(--foreground)' : '#dc2626' }}>
            {m.aMs >= 10 ? m.aMs.toFixed(0) : m.aMs.toFixed(2)} ms{m.aPass ? '' : ' — fails'}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">B per-token </span>
          <span className="whitespace-nowrap" style={{ color: m.bPass ? 'var(--foreground)' : '#dc2626' }}>
            {m.bMs >= 10 ? m.bMs.toFixed(0) : m.bMs.toFixed(2)} ms{m.bPass ? '' : ' — fails'}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">winner at batch {batch} </span>
          <span className="text-foreground whitespace-nowrap">part {m.winner}</span>
        </div>
        <div>
          <span className="text-muted-foreground">A nameplate in use </span>
          <span className="text-foreground whitespace-nowrap">{m.aUtil < 1 ? m.aUtil.toFixed(2) : m.aUtil.toFixed(0)}%</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {batch === 1
          ? 'The opening question, answered: at batch 1 the floor is bytes ÷ bandwidth — A misses at 250 ms, B passes at 125 ms using a fraction of a percent of its FLOPs. The 4,000 TFLOP/s column never entered the calculation.'
          : batch < 250
            ? 'Both parts are memory-bound — the curves descend together, B exactly twice as fast because its bandwidth is exactly twice. FLOPs still irrelevant.'
            : batch < 500
              ? 'Past the crossover: B has hit its compute ceiling while A is still amortizing memory. The same model is now a different purchase — A wins on peak it can finally reach.'
              : 'Both compute-bound: the full 2× peak advantage is real here. Training and prefill live in this regime — batch-1 decode never does.'}
      </p>
    </figure>
  )
}

export default FloorIsBandwidthDemo
