import React from 'react'
import {
  CRITICAL_INCLINATION,
  DEG,
  R_EARTH,
  SUN_RATE_DEG_PER_DAY,
  maxSunSynchronousRadius,
  orbitShape,
  precessionState,
  radPerSecToDegPerDay,
  j2Strength,
  rateCurve,
  sunSynchronousInclination,
} from '../../../../lib/lab/spatial/models/sun-synchronous-j2'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Fixed node-rate axis: the strongest coupling on the altitude slider is 8.94°/day at 200 km. */
const NODE_AXIS = 9
const REFERENCE_ALTITUDE = 400

const X0 = 40
const X1 = 306
const NODE_TOP = 47
const NODE_BOTTOM = 129
const PERIGEE_TOP = 150
const PERIGEE_BOTTOM = 212

const sx = (inclinationDeg: number) => X0 + ((X1 - X0) * Math.min(180, Math.max(0, inclinationDeg))) / 180
const nodeY = (rate: number) => (NODE_TOP + NODE_BOTTOM) / 2 - (Math.max(-NODE_AXIS, Math.min(NODE_AXIS, rate)) * (NODE_BOTTOM - NODE_TOP)) / (2 * NODE_AXIS)
/** The perigee curve is drawn in units of the orbit's own coupling k: (5 cos²i − 1)/2 runs from −0.5 to 2. */
const perigeeY = (shapeValue: number) => PERIGEE_BOTTOM - ((shapeValue + 0.5) / 2.5) * (PERIGEE_BOTTOM - PERIGEE_TOP)

const signed = (value: number, digits: number) => {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text}`
}
const axisValue = (value: number) => signed(value, Math.abs(value) >= 10 ? 1 : 2)
const thousands = (value: number) => Math.round(value).toLocaleString('en-AU')

/**
 * Linked 320 × 278 paper plate. Upper panel: secular node rate against inclination for this orbit,
 * a 400 km circle and the 5,974 km circle that only just reaches the mean Sun's rate. Lower panel:
 * secular perigee rate against inclination, with its zeros at the two critical inclinations.
 */
export function SunSynchronousJ2Diagram({ params, fraction }: PlateProps) {
  const state = precessionState(
    { perigeeAltitude: params.perigeeAltitude, inclinationDeg: params.inclination, eccentricity: params.eccentricity },
    fraction,
  )
  const { shape } = state
  const inclinationDeg = state.inclination / DEG
  const k = state.strengthDegPerDay
  const curve = rateCurve(shape.a, shape.eccentricity, 91)

  const reference = orbitShape(REFERENCE_ALTITUDE, 0)
  const referenceCurve = rateCurve(reference.a, 0, 91)
  const referenceSunSync = sunSynchronousInclination(reference.a, 0)
  const limitRadius = maxSunSynchronousRadius()
  const limitAltitude = limitRadius - R_EARTH
  const limitCurve = rateCurve(limitRadius, 0, 91)
  const limitStrength = radPerSecToDegPerDay(j2Strength(limitRadius, 0))

  const criticalDeg = CRITICAL_INCLINATION / DEG
  const sunY = nodeY(SUN_RATE_DEG_PER_DAY)
  const cursorX = sx(inclinationDeg)
  const cosI = Math.cos(state.inclination)
  const perigeeShape = 0.5 * (5 * cosI * cosI - 1)
  const sunSync = state.sunSynchronousInclinationDeg
  const drift = Math.abs(state.localTimeDriftMinPerDay) < 0.05
    ? `${signed(state.localTimeDriftMinPerYear, 1)} min/yr`
    : `${signed(state.localTimeDriftMinPerDay, 2)} min/day`
  const eText = shape.eccentricity === 0 ? '0' : shape.eccentricity.toFixed(3)

  const sunSyncClause = sunSync === null
    ? `No inclination makes this orbit sun-synchronous: the bulge turns its node at most ${k.toFixed(4)}°/day.`
    : `The sun-synchronous inclination for this size and shape is ${sunSync.toFixed(3)}°.`
  const title = `Orbit with perigee altitude ${shape.perigeeAltitude.toFixed(0)} km, eccentricity ${eText} and inclination ${inclinationDeg.toFixed(1)}°: the node moves ${signed(state.nodeRateDegPerDay, 4)}°/day against the mean Sun's ${signed(SUN_RATE_DEG_PER_DAY, 4)}°/day, so the local solar time at the ascending node drifts ${drift}. ${sunSyncClause} Perigee moves ${signed(state.perigeeRateDegPerDay, 4)}°/day and stops at the critical inclinations ${criticalDeg.toFixed(2)}° and ${(180 - criticalDeg).toFixed(2)}°. A 400 km circle needs ${((referenceSunSync ?? 0) / DEG).toFixed(2)}°, and no circular orbit above ${thousands(limitAltitude)} km can be sun-synchronous.`

  return (
    <Plate title={title} heading="Node and perigee rates">
      {/* Upper panel legend */}
      <text x="15" y="40" fontSize="10.5">Node °/day</text>
      <line x1="76" y1="36.5" x2="87" y2="36.5" stroke={PLATE.violet} strokeWidth="2.2" />
      <text x="90" y="40" fontSize="10.5" fill={PLATE.violet} fontWeight="600">this orbit</text>
      <line x1="150" y1="36.5" x2="161" y2="36.5" stroke={PLATE.muted} strokeWidth="1.3" strokeDasharray="4 2" />
      <text x="164" y="40" fontSize="10.5" fill={PLATE.muted}>400 km</text>
      <line x1="208" y1="36.5" x2="219" y2="36.5" stroke={PLATE.muted} strokeWidth="1.3" strokeDasharray="1.5 2" />
      <text x="222" y="40" fontSize="10.5" fill={PLATE.muted}>{thousands(limitAltitude)} km</text>
      <line x1="275" y1="36.5" x2="286" y2="36.5" stroke={PLATE.copper} strokeWidth="1.6" />
      <text x="289" y="40" fontSize="10.5" fill={PLATE.copper} fontWeight="600">Sun</text>

      {/* Upper panel: node rate */}
      <rect x={X0} y={NODE_TOP} width={X1 - X0} height={NODE_BOTTOM - NODE_TOP} fill="none" stroke={PLATE.guide} />
      {[-8, -4, 0, 4, 8].map(tick => (
        <g key={tick}>
          <path d={`M${X0} ${nodeY(tick).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeDasharray={tick === 0 ? undefined : '2 3'} strokeOpacity={tick === 0 ? 1 : 0.7} />
          <text x={X0 - 5} y={nodeY(tick) + 3.5} textAnchor="end" fontSize="10.5">{tick === 0 ? '0' : signed(tick, 0)}</text>
        </g>
      ))}
      <polyline points={plotPoints(referenceCurve.map(s => [sx(s.inclinationDeg), nodeY(s.nodeDegPerDay)]))} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="4 2" />
      <polyline points={plotPoints(limitCurve.map(s => [sx(s.inclinationDeg), nodeY(s.nodeDegPerDay)]))} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="1.5 2" />
      <line x1={X0} y1={sunY} x2={X1} y2={sunY} stroke={PLATE.copper} strokeWidth="1.5" />
      <text x={X0 + 5} y={sunY - 4} fontSize="10.5" fill={PLATE.copper} fontWeight="600">{signed(SUN_RATE_DEG_PER_DAY, 4)}</text>
      <polyline points={plotPoints(curve.map(s => [sx(s.inclinationDeg), nodeY(s.nodeDegPerDay)]))} fill="none" stroke={PLATE.violet} strokeWidth="2.1" />
      {referenceSunSync !== null && <circle cx={sx(referenceSunSync / DEG)} cy={sunY} r="2" fill={PLATE.muted} />}
      <circle cx={sx(180)} cy={nodeY(limitStrength)} r="2" fill={PLATE.muted} />

      {/* Lower panel: perigee rate, in units of this orbit's own coupling */}
      <text x="15" y="143" fontSize="10.5">Perigee °/day</text>
      <line x1="90" y1="139.5" x2="101" y2="139.5" stroke={PLATE.ink} strokeWidth="2" />
      <text x="104" y="143" fontSize="10.5" fontWeight="600">this orbit</text>
      <text x={X1} y="143" textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">zero at sin²i = 4/5</text>
      <rect x={X0} y={PERIGEE_TOP} width={X1 - X0} height={PERIGEE_BOTTOM - PERIGEE_TOP} fill="none" stroke={PLATE.guide} />
      <path d={`M${X0} ${perigeeY(0).toFixed(2)}H${X1}`} stroke={PLATE.guide} />
      <text x={X0 - 5} y={perigeeY(2) + 8} textAnchor="end" fontSize="10.5">{axisValue(2 * k)}</text>
      <text x={X0 - 5} y={perigeeY(0) + 3.5} textAnchor="end" fontSize="10.5">0</text>
      <text x={X0 - 5} y={perigeeY(-0.5) + 1} textAnchor="end" fontSize="10.5">{axisValue(-0.5 * k)}</text>
      <polyline
        points={plotPoints(curve.map(s => {
          const c = Math.cos(s.inclinationDeg * DEG)
          return [sx(s.inclinationDeg), perigeeY(0.5 * (5 * c * c - 1))]
        }))}
        fill="none"
        stroke={PLATE.ink}
        strokeWidth="1.9"
      />
      {[criticalDeg, 180 - criticalDeg].map((angle, index) => (
        <g key={index}>
          <circle cx={sx(angle)} cy={perigeeY(0)} r="3" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="1.5" />
          <text x={sx(angle) + (index === 0 ? -5 : 5)} y={perigeeY(0) + 11.5} textAnchor={index === 0 ? 'end' : 'start'} fontSize="10.5" fill={PLATE.rose} fontWeight="600">
            {angle.toFixed(2)}°
          </text>
        </g>
      ))}

      {/* Shared inclination axis */}
      {[0, 30, 60, 90, 120, 150, 180].map(tick => (
        <g key={tick}>
          <line x1={sx(tick)} y1={PERIGEE_BOTTOM} x2={sx(tick)} y2={PERIGEE_BOTTOM + 3.5} stroke={PLATE.guide} />
          <line x1={sx(tick)} y1={NODE_BOTTOM} x2={sx(tick)} y2={NODE_BOTTOM + 3.5} stroke={PLATE.guide} />
          <text x={sx(tick)} y={PERIGEE_BOTTOM + 13.5} textAnchor={tick === 180 ? 'end' : tick === 0 ? 'start' : 'middle'} fontSize="10.5">
            {tick === 90 ? 'i = 90°' : `${tick}°`}
          </text>
        </g>
      ))}

      {/* This orbit's inclination, through both panels */}
      <line x1={cursorX} y1={NODE_TOP} x2={cursorX} y2={PERIGEE_BOTTOM} stroke={PLATE.teal} strokeWidth="1.2" strokeDasharray="3 2" />
      {sunSync !== null && <circle cx={sx(sunSync)} cy={sunY} r="4.6" fill="none" stroke={PLATE.copper} strokeWidth="1.5" />}
      <circle cx={cursorX} cy={nodeY(state.nodeRateDegPerDay)} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
      <circle cx={cursorX} cy={perigeeY(perigeeShape)} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />

      {/* Quantitative footer */}
      <text x="15" y="241" fontSize="10.5">
        Orbit: {shape.perigeeAltitude.toFixed(0)} km perigee, e {eText}, i {inclinationDeg.toFixed(1)}°
      </text>
      <text x="15" y="254.5" fontSize="10.5">
        Node {signed(state.nodeRateDegPerDay, 4)}°/day · perigee {signed(state.perigeeRateDegPerDay, 4)}°/day
      </text>
      <text x="15" y="268" fontSize="10.5" fontWeight="600" fill={sunSync === null ? PLATE.copper : PLATE.blue}>
        {sunSync === null
          ? `No sun-synchronous tilt: at most ${k.toFixed(4)}°/day`
          : `Sun-synchronous at ${sunSync.toFixed(3)}° · node time ${drift}`}
      </text>
    </Plate>
  )
}
