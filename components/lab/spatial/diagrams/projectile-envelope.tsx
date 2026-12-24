import React from 'react'
import {
  envelopeHeight, fixed, projectileState,
} from '../../../../lib/lab/spatial/models/projectile-envelope'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: side-view trajectory + Torricelli safety parabola. */
const SIDE = { left: 32, right: 304, top: 48, bottom: 148 }
/** Bottom panel: range R(θ) against launch angle θ from 5° to 85°. */
const CURVE = { left: 40, right: 304, top: 174, bottom: 226 }

/**
 * Linked plate for the Projectile safety parabola Lab.
 * Top panel: side-view profile showing the launch height h, active trajectory, 45° comparison,
 * optimal-angle trajectory θ*, and the bounding safety parabola z_env(x).
 * Bottom panel: range R(θ) across 5°..85°, marking both θ* and 45°.
 */
export function ProjectileEnvelopeDiagram({ params, fraction }: PlateProps) {
  const state = projectileState(
    { speed: params.speed, height: params.height, thetaDeg: params.theta, drag: params.drag },
    fraction,
  )
  const { input, active, optimal, angle45, current, envelopePeakZ, maxRange } = state
  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  // Side-view mapping: keep aspect balanced and scale against the vacuum reference so drag visibly shrinks the dome.
  const xMax = Math.max(state.vacuumMaxRange, maxRange) * 1.06
  const zMax = Math.max(state.vacuumPeakZ, envelopePeakZ) * 1.12
  const sx = (x: number) => SIDE.left + ((SIDE.right - SIDE.left) * x) / xMax
  const sz = (z: number) => SIDE.bottom - ((SIDE.bottom - SIDE.top) * Math.max(0, z)) / zMax

  const envPoints: [number, number][] = []
  for (let i = 0; i <= 64; i++) {
    const r = (maxRange * i) / 64
    const z = envelopeHeight(input.speed, input.height, input.drag, r)
    if (z !== null && z >= -1e-6) envPoints.push([sx(r), sz(Math.max(0, z))])
  }

  const activePts: [number, number][] = active.points.map(p => [sx(p.x), sz(p.z)])
  const optPts: [number, number][] = optimal.points.map(p => [sx(p.x), sz(p.z)])
  const ref45Pts: [number, number][] = angle45.points.map(p => [sx(p.x), sz(p.z)])

  const curX = sx(current.x)
  const curZ = sz(current.z)
  const vNorm = Math.hypot(current.vx, current.vz) || 1
  const arrowLen = 18
  const tipX = curX + (current.vx / vNorm) * arrowLen
  const tipZ = curZ - (current.vz / vNorm) * arrowLen

  // Bottom panel: R(θ) vs θ.
  const rAxisMax = Math.max(maxRange, 10) * 1.14
  const tx = (deg: number) => CURVE.left + ((CURVE.right - CURVE.left) * (deg - 5)) / 80
  const ry = (r: number) => CURVE.bottom - ((CURVE.bottom - CURVE.top) * r) / rAxisMax
  const curvePts: [number, number][] = state.rangeCurve.map(s => [tx(s.thetaDeg), ry(s.range)])

  const dragPhrase = input.drag > 1e-6 ? ` and linear drag ${fixed(input.drag, 2)} s⁻¹` : ' with no air drag'
  const deltaText = Math.abs(state.deltaVs45) < 0.005
    ? 'matching 45°'
    : state.deltaVs45 > 0
      ? `${fixed(state.deltaVs45, 2)} m further than 45°`
      : `${fixed(-state.deltaVs45, 2)} m shorter than 45°`
  const title = `Launched at ${input.thetaDeg.toFixed(0)}° from height ${input.height.toFixed(0)} m at ${input.speed.toFixed(0)} m/s${dragPhrase}, the projectile travels ${fixed(active.range, 2)} m in ${fixed(active.flightTime, 2)} s (${deltaText}). Optimal launch angle is ${fixed(optimal.thetaDeg, 2)}° for ${fixed(optimal.range, 2)} m, against ${fixed(angle45.range, 2)} m at 45°.`

  const optLabelLeft = optimal.thetaDeg < 42

  return <Plate title={title} heading="Safety parabola and range">
    <text x="15" y="42" fontSize="11">
      Side profile · h = {input.height.toFixed(0)} m, v₀ = {input.speed.toFixed(0)} m/s{input.drag > 1e-6 ? `, k = ${fixed(input.drag, 2)} s⁻¹` : ''}
    </text>

    <defs>
      <clipPath id="projectile-side-panel">
        <rect x={SIDE.left} y={SIDE.top} width={SIDE.right - SIDE.left} height={SIDE.bottom - SIDE.top} />
      </clipPath>
    </defs>

    <rect x={SIDE.left} y={SIDE.top} width={SIDE.right - SIDE.left} height={SIDE.bottom - SIDE.top} fill="none" stroke={PLATE.guide} />
    <text x={SIDE.left - 4} y={SIDE.top + 8} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>{Math.round(zMax)} m</text>
    <text x={SIDE.left - 4} y={SIDE.bottom} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>0</text>
    <text x={SIDE.right} y={SIDE.bottom + 11} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>x = {fixed(xMax, 0)} m</text>

    <g clipPath="url(#projectile-side-panel)">
      {/* Launch tower */}
      {input.height > 0 && (
        <path d={`M${sx(0).toFixed(2)} ${SIDE.bottom}V${sz(input.height).toFixed(2)}`} stroke={PLATE.ink} strokeWidth="2" />
      )}
      {/* Safety envelope */}
      {envPoints.length >= 2 && (
        <polyline points={plotPoints(envPoints)} fill="none" stroke={PLATE.violet} strokeWidth="1.6" strokeDasharray="4 2.5" />
      )}
      {/* 45° comparison */}
      <polyline points={plotPoints(ref45Pts)} fill="none" stroke={PLATE.blue} strokeWidth="1.25" strokeDasharray="3 2" />
      {/* Optimal trajectory */}
      <polyline points={plotPoints(optPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.5" />
      {/* Active trajectory */}
      <polyline points={plotPoints(activePts)} fill="none" stroke={PLATE.copper} strokeWidth="2" />

      {/* Velocity vector and moving projectile */}
      <path d={`M${curX.toFixed(2)} ${curZ.toFixed(2)}L${tipX.toFixed(2)} ${tipZ.toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1.5" />
      <circle cx={curX.toFixed(2)} cy={curZ.toFixed(2)} r="3.6" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.1" />
      {/* Optimal landing dot */}
      <circle cx={sx(optimal.range).toFixed(2)} cy={SIDE.bottom} r="2.8" fill={PLATE.teal} />
    </g>

    {/* Direct labels in top panel */}
    <text x={SIDE.right - 5} y={SIDE.top + 12} textAnchor="end" fontSize="9.8" fontWeight="600" fill={PLATE.violet} {...halo}>envelope</text>
    <text x={SIDE.right - 5} y={SIDE.top + 24} textAnchor="end" fontSize="9.8" fill={PLATE.teal} {...halo}>θ* {fixed(optimal.thetaDeg, 1)}°</text>
    <text x={SIDE.right - 5} y={SIDE.top + 36} textAnchor="end" fontSize="9.8" fill={PLATE.blue} {...halo}>45° ref</text>

    {/* Bottom panel: Range vs launch angle */}
    <text x="15" y="168" fontSize="11">Range R(θ) against launch angle · θ* = {fixed(optimal.thetaDeg, 2)}° vs 45°</text>
    <rect x={CURVE.left} y={CURVE.top} width={CURVE.right - CURVE.left} height={CURVE.bottom - CURVE.top} fill="none" stroke={PLATE.guide} />
    <text x={CURVE.left - 4} y={CURVE.top + 8} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>{Math.round(rAxisMax)} m</text>
    <text x={CURVE.left - 4} y={CURVE.bottom} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>0</text>
    {[15, 30, 45, 60, 75].map(deg => (
      <text key={deg} x={tx(deg).toFixed(2)} y="238" textAnchor="middle" fontSize="9.8" fill={PLATE.muted}>{deg}°</text>
    ))}

    {/* 45° marker */}
    <path d={`M${tx(45).toFixed(2)} ${CURVE.top}V${CURVE.bottom}`} stroke={PLATE.blue} strokeOpacity="0.65" strokeDasharray="3 2" />
    {/* Optimal θ* marker */}
    <path d={`M${tx(optimal.thetaDeg).toFixed(2)} ${CURVE.top}V${CURVE.bottom}`} stroke={PLATE.teal} strokeOpacity="0.8" strokeDasharray="2 2" />
    {/* R(θ) curve */}
    <polyline points={plotPoints(curvePts)} fill="none" stroke={PLATE.copper} strokeWidth="1.8" />

    <circle cx={tx(45).toFixed(2)} cy={ry(angle45.range).toFixed(2)} r="2.8" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={tx(optimal.thetaDeg).toFixed(2)} cy={ry(optimal.range).toFixed(2)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={tx(input.thetaDeg).toFixed(2)} cy={ry(active.range).toFixed(2)} r="3.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />

    <text
      x={(tx(optimal.thetaDeg) + (optLabelLeft ? -4 : 4)).toFixed(2)}
      y={CURVE.top + 11}
      textAnchor={optLabelLeft ? 'end' : 'start'}
      fontSize="9.8"
      fontWeight="600"
      fill={PLATE.teal}
      {...halo}
    >
      θ*
    </text>
    <text x={(tx(45) + 4).toFixed(2)} y={CURVE.bottom - 4} fontSize="9.8" fill={PLATE.blue} {...halo}>45°</text>

    {/* Footer */}
    <text x="15" y="254" fontSize="10.6" fontWeight="600" fill={PLATE.copper}>
      R({input.thetaDeg.toFixed(0)}°) = {fixed(active.range, 2)} m
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="10.6" fill={PLATE.teal}>
      R_max {fixed(optimal.range, 2)} m at {fixed(optimal.thetaDeg, 2)}°
    </text>
    <text x="15" y="270" fontSize="10.6" fill={PLATE.blue}>
      R(45°) = {fixed(angle45.range, 2)} m
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.6" fill={PLATE.muted}>
      t = {fixed(current.t, 2)} s of {fixed(active.flightTime, 2)} s
    </text>
  </Plate>
}
