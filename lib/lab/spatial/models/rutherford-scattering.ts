/**
 * Exact non-relativistic Coulomb hyperbolic scattering of an alpha particle on a fixed gold nucleus.
 *
 * Physical constants and units.
 * - Coulomb coupling constant k_e = e² / (4π ε₀) = 1.439964547842567 MeV·fm (SI 2019 / CODATA 2018).
 * - Projectile: alpha particle (⁴He²⁺, z = 2). Target: gold nucleus (¹⁹⁷Au, Z = 79, held fixed at
 *   the origin in the infinite-target-mass limit; finite-mass recoil is ~2%).
 * - Lengths (d₀, b, r_min, r, coordinates) are in femtometres (fm).
 * - Kinetic energy E is in megaelectronvolts (MeV).
 * - Differential cross-section dσ/dΩ is returned in both fm²/sr and barns per steradian
 *   (1 barn = 100 fm² = 10⁻²⁸ m²).
 * - Angles are in radians unless a field or function name ends in `Deg`.
 *
 * Coordinate and sign conventions.
 * - Beam axis is +x: incoming alpha particles enter from x → −∞ travelling in the +x direction at
 *   transverse offset (y, z) = (b cos φ, b sin φ).
 * - The highlighted trajectory lies in the xy scattering plane (φ = 0, y_in = +b, z = 0) and bends
 *   into the +y half-plane (counter-clockwise deflection angle θ ∈ (0, π] from the +x axis).
 * - Closest head-on distance d₀ = z Z e² / (4π ε₀ E). For an alpha (z = 2), d₀ = Z e² / (2π ε₀ E).
 *   At E = 5.5 MeV on gold (Z = 79), d₀ = 41.366 fm.
 * - Semi-major axis a = d₀ / 2 (independent of b for fixed E). Impact parameter b = a cot(θ/2).
 * - Eccentricity e = √(1 + (2b/d₀)²) = csc(θ/2) ≥ 1.
 * - Periapsis (closest approach) r_min = (d₀/2)(1 + e), lying on the symmetry axis
 *   ŝ = (−sin(θ/2), cos(θ/2)) at the vertex r_min ŝ.
 * - Asymptotes intersect at the hyperbola centre C = (−d₀/2, b) in the xy plane: incoming along
 *   y = b in direction +x̂, outgoing from C in direction (cos θ, sin θ).
 * - Repulsive hyperbolic Kepler equation: M(H) = (2 v_∞ t) / d₀ = e sinh H + H, with H = 0 at
 *   closest approach. Because dM/dH = e cosh H + 1 ≥ 2 everywhere, H(M) is smooth and strictly
 *   monotone even for a head-on collision (b = 0, e = 1).
 */
import type { Vec3 } from '../types'

/** e² / (4π ε₀) in MeV·fm, from exact elementary charge and CODATA vacuum permittivity. */
export const COULOMB_MEV_FM = 1.439964547842567
/** Alpha particle charge number z (⁴He²⁺). */
export const ALPHA_Z = 2
/** Gold target atomic number Z (¹⁹⁷Au). */
export const GOLD_Z = 79
/** Approximate nuclear touching radius R_Au + R_α in fm (1.2 A^(1/3) model). */
export const GOLD_TOUCHING_RADIUS_FM = 9.0
/** Conversion: 1 barn = 100 fm². */
export const FM2_PER_BARN = 100
/** Physical detector sphere radius in fm, chosen to enclose all (b/d₀ ≤ 2.5, E ≥ 3 MeV) turning points. */
export const DETECTOR_RADIUS_FM = 240
/** Radians per degree. */
export const DEG = Math.PI / 180

export type RutherfordControls = {
  /** Dimensionless impact parameter ratio b / d₀ of the highlighted ray. */
  impact: number
  /** Incoming alpha kinetic energy E in MeV. */
  energy: number
}

export type OrbitGeometry = {
  /** Head-on distance of closest approach d₀ in fm. */
  d0: number
  /** Semi-major axis a = d₀ / 2 in fm. */
  a: number
  /** Impact parameter b in fm. */
  b: number
  /** Dimensionless impact ratio b / d₀. */
  impactRatio: number
  /** Deflection angle θ in radians, θ ∈ (0, π]. */
  theta: number
  /** Deflection angle θ in degrees. */
  thetaDeg: number
  /** Hyperbolic eccentricity e = csc(θ/2) = √(1 + (2b/d₀)²). */
  eccentricity: number
  /** Closest approach distance r_min = (d₀/2)(1 + e) in fm. */
  rMin: number
  /** Differential cross-section dσ/dΩ in fm²/sr. */
  dSigmaDOmegaFm2: number
  /** Differential cross-section dσ/dΩ in barns/sr (1 b = 100 fm²). */
  dSigmaDOmegaBarns: number
  /** Total backscattering cross-section σ(θ > 90°) = π (d₀/2)² in fm². */
  backscatterSigmaFm2: number
  /** Total backscattering cross-section σ(θ > 90°) in barns. */
  backscatterSigmaBarns: number
  /** Asymptote intersection (hyperbola centre) in the xy plane, fm. */
  centre: [number, number]
  /** Periapsis vertex in the xy plane, fm. */
  periapsis: [number, number]
  /** Unit symmetry axis ŝ pointing from nucleus to periapsis in the xy plane. */
  symmetryAxis: [number, number]
  /** Unit outgoing asymptote direction (cos θ, sin θ) in the xy plane. */
  outgoingDir: [number, number]
  /** True when θ > 90° (b < d₀/2). */
  isBackscatter: boolean
  /** Minimum dimensionless speed v_min / v_∞ = √((e − 1)/(e + 1)) at periapsis. */
  minSpeedFraction: number
}

export type ParticleSample = {
  /** Hyperbolic anomaly H. */
  H: number
  /** Dimensionless time M = (2 v_∞ t) / d₀ = e sinh H + H. */
  M: number
  /** Position [x, y] in the scattering plane, fm. */
  xy: [number, number]
  /** Dimensionless velocity [vx/v_∞, vy/v_∞] in the scattering plane. */
  vDir: [number, number]
  /** Radial distance r from the gold nucleus in fm. */
  r: number
  /** Speed fraction v / v_∞ = √(1 − d₀/r). */
  speedFraction: number
}

export type RutherfordFrameState = {
  energyMeV: number
  orbit: OrbitGeometry
  /** Timeline fraction clamped to [0, 1]. */
  fraction: number
  /** Positive hyperbolic anomaly where the highlighted ray meets the detector sphere r = R_det. */
  hMax: number
  /** Dimensionless half-flight time M_max = e sinh hMax + hMax. */
  mMax: number
  /** Highlighted alpha particle state at the active timeline fraction. */
  particle: ParticleSample
  /** Exact entrance point on the detector sphere in the xy plane, fm. */
  entryXY: [number, number]
  /** Exact exit point on the detector sphere in the xy plane, fm. */
  exitXY: [number, number]
}

/** Head-on distance of closest approach d₀ = z Z e² / (4π ε₀ E) in fm. */
export function closestHeadOnFm(energyMeV: number, z = ALPHA_Z, Z = GOLD_Z): number {
  return (z * Z * COULOMB_MEV_FM) / energyMeV
}

/** Exact deflection angle θ(b/d₀) = 2 arccot(2 b / d₀) = 2 atan2(1, 2 b / d₀) in radians. */
export function deflectionAngle(impactRatio: number): number {
  return 2 * Math.atan2(1, 2 * Math.max(0, impactRatio))
}

/** Inverse map: impact ratio b/d₀ = ½ cot(θ/2) for θ ∈ (0, π]. */
export function impactRatioFromAngle(theta: number): number {
  if (theta >= Math.PI) return 0
  return 0.5 / Math.tan(theta / 2)
}

/** Eccentricity e = √(1 + (2 b / d₀)²) = csc(θ/2). */
export function eccentricityFromRatio(impactRatio: number): number {
  const u = 2 * Math.max(0, impactRatio)
  return Math.hypot(1, u)
}

/** Differential cross-section dσ/dΩ = (d₀/4)² csc⁴(θ/2) in fm²/sr. */
export function crossSectionFm2(theta: number, d0: number): number {
  const s = Math.sin(theta / 2)
  const csc2 = 1 / (s * s)
  const q = d0 / 4
  return q * q * csc2 * csc2
}

/** Differential cross-section dσ/dΩ in barns/sr (1 barn = 100 fm²). */
export function crossSectionBarns(theta: number, d0: number): number {
  return crossSectionFm2(theta, d0) / FM2_PER_BARN
}

/** Integrated cross-section σ(θ > θ₀) = π b(θ₀)² = π (d₀/2)² cot²(θ₀/2) in fm². */
export function integratedCrossSectionFm2(thetaMin: number, d0: number): number {
  const b = impactRatioFromAngle(thetaMin) * d0
  return Math.PI * b * b
}

/** Complete analytical geometry of one Coulomb hyperbolic orbit. */
export function orbitGeometry(impactRatio: number, energyMeV: number, z = ALPHA_Z, Z = GOLD_Z): OrbitGeometry {
  const ratio = Math.max(0, impactRatio)
  const d0 = closestHeadOnFm(energyMeV, z, Z)
  const a = d0 / 2
  const b = ratio * d0
  const theta = deflectionAngle(ratio)
  const thetaDeg = theta / DEG
  const e = eccentricityFromRatio(ratio)
  const rMin = a * (1 + e)
  const csc2 = e * e
  const dSigmaDOmegaFm2 = (d0 / 4) ** 2 * csc2 * csc2
  const dSigmaDOmegaBarns = dSigmaDOmegaFm2 / FM2_PER_BARN
  const backscatterSigmaFm2 = Math.PI * a * a
  const backscatterSigmaBarns = backscatterSigmaFm2 / FM2_PER_BARN
  const half = theta / 2
  const sinHalf = Math.sin(half)
  const cosHalf = Math.cos(half)
  const symmetryAxis: [number, number] = [-sinHalf, cosHalf]
  return {
    d0,
    a,
    b,
    impactRatio: ratio,
    theta,
    thetaDeg,
    eccentricity: e,
    rMin,
    dSigmaDOmegaFm2,
    dSigmaDOmegaBarns,
    backscatterSigmaFm2,
    backscatterSigmaBarns,
    centre: [-a, b],
    periapsis: [rMin * symmetryAxis[0], rMin * symmetryAxis[1]],
    symmetryAxis,
    outgoingDir: [Math.cos(theta), Math.sin(theta)],
    isBackscatter: ratio < 0.5,
    minSpeedFraction: Math.sqrt(Math.max(0, (e - 1) / (e + 1))),
  }
}

/**
 * Invert the repulsive hyperbolic Kepler equation M = e sinh H + H for H, given e ≥ 1 and M ∈ ℝ.
 * Since f'(H) = e cosh H + 1 ≥ 2 everywhere, Newton-Raphson converges quadratically to < 1e-13.
 */
export function solveHyperbolicKepler(M: number, e: number): number {
  if (Math.abs(M) < 1e-15) return 0
  const sign = M < 0 ? -1 : 1
  const target = Math.abs(M)
  // Asymptotic initial guess: linear for small M, logarithmic for large M.
  let H = target < 2 * e ? target / (e + 1) : Math.asinh(target / e)
  for (let i = 0; i < 16; i++) {
    const sh = Math.sinh(H)
    const ch = Math.cosh(H)
    const residual = e * sh + H - target
    const slope = e * ch + 1
    const step = residual / slope
    H -= step
    if (Math.abs(step) < 1e-13 * (1 + Math.abs(H))) break
  }
  return sign * H
}

/** Exact position and dimensionless velocity along the orbit in the xy plane at anomaly H. */
export function orbitPointAtH(orbit: OrbitGeometry, H: number): ParticleSample {
  const { a, b, eccentricity: e, symmetryAxis } = orbit
  const ch = Math.cosh(H)
  const sh = Math.sinh(H)
  const xi = a * (e + ch)
  const eta = b * sh
  const r = a * (e * ch + 1)
  // Transverse unit vector q̂ = (cos(θ/2), sin(θ/2)) = (symmetryAxis[1], −symmetryAxis[0]).
  const sx = symmetryAxis[0], sy = symmetryAxis[1]
  const qx = sy, qy = -sx
  const x = xi * sx + eta * qx
  const y = xi * sy + eta * qy
  // d/dt = (v_∞ / r) d/dH, so v / v_∞ = (a/r) (sinh H · ŝ + (b/a) cosh H · q̂).
  const denom = e * ch + 1
  const dxi = sh / denom
  const deta = (b / a) * ch / denom
  const vx = dxi * sx + deta * qx
  const vy = dxi * sy + deta * qy
  return {
    H,
    M: e * sh + H,
    xy: [x, y],
    vDir: [vx, vy],
    r,
    speedFraction: Math.hypot(vx, vy),
  }
}

/** Positive hyperbolic anomaly H_max where the orbit reaches radius R_det (> r_min). */
export function anomalyAtRadius(orbit: OrbitGeometry, radiusFm: number): number {
  const ratio = (radiusFm / orbit.a - 1) / orbit.eccentricity
  if (ratio <= 1) return 0
  return Math.acosh(ratio)
}

/** Rotate an xy scattering-plane point into 3D at azimuthal angle φ around the +x beam axis. */
export function revolveXY([x, y]: [number, number], azimuth: number): Vec3 {
  return [x, y * Math.cos(azimuth), y * Math.sin(azimuth)]
}

/** Sample the exact hyperbolic orbit inside the detector sphere r ≤ radiusFm in the xy plane. */
export function sampleOrbitXY(orbit: OrbitGeometry, samples: number, radiusFm = DETECTOR_RADIUS_FM): [number, number][] {
  const hMax = anomalyAtRadius(orbit, radiusFm)
  const pts: [number, number][] = []
  for (let i = 0; i < samples; i++) {
    const u = samples === 1 ? 0 : (2 * i) / (samples - 1) - 1
    pts.push(orbitPointAtH(orbit, u * hMax).xy)
  }
  return pts
}

/**
 * Independent 4th-order Runge-Kutta integrator for the dimensionless Coulomb equation of motion
 * d²r/dτ² = +r / |r|³ (with lengths in units of a = d₀/2 and time τ = v_∞ t / a, so E_dim = 1/2,
 * k_dim = 1, and V_dim(r) = 1/r). Used in tests to verify the closed-form hyperbolic Kepler solution
 * against direct ODE integration without sharing orbit formulas.
 */
export function integrateCoulombRK4(
  r0: [number, number],
  v0: [number, number],
  duration: number,
  steps: number,
): { r: [number, number]; v: [number, number] } {
  const dt = duration / steps
  let x = r0[0], y = r0[1], vx = v0[0], vy = v0[1]
  const accel = (px: number, py: number): [number, number] => {
    const r2 = px * px + py * py
    const invR3 = 1 / (r2 * Math.sqrt(r2))
    return [px * invR3, py * invR3]
  }
  for (let i = 0; i < steps; i++) {
    const [ax1, ay1] = accel(x, y)
    const x2 = x + 0.5 * dt * vx, y2 = y + 0.5 * dt * vy
    const vx2 = vx + 0.5 * dt * ax1, vy2 = vy + 0.5 * dt * ay1
    const [ax2, ay2] = accel(x2, y2)

    const x3 = x + 0.5 * dt * vx2, y3 = y + 0.5 * dt * vy2
    const vx3 = vx + 0.5 * dt * ax2, vy3 = vy + 0.5 * dt * ay2
    const [ax3, ay3] = accel(x3, y3)

    const x4 = x + dt * vx3, y4 = y + dt * vy3
    const vx4 = vx + dt * ax3, vy4 = vy + dt * ay3
    const [ax4, ay4] = accel(x4, y4)

    x += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4)
    y += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4)
    vx += (dt / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4)
    vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4)
  }
  return { r: [x, y], v: [vx, vy] }
}

/**
 * Independent finite-difference Jacobian check of dσ/dΩ = (b / sin θ) |db / dθ|,
 * evaluated directly from deflectionAngle without calling crossSectionFm2.
 */
export function numericalCrossSectionFm2(impactRatio: number, energyMeV: number, delta = 1e-6): number {
  const d0 = closestHeadOnFm(energyMeV)
  const b = impactRatio * d0
  const theta = deflectionAngle(impactRatio)
  const dThetaDb = (deflectionAngle(impactRatio + delta) - deflectionAngle(impactRatio - delta)) / (2 * delta * d0)
  return b / (Math.sin(theta) * Math.abs(dThetaDb))
}

let cached: { key: string; state: RutherfordFrameState } | undefined

/**
 * Compute and cache the complete active frame state so the 3D scene, readouts, and linked SVG plate
 * share a single exact calculation per frame.
 */
export function scatteringState({ impact, energy }: RutherfordControls, fraction: number): RutherfordFrameState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${impact}|${energy}|${clampedFraction}`
  if (cached?.key === key) return cached.state
  const orbit = orbitGeometry(impact, energy)
  const hMax = anomalyAtRadius(orbit, DETECTOR_RADIUS_FM)
  const mMax = orbit.eccentricity * Math.sinh(hMax) + hMax
  const M = (2 * clampedFraction - 1) * mMax
  const H = solveHyperbolicKepler(M, orbit.eccentricity)
  const particle = orbitPointAtH(orbit, H)
  const entryXY = orbitPointAtH(orbit, -hMax).xy
  const exitXY = orbitPointAtH(orbit, hMax).xy
  const state: RutherfordFrameState = {
    energyMeV: energy,
    orbit,
    fraction: clampedFraction,
    hMax,
    mMax,
    particle,
    entryXY,
    exitXY,
  }
  cached = { key, state }
  return state
}
