import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  BINARY_ENTROPY_RATIO, CENTROID, ISO_ENTROPY_LEVELS, LN3, SIMPLEX_NORMAL, TANGENT_U, TANGENT_V,
  expectedLogit, fisherMetric, freeEnergyGradient3D, freeEnergyTangentGradient, gibbsFunctional,
  heatCapacity, isoEntropyContours, isoScoreChord, jacobianSpectrum, klDivergence,
  log10TemperatureAt, logPartitionFreeEnergy, logitsFromControls, logitVariance, perplexity,
  runnerUpPeakTemperature, shannonEntropy, simplexState, softmax, softmaxJacobian, temperatureAt,
  trajectoryVelocityLog10T,
} from './softmax-temperature-simplex'

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

/** Deterministic Lehmer generator so simplex tests are identical on every run. */
function generator(seed: number) {
  let state = seed
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647 }
}

/** Sample a point uniformly on the simplex Δ² via −ln(U) exponential weights. */
function randomSimplexPoint(next: () => number): Vec3 {
  const e0 = -Math.log(Math.max(1e-12, next()))
  const e1 = -Math.log(Math.max(1e-12, next()))
  const e2 = -Math.log(Math.max(1e-12, next()))
  const s = e0 + e1 + e2
  return [e0 / s, e1 / s, e2 / s]
}

describe('Gibbs variational principle on Δ²', () => {
  it('attains Φ_T(z) = ⟨p(T), z⟩ + T·H(p(T)) and strictly beats every perturbed simplex point by exact T·D_KL(q ‖ p(T))', () => {
    const next = generator(17)
    const cases: { z: Vec3; T: number }[] = [
      { z: [2.0, 0.8, 0.0], T: 1.0 },
      { z: [2.0, 0.8, 0.0], T: 0.2 },
      { z: [2.0, 0.8, 0.0], T: 5.0 },
      { z: [2.1, 2.0, 0.0], T: 0.7 },
      { z: [4.8, 0.8, 0.0], T: 1.0 },
      { z: [0.0, -1.2, -2.0], T: 1.5 },
    ]
    for (const { z, T } of cases) {
      const p = softmax(z, T)
      expect(p[0] + p[1] + p[2]).toBeCloseTo(1, 13)
      const phi = logPartitionFreeEnergy(z, T)
      const fStar = gibbsFunctional(p, z, T)
      expect(fStar).toBeCloseTo(phi, 12)

      // 1. Test 80 random interior simplex points.
      for (let i = 0; i < 80; i++) {
        const q = randomSimplexPoint(next)
        const fq = gibbsFunctional(q, z, T)
        const expectedGap = T * klDivergence(q, p)
        expect(phi - fq).toBeCloseTo(expectedGap, 11)
        if (norm(sub(q, p)) > 1e-6) expect(fq).toBeLessThan(fStar)
      }

      // 2. Test explicit vertices and edge midpoints.
      const boundary: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5], CENTROID]
      for (const q of boundary) {
        const fq = gibbsFunctional(q, z, T)
        expect(phi - fq).toBeCloseTo(T * klDivergence(q, p), 11)
        if (norm(sub(q, p)) > 1e-6) expect(fq).toBeLessThan(fStar)
      }

      // 3. Test small tangent perturbations p(T) + ε v along TΔ².
      for (const eps of [-0.02, -0.005, 0.005, 0.02]) {
        for (const dir of [TANGENT_U, TANGENT_V]) {
          const q: Vec3 = [p[0] + eps * dir[0], p[1] + eps * dir[1], p[2] + eps * dir[2]]
          if (q[0] <= 1e-9 || q[1] <= 1e-9 || q[2] <= 1e-9) continue
          const fq = gibbsFunctional(q, z, T)
          expect(fq).toBeLessThan(fStar)
          expect(phi - fq).toBeCloseTo(T * klDivergence(q, p), 12)
        }
      }
    }
  })

  it('satisfies the KKT condition: ∇_p F_T(p(T)) is strictly normal to Δ² with zero tangent projection', () => {
    for (const T of [0.25, 1.0, 3.5, 10.0]) {
      const z: Vec3 = [2.0, 0.8, 0.0]
      const p = softmax(z, T)
      const phi = logPartitionFreeEnergy(z, T)
      const g3 = freeEnergyGradient3D(p, z, T)
      const gTan = freeEnergyTangentGradient(p, z, T)
      expect(norm(gTan)).toBeLessThan(1e-12)
      for (let i = 0; i < 3; i++) expect(g3[i]).toBeCloseTo(phi - T, 12)
      expect(Math.abs(dot(g3, TANGENT_U))).toBeLessThan(1e-12)
      expect(Math.abs(dot(g3, TANGENT_V))).toBeLessThan(1e-12)
    }
  })

  it('makes the iso-score chord pass through p(T) and lie tangent to the iso-entropy contour', () => {
    const z: Vec3 = [2.0, 0.8, 0.0]
    const p = softmax(z, 1.0)
    const chord = isoScoreChord(p, z)
    expect(chord).not.toBeNull()
    const [a, b] = chord!
    // Both endpoints lie on Δ² with the same expected score as p(T).
    expect(a[0] + a[1] + a[2]).toBeCloseTo(1, 13)
    expect(b[0] + b[1] + b[2]).toBeCloseTo(1, 13)
    expect(expectedLogit(a, z)).toBeCloseTo(expectedLogit(p, z), 12)
    expect(expectedLogit(b, z)).toBeCloseTo(expectedLogit(p, z), 12)
    // Tangent direction (b - a) is orthogonal to the entropy gradient −ln(p) in TΔ².
    const dir = sub(b, a)
    const gradH: Vec3 = [-Math.log(p[0]), -Math.log(p[1]), -Math.log(p[2])]
    expect(Math.abs(dot(dir, gradH))).toBeLessThan(1e-12)
  })
})

describe('shift invariance along (1, 1, 1)', () => {
  it('leaves p(T), entropy, perplexity and Jacobian invariant to machine precision while shifting Φ_T by exact c', () => {
    const base: Vec3 = [2.0, 0.8, 0.0]
    for (const T of [0.05, 0.1, 1.0, 10.0]) {
      const p0 = softmax(base, T)
      const h0 = shannonEntropy(p0)
      const phi0 = logPartitionFreeEnergy(base, T)
      const j0 = softmaxJacobian(p0, T)
      for (const c of [-1000, -10, -2, -0.5, 0.5, 2, 10, 1000]) {
        const shifted: Vec3 = [base[0] + c, base[1] + c, base[2] + c]
        const pc = softmax(shifted, T)
        const tol = Math.abs(c) <= 10 ? 1e-14 : 1e-12
        expect(norm(sub(pc, p0))).toBeLessThan(tol)
        expect(Math.abs(shannonEntropy(pc) - h0)).toBeLessThan(tol)
        expect(Math.abs(perplexity(pc) - perplexity(p0))).toBeLessThan(tol)
        expect(logPartitionFreeEnergy(shifted, T) - phi0).toBeCloseTo(c, 10)
        expect(expectedLogit(pc, shifted) - expectedLogit(p0, base)).toBeCloseTo(c, 10)
        const jc = softmaxJacobian(pc, T)
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
          expect(Math.abs(jc[i][j] - j0[i][j])).toBeLessThan(tol / T)
        }
      }
    }
  })
})

describe('exponential-family geodesic, Jacobian and Fisher information metric', () => {
  it('matches finite-difference derivatives ∂Φ/∂z = p, ∂p/∂z = (1/T)(diag(p) − p pᵀ), ∂Φ/∂T = H and dH/dT = Var/T³', () => {
    const z: Vec3 = [2.0, 0.8, 0.0]
    const h = 1e-6
    for (const T of [0.3, 1.0, 4.0]) {
      const p = softmax(z, T)
      const J = softmaxJacobian(p, T)
      for (let j = 0; j < 3; j++) {
        const zp: Vec3 = [z[0], z[1], z[2]]
        const zm: Vec3 = [z[0], z[1], z[2]]
        zp[j] += h
        zm[j] -= h
        const dPhi = (logPartitionFreeEnergy(zp, T) - logPartitionFreeEnergy(zm, T)) / (2 * h)
        expect(dPhi).toBeCloseTo(p[j], 8)
        const pp = softmax(zp, T), pm = softmax(zm, T)
        for (let i = 0; i < 3; i++) {
          const dpdz = (pp[i] - pm[i]) / (2 * h)
          expect(dpdz).toBeCloseTo(J[i][j], 7)
        }
      }
      // Temperature derivatives.
      const dT = 1e-6 * T
      const dPhiDT = (logPartitionFreeEnergy(z, T + dT) - logPartitionFreeEnergy(z, T - dT)) / (2 * dT)
      expect(dPhiDT).toBeCloseTo(shannonEntropy(p), 7)
      const dHdT = (shannonEntropy(softmax(z, T + dT)) - shannonEntropy(softmax(z, T - dT))) / (2 * dT)
      expect(dHdT).toBeCloseTo(logitVariance(p, z) / (T ** 3), 6)
      expect(T * dHdT).toBeCloseTo(heatCapacity(p, z, T), 6)
      // Trajectory velocity dp/d(log10 T).
      const dlt = 1e-6
      const lt = Math.log10(T)
      const pPlus = softmax(z, 10 ** (lt + dlt)), pMinus = softmax(z, 10 ** (lt - dlt))
      const velNum: Vec3 = [(pPlus[0] - pMinus[0]) / (2 * dlt), (pPlus[1] - pMinus[1]) / (2 * dlt), (pPlus[2] - pMinus[2]) / (2 * dlt)]
      const velAna = trajectoryVelocityLog10T(p, z, T)
      expect(norm(sub(velNum, velAna))).toBeLessThan(1e-7)
    }
  })

  it('has exact Fisher matrix I_z = E[(∇_z ln p)(∇_z ln p)ᵀ] = (1/T)J and exact spectrum on TΔ²', () => {
    const z: Vec3 = [2.0, 0.8, 0.0]
    for (const T of [0.4, 1.0, 3.0]) {
      const p = softmax(z, T)
      const J = softmaxJacobian(p, T)
      const Iz = fisherMetric(p, T)
      // Direct outer-product score covariance E_p[(∇_z ln p_k)(∇_z ln p_k)ᵀ].
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        let sum = 0
        for (let k = 0; k < 3; k++) {
          const scoreI = ((k === i ? 1 : 0) - p[i]) / T
          const scoreJ = ((k === j ? 1 : 0) - p[j]) / T
          sum += p[k] * scoreI * scoreJ
        }
        expect(Iz[i][j]).toBeCloseTo(sum, 12)
      }
      // Spectrum checks: J (1,1,1) = 0, J axis_k = lambda_k axis_k, sum & product identities.
      const spec = jacobianSpectrum(p, T)
      const J1: Vec3 = [dot(J[0], [1, 1, 1]), dot(J[1], [1, 1, 1]), dot(J[2], [1, 1, 1])]
      expect(norm(J1)).toBeLessThan(1e-13)
      expect(spec.lambda0).toBe(0)
      expect(spec.lambda1).toBeGreaterThanOrEqual(spec.lambda2)
      expect(spec.lambda1 + spec.lambda2).toBeCloseTo((1 - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2)) / T, 12)
      expect(spec.lambda1 * spec.lambda2).toBeCloseTo((3 * p[0] * p[1] * p[2]) / (T * T), 12)
      const Jv1: Vec3 = [dot(J[0], spec.axis1), dot(J[1], spec.axis1), dot(J[2], spec.axis1)]
      const Jv2: Vec3 = [dot(J[0], spec.axis2), dot(J[1], spec.axis2), dot(J[2], spec.axis2)]
      expect(norm(sub(Jv1, spec.axis1.map(v => v * spec.lambda1) as Vec3))).toBeLessThan(1e-12)
      expect(norm(sub(Jv2, spec.axis2.map(v => v * spec.lambda2) as Vec3))).toBeLessThan(1e-12)
      expect(Math.abs(dot(spec.axis1, SIMPLEX_NORMAL))).toBeLessThan(1e-12)
      expect(Math.abs(dot(spec.axis1, spec.axis2))).toBeLessThan(1e-12)
    }
  })

  it('traces an e-geodesic straight in centred log-probabilities, from corner e₁ to centroid (1/3,1/3,1/3)', () => {
    const z: Vec3 = [2.0, 0.8, 0.0]
    const zMean = (z[0] + z[1] + z[2]) / 3
    const zCentred: Vec3 = [z[0] - zMean, z[1] - zMean, z[2] - zMean]
    let prevH = -1
    for (let lt = -1.3; lt <= 1.3; lt += 0.1) {
      const T = 10 ** lt
      const p = softmax(z, T)
      const h = shannonEntropy(p)
      expect(h).toBeGreaterThanOrEqual(prevH - 1e-14)
      prevH = h
      if (p[2] > 1e-12) {
        const lnp: Vec3 = [Math.log(p[0]), Math.log(p[1]), Math.log(p[2])]
        const lnpMean = (lnp[0] + lnp[1] + lnp[2]) / 3
        for (let i = 0; i < 3; i++) {
          expect(lnp[i] - lnpMean).toBeCloseTo(zCentred[i] / T, 11)
        }
      }
    }
    // Cold and hot limits.
    const cold = softmax(z, 0.02)
    expect(cold[0]).toBeCloseTo(1, 10)
    expect(perplexity(cold)).toBeCloseTo(1, 9)
    const hot = softmax(z, 1000)
    expect(norm(sub(hot, CENTROID))).toBeLessThan(1e-3)
    expect(perplexity(hot)).toBeCloseTo(3, 5)
    // Straight Euclidean median iff gap2 = 0.
    for (const T of [0.2, 0.5, 1.0, 4.0]) {
      const sym = softmax([1.2, 0, 0], T)
      expect(sym[1]).toBeCloseTo(sym[2], 14)
    }
  })

  it('finds the exact non-monotonic runner-up peak T_peak = (z₁ − z₃) / ln((z₂ − z₃)/(z₁ − z₂)) iff gap2 > gap1', () => {
    // Default gap1 = 1.2 > gap2 = 0.8 has no interior peak.
    expect(runnerUpPeakTemperature(1.2, 0.8)).toBeNull()
    // Near-tie preset gap1 = 0.1, gap2 = 2.0: peak at 2.1 / ln(20) ≈ 0.7010 with p₂ ≈ 0.4523.
    const peak = runnerUpPeakTemperature(0.1, 2.0)
    expect(peak).not.toBeNull()
    expect(peak!.T).toBeCloseTo(2.1 / Math.log(20), 12)
    expect(peak!.T).toBeCloseTo(0.701, 3)
    expect(peak!.p[0]).toBeCloseTo(0.5216, 4)
    expect(peak!.p[1]).toBeCloseTo(0.4523, 4)
    expect(peak!.p[2]).toBeCloseTo(0.0261, 4)
    // Stationarity condition ⟨p(T_peak), z⟩ = z₂.
    expect(expectedLogit(peak!.p, [2.1, 2.0, 0])).toBeCloseTo(2.0, 12)
    // Strictly beats neighbouring temperatures on both sides.
    expect(softmax([2.1, 2.0, 0], peak!.T - 0.02)[1]).toBeLessThan(peak!.p[1])
    expect(softmax([2.1, 2.0, 0], peak!.T + 0.02)[1]).toBeLessThan(peak!.p[1])
  })
})

describe('iso-entropy contours on Δ²', () => {
  it('returns 1 closed loop above ln(2)/ln(3) and 3 open corner arcs below it, exact to 1e-11', () => {
    for (const level of ISO_ENTROPY_LEVELS) {
      const curves = isoEntropyContours(level, 48)
      if (level >= BINARY_ENTROPY_RATIO - 1e-12) {
        expect(curves).toHaveLength(1)
        expect(norm(sub(curves[0][0], curves[0][curves[0].length - 1]))).toBeLessThan(1e-12)
      } else {
        expect(curves).toHaveLength(3)
      }
      for (const curve of curves) {
        for (const pt of curve) {
          expect(pt[0]).toBeGreaterThanOrEqual(-1e-12)
          expect(pt[1]).toBeGreaterThanOrEqual(-1e-12)
          expect(pt[2]).toBeGreaterThanOrEqual(-1e-12)
          expect(pt[0] + pt[1] + pt[2]).toBeCloseTo(1, 12)
          expect(Math.abs(shannonEntropy(pt) / LN3 - level)).toBeLessThan(1e-10)
        }
      }
    }
  })
})

describe('worked essay numbers and state caching', () => {
  it('reproduces every worked number quoted in the essay and caches repeated calls', () => {
    expect(log10TemperatureAt(0)).toBe(-1)
    expect(log10TemperatureAt(0.5)).toBe(0)
    expect(log10TemperatureAt(1)).toBe(1)
    expect(temperatureAt(0)).toBeCloseTo(0.1, 12)
    expect(temperatureAt(0.5)).toBeCloseTo(1.0, 12)
    expect(temperatureAt(1)).toBeCloseTo(10.0, 12)

    // Default worked state: gap1 = 1.2, gap2 = 0.8, shift = 0, T = 1.0.
    const def = simplexState({ gap1: 1.2, gap2: 0.8, shift: 0 }, 0.5)
    expect(simplexState({ gap1: 1.2, gap2: 0.8, shift: 0 }, 0.5)).toBe(def)
    expect(def.logits).toEqual([2.0, 0.8, 0.0])
    expect(def.p[0]).toBeCloseTo(0.6961, 4)
    expect(def.p[1]).toBeCloseTo(0.2097, 4)
    expect(def.p[2]).toBeCloseTo(0.0942, 4)
    expect(def.entropy).toBeCloseTo(0.8023, 4)
    expect(def.normalisedEntropy).toBeCloseTo(0.7302, 4)
    expect(def.perplexity).toBeCloseTo(2.231, 3)
    expect(def.freeEnergy).toBeCloseTo(2.3622, 4)
    expect(def.expectedScore).toBeCloseTo(1.5600, 4)
    expect(def.spectrum.lambda1).toBeCloseTo(0.3419, 4)
    expect(def.spectrum.lambda2).toBeCloseTo(0.1206, 4)

    // Cold stop (T = 0.1) and hot stop (T = 10).
    const cold = simplexState({ gap1: 1.2, gap2: 0.8, shift: 0 }, 0)
    expect(cold.p[0]).toBeCloseTo(1.0, 4)
    expect(cold.perplexity).toBeCloseTo(1.00, 2)
    expect(cold.freeEnergy).toBeCloseTo(2.000, 3)

    const hot = simplexState({ gap1: 1.2, gap2: 0.8, shift: 0 }, 1)
    expect(hot.p[0]).toBeCloseTo(0.3696, 4)
    expect(hot.p[1]).toBeCloseTo(0.3278, 4)
    expect(hot.p[2]).toBeCloseTo(0.3026, 4)
    expect(hot.normalisedEntropy).toBeCloseTo(0.9969, 4)
    expect(hot.perplexity).toBeCloseTo(2.990, 3)
    expect(hot.freeEnergy).toBeCloseTo(11.9534, 4)

    // End of first slider: gap1 = 4.0, gap2 = 0.8, shift = 0, T = 1.0.
    const wide = simplexState({ gap1: 4.0, gap2: 0.8, shift: 0 }, 0.5)
    expect(wide.p[0]).toBeCloseTo(0.9741, 4)
    expect(wide.p[1]).toBeCloseTo(0.0178, 4)
    expect(wide.p[2]).toBeCloseTo(0.0080, 4)
    expect(wide.normalisedEntropy).toBeCloseTo(0.1238, 4)
    expect(wide.perplexity).toBeCloseTo(1.146, 3)
    expect(wide.freeEnergy).toBeCloseTo(4.8262, 4)

    // Dominant margin preset: gap1 = 3.6, gap2 = 0.4, shift = 0, T = 1.0.
    const dom = simplexState({ gap1: 3.6, gap2: 0.4, shift: 0 }, 0.5)
    expect(dom.p[0]).toBeCloseTo(0.9564, 4)
    expect(dom.p[1]).toBeCloseTo(0.0261, 4)
    expect(dom.p[2]).toBeCloseTo(0.0175, 4)
    expect(dom.perplexity).toBeCloseTo(1.232, 3)
    expect(dom.freeEnergy).toBeCloseTo(4.0446, 4)
    expect(dom.spectrum.lambda1).toBeCloseTo(0.0638, 4)
    expect(dom.spectrum.lambda2).toBeCloseTo(0.0206, 4)

    // Near-tie preset: gap1 = 0.1, gap2 = 2.0, shift = 0, T = 1.0.
    const tie = simplexState({ gap1: 0.1, gap2: 2.0, shift: 0 }, 0.5)
    expect(tie.p[0]).toBeCloseTo(0.4933, 4)
    expect(tie.p[1]).toBeCloseTo(0.4463, 4)
    expect(tie.p[2]).toBeCloseTo(0.0604, 4)
    expect(tie.perplexity).toBeCloseTo(2.407, 3)
    expect(tie.freeEnergy).toBeCloseTo(2.8067, 4)

    // Shifted +2 preset: exact invariance of p, H, perplexity; Φ_T shifted by +2.
    const shifted = simplexState({ gap1: 1.2, gap2: 0.8, shift: 2 }, 0.5)
    expect(logitsFromControls(shifted.controls)).toEqual([4.0, 2.8, 2.0])
    expect(norm(sub(shifted.p, def.p))).toBeLessThan(1e-14)
    expect(shifted.freeEnergy - def.freeEnergy).toBeCloseTo(2.0, 12)
    expect(shifted.expectedScore - def.expectedScore).toBeCloseTo(2.0, 12)
  })
})
