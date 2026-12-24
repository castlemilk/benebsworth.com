/**
 * Archimedes' hat-box theorem: a sphere of radius R inscribed inside a right circular cylinder
 * of radius R and height 2R has the same lateral area as the cylinder, and every horizontal belt
 * between planes z = z₁ and z = z₂ has the same surface area on the sphere as its horizontal radial
 * projection onto the cylinder.
 *
 * Conventions.
 * - Model frame: sphere centred at the origin, cylinder axis along z, with −R ≤ z ≤ R.
 * - Latitude φ ∈ [−π/2, π/2] satisfies z = R sin φ and horizontal circle radius r(φ) = R cos φ.
 * - Lower latitude φ₁ is given in degrees; requested belt height is Δz_req = dzRatio · R, with the
 *   upper height clamped to the north pole: z₂ = min(R, z₁ + Δz_req), actual height h = z₂ − z₁.
 * - Along a meridian, arc length is ds = R dφ and vertical height is dz = R cos φ dφ, so
 *   ds / dz = sec φ = 1 / cos φ while the circumference shrinks by r / R = cos φ.
 * - Exact finite-belt identities verified in the test suite:
 *     A_sphere  = ∫[φ₁..φ₂] 2π (R cos φ) (R dφ) = 2π R² (sin φ₂ − sin φ₁) = 2π R (z₂ − z₁) = A_cyl
 *     Δs        = R (φ₂ − φ₁)
 *     r̄ / R     = (1 / Δs) ∫[φ₁..φ₂] cos φ · R dφ = (z₂ − z₁) / Δs
 *     (r̄ / R) · (Δs / h) = 1   identically for every finite belt, not only infinitesimal strips.
 * - Full-body hat-box ratios (Archimedes, On the Sphere and Cylinder, Book I, Prop. 33–34):
 *     A_sphere = 4π R² = A_cyl,lateral
 *     A_sphere / A_cyl,total = 4π R² / (6π R²) = 2 / 3
 *     V_sphere / V_cyl       = (4/3 π R³) / (2π R³) = 2 / 3.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI

export type HatBoxInput = {
  /** Lower latitude φ₁ in degrees, −80 ≤ φ₁ ≤ 70. */
  phi1Deg: number
  /** Requested belt height as a fraction of radius R (Δz / R). */
  dzRatio: number
  /** Common radius R of the sphere and its circumscribing cylinder. */
  radius: number
}

export type HatBoxState = {
  input: HatBoxInput
  radius: number
  phi1Deg: number
  phi2Deg: number
  phi1: number
  phi2: number
  phiMid: number
  phiMidDeg: number
  z1: number
  z2: number
  /** Actual belt height h = z₂ − z₁ (equals dzRatio · R unless clamped at the north pole). */
  height: number
  /** True when z₁ + dzRatio · R reached or exceeded the north pole z = R. */
  clamped: boolean
  /** Meridional arc length Δs = R (φ₂ − φ₁). */
  arcLength: number
  /** Exact surface area of the spherical zone, 2π R (z₂ − z₁). */
  sphereArea: number
  /** Exact surface area of the radially projected cylindrical belt, 2π R (z₂ − z₁). */
  cylinderArea: number
  /** Full sphere area 4π R², equal to the cylinder's lateral area. */
  totalSphereArea: number
  /** Full cylinder surface area including both circular end caps, 6π R². */
  totalCylinderWithCapsArea: number
  /** Sphere volume (4/3)π R³. */
  sphereVolume: number
  /** Circumscribed cylinder volume 2π R³. */
  cylinderVolume: number
  /** Fraction of the full sphere covered by the belt, h / (2R). */
  areaFraction: number
  /** Arc-length-weighted mean radius ratio r̄ / R = h / Δs. */
  meanRadiusRatio: number
  /** Finite-belt meridional slant factor Δs / h, exact reciprocal of r̄ / R. */
  meanSlantFactor: number
  /** Pointwise radius factor cos φ_mid at the midpoint latitude. */
  midRadiusFactor: number
  /** Pointwise slant factor sec φ_mid at the midpoint latitude. */
  midSlantFactor: number
  /** Parallel circle radii at the lower and upper rims of the spherical belt. */
  lowerRadius: number
  upperRadius: number
  /** Timeline fraction t ∈ [0, 1] for horizontal radial projection from sphere to cylinder. */
  projectionFraction: number
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Exact radial radius on the sphere at height z, √(max(0, R² − z²)). */
export function sphereRadiusAtZ(radius: number, z: number): number {
  return Math.sqrt(Math.max(0, radius * radius - z * z))
}

/** Point on the intermediate belt horizontally projected by blend t ∈ [0, 1] from sphere to cylinder. */
export function projectedBeltPoint(radius: number, z: number, lambda: number, blend: number): Vec3 {
  const rSphere = sphereRadiusAtZ(radius, z)
  const r = rSphere + blend * (radius - rSphere)
  return [r * Math.cos(lambda), r * Math.sin(lambda), z]
}

/**
 * Independent numerical surface-area integral of the spherical zone using composite Simpson's rule
 * on ∫[φ₁..φ₂] 2π R² cos φ dφ (used in tests to verify the closed form against direct integration).
 */
export function numericalZoneArea(radius: number, phi1: number, phi2: number, panels = 200): number {
  const n = panels % 2 === 0 ? panels : panels + 1
  const step = (phi2 - phi1) / n
  let sum = Math.cos(phi1) + Math.cos(phi2)
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * Math.cos(phi1 + i * step)
  }
  return 2 * Math.PI * radius * radius * (step / 3) * sum
}

/** Pointwise radius factor cos φ and slant factor sec φ at latitude φ (in degrees). */
export function cancellationAtDeg(phiDeg: number): { radiusFactor: number; slantFactor: number; product: number } {
  const c = Math.cos(phiDeg * DEG)
  const s = 1 / c
  return { radiusFactor: c, slantFactor: s, product: c * s }
}

/** Everything the lesson and the linked plate compute for one parameter set and timeline fraction. */
export function hatBoxState(input: HatBoxInput, fraction: number): HatBoxState {
  const radius = input.radius
  const phi1Deg = input.phi1Deg
  const phi1 = phi1Deg * DEG
  const z1 = radius * Math.sin(phi1)
  const z2Raw = z1 + input.dzRatio * radius
  const clamped = z2Raw >= radius - 1e-12
  const z2 = Math.min(radius, z2Raw)
  const height = Math.max(0, z2 - z1)
  const phi2 = Math.asin(Math.min(1, Math.max(-1, z2 / radius)))
  const phi2Deg = phi2 * RAD
  const phiMid = 0.5 * (phi1 + phi2)
  const phiMidDeg = phiMid * RAD
  const arcLength = radius * (phi2 - phi1)
  const sphereArea = 2 * Math.PI * radius * height
  const cylinderArea = 2 * Math.PI * radius * height
  const totalSphereArea = 4 * Math.PI * radius * radius
  const totalCylinderWithCapsArea = 6 * Math.PI * radius * radius
  const sphereVolume = (4 / 3) * Math.PI * radius * radius * radius
  const cylinderVolume = 2 * Math.PI * radius * radius * radius
  const meanRadiusRatio = arcLength > 1e-12 ? height / arcLength : Math.cos(phi1)
  const meanSlantFactor = height > 1e-12 ? arcLength / height : 1 / Math.cos(phi1)
  const midRadiusFactor = Math.cos(phiMid)
  const midSlantFactor = 1 / Math.max(1e-9, midRadiusFactor)
  const projectionFraction = Math.min(1, Math.max(0, fraction))
  return {
    input,
    radius,
    phi1Deg,
    phi2Deg,
    phi1,
    phi2,
    phiMid,
    phiMidDeg,
    z1,
    z2,
    height,
    clamped,
    arcLength,
    sphereArea,
    cylinderArea,
    totalSphereArea,
    totalCylinderWithCapsArea,
    sphereVolume,
    cylinderVolume,
    areaFraction: height / (2 * radius),
    meanRadiusRatio,
    meanSlantFactor,
    midRadiusFactor,
    midSlantFactor,
    lowerRadius: sphereRadiusAtZ(radius, z1),
    upperRadius: sphereRadiusAtZ(radius, z2),
    projectionFraction,
  }
}
