/**
 * Rigid plates on a sphere: Euler poles, small circles of motion and circuit closure.
 *
 * Euler's rotation theorem says that any displacement of a rigid body with one point fixed is a
 * rotation about an axis through that point. A rigid plate sliding over a spherical Earth keeps
 * the Earth's centre fixed, so its motion relative to a neighbouring plate is a rotation about an
 * axis through the centre. The axis pierces the surface at the Euler pole and its antipole.
 *
 * Units and conventions.
 * - Angular velocities are vectors in radians per million years (rad/Myr) in geocentric Cartesian
 *   axes: x through 0°N 0°E, y through 0°N 90°E, z through the geographic north pole. This is the
 *   convention of Table 1 of DeMets, Gordon, Argus and Stein (1994), the NUVEL-1A model.
 * - A pole is quoted as latitude °N (south negative), longitude °E (west negative) and a rate in
 *   degrees per million years (°/Myr). The first-named plate turns anticlockwise about the pole,
 *   seen from outside the Earth, relative to the second-named plate (right-hand rule about ω).
 * - The Earth is a sphere of radius R = 6371 km. A rate in km/Myr is the same number in mm/yr, so
 *   1°/Myr at 90° from the pole is R·π/180 = 111.19 mm/yr.
 * - δ is the angular distance of a point from the Euler pole (0° to 180°). Surface speed is
 *   v = ω R sin δ, because R sin δ is the perpendicular distance from the rotation axis.
 * - Azimuths are degrees clockwise from geographic north (east = 90°).
 * - NUVEL-1A rates average the last 3.16 million years of sea-floor spreading. The timeline of
 *   the Lab holds today's angular velocity fixed for 30 Myr, which is geometry, not a forecast.
 */

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI

/** Mean Earth radius used throughout, km. */
export const EARTH_RADIUS_KM = 6371
/** Surface speed in mm/yr per °/Myr of rotation at 90° from the pole: R·π/180 = 111.1949. */
export const MM_PER_YR_PER_DEG_MYR = EARTH_RADIUS_KM * DEG
/** NUVEL-1 angular velocities were multiplied by this constant to give NUVEL-1A. */
export const NUVEL_1A_RECALIBRATION = 0.9562
/** Span of the Lab timeline, Myr. */
export const TIMELINE_MYR = 30

export type Vec = [number, number, number]

export type PlateId = 'af' | 'an' | 'ar' | 'au' | 'ca' | 'co' | 'eu' | 'in' | 'nz' | 'na' | 'sa' | 'jf' | 'pa'

export type AngularVelocityRow = {
  name: string
  /** Pole latitude °N, longitude °E and rate °/Myr as printed. */
  lat: number
  lon: number
  rate: number
  /** Cartesian angular velocity in rad/Myr as printed. */
  omega: Vec
}

/**
 * NUVEL-1A angular velocities with the Pacific plate fixed: Table 1 of DeMets, Gordon, Argus and
 * Stein (1994), Geophysical Research Letters 21, 2191–2194. Each named plate turns anticlockwise
 * relative to the Pacific plate. The Juan de Fuca row is the first of the "additional angular
 * velocities" in the same table, recalibrated there from Wilson (1988); it was not part of the
 * NUVEL-1A inversion. The Pacific row is the zero vector of this frame.
 */
export const NUVEL_1A: Record<PlateId, AngularVelocityRow> = {
  af: { name: 'Africa', lat: 59.160, lon: -73.174, rate: 0.9270, omega: [0.002401, -0.007939, 0.013892] },
  an: { name: 'Antarctica', lat: 64.315, lon: -83.984, rate: 0.8695, omega: [0.000689, -0.006541, 0.013676] },
  ar: { name: 'Arabia', lat: 59.658, lon: -33.193, rate: 1.1107, omega: [0.008195, -0.005361, 0.016730] },
  au: { name: 'Australia', lat: 60.080, lon: 1.742, rate: 1.0744, omega: [0.009349, 0.000284, 0.016252] },
  ca: { name: 'Caribbean', lat: 54.195, lon: -80.802, rate: 0.8160, omega: [0.001332, -0.008225, 0.011551] },
  co: { name: 'Cocos', lat: 36.823, lon: -108.629, rate: 1.9975, omega: [-0.008915, -0.026445, 0.020895] },
  eu: { name: 'Eurasia', lat: 61.066, lon: -85.819, rate: 0.8591, omega: [0.000529, -0.007235, 0.013123] },
  in: { name: 'India', lat: 60.494, lon: -30.403, rate: 1.1034, omega: [0.008180, -0.004800, 0.016760] },
  nz: { name: 'Nazca', lat: 55.578, lon: -90.096, rate: 1.3599, omega: [-0.000022, -0.013417, 0.019579] },
  na: { name: 'North America', lat: 48.709, lon: -78.167, rate: 0.7486, omega: [0.001768, -0.008439, 0.009817] },
  sa: { name: 'South America', lat: 54.999, lon: -85.752, rate: 0.6365, omega: [0.000472, -0.006355, 0.009100] },
  jf: { name: 'Juan de Fuca', lat: 35.0, lon: 26.0, rate: 0.51, omega: [0.00651, 0.00317, 0.00508] },
  pa: { name: 'Pacific', lat: 0, lon: 0, rate: 0, omega: [0, 0, 0] },
}

/**
 * Rows of Table 2a of the same paper (pairs of plates sharing a boundary), as printed: pole to
 * 0.1°, rate to 0.01°/Myr and its one-sigma uncertainty. The first plate turns anticlockwise
 * relative to the second. Used to check the Cartesian table against an independently printed one.
 */
export const NUVEL_1A_PAIR_TABLE: { moving: PlateId; fixed: PlateId; lat: number; lon: number; rate: number; sigmaRate: number }[] = [
  { moving: 'na', fixed: 'pa', lat: 48.7, lon: -78.2, rate: 0.75, sigmaRate: 0.01 },
  { moving: 'co', fixed: 'pa', lat: 36.8, lon: -108.6, rate: 2.00, sigmaRate: 0.05 },
  { moving: 'co', fixed: 'na', lat: 27.9, lon: -120.7, rate: 1.36, sigmaRate: 0.05 },
  { moving: 'co', fixed: 'nz', lat: 4.8, lon: -124.3, rate: 0.91, sigmaRate: 0.05 },
  { moving: 'nz', fixed: 'pa', lat: 55.6, lon: -90.1, rate: 1.36, sigmaRate: 0.02 },
  { moving: 'nz', fixed: 'an', lat: 40.5, lon: -95.9, rate: 0.52, sigmaRate: 0.02 },
  { moving: 'an', fixed: 'pa', lat: 64.3, lon: -84.0, rate: 0.87, sigmaRate: 0.01 },
  { moving: 'eu', fixed: 'pa', lat: 61.1, lon: -85.8, rate: 0.86, sigmaRate: 0.02 },
  { moving: 'eu', fixed: 'na', lat: 62.4, lon: 135.8, rate: 0.21, sigmaRate: 0.01 },
  { moving: 'af', fixed: 'na', lat: 78.8, lon: 38.3, rate: 0.24, sigmaRate: 0.01 },
  { moving: 'af', fixed: 'eu', lat: 21.0, lon: -20.6, rate: 0.12, sigmaRate: 0.02 },
  { moving: 'na', fixed: 'sa', lat: 16.3, lon: -58.1, rate: 0.15, sigmaRate: 0.01 },
  { moving: 'af', fixed: 'sa', lat: 62.5, lon: -39.4, rate: 0.31, sigmaRate: 0.01 },
  { moving: 'an', fixed: 'sa', lat: 86.4, lon: -40.7, rate: 0.26, sigmaRate: 0.01 },
  { moving: 'au', fixed: 'an', lat: 13.2, lon: 38.2, rate: 0.65, sigmaRate: 0.01 },
  { moving: 'af', fixed: 'an', lat: 5.6, lon: -39.2, rate: 0.13, sigmaRate: 0.01 },
]

/**
 * Comparison angular velocities for North America relative to the Pacific, from DeMets, Gordon
 * and Argus (2010), Geophysical Journal International 181, 1–80: the closure-enforced MORVEL
 * estimate (their Table 2) and the estimate from GPS station velocities (their Table 6). The
 * paper quotes the GPS prediction at 36.0°N, 120.6°W as 49.4 ± 0.3 mm/yr towards N38.1°W.
 */
export const MORVEL_NA_PA = { lat: 48.9, lon: -71.7, rate: 0.750 }
export const GPS_NA_PA = { lat: 50.2, lon: -74.5, rate: 0.759 }
export const GPS_SAN_ANDREAS_MM_YR = 49.4

// ── vectors on the sphere ───────────────────────────────────────────────────────────────────

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const norm = (a: Vec) => Math.hypot(a[0], a[1], a[2])
export const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s]
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const subtract = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const unit = (a: Vec): Vec => scale(a, 1 / norm(a))

/** Unit vector of a geographic position (latitude °N, longitude °E). */
export function unitVector(lat: number, lon: number): Vec {
  const c = Math.cos(lat * DEG)
  return [c * Math.cos(lon * DEG), c * Math.sin(lon * DEG), Math.sin(lat * DEG)]
}

/** Latitude °N and longitude °E (−180 to 180) of a vector. */
export function latLon(v: Vec): { lat: number; lon: number } {
  const n = norm(v)
  return { lat: Math.asin(Math.max(-1, Math.min(1, v[2] / n))) / DEG, lon: Math.atan2(v[1], v[0]) / DEG }
}

/** Angle between two vectors in degrees, stable near 0° and 180°. */
export function angularDistance(a: Vec, b: Vec): number {
  return Math.atan2(norm(cross(a, b)), dot(a, b)) / DEG
}

/** Rodrigues rotation of v about a unit axis by an angle in radians (right-hand rule). */
export function rotateAbout(v: Vec, axis: Vec, angle: number): Vec {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)))
}

/** Initial great-circle bearing from one position to another, degrees clockwise from north. */
export function bearing(fromLat: number, fromLon: number, toLat: number, toLon: number): number {
  const dLon = (toLon - fromLon) * DEG
  const y = Math.sin(dLon) * Math.cos(toLat * DEG)
  const x = Math.cos(fromLat * DEG) * Math.sin(toLat * DEG) - Math.sin(fromLat * DEG) * Math.cos(toLat * DEG) * Math.cos(dLon)
  return ((Math.atan2(y, x) / DEG) + 360) % 360
}

// ── angular velocities ──────────────────────────────────────────────────────────────────────

export type Pole = { lat: number; lon: number; rate: number }

/** Pole and rate (°/Myr) of an angular-velocity vector in rad/Myr. */
export function poleOf(omega: Vec): Pole {
  const { lat, lon } = latLon(omega)
  return { lat, lon, rate: norm(omega) / DEG }
}

/** Angular-velocity vector in rad/Myr of a pole and rate (°/Myr). */
export function omegaOf(pole: Pole): Vec {
  return scale(unitVector(pole.lat, pole.lon), pole.rate * DEG)
}

/** Angular velocity of `moving` relative to `fixed`, rad/Myr, from the Pacific-fixed table. */
export function relativeOmega(moving: PlateId, fixed: PlateId): Vec {
  return subtract(NUVEL_1A[moving].omega, NUVEL_1A[fixed].omega)
}

/** Surface speed in mm/yr at angular distance δ (degrees) from a pole turning at rate °/Myr. */
export function surfaceSpeed(rate: number, delta: number): number {
  return MM_PER_YR_PER_DEG_MYR * rate * Math.sin(delta * DEG)
}

export type SurfaceVelocity = {
  /** East and north components, mm/yr. */
  east: number
  north: number
  speed: number
  /** Direction of motion, degrees clockwise from north, 0 to 360. */
  azimuth: number
}

/** v = ω × r at a geographic position, for ω in rad/Myr and r = R r̂ in km (km/Myr = mm/yr). */
export function surfaceVelocity(omega: Vec, lat: number, lon: number): SurfaceVelocity {
  const r = unitVector(lat, lon)
  const v = scale(cross(omega, r), EARTH_RADIUS_KM)
  const east: Vec = [-Math.sin(lon * DEG), Math.cos(lon * DEG), 0]
  const northVec: Vec = [-Math.sin(lat * DEG) * Math.cos(lon * DEG), -Math.sin(lat * DEG) * Math.sin(lon * DEG), Math.cos(lat * DEG)]
  const e = dot(v, east)
  const n = dot(v, northVec)
  return { east: e, north: n, speed: Math.hypot(e, n), azimuth: ((Math.atan2(e, n) / DEG) + 360) % 360 }
}

/** Quadrant bearing such as N35.6°W for an azimuth in degrees clockwise from north. */
export function quadrantBearing(azimuth: number, digits = 1): string {
  const az = ((azimuth % 360) + 360) % 360
  if (az <= 90) return `N${az.toFixed(digits)}°E`
  if (az < 180) return `S${(180 - az).toFixed(digits)}°E`
  if (az <= 270) return `S${(az - 180).toFixed(digits)}°W`
  return `N${(360 - az).toFixed(digits)}°W`
}

/** "48.7°N 78.2°W" for a latitude and longitude in degrees. */
export function formatPosition(lat: number, lon: number, digits = 1): string {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180
  return `${Math.abs(lat).toFixed(digits)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(wrapped).toFixed(digits)}°${wrapped >= 0 ? 'E' : 'W'}`
}

// ── the three plate pairs of the Lab ────────────────────────────────────────────────────────

export type Site = {
  name: string
  /** Short label for the plate. */
  short: string
  lat: number
  lon: number
  /** A published measurement at this place, where the source gives one. */
  observed?: { value: number; sigma: number; kind: string }
}

export type PlatePair = {
  key: 'na-pa' | 'eu-na' | 'nz-pa'
  moving: PlateId
  fixed: PlateId
  /** Third plate of the circuit that closes at `junction`. */
  third: PlateId
  /** Three real places on the boundary between the two plates, ordered by distance from the pole. */
  sites: [Site, Site, Site]
  /** Index of the site whose meridian of the pole carries the probe at the start of the timeline. */
  anchor: number
  junction: { name: string; lat: number; lon: number }
}

/**
 * Site coordinates are places on the mapped boundaries, rounded to 0.1°. The San Andreas point
 * 36.0°N 120.6°W is the reference point DeMets, Gordon and Argus (2010) use for their GPS
 * estimate. The observed spreading rates are from the same paper: 22.9 ± 0.1 mm/yr on the
 * Mid-Atlantic Ridge at 40°N (3.16 Myr average) and 120 ± 3 mm/yr on the East Pacific Rise near
 * the Galápagos triple junction (0.78 Myr average).
 */
export const PAIRS: [PlatePair, PlatePair, PlatePair] = [
  {
    key: 'na-pa', moving: 'na', fixed: 'pa', third: 'jf', anchor: 0,
    sites: [
      { name: 'San Andreas Fault, central California', short: 'San Andreas', lat: 36.0, lon: -120.6, observed: { value: GPS_SAN_ANDREAS_MM_YR, sigma: 0.3, kind: 'GPS plate motion' } },
      { name: 'Queen Charlotte Fault off Haida Gwaii', short: 'Queen Charlotte', lat: 53.0, lon: -132.8 },
      { name: 'Mouth of the Gulf of California', short: 'Gulf of California', lat: 23.5, lon: -108.5 },
    ],
    junction: { name: 'Mendocino', lat: 40.4, lon: -124.6 },
  },
  {
    key: 'eu-na', moving: 'eu', fixed: 'na', third: 'af', anchor: 2,
    sites: [
      { name: 'Gakkel Ridge, Arctic Ocean', short: 'Gakkel Ridge', lat: 85.0, lon: 11.0 },
      { name: 'Krafla rift, north Iceland', short: 'Iceland', lat: 65.7, lon: -16.8 },
      { name: 'Mid-Atlantic Ridge at 40°N', short: 'Atlantic 40°N', lat: 40.0, lon: -29.6, observed: { value: 22.9, sigma: 0.1, kind: 'spreading rate' } },
    ],
    junction: { name: 'Azores', lat: 39.4, lon: -29.7 },
  },
  {
    key: 'nz-pa', moving: 'nz', fixed: 'pa', third: 'co', anchor: 1,
    sites: [
      { name: 'East Pacific Rise near the Galápagos triple junction', short: 'Rise at 1°N', lat: 1.0, lon: -102.0, observed: { value: 120, sigma: 3, kind: 'spreading rate' } },
      { name: 'East Pacific Rise at 20°S', short: 'Rise at 20°S', lat: -20.0, lon: -113.7 },
      { name: 'East Pacific Rise at 32°S', short: 'Rise at 32°S', lat: -32.0, lon: -112.0 },
    ],
    junction: { name: 'Galápagos', lat: 2.0, lon: -102.0 },
  },
]

export const pairAt = (index: number): PlatePair => PAIRS[Math.max(0, Math.min(PAIRS.length - 1, Math.round(index)))]

/** Published NUVEL-1A pole of a pair, from the Cartesian table: latitude, longitude, °/Myr. */
export function pairPole(pair: PlatePair): Pole {
  return poleOf(relativeOmega(pair.moving, pair.fixed))
}

/**
 * Orthonormal frame of a pair's pole: `pole` is the rotation axis, `u` points from the axis
 * towards the anchor site and `t = pole × u` is 90° anticlockwise of `u` seen from above the pole.
 */
export function poleFrame(pair: PlatePair): { pole: Vec; u: Vec; t: Vec } {
  const pole = unit(relativeOmega(pair.moving, pair.fixed))
  const anchor = pair.sites[pair.anchor]
  const a = unitVector(anchor.lat, anchor.lon)
  const u = unit(subtract(a, scale(pole, dot(a, pole))))
  return { pole, u, t: cross(pole, u) }
}

/**
 * Geographic unit vector at angular distance δ from the pole and Euler longitude ψ (degrees),
 * ψ measured anticlockwise about the pole from the anchor site's meridian.
 */
export function pointInPoleFrame(pair: PlatePair, delta: number, psi: number): Vec {
  const { pole, u, t } = poleFrame(pair)
  const s = Math.sin(delta * DEG)
  return add(scale(pole, Math.cos(delta * DEG)), add(scale(u, s * Math.cos(psi * DEG)), scale(t, s * Math.sin(psi * DEG))))
}

/** Angular distance δ and Euler longitude ψ (degrees, −180 to 180) of a position in a pair's pole frame. */
export function poleFrameCoordinates(pair: PlatePair, lat: number, lon: number): { delta: number; psi: number } {
  const { pole, u, t } = poleFrame(pair)
  const r = unitVector(lat, lon)
  return { delta: angularDistance(pole, r), psi: Math.atan2(dot(r, t), dot(r, u)) / DEG }
}

/**
 * The idealised moving plate of the Lab is a lune in the pole frame: it runs from 4° to 176° from
 * the pole, its leading edge is one meridian of the pole and its trailing edge is a spreading
 * ridge cut into eleven segments by transform faults. Ridge segments lie along meridians of the
 * pole (constant ψ), transforms along small circles (constant δ) at these angular distances.
 */
export const BAND_EDGES = [4, 22, 38, 52, 68, 84, 98, 114, 130, 146, 162, 176] as const
/** Euler longitude of the plate's leading edge at the start of the timeline, degrees. */
export const LEADING_EDGE_PSI = 46
const DEFAULT_RIDGE_OFFSETS = [5, -3, 3, -4, 2, 5, -3, 4, -2, 4, 0]

/** Index of the ridge segment whose band of δ contains an angular distance. */
export function bandIndex(delta: number): number {
  for (let i = 0; i < BAND_EDGES.length - 1; i++) if (delta <= BAND_EDGES[i + 1]) return i
  return BAND_EDGES.length - 2
}

/**
 * Euler longitude ψ of each ridge segment at the start of the timeline. The segment whose band
 * holds one of the pair's sites is drawn through that site, so the sketch of the ridge passes
 * through the real places; the anchor site wins where two sites share a band.
 */
export function ridgeOffsets(pair: PlatePair): number[] {
  const offsets = [...DEFAULT_RIDGE_OFFSETS]
  const order = [...pair.sites.keys()].filter(i => i !== pair.anchor).concat(pair.anchor)
  for (const i of order) {
    const { delta, psi } = poleFrameCoordinates(pair, pair.sites[i].lat, pair.sites[i].lon)
    offsets[bandIndex(delta)] = i === pair.anchor ? 0 : psi
  }
  return offsets
}

export type SiteState = Site & {
  /** Angular distance from the pair's pole, degrees. */
  delta: number
  /** Euler longitude about the pole from the anchor meridian, degrees. */
  psi: number
  /** NUVEL-1A prediction at the published rate, mm/yr, and its direction. */
  speed: number
  azimuth: number
}

/** The three sites of a pair with their distance from the pole and the NUVEL-1A prediction. */
export function siteStates(pair: PlatePair): SiteState[] {
  const omega = relativeOmega(pair.moving, pair.fixed)
  return pair.sites.map(site => {
    const { delta, psi } = poleFrameCoordinates(pair, site.lat, site.lon)
    const v = surfaceVelocity(omega, site.lat, site.lon)
    return { ...site, delta, psi, speed: v.speed, azimuth: v.azimuth }
  })
}

export type ClosureLeg = { moving: PlateId; fixed: PlateId; east: number; north: number; speed: number; azimuth: number }
export type Closure = {
  junction: PlatePair['junction']
  /** Moving relative to fixed (at the Lab's scaled rate), fixed relative to third, third relative to moving. */
  legs: [ClosureLeg, ClosureLeg, ClosureLeg]
  /** Vector sum of the three legs, mm/yr: zero when the circuit closes. */
  gapEast: number
  gapNorth: number
  gap: number
}

/**
 * Velocity triangle of the pair's three-plate circuit at its triple junction. `rateScale`
 * multiplies the first leg only, so any value other than 1 opens the triangle by
 * |rateScale − 1| times that leg's speed.
 */
export function circuitClosure(pair: PlatePair, rateScale = 1): Closure {
  const { lat, lon } = pair.junction
  const leg = (moving: PlateId, fixed: PlateId, factor: number): ClosureLeg => ({
    moving, fixed, ...surfaceVelocity(scale(relativeOmega(moving, fixed), factor), lat, lon),
  })
  const legs: [ClosureLeg, ClosureLeg, ClosureLeg] = [
    leg(pair.moving, pair.fixed, rateScale),
    leg(pair.fixed, pair.third, 1),
    leg(pair.third, pair.moving, 1),
  ]
  const gapEast = legs[0].east + legs[1].east + legs[2].east
  const gapNorth = legs[0].north + legs[1].north + legs[2].north
  return { junction: pair.junction, legs, gapEast, gapNorth, gap: Math.hypot(gapEast, gapNorth) }
}

// ── Lab state ───────────────────────────────────────────────────────────────────────────────

export type PlateControls = {
  /** Angular distance of the probe from the pole, degrees. */
  probe: number
  /** Rotation rate as a multiple of the NUVEL-1A rate. */
  rateScale: number
  /** Index into PAIRS. */
  pair: number
}

export type PlateState = {
  pair: PlatePair
  pairIndex: number
  /** Published NUVEL-1A pole and rate of the pair. */
  pole: Pole
  /** Rate used by the Lab, °/Myr: published rate times the scale. */
  rate: number
  rateScale: number
  /** Speed at 90° from the pole at the Lab's rate, mm/yr. */
  equatorSpeed: number
  delta: number
  /** Probe speed at the Lab's rate and at the published rate, mm/yr. */
  speed: number
  publishedSpeed: number
  /** Perpendicular distance of the probe from the rotation axis, km. */
  leverArm: number
  /** Euler longitude of the probe at timeline 0: it starts on the ridge segment of its band. */
  startPsi: number
  /** Where the probe starts (timeline 0): geographic position and its direction of motion. */
  startLat: number
  startLon: number
  startAzimuth: number
  /** Elapsed time, Myr; rotation angle, degrees; distance travelled along the small circle, km. */
  elapsed: number
  rotation: number
  travel: number
  /** Where the probe is after the elapsed time. */
  lat: number
  lon: number
  azimuth: number
  sites: SiteState[]
  /** A site whose small circle the probe is on (within 0.05°), if any. */
  matchedSite?: SiteState
  closure: Closure
}

/** Everything the readouts, the scene and the plate show, for one set of controls and one frame. */
export function plateState(controls: PlateControls, fraction: number): PlateState {
  const pairIndex = Math.max(0, Math.min(PAIRS.length - 1, Math.round(controls.pair)))
  const pair = PAIRS[pairIndex]
  const pole = pairPole(pair)
  const rateScale = controls.rateScale
  const rate = pole.rate * rateScale
  const delta = controls.probe
  const f = Math.max(0, Math.min(1, fraction))
  const elapsed = f * TIMELINE_MYR
  const rotation = rate * elapsed
  const omega = scale(relativeOmega(pair.moving, pair.fixed), rateScale)
  const startPsi = ridgeOffsets(pair)[bandIndex(delta)]
  const start = latLon(pointInPoleFrame(pair, delta, startPsi))
  const now = latLon(pointInPoleFrame(pair, delta, startPsi + rotation))
  const speed = surfaceSpeed(rate, delta)
  const sites = siteStates(pair)
  return {
    pair, pairIndex, pole, rate, rateScale,
    equatorSpeed: surfaceSpeed(rate, 90),
    delta, speed,
    publishedSpeed: surfaceSpeed(pole.rate, delta),
    leverArm: EARTH_RADIUS_KM * Math.sin(delta * DEG),
    startPsi,
    startLat: start.lat, startLon: start.lon,
    startAzimuth: surfaceVelocity(omega, start.lat, start.lon).azimuth,
    elapsed, rotation,
    travel: speed * elapsed,
    lat: now.lat, lon: now.lon,
    azimuth: surfaceVelocity(omega, now.lat, now.lon).azimuth,
    sites,
    matchedSite: sites.find(site => Math.abs(site.delta - delta) < 0.05),
    closure: circuitClosure(pair, rateScale),
  }
}

/** Samples of v(δ) = ω R sin δ for the plate, δ from 0° to 180°. */
export function speedCurve(rate: number, count = 91): { delta: number; speed: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const delta = (180 * i) / (count - 1)
    return { delta, speed: surfaceSpeed(rate, delta) }
  })
}
