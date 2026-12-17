import { describe, expect, it } from 'vitest'
import {
  CRITICAL_RATIO,
  DROP,
  GRAVITY,
  beadAtTime,
  cycloidGeometry,
  cycloidKinematics,
  cycloidPoint,
  integrateGL4,
  integrateTautochroneRK4,
  parabolaArcLength,
  raceFrame,
  raceGeometry,
  rampTravelTime,
  sampleTrackAt,
  solveCycloidTheta,
  tautochroneOscillationTheta,
  tautochroneState,
} from './brachistochrone-cycloid'

/** Arithmetic-geometric mean, used to compute the complete elliptic integral K(k) = π / (2 AGM(1, √(1 − k²))). */
function agm(a0: number, b0: number): number {
  let a = a0, b = b0
  for (let i = 0; i < 20; i++) {
    const nextA = 0.5 * (a + b)
    const nextB = Math.sqrt(a * b)
    a = nextA
    b = nextB
    if (Math.abs(a - b) < 1e-15) break
  }
  return a
}

describe('cycloid root solver and dipping threshold', () => {
  it('hits (X, Y) exactly across ratios from 0.05 to 20 with θ_end ∈ (2 arctan(r), 2π)', () => {
    const ratios = [0.05, 0.2, 0.6, 0.8, 1, 1.3, CRITICAL_RATIO, 2, 2.4, 3.2, 5, 10, 20]
    for (const r of ratios) {
      const geom = cycloidGeometry(r)
      expect(geom.thetaEnd).toBeGreaterThan(2 * Math.atan(r))
      expect(geom.thetaEnd).toBeLessThan(2 * Math.PI)
      const end = cycloidPoint(geom.radius, geom.thetaEnd)
      expect(end.x).toBeCloseTo(r * DROP, 11)
      expect(end.y).toBeCloseTo(DROP, 11)
      const start = cycloidPoint(geom.radius, 0)
      expect(start.x).toBe(0)
      expect(start.y).toBe(0)
    }
  })

  it('switches from monotonic descent to below-finish dip at the exact threshold X/Y = π/2', () => {
    const atCrit = cycloidGeometry(CRITICAL_RATIO)
    expect(atCrit.thetaEnd).toBeCloseTo(Math.PI, 12)
    expect(atCrit.radius).toBeCloseTo(DROP / 2, 12)
    expect(atCrit.dip).toBeCloseTo(0, 12)
    expect(atCrit.cycloidLength).toBeCloseTo(2 * DROP, 12)
    expect(atCrit.cycloidTime).toBeCloseTo(atCrit.tautochroneTime, 12)

    const below = cycloidGeometry(CRITICAL_RATIO - 1e-4)
    expect(below.dipsBelowFinish).toBe(false)
    expect(below.dip).toBe(0)

    const above = cycloidGeometry(CRITICAL_RATIO + 1e-4)
    expect(above.dipsBelowFinish).toBe(true)
    expect(above.dip).toBeGreaterThan(0)
  })
})

describe('calculus of variations: optimality and Beltrami / Snell invariant', () => {
  it('matches direct numerical quadrature of ∫ ds / √(2gy) to closed-form θ_end √(R/g)', () => {
    for (const r of [0.6, 1.0, CRITICAL_RATIO, 2.4, 3.2]) {
      const geom = cycloidGeometry(r)
      // Substitute θ = u² so the θ = 0 singularity cancels analytically.
      const integral = integrateGL4((u) => {
        const theta = u * u
        if (theta < 1e-12) return 2 * Math.sqrt(geom.radius / GRAVITY) * u
        const sinHalf = Math.sin(0.5 * theta)
        const dx = 2 * geom.radius * sinHalf * sinHalf
        const dy = geom.radius * Math.sin(theta)
        const y = 2 * geom.radius * sinHalf * sinHalf
        return (Math.hypot(dx, dy) * 2 * u) / Math.sqrt(2 * GRAVITY * y)
      }, 0, Math.sqrt(geom.thetaEnd), 128)
      expect(integral).toBeCloseTo(geom.cycloidTime, 12)
    }
  })

  it('has vanishing first variation and strictly positive second variation under endpoint-fixing perturbations', () => {
    for (const r of [1.0, 2.4]) {
      const geom = cycloidGeometry(r)
      const timeWithPerturbation = (eps: number, mode: number) =>
        integrateGL4((u) => {
          const theta = u * u
          const phase = (mode * Math.PI * theta) / geom.thetaEnd
          const sinHalf = Math.sin(0.5 * theta)
          const dx = 2 * geom.radius * sinHalf * sinHalf
          const y0 = 2 * geom.radius * sinHalf * sinHalf
          // Multiply by sin(theta/2) so perturbation vanishes faster than y near theta = 0.
          const shape = sinHalf * Math.sin(phase)
          const dShape = 0.5 * Math.cos(0.5 * theta) * Math.sin(phase)
            + sinHalf * ((mode * Math.PI) / geom.thetaEnd) * Math.cos(phase)
          const y = y0 + eps * shape
          const dy = geom.radius * Math.sin(theta) + eps * dShape
          if (theta < 1e-12) return 2 * Math.sqrt(geom.radius / GRAVITY) * u
          return (Math.hypot(dx, dy) * 2 * u) / Math.sqrt(2 * GRAVITY * y)
        }, 0, Math.sqrt(geom.thetaEnd), 128)

      const t0 = timeWithPerturbation(0, 1)
      expect(t0).toBeCloseTo(geom.cycloidTime, 12)

      for (const mode of [1, 2]) {
        const h = 1e-4
        const tPlus = timeWithPerturbation(h, mode)
        const tMinus = timeWithPerturbation(-h, mode)
        const firstDeriv = (tPlus - tMinus) / (2 * h)
        const secondDeriv = (tPlus - 2 * t0 + tMinus) / (h * h)
        expect(Math.abs(firstDeriv)).toBeLessThan(1e-8)
        expect(secondDeriv).toBeGreaterThan(1e-3)
        for (const eps of [-0.04, -0.02, 0.02, 0.04]) {
          expect(timeWithPerturbation(eps, mode)).toBeGreaterThan(t0)
        }
      }
    }
  })

  it('keeps Snell invariant v / sin φ = √(2g · 2R) constant along the cycloid (by finite differences) but not on competitors', () => {
    const geom = raceGeometry(2.4)
    const expected = geom.cycloid.snellInvariant
    expect(expected).toBeCloseTo(Math.sqrt(2 * GRAVITY * 2 * geom.cycloid.radius), 12)

    const h = 1e-6
    for (let i = 1; i < 50; i++) {
      const theta = (geom.cycloid.thetaEnd * i) / 50
      const pMinus = cycloidPoint(geom.cycloid.radius, theta - h)
      const pPlus = cycloidPoint(geom.cycloid.radius, theta + h)
      const p = cycloidPoint(geom.cycloid.radius, theta)
      const dx = pPlus.x - pMinus.x
      const dy = pPlus.y - pMinus.y
      const sinPhi = dx / Math.hypot(dx, dy)
      const v = Math.sqrt(2 * GRAVITY * p.y)
      expect(v / sinPhi).toBeCloseTo(expected, 8)
      expect(cycloidKinematics(geom.cycloid.radius, theta).snell).toBeCloseTo(expected, 11)
    }

    // Competitors do NOT preserve v / sin φ.
    for (const track of ['ramp', 'parabola', 'circle'] as const) {
      const vals = [0.15, 0.35, 0.55, 0.75, 0.95].map(u => sampleTrackAt(geom, track, u).snell)
      const spread = Math.max(...vals) - Math.min(...vals)
      expect(spread).toBeGreaterThan(1.0)
    }
  })
})

describe('Huygens tautochrone: independent RK4 cross-check and isochronism', () => {
  it('reaches the lowest point θ = π at T = π√(R/g) from every release height and matches RK4', () => {
    for (const r of [1.57, 2.4, 3.2]) {
      const cyc = cycloidGeometry(r)
      const tTaut = cyc.tautochroneTime
      expect(tTaut).toBeCloseTo(Math.PI * Math.sqrt(cyc.radius / GRAVITY), 12)

      for (const f of [0.15, 0.25, 0.45, 0.7, 0.85, 1.0]) {
        const rk4End = integrateTautochroneRK4(cyc.radius, f, tTaut, 600)
        expect(Math.abs(rk4End.s)).toBeLessThan(1e-7)
        expect(rk4End.theta).toBeCloseTo(Math.PI, 7)
        expect(rk4End.energyDrift).toBeLessThan(1e-8)

        // Check mid-flight agreement between closed form and RK4.
        for (const frac of [0.25, 0.5, 0.75, 1.35]) {
          const t = frac * tTaut
          const analytic = tautochroneOscillationTheta(cyc.radius, f, t)
          const numeric = integrateTautochroneRK4(cyc.radius, f, t, 500)
          expect(analytic).toBeCloseTo(numeric.theta, 7)
        }
      }
    }
  })

  it('coincides with the lead brachistochrone bead at t = T_taut and reduces to θ = t√(g/R) when f = 1', () => {
    const geom = raceGeometry(2.4)
    const tTaut = geom.cycloid.tautochroneTime
    const lead = beadAtTime(geom, 'cycloid', tTaut)
    for (const f of [0.15, 0.45, 0.85]) {
      const taut = tautochroneState(geom.cycloid.radius, f, tTaut)
      expect(taut.arrived).toBe(true)
      expect(taut.point.x).toBeCloseTo(lead.x, 11)
      expect(taut.point.y).toBeCloseTo(lead.y, 11)
    }
    for (const t of [0.1, 0.35, 0.6]) {
      const fromTop = tautochroneState(geom.cycloid.radius, 1, t)
      const main = beadAtTime(geom, 'cycloid', t)
      expect(fromTop.point.x).toBeCloseTo(main.x, 10)
      expect(fromTop.point.y).toBeCloseTo(main.y, 10)
    }
  })
})

describe('competitor tracks: elliptic integral, arc lengths, kinematics and ordering', () => {
  it('matches the complete elliptic integral K(1/√2) on the quarter-circle at X/Y = 1', () => {
    const geom = raceGeometry(1.0)
    expect(geom.circleRadius).toBeCloseTo(1.0, 12)
    expect(geom.circlePsiEnd).toBeCloseTo(Math.PI / 2, 12)
    expect(geom.lengths.circle).toBeCloseTo(Math.PI / 2, 12)
    const kLemniscate = Math.PI / (2 * agm(1, Math.SQRT1_2))
    const exactQuarterTime = Math.sqrt(1 / GRAVITY) * kLemniscate
    expect(geom.times.circle).toBeCloseTo(exactQuarterTime, 11)
  })

  it('matches polyline arc-length sums and satisfies |dr/dt| = √(2gy) along every track', () => {
    const geom = raceGeometry(2.4)
    for (const track of ['cycloid', 'circle', 'parabola', 'ramp'] as const) {
      const n = 2000
      let sum = 0
      let prev = sampleTrackAt(geom, track, 0)
      for (let i = 1; i <= n; i++) {
        const cur = sampleTrackAt(geom, track, i / n)
        sum += Math.hypot(cur.x - prev.x, cur.y - prev.y)
        prev = cur
      }
      expect(sum).toBeCloseTo(geom.lengths[track], 5)
    }
    expect(parabolaArcLength(2.4, 1)).toBeCloseTo(geom.lengths.parabola, 12)
    expect(rampTravelTime(2.4, 1)).toBeCloseTo(geom.times.ramp, 12)

    const dt = 1e-5
    for (const track of ['cycloid', 'circle', 'parabola', 'ramp'] as const) {
      for (const f of [0.2, 0.5, 0.8]) {
        const t = f * geom.times[track]
        const before = beadAtTime(geom, track, t - dt)
        const now = beadAtTime(geom, track, t)
        const after = beadAtTime(geom, track, t + dt)
        const numSpeed = Math.hypot(after.x - before.x, after.y - before.y) / (2 * dt)
        expect(numSpeed).toBeCloseTo(now.speed, 4)
        expect(now.speed).toBeCloseTo(Math.sqrt(2 * GRAVITY * now.y), 10)
      }
    }
  })

  it('orders travel times strictly cycloid < circle < parabola < ramp across X/Y ∈ [0.6, 3.2]', () => {
    for (const r of [0.6, 0.8, 1.0, 1.25, 1.57, 2.0, 2.4, 2.8, 3.2]) {
      const { times } = raceGeometry(r)
      expect(times.cycloid).toBeLessThan(times.circle)
      expect(times.circle).toBeLessThan(times.parabola)
      expect(times.parabola).toBeLessThan(times.ramp)
    }
  })
})

describe('worked essay numbers and frame caching', () => {
  it('reproduces every worked number quoted for X/Y = 2.4, 1.57, 0.8 and 3.2', () => {
    const g24 = raceGeometry(2.4)
    expect(g24.cycloid.thetaEndDeg).toBeCloseTo(215.71, 2)
    expect(g24.cycloid.radius).toBeCloseTo(0.552, 3)
    expect(g24.cycloid.dip).toBeCloseTo(0.104, 3)
    expect(g24.cycloid.tautochroneTime).toBeCloseTo(0.745, 3)
    expect(g24.cycloid.snellInvariant).toBeCloseTo(4.654, 3)
    expect(g24.times.cycloid).toBeCloseTo(0.893, 3)
    expect(g24.times.circle).toBeCloseTo(0.924, 3)
    expect(g24.times.parabola).toBeCloseTo(0.984, 3)
    expect(g24.times.ramp).toBeCloseTo(1.174, 3)
    expect(g24.lengths.ramp).toBeCloseTo(2.600, 10)
    expect(g24.lengths.parabola).toBeCloseTo(2.654, 3)
    expect(g24.lengths.cycloid).toBeCloseTo(2.885, 3)
    expect(g24.lengths.circle).toBeCloseTo(3.312, 3)
    expect(g24.circleRadius).toBeCloseTo(1.408, 3)
    expect(g24.circleDip).toBeCloseTo(0.408, 3)

    const g157 = raceGeometry(1.57)
    expect(g157.cycloid.thetaEndDeg).toBeCloseTo(180.0, 1)
    expect(g157.cycloid.radius).toBeCloseTo(0.500, 3)
    expect(g157.cycloid.dip).toBe(0)
    expect(g157.times.cycloid).toBeCloseTo(0.709, 3)
    expect(g157.times.ramp).toBeCloseTo(0.840, 3)
    expect(g157.cycloid.snellInvariant).toBeCloseTo(4.429, 3)

    const gCrit = raceGeometry(CRITICAL_RATIO)
    expect(gCrit.times.cycloid).toBeCloseTo(0.709, 3)
    expect(gCrit.times.ramp).toBeCloseTo(0.841, 3)

    const g08 = raceGeometry(0.8)
    expect(g08.cycloid.thetaEndDeg).toBeCloseTo(117.9, 1)
    expect(g08.cycloid.dip).toBe(0)
    expect(g08.times.cycloid).toBeCloseTo(0.542, 3)
    expect(g08.times.ramp).toBeCloseTo(0.578, 3)

    const g32 = raceGeometry(3.2)
    expect(g32.cycloid.thetaEndDeg).toBeCloseTo(236.6, 1)
    expect(g32.cycloid.radius).toBeCloseTo(0.645, 3)
    expect(g32.cycloid.dip).toBeCloseTo(0.289, 3)
    expect(g32.times.cycloid).toBeCloseTo(1.058, 3)
    expect(g32.times.circle).toBeCloseTo(1.100, 3)
    expect(g32.times.parabola).toBeCloseTo(1.239, 3)
    expect(g32.times.ramp).toBeCloseTo(1.514, 3)
    expect(g32.cycloid.tautochroneTime).toBeCloseTo(0.805, 3)
    expect(g32.cycloid.snellInvariant).toBeCloseTo(5.030, 3)
  })

  it('caches identical frame requests and throws on non-positive ratio', () => {
    const first = raceFrame({ ratio: 2.4, release: 0.45 }, 0.761)
    expect(raceFrame({ ratio: 2.4, release: 0.45 }, 0.761)).toBe(first)
    expect(raceFrame({ ratio: 3.2, release: 0.45 }, 0.761)).not.toBe(first)
    expect(() => solveCycloidTheta(0)).toThrow(RangeError)
    expect(() => solveCycloidTheta(-1)).toThrow(RangeError)
  })
})
