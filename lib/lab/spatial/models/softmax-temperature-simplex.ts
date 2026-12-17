/**
 * Softmax Boltzmann geometry on the 3-class probability simplex Δ² = {p ∈ ℝ³₊ : p₁ + p₂ + p₃ = 1}.
 *
 * Conventions and units.
 * - Logits z = (z₁, z₂, z₃) are dimensionless real scores ordered z₁ > z₂ ≥ z₃, parameterised by
 *   two gaps and a common shift along (1, 1, 1):
 *     z(gap1, gap2, shift) = (gap1 + gap2 + shift, gap2 + shift, shift),
 *   so z₁ − z₂ = gap1 > 0 and z₂ − z₃ = gap2 ≥ 0.
 * - Temperature T > 0 is dimensionless. The Lab timeline sweeps log₁₀(T) linearly from −1 (T = 0.1)
 *   to +1 (T = 10), opening paused at fraction 0.5 (log₁₀ T = 0, T = 1).
 * - Shannon entropy H(p) = −∑ pᵢ ln pᵢ is in nats (0 ≤ H ≤ ln 3); normalised entropy is H / ln 3;
 *   perplexity is exp(H(p)) ∈ [1, 3].
 * - Gibbs variational functional F_T(p; z) = ⟨p, z⟩ + T·H(p) is in logit units. Its unique global
 *   maximiser on Δ² is p(T) = softmax(z / T), with maximum value Φ_T(z) = T ln ∑ exp(zⱼ / T)
 *   (the log-partition free energy) and exact gap Φ_T(z) − F_T(q; z) = T·D_KL(q ‖ p(T)).
 * - The softmax Jacobian ∂p/∂z = (1/T)(diag(p) − p pᵀ) is symmetric positive-semidefinite with
 *   exact zero eigenvalue along (1, 1, 1) and positive eigenvalues λ₁ ≥ λ₂ > 0 on the tangent plane
 *   TΔ² = {v ∈ ℝ³ : v₁ + v₂ + v₃ = 0}. The logit-space Fisher information matrix is I_z = (1/T) ∂p/∂z,
 *   and in natural parameters θ = z/T the Fisher matrix is I_θ = diag(p) − p pᵀ = T ∂p/∂z.
 */
import type { Vec3 } from '../types'

export type Mat3 = [Vec3, Vec3, Vec3]
export type SoftmaxControls = { gap1: number; gap2: number; shift: number }
export type JacobianSpectrum = {
  lambda1: number
  lambda2: number
  lambda0: number
  axis1: Vec3
  axis2: Vec3
}
export type SweepPoint = {
  log10T: number
  T: number
  p: Vec3
  entropy: number
  normalisedEntropy: number
  perplexity: number
}
export type RunnerUpPeak = { T: number; log10T: number; p: Vec3 }
export type SimplexState = {
  controls: SoftmaxControls
  fraction: number
  log10T: number
  T: number
  logits: Vec3
  p: Vec3
  entropy: number
  normalisedEntropy: number
  perplexity: number
  freeEnergy: number
  expectedScore: number
  entropyTerm: number
  variance: number
  heatCapacity: number
  jacobian: Mat3
  spectrum: JacobianSpectrum
  grad3D: Vec3
  gradNormalScalar: number
  runnerUpPeak: RunnerUpPeak | null
  trajectory: { log10T: number; T: number; p: Vec3 }[]
  sweep: SweepPoint[]
}

export const LN3 = Math.log(3)
export const BINARY_ENTROPY_RATIO = Math.LN2 / LN3
export const CENTROID: Vec3 = [1 / 3, 1 / 3, 1 / 3]
export const LOG10_T_MIN = -1
export const LOG10_T_MAX = 1
export const TRAJECTORY_T_MIN = 0.05
export const TRAJECTORY_T_MAX = 10

/** Unit normal n̂ = (1, 1, 1)/√3 and right-handed orthonormal basis (u, v) of TΔ² (u × v = n̂). */
export const SIMPLEX_NORMAL: Vec3 = [1 / Math.SQRT2 / Math.sqrt(1.5), 1 / Math.SQRT2 / Math.sqrt(1.5), 1 / Math.SQRT2 / Math.sqrt(1.5)]
export const TANGENT_U: Vec3 = [2 / Math.sqrt(6), -1 / Math.sqrt(6), -1 / Math.sqrt(6)]
export const TANGENT_V: Vec3 = [0, 1 / Math.SQRT2, -1 / Math.SQRT2]

/** Iso-entropy contour levels H / ln 3 drawn on Δ²: corner arcs (0.40), separatrix (ln 2 / ln 3), and inner loops. */
export const ISO_ENTROPY_LEVELS = [0.4, BINARY_ENTROPY_RATIO, 0.76, 0.88, 0.96] as const

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Timeline fraction f ∈ [0, 1] → log₁₀(T) ∈ [−1, +1]. */
export function log10TemperatureAt(fraction: number): number {
  return LOG10_T_MIN + (LOG10_T_MAX - LOG10_T_MIN) * clamp01(fraction)
}

/** Timeline fraction f ∈ [0, 1] → temperature T ∈ [0.1, 10], with f = 0.5 at T = 1. */
export function temperatureAt(fraction: number): number {
  return 10 ** log10TemperatureAt(fraction)
}

/** Logit vector z = (gap1 + gap2 + shift, gap2 + shift, shift). */
export function logitsFromControls({ gap1, gap2, shift }: SoftmaxControls): Vec3 {
  return [gap1 + gap2 + shift, gap2 + shift, shift]
}

/**
 * Exact log-sum-exp stabilised softmax p_i(T) = exp((z_i − m)/T) / ∑ exp((z_j − m)/T).
 * Subtracting m = max_j z_j cancels any shift along (1, 1, 1) and prevents overflow at small T.
 */
export function softmax(logits: Vec3, T: number): Vec3 {
  const m = Math.max(logits[0], logits[1], logits[2])
  const e0 = Math.exp((logits[0] - m) / T)
  const e1 = Math.exp((logits[1] - m) / T)
  const e2 = Math.exp((logits[2] - m) / T)
  const sum = e0 + e1 + e2
  return [e0 / sum, e1 / sum, e2 / sum]
}

/** Shannon entropy H(p) = −∑ p_i ln p_i in nats, with 0 ln 0 = 0. */
export function shannonEntropy(p: Vec3): number {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    if (p[i] > 0) sum -= p[i] * Math.log(p[i])
  }
  return Math.max(0, sum)
}

/** Effective number of classes (perplexity) exp(H(p)) ∈ [1, 3]. */
export const perplexity = (p: Vec3): number => Math.exp(shannonEntropy(p))

/** Kullback–Leibler divergence D_KL(q ‖ p) = ∑ q_i ln(q_i / p_i) in nats. */
export function klDivergence(q: Vec3, p: Vec3): number {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    if (q[i] <= 0) continue
    if (p[i] <= 0) return Infinity
    sum += q[i] * Math.log(q[i] / p[i])
  }
  return Math.max(0, sum)
}

/** Log-partition free energy Φ_T(z) = T ln ∑ exp(z_j / T), stabilised via m = max_j z_j. */
export function logPartitionFreeEnergy(logits: Vec3, T: number): number {
  const m = Math.max(logits[0], logits[1], logits[2])
  const sum = Math.exp((logits[0] - m) / T) + Math.exp((logits[1] - m) / T) + Math.exp((logits[2] - m) / T)
  return m + T * Math.log(sum)
}

/** Expected logit score ⟨p, z⟩. */
export const expectedLogit = (p: Vec3, logits: Vec3): number => dot(p, logits)

/** Gibbs variational objective F_T(p; z) = ⟨p, z⟩ + T·H(p). */
export const gibbsFunctional = (p: Vec3, logits: Vec3, T: number): number =>
  expectedLogit(p, logits) + T * shannonEntropy(p)

/** Score variance Var_p(z) = ∑ p_i (z_i − ⟨p, z⟩)². */
export function logitVariance(p: Vec3, logits: Vec3): number {
  const mean = expectedLogit(p, logits)
  return p[0] * (logits[0] - mean) ** 2 + p[1] * (logits[1] - mean) ** 2 + p[2] * (logits[2] - mean) ** 2
}

/** Heat capacity C(T) = T dH/dT = Var_p(z) / T². */
export const heatCapacity = (p: Vec3, logits: Vec3, T: number): number => logitVariance(p, logits) / (T * T)

/** Exact softmax Jacobian J = ∂p/∂z = (1/T)(diag(p) − p pᵀ). */
export function softmaxJacobian(p: Vec3, T: number): Mat3 {
  const inv = 1 / T
  return [
    [(p[0] * (1 - p[0])) * inv, (-p[0] * p[1]) * inv, (-p[0] * p[2]) * inv],
    [(-p[1] * p[0]) * inv, (p[1] * (1 - p[1])) * inv, (-p[1] * p[2]) * inv],
    [(-p[2] * p[0]) * inv, (-p[2] * p[1]) * inv, (p[2] * (1 - p[2])) * inv],
  ]
}

/** Logit-space Fisher information matrix I_z = (1/T²)(diag(p) − p pᵀ) = (1/T) ∂p/∂z. */
export function fisherMetric(p: Vec3, T: number): Mat3 {
  const j = softmaxJacobian(p, T)
  const inv = 1 / T
  return [
    [j[0][0] * inv, j[0][1] * inv, j[0][2] * inv],
    [j[1][0] * inv, j[1][1] * inv, j[1][2] * inv],
    [j[2][0] * inv, j[2][1] * inv, j[2][2] * inv],
  ]
}

function matVec(m: Mat3, v: Vec3): Vec3 {
  return [dot(m[0], v), dot(m[1], v), dot(m[2], v)]
}

/**
 * Exact eigenvalues and orthonormal eigenvectors of J = ∂p/∂z restricted to TΔ².
 * The third eigenvalue along (1, 1, 1) is identically 0 by shift invariance.
 */
export function jacobianSpectrum(p: Vec3, T: number): JacobianSpectrum {
  const J = softmaxJacobian(p, T)
  const Ju = matVec(J, TANGENT_U)
  const Jv = matVec(J, TANGENT_V)
  const a = dot(TANGENT_U, Ju)
  const b = dot(TANGENT_U, Jv)
  const d = dot(TANGENT_V, Jv)
  const trace = a + d
  const diff = a - d
  const rad = Math.hypot(diff, 2 * b)
  const lambda1 = Math.max(0, 0.5 * (trace + rad))
  const lambda2 = Math.max(0, 0.5 * (trace - rad))
  const angle = Math.abs(b) < 1e-15 && Math.abs(diff) < 1e-15 ? 0 : 0.5 * Math.atan2(2 * b, diff)
  const c = Math.cos(angle), s = Math.sin(angle)
  const axis1: Vec3 = [
    c * TANGENT_U[0] + s * TANGENT_V[0],
    c * TANGENT_U[1] + s * TANGENT_V[1],
    c * TANGENT_U[2] + s * TANGENT_V[2],
  ]
  const axis2: Vec3 = [
    -s * TANGENT_U[0] + c * TANGENT_V[0],
    -s * TANGENT_U[1] + c * TANGENT_V[1],
    -s * TANGENT_U[2] + c * TANGENT_V[2],
  ]
  return { lambda1, lambda2, lambda0: 0, axis1, axis2 }
}

/** Unconstrained Euclidean gradient ∇_p F_T(p; z) = z − T(ln p + 1) for interior p. */
export function freeEnergyGradient3D(p: Vec3, logits: Vec3, T: number): Vec3 {
  const safeLn = (v: number) => Math.log(Math.max(v, 1e-300))
  return [
    logits[0] - T * (safeLn(p[0]) + 1),
    logits[1] - T * (safeLn(p[1]) + 1),
    logits[2] - T * (safeLn(p[2]) + 1),
  ]
}

/** Tangent projection Π_{TΔ²} ∇_p F_T(p; z), which vanishes identically at p = p(T). */
export function freeEnergyTangentGradient(p: Vec3, logits: Vec3, T: number): Vec3 {
  const g = freeEnergyGradient3D(p, logits, T)
  const mean = (g[0] + g[1] + g[2]) / 3
  return [g[0] - mean, g[1] - mean, g[2] - mean]
}

/** Exact derivative dp / d(log₁₀ T) = −(ln 10 / T)(diag(p) − p pᵀ) z along the Boltzmann curve. */
export function trajectoryVelocityLog10T(p: Vec3, logits: Vec3, T: number): Vec3 {
  const mean = expectedLogit(p, logits)
  const k = -Math.LN10 / T
  return [
    k * p[0] * (logits[0] - mean),
    k * p[1] * (logits[1] - mean),
    k * p[2] * (logits[2] - mean),
  ]
}

/**
 * Exact temperature where runner-up probability p₂(T) peaks before decaying to 0.
 * Exists iff z₂ − z₃ > z₁ − z₂ (i.e. gap2 > gap1), at T_peak = (gap1 + gap2) / ln(gap2 / gap1).
 */
export function runnerUpPeakTemperature(gap1: number, gap2: number): RunnerUpPeak | null {
  if (gap2 <= gap1 || gap1 <= 0) return null
  const T = (gap1 + gap2) / Math.log(gap2 / gap1)
  return { T, log10T: Math.log10(T), p: softmax([gap1 + gap2, gap2, 0], T) }
}

const binaryEntropy = (s: number) =>
  (s <= 0 || s >= 1) ? 0 : -(s * Math.log(s) + (1 - s) * Math.log(1 - s))

/**
 * Exact iso-entropy contour(s) {p ∈ Δ² : H(p) / ln 3 = targetRatio}.
 * - For targetRatio ≥ ln 2 / ln 3 (≈ 0.6309): returns 1 closed loop surrounding the centroid.
 * - For 0 < targetRatio < ln 2 / ln 3: returns 3 open corner arcs (one near each vertex e₁, e₂, e₃),
 *   solved by exact bisection via the entropy chain rule H(1 − t, t(1 − s), ts) = H₂(t) + t·H₂(s).
 */
export function isoEntropyContours(targetRatio: number, samples = 48): Vec3[][] {
  if (targetRatio <= 1e-6 || targetRatio >= 1 - 1e-6) return []
  const targetH = targetRatio * LN3
  if (targetRatio >= BINARY_ENTROPY_RATIO - 1e-12) {
    const loop: Vec3[] = []
    for (let k = 0; k <= samples; k++) {
      const theta = (2 * Math.PI * k) / samples
      const c = Math.cos(theta), s = Math.sin(theta)
      const dir: Vec3 = [
        c * TANGENT_U[0] + s * TANGENT_V[0],
        c * TANGENT_U[1] + s * TANGENT_V[1],
        c * TANGENT_U[2] + s * TANGENT_V[2],
      ]
      let rMax = Infinity
      for (let i = 0; i < 3; i++) {
        if (dir[i] < -1e-12) rMax = Math.min(rMax, -(1 / 3) / dir[i])
      }
      let lo = 0, hi = rMax
      for (let iter = 0; iter < 52; iter++) {
        const mid = 0.5 * (lo + hi)
        const cand: Vec3 = [1 / 3 + mid * dir[0], 1 / 3 + mid * dir[1], 1 / 3 + mid * dir[2]]
        if (shannonEntropy(cand) > targetH) lo = mid
        else hi = mid
      }
      const r = 0.5 * (lo + hi)
      loop.push([
        Math.max(0, 1 / 3 + r * dir[0]),
        Math.max(0, 1 / 3 + r * dir[1]),
        Math.max(0, 1 / 3 + r * dir[2]),
      ])
    }
    return [loop]
  }
  const arcSamples = Math.max(12, Math.round(samples / 2))
  const arcs: Vec3[][] = []
  for (let corner = 0; corner < 3; corner++) {
    const i1 = (corner + 1) % 3, i2 = (corner + 2) % 3
    const arc: Vec3[] = []
    for (let k = 0; k <= arcSamples; k++) {
      const s = k / arcSamples
      const h2s = binaryEntropy(s)
      // Along p(t) = (1 − t) e_corner + t((1 − s) e_i1 + s e_i2), H(t) increases strictly on [0, t*].
      const tStar = 1 / (1 + Math.exp(-h2s))
      let lo = 0, hi = tStar
      for (let iter = 0; iter < 52; iter++) {
        const mid = 0.5 * (lo + hi)
        const h = binaryEntropy(mid) + mid * h2s
        if (h < targetH) lo = mid
        else hi = mid
      }
      const t = 0.5 * (lo + hi)
      const pt: Vec3 = [0, 0, 0]
      pt[corner] = 1 - t
      pt[i1] = t * (1 - s)
      pt[i2] = t * s
      arc.push(pt)
    }
    arcs.push(arc)
  }
  return arcs
}

/**
 * Exact straight chord {q ∈ Δ² : ⟨q, z⟩ = ⟨p, z⟩} across the simplex.
 * At p = p(T), this iso-score chord is strictly tangent to the iso-entropy contour through p(T).
 */
export function isoScoreChord(p: Vec3, logits: Vec3): [Vec3, Vec3] | null {
  const [z0, z1, z2] = logits
  const span = z0 - z2
  if (span < 1e-12) return null
  const score = expectedLogit(p, logits)
  if (score <= z2 + 1e-12 || score >= z0 - 1e-12) return null
  // Always meets the e₁–e₃ edge (q₂ = 0).
  const a1 = (score - z2) / span
  const on13: Vec3 = [a1, 0, 1 - a1]
  let other: Vec3
  if (score >= z1 || z1 - z2 < 1e-12) {
    const b1 = z0 - z1 > 1e-12 ? (score - z1) / (z0 - z1) : 1
    other = [clamp01(b1), clamp01(1 - b1), 0]
  } else {
    const c2 = (score - z2) / (z1 - z2)
    other = [0, clamp01(c2), clamp01(1 - c2)]
  }
  return [on13, other]
}

const STATIC_CONTOURS = ISO_ENTROPY_LEVELS.map(level => ({
  level,
  curves: isoEntropyContours(level, 48),
}))
export const getStaticIsoEntropyContours = () => STATIC_CONTOURS

let cached: { key: string; state: SimplexState } | undefined

/**
 * Cached frame state shared by the 3D scene, numeric readouts and 2D plate.
 */
export function simplexState(controls: SoftmaxControls, fraction: number): SimplexState {
  const clamped = clamp01(fraction)
  const key = `${controls.gap1}|${controls.gap2}|${controls.shift}|${clamped}`
  if (cached?.key === key) return cached.state
  const log10T = log10TemperatureAt(clamped)
  const T = 10 ** log10T
  const logits = logitsFromControls(controls)
  const p = softmax(logits, T)
  const entropy = shannonEntropy(p)
  const normalisedEntropy = entropy / LN3
  const perp = Math.exp(entropy)
  const freeEnergy = logPartitionFreeEnergy(logits, T)
  const expectedScore = expectedLogit(p, logits)
  const entropyTerm = T * entropy
  const variance = logitVariance(p, logits)
  const cap = variance / (T * T)
  const jacobian = softmaxJacobian(p, T)
  const spectrum = jacobianSpectrum(p, T)
  const gradNormalScalar = freeEnergy - T
  const grad3D: Vec3 = [gradNormalScalar, gradNormalScalar, gradNormalScalar]
  const runnerUpPeak = runnerUpPeakTemperature(controls.gap1, controls.gap2)

  // Sample trajectory from T = 0.05 to T = 10 densely in log10(T).
  const trajCount = 65
  const trajMin = Math.log10(TRAJECTORY_T_MIN)
  const trajMax = Math.log10(TRAJECTORY_T_MAX)
  const trajectory = Array.from({ length: trajCount }, (_, i) => {
    const lt = trajMin + ((trajMax - trajMin) * i) / (trajCount - 1)
    const tVal = 10 ** lt
    return { log10T: lt, T: tVal, p: softmax(logits, tVal) }
  })

  // Sample plate sweep over timeline range log10(T) ∈ [−1, +1].
  const sweepCount = 49
  const sweep: SweepPoint[] = Array.from({ length: sweepCount }, (_, i) => {
    const lt = LOG10_T_MIN + ((LOG10_T_MAX - LOG10_T_MIN) * i) / (sweepCount - 1)
    const tVal = 10 ** lt
    const pt = softmax(logits, tVal)
    const ent = shannonEntropy(pt)
    return { log10T: lt, T: tVal, p: pt, entropy: ent, normalisedEntropy: ent / LN3, perplexity: Math.exp(ent) }
  })

  const state: SimplexState = {
    controls, fraction: clamped, log10T, T, logits, p, entropy, normalisedEntropy, perplexity: perp,
    freeEnergy, expectedScore, entropyTerm, variance, heatCapacity: cap, jacobian, spectrum,
    grad3D, gradNormalScalar, runnerUpPeak, trajectory, sweep,
  }
  cached = { key, state }
  return state
}
