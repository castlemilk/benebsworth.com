/**
 * Secular precession of a satellite orbit caused by Earth's oblateness (the J₂ zonal harmonic),
 * the sun-synchronous condition, the critical inclination, and an independent check by direct
 * numerical integration of the equations of motion in the J₂ field.
 *
 * Units and conventions.
 * - Lengths in km, time in s, angles in radians unless a name says `Deg`; published rates are
 *   in degrees per mean solar day (86,400 s).
 * - Earth-centred inertial frame: z along the north polar axis, x toward the March equinox,
 *   y completing a right-handed set. East (the direction Earth spins and the Sun moves through
 *   the year) is anticlockwise seen from the north.
 * - Geopotential kept to degree 2: U = −μ/r + μ J₂ R² (3 sin²φ − 1) / (2 r³), φ = geocentric
 *   latitude. J₂ > 0 means extra mass at the equator.
 * - Orbit: semi-major axis a, eccentricity e, inclination i in [0, π], right ascension of the
 *   ascending node Ω measured east from x, argument of perigee ω measured from the ascending
 *   node in the direction of motion. p = a(1 − e²), n = √(μ/a³).
 * - First-order secular rates, averaged over one orbit (King-Hele 1958; Kozai 1959):
 *     dΩ/dt = −(3/2) J₂ (R/p)² n cos i
 *     dω/dt = +(3/4) J₂ (R/p)² n (5 cos²i − 1)
 *   Positive dΩ/dt is eastward. The elements in these formulas are mean elements.
 * - Local mean solar time at the ascending node: 12 h + (Ω − α☉)/15°, where α☉ is the right
 *   ascension of the mean Sun, a fictitious Sun moving uniformly along the celestial equator once
 *   per tropical year. Day 0 puts the mean Sun on the x axis (mean longitude zero).
 */

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI

/** WGS 84 gravitational parameter, km³/s². */
export const MU_EARTH = 398600.4418
/** WGS 84 equatorial radius, km. */
export const R_EARTH = 6378.137
/** Second zonal harmonic of the geopotential (EGM96, unnormalised). */
export const J2 = 1.08263e-3
/** Third zonal harmonic (EGM96, unnormalised); used only to size what the model leaves out. */
export const J3 = -2.5327e-6
/** WGS 84 inverse flattening. */
export const INVERSE_FLATTENING = 298.257223563
/** Earth's sidereal rotation rate, rad/s (WGS 84). */
export const EARTH_ROTATION_RATE = 7.292115e-5
export const SOLAR_DAY_S = 86400
export const TROPICAL_YEAR_DAYS = 365.2422
export const SIDEREAL_YEAR_DAYS = 365.25636

/** Mean obliquity of the ecliptic at J2000, degrees. */
export const OBLIQUITY_DEG = 23.4393
/** Eccentricity of Earth's heliocentric orbit at J2000. */
export const EARTH_ORBIT_ECCENTRICITY = 0.016709
/** Ecliptic longitude of the Sun at perigee (Earth at perihelion) at J2000, degrees. */
export const SUN_PERIGEE_LONGITUDE_DEG = 282.937

/** The scene draws the flattening this many times too large so the bulge can be seen. */
export const DISPLAY_FLATTENING_EXAGGERATION = 40

/** Local mean solar time at the ascending node on day 0, hours: an early-afternoon crossing. */
export const START_LOCAL_TIME_HOURS = 13.5
/** Argument of perigee on day 0: apogee over the northern hemisphere, as flown by Molniya. */
export const START_ARG_PERIGEE = 270 * DEG

export const FLATTENING = 1 / INVERSE_FLATTENING
/** Polar radius b = R(1 − f), km. */
export const R_POLAR = R_EARTH * (1 - FLATTENING)
/** Equatorial minus polar radius, km. */
export const BULGE_KM = R_EARTH - R_POLAR
export const DISPLAY_FLATTENING = DISPLAY_FLATTENING_EXAGGERATION * FLATTENING

/** Rate the mean Sun gains right ascension: one turn per tropical year, degrees per day. */
export const SUN_RATE_DEG_PER_DAY = 360 / TROPICAL_YEAR_DAYS
/** The same turn measured against the stars (one sidereal year), degrees per day. */
export const SUN_RATE_SIDEREAL_DEG_PER_DAY = 360 / SIDEREAL_YEAR_DAYS
/** Critical inclination: 5 cos²i = 1, so sin²i = 4/5. */
export const CRITICAL_INCLINATION = Math.asin(Math.sqrt(4 / 5))

export const radPerSecToDegPerDay = (rate: number) => (rate * SOLAR_DAY_S) / DEG
export const degPerDayToRadPerSec = (rate: number) => (rate * DEG) / SOLAR_DAY_S

/** Wrap an angle into (−π, π]. */
export function wrapSigned(angle: number): number {
  let wrapped = ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI
  if (wrapped <= -Math.PI) wrapped += TAU
  return wrapped
}

/** Wrap an angle into [0, 2π). */
export const wrapPositive = (angle: number) => ((angle % TAU) + TAU) % TAU

export type OrbitShape = {
  perigeeAltitude: number
  apogeeAltitude: number
  eccentricity: number
  /** Semi-major axis, km. */
  a: number
  /** Semi-latus rectum a(1 − e²), km. */
  p: number
  perigeeRadius: number
  apogeeRadius: number
  /** Keplerian mean motion √(μ/a³), rad/s. */
  meanMotion: number
  /** Keplerian period 2π/n, s. */
  periodS: number
}

/** Size and shape from perigee altitude above the equatorial radius and eccentricity. */
export function orbitShape(perigeeAltitudeKm: number, eccentricity: number): OrbitShape {
  const e = Math.min(0.95, Math.max(0, eccentricity))
  const perigeeRadius = R_EARTH + perigeeAltitudeKm
  const a = perigeeRadius / (1 - e)
  const apogeeRadius = a * (1 + e)
  const meanMotion = Math.sqrt(MU_EARTH / (a * a * a))
  return {
    perigeeAltitude: perigeeAltitudeKm,
    apogeeAltitude: apogeeRadius - R_EARTH,
    eccentricity: e,
    a,
    p: a * (1 - e * e),
    perigeeRadius,
    apogeeRadius,
    meanMotion,
    periodS: TAU / meanMotion,
  }
}

/**
 * Strength of the oblateness coupling, k = (3/2) J₂ (R/p)² n in rad/s. The node rate is
 * −k cos i and the perigee rate is (k/2)(5 cos²i − 1), so k is the fastest the node can turn.
 */
export function j2Strength(a: number, e: number, j2 = J2): number {
  const p = a * (1 - e * e)
  const n = Math.sqrt(MU_EARTH / (a * a * a))
  return 1.5 * j2 * (R_EARTH / p) * (R_EARTH / p) * n
}

/** Secular nodal rate dΩ/dt = −k cos i, rad/s. Positive is eastward. */
export const nodeRate = (a: number, e: number, inclination: number, j2 = J2) =>
  -j2Strength(a, e, j2) * Math.cos(inclination)

/** Secular apsidal rate dω/dt = (k/2)(5 cos²i − 1), rad/s. Positive is in the direction of motion. */
export function perigeeRate(a: number, e: number, inclination: number, j2 = J2): number {
  const c = Math.cos(inclination)
  return 0.5 * j2Strength(a, e, j2) * (5 * c * c - 1)
}

/**
 * Orbit-averaged J₂ potential energy per unit mass, km²/s²:
 * ⟨U₂⟩ = μ J₂ R² (3 sin²i − 2) / (4 a³ (1 − e²)^{3/2}). Its slope in i is the torque on the ring.
 */
export function averagedJ2Potential(a: number, e: number, inclination: number, j2 = J2): number {
  const s = Math.sin(inclination)
  return (MU_EARTH * j2 * R_EARTH * R_EARTH * (3 * s * s - 2)) / (4 * a * a * a * Math.pow(1 - e * e, 1.5))
}

/** Specific angular momentum √(μ p), km²/s. */
export const specificAngularMomentum = (a: number, e: number) => Math.sqrt(MU_EARTH * a * (1 - e * e))

/**
 * Inclination (radians) whose node keeps pace with the mean Sun, cos i = −Ω̇☉ / k, or null when
 * the bulge cannot turn this orbit that fast (k < Ω̇☉).
 */
export function sunSynchronousInclination(a: number, e: number, sunRateDegPerDay = SUN_RATE_DEG_PER_DAY): number | null {
  const cosI = -degPerDayToRadPerSec(sunRateDegPerDay) / j2Strength(a, e)
  return cosI < -1 ? null : Math.acos(cosI)
}

/** Largest circular radius with a sun-synchronous inclination (cos i = −1), km: closed form. */
export function maxSunSynchronousRadius(sunRateDegPerDay = SUN_RATE_DEG_PER_DAY): number {
  const rate = degPerDayToRadPerSec(sunRateDegPerDay)
  return Math.pow((1.5 * J2 * R_EARTH * R_EARTH * Math.sqrt(MU_EARTH)) / rate, 2 / 7)
}

/** Drift of the ascending node's local mean solar time, minutes per day (positive is later). */
export const localTimeDriftMinPerDay = (nodeDegPerDay: number) => (nodeDegPerDay - SUN_RATE_DEG_PER_DAY) * 4

/** First-order link between shape and gravity for a rotating fluid Earth: J₂ ≈ (2f − m)/3, m = ω²R³/μ. */
export function j2FromFlattening(): { m: number; j2: number } {
  const m = (EARTH_ROTATION_RATE * EARTH_ROTATION_RATE * R_EARTH * R_EARTH * R_EARTH) / MU_EARTH
  return { m, j2: (2 * FLATTENING - m) / 3 }
}

/** Frozen-orbit eccentricity set by J₃ at ω = 90°: e ≈ −J₃ R sin i / (2 J₂ a). */
export const frozenEccentricity = (a: number, inclination: number) =>
  (-J3 * R_EARTH * Math.sin(inclination)) / (2 * J2 * a)

export type SunPosition = {
  day: number
  /** Right ascension of the mean Sun = mean longitude, radians in [0, 2π). */
  meanRightAscension: number
  trueLongitude: number
  rightAscension: number
  declination: number
  /** Apparent minus mean solar time, minutes. */
  equationOfTimeMin: number
}

/**
 * Mean and true Sun `day` days after the mean Sun crossed the x axis. The true Sun follows a
 * Keplerian ellipse on the ecliptic; the mean Sun is what a clock keeps.
 */
export function sunPosition(day: number): SunPosition {
  const meanLongitude = wrapPositive((TAU * day) / TROPICAL_YEAR_DAYS)
  const perigee = SUN_PERIGEE_LONGITUDE_DEG * DEG
  const e = EARTH_ORBIT_ECCENTRICITY
  const meanAnomaly = meanLongitude - perigee
  let E = meanAnomaly
  for (let k = 0; k < 12; k++) E -= (E - e * Math.sin(E) - meanAnomaly) / (1 - e * Math.cos(E))
  const trueAnomaly = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))
  const trueLongitude = wrapPositive(trueAnomaly + perigee)
  const eps = OBLIQUITY_DEG * DEG
  const rightAscension = wrapPositive(Math.atan2(Math.cos(eps) * Math.sin(trueLongitude), Math.cos(trueLongitude)))
  const declination = Math.asin(Math.sin(eps) * Math.sin(trueLongitude))
  return {
    day,
    meanRightAscension: meanLongitude,
    trueLongitude,
    rightAscension,
    declination,
    equationOfTimeMin: (wrapSigned(meanLongitude - rightAscension) / DEG) * 4,
  }
}

export type Vec3 = [number, number, number]

/** Unit normal of the orbit plane (direction of angular momentum) in the inertial frame. */
export const orbitNormal = (inclination: number, node: number): Vec3 => [
  Math.sin(inclination) * Math.sin(node),
  -Math.sin(inclination) * Math.cos(node),
  Math.cos(inclination),
]

/** Unit vector from Earth's centre to the ascending node. */
export const nodeDirection = (node: number): Vec3 => [Math.cos(node), Math.sin(node), 0]

/**
 * Inertial position (km) at true anomaly ν on the orbit (a, e, i, Ω, ω):
 * r = R_z(Ω) R_x(i) R_z(ω) [r cos ν, r sin ν, 0], r = p / (1 + e cos ν).
 */
export function orbitPosition(a: number, e: number, inclination: number, node: number, argPerigee: number, trueAnomaly: number): Vec3 {
  const r = (a * (1 - e * e)) / (1 + e * Math.cos(trueAnomaly))
  const u = argPerigee + trueAnomaly
  const cu = Math.cos(u)
  const su = Math.sin(u)
  const cO = Math.cos(node)
  const sO = Math.sin(node)
  const ci = Math.cos(inclination)
  const si = Math.sin(inclination)
  return [r * (cO * cu - sO * su * ci), r * (sO * cu + cO * su * ci), r * su * si]
}

export type PrecessionControls = { perigeeAltitude: number; inclinationDeg: number; eccentricity: number }

export type PrecessionState = {
  controls: PrecessionControls
  fraction: number
  /** Days since day 0; the timeline spans one tropical year. */
  day: number
  shape: OrbitShape
  inclination: number
  /** k = (3/2) J₂ (R/p)² n in degrees per day: the fastest this orbit's node can turn. */
  strengthDegPerDay: number
  nodeRateDegPerDay: number
  perigeeRateDegPerDay: number
  sunRateDegPerDay: number
  /** Node rate minus the Sun's, degrees per day. */
  relativeRateDegPerDay: number
  localTimeDriftMinPerDay: number
  localTimeDriftMinPerYear: number
  /** Days for the node to lap the Sun once (or be lapped); Infinity when in step. */
  sunCycleDays: number
  /** Degrees, or null when no inclination keeps this orbit sun-synchronous. */
  sunSynchronousInclinationDeg: number | null
  node0: number
  node: number
  /** Net node travel since day 0, radians (not wrapped). */
  nodeTravel: number
  argPerigee0: number
  argPerigee: number
  perigeeTravel: number
  sun0: SunPosition
  sun: SunPosition
  /** Right ascension of the mean Sun, 2π × fraction: continuous through the last frame. */
  meanSun: number
  /** Ω − α☉(mean), wrapped into (−π, π]. */
  nodeFromSun: number
  nodeFromSun0: number
  /** Local mean solar time at the ascending node, hours in [0, 24). */
  localTimeHours: number
  /** Orbits completed in the tropical year the timeline spans. */
  orbitsPerYear: number
}

let cachedState: { key: string; state: PrecessionState } | undefined

/** Everything the scene, the readouts and the plate show, at one point of the one-year timeline. */
export function precessionState(controls: PrecessionControls, fraction: number): PrecessionState {
  const f = Math.min(1, Math.max(0, fraction))
  const key = `${controls.perigeeAltitude}|${controls.inclinationDeg}|${controls.eccentricity}|${f}`
  if (cachedState?.key === key) return cachedState.state

  const shape = orbitShape(controls.perigeeAltitude, controls.eccentricity)
  const inclination = Math.min(180, Math.max(0, controls.inclinationDeg)) * DEG
  const day = f * TROPICAL_YEAR_DAYS
  const strengthDegPerDay = radPerSecToDegPerDay(j2Strength(shape.a, shape.eccentricity))
  const nodeRateDegPerDay = radPerSecToDegPerDay(nodeRate(shape.a, shape.eccentricity, inclination))
  const perigeeRateDegPerDay = radPerSecToDegPerDay(perigeeRate(shape.a, shape.eccentricity, inclination))
  const relativeRateDegPerDay = nodeRateDegPerDay - SUN_RATE_DEG_PER_DAY
  const drift = localTimeDriftMinPerDay(nodeRateDegPerDay)
  const sunSync = sunSynchronousInclination(shape.a, shape.eccentricity)

  const sun0 = sunPosition(0)
  const sun = sunPosition(day)
  const node0 = sun0.meanRightAscension + (START_LOCAL_TIME_HOURS - 12) * 15 * DEG
  const nodeTravel = nodeRateDegPerDay * day * DEG
  const node = node0 + nodeTravel
  const perigeeTravel = perigeeRateDegPerDay * day * DEG
  // The mean Sun's right ascension is continuous in the fraction, including the last frame.
  const meanSun = TAU * f
  const nodeFromSun = wrapSigned(node - meanSun)

  const state: PrecessionState = {
    controls,
    fraction: f,
    day,
    shape,
    inclination,
    strengthDegPerDay,
    nodeRateDegPerDay,
    perigeeRateDegPerDay,
    sunRateDegPerDay: SUN_RATE_DEG_PER_DAY,
    relativeRateDegPerDay,
    localTimeDriftMinPerDay: drift,
    localTimeDriftMinPerYear: drift * TROPICAL_YEAR_DAYS,
    sunCycleDays: Math.abs(relativeRateDegPerDay) < 1e-12 ? Infinity : 360 / Math.abs(relativeRateDegPerDay),
    sunSynchronousInclinationDeg: sunSync === null ? null : sunSync / DEG,
    node0,
    node,
    nodeTravel,
    argPerigee0: START_ARG_PERIGEE,
    argPerigee: START_ARG_PERIGEE + perigeeTravel,
    perigeeTravel,
    sun0,
    sun,
    meanSun,
    nodeFromSun,
    nodeFromSun0: wrapSigned(node0 - sun0.meanRightAscension),
    localTimeHours: (((12 + nodeFromSun / DEG / 15) % 24) + 24) % 24,
    orbitsPerYear: (TROPICAL_YEAR_DAYS * SOLAR_DAY_S) / shape.periodS,
  }
  cachedState = { key, state }
  return state
}

export type RateSample = { inclinationDeg: number; nodeDegPerDay: number; perigeeDegPerDay: number }

/** Both secular rates against inclination from 0° to 180° for one orbit size and shape. */
export function rateCurve(a: number, e: number, count = 91): RateSample[] {
  const k = radPerSecToDegPerDay(j2Strength(a, e))
  return Array.from({ length: count }, (_, index) => {
    const inclinationDeg = (180 * index) / (count - 1)
    const c = Math.cos(inclinationDeg * DEG)
    return { inclinationDeg, nodeDegPerDay: -k * c, perigeeDegPerDay: 0.5 * k * (5 * c * c - 1) }
  })
}

// ---------------------------------------------------------------------------------------------
// Independent check: integrate the full equations of motion in the J₂ field and measure how fast
// the osculating node and perigee actually move. Nothing below uses the secular formulas.
// ---------------------------------------------------------------------------------------------

export type StateVector = { r: Vec3; v: Vec3 }

/** Acceleration −∇U for U = −μ/r + μ J₂ R² (3 z²/r² − 1) / (2 r³), km/s². */
export function j2Acceleration([x, y, z]: Vec3, j2 = J2): Vec3 {
  const r2 = x * x + y * y + z * z
  const r = Math.sqrt(r2)
  const base = -MU_EARTH / (r2 * r)
  const q = 1.5 * j2 * (R_EARTH * R_EARTH) / r2
  const zz = (5 * z * z) / r2
  return [base * x * (1 + q * (1 - zz)), base * y * (1 + q * (1 - zz)), base * z * (1 + q * (3 - zz))]
}

/** Specific mechanical energy in the J₂ field, km²/s²: conserved exactly by the true motion. */
export function j2Energy({ r, v }: StateVector, j2 = J2): number {
  const radius = Math.hypot(r[0], r[1], r[2])
  const sinLat = r[2] / radius
  return 0.5 * (v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    - MU_EARTH / radius
    + (MU_EARTH * j2 * R_EARTH * R_EARTH * (3 * sinLat * sinLat - 1)) / (2 * radius * radius * radius)
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Osculating Keplerian state vector for elements (a, e, i, Ω, ω, ν). */
export function elementsToState(a: number, e: number, inclination: number, node: number, argPerigee: number, trueAnomaly: number): StateVector {
  const p = a * (1 - e * e)
  const radius = p / (1 + e * Math.cos(trueAnomaly))
  const h = Math.sqrt(MU_EARTH * p)
  const vr = (MU_EARTH / h) * e * Math.sin(trueAnomaly)
  const vt = h / radius
  const u = argPerigee + trueAnomaly
  const cO = Math.cos(node)
  const sO = Math.sin(node)
  const ci = Math.cos(inclination)
  const si = Math.sin(inclination)
  const radial: Vec3 = [cO * Math.cos(u) - sO * Math.sin(u) * ci, sO * Math.cos(u) + cO * Math.sin(u) * ci, Math.sin(u) * si]
  const along: Vec3 = [-cO * Math.sin(u) - sO * Math.cos(u) * ci, -sO * Math.sin(u) + cO * Math.cos(u) * ci, Math.cos(u) * si]
  return {
    r: [radius * radial[0], radius * radial[1], radius * radial[2]],
    v: [vr * radial[0] + vt * along[0], vr * radial[1] + vt * along[1], vr * radial[2] + vt * along[2]],
  }
}

export type OsculatingElements = { a: number; e: number; inclination: number; node: number; argPerigee: number; hz: number }

/** Osculating elements of a state vector, from r × v and the eccentricity vector. */
export function stateToElements({ r, v }: StateVector): OsculatingElements {
  const radius = Math.hypot(r[0], r[1], r[2])
  const speed2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]
  const h = cross(r, v)
  const hMag = Math.hypot(h[0], h[1], h[2])
  const vxh = cross(v, h)
  const ecc: Vec3 = [vxh[0] / MU_EARTH - r[0] / radius, vxh[1] / MU_EARTH - r[1] / radius, vxh[2] / MU_EARTH - r[2] / radius]
  const node = Math.atan2(h[0], -h[1])
  const nodeUnit: Vec3 = [Math.cos(node), Math.sin(node), 0]
  const inPlane = cross([h[0] / hMag, h[1] / hMag, h[2] / hMag], nodeUnit)
  const eAlongNode = ecc[0] * nodeUnit[0] + ecc[1] * nodeUnit[1]
  const eAcross = ecc[0] * inPlane[0] + ecc[1] * inPlane[1] + ecc[2] * inPlane[2]
  return {
    a: 1 / (2 / radius - speed2 / MU_EARTH),
    e: Math.hypot(ecc[0], ecc[1], ecc[2]),
    inclination: Math.acos(h[2] / hMag),
    node,
    argPerigee: Math.atan2(eAcross, eAlongNode),
    hz: h[2],
  }
}

function rk4Step({ r, v }: StateVector, dt: number, j2: number): StateVector {
  const add = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]]
  const a1 = j2Acceleration(r, j2)
  const r2 = add(r, v, dt / 2)
  const v2 = add(v, a1, dt / 2)
  const a2 = j2Acceleration(r2, j2)
  const r3 = add(r, v2, dt / 2)
  const v3 = add(v, a2, dt / 2)
  const a3 = j2Acceleration(r3, j2)
  const r4 = add(r, v3, dt)
  const v4 = add(v, a3, dt)
  const a4 = j2Acceleration(r4, j2)
  return {
    r: [
      r[0] + (dt / 6) * (v[0] + 2 * v2[0] + 2 * v3[0] + v4[0]),
      r[1] + (dt / 6) * (v[1] + 2 * v2[1] + 2 * v3[1] + v4[1]),
      r[2] + (dt / 6) * (v[2] + 2 * v2[2] + 2 * v3[2] + v4[2]),
    ],
    v: [
      v[0] + (dt / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]),
      v[1] + (dt / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]),
      v[2] + (dt / 6) * (a1[2] + 2 * a2[2] + 2 * a3[2] + a4[2]),
    ],
  }
}

export type IntegratedRates = {
  /** Measured secular node rate, rad/s. */
  nodeRate: number
  /** Measured secular perigee rate, rad/s (NaN for a near-circular start). */
  perigeeRate: number
  /** Time averages of the osculating elements: first-order mean elements. */
  meanA: number
  meanE: number
  meanInclination: number
  /** Largest relative change of the conserved energy and of h_z along the run. */
  energyError: number
  hzError: number
}

/**
 * Fly `orbits` revolutions in the J₂ field with fixed-step RK4, starting at the ascending node
 * from osculating elements (a, e, i, ω), and measure the secular node and perigee rates from the
 * change in the orbit-averaged osculating angles between the first and last revolution.
 */
export function integrateSecularRates(
  start: { a: number; e: number; inclination: number; argPerigee?: number },
  options: { orbits?: number; stepsPerOrbit?: number; j2?: number } = {},
): IntegratedRates {
  const orbits = Math.max(2, Math.round(options.orbits ?? 16))
  const stepsPerOrbit = Math.max(64, Math.round(options.stepsPerOrbit ?? 720))
  const j2 = options.j2 ?? J2
  const argPerigee = start.argPerigee ?? 0
  const period = TAU / Math.sqrt(MU_EARTH / (start.a * start.a * start.a))
  const dt = period / stepsPerOrbit
  let state = elementsToState(start.a, start.e, start.inclination, 0, argPerigee, -argPerigee)

  const energy0 = j2Energy(state, j2)
  let elements = stateToElements(state)
  const hz0 = elements.hz
  let node = elements.node
  let perigee = elements.argPerigee
  let energyError = 0
  let hzError = 0
  const nodeMeans: number[] = []
  const perigeeMeans: number[] = []
  let sumA = 0
  let sumE = 0
  let sumI = 0

  for (let orbit = 0; orbit < orbits; orbit++) {
    let nodeSum = 0
    let perigeeSum = 0
    for (let step = 0; step <= stepsPerOrbit; step++) {
      // Trapezoid weights over one revolution; the end sample is shared with the next one.
      const weight = step === 0 || step === stepsPerOrbit ? 0.5 : 1
      nodeSum += weight * node
      perigeeSum += weight * perigee
      sumA += weight * elements.a
      sumE += weight * elements.e
      sumI += weight * elements.inclination
      if (step === stepsPerOrbit) break
      state = rk4Step(state, dt, j2)
      elements = stateToElements(state)
      node += wrapSigned(elements.node - node)
      perigee += wrapSigned(elements.argPerigee - perigee)
      energyError = Math.max(energyError, Math.abs(j2Energy(state, j2) / energy0 - 1))
      hzError = Math.max(hzError, Math.abs(elements.hz / hz0 - 1))
    }
    nodeMeans.push(nodeSum / stepsPerOrbit)
    perigeeMeans.push(perigeeSum / stepsPerOrbit)
  }

  const span = (orbits - 1) * period
  const samples = orbits * stepsPerOrbit
  return {
    nodeRate: (nodeMeans[orbits - 1] - nodeMeans[0]) / span,
    perigeeRate: start.e > 0.01 ? (perigeeMeans[orbits - 1] - perigeeMeans[0]) / span : Number.NaN,
    meanA: sumA / samples,
    meanE: sumE / samples,
    meanInclination: sumI / samples,
    energyError,
    hzError,
  }
}
