import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  DEG, classify, dandelinGeometry, dandelinState, distance, dot, eccentricity, fixed, focalRelation, fromPlane,
  generatorDirection, planeIncidence, polarSectionPoint, scale, sectionArcs, sectionPoint, sub, toPlane,
  type DandelinGeometry, type DandelinInput,
} from './dandelin-spheres'

const TAU = 2 * Math.PI
const DEFAULT: DandelinInput = { alphaDeg: 30, betaDeg: 60, offset: 1 }
const HYPERBOLA: DandelinInput = { alphaDeg: 35, betaDeg: 10, offset: 0.6 }
const PARABOLA: DandelinInput = { alphaDeg: 30, betaDeg: 30, offset: 1 }
const CIRCLE: DandelinInput = { alphaDeg: 30, betaDeg: 90, offset: 1 }

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])

function lehmer(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** Seeded draws of (α, β, d) that stay at least 2° away from the parabola and from both ends of β. */
function randomInputs(count: number, seed: number, want: 'ellipse' | 'hyperbola' | 'any'): DandelinInput[] {
  const next = lehmer(seed)
  const inputs: DandelinInput[] = []
  while (inputs.length < count) {
    const alphaDeg = 15 + 35 * next()
    const betaDeg = 2 + 86 * next()
    const offset = 0.4 + 1.2 * next()
    if (Math.abs(betaDeg - alphaDeg) < 2) continue
    if (want !== 'any' && classify(alphaDeg, betaDeg) !== want) continue
    inputs.push({ alphaDeg, betaDeg, offset })
  }
  return inputs
}

/** Shortest distance from a point to the full line through the apex along a generator. */
const distanceToGenerator = (centre: Vec3, direction: Vec3) => norm(cross(centre, direction))

/** Minimise a unimodal function on [lo, hi] by golden-section search. */
function goldenMin(f: (x: number) => number, lo: number, hi: number): number {
  const ratio = (Math.sqrt(5) - 1) / 2
  let a = lo
  let b = hi
  for (let i = 0; i < 120; i++) {
    const c = b - ratio * (b - a)
    const d = a + ratio * (b - a)
    if (f(c) < f(d)) b = d
    else a = c
  }
  return (a + b) / 2
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo
  let b = hi
  let fa = f(a)
  for (let i = 0; i < 200; i++) {
    const mid = (a + b) / 2
    const fm = f(mid)
    if ((fa < 0) === (fm < 0)) { a = mid; fa = fm } else b = mid
  }
  return (a + b) / 2
}

/** Solve a small dense linear system by Gaussian elimination with partial pivoting. */
function solve(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length
  const a = matrix.map((row, i) => [...row, rhs[i]])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row
    ;[a[col], a[pivot]] = [a[pivot], a[col]]
    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / a[col][col]
      for (let k = col; k <= n; k++) a[row][k] -= factor * a[col][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let row = n - 1; row >= 0; row--) {
    let sum = a[row][n]
    for (let k = row + 1; k < n; k++) sum -= a[row][k] * x[k]
    x[row] = sum / a[row][row]
  }
  return x
}

/**
 * Eccentricity of the conic through five in-plane points, with no reference to cones or spheres:
 * fit A u² + B uv + C v² + D u + E v = 1, move to the centre, and read the axes off the eigenvalues
 * of the quadratic form. Works for ellipses and hyperbolas whose curve misses the in-plane origin.
 */
function fittedEccentricity(points: [number, number][]): number {
  const [A, B, C, D, E] = solve(points.map(([u, v]) => [u * u, u * v, v * v, u, v]), points.map(() => 1))
  const det = 4 * A * C - B * B
  const u0 = (B * E - 2 * C * D) / det
  const v0 = (B * D - 2 * A * E) / det
  // In centred coordinates the conic is A x² + B xy + C y² = K.
  const K = 1 - (A * u0 * u0 + B * u0 * v0 + C * v0 * v0 + D * u0 + E * v0)
  const mean = (A + C) / 2
  const spread = Math.hypot((A - C) / 2, B / 2)
  const lambdas = [(mean + spread) / K, (mean - spread) / K]
  if (lambdas[0] > 0 && lambdas[1] > 0) {
    // x²/a² + y²/b² = 1 with 1/a² the smaller eigenvalue.
    return Math.sqrt(1 - Math.min(...lambdas) / Math.max(...lambdas))
  }
  // x²/a² − y²/b² = 1: the positive eigenvalue is 1/a², the negative one −1/b².
  const positive = Math.max(...lambdas)
  const negative = Math.min(...lambdas)
  return Math.sqrt(1 + positive / -negative)
}

/** Five section points in in-plane coordinates measured from F₁, which is never on the curve. */
const fivePoints = (g: DandelinGeometry, phis: number[]): [number, number][] =>
  phis.map(phi => { const p = sectionPoint(g, phi)!; return [p.u - g.sphere1.focusU, p.v] })

describe('Dandelin spheres: the spheres really are tangent to the cone and to the plane', () => {
  it('places both spheres so that centre-to-plane and centre-to-generator distances equal the radius', () => {
    for (const input of [DEFAULT, HYPERBOLA, CIRCLE, ...randomInputs(60, 11, 'any')]) {
      const g = dandelinGeometry(input)
      for (const sphere of [g.sphere1, g.sphere2]) {
        expect(sphere).not.toBeNull()
        if (!sphere) continue
        expect(Math.abs(dot(sphere.centre, g.normal) - g.offset)).toBeCloseTo(sphere.radius, 11)
        for (const phi of [0, 0.7, 2.1, 3.3, 5.5]) {
          expect(distanceToGenerator(sphere.centre, generatorDirection(g, phi))).toBeCloseTo(sphere.radius, 11)
        }
        // The focus is on the plane and on the sphere.
        expect(dot(sphere.focus, g.normal)).toBeCloseTo(g.offset, 11)
        expect(distance(sphere.focus, sphere.centre)).toBeCloseTo(sphere.radius, 11)
        const [u, v] = toPlane(g, sphere.focus)
        expect(u).toBeCloseTo(sphere.focusU, 11)
        expect(v).toBeCloseTo(0, 12)
      }
      // Sphere 1 lies on the apex side of the plane. Sphere 2 is across the plane for an ellipse; for
      // a hyperbola it is in the other nappe, which is on the apex side of the plane as well.
      expect(dot(g.sphere1.centre, g.normal)).toBeLessThan(g.offset)
      expect(Math.sign(dot(g.sphere2!.centre, g.normal) - g.offset)).toBe(g.kind === 'hyperbola' ? -1 : 1)
      expect(Math.sign(g.sphere2!.centreZ)).toBe(g.kind === 'hyperbola' ? -1 : 1)
    }
  })

  it('finds the same two sphere centres by a numerical search that knows nothing of the closed form', () => {
    for (const input of [DEFAULT, HYPERBOLA, ...randomInputs(20, 23, 'any')]) {
      const g = dandelinGeometry(input)
      // For a centre at height c: how far the nearest point of one generator is, found by minimising
      // over the slant distance, minus how far the plane is.
      const mismatch = (c: number) => {
        const direction = generatorDirection(g, 1.234)
        const along = goldenMin(t => distance(scale(direction, t), [0, 0, c]), -Math.abs(c) - 1, Math.abs(c) + 1)
        return distance(scale(direction, along), [0, 0, c]) - Math.abs(c * g.sinB - g.offset)
      }
      const crossing = g.offset / g.sinB
      // Between the apex and the axis crossing the mismatch changes sign exactly once: sphere 1.
      expect(bisect(mismatch, 1e-6, crossing)).toBeCloseTo(g.sphere1.centreZ, 6)
      const second = g.kind === 'ellipse'
        ? bisect(mismatch, crossing, 40 * g.sphere2!.centreZ)
        : bisect(mismatch, 40 * g.sphere2!.centreZ, -1e-6)
      expect(second / g.sphere2!.centreZ).toBeCloseTo(1, 6)
    }
  })

  it('touches the cone along a horizontal circle at height c cos²α and slant distance c cos α', () => {
    for (const input of [DEFAULT, HYPERBOLA, ...randomInputs(20, 37, 'any')]) {
      const g = dandelinGeometry(input)
      for (const sphere of [g.sphere1, g.sphere2!]) {
        for (const phi of [0.3, 1.9, 4.4]) {
          const direction = generatorDirection(g, phi)
          const touch = scale(direction, sphere.slant)
          expect(distance(touch, sphere.centre)).toBeCloseTo(sphere.radius, 11)
          // The radius to the point of contact is square to the generator there.
          expect(dot(sub(touch, sphere.centre), direction)).toBeCloseTo(0, 11)
          expect(touch[2]).toBeCloseTo(sphere.circleZ, 11)
          expect(Math.hypot(touch[0], touch[1])).toBeCloseTo(sphere.circleRadius, 11)
        }
      }
    }
  })
})

describe('Dandelin spheres: equal tangents give the focal property', () => {
  it('puts every section point on both the cone and the plane', () => {
    for (const input of [DEFAULT, HYPERBOLA, PARABOLA, CIRCLE, ...randomInputs(30, 41, 'any')]) {
      const g = dandelinGeometry(input)
      for (let i = 0; i < 37; i++) {
        const p = sectionPoint(g, 0.05 + i * 0.17)
        if (!p || Math.abs(p.slant) > 1e3) continue
        const [x, y, z] = p.point
        const tanA = g.sinA / g.cosA
        expect((x * x + y * y - z * z * tanA * tanA) / (p.slant * p.slant)).toBeCloseTo(0, 11)
        expect((dot(p.point, g.normal) - g.offset) / Math.max(1, Math.abs(p.slant))).toBeCloseTo(0, 11)
        const back = fromPlane(g, p.u, p.v)
        expect(distance(back, p.point) / Math.max(1, Math.abs(p.slant))).toBeLessThan(1e-11)
      }
    }
  })

  it('makes the distance to each focus equal the tangent length along the generator and the power of the point', () => {
    for (const input of [DEFAULT, HYPERBOLA, PARABOLA, CIRCLE, ...randomInputs(40, 53, 'any')]) {
      const g = dandelinGeometry(input)
      for (let i = 0; i < 29; i++) {
        const p = sectionPoint(g, 0.11 + i * 0.213)
        if (!p || Math.abs(p.slant) > 200) continue
        const tolerance = 1e-9 * Math.max(1, Math.abs(p.slant))
        expect(Math.abs(p.pf1 - p.pt1)).toBeLessThan(tolerance)
        expect(Math.abs(p.pf1 - Math.sqrt(distance(p.point, g.sphere1.centre) ** 2 - g.sphere1.radius ** 2))).toBeLessThan(1e-6 * Math.max(1, Math.abs(p.slant)))
        expect(distance(p.point, p.tangent1)).toBeCloseTo(p.pt1, 9)
        if (g.sphere2 && p.pf2 !== null && p.pt2 !== null && p.tangent2) {
          expect(Math.abs(p.pf2 - p.pt2)).toBeLessThan(1e-9 * Math.max(1, Math.abs(p.slant), Math.abs(g.sphere2.slant)))
          expect(distance(p.point, p.tangent2)).toBeCloseTo(p.pt2, 8)
        }
      }
    }
  })

  it('keeps PF₁ + PF₂ equal to the slant distance between the tangent circles on every ellipse', () => {
    for (const input of [DEFAULT, CIRCLE, ...randomInputs(60, 67, 'ellipse')]) {
      const g = dandelinGeometry(input)
      expect(g.slantGap).not.toBeNull()
      for (let i = 0; i < 48; i++) {
        const p = sectionPoint(g, TAU * i / 48)!
        expect(p.nappe).toBe(1)
        // The section lies between the two circles on its generator.
        expect(p.slant).toBeGreaterThanOrEqual(g.sphere1.slant)
        expect(p.slant).toBeLessThanOrEqual(g.sphere2!.slant)
        expect((p.pf1 + p.pf2!) / g.slantGap!).toBeCloseTo(1, 10)
        expect(focalRelation(g, p)).toEqual({ mode: 'sum', value: p.pf1 + p.pf2! })
      }
      expect(2 * g.semiMajor! / g.slantGap!).toBeCloseTo(1, 11)
    }
  })

  it('keeps |PF₁ − PF₂| equal to the slant distance between the circles, through the apex, on every hyperbola', () => {
    for (const input of [HYPERBOLA, { alphaDeg: 30, betaDeg: 0, offset: 1 }, ...randomInputs(60, 71, 'hyperbola')]) {
      const g = dandelinGeometry(input)
      expect(g.sphere2!.centreZ).toBeLessThan(0)
      expect(g.slantGap!).toBeCloseTo(g.sphere1.slant - g.sphere2!.slant, 12)
      let nappes = 0
      for (let i = 0; i < 61; i++) {
        const p = sectionPoint(g, 0.02 + TAU * i / 61)
        if (!p || Math.abs(p.slant) > 100) continue
        nappes |= p.nappe === 1 ? 1 : 2
        // The branch round F₁ is the one on the main nappe, and it is nearer F₁.
        expect(Math.sign(p.pf2! - p.pf1)).toBe(p.nappe)
        expect(Math.abs(p.pf1 - p.pf2!) / g.slantGap!).toBeCloseTo(1, 8)
        expect(focalRelation(g, p)!.mode).toBe('difference')
      }
      expect(nappes).toBe(3)
      expect(2 * g.semiMajor! / g.slantGap!).toBeCloseTo(1, 11)
    }
  })
})

describe('Dandelin spheres: eccentricity, directrices and the shape of the section', () => {
  it('recovers e = cos β / cos α from a conic fitted through five section points', () => {
    for (const input of [DEFAULT, ...randomInputs(40, 83, 'ellipse')]) {
      const g = dandelinGeometry(input)
      expect(fittedEccentricity(fivePoints(g, [0.4, 1.5, 2.6, 3.9, 5.2])) / g.eccentricity).toBeCloseTo(1, 7)
      expect(g.eccentricity).toBeCloseTo(Math.cos(input.betaDeg * DEG) / Math.cos(input.alphaDeg * DEG), 14)
      expect(g.eccentricity).toBeCloseTo(eccentricity(input.alphaDeg, input.betaDeg), 14)
    }
    for (const input of [HYPERBOLA, ...randomInputs(40, 89, 'hyperbola')]) {
      const g = dandelinGeometry(input)
      // Azimuths spread over the main-nappe branch, inside its asymptote directions.
      const reach = Math.acos(-(g.cosA * g.sinB) / (g.sinA * g.cosB)) * 0.8
      const phis = [-1, -0.45, 0.1, 0.5, 0.95].map(t => t * reach)
      expect(fittedEccentricity(fivePoints(g, phis)) / g.eccentricity).toBeCloseTo(1, 6)
      expect(g.eccentricity).toBeGreaterThan(1)
    }
  })

  it('gets the same eccentricity from the measured vertices and foci alone', () => {
    for (const input of [DEFAULT, HYPERBOLA, ...randomInputs(40, 97, 'any')]) {
      const g = dandelinGeometry(input)
      const near = sectionPoint(g, 0)!
      const far = sectionPoint(g, Math.PI)!
      const axis = distance(near.point, far.point)
      const focal = distance(g.sphere1.focus, g.sphere2!.focus)
      expect(focal / axis / g.eccentricity).toBeCloseTo(1, 10)
      expect(axis / (2 * g.semiMajor!)).toBeCloseTo(1, 10)
      expect(focal / (2 * g.linearEccentricity!)).toBeCloseTo(1, 10)
      expect(near.u).toBeCloseTo(g.nearVertexU, 11)
      // The centre is the midpoint of the vertices as well as of the foci.
      expect((near.u + far.u) / 2).toBeCloseTo(g.centreU!, 9)
    }
  })

  it('finds each directrix where the tangent circle\'s plane meets the cutting plane, and PF / PD = e there', () => {
    for (const input of [DEFAULT, HYPERBOLA, PARABOLA, ...randomInputs(40, 101, 'any')]) {
      const g = dandelinGeometry(input)
      for (const sphere of [g.sphere1, g.sphere2]) {
        if (!sphere) continue
        // Independent construction: direction n × ẑ, and one point solving both plane equations at y = 0.
        const direction = cross(g.normal, [0, 0, 1])
        const length = norm(direction)
        const onLine: Vec3 = [(g.offset - sphere.circleZ * g.sinB) / g.cosB, 0, sphere.circleZ]
        expect(dot(onLine, g.normal)).toBeCloseTo(g.offset, 11)
        const [u, v] = toPlane(g, onLine)
        expect(u).toBeCloseTo(sphere.directrixU!, 10)
        expect(v).toBeCloseTo(0, 12)
        for (let i = 0; i < 23; i++) {
          const p = sectionPoint(g, 0.07 + i * 0.271)
          if (!p || Math.abs(p.slant) > 100) continue
          const toLine = norm(cross(sub(p.point, onLine), direction)) / length
          const pf = sphere.index === 1 ? p.pf1 : p.pf2!
          const pd = sphere.index === 1 ? p.pd1! : p.pd2!
          expect(pd / toLine).toBeCloseTo(1, 9)
          expect(pf / toLine / g.eccentricity).toBeCloseTo(1, 8)
        }
      }
      expect(g.focusDirectrix!).toBeCloseTo(Math.abs(g.sphere1.focusU - g.sphere1.directrixU!), 10)
      expect(g.focusDirectrix! * g.eccentricity).toBeCloseTo(g.semiLatus, 10)
    }
  })

  it('has semi-latus rectum d tan α whatever the tilt, measured as the half-chord through F₁', () => {
    for (const alphaDeg of [20, 30, 38]) {
      for (const offset of [0.5, 1, 1.2]) {
        const expected = offset * Math.tan(alphaDeg * DEG)
        for (const betaDeg of [0, 7, 19, alphaDeg, 44, 60, 77, 90]) {
          const g = dandelinGeometry({ alphaDeg, betaDeg, offset })
          expect(g.semiLatus).toBeCloseTo(expected, 12)
          // Walk round the main-nappe branch from the near vertex until P is level with F₁.
          const phi = bisect(angle => sectionPoint(g, angle)!.u - g.sphere1.focusU, 1e-9, betaDeg > alphaDeg ? Math.PI : Math.acos(-Math.min(1, (g.cosA * g.sinB) / (g.sinA * g.cosB))) - 1e-6)
          const p = sectionPoint(g, phi)!
          expect(p.u).toBeCloseTo(g.sphere1.focusU, 9)
          expect(Math.abs(p.v)).toBeCloseTo(expected, 8)
          expect(p.pf1).toBeCloseTo(expected, 8)
        }
      }
    }
  })

  it('has semi-minor axis √(r₁ r₂), found as the greatest half-width of the ellipse', () => {
    for (const input of [DEFAULT, ...randomInputs(30, 107, 'ellipse')]) {
      const g = dandelinGeometry(input)
      const phi = goldenMin(angle => -Math.abs(sectionPoint(g, angle)!.v), 0.01, Math.PI - 0.01)
      const halfWidth = Math.abs(sectionPoint(g, phi)!.v)
      expect(halfWidth / Math.sqrt(g.sphere1.radius * g.sphere2!.radius)).toBeCloseTo(1, 9)
      expect(halfWidth / g.semiMinor!).toBeCloseTo(1, 9)
      expect(g.semiMinor! ** 2).toBeCloseTo(g.semiMajor! * g.semiLatus, 10)
    }
  })

  it('encloses area π a b, by the shoelace sum over 4,000 section points', () => {
    for (const input of [DEFAULT, { alphaDeg: 25, betaDeg: 40, offset: 0.8 }, { alphaDeg: 38, betaDeg: 75, offset: 1.2 }]) {
      const g = dandelinGeometry(input)
      const n = 4000
      let twice = 0
      let previous = sectionPoint(g, 0)!
      for (let i = 1; i <= n; i++) {
        const p = sectionPoint(g, TAU * i / n)!
        twice += previous.u * p.v - p.u * previous.v
        previous = p
      }
      expect(Math.abs(twice) / 2 / (Math.PI * g.semiMajor! * g.semiMinor!)).toBeCloseTo(1, 5)
    }
  })

  it('agrees with the focal polar form r = ℓ / (1 + e cos θ) about F₁', () => {
    for (const input of [DEFAULT, HYPERBOLA, PARABOLA, CIRCLE, ...randomInputs(20, 113, 'any')]) {
      const g = dandelinGeometry(input)
      for (let i = 0; i < 31; i++) {
        const p = sectionPoint(g, 0.03 + i * 0.2)
        if (!p || Math.abs(p.slant) > 50) continue
        // θ is measured at F₁ from the direction of the near vertex (−û). A point of the far
        // branch of a hyperbola corresponds to a negative r, that is to θ + π.
        const angle = Math.atan2(p.v, g.sphere1.focusU - p.u)
        const theta = p.nappe === 1 ? angle : angle + Math.PI
        const polar = polarSectionPoint(g, theta)!
        expect(polar[0]).toBeCloseTo(p.u, 8)
        expect(polar[1]).toBeCloseTo(p.v, 8)
      }
    }
    expect(polarSectionPoint(dandelinGeometry(PARABOLA), Math.PI)).toBeNull()
  })

  it('is not egg-shaped: both ends of the ellipse have the same radius of curvature ℓ, though the cone is twice as wide at one', () => {
    const g = dandelinGeometry(DEFAULT)
    const circumradius = (phi: number) => {
      const [a, b, c] = [-0.002, 0, 0.002].map(step => { const p = sectionPoint(g, phi + step)!; return [p.u, p.v] as const })
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1])
      const bc = Math.hypot(b[0] - c[0], b[1] - c[1])
      const ca = Math.hypot(c[0] - a[0], c[1] - a[1])
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
      return ab * bc * ca / (4 * area)
    }
    expect(circumradius(0)).toBeCloseTo(g.semiLatus, 5)
    expect(circumradius(Math.PI)).toBeCloseTo(g.semiLatus, 4)
    const near = sectionPoint(g, 0)!
    const far = sectionPoint(g, Math.PI)!
    expect(Math.hypot(near.point[0], near.point[1])).toBeCloseTo(0.5, 12)
    expect(Math.hypot(far.point[0], far.point[1])).toBeCloseTo(1, 12)
    // Meusnier's theorem gives the same radius a third way. Across its generators the cone has normal
    // radius of curvature s tan α, and the plane crosses the generator at an angle whose sine is the
    // incidence d / s: 90° at the near vertex, 30° at the far one. The product is d tan α at both.
    const tanA = g.sinA / g.cosA
    expect(Math.asin(planeIncidence(g, 0)) / DEG).toBeCloseTo(90, 6)
    expect(Math.asin(planeIncidence(g, Math.PI)) / DEG).toBeCloseTo(30, 10)
    expect(near.slant * tanA * planeIncidence(g, 0)).toBeCloseTo(circumradius(0), 5)
    expect(far.slant * tanA * planeIncidence(g, Math.PI)).toBeCloseTo(circumradius(Math.PI), 4)
    // Mirror symmetry about the minor axis: equal half-widths at equal distances either side of the centre.
    for (const offset of [0.2, 0.5, 0.8]) {
      const halfWidth = (u: number) => Math.abs(sectionPoint(g, bisect(angle => sectionPoint(g, angle)!.u - u, 1e-9, Math.PI - 1e-9))!.v)
      expect(halfWidth(g.centreU! + offset)).toBeCloseTo(halfWidth(g.centreU! - offset), 9)
    }
  })
})

describe('Dandelin spheres: classification and limits', () => {
  it('classifies by the plane angle alone, with the parabola exactly at β = α', () => {
    expect(classify(30, 90)).toBe('circle')
    expect(classify(30, 60)).toBe('ellipse')
    expect(classify(30, 31)).toBe('ellipse')
    expect(classify(30, 30)).toBe('parabola')
    expect(classify(30, 29)).toBe('hyperbola')
    expect(classify(30, 0)).toBe('hyperbola')
    for (let alphaDeg = 20; alphaDeg <= 38; alphaDeg++) {
      const g = dandelinGeometry({ alphaDeg, betaDeg: alphaDeg, offset: 1 })
      expect(g.kind).toBe('parabola')
      expect(g.eccentricity).toBe(1)
      expect(g.sphere2).toBeNull()
      expect(g.semiMajor).toBeNull()
      // The generator opposite the vertex is parallel to the plane: P is at infinity.
      expect(planeIncidence(g, Math.PI)).toBe(0)
      expect(sectionPoint(g, Math.PI)).toBeNull()
      expect(dandelinState({ alphaDeg, betaDeg: alphaDeg, offset: 1 }, 0.5).focal).toBeNull()
    }
  })

  it('sends the second sphere to infinity from one nappe and brings it back from the other as β crosses α', () => {
    let previous = 0
    for (const gapDeg of [8, 4, 2, 1, 0.5, 0.25]) {
      const above = dandelinGeometry({ alphaDeg: 30, betaDeg: 30 + gapDeg, offset: 1 })
      const below = dandelinGeometry({ alphaDeg: 30, betaDeg: 30 - gapDeg, offset: 1 })
      expect(above.sphere2!.centreZ).toBeGreaterThan(previous)
      expect(below.sphere2!.centreZ).toBeLessThan(-previous)
      previous = above.sphere2!.centreZ
      expect(above.eccentricity).toBeLessThan(1)
      expect(below.eccentricity).toBeGreaterThan(1)
      // Sphere 1 and the semi-latus rectum barely notice.
      expect(above.sphere1.centreZ).toBeCloseTo(1, 0)
      expect(above.semiLatus).toBeCloseTo(below.semiLatus, 12)
    }
    expect(previous).toBeGreaterThan(200)
  })

  it('reduces to a circle of radius d tan α at β = 90° and to e = sec α at β = 0°', () => {
    const circle = dandelinGeometry(CIRCLE)
    expect(circle.eccentricity).toBe(0)
    expect(circle.sphere1.focusU).toBe(0)
    expect(circle.sphere2!.focusU).toBe(0)
    expect(distance(circle.sphere1.focus, [0, 0, 1])).toBeLessThan(1e-12)
    expect(distance(circle.sphere2!.focus, [0, 0, 1])).toBeLessThan(1e-12)
    expect(circle.sphere1.directrixU).toBeNull()
    expect(circle.focusDirectrix).toBeNull()
    for (let i = 0; i < 12; i++) {
      const p = sectionPoint(circle, TAU * i / 12)!
      expect(p.pf1).toBeCloseTo(Math.tan(30 * DEG), 12)
      expect(p.pd1).toBeNull()
    }
    expect(dandelinState(CIRCLE, 0.3).focusDirectrixRatio).toBeNull()
    const upright = dandelinGeometry({ alphaDeg: 30, betaDeg: 0, offset: 1 })
    expect(upright.eccentricity).toBeCloseTo(1 / Math.cos(30 * DEG), 14)
    expect(upright.sphere1.centreZ).toBeCloseTo(2, 12)
    expect(upright.sphere2!.centreZ).toBeCloseTo(-2, 12)
  })

  it('scales every length with d and leaves the eccentricity alone', () => {
    const unit = dandelinGeometry(DEFAULT)
    for (const offset of [0.5, 0.75, 1.2]) {
      const g = dandelinGeometry({ ...DEFAULT, offset })
      expect(g.eccentricity).toBe(unit.eccentricity)
      expect(g.semiMajor! / unit.semiMajor!).toBeCloseTo(offset, 12)
      expect(g.sphere2!.radius / unit.sphere2!.radius).toBeCloseTo(offset, 12)
      expect(g.slantGap! / unit.slantGap!).toBeCloseTo(offset, 12)
    }
  })

  it('samples one closed arc for an ellipse and one arc per nappe for a hyperbola, all within the slant cap', () => {
    const ellipse = sectionArcs(dandelinGeometry(DEFAULT), 9, 120)
    expect(ellipse).toHaveLength(1)
    expect(ellipse[0].points).toHaveLength(121)
    expect(distance(ellipse[0].points[0].point, ellipse[0].points[120].point)).toBeLessThan(1e-12)
    const hyperbola = sectionArcs(dandelinGeometry(HYPERBOLA), 9, 120)
    expect(hyperbola.map(arc => arc.nappe)).toEqual([1, -1])
    for (const arc of hyperbola) {
      for (const p of arc.points) expect(Math.abs(p.slant)).toBeLessThanOrEqual(9 + 1e-9)
      expect(Math.abs(arc.points[0].slant)).toBeCloseTo(9, 6)
      expect(Math.abs(arc.points[arc.points.length - 1].slant)).toBeCloseTo(9, 6)
    }
    const parabola = sectionArcs(dandelinGeometry(PARABOLA), 9, 120)
    expect(parabola).toHaveLength(1)
    expect(parabola[0].points[0].slant).toBeCloseTo(9, 6)
    expect(sectionArcs(dandelinGeometry(CIRCLE), 9, 48)).toHaveLength(1)
    expect(sectionArcs(dandelinGeometry(CIRCLE), 1, 48)).toHaveLength(0)
  })
})

describe('Dandelin spheres: worked examples quoted in the essay and the Lab guide', () => {
  it('pins the default ellipse, α = 30°, β = 60°, d = 1, against exact surds', () => {
    const g = dandelinGeometry(DEFAULT)
    const root3 = Math.sqrt(3)
    expect(g.kind).toBe('ellipse')
    expect(g.eccentricity).toBeCloseTo(1 / root3, 14)
    expect(g.sphere1.radius).toBeCloseTo((root3 - 1) / 2, 14)
    expect(g.sphere2!.radius).toBeCloseTo((root3 + 1) / 2, 14)
    expect(g.sphere1.centreZ).toBeCloseTo(root3 - 1, 14)
    expect(g.sphere2!.centreZ).toBeCloseTo(root3 + 1, 14)
    expect(g.sphere1.slant).toBeCloseTo((3 - root3) / 2, 14)
    expect(g.sphere2!.slant).toBeCloseTo((3 + root3) / 2, 14)
    expect(g.slantGap!).toBeCloseTo(root3, 14)
    expect(g.semiMajor!).toBeCloseTo(root3 / 2, 14)
    expect(g.semiMinor!).toBeCloseTo(Math.SQRT1_2, 14)
    expect(g.linearEccentricity!).toBeCloseTo(0.5, 14)
    expect(g.semiLatus).toBeCloseTo(1 / root3, 14)
    expect(g.focusDirectrix!).toBeCloseTo(1, 14)
    expect(distance(g.sphere1.focus, g.sphere2!.focus)).toBeCloseTo(1, 13)
    expect([g.eccentricity, g.sphere1.radius, g.sphere2!.radius, g.slantGap!, g.semiMajor!, g.semiMinor!, g.semiLatus].map(x => fixed(x, 4)))
      .toEqual(['0.5774', '0.3660', '1.3660', '1.7321', '0.8660', '0.7071', '0.5774'])
    expect([g.sphere1.slant, g.sphere2!.slant, g.sphere1.circleZ, g.sphere2!.circleZ].map(x => fixed(x, 4)))
      .toEqual(['0.6340', '2.3660', '0.5490', '2.0490'])
    // Slant distances of the two vertices from the apex, used for the cone widths 0.5 and 1.0.
    expect(sectionPoint(g, 0)!.slant).toBeCloseTo(1, 13)
    expect(sectionPoint(g, Math.PI)!.slant).toBeCloseTo(2, 13)
  })

  it('pins the entry frame, timeline 0.64, and the vertex and side frames', () => {
    const entry = dandelinState(DEFAULT, 0.64)
    const p = entry.point!
    expect([p.pf1, p.pf2!, entry.focal!.value, p.pd1!, entry.focusDirectrixRatio!].map(x => fixed(x, 4)))
      .toEqual(['1.0591', '0.6730', '1.7321', '1.8344', '0.5774'])
    expect(fixed(p.slant, 4)).toBe('1.6931')
    const vertex = dandelinState(DEFAULT, 0).point!
    expect([vertex.pf1, vertex.pf2!, vertex.pd1!].map(x => fixed(x, 4))).toEqual(['0.3660', '1.3660', '0.6340'])
    const far = dandelinState(DEFAULT, 0.5).point!
    expect([far.pf1, far.pf2!].map(x => fixed(x, 4))).toEqual(['1.3660', '0.3660'])
    const side = dandelinState(DEFAULT, 0.25).point!
    expect([side.pf1, side.pf2!, side.slant].map(x => fixed(x, 4))).toEqual(['0.6994', '1.0327', '1.3333'])
  })

  it('pins the circle, parabola and hyperbola presets', () => {
    const circle = dandelinGeometry(CIRCLE)
    expect([circle.sphere1.radius, circle.sphere2!.radius, circle.slantGap!, circle.semiMajor!].map(x => fixed(x, 4)))
      .toEqual(['0.3333', '1.0000', '1.1547', '0.5774'])

    const parabola = dandelinGeometry(PARABOLA)
    expect([parabola.eccentricity, parabola.sphere1.radius, parabola.sphere1.centreZ, parabola.semiLatus, parabola.focusDirectrix!].map(x => fixed(x, 4)))
      .toEqual(['1.0000', '0.5000', '1.0000', '0.5774', '0.5774'])
    // Vertex halfway between focus and directrix: focal length ℓ / 2.
    expect(fixed(sectionPoint(parabola, 0)!.pf1, 4)).toBe('0.2887')
    const onParabola = dandelinState(PARABOLA, 0.2)
    expect(fixed(onParabola.point!.pf1, 4)).toBe('0.8982')
    expect(fixed(onParabola.point!.pd1!, 4)).toBe('0.8982')
    expect(onParabola.focal).toEqual({ mode: 'single', value: onParabola.point!.pf1 })

    const hyperbola = dandelinGeometry(HYPERBOLA)
    expect(hyperbola.kind).toBe('hyperbola')
    expect([hyperbola.eccentricity, hyperbola.sphere1.radius, hyperbola.sphere2!.radius, hyperbola.slantGap!, hyperbola.semiLatus].map(x => fixed(x, 4)))
      .toEqual(['1.2022', '0.4606', '0.8605', '1.8867', '0.4201'])
    expect([hyperbola.sphere1.slant, hyperbola.sphere2!.slant].map(x => fixed(x, 4))).toEqual(['0.6578', '−1.2289'])
    expect(fixed(distance(hyperbola.sphere1.focus, hyperbola.sphere2!.focus), 4)).toBe('2.2682')
    // Timeline 0.64 is the Lab's entry position; 0.60 is the frame of the essay's hyperbola still.
    const rows = [0.64, 0.6].map(fraction => {
      const upper = dandelinState(HYPERBOLA, fraction)
      expect(upper.point!.nappe).toBe(-1)
      return [upper.point!.pf1, upper.point!.pf2!, upper.focal!.value, upper.point!.pd1!, upper.focusDirectrixRatio!].map(x => fixed(x, 4))
    })
    expect(rows).toEqual([
      ['3.4124', '1.5257', '1.8867', '2.8384', '1.2022'],
      ['2.5641', '0.6774', '1.8867', '2.1328', '1.2022'],
    ])
  })

  it('pins the near-parabola numbers the essay uses to show the far sphere leaving', () => {
    const rows = [45, 35, 31].map(betaDeg => {
      const g = dandelinGeometry({ alphaDeg: 30, betaDeg, offset: 1 })
      return [fixed(g.eccentricity, 4), fixed(g.sphere2!.radius, 2), fixed(g.slantGap!, 2)]
    })
    expect(rows).toEqual([
      ['0.8165', '2.41', '3.46'],
      ['0.9459', '6.80', '10.96'],
      ['0.9898', '33.25', '56.74'],
    ])
    // The far sphere's centre one degree either side of the parabola: 66.50 below the apex, then 65.83 above.
    expect(fixed(dandelinGeometry({ alphaDeg: 30, betaDeg: 31, offset: 1 }).sphere2!.centreZ, 2)).toBe('66.50')
    // The left end of the plate's law curve for a 30° cone: e = sec 30°.
    expect(fixed(eccentricity(30, 0), 4)).toBe('1.1547')
    expect(fixed(eccentricity(30, 90), 4)).toBe('0.0000')
    const beyond = dandelinGeometry({ alphaDeg: 30, betaDeg: 29, offset: 1 })
    expect(fixed(beyond.eccentricity, 4)).toBe('1.0099')
    expect(fixed(beyond.sphere2!.centreZ, 2)).toBe('−65.83')
  })

  it('formats with a true minus sign and no negative zero', () => {
    expect(fixed(-1.23456, 3)).toBe('−1.235')
    expect(fixed(-0.00001, 4)).toBe('0.0000')
    expect(fixed(0.5, 2)).toBe('0.50')
  })
})
