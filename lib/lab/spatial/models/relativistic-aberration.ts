/**
 * Relativistic aberration and Doppler beaming of a distant star field, seen by an inertial observer.
 *
 * Frames, units and sign conventions.
 * - The star frame S is the frame in which the stars are at rest. The observer frame S′ moves at
 *   velocity +β x̂ through S (β = v/c, 0 ≤ β < 1, c = 1). Both frames share the observation event,
 *   so the stars are treated as infinitely distant: only the direction and frequency of each
 *   arriving photon matter, never a position.
 * - θ is the angle between the direction of motion +x̂ and the direction TO a star, measured in S
 *   (the direction a co-located observer at rest in S would point). θ′ is the same angle measured
 *   in S′. Both lie in [0, π]. The azimuth φ about +x̂ is unchanged by the boost.
 * - A photon arriving from the star direction n̂ travels along −n̂: k^μ = ω (1, −n̂). Boosting it
 *   gives ω′ = γ ω (1 + β cos θ) and cos θ′ = (cos θ + β) / (1 + β cos θ).
 * - The Doppler factor is D = ν′/ν = γ (1 + β cos θ) = 1 / (γ (1 − β cos θ′)). D > 1 is a blueshift.
 * - Rapidity η = artanh β. The head-on Doppler factor is D₀ = e^η = √((1 + β)/(1 − β)), and in
 *   half-angle (stereographic) form the whole map is tan(θ′/2) = e^(−η) tan(θ/2).
 * - Solid angle: dΩ′ = dΩ / D². With the Lorentz invariant I_ν/ν³ (Rybicki & Lightman 1979, §4.9)
 *   the specific intensity obeys I′_ν′ = D³ I_ν, the bolometric intensity I′ = D⁴ I, and the
 *   bolometric flux of an unresolved star F′ = D² F. Stars per steradian rise by D².
 * - Angles are radians unless a name ends in `Deg`. Temperatures are kelvin, speeds km/s.
 */
import type { Vec3 } from '../types'

/** Radians per degree. */
export const DEG = Math.PI / 180
/** Speed of light in km/s (exact, SI). */
export const C_KM_S = 299792.458
/** Mean orbital speed of the Earth in km/s (NASA Earth fact sheet). */
export const EARTH_ORBITAL_SPEED_KM_S = 29.78
/** Speed of the Solar System barycentre through the CMB frame in km/s (Planck 2018 results I). */
export const SOLAR_CMB_SPEED_KM_S = 369.82
/** CMB monopole temperature in kelvin (Fixsen 2009). */
export const CMB_TEMPERATURE_K = 2.7255
/** Nominal solar effective temperature in kelvin (IAU 2015 Resolution B3). */
export const SUN_EFFECTIVE_TEMPERATURE_K = 5772
/** Wien displacement constant in nm·K (CODATA 2018, exact from the 2019 SI). */
export const WIEN_NM_K = 2.897771955e6
/** Standard gravity in m/s² (exact by definition). */
export const STANDARD_GRAVITY_M_S2 = 9.80665
/** Seconds in a Julian year. */
export const JULIAN_YEAR_S = 31557600
/** Conventional limits of the visible band in nanometres. */
export const VISIBLE_BAND_NM = [380, 750] as const
/** Arcseconds per radian. */
export const ARCSEC_PER_RAD = (180 * 3600) / Math.PI
/** Number of marker stars: one per equal area of the rest-frame sky. */
export const STAR_COUNT = 144
/** Rest-frame angular radius of the highlighted sky patch, degrees. */
export const PATCH_RADIUS_DEG = 10

/** A photon four-momentum (ω, k_x, k_y, k_z) with c = 1. */
export type FourVector = [number, number, number, number]

/** Doppler class by octave: 3 = D ≥ 2, 2 = 1 ≤ D < 2, 1 = ½ ≤ D < 1, 0 = D < ½. */
export type DopplerClass = 0 | 1 | 2 | 3

export type AberrationControls = {
  /** Cruise speed β = v/c reached at the middle of the timeline. */
  beta: number
  /** Rest-frame angle θ of the highlighted source from the direction of motion, degrees. */
  source: number
}

export type SkyPatch = {
  /** Angle of the image circle's centre from +x̂, radians (signed continuation of θ′). */
  centre: number
  /** Angular radius ρ′ of the image circle, radians. */
  radius: number
  /** Exact solid-angle ratio Ω′/Ω of the patch. */
  solidAngleRatio: number
}

export type StarCensus = {
  /** Stars in each Doppler class, indexed by `DopplerClass`. */
  byClass: [number, number, number, number]
  /** Stars with D > 1. */
  blueshifted: number
  /** Stars ahead of the rest-frame 90° circle, which is every star inside the forward cone. */
  inCone: number
}

export type AberrationState = {
  /** Timeline fraction clamped to [0, 1]. */
  fraction: number
  /** Speed at this timeline position. */
  beta: number
  gamma: number
  rapidity: number
  /** Half-angle of the cone that holds the rest-frame forward hemisphere, arccos β. */
  coneHalfAngle: number
  /** Fraction of the observer's sky inside that cone, (1 − β)/2. */
  coneSkyFraction: number
  /** Doppler factor dead ahead, e^η. */
  dopplerAhead: number
  /** Doppler factor dead astern, e^(−η). */
  dopplerAstern: number
  /** Apparent angle θ′ of the D = 1 circle. */
  noShiftApparent: number
  /** Rest-frame angle θ of the D = 1 circle, π − noShiftApparent. */
  noShiftRest: number
  /** Share of the bolometric power of an isotropic sky that arrives from inside the cone. */
  conePowerShare: number
  /** Energy density of an isotropic radiation field relative to the star frame, γ²(1 + β²/3). */
  energyDensityGain: number
  /** Rest-frame angle θ of the highlighted source. */
  sourceRest: number
  /** Apparent angle θ′ of the highlighted source. */
  sourceApparent: number
  /** Doppler factor of the highlighted source. */
  sourceDoppler: number
  /** Image of the 10° patch around the highlighted source. */
  patch: SkyPatch
  census: StarCensus
}

/** Lorentz factor γ = 1/√(1 − β²). */
export function lorentzFactor(beta: number): number {
  return 1 / Math.sqrt(1 - beta * beta)
}

/** Rapidity η = artanh β. */
export function rapidity(beta: number): number {
  return Math.atanh(beta)
}

/** Head-on Doppler factor D₀ = √((1 + β)/(1 − β)) = e^η. */
export function headOnDoppler(beta: number): number {
  return Math.sqrt((1 + beta) / (1 - beta))
}

/**
 * Apparent angle θ′ of a source at rest-frame angle θ ∈ [0, π].
 * sin θ′ = sin θ / (γ (1 + β cos θ)) and cos θ′ = (cos θ + β) / (1 + β cos θ) share a positive
 * denominator, so atan2 of the numerators is exact at both poles.
 */
export function apparentAngle(theta: number, beta: number): number {
  return Math.atan2(Math.sin(theta) / lorentzFactor(beta), Math.cos(theta) + beta)
}

/** Inverse map: rest-frame angle θ of a source seen at apparent angle θ′ (swap β → −β). */
export function restAngle(thetaPrime: number, beta: number): number {
  return Math.atan2(Math.sin(thetaPrime) / lorentzFactor(beta), Math.cos(thetaPrime) - beta)
}

/**
 * Half-angle form tan(θ′/2) = e^(−η) tan(θ/2), written with atan2 so that it continues smoothly
 * through both poles for −2π < θ < 2π. Agrees with `apparentAngle` on [0, π].
 */
export function apparentAngleSigned(theta: number, beta: number): number {
  return 2 * Math.atan2(Math.sin(theta / 2) / headOnDoppler(beta), Math.cos(theta / 2))
}

/** Doppler factor D = ν′/ν from the rest-frame angle: γ (1 + β cos θ). */
export function dopplerFromRest(theta: number, beta: number): number {
  return lorentzFactor(beta) * (1 + beta * Math.cos(theta))
}

/** Doppler factor D = ν′/ν from the apparent angle: 1 / (γ (1 − β cos θ′)). */
export function dopplerFromApparent(thetaPrime: number, beta: number): number {
  return 1 / (lorentzFactor(beta) * (1 - beta * Math.cos(thetaPrime)))
}

/** Half-angle of the cone that holds every source with θ < 90°: θ′(90°) = arccos β. */
export function coneHalfAngle(beta: number): number {
  return Math.acos(beta)
}

/** Fraction of the full sky inside a cap of the given half-angle: (1 − cos α)/2. */
export function capSkyFraction(halfAngle: number): number {
  return (1 - Math.cos(halfAngle)) / 2
}

/**
 * Apparent angle of the circle with no Doppler shift. D = 1 gives cos θ′ = (γ − 1)/(γ β), which
 * equals β / (1 + √(1 − β²)) = tanh(η/2). The limit β → 0 is 90°.
 */
export function noShiftApparentAngle(beta: number): number {
  return Math.acos(beta / (1 + Math.sqrt(1 - beta * beta)))
}

/** Rest-frame angle of the same circle. cos θ = −tanh(η/2), so it is the supplement. */
export function noShiftRestAngle(beta: number): number {
  return Math.PI - noShiftApparentAngle(beta)
}

/**
 * Apparent angle at which the Doppler factor equals `level`, or undefined when no direction in the
 * sky reaches it. From D = 1/(γ (1 − β cos θ′)): cos θ′ = (1 − 1/(γ D)) / β.
 */
export function dopplerContourApparentAngle(level: number, beta: number): number | undefined {
  if (beta <= 0) return undefined
  const cosine = (1 - 1 / (lorentzFactor(beta) * level)) / beta
  return Math.abs(cosine) <= 1 ? Math.acos(cosine) : undefined
}

/** Local solid-angle ratio dΩ′/dΩ = 1/D² at rest-frame angle θ. */
export function solidAngleRatio(theta: number, beta: number): number {
  const doppler = dopplerFromRest(theta, beta)
  return 1 / (doppler * doppler)
}

/** Lorentz boost of a four-vector into the frame moving at +β along x. */
export function boostAlongX([w, kx, ky, kz]: FourVector, beta: number): FourVector {
  const gamma = lorentzFactor(beta)
  return [gamma * (w - beta * kx), gamma * (kx - beta * w), ky, kz]
}

/**
 * Apparent direction and Doppler factor of a source in rest-frame direction n̂, found by boosting
 * the arriving photon k^μ = (1, −n̂) rather than by the angle formulas. The scene places every
 * star with this function, and the tests compare it against the closed forms.
 */
export function aberrateDirection(direction: Vec3, beta: number): { direction: Vec3; doppler: number } {
  const [w, kx, ky, kz] = boostAlongX([1, -direction[0], -direction[1], -direction[2]], beta)
  return { direction: [-kx / w, -ky / w, -kz / w], doppler: w }
}

/** Unit vector at polar angle θ from +x̂ and azimuth φ measured from +ŷ toward +ẑ. */
export function directionAt(theta: number, azimuth = 0): Vec3 {
  const s = Math.sin(theta)
  return [Math.cos(theta), s * Math.cos(azimuth), s * Math.sin(azimuth)]
}

/**
 * Share of the bolometric power of an isotropic sky that arrives from inside the forward cone.
 * Power per steradian scales as D⁴ and dΩ′ = dΩ/D², so the share is ∫₀¹ (1 + βμ)² dμ over
 * ∫₋₁¹ (1 + βμ)² dμ = (3 + 3β + β²)/(6 + 2β²), with μ = cos θ.
 */
export function conePowerShare(beta: number): number {
  return (3 + 3 * beta + beta * beta) / (6 + 2 * beta * beta)
}

/**
 * Energy density of an isotropic radiation field in the moving frame, relative to the star frame:
 * the sky average of D⁴, which is T′⁰⁰/T⁰⁰ = γ² (1 + β²/3) for pressure p = u/3.
 */
export function energyDensityGain(beta: number): number {
  const gamma = lorentzFactor(beta)
  return gamma * gamma * (1 + (beta * beta) / 3)
}

/** Average of f(θ′) over the observer's sky by composite Simpson quadrature in cos θ′. */
export function observerSkyAverage(fn: (thetaPrime: number) => number, intervals = 2000): number {
  const n = intervals % 2 === 0 ? intervals : intervals + 1
  const h = 2 / n
  let sum = 0
  for (let i = 0; i <= n; i++) {
    const mu = -1 + i * h
    const weight = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2
    sum += weight * fn(Math.acos(Math.min(1, Math.max(-1, mu))))
  }
  return (sum * h) / 6
}

/**
 * Image of the circle of rest-frame angular radius ρ centred at angle θ_c on the azimuth-0
 * meridian. The map is conformal on the sphere, so the image is again a circle. Its diameter lies
 * on the same meridian, between the images of θ_c − ρ and θ_c + ρ.
 */
export function patchImage(thetaCentre: number, patchRadius: number, beta: number): SkyPatch {
  const near = apparentAngleSigned(thetaCentre - patchRadius, beta)
  const far = apparentAngleSigned(thetaCentre + patchRadius, beta)
  const radius = (far - near) / 2
  return {
    centre: (far + near) / 2,
    radius,
    solidAngleRatio: (1 - Math.cos(radius)) / (1 - Math.cos(patchRadius)),
  }
}

/** Doppler class by octave. */
export function dopplerClass(doppler: number): DopplerClass {
  if (doppler >= 2) return 3
  if (doppler >= 1) return 2
  if (doppler >= 0.5) return 1
  return 0
}

let cachedStars: Vec3[] | undefined

/**
 * Deterministic marker stars: a Fibonacci lattice about the direction of motion. Star i sits at
 * cos θ = 1 − (2i + 1)/N, so each star owns an equal 4π/N of the rest-frame sky and any cap about
 * the axis holds its exact share to within one star. Azimuth advances by the golden angle.
 */
export function starField(): Vec3[] {
  if (cachedStars) return cachedStars
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  cachedStars = Array.from({ length: STAR_COUNT }, (_, i) => {
    const cosine = 1 - (2 * i + 1) / STAR_COUNT
    return directionAt(Math.acos(cosine), i * goldenAngle)
  })
  return cachedStars
}

/** Count the marker stars by Doppler class at speed β. */
export function starCensus(beta: number): StarCensus {
  const byClass: [number, number, number, number] = [0, 0, 0, 0]
  let blueshifted = 0
  let inCone = 0
  for (const star of starField()) {
    const doppler = aberrateDirection(star, beta).doppler
    byClass[dopplerClass(doppler)] += 1
    if (doppler > 1) blueshifted += 1
    if (star[0] > 0) inCone += 1
  }
  return { byClass, blueshifted, inCone }
}

/**
 * Speed at a timeline fraction. The rapidity climbs linearly to artanh β at the midpoint and
 * falls back, which is a flight at constant proper acceleration with a flip at half-way
 * (η = a τ / c). The midpoint returns β itself, not tanh(artanh β).
 */
export function speedAtFraction(beta: number, fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  const ramp = 1 - Math.abs(2 * f - 1)
  if (ramp >= 1) return beta
  return Math.tanh(rapidity(beta) * ramp)
}

/**
 * Proper time in Julian years to reach a rapidity from rest at constant proper acceleration:
 * η = a τ / c, so τ = η c / a.
 */
export function properTimeYears(targetRapidity: number, accelerationMS2 = STANDARD_GRAVITY_M_S2): number {
  return (targetRapidity * C_KM_S * 1000) / accelerationMS2 / JULIAN_YEAR_S
}

/** Blackbody temperature after a Doppler shift: a Planck spectrum stays Planckian with T′ = D T. */
export function shiftedTemperature(temperatureK: number, doppler: number): number {
  return temperatureK * doppler
}

/** Wien peak wavelength in nanometres for a blackbody at T kelvin. */
export function wienPeakNm(temperatureK: number): number {
  return WIEN_NM_K / temperatureK
}

/** First-order aberration of a source abeam in arcseconds: arcsin β, the tilt from 90°. */
export function abeamShiftArcsec(speedKmS: number): number {
  return Math.asin(speedKmS / C_KM_S) * ARCSEC_PER_RAD
}

/** Dipole amplitude β T₀ of an isotropic blackbody sky, in microkelvin. */
export function dipoleAmplitudeMicroK(speedKmS: number, temperatureK = CMB_TEMPERATURE_K): number {
  return (speedKmS / C_KM_S) * temperatureK * 1e6
}

let cached: { key: string; state: AberrationState } | undefined

/** One shared state per frame, so the scene, the readouts and the plate agree digit for digit. */
export function aberrationState({ beta, source }: AberrationControls, fraction: number): AberrationState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const key = `${beta}|${source}|${clamped}`
  if (cached?.key === key) return cached.state
  const speed = speedAtFraction(beta, clamped)
  const sourceRest = source * DEG
  const state: AberrationState = {
    fraction: clamped,
    beta: speed,
    gamma: lorentzFactor(speed),
    rapidity: rapidity(speed),
    coneHalfAngle: coneHalfAngle(speed),
    coneSkyFraction: capSkyFraction(coneHalfAngle(speed)),
    dopplerAhead: headOnDoppler(speed),
    dopplerAstern: 1 / headOnDoppler(speed),
    noShiftApparent: noShiftApparentAngle(speed),
    noShiftRest: noShiftRestAngle(speed),
    conePowerShare: conePowerShare(speed),
    energyDensityGain: energyDensityGain(speed),
    sourceRest,
    sourceApparent: apparentAngle(sourceRest, speed),
    sourceDoppler: dopplerFromRest(sourceRest, speed),
    patch: patchImage(sourceRest, PATCH_RADIUS_DEG * DEG, speed),
    census: starCensus(speed),
  }
  cached = { key, state }
  return state
}
