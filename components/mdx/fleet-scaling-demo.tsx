'use client'

/**
 * FleetScalingDemo — only one term does arithmetic.
 *
 * The opening question made answerable: scale the fleet and watch the
 * step decomposition shift. Compute halves when the fleet doubles; the
 * bubble and the exchange do not — so the 8.71 s step at 1,024 GPUs
 * becomes ~5.1 s at 2,048, a 1.71x speedup where leadership expected 2x.
 *
 * Model, faithful to the book's reference step:
 *   T(N) = 7.25·(1024/N) + 0.53 + 0.93   (compute scales, overheads don't)
 *   CI(N) = 6% · (N/1024) of fabric balance — per-replica FLOPs fall ~8x
 *   while exchange payload stays fixed: 6% at 1,024 → ~48% at 8,192,
 *   the book's "below ten percent" to "near half".
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const REF_N = 1024
const COMPUTE_REF = 7.25
const BUBBLE = 0.53
const EXCHANGE = 0.93

export function FleetScalingDemo() {
  const [gpus, setGpus] = useState(1024)

  const m = useMemo(() => {
    const compute = COMPUTE_REF * (REF_N / gpus)
    const step = compute + BUBBLE + EXCHANGE
    const ideal = (COMPUTE_REF + BUBBLE + EXCHANGE) * (REF_N / gpus)
    const speedup = (COMPUTE_REF + BUBBLE + EXCHANGE) / step
    const idealSpeedup = gpus / REF_N
    const efficiency = (compute / step) * 100
    const ci = 6 * (gpus / REF_N)
    return { compute, step, ideal, speedup, idealSpeedup, efficiency, ci }
  }, [gpus])

  // scaling curve: speedup vs ideal across fleet sizes
  const W = 640
  const H = 170
  const padL = 40
  const padB = 24
  const nMin = 256
  const nMax = 8192
  const lx = (n: number) => padL + ((Math.log2(n) - Math.log2(nMin)) / (Math.log2(nMax) - Math.log2(nMin))) * (W - padL - 16)
  const maxSpeed = 9
  const ly = (s: number) => H - padB - (Math.min(s, maxSpeed) / maxSpeed) * (H - padB - 12)
  const curve = (f: (n: number) => number) => {
    const pts: string[] = []
    for (let i = 0; i <= 120; i++) {
      const n = nMin * Math.pow(2, (i / 120) * Math.log2(nMax / nMin))
      pts.push(`${i === 0 ? 'M' : 'L'}${lx(n).toFixed(1)},${ly(f(n)).toFixed(1)}`)
    }
    return pts.join(' ')
  }
  const actualAt = (n: number) => (COMPUTE_REF + BUBBLE + EXCHANGE) / (COMPUTE_REF * (REF_N / n) + BUBBLE + EXCHANGE)
  const idealAt = (n: number) => n / REF_N

  // step decomposition bar geometry
  const barW = W - padL - 16
  const stepFrac = (t: number) => (t / m.step) * barW

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The leadership question, live: scale the fleet and watch compute shrink while the bubble and exchange hold their ground. At 2,048 the answer is 1.7× — not 2× — and the gap is the non-arithmetic term.
      </figcaption>

      <label className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        fleet size
        <input type="range" min={256} max={8192} step={256} value={gpus}
          onChange={(e) => setGpus(Number(e.target.value))}
          className="w-36 accent-foreground" aria-label="fleet size in GPUs" />
        <span className="font-mono text-foreground">{gpus.toLocaleString()} GPUs</span>
      </label>

      {/* step decomposition bar */}
      <div className="mb-1 flex h-7 w-full overflow-hidden rounded">
        <div className="flex items-center justify-center text-[10px] font-mono font-semibold text-white" style={{ width: stepFrac(m.compute), background: '#7c86ff', minWidth: 2 }}>
          compute {m.compute.toFixed(2)}s
        </div>
        <div className="flex items-center justify-center text-[10px] font-mono" style={{ width: stepFrac(BUBBLE), background: '#d4a24e', minWidth: 2, color: '#1a1a1a' }}>
          bubble
        </div>
        <div className="flex items-center justify-center text-[10px] font-mono" style={{ width: stepFrac(EXCHANGE), background: '#dc2626', minWidth: 2, color: '#fff' }}>
          exchange
        </div>
      </div>
      <div className="mb-3 font-mono text-[10px] text-muted-foreground">
        step = {m.step.toFixed(2)}s — compute is {m.efficiency.toFixed(0)}% of it; the rest is the price of acting like one machine
      </div>

      {/* scaling curves */}
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`speedup ${m.speedup.toFixed(2)}x against ideal ${m.idealSpeedup.toFixed(1)}x at ${gpus} GPUs`}>
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[1024, 2048, 4096, 8192].map((n) => (
          <text key={n} x={lx(n)} y={H - padB + 13} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {n >= 1024 ? `${n / 1024}k` : n}
          </text>
        ))}
        {[2, 4, 8].map((s) => (
          <text key={s} x={padL - 5} y={ly(s) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {s}×
          </text>
        ))}
        {/* ideal */}
        <path d={curve(idealAt)} fill="none" stroke="var(--foreground)" strokeWidth={1.5} opacity={0.45} strokeDasharray="5 4" />
        {/* actual */}
        <path d={curve(actualAt)} fill="none" stroke="#7c86ff" strokeWidth={2.5} />
        {/* operating point */}
        <circle cx={lx(gpus)} cy={ly(m.speedup)} r={5.5} fill="#7c86ff" stroke="var(--background)" strokeWidth={1.5} />
        <circle cx={lx(gpus)} cy={ly(m.idealSpeedup)} r={4} fill="none" stroke="var(--foreground)" strokeWidth={1.2} opacity={0.5} />
        {/* 2048 marker */}
        <line x1={lx(2048)} y1={8} x2={lx(2048)} y2={H - padB} stroke="#d4a24e" strokeWidth={0.8} strokeDasharray="2 3" opacity={0.5} />
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#7c86ff' }} />actual speedup</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 border-t border-dashed" style={{ borderColor: 'var(--foreground)' }} />ideal — what leadership expects</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
        <div>
          <span className="text-muted-foreground">step time </span>
          <span className="text-foreground whitespace-nowrap">{m.step.toFixed(2)} s</span>
        </div>
        <div>
          <span className="text-muted-foreground">speedup vs 1,024 </span>
          <span className="text-foreground whitespace-nowrap">{m.speedup.toFixed(2)}× of ideal {m.idealSpeedup.toFixed(1)}×</span>
        </div>
        <div>
          <span className="text-muted-foreground">compute share </span>
          <span className="text-foreground whitespace-nowrap">{m.efficiency.toFixed(0)}%</span>
        </div>
        <div>
          <span className="text-muted-foreground">comm. intensity </span>
          <span className="whitespace-nowrap" style={{ color: m.ci >= 40 ? '#dc2626' : m.ci >= 15 ? '#d4a24e' : '#059669' }}>
            {m.ci.toFixed(0)}% of balance
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {gpus === 2048
          ? 'The opening question, answered: 5.1 seconds against the hoped-for 4.4 — 1.71× not 2×. Only the compute term halved; the bubble and exchange never heard about the new hardware.'
          : m.ci >= 40
            ? 'Near half of fabric balance — the same job on the same network now presses the wall. Past this point the exchange itself degrades: fleet size is a network-pressure decision, not just a capacity one.'
            : gpus < 1024
              ? 'Smaller fleet: compute dominates and the overheads barely register. This is the regime where scaling instincts are trained — and where they stop being true.'
              : 'The gap between the curves is the non-arithmetic term. Widening it is what doubling the fleet buys; closing it is what better collectives, overlap, and scheduling are for.'}
      </p>
    </figure>
  )
}

export default FleetScalingDemo
