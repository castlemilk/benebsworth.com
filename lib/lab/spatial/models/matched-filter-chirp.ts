/**
 * Matched filtering, linear FM (LFM) chirp pulse compression, and the Woodward ambiguity function.
 *
 * Conventions and units.
 * - Pulse duration T = 1 (all times and delays are dimensionless in units of T; frequencies and
 *   Doppler shifts are dimensionless in units of 1/T, so nu = f_d * T is the number of Doppler
 *   cycles across one pulse duration).
 * - Transmitted complex baseband up-chirp on t in [-T/2, T/2], normalised to unit energy (E = 1):
 *     s(t) = (1 / sqrt(T)) * rect(t / T) * exp(j * pi * B * t^2 / T)
 *   Instantaneous frequency is f_inst(t) = (B / T) * t, sweeping linearly from -B/2 to +B/2.
 *   The time-bandwidth product BT = B * T is the pulse-compression ratio.
 * - Receiver reference filter uses an optional raised-cosine amplitude taper w(t) = a_0 + a_1 cos(2 pi t / T)
 *   on |t| <= T/2 (transmitted pulse stays constant-modulus rectangular for saturated HPA operation):
 *     window = 0 (Rectangular): a_0 = 1.00, a_1 = 0.00  (matched filter, 0.00 dB SNR loss)
 *     window = 1 (Hamming):     a_0 = 0.54, a_1 = 0.46  (mismatched filter, -1.34 dB SNR loss)
 *   The receiver reference r_ref(t) = w(t) s(t) / ||w s||_2 has unit energy so white-noise output
 *   variance is identical across windows.
 * - Complex cross-ambiguity function (matched-filter output at delay tau for a target echo shifted
 *   by Doppler f_d, r(t) = s(t) exp(j 2 pi f_d t), h(t) = r_ref*(-t)):
 *     chi_w(tau, f_d) = integral s(t) r_ref*(t - tau) exp(j 2 pi f_d t) dt
 *   For rectangular weighting (a_0 = 1, a_1 = 0) and |tau| <= T:
 *     chi(tau, f_d) = exp(j pi f_d tau) * (1 - |tau|/T) * sinc((f_d + (B/T) tau) * (T - |tau|))
 *   where sinc(x) = sin(pi x) / (pi x) is the normalised sinc function.
 * - Sign convention for range-Doppler coupling: an approaching target has positive Doppler f_d > 0.
 *   Because the up-chirp frequency rises with time, a positive Doppler shift matches an earlier lag:
 *     tau_ridge / T = -(f_d * T) / (B * T) = -f_d / B.
 * - Reference buried-echo input SNR is -6.0 dB in the receiver passband B.
 */

export type Complex = { re: number; im: number }
export type WindowKind = 0 | 1

export type WindowSpec = {
  kind: WindowKind
  name: 'Rectangular' | 'Hamming'
  a0: number
  a1: number
  /** L2 norm sqrt(a0^2 + a1^2 / 2) of the window on [-T/2, T/2]. */
  norm: number
  /** Coherent SNR efficiency eta_w = a0^2 / (a0^2 + a1^2 / 2). */
  snrEfficiency: number
  /** Mismatched-filter SNR loss in dB (<= 0). */
  mismatchLossDb: number
}

export const REFERENCE_INPUT_SNR_DB = -6
/** Delay range shown on the 2D plate and swept by the timeline cursor, in units of T. */
export const PLATE_TAU_MAX = 0.25
/** Delay range of the 3D ambiguity surface, in units of T. */
export const SURFACE_TAU_MAX = 0.32
/** Doppler range of the 3D ambiguity surface and slider, in units of 1/T. */
export const DOPPLER_MAX = 4
/** Asymptotic first sidelobe of sinc(x) at x = 1.4302966531242027, in dB. */
export const ASYMPTOTIC_RECT_PSL_DB = 20 * Math.log10(Math.abs(Math.sin(Math.PI * 1.4302966531242027) / (Math.PI * 1.4302966531242027)))

const TWO_PI = 2 * Math.PI
const LN10 = Math.LN10
const DB_FLOOR = -60

export const RECT_WINDOW: WindowSpec = (() => {
  const a0 = 1
  const a1 = 0
  const norm = 1
  return { kind: 0, name: 'Rectangular', a0, a1, norm, snrEfficiency: 1, mismatchLossDb: 0 }
})()

export const HAMMING_WINDOW: WindowSpec = (() => {
  const a0 = 0.54
  const a1 = 0.46
  const energy = a0 * a0 + 0.5 * a1 * a1
  const norm = Math.sqrt(energy)
  const snrEfficiency = (a0 * a0) / energy
  const mismatchLossDb = 10 * Math.log10(snrEfficiency)
  return { kind: 1, name: 'Hamming', a0, a1, norm, snrEfficiency, mismatchLossDb }
})()

export const windowSpec = (window: number): WindowSpec => (window >= 0.5 ? HAMMING_WINDOW : RECT_WINDOW)

/** Normalised engineering sinc(x) = sin(pi x) / (pi x), with sinc(0) = 1. */
export function sinc(x: number): number {
  const ax = Math.abs(x)
  if (ax < 1e-7) {
    const px = Math.PI * x
    return 1 - (px * px) / 6 + (px * px * px * px) / 120
  }
  const px = Math.PI * x
  return Math.sin(px) / px
}

/** Amplitude ratio to decibels, clamped cleanly at DB_FLOOR so plots stay finite. */
export function ampToDb(magnitude: number, floorDb = DB_FLOOR): number {
  if (magnitude <= 0) return floorDb
  const db = (20 * Math.log(magnitude)) / LN10
  return Number.isFinite(db) ? Math.max(floorDb, db) : floorDb
}

/**
 * Exact closed-form complex cross-ambiguity function chi_w(tau/T, f_d*T) for a constant-modulus
 * LFM up-chirp compressed by a unit-energy raised-cosine windowed reference filter.
 */
export function ambiguityComplex(tau: number, doppler: number, bt: number, window: number = 0): Complex {
  const absTau = Math.abs(tau)
  if (absTau >= 1) return { re: 0, im: 0 }
  const spec = windowSpec(window)
  const overlap = 1 - absTau
  const base = doppler + bt * tau
  const s0 = sinc(base * overlap)

  let brRe = spec.a0 * s0
  let brIm = 0
  if (spec.a1 !== 0) {
    const sp = sinc((base + 1) * overlap)
    const sm = sinc((base - 1) * overlap)
    const halfA1 = 0.5 * spec.a1
    const c = Math.cos(Math.PI * tau)
    const s = Math.sin(Math.PI * tau)
    // e^{-j pi tau} sinc(u_+1) + e^{+j pi tau} sinc(u_-1)
    brRe += halfA1 * c * (sp + sm)
    brIm += halfA1 * s * (sm - sp)
  }

  const scale = overlap / spec.norm
  const phi = Math.PI * doppler * tau
  const cp = Math.cos(phi)
  const sp = Math.sin(phi)
  return {
    re: scale * (cp * brRe - sp * brIm),
    im: scale * (cp * brIm + sp * brRe),
  }
}

/** Exact magnitude |chi_w(tau/T, f_d*T)|. */
export function ambiguityMagnitude(tau: number, doppler: number, bt: number, window: number = 0): number {
  const c = ambiguityComplex(tau, doppler, bt, window)
  return Math.hypot(c.re, c.im)
}

/** Unmodulated constant-frequency rectangular pulse (B = 0) ambiguity magnitude. */
export function cwAmbiguityMagnitude(tau: number, doppler: number): number {
  const absTau = Math.abs(tau)
  if (absTau >= 1) return 0
  const overlap = 1 - absTau
  return overlap * Math.abs(sinc(doppler * overlap))
}

/** Stationary-phase range-Doppler ridge delay tau_ridge / T = -(f_d * T) / BT. */
export const ridgeDelay = (doppler: number, bt: number): number => -doppler / bt

/** Theoretical SNR processing gain in dB: 10 log10(BT) plus window mismatch loss. */
export function processingGainDb(bt: number, window: number = 0): number {
  const spec = windowSpec(window)
  return 10 * Math.log10(bt) + spec.mismatchLossDb
}

/** Rayleigh compressed pulse width delta_tau / T = 1 / BT (null-to-null half-width of rect chirp). */
export const rayleighWidth = (bt: number): number => 1 / bt

/**
 * Sample the unit-energy baseband LFM chirp s[m] on [-T/2, T/2] at M midpoint abscissae.
 * Returns normalized times t/T and complex amplitudes with sum |s[m]|^2 = 1.
 */
export function sampleChirp(bt: number, samples: number): { times: number[]; values: Complex[] } {
  const invSqrtM = 1 / Math.sqrt(samples)
  const times: number[] = []
  const values: Complex[] = []
  for (let m = 0; m < samples; m++) {
    const t = -0.5 + (m + 0.5) / samples
    const phase = Math.PI * bt * t * t
    times.push(t)
    values.push({ re: invSqrtM * Math.cos(phase), im: invSqrtM * Math.sin(phase) })
  }
  return { times, values }
}

/**
 * Sample the unit-energy windowed receiver reference g[m] = c_w w(t_m) s[m] with sum |g[m]|^2 = 1.
 */
export function sampleReference(bt: number, window: number, samples: number): { times: number[]; values: Complex[] } {
  const spec = windowSpec(window)
  const { times, values } = sampleChirp(bt, samples)
  let energy = 0
  const weighted: Complex[] = new Array(samples)
  for (let m = 0; m < samples; m++) {
    const w = spec.a0 + spec.a1 * Math.cos(TWO_PI * times[m])
    const re = w * values[m].re
    const im = w * values[m].im
    weighted[m] = { re, im }
    energy += re * re + im * im
  }
  const invNorm = 1 / Math.sqrt(energy)
  for (let m = 0; m < samples; m++) {
    weighted[m].re *= invNorm
    weighted[m].im *= invNorm
  }
  return { times, values: weighted }
}

/**
 * Direct discrete cross-correlation verifying the analytical Woodward ambiguity function:
 *   chi_disc(k/M, nu) = sum_m s[m] * g*[m - k] * exp(j 2 pi nu t_m)
 * where lagSteps = k is an integer sample lag corresponding to tau / T = k / M.
 */
export function discreteAmbiguity(
  lagSteps: number,
  doppler: number,
  bt: number,
  window: number = 0,
  samples: number = 256,
): Complex {
  const k = Math.round(lagSteps)
  if (Math.abs(k) >= samples) return { re: 0, im: 0 }
  const tx = sampleChirp(bt, samples)
  const ref = sampleReference(bt, window, samples)
  const start = Math.max(0, k)
  const end = Math.min(samples, samples + k)
  let re = 0
  let im = 0
  for (let m = start; m < end; m++) {
    const s = tx.values[m]
    const g = ref.values[m - k]
    // s * conj(g)
    const pRe = s.re * g.re + s.im * g.im
    const pIm = s.im * g.re - s.re * g.im
    const phi = TWO_PI * doppler * tx.times[m]
    const c = Math.cos(phi)
    const sn = Math.sin(phi)
    re += pRe * c - pIm * sn
    im += pRe * sn + pIm * c
  }
  return { re, im }
}

/** Golden-section maximisation of a unimodal function f on [a, b]. */
function goldenMax(fn: (x: number) => number, a: number, b: number, iterations = 36): { x: number; value: number } {
  const phi = (Math.sqrt(5) - 1) / 2
  let lo = a
  let hi = b
  let c = hi - phi * (hi - lo)
  let d = lo + phi * (hi - lo)
  let fc = fn(c)
  let fd = fn(d)
  for (let i = 0; i < iterations; i++) {
    if (fc < fd) {
      lo = c
      c = d
      fc = fd
      d = lo + phi * (hi - lo)
      fd = fn(d)
    } else {
      hi = d
      d = c
      fd = fc
      c = hi - phi * (hi - lo)
      fc = fn(c)
    }
  }
  const x = 0.5 * (lo + hi)
  return { x, value: fn(x) }
}

/** Find the exact peak (delay and magnitude) along a fixed-Doppler slice |chi_w(tau, f_d)|. */
export function slicePeak(bt: number, doppler: number, window: number = 0): { tau: number; magnitude: number } {
  const f = (tau: number) => ambiguityMagnitude(tau, doppler, bt, window)
  const ideal = ridgeDelay(doppler, bt)
  // Coarse scan near ideal ridge plus wide fallback when |ideal| approaches or exceeds 1.
  const halfSpan = Math.min(0.45, Math.max(2.5 / bt, 0.12))
  const lo = Math.max(-0.999, ideal - halfSpan)
  const hi = Math.min(0.999, ideal + halfSpan)
  let bestTau = Math.max(-0.999, Math.min(0.999, ideal))
  let bestVal = f(bestTau)
  const steps = 48
  if (hi > lo) {
    for (let i = 0; i <= steps; i++) {
      const t = lo + ((hi - lo) * i) / steps
      const v = f(t)
      if (v > bestVal) {
        bestVal = v
        bestTau = t
      }
    }
  }
  const step = Math.max((hi - lo) / steps, 0.25 / bt)
  const refined = goldenMax(f, Math.max(-0.999, bestTau - step), Math.min(0.999, bestTau + step))
  return { tau: refined.x, magnitude: refined.value }
}

/**
 * Exact -3 dB (half-power, |chi| = peak / sqrt(2)) full mainlobe width in units of T at f_d = 0,
 * found by bisection on the symmetric zero-Doppler slice.
 */
export function mainlobeWidth3dB(bt: number, window: number = 0): number {
  const peak = ambiguityMagnitude(0, 0, bt, window)
  const target = peak * Math.SQRT1_2
  const maxTau = Math.min(0.999, (window >= 0.5 ? 2.5 : 1.5) / bt + 0.05)
  let lo = 0
  let hi = 0
  const steps = 80
  for (let i = 1; i <= steps; i++) {
    const t = (maxTau * i) / steps
    if (ambiguityMagnitude(t, 0, bt, window) <= target) {
      hi = t
      lo = (maxTau * (i - 1)) / steps
      break
    }
  }
  if (hi === 0) return 2 * maxTau
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi)
    if (ambiguityMagnitude(mid, 0, bt, window) > target) lo = mid
    else hi = mid
  }
  return lo + hi
}

/**
 * Exact peak sidelobe level (PSL, in dB relative to the zero-Doppler mainlobe peak) and delay
 * of the highest sidelobe on tau > 0 for the zero-Doppler slice.
 */
export function peakSidelobe(bt: number, window: number = 0): { tau: number; levelDb: number; ratio: number } {
  const peak = ambiguityMagnitude(0, 0, bt, window)
  const f = (tau: number) => ambiguityMagnitude(tau, 0, bt, window)
  // Step outward in resolution-cell fractions until past the first local minimum (mainlobe edge).
  const dt = Math.min(0.002, 0.04 / bt)
  let prev = peak
  let curr = f(dt)
  let t = dt
  let firstMinTau = 0
  while (t < 0.98) {
    const nextT = Math.min(0.995, t + dt)
    const next = f(nextT)
    if (curr <= prev && curr <= next) {
      firstMinTau = t
      break
    }
    prev = curr
    curr = next
    t = nextT
  }
  if (firstMinTau === 0) return { tau: 0.99, levelDb: DB_FLOOR, ratio: 0 }

  // Scan all sidelobes beyond firstMinTau and refine the largest local maximum.
  let bestTau = firstMinTau
  let bestVal = 0
  const scanEnd = Math.min(0.98, Math.max(firstMinTau + 12 / bt, 0.5))
  const scanSteps = Math.max(240, Math.ceil(((scanEnd - firstMinTau) * bt) * 16))
  const h = (scanEnd - firstMinTau) / scanSteps
  for (let i = 1; i < scanSteps; i++) {
    const tau = firstMinTau + i * h
    const v = f(tau)
    if (v > bestVal) {
      bestVal = v
      bestTau = tau
    }
  }
  const refined = goldenMax(f, Math.max(firstMinTau, bestTau - h), Math.min(0.995, bestTau + h))
  const ratio = refined.value / peak
  return { tau: refined.x, levelDb: ampToDb(ratio), ratio }
}

/** Deterministic Lehmer LCG returning uniform values in (0, 1). */
function lehmer(seed: number): () => number {
  let state = seed % 2147483647
  if (state <= 0) state += 2147483646
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** Box-Muller standard complex Gaussian sample (E[|z|^2] = 1). */
function complexGaussian(next: () => number): Complex {
  const u1 = Math.max(1e-12, next())
  const u2 = next()
  const r = Math.sqrt(-Math.log(u1))
  const theta = TWO_PI * u2
  return { re: r * Math.cos(theta), im: r * Math.sin(theta) }
}

export type NoisyEchoTrace = {
  /** Normalised times t/T across [-0.75, +0.75]. */
  times: number[]
  /** Real part of unit-amplitude transmitted chirp (0 outside [-0.5, 0.5]). */
  chirpRe: number[]
  /** Real part of received echo = chirp + band-limited complex Gaussian noise at snrInDb. */
  noisyRe: number[]
  /** Measured in-band noise RMS of the real component. */
  noiseRms: number
}

/**
 * Synthesise a deterministic unit-amplitude chirp embedded in band-limited complex Gaussian noise
 * calibrated to `snrInDb` inside the receiver's passband [-B/2, B/2].
 *
 * Because the noise occupies bandwidth B over an observation window of length T_obs = 1.5 T,
 * it has K = round(1.5 * BT) independent complex Fourier modes in [-B/2, +B/2]. Scaling the
 * complex noise power to 1 / 10^(snrInDb/10) ensures E[|n_B(t)|^2] = 1 / SNR_in (so for
 * SNR_in = -6 dB, the complex noise RMS is 2.00x the pulse envelope, hiding the chirp by eye).
 */
export function synthesizeNoisyEcho(
  bt: number,
  snrInDb = REFERENCE_INPUT_SNR_DB,
  samples = 181,
  seed = 1337,
): NoisyEchoTrace {
  const tHalf = 0.75
  const tSpan = 2 * tHalf
  const snrLinear = 10 ** (snrInDb / 10)
  // Real-part signal power on [-0.5, 0.5] is 1/2 (unit envelope |s|=1); complex power is 1.
  // Complex noise variance sigma_c^2 = 1 / snrLinear => real-part variance sigma_re^2 = 0.5 / snrLinear.
  const targetComplexVar = 1 / snrLinear
  const halfBins = Math.max(3, Math.round(0.5 * bt * tSpan))
  const numModes = 2 * halfBins + 1
  const next = lehmer(seed)
  const modeAmp = Math.sqrt(targetComplexVar / numModes)
  const coeffs: { k: number; re: number; im: number }[] = []
  for (let k = -halfBins; k <= halfBins; k++) {
    const z = complexGaussian(next)
    coeffs.push({ k, re: modeAmp * z.re, im: modeAmp * z.im })
  }

  const times: number[] = []
  const chirpRe: number[] = []
  const noisyRe: number[] = []
  let noiseSqSum = 0
  for (let i = 0; i < samples; i++) {
    const t = -tHalf + (tSpan * i) / (samples - 1)
    times.push(t)
    const inPulse = Math.abs(t) <= 0.5 + 1e-12
    const sRe = inPulse ? Math.cos(Math.PI * bt * t * t) : 0
    let nRe = 0
    for (let j = 0; j < coeffs.length; j++) {
      const { k, re, im } = coeffs[j]
      const angle = (TWO_PI * k * t) / tSpan
      nRe += re * Math.cos(angle) - im * Math.sin(angle)
    }
    chirpRe.push(sRe)
    noisyRe.push(sRe + nRe)
    noiseSqSum += nRe * nRe
  }
  return { times, chirpRe, noisyRe, noiseRms: Math.sqrt(noiseSqSum / samples) }
}

/**
 * Direct discrete matched-filter compression of a buried noisy pulse for Monte Carlo SNR verification.
 * Uses unit-amplitude pulse samples on [-T/2, T/2] plus full-band white complex Gaussian noise
 * calibrated so its in-band noise power in bandwidth B equals 1 / SNR_in.
 */
export function noisyMatchedFilterTrial(
  bt: number,
  snrInDb: number,
  window: number = 0,
  samples: number = 256,
  seed: number = 42,
): { peakPower: number; noisePower: number; measuredOutSnrDb: number } {
  const snrLinear = 10 ** (snrInDb / 10)
  // For unit-energy chirp s[m] (|s[m]| = 1/sqrt(M)), pulse energy E = 1 and average power P_s = 1/M.
  // White noise PSD is N_0 = 1 / (BT * snrLinear), so per-sample variance across f_s = M/T is
  // sigma_n^2 = N_0 * M / T = M / (BT * snrLinear), Wait: scaled by pulse amplitude 1/sqrt(M) gives
  // sigma_n^2 = 1 / (BT * snrLinear) per sample! Check: output noise variance = sum |g[m]|^2 * sigma_n^2 = sigma_n^2.
  const sigma = Math.sqrt(1 / (bt * snrLinear))
  const tx = sampleChirp(bt, samples)
  const ref = sampleReference(bt, window, samples)
  const next = lehmer(seed)

  // Signal-only output at zero lag and noise-only outputs at independent lags.
  let sigRe = 0
  let sigIm = 0
  let noiseRe = 0
  let noiseIm = 0
  for (let m = 0; m < samples; m++) {
    const s = tx.values[m]
    const g = ref.values[m]
    sigRe += s.re * g.re + s.im * g.im
    sigIm += s.im * g.re - s.re * g.im
    const n = complexGaussian(next)
    const nr = sigma * n.re
    const ni = sigma * n.im
    noiseRe += nr * g.re + ni * g.im
    noiseIm += ni * g.re - nr * g.im
  }
  const peakPower = sigRe * sigRe + sigIm * sigIm
  const noisePower = noiseRe * noiseRe + noiseIm * noiseIm
  return { peakPower, noisePower, measuredOutSnrDb: 10 * Math.log10(peakPower / Math.max(1e-18, noisePower)) }
}

/**
 * 2D numerical quadrature of the Woodward ambiguity volume integral:
 *   V = double_integral |chi_w(tau, f_d)|^2 d(tau/T) d(f_d*T)
 * By Moyal's identity, V = ||s||^2 * ||r_ref||^2 = 1 for every BT and window.
 */
export function ambiguityVolumeQuadrature(
  bt: number,
  window: number = 0,
  nTau = 80,
  nDoppler = 160,
  dopplerHalfSpan?: number,
): number {
  const fSpan = dopplerHalfSpan ?? Math.max(12, bt + 10)
  const dTau = 2 / nTau
  const dF = (2 * fSpan) / nDoppler
  let sum = 0
  for (let i = 0; i < nTau; i++) {
    const tau = -1 + (i + 0.5) * dTau
    for (let j = 0; j < nDoppler; j++) {
      const f = -fSpan + (j + 0.5) * dF
      const m = ambiguityMagnitude(tau, f, bt, window)
      sum += m * m
    }
  }
  return sum * dTau * dF
}

/** Map timeline fraction in [0, 1] to active correlator lag tau_scan / T in [-0.25, +0.25]. */
export function scanDelayFromFraction(fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  return (2 * f - 1) * PLATE_TAU_MAX
}

export type ChirpControls = { bt: number; doppler: number; window: number }

export type ChirpFrameState = {
  bt: number
  doppler: number
  window: WindowSpec
  /** Timeline correlator lag tau_scan / T in [-0.25, +0.25]. */
  scanTau: number
  /** Active slice magnitude |chi_w(scanTau, doppler)| and dB value. */
  scanMagnitude: number
  scanDb: number
  /** Exact zero-Doppler peak |chi_w(0, 0)| (1 for Rect, 0.8566 for Hamming). */
  zeroDopplerPeak: number
  /** Analytical ridge centre delay -(f_d T) / BT. */
  ridgeTau: number
  /** Numerically refined peak delay and magnitude on the active Doppler slice. */
  peakTau: number
  peakMagnitude: number
  /** Doppler overlap loss relative to zero-Doppler peak, in dB (<= 0). */
  dopplerLossDb: number
  /** Rayleigh pulse width 1 / BT (in units of T). */
  rayleighWidthT: number
  /** Exact -3 dB full mainlobe width (in units of T). */
  width3dBT: number
  /** Effective SNR processing gain 10 log10(BT) + window mismatch loss (dB). */
  gainDb: number
  /** Output SNR for a -6 dB buried echo on the active Doppler slice (dB). */
  outputSnrDb: number
  /** Highest sidelobe level on the zero-Doppler slice (dB relative to mainlobe peak). */
  pslDb: number
  pslTau: number
  /** Sampled zero-Doppler and active-Doppler dB slices across [-PLATE_TAU_MAX, +PLATE_TAU_MAX]. */
  sliceTaus: number[]
  zeroDopplerSliceDb: number[]
  activeDopplerSliceDb: number[]
  /** Deterministic noisy echo trace for the upper panel of the plate. */
  noisyEcho: NoisyEchoTrace
}

const SLICE_SAMPLES = 201
let cachedFrame: { key: string; state: ChirpFrameState } | undefined
let cachedBase: {
  key: string
  zeroDopplerPeak: number
  width3dBT: number
  pslDb: number
  pslTau: number
  sliceTaus: number[]
  zeroDopplerSliceDb: number[]
  noisyEcho: NoisyEchoTrace
} | undefined

/**
 * Compute and cache the complete physical state for the 3D scene, readouts, and SVG plate.
 * Static (bt, window) quantities (mainlobe width, PSL, zero-Doppler slice, noisy waveform)
 * are cached separately so scrubbing Doppler or timeline stays sub-millisecond.
 */
export function chirpState({ bt, doppler, window }: ChirpControls, fraction: number): ChirpFrameState {
  const scanTau = scanDelayFromFraction(fraction)
  const winKind: WindowKind = window >= 0.5 ? 1 : 0
  const frameKey = `${bt}|${doppler}|${winKind}|${scanTau.toFixed(6)}`
  if (cachedFrame?.key === frameKey) return cachedFrame.state

  const spec = windowSpec(winKind)
  const baseKey = `${bt}|${winKind}`
  if (cachedBase?.key !== baseKey) {
    const zeroDopplerPeak = ambiguityMagnitude(0, 0, bt, winKind)
    const width3dBT = mainlobeWidth3dB(bt, winKind)
    const psl = peakSidelobe(bt, winKind)
    const sliceTaus: number[] = []
    const zeroDopplerSliceDb: number[] = []
    for (let i = 0; i < SLICE_SAMPLES; i++) {
      const tau = -PLATE_TAU_MAX + (2 * PLATE_TAU_MAX * i) / (SLICE_SAMPLES - 1)
      sliceTaus.push(tau)
      zeroDopplerSliceDb.push(ampToDb(ambiguityMagnitude(tau, 0, bt, winKind)))
    }
    const noisyEcho = synthesizeNoisyEcho(bt, REFERENCE_INPUT_SNR_DB)
    cachedBase = {
      key: baseKey,
      zeroDopplerPeak,
      width3dBT,
      pslDb: psl.levelDb,
      pslTau: psl.tau,
      sliceTaus,
      zeroDopplerSliceDb,
      noisyEcho,
    }
  }

  const base = cachedBase
  const ridgeTau = ridgeDelay(doppler, bt)
  const peak = slicePeak(bt, doppler, winKind)
  const dopplerLossDb = ampToDb(peak.magnitude / base.zeroDopplerPeak)
  const gainDb = processingGainDb(bt, winKind)
  const outputSnrDb = REFERENCE_INPUT_SNR_DB + gainDb + dopplerLossDb
  const scanMagnitude = ambiguityMagnitude(scanTau, doppler, bt, winKind)
  const scanDb = ampToDb(scanMagnitude)

  const activeDopplerSliceDb: number[] = new Array(SLICE_SAMPLES)
  for (let i = 0; i < SLICE_SAMPLES; i++) {
    activeDopplerSliceDb[i] = ampToDb(ambiguityMagnitude(base.sliceTaus[i], doppler, bt, winKind))
  }

  const state: ChirpFrameState = {
    bt,
    doppler,
    window: spec,
    scanTau,
    scanMagnitude,
    scanDb,
    zeroDopplerPeak: base.zeroDopplerPeak,
    ridgeTau,
    peakTau: peak.tau,
    peakMagnitude: peak.magnitude,
    dopplerLossDb,
    rayleighWidthT: rayleighWidth(bt),
    width3dBT: base.width3dBT,
    gainDb,
    outputSnrDb,
    pslDb: base.pslDb,
    pslTau: base.pslTau,
    sliceTaus: base.sliceTaus,
    zeroDopplerSliceDb: base.zeroDopplerSliceDb,
    activeDopplerSliceDb,
    noisyEcho: base.noisyEcho,
  }
  cachedFrame = { key: frameKey, state }
  return state
}
