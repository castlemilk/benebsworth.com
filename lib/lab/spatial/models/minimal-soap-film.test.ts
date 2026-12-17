import { describe, expect, it } from 'vitest'
import {
  STOP_DISCS,
  STOP_EQUILIBRIUM,
  STOP_PINCH,
  STOP_SADDLE,
  SYMMETRIC_C_CRIT,
  SYMMETRIC_FOLD,
  SYMMETRIC_HC,
  SYMMETRIC_HG,
  SYMMETRIC_Z0,
  branchCurves,
  catenoidCurvatures,
  catenoidFromU2,
  catenoidRadius,
  filmFrameState,
  goldschmidtAreaNorm,
  lowestJacobiEigenvalue,
  numericProfileAreaNorm,
  solveBranches,
  solveFold,
  solveGoldschmidtCrossover,
  type CatenoidBranch,
} from './minimal-soap-film'

/** Independent 2000-point midpoint quadrature of A/(2π) = ∫_{-h}^{h} r(z) √(1 + r'(z)²) dz. */
function quadratureAreaNorm(branch: CatenoidBranch, n = 2000) {
  const h = branch.h
  const dz = (2 * h) / n
  let sum = 0
  for (let i = 0; i < n; i++) {
    const z = -h + (i + 0.5) * dz
    const u = (z - branch.zm) / branch.c
    const r = branch.c * Math.cosh(u)
    const rp = Math.sinh(u)
    sum += r * Math.sqrt(1 + rp * rp) * dz
  }
  return sum
}

describe('exact fold bifurcation and Goldschmidt constants', () => {
  it('solves coth(z₀) = z₀ and derives h_c, c* and the exact area identity a_c = z₀', () => {
    expect(1 / Math.tanh(SYMMETRIC_Z0)).toBeCloseTo(SYMMETRIC_Z0, 14)
    expect(SYMMETRIC_Z0).toBeCloseTo(1.19967864025773, 12)
    expect(SYMMETRIC_HC).toBeCloseTo(1 / Math.sinh(SYMMETRIC_Z0), 14)
    expect(SYMMETRIC_HC).toBeCloseTo(SYMMETRIC_Z0 / Math.cosh(SYMMETRIC_Z0), 14)
    expect(SYMMETRIC_HC).toBeCloseTo(0.66274341934918, 12)
    expect(2 * SYMMETRIC_HC).toBeCloseTo(1.32548683869836, 12)
    expect(SYMMETRIC_C_CRIT).toBeCloseTo(1 / Math.cosh(SYMMETRIC_Z0), 14)
    expect(SYMMETRIC_C_CRIT).toBeCloseTo(0.55243412453088, 12)
    // Exact identity at the equal-ring fold: A_c / (2π R²) = z₀ ≈ 1.19967864 (19.97% above two discs).
    expect(SYMMETRIC_FOLD.areaNorm).toBeCloseTo(SYMMETRIC_Z0, 12)
    expect(SYMMETRIC_FOLD.zm).toBeCloseTo(0, 14)
  })

  it('finds the exact Goldschmidt equal-area crossover h_g ≈ 0.527697 and delays the naive cylinder 0.50', () => {
    expect(SYMMETRIC_HG).toBeCloseTo(0.52769739696257, 10)
    expect(2 * SYMMETRIC_HG).toBeCloseTo(1.05539479392514, 10)
    // Naive straight cylinder of radius 1 has A/(2π) = 2h, crossing 1.0 at h = 0.50.
    expect(SYMMETRIC_HG).toBeGreaterThan(0.5)
    const atGold = solveBranches(SYMMETRIC_HG, 1)
    expect(atGold.stable?.areaNorm).toBeCloseTo(1, 12)
    expect(atGold.stable?.c).toBeCloseTo(0.8255174537, 8)
    expect(atGold.unstable?.c).toBeCloseTo(0.2617791648, 8)
    expect(atGold.unstable?.areaNorm).toBeCloseTo(1.1032679831, 8)
    expect(atGold.barrierNorm).toBeCloseTo(0.1032679831, 8)
  })

  it('satisfies Lindelöf’s conjugate-point condition u₁ + u₂ = coth u₁ + coth u₂ for unequal rings', () => {
    for (const ratio of [1, 0.9, 0.8, 0.7, 0.6]) {
      const fold = solveFold(ratio)
      const lindelof = fold.u1 + fold.u2 - 1 / Math.tanh(fold.u1) - 1 / Math.tanh(fold.u2)
      expect(Math.abs(lindelof)).toBeLessThan(1e-12)
      // At the fold, the ring tangents intersect strictly on the symmetry axis (r = 0).
      expect(Math.abs(fold.tangentHitR)).toBeLessThan(1e-11)
      expect(Math.abs(fold.jacobiDet)).toBeLessThan(1e-12)
      // Confirm fold.h is a true local maximum of h(u₂) by central finite steps.
      const eps = 1e-4
      expect(catenoidFromU2(ratio, fold.u2 - eps).h).toBeLessThan(fold.h)
      expect(catenoidFromU2(ratio, fold.u2 + eps).h).toBeLessThan(fold.h)
    }
    expect(solveFold(0.8).h).toBeCloseTo(0.591159, 6)
    expect(solveFold(0.6).h).toBeCloseTo(0.506094, 6)
    expect(solveGoldschmidtCrossover(0.8)).toBeCloseTo(0.469731, 6)
    expect(solveGoldschmidtCrossover(0.6)).toBeCloseTo(0.398735, 6)
  })
})

describe('Euler–Lagrange invariants, area quadrature and variational force', () => {
  it('hits both ring radii, conserves the Beltrami constant, and matches independent quadrature', () => {
    const cases: [number, number][] = [[1, 0.2], [1, 0.4], [1, 0.58], [1, 0.66], [0.8, 0.2], [0.8, 0.5], [0.8, 0.58], [0.6, 0.45]]
    const dh = 1e-6
    for (const [ratio, h] of cases) {
      const sol = solveBranches(h, ratio)
      expect(sol.exists).toBe(true)
      for (const branch of [sol.stable!, sol.unstable!]) {
        expect(catenoidRadius(branch, -h)).toBeCloseTo(1, 11)
        expect(catenoidRadius(branch, h)).toBeCloseTo(ratio, 11)
        // Independent midpoint quadrature agrees with the analytical area formula.
        expect(Math.abs(quadratureAreaNorm(branch) - branch.areaNorm)).toBeLessThan(3e-6)
        // Beltrami first integral r / √(1 + r'²) ≡ c checked via finite differences.
        for (const frac of [-0.7, -0.2, 0.15, 0.65]) {
          const z = frac * h
          const r = catenoidRadius(branch, z)
          const rp = (catenoidRadius(branch, z + dh) - catenoidRadius(branch, z - dh)) / (2 * dh)
          expect(r / Math.sqrt(1 + rp * rp)).toBeCloseTo(branch.c, 7)
          // Mean curvature H = 0 identically and Gaussian curvature K < 0 everywhere.
          const curv = catenoidCurvatures(branch, z)
          expect(Math.abs(curv.mean)).toBeLessThan(1e-13)
          expect(curv.gaussian).toBeLessThan(0)
        }
      }
      expect(sol.stable!.c).toBeGreaterThan(sol.unstable!.c)
      expect(sol.unstable!.areaNorm).toBeGreaterThan(sol.stable!.areaNorm)
    }
  })

  it('obeys the exact variational force law da/dh = 2c on both branches', () => {
    const dh = 1e-5
    for (const ratio of [1, 0.8]) {
      for (const h of [0.3, 0.5, 0.56]) {
        const prev = solveBranches(h - dh, ratio)
        const mid = solveBranches(h, ratio)
        const next = solveBranches(h + dh, ratio)
        const dStable = (next.stable!.areaNorm - prev.stable!.areaNorm) / (2 * dh)
        const dUnstable = (next.unstable!.areaNorm - prev.unstable!.areaNorm) / (2 * dh)
        expect(dStable).toBeCloseTo(2 * mid.stable!.c, 7)
        expect(dUnstable).toBeCloseTo(2 * mid.unstable!.c, 7)
      }
    }
  })

  it('reproduces the limiting flat annulus (h → 0 stable) and Goldschmidt discs (h → 0 unstable)', () => {
    const tiny = 1e-3
    const sym = solveBranches(tiny, 1)
    expect(sym.stable!.c).toBeCloseTo(1, 4)
    expect(sym.stable!.areaNorm).toBeCloseTo(2 * tiny, 5)
    expect(sym.unstable!.areaNorm).toBeCloseTo(1, 3)

    const asym = solveBranches(tiny, 0.6)
    // Lower ring R₁ = 1, upper ring R₂ = 0.6 → flat annulus area π(1 − 0.6²) / (2π) = 0.32.
    expect(asym.stable!.areaNorm).toBeCloseTo(0.5 * (1 - 0.36), 3)
    // Unstable branch approaches two discs: (1 + 0.6²) / 2 = 0.68.
    expect(asym.unstable!.areaNorm).toBeCloseTo(goldschmidtAreaNorm(0.6), 3)
  })
})

describe('second variation (Jacobi operator) and direct area-perturbation stability', () => {
  it('gives λ₀ > 0 on the outer stable branch, λ₀ ≈ 0 at the fold, and λ₀ < 0 on the inner unstable branch', () => {
    for (const [ratio, h] of [[1, 0.4], [1, 0.58], [1, 0.65], [0.8, 0.5], [0.6, 0.45]] as [number, number][]) {
      const sol = solveBranches(h, ratio)
      expect(sol.stable!.jacobiDet).toBeGreaterThan(0)
      expect(sol.unstable!.jacobiDet).toBeLessThan(0)
      expect(lowestJacobiEigenvalue(sol.stable!)).toBeGreaterThan(0)
      expect(lowestJacobiEigenvalue(sol.unstable!)).toBeLessThan(0)
      if (sol.stable!.u2 > 0) expect(sol.stable!.tangentHitR).toBeGreaterThan(0)
      expect(sol.unstable!.tangentHitR).toBeLessThan(0)
    }
    expect(Math.abs(lowestJacobiEigenvalue(SYMMETRIC_FOLD))).toBeLessThan(1e-4)
  })

  it('strictly increases area under small bumps on the outer catenoid and decreases area on the inner saddle', () => {
    const sol = solveBranches(0.58, 1)
    const perturbedArea = (branch: CatenoidBranch, eps: number, n = 1000) => {
      const h = branch.h
      const dz = (2 * h) / n
      let sum = 0
      for (let i = 0; i < n; i++) {
        const z = -h + (i + 0.5) * dz
        const u = (z - branch.zm) / branch.c
        const bump = Math.cos((Math.PI * z) / (2 * h))
        const dbump = -(Math.PI / (2 * h)) * Math.sin((Math.PI * z) / (2 * h))
        const r = branch.c * Math.cosh(u) + eps * bump
        const rp = Math.sinh(u) + eps * dbump
        sum += r * Math.sqrt(1 + rp * rp) * dz
      }
      return sum
    }
    const baseStable = perturbedArea(sol.stable!, 0)
    expect(perturbedArea(sol.stable!, 0.01)).toBeGreaterThan(baseStable)
    expect(perturbedArea(sol.stable!, -0.01)).toBeGreaterThan(baseStable)
    const baseUnstable = perturbedArea(sol.unstable!, 0)
    expect(perturbedArea(sol.unstable!, 0.01)).toBeLessThan(baseUnstable)
    expect(perturbedArea(sol.unstable!, -0.01)).toBeLessThan(baseUnstable)
  })
})

describe('worked essay numbers, collapse timeline and caching', () => {
  it('matches every worked number quoted in the companion essay and Lab readouts', () => {
    const stableCase = solveBranches(0.4, 1)
    expect(stableCase.regime).toBe('stable')
    expect(stableCase.stable!.c).toBeCloseTo(0.91074, 5)
    expect(stableCase.stable!.areaNorm).toBeCloseTo(0.77728, 5)
    expect(stableCase.unstable!.c).toBeCloseTo(0.15796, 5)
    expect(stableCase.unstable!.areaNorm).toBeCloseTo(1.05063, 5)
    expect(stableCase.barrierNorm).toBeCloseTo(0.27335, 5)

    const worked = solveBranches(0.58, 1)
    expect(worked.regime).toBe('metastable')
    expect(worked.stable!.c).toBeCloseTo(0.77153, 5)
    expect(worked.stable!.areaNorm).toBeCloseTo(1.08368, 5)
    expect(worked.unstable!.c).toBeCloseTo(0.32282, 5)
    expect(worked.unstable!.areaNorm).toBeCloseTo(1.13370, 5)
    expect(worked.barrierNorm).toBeCloseTo(0.05001, 5)
    expect(worked.stable!.tangentHitR).toBeCloseTo(0.52174, 5)

    const brink = solveBranches(0.66, 1)
    expect(brink.regime).toBe('metastable')
    expect(brink.stable!.c).toBeCloseTo(0.59413, 5)
    expect(brink.unstable!.c).toBeCloseTo(0.51040, 5)
    expect(brink.stable!.areaNorm).toBeCloseTo(1.19649, 5)
    expect(brink.barrierNorm).toBeCloseTo(0.00031, 5)
    expect(brink.stable!.tangentHitR).toBeCloseTo(0.10645, 5)

    const asym = solveBranches(0.58, 0.8)
    expect(asym.exists).toBe(true)
    expect(asym.regime).toBe('metastable')
    expect(asym.stable!.c).toBeCloseTo(0.56749, 5)
    expect(asym.stable!.zm).toBeCloseTo(0.08239, 5)
    expect(asym.stable!.areaNorm).toBeCloseTo(0.96638, 5)
    expect(asym.barrierNorm).toBeCloseTo(0.002335, 5)

    const snapped = solveBranches(0.75, 1)
    expect(snapped.exists).toBe(false)
    expect(snapped.regime).toBe('snapped')
    expect(snapped.goldschmidtAreaNorm).toBe(1)
  })

  it('animates equilibrium → saddle barrier → pinch-off → Goldschmidt discs and caches identical requests', () => {
    const eq = filmFrameState(0.58, 1, STOP_EQUILIBRIUM)
    expect(filmFrameState(0.58, 1, STOP_EQUILIBRIUM)).toBe(eq)
    expect(eq.stage).toBe('equilibrium')
    expect(eq.connected).toBe(true)
    expect(eq.activeAreaNorm).toBeCloseTo(1.08368, 5)
    expect(eq.activeWaistRadius).toBeCloseTo(0.77153, 5)

    const saddle = filmFrameState(0.58, 1, STOP_SADDLE)
    expect(saddle.stage).toBe('saddle')
    expect(saddle.connected).toBe(true)
    expect(saddle.activeAreaNorm).toBeCloseTo(1.13370, 5)
    expect(saddle.activeWaistRadius).toBeCloseTo(0.32282, 5)
    expect(saddle.activeAreaNorm).toBeGreaterThan(eq.activeAreaNorm)

    const pinch = filmFrameState(0.58, 1, STOP_PINCH)
    expect(pinch.stage).toBe('pinched')
    expect(pinch.connected).toBe(false)
    expect(pinch.activeWaistRadius).toBe(0)
    expect(pinch.activeAreaNorm).toBeLessThan(saddle.activeAreaNorm)
    expect(pinch.activeAreaNorm).toBeGreaterThan(1)

    const discs = filmFrameState(0.58, 1, STOP_DISCS)
    expect(discs.stage).toBe('discs')
    expect(discs.connected).toBe(false)
    expect(discs.activeAreaNorm).toBeCloseTo(1, 12)
    expect(numericProfileAreaNorm(discs.bottomHalf) + numericProfileAreaNorm(discs.topHalf)).toBeCloseTo(1, 12)

    const snapped = filmFrameState(0.75, 1, STOP_EQUILIBRIUM)
    expect(snapped.stage).toBe('discs')
    expect(snapped.connected).toBe(false)
    expect(snapped.activeAreaNorm).toBe(1)

    const curves = branchCurves(1)
    expect(curves.stable[curves.stable.length - 1].h).toBeCloseTo(SYMMETRIC_HC, 10)
    expect(curves.unstable[0].h).toBeCloseTo(SYMMETRIC_HC, 10)
    expect(curves.stable[curves.stable.length - 1].areaNorm).toBeCloseTo(curves.unstable[0].areaNorm, 10)
  })
})
