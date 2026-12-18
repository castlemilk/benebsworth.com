import React from 'react'
import {
  L_ISCO, R_HORIZON, R_ISCO, R_MARGINALLY_BOUND, R_PHOTON, SHEET_RADIUS,
  circularAngularMomentum, iscoState, newtonianCircularAngularMomentum, newtonianPotential, relativisticPotential,
  type OrbitKind,
} from '../../../../lib/lab/spatial/models/schwarzschild-isco'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const X0 = 46
const X1 = 302
const TOP0 = 50
const TOP1 = 148
const LOW0 = 172
const LOW1 = 224
const LOG_SPAN = Math.log(SHEET_RADIUS / R_HORIZON)

/** Logarithmic radius axis from the horizon (2 M) to the rim of the sheet (20 M). */
const rx = (r: number) => X0 + ((X1 - X0) * Math.log(Math.min(SHEET_RADIUS, Math.max(R_HORIZON, r)) / R_HORIZON)) / LOG_SPAN

/** Radii sampled evenly in log r, dense enough for the steep inner wall. */
const RADII: number[] = Array.from({ length: 121 }, (_, i) => R_HORIZON * Math.exp((LOG_SPAN * i) / 120))
const CIRCULAR_RADII = RADII.filter(r => r > 3.12)

const KIND_LABEL: Record<OrbitKind, string> = {
  'circular-stable': 'stable circle',
  'circular-isco': 'the ISCO',
  'circular-unstable': 'unstable circle',
  bound: 'bound',
  plunge: 'plunge',
  'leaves-sheet': 'bound, off sheet',
  escape: 'escape',
}

const NAMED = [
  { r: R_HORIZON, color: PLATE.violet },
  { r: R_PHOTON, color: PLATE.rose },
  { r: R_MARGINALLY_BOUND, color: PLATE.copper },
  { r: R_ISCO, color: PLATE.teal },
] as const

/** Keep a clipped polyline inside the panel by breaking it where the curve leaves. */
function clippedRuns(points: [number, number][], yMin: number, yMax: number): [number, number][][] {
  const runs: [number, number][][] = []
  let run: [number, number][] = []
  for (const point of points) {
    if (point[1] >= yMin && point[1] <= yMax) run.push(point)
    else { if (run.length > 1) runs.push(run); run = [] }
  }
  if (run.length > 1) runs.push(run)
  return runs
}

/**
 * Two stacked graphs on one logarithmic radius axis, linked to the Schwarzschild orbit Lab.
 * - Top: the radial potential U(r) = (V² − 1)/2 for the chosen L beside the Newtonian
 *   −1/r + L²/(2r²), with the orbit's energy level (E² − 1)/2, its turning points and the
 *   particle's present radius. The two curves differ only by −L²/r³.
 * - Bottom: the angular momentum a circular orbit needs at each radius, r/√(r − 3) against
 *   Newton's √r, with the chosen L as a level. Its crossings are the circular orbits of the
 *   top panel, and its minimum √12 at 6 M is the ISCO.
 */
export function SchwarzschildIscoDiagram({ params, fraction }: PlateProps) {
  const state = iscoState({ L: params.L, r0: params.r0 }, fraction)
  const { orbit } = state
  const { L } = orbit
  const level = (orbit.energy * orbit.energy - 1) / 2
  const barrierTop = orbit.circular ? relativisticPotential(orbit.circular.unstable, L) : -Infinity

  const wellBottom = orbit.circular ? relativisticPotential(orbit.circular.stable, L) : Infinity

  // Vertical range of the potential panel, in steps of 0.02: just wide enough for the energy
  // level, the barrier top, the bottom of the well and the potential at the rim.
  const uMax = Math.ceil((Math.max(barrierTop, level, relativisticPotential(SHEET_RADIUS, L)) + 0.008) / 0.02) * 0.02
  const uMin = Math.floor((Math.min(level, wellBottom) - 0.008) / 0.02) * 0.02
  const uy = (u: number) => TOP1 - ((TOP1 - TOP0) * (u - uMin)) / (uMax - uMin)
  const ly = (value: number) => LOW1 - ((LOW1 - LOW0) * (value - 2)) / 3
  const ticks = [uMin, uMax, ...(uMin < -0.011 && uMax > 0.011 ? [0] : [])]
  const tickLabel = (value: number) => Math.abs(value) < 1e-9 ? '0' : `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}`

  const relativistic = clippedRuns(RADII.map(r => [rx(r), uy(relativisticPotential(r, L))]), TOP0, TOP1)
  const newtonian = clippedRuns(RADII.map(r => [rx(r), uy(newtonianPotential(r, L))]), TOP0, TOP1)
  const circularCurve = clippedRuns(CIRCULAR_RADII.map(r => [rx(r), ly(circularAngularMomentum(r))]), LOW0, LOW1)
  const newtonCircular: [number, number][] = RADII.filter(r => r >= 4).map(r => [rx(r), ly(newtonianCircularAngularMomentum(r))])

  const levelY = uy(level)
  const innerR = Number.isFinite(orbit.rMin) ? orbit.rMin : R_HORIZON
  const outerR = Number.isFinite(orbit.rMax) ? Math.min(orbit.rMax, SHEET_RADIUS) : SHEET_RADIUS
  const turning = [orbit.rMin, orbit.rMax].filter(r => Number.isFinite(r) && r > R_HORIZON + 1e-9 && r <= SHEET_RADIUS * (1 + 1e-6))
  const levelLY = ly(L)
  const merged = orbit.circular !== null && orbit.circular.stable - orbit.circular.unstable < 1e-6
  const circularText = !orbit.circular
    ? `no circular orbit, because L is below √12 M = ${L_ISCO.toFixed(3)} M`
    : merged
      ? `one marginally stable circular orbit at ${orbit.circular.stable.toFixed(2)} M`
      : `circular orbits at ${orbit.circular.unstable.toFixed(2)} M (unstable) and ${orbit.circular.stable.toFixed(2)} M (stable)`
  const reach = orbit.kind === 'plunge'
    ? `falls from ${orbit.r0.toFixed(2)} M through the horizon`
    : orbit.kind === 'escape'
      ? `leaves ${orbit.rMin.toFixed(2)} M and escapes`
      : orbit.rMin === orbit.rMax
        ? `stays at ${orbit.r0.toFixed(2)} M`
        : `moves between ${orbit.rMin.toFixed(2)} M and ${orbit.rMax.toFixed(2)} M`

  const title = `Schwarzschild radial potential for L = ${L.toFixed(3)} M beside the Newtonian potential for the same L. The energy per unit rest mass is E = ${orbit.energy.toFixed(4)}, level (E² − 1)/2 = ${level < 0 ? '−' : ''}${Math.abs(level).toFixed(4)}; the orbit is ${KIND_LABEL[orbit.kind]} and ${reach}. This L has ${circularText}. The particle is at r = ${state.r.toFixed(2)} M. Lower panel: a circular orbit at radius r needs L = r/√(r − 3), least at the ISCO, 6 M, where L = ${L_ISCO.toFixed(3)} M.`

  return <Plate title={title} heading="Where the barrier ends">
    <text x="15" y="42" fontSize="11">
      Potential (c²): <tspan fontWeight="600">Schwarzschild</tspan> · <tspan fill={PLATE.blue} fontWeight="600">Newton</tspan> · <tspan fill={PLATE.olive} fontWeight="600">energy</tspan>
    </text>
    <rect x={X0} y={TOP0} width={X1 - X0} height={TOP1 - TOP0} fill="none" stroke={PLATE.guide} />
    <rect x={X0} y={LOW0} width={X1 - X0} height={LOW1 - LOW0} fill="none" stroke={PLATE.guide} />
    {NAMED.map(mark => <path key={mark.r} d={`M${rx(mark.r).toFixed(2)} ${TOP0}V${TOP1}M${rx(mark.r).toFixed(2)} ${LOW0}V${LOW1}`} stroke={mark.color} strokeOpacity="0.55" strokeWidth={mark.r === R_HORIZON ? 2 : 1} />)}
    {uMax > 1e-9 && uMin < -1e-9 && <path d={`M${X0} ${uy(0).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeDasharray="2 3" />}

    {ticks.map(tick => <text key={tick.toFixed(2)} x={X0 - 5} y={(uy(tick) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{tickLabel(tick)}</text>)}

    {newtonian.map((run, i) => <polyline key={i} points={plotPoints(run)} fill="none" stroke={PLATE.blue} strokeWidth="1.6" strokeDasharray="5 3" />)}
    {relativistic.map((run, i) => <polyline key={i} points={plotPoints(run)} fill="none" stroke={PLATE.ink} strokeWidth="1.9" />)}

    {/* Energy level over the radii the orbit covers, with its turning points and the particle. */}
    <path d={`M${X0} ${levelY.toFixed(2)}H${X1}`} stroke={PLATE.olive} strokeOpacity="0.4" strokeDasharray="1 3" />
    <path d={`M${rx(innerR).toFixed(2)} ${levelY.toFixed(2)}H${rx(outerR).toFixed(2)}`} stroke={PLATE.olive} strokeWidth="2.2" />
    {turning.map(r => <circle key={r} cx={rx(r).toFixed(2)} cy={levelY.toFixed(2)} r="3" fill={PLATE.paper} stroke={PLATE.olive} strokeWidth="1.6" />)}
    <circle cx={rx(state.r).toFixed(2)} cy={levelY.toFixed(2)} r="4" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.4" />

    <text x="15" y="165" fontSize="11">
      L for a circular orbit (M): <tspan fontWeight="600">r/√(r − 3)</tspan> · <tspan fill={PLATE.blue} fontWeight="600">Newton √r</tspan>
    </text>
    {[2, 3.5, 5].map(tick => <text key={tick} x={X0 - 5} y={(ly(tick) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{tick}</text>)}
    <polyline points={plotPoints(newtonCircular)} fill="none" stroke={PLATE.blue} strokeWidth="1.6" strokeDasharray="5 3" />
    {circularCurve.map((run, i) => <polyline key={i} points={plotPoints(run)} fill="none" stroke={PLATE.ink} strokeWidth="1.9" />)}
    <path d={`M${X0} ${levelLY.toFixed(2)}H${X1}`} stroke={PLATE.olive} strokeWidth="1.6" />
    <circle cx={rx(R_ISCO).toFixed(2)} cy={ly(L_ISCO).toFixed(2)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
    <text x={(rx(R_ISCO) - 5).toFixed(2)} y={(ly(L_ISCO) + 15).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.teal} fontWeight="600">least: √12</text>
    {orbit.circular && !merged && <>
      <circle cx={rx(orbit.circular.unstable).toFixed(2)} cy={levelLY.toFixed(2)} r="3" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.6" />
      {orbit.circular.stable <= SHEET_RADIUS && <circle cx={rx(orbit.circular.stable).toFixed(2)} cy={levelLY.toFixed(2)} r="3.2" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.2" />}
    </>}

    {[
      { r: 2, color: PLATE.violet }, { r: 3, color: PLATE.rose }, { r: 4, color: PLATE.copper },
      { r: 6, color: PLATE.teal }, { r: 10, color: PLATE.ink }, { r: 20, color: PLATE.ink },
    ].map(tick => <g key={tick.r}>
      <path d={`M${rx(tick.r).toFixed(2)} ${LOW1}v3`} stroke={PLATE.ink} strokeOpacity="0.5" />
      <text x={rx(tick.r).toFixed(2)} y="237" textAnchor={tick.r === 20 ? 'end' : 'middle'} fontSize="10.5" fill={tick.color} fontWeight={tick.r <= 6 ? 600 : 400}>{tick.r === 20 ? 'r = 20 M' : tick.r}</text>
    </g>)}

    <text x="15" y="254" fontSize="11" fontWeight="600">
      L {L.toFixed(3)} M · <tspan fill={PLATE.olive}>E {orbit.energy.toFixed(4)}</tspan> · {KIND_LABEL[orbit.kind]}
    </text>
    <text x="15" y="271" fontSize="11" fill={orbit.circular ? PLATE.ink : PLATE.teal}>
      {!orbit.circular
        ? `no circular orbit: L < √12 M = ${L_ISCO.toFixed(3)} M`
        : merged
          ? `one circular orbit, marginally stable: ${orbit.circular.stable.toFixed(2)} M`
          : `circular: ${orbit.circular.unstable.toFixed(2)} M unstable ○ · ${orbit.circular.stable.toFixed(2)} M stable ●`}
    </text>
  </Plate>
}
