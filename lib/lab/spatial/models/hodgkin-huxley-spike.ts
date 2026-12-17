/**
 * Exact 1952 Hodgkin-Huxley four-dimensional space-clamped squid giant axon conductance model.
 *
 * Units and conventions (modern voltage sign convention, T = 6.3 °C):
 * - Membrane potential V is in millivolts (mV); depolarisation is positive, resting V* ≈ −65 mV.
 * - Time t is in milliseconds (ms).
 * - Specific membrane capacitance C_m = 1 µF/cm².
 * - Conductances g_Na, g_K, g_L are in mS/cm²; products g·(V − E) are in µA/cm².
 * - Injected stimulus current I_stim is in µA/cm² (positive current depolarises the membrane).
 * - Gating variables m (Na⁺ activation), h (Na⁺ inactivation) and n (K⁺ activation) are dimensionless
 *   probabilities in [0, 1].
 * - Standard 1952 parameters shifted by V = −65 − v_HH:
 *     ḡ_Na = 120 mS/cm², ḡ_K = 36 mS/cm², g_L = 0.3 mS/cm²,
 *     E_Na = +50 mV,     E_K = −77 mV,    E_L = −54.387 mV.
 * - Removable 0/0 singularities in α_m(V) at V = −40 mV and α_n(V) at V = −55 mV are evaluated via
 *   the sixth-order-accurate Taylor expansion of φ(x) = x / (1 − e^{−x}) = 1 + x/2 + x²/12 − x⁴/720.
 * - Phase space is (V, n, h), with fast sodium activation m tracked dynamically in 4D RK4 and
 *   projected onto m_∞(V) when computing the closed-form critical V-nullcline manifold h_null(V, n).
 */

export const C_M = 1.0 // µF/cm²
export const G_NA_MAX = 120.0 // mS/cm²
export const G_K_MAX = 36.0 // mS/cm²
export const G_L = 0.3 // mS/cm²
export const E_NA = 50.0 // mV
export const E_K = -77.0 // mV
export const E_L = -54.387 // mV

export const DT_MS = 0.02 // RK4 step size (ms)
export const TOTAL_MS = 25.0 // Integration horizon (ms)
export const VIEW_MS = 20.0 // Plate and timeline window (ms)
export const PULSE_START_MS = 1.0 // First pulse onset (ms)
export const PULSE_DURATION_MS = 1.0 // Brief current pulse width (ms)
export const SECOND_PULSE_DELAY_MS = 6.0 // Inter-pulse onset delay Δt₂ in paired mode (t₂ = 7.0 ms)
export const SPIKE_THRESHOLD_MV = 0.0 // Overshoot crossing defining a regenerative action potential

export type HHState = {
  V: number
  m: number
  h: number
  n: number
}

export type HHPoint = HHState & {
  t: number
  gNa: number
  gK: number
  iNa: number
  iK: number
  iL: number
  iExt: number
}

export type HHControls = {
  iStim: number
  gNaScale: number
  mode: number // 0 = single 1 ms pulse, 1 = paired refractory pulse (second at t = 7 ms)
}

export type HHSimulation = {
  controls: HHControls
  rest: HHState
  threshold1ms: number | null
  samples: HHPoint[]
  fired: boolean
  vPeak: number
  tPeak: number
  vTrough: number
  tTrough: number
  gNaPeak: number
  tGNaPeak: number
  gKPeak: number
  tGKPeak: number
  /** Outcomes for the second pulse window (t >= PULSE_START_MS + SECOND_PULSE_DELAY_MS). */
  secondPulseVPeak: number
  secondPulseTPeak: number
  secondPulseFired: boolean
  secondPulseOnsetH: number
  secondPulseOnsetN: number
}

/**
 * Evaluates φ(x) = x / (1 − e^{−x}) cleanly across the removable singularity at x = 0.
 * Truncation error for |x| < 1e−4 is bounded by |x|⁶ / 30240 < 4e−29.
 */
export function removablePhi(x: number): number {
  if (Math.abs(x) < 1e-4) {
    const x2 = x * x
    return 1 + 0.5 * x + x2 / 12 - (x2 * x2) / 720
  }
  return -x / Math.expm1(-x)
}

/** Forward and backward gating rate functions (ms⁻¹). */
export const alphaM = (V: number): number => removablePhi((V + 40) / 10)
export const betaM = (V: number): number => 4 * Math.exp(-(V + 65) / 18)
export const alphaH = (V: number): number => 0.07 * Math.exp(-(V + 65) / 20)
export const betaH = (V: number): number => 1 / (1 + Math.exp(-(V + 35) / 10))
export const alphaN = (V: number): number => 0.1 * removablePhi((V + 55) / 10)
export const betaN = (V: number): number => 0.125 * Math.exp(-(V + 65) / 80)

export const mInf = (V: number): number => {
  const a = alphaM(V)
  return a / (a + betaM(V))
}
export const hInf = (V: number): number => {
  const a = alphaH(V)
  return a / (a + betaH(V))
}
export const nInf = (V: number): number => {
  const a = alphaN(V)
  return a / (a + betaN(V))
}

export const tauM = (V: number): number => 1 / (alphaM(V) + betaM(V))
export const tauH = (V: number): number => 1 / (alphaH(V) + betaH(V))
export const tauN = (V: number): number => 1 / (alphaN(V) + betaN(V))

/** Instantaneous sodium and potassium conductances (mS/cm²). */
export const sodiumConductance = (m: number, h: number, gNaScale = 1): number =>
  gNaScale * G_NA_MAX * m * m * m * h

export const potassiumConductance = (n: number): number => {
  const n2 = n * n
  return G_K_MAX * n2 * n2
}

/** Steady-state total ionic current I_ion(V) at fixed V (µA/cm²); positive is outward. */
export function steadyIonicCurrent(V: number, gNaScale = 1): number {
  const gNa = sodiumConductance(mInf(V), hInf(V), gNaScale)
  const gK = potassiumConductance(nInf(V))
  return gNa * (V - E_NA) + gK * (V - E_K) + G_L * (V - E_L)
}

/**
 * Exact resting equilibrium (V*, m_∞(V*), h_∞(V*), n_∞(V*)) solving I_ion(V*) = 0
 * by bisection to machine precision (~1e−13 mV).
 */
const restCache = new Map<number, HHState>()
export function restingState(gNaScale = 1): HHState {
  const key = Math.round(gNaScale * 1e6)
  const hit = restCache.get(key)
  if (hit) return hit
  let lo = E_K
  let hi = -40
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (steadyIonicCurrent(mid, gNaScale) > 0) hi = mid
    else lo = mid
  }
  const V = 0.5 * (lo + hi)
  const state: HHState = { V, m: mInf(V), h: hInf(V), n: nInf(V) }
  if (restCache.size > 64) restCache.clear()
  restCache.set(key, state)
  return state
}

/** Right-hand side of the 4D Hodgkin-Huxley ODE system (mV/ms, ms⁻¹, ms⁻¹, ms⁻¹). */
export function derivatives(s: HHState, iExt: number, gNaScale = 1): HHState {
  const { V, m, h, n } = s
  const gNa = sodiumConductance(m, h, gNaScale)
  const gK = potassiumConductance(n)
  const dV = (iExt - gNa * (V - E_NA) - gK * (V - E_K) - G_L * (V - E_L)) / C_M
  const dm = alphaM(V) * (1 - m) - betaM(V) * m
  const dh = alphaH(V) * (1 - h) - betaH(V) * h
  const dn = alphaN(V) * (1 - n) - betaN(V) * n
  return { V: dV, m: dm, h: dh, n: dn }
}

/**
 * Closed-form fast-subsystem V-nullcline h_null(V, n) where dV/dt = 0 at m = m_∞(V), I_ext = 0.
 * Points with h > h_null(V, n) experience inward depolarising current (dV/dt > 0).
 * Returns NaN if V >= E_Na or gNaScale <= 0.
 */
export function vNullclineH(V: number, n: number, gNaScale = 1): number {
  if (gNaScale <= 0 || V >= E_NA - 1e-6) return Number.NaN
  const m = mInf(V)
  const denom = gNaScale * G_NA_MAX * m * m * m * (E_NA - V)
  if (denom <= 1e-18) return Number.POSITIVE_INFINITY
  const numer = potassiumConductance(n) * (V - E_K) + G_L * (V - E_L)
  return numer / denom
}

/**
 * Fold (minimum h) of the fast-subsystem V-nullcline at fixed potassium activation n.
 * Below this h_min(n) no excited upper branch exists for that n, forcing repolarisation.
 */
export function vNullclineFold(n: number, gNaScale = 1): { V: number; h: number } {
  // Golden-section search over [-55, 35] mV where h_null(V, n) is strictly unimodal.
  let a = -55
  let b = 35
  const invPhi = (Math.sqrt(5) - 1) / 2
  let c = b - invPhi * (b - a)
  let d = a + invPhi * (b - a)
  let fc = vNullclineH(c, n, gNaScale)
  let fd = vNullclineH(d, n, gNaScale)
  for (let i = 0; i < 48; i++) {
    if (fc < fd) {
      b = d
      d = c
      fd = fc
      c = b - invPhi * (b - a)
      fc = vNullclineH(c, n, gNaScale)
    } else {
      a = c
      c = d
      fc = fd
      d = a + invPhi * (b - a)
      fd = vNullclineH(d, n, gNaScale)
    }
  }
  const V = 0.5 * (a + b)
  return { V, h: vNullclineH(V, n, gNaScale) }
}

/** Stimulus current waveform I_ext(t) (µA/cm²) for single or paired 1 ms pulses. */
export function stimulusCurrent(t: number, iStim: number, mode: number): number {
  if (t >= PULSE_START_MS && t < PULSE_START_MS + PULSE_DURATION_MS) return iStim
  if (mode >= 0.5) {
    const t2 = PULSE_START_MS + SECOND_PULSE_DELAY_MS
    if (t >= t2 && t < t2 + PULSE_DURATION_MS) return iStim
  }
  return 0
}

/**
 * Integrate the 4D Hodgkin-Huxley system with classical RK4.
 * Evaluates piecewise-constant current at the step midpoint so step edges preserve 4th-order accuracy.
 */
export function integrateHH(
  currentAt: (t: number) => number,
  gNaScale = 1,
  totalMs = TOTAL_MS,
  dt = DT_MS,
  initial?: HHState,
): HHPoint[] {
  const steps = Math.round(totalMs / dt)
  let s: HHState = initial ? { ...initial } : { ...restingState(gNaScale) }
  const samples: HHPoint[] = new Array(steps + 1)

  const record = (index: number, t: number, state: HHState): void => {
    const gNa = sodiumConductance(state.m, state.h, gNaScale)
    const gK = potassiumConductance(state.n)
    const iExt = currentAt(t)
    samples[index] = {
      t,
      V: state.V,
      m: state.m,
      h: state.h,
      n: state.n,
      gNa,
      gK,
      iNa: gNa * (state.V - E_NA),
      iK: gK * (state.V - E_K),
      iL: G_L * (state.V - E_L),
      iExt,
    }
  }

  record(0, 0, s)
  const halfDt = 0.5 * dt
  for (let i = 0; i < steps; i++) {
    const t = i * dt
    const iStep = currentAt(t + halfDt)
    const k1 = derivatives(s, iStep, gNaScale)
    const k2 = derivatives(
      { V: s.V + halfDt * k1.V, m: s.m + halfDt * k1.m, h: s.h + halfDt * k1.h, n: s.n + halfDt * k1.n },
      iStep,
      gNaScale,
    )
    const k3 = derivatives(
      { V: s.V + halfDt * k2.V, m: s.m + halfDt * k2.m, h: s.h + halfDt * k2.h, n: s.n + halfDt * k2.n },
      iStep,
      gNaScale,
    )
    const k4 = derivatives(
      { V: s.V + dt * k3.V, m: s.m + dt * k3.m, h: s.h + dt * k3.h, n: s.n + dt * k3.n },
      iStep,
      gNaScale,
    )
    s = {
      V: s.V + (dt / 6) * (k1.V + 2 * k2.V + 2 * k3.V + k4.V),
      m: s.m + (dt / 6) * (k1.m + 2 * k2.m + 2 * k3.m + k4.m),
      h: s.h + (dt / 6) * (k1.h + 2 * k2.h + 2 * k3.h + k4.h),
      n: s.n + (dt / 6) * (k1.n + 2 * k2.n + 2 * k3.n + k4.n),
    }
    record(i + 1, (i + 1) * dt, s)
  }
  return samples
}

/** Fast peak-voltage helper for threshold bisection without allocating a full trajectory array. */
function peakVoltage(currentAt: (t: number) => number, gNaScale: number, totalMs: number, afterMs = 0, dt = DT_MS): number {
  const steps = Math.round(totalMs / dt)
  let s = { ...restingState(gNaScale) }
  let peak = -Infinity
  const halfDt = 0.5 * dt
  for (let i = 0; i < steps; i++) {
    const t = i * dt
    if (t >= afterMs && s.V > peak) peak = s.V
    const iStep = currentAt(t + halfDt)
    const k1 = derivatives(s, iStep, gNaScale)
    const k2 = derivatives(
      { V: s.V + halfDt * k1.V, m: s.m + halfDt * k1.m, h: s.h + halfDt * k1.h, n: s.n + halfDt * k1.n },
      iStep,
      gNaScale,
    )
    const k3 = derivatives(
      { V: s.V + halfDt * k2.V, m: s.m + halfDt * k2.m, h: s.h + halfDt * k2.h, n: s.n + halfDt * k2.n },
      iStep,
      gNaScale,
    )
    const k4 = derivatives(
      { V: s.V + dt * k3.V, m: s.m + dt * k3.m, h: s.h + dt * k3.h, n: s.n + dt * k3.n },
      iStep,
      gNaScale,
    )
    s = {
      V: s.V + (dt / 6) * (k1.V + 2 * k2.V + 2 * k3.V + k4.V),
      m: s.m + (dt / 6) * (k1.m + 2 * k2.m + 2 * k3.m + k4.m),
      h: s.h + (dt / 6) * (k1.h + 2 * k2.h + 2 * k3.h + k4.h),
      n: s.n + (dt / 6) * (k1.n + 2 * k2.n + 2 * k3.n + k4.n),
    }
  }
  if (totalMs >= afterMs && s.V > peak) peak = s.V
  return peak
}

/**
 * Exact 1 ms brief-pulse spike threshold (µA/cm²) by bisection, cached by gNaScale.
 * Returns null if no overshoot above 0 mV occurs even at 120 µA/cm².
 */
const thresholdCache = new Map<number, number | null>()
export function pulseThreshold(gNaScale = 1): number | null {
  const key = Math.round(gNaScale * 1e6)
  if (thresholdCache.has(key)) return thresholdCache.get(key) ?? null
  const pulse = (amp: number) => (t: number) => (t >= PULSE_START_MS && t < PULSE_START_MS + PULSE_DURATION_MS ? amp : 0)
  const hiCap = 120
  if (peakVoltage(pulse(hiCap), gNaScale, 15, PULSE_START_MS) <= SPIKE_THRESHOLD_MV) {
    thresholdCache.set(key, null)
    return null
  }
  let lo = 0
  let hi = hiCap
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi)
    if (peakVoltage(pulse(mid), gNaScale, 15, PULSE_START_MS) > SPIKE_THRESHOLD_MV) hi = mid
    else lo = mid
  }
  const threshold = 0.5 * (lo + hi)
  if (thresholdCache.size > 64) thresholdCache.clear()
  thresholdCache.set(key, threshold)
  return threshold
}

/**
 * Sustained current-step thresholds (µA/cm²):
 * - `single`: minimum step current that triggers at least one transient spike (~2.24 µA/cm²).
 * - `repetitive`: minimum step current that sustains periodic spiking past 50 ms (~6.21 µA/cm²).
 */
export function sustainedThresholds(gNaScale = 1): { single: number; repetitive: number } {
  const step = (amp: number) => (t: number) => (t >= PULSE_START_MS ? amp : 0)
  let lo = 0
  let hi = 25
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi)
    if (peakVoltage(step(mid), gNaScale, 35, PULSE_START_MS) > SPIKE_THRESHOLD_MV) hi = mid
    else lo = mid
  }
  const single = 0.5 * (lo + hi)

  lo = single
  hi = 30
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi)
    if (peakVoltage(step(mid), gNaScale, 120, 50) > SPIKE_THRESHOLD_MV) hi = mid
    else lo = mid
  }
  return { single, repetitive: 0.5 * (lo + hi) }
}

/** Check whether an upward crossing past SPIKE_THRESHOLD_MV occurs after `afterMs`. */
function hasUpwardSpikeAfter(
  currentAt: (t: number) => number,
  gNaScale: number,
  totalMs: number,
  afterMs: number,
  dt = DT_MS,
): boolean {
  const steps = Math.round(totalMs / dt)
  let s = { ...restingState(gNaScale) }
  let prevV = s.V
  const halfDt = 0.5 * dt
  for (let i = 0; i < steps; i++) {
    const t = i * dt
    const iStep = currentAt(t + halfDt)
    const k1 = derivatives(s, iStep, gNaScale)
    const k2 = derivatives(
      { V: s.V + halfDt * k1.V, m: s.m + halfDt * k1.m, h: s.h + halfDt * k1.h, n: s.n + halfDt * k1.n },
      iStep,
      gNaScale,
    )
    const k3 = derivatives(
      { V: s.V + halfDt * k2.V, m: s.m + halfDt * k2.m, h: s.h + halfDt * k2.h, n: s.n + halfDt * k2.n },
      iStep,
      gNaScale,
    )
    const k4 = derivatives(
      { V: s.V + dt * k3.V, m: s.m + dt * k3.m, h: s.h + dt * k3.h, n: s.n + dt * k3.n },
      iStep,
      gNaScale,
    )
    s = {
      V: s.V + (dt / 6) * (k1.V + 2 * k2.V + 2 * k3.V + k4.V),
      m: s.m + (dt / 6) * (k1.m + 2 * k2.m + 2 * k3.m + k4.m),
      h: s.h + (dt / 6) * (k1.h + 2 * k2.h + 2 * k3.h + k4.h),
      n: s.n + (dt / 6) * (k1.n + 2 * k2.n + 2 * k3.n + k4.n),
    }
    const nextT = (i + 1) * dt
    if (nextT >= afterMs && prevV <= SPIKE_THRESHOLD_MV && s.V > SPIKE_THRESHOLD_MV) return true
    prevV = s.V
  }
  return false
}

/**
 * Minimum amplitude (µA/cm²) of a second 1 ms pulse delivered `delayMs` after a first 1 ms pulse
 * (`iFirst`) required to launch a second overshoot above 0 mV. Returns null when still in the
 * absolute refractory period (no second spike even up to `maxTest = 150 µA/cm²`).
 */
export function secondPulseThreshold(delayMs: number, iFirst = 10, gNaScale = 1, maxTest = 150): number | null {
  const t2 = PULSE_START_MS + delayMs
  const paired = (amp2: number) => (t: number) => {
    if (t >= PULSE_START_MS && t < PULSE_START_MS + PULSE_DURATION_MS) return iFirst
    if (t >= t2 && t < t2 + PULSE_DURATION_MS) return amp2
    return 0
  }
  const horizon = Math.max(TOTAL_MS, t2 + 12)
  if (!hasUpwardSpikeAfter(paired(maxTest), gNaScale, horizon, t2)) return null
  let lo = 0
  let hi = maxTest
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi)
    if (hasUpwardSpikeAfter(paired(mid), gNaScale, horizon, t2)) hi = mid
    else lo = mid
  }
  return 0.5 * (lo + hi)
}

/** Reference subthreshold ghost loop just below the 1 ms cliff for the active gNaScale, cached. */
const ghostCache = new Map<number, HHPoint[]>()
export function subthresholdGhost(gNaScale = 1): HHPoint[] {
  const key = Math.round(gNaScale * 1e6)
  const hit = ghostCache.get(key)
  if (hit) return hit
  const th = pulseThreshold(gNaScale)
  const amp = th === null ? 10 : Math.min(20, 0.96 * th)
  const samples = integrateHH(t => stimulusCurrent(t, amp, 0), gNaScale, VIEW_MS, DT_MS)
  if (ghostCache.size > 32) ghostCache.clear()
  ghostCache.set(key, samples)
  return samples
}

let cachedSim: { key: string; sim: HHSimulation } | undefined

/**
 * Full 25 ms RK4 integration and derived biophysical observables, cached on (iStim, gNaScale, mode)
 * so the 3D scene, readouts and linked SVG plate share a single computation per setting.
 */
export function simulateHH({ iStim, gNaScale, mode }: HHControls): HHSimulation {
  const modeFlag = mode >= 0.5 ? 1 : 0
  const key = `${iStim.toFixed(4)}|${gNaScale.toFixed(4)}|${modeFlag}`
  if (cachedSim?.key === key) return cachedSim.sim

  const rest = restingState(gNaScale)
  const threshold1ms = pulseThreshold(gNaScale)
  const samples = integrateHH(t => stimulusCurrent(t, iStim, modeFlag), gNaScale, TOTAL_MS, DT_MS, rest)

  const t2 = PULSE_START_MS + SECOND_PULSE_DELAY_MS
  const onsetIdx = Math.min(samples.length - 1, Math.round(t2 / DT_MS))
  const secondPulseOnsetH = samples[onsetIdx].h
  const secondPulseOnsetN = samples[onsetIdx].n
  let secondCrossIdx = -1
  if (modeFlag === 1) {
    for (let i = Math.max(1, onsetIdx); i < samples.length; i++) {
      if (samples[i - 1].V <= SPIKE_THRESHOLD_MV && samples[i].V > SPIKE_THRESHOLD_MV) {
        secondCrossIdx = i
        break
      }
    }
  }
  const secondPulseFired = secondCrossIdx >= 0

  let vPeak = -Infinity
  let tPeak = 0
  let gNaPeak = 0
  let tGNaPeak = 0
  let gKPeak = 0
  let tGKPeak = 0
  const firstEnd = secondPulseFired ? t2 : TOTAL_MS
  for (const p of samples) {
    if (p.t <= firstEnd) {
      if (p.V > vPeak) { vPeak = p.V; tPeak = p.t }
      if (p.gNa > gNaPeak) { gNaPeak = p.gNa; tGNaPeak = p.t }
      if (p.gK > gKPeak) { gKPeak = p.gK; tGKPeak = p.t }
    }
  }
  const fired = vPeak > SPIKE_THRESHOLD_MV

  let vTrough = rest.V
  let tTrough = tPeak
  for (const p of samples) {
    if (p.t > tPeak && p.t <= VIEW_MS && p.V < vTrough) {
      vTrough = p.V
      tTrough = p.t
    }
  }

  let secondPulseVPeak = -Infinity
  let secondPulseTPeak = t2 + PULSE_DURATION_MS
  if (secondPulseFired) {
    for (let i = secondCrossIdx; i < samples.length; i++) {
      if (samples[i].V > secondPulseVPeak) {
        secondPulseVPeak = samples[i].V
        secondPulseTPeak = samples[i].t
      }
    }
  } else {
    // Measure the local voltage peak driven by the second pulse (from end-of-pulse window [t2+0.5, t2+2.5]).
    const winStart = Math.min(samples.length - 1, Math.round((t2 + 0.5) / DT_MS))
    const winEnd = Math.min(samples.length - 1, Math.round((t2 + 2.5) / DT_MS))
    for (let i = winStart; i <= winEnd; i++) {
      if (samples[i].V > secondPulseVPeak) {
        secondPulseVPeak = samples[i].V
        secondPulseTPeak = samples[i].t
      }
    }
  }

  const sim: HHSimulation = {
    controls: { iStim, gNaScale, mode: modeFlag },
    rest,
    threshold1ms,
    samples,
    fired,
    vPeak,
    tPeak,
    vTrough,
    tTrough,
    gNaPeak,
    tGNaPeak,
    gKPeak,
    tGKPeak,
    secondPulseVPeak,
    secondPulseTPeak,
    secondPulseFired,
    secondPulseOnsetH,
    secondPulseOnsetN,
  }
  cachedSim = { key, sim }
  return sim
}

/** Linearly interpolated sample at arbitrary time t ∈ [0, TOTAL_MS]. */
export function sampleAtTime(sim: HHSimulation, timeMs: number): HHPoint {
  const clamped = Math.max(0, Math.min(TOTAL_MS, timeMs))
  const pos = clamped / DT_MS
  const i0 = Math.min(sim.samples.length - 2, Math.floor(pos))
  const alpha = pos - i0
  const a = sim.samples[i0]
  const b = sim.samples[i0 + 1]
  const lerp = (u: number, v: number) => u + alpha * (v - u)
  return {
    t: clamped,
    V: lerp(a.V, b.V),
    m: lerp(a.m, b.m),
    h: lerp(a.h, b.h),
    n: lerp(a.n, b.n),
    gNa: lerp(a.gNa, b.gNa),
    gK: lerp(a.gK, b.gK),
    iNa: lerp(a.iNa, b.iNa),
    iK: lerp(a.iK, b.iK),
    iL: lerp(a.iL, b.iL),
    iExt: a.iExt,
  }
}

/** Map timeline fraction ∈ [0, 1] to elapsed time in the 20 ms view window. */
export const timeOfFraction = (fraction: number): number =>
  VIEW_MS * Math.min(1, Math.max(0, fraction))
