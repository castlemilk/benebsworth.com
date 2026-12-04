'use client'

/**
 * HeadroomKneeDemo — serving runs left of the knee on purpose.
 *
 * The M/M/1 divergence made tangible: mean time in system is service
 * time over (1 − rho), and the curve does not degrade gracefully — it
 * diverges. The reader sets replica count and peak traffic for the
 * chapter's image service (3.5 ms service, 285 QPS per replica) and
 * watches the operating point walk the knee: four replicas is "just
 * enough" at 87.5% load, and the mean response is already 8x service.
 *
 * Arithmetic verified against the chapter:
 *   multipliers 2 / 3.3 / 5 / 10 / 20x at loads 50/70/80/90/95%
 *   at 3.5 ms service: 7.0 / 11.7 / 17.5 / 35.0 / 70.0 ms
 *   4 replicas at 1,000 QPS peak: rho = 250/285.7 = 87.5%, ~8x
 *   5 replicas: rho = 70%, 3.3x — headroom is the plan, not the slack
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const SERVICE_MS = 3.5
const CAPACITY = 1000 / SERVICE_MS // 285.7 QPS per replica

export function HeadroomKneeDemo() {
  const [replicas, setReplicas] = useState(4)
  const [peak, setPeak] = useState(1000)

  const m = useMemo(() => {
    const perReplica = peak / replicas
    const rho = perReplica / CAPACITY
    const mult = rho < 1 ? 1 / (1 - rho) : Infinity
    const meanMs = SERVICE_MS * mult
    return { perReplica, rho, mult, meanMs }
  }, [replicas, peak])

  // knee curve geometry
  const W = 640
  const H = 210
  const padL = 46
  const padB = 26
  const xmax = 1.0
  const ymax = 12 // cap display at 12x (divergence visible)
  const px = (r: number) => padL + (r / xmax) * (W - padL - 16)
  const py = (v: number) => H - padB - (Math.min(v, ymax) / ymax) * (H - padB - 14)
  const kneePath = useMemo(() => {
    const pts: string[] = []
    for (let i = 0; i <= 200; i++) {
      const r = 0.02 + (i / 200) * 0.975
      pts.push(`${i === 0 ? 'M' : 'L'}${px(r).toFixed(1)},${py(1 / (1 - r)).toFixed(1)}`)
    }
    return pts.join(' ')
  }, [])

  const zone = m.rho >= 1 ? 'diverged' : m.rho >= 0.85 ? 'right of the knee' : m.rho >= 0.7 ? 'at the knee' : 'left of the knee'
  const zoneColor = m.rho >= 0.85 ? '#dc2626' : m.rho >= 0.7 ? '#d4a24e' : '#059669'

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The knee, live: size the fleet for the chapter's image service and watch the operating point walk the divergence. Four replicas is "just enough" — and look where it stands.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          replicas
          <input type="range" min={3} max={8} step={1} value={replicas}
            onChange={(e) => setReplicas(Number(e.target.value))}
            className="w-24 accent-foreground" aria-label="replica count" />
          <span className="font-mono text-foreground">{replicas}</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          peak traffic
          <input type="range" min={500} max={1500} step={50} value={peak}
            onChange={(e) => setPeak(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="peak traffic QPS" />
          <span className="font-mono text-foreground">{peak} QPS</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`knee curve: at ${replicas} replicas load is ${(m.rho * 100).toFixed(0)} percent, latency ${m.mult === Infinity ? 'diverges' : m.mult.toFixed(1) + 'x service'}`}>
        {/* axes */}
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[0.5, 0.7, 0.8, 0.9, 0.95].map((r) => (
          <text key={r} x={px(r)} y={H - padB + 14} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {Math.round(r * 100)}%
          </text>
        ))}
        {[2, 5, 10].map((v) => (
          <text key={v} x={padL - 5} y={py(v) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {v}×
          </text>
        ))}
        <text x={px(0.7)} y={H - 2} fontSize={9.5} textAnchor="middle" fill="var(--foreground)" opacity={0.6} fontFamily="var(--font-mono), monospace">
          load (arrival rate ÷ capacity)
        </text>
        {/* reference dots at the chapter's marked loads */}
        {[0.5, 0.7, 0.8, 0.9, 0.95].map((r) => (
          <circle key={r} cx={px(r)} cy={py(1 / (1 - r))} r={2.5} fill="var(--foreground)" opacity={0.3} />
        ))}
        {/* the knee */}
        <path d={kneePath} fill="none" stroke="var(--foreground)" strokeWidth={2} opacity={0.85} />
        {/* saturation wall */}
        <line x1={px(1)} y1={8} x2={px(1)} y2={H - padB} stroke="#dc2626" strokeWidth={1} strokeDasharray="4 3" opacity={0.6} />
        {/* operating point */}
        {m.rho < 1 ? (
          <g>
            <line x1={px(m.rho)} y1={py(Math.min(m.mult, 12))} x2={px(m.rho)} y2={H - padB} stroke={zoneColor} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
            <circle cx={px(m.rho)} cy={py(Math.min(m.mult, 12))} r={6} fill={zoneColor} stroke="var(--background)" strokeWidth={1.5} />
          </g>
        ) : (
          <g>
            <circle cx={px(0.99)} cy={py(11.8)} r={6} fill="#dc2626" stroke="var(--background)" strokeWidth={1.5} />
            <text x={px(0.99)} y={py(11.2)} fontSize={9.5} textAnchor="end" fill="#dc2626" fontFamily="var(--font-mono), monospace" fontWeight={700}>
              diverged — queue grows without bound
            </text>
          </g>
        )}
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">per-replica load </span>
          <span style={{ color: zoneColor }} className="font-semibold">{(m.rho * 100).toFixed(0)}%</span>
        </div>
        <div>
          <span className="text-muted-foreground">latency multiplier </span>
          <span className="text-foreground whitespace-nowrap">{m.mult === Infinity ? '∞' : `${m.mult.toFixed(1)}×`}</span>
        </div>
        <div>
          <span className="text-muted-foreground">mean response </span>
          <span className="text-foreground whitespace-nowrap">{m.mult === Infinity ? 'unbounded' : `${m.meanMs.toFixed(1)} ms`}</span>
        </div>
        <div>
          <span className="text-muted-foreground">zone </span>
          <span style={{ color: zoneColor }} className="font-semibold">{zone}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {replicas === 4 && peak === 1000
          ? '"Just enough": 250 QPS per replica against 285 capacity — 88% load, mean response already ~28 ms from a 3.5 ms service, before tail latency even enters. The mean target hides the p99 the users feel.'
          : m.rho >= 1
            ? 'At or above capacity the queue grows forever — no latency target survives. This is what provisioning to the average does at the peak.'
            : m.rho >= 0.85
              ? 'Right of the knee: each percent of capacity costs more latency than the last. Moving 80% to 90% doubles latency for 11% more useful capacity — the worst trade in serving.'
              : m.rho < 0.7
                ? 'Left of the knee on purpose: headroom is not slack, it is the price of absorbing stochastic arrivals. Capacity provisioned here looks idle and is actually insurance.'
                : 'At the knee: the curve is bending upward. The next 10% of load costs more than everything behind you.'}
      </p>
    </figure>
  )
}

export default HeadroomKneeDemo
