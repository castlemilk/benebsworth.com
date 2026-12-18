/**
 * Normal modes of an ideal circular membrane: a drumhead with tension but no bending stiffness,
 * no surrounding air and no damping, clamped at a rigid circular rim.
 *
 * Governing equation and units (SI throughout).
 * - Transverse displacement u(r, θ, t) in metres obeys σ ∂²u/∂t² = T ∇²u, so ∂²u/∂t² = c² ∇²u with
 *   wave speed c = √(T/σ). T is the membrane tension per unit length of edge in N/m (not a force in N),
 *   σ is the areal density in kg/m², and N/m ÷ kg/m² = m²/s², so c is in m/s.
 * - Separating u = R(r) cos(mθ) cos(ωt) with k = ω/c turns the radial part into Bessel's equation
 *   r²R″ + rR′ + (k²r² − m²)R = 0. The solution that stays finite at the centre is J_m(kr); the rim
 *   condition u(a) = 0 forces k a to be a zero of J_m.
 * - Mode (m, n): u_mn = J_m(j_mn r/a) cos(mθ) cos(ω_mn t), with j_mn the n-th positive zero of J_m,
 *   ω_mn = j_mn c/a and f_mn = j_mn c/(2π a) in hertz.
 *
 * Conventions.
 * - m ≥ 0 counts nodal diameters; n ≥ 1 counts nodal circles including the rim, so a mode has n − 1
 *   nodal circles inside the rim, at r/a = j_mk / j_mn for k = 1 … n − 1.
 * - Nodal diameters of the cos(mθ) pattern lie along θ = (2k + 1)π/(2m), k = 0 … m − 1. The sin(mθ)
 *   partner mode has the same frequency and is the same picture turned by π/(2m).
 * - Mode shapes are scaled to unit peak displacement: φ_mn = J_m(j_mn ρ) cos(mθ) / max|J_m|, ρ = r/a.
 * - Time on the Lab timeline is measured in periods of the (0, 1) fundamental: τ = t / T₀₁.
 * - Musical intervals are in cents, 1200 log₂ of a frequency ratio; a negative mistuning is flat.
 *
 * Numerical method.
 * - J_m(x) is evaluated from Bessel's integral (1/π) ∫₀^π cos(mτ − x sin τ) dτ with the trapezoid rule.
 *   The integrand is smooth and even about τ = π, so the rule converges geometrically: with 48 panels
 *   the aliasing error is of order J_{96−m}(x), far below 1e-16 for the |x| ≤ 30, m ≤ 12 used here.
 *   `besselJ` refuses |x| > 40, where that error would start to matter.
 * - `besselJSeries` (the ascending power series) and `shootBesselZero` (Runge-Kutta integration of
 *   Bessel's differential equation) share no code with that integral and exist so the tests can
 *   check the zeros two independent ways.
 */

const TAU = 2 * Math.PI

/** Trapezoid panels on [0, π] for Bessel's integral. */
export const BESSEL_PANELS = 48
/** Largest |x| at which the 48-panel rule is trusted. */
export const BESSEL_X_MAX = 40
const NODE_ANGLE = Array.from({ length: BESSEL_PANELS + 1 }, (_, k) => (Math.PI * k) / BESSEL_PANELS)
const NODE_SINE = NODE_ANGLE.map(angle => Math.sin(angle))

/** Largest azimuthal order and radial order the Lab controls reach. */
export const M_MAX = 4
export const N_MAX = 3
/** The Lab timeline spans this many periods of the (0, 1) fundamental. */
export const PERIODS_ON_TIMELINE = 4
/** Largest share of the fundamental that can be mixed into the selected mode. */
export const MIX_MAX = 0.8

/**
 * The worked drumhead: a 0.66 m (26 inch) head, a middle orchestral kettledrum size, with a polyester film of
 * 0.26 kg/m² pulled to 4000 N/m. These three values are an illustrative choice, not a measurement.
 */
export const DRUMHEAD = { radius: 0.33, tension: 4000, arealDensity: 0.26 } as const
export type Drumhead = { radius: number; tension: number; arealDensity: number }

/**
 * Reported measurements, quoted for comparison only and never produced by this model.
 * Christian, Davis, Tubis, Anderson, Mills and Rossing, J. Acoust. Soc. Am. 76 (1984) 1336-1345,
 * modal frequencies of a 0.64 m kettledrum at T = 5360 N/m, as tabulated by Packer (MSc thesis, Durham, 1993, Table 7.1).
 * The areal density is the typical Mylar value Packer lists, used here only to evaluate the ideal formula.
 */
export const REPORTED_KETTLEDRUM = {
  drum: { radius: 0.32, tension: 5360, arealDensity: 0.262 },
  measuredHz: [
    { m: 1, n: 1, hz: 172 },
    { m: 2, n: 1, hz: 258 },
    { m: 3, n: 1, hz: 340 },
    { m: 4, n: 1, hz: 420 },
  ],
} as const

const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉'
/** Unicode subscript for one index, so labels can read J₁ or f₀₁. */
export const subscriptDigit = (value: number) => SUBSCRIPT_DIGITS[value] ?? String(value)
/** Subscript pair for a mode, for example (1, 1) → ₁₁. */
export const modeSubscript = (m: number, n: number) => `${subscriptDigit(m)}${subscriptDigit(n)}`

function assertOrder(m: number) {
  if (!Number.isInteger(m) || m < 0) throw new RangeError(`Bessel order must be a non-negative integer, got ${m}`)
}

/** Bessel function of the first kind J_m(x) for integer m ≥ 0, from Bessel's integral. */
export function besselJ(m: number, x: number): number {
  assertOrder(m)
  if (!(Math.abs(x) <= BESSEL_X_MAX)) throw new RangeError(`besselJ is validated for |x| ≤ ${BESSEL_X_MAX}, got ${x}`)
  if (x === 0) return m === 0 ? 1 : 0
  // Endpoints τ = 0 and τ = π contribute cos(0) = 1 and cos(mπ) = (−1)^m at half weight.
  let sum = 0.5 * (1 + (m % 2 === 0 ? 1 : -1))
  for (let k = 1; k < BESSEL_PANELS; k++) sum += Math.cos(m * NODE_ANGLE[k] - x * NODE_SINE[k])
  return sum / BESSEL_PANELS
}

/** dJ_m/dx from the recurrence J_m′ = (J_{m−1} − J_{m+1})/2, with J₀′ = −J₁. */
export function besselJPrime(m: number, x: number): number {
  assertOrder(m)
  return m === 0 ? -besselJ(1, x) : 0.5 * (besselJ(m - 1, x) - besselJ(m + 1, x))
}

/**
 * Independent evaluation: the ascending series J_m(x) = Σ (−1)^k (x/2)^{2k+m} / (k! (k+m)!).
 * Its terms grow to about e^x/√(2πx) before cancelling, so it loses roughly x/2.3 digits;
 * accurate to 1e-12 for x ≤ 10 and about 1e-9 at x = 20.
 */
export function besselJSeries(m: number, x: number): number {
  assertOrder(m)
  let term = 1
  for (let i = 1; i <= m; i++) term *= x / 2 / i
  let sum = term
  const q = -(x * x) / 4
  for (let k = 1; k < 400; k++) {
    term *= q / (k * (k + m))
    sum += term
    if (Math.abs(term) < 1e-18 * Math.abs(sum) && k > Math.abs(x)) break
  }
  return sum
}

const zeroCache = new Map<number, { zeros: number[]; scannedTo: number }>()

/**
 * The n-th positive zero j_mn of J_m (n = 1 is the smallest).
 * J_m has no zero in (0, m], and neighbouring zeros are more than 3 apart, so a scan in steps of 0.2
 * cannot step over a pair; each bracket is then bisected to the last bit.
 */
export function besselZero(m: number, n: number): number {
  assertOrder(m)
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`Zero index must be a positive integer, got ${n}`)
  let entry = zeroCache.get(m)
  if (!entry) {
    entry = { zeros: [], scannedTo: Math.max(0.5, m) }
    zeroCache.set(m, entry)
  }
  const step = 0.2
  while (entry.zeros.length < n) {
    const lo0 = entry.scannedTo
    const hi0 = lo0 + step
    const fLo = besselJ(m, lo0)
    const fHi = besselJ(m, hi0)
    if (fLo === 0) entry.zeros.push(lo0)
    else if (fLo * fHi < 0) {
      let lo = lo0, hi = hi0, sLo = fLo
      for (let i = 0; i < 64; i++) {
        const mid = 0.5 * (lo + hi)
        const fMid = besselJ(m, mid)
        if (fMid === 0) { lo = mid; hi = mid; break }
        if (sLo * fMid < 0) hi = mid
        else { lo = mid; sLo = fMid }
      }
      entry.zeros.push(0.5 * (lo + hi))
    }
    entry.scannedTo = hi0
  }
  return entry.zeros[n - 1]
}

const peakCache = new Map<number, { at: number; value: number }>()

/**
 * Location and height of the largest |J_m|: x = 0 with J₀ = 1 for m = 0, otherwise the first maximum
 * j′_m1, the only zero of J_m′ in (0, j_m1). Later extrema of J_m are all smaller in magnitude.
 */
export function besselPeak(m: number): { at: number; value: number } {
  assertOrder(m)
  const hit = peakCache.get(m)
  if (hit) return hit
  let peak = { at: 0, value: 1 }
  if (m > 0) {
    // J_m′ > 0 just above 0 and J_m′ < 0 at the first zero of J_m, so the bracket holds one sign change.
    let lo = 1e-6, hi = besselZero(m, 1)
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (lo + hi)
      if (besselJPrime(m, mid) > 0) lo = mid
      else hi = mid
    }
    const at = 0.5 * (lo + hi)
    peak = { at, value: besselJ(m, at) }
  }
  peakCache.set(m, peak)
  return peak
}

/**
 * McMahon's large-n expansion of j_mn with β = (n + m/2 − 1/4)π and μ = 4m²:
 * j ≈ β − (μ − 1)/(8β) − 4(μ − 1)(7μ − 31)/(3 (8β)³). `terms` keeps 1, 2 or 3 of them.
 */
export function mcMahonZero(m: number, n: number, terms: 1 | 2 | 3 = 3): number {
  const beta = (n + m / 2 - 0.25) * Math.PI
  const mu = 4 * m * m
  let value = beta
  if (terms >= 2) value -= (mu - 1) / (8 * beta)
  if (terms >= 3) value -= (4 * (mu - 1) * (7 * mu - 31)) / (3 * (8 * beta) ** 3)
  return value
}

/**
 * Independent check on the zeros: integrate Bessel's equation y″ + y′/x + (1 − m²/x²) y = 0 with
 * classical fourth-order Runge-Kutta, starting just off the origin on the regular solution
 * y = x^m (1 − x²/(4(m+1)) + x⁴/(32(m+1)(m+2))), and return the n-th sign change, polished by Newton
 * steps that reuse the integrator. Shares nothing with `besselJ`.
 */
export function shootBesselZero(m: number, n: number, step = 1e-3): number {
  assertOrder(m)
  const accel = (x: number, y: number, v: number) => -v / x - (1 - (m * m) / (x * x)) * y
  const advance = (x: number, y: number, v: number, h: number): [number, number] => {
    const k1y = v, k1v = accel(x, y, v)
    const k2y = v + 0.5 * h * k1v, k2v = accel(x + 0.5 * h, y + 0.5 * h * k1y, v + 0.5 * h * k1v)
    const k3y = v + 0.5 * h * k2v, k3v = accel(x + 0.5 * h, y + 0.5 * h * k2y, v + 0.5 * h * k2v)
    const k4y = v + h * k3v, k4v = accel(x + h, y + h * k3y, v + h * k3v)
    return [y + (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y), v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)]
  }
  let x = 0.05
  const c2 = -1 / (4 * (m + 1))
  const c4 = 1 / (32 * (m + 1) * (m + 2))
  let y = x ** m * (1 + c2 * x * x + c4 * x ** 4)
  let v = m === 0
    ? 2 * c2 * x + 4 * c4 * x ** 3
    : x ** (m - 1) * (m + (m + 2) * c2 * x * x + (m + 4) * c4 * x ** 4)
  let found = 0
  for (let guard = 0; guard < 200000; guard++) {
    const [y2, v2] = advance(x, y, v, step)
    if (y * y2 < 0 || y2 === 0) {
      found++
      if (found === n) {
        let xa = x, ya = y, va = v
        for (let i = 0; i < 6; i++) {
          const dx = -ya / va
          const [yn, vn] = advance(xa, ya, va, dx)
          xa += dx; ya = yn; va = vn
        }
        return xa
      }
    }
    x += step; y = y2; v = v2
  }
  throw new Error('shootBesselZero: zero not reached')
}

/** Wave speed c = √(T/σ) in m/s for tension T in N/m and areal density σ in kg/m². */
export function waveSpeed(tension: number, arealDensity: number): number {
  return Math.sqrt(tension / arealDensity)
}

/** Frequency ratio f_mn / f₀₁ = j_mn / j₀₁ of an ideal membrane; independent of T, σ and a. */
export function frequencyRatio(m: number, n: number): number {
  return besselZero(m, n) / besselZero(0, 1)
}

/** Modal frequency f_mn = j_mn c / (2π a) in Hz. */
export function modeFrequencyHz(m: number, n: number, drum: Drumhead = DRUMHEAD): number {
  return (besselZero(m, n) * waveSpeed(drum.tension, drum.arealDensity)) / (TAU * drum.radius)
}

/** Musical interval of a frequency ratio in cents. */
export function cents(ratio: number): number {
  return 1200 * Math.log2(ratio)
}

/** The integer harmonic closest to `ratio` on a logarithmic (musical) scale, never below 1. */
export function nearestHarmonic(ratio: number): number {
  const lower = Math.max(1, Math.floor(ratio))
  const upper = lower + 1
  return Math.abs(cents(ratio / lower)) <= Math.abs(cents(ratio / upper)) ? lower : upper
}

/** Interior nodal circles of mode (m, n) as fractions of the rim radius: j_mk / j_mn, k = 1 … n − 1. */
export function nodalRadii(m: number, n: number): number[] {
  const rim = besselZero(m, n)
  return Array.from({ length: n - 1 }, (_, k) => besselZero(m, k + 1) / rim)
}

/** Directions θ ∈ (0, π) of the m nodal diameters of the cos(mθ) pattern. */
export function nodalDiameterAngles(m: number): number[] {
  return Array.from({ length: m }, (_, k) => ((2 * k + 1) * Math.PI) / (2 * m))
}

/** Radial profile of mode (m, n) at ρ = r/a, scaled so the largest displacement on the head is 1. */
export function radialProfile(m: number, n: number, rho: number): number {
  return besselJ(m, besselZero(m, n) * rho) / besselPeak(m).value
}

/** Mode shape φ_mn(ρ, θ) = J_m(j_mn ρ) cos(mθ) / max|J_m|, with unit peak displacement. */
export function modeShape(m: number, n: number, rho: number, theta: number): number {
  return radialProfile(m, n, rho) * Math.cos(m * theta)
}

export type ModeEntry = { m: number; n: number; zero: number; ratio: number }

/** Every mode with f_mn / f₀₁ ≤ maxRatio, in rising frequency. Each m ≥ 1 entry is a cos/sin pair. */
export function modesBelow(maxRatio: number): ModeEntry[] {
  const j01 = besselZero(0, 1)
  const limit = maxRatio * j01
  const out: ModeEntry[] = []
  for (let m = 0; besselZero(m, 1) <= limit; m++) {
    for (let n = 1; besselZero(m, n) <= limit; n++) {
      const zero = besselZero(m, n)
      out.push({ m, n, zero, ratio: zero / j01 })
    }
  }
  return out.sort((a, b) => a.zero - b.zero)
}

export type DrumControls = {
  /** Nodal diameters of the selected mode, 0 … M_MAX. */
  m: number
  /** Nodal circles of the selected mode counting the rim, 1 … N_MAX. */
  n: number
  /** Share w of the (0, 1) fundamental mixed into the selected mode, 0 … MIX_MAX. */
  mix: number
}

export type DrumState = {
  m: number
  n: number
  /** True when the selected mode is the (0, 1) fundamental itself. */
  isFundamental: boolean
  /** Bessel zero j_mn of the selected mode and j₀₁ of the fundamental. */
  zero: number
  zero01: number
  /** f_mn / f₀₁. */
  ratio: number
  /** 1-based position of the selected mode in the drum's rising list of distinct frequencies. */
  rank: number
  /** Nearest integer harmonic p of the fundamental, and the mode's mistuning from it in cents (negative = flat). */
  harmonic: number
  mistuningCents: number
  /** Interval from the fundamental up to the selected mode in cents. */
  intervalCents: number
  /** Interior nodal circles as fractions of the rim radius, and nodal diameter directions in radians. */
  nodalRadii: number[]
  nodalAngles: number[]
  /** ρ = r/a of the first antinode of the selected mode along θ = 0. */
  antinodeRho: number
  /** Amplitudes of the fundamental and of the selected mode in the superposition (they sum to 1). */
  weightFundamental: number
  weightSelected: number
  /** Timeline fraction clamped to [0, 1] and elapsed time τ = t/T₀₁ in fundamental periods. */
  fraction: number
  tau: number
  /** cos of the fundamental's, the selected mode's and the string partial's phase at τ. */
  cosFundamental: number
  cosSelected: number
  cosStringPartial: number
  /** Cycles completed by the selected drum mode and by the string's p-th harmonic since release. */
  drumCycles: number
  stringCycles: number
  /** Phase past the start of the current cycle, in degrees within [0, 360). */
  drumPhaseDeg: number
  stringPhaseDeg: number
  /** Worked drumhead: wave speed (m/s), f₀₁ and f_mn (Hz). */
  waveSpeed: number
  f01Hz: number
  fmnHz: number
}

const clampInt = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(value)))
const phaseDegrees = (cycles: number) => {
  const deg = 360 * (cycles - Math.floor(cycles))
  // Fold values that would print as 360.0 back to the start of the cycle.
  return deg >= 359.95 ? 0 : deg
}

let cached: { key: string; state: DrumState } | undefined

/** One shared calculation per frame for the scene, the readouts and the plate. */
export function drumState(controls: DrumControls, fraction: number): DrumState {
  const m = clampInt(controls.m, 0, M_MAX)
  const n = clampInt(controls.n, 1, N_MAX)
  const mix = Math.min(MIX_MAX, Math.max(0, controls.mix))
  const clamped = Math.min(1, Math.max(0, fraction))
  const key = `${m}|${n}|${mix}|${clamped}`
  if (cached?.key === key) return cached.state

  const isFundamental = m === 0 && n === 1
  const zero = besselZero(m, n)
  const zero01 = besselZero(0, 1)
  const ratio = zero / zero01
  const harmonic = nearestHarmonic(ratio)
  const tau = PERIODS_ON_TIMELINE * clamped
  const drumCycles = ratio * tau
  const stringCycles = harmonic * tau
  const speed = waveSpeed(DRUMHEAD.tension, DRUMHEAD.arealDensity)
  const f01Hz = (zero01 * speed) / (TAU * DRUMHEAD.radius)
  const state: DrumState = {
    m,
    n,
    isFundamental,
    zero,
    zero01,
    ratio,
    rank: modesBelow(ratio + 1e-9).length,
    harmonic,
    mistuningCents: cents(ratio / harmonic),
    intervalCents: cents(ratio),
    nodalRadii: nodalRadii(m, n),
    nodalAngles: nodalDiameterAngles(m),
    antinodeRho: besselPeak(m).at / zero,
    weightFundamental: isFundamental ? 0 : mix,
    weightSelected: isFundamental ? 1 : 1 - mix,
    fraction: clamped,
    tau,
    cosFundamental: Math.cos(TAU * tau),
    cosSelected: Math.cos(TAU * drumCycles),
    cosStringPartial: Math.cos(TAU * stringCycles),
    drumCycles,
    stringCycles,
    drumPhaseDeg: phaseDegrees(drumCycles),
    stringPhaseDeg: phaseDegrees(stringCycles),
    waveSpeed: speed,
    f01Hz,
    fmnHz: f01Hz * ratio,
  }
  cached = { key, state }
  return state
}

/**
 * Membrane displacement at (ρ, θ) and time τ (in fundamental periods), in units of the peak amplitude:
 * u = w φ₀₁(ρ) cos(2πτ) + (1 − w) φ_mn(ρ, θ) cos(2π (j_mn/j₀₁) τ). Both terms start at rest at full
 * displacement, which is the shape a head released from that deformation would follow.
 */
export function membraneDisplacement(controls: DrumControls, rho: number, theta: number, tau: number): number {
  const state = drumState(controls, 0)
  const selected = state.weightSelected * modeShape(state.m, state.n, rho, theta) * Math.cos(TAU * state.ratio * tau)
  const fundamental = state.weightFundamental * modeShape(0, 1, rho, 0) * Math.cos(TAU * tau)
  return selected + fundamental
}

/**
 * The comparison string, fixed at s = 0 and s = 1, carrying the same recipe with harmonic partials:
 * y = w sin(πs) cos(2πτ) + (1 − w) sin(pπs) cos(2π p τ), p the harmonic nearest the drum mode.
 * Its partials are exact integer multiples, so it repeats every fundamental period.
 */
export function stringDisplacement(controls: DrumControls, s: number, tau: number): number {
  const state = drumState(controls, 0)
  const p = state.harmonic
  return state.weightFundamental * Math.sin(Math.PI * s) * Math.cos(TAU * tau)
    + state.weightSelected * Math.sin(p * Math.PI * s) * Math.cos(TAU * p * tau)
}
