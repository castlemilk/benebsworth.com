/**
 * Skin effect in a long, straight, solid round conductor carrying a sinusoidal axial current.
 *
 * Conventions.
 * - SI units throughout: frequency f in Hz, angular frequency ω = 2πf in rad/s, radius a and skin
 *   depth δ in metres, conductivity σ in S/m, permeability μ = μ₀ μ_r in H/m, resistance per unit
 *   length in Ω/m. Angles are radians internally and degrees where a field ends in `Deg`.
 * - Engineering time dependence e^{+jωt}: a physical quantity is Re[phasor · e^{jωt}]. A phasor with
 *   a more negative argument therefore LAGS. Complex numbers are pairs [re, im].
 * - Quasi-static (magnetoquasistatic) regime: displacement current is dropped because
 *   ωε₀/σ ≪ 1 (about 10⁻¹² for copper at 1 MHz), so ∇×H = J and ∇×E = −jωμH with J = σE.
 *   For a purely axial, axisymmetric current density J(r) these combine to
 *     J'' + J'/r + k² J = 0,   k² = −jωμσ,   k = (1 − j)/δ,   δ = √(2/(ωμσ)).
 *   The solution regular on the axis, written against the surface value J_s = J(a), is
 *     J(r)/J_s = J₀(kr)/J₀(ka).
 *   Because J₀ is even, J₀((1 − j)y) = J₀(√2·y·e^{3πj/4}) = ber(√2 y) + j·bei(√2 y), the Kelvin
 *   functions of order zero.
 * - Total current I = ∫ J dA = 2πa J_s J₁(ka)/(k J₀(ka)). The internal impedance per unit length is
 *   Z = E_s/I with E_s = J_s/σ, and against R_dc = 1/(πa²σ) it is
 *     ζ = Z/R_dc = (ka/2)·J₀(ka)/J₁(ka),   R_ac/R_dc = Re ζ,   ωL_i/R_dc = Im ζ.
 *   The section-mean current density is J_s/ζ, so |ζ| is also the surface crowding factor and
 *   arg ζ the angle by which the net current lags the surface current density.
 * - Limits: ζ → 1 + jx²/4 + x⁴/48 for x = a/δ → 0, and ζ → (1 + j)x/2 + 1/4 + 3(1 − j)/(32x) for
 *   x → ∞.
 *
 * The complex Bessel functions J₀ and J₁ are implemented here: an ascending power series for
 * |z| ≤ 12 and Hankel's asymptotic expansion beyond, evaluated in a scaled form
 * J_ν(z)·e^{−|Im z|} so that a conductor thousands of skin depths thick neither overflows nor
 * loses its exponentially small centre value.
 */

export type Complex = [number, number]

export const TAU = 2 * Math.PI
/** Magnetic constant in H/m (the pre-2019 defined value; the measured one differs by 10⁻¹⁰). */
export const MU0 = 4e-7 * Math.PI
/** Electric constant in F/m, used only to bound the neglected displacement current. */
export const EPSILON0 = 8.8541878128e-12
/** Below this modulus the ascending series is used; above it, Hankel's expansion. */
export const SERIES_LIMIT = 12

export type Material = {
  id: 0 | 1 | 2
  name: string
  /** Conductivity in S/m at 20 °C. */
  sigma: number
  /** Relative permeability, treated as a constant. */
  mur: number
  note: string
}

export const MATERIALS: readonly Material[] = [
  { id: 0, name: 'Copper', sigma: 5.8e7, mur: 1, note: 'annealed copper standard, 58 MS/m at 20 °C (100% IACS)' },
  { id: 1, name: 'Aluminium', sigma: 0.61 * 5.8e7, mur: 1, note: 'conductor-grade aluminium, 61% IACS = 35.38 MS/m' },
  { id: 2, name: 'Steel', sigma: 6e6, mur: 100, note: 'illustrative mild steel: 6 MS/m with a constant μ_r = 100' },
]

export const materialOf = (value: number): Material =>
  MATERIALS[Math.min(MATERIALS.length - 1, Math.max(0, Math.round(value)))]

// ---------------------------------------------------------------------------------------------
// Complex arithmetic
// ---------------------------------------------------------------------------------------------

export const cadd = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]]
export const cmul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
export const cscale = (a: Complex, s: number): Complex => [a[0] * s, a[1] * s]
export const cabs = (a: Complex): number => Math.hypot(a[0], a[1])
export function cdiv(a: Complex, b: Complex): Complex {
  // Smith's algorithm keeps the quotient finite when |b|² would overflow or underflow.
  if (Math.abs(b[0]) >= Math.abs(b[1])) {
    const r = b[1] / b[0]
    const d = b[0] + b[1] * r
    return [(a[0] + a[1] * r) / d, (a[1] - a[0] * r) / d]
  }
  const r = b[0] / b[1]
  const d = b[0] * r + b[1]
  return [(a[0] * r + a[1]) / d, (a[1] * r - a[0]) / d]
}
/** Principal square root (branch cut on the negative real axis). */
export function csqrt(a: Complex): Complex {
  const m = cabs(a)
  if (m === 0) return [0, 0]
  const re = Math.sqrt((m + Math.abs(a[0])) / 2)
  const im = a[1] / (2 * re)
  return a[0] >= 0 ? [re, im] : [Math.abs(im), a[1] >= 0 ? re : -re]
}
const cis = (angle: number): Complex => [Math.cos(angle), Math.sin(angle)]

// ---------------------------------------------------------------------------------------------
// Bessel functions J₀ and J₁ of a complex argument
// ---------------------------------------------------------------------------------------------

/**
 * Ascending series J_ν(z) = (z/2)^ν Σ_m (−z²/4)^m / (m! (m+ν)!) for ν = 0 or 1.
 * On the ray z = (1 − j)x the largest term outgrows the sum by about e^{0.41x}, so the series is
 * used only for |z| ≤ SERIES_LIMIT, where that costs under two of sixteen digits.
 */
export function besselSeries(nu: 0 | 1, z: Complex): Complex {
  const q = cscale(cmul(z, z), -0.25)
  let term: Complex = [1, 0]
  let sum: Complex = [1, 0]
  for (let m = 1; m <= 400; m++) {
    term = cscale(cmul(term, q), 1 / (m * (m + nu)))
    sum = cadd(sum, term)
    if (cabs(term) <= 1e-18 * cabs(sum) && m > cabs(z) / 2) break
  }
  return nu === 0 ? sum : cmul(cscale(z, 0.5), sum)
}

/**
 * Hankel's asymptotic expansion for Re z ≥ 0, returned as J_ν(z)·e^{−|Im z|}.
 *
 *   J_ν = ½(H⁽¹⁾ + H⁽²⁾),   H⁽¹'²⁾_ν(z) ~ √(2/(πz)) e^{±jχ} Σ_k (±j)^k a_k(ν)/z^k,
 *   χ = z − (ν/2 + 1/4)π,   a_k(ν) = (4ν² − 1²)(4ν² − 3²)…(4ν² − (2k − 1)²)/(k! 8^k).
 *
 * The divergent sums are truncated at their smallest term, which is below 10⁻¹⁰ relative for
 * |z| ≥ 12. Both exponentials are kept: on the ray z = (1 − j)x the recessive one is smaller by
 * e^{−2x}, which is 4 × 10⁻⁸ at the switch-over and far from negligible in double precision.
 */
export function besselAsymptoticScaled(nu: 0 | 1, z: Complex): Complex {
  const mu = 4 * nu * nu
  const inv = cdiv([1, 0], z)
  let power: Complex = [1, 0]
  let a = 1
  let s1: Complex = [1, 0]
  let s2: Complex = [1, 0]
  let previous = Infinity
  // (±j)^k cycles through 1, ±j, −1, ∓j.
  const J_POW: Complex[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  for (let k = 1; k <= 60; k++) {
    a *= (mu - (2 * k - 1) * (2 * k - 1)) / (8 * k)
    power = cmul(power, inv)
    const term = cscale(power, a)
    const size = cabs(term)
    if (size >= previous) break
    previous = size
    s1 = cadd(s1, cmul(J_POW[k % 4], term))
    s2 = cadd(s2, cmul(J_POW[(4 - (k % 4)) % 4], term))
    if (size < 1e-17) break
  }
  const [u, v] = z
  const angle = u - (nu / 2 + 0.25) * Math.PI
  const decay = Math.exp(-2 * Math.abs(v))
  // e^{jχ} carries e^{−v}; after scaling by e^{−|v|} one exponential is unit and the other e^{−2|v|}.
  const e1 = cscale(cis(angle), v <= 0 ? 1 : decay)
  const e2 = cscale(cis(-angle), v <= 0 ? decay : 1)
  const prefactor = csqrt(cscale(inv, 2 / Math.PI))
  return cscale(cmul(prefactor, cadd(cmul(s1, e1), cmul(s2, e2))), 0.5)
}

/** J_ν(z)·e^{−|Im z|} for ν = 0 or 1 and any complex z. Never overflows. */
export function besselJScaled(nu: 0 | 1, z: Complex): Complex {
  if (z[0] < 0) {
    // J_ν(−z) = (−1)^ν J_ν(z).
    const reflected = besselJScaled(nu, [-z[0], -z[1]])
    return nu === 0 ? reflected : [-reflected[0], -reflected[1]]
  }
  if (cabs(z) <= SERIES_LIMIT) return cscale(besselSeries(nu, z), Math.exp(-Math.abs(z[1])))
  return besselAsymptoticScaled(nu, z)
}

/** J_ν(z) itself. Overflows to Infinity once |Im z| exceeds about 709. */
export function besselJ(nu: 0 | 1, z: Complex): Complex {
  return cscale(besselJScaled(nu, z), Math.exp(Math.abs(z[1])))
}

/** Kelvin functions of order zero: ber(x) + j·bei(x) = J₀(x e^{3πj/4}). */
export function kelvin(x: number): { ber: number; bei: number } {
  const c = Math.SQRT1_2 * x
  const [ber, bei] = besselJ(0, [-c, c])
  return { ber, bei }
}

/**
 * Continuous (unwrapped) argument of J₀((1 − j)y) for y ≥ 0, in radians. It rises monotonically
 * from 0, behaves like y²/2 for small y and like y − π/8 for large y. The 2π multiple is chosen
 * against that large-y form, which is already within 1.3° at y = 3.
 */
export function besselPhase(y: number): number {
  if (y <= 0) return 0
  const [re, im] = besselJScaled(0, [y, -y])
  const principal = Math.atan2(im, re)
  if (y < 3) return principal
  const guide = y - Math.PI / 8
  return principal + TAU * Math.round((guide - principal) / TAU)
}

// ---------------------------------------------------------------------------------------------
// Skin effect
// ---------------------------------------------------------------------------------------------

/** Skin depth δ = √(2/(ωμσ)) in metres. */
export function skinDepth(frequency: number, sigma: number, mur = 1): number {
  return Math.sqrt(2 / (TAU * frequency * MU0 * mur * sigma))
}

/** ζ = Z/R_dc = (ka/2) J₀(ka)/J₁(ka) at x = a/δ. Re ζ = R_ac/R_dc, Im ζ = ωL_i/R_dc. */
export function impedanceRatio(x: number): Complex {
  if (x < 1e-6) return [1 + x ** 4 / 48, (x * x) / 4]
  const z: Complex = [x, -x]
  return cmul(cscale(z, 0.5), cdiv(besselJScaled(0, z), besselJScaled(1, z)))
}

/** Small-x expansion R_ac/R_dc ≈ 1 + x⁴/48. */
export const lowFrequencyResistance = (x: number) => 1 + x ** 4 / 48
/** Large-x expansion R_ac/R_dc ≈ x/2 + 1/4 + 3/(32x); pass `order = 2` to stop at x/2 + 1/4. */
export const highFrequencyResistance = (x: number, order: 2 | 3 = 3) =>
  x / 2 + 0.25 + (order === 3 ? 3 / (32 * x) : 0)
/**
 * DC resistance of a tube of outer radius a and wall thickness δ, over that of the solid rod:
 * a²/(a² − (a − δ)²) = x²/(2x − 1) = x/2 + 1/4 + 1/(8x) + …, valid for x > 1.
 */
export const tubeRuleResistance = (x: number) => (x * x) / (2 * x - 1)

export type DensitySample = {
  /** Radial position s = r/a, 0 on the axis and 1 at the surface. */
  s: number
  /** J(r)/J_s as a complex ratio. */
  ratio: Complex
  /** |J(r)|/|J_s|. */
  magnitude: number
  /** Unwrapped phase lag behind the surface current density, radians (0 at the surface). */
  lag: number
}

/** J(r)/J_s = J₀(kr)/J₀(ka) at r = s·a for x = a/δ, with the unwrapped lag. */
export function densityRatio(x: number, s: number): DensitySample {
  const clamped = Math.min(1, Math.max(0, s))
  const top = besselJScaled(0, [x * clamped, -x * clamped])
  const bottom = besselJScaled(0, [x, -x])
  const ratio = cscale(cdiv(top, bottom), Math.exp(-x * (1 - clamped)))
  return { s: clamped, ratio, magnitude: cabs(ratio), lag: besselPhase(x) - besselPhase(x * clamped) }
}

/** log₁₀ of |J(0)|/|J_s| = 1/|J₀(ka)|, finite even where the ratio itself underflows. */
export function centreLog10(x: number): number {
  return -(x / Math.LN10) - Math.log10(cabs(besselJScaled(0, [x, -x])))
}

/**
 * Normalised radius s = r/a at which the lag behind the surface reaches `lag` radians, or null
 * when even the axis lags by less. besselPhase is monotonic, so bisection is safe.
 */
export function radiusOfLag(x: number, lag: number): number | null {
  const target = besselPhase(x) - lag
  if (target <= 0) return null
  let lo = 0
  let hi = x
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (besselPhase(mid) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / (2 * x)
}

/**
 * ∫ J dA over the disc r ≤ s·a, divided by J_s πa²: (2s/(ka))·J₁(kas)/J₀(ka). At s = 1 this is 1/ζ.
 */
export function enclosedCurrent(x: number, s: number): Complex {
  if (s <= 0) return [0, 0]
  const z: Complex = [x, -x]
  const top = besselJScaled(1, [x * s, -x * s])
  const bottom = besselJScaled(0, z)
  return cscale(cmul(cdiv([2 * s, 0], z), cdiv(top, bottom)), Math.exp(-x * (1 - s)))
}

/** x = a/δ at which the exact R_ac/R_dc reaches `target` (> 1), by bisection. */
export function ratioForResistance(target: number): number {
  let lo = 0
  let hi = 2 * target + 2
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (impedanceRatio(mid)[0] < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * Temperature coefficient of resistance of annealed copper at 20 °C, per kelvin (the figure that
 * accompanies the 58 MS/m standard). Used only to size the error of the 20 °C assumption.
 */
export const COPPER_ALPHA_20 = 0.00393
/** Conductivity at `celsius`, from the 20 °C value and a linear resistance coefficient. */
export const conductivityAt = (sigma20: number, celsius: number, alpha = COPPER_ALPHA_20) =>
  sigma20 / (1 + alpha * (celsius - 20))

/**
 * Phase speed of the damped wave just below the surface of a thick conductor: the plane-slab
 * solution e^{−(1+j)d/δ} advances one radian per skin depth, so v = ωδ and the wavelength is 2πδ.
 */
export const phaseSpeed = (frequency: number, delta: number) => TAU * frequency * delta

/** ωε₀/σ: the ratio of displacement to conduction current density that the model neglects. */
export const displacementRatio = (frequency: number, sigma: number) => (TAU * frequency * EPSILON0) / sigma

/**
 * Radial sample positions s = r/a for drawing a profile: `uniform` evenly spaced points plus a
 * cluster inside the last eight skin depths, so a thin skin is still resolved.
 */
export function radialGrid(x: number, uniform = 33): number[] {
  const values = new Set<number>()
  for (let i = 0; i < uniform; i++) values.add(i / (uniform - 1))
  if (x > 4) {
    for (let t = 0.2; t <= 8.001; t += 0.2) {
      const s = 1 - t / x
      if (s > 0) values.add(Number(s.toFixed(9)))
    }
  }
  return [...values].sort((a, b) => a - b)
}

export type SkinParams = { logFreq: number; radius: number; material: number }

export type SkinState = {
  material: Material
  /** Frequency in Hz. */
  frequency: number
  omega: number
  /** Conductor radius in metres. */
  radius: number
  /** Skin depth in metres. */
  delta: number
  /** x = a/δ. */
  ratio: number
  zeta: Complex
  /** R_ac/R_dc = Re ζ. */
  resistanceRatio: number
  /** ωL_i/R_dc = Im ζ. */
  reactanceRatio: number
  /** |ζ| = |J_s| over the section-mean density. */
  crowding: number
  /** arg ζ: lag of the net current behind the surface current density, radians. */
  netLag: number
  netLagDeg: number
  /** DC and AC resistance per unit length, Ω/m. */
  rdc: number
  rac: number
  /** Internal inductance per unit length, H/m. */
  internalInductance: number
  /** |J(0)|/|J_s|; underflows to 0 beyond about 740 skin depths, where `centreLog10` still holds. */
  centreMagnitude: number
  centreLog10: number
  /** Unwrapped lag of the axis behind the surface, radians and degrees. */
  centreLag: number
  centreLagDeg: number
  /** Plane-slab estimate e^{−a/δ} of the centre magnitude, as log₁₀, and the cylinder's excess over it. */
  slabCentreLog10: number
  focusing: number
  /** s = r/a inside which the current opposes the surface current at the surface peak (lag ≥ 90°). */
  reversalRadius: number | null
  /** Depth of that boundary below the surface, in skin depths. */
  reversalDepthInDelta: number | null
  /** ωt in radians and degrees for the timeline fraction. */
  omegaT: number
  omegaTDeg: number
  /** Instantaneous J/|J_s| at the surface, on the axis and averaged over the section. */
  surfaceNow: number
  centreNow: number
  meanNow: number
  /** Radial profile, ascending in s. */
  profile: DensitySample[]
}

export function paramsToPhysical(params: SkinParams) {
  const material = materialOf(params.material)
  const frequency = 10 ** params.logFreq
  const radius = params.radius * 1e-3
  const delta = skinDepth(frequency, material.sigma, material.mur)
  return { material, frequency, radius, delta, ratio: radius / delta }
}

let profileCache: { key: string; profile: DensitySample[] } | null = null
function profileFor(x: number): DensitySample[] {
  const key = x.toPrecision(15)
  if (profileCache?.key !== key) profileCache = { key, profile: radialGrid(x).map(s => densityRatio(x, s)) }
  return profileCache.profile
}

/** Instantaneous J(r, t)/|J_s| = |J|/|J_s| · cos(ωt − lag). */
export const instantaneous = (sample: DensitySample, omegaT: number) =>
  sample.magnitude * Math.cos(omegaT - sample.lag)

export function skinState(params: SkinParams, fraction = 0): SkinState {
  const { material, frequency, radius, delta, ratio } = paramsToPhysical(params)
  const omega = TAU * frequency
  const zeta = impedanceRatio(ratio)
  const crowding = cabs(zeta)
  const netLag = Math.atan2(zeta[1], zeta[0])
  const rdc = 1 / (Math.PI * radius * radius * material.sigma)
  const centre = densityRatio(ratio, 0)
  const logCentre = centreLog10(ratio)
  const slabCentreLog10 = -ratio / Math.LN10
  const reversalRadius = radiusOfLag(ratio, Math.PI / 2)
  const omegaT = TAU * Math.min(1, Math.max(0, fraction))
  return {
    material,
    frequency,
    omega,
    radius,
    delta,
    ratio,
    zeta,
    resistanceRatio: zeta[0],
    reactanceRatio: zeta[1],
    crowding,
    netLag,
    netLagDeg: (netLag * 180) / Math.PI,
    rdc,
    rac: rdc * zeta[0],
    internalInductance: (zeta[1] * rdc) / omega,
    centreMagnitude: centre.magnitude,
    centreLog10: logCentre,
    centreLag: centre.lag,
    centreLagDeg: (centre.lag * 180) / Math.PI,
    slabCentreLog10,
    focusing: 10 ** (logCentre - slabCentreLog10),
    reversalRadius,
    reversalDepthInDelta: reversalRadius === null ? null : ratio * (1 - reversalRadius),
    omegaT,
    omegaTDeg: (omegaT * 180) / Math.PI,
    surfaceNow: Math.cos(omegaT),
    centreNow: centre.magnitude * Math.cos(omegaT - centre.lag),
    meanNow: Math.cos(omegaT - netLag) / crowding,
    profile: profileFor(ratio),
  }
}

// ---------------------------------------------------------------------------------------------
// Formatting shared by the readouts, the plate and the tests, so every surface shows one string
// ---------------------------------------------------------------------------------------------

const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
}
const superscript = (value: number) => [...String(value)].map(char => SUPERSCRIPT[char] ?? char).join('')

/** Signed fixed-point number with a true minus sign. */
export const formatSigned = (value: number, digits: number) => {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text}`
}

/** 50 Hz, 1.5 kHz, 1 MHz. */
export function formatFrequency(hertz: number): string {
  const trim = (value: number) => String(Number(value.toPrecision(3)))
  if (hertz < 1e3) return `${trim(hertz)} Hz`
  if (hertz < 1e6) return `${trim(hertz / 1e3)} kHz`
  return `${trim(hertz / 1e6)} MHz`
}

/** A length in metres as millimetres or micrometres to three significant figures. */
export function formatLength(metres: number): string {
  return metres >= 1e-3 ? `${(metres * 1e3).toPrecision(3)} mm` : `${(metres * 1e6).toPrecision(3)} µm`
}

/** A conductor radius in metres as millimetres, to three significant figures without padding. */
export const formatRadius = (metres: number) => `${Number((metres * 1e3).toPrecision(3))} mm`

/** a/δ: three significant figures below 0.1, two decimals up to 100, whole numbers beyond. */
export function formatRatio(x: number): string {
  if (x < 0.1) return x.toPrecision(3)
  if (x < 100) return x.toFixed(2)
  return x.toFixed(0)
}

/** R_ac/R_dc: seven decimals while the excess is under 0.05%, else three, else one above 100. */
export function formatResistanceRatio(ratio: number): string {
  if (ratio - 1 < 5e-4) return ratio.toFixed(7)
  if (ratio < 100) return ratio.toFixed(3)
  return ratio.toFixed(1)
}

/** Resistance per unit length with an SI prefix and four significant figures. */
export function formatResistance(ohmsPerMetre: number): string {
  if (ohmsPerMetre < 1e-3) return `${(ohmsPerMetre * 1e6).toPrecision(4)} µΩ/m`
  if (ohmsPerMetre < 1) return `${(ohmsPerMetre * 1e3).toPrecision(4)} mΩ/m`
  return `${ohmsPerMetre.toPrecision(4)} Ω/m`
}

/** A magnitude ratio from its log₁₀: 0.212, or 1.54 × 10⁻⁵ below a thousandth. */
export function formatMagnitude(log10Value: number): string {
  if (log10Value >= -3) return (10 ** log10Value).toFixed(3)
  let exponent = Math.floor(log10Value)
  let mantissa = Number((10 ** (log10Value - exponent)).toFixed(2))
  if (mantissa >= 10) {
    mantissa /= 10
    exponent += 1
  }
  return `${mantissa.toFixed(2)} × 10${superscript(exponent)}`
}

/** A phase lag: degrees to one decimal below ten turns, whole cycles beyond. */
export function formatLag(degrees: number): string {
  return degrees < 3600 ? `${degrees.toFixed(1)}°` : `${(degrees / 360).toFixed(1)} cycles`
}
