/**
 * Exact Foucault pendulum dynamics in a rotating horizontal floor frame and spherical parallel
 * transport holonomy on S².
 *
 * Conventions.
 * - Geographic latitude λ ∈ [−90°, +90°], positive north, negative south (colatitude ϑ = 90° − λ).
 * - Local floor coordinates are right-handed East-North-Up (ENU): x East, y North, u Up.
 * - Complex floor coordinate z(t) = x(t) + i y(t). Increasing arg(z) is anticlockwise viewed from
 *   above; decreasing arg(z) is clockwise.
 * - Earth turns eastward once per sidereal day T_sid = 86 164.0905 s (23.9344696 h), angular speed
 *   Ω_E = 2π / T_sid ≈ 7.292116 × 10⁻⁵ rad/s. Its vertical component is Ω_z = Ω_E sin λ.
 * - Exact small-angle complex equation of motion: z'' + 2 i Ω_z z' + ω₀² z = 0, whose exact general
 *   solution is z(t) = e^{−i Ω_z t} [z₀ cos(ω t) + ((v₀ + i Ω_z z₀) / ω) sin(ω t)] with shifted
 *   frequency ω = √(ω₀² + Ω_z²).
 * - Release modes (for outer turning radius A₀):
 *   0 (Rest at rim): z(0) = A₀, z'(0) = 0 -> sharp zero-velocity cusps on |z| = A₀, misses the
 *     centre by b = A₀ |Ω_z| / ω, conserved inertial angular momentum L_in = +Ω_z A₀².
 *   1 (Impulse at centre): z(0) = 0, z'(0) = ω A₀ -> crosses the exact centre every half-swing,
 *     rounds the outer rim with tangential speed |Ω_z| A₀, L_in = 0.
 * - Parallel transport around latitude λ in one eastward sidereal turn rotates a tangent vector by
 *   Δψ = −2π sin λ relative to local compass East-North, matching the enclosed northern spherical
 *   cap solid angle Ω_N = 2π (1 − sin λ) modulo 2π.
 * - Visualisation time scaling: dimensionless pendulum time τ = ω₀ t runs over one sidereal day
 *   τ ∈ [0, 2π / ε] with visual rotation ratio ε = Ω_vis / ω₀, so the cumulative precession angle
 *   ψ(u) = −(ε sin λ)(2π u / ε) = −2π u sin λ matches Earth's exact sidereal-day precession at
 *   every timeline fraction u ∈ [0, 1] and stays nonsingular at the equator.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI

/** Sidereal day in seconds (IERS mean sidereal rotation period) and in hours. */
export const SIDEREAL_DAY_SECONDS = 86164.0905
export const SIDEREAL_DAY_HOURS = SIDEREAL_DAY_SECONDS / 3600
/** Earth's sidereal angular speed Ω_E in rad/s. */
export const EARTH_OMEGA = TAU / SIDEREAL_DAY_SECONDS
/** Standard gravity (m/s²) and Léon Foucault's 1851 Paris Panthéon pendulum dimensions (m). */
export const STANDARD_GRAVITY = 9.80665
export const PANTHEON_LENGTH = 67
export const PANTHEON_AMPLITUDE = 3

/** Number of knock-down pegs spaced evenly around the compass floor (every 15°). */
export const PEG_COUNT = 24
const ROSETTE_SEGMENTS = 240

export type ReleaseMode = 0 | 1
/** Complex horizontal floor coordinate [x (East), y (North)]. */
export type Complex = [number, number]

export type Landmark = {
  id: 'sydney' | 'equator' | 'paris' | 'pole'
  name: string
  shortName: string
  latitudeDeg: number
}

export const LANDMARKS: readonly Landmark[] = [
  { id: 'sydney', name: 'Sydney', shortName: 'Syd', latitudeDeg: -33.87 },
  { id: 'equator', name: 'Equator', shortName: 'Eq', latitudeDeg: 0 },
  { id: 'paris', name: 'Paris', shortName: 'Paris', latitudeDeg: 48.85 },
  { id: 'pole', name: 'North Pole', shortName: 'Pole', latitudeDeg: 90 },
] as const

export type EarthMetrics = {
  latitudeDeg: number
  latitudeRad: number
  sinLat: number
  cosLat: number
  /** Vertical component Ω_z = Ω_E sin λ (rad/s). */
  omegaZ: number
  /** Clockwise precession rate in deg/h (+ clockwise in north, − anticlockwise in south). */
  clockwiseRateDegPerHour: number
  /** ENU azimuth derivative dψ/dt in deg/h (− clockwise, + anticlockwise). */
  azimuthRateDegPerHour: number
  /** ENU swing-plane turn over one sidereal day: −360 sin λ (deg). */
  dailyTurnDeg: number
  /** Clockwise swing-plane turn over one sidereal day: +360 sin λ (deg). */
  clockwiseDailyTurnDeg: number
  /** Magnitude of the full 360° Foucault precession period in hours (Infinity at the equator). */
  periodHours: number
  /** Signed Foucault period T_sid / sin λ in hours (+ clockwise north, − anticlockwise south). */
  signedPeriodHours: number
  /** Solid angle of the spherical cap north of latitude λ: 2π(1 − sin λ) (sr). */
  northCapSolidAngle: number
  /** Equivalent angle 360°(1 − sin λ) (deg). */
  northCapDegrees: number
  /** Solid angle of the spherical cap south of latitude λ: 2π(1 + sin λ) (sr). */
  southCapSolidAngle: number
  /** Northern cap solid angle reduced into [0, 2π) (rad), matching Δψ mod 2π. */
  holonomyModTau: number
  /** Natural frequency ω₀ = √(g / L) for the 67 m Paris Panthéon pendulum (rad/s). */
  pantheonOmega0: number
  /** Swing period T₀ = 2π / ω₀ for the 67 m pendulum (s). */
  pantheonPeriodSec: number
  /** Centre-miss distance b = A₀ |Ω_z| / ω (mm) for a 3 m Panthéon rest-at-rim release. */
  pantheonCuspMissMm: number
}

export type TrajectorySample = {
  tau: number
  position: Complex
  velocity: Complex
  /** Cumulative precession angle ψ = −Ω_z τ (rad). */
  precession: number
  radius: number
  speed: number
}

export type LabControls = {
  latitude: number
  release: number
  spin: number
}

export type FoucaultState = {
  latitudeDeg: number
  release: ReleaseMode
  spin: number
  fraction: number
  metrics: EarthMetrics
  elapsedHours: number
  /** Dimensionless vertical rotation rate Ω_vis sin λ (with ω₀ = 1). */
  visualOmegaZ: number
  /** Exact shifted oscillation frequency √(1 + (Ω_vis sin λ)²). */
  visualOmega: number
  /** Dimensionless time τ for one full sidereal day (2π / spin). */
  tauDay: number
  /** Dimensionless time τ at the active timeline fraction. */
  tauCurrent: number
  /** Cumulative ENU precession angle ψ(u) = −2π u sin λ (rad). */
  precessionRad: number
  /** Cumulative ENU precession angle in degrees (−360 u sin λ). */
  precessionDeg: number
  /** Minimum centre-miss distance b / A₀ for the active release mode (visual spin). */
  centreMissFraction: number
  /** Tangential speed at the outer rim |z'| / (ω A₀) for the active release mode (visual spin). */
  rimSpeedFraction: number
  current: TrajectorySample
  /** Complete 1-sidereal-day rosette for the active release mode (unit outer radius). */
  fullRosette: Complex[]
  /** Complete 1-sidereal-day rosette for the contrasting release mode (for plate overlay). */
  comparisonRosette: Complex[]
  /** Traced rosette from release up to `fraction` (always ≥ 2 points). */
  activeRosette: Complex[]
  /** Knocked state of each of the 24 compass pegs at azimuth k · 15°. */
  knockedPegs: boolean[]
}

/** Clamp latitude into [−90°, +90°]. */
export const clampLatitude = (latitudeDeg: number) => Math.max(-90, Math.min(90, latitudeDeg))

/** Normalise the release-mode parameter to 0 (Rest at rim) or 1 (Impulse at centre). */
export const releaseModeOf = (value: number): ReleaseMode => (value >= 0.5 ? 1 : 0)

/** Exact physical Foucault precession and solid-angle holonomy metrics at latitude λ (deg). */
export function earthMetrics(latitudeDeg: number): EarthMetrics {
  const lat = clampLatitude(latitudeDeg)
  const latitudeRad = lat * DEG
  const sinLat = Math.sin(latitudeRad)
  const cosLat = Math.cos(latitudeRad)
  const omegaZ = EARTH_OMEGA * sinLat
  const clockwiseDailyTurnDeg = 360 * sinLat
  const dailyTurnDeg = -clockwiseDailyTurnDeg
  const clockwiseRateDegPerHour = clockwiseDailyTurnDeg / SIDEREAL_DAY_HOURS
  const azimuthRateDegPerHour = -clockwiseRateDegPerHour
  const atEquator = Math.abs(sinLat) < 1e-12
  const periodHours = atEquator ? Infinity : SIDEREAL_DAY_HOURS / Math.abs(sinLat)
  const signedPeriodHours = atEquator ? Infinity : SIDEREAL_DAY_HOURS / sinLat
  const northCapSolidAngle = TAU * (1 - sinLat)
  const southCapSolidAngle = TAU * (1 + sinLat)
  const northCapDegrees = 360 * (1 - sinLat)
  const rawMod = ((northCapSolidAngle % TAU) + TAU) % TAU
  const holonomyModTau = Math.abs(rawMod - TAU) < 1e-12 || rawMod < 1e-12 ? 0 : rawMod
  const pantheonOmega0 = Math.sqrt(STANDARD_GRAVITY / PANTHEON_LENGTH)
  const pantheonPeriodSec = TAU / pantheonOmega0
  const pantheonOmega = Math.hypot(pantheonOmega0, omegaZ)
  const pantheonCuspMissMm = PANTHEON_AMPLITUDE * 1000 * Math.abs(omegaZ) / pantheonOmega

  return {
    latitudeDeg: lat,
    latitudeRad,
    sinLat,
    cosLat,
    omegaZ,
    clockwiseRateDegPerHour,
    azimuthRateDegPerHour,
    dailyTurnDeg,
    clockwiseDailyTurnDeg,
    periodHours,
    signedPeriodHours,
    northCapSolidAngle,
    northCapDegrees,
    southCapSolidAngle,
    holonomyModTau,
    pantheonOmega0,
    pantheonPeriodSec,
    pantheonCuspMissMm,
  }
}

/**
 * Exact analytical solution of z'' + 2 i Ω_z z' + ω₀² z = 0 for either canonical release mode
 * reaching outer radius `amplitude`.
 */
export function foucaultSample(
  tau: number,
  omegaZ: number,
  omega0: number,
  release: ReleaseMode,
  amplitude = 1,
): TrajectorySample {
  const omega = Math.hypot(omega0, omegaZ)
  const precession = -omegaZ * tau
  const cp = Math.cos(precession), sp = Math.sin(precession)
  const cw = Math.cos(omega * tau), sw = Math.sin(omega * tau)

  let wx: number, wy: number, vxRot: number, vyRot: number
  if (release === 0) {
    // Rest at rim: z(0) = A, z'(0) = 0 -> w = A (cos ωt + i (Ω_z / ω) sin ωt),
    // z' = e^{−i Ω_z t} (−A (ω₀² / ω) sin ωt).
    wx = amplitude * cw
    wy = amplitude * (omegaZ / omega) * sw
    vxRot = -amplitude * ((omega0 * omega0) / omega) * sw
    vyRot = 0
  } else {
    // Impulse at centre: z(0) = 0, z'(0) = ω A -> w = A sin ωt,
    // z' = e^{−i Ω_z t} A (ω cos ωt − i Ω_z sin ωt).
    wx = amplitude * sw
    wy = 0
    vxRot = amplitude * omega * cw
    vyRot = -amplitude * omegaZ * sw
  }

  const x = cp * wx - sp * wy
  const y = sp * wx + cp * wy
  const vx = cp * vxRot - sp * vyRot
  const vy = sp * vxRot + cp * vyRot
  return {
    tau,
    position: [x, y],
    velocity: [vx, vy],
    precession,
    radius: Math.hypot(x, y),
    speed: Math.hypot(vx, vy),
  }
}

/**
 * Rotating-frame mechanical energy per unit mass: E = ½|z'|² + ½ω₀²|z|².
 * Strictly conserved because the Coriolis force is always orthogonal to velocity.
 */
export function mechanicalEnergy([x, y]: Complex, [vx, vy]: Complex, omega0: number): number {
  return 0.5 * (vx * vx + vy * vy) + 0.5 * omega0 * omega0 * (x * x + y * y)
}

/**
 * Co-precessing (inertial) vertical angular momentum per unit mass:
 * L_in = Im(w̄ w') = (x v_y − y v_x) + Ω_z (x² + y²).
 * Strictly conserved: +Ω_z A₀² for rest-at-rim (forbidding origin crossings) and 0 for impulse-at-centre.
 */
export function inertialAngularMomentum([x, y]: Complex, [vx, vy]: Complex, omegaZ: number): number {
  return x * vy - y * vx + omegaZ * (x * x + y * y)
}

/**
 * Independent 4th-order Runge-Kutta integrator for the real 4D system
 * x'' − 2 Ω_z y' + ω₀² x = 0,  y'' + 2 Ω_z x' + ω₀² y = 0.
 */
export function integrateFoucaultRK4(
  tEnd: number,
  steps: number,
  omegaZ: number,
  omega0: number,
  release: ReleaseMode,
  amplitude = 1,
): { position: Complex; velocity: Complex } {
  const omega = Math.hypot(omega0, omegaZ)
  let x = release === 0 ? amplitude : 0
  let y = 0
  let vx = release === 0 ? 0 : omega * amplitude
  let vy = 0
  if (steps <= 0 || Math.abs(tEnd) === 0) return { position: [x, y], velocity: [vx, vy] }

  const h = tEnd / steps
  const w02 = omega0 * omega0
  const deriv = (sx: number, sy: number, svx: number, svy: number): [number, number, number, number] => [
    svx,
    svy,
    2 * omegaZ * svy - w02 * sx,
    -2 * omegaZ * svx - w02 * sy,
  ]

  for (let i = 0; i < steps; i++) {
    const [k1x, k1y, k1vx, k1vy] = deriv(x, y, vx, vy)
    const [k2x, k2y, k2vx, k2vy] = deriv(x + 0.5 * h * k1x, y + 0.5 * h * k1y, vx + 0.5 * h * k1vx, vy + 0.5 * h * k1vy)
    const [k3x, k3y, k3vx, k3vy] = deriv(x + 0.5 * h * k2x, y + 0.5 * h * k2y, vx + 0.5 * h * k2vx, vy + 0.5 * h * k2vy)
    const [k4x, k4y, k4vx, k4vy] = deriv(x + h * k3x, y + h * k3y, vx + h * k3vx, vy + h * k3vy)
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
    vx += (h / 6) * (k1vx + 2 * k2vx + 2 * k3vx + k4vx)
    vy += (h / 6) * (k1vy + 2 * k2vy + 2 * k3vy + k4vy)
  }
  return { position: [x, y], velocity: [vx, vy] }
}

/**
 * Right-handed local orthonormal frame (east, north, radial) on the unit sphere in world
 * coordinates (+y north pole, +x prime meridian, −z 90°E), satisfying east × north = radial.
 */
export function sphereFrame(latitudeRad: number, longitudeRad: number): { radial: Vec3; east: Vec3; north: Vec3 } {
  const cl = Math.cos(latitudeRad), sl = Math.sin(latitudeRad)
  const cp = Math.cos(longitudeRad), sp = Math.sin(longitudeRad)
  return {
    radial: [cl * cp, sl, -cl * sp],
    east: [-sp, 0, -cp],
    north: [-sl * cp, cl, sl * sp],
  }
}

/**
 * Parallel-transported unit tangent arrow at longitude `phi0 + deltaLongitude` along latitude λ,
 * starting along local East at `phi0`. Satisfies ψ = −Δφ sin λ relative to local East-North.
 */
export function transportedTangent(latitudeRad: number, phi0: number, deltaLongitude: number): Vec3 {
  const { east, north } = sphereFrame(latitudeRad, phi0 + deltaLongitude)
  const psi = -deltaLongitude * Math.sin(latitudeRad)
  const c = Math.cos(psi), s = Math.sin(psi)
  return [c * east[0] + s * north[0], c * east[1] + s * north[1], c * east[2] + s * north[2]]
}

/**
 * Independent discrete Levi-Civita parallel transport around the geodesic N-gon inscribing
 * latitude λ in `steps` eastward segments, using the exact minimal rotation taking r_k to r_{k+1}.
 * Returns the final signed angle in (−π, π] relative to local East; converges as O(1/steps²).
 */
export function discreteParallelTransport(latitudeRad: number, steps: number): number {
  const start = sphereFrame(latitudeRad, 0)
  let prevR: Vec3 = [...start.radial]
  let u: Vec3 = [...start.east]
  for (let k = 1; k <= steps; k++) {
    const phi = (TAU * k) / steps
    const nextR = sphereFrame(latitudeRad, phi).radial
    const uDotNext = u[0] * nextR[0] + u[1] * nextR[1] + u[2] * nextR[2]
    const denom = 1 + prevR[0] * nextR[0] + prevR[1] * nextR[1] + prevR[2] * nextR[2]
    const factor = uDotNext / denom
    u = [
      u[0] - factor * (prevR[0] + nextR[0]),
      u[1] - factor * (prevR[1] + nextR[1]),
      u[2] - factor * (prevR[2] + nextR[2]),
    ]
    prevR = nextR
  }
  const end = sphereFrame(latitudeRad, TAU)
  const c = u[0] * end.east[0] + u[1] * end.east[1] + u[2] * end.east[2]
  const s = u[0] * end.north[0] + u[1] * end.north[1] + u[2] * end.north[2]
  return Math.atan2(s, c)
}

/** Sample a rosette from τ = 0 to τ = tEnd with `segments` uniform steps (segments + 1 points). */
export function sampleRosette(
  tEnd: number,
  segments: number,
  omegaZ: number,
  release: ReleaseMode,
  amplitude = 1,
): Complex[] {
  const n = Math.max(1, segments)
  return Array.from({ length: n + 1 }, (_, i) => foucaultSample((tEnd * i) / n, omegaZ, 1, release, amplitude).position)
}

/** Determine which of the `PEG_COUNT` evenly spaced compass pegs have been swept by fraction `u`. */
export function sweptPegs(precessionRad: number, fraction: number): boolean[] {
  const active = fraction > 0.005
  const swept = Math.abs(precessionRad)
  const clockwise = precessionRad < 0
  return Array.from({ length: PEG_COUNT }, (_, k) => {
    if (!active) return false
    if (swept >= Math.PI - 1e-9) return true
    const theta = (TAU * k) / PEG_COUNT
    const diam = ((theta % Math.PI) + Math.PI) % Math.PI
    if (swept < 1e-9) return diam < 1e-9 || Math.abs(diam - Math.PI) < 1e-9
    const dist = clockwise ? ((Math.PI - diam) % Math.PI) : diam
    return dist <= swept + 1e-9
  })
}

let cached: { key: string; state: FoucaultState } | undefined

/**
 * Cached complete Lab state for the active controls and timeline fraction u ∈ [0, 1] (one sidereal
 * day). Shared by the 3D scene, the readouts and the linked SVG plate.
 */
export function foucaultState({ latitude, release, spin }: LabControls, fraction: number): FoucaultState {
  const lat = clampLatitude(latitude)
  const mode = releaseModeOf(release)
  const ratio = Math.max(0.01, Math.min(0.5, spin))
  const u = Math.max(0, Math.min(1, fraction))
  const key = `${lat.toFixed(4)}|${mode}|${ratio.toFixed(4)}|${u.toFixed(6)}`
  if (cached?.key === key) return cached.state

  const metrics = earthMetrics(lat)
  const visualOmegaZ = ratio * metrics.sinLat
  const visualOmega = Math.hypot(1, visualOmegaZ)
  const tauDay = TAU / ratio
  const tauCurrent = u * tauDay
  const precessionRad = -TAU * u * metrics.sinLat
  const precessionDeg = -360 * u * metrics.sinLat
  const ratioOverOmega = Math.abs(visualOmegaZ) / visualOmega
  const centreMissFraction = mode === 0 ? ratioOverOmega : 0
  const rimSpeedFraction = mode === 1 ? ratioOverOmega : 0
  const current = foucaultSample(tauCurrent, visualOmegaZ, 1, mode, 1)
  const fullRosette = sampleRosette(tauDay, ROSETTE_SEGMENTS, visualOmegaZ, mode, 1)
  const comparisonRosette = sampleRosette(tauDay, ROSETTE_SEGMENTS, visualOmegaZ, mode === 0 ? 1 : 0, 1)
  const activeEnd = Math.max(u, 0.002) * tauDay
  const activeSegments = Math.max(2, Math.round(ROSETTE_SEGMENTS * Math.max(u, 0.01)))
  const activeRosette = sampleRosette(activeEnd, activeSegments, visualOmegaZ, mode, 1)
  const knockedPegs = sweptPegs(precessionRad, u)

  const state: FoucaultState = {
    latitudeDeg: lat,
    release: mode,
    spin: ratio,
    fraction: u,
    metrics,
    elapsedHours: u * SIDEREAL_DAY_HOURS,
    visualOmegaZ,
    visualOmega,
    tauDay,
    tauCurrent,
    precessionRad,
    precessionDeg,
    centreMissFraction,
    rimSpeedFraction,
    current,
    fullRosette,
    comparisonRosette,
    activeRosette,
    knockedPegs,
  }
  cached = { key, state }
  return state
}
