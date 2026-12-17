import { describe, expect, it } from 'vitest'
import {
  AG_ACCEL_MS2,
  AG_BEAM,
  AG_PEAK_DEFLECTION_M,
  AG_QUARTER_TIME_S,
  AG_SPEED_MS,
  DEG,
  IDENTITY2,
  OVEN_DENSITY,
  SIGMA_Z,
  applyOp,
  blochAxis,
  blochVector,
  blockedTransmission,
  cAbs2,
  chainState,
  eigenstate,
  innerProduct,
  integrateFourZoneRk4,
  matAdd,
  matDagger,
  matMul,
  matTrace,
  projector,
  purity,
  recombinedTransmission,
  recombinedWithPhase,
  recombinerProfile,
  rotationY,
  spinOperator,
  transmissionCurve,
  vonNeumannEntropyBits,
  type Matrix2,
} from './stern-gerlach-chain'

function expectMatrixClose(A: Matrix2, B: Matrix2, digits = 12) {
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      expect(A[r][c][0]).toBeCloseTo(B[r][c][0], digits)
      expect(A[r][c][1]).toBeCloseTo(B[r][c][1], digits)
    }
  }
}

describe('Sequential Stern-Gerlach spin-1/2 model', () => {
  it('satisfies SU(2) spinor, Pauli operator and orthogonal projector identities', () => {
    for (const deg of [0, 30, 45, 60, 90, 120, 150, 180]) {
      const theta = deg * DEG
      const op = spinOperator(theta)
      const U = rotationY(theta)
      // σ_n² = I and U σ_z U† = σ_n.
      expectMatrixClose(matMul(op, op), IDENTITY2)
      expectMatrixClose(matMul(matMul(U, SIGMA_Z), matDagger(U)), op)
      expectMatrixClose(matMul(U, matDagger(U)), IDENTITY2)

      // Eigenstates satisfy σ_n |±θ⟩ = ±|±θ⟩ and orthonormality.
      const plus = eigenstate(theta, 1)
      const minus = eigenstate(theta, -1)
      const opPlus = applyOp(op, plus)
      const opMinus = applyOp(op, minus)
      expect(opPlus[0][0]).toBeCloseTo(plus[0][0], 12)
      expect(opPlus[1][0]).toBeCloseTo(plus[1][0], 12)
      expect(opMinus[0][0]).toBeCloseTo(-minus[0][0], 12)
      expect(opMinus[1][0]).toBeCloseTo(-minus[1][0], 12)
      expect(cAbs2(innerProduct(plus, plus))).toBeCloseTo(1, 12)
      expect(cAbs2(innerProduct(minus, minus))).toBeCloseTo(1, 12)
      expect(cAbs2(innerProduct(plus, minus))).toBeCloseTo(0, 12)

      // Rank-1 projectors: Hermitian, idempotent, orthogonal, complete, trace 1.
      const pPlus = projector(theta, 1)
      const pMinus = projector(theta, -1)
      expectMatrixClose(matDagger(pPlus), pPlus)
      expectMatrixClose(matMul(pPlus, pPlus), pPlus)
      expectMatrixClose(matMul(pMinus, pMinus), pMinus)
      expectMatrixClose(matMul(pPlus, pMinus), [[[0, 0], [0, 0]], [[0, 0], [0, 0]]])
      expectMatrixClose(matAdd(pPlus, pMinus), IDENTITY2)
      expect(matTrace(pPlus)[0]).toBeCloseTo(1, 12)
      expect(matTrace(pMinus)[0]).toBeCloseTo(1, 12)
      const bv = blochVector(pPlus)
      const axis = blochAxis(theta)
      expect(bv[0]).toBeCloseTo(axis[0], 12)
      expect(bv[1]).toBeCloseTo(axis[1], 12)
      expect(bv[2]).toBeCloseTo(axis[2], 12)
    }

    // Spin-1/2 2π sign flip and 4π restoration.
    const u2pi = rotationY(2 * Math.PI)
    const u4pi = rotationY(4 * Math.PI)
    expectMatrixClose(u2pi, [[[-1, 0], [0, 0]], [[0, 0], [-1, 0]]])
    expectMatrixClose(u4pi, IDENTITY2)
  })

  it('reproduces all worked transmission probabilities, amplitudes and limiting cases', () => {
    // 1. Default worked case: θ = 90°, blocked, θ₃ = 180° (crossed).
    const peak = chainState({ theta: 90, mode: 0, theta3: 180 }, 0.85)
    expect(peak.p2Blocked).toBeCloseTo(0.5, 12)
    expect(peak.p3Given2Blocked).toBeCloseTo(0.5, 12)
    expect(peak.p3Blocked).toBeCloseTo(0.25, 12)
    expect(peak.p3Active).toBeCloseTo(0.25, 12)
    expect(peak.p3RejectedActive).toBeCloseTo(0.25, 12)
    expect(peak.p3Recombined).toBeCloseTo(0, 12)
    expect(peak.p3Incoherent).toBeCloseTo(0.5, 12)
    expect(peak.ampPlus).toBeCloseTo(0.5, 12)
    expect(peak.ampMinus).toBeCloseTo(-0.5, 12)
    expect(peak.ampSum).toBeCloseTo(0, 12)
    expect(peak.interferenceTerm).toBeCloseTo(-0.5, 12)
    expect(peak.waterfall.oven).toBe(1)
    expect(peak.waterfall.stage1).toBeCloseTo(0.5, 12)
    expect(peak.waterfall.stage2Blocked).toBeCloseTo(0.25, 12)
    expect(peak.waterfall.stage2Recombined).toBeCloseTo(0.5, 12)
    expect(peak.waterfall.stage3Blocked).toBeCloseTo(0.125, 12)
    expect(peak.waterfall.stage3Recombined).toBeCloseTo(0, 12)
    expect(peak.bloch1).toEqual([0, 0, 1])
    expect(peak.bloch2[0]).toBeCloseTo(1, 12)
    expect(peak.bloch2[2]).toBeCloseTo(0, 12)
    expect(peak.bloch3[2]).toBeCloseTo(-1, 12)

    // 2. Coherent recombination restores P₃ = 0 for EVERY θ at θ₃ = 180°.
    for (let deg = 0; deg <= 180; deg += 5) {
      const rec = chainState({ theta: deg, mode: 1, theta3: 180 }, 0.85)
      expect(rec.p2Active).toBeCloseTo(1, 12)
      expect(rec.p3Active).toBeCloseTo(0, 12)
      expect(rec.p3RejectedActive).toBeCloseTo(1, 12)
      expect(rec.ampPlus + rec.ampMinus).toBeCloseTo(0, 12)
      expect(rec.bloch2[0]).toBeCloseTo(0, 12)
      expect(rec.bloch2[2]).toBeCloseTo(1, 12)
      expect(rec.stage3Extinguished).toBe(true)
      // Closed-form ¼ sin² θ matches density-matrix blocked calculation identically.
      const analytic = 0.25 * Math.sin(deg * DEG) ** 2
      expect(rec.p3Blocked).toBeCloseTo(analytic, 12)
    }

    // 3. Intermediate tilt θ = 60°, blocked, θ₃ = 180°: 75% × 25% = 18.75% (9.375% of oven).
    const tilt60 = chainState({ theta: 60, mode: 0, theta3: 180 }, 0.85)
    expect(tilt60.p2Blocked).toBeCloseTo(0.75, 12)
    expect(tilt60.p3Given2Blocked).toBeCloseTo(0.25, 12)
    expect(tilt60.p3Blocked).toBeCloseTo(0.1875, 12)
    expect(tilt60.waterfall.stage3Blocked).toBeCloseTo(0.09375, 12)

    // 4. Limiting commuting cases θ = 0° and θ = 180° at θ₃ = 180°.
    const aligned0 = chainState({ theta: 0, mode: 0, theta3: 180 }, 0.85)
    expect(aligned0.p2Blocked).toBeCloseTo(1, 12)
    expect(aligned0.p3Blocked).toBeCloseTo(0, 12)
    expect(aligned0.stage2Extinguished).toBe(false)
    expect(aligned0.stage3Extinguished).toBe(true)

    const inverted180 = chainState({ theta: 180, mode: 0, theta3: 180 }, 0.85)
    expect(inverted180.p2Blocked).toBeCloseTo(0, 12)
    expect(inverted180.p3Blocked).toBeCloseTo(0, 12)
    expect(inverted180.stage2Extinguished).toBe(true)
    expect(inverted180.bloch2).toEqual([0, 0, 0])

    // 5. Parallel analysers θ₃ = 0° at θ = 90°: 25% blocked vs 100% recombined.
    const parallelBlocked = chainState({ theta: 90, mode: 0, theta3: 0 }, 0.85)
    expect(parallelBlocked.p3Blocked).toBeCloseTo(0.25, 12)
    expect(parallelBlocked.p3Recombined).toBeCloseTo(1, 12)
    expect(parallelBlocked.ampPlus).toBeCloseTo(0.5, 12)
    expect(parallelBlocked.ampMinus).toBeCloseTo(0.5, 12)
    expect(parallelBlocked.interferenceTerm).toBeCloseTo(0.5, 12)

    // 6. Destructive boost at θ = 90°, θ₃ = 120°: blocking RAISES transmission from 25.0% to 46.65%.
    const boost = chainState({ theta: 90, mode: 0, theta3: 120 }, 0.85)
    expect(boost.p3Blocked).toBeCloseTo((2 + Math.sqrt(3)) / 8, 12)
    expect(boost.p3Blocked).toBeCloseTo(0.466506350946, 10)
    expect(boost.p3Recombined).toBeCloseTo(0.25, 12)
    expect(boost.p3Blocked).toBeGreaterThan(boost.p3Recombined)
  })

  it('conserves probability and matches closed-form interference across all (θ, θ₃)', () => {
    for (const thetaDeg of [0, 25, 60, 90, 135, 180]) {
      for (const theta3Deg of [0, 40, 90, 120, 180]) {
        const theta = thetaDeg * DEG
        const theta3 = theta3Deg * DEG
        const state = chainState({ theta: thetaDeg, mode: 0, theta3: theta3Deg }, 0.5)
        expect(state.p2Blocked + state.p2Minus).toBeCloseTo(1, 12)
        expect(state.p3Active + state.p3RejectedActive).toBeCloseTo(state.p2Active, 12)
        expect(state.p3Blocked).toBeCloseTo(blockedTransmission(theta, theta3), 12)
        expect(state.p3Recombined).toBeCloseTo(recombinedTransmission(theta3), 12)
        expect(state.p3Recombined).toBeCloseTo(state.p3Incoherent + state.interferenceTerm, 12)
        expect(state.interferenceTerm).toBeCloseTo(-0.5 * Math.sin(theta) * Math.sin(theta3 - theta), 12)
        expect(state.ampSum).toBeCloseTo(Math.cos(theta3 / 2), 12)
        expect(state.ampSum * state.ampSum).toBeCloseTo(state.p3Recombined, 12)
      }
    }
  })

  it('verifies finite-difference slope and optimality peak at θ = 90°', () => {
    const h = 1e-6
    for (const deg of [15, 45, 60, 90, 135]) {
      const th = deg * DEG
      const fd = (blockedTransmission(th + h, Math.PI) - blockedTransmission(th - h, Math.PI)) / (2 * h)
      const exact = 0.25 * Math.sin(2 * th)
      expect(fd).toBeCloseTo(exact, 9)
    }
    const h2 = 1e-4
    const d2At90 = (
      blockedTransmission(Math.PI / 2 + h2, Math.PI)
      - 2 * blockedTransmission(Math.PI / 2, Math.PI)
      + blockedTransmission(Math.PI / 2 - h2, Math.PI)
    ) / (h2 * h2)
    expect(d2At90).toBeCloseTo(-0.5, 7)
  })

  it('links relative path phase Δφ to decoherence, purity and von Neumann entropy', () => {
    // At θ = 90°, θ₃ = 180°, P_rec(Δφ) = sin²(Δφ/2).
    for (const phi of [0, Math.PI / 4, Math.PI / 2, Math.PI, 1.7]) {
      expect(recombinedWithPhase(Math.PI / 2, Math.PI, phi)).toBeCloseTo(Math.sin(phi / 2) ** 2, 12)
    }

    // Averaging over uniform random path phase Δφ ∈ [0, 2π) yields the incoherent mixture exactly.
    const n = 64
    for (const [thetaDeg, theta3Deg] of [[60, 180], [90, 180], [90, 120], [45, 30]]) {
      let avg = 0
      for (let k = 0; k < n; k++) {
        avg += recombinedWithPhase(thetaDeg * DEG, theta3Deg * DEG, (2 * Math.PI * (k + 0.5)) / n)
      }
      avg /= n
      const state = chainState({ theta: thetaDeg, mode: 0, theta3: theta3Deg }, 0.85)
      expect(avg).toBeCloseTo(state.p3Incoherent, 12)
    }

    // Oven entropy = 1 bit (purity 0.5); Stage 1 pure = 0 bits (purity 1).
    expect(purity(OVEN_DENSITY)).toBeCloseTo(0.5, 12)
    expect(vonNeumannEntropyBits(OVEN_DENSITY)).toBeCloseTo(1, 12)
    const pi1 = projector(0, 1)
    expect(purity(pi1)).toBeCloseTo(1, 12)
    expect(vonNeumannEntropyBits(pi1)).toBeCloseTo(0, 12)

    // Incoherent measurement along x reduces |+z⟩ to maximally mixed ρ = ½I (purity 0.5, entropy 1 bit).
    const mid90 = chainState({ theta: 90, mode: 0, theta3: 180 }, 0.5)
    expect(mid90.purity2Incoherent).toBeCloseTo(0.5, 12)
    expect(mid90.entropy2IncoherentBits).toBeCloseTo(1, 12)
    expect(mid90.bloch2Incoherent[0]).toBeCloseTo(0, 12)
    expect(mid90.bloch2Incoherent[2]).toBeCloseTo(0, 12)

    // At θ = 60°: purity = cos⁴(30°) + sin⁴(30°) = 9/16 + 1/16 = 5/8 = 0.625.
    const mid60 = chainState({ theta: 60, mode: 0, theta3: 180 }, 0.5)
    expect(mid60.purity2Incoherent).toBeCloseTo(0.625, 12)
    expect(mid60.entropy2IncoherentBits).toBeCloseTo(-0.75 * Math.log2(0.75) - 0.25 * Math.log2(0.25), 12)
  })

  it('cross-checks the physical four-zone silver-107 trajectory against independent RK4 integration', () => {
    expect(AG_SPEED_MS).toBeCloseTo(480.87, 1)
    expect(AG_ACCEL_MS2).toBeCloseTo(25887.8, 0)
    expect(AG_QUARTER_TIME_S * 1e6).toBeCloseTo(41.59, 1)
    expect(AG_PEAK_DEFLECTION_M * 1e6).toBeCloseTo(44.78, 1)
    expect(AG_BEAM.ovenTempK).toBe(1000)

    const rkPlus = integrateFourZoneRk4(1, 400)
    const rkMinus = integrateFourZoneRk4(-1, 400)
    expect(rkPlus.rPeakM).toBeCloseTo(AG_PEAK_DEFLECTION_M, 10)
    expect(rkMinus.rPeakM).toBeCloseTo(-AG_PEAK_DEFLECTION_M, 10)
    expect(Math.abs(rkPlus.rEndM)).toBeLessThan(1e-12)
    expect(Math.abs(rkPlus.vEndMs)).toBeLessThan(1e-9)
    expect(Math.abs(rkMinus.rEndM)).toBeLessThan(1e-12)
    expect(Math.abs(rkMinus.vEndMs)).toBeLessThan(1e-9)

    // Finite-difference slope check and boundary conditions on recombinerProfile(u).
    expect(recombinerProfile(0)).toEqual({ displacement: 0, slope: 0 })
    expect(recombinerProfile(0.5)).toEqual({ displacement: 1, slope: 0 })
    expect(recombinerProfile(1)).toEqual({ displacement: 0, slope: 0 })
    const du = 1e-6
    for (const u of [0.1, 0.4, 0.5, 0.65, 0.9]) {
      const fd = (recombinerProfile(u + du).displacement - recombinerProfile(u - du).displacement) / (2 * du)
      expect(fd).toBeCloseTo(recombinerProfile(u).slope, 7)
    }
    // At zone transitions u = 0.25 and u = 0.75, f'' jumps sign so check C¹ continuity explicitly.
    for (const u of [0.25, 0.75]) {
      const leftSlope = recombinerProfile(u - 1e-12).slope
      const rightSlope = recombinerProfile(u + 1e-12).slope
      expect(leftSlope).toBeCloseTo(rightSlope, 9)
      const fd = (recombinerProfile(u + du).displacement - recombinerProfile(u - du).displacement) / (2 * du)
      expect(fd).toBeCloseTo(recombinerProfile(u).slope, 4)
    }

    // Curve sampler and axis norm sanity.
    const curve = transmissionCurve(180, 37)
    expect(curve).toHaveLength(37)
    expect(curve[18].thetaDeg).toBeCloseTo(90, 12)
    expect(curve[18].p2).toBeCloseTo(0.5, 12)
    expect(curve[18].p3Blocked).toBeCloseTo(0.25, 12)
    expect(curve[18].p3Recombined).toBeCloseTo(0, 12)
    const axis = blochAxis(60 * DEG)
    expect(Math.hypot(...axis)).toBeCloseTo(1, 12)
  })
})
