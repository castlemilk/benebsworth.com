import React from 'react'
import {
  RAD, exactGaussianCurvature, exactPrincipalCurvature, saddleState,
} from '../../../../lib/lab/spatial/models/gauss-bonnet-saddle'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const V_SPAN = 1.4

const minus = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

const signed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return (0).toFixed(digits)
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(digits)}`
}

const sci = (value: number) => {
  if (value <= 1e-12) return '≤1e−12'
  const exp = Math.floor(Math.log10(value))
  const mant = value / 10 ** exp
  return `${mant.toFixed(1)}e${exp < 0 ? `−${Math.abs(exp)}` : exp}`
}

/**
 * Linked plate for the catenoid-to-helicoid Bonnet bending family.
 * Top panel: exact principal curvatures ±sech²(v) and Gaussian curvature K = −sech⁴(v) across v,
 * with the active patch extent |v| ≤ vMax and probe position marked.
 * Bottom panel: relative arc-length error of the active geodesic across α ∈ [0°, 90°] for 32-chord
 * and 256-chord polygons versus direct 3D speed quadrature.
 */
export function GaussBonnetSaddleDiagram({ params, fraction }: PlateProps) {
  const state = saddleState(
    { alpha: params.alpha, vMax: params.vMax, geodesicAngle: params.geodesicAngle },
    fraction,
  )
  const vProbe = state.probeNode.v
  const kProbe = state.probe.gaussianCurvature
  const kpProbe = state.probe.kappaPlus
  const turnDeg = state.probe.principalTurn * RAD
  const activeErr = state.activeConservation

  // Top panel: v ∈ [−1.4, +1.4], curvature ∈ [−1, +1].
  const vx = (v: number) => 44 + 258 * (v + V_SPAN) / (2 * V_SPAN)
  const vy = (val: number) => 94 - 40 * val

  const sampleCurve = (from: number, to: number, fn: (v: number) => number, steps: number): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const v = from + (to - from) * (i / steps)
      return [vx(v), vy(fn(v))]
    })

  const fullPlus = sampleCurve(-V_SPAN, V_SPAN, exactPrincipalCurvature, 84)
  const fullMinus = sampleCurve(-V_SPAN, V_SPAN, v => -exactPrincipalCurvature(v), 84)
  const fullK = sampleCurve(-V_SPAN, V_SPAN, exactGaussianCurvature, 84)
  const activePlus = sampleCurve(-state.vMax, state.vMax, exactPrincipalCurvature, 64)
  const activeMinus = sampleCurve(-state.vMax, state.vMax, v => -exactPrincipalCurvature(v), 64)
  const activeK = sampleCurve(-state.vMax, state.vMax, exactGaussianCurvature, 64)

  // Bottom panel: α ∈ [0°, 90°], log10 relative arc-length error from 1e−2 down to ≤1e−12.
  const ax = (alphaDeg: number) => 58 + 244 * (alphaDeg / 90)
  const ey = (error: number) => {
    const safe = Math.max(error, 1e-12)
    const decades = Math.min(10, Math.max(0, -Math.log10(safe) - 2))
    return 174 + 48 * (decades / 10)
  }

  const chord32Pts: [number, number][] = state.sweep.samples.map(s => [ax(s.alphaDeg), ey(s.chord32Error)])
  const chord256Pts: [number, number][] = state.sweep.samples.map(s => [ax(s.alphaDeg), ey(s.chord256Error)])
  const integralPts: [number, number][] = state.sweep.samples.map(s => [ax(s.alphaDeg), ey(s.integralError)])

  const title = `At Bonnet angle ${state.alphaDeg.toFixed(0)}° (principal axes turned ${turnDeg.toFixed(1)}°) and probe v = ${minus(vProbe, 2)}, Gaussian curvature is K = ${minus(kProbe, 4)} and principal curvatures are ±${kpProbe.toFixed(4)} with mean curvature 0.0000. The ${state.geodesicAngleDeg.toFixed(0)}° geodesic keeps arc length L = ${state.geodesic.length.toFixed(4)} across 0° to 90° with 3D integral error ${sci(state.sweep.maxIntegralError)} and 32-chord error ${sci(activeErr.chord32Error)}.`

  return <Plate title={title} heading="Curvature never moves">
    <text x="15" y="43" fontSize="11.5">Curvatures vs v · patch |v| ≤ {state.vMax.toFixed(1)}</text>

    {/* Top panel frame, active patch band, axes and ticks */}
    <rect x={vx(-state.vMax)} y={vy(1)} width={vx(state.vMax) - vx(-state.vMax)} height={vy(-1) - vy(1)} fill={PLATE.guide} fillOpacity="0.14" />
    <rect x={vx(-V_SPAN)} y={vy(1)} width={vx(V_SPAN) - vx(-V_SPAN)} height={vy(-1) - vy(1)} fill="none" stroke={PLATE.guide} />
    <path d={`M${vx(-V_SPAN)} ${vy(0)}H${vx(V_SPAN)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <path d={`M${vx(0)} ${vy(1)}V${vy(-1)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[-state.vMax, state.vMax].map(edge => (
      <path key={edge} d={`M${vx(edge).toFixed(2)} ${vy(1)}V${vy(-1)}`} stroke={PLATE.muted} strokeOpacity="0.45" strokeDasharray="3 2" />
    ))}
    {[1, 0, -1].map(val => (
      <text key={val} x={vx(-V_SPAN) - 5} y={vy(val) + 4} textAnchor="end" fontSize="10.5">{val === 0 ? '0' : signed(val, 0)}</text>
    ))}
    {[-1, 0, 1].map(v => (
      <text key={v} x={vx(v).toFixed(2)} y="147" textAnchor="middle" fontSize="10.5">{v === 0 ? '0' : signed(v, 0)}</text>
    ))}
    <text x={vx(V_SPAN)} y="147" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>v</text>

    {/* Faint full curves outside patch + bold curves inside active patch */}
    <polyline points={plotPoints(fullPlus)} fill="none" stroke={PLATE.copper} strokeOpacity="0.28" strokeWidth="1.2" />
    <polyline points={plotPoints(fullMinus)} fill="none" stroke={PLATE.rose} strokeOpacity="0.28" strokeWidth="1.2" />
    <polyline points={plotPoints(fullK)} fill="none" stroke={PLATE.blue} strokeOpacity="0.28" strokeWidth="1.4" />
    <polyline points={plotPoints(activePlus)} fill="none" stroke={PLATE.copper} strokeWidth="1.6" />
    <polyline points={plotPoints(activeMinus)} fill="none" stroke={PLATE.rose} strokeWidth="1.6" />
    <polyline points={plotPoints(activeK)} fill="none" stroke={PLATE.blue} strokeWidth="2" />

    {/* Direct curve labels placed in guaranteed clear corners matching each curve's half-plane */}
    <text x="50" y="65" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>+sech²v</text>
    <text x="50" y="130" fontSize="10.5" fontWeight="600" fill={PLATE.rose}>−sech²v</text>
    <text x="298" y="130" textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.blue}>K = −sech⁴v</text>

    {/* Live probe marker along v */}
    <path d={`M${vx(vProbe).toFixed(2)} ${vy(1)}V${vy(-1)}`} stroke={PLATE.ink} strokeOpacity="0.55" strokeWidth="1" />
    <circle cx={vx(vProbe).toFixed(2)} cy={vy(kpProbe).toFixed(2)} r="3.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={vx(vProbe).toFixed(2)} cy={vy(-kpProbe).toFixed(2)} r="3.4" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={vx(vProbe).toFixed(2)} cy={vy(kProbe).toFixed(2)} r="3.6" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Bottom panel: geodesic arc-length conservation across α = 0° to 90° */}
    <text x="15" y="164" fontSize="11.5">Geodesic arc-length error across α (0° to 90°)</text>
    {[2, 7, 12].map(decade => (
      <g key={decade}>
        <path d={`M${ax(0)} ${ey(10 ** -decade).toFixed(2)}H${ax(90)}`} stroke={PLATE.guide} />
        <text x={ax(0) - 5} y={(ey(10 ** -decade) + 4).toFixed(2)} textAnchor="end" fontSize="10.5">
          {decade === 12 ? '≤1e−12' : `1e−${decade}`}
        </text>
      </g>
    ))}
    <rect x={ax(0)} y={ey(1e-2)} width={ax(90) - ax(0)} height={ey(1e-12) - ey(1e-2)} fill="none" stroke={PLATE.guide} />
    {[0, 30, 60, 90].map(deg => (
      <text key={deg} x={ax(deg).toFixed(2)} y="237" textAnchor="middle" fontSize="10.5">{deg}°</text>
    ))}

    <polyline points={plotPoints(chord32Pts)} fill="none" stroke={PLATE.copper} strokeWidth="1.5" />
    <polyline points={plotPoints(chord256Pts)} fill="none" stroke={PLATE.violet} strokeWidth="1.35" strokeDasharray="3 2" />
    <polyline points={plotPoints(integralPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />

    {/* Live Bonnet angle marker */}
    <path d={`M${ax(state.alphaDeg).toFixed(2)} ${ey(1e-2)}V${ey(1e-12)}`} stroke={PLATE.ink} strokeOpacity="0.6" strokeWidth="1" />
    <circle cx={ax(state.alphaDeg).toFixed(2)} cy={ey(activeErr.chord32Error).toFixed(2)} r="3.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={ax(state.alphaDeg).toFixed(2)} cy={ey(activeErr.chord256Error).toFixed(2)} r="2.8" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={ax(state.alphaDeg).toFixed(2)} cy={ey(activeErr.integralError).toFixed(2)} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Footer quantitative readout strip */}
    <text x="15" y="253" fontSize="11" fontWeight="600" fill={PLATE.blue}>
      v {minus(vProbe, 2)} · K {minus(kProbe, 3)} · κ ±{kpProbe.toFixed(3)}
    </text>
    <text x="305" y="253" textAnchor="end" fontSize="11">
      α {state.alphaDeg.toFixed(0)}° · turn {turnDeg.toFixed(1)}°
    </text>
    <text x="15" y="270" fontSize="10.8" fontWeight="600" fill={PLATE.teal}>
      L {state.geodesic.length.toFixed(3)} · int {sci(activeErr.integralError)}
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.8" fill={PLATE.copper}>
      32ch {sci(activeErr.chord32Error)} · <tspan fill={PLATE.violet}>256ch {sci(activeErr.chord256Error)}</tspan>
    </text>
  </Plate>
}
