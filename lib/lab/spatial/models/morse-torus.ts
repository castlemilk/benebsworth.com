import type { Vec3 } from '../types'

/**
 * Morse theory of the height function on a tilted torus of revolution.
 *
 * Conventions
 * - Lengths are in units of the centre-circle radius R, so the surface is fixed by the tube ratio
 *   ρ = r/R with 0 < ρ < 1. Heights are measured from the centre of the torus.
 * - World axes: x right, y up, z toward the viewer. The height function is h = y.
 * - θ runs the long way round the axis and φ the short way round the tube. φ = 0 is the outer
 *   equator, φ = π the inner one, φ = ±π/2 the two circles where the Gaussian curvature vanishes.
 * - The tilt α is the angle between the axis of revolution and the vertical, turned about the
 *   x-axis: α = 0 lies flat, α = π/2 stands upright and faces the viewer. For 0 < α < π/2 the high
 *   side of the ring (θ = π/2) leans away from the viewer.
 * - The Morse index is the number of negative Hessian eigenvalues: 0 minimum, 1 saddle, 2 maximum.
 * - Sublevel sets are closed, M_c = { h ≤ c }: a critical point is passed once c reaches its value.
 */

const TAU = 2 * Math.PI
/** Below this a sine or cosine is treated as an exact zero, so 0° and 90° give exact symmetry. */
const SNAP = 1e-12
const snap = (value: number) => Math.abs(value) < SNAP ? 0 : value
const sin = (angle: number) => snap(Math.sin(angle))
const cos = (angle: number) => snap(Math.cos(angle))

export const radians = (degrees: number) => degrees * Math.PI / 180

/** A point of the torus, in units of R. */
export function torusPoint(theta: number, phi: number, alpha: number, ratio: number): Vec3 {
  const ring = 1 + ratio * cos(phi), tube = ratio * sin(phi)
  return [
    ring * cos(theta),
    ring * sin(theta) * sin(alpha) + tube * cos(alpha),
    -ring * sin(theta) * cos(alpha) + tube * sin(alpha),
  ]
}

/** h(θ, φ) = (1 + ρ cos φ) sin θ sin α + ρ sin φ cos α, the y-coordinate of `torusPoint`. */
export const height = (theta: number, phi: number, alpha: number, ratio: number) =>
  (1 + ratio * cos(phi)) * sin(theta) * sin(alpha) + ratio * sin(phi) * cos(alpha)

/** Gaussian curvature K = cos φ / (ρ (1 + ρ cos φ)) in units of 1/R²: positive outside, negative inside. */
export const gaussianCurvature = (phi: number, ratio: number) => Math.cos(phi) / (ratio * (1 + ratio * Math.cos(phi)))

/** True when the axis is vertical, so that h is constant along the top and bottom circles. */
export const isFlat = (alpha: number) => Math.abs(Math.sin(alpha)) < 1e-9

/**
 * The two saddles sit at the same height, zero, when sin α = ρ. The plane h = 0 is then tangent to
 * the torus at both of them and cuts it in the two Villarceau circles of radius R.
 */
export const saddleTieTilt = (ratio: number) => Math.asin(ratio)
export const isTie = (alpha: number, ratio: number) => !isFlat(alpha) && Math.abs(Math.sin(alpha) - ratio) < 1e-9

export type CriticalKind = 'minimum' | 'saddle' | 'maximum'
export type CriticalPoint = {
  kind: CriticalKind
  /** Morse index: the number of independent directions in which h decreases. */
  index: 0 | 1 | 2
  /** Which side of the tilted ring carries the point: the low side is θ = −π/2, the high side θ = π/2. */
  side: 'low' | 'high'
  theta: number
  phi: number
  /** Critical value h/R. */
  value: number
  /** Gaussian curvature there in units of 1/R²: its sign is the sign of the Hessian determinant. */
  curvature: number
}

/**
 * The four critical points of h for a tilted torus, sorted by height. They are the top and bottom
 * of the two tube circles cut by the vertical plane through the axis, at heights ±sin α ± ρ.
 * Returns [] when the torus lies flat, because the critical set is then two circles.
 */
export function criticalPoints(alpha: number, ratio: number): CriticalPoint[] {
  if (isFlat(alpha)) return []
  const s = isTie(alpha, ratio) ? ratio : Math.sin(alpha), quarter = Math.PI / 2
  const at = (kind: CriticalKind, index: 0 | 1 | 2, side: 'low' | 'high', phi: number, value: number): CriticalPoint =>
    ({ kind, index, side, theta: side === 'low' ? -quarter : quarter, phi, value, curvature: gaussianCurvature(phi, ratio) })
  return [
    at('minimum', 0, 'low', alpha - quarter, -(s + ratio)),
    at('saddle', 1, 'low', alpha + quarter, ratio - s),
    at('saddle', 1, 'high', -alpha - quarter, s - ratio),
    at('maximum', 2, 'high', quarter - alpha, s + ratio),
  ].sort((a, b) => a.value - b.value)
}

export type CriticalCircle = { kind: 'minimum' | 'maximum'; bottIndex: 0 | 1; phi: number; value: number }

/** The Morse–Bott critical set of the flat torus: the bottom circle (Bott index 0) and the top circle (index 1). */
export function criticalCircles(alpha: number, ratio: number): CriticalCircle[] {
  if (!isFlat(alpha)) return []
  return [
    { kind: 'minimum', bottIndex: 0, phi: -Math.PI / 2, value: -ratio },
    { kind: 'maximum', bottIndex: 1, phi: Math.PI / 2, value: ratio },
  ]
}

/**
 * Critical values h/R in rising order: −(sin α + ρ), −|sin α − ρ|, +|sin α − ρ|, sin α + ρ.
 * At α = 0 they pair up into the two critical circles at ∓ρ.
 */
export function criticalValues(alpha: number, ratio: number): [number, number, number, number] {
  const s = isFlat(alpha) ? 0 : isTie(alpha, ratio) ? ratio : Math.sin(alpha), gap = Math.abs(s - ratio)
  return [-(s + ratio), 0 - gap, gap, s + ratio]
}

export type Stage = {
  name: 'nothing' | 'disc' | 'cylinder' | 'torus minus a disc' | 'torus'
  /** Betti numbers (b₀, b₁, b₂) of the sublevel set. */
  betti: [number, number, number]
  euler: number
  /** Connected components of the level set h = c. */
  loops: number
}

/** The sublevel sets of Milnor's torus, in the order the water makes them. */
export const STAGES: Stage[] = [
  { name: 'nothing', betti: [0, 0, 0], euler: 0, loops: 0 },
  { name: 'disc', betti: [1, 0, 0], euler: 1, loops: 1 },
  { name: 'cylinder', betti: [1, 1, 0], euler: 0, loops: 2 },
  { name: 'torus minus a disc', betti: [1, 2, 0], euler: -1, loops: 1 },
  { name: 'torus', betti: [1, 2, 1], euler: 0, loops: 0 },
]

/** Topology of M_c = { h ≤ c } predicted from the critical values alone. */
export function sublevelTopology(level: number, alpha: number, ratio: number): Stage & { passed: number } {
  const passed = criticalValues(alpha, ratio).filter(value => value <= level).length
  return { ...STAGES[passed], passed }
}

/**
 * χ(M_c) as a sum over the critical cells below the water: Σ (−1)^index for a Morse function, and
 * Σ (−1)^index χ(circle) = 0 for the Morse–Bott one.
 */
export function eulerFromCells(level: number, alpha: number, ratio: number) {
  return criticalPoints(alpha, ratio).filter(point => point.value <= level)
    .reduce((sum, point) => sum + (point.index === 1 ? -1 : 1), 0)
}

/**
 * Coefficients of the Morse polynomial Σ t^index, or of the Morse–Bott polynomial
 * Σ t^index (1 + t) when the critical set is two circles. Both equal 1 + 2t + t² here.
 */
export function morsePolynomial(alpha: number, ratio: number): [number, number, number] {
  const poly: [number, number, number] = [0, 0, 0]
  for (const point of criticalPoints(alpha, ratio)) poly[point.index] += 1
  for (const circle of criticalCircles(alpha, ratio)) { poly[circle.bottIndex] += 1; poly[circle.bottIndex + 1] += 1 }
  return poly
}

/** Poincaré polynomial of the torus: Betti numbers (1, 2, 1). */
export const TORUS_BETTI: [number, number, number] = [1, 2, 1]

export type ReebNode = { value: number; kind: CriticalKind | 'two saddles' | 'minimum circle' | 'maximum circle' }
export type ReebGraph = {
  /** `steep`: sin α > ρ. `shallow`: 0 < sin α < ρ. `tie`: sin α = ρ. `flat`: α = 0. */
  regime: 'steep' | 'shallow' | 'tie' | 'flat'
  nodes: ReebNode[]
  /** Pairs of node indices, lower node first. A doubled pair is the loop. */
  edges: [number, number][]
  /** First Betti number of the graph, E − V + 1. */
  cycles: number
}

/**
 * The Reeb graph of h: one point for each connected component of each level set. Generically a
 * loop with a tail at each end. The tails vanish at α = 0 and the loop closes up when sin α = ρ.
 */
export function reebGraph(alpha: number, ratio: number): ReebGraph {
  const [low, lower, upper, high] = criticalValues(alpha, ratio)
  if (isFlat(alpha)) {
    return { regime: 'flat', nodes: [{ value: low, kind: 'minimum circle' }, { value: high, kind: 'maximum circle' }], edges: [[0, 1], [0, 1]], cycles: 1 }
  }
  if (isTie(alpha, ratio)) {
    return { regime: 'tie', nodes: [{ value: low, kind: 'minimum' }, { value: 0, kind: 'two saddles' }, { value: high, kind: 'maximum' }], edges: [[0, 1], [1, 2]], cycles: 0 }
  }
  return {
    regime: Math.sin(alpha) > ratio ? 'steep' : 'shallow',
    nodes: [{ value: low, kind: 'minimum' }, { value: lower, kind: 'saddle' }, { value: upper, kind: 'saddle' }, { value: high, kind: 'maximum' }],
    edges: [[0, 1], [1, 2], [1, 2], [2, 3]], cycles: 1,
  }
}

/** Number of Reeb edges that cross a level: the number of separate shorelines there. */
export const reebCrossings = (graph: ReebGraph, level: number) =>
  graph.edges.filter(([a, b]) => graph.nodes[a].value <= level && level < graph.nodes[b].value).length

/**
 * How the two shorelines of the cylinder stage wind: the short way round the tube when the tilt is
 * steep (sin α > ρ), the long way round the axis when it is shallow or flat.
 */
export const shorelineWinding = (alpha: number, ratio: number): 'tube' | 'axis' | 'none' =>
  isTie(alpha, ratio) ? 'none' : !isFlat(alpha) && Math.sin(alpha) > ratio ? 'tube' : 'axis'

/** Timeline positions of the four critical values, and the head room below the minimum and above the maximum in units of R. */
export const TIMELINE = { knots: [0.1, 0.35, 0.65, 0.9] as const, margin: 0.12 }

/**
 * Water level h/R for a timeline fraction in [0, 1]: piecewise linear, with the minimum, the two
 * saddles and the maximum pinned to 10%, 35%, 65% and 90% so that each named stop stays inside its
 * stage at every tilt.
 */
export function waterLevel(fraction: number, alpha: number, ratio: number) {
  const f = Math.min(1, Math.max(0, fraction))
  const values = criticalValues(alpha, ratio)
  const xs = [0, ...TIMELINE.knots, 1]
  const ys = [values[0] - TIMELINE.margin, ...values, values[3] + TIMELINE.margin]
  let k = 0
  while (k < xs.length - 2 && f > xs[k + 1]) k++
  return snap(ys[k] + (ys[k + 1] - ys[k]) * (f - xs[k]) / (xs[k + 1] - xs[k]))
}

/**
 * A triangulation of the torus on a periodic nTheta × nPhi grid. Vertex (i, j) has index
 * i·nPhi + j. Each grid cell is cut along the diagonal from (i, j) to (i + 1, j + 1).
 */
export type TorusMesh = { nTheta: number; nPhi: number; points: Vec3[]; heights: Float64Array }

export function torusMesh(alpha: number, ratio: number, nTheta = 48, nPhi = 24): TorusMesh {
  const points: Vec3[] = [], heights = new Float64Array(nTheta * nPhi)
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    const point = torusPoint(TAU * i / nTheta, TAU * j / nPhi, alpha, ratio)
    heights[i * nPhi + j] = point[1]
    points.push(point)
  }
  return { nTheta, nPhi, points, heights }
}

/**
 * Heights within this of the water level count as wet. The named stops put the water exactly at the
 * height of a row of mesh vertices (for example c = −sin α at a tilt that is a multiple of 15°), where
 * the two sides of h ≤ c differ only in the last bit of a sine. Without the tolerance the printed
 * V − E + F would depend on the rounding of the host's sine and cosine. With it, a vertex at the
 * level is always wet, as the closed sublevel set h ≤ c requires.
 */
export const TIE = 1e-9
export const isWetHeight = (height: number, level: number) => height <= level + TIE
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

const vertexId = (mesh: TorusMesh, i: number, j: number) =>
  ((i + mesh.nTheta) % mesh.nTheta) * mesh.nPhi + (j + mesh.nPhi) % mesh.nPhi
/** Edge kinds leaving vertex (i, j): 0 along θ, 1 along φ, 2 the cell diagonal. */
const STEP = [[1, 0], [0, 1], [1, 1]] as const

export type WetComplex = {
  vertices: number
  edges: number
  faces: number
  /** V − E + F of the wet subcomplex. */
  euler: number
  betti: [number, number, number]
}

/**
 * The full subcomplex spanned by the mesh vertices with h ≤ level: its vertices, the edges with
 * both ends wet and the triangles with all three corners wet. It is a deformation retract of the
 * piecewise-linear sublevel set, so its Euler characteristic and Betti numbers are those of the
 * submerged surface whenever the level is not within a mesh cell of a critical value. b₀ comes from
 * a union-find over wet edges, b₂ is 1 only for the closed torus, and b₁ = b₀ + b₂ − χ.
 */
export function wetComplex(mesh: TorusMesh, level: number): WetComplex {
  const { nTheta, nPhi, heights } = mesh
  const total = nTheta * nPhi
  const parent = new Int32Array(total)
  for (let k = 0; k < total; k++) parent[k] = k
  const find = (k: number) => {
    while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k] }
    return k
  }
  const wet = (k: number) => isWetHeight(heights[k], level)
  let vertices = 0, edges = 0, faces = 0
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    const a = vertexId(mesh, i, j)
    if (!wet(a)) continue
    vertices++
    const right = vertexId(mesh, i + 1, j), up = vertexId(mesh, i, j + 1), across = vertexId(mesh, i + 1, j + 1)
    for (const b of [right, up, across]) if (wet(b)) { edges++; parent[find(a)] = find(b) }
    if (wet(across)) { if (wet(right)) faces++; if (wet(up)) faces++ }
  }
  let components = 0
  for (let k = 0; k < total; k++) if (wet(k) && find(k) === k) components++
  const euler = vertices - edges + faces, closed = vertices === total ? 1 : 0
  return { vertices, edges, faces, euler, betti: [components, components + closed - euler, closed] }
}

/** Where the mesh edge between vertices a and b pierces the plane h = level. Symmetric in a and b. */
const crossing = (mesh: TorusMesh, a: number, b: number, level: number): Vec3 => {
  const lo = Math.min(a, b), hi = Math.max(a, b)
  const t = clamp01((level - mesh.heights[lo]) / (mesh.heights[hi] - mesh.heights[lo]))
  const p = mesh.points[lo], q = mesh.points[hi]
  return [p[0] + t * (q[0] - p[0]), level, p[2] + t * (q[2] - p[2])]
}

export type ShoreLoop = {
  /** A closed polyline in the plane h = level, first point repeated at the end. */
  points: Vec3[]
  /** Net turns of the loop the long way round the axis and the short way round the tube. */
  winding: [number, number]
}

/**
 * The level set h = level of the triangulated torus, by marching triangles: each triangle with wet
 * and dry corners contributes one segment between its two crossed edges, and segments chain through
 * shared edges into closed loops. Unlike marching squares there is no ambiguous cell.
 */
export function shoreline(mesh: TorusMesh, level: number): ShoreLoop[] {
  const { nTheta, nPhi, heights } = mesh
  const total = nTheta * nPhi
  const wet = (k: number) => isWetHeight(heights[k], level)
  const ends = (edge: number): [number, number, number, number, number] => {
    const kind = edge % 3, a = (edge - kind) / 3, i = Math.floor(a / nPhi), j = a % nPhi
    return [a, vertexId(mesh, i + STEP[kind][0], j + STEP[kind][1]), i, j, kind]
  }
  const crossed = (edge: number) => { const [a, b] = ends(edge); return wet(a) !== wet(b) }
  const edgeId = (i: number, j: number, kind: number) => 3 * vertexId(mesh, i, j) + kind
  /** Triangle 2k is (i,j),(i+1,j),(i+1,j+1); triangle 2k + 1 is (i,j),(i+1,j+1),(i,j+1). */
  const sides = (triangle: number): [number, number, number] => {
    const lower = triangle % 2 === 0, a = (triangle - (lower ? 0 : 1)) / 2, i = Math.floor(a / nPhi), j = a % nPhi
    return lower ? [edgeId(i, j, 0), edgeId(i + 1, j, 1), edgeId(i, j, 2)] : [edgeId(i, j, 2), edgeId(i, j + 1, 0), edgeId(i, j, 1)]
  }
  const faces = (edge: number): [number, number] => {
    const [, , i, j, kind] = ends(edge)
    if (kind === 0) return [2 * vertexId(mesh, i, j), 2 * vertexId(mesh, i, j - 1) + 1]
    if (kind === 1) return [2 * vertexId(mesh, i, j) + 1, 2 * vertexId(mesh, i - 1, j)]
    return [2 * vertexId(mesh, i, j), 2 * vertexId(mesh, i, j) + 1]
  }
  const wrap = (delta: number, period: number) => delta - period * Math.round(delta / period)
  const visited = new Uint8Array(3 * total)
  const loops: ShoreLoop[] = []
  for (let start = 0; start < 3 * total; start++) {
    if (visited[start] || !crossed(start)) continue
    const points: Vec3[] = []
    let edge = start, face = faces(start)[0], turnsTheta = 0, turnsPhi = 0, lastU = 0, lastV = 0
    for (let step = 0; step <= 3 * total; step++) {
      const [a, b, i, j, kind] = ends(edge)
      const t = clamp01((level - heights[a]) / (heights[b] - heights[a]))
      const u = i + t * STEP[kind][0], v = j + t * STEP[kind][1]
      if (step > 0) { turnsTheta += wrap(u - lastU, nTheta); turnsPhi += wrap(v - lastV, nPhi) }
      lastU = u; lastV = v
      points.push(crossing(mesh, a, b, level))
      if (step > 0 && edge === start) break
      visited[edge] = 1
      const next = sides(face).find(side => side !== edge && crossed(side))
      if (next === undefined) break
      const [first, second] = faces(next)
      face = first === face ? second : first
      edge = next
    }
    // Adding zero turns a negative zero into a plain one.
    loops.push({ points, winding: [Math.round(turnsTheta / nTheta) + 0, Math.round(turnsPhi / nPhi) + 0] })
  }
  return loops
}

export type SplitMesh = {
  /** Points where mesh edges pierce the water plane. Their indices follow the mesh vertices. */
  cuts: Vec3[]
  /** Index triples into [...mesh.points, ...cuts] for the surface below and above the plane. */
  wet: number[]
  dry: number[]
}

/** Cut the triangulated torus exactly along the plane h = level into a wet and a dry surface. */
export function splitMesh(mesh: TorusMesh, level: number): SplitMesh {
  const { nTheta, nPhi, heights } = mesh
  const base = nTheta * nPhi
  const cuts: Vec3[] = [], wet: number[] = [], dry: number[] = []
  const cutIndex = new Map<number, number>()
  const isWet = (k: number) => isWetHeight(heights[k], level)
  const cut = (a: number, b: number) => {
    const key = a < b ? a * base + b : b * base + a
    let index = cutIndex.get(key)
    if (index === undefined) {
      index = base + cuts.length
      cuts.push(crossing(mesh, a, b, level))
      cutIndex.set(key, index)
    }
    return index
  }
  const add = (a: number, b: number, c: number) => {
    const below = Number(isWet(a)) + Number(isWet(b)) + Number(isWet(c))
    if (below === 3) { wet.push(a, b, c); return }
    if (below === 0) { dry.push(a, b, c); return }
    // Rotate so that `apex` is the corner on its own side of the plane.
    const lone = below === 1
    const [apex, left, right] = isWet(a) === lone ? [a, b, c] : isWet(b) === lone ? [b, c, a] : [c, a, b]
    const p = cut(apex, left), q = cut(apex, right)
    const tip = lone ? wet : dry, rest = lone ? dry : wet
    tip.push(apex, p, q)
    rest.push(p, left, right, p, right, q)
  }
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    const a = vertexId(mesh, i, j), right = vertexId(mesh, i + 1, j), up = vertexId(mesh, i, j + 1), across = vertexId(mesh, i + 1, j + 1)
    add(a, right, across)
    add(a, across, up)
  }
  return { cuts, wet, dry }
}

/**
 * Cut a path of mesh vertices at the water plane into wet and dry runs. A closed path (first index
 * repeated at the end) has its first and last runs joined when they lie on the same side.
 */
export function clipPath(mesh: TorusMesh, ids: number[], level: number): { wet: Vec3[][]; dry: Vec3[][] } {
  const isWet = (k: number) => isWetHeight(mesh.heights[k], level)
  const runs: { wet: boolean; points: Vec3[] }[] = [{ wet: isWet(ids[0]), points: [mesh.points[ids[0]]] }]
  for (let n = 1; n < ids.length; n++) {
    const a = ids[n - 1], b = ids[n]
    let run = runs[runs.length - 1]
    if (isWet(a) !== isWet(b)) {
      const point = crossing(mesh, a, b, level)
      run.points.push(point)
      run = { wet: isWet(b), points: [point] }
      runs.push(run)
    }
    run.points.push(mesh.points[b])
  }
  if (runs.length > 1 && ids[0] === ids[ids.length - 1] && runs[0].wet === runs[runs.length - 1].wet) {
    const tail = runs.pop()!
    runs[0] = { wet: tail.wet, points: [...tail.points, ...runs[0].points.slice(1)] }
  }
  return { wet: runs.filter(run => run.wet).map(run => run.points), dry: runs.filter(run => !run.wet).map(run => run.points) }
}

/** Vertex indices of the closed grid circle at fixed tube angle index j (the long way round). */
export const ringPath = (mesh: TorusMesh, j: number) => Array.from({ length: mesh.nTheta + 1 }, (_, i) => vertexId(mesh, i, j))
/** Vertex indices of the closed grid circle at fixed axis angle index i (the short way round). */
export const tubePath = (mesh: TorusMesh, i: number) => Array.from({ length: mesh.nPhi + 1 }, (_, j) => vertexId(mesh, i, j))
