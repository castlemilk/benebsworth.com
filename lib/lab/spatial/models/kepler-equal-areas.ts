/**
 * Kepler's second law and the velocity hodograph: an inverse-square orbit in 3D tilted by orbital
 * inclination i, paired with its exact circular velocity hodograph (Hamilton 1846).
 *
 * Conventions.
 * - Astronomical units (AU) for length and Julian years (yr) for time around a 1 M☉ star, so the
 *   standard gravitational parameter is μ = 4π² AU³ yr⁻². One circular orbit at a = 1 AU has
 *   period T = 1 yr and speed 2π AU yr⁻¹ (= 29.7847 km s⁻¹).
 * - Orbital plane frame (x_orb, y_orb): star at focus F₁ = (0, 0), perihelion along +x_orb at
 *   (a(1 − e), 0), aphelion along −x_orb at (−a(1 + e), 0). The Laplace–Runge–Lenz eccentricity
 *   vector e⃗ points along +x_orb with magnitude e.
 * - Mean anomaly M = 2π·fraction advances linearly with time. Kepler's equation M = E − e sin E
 *   is solved by Newton–Raphson to 10⁻¹³ rad for eccentric anomaly E.
 * - Orbital position:
 *     x_orb = a (cos E − e),   y_orb = a √(1 − e²) sin E,   r = a (1 − e cos E).
 *   True anomaly ν = atan2(√(1 − e²) sin E, cos E − e) satisfies r(ν) = p / (1 + e cos ν) with
 *   semi-latus rectum p = a(1 − e²).
 * - Exact velocity hodograph:
 *     v_x(ν) = −v₀ sin ν,   v_y(ν) = v₀ (e + cos ν),   v₀ = μ / h = √(μ / (a(1 − e²))),
 *   where h = √(μ a(1 − e²)) is the specific angular momentum. As the planet traverses the ellipse,
 *   the tip of v⃗(t) traces an exact circle of radius v₀ centred at (0, e v₀) — displaced
 *   perpendicular to the Laplace–Runge–Lenz vector.
 * - Equal-time wedges: two sectors of duration Δt = 0.05 T (5% of one orbital period), one centred
 *   on perihelion and one centred on aphelion. By Kepler's second law dA/dt = h/2, both sweep the
 *   exact same area ΔA = (h/2) Δt = 0.05 π a² √(1 − e²).
 * - 3D inclination: the orbital plane tilts by inclination i about the x_orb axis (line of nodes
 *   aligned with the line of apsides, ω = 0°):
 *     X_ecl = x_orb,   Y_ecl = y_orb cos i,   Z_ecl = y_orb sin i.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
const TAU = 2 * Math.PI

/** Standard gravitational parameter for a 1 M☉ star in AU³ yr⁻². */
export const MU = TAU * TAU
/** Exact conversion factor from AU yr⁻¹ to km s⁻¹ (IAU 2012 AU and Julian year of 365.25 d). */
export const AU_PER_YR_TO_KM_S = 149_597_870.7 / (365.25 * 86_400)
/** Fraction of the orbital period swept by each equal-time wedge (5% of one orbit). */
export const WEDGE_FRACTION = 0.05

export type KeplerInput = {
  /** Orbital eccentricity e ∈ [0, 0.85]. */
  eccentricity: number
  /** Semi-major axis a in AU, a ∈ [0.5, 2.0]. */
  semiMajor: number
  /** Orbital inclination i in degrees, i ∈ [0, 60]. */
  inclinationDeg: number
}

export type KeplerOrbit = {
  eccentricity: number
  semiMajor: number
  inclinationDeg: number
  inclination: number
  semiMinor: number
  semiLatus: number
  perihelion: number
  aphelion: number
  period: number
  angularMomentum: number
  arealVelocity: number
  totalArea: number
  wedgeDuration: number
  wedgeArea: number
  hodographRadius: number
  hodographCentreY: number
  perihelionSpeed: number
  aphelionSpeed: number
  speedRatio: number
  specificEnergy: number
  /** Timeline fraction when the planet crosses the latus rectum (ν = 90°). */
  latusRectumFraction: number
  /** Full angular width in degrees of the 5%-period wedge centred on perihelion. */
  perihelionWedgeSpanDeg: number
  /** Full angular width in degrees of the 5%-period wedge centred on aphelion. */
  aphelionWedgeSpanDeg: number
}

export type KeplerPoint = {
  fraction: number
  meanAnomaly: number
  eccentricAnomaly: number
  trueAnomaly: number
  trueAnomalyDeg: number
  r: number
  xOrb: number
  yOrb: number
  vx: number
  vy: number
  speed: number
  /** Distance from the hodograph centre (0, e v₀) to (v_x, v_y); equals v₀ identically. */
  hodographDistance: number
  /** x v_y − y v_x; equals h identically. */
  angularMomentumCheck: number
  /** ½ v² − μ / r; equals −μ / (2a) identically. */
  energyCheck: number
  /** 3D position in ecliptic coordinates [X, Y, Z] (AU). */
  eclipticPos: Vec3
  /** 3D velocity in ecliptic coordinates [Vx, Vy, Vz] (AU yr⁻¹). */
  eclipticVel: Vec3
}

export type KeplerWedge = {
  /** Boundary points along the orbital arc, in orbital plane (x, y) coordinates. */
  arcOrb: [number, number][]
  /** Boundary points along the orbital arc, in 3D ecliptic coordinates. */
  arcEcliptic: Vec3[]
  startNu: number
  endNu: number
  spanDeg: number
  exactArea: number
}

export type KeplerState = {
  orbit: KeplerOrbit
  point: KeplerPoint
  perihelionWedge: KeplerWedge
  aphelionWedge: KeplerWedge
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Wrap an angle into [0, 2π). */
export function wrapAngle(rad: number): number {
  const m = rad % TAU
  return m < 0 ? m + TAU : m
}

/**
 * Solve Kepler's equation M = E − e sin E for eccentric anomaly E using Newton–Raphson to 10⁻¹³ rad.
 * Handles arbitrary real M (including negative values and multiples of 2π) by folding and restoring.
 */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  if (eccentricity === 0) return meanAnomaly
  const turns = Math.floor(meanAnomaly / TAU)
  const m = meanAnomaly - turns * TAU
  // Good initial guess across the full range e ∈ [0, 0.99], avoiding slow convergence near M = 0.
  let E = m <= Math.PI
    ? m + eccentricity * Math.sin(m) + 0.5 * eccentricity * eccentricity * Math.sin(2 * m)
    : m + eccentricity * Math.sin(m) + 0.5 * eccentricity * eccentricity * Math.sin(2 * m)
  if (eccentricity > 0.8) E = m < Math.PI ? Math.max(E, Math.PI * 0.5) : Math.min(E, Math.PI * 1.5)
  for (let iter = 0; iter < 30; iter++) {
    const f = E - eccentricity * Math.sin(E) - m
    if (Math.abs(f) < 1e-13) break
    const df = 1 - eccentricity * Math.cos(E)
    const d2f = eccentricity * Math.sin(E)
    // Halley-accelerated Newton step for quadratic/cubic convergence even near e = 0.85, M → 0.
    const step = f / (df - 0.5 * f * d2f / df)
    E -= step
    if (Math.abs(step) < 1e-13) break
  }
  return E + turns * TAU
}

/** Rotate an orbital-plane vector (x_orb, y_orb) into 3D ecliptic coordinates by inclination i. */
export function toEcliptic(xOrb: number, yOrb: number, inclination: number): Vec3 {
  return [xOrb, yOrb * Math.cos(inclination), yOrb * Math.sin(inclination)]
}

/** True anomaly ν ∈ (−π, π] from signed eccentric anomaly E ∈ (−π, π]. */
function signedTrueAnomaly(E: number, e: number): number {
  return Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e)
}

export function keplerOrbit(input: KeplerInput): KeplerOrbit {
  const e = input.eccentricity
  const a = input.semiMajor
  const inclinationDeg = input.inclinationDeg
  const inclination = inclinationDeg * DEG
  const root = Math.sqrt(1 - e * e)
  const semiMinor = a * root
  const semiLatus = a * (1 - e * e)
  const perihelion = a * (1 - e)
  const aphelion = a * (1 + e)
  const period = Math.pow(a, 1.5)
  const angularMomentum = Math.sqrt(MU * semiLatus)
  const arealVelocity = 0.5 * angularMomentum
  const totalArea = Math.PI * a * semiMinor
  const wedgeDuration = WEDGE_FRACTION * period
  const wedgeArea = arealVelocity * wedgeDuration
  const hodographRadius = MU / angularMomentum
  const hodographCentreY = e * hodographRadius
  const perihelionSpeed = hodographRadius * (1 + e)
  const aphelionSpeed = hodographRadius * (1 - e)
  const speedRatio = (1 + e) / (1 - e)
  const specificEnergy = -MU / (2 * a)

  // At true anomaly ν = 90°, cos E = e and sin E = √(1 − e²), so M = arccos(e) − e√(1 − e²).
  const eLatus = Math.acos(e)
  const mLatus = eLatus - e * root
  const latusRectumFraction = mLatus / TAU

  // Angular spans of the equal-time wedges centred on perihelion (M = 0) and aphelion (M = π).
  const halfM = 0.5 * WEDGE_FRACTION * TAU
  const ePeriHalf = solveKepler(halfM, e)
  const perihelionWedgeSpanDeg = 2 * signedTrueAnomaly(ePeriHalf, e) * RAD
  const eAphEdge = solveKepler(Math.PI - halfM, e)
  const nuAphEdge = signedTrueAnomaly(eAphEdge, e)
  const aphelionWedgeSpanDeg = 2 * (Math.PI - nuAphEdge) * RAD

  return {
    eccentricity: e,
    semiMajor: a,
    inclinationDeg,
    inclination,
    semiMinor,
    semiLatus,
    perihelion,
    aphelion,
    period,
    angularMomentum,
    arealVelocity,
    totalArea,
    wedgeDuration,
    wedgeArea,
    hodographRadius,
    hodographCentreY,
    perihelionSpeed,
    aphelionSpeed,
    speedRatio,
    specificEnergy,
    latusRectumFraction,
    perihelionWedgeSpanDeg,
    aphelionWedgeSpanDeg,
  }
}

export function keplerPoint(orbit: KeplerOrbit, fraction: number): KeplerPoint {
  const e = orbit.eccentricity
  const a = orbit.semiMajor
  const root = Math.sqrt(1 - e * e)
  const meanAnomaly = fraction * TAU
  const eccentricAnomaly = solveKepler(meanAnomaly, e)
  const cosE = Math.cos(eccentricAnomaly)
  const sinE = Math.sin(eccentricAnomaly)
  const xOrb = a * (cosE - e)
  const yOrb = a * root * sinE
  const r = a * (1 - e * cosE)
  const trueAnomaly = wrapAngle(Math.atan2(yOrb, xOrb))
  const cosNu = Math.cos(trueAnomaly)
  const sinNu = Math.sin(trueAnomaly)
  const v0 = orbit.hodographRadius
  const vx = -v0 * sinNu
  const vy = v0 * (e + cosNu)
  const speed = Math.hypot(vx, vy)
  const hodographDistance = Math.hypot(vx, vy - orbit.hodographCentreY)
  const angularMomentumCheck = xOrb * vy - yOrb * vx
  const energyCheck = 0.5 * speed * speed - MU / r
  return {
    fraction,
    meanAnomaly,
    eccentricAnomaly,
    trueAnomaly,
    trueAnomalyDeg: trueAnomaly * RAD,
    r,
    xOrb,
    yOrb,
    vx,
    vy,
    speed,
    hodographDistance,
    angularMomentumCheck,
    energyCheck,
    eclipticPos: toEcliptic(xOrb, yOrb, orbit.inclination),
    eclipticVel: toEcliptic(vx, vy, orbit.inclination),
  }
}

/** Sample a swept equal-time wedge centred on `centreFraction` spanning `WEDGE_FRACTION` of one orbit. */
export function keplerWedge(orbit: KeplerOrbit, centreFraction: number, samples = 36): KeplerWedge {
  const half = 0.5 * WEDGE_FRACTION
  const arcOrb: [number, number][] = []
  const arcEcliptic: Vec3[] = []
  const e = orbit.eccentricity
  const a = orbit.semiMajor
  const root = Math.sqrt(1 - e * e)
  let startNu = 0
  let endNu = 0
  for (let i = 0; i <= samples; i++) {
    const f = centreFraction - half + WEDGE_FRACTION * (i / samples)
    const E = solveKepler(f * TAU, e)
    const x = a * (Math.cos(E) - e)
    const y = a * root * Math.sin(E)
    arcOrb.push([x, y])
    arcEcliptic.push(toEcliptic(x, y, orbit.inclination))
    const nu = Math.atan2(y, x)
    if (i === 0) startNu = nu
    if (i === samples) endNu = nu
  }
  // Exact angular width (handling wrap across ±π at aphelion).
  let span = endNu - startNu
  if (span < 0) span += TAU
  return {
    arcOrb,
    arcEcliptic,
    startNu,
    endNu,
    spanDeg: span * RAD,
    exactArea: orbit.wedgeArea,
  }
}

/** Sample the full closed orbital ellipse uniformly in eccentric anomaly so curvature stays smooth. */
export function sampleOrbitEllipse(orbit: KeplerOrbit, samples = 128): { orb: [number, number][]; ecliptic: Vec3[] } {
  const orb: [number, number][] = []
  const ecliptic: Vec3[] = []
  const e = orbit.eccentricity
  const a = orbit.semiMajor
  const b = orbit.semiMinor
  for (let i = 0; i <= samples; i++) {
    const E = TAU * (i / samples)
    const x = a * (Math.cos(E) - e)
    const y = b * Math.sin(E)
    orb.push([x, y])
    ecliptic.push(toEcliptic(x, y, orbit.inclination))
  }
  return { orb, ecliptic }
}

/** Sample the exact circular velocity hodograph uniformly in true anomaly ν. */
export function sampleHodograph(orbit: KeplerOrbit, samples = 96): { vel: [number, number][]; ecliptic: Vec3[] } {
  const vel: [number, number][] = []
  const ecliptic: Vec3[] = []
  const v0 = orbit.hodographRadius
  const e = orbit.eccentricity
  for (let i = 0; i <= samples; i++) {
    const nu = TAU * (i / samples)
    const vx = -v0 * Math.sin(nu)
    const vy = v0 * (e + Math.cos(nu))
    vel.push([vx, vy])
    ecliptic.push(toEcliptic(vx, vy, orbit.inclination))
  }
  return { vel, ecliptic }
}

/** Numerical Simpson check of a sector's area ½ ∫ r(ν)² dν using exact polar radius. */
export function integrateSectorArea(orbit: KeplerOrbit, startM: number, endM: number, steps = 200): number {
  const e = orbit.eccentricity
  const a = orbit.semiMajor
  const root = Math.sqrt(1 - e * e)
  const dm = (endM - startM) / steps
  let area = 0
  // Sum exact shoelace triangles from focus (0, 0) using fine eccentric-anomaly samples.
  let prevX = 0
  let prevY = 0
  for (let i = 0; i <= steps; i++) {
    const E = solveKepler(startM + i * dm, e)
    const x = a * (Math.cos(E) - e)
    const y = a * root * Math.sin(E)
    if (i > 0) area += 0.5 * (prevX * y - prevY * x)
    prevX = x
    prevY = y
  }
  return area
}

/** Everything the lesson and the plate show for one set of controls and one timeline fraction. */
export function keplerState(input: KeplerInput, fraction: number): KeplerState {
  const orbit = keplerOrbit(input)
  const point = keplerPoint(orbit, fraction)
  const perihelionWedge = keplerWedge(orbit, 0)
  const aphelionWedge = keplerWedge(orbit, 0.5)
  return { orbit, point, perihelionWedge, aphelionWedge }
}
