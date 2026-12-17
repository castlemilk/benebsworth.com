import React from 'react'
import {
  GOLDEN_ANGLE_DEG,
  capitulumState,
  uniformityLandscape,
} from '../../../../lib/lab/spatial/models/phyllotaxis-golden-angle'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const X0 = 48
const X1 = 304
const Y0 = 51
const Y1 = 124

const EY0 = 168
const EY1 = 219

const ALPHA_MIN = 135
const ALPHA_SPAN = 5

const ux = (alphaDeg: number) => X0 + ((X1 - X0) * Math.min(ALPHA_SPAN, Math.max(0, alphaDeg - ALPHA_MIN))) / ALPHA_SPAN
const uy = (uniformity: number) => Y1 - (Y1 - Y0) * Math.min(1, Math.max(0, uniformity))

const ex = (index: number) => 72 + 53 * index
const ey = (error: number) => {
  const negLog = Math.min(5, Math.max(1, -Math.log10(Math.max(error, 1e-5))))
  return EY0 + ((EY1 - EY0) * (negLog - 1)) / 4
}

const ANGLE_8_21 = (360 * 8) / 21
const ANGLE_5_13 = (360 * 5) / 13

/**
 * Two-panel phyllotaxis plate:
 * Top: exact packing uniformity d_min / d_hex against divergence angle alpha in [135, 140] deg,
 * highlighting the sharp peak at the golden angle 137.508 deg and rational spoke troughs.
 * Bottom: rational approximation error |alpha/360 - p/q| on a log scale for Fibonacci denominators
 * q in {5, 8, 13, 21, 34}, contrasted against the golden-angle Hurwitz staircase.
 */
export function PhyllotaxisGoldenAngleDiagram({ params, fraction }: PlateProps) {
  const alpha = params.alpha ?? 137.5
  const dome = params.dome ?? 0.55
  const state = capitulumState({ alpha, dome }, fraction)
  const landscape = uniformityLandscape(dome)

  const domeCurve: [number, number][] = landscape.map(pt => [ux(pt.alphaDeg), uy(pt.uniformity)])
  const flatCurve: [number, number][] = landscape.map(pt => [ux(pt.alphaDeg), uy(pt.flatUniformity)])

  const goldenPts: [number, number][] = state.fibonacciErrors.map((entry, i) => [ex(i), ey(entry.goldenError)])
  const activePts: [number, number][] = state.fibonacciErrors.map((entry, i) => [ex(i), ey(entry.error)])

  const xGolden = ux(GOLDEN_ANGLE_DEG)
  const xActive = ux(alpha)
  const yActive = uy(state.uniformity)
  const x821 = ux(ANGLE_8_21)
  const x513 = ux(ANGLE_5_13)

  const pairDesc = state.parastichy.isRadialSpoke
    ? `${state.parastichy.cwStride} radial spokes`
    : `(${state.parastichy.cwStride} clockwise, ${state.parastichy.ccwStride} anticlockwise) parastichies`
  const title = `At divergence angle ${alpha.toFixed(2)}° and dome curvature ${dome.toFixed(2)} across ${state.visibleCount} florets, packing uniformity is ${state.uniformity.toFixed(4)} (${(state.packingEfficiency * 100).toFixed(1)}% hard-disc area, min NN ${state.minNNInC.toFixed(3)} c versus ideal hex ${state.dHexInC.toFixed(3)} c) with ${pairDesc}. Closest small rational is ${state.bestRational.p}/${state.bestRational.q} (error ${state.bestRational.error.toExponential(2)}).`

  const regimeText = state.parastichy.isFibonacciPair
    ? 'Fibonacci pair'
    : state.parastichy.isRadialSpoke
      ? 'spoke collapse'
      : 'off-golden'
  const regimeColor = state.parastichy.isFibonacciPair
    ? PLATE.olive
    : state.parastichy.isRadialSpoke
      ? PLATE.rose
      : PLATE.copper

  return <Plate title={title} heading="Why 137.508° avoids spokes">
    <text x="15" y="42" fontSize="11.5">Packing uniformity (min NN ÷ hex) · α in [135°, 140°]</text>

    {/* Top panel frame and horizontal reference guides */}
    <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="none" stroke={PLATE.guide} />
    {[0, 0.5, 1].map(val => <g key={val}>
      <path d={`M${X0} ${uy(val).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeOpacity={val === 0 ? '0.8' : '0.5'} strokeDasharray={val === 0.5 ? '2 3' : undefined} />
      <text x={X0 - 5} y={uy(val) + (val === 0 ? 1.5 : 3.5)} textAnchor="end" fontSize="10.5">{val === 0 ? '0' : val.toFixed(1)}</text>
    </g>)}

    {/* Golden angle peak and rational spoke trough markers */}
    <path d={`M${xGolden.toFixed(2)} ${Y0}V${Y1}`} stroke={PLATE.olive} strokeDasharray="3 2.5" strokeOpacity="0.85" />
    <text x={xGolden + 4} y={Y0 + 11} fontSize="10.5" fill={PLATE.olive} fontWeight="600">137.51°</text>
    <path d={`M${x821.toFixed(2)} ${uy(0.56).toFixed(2)}V${Y1}`} stroke={PLATE.rose} strokeDasharray="2 2" strokeOpacity="0.65" />
    <text x={x821} y={Y1 - 4} textAnchor="middle" fontSize="10.5" fill={PLATE.rose}>8/21</text>
    <path d={`M${x513.toFixed(2)} ${uy(0.35).toFixed(2)}V${Y1}`} stroke={PLATE.rose} strokeDasharray="2 2" strokeOpacity="0.65" />
    <text x={x513} y={Y1 - 4} textAnchor="middle" fontSize="10.5" fill={PLATE.rose}>5/13</text>

    {/* Flat-disc reference (when domed) and active dome uniformity curve */}
    {dome > 0.05 && <polyline points={plotPoints(flatCurve)} fill="none" stroke={PLATE.muted} strokeWidth="1.1" strokeDasharray="3 2" strokeOpacity="0.5" />}
    <polyline points={plotPoints(domeCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />

    {/* Active divergence angle indicator and point */}
    <path d={`M${xActive.toFixed(2)} ${Y0}V${Y1}`} stroke={PLATE.ink} strokeOpacity="0.22" />
    <circle cx={xActive} cy={yActive} r="4.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.4" />

    {/* Top panel X ticks */}
    {[135, 136, 137, 138, 139, 140].map(deg => (
      <text key={deg} x={deg === 140 ? X1 + 2 : ux(deg)} y={Y1 + 13} textAnchor={deg === 140 ? 'end' : 'middle'} fontSize="10.5">{deg}°</text>
    ))}

    {/* Bottom panel: continued-fraction rational error |alpha/360 - p/q| */}
    <text x="15" y="156" fontSize="11.5">Convergent error |α/360° − p/q|</text>
    <text x="304" y="156" textAnchor="end" fontSize="10.5" fill={PLATE.olive}>dashed: golden</text>
    {[1, 3, 5].map(decade => <g key={decade}>
      <path d={`M${X0} ${ey(10 ** -decade).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeOpacity="0.65" />
      <text x={X0 - 4} y={ey(10 ** -decade) + 3.5} textAnchor="end" fontSize="10.5">
        {decade === 5 ? '≤1e−5' : `1e−${decade}`}
      </text>
    </g>)}

    {/* Golden-angle Hurwitz staircase vs active divergence angle error */}
    <polyline points={plotPoints(goldenPts)} fill="none" stroke={PLATE.olive} strokeWidth="1.3" strokeDasharray="3 2.5" />
    {goldenPts.map(([gx, gy], i) => (
      <circle key={`g-${i}`} cx={gx} cy={gy} r="2.3" fill={PLATE.olive} />
    ))}
    <polyline points={plotPoints(activePts)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />
    {state.fibonacciErrors.map((entry, i) => <g key={entry.q}>
      <circle cx={activePts[i][0]} cy={activePts[i][1]} r="3.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
      <text x={ex(i)} y="233" textAnchor="middle" fontSize="10.5">{entry.p}/{entry.q}</text>
    </g>)}

    {/* Quantitative footer */}
    <text x="15" y="250" fontSize="11.5" fill={PLATE.teal} fontWeight="600">
      U = {state.uniformity.toFixed(3)} · {(state.packingEfficiency * 100).toFixed(1)}% area
    </text>
    <text x="305" y="250" textAnchor="end" fontSize="11.5" fill={PLATE.copper} fontWeight="600">
      {state.parastichy.isRadialSpoke
        ? `${state.parastichy.cwStride} radial spokes`
        : `${state.parastichy.cwStride} CW · ${state.parastichy.ccwStride} CCW`}
    </text>
    <text x="15" y="268" fontSize="10.5" fill={PLATE.muted}>
      α {alpha.toFixed(2)}° · N {state.visibleCount} · h₀ {dome.toFixed(2)}
    </text>
    <text x="305" y="268" textAnchor="end" fontSize="10.5" fill={regimeColor} fontWeight="600">
      {regimeText}
    </text>
  </Plate>
}
