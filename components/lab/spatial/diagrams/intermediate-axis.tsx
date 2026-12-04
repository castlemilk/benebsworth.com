import React from 'react'
import { coneBounds, growthPerTurn, linearTilt, sampleAt, study, type SpinAxis } from '../../../../lib/lab/spatial/models/intermediate-axis'
import { PLATE, Plate, type PlateProps, plotPoints } from './plate'

const DEG = 180 / Math.PI
const AXIS_COLOUR = [PLATE.teal, PLATE.copper, PLATE.blue]
const AXIS_NAME = ['smallest', 'intermediate', 'largest']
const LEFT = 36, RIGHT = 306
const RATE_ZERO = 84, RATE_UNIT = 28
const TILT_TOP = 155, TILT_BOTTOM = 211, TILT_MIN = -2.4, TILT_MAX = Math.log10(90)

/** Degrees with enough digits at every scale: 0.004, 0.93, 1.00, 90.0, 179.0. */
export const formatAngle = (degrees: number) => degrees < 0.0995 ? degrees.toFixed(3) : degrees < 9.995 ? degrees.toFixed(2) : degrees.toFixed(1)

/**
 * Time history of one flip cycle. Top: the three body-frame components of ω in units of the spin
 * rate Ω, against turns. Bottom: the angle between the spun axis and the line of L, folded at 90°
 * and drawn on a logarithmic scale, where exponential growth is a straight line.
 */
export function IntermediateAxisDiagram({ params, fraction }: PlateProps) {
  const axis = Math.round(params.axis) as SpinAxis
  const state = study(params.stem, params.tilt, axis)
  const { run, moments, flipTurns } = state
  const now = sampleAt(state, fraction)
  const spin = 1 / moments[axis - 1]
  const x = (u: number) => LEFT + (RIGHT - LEFT) * u
  const rateY = (value: number) => RATE_ZERO - RATE_UNIT * value / spin
  const tiltY = (degrees: number) => TILT_BOTTOM - (TILT_BOTTOM - TILT_TOP) * (Math.log10(Math.max(degrees, 10 ** TILT_MIN)) - TILT_MIN) / (TILT_MAX - TILT_MIN)
  const folded = (i: number) => {
    const L = [0, 1, 2].map(k => moments[k] * run.omega[3 * i + k])
    const along = L[axis - 1]
    return Math.asin(Math.min(1, Math.sqrt(Math.max(0, L[0] * L[0] + L[1] * L[1] + L[2] * L[2] - along * along)))) * DEG
  }
  const stride = 8
  const indices = Array.from({ length: run.steps / stride + 1 }, (_, j) => j * stride)
  const rateCurve = (k: number) => plotPoints(indices.map(i => [x(i / run.steps), rateY(run.omega[3 * i + k])]))
  const tiltCurve = plotPoints(indices.map(i => [x(i / run.steps), tiltY(folded(i))]))
  const angle = now.angle * DEG, foldedNow = Math.min(angle, 180 - angle)
  const gain = growthPerTurn(moments)
  const [coneMin, coneMax] = coneBounds(moments, axis, state.tilt).map(value => value * DEG)
  const ratio = moments.map(value => value.toFixed(2)).join(' : ')
  const summary = axis === 2
    ? `Flips every ${flipTurns.toFixed(2)} turns · tilt ×${gain.toPrecision(3)} per turn`
    : `No flip: axis stays ${formatAngle(coneMin)}° to ${formatAngle(coneMax)}° from L`
  const title = `After ${now.turns.toFixed(2)} turns the spun axis is ${formatAngle(angle)}° from L. `
    + (axis === 2
      ? `About the intermediate axis the handle flips every ${flipTurns.toFixed(2)} turns and a small tilt grows ${gain.toPrecision(3)} times per turn.`
      : `About the ${AXIS_NAME[axis - 1]} axis it never flips: the axis stays between ${formatAngle(coneMin)}° and ${formatAngle(coneMax)}° from L.`)
  // Linear theory for the tilt, drawn until it leaves the panel: a straight line on a log axis.
  const theory: [number, number][] = []
  for (const i of indices) {
    const degrees = linearTilt(moments, state.tilt, run.turns * i / run.steps) * DEG
    if (degrees > 90) break
    theory.push([x(i / run.steps), tiltY(degrees)])
  }
  return <Plate title={title} heading="Spin in the body frame">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>ω/Ω against turns · I₁ : I₂ : I₃ = {ratio}</text>
    {[1, 0, -1].map(value => <g key={value}>
      <path d={`M${LEFT} ${rateY(value * spin)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth={value === 0 ? 1 : 0.6} />
      <text x={LEFT - 5} y={rateY(value * spin) + 4} fontSize="11" textAnchor="end">{value === -1 ? '−1' : value}</text>
    </g>)}
    {[90, 1, 0.01].map(value => <g key={value}>
      <path d={`M${LEFT} ${tiltY(value)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.6" />
      <text x={LEFT - 5} y={tiltY(value) + 4} fontSize="11" textAnchor="end">{value}°</text>
    </g>)}
    {[0.25, 0.5, 0.75].map(u => <path key={u} d={`M${x(u)} ${RATE_ZERO - 34}V${RATE_ZERO + 34}M${x(u)} ${TILT_TOP - 3}V${TILT_BOTTOM}`} stroke={PLATE.guide} strokeWidth="0.6" strokeDasharray="2 3" />)}
    <path d={`M${x(fraction)} ${RATE_ZERO - 34}V${RATE_ZERO + 34}M${x(fraction)} ${TILT_TOP - 3}V${TILT_BOTTOM}`} stroke={PLATE.ink} strokeWidth="1" />
    {[0, 2, 1].map(k => <polyline key={k} points={rateCurve(k)} fill="none" stroke={AXIS_COLOUR[k]} strokeWidth={k === axis - 1 ? 2.4 : 1.6} strokeLinejoin="round" />)}
    {[0, 2, 1].map(k => <circle key={k} cx={x(fraction)} cy={rateY(now.omega[k])} r="3.2" fill={AXIS_COLOUR[k]} stroke={PLATE.paper} strokeWidth="1" />)}
    <text y="131" fontSize="11" fontWeight="600">
      <tspan x={LEFT} fill={PLATE.teal}>ω₁ crossbar</tspan>
      <tspan x={LEFT + 96} fill={PLATE.copper}>ω₂ stem</tspan>
      <tspan x={LEFT + 172} fill={PLATE.blue}>ω₃ normal to T</tspan>
    </text>
    <text x={LEFT} y="147" fontSize="11">Tilt off L, log scale{axis === 2 ? ' · dashed: linear theory' : ''}</text>
    <polyline points={tiltCurve} fill="none" stroke={PLATE.ink} strokeWidth="1.8" strokeLinejoin="round" />
    {axis === 2 && theory.length > 1 && <polyline points={plotPoints(theory)} fill="none" stroke={PLATE.paper} strokeWidth="1.1" strokeDasharray="3 4" />}
    <circle cx={x(fraction)} cy={tiltY(foldedNow)} r="3.2" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1" />
    {[0, 0.25, 0.5, 0.75, 1].map(u => <text key={u} x={x(u)} y="226" fontSize="11" textAnchor={u === 0 ? 'start' : u === 1 ? 'end' : 'middle'}>{u === 0 ? '0' : (u * run.turns).toFixed(2)}</text>)}
    <text x="15" y="247" fontWeight="600" fill={axis === 2 ? PLATE.copper : AXIS_COLOUR[axis - 1]}>{summary}</text>
    <text x="15" y="265">Now {now.turns.toFixed(2)} turns · spun axis {formatAngle(angle)}° from L</text>
  </Plate>
}
