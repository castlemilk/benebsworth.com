/**
 * Dirac's belt trick as an explicit homotopy of loops in the rotation group SO(3).
 *
 * Conventions.
 * - Rotations are active and right-handed: R_n(θ) turns a vector anticlockwise by θ radians about
 *   the unit axis n, seen from the tip of n. Matrices act on column vectors and are stored by rows.
 * - Belt coordinates are the clamp frame: x̂ across the belt (its width), ŷ normal to its face,
 *   ẑ along its length. The belt has unit length; t in [0, 1] is the station from clamp to buckle.
 * - A belt is the path t ↦ γ(t) in SO(3) of its material frames. The columns of γ(t) are the
 *   width, face normal and tangent of the belt at station t, written in the clamp frame. Both ends
 *   held means γ(0) = γ(1) = identity, so the belt is a loop based at the identity.
 * - s in [0, 1] is the homotopy parameter (the Lab's timeline). `turns` is the whole number N of
 *   full twists at s = 0. The bare family is R_z(Nπt) · R_n(s)(Nπt), n(s) = (sin πs, 0, cos πs).
 *   The drawn belt conjugates it by R_y(3πs/2): see `gaugeAngle`.
 * - Quaternions are [w, x, y, z] = cos(θ/2) + sin(θ/2)(n · (i, j, k)) with the Hamilton product,
 *   so R(pq) = R(p)R(q), and q and −q are the same rotation. The lift of a belt is the continuous
 *   quaternion path that starts at +1.
 * - Angles are radians unless a name ends in `Deg`. Twist is counted in turns, positive when the
 *   width vector turns anticlockwise about the tangent.
 */
import type { Vec3 } from '../types'

export type Quat = [number, number, number, number]
export type Mat3 = [Vec3, Vec3, Vec3]

const PI = Math.PI
const Z_AXIS: Vec3 = [0, 0, 1]

/** Neutron gyromagnetic ratio |γ_n| in rad s⁻¹ T⁻¹ (CODATA 2022). Larmor precession angle α = γ_n ∫B dt. */
export const NEUTRON_GYROMAGNETIC_RATIO = 1.83247174e8
/** Speed of a thermal neutron at the reference energy 25.3 meV, m s⁻¹. */
export const THERMAL_NEUTRON_SPEED = 2200

/**
 * Period of the neutron interference pattern in the precession angle, degrees, as published by
 * Rauch, Wilfing, Bauspiess and Bonse, Z. Phys. B 29, 281 (1978). A spinor predicts 720°.
 */
export const SPINOR_PERIOD_MEASURED = { valueDeg: 716.8, sigmaDeg: 3.8 } as const

/** Rotation axis of the second factor: tilts from +ẑ (s = 0) through +x̂ (s = ½) to −ẑ (s = 1). */
export const tiltedAxis = (s: number): Vec3 => [Math.sin(PI * s), 0, Math.cos(PI * s)]

/** Bisector of ẑ and n(s). Every rotation vector of the family lies in the plane of m(s) and ŷ. */
export const bisector = (s: number): Vec3 => [Math.sin(PI * s / 2), 0, Math.cos(PI * s / 2)]

/** Rodrigues' formula for R_axis(angle). The axis must be a unit vector. */
export function rotationMatrix([x, y, z]: Vec3, angle: number): Mat3 {
  const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ]
}

export const multiply = (a: Mat3, b: Mat3): Mat3 => a.map(row =>
  [0, 1, 2].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j])) as Mat3

export const apply = (m: Mat3, v: Vec3): Vec3 => m.map(row => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec3

export const column = (m: Mat3, j: number): Vec3 => [m[0][j], m[1][j], m[2][j]]

export const determinant = (m: Mat3) =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
  - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
  + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])

/** Angle per factor at station t: each of the two rotations has turned Nπt. */
export const factorAngle = (t: number, turns: number) => turns * PI * t

/** The bare homotopy R_z(Nπt) · R_n(s)(Nπt), built from two Rodrigues matrices. */
export function baseFrame(s: number, t: number, turns: number): Mat3 {
  const angle = factorAngle(t, turns)
  return multiply(rotationMatrix(Z_AXIS, angle), rotationMatrix(tiltedAxis(s), angle))
}

/**
 * Gauge. Conjugating every loop by one rotation A(s) = R_y(β(s)) gives another homotopy of based
 * loops with the same lift radius, crossings and end frames, but a different belt in space,
 * because the belt's length is the body ẑ axis. β = 0 makes the strip pass through itself near
 * s = 0.30. The drawn gauge β(s) = 3πs/2 keeps it embedded: the buckle swings behind the clamp.
 */
export const GAUGE_RATE = 1.5
export const gaugeAngle = (s: number, rate = GAUGE_RATE) => rate * PI * s

const Y_AXIS: Vec3 = [0, 1, 0]
const turnAboutY = ([x, y, z]: Vec3, angle: number): Vec3 =>
  [x * Math.cos(angle) + z * Math.sin(angle), y, -x * Math.sin(angle) + z * Math.cos(angle)]

/** The drawn belt frame γ_s(t) = R_y(−β) · R_z(Nπt) · R_n(s)(Nπt) · R_y(β). */
export function beltFrame(s: number, t: number, turns: number, rate = GAUGE_RATE): Mat3 {
  const beta = gaugeAngle(s, rate)
  return multiply(multiply(rotationMatrix(Y_AXIS, -beta), baseFrame(s, t, turns)), rotationMatrix(Y_AXIS, beta))
}

export const quaternion = (axis: Vec3, angle: number): Quat => {
  const h = Math.sin(angle / 2)
  return [Math.cos(angle / 2), axis[0] * h, axis[1] * h, axis[2] * h]
}

/** Hamilton product pq. */
export const quatProduct = ([a, b, c, d]: Quat, [e, f, g, h]: Quat): Quat => [
  a * e - b * f - c * g - d * h,
  a * f + b * e + c * h - d * g,
  a * g - b * h + c * e + d * f,
  a * h + b * g - c * f + d * e,
]

/** The rotation matrix of a unit quaternion: v ↦ q v q*. */
export function quatToMatrix([w, x, y, z]: Quat): Mat3 {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ]
}

/**
 * The continuous lift of the belt to the unit quaternions, in closed form. With a = Nπt/2 and
 * k = cos πs the bare lift is (cos a + sin a ẑ)(cos a + sin a n(s)), and the gauge turns its vector
 * part about ŷ by −β. No sign is normalised, so following t from 0 traces the path from +1.
 */
export function beltLift(s: number, t: number, turns: number, rate = GAUGE_RATE): Quat {
  const a = factorAngle(t, turns) / 2
  const c = Math.cos(a), h = Math.sin(a)
  const k = Math.cos(PI * s), sin = Math.sin(PI * s)
  const [x, y, z] = turnAboutY([c * h * sin, h * h * sin, c * h * (1 + k)], -gaugeAngle(s, rate))
  return [c * c - h * h * k, x, y, z]
}

/** Where the lift ends. The buckle is un-turned exactly when this is +1 or −1. */
export const liftEndpoint = (s: number, turns: number): Quat => beltLift(s, 1, turns)

/** Radius of the circle the lift traces on the unit 3-sphere: 1 is a great circle, 0 a point. */
export const liftRadius = (s: number) => Math.cos(PI * s / 2)

/** Real part of the point of that circle farthest from +1: −cos πs. */
export const liftFarPoint = (s: number) => -Math.cos(PI * s)

/** A half turn has two antipodal rotation vectors. Rounding noise in w must not pick between them. */
const HALF_TURN_TOLERANCE = 1e-12

/** Rotation angle of the rotation a quaternion stands for, in [0, π]. */
export const rotationAngle = (q: Quat) => 2 * Math.acos(Math.min(1, Math.abs(q[0])))

/**
 * The point of the rotation-vector ball: angle × axis with the angle in [0, π]. A quaternion with
 * negative real part is replaced by its antipode first, which is where the boundary jumps come from.
 */
export function rotationVector(q: Quat): Vec3 {
  const sign = q[0] < -HALF_TURN_TOLERANCE ? -1 : 1
  const norm = Math.hypot(q[1], q[2], q[3])
  if (norm < 1e-12) return [0, 0, 0]
  const scale = sign * 2 * Math.atan2(norm, sign * q[0]) / norm
  return [q[1] * scale, q[2] * scale, q[3] * scale]
}

/** Unit rotation axis of a quaternion for the angle in [0, π], or null at the identity. */
export function rotationAxis(q: Quat): Vec3 | null {
  const sign = q[0] < -HALF_TURN_TOLERANCE ? -1 : 1
  const norm = Math.hypot(q[1], q[2], q[3])
  return norm < 1e-9 ? null : [sign * q[1] / norm, sign * q[2] / norm, sign * q[3] / norm]
}

/** In-plane axis of the section of the ball that holds the whole loop: the gauged bisector. */
export const sectionAxis = (s: number, rate = GAUGE_RATE): Vec3 => turnAboutY(bisector(s), -gaugeAngle(s, rate))

/**
 * Coordinates of the belt's frame at station t in that section: [component along sectionAxis(s),
 * component along ŷ], both in radians. The component out of the section is zero.
 */
export function sectionPoint(s: number, t: number, turns: number): [number, number] {
  const v = rotationVector(beltLift(s, t, turns))
  const m = sectionAxis(s)
  return [v[0] * m[0] + v[2] * m[2], v[1]]
}

/**
 * Stations where the lift crosses the equator w = 0 of the 3-sphere, which is the boundary of the
 * rotation-vector ball (a half turn). Tangential contact at s = ½ is not a crossing and is left out.
 */
export function boundaryStations(s: number, turns: number): number[] {
  const k = Math.cos(PI * s)
  if (k <= 1e-12) return []
  const first = Math.atan(1 / Math.sqrt(k))
  const end = turns * PI / 2
  const stations: number[] = []
  for (let j = 0; j * PI < end; j++) {
    for (const a of [j * PI + first, (j + 1) * PI - first]) if (a < end - 1e-12) stations.push(2 * a / (turns * PI))
  }
  return stations
}

export type Crossings = {
  /** Transversal crossings of the ball's boundary along the belt. */
  count: number
  /** The path touches the boundary without crossing it (the frame at s = ½). */
  grazing: boolean
  /** The path returns to the identity, so the count has a meaningful parity. */
  closed: boolean
}

export function boundaryCrossings(s: number, turns: number): Crossings {
  const end = liftEndpoint(s, turns)
  return {
    count: boundaryStations(s, turns).length,
    grazing: Math.abs(Math.cos(PI * s)) <= 1e-12,
    closed: Math.abs(end[0]) > 1 - 1e-12,
  }
}

/** Twist per unit station, in turns: the tangent component of the body angular velocity over 2π. */
export function twistDensity(s: number, t: number, turns: number, rate = GAUGE_RATE) {
  const k = Math.cos(PI * s), sin = Math.sin(PI * s), c = Math.cos(factorAngle(t, turns)), beta = gaugeAngle(s, rate)
  return turns / 2 * (Math.sin(beta) * sin * k * (1 - c) + Math.cos(beta) * (c + k * k * (1 - c)) + Math.cos(PI * s - beta))
}

/**
 * Total twist of the belt in turns for a whole number N of turns:
 * Tw = (N/2)(1 + cos πs) cos(πs − β). In the drawn gauge this is N cos³(πs/2).
 */
export const totalTwist = (s: number, turns: number, rate = GAUGE_RATE) =>
  turns / 2 * (1 + Math.cos(PI * s)) * Math.cos(PI * s - gaugeAngle(s, rate))

/** Unit tangent of the belt at station t, in the clamp frame: the third column of γ_s(t). */
export const beltTangent = (s: number, t: number, turns: number, rate = GAUGE_RATE) => column(beltFrame(s, t, turns, rate), 2)

/**
 * Centreline of a unit-length belt, c(t) = ∫₀ᵗ γ_s(τ) ẑ dτ, integrated in closed form. The belt is
 * inextensible because the tangent has unit length at every station.
 */
export function centreline(s: number, t: number, turns: number, rate = GAUGE_RATE): Vec3 {
  const p = factorAngle(t, turns), beta = gaugeAngle(s, rate)
  const k = Math.cos(PI * s), sin = Math.sin(PI * s)
  const sp = Math.sin(p), cp = Math.cos(p), s2 = Math.sin(2 * p), half = sp * sp / 2
  // ∫ R_z(p) R_n(p) ẑ dp and ∫ R_z(p) R_n(p) x̂ dp, term by term.
  const alongZ: Vec3 = [sin * (k * (sp - p / 2 - s2 / 4) + p / 2 - s2 / 4), sin * (k * (1 - cp - half) - half), sp + k * k * (p - sp)]
  const alongX: Vec3 = [
    p / 2 + s2 / 4 + sin * sin * (sp - p / 2 - s2 / 4) - k * (p / 2 - s2 / 4),
    half + sin * sin * (1 - cp - half) + k * half,
    sin * k * (p - sp),
  ]
  const scale = 1 / (turns * PI), cb = Math.cos(beta), sb = Math.sin(beta)
  return turnAboutY([0, 1, 2].map(i => scale * (cb * alongZ[i] + sb * alongX[i])) as Vec3, -beta)
}

/** Where the buckle sits, in belt lengths, in the clamp frame. */
export const bucklePosition = (s: number, turns: number, rate = GAUGE_RATE) => centreline(s, 1, turns, rate)

/** A point of the ribbon: centreline plus `across` (in belt lengths) along the width vector. */
export function ribbonPoint(s: number, t: number, across: number, turns: number, rate = GAUGE_RATE): Vec3 {
  const c = centreline(s, t, turns, rate), d = column(beltFrame(s, t, turns, rate), 0)
  return [c[0] + across * d[0], c[1] + across * d[1], c[2] + across * d[2]]
}

/** Angle between the buckle's frame and the clamp's, in [0, π]. Zero means the buckle is held. */
export const endFrameError = (s: number, turns: number) => rotationAngle(liftEndpoint(s, turns))

/**
 * How far the buckle has been turned since s = 0, about −ŷ. An even number of turns never moves
 * it. An odd number forces the end frame R_y(−2πs): a full turn of the buckle by s = 1.
 */
export const buckleTurn = (s: number, turns: number) => turns % 2 === 0 ? 0 : 2 * PI * s

/**
 * Field integral ∫B dl in tesla metres that precesses a neutron of the given speed through
 * `angle` radians: α = γ_n B l / v.
 */
export const fieldIntegralFor = (angle: number, speed = THERMAL_NEUTRON_SPEED) => angle * speed / NEUTRON_GYROMAGNETIC_RATIO

/** Relative intensity of a two-beam neutron interferometer with one beam precessed by α: ½(1 + cos(α/2)). */
export const interferometerIntensity = (alpha: number) => (1 + Math.cos(alpha / 2)) / 2

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Möller–Trumbore: does the open segment p→q pierce the triangle (a, b, c)? */
function pierces(p: Vec3, q: Vec3, a: Vec3, b: Vec3, c: Vec3) {
  const dir = sub(q, p), e1 = sub(b, a), e2 = sub(c, a)
  const h = cross(dir, e2), det = dot(e1, h)
  if (Math.abs(det) < 1e-14) return false
  const from = sub(p, a), u = dot(from, h) / det
  if (u < 0 || u > 1) return false
  const qv = cross(from, e1), v = dot(dir, qv) / det
  if (v < 0 || u + v > 1) return false
  const along = dot(e2, qv) / det
  return along > 0 && along < 1
}

/**
 * Count places where the drawn ribbon passes through itself: mesh edges of one belt segment that
 * pierce a triangle of a segment at least `gap` segments away. Zero means the strip is embedded
 * at this resolution. `halfWidth` is in belt lengths.
 */
export function ribbonSelfIntersections(s: number, turns: number, halfWidth: number, rate = GAUGE_RATE, segments = 96, gap = 3) {
  const left: Vec3[] = [], right: Vec3[] = []
  for (let i = 0; i <= segments; i++) {
    left.push(ribbonPoint(s, i / segments, -halfWidth, turns, rate))
    right.push(ribbonPoint(s, i / segments, halfWidth, turns, rate))
  }
  let hits = 0
  for (let i = 0; i < segments; i++) {
    const edges: [Vec3, Vec3][] = [[left[i], left[i + 1]], [right[i], right[i + 1]], [left[i], right[i]], [left[i], right[i + 1]]]
    for (let j = 0; j < segments; j++) {
      if (Math.abs(i - j) < gap) continue
      for (const [p, q] of edges) {
        if (pierces(p, q, left[j], right[j], right[j + 1]) || pierces(p, q, left[j], right[j + 1], left[j + 1])) hits++
      }
    }
  }
  return hits
}
