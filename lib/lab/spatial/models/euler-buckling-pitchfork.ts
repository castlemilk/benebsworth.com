/**
 * Euler buckling and supercritical pitchfork bifurcation: a slender column of length L = 1 m and
 * bending stiffness EI = 1 N·m² compressed by axial load P = λ P_cr, paired with its fourth-order
 * Landau–Koiter potential energy landscape U(a; λ, ε) and exact inextensible elastica profile.
 *
 * Conventions.
 * - Physical scale: column length L = 1 m, flexural rigidity EI = 1 N·m².
 * - Euler critical load:
 *     P_cr = π² EI / (K L)²
 *   with effective length factor K ∈ {1.0 (pinned–pinned), 2.0 (cantilever), 0.5 (clamped–clamped)}.
 *   Pinned–pinned gives P_cr = π² ≈ 9.8696 N; cantilever gives π²/4 ≈ 2.4674 N (0.25×);
 *   clamped–clamped gives 4π² ≈ 39.4784 N (4.00×).
 * - Dimensionless load ratio λ = P / P_cr ∈ [0.20, 2.20] and initial geometric imperfection
 *   ε ∈ [0, 0.15].
 * - Fourth-order Landau–Koiter potential energy for the fundamental buckling mode amplitude a:
 *     U(a; λ, ε) = ½ (1 − λ) a² + ¼ γ a⁴ − λ ε a,   γ = π² / 8 ≈ 1.233701.
 *   For a pinned–pinned elastica, γ = π²/8 is the exact leading quartic coefficient linking
 *   dimensionless midpoint deflection a = w_max / L to λ − 1 = γ a² + O(a⁴), so at ε = 0 the
 *   supercritical pitchfork branches are a_eq(λ) = ±√((λ − 1) / γ) for λ > 1.
 * - Imperfection breaking (ε > 0): the pitchfork breaks smoothly into a primary branch a₊(λ) > 0
 *   for all λ > 0, while the opposite branch a₋(λ) < 0 detaches and exists only above the
 *   saddle-node fold threshold λ_fold(ε) solving (λ − 1)³ = (27/4) γ λ² ε².
 * - Exact nonlinear elastica: the deflected 3D column curve integrates the inextensible elastica
 *   equation θ″(s) + ω² sin θ(s) = 0 by fourth-order Runge–Kutta over s ∈ [0, L], preserving exact
 *   arc length L = 1 m and satisfying the exact end constraints for all three K values.
 */

export const LENGTH = 1.0
export const EI = 1.0
/** Exact leading quartic elastica coefficient γ = π² / 8. */
export const GAMMA = (Math.PI * Math.PI) / 8

export type BoundaryKind = 'pinned-pinned' | 'cantilever' | 'clamped-clamped'

export type BucklingInput = {
  /** Dimensionless load ratio λ = P / P_cr ∈ [0.20, 2.20]. */
  loadRatio: number
  /** Initial geometric imperfection ε ∈ [0, 0.15]. */
  imperfection: number
  /** Effective length factor K ∈ {0.5, 1.0, 2.0}. */
  kFactor: number
}

export type EquilibriumBranch = {
  a: number
  energy: number
  curvature: number
  stable: boolean
}

export type ExactElastica = {
  /** Elliptic modulus k = sin(α₀ / 2). */
  k: number
  /** Complete elliptic integral K(k). */
  ellipticK: number
  /** Maximum slope angle α₀ in radians and degrees. */
  endAngleRad: number
  endAngleDeg: number
  /** Exact dimensionless lateral midpoint deflection w_max / L for pinned–pinned. */
  midDeflection: number
  /** Exact dimensionless axial end-shortening ΔL / L = 1 − y(L)/L for pinned–pinned. */
  axialShortening: number
}

export type ElasticaProfile = {
  /** Column centreline coordinates (x, y) in metres, s ∈ [0, L], base at (0, 0). */
  points: [number, number][]
  /** Verified integrated arc length (equals L = 1.0000 m). */
  arcLength: number
  /** Maximum lateral deflection |x| in metres. */
  maxDeflection: number
  /** Vertical height y(L) of the top end in metres. */
  topHeight: number
  /** Axial end shortening L − y(L) in metres. */
  shortening: number
  /** Maximum tangent slope angle along the column in degrees. */
  maxAngleDeg: number
}

export type BucklingState = {
  input: BucklingInput
  boundaryKind: BoundaryKind
  boundaryLabel: string
  /** Critical load P_cr in Newtons. */
  criticalLoad: number
  /** Applied axial load P = λ P_cr in Newtons. */
  appliedLoad: number
  /** Fold (saddle-node) threshold λ_fold(ε) where the opposite branch appears. */
  foldLoad: number
  /** Primary stable equilibrium branch a₊ ≥ 0. */
  primary: EquilibriumBranch
  /** Secondary stable equilibrium branch a₋ < 0, present only when λ > λ_fold. */
  secondary: EquilibriumBranch | null
  /** Unstable hilltop / saddle equilibrium a_u, present only when λ > λ_fold. */
  unstable: EquilibriumBranch | null
  /** Energy barrier U(a_u) − U(a₊) separating the wells (0 if only one well exists). */
  barrierHeight: number
  /** Exact elliptic-integral elastica equilibrium for ε = 0 and λ > 1; null otherwise. */
  exactElastica: ExactElastica | null
  /** Timeline fraction f ∈ [0, 1]. */
  fraction: number
  /** Live modal amplitude a(f) of the state ball relaxing into the primary minimum. */
  liveAmplitude: number
  /** Live potential energy U(a(f)). */
  liveEnergy: number
  /** Live inextensible 3D elastica profile for amplitude a(f). */
  profile: ElasticaProfile
  /** Ghost profile for the opposite stable branch (when λ > λ_fold). */
  mirrorProfile: ElasticaProfile | null
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

export function classifyBoundary(kFactor: number): { kind: BoundaryKind; label: string } {
  if (Math.abs(kFactor - 0.5) < 0.1) return { kind: 'clamped-clamped', label: 'clamped–clamped (K = 0.5)' }
  if (Math.abs(kFactor - 2.0) < 0.1) return { kind: 'cantilever', label: 'cantilever (K = 2.0)' }
  return { kind: 'pinned-pinned', label: 'pinned–pinned (K = 1.0)' }
}

/** Euler critical load P_cr = π² EI / (K L)² in Newtons. */
export function criticalLoad(kFactor: number): number {
  return (Math.PI * Math.PI * EI) / ((kFactor * LENGTH) * (kFactor * LENGTH))
}

/** Fourth-order Landau–Koiter potential U(a; λ, ε) = ½(1 − λ)a² + ¼γ a⁴ − λεa. */
export function potential(a: number, loadRatio: number, imperfection: number): number {
  return 0.5 * (1 - loadRatio) * a * a + 0.25 * GAMMA * a * a * a * a - loadRatio * imperfection * a
}

/** First derivative U′(a) = (1 − λ)a + γ a³ − λε. */
export function potentialSlope(a: number, loadRatio: number, imperfection: number): number {
  return (1 - loadRatio) * a + GAMMA * a * a * a - loadRatio * imperfection
}

/** Second derivative (modal stiffness) U″(a) = (1 − λ) + 3γ a². */
export function potentialCurvature(a: number, loadRatio: number): number {
  return (1 - loadRatio) + 3 * GAMMA * a * a
}

/**
 * Saddle-node fold load λ_fold(ε) ≥ 1 where the detached opposite branch appears,
 * solving (λ − 1)³ = (27/4) γ λ² ε². Returns 1 when ε = 0.
 */
export function foldLoad(imperfection: number): number {
  if (imperfection <= 1e-12) return 1
  const c = 6.75 * GAMMA * imperfection * imperfection
  // Solve f(λ) = (λ − 1)³ − c λ² = 0 for λ > 1 via Newton–Raphson.
  let lam = 1 + Math.cbrt(c) + 0.5 * Math.pow(c, 2 / 3)
  for (let i = 0; i < 30; i++) {
    const d = lam - 1
    const f = d * d * d - c * lam * lam
    if (Math.abs(f) < 1e-14) break
    const df = 3 * d * d - 2 * c * lam
    lam -= f / df
  }
  return lam
}

/**
 * Solve the equilibrium cubic γ a³ + (1 − λ) a − λ ε = 0 exactly and classify every root by U″(a).
 */
export function solveEquilibria(loadRatio: number, imperfection: number): {
  primary: EquilibriumBranch
  secondary: EquilibriumBranch | null
  unstable: EquilibriumBranch | null
} {
  const make = (a: number): EquilibriumBranch => {
    const curvature = potentialCurvature(a, loadRatio)
    return { a, energy: potential(a, loadRatio, imperfection), curvature, stable: curvature >= -1e-12 }
  }

  // Exact symmetric pitchfork when ε = 0.
  if (imperfection <= 1e-12) {
    if (loadRatio <= 1 + 1e-12) {
      return { primary: make(0), secondary: null, unstable: null }
    }
    const amp = Math.sqrt((loadRatio - 1) / GAMMA)
    return { primary: make(amp), secondary: make(-amp), unstable: make(0) }
  }

  // Depressed cubic a³ + p a + q = 0 with p = (1 − λ)/γ, q = −λ ε / γ.
  const p = (1 - loadRatio) / GAMMA
  const q = (-loadRatio * imperfection) / GAMMA
  const disc = 0.25 * q * q + (p * p * p) / 27

  const polish = (guess: number) => {
    let a = guess
    for (let i = 0; i < 8; i++) {
      const f = potentialSlope(a, loadRatio, imperfection)
      const df = potentialCurvature(a, loadRatio)
      if (Math.abs(df) < 1e-14) break
      const step = f / df
      a -= step
      if (Math.abs(step) < 1e-14) break
    }
    return a
  }

  if (disc > 1e-13) {
    // One real root (always positive because q < 0).
    const s = Math.sqrt(disc)
    const root = polish(Math.cbrt(-0.5 * q + s) + Math.cbrt(-0.5 * q - s))
    return { primary: make(root), secondary: null, unstable: null }
  }

  // Three real roots via Viète's trigonometric formula.
  const r = 2 * Math.sqrt(-p / 3)
  const cosArg = Math.max(-1, Math.min(1, (3 * q) / (p * r)))
  const phi = Math.acos(cosArg) / 3
  const roots = [
    polish(r * Math.cos(phi)),
    polish(r * Math.cos(phi - (2 * Math.PI) / 3)),
    polish(r * Math.cos(phi - (4 * Math.PI) / 3)),
  ].sort((u, v) => u - v)

  // Sorted: roots[0] < roots[1] < 0 < roots[2].
  // roots[2] is the primary stable minimum, roots[0] is the detached opposite stable minimum,
  // roots[1] is the unstable saddle separating them.
  return {
    primary: make(roots[2]),
    secondary: make(roots[0]),
    unstable: make(roots[1]),
  }
}

/** Complete elliptic integral of the first kind K(k) via Arithmetic-Geometric Mean to 10⁻¹⁵. */
export function completeEllipticK(k: number): number {
  const clamped = Math.min(0.999999999, Math.abs(k))
  let a = 1
  let b = Math.sqrt(1 - clamped * clamped)
  for (let i = 0; i < 20; i++) {
    const nextA = 0.5 * (a + b)
    const nextB = Math.sqrt(a * b)
    a = nextA
    b = nextB
    if (Math.abs(a - b) < 1e-15) break
  }
  return Math.PI / (2 * a)
}

/** Complete elliptic integral of the second kind E(k) via AGM recurrence to 10⁻¹⁵. */
export function completeEllipticE(k: number): number {
  const clamped = Math.min(0.999999999, Math.abs(k))
  let a = 1
  let b = Math.sqrt(1 - clamped * clamped)
  let cSum = 0.5 * clamped * clamped
  let power = 1
  for (let i = 0; i < 20; i++) {
    const c = 0.5 * (a - b)
    const nextA = 0.5 * (a + b)
    const nextB = Math.sqrt(a * b)
    power *= 2
    cSum += power * 0.5 * c * c
    a = nextA
    b = nextB
    if (Math.abs(a - b) < 1e-15) break
  }
  return (Math.PI / (2 * a)) * (1 - cSum)
}

/**
 * Exact nonlinear elliptic-integral elastica equilibrium for a perfect column (ε = 0, λ > 1).
 * Solves (2/π) K(k) = √λ for k = sin(α₀ / 2).
 */
export function exactElasticaEquilibrium(loadRatio: number): ExactElastica | null {
  if (loadRatio <= 1 + 1e-12) return null
  const targetK = 0.5 * Math.PI * Math.sqrt(loadRatio)
  let lo = 0
  let hi = 0.99999
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (completeEllipticK(mid) < targetK) lo = mid
    else hi = mid
  }
  const k = 0.5 * (lo + hi)
  const K = completeEllipticK(k)
  const E = completeEllipticE(k)
  const endAngleRad = 2 * Math.asin(k)
  // Exact pinned–pinned midpoint lateral deflection w_max / L = k / K(k),
  // and exact top height y(L) / L = 2 E(k) / K(k) − 1, so axial shortening is 2 (1 − E(k)/K(k)).
  const midDeflection = k / K
  const axialShortening = 2 * (1 - E / K)
  return {
    k,
    ellipticK: K,
    endAngleRad,
    endAngleDeg: (endAngleRad * 180) / Math.PI,
    midDeflection,
    axialShortening,
  }
}

/**
 * Map Landau–Koiter modal amplitude a to an elastica elliptic modulus k ∈ [0, 0.88] that agrees
 * with the exact small-deflection relation k = (π/2)|a| to O(a³) while preventing self-intersection
 * at extreme loads.
 */
function modulusFromAmplitude(amplitude: number): number {
  const kCap = 0.88
  return kCap * Math.tanh((0.5 * Math.PI * Math.abs(amplitude)) / kCap)
}

/**
 * Integrate the exact inextensible nonlinear elastica θ″(s) + ω² sin θ(s) = 0 over s ∈ [0, L]
 * using fourth-order Runge–Kutta.
 * - K = 1.0 (pinned–pinned): θ(0) = ±α₀, θ′(0) = 0, ω = 2 K(k) / L.
 * - K = 2.0 (cantilever):    θ(0) = 0,   θ′(0) = ±2 ω k, ω = K(k) / L.
 * - K = 0.5 (clamped–clamped): θ(0) = 0, θ′(0) = ±2 ω k, ω = 4 K(k) / L.
 */
export function elasticaProfile(amplitude: number, kFactor: number, samples = 64): ElasticaProfile {
  const sign = amplitude < 0 ? -1 : 1
  const k = modulusFromAmplitude(amplitude)
  const K = completeEllipticK(k)
  const alpha0 = 2 * Math.asin(k)
  const omega = (2 * K) / (kFactor * LENGTH)
  const omegaSq = omega * omega
  const ds = LENGTH / samples

  const { kind } = classifyBoundary(kFactor)
  let theta = kind === 'pinned-pinned' ? sign * alpha0 : 0
  let psi = kind === 'pinned-pinned' ? 0 : sign * 2 * omega * k
  let x = 0
  let y = 0

  const points: [number, number][] = [[0, 0]]
  let maxDeflection = 0
  let maxAngle = Math.abs(theta)

  for (let i = 0; i < samples; i++) {
    const k1t = psi
    const k1p = -omegaSq * Math.sin(theta)
    const k1x = Math.sin(theta)
    const k1y = Math.cos(theta)

    const t2 = theta + 0.5 * ds * k1t
    const p2 = psi + 0.5 * ds * k1p
    const k2t = p2
    const k2p = -omegaSq * Math.sin(t2)
    const k2x = Math.sin(t2)
    const k2y = Math.cos(t2)

    const t3 = theta + 0.5 * ds * k2t
    const p3 = psi + 0.5 * ds * k2p
    const k3t = p3
    const k3p = -omegaSq * Math.sin(t3)
    const k3x = Math.sin(t3)
    const k3y = Math.cos(t3)

    const t4 = theta + ds * k3t
    const p4 = psi + ds * k3p
    const k4t = p4
    const k4p = -omegaSq * Math.sin(t4)
    const k4x = Math.sin(t4)
    const k4y = Math.cos(t4)

    theta += (ds / 6) * (k1t + 2 * k2t + 2 * k3t + k4t)
    psi += (ds / 6) * (k1p + 2 * k2p + 2 * k3p + k4p)
    x += (ds / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (ds / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)

    points.push([x, y])
    maxDeflection = Math.max(maxDeflection, Math.abs(x))
    maxAngle = Math.max(maxAngle, Math.abs(theta))
  }

  let arcLength = 0
  for (let i = 1; i < points.length; i++) {
    arcLength += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  }

  return {
    points,
    arcLength,
    maxDeflection,
    topHeight: y,
    shortening: LENGTH - y,
    maxAngleDeg: (maxAngle * 180) / Math.PI,
  }
}

/**
 * Overdamped relaxation da/dτ = −U′(a) from an initial sideways perturbation to the primary
 * stable equilibrium a₊ across timeline fraction f ∈ [0, 1].
 * - When a₊ ≥ 0.14 (buckled or strongly imperfect), the ruler starts nearly straight (a₀ = 0.04)
 *   and snaps outward into a₊.
 * - When a₊ < 0.14 (subcritical), the ruler starts nudged sideways (a₀ = 0.36) and springs back
 *   to a₊.
 */
export function relaxAmplitude(loadRatio: number, imperfection: number, primaryA: number, fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction))
  const startA = primaryA >= 0.14 ? 0.04 : 0.36
  if (f <= 0) return startA
  if (f >= 1) return primaryA

  // Characteristic relaxation curvature so the transition unfolds visibly over f ∈ [0, 1].
  const rate = Math.max(0.22, potentialCurvature(primaryA, loadRatio))
  const tauTotal = Math.min(34, 9.5 / rate)
  const targetTau = f * tauTotal
  const steps = Math.max(12, Math.ceil(64 * f))
  const dt = targetTau / steps

  let a = startA
  for (let i = 0; i < steps; i++) {
    const k1 = -potentialSlope(a, loadRatio, imperfection)
    const k2 = -potentialSlope(a + 0.5 * dt * k1, loadRatio, imperfection)
    const k3 = -potentialSlope(a + 0.5 * dt * k2, loadRatio, imperfection)
    const k4 = -potentialSlope(a + dt * k3, loadRatio, imperfection)
    a += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
  }
  // Smooth final settle over f ∈ [0.92, 1] so f = 1 hits the exact root continuously.
  if (f > 0.92) {
    const blend = (f - 0.92) / 0.08
    const smooth = blend * blend * (3 - 2 * blend)
    a = a + (primaryA - a) * smooth
  }
  return a
}

/** Everything the lesson and the plate show for one set of controls and one timeline fraction. */
export function bucklingState(input: BucklingInput, fraction: number): BucklingState {
  const { loadRatio, imperfection, kFactor } = input
  const { kind, label } = classifyBoundary(kFactor)
  const pCr = criticalLoad(kFactor)
  const appliedLoad = loadRatio * pCr
  const lamFold = foldLoad(imperfection)
  const { primary, secondary, unstable } = solveEquilibria(loadRatio, imperfection)
  const barrierHeight = unstable ? Math.max(0, unstable.energy - primary.energy) : 0
  const exactElastica = imperfection <= 1e-12 ? exactElasticaEquilibrium(loadRatio) : null
  const liveAmplitude = relaxAmplitude(loadRatio, imperfection, primary.a, fraction)
  const liveEnergy = potential(liveAmplitude, loadRatio, imperfection)
  const profile = elasticaProfile(liveAmplitude, kFactor)
  const mirrorProfile = secondary ? elasticaProfile(secondary.a, kFactor) : null

  return {
    input,
    boundaryKind: kind,
    boundaryLabel: label,
    criticalLoad: pCr,
    appliedLoad,
    foldLoad: lamFold,
    primary,
    secondary,
    unstable,
    barrierHeight,
    exactElastica,
    fraction,
    liveAmplitude,
    liveEnergy,
    profile,
    mirrorProfile,
  }
}
