'use client'

/**
 * CohortBlindnessDemo — the system is the model.
 *
 * The book's closing composite, made checkable: architecture, compression,
 * and serving all green — while accuracy slides four points on a 10%-traffic
 * firmware cohort. The aggregate line never moves enough to alarm; the
 * cohort line crosses the drift threshold in week one.
 *
 * Model (weights = cohort traffic share):
 *   aggregate(w) = 0.5·A(w) + 0.4·B(w) + 0.1·C(w)
 *   A: 94.2 → 94.1, B: 93.9 → 93.8 (slow drift), C: 94.0 → 90.0 (1 pp/week)
 *   aggregate: 94.1 → 93.6 over four weeks ≈ 0.12 pp/week — no alarm
 *   cohort C: 1.0 pp/week — alarm in week 1 under a 0.5 pp/week threshold
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const WEEKS = 4
const A = [94.2, 94.15, 94.12, 94.1, 94.1]
const B = [93.9, 93.87, 93.85, 93.83, 93.8]
const C = [94.0, 93.0, 92.0, 91.0, 90.0]
const agg = (w: number) => 0.5 * A[w] + 0.4 * B[w] + 0.1 * C[w]

export function CohortBlindnessDemo() {
  const [cohortView, setCohortView] = useState(false)
  const [decayRate, setDecayRate] = useState(1.0) // cohort C decline, pp/week

  const cAt = (w: number) => C[0] - decayRate * w
  const aggAt = (w: number) => 0.5 * A[w] + 0.4 * B[w] + 0.1 * cAt(w)
  const m = useMemo(() => {
    const aggTotal = aggAt(0) - aggAt(WEEKS)
    const aggRate = aggTotal / WEEKS
    const cTotal = cAt(0) - cAt(WEEKS)
    const cRate = cTotal / WEEKS
    const aggAlarm = aggRate >= 0.5
    const cAlarm = cRate >= 0.5
    return { aggTotal, aggRate, cTotal, cRate, aggAlarm, cAlarm }
  }, [decayRate])

  const W = 640
  const H = 210
  const padL = 44
  const padB = 26
  const ymin = 88
  const ymax = 95
  const px = (w: number) => padL + (w / WEEKS) * (W - padL - 14)
  const py = (v: number) => H - padB - ((Math.min(v, ymax) - ymin) / (ymax - ymin)) * (H - padB - 14)
  const path = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ')

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The composite, live: three teams validated their pieces — the aggregate never moves. Switch to per-cohort telemetry and the firmware cohort the aggregate was hiding crosses the alarm threshold in week one.
      </figcaption>

      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex gap-1 rounded-md border border-border p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setCohortView(false)}
            aria-pressed={!cohortView}
            className={`rounded px-2.5 py-1 transition-colors ${!cohortView ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}
          >
            aggregate only
          </button>
          <button
            type="button"
            onClick={() => setCohortView(true)}
            aria-pressed={cohortView}
            className={`rounded px-2.5 py-1 transition-colors ${cohortView ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}
          >
            per-cohort telemetry
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          cohort C decline
          <input type="range" min={0.2} max={2} step={0.1} value={decayRate}
            onChange={(e) => setDecayRate(Number(e.target.value))}
            className="w-24 accent-foreground" aria-label="cohort C decline per week" />
          <span className="font-mono text-foreground">{decayRate.toFixed(1)} pp/wk</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`aggregate accuracy ${aggAt(0).toFixed(1)} to ${aggAt(WEEKS).toFixed(1)}; cohort C falls ${(cAt(0) - cAt(WEEKS)).toFixed(1)} points`}>
        <line x1={padL} y1={H - padB} x2={W - 14} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={12} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[0, 1, 2, 3, 4].map((w) => (
          <text key={w} x={px(w)} y={H - padB + 14} fontSize={9} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {w === 0 ? 'launch' : `wk ${w}`}
          </text>
        ))}
        {[89, 91, 93, 95].map((v) => (
          <text key={v} x={padL - 5} y={py(v) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {v}
          </text>
        ))}
        {/* alarm threshold band at 0.5pp/wk equivalent: cohort C at 94.0-0.5*w */}
        <line x1={px(0)} y1={py(94.0)} x2={px(WEEKS)} y2={py(94.0 - 0.5 * WEEKS)} stroke="#d4a24e" strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />
        {/* aggregate line */}
        <path d={path([0, 1, 2, 3, 4].map(aggAt))} fill="none" stroke="var(--foreground)" strokeWidth={2.5} opacity={0.85} />
        <text x={px(4)} y={py(aggAt(4)) - 6} fontSize={9} textAnchor="end" fill="var(--foreground)" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          aggregate {aggAt(4).toFixed(1)}%
        </text>
        {/* cohort C when revealed */}
        {cohortView && (
          <g>
            <path d={path([0, 1, 2, 3, 4].map(cAt))} fill="none" stroke="#dc2626" strokeWidth={2.5} />
            <circle cx={px(1)} cy={py(cAt(1))} r={5} fill="#dc2626" stroke="var(--background)" strokeWidth={1.5} />
            <text x={px(1)} y={py(cAt(1)) - 8} fontSize={9} textAnchor="middle" fill="#dc2626" fontWeight={700} fontFamily="var(--font-mono), monospace">
              firmware cohort C — {m.cTotal.toFixed(1)} pts
            </text>
            <text x={px(0.4)} y={py(cAt(0.4)) - 6} fontSize={8.5} fill="#dc2626" opacity={0.8} fontFamily="var(--font-mono), monospace">
              crosses threshold
            </text>
          </g>
        )}
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-4">
        <div>
          <span className="text-muted-foreground">aggregate move </span>
          <span className="text-foreground whitespace-nowrap">{m.aggTotal.toFixed(1)} pts ({m.aggRate.toFixed(2)}/wk)</span>
        </div>
        <div>
          <span className="text-muted-foreground">cohort C move </span>
          <span className={`text-foreground whitespace-nowrap ${m.cAlarm ? 'font-bold' : ''}`} style={{ color: m.cAlarm ? '#dc2626' : '#059669' }}>
            {m.cTotal.toFixed(1)} pts ({m.cRate.toFixed(1)}/wk)
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">aggregate alarm </span>
          <span className={m.aggAlarm ? 'font-bold' : ''} style={{ color: m.aggAlarm ? '#dc2626' : '#059669' }}>
            {m.aggAlarm ? 'FIRES' : 'never'}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">cohort alarm </span>
          <span style={{ color: m.cAlarm ? '#dc2626' : '#059669' }}>
            {m.cAlarm ? 'week 1' : 'none'}
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {cohortView
          ? m.cAlarm
            ? `Under a 0.5 pp/week threshold, cohort C crosses in week one — while the aggregate never moves enough to alarm. This is the telemetry that would have fired in week one of the composite.`
            : `At this decline rate even the cohort stays under the threshold — no alarm in either view. The failure is quiet because it is small everywhere.`
          : `Aggregate-only monitoring: ${aggAt(0).toFixed(1)}% to ${aggAt(WEEKS).toFixed(1)}% across four weeks. Nothing pages anyone. The four-point cohort loss is inside this line — the aggregate is the hiding place.`}
      </p>
    </figure>
  )
}

export default CohortBlindnessDemo
