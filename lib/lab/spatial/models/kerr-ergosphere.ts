/**
 * Exact Kerr spacetime geometry in Boyer-Lindquist coordinates (G = c = M = 1).
 *
 * Conventions.
 * - Geometrised units G = c = M = 1: all radii are in units of M = G M_phys / c², coordinate time
 *   in units of M = G M_phys / c³, and coordinate angular velocities Ω = dφ/dt in units of M⁻¹.
 * - Dimensionless Kerr spin parameter a = J / M² ∈ [0, 1). The metric signature is (−, +, +, +).
 * - Polar angle θ ∈ [0, π] is colatitude measured from the +Z black-hole spin axis; θ = π/2 is
 *   the equatorial plane. Azimuth φ increases in the prograde (spin) sense, anticlockwise when
 *   viewed from +Z.
 * - Auxiliary functions:
 *     Σ(r, θ) = r² + a² cos²θ
 *     Δ(r)    = r² − 2r + a²
 *     A(r, θ) = (r² + a²)² − a² Δ(r) sin²θ
 * - Outer and inner horizons solve Δ(r) = 0: r_± = 1 ± √(1 − a²).
 * - The static limit (outer ergosphere boundary) solves g_tt = 0:
 *     r_erg(θ) = 1 + √(1 − a² cos²θ),
 *   which equals 2M at the equator for every spin and meets r_+ at the poles (θ = 0, π).
 * - Zero-angular-momentum observer (ZAMO) frame-dragging angular velocity:
 *     ω(r, θ) = −g_tφ / g_φφ = 2 a r / A(r, θ),
 *   approaching the rigid horizon angular velocity Ω_H = a / (2 r_+) as r → r_+.
 * - Locally allowed angular velocities for timelike observers at fixed (r, θ) outside r_+ satisfy
 *     Ω_min(r, θ) < Ω < Ω_max(r, θ),  Ω_± = ω ± Σ √Δ / (A sin θ).
 *   Because Ω_min Ω_max = g_tt / g_φφ, Ω_min crosses zero from negative to positive right at
 *   r = r_erg(θ), forcing every physical observer inside the ergosphere to corotate (Ω > 0).
 * - Equatorial ISCO radii follow the exact Bardeen-Press-Teukolsky (1972) closed forms for
 *   prograde (s = +1) and retrograde (s = −1) circular geodesics.
 * - Christodoulou irreducible mass M_irr = √(r_+ / 2) bounds the reversible Penrose rotational
 *   extraction efficiency η_Penrose = 1 − M_irr / M, approaching 1 − 1/√2 ≈ 29.29% as a → 1.
 * - Spatial 3D embedding uses Boyer-Lindquist oblate spheroidal coordinates
 *     (X, Y, Z) = (√(r² + a²) sin θ cos φ, √(r² + a²) sin θ sin φ, r cos θ).
 */
import type { Vec3 } from '../types'

export type OrbitSense = 1 | -1

export type KerrMetricComponents = {
  sigma: number
  delta: number
  bigA: number
  gtt: number
  gtphi: number
  gphiphi: number
  grr: number
  gthth: number
}

export type CircularOrbitQuantities = {
  radius: number
  sense: OrbitSense
  omega: number
  energy: number
  angularMomentum: number
}

export type ProbeZone = 'horizon' | 'ergosphere' | 'static-limit' | 'exterior'

export type ProbeState = {
  r: number
  theta: number
  metric: KerrMetricComponents
  zone: ProbeZone
  insideHorizon: boolean
  insideErgosphere: boolean
  /** ZAMO frame-dragging angular velocity ω(r, θ), in M⁻¹. */
  omega: number
  /** Half-width of the local azimuthal light cone δΩ = Σ √Δ / (A sin θ) (0 inside r_+). */
  deltaOmega: number
  /** Minimum and maximum coordinate angular velocities for timelike observers at fixed (r, θ). */
  omegaMin: number
  omegaMax: number
  /** Coordinate radial null speed |dr/dt| = Δ / √A on the equator (0 inside r_+). */
  radialNullSpeed: number
  /** Local 3-speed relative to the ZAMO required to remain static (ω / δΩ; ≥ 1 inside ergosphere). */
  staticSpeedZamo: number
  /** Coordinate azimuth of the ZAMO probe at the active timeline time, radians. */
  zamoPhi: number
  /** Cumulative ZAMO azimuthal drift ω · t over the elapsed timeline time, radians. */
  zamoDriftRad: number
}

export type KerrControls = {
  spin: number
  radius: number
  sense: OrbitSense
}

export type KerrState = {
  controls: KerrControls
  fraction: number
  /** Boyer-Lindquist coordinate time t ∈ [0, CYCLE_TIME_M], in M. */
  timeM: number
  rPlus: number
  rMinus: number
  rErgEquator: number
  /** Rigid horizon angular velocity Ω_H = a / (2 r_+), in M⁻¹. */
  omegaH: number
  /** Horizon surface area A_H = 8 π r_+ in M². */
  horizonArea: number
  /** Christodoulou irreducible mass M_irr = √(r_+ / 2), in M. */
  mIrr: number
  /** Maximum Penrose extractable energy fraction η = 1 − M_irr / M ∈ [0, 1 − 1/√2). */
  etaPenrose: number
  /** Prograde and retrograde equatorial ISCO radii, in M. */
  rIscoPro: number
  rIscoRetro: number
  /** Prograde and retrograde equatorial photon-orbit radii, in M. */
  rPhotonPro: number
  rPhotonRetro: number
  /** Active ISCO circular geodesic quantities for the selected orbit sense. */
  activeIsco: CircularOrbitQuantities
  /** Prograde ISCO circular geodesic quantities (for radiative efficiency and comparison). */
  progradeIsco: CircularOrbitQuantities
  /** Retrograde ISCO circular geodesic quantities. */
  retrogradeIsco: CircularOrbitQuantities
  /** Equatorial ZAMO probe kinematics and local light cone at the active (a, r, t). */
  probe: ProbeState
}

export const DEG = Math.PI / 180
/** Spin at which the prograde ISCO enters the equatorial ergosphere (r_ISCO_pro = 2M): 2√2/3 ≈ 0.9428. */
export const ISCO_ERGOSPHERE_CROSSING_SPIN = (2 * Math.SQRT2) / 3
/** Asymptotic extremal Penrose efficiency 1 − 1/√2 ≈ 0.292893. */
export const EXTREMAL_PENROSE_EFFICIENCY = 1 - Math.SQRT1_2
/** Coordinate-time span of one timeline cycle, in M (just over one ZAMO turn at default a = 0.90, r = 1.75M). */
export const CYCLE_TIME_M = 30
/** Initial ZAMO azimuth so at inspectionStart = 0.25 (t = 7.5M) the default probe sits in the front-right foreground. */
export const INITIAL_PROBE_PHI = (-3 * Math.PI) / 4

const clampSpin = (a: number) => Math.min(0.999999, Math.max(0, a))

/** Auxiliary Boyer-Lindquist metric functions Σ, Δ and A. */
export const kerrSigma = (r: number, theta: number, a: number) => r * r + a * a * Math.cos(theta) ** 2
export const kerrDelta = (r: number, a: number) => r * r - 2 * r + a * a
export function kerrBigA(r: number, theta: number, a: number) {
  const r2a2 = r * r + a * a
  const sinT = Math.sin(theta)
  return r2a2 * r2a2 - a * a * kerrDelta(r, a) * sinT * sinT
}

/** Outer event horizon r_+ = 1 + √(1 − a²), in M. */
export function outerHorizon(a: number) {
  const s = Math.min(1, Math.max(0, a))
  return 1 + Math.sqrt(Math.max(0, 1 - s * s))
}

/** Inner Cauchy horizon r_- = 1 − √(1 − a²), in M. */
export function innerHorizon(a: number) {
  const s = Math.min(1, Math.max(0, a))
  return 1 - Math.sqrt(Math.max(0, 1 - s * s))
}

/** Static limit (outer boundary of the ergosphere) r_erg(θ) = 1 + √(1 − a² cos²θ), in M. */
export function staticLimitRadius(theta: number, a: number) {
  const s = Math.min(1, Math.max(0, a))
  const c = Math.cos(theta)
  return 1 + Math.sqrt(Math.max(0, 1 - s * s * c * c))
}

/** Full Boyer-Lindquist metric components at (r, θ) for dimensionless spin a. */
export function kerrMetric(r: number, theta: number, a: number): KerrMetricComponents {
  const sigma = kerrSigma(r, theta, a)
  const delta = kerrDelta(r, a)
  const bigA = kerrBigA(r, theta, a)
  const sin2 = Math.sin(theta) ** 2
  return {
    sigma,
    delta,
    bigA,
    gtt: -(1 - (2 * r) / sigma),
    gtphi: (-2 * a * r * sin2) / sigma,
    gphiphi: (bigA * sin2) / sigma,
    grr: sigma / delta,
    gthth: sigma,
  }
}

/** ZAMO frame-dragging angular velocity ω(r, θ) = 2 a r / A(r, θ), in M⁻¹. */
export function frameDraggingOmega(r: number, theta: number, a: number) {
  return (2 * a * r) / kerrBigA(r, theta, a)
}

/** Rigid angular velocity of the outer event horizon Ω_H = a / (2 r_+), in M⁻¹. */
export function horizonOmega(a: number) {
  return a / (2 * outerHorizon(a))
}

/** Christodoulou irreducible mass M_irr = √(r_+ / 2), in M. */
export function irreducibleMass(a: number) {
  return Math.sqrt(outerHorizon(a) / 2)
}

/** Maximum reversible Penrose extractable energy fraction η_Penrose = 1 − M_irr / M. */
export function penroseEfficiency(a: number) {
  return 1 - irreducibleMass(a)
}

/**
 * Exact Bardeen-Press-Teukolsky (1972) equatorial ISCO radius in M.
 * sense = +1 for prograde (corotating), sense = −1 for retrograde (counter-rotating).
 */
export function iscoRadius(a: number, sense: OrbitSense) {
  const s = Math.min(1, Math.max(0, a))
  const z1 = 1 + Math.cbrt(1 - s * s) * (Math.cbrt(1 + s) + Math.cbrt(1 - s))
  const z2 = Math.sqrt(3 * s * s + z1 * z1)
  return 3 + z2 - sense * Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)))
}

/** Exact Bardeen-Press-Teukolsky (1972) equatorial circular photon-orbit radius, in M. */
export function photonSphereRadius(a: number, sense: OrbitSense) {
  const s = Math.min(1, Math.max(0, a))
  return 2 * (1 + Math.cos((2 / 3) * Math.acos(-sense * s)))
}

/**
 * Exact equatorial circular geodesic angular velocity, specific energy E/μ and specific angular
 * momentum L/μ (Bardeen, Press & Teukolsky 1972, eqs. 2.12–2.16).
 */
export function circularOrbit(r: number, a: number, sense: OrbitSense): CircularOrbitQuantities {
  const sqrtR = Math.sqrt(r)
  const r32 = r * sqrtR
  const omega = sense / (r32 + sense * a)
  const denomFactor = r32 - 3 * sqrtR + 2 * sense * a
  const denom = Math.pow(r, 0.75) * Math.sqrt(Math.max(1e-15, denomFactor))
  const energy = (r32 - 2 * sqrtR + sense * a) / denom
  const angularMomentum = (sense * (r * r - 2 * sense * a * sqrtR + a * a)) / denom
  return { radius: r, sense, omega, energy, angularMomentum }
}

/**
 * Radial ISCO polynomial r² − 6r + 8 s a √r − 3 a² = 0, derived from R(r) = R'(r) = R''(r) = 0
 * for the Kerr radial geodesic potential. Vanishes identically at iscoRadius(a, s).
 */
export function iscoPolynomial(r: number, a: number, sense: OrbitSense) {
  return r * r - 6 * r + 8 * sense * a * Math.sqrt(r) - 3 * a * a
}

/** Boyer-Lindquist oblate spheroidal embedding (r, θ, φ) → (X, Y, Z) in units of M. */
export function boyerLindquistPoint(r: number, theta: number, phi: number, a: number): Vec3 {
  const rho = Math.sqrt(r * r + a * a) * Math.sin(theta)
  return [rho * Math.cos(phi), rho * Math.sin(phi), r * Math.cos(theta)]
}

/** Evaluate equatorial ZAMO probe kinematics and local light cone bounds at radius r and time t. */
export function probeKinematics(r: number, a: number, timeM: number): ProbeState {
  const theta = Math.PI / 2
  const rPlus = outerHorizon(a)
  const metric = kerrMetric(r, theta, a)
  const omega = frameDraggingOmega(r, theta, a)
  const insideHorizon = r <= rPlus + 1e-9
  const onStaticLimit = !insideHorizon && Math.abs(r - 2) < 1e-9
  const insideErgosphere = !insideHorizon && r < 2 - 1e-9
  const zone: ProbeZone = insideHorizon
    ? 'horizon'
    : insideErgosphere
      ? 'ergosphere'
      : onStaticLimit
        ? 'static-limit'
        : 'exterior'

  let deltaOmega = 0
  let omegaMin = horizonOmega(a)
  let omegaMax = horizonOmega(a)
  let radialNullSpeed = 0
  let staticSpeedZamo = Infinity

  if (!insideHorizon) {
    const sqrtDelta = Math.sqrt(Math.max(0, metric.delta))
    deltaOmega = (metric.sigma * sqrtDelta) / metric.bigA
    omegaMin = omega - deltaOmega
    omegaMax = omega + deltaOmega
    radialNullSpeed = metric.delta / Math.sqrt(metric.bigA)
    staticSpeedZamo = deltaOmega > 0 ? omega / deltaOmega : Infinity
  }

  const zamoDriftRad = (insideHorizon ? horizonOmega(a) : omega) * timeM
  const zamoPhi = INITIAL_PROBE_PHI + zamoDriftRad

  return {
    r,
    theta,
    metric,
    zone,
    insideHorizon,
    insideErgosphere,
    omega,
    deltaOmega,
    omegaMin,
    omegaMax,
    radialNullSpeed,
    staticSpeedZamo,
    zamoPhi,
    zamoDriftRad,
  }
}

let cached: { key: string; state: KerrState } | undefined

/**
 * Full Kerr frame state cached on (spin, radius, sense, fraction) so the 3D scene,
 * quantitative readouts, and linked SVG plate share a single exact calculation.
 */
export function kerrState(controls: KerrControls, fraction: number): KerrState {
  const spin = clampSpin(controls.spin)
  const radius = Math.max(0.5, controls.radius)
  const sense: OrbitSense = controls.sense < 0 ? -1 : 1
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${spin}|${radius}|${sense}|${clampedFraction}`
  if (cached?.key === key) return cached.state

  const timeM = clampedFraction * CYCLE_TIME_M
  const rPlus = outerHorizon(spin)
  const rMinus = innerHorizon(spin)
  const rErgEquator = staticLimitRadius(Math.PI / 2, spin)
  const omegaH = horizonOmega(spin)
  const horizonArea = 8 * Math.PI * rPlus
  const mIrr = irreducibleMass(spin)
  const etaPenrose = 1 - mIrr
  const rIscoPro = iscoRadius(spin, 1)
  const rIscoRetro = iscoRadius(spin, -1)
  const rPhotonPro = photonSphereRadius(spin, 1)
  const rPhotonRetro = photonSphereRadius(spin, -1)
  const progradeIsco = circularOrbit(rIscoPro, spin, 1)
  const retrogradeIsco = circularOrbit(rIscoRetro, spin, -1)
  const activeIsco = sense === 1 ? progradeIsco : retrogradeIsco
  const probe = probeKinematics(radius, spin, timeM)

  const state: KerrState = {
    controls: { spin, radius, sense },
    fraction: clampedFraction,
    timeM,
    rPlus,
    rMinus,
    rErgEquator,
    omegaH,
    horizonArea,
    mIrr,
    etaPenrose,
    rIscoPro,
    rIscoRetro,
    rPhotonPro,
    rPhotonRetro,
    activeIsco,
    progradeIsco,
    retrogradeIsco,
    probe,
  }
  cached = { key, state }
  return state
}
