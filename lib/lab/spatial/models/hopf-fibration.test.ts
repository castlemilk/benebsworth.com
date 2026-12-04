import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  DEG, LADDER, basePosition, baseSeparation, circlePoint, connectionIntegral, discCrossings, fibreCircle, fibreDistance,
  fibreLinking, fibrePoint, gaussLinking, hopfMap, latitudeOfB, northSection, pairState, projectedFibre, sampleFibre,
  sampleParallel, sectionHolonomy, stereographic, torusImplicit, torusRadii, type BasePoint, type SampledLoop,
} from './hopf-fibration'

const TAU = 2 * Math.PI
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3) => Math.hypot(...a)

/** Deterministic Lehmer generator, so "random" pairs are the same on every run. */
function generator(seed: number) {
  let state = seed
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647 }
}
const randomBase = (next: () => number): BasePoint => ({ colatitude: Math.acos(2 * next() - 1), longitude: TAU * next() })
const equator = (longitudeDeg: number): BasePoint => ({ colatitude: Math.PI / 2, longitude: longitudeDeg * DEG })

describe('the Hopf map and its fibres', () => {
  it('sends every point of a fibre to the intended base point on the unit 2-sphere', () => {
    const next = generator(11)
    for (let i = 0; i < 60; i++) {
      const base = randomBase(next), target = basePosition(base)
      for (const phase of [0, 0.7, 2.1, 4.4, 6]) {
        const p = fibrePoint(base, phase)
        expect(Math.hypot(...p)).toBeCloseTo(1, 12)
        const image = hopfMap(p)
        expect(norm(image)).toBeCloseTo(1, 12)
        expect(norm(sub(image, target))).toBeLessThan(1e-12)
      }
    }
  })
  it('is constant along the circle action z ↦ e^{iθ}z applied to arbitrary points of S³', () => {
    const next = generator(5)
    for (let i = 0; i < 40; i++) {
      const raw = [next() - 0.5, next() - 0.5, next() - 0.5, next() - 0.5], r = Math.hypot(...raw)
      const [x1, x2, x3, x4] = raw.map(v => v / r), t = TAU * next(), c = Math.cos(t), s = Math.sin(t)
      const turned: [number, number, number, number] = [c * x1 - s * x2, s * x1 + c * x2, c * x3 - s * x4, s * x3 + c * x4]
      expect(norm(sub(hopfMap(turned), hopfMap([x1, x2, x3, x4])))).toBeLessThan(1e-12)
    }
  })
  it('puts the poles where the conventions say: z₂ = 0 north, z₁ = 0 south', () => {
    expect(hopfMap([1, 0, 0, 0])).toEqual([0, 0, 1])
    expect(hopfMap([0, 0, 0, 1])).toEqual([0, 0, -1])
    // Lyons (2003) and Hopf (1931): the fibre over the pole is the great circle z₂ = 0.
    for (const phase of [0, 1, 2, 3]) expect(norm(sub(stereographic(fibrePoint({ colatitude: 0, longitude: 0 }, phase)), [Math.cos(phase), Math.sin(phase), 0]))).toBeLessThan(1e-12)
    const axis = stereographic(fibrePoint({ colatitude: Math.PI, longitude: 0 }, 0.3))
    expect(Math.hypot(axis[0], axis[1])).toBeLessThan(1e-12)
    expect(axis[2]).toBeCloseTo(Math.tan(Math.PI / 4 + 0.15), 12)
  })
  it('has the analytic phase derivative that a central difference gives', () => {
    const base = { colatitude: 1.9, longitude: 0.4 }, h = 1e-5
    const numeric = sub(projectedFibre(base, 1.3 + h).point, projectedFibre(base, 1.3 - h).point).map(v => v / (2 * h)) as Vec3
    expect(norm(sub(numeric, projectedFibre(base, 1.3).velocity))).toBeLessThan(1e-8)
  })
})

describe('projected fibres are Villarceau circles on nested tori', () => {
  it('each fibre is planar and equidistant from the closed-form centre to 1e-9', () => {
    const next = generator(23)
    for (let i = 0; i < 80; i++) {
      const base = { colatitude: 0.02 + 2.9 * next(), longitude: TAU * next() }, circle = fibreCircle(base)
      expect(norm(circle.normal)).toBeCloseTo(1, 12)
      expect(norm(sub(cross(circle.u, circle.v), circle.normal))).toBeLessThan(1e-12)
      for (let k = 0; k < 24; k++) {
        const { point, velocity } = projectedFibre(base, TAU * k / 24)
        const scale = Math.max(1, norm(point))
        expect(Math.abs(norm(sub(point, circle.centre)) - circle.radius) / scale).toBeLessThan(1e-9)
        expect(Math.abs(dot(point, circle.normal)) / scale).toBeLessThan(1e-9)
        // Orientation: increasing phase runs anticlockwise about the stated normal.
        expect(dot(cross(sub(point, circle.centre), velocity), circle.normal)).toBeGreaterThan(0)
        expect(Math.abs(torusImplicit(point, base.colatitude)) / scale ** 2).toBeLessThan(1e-9)
      }
      // Independent of the closed form: lift points of the stated circle back to S³ and apply the Hopf map.
      for (const s of [0, 1.234, 3.9]) {
        const [X, Y, Z] = circlePoint(circle, s), r2 = X * X + Y * Y + Z * Z
        const lifted: [number, number, number, number] = [2 * X / (r2 + 1), 2 * Y / (r2 + 1), 2 * Z / (r2 + 1), (r2 - 1) / (r2 + 1)]
        expect(norm(sub(hopfMap(lifted), basePosition(base)))).toBeLessThan(1e-9)
      }
      expect(Math.abs(torusImplicit(circlePoint(circle, 1.234), base.colatitude))).toBeLessThan(1e-9 * circle.radius ** 2)
    }
  })
  it('reproduces Villarceau: circle radius equals the major radius, plane tilted by asin(r/R), centre offset r', () => {
    // Villarceau (1848), Nouv. Ann. Math. 7, 345: a bitangent plane through the centre of a torus
    // cuts it in two circles of radius R, inclined at asin(r/R) to the equatorial plane.
    for (const latitude of [-60, -20, 0, 35, 60, 85]) {
      const colatitude = (90 - latitude) * DEG, { major, minor } = torusRadii(colatitude), circle = fibreCircle({ colatitude, longitude: 1 })
      expect(circle.radius).toBeCloseTo(major, 12)
      expect(norm(circle.centre)).toBeCloseTo(minor, 12)
      expect(Math.acos(circle.normal[2])).toBeCloseTo(Math.asin(minor / major), 12)
      expect(Math.acos(circle.normal[2])).toBeCloseTo(colatitude / 2, 12)
      expect(major * major - minor * minor).toBeCloseTo(1, 12)
    }
  })
  it('gives the quoted radii: equator √2 and 1, latitude 40° 1.103 and 0.466, latitude 60° 1.035 and 0.268', () => {
    // The equatorial torus is the projected Clifford torus, ratio √2 (Willmore's torus).
    expect(torusRadii(90 * DEG).major).toBeCloseTo(Math.SQRT2, 12)
    expect(torusRadii(90 * DEG).minor).toBeCloseTo(1, 12)
    expect(torusRadii(50 * DEG).major).toBeCloseTo(1.103, 3)
    expect(torusRadii(50 * DEG).minor).toBeCloseTo(0.466, 3)
    expect(torusRadii(30 * DEG).major).toBeCloseTo(1.035, 3)
    expect(torusRadii(30 * DEG).minor).toBeCloseTo(0.268, 3)
  })
  it('collapses to the unit circle at the north pole and opens without bound at the south pole', () => {
    expect(torusRadii(0)).toEqual({ major: 1, minor: 0 })
    expect(torusRadii(1e-4).minor).toBeCloseTo(5e-5, 9)
    expect(torusRadii(179.9 * DEG).major).toBeGreaterThan(1000)
  })
  it('nests the tori: a more northerly torus lies strictly inside the tube of a more southerly one', () => {
    const pairs: [number, number][] = [[20, 40], [40, 90], [90, 120], [5, 170]]
    for (const [inner, outer] of pairs) {
      const { major, minor } = torusRadii(inner * DEG)
      let closest = Infinity
      for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
        const u = TAU * i / 40, v = TAU * j / 40, rho = major + minor * Math.cos(v)
        const value = torusImplicit([rho * Math.cos(u), rho * Math.sin(u), minor * Math.sin(v)], outer * DEG)
        expect(value).toBeLessThan(0)
        closest = Math.min(closest, -value)
      }
      expect(closest).toBeGreaterThan(1e-3)
    }
  })
  it('integrates the bending energy of each torus to 2π²/sin ϑ, least on the equator', () => {
    // Independent quadrature of ∫H² dA on the torus of revolution. The minimum 2π² at ratio √2 is
    // Willmore's value (Willmore 1965; proved minimal by Marques and Neves, Ann. Math. 179, 2014).
    for (const colatitude of [50, 90, 120].map(v => v * DEG)) {
      const { major, minor } = torusRadii(colatitude), n = 4000
      let energy = 0
      for (let j = 0; j < n; j++) {
        const v = TAU * (j + 0.5) / n, rho = major + minor * Math.cos(v)
        const mean = (rho + minor * Math.cos(v)) / (2 * minor * rho)
        energy += mean * mean * minor * rho * TAU * TAU / n
      }
      expect(energy).toBeCloseTo(2 * Math.PI ** 2 / Math.sin(colatitude), 8)
    }
  })
})

describe('linking number of two fibres', () => {
  it('gives +1 for the unit circle and the upward axis in closed form, fixing the sign convention', () => {
    // (1/4π)·2π·∫ dt (1 + t²)^(−3/2) = 1. The model's two polar fibres are exactly this pair.
    const north = { colatitude: 0, longitude: 0 }, south = { colatitude: Math.PI, longitude: 0 }
    expect(fibreLinking(north, south, 512)).toBeCloseTo(1, 5)
    expect(projectedFibre(south, 0).velocity[2]).toBeGreaterThan(0)
    expect(discCrossings(north, south).linking).toBe(1)
  })
  it('rounds to +1 for 150 random pairs at least 20° apart, with quadrature error below 2e-4 at 128 points', () => {
    const next = generator(7)
    let checked = 0, worst = 0
    while (checked < 150) {
      const a = randomBase(next), b = randomBase(next)
      if (baseSeparation(a, b) < 20 * DEG) continue
      const value = fibreLinking(a, b, 128)
      worst = Math.max(worst, Math.abs(value - 1))
      expect(Math.round(value)).toBe(1)
      checked++
    }
    expect(worst).toBeLessThan(2e-4)
  })
  it('converges geometrically for a well-separated pair and slowly for a close one', () => {
    const far = LADDER.map(n => fibreLinking(equator(0), equator(180), n))
    expect(far[0]).toBeCloseTo(1.0002, 4)
    for (const value of far.slice(1)) expect(Math.abs(value - 1)).toBeLessThan(1e-6)
    const close = LADDER.map(n => fibreLinking(equator(0), equator(30), n))
    expect(close[0]).toBeCloseTo(0.595, 3)
    expect(Math.abs(close[2] - 1)).toBeGreaterThan(1e-4)
    expect(Math.abs(close[4] - 1)).toBeLessThan(1e-9)
  })
  it('agrees with the second algorithm: every other fibre crosses the flat disc of a fibre exactly once', () => {
    const next = generator(3)
    for (let i = 0; i < 400; i++) {
      const a = { colatitude: 3.1 * next(), longitude: TAU * next() }, b = randomBase(next)
      if (baseSeparation(a, b) < 1e-3) continue
      const { crossings, linking } = discCrossings(a, b)
      expect(crossings.length).toBe(1)
      expect(linking).toBe(1)
      // The crossing is on fibre B, in A's plane and inside A's circle.
      const circle = fibreCircle(a)
      expect(Math.abs(dot(crossings[0].point, circle.normal))).toBeLessThan(1e-9 * Math.max(1, norm(crossings[0].point)))
      expect(norm(sub(hopfMap(fibrePoint(b, crossings[0].phase)), basePosition(b)))).toBeLessThan(1e-12)
    }
  })
  it('works the default pair in digits: B crosses A’s disc at √2 − 1 from the origin, 0.586 from A’s centre', () => {
    const { crossings } = discCrossings(equator(0), equator(180))
    expect(norm(crossings[0].point)).toBeCloseTo(Math.SQRT2 - 1, 12)
    expect(crossings[0].fromCentre).toBeCloseTo(2 - Math.SQRT2, 12)
    expect(crossings[0].fromCentre.toFixed(3)).toBe('0.586')
    // The other meeting with A's plane is at √2 + 1 = 2.414 from the origin, outside the disc.
    const far = projectedFibre(equator(180), crossings[0].phase + Math.PI).point
    expect(norm(far)).toBeCloseTo(Math.SQRT2 + 1, 12)
    expect(norm(sub(far, fibreCircle(equator(0)).centre))).toBeCloseTo(2 + Math.SQRT2, 12)
  })
  it('flips sign in a mirror and is symmetric in its two loops', () => {
    const a = sampleFibre(equator(0), 64), b = sampleFibre({ colatitude: 0.6, longitude: 2 }, 64)
    const mirror = (loop: SampledLoop): SampledLoop => ({ points: loop.points.map(([x, y, z]) => [x, y, -z]), velocities: loop.velocities.map(([x, y, z]) => [x, y, -z]) })
    expect(gaussLinking(mirror(a), mirror(b))).toBeCloseTo(-1, 6)
    expect(gaussLinking(b, a)).toBeCloseTo(gaussLinking(a, b), 12)
  })
  it('gives 0 for two parallels of one torus, which are not fibres', () => {
    for (const [first, second] of [[0, 2], [1, 4], [0.5, 3.5]]) {
      expect(Math.abs(gaussLinking(sampleParallel(90 * DEG, first, 64), sampleParallel(90 * DEG, second, 64)))).toBeLessThan(1e-12)
    }
    // A parallel covers the whole circle of latitude, so it is a section over that circle and not a fibre.
    const images = [0, 1, 2, 3].map(t => hopfMap([Math.SQRT1_2 * Math.cos(t), Math.SQRT1_2 * Math.sin(t), Math.SQRT1_2, 0]))
    expect(norm(sub(images[0], images[2]))).toBeGreaterThan(0.5)
  })
})

describe('fibre spacing and the connection', () => {
  it('keeps two fibres a constant distance apart in S³, half the base separation (brute force)', () => {
    const next = generator(19)
    for (let i = 0; i < 12; i++) {
      const a = randomBase(next), b = randomBase(next)
      for (const phase of [0, 1.7, 4]) {
        const p = fibrePoint(a, phase)
        let best = Infinity
        for (let k = 0; k < 20000; k++) {
          const q = fibrePoint(b, TAU * k / 20000)
          best = Math.min(best, Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])))
        }
        expect(best).toBeCloseTo(fibreDistance(a, b), 6)
      }
    }
    expect(fibreDistance(equator(0), equator(180)) / DEG).toBeCloseTo(90, 10)
  })
  it('has holonomy 2π cos²(ϑ/2) and −2π sin²(ϑ/2) in the two gauges, differing by 2π: Chern number 1', () => {
    for (const latitude of [-60, 0, 30, 75]) {
      const colatitude = (90 - latitude) * DEG, n = 20000
      const ring = Array.from({ length: n }, (_, k) => ({ colatitude, longitude: TAU * k / n }))
      const south = connectionIntegral(ring.map(base => fibrePoint(base, 0)))
      const north = connectionIntegral(ring.map(northSection))
      expect(south).toBeCloseTo(sectionHolonomy(colatitude).south, 6)
      expect(north).toBeCloseTo(sectionHolonomy(colatitude).north, 6)
      expect((south - north) / TAU).toBeCloseTo(1, 8)
      // Minus half the solid angle of the northern cap: the spin-½ geometric phase.
      expect(north).toBeCloseTo(-TAU * (1 - Math.cos(colatitude)) / 2, 6)
    }
    expect(sectionHolonomy(90 * DEG).north).toBeCloseTo(-Math.PI, 12)
  })
})

describe('Lab state', () => {
  it('sweeps B from the north pole to the south pole and caches a frame', () => {
    expect(latitudeOfB(0)).toBe(90)
    expect(latitudeOfB(0.5)).toBe(0)
    expect(latitudeOfB(1)).toBe(-90)
    const state = pairState({ latitude: 0, gap: 180 }, 0.5)
    expect(pairState({ latitude: 0, gap: 180 }, 0.5)).toBe(state)
    expect(state.separation / DEG).toBeCloseTo(180, 10)
    expect(state.linking).toBe(1)
    expect(state.ladder).toHaveLength(LADDER.length)
    expect(pairState({ latitude: 0, gap: 30 }, 0.5).separation / DEG).toBeCloseTo(30, 10)
  })
  it('keeps the 128-point sum within 1e-4 of +1 over the whole control range and timeline', () => {
    let worst = 0
    for (const latitude of [-20, 0, 25, 60]) for (const gap of [30, 90, 180, 330]) for (let f = 0; f <= 1.0001; f += 0.05) {
      const state = pairState({ latitude, gap }, Math.min(1, f))
      expect(state.linking).toBe(1)
      worst = Math.max(worst, Math.abs(state.ladder[4] - 1))
    }
    expect(worst).toBeLessThan(1e-4)
  })
})
