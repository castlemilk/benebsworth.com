import { describe, expect, it } from 'vitest'
import {
  MAX_GENERATIONS,
  N_GRID,
  TAU_MAX,
  TWO_N_GRID,
  WORKED_N,
  WORKED_S,
  buildTransitionMatrix,
  deterministicLogistic,
  diffusionState,
  evolveWrightFisher,
  exactWrightFisherFixation,
  haldaneAsymptote,
  kimuraFixation,
  kimuraSingleMutant,
  neutralMeanAbsorptionTau,
  neutralMeanFixationTau,
  poissonBranchingFixation,
  postSelectionFreq,
  solveDiscreteAbsorption,
} from './wright-fisher-drift'

describe('Kimura (1962) fixation probability and Haldane asymptote', () => {
  it('reproduces the worked single-mutant numbers at N = 1000', () => {
    // Single mutant p0 = 1/(2N) = 0.0005, s = +0.02 -> 4Ns = 80, u = (1 - e^-0.04)/(1 - e^-80) = 0.03921056
    const uBeneficial = kimuraSingleMutant(WORKED_N, WORKED_S)
    expect(uBeneficial).toBeCloseTo(0.03921056, 7)
    expect((uBeneficial * 100).toFixed(2)).toBe('3.92')
    expect(((1 - uBeneficial) * 100).toFixed(2)).toBe('96.08')

    // Haldane 2s asymptote and exact Poisson branching process survival probability
    expect(haldaneAsymptote(WORKED_S)).toBeCloseTo(0.04, 12)
    const uBranch = poissonBranchingFixation(WORKED_S)
    expect(1 - uBranch).toBeCloseTo(Math.exp(-(1 + WORKED_S) * uBranch), 12)
    expect(uBranch).toBeCloseTo(0.03896, 4)
    expect(Math.abs(uBeneficial - uBranch)).toBeLessThan(3e-4)

    // Neutral single mutant: u = 1/(2N) = 0.0005 (0.05%)
    const uNeutral = kimuraSingleMutant(WORKED_N, 0)
    expect(uNeutral).toBeCloseTo(0.0005, 12)
    expect(uBeneficial / uNeutral).toBeCloseTo(78.42, 1)

    // Nearly neutral: 2Ns = 0.2 -> s = 0.0001 at N = 1000, barely above neutral
    const uNearlyNeutral = kimuraSingleMutant(WORKED_N, 0.2 / (2 * WORKED_N))
    expect(uNearlyNeutral).toBeCloseTo(0.0006066, 6)
    expect(uNearlyNeutral / uNeutral).toBeGreaterThan(1.2)
    expect(uNearlyNeutral / uNeutral).toBeLessThan(1.25)
  })

  it('reproduces the Lab preset fixation probabilities', () => {
    expect(kimuraFixation(0.1, 4.0)).toBeCloseTo(0.550856, 5)
    expect(kimuraFixation(0.1, 0.0)).toBeCloseTo(0.1, 12)
    expect(kimuraFixation(0.1, 0.2)).toBeCloseTo(0.118935, 5)
    expect(kimuraFixation(0.1, 12.0)).toBeCloseTo(0.909282, 5)
    expect(kimuraFixation(0.5, -2.0)).toBeCloseTo(1 / (1 + Math.exp(2)), 12)
    expect(kimuraFixation(0.5, -2.0)).toBeCloseTo(0.119203, 5)
  })

  it('reduces smoothly to u(p0) = p0 as 2 N_e s -> 0 and stays finite for extreme selection', () => {
    for (const p0 of [0.0005, 0.1, 0.35, 0.5, 0.8]) {
      expect(kimuraFixation(p0, 0)).toBeCloseTo(p0, 12)
      for (const gamma of [-1e-10, -1e-7, -1e-5, 1e-10, 1e-7, 1e-5]) {
        const expected = p0 * (1 + gamma * (1 - p0))
        expect(kimuraFixation(p0, gamma)).toBeCloseTo(expected, 10)
      }
      for (const extreme of [-500, -50, 50, 500]) {
        const val = kimuraFixation(p0, extreme)
        expect(Number.isFinite(val)).toBe(true)
        expect(val).toBeGreaterThanOrEqual(0)
        expect(val).toBeLessThanOrEqual(1)
      }
    }
    expect(kimuraFixation(0, 4)).toBe(0)
    expect(kimuraFixation(1, -4)).toBe(1)
  })

  it('satisfies allele-relabelling symmetry u(p0; gamma) + u(1 - p0; -gamma) = 1', () => {
    for (const gamma of [-8, -2, -0.2, 0, 0.2, 4, 12]) {
      for (const p0 of [0.05, 0.1, 0.3, 0.5, 0.75, 0.95]) {
        expect(kimuraFixation(p0, gamma) + kimuraFixation(1 - p0, -gamma)).toBeCloseTo(1, 12)
      }
    }
  })

  it('satisfies the Kolmogorov backward ODE u\'\'(p) + 2 gamma u\'(p) = 0 by central differences', () => {
    const h = 1e-4
    for (const gamma of [-4, -1, 0, 0.5, 4, 10]) {
      for (const p of [0.15, 0.4, 0.7]) {
        const uMinus = kimuraFixation(p - h, gamma)
        const uMid = kimuraFixation(p, gamma)
        const uPlus = kimuraFixation(p + h, gamma)
        const du = (uPlus - uMinus) / (2 * h)
        const d2u = (uPlus - 2 * uMid + uMinus) / (h * h)
        expect(Math.abs(d2u + 2 * gamma * du)).toBeLessThan(1e-5 * (1 + Math.abs(2 * gamma * du)))
      }
    }
  })
})

describe('Exact discrete Wright-Fisher Markov chain', () => {
  it('builds a column-stochastic transition matrix with absorbing walls at 0 and 2N', () => {
    for (const s of [-0.06, 0, 0.05, 0.2]) {
      const m = buildTransitionMatrix(TWO_N_GRID, s)
      const size = TWO_N_GRID + 1
      expect(m.data[0]).toBe(1)
      expect(m.data[TWO_N_GRID * size + TWO_N_GRID]).toBe(1)
      for (let j = 0; j <= TWO_N_GRID; j++) {
        let sum = 0
        for (let i = 0; i <= TWO_N_GRID; i++) {
          const val = m.data[j * size + i]
          expect(val).toBeGreaterThanOrEqual(0)
          sum += val
        }
        expect(sum).toBeCloseTo(1, 12)
      }
    }
  })

  it('preserves neutrality exactly: martingale mean, fixation u = p0, and exact H(t) = H0 (1 - 1/2N)^t', () => {
    const neutral = evolveWrightFisher(0, 0.25)
    expect(neutral.discreteFixationProb).toBeCloseTo(0.25, 12)
    expect(neutral.kimuraFixationProb).toBeCloseTo(0.25, 12)
    const h0 = 2 * 0.25 * 0.75
    expect(neutral.initialHeterozygosity).toBeCloseTo(h0, 12)

    for (const snap of neutral.snapshots) {
      expect(snap.meanFreq).toBeCloseTo(0.25, 11)
      expect(snap.heterozygosity).toBeCloseTo(h0 * (1 - 1 / TWO_N_GRID) ** snap.generation, 11)
    }
    // Neutral mean absorption time closely matches Kimura-Ohta -2[p ln p + (1-p) ln(1-p)]
    const koAbs = neutralMeanAbsorptionTau(0.25)
    expect(Math.abs(neutral.discreteMeanAbsTau - koAbs) / koAbs).toBeLessThan(0.03)
    expect(neutralMeanAbsorptionTau(0.5)).toBeCloseTo(2 * Math.LN2, 12)
    expect(neutralMeanFixationTau(1e-9)).toBeCloseTo(2, 6)
  })

  it('conserves total probability and density integral and grows wall masses monotonically', () => {
    for (const selection of [-4, -2, 0, 0.2, 4, 12]) {
      for (const p0 of [0.05, 0.1, 0.5, 0.8]) {
        const evo = evolveWrightFisher(selection, p0)
        expect(evo.snapshots).toHaveLength(MAX_GENERATIONS + 1)
        let prevExt = 0
        let prevFix = 0
        for (const snap of evo.snapshots) {
          expect(snap.extinctionMass + snap.fixationMass + snap.polymorphicMass).toBeCloseTo(1, 12)
          let densityIntegral = 0
          for (let i = 1; i < TWO_N_GRID; i++) densityIntegral += snap.density[i] / TWO_N_GRID
          expect(snap.extinctionMass + snap.fixationMass + densityIntegral).toBeCloseTo(1, 12)
          expect(snap.extinctionMass).toBeGreaterThanOrEqual(prevExt - 1e-13)
          expect(snap.fixationMass).toBeGreaterThanOrEqual(prevFix - 1e-13)
          expect(snap.extinctionMass).toBeLessThanOrEqual(1 - evo.discreteFixationProb + 1e-10)
          expect(snap.fixationMass).toBeLessThanOrEqual(evo.discreteFixationProb + 1e-10)
          prevExt = snap.extinctionMass
          prevFix = snap.fixationMass
        }
      }
    }
  })

  it('converges systematically to Kimura diffusion fixation probability as 2N grows at fixed 2Ns', () => {
    const gamma = 4.0
    const p0 = 0.2
    const target = kimuraFixation(p0, gamma)
    const err40 = Math.abs(exactWrightFisherFixation(40, gamma / 40, Math.round(p0 * 40)) - target)
    const err80 = Math.abs(exactWrightFisherFixation(80, gamma / 80, Math.round(p0 * 80)) - target)
    const err160 = Math.abs(exactWrightFisherFixation(160, gamma / 160, Math.round(p0 * 160)) - target)
    expect(target).toBeCloseTo(0.7984, 4)
    expect(err40).toBeCloseTo(0.0200, 4)
    expect(err80).toBeCloseTo(0.0101, 4)
    expect(err160).toBeCloseTo(0.0050, 4)
    expect(err80).toBeLessThan(err40)
    expect(err160).toBeLessThan(err80)
    expect(err160).toBeLessThan(0.01)

    // Also verify negative selection convergence
    const targetNeg = kimuraFixation(0.5, -2.0)
    const neg120 = exactWrightFisherFixation(120, -2.0 / 120, 60)
    expect(Math.abs(neg120 - targetNeg)).toBeLessThan(0.01)

    // Verify diploid additive post-selection drift matches s x(1-x) to O(s^2)
    const s = 0.002
    expect(postSelectionFreq(0.3, s) - 0.3).toBeCloseTo(s * 0.3 * 0.7, 5)
  })

  it('solves absorption times directly from the fundamental matrix', () => {
    const matrix = buildTransitionMatrix(TWO_N_GRID, 0)
    const { fixation, meanAbsGens } = solveDiscreteAbsorption(matrix)
    expect(fixation[0]).toBe(0)
    expect(fixation[TWO_N_GRID]).toBe(1)
    expect(fixation[N_GRID]).toBeCloseTo(0.5, 12)
    expect(meanAbsGens[N_GRID] / TWO_N_GRID).toBeCloseTo(neutralMeanAbsorptionTau(0.5), 1)
  })
})

describe('Deterministic selection trajectory and cached frame state', () => {
  it('satisfies dx/dtau = gamma x(1 - x) and diverges from stochastic mean due to extinction loss', () => {
    const h = 1e-4
    for (const gamma of [-4, 0, 4, 12]) {
      for (const tau of [0.25, 0.8, 1.5]) {
        const x = deterministicLogistic(0.1, gamma, tau)
        const dx = (deterministicLogistic(0.1, gamma, tau + h) - deterministicLogistic(0.1, gamma, tau - h)) / (2 * h)
        expect(dx).toBeCloseTo(gamma * x * (1 - x), 6)
      }
    }
    const mid = diffusionState({ selection: 4.0, p0: 0.1 }, 0.5)
    expect(mid.tau).toBeCloseTo(1.0, 12)
    expect(mid.snapshot.deterministicFreq).toBeCloseTo(0.85849, 4)
    expect(mid.snapshot.meanFreq).toBeLessThan(0.6)
    expect(mid.snapshot.extinctionMass).toBeGreaterThan(0.4)

    const end = diffusionState({ selection: 4.0, p0: 0.1 }, 1.0)
    expect(end.tau).toBeCloseTo(TAU_MAX, 12)
    expect(end.snapshot.deterministicFreq).toBeCloseTo(0.99698, 4)
    expect(end.snapshot.fixationMass).toBeLessThanOrEqual(end.evolution.discreteFixationProb)
    expect(end.snapshot.fixationMass + end.snapshot.polymorphicMass).toBeGreaterThanOrEqual(end.evolution.discreteFixationProb)
    expect(end.snapshot.extinctionMass + end.snapshot.fixationMass).toBeGreaterThan(0.95)
  })

  it('caches frame state on identical inputs', () => {
    const a = diffusionState({ selection: 4.0, p0: 0.1 }, 0.5)
    const b = diffusionState({ selection: 4.0, p0: 0.1 }, 0.5)
    expect(a).toBe(b)
  })
})
