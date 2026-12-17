import { ChandrasekharDegeneracyDiagram } from '../../../../components/lab/spatial/diagrams/chandrasekhar-degeneracy'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  EARTH_RADIUS_KM,
  MU_E_CO,
  MU_E_FE,
  sampleProfile,
  whiteDwarfState,
  type WhiteDwarfControls,
} from '../models/chandrasekhar-degeneracy'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const WHITE = '#eff8ff'
const ROSE = '#ff8fab'
const AMBER = '#ffc46b'
const SKY = '#7dd3fc'
const CYAN = '#55e6d0'
const VIOLET = '#a78bfa'
const GREY = '#94a3b8'

const START = 0.35
/** Base linear scale (km per world unit) used across the astrophysical white-dwarf range. */
export const BASE_KM_PER_WORLD = 4100
/** Maximum outer radius in world units (kept strictly inside ±3.15). */
export const MAX_WORLD_RADIUS = 2.84

const asControls = (params: Record<string, number>): WhiteDwarfControls => ({
  xc: params.xc,
  muE: params.muE,
  compareNr: params.compareNr,
})

/** Uniform linear world-units-per-kilometre scale preserving exact R / R_⊕ and R / R_NR ratios. */
export function worldScalePerKm(starKm: number, nrKm: number): number {
  const maxKm = Math.max(starKm, nrKm, EARTH_RADIUS_KM)
  return Math.min(1 / BASE_KM_PER_WORLD, MAX_WORLD_RADIUS / maxKm)
}

/** Map local Fermi relativity parameter x(r) to its shell colour band. */
function relativityColor(x: number): string {
  if (x > 1.0) return ROSE
  if (x > 0.5) return AMBER
  return SKY
}

const formatKm = (km: number) => Math.round(km).toLocaleString('en-US')

const formatSci = (value: number): string => {
  if (value <= 0) return '0'
  const exp = Math.floor(Math.log10(value))
  const mant = value / 10 ** exp
  return `${mant.toFixed(2)}×10^${exp}`
}

/** Build a 7/8 cutaway spherical shell missing the (+x, +y, +z) octant facing the camera. */
function cutawayShellSurface(
  radius: number,
  color: string,
  opacity: number,
  latBands = 6,
  lonPerQuad = 5,
): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []

  const addPatch = (
    theta0: number,
    theta1: number,
    phi0: number,
    phi1: number,
    nTheta: number,
    nPhi: number,
  ) => {
    const base = vertices.length
    for (let i = 0; i <= nTheta; i++) {
      const theta = theta0 + ((theta1 - theta0) * i) / nTheta
      const sinT = Math.sin(theta)
      const cosT = Math.cos(theta)
      for (let j = 0; j <= nPhi; j++) {
        const phi = phi0 + ((phi1 - phi0) * j) / nPhi
        vertices.push([
          radius * sinT * Math.cos(phi),
          radius * cosT,
          radius * sinT * Math.sin(phi),
        ])
      }
    }
    const stride = nPhi + 1
    for (let i = 0; i < nTheta; i++) {
      for (let j = 0; j < nPhi; j++) {
        const a = base + i * stride + j
        const b = a + 1
        const c = a + stride
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
    }
  }

  // Upper hemisphere covering 3 quadrants: φ ∈ [π/2, 2π].
  addPatch(0, Math.PI * 0.5, Math.PI * 0.5, TAU, latBands, lonPerQuad * 3)
  // Lower hemisphere covering all 4 quadrants: φ ∈ [0, 2π].
  addPatch(Math.PI * 0.5, Math.PI, 0, TAU, latBands, lonPerQuad * 4)

  return { vertices, indices, color, opacity }
}

/** Build a compact UV sphere for the glowing central degeneracy core. */
function coreSphereSurface(radius: number, color: string, opacity: number): SpatialSurface {
  const latSteps = 6
  const lonSteps = 10
  const vertices: Vec3[] = [[0, radius, 0]]
  for (let i = 1; i < latSteps; i++) {
    const theta = (Math.PI * i) / latSteps
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)
    for (let j = 0; j < lonSteps; j++) {
      const phi = (TAU * j) / lonSteps
      vertices.push([radius * sinT * Math.cos(phi), radius * cosT, radius * sinT * Math.sin(phi)])
    }
  }
  const south = vertices.length
  vertices.push([0, -radius, 0])
  const indices: number[] = []
  for (let j = 0; j < lonSteps; j++) {
    const next = (j + 1) % lonSteps
    indices.push(0, 1 + next, 1 + j)
  }
  for (let i = 0; i < latSteps - 2; i++) {
    const r0 = 1 + i * lonSteps
    const r1 = 1 + (i + 1) * lonSteps
    for (let j = 0; j < lonSteps; j++) {
      const next = (j + 1) % lonSteps
      indices.push(r0 + j, r0 + next, r1 + j, r1 + j, r0 + next, r1 + next)
    }
  }
  const last = 1 + (latSteps - 2) * lonSteps
  for (let j = 0; j < lonSteps; j++) {
    const next = (j + 1) % lonSteps
    indices.push(south, last + j, last + next)
  }
  return { vertices, indices, color, opacity }
}

/** Build a quarter-annular band across all three exposed cutaway faces (xy, yz, xz) in (+x,+y,+z). */
function cutawayAnnulusSurface(
  rInner: number,
  rOuter: number,
  color: string,
  opacity: number,
  segments = 10,
): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const planes: ((r: number, a: number) => Vec3)[] = [
    (r, a) => [r * Math.cos(a), 0, r * Math.sin(a)], // equatorial xz plane
    (r, a) => [r * Math.cos(a), r * Math.sin(a), 0], // vertical xy plane
    (r, a) => [0, r * Math.cos(a), r * Math.sin(a)], // vertical yz plane
  ]
  for (const mapPt of planes) {
    const base = vertices.length
    for (let i = 0; i <= segments; i++) {
      const ang = (Math.PI * 0.5 * i) / segments
      vertices.push(mapPt(rInner, ang))
      vertices.push(mapPt(rOuter, ang))
    }
    for (let i = 0; i < segments; i++) {
      const a = base + 2 * i
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Sample a circle in a chosen coordinate plane or tilted meridian. */
function circleRing(radius: number, mapPt: (ang: number) => Vec3, segments = 64): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => mapPt((TAU * i) / segments))
}

/** Sample a quarter-arc in [0, π/2] on one of the three cutaway planes. */
function quarterArc(radius: number, plane: 'xz' | 'xy' | 'yz', segments = 20): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = (Math.PI * 0.5 * i) / segments
    const c = radius * Math.cos(a)
    const s = radius * Math.sin(a)
    if (plane === 'xz') return [c, 0, s]
    if (plane === 'xy') return [c, s, 0]
    return [0, c, s]
  })
}

/** Sample a spherical arc over a chosen range of angles. */
function arcPath(
  from: number,
  to: number,
  segments: number,
  fn: (ang: number) => Vec3,
): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => fn(from + ((to - from) * i) / segments))
}

export const lesson: SpatialLesson = {
  slug: 'chandrasekhar-degeneracy',
  blogSlug: 'why-heavier-white-dwarfs-are-smaller-until-they-vanish',
  title: 'Chandrasekhar relativistic white dwarf',
  category: 'cosmology',
  description:
    'Integrate the full relativistic degeneracy ODE and watch a white dwarf shrink as you add mass until it collapses at 1.44 solar masses.',
  accent: '#6366f1',
  diagram: ChandrasekharDegeneracyDiagram,
  cameraDistance: 7.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · radial interior probe from core (0) to surface (1)',
  defaults: { xc: 1.5, muE: MU_E_CO, compareNr: 1 },
  controls: [
    {
      key: 'xc',
      label: 'Central Fermi relativity x_c = p_F / (m_e c)',
      min: 0.2,
      max: 10.0,
      step: 0.05,
    },
    {
      key: 'muE',
      label: 'Composition (nucleons per electron μ_e)',
      min: MU_E_CO,
      max: MU_E_FE,
      step: 0.001,
      choices: [
        { label: 'C/O or He (μ_e = 2.0)', value: MU_E_CO },
        { label: 'Iron-56 core (μ_e = 2.154)', value: MU_E_FE },
      ],
    },
    {
      key: 'compareNr',
      label: 'Non-relativistic n = 3/2 polytrope sphere',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Hide', value: 0 },
        { label: 'Show', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Mid-mass C/O dwarf (x_c = 1.5)', params: { xc: 1.5, muE: MU_E_CO, compareNr: 1 } },
    { label: 'Low-mass n = 3/2 limit (x_c = 0.35)', params: { xc: 0.35, muE: MU_E_CO, compareNr: 1 } },
    { label: 'Near Chandrasekhar wall (x_c = 10)', params: { xc: 10.0, muE: MU_E_CO, compareNr: 1 } },
    { label: 'Iron-56 core (μ_e = 2.154)', params: { xc: 5.0, muE: MU_E_FE, compareNr: 1 } },
  ],
  stops: [
    { label: 'Centre (r = 0)', fraction: 0 },
    { label: 'Peak pressure gradient (0.35 R)', fraction: START },
    { label: 'Outer mantle (0.65 R)', fraction: 0.65 },
    { label: 'Surface (r = R)', fraction: 1 },
  ],
  legend: [
    { color: WHITE, label: 'Central degeneracy core and cutaway coordinate axes' },
    { color: ROSE, label: 'Relativistic zone (x > 1, Γ_eff → 4/3) and inward gravity' },
    { color: AMBER, label: 'Transitional shells (0.5 < x ≤ 1)' },
    { color: SKY, label: 'Non-relativistic envelope (x ≤ 0.5, Γ_eff → 5/3)' },
    { color: CYAN, label: 'Radial interior probe shell and outward Fermi pressure' },
    { color: VIOLET, label: 'Non-relativistic n = 3/2 polytrope radius at the same mass M' },
    { color: GREY, label: 'Earth-radius reference wireframe sphere (6,371 km)' },
  ],
  explanation:
    'The cutaway white dwarf is solved by integrating Chandrasekhar’s exact relativistic Fermi–Dirac hydrostatic ODE from centre to surface and drawn at true linear scale beside Earth’s 6,371 km wireframe (grey) and the non-relativistic n = 3/2 polytrope of the same mass (violet). Interior concentric shells are coloured by local Fermi relativity x(r) = p_F/(m_e c): rose where electrons are relativistic (x > 1), amber across the transition (0.5 < x ≤ 1), and sky blue in the non-relativistic outer envelope. Scrub the timeline to sweep the cyan probe shell from centre to surface and watch equal and opposite hydrostatic force-density arrows balance inward gravity against outward electron degeneracy pressure.',
  limitation:
    'Zero-temperature, non-rotating, non-magnetic Newtonian hydrostatic equilibrium with an ideal uniform-composition Fermi–Dirac electron gas. With CODATA 2018 constants this ideal model reaches M_Ch = 1.4563 M_☉ for μ_e = 2.0 and 1.2555 M_☉ for ⁵⁶Fe (μ_e = 2.154). Electrostatic ion-lattice (Coulomb) corrections, general-relativistic instability, pycnonuclear fusion, and inverse beta decay (neutronisation) lower the physical collapse threshold of real carbon–oxygen white dwarfs to roughly 1.38–1.44 M_☉ and halt equilibrium at finite central density.',
  readouts(params, fraction = START) {
    const state = whiteDwarfState(asControls(params), fraction)
    const { solution: sol, probe } = state
    const pct = (sol.massRatioToLimit * 100).toFixed(1)
    return [
      {
        label: 'Star mass M and Chandrasekhar limit',
        value: `${sol.massSolar.toFixed(4)} M☉ (${pct}% of ${sol.mChSolar.toFixed(4)} M☉)`,
      },
      {
        label: 'Radius R vs Earth and n = 3/2',
        value: `${formatKm(sol.radiusKm)} km (${sol.radiusEarth.toFixed(3)} R⊕ · n=3/2: ${formatKm(sol.nrRadiusKm)} km)`,
      },
      {
        label: 'Central density ρ_c and index Γ_c',
        value: `${formatSci(sol.centralDensity)} kg/m³ · Γ_eff(0) = ${sol.centralGamma.toFixed(4)}`,
      },
      {
        label: 'Probe shell r/R, local x(r), mass',
        value: `r/R = ${probe.rFrac.toFixed(2)} · x = ${probe.x.toFixed(3)} · m = ${(probe.massFrac * 100).toFixed(1)}% M · Γ = ${probe.gamma.toFixed(4)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = whiteDwarfState(asControls(params), fraction)
    const { solution: sol, probe, showNr } = state

    const scale = worldScalePerKm(sol.radiusKm, sol.nrRadiusKm)
    const starR = sol.radiusKm * scale
    const earthR = EARTH_RADIUS_KM * scale
    const nrR = sol.nrRadiusKm * scale
    const coreR = Math.min(starR * 0.24, Math.max(0.06, starR * 0.14))

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Glowing central degeneracy core (white sphere + central marker bead).
    surfaces.push(coreSphereSurface(coreR, WHITE, 0.72))
    points.push({ position: [0, 0, 0], color: WHITE, size: Math.min(0.088, Math.max(0.048, starR * 0.085)) })
    // Subtle orthogonal cutaway axes extending from origin to star surface.
    lines.push(
      { points: [[0, 0, 0], [starR, 0, 0]], color: WHITE, opacity: 0.65 },
      { points: [[0, 0, 0], [0, starR, 0]], color: WHITE, opacity: 0.65 },
      { points: [[0, 0, 0], [0, 0, starR]], color: WHITE, opacity: 0.65 },
    )

    // 2. Cutaway concentric density & relativity shells across the 3 exposed orthogonal faces.
    const bandFracs = [0.14, 0.30, 0.46, 0.62, 0.78, 1.0]
    for (let i = 0; i < bandFracs.length - 1; i++) {
      const fIn = bandFracs[i]
      const fOut = bandFracs[i + 1]
      const midSample = sampleProfile(sol, 0.5 * (fIn + fOut))
      const color = relativityColor(midSample.x)
      const rIn = Math.max(coreR, fIn * starR)
      const rOut = fOut * starR
      if (rOut > rIn + 1e-4) {
        const bandOpacity = color === ROSE ? 0.22 : color === AMBER ? 0.18 : 0.14
        surfaces.push(cutawayAnnulusSurface(rIn, rOut, color, bandOpacity, 8))
      }
      // Crisp shell divider quarter-arcs on all three cutaway planes.
      const edgeSample = sampleProfile(sol, fOut)
      const rimColor = fOut === 1.0 ? SKY : relativityColor(edgeSample.x)
      const rimOpacity = fOut === 1.0 ? 0.92 : 0.78
      lines.push(
        { points: quarterArc(rOut, 'xz', 18), color: rimColor, opacity: rimOpacity },
        { points: quarterArc(rOut, 'xy', 18), color: rimColor, opacity: rimOpacity },
        { points: quarterArc(rOut, 'yz', 18), color: rimColor, opacity: rimOpacity },
      )
    }

    // Inner relativistic core boundary (x = 1) as a translucent 7/8 shell when x_c > 1.
    if (sol.relativisticCoreFrac > 0.18 && sol.relativisticCoreFrac < 0.98) {
      const relR = sol.relativisticCoreFrac * starR
      surfaces.push(cutawayShellSurface(relR, ROSE, 0.14, 5, 4))
      lines.push(
        { points: quarterArc(relR, 'xz', 18), color: ROSE, opacity: 0.92 },
        { points: quarterArc(relR, 'xy', 18), color: ROSE, opacity: 0.92 },
        { points: quarterArc(relR, 'yz', 18), color: ROSE, opacity: 0.92 },
      )
    }

    // 3. Outer 7/8 cutaway white-dwarf photosphere surface + curved latitude/meridian wireframe ribs.
    const outerTint = sol.xc >= 6 ? AMBER : SKY
    surfaces.push(cutawayShellSurface(starR, outerTint, 0.13, 6, 5))
    // Outer silhouette latitude circles (clipped where the front-top octant is removed).
    for (const latDeg of [-60, -30, 0, 30, 60]) {
      const lat = (latDeg * Math.PI) / 180
      const rLat = starR * Math.cos(lat)
      const yLat = starR * Math.sin(lat)
      const phiStart = latDeg > 0 ? Math.PI * 0.5 : 0
      const segs = latDeg > 0 ? 36 : 48
      lines.push({
        points: arcPath(phiStart, TAU, segs, phi => [rLat * Math.cos(phi), yLat, rLat * Math.sin(phi)]),
        color: SKY,
        opacity: latDeg === 0 ? 0.72 : 0.44,
      })
    }
    // Outer meridians across the remaining 7/8 body.
    for (const phiDeg of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const phi = (phiDeg * Math.PI) / 180
      const cp = Math.cos(phi)
      const sp = Math.sin(phi)
      const inCutaway = phiDeg > 0 && phiDeg < 90
      const thetaStart = inCutaway ? Math.PI * 0.5 : 0
      const segs = inCutaway ? 16 : 32
      lines.push({
        points: arcPath(thetaStart, Math.PI, segs, th => [
          starR * Math.sin(th) * cp,
          starR * Math.cos(th),
          starR * Math.sin(th) * sp,
        ]),
        color: SKY,
        opacity: phiDeg === 0 || phiDeg === 90 ? 0.78 : 0.36,
      })
    }

    // 4. Radial probe shell (cyan) + equal-and-opposite hydrostatic force balance arrows.
    const probeR = Math.max(coreR * 0.95, fraction * starR)
    lines.push(
      { points: quarterArc(probeR, 'xz', 22), color: CYAN, opacity: 0.98 },
      { points: quarterArc(probeR, 'xy', 22), color: CYAN, opacity: 0.98 },
      { points: quarterArc(probeR, 'yz', 22), color: CYAN, opacity: 0.98 },
      {
        points: arcPath(Math.PI * 0.5, TAU, 36, phi => [probeR * Math.cos(phi), 0, probeR * Math.sin(phi)]),
        color: CYAN,
        opacity: 0.45,
      },
    )

    const bisectors: Vec3[] = [
      [Math.SQRT1_2, 0, Math.SQRT1_2],
      [Math.SQRT1_2, Math.SQRT1_2, 0],
      [0, Math.SQRT1_2, Math.SQRT1_2],
    ]
    const forceNorm =
      sol.maxForceDensitySI > 0 ? Math.min(1, probe.forceDensitySI / sol.maxForceDensitySI) : 0
    const arrowScale = Math.min(0.42, (0.14 + 0.3 * forceNorm) * Math.min(1.15, Math.max(0.45, starR / 1.25)))

    const probeBeadSize = Math.min(0.052, Math.max(0.03, starR * 0.052))
    for (const dir of bisectors) {
      const anchor: Vec3 = [dir[0] * probeR, dir[1] * probeR, dir[2] * probeR]
      points.push({ position: anchor, color: CYAN, size: probeBeadSize })
      if (forceNorm > 0.02) {
        const outLen = Math.min(arrowScale, Math.max(0, 3.05 - probeR))
        const inLen = Math.min(arrowScale, Math.max(0, probeR - coreR * 0.55))
        if (outLen > 0.03) {
          const outTip: Vec3 = [
            anchor[0] + dir[0] * outLen,
            anchor[1] + dir[1] * outLen,
            anchor[2] + dir[2] * outLen,
          ]
          for (const seg of arrow(anchor, outTip, CYAN)) {
            lines.push({ ...seg, opacity: 0.96 })
          }
        }
        if (inLen > 0.03) {
          const inTip: Vec3 = [
            anchor[0] - dir[0] * inLen,
            anchor[1] - dir[1] * inLen,
            anchor[2] - dir[2] * inLen,
          ]
          for (const seg of arrow(anchor, inTip, ROSE)) {
            lines.push({ ...seg, opacity: 0.96 })
          }
        }
      }
    }

    // 5. Faint Earth-radius (6,371 km) reference wireframe sphere in grey.
    lines.push(
      { points: circleRing(earthR, a => [earthR * Math.cos(a), 0, earthR * Math.sin(a)], 64), color: GREY, opacity: 0.62 },
      { points: circleRing(earthR, a => [earthR * Math.cos(a), earthR * Math.sin(a), 0], 64), color: GREY, opacity: 0.44 },
      { points: circleRing(earthR, a => [0, earthR * Math.cos(a), earthR * Math.sin(a)], 64), color: GREY, opacity: 0.44 },
    )
    for (const latDeg of [-35, 35]) {
      const lat = (latDeg * Math.PI) / 180
      const rLat = earthR * Math.cos(lat)
      const yLat = earthR * Math.sin(lat)
      lines.push({
        points: circleRing(rLat, a => [rLat * Math.cos(a), yLat, rLat * Math.sin(a)], 48),
        color: GREY,
        opacity: 0.25,
      })
    }
    points.push(
      { position: [earthR, 0, 0], color: GREY, size: 0.045 },
      { position: [0, earthR, 0], color: GREY, size: 0.045 },
      { position: [0, 0, earthR], color: GREY, size: 0.045 },
    )

    // 6. Optional non-relativistic n = 3/2 polytrope wireframe sphere at R_NR(M) in violet.
    if (showNr) {
      const diag = Math.SQRT1_2
      lines.push(
        { points: circleRing(nrR, a => [nrR * Math.cos(a), 0, nrR * Math.sin(a)], 64), color: VIOLET, opacity: 0.65 },
        { points: circleRing(nrR, a => [nrR * Math.cos(a), nrR * Math.sin(a), 0], 64), color: VIOLET, opacity: 0.42 },
        { points: circleRing(nrR, a => [0, nrR * Math.cos(a), nrR * Math.sin(a)], 64), color: VIOLET, opacity: 0.42 },
        {
          points: circleRing(nrR, a => [nrR * diag * Math.cos(a), nrR * Math.sin(a), nrR * diag * Math.cos(a)], 56),
          color: VIOLET,
          opacity: 0.28,
        },
        {
          points: circleRing(nrR, a => [nrR * diag * Math.cos(a), nrR * Math.sin(a), -nrR * diag * Math.cos(a)], 56),
          color: VIOLET,
          opacity: 0.28,
        },
      )
      points.push(
        { position: [nrR, 0, 0], color: VIOLET, size: 0.048 },
        { position: [0, nrR, 0], color: VIOLET, size: 0.048 },
      )
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'mid-mass-cutaway', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'near-chandrasekhar-collapse', kind: 'scene', params: { xc: 10.0 }, fraction: START, view: 'perspective' },
  { name: 'mass-radius-curve', kind: 'plate', params: { xc: 1.5 }, fraction: START },
]
