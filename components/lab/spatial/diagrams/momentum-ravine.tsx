import React from 'react'
import {
  ITERATIONS,
  complexBand,
  formatFactor,
  formatKappa,
  formatSteps,
  type ToleranceCount,
  momentumRavineState,
} from '../../../../lib/lab/spatial/models/momentum-ravine'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

// Top panel: iteration k ∈ [0, 120] across x ∈ [38, 304]; log₁₀ of distance left ∈ [+1, −9] down y ∈ [48, 116].
const LOG_TOP = 1
const LOG_BOTTOM = -9
const kx = (k: number) => 38 + (266 * k) / ITERATIONS
const ly = (log: number) => 48 + (68 * (LOG_TOP - log)) / (LOG_TOP - LOG_BOTTOM)

// Bottom panel: step α·λ₂ ∈ [0, 4.2] across x ∈ [38, 304]; momentum β ∈ [0, 1] up y ∈ [222, 150].
const STEP_MAX = 4.2
const ax = (step: number) => 38 + (266 * Math.max(0, Math.min(STEP_MAX, step))) / STEP_MAX
const by = (beta: number) => 222 - 72 * Math.max(0, Math.min(1, beta))

/** Log-distance curve, cut where it leaves the panel. */
function decayCurve(distance: number[]): [number, number][] {
  const points: [number, number][] = []
  let previous = 0
  for (let k = 0; k < distance.length; k++) {
    const log = Math.log10(Math.max(distance[k], 1e-300))
    if (log > LOG_TOP || log < LOG_BOTTOM) {
      if (k > 0) {
        const edge = log > LOG_TOP ? LOG_TOP : LOG_BOTTOM
        points.push([kx(k - 1 + (edge - previous) / (log - previous)), ly(edge)])
      }
      break
    }
    points.push([kx(k), ly(log)])
    previous = log
  }
  return points
}

/** The straight line a pure geometric decay at `rate` would follow from the start. */
function rateLine(rate: number): [number, number][] {
  const slope = Math.log10(rate)
  if (!Number.isFinite(slope) || Math.abs(slope) < 1e-12) return [[kx(0), ly(0)], [kx(ITERATIONS), ly(0)]]
  const end = Math.min(ITERATIONS, (slope < 0 ? LOG_BOTTOM : LOG_TOP) / slope)
  return [[kx(0), ly(0)], [kx(end), ly(slope * end)]]
}

/** An iteration count as a phrase for the accessible title. */
const spoken = (count: ToleranceCount) =>
  Number.isFinite(count.steps) ? `${formatSteps(count)} iterations` : count.capped ? 'more than 400,000 iterations' : 'forever, because it does not converge'

/**
 * Linked plate for the momentum study.
 * Top: log₁₀ of the distance left against iteration for both methods, with the straight lines their
 * rates alone would give and the 10⁻⁶ target. The heavy-ball curve runs parallel to its line but above
 * it, which is the gap between an asymptotic rate and an iteration count.
 * Bottom: the (step, momentum) plane. Left of the slanted line the steep coordinate is stable; inside
 * the shaded horn every coordinate has complex eigenvalues of modulus √β, and Polyak's tuning is its tip.
 */
export function MomentumRavineDiagram({ params, fraction }: PlateProps) {
  const state = momentumRavineState(
    { logKappa: params.logKappa, stepFactor: params.stepFactor, momentumOffset: params.momentumOffset },
    fraction,
  )
  const { gd, hb, kappa, k } = state

  const gdCurve = decayCurve(gd.distance)
  const hbCurve = decayCurve(hb.distance)
  const dot = (distance: number) => {
    const log = Math.log10(Math.max(distance, 1e-300))
    return log <= LOG_TOP && log >= LOG_BOTTOM ? ly(log) : undefined
  }
  const gdDot = dot(gd.distanceNow)
  const hbDot = dot(hb.distanceNow)

  // Horn where both coordinates are complex: κ(1 − √β)² ≤ α·λ₂ ≤ (1 + √β)², for β from β* up to 1.
  const horn: [number, number][] = []
  const steepEdge: [number, number][] = []
  const shallowEdge: [number, number][] = []
  for (let i = 0; i <= 40; i++) {
    const beta = i / 40
    steepEdge.push([ax(complexBand(beta)[1]), by(beta)])
  }
  for (let i = 0; i <= 30; i++) {
    const beta = state.betaStar + ((1 - state.betaStar) * i) / 30
    horn.push([ax(kappa * complexBand(beta)[0]), by(beta)])
    shallowEdge.push([ax(kappa * complexBand(beta)[0]), by(beta)])
  }
  for (let i = 30; i >= 0; i--) {
    const beta = state.betaStar + ((1 - state.betaStar) * i) / 30
    horn.push([ax(complexBand(beta)[1]), by(beta)])
  }

  const hbCount = formatSteps(hb.tolerance)
  const rateAlone = Number.isFinite(hb.rateOnly) ? `, against ${formatSteps({ steps: hb.rateOnly, capped: false })} from the rate alone` : ''
  const title =
    `Gradient descent against heavy-ball momentum on a quadratic with condition number κ = ${formatKappa(kappa)}, after ${k} iterations. ` +
    `Gradient descent uses step α·λ₂ = ${gd.alpha.toFixed(3)} (limit ${gd.limit.toFixed(3)}), multiplies the error by ${gd.rate.toFixed(4)} per step and has ${formatFactor(gd.distanceNow)} of its starting distance left. ` +
    `Heavy ball uses step α·λ₂ = ${hb.alpha.toFixed(3)} (limit ${hb.limit.toFixed(3)}) with momentum β = ${state.beta.toFixed(4)}, has spectral radius ${hb.rate.toFixed(4)} and has ${formatFactor(hb.distanceNow)} left. ` +
    `Cutting the distance by 10⁶ takes ${spoken(gd.tolerance)} for gradient descent and ${spoken(hb.tolerance)} for heavy ball${rateAlone}.`

  return (
    <Plate title={title} heading="Error decay & stability map">
      <text x="15" y="41" fontSize="11">
        log₁₀ distance left vs iteration k · dashed: rate alone
      </text>
      <rect x={kx(0)} y={ly(LOG_TOP)} width={kx(ITERATIONS) - kx(0)} height={ly(LOG_BOTTOM) - ly(LOG_TOP)} fill="none" stroke={PLATE.guide} />
      {[0, -3, -6, -9].map(log => (
        <g key={`log-${log}`}>
          {log !== LOG_BOTTOM && (
            <path
              d={`M${kx(0)} ${ly(log)}H${kx(ITERATIONS)}`}
              stroke={log === -6 ? PLATE.teal : PLATE.guide}
              strokeOpacity={log === -6 ? '0.8' : '0.7'}
              strokeDasharray={log === 0 ? undefined : '2 3'}
            />
          )}
          <text x="33" y={ly(log) + 4} textAnchor="end" fontSize="10.5" fill={log === -6 ? PLATE.teal : PLATE.ink}>
            {log === 0 ? '0' : `−${-log}`}
          </text>
        </g>
      ))}
      {[0, 30, 60, 90, 120].map(tick => (
        <text key={`k-${tick}`} x={kx(tick)} y="127" textAnchor="middle" fontSize="10.5">
          {tick}
        </text>
      ))}
      <polyline points={plotPoints(rateLine(gd.rate))} fill="none" stroke={PLATE.copper} strokeWidth="1" strokeDasharray="4 3" strokeOpacity="0.8" />
      <polyline points={plotPoints(rateLine(hb.rate))} fill="none" stroke={PLATE.violet} strokeWidth="1" strokeDasharray="4 3" strokeOpacity="0.8" />
      {gdCurve.length > 1 && <polyline points={plotPoints(gdCurve)} fill="none" stroke={PLATE.copper} strokeWidth="1.85" />}
      {hbCurve.length > 1 && <polyline points={plotPoints(hbCurve)} fill="none" stroke={PLATE.violet} strokeWidth="1.85" />}
      {Number.isFinite(hb.rateOnly) && hb.rateOnly <= ITERATIONS && (
        <circle cx={kx(hb.rateOnly)} cy={ly(-6)} r="2.6" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.2" />
      )}
      {Number.isFinite(hb.tolerance.steps) && hb.tolerance.steps <= ITERATIONS && (
        <circle cx={kx(hb.tolerance.steps)} cy={ly(-6)} r="2.6" fill={PLATE.violet} />
      )}
      <path d={`M${kx(k)} ${ly(LOG_TOP)}V${ly(LOG_BOTTOM)}`} stroke={PLATE.ink} strokeOpacity="0.5" strokeDasharray="2 2" />
      {gdDot !== undefined && <circle cx={kx(k)} cy={gdDot} r="3.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />}
      {hbDot !== undefined && <circle cx={kx(k)} cy={hbDot} r="3.6" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.2" />}

      <text x="15" y="143" fontSize="11">
        Stability map · step α·λ₂ across, momentum β up
      </text>
      <rect x={ax(0)} y={by(1)} width={ax(STEP_MAX) - ax(0)} height={by(0) - by(1)} fill="none" stroke={PLATE.guide} />
      <polygon points={plotPoints([[ax(0), by(0)], [ax(2), by(0)], [ax(4), by(1)], [ax(0), by(1)]])} fill={PLATE.teal} fillOpacity="0.1" />
      <polygon points={plotPoints(horn)} fill={PLATE.violet} fillOpacity="0.24" />
      <polyline points={plotPoints(steepEdge)} fill="none" stroke={PLATE.violet} strokeWidth="1" strokeOpacity="0.75" />
      <polyline points={plotPoints(shallowEdge)} fill="none" stroke={PLATE.violet} strokeWidth="1" strokeOpacity="0.75" />
      <path d={`M${ax(2)} ${by(0)}L${ax(4)} ${by(1)}`} stroke={PLATE.teal} strokeWidth="1.6" />
      {[0, 1, 2, 3, 4].map(step => (
        <text key={`a-${step}`} x={ax(step)} y="233" textAnchor="middle" fontSize="10.5">
          {step}
        </text>
      ))}
      {[0, 1].map(beta => (
        <text key={`b-${beta}`} x="33" y={by(beta) + 4} textAnchor="end" fontSize="10.5">
          {beta}
        </text>
      ))}
      <text x={ax(0.12)} y={by(0.12)} fontSize="10.5" fill={PLATE.teal}>
        stable
      </text>
      <text x={ax(4.14)} y={by(0.12)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
        diverges
      </text>
      <text x={ax(0.12)} y={by(0.46)} fontSize="10.5" fill={PLATE.violet}>
        violet horn: every rate √β
      </text>
      <circle cx={ax(gd.alpha)} cy={by(0)} r="4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />
      <circle cx={ax(hb.alpha)} cy={by(state.beta)} r="4" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.3" />

      <text x="15" y="252" fontSize="11" fontWeight="600" fill={PLATE.ink}>
        k = {k} · left: <tspan fill={PLATE.copper}>GD {formatFactor(gd.distanceNow)}</tspan> ·{' '}
        <tspan fill={PLATE.violet}>heavy ball {formatFactor(hb.distanceNow)}</tspan>
      </text>
      <text x="15" y="268" fontSize="11" fill={PLATE.ink}>
        rates <tspan fill={PLATE.copper}>{gd.rate.toFixed(4)}</tspan> vs <tspan fill={PLATE.violet}>{hb.rate.toFixed(4)}</tspan>
      </text>
      <text x="305" y="268" textAnchor="end" fontSize="11" fill={PLATE.teal}>
        steps to 10⁻⁶: {formatSteps(gd.tolerance)} vs {hbCount}
      </text>
    </Plate>
  )
}
