/**
 * Exact discrete-time Orthogonal Frequency-Division Multiplexing (OFDM) over a multi-tap
 * baseband multipath channel with cyclic prefix insertion and single-tap frequency equalisation.
 *
 * Conventions and units.
 * - Subcarrier count N = 16 (dimensionless DFT length). Subcarrier indices k ∈ {0, ..., 15}
 *   correspond to normalised frequencies f_k = k in units of subcarrier spacing Δf = 1 / T_sym.
 * - QPSK constellation alphabet: X[k] ∈ {(±1 ± j) / √2}, so every subcarrier has unit energy
 *   |X[k]|² = 1. Five deterministic balanced symbols are generated: one warm-up predecessor
 *   (m = −1) followed by four measured payload symbols (m = 0, 1, 2, 3), giving 64 QPSK points.
 * - Unitary DFT / IDFT (Parseval energy-preserving):
 *     x[n] = (1/√N) Σ_{k=0}^{N−1} X[k] exp(+j 2π k n / N),   n = 0, ..., N−1
 *     Y[k] = (1/√N) Σ_{n=0}^{N−1} y[n] exp(−j 2π k n / N),   k = 0, ..., N−1
 * - Cyclic prefix of length L_cp ∈ {0, ..., 6} samples prepends the last L_cp samples of x[n]
 *   to the front: x̃[n] = x[n mod N] for n = −L_cp, ..., N−1. Block length is N + L_cp, giving
 *   spectral payload efficiency η = N / (N + L_cp).
 * - Multipath channel impulse response h[0..L_ch−1] (L_ch ∈ {2, ..., 6} taps, excess delay
 *   spread L_ch − 1 samples, echo strength α ∈ [0, 1]):
 *     h[0] = 1,
 *     h[ℓ] = α · 0.75 · 0.85^(ℓ−1) · exp(−j 1.25 ℓ),   ℓ = 1, ..., L_ch − 1.
 *   Across the full parameter box L_ch ∈ [2, 6], α ∈ [0, 1], min_k |H[k]| ≥ 0.258, so
 *   single-tap zero-forcing equalisation X̂[k] = Y[k] / H[k] is always well conditioned.
 * - Exact algebraic identity inside the N-point FFT window:
 *     y^(m)[n] − (h ⊛_N x^(m))[n] = Σ_{ℓ = n + L_cp + 1}^{L_ch − 1} h[ℓ] (x^(m−1)[N + n − ℓ + L_cp] − x^(m)[N + n − ℓ])
 *   splitting equalised error into exact inter-symbol interference (ISI) and inter-carrier
 *   interference (ICI). When L_cp ≥ L_ch − 1, the sum is empty and both vanish identically.
 * - Timeline fraction ∈ [0, 1] maps piecewise linearly to the time-domain sample cursor t:
 *     [0, 0.25] → [−L_cp, 0] (inside the cyclic prefix),
 *     [0.25, 1] → [0, 15]    (across the 16-sample FFT window, with 0.6 → n = 7).
 */

export type Complex = readonly [number, number]

export const NUM_SUBCARRIERS = 16
export const NUM_MEASURED_SYMBOLS = 4
export const MAX_CP = 6
export const MIN_TAPS = 2
export const MAX_TAPS = 6
export const ENTRY_FRACTION = 0.25

const TAU = 2 * Math.PI
const INV_SQRT2 = Math.SQRT1_2
const INV_SQRT_N = 1 / Math.sqrt(NUM_SUBCARRIERS)

export const QPSK_CORNERS: readonly Complex[] = [
  [INV_SQRT2, INV_SQRT2],
  [-INV_SQRT2, INV_SQRT2],
  [-INV_SQRT2, -INV_SQRT2],
  [INV_SQRT2, -INV_SQRT2],
]

/**
 * Deterministic balanced QPSK quadrant indices (0..3): row 0 is the warm-up predecessor
 * symbol (m = −1) that supplies realistic ISI into symbol 0; rows 1..4 are the four measured
 * payload symbols (64 QPSK subcarriers total, 16 per quadrant).
 */
export const SYMBOL_QUADRANTS: readonly (readonly number[])[] = [
  [0, 2, 1, 3, 1, 0, 3, 2, 3, 1, 2, 0, 2, 3, 0, 1],
  [0, 1, 3, 2, 2, 0, 1, 3, 1, 3, 0, 2, 3, 2, 1, 0],
  [3, 0, 2, 1, 1, 2, 0, 3, 0, 3, 1, 2, 2, 1, 3, 0],
  [1, 3, 0, 2, 0, 1, 2, 3, 2, 0, 3, 1, 3, 2, 0, 1],
  [2, 1, 0, 3, 3, 2, 1, 0, 1, 0, 2, 3, 0, 3, 1, 2],
]

export const cadd = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]]
export const csub = (a: Complex, b: Complex): Complex => [a[0] - b[0], a[1] - b[1]]
export const cmul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
export const cdiv = (a: Complex, b: Complex): Complex => {
  const denom = b[0] * b[0] + b[1] * b[1]
  return [(a[0] * b[0] + a[1] * b[1]) / denom, (a[1] * b[0] - a[0] * b[1]) / denom]
}
export const cabs = (a: Complex): number => Math.hypot(a[0], a[1])
export const cabs2 = (a: Complex): number => a[0] * a[0] + a[1] * a[1]
export const cexp = (angle: number): Complex => [Math.cos(angle), Math.sin(angle)]

/** Unitary N-point IDFT: x[n] = (1/√N) Σ_k X[k] exp(+j 2π k n / N). */
export function idft(spectrum: readonly Complex[]): Complex[] {
  const nLen = spectrum.length
  const scale = 1 / Math.sqrt(nLen)
  const out: Complex[] = new Array<Complex>(nLen)
  for (let n = 0; n < nLen; n++) {
    let re = 0
    let im = 0
    for (let k = 0; k < nLen; k++) {
      const ang = (TAU * k * n) / nLen
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      re += spectrum[k][0] * c - spectrum[k][1] * s
      im += spectrum[k][0] * s + spectrum[k][1] * c
    }
    out[n] = [re * scale, im * scale]
  }
  return out
}

/** Unitary N-point DFT: X[k] = (1/√N) Σ_n x[n] exp(−j 2π k n / N). */
export function dft(samples: readonly Complex[]): Complex[] {
  const nLen = samples.length
  const scale = 1 / Math.sqrt(nLen)
  const out: Complex[] = new Array<Complex>(nLen)
  for (let k = 0; k < nLen; k++) {
    let re = 0
    let im = 0
    for (let n = 0; n < nLen; n++) {
      const ang = (-TAU * k * n) / nLen
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      re += samples[n][0] * c - samples[n][1] * s
      im += samples[n][0] * s + samples[n][1] * c
    }
    out[k] = [re * scale, im * scale]
  }
  return out
}

/** Causal discrete linear convolution (h * s)[t] = Σ_{ℓ=0}^{L_ch−1} h[ℓ] s[t − ℓ]. */
export function linearConvolve(stream: readonly Complex[], taps: readonly Complex[]): Complex[] {
  const out: Complex[] = new Array<Complex>(stream.length)
  for (let t = 0; t < stream.length; t++) {
    let re = 0
    let im = 0
    const maxL = Math.min(t + 1, taps.length)
    for (let l = 0; l < maxL; l++) {
      const h = taps[l]
      const s = stream[t - l]
      re += h[0] * s[0] - h[1] * s[1]
      im += h[0] * s[1] + h[1] * s[0]
    }
    out[t] = [re, im]
  }
  return out
}

/** Exact N-point circular convolution (h ⊛_N x)[n] = Σ_{ℓ=0}^{L_ch−1} h[ℓ] x[(n − ℓ) mod N]. */
export function circularConvolve(symbol: readonly Complex[], taps: readonly Complex[]): Complex[] {
  const nLen = symbol.length
  const out: Complex[] = new Array<Complex>(nLen)
  for (let n = 0; n < nLen; n++) {
    let re = 0
    let im = 0
    for (let l = 0; l < taps.length; l++) {
      const idx = ((n - l) % nLen + nLen) % nLen
      const h = taps[l]
      const x = symbol[idx]
      re += h[0] * x[0] - h[1] * x[1]
      im += h[0] * x[1] + h[1] * x[0]
    }
    out[n] = [re, im]
  }
  return out
}

/**
 * Multipath baseband channel impulse response h[0..L_ch−1].
 * Tap 0 is the unit line-of-sight path; taps 1..L_ch−1 decay geometrically with distinct phases.
 */
export function channelTaps(tapsCount: number, echo: number): Complex[] {
  const length = Math.max(MIN_TAPS, Math.min(MAX_TAPS, Math.round(tapsCount)))
  const alpha = Math.max(0, Math.min(1, echo))
  const h: Complex[] = [[1, 0]]
  for (let l = 1; l < length; l++) {
    const amp = alpha * 0.75 * Math.pow(0.85, l - 1)
    const phase = -1.25 * l
    h.push([amp * Math.cos(phase), amp * Math.sin(phase)])
  }
  return h
}

/** Unnormalised N-point channel frequency response H[k] = Σ_ℓ h[ℓ] exp(−j 2π k ℓ / N). */
export function channelFrequencyResponse(taps: readonly Complex[], nLen = NUM_SUBCARRIERS): Complex[] {
  const out: Complex[] = new Array<Complex>(nLen)
  for (let k = 0; k < nLen; k++) {
    let re = 0
    let im = 0
    for (let l = 0; l < taps.length; l++) {
      const ang = (-TAU * k * l) / nLen
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      re += taps[l][0] * c - taps[l][1] * s
      im += taps[l][0] * s + taps[l][1] * c
    }
    out[k] = [re, im]
  }
  return out
}

/**
 * Exact discrete-time subcarrier magnitude spectrum (periodic sinc / Dirichlet kernel):
 *   |W_k(f)| = |sin(π (f − k)) / (N sin(π (f − k) / N))|.
 * Equals 1 at f = k (mod N) and vanishes identically at every integer neighbour m ≠ k (mod N).
 */
export function subcarrierSpectrum(subcarrier: number, freq: number, nLen = NUM_SUBCARRIERS): number {
  const df = freq - subcarrier
  const denom = nLen * Math.sin((Math.PI * df) / nLen)
  if (Math.abs(denom) < 1e-12) return 1
  return Math.abs(Math.sin(Math.PI * df) / denom)
}

/** Precomputed QPSK frequency symbols and their unitary IDFT payload waveforms. */
const FREQ_SYMBOLS: readonly (readonly Complex[])[] = SYMBOL_QUADRANTS.map(row => row.map(q => QPSK_CORNERS[q]))
const TIME_SYMBOLS: readonly (readonly Complex[])[] = FREQ_SYMBOLS.map(sym => idft(sym))

/** Evaluate continuous baseband subcarrier wave k (1-indexed harmonic) for symbol m ∈ {−1, 0} at sample t. */
export function subcarrierWave(symbolRow: number, subcarrier: number, sampleT: number): Complex {
  const sym = FREQ_SYMBOLS[symbolRow][subcarrier]
  const ang = (TAU * subcarrier * sampleT) / NUM_SUBCARRIERS
  return cmul(sym, cexp(ang))
}

export type ConstellationPoint = {
  symbolIndex: number
  subcarrier: number
  ideal: Complex
  received: Complex
  error: Complex
  errorMag: number
  isi: Complex
  ici: Complex
  isDecisionError: boolean
}

export type OfdmControls = {
  cp: number
  taps: number
  echo: number
}

export type OfdmLinkMetrics = {
  cp: number
  taps: number
  delaySpread: number
  echo: number
  channel: readonly Complex[]
  frequencyResponse: readonly Complex[]
  minChannelGain: number
  maxChannelGain: number
  /** RMS EVM (%) over all 64 equalised QPSK subcarriers with cyclic prefix. */
  evmPct: number
  /** Pure ISI component of RMS EVM (%). */
  isiPct: number
  /** Pure ICI component of RMS EVM (%). */
  iciPct: number
  /** Maximum single-subcarrier error vector magnitude (dimensionless, ideal radius = 1). */
  maxError: number
  /** Number of wrong-quadrant QPSK decisions out of 64. */
  symbolErrors: number
  /** True when L_cp >= L_ch - 1 or echo === 0 so equalisation is algebraically exact. */
  isProtected: boolean
  /** Spectral payload efficiency N / (N + L_cp) in percent. */
  efficiencyPct: number
  /** Number of corrupted samples at the start of the N-point FFT window: max(0, L_ch − 1 − L_cp). */
  corruptedSamples: number
  /** RMS EVM (%) if L_cp zeros (silent guard) replace the copied tail. */
  zeroPadEvmPct: number
  /** Irreducible silent-guard ICI floor (%) at L_cp >= L_ch - 1. */
  zeroPadFloorPct: number
  /** All 64 equalised QPSK constellation points (4 measured symbols × 16 subcarriers). */
  constellation: readonly ConstellationPoint[]
  /** Symbol 0 instantaneous time-domain deviation |y^(0)[n] − (h ⊛ x^(0))[n]| for n = 0..15. */
  symbol0TimeError: readonly number[]
  /** RMS EVM (%) for every integer L_cp = 0..6 at the current channel settings. */
  evmCurve: readonly number[]
  /** Silent-guard (zero-pad) RMS EVM (%) for every integer L_cp = 0..6 at the current channel settings. */
  zeroPadCurve: readonly number[]
}

export type OfdmFrameState = OfdmLinkMetrics & {
  fraction: number
  /** Continuous sample cursor t ∈ [−L_cp, 15], with fraction = 0.25 at t = 0 and 0.6 at t = 7. */
  cursorT: number
  /** Nearest discrete sample index n ∈ [−L_cp, 15]. */
  cursorSample: number
  /** True while the cursor lies inside the cyclic prefix (n < 0). */
  inPrefix: boolean
  /** Instantaneous time-domain interference magnitude at cursorSample (0 when inside prefix or clean). */
  cursorLeakage: number
  /** Count of active channel taps [cursorSample − (L_ch − 1), cursorSample] reaching into the previous symbol. */
  leakingTapCount: number
}

/** Map timeline fraction ∈ [0, 1] to continuous sample coordinate t ∈ [−L_cp, N − 1]. */
export function timelineToSample(fraction: number, cp: number): number {
  const f = Math.max(0, Math.min(1, fraction))
  if (f <= ENTRY_FRACTION) {
    return cp === 0 ? 0 : -cp * (1 - f / ENTRY_FRACTION) + 0
  }
  return ((f - ENTRY_FRACTION) / (1 - ENTRY_FRACTION)) * (NUM_SUBCARRIERS - 1) + 0
}

function runBurst(cp: number, h: readonly Complex[], H: readonly Complex[], zeroPad: boolean) {
  const tapsCount = h.length
  const blockLen = NUM_SUBCARRIERS + cp
  const stream: Complex[] = []
  for (const x of TIME_SYMBOLS) {
    for (let i = 0; i < cp; i++) {
      stream.push(zeroPad ? [0, 0] : x[(NUM_SUBCARRIERS - cp + i) % NUM_SUBCARRIERS])
    }
    for (let n = 0; n < NUM_SUBCARRIERS; n++) {
      stream.push(x[n])
    }
  }
  const receivedStream = linearConvolve(stream, h)
  const constellation: ConstellationPoint[] = []
  let err2 = 0
  let isi2 = 0
  let ici2 = 0
  let maxError = 0
  let symbolErrors = 0
  let symbol0TimeError: number[] = new Array<number>(NUM_SUBCARRIERS).fill(0)

  for (let m = 1; m <= NUM_MEASURED_SYMBOLS; m++) {
    const windowStart = m * blockLen + cp
    const ym = receivedStream.slice(windowStart, windowStart + NUM_SUBCARRIERS)
    const Ym = dft(ym)
    const eIsiTime: Complex[] = Array.from({ length: NUM_SUBCARRIERS }, () => [0, 0])
    const eIciTime: Complex[] = Array.from({ length: NUM_SUBCARRIERS }, () => [0, 0])

    for (let n = 0; n < NUM_SUBCARRIERS; n++) {
      let isiRe = 0
      let isiIm = 0
      let iciRe = 0
      let iciIm = 0
      if (zeroPad) {
        // Under silent guard: taps ℓ > n + cp read prev symbol; taps n < ℓ <= n + cp read 0 (missing wrap-around).
        for (let l = n + 1; l < tapsCount; l++) {
          const hl = h[l]
          const xmWrap = TIME_SYMBOLS[m][NUM_SUBCARRIERS + n - l]
          iciRe -= hl[0] * xmWrap[0] - hl[1] * xmWrap[1]
          iciIm -= hl[0] * xmWrap[1] + hl[1] * xmWrap[0]
          if (l > n + cp) {
            const prevSample = TIME_SYMBOLS[m - 1][NUM_SUBCARRIERS + n - l + cp]
            isiRe += hl[0] * prevSample[0] - hl[1] * prevSample[1]
            isiIm += hl[0] * prevSample[1] + hl[1] * prevSample[0]
          }
        }
      } else {
        for (let l = n + cp + 1; l < tapsCount; l++) {
          const hl = h[l]
          const prevSample = TIME_SYMBOLS[m - 1][NUM_SUBCARRIERS + n - l + cp]
          const xmWrap = TIME_SYMBOLS[m][NUM_SUBCARRIERS + n - l]
          isiRe += hl[0] * prevSample[0] - hl[1] * prevSample[1]
          isiIm += hl[0] * prevSample[1] + hl[1] * prevSample[0]
          iciRe -= hl[0] * xmWrap[0] - hl[1] * xmWrap[1]
          iciIm -= hl[0] * xmWrap[1] + hl[1] * xmWrap[0]
        }
      }
      eIsiTime[n] = [isiRe, isiIm]
      eIciTime[n] = [iciRe, iciIm]
    }

    if (m === 1) {
      const idealCirc = circularConvolve(TIME_SYMBOLS[1], h)
      symbol0TimeError = ym.map((sample, n) => cabs(csub(sample, idealCirc[n])))
    }

    const Eisi = dft(eIsiTime)
    const Eici = dft(eIciTime)

    for (let k = 0; k < NUM_SUBCARRIERS; k++) {
      const ideal = FREQ_SYMBOLS[m][k]
      const received = cdiv(Ym[k], H[k])
      const error = csub(received, ideal)
      const errorMag = cabs(error)
      const isi = cdiv(Eisi[k], H[k])
      const ici = cdiv(Eici[k], H[k])
      const isDecisionError =
        Math.sign(received[0]) !== Math.sign(ideal[0]) ||
        Math.sign(received[1]) !== Math.sign(ideal[1])
      err2 += errorMag * errorMag
      isi2 += cabs2(isi)
      ici2 += cabs2(ici)
      if (errorMag > maxError) maxError = errorMag
      if (isDecisionError) symbolErrors += 1
      constellation.push({
        symbolIndex: m - 1,
        subcarrier: k,
        ideal,
        received,
        error,
        errorMag,
        isi,
        ici,
        isDecisionError,
      })
    }
  }

  const totalPoints = NUM_MEASURED_SYMBOLS * NUM_SUBCARRIERS
  return {
    evmPct: Math.sqrt(err2 / totalPoints) * 100,
    isiPct: Math.sqrt(isi2 / totalPoints) * 100,
    iciPct: Math.sqrt(ici2 / totalPoints) * 100,
    maxError,
    symbolErrors,
    constellation,
    symbol0TimeError,
  }
}

let cachedLink: { key: string; metrics: OfdmLinkMetrics } | undefined

/** Compute and cache the complete OFDM link metrics for (cp, taps, echo). */
export function simulateOfdmLink({ cp, taps, echo }: OfdmControls): OfdmLinkMetrics {
  const Lcp = Math.max(0, Math.min(MAX_CP, Math.round(cp)))
  const Lch = Math.max(MIN_TAPS, Math.min(MAX_TAPS, Math.round(taps)))
  const alpha = Math.max(0, Math.min(1, Math.round(echo * 1000) / 1000))
  const key = `${Lcp}|${Lch}|${alpha}`
  if (cachedLink?.key === key) return cachedLink.metrics

  const channel = channelTaps(Lch, alpha)
  const frequencyResponse = channelFrequencyResponse(channel, NUM_SUBCARRIERS)
  const gains = frequencyResponse.map(cabs)
  const minChannelGain = Math.min(...gains)
  const maxChannelGain = Math.max(...gains)

  const evmCurve: number[] = []
  const zeroPadCurve: number[] = []
  let activeRun: ReturnType<typeof runBurst> | undefined
  let activeZpRun: ReturnType<typeof runBurst> | undefined

  for (let len = 0; len <= MAX_CP; len++) {
    const cpRun = runBurst(len, channel, frequencyResponse, false)
    const zpRun = runBurst(len, channel, frequencyResponse, true)
    evmCurve.push(cpRun.evmPct)
    zeroPadCurve.push(zpRun.evmPct)
    if (len === Lcp) {
      activeRun = cpRun
      activeZpRun = zpRun
    }
  }

  const delaySpread = Lch - 1
  const run = activeRun!
  const zp = activeZpRun!
  const isProtected = alpha === 0 || Lcp >= delaySpread
  const corruptedSamples = alpha === 0 ? 0 : Math.max(0, delaySpread - Lcp)
  const metrics: OfdmLinkMetrics = {
    cp: Lcp,
    taps: Lch,
    delaySpread,
    echo: alpha,
    channel,
    frequencyResponse,
    minChannelGain,
    maxChannelGain,
    evmPct: run.evmPct,
    isiPct: run.isiPct,
    iciPct: run.iciPct,
    maxError: run.maxError,
    symbolErrors: run.symbolErrors,
    isProtected,
    efficiencyPct: (NUM_SUBCARRIERS / (NUM_SUBCARRIERS + Lcp)) * 100,
    corruptedSamples,
    zeroPadEvmPct: zp.evmPct,
    zeroPadFloorPct: zeroPadCurve[delaySpread],
    constellation: run.constellation,
    symbol0TimeError: run.symbol0TimeError,
    evmCurve,
    zeroPadCurve,
  }

  cachedLink = { key, metrics }
  return metrics
}

let cachedFrame: { key: string; state: OfdmFrameState } | undefined

/**
 * Full Lab frame state combining cached link metrics with the live timeline sample cursor.
 * Cached on its inputs so scene, readouts and SVG plate share one fast calculation.
 */
export function ofdmState(controls: OfdmControls, fraction = ENTRY_FRACTION): OfdmFrameState {
  const f = Math.max(0, Math.min(1, fraction))
  const Lcp = Math.max(0, Math.min(MAX_CP, Math.round(controls.cp)))
  const Lch = Math.max(MIN_TAPS, Math.min(MAX_TAPS, Math.round(controls.taps)))
  const alpha = Math.max(0, Math.min(1, Math.round(controls.echo * 1000) / 1000))
  const key = `${Lcp}|${Lch}|${alpha}|${f.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const link = simulateOfdmLink({ cp: Lcp, taps: Lch, echo: alpha })
  const cursorT = timelineToSample(f, Lcp)
  const cursorSample = Math.round(cursorT) + 0
  const inPrefix = cursorSample < 0
  const cursorLeakage = inPrefix ? 0 : link.symbol0TimeError[Math.max(0, Math.min(NUM_SUBCARRIERS - 1, cursorSample))]
  let leakingTapCount = 0
  if (alpha > 0 && !inPrefix) {
    for (let l = 1; l < Lch; l++) {
      if (cursorSample - l < -Lcp) leakingTapCount += 1
    }
  }

  const state: OfdmFrameState = {
    ...link,
    fraction: f,
    cursorT,
    cursorSample,
    inPrefix,
    cursorLeakage,
    leakingTapCount,
  }
  cachedFrame = { key, state }
  return state
}

/** Expose the exact unitary DFT matrix (16×16) and circulant channel matrix for algebraic tests. */
export function circulantChannelMatrix(taps: readonly Complex[], nLen = NUM_SUBCARRIERS): Complex[][] {
  return Array.from({ length: nLen }, (_, row) =>
    Array.from({ length: nLen }, (_, col) => {
      const lag = ((row - col) % nLen + nLen) % nLen
      return lag < taps.length ? taps[lag] : ([0, 0] as Complex)
    }),
  )
}

/** Reference IDFT energy helper for Parseval checks. */
export function signalEnergy(samples: readonly Complex[]): number {
  return samples.reduce((sum, v) => sum + cabs2(v), 0)
}

export const WORKED_SYMBOLS = {
  freq: FREQ_SYMBOLS,
  time: TIME_SYMBOLS,
  invSqrtN: INV_SQRT_N,
} as const
