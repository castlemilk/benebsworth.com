/**
 * The Hopf fibration S³ → S², its fibres under stereographic projection, and their linking number.
 *
 * Conventions.
 * - S³ is the unit sphere of ℂ² = ℝ⁴. A point is [x1, x2, x3, x4] = (Re z₁, Im z₁, Re z₂, Im z₂).
 * - Hopf map h(z₁, z₂) = (2 Re z₁z̄₂, 2 Im z₁z̄₂, |z₁|² − |z₂|²) on the unit 2-sphere. The north pole
 *   (0, 0, 1) is the image of z₂ = 0 and the south pole of z₁ = 0.
 * - A base point is given by its colatitude ϑ ∈ [0, π] from the north pole and its longitude ϕ, both
 *   in radians. Geographic latitude in degrees is 90 − ϑ.
 * - The fibre over (ϑ, ϕ) is θ ↦ e^{iθ}·(cos(ϑ/2) e^{iϕ}, sin(ϑ/2)), oriented by increasing θ.
 * - Stereographic projection is from (0, 0, 0, 1): (X, Y, Z) = (x1, x2, x3) / (1 − x4). It preserves
 *   the standard orientation of S³, so signs of linking numbers are those of S³.
 * - Linking number by the Gauss integral Lk = (1/4π) ∮∮ (r₁ − r₂)·(dr₁ × dr₂)/|r₁ − r₂|³. With
 *   this sign an anticlockwise unit circle in the XY plane and the upward Z axis have Lk = +1.
 * - Lengths are in units of the radius of S³ (the projected fibre over the north pole is the unit
 *   circle). Angles are radians unless a name ends in `Deg`.
 */
import type { Vec3 } from '../types'

export type S3Point = [number, number, number, number]
export type BasePoint = { colatitude: number; longitude: number }
/** A closed curve sampled at equal parameter steps of 2π/n, with dr/dθ at each sample. */
export type SampledLoop = { points: Vec3[]; velocities: Vec3[] }
/** A round circle in ℝ³: p(s) = centre + radius (cos s · u + sin s · v), anticlockwise about `normal` = u × v. */
export type Circle = { centre: Vec3; radius: number; normal: Vec3; u: Vec3; v: Vec3 }

export const DEG = Math.PI / 180
const TAU = 2 * Math.PI

/** h(z₁, z₂) = (2 Re z₁z̄₂, 2 Im z₁z̄₂, |z₁|² − |z₂|²). */
export function hopfMap([x1, x2, x3, x4]: S3Point): Vec3 {
  return [2 * (x1 * x3 + x2 * x4), 2 * (x2 * x3 - x1 * x4), x1 * x1 + x2 * x2 - x3 * x3 - x4 * x4]
}

/** Unit vector of the base sphere at colatitude ϑ, longitude ϕ. */
export const basePosition = ({ colatitude, longitude }: BasePoint): Vec3 =>
  [Math.sin(colatitude) * Math.cos(longitude), Math.sin(colatitude) * Math.sin(longitude), Math.cos(colatitude)]

/** Great-circle angle between two base points, radians (haversine form, stable for small angles). */
export function baseSeparation(a: BasePoint, b: BasePoint) {
  const dLat = (b.colatitude - a.colatitude) / 2, dLon = (b.longitude - a.longitude) / 2
  const h = Math.sin(dLat) ** 2 + Math.sin(a.colatitude) * Math.sin(b.colatitude) * Math.sin(dLon) ** 2
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The point e^{iθ}·σ(ϑ, ϕ) of the fibre, where σ = (cos(ϑ/2) e^{iϕ}, sin(ϑ/2)) is the section regular at the south pole. */
export function fibrePoint({ colatitude, longitude }: BasePoint, phase: number): S3Point {
  const a = Math.cos(colatitude / 2), b = Math.sin(colatitude / 2)
  return [a * Math.cos(longitude + phase), a * Math.sin(longitude + phase), b * Math.cos(phase), b * Math.sin(phase)]
}

/** The other section, (cos(ϑ/2), sin(ϑ/2) e^{−iϕ}) = e^{−iϕ}·σ, regular at the north pole. */
export const northSection = (base: BasePoint): S3Point => fibrePoint(base, -base.longitude)

/** Stereographic projection S³ → ℝ³ from (0, 0, 0, 1). */
export function stereographic([x1, x2, x3, x4]: S3Point): Vec3 {
  const k = 1 / (1 - x4)
  return [x1 * k, x2 * k, x3 * k]
}

/** Projected fibre point and its derivative with respect to the phase θ. */
export function projectedFibre(base: BasePoint, phase: number): { point: Vec3; velocity: Vec3 } {
  const [x1, x2, x3, x4] = fibrePoint(base, phase)
  // d/dθ of e^{iθ}z is i·e^{iθ}z = (−x2, x1, −x4, x3).
  const k = 1 / (1 - x4), dk = x3 * k * k
  return { point: [x1 * k, x2 * k, x3 * k], velocity: [-x2 * k + x1 * dk, x1 * k + x2 * dk, -x4 * k + x3 * dk] }
}

/**
 * The torus of revolution about the Z axis swept by the fibres over colatitude ϑ:
 * major radius sec(ϑ/2), minor radius tan(ϑ/2), so major² − minor² = 1 for every latitude.
 */
export const torusRadii = (colatitude: number) => ({ major: 1 / Math.cos(colatitude / 2), minor: Math.tan(colatitude / 2) })

/** Signed distance-like function of that torus: negative inside the tube, zero on it. */
export function torusImplicit([x, y, z]: Vec3, colatitude: number) {
  const { major, minor } = torusRadii(colatitude)
  return (Math.hypot(x, y) - major) ** 2 + z * z - minor * minor
}

/**
 * Closed form of the projected fibre over (ϑ, ϕ): a Villarceau circle of its torus. Centre
 * tan(ϑ/2)(−sin ϕ, cos ϕ, 0), radius sec(ϑ/2), in a plane through the origin tilted ϑ/2 from the
 * XY plane. Not defined at ϑ = π, where the fibre is the Z axis.
 */
export function fibreCircle({ colatitude, longitude }: BasePoint): Circle {
  const a = Math.cos(colatitude / 2), b = Math.sin(colatitude / 2)
  const c = Math.cos(longitude), s = Math.sin(longitude)
  const v: Vec3 = [-s, c, 0], u: Vec3 = [a * c, a * s, b]
  return { centre: [-s * b / a, c * b / a, 0], radius: 1 / a, normal: [-b * c, -b * s, a], u, v }
}

export const circlePoint = ({ centre, radius, u, v }: Circle, s: number): Vec3 => {
  const cs = radius * Math.cos(s), sn = radius * Math.sin(s)
  return [centre[0] + cs * u[0] + sn * v[0], centre[1] + cs * u[1] + sn * v[1], centre[2] + cs * u[2] + sn * v[2]]
}

/** Midpoint samples θ = 2π(i + ½)/n of a projected fibre, parametrised by its S³ phase. */
export function sampleFibre(base: BasePoint, n: number): SampledLoop {
  const points: Vec3[] = [], velocities: Vec3[] = []
  for (let i = 0; i < n; i++) {
    const { point, velocity } = projectedFibre(base, TAU * (i + 0.5) / n)
    points.push(point); velocities.push(velocity)
  }
  return { points, velocities }
}

/**
 * A parallel of the torus over colatitude ϑ: z₁ turns once while the phase of z₂ stays at
 * `tubeAngle`. It is a horizontal circle about the Z axis and is NOT a fibre: its Hopf image is the
 * whole circle of latitude. Used as the unlinked contrast.
 */
export function sampleParallel(colatitude: number, tubeAngle: number, n: number): SampledLoop {
  const a = Math.cos(colatitude / 2), b = Math.sin(colatitude / 2)
  const k = 1 / (1 - b * Math.sin(tubeAngle)), rho = a * k, z = b * Math.cos(tubeAngle) * k
  const points: Vec3[] = [], velocities: Vec3[] = []
  for (let i = 0; i < n; i++) {
    const t = TAU * (i + 0.5) / n
    points.push([rho * Math.cos(t), rho * Math.sin(t), z]); velocities.push([-rho * Math.sin(t), rho * Math.cos(t), 0])
  }
  return { points, velocities }
}

/** Gauss linking integral by the product midpoint rule on two sampled loops. */
export function gaussLinking(a: SampledLoop, b: SampledLoop) {
  let sum = 0
  for (let i = 0; i < a.points.length; i++) {
    const [px, py, pz] = a.points[i], [ux, uy, uz] = a.velocities[i]
    for (let j = 0; j < b.points.length; j++) {
      const q = b.points[j], w = b.velocities[j]
      const dx = px - q[0], dy = py - q[1], dz = pz - q[2]
      const d2 = dx * dx + dy * dy + dz * dz
      sum += (dx * (uy * w[2] - uz * w[1]) + dy * (uz * w[0] - ux * w[2]) + dz * (ux * w[1] - uy * w[0])) / (d2 * Math.sqrt(d2))
    }
  }
  return sum * Math.PI / (a.points.length * b.points.length)
}

/** Gauss linking integral of two fibres with n midpoint samples on each. */
export const fibreLinking = (a: BasePoint, b: BasePoint, n: number) => gaussLinking(sampleFibre(a, n), sampleFibre(b, n))

export type DiscCrossing = { point: Vec3; phase: number; sign: 1 | -1; fromCentre: number }

/**
 * Second algorithm for the linking number. Fibre A spans a flat disc, oriented by the right-hand
 * rule. Fibre B meets A's plane (through the origin) at two antipodal points of its great circle,
 * found in closed form. Count those inside the disc, signed by the direction of crossing.
 */
export function discCrossings(a: BasePoint, b: BasePoint): { crossings: DiscCrossing[]; linking: number } {
  const disc = fibreCircle(a), n = disc.normal
  const g = (phase: number) => { const p = fibrePoint(b, phase); return n[0] * p[0] + n[1] * p[1] + n[2] * p[2] }
  // g(θ) = g(0) cos θ + g(π/2) sin θ vanishes at θ₀ and θ₀ + π.
  const root = Math.atan2(-g(0), g(Math.PI / 2))
  const crossings: DiscCrossing[] = []
  for (const phase of [root, root + Math.PI]) {
    const x = fibrePoint(b, phase)
    if (1 - x[3] < 1e-12) continue
    const { point, velocity } = projectedFibre(b, phase)
    const fromCentre = Math.hypot(point[0] - disc.centre[0], point[1] - disc.centre[1], point[2] - disc.centre[2])
    if (fromCentre >= disc.radius) continue
    const through = n[0] * velocity[0] + n[1] * velocity[1] + n[2] * velocity[2]
    crossings.push({ point, phase: ((phase % TAU) + TAU) % TAU, sign: through > 0 ? 1 : -1, fromCentre })
  }
  return { crossings, linking: crossings.reduce((sum, c) => sum + c.sign, 0) }
}

/**
 * Distance in S³ between two fibres, radians. Fibres are Clifford parallels, a constant distance
 * apart, equal to half the angle between their base points (the base is a sphere of radius ½).
 */
export const fibreDistance = (a: BasePoint, b: BasePoint) => baseSeparation(a, b) / 2

/**
 * ∮ A along a closed polygon in S³ for the connection A = Im⟨z, dz⟩, as the sum of the phases of
 * ⟨z_k, z_{k+1}⟩ (the discrete Pancharatnam phase). Converges to the line integral as the polygon refines.
 */
export function connectionIntegral(loop: S3Point[]) {
  let sum = 0
  for (let k = 0; k < loop.length; k++) {
    const [a1, a2, a3, a4] = loop[k], [b1, b2, b3, b4] = loop[(k + 1) % loop.length]
    sum += Math.atan2(a1 * b2 - a2 * b1 + a3 * b4 - a4 * b3, a1 * b1 + a2 * b2 + a3 * b3 + a4 * b4)
  }
  return sum
}

/** ∮ A around the circle of colatitude ϑ in the two gauges: 2π cos²(ϑ/2) (south section) and −2π sin²(ϑ/2) (north section). */
export const sectionHolonomy = (colatitude: number) => ({ south: TAU * Math.cos(colatitude / 2) ** 2, north: -TAU * Math.sin(colatitude / 2) ** 2 })

/** Quadrature ladder shown on the plate: midpoint samples per fibre. */
export const LADDER = [8, 16, 32, 64, 128] as const

export type LabControls = { latitude: number; gap: number }
export type PairState = {
  a: BasePoint; b: BasePoint
  /** Geographic latitudes in degrees. */
  latitudeADeg: number; latitudeBDeg: number; gapDeg: number
  separation: number
  /** Gauss sums for each entry of LADDER. */
  ladder: number[]
  crossings: DiscCrossing[]; linking: number
  torusA: { major: number; minor: number }; torusB: { major: number; minor: number }
}

/** Timeline fraction → geographic latitude of B in degrees: a pole-to-pole sweep, north first. */
export const latitudeOfB = (fraction: number) => 90 - 180 * Math.min(1, Math.max(0, fraction))

let cached: { key: string; state: PairState } | undefined

/**
 * The Lab's state: fibre A over (latitude, longitude 0), fibre B over the meridian `gap` degrees
 * east of A at the latitude set by the timeline. Cached on its inputs because the scene, the
 * readouts and the plate all ask for the same frame.
 */
export function pairState({ latitude, gap }: LabControls, fraction: number): PairState {
  const latitudeBDeg = latitudeOfB(fraction)
  const key = `${latitude}|${gap}|${latitudeBDeg}`
  if (cached?.key === key) return cached.state
  const a: BasePoint = { colatitude: (90 - latitude) * DEG, longitude: 0 }
  const b: BasePoint = { colatitude: (90 - latitudeBDeg) * DEG, longitude: gap * DEG }
  const state: PairState = {
    a, b, latitudeADeg: latitude, latitudeBDeg, gapDeg: gap, separation: baseSeparation(a, b),
    ladder: LADDER.map(n => fibreLinking(a, b, n)), ...discCrossings(a, b),
    torusA: torusRadii(a.colatitude), torusB: torusRadii(b.colatitude),
  }
  cached = { key, state }
  return state
}
