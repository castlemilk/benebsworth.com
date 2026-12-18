/**
 * Fresnel diffraction of a normally incident plane wave by an opaque circular disc of radius a
 * (the Arago or Poisson spot) and by its complement, a circular hole of radius a in an opaque screen.
 *
 * Units.
 * - Disc or hole radius a in millimetres, screen distance b in metres, wavelength λ in nanometres.
 * - Radial screen coordinate r in millimetres, also given as u = r / a (dimensionless).
 * - Fields are complex amplitudes divided by the unobstructed amplitude U₀ with the common carrier
 *   e^{ikb} removed, so the unobstructed wave is exactly 1 and intensities are I / I₀.
 *
 * Conventions.
 * - Time dependence e^{−iωt}, so a wave that has travelled farther carries a larger phase.
 * - Fresnel number N = a² / (λ b). The n-th paraxial Fresnel zone seen from the axial screen point
 *   has outer radius ρ_n = √(n λ b), so the disc covers (the hole exposes) exactly N zones.
 * - Paraxial (Fresnel) field of the hole, with ρ = a t:
 *     A(u) = −2πi N e^{iπN u²} ∫₀¹ e^{iπN t²} J₀(2πN u t) t dt.
 *   The disc follows from Babinet's principle, D(u) = 1 − A(u).
 * - On the axis A(0) = 1 − e^{iπN} and D(0) = e^{iπN}: |A|² = 4 sin²(πN/2), |D|² = 1.
 * - Close to the axis and for N of a few or more, D(u) ≈ e^{iπN(1+u²)} J₀(2πN u), the coherent sum
 *   of wavelets from the rim. Its first zero is at r₁ = (j₀,₁ / 2π) λ b / a = 0.3827 λ b / a.
 * - On the geometric edge, u = 1, the field is known in closed form (Lommel's functions reduce
 *   there): D(1) = ½ [1 + e^{2πiN} J₀(2πN)] and A(1) = ½ [1 − e^{2πiN} J₀(2πN)]. The ½ is the
 *   straight-edge value; the second term is the wavelet from the far side of the rim.
 *
 * Regime of validity. The Fresnel phase drops a term k ρ⁴ / (8 b³) = (π/4) N (a/b)², which stays
 * below 4 × 10⁻⁴ rad over this Lab's control ranges. The on-axis scalar results that keep the
 * obliquity factor are given separately: they differ from 1 only at order (a/b)².
 */

export type Complex = [number, number]

/** First positive zero of J₀. */
export const J0_FIRST_ZERO = 2.404825557695773
/** r₁ = SPOT_COEFFICIENT · λ b / a, from j₀,₁ / (2π). */
export const SPOT_COEFFICIENT = J0_FIRST_ZERO / (2 * Math.PI)

export const DISC = 0
export const APERTURE = 1

export type AragoControls = {
  /** Disc or hole radius a in mm. */
  radius: number
  /** Screen distance b in m. */
  distance: number
  /** Wavelength λ in nm. */
  wavelength: number
  /** 0 for the opaque disc, 1 for the circular hole. */
  obstacle: number
}

/** Lengths on the screen: whole micrometres below a millimetre, millimetres to 0.01 above. */
export function formatScreenLength(micrometres: number): string {
  return micrometres < 999.5 ? `${micrometres.toFixed(0)} µm` : `${(micrometres / 1000).toFixed(2)} mm`
}

/** λ b in mm², from λ in nm and b in m. (1 nm · 1 m = 10⁻³ mm².) */
export function lambdaBMm2(wavelengthNm: number, distanceM: number): number {
  return wavelengthNm * distanceM * 1e-3
}

/** Fresnel number N = a² / (λ b), dimensionless. */
export function fresnelNumber(radiusMm: number, distanceM: number, wavelengthNm: number): number {
  return (radiusMm * radiusMm) / lambdaBMm2(wavelengthNm, distanceM)
}

/** Outer radius of the n-th paraxial Fresnel zone, ρ_n = √(n λ b), in mm. */
export function zoneRadiusMm(n: number, distanceM: number, wavelengthNm: number): number {
  return Math.sqrt(Math.max(0, n) * lambdaBMm2(wavelengthNm, distanceM))
}

/**
 * Outer radius of the n-th Fresnel zone without the paraxial approximation, in mm: the radius whose
 * path to the axial point exceeds b by nλ/2, ρ_n² = n λ b + (n λ / 2)².
 */
export function zoneRadiusExactMm(n: number, distanceM: number, wavelengthNm: number): number {
  const lambdaMm = wavelengthNm * 1e-6
  return Math.sqrt(Math.max(0, n) * lambdaBMm2(wavelengthNm, distanceM) + (n * lambdaMm / 2) ** 2)
}

/**
 * Bessel function J₀(x). Ascending series below |x| = 12 (cancellation costs about three digits at
 * the top of that range), Hankel asymptotic expansion above it, truncated at its smallest term.
 * Absolute error stays below 1e-10 everywhere.
 */
export function besselJ0(x: number): number {
  const ax = x < 0 ? -x : x
  if (ax < 12) {
    const q = -0.25 * ax * ax
    let term = 1
    let sum = 1
    for (let k = 1; k < 60; k++) {
      term *= q / (k * k)
      sum += term
      if (k > ax && (term < 0 ? -term : term) < 1e-17) break
    }
    return sum
  }
  // J₀(x) = √(2/(πx)) [P cos χ − Q sin χ], χ = x − π/4, with the Hankel series for P and Q.
  // With a_k = (−1)^k (1·9·25 ⋯ (2k−1)²) / (k! 8^k):  P = Σ (−1)^m a_{2m} / x^{2m},
  // Q = Σ (−1)^m a_{2m+1} / x^{2m+1}.
  const inv = 1 / (8 * ax)
  let p = 1
  let q = 0
  let term = 1
  let last = Infinity
  for (let k = 1; k < 40; k++) {
    const odd = 2 * k - 1
    term *= -(odd * odd * inv) / k
    const size = term < 0 ? -term : term
    if (size > last) break
    last = size
    const sign = (k >> 1) % 2 === 0 ? 1 : -1
    if (k % 2 === 1) q += sign * term
    else p += sign * term
    if (size < 1e-16) break
  }
  const chi = ax - Math.PI / 4
  return Math.sqrt(2 / (Math.PI * ax)) * (p * Math.cos(chi) - q * Math.sin(chi))
}

/**
 * Bessel functions J₀ … J_{nMax} at x by Miller's downward recurrence, normalised with
 * J₀ + 2 Σ J_{2k} = 1. Shares no code with `besselJ0` and is accurate to about 1e-14.
 */
export function besselJSequence(nMax: number, x: number): number[] {
  const ax = Math.abs(x)
  const out = new Array<number>(nMax + 1).fill(0)
  if (ax < 1e-300) { out[0] = 1; return out }
  const start = 2 * Math.ceil((Math.max(nMax, ax) + 12 + 2.2 * Math.sqrt(40 * Math.max(nMax, ax, 1))) / 2)
  let next = 0
  let current = 1e-300
  let norm = 0
  for (let n = start; n >= 1; n--) {
    const previous = (2 * n / ax) * current - next
    next = current
    current = previous
    // `current` now holds the unnormalised J_{n−1}.
    if (n - 1 <= nMax) out[n - 1] = current
    if ((n - 1) % 2 === 0) norm += n - 1 === 0 ? current : 2 * current
    if (Math.abs(current) > 1e250) {
      current *= 1e-250; next *= 1e-250; norm *= 1e-250
      for (let i = n - 1; i <= nMax; i++) out[i] *= 1e-250
    }
  }
  for (let i = 0; i <= nMax; i++) {
    out[i] /= norm
    if (x < 0 && i % 2 === 1) out[i] = -out[i]
  }
  return out
}

const GL_NODES = [0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363]
const GL_WEIGHTS = [0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763]

/** Composite 8-point Gauss-Legendre quadrature of a complex integrand on [lo, hi]. */
export function integrateComplex(fn: (t: number) => Complex, lo: number, hi: number, panels: number): Complex {
  const h = (hi - lo) / panels
  let re = 0
  let im = 0
  for (let p = 0; p < panels; p++) {
    const mid = lo + (p + 0.5) * h
    for (let j = 0; j < 4; j++) {
      const dx = 0.5 * h * GL_NODES[j]
      const left = fn(mid - dx)
      const right = fn(mid + dx)
      re += GL_WEIGHTS[j] * (left[0] + right[0])
      im += GL_WEIGHTS[j] * (left[1] + right[1])
    }
  }
  return [0.5 * h * re, 0.5 * h * im]
}

/**
 * Paraxial field of the circular hole at u = r / a for Fresnel number N, by direct numerical
 * integration of A(u) = −2πi N e^{iπN u²} ∫₀¹ e^{iπN t²} J₀(2πN u t) t dt with composite 8-point
 * Gauss-Legendre panels. `panelsPerCycle` sets the density; the default is accurate to better
 * than 1e-9. (The loop is written out here, without closures, because it runs for every sample of
 * every profile.)
 */
export function apertureField(N: number, u: number, panelsPerCycle = 1.5): Complex {
  const au = u < 0 ? -u : u
  const panels = Math.max(4, Math.ceil(panelsPerCycle * N * (1 + 2 * au)) + 4)
  const w = 2 * Math.PI * N * au
  const piN = Math.PI * N
  const h = 1 / panels
  let re = 0
  let im = 0
  for (let p = 0; p < panels; p++) {
    const mid = (p + 0.5) * h
    for (let j = 0; j < 4; j++) {
      const dx = 0.5 * h * GL_NODES[j]
      const weight = GL_WEIGHTS[j]
      const t1 = mid - dx
      const t2 = mid + dx
      const g1 = weight * t1 * (w === 0 ? 1 : besselJ0(w * t1))
      const g2 = weight * t2 * (w === 0 ? 1 : besselJ0(w * t2))
      const ph1 = piN * t1 * t1
      const ph2 = piN * t2 * t2
      re += g1 * Math.cos(ph1) + g2 * Math.cos(ph2)
      im += g1 * Math.sin(ph1) + g2 * Math.sin(ph2)
    }
  }
  re *= 0.5 * h
  im *= 0.5 * h
  // Multiply by −2πi N e^{iπN u²}: (−i)(x + iy) = y − ix.
  const scale = 2 * piN
  const c = Math.cos(piN * au * au)
  const sn = Math.sin(piN * au * au)
  const pr = scale * im
  const pi = -scale * re
  return [pr * c - pi * sn, pr * sn + pi * c]
}

/** Paraxial field behind the opaque disc, D(u) = 1 − A(u) (Babinet's principle). */
export function discField(N: number, u: number, panelsPerCycle = 1.5): Complex {
  const [re, im] = apertureField(N, u, panelsPerCycle)
  return [1 - re, -im]
}

/** Paraxial intensity I / I₀ at u = r / a behind the disc (obstacle 0) or the hole (obstacle 1). */
export function intensity(N: number, u: number, obstacle: number, panelsPerCycle = 1.5): number {
  const [re, im] = obstacle >= 0.5 ? apertureField(N, u, panelsPerCycle) : discField(N, u, panelsPerCycle)
  return re * re + im * im
}

/**
 * The same hole field from Lommel's two-variable series, an independent route that uses Bessel
 * functions of every order from the downward recurrence and no quadrature. With p = 2πN and
 * v = 2πN u, the inner series (r < a) is V_n = Σ (−1)^s (v/p)^{n+2s} J_{n+2s}(v) and the outer
 * series (r > a) is U_n = Σ (−1)^s (p/v)^{n+2s} J_{n+2s}(v).
 */
export function lommelApertureField(N: number, u: number): Complex {
  const au = Math.abs(u)
  const p = 2 * Math.PI * N
  const v = p * au
  if (au < 1e-12) return [1 - Math.cos(p / 2), -Math.sin(p / 2)]
  const inner = au < 1
  const ratio = inner ? au : 1 / au
  const logRatio = Math.log(ratio)
  // Terms fall as ratio^m J_m(v), and J_m(v) dies off faster than exponentially once m passes v.
  const orders = Math.ceil(v + 20 + 15 * Math.cbrt(v))
  const J = besselJSequence(orders, v)
  const series = (n: number) => {
    let sum = 0
    for (let s = 0; n + 2 * s <= orders; s++) {
      const m = n + 2 * s
      sum += (s % 2 === 0 ? 1 : -1) * Math.exp(m * logRatio) * J[m]
    }
    return sum
  }
  // I(u) = ∫₀¹ e^{i p t²/2} J₀(v t) t dt, written with Lommel's functions.
  let ire: number
  let iim: number
  if (inner) {
    const v0 = series(0)
    const v1 = series(1)
    const phi = (v * v) / (2 * p)
    // I = (i/p) [ e^{−iφ} − e^{ip/2} (V₀ − i V₁) ]
    const er = Math.cos(phi) - (Math.cos(p / 2) * v0 + Math.sin(p / 2) * v1)
    const ei = -Math.sin(phi) - (Math.sin(p / 2) * v0 - Math.cos(p / 2) * v1)
    ire = -ei / p
    iim = er / p
  } else {
    const u1 = series(1)
    const u2 = series(2)
    // I = (1/p) e^{ip/2} (U₁ − i U₂)
    ire = (Math.cos(p / 2) * u1 + Math.sin(p / 2) * u2) / p
    iim = (Math.sin(p / 2) * u1 - Math.cos(p / 2) * u2) / p
  }
  // A = −i p e^{i p u²/2} I
  const c = Math.cos((p * au * au) / 2)
  const s = Math.sin((p * au * au) / 2)
  const pr = p * iim
  const pi = -p * ire
  return [pr * c - pi * s, pr * s + pi * c]
}

/** Paraxial on-axis intensity behind the hole, 4 sin²(πN/2). */
export function apertureOnAxis(N: number): number {
  const s = Math.sin((Math.PI * N) / 2)
  return 4 * s * s
}

export type OnAxisScalar = {
  /** cos χ = b / √(a² + b²), the obliquity of the rim seen from the axial point. */
  cosChi: number
  /** Disc, Rayleigh-Sommerfeld first kind (field prescribed on the screen): cos² χ = b²/(a²+b²). */
  discRS1: number
  /** Disc, Rayleigh-Sommerfeld second kind (normal derivative prescribed): exactly 1. */
  discRS2: number
  /** Disc, Kirchhoff boundary conditions (the mean of the two): ((1 + cos χ)/2)². */
  discKirchhoff: number
  /** Hole, Rayleigh-Sommerfeld first kind: 1 + cos² χ − 2 cos χ cos(k(s_a − b)). */
  apertureRS1: number
  /** Rim path excess k (s_a − b) in radians, which tends to πN in the paraxial limit. */
  rimPhase: number
}

/**
 * On-axis intensities I / I₀ from the three standard scalar diffraction integrals, evaluated in
 * closed form without the paraxial approximation. With s_a = √(a² + b²):
 *   RS-I   disc field = (b/s_a) e^{ik s_a},  RS-II disc field = e^{ik s_a},  Kirchhoff = their mean.
 */
export function onAxisScalar(radiusMm: number, distanceM: number, wavelengthNm: number): OnAxisScalar {
  const a = radiusMm * 1e-3
  const b = distanceM
  const lambda = wavelengthNm * 1e-9
  const sa = Math.hypot(a, b)
  const cosChi = b / sa
  // s_a − b computed without cancellation.
  const rimPhase = ((2 * Math.PI) / lambda) * ((a * a) / (sa + b))
  return {
    cosChi,
    discRS1: cosChi * cosChi,
    discRS2: 1,
    discKirchhoff: ((1 + cosChi) / 2) ** 2,
    apertureRS1: 1 + cosChi * cosChi - 2 * cosChi * Math.cos(rimPhase),
    rimPhase,
  }
}

/**
 * Independent check of the closed forms: the non-paraxial Rayleigh-Sommerfeld integrals over the
 * hole, done numerically in ρ with the carrier e^{ikb} removed. `kind` 1 uses the kernel
 * (1/2π)(e^{iks}/s)(b/s)(1/s − ik), `kind` 2 uses (−ik/2π) e^{iks}/s.
 */
export function onAxisApertureQuadrature(radiusMm: number, distanceM: number, wavelengthNm: number, kind: 1 | 2, panels = 96): Complex {
  const a = radiusMm * 1e-3
  const b = distanceM
  const k = (2 * Math.PI) / (wavelengthNm * 1e-9)
  return integrateComplex(rho => {
    const s = Math.hypot(rho, b)
    const phase = k * ((rho * rho) / (s + b))
    const c = Math.cos(phase)
    const sn = Math.sin(phase)
    if (kind === 1) {
      // (b/s²)(1/s − ik) e^{iφ} ρ
      const g = (b / (s * s)) * rho
      return [g * (c / s + k * sn), g * (sn / s - k * c)]
    }
    // (−ik/s) e^{iφ} ρ
    const g = (k / s) * rho
    return [g * sn, -g * c]
  }, 0, a, panels)
}

/**
 * Intensity I / I₀ exactly on the geometric edge, u = 1, in closed form:
 *   ¼ [1 ± 2 cos(2πN) J₀(2πN) + J₀²(2πN)],  + behind the disc, − behind the hole.
 * It follows from writing the Fresnel integral in polar coordinates centred on the detector, where
 * the radial integral is elementary and a point on the rim sees the far rim at distance 2a |cos θ|.
 * A straight edge gives ¼; for large N the disc value lies between ¼ − 0.023/√N and ¼ + 0.136/√N.
 */
export function edgeIntensity(N: number, obstacle: number): number {
  const j = besselJ0(2 * Math.PI * N)
  const sign = obstacle >= 0.5 ? -1 : 1
  return 0.25 * (1 + sign * 2 * Math.cos(2 * Math.PI * N) * j + j * j)
}

/** Near-axis estimate behind the disc, I / I₀ ≈ J₀²(2πN u). */
export function nearAxisDiscIntensity(N: number, u: number): number {
  const j = besselJ0(2 * Math.PI * N * u)
  return j * j
}

/** J₀ estimate of the first dark ring radius in mm, r₁ = 0.3827 λ b / a. */
export function spotRadiusEstimateMm(radiusMm: number, distanceM: number, wavelengthNm: number): number {
  return (SPOT_COEFFICIENT * lambdaBMm2(wavelengthNm, distanceM)) / radiusMm
}

/**
 * Mean phasor of `count` equally spaced rim wavelets at a detector displaced u = r / a from the
 * axis, relative to the rim's mean path: (1/count) Σ e^{−2πi N u cos φ_j}. The paraxial path from
 * the rim point at azimuth φ is b + (a² + r² − 2 a r cos φ) / (2b). The mean equals J₀(2πN u) up
 * to aliasing terms of order J_count(2πN u), negligible while 2πN u is well below `count`.
 */
export function rimPhasor(N: number, u: number, count: number): { mean: Complex; phases: number[] } {
  let re = 0
  let im = 0
  const phases: number[] = []
  for (let j = 0; j < count; j++) {
    const phi = (2 * Math.PI * (j + 0.5)) / count
    const phase = -2 * Math.PI * N * u * Math.cos(phi)
    phases.push(phase)
    re += Math.cos(phase)
    im += Math.sin(phase)
  }
  return { mean: [re / count, im / count], phases }
}

export type RingFeature = {
  /** 'dark' when the axis is a local maximum and the feature is the first minimum, else 'bright'. */
  kind: 'dark' | 'bright'
  /** u = r / a of the first extremum away from the axis. */
  u: number
  /** I / I₀ there. */
  intensity: number
}

/**
 * First extremum of the radial profile away from the axis: the first dark ring when the centre is
 * bright, the first bright ring when the centre is dark. Scans outwards in steps well below the
 * J₀ ring spacing, then refines by golden-section search.
 */
export function firstRing(N: number, obstacle: number): RingFeature {
  const f = (u: number) => intensity(N, u, obstacle, 0.75)
  const step = Math.min(0.02, 0.04 / Math.max(N, 0.05))
  const i0 = f(0)
  const i1 = f(step)
  // Behind the hole the axis is a minimum when 4 sin²(πN/2) curves upward off axis.
  const centreBright = i1 < i0
  const sign = centreBright ? 1 : -1
  let prev = i0
  let lo = 0
  let u = step
  let found = false
  for (let n = 0; n < 4000 && u < 6; n++, u += step) {
    const value = f(u)
    if (sign * (value - prev) > 0) { found = true; break }
    lo = Math.max(0, u - step)
    prev = value
  }
  if (!found) return { kind: centreBright ? 'dark' : 'bright', u, intensity: f(u) }
  let a = lo
  let b = u
  const g = (Math.sqrt(5) - 1) / 2
  let c = b - g * (b - a)
  let d = a + g * (b - a)
  let fc = sign * f(c)
  let fd = sign * f(d)
  for (let n = 0; n < 60 && b - a > 1e-10; n++) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = sign * f(c) }
    else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = sign * f(d) }
  }
  const best = (a + b) / 2
  return { kind: centreBright ? 'dark' : 'bright', u: best, intensity: f(best) }
}

export type RadialProfile = {
  /** Sample positions u = r / a, increasing from 0. */
  u: number[]
  /** I / I₀ at each sample. */
  intensity: number[]
  /** Largest sampled intensity. */
  peak: number
}

const profileCache = new Map<string, RadialProfile>()

/**
 * Radial intensity profile from the axis to uMax: uniform steps (more of them at large N, where
 * the fringes are finer) plus `central` extra samples inside the first four J₀ ring radii, so the
 * narrow central spot stays resolved.
 */
export function radialProfile(N: number, obstacle: number, uMax: number, samples = Math.round(Math.min(360, 140 + 12 * N)), central = 40): RadialProfile {
  const mode = obstacle >= 0.5 ? APERTURE : DISC
  const key = `${N.toPrecision(12)}|${mode}|${uMax.toPrecision(8)}|${samples}|${central}`
  const hit = profileCache.get(key)
  if (hit) return hit
  const positions: number[] = []
  for (let i = 0; i <= samples; i++) positions.push((uMax * i) / samples)
  const core = Math.min(uMax, (4 * SPOT_COEFFICIENT) / Math.max(N, 0.05))
  for (let i = 1; i < central; i++) positions.push((core * i) / central)
  positions.sort((p, q) => p - q)
  const u: number[] = []
  for (const value of positions) if (!u.length || value - u[u.length - 1] > 1e-9) u.push(value)
  // 0.6 panels per cycle keeps the field within 1e-8 of the converged value (pinned in the tests).
  const values = u.map(value => intensity(N, value, mode, 0.6))
  const profile = { u, intensity: values, peak: Math.max(...values) }
  if (profileCache.size > 24) profileCache.delete(profileCache.keys().next().value as string)
  profileCache.set(key, profile)
  return profile
}

/** Linear interpolation of a cached profile at u. */
export function sampleProfile(profile: RadialProfile, u: number): number {
  const { u: xs, intensity: ys } = profile
  if (u <= xs[0]) return ys[0]
  if (u >= xs[xs.length - 1]) return ys[ys.length - 1]
  let lo = 0
  let hi = xs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (xs[mid] <= u) lo = mid
    else hi = mid
  }
  const w = (u - xs[lo]) / (xs[hi] - xs[lo])
  return ys[lo] + w * (ys[hi] - ys[lo])
}

/** Fraction of the incident power through the hole that lands inside u ≤ uMax: ∫ I 2u du. */
export function aperturePowerWithin(N: number, uMax: number, panels: number): number {
  const [re] = integrateComplex(u => [2 * u * intensity(N, u, APERTURE, 1), 0], 0, uMax, panels)
  return re
}

export type AragoState = {
  radiusMm: number
  distanceM: number
  wavelengthNm: number
  /** 0 disc, 1 hole. */
  obstacle: number
  /** Fresnel number N = a² / (λ b). */
  N: number
  /** Radius of the first Fresnel zone √(λ b) in mm. */
  zoneOneMm: number
  /**
   * Local width of the Fresnel zones at the rim, λ b / (2a), in µm: dρ_n/dn at ρ = a. The zones
   * either side of the rim straddle it (√(a² + λb) − a outside, a − √(a² − λb) inside).
   */
  rimZoneWidthUm: number
  /** Width of the first exposed zone outside a disc's rim, √(a² + λ b) − a, in µm. */
  outerZoneWidthUm: number
  /** Paraxial on-axis intensities I / I₀. */
  discAxis: number
  apertureAxis: number
  /** On-axis intensity for the selected obstacle. */
  axis: number
  /** Non-paraxial scalar on-axis results. */
  scalar: OnAxisScalar
  /** Dropped Fresnel phase term (π/4) N (a/b)² in radians. */
  fresnelPhaseError: number
  /** First extremum of the selected profile away from the axis. */
  ring: RingFeature
  /** That extremum's radius in µm. */
  ringRadiusUm: number
  /** J₀ estimate 0.3827 λ b / a in µm. */
  spotEstimateUm: number
  /**
   * Angular radius of the spot seen from the disc, r₁ / b = 0.3827 λ / a, in milliradians. A source
   * wider than this, seen from the disc, smears the spot away.
   */
  spotAngleMrad: number
  /** Timeline fraction clamped to [0, 1]. */
  fraction: number
  /** Detector position u = r / a = PROBE_SPAN · fraction. */
  probeU: number
  /** Detector radius in µm. */
  probeRadiusUm: number
  /** I / I₀ at the detector for the selected obstacle. */
  probeIntensity: number
}

/** The timeline scans the detector from the axis to this many radii. */
export const PROBE_SPAN = 1.5

const stateCache = new Map<string, AragoState>()

/** One shared calculation per frame for the scene, the readouts and the plate. */
export function aragoState({ radius, distance, wavelength, obstacle }: AragoControls, fraction: number): AragoState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const mode = obstacle >= 0.5 ? APERTURE : DISC
  const key = `${radius}|${distance}|${wavelength}|${mode}|${clamped}`
  const hit = stateCache.get(key)
  if (hit) return hit
  const N = fresnelNumber(radius, distance, wavelength)
  const ring = firstRingCached(N, mode)
  const probeU = PROBE_SPAN * clamped
  const scalar = onAxisScalar(radius, distance, wavelength)
  const lambdaB = lambdaBMm2(wavelength, distance)
  const apertureAxis = apertureOnAxis(N)
  const state: AragoState = {
    radiusMm: radius,
    distanceM: distance,
    wavelengthNm: wavelength,
    obstacle: mode,
    N,
    zoneOneMm: Math.sqrt(lambdaB),
    rimZoneWidthUm: (lambdaB / (2 * radius)) * 1000,
    outerZoneWidthUm: (lambdaB / (Math.sqrt(radius * radius + lambdaB) + radius)) * 1000,
    discAxis: 1,
    apertureAxis,
    axis: mode === APERTURE ? apertureAxis : 1,
    scalar,
    fresnelPhaseError: (Math.PI / 4) * N * ((radius * 1e-3) / distance) ** 2,
    ring,
    ringRadiusUm: ring.u * radius * 1000,
    spotEstimateUm: spotRadiusEstimateMm(radius, distance, wavelength) * 1000,
    spotAngleMrad: (SPOT_COEFFICIENT * wavelength * 1e-9) / (radius * 1e-3) * 1000,
    fraction: clamped,
    probeU,
    probeRadiusUm: probeU * radius * 1000,
    probeIntensity: probeU === 0 ? (mode === APERTURE ? apertureAxis : 1) : intensity(N, probeU, mode),
  }
  if (stateCache.size > 64) stateCache.delete(stateCache.keys().next().value as string)
  stateCache.set(key, state)
  return state
}

const ringCache = new Map<string, RingFeature>()
function firstRingCached(N: number, mode: number): RingFeature {
  const key = `${N.toPrecision(12)}|${mode}`
  const hit = ringCache.get(key)
  if (hit) return hit
  const ring = firstRing(N, mode)
  if (ringCache.size > 64) ringCache.delete(ringCache.keys().next().value as string)
  ringCache.set(key, ring)
  return ring
}
