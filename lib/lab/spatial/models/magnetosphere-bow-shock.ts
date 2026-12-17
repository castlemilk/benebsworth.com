/**
 * Chapman-Ferraro (1931) dayside magnetopause pressure balance, Shue et al. (1997) magnetopause
 * surface, Farris-Russell (1994) bow shock standoff, and RK4 3D magnetic field-line tracing.
 *
 * Conventions and units.
 * - Coordinate system: Geocentric Solar Magnetospheric (GSM), in Earth radii (R_E = 6,378.137 km).
 *   +X_GSM points from Earth toward the Sun (dayside nose at +r_mp, magnetotail along −X_GSM).
 *   +Z_GSM points northward along Earth's un-tilted magnetic dipole axis.
 *   +Y_GSM points toward dusk, completing the right-handed triad (X × Y = Z).
 * - Solar zenith angle θ ∈ [0, π) is measured from +X_GSM: cos θ = X / r, ρ = √(Y² + Z²) = r sin θ.
 * - Earth's magnetic dipole moment points southward (along −Z_GSM), so the equatorial surface field
 *   at (+1 R_E, 0, 0) is northward (+B_0 ẑ), with B_0 = 3.12 × 10⁻⁵ T (31,200 nT).
 * - Solar-wind speed v_sw is in km/s, proton number density n_p in cm⁻³, IMF B_z in nT, pressures
 *   in Pa (or nPa where the suffix `Npa` is used), magnetic fields in T (or nT with suffix `Nt`),
 *   surface currents in mA/m, and angles in radians unless a name ends in `Deg`.
 * - Geosynchronous orbit sits in the GSM equatorial plane (Z = 0) at r_GEO = (GM_E / ω_E²)^(1/3) / R_E
 *   ≈ 6.6107 R_E. Prograde spacecraft local time advances anticlockwise viewed from +Z_GSM:
 *   fraction 0 = 00:00 LT (−X), 0.25 = 06:00 LT (−Y dawn), 0.50 = 12:00 LT (+X noon),
 *   0.75 = 18:00 LT (+Y dusk), 1.00 = 24:00 LT (−X).
 */
import type { Vec3 } from '../types'

export const MU_0 = 4 * Math.PI * 1e-7
export const PROTON_MASS = 1.67262192369e-27
export const BOLTZMANN_K = 1.380649e-23
export const EARTH_RADIUS_M = 6.378137e6
export const EARTH_MU = 3.986004418e14
export const SIDEREAL_DAY_S = 86164.0905
export const EARTH_OMEGA = (2 * Math.PI) / SIDEREAL_DAY_S
/** Geosynchronous orbital radius in equatorial Earth radii (~6.6107 R_E). */
export const R_GEO = Math.cbrt(EARTH_MU / (EARTH_OMEGA * EARTH_OMEGA)) / EARTH_RADIUS_M
/** Earth's equatorial surface dipole magnetic field in tesla (31,200 nT). */
export const B0_EQUATOR = 3.12e-5
/** Ideal planar superconducting image-dipole doubling factor (2 B_0 at the subsolar nose). */
export const IMAGE_COMPRESSION = 2
/** Mead & Beard (1964) curved 3D cavity compression factor, for comparison. */
export const MEAD_BEARD_COMPRESSION = 2.44
/** Hypersonic Newtonian specular factor K ≈ 0.88 for a γ = 5/3 gas, for comparison. */
export const NEWTONIAN_K = 0.88
export const GAMMA_PLASMA = 5 / 3
/** Typical 1 AU combined proton + electron solar-wind temperature (K), giving c_s ≈ 52.5 km/s. */
export const SOLAR_WIND_T_EFF = 2.0e5
export const SOUND_SPEED_MS = Math.sqrt((GAMMA_PLASMA * BOLTZMANN_K * SOLAR_WIND_T_EFF) / PROTON_MASS)
export const QUIET_IMF_NT = 5
export const DEG = Math.PI / 180
const TAU = 2 * Math.PI

export type MagnetosphereControls = {
  /** Solar-wind speed in km/s (300 to 1400). */
  v_sw: number
  /** Solar-wind proton number density in cm⁻³ (2 to 60). */
  n_p: number
  /** Interplanetary magnetic field B_z in nT (0 for quiet, −15 for storm flaring). */
  bz: number
}

export type MachState = {
  alfvenSpeedKms: number
  soundSpeedKms: number
  fastSpeedKms: number
  mach: number
  /** Farris-Russell (1994) shock compression factor ((γ − 1)M² + 2) / ((γ + 1)(M² − 1)), approaching ρ₁ / ρ₂ at high Mach. */
  densityRatio: number
}

export type BowShockMetrics = {
  /** Subsolar magnetosheath thickness Δ = r_bs − r_mp in R_E. */
  delta: number
  /** Subsolar bow shock standoff distance r_bs in R_E. */
  rBs: number
  /** Conic eccentricity ε ≥ 1 setting the bow shock flank opening. */
  eccentricity: number
}

export type GeoExposure = {
  exposed: boolean
  /** Half-angle θ_c (radians) of the dayside GEO arc lying outside the Shue magnetopause. */
  halfAngleRad: number
  /** Duration of magnetosheath exposure per 24-hour geosynchronous orbit, in hours. */
  exposureHours: number
  entryLocalTimeH: number
  exitLocalTimeH: number
}

export type GeoSatelliteState = {
  localTimeHours: number
  /** Azimuth in the GSM equatorial plane, radians from +X_GSM (noon = 0, dusk = +π/2). */
  phiGsm: number
  /** Solar zenith angle θ ∈ [0, π] from the subsolar Earth-Sun line. */
  zenithAngle: number
  positionGsm: Vec3
  /** Radial distance to the Shue magnetopause along the satellite's azimuth (∞ at midnight). */
  magnetopauseAtAzimuth: number
  /** Radial clearance r_mp(θ) − r_GEO in R_E (positive = shielded inside magnetosphere). */
  clearanceRe: number
  insideMagnetosphere: boolean
}

export type MagnetosphereState = {
  controls: MagnetosphereControls
  fraction: number
  pDynPa: number
  pDynNpa: number
  /** Chapman-Ferraro subsolar magnetopause standoff distance in R_E. */
  rMp: number
  /** Compressed subsolar magnetic field B_mp = 2 B_0 / r_mp³ in nT. */
  bMpNt: number
  /** Subsolar Chapman-Ferraro surface current density K_CF = B_mp / μ_0 in mA/m. */
  kCfMAm: number
  /** Image-dipole northward surface field perturbation ΔB at Earth's centre in nT. */
  surfaceCompressionNt: number
  /** Shue et al. (1997) tail flaring exponent α. */
  alpha: number
  /** Magnetopause radius at the dawn-dusk terminator (θ = π/2), r_mp · 2^α, in R_E. */
  rTerminator: number
  /** Exact subsolar magnetopause radius of curvature R_c = r_mp / (1 − α/2) in R_E. */
  noseCurvature: number
  /** Uncompressed dipole cusp latitude arccos(1/√r_mp) in degrees. */
  dipoleCuspLatDeg: number
  mach: MachState
  bowShock: BowShockMetrics
  geoExposure: GeoExposure
  geoThresholdNpa: number
  geoCrossingSpeedKms: number
  satellite: GeoSatelliteState
}

/** Solar-wind dynamic ram pressure P_dyn = k · n_p · m_p · v_sw² in pascals. */
export function dynamicPressurePa(nCm3: number, vKms: number, kFlow = 1): number {
  const nM3 = nCm3 * 1e6
  const vMs = vKms * 1e3
  return kFlow * nM3 * PROTON_MASS * vMs * vMs
}

/** Compressed dayside dipole magnetic pressure P_B(r) = (f · B_0)² / (2 μ_0 r⁶) in pascals (r in R_E). */
export function magneticPressurePa(rRe: number, compression = IMAGE_COMPRESSION): number {
  const b = (compression * B0_EQUATOR) / (rRe ** 3)
  return (b * b) / (2 * MU_0)
}

/** Exact Chapman-Ferraro sixth-root magnetopause standoff distance r_mp / R_E. */
export function magnetopauseStandoff(
  nCm3: number,
  vKms: number,
  compression = IMAGE_COMPRESSION,
  kFlow = 1,
): number {
  const pDyn = dynamicPressurePa(nCm3, vKms, kFlow)
  const pB0 = ((compression * B0_EQUATOR) ** 2) / (2 * MU_0)
  return (pB0 / pDyn) ** (1 / 6)
}

/** Independent bisection root-finder solving P_B(r) = P_dyn on [1, 50] R_E to < 1e-12. */
export function solveStandoffBisection(nCm3: number, vKms: number): number {
  const target = dynamicPressurePa(nCm3, vKms)
  let low = 1
  let high = 50
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (low + high)
    if (magneticPressurePa(mid) > target) low = mid
    else high = mid
  }
  return 0.5 * (low + high)
}

/** Dynamic pressure (Pa) required to compress the magnetopause exactly to geosynchronous orbit. */
export function geoThresholdPressurePa(): number {
  return magneticPressurePa(R_GEO)
}

/** Solar-wind speed (km/s) at which the magnetopause reaches geosynchronous orbit for density n_p. */
export function geoCrossingSpeedKms(nCm3: number): number {
  const pGeo = geoThresholdPressurePa()
  const vMs = Math.sqrt(pGeo / (nCm3 * 1e6 * PROTON_MASS))
  return vMs / 1e3
}

/** Compressed subsolar magnetic field just inside the magnetopause: B_mp = 2 B_0 / (r_mp / R_E)³, in nT. */
export function subsolarFieldNT(rMp: number): number {
  return ((IMAGE_COMPRESSION * B0_EQUATOR) / (rMp ** 3)) * 1e9
}

/** Subsolar Chapman-Ferraro surface current density K_CF = B_mp / μ_0 in mA/m. */
export function chapmanFerraroCurrentMAm(rMp: number): number {
  const bMpT = (IMAGE_COMPRESSION * B0_EQUATOR) / (rMp ** 3)
  return (bMpT / MU_0) * 1e3
}

/** Northward surface perturbation ΔB produced at Earth's centre by the image dipole at 2 r_mp, in nT. */
export function surfaceCompressionNT(rMp: number): number {
  return (B0_EQUATOR / ((2 * rMp) ** 3)) * 1e9
}

/** Shue et al. (1997) eq. (11) tail flaring exponent α(P_dyn, B_z). */
export function shueFlaringAlpha(pDynNpa: number, bzNt: number): number {
  return (0.58 - 0.007 * bzNt) * (1 + 0.024 * Math.log(pDynNpa))
}

/** Shue et al. (1997) magnetopause surface r(θ) = r_mp · (2 / (1 + cos θ))^α in R_E. */
export function shueRadius(rMp: number, alpha: number, theta: number): number {
  const denom = 1 + Math.cos(theta)
  if (denom <= 1e-12) return Infinity
  return rMp * ((2 / denom) ** alpha)
}

/** Exact analytical radius of curvature of the Shue surface at the subsolar nose θ = 0: R_c = r_mp / (1 − α/2). */
export function shueNoseCurvature(rMp: number, alpha: number): number {
  return rMp / (1 - 0.5 * alpha)
}

/**
 * Shue et al. (1998) eq. (10) empirical standoff (R_E), including dayside reconnection erosion
 * under strongly southward IMF B_z. Provided for comparison against ideal Chapman-Ferraro balance.
 */
export function shueEmpiricalStandoff1998(pDynNpa: number, bzNt: number): number {
  return (10.22 + 1.29 * Math.tanh(0.184 * (bzNt + 8.14))) * (pDynNpa ** (-1 / 6.6))
}

/** Fast magnetosonic Mach number and Rankine-Hugoniot density compression ratio ρ₁/ρ₂. */
export function fastMagnetosonicMach(nCm3: number, vKms: number, bzNt: number): MachState {
  const bImfT = (bzNt < 0 ? Math.abs(bzNt) : QUIET_IMF_NT) * 1e-9
  const rho = nCm3 * 1e6 * PROTON_MASS
  const vA = bImfT / Math.sqrt(MU_0 * rho)
  const vFast = Math.hypot(SOUND_SPEED_MS, vA)
  const mach = (vKms * 1e3) / vFast
  // Guard against sub-magnetosonic singularities while preserving exact Rankine-Hugoniot for M > 1.05.
  const mSafe = Math.max(1.05, mach)
  const m2 = mSafe * mSafe
  const densityRatio = ((GAMMA_PLASMA - 1) * m2 + 2) / ((GAMMA_PLASMA + 1) * (m2 - 1))
  return {
    alfvenSpeedKms: vA / 1e3,
    soundSpeedKms: SOUND_SPEED_MS / 1e3,
    fastSpeedKms: vFast / 1e3,
    mach,
    densityRatio,
  }
}

/**
 * Farris & Russell (1994) bow shock standoff Δ / R_c = 0.80 · (ρ₁ / ρ₂), where R_c is the subsolar
 * radius of curvature of the Shue magnetopause, paired with a Mach-cone hyperbolic/parabolic conic.
 */
export function bowShockStandoff(rMp: number, alpha: number, mach: MachState): BowShockMetrics {
  const rc = shueNoseCurvature(rMp, alpha)
  const delta = 0.80 * mach.densityRatio * rc
  const rBs = rMp + delta
  const mClamped = Math.max(2.0, mach.mach)
  const eccentricity = 1 / Math.sqrt(1 - 1 / (mClamped * mClamped))
  return { delta, rBs, eccentricity }
}

/** Conic bow shock surface r_bs(θ) = r_bs · (1 + ε) / (1 + ε cos θ) with focus at Earth. */
export function bowShockRadius(rBs: number, eccentricity: number, theta: number): number {
  const denom = 1 + eccentricity * Math.cos(theta)
  if (denom <= 1e-9) return Infinity
  return (rBs * (1 + eccentricity)) / denom
}

/** Analytical intersection of geosynchronous orbit (r = R_GEO) with the Shue magnetopause. */
export function geoExposureArc(rMp: number, alpha: number): GeoExposure {
  if (rMp >= R_GEO) {
    return { exposed: false, halfAngleRad: 0, exposureHours: 0, entryLocalTimeH: 12, exitLocalTimeH: 12 }
  }
  const cosTheta = 2 * ((rMp / R_GEO) ** (1 / alpha)) - 1
  const halfAngleRad = cosTheta <= -1 ? Math.PI : Math.acos(Math.min(1, cosTheta))
  const exposureHours = (2 * halfAngleRad / TAU) * 24
  return {
    exposed: true,
    halfAngleRad,
    exposureHours,
    entryLocalTimeH: 12 - exposureHours / 2,
    exitLocalTimeH: 12 + exposureHours / 2,
  }
}

/** Geosynchronous satellite position and magnetopause radial clearance at timeline fraction ∈ [0, 1]. */
export function geoSatelliteState(rMp: number, alpha: number, fraction: number): GeoSatelliteState {
  const f = Math.min(1, Math.max(0, fraction))
  const localTimeHours = f * 24
  const phiGsm = TAU * (f - 0.5)
  const zenithAngle = Math.abs(phiGsm)
  const positionGsm: Vec3 = [R_GEO * Math.cos(phiGsm), R_GEO * Math.sin(phiGsm), 0]
  const magnetopauseAtAzimuth = shueRadius(rMp, alpha, zenithAngle)
  const clearanceRe = magnetopauseAtAzimuth - R_GEO
  return {
    localTimeHours,
    phiGsm,
    zenithAngle,
    positionGsm,
    magnetopauseAtAzimuth,
    clearanceRe,
    insideMagnetosphere: clearanceRe >= 0,
  }
}

/** Uncompressed dipole cusp latitude arccos(1 / √r_mp) in degrees. */
export function dipoleCuspLatitudeDeg(rMp: number): number {
  return Math.acos(Math.min(1, 1 / Math.sqrt(rMp))) / DEG
}

/** Format local time in hours (0 to 24) as HH:MM LT. */
export function formatLocalTime(hours: number): string {
  const totalMinutes = Math.round(hours * 60)
  const hh = Math.floor(totalMinutes / 60)
  const mm = totalMinutes % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} LT`
}

/** Pure 3D dipole magnetic field in units of B_0 at 1 R_E, moment pointing along −Z_GSM. */
export function dipoleField(pos: Vec3, centreX: number, strength = 1): Vec3 {
  const dx = pos[0] - centreX
  const y = pos[1]
  const z = pos[2]
  const r2 = dx * dx + y * y + z * z
  if (r2 < 1e-8) return [0, 0, 0]
  const r5 = r2 * r2 * Math.sqrt(r2)
  const c = strength / r5
  return [-3 * dx * z * c, -3 * y * z * c, (r2 - 3 * z * z) * c]
}

/**
 * Divergence-free 3D magnetospheric field in normalised dipole units (B_0 = 1 at 1 R_E):
 *   B = B_Earth(0) + B_image(2 r_mp) + B_tail
 * where B_tail is a dawn-to-dusk equatorial current ribbon built from 6 finite straight filaments
 * along Y with Harris half-thickness h = 0.22 r_mp. Every component satisfies ∇·B = 0 identically.
 */
export function magnetosphereField(pos: Vec3, rMp: number, bzNt: number): Vec3 {
  const [x, y, z] = pos
  const bEarth = dipoleField(pos, 0, 1)
  const bImage = dipoleField(pos, 2 * rMp, 1)
  const halfWidth = 1.8 * rMp
  const h = 0.22 * rMp
  const tailStrength = (bzNt < 0 ? 1.45 : 1.0) * (0.42 / (rMp * rMp))
  const filaments = 6
  let bxTail = 0
  let bzTail = 0
  for (let i = 0; i < filaments; i++) {
    const xw = -rMp * (0.85 + 0.45 * i)
    const dx = x - xw
    const rho2 = dx * dx + z * z + h * h
    const t1 = (halfWidth - y) / Math.sqrt((halfWidth - y) ** 2 + rho2)
    const t2 = (halfWidth + y) / Math.sqrt((halfWidth + y) ** 2 + rho2)
    const factor = (tailStrength / filaments) * (t1 + t2) / rho2
    bxTail += factor * z
    bzTail -= factor * dx
  }
  return [bEarth[0] + bImage[0] + bxTail, bEarth[1] + bImage[1], bEarth[2] + bImage[2] + bzTail]
}

/**
 * Trace one 3D magnetic field line by fourth-order Runge-Kutta (RK4) from Earth's surface
 * (latitude `latDeg` in northern or southern hemisphere, GSM longitude `lonDeg` from +X_GSM).
 * `hemisphere = +1` starts north and steps along −B (outward); `hemisphere = −1` starts south
 * and steps along +B (outward). Stops cleanly at Earth's surface, the Shue magnetopause, or `maxExtent`.
 */
export function traceFieldLine(
  latDeg: number,
  lonDeg: number,
  rMp: number,
  alpha: number,
  bzNt: number,
  hemisphere: 1 | -1,
  maxExtent = 18.5,
): Vec3[] {
  const lat = hemisphere * Math.abs(latDeg) * DEG
  const lon = lonDeg * DEG
  const dir = hemisphere === 1 ? -1 : 1
  let p: Vec3 = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
  const pts: Vec3[] = [p]
  const unitDir = (q: Vec3): Vec3 => {
    const b = magnetosphereField(q, rMp, bzNt)
    const mag = Math.hypot(b[0], b[1], b[2])
    return mag > 1e-12 ? [(dir * b[0]) / mag, (dir * b[1]) / mag, (dir * b[2]) / mag] : [0, 0, 0]
  }
  const ds = Math.max(0.18, Math.min(0.32, rMp * 0.03))
  for (let step = 0; step < 220; step++) {
    const k1 = unitDir(p)
    const k2 = unitDir([p[0] + 0.5 * ds * k1[0], p[1] + 0.5 * ds * k1[1], p[2] + 0.5 * ds * k1[2]])
    const k3 = unitDir([p[0] + 0.5 * ds * k2[0], p[1] + 0.5 * ds * k2[1], p[2] + 0.5 * ds * k2[2]])
    const k4 = unitDir([p[0] + ds * k3[0], p[1] + ds * k3[1], p[2] + ds * k3[2]])
    const next: Vec3 = [
      p[0] + (ds / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      p[1] + (ds / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      p[2] + (ds / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    ]
    const r = Math.hypot(next[0], next[1], next[2])
    if (step > 3 && r <= 1.0) {
      pts.push([next[0] / r, next[1] / r, next[2] / r])
      break
    }
    const theta = Math.acos(Math.max(-1, Math.min(1, next[0] / r)))
    const rLimit = 0.992 * shueRadius(rMp, alpha, theta)
    if (r > rLimit && Number.isFinite(rLimit)) {
      const s = rLimit / r
      pts.push([next[0] * s, next[1] * s, next[2] * s])
      break
    }
    if (Math.abs(next[0]) > maxExtent || Math.hypot(next[1], next[2]) > maxExtent) {
      pts.push(next)
      break
    }
    p = next
    pts.push(p)
  }
  return pts
}

export type StreamlineData = {
  points: Vec3[]
  /** Normalised cumulative travel time along the streamline, scaled to [0, 1]. */
  travelTime: number[]
  /** Solar zenith angle where the incoming streamline meets the bow shock. */
  shockHitTheta: number
}

/**
 * Axisymmetric mass-conserving solar-wind streamline at impact parameter `impactB` (R_E) and
 * azimuth `azimuth` (radians around the X_GSM axis).
 * - Upstream of the bow shock: straight line along −X_GSM at unit speed.
 * - At the bow shock: oblique deflection kink into the magnetosheath.
 * - Downstream in the magnetosheath: exact area-preserving radius
 *     ρ(θ) = √(ρ_mp(θ)² + (b / ρ_bs(θ))² · (ρ_bs(θ)² − ρ_mp(θ)²))
 *   which is guaranteed to stay strictly between the magnetopause and bow shock without crossing.
 */
export function solarWindStreamline(
  impactB: number,
  azimuth: number,
  rMp: number,
  alpha: number,
  rBs: number,
  eccentricity: number,
  densityRatio: number,
  xUpstream: number,
  xDownstream: number,
  maxRho: number,
): StreamlineData {
  const cosPhi = Math.cos(azimuth)
  const sinPhi = Math.sin(azimuth)
  // Find θ_hit ∈ (0, θ_asym) where r_bs(θ) sin θ = impactB by bisection.
  const thetaAsym = eccentricity > 1 ? Math.acos(-1 / eccentricity) - 0.04 : Math.PI - 0.08
  let low = 1e-4
  let high = thetaAsym
  for (let i = 0; i < 48; i++) {
    const mid = 0.5 * (low + high)
    const rhoBs = bowShockRadius(rBs, eccentricity, mid) * Math.sin(mid)
    if (rhoBs < impactB) low = mid
    else high = mid
  }
  const thetaHit = 0.5 * (low + high)
  const rHit = bowShockRadius(rBs, eccentricity, thetaHit)
  const xHit = rHit * Math.cos(thetaHit)

  const points: Vec3[] = []
  const rawTimes: number[] = []
  let timeAcc = 0

  const append = (x: number, rho: number, speed: number) => {
    const p: Vec3 = [x, rho * cosPhi, rho * sinPhi]
    if (points.length > 0) {
      const prev = points[points.length - 1]
      const seg = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])
      timeAcc += seg / Math.max(0.15, speed)
    }
    points.push(p)
    rawTimes.push(timeAcc)
  }

  // Upstream segment from xUpstream down to xHit (if the shock sits inside xUpstream).
  if (xUpstream > xHit + 0.1) {
    const upSteps = 6
    for (let i = 0; i < upSteps; i++) {
      const x = xUpstream + ((xHit - xUpstream) * i) / upSteps
      append(x, impactB, 1.0)
    }
  }
  if (xHit <= xUpstream + 0.1 && xHit >= xDownstream && impactB <= maxRho) {
    append(xHit, impactB, 1.0)
  }

  // Magnetosheath segment downstream of the bow shock.
  const sheathSteps = 28
  const thetaEnd = Math.min(thetaAsym - 0.02, 2.55)
  for (let i = 1; i <= sheathSteps; i++) {
    const theta = thetaHit + ((thetaEnd - thetaHit) * i) / sheathSteps
    const rMpHere = shueRadius(rMp, alpha, theta)
    const rBsHere = bowShockRadius(rBs, eccentricity, theta)
    const rhoMp = rMpHere * Math.sin(theta)
    const rhoBs = rBsHere * Math.sin(theta)
    if (!Number.isFinite(rhoMp) || !Number.isFinite(rhoBs) || rhoBs <= rhoMp) break
    const frac = Math.min(1, (impactB * impactB) / (rhoBs * rhoBs))
    const rho = Math.sqrt(rhoMp * rhoMp + frac * (rhoBs * rhoBs - rhoMp * rhoMp))
    const rHere = rho / Math.max(1e-6, Math.sin(theta))
    const x = rHere * Math.cos(theta)
    // Post-shock speed slows near the nose (θ ≈ 0) and recovers toward ~0.85 along the flanks.
    const noseSpeed = Math.min(0.75, densityRatio)
    const speed = noseSpeed + (0.85 - noseSpeed) * Math.sin(0.5 * theta) ** 1.4
    if (x > xUpstream) continue
    if (x < xDownstream || rho > maxRho) {
      if (points.length > 0) {
        const prev = points[points.length - 1]
        const prevRho = Math.hypot(prev[1], prev[2])
        const tx = x < xDownstream && prev[0] > xDownstream ? (xDownstream - prev[0]) / (x - prev[0]) : 1
        const tr = rho > maxRho && prevRho < maxRho ? (maxRho - prevRho) / (rho - prevRho) : 1
        const t = Math.max(0, Math.min(1, Math.min(tx, tr)))
        append(prev[0] + t * (x - prev[0]), prevRho + t * (rho - prevRho), speed)
      }
      break
    }
    append(x, rho, speed)
  }

  // Ensure every streamline always has at least two finite points inside the domain.
  if (points.length < 2) {
    points.length = 0
    rawTimes.length = 0
    const rhoSafe = Math.min(impactB, maxRho * 0.95)
    points.push([xUpstream, rhoSafe * cosPhi, rhoSafe * sinPhi], [xDownstream, rhoSafe * cosPhi, rhoSafe * sinPhi])
    rawTimes.push(0, 1)
  }
  const totalTime = rawTimes[rawTimes.length - 1] || 1
  return { points, travelTime: rawTimes.map(t => t / totalTime), shockHitTheta: thetaHit }
}

/** Sample a point along a streamline at normalised travel-time phase u ∈ [0, 1]. */
export function sampleStreamline(stream: StreamlineData, u: number): Vec3 {
  const target = ((u % 1) + 1) % 1
  const times = stream.travelTime
  for (let i = 0; i < times.length - 1; i++) {
    if (target <= times[i + 1] || i === times.length - 2) {
      const span = times[i + 1] - times[i]
      const w = span > 1e-12 ? (target - times[i]) / span : 0
      const a = stream.points[i]
      const b = stream.points[i + 1]
      return [a[0] + w * (b[0] - a[0]), a[1] + w * (b[1] - a[1]), a[2] + w * (b[2] - a[2])]
    }
  }
  return stream.points[0]
}

let cached: { key: string; state: MagnetosphereState } | undefined

/**
 * Compute and cache the full magnetosphere balance state for the active controls and timeline
 * fraction so the 3D scene, numeric readouts and linked SVG plate share a single calculation.
 */
export function magnetosphereState(controls: MagnetosphereControls, fraction: number): MagnetosphereState {
  const f = Math.min(1, Math.max(0, fraction))
  const bz = controls.bz < -7.5 ? -15 : 0
  const key = `${controls.v_sw}|${controls.n_p}|${bz}|${f}`
  if (cached?.key === key) return cached.state
  const pDynPa = dynamicPressurePa(controls.n_p, controls.v_sw)
  const pDynNpa = pDynPa * 1e9
  const rMp = magnetopauseStandoff(controls.n_p, controls.v_sw)
  const alpha = shueFlaringAlpha(pDynNpa, bz)
  const mach = fastMagnetosonicMach(controls.n_p, controls.v_sw, bz)
  const bowShock = bowShockStandoff(rMp, alpha, mach)
  const state: MagnetosphereState = {
    controls: { v_sw: controls.v_sw, n_p: controls.n_p, bz },
    fraction: f,
    pDynPa,
    pDynNpa,
    rMp,
    bMpNt: subsolarFieldNT(rMp),
    kCfMAm: chapmanFerraroCurrentMAm(rMp),
    surfaceCompressionNt: surfaceCompressionNT(rMp),
    alpha,
    rTerminator: rMp * (2 ** alpha),
    noseCurvature: shueNoseCurvature(rMp, alpha),
    dipoleCuspLatDeg: dipoleCuspLatitudeDeg(rMp),
    mach,
    bowShock,
    geoExposure: geoExposureArc(rMp, alpha),
    geoThresholdNpa: geoThresholdPressurePa() * 1e9,
    geoCrossingSpeedKms: geoCrossingSpeedKms(controls.n_p),
    satellite: geoSatelliteState(rMp, alpha, f),
  }
  cached = { key, state }
  return state
}
