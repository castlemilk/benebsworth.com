import { describe, expect, it } from 'vitest'
import {
  DEFAULT_C,
  DEFAULT_KR,
  DEFAULT_LOG_L,
  LUNG_PO2,
  MAX_DIMER_ROTATION_DEG,
  MUSCLE_PO2,
  MYOGLOBIN_P50,
  VENOUS_PO2,
  allostericL,
  conformationFreeEnergy,
  crossoverOccupancy,
  hillLogit,
  mwcFrameState,
  mwcPoint,
  myoglobinSaturation,
  numericalHillSlope,
  optimalHyperbolicDelivery,
  pO2FromFraction,
  solveP50,
  solveR50,
  wymanInteractionEnergy,
  type MwcParams,
} from './enzyme-allostery-mwc'

const DEFAULT_PARAMS: MwcParams = { logL: DEFAULT_LOG_L, c: DEFAULT_C, kr: DEFAULT_KR }

describe('MWC concerted allosteric model (n = 4)', () => {
  it('conserves probability, partition weights and ⟨k⟩ = 4Y across all regimes', () => {
    const regimes: MwcParams[] = [
      DEFAULT_PARAMS,
      { logL: 0, c: 0.014, kr: 2.8 },
      { logL: 4.5, c: 0.014, kr: 2.8 },
      { logL: 5.5, c: 0.014, kr: 2.8 },
      { logL: 3.95, c: 1.0, kr: 2.8 },
      { logL: 3.95, c: 0.005, kr: 5.0 },
    ]
    for (const params of regimes) {
      for (const pO2 of [0, 0.5, 2.8, 10, 20, 27.59, 40, 100, 120]) {
        const pt = mwcPoint(pO2, params)
        const sumT = pt.tStates.reduce((a, b) => a + b, 0)
        const sumR = pt.rStates.reduce((a, b) => a + b, 0)
        const sumP = pt.occupancyDist.reduce((a, b) => a + b, 0)
        expect(sumT).toBeCloseTo(pt.tFraction, 12)
        expect(sumR).toBeCloseTo(pt.rFraction, 12)
        expect(pt.tFraction + pt.rFraction).toBeCloseTo(1, 12)
        expect(sumP).toBeCloseTo(1, 12)
        expect(pt.meanBound).toBeCloseTo(4 * pt.saturation, 12)
        expect(pt.dimerRotationDeg).toBeCloseTo(MAX_DIMER_ROTATION_DEG * pt.rFraction, 12)
        // Saturation is always sandwiched between the pure T-state and pure R-state hyperbolas.
        const yT = (params.c * pt.alpha) / (1 + params.c * pt.alpha)
        const yR = pt.alpha / (1 + pt.alpha)
        expect(pt.saturation).toBeGreaterThanOrEqual(yT - 1e-12)
        expect(pt.saturation).toBeLessThanOrEqual(yR + 1e-12)
      }
    }
  })

  it('agrees between the statistical-mechanics Hill slope Var(k)/[4Y(1−Y)] and central finite differences', () => {
    const cases: [number, MwcParams][] = [
      [5, DEFAULT_PARAMS],
      [20, DEFAULT_PARAMS],
      [27.59, DEFAULT_PARAMS],
      [40, DEFAULT_PARAMS],
      [100, DEFAULT_PARAMS],
      [39.11, { logL: 4.5, c: 0.014, kr: 2.8 }],
      [73.52, { logL: 5.5, c: 0.014, kr: 2.8 }],
      [20, { logL: 3.95, c: 1.0, kr: 2.8 }],
      [3.11, { logL: 0, c: 0.014, kr: 2.8 }],
    ]
    for (const [pO2, params] of cases) {
      const exact = mwcPoint(pO2, params).hillSlope
      const fd = numericalHillSlope(pO2, params, 1e-5)
      expect(Math.abs(exact - fd)).toBeLessThan(1e-7)
    }
  })

  it('satisfies exact limiting cases: c = 1 hyperbolic collapse, pO₂ = 0, extreme asymptotes and K_R scaling', () => {
    // 1. Uncoupled sites (c = 1): identical to hyperbolic myoglobin, n_H ≡ 1, R̄ frozen at 1/(1+L).
    const uncoupled: MwcParams = { logL: 3.95, c: 1.0, kr: 2.8 }
    const expectedR = 1 / (1 + allostericL(3.95))
    expect(solveP50(uncoupled)).toBeCloseTo(2.8, 12)
    expect(solveR50(uncoupled)).toBeNull()
    expect(wymanInteractionEnergy(uncoupled)).toBeCloseTo(0, 12)
    expect(crossoverOccupancy(uncoupled)).toBeNull()
    for (const pO2 of [1, 10, 20, 40, 100]) {
      const pt = mwcPoint(pO2, uncoupled)
      expect(pt.saturation).toBeCloseTo(myoglobinSaturation(pO2, 2.8), 12)
      expect(pt.hillSlope).toBeCloseTo(1, 12)
      expect(pt.rFraction).toBeCloseTo(expectedR, 12)
    }

    // 2. Deoxygenated limit pO₂ = 0: Y = 0, T₀ = L/(1+L), R₀ = 1/(1+L).
    const zero = mwcPoint(0, DEFAULT_PARAMS)
    expect(zero.saturation).toBe(0)
    expect(zero.myoglobin).toBe(0)
    expect(zero.rFraction).toBeCloseTo(expectedR, 12)
    expect(zero.tStates[0]).toBeCloseTo(1 - expectedR, 12)
    expect(zero.rStates[0]).toBeCloseTo(expectedR, 12)
    expect(hillLogit(zero.saturation)).toBeNull()

    // 3. Asymptotic Hill slopes approach 1 at both very low and very high pO₂.
    expect(mwcPoint(1e-3, DEFAULT_PARAMS).hillSlope).toBeCloseTo(1, 3)
    expect(mwcPoint(1e5, DEFAULT_PARAMS).hillSlope).toBeCloseTo(1, 3)

    // 4. Scale invariance in K_R: doubling K_R doubles P₅₀ and R₅₀ while leaving n_H(P₅₀) unchanged.
    const scaled: MwcParams = { logL: DEFAULT_LOG_L, c: DEFAULT_C, kr: 2 * DEFAULT_KR }
    const p50a = solveP50(DEFAULT_PARAMS)
    const p50b = solveP50(scaled)
    expect(p50b).toBeCloseTo(2 * p50a, 10)
    expect(solveR50(scaled)!).toBeCloseTo(2 * solveR50(DEFAULT_PARAMS)!, 10)
    expect(mwcPoint(p50b, scaled).hillSlope).toBeCloseTo(mwcPoint(p50a, DEFAULT_PARAMS).hillSlope, 12)
  })

  it('solves P₅₀ and R₅₀ to machine precision across parameter combinations', () => {
    for (const logL of [0, 2, 3.0, 3.95, 4.5, 5.5]) {
      for (const c of [0.005, 0.014, 0.05, 0.25, 1.0]) {
        const params: MwcParams = { logL, c, kr: 2.8 }
        const p50 = solveP50(params)
        expect(p50).toBeGreaterThanOrEqual(params.kr - 1e-12)
        expect(p50).toBeLessThanOrEqual(params.kr / c + 1e-12)
        expect(mwcPoint(p50, params).saturation).toBeCloseTo(0.5, 12)

        const r50 = solveR50(params)
        if (r50 !== null && r50 > 0) {
          expect(mwcPoint(r50, params).rFraction).toBeCloseTo(0.5, 12)
        }
      }
    }
  })

  it('proves the hyperbolic delivery ceiling of (3 − √5)/2 ≈ 38.20% at K* = √2000 mmHg', () => {
    const opt = optimalHyperbolicDelivery(LUNG_PO2, MUSCLE_PO2)
    expect(opt.optimalK).toBeCloseTo(Math.sqrt(2000), 12)
    expect(opt.optimalK).toBeCloseTo(44.72136, 4)
    expect(opt.yHigh).toBeCloseTo(0.690983, 5)
    expect(opt.yLow).toBeCloseTo(0.309017, 5)
    expect(opt.delivery).toBeCloseTo((3 - Math.sqrt(5)) / 2, 12)
    expect(opt.delivery).toBeCloseTo(0.381966, 5)

    // Verify numerically that no other K beats optimalK between 100 and 20 mmHg.
    for (let k = 1; k <= 200; k += 1) {
      const d = myoglobinSaturation(LUNG_PO2, k) - myoglobinSaturation(MUSCLE_PO2, k)
      expect(d).toBeLessThanOrEqual(opt.delivery + 1e-12)
    }
  })

  it('reproduces every worked physiological number quoted in the Lab and companion essay', () => {
    // Default physiological HbA: log₁₀ L = 3.95 (L ≈ 8913), c = 0.014, K_R = 2.8 mmHg (K_T = 200.0 mmHg).
    const entry = mwcFrameState(DEFAULT_PARAMS, 0.25) // pO₂ = 30 mmHg
    expect(entry.L).toBeCloseTo(8912.51, 1)
    expect(entry.kt).toBeCloseTo(200.0, 6)
    expect(entry.p50).toBeCloseTo(27.59, 2)
    expect(entry.r50!).toBeCloseTo(28.25, 2)
    expect(entry.hillAtP50).toBeCloseTo(2.854, 3)
    expect(entry.hillAtP50Numerical).toBeCloseTo(2.854, 3)

    // Lung (100 mmHg), resting venous (40 mmHg), mid-transition (30 mmHg), working muscle (20 mmHg).
    expect(entry.lung.saturation).toBeCloseTo(0.9573, 4)
    expect(entry.lung.rFraction).toBeCloseTo(0.9758, 4)
    expect(entry.lung.myoglobin).toBeCloseTo(0.9728, 4)

    expect(entry.venous.saturation).toBeCloseTo(0.7404, 4)
    expect(entry.venous.rFraction).toBeCloseTo(0.7471, 4)

    expect(entry.pO2).toBeCloseTo(30, 12)
    expect(entry.current.saturation).toBeCloseTo(0.5595, 4)
    expect(entry.current.rFraction).toBeCloseTo(0.5471, 4)
    expect(entry.current.dimerRotationDeg).toBeCloseTo(8.21, 2)

    expect(entry.muscle.saturation).toBeCloseTo(0.2891, 4)
    expect(entry.muscle.rFraction).toBeCloseTo(0.2520, 4)
    expect(entry.muscle.myoglobin).toBeCloseTo(0.8772, 4)

    // Oxygen delivery gap 100 → 20 mmHg: Hb 66.82% vs Mb 9.56% (6.99×).
    expect(entry.hbDelivery).toBeCloseTo(0.6682, 4)
    expect(entry.mbDelivery).toBeCloseTo(0.0956, 4)
    expect(entry.deliveryRatio).toBeCloseTo(6.99, 2)

    // Bimodal occupancy distribution at P₅₀: half-saturated tetramer is rarely half-filled!
    const atP50 = mwcPoint(entry.p50, DEFAULT_PARAMS)
    expect(atP50.occupancyDist[0]).toBeCloseTo(0.309, 3)
    expect(atP50.occupancyDist[1]).toBeCloseTo(0.172, 3)
    expect(atP50.occupancyDist[2]).toBeCloseTo(0.056, 3)
    expect(atP50.occupancyDist[3]).toBeCloseTo(0.136, 3)
    expect(atP50.occupancyDist[4]).toBeCloseTo(0.327, 3)
    expect(atP50.varianceBound).toBeCloseTo(2.854, 3)

    // Energetics at 37 °C.
    expect(conformationFreeEnergy(DEFAULT_LOG_L)).toBeCloseTo(23.45, 2)
    expect(wymanInteractionEnergy(DEFAULT_PARAMS)).toBeCloseTo(10.93, 2)
    expect(crossoverOccupancy(DEFAULT_PARAMS)!).toBeCloseTo(2.13, 2)

    // Bohr shift + 2,3-BPG (log₁₀ L = 4.5, L ≈ 31,623).
    const bohr = mwcFrameState({ logL: 4.5, c: DEFAULT_C, kr: DEFAULT_KR }, 1 / 6)
    expect(bohr.p50).toBeCloseTo(39.11, 2)
    expect(bohr.hillAtP50).toBeCloseTo(2.749, 3)
    expect(bohr.lung.saturation).toBeCloseTo(0.9210, 4)
    expect(bohr.muscle.saturation).toBeCloseTo(0.1591, 4)
    expect(bohr.hbDelivery).toBeCloseTo(0.7619, 4)
    expect(bohr.deliveryRatio).toBeCloseTo(7.97, 2)
    // Dynamic Bohr effect: load in lungs at logL=3.95, unload in muscle at logL=4.5.
    const dynamicBohr = entry.lung.saturation - bohr.muscle.saturation
    expect(dynamicBohr).toBeCloseTo(0.7982, 4)
    expect(dynamicBohr / entry.mbDelivery).toBeCloseTo(8.35, 2)

    // Extreme T-stabilisation (slider max log₁₀ L = 5.5, L ≈ 316,228).
    const extremeT = mwcFrameState({ logL: 5.5, c: DEFAULT_C, kr: DEFAULT_KR }, 0.25)
    expect(extremeT.p50).toBeCloseTo(73.52, 2)
    expect(extremeT.hillAtP50).toBeCloseTo(2.285, 3)
    expect(extremeT.lung.saturation).toBeCloseTo(0.6733, 4)
    expect(extremeT.muscle.saturation).toBeCloseTo(0.0983, 4)
    expect(extremeT.hbDelivery).toBeCloseTo(0.5750, 4)
    expect(extremeT.current.saturation).toBeCloseTo(0.1563, 4)
    expect(extremeT.current.rFraction).toBeCloseTo(0.0329, 4)

    // R-locked failure mode (L = 1, log₁₀ L = 0): loses cooperativity and muscle release.
    const rLocked = mwcFrameState({ logL: 0, c: DEFAULT_C, kr: DEFAULT_KR }, 1 / 6)
    expect(rLocked.p50).toBeCloseTo(3.11, 2)
    expect(rLocked.hillAtP50).toBeCloseTo(1.151, 3)
    expect(rLocked.muscle.saturation).toBeCloseTo(0.8769, 4)
    expect(rLocked.muscle.rFraction).toBeCloseTo(0.9997, 4)
    expect(rLocked.hbDelivery).toBeCloseTo(0.0958, 4)

    // Verify timeline mapping and cache identity.
    expect(pO2FromFraction(0)).toBe(0)
    expect(pO2FromFraction(1 / 6)).toBeCloseTo(MUSCLE_PO2, 12)
    expect(pO2FromFraction(40 / 120)).toBeCloseTo(VENOUS_PO2, 12)
    expect(pO2FromFraction(5 / 6)).toBeCloseTo(LUNG_PO2, 12)
    expect(pO2FromFraction(1)).toBe(120)
    expect(MYOGLOBIN_P50).toBe(2.8)
    const cachedAgain = mwcFrameState(DEFAULT_PARAMS, 0.25)
    expect(mwcFrameState(DEFAULT_PARAMS, 0.25)).toBe(cachedAgain)
  })
})
