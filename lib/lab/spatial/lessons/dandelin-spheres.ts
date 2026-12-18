import { DandelinSpheresDiagram } from '../../../../components/lab/spatial/diagrams/dandelin-spheres'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  dandelinState, fixed, fromPlane, generatorDirection, scale as scaleVec, sectionArcs,
  type DandelinGeometry, type DandelinInput, type DandelinSphere,
} from '../models/dandelin-spheres'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const WHITE = '#eff8ff'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const LIME = '#bef264'
const VIOLET = '#b59aff'

/** World units per model length unit. */
export const WORLD_SCALE = 0.9
/** World height of the apex. The main nappe opens downward from it, the other nappe upward. */
export const APEX_HEIGHT = 0.8
/** Every vertex stays inside this half-width on all three world axes. */
export const STAGE_LIMIT = 2.95
/** World radius beyond which the lower rim would leave the projected essay stills. */
export const RIM_RADIUS = 2.3
/** Model height of the upper rim of the drawn cone (the other nappe, so negative). */
export const RIM_UP = -(STAGE_LIMIT - APEX_HEIGHT) / WORLD_SCALE
/** Model height of the lower rim: the stage floor, or sooner for a wide cone. */
export const rimDown = (tanAlpha: number) => Math.min((STAGE_LIMIT + APEX_HEIGHT) / WORLD_SCALE, RIM_RADIUS / (WORLD_SCALE * tanAlpha))
/** The cutting-plane patch and the directrices reach at most this far sideways (model units). */
const PATCH_HALF_WIDTH = 1.6
export const START = 0.64

const CONE_SEGMENTS = 48
const SPHERE_BANDS = 10
const SPHERE_SEGMENTS = 24
/** Section points are sampled out to this slant distance, well past the stage, and then clipped. */
const SLANT_CAP = 9
/** Stand-in slant distance for drawing when P is at infinity or far beyond the stage. */
const FAR = 1e4

/**
 * Proper rotation (determinant +1) from the model frame to the right-handed world frame, y up.
 * Model +z (the main nappe) points down the world −y axis, so the apex sits above the section as in
 * the classical figure. Model +x maps to world −x and model +y to world −z: the cutting plane rises
 * to the left and its upper face, with the near sphere resting on it, is turned towards the default camera.
 */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [
  -WORLD_SCALE * x,
  APEX_HEIGHT - WORLD_SCALE * z,
  -WORLD_SCALE * y,
]

const inputOf = (params: SpatialParams): DandelinInput => ({ alphaDeg: params.alpha, betaDeg: params.beta, offset: params.offset })

/** The world-space box a frame is clipped to: the stage, with its floor raised to the lower rim. */
type Box = { min: Vec3; max: Vec3 }
const stageBox = (floor: number): Box => ({
  min: [-STAGE_LIMIT, APEX_HEIGHT - WORLD_SCALE * floor, -STAGE_LIMIT],
  max: [STAGE_LIMIT, STAGE_LIMIT, STAGE_LIMIT],
})
const inside = (p: Vec3, box: Box) => p.every((value, axis) => Number.isFinite(value) && value >= box.min[axis] - 1e-9 && value <= box.max[axis] + 1e-9)

/** Liang-Barsky clip of one world-space segment against the box. */
function clipSegment(a: Vec3, b: Vec3, box: Box): [Vec3, Vec3] | null {
  let t0 = 0
  let t1 = 1
  for (let axis = 0; axis < 3; axis++) {
    const delta = b[axis] - a[axis]
    for (const [p, q] of [[-delta, a[axis] - box.min[axis]], [delta, box.max[axis] - a[axis]]]) {
      if (Math.abs(p) < 1e-15) { if (q < 0) return null; continue }
      const t = q / p
      if (p < 0) { if (t > t1) return null; t0 = Math.max(t0, t) } else { if (t < t0) return null; t1 = Math.min(t1, t) }
    }
  }
  if (t1 - t0 < 1e-9) return null
  const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  return [at(t0), at(t1)]
}

/** Clip a world-space polyline against the box, returning the pieces that survive. */
function clipPolyline(points: Vec3[], box: Box): Vec3[][] {
  const pieces: Vec3[][] = []
  let current: Vec3[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const clipped = clipSegment(points[i], points[i + 1], box)
    if (!clipped) { if (current.length >= 2) pieces.push(current); current = []; continue }
    const [from, to] = clipped
    const last = current[current.length - 1]
    if (!last || Math.hypot(last[0] - from[0], last[1] - from[1], last[2] - from[2]) > 1e-9) {
      if (current.length >= 2) pieces.push(current)
      current = [from]
    }
    current.push(to)
  }
  if (current.length >= 2) pieces.push(current)
  return pieces
}

/** Sutherland-Hodgman clip of a convex world-space polygon against the box. */
function clipPolygon(polygon: Vec3[], box: Box): Vec3[] {
  let output = polygon
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [1, -1]) {
      const input = output
      output = []
      const side = (p: Vec3) => sign > 0 ? box.max[axis] - p[axis] : p[axis] - box.min[axis]
      for (let i = 0; i < input.length; i++) {
        const a = input[i]
        const b = input[(i + 1) % input.length]
        const da = side(a)
        const db = side(b)
        if (da >= 0) output.push(a)
        if ((da >= 0) !== (db >= 0)) {
          const t = da / (da - db)
          output.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
        }
      }
      if (output.length < 3) return []
    }
  }
  return output
}

const clippedLines = (model: Vec3[], color: string, opacity: number, box: Box): SpatialLine[] =>
  clipPolyline(model.map(toWorld), box).map(points => ({ points, color, opacity }))

const ring = (z: number, radius: number, count = CONE_SEGMENTS): Vec3[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const psi = TAU * i / count
    return [radius * Math.cos(psi), radius * Math.sin(psi), z] as Vec3
  })

/** The part of an inscribed sphere between the two rims, as a translucent mesh plus a light wireframe. */
function sphereParts(sphere: DandelinSphere, color: string, floor: number): { surface?: SpatialSurface; lines: SpatialLine[] } {
  const { centreZ: c, radius: r } = sphere
  // Polar angle θ from the axis towards the apex side: z = c − r cos θ.
  const from = Math.acos(Math.min(1, Math.max(-1, (c - RIM_UP) / r)))
  const to = Math.acos(Math.min(1, Math.max(-1, (c - floor) / r)))
  if (to - from < 1e-6) return { lines: [] }
  const at = (theta: number, psi: number): Vec3 => [r * Math.sin(theta) * Math.cos(psi), r * Math.sin(theta) * Math.sin(psi), c - r * Math.cos(theta)]
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= SPHERE_BANDS; j++) {
    const theta = from + (to - from) * j / SPHERE_BANDS
    for (let i = 0; i <= SPHERE_SEGMENTS; i++) vertices.push(toWorld(at(theta, TAU * i / SPHERE_SEGMENTS)))
  }
  const stride = SPHERE_SEGMENTS + 1
  for (let j = 0; j < SPHERE_BANDS; j++) {
    for (let i = 0; i < SPHERE_SEGMENTS; i++) {
      const a = j * stride + i
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }
  const lines: SpatialLine[] = []
  for (let k = 1; k <= 4; k++) {
    const theta = from + (to - from) * k / 5
    lines.push({ points: Array.from({ length: 49 }, (_, i) => toWorld(at(theta, TAU * i / 48))), color, opacity: 0.3 })
  }
  for (let k = 0; k < 8; k++) {
    const psi = TAU * k / 8
    lines.push({ points: Array.from({ length: 25 }, (_, j) => toWorld(at(from + (to - from) * j / 24, psi))), color, opacity: 0.3 })
  }
  return { surface: { vertices, indices, color, opacity: 0.16 }, lines }
}

/**
 * Each length is rounded on its own, so the readouts state the invariant first and list its parts
 * beside it. They never print a chain such as "a + b = c" that the rounded figures could contradict
 * in the last place (0.3660 + 1.3660 against 1.7321 at the near vertex).
 */
const relation = (state: ReturnType<typeof dandelinState>) => {
  const { point, focal } = state
  if (!point || !focal) return 'P is at infinity on this generator'
  if (focal.mode === 'single') return `PF₁ = ${fixed(point.pf1, 4)} (one sphere, one focus)`
  const parts = `(PF₁ ${fixed(point.pf1, 4)}, PF₂ ${fixed(point.pf2 ?? 0, 4)})`
  return focal.mode === 'sum'
    ? `PF₁ + PF₂ = ${fixed(focal.value, 4)} ${parts}`
    : `|PF₁ − PF₂| = ${fixed(focal.value, 4)} ${parts}`
}

const gap = ({ sphere1, sphere2, slantGap, kind }: DandelinGeometry) => {
  if (!sphere2 || slantGap === null) return `T₁ is ${fixed(sphere1.slant, 4)} from the apex, second circle at infinity`
  return kind === 'hyperbola'
    ? `T₁T₂ = ${fixed(slantGap, 4)} through the apex (circles ${fixed(sphere1.slant, 4)} and ${fixed(-sphere2.slant, 4)} from it)`
    : `T₁T₂ = ${fixed(slantGap, 4)} (circles ${fixed(sphere1.slant, 4)} and ${fixed(sphere2.slant, 4)} from the apex)`
}

export const lesson: SpatialLesson = {
  slug: 'dandelin-spheres',
  blogSlug: 'two-spheres-in-a-cone-find-the-foci-of-an-ellipse',
  title: 'Dandelin spheres',
  category: 'maths',
  description: 'Cut a cone with a tilted plane and watch two inscribed spheres touch it at the foci, where equal tangents hold the focal sum at 1.7321.',
  accent: BLUE,
  diagram: DandelinSpheresDiagram,
  cameraDistance: 9.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · azimuth of the generator through P, once round the cone',
  defaults: { beta: 60, alpha: 30, offset: 1 },
  controls: [
    { key: 'beta', label: 'Plane angle to the axis β', min: 0, max: 90, step: 1, unit: '°' },
    { key: 'alpha', label: 'Cone half-angle α', min: 20, max: 38, step: 1, unit: '°' },
    { key: 'offset', label: 'Apex-to-plane distance d', min: 0.5, max: 1.2, step: 0.05 },
  ],
  presets: [
    { label: 'Ellipse (β = 60°)', params: { beta: 60, alpha: 30, offset: 1 } },
    { label: 'Circle (β = 90°)', params: { beta: 90, alpha: 30, offset: 1 } },
    { label: 'Parabola (β = α = 30°)', params: { beta: 30, alpha: 30, offset: 1 } },
    { label: 'Hyperbola (β = 10°, α = 35°)', params: { beta: 10, alpha: 35, offset: 0.6 } },
  ],
  stops: [
    { label: 'Near vertex', fraction: 0 },
    { label: 'Quarter turn', fraction: 0.25 },
    { label: 'Opposite generator', fraction: 0.5 },
    { label: 'Entry position', fraction: START },
  ],
  legend: [
    { color: BLUE, label: 'Double cone of half-angle α (apex up, axis vertical)' },
    { color: WHITE, label: 'Cutting plane at angle β to the axis, and the apex' },
    { color: AMBER, label: 'Conic section where the plane meets the cone' },
    { color: CYAN, label: 'Near sphere, its tangent circle, focus F₁ and the equal tangents PF₁ = PT₁' },
    { color: ROSE, label: 'Far sphere, its tangent circle, focus F₂ and the equal tangents PF₂ = PT₂' },
    { color: LIME, label: 'Point P on the section and the generator through it' },
    { color: VIOLET, label: 'Directrices: each tangent-circle plane meeting the cutting plane, and PD₁' },
  ],
  explanation: 'Two spheres fit inside the cone and touch the cutting plane; for an ellipse they sit on opposite sides of it. Each sphere touches the plane at a single point, a focus, and touches the cone along a circle. From the lime point P, the cyan segment to the focus F₁ and the cyan segment along the generator to the near circle are both tangents to the near sphere, so they are equal. The two rose segments are equal for the far sphere. Along the generator the two tangents join end to end and span the fixed slant distance between the circles, so PF₁ + PF₂ is the same at every P. Tilt the plane to β = α and the far sphere leaves for infinity, which gives a parabola. Tilt further and it returns in the other nappe, which gives a hyperbola: there the two tangents overlap along the generator and their difference is the fixed gap.',
  limitation: 'An ideal right circular double cone and a flat plane that misses the apex. The cone is drawn between two rims, so a large far sphere or a long section is cut off there while the readouts stay exact. Lengths share the unit of the apex-to-plane distance d: the cone has no scale of its own, so changing d only resizes the figure. Each length is rounded to four places on its own, so two listed parts can miss their rounded total by 0.0001. The plane angle moves in 1° steps and the plane never passes through the apex, so the degenerate sections (a point, one line, two crossing lines) do not appear. Oblique and elliptical cones are outside the model.',
  readouts(params, fraction = START) {
    const state = dandelinState(inputOf(params), fraction)
    const { geometry, point, focusDirectrixRatio } = state
    const ratio = !point
      ? 'P is at infinity on this generator'
      : point.pd1 === null || focusDirectrixRatio === null
        ? 'directrix at infinity, ratio 0.0000'
        : `${fixed(focusDirectrixRatio, 4)} (PF₁ ${fixed(point.pf1, 4)}, PD₁ ${fixed(point.pd1, 4)})`
    return [
      { label: 'Section and eccentricity e = cos β / cos α', value: `${geometry.kind}, e = ${fixed(geometry.eccentricity, 4)}` },
      { label: 'Focal distances at P (same length unit as d)', value: relation(state) },
      { label: 'Slant gap between the tangent circles', value: gap(geometry) },
      { label: 'Focus to directrix ratio PF₁ / PD₁', value: ratio },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = dandelinState(inputOf(params), fraction)
    const { geometry, point } = state
    const { sphere1, sphere2 } = geometry
    const tanA = geometry.sinA / geometry.cosA
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // Double cone: one fan of triangles per nappe from the apex to its rim, plus rims and 24 generators.
    const floor = rimDown(tanA)
    const box = stageBox(floor)
    const worldLines = (model: Vec3[], color: string, opacity: number) => clippedLines(model, color, opacity, box)
    const onStage = (model: Vec3) => inside(toWorld(model), box)
    const lower = ring(floor, floor * tanA)
    const upper = ring(RIM_UP, -RIM_UP * tanA)
    const coneVertices: Vec3[] = [toWorld([0, 0, 0]), ...lower.map(toWorld), ...upper.map(toWorld)]
    const coneIndices: number[] = []
    for (let i = 0; i < CONE_SEGMENTS; i++) {
      coneIndices.push(0, 1 + i, 2 + i)
      coneIndices.push(0, CONE_SEGMENTS + 2 + i, CONE_SEGMENTS + 3 + i)
    }
    surfaces.push({ vertices: coneVertices, indices: coneIndices, color: BLUE, opacity: 0.13 })
    lines.push(
      { points: lower.map(toWorld), color: BLUE, opacity: 0.6 },
      { points: upper.map(toWorld), color: BLUE, opacity: 0.6 },
    )
    for (let k = 0; k < 12; k++) {
      const direction = generatorDirection(geometry, TAU * k / 24)
      lines.push({
        points: [toWorld(scaleVec(direction, RIM_UP / geometry.cosA)), toWorld(scaleVec(direction, floor / geometry.cosA))],
        color: BLUE,
        opacity: 0.26,
      })
    }
    points.push({ position: toWorld([0, 0, 0]), color: WHITE, size: 0.045 })

    // The section, sampled past the stage on each nappe and clipped to it.
    const arcs = sectionArcs(geometry, SLANT_CAP, 120)
    const visible: [number, number][] = []
    for (const arc of arcs) {
      lines.push(...worldLines(arc.points.map(p => p.point), AMBER, 1))
      for (const p of arc.points) if (onStage(p.point)) visible.push([p.u, p.v])
    }

    // Spheres, tangent circles and foci.
    const spheres: [DandelinSphere, string][] = [[sphere1, CYAN]]
    if (sphere2) spheres.push([sphere2, ROSE])
    for (const [sphere, color] of spheres) {
      const parts = sphereParts(sphere, color, floor)
      if (parts.surface) surfaces.push(parts.surface)
      lines.push(...parts.lines)
      if (sphere.circleZ <= floor && sphere.circleZ >= RIM_UP) {
        lines.push({ points: ring(sphere.circleZ, sphere.circleRadius, 64).map(toWorld), color, opacity: 1 })
      }
      if (onStage(sphere.focus)) { points.push({ position: toWorld(sphere.focus), color, size: 0.065 }); visible.push([sphere.focusU, 0]) }
    }

    // Directrices: where the plane of each tangent circle meets the cutting plane.
    const directrices: [DandelinSphere, number][] = []
    for (const [sphere] of spheres) {
      if (sphere.directrixU === null) continue
      if (!onStage(fromPlane(geometry, sphere.directrixU, 0))) continue
      directrices.push([sphere, sphere.directrixU])
      visible.push([sphere.directrixU, 0])
    }

    // Cutting-plane patch: the in-plane bounding box of what is visible, padded, then clipped to the stage.
    const us = visible.map(([u]) => u)
    const uLow = (us.length ? Math.min(...us) : geometry.nearVertexU) - 0.3
    const uHigh = (us.length ? Math.max(...us) : geometry.nearVertexU) + 0.3
    const vHalf = Math.min(PATCH_HALF_WIDTH, Math.max(0.9, ...visible.map(([, v]) => Math.abs(v) + 0.3)))
    const patch = clipPolygon([[uLow, -vHalf], [uHigh, -vHalf], [uHigh, vHalf], [uLow, vHalf]].map(([u, v]) => toWorld(fromPlane(geometry, u, v))), box)
    if (patch.length >= 3) {
      surfaces.push({ vertices: patch, indices: Array.from({ length: patch.length - 2 }, (_, i) => [0, i + 1, i + 2]).flat(), color: WHITE, opacity: 0.1 })
      lines.push({ points: [...patch, patch[0]], color: WHITE, opacity: 0.42 })
    }

    for (const [sphere, u] of directrices) {
      lines.push(...worldLines([fromPlane(geometry, u, -vHalf), fromPlane(geometry, u, vHalf)], VIOLET, 0.9))
      // A horizontal link in the tangent circle's own plane, from the circle out to the directrix.
      const onLine = fromPlane(geometry, u, 0)
      lines.push(...worldLines([[Math.sign(onLine[0]) * sphere.circleRadius, 0, sphere.circleZ], onLine], VIOLET, 0.45))
    }

    // The moving point P, the generator through it, and the two pairs of equal tangents.
    const direction = generatorDirection(geometry, state.phi)
    lines.push(...worldLines([scaleVec(direction, RIM_UP / geometry.cosA), scaleVec(direction, floor / geometry.cosA)], LIME, 0.5))
    const slant = point && Math.abs(point.slant) < FAR ? point.slant : FAR
    const p = scaleVec(direction, slant)
    // On a hyperbola both tangent circles lie on the same side of P, so the two tangents overlap along
    // the generator. Shift them a hair apart sideways so both stay visible.
    const overlap = sphere2 !== null && (slant - sphere1.slant) * (slant - sphere2.slant) > 0
    const sideways: Vec3 = [-Math.sin(state.phi), Math.cos(state.phi), 0]
    const nudged = (q: Vec3, amount: number): Vec3 => [q[0] + sideways[0] * amount, q[1] + sideways[1] * amount, q[2]]
    const shift = overlap ? 0.022 : 0
    for (const [sphere, color, side] of [[sphere1, CYAN, 1], [sphere2, ROSE, -1]] as const) {
      if (!sphere) continue
      const tangent = scaleVec(direction, sphere.slant)
      lines.push(...worldLines([nudged(tangent, side * shift), nudged(p, side * shift)], color, 1))
      lines.push(...worldLines([sphere.focus, p], color, 1))
      if (onStage(tangent)) points.push({ position: toWorld(tangent), color, size: 0.045 })
    }
    if (point && onStage(point.point)) {
      // The perpendicular from P to directrix 1, drawn only while P itself is on the stage.
      if (sphere1.directrixU !== null && directrices.some(([sphere]) => sphere === sphere1)) {
        lines.push(...worldLines([point.point, fromPlane(geometry, sphere1.directrixU, point.v)], VIOLET, 0.75))
      }
      points.push({ position: toWorld(point.point), color: LIME, size: 0.075 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'ellipse-two-spheres', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'hyperbola-opposite-nappes', kind: 'scene', params: { beta: 10, alpha: 35, offset: 0.6 }, fraction: 0.6, view: 'perspective' },
  { name: 'true-shape-and-eccentricity', kind: 'plate', fraction: START },
]
