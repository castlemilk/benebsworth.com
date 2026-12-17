import React from 'react'
import {
  nyquistState,
  type Complex,
  type ContourSample,
} from '../../../../lib/lab/spatial/models/nyquist-contour'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) =>
  `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const signedInt = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0')

// Exact 1:1 complex-plane window inside the 320 × 278 paper plate (50 px per unit).
const X0 = 34
const X1 = 304
const Y0 = 48
const Y1 = 204
const SCALE = 50
const RE_MIN = -3.2
const RE_MAX = 2.2
const IM_MIN = -1.56
const IM_MAX = 1.56

const px = (re: number) => X0 + (re - RE_MIN) * SCALE
const py = (im: number) => Y0 + (IM_MAX - im) * SCALE

/** Liang-Barsky clip of a complex-plane segment to a slightly padded plot box. */
function clipSegment(a: Complex, b: Complex): [Complex, Complex] | null {
  const xMin = RE_MIN - 0.05
  const xMax = RE_MAX + 0.05
  const yMin = IM_MIN - 0.05
  const yMax = IM_MAX + 0.05
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  let t0 = 0
  let t1 = 1
  const checks: [number, number][] = [
    [-dx, a[0] - xMin],
    [dx, xMax - a[0]],
    [-dy, a[1] - yMin],
    [dy, yMax - a[1]],
  ]
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null
    } else {
      const r = q / p
      if (p < 0) {
        if (r > t1) return null
        if (r > t0) t0 = r
      } else {
        if (r < t0) return null
        if (r < t1) t1 = r
      }
    }
  }
  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ]
}

/** Break a contour branch into cleanly clipped SVG polylines with exact border crossings. */
function clippedRuns(points: Complex[]): [number, number][][] {
  const runs: [number, number][][] = []
  let current: [number, number][] = []
  for (let i = 0; i < points.length - 1; i++) {
    const clipped = clipSegment(points[i], points[i + 1])
    if (!clipped) {
      if (current.length >= 2) runs.push(current)
      current = []
      continue
    }
    const start: [number, number] = [px(clipped[0][0]), py(clipped[0][1])]
    const end: [number, number] = [px(clipped[1][0]), py(clipped[1][1])]
    if (!current.length) {
      current.push(start, end)
    } else {
      const last = current[current.length - 1]
      if (Math.hypot(last[0] - start[0], last[1] - start[1]) < 0.5) {
        current.push(end)
      } else {
        if (current.length >= 2) runs.push(current)
        current = [start, end]
      }
    }
  }
  if (current.length >= 2) runs.push(current)
  return runs
}

/** Build a small directional chevron on a visible interior sample well clear of cursor and critical point. */
function branchArrow(samples: ContourSample[], targetOmega: number, cursor: Complex): [number, number][] | null {
  const curX = px(cursor[0])
  const curY = py(cursor[1])
  const critX = px(-1)
  const critY = py(0)
  let bestIdx = -1
  let bestScore = Infinity
  for (let i = 2; i < samples.length - 2; i++) {
    const [re, im] = samples[i].point
    if (re < RE_MIN + 0.25 || re > RE_MAX - 0.25 || im < IM_MIN + 0.22 || im > IM_MAX - 0.22) continue
    const sx = px(re)
    const sy = py(im)
    if (Math.hypot(sx - curX, sy - curY) < 20) continue
    if (Math.hypot(sx - critX, sy - critY) < 16) continue
    if (Math.hypot(sx - px(0), sy - py(0)) < 14) continue
    if (sx > X1 - 108 && sy < Y0 + 22) continue
    if (sx < X0 + 66 && sy > Y1 - 22) continue
    const score = Math.abs(Math.log((Math.abs(samples[i].omega) + 1e-3) / (Math.abs(targetOmega) + 1e-3)))
    if (score < bestScore) {
      bestScore = score
      bestIdx = i
    }
  }
  if (bestIdx < 0) return null
  const p = samples[bestIdx].point
  const prev = samples[bestIdx - 1].point
  const next = samples[bestIdx + 1].point
  const cx = px(p[0])
  const cy = py(p[1])
  const tx = px(next[0]) - px(prev[0])
  const ty = py(next[1]) - py(prev[1])
  const len = Math.hypot(tx, ty)
  if (len < 1e-6) return null
  const ux = tx / len
  const uy = ty / len
  const nx = -uy
  const ny = ux
  const size = 4.6
  return [
    [cx - ux * size + nx * size * 0.6, cy - uy * size + ny * size * 0.6],
    [cx + ux * size * 0.35, cy + uy * size * 0.35],
    [cx - ux * size - nx * size * 0.6, cy - uy * size - ny * size * 0.6],
  ]
}

/** Unit-circle phase margin arc from −180° to the gain crossover point. */
function phaseMarginArcPoints(pmDeg: number): [number, number][] {
  const rad = (pmDeg * Math.PI) / 180
  const steps = Math.max(12, Math.ceil(Math.abs(pmDeg) / 5))
  const start = pmDeg >= 0 ? -Math.PI : Math.PI
  return Array.from({ length: steps + 1 }, (_, i) => {
    const th = start + (rad * i) / steps
    return [px(Math.cos(th)), py(Math.sin(th))]
  })
}

/**
 * Exact 2D Nyquist plot in the complex L(jω)-plane with the critical point −1 + 0j, unit circle,
 * gain and phase margin markers, winding count N, open-loop RHP pole count P, and verified
 * closed-loop RHP pole count Z = P + N.
 */
export function NyquistContourDiagram({ params, fraction }: PlateProps) {
  const state = nyquistState({ gain: params.gain, plant: params.plant }, fraction)
  const mid = Math.floor(state.samples.length / 2)
  const negSamples = state.samples.slice(0, mid + 1)
  const posSamples = state.samples.slice(mid)
  const negRuns = clippedRuns(negSamples.map(s => s.point))
  const posRuns = clippedRuns(posSamples.map(s => s.point))
  const posArrow = branchArrow(posSamples, 1.3, state.cursor)
  const negArrow = branchArrow(negSamples, 1.3, state.cursor)

  const gm = state.gainMargin
  const pm = state.phaseMargin
  const statusColor = state.marginal ? PLATE.copper : state.stable ? PLATE.teal : PLATE.rose
  const statusBadge = state.marginal
    ? 'MARGINAL · on −1'
    : state.stable
      ? 'STABLE · Z = 0'
      : `UNSTABLE · Z = ${state.ZRoots}`

  const cursorVisible =
    state.cursor[0] >= RE_MIN &&
    state.cursor[0] <= RE_MAX &&
    state.cursor[1] >= IM_MIN &&
    state.cursor[1] <= IM_MAX

  const gmClampedX = gm ? px(Math.max(RE_MIN, Math.min(RE_MAX, gm.crossingReal))) : null
  const gmDotVisible = gm !== null && gm.crossingReal >= RE_MIN && gm.crossingReal <= RE_MAX
  const pmArc = pm ? phaseMarginArcPoints(pm.deg) : null

  const gmText = !gm
    ? 'GM: none'
    : gm.kind === 'lower-only'
      ? `GM ${signed(gm.dB, 1)} dB (↓${gm.lowerFactor!.toFixed(2)}×)`
      : gm.kind === 'window'
        ? `GM ${signed(gm.dB, 1)} dB (↑${gm.upperFactor!.toFixed(2)}× ↓${gm.lowerFactor!.toFixed(1)}×)`
        : `GM ${signed(gm.dB, 1)} dB (${gm.linear.toFixed(2)}×)`

  const pmText = pm
    ? `PM ${signed(pm.deg, 1)}° at ω=${pm.omega.toFixed(2)}`
    : 'PM none (|L| ≤ 1)'

  const subFormula =
    state.plant.id === 0
      ? `Unstable P=1 · K=${state.gain.toFixed(2)} · K(s+1)/((s−1)(s+4))`
      : state.plant.id === 1
        ? `Conditional P=0 · K=${state.gain.toFixed(2)} · 3K(s+1)²/((s+0.1)³(s²+2s+16))`
        : `3rd-order lag P=0 · K=${state.gain.toFixed(2)} · K/(s+1)³`

  const summaryStatus = state.marginal
    ? `marginally stable with ${state.imagAxisPoles} closed-loop pole${state.imagAxisPoles === 1 ? '' : 's'} on the imaginary axis`
    : state.stable
      ? `closed-loop stable with Z = P + N = ${state.P} + (${signedInt(state.N)}) = ${state.ZNyquist} right-half-plane poles (verified ${state.ZRoots} from roots)`
      : `closed-loop unstable with Z = P + N = ${state.P} + (${signedInt(state.N)}) = ${state.ZNyquist} right-half-plane poles (verified ${state.ZRoots} from roots)`

  const title = `${state.plant.name} at loop gain K = ${state.gain.toFixed(2)} is ${summaryStatus}. ${gmText}, ${pmText}, closest approach to −1 + 0j is ${state.vectorMargin.toFixed(3)}, and maximum closed-loop pole real part is ${signed(state.maxPoleReal, 3)} rad/s.`

  const critX = px(-1)
  const critY = py(0)
  const zeroX = px(0)
  const zeroY = py(0)

  return (
    <Plate title={title} heading="Nyquist plane & margins">
      <text x="15" y="40" fontSize="10.5" fill={PLATE.muted}>{subFormula}</text>

      <defs>
        <clipPath id="nyquist-plot-clip">
          <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} />
        </clipPath>
      </defs>

      <g clipPath="url(#nyquist-plot-clip)">
        {/* Real and imaginary axes */}
        <path d={`M${X0} ${zeroY}H${X1}`} stroke={PLATE.guide} strokeWidth="0.9" />
        <path d={`M${zeroX} ${Y0}V${Y1}`} stroke={PLATE.guide} strokeWidth="0.9" />

        {/* Unit circle |L(jω)| = 1 */}
        <circle cx={zeroX} cy={zeroY} r={SCALE} fill="none" stroke={PLATE.guide} strokeDasharray="3 2" strokeWidth="1" />

        {/* Closest-approach sensitivity disc around −1 + 0j */}
        {state.vectorMargin > 0.04 && state.vectorMargin <= 1.25 && (
          <circle
            cx={critX}
            cy={critY}
            r={state.vectorMargin * SCALE}
            fill="none"
            stroke={PLATE.rose}
            strokeOpacity="0.32"
            strokeDasharray="2 2"
            strokeWidth="0.9"
          />
        )}

        {/* Gain margin segment along the negative real axis */}
        {gm && gmClampedX !== null && (
          <path d={`M${critX} ${critY}H${gmClampedX.toFixed(2)}`} stroke={PLATE.violet} strokeWidth="2.6" strokeOpacity="0.8" />
        )}
        {gm && gmDotVisible && (
          <circle cx={px(gm.crossingReal)} cy={critY} r="3" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
        )}

        {/* Phase margin arc along the unit circle */}
        {pm && pmArc && (
          <>
            <polyline
              points={plotPoints(pmArc)}
              fill="none"
              stroke={pm.deg >= 0 ? PLATE.olive : PLATE.rose}
              strokeWidth="2.4"
            />
            <circle
              cx={px(pm.point[0])}
              cy={py(pm.point[1])}
              r="3.1"
              fill={pm.deg >= 0 ? PLATE.olive : PLATE.rose}
              stroke={PLATE.paper}
              strokeWidth="1"
            />
          </>
        )}

        {/* Negative-frequency mirror contour (ω ≤ 0) */}
        {negRuns.map((run, idx) => (
          <polyline
            key={`neg-${idx}`}
            points={plotPoints(run)}
            fill="none"
            stroke={PLATE.blue}
            strokeWidth="1.25"
            strokeDasharray="3 2"
            strokeOpacity="0.82"
          />
        ))}
        {negArrow && (
          <polyline points={plotPoints(negArrow)} fill="none" stroke={PLATE.blue} strokeWidth="1.35" />
        )}

        {/* Positive-frequency contour (ω ≥ 0) */}
        {posRuns.map((run, idx) => (
          <polyline
            key={`pos-${idx}`}
            points={plotPoints(run)}
            fill="none"
            stroke={PLATE.teal}
            strokeWidth="1.85"
          />
        ))}
        {posArrow && (
          <polyline points={plotPoints(posArrow)} fill="none" stroke={PLATE.teal} strokeWidth="1.75" />
        )}

        {/* Active frequency cursor and Cauchy vector 1 + L(jω) */}
        {cursorVisible && (
          <>
            <path
              d={`M${critX} ${critY}L${px(state.cursor[0]).toFixed(2)} ${py(state.cursor[1]).toFixed(2)}`}
              stroke={PLATE.copper}
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <circle
              cx={px(state.cursor[0])}
              cy={py(state.cursor[1])}
              r="3.8"
              fill={PLATE.copper}
              stroke={PLATE.paper}
              strokeWidth="1.2"
            />
          </>
        )}

        {/* Critical point −1 + 0j marker */}
        <circle cx={critX} cy={critY} r="4.5" fill="none" stroke={PLATE.rose} strokeWidth="1.3" />
        <path
          d={`M${critX - 3.2} ${critY - 3.2}L${critX + 3.2} ${critY + 3.2}M${critX - 3.2} ${critY + 3.2}L${critX + 3.2} ${critY - 3.2}`}
          stroke={PLATE.rose}
          strokeWidth="1.3"
        />
      </g>

      {/* Plot border and inner annotations with paper backing so contours never strike through labels */}
      <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="none" stroke={PLATE.guide} />
      <rect x={X0 + 2} y={Y0 + 2} width="26" height="13" fill={PLATE.paper} fillOpacity="0.88" />
      <text x={X0 + 4} y={Y0 + 12} fontSize="10.5" fill={PLATE.muted}>Im L</text>
      <rect x={X1 - 96} y={Y0 + 2} width="94" height="13" fill={PLATE.paper} fillOpacity="0.88" />
      <text x={X1 - 4} y={Y0 + 12} textAnchor="end" fontSize="10.5" fontWeight="600" fill={statusColor}>{statusBadge}</text>
      <rect x={X0 + 2} y={Y1 - 15} width="54" height="13" fill={PLATE.paper} fillOpacity="0.9" />
      <text x={X0 + 4} y={Y1 - 5} fontSize="10.5" fill={PLATE.teal}>ω≥0</text>
      <text x={X0 + 30} y={Y1 - 5} fontSize="10.5" fill={PLATE.blue}>ω&lt;0</text>
      <rect x={X1 - 28} y={Y1 - 15} width="26" height="13" fill={PLATE.paper} fillOpacity="0.88" />
      <text x={X1 - 4} y={Y1 - 5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>Re L</text>

      {/* Axis ticks */}
      {[-3, -2, -1, 0, 1, 2].map(val => (
        <text
          key={`x-${val}`}
          x={px(val)}
          y={Y1 + 12}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight={val === -1 ? '600' : '400'}
          fill={val === -1 ? PLATE.rose : PLATE.ink}
        >
          {val < 0 ? `−${Math.abs(val)}` : String(val)}
        </text>
      ))}
      {[1, 0, -1].map(val => (
        <text key={`y-${val}`} x={X0 - 5} y={py(val) + 3.5} textAnchor="end" fontSize="10.5">
          {val > 0 ? '+1' : val < 0 ? '−1' : '0'}
        </text>
      ))}

      {/* Three-line quantitative footer */}
      <text x="15" y="234" fontSize="10.8" fontWeight="600" fill={statusColor}>
        {state.marginal
          ? `Marginal · ${state.imagAxisPoles} pole${state.imagAxisPoles === 1 ? '' : 's'} on jω (on −1)`
          : `P = ${state.P}, N = ${signedInt(state.N)} ⇒ Z = ${state.ZNyquist} (roots: ${state.ZRoots})`}
      </text>
      <text x="305" y="234" textAnchor="end" fontSize="10.8" fill={PLATE.ink}>
        d(−1) {state.vectorMargin.toFixed(3)}
      </text>

      <text x="15" y="251" fontSize="10.5" fill={PLATE.violet}>{gmText}</text>
      <text x="305" y="251" textAnchor="end" fontSize="10.5" fill={pm && pm.deg >= 0 ? PLATE.olive : PLATE.rose}>
        {pmText}
      </text>

      <text x="15" y="268" fontSize="10.5" fill={PLATE.copper}>
        ω = {signed(state.omega, 2)} rad/s · Δφ {signed(state.cursorCumulativeDeg, 0)}°
      </text>
      <text x="305" y="268" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
        max Re(s) {signed(state.maxPoleReal, 3)}
      </text>
    </Plate>
  )
}
