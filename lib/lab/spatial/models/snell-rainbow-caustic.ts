/**
 * Descartes rainbow caustic in a spherical water raindrop.
 *
 * Conventions.
 * - Drop is a unit sphere (R = 1) centred at the origin. Sunlight arrives parallel to the +x axis
 *   (from −x toward +x); the antisolar direction is −x.
 * - A ray entering the upper hemisphere at height y = b = b/R ∈ (0, 1) strikes the drop at
 *   incidence angle i = arcsin(b) and refracts to r = arcsin(b / n) by Snell's law.
 * - Refractive index of liquid water (20 °C) is given by a 3-term Cauchy fit reproducing three
 *   benchmark wavelengths exactly to four decimal places:
 *     red   656 nm  →  n = 1.3314
 *     green 532 nm  →  n = 1.3350
 *     violet 405 nm →  n = 1.3435
 * - After p internal reflections (p = 1 primary bow, p = 2 secondary bow), the k-th contact point
 *   on the equatorial unit circle (k = 0, ..., p + 1) lies at polar angle
 *     α_k = π − i − k(π − 2r).
 * - Total clockwise deflection of the ray from +x is D_p = pπ + 2i − 2(p + 1)r.
 *   The viewing angle φ from the antisolar direction (−x) is:
 *     primary   (p = 1): φ₁(b) = 4r − 2i,       peaking at cos i_c = √((n² − 1) / 3)
 *     secondary (p = 2): φ₂(b) = π − (6r − 2i), minimised at cos i_c = √((n² − 1) / 8).
 * - Because all primary rays exit at φ ≤ φ₁,c and all secondary rays exit at φ ≥ φ₂,c, no ray of
 *   order 1 or 2 can leave in the angular gap between φ₁,c (red) and φ₂,c (red): Alexander's dark
 *   band.
 */

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI

export const RED_NM = 656
export const GREEN_NM = 532
export const VIOLET_NM = 405

// Exact 3-term Cauchy coefficients n(λ) = A + B/λ² + C/λ⁴ (λ in µm) fitted to
// (0.656 µm, 1.3314), (0.532 µm, 1.3350), (0.405 µm, 1.3435).
const CAUCHY_A = 1.325222362567226
const CAUCHY_B = 0.002449338271496959
const CAUCHY_C = 0.00008999251446006884

export type RainbowInput = {
  /** Dimensionless impact parameter b / R ∈ (0, 1). */
  impact: number
  /** Light wavelength λ in nanometres (405..656 nm). */
  wavelengthNm: number
  /** Number of internal reflections: 1 (primary) or 2 (secondary). */
  bounces: 1 | 2
}

export type Vec2 = [number, number]

export type CausticPeak = {
  bounces: 1 | 2
  n: number
  impact: number
  incidenceDeg: number
  refractionDeg: number
  viewingAngleDeg: number
  deflectionDeg: number
}

export type TracedRay = {
  impact: number
  bounces: 1 | 2
  n: number
  incidenceDeg: number
  refractionDeg: number
  /** Viewing angle φ from the antisolar direction (−x), in degrees. */
  viewingAngleDeg: number
  /** Total clockwise deflection D from +x, in degrees. */
  deflectionDeg: number
  /** Contact points on the unit circle: P₀ (entry), P₁..P_p (bounces), P_{p+1} (exit). */
  contacts: Vec2[]
  /** Unit exit ray direction in the equatorial xy-plane. */
  exitDir: Vec2
}

export type PulseSample = {
  position: Vec2
  direction: Vec2
  stage: 'incoming' | 'internal' | 'outgoing'
}

export type DeflectionPoint = {
  impact: number
  viewingAngleDeg: number
}

export type RainbowState = {
  input: RainbowInput
  fraction: number
  n: number
  ray: TracedRay
  caustic: CausticPeak
  redPrimary: CausticPeak
  violetPrimary: CausticPeak
  redSecondary: CausticPeak
  violetSecondary: CausticPeak
  /** Angular gap between primary red peak and secondary red trough (degrees). */
  alexandersBandDeg: number
  /** Angular width of the active bow from red 656 nm to violet 405 nm (degrees). */
  bowWidthDeg: number
  /** Angular offset of the active ray from its own wavelength's caustic (degrees). */
  offsetFromCausticDeg: number
  /** Moving wavefront pulse position and unit direction at timeline fraction. */
  pulse: PulseSample
  /** Sampled φ(b/R) curves for red and violet at the active bounce order. */
  redCurve: DeflectionPoint[]
  violetCurve: DeflectionPoint[]
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Refractive index of liquid water at 20 °C for wavelength λ in nm. */
export function waterRefractiveIndex(wavelengthNm: number): number {
  const lambdaUm = wavelengthNm / 1000
  const invSq = 1 / (lambdaUm * lambdaUm)
  return CAUCHY_A + CAUCHY_B * invSq + CAUCHY_C * invSq * invSq
}

/** Analytic Descartes caustic angle where dφ/db = 0 for order p ∈ {1, 2}. */
export function descartesCaustic(n: number, bounces: 1 | 2): CausticPeak {
  const denom = (bounces + 1) * (bounces + 1) - 1 // 3 for primary, 8 for secondary
  const cosIc = Math.sqrt((n * n - 1) / denom)
  const ic = Math.acos(cosIc)
  const impact = Math.sin(ic)
  const rc = Math.asin(impact / n)
  const deflection = bounces * Math.PI + 2 * ic - 2 * (bounces + 1) * rc
  const viewing = bounces === 1 ? 4 * rc - 2 * ic : Math.PI - (6 * rc - 2 * ic)
  return {
    bounces,
    n,
    impact,
    incidenceDeg: ic * RAD,
    refractionDeg: rc * RAD,
    viewingAngleDeg: viewing * RAD,
    deflectionDeg: deflection * RAD,
  }
}

/** Exact viewing angle φ(b/R) from the antisolar direction in degrees. */
export function viewingAngleDeg(impact: number, n: number, bounces: 1 | 2): number {
  const i = Math.asin(impact)
  const r = Math.asin(impact / n)
  const phi = bounces === 1 ? 4 * r - 2 * i : Math.PI - (6 * r - 2 * i)
  return phi * RAD
}

/** Trace a single ray at impact parameter b/R through a unit raindrop with p internal reflections. */
export function traceRay(impact: number, n: number, bounces: 1 | 2): TracedRay {
  const b = Math.min(0.9999, Math.max(0.0001, impact))
  const i = Math.asin(b)
  const r = Math.asin(b / n)
  const contacts: Vec2[] = []
  for (let k = 0; k <= bounces + 1; k++) {
    const alpha = Math.PI - i - k * (Math.PI - 2 * r)
    contacts.push([Math.cos(alpha), Math.sin(alpha)])
  }
  const deflection = bounces * Math.PI + 2 * i - 2 * (bounces + 1) * r
  const exitAngle = -deflection
  const exitDir: Vec2 = [Math.cos(exitAngle), Math.sin(exitAngle)]
  const viewing = bounces === 1 ? 4 * r - 2 * i : Math.PI - (6 * r - 2 * i)
  return {
    impact: b,
    bounces,
    n,
    incidenceDeg: i * RAD,
    refractionDeg: r * RAD,
    viewingAngleDeg: viewing * RAD,
    deflectionDeg: deflection * RAD,
    contacts,
    exitDir,
  }
}

/**
 * Sample the moving wavefront pulse along the ray path in unit-drop coordinates.
 * Piecewise schedule:
 *   0.00 → 0.25 : incoming ray from x = −leadIn to entry P₀
 *   0.25 → 0.75 : internal chords P₀ → ... → P_{p+1} (0.50 lands at P₁ for p=1, midpoint of P₁P₂ for p=2)
 *   0.75 → 1.00 : exiting ray from P_{p+1} out by leadOut
 */
export function pulseAtFraction(ray: TracedRay, fraction: number, leadIn = 1.4, leadOut = 1.5): PulseSample {
  const f = Math.min(1, Math.max(0, fraction))
  const entry = ray.contacts[0]
  const exit = ray.contacts[ray.contacts.length - 1]
  const start: Vec2 = [entry[0] - leadIn, entry[1]]

  if (f <= 0.25) {
    const u = f / 0.25
    return {
      position: [start[0] + (entry[0] - start[0]) * u, entry[1]],
      direction: [1, 0],
      stage: 'incoming',
    }
  }
  if (f <= 0.75) {
    const chords = ray.contacts.length - 1 // p + 1 chords, all equal length 2 cos r
    const scaled = ((f - 0.25) / 0.5) * chords
    const idx = Math.min(chords - 1, Math.floor(scaled))
    const u = scaled - idx
    const a = ray.contacts[idx]
    const b = ray.contacts[idx + 1]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    return {
      position: [a[0] + dx * u, a[1] + dy * u],
      direction: [dx / len, dy / len],
      stage: 'internal',
    }
  }
  const u = (f - 0.75) / 0.25
  return {
    position: [exit[0] + ray.exitDir[0] * leadOut * u, exit[1] + ray.exitDir[1] * leadOut * u],
    direction: ray.exitDir,
    stage: 'outgoing',
  }
}

/** Everything the 3D lesson and linked plate show for one parameter set and timeline fraction. */
export function rainbowState(input: RainbowInput, fraction: number): RainbowState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const n = waterRefractiveIndex(input.wavelengthNm)
  const ray = traceRay(input.impact, n, input.bounces)
  const caustic = descartesCaustic(n, input.bounces)
  const nRed = waterRefractiveIndex(RED_NM)
  const nViolet = waterRefractiveIndex(VIOLET_NM)
  const redPrimary = descartesCaustic(nRed, 1)
  const violetPrimary = descartesCaustic(nViolet, 1)
  const redSecondary = descartesCaustic(nRed, 2)
  const violetSecondary = descartesCaustic(nViolet, 2)
  const alexandersBandDeg = redSecondary.viewingAngleDeg - redPrimary.viewingAngleDeg
  const bowWidthDeg = input.bounces === 1
    ? redPrimary.viewingAngleDeg - violetPrimary.viewingAngleDeg
    : violetSecondary.viewingAngleDeg - redSecondary.viewingAngleDeg

  const redCurve: DeflectionPoint[] = []
  const violetCurve: DeflectionPoint[] = []
  for (let i = 0; i <= 99; i++) {
    const b = 0.01 + (0.985 * i) / 99
    redCurve.push({ impact: b, viewingAngleDeg: viewingAngleDeg(b, nRed, input.bounces) })
    violetCurve.push({ impact: b, viewingAngleDeg: viewingAngleDeg(b, nViolet, input.bounces) })
  }

  return {
    input,
    fraction: clamped,
    n,
    ray,
    caustic,
    redPrimary,
    violetPrimary,
    redSecondary,
    violetSecondary,
    alexandersBandDeg,
    bowWidthDeg,
    offsetFromCausticDeg: ray.viewingAngleDeg - caustic.viewingAngleDeg,
    pulse: pulseAtFraction(ray, clamped),
    redCurve,
    violetCurve,
  }
}
