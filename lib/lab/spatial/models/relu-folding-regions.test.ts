import { describe, expect, it } from 'vitest'
import {
  BASE_SEED,
  CUT_SPAN,
  DEEP_SEED,
  ENTRY_FRACTION,
  FOLDED,
  MAX_DEPTH,
  MAX_WIDTH,
  MIN_DEPTH,
  MIN_WIDTH,
  SEEDED,
  WINDOW,
  arrangementBound,
  baseLayer,
  buildNetwork,
  chainCreases,
  cutHeight,
  evaluate,
  foldSplit,
  foldedRegionCount,
  labPartition,
  lineCrossing,
  montufarLowerBound,
  mulberry32,
  normaliseControls,
  parameterCount,
  partition,
  piecesAlong,
  polygonArea,
  polygonCentroid,
  productBound,
  reluState,
  sawtoothPieces,
  seededDeepLayer,
  seededEnsemble,
  shallowLineNetwork,
  shallowPieceBound,
  tentMap,
  tentNetwork,
  unitsForRegions,
  zaslavskyBound,
  zigzag,
  zigzagCoefficients,
  zigzagKnots,
  type Network,
  type Pt,
} from './relu-folding-regions'

const widths = Array.from({ length: MAX_WIDTH - MIN_WIDTH + 1 }, (_, i) => MIN_WIDTH + i)
const depths = Array.from({ length: MAX_DEPTH - MIN_DEPTH + 1 }, (_, i) => MIN_DEPTH + i)
const choose = (n: number, k: number) => {
  let value = 1
  for (let i = 0; i < k; i++) value = (value * (n - i)) / (i + 1)
  return Math.round(value)
}

/**
 * A plain numeric forward pass written separately from the model: it returns the output and the
 * activation pattern packed into an integer, and shares no code with `evaluate` or `partition`.
 */
function forward(network: Network, x: number, y: number): { value: number; bits: number } {
  let hidden = [x, y]
  let bits = 0
  let bit = 1
  for (const layer of network.layers) {
    const next: number[] = []
    for (let j = 0; j < layer.biases.length; j++) {
      let z = layer.biases[j]
      for (let k = 0; k < hidden.length; k++) z += layer.weights[j][k] * hidden[k]
      if (z > 0) bits += bit
      next.push(z > 0 ? z : 0)
      bit *= 2
    }
    hidden = next
  }
  let value = network.offset
  for (let k = 0; k < hidden.length; k++) value += network.readout[k] * hidden[k]
  return { value, bits }
}

/**
 * Independent counts on a fine grid of sample points.
 * - Activation cells: distinct activation patterns. Each pattern owns one convex cell, so the grid
 *   can only miss cells, never invent them.
 * - Linear regions: join two patterns when neighbouring samples carry them and their local affine
 *   functions, measured by finite differences of the plain forward pass, agree.
 */
function gridCounts(network: Network, samples: number): { cells: number; regions: number } {
  const at = (i: number) => -1 + (2 * (i + 0.5)) / samples
  const ids = new Int32Array(samples * samples)
  const index = new Map<number, number>()
  const affines: [number, number, number][] = []
  const h = 1e-7
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < samples; j++) {
      const x = at(i)
      const y = at(j)
      const here = forward(network, x, y)
      let id = index.get(here.bits)
      if (id === undefined) {
        id = index.size
        index.set(here.bits, id)
        const gx = (forward(network, x + h, y).value - forward(network, x - h, y).value) / (2 * h)
        const gy = (forward(network, x, y + h).value - forward(network, x, y - h).value) / (2 * h)
        affines.push([gx, gy, here.value - gx * x - gy * y])
      }
      ids[i * samples + j] = id
    }
  }
  const parent = affines.map((_, id) => id)
  const find = (id: number): number => {
    while (parent[id] !== id) {
      parent[id] = parent[parent[id]]
      id = parent[id]
    }
    return id
  }
  const same = (a: number, b: number) => affines[a].every((value, k) => Math.abs(value - affines[b][k]) < 1e-5)
  const join = (a: number, b: number) => {
    if (a !== b && find(a) !== find(b) && same(a, b)) parent[find(a)] = find(b)
  }
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < samples; j++) {
      const here = ids[i * samples + j]
      if (i + 1 < samples) join(here, ids[(i + 1) * samples + j])
      if (j + 1 < samples) join(here, ids[i * samples + j + 1])
    }
  }
  return { cells: index.size, regions: new Set(affines.map((_, id) => find(id))).size }
}

describe('counting formulas', () => {
  it('counts the regions of n lines in general position as 1 + n + n(n − 1)/2', () => {
    expect([0, 1, 2, 3, 4, 5, 8, 12, 15, 16, 20].map(arrangementBound)).toEqual([1, 2, 4, 7, 11, 16, 37, 79, 121, 137, 211])
    // Each new line crosses the n − 1 old ones and so is cut into n pieces, each splitting one region.
    for (let n = 1; n <= 40; n++) expect(arrangementBound(n) - arrangementBound(n - 1)).toBe(n)
    for (let n = 0; n <= 40; n++) expect(arrangementBound(n)).toBe(choose(n, 0) + choose(n, 1) + choose(n, 2))
  })

  it('agrees with Zaslavsky’s sum of binomials in one, two and three dimensions', () => {
    for (let n = 0; n <= 30; n++) {
      expect(zaslavskyBound(n, 1)).toBe(n + 1)
      expect(zaslavskyBound(n, 2)).toBe(arrangementBound(n))
      expect(zaslavskyBound(n, 3)).toBe(choose(n, 0) + choose(n, 1) + choose(n, 2) + choose(n, 3))
    }
    // With fewer hyperplanes than dimensions every sign pattern occurs: 2ⁿ regions.
    expect(zaslavskyBound(3, 5)).toBe(8)
  })

  it('pins the depth comparison the essay quotes for width 4', () => {
    expect([1, 2, 3, 4, 5].map(depth => foldedRegionCount(4, depth))).toEqual([11, 44, 176, 704, 2816])
    expect([1, 2, 3, 4, 5].map(depth => arrangementBound(4 * depth))).toEqual([11, 37, 79, 137, 211])
    expect([1, 2, 3].map(depth => productBound(4, depth))).toEqual([11, 121, 1331])
    expect([1, 2, 3, 4, 5].map(depth => montufarLowerBound(4, depth))).toEqual([11, 44, 176, 704, 2816])
    // One layer needs 19 units to reach 176 regions and 75 to reach 2816.
    expect(unitsForRegions(176)).toBe(19)
    expect(arrangementBound(18)).toBe(172)
    expect(arrangementBound(19)).toBe(191)
    expect(unitsForRegions(2816)).toBe(75)
    expect(arrangementBound(74)).toBe(2776)
    expect(arrangementBound(75)).toBe(2851)
    expect(unitsForRegions(1)).toBe(0)
  })

  it('splits odd widths unevenly, which beats Theorem 4’s floor for odd n and matches it for even n', () => {
    expect(widths.map(foldSplit)).toEqual([[1, 1], [2, 1], [2, 2], [3, 2]])
    for (const width of widths) {
      for (const depth of depths) {
        const ours = foldedRegionCount(width, depth)
        const theorem = montufarLowerBound(width, depth)
        if (width % 2 === 0) expect(ours).toBe(theorem)
        else expect(ours).toBeGreaterThanOrEqual(theorem)
        expect(ours).toBeLessThanOrEqual(productBound(width, depth))
      }
    }
    expect(foldedRegionCount(5, 3)).toBe(576)
    expect(montufarLowerBound(5, 3)).toBe(256)
    expect(montufarLowerBound(6, 3, 3)).toBe(2 ** 6 * (1 + 6 + 15 + 20))
  })

  it('counts weights, biases and readout', () => {
    expect(parameterCount(4, 3)).toBe(57)
    expect(parameterCount(12, 1)).toBe(49)
    expect(parameterCount(4, 1)).toBe(17)
    expect(parameterCount(2, 10, 1)).toBe(2 + 2 + 9 * 6 + 3)
  })
})

describe('seeded generator and the first-layer arrangement', () => {
  it('is deterministic', () => {
    const a = mulberry32(BASE_SEED)
    const b = mulberry32(BASE_SEED)
    const first = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(first)
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
    expect(JSON.stringify(baseLayer())).toBe(JSON.stringify(baseLayer()))
    expect(JSON.stringify(seededDeepLayer(2, 4))).toBe(JSON.stringify(seededDeepLayer(2, 4)))
    expect(JSON.stringify(buildNetwork(SEEDED, 4, 3))).toBe(JSON.stringify(buildNetwork(SEEDED, 4, 3, DEEP_SEED)))
  })

  it('places five unit-normal lines in general position with all ten crossings inside the window', () => {
    const base = baseLayer()
    expect(base.normals).toHaveLength(MAX_WIDTH)
    for (const normal of base.normals) expect(Math.hypot(normal[0], normal[1])).toBeCloseTo(1, 14)
    const crossings: Pt[] = []
    for (let i = 0; i < MAX_WIDTH; i++) {
      for (let j = i + 1; j < MAX_WIDTH; j++) {
        // No two lines are close to parallel.
        expect(Math.abs(base.normals[i][0] * base.normals[j][1] - base.normals[i][1] * base.normals[j][0])).toBeGreaterThan(0.25)
        const point = lineCrossing(base.normals[i], base.offsets[i], base.normals[j], base.offsets[j])
        expect(base.normals[i][0] * point[0] + base.normals[i][1] * point[1]).toBeCloseTo(base.offsets[i], 12)
        expect(base.normals[j][0] * point[0] + base.normals[j][1] * point[1]).toBeCloseTo(base.offsets[j], 12)
        expect(Math.max(Math.abs(point[0]), Math.abs(point[1]))).toBeLessThan(0.7)
        crossings.push(point)
      }
    }
    expect(crossings).toHaveLength(10)
    // No three lines pass through one point: the ten crossings are well separated.
    for (let a = 0; a < crossings.length; a++) {
      for (let b = a + 1; b < crossings.length; b++) {
        expect(Math.hypot(crossings[a][0] - crossings[b][0], crossings[a][1] - crossings[b][1])).toBeGreaterThan(0.05)
      }
    }
    for (const weight of base.readout) expect(Math.abs(weight)).toBeGreaterThanOrEqual(0.7)
  })

  it('orients the first three lines so their triangle is the all-active cell', () => {
    const base = baseLayer()
    const corners = [[0, 1], [1, 2], [0, 2]].map(([i, j]) => lineCrossing(base.normals[i], base.offsets[i], base.normals[j], base.offsets[j]))
    const centre: Pt = [(corners[0][0] + corners[1][0] + corners[2][0]) / 3, (corners[0][1] + corners[1][1] + corners[2][1]) / 3]
    expect(evaluate(buildNetwork(FOLDED, 3, 1), centre).pattern).toEqual([1, 1, 1])
    // Hence no cell has every unit inactive once n ≥ 3; with n = 2 exactly one wedge does.
    expect(labPartition(FOLDED, 2, 1).cells.filter(cell => cell.pattern.every(state => state === 0))).toHaveLength(1)
    for (const width of [3, 4, 5]) {
      expect(labPartition(FOLDED, width, 1).cells.some(cell => cell.pattern.every(state => state === 0))).toBe(false)
    }
  })
})

describe('one hidden layer: the line-arrangement count', () => {
  it('attains 1 + n + n(n − 1)/2 inside the window for n = 2..5, by three independent counts', () => {
    const base = baseLayer()
    for (const width of widths) {
      const network = buildNetwork(SEEDED, width, 1)
      const part = partition(network)
      // (a) exact polygon splitting
      expect(part.regionCount).toBe(arrangementBound(width))
      expect(part.cellCount).toBe(arrangementBound(width))
      expect(part.silentEdges).toBe(0)
      expect(part.unmatchedEdges).toBe(0)
      // (b) Euler count for a convex window: 1 + lines through it + crossing points inside it
      let crossingsInside = 0
      for (let i = 0; i < width; i++) {
        for (let j = i + 1; j < width; j++) {
          const point = lineCrossing(base.normals[i], base.offsets[i], base.normals[j], base.offsets[j])
          if (Math.abs(point[0]) < 1 && Math.abs(point[1]) < 1) crossingsInside++
        }
      }
      let linesThrough = 0
      for (let i = 0; i < width; i++) {
        const sides = WINDOW.map(corner => Math.sign(base.normals[i][0] * corner[0] + base.normals[i][1] * corner[1] - base.offsets[i]))
        if (sides.includes(1) && sides.includes(-1)) linesThrough++
      }
      expect(1 + linesThrough + crossingsInside).toBe(arrangementBound(width))
      // (c) distinct activation patterns on a 600 × 600 grid
      expect(gridCounts(network, 600)).toEqual({ cells: arrangementBound(width), regions: arrangementBound(width) })
    }
    expect(widths.map(width => labPartition(FOLDED, width, 1).regionCount)).toEqual([4, 7, 11, 16])
  })

  it('is the same network for both weight sets at depth 1', () => {
    for (const width of widths) {
      expect(JSON.stringify(buildNetwork(FOLDED, width, 1))).toBe(JSON.stringify(buildNetwork(SEEDED, width, 1)))
    }
  })

  it('loses regions when a crossing point leaves the window', () => {
    // Two lines crossing outside Ω leave three visible regions, not four.
    const network: Network = { layers: [{ weights: [[1, 0], [1, 0.1]], biases: [0.2, -0.2] }], readout: [1, -1], offset: 0 }
    expect(lineCrossing([1, 0], -0.2, [1, 0.1], 0.2)[1]).toBeCloseTo(4, 12)
    expect(partition(network).regionCount).toBe(3)
    // Parallel creases never cross: n + 1 regions.
    const stripes: Network = { layers: [{ weights: [[1, 0], [1, 0], [1, 0]], biases: [0.5, 0, -0.5] }], readout: [1, -2, 1], offset: 0 }
    expect(partition(stripes).regionCount).toBe(4)
  })
})

describe('exact partition', () => {
  it('tiles the window with convex cells that agree with the forward pass', () => {
    for (const weights of [FOLDED, SEEDED]) {
      for (const width of widths) {
        for (const depth of depths) {
          const network = buildNetwork(weights, width, depth)
          const part = labPartition(weights, width, depth)
          let area = 0
          for (const cell of part.cells) {
            const signedArea = polygonArea(cell.polygon)
            expect(signedArea).toBeGreaterThan(0)
            area += signedArea
            for (let i = 0; i < cell.polygon.length; i++) {
              const a = cell.polygon[i]
              const b = cell.polygon[(i + 1) % cell.polygon.length]
              const c = cell.polygon[(i + 2) % cell.polygon.length]
              expect((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])).toBeGreaterThan(-1e-9)
            }
            const centre = polygonCentroid(cell.polygon)
            const forward = evaluate(network, centre)
            expect(forward.pattern).toEqual(cell.pattern)
            for (let k = 0; k < 3; k++) expect(forward.affine[k]).toBeCloseTo(cell.affine[k], 9)
          }
          expect(area).toBeCloseTo(4, 9)
          expect(part.unmatchedEdges).toBe(0)
          expect(part.cellCount).toBeLessThanOrEqual(productBound(width, depth))
          expect(part.regionCount).toBeLessThanOrEqual(part.cellCount)
          expect(new Set(part.cells.map(cell => cell.pattern.join(''))).size).toBe(part.cellCount)
          expect(new Set(part.cells.map(cell => cell.region)).size).toBe(part.regionCount)
        }
      }
    }
  })

  it('matches the grid enumeration of activation patterns and of linear regions', () => {
    for (const [weights, width, depth, samples] of [
      [FOLDED, 4, 2, 800],
      [FOLDED, 4, 3, 1600],
      [FOLDED, 3, 3, 800],
      [SEEDED, 4, 2, 1200],
      [SEEDED, 4, 3, 1600],
      [SEEDED, 3, 3, 3000],
    ] as const) {
      const network = buildNetwork(weights, width, depth)
      const part = labPartition(weights, width, depth)
      expect(gridCounts(network, samples)).toEqual({ cells: part.cellCount, regions: part.regionCount })
    }
  })

  it('merges cells that carry one affine function into one linear region', () => {
    // Seeded 3 × 3: 24 activation cells, 21 linear regions.
    const part = labPartition(SEEDED, 3, 3)
    expect(part.cellCount).toBe(24)
    expect(part.regionCount).toBe(21)
    expect(part.silentEdges).toBeGreaterThan(0)
    // Region counts say nothing about size: the smallest seeded cells are far below what a screen shows.
    expect(Math.min(...part.cells.map(cell => polygonArea(cell.polygon)))).toBeLessThan(2e-6)
    const smallestSeeded = Math.min(...labPartition(SEEDED, 4, 3).cells.map(cell => polygonArea(cell.polygon)))
    expect(smallestSeeded).toBeCloseTo(5.85e-5, 6)
    // The essay: area 0.00006, under a 60,000th of the window of area 4 (4 / 5.85e-5 ≈ 68,000).
    expect(smallestSeeded.toFixed(5)).toBe('0.00006')
    expect(4 / smallestSeeded).toBeGreaterThan(60000)
    expect(Math.min(...labPartition(FOLDED, 4, 3).cells.map(cell => polygonArea(cell.polygon)))).toBeCloseTo(2.61e-3, 5)
    // A hand-made case: f = max(0, h₁ + h₂) + max(0, h₁ − h₂) with h = max(0, x) equals 2x₁ on
    // both sides of the first-layer crease x₂ = 0 wherever x₁ > |x₂|, so that stretch of crease is
    // silent. Five activation cells, four linear regions.
    const network: Network = {
      layers: [
        { weights: [[1, 0], [0, 1]], biases: [0, 0] },
        { weights: [[1, 1], [1, -1]], biases: [0, 0] },
      ],
      readout: [1, 1],
      offset: 0,
    }
    const merged = partition(network)
    expect(merged.cellCount).toBeGreaterThan(merged.regionCount)
    expect([merged.cellCount, merged.regionCount, merged.silentEdges]).toEqual([5, 4, 1])
    expect(gridCounts(network, 400)).toEqual({ cells: 5, regions: 4 })
    expect(evaluate(network, [0.6, 0.3]).affine).toEqual([2, 0, 0])
    expect(evaluate(network, [0.6, -0.3]).affine).toEqual([2, 0, 0])
  })

  it('chains every crease segment into polylines without losing or inventing one', () => {
    for (const [weights, width, depth] of [[FOLDED, 4, 3], [FOLDED, 5, 2], [SEEDED, 4, 3], [FOLDED, 4, 1]] as const) {
      const part = labPartition(weights, width, depth)
      const chains = chainCreases(part.creases)
      expect(chains.reduce((sum, chain) => sum + chain.points.length - 1, 0)).toBe(part.creases.length)
      expect(chains.length).toBeLessThan(part.creases.length)
      for (const chain of chains) {
        expect(chain.layer).toBeGreaterThanOrEqual(1)
        expect(chain.layer).toBeLessThanOrEqual(depth)
        expect(chain.points.length).toBeGreaterThanOrEqual(2)
      }
    }
    // One layer of four lines: four straight chains.
    expect(chainCreases(labPartition(FOLDED, 4, 1).creases)).toHaveLength(4)
  })
})

describe('the folding construction', () => {
  it('builds a zigzag from p rectifiers that folds [−1, 1] onto itself p times', () => {
    expect(zigzagKnots(2)).toEqual([-1, 0])
    expect(zigzagCoefficients(2)).toEqual([2, -4])
    expect(zigzagCoefficients(3)).toEqual([3, -6, 6])
    for (const pieces of [1, 2, 3, 4]) {
      for (let j = 0; j <= pieces; j++) expect(zigzag(pieces, -1 + (2 * j) / pieces)).toBeCloseTo(j % 2 === 0 ? -1 : 1, 12)
      for (let i = 0; i <= 200; i++) {
        const t = -1 + i / 100
        const value = zigzag(pieces, t)
        expect(Math.abs(value)).toBeLessThanOrEqual(1 + 1e-12)
        // Slope ±p everywhere.
        if (i < 200) expect(Math.abs(zigzag(pieces, t + 1e-6) - value)).toBeLessThanOrEqual(pieces * 1e-6 + 1e-12)
      }
    }
    expect(zigzag(1, 0.37)).toBeCloseTo(0.37, 12)
    expect(zigzag(2, 0.25)).toBeCloseTo(1 - 2 * 0.25, 12)
    expect(zigzag(2, -0.25)).toBeCloseTo(1 - 2 * 0.25, 12)
  })

  it('computes the last layer’s function on the folded coordinates', () => {
    const rand = mulberry32(7)
    for (const width of widths) {
      const [px, py] = foldSplit(width)
      const flat = buildNetwork(FOLDED, width, 1)
      for (const depth of [2, 3]) {
        const folded = buildNetwork(FOLDED, width, depth)
        for (let trial = 0; trial < 200; trial++) {
          const point: Pt = [2 * rand() - 1, 2 * rand() - 1]
          let u = point[0]
          let v = point[1]
          for (let l = 1; l < depth; l++) {
            u = zigzag(px, u)
            v = zigzag(py, v)
          }
          expect(evaluate(folded, point).value).toBeCloseTo(evaluate(flat, [u, v]).value, 10)
        }
      }
    }
  })

  it('reaches (⌈n/2⌉⌊n/2⌋)ᴸ⁻¹ R₁(n) regions exactly, with no merged cells', () => {
    for (const width of widths) {
      for (const depth of depths) {
        const part = labPartition(FOLDED, width, depth)
        expect(part.regionCount).toBe(foldedRegionCount(width, depth))
        expect(part.cellCount).toBe(part.regionCount)
        expect(part.silentEdges).toBe(0)
      }
    }
    expect(widths.map(width => depths.map(depth => labPartition(FOLDED, width, depth).regionCount))).toEqual([
      [4, 4, 4],
      [7, 14, 28],
      [11, 44, 176],
      [16, 96, 576],
    ])
  })

  it('pins the worked example: four mirrored inputs share one output', () => {
    const one = buildNetwork(FOLDED, 4, 1)
    const two = buildNetwork(FOLDED, 4, 2)
    expect(zigzag(2, 0.3)).toBeCloseTo(0.4, 12)
    expect(zigzag(2, -0.6)).toBeCloseTo(-0.2, 12)
    const folded = evaluate(one, [0.4, -0.2]).value
    expect(folded).toBeCloseTo(-0.0469, 4)
    for (const point of [[0.3, -0.6], [-0.3, -0.6], [0.3, 0.6], [-0.3, 0.6]] as Pt[]) {
      expect(evaluate(two, point).value).toBeCloseTo(folded, 10)
    }
    // Four different activation patterns, one value.
    expect(new Set([[0.3, -0.6], [-0.3, -0.6], [0.3, 0.6], [-0.3, 0.6]].map(point => evaluate(two, point as Pt).pattern.join(''))).size).toBe(4)
  })

  it('has no facet that could merge with its mirror image at widths 3 to 5', () => {
    // A facet merges across a fold line only if its gradient has no component across that line.
    for (const width of [3, 4, 5]) {
      const cells = labPartition(FOLDED, width, 1).cells
      expect(Math.min(...cells.map(cell => Math.min(Math.abs(cell.affine[0]), Math.abs(cell.affine[1]))))).toBeGreaterThan(0.03)
    }
    // Width 2 keeps one all-off cell where f is constant.
    expect(labPartition(FOLDED, 2, 1).cells.filter(cell => Math.hypot(cell.affine[0], cell.affine[1]) < 1e-9)).toHaveLength(1)
  })

  it('doubles the steepest gradient with every fold', () => {
    const steepest = depths.map(depth => Math.max(...labPartition(FOLDED, 4, depth).cells.map(cell => Math.hypot(cell.affine[0], cell.affine[1]))))
    expect(steepest[0]).toBeCloseTo(2.7146, 3)
    expect(steepest[1]).toBeCloseTo(2 * steepest[0], 9)
    expect(steepest[2]).toBeCloseTo(4 * steepest[0], 9)
    expect(steepest.map(value => value.toFixed(2))).toEqual(['2.71', '5.43', '10.86'])
  })

  it('keeps multiplying by four past the Lab’s depth range at width 4', () => {
    expect(partition(buildNetwork(FOLDED, 4, 4)).regionCount).toBe(704)
    expect(partition(buildNetwork(FOLDED, 4, 5)).regionCount).toBe(2816)
  })

  it('beats one layer of the same units from depth 2 at width 4', () => {
    const rows = depths.map(depth => ({ folded: labPartition(FOLDED, 4, depth).regionCount, shallow: arrangementBound(4 * depth) }))
    expect(rows).toEqual([{ folded: 11, shallow: 11 }, { folded: 44, shallow: 37 }, { folded: 176, shallow: 79 }])
    // Width 3 folds only one coordinate and stays below the one-layer bound at these depths.
    expect(depths.map(depth => labPartition(FOLDED, 3, depth).regionCount)).toEqual([7, 14, 28])
    expect(depths.map(depth => arrangementBound(3 * depth))).toEqual([7, 22, 46])
    // Width 2 cannot fold both coordinates at all.
    expect(depths.map(depth => labPartition(FOLDED, 2, depth).regionCount)).toEqual([4, 4, 4])
  })
})

describe('the seeded weight set', () => {
  it('pins the Lab’s seeded counts', () => {
    expect(widths.map(width => depths.map(depth => labPartition(SEEDED, width, depth).regionCount))).toEqual([
      [4, 6, 9],
      [7, 16, 21],
      [11, 24, 40],
      [16, 40, 68],
    ])
    expect(widths.map(width => depths.map(depth => labPartition(SEEDED, width, depth).cellCount))).toEqual([
      [4, 6, 9],
      [7, 16, 24],
      [11, 24, 40],
      [16, 40, 68],
    ])
  })

  it('draws deeper weights inside the stated ranges', () => {
    for (const width of widths) {
      for (const index of [2, 3]) {
        const layer = seededDeepLayer(index, width)
        expect(layer.weights).toHaveLength(width)
        for (const row of layer.weights) {
          expect(row).toHaveLength(width)
          for (const weight of row) expect(Math.abs(weight)).toBeLessThanOrEqual(Math.sqrt(6 / width))
        }
        for (const bias of layer.biases) expect(Math.abs(bias)).toBeLessThanOrEqual(0.5)
      }
    }
  })

  it('pins the 2,000-draw ensemble for three layers of four units', () => {
    const summary = seededEnsemble(4, 3)
    expect(summary.draws).toBe(2000)
    expect(summary.mean).toBeCloseTo(40.8815, 4)
    expect(summary.median).toBe(40)
    expect(summary.min).toBe(1)
    expect(summary.max).toBe(99)
    // 18 of 2,000 draws, 0.9%, exceed the one-layer bound of 79; none reaches the folded 176.
    expect(summary.aboveShallowBound).toBe(18)
    expect(labPartition(SEEDED, 4, 3).regionCount).toBe(summary.median)
  })

  it('pins the ensemble for two layers of four units', () => {
    const summary = seededEnsemble(4, 2)
    expect(summary.mean).toBeCloseTo(25.8645, 4)
    expect(summary.median).toBe(26)
    expect(summary.max).toBe(51)
    expect(summary.aboveShallowBound).toBe(72)
  })
})

describe('one-dimensional sawtooth', () => {
  it('computes the L-fold tent map with L hidden layers of width 2', () => {
    for (let depth = 1; depth <= 8; depth++) {
      const network = tentNetwork(depth)
      expect(network.layers).toHaveLength(depth)
      for (const layer of network.layers) expect(layer.biases).toHaveLength(2)
      for (let i = 0; i <= 1000; i++) {
        const x = i / 1000
        expect(evaluate(network, [x, 0]).value).toBeCloseTo(tentMap(x, depth), 9)
      }
    }
    expect(tentMap(0.25)).toBe(0.5)
    expect(tentMap(0.5)).toBe(1)
    expect(tentMap(0.75)).toBe(0.5)
    expect(tentMap(0.3, 2)).toBeCloseTo(0.8, 12)
  })

  it('has exactly 2ᴸ affine pieces on [0, 1], with knots at multiples of 2⁻ᴸ and slopes ±2ᴸ', () => {
    for (let depth = 1; depth <= 10; depth++) {
      const profile = piecesAlong(tentNetwork(depth), [0, 0], [1, 0])
      expect(profile.pieces).toBe(sawtoothPieces(depth))
      expect(profile.pieces).toBe(2 ** depth)
      profile.knots.forEach((knot, index) => {
        expect(knot.t).toBeCloseTo((index + 1) / 2 ** depth, 12)
        expect(knot.value).toBeCloseTo(index % 2 === 0 ? 1 : 0, 9)
      })
      for (let i = 0; i + 1 < profile.curve.length; i++) {
        const slope = (profile.curve[i + 1][1] - profile.curve[i][1]) / (profile.curve[i + 1][0] - profile.curve[i][0])
        expect(Math.abs(slope)).toBeCloseTo(2 ** depth, 6)
      }
    }
  })

  it('adds two flat pieces outside [0, 1] once L ≥ 2', () => {
    expect(piecesAlong(tentNetwork(1), [-1, 0], [2, 0]).pieces).toBe(3)
    for (let depth = 2; depth <= 10; depth++) expect(piecesAlong(tentNetwork(depth), [-1, 0], [2, 0]).pieces).toBe(2 ** depth + 2)
  })

  it('caps one hidden layer of m units at m + 1 pieces, and that cap is attained', () => {
    for (let units = 1; units <= 24; units++) {
      expect(piecesAlong(shallowLineNetwork(units), [0, 0], [1, 0]).pieces).toBe(shallowPieceBound(units))
      expect(shallowPieceBound(units)).toBe(units + 1)
    }
    // Same 2L units: deep 2ᴸ against shallow 2L + 1. Depth wins from L = 3.
    const rows = [1, 2, 3, 4, 5, 10].map(depth => [sawtoothPieces(depth), shallowPieceBound(2 * depth)])
    expect(rows).toEqual([[2, 3], [4, 5], [8, 7], [16, 9], [32, 11], [1024, 21]])
    // To match ten layers of width 2, one layer needs 1,023 units against 20.
    expect(sawtoothPieces(10) - 1).toBe(1023)
  })
})

describe('pieces along the cut', () => {
  it('agrees with the forward pass between knots and counts the regions the cut crosses', () => {
    const rand = mulberry32(11)
    for (const [weights, width, depth] of [[FOLDED, 4, 3], [FOLDED, 5, 3], [SEEDED, 4, 3], [SEEDED, 5, 2], [FOLDED, 4, 1]] as const) {
      const network = buildNetwork(weights, width, depth)
      for (const fraction of [0, 0.13, ENTRY_FRACTION, 0.61, 0.7, 1]) {
        const cut = cutHeight(fraction)
        const profile = piecesAlong(network, [-1, cut], [1, cut])
        expect(profile.pieces).toBe(profile.knots.length + 1)
        expect(profile.curve).toHaveLength(profile.knots.length + 2)
        for (const knot of profile.knots) {
          expect(knot.point[1]).toBeCloseTo(cut, 12)
          expect(evaluate(network, knot.point).value).toBeCloseTo(knot.value, 9)
          expect(knot.layer).toBeGreaterThanOrEqual(1)
          expect(knot.layer).toBeLessThanOrEqual(depth)
        }
        // Linear interpolation of the curve reproduces f.
        for (let trial = 0; trial < 60; trial++) {
          const t = rand()
          const i = profile.curve.findIndex(([end]) => end >= t)
          const [t0, f0] = profile.curve[Math.max(0, i - 1)]
          const [t1, f1] = profile.curve[Math.max(1, i)]
          const interpolated = f0 + ((f1 - f0) * (t - t0)) / (t1 - t0)
          expect(evaluate(network, [-1 + 2 * t, cut]).value).toBeCloseTo(interpolated, 8)
        }
        // Independent count: wherever the plain forward pass changes pattern along the cut,
        // compare finite-difference slopes on the two sides.
        const slopeAt = (x: number) => (forward(network, x + 1e-8, cut).value - forward(network, x - 1e-8, cut).value) / 2e-8
        let changes = 0
        let previous = forward(network, -1 + 1 / 40000, cut).bits
        let previousX = -1 + 1 / 40000
        for (let i = 1; i < 40000; i++) {
          const x = -1 + (2 * (i + 0.5)) / 40000
          const bits = forward(network, x, cut).bits
          if (bits !== previous && Math.abs(slopeAt(x) - slopeAt(previousX)) > 1e-5) changes++
          previous = bits
          previousX = x
        }
        expect(changes + 1).toBe(profile.pieces)
      }
    }
  })

  it('builds the folded cut from mirrored copies of the last layer’s profile', () => {
    // The entry cut x₂ = −0.384 folds to v = 0.232 after one fold and v = 0.536 after two.
    expect(zigzag(2, -0.384)).toBeCloseTo(0.232, 12)
    expect(zigzag(2, zigzag(2, -0.384))).toBeCloseTo(0.536, 12)
    const one = buildNetwork(FOLDED, 4, 1)
    expect(piecesAlong(one, [-1, 0.232], [1, 0.232]).pieces).toBe(4)
    expect(piecesAlong(one, [-1, 0.536], [1, 0.536]).pieces).toBe(4)
    expect(piecesAlong(buildNetwork(FOLDED, 4, 2), [-1, -0.384], [1, -0.384]).pieces).toBe(2 * 4)
    expect(piecesAlong(buildNetwork(FOLDED, 4, 3), [-1, -0.384], [1, -0.384]).pieces).toBe(4 * 4)
    expect(piecesAlong(one, [-1, -0.384], [1, -0.384]).pieces).toBe(3)
  })

  it('sweeps the cut symmetrically across the window', () => {
    expect(cutHeight(0)).toBe(-CUT_SPAN)
    expect(cutHeight(1)).toBe(CUT_SPAN)
    expect(cutHeight(0.5)).toBe(0)
    expect(cutHeight(ENTRY_FRACTION)).toBeCloseTo(-0.384, 12)
    expect(cutHeight(0.7)).toBeCloseTo(0.384, 12)
    expect(cutHeight(-3)).toBe(-CUT_SPAN)
    expect(cutHeight(9)).toBe(CUT_SPAN)
  })
})

describe('Lab state', () => {
  it('pins the entry frame: three layers of four units, folded', () => {
    const state = reluState({ weights: FOLDED, width: 4, depth: 3 }, ENTRY_FRACTION)
    expect(state.regions).toBe(176)
    expect(state.cells).toBe(176)
    expect(state.units).toBe(12)
    expect(state.parameters).toBe(57)
    expect(state.layerBound).toBe(11)
    expect(state.shallowBound).toBe(79)
    expect(state.productBound).toBe(1331)
    expect(state.foldedCount).toBe(176)
    expect(state.cut).toBeCloseTo(-0.384, 12)
    expect(state.profile.pieces).toBe(16)
    expect(state.shallowPieces).toBe(13)
    expect(state.profile.knots.map(knot => knot.layer).join('')).toBe('333233313332333')
    expect(state.byDepth).toEqual([
      { depth: 1, folded: 11, seeded: 11, shallow: 11 },
      { depth: 2, folded: 44, seeded: 24, shallow: 37 },
      { depth: 3, folded: 176, seeded: 40, shallow: 79 },
    ])
    expect(state.byWidth).toEqual([
      { width: 2, regions: 4, bound: 4 },
      { width: 3, regions: 7, bound: 7 },
      { width: 4, regions: 11, bound: 11 },
      { width: 5, regions: 16, bound: 16 },
    ])
    expect(state.partition.min).toBeCloseTo(-2.4438, 4)
    expect(state.partition.max).toBeCloseTo(1.5674, 4)
  })

  it('mirrors the folded profile about x₂ = 0 and about x₁ = 0', () => {
    const near = reluState({ weights: FOLDED, width: 4, depth: 3 }, ENTRY_FRACTION)
    const far = reluState({ weights: FOLDED, width: 4, depth: 3 }, 1 - ENTRY_FRACTION)
    expect(far.cut).toBeCloseTo(-near.cut, 12)
    expect(far.profile.pieces).toBe(near.profile.pieces)
    near.profile.curve.forEach(([t, value], index) => {
      expect(far.profile.curve[index][0]).toBeCloseTo(t, 10)
      expect(far.profile.curve[index][1]).toBeCloseTo(value, 10)
      const mirror = near.profile.curve[near.profile.curve.length - 1 - index]
      expect(mirror[0]).toBeCloseTo(1 - t, 10)
      expect(mirror[1]).toBeCloseTo(value, 10)
    })
  })

  it('pins the preset numbers', () => {
    const one = reluState({ weights: FOLDED, width: 4, depth: 1 }, ENTRY_FRACTION)
    expect([one.regions, one.shallowBound, one.profile.pieces, one.shallowPieces, one.parameters]).toEqual([11, 11, 3, 5, 17])
    const two = reluState({ weights: FOLDED, width: 4, depth: 2 }, ENTRY_FRACTION)
    expect([two.regions, two.shallowBound, two.profile.pieces, two.shallowPieces, two.parameters]).toEqual([44, 37, 8, 9, 37])
    const seeded = reluState({ weights: SEEDED, width: 4, depth: 3 }, ENTRY_FRACTION)
    expect([seeded.regions, seeded.cells, seeded.shallowBound, seeded.profile.pieces, seeded.shallowPieces]).toEqual([40, 40, 79, 9, 13])
    const widest = reluState({ weights: FOLDED, width: 5, depth: 3 }, ENTRY_FRACTION)
    expect([widest.regions, widest.shallowBound, widest.productBound, widest.profile.pieces, widest.shallowPieces, widest.parameters]).toEqual([576, 121, 4096, 45, 16, 81])
  })

  it('clamps and rounds controls', () => {
    expect(normaliseControls({ weights: 0.4, width: 9, depth: 0 })).toEqual({ weights: FOLDED, width: MAX_WIDTH, depth: MIN_DEPTH })
    expect(normaliseControls({ weights: 1, width: 1, depth: 7 })).toEqual({ weights: SEEDED, width: MIN_WIDTH, depth: MAX_DEPTH })
    expect(normaliseControls({ weights: 0, width: 3.6, depth: 2.2 })).toEqual({ weights: FOLDED, width: 4, depth: 2 })
  })
})
