import React from 'react'
import {
  BOAT_KJ_RANGE,
  DEG,
  HALF_CHAIR_COLATITUDE,
  HALF_CHAIR_KJ,
  TWIST_BOAT_KJ,
  chairEscapeRate,
  flipGuideCurve,
  puckerState,
} from '../../../../lib/lab/spatial/models/cyclohexane-pucker-sphere'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const degrees = (value: number) => `${Number(value.toFixed(1))}°`

/** 3.1 × 10⁵ from 308130: mantissa and exponent for a plain-text power of ten. */
const scientific = (value: number) => {
  const exponent = Math.floor(Math.log10(value))
  const superscript = String(exponent).replace(/[0-9-]/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)] ?? '⁻')
  return `${(value / Math.pow(10, exponent)).toFixed(1)} × 10${superscript}`
}

/**
 * Linked plate. Top: literature energies along a ring flip through a twist-boat, against the
 * colatitude θ, with the shape on stage marked on the axis. Bottom: the six heights z_j of that
 * shape, which the 3D ring shows only qualitatively.
 */
export function CyclohexanePuckerSphereDiagram({ params, fraction }: PlateProps) {
  const state = puckerState({ theta: params.theta, phi: params.phi, Q: params.Q }, fraction)
  const pass = HALF_CHAIR_COLATITUDE / DEG
  const rate = chairEscapeRate(298.15)

  // Energy panel: θ from 0° to 180° across, 0 to 50 kJ/mol up.
  const ex = (thetaDeg: number) => 44 + (thetaDeg / 180) * 256
  const ey = (kj: number) => 136 - kj * 1.4
  const guide: [number, number][] = Array.from({ length: 91 }, (_, i) => [ex(2 * i), ey(flipGuideCurve(2 * i))])
  const minima: [number, number][] = [[0, 0], [90, TWIST_BOAT_KJ], [180, 0]]
  const saddles: [number, number][] = [[pass, HALF_CHAIR_KJ], [180 - pass, HALF_CHAIR_KJ]]
  const cursor = ex(state.thetaDeg)
  const ticks: { thetaDeg: number; angle: string; name: string; anchor: 'start' | 'middle' | 'end' }[] = [
    { thetaDeg: 0, angle: '0°', name: 'chair', anchor: 'middle' },
    { thetaDeg: pass, angle: `${pass.toFixed(1)}°`, name: 'half-chair', anchor: 'middle' },
    { thetaDeg: 90, angle: '90°', name: 'twist-boat', anchor: 'middle' },
    { thetaDeg: 180 - pass, angle: `${(180 - pass).toFixed(1)}°`, name: 'half-chair', anchor: 'middle' },
    { thetaDeg: 180, angle: '180°', name: 'inverted', anchor: 'end' },
  ]

  // Height panel: one bar per carbon, 36 px per ångström about the mean plane.
  const zeroY = 226
  const scale = 36
  const bx = (j: number) => 58 + 44 * j
  const chairHeight = state.Q / Math.sqrt(6)

  const landmark = state.nearest.landmark
  const where = state.onLandmark ? landmark.name : `${state.nearest.distanceDeg.toFixed(1)}° from the ${landmark.kind}`
  const heights = state.z.map(value => signed(value, 3)).join(', ')
  const title = `At θ = ${degrees(state.thetaDeg)}, φ = ${degrees(state.phiDeg)} and Q = ${state.Q.toFixed(3)} Å the ring is ${state.onLandmark ? `the ${landmark.name}` : `${state.nearest.distanceDeg.toFixed(1)}° of arc from the ${landmark.name}`}, with heights z₁ to z₆ of ${heights} Å above the mean plane. Literature energies along a flip through a twist-boat: chair 0, half-chair ${HALF_CHAIR_KJ.toFixed(1)} kJ/mol at θ = ${pass.toFixed(1)}°, twist-boat ${TWIST_BOAT_KJ.toFixed(1)} kJ/mol at θ = 90°, boats ${BOAT_KJ_RANGE[0].toFixed(0)} to ${BOAT_KJ_RANGE[1].toFixed(0)} kJ/mol on the equator. The Eyring rate out of the chair at 298 K is ${scientific(rate)} per second. The curve between the marked values is a guide, not a calculation.`

  return <Plate title={title} heading="Flip path and ring heights">
    <text x="15" y="42" fontSize="11" fill={PLATE.rose} fontWeight="600">{where}</text>
    <text x="305" y="42" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>Q {state.Q.toFixed(3)} Å</text>

    {/* Energy panel */}
    <text x="15" y="57" fontSize="10.5" fill={PLATE.ink}>Literature energy, kJ/mol</text>
    <text x="305" y="57" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>Eyring {scientific(rate)} s⁻¹ at 298 K</text>
    <path d={`M44 ${ey(0)}H300`} stroke={PLATE.guide} />
    <path d={`M44 ${ey(0)}V${ey(50)}`} stroke={PLATE.guide} />
    {[TWIST_BOAT_KJ, HALF_CHAIR_KJ].map(level => <g key={level}>
      <path d={`M44 ${ey(level).toFixed(2)}H300`} stroke={PLATE.guide} strokeDasharray="2 3" strokeOpacity="0.7" />
      <text x="40" y={(ey(level) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>{level.toFixed(1)}</text>
    </g>)}
    <text x="40" y={ey(0) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>0</text>
    <polyline points={plotPoints(guide)} fill="none" stroke={PLATE.ink} strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="4 2.5" />

    {/* The shape on stage, marked on the θ axis only: the model assigns it no energy. */}
    <path d={`M${cursor.toFixed(2)} ${ey(50)}V${ey(0)}`} stroke={PLATE.rose} strokeWidth="1.4" />
    <path d={`M${cursor.toFixed(2)} ${ey(0) + 0.5}l-3.6 4.6h7.2z`} fill={PLATE.rose} />

    {/* Boats: a textbook range on the equator, off this meridian. */}
    <path d={`M${ex(90)} ${ey(BOAT_KJ_RANGE[0]).toFixed(2)}V${ey(BOAT_KJ_RANGE[1]).toFixed(2)}`} stroke={PLATE.violet} strokeWidth="4.5" />
    {saddles.map(([thetaDeg, kj]) => {
      const x = ex(thetaDeg)
      const y = ey(kj)
      return <path key={thetaDeg} d={`M${x.toFixed(2)} ${(y - 4.6).toFixed(2)}l4.6 4.6l-4.6 4.6l-4.6 -4.6z`} fill={PLATE.violet} />
    })}
    {minima.map(([thetaDeg, kj]) => <circle key={thetaDeg} cx={ex(thetaDeg)} cy={ey(kj).toFixed(2)} r="3.6" fill={PLATE.blue} />)}
    {ticks.map((tick, i) => {
      const x = tick.anchor === 'end' ? 305 : ex(tick.thetaDeg)
      return <g key={i}>
        <text x={tick.anchor === 'end' ? 305 : x.toFixed(2)} y="152" textAnchor={tick.anchor} fontSize="10.5" fill={PLATE.muted}>{tick.angle}</text>
        <text x={tick.anchor === 'end' ? 305 : x.toFixed(2)} y="164" textAnchor={tick.anchor} fontSize="10.5" fill={PLATE.ink}>{tick.name}</text>
      </g>
    })}

    {/* Key */}
    <circle cx="19" cy="174.5" r="3.4" fill={PLATE.blue} />
    <text x="26" y="178" fontSize="10.5" fill={PLATE.ink}>minimum</text>
    <path d="M80 170l4.4 4.4l-4.4 4.4l-4.4 -4.4z" fill={PLATE.violet} />
    <text x="88" y="178" fontSize="10.5" fill={PLATE.ink}>transition state</text>
    <path d="M172 170V179" stroke={PLATE.violet} strokeWidth="4.5" />
    <text x="178" y="178" fontSize="10.5" fill={PLATE.ink}>boats {BOAT_KJ_RANGE[0].toFixed(0)}–{BOAT_KJ_RANGE[1].toFixed(0)}</text>
    <path d="M247 174.5H263" stroke={PLATE.ink} strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="4 2.5" />
    <text x="305" y="178" textAnchor="end" fontSize="10.5" fill={PLATE.ink}>guide</text>

    {/* Height panel */}
    <path d="M15 185H305" stroke={PLATE.guide} strokeWidth="0.9" />
    <text x="15" y="198" fontSize="10.5" fill={PLATE.ink}>
      Heights above the mean plane at θ {degrees(state.thetaDeg)}, φ {degrees(state.phiDeg)}
    </text>
    <path d={`M44 ${zeroY}H300`} stroke={PLATE.ink} strokeOpacity="0.55" />
    {[1, -1].map(sign => <path key={sign} d={`M44 ${(zeroY - sign * chairHeight * scale).toFixed(2)}H300`} stroke={PLATE.blue} strokeDasharray="2 3" strokeOpacity="0.8" />)}
    <text x="40" y={(zeroY - chairHeight * scale + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.blue}>chair</text>
    {state.z.map((value, j) => {
      const top = zeroY - value * scale
      const y = Math.min(top, zeroY)
      const height = Math.max(0.6, Math.abs(value * scale))
      return <g key={j}>
        <rect x={bx(j) - 10} y={y.toFixed(2)} width="20" height={height.toFixed(2)} fill={PLATE.rose} fillOpacity={j === 0 ? 1 : 0.62} />
        <text x={bx(j)} y="262" textAnchor="middle" fontSize="10.5" fill={PLATE.ink}>{signed(value, 3)}</text>
        <text x={bx(j)} y="274" textAnchor="middle" fontSize="10.5" fill={j === 0 ? PLATE.rose : PLATE.muted} fontWeight={j === 0 ? '700' : '400'}>C{j + 1}</text>
      </g>
    })}
    <text x="305" y="274" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>Å</text>
  </Plate>
}
