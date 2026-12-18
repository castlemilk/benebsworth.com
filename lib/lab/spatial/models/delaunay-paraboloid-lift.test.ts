import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  GRID, POINT_SETS, POINT_SET_SEED, PROBE_LIMIT, STAGE_RADIUS,
  analyseSet, circumcircle, convexHull, cuttingPlane, edgesOf, emptyCircleTriangles, heightAbovePlane,
  illegalEdges, inCircleDet, inGeneralPosition, lawsonPath, lift, liftHeight, liftState, liftedVolume,
  lowerHullTriangles, minimumAngle, mulberry32, orient2d, paraboloidVolume, planeHeight, power,
  seededPointSet, sharedEdges, triangleAngles, triangulationKey,
  type Triangle, type Vec2,
} from './delaunay-paraboloid-lift'

const SETS = [0, 1, 2].map(analyseSet)

/** Signed volume × 6 of the tetrahedron âb̂ĉd̂ as a scalar triple product about d̂. */
function tripleProduct(a: Vec2, b: Vec2, c: Vec2, d: Vec2) {
  const [A, B, C, D] = [lift(a), lift(b), lift(c), lift(d)]
  const u: Vec3 = [A[0] - D[0], A[1] - D[1], A[2] - D[2]]
  const v: Vec3 = [B[0] - D[0], B[1] - D[1], B[2] - D[2]]
  const w: Vec3 = [C[0] - D[0], C[1] - D[1], C[2] - D[2]]
  return u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0])
}

/**
 * Count triangulations without flips. A crossing-free set of 3n − 3 − h segments is a triangulation and
 * must contain the h hull edges, which cross nothing, so count the crossing-free sets of 3n − 3 − 2h
 * segments drawn from the other pairs.
 */
function countByBacktracking(points: Vec2[]) {
  const n = points.length
  const hull = convexHull(points)
  const onHull = new Set(hull.map((v, i) => [v, hull[(i + 1) % hull.length]].sort((x, y) => x - y).join('-')))
  const target = 3 * n - 3 - 2 * hull.length
  const segments: [number, number][] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!onHull.has(`${i}-${j}`)) segments.push([i, j])
  const crosses = (s: [number, number], t: [number, number]) => {
    if (s[0] === t[0] || s[0] === t[1] || s[1] === t[0] || s[1] === t[1]) return false
    const [a, b, c, d] = [points[s[0]], points[s[1]], points[t[0]], points[t[1]]]
    return orient2d(a, b, c) * orient2d(a, b, d) < 0 && orient2d(c, d, a) * orient2d(c, d, b) < 0
  }
  const later = segments.map((s, i) => segments.flatMap((t, j) => (j > i && crosses(s, t) ? [j] : [])))
  const blocked = segments.map(() => 0)
  let count = 0
  const visit = (from: number, size: number) => {
    if (size === target) { count++; return }
    let free = 0
    for (let i = from; i < segments.length; i++) if (blocked[i] === 0) free++
    if (free < target - size) return
    for (let i = from; i < segments.length; i++) {
      if (blocked[i] !== 0) continue
      for (const j of later[i]) blocked[j]++
      visit(i + 1, size + 1)
      for (const j of later[i]) blocked[j]--
    }
  }
  visit(0, 0)
  return count
}

const sortedAngles = (points: Vec2[], triangles: Triangle[]) =>
  triangles.flatMap(([a, b, c]) => triangleAngles(points[a], points[b], points[c])).sort((x, y) => x - y)

const hullArea = (points: Vec2[], hull: number[]) =>
  hull.reduce((sum, v, i) => {
    const w = hull[(i + 1) % hull.length]
    return sum + (points[v][0] * points[w][1] - points[w][0] * points[v][1]) / 2
  }, 0)

describe('lifting map: a circle is a plane section and InCircle is a height', () => {
  it('lifts every point of a circumcircle onto the plane through the three lifted vertices', () => {
    const [a, b, c]: Vec2[] = [[-0.8, 0.25], [-0.8, -0.4], [-0.1, 0.4]]
    const circle = circumcircle(a, b, c)
    const plane = cuttingPlane(a, b, c)
    // Closed form: z = 2u·p − (|u|² − R²).
    expect(plane.gx).toBeCloseTo(2 * circle.centre[0], 12)
    expect(plane.gy).toBeCloseTo(2 * circle.centre[1], 12)
    expect(plane.k).toBeCloseTo(circle.radius ** 2 - liftHeight(circle.centre), 12)
    for (let i = 0; i < 12; i++) {
      const theta = (2 * Math.PI * i) / 12
      const p: Vec2 = [circle.centre[0] + circle.radius * Math.cos(theta), circle.centre[1] + circle.radius * Math.sin(theta)]
      expect(heightAbovePlane(plane, p)).toBeCloseTo(0, 12)
      expect(power(p, circle)).toBeCloseTo(0, 12)
    }
    for (const vertex of [a, b, c]) expect(power(vertex, circle)).toBeCloseTo(0, 12)
  })

  it('pins the worked triangle of the essay in exact fractions', () => {
    const [a, b, c, d]: Vec2[] = [[-0.8, 0.25], [-0.8, -0.4], [-0.1, 0.4], [-0.35, -0.1]]
    const circle = circumcircle(a, b, c)
    expect(circle.centre[0]).toBeCloseTo(-51 / 140, 12)
    expect(circle.centre[1]).toBeCloseTo(-0.075, 12)
    expect(circle.radius ** 2).toBeCloseTo(23165 / 78400, 12)
    expect(circle.radius).toBeCloseTo(0.543573, 6)
    const plane = cuttingPlane(a, b, c)
    expect(plane.gx).toBeCloseTo(-51 / 70, 12)
    expect(plane.gy).toBeCloseTo(-0.15, 12)
    expect(plane.k).toBeCloseTo(11 / 70, 12)
    expect(orient2d(a, b, c) / 2).toBeCloseTo(0.2275, 12)
    // The fourth point is inside: power −33/112, lift below the plane by the same amount.
    expect(power(d, circle)).toBeCloseTo(-33 / 112, 12)
    expect(liftHeight(d)).toBeCloseTo(0.1325, 12)
    expect(planeHeight(plane, d)).toBeCloseTo(0.1325 + 33 / 112, 12)
    expect(heightAbovePlane(plane, d)).toBeCloseTo(-33 / 112, 12)
    expect(inCircleDet(a, b, c, d)).toBeCloseTo(0.1340625, 12)
    expect(inCircleDet(a, b, c, d)).toBeCloseTo(2 * 0.2275 * (33 / 112), 12)
  })

  it('satisfies InCircle = −orient2d · h against three independent evaluations', () => {
    const random = mulberry32(2026)
    const pick = (): Vec2 => [2 * random() - 1, 2 * random() - 1]
    for (let trial = 0; trial < 200; trial++) {
      const [a, b, c, d] = [pick(), pick(), pick(), pick()]
      const twiceArea = orient2d(a, b, c)
      if (Math.abs(twiceArea) < 0.05) continue
      const det = inCircleDet(a, b, c, d)
      // 1. The power of d with respect to the circumcircle.
      expect(det).toBeCloseTo(-twiceArea * power(d, circumcircle(a, b, c)), 9)
      // 2. The height of the lifted point above the plane solved from the three lifted vertices.
      expect(det).toBeCloseTo(-twiceArea * heightAbovePlane(cuttingPlane(a, b, c), d), 9)
      // 3. Six times the signed volume of the lifted tetrahedron.
      expect(det).toBeCloseTo(tripleProduct(a, b, c, d), 10)
      // Swapping two vertices reverses the orientation and the sign of the determinant.
      expect(inCircleDet(b, a, c, d)).toBeCloseTo(-det, 10)
    }
  })

  it('has the sign convention stated in the essay: anticlockwise and inside gives a positive determinant', () => {
    const [a, b, c]: Vec2[] = [[0, 0], [1, 0], [0, 1]]
    expect(orient2d(a, b, c)).toBe(1)
    const circle = circumcircle(a, b, c)
    expect(circle.centre).toEqual([0.5, 0.5])
    expect(circle.radius ** 2).toBeCloseTo(0.5, 14)
    // Inside: power −0.5, lift 0.5 BELOW the plane, determinant +0.5.
    expect(power([0.5, 0.5], circle)).toBeCloseTo(-0.5, 14)
    expect(heightAbovePlane(cuttingPlane(a, b, c), [0.5, 0.5])).toBeCloseTo(-0.5, 14)
    expect(inCircleDet(a, b, c, [0.5, 0.5])).toBeCloseTo(0.5, 14)
    // On the circle: zero. Outside: power +4, lift above the plane, determinant −4.
    expect(inCircleDet(a, b, c, [1, 1])).toBeCloseTo(0, 14)
    expect(inCircleDet(a, b, c, [2, 2])).toBeCloseTo(-4, 13)
    // Clockwise order is the only way the determinant and the height share a sign.
    expect(inCircleDet(a, c, b, [0.5, 0.5])).toBeCloseTo(-0.5, 14)
  })

  it('gives interior angles that sum to 180° and matches a 3-4-5 triangle', () => {
    const angles = triangleAngles([0, 0], [4, 0], [0, 3])
    expect(angles[0]).toBeCloseTo(90, 10)
    expect(angles[1]).toBeCloseTo(Math.atan2(3, 4) * 180 / Math.PI, 10)
    expect(angles[2]).toBeCloseTo(Math.atan2(4, 3) * 180 / Math.PI, 10)
    expect(angles[0] + angles[1] + angles[2]).toBeCloseTo(180, 10)
  })
})

describe('point sets', () => {
  it('reproduces the seeded scatter exactly and keeps every set on the grid in general position', () => {
    const random = mulberry32(POINT_SET_SEED)
    expect([random(), random(), random()]).toEqual([0.7021591502707452, 0.9338192280847579, 0.795485264621675])
    expect(POINT_SET_SEED).toBe(466)
    expect(POINT_SETS[0].points).toEqual(seededPointSet(466, 9, 0.95, 0.44))
    expect(POINT_SETS[0].points).toEqual([
      [0.75, -0.3], [-0.8, 0.25], [0.25, -0.65], [-0.15, 0.9], [0.45, 0.5], [-0.35, -0.1], [0.3, 0.05], [-0.8, -0.4], [-0.1, 0.4],
    ])
    expect(POINT_SETS.map(set => set.points.length)).toEqual([9, 9, 8])
    for (const set of POINT_SETS) {
      expect(inGeneralPosition(set.points)).toBe(true)
      for (const p of set.points) {
        expect(Math.hypot(p[0], p[1])).toBeLessThan(1)
        for (const value of p) expect(Math.abs(value / GRID - Math.round(value / GRID))).toBeLessThan(1e-9)
      }
    }
    for (const p of POINT_SETS[0].points) expect(Math.hypot(p[0], p[1])).toBeLessThanOrEqual(0.95)
    expect(PROBE_LIMIT * Math.SQRT2).toBeLessThan(STAGE_RADIUS)
    // The degenerate configurations the certificate must reject.
    expect(inGeneralPosition([[0, 0], [0.5, 0], [1, 0], [0.3, 0.4]])).toBe(false)
    expect(inGeneralPosition([[0.3, 0.4], [-0.3, 0.4], [-0.4, -0.3], [0.5, 0]])).toBe(false)
  })

  it('makes every InCircle value a non-zero whole multiple of 0.05⁴, as the essay callout says', () => {
    // Rows (x, y, x² + y², 1) with x, y on the 0.05 grid scale the determinant by 0.05 · 0.05 · 0.05² = 0.05⁴.
    const unit = GRID ** 4
    expect(unit).toBeCloseTo(6.25e-6, 18)
    let smallest = Infinity
    for (const { points } of POINT_SETS) {
      const n = points.length
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
        const multiple = inCircleDet(points[i], points[j], points[k], points[l]) / unit
        expect(Math.abs(multiple - Math.round(multiple))).toBeLessThan(1e-6)
        expect(Math.round(multiple)).not.toBe(0)
        smallest = Math.min(smallest, Math.abs(multiple))
      }
    }
    expect(smallest).toBeGreaterThanOrEqual(1)
    // About ten orders of magnitude above double-precision rounding (unit roundoff 2⁻⁵³ ≈ 1.1 × 10⁻¹⁶).
    expect(Math.log10(unit / Number.EPSILON)).toBeGreaterThan(9.5)
  })

  it('places three vertices of the second set on one circle and the fourth just outside it', () => {
    const [a, b, c, d] = POINT_SETS[1].points
    for (const p of [a, b, c]) expect(liftHeight(p)).toBeCloseTo(0.1625, 12)
    expect(liftHeight(d)).toBeCloseTo(0.185, 12)
    expect(power(d, circumcircle(a, b, c))).toBeCloseTo(0.0225, 12)
  })

  it('finds the hulls and the Euler counts 2n − 2 − h and 3n − 3 − h', () => {
    expect(SETS.map(a => a.hull.length)).toEqual([6, 5, 8])
    expect(SETS.map(a => a.triangleCount)).toEqual([10, 11, 6])
    expect(SETS.map(a => a.edgeCount)).toEqual([18, 19, 13])
    expect(SETS[0].hull).toEqual([7, 2, 0, 4, 3, 1])
    for (const analysis of SETS) {
      const area = hullArea(analysis.points, analysis.hull)
      expect(area).toBeGreaterThan(0)
      // Counted directly on every triangulation, not taken from the formula.
      for (const item of analysis.all) {
        expect(item.triangles.length).toBe(analysis.triangleCount)
        expect(edgesOf(item.triangles).length).toBe(analysis.edgeCount)
        const covered = item.triangles.reduce((sum, [a, b, c]) => {
          const twice = orient2d(analysis.points[a], analysis.points[b], analysis.points[c])
          expect(twice).toBeGreaterThan(0)
          return sum + twice / 2
        }, 0)
        expect(covered).toBeCloseTo(area, 12)
        // Euler: V − E + F = 2 with the outer face counted.
        expect(analysis.points.length - edgesOf(item.triangles).length + item.triangles.length + 1).toBe(2)
      }
    }
  })
})

describe('the lower convex hull is the Delaunay triangulation', () => {
  it('agrees between the lifted hull, the empty-circle definition and the end of the flips', () => {
    for (const analysis of SETS) {
      const hullKey = triangulationKey(lowerHullTriangles(analysis.points))
      expect(triangulationKey(emptyCircleTriangles(analysis.points))).toBe(hullKey)
      expect(triangulationKey(analysis.path.stages[analysis.path.stages.length - 1])).toBe(hullKey)
      expect(analysis.delaunayRecord.key).toBe(hullKey)
      expect(illegalEdges(analysis.points, analysis.delaunay)).toHaveLength(0)
      // Every other lifted point is strictly above the plane of every hull facet.
      for (const [a, b, c] of analysis.delaunay) {
        const plane = cuttingPlane(analysis.points[a], analysis.points[b], analysis.points[c])
        analysis.points.forEach((p, i) => {
          if (i !== a && i !== b && i !== c) expect(heightAbovePlane(plane, p)).toBeGreaterThan(1e-6)
        })
      }
    }
    expect(SETS[0].delaunay).toEqual([
      [0, 6, 2], [0, 4, 6], [1, 8, 3], [1, 7, 5], [1, 5, 8], [2, 6, 5], [2, 5, 7], [3, 8, 4], [4, 8, 6], [5, 6, 8],
    ])
  })

  it('enumerates 380, 162 and 132 triangulations, confirmed without flips and by the Catalan number', () => {
    expect(SETS.map(a => a.all.length)).toEqual([380, 162, 132])
    for (const analysis of SETS) {
      expect(new Set(analysis.all.map(item => item.key)).size).toBe(analysis.all.length)
      expect(countByBacktracking(analysis.points)).toBe(analysis.all.length)
    }
    // A convex octagon has C₆ = 12! / (6! 7!) triangulations.
    const factorial = (k: number): number => (k <= 1 ? 1 : k * factorial(k - 1))
    expect(factorial(12) / (factorial(6) * factorial(7))).toBe(132)
    // Catalan recurrence C_{k+1} = C_k (4k + 2) / (k + 2): a convex 20-gon already has C₁₈ triangulations.
    let catalan = 1
    for (let k = 0; k < 18; k++) catalan = (catalan * (4 * k + 2)) / (k + 2)
    expect(catalan).toBe(477638700)
    expect(SETS.map(a => Math.max(...a.all.map(item => item.flipDistance)))).toEqual([6, 7, 7])
  }, 30000)

  it('makes the hull the unique lowest surface and the best minimum angle among all triangulations', () => {
    const ties: number[] = []
    for (const analysis of SETS) {
      const best = analysis.delaunayRecord
      const bestAngles = sortedAngles(analysis.points, best.triangles)
      let tie = 0
      for (const item of analysis.all) {
        if (item.key === best.key) { tie++; continue }
        expect(item.volume).toBeGreaterThan(best.volume + 1e-4)
        expect(item.minAngle).toBeLessThanOrEqual(best.minAngle + 1e-9)
        if (Math.abs(item.minAngle - best.minAngle) < 1e-9) tie++
        // Lexicographic comparison of the sorted angle vectors is strict.
        const angles = sortedAngles(analysis.points, item.triangles)
        const first = angles.findIndex((value, i) => Math.abs(value - bestAngles[i]) > 1e-9)
        expect(first).toBeGreaterThanOrEqual(0)
        expect(angles[first]).toBeLessThan(bestAngles[first])
      }
      ties.push(tie)
      expect(minimumAngle(analysis.points, best.triangles)).toBeCloseTo(best.minAngle, 12)
    }
    // The scatter has a unique best; the other two sets share their smallest angle with one twin.
    expect(ties).toEqual([1, 2, 2])
    expect(SETS.map(a => Number(a.delaunayRecord.minAngle.toFixed(2)))).toEqual([29.12, 25.32, 25.19])
    expect(SETS.map(a => Number(a.worstMinAngle.toFixed(2)))).toEqual([0.78, 1.77, 11.83])
    expect(SETS.map(a => Number(a.delaunayRecord.volume.toFixed(4)))).toEqual([0.6212, 0.9054, 1.0302])
    const second = [...SETS[0].all].sort((p, q) => q.minAngle - p.minAngle)[1]
    expect(second.minAngle).toBeCloseTo(23.8753, 4)
    expect([...SETS[0].all].sort((p, q) => p.volume - q.volume)[1].volume).toBeCloseTo(0.6346, 4)
  })

  it('keeps every lifted surface above the paraboloid, by the squared-edge formula', () => {
    for (const analysis of SETS) {
      const { points } = analysis
      // Independent quadrature: the edge-midpoint rule is exact for a quadratic on a triangle.
      const midpointRule = analysis.delaunay.reduce((sum, [a, b, c]) => {
        const area = orient2d(points[a], points[b], points[c]) / 2
        const mid = (p: Vec2, q: Vec2) => liftHeight([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])
        return sum + area * (mid(points[a], points[b]) + mid(points[b], points[c]) + mid(points[c], points[a])) / 3
      }, 0)
      expect(analysis.paraboloidVolume).toBeCloseTo(midpointRule, 12)
      expect(analysis.paraboloidVolume).toBeCloseTo(paraboloidVolume(points, analysis.hull), 14)
      for (const item of [analysis.delaunayRecord, analysis.startRecord]) {
        // ∫ (interpolant − paraboloid) over a triangle = A (|ab|² + |bc|² + |ca|²) / 12.
        const excess = item.triangles.reduce((sum, [a, b, c]) => {
          const area = orient2d(points[a], points[b], points[c]) / 2
          const squared = (p: Vec2, q: Vec2) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
          return sum + area * (squared(points[a], points[b]) + squared(points[b], points[c]) + squared(points[c], points[a])) / 12
        }, 0)
        expect(liftedVolume(points, item.triangles) - analysis.paraboloidVolume).toBeCloseTo(excess, 12)
      }
    }
    expect(SETS[0].paraboloidVolume).toBeCloseTo(0.43880625, 10)
    expect(SETS[0].delaunayRecord.volume - SETS[0].paraboloidVolume).toBeCloseTo(0.1824, 4)
    expect(SETS[0].startRecord.volume - SETS[0].paraboloidVolume).toBeCloseTo(0.4479, 4)
  })
})

describe('Lawson flips from the highest tent', () => {
  it('starts at the largest lifted volume and removes InCircle / 6 with every flip', () => {
    expect(SETS.map(a => a.path.flips.length)).toEqual([6, 5, 7])
    for (const analysis of SETS) {
      const { points, path } = analysis
      expect(analysis.startRecord.volume).toBeCloseTo(Math.max(...analysis.all.map(item => item.volume)), 12)
      expect(triangulationKey(path.stages[0])).toBe(analysis.startRecord.key)
      path.flips.forEach((flip, k) => {
        const before = liftedVolume(points, path.stages[k])
        const after = liftedVolume(points, path.stages[k + 1])
        expect(flip.determinant).toBeGreaterThan(0)
        expect(before - after).toBeCloseTo(flip.determinant / 6, 12)
        expect(flip.volumeDrop).toBeCloseTo(Math.abs(tripleProduct(points[flip.a], points[flip.b], points[flip.c], points[flip.d])) / 6, 12)
        // The flip raises the smallest of the six angles in its quadrilateral …
        expect(flip.quadMinAfter).toBeGreaterThan(flip.quadMinBefore)
        // … so the smallest angle of the whole triangulation never falls.
        expect(analysis.stageMinAngles[k + 1]).toBeGreaterThanOrEqual(analysis.stageMinAngles[k] - 1e-12)
        // It is the deepest reflex crease available at that stage.
        const available = sharedEdges(points, path.stages[k]).map(edge => inCircleDet(points[edge.a], points[edge.b], points[edge.c], points[edge.d]))
        expect(flip.determinant).toBeCloseTo(Math.max(...available), 12)
      })
      const total = path.flips.reduce((sum, flip) => sum + flip.volumeDrop, 0)
      expect(analysis.startRecord.volume - analysis.delaunayRecord.volume).toBeCloseTo(total, 12)
      // The same start reached again from scratch gives the same path.
      expect(lawsonPath(points, analysis.startRecord.triangles).flips).toEqual(path.flips)
    }
  })

  it('never brings a flipped edge back, which caps the flips at n(n − 1)/2 − (3n − 3 − h)', () => {
    const caps: number[] = []
    for (const analysis of SETS) {
      const n = analysis.points.length
      const removed = analysis.path.flips.map(flip => `${Math.min(flip.a, flip.b)}-${Math.max(flip.a, flip.b)}`)
      expect(new Set(removed).size).toBe(removed.length)
      const final = new Set(edgesOf(analysis.delaunay).map(([i, j]) => `${i}-${j}`))
      for (const edge of removed) expect(final.has(edge)).toBe(false)
      // After its flip the lifted edge hangs above the surface: the far crease is lower where they cross.
      analysis.path.flips.forEach((_, k) => {
        const state = liftState({ qx: 0, qy: 0, pointSet: analysis.index }, k === analysis.path.flips.length - 1 ? 0.5 : (0.5 * k) / (analysis.path.flips.length - 1))
        expect(state.flipIndex).toBe(k)
        expect(state.fold.upperHeight - state.fold.lowerHeight).toBeGreaterThan(1e-3)
      })
      const cap = (n * (n - 1)) / 2 - analysis.edgeCount
      expect(analysis.path.flips.length).toBeLessThanOrEqual(cap)
      caps.push(cap)
    }
    expect(caps).toEqual([18, 17, 15])
  })

  it('pins the scatter path quoted in the essay', () => {
    const analysis = SETS[0]
    expect(analysis.stageVolumes.map(v => Number(v.toFixed(4)))).toEqual([0.8867, 0.8161, 0.7601, 0.7069, 0.6675, 0.6435, 0.6212])
    expect(analysis.stageMinAngles.map(v => Number(v.toFixed(2)))).toEqual([1.6, 1.6, 1.6, 1.6, 1.6, 14.62, 29.12])
    expect(analysis.path.flips.map(flip => Number(flip.determinant.toFixed(4)))).toEqual([0.4233, 0.3363, 0.319, 0.2367, 0.1437, 0.1341])
    const last = analysis.path.flips[5]
    expect([last.a, last.b, last.c, last.d]).toEqual([7, 8, 1, 5])
    expect(last.determinant).toBeCloseTo(0.1340625, 12)
    expect(last.volumeDrop).toBeCloseTo(0.02234375, 12)
    expect(last.quadMinBefore).toBeCloseTo(14.6209, 4)
    expect(last.quadMinAfter).toBeCloseTo(49.9697, 4)
    // Six flips is also the fewest that can connect this start to the hull.
    expect(analysis.startRecord.flipDistance).toBe(6)
    expect(analysis.startRecord.minAngle).toBeCloseTo(1.5975, 4)
  })

  it('pins the last flips of the other two sets', () => {
    const near = SETS[1].path.flips[4]
    expect([near.a, near.b, near.c, near.d]).toEqual([1, 3, 0, 2])
    expect(near.determinant).toBeCloseTo(0.0073125, 12)
    expect(near.volumeDrop).toBeCloseTo(0.00121875, 12)
    expect(near.quadMinBefore).toBeCloseTo(42.0097, 4)
    expect(near.quadMinAfter).toBeCloseTo(43.7811, 4)
    expect(SETS[1].stageVolumes.map(v => Number(v.toFixed(4)))).toEqual([1.1718, 1.0472, 0.979, 0.9415, 0.9066, 0.9054])
    const ring = SETS[2].path.flips[6]
    expect(ring.determinant).toBeCloseTo(0.1869375, 12)
    expect(ring.quadMinBefore).toBeCloseTo(24.4888, 4)
    expect(ring.quadMinAfter).toBeCloseTo(27.5973, 4)
    expect(SETS[2].stageVolumes[0]).toBeCloseTo(1.3423, 4)
    expect(SETS[2].stageVolumes[6]).toBeCloseTo(1.0613, 4)
  })
})

describe('Lab state', () => {
  const entry = liftState({ qx: 0.2, qy: -0.5, pointSet: 0 }, 0.5)

  it('opens on the last reflex crease with the probe outside the watched circle', () => {
    expect(entry.flipIndex).toBe(5)
    expect(entry.flipCount).toBe(6)
    expect(entry.blend).toBe(0)
    expect(entry.flipsDone).toBe(5)
    expect(entry.illegalCount).toBe(1)
    expect(entry.watched.triangle).toEqual([1, 7, 8])
    expect(entry.watched.opposite).toBe(5)
    expect(entry.watched.area).toBeCloseTo(0.2275, 12)
    expect(entry.watched.circle.radius).toBeCloseTo(0.5436, 4)
    expect(entry.watched.oppositePower).toBeCloseTo(-33 / 112, 12)
    expect(entry.watched.oppositeDeterminant).toBeCloseTo(0.1340625, 12)
    expect(entry.probe.inside).toBe(false)
    expect(entry.probe.power).toBeCloseTo(0.2036, 4)
    expect(entry.probe.determinant).toBeCloseTo(-0.0926, 4)
    expect(entry.probe.determinant).toBeCloseTo(-2 * entry.watched.area * entry.probe.power, 12)
    expect(entry.probe.lifted[2] - entry.probe.planeHeight).toBeCloseTo(entry.probe.power, 12)
    expect(entry.volume).toBeCloseTo(0.6435, 4)
    expect(entry.minAngle).toBeCloseTo(14.62, 2)
    // The reflex crease stands 0.2216 above the convex one where the diagonals cross.
    expect(entry.fold.upperHeight).toBeCloseTo(0.4954, 4)
    expect(entry.fold.lowerHeight).toBeCloseTo(0.2738, 4)
    expect(entry.fold.height).toBe(entry.fold.upperHeight)
  })

  it('maps the timeline onto the flips and lowers the volume monotonically', () => {
    for (let index = 0; index < 3; index++) {
      const analysis = SETS[index]
      const count = analysis.path.flips.length
      const at = (fraction: number) => liftState({ qx: 0, qy: 0, pointSet: index }, fraction)
      expect(at(0).flipIndex).toBe(0)
      expect(at(0).volume).toBeCloseTo(analysis.startRecord.volume, 12)
      expect(at(0.5).flipIndex).toBe(count - 1)
      expect(at(0.5).blend).toBe(0)
      expect(at(0.5).volume).toBeCloseTo(analysis.stageVolumes[count - 1], 12)
      expect(at(0.75).blend).toBe(0.5)
      expect(triangulationKey(at(0.75).triangles)).toBe(analysis.delaunayRecord.key)
      expect(at(0.75).volume).toBeCloseTo((analysis.stageVolumes[count - 1] + analysis.delaunayRecord.volume) / 2, 12)
      expect(at(1).blend).toBe(1)
      expect(at(1).volume).toBeCloseTo(analysis.delaunayRecord.volume, 12)
      expect(at(1).illegalCount).toBe(0)
      expect(at(1).watched.oppositePower).toBeGreaterThan(0)
      expect(at(1).fold.height).toBeCloseTo(at(1).fold.lowerHeight, 12)
      let previous = Infinity
      for (let i = 0; i <= 200; i++) {
        const state = at(i / 200)
        expect(state.volume).toBeLessThanOrEqual(previous + 1e-12)
        previous = state.volume
        expect(state.fold.upperHeight).toBeGreaterThan(state.fold.lowerHeight)
        // Before the fold the far vertex is inside the watched circle; after it, outside.
        expect(state.watched.oppositePower < 0).toBe(state.blend < 0.5)
        expect(state.watched.oppositeDeterminant).toBeCloseTo(-2 * state.watched.area * state.watched.oppositePower, 12)
        expect(state.staticTriangles.length).toBe(analysis.triangleCount - 2)
      }
      // Volume is continuous across the join between the two halves of the timeline.
      expect(at(0.5 - 1e-9).volume).toBeCloseTo(at(0.5).volume, 6)
    }
  })

  it('clamps out-of-range inputs', () => {
    expect(liftState({ qx: 0, qy: 0, pointSet: 9 }, 2).analysis.index).toBe(2)
    expect(liftState({ qx: 0, qy: 0, pointSet: -3 }, -1).analysis.index).toBe(0)
    expect(liftState({ qx: 0, qy: 0, pointSet: 0 }, -1).fraction).toBe(0)
    expect(() => analyseSet(7)).toThrow()
  })
})
