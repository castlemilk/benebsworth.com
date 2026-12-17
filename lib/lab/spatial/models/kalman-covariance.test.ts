import { describe, expect, it } from 'vitest'
import {
  BLACKOUT_END, BLACKOUT_START, DT, INITIAL_COV, PREDICT_SPLIT, STEPS,
  blackoutCovariance, cholesky2, covEigen, dareSweep, diagonalFilterVariance, ellipsePoint,
  finiteDiffVelocityStd, frameState, iterateRiccati, kalmanUpdate, mahalanobisSq,
  partialInformationUpdate, predictCovariance, predictState, processNoise, simulateRun, solveDare,
  type Sym2,
} from './kalman-covariance'

const invert2 = ([a, b, c]: Sym2): Sym2 => {
  const det = a * c - b * b
  return [c / det, -b / det, a / det]
}

const matDiff = (x: Sym2, y: Sym2) => Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]))

describe('discrete-time constant-velocity kinematics and covariance algebra', () => {
  it('satisfies exact white-noise acceleration Cholesky and area-preserving shear under F', () => {
    for (const q of [0.01, 0.2, 2.0]) {
      for (const dt of [0.5, 1, 2.5]) {
        const qMat = processNoise(q, dt)
        expect(qMat[0]).toBeCloseTo(q * dt ** 3 / 3, 12)
        expect(qMat[1]).toBeCloseTo(q * dt ** 2 / 2, 12)
        expect(qMat[2]).toBeCloseTo(q * dt, 12)
        const detQ = qMat[0] * qMat[2] - qMat[1] * qMat[1]
        expect(detQ).toBeCloseTo(q * q * dt ** 4 / 12, 12)

        // Pure kinematic shear (q = 0) preserves determinant (area of 2σ ellipse) because det(F) = 1.
        const p0: Sym2 = [1.4, 0.35, 0.8]
        const sheared = predictCovariance(p0, 0, dt)
        expect(covEigen(sheared).det).toBeCloseTo(covEigen(p0).det, 12)
        expect(covEigen(sheared).area2Sigma).toBeCloseTo(covEigen(p0).area2Sigma, 12)
        // Shear increases position-velocity covariance whenever P_vv > 0.
        expect(sheared[1]).toBeGreaterThan(p0[1])
      }
    }
  })

  it('satisfies exact multi-step continuous-time aggregation during a blackout: Σ F^j Q(Δt) (F^j)^T = Q(m Δt)', () => {
    const p0: Sym2 = [0.42, 0.21, 0.30]
    for (const q of [0.05, 0.2, 1.5]) {
      let iterated: Sym2 = [...p0]
      for (let m = 1; m <= 8; m++) {
        iterated = predictCovariance(iterated, q, DT)
        const analytic = blackoutCovariance(p0, q, m, DT)
        expect(matDiff(iterated, analytic)).toBeLessThan(1e-12)
      }
    }
  })

  it('matches information-filter form P_post⁻¹ = P_pred⁻¹ + H^T R⁻¹ H and optimal gain identities', () => {
    const cases: [Sym2, number, number][] = [
      [[2.0, 0.5, 1.1], 0.64, 1.3],
      [[0.9, 0.7, 0.8], 6.25, -2.1],
      [[5.2, 2.4, 1.5], 0.01, 0.4],
    ]
    for (const [pPred, r, z] of cases) {
      const upd = kalmanUpdate([0.2, -0.3], pPred, z, r)
      const infoPred = invert2(pPred)
      const infoPost = invert2(upd.cov)
      // Precision adds 1/R exclusively in the (1, 1) entry; (1, 2) and (2, 2) precision entries are invariant.
      expect(infoPost[0] - infoPred[0]).toBeCloseTo(1 / r, 10)
      expect(infoPost[1]).toBeCloseTo(infoPred[1], 10)
      expect(infoPost[2]).toBeCloseTo(infoPred[2], 10)
      // Exact gain-covariance identities: P^+_{11} = R K_p and P^+_{12} = R K_v.
      expect(upd.cov[0]).toBeCloseTo(r * upd.gain[0], 12)
      expect(upd.cov[1]).toBeCloseTo(r * upd.gain[1], 12)
      // Joseph form matches simplified (I − KH) P⁻ to machine precision.
      expect(upd.cov[0]).toBeCloseTo((1 - upd.gain[0]) * pPred[0], 12)
      expect(upd.cov[1]).toBeCloseTo((1 - upd.gain[0]) * pPred[1], 12)
      expect(upd.cov[2]).toBeCloseTo(pPred[2] - upd.gain[1] * pPred[1], 12)
      // Partial information interpolation is exact for all w ∈ [0, 1].
      for (const w of [0, 0.25, 0.5, 0.8, 1]) {
        const part = partialInformationUpdate([0.2, -0.3], pPred, z, r, w)
        const infoPart = invert2(part.cov)
        expect(infoPart[0] - infoPred[0]).toBeCloseTo(w / r, 10)
        expect(infoPart[1]).toBeCloseTo(infoPred[1], 10)
        expect(infoPart[2]).toBeCloseTo(infoPred[2], 10)
        if (w === 1) expect(matDiff(part.cov, upd.cov)).toBeLessThan(1e-12)
      }
    }
  })

  it('minimises posterior variance trace(P) wrt arbitrary gain K = [kp, kv] (numerical finite-difference check)', () => {
    const pPred: Sym2 = [1.8, 0.65, 0.9]
    const r = 0.64
    const opt = kalmanUpdate([0, 0], pPred, 1, r)
    const josephTrace = (kp: number, kv: number) => {
      const m = 1 - kp
      const c11 = m * m * pPred[0] + kp * kp * r
      const c22 = kv * kv * pPred[0] - 2 * kv * pPred[1] + pPred[2] + kv * kv * r
      return c11 + c22
    }
    const base = josephTrace(opt.gain[0], opt.gain[1])
    const eps = 1e-5
    const dKp = (josephTrace(opt.gain[0] + eps, opt.gain[1]) - josephTrace(opt.gain[0] - eps, opt.gain[1])) / (2 * eps)
    const dKv = (josephTrace(opt.gain[0], opt.gain[1] + eps) - josephTrace(opt.gain[0], opt.gain[1] - eps)) / (2 * eps)
    expect(Math.abs(dKp)).toBeLessThan(1e-9)
    expect(Math.abs(dKv)).toBeLessThan(1e-9)
    // Perturbing either gain strictly increases total MSE trace(P).
    expect(josephTrace(opt.gain[0] + 0.05, opt.gain[1])).toBeGreaterThan(base + 1e-4)
    expect(josephTrace(opt.gain[0], opt.gain[1] - 0.05)).toBeGreaterThan(base + 1e-4)
  })
})

describe('exact closed-form DARE solution and limiting regimes', () => {
  it('matches 4,000-step Riccati iteration and satisfies the matrix DARE residual to 1e-12 across 5 decades of ρ', () => {
    const pairs: [number, number][] = [
      [0.01, 2.5], [0.01, 0.8], [0.2, 2.5], [0.2, 0.8], [0.2, 0.1], [2.0, 0.8], [2.0, 0.1],
    ]
    for (const [q, sigmaZ] of pairs) {
      const dare = solveDare(q, sigmaZ, DT)
      const iter = iterateRiccati(q, sigmaZ, 4000, DT)
      expect(matDiff(dare.pPred, iter.pPred)).toBeLessThan(1e-12)
      expect(matDiff(dare.pPost, iter.pPost)).toBeLessThan(1e-12)
      expect(dare.kp).toBeCloseTo(iter.kp, 12)
      expect(dare.kv).toBeCloseTo(iter.kv, 12)

      // Direct DARE fixed-point check: predict(update(P^-_∞)) === P^-_∞.
      const r = sigmaZ * sigmaZ
      const post = kalmanUpdate([0, 0], dare.pPred, 0, r).cov
      const nextPred = predictCovariance(post, q, DT)
      expect(matDiff(nextPred, dare.pPred)).toBeLessThan(1e-12)
      // Fundamental identity: σ_{p,∞} = σ_z √K_{p,∞} < σ_z strictly.
      expect(dare.sigmaP).toBeCloseTo(sigmaZ * Math.sqrt(dare.kp), 12)
      expect(dare.sigmaP).toBeLessThan(sigmaZ)
    }
  })

  it('reproduces exact asymptotic limits for ρ → 0 (physics-dominated) and ρ → ∞ (sensor-dominated)', () => {
    // Small ρ: K_p → 0, σ_p / σ_z → 0 as ρ^(1/8) (specifically u → 2 + √ρ/2 ⇒ s − 1 ~ (ρ/4)^(1/4) ⇒ K_p ~ 2(ρ/4)^(1/4) = √2 · ρ^(1/4)).
    const tiny = solveDare(1e-8, 1.0, DT)
    expect(tiny.kp).toBeCloseTo(Math.SQRT2 * (1e-8) ** 0.25, 3)
    expect(tiny.sigmaP).toBeLessThan(0.15)

    // Large ρ: K_p → 1, σ_{p,∞} → σ_z from below.
    const huge = solveDare(1e6, 1.0, DT)
    expect(huge.kp).toBeGreaterThan(0.999)
    expect(huge.sigmaP).toBeCloseTo(1.0, 3)

    // Scaling invariance: K_p depends only on ρ = q Δt³ / R, not on q and R separately.
    expect(solveDare(0.2, 0.8).kp).toBeCloseTo(solveDare(0.8, 1.6).kp, 12)
    expect(solveDare(0.2, 0.8).sigmaP * 2).toBeCloseTo(solveDare(0.8, 1.6).sigmaP, 12)
  })

  it('verifies Cholesky 2σ ellipse points lie exactly on (x − μ)^T P⁻¹ (x − μ) = 4 and hit ±2σ bounding box', () => {
    const cov: Sym2 = [1.45, 0.62, 0.84]
    const mean: [number, number] = [1.2, -0.5]
    const [l11, l21, l22] = cholesky2(cov)
    expect(l11 * l11).toBeCloseTo(cov[0], 12)
    expect(l11 * l21).toBeCloseTo(cov[1], 12)
    expect(l21 * l21 + l22 * l22).toBeCloseTo(cov[2], 12)

    let maxP = -Infinity
    let minP = Infinity
    let maxV = -Infinity
    let minV = Infinity
    for (let i = 0; i < 360; i++) {
      const pt = ellipsePoint(mean, cov, 2 * Math.PI * i / 360, 2)
      expect(mahalanobisSq(pt, mean, cov)).toBeCloseTo(4, 10)
      maxP = Math.max(maxP, pt[0])
      minP = Math.min(minP, pt[0])
      maxV = Math.max(maxV, pt[1])
      minV = Math.min(minV, pt[1])
    }
    const sum = covEigen(cov)
    expect(maxP - mean[0]).toBeCloseTo(2 * sum.sigmaP, 3)
    expect(mean[0] - minP).toBeCloseTo(2 * sum.sigmaP, 3)
    expect(maxV - mean[1]).toBeCloseTo(2 * sum.sigmaV, 3)
    expect(mean[1] - minV).toBeCloseTo(2 * sum.sigmaV, 3)
  })
})

describe('worked essay numbers, blackout recovery and naive-filter comparisons', () => {
  it('matches every worked number quoted for default, noisy, sharp and low-q cases', () => {
    const def = simulateRun({ sigmaZ: 0.8, processQ: 0.2, dropout: 0 })
    expect(def.dare.rho).toBeCloseTo(0.3125, 10)
    expect(def.dare.kp).toBeCloseTo(0.6526, 4)
    expect(def.dare.kv).toBeCloseTo(0.3295, 4)
    expect(def.dare.sigmaP).toBeCloseTo(0.6463, 4)
    expect(def.dare.sigmaV).toBeCloseTo(0.5442, 4)
    expect(def.dare.sigmaPPred).toBeCloseTo(1.0964, 4)
    expect(def.dare.correlationPost).toBeCloseTo(0.600, 3)
    expect(def.dare.correlationPred).toBeCloseTo(0.786, 3)
    // Convergence of step 24 to exact DARE fixed point.
    const s24 = def.steps[STEPS]
    expect(Math.abs(s24.gain[0] - def.dare.kp)).toBeLessThan(1e-6)
    expect(Math.abs(s24.gain[1] - def.dare.kv)).toBeLessThan(1e-6)
    expect(matDiff(s24.covPost, def.dare.pPost)).toBeLessThan(1e-6)
    // Seeded run statistics vs raw sensor and naive velocity differencing.
    expect(def.rmsRawError).toBeCloseTo(0.753, 3)
    expect(def.rmsPosError).toBeCloseTo(0.586, 3)
    expect(def.inside2SigmaCount).toBe(24)
    expect(def.finiteDiffVelStd).toBeCloseTo(1.1605, 4)
    expect(finiteDiffVelocityStd(0.2, 0.8)).toBeGreaterThan(2 * def.dare.sigmaV)

    // Noisy sensor (σ_z = 2.5 m, q = 0.2): K_p drops 0.653 → 0.450, σ_p widens 0.646 → 1.677 m.
    const noisy = simulateRun({ sigmaZ: 2.5, processQ: 0.2, dropout: 0 })
    expect(noisy.dare.rho).toBeCloseTo(0.032, 6)
    expect(noisy.dare.kp).toBeCloseTo(0.4502, 4)
    expect(noisy.dare.kv).toBeCloseTo(0.1326, 4)
    expect(noisy.dare.sigmaP).toBeCloseTo(1.6774, 4)
    expect(noisy.dare.sigmaV).toBeCloseTo(0.7608, 4)
    expect(noisy.rmsRawError).toBeCloseTo(2.354, 3)
    expect(noisy.rmsPosError).toBeCloseTo(1.233, 3)

    // Sharp sensor (σ_z = 0.1 m, q = 0.2).
    const sharp = simulateRun({ sigmaZ: 0.1, processQ: 0.2, dropout: 0 })
    expect(sharp.dare.rho).toBeCloseTo(20.0, 6)
    expect(sharp.dare.kp).toBeCloseTo(0.9481, 4)
    expect(sharp.dare.kv).toBeCloseTo(1.0190, 4)
    expect(sharp.dare.sigmaP).toBeCloseTo(0.0974, 4)
    expect(sharp.dare.sigmaV).toBeCloseTo(0.2934, 4)

    // Smooth physics (q = 0.01, σ_z = 0.8).
    const smooth = solveDare(0.01, 0.8)
    expect(smooth.kp).toBeCloseTo(0.3935, 4)
    expect(smooth.sigmaP).toBeCloseTo(0.5018, 4)
    expect(smooth.sigmaV).toBeCloseTo(0.1882, 4)
  })

  it('shows cubic blackout variance ballooning over k = 11..15 and dramatic single-step pinch at k = 16', () => {
    const out = simulateRun({ sigmaZ: 0.8, processQ: 0.2, dropout: 1 })
    for (let k = BLACKOUT_START; k <= BLACKOUT_END; k++) {
      expect(out.steps[k].observed).toBe(false)
      expect(out.steps[k].gain).toEqual([0, 0])
      expect(matDiff(out.steps[k].covPost, out.steps[k].covPred)).toBe(0)
    }
    // Analytic 5-step blackout formula matches exact step-15 covariance.
    const analytic15 = blackoutCovariance(out.steps[10].covPost, 0.2, 5, DT)
    expect(matDiff(out.steps[15].covPost, analytic15)).toBeLessThan(1e-12)
    expect(out.steps[15].sigmaP).toBeCloseTo(4.2736, 4)
    expect(out.steps[15].sigmaV).toBeCloseTo(1.1385, 4)
    expect(out.steps[15].correlationPost).toBeCloseTo(0.862, 3)
    expect(out.steps[15].errorP).toBeCloseTo(-6.86, 2)

    // Recovery step k = 16: prior σ_p = 5.292 m collapses to 0.791 m via gain spike K_p = 0.978.
    const s16 = out.steps[16]
    expect(s16.observed).toBe(true)
    expect(s16.sigmaPPred).toBeCloseTo(5.2924, 4)
    expect(s16.gain[0]).toBeCloseTo(0.9777, 4)
    expect(s16.gain[1]).toBeCloseTo(0.1950, 4)
    expect(s16.sigmaP).toBeCloseTo(0.7910, 4)
    expect(s16.sigmaV).toBeCloseTo(0.6374, 4)
    expect(Math.abs(s16.errorP)).toBeLessThan(0.1)

    // Reconverged to DARE by step 24.
    expect(out.steps[24].sigmaP).toBeCloseTo(out.dare.sigmaP, 4)
    expect(out.steps[24].gain[0]).toBeCloseTo(out.dare.kp, 4)
  })

  it('proves that discarding off-diagonal shear covariance causes velocity variance to diverge linearly', () => {
    const diag24 = diagonalFilterVariance(0.2, 0.8, 24, DT, INITIAL_COV)
    expect(diag24.kv).toBe(0)
    expect(diag24.sigmaV).toBeCloseTo(Math.sqrt(INITIAL_COV[2] + 24 * 0.2), 12)
    expect(diag24.sigmaV).toBeCloseTo(2.4083, 4)
    const diag100 = diagonalFilterVariance(0.2, 0.8, 100, DT, INITIAL_COV)
    expect(diag100.sigmaV).toBeGreaterThan(4.5)
    expect(diag100.sigmaP).toBeGreaterThan(0.78)
  })

  it('caches frame states, interpolates predict/update continuously and sweeps DARE smoothly', () => {
    const c = { sigmaZ: 0.8, processQ: 0.2, dropout: 0 }
    const f1 = frameState(c, 1)
    expect(frameState(c, 1)).toBe(f1)
    expect(f1.active.k).toBe(24)
    expect(f1.active.stage).toBe('update')
    expect(f1.active.sigmaP).toBeCloseTo(f1.run.dare.sigmaP, 5)

    // Mid-predict of step 10 matches continuous-time predictState & predictCovariance.
    const midPredictFrac = (9 + 0.5 * PREDICT_SPLIT) / STEPS
    const mp = frameState(c, midPredictFrac)
    const expectedMean = predictState(mp.run.steps[9].meanPost, 0.5)
    expect(mp.active.stage).toBe('predict')
    expect(mp.active.mean[0]).toBeCloseTo(expectedMean[0], 12)
    expect(mp.active.mean[1]).toBeCloseTo(expectedMean[1], 12)
    expect(matDiff(mp.active.cov, predictCovariance(mp.run.steps[9].covPost, 0.2, 0.5))).toBeLessThan(1e-12)

    // Sweep monotonicity: K_p and σ_{p,∞} both rise strictly with log10(q Δt³ / R).
    const sweep = dareSweep(0.8)
    for (let i = 1; i < sweep.length; i++) {
      expect(sweep[i].kp).toBeGreaterThan(sweep[i - 1].kp)
      expect(sweep[i].sigmaP).toBeGreaterThan(sweep[i - 1].sigmaP)
    }
  })
})
