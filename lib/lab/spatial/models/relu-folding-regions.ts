/**
 * Exact linear-region geometry of small fixed-weight ReLU networks on a two-dimensional input.
 *
 * Conventions and units.
 * - Inputs x = (x₁, x₂) are dimensionless. Every count in this module is taken inside the closed
 *   input window Ω = [−1, 1]², not over the whole plane, unless a function says otherwise.
 * - A network has L hidden layers of n rectifier units each and one linear readout:
 *     h⁰ = x,  zˡ = Wˡ hˡ⁻¹ + bˡ,  hˡ = max(0, zˡ) for l = 1..L,  f(x) = v · hᴸ + c.
 *   Unit j of layer l is "active" where zˡⱼ > 0 and "inactive" where zˡⱼ ≤ 0. Its crease is the
 *   zero set of zˡⱼ. Nothing is trained: every weight is a constant produced by a closed-form
 *   construction or by the seeded generator `mulberry32`.
 * - An activation cell is a maximal set on which every unit keeps its state. Inside one cell every
 *   hˡ is affine in x, so each cell is a convex polygon and f is affine on it.
 * - A linear region is a maximal connected subset of Ω on which f is one affine function
 *   (Montúfar, Pascanu, Cho and Bengio 2014, Section 2.1). Neighbouring cells that carry the same
 *   affine function merge, so linear regions ≤ activation cells.
 * - One hidden layer of n units draws n lines. Lines in general position (no two parallel, no
 *   three through a point) cut the plane into exactly R₁(n) = 1 + n + n(n − 1)/2 regions, and a
 *   convex window that contains every crossing point shows all of them.
 * - Each further layer can cut one existing cell with at most n more lines, so L layers give at
 *   most R₁(n)ᴸ cells. The folding construction reaches (⌈n/2⌉ ⌊n/2⌋)ᴸ⁻¹ R₁(n).
 * - The one-dimensional tent map m(x) = 2 max(0, x) − 4 max(0, x − ½) folds [0, 1] onto itself.
 *   L hidden layers of width 2 compute its L-fold composition, which has 2ᴸ affine pieces on
 *   [0, 1], while one hidden layer of the same 2L units has at most 2L + 1 pieces.
 */

export const TAU = 2 * Math.PI

export type Pt = [number, number]
/** An affine function of the input: value(x) = gx·x₁ + gy·x₂ + g0. */
export type Affine = [number, number, number]
export type Layer = { weights: number[][]; biases: number[] }
export type Network = { layers: Layer[]; readout: number[]; offset: number }

export const MIN_WIDTH = 2
export const MAX_WIDTH = 5
export const MIN_DEPTH = 1
export const MAX_DEPTH = 3
/** Weight-set choices of the Lab. */
export const FOLDED = 0
export const SEEDED = 1
export const ENTRY_FRACTION = 0.3

/**
 * Seeds of the deterministic generator. BASE_SEED was picked so every pair of first-layer creases
 * crosses well inside Ω. DEEP_SEED was picked so the seeded networks' region counts sit at or near
 * the medians of the independent 2,000-draw ensemble of `seededEnsemble`.
 */
export const BASE_SEED = 13161
export const DEEP_SEED = 20263392

/** The closed input window Ω = [−1, 1]², counter-clockwise. */
export const WINDOW: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

/** Mulberry32: a small deterministic 32-bit generator returning values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------------------------
// Counting formulas
// ---------------------------------------------------------------------------------------------

/** R₁(n) = 1 + n + n(n − 1)/2: regions of n lines in general position in the plane. */
export function arrangementBound(units: number): number {
  return 1 + units + (units * (units - 1)) / 2
}

/** Zaslavsky's count Σ_{j=0}^{d} C(n, j) for n hyperplanes in general position in ℝᵈ. */
export function zaslavskyBound(units: number, dimension: number): number {
  let total = 0
  let term = 1
  for (let j = 0; j <= Math.min(dimension, units); j++) {
    total += term
    term = (term * (units - j)) / (j + 1)
  }
  return Math.round(total)
}

/** Upper bound R₁(n)ᴸ on activation cells: every layer cuts each existing cell with at most n lines. */
export function productBound(width: number, depth: number): number {
  return arrangementBound(width) ** depth
}

/** Folds per layer of this module's construction: ⌈n/2⌉ along x₁ and ⌊n/2⌋ along x₂. */
export function foldSplit(width: number): [number, number] {
  return [Math.ceil(width / 2), Math.floor(width / 2)]
}

/** Regions of the folding construction: (⌈n/2⌉ ⌊n/2⌋)ᴸ⁻¹ R₁(n). */
export function foldedRegionCount(width: number, depth: number): number {
  const [px, py] = foldSplit(width)
  return (px * py) ** (depth - 1) * arrangementBound(width)
}

/** Theorem 4 of Montúfar et al. (2014) for equal widths: ⌊n/n₀⌋^{n₀(L−1)} Σ_{j≤n₀} C(n, j). */
export function montufarLowerBound(width: number, depth: number, inputs = 2): number {
  return Math.floor(width / inputs) ** (inputs * (depth - 1)) * zaslavskyBound(width, inputs)
}

/** Fewest units one hidden layer needs before R₁(n) reaches a given region count. */
export function unitsForRegions(regions: number): number {
  let units = 0
  while (arrangementBound(units) < regions) units++
  return units
}

/** Affine pieces of the L-fold tent map on [0, 1]. */
export function sawtoothPieces(depth: number): number {
  return 2 ** depth
}

/** Most affine pieces a one-hidden-layer ReLU network with m units can have on a line. */
export function shallowPieceBound(units: number): number {
  return units + 1
}

// ---------------------------------------------------------------------------------------------
// Fixed weight sets
// ---------------------------------------------------------------------------------------------

export type BaseLayer = {
  /** Unit normals (cos θ, sin θ), signed so that the unit is active on the side the normal points to. */
  normals: Pt[]
  /** Signed distances: unit j is active where normal·x > offset. */
  offsets: number[]
  /** Readout weight of each unit. */
  readout: number[]
}

const cross2 = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0]

/** Crossing point of the lines n₁·x = d₁ and n₂·x = d₂. */
export function lineCrossing(n1: Pt, d1: number, n2: Pt, d2: number): Pt {
  const det = cross2(n1, n2)
  return [(d1 * n2[1] - d2 * n1[1]) / det, (n1[0] * d2 - n2[0] * d1) / det]
}

/**
 * The first-layer arrangement shared by both weight sets: five seeded lines whose ten crossing
 * points all lie inside Ω, so the first n of them show all R₁(n) regions for n = 2..5.
 * The first three lines are oriented so their triangle is the all-active cell, which leaves no cell
 * with every unit inactive once n ≥ 3.
 */
export function baseLayer(seed = BASE_SEED): BaseLayer {
  const rand = mulberry32(seed)
  const slots = [0, 2, 4, 1, 3]
  const normals: Pt[] = []
  const offsets: number[] = []
  for (let i = 0; i < MAX_WIDTH; i++) {
    const angle = ((slots[i] + 0.3 + 0.4 * rand()) * Math.PI) / MAX_WIDTH
    normals.push([Math.cos(angle), Math.sin(angle)])
    offsets.push(0.36 * (2 * rand() - 1))
  }
  const corners = [lineCrossing(normals[0], offsets[0], normals[1], offsets[1]), lineCrossing(normals[1], offsets[1], normals[2], offsets[2]), lineCrossing(normals[0], offsets[0], normals[2], offsets[2])]
  const centre: Pt = [(corners[0][0] + corners[1][0] + corners[2][0]) / 3, (corners[0][1] + corners[1][1] + corners[2][1]) / 3]
  const readout: number[] = []
  for (let i = 0; i < MAX_WIDTH; i++) {
    const side = normals[i][0] * centre[0] + normals[i][1] * centre[1] - offsets[i]
    const flip = i < 3 ? side < 0 : rand() < 0.5
    if (flip) {
      normals[i] = [-normals[i][0], -normals[i][1]]
      offsets[i] = -offsets[i]
    }
    const magnitude = 0.7 + 0.6 * rand()
    readout.push(i % 2 === 0 ? magnitude : -magnitude)
  }
  return { normals, offsets, readout }
}

const BASE = baseLayer()

/** Knots of the p-piece zigzag on [−1, 1]: k₀ = −1 on the window edge, then −1 + 2j/p. */
export function zigzagKnots(pieces: number): number[] {
  return Array.from({ length: pieces }, (_, j) => -1 + (2 * j) / pieces)
}

/** Readout coefficients of the zigzag: Z_p(t) = −1 + Σⱼ cⱼ max(0, t − kⱼ), with c₀ = p and cⱼ = 2p(−1)ʲ. */
export function zigzagCoefficients(pieces: number): number[] {
  return Array.from({ length: pieces }, (_, j) => (j === 0 ? pieces : 2 * pieces * (j % 2 === 0 ? 1 : -1)))
}

/** The p-piece zigzag Z_p: [−1, 1] → [−1, 1], slopes ±p, built from p rectifiers. */
export function zigzag(pieces: number, t: number): number {
  const knots = zigzagKnots(pieces)
  const coefficients = zigzagCoefficients(pieces)
  let value = -1
  for (let j = 0; j < pieces; j++) value += coefficients[j] * Math.max(0, t - knots[j])
  return value
}

/**
 * Seeded square layer for the deeper layers of the seeded weight set: weights uniform on
 * [−√(6/n), √(6/n)] (the He uniform range for fan-in n) and biases uniform on [−½, ½].
 */
export function seededDeepLayer(index: number, width: number, seed = DEEP_SEED): Layer {
  const rand = mulberry32(seed + 1000 * width + index)
  const bound = Math.sqrt(6 / width)
  const weights: number[][] = []
  const biases: number[] = []
  for (let j = 0; j < width; j++) {
    const row: number[] = []
    for (let k = 0; k < width; k++) row.push(bound * (2 * rand() - 1))
    weights.push(row)
    biases.push(rand() - 0.5)
  }
  return { weights, biases }
}

/** Seeded readout for the deeper seeded networks: magnitudes in [0.7, 1.3) with alternating sign. */
export function seededReadout(width: number, seed = DEEP_SEED): number[] {
  const rand = mulberry32(seed + 1000 * width)
  return Array.from({ length: width }, (_, j) => (0.7 + 0.6 * rand()) * (j % 2 === 0 ? 1 : -1))
}

/** The first-layer arrangement as a layer acting on plain inputs. */
function baseAsLayer(width: number): Layer {
  return {
    weights: BASE.normals.slice(0, width).map(normal => [normal[0], normal[1]]),
    biases: BASE.offsets.slice(0, width).map(offset => -offset),
  }
}

/**
 * Build one of the Lab's networks.
 * - FOLDED: L − 1 folding layers, each a ⌈n/2⌉-piece zigzag of the first coordinate and a
 *   ⌊n/2⌋-piece zigzag of the second, followed by the base arrangement applied to the folded
 *   coordinates. The affine map from one layer's rectifiers to the folded coordinates is absorbed
 *   into the next layer's weights, as in Montúfar et al. (2014), Section 3.1.
 * - SEEDED: the base arrangement, then L − 1 seeded square layers and a seeded readout.
 * At depth 1 both are the same network.
 */
export function buildNetwork(weightSet: number, width: number, depth: number, seed = DEEP_SEED): Network {
  const base = baseAsLayer(width)
  if (depth === 1) return { layers: [base], readout: BASE.readout.slice(0, width), offset: 0 }
  if (weightSet === SEEDED) {
    const layers = [base]
    for (let l = 2; l <= depth; l++) layers.push(seededDeepLayer(l, width, seed))
    return { layers, readout: seededReadout(width, seed), offset: 0 }
  }
  const [px, py] = foldSplit(width)
  const knotsX = zigzagKnots(px)
  const knotsY = zigzagKnots(py)
  // (u, v) = M h + (−1, −1): the folded coordinates as an affine function of a folding layer.
  const rowU = [...zigzagCoefficients(px), ...Array.from({ length: py }, () => 0)]
  const rowV = [...Array.from({ length: px }, () => 0), ...zigzagCoefficients(py)]
  const layers: Layer[] = [{
    weights: [...knotsX.map(() => [1, 0]), ...knotsY.map(() => [0, 1])],
    biases: [...knotsX.map(knot => -knot), ...knotsY.map(knot => -knot)],
  }]
  for (let l = 2; l < depth; l++) {
    layers.push({
      weights: [...knotsX.map(() => [...rowU]), ...knotsY.map(() => [...rowV])],
      biases: [...knotsX.map(knot => -1 - knot), ...knotsY.map(knot => -1 - knot)],
    })
  }
  layers.push({
    weights: base.weights.map(([a, b]) => rowU.map((u, k) => a * u + b * rowV[k])),
    biases: base.weights.map(([a, b], j) => base.biases[j] - a - b),
  })
  return { layers, readout: BASE.readout.slice(0, width), offset: 0 }
}

/**
 * The tent-map network on a one-dimensional input (read from x₁; x₂ is ignored): L hidden layers
 * of width 2 whose output on [0, 1] is the L-fold composition of m(x) = 2 max(0, x) − 4 max(0, x − ½).
 */
export function tentNetwork(depth: number): Network {
  const layers: Layer[] = [{ weights: [[1, 0], [1, 0]], biases: [0, -0.5] }]
  for (let l = 2; l <= depth; l++) layers.push({ weights: [[2, -4], [2, -4]], biases: [0, -0.5] })
  return { layers, readout: [2, -4], offset: 0 }
}

/** The tent map m and its L-fold composition, evaluated directly. */
export function tentMap(x: number, depth = 1): number {
  let value = x
  for (let l = 0; l < depth; l++) value = value < 0 || value > 1 ? 0 : value <= 0.5 ? 2 * value : 2 * (1 - value)
  return value
}

/** A one-hidden-layer network on a line with seeded, distinct knots strictly inside (0, 1). */
export function shallowLineNetwork(units: number): Network {
  const rand = mulberry32(DEEP_SEED + 97)
  const weights: number[][] = []
  const biases: number[] = []
  const readout: number[] = []
  for (let j = 0; j < units; j++) {
    const knot = (j + 0.2 + 0.6 * rand()) / units
    weights.push([1, 0])
    biases.push(-knot)
    readout.push((0.5 + rand()) * (j % 2 === 0 ? 1 : -1))
  }
  return { layers: [{ weights, biases }], readout, offset: 0 }
}

// ---------------------------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------------------------

export type Evaluation = {
  value: number
  /** One 0/1 entry per hidden unit, layer by layer. */
  pattern: number[]
  /** The affine function f agrees with at this input. */
  affine: Affine
}

/** Forward pass with the activation pattern and the local affine function. */
export function evaluate(network: Network, point: Pt): Evaluation {
  let hidden: Affine[] = [[1, 0, 0], [0, 1, 0]]
  const pattern: number[] = []
  for (const layer of network.layers) {
    const next: Affine[] = []
    for (let j = 0; j < layer.biases.length; j++) {
      const z: Affine = [0, 0, layer.biases[j]]
      for (let k = 0; k < hidden.length; k++) {
        const w = layer.weights[j][k]
        z[0] += w * hidden[k][0]
        z[1] += w * hidden[k][1]
        z[2] += w * hidden[k][2]
      }
      const active = z[0] * point[0] + z[1] * point[1] + z[2] > 0
      pattern.push(active ? 1 : 0)
      next.push(active ? z : [0, 0, 0])
    }
    hidden = next
  }
  const affine: Affine = [0, 0, network.offset]
  for (let k = 0; k < hidden.length; k++) {
    affine[0] += network.readout[k] * hidden[k][0]
    affine[1] += network.readout[k] * hidden[k][1]
    affine[2] += network.readout[k] * hidden[k][2]
  }
  return { value: affine[0] * point[0] + affine[1] * point[1] + affine[2], pattern, affine }
}

// ---------------------------------------------------------------------------------------------
// Exact partition of the window into activation cells and linear regions
// ---------------------------------------------------------------------------------------------

/** Which unit's crease an edge lies on; layer 0 marks the window boundary. */
export type EdgeLabel = { layer: number; unit: number }
export type Cell = {
  polygon: Pt[]
  /** labels[i] belongs to the edge from polygon[i] to polygon[i + 1]. */
  labels: EdgeLabel[]
  pattern: number[]
  /** f on this cell. */
  affine: Affine
  /** Index of the linear region this cell belongs to. */
  region: number
}
export type Crease = { from: Pt; to: Pt; layer: number; unit: number }
export type Partition = {
  cells: Cell[]
  /** Number of activation cells in Ω. */
  cellCount: number
  /** Number of linear regions of f in Ω. */
  regionCount: number
  /** Shared edges across which f changes slope, labelled by the unit that switches there. */
  creases: Crease[]
  /** Shared edges across which a unit switches but f does not change. */
  silentEdges: number
  /** Interior edges with no partner; zero for a consistent partition. */
  unmatchedEdges: number
  /** Extremes of f over Ω, attained at cell corners. */
  min: number
  max: number
}

const GEOMETRY_EPS = 1e-9
const MATCH_EPS = 1e-8
const AFFINE_EPS = 1e-8

export function polygonArea(polygon: Pt[]): number {
  let twice = 0
  for (let i = 0; i < polygon.length; i++) twice += cross2(polygon[i], polygon[(i + 1) % polygon.length])
  return twice / 2
}

export function polygonCentroid(polygon: Pt[]): Pt {
  let x = 0
  let y = 0
  for (const point of polygon) {
    x += point[0]
    y += point[1]
  }
  return [x / polygon.length, y / polygon.length]
}

const valueAt = (affine: Affine, point: Pt) => affine[0] * point[0] + affine[1] * point[1] + affine[2]

type Piece = { polygon: Pt[]; labels: EdgeLabel[] }

/** Keep the part of a convex polygon on one side of the line z = 0; the cut edge takes `label`. */
function keepSide(piece: Piece, signs: number[], distances: number[], keep: 1 | -1, label: EdgeLabel): Piece | undefined {
  const polygon: Pt[] = []
  const labels: EdgeLabel[] = []
  const count = piece.polygon.length
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    const here = signs[i] * keep
    const there = signs[j] * keep
    if (here >= 0) {
      polygon.push(piece.polygon[i])
      if (there >= 0) labels.push(piece.labels[i])
      else if (here === 0) labels.push(label)
      else {
        labels.push(piece.labels[i])
        const t = distances[i] / (distances[i] - distances[j])
        polygon.push([piece.polygon[i][0] + t * (piece.polygon[j][0] - piece.polygon[i][0]), piece.polygon[i][1] + t * (piece.polygon[j][1] - piece.polygon[i][1])])
        labels.push(label)
      }
    } else if (there > 0) {
      const t = distances[i] / (distances[i] - distances[j])
      polygon.push([piece.polygon[i][0] + t * (piece.polygon[j][0] - piece.polygon[i][0]), piece.polygon[i][1] + t * (piece.polygon[j][1] - piece.polygon[i][1])])
      labels.push(piece.labels[i])
    }
  }
  if (polygon.length < 3 || Math.abs(polygonArea(polygon)) < 1e-18) return undefined
  return { polygon, labels }
}

/** Split a convex piece by the zero line of an affine function. `active` is undefined when the line misses the interior. */
function splitPiece(piece: Piece, z: Affine, label: EdgeLabel): { positive?: Piece; negative?: Piece } {
  const scale = Math.hypot(z[0], z[1])
  if (scale < 1e-12) return z[2] > 1e-12 ? { positive: piece } : { negative: piece }
  const distances = piece.polygon.map(point => valueAt(z, point) / scale)
  const signs = distances.map(distance => (distance > GEOMETRY_EPS ? 1 : distance < -GEOMETRY_EPS ? -1 : 0))
  const anyPositive = signs.some(sign => sign > 0)
  const anyNegative = signs.some(sign => sign < 0)
  if (!anyNegative) return anyPositive ? { positive: piece } : { negative: piece }
  if (!anyPositive) return { negative: piece }
  const positive = keepSide(piece, signs, distances, 1, label)
  const negative = keepSide(piece, signs, distances, -1, label)
  if (!positive) return { negative: piece }
  if (!negative) return { positive: piece }
  return { positive, negative }
}

function sameAffine(a: Affine, b: Affine): boolean {
  return Math.abs(a[0] - b[0]) < AFFINE_EPS && Math.abs(a[1] - b[1]) < AFFINE_EPS && Math.abs(a[2] - b[2]) < AFFINE_EPS
}

/**
 * Partition a convex polygon into the activation cells of a network by cutting it with one
 * crease after another, then merge neighbouring cells that carry the same affine function.
 * The result is exact up to floating-point rounding: no grid is involved.
 */
export function partition(network: Network, domain: Pt[] = WINDOW): Partition {
  type Working = Piece & { hidden: Affine[]; pattern: number[] }
  let working: Working[] = [{
    polygon: domain.map(point => [point[0], point[1]] as Pt),
    labels: domain.map(() => ({ layer: 0, unit: 0 })),
    hidden: [[1, 0, 0], [0, 1, 0]],
    pattern: [],
  }]
  network.layers.forEach((layer, layerIndex) => {
    const next: Working[] = []
    for (const cell of working) {
      const preactivations: Affine[] = layer.biases.map((bias, j) => {
        const z: Affine = [0, 0, bias]
        for (let k = 0; k < cell.hidden.length; k++) {
          const w = layer.weights[j][k]
          z[0] += w * cell.hidden[k][0]
          z[1] += w * cell.hidden[k][1]
          z[2] += w * cell.hidden[k][2]
        }
        return z
      })
      let pieces: (Piece & { states: number[] })[] = [{ polygon: cell.polygon, labels: cell.labels, states: [] }]
      preactivations.forEach((z, unit) => {
        const split: (Piece & { states: number[] })[] = []
        for (const piece of pieces) {
          const { positive, negative } = splitPiece(piece, z, { layer: layerIndex + 1, unit })
          if (positive) split.push({ ...positive, states: [...piece.states, 1] })
          if (negative) split.push({ ...negative, states: [...piece.states, 0] })
        }
        pieces = split
      })
      for (const piece of pieces) {
        next.push({
          polygon: piece.polygon,
          labels: piece.labels,
          hidden: preactivations.map((z, unit) => (piece.states[unit] ? z : [0, 0, 0])),
          pattern: [...cell.pattern, ...piece.states],
        })
      }
    }
    working = next
  })

  const cells: Cell[] = working.map(cell => {
    const affine: Affine = [0, 0, network.offset]
    for (let k = 0; k < cell.hidden.length; k++) {
      affine[0] += network.readout[k] * cell.hidden[k][0]
      affine[1] += network.readout[k] * cell.hidden[k][1]
      affine[2] += network.readout[k] * cell.hidden[k][2]
    }
    return { polygon: cell.polygon, labels: cell.labels, pattern: cell.pattern, affine, region: -1 }
  })

  // Pair up interior edges: both neighbours of a crease segment share its two end points.
  const near = (p: Pt, q: Pt) => Math.abs(p[0] - q[0]) < MATCH_EPS && Math.abs(p[1] - q[1]) < MATCH_EPS
  type Edge = { cell: number; from: Pt; to: Pt; label: EdgeLabel; mx: number; my: number }
  const edges: Edge[] = []
  cells.forEach((cell, index) => {
    for (let i = 0; i < cell.polygon.length; i++) {
      if (cell.labels[i].layer === 0) continue
      const from = cell.polygon[i]
      const to = cell.polygon[(i + 1) % cell.polygon.length]
      edges.push({ cell: index, from, to, label: cell.labels[i], mx: (from[0] + to[0]) / 2, my: (from[1] + to[1]) / 2 })
    }
  })
  edges.sort((a, b) => a.mx - b.mx || a.my - b.my)
  const parent = cells.map((_, index) => index)
  const find = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]]
      index = parent[index]
    }
    return index
  }
  const used = new Array<boolean>(edges.length).fill(false)
  const creases: Crease[] = []
  let silentEdges = 0
  let unmatchedEdges = 0
  for (let i = 0; i < edges.length; i++) {
    if (used[i]) continue
    let partner = -1
    for (let j = i + 1; j < edges.length && edges[j].mx - edges[i].mx < MATCH_EPS; j++) {
      // Neighbours run their shared edge in opposite directions.
      if (!used[j] && edges[j].cell !== edges[i].cell && near(edges[j].from, edges[i].to) && near(edges[j].to, edges[i].from)) {
        partner = j
        break
      }
    }
    if (partner < 0) {
      unmatchedEdges++
      continue
    }
    used[i] = true
    used[partner] = true
    const a = edges[i]
    const b = edges[partner]
    if (sameAffine(cells[a.cell].affine, cells[b.cell].affine)) {
      silentEdges++
      parent[find(a.cell)] = find(b.cell)
    } else {
      const label = a.label.layer <= b.label.layer ? a.label : b.label
      creases.push({ from: a.from, to: a.to, layer: label.layer, unit: label.unit })
    }
  }
  const regionIndex = new Map<number, number>()
  cells.forEach((cell, index) => {
    const root = find(index)
    if (!regionIndex.has(root)) regionIndex.set(root, regionIndex.size)
    cell.region = regionIndex.get(root) as number
  })

  let min = Infinity
  let max = -Infinity
  for (const cell of cells) {
    for (const point of cell.polygon) {
      const value = valueAt(cell.affine, point)
      if (value < min) min = value
      if (value > max) max = value
    }
  }
  return { cells, cellCount: cells.length, regionCount: regionIndex.size, creases, silentEdges, unmatchedEdges, min, max }
}

/** Join crease segments of one unit into polylines, so a renderer draws few long strokes. */
export function chainCreases(creases: Crease[]): { layer: number; unit: number; points: Pt[] }[] {
  const groups = new Map<string, Crease[]>()
  for (const crease of creases) {
    const key = `${crease.layer}:${crease.unit}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)?.push(crease)
  }
  const keyOf = (point: Pt) => `${Math.round(point[0] * 1e6)},${Math.round(point[1] * 1e6)}`
  const chains: { layer: number; unit: number; points: Pt[] }[] = []
  for (const group of groups.values()) {
    const ends = new Map<string, number[]>()
    group.forEach((segment, index) => {
      for (const point of [segment.from, segment.to]) {
        const key = keyOf(point)
        if (!ends.has(key)) ends.set(key, [])
        ends.get(key)?.push(index)
      }
    })
    const taken = new Array<boolean>(group.length).fill(false)
    const extend = (points: Pt[]) => {
      for (;;) {
        const tail = points[points.length - 1]
        const candidates = (ends.get(keyOf(tail)) ?? []).filter(index => !taken[index])
        if (candidates.length !== 1) return
        const segment = group[candidates[0]]
        taken[candidates[0]] = true
        points.push(keyOf(segment.from) === keyOf(tail) ? segment.to : segment.from)
      }
    }
    for (let i = 0; i < group.length; i++) {
      if (taken[i]) continue
      taken[i] = true
      const forward: Pt[] = [group[i].from, group[i].to]
      extend(forward)
      const backward: Pt[] = [group[i].to, group[i].from]
      extend(backward)
      chains.push({ layer: group[i].layer, unit: group[i].unit, points: [...backward.reverse().slice(0, -2), ...forward] })
    }
  }
  return chains
}

// ---------------------------------------------------------------------------------------------
// Exact pieces along a straight cut
// ---------------------------------------------------------------------------------------------

export type Knot = { t: number; point: Pt; value: number; layer: number }
export type Profile = {
  /** Number of affine pieces of f along the segment. */
  pieces: number
  /** Breakpoints where the slope of f changes, labelled by the layer whose unit switches. */
  knots: Knot[]
  /** End points and knots in order, as [t, f] with t ∈ [0, 1] along the segment. */
  curve: [number, number][]
}

/** The affine pieces of f along the segment from `from` to `to`, found by exact interval splitting. */
export function piecesAlong(network: Network, from: Pt, to: Pt): Profile {
  type Span = { t0: number; t1: number; hidden: [number, number][]; cutLayer: number }
  // Each hidden value is slope·t + intercept along the segment.
  let spans: Span[] = [{
    t0: 0,
    t1: 1,
    hidden: [[to[0] - from[0], from[0]], [to[1] - from[1], from[1]]],
    cutLayer: 0,
  }]
  network.layers.forEach((layer, layerIndex) => {
    const next: Span[] = []
    for (const span of spans) {
      const pre: [number, number][] = layer.biases.map((bias, j) => {
        let slope = 0
        let intercept = bias
        for (let k = 0; k < span.hidden.length; k++) {
          slope += layer.weights[j][k] * span.hidden[k][0]
          intercept += layer.weights[j][k] * span.hidden[k][1]
        }
        return [slope, intercept]
      })
      const cuts = [span.t0, span.t1]
      for (const [slope, intercept] of pre) {
        if (Math.abs(slope) < 1e-12) continue
        const root = -intercept / slope
        if (root > span.t0 + GEOMETRY_EPS && root < span.t1 - GEOMETRY_EPS && cuts.every(cut => Math.abs(cut - root) > GEOMETRY_EPS)) cuts.push(root)
      }
      cuts.sort((a, b) => a - b)
      for (let i = 0; i + 1 < cuts.length; i++) {
        const mid = (cuts[i] + cuts[i + 1]) / 2
        next.push({
          t0: cuts[i],
          t1: cuts[i + 1],
          hidden: pre.map(([slope, intercept]) => (slope * mid + intercept > 0 ? [slope, intercept] : [0, 0])),
          cutLayer: i === 0 ? span.cutLayer : layerIndex + 1,
        })
      }
    }
    spans = next
  })
  const lines = spans.map(span => {
    let slope = 0
    let intercept = network.offset
    for (let k = 0; k < span.hidden.length; k++) {
      slope += network.readout[k] * span.hidden[k][0]
      intercept += network.readout[k] * span.hidden[k][1]
    }
    return { slope, intercept }
  })
  const pointAt = (t: number): Pt => [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])]
  const knots: Knot[] = []
  const curve: [number, number][] = [[0, lines[0].intercept]]
  for (let i = 1; i < spans.length; i++) {
    const scale = Math.max(1, Math.abs(lines[i].slope), Math.abs(lines[i - 1].slope))
    if (Math.abs(lines[i].slope - lines[i - 1].slope) < AFFINE_EPS * scale) continue
    const t = spans[i].t0
    const value = lines[i].slope * t + lines[i].intercept
    knots.push({ t, point: pointAt(t), value, layer: spans[i].cutLayer })
    curve.push([t, value])
  }
  const last = lines[lines.length - 1]
  curve.push([1, last.slope + last.intercept])
  return { pieces: knots.length + 1, knots, curve }
}

/** Region counts of the seeded weight set over many draws of its deeper layers and readout. */
export type EnsembleSummary = { draws: number; mean: number; median: number; min: number; max: number; aboveShallowBound: number }

/**
 * Redraw the deeper layers and readout `draws` times (seeds 7919·s for s = 1..draws), keep the
 * first layer fixed, and count the linear regions in Ω exactly each time.
 */
export function seededEnsemble(width: number, depth: number, draws = 2000): EnsembleSummary {
  const counts: number[] = []
  for (let s = 1; s <= draws; s++) counts.push(partition(buildNetwork(SEEDED, width, depth, 7919 * s)).regionCount)
  counts.sort((a, b) => a - b)
  const shallow = arrangementBound(width * depth)
  return {
    draws,
    mean: counts.reduce((sum, count) => sum + count, 0) / draws,
    median: (counts[Math.floor((draws - 1) / 2)] + counts[Math.ceil((draws - 1) / 2)]) / 2,
    min: counts[0],
    max: counts[draws - 1],
    aboveShallowBound: counts.filter(count => count > shallow).length,
  }
}

// ---------------------------------------------------------------------------------------------
// Lab state
// ---------------------------------------------------------------------------------------------

export type ReluControls = {
  /** FOLDED (0) or SEEDED (1). */
  weights: number
  /** Units per hidden layer, 2..5. */
  width: number
  /** Hidden layers, 1..3. */
  depth: number
}

export function normaliseControls(controls: ReluControls): ReluControls {
  return {
    weights: controls.weights >= 0.5 ? SEEDED : FOLDED,
    width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(controls.width))),
    depth: Math.min(MAX_DEPTH, Math.max(MIN_DEPTH, Math.round(controls.depth))),
  }
}

const partitionCache = new Map<string, Partition>()

/** The exact partition of Ω for one Lab configuration (memoised; the weights never change). */
export function labPartition(weights: number, width: number, depth: number): Partition {
  const key = `${depth === 1 ? FOLDED : weights}:${width}:${depth}`
  let cached = partitionCache.get(key)
  if (!cached) {
    cached = partition(buildNetwork(weights, width, depth))
    partitionCache.set(key, cached)
  }
  return cached
}

/** The cut is the horizontal chord x₂ = cutHeight of Ω; the timeline sweeps it from −0.96 to +0.96. */
export const CUT_SPAN = 0.96
export function cutHeight(fraction: number): number {
  return CUT_SPAN * (2 * Math.min(1, Math.max(0, fraction)) - 1)
}

export type ReluState = ReluControls & {
  network: Network
  partition: Partition
  /** Linear regions of f in Ω, counted exactly. */
  regions: number
  /** Activation cells in Ω. */
  cells: number
  /** Hidden units in total, n·L. */
  units: number
  /** Trainable numbers in the network: weights, biases and readout. */
  parameters: number
  /** R₁(n): most regions one layer of n units can make. */
  layerBound: number
  /** R₁(nL): most regions one hidden layer holding all n·L units can make anywhere in the plane. */
  shallowBound: number
  /** R₁(n)ᴸ. */
  productBound: number
  /** (⌈n/2⌉ ⌊n/2⌋)ᴸ⁻¹ R₁(n), the count the folding construction is designed to reach. */
  foldedCount: number
  /** x₂ of the cut. */
  cut: number
  profile: Profile
  /** Most pieces one hidden layer of n·L units can have along a line: nL + 1. */
  shallowPieces: number
  /** Exact region counts in Ω at depths 1..3 for this width, for both weight sets. */
  byDepth: { depth: number; folded: number; seeded: number; shallow: number }[]
  /** Exact region counts at depth 1 for widths 2..5 against R₁(n). */
  byWidth: { width: number; regions: number; bound: number }[]
}

export function parameterCount(width: number, depth: number, inputs = 2): number {
  return width * inputs + width + (depth - 1) * (width * width + width) + width + 1
}

export function reluState(controls: ReluControls, fraction: number): ReluState {
  const { weights, width, depth } = normaliseControls(controls)
  const network = buildNetwork(weights, width, depth)
  const part = labPartition(weights, width, depth)
  const cut = cutHeight(fraction)
  const byDepth = []
  for (let l = MIN_DEPTH; l <= MAX_DEPTH; l++) {
    byDepth.push({
      depth: l,
      folded: labPartition(FOLDED, width, l).regionCount,
      seeded: labPartition(SEEDED, width, l).regionCount,
      shallow: arrangementBound(width * l),
    })
  }
  const byWidth = []
  for (let n = MIN_WIDTH; n <= MAX_WIDTH; n++) {
    byWidth.push({ width: n, regions: labPartition(FOLDED, n, 1).regionCount, bound: arrangementBound(n) })
  }
  return {
    weights,
    width,
    depth,
    network,
    partition: part,
    regions: part.regionCount,
    cells: part.cellCount,
    units: width * depth,
    parameters: parameterCount(width, depth),
    layerBound: arrangementBound(width),
    shallowBound: arrangementBound(width * depth),
    productBound: productBound(width, depth),
    foldedCount: foldedRegionCount(width, depth),
    cut,
    profile: piecesAlong(network, [-1, cut], [1, cut]),
    shallowPieces: shallowPieceBound(width * depth),
    byDepth,
    byWidth,
  }
}
