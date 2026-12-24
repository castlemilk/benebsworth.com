import React from 'react'
import { cancellationAtDeg, fixed, hatBoxState } from '../../../../lib/lab/spatial/models/archimedes-hat-box'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: meridional cross-section of the sphere inside its hat-box cylinder. */
const SECTION = { left: 15, right: 305, top: 48, bottom: 154 }
/** Bottom panel: cos φ (radius factor), sec φ (slant factor) and their flat product = 1. */
const GRAPH = { left: 42, right: 300, top: 176, bottom: 230, phiMax: 80, yMax: 4 }

/**
 * Linked plate for the Archimedes' hat-box Lab.
 * Top panel: meridional cross-section showing the circle of radius R inside the rectangle of width 2R
 * and height 2R, with the slanted arc Δs on the sphere, the vertical segment Δz on the cylinder,
 * the shrunk parallel radius r = R cos φ, and the horizontal projection rays between them.
 * Bottom panel: cos φ, sec φ and their flat product cos φ · sec φ = 1 across latitude 0° to 80°.
 */
export function ArchimedesHatBoxDiagram({ params, fraction }: PlateProps) {
  const s = hatBoxState({ phi1Deg: params.phi1, dzRatio: params.dz, radius: params.radius }, fraction)
  const R = s.radius

  // Centre the circle on the left half of the top panel so direct annotations have clear space on the right.
  const cx = 112
  const cy = (SECTION.top + SECTION.bottom) / 2
  const pxR = 45
  const sx = (xNorm: number) => cx + xNorm * pxR
  const sy = (zNorm: number) => cy - zNorm * pxR

  const z1N = s.z1 / R
  const z2N = s.z2 / R
  const y1 = sy(z1N)
  const y2 = sy(z2N)
  const r1N = s.lowerRadius / R
  const r2N = s.upperRadius / R
  const rMidN = Math.cos(s.phiMid)
  const zMidN = Math.sin(s.phiMid)

  // Sample the spherical arc between φ₁ and φ₂ on the right meridian.
  const arcPts: [number, number][] = Array.from({ length: 33 }, (_, i) => {
    const phi = s.phi1 + (s.phi2 - s.phi1) * (i / 32)
    return [sx(Math.cos(phi)), sy(Math.sin(phi))]
  })

  // Shaded projection ribbon between the sphere arc and the right cylinder wall x = +R.
  const ribbonPts: [number, number][] = [...arcPts, [sx(1), y2], [sx(1), y1]]

  // Bottom graph coordinate maps (magnitude of latitude |φ| ∈ [0°, 80°], factor ∈ [0, 4]).
  const gx = (phiDeg: number) => GRAPH.left + (GRAPH.right - GRAPH.left) * Math.min(GRAPH.phiMax, Math.max(0, phiDeg)) / GRAPH.phiMax
  const gy = (val: number) => GRAPH.bottom - (GRAPH.bottom - GRAPH.top) * Math.min(GRAPH.yMax, Math.max(0, val)) / GRAPH.yMax

  const cosCurve: [number, number][] = Array.from({ length: 81 }, (_, i) => [gx(i), gy(cancellationAtDeg(i).radiusFactor)])
  const secCurve: [number, number][] = []
  for (let i = 0; i <= 80; i++) {
    const sec = cancellationAtDeg(i).slantFactor
    if (sec <= GRAPH.yMax) secCurve.push([gx(i), gy(sec)])
  }
  // Exact crossing where sec φ = 4 (φ ≈ 75.5225°).
  const phiAtMax = Math.acos(1 / GRAPH.yMax) * (180 / Math.PI)
  secCurve.push([gx(phiAtMax), gy(GRAPH.yMax)])

  // Latitude band on the |φ| plot: covers [min(|φ|), max(|φ|)] across the belt.
  const bandLow = s.phi1Deg <= 0 && s.phi2Deg >= 0 ? 0 : Math.min(Math.abs(s.phi1Deg), Math.abs(s.phi2Deg))
  const bandHigh = Math.min(GRAPH.phiMax, Math.max(Math.abs(s.phi1Deg), Math.abs(s.phi2Deg)))
  const midAbsPhi = Math.min(GRAPH.phiMax, Math.abs(s.phiMidDeg))
  const clampedSlantPlot = Math.min(GRAPH.yMax, s.meanSlantFactor)

  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const title = `On a sphere of radius ${fixed(R, 2)}, the belt from latitude ${fixed(s.phi1Deg, 1)}° to ${fixed(s.phi2Deg, 1)}° has vertical height Δz = ${fixed(s.height, 4)} and meridional arc Δs = ${fixed(s.arcLength, 4)}. Its spherical area is ${fixed(s.sphereArea, 4)}, identically equal to the projected cylindrical belt area ${fixed(s.cylinderArea, 4)} (${fixed(s.areaFraction * 100, 2)}% of 4πR² = ${fixed(s.totalSphereArea, 4)}). The mean radius factor r̄/R = ${fixed(s.meanRadiusRatio, 4)} and slant stretch Δs/Δz = ${fixed(s.meanSlantFactor, 4)} cancel with exact product 1.0000.`

  return <Plate title={title} heading="Shrink and slant cancel">
    <text x="15" y="42" fontSize="11">Meridional cross-section · φ {fixed(s.phi1Deg, 1)}° to {fixed(s.phi2Deg, 1)}°, Δz = {fixed(s.height, 4)}</text>

    <rect x={SECTION.left} y={SECTION.top} width={SECTION.right - SECTION.left} height={SECTION.bottom - SECTION.top} fill="none" stroke={PLATE.guide} />

    {/* Vertical axis and equator */}
    <path d={`M${cx} ${SECTION.top + 3}V${SECTION.bottom - 3}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <path d={`M${sx(-1) - 6} ${cy}H${sx(1) + 8}`} stroke={PLATE.guide} strokeDasharray="2 3" />

    {/* Circumscribed cylinder rectangle (hat-box) and inscribed circle */}
    <rect x={sx(-1)} y={sy(1)} width={2 * pxR} height={2 * pxR} fill="none" stroke={PLATE.ink} strokeOpacity="0.45" strokeWidth="1.2" />
    <circle cx={cx} cy={cy} r={pxR} fill="none" stroke={PLATE.blue} strokeWidth="1.4" />

    {/* Shaded projection region between sphere arc and cylinder wall */}
    <polygon points={plotPoints(ribbonPts)} fill={PLATE.olive} fillOpacity="0.16" />

    {/* Horizontal projection rays at z₁ and z₂ */}
    <path d={`M${sx(r1N).toFixed(2)} ${y1.toFixed(2)}H${sx(1).toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1.2" strokeDasharray="3 2" />
    <path d={`M${sx(r2N).toFixed(2)} ${y2.toFixed(2)}H${sx(1).toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1.2" strokeDasharray="3 2" />

    {/* Radius r = R cos φ_mid on sphere and reference R */}
    <path d={`M${cx} ${sy(zMidN).toFixed(2)}H${sx(rMidN).toFixed(2)}`} stroke={PLATE.blue} strokeWidth="1.5" />
    <path d={`M${cx} ${cy}L${sx(rMidN).toFixed(2)} ${sy(zMidN).toFixed(2)}`} stroke={PLATE.muted} strokeWidth="1" strokeDasharray="2 2" />

    {/* Highlighted slanted arc Δs on sphere (copper) and vertical Δz on cylinder (teal) */}
    <polyline points={plotPoints(arcPts)} fill="none" stroke={PLATE.copper} strokeWidth="2.8" />
    <path d={`M${sx(1).toFixed(2)} ${y1.toFixed(2)}V${y2.toFixed(2)}`} stroke={PLATE.teal} strokeWidth="2.8" />

    {/* End dots */}
    <circle cx={sx(r1N).toFixed(2)} cy={y1.toFixed(2)} r="2.6" fill={PLATE.copper} />
    <circle cx={sx(r2N).toFixed(2)} cy={y2.toFixed(2)} r="2.6" fill={PLATE.copper} />
    <circle cx={sx(1).toFixed(2)} cy={y1.toFixed(2)} r="2.6" fill={PLATE.teal} />
    <circle cx={sx(1).toFixed(2)} cy={y2.toFixed(2)} r="2.6" fill={PLATE.teal} />

    {/* Right-side direct callout table inside top panel */}
    <text x="176" y="67" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>Sphere arc Δs = {fixed(s.arcLength, 4)}</text>
    <text x="176" y="83" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>Cylinder height Δz = {fixed(s.height, 4)}</text>
    <text x="176" y="101" fontSize="10.2" fill={PLATE.blue}>Mean radius r̄/R = {fixed(s.meanRadiusRatio, 4)}</text>
    <text x="176" y="117" fontSize="10.2" fill={PLATE.copper}>Slant factor Δs/Δz = {fixed(s.meanSlantFactor, 4)}</text>
    <text x="176" y="135" fontSize="10.5" fontWeight="600" fill={PLATE.olive}>Area A = {fixed(s.sphereArea, 4)}</text>
    <text x="176" y="148" fontSize="9.8" fill={PLATE.muted}>({fixed(s.areaFraction * 100, 2)}% of 4πR²)</text>

    {/* Compact geometry labels on the circle */}
    <text x={(sx(-1) + 4).toFixed(2)} y={(sy(1) + 12).toFixed(2)} fontSize="9.5" fill={PLATE.muted}>hat-box</text>
    <text x={(cx + 4).toFixed(2)} y={(sy(zMidN) - 3).toFixed(2)} fontSize="9.5" fontWeight="600" fill={PLATE.blue} {...halo}>r</text>
    <text x={(sx(1) + 4).toFixed(2)} y={((y1 + y2) / 2 + 3).toFixed(2)} fontSize="9.5" fontWeight="600" fill={PLATE.teal} {...halo}>Δz</text>

    {/* Bottom panel: cos φ, sec φ and product = 1 */}
    <text x="15" y="169" fontSize="11">Radius cos φ × slant sec φ = 1 across latitude |φ|</text>
    <rect x={GRAPH.left} y={GRAPH.top} width={GRAPH.right - GRAPH.left} height={GRAPH.bottom - GRAPH.top} fill="none" stroke={PLATE.guide} />

    {/* Active belt latitude band */}
    <rect x={gx(bandLow).toFixed(2)} y={GRAPH.top} width={Math.max(2, gx(bandHigh) - gx(bandLow)).toFixed(2)} height={GRAPH.bottom - GRAPH.top} fill={PLATE.copper} fillOpacity="0.11" />

    {/* Product = 1 flat reference line */}
    <path d={`M${GRAPH.left} ${gy(1).toFixed(2)}H${GRAPH.right}`} stroke={PLATE.olive} strokeWidth="1.9" />
    {/* Grid ticks at y = 2, 3, 4 */}
    {[2, 3].map(v => <path key={v} d={`M${GRAPH.left} ${gy(v).toFixed(2)}H${GRAPH.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />)}

    {/* Curves */}
    <polyline points={plotPoints(cosCurve)} fill="none" stroke={PLATE.blue} strokeWidth="1.7" />
    <polyline points={plotPoints(secCurve)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />

    {/* Current belt markers at |φ_mid| */}
    <path d={`M${gx(midAbsPhi).toFixed(2)} ${GRAPH.top}V${GRAPH.bottom}`} stroke={PLATE.ink} strokeOpacity="0.35" strokeDasharray="2 2" />
    <circle cx={gx(midAbsPhi).toFixed(2)} cy={gy(s.meanRadiusRatio).toFixed(2)} r="3.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={gx(midAbsPhi).toFixed(2)} cy={gy(clampedSlantPlot).toFixed(2)} r="3.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={gx(midAbsPhi).toFixed(2)} cy={gy(1).toFixed(2)} r="3.2" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1" />

    {/* Axis labels */}
    {[0, 1, 2, 4].map(v => <text key={v} x={GRAPH.left - 5} y={(gy(v) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.8">{v}</text>)}
    {[0, 20, 40, 60, 80].map(deg => <text key={deg} x={gx(deg).toFixed(2)} y="241" textAnchor="middle" fontSize="9.8">{deg}°</text>)}

    {/* Direct curve tags */}
    <text x={gx(52).toFixed(2)} y={(gy(2.75)).toFixed(2)} fontSize="9.8" fontWeight="600" fill={PLATE.copper} {...halo}>sec φ</text>
    <text x={gx(64).toFixed(2)} y={(gy(0.28)).toFixed(2)} fontSize="9.8" fontWeight="600" fill={PLATE.blue} {...halo}>cos φ</text>
    <text x={GRAPH.right - 3} y={(gy(1) - 4).toFixed(2)} textAnchor="end" fontSize="9.5" fontWeight="600" fill={PLATE.olive} {...halo}>product = 1</text>

    {/* Footer */}
    <text x="15" y="256" fontSize="10.6" fontWeight="600" fill={PLATE.teal}>A_sphere = A_cyl = {fixed(s.sphereArea, 4)}</text>
    <text x="305" y="256" textAnchor="end" fontSize="10.6" fill={PLATE.olive}>product = 1.0000</text>
    <text x="15" y="271" fontSize="10.2" fill={PLATE.muted}>
      <tspan fill={PLATE.blue}>r̄/R {fixed(s.meanRadiusRatio, 4)}</tspan>
      <tspan dx="7" fill={PLATE.copper}>Δs/Δz {fixed(s.meanSlantFactor, 4)}</tspan>
    </text>
    <text x="305" y="271" textAnchor="end" fontSize="10.2" fill={PLATE.muted}>4πR² = {fixed(s.totalSphereArea, 4)} · V ratio 2:3</text>
  </Plate>
}
