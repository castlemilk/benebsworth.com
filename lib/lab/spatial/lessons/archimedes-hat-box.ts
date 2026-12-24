import { ArchimedesHatBoxDiagram } from '../../../../components/lab/spatial/diagrams/archimedes-hat-box'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  fixed, hatBoxState, projectedBeltPoint, sphereRadiusAtZ,
  type HatBoxInput,
} from '../models/archimedes-hat-box'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const WHITE = '#eff8ff'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const LIME = '#bef264'

/** World units per model radius unit. Keeps R ≤ 1.4 strictly inside ±2.2 world units. */
export const WORLD_SCALE = 1.5
export const STAGE_LIMIT = 2.95
/** Opening paused inspection frame: radial projection slightly past halfway so both belts and rays read cleanly. */
export const START = 0.55
/** Azimuth of the highlighted meridional cross-section wedge, angled toward the default perspective camera. */
export const SLICE_LAMBDA = (28 * Math.PI) / 180

const RING_SEGMENTS = 48
const BELT_LAT_BANDS = 6
const BELT_LON_SEGMENTS = 24
const SHELL_LAT_BANDS = 8
const SHELL_LON_SEGMENTS = 20

/**
 * Map model coordinates (x, y, z) with z along the cylinder axis to right-handed world coordinates
 * (X, Y, Z) with Y vertical up. Proper rotation (det = +1): (x, y, z) -> (x, z, -y).
 */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [
  WORLD_SCALE * x,
  WORLD_SCALE * z,
  -WORLD_SCALE * y,
]

const inputOf = (params: SpatialParams): HatBoxInput => ({
  phi1Deg: params.phi1,
  dzRatio: params.dz,
  radius: params.radius,
})

function horizontalCircle(radius: number, z: number, segments = RING_SEGMENTS): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const lambda = (TAU * i) / segments
    return toWorld([radius * Math.cos(lambda), radius * Math.sin(lambda), z])
  })
}

/** Build a surface of revolution between heights z1 and z2 given a radius profile r(v) for v ∈ [0, 1]. */
function revolutionBelt(
  z1: number,
  z2: number,
  radiusAt: (v: number) => number,
  color: string,
  opacity: number,
  latBands: number,
  lonSegments: number,
): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= latBands; j++) {
    const v = j / latBands
    const z = z1 + (z2 - z1) * v
    const r = radiusAt(v)
    for (let i = 0; i <= lonSegments; i++) {
      const lambda = (TAU * i) / lonSegments
      vertices.push(toWorld([r * Math.cos(lambda), r * Math.sin(lambda), z]))
    }
  }
  const stride = lonSegments + 1
  for (let j = 0; j < latBands; j++) {
    for (let i = 0; i < lonSegments; i++) {
      const a = j * stride + i
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }
  return { vertices, indices, color, opacity }
}

export const lesson: SpatialLesson = {
  slug: 'archimedes-hat-box',
  blogSlug: 'every-belt-around-a-sphere-has-the-same-area',
  title: "Archimedes' hat-box theorem",
  category: 'maths',
  description: 'Project a horizontal belt of height 0.35 straight outward from a unit sphere onto its circumscribed cylinder and watch both belts keep the exact same area, 2.1991.',
  accent: BLUE,
  diagram: ArchimedesHatBoxDiagram,
  cameraDistance: 7.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · radial projection from sphere (0%) onto the hat-box cylinder (100%)',
  defaults: { phi1: 20, dz: 0.35, radius: 1 },
  controls: [
    { key: 'phi1', label: 'Lower latitude φ₁', min: -80, max: 70, step: 1, unit: '°' },
    { key: 'dz', label: 'Belt height Δz / R', min: 0.05, max: 1, step: 0.01 },
    { key: 'radius', label: 'Sphere & cylinder radius R', min: 0.6, max: 1.4, step: 0.05 },
  ],
  presets: [
    { label: 'Mid-latitude belt', params: { phi1: 20, dz: 0.35, radius: 1 } },
    { label: 'Near the pole (slant ×3)', params: { phi1: 65, dz: 0.07, radius: 1 } },
    { label: 'Equatorial belt', params: { phi1: -10, dz: 0.35, radius: 1 } },
    { label: 'Polar cap (hemisphere)', params: { phi1: 0, dz: 1, radius: 1 } },
  ],
  stops: [
    { label: 'On the sphere', fraction: 0 },
    { label: 'Quarter projection', fraction: 0.25 },
    { label: 'Mid-projection', fraction: START },
    { label: 'On the cylinder', fraction: 1 },
  ],
  legend: [
    { color: BLUE, label: 'Inscribed sphere of radius R (parallels and meridians)' },
    { color: WHITE, label: 'Circumscribed hat-box cylinder of radius R and height 2R' },
    { color: AMBER, label: 'Spherical belt between heights z₁ and z₂ (area 2πRΔz)' },
    { color: CYAN, label: 'Radially projected cylindrical belt of the same height Δz' },
    { color: ROSE, label: 'Meridional slice showing slanted arc Δs, vertical Δz, and shrunk radius r' },
    { color: LIME, label: 'Horizontal projection rays and moving belt sweeping onto the cylinder' },
  ],
  explanation: 'A sphere of radius R fits snugly inside a right circular cylinder of radius R and height 2R — the hat-box Archimedes asked to have carved on his tombstone. Cut both surfaces with two horizontal planes at heights z₁ and z₂. Near the poles, the spherical belt wraps round a tighter circle of radius r = R cos φ, shrinking its circumference by cos φ. At the same time, the sphere tilts away from the vertical cylinder wall, so the belt climbs a longer slanted arc ds = dz / cos φ along each meridian. Multiply circumference by slanted width and the two factors cancel identically: cos φ · sec φ = 1. Every horizontal belt of height Δz has area 2πRΔz on both the sphere and the cylinder, whether it sits on the equator or crowns the pole.',
  limitation: 'An ideal sphere of constant radius R inside a coaxial right circular cylinder; real planets such as Earth are slightly oblate spheroids (polar radius about 0.33% shorter than equatorial radius), which breaks the exact cancellation at the 10⁻³ level. When z₁ + Δz exceeds R, the upper rim clamps at the north pole z = R and the belt becomes a polar cap whose exact area is still 2πR(R − z₁). The moving lime wireframe visualizes the horizontal Lambert map rather than an isometric bend: you cannot flatten a spherical patch onto a cylinder without shearing its angles.',
  readouts(params, fraction = START) {
    const s = hatBoxState(inputOf(params), fraction)
    const capNote = s.clamped ? ' · pole cap' : ''
    return [
      {
        label: 'Spherical & cylindrical belt area',
        value: `A = ${fixed(s.sphereArea, 4)} (${fixed(s.areaFraction * 100, 2)}% of 4πR² = ${fixed(s.totalSphereArea, 4)})`,
      },
      {
        label: 'Belt height Δz & latitude span',
        value: `Δz = ${fixed(s.height, 4)} (φ: ${fixed(s.phi1Deg, 1)}° to ${fixed(s.phi2Deg, 1)}°, Δs = ${fixed(s.arcLength, 4)}${capNote})`,
      },
      {
        label: 'Radius shrink vs slant stretch',
        value: `r̄/R = ${fixed(s.meanRadiusRatio, 4)}, Δs/Δz = ${fixed(s.meanSlantFactor, 4)} (exact product 1.0000)`,
      },
      {
        label: 'Full hat-box totals & projection',
        value: `V_sph ${fixed(s.sphereVolume, 4)} vs V_cyl ${fixed(s.cylinderVolume, 4)} (2:3), proj ${Math.round(s.projectionFraction * 100)}%`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const s = hatBoxState(inputOf(params), fraction)
    const R = s.radius
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // Faint inscribed sphere shell + latitude/longitude wireframe.
    surfaces.push(
      revolutionBelt(-R, R, v => {
        const phi = -Math.PI / 2 + Math.PI * v
        return R * Math.cos(phi)
      }, BLUE, 0.09, SHELL_LAT_BANDS, SHELL_LON_SEGMENTS),
    )
    for (const latDeg of [-60, -30, 0, 30, 60]) {
      const phi = (latDeg * Math.PI) / 180
      lines.push({
        points: horizontalCircle(R * Math.cos(phi), R * Math.sin(phi), RING_SEGMENTS),
        color: BLUE,
        opacity: latDeg === 0 ? 0.45 : 0.25,
      })
    }
    for (let k = 0; k < 8; k++) {
      const lambda = (TAU * k) / 8
      const cl = Math.cos(lambda)
      const sl = Math.sin(lambda)
      lines.push({
        points: Array.from({ length: 33 }, (_, i) => {
          const phi = -Math.PI / 2 + (Math.PI * i) / 32
          return toWorld([R * Math.cos(phi) * cl, R * Math.cos(phi) * sl, R * Math.sin(phi)])
        }),
        color: BLUE,
        opacity: 0.22,
      })
    }

    // Circumscribed hat-box cylinder wireframe (top/bottom rims, vertical generators, central axis).
    lines.push(
      { points: horizontalCircle(R, R, RING_SEGMENTS), color: WHITE, opacity: 0.52 },
      { points: horizontalCircle(R, -R, RING_SEGMENTS), color: WHITE, opacity: 0.52 },
      { points: [toWorld([0, 0, -R]), toWorld([0, 0, R])], color: WHITE, opacity: 0.32 },
    )
    for (let k = 0; k < 8; k++) {
      const lambda = (TAU * k) / 8
      const x = R * Math.cos(lambda)
      const y = R * Math.sin(lambda)
      lines.push({
        points: [toWorld([x, y, -R]), toWorld([x, y, R])],
        color: WHITE,
        opacity: 0.24,
      })
    }
    points.push(
      { position: toWorld([0, 0, R]), color: WHITE, size: 0.045 },
      { position: toWorld([0, 0, -R]), color: WHITE, size: 0.045 },
    )

    // Active spherical belt (amber) between z₁ and z₂.
    if (s.height > 1e-6) {
      surfaces.push(
        revolutionBelt(s.z1, s.z2, v => {
          const phi = s.phi1 + (s.phi2 - s.phi1) * v
          return R * Math.cos(phi)
        }, AMBER, 0.36, BELT_LAT_BANDS, BELT_LON_SEGMENTS),
      )
      lines.push({ points: horizontalCircle(s.lowerRadius, s.z1, RING_SEGMENTS), color: AMBER, opacity: 1 })
      if (s.upperRadius > 1e-4) {
        lines.push({ points: horizontalCircle(s.upperRadius, s.z2, RING_SEGMENTS), color: AMBER, opacity: 1 })
      }
      // Active cylindrical belt (cyan) between the exact same heights z₁ and z₂.
      surfaces.push(
        revolutionBelt(s.z1, s.z2, () => R, CYAN, 0.2, 2, BELT_LON_SEGMENTS),
      )
      lines.push(
        { points: horizontalCircle(R, s.z1, RING_SEGMENTS), color: CYAN, opacity: 0.95 },
        { points: horizontalCircle(R, s.z2, RING_SEGMENTS), color: CYAN, opacity: 0.95 },
      )
    }

    // Meridional slice at SLICE_LAMBDA (rose): curved arc Δs, vertical Δz, and mid-latitude radius r.
    const cl0 = Math.cos(SLICE_LAMBDA)
    const sl0 = Math.sin(SLICE_LAMBDA)
    const sliceArc: Vec3[] = Array.from({ length: 25 }, (_, i) => {
      const phi = s.phi1 + (s.phi2 - s.phi1) * (i / 24)
      return toWorld([R * Math.cos(phi) * cl0, R * Math.cos(phi) * sl0, R * Math.sin(phi)])
    })
    lines.push(
      { points: sliceArc, color: ROSE, opacity: 1 },
      { points: [toWorld([R * cl0, R * sl0, s.z1]), toWorld([R * cl0, R * sl0, s.z2])], color: ROSE, opacity: 1 },
      { points: [toWorld([0, 0, s.z1]), toWorld([s.lowerRadius * cl0, s.lowerRadius * sl0, s.z1])], color: ROSE, opacity: 0.72 },
      { points: [toWorld([0, 0, s.z2]), toWorld([s.upperRadius * cl0, s.upperRadius * sl0, s.z2])], color: ROSE, opacity: 0.72 },
    )
    const zMid = R * Math.sin(s.phiMid)
    const rMid = sphereRadiusAtZ(R, zMid)
    lines.push({
      points: [toWorld([0, 0, zMid]), toWorld([rMid * cl0, rMid * sl0, zMid])],
      color: ROSE,
      opacity: 0.9,
    })
    points.push(
      { position: toWorld([s.lowerRadius * cl0, s.lowerRadius * sl0, s.z1]), color: ROSE, size: 0.055 },
      { position: toWorld([s.upperRadius * cl0, s.upperRadius * sl0, s.z2]), color: ROSE, size: 0.055 },
      { position: toWorld([R * cl0, R * sl0, s.z1]), color: CYAN, size: 0.05 },
      { position: toWorld([R * cl0, R * sl0, s.z2]), color: CYAN, size: 0.05 },
    )

    // Horizontal radial projection rays and moving wireframe belt (lime) sweeping outward with `fraction`.
    const t = s.projectionFraction
    const rLowNow = s.lowerRadius + t * (R - s.lowerRadius)
    const rHighNow = s.upperRadius + t * (R - s.upperRadius)
    lines.push({ points: horizontalCircle(rLowNow, s.z1, RING_SEGMENTS), color: LIME, opacity: 0.95 })
    if (rHighNow > 1e-4) {
      lines.push({ points: horizontalCircle(rHighNow, s.z2, RING_SEGMENTS), color: LIME, opacity: 0.95 })
    }
    const rayCount = 8
    for (let k = 0; k < rayCount; k++) {
      const lambda = SLICE_LAMBDA + (TAU * k) / rayCount
      const cl = Math.cos(lambda)
      const sl = Math.sin(lambda)
      // Full subtle horizontal guide ray from sphere to cylinder at upper and lower rims
      lines.push(
        { points: [toWorld([s.lowerRadius * cl, s.lowerRadius * sl, s.z1]), toWorld([R * cl, R * sl, s.z1])], color: LIME, opacity: 0.38 },
        { points: [toWorld([s.upperRadius * cl, s.upperRadius * sl, s.z2]), toWorld([R * cl, R * sl, s.z2])], color: LIME, opacity: 0.38 },
      )
      // Every second longitude gets a moving meridian rib on the morphing belt
      if (k % 2 === 0) {
        const rib: Vec3[] = Array.from({ length: 13 }, (_, j) => {
          const z = s.z1 + (s.z2 - s.z1) * (j / 12)
          return toWorld(projectedBeltPoint(R, z, lambda, t))
        })
        lines.push({ points: rib, color: LIME, opacity: 0.85 })
      }
    }
    // Moving leading-edge points on the meridional slice
    points.push(
      { position: toWorld(projectedBeltPoint(R, s.z1, SLICE_LAMBDA, t)), color: LIME, size: 0.062 },
      { position: toWorld(projectedBeltPoint(R, s.z2, SLICE_LAMBDA, t)), color: LIME, size: 0.062 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'belt-radial-projection', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'polar-slant-belt', kind: 'scene', params: { phi1: 65, dz: 0.07, radius: 1 }, fraction: START, view: 'perspective' },
  { name: 'meridional-cancellation-plate', kind: 'plate', fraction: START },
]
