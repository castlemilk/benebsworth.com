import React from 'react'
import {
  DEG,
  aberrationState,
  apparentAngle,
  dopplerFromRest,
} from '../../../../lib/lab/spatial/models/relativistic-aberration'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/**
 * Reference speeds for the θ′(θ) family in the upper panel, and the rest angle that carries each label.
 * A label sits above-left of its curve, except β = 0.99, which sits below-right of the knee: its flat
 * stretch is where the "Star from astern" preset puts the highlighted source.
 */
const FAMILY = [
  { speed: 0, labelDeg: 66, below: false },
  { speed: 0.5, labelDeg: 132, below: false },
  { speed: 0.9, labelDeg: 150, below: false },
  { speed: 0.99, labelDeg: 160, below: true },
] as const
/** Rest-frame angles of the spokes in the lower panel, matching the scene's grid circles. */
const SPOKES_DEG = [15, 30, 45, 60, 75, 105, 120, 135, 150, 165] as const

/**
 * Linked ink-on-paper plate for relativistic aberration.
 * - Upper panel: apparent angle θ′ against rest-frame angle θ for β = 0, 0.5, 0.9, 0.99 and the
 *   live speed, with the rest-frame 90° line landing at arccos β.
 * - Lower panel: the Doppler factor as a polar plot about the observer. A unit circle of arriving
 *   photons, stretched by γ along the motion and seen from a focus γβ behind its centre, is an
 *   ellipse with semi-axes γ and 1. A spoke points along the apparent direction θ′ and its length
 *   is D; the rest-frame angle θ is the eccentric anomaly of the same point.
 */
export function RelativisticAberrationDiagram({ params, fraction }: PlateProps) {
  const state = aberrationState({ beta: params.beta, source: params.source }, fraction)
  const { beta, gamma } = state
  const sourceDeg = params.source
  const sourceApparentDeg = state.sourceApparent / DEG
  const coneDeg = state.coneHalfAngle / DEG

  // Upper panel: θ on x, θ′ on y, both 0° to 180°.
  const xLeft = 44, xRight = 304, topY0 = 50, topY1 = 128
  const tx = (deg: number) => xLeft + ((xRight - xLeft) * deg) / 180
  const ty = (deg: number) => topY1 - ((topY1 - topY0) * deg) / 180
  const curve = (speed: number): [number, number][] =>
    Array.from({ length: 91 }, (_, i) => [tx(2 * i), ty(apparentAngle(2 * i * DEG, speed) / DEG)])

  // Lower panel: polar Doppler plot. `unit` pixels per unit of D, ellipse centred on the panel.
  const midY = 197
  const unit = Math.min(34, 131 / gamma)
  const centreX = 160
  const focusX = centreX - unit * gamma * beta
  // Point of the ellipse reached from rest-frame angle θ: (γ (cos θ + β), sin θ) about the focus.
  const ellipsePoint = (theta: number, side = 1): [number, number] =>
    [focusX + unit * gamma * (Math.cos(theta) + beta), midY - side * unit * Math.sin(theta)]
  const arc = (from: number, to: number, side: number): [number, number][] =>
    Array.from({ length: 49 }, (_, i) => ellipsePoint(from + ((to - from) * i) / 48, side))
  const unitCircle: [number, number][] = Array.from({ length: 73 }, (_, i) =>
    [focusX + unit * Math.cos((2 * Math.PI * i) / 72), midY - unit * Math.sin((2 * Math.PI * i) / 72)])
  const noShiftRest = state.noShiftRest
  // At rest nothing is shifted, so the curve carries no blue or red.
  const blueInk = beta === 0 ? PLATE.ink : PLATE.blue
  const roseInk = beta === 0 ? PLATE.ink : PLATE.rose
  const sourcePoint = ellipsePoint(state.sourceRest)
  const conePoint = ellipsePoint(Math.PI / 2)

  const dopplerNote = beta === 0
    ? 'The Doppler factor is 1 in every direction.'
    : `The Doppler factor runs from ${state.dopplerAhead.toFixed(3)} dead ahead to ${state.dopplerAstern.toFixed(3)} astern and equals 1 at θ′ = ${(state.noShiftApparent / DEG).toFixed(2)}°.`
  const title = `At β = ${beta.toFixed(3)} (γ = ${gamma.toFixed(3)}, rapidity ${state.rapidity.toFixed(3)}) the forward hemisphere of the rest frame fills a cone of half-angle ${coneDeg.toFixed(2)}°, ${(100 * state.coneSkyFraction).toFixed(2)}% of the sky. ${dopplerNote} The highlighted source at rest-frame angle ${sourceDeg.toFixed(0)}° appears at θ′ = ${sourceApparentDeg.toFixed(2)}° with D = ${state.sourceDoppler.toFixed(3)}.`

  return (
    <Plate title={title} heading={`Half the stars inside ${coneDeg.toFixed(2)}°`}>
      {/* Upper panel: the aberration law */}
      <text x="15" y="43" fontSize="11.5">Apparent angle θ′ against rest angle θ</text>
      <text x="305" y="43" textAnchor="end" fontSize="11" fill={PLATE.muted}>β = {beta.toFixed(3)}</text>
      <rect x={xLeft} y={topY0} width={xRight - xLeft} height={topY1 - topY0} fill="none" stroke={PLATE.guide} />
      {[0, 90, 180].map(deg => (
        <g key={deg}>
          <text x={xLeft - 5} y={ty(deg) + 3.5} textAnchor="end" fontSize="10.5">{deg}°</text>
          <text x={tx(deg)} y={topY1 + 11.5} textAnchor={deg === 0 ? 'start' : deg === 180 ? 'end' : 'middle'} fontSize="10.5"
            fill={deg === 90 ? PLATE.violet : PLATE.ink} fontWeight={deg === 90 ? '600' : undefined}>{deg}°</text>
        </g>
      ))}
      <path d={`M${xLeft} ${ty(90).toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeOpacity="0.55" />
      {FAMILY.map(({ speed }) => (
        <polyline key={speed} points={plotPoints(curve(speed))} fill="none" stroke={PLATE.guide} strokeWidth="1.1" />
      ))}
      {/* Rest-frame 90° line and the cone half-angle it lands on, then the highlighted source's guide */}
      <path d={`M${tx(90).toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.violet} strokeDasharray="2 3" />
      <path d={`M${xLeft} ${ty(coneDeg).toFixed(2)}H${tx(90).toFixed(2)}`} stroke={PLATE.violet} strokeDasharray="2 3" />
      <path d={`M${tx(sourceDeg).toFixed(2)} ${topY1}V${ty(sourceApparentDeg).toFixed(2)}H${xLeft}`} fill="none" stroke={PLATE.copper} strokeOpacity="0.45" strokeDasharray="1.5 2.5" />
      {/* Curve labels sit above-left of their own curve, on a paper halo so no guide strikes through them */}
      {FAMILY.map(({ speed, labelDeg, below }) => {
        const y = ty(apparentAngle(labelDeg * DEG, speed) / DEG)
        return <text key={speed} x={tx(labelDeg) + (below ? 6 : -7)} y={y + (below ? 9 : 1)} textAnchor={below ? 'start' : 'end'} fontSize="9.5" fill={PLATE.muted}
          stroke={PLATE.paper} strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">{speed === 0 ? 'β = 0' : speed}</text>
      })}
      <polyline points={plotPoints(curve(beta))} fill="none" stroke={PLATE.ink} strokeWidth="1.8" />
      <circle cx={tx(90)} cy={ty(coneDeg)} r="3" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.4" />
      <circle cx={tx(sourceDeg)} cy={ty(sourceApparentDeg)} r="4.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      <text x={xLeft + 5} y={topY0 + 12} fontSize="10.5" fill={PLATE.violet}>arccos β = {coneDeg.toFixed(2)}°</text>

      {/* Lower panel: the Doppler ellipse about the observer */}
      <text x="15" y="152" fontSize="11.5">Polar plot of D toward θ′ (dashed circle: D = 1)</text>
      <path d={`M15 ${midY}H305`} stroke={PLATE.guide} strokeOpacity="0.7" />
      <polyline points={plotPoints(unitCircle)} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="2 2.5" />
      {SPOKES_DEG.map(deg => {
        const [x, y] = ellipsePoint(deg * DEG)
        return <path key={deg} d={`M${focusX.toFixed(2)} ${midY}L${x.toFixed(2)} ${y.toFixed(2)}`} stroke={PLATE.guide} strokeWidth="0.9" />
      })}
      {[1, -1].map(side => (
        <g key={side}>
          <polyline points={plotPoints(arc(0, noShiftRest, side))} fill="none" stroke={blueInk} strokeWidth="1.9" />
          <polyline points={plotPoints(arc(noShiftRest, Math.PI, side))} fill="none" stroke={roseInk} strokeWidth="1.9" />
        </g>
      ))}
      {SPOKES_DEG.map(deg => {
        const [x, y] = ellipsePoint(deg * DEG)
        return <circle key={deg} cx={x} cy={y} r="1.7" fill={dopplerFromRest(deg * DEG, beta) >= 1 ? blueInk : roseInk} />
      })}
      <path d={`M${focusX.toFixed(2)} ${midY}L${conePoint[0].toFixed(2)} ${conePoint[1].toFixed(2)}`} stroke={PLATE.violet} strokeWidth="1.3" strokeDasharray="2 3" />
      <circle cx={conePoint[0]} cy={conePoint[1]} r="3" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.4" />
      <path d={`M${focusX.toFixed(2)} ${midY}L${sourcePoint[0].toFixed(2)} ${sourcePoint[1].toFixed(2)}`} stroke={PLATE.copper} strokeWidth="1.6" />
      <circle cx={sourcePoint[0]} cy={sourcePoint[1]} r="4.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      <circle cx={focusX} cy={midY} r="2.6" fill={PLATE.ink} />
      <text x="305" y={midY + 36} textAnchor="end" fontSize="10" fill={PLATE.muted}>ahead →</text>

      {/* Footer */}
      <text x="15" y="256" fontSize="11" fill={PLATE.copper} fontWeight="600">
        θ = {sourceDeg.toFixed(0)}° → θ′ = {sourceApparentDeg.toFixed(2)}° · D = {state.sourceDoppler.toFixed(3)}
      </text>
      <text x="15" y="271" fontSize="11" fill={blueInk}>
        {`ahead ${state.dopplerAhead.toFixed(3)}`}
        <tspan fill={PLATE.muted} dx="4">·</tspan>
        <tspan fill={roseInk} dx="4">{`astern ${state.dopplerAstern.toFixed(3)}`}</tspan>
      </text>
      <text x="305" y="271" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        semi-axes γ = {gamma.toFixed(3)} and 1
      </text>
    </Plate>
  )
}
