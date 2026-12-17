/**
 * Exact Milankovitch daily-mean insolation, Keplerian orbital mechanics, and a synthetic
 * multi-frequency Berger-style 200 kyr orbital history.
 *
 * Conventions and units.
 * - Solar constant at 1 AU: S₀ = 1361 W/m² (Kopp & Lean 2011). Tropical year T = 365.2422 days.
 * - Reference latitude for northern ice-sheet ablation: φ₆₅ = 65° N (Milankovitch 1941).
 * - Present-day J2000 reference orbit: obliquity ε₀ = 23.44°, eccentricity e₀ = 0.0167,
 *   heliocentric longitude of perihelion ϖ₀ = 102.9° (Berger 1978 convention).
 * - Solar longitude λ_s ∈ [0, 2π) is the geocentric true longitude of the Sun along the ecliptic
 *   measured eastward from the March (vernal) equinox: 0° March equinox, 90° June solstice,
 *   180° September equinox, 270° December solstice.
 * - Perihelion longitude ϖ follows Berger (1978): Earth's heliocentric longitude at perihelion
 *   measured from the moving March equinox (equivalently the Sun's geocentric longitude at
 *   aphelion). Earth's true anomaly from perihelion is ν = λ_s − ϖ + π, so the Sun–Earth distance
 *   in AU is r/a = (1 − e²) / (1 + e cos ν) = (1 − e²) / (1 − e cos(λ_s − ϖ)). Today (ϖ = 102.9°)
 *   perihelion occurs near λ_s = 282.9° (early January) and aphelion near λ_s = 102.9° (early July),
 *   so northern summer sits near aphelion.
 * - Climatic precession index P = e sin ϖ: positive at ϖ = 90° (aphelion northern summer, cold),
 *   negative at ϖ = 270° (perihelion northern summer, warm).
 * - Solar declination δ satisfies sin δ = sin ε sin λ_s. Sunrise/sunset half-day hour angle H₀
 *   satisfies cos H₀ = clamp(−tan φ tan δ, −1, 1), with H₀ = π in polar day and H₀ = 0 in polar night.
 * - Angles are in radians internally unless suffixed `Deg`. Irradiance is in W/m², orbital radius
 *   r/a in AU, daylight in hours, season duration in days, and paleoclimate time t in kyr BP (≤ 0).
 */

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI
export const SOLAR_CONSTANT = 1361
export const TROPICAL_YEAR_DAYS = 365.2422
export const TARGET_LATITUDE_DEG = 65

export type OrbitalParams = {
  /** Axial tilt ε in degrees, [22.0, 24.5]. */
  obliquity: number
  /** Orbital eccentricity e, dimensionless [0, 0.06]. */
  eccentricity: number
  /** Berger heliocentric longitude of perihelion ϖ in degrees, [0, 360]. */
  perihelion: number
}

export const PRESENT_ORBIT: OrbitalParams = {
  obliquity: 23.44,
  eccentricity: 0.0167,
  perihelion: 102.9,
}

/** Wrap an angle in radians to [0, 2π). */
export const wrapTau = (angle: number) => ((angle % TAU) + TAU) % TAU

/** Wrap an angle in degrees to [0, 360). */
export const wrapDeg = (angleDeg: number) => ((angleDeg % 360) + 360) % 360

/** Solar declination δ (radians) from obliquity ε and solar longitude λ_s (both radians). */
export function solarDeclination(obliquityRad: number, lambdaRad: number): number {
  const sinDelta = Math.sin(obliquityRad) * Math.sin(lambdaRad)
  return Math.asin(Math.max(-1, Math.min(1, sinDelta)))
}

/**
 * Dimensionless Sun–Earth distance r/a (in AU) at geocentric solar longitude λ_s.
 * With Berger's heliocentric ϖ, true anomaly ν = λ_s − ϖ + π, so cos ν = −cos(λ_s − ϖ).
 */
export function orbitalRadius(eccentricity: number, lambdaRad: number, perihelionRad: number): number {
  const cosNu = -Math.cos(lambdaRad - perihelionRad)
  return (1 - eccentricity * eccentricity) / (1 + eccentricity * cosNu)
}

/**
 * Half-daylight hour angle H₀ ∈ [0, π] (radians) at latitude φ and declination δ.
 * Evaluates −(sin φ sin δ)/(cos φ cos δ) without tan overflow at the poles.
 */
export function sunsetHourAngle(latitudeRad: number, declinationRad: number): number {
  const num = -Math.sin(latitudeRad) * Math.sin(declinationRad)
  const den = Math.cos(latitudeRad) * Math.cos(declinationRad)
  if (den <= 1e-15) {
    if (Math.abs(num) <= 1e-15) return Math.PI / 2
    return num < 0 ? Math.PI : 0
  }
  return Math.acos(Math.max(-1, Math.min(1, num / den)))
}

/**
 * Geometric daily insolation factor f(φ, δ) = H₀ sin φ sin δ + cos φ cos δ sin H₀.
 * Multiplying by (S₀ / π) (a/r)² gives daily-mean top-of-atmosphere insolation in W/m².
 */
export function insolationGeometry(latitudeRad: number, declinationRad: number): number {
  const h0 = sunsetHourAngle(latitudeRad, declinationRad)
  return h0 * Math.sin(latitudeRad) * Math.sin(declinationRad)
    + Math.cos(latitudeRad) * Math.cos(declinationRad) * Math.sin(h0)
}

/** Exact Milankovitch daily-mean top-of-atmosphere insolation Q(φ, λ_s; e, ε, ϖ) in W/m². */
export function dailyInsolation(latitudeDeg: number, lambdaDeg: number, orbit: OrbitalParams): number {
  const phi = latitudeDeg * DEG
  const lam = lambdaDeg * DEG
  const eps = orbit.obliquity * DEG
  const varpi = orbit.perihelion * DEG
  const delta = solarDeclination(eps, lam)
  const rOverA = orbitalRadius(orbit.eccentricity, lam, varpi)
  return (SOLAR_CONSTANT / Math.PI) * (1 / (rOverA * rOverA)) * insolationGeometry(phi, delta)
}

/** Daylight duration in hours at latitude φ and solar longitude λ_s. */
export function daylightHours(latitudeDeg: number, lambdaDeg: number, obliquityDeg: number): number {
  const delta = solarDeclination(obliquityDeg * DEG, lambdaDeg * DEG)
  return (24 / Math.PI) * sunsetHourAngle(latitudeDeg * DEG, delta)
}

/**
 * Exact annual global-mean top-of-atmosphere insolation (W/m²).
 * By Kepler's second law, r² dν/dt is constant, so time-averaging (S₀/4)(a/r)² over one orbit
 * yields exactly (S₀ / 4) (1 − e²)^(−1/2), independent of obliquity ε and perihelion ϖ.
 */
export function globalAnnualMean(eccentricity: number): number {
  return (SOLAR_CONSTANT / 4) / Math.sqrt(1 - eccentricity * eccentricity)
}

/** Solve Kepler's equation E − e sin E = M for eccentric anomaly E (radians) via Newton–Raphson. */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  const m = wrapTau(meanAnomaly)
  if (eccentricity < 1e-12) return m
  let ecc = m + eccentricity * Math.sin(m)
  for (let i = 0; i < 8; i++) {
    const residual = ecc - eccentricity * Math.sin(ecc) - m
    const derivative = 1 - eccentricity * Math.cos(ecc)
    const step = residual / derivative
    ecc -= step
    if (Math.abs(step) < 1e-14) break
  }
  return ecc
}

/** Exact mean anomaly M ∈ [0, 2π) corresponding to geocentric solar longitude λ_s (radians). */
export function meanAnomalyFromLambda(lambdaRad: number, eccentricity: number, perihelionRad: number): number {
  const nu = wrapTau(lambdaRad - perihelionRad + Math.PI)
  const halfNu = nu / 2
  const ecc = 2 * Math.atan2(
    Math.sqrt(1 - eccentricity) * Math.sin(halfNu),
    Math.sqrt(1 + eccentricity) * Math.cos(halfNu),
  )
  return wrapTau(ecc - eccentricity * Math.sin(ecc))
}

/** Geocentric solar longitude λ_s ∈ [0, 2π) at uniform orbital time (mean anomaly M, radians). */
export function lambdaFromMeanAnomaly(meanAnomaly: number, eccentricity: number, perihelionRad: number): number {
  const ecc = solveKepler(meanAnomaly, eccentricity)
  const halfE = ecc / 2
  const nu = 2 * Math.atan2(
    Math.sqrt(1 + eccentricity) * Math.sin(halfE),
    Math.sqrt(1 - eccentricity) * Math.cos(halfE),
  )
  return wrapTau(nu + perihelionRad - Math.PI)
}

/**
 * Exact time-averaged annual-mean insolation at latitude φ (W/m²), evaluated via Kepler's second
 * law: (a/r)² dt = (T / (2π √(1 − e²))) dλ_s, so ϖ drops out identically.
 */
export function annualMeanInsolation(latitudeDeg: number, orbit: OrbitalParams, samples = 360): number {
  const phi = latitudeDeg * DEG
  const eps = orbit.obliquity * DEG
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const lam = TAU * (i + 0.5) / samples
    sum += insolationGeometry(phi, solarDeclination(eps, lam))
  }
  return (SOLAR_CONSTANT / Math.PI) * (sum / samples) / Math.sqrt(1 - orbit.eccentricity * orbit.eccentricity)
}

/**
 * Independent time-domain midpoint quadrature of annual-mean insolation at latitude φ (W/m²),
 * integrating uniformly in mean anomaly M (time) via Newton–Raphson Kepler inversion.
 */
export function annualMeanByTimeQuadrature(latitudeDeg: number, orbit: OrbitalParams, samples = 360): number {
  const varpiRad = orbit.perihelion * DEG
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const m = TAU * (i + 0.5) / samples
    const lamDeg = lambdaFromMeanAnomaly(m, orbit.eccentricity, varpiRad) / DEG
    sum += dailyInsolation(latitudeDeg, lamDeg, orbit)
  }
  return sum / samples
}

/**
 * Duration in days of the northern astronomical summer half-year (March equinox λ_s = 0° to
 * September equinox λ_s = 180°), computed exactly from Kepler's equation.
 */
export function nhSummerLengthDays(eccentricity: number, perihelionDeg: number): number {
  const varpiRad = perihelionDeg * DEG
  const mSpring = meanAnomalyFromLambda(0, eccentricity, varpiRad)
  const mAutumn = meanAnomalyFromLambda(Math.PI, eccentricity, varpiRad)
  const deltaM = wrapTau(mAutumn - mSpring)
  return TROPICAL_YEAR_DAYS * (deltaM / TAU)
}

/**
 * Huybers (2006) integrated summer insolation (GJ/m²) at latitude φ: total radiant energy received
 * over the tropical year on days where daily-mean insolation exceeds `thresholdWm2` (default 275 W/m²).
 */
export function integratedSummerEnergy(
  latitudeDeg: number,
  orbit: OrbitalParams,
  thresholdWm2 = 275,
  samples = 360,
): number {
  const varpiRad = orbit.perihelion * DEG
  const secondsPerStep = (TROPICAL_YEAR_DAYS * 86400) / samples
  let joules = 0
  for (let i = 0; i < samples; i++) {
    const m = TAU * (i + 0.5) / samples
    const lamDeg = lambdaFromMeanAnomaly(m, orbit.eccentricity, varpiRad) / DEG
    const q = dailyInsolation(latitudeDeg, lamDeg, orbit)
    if (q > thresholdWm2) joules += q * secondsPerStep
  }
  return joules / 1e9
}

/**
 * Multi-frequency Berger-style synthetic orbital evolution over the past 200 kyr (tKyr ∈ [-200, 0]),
 * combining the canonical 100 kyr (+ 405 kyr) eccentricity modulation, 41 kyr (+ 53.6 kyr) obliquity
 * cycle, and 23 kyr climatic precession cycle, anchored exactly to PRESENT_ORBIT at tKyr = 0.
 */
export function bergerSyntheticOrbit(tKyr: number): OrbitalParams {
  // Eccentricity: 100 kyr primary + 405 kyr long-period beat, peaking ~0.050 near -120 kyr (Eemian).
  const p1 = TAU * (120 / 100)
  const p2 = TAU * (155 / 405)
  const a1 = 0.0165
  const a2 = 0.0135
  const eBar = PRESENT_ORBIT.eccentricity - a1 * Math.cos(p1) - a2 * Math.cos(p2)
  const eccentricity = Math.max(0.002, eBar + a1 * Math.cos(TAU * tKyr / 100 + p1) + a2 * Math.cos(TAU * tKyr / 405 + p2))

  // Obliquity: 41 kyr primary + 53.6 kyr modulation, peaking near -10 kyr (early Holocene), within [22.2°, 24.5°].
  const q1 = TAU * (10 / 41.0)
  const q2 = TAU * (12 / 53.6)
  const b1 = 0.90
  const b2 = 0.22
  const epsBar = PRESENT_ORBIT.obliquity - b1 * Math.cos(q1) - b2 * Math.cos(q2)
  const obliquity = epsBar + b1 * Math.cos(TAU * tKyr / 41.0 + q1) + b2 * Math.cos(TAU * tKyr / 53.6 + q2)

  // Precession: 23 kyr cycle advancing 360° per 23 kyr, anchored at 102.9° today.
  const perihelion = wrapDeg(PRESENT_ORBIT.perihelion + 360 * (tKyr / 23.0))
  return { obliquity, eccentricity, perihelion }
}

export type MilankovitchEpoch = {
  tKyr: number
  orbit: OrbitalParams
  june65N: number
  circularJune65N: number
}

export type AnnualSample = {
  lambdaDeg: number
  insolation65N: number
}

let seriesCache: MilankovitchEpoch[] | undefined

/** Cached 200 kyr synthetic Milankovitch history (-200 to 0 kyr BP, 1 kyr step). */
export function milankovitchSeries(): MilankovitchEpoch[] {
  if (seriesCache) return seriesCache
  const points: MilankovitchEpoch[] = []
  for (let i = 0; i <= 200; i++) {
    const tKyr = -200 + i
    const orbit = bergerSyntheticOrbit(tKyr)
    const june65N = dailyInsolation(TARGET_LATITUDE_DEG, 90, orbit)
    const circularJune65N = dailyInsolation(TARGET_LATITUDE_DEG, 90, { ...orbit, eccentricity: 0 })
    points.push({ tKyr, orbit, june65N, circularJune65N })
  }
  seriesCache = points
  return points
}

export const PRESENT_JUNE_65N = dailyInsolation(TARGET_LATITUDE_DEG, 90, PRESENT_ORBIT)
export const CIRCULAR_GLOBAL_MEAN = SOLAR_CONSTANT / 4

let referenceAnnualCache: AnnualSample[] | undefined

/** Cached present-day 65°N daily insolation across solar longitude 0° to 360° (145 points). */
export function presentReferenceAnnual(): AnnualSample[] {
  if (referenceAnnualCache) return referenceAnnualCache
  referenceAnnualCache = sampleAnnualCurve(PRESENT_ORBIT, 144)
  return referenceAnnualCache
}

export function sampleAnnualCurve(orbit: OrbitalParams, segments = 144): AnnualSample[] {
  const samples: AnnualSample[] = []
  for (let i = 0; i <= segments; i++) {
    const lambdaDeg = (360 * i) / segments
    samples.push({ lambdaDeg, insolation65N: dailyInsolation(TARGET_LATITUDE_DEG, lambdaDeg, orbit) })
  }
  return samples
}

type OrbitDerived = {
  june65N: number
  juneDeltaVsPresent: number
  globalMean: number
  globalMeanPctVsCircular: number
  annualMean65N: number
  nhSummerDays: number
  precessionIndex: number
  annualCurve: AnnualSample[]
}

export type OrbitalFrameState = OrbitDerived & {
  orbit: OrbitalParams
  fraction: number
  lambdaDeg: number
  declinationDeg: number
  rOverA: number
  insolation65N: number
  daylight65N: number
}

let orbitDerivedCache: { key: string; derived: OrbitDerived } | undefined
let frameCache: { key: string; state: OrbitalFrameState } | undefined

function derivedFor(orbit: OrbitalParams): OrbitDerived {
  const key = `${orbit.obliquity}|${orbit.eccentricity}|${orbit.perihelion}`
  if (orbitDerivedCache?.key === key) return orbitDerivedCache.derived
  const june65N = dailyInsolation(TARGET_LATITUDE_DEG, 90, orbit)
  const globalMean = globalAnnualMean(orbit.eccentricity)
  const derived: OrbitDerived = {
    june65N,
    juneDeltaVsPresent: june65N - PRESENT_JUNE_65N,
    globalMean,
    globalMeanPctVsCircular: 100 * (globalMean / CIRCULAR_GLOBAL_MEAN - 1),
    annualMean65N: annualMeanInsolation(TARGET_LATITUDE_DEG, orbit, 180),
    nhSummerDays: nhSummerLengthDays(orbit.eccentricity, orbit.perihelion),
    precessionIndex: orbit.eccentricity * Math.sin(orbit.perihelion * DEG),
    annualCurve: sampleAnnualCurve(orbit, 144),
  }
  orbitDerivedCache = { key, derived }
  return derived
}

/**
 * Full cached orbital state for the Lab: scene, readouts, and plate share one fast evaluation.
 * Timeline fraction ∈ [0, 1] maps linearly to solar longitude λ_s ∈ [0°, 360°].
 */
export function orbitalState(orbit: OrbitalParams, fraction: number): OrbitalFrameState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const key = `${orbit.obliquity}|${orbit.eccentricity}|${orbit.perihelion}|${clamped}`
  if (frameCache?.key === key) return frameCache.state
  const lambdaDeg = clamped * 360
  const lamRad = lambdaDeg * DEG
  const epsRad = orbit.obliquity * DEG
  const varpiRad = orbit.perihelion * DEG
  const deltaRad = solarDeclination(epsRad, lamRad)
  const rOverA = orbitalRadius(orbit.eccentricity, lamRad, varpiRad)
  const insolation65N = dailyInsolation(TARGET_LATITUDE_DEG, lambdaDeg, orbit)
  const daylight65N = daylightHours(TARGET_LATITUDE_DEG, lambdaDeg, orbit.obliquity)
  const state: OrbitalFrameState = {
    ...derivedFor(orbit),
    orbit,
    fraction: clamped,
    lambdaDeg,
    declinationDeg: deltaRad / DEG,
    rOverA,
    insolation65N,
    daylight65N,
  }
  frameCache = { key, state }
  return state
}
