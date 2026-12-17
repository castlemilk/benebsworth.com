import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  DEG, U7, UNIT_ROUNDOFF_32, UNIT_ROUNDOFF_64, activeResult, applyReflector, cgs2_32, cgs32, cgs64, columnSpread,
  conditionNumber, coneColumns, cross64, dot64, exactQR, householder32, householder64, logLogSlope, methodLabel,
  methodOf, mgs32, mgs64, mulU7, mulU7T, norm64, orthogonalityLoss, qrState, reconstructionResidual, scalingSweep,
  singularValues, slerpUnit, triadAnglesDeg, type Mat3,
} from './gram-schmidt-qr'

/** Independent 3x3 symmetric Jacobi eigensolver to verify singular values without relying on closed forms. */
function symmetricEigenvalues3(M: [[number, number, number], [number, number, number], [number, number, number]]): [number, number, number] {
  const A = M.map(row => [...row])
  for (let sweep = 0; sweep < 40; sweep++) {
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 3; q++) {
        const apq = A[p][q]
        if (Math.abs(apq) < 1e-18) continue
        const tau = (A[q][q] - A[p][p]) / (2 * apq)
        const t = Math.sign(tau || 1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau))
        const c = 1 / Math.sqrt(1 + t * t)
        const s = t * c
        for (let r = 0; r < 3; r++) {
          if (r === p || r === q) continue
          const arp = A[r][p]
          const arq = A[r][q]
          A[r][p] = A[p][r] = c * arp - s * arq
          A[r][q] = A[q][r] = s * arp + c * arq
        }
        const app = A[p][p]
        const aqq = A[q][q]
        A[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq
        A[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq
        A[p][q] = A[q][p] = 0
      }
    }
  }
  return [A[0][0], A[1][1], A[2][2]].sort((a, b) => b - a) as [number, number, number]
}

function gramMatrix(A: Mat3): [[number, number, number], [number, number, number], [number, number, number]] {
  return [
    [dot64(A[0], A[0]), dot64(A[0], A[1]), dot64(A[0], A[2])],
    [dot64(A[1], A[0]), dot64(A[1], A[1]), dot64(A[1], A[2])],
    [dot64(A[2], A[0]), dot64(A[2], A[1]), dot64(A[2], A[2])],
  ]
}

const det3 = (A: Mat3) => dot64(A[0], cross64(A[1], A[2]))

describe('equilateral cone matrix A(eps) = U7 * A0(eps)', () => {
  it('uses an exact proper orthogonal rotation U7 with det +1', () => {
    const cols: Mat3 = [
      [U7[0][0], U7[1][0], U7[2][0]],
      [U7[0][1], U7[1][1], U7[2][1]],
      [U7[0][2], U7[1][2], U7[2][2]],
    ]
    expect(orthogonalityLoss(cols)).toBeLessThan(1e-15)
    expect(det3(cols)).toBeCloseTo(1, 14)
    const sample: Vec3 = [1.3, -0.7, 2.1]
    const roundtrip = mulU7T(mulU7(sample))
    for (let i = 0; i < 3; i++) expect(roundtrip[i]).toBeCloseTo(sample[i], 14)
  })

  it('has exact singular values [sqrt(3), sqrt(3/2)*eps, sqrt(3/2)*eps], kappa = sqrt(2)/eps and volume (3 sqrt(3)/2) eps^2', () => {
    for (const logEps of [-0.5, -1, -2, -3.2, -3.5, -4.5]) {
      const eps = 10 ** logEps
      const A = coneColumns(eps)
      const [s1, s2, s3] = singularValues(eps)
      // Verify exact column norms and pairwise spreads.
      for (const col of A) expect(norm64(col)).toBeCloseTo(Math.sqrt(1 + eps * eps), 14)
      const spread = columnSpread(eps)
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) {
        const cos = dot64(A[i], A[j]) / (norm64(A[i]) * norm64(A[j]))
        expect(Math.acos(cos)).toBeCloseTo(spread, 10)
      }
      // Verify determinant = product of singular values.
      expect(det3(A)).toBeCloseTo(s1 * s2 * s3, 12)
      expect(det3(A)).toBeCloseTo(1.5 * Math.sqrt(3) * eps * eps, 12)
      // Independent Jacobi eigensolver on A^T A (for eps >= 1e-3 where eps^2 stays well above float64 floor).
      if (logEps >= -3.2) {
        const eigs = symmetricEigenvalues3(gramMatrix(A))
        expect(Math.sqrt(eigs[0])).toBeCloseTo(s1, 11)
        expect(Math.sqrt(Math.max(0, eigs[1]))).toBeCloseTo(s2, 8)
        expect(Math.sqrt(Math.max(0, eigs[2]))).toBeCloseTo(s3, 8)
      }
      expect(conditionNumber(eps)).toBeCloseTo(s1 / s3, 12)
    }
  })
})

describe('exact closed-form QR and Householder reflector invariants', () => {
  it('factors A = Q R exactly with orthonormal right-handed Q and positive diagonal R, agreeing with float64 Householder', () => {
    for (const logEps of [-0.5, -1.5, -3.2, -3.5, -4.5]) {
      const eps = 10 ** logEps
      const A = coneColumns(eps)
      const exact = exactQR(eps)
      const hh64 = householder64(A)
      expect(exact.orthoLoss).toBeLessThan(1e-14)
      expect(exact.residual).toBeLessThan(1e-14)
      expect(det3(exact.Q)).toBeCloseTo(1, 14)
      // R is strictly upper triangular with positive diagonal.
      expect(exact.R[0][1]).toBe(0)
      expect(exact.R[0][2]).toBe(0)
      expect(exact.R[1][2]).toBe(0)
      expect(exact.R[0][0]).toBeGreaterThan(0)
      expect(exact.R[1][1]).toBeGreaterThan(0)
      expect(exact.R[2][2]).toBeGreaterThan(0)
      expect(exact.R[0][0] * exact.R[1][1] * exact.R[2][2]).toBeCloseTo(det3(A), 12)
      // Independent Householder float64 matches the analytical closed form column by column.
      expect(hh64.orthoLoss).toBeLessThan(2e-15)
      expect(hh64.residual).toBeLessThan(2e-15)
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          expect(hh64.Q[j][i]).toBeCloseTo(exact.Q[j][i], 10)
        }
      }
    }
  })

  it('builds Householder mirror planes that are exact orthogonal involutions triangularising A', () => {
    const eps = 10 ** -3.2
    const A = coneColumns(eps)
    const hh = householder64(A)
    const [n1, n2] = hh.normals
    expect(norm64(n1)).toBeCloseTo(1, 14)
    expect(norm64(n2)).toBeCloseTo(1, 14)
    // H2 acts in the (y, z) subspace, so its normal has zero x-component.
    expect(Math.abs(n2[0])).toBeLessThan(1e-15)
    // Involution and norm preservation on every column of A.
    for (const col of A) {
      const reflected = applyReflector(n1, col)
      expect(norm64(reflected)).toBeCloseTo(norm64(col), 14)
      const back = applyReflector(n1, reflected)
      for (let i = 0; i < 3; i++) expect(back[i]).toBeCloseTo(col[i], 14)
    }
    // H1 sends a1 strictly onto the e1 axis; H2 H1 sends a2 into the (e1, e2) plane.
    const h1a1 = applyReflector(n1, A[0])
    expect(Math.hypot(h1a1[1], h1a1[2])).toBeLessThan(1e-14)
    const h2h1a2 = applyReflector(n2, applyReflector(n1, A[1]))
    expect(Math.abs(h2h1a2[2])).toBeLessThan(1e-14)
  })
})

describe('IEEE 754 float32 scaling laws: CGS ~ kappa^2 u, MGS ~ kappa u, Householder ~ u', () => {
  it('exhibits slope ~2 for CGS, slope ~1 for MGS, flat floor ~0 for Householder and CGS2', () => {
    const sweep = scalingSweep()
    expect(sweep).toHaveLength(41)
    expect(UNIT_ROUNDOFF_32).toBeCloseTo(5.9604645e-8, 13)
    expect(UNIT_ROUNDOFF_64).toBeCloseTo(1.110223e-16, 22)

    const cgsPreSaturation = sweep.filter(p => p.logEps >= -3.2 && p.logEps <= -0.8).map(p => [p.kappa, p.cgs32] as [number, number])
    const mgsRange = sweep.filter(p => p.logEps >= -4.5 && p.logEps <= -0.8).map(p => [p.kappa, p.mgs32] as [number, number])
    const hhRange = sweep.map(p => [p.kappa, p.house32] as [number, number])

    const cgsSlope = logLogSlope(cgsPreSaturation)
    const mgsSlope = logLogSlope(mgsRange)
    const hhSlope = logLogSlope(hhRange)

    expect(cgsSlope).toBeGreaterThan(1.85)
    expect(cgsSlope).toBeLessThan(2.15)
    expect(mgsSlope).toBeGreaterThan(0.8)
    expect(mgsSlope).toBeLessThan(1.1)
    expect(Math.abs(hhSlope)).toBeLessThan(0.15)

    // Householder and reorthogonalised CGS2 ("twice is enough") hold near u_32 across all four decades.
    for (const point of sweep) {
      expect(point.house32).toBeLessThan(1e-6)
      expect(point.cgs2_32).toBeLessThan(5e-7)
    }
  })

  it('keeps backward error ||A - QR|| / ||A|| at O(u_32) even when CGS suffers complete rank collapse', () => {
    for (const logEps of [-0.5, -2.0, -3.2, -3.5, -4.0, -4.5]) {
      const A = coneColumns(10 ** logEps)
      const cgs = cgs32(A)
      const mgs = mgs32(A)
      const cgs2 = cgs2_32(A)
      const hh = householder32(A)
      expect(cgs.residual).toBeLessThan(5e-7)
      expect(mgs.residual).toBeLessThan(5e-7)
      expect(cgs2.residual).toBeLessThan(5e-7)
      expect(hh.residual).toBeLessThan(5e-7)
      expect(reconstructionResidual(A, cgs.Q, cgs.R)).toBeCloseTo(cgs.residual, 15)
    }
  })

  it('reproduces every worked number quoted in the companion essay and plate', () => {
    // Default entry state: log10(eps) = -3.2
    const def = qrState(-3.2)
    expect(def.kappa).toBeCloseTo(2241.38, 2)
    expect(def.columnSpreadDeg).toBeCloseTo(0.0626, 4)
    expect(def.cgs32.orthoLoss).toBeCloseTo(0.192, 3)
    expect(def.cgs32.anglesDeg[2]).toBeCloseTo(82.2, 1)
    expect(def.cgs32.residual).toBeLessThan(5e-8)
    expect(def.mgs32.orthoLoss).toBeCloseTo(1.91e-4, 6)
    expect(def.house32.orthoLoss).toBeCloseTo(1.49e-7, 9)
    expect(def.cgs2_32.orthoLoss).toBeCloseTo(1.35e-7, 9)
    expect(def.cgs64.orthoLoss).toBeCloseTo(6.29e-11, 13)

    // Visible collapse case: log10(eps) = -3.5
    const mid = qrState(-3.5)
    expect(mid.kappa).toBeCloseTo(4472.14, 2)
    expect(mid.cgs32.orthoLoss).toBeCloseTo(0.522, 3)
    expect(mid.cgs32.anglesDeg[2]).toBeCloseTo(68.3, 1)
    expect(mid.mgs32.orthoLoss).toBeCloseTo(2.74e-4, 6)
    expect(mid.house32.orthoLoss).toBeCloseTo(1.95e-7, 9)

    // Severe collapse case: log10(eps) = -4.0
    const deep = qrState(-4.0)
    expect(deep.kappa).toBeCloseTo(14142.14, 2)
    expect(deep.cgs32.orthoLoss).toBeCloseTo(1.27, 2)
    expect(deep.cgs32.anglesDeg[2]).toBeCloseTo(26.0, 1)

    // Total rank collapse: log10(eps) = -4.5 (||Q^T Q - I||_F -> sqrt(2) ~= 1.414)
    const extreme = qrState(-4.5)
    expect(extreme.kappa).toBeCloseTo(44721.36, 2)
    expect(extreme.cgs32.orthoLoss).toBeCloseTo(Math.SQRT2, 2)
    expect(extreme.cgs32.anglesDeg[2]).toBeCloseTo(0.9, 1)
    expect(extreme.cgs32.residual).toBeLessThan(3e-8)
    expect(extreme.mgs32.orthoLoss).toBeCloseTo(4.38e-3, 5)
    expect(extreme.house32.orthoLoss).toBeCloseTo(3.70e-7, 9)
    expect(extreme.cgs64.orthoLoss).toBeCloseTo(8.27e-8, 10)
    expect(extreme.mgs64.orthoLoss).toBeCloseTo(4.31e-12, 14)

    // Well-conditioned limit: log10(eps) = -0.5
    const well = qrState(-0.5)
    expect(well.kappa).toBeCloseTo(4.47, 2)
    expect(well.columnSpreadDeg).toBeCloseTo(30.27, 2)
    expect(well.cgs32.orthoLoss).toBeLessThan(5e-7)
    expect(well.mgs32.orthoLoss).toBeLessThan(5e-7)
    expect(well.house32.orthoLoss).toBeLessThan(5e-7)
    expect(well.cgs32.anglesDeg[2]).toBeCloseTo(90, 3)

    // Double-precision CGS obeys the same quadratic law with u_64.
    const cgs64A = cgs64(coneColumns(10 ** -4.5)).orthoLoss
    const mgs64A = mgs64(coneColumns(10 ** -4.5)).orthoLoss
    expect(cgs64A / mgs64A).toBeGreaterThan(1e4)
  })
})

describe('helpers and state caching', () => {
  it('caches qrState on logEps, maps method IDs cleanly, and interpolates unit vectors along great circles', () => {
    const a = qrState(-3.2)
    expect(qrState(-3.2)).toBe(a)
    expect(methodOf(0)).toBe(0)
    expect(methodOf(1)).toBe(1)
    expect(methodOf(2)).toBe(2)
    expect(activeResult(a, 0)).toBe(a.cgs32)
    expect(activeResult(a, 1)).toBe(a.mgs32)
    expect(activeResult(a, 2)).toBe(a.cgs64)
    expect(methodLabel(0)).toBe('CGS (f32)')
    expect(methodLabel(1)).toBe('MGS (f32)')
    expect(methodLabel(2)).toBe('CGS (f64)')
    const angles = triadAnglesDeg(a.exact.Q)
    for (const deg of angles) expect(deg).toBeCloseTo(90, 10)

    const u: Vec3 = [1, 0, 0]
    const v: Vec3 = [0, 1, 0]
    const mid = slerpUnit(u, v, 0.5)
    expect(norm64(mid)).toBeCloseTo(1, 14)
    expect(Math.acos(dot64(u, mid)) / DEG).toBeCloseTo(45, 10)
    // Small-angle fallback remains unit length.
    const near: Vec3 = [Math.cos(1e-7), Math.sin(1e-7), 0]
    expect(norm64(slerpUnit(u, near, 0.5))).toBeCloseTo(1, 12)
  })
})
