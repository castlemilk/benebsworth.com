/**
 * Exact Su et al. (2021) Rotary Position Embeddings (RoPE) for a transformer attention head.
 *
 * Conventions and units.
 * - Head dimension d = 64 (even), grouped into M = d / 2 = 32 complex feature pairs indexed
 *   i = 0, 1, ..., M - 1. Each pair (x_{2i}, x_{2i+1}) ∈ ℝ² represents z_i = x_{2i} + i x_{2i+1} ∈ ℂ.
 * - Geometric inverse frequencies (angular velocity in radians per token):
 *     θ_i(b) = b^(-2i / d),
 *   where b > 1 is the RoPE base (standard b = 10,000; long-context ABF b = 500,000).
 * - Band wavelength (in tokens per full 2π revolution): λ_i(b) = 2π / θ_i(b). Band i = 0 always has
 *   θ_0 = 1 rad/token and λ_0 = 2π ≈ 6.283 tokens regardless of b; band i = 31 is the slowest band.
 * - Position rotation R_m = diag(R_{m,0}, ..., R_{m,M-1}) ∈ SO(d) rotates pair i anticlockwise by
 *   +m θ_i radians:
 *     R_{m,i} = [[cos(m θ_i), -sin(m θ_i)], [sin(m θ_i), cos(m θ_i)]].
 * - Sign convention for relative distance: query sits at position m and key at n = m + Δ, with
 *   Δ = n - m ≥ 0 in tokens. Because R_m^T R_n = R_{n - m}, the dot product satisfies exact
 *   translation invariance:
 *     ⟨R_{m+s} q, R_{n+s} k⟩ = ⟨q, R_Δ k⟩ for every global shift s ∈ ℝ.
 * - Relative attention kernel for aligned unit pairs q = k = (1, 0, 1, 0, ..., 1, 0):
 *     K(Δ; b) = (1 / M) ∑_{i=0}^{M-1} cos(Δ θ_i(b)), with K(0; b) = 1.
 * - Su et al. (2021) Section 3.4.3 Abel-summation decay envelope via partial complex sums
 *   S_j(Δ) = ∑_{i=0}^j exp(i Δ θ_i):
 *     raw(Δ)        = (1 / M) ∑_{j=0}^{M-1} |S_j(Δ)|       (equals (M + 1) / 2 = 16.5 at Δ = 0),
 *     normalized(Δ) = (2 / (M (M + 1))) ∑_{j=0}^{M-1} |S_j(Δ)|  (equals 1 at Δ = 0).
 */

export const TAU = 2 * Math.PI
export const EULER_GAMMA = 0.5772156649015329
export const HEAD_DIM = 64
export const NUM_PAIRS = HEAD_DIM / 2
export const STANDARD_BASE = 10_000
export const ABF_BASE = 500_000
export const MAX_DELTA = 128
export const ANIM_SHIFT_SPAN = 64
export const ENTRY_FRACTION = 0.25

/** Three representative frequency bands rendered in the 3D scene and phase-clock dials. */
export const BAND_INDICES = [0, 10, 24] as const
export const BAND_NAMES = ['fast', 'mid', 'slow'] as const
export const SLOWEST_BAND = NUM_PAIRS - 1

export type RopeControls = {
  /** Relative token separation Δ = n − m, in [0, 128] tokens. */
  delta: number
  /** Base-10 logarithm of the RoPE base b, in [2.5, 6.0]. */
  logBase: number
  /** Manual global token shift s, in [0, 64] tokens. */
  shift: number
}

export type BandPhaseState = {
  index: number
  name: 'fast' | 'mid' | 'slow'
  /** Angular frequency θ_i in rad/token. */
  theta: number
  /** Effective wavelength λ_i = 2π / θ_i in tokens. */
  wavelength: number
  /** Query angle m θ_i in radians. */
  queryAngle: number
  /** Key angle n θ_i in radians. */
  keyAngle: number
  /** Unwrapped relative angle Δ θ_i in radians. */
  relAngle: number
  /** Wrapped principal relative angle in (−π, π] radians. */
  wrappedRelAngle: number
  /** Number of full revolutions Δ / λ_i = Δ θ_i / (2π). */
  turns: number
  /** Exact band contribution cos(Δ θ_i) to K(Δ). */
  cosRel: number
}

export type AbelEnvelope = {
  /** (1 / M) ∑_{j=0}^{M-1} |S_j(Δ)|, matching Su et al. (2021) Eq. (18); equals 16.5 at Δ = 0 for d = 64. */
  raw: number
  /** Dimensionless normalized envelope in [0, 1], equal to 1 at Δ = 0. */
  normalized: number
  /** Coherent complex modulus (1 / M) |S_{M-1}(Δ)| ∈ [0, 1], bounding |K(Δ)| tightly. */
  complexModulus: number
}

export type RopeState = {
  delta: number
  logBase: number
  base: number
  shift: number
  animShift: number
  /** Effective query position m = shift + animShift (tokens). */
  queryPos: number
  /** Effective key position n = m + delta (tokens). */
  keyPos: number
  /** Exact relative kernel K(Δ; b) = (1/M) ∑ cos(Δ θ_i). */
  kernel: number
  /** Reference relative kernel K(Δ; 10,000) at the same Δ. */
  refKernel: number
  /** Explicitly rotated inner product (1/M) ⟨R_m u, R_n u⟩. */
  directDot: number
  /** Translation invariance residual |(1/M) ⟨R_m u, R_n u⟩ − K(Δ; b)| (< 1e-13). */
  invarianceError: number
  /** Additive sinusoidal PE inner product (1/M) ⟨u + p_m, u + p_n⟩ for contrast. */
  additiveDot: number
  /** Drift of additive PE relative to the unshifted pair (0, Δ): additiveDot(m, n) − additiveDot(0, Δ). */
  additiveDrift: number
  abel: AbelEnvelope
  refAbel: AbelEnvelope
  fastestWavelength: number
  slowestWavelength: number
  /** NTK-aware slowest-band wavelength stretch λ_{M-1}(b) / λ_{M-1}(10,000) = (b / 10,000)^((d-2)/d). */
  ntkStretch: number
  bands: [BandPhaseState, BandPhaseState, BandPhaseState]
  /** Sampled kernel curve [Δ, K(Δ; b)] for Δ = 0..128. */
  kernelCurve: [number, number][]
  /** Reference kernel curve [Δ, K(Δ; 10,000)] for Δ = 0..128. */
  refKernelCurve: [number, number][]
  /** Sampled normalized Abel envelope [Δ, E_Abel(Δ; b)] for Δ = 0..128 (step 2). */
  abelCurve: [number, number][]
}

/** Convert log₁₀(b) slider coordinate to RoPE base b. */
export const ropeBase = (logBase: number): number => 10 ** logBase

/** Exact Su et al. (2021) inverse frequency θ_i = b^(−2i / d) in radians per token. */
export const inverseFrequency = (pairIndex: number, base = STANDARD_BASE, headDim = HEAD_DIM): number =>
  base ** ((-2 * pairIndex) / headDim)

/** All M = d / 2 geometric inverse frequencies θ_0 ... θ_{M-1}. */
export function inverseFrequencies(base = STANDARD_BASE, headDim = HEAD_DIM): number[] {
  const pairs = headDim / 2
  const out = new Array<number>(pairs)
  for (let i = 0; i < pairs; i++) out[i] = inverseFrequency(i, base, headDim)
  return out
}

/** Effective wavelength λ_i = 2π / θ_i in tokens per full turn. */
export const bandWavelength = (pairIndex: number, base = STANDARD_BASE, headDim = HEAD_DIM): number =>
  TAU / inverseFrequency(pairIndex, base, headDim)

/**
 * NTK-aware wavelength stretch factor at the slowest band i = d/2 − 1 when changing base
 * from `refBase` to `newBase`: α = (newBase / refBase)^((d − 2) / d).
 */
export const ntkStretchFactor = (newBase: number, refBase = STANDARD_BASE, headDim = HEAD_DIM): number =>
  (newBase / refBase) ** ((headDim - 2) / headDim)

/** Wrap any angle in radians into the principal interval (−π, π]. */
export function wrapSignedAngle(angle: number): number {
  const wrapped = ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI
  return wrapped <= -Math.PI ? Math.PI : wrapped
}

/** Exact 2×2 anticlockwise rotation R(α) applied to (x0, x1). */
export function rotatePair(x0: number, x1: number, angle: number): [number, number] {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c * x0 - s * x1, s * x0 + c * x1]
}

/** Apply block-diagonal RoPE rotation matrix R_m ∈ SO(d) to an even-length vector. */
export function applyRope(vec: readonly number[], position: number, base = STANDARD_BASE): number[] {
  const d = vec.length
  const pairs = d / 2
  const out = new Array<number>(d)
  for (let i = 0; i < pairs; i++) {
    const angle = position * inverseFrequency(i, base, d)
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const x0 = vec[2 * i]
    const x1 = vec[2 * i + 1]
    out[2 * i] = c * x0 - s * x1
    out[2 * i + 1] = s * x0 + c * x1
  }
  return out
}

/** Standard Euclidean inner product ⟨a, b⟩. */
export function dotProduct(a: readonly number[], b: readonly number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}

/** Explicitly rotate q by R_m and k by R_n, then evaluate ⟨R_m q, R_n k⟩. */
export const ropeInnerProduct = (
  q: readonly number[],
  k: readonly number[],
  m: number,
  n: number,
  base = STANDARD_BASE,
): number => dotProduct(applyRope(q, m, base), applyRope(k, n, base))

/** Evaluate the relative form ⟨q, R_{n−m} k⟩ directly from Δ = n − m. */
export const relativeRopeInnerProduct = (
  q: readonly number[],
  k: readonly number[],
  delta: number,
  base = STANDARD_BASE,
): number => dotProduct(q, applyRope(k, delta, base))

/** Residual |⟨R_{m+s} q, R_{n+s} k⟩ − ⟨q, R_{n−m} k⟩| verifying exact shift invariance. */
export const translationInvarianceError = (
  q: readonly number[],
  k: readonly number[],
  m: number,
  n: number,
  shift: number,
  base = STANDARD_BASE,
): number => Math.abs(ropeInnerProduct(q, k, m + shift, n + shift, base) - relativeRopeInnerProduct(q, k, n - m, base))

/** Aligned unit pair vector u = (1, 0, 1, 0, ..., 1, 0) ∈ ℝ^d with |u_i| = 1 in every 2D pair. */
export function alignedUnitVector(headDim = HEAD_DIM): number[] {
  const out = new Array<number>(headDim).fill(0)
  for (let i = 0; i < headDim; i += 2) out[i] = 1
  return out
}

/**
 * Vaswani et al. (2017) additive sinusoidal positional encoding vector p_m ∈ ℝ^d:
 * p_{m, 2i} = sin(m θ_i), p_{m, 2i+1} = cos(m θ_i).
 * Included as the exact non-invariant contrast: ⟨q + p_m, k + p_n⟩ picks up absolute-position
 * cross terms ⟨q, p_n⟩ + ⟨p_m, k⟩ that break translation invariance.
 */
export function additiveSinusoidalPE(position: number, base = STANDARD_BASE, headDim = HEAD_DIM): number[] {
  const pairs = headDim / 2
  const out = new Array<number>(headDim)
  for (let i = 0; i < pairs; i++) {
    const angle = position * inverseFrequency(i, base, headDim)
    out[2 * i] = Math.sin(angle)
    out[2 * i + 1] = Math.cos(angle)
  }
  return out
}

/** Normalised additive-PE inner product (1 / M) ⟨u + p_m, u + p_n⟩ for aligned unit pairs u. */
export function additiveAlignedDot(m: number, n: number, base = STANDARD_BASE, headDim = HEAD_DIM): number {
  const pairs = headDim / 2
  let sum = 0
  for (let i = 0; i < pairs; i++) {
    const theta = inverseFrequency(i, base, headDim)
    const am = m * theta
    const an = n * theta
    sum += (1 + Math.sin(am)) * (1 + Math.sin(an)) + Math.cos(am) * Math.cos(an)
  }
  return sum / pairs
}

/** Exact relative RoPE kernel K(Δ; b) = (1 / (d/2)) ∑_{i=0}^{d/2−1} cos(Δ θ_i). */
export function relativeKernel(delta: number, base = STANDARD_BASE, headDim = HEAD_DIM): number {
  const pairs = headDim / 2
  let sum = 0
  for (let i = 0; i < pairs; i++) sum += Math.cos(delta * inverseFrequency(i, base, headDim))
  return sum / pairs
}

/**
 * Exact Su et al. (2021) Section 3.4.3 Abel-summation decay envelope using partial sums
 * S_j(Δ) = ∑_{i=0}^j exp(i Δ θ_i).
 */
export function abelDecayEnvelope(delta: number, base = STANDARD_BASE, headDim = HEAD_DIM): AbelEnvelope {
  const pairs = headDim / 2
  let re = 0
  let im = 0
  let sumMod = 0
  for (let i = 0; i < pairs; i++) {
    const angle = delta * inverseFrequency(i, base, headDim)
    re += Math.cos(angle)
    im += Math.sin(angle)
    sumMod += Math.hypot(re, im)
  }
  return {
    raw: sumMod / pairs,
    normalized: (2 * sumMod) / (pairs * (pairs + 1)),
    complexModulus: Math.hypot(re, im) / pairs,
  }
}

/**
 * Continuum limit (d → ∞) of the discrete RoPE kernel:
 *   K_∞(Δ; b) = (1 / ln b) ∫_0^{ln b} cos(Δ e^{-u}) du = (Ci(Δ) − Ci(Δ / b)) / ln b.
 * Splits at t = 1: integrates in u = ln t over [Δ/b, min(Δ, 1)] (smooth, < 1 rad total phase) and
 * directly in t over [max(Δ/b, 1), Δ] with ≥ 32 Simpson panels per radian for machine-level accuracy.
 */
export function continuumKernelIntegral(delta: number, base = STANDARD_BASE): number {
  const absDelta = Math.abs(delta)
  if (absDelta === 0) return 1
  const lnB = Math.log(base)
  const tLow = absDelta / base
  let total = 0

  if (tLow < 1) {
    const tMid = Math.min(absDelta, 1)
    const u0 = Math.log(tLow)
    const u1 = Math.log(tMid)
    const n = 200
    const h = (u1 - u0) / n
    let sum = Math.cos(tLow) + Math.cos(tMid)
    for (let k = 1; k < n; k++) {
      sum += (k % 2 === 0 ? 2 : 4) * Math.cos(Math.exp(u0 + k * h))
    }
    total += (sum * h) / 3
  }

  if (absDelta > 1) {
    const tStart = Math.max(tLow, 1)
    const span = absDelta - tStart
    const n = Math.max(200, 2 * Math.ceil(span * 16))
    const h = span / n
    let sum = Math.cos(tStart) / tStart + Math.cos(absDelta) / absDelta
    for (let k = 1; k < n; k++) {
      const t = tStart + k * h
      sum += (k % 2 === 0 ? 2 : 4) * (Math.cos(t) / t)
    }
    total += (sum * h) / 3
  }

  return total / lnB
}

/** Logarithmic asymptote 1 − (ln Δ + γ) / ln b valid for 1 ≪ Δ ≪ b. */
export const kernelLogAsymptote = (delta: number, base = STANDARD_BASE): number =>
  delta <= 0 ? 1 : 1 - (Math.log(delta) + EULER_GAMMA) / Math.log(base)

const ALIGNED_U = alignedUnitVector(HEAD_DIM)

type BaseCurves = {
  base: number
  thetas: number[]
  kernelCurve: [number, number][]
  abelCurve: [number, number][]
}

function buildBaseCurves(base: number): BaseCurves {
  const thetas = inverseFrequencies(base, HEAD_DIM)
  const kernelCurve: [number, number][] = []
  for (let d = 0; d <= MAX_DELTA; d++) {
    let sum = 0
    for (let i = 0; i < NUM_PAIRS; i++) sum += Math.cos(d * thetas[i])
    kernelCurve.push([d, sum / NUM_PAIRS])
  }
  const abelCurve: [number, number][] = []
  for (let d = 0; d <= MAX_DELTA; d += 2) {
    let re = 0
    let im = 0
    let sumMod = 0
    for (let i = 0; i < NUM_PAIRS; i++) {
      const a = d * thetas[i]
      re += Math.cos(a)
      im += Math.sin(a)
      sumMod += Math.hypot(re, im)
    }
    abelCurve.push([d, (2 * sumMod) / (NUM_PAIRS * (NUM_PAIRS + 1))])
  }
  return { base, thetas, kernelCurve, abelCurve }
}

const REF_CURVES = buildBaseCurves(STANDARD_BASE)
const baseCache = new Map<string, BaseCurves>()

function getBaseCurves(logBase: number): BaseCurves {
  const key = logBase.toFixed(6)
  if (Math.abs(logBase - 4.0) < 1e-12) return REF_CURVES
  const hit = baseCache.get(key)
  if (hit) return hit
  if (baseCache.size > 32) baseCache.clear()
  const built = buildBaseCurves(ropeBase(logBase))
  baseCache.set(key, built)
  return built
}

let cachedFrame: { key: string; state: RopeState } | undefined

/**
 * Full Lab frame state for controls (delta, logBase, shift) and timeline fraction ∈ [0, 1].
 * Cached on its inputs so scene, readouts and linked SVG plate share a single evaluation.
 */
export function ropeState({ delta, logBase, shift }: RopeControls, fraction: number): RopeState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${delta}|${logBase}|${shift}|${clampedFraction}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const curves = getBaseCurves(logBase)
  const { base, thetas } = curves
  const animShift = clampedFraction * ANIM_SHIFT_SPAN
  const queryPos = shift + animShift
  const keyPos = queryPos + delta

  const kernel = relativeKernel(delta, base, HEAD_DIM)
  const refKernel = relativeKernel(delta, STANDARD_BASE, HEAD_DIM)
  const directDot = ropeInnerProduct(ALIGNED_U, ALIGNED_U, queryPos, keyPos, base) / NUM_PAIRS
  const invarianceError = Math.abs(directDot - kernel)

  const additiveDot = additiveAlignedDot(queryPos, keyPos, base, HEAD_DIM)
  const additiveRefDot = additiveAlignedDot(0, delta, base, HEAD_DIM)
  const additiveDrift = additiveDot - additiveRefDot

  const abel = abelDecayEnvelope(delta, base, HEAD_DIM)
  const refAbel = abelDecayEnvelope(delta, STANDARD_BASE, HEAD_DIM)

  const makeBand = (slot: 0 | 1 | 2): BandPhaseState => {
    const index = BAND_INDICES[slot]
    const theta = thetas[index]
    const queryAngle = queryPos * theta
    const keyAngle = keyPos * theta
    const relAngle = delta * theta
    return {
      index,
      name: BAND_NAMES[slot],
      theta,
      wavelength: TAU / theta,
      queryAngle,
      keyAngle,
      relAngle,
      wrappedRelAngle: wrapSignedAngle(relAngle),
      turns: relAngle / TAU,
      cosRel: Math.cos(relAngle),
    }
  }

  const state: RopeState = {
    delta,
    logBase,
    base,
    shift,
    animShift,
    queryPos,
    keyPos,
    kernel,
    refKernel,
    directDot,
    invarianceError,
    additiveDot,
    additiveDrift,
    abel,
    refAbel,
    fastestWavelength: TAU / thetas[0],
    slowestWavelength: TAU / thetas[SLOWEST_BAND],
    ntkStretch: ntkStretchFactor(base, STANDARD_BASE, HEAD_DIM),
    bands: [makeBand(0), makeBand(1), makeBand(2)],
    kernelCurve: curves.kernelCurve,
    refKernelCurve: REF_CURVES.kernelCurve,
    abelCurve: curves.abelCurve,
  }

  cachedFrame = { key, state }
  return state
}
