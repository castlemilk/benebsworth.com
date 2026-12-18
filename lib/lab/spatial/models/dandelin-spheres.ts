/**
 * Dandelin spheres: a plane cuts a right circular double cone, and the spheres inscribed in the cone
 * that also touch the plane mark the foci and directrices of the section.
 *
 * Conventions.
 * - Model frame: apex at the origin, cone axis along z. The cone is x² + y² = z² tan²α with half-angle
 *   α between the axis and every generator. The nappe z > 0 is called the main nappe.
 * - The generator at azimuth φ is the full line through the apex with unit direction
 *     g(φ) = (sin α cos φ, sin α sin φ, cos α).
 *   A point on it is s·g(φ); s is the signed slant distance from the apex (s < 0 is the other nappe).
 * - Cutting plane: n · r = d with unit normal n = (cos β, 0, sin β) and d > 0 the perpendicular
 *   distance from the apex. β ∈ [0°, 90°] is the angle between the plane and the cone axis
 *   (β = 90° is a plane square to the axis, β = 0° a plane parallel to it).
 * - Lengths share the unit of d. The cone has no length scale of its own, so every length in the
 *   model is proportional to d. Angles are radians unless a name ends in `Deg`.
 * - In-plane frame: origin Q = d·n (the foot of the perpendicular from the apex),
 *     û = (−sin β, 0, cos β)   (down the plane, away from the apex),   v̂ = (0, 1, 0).
 *   û × v̂ = −n, so (û, v̂) is anticlockwise when the plane is viewed from the apex side.
 * - The generator at azimuth φ meets the plane at slant distance
 *     s(φ) = d / (sin α cos β cos φ + cos α sin β).
 *   φ = 0 gives the vertex nearest the apex, s = d / sin(α + β). The denominator at φ = π is
 *   sin(β − α): positive for an ellipse, zero for a parabola, negative for a hyperbola.
 * - A sphere centred on the axis at height c touches the cone when its radius is |c| sin α. It also
 *   touches the plane when |c sin β − d| = |c| sin α, which has the two roots
 *     c₁ = d / (sin β + sin α)   (always in the main nappe, between the apex and the plane)
 *     c₂ = d / (sin β − sin α)   (main nappe beyond the plane if β > α, other nappe if β < α,
 *                                 at infinity if β = α).
 *   Each sphere touches the cone along the circle z = c cos²α at signed slant distance c cos α, and
 *   touches the plane at the focus, whose in-plane coordinate is u = c cos β, v = 0.
 * - The plane of a tangent circle meets the cutting plane in the directrix u = (c cos²α − d sin β) / cos β.
 * - Results checked by the tests against independent constructions:
 *     eccentricity          e = cos β / cos α
 *     semi-latus rectum     ℓ = d tan α            (independent of β)
 *     focal constant        2a = |c₂ − c₁| cos α = d sin 2α / |sin²β − sin²α|
 *     semi-minor axis       b = √(r₁ r₂)
 *     focus to directrix    p = d sin α / cos β = ℓ / e
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
const TAU = 2 * Math.PI

/** Below this the generator is treated as parallel to the cutting plane (P at infinity). */
const PARALLEL_EPS = 1e-12

export type ConicKind = 'circle' | 'ellipse' | 'parabola' | 'hyperbola'

export type DandelinInput = {
  /** Cone half-angle α in degrees, 0 < α < 90. */
  alphaDeg: number
  /** Angle β between the cutting plane and the cone axis in degrees, 0 ≤ β ≤ 90. */
  betaDeg: number
  /** Perpendicular distance d > 0 from the apex to the cutting plane. */
  offset: number
}

export type DandelinSphere = {
  index: 1 | 2
  /** Signed height of the centre on the axis; negative means the other nappe. */
  centreZ: number
  radius: number
  centre: Vec3
  /** Point where the sphere touches the cutting plane. */
  focus: Vec3
  /** In-plane coordinate of the focus along û (its v coordinate is 0). */
  focusU: number
  /** Signed slant distance from the apex to the tangent circle. */
  slant: number
  /** Signed height and radius of the circle along which the sphere touches the cone. */
  circleZ: number
  circleRadius: number
  /** In-plane coordinate of the directrix, or null when the circle's plane is parallel to the cut (β = 90°). */
  directrixU: number | null
}

export type DandelinGeometry = {
  alphaDeg: number
  betaDeg: number
  alpha: number
  beta: number
  offset: number
  sinA: number
  cosA: number
  sinB: number
  cosB: number
  normal: Vec3
  foot: Vec3
  uHat: Vec3
  vHat: Vec3
  kind: ConicKind
  eccentricity: number
  /** Semi-latus rectum ℓ = d tan α. */
  semiLatus: number
  sphere1: DandelinSphere
  /** Null for the parabola, where the second sphere has receded to infinity. */
  sphere2: DandelinSphere | null
  /** Semi-major (ellipse) or semi-transverse (hyperbola) axis; null for the parabola. */
  semiMajor: number | null
  /** Semi-minor (ellipse) or semi-conjugate (hyperbola) axis; null for the parabola. */
  semiMinor: number | null
  /** Half the distance between the foci; null for the parabola. */
  linearEccentricity: number | null
  /** In-plane coordinate of the centre; null for the parabola. */
  centreU: number | null
  /** Slant distance between the two tangent circles, |s₂ − s₁|; null for the parabola. */
  slantGap: number | null
  /** Distance from focus F₁ to its directrix; null when β = 90°. */
  focusDirectrix: number | null
  /** In-plane coordinate of the vertex on the φ = 0 generator. */
  nearVertexU: number
}

export type SectionPoint = {
  phi: number
  /** Signed slant distance from the apex. */
  slant: number
  /** +1 on the main nappe, −1 on the other one. */
  nappe: 1 | -1
  point: Vec3
  u: number
  v: number
  /** Euclidean distances in space from P to each focus. */
  pf1: number
  pf2: number | null
  /** Tangent lengths along the generator from P to each tangent circle. */
  pt1: number
  pt2: number | null
  /** In-plane distances from P to each directrix. */
  pd1: number | null
  pd2: number | null
  tangent1: Vec3
  tangent2: Vec3 | null
}

export type FocalRelation = {
  /** `sum` for a circle or ellipse, `difference` for a hyperbola, `single` for the one-sphere parabola. */
  mode: 'sum' | 'difference' | 'single'
  value: number
}

export type DandelinState = {
  geometry: DandelinGeometry
  fraction: number
  phi: number
  /** Null when the generator through P is parallel to the plane, so P is at infinity. */
  point: SectionPoint | null
  focal: FocalRelation | null
  /** PF₁ / PD₁ at P; null when P or the directrix is at infinity. */
  focusDirectrixRatio: number | null
}

export type SectionArc = { nappe: 1 | -1; points: SectionPoint[] }

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** The closed form quoted in the essay: e = cos β / cos α. */
export const eccentricity = (alphaDeg: number, betaDeg: number) =>
  betaDeg >= 90 ? 0 : Math.cos(betaDeg * DEG) / Math.cos(alphaDeg * DEG)

export function classify(alphaDeg: number, betaDeg: number): ConicKind {
  if (betaDeg >= 90 - 1e-9) return 'circle'
  if (Math.abs(betaDeg - alphaDeg) < 1e-9) return 'parabola'
  return betaDeg > alphaDeg ? 'ellipse' : 'hyperbola'
}

/** Unit direction of the generator at azimuth φ, pointing into the main nappe. */
export const generatorDirection = (geometry: Pick<DandelinGeometry, 'sinA' | 'cosA'>, phi: number): Vec3 =>
  [geometry.sinA * Math.cos(phi), geometry.sinA * Math.sin(phi), geometry.cosA]

/** Point of the cutting plane with in-plane coordinates (u, v). */
export const fromPlane = (geometry: DandelinGeometry, u: number, v: number): Vec3 => [
  geometry.foot[0] + u * geometry.uHat[0],
  v,
  geometry.foot[2] + u * geometry.uHat[2],
]

/** In-plane coordinates of a point of space, after dropping its component along the plane normal. */
export const toPlane = (geometry: DandelinGeometry, point: Vec3): [number, number] => {
  const rel = sub(point, geometry.foot)
  return [dot(rel, geometry.uHat), dot(rel, geometry.vHat)]
}

function makeSphere(index: 1 | 2, centreZ: number, g: Omit<DandelinGeometry, 'sphere1' | 'sphere2'>): DandelinSphere {
  const radius = Math.abs(centreZ) * g.sinA
  const centre: Vec3 = [0, 0, centreZ]
  // Signed distance from the centre to the plane; the focus is the foot of that perpendicular.
  const signedDistance = centreZ * g.sinB - g.offset
  return {
    index,
    centreZ,
    radius,
    centre,
    focus: sub(centre, scale(g.normal, signedDistance)),
    focusU: centreZ * g.cosB,
    slant: centreZ * g.cosA,
    circleZ: centreZ * g.cosA * g.cosA,
    circleRadius: Math.abs(centreZ) * g.cosA * g.sinA,
    directrixU: g.cosB === 0 ? null : (centreZ * g.cosA * g.cosA - g.offset * g.sinB) / g.cosB,
  }
}

export function dandelinGeometry(input: DandelinInput): DandelinGeometry {
  const { alphaDeg, betaDeg, offset } = input
  const alpha = alphaDeg * DEG
  const beta = betaDeg * DEG
  const kind = classify(alphaDeg, betaDeg)
  const sinA = Math.sin(alpha)
  const cosA = Math.cos(alpha)
  // Snap the two exact ends so β = 90° is a true circle and β = 0° a plane parallel to the axis.
  const sinB = kind === 'circle' ? 1 : betaDeg <= 0 ? 0 : kind === 'parabola' ? sinA : Math.sin(beta)
  const cosB = kind === 'circle' ? 0 : betaDeg <= 0 ? 1 : kind === 'parabola' ? cosA : Math.cos(beta)
  const normal: Vec3 = [cosB, 0, sinB]
  const base = {
    alphaDeg, betaDeg, alpha, beta, offset, sinA, cosA, sinB, cosB, normal,
    foot: scale(normal, offset),
    uHat: [-sinB, 0, cosB] as Vec3,
    vHat: [0, 1, 0] as Vec3,
    kind,
    eccentricity: cosB / cosA,
    semiLatus: offset * sinA / cosA,
  }
  const partial = {
    ...base,
    semiMajor: null, semiMinor: null, linearEccentricity: null, centreU: null, slantGap: null,
    focusDirectrix: cosB === 0 ? null : offset * sinA / cosB,
    nearVertexU: 0,
  }
  const sphere1 = makeSphere(1, offset / (sinB + sinA), partial)
  const sphere2 = kind === 'parabola' ? null : makeSphere(2, offset / (sinB - sinA), partial)
  const e = base.eccentricity
  const shape = Math.abs(1 - e * e)
  const semiMajor = sphere2 ? base.semiLatus / shape : null
  const nearSlant = offset / (sinA * cosB + cosA * sinB)
  return {
    ...partial,
    sphere1,
    sphere2,
    semiMajor,
    semiMinor: sphere2 ? base.semiLatus / Math.sqrt(shape) : null,
    linearEccentricity: semiMajor === null ? null : semiMajor * e,
    centreU: sphere2 ? (sphere1.focusU + sphere2.focusU) / 2 : null,
    slantGap: sphere2 ? Math.abs(sphere2.slant - sphere1.slant) : null,
    // u = P · û for a point P = s·g(0) of the plane, because Q · û = 0.
    nearVertexU: nearSlant * (-sinA * sinB + cosA * cosB),
  }
}

/** Denominator of s(φ): the cosine of the angle between the generator and the plane normal. */
export const planeIncidence = (geometry: DandelinGeometry, phi: number) =>
  geometry.sinA * geometry.cosB * Math.cos(phi) + geometry.cosA * geometry.sinB

/** Where the generator at azimuth φ meets the cutting plane; null when the two are parallel. */
export function sectionPoint(geometry: DandelinGeometry, phi: number): SectionPoint | null {
  const incidence = planeIncidence(geometry, phi)
  if (Math.abs(incidence) < PARALLEL_EPS) return null
  const slant = geometry.offset / incidence
  const direction = generatorDirection(geometry, phi)
  const point = scale(direction, slant)
  const [u, v] = toPlane(geometry, point)
  const { sphere1, sphere2 } = geometry
  return {
    phi,
    slant,
    nappe: slant > 0 ? 1 : -1,
    point,
    u,
    v,
    pf1: distance(point, sphere1.focus),
    pf2: sphere2 ? distance(point, sphere2.focus) : null,
    pt1: Math.abs(slant - sphere1.slant),
    pt2: sphere2 ? Math.abs(slant - sphere2.slant) : null,
    pd1: sphere1.directrixU === null ? null : Math.abs(u - sphere1.directrixU),
    pd2: !sphere2 || sphere2.directrixU === null ? null : Math.abs(u - sphere2.directrixU),
    tangent1: scale(direction, sphere1.slant),
    tangent2: sphere2 ? scale(direction, sphere2.slant) : null,
  }
}

/**
 * The section as one arc per nappe, each sampled uniformly in azimuth over the range where the point
 * lies within `slantCap` of the apex. An ellipse or circle inside the cap is one closed arc.
 */
export function sectionArcs(geometry: DandelinGeometry, slantCap: number, samples: number): SectionArc[] {
  const arcs: SectionArc[] = []
  const swing = geometry.sinA * geometry.cosB
  const level = geometry.cosA * geometry.sinB
  const edge = geometry.offset / slantCap
  const sample = (from: number, to: number, nappe: 1 | -1) => {
    const points: SectionPoint[] = []
    for (let i = 0; i <= samples; i++) {
      const point = sectionPoint(geometry, from + (to - from) * (i / samples))
      if (point && point.nappe === nappe) points.push(point)
    }
    if (points.length >= 2) arcs.push({ nappe, points })
  }
  if (swing < 1e-12) {
    // β = 90°: every generator meets the plane at the same slant distance.
    if (level > edge) sample(0, TAU, 1)
    return arcs
  }
  // Main nappe: incidence ≥ d / slantCap, an interval of azimuth centred on φ = 0.
  const mainEdge = (edge - level) / swing
  if (mainEdge <= -1) sample(0, TAU, 1)
  else if (mainEdge < 1) { const half = Math.acos(mainEdge); sample(-half, half, 1) }
  // Other nappe: incidence ≤ −d / slantCap, an interval centred on φ = π.
  const otherEdge = (-edge - level) / swing
  if (otherEdge > -1) {
    const half = Math.acos(Math.min(1, otherEdge))
    sample(half, TAU - half, -1)
  }
  return arcs
}

/**
 * Focal polar form about F₁: r(θ) = ℓ / (1 + e cos θ), with θ = 0 pointing from F₁ to the near
 * vertex (the −û direction). A negative r lands on the far branch of a hyperbola. Returned as
 * in-plane (u, v); null where 1 + e cos θ vanishes.
 */
export function polarSectionPoint(geometry: DandelinGeometry, theta: number): [number, number] | null {
  const denominator = 1 + geometry.eccentricity * Math.cos(theta)
  if (Math.abs(denominator) < PARALLEL_EPS) return null
  const r = geometry.semiLatus / denominator
  return [geometry.sphere1.focusU - r * Math.cos(theta), r * Math.sin(theta)]
}

export function focalRelation(geometry: DandelinGeometry, point: SectionPoint | null): FocalRelation | null {
  if (!point) return null
  if (point.pf2 === null) return { mode: 'single', value: point.pf1 }
  return geometry.kind === 'hyperbola'
    ? { mode: 'difference', value: Math.abs(point.pf1 - point.pf2) }
    : { mode: 'sum', value: point.pf1 + point.pf2 }
}

/** Everything the lesson and the plate show for one set of controls and one timeline fraction. */
export function dandelinState(input: DandelinInput, fraction: number): DandelinState {
  const geometry = dandelinGeometry(input)
  const phi = fraction * TAU
  const point = sectionPoint(geometry, phi)
  return {
    geometry,
    fraction,
    phi,
    point,
    focal: focalRelation(geometry, point),
    focusDirectrixRatio: point && point.pd1 !== null && point.pd1 > 0 ? point.pf1 / point.pd1 : null,
  }
}
