/**
 * Barotropic Rossby planetary waves on a mid-latitude beta-plane (45° N).
 *
 * Conventions and units.
 * - Reference latitude λ₀ = 45° N on a spherical Earth of mean radius R_E = 6.371 × 10⁶ m and
 *   rotation rate Ω = 7.2921 × 10⁻⁵ rad s⁻¹.
 * - Tangent beta-plane coordinates: x points east along the 45° N parallel, y points north from
 *   λ₀, and z points radially outward (local vertical). East longitude ϕ is related to zonal
 *   distance by x = a₀ ϕ, where a₀ = R_E cos λ₀ ≈ 4.505 × 10⁶ m is the parallel radius.
 * - Planetary vorticity f(y) = f₀ + β y with f₀ = 2Ω sin λ₀ ≈ 1.031 × 10⁻⁴ s⁻¹ and
 *   β = 2Ω cos λ₀ / R_E ≈ 1.619 × 10⁻¹¹ m⁻¹ s⁻¹.
 * - Fundamental zonal wavenumber k₀ = 1 / (R_E cos λ₀) ≈ 2.220 × 10⁻⁷ m⁻¹ corresponds to one
 *   full wavelength around the 45° N latitude circle (circumference L₀ = 2π a₀ ≈ 28,306 km).
 *   A wave of zonal wavenumber m and dimensionless meridional confinement γ = l / k₀ has
 *   k = m k₀ and l = γ k₀, both in m⁻¹.
 * - Potential vorticity conservation D(ζ + f)/Dt = 0 in a uniform eastward mean flow U (m s⁻¹)
 *   gives exact dispersion ω = U k − β k / (k² + l²), zonal phase speed c_x = ω / k =
 *   U − β / (k² + l²), and zonal group velocity c_gx = ∂ω / ∂k = U + β (k² − l²) / (k² + l²)².
 * - Sign convention for a meander η(x, t) = η₀ cos(k x − ω t) (northward positive):
 *   a northward ridge (η > 0) sits at higher planetary vorticity (Δf = +β η > 0) and acquires
 *   negative (anticyclonic, clockwise) relative vorticity ζ = −β η < 0; a southward trough
 *   (η < 0) sits at lower planetary vorticity (Δf < 0) and acquires positive (cyclonic,
 *   anticlockwise) relative vorticity ζ = −β η > 0, keeping ζ + Δf = 0 identically.
 * - All speeds are in m s⁻¹, lengths in m (unless suffixed `Km`), vorticities in s⁻¹, times in s
 *   (unless suffixed `Days`), and angles in radians (unless suffixed `Deg`).
 */

export const DEG = Math.PI / 180
const TAU = 2 * Math.PI

export const EARTH_RADIUS = 6.371e6
export const EARTH_OMEGA = 7.2921e-5
export const REFERENCE_LATITUDE_DEG = 45
export const REFERENCE_LATITUDE = REFERENCE_LATITUDE_DEG * DEG

export const CORIOLIS_F0 = 2 * EARTH_OMEGA * Math.sin(REFERENCE_LATITUDE)
export const ROSSBY_BETA = (2 * EARTH_OMEGA * Math.cos(REFERENCE_LATITUDE)) / EARTH_RADIUS
export const LATITUDE_CIRCLE_RADIUS = EARTH_RADIUS * Math.cos(REFERENCE_LATITUDE)
export const LATITUDE_CIRCUMFERENCE = TAU * LATITUDE_CIRCLE_RADIUS
export const FUNDAMENTAL_K0 = 1 / LATITUDE_CIRCLE_RADIUS
/** Characteristic planetary phase speed β / k₀² = 2Ω R_E cos³ λ₀ ≈ 328.51 m s⁻¹. */
export const PLANETARY_SPEED_SCALE = ROSSBY_BETA / (FUNDAMENTAL_K0 * FUNDAMENTAL_K0)

/** Reference meridional meander amplitude: 8° of latitude (≈ 889.6 km), giving Ro ≈ 0.14. */
export const MEANDER_LATITUDE_DEG = 8
export const MEANDER_AMPLITUDE_M = EARTH_RADIUS * MEANDER_LATITUDE_DEG * DEG
export const VORTICITY_AMPLITUDE = ROSSBY_BETA * MEANDER_AMPLITUDE_M

export const DAY_SECONDS = 86400
/** Full timeline span in days; inspectionStart = 0.5 corresponds to Day 1.50. */
export const TIMELINE_DAYS = 3
export const WAVENUMBER_MIN = 2
export const WAVENUMBER_MAX = 8

export type RossbyControls = {
  /** Mean eastward jet speed U in m s⁻¹. */
  wind: number
  /** Integer zonal wavenumber m (cycles around the 45° N parallel). */
  wavenumber: number
  /** Dimensionless meridional confinement ratio l / k₀. */
  meridional: number
}

export type StreamlinePoint = {
  /** Wave phase θ = m Δϕ − ω t (radians). */
  phase: number
  /** Northward displacement η (m). */
  eta: number
  /** Latitude λ = λ₀ + η / R_E (radians). */
  latitude: number
  /** Beta-plane planetary vorticity anomaly Δf = +β η (s⁻¹). */
  deltaF: number
  /** Exact spherical planetary vorticity anomaly 2Ω (sin λ − sin λ₀) (s⁻¹). */
  sphericalDeltaF: number
  /** Relative vorticity ζ = −β η (s⁻¹). */
  zeta: number
  /** Perturbation streamfunction ψ' (m² s⁻¹). */
  streamfunction: number
  /** Meridional velocity v = ∂ψ' / ∂x (m s⁻¹). */
  meridionalVelocity: number
  /** Linearised potential vorticity anomaly ζ + Δf (s⁻¹); identically 0. */
  pvAnomaly: number
}

export type RossbyState = {
  wind: number
  wavenumber: number
  meridional: number
  fraction: number
  timeSeconds: number
  timeDays: number
  k: number
  l: number
  wavelengthKm: number
  omega: number
  phaseSpeed: number
  intrinsicPhaseSpeed: number
  groupSpeed: number
  intrinsicGroupSpeed: number
  meridionalGroupSpeed: number
  periodDays: number
  stationaryWavenumber: number | null
  stationaryWind: number
  phaseShiftRad: number
  phaseShiftDeg: number
  windShiftRad: number
  windShiftDeg: number
  groupShiftRad: number
  groupShiftDeg: number
  vorticityAmplitude: number
  rossbyNumber: number
  meridionalWindMax: number
  sphericalRidgeDeltaF: number
  sphericalTroughDeltaF: number
  phaseCurve: [number, number][]
  groupCurve: [number, number][]
}

/** Zonal wavenumber k = m k₀ (m⁻¹). */
export const zonalWavenumber = (m: number) => m * FUNDAMENTAL_K0

/** Meridional wavenumber l = (l / k₀) k₀ (m⁻¹). */
export const meridionalWavenumber = (meridional: number) => meridional * FUNDAMENTAL_K0

/** Exact barotropic Rossby angular frequency ω = U k − β k / (k² + l²) (rad s⁻¹). */
export function rossbyFrequency(wind: number, m: number, meridional: number) {
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  return wind * k - (ROSSBY_BETA * k) / (k * k + l * l)
}

/** Exact zonal phase speed c_x = ω / k = U − β / (k² + l²) (m s⁻¹). */
export function phaseSpeed(wind: number, m: number, meridional: number) {
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  return wind - ROSSBY_BETA / (k * k + l * l)
}

/** Exact zonal group speed c_gx = ∂ω / ∂k = U + β (k² − l²) / (k² + l²)² (m s⁻¹). */
export function groupSpeed(wind: number, m: number, meridional: number) {
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  const k2 = k * k
  const l2 = l * l
  const total2 = k2 + l2
  return wind + (ROSSBY_BETA * (k2 - l2)) / (total2 * total2)
}

/** Exact meridional group speed c_gy = ∂ω / ∂l = 2 β k l / (k² + l²)² (m s⁻¹). */
export function meridionalGroupSpeed(m: number, meridional: number) {
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  const total2 = k * k + l * l
  return (2 * ROSSBY_BETA * k * l) / (total2 * total2)
}

/**
 * Exact stationary zonal wavenumber m_s solving c_x(m_s) = 0:
 * m_s = √(β / (U k₀²) − (l / k₀)²).
 * Returns null if U ≤ 0 (every finite mode propagates west) or if β / (U k₀²) ≤ (l / k₀)²
 * (every mode propagates east).
 */
export function stationaryWavenumber(wind: number, meridional: number): number | null {
  if (wind <= 0) return null
  const m2 = PLANETARY_SPEED_SCALE / wind - meridional * meridional
  return m2 > 0 ? Math.sqrt(m2) : null
}

/** Mean eastward wind speed U_s = β / (k² + l²) at which mode (m, l/k₀) freezes stationary (m s⁻¹). */
export function stationaryWindSpeed(m: number, meridional: number) {
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  return ROSSBY_BETA / (k * k + l * l)
}

/**
 * Peak eastward intrinsic group speed for fixed meridional confinement γ = l / k₀ > 0:
 * occurs at m = √3 γ with (c_gx − U)_max = β / (8 l²).
 */
export function peakEastwardGroupMode(meridional: number) {
  if (meridional <= 0) return { m: 0, intrinsicGroupSpeed: Infinity }
  const l = meridionalWavenumber(meridional)
  return { m: Math.SQRT2 * Math.sqrt(1.5) * meridional, intrinsicGroupSpeed: ROSSBY_BETA / (8 * l * l) }
}

/**
 * Evaluate the linearised Rossby streamline, vorticity balance and streamfunction at longitude
 * offset `longitudeOffsetRad` from the launch meridian and timeline fraction `fraction`.
 */
export function streamlineAt(controls: RossbyControls, fraction: number, longitudeOffsetRad: number): StreamlinePoint {
  const f = Math.min(1, Math.max(0, fraction))
  const t = f * TIMELINE_DAYS * DAY_SECONDS
  const k = zonalWavenumber(controls.wavenumber)
  const l = meridionalWavenumber(controls.meridional)
  const omega = rossbyFrequency(controls.wind, controls.wavenumber, controls.meridional)
  const phase = controls.wavenumber * longitudeOffsetRad - omega * t
  const cos = Math.cos(phase)
  const sin = Math.sin(phase)
  const eta = MEANDER_AMPLITUDE_M * cos
  const latitude = REFERENCE_LATITUDE + eta / EARTH_RADIUS
  const deltaF = ROSSBY_BETA * eta
  const sphericalDeltaF = 2 * EARTH_OMEGA * (Math.sin(latitude) - Math.sin(REFERENCE_LATITUDE))
  const zeta = -deltaF
  const total2 = k * k + l * l
  const streamfunction = (VORTICITY_AMPLITUDE / total2) * cos
  const meridionalVelocity = -((VORTICITY_AMPLITUDE * k) / total2) * sin
  return {
    phase,
    eta,
    latitude,
    deltaF,
    sphericalDeltaF,
    zeta,
    streamfunction,
    meridionalVelocity,
    pvAnomaly: zeta + deltaF,
  }
}

/**
 * Independent pseudospectral RK4 integrator of the linearised barotropic potential vorticity PDE
 * on the periodic 45° N beta-plane channel:
 *
 *   ∂ζ/∂t = −U ∂ζ/∂x − β ∂ψ/∂x,    (∂²/∂x² − l²) ψ = ζ,    ∂η/∂t = −U ∂η/∂x + ∂ψ/∂x.
 *
 * Used to verify the closed-form dispersion, conservation of potential vorticity, enstrophy and
 * kinetic energy, and wavepacket group velocity independently of the analytical formulas.
 */
export type ChannelSimulation = {
  longitudes: number[]
  zeta: number[]
  eta: number[]
  psi: number[]
  meridionalVelocity: number[]
  energyDensity: number[]
  enstrophy: number
  kineticEnergy: number
  maxPvResidual: number
  energyCentroidRad: number
}

function spectralOps(field: number[], l: number) {
  const n = field.length
  const half = n >> 1
  const cosC = new Float64Array(half + 1)
  const sinC = new Float64Array(half + 1)
  for (let mode = 0; mode <= half; mode++) {
    let re = 0
    let im = 0
    const step = (TAU * mode) / n
    for (let j = 0; j < n; j++) {
      const angle = step * j
      re += field[j] * Math.cos(angle)
      im -= field[j] * Math.sin(angle)
    }
    cosC[mode] = re / n
    sinC[mode] = im / n
  }

  const dfdx = new Array<number>(n).fill(0)
  const psi = new Array<number>(n).fill(0)
  const dpsiDx = new Array<number>(n).fill(0)
  const l2 = l * l

  if (l2 > 0) {
    const psi0 = -cosC[0] / l2
    for (let j = 0; j < n; j++) psi[j] = psi0
  }

  for (let mode = 1; mode <= half; mode++) {
    const weight = mode === half ? 1 : 2
    const k = mode * FUNDAMENTAL_K0
    const invOp = -1 / (k * k + l2)
    const psiRe = cosC[mode] * invOp
    const psiIm = sinC[mode] * invOp
    const step = (TAU * mode) / n
    for (let j = 0; j < n; j++) {
      const angle = step * j
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      psi[j] += weight * (psiRe * c - psiIm * s)
      if (mode < half) {
        // i k (re + i im) = (-k im) + i (k re)
        dfdx[j] += weight * (-k * sinC[mode] * c - k * cosC[mode] * s)
        dpsiDx[j] += weight * (-k * psiIm * c - k * psiRe * s)
      }
    }
  }
  return { dfdx, psi, dpsiDx }
}

export function simulateBarotropicChannel({
  wind,
  meridional,
  initialZeta,
  initialEta,
  durationSeconds,
  steps,
}: {
  wind: number
  meridional: number
  initialZeta: number[]
  initialEta?: number[]
  durationSeconds: number
  steps: number
}): ChannelSimulation {
  const n = initialZeta.length
  const l = meridionalWavenumber(meridional)
  const zeta = initialZeta.slice()
  const eta = initialEta ? initialEta.slice() : initialZeta.map(value => -value / ROSSBY_BETA)
  const dt = steps > 0 ? durationSeconds / steps : 0

  const rhs = (zField: number[], eField: number[]) => {
    const zSpec = spectralOps(zField, l)
    const eSpec = spectralOps(eField, l)
    const dz = new Array<number>(n)
    const de = new Array<number>(n)
    for (let j = 0; j < n; j++) {
      dz[j] = -wind * zSpec.dfdx[j] - ROSSBY_BETA * zSpec.dpsiDx[j]
      de[j] = -wind * eSpec.dfdx[j] + zSpec.dpsiDx[j]
    }
    return { dz, de }
  }

  for (let step = 0; step < steps; step++) {
    const k1 = rhs(zeta, eta)
    const z2 = zeta.map((v, j) => v + 0.5 * dt * k1.dz[j])
    const e2 = eta.map((v, j) => v + 0.5 * dt * k1.de[j])
    const k2 = rhs(z2, e2)
    const z3 = zeta.map((v, j) => v + 0.5 * dt * k2.dz[j])
    const e3 = eta.map((v, j) => v + 0.5 * dt * k2.de[j])
    const k3 = rhs(z3, e3)
    const z4 = zeta.map((v, j) => v + dt * k3.dz[j])
    const e4 = eta.map((v, j) => v + dt * k3.de[j])
    const k4 = rhs(z4, e4)
    for (let j = 0; j < n; j++) {
      zeta[j] += (dt / 6) * (k1.dz[j] + 2 * k2.dz[j] + 2 * k3.dz[j] + k4.dz[j])
      eta[j] += (dt / 6) * (k1.de[j] + 2 * k2.de[j] + 2 * k3.de[j] + k4.de[j])
    }
  }

  const finalSpec = spectralOps(zeta, l)
  const l2 = l * l
  const longitudes = Array.from({ length: n }, (_, j) => (TAU * j) / n)
  const energyDensity = new Array<number>(n)
  let enstrophySum = 0
  let energySum = 0
  let maxPvResidual = 0
  let sinWeight = 0
  let cosWeight = 0

  for (let j = 0; j < n; j++) {
    const v = finalSpec.dpsiDx[j]
    const p = finalSpec.psi[j]
    const e = 0.5 * (v * v + l2 * p * p)
    energyDensity[j] = e
    enstrophySum += 0.5 * zeta[j] * zeta[j]
    energySum += e
    maxPvResidual = Math.max(maxPvResidual, Math.abs(zeta[j] + ROSSBY_BETA * eta[j]))
    sinWeight += e * Math.sin(longitudes[j])
    cosWeight += e * Math.cos(longitudes[j])
  }

  return {
    longitudes,
    zeta,
    eta,
    psi: finalSpec.psi,
    meridionalVelocity: finalSpec.dpsiDx,
    energyDensity,
    enstrophy: enstrophySum / n,
    kineticEnergy: energySum / n,
    maxPvResidual,
    energyCentroidRad: Math.atan2(sinWeight, cosWeight),
  }
}

let cached: { key: string; state: RossbyState } | undefined

/**
 * Full Lab state for the active controls and timeline fraction in [0, 1].
 * Cached on its inputs so the 3D scene, readouts and linked SVG plate share one calculation.
 */
export function rossbyState({ wind, wavenumber, meridional }: RossbyControls, fraction: number): RossbyState {
  const m = Math.max(WAVENUMBER_MIN, Math.min(WAVENUMBER_MAX, Math.round(wavenumber)))
  const f = Math.min(1, Math.max(0, fraction))
  const key = `${wind}|${m}|${meridional}|${f}`
  if (cached?.key === key) return cached.state

  const timeDays = f * TIMELINE_DAYS
  const timeSeconds = timeDays * DAY_SECONDS
  const k = zonalWavenumber(m)
  const l = meridionalWavenumber(meridional)
  const wavelengthKm = (TAU / k) / 1000
  const omega = rossbyFrequency(wind, m, meridional)
  const cx = phaseSpeed(wind, m, meridional)
  const cgx = groupSpeed(wind, m, meridional)
  const cgy = meridionalGroupSpeed(m, meridional)
  const periodDays = Math.abs(omega) > 1e-12 ? TAU / Math.abs(omega) / DAY_SECONDS : Infinity

  const phaseShiftRad = (cx * timeSeconds) / LATITUDE_CIRCLE_RADIUS
  const windShiftRad = (wind * timeSeconds) / LATITUDE_CIRCLE_RADIUS
  const groupShiftRad = (cgx * timeSeconds) / LATITUDE_CIRCLE_RADIUS

  const ridgeLat = REFERENCE_LATITUDE + MEANDER_LATITUDE_DEG * DEG
  const troughLat = REFERENCE_LATITUDE - MEANDER_LATITUDE_DEG * DEG
  const sphericalRidgeDeltaF = 2 * EARTH_OMEGA * (Math.sin(ridgeLat) - Math.sin(REFERENCE_LATITUDE))
  const sphericalTroughDeltaF = 2 * EARTH_OMEGA * (Math.sin(troughLat) - Math.sin(REFERENCE_LATITUDE))
  const meridionalWindMax = (VORTICITY_AMPLITUDE * k) / (k * k + l * l)

  const curveSamples = 61
  const phaseCurve: [number, number][] = []
  const groupCurve: [number, number][] = []
  for (let i = 0; i < curveSamples; i++) {
    const sampleM = WAVENUMBER_MIN + ((WAVENUMBER_MAX - WAVENUMBER_MIN) * i) / (curveSamples - 1)
    phaseCurve.push([sampleM, phaseSpeed(wind, sampleM, meridional)])
    groupCurve.push([sampleM, groupSpeed(wind, sampleM, meridional)])
  }

  const state: RossbyState = {
    wind,
    wavenumber: m,
    meridional,
    fraction: f,
    timeSeconds,
    timeDays,
    k,
    l,
    wavelengthKm,
    omega,
    phaseSpeed: cx,
    intrinsicPhaseSpeed: cx - wind,
    groupSpeed: cgx,
    intrinsicGroupSpeed: cgx - wind,
    meridionalGroupSpeed: cgy,
    periodDays,
    stationaryWavenumber: stationaryWavenumber(wind, meridional),
    stationaryWind: stationaryWindSpeed(m, meridional),
    phaseShiftRad,
    phaseShiftDeg: phaseShiftRad / DEG,
    windShiftRad,
    windShiftDeg: windShiftRad / DEG,
    groupShiftRad,
    groupShiftDeg: groupShiftRad / DEG,
    vorticityAmplitude: VORTICITY_AMPLITUDE,
    rossbyNumber: VORTICITY_AMPLITUDE / CORIOLIS_F0,
    meridionalWindMax,
    sphericalRidgeDeltaF,
    sphericalTroughDeltaF,
    phaseCurve,
    groupCurve,
  }
  cached = { key, state }
  return state
}
