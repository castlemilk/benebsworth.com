/**
 * Exact 3×3 MIMO channel SVD eigenchannels and Shannon water-filling power allocation.
 *
 * Conventions and units.
 * - Narrowband 3×3 baseband channel y = H(ρ) x + n with real deterministic channel matrix
 *   H(ρ) ∈ ℝ^{3×3} and circularly symmetric complex AWGN n ~ CN(0, N_0 I_3). Capacities are
 *   spectral efficiencies per complex channel use, in bits/s/Hz.
 * - Fixed deterministic rich-scattering matrix H_0 (det H_0 = 0.557 > 0), modulated by symmetric
 *   exponential Kronecker antenna correlation R(ρ)_{ij} = ρ^{|i−j|} for ρ ∈ [0, 0.99]:
 *       H_raw(ρ) = R(ρ)^{1/2} H_0 R(ρ)^{1/2},   H(ρ) = (3 / ‖H_raw(ρ)‖_F) H_raw(ρ).
 *   Normalising ‖H(ρ)‖_F² = σ₁² + σ₂² + σ₃² = N_r N_t = 9 keeps the mean per-link gain at 1,
 *   matching the single-antenna SISO reference |h|² = 1 with C_SISO = log₂(1 + SNR).
 * - Total transmit power is normalised to P_tot = 1 with N_0 = 1 / SNR and SNR = 10^{SNR_dB / 10}.
 *   Water-filling solves P_i = max(0, μ − N_0 / σ_i²) with ∑ P_i = 1, or equivalently in
 *   noise-normalised units P_i / N_0 = max(0, μ/N_0 − 1/σ_i²) summing to SNR.
 * - SVD H = U Σ Vᵀ is computed via symmetric Jacobi eigendecomposition of Hᵀ H with singular
 *   values ordered σ₁ ≥ σ₂ ≥ σ₃ > 0. Because det R(ρ)^{1/2} > 0 and det H_0 > 0, det H(ρ) > 0
 *   everywhere, so U, V ∈ SO(3) (det U = det V = +1) with continuous sign orientation across ρ.
 */
import type { Vec3 } from '../types'

export type Mat3 = [Vec3, Vec3, Vec3]
export type AllocationRule = 0 | 1

export type Svd3 = {
  /** Ordered singular values σ₁ ≥ σ₂ ≥ σ₃ > 0. */
  sigma: Vec3
  /** Left singular vectors as columns of U ∈ SO(3). */
  U: Mat3
  /** Right singular vectors as columns of V ∈ SO(3). */
  V: Mat3
  /** Columns u₁, u₂, u₃ extracted for convenience. */
  uCols: [Vec3, Vec3, Vec3]
  /** Columns v₁, v₂, v₃ extracted for convenience. */
  vCols: [Vec3, Vec3, Vec3]
  /** Condition number κ₂(H) = σ₁ / σ₃. */
  conditionNumber: number
  /** Determinant det(H) = σ₁ σ₂ σ₃. */
  determinant: number
}

export type WaterFillingResult = {
  /** Optimal power fractions P_i / P_tot summing to 1. */
  powers: Vec3
  /** Optimal water level μ in units of P_tot = 1. */
  mu: number
  /** Equivalent noise-normalised water level μ / N_0 = μ · SNR. */
  muNoise: number
  /** Channel noise floors 1 / σ_i² (in units of N_0). */
  noiseFloors: Vec3
  /** Per-mode received SNR_i = P_i σ_i² / N_0. */
  modeSnrs: Vec3
  /** Per-mode capacity log₂(1 + SNR_i) in bits/s/Hz. */
  modeCapacities: Vec3
  /** Total water-filling capacity ∑ log₂(1 + P_i σ_i² / N_0) in bits/s/Hz. */
  capacity: number
  /** Number of eigenchannels receiving strictly positive power (1, 2 or 3). */
  activeModes: 1 | 2 | 3
}

export type EqualPowerResult = {
  powers: Vec3
  modeSnrs: Vec3
  modeCapacities: Vec3
  capacity: number
}

export type ModeThresholds = {
  /** Linear SNR above which mode 2 turns on: 1/σ₂² − 1/σ₁². */
  snr2Lin: number
  /** Threshold for mode 2 in dB. */
  snr2Db: number
  /** Linear SNR above which mode 3 turns on: 2/σ₃² − 1/σ₁² − 1/σ₂². */
  snr3Lin: number
  /** Threshold for mode 3 in dB. */
  snr3Db: number
}

export type CapacityCurvePoint = {
  snrDb: number
  snrLin: number
  wf: number
  eq: number
  siso: number
  activeModes: 1 | 2 | 3
}

export type MimoParams = {
  snrDb: number
  rho: number
  allocation?: number
}

export type MimoState = {
  snrDb: number
  snrLin: number
  noiseVariance: number
  noiseRadius: number
  rho: number
  allocation: AllocationRule
  H: Mat3
  svd: Svd3
  thresholds: ModeThresholds
  wf: WaterFillingResult
  eq: EqualPowerResult
  sisoCapacity: number
  /** Active power fractions under the chosen rule (water-filling or equal power). */
  activePowers: Vec3
  /** Active capacity in bits/s/Hz under the chosen rule. */
  activeCapacity: number
  /** Per-mode capacity under the chosen rule. */
  activeModeCapacities: Vec3
  /** Capacity vs SNR sweep across [−5, 25] dB for the active correlation ρ. */
  curve: CapacityCurvePoint[]
}

/** Fixed deterministic rich-scattering 3×3 matrix with det(H_0) = 0.557 > 0. */
export const H0_SCATTER: Mat3 = [
  [1.3, 0.4, -0.2],
  [0.4, 1.1, -0.3],
  [-0.1, 0.6, 0.3],
]

export const FROBENIUS_SQ_TARGET = 9
export const SNR_MIN_DB = -5
export const SNR_MAX_DB = 25
export const RHO_MIN = 0
export const RHO_MAX = 0.99

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

export const dbToLinear = (snrDb: number) => 10 ** (snrDb / 10)
export const linearToDb = (snrLin: number) => 10 * Math.log10(snrLin)

export const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export const norm3 = (v: Vec3) => Math.hypot(v[0], v[1], v[2])

export function unit3(v: Vec3): Vec3 {
  const len = norm3(v)
  return len > 1e-15 ? [v[0] / len, v[1] / len, v[2] / len] : [1, 0, 0]
}

export function transpose3(M: Mat3): Mat3 {
  return [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ]
}

export function matMul3(A: Mat3, B: Mat3): Mat3 {
  const out: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]
    }
  }
  return out
}

export function matVec3(M: Mat3, x: Vec3): Vec3 {
  return [
    M[0][0] * x[0] + M[0][1] * x[1] + M[0][2] * x[2],
    M[1][0] * x[0] + M[1][1] * x[1] + M[1][2] * x[2],
    M[2][0] * x[0] + M[2][1] * x[1] + M[2][2] * x[2],
  ]
}

export function det3(M: Mat3): number {
  return (
    M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
    M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
    M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0])
  )
}

export function frobeniusNormSq(M: Mat3): number {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) sum += M[i][j] * M[i][j]
  }
  return sum
}

/**
 * Exact symmetric 3×3 eigendecomposition M = Q diag(λ₁, λ₂, λ₃) Qᵀ via cyclic Jacobi rotations.
 * Eigenvalues are returned in descending order λ₁ ≥ λ₂ ≥ λ₃ with orthogonal eigenvector columns.
 */
export function jacobiSymmetric3(M: Mat3): { values: Vec3; vectors: Mat3 } {
  const A: Mat3 = [[...M[0]], [...M[1]], [...M[2]]]
  const V: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

  for (let iter = 0; iter < 60; iter++) {
    let p = 0
    let q = 1
    let maxOff = Math.abs(A[0][1])
    if (Math.abs(A[0][2]) > maxOff) { p = 0; q = 2; maxOff = Math.abs(A[0][2]) }
    if (Math.abs(A[1][2]) > maxOff) { p = 1; q = 2; maxOff = Math.abs(A[1][2]) }
    if (maxOff < 1e-15) break

    const app = A[p][p]
    const aqq = A[q][q]
    const apq = A[p][q]
    const tau = (aqq - app) / (2 * apq)
    const t = tau >= 0 ? 1 / (tau + Math.hypot(1, tau)) : -1 / (-tau + Math.hypot(1, tau))
    const c = 1 / Math.hypot(1, t)
    const s = t * c

    A[p][p] = app - t * apq
    A[q][q] = aqq + t * apq
    A[p][q] = 0
    A[q][p] = 0

    for (let k = 0; k < 3; k++) {
      if (k === p || k === q) continue
      const akp = A[k][p]
      const akq = A[k][q]
      const newP = c * akp - s * akq
      const newQ = s * akp + c * akq
      A[k][p] = newP
      A[p][k] = newP
      A[k][q] = newQ
      A[q][k] = newQ
    }
    for (let k = 0; k < 3; k++) {
      const vkp = V[k][p]
      const vkq = V[k][q]
      V[k][p] = c * vkp - s * vkq
      V[k][q] = s * vkp + c * vkq
    }
  }

  const order = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a])
  const values: Vec3 = [A[order[0]][order[0]], A[order[1]][order[1]], A[order[2]][order[2]]]
  const vectors: Mat3 = [
    [V[0][order[0]], V[0][order[1]], V[0][order[2]]],
    [V[1][order[0]], V[1][order[1]], V[1][order[2]]],
    [V[2][order[0]], V[2][order[1]], V[2][order[2]]],
  ]
  return { values, vectors }
}

/** Exponential spatial correlation matrix R(ρ)_{ij} = ρ^{|i−j|} for a 3-element linear array. */
export function correlationMatrix(rho: number): Mat3 {
  const r = clamp(rho, RHO_MIN, RHO_MAX)
  const r2 = r * r
  return [
    [1, r, r2],
    [r, 1, r],
    [r2, r, 1],
  ]
}

/** Exact symmetric positive-definite square root R(ρ)^{1/2} = Q Λ^{1/2} Qᵀ. */
export function correlationSqrt(rho: number): Mat3 {
  const R = correlationMatrix(rho)
  const { values, vectors } = jacobiSymmetric3(R)
  const s0 = Math.sqrt(Math.max(0, values[0]))
  const s1 = Math.sqrt(Math.max(0, values[1]))
  const s2 = Math.sqrt(Math.max(0, values[2]))
  const scaled: Mat3 = [
    [vectors[0][0] * s0, vectors[0][1] * s1, vectors[0][2] * s2],
    [vectors[1][0] * s0, vectors[1][1] * s1, vectors[1][2] * s2],
    [vectors[2][0] * s0, vectors[2][1] * s1, vectors[2][2] * s2],
  ]
  return matMul3(scaled, transpose3(vectors))
}

/**
 * Kronecker-correlated 3×3 MIMO channel H(ρ) = R(ρ)^{1/2} H_0 R(ρ)^{1/2},
 * Frobenius-normalised so ‖H(ρ)‖_F² = 9.
 */
export function channelMatrix(rho: number): Mat3 {
  const rSqrt = correlationSqrt(rho)
  const raw = matMul3(matMul3(rSqrt, H0_SCATTER), rSqrt)
  const scale = Math.sqrt(FROBENIUS_SQ_TARGET / frobeniusNormSq(raw))
  return [
    [raw[0][0] * scale, raw[0][1] * scale, raw[0][2] * scale],
    [raw[1][0] * scale, raw[1][1] * scale, raw[1][2] * scale],
    [raw[2][0] * scale, raw[2][1] * scale, raw[2][2] * scale],
  ]
}

/**
 * Exact 3×3 SVD H = U Σ Vᵀ from the symmetric Jacobi eigendecomposition of Hᵀ H.
 * Sign convention ensures det(V) = +1 and smooth orientation across ρ ∈ [0, 0.99];
 * for det(H) > 0, setting u₃ = u₁ × u₂ guarantees det(U) = +1 and machine-precision
 * orthogonality even when σ₃ ≪ σ₁ near ρ = 0.99.
 */
export function svd3(H: Mat3): Svd3 {
  const gram = matMul3(transpose3(H), H)
  const { values, vectors } = jacobiSymmetric3(gram)
  const sigma: Vec3 = [
    Math.sqrt(Math.max(0, values[0])),
    Math.sqrt(Math.max(0, values[1])),
    Math.sqrt(Math.max(0, values[2])),
  ]

  let v1: Vec3 = [vectors[0][0], vectors[1][0], vectors[2][0]]
  let v2: Vec3 = [vectors[0][1], vectors[1][1], vectors[2][1]]
  // Continuous sign choice across ρ ∈ [0, 0.99]: anchor v1 along +(1,1,1) and v2 along +e2.
  if (v1[0] + v1[1] + v1[2] < 0) v1 = [-v1[0], -v1[1], -v1[2]]
  if (v2[1] < 0) v2 = [-v2[0], -v2[1], -v2[2]]
  const v3 = unit3(cross3(v1, v2))

  const hv1 = matVec3(H, v1)
  const u1 = unit3(hv1)
  const hv2 = matVec3(H, v2)
  // Re-orthogonalise u2 against u1 to protect accuracy at high correlation ρ → 0.99.
  const proj = dot3(u1, hv2)
  const u2 = unit3([hv2[0] - proj * u1[0], hv2[1] - proj * u1[1], hv2[2] - proj * u1[2]])
  const detH = det3(H)
  const rawU3 = cross3(u1, u2)
  const u3: Vec3 = detH >= 0 ? rawU3 : [-rawU3[0], -rawU3[1], -rawU3[2]]

  const U: Mat3 = [
    [u1[0], u2[0], u3[0]],
    [u1[1], u2[1], u3[1]],
    [u1[2], u2[2], u3[2]],
  ]
  const V: Mat3 = [
    [v1[0], v2[0], v3[0]],
    [v1[1], v2[1], v3[1]],
    [v1[2], v2[2], v3[2]],
  ]

  return {
    sigma,
    U,
    V,
    uCols: [u1, u2, u3],
    vCols: [v1, v2, v3],
    conditionNumber: sigma[2] > 0 ? sigma[0] / sigma[2] : Infinity,
    determinant: detH,
  }
}

/** Single-antenna AWGN capacity C_SISO = log₂(1 + SNR) in bits/s/Hz. */
export const sisoCapacity = (snrLin: number) => Math.log2(1 + snrLin)

/** Exact linear and dB SNR thresholds where water-filling activates modes 2 and 3. */
export function modeThresholds(sigma: Vec3): ModeThresholds {
  const f1 = 1 / (sigma[0] * sigma[0])
  const f2 = 1 / (sigma[1] * sigma[1])
  const f3 = 1 / (sigma[2] * sigma[2])
  const snr2Lin = Math.max(0, f2 - f1)
  const snr3Lin = Math.max(snr2Lin, 2 * f3 - f1 - f2)
  return {
    snr2Lin,
    snr2Db: snr2Lin > 0 ? linearToDb(snr2Lin) : -Infinity,
    snr3Lin,
    snr3Db: snr3Lin > 0 ? linearToDb(snr3Lin) : -Infinity,
  }
}

/**
 * Exact KKT water-filling solution for 3 parallel Gaussian eigenchannels:
 *   P_i = max(0, μ − N_0 / σ_i²),   ∑ P_i = P_tot = 1,   N_0 = 1 / SNR.
 */
export function waterFilling(sigma: Vec3, snrLin: number): WaterFillingResult {
  const n0 = 1 / snrLin
  const noiseFloors: Vec3 = [1 / (sigma[0] * sigma[0]), 1 / (sigma[1] * sigma[1]), 1 / (sigma[2] * sigma[2])]
  const scaledFloors: Vec3 = [n0 * noiseFloors[0], n0 * noiseFloors[1], n0 * noiseFloors[2]]

  let activeModes: 1 | 2 | 3 = 1
  let mu = 1 + scaledFloors[0]

  for (const m of [3, 2, 1] as const) {
    let floorSum = 0
    for (let i = 0; i < m; i++) floorSum += scaledFloors[i]
    const candidate = (1 + floorSum) / m
    const positive = scaledFloors.slice(0, m).every(floor => candidate > floor)
    const inactiveBelow = m === 3 || candidate <= scaledFloors[m]
    if (positive && inactiveBelow) {
      activeModes = m
      mu = candidate
      break
    }
  }

  const powers: Vec3 = [
    activeModes >= 1 ? Math.max(0, mu - scaledFloors[0]) : 0,
    activeModes >= 2 ? Math.max(0, mu - scaledFloors[1]) : 0,
    activeModes >= 3 ? Math.max(0, mu - scaledFloors[2]) : 0,
  ]
  const modeSnrs: Vec3 = [
    powers[0] * sigma[0] * sigma[0] * snrLin,
    powers[1] * sigma[1] * sigma[1] * snrLin,
    powers[2] * sigma[2] * sigma[2] * snrLin,
  ]
  const modeCapacities: Vec3 = [
    Math.log2(1 + modeSnrs[0]),
    Math.log2(1 + modeSnrs[1]),
    Math.log2(1 + modeSnrs[2]),
  ]

  return {
    powers,
    mu,
    muNoise: mu * snrLin,
    noiseFloors,
    modeSnrs,
    modeCapacities,
    capacity: modeCapacities[0] + modeCapacities[1] + modeCapacities[2],
    activeModes,
  }
}

/** Uninformed equal-power MIMO allocation P_i = P_tot / 3. */
export function equalPowerAllocation(sigma: Vec3, snrLin: number): EqualPowerResult {
  const powers: Vec3 = [1 / 3, 1 / 3, 1 / 3]
  const modeSnrs: Vec3 = [
    (sigma[0] * sigma[0] * snrLin) / 3,
    (sigma[1] * sigma[1] * snrLin) / 3,
    (sigma[2] * sigma[2] * snrLin) / 3,
  ]
  const modeCapacities: Vec3 = [
    Math.log2(1 + modeSnrs[0]),
    Math.log2(1 + modeSnrs[1]),
    Math.log2(1 + modeSnrs[2]),
  ]
  return {
    powers,
    modeSnrs,
    modeCapacities,
    capacity: modeCapacities[0] + modeCapacities[1] + modeCapacities[2],
  }
}

/** Capacity vs SNR sweep from −5 dB to 25 dB (step 0.5 dB) for a fixed singular-value spectrum. */
export function capacityCurve(sigma: Vec3): CapacityCurvePoint[] {
  const points: CapacityCurvePoint[] = []
  for (let i = 0; i <= 60; i++) {
    const snrDb = SNR_MIN_DB + 0.5 * i
    const snrLin = dbToLinear(snrDb)
    const wf = waterFilling(sigma, snrLin)
    const eq = equalPowerAllocation(sigma, snrLin)
    points.push({
      snrDb,
      snrLin,
      wf: wf.capacity,
      eq: eq.capacity,
      siso: sisoCapacity(snrLin),
      activeModes: wf.activeModes,
    })
  }
  return points
}

/** Principal axis-angle logarithm of a proper rotation R ∈ SO(3). */
export function rotationLog(R: Mat3): { axis: Vec3; angle: number } {
  const trace = R[0][0] + R[1][1] + R[2][2]
  const cosTheta = clamp((trace - 1) / 2, -1, 1)
  const angle = Math.acos(cosTheta)
  if (angle < 1e-8) return { axis: [0, 0, 1], angle: 0 }
  if (Math.PI - angle > 1e-4) {
    const k = 1 / (2 * Math.sin(angle))
    return {
      axis: unit3([(R[2][1] - R[1][2]) * k, (R[0][2] - R[2][0]) * k, (R[1][0] - R[0][1]) * k]),
      angle,
    }
  }
  // Angle near π: extract axis from the dominant column of (R + I) / 2.
  const d0 = (R[0][0] + 1) / 2
  const d1 = (R[1][1] + 1) / 2
  const d2 = (R[2][2] + 1) / 2
  if (d0 >= d1 && d0 >= d2) return { axis: unit3([R[0][0] + 1, R[1][0], R[2][0]]), angle }
  if (d1 >= d2) return { axis: unit3([R[0][1], R[1][1] + 1, R[2][1]]), angle }
  return { axis: unit3([R[0][2], R[1][2], R[2][2] + 1]), angle }
}

/** Rodrigues exponential map exp(t θ [a]_×) ∈ SO(3). */
export function rotationExp(axis: Vec3, angle: number): Mat3 {
  const [x, y, z] = unit3(axis)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const t = 1 - c
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ]
}

const smoothstep = (u: number) => {
  const t = clamp(u, 0, 1)
  return t * t * (3 - 2 * t)
}

export type SvdStage = {
  /** Linear transform M(fraction) interpolating I → Vᵀ → Σ Vᵀ → U Σ Vᵀ = H. */
  matrix: Mat3
  /** Current ellipsoid semi-axes (1, 1, 1 at transmit sphere → σ₁, σ₂, σ₃ after stretch). */
  semiAxes: Vec3
  /** Current orientation of the three singular basis unit vectors. */
  axes: [Vec3, Vec3, Vec3]
  /** Blend factor in [0, 1] for displaying the receive-stage power allocation and noise sphere. */
  receiveBlend: number
  /** Short stage label for readouts. */
  stageName: string
}

export const STOP_TRANSMIT = 0
export const STOP_ALIGN = 0.35
export const STOP_STRETCH = 0.7
export const STOP_RECEIVE = 1

/**
 * Exact 3-stage geometric SVD homotopy along the timeline fraction ∈ [0, 1]:
 *   [0.00, 0.35]: rotate transmit sphere by Vᵀ ∈ SO(3) to align input eigenmodes;
 *   [0.35, 0.70]: stretch along canonical axes by Σ = diag(σ₁, σ₂, σ₃);
 *   [0.70, 1.00]: rotate stretched ellipsoid by U ∈ SO(3) into receive space H·S².
 */
export function svdStageTransform(svd: Svd3, fraction: number): SvdStage {
  const f = clamp(fraction, 0, 1)
  const vt = transpose3(svd.V)
  const logVt = rotationLog(vt)
  const logU = rotationLog(svd.U)

  if (f <= STOP_ALIGN) {
    const t = smoothstep(f / STOP_ALIGN)
    const R = rotationExp(logVt.axis, t * logVt.angle)
    const axes: [Vec3, Vec3, Vec3] = [
      matVec3(R, svd.vCols[0]),
      matVec3(R, svd.vCols[1]),
      matVec3(R, svd.vCols[2]),
    ]
    return {
      matrix: R,
      semiAxes: [1, 1, 1],
      axes,
      receiveBlend: 0,
      stageName: f < 0.02 ? 'S² transmit' : 'Vᵀ align',
    }
  }

  if (f <= STOP_STRETCH) {
    const t = smoothstep((f - STOP_ALIGN) / (STOP_STRETCH - STOP_ALIGN))
    const s: Vec3 = [
      1 + t * (svd.sigma[0] - 1),
      1 + t * (svd.sigma[1] - 1),
      1 + t * (svd.sigma[2] - 1),
    ]
    const S: Mat3 = [[s[0], 0, 0], [0, s[1], 0], [0, 0, s[2]]]
    return {
      matrix: matMul3(S, vt),
      semiAxes: s,
      axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
      receiveBlend: 0,
      stageName: 'Σ stretch',
    }
  }

  const t = smoothstep((f - STOP_STRETCH) / (STOP_RECEIVE - STOP_STRETCH))
  const Ru = rotationExp(logU.axis, t * logU.angle)
  const S: Mat3 = [[svd.sigma[0], 0, 0], [0, svd.sigma[1], 0], [0, 0, svd.sigma[2]]]
  const axes: [Vec3, Vec3, Vec3] = [
    [Ru[0][0], Ru[1][0], Ru[2][0]],
    [Ru[0][1], Ru[1][1], Ru[2][1]],
    [Ru[0][2], Ru[1][2], Ru[2][2]],
  ]
  return {
    matrix: matMul3(matMul3(Ru, S), vt),
    semiAxes: svd.sigma,
    axes,
    receiveBlend: t,
    stageName: f > 0.98 ? 'H·S² receive' : 'U rotate',
  }
}

type ChannelCacheEntry = {
  rho: number
  H: Mat3
  svd: Svd3
  thresholds: ModeThresholds
  curve: CapacityCurvePoint[]
}

let channelCache: ChannelCacheEntry | undefined
let stateCache: { key: string; state: MimoState } | undefined

function getChannelBundle(rho: number): ChannelCacheEntry {
  const clamped = clamp(rho, RHO_MIN, RHO_MAX)
  if (channelCache && channelCache.rho === clamped) return channelCache
  const H = channelMatrix(clamped)
  const svd = svd3(H)
  const thresholds = modeThresholds(svd.sigma)
  const curve = capacityCurve(svd.sigma)
  channelCache = { rho: clamped, H, svd, thresholds, curve }
  return channelCache
}

/**
 * Full cached MIMO state for the active controls (SNR in dB, antenna correlation ρ, allocation rule).
 * Scene, readouts and SVG plate all read from this single cached calculation.
 */
export function mimoState({ snrDb, rho, allocation = 0 }: MimoParams): MimoState {
  const sDb = clamp(snrDb, SNR_MIN_DB, SNR_MAX_DB)
  const r = clamp(rho, RHO_MIN, RHO_MAX)
  const rule: AllocationRule = allocation >= 0.5 ? 1 : 0
  const key = `${sDb}|${r}|${rule}`
  if (stateCache?.key === key) return stateCache.state

  const bundle = getChannelBundle(r)
  const snrLin = dbToLinear(sDb)
  const noiseVariance = 1 / snrLin
  const wf = waterFilling(bundle.svd.sigma, snrLin)
  const eq = equalPowerAllocation(bundle.svd.sigma, snrLin)
  const siso = sisoCapacity(snrLin)

  const state: MimoState = {
    snrDb: sDb,
    snrLin,
    noiseVariance,
    noiseRadius: Math.sqrt(noiseVariance),
    rho: r,
    allocation: rule,
    H: bundle.H,
    svd: bundle.svd,
    thresholds: bundle.thresholds,
    wf,
    eq,
    sisoCapacity: siso,
    activePowers: rule === 0 ? wf.powers : eq.powers,
    activeCapacity: rule === 0 ? wf.capacity : eq.capacity,
    activeModeCapacities: rule === 0 ? wf.modeCapacities : eq.modeCapacities,
    curve: bundle.curve,
  }
  stateCache = { key, state }
  return state
}
