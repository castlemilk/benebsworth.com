import { describe, expect, it } from 'vitest'
import {
  SEED_INFECTED, exactPeakInfection, finalSizeSweep, firstIntegral, herdImmunityThreshold,
  integrateSirRk4, levelCurveOnSimplex, simplexFlowFamily, sirDerivatives, sirFrameState,
  sirTrajectory, solveFinalSize, stateAtTime,
} from './sir-epidemic-manifold'

describe('Kermack-McKendrick SIR conservation laws and exact invariants', () => {
  it('conserves S + I + R = 1 and the first integral V(S, I) = I + S − (1/R₀) ln S along RK4 trajectories', () => {
    for (const [r0, v0] of [[1.2, 0], [2.0, 0], [3.0, 0], [6.0, 0], [3.0, 0.4], [3.0, 0.67], [3.0, 0.85]]) {
      const traj = sirTrajectory(r0, v0)
      const vInit = firstIntegral(traj.s0, traj.i0, r0)
      let maxSumErr = 0
      let maxInvErr = 0
      for (const sample of traj.samples) {
        maxSumErr = Math.max(maxSumErr, Math.abs(sample.s + sample.i + sample.r - 1))
        if (sample.s > 1e-12) {
          maxInvErr = Math.max(maxInvErr, Math.abs(firstIntegral(sample.s, sample.i, r0) - vInit))
        }
        expect(sample.s).toBeGreaterThanOrEqual(-1e-12)
        expect(sample.i).toBeGreaterThanOrEqual(-1e-12)
        expect(sample.r).toBeGreaterThanOrEqual(-1e-12)
      }
      expect(maxSumErr).toBeLessThan(1e-12)
      expect(maxInvErr).toBeLessThan(1e-8)
    }
  })

  it('matches finite-difference time derivatives against the SIR ODE right-hand side', () => {
    const traj = sirTrajectory(3.0, 0)
    const h = 1e-4
    for (const tau of [0.5, 2.0, traj.peakTime, 6.0, 9.0]) {
      const [s, i] = stateAtTime(traj, tau)
      const [sPlus, iPlus, rPlus] = stateAtTime(traj, tau + h)
      const [sMinus, iMinus, rMinus] = stateAtTime(traj, tau - h)
      const [ds, di, dr] = sirDerivatives(s, i, 3.0)
      expect((sPlus - sMinus) / (2 * h)).toBeCloseTo(ds, 6)
      expect((iPlus - iMinus) / (2 * h)).toBeCloseTo(di, 6)
      expect((rPlus - rMinus) / (2 * h)).toBeCloseTo(dr, 6)
      expect(ds + di + dr).toBeCloseTo(0, 14)
    }
  })

  it('satisfies the exact transcendental final-size equation and agrees with RK4 to better than 1e-6', () => {
    for (const [r0, v0] of [[1.2, 0], [1.5, 0], [2.0, 0], [3.0, 0], [4.5, 0], [6.0, 0], [3.0, 0.25], [3.0, 0.40], [3.0, 0.67], [3.0, 0.85]]) {
      const s0 = 1 - v0 - SEED_INFECTED
      const finalR = solveFinalSize(r0, v0)
      const residual = Math.abs(finalR - (1 - s0 * Math.exp(-r0 * (finalR - v0))))
      expect(residual).toBeLessThan(1e-13)

      const rk4 = integrateSirRk4(r0, v0)
      expect(Math.abs(rk4.rk4FinalR - finalR)).toBeLessThan(1e-6)
    }
  })

  it('reaches the exact analytical peak I_max precisely at S = 1 / R₀ (R_eff = 1)', () => {
    for (const [r0, v0] of [[1.2, 0], [2.0, 0], [3.0, 0], [6.0, 0], [3.0, 0.4]]) {
      const traj = sirTrajectory(r0, v0)
      expect(traj.supercritical).toBe(true)
      const [sPeak, iPeak] = stateAtTime(traj, traj.peakTime)
      expect(sPeak).toBeCloseTo(1 / r0, 8)
      expect(r0 * sPeak).toBeCloseTo(1, 8)
      expect(iPeak).toBeCloseTo(traj.peakI, 7)
      // At the peak, dI/dτ = (R₀ S − 1) I = 0.
      const [, diPeak] = sirDerivatives(sPeak, iPeak, r0)
      expect(Math.abs(diPeak)).toBeLessThan(1e-8)
    }
  })
})

describe('worked numbers and epidemiological limiting cases', () => {
  it('reproduces the default worked numbers for R₀ = 3.0, S₀ = 0.999, I₀ = 0.001', () => {
    const traj = sirTrajectory(3.0, 0)
    expect(traj.s0).toBeCloseTo(0.999, 12)
    expect(traj.herdImmunity).toBeCloseTo(2 / 3, 12)
    expect((traj.herdImmunity * 100).toFixed(1)).toBe('66.7')
    expect((traj.sStar * 100).toFixed(1)).toBe('33.3')
    expect((traj.peakI * 100).toFixed(1)).toBe('30.1')
    expect((traj.finalR * 100).toFixed(2)).toBe('94.06')
    expect((traj.overshoot * 100).toFixed(1)).toBe('27.4')
  })

  it('reproduces the high-R₀ = 6.0 and near-threshold R₀ = 1.2 worked cases', () => {
    const high = sirTrajectory(6.0, 0)
    expect((high.herdImmunity * 100).toFixed(1)).toBe('83.3')
    expect((high.peakI * 100).toFixed(1)).toBe('53.5')
    expect((high.finalR * 100).toFixed(2)).toBe('99.75')
    expect((high.overshoot * 100).toFixed(1)).toBe('16.4')

    const low = sirTrajectory(1.2, 0)
    expect((low.herdImmunity * 100).toFixed(1)).toBe('16.7')
    expect((low.peakI * 100).toFixed(1)).toBe('1.6')
    expect((low.finalR * 100).toFixed(2)).toBe('31.75')
    expect((low.overshoot * 100).toFixed(1)).toBe('15.1')

    const mid = sirTrajectory(2.0, 0)
    expect((mid.herdImmunity * 100).toFixed(1)).toBe('50.0')
    expect((mid.peakI * 100).toFixed(1)).toBe('15.4')
    expect((mid.finalR * 100).toFixed(2)).toBe('79.72')
    expect((mid.overshoot * 100).toFixed(1)).toBe('29.7')
  })

  it('shows partial vaccination lowers overshoot and 67% vaccination prevents outbreak growth at R₀ = 3', () => {
    const partial = sirTrajectory(3.0, 0.40)
    expect(partial.supercritical).toBe(true)
    expect((partial.peakI * 100).toFixed(1)).toBe('7.1')
    expect((partial.finalR * 100).toFixed(2)).toBe('84.00')
    expect((partial.attackRate * 100).toFixed(1)).toBe('44.0')
    expect((partial.overshoot * 100).toFixed(1)).toBe('17.3')

    const immune = sirTrajectory(3.0, 0.67)
    expect(immune.s0).toBeCloseTo(0.329, 12)
    expect(immune.rEff0).toBeLessThan(1)
    expect(immune.supercritical).toBe(false)
    expect(immune.peakI).toBe(SEED_INFECTED)
    expect(immune.overshoot).toBe(0)
    expect(immune.prePeakCurve).toHaveLength(0)
    // dI/dτ is strictly negative from t = 0 onward.
    for (const sample of immune.samples) {
      if (sample.i > 0) expect(sirDerivatives(sample.s, sample.i, 3.0)[1]).toBeLessThan(0)
    }
  })

  it('satisfies Kermack-McKendrick small-epidemic theorem R_∞ ≈ 2h as R₀ → 1⁺ and zero overshoot as R₀ → ∞', () => {
    const eps = 0.01
    const r0 = 1 + eps
    const h = herdImmunityThreshold(r0)
    const rInf = solveFinalSize(r0, 0, 1e-8)
    expect(rInf / h).toBeCloseTo(2, 1)
    expect(Math.abs(rInf / h - 2)).toBeLessThan(0.02)

    // Large R₀: both h and R_∞ approach 1, so overshoot vanishes.
    const huge = solveFinalSize(20, 0)
    expect(huge).toBeGreaterThan(0.999999)
    expect(huge - herdImmunityThreshold(20)).toBeLessThan(0.06)

    // Peak overshoot for v₀ = 0 occurs near R₀ ≈ 2.15 at nearly 30 percentage points.
    const sweep = finalSizeSweep(0, SEED_INFECTED, 250)
    const best = sweep.reduce((a, b) => (b.overshoot > a.overshoot ? b : a))
    expect(best.r0).toBeGreaterThan(2.05)
    expect(best.r0).toBeLessThan(2.25)
    expect(best.overshoot).toBeGreaterThan(0.295)
    expect(best.overshoot).toBeLessThan(0.302)
  })

  it('handles edge cases of exactPeakInfection and solveFinalSize cleanly', () => {
    expect(exactPeakInfection(3, 0.2, 0.001)).toBe(0.001)
    expect(herdImmunityThreshold(0.8)).toBe(0)
    expect(solveFinalSize(3, 0.7, 0)).toBeCloseTo(0.7, 12)
    expect(solveFinalSize(3, 0, 0)).toBeCloseTo(0.9404798, 6)
  })
})

describe('simplex flow family and cached frame state', () => {
  it('keeps every integral curve of the flow family on Δ₂ and on a constant level set of V(S, I)', () => {
    for (const r0 of [1.2, 3.0, 6.0]) {
      const curves = simplexFlowFamily(r0)
      expect(curves.length).toBeGreaterThanOrEqual(7)
      for (const curve of curves) {
        expect(curve.length).toBeGreaterThanOrEqual(10)
        const cRef = firstIntegral(curve[1][0], curve[1][1], r0)
        for (const [s, i, r] of curve) {
          expect(s).toBeGreaterThanOrEqual(0)
          expect(i).toBeGreaterThanOrEqual(0)
          expect(r).toBeGreaterThanOrEqual(0)
          expect(s + i + r).toBeCloseTo(1, 12)
          if (s > 1e-10) expect(firstIntegral(s, i, r0)).toBeCloseTo(cRef, 8)
        }
      }
      expect(levelCurveOnSimplex(r0, -5)).toHaveLength(0)
    }
  })

  it('caches frame state and anchors fraction = 0.5 to the exact peak S = 1 / R₀', () => {
    const a = sirFrameState({ r0: 3.0, v0: 0 }, 0.5)
    const b = sirFrameState({ r0: 3.0, v0: 0 }, 0.5)
    expect(a).toBe(b)
    expect(a.s).toBeCloseTo(1 / 3, 7)
    expect(a.i).toBeCloseTo(a.trajectory.peakI, 7)
    expect(a.rEff).toBeCloseTo(1, 7)
    expect(a.s + a.i + a.r).toBeCloseTo(1, 12)

    const start = sirFrameState({ r0: 3.0, v0: 0 }, 0)
    expect(start.time).toBe(0)
    expect(start.s).toBeCloseTo(0.999, 12)
    expect(start.i).toBeCloseTo(0.001, 12)

    const end = sirFrameState({ r0: 3.0, v0: 0 }, 1)
    expect(end.r).toBeGreaterThan(0.938)
    expect(end.i).toBeLessThan(0.002)
  })
})
