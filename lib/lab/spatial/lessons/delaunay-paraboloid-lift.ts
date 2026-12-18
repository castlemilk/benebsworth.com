import { DelaunayParaboloidLiftDiagram } from '../../../../components/lab/spatial/diagrams/delaunay-paraboloid-lift'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  PROBE_LIMIT, STAGE_RADIUS, edgesOf, liftHeight, liftState, planeHeight,
  type LiftState, type Vec2,
} from '../models/delaunay-paraboloid-lift'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const SLATE = '#8fa3c4'
const WHITE = '#eff8ff'
const AMBER = '#ffc46b'
const ROSE = '#ff7fa8'
const CYAN = '#55e6d0'
const LIME = '#bef264'

const START = 0.5
/** World units per unit of plane length and per unit of lifted height z = x² + y² (one scale, true shape). */
export const WORLD_SCALE = 2.5
/** World height of the bowl's vertex, where z = 0. */
export const VERTEX_Y = -1.25
/** World height at which the plane of the points is drawn: 0.85 below the vertex, as an exploded view. */
export const GROUND_Y = -2.1
const TOP_HEIGHT = STAGE_RADIUS * STAGE_RADIUS

/**
 * Model (x, y, z) to world: the plane of the points is horizontal, model +x is world +x, model +y is
 * world −z (away from the default camera) and the lifted height z is world +y (up). The linear part is a
 * proper, right-handed rotation times one uniform scale, so the bowl is drawn in its true shape.
 */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [WORLD_SCALE * x, VERTEX_Y + WORLD_SCALE * z, -WORLD_SCALE * y]

/** The plane of the points, dropped below the bowl so the two pictures do not overlap. */
const ground = (p: Vec2): Vec3 => [WORLD_SCALE * p[0], GROUND_Y, -WORLD_SCALE * p[1]]
const lifted = (p: Vec2): Vec3 => toWorld([p[0], p[1], liftHeight(p)])
const raised = (p: Vec2, z: number): Vec3 => toWorld([p[0], p[1], z])

const signed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return (0).toFixed(digits)
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(digits)}`
}

/**
 * Boundary of the drawn piece of the cutting plane, walked around the watched triangle's centroid: the
 * part of the plane inside the paraboloid (over the circumdisc) and below the rim of the bowl.
 */
export function planePatch(state: LiftState, samples = 96): { p: Vec2; onCircle: boolean }[] {
  const { points } = state.analysis
  const { triangle, circle, plane } = state.watched
  const g: Vec2 = [
    (points[triangle[0]][0] + points[triangle[1]][0] + points[triangle[2]][0]) / 3,
    (points[triangle[0]][1] + points[triangle[1]][1] + points[triangle[2]][1]) / 3,
  ]
  const exit = (centre: Vec2, radius: number, ex: number, ey: number) => {
    const dx = g[0] - centre[0]
    const dy = g[1] - centre[1]
    const b = dx * ex + dy * ey
    return -b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy - radius * radius)))
  }
  const base = planeHeight(plane, g)
  return Array.from({ length: samples }, (_, i) => {
    const theta = (TAU * i) / samples
    const ex = Math.cos(theta)
    const ey = Math.sin(theta)
    const toCircle = exit(circle.centre, circle.radius, ex, ey)
    const slope = plane.gx * ex + plane.gy * ey
    const toRim = slope > 1e-12 ? (TOP_HEIGHT - base) / slope : Infinity
    const t = Math.min(toCircle, toRim, exit([0, 0], STAGE_RADIUS, ex, ey))
    return { p: [g[0] + t * ex, g[1] + t * ey] as Vec2, onCircle: toCircle <= t + 1e-12 }
  })
}

export const lesson: SpatialLesson = {
  slug: 'delaunay-paraboloid-lift',
  blogSlug: 'lifting-points-onto-a-paraboloid-triangulates-them',
  title: 'Delaunay by paraboloid lift',
  category: 'maths',
  description: 'Lift nine points onto z = x² + y² and flip six reflex creases until the surface is the lower convex hull, the Delaunay triangulation.',
  accent: BLUE,
  diagram: DelaunayParaboloidLiftDiagram,
  cameraDistance: 9.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · Lawson flips from the highest tent to the lower hull (second half: the last flip)',
  defaults: { qx: 0.2, qy: -0.5, pointSet: 0 },
  controls: [
    { key: 'qx', label: 'Query point x', min: -PROBE_LIMIT, max: PROBE_LIMIT, step: 0.05 },
    { key: 'qy', label: 'Query point y', min: -PROBE_LIMIT, max: PROBE_LIMIT, step: 0.05 },
    {
      key: 'pointSet', label: 'Point set', min: 0, max: 2, step: 1,
      choices: [
        { label: 'Seeded scatter (9)', value: 0 },
        { label: 'Nearly cocircular four (9)', value: 1 },
        { label: 'Convex ring (8)', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'Last reflex crease', params: { qx: 0.2, qy: -0.5, pointSet: 0 } },
    { label: 'Probe inside the circle', params: { qx: -0.55, qy: 0.1, pointSet: 0 } },
    { label: 'Nearly cocircular four', params: { qx: 0, qy: 0, pointSet: 1 } },
    { label: 'Convex ring: 132 triangulations', params: { qx: 0, qy: 0, pointSet: 2 } },
  ],
  stops: [
    { label: 'Highest tent', fraction: 0 },
    { label: 'Last reflex crease', fraction: START },
    { label: 'Mid-fold', fraction: 0.75 },
    { label: 'Lower hull', fraction: 1 },
  ],
  legend: [
    { color: SLATE, label: 'Paraboloid z = x² + y² and the vertical lift lines' },
    { color: WHITE, label: 'The points in the plane and their lifts' },
    { color: BLUE, label: 'Triangulation in the plane and its lifted surface' },
    { color: AMBER, label: 'Watched triangle, its circumcircle and its cutting plane' },
    { color: ROSE, label: 'Illegal edge (reflex crease) and a vertex below the plane' },
    { color: CYAN, label: 'Delaunay diagonal (convex crease) and a vertex above the plane' },
    { color: LIME, label: 'Query point q, its lift and its height above the plane' },
  ],
  explanation: 'Every point of the lower plane is lifted straight up onto the slate paraboloid z = x² + y². The amber circle through three points lifts to a flat amber cut of the bowl, so a fourth point is inside the circle exactly when its lift sits below that plane. The rose edge is illegal: the vertex across it is inside the circle, and in the lift the same edge is a reflex crease. Flipping it to the cyan diagonal folds the crease down and removes one sixth of the InCircle determinant in volume. When no reflex crease is left, the blue surface is the lower convex hull of the lifted points and its shadow is the Delaunay triangulation.',
  limitation: 'Three fixed point sets of eight or nine points in general position, on a 0.05 grid, small enough that every triangulation can be listed. The bowl is drawn to scale, but the plane of the points is dropped 0.34 below its vertex so the two pictures do not overlap. The flips run as a greedy Lawson sequence from the triangulation with the largest lifted volume, always taking the deepest reflex crease, and other flip orders reach the same hull by other routes. Exactly cocircular or collinear points, weighted points and three dimensions are outside the model.',
  readouts(params, fraction = START) {
    const state = liftState({ qx: params.qx, qy: params.qy, pointSet: params.pointSet }, fraction)
    const { analysis, probe, watched } = state
    return [
      {
        label: 'Lift of q above the cutting plane, h = |q − u|² − R²',
        value: `${signed(probe.power, 4)} · ${probe.inside ? 'inside the circle, lift below the plane' : 'outside the circle, lift above the plane'}`,
      },
      {
        label: 'InCircle(a, b, c, q) = −2A·h',
        value: `${signed(probe.determinant, 4)} with A = ${watched.area.toFixed(4)}, R = ${watched.circle.radius.toFixed(4)}`,
      },
      {
        label: 'Volume under the lifted surface',
        value: `${state.volume.toFixed(4)} · flip ${state.flipIndex + 1} of ${state.flipCount}, ${(100 * state.blend).toFixed(0)}% folded · lower hull ${analysis.delaunayRecord.volume.toFixed(4)}`,
      },
      {
        label: 'Minimum angle in force and Euler counts',
        value: `${state.minAngle.toFixed(2)}° against ${analysis.delaunayRecord.minAngle.toFixed(2)}° for Delaunay · ${analysis.triangleCount} triangles, ${analysis.edgeCount} edges`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = liftState({ qx: params.qx, qy: params.qy, pointSet: params.pointSet }, fraction)
    const { analysis, fold, watched, probe, blend } = state
    const { points } = analysis
    const { flip } = fold
    const lines: SpatialLine[] = []
    const dots: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // Paraboloid bowl: faint surface, four level circles, four meridian parabolas and its footprint.
    const RINGS = 10
    const SECTORS = 36
    const bowl: Vec3[] = []
    const bowlIndices: number[] = []
    for (let j = 0; j <= RINGS; j++) {
      const r = (STAGE_RADIUS * j) / RINGS
      for (let i = 0; i < SECTORS; i++) {
        const theta = (TAU * i) / SECTORS
        bowl.push(raised([r * Math.cos(theta), r * Math.sin(theta)], r * r))
      }
    }
    for (let j = 0; j < RINGS; j++) {
      for (let i = 0; i < SECTORS; i++) {
        const a = j * SECTORS + i
        const b = j * SECTORS + ((i + 1) % SECTORS)
        bowlIndices.push(a, b, a + SECTORS, b, b + SECTORS, a + SECTORS)
      }
    }
    surfaces.push({ vertices: bowl, indices: bowlIndices, color: SLATE, opacity: 0.07 })
    const ring = (r: number, z: number) => Array.from({ length: 73 }, (_, i) => {
      const theta = (TAU * i) / 72
      return raised([r * Math.cos(theta), r * Math.sin(theta)], z)
    })
    for (let k = 1; k <= 4; k++) {
      const r = (STAGE_RADIUS * k) / 4
      lines.push({ points: ring(r, r * r), color: SLATE, opacity: k === 4 ? 0.5 : 0.2 })
    }
    for (let k = 0; k < 4; k++) {
      const theta = (Math.PI * k) / 4
      lines.push({
        points: Array.from({ length: 41 }, (_, i) => {
          const r = STAGE_RADIUS * (i / 20 - 1)
          return raised([r * Math.cos(theta), r * Math.sin(theta)], r * r)
        }),
        color: SLATE,
        opacity: 0.2,
      })
    }
    lines.push({
      points: Array.from({ length: 73 }, (_, i) => ground([STAGE_RADIUS * Math.cos((TAU * i) / 72), STAGE_RADIUS * Math.sin((TAU * i) / 72)])),
      color: SLATE,
      opacity: 0.42,
    })

    const isActive = (i: number, j: number) => (i === flip.a && j === flip.b) || (i === flip.b && j === flip.a)
    const isNext = (i: number, j: number) => (i === flip.c && j === flip.d) || (i === flip.d && j === flip.c)
    const [pa, pb, pc, pd] = [points[flip.a], points[flip.b], points[flip.c], points[flip.d]]
    const liftedVertices = points.map(lifted)
    const apex = raised(fold.crossing, fold.height)

    // The triangulation in the plane (the active quadrilateral's two diagonals are drawn further down).
    for (const [i, j] of edgesOf(state.triangles)) {
      if (isActive(i, j) || isNext(i, j)) continue
      lines.push({ points: [ground(points[i]), ground(points[j])], color: BLUE, opacity: 0.55 })
    }

    // The lifted surface: untouched facets, plus the folding quadrilateral as a four-facet fan.
    const fanBase = liftedVertices.length
    surfaces.push({
      vertices: [...liftedVertices, apex],
      indices: [
        ...state.staticTriangles.flatMap(t => [t[0], t[1], t[2]]),
        fanBase, flip.a, flip.d, fanBase, flip.d, flip.b, fanBase, flip.b, flip.c, fanBase, flip.c, flip.a,
      ],
      color: BLUE,
      opacity: 0.26,
    })
    const liftedEdges = new Map<string, [number, number]>()
    for (const [i, j] of edgesOf(state.staticTriangles)) liftedEdges.set(`${i}-${j}`, [i, j])
    for (const [i, j] of [[flip.a, flip.c], [flip.c, flip.b], [flip.b, flip.d], [flip.d, flip.a]]) {
      liftedEdges.set(i < j ? `${i}-${j}` : `${j}-${i}`, [i, j])
    }
    for (const [i, j] of liftedEdges.values()) {
      lines.push({ points: [liftedVertices[i], liftedVertices[j]], color: BLUE, opacity: 0.95 })
    }
    if (blend > 0.001 && blend < 0.999) {
      for (const p of [pa, pb, pc, pd]) lines.push({ points: [apex, lifted(p)], color: BLUE, opacity: 0.7 })
    }

    // Lift lines and the points themselves.
    points.forEach((p, i) => {
      lines.push({ points: [ground(p), liftedVertices[i]], color: SLATE, opacity: 0.4 })
      dots.push({ position: ground(p), color: WHITE, size: 0.05 }, { position: liftedVertices[i], color: WHITE, size: 0.06 })
    })

    // Watched triangle: outline in the plane and in the lift, circumcircle, lifted circle, cutting plane.
    const [wa, wb, wc] = [points[watched.triangle[0]], points[watched.triangle[1]], points[watched.triangle[2]]]
    lines.push({ points: [ground(wa), ground(wb), ground(wc), ground(wa)], color: AMBER, opacity: 0.95 })
    lines.push({ points: [lifted(wa), lifted(wb), lifted(wc), lifted(wa)], color: AMBER, opacity: 1 })
    const patch = planePatch(state)
    const rim = patch.map(sample => raised(sample.p, planeHeight(watched.plane, sample.p)))
    lines.push({ points: [...rim, rim[0]], color: AMBER, opacity: 0.95 })
    const centroid: Vec2 = [(wa[0] + wb[0] + wc[0]) / 3, (wa[1] + wb[1] + wc[1]) / 3]
    surfaces.push({
      vertices: [raised(centroid, planeHeight(watched.plane, centroid)), ...rim],
      indices: rim.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % rim.length)]),
      color: AMBER,
      opacity: 0.17,
    })
    // Circumcircle in the plane, drawn only where the patch boundary is the circle itself.
    let run: Vec3[] = []
    const first = patch.findIndex(sample => !sample.onCircle)
    const ordered = first < 0 ? [...patch, patch[0]] : [...patch.slice(first), ...patch.slice(0, first)]
    for (const sample of ordered) {
      if (sample.onCircle) { run.push(ground(sample.p)); continue }
      if (run.length >= 2) lines.push({ points: run, color: AMBER, opacity: 0.9 })
      run = []
    }
    if (run.length >= 2) lines.push({ points: run, color: AMBER, opacity: 0.9 })

    // The two diagonals of the active quadrilateral, over the amber outline: the illegal edge and its
    // reflex crease in rose, the Delaunay diagonal and its convex crease in cyan.
    if (blend < 0.999) {
      lines.push({ points: [ground(pa), ground(pb)], color: ROSE, opacity: 1 - 0.75 * blend })
      lines.push({ points: [lifted(pa), lifted(pb)], color: ROSE, opacity: 1 - 0.75 * blend })
    }
    lines.push({ points: [ground(pc), ground(pd)], color: CYAN, opacity: 0.55 + 0.45 * blend })
    lines.push({ points: [lifted(pc), lifted(pd)], color: CYAN, opacity: 0.55 + 0.45 * blend })

    // Vertical gap between a lifted point and the cutting plane, kept inside the drawn height range.
    // Outside the circle a faint amber line continues the plane from the lifted circle to the gap's foot.
    const gap = (p: Vec2, color: string) => {
      const exact = planeHeight(watched.plane, p)
      const clamped = Math.min(TOP_HEIGHT, Math.max(0, exact))
      lines.push({ points: [lifted(p), raised(p, clamped)], color, opacity: 1 })
      if (clamped === exact) dots.push({ position: raised(p, exact), color: AMBER, size: 0.045 })
      const { centre, radius } = watched.circle
      const dx = p[0] - centre[0]
      const dy = p[1] - centre[1]
      const distance = Math.hypot(dx, dy)
      if (distance <= radius) return
      const boom: Vec3[] = []
      for (let i = 0; i <= 24; i++) {
        const t = radius / distance + (1 - radius / distance) * (i / 24)
        const at: Vec2 = [centre[0] + dx * t, centre[1] + dy * t]
        const z = planeHeight(watched.plane, at)
        if (z >= 0 && z <= TOP_HEIGHT && Math.hypot(at[0], at[1]) <= STAGE_RADIUS) boom.push(raised(at, z))
      }
      if (boom.length >= 2) lines.push({ points: boom, color: AMBER, opacity: 0.55 })
    }
    const across = points[watched.opposite]
    const acrossColor = watched.oppositePower < 0 ? ROSE : CYAN
    gap(across, acrossColor)
    dots.push({ position: lifted(across), color: acrossColor, size: 0.075 }, { position: ground(across), color: acrossColor, size: 0.06 })

    // Query point: its lift line, the lift itself and its height above (or below) the cutting plane.
    lines.push({ points: [ground(probe.q), lifted(probe.q)], color: LIME, opacity: 0.45 })
    gap(probe.q, LIME)
    dots.push({ position: ground(probe.q), color: LIME, size: 0.07 }, { position: lifted(probe.q), color: LIME, size: 0.08 })

    return { lines, surfaces, points: dots }
  },
}

export const stills: SpatialStill[] = [
  { name: 'last-reflex-crease', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'lower-hull-delaunay', kind: 'scene', fraction: 1, view: 'perspective' },
  { name: 'every-triangulation-ranked', kind: 'plate', fraction: START },
]
