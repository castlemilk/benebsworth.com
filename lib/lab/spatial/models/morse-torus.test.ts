import { describe, expect, it } from 'vitest'
import {
  STAGES, TIE, TIMELINE, TORUS_BETTI, clipPath, criticalCircles, criticalPoints, criticalValues, eulerFromCells, gaussianCurvature, height, isFlat,
  morsePolynomial, radians, reebCrossings, reebGraph, ringPath, saddleTieTilt, shoreline, shorelineWinding, splitMesh, sublevelTopology,
  torusMesh, torusPoint, tubePath, waterLevel, wetComplex, type TorusMesh,
} from './morse-torus'
import type { Vec3 } from '../types'

const TAU = 2 * Math.PI
const TILTS = [2, 10, 30, 45, 60, 75, 90]
const RATIOS = [0.2, 0.4, 0.6]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const wrapAngle = (angle: number) => angle - TAU * Math.round(angle / TAU)

/** (√(X² + Y²) − 1)² + Z² − ρ² in the body frame of the tilted torus: zero exactly on the surface. */
function implicitResidual([x, y, z]: Vec3, alpha: number, ratio: number) {
  const inPlane = y * Math.sin(alpha) - z * Math.cos(alpha), alongAxis = y * Math.cos(alpha) + z * Math.sin(alpha)
  return (Math.hypot(x, inPlane) - 1) ** 2 + alongAxis ** 2 - ratio ** 2
}

/** Critical points of h found without the closed form: Newton's method on central-difference derivatives from a grid of seeds. */
function numericalCriticalPoints(alpha: number, ratio: number) {
  const f = (t: number, p: number) => height(t, p, alpha, ratio)
  const e = 1e-4
  const gradient = (t: number, p: number) => [(f(t + e, p) - f(t - e, p)) / (2 * e), (f(t, p + e) - f(t, p - e)) / (2 * e)]
  const hessian = (t: number, p: number) => [
    (f(t + e, p) - 2 * f(t, p) + f(t - e, p)) / (e * e),
    (f(t + e, p + e) - f(t + e, p - e) - f(t - e, p + e) + f(t - e, p - e)) / (4 * e * e),
    (f(t, p + e) - 2 * f(t, p) + f(t, p - e)) / (e * e),
  ]
  const found: { theta: number; phi: number; value: number; determinant: number; trace: number }[] = []
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    let t = TAU * (a + 0.37) / 16, p = TAU * (b + 0.61) / 16, converged = false
    for (let step = 0; step < 80 && !converged; step++) {
      const [gt, gp] = gradient(t, p), [htt, htp, hpp] = hessian(t, p)
      if (Math.hypot(gt, gp) < 1e-9) { converged = true; break }
      const det = htt * hpp - htp * htp
      if (Math.abs(det) < 1e-9) break
      let dt = (hpp * gt - htp * gp) / det, dp = (htt * gp - htp * gt) / det
      const length = Math.hypot(dt, dp)
      if (length > 0.4) { dt *= 0.4 / length; dp *= 0.4 / length }
      t -= dt; p -= dp
    }
    if (!converged) continue
    t = wrapAngle(t); p = wrapAngle(p)
    if (found.some(q => Math.hypot(wrapAngle(q.theta - t), wrapAngle(q.phi - p)) < 1e-3)) continue
    const [htt, htp, hpp] = hessian(t, p)
    found.push({ theta: t, phi: p, value: f(t, p), determinant: htt * hpp - htp * htp, trace: htt + hpp })
  }
  return found.sort((x, y) => x.value - y.value)
}

/** Gaussian curvature and area element from finite-difference fundamental forms of the embedding. */
function numericalCurvature(theta: number, phi: number, alpha: number, ratio: number) {
  const e = 1e-3, X = (t: number, p: number) => torusPoint(t, p, alpha, ratio)
  const half = (a: Vec3, b: Vec3, scale: number): Vec3 => [(a[0] - b[0]) / scale, (a[1] - b[1]) / scale, (a[2] - b[2]) / scale]
  const centre = X(theta, phi)
  const Xt = half(X(theta + e, phi), X(theta - e, phi), 2 * e), Xp = half(X(theta, phi + e), X(theta, phi - e), 2 * e)
  const second = (plus: Vec3, minus: Vec3): Vec3 => [0, 1, 2].map(k => (plus[k] - 2 * centre[k] + minus[k]) / (e * e)) as Vec3
  const Xtt = second(X(theta + e, phi), X(theta - e, phi)), Xpp = second(X(theta, phi + e), X(theta, phi - e))
  const Xtp = half(sub(X(theta + e, phi + e), X(theta + e, phi - e)), sub(X(theta - e, phi + e), X(theta - e, phi - e)), 4 * e * e)
  const normal = cross(Xt, Xp), area = Math.hypot(...normal)
  const n: Vec3 = [normal[0] / area, normal[1] / area, normal[2] / area]
  const E = dot(Xt, Xt), F = dot(Xt, Xp), G = dot(Xp, Xp)
  return { curvature: (dot(Xtt, n) * dot(Xpp, n) - dot(Xtp, n) ** 2) / (E * G - F * F), area }
}

/** Rank over GF(2) of a matrix given as columns of row indices. */
function rankGF2(columns: number[][], rows: number) {
  const words = Math.ceil(rows / 32)
  const pivots = new Map<number, Uint32Array>()
  for (const column of columns) {
    const v = new Uint32Array(words)
    for (const row of column) v[row >>> 5] ^= 1 << (row & 31)
    for (;;) {
      let w = words - 1
      while (w >= 0 && v[w] === 0) w--
      if (w < 0) break
      const low = w * 32 + 31 - Math.clz32(v[w])
      const pivot = pivots.get(low)
      if (!pivot) { pivots.set(low, v); break }
      for (let k = 0; k <= w; k++) v[k] ^= pivot[k]
    }
  }
  return pivots.size
}

/** Betti numbers of the wet subcomplex by linear algebra on its boundary matrices, with no union-find and no Euler–Poincaré shortcut. */
function homologyGF2(mesh: TorusMesh, level: number): [number, number, number] {
  const { nTheta, nPhi, heights } = mesh
  const id = (i: number, j: number) => ((i + nTheta) % nTheta) * nPhi + (j + nPhi) % nPhi
  const vertex = new Map<number, number>(), edge = new Map<string, number>()
  heights.forEach((h, k) => { if (h <= level) vertex.set(k, vertex.size) })
  const d1: number[][] = [], d2: number[][] = []
  const addEdge = (a: number, b: number) => {
    if (!vertex.has(a) || !vertex.has(b)) return
    edge.set(`${Math.min(a, b)}-${Math.max(a, b)}`, d1.length)
    d1.push([vertex.get(a)!, vertex.get(b)!])
  }
  const addFace = (a: number, b: number, c: number) => {
    const sides = [[a, b], [b, c], [a, c]].map(([p, q]) => edge.get(`${Math.min(p, q)}-${Math.max(p, q)}`))
    if (sides.every(side => side !== undefined)) d2.push(sides as number[])
  }
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    addEdge(id(i, j), id(i + 1, j)); addEdge(id(i, j), id(i, j + 1)); addEdge(id(i, j), id(i + 1, j + 1))
  }
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    addFace(id(i, j), id(i + 1, j), id(i + 1, j + 1)); addFace(id(i, j), id(i + 1, j + 1), id(i, j + 1))
  }
  const r1 = rankGF2(d1, vertex.size), r2 = rankGF2(d2, d1.length)
  return [vertex.size - r1, d1.length - r1 - r2, d2.length - r2]
}

/**
 * Critical vertices of the piecewise-linear height function in Banchoff's sense: walk the six
 * neighbours of a vertex and count how often the walk crosses its height. Zero crossings is an
 * extremum, two is regular, four is a simple saddle.
 */
function polyhedralCriticalVertices(mesh: TorusMesh) {
  const { nTheta, nPhi, heights } = mesh
  const id = (i: number, j: number) => ((i + nTheta) % nTheta) * nPhi + (j + nPhi) % nPhi
  const found: { kind: 'minimum' | 'saddle' | 'maximum'; value: number; crossings: number }[] = []
  for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
    const v = id(i, j)
    const link = [id(i + 1, j), id(i + 1, j + 1), id(i, j + 1), id(i - 1, j), id(i - 1, j - 1), id(i, j - 1)]
    const lower = link.map(k => heights[k] < heights[v] || (heights[k] === heights[v] && k < v))
    const crossings = lower.filter((side, k) => side !== lower[(k + 1) % 6]).length
    if (crossings === 0) found.push({ kind: lower[0] ? 'maximum' : 'minimum', value: heights[v], crossings })
    else if (crossings > 2) found.push({ kind: 'saddle', value: heights[v], crossings })
  }
  return found.sort((a, b) => a.value - b.value)
}

const triangleArea = (a: Vec3, b: Vec3, c: Vec3) => Math.hypot(...cross(sub(b, a), sub(c, a))) / 2
function surfaceArea(vertices: Vec3[], indices: number[]) {
  let area = 0
  for (let k = 0; k < indices.length; k += 3) area += triangleArea(vertices[indices[k]], vertices[indices[k + 1]], vertices[indices[k + 2]])
  return area
}

describe('critical points of the height function', () => {
  it('reproduces Milnor’s upright torus: indices 0, 1, 1, 2 and four sublevel shapes', () => {
    // Milnor, Morse Theory (1963), the opening example: the torus tangent to a plane has critical points
    // p, q, r, s of index 0, 1, 1, 2, and M^a is empty, a 2-cell, a cylinder, a compact manifold
    // of genus one with a circle as boundary, then the full torus.
    const upright = radians(90)
    expect(criticalPoints(upright, 0.4).map(point => point.index)).toEqual([0, 1, 1, 2])
    expect(criticalValues(upright, 0.4).map(value => Number(value.toFixed(12)))).toEqual([-1.4, -0.6, 0.6, 1.4])
    const names = [-1.5, -1, 0, 1, 1.5].map(level => sublevelTopology(level, upright, 0.4).name)
    expect(names).toEqual(['nothing', 'disc', 'cylinder', 'torus minus a disc', 'torus'])
    expect(STAGES.map(stage => stage.euler)).toEqual([0, 1, 0, -1, 0])
    // χ of a compact connected surface of genus g with k boundary circles is 2 − 2g − k.
    expect([[0, 1], [0, 2], [1, 1], [1, 0]].map(([g, k]) => 2 - 2 * g - k)).toEqual(STAGES.slice(1).map(stage => stage.euler))
    for (const stage of STAGES) expect(stage.betti[0] - stage.betti[1] + stage.betti[2]).toBe(stage.euler)
  })

  it('puts the critical heights at ±sin α ± ρ', () => {
    const at = (tilt: number, ratio: number) => criticalValues(radians(tilt), ratio).map(value => Number(value.toFixed(4)))
    expect(at(60, 0.4)).toEqual([-1.266, -0.466, 0.466, 1.266])
    expect(at(30, 0.4)).toEqual([-0.9, -0.1, 0.1, 0.9])
    expect(at(2, 0.4)).toEqual([-0.4349, -0.3651, 0.3651, 0.4349])
    expect(at(0, 0.4)).toEqual([-0.4, -0.4, 0.4, 0.4])
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const alpha = radians(tilt)
      for (const point of criticalPoints(alpha, ratio)) {
        expect(height(point.theta, point.phi, alpha, ratio)).toBeCloseTo(point.value, 12)
        expect(torusPoint(point.theta, point.phi, alpha, ratio)[0]).toBeCloseTo(0, 12)
      }
      expect(criticalPoints(alpha, ratio).map(point => point.value)).toEqual(criticalValues(alpha, ratio))
    }
  })

  it('agrees with critical points found numerically, and with the sign of their Hessian determinant', () => {
    for (const tilt of [1, 10, 23.578, 30, 60, 85, 90]) for (const ratio of RATIOS) {
      const alpha = radians(tilt)
      const numeric = numericalCriticalPoints(alpha, ratio), exact = criticalPoints(alpha, ratio)
      expect(numeric).toHaveLength(4)
      numeric.forEach((found, n) => expect(found.value).toBeCloseTo(exact[n].value, 7))
      for (const found of numeric) {
        const match = exact.find(point => Math.hypot(wrapAngle(point.theta - found.theta), wrapAngle(point.phi - found.phi)) < 1e-4)
        expect(match).toBeDefined()
        const index = found.determinant < 0 ? 1 : found.trace > 0 ? 0 : 2
        expect(index).toBe(match!.index)
        expect(Math.sign(found.determinant)).toBe(Math.sign(match!.curvature))
        // In orthonormal coordinates the Hessian determinant of a height function is the Gaussian curvature.
        const metric = (ratio * (1 + ratio * Math.cos(found.phi))) ** 2
        expect(found.determinant / metric).toBeCloseTo(match!.curvature, 4)
      }
    }
  })

  it('has the saddles swap order when sin α = ρ, where the level plane is the Villarceau plane', () => {
    expect(saddleTieTilt(0.4) * 180 / Math.PI).toBeCloseTo(23.578, 3)
    expect(saddleTieTilt(0.5) * 180 / Math.PI).toBeCloseTo(30, 10)
    const saddles = (tilt: number) => criticalPoints(radians(tilt), 0.4).filter(point => point.index === 1).map(point => point.side)
    expect(saddles(10)).toEqual(['high', 'low'])
    expect(saddles(60)).toEqual(['low', 'high'])
    for (const ratio of RATIOS) {
      const alpha = saddleTieTilt(ratio)
      expect(reebGraph(alpha, ratio).regime).toBe('tie')
      expect(criticalValues(alpha, ratio).slice(1, 3)).toEqual([0, 0])
      // Villarceau (1848): the bitangent plane through the centre cuts the torus in two circles of radius R.
      for (const side of [-1, 1]) for (let n = 0; n < 60; n++) {
        const t = TAU * n / 60
        expect(Math.abs(implicitResidual([side * ratio + Math.cos(t), 0, Math.sin(t)], alpha, ratio))).toBeLessThan(1e-12)
      }
      for (const point of criticalPoints(alpha, ratio).filter(item => item.index === 1)) {
        const [x, y, z] = torusPoint(point.theta, point.phi, alpha, ratio)
        expect(y).toBeCloseTo(0, 12)
        expect(Math.hypot(x - ratio, z)).toBeCloseTo(1, 12)
        expect(Math.hypot(x + ratio, z)).toBeCloseTo(1, 12)
      }
      // The meshed shoreline follows the two circles. Its worst error is beside the crossings, where a
      // mesh saddle a height δ off level opens the cross into a hyperbola about √δ wide.
      const loops = shoreline(torusMesh(alpha, ratio, 96, 48), 0)
      expect(loops.length).toBeGreaterThan(0)
      for (const loop of loops) for (const [x, , z] of loop.points) {
        expect(Math.min(Math.abs(Math.hypot(x - ratio, z) - 1), Math.abs(Math.hypot(x + ratio, z) - 1))).toBeLessThan(0.03)
      }
    }
  })
})

describe('curvature and the Gauss map', () => {
  it('matches a finite-difference Gaussian curvature and has K > 0 at extrema, K < 0 at saddles', () => {
    for (const ratio of RATIOS) for (const phi of [0, 0.7, 1.4, 2.2, Math.PI, 4.1, 5.5]) {
      expect(numericalCurvature(1.1, phi, radians(35), ratio).curvature).toBeCloseTo(gaussianCurvature(phi, ratio), 4)
    }
    for (const tilt of TILTS) for (const point of criticalPoints(radians(tilt), 0.4)) {
      expect(Math.sign(point.curvature)).toBe(point.index === 1 ? -1 : 1)
    }
    expect(gaussianCurvature(Math.PI / 2, 0.4)).toBeCloseTo(0, 12)
    // Outer and inner equator for ρ = 0.4, in units of 1/R²: 1/(ρ(1 + ρ)) and −1/(ρ(1 − ρ)).
    expect(gaussianCurvature(0, 0.4)).toBeCloseTo(1.786, 3)
    expect(gaussianCurvature(Math.PI, 0.4)).toBeCloseTo(-4.167, 3)
  })

  it('integrates to Gauss–Bonnet zero and to total absolute curvature 8π', () => {
    // Gauss–Bonnet: ∫K dA = 2πχ = 0. Chern–Lashof: ∫|K| dA ≥ 2π(4 − χ) = 8π, with equality here,
    // so the mean number of critical points of a height function over all directions is 8π / 2π = 4.
    for (const ratio of RATIOS) {
      const nTheta = 12, nPhi = 720, cell = (TAU / nTheta) * (TAU / nPhi)
      let total = 0, absolute = 0, area = 0
      for (let i = 0; i < nTheta; i++) for (let j = 0; j < nPhi; j++) {
        const local = numericalCurvature(TAU * (i + 0.5) / nTheta, TAU * (j + 0.5) / nPhi, radians(35), ratio)
        total += local.curvature * local.area * cell
        absolute += Math.abs(local.curvature) * local.area * cell
        area += local.area * cell
      }
      expect(total).toBeCloseTo(0, 4)
      expect(absolute / (8 * Math.PI)).toBeCloseTo(1, 4)
      expect(absolute / TAU).toBeCloseTo(4, 3)
      // Pappus: the area of a torus is 4π²Rr.
      expect(area / (4 * Math.PI ** 2 * ratio)).toBeCloseTo(1, 5)
    }
  })
})

describe('Morse and Morse–Bott counts', () => {
  it('is a perfect Morse function at every tilt: 1 − 2 + 1 = 0 and c_k = b_k', () => {
    expect(TORUS_BETTI).toEqual([1, 2, 1])
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const [c0, c1, c2] = morsePolynomial(radians(tilt), ratio)
      expect([c0, c1, c2]).toEqual(TORUS_BETTI)
      expect(c0 - c1 + c2).toBe(0)
      // Strong Morse inequalities.
      expect(c0).toBeGreaterThanOrEqual(TORUS_BETTI[0])
      expect(c1 - c0).toBeGreaterThanOrEqual(TORUS_BETTI[1] - TORUS_BETTI[0])
      expect(eulerFromCells(Infinity, radians(tilt), ratio)).toBe(0)
    }
  })

  it('builds χ of every sublevel set from the cells below the water', () => {
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const alpha = radians(tilt), values = criticalValues(alpha, ratio)
      const probes = [values[0] - 0.05, ...values.slice(0, 3).map((value, n) => (value + values[n + 1]) / 2), values[3] + 0.05]
      probes.forEach((level, passed) => {
        const stage = sublevelTopology(level, alpha, ratio)
        expect(stage.passed).toBe(passed)
        expect(stage.euler).toBe(eulerFromCells(level, alpha, ratio))
      })
    }
  })

  it('treats the flat torus as Morse–Bott: two critical circles and no disc stage', () => {
    // Bott (1954): for nondegenerate critical manifolds the count is Σ t^index P_t(C), here (1 + t) + t(1 + t).
    expect(isFlat(0)).toBe(true)
    expect(criticalPoints(0, 0.4)).toEqual([])
    expect(criticalCircles(0, 0.4).map(circle => [circle.bottIndex, circle.value])).toEqual([[0, -0.4], [1, 0.4]])
    expect(criticalCircles(radians(1), 0.4)).toEqual([])
    expect(morsePolynomial(0, 0.4)).toEqual(TORUS_BETTI)
    expect([-0.5, -0.4, 0, 0.39, 0.4, 0.5].map(level => sublevelTopology(level, 0, 0.4).name))
      .toEqual(['nothing', 'cylinder', 'cylinder', 'cylinder', 'torus', 'torus'])
    for (const level of [-0.5, 0, 0.5]) expect(eulerFromCells(level, 0, 0.4)).toBe(0)
    // Where the Gaussian curvature vanishes the Hessian is degenerate: those are the two critical circles.
    for (const circle of criticalCircles(0, 0.4)) expect(gaussianCurvature(circle.phi, 0.4)).toBeCloseTo(0, 12)
  })

  it('splits each critical circle into a pair 2 sin α apart under any tilt', () => {
    for (const tilt of [0.5, 1, 2, 5, 20]) {
      const alpha = radians(tilt), [low, lower, upper, high] = criticalValues(alpha, 0.4)
      expect(lower - low).toBeCloseTo(2 * Math.sin(alpha), 12)
      expect(high - upper).toBeCloseTo(2 * Math.sin(alpha), 12)
      expect(criticalPoints(alpha, 0.4).map(point => point.index)).toEqual([0, 1, 1, 2])
    }
    expect(2 * Math.sin(radians(2))).toBeCloseTo(0.0698, 4)
    // Above the tie the tails stop growing at 2ρ and the loop takes over.
    const [low, lower, upper] = criticalValues(radians(60), 0.4)
    expect(lower - low).toBeCloseTo(0.8, 12)
    expect(upper - lower).toBeCloseTo(2 * (Math.sin(radians(60)) - 0.4), 12)
  })

  it('is odd under the half turn (θ, φ) → (θ + π, −φ), so the critical heights are symmetric', () => {
    for (const [theta, phi] of [[0.3, 1.1], [2.2, 4.0], [5.1, 0.2]]) {
      expect(height(theta + Math.PI, -phi, radians(37), 0.45)).toBeCloseTo(-height(theta, phi, radians(37), 0.45), 12)
    }
    const values = criticalValues(radians(37), 0.45)
    expect(values.map(value => -value).reverse()).toEqual(values)
  })
})

describe('the triangulated torus', () => {
  it('is a closed torus: V − E + F = 1152 − 3456 + 2304 = 0, every vertex on the surface', () => {
    const mesh = torusMesh(radians(60), 0.4)
    const whole = wetComplex(mesh, 10)
    expect([whole.vertices, whole.edges, whole.faces, whole.euler]).toEqual([1152, 3456, 2304, 0])
    expect(whole.betti).toEqual(TORUS_BETTI)
    expect(wetComplex(mesh, -10)).toEqual({ vertices: 0, edges: 0, faces: 0, euler: 0, betti: [0, 0, 0] })
    mesh.points.forEach((point, k) => {
      expect(Math.abs(implicitResidual(point, radians(60), 0.4))).toBeLessThan(1e-12)
      expect(point[1]).toBe(mesh.heights[k])
    })
  })

  it('counts the predicted χ and Betti numbers on the wet submesh between critical heights', () => {
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, ratio), values = criticalValues(alpha, ratio)
      const levels = [values[0] - 0.05, ...values.slice(0, 3).flatMap((value, n) => [0.25, 0.5, 0.75].map(u => value + u * (values[n + 1] - value))), values[3] + 0.05]
      for (const level of levels) {
        const predicted = sublevelTopology(level, alpha, ratio), counted = wetComplex(mesh, level)
        expect(counted.euler).toBe(predicted.euler)
        expect(counted.betti).toEqual(predicted.betti)
        expect(counted.vertices - counted.edges + counted.faces).toBe(counted.euler)
      }
    }
  })

  it('agrees with Betti numbers from GF(2) boundary-matrix ranks', () => {
    for (const [tilt, ratio] of [[60, 0.4], [10, 0.4], [90, 0.6], [2, 0.4], [0, 0.4]]) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, ratio)
      for (const fraction of [0.05, 0.225, 0.5, 0.775, 1]) {
        const level = waterLevel(fraction, alpha, ratio)
        expect(homologyGF2(mesh, level)).toEqual(wetComplex(mesh, level).betti)
      }
    }
    // A coarser mesh and awkward levels, including ones that fall inside the critical bands.
    const coarse = torusMesh(radians(40), 0.5, 24, 12)
    for (let level = -1.2; level <= 1.2; level += 0.07) expect(homologyGF2(coarse, level)).toEqual(wetComplex(coarse, level).betti)
  })

  it('has exactly one polyhedral minimum, two simple saddles and one maximum, close to the smooth ones', () => {
    // Banchoff (1970), critical points of polyhedral surfaces: the same 1 − 2 + 1 = 0 holds vertex by vertex.
    for (const tilt of [1, 2, 10, 23, 24, 30, 45, 60, 75, 82, 90]) for (const ratio of [0.2, 0.4, 0.55, 0.6]) {
      const alpha = radians(tilt), found = polyhedralCriticalVertices(torusMesh(alpha, ratio))
      expect(found.map(vertex => vertex.kind)).toEqual(['minimum', 'saddle', 'saddle', 'maximum'])
      expect(found.every(vertex => vertex.kind !== 'saddle' || vertex.crossings === 4)).toBe(true)
      const exact = criticalValues(alpha, ratio)
      // The nearest vertex is at most half a 15° tube step from a critical point.
      found.forEach((vertex, n) => expect(Math.abs(vertex.value - exact[n])).toBeLessThanOrEqual(ratio * (1 - Math.cos(Math.PI / 24)) + 1e-12))
    }
  })

  it('disagrees with the smooth prediction only inside a band ρ(1 − cos 7.5°) around a critical height', () => {
    for (const tilt of [2, 10, 30, 60, 82, 90]) for (const ratio of [0.2, 0.4, 0.6]) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, ratio), values = criticalValues(alpha, ratio)
      const breaks = [...new Set([...mesh.heights, ...values])].sort((a, b) => a - b)
      const probes = breaks.flatMap((level, n) => n + 1 < breaks.length ? [level, (level + breaks[n + 1]) / 2] : [level])
      let widest = 0
      for (const level of probes) {
        const predicted = sublevelTopology(level, alpha, ratio), counted = wetComplex(mesh, level)
        if (counted.euler !== predicted.euler || counted.betti.join() !== predicted.betti.join()) {
          widest = Math.max(widest, Math.min(...values.map(value => Math.abs(value - level))))
        }
      }
      expect(widest).toBeLessThanOrEqual(ratio * (1 - Math.cos(Math.PI / 24)) + 1e-12)
      expect(widest).toBeLessThan(0.006)
    }
  })
})

describe('shorelines and the Reeb graph', () => {
  it('counts 0, 1, 2, 1, 0 loops by marching triangles, each in the water plane and on the torus', () => {
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, ratio), graph = reebGraph(alpha, ratio)
      for (const fraction of [0.04, 0.16, 0.225, 0.29, 0.42, 0.5, 0.58, 0.71, 0.775, 0.84, 0.97]) {
        const level = waterLevel(fraction, alpha, ratio), loops = shoreline(mesh, level)
        expect(loops.length).toBe(sublevelTopology(level, alpha, ratio).loops)
        expect(loops.length).toBe(reebCrossings(graph, level))
        for (const loop of loops) {
          expect(loop.points[0]).toEqual(loop.points[loop.points.length - 1])
          for (const point of loop.points) {
            expect(point[1]).toBe(level)
            expect(Math.abs(implicitResidual(point, alpha, ratio))).toBeLessThan(0.012)
          }
        }
      }
    }
  })

  it('winds the two middle shorelines round the tube when steep and round the axis when shallow', () => {
    const middle = (tilt: number, ratio: number) => shoreline(torusMesh(radians(tilt), ratio), 0).map(loop => loop.winding.map(Math.abs))
    expect(middle(60, 0.4)).toEqual([[0, 1], [0, 1]])
    expect(middle(90, 0.4)).toEqual([[0, 1], [0, 1]])
    expect(middle(24, 0.4)).toEqual([[0, 1], [0, 1]])
    expect(middle(23, 0.4)).toEqual([[1, 0], [1, 0]])
    expect(middle(2, 0.4)).toEqual([[1, 0], [1, 0]])
    expect(middle(0, 0.4)).toEqual([[1, 0], [1, 0]])
    expect([60, 24, 23, 0].map(tilt => shorelineWinding(radians(tilt), 0.4))).toEqual(['tube', 'tube', 'axis', 'axis'])
    expect(shorelineWinding(saddleTieTilt(0.4), 0.4)).toBe('none')
    // In the disc and torus-minus-a-disc stages the single shoreline bounds a disc: no net winding.
    for (const fraction of [0.225, 0.775]) {
      const alpha = radians(60), loops = shoreline(torusMesh(alpha, 0.4), waterLevel(fraction, alpha, 0.4))
      expect(loops.map(loop => loop.winding)).toEqual([[0, 0]])
    }
  })

  it('draws a Reeb graph with one loop (the genus), no loop at the tie and no tails when flat', () => {
    // Cole-McLaughlin et al. (2004): the Reeb graph of a simple Morse function on a closed
    // orientable surface of genus g has exactly g loops.
    for (const tilt of TILTS) for (const ratio of RATIOS) {
      const graph = reebGraph(radians(tilt), ratio)
      expect(graph.edges.length - graph.nodes.length + 1).toBe(1)
      expect(graph.cycles).toBe(1)
      expect(graph.nodes.map(node => node.value)).toEqual(criticalValues(radians(tilt), ratio))
      expect(graph.regime).toBe(Math.sin(radians(tilt)) > ratio ? 'steep' : 'shallow')
    }
    const tie = reebGraph(saddleTieTilt(0.4), 0.4)
    expect([tie.nodes.length, tie.edges.length, tie.cycles]).toEqual([3, 2, 0])
    expect(reebCrossings(tie, -0.1)).toBe(1)
    expect(reebCrossings(tie, 0.1)).toBe(1)
    const flat = reebGraph(0, 0.4)
    expect(flat.nodes.map(node => node.kind)).toEqual(['minimum circle', 'maximum circle'])
    expect([flat.edges.length, flat.cycles, reebCrossings(flat, 0), reebCrossings(flat, 0.41)]).toEqual([2, 1, 2, 0])
    expect(reebGraph(radians(30), 0.5).regime).toBe('tie')
  })
})

describe('timeline and clipping', () => {
  it('pins the critical heights to fixed timeline positions and keeps every stop inside its stage', () => {
    expect(TIMELINE.knots).toEqual([0.1, 0.35, 0.65, 0.9])
    for (const tilt of [1, ...TILTS]) for (const ratio of RATIOS) {
      const alpha = radians(tilt), values = criticalValues(alpha, ratio)
      TIMELINE.knots.forEach((knot, n) => expect(waterLevel(knot, alpha, ratio)).toBeCloseTo(values[n], 12))
      expect(waterLevel(0, alpha, ratio)).toBeCloseTo(values[0] - TIMELINE.margin, 12)
      expect(waterLevel(1, alpha, ratio)).toBeCloseTo(values[3] + TIMELINE.margin, 12)
      expect(waterLevel(0.5, alpha, ratio)).toBe(0)
      expect([0.225, 0.5, 0.775, 1].map(stop => sublevelTopology(waterLevel(stop, alpha, ratio), alpha, ratio).name))
        .toEqual(['disc', 'cylinder', 'torus minus a disc', 'torus'])
      for (let n = 1; n <= 200; n++) expect(waterLevel(n / 200, alpha, ratio)).toBeGreaterThanOrEqual(waterLevel((n - 1) / 200, alpha, ratio))
    }
    expect(waterLevel(-1, 1, 0.4)).toBe(waterLevel(0, 1, 0.4))
    expect(waterLevel(2, 1, 0.4)).toBe(waterLevel(1, 1, 0.4))
  })

  it('cuts the mesh into wet and dry parts that tile the whole surface', () => {
    for (const tilt of [0, 2, 30, 60, 90]) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, 0.4)
      const whole = splitMesh(mesh, 10)
      expect([whole.wet.length, whole.dry.length, whole.cuts.length]).toEqual([3 * 2304, 0, 0])
      const total = surfaceArea(mesh.points, whole.wet)
      // The inscribed mesh falls short of Pappus’s 4π²ρ by about half a percent.
      expect(total / (4 * Math.PI ** 2 * 0.4)).toBeGreaterThan(0.99)
      expect(total / (4 * Math.PI ** 2 * 0.4)).toBeLessThan(1)
      for (const fraction of [0.05, 0.225, 0.4, 0.5, 0.775, 0.95]) {
        const level = waterLevel(fraction, alpha, 0.4), split = splitMesh(mesh, level)
        const vertices = [...mesh.points, ...split.cuts]
        expect(surfaceArea(vertices, split.wet) + surfaceArea(vertices, split.dry)).toBeCloseTo(total, 9)
        for (const cut of split.cuts) expect(cut[1]).toBe(level)
        // A vertex within TIE of the level is wet by definition (see `isWetHeight`).
        for (const k of split.wet) expect(vertices[k][1]).toBeLessThanOrEqual(level + TIE)
        for (const k of split.dry) expect(vertices[k][1]).toBeGreaterThanOrEqual(level)
        expect(Math.max(...split.wet, ...split.dry, 0)).toBeLessThan(vertices.length)
      }
    }
  })

  it('clips grid circles into runs that stay on their side of the water', () => {
    const alpha = radians(60), mesh = torusMesh(alpha, 0.4)
    for (const path of [ringPath(mesh, 0), ringPath(mesh, 9), tubePath(mesh, 0), tubePath(mesh, 14)]) {
      expect(path[0]).toBe(path[path.length - 1])
      for (const level of [-2, -0.7, 0, 0.31, 2]) {
        const { wet, dry } = clipPath(mesh, path, level)
        for (const run of wet) for (const point of run) expect(point[1]).toBeLessThanOrEqual(level + 1e-12)
        for (const run of dry) for (const point of run) expect(point[1]).toBeGreaterThanOrEqual(level - 1e-12)
        // Every run of a cut circle starts and ends on the water plane, and wet and dry runs alternate.
        expect(wet.length).toBe(wet.length + dry.length > 1 ? dry.length : wet.length)
        if (wet.length + dry.length > 1) for (const run of [...wet, ...dry]) {
          expect(run[0][1]).toBe(level)
          expect(run[run.length - 1][1]).toBe(level)
        }
      }
    }
    expect(clipPath(mesh, ringPath(mesh, 0), 2).dry).toEqual([])
    expect(clipPath(mesh, ringPath(mesh, 0), -2).wet).toEqual([])
  })
})

describe('review regressions', () => {
  it('counts a vertex at the water level as wet, whatever the last bit of its height', () => {
    // At tilt 60° the stops Bowl and One hole left to close put the water at ∓sin 60°, which is the
    // height of the mesh vertices at θ = ∓90°, φ = 60°. The count must not depend on rounding there.
    for (const [tilt, ratio] of [[60, 0.4], [30, 0.4], [90, 0.4], [45, 0.6], [15, 0.25]] as const) {
      const alpha = radians(tilt), mesh = torusMesh(alpha, ratio), total = mesh.heights.length
      for (const fraction of [0.225, 0.775]) {
        const level = waterLevel(fraction, alpha, ratio), exact = wetComplex(mesh, level)
        for (const nudge of [-1e-12, -1e-14, 1e-14, 1e-12]) {
          expect(wetComplex(mesh, level + nudge)).toEqual(exact)
          expect(shoreline(mesh, level + nudge).length).toBe(shoreline(mesh, level).length)
        }
      }
      // h is odd under the half turn, so #{h ≤ c} + #{h ≤ −c} = V + #{h = c}.
      const level = waterLevel(0.775, alpha, ratio)
      const ties = [...mesh.heights].filter(value => Math.abs(value - level) < 1e-9).length
      expect(ties).toBeGreaterThan(0)
      expect(wetComplex(mesh, level).vertices + wetComplex(mesh, -level).vertices).toBe(total + ties)
    }
    const mesh = torusMesh(radians(60), 0.4)
    expect(wetComplex(mesh, -Math.sin(radians(60)))).toMatchObject({ vertices: 123, edges: 325, faces: 203, euler: 1 })
    expect(wetComplex(mesh, Math.sin(radians(60)))).toMatchObject({ vertices: 1031, edges: 3051, faces: 2019, euler: -1 })
  })

  it('is not Morse–Smale upright, and sends the upper saddle to the minimum once tilted', () => {
    // Steepest descent in the induced metric ds² = (1 + ρ cos φ)² dθ² + ρ² dφ², by RK4 on a
    // finite-difference gradient of `height`. No closed form from the model is used for the path.
    const ratio = 0.4, e = 1e-6
    const descend = (alpha: number, side: 1 | -1) => {
      const upper = criticalPoints(alpha, ratio)[2]
      const slope = (theta: number, phi: number): [number, number] => [
        -(height(theta + e, phi, alpha, ratio) - height(theta - e, phi, alpha, ratio)) / (2 * e) / (1 + ratio * Math.cos(phi)) ** 2,
        -(height(theta, phi + e, alpha, ratio) - height(theta, phi - e, alpha, ratio)) / (2 * e) / ratio ** 2,
      ]
      let theta = upper.theta + side * 1e-3, phi = upper.phi
      const step = 5e-3
      for (let n = 0; n < 400_000; n++) {
        const k1 = slope(theta, phi), k2 = slope(theta + step / 2 * k1[0], phi + step / 2 * k1[1])
        const k3 = slope(theta + step / 2 * k2[0], phi + step / 2 * k2[1]), k4 = slope(theta + step * k3[0], phi + step * k3[1])
        theta += step / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
        phi += step / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
        if (n > 2000 && Math.hypot(...k1) < 1e-7) break
      }
      return height(theta, phi, alpha, ratio)
    }
    // Upright: h is even under φ → 2π − φ about the inner equator φ = π, so the equator is invariant
    // under the flow, and on it h = (1 − ρ) sin θ falls monotonically from one saddle to the other.
    const upright = Math.PI / 2
    for (const theta of [0.3, 1.1, 2.9, 4.4]) for (const delta of [0.05, 0.4]) {
      expect(height(theta, Math.PI + delta, upright, ratio)).toBeCloseTo(height(theta, Math.PI - delta, upright, ratio), 12)
    }
    for (const side of [1, -1] as const) expect(descend(upright, side)).toBeCloseTo(-(1 - ratio), 4)
    // Tilted, on either side of the saddle swap: both branches end at the minimum, not the other saddle.
    for (const tilt of [89, 60, 30, 10]) for (const side of [1, -1] as const) {
      const alpha = radians(tilt)
      expect(descend(alpha, side)).toBeCloseTo(criticalValues(alpha, ratio)[0], 4)
    }
  })
})
