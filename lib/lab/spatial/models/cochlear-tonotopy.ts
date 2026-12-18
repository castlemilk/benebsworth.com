/**
 * Place-frequency map of the human cochlea and a passive travelling wave on the basilar membrane.
 *
 * Two models live here, and they have different standing.
 *
 * 1. The Greenwood (1990) frequency-position function with his human constants,
 *        f(x) = A (10^(a x) − k),   A = 165.4 Hz, a = 2.1, k = 0.88,
 *    where x is the fraction of basilar-membrane length measured FROM THE APEX (x = 0 at the
 *    helicotrema, x = 1 at the stapes end). It is an empirical fit, and everything about place in
 *    this unit is this closed form or its inverse.
 *
 * 2. A one-dimensional, passive, long-wave ("box") model of the travelling wave. Two fluid ducts of
 *    effective height h are separated by a partition of surface mass m, stiffness s(d) and damping
 *    r(d) per unit area. For a tone e^{+iωt} the pressure difference P(d) across the partition obeys
 *        d²P/dd² + k²(d) P = 0,
 *        k²(d) = K0² ω² / (ω_r(d)² − ω² + i δ ω ω_r(d)),   K0² = 2ρ / (h m),
 *    with ω_r = √(s/m) the local resonance and δ = r / √(s m) = 1/Q the loss factor (twice the
 *    conventional damping ratio ζ = r / (2√(s m)), so δ = 0.2 is ζ = 0.1 and Q = 5). Membrane
 *    displacement is D(d) ∝ P(d) / (ω_r² − ω² + i δ ω ω_r). The local resonance is SET to the
 *    Greenwood frequency of that place, so the Greenwood place of a tone is its resonant place.
 *    The parameters (h, m, δ) are illustrative round values, not fitted to a human ear, so the
 *    envelope's shape is a qualitative guide to a living cochlea even though it is computed exactly.
 *
 * Units and conventions:
 * - Frequency in hertz. Pitch is counted in equal-tempered semitones from A4 = 440 Hz.
 * - x is the dimensionless fraction of length from the apex; d = L (1 − x) is the distance in
 *   millimetres from the base (stapes end), the direction the wave travels. L = 35 mm.
 * - Time dependence e^{+iωt}. A wave running from base to apex is exp(−i∫k dd), so its phase falls
 *   with d and Im k < 0 makes it decay. Phase lag is reported as a positive number of cycles.
 * - Displacement is normalised to its own maximum: the model is linear and carries no sound level.
 */

/** Greenwood (1990) human constants. */
export const GREENWOOD_A_HZ = 165.4
export const GREENWOOD_SLOPE = 2.1 // a, per unit fraction of length (0.06 per mm on 35 mm)
export const GREENWOOD_K = 0.88
export const MEMBRANE_LENGTH_MM = 35

/** A·k: below this frequency the map is closer to linear than to logarithmic. */
export const CORNER_HZ = GREENWOOD_A_HZ * GREENWOOD_K

/** Passive long-wave model parameters (SI). */
export const FLUID_DENSITY = 1000 // ρ, kg/m³ (perilymph, taken as water)
export const DUCT_HEIGHT_M = 1e-3 // h, effective scala height
export const SURFACE_MASS = 0.5 // m, kg/m² of partition
/** δ = r / √(s m) = 1/Q, the loss factor. Not the damping ratio ζ, which is half of it (ζ = 0.1 here). */
export const DAMPING_RATIO = 0.2
/** K0 = √(2ρ / (h m)) in rad/m. With the values above it is exactly 2000. */
export const WAVE_K0 = Math.sqrt((2 * FLUID_DENSITY) / (DUCT_HEIGHT_M * SURFACE_MASS))

export const GRID_STEP_MM = 0.0125
export const GRID_INTERVALS = Math.round(MEMBRANE_LENGTH_MM / GRID_STEP_MM) // 2800

const TAU = 2 * Math.PI
const LOG10_2 = Math.log10(2)

// ---------------------------------------------------------------------------------------------
// Greenwood map
// ---------------------------------------------------------------------------------------------

/** Frequency in Hz whose place sits at fraction x of the length from the apex. */
export const placeFrequency = (x: number) => GREENWOOD_A_HZ * (10 ** (GREENWOOD_SLOPE * x) - GREENWOOD_K)

/** Fraction of length from the apex at which frequency f (Hz) has its place. */
export const placeOfFrequency = (f: number) => Math.log10(f / GREENWOOD_A_HZ + GREENWOOD_K) / GREENWOOD_SLOPE

/** Distance of the place of f from the base, in mm, on a membrane of the given length. */
export const distanceFromBaseMm = (f: number, lengthMm = MEMBRANE_LENGTH_MM) => lengthMm * (1 - placeOfFrequency(f))

/** Distance of the place of f from the apex, in mm. */
export const distanceFromApexMm = (f: number, lengthMm = MEMBRANE_LENGTH_MM) => lengthMm * placeOfFrequency(f)

/** Frequency in Hz at a point d mm from the base. */
export const frequencyAtDistanceMm = (dMm: number, lengthMm = MEMBRANE_LENGTH_MM) => placeFrequency(1 - dMm / lengthMm)

/** The two ends of the map: x = 0 (apex) and x = 1 (base). */
export const APEX_HZ = placeFrequency(0)
export const BASE_HZ = placeFrequency(1)

/** Length of membrane per octave where the map is purely exponential (f ≫ A·k): L log10(2) / a. */
export const mmPerOctaveLimit = (lengthMm = MEMBRANE_LENGTH_MM) => (lengthMm * LOG10_2) / GREENWOOD_SLOPE

/** Local scale L·dx/d(log2 f) in mm per octave at frequency f. */
export const mmPerOctaveAt = (f: number, lengthMm = MEMBRANE_LENGTH_MM) => mmPerOctaveLimit(lengthMm) * (f / (f + CORNER_HZ))

/** Exact length of membrane between the places of f and 2f, in mm. */
export const octaveSpanMm = (f: number, lengthMm = MEMBRANE_LENGTH_MM) => separationMm(f, 2 * f, lengthMm)

/** Distance in mm between the places of two frequencies (positive when f2 > f1: f2 is nearer the base). */
export const separationMm = (f1: number, f2: number, lengthMm = MEMBRANE_LENGTH_MM) =>
  (lengthMm / GREENWOOD_SLOPE) * Math.log10((f2 + CORNER_HZ) / (f1 + CORNER_HZ))

/** |df/dd|: hertz spanned by 1 mm of membrane at the place of f. Equals (f + A·k) a ln10 / L. */
export const hertzPerMm = (f: number, lengthMm = MEMBRANE_LENGTH_MM) => ((f + CORNER_HZ) * GREENWOOD_SLOPE * Math.LN10) / lengthMm

/** Place frequency under an electrode contact inserted depthMm along the membrane from the base. */
export const frequencyAtInsertionDepth = (depthMm: number, lengthMm = MEMBRANE_LENGTH_MM) => frequencyAtDistanceMm(depthMm, lengthMm)

// ---------------------------------------------------------------------------------------------
// Pitch helpers
// ---------------------------------------------------------------------------------------------

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

/** Equal-tempered frequency in Hz, n semitones above A4 = 440 Hz. */
export const frequencyOfSemitone = (n: number) => 440 * 2 ** (n / 12)

/** Scientific pitch name for a whole number of semitones from A4, e.g. 0 → A4, −48 → A0, 39 → C8. */
export function noteName(n: number): string {
  const midi = 69 + Math.round(n)
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`
}

/** Semitone numbers of every A from A0 (27.5 Hz) to A9 (14 080 Hz): the octave ticks of the unit. */
export const OCTAVE_TICK_SEMITONES = [-48, -36, -24, -12, 0, 12, 24, 36, 48, 60]

// ---------------------------------------------------------------------------------------------
// Passive long-wave travelling-wave model
// ---------------------------------------------------------------------------------------------

/** Local resonance frequency of the partition d mm from the base: the Greenwood frequency there. */
export const resonanceHz = (dMm: number) => frequencyAtDistanceMm(dMm)

/**
 * Stiffness per unit area in N/m³ needed for that resonance with the constant surface mass:
 * s = m (2π f_r)².
 */
export const stiffnessAt = (dMm: number) => SURFACE_MASS * (TAU * resonanceHz(dMm)) ** 2

/** Long-wave phase speed far below the local resonance, c = ω_r / K0 = √(s h / 2ρ), in m/s. */
export const longWaveSpeedAt = (dMm: number) => (TAU * resonanceHz(dMm)) / WAVE_K0

/** Complex k²(d) in rad²/m² for a tone of f Hz, returned as [Re, Im]. Im is never positive. */
export function waveNumberSquared(f: number, dMm: number, damping = DAMPING_RATIO): [number, number] {
  const w = TAU * f
  const wr = TAU * resonanceHz(dMm)
  const re = wr * wr - w * w
  const im = damping * w * wr
  const scale = (WAVE_K0 * WAVE_K0 * w * w) / (re * re + im * im)
  return [scale * re, -scale * im]
}

/** Principal square root with Re k ≥ 0 (and therefore Im k ≤ 0 here): the forward-travelling branch. */
export function waveNumber(f: number, dMm: number, damping = DAMPING_RATIO): [number, number] {
  const [re, im] = waveNumberSquared(f, dMm, damping)
  const mag = Math.hypot(re, im)
  const kr = Math.sqrt(Math.max(0, (mag + re) / 2))
  const ki = -Math.sqrt(Math.max(0, (mag - re) / 2))
  return [kr, ki]
}

export type TravellingWave = {
  frequency: number
  /** Grid spacing in mm; sample i sits i·stepMm from the base. */
  stepMm: number
  /** Pressure difference P(d), with P = 1 at the base and P = 0 at the apex. */
  pressureRe: Float64Array
  pressureIm: Float64Array
  /** Membrane displacement D(d) scaled so that max |D| = 1. */
  real: Float64Array
  imag: Float64Array
  envelope: Float64Array
  /** Greenwood place of the tone, mm from the base: also its resonant place in this model. */
  placeMm: number
  /** Where the envelope is largest, mm from the base (parabolic fit through the top three samples). */
  crestMm: number
  /** placeMm − crestMm: how far short of its resonant place the wave crests. */
  shortfallMm: number
  /** Full width of the envelope at half its maximum, mm. */
  halfWidthMm: number
  /** How far beyond the resonant place the envelope first falls below 1% of its crest, mm. */
  cutoffBeyondPlaceMm: number
  /** Envelope at the resonant place, as a fraction of the crest. */
  envelopeAtPlace: number
  /** Phase lag accumulated from the base to the crest, in cycles. */
  lagCycles: number
  /** Local wavelength 2π / Re k at the crest, mm. */
  crestWavelengthMm: number
  /** Power entering at the base and power absorbed by damping, in the same arbitrary unit. */
  powerIn: number
  powerAbsorbed: number
  /** Fraction of the absorbed power that is dissipated basal of the resonant place. */
  absorbedBeforePlace: number
}

/**
 * Solve d²P/dd² + k² P = 0 on [0, L] with P(0) = 1 (driven base) and P(L) = 0 (the helicotrema
 * shorts the two ducts together), by second-order central differences and the Thomas algorithm
 * in complex arithmetic. `intervals` and `damping` are exposed for the convergence tests.
 */
export function solveTravellingWave(f: number, intervals = GRID_INTERVALS, damping = DAMPING_RATIO): TravellingWave {
  const N = intervals
  const stepMm = MEMBRANE_LENGTH_MM / N
  const dx = stepMm * 1e-3
  const w = TAU * f

  const k2r = new Float64Array(N + 1)
  const k2i = new Float64Array(N + 1)
  // 1 / (ω_r² − ω² + iδωω_r), the factor that turns pressure into displacement (times 1/m).
  const yr = new Float64Array(N + 1)
  const yi = new Float64Array(N + 1)
  for (let i = 0; i <= N; i++) {
    const wr = TAU * resonanceHz(i * stepMm)
    const re = wr * wr - w * w
    const im = damping * w * wr
    const den = re * re + im * im
    yr[i] = re / den
    yi[i] = -im / den
    k2r[i] = WAVE_K0 * WAVE_K0 * w * w * yr[i]
    k2i[i] = WAVE_K0 * WAVE_K0 * w * w * yi[i]
  }

  // Unknowns P_1 … P_{N−1}:  P_{i−1} + (k_i² dx² − 2) P_i + P_{i+1} = 0, with P_0 = 1, P_N = 0.
  const n = N - 1
  const cr = new Float64Array(n)
  const ci = new Float64Array(n)
  const gr = new Float64Array(n)
  const gi = new Float64Array(n)
  for (let j = 0; j < n; j++) {
    const i = j + 1
    let br = k2r[i] * dx * dx - 2
    let bi = k2i[i] * dx * dx
    let rr = j === 0 ? -1 : 0
    let ri = 0
    if (j > 0) {
      br -= cr[j - 1]
      bi -= ci[j - 1]
      rr = -gr[j - 1]
      ri = -gi[j - 1]
    }
    const den = br * br + bi * bi
    cr[j] = br / den
    ci[j] = -bi / den
    gr[j] = (rr * br + ri * bi) / den
    gi[j] = (ri * br - rr * bi) / den
  }
  const pressureRe = new Float64Array(N + 1)
  const pressureIm = new Float64Array(N + 1)
  pressureRe[0] = 1
  for (let j = n - 1; j >= 0; j--) {
    const i = j + 1
    pressureRe[i] = gr[j] - (cr[j] * pressureRe[i + 1] - ci[j] * pressureIm[i + 1])
    pressureIm[i] = gi[j] - (cr[j] * pressureIm[i + 1] + ci[j] * pressureRe[i + 1])
  }

  const real = new Float64Array(N + 1)
  const imag = new Float64Array(N + 1)
  const envelope = new Float64Array(N + 1)
  let peak = 0
  let peakIndex = 0
  for (let i = 0; i <= N; i++) {
    real[i] = pressureRe[i] * yr[i] - pressureIm[i] * yi[i]
    imag[i] = pressureRe[i] * yi[i] + pressureIm[i] * yr[i]
    envelope[i] = Math.hypot(real[i], imag[i])
    if (envelope[i] > peak) {
      peak = envelope[i]
      peakIndex = i
    }
  }
  for (let i = 0; i <= N; i++) {
    real[i] /= peak
    imag[i] /= peak
    envelope[i] /= peak
  }

  // Crest position: vertex of the parabola through the three samples around the maximum.
  let crestMm = peakIndex * stepMm
  if (peakIndex > 0 && peakIndex < N) {
    const a = envelope[peakIndex - 1]
    const b = envelope[peakIndex]
    const c = envelope[peakIndex + 1]
    const curvature = a - 2 * b + c
    if (curvature < 0) crestMm += (0.5 * (a - c) * stepMm) / curvature
  }

  const crossing = (from: number, direction: 1 | -1, level: number) => {
    for (let i = from; i + direction >= 0 && i + direction <= N; i += direction) {
      const here = envelope[i]
      const next = envelope[i + direction]
      if (here >= level && next < level) return (i + (direction * (here - level)) / (here - next)) * stepMm
    }
    return direction === 1 ? MEMBRANE_LENGTH_MM : 0
  }
  const placeMm = distanceFromBaseMm(f)
  const halfWidthMm = crossing(peakIndex, 1, 0.5) - crossing(peakIndex, -1, 0.5)
  const cutoffBeyondPlaceMm = crossing(peakIndex, 1, 0.01) - placeMm

  const at = Math.min(N - 1, Math.max(0, Math.floor(placeMm / stepMm)))
  const frac = placeMm / stepMm - at
  const envelopeAtPlace = envelope[at] * (1 - frac) + envelope[at + 1] * frac

  // Unwrapped phase of the displacement from the base to the crest, interpolated between samples.
  const crestAt = Math.min(N, Math.max(0, crestMm / stepMm))
  const upto = Math.min(N, Math.floor(crestAt) + 1)
  let phase = 0
  let phaseBelow = 0
  let previous = Math.atan2(imag[0], real[0])
  for (let i = 1; i <= upto; i++) {
    const current = Math.atan2(imag[i], real[i])
    let step = current - previous
    while (step > Math.PI) step -= TAU
    while (step < -Math.PI) step += TAU
    if (i === upto) phaseBelow = phase
    phase += step
    previous = current
  }
  const lagCycles = upto === 0 ? 0 : -(phaseBelow + (phase - phaseBelow) * (crestAt - (upto - 1))) / TAU

  const crestWavelengthMm = (TAU / waveNumber(f, crestMm, damping)[0]) * 1e3

  // Discrete power balance. F_{i+1/2} = Im(P_i* P_{i+1}) / dx is the flux between samples; the
  // difference equation makes F_{i+1/2} − F_{i−1/2} = −Im(k_i²) |P_i|² dx exactly, and F vanishes
  // at the apex where P = 0. So the flux entering at the base equals the summed dissipation.
  const powerIn = -(pressureRe[0] * pressureIm[1] - pressureIm[0] * pressureRe[1]) / dx
  let powerAbsorbed = 0
  let before = 0
  for (let i = 1; i < N; i++) {
    const loss = -k2i[i] * (pressureRe[i] * pressureRe[i] + pressureIm[i] * pressureIm[i]) * dx
    powerAbsorbed += loss
    if (i * stepMm <= placeMm) before += loss
  }

  return {
    frequency: f, stepMm, pressureRe, pressureIm, real, imag, envelope,
    placeMm, crestMm, shortfallMm: placeMm - crestMm, halfWidthMm, cutoffBeyondPlaceMm, envelopeAtPlace,
    lagCycles, crestWavelengthMm, powerIn, powerAbsorbed, absorbedBeforePlace: before / powerAbsorbed,
  }
}

const waveCache = new Map<number, TravellingWave>()

/** Cached production solve at the default grid and damping. */
export function travellingWave(f: number): TravellingWave {
  const key = Math.round(f * 1e6)
  const hit = waveCache.get(key)
  if (hit) return hit
  const wave = solveTravellingWave(f)
  if (waveCache.size > 160) waveCache.clear()
  waveCache.set(key, wave)
  return wave
}

/** Linear interpolation of the normalised displacement at d mm from the base. */
export function displacementAt(wave: TravellingWave, dMm: number): { real: number; imag: number; envelope: number } {
  const last = wave.envelope.length - 1
  const t = Math.min(last, Math.max(0, dMm / wave.stepMm))
  const i = Math.min(last - 1, Math.floor(t))
  const u = t - i
  return {
    real: wave.real[i] * (1 - u) + wave.real[i + 1] * u,
    imag: wave.imag[i] * (1 - u) + wave.imag[i + 1] * u,
    envelope: wave.envelope[i] * (1 - u) + wave.envelope[i + 1] * u,
  }
}

/** Instantaneous displacement Re(D e^{iφ}) at d mm from the base, for tone phase φ in radians. */
export function snapshotAt(wave: TravellingWave, dMm: number, phase: number): number {
  const { real, imag } = displacementAt(wave, dMm)
  return real * Math.cos(phase) - imag * Math.sin(phase)
}

/** The tone phase, as a fraction of a cycle in [0, 1), at which a positive crest stands on the envelope crest. */
export function crestFraction(wave: TravellingWave): number {
  const { real, imag } = displacementAt(wave, wave.crestMm)
  const fraction = -Math.atan2(imag, real) / TAU
  return ((fraction % 1) + 1) % 1
}

// ---------------------------------------------------------------------------------------------
// The drawn coil
// ---------------------------------------------------------------------------------------------

/**
 * The scene's spiral is an Archimedean cone spiral, r(θ) = r0 − b θ rising linearly by COIL_RISE_MM,
 * over COIL_TURNS turns. It is a drawing, not an anatomical reconstruction: a real cochlea tightens
 * faster toward the apex. What is exact is its arc length, 35 mm, so equal lengths on the drawn
 * ribbon are equal lengths of membrane.
 */
export const COIL_TURNS = 2.5
export const COIL_APEX_RADIUS_MM = 0.8
export const COIL_RISE_MM = 3
const COIL_ANGLE = COIL_TURNS * TAU

/** Closed-form arc length of the cone spiral from the base (θ = 0) to angle θ, for base radius r0. */
export function coilArcLengthMm(theta: number, baseRadiusMm: number): number {
  const b = (baseRadiusMm - COIL_APEX_RADIUS_MM) / COIL_ANGLE
  const c2 = b * b + (COIL_RISE_MM / COIL_ANGLE) ** 2
  const antiderivative = (r: number) => 0.5 * (r * Math.sqrt(r * r + c2) + c2 * Math.log(r + Math.sqrt(r * r + c2)))
  return (antiderivative(baseRadiusMm) - antiderivative(baseRadiusMm - b * theta)) / b
}

/** Base radius in mm that makes the whole spiral exactly MEMBRANE_LENGTH_MM long (bisection). */
export const COIL_BASE_RADIUS_MM = (() => {
  let lo = 2
  let hi = 6
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (coilArcLengthMm(COIL_ANGLE, mid) < MEMBRANE_LENGTH_MM) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
})()

/**
 * Point of the coil at arc-length fraction u from the base (u = d / L), as cylindrical
 * coordinates: radius and rise in mm and the winding angle θ in radians from the base.
 */
export function coilPoint(u: number): { radiusMm: number; angle: number; riseMm: number } {
  const target = Math.min(1, Math.max(0, u)) * MEMBRANE_LENGTH_MM
  let lo = 0
  let hi = COIL_ANGLE
  for (let i = 0; i < 48; i++) {
    const mid = 0.5 * (lo + hi)
    if (coilArcLengthMm(mid, COIL_BASE_RADIUS_MM) < target) lo = mid
    else hi = mid
  }
  const angle = 0.5 * (lo + hi)
  return {
    radiusMm: COIL_BASE_RADIUS_MM - ((COIL_BASE_RADIUS_MM - COIL_APEX_RADIUS_MM) * angle) / COIL_ANGLE,
    angle,
    riseMm: (COIL_RISE_MM * angle) / COIL_ANGLE,
  }
}

/**
 * Drawn membrane width in mm at arc-length fraction u from the base: a linear taper from about
 * 0.1 mm at the base to about 0.5 mm at the apex, the commonly quoted human range.
 */
export const membraneWidthMm = (u: number) => 0.1 + 0.4 * Math.min(1, Math.max(0, u))
