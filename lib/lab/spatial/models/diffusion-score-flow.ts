/**
 * Exact score-based diffusion and Song et al. (2021) Probability Flow ODE for a 2D symmetric
 * Gaussian mixture under the Variance-Preserving (VP) Ornstein-Uhlenbeck forward process.
 *
 * Conventions and units.
 * - State space is ℝ² with dimensionless coordinates x = (x₁, x₂). Diffusion time t runs from
 *   t = 0 (clean data distribution p₀) to t = 1 (near-isotropic noise prior p₁ ≈ N(0, I₂)).
 * - Target data p₀(x) is an equal-weight mixture of K ∈ {3, 4} isotropic Gaussians of base
 *   standard deviation σ₀ = 0.25 centred on the K-th roots of unity at radius R₀:
 *     μ_k(0) = R₀ (cos(2πk/K), sin(2πk/K)),  k = 0, ..., K − 1.
 * - Forward VP-SDE: dx = −½ β(t) x dt + √β(t) dW_t with linear noise schedule
 *     β(t) = β_min + t (β_max − β_min),  β_min = 0.1,  β_max = 10.0.
 *   Its exact transition kernel is x_t = √ᾱ(t) x₀ + √(1 − ᾱ(t)) ε, ε ~ N(0, I₂), where
 *     ᾱ(t) = exp(−∫₀ᵗ β(s) ds) = exp(−β_min t − ½(β_max − β_min) t²).
 * - Exact marginal density p_t(x) is a K-component Gaussian mixture with shrunk centres
 *     μ_k(t) = √ᾱ(t) μ_k(0)  and isotropic variance  v(t) = ᾱ(t) σ₀² + 1 − ᾱ(t).
 * - Exact Stein score s_t(x) = ∇_x log p_t(x) = (μ̂(x, t) − x) / v(t), where
 *     μ̂(x, t) = Σ_k w_k(x, t) μ_k(t)  and  w_k(x, t) ∝ exp(−‖x − μ_k(t)‖² / (2 v(t))).
 * - Exact score divergence ∇·s_t(x) = (R(t)² − ‖μ̂(x, t)‖²) / v(t)² − 2 / v(t), where
 *   R(t) = √ᾱ(t) R₀.
 * - Scaled Probability Flow ODE (dx/dt forward in t; integrated backward from t = 1 to t = 0):
 *     dx/dt = −½ β(t) (x + w s_t(x)).
 *   At w = 1 this is Song et al.'s exact Probability Flow ODE satisfying the Fokker-Planck
 *   continuity equation ∂_t p_t + ∇·(f_PF p_t) = 0, so d/dt log p_t(x(t)) = −∇·f_PF(x(t), t).
 *   At w = 2 it equals Anderson's reverse-SDE drift with Brownian noise naively dropped.
 * - Timeline fraction u ∈ [0, 1] maps to reverse sampling time t = 1 − u (top noise cloud at u = 0
 *   flowing downward to clean data modes at u = 1).
 * - Log-SNR is reported in nats: log-SNR(t) = ln(ᾱ(t) / (1 − ᾱ(t))) for t > 0.
 */

export type Vec2 = [number, number]

export type DiffusionControls = {
  /** Mode separation radius R₀ at t = 0 (dimensionless, 0.5 to 2.2). */
  radius: number
  /** Score scale / guidance factor w (dimensionless, 0.5 to 2.0; w = 1 is exact PF-ODE). */
  guidance: number
  /** Number of symmetric mixture modes (3 for triangle, 4 for square ring). */
  modes: number
}

export type ScoreEval = {
  density: number
  logDensity: number
  score: Vec2
  posteriorMean: Vec2
  weights: number[]
  maxWeight: number
  divergence: number
}

export type Trajectory = {
  index: number
  angle: number
  /** States sampled at t_s = 1 − s / RK4_STEPS for s = 0, ..., RK4_STEPS. */
  points: Vec2[]
  /** Exact score s_t(x(t)) at each grid step. */
  scores: Vec2[]
  /** Posterior top-mode responsibility max_k w_k(x(t), t) at each grid step. */
  maxWeights: number[]
  /** Log-density tracked by integrating d(log p)/dt = −∇·f_PF from log p₁(x(1)). */
  logDensityOde: number[]
  /** Exact closed-form log p_t(x(t)) at each grid step. */
  logDensityExact: number[]
  terminalMode: number
  terminalDistance: number
  logDensityError: number
}

export type TimeProfileSample = {
  t: number
  alphaBar: number
  variance: number
  /** Clamped finite log-SNR in nats at t >= LOG_SNR_T_MIN; Infinity at t = 0. */
  logSnr: number
  meanScoreNorm: number
  meanConfidence: number
  meanRadius: number
}

export type DiffusionRun = {
  controls: DiffusionControls
  modeCount: 3 | 4
  modes0: Vec2[]
  /** Exact symmetry-breaking (speciation) time t* where ∇² log p_t(0) = 0. */
  splitTime: number
  /** Time where ᾱ(t) = 0.5 (log-SNR = 0 nats). */
  snrOneTime: number
  trajectories: Trajectory[]
  /** Ordered from t = 0 to t = 1 (length RK4_STEPS + 1). */
  profile: TimeProfileSample[]
  meanTerminalDistance: number
  maxTerminalDistance: number
  meanTerminalRadius: number
  maxTrajectoryRadius: number
  maxLogDensityError: number
}

export type DiffusionSlice = {
  fraction: number
  t: number
  beta: number
  alphaBar: number
  variance: number
  sigma: number
  /** Natural log-SNR in nats, or null at t = 0 where ᾱ = 1 (infinite SNR). */
  logSnr: number | null
  modesT: Vec2[]
  positions: Vec2[]
  scores: Vec2[]
  meanScoreNorm: number
  meanConfidence: number
  meanRadius: number
  originHessianEigenvalue: number
  isMultimodal: boolean
}

export type DiffusionFrameState = {
  run: DiffusionRun
  slice: DiffusionSlice
}

export const BETA_MIN = 0.1
export const BETA_MAX = 10.0
export const SIGMA_0 = 0.25
export const TRAJECTORY_COUNT = 18
export const RK4_STEPS = 100
/** Median radius √(2 ln 2) ≈ 1.17741 of the 2D standard normal N(0, I₂). */
export const INIT_RADIUS = Math.sqrt(2 * Math.log(2))
export const LOG_SNR_T_MIN = 0.01

const TAU = 2 * Math.PI
const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

export const normaliseModes = (modes: number): 3 | 4 => (Math.round(modes) >= 4 ? 4 : 3)

/** Linear VP noise rate β(t) = β_min + t (β_max − β_min). */
export function beta(t: number): number {
  const tc = clamp(t, 0, 1)
  return BETA_MIN + tc * (BETA_MAX - BETA_MIN)
}

/** Exact cumulative noise integral ∫₀ᵗ β(s) ds. */
export function integratedBeta(t: number): number {
  const tc = clamp(t, 0, 1)
  return BETA_MIN * tc + 0.5 * (BETA_MAX - BETA_MIN) * tc * tc
}

/** Signal retention factor ᾱ(t) = exp(−∫₀ᵗ β(s) ds). */
export function alphaBar(t: number): number {
  return Math.exp(-integratedBeta(t))
}

/** Per-component isotropic marginal variance v(t) = ᾱ(t) σ₀² + (1 − ᾱ(t)). */
export function componentVariance(t: number): number {
  const ab = alphaBar(t)
  return ab * SIGMA_0 * SIGMA_0 + (1 - ab)
}

/** Schedule log signal-to-noise ratio ln(ᾱ(t) / (1 − ᾱ(t))) in nats. Returns Infinity at t = 0. */
export function logSnr(t: number): number {
  const tc = clamp(t, 0, 1)
  if (tc <= 0) return Infinity
  const ab = alphaBar(tc)
  const noise = 1 - ab
  if (noise <= 0) return Infinity
  return Math.log(ab / noise)
}

/** Exact time t ∈ [0, 1] achieving a given ᾱ ∈ [ᾱ(1), 1]. */
export function timeForAlphaBar(targetAlphaBar: number): number {
  if (targetAlphaBar >= 1) return 0
  if (targetAlphaBar <= alphaBar(1)) return 1
  const integral = -Math.log(targetAlphaBar)
  const slope = BETA_MAX - BETA_MIN
  return (-BETA_MIN + Math.sqrt(BETA_MIN * BETA_MIN + 2 * slope * integral)) / slope
}

/**
 * Exact speciation (symmetry-breaking) time t* where the Hessian of log p_t(x) at the origin
 * switches from negative definite (unimodal bell) to positive definite (K distinct modes):
 *   R(t*)² = 2 v(t*)  ⇔  ᾱ(t*) = 2 / (R₀² + 2(1 − σ₀²)).
 * Identical for every regular K-gon with K >= 3 because (1/K) Σ μ_k μ_kᵀ = (R₀²/2) I₂.
 */
export function speciationTime(radius: number): number {
  const abStar = 2 / (radius * radius + 2 * (1 - SIGMA_0 * SIGMA_0))
  return timeForAlphaBar(abStar)
}

/** Exact double eigenvalue of ∇² log p_t(0): negative when unimodal, positive when multimodal. */
export function originHessianEigenvalue(radius: number, t: number): number {
  const ab = alphaBar(t)
  const vt = ab * SIGMA_0 * SIGMA_0 + (1 - ab)
  const r2 = ab * radius * radius
  return (r2 / (2 * vt) - 1) / vt
}

/** Mode centres μ_k(t) = √ᾱ(t) R₀ (cos(2πk/K), sin(2πk/K)) at time t. */
export function modeCentres(radius: number, modes: number, t = 0): Vec2[] {
  const kCount = normaliseModes(modes)
  const r = Math.sqrt(alphaBar(t)) * radius
  const centres: Vec2[] = []
  for (let k = 0; k < kCount; k++) {
    const angle = TAU * k / kCount
    centres.push([r * Math.cos(angle), r * Math.sin(angle)])
  }
  return centres
}

/** Deterministic initial noise ring at t = 1 (half-step offset avoids every Voronoi separatrix). */
export function initialNoiseRing(count = TRAJECTORY_COUNT): { angle: number; point: Vec2 }[] {
  const ring: { angle: number; point: Vec2 }[] = []
  for (let i = 0; i < count; i++) {
    const angle = TAU * (i + 0.5) / count
    ring.push({ angle, point: [INIT_RADIUS * Math.cos(angle), INIT_RADIUS * Math.sin(angle)] })
  }
  return ring
}

/**
 * Exact marginal density p_t(x), log p_t(x), Stein score s_t(x) = ∇_x log p_t(x),
 * posterior responsibilities w_k(x, t) and analytical divergence ∇·s_t(x).
 */
export function evaluateScore(point: Vec2, t: number, radius: number, modes: number): ScoreEval {
  const kCount = normaliseModes(modes)
  const tc = clamp(t, 0, 1)
  const ab = alphaBar(tc)
  const sab = Math.sqrt(ab)
  const vt = ab * SIGMA_0 * SIGMA_0 + (1 - ab)
  const inv2v = 0.5 / vt
  const rT = sab * radius
  const [x, y] = point

  const mus: Vec2[] = []
  const logs: number[] = []
  let maxLog = -Infinity
  for (let k = 0; k < kCount; k++) {
    const angle = TAU * k / kCount
    const mx = rT * Math.cos(angle)
    const my = rT * Math.sin(angle)
    mus.push([mx, my])
    const dx = x - mx
    const dy = y - my
    const l = -(dx * dx + dy * dy) * inv2v
    logs.push(l)
    if (l > maxLog) maxLog = l
  }

  let z = 0
  const exps: number[] = []
  for (let k = 0; k < kCount; k++) {
    const e = Math.exp(logs[k] - maxLog)
    exps.push(e)
    z += e
  }

  const weights: number[] = []
  let mux = 0
  let muy = 0
  let maxWeight = 0
  for (let k = 0; k < kCount; k++) {
    const wk = exps[k] / z
    weights.push(wk)
    if (wk > maxWeight) maxWeight = wk
    mux += wk * mus[k][0]
    muy += wk * mus[k][1]
  }

  const logDensity = maxLog + Math.log(z) - Math.log(kCount * TAU * vt)
  const density = Math.exp(logDensity)
  const score: Vec2 = [(mux - x) / vt, (muy - y) / vt]
  const divergence = (rT * rT - (mux * mux + muy * muy)) / (vt * vt) - 2 / vt

  return {
    density,
    logDensity,
    score,
    posteriorMean: [mux, muy],
    weights,
    maxWeight,
    divergence,
  }
}

/**
 * Exact posterior denoiser E[x₀ | x_t = x] via Tweedie's identity:
 *   x̂₀(x, t) = (x + (1 − ᾱ(t)) s_t(x)) / √ᾱ(t).
 */
export function tweedieDenoiser(point: Vec2, t: number, radius: number, modes: number): Vec2 {
  const tc = clamp(t, 0, 1)
  const ab = alphaBar(tc)
  const sab = Math.sqrt(ab)
  const { score } = evaluateScore(point, tc, radius, modes)
  return [(point[0] + (1 - ab) * score[0]) / sab, (point[1] + (1 - ab) * score[1]) / sab]
}

/** Probability Flow ODE right-hand side dx/dt = −½ β(t) (x + w s_t(x)). */
export function probabilityFlowDrift(point: Vec2, t: number, controls: DiffusionControls): Vec2 {
  const { score } = evaluateScore(point, t, controls.radius, controls.modes)
  const factor = -0.5 * beta(t)
  return [
    factor * (point[0] + controls.guidance * score[0]),
    factor * (point[1] + controls.guidance * score[1]),
  ]
}

/** Single RK4 step for the augmented system (x, log p) over step dt (negative for reverse flow). */
function rk4AugmentedStep(
  x: number,
  y: number,
  logP: number,
  t: number,
  dt: number,
  radius: number,
  guidance: number,
  modeCount: 3 | 4,
): [number, number, number] {
  const rhs = (px: number, py: number, pt: number): [number, number, number] => {
    const ev = evaluateScore([px, py], pt, radius, modeCount)
    const b = beta(pt)
    return [
      -0.5 * b * (px + guidance * ev.score[0]),
      -0.5 * b * (py + guidance * ev.score[1]),
      0.5 * b * (2 + guidance * ev.divergence),
    ]
  }
  const [k1x, k1y, k1l] = rhs(x, y, t)
  const [k2x, k2y, k2l] = rhs(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, t + 0.5 * dt)
  const [k3x, k3y, k3l] = rhs(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, t + 0.5 * dt)
  const [k4x, k4y, k4l] = rhs(x + dt * k3x, y + dt * k3y, t + dt)
  return [
    x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x),
    y + (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y),
    logP + (dt / 6) * (k1l + 2 * k2l + 2 * k3l + k4l),
  ]
}

/** Integrate one point along the Probability Flow ODE from tStart to tEnd via RK4. */
export function integratePoint(
  start: Vec2,
  controls: DiffusionControls,
  tStart = 1,
  tEnd = 0,
  steps = RK4_STEPS,
): { point: Vec2; logDensityOde: number; logDensityExact: number } {
  const modeCount = normaliseModes(controls.modes)
  const dt = (tEnd - tStart) / steps
  let x = start[0]
  let y = start[1]
  let logP = evaluateScore(start, tStart, controls.radius, modeCount).logDensity
  for (let s = 0; s < steps; s++) {
    const t = tStart + s * dt
    ;[x, y, logP] = rk4AugmentedStep(x, y, logP, t, dt, controls.radius, controls.guidance, modeCount)
  }
  const exact = evaluateScore([x, y], tEnd, controls.radius, modeCount).logDensity
  return { point: [x, y], logDensityOde: logP, logDensityExact: exact }
}

/** Timeline fraction u ∈ [0, 1] maps linearly from noise t = 1 down to clean data t = 0. */
export const timeOfFraction = (fraction: number): number => 1 - clamp(fraction, 0, 1)

let cachedRun: { key: string; run: DiffusionRun } | undefined
let cachedFrame: { key: string; frame: DiffusionFrameState } | undefined

/**
 * Integrate all 18 deterministic Probability Flow ODE trajectories from t = 1 down to t = 0
 * and compute the full time profile. Cached on (radius, guidance, modes).
 */
export function solveRun(controls: DiffusionControls): DiffusionRun {
  const radius = clamp(controls.radius, 0.2, 3.5)
  const guidance = clamp(controls.guidance, 0.2, 3.0)
  const modeCount = normaliseModes(controls.modes)
  const key = `${radius}|${guidance}|${modeCount}`
  if (cachedRun?.key === key) return cachedRun.run

  const modes0 = modeCentres(radius, modeCount, 0)
  const ring = initialNoiseRing(TRAJECTORY_COUNT)
  const dt = -1 / RK4_STEPS
  const trajectories: Trajectory[] = []
  let maxTrajectoryRadius = INIT_RADIUS
  let sumTerminalDist = 0
  let maxTerminalDist = 0
  let sumTerminalRad = 0
  let maxLogDensityError = 0

  for (let i = 0; i < ring.length; i++) {
    const { angle, point: start } = ring[i]
    let x = start[0]
    let y = start[1]
    const initEval = evaluateScore(start, 1, radius, modeCount)
    let logPOde = initEval.logDensity

    const points: Vec2[] = [[x, y]]
    const scores: Vec2[] = [initEval.score]
    const maxWeights: number[] = [initEval.maxWeight]
    const logDensityOde: number[] = [logPOde]
    const logDensityExact: number[] = [initEval.logDensity]

    for (let s = 0; s < RK4_STEPS; s++) {
      const t = 1 + s * dt
      ;[x, y, logPOde] = rk4AugmentedStep(x, y, logPOde, t, dt, radius, guidance, modeCount)
      const nextT = Math.max(0, 1 + (s + 1) * dt)
      const ev = evaluateScore([x, y], nextT, radius, modeCount)
      points.push([x, y])
      scores.push(ev.score)
      maxWeights.push(ev.maxWeight)
      logDensityOde.push(logPOde)
      logDensityExact.push(ev.logDensity)
      const rad = Math.hypot(x, y)
      if (rad > maxTrajectoryRadius) maxTrajectoryRadius = rad
    }

    let terminalMode = 0
    let terminalDistance = Infinity
    for (let k = 0; k < modeCount; k++) {
      const d = Math.hypot(x - modes0[k][0], y - modes0[k][1])
      if (d < terminalDistance) {
        terminalDistance = d
        terminalMode = k
      }
    }
    const logDensityError = Math.abs(logDensityOde[RK4_STEPS] - logDensityExact[RK4_STEPS])
    sumTerminalDist += terminalDistance
    if (terminalDistance > maxTerminalDist) maxTerminalDist = terminalDistance
    sumTerminalRad += Math.hypot(x, y)
    if (logDensityError > maxLogDensityError) maxLogDensityError = logDensityError

    trajectories.push({
      index: i,
      angle,
      points,
      scores,
      maxWeights,
      logDensityOde,
      logDensityExact,
      terminalMode,
      terminalDistance,
      logDensityError,
    })
  }

  // Time profile ordered from t = 0 (index 0) to t = 1 (index RK4_STEPS).
  const profile: TimeProfileSample[] = []
  for (let idx = 0; idx <= RK4_STEPS; idx++) {
    const t = idx / RK4_STEPS
    const trajIdx = RK4_STEPS - idx
    let sumScore = 0
    let sumConf = 0
    let sumRad = 0
    for (const traj of trajectories) {
      const [px, py] = traj.points[trajIdx]
      const [sx, sy] = traj.scores[trajIdx]
      sumScore += Math.hypot(sx, sy)
      sumConf += traj.maxWeights[trajIdx]
      sumRad += Math.hypot(px, py)
    }
    profile.push({
      t,
      alphaBar: alphaBar(t),
      variance: componentVariance(t),
      logSnr: logSnr(t),
      meanScoreNorm: sumScore / trajectories.length,
      meanConfidence: sumConf / trajectories.length,
      meanRadius: sumRad / trajectories.length,
    })
  }

  const run: DiffusionRun = {
    controls: { radius, guidance, modes: modeCount },
    modeCount,
    modes0,
    splitTime: speciationTime(radius),
    snrOneTime: timeForAlphaBar(0.5),
    trajectories,
    profile,
    meanTerminalDistance: sumTerminalDist / trajectories.length,
    maxTerminalDistance: maxTerminalDist,
    meanTerminalRadius: sumTerminalRad / trajectories.length,
    maxTrajectoryRadius,
    maxLogDensityError,
  }
  cachedRun = { key, run }
  return run
}

/**
 * Full Lab frame state at timeline fraction u ∈ [0, 1] (active time t = 1 − u).
 * Uses a single RK4 sub-step from the nearest saved ODE grid point for exact smooth scrubbing.
 * Cached on its inputs so scene, readouts and plate share one fast calculation.
 */
export function frameState(controls: DiffusionControls, fraction: number): DiffusionFrameState {
  const frac = clamp(fraction, 0, 1)
  const modeCount = normaliseModes(controls.modes)
  const key = `${controls.radius}|${controls.guidance}|${modeCount}|${frac}`
  if (cachedFrame?.key === key) return cachedFrame.frame

  const run = solveRun(controls)
  const { radius, guidance } = run.controls
  const t = timeOfFraction(frac)
  const stepPos = (1 - t) * RK4_STEPS
  const nearest = clamp(Math.round(stepPos), 0, RK4_STEPS)
  const tNearest = 1 - nearest / RK4_STEPS
  const dt = t - tNearest

  const positions: Vec2[] = []
  const scores: Vec2[] = []
  let sumScore = 0
  let sumConf = 0
  let sumRad = 0

  for (const traj of run.trajectories) {
    let [x, y] = traj.points[nearest]
    if (Math.abs(dt) > 1e-12) {
      ;[x, y] = rk4AugmentedStep(x, y, 0, tNearest, dt, radius, guidance, modeCount)
    }
    const ev = evaluateScore([x, y], t, radius, modeCount)
    positions.push([x, y])
    scores.push(ev.score)
    sumScore += Math.hypot(ev.score[0], ev.score[1])
    sumConf += ev.maxWeight
    sumRad += Math.hypot(x, y)
  }

  const ab = alphaBar(t)
  const vt = ab * SIGMA_0 * SIGMA_0 + (1 - ab)
  const hessEig = originHessianEigenvalue(radius, t)
  const slice: DiffusionSlice = {
    fraction: frac,
    t,
    beta: beta(t),
    alphaBar: ab,
    variance: vt,
    sigma: Math.sqrt(vt),
    logSnr: t > 0 ? logSnr(t) : null,
    modesT: modeCentres(radius, modeCount, t),
    positions,
    scores,
    meanScoreNorm: sumScore / run.trajectories.length,
    meanConfidence: sumConf / run.trajectories.length,
    meanRadius: sumRad / run.trajectories.length,
    originHessianEigenvalue: hessEig,
    isMultimodal: hessEig > 0,
  }

  const frame: DiffusionFrameState = { run, slice }
  cachedFrame = { key, frame }
  return frame
}
