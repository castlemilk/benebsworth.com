/**
 * Stokes' theorem as a statement about surfaces: every surface spanning one loop catches the same
 * curl flux, because the curl of a smooth field has zero divergence.
 *
 * Conventions.
 * - Lengths are in loop radii a (the loop has radius 1). The field is in units of ωa, its curl in
 *   units of ω, and circulation and curl flux are both in ωa², where ω is the curl on the plane
 *   z = 0. The decay rate k is in a⁻¹. Angles are radians unless a name ends in `Deg`.
 * - Field (right-handed Cartesian axes, z is the axis the curl decays along):
 *     F(x, y, z) = ½ e^(−kz) (−y, x, 0)
 *     ∇ × F     = e^(−kz) (kx/2, ky/2, 1)        and        ∇ · (∇ × F) = 0.
 *   k = 0 gives the uniform curl ẑ of a rigid rotation. For k > 0 the vertical part of the curl
 *   dies away with height and the curl lines fan outward to make up for it.
 * - Loop: the unit circle c(φ) = cos φ e₁ + sin φ e₂ in a plane tilted by τ about the y axis,
 *     e₁ = (cos τ, 0, −sin τ),   e₂ = (0, 1, 0),   n = e₁ × e₂ = (sin τ, 0, cos τ).
 *   It is traversed with increasing φ, counter-clockwise seen from the tip of n.
 * - Spanning surfaces: the half-spheroids
 *     r(θ, φ; h) = sin θ (cos φ e₁ + sin φ e₂) + h cos θ n,   θ ∈ [0, π/2], φ ∈ [0, 2π),
 *   which all share the rim θ = π/2 (the loop). h = 0 is the flat disc, h = 1 a hemisphere, h = 2 a
 *   sock two radii deep, and h < 0 hangs the bowl on the other side of the loop.
 * - Orientation: r_θ × r_φ = sin θ [h sin θ (cos φ e₁ + sin φ e₂) + cos θ n], which is +n at the
 *   pole for every h, the right-hand partner of the loop direction.
 * - Closed forms (I₀, I₁ are modified Bessel functions of the first kind, κ = k sin τ):
 *     Γ            = ∮ F · dc = π cos τ I₀(κ)
 *     Q_h(θ)       = π e^(−kh cos θ cos τ) sin θ [sin θ cos τ I₀(κ sin θ) + h cos θ sin τ I₁(κ sin θ)]
 *   Q_h(θ) is the circulation around the latitude ring θ of surface h, which by Stokes' theorem is
 *   the curl flux through the patch inside that ring. Q_h(π/2) = Γ for every h.
 * - Curl lines (integral curves of ∇ × F) through a seed (x₀, y₀, z₀):
 *     (x₀ e^(k(z − z₀)/2), y₀ e^(k(z − z₀)/2), z),   travelling towards +z.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
export const HALF_PI = Math.PI / 2
export const TAU = 2 * Math.PI

/** Gauss-Legendre order in θ and periodic trapezoid order in φ for every reported flux. */
export const THETA_ORDER = 32
export const PHI_ORDER = 64
/** Curl lines per ring on the flat disc; 3 + 7 + 10 = 20 cells of equal flux, 5% of Γ each. */
export const SEED_RINGS = [3, 7, 10] as const
export const SEED_COUNT = SEED_RINGS.reduce((sum, count) => sum + count, 0)
/** Samples of θ across [0, 90°] for the plate curves. */
export const CURVE_STEPS = 60

export type LoopFrame = { e1: Vec3; e2: Vec3; n: Vec3 }

export type LabControls = {
  /** Bulge depth h in loop radii; 0 is the flat disc and negative values hang below the loop. */
  depth: number
  /** Curl decay rate k in inverse loop radii. */
  decay: number
  /** Loop tilt τ in degrees. */
  tilt: number
}

export type Crossing = {
  /** Height of the crossing along the curl line. */
  z: number
  point: Vec3
  /** +1 where the curl line crosses in the sense of the oriented normal, −1 against it. */
  sign: 1 | -1
  surface: 'active' | 'disc'
}

export type FluxSeed = {
  ring: number
  index: number
  /** Polar coordinates of the seed in the plane of the disc. */
  rho: number
  phi: number
  point: Vec3
  /** The seed's equal-flux cell: radial flux fractions [uLow, uHigh] and angular fractions [vLow, vHigh]. */
  uLow: number
  uHigh: number
  vLow: number
  vHigh: number
}

export type CurlLine = {
  /** `thread` lines cross the flat disc once; `return` lines enter and leave the active surface without crossing the disc. */
  kind: 'thread' | 'return'
  seed: Vec3
  crossings: Crossing[]
  /** Net signed crossings of the active surface and of the flat disc. */
  netActive: number
  netDisc: number
  /** Polyline in model coordinates from just before the first crossing to just after the last. */
  path: Vec3[]
}

export type FluxCurves = {
  thetaDeg: number[]
  /** Ring-integrated flux density per radian of θ, in ωa² per radian. */
  densityActive: number[]
  densityDisc: number[]
  /** Running curl flux through the patch inside the ring θ, in ωa². */
  runningActive: number[]
  runningDisc: number[]
}

export type StokesState = {
  depth: number
  decay: number
  tiltDeg: number
  tilt: number
  fraction: number
  frame: LoopFrame
  /** Closed-form circulation π cos τ I₀(k sin τ). */
  circulation: number
  /** The same circulation by a 64-point line sum around the loop. */
  circulationQuadrature: number
  /** Curl flux through the active surface and through the flat disc, by surface quadrature. */
  fluxActive: number
  fluxDisc: number
  /** Net outward curl flux of the closed pair (active surface minus flat disc). */
  closedPairFlux: number
  /** Largest disagreement between the closed form, the line sum and the two surface integrals. */
  maxResidual: number
  /** Curl flux per unit area at the pole of the active surface and at the centre of the disc, in ω. */
  poleDensityActive: number
  poleDensityDisc: number
  /** Ring parameter set by the timeline, θ = fraction × 90°. */
  thetaRing: number
  thetaRingDeg: number
  /** Curl flux through the patch inside the ring on each surface, by surface quadrature. */
  patchActive: number
  patchDisc: number
  /** Circulation around the ring on each surface, by a 64-point line sum. */
  ringCirculationActive: number
  ringCirculationDisc: number
  /** Shares of Γ held by the two patches. */
  patchShareActive: number
  patchShareDisc: number
  curves: FluxCurves
  seeds: FluxSeed[]
  lines: CurlLine[]
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const combine = (a: number, u: Vec3, b: number, v: Vec3, c: number, w: Vec3): Vec3 => [
  a * u[0] + b * v[0] + c * w[0],
  a * u[1] + b * v[1] + c * w[1],
  a * u[2] + b * v[2] + c * w[2],
]

/** Orthonormal right-handed frame (e₁, e₂, n) of a loop plane tilted by `tilt` radians about the y axis. */
export function loopFrame(tilt: number): LoopFrame {
  const c = Math.cos(tilt), s = Math.sin(tilt)
  return { e1: [c, 0, -s], e2: [0, 1, 0], n: [s, 0, c] }
}

/** The field F = ½ e^(−kz) (−y, x, 0). */
export function field([x, y, z]: Vec3, k: number): Vec3 {
  const g = 0.5 * Math.exp(-k * z)
  return [-g * y, g * x, 0]
}

/** Its curl ∇ × F = e^(−kz) (kx/2, ky/2, 1), derived by hand and checked against finite differences in the tests. */
export function curl([x, y, z]: Vec3, k: number): Vec3 {
  const g = Math.exp(-k * z)
  return [0.5 * k * x * g, 0.5 * k * y * g, g]
}

/** Modified Bessel function I₀(x) by its power series Σ (x²/4)^m / (m!)². */
export function besselI0(x: number): number {
  const q = 0.25 * x * x
  let term = 1, sum = 1
  for (let m = 1; m < 200; m++) {
    term *= q / (m * m)
    sum += term
    if (term < 1e-17 * sum) break
  }
  return sum
}

/** Modified Bessel function I₁(x) by its power series (x/2) Σ (x²/4)^m / (m! (m + 1)!). */
export function besselI1(x: number): number {
  const q = 0.25 * x * x
  let term = 1, sum = 1
  for (let m = 1; m < 200; m++) {
    term *= q / (m * (m + 1))
    sum += term
    if (term < 1e-17 * sum) break
  }
  return 0.5 * x * sum
}

const legendreCache = new Map<number, { nodes: number[]; weights: number[] }>()

/** Gauss-Legendre nodes and weights on [−1, 1] by Newton iteration on P_n. */
export function gaussLegendre(order: number): { nodes: number[]; weights: number[] } {
  const cached = legendreCache.get(order)
  if (cached) return cached
  const nodes = new Array<number>(order).fill(0)
  const weights = new Array<number>(order).fill(0)
  for (let i = 0; i < Math.ceil(order / 2); i++) {
    let x = Math.cos(Math.PI * (i + 0.75) / (order + 0.5))
    let derivative = 1
    for (let iteration = 0; iteration < 100; iteration++) {
      let p0 = 1, p1 = x
      for (let n = 2; n <= order; n++) {
        const p2 = ((2 * n - 1) * x * p1 - (n - 1) * p0) / n
        p0 = p1
        p1 = p2
      }
      derivative = order * (x * p1 - p0) / (x * x - 1)
      const step = p1 / derivative
      x -= step
      if (Math.abs(step) < 1e-16) break
    }
    nodes[i] = -x
    nodes[order - 1 - i] = x
    const weight = 2 / ((1 - x * x) * derivative * derivative)
    weights[i] = weight
    weights[order - 1 - i] = weight
  }
  const rule = { nodes, weights }
  legendreCache.set(order, rule)
  return rule
}

/** ∫ₐᵇ f by Gauss-Legendre quadrature of the given order. */
export function integrate(fn: (x: number) => number, a: number, b: number, order = THETA_ORDER): number {
  const { nodes, weights } = gaussLegendre(order)
  const half = 0.5 * (b - a), mid = 0.5 * (a + b)
  let sum = 0
  for (let i = 0; i < order; i++) sum += weights[i] * fn(mid + half * nodes[i])
  return sum * half
}

/** Closed-form circulation around the tilted unit loop, Γ = π cos τ I₀(k sin τ). */
export function circulationExact(k: number, tilt: number): number {
  return Math.PI * Math.cos(tilt) * besselI0(k * Math.sin(tilt))
}

/** Point r(θ, φ; h) on the half-spheroid of depth h spanning the loop. */
export function surfacePoint(depth: number, frame: LoopFrame, theta: number, phi: number): Vec3 {
  const st = Math.sin(theta)
  return combine(st * Math.cos(phi), frame.e1, st * Math.sin(phi), frame.e2, depth * Math.cos(theta), frame.n)
}

/** Tangent ∂r/∂φ along the latitude ring θ. */
export function ringTangent(frame: LoopFrame, theta: number, phi: number): Vec3 {
  const st = Math.sin(theta)
  return combine(-st * Math.sin(phi), frame.e1, st * Math.cos(phi), frame.e2, 0, frame.n)
}

/** Oriented area vector r_θ × r_φ = sin θ [h sin θ (cos φ e₁ + sin φ e₂) + cos θ n]. */
export function surfaceAreaVector(depth: number, frame: LoopFrame, theta: number, phi: number): Vec3 {
  const st = Math.sin(theta), ct = Math.cos(theta)
  return combine(depth * st * st * Math.cos(phi), frame.e1, depth * st * st * Math.sin(phi), frame.e2, st * ct, frame.n)
}

/** Unit normal of the surface in the orientation above (the limit +n at the pole, where the area vector vanishes). */
export function surfaceUnitNormal(depth: number, frame: LoopFrame, theta: number, phi: number): Vec3 {
  const st = Math.sin(theta), ct = Math.cos(theta)
  const radial = depth * st, axial = ct
  const length = Math.hypot(radial, axial)
  if (length < 1e-14) return combine(Math.cos(phi), frame.e1, Math.sin(phi), frame.e2, 0, frame.n)
  return combine(radial * Math.cos(phi) / length, frame.e1, radial * Math.sin(phi) / length, frame.e2, axial / length, frame.n)
}

/** Curl flux per unit of parameter area, (∇ × F) · (r_θ × r_φ). */
export function fluxDensityParam(depth: number, k: number, frame: LoopFrame, theta: number, phi: number): number {
  return dot(curl(surfacePoint(depth, frame, theta, phi), k), surfaceAreaVector(depth, frame, theta, phi))
}

/** Curl flux per unit of true area, (∇ × F) · N̂, in ω. */
export function fluxDensity(depth: number, k: number, frame: LoopFrame, theta: number, phi: number): number {
  return dot(curl(surfacePoint(depth, frame, theta, phi), k), surfaceUnitNormal(depth, frame, theta, phi))
}

/** Closed-form flux density at the pole θ = 0: e^(−kh cos τ) (cos τ + ½ kh sin²τ). */
export function poleFluxDensityExact(depth: number, k: number, tilt: number): number {
  const s = Math.sin(tilt)
  return Math.exp(-k * depth * Math.cos(tilt)) * (Math.cos(tilt) + 0.5 * k * depth * s * s)
}

const phiTables = new Map<number, { cos: Float64Array; sin: Float64Array }>()

function phiTable(order: number) {
  const cached = phiTables.get(order)
  if (cached) return cached
  const table = { cos: new Float64Array(order), sin: new Float64Array(order) }
  for (let j = 0; j < order; j++) {
    table.cos[j] = Math.cos(TAU * j / order)
    table.sin[j] = Math.sin(TAU * j / order)
  }
  phiTables.set(order, table)
  return table
}

/**
 * Ring-integrated flux density q(θ) = ∫₀^2π (∇ × F) · (r_θ × r_φ) dφ by the periodic trapezoid rule.
 * This is `fluxDensityParam` summed around the ring with the point, curl and area vector written out in
 * components, so the plate curves cost one exponential per sample.
 */
export function ringFluxDensity(depth: number, k: number, frame: LoopFrame, theta: number, phiOrder = PHI_ORDER): number {
  const { cos, sin } = phiTable(phiOrder)
  const { e1, e2, n } = frame
  const st = Math.sin(theta), ct = Math.cos(theta)
  const axial = depth * ct, radialArea = depth * st * st, axialArea = st * ct
  let sum = 0
  for (let j = 0; j < phiOrder; j++) {
    const c = cos[j], s = sin[j]
    const ux = c * e1[0] + s * e2[0], uy = c * e1[1] + s * e2[1], uz = c * e1[2] + s * e2[2]
    const px = st * ux + axial * n[0], py = st * uy + axial * n[1], pz = st * uz + axial * n[2]
    const areaX = radialArea * ux + axialArea * n[0], areaY = radialArea * uy + axialArea * n[1], areaZ = radialArea * uz + axialArea * n[2]
    sum += Math.exp(-k * pz) * (0.5 * k * (px * areaX + py * areaY) + areaZ)
  }
  return sum * TAU / phiOrder
}

/**
 * Curl flux through the patch 0 ≤ θ ≤ thetaMax of the surface of depth h, by Gauss-Legendre in θ and the
 * periodic trapezoid rule in φ. thetaMax = π/2 is the whole spanning surface.
 */
export function surfaceFlux(
  depth: number, k: number, tilt: number, thetaMax = HALF_PI, thetaOrder = THETA_ORDER, phiOrder = PHI_ORDER,
): number {
  const frame = loopFrame(tilt)
  return integrate(theta => ringFluxDensity(depth, k, frame, theta, phiOrder), 0, thetaMax, thetaOrder)
}

/** Circulation ∮ F · dr around the latitude ring θ of surface h by an n-point periodic line sum. */
export function ringCirculationQuadrature(depth: number, k: number, tilt: number, theta: number, order = PHI_ORDER): number {
  const frame = loopFrame(tilt)
  let sum = 0
  for (let j = 0; j < order; j++) {
    const phi = TAU * j / order
    sum += dot(field(surfacePoint(depth, frame, theta, phi), k), ringTangent(frame, theta, phi))
  }
  return sum * TAU / order
}

/** Closed-form circulation around the latitude ring θ of surface h (see the header). */
export function ringCirculationExact(depth: number, k: number, tilt: number, theta: number): number {
  const st = Math.sin(theta), ct = Math.cos(theta)
  const kappa = k * Math.sin(tilt)
  return Math.PI * Math.exp(-k * depth * ct * Math.cos(tilt)) * st
    * (st * Math.cos(tilt) * besselI0(kappa * st) + depth * ct * Math.sin(tilt) * besselI1(kappa * st))
}

/**
 * Curl flux through any smooth parametric surface r(u, v) over a rectangle, with the area vector taken from
 * central differences. Used by the tests to check surfaces outside the spheroid family.
 */
export function parametricCurlFlux(
  point: (u: number, v: number) => Vec3, k: number, uRange: [number, number], vRange: [number, number],
  uOrder = 48, vOrder = 96, step = 1e-5,
): number {
  const inner = (u: number) => {
    let sum = 0
    for (let j = 0; j < vOrder; j++) {
      const v = vRange[0] + (vRange[1] - vRange[0]) * j / vOrder
      const pu = point(u + step, v), mu = point(u - step, v)
      const pv = point(u, v + step), mv = point(u, v - step)
      const ru: Vec3 = [(pu[0] - mu[0]) / (2 * step), (pu[1] - mu[1]) / (2 * step), (pu[2] - mu[2]) / (2 * step)]
      const rv: Vec3 = [(pv[0] - mv[0]) / (2 * step), (pv[1] - mv[1]) / (2 * step), (pv[2] - mv[2]) / (2 * step)]
      const area: Vec3 = [ru[1] * rv[2] - ru[2] * rv[1], ru[2] * rv[0] - ru[0] * rv[2], ru[0] * rv[1] - ru[1] * rv[0]]
      sum += dot(curl(point(u, v), k), area)
    }
    return sum * (vRange[1] - vRange[0]) / vOrder
  }
  return integrate(inner, uRange[0], uRange[1], uOrder)
}

/** Triangle mesh of the surface on a regular (θ, φ) grid, wound so every facet normal follows r_θ × r_φ. */
export function surfaceMesh(depth: number, frame: LoopFrame, thetaSteps: number, phiSteps: number): { vertices: Vec3[]; indices: number[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= thetaSteps; i++) {
    for (let j = 0; j <= phiSteps; j++) vertices.push(surfacePoint(depth, frame, HALF_PI * i / thetaSteps, TAU * j / phiSteps))
  }
  const stride = phiSteps + 1
  for (let i = 0; i < thetaSteps; i++) {
    for (let j = 0; j < phiSteps; j++) {
      const a = i * stride + j, b = a + stride, c = a + 1, d = b + 1
      if (i > 0) indices.push(a, b, d, a, d, c)
      else indices.push(a, b, d)
    }
  }
  return { vertices, indices }
}

/** Curl flux through a triangle mesh by the one-point rule: curl at each centroid dotted with the facet area vector. */
export function meshCurlFlux(vertices: Vec3[], indices: number[], k: number): number {
  let sum = 0
  for (let t = 0; t < indices.length; t += 3) {
    const a = vertices[indices[t]], b = vertices[indices[t + 1]], c = vertices[indices[t + 2]]
    const u: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const area: Vec3 = [0.5 * (u[1] * v[2] - u[2] * v[1]), 0.5 * (u[2] * v[0] - u[0] * v[2]), 0.5 * (u[0] * v[1] - u[1] * v[0])]
    const centroid: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
    sum += dot(curl(centroid, k), area)
  }
  return sum
}

/** Share of the flat disc's flux inside radius ρ: U(ρ) = ρ² I₀(κρ) / I₀(κ), with κ = k sin τ. */
export function discRadialFluxFraction(rho: number, k: number, tilt: number): number {
  const kappa = k * Math.sin(tilt)
  return rho * rho * besselI0(kappa * rho) / besselI0(kappa)
}

/** Angular flux density on the disc at radius ρ, up to a constant: e^(κρ cos φ) (1 + ½ κρ cos φ). */
const discAngularDensity = (alpha: number, phi: number) => Math.exp(alpha * Math.cos(phi)) * (1 + 0.5 * alpha * Math.cos(phi))

/** Share of the ring-ρ flux between azimuth 0 and φ on the flat disc, V(φ | ρ). */
export function discAngularFluxFraction(rho: number, phi: number, k: number, tilt: number): number {
  const alpha = k * Math.sin(tilt) * rho
  if (Math.abs(alpha) < 1e-14) return phi / TAU
  const total = TAU * (besselI0(alpha) + 0.5 * alpha * besselI1(alpha))
  return integrate(angle => discAngularDensity(alpha, angle), 0, phi, 16) / total
}

function bisect(fn: (x: number) => number, low: number, high: number, iterations = 60): number {
  let a = low, b = high
  let fa = fn(a)
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (a + b)
    const fm = fn(mid)
    if ((fa <= 0) === (fm <= 0)) { a = mid; fa = fm } else b = mid
  }
  return 0.5 * (a + b)
}

/** Radius on the flat disc inside which a share u of its flux lies: the inverse of U(ρ). */
export function discRadiusAtFluxFraction(u: number, k: number, tilt: number): number {
  return bisect(rho => discRadialFluxFraction(rho, k, tilt) - u, 0, 1)
}

/**
 * Azimuth on the ring ρ of the flat disc below which a share v of that ring's flux lies: the inverse of
 * V(φ | ρ), by Newton's method kept inside a shrinking bracket.
 */
export function discAngleAtFluxFraction(rho: number, v: number, k: number, tilt: number): number {
  if (v <= 0) return 0
  if (v >= 1) return TAU
  const alpha = k * Math.sin(tilt) * rho
  if (Math.abs(alpha) < 1e-14) return TAU * v
  const total = TAU * (besselI0(alpha) + 0.5 * alpha * besselI1(alpha))
  let low = 0, high = TAU, phi = TAU * v
  for (let iteration = 0; iteration < 60; iteration++) {
    const residual = discAngularFluxFraction(rho, phi, k, tilt) - v
    if (residual > 0) high = phi
    else low = phi
    let next = phi - residual * total / discAngularDensity(alpha, phi)
    if (!(next > low && next < high)) next = 0.5 * (low + high)
    if (Math.abs(next - phi) < 1e-14) return next
    phi = next
  }
  return phi
}

/**
 * Seeds of the curl lines on the flat disc. The disc is cut into SEED_COUNT cells that each carry exactly
 * 1/SEED_COUNT of its curl flux: ring j covers the radial flux fractions [uLow, uHigh] with
 * uHigh − uLow = n_j / SEED_COUNT, and at every radius inside it the azimuth is cut into n_j equal shares
 * of that ring's flux. One seed sits at the flux midpoint of each cell.
 */
export function discFluxSeeds(k: number, tilt: number): FluxSeed[] {
  const frame = loopFrame(tilt)
  const seeds: FluxSeed[] = []
  let uLow = 0
  SEED_RINGS.forEach((count, ring) => {
    const uHigh = ring === SEED_RINGS.length - 1 ? 1 : uLow + count / SEED_COUNT
    const rho = discRadiusAtFluxFraction(0.5 * (uLow + uHigh), k, tilt)
    for (let index = 0; index < count; index++) {
      const vLow = index / count, vHigh = (index + 1) / count
      const phi = discAngleAtFluxFraction(rho, 0.5 * (vLow + vHigh), k, tilt)
      const point = combine(rho * Math.cos(phi), frame.e1, rho * Math.sin(phi), frame.e2, 0, frame.n)
      seeds.push({ ring, index, rho, phi, point, uLow, uHigh, vLow, vHigh })
    }
    uLow = uHigh
  })
  return seeds
}

/** Point at height z on the curl line through `seed`. */
export function curlLinePoint(seed: Vec3, k: number, z: number): Vec3 {
  const spread = Math.exp(0.5 * k * (z - seed[2]))
  return [seed[0] * spread, seed[1] * spread, z]
}

/**
 * Every crossing of the curl line through `seed` with the active half-spheroid and with the flat disc,
 * ordered by height. The scan covers the whole height range of the spheroid, so no crossing is skipped
 * unless two lie closer than one scan step (a grazing pair, which cancels in the net count).
 */
export function curlLineCrossings(seed: Vec3, depth: number, k: number, frame: LoopFrame, scanSteps = 200): Crossing[] {
  const sinTilt = -frame.e1[2], cosTilt = frame.n[2]
  const reach = Math.hypot(sinTilt, depth * cosTilt) + 0.05
  const local = (z: number) => {
    const p = curlLinePoint(seed, k, z)
    return { p, a: dot(p, frame.e1), b: dot(p, frame.e2), w: dot(p, frame.n) }
  }
  const discValue = (z: number) => local(z).w
  const spheroid = (a: number, b: number, w: number) => a * a + b * b + (w / depth) * (w / depth) - 1
  const activeValue = (z: number) => {
    const { a, b, w } = local(z)
    return spheroid(a, b, w)
  }
  const crossings: Crossing[] = []
  const flat = Math.abs(depth) < 1e-9
  let zPrev = -reach
  const first = local(zPrev)
  let discPrev = first.w
  let activePrev = flat ? 0 : spheroid(first.a, first.b, first.w)
  for (let i = 1; i <= scanSteps; i++) {
    const z = -reach + 2 * reach * i / scanSteps
    const here = local(z)
    const discNow = here.w
    if ((discPrev <= 0) !== (discNow <= 0)) {
      const root = bisect(discValue, zPrev, z, 50)
      const { p, a, b } = local(root)
      if (a * a + b * b <= 1) {
        const sign = dot(curl(p, k), frame.n) >= 0 ? 1 : -1
        crossings.push({ z: root, point: p, sign, surface: 'disc' })
        if (flat) crossings.push({ z: root, point: p, sign, surface: 'active' })
      }
    }
    discPrev = discNow
    if (!flat) {
      const activeNow = spheroid(here.a, here.b, here.w)
      if ((activePrev <= 0) !== (activeNow <= 0)) {
        const root = bisect(activeValue, zPrev, z, 50)
        const { p, a, b, w } = local(root)
        // Keep the half of the spheroid on the bulge side of the loop plane.
        if (w / depth >= 0) {
          const normal = combine(depth * a, frame.e1, depth * b, frame.e2, w / depth, frame.n)
          crossings.push({ z: root, point: p, sign: dot(curl(p, k), normal) >= 0 ? 1 : -1, surface: 'active' })
        }
      }
      activePrev = activeNow
    }
    zPrev = z
  }
  return crossings.sort((p, q) => p.z - q.z)
}

function linePath(seed: Vec3, k: number, crossings: Crossing[], margin: number, segments: number): Vec3[] {
  const heights = crossings.map(crossing => crossing.z)
  const low = Math.min(seed[2], ...heights), high = Math.max(seed[2], ...heights)
  // Extend by `margin` of arc length at each end: ds = dz √(1 + (kρ/2)²) along a curl line.
  const extend = (z: number) => {
    const p = curlLinePoint(seed, k, z)
    return margin / Math.sqrt(1 + 0.25 * k * k * (p[0] * p[0] + p[1] * p[1]))
  }
  const from = low - extend(low), to = high + extend(high)
  return Array.from({ length: segments + 1 }, (_, i) => curlLinePoint(seed, k, from + (to - from) * i / segments))
}

const netCount = (crossings: Crossing[], surface: Crossing['surface']) =>
  crossings.reduce((sum, crossing) => sum + (crossing.surface === surface ? crossing.sign : 0), 0)

/**
 * The curl lines drawn in the scene: one `thread` line through each equal-flux cell of the disc, and up to
 * twelve `return` lines seeded where the active surface has negative flux density, which pass in and out of
 * it without ever crossing the disc.
 */
export function curlLines(depth: number, k: number, tilt: number, margin = 0.22, segments = 14): CurlLine[] {
  const frame = loopFrame(tilt)
  const lines: CurlLine[] = discFluxSeeds(k, tilt).map(seed => {
    const crossings = curlLineCrossings(seed.point, depth, k, frame)
    return {
      kind: 'thread', seed: seed.point, crossings,
      netActive: netCount(crossings, 'active'), netDisc: netCount(crossings, 'disc'),
      path: linePath(seed.point, k, crossings, margin, segments),
    }
  })
  if (Math.abs(depth) < 1e-9) return lines
  const returns: CurlLine[] = []
  for (const thetaDeg of [80, 66]) {
    for (let j = 0; j < 6; j++) {
      const theta = thetaDeg * DEG
      const phi = TAU * (j + (thetaDeg === 80 ? 0 : 0.5)) / 6
      if (fluxDensityParam(depth, k, frame, theta, phi) >= 0) continue
      const seed = surfacePoint(depth, frame, theta, phi)
      const crossings = curlLineCrossings(seed, depth, k, frame)
      const netDisc = netCount(crossings, 'disc')
      if (netDisc !== 0 || crossings.every(crossing => crossing.surface !== 'active')) continue
      returns.push({
        kind: 'return', seed, crossings, netActive: netCount(crossings, 'active'), netDisc,
        path: linePath(seed, k, crossings, margin, segments),
      })
    }
  }
  return [...lines, ...returns]
}

type Geometry = {
  circulation: number
  circulationQuadrature: number
  fluxActive: number
  fluxDisc: number
  curves: FluxCurves
  seeds: FluxSeed[]
  lines: CurlLine[]
}

const geometryCache = new Map<string, Geometry>()

function fluxCurves(depth: number, k: number, frame: LoopFrame): FluxCurves {
  const thetaDeg: number[] = [], densityActive: number[] = [], densityDisc: number[] = []
  const runningActive: number[] = [0], runningDisc: number[] = [0]
  for (let i = 0; i <= CURVE_STEPS; i++) {
    const theta = HALF_PI * i / CURVE_STEPS
    thetaDeg.push(90 * i / CURVE_STEPS)
    densityActive.push(ringFluxDensity(depth, k, frame, theta))
    densityDisc.push(ringFluxDensity(0, k, frame, theta))
    if (i > 0) {
      const previous = HALF_PI * (i - 1) / CURVE_STEPS
      runningActive.push(runningActive[i - 1] + integrate(angle => ringFluxDensity(depth, k, frame, angle), previous, theta, 4))
      runningDisc.push(runningDisc[i - 1] + integrate(angle => ringFluxDensity(0, k, frame, angle), previous, theta, 4))
    }
  }
  return { thetaDeg, densityActive, densityDisc, runningActive, runningDisc }
}

function geometry(depth: number, k: number, tiltDeg: number): Geometry {
  const key = `${depth}|${k}|${tiltDeg}`
  const cached = geometryCache.get(key)
  if (cached) return cached
  const tilt = tiltDeg * DEG
  const frame = loopFrame(tilt)
  const result: Geometry = {
    circulation: circulationExact(k, tilt),
    circulationQuadrature: ringCirculationQuadrature(0, k, tilt, HALF_PI),
    fluxActive: surfaceFlux(depth, k, tilt),
    fluxDisc: surfaceFlux(0, k, tilt),
    curves: fluxCurves(depth, k, frame),
    seeds: discFluxSeeds(k, tilt),
    lines: curlLines(depth, k, tilt),
  }
  if (geometryCache.size >= 48) geometryCache.clear()
  geometryCache.set(key, result)
  return result
}

/** Everything the scene, the readouts and the plate show for one control setting and timeline fraction. */
export function stokesState({ depth, decay, tilt: tiltDeg }: LabControls, fraction: number): StokesState {
  const tilt = tiltDeg * DEG
  const frame = loopFrame(tilt)
  const shared = geometry(depth, decay, tiltDeg)
  const clamped = Math.min(1, Math.max(0, fraction))
  const thetaRing = clamped * HALF_PI
  const patchActive = surfaceFlux(depth, decay, tilt, thetaRing)
  const patchDisc = surfaceFlux(0, decay, tilt, thetaRing)
  const { circulation, circulationQuadrature, fluxActive, fluxDisc } = shared
  return {
    depth, decay, tiltDeg, tilt, fraction: clamped, frame,
    circulation, circulationQuadrature, fluxActive, fluxDisc,
    closedPairFlux: fluxActive - fluxDisc,
    maxResidual: Math.max(
      Math.abs(circulationQuadrature - circulation), Math.abs(fluxActive - circulation), Math.abs(fluxDisc - circulation),
    ),
    poleDensityActive: fluxDensity(depth, decay, frame, 0, 0),
    poleDensityDisc: fluxDensity(0, decay, frame, 0, 0),
    thetaRing, thetaRingDeg: clamped * 90,
    patchActive, patchDisc,
    ringCirculationActive: ringCirculationQuadrature(depth, decay, tilt, thetaRing),
    ringCirculationDisc: ringCirculationQuadrature(0, decay, tilt, thetaRing),
    patchShareActive: patchActive / circulation,
    patchShareDisc: patchDisc / circulation,
    curves: shared.curves,
    seeds: shared.seeds,
    lines: shared.lines,
  }
}
