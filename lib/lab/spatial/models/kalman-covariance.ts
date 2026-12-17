/**
 * Exact discrete-time constant-velocity Kalman filter in 1D (position p, velocity v) and its
 * discrete algebraic Riccati equation (DARE) steady state.
 *
 * Conventions and units.
 * - State vector x_k = [p_k, v_k]^T with position p_k in metres (m) and velocity v_k in m/s.
 * - Fixed sampling interval Δt = 1 s over k = 0, 1, …, 24 (24 predict-update cycles).
 * - Linear constant-velocity kinematics: F(τ) = [[1, τ], [0, 1]], det(F) = 1 (area-preserving shear
 *   in (p, v) phase space).
 * - Continuous-time white-noise acceleration process noise of power spectral density q in m²/s³:
 *   Q(τ) = q · [[τ³/3, τ²/2], [τ²/2, τ]]. Exact Cholesky factor L_Q satisfies L_Q L_Q^T = Q(Δt).
 * - Position-only scalar sensor H = [1, 0] with zero-mean Gaussian noise of variance R = σ_z² (m²),
 *   so z_k = p_k + ν_k, ν_k ~ N(0, σ_z²).
 * - Dimensionless noise ratio ρ = q Δt³ / R governs the DARE fixed point uniquely:
 *   s⁴ − √ρ s³ + (ρ/6 − 2) s² − √ρ s + 1 = 0 with s = √(P⁻_{∞,11}/R + 1) > 1.
 * - Covariance matrices are stored as symmetric tuples Sym2 = [p11, p12, p22] representing
 *   [[p11, p12], [p12, p22]], updated with the Joseph stabilised form so symmetry and positive
 *   definiteness hold to machine precision.
 * - A "2σ ellipse" is the Mahalanobis locus (x − μ)^T P⁻¹ (x − μ) = 4, whose axis-aligned bounding
 *   box matches the marginal intervals μ_p ± 2σ_p and μ_v ± 2σ_v exactly (and encloses 1 − e⁻² ≈
 *   86.47% of 2D Gaussian mass, while each 1D marginal interval encloses 95.45%).
 */

export type Vec2 = [number, number]
/** Symmetric 2×2 matrix [p11, p12, p22] representing [[p11, p12], [p12, p22]]. */
export type Sym2 = [number, number, number]

export const DT = 1
export const STEPS = 24
export const BLACKOUT_START = 11
export const BLACKOUT_END = 15
export const SEED = 17
export const INITIAL_TRUE: Vec2 = [0.4, 0.1]
export const INITIAL_MEAN: Vec2 = [0, 0]
export const INITIAL_COV: Sym2 = [2.0, 0, 1.0]
/** Sub-step fraction dedicated to continuous kinematic prediction before measurement assimilation. */
export const PREDICT_SPLIT = 0.65

export type KalmanControls = {
  /** Sensor position noise σ_z in metres, range [0.1, 2.5]. */
  sigmaZ: number
  /** Process acceleration spectral density q in m²/s³, range [0.01, 2.0]. */
  processQ: number
  /** 0 = observation at every step; 1 = 5-step blackout over k = 11..15. */
  dropout: number
}

export type DareSolution = {
  /** Dimensionless tracking ratio ρ = q Δt³ / R. */
  rho: number
  /** Positive root s = √(P⁻_{∞,11}/R + 1) > 1 of the palindromic DARE quartic. */
  s: number
  /** Steady-state position Kalman gain K_{p,∞} (dimensionless). */
  kp: number
  /** Steady-state velocity Kalman gain K_{v,∞} (s⁻¹). */
  kv: number
  /** Steady-state predicted covariance P_{∞|∞-1}. */
  pPred: Sym2
  /** Steady-state posterior covariance P_{∞|∞}. */
  pPost: Sym2
  /** Steady-state posterior position std σ_{p,∞} (m). */
  sigmaP: number
  /** Steady-state posterior velocity std σ_{v,∞} (m/s). */
  sigmaV: number
  /** Steady-state predicted position std σ⁻_{p,∞} (m). */
  sigmaPPred: number
  /** Steady-state predicted velocity std σ⁻_{v,∞} (m/s). */
  sigmaVPred: number
  /** Steady-state posterior position-velocity correlation ρ_{pv,∞}. */
  correlationPost: number
  /** Steady-state predicted position-velocity correlation ρ⁻_{pv,∞}. */
  correlationPred: number
}

export type CovSummary = {
  lambda1: number
  lambda2: number
  /** Major principal axis angle in radians in (p, v) coordinates. */
  angle: number
  sigmaP: number
  sigmaV: number
  correlation: number
  det: number
  /** Area of the 2σ ellipse (x − μ)^T P⁻¹ (x − μ) ≤ 4 in m²/s. */
  area2Sigma: number
}

export type StepRecord = {
  k: number
  /** True state [p_k, v_k]. */
  truth: Vec2
  /** Noisy position measurement z_k (present even during blackout for counterfactual reference). */
  measurement: number
  /** True if measurement z_k is assimilated at step k. */
  observed: boolean
  /** Predicted mean x̂_{k|k-1}. */
  meanPred: Vec2
  /** Predicted covariance P_{k|k-1}. */
  covPred: Sym2
  /** Posterior mean x̂_{k|k} (equals meanPred when !observed). */
  meanPost: Vec2
  /** Posterior covariance P_{k|k} (equals covPred when !observed). */
  covPost: Sym2
  /** Kalman gain [K_p, K_v] ([0, 0] when !observed). */
  gain: Vec2
  /** Scalar position innovation z_k − p̂_{k|k-1} (0 when !observed). */
  innovation: number
  /** Innovation variance S_k = P⁻_{11} + R (0 when !observed). */
  innovationVar: number
  /** Posterior position error p̂_{k|k} − p_k (m). */
  errorP: number
  /** Posterior velocity error v̂_{k|k} − v_k (m/s). */
  errorV: number
  /** Raw measurement error z_k − p_k (m). */
  rawError: number
  sigmaPPred: number
  sigmaVPred: number
  sigmaP: number
  sigmaV: number
  correlationPred: number
  correlationPost: number
}

export type KalmanRun = {
  controls: { sigmaZ: number; processQ: number; dropout: boolean }
  dare: DareSolution
  /** 25 entries: k = 0 (initial prior) through k = 24. */
  steps: StepRecord[]
  /** RMS posterior position error across k = 1..24 (m). */
  rmsPosError: number
  /** RMS posterior velocity error across k = 1..24 (m/s). */
  rmsVelError: number
  /** RMS raw measurement error across observed steps (m). */
  rmsRawError: number
  /** Count of steps k = 1..24 where |p̂_{k|k} − p_k| ≤ 2σ_p. */
  inside2SigmaCount: number
  /** Theoretical RMS velocity error of naive two-point differencing (z_k − z_{k-1})/Δt (m/s). */
  finiteDiffVelStd: number
  /** Maximum |p| + 2σ_p excursion across all prior and posterior rings and observations (m). */
  maxExtentP: number
  /** Maximum |v| + 2σ_v excursion across all prior and posterior rings (m/s). */
  maxExtentV: number
}

export type ActiveSlice = {
  /** Continuous step coordinate s ∈ [0, STEPS]. */
  s: number
  /** Active integer step k ∈ {0, …, STEPS}. */
  k: number
  /** Phase label at the active timeline position. */
  stage: 'initial' | 'predict' | 'update' | 'blackout'
  /** Interpolated active mean [p, v]. */
  mean: Vec2
  /** Interpolated active covariance P(s). */
  cov: Sym2
  /** Active true state (linearly interpolated on predict sub-step). */
  truth: Vec2
  /** Active Kalman gain [K_p, K_v] at integer step k. */
  gain: Vec2
  /** Partial assimilation weight w ∈ [0, 1] during update sub-step (0 during predict or blackout). */
  updateWeight: number
  sigmaP: number
  sigmaV: number
  correlation: number
  /** Step record for integer step k. */
  step: StepRecord
}

export type KalmanFrameState = {
  run: KalmanRun
  fraction: number
  active: ActiveSlice
}

/** Deterministic Mulberry32 generator so trajectories are identical across runs and platforms. */
function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Standard normal triplet [u1, u2, nu] per step k = 1..STEPS (common random numbers). */
function generateStandardNormals(seed: number, count: number): number[] {
  const rng = mulberry32(seed)
  const values: number[] = []
  while (values.length < count) {
    const u1 = Math.max(1e-12, rng())
    const u2 = rng()
    const r = Math.sqrt(-2 * Math.log(u1))
    values.push(r * Math.cos(2 * Math.PI * u2), r * Math.sin(2 * Math.PI * u2))
  }
  return values.slice(0, count)
}

const STANDARD_NORMALS = generateStandardNormals(SEED, STEPS * 3)

/** Exact continuous white-noise acceleration process covariance Q(τ) = q · [[τ³/3, τ²/2], [τ²/2, τ]]. */
export function processNoise(q: number, dt = DT): Sym2 {
  const dt2 = dt * dt
  return [q * dt2 * dt / 3, q * dt2 / 2, q * dt]
}

/** Exact kinematic state propagation F(τ) x = [p + τ v, v]. */
export function predictState([p, v]: Vec2, dt = DT): Vec2 {
  return [p + dt * v, v]
}

/** Exact covariance prediction F(τ) P F(τ)^T + Q(τ). */
export function predictCovariance([p11, p12, p22]: Sym2, q: number, dt = DT): Sym2 {
  const [q11, q12, q22] = processNoise(q, dt)
  return [
    p11 + 2 * dt * p12 + dt * dt * p22 + q11,
    p12 + dt * p22 + q12,
    p22 + q22,
  ]
}

/** Exact scalar position-only Kalman update using the Joseph stabilised covariance form. */
export function kalmanUpdate(meanPred: Vec2, covPred: Sym2, z: number, r: number): {
  mean: Vec2
  cov: Sym2
  gain: Vec2
  innovation: number
  innovationVar: number
} {
  const [p11, p12, p22] = covPred
  const innovationVar = p11 + r
  const kp = p11 / innovationVar
  const kv = p12 / innovationVar
  const innovation = z - meanPred[0]
  const mean: Vec2 = [meanPred[0] + kp * innovation, meanPred[1] + kv * innovation]
  // Joseph stabilised form: (I − KH) P⁻ (I − KH)^T + K R K^T.
  const m = 1 - kp
  const c11 = m * m * p11 + kp * kp * r
  const c12 = m * (p12 - kv * p11) + kp * kv * r
  const c22 = kv * kv * p11 - 2 * kv * p12 + p22 + kv * kv * r
  return { mean, cov: [c11, c12, c22], gain: [kp, kv], innovation, innovationVar }
}

/**
 * Exact continuous Bayesian assimilation of fraction w ∈ [0, 1] of measurement information:
 * P(w)⁻¹ = (P⁻)⁻¹ + w H^T R⁻¹ H. Matches the prior at w = 0 and kalmanUpdate at w = 1.
 */
export function partialInformationUpdate(meanPred: Vec2, covPred: Sym2, z: number, r: number, weight: number): {
  mean: Vec2
  cov: Sym2
  gain: Vec2
} {
  const w = Math.min(1, Math.max(0, weight))
  if (w <= 0) return { mean: [...meanPred], cov: [...covPred], gain: [0, 0] }
  const [p11, p12, p22] = covPred
  const denom = w * p11 + r
  const kp = w * p11 / denom
  const kv = w * p12 / denom
  const innovation = z - meanPred[0]
  const mean: Vec2 = [meanPred[0] + kp * innovation, meanPred[1] + kv * innovation]
  const c11 = r * p11 / denom
  const c12 = r * p12 / denom
  const c22 = p22 - w * p12 * p12 / denom
  return { mean, cov: [c11, c12, c22], gain: [kp, kv] }
}

/**
 * Exact closed-form analytical solution of the 2×2 Discrete Algebraic Riccati Equation (DARE) for
 * the constant-velocity white-acceleration tracker.
 *
 * Scaling P⁻_∞ by R and Δt reduces the matrix DARE to the palindromic quartic
 * s⁴ − √ρ s³ + (ρ/6 − 2) s² − √ρ s + 1 = 0 in s = √(P⁻_{∞,11}/R + 1) > 1, where ρ = q Δt³ / R.
 * Dividing by s² gives u² − √ρ u + (ρ/6 − 4) = 0 for u = s + 1/s > 2, solved in radicals.
 */
export function solveDare(q: number, sigmaZ: number, dt = DT): DareSolution {
  const r = sigmaZ * sigmaZ
  const rho = q * dt * dt * dt / r
  const sqrtRho = Math.sqrt(rho)
  const u = (sqrtRho + Math.sqrt(rho / 3 + 16)) / 2
  const s = (u + Math.sqrt(Math.max(0, u * u - 4))) / 2
  const a = s * s - 1
  const b = s * sqrtRho
  const c = a * b / (a + 1) + rho / 2
  const kp = a / (a + 1)
  const kv = b / (dt * (a + 1))
  const pPred: Sym2 = [r * a, r * b / dt, r * c / (dt * dt)]
  const pPost: Sym2 = [r * kp, r * kv, r * (c - rho) / (dt * dt)]
  const sigmaP = Math.sqrt(pPost[0])
  const sigmaV = Math.sqrt(pPost[2])
  const sigmaPPred = Math.sqrt(pPred[0])
  const sigmaVPred = Math.sqrt(pPred[2])
  return {
    rho,
    s,
    kp,
    kv,
    pPred,
    pPost,
    sigmaP,
    sigmaV,
    sigmaPPred,
    sigmaVPred,
    correlationPost: pPost[1] / (sigmaP * sigmaV),
    correlationPred: pPred[1] / (sigmaPPred * sigmaVPred),
  }
}

/** Direct discrete Riccati recursion for independent numerical verification of solveDare. */
export function iterateRiccati(q: number, sigmaZ: number, steps: number, dt = DT, initialCov: Sym2 = INITIAL_COV): {
  pPred: Sym2
  pPost: Sym2
  kp: number
  kv: number
} {
  const r = sigmaZ * sigmaZ
  let p: Sym2 = [...initialCov]
  let pPred: Sym2 = predictCovariance(p, q, dt)
  let kp = 0
  let kv = 0
  for (let i = 0; i < steps; i++) {
    pPred = predictCovariance(p, q, dt)
    const upd = kalmanUpdate([0, 0], pPred, 0, r)
    p = upd.cov
    kp = upd.gain[0]
    kv = upd.gain[1]
  }
  return { pPred, pPost: p, kp, kv }
}

/**
 * Exact eigendecomposition, marginal standard deviations, correlation, and 2σ ellipse area of a
 * symmetric 2×2 positive-definite covariance matrix.
 */
export function covEigen([a, b, c]: Sym2): CovSummary {
  const trace = a + c
  const det = Math.max(0, a * c - b * b)
  const halfDiff = (a - c) / 2
  const rad = Math.hypot(halfDiff, b)
  const lambda1 = trace / 2 + rad
  const lambda2 = lambda1 > 0 ? Math.max(0, det / lambda1) : 0
  const angle = 0.5 * Math.atan2(2 * b, a - c)
  const sigmaP = Math.sqrt(Math.max(0, a))
  const sigmaV = Math.sqrt(Math.max(0, c))
  const denom = sigmaP * sigmaV
  return {
    lambda1,
    lambda2,
    angle,
    sigmaP,
    sigmaV,
    correlation: denom > 0 ? Math.max(-1, Math.min(1, b / denom)) : 0,
    det,
    area2Sigma: 4 * Math.PI * Math.sqrt(det),
  }
}

/** Lower-triangular Cholesky factor [l11, l21, l22] satisfying L L^T = cov, twist-free for meshing. */
export function cholesky2([a, b, c]: Sym2): [number, number, number] {
  const l11 = Math.sqrt(Math.max(1e-18, a))
  const l21 = b / l11
  const l22 = Math.sqrt(Math.max(1e-18, c - l21 * l21))
  return [l11, l21, l22]
}

/** Point on the c-sigma ellipse (x − μ)^T P⁻¹ (x − μ) = c² using canonical Cholesky angle α. */
export function ellipsePoint(mean: Vec2, cov: Sym2, alpha: number, sigma = 2): Vec2 {
  const [l11, l21, l22] = cholesky2(cov)
  const ca = Math.cos(alpha)
  const sa = Math.sin(alpha)
  return [
    mean[0] + sigma * l11 * ca,
    mean[1] + sigma * (l21 * ca + l22 * sa),
  ]
}

/** Squared Mahalanobis distance (x − μ)^T P⁻¹ (x − μ). */
export function mahalanobisSq([px, vx]: Vec2, [mp, mv]: Vec2, [a, b, c]: Sym2): number {
  const dp = px - mp
  const dv = vx - mv
  const det = a * c - b * b
  return (c * dp * dp - 2 * b * dp * dv + a * dv * dv) / det
}

/** Exact RMS velocity error of naive two-point position differencing (z_k − z_{k-1})/Δt vs true v_k. */
export function finiteDiffVelocityStd(q: number, sigmaZ: number, dt = DT): number {
  return Math.sqrt(2 * sigmaZ * sigmaZ / (dt * dt) + q * dt / 3)
}

/**
 * Naive diagonal-covariance filter (zeroing P_{pv} after each step) to quantify failure when
 * position-velocity shear correlation is discarded: K_v stays 0 and P_{vv} grows linearly forever.
 */
export function diagonalFilterVariance(q: number, sigmaZ: number, steps: number, dt = DT, initialCov: Sym2 = INITIAL_COV): {
  sigmaP: number
  sigmaV: number
  kv: number
} {
  const r = sigmaZ * sigmaZ
  let p11 = initialCov[0]
  let p22 = initialCov[2]
  for (let i = 0; i < steps; i++) {
    const [q11, , q22] = processNoise(q, dt)
    const pred11 = p11 + dt * dt * p22 + q11
    const pred22 = p22 + q22
    const kp = pred11 / (pred11 + r)
    p11 = (1 - kp) * pred11
    p22 = pred22
  }
  return { sigmaP: Math.sqrt(p11), sigmaV: Math.sqrt(p22), kv: 0 }
}

/** Exact analytical covariance after m consecutive blackout steps starting from cov0. */
export function blackoutCovariance(cov0: Sym2, q: number, missedSteps: number, dt = DT): Sym2 {
  return predictCovariance(cov0, q, missedSteps * dt)
}

/** Sampling curve of DARE steady-state K_{p,∞} and σ_{p,∞} over log10(q Δt³ / R) ∈ [minLog, maxLog]. */
export function dareSweep(sigmaZ: number, minLog = -3, maxLog = 2.5, count = 72, dt = DT): {
  logRho: number
  rho: number
  kp: number
  kv: number
  sigmaP: number
}[] {
  const r = sigmaZ * sigmaZ
  const out: { logRho: number; rho: number; kp: number; kv: number; sigmaP: number }[] = []
  for (let i = 0; i < count; i++) {
    const logRho = minLog + (maxLog - minLog) * i / (count - 1)
    const rho = 10 ** logRho
    const q = rho * r / (dt * dt * dt)
    const d = solveDare(q, sigmaZ, dt)
    out.push({ logRho, rho, kp: d.kp, kv: d.kv, sigmaP: d.sigmaP })
  }
  return out
}

const runCache = new Map<string, KalmanRun>()

/** Run the exact 24-step constant-velocity Kalman filter for the active controls (cached). */
export function simulateRun(controls: KalmanControls): KalmanRun {
  const sigmaZ = Math.max(0.05, controls.sigmaZ)
  const processQ = Math.max(1e-4, controls.processQ)
  const dropout = controls.dropout >= 0.5
  const key = `${sigmaZ.toFixed(4)}|${processQ.toFixed(4)}|${dropout ? 1 : 0}`
  const hit = runCache.get(key)
  if (hit) return hit

  const r = sigmaZ * sigmaZ
  const sq = Math.sqrt(processQ)
  const dare = solveDare(processQ, sigmaZ, DT)

  let truth: Vec2 = [...INITIAL_TRUE]
  let mean: Vec2 = [...INITIAL_MEAN]
  let cov: Sym2 = [...INITIAL_COV]

  const initSummary = covEigen(cov)
  const steps: StepRecord[] = [{
    k: 0,
    truth: [...truth],
    measurement: truth[0],
    observed: true,
    meanPred: [...mean],
    covPred: [...cov],
    meanPost: [...mean],
    covPost: [...cov],
    gain: [0, 0],
    innovation: 0,
    innovationVar: 0,
    errorP: mean[0] - truth[0],
    errorV: mean[1] - truth[1],
    rawError: 0,
    sigmaPPred: initSummary.sigmaP,
    sigmaVPred: initSummary.sigmaV,
    sigmaP: initSummary.sigmaP,
    sigmaV: initSummary.sigmaV,
    correlationPred: initSummary.correlation,
    correlationPost: initSummary.correlation,
  }]

  let sumSqPos = 0
  let sumSqVel = 0
  let sumSqRaw = 0
  let obsCount = 0
  let inside2SigmaCount = 0
  let maxExtentP = Math.max(Math.abs(truth[0]), Math.abs(mean[0]) + 2 * initSummary.sigmaP)
  let maxExtentV = Math.max(Math.abs(truth[1]), Math.abs(mean[1]) + 2 * initSummary.sigmaV)

  const invSqrt3 = 1 / Math.sqrt(3)
  const halfSqrt3 = Math.sqrt(3) / 2

  for (let k = 1; k <= STEPS; k++) {
    const u1 = STANDARD_NORMALS[(k - 1) * 3]
    const u2 = STANDARD_NORMALS[(k - 1) * 3 + 1]
    const nu = STANDARD_NORMALS[(k - 1) * 3 + 2]

    // Exact correlated process disturbance w_k = L_Q [u1, u2]^T.
    const wp = sq * (DT ** 1.5) * invSqrt3 * u1
    const wv = sq * Math.sqrt(DT) * (halfSqrt3 * u1 + 0.5 * u2)
    truth = [truth[0] + DT * truth[1] + wp, truth[1] + wv]
    const measurement = truth[0] + sigmaZ * nu
    const observed = !(dropout && k >= BLACKOUT_START && k <= BLACKOUT_END)

    const meanPred = predictState(mean, DT)
    const covPred = predictCovariance(cov, processQ, DT)
    const predSum = covEigen(covPred)

    let meanPost: Vec2 = [...meanPred]
    let covPost: Sym2 = [...covPred]
    let gain: Vec2 = [0, 0]
    let innovation = 0
    let innovationVar = 0

    if (observed) {
      const upd = kalmanUpdate(meanPred, covPred, measurement, r)
      meanPost = upd.mean
      covPost = upd.cov
      gain = upd.gain
      innovation = upd.innovation
      innovationVar = upd.innovationVar
      sumSqRaw += (measurement - truth[0]) ** 2
      obsCount++
    }

    const postSum = covEigen(covPost)
    const errorP = meanPost[0] - truth[0]
    const errorV = meanPost[1] - truth[1]
    sumSqPos += errorP * errorP
    sumSqVel += errorV * errorV
    if (Math.abs(errorP) <= 2 * postSum.sigmaP) inside2SigmaCount++

    maxExtentP = Math.max(
      maxExtentP,
      Math.abs(truth[0]),
      observed ? Math.abs(measurement) : 0,
      Math.abs(meanPred[0]) + 2 * predSum.sigmaP,
      Math.abs(meanPost[0]) + 2 * postSum.sigmaP,
    )
    maxExtentV = Math.max(
      maxExtentV,
      Math.abs(truth[1]),
      Math.abs(meanPred[1]) + 2 * predSum.sigmaV,
      Math.abs(meanPost[1]) + 2 * postSum.sigmaV,
    )

    steps.push({
      k,
      truth: [...truth],
      measurement,
      observed,
      meanPred,
      covPred,
      meanPost,
      covPost,
      gain,
      innovation,
      innovationVar,
      errorP,
      errorV,
      rawError: measurement - truth[0],
      sigmaPPred: predSum.sigmaP,
      sigmaVPred: predSum.sigmaV,
      sigmaP: postSum.sigmaP,
      sigmaV: postSum.sigmaV,
      correlationPred: predSum.correlation,
      correlationPost: postSum.correlation,
    })
    mean = meanPost
    cov = covPost
  }

  const run: KalmanRun = {
    controls: { sigmaZ, processQ, dropout },
    dare,
    steps,
    rmsPosError: Math.sqrt(sumSqPos / STEPS),
    rmsVelError: Math.sqrt(sumSqVel / STEPS),
    rmsRawError: obsCount > 0 ? Math.sqrt(sumSqRaw / obsCount) : 0,
    inside2SigmaCount,
    finiteDiffVelStd: finiteDiffVelocityStd(processQ, sigmaZ, DT),
    maxExtentP,
    maxExtentV,
  }
  if (runCache.size > 120) runCache.clear()
  runCache.set(key, run)
  return run
}

let cachedFrame: { key: string; state: KalmanFrameState } | undefined

/**
 * Complete frame state for the Lab scene, readouts and SVG plate, cached on its inputs.
 * Scrubbing `fraction` ∈ [0, 1] glides continuously through all 24 predict-then-update cycles.
 */
export function frameState(controls: KalmanControls, fraction: number): KalmanFrameState {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0))
  const key = `${controls.sigmaZ.toFixed(4)}|${controls.processQ.toFixed(4)}|${controls.dropout >= 0.5 ? 1 : 0}|${f.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const run = simulateRun(controls)
  const s = f * STEPS

  let active: ActiveSlice
  if (s <= 1e-9) {
    const step0 = run.steps[0]
    active = {
      s: 0,
      k: 0,
      stage: 'initial',
      mean: [...step0.meanPost],
      cov: [...step0.covPost],
      truth: [...step0.truth],
      gain: [0, 0],
      updateWeight: 0,
      sigmaP: step0.sigmaP,
      sigmaV: step0.sigmaV,
      correlation: step0.correlationPost,
      step: step0,
    }
  } else {
    const k = Math.min(STEPS, Math.ceil(s))
    const prev = run.steps[k - 1]
    const curr = run.steps[k]
    const local = s - (k - 1) // in (0, 1]
    if (local <= PREDICT_SPLIT) {
      const tau = local / PREDICT_SPLIT
      const mean = predictState(prev.meanPost, tau * DT)
      const cov = predictCovariance(prev.covPost, run.controls.processQ, tau * DT)
      const sum = covEigen(cov)
      const truth: Vec2 = [
        prev.truth[0] + tau * (curr.truth[0] - prev.truth[0]),
        prev.truth[1] + tau * (curr.truth[1] - prev.truth[1]),
      ]
      active = {
        s: (k - 1) + tau,
        k,
        stage: curr.observed ? 'predict' : 'blackout',
        mean,
        cov,
        truth,
        gain: [0, 0],
        updateWeight: 0,
        sigmaP: sum.sigmaP,
        sigmaV: sum.sigmaV,
        correlation: sum.correlation,
        step: curr,
      }
    } else if (!curr.observed) {
      active = {
        s: k,
        k,
        stage: 'blackout',
        mean: [...curr.meanPost],
        cov: [...curr.covPost],
        truth: [...curr.truth],
        gain: [0, 0],
        updateWeight: 0,
        sigmaP: curr.sigmaP,
        sigmaV: curr.sigmaV,
        correlation: curr.correlationPost,
        step: curr,
      }
    } else {
      const w = (local - PREDICT_SPLIT) / (1 - PREDICT_SPLIT)
      const upd = partialInformationUpdate(curr.meanPred, curr.covPred, curr.measurement, run.controls.sigmaZ ** 2, w)
      const sum = covEigen(upd.cov)
      active = {
        s: k,
        k,
        stage: 'update',
        mean: upd.mean,
        cov: upd.cov,
        truth: [...curr.truth],
        gain: upd.gain,
        updateWeight: w,
        sigmaP: sum.sigmaP,
        sigmaV: sum.sigmaV,
        correlation: sum.correlation,
        step: curr,
      }
    }
  }

  const state: KalmanFrameState = { run, fraction: f, active }
  cachedFrame = { key, state }
  return state
}
