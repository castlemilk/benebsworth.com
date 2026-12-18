import React from 'react'
import { DEG, ringCirculationQuadrature, stokesState } from '../../../../lib/lab/spatial/models/stokes-surface-independence'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const fixed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

const degreesText = (value: number) => `${Number(value.toFixed(1))}°`

/** Latitudes at which the lower panel overlays the ring circulation, computed as a line sum. */
const CHECK_DEGREES = [15, 30, 45, 60, 75, 90]

const X_LEFT = 44
const X_RIGHT = 302
const TOP = { y0: 54, y1: 128 }
const BOTTOM = { y0: 168, y1: 226 }

/**
 * Linked plate for Stokes' theorem on a family of spanning surfaces.
 * Top panel: curl flux per radian of the surface parameter θ, integrated around each latitude ring, for the
 * active surface and for the flat disc. The two curves differ wherever the surface is bulged, yet enclose the
 * same area. Bottom panel: the running integral of each curve, which is the flux through the patch inside
 * the ring θ. Both end on the circulation Γ at θ = 90°. Olive dots are the circulation around the surface's
 * latitude rings computed as line sums, so each dot is Stokes' theorem checked on a sub-patch.
 */
export function StokesSurfaceIndependenceDiagram({ params, fraction }: PlateProps) {
  const state = stokesState({ depth: params.depth, decay: params.decay, tilt: params.tilt }, fraction)
  const { curves } = state

  const tx = (thetaDeg: number) => X_LEFT + (X_RIGHT - X_LEFT) * thetaDeg / 90

  const densityFloor = Math.min(...curves.densityActive, ...curves.densityDisc)
  const densityLow = densityFloor < -1e-9 ? Math.floor(densityFloor) : 0
  const densityHigh = Math.max(1, Math.ceil(Math.max(...curves.densityActive, ...curves.densityDisc) - 1e-9))
  const dy = (value: number) => TOP.y1 - (TOP.y1 - TOP.y0) * (value - densityLow) / (densityHigh - densityLow)

  const runningFloor = Math.min(...curves.runningActive, ...curves.runningDisc)
  const runningLow = runningFloor < -1e-9 ? Math.floor(runningFloor) : 0
  const runningHigh = Math.max(1, Math.ceil(Math.max(state.circulation, ...curves.runningActive, ...curves.runningDisc) - 1e-9))
  const ry = (value: number) => BOTTOM.y1 - (BOTTOM.y1 - BOTTOM.y0) * (value - runningLow) / (runningHigh - runningLow)

  const densityActive: [number, number][] = curves.thetaDeg.map((deg, i) => [tx(deg), dy(curves.densityActive[i])])
  const densityDisc: [number, number][] = curves.thetaDeg.map((deg, i) => [tx(deg), dy(curves.densityDisc[i])])
  const runningActive: [number, number][] = curves.thetaDeg.map((deg, i) => [tx(deg), ry(curves.runningActive[i])])
  const runningDisc: [number, number][] = curves.thetaDeg.map((deg, i) => [tx(deg), ry(curves.runningDisc[i])])

  // Area under the surface's density curve up to the ring: the flux through the patch.
  const ringDeg = state.thetaRingDeg
  const inside = curves.thetaDeg.filter(deg => deg < ringDeg)
  const ringDensity = state.thetaRing === 0 ? 0 : densityAt(curves.thetaDeg, curves.densityActive, ringDeg)
  const shade: [number, number][] = [
    [tx(0), dy(0)],
    ...inside.map((deg, i): [number, number] => [tx(deg), dy(curves.densityActive[i])]),
    [tx(ringDeg), dy(ringDensity)],
    [tx(ringDeg), dy(0)],
  ]

  const checks = CHECK_DEGREES.map(deg => ({
    deg, value: ringCirculationQuadrature(state.depth, state.decay, state.tilt, deg * DEG),
  }))

  const title = `At bulge depth h = ${fixed(state.depth, 1)} a, decay rate k = ${fixed(state.decay, 1)} per a and loop tilt ${degreesText(state.tiltDeg)}, the circulation is Γ = ${fixed(state.circulation, 4)} ωa² and the curl flux is ${fixed(state.fluxActive, 4)} through the surface and ${fixed(state.fluxDisc, 4)} through the flat disc, so the closed pair nets ${fixed(state.closedPairFlux, 4)}. Flux density at the pole is ${fixed(state.poleDensityActive, 3)} ω on the surface against ${fixed(state.poleDensityDisc, 3)} ω on the disc. Inside the ring at θ = ${degreesText(ringDeg)} the surface patch holds ${fixed(state.patchActive, 4)} ωa² (${(100 * state.patchShareActive).toFixed(1)}% of Γ) and the disc patch ${fixed(state.patchDisc, 4)} ωa² (${(100 * state.patchShareDisc).toFixed(1)}%).`

  return <Plate title={title} heading="Flux moves, total stays">
    <text x="15" y="44" fontSize="11.5">Flux per radian of θ (ωa²)</text>
    <text x={X_RIGHT} y="44" textAnchor="end" fontSize="10.5" fontWeight="600">
      <tspan fill={PLATE.blue}>surface</tspan><tspan fill={PLATE.muted} dx="4">·</tspan><tspan fill={PLATE.violet} dx="4">disc</tspan>
    </text>

    {/* Top panel: frame, zero line, bounds */}
    <rect x={X_LEFT} y={TOP.y0} width={X_RIGHT - X_LEFT} height={TOP.y1 - TOP.y0} fill="none" stroke={PLATE.guide} />
    <path d={`M${X_LEFT} ${dy(0).toFixed(2)}H${X_RIGHT}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <text x={X_LEFT - 5} y={TOP.y0 + 4} textAnchor="end" fontSize="10.5">{fixed(densityHigh, 0)}</text>
    {densityLow < 0 && <text x={X_LEFT - 5} y={TOP.y1 + 4} textAnchor="end" fontSize="10.5">{fixed(densityLow, 0)}</text>}
    <text x={X_LEFT - 5} y={(dy(0) + 4).toFixed(2)} textAnchor="end" fontSize="10.5">0</text>
    {[0, 30, 60, 90].map(deg => (
      <text key={deg} x={tx(deg)} y="141" textAnchor={deg === 0 ? 'start' : 'middle'} fontSize="10.5">{deg}°</text>
    ))}
    <text x={X_RIGHT} y="152" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>ring parameter θ</text>

    {state.thetaRing > 0 && <polygon points={plotPoints(shade)} fill={PLATE.blue} fillOpacity="0.2" />}
    <polyline points={plotPoints(densityDisc)} fill="none" stroke={PLATE.violet} strokeWidth="1.5" strokeDasharray="4 2" />
    <polyline points={plotPoints(densityActive)} fill="none" stroke={PLATE.blue} strokeWidth="2" />
    <path d={`M${tx(ringDeg).toFixed(2)} ${TOP.y0}V${TOP.y1}`} stroke={PLATE.teal} strokeWidth="1.2" />

    {/* Bottom panel: running flux inside the ring, converging on Γ */}
    <text x="15" y="162" fontSize="11.5">Flux inside the ring (ωa²)</text>
    <rect x={X_LEFT} y={BOTTOM.y0} width={X_RIGHT - X_LEFT} height={BOTTOM.y1 - BOTTOM.y0} fill="none" stroke={PLATE.guide} />
    <path d={`M${X_LEFT} ${ry(state.circulation).toFixed(2)}H${X_RIGHT}`} stroke={PLATE.ink} strokeWidth="1" strokeDasharray="5 3" />
    <text x={X_LEFT - 5} y={(ry(state.circulation) + 4).toFixed(2)} textAnchor="end" fontSize="10.5" fontWeight="600">Γ</text>
    {ry(0) - ry(state.circulation) > 12 && <text x={X_LEFT - 5} y={(ry(0) + 4).toFixed(2)} textAnchor="end" fontSize="10.5">0</text>}
    {runningLow < 0 && <path d={`M${X_LEFT} ${ry(0).toFixed(2)}H${X_RIGHT}`} stroke={PLATE.guide} strokeDasharray="2 3" />}
    {[0, 30, 60, 90].map(deg => (
      <text key={deg} x={tx(deg)} y="239" textAnchor={deg === 0 ? 'start' : 'middle'} fontSize="10.5">{deg}°</text>
    ))}

    <polyline points={plotPoints(runningDisc)} fill="none" stroke={PLATE.violet} strokeWidth="1.5" strokeDasharray="4 2" />
    <polyline points={plotPoints(runningActive)} fill="none" stroke={PLATE.blue} strokeWidth="2" />
    {checks.map(check => (
      <circle key={check.deg} cx={tx(check.deg).toFixed(2)} cy={ry(check.value).toFixed(2)} r="2.6" fill={PLATE.paper} stroke={PLATE.olive} strokeWidth="1.4" />
    ))}
    <path d={`M${tx(ringDeg).toFixed(2)} ${BOTTOM.y0}V${BOTTOM.y1}`} stroke={PLATE.teal} strokeWidth="1.2" />
    <circle cx={tx(ringDeg).toFixed(2)} cy={ry(state.patchDisc).toFixed(2)} r="3.2" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={tx(ringDeg).toFixed(2)} cy={ry(state.patchActive).toFixed(2)} r="3.4" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Footer: totals, then the patch at the ring */}
    <text x="15" y="254" fontSize="10.8" fontWeight="600">
      <tspan fill={PLATE.blue}>surface {fixed(state.fluxActive, 4)}</tspan>
      <tspan fill={PLATE.muted} dx="4">·</tspan>
      <tspan fill={PLATE.violet} dx="4">disc {fixed(state.fluxDisc, 4)}</tspan>
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="10.8" fontWeight="600">Γ {fixed(state.circulation, 4)} ωa²</text>
    <text x="15" y="270" fontSize="10.8" fill={PLATE.teal}>
      θ {degreesText(ringDeg)} · inside {fixed(state.patchActive, 3)} | {fixed(state.patchDisc, 3)}
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.8" fill={PLATE.olive}>○ ring line sums</text>
  </Plate>
}

/** Linear interpolation of a sampled curve at `deg`. */
function densityAt(thetaDeg: number[], values: number[], deg: number): number {
  const last = thetaDeg.length - 1
  const position = Math.min(last, Math.max(0, deg / 90 * last))
  const index = Math.min(last - 1, Math.floor(position))
  const t = position - index
  return values[index] * (1 - t) + values[index + 1] * t
}
