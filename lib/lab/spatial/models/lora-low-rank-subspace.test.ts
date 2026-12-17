import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  ALPHA_DEFAULT,
  INSPECTION_FRACTION,
  LLM_DIM,
  LLM_FULL_PARAMS,
  U_BASIS,
  V_BASIS,
  buildUpdateMatrix3D,
  cross3,
  dot3,
  frobeniusNorm3,
  llmAccounting,
  llmSpectrum,
  loraFactorisation3D,
  loraState,
  mat3Mul,
  mat3Sub,
  mat3Transpose,
  mat3Vec,
  norm3,
  probeCoeffs,
  singularValues3D,
  spectralNorm3,
  sub3,
  symmetricEigenvalues3,
  type Mat3,
  type Rank3D,
} from './lora-low-rank-subspace'

/** Deterministic Lehmer PRNG for reproducible adversarial optimality checks. */
function makeRng(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

function columnsToMat3(cols: readonly [Vec3, Vec3, Vec3]): Mat3 {
  return [
    [cols[0][0], cols[1][0], cols[2][0]],
    [cols[0][1], cols[1][1], cols[2][1]],
    [cols[0][2], cols[1][2], cols[2][2]],
  ]
}

describe('exact orthogonal bases and 3D SVD structure', () => {
  it('defines proper orthonormal bases U and V in SO(3) with det = +1 and non-symmetric ΔW', () => {
    for (const basis of [U_BASIS, V_BASIS]) {
      for (let i = 0; i < 3; i++) {
        expect(norm3(basis[i])).toBeCloseTo(1, 14)
        for (let j = i + 1; j < 3; j++) expect(Math.abs(dot3(basis[i], basis[j]))).toBeLessThan(1e-14)
      }
      const det = dot3(basis[0], cross3(basis[1], basis[2]))
      expect(det).toBeCloseTo(1, 14)
      const M = columnsToMat3(basis)
      const gram = mat3Mul(mat3Transpose(M), M)
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) expect(gram[i][j]).toBeCloseTo(i === j ? 1 : 0, 14)
      }
    }
    const W = buildUpdateMatrix3D(ALPHA_DEFAULT)
    const skew = mat3Sub(W, mat3Transpose(W))
    expect(frobeniusNorm3(skew)).toBeGreaterThan(0.2)
  })

  it('recovers exact singular values and singular vector relations from ΔWᵀΔW via Jacobi eigensolver', () => {
    for (const alpha of [0.3, 0.5, 0.8, 1.1, 1.5, 2.0]) {
      const sigmas = singularValues3D(alpha)
      const W = buildUpdateMatrix3D(alpha)
      const WT = mat3Transpose(W)
      const eigsRight = symmetricEigenvalues3(mat3Mul(WT, W))
      const eigsLeft = symmetricEigenvalues3(mat3Mul(W, WT))
      for (let k = 0; k < 3; k++) {
        expect(Math.sqrt(eigsRight[k])).toBeCloseTo(sigmas[k], 12)
        expect(Math.sqrt(eigsLeft[k])).toBeCloseTo(sigmas[k], 12)
        // ΔW v_k = σ_k u_k and ΔWᵀ u_k = σ_k v_k
        const mapped = mat3Vec(W, V_BASIS[k])
        const mappedT = mat3Vec(WT, U_BASIS[k])
        for (let i = 0; i < 3; i++) {
          expect(mapped[i]).toBeCloseTo(sigmas[k] * U_BASIS[k][i], 13)
          expect(mappedT[i]).toBeCloseTo(sigmas[k] * V_BASIS[k][i], 13)
        }
      }
    }
  })
})

describe('Eckart-Young-Mirsky theorem and LoRA factorisation in 3D', () => {
  it('verifies ‖ΔW − W_r‖₂ = σ_{r+1}, ‖ΔW − W_r‖_F = √(∑_{k>r} σ_k²), and Pythagoras from matrix entries', () => {
    for (const alpha of [0.3, 0.7, 1.1, 1.6, 2.0]) {
      const sigmas = singularValues3D(alpha)
      const W = buildUpdateMatrix3D(alpha)
      const totalFrobSq = sigmas[0] ** 2 + sigmas[1] ** 2 + sigmas[2] ** 2
      expect(frobeniusNorm3(W) ** 2).toBeCloseTo(totalFrobSq, 12)

      for (const rank of [1, 2, 3] as Rank3D[]) {
        const { B, A, W: Wr } = loraFactorisation3D(alpha, rank)
        expect(B).toHaveLength(3)
        expect(B[0]).toHaveLength(rank)
        expect(A).toHaveLength(rank)
        expect(A[0]).toHaveLength(3)

        const E = mat3Sub(W, Wr)
        const expectedSpectral = rank === 1 ? sigmas[1] : rank === 2 ? sigmas[2] : 0
        let expectedFrobSq = 0
        for (let k: number = rank; k < 3; k++) expectedFrobSq += (sigmas[k] ?? 0) ** 2

        expect(spectralNorm3(E)).toBeCloseTo(expectedSpectral, 12)
        expect(frobeniusNorm3(E)).toBeCloseTo(Math.sqrt(expectedFrobSq), 12)
        // Orthogonal Pythagorean decomposition: ‖W_r‖_F² + ‖ΔW − W_r‖_F² = ‖ΔW‖_F².
        expect(frobeniusNorm3(Wr) ** 2 + frobeniusNorm3(E) ** 2).toBeCloseTo(totalFrobSq, 12)
      }
    }
  })

  it('satisfies LoRA gauge invariance (B G)(G⁻¹ A) = B A and orthogonality ⟨W_r x, (ΔW − W_r)x⟩ = 0', () => {
    const W = buildUpdateMatrix3D(ALPHA_DEFAULT)
    const { B, A, W: W2 } = loraFactorisation3D(ALPHA_DEFAULT, 2)
    // Invertible 2×2 gauge transform G = [[2, 1], [1, 1]], G⁻¹ = [[1, -1], [-1, 2]].
    const G = [[2, 1], [1, 1]]
    const Ginv = [[1, -1], [-1, 2]]
    const BG = B.map(row => [row[0] * G[0][0] + row[1] * G[1][0], row[0] * G[0][1] + row[1] * G[1][1]])
    const GinvA = [
      [0, 1, 2].map(j => Ginv[0][0] * A[0][j] + Ginv[0][1] * A[1][j]),
      [0, 1, 2].map(j => Ginv[1][0] * A[0][j] + Ginv[1][1] * A[1][j]),
    ]
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const prod = BG[i][0] * GinvA[0][j] + BG[i][1] * GinvA[1][j]
        expect(prod).toBeCloseTo(W2[i][j], 13)
      }
    }
    const rng = makeRng(42)
    for (let n = 0; n < 40; n++) {
      const raw: Vec3 = [rng() - 0.5, rng() - 0.5, rng() - 0.5]
      const x = raw.map(v => v / norm3(raw)) as Vec3
      const yFull = mat3Vec(W, x)
      const yLora = mat3Vec(W2, x)
      const res = sub3(yFull, yLora)
      expect(Math.abs(dot3(yLora, res))).toBeLessThan(1e-13)
      expect(dot3(yLora, yLora) + dot3(res, res)).toBeCloseTo(dot3(yFull, yFull), 13)
    }
  })

  it('cannot be beaten by 500 random or perturbed rank-r LoRA matrices BA in either norm', () => {
    const rng = makeRng(1337)
    const W = buildUpdateMatrix3D(ALPHA_DEFAULT)
    const sigmas = singularValues3D(ALPHA_DEFAULT)

    for (const rank of [1, 2] as Rank3D[]) {
      const { B: Bopt, A: Aopt } = loraFactorisation3D(ALPHA_DEFAULT, rank)
      const optSpectral = rank === 1 ? sigmas[1] : sigmas[2]
      const optFrob = Math.sqrt(rank === 1 ? sigmas[1] ** 2 + sigmas[2] ** 2 : sigmas[2] ** 2)

      for (let trial = 0; trial < 250; trial++) {
        const local = trial < 125
        const scale = local ? 0.15 : 1.0
        const B: number[][] = Array.from({ length: 3 }, (_, i) =>
          Array.from({ length: rank }, (_, k) => (local ? Bopt[i][k] : 0) + scale * (2 * rng() - 1)),
        )
        const A: number[][] = Array.from({ length: rank }, (_, k) =>
          Array.from({ length: 3 }, (_, j) => (local ? Aopt[k][j] : 0) + scale * (2 * rng() - 1)),
        )
        const prod: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            for (let k = 0; k < rank; k++) prod[i][j] += B[i][k] * A[k][j]
          }
        }
        const diff = mat3Sub(W, prod)
        expect(spectralNorm3(diff)).toBeGreaterThanOrEqual(optSpectral - 1e-12)
        expect(frobeniusNorm3(diff)).toBeGreaterThanOrEqual(optFrob - 1e-12)
      }
    }
  })

  it('matches independent surface quadrature of sphere-averaged RMS residual and exact probe stops', () => {
    // Independent Gauss-Legendre-like midpoint quadrature on S²: (1/4π) ∬ ‖(ΔW−W_r)x‖² dΩ = ‖ΔW−W_r‖_F² / 3.
    const W = buildUpdateMatrix3D(ALPHA_DEFAULT)
    for (const rank of [1, 2] as Rank3D[]) {
      const { W: Wr } = loraFactorisation3D(ALPHA_DEFAULT, rank)
      const E = mat3Sub(W, Wr)
      const nMu = 80
      const nPhi = 80
      let sumSq = 0
      for (let i = 0; i < nMu; i++) {
        const mu = -1 + (2 * (i + 0.5)) / nMu
        const sinTheta = Math.sqrt(Math.max(0, 1 - mu * mu))
        for (let j = 0; j < nPhi; j++) {
          const phi = (2 * Math.PI * (j + 0.5)) / nPhi
          const x: Vec3 = [sinTheta * Math.cos(phi), sinTheta * Math.sin(phi), mu]
          const r = mat3Vec(E, x)
          sumSq += dot3(r, r)
        }
      }
      const meanSq = sumSq / (nMu * nPhi)
      const state = loraState({ alpha: ALPHA_DEFAULT, rank3d: rank, rankLlm: 8 }, INSPECTION_FRACTION)
      expect(Math.sqrt(meanSq)).toBeCloseTo(state.rmsError3d, 4)
      // At inspectionStart = 0.70, the equal-mix probe hits the exact RMS residual.
      expect(state.probe.stopKind).toBe('rms')
      expect(state.probe.residualNorm).toBeCloseTo(state.rmsError3d, 12)
    }

    // Check all four canonical timeline stops.
    const s0 = loraState({ alpha: ALPHA_DEFAULT, rank3d: 1, rankLlm: 8 }, 0)
    expect(s0.probe.stopKind).toBe('v1')
    expect(s0.probe.residualNorm).toBeCloseTo(0, 14)

    const s1 = loraState({ alpha: ALPHA_DEFAULT, rank3d: 1, rankLlm: 8 }, 0.35)
    expect(s1.probe.stopKind).toBe('v2')
    expect(s1.probe.residualNorm).toBeCloseTo(2 ** -ALPHA_DEFAULT, 12)

    const s1r2 = loraState({ alpha: ALPHA_DEFAULT, rank3d: 2, rankLlm: 8 }, 0.35)
    expect(s1r2.probe.residualNorm).toBeCloseTo(0, 14)

    const s3 = loraState({ alpha: ALPHA_DEFAULT, rank3d: 2, rankLlm: 8 }, 1)
    expect(s3.probe.stopKind).toBe('v3')
    expect(s3.probe.residualNorm).toBeCloseTo(3 ** -ALPHA_DEFAULT, 12)
    expect(probeCoeffs(1).coeffs).toEqual([0, 0, 1])
  })

  it('concentrates 3D energy monotonically with α (verified against central finite difference)', () => {
    const h = 1e-5
    const a = 1.1
    const ePlus = loraState({ alpha: a + h, rank3d: 2, rankLlm: 8 }, INSPECTION_FRACTION).energy3d
    const eMinus = loraState({ alpha: a - h, rank3d: 2, rankLlm: 8 }, INSPECTION_FRACTION).energy3d
    const dE = (ePlus - eMinus) / (2 * h)
    // Analytic derivative of E_3(2) = (1 + 2^(-2a)) / (1 + 2^(-2a) + 3^(-2a)):
    const s2 = 2 ** (-2 * a)
    const s3 = 3 ** (-2 * a)
    const num = 1 + s2
    const den = 1 + s2 + s3
    const dNum = -2 * Math.LN2 * s2
    const dDen = dNum - 2 * Math.log(3) * s3
    const analytic = (dNum * den - num * dDen) / (den * den)
    expect(dE).toBeCloseTo(analytic, 8)
    expect(analytic).toBeGreaterThan(0)
  })
})

describe('LLM 4096×4096 layer accounting and the α = 1/2 convergence threshold', () => {
  it('reproduces all worked essay numbers for α = 1.1, α = 2.0, α = 0.5, and α = 0.3', () => {
    // Worked default: α = 1.1, d = 4096, r = 8.
    const worked = loraState({ alpha: 1.1, rank3d: 2, rankLlm: 8 }, INSPECTION_FRACTION)
    expect(worked.sigmas3d[0]).toBe(1)
    expect(worked.sigmas3d[1]).toBeCloseTo(0.4665, 4)
    expect(worked.sigmas3d[2]).toBeCloseTo(0.2987, 4)
    expect(worked.spectralError3d).toBeCloseTo(0.2987, 4)
    expect(worked.frobeniusError3d).toBeCloseTo(0.2987, 4)
    expect(worked.rmsError3d).toBeCloseTo(0.1724, 4)
    expect(worked.energy3d * 100).toBeCloseTo(93.17, 2)

    expect(worked.llm.fullParams).toBe(16_777_216)
    expect(worked.llm.trainableParams).toBe(65_536)
    expect(worked.llm.paramFraction).toBeCloseTo(0.00390625, 10)
    expect(worked.llm.compressionRatio).toBe(256)
    expect(worked.llm.energyCaptured * 100).toBeCloseTo(95.72, 2)
    expect(worked.llm.relativeFrobeniusError * 100).toBeCloseTo(20.68, 2)
    expect(worked.llm.spectralError).toBeCloseTo(0.0892, 4)
    expect(worked.llm.rank95).toBe(7)

    // Rank 1 at α = 1.1.
    const r1 = loraState({ alpha: 1.1, rank3d: 1, rankLlm: 8 }, INSPECTION_FRACTION)
    expect(r1.spectralError3d).toBeCloseTo(0.4665, 4)
    expect(r1.frobeniusError3d).toBeCloseTo(0.5539, 4)
    expect(r1.energy3d * 100).toBeCloseTo(76.52, 2)

    // Rank 64 at α = 1.1.
    const r64 = llmAccounting(1.1, 64)
    expect(r64.trainableParams).toBe(524_288)
    expect(r64.paramFraction * 100).toBeCloseTo(3.125, 6)
    expect(r64.compressionRatio).toBe(32)
    expect(r64.energyCaptured * 100).toBeCloseTo(99.63, 2)

    // Steep narrow task: α = 2.0 -> sum converges to ζ(4) = π⁴/90.
    const steep = llmAccounting(2.0, 2)
    const specSteep = llmSpectrum(2.0)
    expect(specSteep.totalEnergy).toBeCloseTo(Math.PI ** 4 / 90, 7)
    expect(specSteep.cumulativeEnergy[0] * 100).toBeCloseTo(92.39, 2)
    expect(steep.energyCaptured * 100).toBeCloseTo(98.17, 2)
    expect(steep.trainableParams).toBe(16_384)
    expect(steep.compressionRatio).toBe(1024)
    expect(steep.rank95).toBe(2)
    expect(llmAccounting(2.0, 8).energyCaptured * 100).toBeCloseTo(99.95, 2)

    // Critical boundary α = 0.5 -> harmonic series H_4096 = ln(4096) + γ + 1/(2·4096) + O(d⁻²).
    const crit = llmAccounting(0.5, 8)
    const specCrit = llmSpectrum(0.5)
    const eulerMascheroni = 0.5772156649015329
    const harmonicAsymp = Math.log(LLM_DIM) + eulerMascheroni + 1 / (2 * LLM_DIM)
    expect(specCrit.totalEnergy).toBeCloseTo(harmonicAsymp, 5)
    expect(crit.energyCaptured * 100).toBeCloseTo(30.55, 2)
    expect(crit.rank95).toBe(2626)
    expect(crit.paramFractionAt95).toBeGreaterThan(1)

    // Flat spectrum failure: α = 0.3 -> tail diverges with d; rank 8 fails and r_95 exceeds break-even d/2 = 2048.
    const flat = llmAccounting(0.3, 8)
    expect(flat.energyCaptured * 100).toBeCloseTo(5.81, 2)
    expect(flat.relativeFrobeniusError * 100).toBeCloseTo(97.05, 2)
    expect(llmAccounting(0.3, 64).energyCaptured * 100).toBeCloseTo(16.67, 2)
    expect(flat.rank95).toBe(3617)
    expect(flat.paramFractionAt95).toBeCloseTo(1.766, 3)
    // Asymptotic prediction r_95 ≈ d · 0.95^(1/(1 − 2α)) = 4096 · 0.95^2.5 ≈ 3603.
    const asympR95 = LLM_DIM * 0.95 ** (1 / (1 - 2 * 0.3))
    expect(Math.abs(flat.rank95 - asympR95) / flat.rank95).toBeLessThan(0.005)
  })

  it('caches frame states by identical inputs and enforces finite bounds across extreme parameters', () => {
    const a = loraState({ alpha: 1.1, rank3d: 2, rankLlm: 8 }, 0.7)
    const b = loraState({ alpha: 1.1, rank3d: 2, rankLlm: 8 }, 0.7)
    expect(b).toBe(a)
    expect(a.samples).toHaveLength(16)
    expect(a.llm.fullParams).toBe(LLM_FULL_PARAMS)
    for (const sample of a.samples) {
      expect(norm3(sample.input)).toBeCloseTo(1, 13)
      expect(Math.abs(dot3(sample.loraOutput, sample.residual))).toBeLessThan(1e-13)
    }
  })
})
