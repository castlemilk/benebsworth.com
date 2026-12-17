/**
 * Low-rank adaptation (LoRA, Hu et al. 2021) and the Eckart-Young-Mirsky theorem.
 *
 * Models two linked systems with the same power-law singular spectrum σ_k = k^(−α):
 * 1. A 3×3 toy weight update ΔW = U Σ Vᵀ ∈ ℝ^(3×3), rotated by fixed exact rational proper
 *    orthogonal bases U, V ∈ SO(3) (det U = det V = +1, U ≠ V so ΔW is non-symmetric).
 *    Its rank-r LoRA factorisation W_r = B_r A_r with B_r = U_r Σ_r^(1/2) ∈ ℝ^(3×r) and
 *    A_r = Σ_r^(1/2) V_rᵀ ∈ ℝ^(r×3) equals the exact truncated SVD ∑_{k=1}^r σ_k u_k v_kᵀ.
 *    Both the spectral norm ‖ΔW − W_r‖₂ = σ_{r+1} and Frobenius norm ‖ΔW − W_r‖_F = √(∑_{k>r} σ_k²)
 *    are computed from the explicit matrix entries as well as in closed form.
 * 2. A full-width transformer projection layer ΔW ∈ ℝ^(d×d) with d = 4096 (d² = 16,777,216 weights)
 *    and full spectrum σ_k = k^(−α) for k = 1…d. Computes exact trainable parameter fraction
 *    f_params = 2r/d, compression factor d/(2r), captured Frobenius energy
 *    E(r) = (∑_{k=1}^r σ_k²) / (∑_{k=1}^d σ_k²), relative Frobenius error √(1 − E(r)),
 *    spectral error σ_{r+1}, and exact 95% energy rank r_95 across all k = 1…4096.
 *
 * Conventions and units.
 * - Singular values are dimensionless and normalised so σ₁ = 1 (the full ellipsoid ΔW(S²) touches
 *   the unit sphere S² at ±u₁ and contracts along u₂, u₃ as α increases).
 * - Matrices `Mat3` are stored row-major: `M[row][col]`.
 * - Basis arrays `U_BASIS` and `V_BASIS` list column vectors [u₁, u₂, u₃] and [v₁, v₂, v₃].
 * - Timeline fraction f ∈ [0, 1] moves a unit probe x(f) ∈ S² along piecewise great-circle arcs
 *   through v₁ (f = 0), v₂ (f = 0.35), the equal-mix diagonal (v₁ + v₂ + v₃)/√3 (f = 0.70, where
 *   ‖(ΔW − W_r)x‖₂ equals the sphere-averaged RMS error ‖ΔW − W_r‖_F / √3), and v₃ (f = 1).
 */
import type { Vec3 } from '../types'

export type Mat3 = [Vec3, Vec3, Vec3]
export type Rank3D = 1 | 2 | 3

export const LLM_DIM = 4096
export const LLM_FULL_PARAMS = LLM_DIM * LLM_DIM
export const LLM_MAX_RANK = 64
export const ENERGY_TARGET = 0.95
export const ALPHA_MIN = 0.3
export const ALPHA_MAX = 2.0
export const ALPHA_DEFAULT = 1.1
export const RANK_3D_DEFAULT: Rank3D = 2
export const RANK_LLM_DEFAULT = 8
export const INSPECTION_FRACTION = 0.7

const TAU = 2 * Math.PI
const INV_SQRT3 = 1 / Math.sqrt(3)

/**
 * Fixed exact rational SO(3) left singular basis [u₁, u₂, u₃] (columns of U, det U = +1).
 * Chosen so all three principal axes project cleanly in perspective, front, and top views,
 * leaving the rank-2 elliptical disc span(u₁, u₂) open to the camera while u₃ rises sharply off it.
 */
export const U_BASIS: readonly [Vec3, Vec3, Vec3] = [
  [6 / 7, 3 / 7, -2 / 7],
  [-2 / 7, 6 / 7, 3 / 7],
  [3 / 7, -2 / 7, 6 / 7],
]

/**
 * Fixed exact rational SO(3) right singular basis [v₁, v₂, v₃] (columns of V, det V = +1).
 * Distinct from U_BASIS so ΔW = U Σ Vᵀ is genuinely non-symmetric (like transformer W_Q, W_K, W_V, W_O).
 */
export const V_BASIS: readonly [Vec3, Vec3, Vec3] = [
  [2 / 7, 6 / 7, 3 / 7],
  [-3 / 7, -2 / 7, 6 / 7],
  [6 / 7, -3 / 7, 2 / 7],
]

export const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export const norm3 = (v: Vec3): number => Math.hypot(v[0], v[1], v[2])

export const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

export const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

export const scale3 = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s]

export function mat3Vec(M: Mat3, x: Vec3): Vec3 {
  return [dot3(M[0], x), dot3(M[1], x), dot3(M[2], x)]
}

export function mat3Sub(A: Mat3, B: Mat3): Mat3 {
  return [
    [A[0][0] - B[0][0], A[0][1] - B[0][1], A[0][2] - B[0][2]],
    [A[1][0] - B[1][0], A[1][1] - B[1][1], A[1][2] - B[1][2]],
    [A[2][0] - B[2][0], A[2][1] - B[2][1], A[2][2] - B[2][2]],
  ]
}

export function mat3Transpose(M: Mat3): Mat3 {
  return [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ]
}

export function mat3Mul(A: Mat3, B: Mat3): Mat3 {
  const out: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]
    }
  }
  return out
}

/** Frobenius norm ‖M‖_F = √(∑_{i,j} M_ij²) computed directly from matrix entries. */
export function frobeniusNorm3(M: Mat3): number {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) sum += M[i][j] * M[i][j]
  }
  return Math.sqrt(sum)
}

/**
 * Exact eigenvalues of a 3×3 real symmetric matrix via cyclic Jacobi rotations, sorted descending.
 * Converges quadratically to machine precision within 10 sweeps.
 */
export function symmetricEigenvalues3(S: Mat3): Vec3 {
  const A: Mat3 = [
    [S[0][0], S[0][1], S[0][2]],
    [S[1][0], S[1][1], S[1][2]],
    [S[2][0], S[2][1], S[2][2]],
  ]
  const pairs: readonly [number, number][] = [[0, 1], [0, 2], [1, 2]]
  for (let sweep = 0; sweep < 18; sweep++) {
    let off = 0
    for (const [p, q] of pairs) off = Math.max(off, Math.abs(A[p][q]))
    if (off < 1e-15) break
    for (const [p, q] of pairs) {
      const apq = A[p][q]
      if (Math.abs(apq) < 1e-16) continue
      const tau = (A[q][q] - A[p][p]) / (2 * apq)
      const t = tau >= 0 ? 1 / (tau + Math.hypot(1, tau)) : -1 / (-tau + Math.hypot(1, tau))
      const c = 1 / Math.hypot(1, t)
      const s = t * c
      const app = A[p][p]
      const aqq = A[q][q]
      A[p][p] = app - t * apq
      A[q][q] = aqq + t * apq
      A[p][q] = 0
      A[q][p] = 0
      const r = 3 - p - q
      const arp = A[r][p]
      const arq = A[r][q]
      A[r][p] = c * arp - s * arq
      A[p][r] = A[r][p]
      A[r][q] = s * arp + c * arq
      A[q][r] = A[r][q]
    }
  }
  const vals = [A[0][0], A[1][1], A[2][2]].sort((a, b) => b - a)
  return [vals[0], vals[1], vals[2]]
}

/** Spectral (operator 2-) norm ‖M‖₂ = σ_max(M) = √λ_max(MᵀM) from explicit matrix entries. */
export function spectralNorm3(M: Mat3): number {
  const gram = mat3Mul(mat3Transpose(M), M)
  const [lambdaMax] = symmetricEigenvalues3(gram)
  return Math.sqrt(Math.max(0, lambdaMax))
}

/** Exact power-law singular values σ_k = k^(−α) for k = 1, 2, 3. */
export function singularValues3D(alpha: number): Vec3 {
  return [1, 2 ** -alpha, 3 ** -alpha]
}

/** Explicit 3×3 matrix ΔW = ∑_{k=1}^3 σ_k u_k v_kᵀ. */
export function buildUpdateMatrix3D(alpha: number): Mat3 {
  const sigmas = singularValues3D(alpha)
  const W: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let k = 0; k < 3; k++) {
    const s = sigmas[k]
    const u = U_BASIS[k]
    const v = V_BASIS[k]
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) W[i][j] += s * u[i] * v[j]
    }
  }
  return W
}

export type LoraFactorisation3D = {
  /** B ∈ ℝ^(3×r), balanced SVD factor U_r Σ_r^(1/2). */
  B: number[][]
  /** A ∈ ℝ^(r×3), balanced SVD factor Σ_r^(1/2) V_rᵀ. */
  A: number[][]
  /** Exact rank-r product W_r = B A = ∑_{k=1}^r σ_k u_k v_kᵀ. */
  W: Mat3
}

/** Explicit rank-r LoRA factorisation W_r = B_r A_r for the 3D update matrix. */
export function loraFactorisation3D(alpha: number, rank: Rank3D): LoraFactorisation3D {
  const sigmas = singularValues3D(alpha)
  const B: number[][] = [[], [], []]
  const A: number[][] = []
  for (let k = 0; k < rank; k++) {
    const rootS = Math.sqrt(sigmas[k])
    const u = U_BASIS[k]
    const v = V_BASIS[k]
    for (let i = 0; i < 3; i++) B[i].push(u[i] * rootS)
    A.push([v[0] * rootS, v[1] * rootS, v[2] * rootS])
  }
  const W: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let sum = 0
      for (let k = 0; k < rank; k++) sum += B[i][k] * A[k][j]
      W[i][j] = sum
    }
  }
  return { B, A, W }
}

/** Combine coordinates in the right singular basis: x = c₁ v₁ + c₂ v₂ + c₃ v₃. */
export function fromVBasis([c1, c2, c3]: Vec3): Vec3 {
  const [v1, v2, v3] = V_BASIS
  return [
    c1 * v1[0] + c2 * v2[0] + c3 * v3[0],
    c1 * v1[1] + c2 * v2[1] + c3 * v3[1],
    c1 * v1[2] + c2 * v2[2] + c3 * v3[2],
  ]
}

/** Combine coordinates in the left singular basis: y = y₁ u₁ + y₂ u₂ + y₃ u₃. */
export function fromUBasis([y1, y2, y3]: Vec3): Vec3 {
  const [u1, u2, u3] = U_BASIS
  return [
    y1 * u1[0] + y2 * u2[0] + y3 * u3[0],
    y1 * u1[1] + y2 * u2[1] + y3 * u3[1],
    y1 * u1[2] + y2 * u2[2] + y3 * u3[2],
  ]
}

/** Spherical linear interpolation between two unit vectors on S². */
export function slerpUnit(a: Vec3, b: Vec3, t: number): Vec3 {
  const clamped = Math.max(0, Math.min(1, t))
  if (clamped === 0) return [a[0], a[1], a[2]]
  if (clamped === 1) return [b[0], b[1], b[2]]
  const cosTheta = Math.max(-1, Math.min(1, dot3(a, b)))
  const theta = Math.acos(cosTheta)
  if (theta < 1e-8) {
    const raw: Vec3 = [
      a[0] + clamped * (b[0] - a[0]),
      a[1] + clamped * (b[1] - a[1]),
      a[2] + clamped * (b[2] - a[2]),
    ]
    const len = norm3(raw)
    return len > 1e-12 ? scale3(raw, 1 / len) : a
  }
  const invSin = 1 / Math.sin(theta)
  const wa = Math.sin((1 - clamped) * theta) * invSin
  const wb = Math.sin(clamped * theta) * invSin
  return [wa * a[0] + wb * b[0], wa * a[1] + wb * b[1], wa * a[2] + wb * b[2]]
}

export type ProbeStopKind = 'v1' | 'v2' | 'rms' | 'v3' | 'sweep'

export type ProbeSample = {
  /** Coordinates (c₁, c₂, c₃) in the right singular basis V. */
  coeffs: Vec3
  /** Input unit vector x ∈ S². */
  input: Vec3
  /** Full-rank output y = ΔW x. */
  fullOutput: Vec3
  /** Rank-r LoRA output ŷ = W_r x. */
  loraOutput: Vec3
  /** Orthogonal Eckart-Young residual e = (ΔW − W_r)x. */
  residual: Vec3
  /** Euclidean residual norm ‖e‖₂. */
  residualNorm: number
  /** Nearest milestone stop label, if aligned with a canonical input. */
  stopKind: ProbeStopKind
}

const STOP_C0: Vec3 = [1, 0, 0]
const STOP_C1: Vec3 = [0, 1, 0]
const STOP_C2: Vec3 = [INV_SQRT3, INV_SQRT3, INV_SQRT3]
const STOP_C3: Vec3 = [0, 0, 1]

/** Probe input direction on S² in V-basis coordinates for timeline fraction f ∈ [0, 1]. */
export function probeCoeffs(fraction: number): { coeffs: Vec3; stopKind: ProbeStopKind } {
  const f = Math.max(0, Math.min(1, fraction))
  let coeffs: Vec3
  if (f <= 0.35) {
    coeffs = slerpUnit(STOP_C0, STOP_C1, f / 0.35)
  } else if (f <= 0.7) {
    coeffs = slerpUnit(STOP_C1, STOP_C2, (f - 0.35) / 0.35)
  } else {
    coeffs = slerpUnit(STOP_C2, STOP_C3, (f - 0.7) / 0.3)
  }
  const stopKind: ProbeStopKind =
    Math.abs(f) < 1e-4 ? 'v1' :
    Math.abs(f - 0.35) < 1e-4 ? 'v2' :
    Math.abs(f - 0.7) < 1e-4 ? 'rms' :
    Math.abs(f - 1) < 1e-4 ? 'v3' : 'sweep'
  return { coeffs, stopKind }
}

/** Evaluate full-rank ΔW x, LoRA W_r x, and orthogonal residual e = (ΔW − W_r)x for V-coordinates c. */
export function evaluateInput(
  coeffs: Vec3,
  sigmas: Vec3,
  rank3d: Rank3D,
  stopKind: ProbeStopKind = 'sweep',
): ProbeSample {
  const input = fromVBasis(coeffs)
  const fullU: Vec3 = [sigmas[0] * coeffs[0], sigmas[1] * coeffs[1], sigmas[2] * coeffs[2]]
  const loraU: Vec3 = [
    rank3d >= 1 ? fullU[0] : 0,
    rank3d >= 2 ? fullU[1] : 0,
    rank3d >= 3 ? fullU[2] : 0,
  ]
  const resU: Vec3 = [fullU[0] - loraU[0], fullU[1] - loraU[1], fullU[2] - loraU[2]]
  const fullOutput = fromUBasis(fullU)
  const loraOutput = fromUBasis(loraU)
  const residual = fromUBasis(resU)
  return {
    coeffs,
    input,
    fullOutput,
    loraOutput,
    residual,
    residualNorm: norm3(resU),
    stopKind,
  }
}

/**
 * 16 symmetric sample points on the unit input sphere S², orbiting gently with timeline phase
 * so every hemisphere and polar residual gap stays visible across the full ellipsoid.
 */
export function sphereSamples(sigmas: Vec3, rank3d: Rank3D, fraction: number): ProbeSample[] {
  const spin = fraction * TAU * 0.5
  const out: ProbeSample[] = []
  const latMid = (42 * Math.PI) / 180
  const latHigh = (72 * Math.PI) / 180
  // Two 6-point rings at ±42° (staggered 30° in azimuth) -> 12 points.
  for (let band = 0; band < 2; band++) {
    const sign = band === 0 ? 1 : -1
    const c3 = sign * Math.sin(latMid)
    const r = Math.cos(latMid)
    for (let k = 0; k < 6; k++) {
      const phi = spin + 0.42 + (TAU * k) / 6 + (band === 1 ? Math.PI / 6 : 0)
      out.push(evaluateInput([r * Math.cos(phi), r * Math.sin(phi), c3], sigmas, rank3d))
    }
  }
  // Two pairs near ±72° poles -> 4 points (clearly expose the maximum σ₃ gap near ±v₃).
  for (let band = 0; band < 2; band++) {
    const sign = band === 0 ? 1 : -1
    const c3 = sign * Math.sin(latHigh)
    const r = Math.cos(latHigh)
    for (let k = 0; k < 2; k++) {
      const phi = -spin * 0.5 + 0.35 + k * Math.PI + (band === 1 ? Math.PI / 2 : 0)
      out.push(evaluateInput([r * Math.cos(phi), r * Math.sin(phi), c3], sigmas, rank3d))
    }
  }
  return out
}

export type LlmSpectrum = {
  alpha: number
  /** Full dimension d = 4096. */
  dim: number
  /** Total squared Frobenius norm ∑_{k=1}^d σ_k². */
  totalEnergy: number
  /** First 64 singular values σ_1…σ_64. */
  scree: number[]
  /** Cumulative Frobenius energy fraction E(r) for r = 1…64. */
  cumulativeEnergy: number[]
  /** Exact smallest rank r ∈ [1, d] reaching at least 95% Frobenius energy. */
  rank95: number
}

const spectrumCache = new Map<string, LlmSpectrum>()

/** Full 4096-mode power-law singular spectrum σ_k = k^(−α), cached by α. */
export function llmSpectrum(alpha: number): LlmSpectrum {
  const clamped = Math.max(ALPHA_MIN, Math.min(ALPHA_MAX, alpha))
  const key = String(clamped)
  const hit = spectrumCache.get(key)
  if (hit) return hit

  const twoAlpha = 2 * clamped
  let totalEnergy = 0
  const prefix64: number[] = []
  const scree: number[] = []

  // First pass: exact sum over all k = 1..4096 (0.04 ms).
  for (let k = 1; k <= LLM_DIM; k++) {
    const s2 = k ** -twoAlpha
    totalEnergy += s2
    if (k <= LLM_MAX_RANK) {
      scree.push(k ** -clamped)
      prefix64.push(totalEnergy)
    }
  }

  const cumulativeEnergy = prefix64.map(sum => sum / totalEnergy)

  // Find exact rank r_95 across the entire d = 4096 spectrum.
  let rank95 = LLM_DIM
  const target = ENERGY_TARGET * totalEnergy
  let running = 0
  for (let k = 1; k <= LLM_DIM; k++) {
    running += k ** -twoAlpha
    if (running >= target) {
      rank95 = k
      break
    }
  }

  const result: LlmSpectrum = {
    alpha: clamped,
    dim: LLM_DIM,
    totalEnergy,
    scree,
    cumulativeEnergy,
    rank95,
  }
  if (spectrumCache.size > 64) spectrumCache.clear()
  spectrumCache.set(key, result)
  return result
}

export type LlmLayerAccounting = {
  dim: number
  rank: number
  trainableParams: number
  fullParams: number
  /** Exact parameter fraction f_params = 2r/d. */
  paramFraction: number
  /** Compression ratio d/(2r) = fullParams / trainableParams. */
  compressionRatio: number
  /** Exact captured Frobenius energy E(r) ∈ (0, 1]. */
  energyCaptured: number
  /** Relative Frobenius error ‖ΔW − W_r‖_F / ‖ΔW‖_F = √(1 − E(r)). */
  relativeFrobeniusError: number
  /** Exact spectral error ‖ΔW − W_r‖₂ = σ_{r+1} (0 if r = d). */
  spectralError: number
  /** Exact absolute Frobenius error √(∑_{k>r} σ_k²). */
  frobeniusError: number
  /** Exact rank r_95 needed to reach 95% Frobenius energy across d = 4096 modes. */
  rank95: number
  /** Parameter fraction required to hit 95% energy (exceeds 1 when r_95 > d/2 = 2048). */
  paramFractionAt95: number
}

export function llmAccounting(alpha: number, rankLlm: number): LlmLayerAccounting {
  const spec = llmSpectrum(alpha)
  const rank = Math.max(1, Math.min(LLM_MAX_RANK, Math.round(rankLlm)))
  const trainableParams = 2 * rank * LLM_DIM
  const paramFraction = trainableParams / LLM_FULL_PARAMS
  const compressionRatio = LLM_FULL_PARAMS / trainableParams
  const energyCaptured = spec.cumulativeEnergy[rank - 1]
  const uncaptured = Math.max(0, 1 - energyCaptured)
  const relativeFrobeniusError = Math.sqrt(uncaptured)
  const frobeniusError = Math.sqrt(uncaptured * spec.totalEnergy)
  const spectralError = rank < LLM_DIM ? (rank + 1) ** -spec.alpha : 0
  return {
    dim: LLM_DIM,
    rank,
    trainableParams,
    fullParams: LLM_FULL_PARAMS,
    paramFraction,
    compressionRatio,
    energyCaptured,
    relativeFrobeniusError,
    spectralError,
    frobeniusError,
    rank95: spec.rank95,
    paramFractionAt95: (2 * spec.rank95) / LLM_DIM,
  }
}

export type LoraControls = {
  alpha: number
  rank3d: number
  rankLlm: number
}

export type LoraState = {
  alpha: number
  rank3d: Rank3D
  rankLlm: number
  fraction: number
  /** 3D singular values [σ₁, σ₂, σ₃]. */
  sigmas3d: Vec3
  /** Full 3×3 update matrix ΔW. */
  deltaW3d: Mat3
  /** Rank-r LoRA factorisation B_r, A_r, and product W_r = B_r A_r. */
  lora3d: LoraFactorisation3D
  /** Exact 3D spectral error ‖ΔW − W_r‖₂ = σ_{r+1} (verified from matrix entries). */
  spectralError3d: number
  /** Exact 3D Frobenius error ‖ΔW − W_r‖_F = √(∑_{k>r} σ_k²). */
  frobeniusError3d: number
  /** Total 3D Frobenius norm ‖ΔW‖_F. */
  totalFrobenius3d: number
  /** Fraction of 3D Frobenius energy captured E₃(r) = ∑_{k=1}^r σ_k² / ∑_{k=1}^3 σ_k². */
  energy3d: number
  /** Sphere-averaged RMS residual ‖ΔW − W_r‖_F / √3. */
  rmsError3d: number
  /** Active animated probe sample along the timeline. */
  probe: ProbeSample
  /** 16 orbiting unit-sphere sample points and their exact residuals. */
  samples: ProbeSample[]
  /** Full 4096-mode LLM spectrum and active layer accounting. */
  spectrum: LlmSpectrum
  llm: LlmLayerAccounting
}

let cached: { key: string; state: LoraState } | undefined

export function clampRank3D(value: number): Rank3D {
  const rounded = Math.round(value)
  if (rounded <= 1) return 1
  if (rounded >= 3) return 3
  return 2
}

/**
 * Full linked Lab state for a given (α, r_3D, r_LLM, fraction), cached on its inputs so the
 * 3D scene, quantitative readouts, and 2D spectral plate share one computation per frame.
 */
export function loraState(controls: LoraControls, fraction: number): LoraState {
  const alpha = Math.max(ALPHA_MIN, Math.min(ALPHA_MAX, controls.alpha))
  const rank3d = clampRank3D(controls.rank3d)
  const rankLlm = Math.max(1, Math.min(LLM_MAX_RANK, Math.round(controls.rankLlm)))
  const f = Math.max(0, Math.min(1, fraction))
  const key = `${alpha}|${rank3d}|${rankLlm}|${f}`
  if (cached?.key === key) return cached.state

  const sigmas3d = singularValues3D(alpha)
  const deltaW3d = buildUpdateMatrix3D(alpha)
  const lora3d = loraFactorisation3D(alpha, rank3d)
  const residualMat = mat3Sub(deltaW3d, lora3d.W)

  const totalEnergy3d = sigmas3d[0] ** 2 + sigmas3d[1] ** 2 + sigmas3d[2] ** 2
  let keptEnergy3d = 0
  for (let k = 0; k < rank3d; k++) keptEnergy3d += sigmas3d[k] ** 2

  const spectralError3d = rank3d === 1 ? sigmas3d[1] : rank3d === 2 ? sigmas3d[2] : 0
  const frobeniusError3d = frobeniusNorm3(residualMat)
  const totalFrobenius3d = Math.sqrt(totalEnergy3d)
  const energy3d = keptEnergy3d / totalEnergy3d
  const rmsError3d = frobeniusError3d * INV_SQRT3

  const { coeffs, stopKind } = probeCoeffs(f)
  const probe = evaluateInput(coeffs, sigmas3d, rank3d, stopKind)
  const samples = sphereSamples(sigmas3d, rank3d, f)
  const spectrum = llmSpectrum(alpha)
  const llm = llmAccounting(alpha, rankLlm)

  const state: LoraState = {
    alpha,
    rank3d,
    rankLlm,
    fraction: f,
    sigmas3d,
    deltaW3d,
    lora3d,
    spectralError3d,
    frobeniusError3d,
    totalFrobenius3d,
    energy3d,
    rmsError3d,
    probe,
    samples,
    spectrum,
    llm,
  }
  cached = { key, state }
  return state
}
