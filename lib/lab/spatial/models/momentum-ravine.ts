/**
 * Gradient descent against Polyak's heavy-ball momentum on an ill-conditioned quadratic.
 *
 * Conventions and units.
 * - Objective f(x, y) = (λ₁ x² + λ₂ y²) / 2 with 0 < λ₁ ≤ λ₂ and condition number κ = λ₂ / λ₁.
 *   x is the shallow (valley) coordinate, y the steep (wall) coordinate; the minimiser is the origin,
 *   so the error of an iterate w = (x, y) is w itself and its size is the Euclidean norm ‖w‖.
 * - Everything is dimensionless. The steep curvature is fixed at λ₂ = 1 and λ₁ = 1 / κ, so a step
 *   size α is also the product α·λ₂, the natural unit of the stability limits.
 * - Gradient descent: w_{k+1} = w_k − α ∇f(w_k). Coordinate i is multiplied by (1 − α λᵢ) each step.
 *   Stable iff 0 < α < 2 / λ₂. Best constant step α = 2 / (λ₁ + λ₂); both coordinates then shrink in
 *   magnitude by exactly ρ = (κ − 1) / (κ + 1), so ‖w_k‖ = ρᵏ ‖w₀‖ for every start.
 * - Heavy ball (Polyak 1964): w_{k+1} = w_k − α ∇f(w_k) + β (w_k − w_{k−1}), started at rest
 *   (w_{−1} = w₀). Coordinate i obeys e_{k+1} = (1 + β − α λᵢ) e_k − β e_{k−1}, a 2 × 2 linear map
 *   on (e_k, e_{k−1}) with trace t = 1 + β − α λᵢ and determinant β. Its eigenvalues are
 *   z = (t ± √(t² − 4β)) / 2: complex with modulus √β iff (1 − √β)² < α λᵢ < (1 + √β)², and inside
 *   the unit circle iff 0 < α λᵢ < 2 (1 + β) (for 0 ≤ β < 1).
 * - Polyak's tuning α = 4 / (√λ₁ + √λ₂)², β = r² with r = (√κ − 1) / (√κ + 1) puts both coordinates
 *   on the edge of the complex band: a double eigenvalue +r (shallow) and −r (steep). The map is then
 *   a Jordan block, so from rest
 *     x_k = (1 + (1 − r) k) rᵏ x₀,   y_k = (1 + (1 + r) k) (−r)ᵏ y₀.
 *   r is the spectral radius, an asymptotic rate: ‖w_k‖^(1/k) → r, but ‖w_k‖ is not bounded by rᵏ ‖w₀‖.
 * - "Rate" always means the factor per iteration applied to the error (distance to the minimiser),
 *   not to the loss; the loss f contracts with the square of it.
 */

export const TAU = 2 * Math.PI
/** Iterations spanned by the Lab timeline. */
export const ITERATIONS = 120
/** Timeline fraction of the entry frame: iteration 30 of 120. */
export const ENTRY_FRACTION = 0.25
/** Shared start (x₀, y₀) of both methods, in the units of the model. */
export const START: readonly [number, number] = [-1, 0.15]
/** Steep curvature λ₂; step sizes are quoted in units of 1 / λ₂. */
export const LAMBDA_STEEP = 1
/** Target reduction of the distance to the minimiser quoted by the readouts. */
export const TOLERANCE = 1e-6
/** Longest run searched for the tolerance count before it is reported as capped. */
export const STEP_CAP = 400_000

export type Vec2 = [number, number]

export type MomentumControls = {
  /** Base-10 logarithm of the condition number κ. */
  logKappa: number
  /** Both methods' step as a multiple of their own optimal step. */
  stepFactor: number
  /**
   * Momentum relative to Polyak's β*: −1 gives β = 0, 0 gives β = β*, and a positive value u moves
   * the fraction u of the way from β* to 1.
   */
  momentumOffset: number
}

export const conditionNumber = (logKappa: number): number => 10 ** logKappa

/** Curvatures [λ₁, λ₂] = [1 / κ, 1]. */
export const curvatures = (kappa: number): Vec2 => [LAMBDA_STEEP / kappa, LAMBDA_STEEP]

export const loss = (w: readonly [number, number], l1: number, l2: number): number =>
  (l1 * w[0] * w[0] + l2 * w[1] * w[1]) / 2

// ── Gradient descent ───────────────────────────────────────────────────────────────────────────

/** Best constant step 2 / (λ₁ + λ₂). */
export const gdOptimalStep = (l1: number, l2: number): number => 2 / (l1 + l2)

/** Rate of the best constant step, (κ − 1) / (κ + 1). */
export const gdOptimalRate = (kappa: number): number => (kappa - 1) / (kappa + 1)

/** Largest stable step is below 2 / λ₂. */
export const gdStabilityLimit = (l2: number): number => 2 / l2

/** Signed factor applied to one coordinate per step. */
export const gdModeFactor = (alpha: number, lambda: number): number => 1 - alpha * lambda

/** Largest factor magnitude over the two coordinates. */
export const gdRate = (alpha: number, l1: number, l2: number): number =>
  Math.max(Math.abs(gdModeFactor(alpha, l1)), Math.abs(gdModeFactor(alpha, l2)))

// ── Heavy ball ─────────────────────────────────────────────────────────────────────────────────

/** Polyak's optimal heavy-ball rate r = (√κ − 1) / (√κ + 1). */
export const heavyBallOptimalRate = (kappa: number): number => (Math.sqrt(kappa) - 1) / (Math.sqrt(kappa) + 1)

/** Polyak's tuning for curvatures in [λ₁, λ₂]. */
export function heavyBallOptimum(l1: number, l2: number): { alpha: number; beta: number; rate: number } {
  const rate = heavyBallOptimalRate(l2 / l1)
  return { alpha: 4 / (Math.sqrt(l1) + Math.sqrt(l2)) ** 2, beta: rate * rate, rate }
}

/** Heavy ball is stable on a coordinate iff 0 < α λ < 2 (1 + β). */
export const heavyBallStabilityLimit = (beta: number, lambda: number): number => (2 * (1 + beta)) / lambda

/** Interval of α λ over which a coordinate's eigenvalues are complex: [(1 − √β)², (1 + √β)²]. */
export function complexBand(beta: number): Vec2 {
  const root = Math.sqrt(beta)
  return [(1 - root) ** 2, (1 + root) ** 2]
}

export type ModeRoots = {
  /** Trace 1 + β − α λ of the 2 × 2 iteration matrix [[t, −β], [1, 0]]. */
  trace: number
  /** Discriminant t² − 4β; negative means a complex-conjugate pair. */
  discriminant: number
  complex: boolean
  /** The two eigenvalues as [real, imaginary]. */
  roots: [Vec2, Vec2]
  /** Larger eigenvalue modulus. */
  radius: number
}

/** Eigenvalues of the heavy-ball iteration matrix on a coordinate of curvature λ. */
export function heavyBallModeRoots(alpha: number, beta: number, lambda: number): ModeRoots {
  const trace = 1 + beta - alpha * lambda
  const discriminant = trace * trace - 4 * beta
  // A double root sits exactly on the band edge; treat rounding dust on either side as that root.
  if (Math.abs(discriminant) < 1e-13) {
    const z = trace / 2
    return { trace, discriminant: 0, complex: false, roots: [[z, 0], [z, 0]], radius: Math.abs(z) }
  }
  if (discriminant < 0) {
    const im = Math.sqrt(-discriminant) / 2
    return { trace, discriminant, complex: true, roots: [[trace / 2, im], [trace / 2, -im]], radius: Math.sqrt(beta) }
  }
  const root = Math.sqrt(discriminant)
  const a = (trace + root) / 2
  const b = (trace - root) / 2
  return { trace, discriminant, complex: false, roots: [[a, 0], [b, 0]], radius: Math.max(Math.abs(a), Math.abs(b)) }
}

/** Spectral radius of the heavy-ball iteration over both coordinates. */
export const heavyBallRate = (alpha: number, beta: number, l1: number, l2: number): number =>
  Math.max(heavyBallModeRoots(alpha, beta, l1).radius, heavyBallModeRoots(alpha, beta, l2).radius)

/** Momentum β from the Lab's offset control (see MomentumControls). */
export function momentumFromOffset(offset: number, betaStar: number): number {
  const u = Math.max(-1, Math.min(0.999, offset))
  return u <= 0 ? betaStar * (1 + u) : betaStar + u * (1 - betaStar)
}

// ── Simulation ─────────────────────────────────────────────────────────────────────────────────

/** Iterates w₀ … w_steps of gradient descent. */
export function runGradientDescent(start: readonly [number, number], alpha: number, l1: number, l2: number, steps: number): Vec2[] {
  const path: Vec2[] = [[start[0], start[1]]]
  let [x, y] = start
  for (let k = 0; k < steps; k++) {
    x -= alpha * l1 * x
    y -= alpha * l2 * y
    path.push([x, y])
  }
  return path
}

/** Iterates w₀ … w_steps of the heavy ball started at rest (w₋₁ = w₀). */
export function runHeavyBall(
  start: readonly [number, number],
  alpha: number,
  beta: number,
  l1: number,
  l2: number,
  steps: number,
): Vec2[] {
  const path: Vec2[] = [[start[0], start[1]]]
  let [x, y] = start
  let px = x
  let py = y
  for (let k = 0; k < steps; k++) {
    const nx = x - alpha * l1 * x + beta * (x - px)
    const ny = y - alpha * l2 * y + beta * (y - py)
    px = x
    py = y
    x = nx
    y = ny
    path.push([x, y])
  }
  return path
}

/**
 * Closed form of the optimally tuned heavy ball started at rest: the factors multiplying x₀ and y₀
 * after k iterations, (1 + (1 − r) k) rᵏ and (1 + (1 + r) k) (−r)ᵏ.
 */
export function heavyBallOptimalFactors(k: number, kappa: number): { shallow: number; steep: number } {
  const r = heavyBallOptimalRate(kappa)
  return { shallow: (1 + (1 - r) * k) * r ** k, steep: (1 + (1 + r) * k) * (-r) ** k }
}

/** Largest |y_k / y₀| of the optimally tuned heavy ball over integer k, and where it happens. */
export function steepTransient(kappa: number): { peak: number; at: number } {
  let peak = 1
  let at = 0
  for (let k = 1; k <= 4000; k++) {
    const value = Math.abs(heavyBallOptimalFactors(k, kappa).steep)
    if (value > peak) {
      peak = value
      at = k
    } else if (k > at + 50) break
  }
  return { peak, at }
}

/** Iterations a pure geometric decay at `rate` needs to reach `tolerance`: ⌈ln tol / ln rate⌉. */
export const rateOnlySteps = (rate: number, tolerance = TOLERANCE): number =>
  rate > 0 && rate < 1 - 1e-9 ? Math.ceil(Math.log(tolerance) / Math.log(rate) - 1e-12) : Infinity

export type ToleranceCount = {
  /** Smallest K with ‖w_k‖ ≤ tol ‖w₀‖ for every k ≥ K; Infinity when it never happens. */
  steps: number
  /** True when a convergent run was still above the tolerance at STEP_CAP. */
  capped: boolean
}

/**
 * Count heavy-ball iterations (gradient descent is β = 0) until the distance stays below `tolerance`
 * times its start. `rate` is the spectral radius, used only to recognise runs that never converge.
 */
function countToTolerance(
  start: readonly [number, number],
  alpha: number,
  beta: number,
  l1: number,
  l2: number,
  rate: number,
  tolerance: number,
): ToleranceCount {
  if (!(rate < 1 - 1e-9)) return { steps: Infinity, capped: false }
  const target = tolerance * tolerance * (start[0] * start[0] + start[1] * start[1])
  // Twelve decades below the start nothing in this model can climb back over the target.
  const floor = target * 1e-12
  const fx = 1 + beta - alpha * l1
  const fy = 1 + beta - alpha * l2
  let x = start[0]
  let y = start[1]
  let px = x
  let py = y
  let previous = Infinity
  let lastAbove = 0
  for (let k = 1; k <= STEP_CAP; k++) {
    const nx = fx * x - beta * px
    const ny = fy * y - beta * py
    px = x
    py = y
    x = nx
    y = ny
    const squared = x * x + y * y
    if (squared > target) lastAbove = k
    else if (squared < floor && previous < floor) return { steps: lastAbove + 1, capped: false }
    previous = squared
  }
  return lastAbove < STEP_CAP ? { steps: lastAbove + 1, capped: false } : { steps: Infinity, capped: true }
}

export function gdStepsToTolerance(
  start: readonly [number, number],
  alpha: number,
  l1: number,
  l2: number,
  tolerance = TOLERANCE,
): ToleranceCount {
  return countToTolerance(start, alpha, 0, l1, l2, gdRate(alpha, l1, l2), tolerance)
}

export function heavyBallStepsToTolerance(
  start: readonly [number, number],
  alpha: number,
  beta: number,
  l1: number,
  l2: number,
  tolerance = TOLERANCE,
): ToleranceCount {
  return countToTolerance(start, alpha, beta, l1, l2, heavyBallRate(alpha, beta, l1, l2), tolerance)
}

/** Geometric-mean contraction of ‖w‖ per iteration between two iterates of a simulated path. */
export function measuredRate(path: readonly Vec2[], from: number, to: number): number {
  const a = Math.hypot(path[from][0], path[from][1])
  const b = Math.hypot(path[to][0], path[to][1])
  return (b / a) ** (1 / (to - from))
}

// ── Beyond quadratics: the Lessard, Recht and Packard (2016) counterexample ────────────────────

/**
 * Gradient of a one-dimensional function that is 1-strongly convex with a 25-Lipschitz gradient
 * (so κ = 25) but not quadratic: f′(x) = 25x for x < 1, x + 24 for 1 ≤ x < 2, 25x − 24 for x ≥ 2.
 */
export const lessardGradient = (x: number): number => (x < 1 ? 25 * x : x < 2 ? x + 24 : 25 * x - 24)

/**
 * Heavy ball with Polyak's quadratic tuning for κ = 25 (α = 1/9, β = 4/9) on that function, started
 * at rest from x₀. Returns the last `keep` iterates after `steps` iterations.
 */
export function lessardHeavyBallTail(x0: number, steps = 3000, keep = 3): number[] {
  const { alpha, beta } = heavyBallOptimum(1, 25)
  let x = x0
  let prev = x0
  const tail: number[] = []
  for (let k = 0; k < steps; k++) {
    const next = x - alpha * lessardGradient(x) + beta * (x - prev)
    prev = x
    x = next
    if (k >= steps - keep) tail.push(x)
  }
  return tail
}

// ── Lab state ──────────────────────────────────────────────────────────────────────────────────

export type MethodState = {
  /** Step size α in units of 1 / λ₂. */
  alpha: number
  /** Largest stable step in the same units (exclusive). */
  limit: number
  /** Spectral radius of one iteration: the asymptotic factor per step on the distance. */
  rate: number
  stable: boolean
  /** Iterates w₀ … w₁₂₀. */
  path: Vec2[]
  /** ‖w_k‖ / ‖w₀‖ for k = 0 … 120. */
  distance: number[]
  /** f(w_k) / f(w₀) for k = 0 … 120. */
  loss: number[]
  /** Position at the (fractional) timeline iteration, interpolated along the current step. */
  position: Vec2
  /** ‖w_k‖ / ‖w₀‖ at the whole iteration k. */
  distanceNow: number
  /** f(w_k) / f(w₀) at the whole iteration k. */
  lossNow: number
  tolerance: ToleranceCount
  /** ⌈ln 10⁻⁶ / ln rate⌉, what the rate alone would predict. */
  rateOnly: number
}

export type MomentumState = {
  logKappa: number
  kappa: number
  stepFactor: number
  momentumOffset: number
  lambda: Vec2
  /** Polyak's β* for this κ and the β actually used. */
  betaStar: number
  beta: number
  /** Whole iteration shown, 0 … 120, and its continuous timeline value. */
  k: number
  kReal: number
  gd: MethodState
  hb: MethodState & { shallow: ModeRoots; steep: ModeRoots }
  /** Predicted optimal rates for this κ. */
  gdBestRate: number
  hbBestRate: number
}

type Runs = Omit<MomentumState, 'k' | 'kReal'>

let cacheKey = ''
let cacheValue: Runs | undefined

function series(path: Vec2[], l1: number, l2: number) {
  const norm0 = Math.hypot(path[0][0], path[0][1])
  const loss0 = loss(path[0], l1, l2)
  return {
    distance: path.map(w => Math.hypot(w[0], w[1]) / norm0),
    loss: path.map(w => loss(w, l1, l2) / loss0),
  }
}

function runs(controls: MomentumControls): Runs {
  const key = `${controls.logKappa}|${controls.stepFactor}|${controls.momentumOffset}`
  if (cacheValue && cacheKey === key) return cacheValue
  const kappa = conditionNumber(controls.logKappa)
  const [l1, l2] = curvatures(kappa)
  const optimum = heavyBallOptimum(l1, l2)
  const beta = momentumFromOffset(controls.momentumOffset, optimum.beta)
  const gdAlpha = controls.stepFactor * gdOptimalStep(l1, l2)
  const hbAlpha = controls.stepFactor * optimum.alpha

  const gdPath = runGradientDescent(START, gdAlpha, l1, l2, ITERATIONS)
  const hbPath = runHeavyBall(START, hbAlpha, beta, l1, l2, ITERATIONS)
  const gdRateNow = gdRate(gdAlpha, l1, l2)
  const shallow = heavyBallModeRoots(hbAlpha, beta, l1)
  const steep = heavyBallModeRoots(hbAlpha, beta, l2)
  const hbRateNow = Math.max(shallow.radius, steep.radius)
  const placeholder = { position: [START[0], START[1]] as Vec2, distanceNow: 1, lossNow: 1 }

  cacheKey = key
  cacheValue = {
    logKappa: controls.logKappa,
    kappa,
    stepFactor: controls.stepFactor,
    momentumOffset: controls.momentumOffset,
    lambda: [l1, l2],
    betaStar: optimum.beta,
    beta,
    gdBestRate: gdOptimalRate(kappa),
    hbBestRate: optimum.rate,
    gd: {
      alpha: gdAlpha,
      limit: gdStabilityLimit(l2),
      rate: gdRateNow,
      stable: gdRateNow < 1 - 1e-9,
      path: gdPath,
      ...series(gdPath, l1, l2),
      ...placeholder,
      tolerance: gdStepsToTolerance(START, gdAlpha, l1, l2),
      rateOnly: rateOnlySteps(gdRateNow),
    },
    hb: {
      alpha: hbAlpha,
      limit: heavyBallStabilityLimit(beta, l2),
      rate: hbRateNow,
      stable: hbRateNow < 1 - 1e-9,
      path: hbPath,
      ...series(hbPath, l1, l2),
      ...placeholder,
      tolerance: heavyBallStepsToTolerance(START, hbAlpha, beta, l1, l2),
      rateOnly: rateOnlySteps(hbRateNow),
      shallow,
      steep,
    },
  }
  return cacheValue
}

function at(method: MethodState, k: number, partial: number) {
  const a = method.path[k]
  const b = method.path[Math.min(ITERATIONS, k + 1)]
  return {
    position: [a[0] + (b[0] - a[0]) * partial, a[1] + (b[1] - a[1]) * partial] as Vec2,
    distanceNow: method.distance[k],
    lossNow: method.loss[k],
  }
}

/** Everything the lesson, the readouts and the plate show, for one set of controls and one frame. */
export function momentumRavineState(controls: MomentumControls, fraction = ENTRY_FRACTION): MomentumState {
  const base = runs(controls)
  const kReal = Math.max(0, Math.min(1, fraction)) * ITERATIONS
  const k = Math.min(ITERATIONS, Math.floor(kReal + 1e-9))
  const partial = k >= ITERATIONS ? 0 : Math.max(0, kReal - k)
  return {
    ...base,
    k,
    kReal,
    gd: { ...base.gd, ...at(base.gd, k, partial) },
    hb: { ...base.hb, ...at(base.hb, k, partial) },
  }
}

// ── Shared number formatting, so the readouts, the plate and the tests print the same digits ────

const SUPERSCRIPT: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }

/** A positive ratio to three significant figures, switching to m×10ⁿ outside [10⁻³, 10⁴). */
export function formatFactor(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  if (value === 0) return '0'
  if (value >= 1e4 || value < 1e-3) {
    let exponent = Math.floor(Math.log10(value))
    let mantissa = value / 10 ** exponent
    if (mantissa >= 9.995) {
      mantissa /= 10
      exponent += 1
    }
    return `${mantissa.toFixed(2)}×10${[...String(exponent)].map(char => SUPERSCRIPT[char]).join('')}`
  }
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  if (value >= 1) return value.toFixed(2)
  return value.toPrecision(3)
}

/** An iteration count with thousands separators, or why there is none. */
export function formatSteps(count: ToleranceCount): string {
  if (Number.isFinite(count.steps)) return String(count.steps).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return count.capped ? '> 400,000' : 'never'
}

/** A condition number: whole values without decimals, others to three significant figures. */
export const formatKappa = (kappa: number): string =>
  Math.abs(kappa - Math.round(kappa)) < 1e-9 ? String(Math.round(kappa)) : formatFactor(kappa)
