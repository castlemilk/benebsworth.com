import { describe, expect, it } from 'vitest'
import {
  EDS_PARAMS,
  HUBBLE_TIME_GYR,
  PLANCK_PARAMS,
  START_FRACTION,
  adotSquared,
  barrierPeak,
  bounceBoundaryOmegaLambda,
  computeCosmology,
  crunchBoundaryOmegaLambda,
  curvatureEnergy,
  decelerationQ0,
  effectivePotential,
  exactClosedMatterTimesH0,
  exactFlatCrunchTimesH0,
  exactFlatLambdaAgeH0,
  friedmannCubic,
  gaussLegendre,
  omegaK,
  phaseSpaceState,
  sampleAtTau,
} from './friedmann-phase-plane'

describe('Friedmann phase-space model: exact invariants and worked numbers', () => {
  it('computes 16-point Gauss-Legendre quadrature exact to machine precision for high-degree polynomials', () => {
    expect(gaussLegendre(() => 1, -1, 1, 1)).toBeCloseTo(2, 14)
    expect(gaussLegendre(x => x ** 30, -1, 1, 1)).toBeCloseTo(2 / 31, 14)
    expect(gaussLegendre(x => Math.exp(x), 0, 1, 2)).toBeCloseTo(Math.E - 1, 14)
  })

  it('reproduces all Planck 2018 flat LambdaCDM worked numbers and matches exact arsinh closed form', () => {
    const planck = computeCosmology(PLANCK_PARAMS.omegaM, PLANCK_PARAMS.omegaLambda)
    expect(planck.omegaK).toBeCloseTo(0, 12)
    expect(planck.energy).toBeCloseTo(0, 12)
    expect(planck.curvature).toBe('flat')
    expect(planck.fate).toBe('eternal')
    expect(planck.q0).toBeCloseTo(-0.5275, 6)
    expect(planck.aPeak).not.toBeNull()
    expect(planck.aPeak!).toBeCloseTo(Math.cbrt(0.315 / (2 * 0.685)), 12)
    expect(planck.aPeak!).toBeCloseTo(0.6126, 4)
    expect(planck.zAcc!).toBeCloseTo(0.6323, 4)
    expect(planck.vMax!).toBeCloseTo(-0.3856, 4)

    const exactAge = exactFlatLambdaAgeH0(0.315)
    expect(planck.pastDurationH0).toBeCloseTo(exactAge, 11)
    expect(planck.pastDurationH0).toBeCloseTo(0.9510, 4)
    expect(HUBBLE_TIME_GYR).toBeCloseTo(14.5073, 4)
    expect(planck.pastDurationGyr).toBeCloseTo(13.796, 3)

    // Exact transition time: (2 / (3 sqrt(Omega_Lambda))) * asinh(1/sqrt(2)).
    const exactTAcc = (2 / (3 * Math.sqrt(0.685))) * Math.asinh(Math.SQRT1_2)
    expect(planck.tauAcc!).toBeCloseTo(exactTAcc - exactAge, 10)
    expect((planck.pastDurationH0 + planck.tauAcc!) * HUBBLE_TIME_GYR).toBeCloseTo(7.695, 3)
  })

  it('shows all three fates along the spatially flat line Omega_k = 0', () => {
    const flatAccel = computeCosmology(0.315, 0.685)
    const flatEdS = computeCosmology(EDS_PARAMS.omegaM, EDS_PARAMS.omegaLambda)
    const flatCrunch = computeCosmology(1.4, -0.4)

    for (const model of [flatAccel, flatEdS, flatCrunch]) {
      expect(model.omegaK).toBeCloseTo(0, 12)
      expect(model.curvature).toBe('flat')
      expect(model.energy).toBeCloseTo(0, 12)
      expect(effectivePotential(1, model.omegaM, model.omegaLambda)).toBeCloseTo(-0.5, 12)
    }

    // 1. Flat accelerating eternal expansion
    expect(flatAccel.fate).toBe('eternal')
    expect(flatAccel.hasBigBang).toBe(true)
    expect(flatAccel.recollapses).toBe(false)

    // 2. Flat Einstein-de Sitter marginal coasting: exact a(tau) = (1 + 1.5 tau)^(2/3), H_0 t_0 = 2/3.
    expect(flatEdS.fate).toBe('coasting')
    expect(flatEdS.q0).toBeCloseTo(0.5, 12)
    expect(flatEdS.pastDurationH0).toBeCloseTo(2 / 3, 11)
    expect(flatEdS.pastDurationGyr).toBeCloseTo((2 / 3) * HUBBLE_TIME_GYR, 8)
    expect(flatEdS.pastDurationGyr).toBeCloseTo(9.672, 3)
    expect(flatEdS.aPeak).toBeNull()
    expect(flatEdS.aMax).toBeNull()

    // Check RK4 Einstein-de Sitter trajectory against exact analytical a(tau) = (1 + 1.5 tau)^(2/3).
    for (const tau of [-0.5, -0.25, 0, 0.5, 1.0, 1.8]) {
      const sampled = sampleAtTau(flatEdS, tau)
      const exactA = Math.pow(1 + 1.5 * tau, 2 / 3)
      expect(sampled.a).toBeCloseTo(exactA, 4)
    }

    // 3. Flat Big Crunch (Omega_m = 1.4, Omega_Lambda = -0.4): exact sine^(2/3) analytical solution!
    expect(flatCrunch.fate).toBe('crunch')
    expect(flatCrunch.recollapses).toBe(true)
    expect(flatCrunch.q0).toBeCloseTo(1.1, 12)
    const exactCrunch = exactFlatCrunchTimesH0(1.4)
    expect(flatCrunch.aMax!).toBeCloseTo(exactCrunch.aMax, 12)
    expect(flatCrunch.aMax!).toBeCloseTo(1.5183, 4)
    expect(flatCrunch.pastDurationH0).toBeCloseTo(exactCrunch.ageH0, 11)
    expect(flatCrunch.pastDurationH0).toBeCloseTo(0.5944, 4)
    expect(flatCrunch.pastDurationGyr).toBeCloseTo(8.624, 3)
    expect(flatCrunch.tauMax!).toBeCloseTo(exactCrunch.maxH0 - exactCrunch.ageH0, 10)
    expect(flatCrunch.crunchLifetimeH0!).toBeCloseTo(exactCrunch.crunchH0, 10)
    expect(flatCrunch.crunchLifetimeGyr!).toBeCloseTo(48.041, 2)

    // Verify RK4 flat crunch trajectory matches exact a(t) = a_max * sin^(2/3)(1.5 * sqrt(|Lambda|) * H_0 t).
    for (const tau of [-0.3, 0, 0.5, 1.0, 1.8, 2.3]) {
      const sampled = sampleAtTau(flatCrunch, tau)
      const tH0 = exactCrunch.ageH0 + tau
      const exactA = exactCrunch.aMax * Math.pow(Math.sin(1.5 * Math.sqrt(0.4) * tH0), 2 / 3)
      expect(sampled.a).toBeCloseTo(exactA, 4)
    }
  })

  it('matches exact closed matter-only cycloid solution (Omega_m = 2, Omega_Lambda = 0)', () => {
    const closed = computeCosmology(2.0, 0.0)
    const exact = exactClosedMatterTimesH0(2.0)
    expect(closed.curvature).toBe('closed')
    expect(closed.fate).toBe('crunch')
    expect(closed.aMax!).toBeCloseTo(2.0, 12)
    expect(closed.pastDurationH0).toBeCloseTo(exact.ageH0, 11)
    expect(closed.pastDurationH0).toBeCloseTo(Math.PI / 2 - 1, 11)
    expect(closed.tauMax!).toBeCloseTo(Math.PI / 2 + 1, 10)
    expect(closed.crunchLifetimeH0!).toBeCloseTo(2 * Math.PI, 10)
  })

  it('satisfies exact critical boundary equations E = V_max on both bounce and crunch separatrices', () => {
    // Bounce boundary for all Omega_m > 0: E(Omega_m, Lambda_bounce) = V_max and a_peak < 1.
    for (const om of [0.05, 0.2, 0.315, 0.5, 0.8, 1.0, 2.0]) {
      const ol = bounceBoundaryOmegaLambda(om)
      const peak = barrierPeak(om, ol)!
      expect(peak.aPeak).toBeLessThan(1)
      expect(curvatureEnergy(om, ol)).toBeCloseTo(peak.vMax, 12)
      expect(friedmannCubic(peak.aPeak, om, ol)).toBeCloseTo(0, 12)
    }
    // Check specific worked values: Omega_m = 0.5 -> Omega_Lambda_bounce = 2.0, Omega_m = 0.315 -> 1.7367.
    expect(bounceBoundaryOmegaLambda(0.5)).toBeCloseTo(2.0, 12)
    expect(bounceBoundaryOmegaLambda(0.315)).toBeCloseTo(1.7367, 4)
    expect(bounceBoundaryOmegaLambda(1.0)).toBeCloseTo((3 * Math.sqrt(3)) / 2, 12)

    // Crunch boundary for Omega_m > 1: E(Omega_m, Lambda_crunch) = V_max and a_peak > 1.
    for (const om of [1.2, 1.5, 2.0, 2.5]) {
      const ol = crunchBoundaryOmegaLambda(om)
      expect(ol).toBeGreaterThan(0)
      const peak = barrierPeak(om, ol)!
      expect(peak.aPeak).toBeGreaterThan(1)
      expect(curvatureEnergy(om, ol)).toBeCloseTo(peak.vMax, 12)
      expect(friedmannCubic(peak.aPeak, om, ol)).toBeCloseTo(0, 12)
    }
    expect(crunchBoundaryOmegaLambda(0.315)).toBe(0)
    expect(crunchBoundaryOmegaLambda(1.0)).toBe(0)
    expect(crunchBoundaryOmegaLambda(2.5)).toBeCloseTo(0.0964, 4)
  })

  it('classifies Bounce, Loitering, and positive-Lambda Crunch accurately', () => {
    // No-Big-Bang Bounce at Omega_m = 0.315, Omega_Lambda = 2.0 and 2.2 (slider max).
    const bounce20 = computeCosmology(0.315, 2.0)
    expect(bounce20.fate).toBe('bounce')
    expect(bounce20.hasBigBang).toBe(false)
    expect(bounce20.energy).toBeLessThan(bounce20.vMax!)
    expect(bounce20.aMin!).toBeCloseTo(0.6420, 4)
    expect(bounce20.maxRedshift!).toBeCloseTo(1 / bounce20.aMin! - 1, 10)
    expect(friedmannCubic(bounce20.aMin!, 0.315, 2.0)).toBeCloseTo(0, 12)
    expect(bounce20.forbiddenRange).not.toBeNull()
    expect(bounce20.forbiddenRange![1]).toBeCloseTo(bounce20.aMin!, 12)

    const bounce22 = computeCosmology(0.315, 2.2)
    expect(bounce22.fate).toBe('bounce')
    expect(bounce22.aMin!).toBeCloseTo(0.6946, 4)
    expect(bounce22.maxRedshift!).toBeCloseTo(0.4396, 3)

    // Loitering / Hesitation just below bounce boundary: Omega_m = 0.315, Omega_Lambda = 1.70.
    const loiter = computeCosmology(0.315, 1.7)
    expect(loiter.fate).toBe('loitering')
    expect(loiter.hasBigBang).toBe(true)
    expect(loiter.energy).toBeGreaterThan(loiter.vMax!)
    expect(loiter.pastDurationH0).toBeGreaterThan(1.7)
    expect(loiter.pastDurationGyr).toBeGreaterThan(24)

    // Positive-Lambda Big Crunch: Omega_m = 2.5, Omega_Lambda = 0.05 (< crunch boundary 0.0962).
    const posLambdaCrunch = computeCosmology(2.5, 0.05)
    expect(posLambdaCrunch.fate).toBe('crunch')
    expect(posLambdaCrunch.recollapses).toBe(true)
    expect(posLambdaCrunch.aMax!).toBeGreaterThan(1)
    expect(posLambdaCrunch.aMax!).toBeLessThan(posLambdaCrunch.aPeak!)
    expect(friedmannCubic(posLambdaCrunch.aMax!, 2.5, 0.05)).toBeCloseTo(0, 12)
  })

  it('conserves mechanical energy E = (1/2) adot^2 + V_eff(a) along RK4 trajectories and matches finite differences', () => {
    const cases: [number, number][] = [
      [0.315, 0.685],
      [1.0, 0.0],
      [1.4, -0.4],
      [0.315, 2.0],
      [0.315, 1.7],
      [2.5, 0.05],
      [0.05, -0.6],
      [2.5, 2.2],
    ]
    for (const [om, ol] of cases) {
      const model = computeCosmology(om, ol)
      expect(model.maxEnergyError).toBeLessThan(1e-7)
      // At tau = 0, a = 1, adot = 1, V_eff(1) + 1/2 = E = Omega_k / 2.
      const today = sampleAtTau(model, 0)
      expect(today.a).toBeCloseTo(1, 10)
      expect(today.adot).toBeCloseTo(1, 10)
      expect(today.vEff + 0.5).toBeCloseTo(model.energy, 10)
      expect(adotSquared(1, om, ol)).toBeCloseTo(1, 12)
      expect(omegaK(om, ol) + om + ol).toBeCloseTo(1, 12)
    }

    // Finite-difference check: -dV_eff/da at a = 1 equals -q_0 = -Omega_m / 2 + Omega_Lambda.
    const eps = 1e-6
    for (const [om, ol] of cases) {
      const dVda = (effectivePotential(1 + eps, om, ol) - effectivePotential(1 - eps, om, ol)) / (2 * eps)
      expect(-dVda).toBeCloseTo(-decelerationQ0(om, ol), 8)
    }

    // Verify finite-difference da/dtau on Planck RK4 trajectory matches Friedmann sqrt(adotSquared).
    const planck = computeCosmology(0.315, 0.685)
    const dt = 1e-3
    for (const tau of [-0.4, 0, 0.4, 0.8]) {
      const a0 = sampleAtTau(planck, tau).a
      const daDt = (sampleAtTau(planck, tau + dt).a - sampleAtTau(planck, tau - dt).a) / (2 * dt)
      expect(daDt).toBeCloseTo(Math.sqrt(adotSquared(a0, 0.315, 0.685)), 3)
    }
  })

  it('caches phaseSpaceState and anchors fraction = 0.5 to Today (a = 1, tau = 0)', () => {
    const s1 = phaseSpaceState({ omegaLambda: 0.685, omegaM: 0.315, reference: 1 }, START_FRACTION)
    const s2 = phaseSpaceState({ omegaLambda: 0.685, omegaM: 0.315, reference: 1 }, START_FRACTION)
    expect(s1).toBe(s2)
    expect(s1.current.tau).toBeCloseTo(0, 12)
    expect(s1.current.a).toBeCloseTo(1, 12)
    expect(s1.refCurrent.a).toBeCloseTo(1, 12)
    expect(s1.referenceLabel).toBe('Einstein-de Sitter')
  })
})
