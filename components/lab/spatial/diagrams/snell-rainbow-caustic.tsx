import React from 'react'
import {
  fixed, rainbowState, traceRay,
} from '../../../../lib/lab/spatial/models/snell-rainbow-caustic'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: equatorial cross-section of the spherical raindrop. */
const DROP = { left: 15, right: 305, top: 46, bottom: 148, cx: 170, cy: 97, r: 40 }
/** Bottom panel: Descartes viewing angle φ(b/R) for red and violet. */
const CURVE = { left: 40, right: 304, top: 174, bottom: 226 }

/**
 * Linked plate for the Rainbow caustic Lab.
 * Top panel: equatorial cross-section of the water drop with incoming sunlight, internal bounces,
 * surface normals at entry/exit, moving wavefront pulse, and viewing angle φ.
 * Bottom panel: Descartes deflection curve φ(b/R) for red (656 nm) and violet (405 nm), marking
 * the stationary caustic peak (primary) or trough (secondary) where rays bunch together.
 */
export function SnellRainbowCausticDiagram({ params, fraction }: PlateProps) {
  const bounces: 1 | 2 = params.bounces >= 2 ? 2 : 1
  const state = rainbowState(
    { impact: params.impact, wavelengthNm: params.wavelength, bounces },
    fraction,
  )
  const { ray, caustic, pulse, redPrimary, redSecondary } = state
  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const dx = (x: number) => DROP.cx + DROP.r * x
  const dy = (y: number) => DROP.cy - DROP.r * y

  // Faint fan of parallel rays to show bunching at the caustic angle.
  const fanImpacts = bounces === 1
    ? [0.25, 0.45, 0.65, 0.78, 0.86, 0.92, 0.96]
    : [0.65, 0.78, 0.86, 0.91, 0.95, 0.97, 0.99]
  const fanPaths = fanImpacts.map(b => {
    const tr = traceRay(b, state.n, bounces)
    const p0 = tr.contacts[0]
    const pLast = tr.contacts[tr.contacts.length - 1]
    const pts: [number, number][] = [
      [DROP.left + 4, dy(p0[1])],
      ...tr.contacts.map(p => [dx(p[0]), dy(p[1])] as [number, number]),
      [dx(pLast[0] + tr.exitDir[0] * 3.4), dy(pLast[1] + tr.exitDir[1] * 3.4)],
    ]
    return pts
  })

  // Active ray path.
  const p0 = ray.contacts[0]
  const pLast = ray.contacts[ray.contacts.length - 1]
  const activePath: [number, number][] = [
    [DROP.left + 4, dy(p0[1])],
    ...ray.contacts.map(p => [dx(p[0]), dy(p[1])] as [number, number]),
    [dx(pLast[0] + ray.exitDir[0] * 3.4), dy(pLast[1] + ray.exitDir[1] * 3.4)],
  ]

  // Bottom panel: φ(b/R) for red and violet.
  const phiMin = bounces === 1 ? 0 : 40
  const phiMax = bounces === 1 ? 52 : 120
  const bx = (b: number) => CURVE.left + (CURVE.right - CURVE.left) * b
  const py = (phiDeg: number) => {
    const clamped = Math.min(phiMax, Math.max(phiMin, phiDeg))
    return CURVE.bottom - ((CURVE.bottom - CURVE.top) * (clamped - phiMin)) / (phiMax - phiMin)
  }

  const redPts: [number, number][] = state.redCurve
    .filter(pt => pt.viewingAngleDeg >= phiMin && pt.viewingAngleDeg <= phiMax)
    .map(pt => [bx(pt.impact), py(pt.viewingAngleDeg)])
  const violetPts: [number, number][] = state.violetCurve
    .filter(pt => pt.viewingAngleDeg >= phiMin && pt.viewingAngleDeg <= phiMax)
    .map(pt => [bx(pt.impact), py(pt.viewingAngleDeg)])

  const bowKind = bounces === 1 ? 'primary' : 'secondary'
  const title = `At impact parameter b/R = ${fixed(ray.impact, 2)} and wavelength ${inputLabel(params.wavelength)} (n = ${fixed(state.n, 4)}), the ${bowKind} ray enters at i = ${fixed(ray.incidenceDeg, 2)}°, refracts to r = ${fixed(ray.refractionDeg, 2)}°, and exits at viewing angle ${fixed(ray.viewingAngleDeg, 2)}° from the antisolar axis. The ${bowKind} caustic lies at ${fixed(caustic.viewingAngleDeg, 2)}° (b/R = ${fixed(caustic.impact, 4)}), with Alexander's dark band spanning ${fixed(redPrimary.viewingAngleDeg, 2)}° to ${fixed(redSecondary.viewingAngleDeg, 2)}°.`

  return <Plate title={title} heading="Raindrop path and caustic">
    <text x="15" y="42" fontSize="11">
      Equatorial cut · {bowKind}, λ = {params.wavelength.toFixed(0)} nm, n = {fixed(state.n, 4)}
    </text>

    <defs>
      <clipPath id="rainbow-drop-panel">
        <rect x={DROP.left} y={DROP.top} width={DROP.right - DROP.left} height={DROP.bottom - DROP.top} />
      </clipPath>
    </defs>

    <rect x={DROP.left} y={DROP.top} width={DROP.right - DROP.left} height={DROP.bottom - DROP.top} fill="none" stroke={PLATE.guide} />

    <g clipPath="url(#rainbow-drop-panel)">
      {/* Antisolar reference axis */}
      <path d={`M${DROP.left} ${DROP.cy}H${DROP.right}`} stroke={PLATE.guide} strokeDasharray="3 3" />

      {/* Spherical water drop */}
      <circle cx={DROP.cx} cy={DROP.cy} r={DROP.r} fill={PLATE.blue} fillOpacity="0.1" stroke={PLATE.blue} strokeWidth="1.5" />

      {/* Parallel ray fan */}
      {fanPaths.map((pts, idx) => (
        <polyline key={idx} points={plotPoints(pts)} fill="none" stroke={PLATE.copper} strokeOpacity="0.22" strokeWidth="1" />
      ))}

      {/* Surface normal at entry P₀ */}
      <path
        d={`M${DROP.cx} ${DROP.cy}L${dx(p0[0] * 1.45).toFixed(2)} ${dy(p0[1] * 1.45).toFixed(2)}`}
        stroke={PLATE.muted}
        strokeWidth="1"
        strokeDasharray="2.5 2"
      />

      {/* Active ray path */}
      <polyline points={plotPoints(activePath)} fill="none" stroke={PLATE.copper} strokeWidth="2" />

      {/* Contact points on drop rim */}
      {ray.contacts.map((pt, idx) => (
        <circle key={idx} cx={dx(pt[0]).toFixed(2)} cy={dy(pt[1]).toFixed(2)} r="2.5" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="0.9" />
      ))}

      {/* Moving pulse */}
      <circle cx={dx(pulse.position[0]).toFixed(2)} cy={dy(pulse.position[1]).toFixed(2)} r="3.8" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />
    </g>

    {/* Direct labels in top panel */}
    <text x={DROP.left + 6} y={DROP.top + 13} fontSize="9.8" fill={PLATE.muted} {...halo}>sunlight →</text>
    <text x={DROP.left + 6} y={DROP.bottom - 5} fontSize="9.8" fill={PLATE.teal} {...halo}>← antisolar ({fixed(ray.viewingAngleDeg, 1)}°)</text>
    <text x={DROP.right - 5} y={DROP.top + 13} textAnchor="end" fontSize="9.8" fill={PLATE.blue} {...halo}>i {fixed(ray.incidenceDeg, 1)}° · r {fixed(ray.refractionDeg, 1)}°</text>

    {/* Bottom panel: Descartes curve φ(b/R) */}
    <text x="15" y="168" fontSize="11">
      Viewing angle φ(b/R) · {bounces === 1 ? 'peak' : 'trough'} caustic at {fixed(caustic.viewingAngleDeg, 2)}°
    </text>
    <rect x={CURVE.left} y={CURVE.top} width={CURVE.right - CURVE.left} height={CURVE.bottom - CURVE.top} fill="none" stroke={PLATE.guide} />
    <text x={CURVE.left - 4} y={CURVE.top + 8} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>{phiMax}°</text>
    <text x={CURVE.left - 4} y={CURVE.bottom} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>{phiMin}°</text>
    {[0, 0.25, 0.75, 1].map(b => (
      <text key={b} x={bx(b).toFixed(2)} y="238" textAnchor="middle" fontSize="9.8" fill={PLATE.muted}>{b.toFixed(2)}</text>
    ))}
    <text x={bx(0.5).toFixed(2)} y="238" textAnchor="middle" fontSize="9.8" fill={PLATE.muted}>b / R</text>

    {/* Caustic horizontal & vertical guides */}
    <path d={`M${CURVE.left} ${py(caustic.viewingAngleDeg).toFixed(2)}H${CURVE.right}`} stroke={PLATE.teal} strokeOpacity="0.65" strokeDasharray="3 2" />
    <path d={`M${bx(caustic.impact).toFixed(2)} ${CURVE.top}V${CURVE.bottom}`} stroke={PLATE.teal} strokeOpacity="0.65" strokeDasharray="2 2" />

    {/* Violet and red Descartes curves */}
    {violetPts.length >= 2 && <polyline points={plotPoints(violetPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.4" />}
    {redPts.length >= 2 && <polyline points={plotPoints(redPts)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />}

    {/* Caustic stationary dot and active ray dot */}
    <circle cx={bx(caustic.impact).toFixed(2)} cy={py(caustic.viewingAngleDeg).toFixed(2)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />
    {ray.viewingAngleDeg >= phiMin && ray.viewingAngleDeg <= phiMax && (
      <circle cx={bx(ray.impact).toFixed(2)} cy={py(ray.viewingAngleDeg).toFixed(2)} r="3.8" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />
    )}

    <text x={CURVE.left + 5} y={CURVE.top + 11} fontSize="9.8" fill={PLATE.copper} {...halo}>red 656 nm</text>
    <text x={CURVE.left + 64} y={CURVE.top + 11} fontSize="9.8" fill={PLATE.violet} {...halo}>violet 405 nm</text>
    <text x={(bx(caustic.impact) - 4).toFixed(2)} y={CURVE.bottom - 5} textAnchor="end" fontSize="9.8" fontWeight="600" fill={PLATE.teal} {...halo}>
      b_c {fixed(caustic.impact, 2)}
    </text>

    {/* Footer */}
    <text x="15" y="254" fontSize="10.6" fontWeight="600" fill={PLATE.copper}>
      φ = {fixed(ray.viewingAngleDeg, 2)}° (caustic {fixed(caustic.viewingAngleDeg, 2)}°)
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="10.6" fill={PLATE.teal}>
      b/R = {fixed(ray.impact, 2)}
    </text>
    <text x="15" y="270" fontSize="10.6" fill={PLATE.violet}>
      bow width {fixed(state.bowWidthDeg, 2)}°
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.6" fill={PLATE.muted}>
      dark band {fixed(state.alexandersBandDeg, 2)}° ({fixed(redPrimary.viewingAngleDeg, 1)}°–{fixed(redSecondary.viewingAngleDeg, 1)}°)
    </text>
  </Plate>
}

function inputLabel(wavelengthNm: number): string {
  return `${wavelengthNm.toFixed(0)} nm`
}
