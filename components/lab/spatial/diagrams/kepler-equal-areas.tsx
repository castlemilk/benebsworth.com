import React from 'react'
import {
  fixed, keplerState, sampleHodograph, sampleOrbitEllipse,
} from '../../../../lib/lab/spatial/models/kepler-equal-areas'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Left panel: position space (x, y) in AU. */
const POS = { left: 12, right: 156, top: 52, bottom: 204 }
/** Right panel: velocity space (v_x, v_y) in AU/yr. */
const VEL = { left: 166, right: 308, top: 52, bottom: 204 }

const HALO = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

/**
 * Linked plate for Kepler's second law and the velocity hodograph.
 * Left panel: position-space ellipse in the orbital plane with focus F₁, the two equal-time
 * wedges (5% of one orbit at perihelion and at aphelion), the LRL vector e⃗, and live planet r⃗(t).
 * Right panel: velocity-space hodograph showing the exact circle of radius v₀ centred at (0, e v₀),
 * the offset vector perpendicular to e⃗, and the live velocity vector v⃗(t).
 */
export function KeplerEqualAreasDiagram({ params, fraction }: PlateProps) {
  const state = keplerState(
    { eccentricity: params.eccentricity, semiMajor: params.semiMajor, inclinationDeg: params.inclination },
    fraction,
  )
  const { orbit, point, perihelionWedge, aphelionWedge } = state

  // Position-space framing centred on the ellipse centre (−a e, 0).
  const posW = POS.right - POS.left
  const posH = POS.bottom - POS.top
  const posScale = Math.min((posW - 22) / (2 * orbit.semiMajor), (posH - 24) / Math.max(2 * orbit.semiMinor, 0.9 * orbit.semiMajor))
  const posCx = (POS.left + POS.right) / 2
  const posCy = (POS.top + POS.bottom) / 2
  const ellipseMidX = -orbit.semiMajor * orbit.eccentricity
  const px = (x: number) => posCx + (x - ellipseMidX) * posScale
  const py = (y: number) => posCy - y * posScale

  const ellipsePts = sampleOrbitEllipse(orbit, 96).orb.map(([x, y]) => [px(x), py(y)] as [number, number])
  const starX = px(0)
  const starY = py(0)
  const planetX = px(point.xOrb)
  const planetY = py(point.yOrb)

  const wedgePath = (arc: [number, number][]) =>
    `M${starX.toFixed(2)} ${starY.toFixed(2)} ` +
    arc.map(([x, y]) => `L${px(x).toFixed(2)} ${py(y).toFixed(2)}`).join(' ') + ' Z'

  // Laplace–Runge–Lenz eccentricity arrow from focus toward perihelion.
  const lrlLen = Math.max(0, orbit.eccentricity) * orbit.semiMajor * 0.45
  const lrlTipX = px(lrlLen)

  // Velocity-space framing centred on the circle centre (0, e v₀) so the circle fills cleanly,
  // while always keeping the velocity origin (0, 0) inside the panel.
  const velW = VEL.right - VEL.left
  const velH = VEL.bottom - VEL.top
  const v0 = orbit.hodographRadius
  const vcY = orbit.hodographCentreY
  const yMinVel = Math.min(-0.22 * v0, vcY - v0)
  const yMaxVel = vcY + v0
  const velMidY = 0.5 * (yMinVel + yMaxVel)
  const velScale = Math.min((velW - 24) / (2 * v0), (velH - 26) / (yMaxVel - yMinVel))
  const velCx = (VEL.left + VEL.right) / 2
  const velCy = (VEL.top + VEL.bottom) / 2
  const vxPx = (vx: number) => velCx + vx * velScale
  const vyPx = (vy: number) => velCy - (vy - velMidY) * velScale

  const hodoPts = sampleHodograph(orbit, 96).vel.map(([vx, vy]) => [vxPx(vx), vyPx(vy)] as [number, number])
  const originVx = vxPx(0)
  const originVy = vyPx(0)
  const centreVx = vxPx(0)
  const centreVy = vyPx(vcY)
  const tipVx = vxPx(point.vx)
  const tipVy = vyPx(point.vy)

  // Short tangent velocity arrow in position space matching the direction of v⃗(t).
  const dirScale = 22 / Math.max(point.speed, 1e-6)
  const tanTipX = planetX + point.vx * dirScale
  const tanTipY = planetY - point.vy * dirScale

  const title = `Orbit with eccentricity ${fixed(orbit.eccentricity, 2)}, semi-major axis ${fixed(orbit.semiMajor, 2)} AU and inclination ${orbit.inclinationDeg.toFixed(0)}°. Areal velocity is ${fixed(orbit.arealVelocity, 4)} AU²/yr; both 5%-period wedges sweep ${fixed(orbit.wedgeArea, 4)} AU² (${fixed(orbit.perihelionWedgeSpanDeg, 1)}° at perihelion, ${fixed(orbit.aphelionWedgeSpanDeg, 1)}° at aphelion). The velocity hodograph is an exact circle of radius v₀ = ${fixed(v0, 4)} AU/yr centred at (0, ${fixed(vcY, 4)}) AU/yr. At true anomaly ${fixed(point.trueAnomalyDeg, 1)}°, radius is ${fixed(point.r, 4)} AU, speed is ${fixed(point.speed, 4)} AU/yr and distance from the hodograph centre is ${fixed(point.hodographDistance, 4)} AU/yr.`

  return <Plate title={title} heading="Position and velocity space">
    <text x="12" y="45" fontSize="10.8">Orbit (AU) · equal 5% wedges</text>
    <text x="166" y="45" fontSize="10.8">Hodograph (AU/yr) · exact circle</text>

    <defs>
      <clipPath id="kepler-pos-panel">
        <rect x={POS.left} y={POS.top} width={posW} height={posH} />
      </clipPath>
      <clipPath id="kepler-vel-panel">
        <rect x={VEL.left} y={VEL.top} width={velW} height={velH} />
      </clipPath>
    </defs>

    {/* Left panel: position space */}
    <rect x={POS.left} y={POS.top} width={posW} height={posH} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#kepler-pos-panel)">
      <path d={`M${POS.left} ${starY.toFixed(2)}H${POS.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${starX.toFixed(2)} ${POS.top}V${POS.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Equal-time wedges: perihelion (copper) and aphelion (teal) */}
      <path d={wedgePath(perihelionWedge.arcOrb)} fill={PLATE.copper} fillOpacity="0.28" stroke={PLATE.copper} strokeWidth="1.2" />
      <path d={wedgePath(aphelionWedge.arcOrb)} fill={PLATE.teal} fillOpacity="0.30" stroke={PLATE.teal} strokeWidth="1.2" />

      {/* Orbital ellipse */}
      <polyline points={plotPoints(ellipsePts)} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />

      {/* Laplace–Runge–Lenz vector e⃗ toward perihelion */}
      {orbit.eccentricity > 0.03 && (
        <path d={`M${starX.toFixed(2)} ${starY.toFixed(2)}H${lrlTipX.toFixed(2)}`} stroke={PLATE.rose} strokeWidth="2.1" />
      )}

      {/* Live radius vector r⃗(t) and tangent velocity cue */}
      <path d={`M${starX.toFixed(2)} ${starY.toFixed(2)}L${planetX.toFixed(2)} ${planetY.toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1.5" />
      <path d={`M${planetX.toFixed(2)} ${planetY.toFixed(2)}L${tanTipX.toFixed(2)} ${tanTipY.toFixed(2)}`} stroke={PLATE.violet} strokeWidth="1.5" />

      {/* Star at F₁ and planet */}
      <circle cx={starX.toFixed(2)} cy={starY.toFixed(2)} r="3.8" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
      <circle cx={planetX.toFixed(2)} cy={planetY.toFixed(2)} r="3.6" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.1" />
    </g>

    <text x={(starX + 5).toFixed(2)} y={(starY + 13).toFixed(2)} fontSize="9.8" fontWeight="600" fill={PLATE.copper} {...HALO}>F₁</text>
    {orbit.eccentricity > 0.08 && (
      <text x={((starX + lrlTipX) / 2).toFixed(2)} y={(starY - 5).toFixed(2)} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={PLATE.rose} {...HALO}>e⃗</text>
    )}
    <text x={POS.left + 5} y={POS.top + 12} fontSize="9.5" fill={PLATE.teal} {...HALO}>{fixed(orbit.aphelionWedgeSpanDeg, 1)}°</text>
    <text x={POS.right - 5} y={POS.top + 12} textAnchor="end" fontSize="9.5" fill={PLATE.copper} {...HALO}>{fixed(orbit.perihelionWedgeSpanDeg, 1)}°</text>
    <text x={POS.left + 5} y={POS.bottom - 5} fontSize="9.5" fill={PLATE.muted} {...HALO}>ΔA = {fixed(orbit.wedgeArea, 4)} AU² each</text>

    {/* Right panel: velocity space hodograph */}
    <rect x={VEL.left} y={VEL.top} width={velW} height={velH} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#kepler-vel-panel)">
      <path d={`M${VEL.left} ${originVy.toFixed(2)}H${VEL.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${originVx.toFixed(2)} ${VEL.top}V${VEL.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Exact hodograph circle */}
      <polyline points={plotPoints(hodoPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.9" />

      {/* Offset vector from velocity origin (0, 0) to circle centre (0, e v₀) */}
      {orbit.eccentricity > 0.02 && (
        <path d={`M${originVx.toFixed(2)} ${originVy.toFixed(2)}V${centreVy.toFixed(2)}`} stroke={PLATE.rose} strokeWidth="2.0" />
      )}

      {/* Constant radius v₀ from centre C to v⃗(t) */}
      <path d={`M${centreVx.toFixed(2)} ${centreVy.toFixed(2)}L${tipVx.toFixed(2)} ${tipVy.toFixed(2)}`} stroke={PLATE.violet} strokeWidth="1.3" strokeDasharray="3 2" />

      {/* Live velocity vector v⃗(t) from origin O_v */}
      <path d={`M${originVx.toFixed(2)} ${originVy.toFixed(2)}L${tipVx.toFixed(2)} ${tipVy.toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1.8" />

      {/* Origin O_v, hodograph centre C, and velocity tip */}
      <circle cx={originVx.toFixed(2)} cy={originVy.toFixed(2)} r="3.0" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.0" />
      <circle cx={centreVx.toFixed(2)} cy={centreVy.toFixed(2)} r="3.0" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.0" />
      <circle cx={tipVx.toFixed(2)} cy={tipVy.toFixed(2)} r="3.6" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.1" />
    </g>

    <text x={(originVx + 5).toFixed(2)} y={(originVy + 11).toFixed(2)} fontSize="9.5" fill={PLATE.ink} {...HALO}>O_v</text>
    <text x={(centreVx + 5).toFixed(2)} y={(centreVy - 4).toFixed(2)} fontSize="9.5" fontWeight="600" fill={PLATE.rose} {...HALO}>C (0, e·v₀)</text>
    <text x={VEL.left + 5} y={VEL.top + 12} fontSize="9.5" fill={PLATE.violet} {...HALO}>v₀ = {fixed(v0, 2)}</text>
    <text x={VEL.right - 5} y={VEL.bottom - 5} textAnchor="end" fontSize="9.5" fill={PLATE.olive} {...HALO}>v = {fixed(point.speed, 2)} AU/yr</text>

    {/* Footer: exact invariants */}
    <text x="12" y="226" fontSize="10.6" fontWeight="600" fill={PLATE.teal}>
      dA/dt = {fixed(orbit.arealVelocity, 4)} AU²/yr (h = {fixed(orbit.angularMomentum, 4)})
    </text>
    <text x="308" y="226" textAnchor="end" fontSize="10.6" fill={PLATE.copper}>
      v_p / v_a = {fixed(orbit.speedRatio, 2)}×
    </text>
    <text x="12" y="246" fontSize="10.6" fontWeight="600" fill={PLATE.violet}>
      |v⃗ − C| = {fixed(point.hodographDistance, 4)} AU/yr (radius v₀)
    </text>
    <text x="308" y="246" textAnchor="end" fontSize="10.6" fill={PLATE.rose}>
      shift {fixed(vcY, 4)}
    </text>
    <text x="12" y="266" fontSize="10.4" fill={PLATE.muted}>
      ν = {fixed(point.trueAnomalyDeg, 1)}° · r = {fixed(point.r, 4)} AU · T = {fixed(orbit.period, 4)} yr
    </text>
    <text x="308" y="266" textAnchor="end" fontSize="10.4" fill={PLATE.muted}>
      i = {orbit.inclinationDeg.toFixed(0)}°
    </text>
  </Plate>
}
