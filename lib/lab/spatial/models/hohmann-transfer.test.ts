import { describe, expect, it } from 'vitest'
import {
  BI_PARABOLIC_CROSSOVER,
  DEG,
  EARTH_MARS_RATIO,
  EARTH_ORBITAL_SPEED_KMS,
  EARTH_YEAR_DAYS,
  TAU,
  UNIVERSAL_BIELLIPTIC_RATIO,
  biEllipticDvDerivativeRb,
  biEllipticTransfer,
  biParabolicDv,
  criticalApogeeForRatio,
  crossoverRatioForApogee,
  deltaVCurveSamples,
  hohmannDvDerivative,
  hohmannTransfer,
  keplerState,
  phasingOrbit,
  solveKepler,
  specificEnergy,
  transferFrame,
  visVivaSpeed,
  wrapSignedAngle,
} from './hohmann-transfer'

describe('Kepler solver and two-body conservation laws', () => {
  it('solves E − e sin E = M to better than 1e−13 across eccentricities up to 0.995', () => {
    let worst = 0
    for (const e of [0, 0.15, 0.5, 0.8, 0.95, 0.975, 0.995]) {
      for (let k = -120; k <= 120; k++) {
        const M = (k / 30) * Math.PI
        const E = solveKepler(M, e)
        worst = Math.max(worst, Math.abs(E - e * Math.sin(E) - M))
      }
    }
    expect(worst).toBeLessThan(1e-13)
  })

  it('conserves specific energy, angular momentum, conic radius and Newtonian acceleration along an ellipse', () => {
    for (const [a, e] of [[1.262, 0.2076], [4.5, 0.72], [40.5, 0.9753]]) {
      const expectedEnergy = -0.5 / a
      const expectedH = Math.sqrt(a * (1 - e * e))
      const p = a * (1 - e * e)
      const n = Math.pow(a, -1.5)
      let prevNu = -Infinity
      for (let i = 0; i <= 40; i++) {
        const M = (TAU * i) / 40
        const s = keplerState(a, e, M)
        expect(s.energy).toBeCloseTo(expectedEnergy, 12)
        expect(s.angularMomentum).toBeCloseTo(expectedH, 12)
        expect(s.speed).toBeCloseTo(visVivaSpeed(s.r, a), 12)
        expect(Math.hypot(s.x, s.y)).toBeCloseTo(s.r, 12)
        expect(p / (1 + e * Math.cos(s.trueAnomaly))).toBeCloseTo(s.r, 10)
        expect(s.trueAnomaly).toBeGreaterThan(prevNu)
        prevNu = s.trueAnomaly

        // Independent ODE check: dx/dt = v and dv/dt = −r / |r|³ via central finite differences.
        if (i > 0 && i < 40) {
          const dt = 1e-5 / n
          const plus = keplerState(a, e, M + n * dt)
          const minus = keplerState(a, e, M - n * dt)
          expect((plus.x - minus.x) / (2 * dt)).toBeCloseTo(s.vx, 7)
          expect((plus.y - minus.y) / (2 * dt)).toBeCloseTo(s.vy, 7)
          const invR3 = 1 / (s.r * s.r * s.r)
          expect((plus.vx - minus.vx) / (2 * dt)).toBeCloseTo(-s.x * invR3, 5)
          expect((plus.vy - minus.vy) / (2 * dt)).toBeCloseTo(-s.y * invR3, 5)
        }
      }
      expect(keplerState(a, e, TAU).trueAnomaly).toBeCloseTo(TAU, 12)
    }
  })

  it('satisfies Kepler second law: swept area equals (h / 2) t by quadrature', () => {
    const a = 3.2
    const e = 0.65
    const h = Math.sqrt(a * (1 - e * e))
    const n = Math.pow(a, -1.5)
    const targetM = 1.9
    const steps = 4000
    let area = 0
    let prev = keplerState(a, e, 0)
    for (let i = 1; i <= steps; i++) {
      const cur = keplerState(a, e, (targetM * i) / steps)
      area += 0.5 * (prev.x * cur.y - prev.y * cur.x)
      prev = cur
    }
    expect(area).toBeCloseTo(0.5 * h * (targetM / n), 5)
  })
})

describe('Hohmann transfer exact formulas and Earth–Mars worked numbers', () => {
  it('reproduces the Earth–Mars transfer (ρ = 1.524) numbers quoted in the essay', () => {
    const mars = hohmannTransfer(EARTH_MARS_RATIO)
    const days = (mars.transferTime * EARTH_YEAR_DAYS) / TAU
    expect(mars.semiMajorAxis).toBeCloseTo(1.262, 12)
    expect(mars.eccentricity).toBeCloseTo(0.207607, 6)
    expect(mars.dv1).toBeCloseTo(0.098912, 6)
    expect(mars.dv2).toBeCloseTo(0.088971, 6)
    expect(mars.totalDv).toBeCloseTo(0.187883, 6)
    expect(mars.dv1 * EARTH_ORBITAL_SPEED_KMS).toBeCloseTo(2.946, 3)
    expect(mars.dv2 * EARTH_ORBITAL_SPEED_KMS).toBeCloseTo(2.650, 3)
    expect(mars.totalDv * EARTH_ORBITAL_SPEED_KMS).toBeCloseTo(5.596, 3)
    expect(mars.transferTime).toBeCloseTo(4.453884, 6)
    expect(days).toBeCloseTo(258.915, 3)
    expect(mars.launchPhaseAngle / DEG).toBeCloseTo(44.361, 3)
  })

  it('obeys the small-step and escape limiting forms and peaks at ρ = 15.58171874', () => {
    // For ρ = 1 + ε with small ε: Δv₁ ≈ Δv₂ ≈ ε/4, Δv_tot ≈ ε/2, φ₀ ≈ (3π/4) ε.
    const eps = 1e-6
    const tiny = hohmannTransfer(1 + eps)
    expect(tiny.dv1 / eps).toBeCloseTo(0.25, 5)
    expect(tiny.dv2 / eps).toBeCloseTo(0.25, 5)
    expect(tiny.totalDv / eps).toBeCloseTo(0.5, 5)
    expect(tiny.launchPhaseAngle / eps).toBeCloseTo(0.75 * Math.PI, 5)

    // As ρ → ∞, Δv_H → (√2 − 1) + 1/√ρ (escape from r₁ = 1, vanishing circularisation burn).
    expect(hohmannTransfer(1e10).totalDv).toBeCloseTo(Math.SQRT2 - 1, 4)

    // Exact derivative matches central finite differences and vanishes at the peak.
    for (const rho of [1.524, 5, 11.9388, UNIVERSAL_BIELLIPTIC_RATIO, 25]) {
      const h = 1e-6 * rho
      const fd = (hohmannTransfer(rho + h).totalDv - hohmannTransfer(rho - h).totalDv) / (2 * h)
      expect(hohmannDvDerivative(rho)).toBeCloseTo(fd, 8)
    }
    expect(Math.abs(hohmannDvDerivative(UNIVERSAL_BIELLIPTIC_RATIO))).toBeLessThan(1e-12)
    expect(hohmannTransfer(UNIVERSAL_BIELLIPTIC_RATIO).totalDv).toBeCloseTo(0.536258, 6)
    expect(hohmannTransfer(UNIVERSAL_BIELLIPTIC_RATIO).totalDv).toBeGreaterThan(hohmannTransfer(15).totalDv)
    expect(hohmannTransfer(UNIVERSAL_BIELLIPTIC_RATIO).totalDv).toBeGreaterThan(hohmannTransfer(20).totalDv)
  })
})

describe('Bi-elliptic transfer and the 11.9388 / 15.5817 crossover theorems', () => {
  it('converges to Hohmann as r_b → r₂⁺ and to the bi-parabolic bound as r_b → ∞', () => {
    for (const rho of [1.524, 6, 14, 20]) {
      const h = hohmannTransfer(rho)
      const near = biEllipticTransfer(rho, 1 + 1e-9)
      expect(near.dv1).toBeCloseTo(h.dv1, 7)
      expect(near.dv2).toBeCloseTo(h.dv2, 7)
      expect(near.dv3).toBeLessThan(1e-7)
      expect(near.totalDv).toBeCloseTo(h.totalDv, 7)

      const far = biEllipticTransfer(rho, 1e7)
      expect(far.totalDv).toBeCloseTo(biParabolicDv(rho), 4)
      expect(far.dv2).toBeLessThan(1e-3)
    }
  })

  it('proves the two exact thresholds: ρ* = 11.9388 (bi-parabolic) and ρ_all = 15.5817 (universal)', () => {
    // Threshold 1: Δv_∞(ρ*) = Δv_H(ρ*).
    expect(BI_PARABOLIC_CROSSOVER).toBeCloseTo(11.93876547, 7)
    expect(biParabolicDv(BI_PARABOLIC_CROSSOVER)).toBeCloseTo(hohmannTransfer(BI_PARABOLIC_CROSSOVER).totalDv, 12)

    // Below 11.9388, Hohmann beats every bi-elliptic transfer (even infinite r_b).
    for (const rho of [1.524, 5, 10, 11.938]) {
      expect(biParabolicDv(rho)).toBeGreaterThan(hohmannTransfer(rho).totalDv)
      for (const beta of [1.1, 2.5, 10, 1e4]) {
        expect(biEllipticTransfer(rho, beta).totalDv).toBeGreaterThan(hohmannTransfer(rho).totalDv)
      }
      expect(criticalApogeeForRatio(rho)).toBe(Infinity)
    }

    // Between 11.9388 and 15.5817, bi-elliptic wins only past a finite critical apogee r_b*.
    expect(crossoverRatioForApogee(2.5)).toBeCloseTo(13.504644, 5)
    expect(crossoverRatioForApogee(4.0)).toBeCloseTo(12.939258, 5)
    for (const rho of [12.5, 14, 15]) {
      const crit = criticalApogeeForRatio(rho)
      expect(crit).toBeGreaterThan(1)
      expect(Number.isFinite(crit)).toBe(true)
      expect(biEllipticTransfer(rho, crit).totalDv).toBeCloseTo(hohmannTransfer(rho).totalDv, 10)
      expect(biEllipticTransfer(rho, 0.5 * (1 + crit)).totalDv).toBeGreaterThan(hohmannTransfer(rho).totalDv)
      expect(biEllipticTransfer(rho, 1.5 * crit).totalDv).toBeLessThan(hohmannTransfer(rho).totalDv)
    }

    // Threshold 2: unique real root of ρ³ − 15ρ² − 9ρ − 1 = 0.
    const r = UNIVERSAL_BIELLIPTIC_RATIO
    expect(r).toBeCloseTo(15.58171874, 7)
    expect(r * r * r - 15 * r * r - 9 * r - 1).toBeCloseTo(0, 10)
    expect(criticalApogeeForRatio(15.5818)).toBe(1)

    // Exact partial derivative ∂(Δv_B)/∂r_b matches finite differences, equals d(Δv_H)/dρ at r_b = ρ⁺,
    // and is strictly negative for ALL r_b > ρ once ρ ≥ 15.5818.
    for (const rho of [1.524, 14, 15.5818, 20]) {
      expect(biEllipticDvDerivativeRb(rho, rho)).toBeCloseTo(hohmannDvDerivative(rho), 12)
      for (const beta of [1.01, 1.5, 2.5, 4, 25]) {
        const rb = beta * rho
        const step = 1e-6 * rb
        const fd = (biEllipticTransfer(rho, (rb + step) / rho).totalDv - biEllipticTransfer(rho, (rb - step) / rho).totalDv) / (2 * step)
        expect(biEllipticDvDerivativeRb(rho, rb)).toBeCloseTo(fd, 8)
      }
    }
    for (const rho of [15.5818, 16, 20, 30]) {
      const hDv = hohmannTransfer(rho).totalDv
      for (const beta of [1.0001, 1.01, 1.1, 1.5, 2.5, 4, 20, 1e4]) {
        expect(biEllipticDvDerivativeRb(rho, beta * rho)).toBeLessThan(0)
        expect(biEllipticTransfer(rho, beta).totalDv).toBeLessThan(hDv)
      }
    }
  })

  it('checks the worked high-ratio numbers at ρ = 20 and r_b / r₂ = 2.5 and 4.0', () => {
    const h20 = hohmannTransfer(20)
    const b25 = biEllipticTransfer(20, 2.5)
    const b40 = biEllipticTransfer(20, 4.0)
    expect(h20.totalDv).toBeCloseTo(0.53473, 5)
    expect(h20.transferTime).toBeCloseTo(106.89, 2)
    expect(b25.totalDv).toBeCloseTo(0.52283, 5)
    expect(b25.transferTime).toBeCloseTo(1055.05, 2)
    expect((h20.totalDv - b25.totalDv) / h20.totalDv).toBeCloseTo(0.02225, 4)
    expect(b40.totalDv).toBeCloseTo(0.51784, 5)
    expect((h20.totalDv - b40.totalDv) / h20.totalDv).toBeCloseTo(0.03159, 4)
  })
})

describe('Circular-orbit phasing paradox: braking to catch a target ahead', () => {
  it('catches a target 30° ahead in one revolution by braking 0.03032 v₁, while accelerating adds 36.0° of lag', () => {
    const sol = phasingOrbit(30 * DEG, 1)
    expect(sol.retrograde.periodFraction).toBeCloseTo(11 / 12, 12)
    expect(sol.retrograde.semiMajorAxis).toBeCloseTo(0.943643, 6)
    expect(sol.retrograde.periapsis).toBeCloseTo(0.887286, 6)
    expect(sol.retrograde.dvBurn).toBeCloseTo(0.030321, 6)
    expect(sol.retrograde.totalDv).toBeCloseTo(0.060642, 6)
    expect(sol.retrograde.speedAfterBurn).toBeCloseTo(0.969679, 6)
    // Gravity speeds the braking spacecraft above circular speed at periapsis.
    expect(sol.retrograde.periapsisSpeed).toBeCloseTo(1.092860, 6)
    expect(sol.retrograde.periapsisSpeed).toBeGreaterThan(1)

    // Firing the exact same burn prograde stretches the period to 1.1000 T₁, falling 36.0° further behind.
    expect(sol.progradeSameBurn.semiMajorAxis).toBeCloseTo(1.065600, 6)
    expect(sol.progradeSameBurn.apoapsis).toBeCloseTo(1.131201, 6)
    expect(sol.progradeSameBurn.periodFraction).toBeCloseTo(1.099997, 6)
    expect(sol.progradeSameBurn.extraLagAngle / DEG).toBeCloseTo(36.0, 2)
    expect(sol.progradeSameBurn.apoapsisSpeed).toBeLessThan(1)

    // Negative heat capacity of Keplerian orbits: energy rises with a while circular speed falls.
    expect(specificEnergy(1, sol.retrograde.speedAfterBurn)).toBeLessThan(specificEnergy(1, 1))
    expect(specificEnergy(1, 1 + sol.retrograde.dvBurn)).toBeGreaterThan(specificEnergy(1, 1))
  })
})

describe('Time-accurate rendezvous state, caching and plate curve', () => {
  it('delivers exact rendezvous at fraction = 1 and continuous handoff between bi-elliptic legs', () => {
    for (const rho of [1.2, EARTH_MARS_RATIO, 6, 12, 20]) {
      for (const mode of [0, 1] as const) {
        const start = transferFrame({ radiusRatio: rho, mode, apogeeRatio: 2.5 }, 0)
        expect(start.spacecraft.x).toBeCloseTo(1, 12)
        expect(start.spacecraft.y).toBeCloseTo(0, 12)

        const end = transferFrame({ radiusRatio: rho, mode, apogeeRatio: 2.5 }, 1)
        const dist = Math.hypot(end.spacecraft.x - end.target.x, end.spacecraft.y - end.target.y)
        expect(dist).toBeLessThan(1e-11)
        expect(end.angularGap).toBe(0)
        expect(end.target.r).toBeCloseTo(rho, 12)
      }

      // Check continuity of position and exact Δv₂ jump at the bi-elliptic intermediate apoapsis.
      const bi = biEllipticTransfer(rho, 2.5)
      const eps = 1e-7
      const before = transferFrame({ radiusRatio: rho, mode: 1, apogeeRatio: 2.5 }, bi.leg1Fraction - eps)
      const atBurn2 = transferFrame({ radiusRatio: rho, mode: 1, apogeeRatio: 2.5 }, bi.leg1Fraction)
      const after = transferFrame({ radiusRatio: rho, mode: 1, apogeeRatio: 2.5 }, bi.leg1Fraction + eps)
      expect(before.leg).toBe(1)
      expect(atBurn2.leg).toBe(1)
      expect(after.leg).toBe(2)
      expect(atBurn2.spacecraft.x).toBeCloseTo(-bi.intermediateApogee, 10)
      expect(Math.abs(atBurn2.spacecraft.y)).toBeLessThan(1e-10)
      expect(Math.hypot(after.spacecraft.x - before.spacecraft.x, after.spacecraft.y - before.spacecraft.y)).toBeLessThan(1e-3 * bi.intermediateApogee)
      expect(after.spacecraft.speed - before.spacecraft.speed).toBeCloseTo(bi.dv2, 4)
    }
  })

  it('caches identical frames, wraps angles cleanly and produces valid log-spaced Δv curves', () => {
    const a = transferFrame({ radiusRatio: EARTH_MARS_RATIO, mode: 0, apogeeRatio: 2.5 }, 0.5)
    const b = transferFrame({ radiusRatio: EARTH_MARS_RATIO, mode: 0, apogeeRatio: 2.5 }, 0.5)
    expect(a).toBe(b)
    expect(wrapSignedAngle(Math.PI)).toBeCloseTo(Math.PI, 12)
    expect(wrapSignedAngle(-Math.PI)).toBeCloseTo(Math.PI, 12)

    const samples = deltaVCurveSamples(2.5)
    expect(samples).toHaveLength(96)
    expect(samples[0].rho).toBeCloseTo(1.2, 10)
    expect(samples[samples.length - 1].rho).toBeCloseTo(30, 10)
    for (const s of samples) {
      expect(Number.isFinite(s.hohmannDv)).toBe(true)
      expect(Number.isFinite(s.biEllipticDv)).toBe(true)
      expect(Number.isFinite(s.biParabolicDv)).toBe(true)
      if (s.rho < BI_PARABOLIC_CROSSOVER) expect(s.hohmannDv).toBeLessThan(s.biEllipticDv)
      if (s.rho > UNIVERSAL_BIELLIPTIC_RATIO) {
        expect(s.biParabolicDv).toBeLessThan(s.biEllipticDv)
        expect(s.biEllipticDv).toBeLessThan(s.hohmannDv)
      }
    }
    // Bi-elliptic starts above Hohmann at ρ = 1.2 and ends below Hohmann at ρ = 30.
    expect(samples[0].biEllipticDv).toBeGreaterThan(samples[0].hohmannDv)
    expect(samples[samples.length - 1].biEllipticDv).toBeLessThan(samples[samples.length - 1].hohmannDv)
  })
})
