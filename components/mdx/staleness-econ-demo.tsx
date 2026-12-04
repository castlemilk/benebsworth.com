'use client'

/**
 * StalenessEconDemo — retraining is economics, not cadence.
 *
 * The chapter's deciding comparison as a U-shaped cost curve:
 * cost/day = C_r/T (retraining, falling) + Q·v·A_0·δ·T/2 (staleness,
 * rising). The minimum lands at T* = sqrt(2C_r / (Q·v·A_0·δ)).
 * Verified against the book: C_r=$5000, Q=1M, v=$0.50, A_0=0.94,
 * δ=0.0024/day → T* = 3.0 days exactly. The deployment-path line
 * carries the twist: if release takes a week, the 3-day optimum is
 * unreachable — the economics outrun the team.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

export function StalenessEconDemo() {
  const [runCost, setRunCost] = useState(5000) // dollars per retraining run
  const [decay, setDecay] = useState(0.24) // percent accuracy per day

  const Q = 1_000_000
  const v = 0.5
  const A0 = 0.94

  const m = useMemo(() => {
    const d = decay / 100
    const staleness = (T: number) => (Q * v * A0 * d * T) / 2
    const retraining = (T: number) => runCost / T
    const total = (T: number) => retraining(T) + staleness(T)
    const tStar = Math.sqrt((2 * runCost) / (Q * v * A0 * d))
    return { staleness, retraining, total, tStar, minCost: total(tStar) }
  }, [runCost, decay])

  const W = 640
  const H = 215
  const padL = 52
  const padB = 26
  const xmax = 14 // days
  const ymax = 6000 // dollars/day
  const px = (t: number) => padL + (t / xmax) * (W - padL - 16)
  const py = (c: number) => H - padB - (Math.min(c, ymax) / ymax) * (H - padB - 12)
  const curve = (f: (t: number) => number, lo = 0.5) => {
    const pts: string[] = []
    for (let i = 0; i <= 160; i++) {
      const t = lo + (i / 160) * (xmax - lo)
      pts.push(`${i === 0 ? 'M' : 'L'}${px(t).toFixed(1)},${py(f(t)).toFixed(1)}`)
    }
    return pts.join(' ')
  }
  const fmt = (c: number) => (c >= 1000 ? `$${(c / 1000).toFixed(1)}k` : `$${Math.round(c)}`)

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The retraining optimization, live: staleness accrues while runs cost, and the total has a minimum. The dashed line is a one-week deployment path — when it sits right of the optimum, the economics outrun the team.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          cost per run
          <input type="range" min={1000} max={20000} step={500} value={runCost}
            onChange={(e) => setRunCost(Number(e.target.value))}
            className="w-24 accent-foreground" aria-label="retraining run cost" />
          <span className="font-mono text-foreground">${runCost.toLocaleString()}</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          accuracy decay
          <input type="range" min={0.1} max={0.5} step={0.02} value={decay}
            onChange={(e) => setDecay(Number(e.target.value))}
            className="w-24 accent-foreground" aria-label="accuracy decay percent per day" />
          <span className="font-mono text-foreground">{decay.toFixed(2)}%/day</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`total cost curve with minimum at ${m.tStar.toFixed(1)} days`}>
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[1, 3, 7, 14].map((t) => (
          <text key={t} x={px(t)} y={H - padB + 14} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {t}d
          </text>
        ))}
        {[2000, 4000, 6000].map((c) => (
          <text key={c} x={padL - 5} y={py(c) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            ${c / 1000}k
          </text>
        ))}
        {/* retraining cost falling */}
        <path d={curve(m.retraining)} fill="none" stroke="#d4a24e" strokeWidth={1.5} opacity={0.8} />
        {/* staleness rising */}
        <path d={curve(m.staleness, 0.2)} fill="none" stroke="#7c86ff" strokeWidth={1.5} opacity={0.8} />
        {/* total */}
        <path d={curve(m.total)} fill="none" stroke="var(--foreground)" strokeWidth={2.5} />
        {/* minimum marker */}
        <circle cx={px(m.tStar)} cy={py(m.minCost)} r={5.5} fill="#dc2626" stroke="var(--background)" strokeWidth={1.5} />
        {/* deployment path line at 7 days */}
        <line x1={px(7)} y1={10} x2={px(7)} y2={H - padB} stroke="#dc2626" strokeWidth={1} strokeDasharray="4 3" opacity={0.55} />
        <text x={px(7) - 6} y={H - padB - 5} fontSize={8.5} textAnchor="end" fill="#dc2626" opacity={0.85} fontFamily="var(--font-mono), monospace">
          1-week release path
        </text>
        {/* legend */}
      </svg>

      <div className="mt-1.5 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: 'var(--foreground)' }} />total cost/day</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#d4a24e' }} />retraining $/day</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#7c86ff' }} />staleness $/day</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">optimal interval </span>
          <span className="text-foreground font-semibold whitespace-nowrap">T* = {m.tStar.toFixed(1)} days</span>
        </div>
        <div>
          <span className="text-muted-foreground">min cost </span>
          <span className="text-foreground whitespace-nowrap">{fmt(m.minCost)}/day</span>
        </div>
        <div>
          <span className="text-muted-foreground">release path </span>
          <span className={m.tStar < 7 ? 'font-semibold' : ''} style={{ color: m.tStar < 7 ? '#dc2626' : '#059669' }}>
            {m.tStar < 7 ? 'outruns the team' : 'achievable'}
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {m.tStar < 7
          ? `The optimum is ${m.tStar.toFixed(1)} days but the deployment path takes a week — unachievable. The fix is shortening the update path, not accepting staleness: the pipeline is the constraint on model quality.`
          : `At these economics the weekly release path can actually hold the optimum — which is exactly what the update path is for. Push the run cost up or the decay faster and watch it fall out of reach again.`}
      </p>
    </figure>
  )
}

export default StalenessEconDemo
