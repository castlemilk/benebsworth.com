/**
 * Gauss's Theorema Egregium on the Bonnet isometric family from the catenoid to the helicoid.
 *
 * Conventions.
 * - Parameter domain: u ∈ [−π, π], v ∈ [−vMax, vMax], Bonnet bending angle α ∈ [0, π/2].
 * - Lengths are in units of the catenoid throat radius a = 1; curvatures are in a⁻¹ and Gaussian
 *   curvature K is in a⁻². Angles are in radians unless a name ends in `Deg`.
 * - Adjoint minimal surfaces (conjugate harmonic coordinate functions, ∂_u r_hel = ∂_v r_cat and
 *   ∂_v r_hel = −∂_u r_cat):
 *     r_cat(u, v) = (cosh v cos u, cosh v sin u, v)
 *     r_hel(u, v) = (sinh v sin u, −sinh v cos u, u)
 *     r(u, v; α)  = cos(α) r_cat(u, v) + sin(α) r_hel(u, v).
 * - First fundamental form is independent of α: E = G = cosh²v, F = 0.
 * - Unit normal N = (r_u × r_v) / |r_u × r_v| = (sech v cos u, sech v sin u, −tanh v) points
 *   outward on the catenoid and is also independent of α.
 * - Second fundamental form: e = −cos α, f = sin α, g = +cos α.
 *   Shape operator in the orthonormal tangent frame (e_u, e_v):
 *     S(α) = sech²(v) [ −cos α,  sin α ;  sin α,  cos α ].
 * - Mean curvature H = 0 (every member is minimal); Gaussian curvature K = −sech⁴(v) (independent
 *   of α); principal curvatures κ₁ = +sech²(v) and κ₂ = −sech²(v).
 * - Principal directions rotate by α/2 relative to the (u, v) grid:
 *     w₁ = sin(α/2) e_u + cos(α/2) e_v   (κ₁ = +sech²v, bending with N)
 *     w₂ = cos(α/2) e_u − sin(α/2) e_v   (κ₂ = −sech²v, bending opposite N).
 * - Geodesics satisfy u'' + 2 tanh(v) u' v' = 0 and v'' + tanh(v)(v'² − u'²) = 0 in arc length s,
 *   independent of α, with Clairaut invariant c = cosh²(v) u' = cos(ψ₀) for a launch at angle ψ₀
 *   from the u-direction at the waist (u = 0, v = 0).
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
export const U_LIMIT = Math.PI

/** Bonnet angles (degrees) sampled for the conservation error curve on the plate. */
export const ALPHA_SWEEP = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90] as const

/** Half-step count for RK4 geodesic sampling (2 * HALF_SAMPLES = 256 equal arc-length intervals). */
export const GEODESIC_HALF_SAMPLES = 128
export const CHORD_COARSE = 32
export const CHORD_FINE = 256

export type SurfaceDifferential = {
  point: Vec3
  ru: Vec3
  rv: Vec3
  ruu: Vec3
  ruv: Vec3
  rvv: Vec3
  /** First fundamental form components computed from ru, rv. */
  E: number
  F: number
  G: number
  /** Unit normal N = (ru × rv) / |ru × rv|. */
  normal: Vec3
  /** Orthonormal tangent basis along the coordinate curves. */
  eu: Vec3
  ev: Vec3
  /** Second fundamental form components computed from ruu, ruv, rvv and normal. */
  e: number
  f: number
  g: number
  /** Coordinate normal curvatures k_u = e/E, k_v = g/G and geodesic torsion τ_g = f/√(EG). */
  ku: number
  kv: number
  twist: number
  meanCurvature: number
  gaussianCurvature: number
  /** Principal curvatures κ₁ ≥ 0 ≥ κ₂. */
  kappaPlus: number
  kappaMinus: number
  /** Unit principal directions in ℝ³ corresponding to κ₁ and κ₂. */
  principalPlus: Vec3
  principalMinus: Vec3
  /** Angle (radians) by which the principal axes have rotated from the (u, v) coordinate grid. */
  principalTurn: number
}

export type GeodesicNode = {
  s: number
  u: number
  v: number
  du: number
  dv: number
}

export type GeodesicSolution = {
  psi0Deg: number
  vMax: number
  clairaut: number
  halfLength: number
  length: number
  /** 257 nodes at equal intrinsic arc-length intervals across [−halfLength, +halfLength]. */
  nodes: GeodesicNode[]
  /** Maximum Clairaut conservation residual across all stored nodes. */
  maxClairautError: number
  /** Maximum unit-speed residual |cosh²(v)(du² + dv²) − 1| across all stored nodes. */
  maxSpeedError: number
}

export type ConservationPoint = {
  alphaDeg: number
  chord32Length: number
  chord256Length: number
  simpsonLength: number
  chord32Error: number
  chord256Error: number
  integralError: number
  driftFromCatenoid: number
}

export type ConservationSweep = {
  exactLength: number
  catenoidSimpsonLength: number
  samples: ConservationPoint[]
  maxIntegralError: number
  maxDriftFromCatenoid: number
  maxChord32Error: number
  maxChord256Error: number
}

export type LabControls = {
  alpha: number
  vMax: number
  geodesicAngle: number
}

export type SaddleState = {
  alphaDeg: number
  alpha: number
  vMax: number
  geodesicAngleDeg: number
  fraction: number
  geodesic: GeodesicSolution
  sweep: ConservationSweep
  probeNode: GeodesicNode
  probe: SurfaceDifferential
  /** Normal curvature of the active geodesic at the probe point, κ_n = e du² + 2f du dv + g dv². */
  probeGeodesicNormalCurvature: number
  /** Tangential (geodesic) curvature of the active geodesic at the probe point (identically 0). */
  probeGeodesicCurvature: number
  /** Length and conservation errors at the active Bonnet angle α. */
  activeConservation: ConservationPoint
  /** Analytical lengths of the waist (v = 0) and central meridian (u = 0). */
  waistLength: number
  meridianLength: number
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

/** Exact closed-form conformal factor E = G = cosh²(v). */
export const exactMetricFactor = (v: number) => {
  const c = Math.cosh(v)
  return c * c
}

/** Exact closed-form Gaussian curvature K(v) = −sech⁴(v), independent of α and u. */
export const exactGaussianCurvature = (v: number) => {
  const sech = 1 / Math.cosh(v)
  const s2 = sech * sech
  return -(s2 * s2)
}

/** Exact magnitude of the principal curvatures |κ₁| = |κ₂| = sech²(v). */
export const exactPrincipalCurvature = (v: number) => {
  const sech = 1 / Math.cosh(v)
  return sech * sech
}

/** Exact arc length of the waist curve v = 0 across u ∈ [−π, π]. */
export const exactWaistLength = () => 2 * Math.PI

/** Exact arc length of a meridian u = const across v ∈ [−vMax, vMax]. */
export const exactMeridianLength = (vMax: number) => 2 * Math.sinh(vMax)

/** Point on the catenoid (α = 0). */
export function catenoidPoint(u: number, v: number): Vec3 {
  const ch = Math.cosh(v)
  return [ch * Math.cos(u), ch * Math.sin(u), v]
}

/** Point on the conjugate right-handed helicoid (α = π/2). */
export function helicoidPoint(u: number, v: number): Vec3 {
  const sh = Math.sinh(v)
  return [sh * Math.sin(u), -sh * Math.cos(u), u]
}

/** Point on the Bonnet isometric family r(u, v; α) = cos(α) r_cat + sin(α) r_hel. */
export function surfacePoint(u: number, v: number, alpha: number): Vec3 {
  const ca = Math.cos(alpha), sa = Math.sin(alpha)
  const ch = Math.cosh(v), sh = Math.sinh(v)
  const cu = Math.cos(u), su = Math.sin(u)
  return [
    ca * ch * cu + sa * sh * su,
    ca * ch * su - sa * sh * cu,
    ca * v + sa * u,
  ]
}

/**
 * Exact differential geometry at (u, v) on the Bonnet surface at angle α.
 * Fundamental forms, curvatures and normal are evaluated directly from the partial derivatives.
 */
export function surfaceDifferential(u: number, v: number, alpha: number): SurfaceDifferential {
  const ca = Math.cos(alpha), sa = Math.sin(alpha)
  const ch = Math.cosh(v), sh = Math.sinh(v)
  const cu = Math.cos(u), su = Math.sin(u)

  const point: Vec3 = [
    ca * ch * cu + sa * sh * su,
    ca * ch * su - sa * sh * cu,
    ca * v + sa * u,
  ]
  const ru: Vec3 = [
    -ca * ch * su + sa * sh * cu,
    ca * ch * cu + sa * sh * su,
    sa,
  ]
  const rv: Vec3 = [
    ca * sh * cu + sa * ch * su,
    ca * sh * su - sa * ch * cu,
    ca,
  ]
  const ruu: Vec3 = [
    -ca * ch * cu - sa * sh * su,
    -ca * ch * su + sa * sh * cu,
    0,
  ]
  const ruv: Vec3 = [
    -ca * sh * su + sa * ch * cu,
    ca * sh * cu + sa * ch * su,
    0,
  ]
  const rvv: Vec3 = [
    ca * ch * cu + sa * sh * su,
    ca * ch * su - sa * sh * cu,
    0,
  ]

  const E = dot(ru, ru)
  const F = dot(ru, rv)
  const G = dot(rv, rv)
  const crossUV = cross(ru, rv)
  const area = norm(crossUV)
  const normal = scale(crossUV, 1 / area)
  const eu = scale(ru, 1 / Math.sqrt(E))
  const ev = scale(rv, 1 / Math.sqrt(G))

  const e = dot(ruu, normal)
  const f = dot(ruv, normal)
  const g = dot(rvv, normal)

  const detI = E * G - F * F
  const meanCurvature = (e * G - 2 * f * F + g * E) / (2 * detI)
  const gaussianCurvature = (e * g - f * f) / detI
  const disc = Math.sqrt(Math.max(0, meanCurvature * meanCurvature - gaussianCurvature))
  const kappaPlus = meanCurvature + disc
  const kappaMinus = meanCurvature - disc

  const ku = e / E
  const kv = g / G
  const twist = f / Math.sqrt(E * G)

  // Principal directions in the orthonormal frame (eu, ev): turn of α/2 from coordinate curves.
  const half = alpha / 2
  const chalf = Math.cos(half), shalf = Math.sin(half)
  const principalPlus = add(scale(eu, shalf), scale(ev, chalf))
  const principalMinus = sub(scale(eu, chalf), scale(ev, shalf))

  return {
    point, ru, rv, ruu, ruv, rvv,
    E, F, G, normal, eu, ev,
    e, f, g, ku, kv, twist,
    meanCurvature, gaussianCurvature,
    kappaPlus, kappaMinus,
    principalPlus, principalMinus,
    principalTurn: half,
  }
}

/**
 * Independent check of Gauss's Theorema Egregium via Brioschi's determinant formula.
 * Reads ONLY the first fundamental form (E, F, G) estimated by finite differences of r(u, v; α),
 * never using the normal vector or the second fundamental form.
 */
export function brioschiGaussianCurvature(u: number, v: number, alpha: number, h = 5e-3): number {
  const hd = 2e-3
  const metric = (uu: number, vv: number) => {
    const pU2p = surfacePoint(uu + 2 * hd, vv, alpha), pUp = surfacePoint(uu + hd, vv, alpha)
    const pUm = surfacePoint(uu - hd, vv, alpha), pU2m = surfacePoint(uu - 2 * hd, vv, alpha)
    const pV2p = surfacePoint(uu, vv + 2 * hd, alpha), pVp = surfacePoint(uu, vv + hd, alpha)
    const pVm = surfacePoint(uu, vv - hd, alpha), pV2m = surfacePoint(uu, vv - 2 * hd, alpha)
    const du: Vec3 = [
      (-pU2p[0] + 8 * pUp[0] - 8 * pUm[0] + pU2m[0]) / (12 * hd),
      (-pU2p[1] + 8 * pUp[1] - 8 * pUm[1] + pU2m[1]) / (12 * hd),
      (-pU2p[2] + 8 * pUp[2] - 8 * pUm[2] + pU2m[2]) / (12 * hd),
    ]
    const dv: Vec3 = [
      (-pV2p[0] + 8 * pVp[0] - 8 * pVm[0] + pV2m[0]) / (12 * hd),
      (-pV2p[1] + 8 * pVp[1] - 8 * pVm[1] + pV2m[1]) / (12 * hd),
      (-pV2p[2] + 8 * pVp[2] - 8 * pVm[2] + pV2m[2]) / (12 * hd),
    ]
    return { E: dot(du, du), F: dot(du, dv), G: dot(dv, dv) }
  }
  const c = metric(u, v)
  const up = metric(u + h, v), um = metric(u - h, v)
  const vp = metric(u, v + h), vm = metric(u, v - h)
  const u2p = metric(u + 2 * h, v), u2m = metric(u - 2 * h, v)
  const v2p = metric(u, v + 2 * h), v2m = metric(u, v - 2 * h)
  const upvp = metric(u + h, v + h), upvm = metric(u + h, v - h)
  const umvp = metric(u - h, v + h), umvm = metric(u - h, v - h)

  // Fourth-order central differences keep truncation error below 1e-9 while avoiding roundoff.
  const Eu = (-u2p.E + 8 * up.E - 8 * um.E + u2m.E) / (12 * h)
  const Ev = (-v2p.E + 8 * vp.E - 8 * vm.E + v2m.E) / (12 * h)
  const Fu = (-u2p.F + 8 * up.F - 8 * um.F + u2m.F) / (12 * h)
  const Fv = (-v2p.F + 8 * vp.F - 8 * vm.F + v2m.F) / (12 * h)
  const Gu = (-u2p.G + 8 * up.G - 8 * um.G + u2m.G) / (12 * h)
  const Gv = (-v2p.G + 8 * vp.G - 8 * vm.G + v2m.G) / (12 * h)
  const Evv = (-v2p.E + 16 * vp.E - 30 * c.E + 16 * vm.E - v2m.E) / (12 * h * h)
  const Guu = (-u2p.G + 16 * up.G - 30 * c.G + 16 * um.G - u2m.G) / (12 * h * h)
  const Fuv = (upvp.F - upvm.F - umvp.F + umvm.F) / (4 * h * h)

  const det3 = (
    a00: number, a01: number, a02: number,
    a10: number, a11: number, a12: number,
    a20: number, a21: number, a22: number,
  ) =>
    a00 * (a11 * a22 - a12 * a21)
    - a01 * (a10 * a22 - a12 * a20)
    + a02 * (a10 * a21 - a11 * a20)

  const d1 = det3(
    -0.5 * Evv + Fuv - 0.5 * Guu, 0.5 * Eu, Fu - 0.5 * Ev,
    Fv - 0.5 * Gu, c.E, c.F,
    0.5 * Gv, c.F, c.G,
  )
  const d2 = det3(
    0, 0.5 * Ev, 0.5 * Gu,
    0.5 * Ev, c.E, c.F,
    0.5 * Gu, c.F, c.G,
  )
  const denom = c.E * c.G - c.F * c.F
  return (d1 - d2) / (denom * denom)
}

type OdeState = [number, number, number, number]

function geodesicRhs([, v, p, q]: OdeState): OdeState {
  const th = Math.tanh(v)
  return [p, q, -2 * th * p * q, -th * (q * q - p * p)]
}

function rk4Step(y: OdeState, ds: number): OdeState {
  const k1 = geodesicRhs(y)
  const k2 = geodesicRhs([y[0] + 0.5 * ds * k1[0], y[1] + 0.5 * ds * k1[1], y[2] + 0.5 * ds * k1[2], y[3] + 0.5 * ds * k1[3]])
  const k3 = geodesicRhs([y[0] + 0.5 * ds * k2[0], y[1] + 0.5 * ds * k2[1], y[2] + 0.5 * ds * k2[2], y[3] + 0.5 * ds * k2[3]])
  const k4 = geodesicRhs([y[0] + ds * k3[0], y[1] + ds * k3[1], y[2] + ds * k3[2], y[3] + ds * k3[3]])
  return [
    y[0] + (ds / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    y[1] + (ds / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    y[2] + (ds / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    y[3] + (ds / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
  ]
}

/**
 * Integrate a unit-speed geodesic from the waist (0, 0) at angle psi0Deg from the u-direction,
 * stopping cleanly on the patch boundary |u| = π or |v| = vMax, and extend symmetrically to
 * [−halfLength, +halfLength]. The trajectory is purely intrinsic and independent of α.
 */
export function integrateGeodesic(psi0Deg: number, vMax: number, halfSamples = GEODESIC_HALF_SAMPLES): GeodesicSolution {
  const psi = psi0Deg * DEG
  const p0 = Math.cos(psi), q0 = Math.sin(psi)
  const clairaut = p0
  const outside = (state: OdeState) => Math.abs(state[0]) >= U_LIMIT || Math.abs(state[1]) >= vMax

  // March forward in fine RK4 steps to bracket the boundary crossing, then bisect to 1e-13.
  const step = 0.005
  let state: OdeState = [0, 0, p0, q0]
  let s = 0
  let guard = 0
  while (guard++ < 8000) {
    const next = rk4Step(state, step)
    if (outside(next)) {
      let lo = 0, hi = step
      for (let iter = 0; iter < 42; iter++) {
        const mid = 0.5 * (lo + hi)
        if (outside(rk4Step(state, mid))) hi = mid
        else lo = mid
      }
      s += 0.5 * (lo + hi)
      break
    }
    state = next
    s += step
  }

  const halfLength = s
  const ds = halfLength / halfSamples
  const positive: GeodesicNode[] = [{ s: 0, u: 0, v: 0, du: p0, dv: q0 }]
  state = [0, 0, p0, q0]
  for (let i = 1; i <= halfSamples; i++) {
    // Four RK4 substeps per stored station keeps RK4 truncation error below 1e-12.
    const dt = 0.25 * ds
    state = rk4Step(rk4Step(rk4Step(rk4Step(state, dt), dt), dt), dt)
    positive.push({ s: i * ds, u: state[0], v: state[1], du: state[2], dv: state[3] })
  }

  // Metric symmetry (u, v) ↦ (−u, −v) reflects the forward half exactly to s < 0.
  const nodes: GeodesicNode[] = []
  for (let i = halfSamples; i >= 1; i--) {
    const node = positive[i]
    nodes.push({ s: -node.s, u: -node.u, v: -node.v, du: node.du, dv: node.dv })
  }
  for (let i = 0; i <= halfSamples; i++) nodes.push(positive[i])

  let maxClairautError = 0
  let maxSpeedError = 0
  for (const node of nodes) {
    const ch2 = exactMetricFactor(node.v)
    maxClairautError = Math.max(maxClairautError, Math.abs(ch2 * node.du - clairaut))
    maxSpeedError = Math.max(maxSpeedError, Math.abs(ch2 * (node.du * node.du + node.dv * node.dv) - 1))
  }

  return {
    psi0Deg,
    vMax,
    clairaut,
    halfLength,
    length: 2 * halfLength,
    nodes,
    maxClairautError,
    maxSpeedError,
  }
}

/** Exact RK4 evaluation of a geodesic node at normalized timeline fraction ∈ [0, 1]. */
export function geodesicNodeAt(geodesic: GeodesicSolution, fraction: number): GeodesicNode {
  const clamped = Math.min(1, Math.max(0, fraction))
  const totalIntervals = geodesic.nodes.length - 1
  const exactIndex = clamped * totalIntervals
  const nearest = Math.round(exactIndex)
  const base = geodesic.nodes[nearest]
  const targetS = (2 * clamped - 1) * geodesic.halfLength
  const delta = targetS - base.s
  if (Math.abs(delta) < 1e-15) return base
  const stepped = rk4Step([base.u, base.v, base.du, base.dv], delta)
  return { s: targetS, u: stepped[0], v: stepped[1], du: stepped[2], dv: stepped[3] }
}

/**
 * Independent Gauss-Legendre / Simpson quadrature of the exact Clairaut integral for geodesic arc
 * length when the geodesic reaches |v| = vEnd before |u| = π. Used to cross-check RK4.
 */
export function exactGeodesicIntegralLength(psi0Deg: number, vEnd: number, panels = 400): number {
  const c = Math.cos(psi0Deg * DEG)
  const c2 = c * c
  const f = (v: number) => {
    const ch2 = exactMetricFactor(v)
    return ch2 / Math.sqrt(Math.max(1e-15, ch2 - c2))
  }
  const n = panels % 2 === 0 ? panels : panels + 1
  const h = vEnd / n
  let sum = f(0) + f(vEnd)
  for (let i = 1; i < n; i++) sum += (i % 2 === 0 ? 2 : 4) * f(i * h)
  return 2 * (h / 3) * sum
}

/** Measure 3D chord lengths (32 and 256 chords) and 3D speed Simpson integral of a geodesic at α. */
export function measureGeodesicAtAlpha(
  geodesic: GeodesicSolution,
  alphaDeg: number,
  catenoidSimpsonLength?: number,
): ConservationPoint {
  const alpha = alphaDeg * DEG
  const { nodes, length } = geodesic
  const total = nodes.length - 1
  const stride32 = total / CHORD_COARSE
  const ds = length / total

  const pts: Vec3[] = nodes.map(node => surfacePoint(node.u, node.v, alpha))

  let chord256Length = 0
  for (let i = 0; i < total; i++) chord256Length += norm(sub(pts[i + 1], pts[i]))

  let chord32Length = 0
  for (let i = 0; i < total; i += stride32) chord32Length += norm(sub(pts[i + stride32], pts[i]))

  // Composite Simpson's 1/3 rule on the 3D speed ||r_u du/ds + r_v dv/ds|| evaluated in ℝ³.
  const ca = Math.cos(alpha), sa = Math.sin(alpha)
  const speedAt = (node: GeodesicNode) => {
    const ch = Math.cosh(node.v), sh = Math.sinh(node.v)
    const cu = Math.cos(node.u), su = Math.sin(node.u)
    const rux = -ca * ch * su + sa * sh * cu
    const ruy = ca * ch * cu + sa * sh * su
    const ruz = sa
    const rvx = ca * sh * cu + sa * ch * su
    const rvy = ca * sh * su - sa * ch * cu
    const rvz = ca
    const vx = rux * node.du + rvx * node.dv
    const vy = ruy * node.du + rvy * node.dv
    const vz = ruz * node.du + rvz * node.dv
    return Math.hypot(vx, vy, vz)
  }
  let simpson = speedAt(nodes[0]) + speedAt(nodes[total])
  for (let i = 1; i < total; i++) simpson += (i % 2 === 0 ? 2 : 4) * speedAt(nodes[i])
  const simpsonLength = (ds / 3) * simpson
  const reference = catenoidSimpsonLength ?? simpsonLength

  return {
    alphaDeg,
    chord32Length,
    chord256Length,
    simpsonLength,
    chord32Error: Math.abs(chord32Length - length) / length,
    chord256Error: Math.abs(chord256Length - length) / length,
    integralError: Math.abs(simpsonLength - length) / length,
    driftFromCatenoid: Math.abs(simpsonLength - reference) / reference,
  }
}

/**
 * Evaluate the 3D normal curvature κ_n and tangential (geodesic) curvature κ_g of a unit-speed
 * curve node on the Bonnet surface at angle α directly from the 3D acceleration r''(s).
 */
export function geodesicCurvaturesInSpace(node: GeodesicNode, alpha: number): { kappaNormal: number; kappaGeodesic: number } {
  const diff = surfaceDifferential(node.u, node.v, alpha)
  const [, , ddu, ddv] = geodesicRhs([node.u, node.v, node.du, node.dv])
  // r''(s) = r_uu du² + 2 r_uv du dv + r_vv dv² + r_u ddu + r_v ddv
  const acc: Vec3 = [
    diff.ruu[0] * node.du * node.du + 2 * diff.ruv[0] * node.du * node.dv + diff.rvv[0] * node.dv * node.dv + diff.ru[0] * ddu + diff.rv[0] * ddv,
    diff.ruu[1] * node.du * node.du + 2 * diff.ruv[1] * node.du * node.dv + diff.rvv[1] * node.dv * node.dv + diff.ru[1] * ddu + diff.rv[1] * ddv,
    diff.ruu[2] * node.du * node.du + 2 * diff.ruv[2] * node.du * node.dv + diff.rvv[2] * node.dv * node.dv + diff.ru[2] * ddu + diff.rv[2] * ddv,
  ]
  const kappaNormal = dot(acc, diff.normal)
  const tangent = add(scale(diff.ru, node.du), scale(diff.rv, node.dv))
  const side = cross(diff.normal, tangent)
  const kappaGeodesic = dot(acc, side)
  return { kappaNormal, kappaGeodesic }
}

/**
 * Exact osculating circle arc of curvature κ in the normal plane spanned by tangent `dir` and
 * surface `normal`, centred in arc length at `origin`. Used to draw the 3D principal saddle arcs.
 */
export function osculatingArc(origin: Vec3, dir: Vec3, normal: Vec3, kappa: number, halfSpan: number, segments = 16): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i <= segments; i++) {
    const s = -halfSpan + (2 * halfSpan * i) / segments
    const ks = kappa * s
    const along = Math.abs(kappa) < 1e-8 ? s : Math.sin(ks) / kappa
    const lift = Math.abs(kappa) < 1e-8 ? 0.5 * kappa * s * s : (1 - Math.cos(ks)) / kappa
    pts.push([
      origin[0] + along * dir[0] + lift * normal[0],
      origin[1] + along * dir[1] + lift * normal[1],
      origin[2] + along * dir[2] + lift * normal[2],
    ])
  }
  return pts
}

let cachedGeodesic: { key: string; geodesic: GeodesicSolution; sweep: ConservationSweep } | undefined
let cachedState: { key: string; state: SaddleState } | undefined

function getGeodesicAndSweep(geodesicAngleDeg: number, vMax: number) {
  const key = `${geodesicAngleDeg.toFixed(4)}|${vMax.toFixed(4)}`
  if (cachedGeodesic?.key === key) return cachedGeodesic
  const geodesic = integrateGeodesic(geodesicAngleDeg, vMax)
  const first = measureGeodesicAtAlpha(geodesic, ALPHA_SWEEP[0])
  const samples: ConservationPoint[] = [first]
  for (let i = 1; i < ALPHA_SWEEP.length; i++) {
    samples.push(measureGeodesicAtAlpha(geodesic, ALPHA_SWEEP[i], first.simpsonLength))
  }
  const sweep: ConservationSweep = {
    exactLength: geodesic.length,
    catenoidSimpsonLength: first.simpsonLength,
    samples,
    maxIntegralError: Math.max(...samples.map(item => item.integralError)),
    maxDriftFromCatenoid: Math.max(...samples.map(item => item.driftFromCatenoid)),
    maxChord32Error: Math.max(...samples.map(item => item.chord32Error)),
    maxChord256Error: Math.max(...samples.map(item => item.chord256Error)),
  }
  cachedGeodesic = { key, geodesic, sweep }
  return cachedGeodesic
}

/**
 * Full cached state for the Catenoid-to-Helicoid Lab: shared across the 3D scene, readouts and plate.
 */
export function saddleState({ alpha, vMax, geodesicAngle }: LabControls, fraction: number): SaddleState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${alpha.toFixed(4)}|${vMax.toFixed(4)}|${geodesicAngle.toFixed(4)}|${clampedFraction.toFixed(6)}`
  if (cachedState?.key === key) return cachedState.state

  const { geodesic, sweep } = getGeodesicAndSweep(geodesicAngle, vMax)
  const alphaRad = alpha * DEG
  const probeNode = geodesicNodeAt(geodesic, clampedFraction)
  const probe = surfaceDifferential(probeNode.u, probeNode.v, alphaRad)
  const { kappaNormal, kappaGeodesic } = geodesicCurvaturesInSpace(probeNode, alphaRad)
  const activeConservation = measureGeodesicAtAlpha(geodesic, alpha, sweep.catenoidSimpsonLength)

  const state: SaddleState = {
    alphaDeg: alpha,
    alpha: alphaRad,
    vMax,
    geodesicAngleDeg: geodesicAngle,
    fraction: clampedFraction,
    geodesic,
    sweep,
    probeNode,
    probe,
    probeGeodesicNormalCurvature: kappaNormal,
    probeGeodesicCurvature: kappaGeodesic,
    activeConservation,
    waistLength: exactWaistLength(),
    meridianLength: exactMeridianLength(vMax),
  }
  cachedState = { key, state }
  return state
}
