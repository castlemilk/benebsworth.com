/**
 * Laplace's equation and the maximum principle on the unit disc:
 *   ∇²u = u_rr + (1/r) u_r + (1/r²) u_θθ = 0   for r < 1,
 *   u(1, θ) = f(θ) = a₀ + a₁ cos θ + aₙ cos(nθ)  on the boundary rim r = 1.
 *
 * Conventions.
 * - Fixed boundary mean temperature a₀ = 1.0 (dimensionless units above ambient).
 * - Exact analytical Dirichlet solution inside the unit disc:
 *     u(r, θ) = a₀ + a₁ r cos θ + aₙ rⁿ cos(nθ).
 * - Independent numerical check: the Poisson integral formula
 *     u(r, θ) = (1 / 2π) ∫₀²π [(1 − r²) / (1 − 2r cos(θ − φ) + r²)] f(φ) dφ,
 *   which agrees with the exact Fourier series to machine precision inside the disc.
 * - Mean-value property: for every radius r ∈ [0, 1], the average of u around the circle of radius r
 *   centred at the origin equals u(0, 0) = a₀ identically (and likewise around any off-centre circle
 *   strictly inside the disc).
 * - Exponential radial smoothing: mode n decays by the factor rⁿ towards the centre. At r = 0.5,
 *   mode n = 4 drops to 0.5⁴ = 6.25% of its rim amplitude, and mode n = 8 drops to 0.5⁸ = 0.39%.
 * - Maximum principle: unless u is constant, its global maximum and minimum over the closed disc
 *   r ≤ 1 occur strictly on the boundary rim r = 1; every interior probe circle r₀ < 1 has a strictly
 *   narrower temperature range.
 */
export const TAU = 2 * Math.PI
export const MEAN_TEMP = 1.0
export const PROBE_MIN = 0.10
export const PROBE_MAX = 0.90

export type LaplaceInput = {
  /** Boundary harmonic mode number n ∈ {2, 3, ..., 10}. */
  n: number
  /** High-frequency ripple amplitude aₙ ∈ [0, 1.2]. */
  an: number
  /** Dipole tilt amplitude a₁ ∈ [0, 1.0]. */
  a1: number
}

export type Extrema = {
  max: number
  maxTheta: number
  min: number
  minTheta: number
}

export type LaplaceState = {
  input: LaplaceInput
  fraction: number
  /** Probe circle radius r₀ ∈ [0.05, 0.95]; fraction = 0.5 gives r₀ = 0.50 exactly. */
  probeRadius: number
  /** Centre temperature u(0, 0) = a₀. */
  centreValue: number
  /** Mean temperature around the probe circle r = r₀ (equals a₀ identically). */
  probeMean: number
  /** Mode-n radial decay factor r₀ⁿ ∈ (0, 1). */
  modeDecay: number
  /** Surviving ripple amplitude aₙ r₀ⁿ on the probe circle. */
  probeRippleAmplitude: number
  /** Surviving dipole amplitude a₁ r₀ on the probe circle. */
  probeDipoleAmplitude: number
  /** Global max and min on the boundary rim r = 1. */
  rimExtrema: Extrema
  /** Global max and min on the interior probe circle r = r₀. */
  probeExtrema: Extrema
  /** Margin by which the rim peak strictly exceeds the probe peak (rimMax − probeMax). */
  maxMargin: number
  /** Margin by which the probe trough stays strictly above the rim trough (probeMin − rimMin). */
  minMargin: number
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Map timeline fraction ∈ [0, 1] linearly to probe radius r₀ ∈ [0.05, 0.95] (0.5 → 0.50). */
export function probeRadiusFor(fraction: number): number {
  const clamped = Math.min(1, Math.max(0, fraction))
  return PROBE_MIN + (PROBE_MAX - PROBE_MIN) * clamped
}

/** Boundary temperature f(θ) = a₀ + a₁ cos θ + aₙ cos(nθ) on the rim r = 1. */
export function boundaryTemperature(input: LaplaceInput, theta: number): number {
  return MEAN_TEMP + input.a1 * Math.cos(theta) + input.an * Math.cos(input.n * theta)
}

/** Exact analytical Dirichlet solution u(r, θ) = a₀ + a₁ r cos θ + aₙ rⁿ cos(nθ). */
export function harmonicValue(input: LaplaceInput, r: number, theta: number): number {
  return MEAN_TEMP + input.a1 * r * Math.cos(theta) + input.an * Math.pow(r, input.n) * Math.cos(input.n * theta)
}

/** Dipole-only baseline a₀ + a₁ r cos θ (the flat tilted plane that dominates near the centre). */
export function dipoleValue(input: LaplaceInput, r: number, theta: number): number {
  return MEAN_TEMP + input.a1 * r * Math.cos(theta)
}

/** Cartesian evaluation u(x, y) inside or on the unit disc. */
export function harmonicCartesian(input: LaplaceInput, x: number, y: number): number {
  const r = Math.hypot(x, y)
  const theta = Math.atan2(y, x)
  return harmonicValue(input, r, theta)
}

/**
 * Independent numerical evaluation via the Poisson integral formula:
 *   u(r, θ) = (1 / 2π) ∫₀²π [(1 − r²) / (1 − 2r cos(θ − φ) + r²)] f(φ) dφ.
 * Periodic trapezoidal quadrature converges exponentially for smooth integrands when r < 1.
 */
export function poissonIntegral(input: LaplaceInput, r: number, theta: number, samples = 256): number {
  if (r >= 1 - 1e-12) return boundaryTemperature(input, theta)
  const numerator = 1 - r * r
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const phi = (TAU * i) / samples
    const denom = 1 - 2 * r * Math.cos(theta - phi) + r * r
    sum += (numerator / denom) * boundaryTemperature(input, phi)
  }
  return sum / samples
}

/**
 * Numerical mean of u(x, y) around any circle of centre (cx, cy) and radius rho inside the disc,
 * used to verify the general mean-value property independently.
 */
export function circleMean(input: LaplaceInput, cx: number, cy: number, rho: number, samples = 128): number {
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const phi = (TAU * i) / samples
    sum += harmonicCartesian(input, cx + rho * Math.cos(phi), cy + rho * Math.sin(phi))
  }
  return sum / samples
}

/**
 * Find exact maximum and minimum of u(r, θ) over θ ∈ [0, 2π).
 * Because a₁ ≥ 0 and aₙ ≥ 0, u(r, θ) is even in θ and attains its global maximum at θ = 0.
 * For the minimum, we scan [0, π] densely and polish the lowest point with Newton's method on
 * u_θ(r, θ) = −a₁ r sin θ − n aₙ rⁿ sin(nθ) = 0.
 */
export function circleExtrema(input: LaplaceInput, r: number): Extrema {
  const { n, a1, an } = input
  const c1 = a1 * r
  const cn = an * Math.pow(r, n)
  const evalAt = (theta: number) => MEAN_TEMP + c1 * Math.cos(theta) + cn * Math.cos(n * theta)
  const d1 = (theta: number) => -c1 * Math.sin(theta) - n * cn * Math.sin(n * theta)
  const d2 = (theta: number) => -c1 * Math.cos(theta) - n * n * cn * Math.cos(n * theta)

  const maxTheta = 0
  const max = evalAt(0)

  const steps = 720
  let bestTheta = Math.PI
  let bestVal = evalAt(Math.PI)
  for (let i = 0; i <= steps; i++) {
    const theta = (Math.PI * i) / steps
    const val = evalAt(theta)
    if (val < bestVal) {
      bestVal = val
      bestTheta = theta
    }
  }

  // Polish interior local minimum with safeguarded Newton iterations.
  let theta = bestTheta
  for (let iter = 0; iter < 12; iter++) {
    const grad = d1(theta)
    const hess = d2(theta)
    if (Math.abs(grad) < 1e-14 || hess <= 1e-12) break
    const next = Math.min(Math.PI, Math.max(0, theta - grad / hess))
    const nextVal = evalAt(next)
    if (nextVal <= bestVal + 1e-15) {
      theta = next
      bestVal = nextVal
    } else {
      break
    }
  }

  // Also check endpoints θ = 0 and θ = π explicitly.
  for (const endpoint of [0, Math.PI]) {
    const val = evalAt(endpoint)
    if (val < bestVal) {
      bestVal = val
      theta = endpoint
    }
  }

  return { max, maxTheta, min: bestVal, minTheta: theta }
}

/** Full state for one parameter setting and timeline fraction ∈ [0, 1]. */
export function laplaceState(input: LaplaceInput, fraction: number): LaplaceState {
  const probeRadius = probeRadiusFor(fraction)
  const centreValue = MEAN_TEMP
  const probeMean = circleMean(input, 0, 0, probeRadius, 128)
  const modeDecay = Math.pow(probeRadius, input.n)
  const probeRippleAmplitude = input.an * modeDecay
  const probeDipoleAmplitude = input.a1 * probeRadius
  const rimExtrema = circleExtrema(input, 1)
  const probeExtrema = circleExtrema(input, probeRadius)

  return {
    input,
    fraction,
    probeRadius,
    centreValue,
    probeMean,
    modeDecay,
    probeRippleAmplitude,
    probeDipoleAmplitude,
    rimExtrema,
    probeExtrema,
    maxMargin: rimExtrema.max - probeExtrema.max,
    minMargin: probeExtrema.min - rimExtrema.min,
  }
}
