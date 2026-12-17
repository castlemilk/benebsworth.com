/**
 * Kermack-McKendrick (1927) SIR epidemic model on the conservation simplex S + I + R = 1.
 *
 * Conventions.
 * - State fractions (S, I, R) lie in the 2-simplex Δ₂ = {(S, I, R) ∈ [0, 1]³ : S + I + R = 1}:
 *   S is the susceptible fraction, I the infectious fraction, R the recovered or pre-immune fraction.
 * - Time τ = γ t is dimensionless, measured in mean infectious periods (1 / γ), so γ = 1 and the
 *   transmission rate equals the basic reproduction number R₀ = β / γ > 0.
 * - The ODE system is dS/dτ = −R₀ S I, dI/dτ = (R₀ S − 1) I, dR/dτ = I, preserving S + I + R = 1
 *   and the exact Kermack-McKendrick first integral V(S, I) = I + S − (1 / R₀) ln(S).
 * - Initial conditions are set by pre-existing immune fraction v₀ ∈ [0, 0.85] and seed infection
 *   I₀ = 0.001, so R(0) = v₀, I(0) = I₀ and S(0) = 1 − v₀ − I₀.
 * - Herd immunity threshold is h = max(0, 1 − 1 / R₀), corresponding to susceptible threshold
 *   S* = 1 / R₀. Whenever R₀ S₀ > 1 (supercritical), I peaks at S = S* with exact height
 *   I_max = I₀ + S₀ − (1 + ln(R₀ S₀)) / R₀, then decays while infections continue to push R past h
 *   to final size R_∞ = 1 − S₀ exp(−R₀ (R_∞ − v₀)). Epidemic overshoot is R_∞ − h = S* − S_∞ > 0.
 * - Whenever R₀ S₀ ≤ 1 (subcritical), dI/dτ ≤ 0 for all τ ≥ 0, peak I is I₀, and overshoot is 0.
 */

export const SEED_INFECTED = 0.001

export type SirControls = { r0: number; v0: number }
export type SirSample = { t: number; s: number; i: number; r: number }
export type SimplexPoint = [number, number, number]

export type SirTrajectory = {
  r0: number
  v0: number
  s0: number
  i0: number
  /** Herd immunity threshold h = max(0, 1 − 1 / R₀). */
  herdImmunity: number
  /** Critical susceptible fraction S* = 1 / R₀ where dI/dτ = 0. */
  sStar: number
  /** Initial effective reproduction number R_eff(0) = R₀ S₀. */
  rEff0: number
  supercritical: boolean
  /** Exact Kermack-McKendrick first integral V₀ = I₀ + S₀ − (1 / R₀) ln(S₀). */
  invariant: number
  /** Exact analytical peak infection fraction I_max. */
  peakI: number
  peakS: number
  peakR: number
  /** Dimensionless time τ_peak = γ t_peak at which S(τ) = 1 / R₀ (0 when subcritical). */
  peakTime: number
  /** Exact final recovered/immune fraction R_∞ solved by Newton's method. */
  finalR: number
  /** Exact final susceptible fraction S_∞ = 1 − R_∞. */
  finalS: number
  /** Total fraction newly removed over the outbreak, R_∞ − v₀ (includes seed I₀). */
  attackRate: number
  /** Post-peak infections past herd immunity: S* − S_∞ = R_∞ − h when supercritical, else 0. */
  overshoot: number
  /** Final R from high-accuracy RK4 integration to I < 1e−10, for numerical verification. */
  rk4FinalR: number
  /** Display horizon in dimensionless time τ = γ t for the time-series panel and timeline end. */
  tWindow: number
  /** Uniform-step RK4 samples across [0, tWindow]. */
  dt: number
  samples: SirSample[]
  /** Dense [S, I, R] points along the pre-peak arc (empty when subcritical). */
  prePeakCurve: SimplexPoint[]
  /** Dense [S, I, R] points along the post-peak / decaying arc ending at (S_∞, 0, R_∞). */
  postPeakCurve: SimplexPoint[]
}

export type SirFrameState = {
  trajectory: SirTrajectory
  fraction: number
  /** Current dimensionless time τ = γ t. */
  time: number
  s: number
  i: number
  r: number
  /** Instantaneous derivatives (dS/dτ, dI/dτ, dR/dτ) at the current state. */
  ds: number
  di: number
  dr: number
  /** Live effective reproduction number R_eff(τ) = R₀ S(τ). */
  rEff: number
}

export type FinalSizeSweepPoint = {
  r0: number
  herdImmunity: number
  finalR: number
  supercritical: boolean
  overshoot: number
}

/** Exact ODE derivatives (dS/dτ, dI/dτ, dR/dτ) in dimensionless time τ = γ t. */
export function sirDerivatives(s: number, i: number, r0: number): SimplexPoint {
  const infection = r0 * s * i
  return [-infection, infection - i, i]
}

/** Exact Kermack-McKendrick first integral V(S, I) = I + S − (1 / R₀) ln(S). */
export function firstIntegral(s: number, i: number, r0: number): number {
  return i + s - Math.log(s) / r0
}

/** Herd immunity threshold h = max(0, 1 − 1 / R₀). */
export function herdImmunityThreshold(r0: number): number {
  return r0 > 1 ? 1 - 1 / r0 : 0
}

/**
 * Exact peak infectious fraction I_max derived from the first integral.
 * When R₀ S₀ > 1, dI/dτ = 0 at S = 1 / R₀ gives I_max = I₀ + S₀ − (1 + ln(R₀ S₀)) / R₀.
 * Otherwise I decreases monotonically from I₀.
 */
export function exactPeakInfection(r0: number, s0: number, i0 = SEED_INFECTED): number {
  const reff0 = r0 * s0
  if (reff0 <= 1) return i0
  return i0 + s0 - (1 + Math.log(reff0)) / r0
}

/**
 * Exact final epidemic size R_∞ solving R_∞ = 1 − S₀ exp(−R₀ (R_∞ − v₀)) via Newton's method.
 *
 * Since g(R) = R − 1 + S₀ exp(−R₀ (R − v₀)) is strictly convex (g'' > 0 everywhere) with
 * g(v₀ + I₀) < 0 < g(1) and g'(R) > 0 for all R ≥ R_∞, Newton iteration from R⁽⁰⁾ = 1 converges
 * monotonically from above and quadratically to machine precision for every R₀ > 0, S₀ > 0.
 */
export function solveFinalSize(r0: number, v0: number, i0 = SEED_INFECTED): number {
  const s0 = 1 - v0 - i0
  if (s0 <= 0) return 1
  if (r0 <= 0) return Math.min(1, v0 + i0)
  if (i0 <= 0 && r0 * s0 <= 1) return v0

  let r = 1
  for (let iter = 0; iter < 60; iter++) {
    const expTerm = Math.exp(-r0 * (r - v0))
    const g = r - 1 + s0 * expTerm
    const dg = 1 - r0 * s0 * expTerm
    const step = g / dg
    r -= step
    if (Math.abs(step) <= 1e-14) break
  }
  return Math.min(1, Math.max(v0 + i0, r))
}

/** One classical 4th-order Runge-Kutta step of the dimensionless SIR ODE. */
export function rk4Step(s: number, i: number, r: number, dt: number, r0: number): SimplexPoint {
  const [ds1, di1, dr1] = sirDerivatives(s, i, r0)
  const [ds2, di2, dr2] = sirDerivatives(s + 0.5 * dt * ds1, i + 0.5 * dt * di1, r0)
  const [ds3, di3, dr3] = sirDerivatives(s + 0.5 * dt * ds2, i + 0.5 * dt * di2, r0)
  const [ds4, di4, dr4] = sirDerivatives(s + dt * ds3, i + dt * di3, r0)
  return [
    s + (dt / 6) * (ds1 + 2 * ds2 + 2 * ds3 + ds4),
    i + (dt / 6) * (di1 + 2 * di2 + 2 * di3 + di4),
    r + (dt / 6) * (dr1 + 2 * dr2 + 2 * dr3 + dr4),
  ]
}

/** Refine the exact crossing time τ_peak inside [t0, t0 + dt] where S(τ) = targetS. */
function refineCrossingTime(sample: SirSample, dt: number, targetS: number, r0: number): number {
  let lo = 0
  let hi = dt
  for (let k = 0; k < 36; k++) {
    const mid = 0.5 * (lo + hi)
    const [sMid] = rk4Step(sample.s, sample.i, sample.r, mid, r0)
    if (sMid > targetS) lo = mid
    else hi = mid
  }
  return sample.t + 0.5 * (lo + hi)
}

/**
 * Full RK4 integration of the SIR system from (1 − v₀ − I₀, I₀, v₀) until I drops below 1e−10,
 * returning both the display window samples and the asymptotic RK4 final recovered fraction.
 */
export function integrateSirRk4(r0: number, v0: number, i0 = SEED_INFECTED, dt = Math.min(0.02, 0.06 / Math.max(1, r0))) {
  const s0 = 1 - v0 - i0
  const sStar = 1 / r0
  const supercritical = r0 * s0 > 1
  const exactFinalR = solveFinalSize(r0, v0, i0)
  const targetWindowR = v0 + 0.9985 * (exactFinalR - v0)

  let s = s0
  let i = i0
  let r = v0
  let t = 0
  let peakTime = 0
  let foundPeak = !supercritical
  let tWindow = 0

  const allSamples: SirSample[] = [{ t, s, i, r }]
  const maxSteps = 25000

  for (let step = 0; step < maxSteps; step++) {
    const prev: SirSample = { t, s, i, r }
    const [ns, ni, nr] = rk4Step(s, i, r, dt, r0)
    t += dt
    s = ns
    i = ni
    r = nr

    if (!foundPeak && s <= sStar) {
      peakTime = refineCrossingTime(prev, dt, sStar, r0)
      foundPeak = true
    }
    if (tWindow === 0 && r >= targetWindowR && (foundPeak || !supercritical)) {
      tWindow = Math.max(supercritical ? peakTime * 2.2 : 6, Math.ceil(t))
    }
    if (tWindow === 0 || t <= tWindow + dt * 0.5) {
      allSamples.push({ t, s, i, r })
    }
    if (i < 1e-10 && foundPeak && tWindow > 0) break
  }

  if (tWindow === 0) tWindow = Math.max(6, t)
  // Keep display horizon tidy while showing the complete outbreak tail.
  const samples = allSamples.filter(sample => sample.t <= tWindow + 1e-9)
  return {
    samples,
    dt,
    peakTime,
    tWindow,
    rk4FinalR: r,
    rk4FinalS: s,
    rk4FinalI: i,
  }
}

/** Solve I(S) = c − S + (1 / R₀) ln(S) = 0 on (0, sHi) where I is strictly increasing (sHi ≤ 1/R₀). */
function solveLeftZero(r0: number, c: number, sHi: number): number {
  const f = (s: number) => c - s + Math.log(s) / r0
  let lo = sHi * 0.5
  while (f(lo) > 0 && lo > 1e-300) lo *= 0.25
  let hi = sHi
  for (let k = 0; k < 56; k++) {
    const mid = 0.5 * (lo + hi)
    if (f(mid) > 0) hi = mid
    else lo = mid
  }
  return 0.5 * (lo + hi)
}

/** Solve I(S) = c − S + (1 / R₀) ln(S) = 0 on (1/R₀, 1) where I is strictly decreasing. */
function solveRightZero(r0: number, c: number): number {
  const f = (s: number) => c - s + Math.log(s) / r0
  let lo = 1 / r0
  let hi = 1
  for (let k = 0; k < 56; k++) {
    const mid = 0.5 * (lo + hi)
    if (f(mid) > 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/**
 * Sample an exact Kermack-McKendrick integral curve I(S) = c − S + (1 / R₀) ln(S) clipped to Δ₂.
 * Returned points flow forward in time (decreasing S, increasing R).
 */
export function levelCurveOnSimplex(r0: number, c: number, steps = 56): SimplexPoint[] {
  const sStar = 1 / r0
  const sTop = Math.min(1, Math.exp(r0 * (1 - c)))
  if (!Number.isFinite(sTop) || sTop <= 1e-12) return []

  const evalI = (s: number) => c - s + Math.log(s) / r0
  let sMax = sTop
  let sMin: number

  if (sTop > sStar) {
    if (evalI(sStar) <= 1e-6) return []
    if (evalI(sTop) < 0) sMax = solveRightZero(r0, c)
    sMin = solveLeftZero(r0, c, sStar)
  } else {
    if (evalI(sTop) <= 1e-6) return []
    sMin = solveLeftZero(r0, c, sTop)
  }

  if (!(sMax > sMin + 1e-9)) return []

  const points: SimplexPoint[] = []
  // Blend linear and logarithmic spacing in S so both the steep overshoot descent and peak are smooth.
  const logMin = Math.log(Math.max(sMin, 1e-12))
  const logMax = Math.log(sMax)
  for (let k = 0; k <= steps; k++) {
    const u = k / steps
    const sLin = sMax + (sMin - sMax) * u
    const sLog = Math.exp(logMax + (logMin - logMax) * u)
    const s = k === 0 ? sMax : k === steps ? sMin : 0.65 * sLin + 0.35 * sLog
    const i = k === steps ? 0 : Math.max(0, Math.min(1 - s, evalI(s)))
    const r = Math.max(0, 1 - s - i)
    points.push([s, i, r])
  }
  return points
}

const familyCache = new Map<number, SimplexPoint[][]>()

/** Family of exact Kermack-McKendrick integral curves spanning the conservation simplex. */
export function simplexFlowFamily(r0: number): SimplexPoint[][] {
  const key = Math.round(r0 * 1000)
  const hit = familyCache.get(key)
  if (hit) return hit

  const sStar = 1 / r0
  const maxPossiblePeak = 1 - sStar
  const curves: SimplexPoint[][] = []
  const cPeakBase = (1 + Math.log(r0)) / r0

  // 7 supercritical integral curves spanning the peak height range (0, 1 − 1/R₀).
  for (const frac of [0.12, 0.25, 0.38, 0.52, 0.66, 0.79, 0.91]) {
    const peakI = frac * maxPossiblePeak
    const c = cPeakBase + peakI
    const curve = levelCurveOnSimplex(r0, c, 52)
    if (curve.length >= 2) curves.push(curve)
  }
  // 2 purely subcritical curves entering from the R = 0 edge left of S = 1/R₀.
  for (const sFrac of [0.38, 0.72]) {
    const sEntry = sFrac * sStar
    const iEntry = 1 - sEntry
    const c = firstIntegral(sEntry, iEntry, r0)
    const curve = levelCurveOnSimplex(r0, c, 32)
    if (curve.length >= 2) curves.push(curve)
  }

  if (familyCache.size > 64) familyCache.clear()
  familyCache.set(key, curves)
  return curves
}

/** Sample the active trajectory exactly along its first integral, split at the peak S = 1 / R₀. */
function buildActiveArcs(
  r0: number,
  s0: number,
  i0: number,
  finalS: number,
  supercritical: boolean,
): { prePeakCurve: SimplexPoint[]; postPeakCurve: SimplexPoint[] } {
  const c = firstIntegral(s0, i0, r0)
  const sStar = 1 / r0
  const sampleSpan = (sStart: number, sEnd: number, steps: number, endAtZeroI: boolean): SimplexPoint[] => {
    const pts: SimplexPoint[] = []
    const logA = Math.log(Math.max(sStart, 1e-12))
    const logB = Math.log(Math.max(sEnd, 1e-12))
    for (let k = 0; k <= steps; k++) {
      const u = k / steps
      const sLin = sStart + (sEnd - sStart) * u
      const sLog = Math.exp(logA + (logB - logA) * u)
      const s = k === 0 ? sStart : k === steps ? sEnd : 0.6 * sLin + 0.4 * sLog
      const i = endAtZeroI && k === steps ? 0 : Math.max(0, Math.min(1 - s, c - s + Math.log(s) / r0))
      pts.push([s, i, Math.max(0, 1 - s - i)])
    }
    return pts
  }

  if (!supercritical) {
    return {
      prePeakCurve: [],
      postPeakCurve: sampleSpan(s0, finalS, 40, true),
    }
  }
  return {
    prePeakCurve: sampleSpan(s0, sStar, 48, false),
    postPeakCurve: sampleSpan(sStar, finalS, 48, true),
  }
}

let cachedTrajectory: { key: string; value: SirTrajectory } | undefined

/** Cached analytical invariants and RK4 trajectory for (R₀, v₀). */
export function sirTrajectory(r0: number, v0: number, i0 = SEED_INFECTED): SirTrajectory {
  const key = `${r0}|${v0}|${i0}`
  if (cachedTrajectory?.key === key) return cachedTrajectory.value

  const s0 = 1 - v0 - i0
  const sStar = 1 / r0
  const herdImmunity = herdImmunityThreshold(r0)
  const rEff0 = r0 * s0
  const supercritical = rEff0 > 1
  const invariant = firstIntegral(s0, i0, r0)
  const peakI = exactPeakInfection(r0, s0, i0)
  const peakS = supercritical ? sStar : s0
  const peakR = Math.max(0, 1 - peakS - peakI)
  const finalR = solveFinalSize(r0, v0, i0)
  const finalS = Math.max(0, 1 - finalR)
  const attackRate = Math.max(0, finalR - v0)
  const overshoot = supercritical ? Math.max(0, finalR - herdImmunity) : 0

  const rk4 = integrateSirRk4(r0, v0, i0)
  const { prePeakCurve, postPeakCurve } = buildActiveArcs(r0, s0, i0, finalS, supercritical)

  const value: SirTrajectory = {
    r0, v0, s0, i0, herdImmunity, sStar, rEff0, supercritical, invariant,
    peakI, peakS, peakR, peakTime: rk4.peakTime,
    finalR, finalS, attackRate, overshoot,
    rk4FinalR: rk4.rk4FinalR,
    tWindow: rk4.tWindow,
    dt: rk4.dt,
    samples: rk4.samples,
    prePeakCurve,
    postPeakCurve,
  }
  cachedTrajectory = { key, value }
  return value
}

/** Map timeline fraction ∈ [0, 1] to dimensionless time τ ∈ [0, tWindow], anchoring 0.5 at τ_peak when supercritical. */
export function timeForFraction(trajectory: SirTrajectory, fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  if (!trajectory.supercritical || trajectory.peakTime <= 0) return f * trajectory.tWindow
  if (f <= 0.5) return (f / 0.5) * trajectory.peakTime
  return trajectory.peakTime + ((f - 0.5) / 0.5) * (trajectory.tWindow - trajectory.peakTime)
}

/** Evaluate (S, I, R) at an exact time τ ∈ [0, tWindow] via one sub-step RK4 from the nearest cached sample. */
export function stateAtTime(trajectory: SirTrajectory, time: number): SimplexPoint {
  const clamped = Math.min(trajectory.tWindow, Math.max(0, time))
  const idx = Math.min(trajectory.samples.length - 1, Math.floor(clamped / trajectory.dt))
  const base = trajectory.samples[idx]
  const rem = clamped - base.t
  if (Math.abs(rem) < 1e-12) return [base.s, base.i, base.r]
  const [s, i, r] = rk4Step(base.s, base.i, base.r, rem, trajectory.r0)
  return [Math.max(0, s), Math.max(0, i), Math.max(0, r)]
}

let cachedFrame: { key: string; state: SirFrameState } | undefined

/**
 * Full frame state for the Lab scene, readouts, and plate. Cached on (r0, v0, fraction) so all
 * three consumers share one calculation per frame.
 */
export function sirFrameState({ r0, v0 }: SirControls, fraction: number): SirFrameState {
  const f = Math.min(1, Math.max(0, fraction))
  const key = `${r0}|${v0}|${f}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const trajectory = sirTrajectory(r0, v0)
  const time = timeForFraction(trajectory, f)
  const [s, i, r] = stateAtTime(trajectory, time)
  const [ds, di, dr] = sirDerivatives(s, i, r0)
  const state: SirFrameState = {
    trajectory,
    fraction: f,
    time,
    s,
    i,
    r,
    ds,
    di,
    dr,
    rEff: r0 * s,
  }
  cachedFrame = { key, state }
  return state
}

let cachedSweep: { key: string; points: FinalSizeSweepPoint[] } | undefined

/** Sweep R₀ ∈ [1, 6] at fixed pre-existing immunity v₀ for the final-size vs herd-immunity panel. */
export function finalSizeSweep(v0: number, i0 = SEED_INFECTED, steps = 100): FinalSizeSweepPoint[] {
  const key = `${v0}|${i0}|${steps}`
  if (cachedSweep?.key === key) return cachedSweep.points

  const s0 = 1 - v0 - i0
  const points: FinalSizeSweepPoint[] = []
  for (let k = 0; k <= steps; k++) {
    const r0 = 1 + (5 * k) / steps
    const herdImmunity = herdImmunityThreshold(r0)
    const finalR = solveFinalSize(r0, v0, i0)
    const supercritical = r0 * s0 > 1
    const overshoot = supercritical ? Math.max(0, finalR - herdImmunity) : 0
    points.push({ r0, herdImmunity, finalR, supercritical, overshoot })
  }
  cachedSweep = { key, points }
  return points
}
