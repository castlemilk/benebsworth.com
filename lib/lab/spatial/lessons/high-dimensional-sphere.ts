import { HighDimensionalSphereDiagram } from '../../../../components/lab/spatial/diagrams/high-dimensional-sphere'
import { arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DIMENSIONS,
  ENTRY_FRACTION,
  SAMPLE_COUNTS,
  TAU,
  sphereState,
} from '../models/high-dimensional-sphere'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#4ee2d4'
const ROSE = '#ff6e96'
const VIOLET = '#b392ff'
const WHITE = '#eef6ff'
const GREY = '#8a95ad'

/**
 * Orientation. The scene is the unit ball of the three displayed coordinates, scaled so that one unit
 * of the model is BALL_RADIUS world units. Coordinate x₁ points along world +y (up), x₂ along world +x
 * and x₃ along world +z, in the usual right-handed three.js frame (x right, y up, z towards the viewer).
 * Because (x₂, x₁, x₃) → (x, y, z) swaps two axes, the displayed triple is a mirror image of the
 * model's ordered (x₁, x₂, x₃). Nothing in the model depends on the handedness: every quantity is
 * invariant under reflections of the sphere.
 */
export const BALL_RADIUS = 2.4
const toWorld = ([x1, x2, x3]: readonly number[], scale = BALL_RADIUS): Vec3 => [x2 * scale, x1 * scale, x3 * scale]

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v)
  return [v[0] / length, v[1] / length, v[2] / length]
}

/** Two unit vectors that complete `normal` to a right-handed orthonormal frame. */
function frameAround(normal: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const a = unit(cross(ref, normal))
  return [a, cross(normal, a)]
}

/** Circle of the given radius about `normal`, its centre lifted `height` along the normal. */
function circle(normal: Vec3, radius: number, height = 0, segments = 64): Vec3[] {
  const [a, b] = frameAround(normal)
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (TAU * i) / segments
    const c = Math.cos(t) * radius
    const s = Math.sin(t) * radius
    return [a[0] * c + b[0] * s + normal[0] * height, a[1] * c + b[1] * s + normal[1] * height, a[2] * c + b[2] * s + normal[2] * height]
  })
}

/** The part of the unit sphere with |⟨x, normal⟩| ≤ halfWidth, as a triangulated zone. */
function sphericalZone(normal: Vec3, halfWidth: number, color: string, opacity: number, segments = 64): SpatialSurface {
  const [a, b] = frameAround(normal)
  const maxLat = Math.asin(Math.min(1, halfWidth))
  // One row of quads per 5° of latitude keeps the silhouette of a wide zone round.
  const rows = Math.min(36, Math.max(2, Math.ceil((2 * maxLat) / (Math.PI / 36))))
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let r = 0; r <= rows; r++) {
    const lat = -maxLat + (2 * maxLat * r) / rows
    const ring = Math.cos(lat) * BALL_RADIUS
    const lift = Math.sin(lat) * BALL_RADIUS
    for (let i = 0; i < segments; i++) {
      const t = (TAU * i) / segments
      const c = Math.cos(t) * ring
      const s = Math.sin(t) * ring
      vertices.push([a[0] * c + b[0] * s + normal[0] * lift, a[1] * c + b[1] * s + normal[1] * lift, a[2] * c + b[2] * s + normal[2] * lift])
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segments; i++) {
      const p = r * segments + i
      const q = r * segments + ((i + 1) % segments)
      indices.push(p, q, p + segments, q, q + segments, p + segments)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Flat face of the slab: the disc cut from the unit ball by the plane ⟨x, normal⟩ = height. */
function slabFace(normal: Vec3, height: number, color: string, opacity: number, segments = 40): SpatialSurface {
  const rim = circle(normal, Math.sqrt(Math.max(0, 1 - height * height)) * BALL_RADIUS, height * BALL_RADIUS, segments)
  const vertices: Vec3[] = [[normal[0] * height * BALL_RADIUS, normal[1] * height * BALL_RADIUS, normal[2] * height * BALL_RADIUS], ...rim.slice(0, segments)]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  return { vertices, indices, color, opacity }
}

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`
const controlsOf = (params: Record<string, number>) => ({ dim: params.dim, share: params.share, count: params.count })

export const lesson: SpatialLesson = {
  slug: 'high-dimensional-sphere',
  blogSlug: 'in-high-dimensions-nearly-all-of-a-sphere-sits-at-its-equator',
  title: 'Concentration of measure on a sphere',
  category: 'ai',
  description:
    'Raise the dimension of a unit sphere and watch its three-coordinate shadow collapse until 90% of the area lies within 0.165 of any equator at d = 100.',
  accent: '#7c5cff',
  diagram: HighDimensionalSphereDiagram,
  cameraDistance: 8.4,
  inspectionStart: ENTRY_FRACTION,
  timelineLabel: 'Animation timeline · the pole of the equator turns x₁ → x₂ → x₃ → x₁ in three quarter-turns',
  defaults: { dim: 100, share: 90, count: 150 },
  controls: [
    { key: 'dim', label: 'Dimension d of the space', min: DIMENSIONS[0], max: DIMENSIONS[DIMENSIONS.length - 1], step: 1, choices: DIMENSIONS.map(d => ({ label: `${d}`, value: d })) },
    { key: 'share', label: 'Share of the area inside the band', min: 50, max: 99, step: 1, unit: '%' },
    { key: 'count', label: 'Sample points drawn', min: SAMPLE_COUNTS[0], max: SAMPLE_COUNTS[SAMPLE_COUNTS.length - 1], step: 50, choices: SAMPLE_COUNTS.map(n => ({ label: `${n}`, value: n })) },
  ],
  presets: [
    { label: 'Archimedes (d = 3)', params: { dim: 3, share: 90, count: 150 } },
    { label: 'Uniform ball (d = 5)', params: { dim: 5, share: 90, count: 150 } },
    { label: 'Half the area (d = 100)', params: { dim: 100, share: 50, count: 150 } },
    { label: 'Embedding scale (d = 1000, 99%)', params: { dim: 1000, share: 99, count: 150 } },
  ],
  stops: [
    { label: 'Equator of x₁', fraction: ENTRY_FRACTION },
    { label: 'Tilted 45°', fraction: 1 / 6 },
    { label: 'Equator of x₂', fraction: 1 / 3 },
    { label: 'Equator of x₃', fraction: 2 / 3 },
  ],
  legend: [
    { color: GREY, label: 'Unit ball of the three displayed coordinates and its axes' },
    { color: AMBER, label: 'Equatorial band holding the chosen share of the area' },
    { color: CYAN, label: 'Sample points inside the band' },
    { color: ROSE, label: 'Sample points outside the band' },
    { color: WHITE, label: 'Pole of the band' },
    { color: VIOLET, label: 'RMS radius of the shadow, √(3/d)' },
  ],
  explanation:
    'Each dot is a seeded point drawn uniformly from the unit sphere in d dimensions and plotted by its first three coordinates, so the grey wireframe is where every dot would sit if d were 3. One coordinate has variance exactly 1/d, which puts the root-mean-square radius of this shadow at √(3/d), the violet rings. The amber slab is the equatorial band |⟨x, u⟩| ≤ ε whose half-width ε is solved from the regularised incomplete beta function to hold the chosen share of the area, and its pole u is the white arrow. Play the timeline and the pole swings through x₁, x₂ and x₃ while the count of cyan dots stays near the same share, because no direction is special. The same law gives the angle between two random directions, which the plate collects into a histogram that tightens around 90°.',
  limitation:
    'The dots are 50 to 150 seeded points, so the count inside the band scatters around the exact share by about ±3.7 points at 150 points and 90%. A shadow keeps three of d coordinates and does not preserve distances: two dots that overlap here are about 1.41 radii apart when d is large. Trained embeddings are not uniform on a sphere. Measured ones often occupy a narrow cone with a few dominant directions, and their effective dimension is usually well below the nominal one, so these numbers describe the geometry available to a model, not the geometry it ends up using. The bound 2e^(−dε²/2) is valid for every d and ε but is loose, and it says nothing once it exceeds 100%.',
  readouts(params, fraction = ENTRY_FRACTION) {
    const state = sphereState(controlsOf(params), fraction)
    const bound = state.tailBound >= 1 ? `${percent(state.tailBound)} (says nothing)` : percent(state.tailBound)
    return [
      {
        label: `Band holding ${state.sharePercent}% of the area, in radii (d = ${state.dim})`,
        value: `|x| ≤ ${state.halfWidth.toFixed(4)} = ${state.scaledHalfWidth.toFixed(3)}/√d`,
      },
      {
        label: 'Sample points inside the band at this pole',
        value: `${state.insideCount} of ${state.count} (exact share ${state.sharePercent}%)`,
      },
      {
        label: 'Area outside the band · bound 2e^(−dε²/2)',
        value: `${percent(state.tail)} ≤ ${bound}`,
      },
      {
        label: 'Angle between two random directions · neighbour contrast',
        value: `90° ± ${state.angleSdDeg.toFixed(2)}° · ${state.neighbours.contrast.toFixed(3)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = sphereState(controlsOf(params), fraction)
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. The unit ball of (x₁, x₂, x₃): equator, four meridians, four parallels and the three axes.
    lines.push({ points: circle([0, 1, 0], BALL_RADIUS), color: GREY, opacity: 0.5 })
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI * k) / 4
      lines.push({ points: circle([Math.cos(a), 0, Math.sin(a)], BALL_RADIUS), color: GREY, opacity: k % 2 === 0 ? 0.42 : 0.2 })
    }
    for (const lat of [-60, -30, 30, 60]) {
      const rad = (lat * Math.PI) / 180
      lines.push({ points: circle([0, 1, 0], Math.cos(rad) * BALL_RADIUS, Math.sin(rad) * BALL_RADIUS), color: GREY, opacity: 0.2 })
    }
    const reach = BALL_RADIUS * 1.1
    lines.push({ points: [[-reach, 0, 0], [reach, 0, 0]], color: GREY, opacity: 0.4 })
    lines.push({ points: [[0, -reach, 0], [0, reach, 0]], color: GREY, opacity: 0.4 })
    lines.push({ points: [[0, 0, -reach], [0, 0, reach]], color: GREY, opacity: 0.4 })

    // 2. The equatorial band about the pole: two rims, the zone of the sphere between them, two slab faces.
    const pole = unit(toWorld(state.pole, 1))
    const rimRadius = Math.sqrt(Math.max(0, 1 - state.halfWidth * state.halfWidth)) * BALL_RADIUS
    surfaces.push(sphericalZone(pole, state.halfWidth, AMBER, 0.16))
    for (const side of [-1, 1]) {
      surfaces.push(slabFace(pole, side * state.halfWidth, AMBER, 0.08))
      lines.push({ points: circle(pole, rimRadius, side * state.halfWidth * BALL_RADIUS), color: AMBER, opacity: 1 })
    }

    // 3. The pole of the band.
    const tip = BALL_RADIUS * 1.18
    lines.push({ points: [[-pole[0] * tip, -pole[1] * tip, -pole[2] * tip], [0, 0, 0]], color: WHITE, opacity: 0.55 })
    for (const segment of arrow([0, 0, 0], [pole[0] * tip, pole[1] * tip, pole[2] * tip], WHITE)) lines.push({ ...segment, opacity: 0.95 })

    // 4. RMS radius √(3/d) of the three-coordinate shadow, in the three coordinate planes.
    const rms = state.shadowRms * BALL_RADIUS
    lines.push({ points: circle([0, 1, 0], rms, 0, 48), color: VIOLET, opacity: 0.95 })
    lines.push({ points: circle([1, 0, 0], rms, 0, 48), color: VIOLET, opacity: 0.95 })
    lines.push({ points: circle([0, 0, 1], rms, 0, 48), color: VIOLET, opacity: 0.95 })

    // 5. The sample, coloured by membership of the band. Points outside are drawn last.
    state.shadow.forEach((p, i) => { if (state.inside[i]) points.push({ position: toWorld(p), color: CYAN, size: 0.045 }) })
    state.shadow.forEach((p, i) => { if (!state.inside[i]) points.push({ position: toWorld(p), color: ROSE, size: 0.05 }) })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'equatorial-band-in-100-dimensions', kind: 'scene', fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'archimedes-band-in-3-dimensions', kind: 'scene', params: { dim: 3, share: 90, count: 150 }, fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'coordinate-density-and-angle-histogram', kind: 'plate', fraction: ENTRY_FRACTION },
]
