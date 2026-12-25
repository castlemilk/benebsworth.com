import React from 'react'
import { DEG, LADDER, pairState } from '../../../../lib/lab/spatial/models/hopf-fibration'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const degrees = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(0)}°`

/**
 * Where the two highlighted fibres sit on the base sphere, and whether their Gauss linking integral
 * really settles on an integer as the quadrature refines.
 */
export function HopfFibrationDiagram({ params, fraction }: PlateProps) {
  const state = pairState({ latitude: params.latitude, gap: params.gap }, fraction)
  const count = Math.max(1, Math.round(params.fibres))
  const finest = state.ladder[state.ladder.length - 1]
  // Map: longitude from A across (−90° to 270°), latitude up.
  const mx = (lon: number) => 46 + 258 * (lon + 90) / 360, my = (lat: number) => 94 - 38 * lat / 90
  const wrap = (lon: number) => lon > 270 ? lon - 360 : lon
  const bLon = wrap(state.gapDeg)
  // Error panel: log10 |sum − 1| from 1 down to 1e−12.
  const ex = (i: number) => 70 + 52 * i
  const ey = (error: number) => 172 + 44 * Math.min(12, Math.max(0, -Math.log10(Math.max(error, 1e-12)))) / 12
  const errors = state.ladder.map(value => Math.abs(value - state.linking))
  const title = `Fibre A over latitude ${degrees(state.latitudeADeg)} and fibre B over latitude ${degrees(state.latitudeBDeg)}, ${state.gapDeg.toFixed(0)}° of longitude apart, are ${(state.separation / DEG).toFixed(1)}° apart on the base sphere. The Gauss linking integral is ${signed(finest, 4)} at 128 points per fibre, linking number ${signed(state.linking, 0)}.`
  return <Plate title={title} heading="One link for every pair">
    <text x="15" y="43">Base sphere · latitude against longitude from A</text>
    <rect x={mx(-90)} y={my(90)} width={mx(270) - mx(-90)} height={my(-90) - my(90)} fill="none" stroke={PLATE.guide} />
    <path d={`M${mx(-90)} ${my(0)}H${mx(270)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[90, 0, -90].map(lat => <text key={lat} x={mx(-90) - 5} y={my(lat) + 4} textAnchor="end" fontSize="11">{degrees(lat)}</text>)}
    {[0, 180].map(lon => <text key={lon} x={mx(lon)} y={my(-90) + 13} textAnchor="middle" fontSize="11">{lon}°</text>)}
    <text x={mx(270)} y={my(90) + 12} textAnchor="end" fontSize="11" fill={PLATE.muted}>north pole · unit circle</text>
    {/* The south-pole label takes whichever end of the map B's meridian is not crossing. */}
    {mx(bLon) > 205
      ? <text x={mx(-90) + 4} y={my(-90) - 5} fontSize="11" fill={PLATE.muted}>south pole · axis</text>
      : <text x={mx(270) - 4} y={my(-90) - 5} textAnchor="end" fontSize="11" fill={PLATE.muted}>south pole · axis</text>}
    <path d={`M${mx(bLon)} ${my(90)}V${my(-90)}`} stroke={PLATE.teal} strokeOpacity="0.45" />
    {Array.from({ length: count }, (_, k) => k).filter(k => k > 0).map(k =>
      <circle key={k} cx={mx(wrap(360 * k / count))} cy={my(state.latitudeADeg)} r="2" fill={PLATE.violet} />)}
    <circle cx={mx(0)} cy={my(state.latitudeADeg)} r="5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
    <text x={mx(0) - 9} y={my(state.latitudeADeg) - 7} textAnchor="end" fill={PLATE.copper} fontWeight="600">A</text>
    <circle cx={mx(bLon)} cy={my(state.latitudeBDeg)} r="5" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.5" />
    <text x={mx(bLon) + 9} y={my(state.latitudeBDeg) + (state.latitudeBDeg > 45 ? 14 : -7)} fill={PLATE.teal} fontWeight="600">B</text>
    <text x="15" y="162">Gauss integral · error against points per fibre</text>
    {[0, 6, 12].map(decade => <g key={decade}>
      <path d={`M${ex(0) - 14} ${ey(10 ** -decade)}H${ex(4) + 14}`} stroke={PLATE.guide} />
      <text x={ex(0) - 18} y={ey(10 ** -decade) + 4} textAnchor="end" fontSize="11">{decade === 0 ? '1' : decade === 12 ? '≤1e−12' : `1e−${decade}`}</text>
    </g>)}
    <polyline points={plotPoints(errors.map((error, i) => [ex(i), ey(error)]))} fill="none" stroke={PLATE.teal} strokeWidth="1.5" />
    {errors.map((error, i) => <g key={i}>
      <circle cx={ex(i)} cy={ey(error)} r="3.5" fill={PLATE.teal} />
      <text x={ex(i)} y="231" textAnchor="middle" fontSize="11">{LADDER[i]}</text>
    </g>)}
    <text x="15" y="249" fill={PLATE.teal} fontWeight="600">Sum at 8 points: {signed(state.ladder[0], 4)} · at 128: {signed(finest, 5)}</text>
    <text x="15" y="267" fill={PLATE.copper}>Torus under A: R {state.torusA.major.toFixed(3)} · r {state.torusA.minor.toFixed(3)}</text>
    <text x="305" y="267" textAnchor="end">A to B: {(state.separation / DEG).toFixed(1)}°</text>
  </Plate>
}
