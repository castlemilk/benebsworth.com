/**
 * The lifting map: planar Delaunay triangulation as the lower convex hull of points lifted to a paraboloid.
 *
 * Conventions.
 * - Plane coordinates p = (x, y) are dimensionless lengths. Every point set lies inside the unit disc and
 *   on a 0.05 grid, so general position can be certified in exact integer arithmetic.
 * - Lift: p̂ = (x, y, x² + y²). The height z carries length², so the InCircle determinant and the volume
 *   under a lifted surface carry length⁴.
 * - orient2d(a, b, c) = (b − a) × (c − a) = twice the signed area of abc, positive for anticlockwise abc.
 * - InCircle(a, b, c, d) is the 4 × 4 determinant with rows (x, y, x² + y², 1) in the order a, b, c, d.
 * - The circle through a, b, c has centre u and radius R. Its lift is the plane section
 *     z = 2 u·p − (|u|² − R²),
 *   and the height of a lifted query point q̂ above that plane is the power of q with respect to the circle:
 *     h(q) = |q|² − [2 u·q − (|u|² − R²)] = |q − u|² − R².
 *   So h < 0 inside the circle, h = 0 on it and h > 0 outside.
 * - Sign identity: InCircle(a, b, c, q) = −orient2d(a, b, c) · h(q). For anticlockwise abc the determinant
 *   is POSITIVE exactly when q is inside the circle, that is when q̂ lies BELOW the plane.
 * - A triangulation lifts to a piecewise-linear surface over the convex hull. The volume between it and
 *   the plane z = 0 is V = Σ_T A_T (z_a + z_b + z_c) / 3. Flipping an illegal edge replaces the two upper
 *   faces of the tetrahedron âb̂ĉd̂ by its two lower faces and lowers V by InCircle / 6 (its volume).
 * - Euler counts for n points with h on the hull and no three collinear: 2n − 2 − h triangles and
 *   3n − 3 − h edges.
 */
import type { Vec3 } from '../types'

export type Vec2 = [number, number]
/** Anticlockwise vertex indices, rotated so the smallest index comes first. */
export type Triangle = [number, number, number]

export const RAD = 180 / Math.PI
/** Every coordinate is a whole multiple of this grid step. */
export const GRID = 0.05
/** Radius of the drawn paraboloid bowl; every point and the probe stay inside it. */
export const STAGE_RADIUS = 1.15
/** The probe coordinates are limited to ±PROBE_LIMIT, so |q| ≤ 0.8 √2 < STAGE_RADIUS. */
export const PROBE_LIMIT = 0.8

/** Deterministic 32-bit generator (mulberry32). Returns uniform numbers in [0, 1). */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const snap = (value: number) => Number((Math.round(value / GRID) * GRID).toFixed(2))

export const liftHeight = (p: Vec2) => p[0] * p[0] + p[1] * p[1]
export const lift = (p: Vec2): Vec3 => [p[0], p[1], liftHeight(p)]

/** Twice the signed area of abc; positive when a → b → c turns anticlockwise. */
export const orient2d = (a: Vec2, b: Vec2, c: Vec2) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

const det3 = (a: Vec3, b: Vec3, c: Vec3) =>
  a[0] * (b[1] * c[2] - b[2] * c[1])
  - a[1] * (b[0] * c[2] - b[2] * c[0])
  + a[2] * (b[0] * c[1] - b[1] * c[0])

/**
 * The 4 × 4 InCircle determinant with rows (x, y, x² + y², 1), expanded along the column of ones.
 * Positive for anticlockwise abc exactly when d is strictly inside the circle through a, b, c.
 */
export function inCircleDet(a: Vec2, b: Vec2, c: Vec2, d: Vec2) {
  const [A, B, C, D] = [lift(a), lift(b), lift(c), lift(d)]
  return -det3(B, C, D) + det3(A, C, D) - det3(A, B, D) + det3(A, B, C)
}

export type Circle = { centre: Vec2; radius: number }

/** Circumcircle from the perpendicular-bisector equations. */
export function circumcircle(a: Vec2, b: Vec2, c: Vec2): Circle {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
  const [la, lb, lc] = [liftHeight(a), liftHeight(b), liftHeight(c)]
  const ux = (la * (b[1] - c[1]) + lb * (c[1] - a[1]) + lc * (a[1] - b[1])) / d
  const uy = (la * (c[0] - b[0]) + lb * (a[0] - c[0]) + lc * (b[0] - a[0])) / d
  return { centre: [ux, uy], radius: Math.hypot(a[0] - ux, a[1] - uy) }
}

/** Power of q with respect to a circle: |q − u|² − R². */
export const power = (q: Vec2, circle: Circle) =>
  (q[0] - circle.centre[0]) ** 2 + (q[1] - circle.centre[1]) ** 2 - circle.radius ** 2

export type Plane = { gx: number; gy: number; k: number }

/** The plane z = gx·x + gy·y + k through the three lifted points, solved by Cramer's rule. */
export function cuttingPlane(a: Vec2, b: Vec2, c: Vec2): Plane {
  const [za, zb, zc] = [liftHeight(a), liftHeight(b), liftHeight(c)]
  const det = orient2d(a, b, c)
  const gx = ((zb - za) * (c[1] - a[1]) - (zc - za) * (b[1] - a[1])) / det
  const gy = ((b[0] - a[0]) * (zc - za) - (c[0] - a[0]) * (zb - za)) / det
  return { gx, gy, k: za - gx * a[0] - gy * a[1] }
}

export const planeHeight = (plane: Plane, p: Vec2) => plane.gx * p[0] + plane.gy * p[1] + plane.k
/** Height of the lifted point q̂ above the plane; negative when q̂ is below it. */
export const heightAbovePlane = (plane: Plane, q: Vec2) => liftHeight(q) - planeHeight(plane, q)

/** Interior angles (degrees) at a, b and c from the law of cosines. */
export function triangleAngles(a: Vec2, b: Vec2, c: Vec2): [number, number, number] {
  const la = Math.hypot(b[0] - c[0], b[1] - c[1])
  const lb = Math.hypot(a[0] - c[0], a[1] - c[1])
  const lc = Math.hypot(a[0] - b[0], a[1] - b[1])
  const angle = (opp: number, s1: number, s2: number) =>
    Math.acos(Math.min(1, Math.max(-1, (s1 * s1 + s2 * s2 - opp * opp) / (2 * s1 * s2)))) * RAD
  return [angle(la, lb, lc), angle(lb, la, lc), angle(lc, la, lb)]
}

/** Anticlockwise hull vertex indices by Andrew's monotone chain. */
export function convexHull(points: Vec2[]): number[] {
  const order = points.map((_, i) => i).sort((i, j) => points[i][0] - points[j][0] || points[i][1] - points[j][1])
  const half = (sequence: number[]) => {
    const chain: number[] = []
    for (const i of sequence) {
      while (chain.length >= 2 && orient2d(points[chain[chain.length - 2]], points[chain[chain.length - 1]], points[i]) <= 0) chain.pop()
      chain.push(i)
    }
    chain.pop()
    return chain
  }
  return [...half(order), ...half([...order].reverse())]
}

/** Exact general-position certificate on the integer grid: no collinear triple, no cocircular quadruple. */
export function inGeneralPosition(points: Vec2[]) {
  const grid = points.map(([x, y]): Vec2 => [Math.round(x / GRID), Math.round(y / GRID)])
  const n = grid.length
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    if (orient2d(grid[i], grid[j], grid[k]) === 0) return false
    for (let l = k + 1; l < n; l++) if (inCircleDet(grid[i], grid[j], grid[k], grid[l]) === 0) return false
  }
  return true
}

/**
 * Seeded scatter: uniform in a disc, snapped to the grid, each candidate rejected if it falls closer
 * than `minGap` to an accepted point or breaks general position.
 */
export function seededPointSet(seed: number, count: number, radius: number, minGap: number): Vec2[] {
  const random = mulberry32(seed)
  const points: Vec2[] = []
  for (let attempt = 0; points.length < count && attempt < 4000; attempt++) {
    const r = radius * Math.sqrt(random())
    const theta = 2 * Math.PI * random()
    const candidate: Vec2 = [snap(r * Math.cos(theta)), snap(r * Math.sin(theta))]
    if (Math.hypot(candidate[0], candidate[1]) > radius) continue
    if (points.some(p => Math.hypot(p[0] - candidate[0], p[1] - candidate[1]) < minGap)) continue
    if (!inGeneralPosition([...points, candidate])) continue
    points.push(candidate)
  }
  if (points.length < count) throw new Error(`seed ${seed} could not place ${count} points`)
  return points
}

export const POINT_SET_SEED = 466

export type PointSet = { key: string; label: string; points: Vec2[] }

/** Three deterministic point sets. Index order matches the Lab's point-set control. */
export const POINT_SETS: PointSet[] = [
  { key: 'scatter', label: 'Seeded scatter', points: seededPointSet(POINT_SET_SEED, 9, 0.95, 0.44) },
  {
    key: 'near-cocircular',
    label: 'Nearly cocircular four',
    // Vertices 0, 1, 2 lie on the circle of radius √0.1625 about the origin; vertex 3 sits just outside it.
    points: [[0.35, 0.2], [-0.2, 0.35], [-0.35, -0.2], [0.25, -0.35], [0.7, 0.5], [-0.3, 0.9], [-0.95, 0.05], [-0.2, -0.85], [0.8, -0.45]],
  },
  {
    key: 'convex-ring',
    label: 'Convex ring',
    points: [[0.95, 0.05], [0.7, 0.45], [0.2, 0.65], [-0.45, 0.6], [-0.9, 0.15], [-0.75, -0.4], [-0.1, -0.7], [0.6, -0.5]],
  },
]

const canonical = (i: number, j: number, k: number): Triangle =>
  i < j && i < k ? [i, j, k] : j < k ? [j, k, i] : [k, i, j]

/** Orient three indices anticlockwise and rotate the smallest index to the front. */
export function orientedTriangle(points: Vec2[], i: number, j: number, k: number): Triangle {
  return orient2d(points[i], points[j], points[k]) > 0 ? canonical(i, j, k) : canonical(i, k, j)
}

const triangleCode = (t: Triangle) => [...t].sort((x, y) => x - y).join('.')
export const triangulationKey = (triangles: Triangle[]) => triangles.map(triangleCode).sort().join('|')
const edgeCode = (i: number, j: number) => (i < j ? `${i}-${j}` : `${j}-${i}`)

/** Undirected edges of a triangulation as sorted index pairs. */
export function edgesOf(triangles: Triangle[]): [number, number][] {
  const seen = new Map<string, [number, number]>()
  for (const [a, b, c] of triangles) {
    for (const [i, j] of [[a, b], [b, c], [c, a]]) seen.set(edgeCode(i, j), i < j ? [i, j] : [j, i])
  }
  return [...seen.values()]
}

/**
 * The lifting construction itself, by brute force: a triple is a facet of the lower convex hull of the
 * lifted points exactly when no other lifted point lies below the plane through it.
 */
export function lowerHullTriangles(points: Vec2[]): Triangle[] {
  const triangles: Triangle[] = []
  const n = points.length
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    if (Math.abs(orient2d(points[i], points[j], points[k])) < 1e-12) continue
    const plane = cuttingPlane(points[i], points[j], points[k])
    let lowest = true
    for (let l = 0; l < n && lowest; l++) {
      if (l !== i && l !== j && l !== k && heightAbovePlane(plane, points[l]) < -1e-12) lowest = false
    }
    if (lowest) triangles.push(orientedTriangle(points, i, j, k))
  }
  return triangles
}

/** The same triangulation from the planar definition: keep triples whose circumdisc holds no other point. */
export function emptyCircleTriangles(points: Vec2[]): Triangle[] {
  const triangles: Triangle[] = []
  const n = points.length
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    if (Math.abs(orient2d(points[i], points[j], points[k])) < 1e-12) continue
    const circle = circumcircle(points[i], points[j], points[k])
    let empty = true
    for (let l = 0; l < n && empty; l++) {
      if (l === i || l === j || l === k) continue
      if (Math.hypot(points[l][0] - circle.centre[0], points[l][1] - circle.centre[1]) < circle.radius - 1e-12) empty = false
    }
    if (empty) triangles.push(orientedTriangle(points, i, j, k))
  }
  return triangles
}

/** Smallest interior angle (degrees) over every triangle. */
export function minimumAngle(points: Vec2[], triangles: Triangle[]) {
  let smallest = 180
  for (const [a, b, c] of triangles) smallest = Math.min(smallest, ...triangleAngles(points[a], points[b], points[c]))
  return smallest
}

/** Volume between the lifted piecewise-linear surface and the plane z = 0. */
export function liftedVolume(points: Vec2[], triangles: Triangle[]) {
  let volume = 0
  for (const [a, b, c] of triangles) {
    const area = orient2d(points[a], points[b], points[c]) / 2
    volume += area * (liftHeight(points[a]) + liftHeight(points[b]) + liftHeight(points[c])) / 3
  }
  return volume
}

/** ∫ (x² + y²) dA over an anticlockwise polygon: the volume under the paraboloid itself. */
export function paraboloidVolume(points: Vec2[], polygon: number[]) {
  let total = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x0, y0] = points[polygon[i]]
    const [x1, y1] = points[polygon[(i + 1) % polygon.length]]
    total += (x0 * y1 - x1 * y0) * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)
  }
  return total / 12
}

/** An interior edge ab with the apex c on its left and the apex d on its right. */
export type SharedEdge = { a: number; b: number; c: number; d: number; left: number; right: number }

export function sharedEdges(points: Vec2[], triangles: Triangle[]): SharedEdge[] {
  const owners = new Map<string, number[]>()
  triangles.forEach((t, index) => {
    for (const [i, j] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const code = edgeCode(i, j)
      owners.set(code, [...(owners.get(code) ?? []), index])
    }
  })
  const shared: SharedEdge[] = []
  for (const [code, pair] of owners) {
    if (pair.length !== 2) continue
    const [a, b] = code.split('-').map(Number)
    const apex = (t: Triangle) => t.find(v => v !== a && v !== b) as number
    const first = apex(triangles[pair[0]])
    const firstLeft = orient2d(points[a], points[b], points[first]) > 0
    const [left, right] = firstLeft ? [pair[0], pair[1]] : [pair[1], pair[0]]
    shared.push({ a, b, c: apex(triangles[left]), d: apex(triangles[right]), left, right })
  }
  return shared.sort((p, q) => p.a - q.a || p.b - q.b)
}

/** The quadrilateral a, d, b, c is strictly convex, so its other diagonal cd lies inside it. */
export const isFlippable = (points: Vec2[], edge: SharedEdge) =>
  orient2d(points[edge.c], points[edge.d], points[edge.a]) * orient2d(points[edge.c], points[edge.d], points[edge.b]) < 0

/** Replace the triangles on ab by the two on cd. */
export function flipEdge(points: Vec2[], triangles: Triangle[], edge: SharedEdge): Triangle[] {
  const next = triangles.filter((_, index) => index !== edge.left && index !== edge.right)
  next.push(orientedTriangle(points, edge.c, edge.d, edge.a), orientedTriangle(points, edge.c, edge.d, edge.b))
  return next
}

/** InCircle of the left triangle abc against the far apex d; positive when ab is illegal. */
export const edgeDeterminant = (points: Vec2[], edge: SharedEdge) =>
  inCircleDet(points[edge.a], points[edge.b], points[edge.c], points[edge.d])

export const illegalEdges = (points: Vec2[], triangles: Triangle[]) =>
  sharedEdges(points, triangles).filter(edge => edgeDeterminant(points, edge) > 1e-12)

export type TriangulationRecord = {
  key: string
  triangles: Triangle[]
  volume: number
  minAngle: number
  /** Fewest flips from the Delaunay triangulation (breadth-first depth in the flip graph). */
  flipDistance: number
}

/** Every triangulation of the point set, by breadth-first search of the flip graph from `seed`. */
export function enumerateTriangulations(points: Vec2[], seed: Triangle[]): TriangulationRecord[] {
  const record = (triangles: Triangle[], flipDistance: number): TriangulationRecord => ({
    key: triangulationKey(triangles),
    triangles,
    volume: liftedVolume(points, triangles),
    minAngle: minimumAngle(points, triangles),
    flipDistance,
  })
  const first = record(seed, 0)
  const all = [first]
  const seen = new Set([first.key])
  for (let head = 0; head < all.length; head++) {
    const current = all[head]
    for (const edge of sharedEdges(points, current.triangles)) {
      if (!isFlippable(points, edge)) continue
      const next = flipEdge(points, current.triangles, edge)
      const key = triangulationKey(next)
      if (seen.has(key)) continue
      seen.add(key)
      all.push(record(next, current.flipDistance + 1))
    }
  }
  return all
}

export type Flip = {
  /** Illegal edge ab, with c on its left and d on its right before the flip. */
  a: number
  b: number
  c: number
  d: number
  /** InCircle(a, b, c, d) > 0. */
  determinant: number
  /** Volume removed from under the lifted surface: determinant / 6. */
  volumeDrop: number
  /** Smallest of the six angles in the quadrilateral before and after. */
  quadMinBefore: number
  quadMinAfter: number
}

export type LawsonPath = { stages: Triangle[][]; flips: Flip[] }

/** Lawson's flip algorithm, always taking the illegal edge whose flip removes the most volume. */
export function lawsonPath(points: Vec2[], start: Triangle[]): LawsonPath {
  const stages = [start]
  const flips: Flip[] = []
  for (let guard = 0; guard < 500; guard++) {
    const current = stages[stages.length - 1]
    let best: SharedEdge | undefined
    let bestDet = 1e-12
    for (const edge of sharedEdges(points, current)) {
      const det = edgeDeterminant(points, edge)
      if (det > bestDet) { best = edge; bestDet = det }
    }
    if (!best) return { stages, flips }
    const [a, b, c, d] = [points[best.a], points[best.b], points[best.c], points[best.d]]
    flips.push({
      a: best.a, b: best.b, c: best.c, d: best.d,
      determinant: bestDet,
      volumeDrop: bestDet / 6,
      quadMinBefore: Math.min(...triangleAngles(a, b, c), ...triangleAngles(a, b, d)),
      quadMinAfter: Math.min(...triangleAngles(c, d, a), ...triangleAngles(c, d, b)),
    })
    stages.push(flipEdge(points, current, best))
  }
  throw new Error('Lawson flips did not terminate')
}

export type SetAnalysis = {
  index: number
  set: PointSet
  points: Vec2[]
  hull: number[]
  /** Euler counts 2n − 2 − h and 3n − 3 − h. */
  triangleCount: number
  edgeCount: number
  delaunay: Triangle[]
  all: TriangulationRecord[]
  delaunayRecord: TriangulationRecord
  /** The triangulation with the largest lifted volume: the highest tent, where the flips start. */
  startRecord: TriangulationRecord
  /** The smallest minimum angle over every triangulation. */
  worstMinAngle: number
  path: LawsonPath
  /** Lifted volume and minimum angle after 0, 1, …, K flips. */
  stageVolumes: number[]
  stageMinAngles: number[]
  paraboloidVolume: number
}

const analyses = new Map<number, SetAnalysis>()

export function analyseSet(index: number): SetAnalysis {
  const cached = analyses.get(index)
  if (cached) return cached
  const set = POINT_SETS[index]
  if (!set) throw new Error(`Unknown point set ${index}`)
  const { points } = set
  const hull = convexHull(points)
  const delaunay = lowerHullTriangles(points)
  const all = enumerateTriangulations(points, delaunay)
  let startRecord = all[0]
  let worstMinAngle = all[0].minAngle
  for (const item of all) {
    if (item.volume > startRecord.volume + 1e-12 || (Math.abs(item.volume - startRecord.volume) <= 1e-12 && item.key < startRecord.key)) startRecord = item
    worstMinAngle = Math.min(worstMinAngle, item.minAngle)
  }
  const path = lawsonPath(points, startRecord.triangles)
  if (path.flips.length < 1) throw new Error(`Point set ${index} starts at its Delaunay triangulation`)
  const analysis: SetAnalysis = {
    index, set, points, hull,
    triangleCount: 2 * points.length - 2 - hull.length,
    edgeCount: 3 * points.length - 3 - hull.length,
    delaunay, all,
    delaunayRecord: all[0],
    startRecord, worstMinAngle, path,
    stageVolumes: path.stages.map(stage => liftedVolume(points, stage)),
    stageMinAngles: path.stages.map(stage => minimumAngle(points, stage)),
    paraboloidVolume: paraboloidVolume(points, hull),
  }
  analyses.set(index, analysis)
  return analysis
}

export type WatchedTriangle = {
  /** Anticlockwise indices of the triangle whose circumcircle and cutting plane are drawn. */
  triangle: Triangle
  circle: Circle
  plane: Plane
  area: number
  /** The vertex across the active edge: inside the circle before the flip, outside after. */
  opposite: number
  oppositePower: number
  oppositeDeterminant: number
}

export type FoldingQuad = {
  flip: Flip
  /** Where the two diagonals cross in the plane. */
  crossing: Vec2
  /** Heights of the reflex crease âb̂ and of the convex crease ĉd̂ above the crossing. */
  upperHeight: number
  lowerHeight: number
  /** Height of the folding surface above the crossing at the current blend. */
  height: number
}

export type ProbeState = {
  q: Vec2
  lifted: Vec3
  /** h = |q − u|² − R² = height of q̂ above the cutting plane. */
  power: number
  planeHeight: number
  /** InCircle(a, b, c, q) for the anticlockwise watched triangle abc; equals −2A·h. */
  determinant: number
  inside: boolean
}

export type LiftState = {
  analysis: SetAnalysis
  fraction: number
  flipCount: number
  /** Index of the flip the timeline is inside, 0 … K − 1. */
  flipIndex: number
  /** 0 = reflex crease still up, 1 = folded down to the convex crease. */
  blend: number
  /** The planar triangulation in force: before the active flip while blend < 0.5, after it otherwise. */
  triangles: Triangle[]
  /** Flips already made in `triangles`, 0 … K. */
  flipsDone: number
  /** Triangles outside the folding quadrilateral. */
  staticTriangles: Triangle[]
  fold: FoldingQuad
  watched: WatchedTriangle
  probe: ProbeState
  volume: number
  minAngle: number
  illegalCount: number
}

const smoothstep = (t: number) => t * t * (3 - 2 * t)

function watch(points: Vec2[], first: [number, number, number], second: [number, number, number]): WatchedTriangle {
  // Each candidate is (edge vertex, edge vertex, apex); the opposite vertex is the other candidate's apex.
  const build = (ids: [number, number, number], opposite: number): WatchedTriangle => {
    const triangle = orientedTriangle(points, ids[0], ids[1], ids[2])
    const [a, b, c] = [points[triangle[0]], points[triangle[1]], points[triangle[2]]]
    const circle = circumcircle(a, b, c)
    return {
      triangle, circle,
      plane: cuttingPlane(a, b, c),
      area: orient2d(a, b, c) / 2,
      opposite,
      oppositePower: power(points[opposite], circle),
      oppositeDeterminant: inCircleDet(a, b, c, points[opposite]),
    }
  }
  const one = build(first, second[2])
  const two = build(second, first[2])
  return one.circle.radius <= two.circle.radius ? one : two
}

/**
 * Timeline: the first half plays every flip but the last in equal parts; the second half plays the last
 * flip alone, so fraction 0.5 is always "one reflex crease left" and fraction 1 is the Delaunay hull.
 */
export function liftState(params: { qx: number; qy: number; pointSet: number }, fraction: number): LiftState {
  const analysis = analyseSet(Math.min(POINT_SETS.length - 1, Math.max(0, Math.round(params.pointSet))))
  const { points, path } = analysis
  const f = Math.min(1, Math.max(0, fraction))
  const flipCount = path.flips.length
  let flipIndex = flipCount - 1
  let local = (f - 0.5) / 0.5
  if (f < 0.5) {
    if (flipCount >= 2) {
      const u = (f / 0.5) * (flipCount - 1)
      flipIndex = Math.min(flipCount - 2, Math.floor(u))
      local = u - flipIndex
    } else {
      local = 0
    }
  }
  const blend = smoothstep(Math.min(1, Math.max(0, local)))
  const flip = path.flips[flipIndex]
  const after = blend >= 0.5
  const flipsDone = flipIndex + (after ? 1 : 0)
  const triangles = path.stages[flipsDone]
  const quad = new Set([flip.a, flip.b, flip.c, flip.d])
  const staticTriangles = path.stages[flipIndex].filter(t => !(quad.has(t[0]) && quad.has(t[1]) && quad.has(t[2])))

  const [a, b, c, d] = [points[flip.a], points[flip.b], points[flip.c], points[flip.d]]
  const t = orient2d(a, c, d) / (orient2d(a, c, d) - orient2d(b, c, d))
  const crossing: Vec2 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
  const upperHeight = liftHeight(a) + t * (liftHeight(b) - liftHeight(a))
  const w = orient2d(c, a, b) / (orient2d(c, a, b) - orient2d(d, a, b))
  const lowerHeight = liftHeight(c) + w * (liftHeight(d) - liftHeight(c))
  const fold: FoldingQuad = { flip, crossing, upperHeight, lowerHeight, height: upperHeight + blend * (lowerHeight - upperHeight) }

  const watched = after
    ? watch(points, [flip.c, flip.d, flip.a], [flip.c, flip.d, flip.b])
    : watch(points, [flip.a, flip.b, flip.c], [flip.a, flip.b, flip.d])

  const q: Vec2 = [params.qx, params.qy]
  const [wa, wb, wc] = [points[watched.triangle[0]], points[watched.triangle[1]], points[watched.triangle[2]]]
  const h = power(q, watched.circle)
  const probe: ProbeState = {
    q,
    lifted: lift(q),
    power: h,
    planeHeight: planeHeight(watched.plane, q),
    determinant: inCircleDet(wa, wb, wc, q),
    inside: h < 0,
  }

  return {
    analysis, fraction: f, flipCount, flipIndex, blend, triangles, flipsDone, staticTriangles, fold, watched, probe,
    volume: analysis.stageVolumes[flipIndex] - blend * flip.volumeDrop,
    minAngle: analysis.stageMinAngles[flipsDone],
    illegalCount: illegalEdges(points, triangles).length,
  }
}
