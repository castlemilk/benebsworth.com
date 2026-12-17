/**
 * Exact asymptotic excess test risk for isotropic Gaussian ridge and ridgeless regression
 * (Hastie, Montanari, Rosset & Tibshirani 2022; Dobriban & Wager 2018; Belkin et al. 2019).
 *
 * Conventions and units.
 * - Observations follow y = X β + ε with n training samples, p features, i.i.d. isotropic features
 *   X_{ij} ~ N(0, 1), independent noise ε_i ~ N(0, σ²), and true signal power ‖β‖₂² = r².
 * - All risks are expressed in dimensionless units of signal power r² (we set r² = 1 throughout,
 *   so σ² equals the noise-to-signal ratio NSR = σ² / r² ∈ [0.05, 1.0]).
 * - Aspect ratio γ = p / n ∈ [0.2, 3.5] measures overparameterisation: γ < 1 is classical
 *   underparameterised regression, γ = 1 is the interpolation threshold (p = n), and γ > 1 is the
 *   overparameterised regime where minimum-ℓ₂-norm interpolation (λ → 0⁺) recovers.
 * - Ridge estimator: β̂_λ = (Σ̂ + λ I_p)⁻¹ Xᵀ y / n, where Σ̂ = Xᵀ X / n ∈ ℝ^{p×p}.
 * - Excess test risk on a fresh isotropic test point x₀ ~ N(0, I_p):
 *     R(γ, λ) = E[(x₀ᵀ β̂_λ − x₀ᵀ β)²] = ‖β̂_λ − β‖₂² = Bias²(γ, λ) + Variance(γ, λ).
 *   Total prediction MSE on (x₀, y₀) is σ² + R(γ, λ); the null predictor β̂ = 0 has excess risk r².
 * - Marchenko–Pastur limiting spectral distribution F_γ of Σ̂ has:
 *     * nonzero eigenvalue support [s_−, s_+] = [(1 − √γ)², (1 + √γ)²],
 *     * nonzero singular-value support of X / √n on [σ_min, σ_max] = [|1 − √γ|, 1 + √γ],
 *     * a point mass of weight max(0, 1 − 1/γ) at s = 0 when γ > 1.
 * - Stieltjes transform evaluated on the negative real axis z = −λ (λ > 0):
 *     m(−λ)  = ∫ (s + λ)⁻¹ dF_γ(s)  solving  λ γ m² + (λ + 1 − γ) m − 1 = 0,
 *     m'(−λ) = ∫ (s + λ)⁻² dF_γ(s) = −∂m(−λ)/∂λ = m(−λ)(1 + γ m(−λ)) / √D(γ, λ),
 *   where D(γ, λ) = (λ + 1 − γ)² + 4 λ γ = λ² + 2(1 + γ)λ + (1 − γ)² > 0.
 * - Exact bias–variance decomposition (written in algebraically rationalised, cancellation-free form):
 *     Bias²(γ, λ)    = r² λ² m'(−λ) = r² w(λ + γ w) / √D,         with w = λ m(−λ),
 *     Variance(γ, λ) = σ² γ (m(−λ) − λ m'(−λ)) = 2 σ² γ / (√D (λ + 1 + γ + √D)).
 * - Unique Bayes-optimal ridge penalty λ* = γ σ² / r², achieving R(γ, λ*) = r² λ* m(−λ*),
 *   which increases strictly monotonically with γ and eliminates the double-descent peak completely.
 */

export const GAMMA_MIN = 0.2
export const GAMMA_MAX = 3.5
export const LOG_LAMBDA_MIN = -4.0
export const LOG_LAMBDA_MAX = 0.5
export const NSR_MIN = 0.05
export const NSR_MAX = 1.0
/** Clean vertical height ceiling (in units of r²) shared by the 3D surface and linked plate. */
export const RISK_CEILING = 4.0
/** Entry timeline fraction matching the default aspect ratio γ = 1.05. */
export const START_FRACTION = 0.4

export type RidgeControls = {
  /** Aspect ratio γ = p / n. */
  gamma: number
  /** Base-10 logarithm of ridge penalty λ. */
  logLambda: number
  /** Noise-to-signal ratio σ² / r². */
  nsr: number
}

export type StieltjesResult = {
  /** m(−λ) = ∫ (s + λ)⁻¹ dF_γ(s). */
  m: number
  /** m'(−λ) = ∫ (s + λ)⁻² dF_γ(s) = −∂m(−λ)/∂λ. */
  mPrime: number
  /** Scaled product w = λ m(−λ) ∈ (0, 1). */
  w: number
  /** Positive square root of discriminant D(γ, λ) = (λ + 1 − γ)² + 4 λ γ. */
  sqrtDisc: number
}

export type RiskDecomposition = {
  gamma: number
  lambda: number
  nsr: number
  bias2: number
  variance: number
  total: number
  optimalLambda: number
  optimalRisk: number
  m: number
  mPrime: number
}

export type MarchenkoPasturSupport = {
  /** Lower edge of nonzero eigenvalue bulk, (1 − √γ)². */
  sMin: number
  /** Upper edge of nonzero eigenvalue bulk, (1 + √γ)². */
  sMax: number
  /** Lower nonzero singular value of X / √n, |1 − √γ|. */
  sigmaMin: number
  /** Upper nonzero singular value of X / √n, 1 + √γ. */
  sigmaMax: number
  /** Bulk condition number σ_max / σ_min (Infinity at γ = 1). */
  conditionNumber: number
  /** Point mass of exact zero eigenvalues in Σ̂ = XᵀX/n: max(0, 1 − 1/γ). */
  zeroMass: number
}

export type SliceSample = {
  gamma: number
  bias2: number
  variance: number
  total: number
  optimalRisk: number
  sigmaMin: number
  sigmaMax: number
}

export type DoubleDescentFrameState = {
  controls: RidgeControls
  lambda: number
  selected: RiskDecomposition
  selectedSupport: MarchenkoPasturSupport
  valleyMin: { gammaMin: number; bias2: number; variance: number; total: number } | null
  fraction: number
  scanGamma: number
  scan: RiskDecomposition
  scanSupport: MarchenkoPasturSupport
  slice: SliceSample[]
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

/**
 * Exact closed-form Marchenko–Pastur Stieltjes transform m(−λ) and derivative m'(−λ) for γ > 0, λ > 0.
 * Uses the positive branch of λ γ m² + (λ + 1 − γ) m − 1 = 0 with branch selection to avoid
 * subtractive cancellation even at tiny λ.
 */
export function stieltjesTransform(gamma: number, lambda: number): StieltjesResult {
  if (!(gamma > 0) || !(lambda > 0)) {
    throw new RangeError(`stieltjesTransform requires gamma > 0 and lambda > 0, got (${gamma}, ${lambda})`)
  }
  const u = lambda + 1 - gamma
  const disc = u * u + 4 * lambda * gamma
  const sqrtDisc = Math.sqrt(disc)
  let m: number
  let w: number
  if (u >= 0) {
    const denom = u + sqrtDisc
    m = 2 / denom
    w = (2 * lambda) / denom
  } else {
    const num = -u + sqrtDisc
    w = num / (2 * gamma)
    m = w / lambda
  }
  const mPrime = (m * (1 + gamma * m)) / sqrtDisc
  return { m, mPrime, w, sqrtDisc }
}

/**
 * Exact asymptotic excess test risk decomposition Bias²(γ, λ) + Variance(γ, λ) = R(γ, λ),
 * together with the Bayes-optimal ridge benchmark at λ* = γ σ² / r².
 */
export function ridgeRisk(gamma: number, lambda: number, nsr: number, signalPower = 1): RiskDecomposition {
  const sigma2 = nsr * signalPower
  const { m, mPrime, w, sqrtDisc } = stieltjesTransform(gamma, lambda)
  const bias2 = (signalPower * w * (lambda + gamma * w)) / sqrtDisc
  const variance = (2 * sigma2 * gamma) / (sqrtDisc * (lambda + 1 + gamma + sqrtDisc))
  const total = bias2 + variance
  const optimalLambda = gamma * nsr
  const optimal = stieltjesTransform(gamma, optimalLambda)
  const optimalRisk = signalPower * optimal.w
  return {
    gamma,
    lambda,
    nsr,
    bias2,
    variance,
    total,
    optimalLambda,
    optimalRisk,
    m,
    mPrime,
  }
}

/**
 * Exact risk decomposition at the unique optimal ridge penalty λ* = γ σ² / r².
 * Satisfies R(γ, λ*) = r² λ* m(−λ*), strictly increasing in γ with zero double-descent peak.
 */
export function optimalRidgeRisk(gamma: number, nsr: number, signalPower = 1) {
  const lambdaStar = gamma * nsr
  const { bias2, variance, total } = ridgeRisk(gamma, lambdaStar, nsr, signalPower)
  return { lambdaStar, bias2, variance, total }
}

/**
 * Exact analytical limit of the minimum-ℓ₂-norm ridgeless estimator (λ → 0⁺)
 * from Hastie, Montanari, Rosset & Tibshirani (2022), Theorem 1.
 */
export function ridgelessRisk(gamma: number, nsr: number, signalPower = 1) {
  const sigma2 = nsr * signalPower
  if (Math.abs(gamma - 1) < 1e-12) {
    return { bias2: 0, variance: Infinity, total: Infinity }
  }
  if (gamma < 1) {
    const variance = (sigma2 * gamma) / (1 - gamma)
    return { bias2: 0, variance, total: variance }
  }
  const bias2 = signalPower * (1 - 1 / gamma)
  const variance = sigma2 / (gamma - 1)
  return { bias2, variance, total: bias2 + variance }
}

/**
 * Exact interior minimum of ridgeless risk in the overparameterised regime γ > 1.
 * Exists whenever SNR = r² / σ² > 1 (NSR < 1), at γ_min = 1 / (1 − √NSR) with risk r²(2√NSR − NSR) < r².
 * When NSR ≥ 1, ridgeless risk decreases monotonically toward r² as γ → ∞ and never beats the null model.
 */
export function overparameterisedValleyMin(nsr: number, signalPower = 1) {
  if (nsr <= 0 || nsr >= 1) return null
  const root = Math.sqrt(nsr)
  const gammaMin = 1 / (1 - root)
  const bias2 = signalPower * root
  const variance = signalPower * root * (1 - root)
  return { gammaMin, bias2, variance, total: bias2 + variance }
}

/**
 * Marchenko–Pastur nonzero eigenvalue bulk [s_−, s_+] and singular-value support [σ_min, σ_max].
 * At γ = 1, σ_min = |1 − √γ| hits exactly 0 and the condition number diverges.
 */
export function mpSupport(gamma: number): MarchenkoPasturSupport {
  const root = Math.sqrt(gamma)
  const sigmaMin = Math.abs(1 - root)
  const sigmaMax = 1 + root
  const sMin = sigmaMin * sigmaMin
  const sMax = sigmaMax * sigmaMax
  const conditionNumber = sigmaMin < 1e-12 ? Infinity : sigmaMax / sigmaMin
  const zeroMass = gamma > 1 ? 1 - 1 / gamma : 0
  return { sMin, sMax, sigmaMin, sigmaMax, conditionNumber, zeroMass }
}

/**
 * Independent verification quadrature: integrates (s + λ)⁻¹ and (s + λ)⁻² directly against the
 * Marchenko–Pastur density using the smooth change of variable s(θ) = 1 + γ + 2√γ cos θ on [0, π],
 * plus the zero-eigenvalue atom (1 − 1/γ)_+ for γ > 1.
 */
export function mpQuadratureMoments(gamma: number, lambda: number, points = 256) {
  const twoRoot = 2 * Math.sqrt(gamma)
  const zeroMass = gamma > 1 ? 1 - 1 / gamma : 0
  let mBulk = 0
  let mpBulk = 0
  let varBulk = 0
  for (let i = 0; i < points; i++) {
    const theta = (Math.PI * (i + 0.5)) / points
    const s = Math.max(1e-30, 1 + gamma + twoRoot * Math.cos(theta))
    const sinTheta = Math.sin(theta)
    const weight = (2 * sinTheta * sinTheta) / (points * s)
    const inv = 1 / (s + lambda)
    const inv2 = inv * inv
    mBulk += weight * inv
    mpBulk += weight * inv2
    varBulk += weight * s * inv2
  }
  const m = zeroMass / lambda + mBulk
  const mPrime = zeroMass / (lambda * lambda) + mpBulk
  const bias2Unit = lambda * lambda * mPrime
  const varianceUnit = gamma * varBulk
  return { m, mPrime, bias2Unit, varianceUnit }
}

/**
 * Piecewise-linear timeline sweep across the double-descent curve, slowing gently near the γ = 1 wall
 * so the explosion peak and valley recovery read clearly during playback:
 *   f = 0.00 → γ = 0.20   (underparameterised start)
 *   f = 0.15 → γ = 0.50   (classical OLS stop)
 *   f = 0.35 → γ = 1.00   (interpolation peak stop)
 *   f = 0.40 → γ = 1.05   (entry inspectionStart stop)
 *   f = 0.70 → γ = 2.00   (overparameterised valley floor stop)
 *   f = 1.00 → γ = 3.50   (deep overparameterised end)
 */
const SCAN_KNOTS: readonly [number, number][] = [
  [0.0, GAMMA_MIN],
  [0.15, 0.5],
  [0.35, 1.0],
  [START_FRACTION, 1.05],
  [0.7, 2.0],
  [1.0, GAMMA_MAX],
]

export function scanGamma(fraction: number): number {
  const f = clamp(fraction, 0, 1)
  for (let i = 0; i < SCAN_KNOTS.length - 1; i++) {
    const [f0, g0] = SCAN_KNOTS[i]
    const [f1, g1] = SCAN_KNOTS[i + 1]
    if (f <= f1) {
      const t = f1 > f0 ? (f - f0) / (f1 - f0) : 0
      return g0 + t * (g1 - g0)
    }
  }
  return GAMMA_MAX
}

/**
 * Dense non-uniform γ grid on [0.2, 3.5] clustered around γ = 1 (and containing γ = 1 exactly),
 * so sharp near-ridgeless peaks are resolved accurately without wasted vertices in flat regions.
 */
const SLICE_GAMMAS: readonly number[] = (() => {
  const values = new Set<number>()
  const addRange = (from: number, to: number, steps: number) => {
    for (let i = 0; i <= steps; i++) {
      values.add(Number((from + ((to - from) * i) / steps).toFixed(5)))
    }
  }
  addRange(GAMMA_MIN, 0.85, 22)
  addRange(0.85, 0.96, 14)
  addRange(0.96, 1.04, 24)
  addRange(1.04, 1.20, 16)
  addRange(1.20, 2.00, 24)
  addRange(2.00, GAMMA_MAX, 24)
  values.add(1.0)
  return [...values].sort((a, b) => a - b)
})()

export function gammaSampleGrid(): readonly number[] {
  return SLICE_GAMMAS
}

let cachedSlice: { key: string; slice: SliceSample[] } | undefined
let cachedFrame: { key: string; state: DoubleDescentFrameState } | undefined

function computeSlice(logLambda: number, nsr: number): SliceSample[] {
  const key = `${logLambda.toFixed(6)}|${nsr.toFixed(6)}`
  if (cachedSlice?.key === key) return cachedSlice.slice
  const lambda = 10 ** logLambda
  const slice: SliceSample[] = SLICE_GAMMAS.map(gamma => {
    const r = ridgeRisk(gamma, lambda, nsr)
    const sup = mpSupport(gamma)
    return {
      gamma,
      bias2: r.bias2,
      variance: r.variance,
      total: r.total,
      optimalRisk: r.optimalRisk,
      sigmaMin: sup.sigmaMin,
      sigmaMax: sup.sigmaMax,
    }
  })
  cachedSlice = { key, slice }
  return slice
}

/**
 * Complete frame state for the Lab scene, readouts, and linked SVG plate.
 * Cached on its inputs so all three views share one calculation per tick.
 */
export function frameState(rawControls: RidgeControls, rawFraction: number): DoubleDescentFrameState {
  const gamma = clamp(rawControls.gamma, GAMMA_MIN, GAMMA_MAX)
  const logLambda = clamp(rawControls.logLambda, LOG_LAMBDA_MIN, LOG_LAMBDA_MAX)
  const nsr = clamp(rawControls.nsr, NSR_MIN, NSR_MAX)
  const fraction = clamp(rawFraction, 0, 1)
  const key = `${gamma.toFixed(6)}|${logLambda.toFixed(6)}|${nsr.toFixed(6)}|${fraction.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const lambda = 10 ** logLambda
  const selected = ridgeRisk(gamma, lambda, nsr)
  const selectedSupport = mpSupport(gamma)
  const gScan = scanGamma(fraction)
  const scan = ridgeRisk(gScan, lambda, nsr)
  const scanSupport = mpSupport(gScan)
  const slice = computeSlice(logLambda, nsr)
  const valleyMin = overparameterisedValleyMin(nsr)

  const state: DoubleDescentFrameState = {
    controls: { gamma, logLambda, nsr },
    lambda,
    selected,
    selectedSupport,
    valleyMin,
    fraction,
    scanGamma: gScan,
    scan,
    scanSupport,
    slice,
  }
  cachedFrame = { key, state }
  return state
}
