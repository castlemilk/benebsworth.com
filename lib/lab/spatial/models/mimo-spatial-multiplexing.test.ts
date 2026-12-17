import { describe, expect, it } from 'vitest'
import {
  FROBENIUS_SQ_TARGET,
  H0_SCATTER,
  STOP_ALIGN,
  STOP_RECEIVE,
  STOP_STRETCH,
  STOP_TRANSMIT,
  channelMatrix,
  correlationMatrix,
  correlationSqrt,
  dbToLinear,
  det3,
  dot3,
  equalPowerAllocation,
  frobeniusNormSq,
  jacobiSymmetric3,
  matMul3,
  matVec3,
  mimoState,
  modeThresholds,
  sisoCapacity,
  svd3,
  svdStageTransform,
  transpose3,
  waterFilling,
  type Mat3,
} from './mimo-spatial-multiplexing'

function maxDiff(A: Mat3, B: Mat3): number {
  let err = 0
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) err = Math.max(err, Math.abs(A[i][j] - B[i][j]))
  }
  return err
}

function diag3(a: number, b: number, c: number): Mat3 {
  return [[a, 0, 0], [0, b, 0], [0, 0, c]]
}

function addIdentityScaled(M: Mat3, scale: number): Mat3 {
  return [
    [1 + scale * M[0][0], scale * M[0][1], scale * M[0][2]],
    [scale * M[1][0], 1 + scale * M[1][1], scale * M[1][2]],
    [scale * M[2][0], scale * M[2][1], 1 + scale * M[2][2]],
  ]
}

describe('MIMO SVD eigenchannel and water-filling numerical model', () => {
  it('reproduces analytical eigenvalues and matrix square root of exponential correlation R(ρ)', () => {
    for (const rho of [0, 0.1, 0.25, 0.5, 0.75, 0.95, 0.98, 0.99]) {
      const R = correlationMatrix(rho)
      const { values } = jacobiSymmetric3(R)
      const disc = Math.sqrt(rho ** 4 + 8 * rho * rho)
      const exact = [
        (2 + rho * rho + disc) / 2,
        1 - rho * rho,
        (2 + rho * rho - disc) / 2,
      ].sort((a, b) => b - a)

      for (let i = 0; i < 3; i++) expect(values[i]).toBeCloseTo(exact[i], 13)
      expect(det3(R)).toBeCloseTo((1 - rho * rho) ** 2, 13)

      const S = correlationSqrt(rho)
      expect(maxDiff(S, transpose3(S))).toBeLessThan(1e-14)
      expect(maxDiff(matMul3(S, S), R)).toBeLessThan(1e-13)
    }
  })

  it('computes exact 3×3 SVD H = U Σ Vᵀ with orthonormal SO(3) factors and ‖H‖_F² = 9 across ρ ∈ [0, 0.99]', () => {
    expect(det3(H0_SCATTER)).toBeCloseTo(0.557, 12)
    const eye = diag3(1, 1, 1)

    for (const rho of [0, 0.12, 0.25, 0.5, 0.7, 0.9, 0.95, 0.98, 0.99]) {
      const H = channelMatrix(rho)
      const svd = svd3(H)
      const [s1, s2, s3] = svd.sigma

      expect(s1).toBeGreaterThanOrEqual(s2)
      expect(s2).toBeGreaterThanOrEqual(s3)
      expect(s3).toBeGreaterThan(0)

      // Frobenius conservation: ‖H‖_F² = σ₁² + σ₂² + σ₃² = 9.
      expect(frobeniusNormSq(H)).toBeCloseTo(FROBENIUS_SQ_TARGET, 12)
      expect(s1 * s1 + s2 * s2 + s3 * s3).toBeCloseTo(FROBENIUS_SQ_TARGET, 12)

      // Orthonormality and proper orientation det(U) = det(V) = +1.
      expect(maxDiff(matMul3(transpose3(svd.U), svd.U), eye)).toBeLessThan(1e-13)
      expect(maxDiff(matMul3(transpose3(svd.V), svd.V), eye)).toBeLessThan(1e-13)
      expect(det3(svd.U)).toBeCloseTo(1, 13)
      expect(det3(svd.V)).toBeCloseTo(1, 13)

      // Reconstruction H = U Σ Vᵀ and determinant product det(H) = σ₁ σ₂ σ₃.
      const reconstructed = matMul3(matMul3(svd.U, diag3(s1, s2, s3)), transpose3(svd.V))
      expect(maxDiff(H, reconstructed)).toBeLessThan(1e-12)
      expect(det3(H)).toBeCloseTo(s1 * s2 * s3, 12)

      // Direct eigenchannel verification: H v_i = σ_i u_i and Hᵀ u_i = σ_i v_i.
      const Ht = transpose3(H)
      for (let i = 0; i < 3; i++) {
        const hv = matVec3(H, svd.vCols[i])
        const htu = matVec3(Ht, svd.uCols[i])
        for (let k = 0; k < 3; k++) {
          expect(hv[k]).toBeCloseTo(svd.sigma[i] * svd.uCols[i][k], 11)
          expect(htu[k]).toBeCloseTo(svd.sigma[i] * svd.vCols[i][k], 11)
        }
      }
    }
  })

  it('satisfies Telatar log-det matrix capacity identities for both water-filling and equal power', () => {
    for (const rho of [0, 0.25, 0.7, 0.98]) {
      const H = channelMatrix(rho)
      const svd = svd3(H)
      const HHt = matMul3(H, transpose3(H))

      for (const snrDb of [-5, 0, 10, 25]) {
        const snrLin = dbToLinear(snrDb)
        const wf = waterFilling(svd.sigma, snrLin)
        const eq = equalPowerAllocation(svd.sigma, snrLin)

        // Equal power: C_eq = log₂ det(I + (SNR / 3) H Hᵀ).
        const logDetEq = Math.log2(det3(addIdentityScaled(HHt, snrLin / 3)))
        expect(eq.capacity).toBeCloseTo(logDetEq, 10)

        // Water-filling: C_WF = log₂ det(I + SNR · H Q_WF Hᵀ) with Q_WF = V diag(P) Vᵀ.
        const Qwf = matMul3(matMul3(svd.V, diag3(...wf.powers)), transpose3(svd.V))
        const HQHt = matMul3(matMul3(H, Qwf), transpose3(H))
        const logDetWf = Math.log2(det3(addIdentityScaled(HQHt, snrLin)))
        expect(wf.capacity).toBeCloseTo(logDetWf, 10)

        // Water-filling never loses to equal power.
        expect(wf.capacity).toBeGreaterThanOrEqual(eq.capacity - 1e-12)
      }
    }
  })

  it('satisfies KKT optimality, marginal-rate equality and strict global optimality over the power simplex', () => {
    const H = channelMatrix(0.25)
    const { sigma } = svd3(H)

    for (const snrDb of [-5, 0, 10, 12, 25]) {
      const snrLin = dbToLinear(snrDb)
      const n0 = 1 / snrLin
      const wf = waterFilling(sigma, snrLin)

      // Power budget conservation ∑ P_i = 1 and non-negativity.
      expect(wf.powers[0] + wf.powers[1] + wf.powers[2]).toBeCloseTo(1, 13)
      for (const p of wf.powers) expect(p).toBeGreaterThanOrEqual(0)

      // KKT complementary slackness and exact marginal capacity derivative ∂C/∂P_i.
      const targetGrad = 1 / (Math.LN2 * wf.mu)
      for (let i = 0; i < 3; i++) {
        const gainOverN0 = (sigma[i] * sigma[i]) / n0
        const grad = gainOverN0 / (Math.LN2 * (1 + wf.powers[i] * gainOverN0))
        if (wf.powers[i] > 1e-12) {
          expect(wf.powers[i] + n0 / (sigma[i] * sigma[i])).toBeCloseTo(wf.mu, 12)
          expect(grad).toBeCloseTo(targetGrad, 11)
        } else {
          expect(wf.mu).toBeLessThanOrEqual(n0 / (sigma[i] * sigma[i]) + 1e-12)
          expect(grad).toBeLessThanOrEqual(targetGrad + 1e-11)
        }
      }

      // Direct finite-perturbation optimality test across feasible simplex directions.
      const capAt = (p: [number, number, number]) =>
        p.reduce((sum, pi, i) => sum + Math.log2(1 + pi * sigma[i] * sigma[i] * snrLin), 0)

      for (const delta of [1e-4, 1e-2, 0.05]) {
        for (const [a, b] of [[0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1]] as const) {
          if (wf.powers[a] < delta) continue
          const trial: [number, number, number] = [...wf.powers]
          trial[a] -= delta
          trial[b] += delta
          expect(capAt(trial)).toBeLessThan(wf.capacity)
        }
      }
    }
  })

  it('activates modes at exact analytical SNR thresholds', () => {
    for (const rho of [0, 0.25, 0.7]) {
      const { sigma } = svd3(channelMatrix(rho))
      const t = modeThresholds(sigma)

      expect(waterFilling(sigma, t.snr2Lin * 0.999).activeModes).toBe(1)
      expect(waterFilling(sigma, t.snr2Lin * 1.001).activeModes).toBe(2)
      expect(waterFilling(sigma, t.snr3Lin * 0.999).activeModes).toBe(2)
      expect(waterFilling(sigma, t.snr3Lin * 1.001).activeModes).toBe(3)
    }
  })

  it('recovers low-SNR beamforming, high-SNR multiplexing slope 3, and rank-1 collapse as ρ → 0.99', () => {
    const { sigma: sig025 } = svd3(channelMatrix(0.25))

    // Low-SNR beamforming limit: P₁ = 1, C_WF / C_eq → σ₁² / 3.
    const tinySnr = 1e-6
    const wfLow = waterFilling(sig025, tinySnr)
    const eqLow = equalPowerAllocation(sig025, tinySnr)
    expect(wfLow.activeModes).toBe(1)
    expect(wfLow.powers[0]).toBeCloseTo(1, 13)
    expect(wfLow.capacity / eqLow.capacity).toBeCloseTo((sig025[0] * sig025[0]) / 3, 4)

    // High-SNR multiplexing limit: P_i → 1/3, C_WF − C_eq → 0, slope dC / d(log₂ SNR) → 3.
    const high1 = 1e5
    const high2 = 1e6
    const wfHigh1 = waterFilling(sig025, high1)
    const wfHigh2 = waterFilling(sig025, high2)
    const eqHigh2 = equalPowerAllocation(sig025, high2)
    expect(wfHigh2.activeModes).toBe(3)
    for (const p of wfHigh2.powers) expect(p).toBeCloseTo(1 / 3, 3)
    expect(wfHigh2.capacity - eqHigh2.capacity).toBeLessThan(1e-5)
    const slope = (wfHigh2.capacity - wfHigh1.capacity) / Math.log2(high2 / high1)
    expect(slope).toBeCloseTo(3, 3)

    // Rank-1 collapse as ρ → 0.99: σ₁ → 3, σ₂, σ₃ → 0, WF beats equal power by log₂(3) at high SNR,
    // and beats SISO by constant array gain log₂(9) with multiplexing slope 1.
    const { sigma: sig99 } = svd3(channelMatrix(0.99))
    expect(sig99[0]).toBeCloseTo(3, 4)
    expect(sig99[1]).toBeLessThan(0.015)
    expect(sig99[2]).toBeLessThan(0.004)
    const wf99 = waterFilling(sig99, dbToLinear(25))
    const eq99 = equalPowerAllocation(sig99, dbToLinear(25))
    const siso25 = sisoCapacity(dbToLinear(25))
    expect(wf99.activeModes).toBe(1)
    expect(wf99.capacity).toBeCloseTo(Math.log2(1 + 9 * dbToLinear(25)), 2)
    expect(wf99.capacity - eq99.capacity).toBeCloseTo(Math.log2(3), 1)
    expect(wf99.capacity - siso25).toBeCloseTo(Math.log2(9), 2)
  })

  it('interpolates the SVD geometric stages exactly: I → Vᵀ → Σ Vᵀ → U Σ Vᵀ = H', () => {
    const H = channelMatrix(0.25)
    const svd = svd3(H)
    const eye = diag3(1, 1, 1)
    const vt = transpose3(svd.V)
    const sigVt = matMul3(diag3(...svd.sigma), vt)

    expect(maxDiff(svdStageTransform(svd, STOP_TRANSMIT).matrix, eye)).toBeLessThan(1e-13)
    expect(maxDiff(svdStageTransform(svd, STOP_ALIGN).matrix, vt)).toBeLessThan(1e-13)
    expect(maxDiff(svdStageTransform(svd, STOP_STRETCH).matrix, sigVt)).toBeLessThan(1e-13)
    expect(maxDiff(svdStageTransform(svd, STOP_RECEIVE).matrix, H)).toBeLessThan(1e-12)

    // At intermediate alignment stage, M is a proper rotation (det = +1, orthonormal).
    const midAlign = svdStageTransform(svd, 0.175)
    expect(maxDiff(matMul3(transpose3(midAlign.matrix), midAlign.matrix), eye)).toBeLessThan(1e-13)
    expect(det3(midAlign.matrix)).toBeCloseTo(1, 13)
    // Axes remain orthonormal at every timeline fraction.
    for (const f of [0, 0.15, 0.35, 0.52, 0.7, 0.85, 1]) {
      const { axes } = svdStageTransform(svd, f)
      expect(dot3(axes[0], axes[1])).toBeCloseTo(0, 12)
      expect(dot3(axes[1], axes[2])).toBeCloseTo(0, 12)
      expect(dot3(axes[2], axes[0])).toBeCloseTo(0, 12)
    }
  })

  it('matches every worked number quoted in the companion essay and caches repeated queries', () => {
    const entry = mimoState({ snrDb: 10, rho: 0.25, allocation: 0 })
    expect(mimoState({ snrDb: 10, rho: 0.25, allocation: 0 })).toBe(entry)

    // Default worked channel: 10 dB, ρ = 0.25.
    expect(entry.svd.sigma[0]).toBeCloseTo(2.7628, 4)
    expect(entry.svd.sigma[1]).toBeCloseTo(1.1066, 4)
    expect(entry.svd.sigma[2]).toBeCloseTo(0.3773, 4)
    expect(entry.svd.conditionNumber).toBeCloseTo(7.32, 2)
    expect(entry.wf.noiseFloors[0]).toBeCloseTo(0.131, 3)
    expect(entry.wf.noiseFloors[1]).toBeCloseTo(0.817, 3)
    expect(entry.wf.noiseFloors[2]).toBeCloseTo(7.024, 3)
    expect(entry.wf.muNoise).toBeCloseTo(5.474, 3)
    expect(entry.thresholds.snr2Db).toBeCloseTo(-1.64, 2)
    expect(entry.thresholds.snr3Db).toBeCloseTo(11.17, 2)
    expect(entry.wf.activeModes).toBe(2)
    expect(entry.wf.powers[0]).toBeCloseTo(0.5343, 3)
    expect(entry.wf.powers[1]).toBeCloseTo(0.4657, 3)
    expect(entry.wf.powers[2]).toBe(0)
    expect(entry.wf.capacity).toBeCloseTo(8.130, 3)
    expect(entry.eq.capacity).toBeCloseTo(7.630, 3)
    expect(entry.sisoCapacity).toBeCloseTo(3.459, 3)
    expect(entry.wf.capacity / entry.sisoCapacity).toBeCloseTo(2.350, 3)

    // Max SNR (25 dB, ρ = 0.25): all 3 modes active.
    const highSnr = mimoState({ snrDb: 25, rho: 0.25, allocation: 0 })
    expect(highSnr.wf.activeModes).toBe(3)
    expect(highSnr.wf.capacity).toBeCloseTo(20.679, 3)
    expect(highSnr.eq.capacity).toBeCloseTo(20.678, 3)
    expect(highSnr.sisoCapacity).toBeCloseTo(8.309, 3)

    // High-SNR uncorrelated (25 dB, ρ = 0): rich scattering.
    const uncorrHigh = mimoState({ snrDb: 25, rho: 0, allocation: 0 })
    expect(uncorrHigh.svd.sigma[0]).toBeCloseTo(2.5622, 4)
    expect(uncorrHigh.svd.sigma[1]).toBeCloseTo(1.4645, 4)
    expect(uncorrHigh.svd.sigma[2]).toBeCloseTo(0.5389, 4)
    expect(uncorrHigh.svd.conditionNumber).toBeCloseTo(4.75, 2)
    expect(uncorrHigh.wf.capacity).toBeCloseTo(22.247, 3)

    // Low-SNR beamforming (−5 dB, ρ = 0.25): 100% power into mode 1.
    const lowSnr = mimoState({ snrDb: -5, rho: 0.25, allocation: 0 })
    expect(lowSnr.wf.activeModes).toBe(1)
    expect(lowSnr.wf.powers[0]).toBeCloseTo(1, 12)
    expect(lowSnr.wf.capacity).toBeCloseTo(1.771, 3)
    expect(lowSnr.eq.capacity).toBeCloseTo(1.048, 3)
    expect(lowSnr.sisoCapacity).toBeCloseTo(0.396, 3)

    // Correlated collapse (10 dB and 25 dB, ρ = 0.98).
    const collapse10 = mimoState({ snrDb: 10, rho: 0.98, allocation: 0 })
    expect(collapse10.svd.sigma[0]).toBeCloseTo(2.9999, 4)
    expect(collapse10.svd.sigma[1]).toBeCloseTo(0.0286, 4)
    expect(collapse10.svd.sigma[2]).toBeCloseTo(0.0067, 4)
    expect(collapse10.svd.conditionNumber).toBeCloseTo(450.5, 1)
    expect(collapse10.wf.activeModes).toBe(1)
    expect(collapse10.wf.capacity).toBeCloseTo(6.508, 3)
    expect(collapse10.eq.capacity).toBeCloseTo(4.958, 3)

    const collapse25 = mimoState({ snrDb: 25, rho: 0.98, allocation: 0 })
    expect(collapse25.wf.activeModes).toBe(1)
    expect(collapse25.wf.capacity).toBeCloseTo(11.475, 3)
    expect(collapse25.eq.capacity).toBeCloseTo(10.017, 3)
  })
})
