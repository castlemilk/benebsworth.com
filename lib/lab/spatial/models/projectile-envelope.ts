/**
 * Projectile motion from an elevated launch point with optional linear air drag, and its
 * three-dimensional bounding paraboloid of safety (Torricelli envelope).
 *
 * Conventions.
 * - Gravitational acceleration is fixed at g = 9.81 m/s².
 * - Coordinates: horizontal range x ≥ 0 in metres, vertical height z ≥ 0 above the landing plane
 *   in metres. Launch occurs at (x, z) = (0, h) with speed v₀ at elevation angle θ above horizontal.
 * - Linear drag acceleration is −k v with drag coefficient k ≥ 0 in s⁻¹. Setting k = 0 reduces
 *   every equation smoothly to the exact vacuum parabola.
 * - Vacuum safety envelope (k = 0):
 *     z_env(r) = h + v₀²/(2g) − g r²/(2 v₀²).
 *   A trajectory at angle θ touches this envelope at
 *     t_touch = v₀ / (g sin θ),   x_touch = v₀² cos θ / (g sin θ).
 * - Linear-drag safety envelope (k > 0): parameterising u = 1 − exp(−k t) ∈ (k r / v₀, 1) gives
 *     z(r, u) = h + (1/k) √(v₀² u² − k² r²) + (g / k²) (u + ln(1 − u)),
 *   maximised when v₀²(1 − u) / √(v₀² u² − k² r²) = g / k = v_t, which has the rationalised closed
 *   root
 *     u(r) = (v₀² + g² r² / v₀²) / (v₀² + √(v₀⁴ + (v_t² − v₀²)(v₀² + g² r² / v₀²))).
 *   A trajectory at angle θ touches this drag-shrunk envelope at
 *     u_touch = k v₀ / (k v₀ + g sin θ),   t_touch = (1/k) ln(1 + k v₀ / (g sin θ)).
 * - In both vacuum and linear drag, the maximum-range angle θ* is the unique angle whose tangency
 *   point lands right on the ground z = 0: t_touch(θ*) = T(θ*). For k = 0 this reduces to
 *     sin θ* = 1 / √(2 + 2 g h / v₀²),   R_max = (v₀² / g) √(1 + 2 g h / v₀²).
 */

export const GRAVITY = 9.81
export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
const DRAG_EPS = 1e-8

export type ProjectileInput = {
  /** Launch speed v₀ in m/s (> 0). */
  speed: number
  /** Launch height h above the landing plane in m (≥ 0). */
  height: number
  /** Launch elevation angle θ in degrees, 0 < θ < 90. */
  thetaDeg: number
  /** Linear drag coefficient k in s⁻¹ (≥ 0). */
  drag: number
}

export type TrajectoryPoint = {
  t: number
  x: number
  z: number
  vx: number
  vz: number
  speed: number
}

export type TrajectorySummary = {
  thetaDeg: number
  flightTime: number
  range: number
  apexTime: number
  apexX: number
  apexZ: number
  touchTime: number
  touchX: number
  touchZ: number
  /** True when the trajectory touches the bounding safety envelope at or above z = 0. */
  touchesInFlight: boolean
  points: TrajectoryPoint[]
}

export type RangeSample = {
  thetaDeg: number
  range: number
}

export type ProjectileState = {
  input: ProjectileInput
  fraction: number
  active: TrajectorySummary
  optimal: TrajectorySummary
  angle45: TrajectorySummary
  current: TrajectoryPoint
  /** Height of the safety envelope directly above the current horizontal position x. */
  envelopeAtCurrent: number | null
  /** Vertical clearance z_env(x) − z(t) ≥ 0 at the current position. */
  envelopeMargin: number | null
  /** Peak height of the safety dome at r = 0. */
  envelopePeakZ: number
  /** Ground radius of the safety dome, equal to optimal.range. */
  maxRange: number
  /** Active range minus 45° range (positive means active beats 45°). */
  deltaVs45: number
  /** Optimal range minus 45° range (≥ 0). */
  optimalGainVs45: number
  /** Vacuum maximum range and peak height for reference scaling. */
  vacuumMaxRange: number
  vacuumPeakZ: number
  /** Sampled R(θ) curve across 5°..85° for the linked plate. */
  rangeCurve: RangeSample[]
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Position and velocity at time t ≥ 0. */
export function pointAtTime(speed: number, height: number, thetaDeg: number, drag: number, t: number): TrajectoryPoint {
  const theta = thetaDeg * DEG
  const vx0 = speed * Math.cos(theta)
  const vz0 = speed * Math.sin(theta)
  if (drag < DRAG_EPS) {
    const x = vx0 * t
    const z = height + vz0 * t - 0.5 * GRAVITY * t * t
    const vx = vx0
    const vz = vz0 - GRAVITY * t
    return { t, x, z, vx, vz, speed: Math.hypot(vx, vz) }
  }
  const e = Math.exp(-drag * t)
  const oneMinusE = -Math.expm1(-drag * t)
  const vt = GRAVITY / drag
  const x = (vx0 / drag) * oneMinusE
  const z = height + ((vz0 + vt) / drag) * oneMinusE - vt * t
  const vx = vx0 * e
  const vz = (vz0 + vt) * e - vt
  return { t, x, z, vx, vz, speed: Math.hypot(vx, vz) }
}

/** Exact apex time (when vz = 0). */
export function apexTime(speed: number, thetaDeg: number, drag: number): number {
  const vz0 = speed * Math.sin(thetaDeg * DEG)
  if (vz0 <= 0) return 0
  if (drag < DRAG_EPS) return vz0 / GRAVITY
  return Math.log1p((drag * vz0) / GRAVITY) / drag
}

/** Exact tangency time where the trajectory kisses the bounding safety envelope. */
export function touchTime(speed: number, thetaDeg: number, drag: number): number {
  const sinTheta = Math.sin(thetaDeg * DEG)
  if (drag < DRAG_EPS) return speed / (GRAVITY * sinTheta)
  return Math.log1p((drag * speed) / (GRAVITY * sinTheta)) / drag
}

/** Exact time of landing (unique positive root of z(T) = 0). */
export function flightTime(speed: number, height: number, thetaDeg: number, drag: number): number {
  const vz0 = speed * Math.sin(thetaDeg * DEG)
  if (drag < DRAG_EPS) {
    return (vz0 + Math.sqrt(vz0 * vz0 + 2 * GRAVITY * height)) / GRAVITY
  }
  // z(t) is strictly concave for all t ≥ 0, rising to a single peak at tApex then falling to −∞.
  const tApex = apexTime(speed, thetaDeg, drag)
  let lo = tApex
  let hi = Math.max(tApex + 0.25, (vz0 + Math.sqrt(vz0 * vz0 + 2 * GRAVITY * height)) / GRAVITY)
  while (pointAtTime(speed, height, thetaDeg, drag, hi).z > 0) hi *= 1.5
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi)
    if (pointAtTime(speed, height, thetaDeg, drag, mid).z > 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/** Horizontal range at landing z = 0. */
export function rangeAtAngle(speed: number, height: number, thetaDeg: number, drag: number): number {
  const T = flightTime(speed, height, thetaDeg, drag)
  return pointAtTime(speed, height, thetaDeg, drag, T).x
}

/**
 * Exact height z_env(r) of the bounding paraboloid / drag safety envelope at horizontal radius r ≥ 0.
 * Returns null if r reaches or exceeds the horizontal drag asymptote v₀ / k.
 */
export function envelopeHeight(speed: number, height: number, drag: number, r: number): number | null {
  if (r < 0) return null
  if (drag < DRAG_EPS) {
    return height + (speed * speed) / (2 * GRAVITY) - (GRAVITY * r * r) / (2 * speed * speed)
  }
  if (r * drag >= speed * (1 - 1e-12)) return null
  const v2 = speed * speed
  const vt = GRAVITY / drag
  const vt2 = vt * vt
  const q = v2 + (GRAVITY * GRAVITY * r * r) / v2
  const disc = v2 * v2 + (vt2 - v2) * q
  if (disc < 0) return null
  const u = q / (v2 + Math.sqrt(disc))
  if (u <= (drag * r) / speed - 1e-12 || u >= 1) return null
  const radical = Math.sqrt(Math.max(0, v2 * u * u - drag * drag * r * r))
  return height + radical / drag + (GRAVITY / (drag * drag)) * (u + Math.log1p(-u))
}

/** Optimal launch angle θ* in degrees maximising horizontal range onto z = 0. */
export function optimalLaunchAngle(speed: number, height: number, drag: number): number {
  if (drag < DRAG_EPS) {
    return Math.asin(1 / Math.sqrt(2 + (2 * GRAVITY * height) / (speed * speed))) * RAD
  }
  // R(θ) is strictly unimodal on (0°, 90°). Golden-section search to < 1e-8 degrees.
  let a = 0.5
  let b = 89.5
  const phi = (Math.sqrt(5) - 1) / 2
  let c = b - phi * (b - a)
  let d = a + phi * (b - a)
  let fc = rangeAtAngle(speed, height, c, drag)
  let fd = rangeAtAngle(speed, height, d, drag)
  for (let i = 0; i < 64; i++) {
    if (fc < fd) {
      a = c
      c = d
      fc = fd
      d = a + phi * (b - a)
      fd = rangeAtAngle(speed, height, d, drag)
    } else {
      b = d
      d = c
      fd = fc
      c = b - phi * (b - a)
      fc = rangeAtAngle(speed, height, c, drag)
    }
  }
  return 0.5 * (a + b)
}

/** Full sampled trajectory and key geometric points for one launch angle. */
export function trajectorySummary(
  speed: number,
  height: number,
  thetaDeg: number,
  drag: number,
  samples = 60,
): TrajectorySummary {
  const T = flightTime(speed, height, thetaDeg, drag)
  const landing = pointAtTime(speed, height, thetaDeg, drag, T)
  const tApex = Math.min(T, apexTime(speed, thetaDeg, drag))
  const apex = pointAtTime(speed, height, thetaDeg, drag, tApex)
  const tTouch = touchTime(speed, thetaDeg, drag)
  const touch = pointAtTime(speed, height, thetaDeg, drag, tTouch)
  const points: TrajectoryPoint[] = []
  for (let i = 0; i <= samples; i++) {
    const t = T * (i / samples)
    const pt = pointAtTime(speed, height, thetaDeg, drag, t)
    if (i === samples) pt.z = 0
    points.push(pt)
  }
  return {
    thetaDeg,
    flightTime: T,
    range: landing.x,
    apexTime: tApex,
    apexX: apex.x,
    apexZ: apex.z,
    touchTime: tTouch,
    touchX: touch.x,
    touchZ: touch.z,
    touchesInFlight: tTouch <= T + 1e-6,
    points,
  }
}

/** Everything the 3D lesson and linked plate display for one parameter set and timeline fraction. */
export function projectileState(input: ProjectileInput, fraction: number): ProjectileState {
  const { speed, height, thetaDeg, drag } = input
  const clamped = Math.min(1, Math.max(0, fraction))
  const optDeg = optimalLaunchAngle(speed, height, drag)
  const active = trajectorySummary(speed, height, thetaDeg, drag, 64)
  const optimal = trajectorySummary(speed, height, optDeg, drag, 64)
  const angle45 = trajectorySummary(speed, height, 45, drag, 64)
  const current = pointAtTime(speed, height, thetaDeg, drag, clamped * active.flightTime)
  if (clamped >= 1) current.z = 0
  const envAtCur = envelopeHeight(speed, height, drag, current.x)
  const envelopePeakZ = envelopeHeight(speed, height, drag, 0) ?? height + (speed * speed) / (2 * GRAVITY)
  const vacuumMaxRange = ((speed * speed) / GRAVITY) * Math.sqrt(1 + (2 * GRAVITY * height) / (speed * speed))
  const vacuumPeakZ = height + (speed * speed) / (2 * GRAVITY)
  const rangeCurve: RangeSample[] = []
  for (let deg = 5; deg <= 85; deg += 2) {
    rangeCurve.push({ thetaDeg: deg, range: rangeAtAngle(speed, height, deg, drag) })
  }
  return {
    input,
    fraction: clamped,
    active,
    optimal,
    angle45,
    current,
    envelopeAtCurrent: envAtCur,
    envelopeMargin: envAtCur === null ? null : Math.max(0, envAtCur - current.z),
    envelopePeakZ,
    maxRange: optimal.range,
    deltaVs45: active.range - angle45.range,
    optimalGainVs45: optimal.range - angle45.range,
    vacuumMaxRange,
    vacuumPeakZ,
    rangeCurve,
  }
}
