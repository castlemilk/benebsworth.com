/**
 * Exact Friedmann-Lemaitre-Robertson-Walker (FLRW) cosmological dynamics and (Omega_m, Omega_Lambda)
 * phase-space classification.
 *
 * Conventions and units.
 * - Homogeneous, isotropic FLRW spacetime containing pressureless non-relativistic dust (w_m = 0)
 *   and a cosmological constant Lambda (w_Lambda = -1), neglecting radiation (Omega_r = 0).
 * - Scale factor a(tau) >= 0 is dimensionless and normalised to a(0) = 1 today (redshift z = 1/a - 1).
 * - Dimensionless cosmic time offset tau = H_0 (t - t_0), so today is tau = 0, the past is tau < 0,
 *   and the future is tau > 0. With H_0 = 67.4 km s^-1 Mpc^-1 (Planck 2018 TT,TE,EE+lowE+lensing),
 *   one Hubble time is t_H = 1 / H_0 = 14.5073 Gyr (IAU 2012 parsec, Julian gigayear = 3.15576e16 s).
 * - Present-day density parameters satisfy Omega_m + Omega_Lambda + Omega_k = 1, where
 *   Omega_k = -k c^2 / (a_0^2 H_0^2) is the spatial curvature parameter:
 *     Omega_k = 0  -> spatially flat (k = 0),
 *     Omega_k < 0  -> spatially closed (k = +1),
 *     Omega_k > 0  -> spatially open (k = -1).
 * - First Friedmann equation: (da/dtau)^2 = Omega_m / a + Omega_Lambda * a^2 + Omega_k, with
 *   da/dtau|_{tau=0} = +1 (expanding today).
 * - Effective 1D particle mechanics: (1/2) (da/dtau)^2 + V_eff(a) = E, where
 *     V_eff(a) = -(1/2) (Omega_m / a + Omega_Lambda * a^2),
 *     E = (1/2) Omega_k = (1/2) (1 - Omega_m - Omega_Lambda).
 * - Second Friedmann equation: d^2a/dtau^2 = -dV_eff/da = -Omega_m / (2 a^2) + Omega_Lambda * a.
 * - Present deceleration parameter: q_0 = -(a d^2a/dtau^2) / (da/dtau)^2|_{a=1} = Omega_m / 2 - Omega_Lambda.
 * - Barrier peak (when Omega_Lambda > 0): a_peak = (Omega_m / (2 Omega_Lambda))^(1/3),
 *   transition redshift z_acc = (2 Omega_Lambda / Omega_m)^(1/3) - 1,
 *   barrier height V_max = -(3/2) (Omega_m^2 Omega_Lambda / 4)^(1/3).
 * - Regularised conformal-time ODE (dtau = a deta, w = da/deta = a da/dtau):
 *     da/deta = w,  dw/deta = Omega_m / 2 + Omega_k * a + 2 Omega_Lambda * a^3,  dtau/deta = a,
 *   which is a smooth polynomial through both turning points (w = 0, a > 0) and the Big Bang/Crunch (a = 0).
 */

export const H0_PLANCK_KM_S_MPC = 67.4
export const MPC_IN_KM = 3.085677581491367e19
export const GYR_IN_S = 3.15576e16
/** Exact Hubble time t_H = 1 / H_0 in Gyr at H_0 = 67.4 km s^-1 Mpc^-1 (14.5073 Gyr). */
export const HUBBLE_TIME_GYR = MPC_IN_KM / (H0_PLANCK_KM_S_MPC * GYR_IN_S)

export const PLANCK_PARAMS = { omegaM: 0.315, omegaLambda: 0.685 } as const
export const EDS_PARAMS = { omegaM: 1.0, omegaLambda: 0.0 } as const

export const OMEGA_LAMBDA_MIN = -0.6
export const OMEGA_LAMBDA_MAX = 2.2
export const OMEGA_M_MIN = 0.05
export const OMEGA_M_MAX = 2.5

export const START_FRACTION = 0.5
export const TRAJECTORY_A_CEIL = 2.85
export const FUTURE_TARGET_A = 2.45

export type CurvatureKind = 'flat' | 'closed' | 'open'
export type CosmicFate = 'eternal' | 'coasting' | 'loitering' | 'crunch' | 'bounce'
export type ReferenceChoice = 0 | 1

export type TrajectorySample = {
  tau: number
  a: number
  adot: number
  vEff: number
  hubble: number
}

export type CosmologyModel = {
  omegaM: number
  omegaLambda: number
  omegaK: number
  energy: number
  q0: number
  curvature: CurvatureKind
  curvatureLabel: string
  fate: CosmicFate
  fateLabel: string
  fateShort: string
  hasBigBang: boolean
  recollapses: boolean
  /** Potential barrier peak when Omega_Lambda > 0; null otherwise. */
  aPeak: number | null
  zAcc: number | null
  vMax: number | null
  /** True when the active trajectory actually crosses a_peak (transition from deceleration to acceleration). */
  reachesTransition: boolean
  /** Exact turning points: aMin for bounce, aMax for Big Crunch. */
  aMin: number | null
  aMax: number | null
  /** Classically forbidden scale-factor interval [a1, a2] when Omega_Lambda > 0 and E < V_max. */
  forbiddenRange: [number, number] | null
  /** Exact age H_0 t_0 (for Big Bang models) or time since bounce H_0 (t_0 - t_bounce) (for bounce models). */
  pastDurationH0: number
  pastDurationGyr: number
  /** Dimensionless time tau = H_0(t - t_0) at key milestones. */
  tauAcc: number | null
  tauBounce: number | null
  tauMax: number | null
  tauCrunch: number | null
  /** Total Big Bang to Big Crunch lifetime in Hubble units and Gyr (crunch models only). */
  crunchLifetimeH0: number | null
  crunchLifetimeGyr: number | null
  /** Maximum observable redshift z_max = 1/a_min - 1 for No-Big-Bang bounce models. */
  maxRedshift: number | null
  /** RK4 trajectory sorted by increasing tau. */
  trajectory: TrajectorySample[]
  /** Maximum |(1/2) adot^2 + V_eff(a) - E| observed across positive-a RK4 steps. */
  maxEnergyError: number
  /** Timeline endpoints mapped from fraction 0 and fraction 1 (with fraction 0.5 -> tau = 0). */
  tauStart: number
  tauEnd: number
}

export type EpochSample = {
  tau: number
  a: number
  adot: number
  vEff: number
  kinetic: number
  hubble: number
  cosmicTimeGyr: number
  redshift: number | null
  atSingularity: 'big-bang' | 'big-crunch' | null
  phaseLabel: string
}

export type LabControls = {
  omegaLambda: number
  omegaM: number
  reference: number
}

export type PhaseSpaceState = {
  controls: { omegaLambda: number; omegaM: number; reference: ReferenceChoice }
  fraction: number
  active: CosmologyModel
  reference: CosmologyModel
  referenceLabel: string
  current: EpochSample
  refCurrent: EpochSample
}

// ---------------------------------------------------------------------------
// 16-point Gauss-Legendre quadrature nodes and weights computed once via Newton
// on the Legendre polynomial P_16(x) = 0 (exact to IEEE-754 double precision).
// ---------------------------------------------------------------------------
const GL16: readonly { x: number; w: number }[] = (() => {
  const n = 16
  const nodes: { x: number; w: number }[] = []
  for (let i = 0; i < n; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5))
    let dp = 0
    for (let iter = 0; iter < 8; iter++) {
      let p0 = 1
      let p1 = x
      for (let k = 1; k < n; k++) {
        const p2 = ((2 * k + 1) * x * p1 - k * p0) / (k + 1)
        p0 = p1
        p1 = p2
      }
      dp = (n * (x * p1 - p0)) / (x * x - 1)
      const dx = p1 / dp
      x -= dx
      if (Math.abs(dx) < 1e-15) break
    }
    const w = 2 / ((1 - x * x) * dp * dp)
    nodes.push({ x, w })
  }
  return nodes
})()

/** Composite 16-point Gauss-Legendre quadrature over [lo, hi] split into `panels` subintervals. */
export function gaussLegendre(fn: (x: number) => number, lo: number, hi: number, panels = 4): number {
  if (hi <= lo) return 0
  const step = (hi - lo) / panels
  let total = 0
  for (let p = 0; p < panels; p++) {
    const a = lo + p * step
    const mid = a + 0.5 * step
    const half = 0.5 * step
    let sum = 0
    for (let i = 0; i < GL16.length; i++) {
      sum += GL16[i].w * fn(mid + half * GL16[i].x)
    }
    total += half * sum
  }
  return total
}

// ---------------------------------------------------------------------------
// Exact analytical FLRW quantities and phase-space boundaries
// ---------------------------------------------------------------------------

/** Spatial curvature density parameter Omega_k = 1 - Omega_m - Omega_Lambda. */
export const omegaK = (omegaM: number, omegaLambda: number): number => 1 - omegaM - omegaLambda

/** Effective 1D potential V_eff(a) = -(1/2)(Omega_m / a + Omega_Lambda a^2). */
export const effectivePotential = (a: number, omegaM: number, omegaLambda: number): number =>
  -0.5 * (omegaM / a + omegaLambda * a * a)

/** Effective 1D mechanical energy E = (1/2) Omega_k = (1/2)(1 - Omega_m - Omega_Lambda). */
export const curvatureEnergy = (omegaM: number, omegaLambda: number): number =>
  0.5 * omegaK(omegaM, omegaLambda)

/** Present-day deceleration parameter q_0 = Omega_m / 2 - Omega_Lambda. */
export const decelerationQ0 = (omegaM: number, omegaLambda: number): number =>
  0.5 * omegaM - omegaLambda

/** Dimensionless Friedmann RHS: (da/dtau)^2 = Omega_m / a + Omega_Lambda a^2 + Omega_k. */
export const adotSquared = (a: number, omegaM: number, omegaLambda: number): number =>
  omegaM / a + omegaLambda * a * a + omegaK(omegaM, omegaLambda)

/** Cubic Friedmann polynomial P(a) = Omega_Lambda a^3 + Omega_k a + Omega_m = a (da/dtau)^2. */
export const friedmannCubic = (a: number, omegaM: number, omegaLambda: number): number =>
  omegaLambda * a * a * a + omegaK(omegaM, omegaLambda) * a + omegaM

/** Barrier peak scale factor a_peak = (Omega_m / (2 Omega_Lambda))^(1/3), transition redshift z_acc, and V_max. */
export function barrierPeak(
  omegaM: number,
  omegaLambda: number,
): { aPeak: number; zAcc: number; vMax: number } | null {
  if (omegaLambda <= 1e-12 || omegaM <= 0) return null
  const aPeak = Math.cbrt(omegaM / (2 * omegaLambda))
  const zAcc = 1 / aPeak - 1
  const vMax = -1.5 * Math.cbrt((omegaM * omegaM * omegaLambda) / 4)
  return { aPeak, zAcc, vMax }
}

/**
 * Exact No-Big-Bang bounce boundary Omega_Lambda_bounce(Omega_m) from E = V_max with a_peak < 1
 * (Carroll, Press & Turner 1992, ARA&A 30:499, Eq. 26).
 * For Omega_Lambda > bounceBoundaryOmegaLambda(Omega_m), the universe bounces without a Big Bang.
 */
export function bounceBoundaryOmegaLambda(omegaM: number): number {
  if (omegaM <= 0) return 1
  const arg = 1 / omegaM - 1
  if (omegaM <= 0.5) {
    const ch = Math.cosh(Math.acosh(Math.max(1, arg)) / 3)
    return 4 * omegaM * ch * ch * ch
  }
  const clamped = Math.max(-1, Math.min(1, arg))
  const cs = Math.cos(Math.acos(clamped) / 3)
  return 4 * omegaM * cs * cs * cs
}

/**
 * Exact Big Crunch recollapse boundary Omega_Lambda_crunch(Omega_m) from E = V_max with a_peak > 1
 * (Carroll, Press & Turner 1992, Eq. 25).
 * For Omega_m <= 1, any Omega_Lambda < 0 recollapses and Omega_Lambda >= 0 expands forever.
 * For Omega_m > 1, positive dark energy up to this critical value still fails to clear the barrier.
 */
export function crunchBoundaryOmegaLambda(omegaM: number): number {
  if (omegaM <= 1) return 0
  const arg = Math.max(-1, Math.min(1, 1 / omegaM - 1))
  const cs = Math.cos((Math.acos(arg) + 4 * Math.PI) / 3)
  return 4 * omegaM * cs * cs * cs
}

/** Exact closed-form flat LambdaCDM age H_0 t_0 for Omega_m + Omega_Lambda = 1, Omega_Lambda > 0. */
export function exactFlatLambdaAgeH0(omegaM: number): number {
  const omegaL = 1 - omegaM
  if (omegaL <= 0 || omegaM <= 0) return NaN
  return (2 / (3 * Math.sqrt(omegaL))) * Math.asinh(Math.sqrt(omegaL / omegaM))
}

/** Exact closed-form flat negative-Lambda Big Crunch age & lifetime for Omega_m + Omega_Lambda = 1, Omega_Lambda < 0. */
export function exactFlatCrunchTimesH0(omegaM: number): { ageH0: number; maxH0: number; crunchH0: number; aMax: number } {
  const absL = omegaM - 1
  if (absL <= 0) return { ageH0: NaN, maxH0: NaN, crunchH0: NaN, aMax: Infinity }
  const rootL = Math.sqrt(absL)
  const ageH0 = (2 / (3 * rootL)) * Math.asin(Math.sqrt(absL / omegaM))
  const maxH0 = Math.PI / (3 * rootL)
  return { ageH0, maxH0, crunchH0: 2 * maxH0, aMax: Math.cbrt(omegaM / absL) }
}

/** Exact closed-form closed matter-only (Omega_Lambda = 0, Omega_m > 1) cycloid age and turnaround. */
export function exactClosedMatterTimesH0(omegaM: number): { ageH0: number; maxH0: number; crunchH0: number; aMax: number } {
  if (omegaM <= 1) return { ageH0: NaN, maxH0: NaN, crunchH0: NaN, aMax: Infinity }
  const km = omegaM - 1
  const aMax = omegaM / km
  const theta0 = Math.acos(1 - 2 / aMax)
  const coeff = omegaM / (2 * km * Math.sqrt(km))
  const ageH0 = coeff * (theta0 - Math.sin(theta0))
  const maxH0 = coeff * Math.PI
  return { ageH0, maxH0, crunchH0: 2 * maxH0, aMax }
}

// ---------------------------------------------------------------------------
// Root finding for turning points P(a) = Omega_Lambda a^3 + Omega_k a + Omega_m = 0
// ---------------------------------------------------------------------------

/** Bisection + Newton polish for a unique root of f on [lo, hi] where f(lo) and f(hi) have opposite signs. */
function solveMonotoneRoot(
  f: (a: number) => number,
  df: (a: number) => number,
  loInit: number,
  hiInit: number,
): number {
  let lo = loInit
  let hi = hiInit
  const fLo = f(lo)
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi)
    const fMid = f(mid)
    if (Math.abs(fMid) < 1e-15 || hi - lo < 1e-15 * Math.max(1, mid)) {
      lo = mid
      hi = mid
      break
    }
    if ((fLo > 0 && fMid > 0) || (fLo < 0 && fMid < 0)) {
      lo = mid
    } else {
      hi = mid
    }
  }
  let a = 0.5 * (lo + hi)
  for (let i = 0; i < 6; i++) {
    const val = f(a)
    const der = df(a)
    if (Math.abs(der) < 1e-15) break
    const next = a - val / der
    if (next <= loInit || next >= hiInit) break
    a = next
    if (Math.abs(val) < 1e-15) break
  }
  return a
}

function classifyAndTurningPoints(omegaM: number, omegaLambda: number) {
  const ok = omegaK(omegaM, omegaLambda)
  const E = 0.5 * ok
  const peak = barrierPeak(omegaM, omegaLambda)
  const curvature: CurvatureKind = Math.abs(ok) < 1e-6 ? 'flat' : ok < 0 ? 'closed' : 'open'
  const curvatureLabel = curvature === 'flat' ? 'Flat (k = 0)' : curvature === 'closed' ? 'Closed (k = +1)' : 'Open (k = −1)'

  const poly = (a: number) => friedmannCubic(a, omegaM, omegaLambda)
  const dPoly = (a: number) => 3 * omegaLambda * a * a + ok

  let fate: CosmicFate
  let fateLabel: string
  let fateShort: string
  let aMin: number | null = null
  let aMax: number | null = null
  let forbiddenRange: [number, number] | null = null

  if (omegaLambda < -1e-12) {
    fate = 'crunch'
    fateLabel = 'Big Crunch recollapse'
    fateShort = 'Big Crunch'
    let hi = Math.max(2, Math.cbrt(omegaM / -omegaLambda) + 1)
    while (poly(hi) > 0 && hi < 1e6) hi *= 2
    aMax = solveMonotoneRoot(poly, dPoly, 1, hi)
  } else if (Math.abs(omegaLambda) <= 1e-12) {
    if (omegaM > 1 + 1e-9) {
      fate = 'crunch'
      fateLabel = 'Big Crunch recollapse'
      fateShort = 'Big Crunch'
      aMax = omegaM / (omegaM - 1)
    } else {
      fate = 'coasting'
      const isEdS = Math.abs(omegaM - 1) <= 1e-6
      fateLabel = isEdS ? 'Big Bang + Marginal Coasting' : 'Big Bang + Open Coasting'
      fateShort = isEdS ? 'Marginal coasting' : 'Open coasting'
    }
  } else {
    // Omega_Lambda > 0: V_eff(a) has a unique global barrier maximum at aPeak.
    const { aPeak, vMax } = peak!
    const clearance = E - vMax
    if (clearance < -1e-10) {
      // Two positive roots: a1 in (0, aPeak), a2 in (aPeak, inf).
      const a1 = solveMonotoneRoot(poly, dPoly, 1e-9, aPeak)
      let hi = Math.max(aPeak * 2, 1.5)
      while (poly(hi) < 0 && hi < 1e6) hi *= 2
      const a2 = solveMonotoneRoot(poly, dPoly, aPeak, hi)
      forbiddenRange = [a1, a2]
      if (aPeak < 1) {
        fate = 'bounce'
        fateLabel = 'No-Big-Bang Bounce'
        fateShort = 'Bounce (no Big Bang)'
        aMin = a2
      } else {
        fate = 'crunch'
        fateLabel = 'Big Crunch recollapse'
        fateShort = 'Big Crunch'
        aMax = a1
      }
    } else if (ok < -1e-9 && clearance <= 0.12 * Math.abs(vMax)) {
      fate = 'loitering'
      fateLabel = 'Loitering / Hesitation'
      fateShort = 'Loitering'
    } else {
      fate = 'eternal'
      fateLabel = 'Big Bang + Eternal Expansion'
      fateShort = 'Eternal expansion'
    }
  }

  return {
    omegaK: ok,
    energy: E,
    curvature,
    curvatureLabel,
    fate,
    fateLabel,
    fateShort,
    peak,
    aMin,
    aMax,
    forbiddenRange,
  }
}

// ---------------------------------------------------------------------------
// Exact Gauss-Legendre cosmic time integrals
// ---------------------------------------------------------------------------

/**
 * Exact Big Bang time integral int_0^{aEnd} da / sqrt(Omega_m/a + Omega_k + Omega_Lambda a^2)
 * using the analytic substitution a = x^2 so the integrand 2 x^2 / sqrt(Omega_m + Omega_k x^2 + Omega_Lambda x^6)
 * is smooth at x = 0. Splits at x_peak for near-loitering precision.
 */
function integrateFromBigBang(
  aEnd: number,
  omegaM: number,
  omegaLambda: number,
  aPeak: number | null,
): number {
  const ok = omegaK(omegaM, omegaLambda)
  const xEnd = Math.sqrt(aEnd)
  const integrand = (x: number): number => {
    const x2 = x * x
    const denom = omegaM + ok * x2 + omegaLambda * x2 * x2 * x2
    return (2 * x2) / Math.sqrt(Math.max(1e-18, denom))
  }
  if (aPeak !== null && aPeak < aEnd) {
    const xp = Math.sqrt(aPeak)
    const eps = Math.min(0.08, 0.25 * Math.min(xp, xEnd - xp))
    const cuts = [0, Math.max(0, xp - eps), xp, Math.min(xEnd, xp + eps), xEnd]
    let sum = 0
    for (let i = 0; i < cuts.length - 1; i++) {
      if (cuts[i + 1] > cuts[i] + 1e-14) {
        sum += gaussLegendre(integrand, cuts[i], cuts[i + 1], 4)
      }
    }
    return sum
  }
  return gaussLegendre(integrand, 0, xEnd, 6)
}

/** Exact integral int_{aLo}^{aHi} da / sqrt(Omega_m/a + Omega_k + Omega_Lambda a^2) away from turning points. */
function integrateScaleInterval(aLo: number, aHi: number, omegaM: number, omegaLambda: number): number {
  if (aHi <= aLo) return 0
  const ok = omegaK(omegaM, omegaLambda)
  const integrand = (a: number): number => {
    const rhs = omegaM / a + ok + omegaLambda * a * a
    return 1 / Math.sqrt(Math.max(1e-18, rhs))
  }
  return gaussLegendre(integrand, aLo, aHi, 6)
}

/** Exact time from today (a = 1) up to a Big Crunch turnaround aMax using factored a = aMax - w^2. */
function integrateToCrunchPeak(aMax: number, omegaM: number, omegaLambda: number): number {
  const ok = omegaK(omegaM, omegaLambda)
  const wMax = Math.sqrt(Math.max(0, aMax - 1))
  const integrand = (w: number): number => {
    const a = aMax - w * w
    const q = -(omegaLambda * (a * a + a * aMax + aMax * aMax) + ok)
    return (2 * Math.sqrt(Math.max(0, a))) / Math.sqrt(Math.max(1e-18, q))
  }
  return gaussLegendre(integrand, 0, wMax, 6)
}

/** Exact time from a bounce minimum aMin up to today (a = 1) using factored a = aMin + w^2. */
function integrateFromBounce(aMin: number, omegaM: number, omegaLambda: number): number {
  const ok = omegaK(omegaM, omegaLambda)
  const wMax = Math.sqrt(Math.max(0, 1 - aMin))
  const integrand = (w: number): number => {
    const a = aMin + w * w
    const r = omegaLambda * (a * a + a * aMin + aMin * aMin) + ok
    return (2 * Math.sqrt(Math.max(0, a))) / Math.sqrt(Math.max(1e-18, r))
  }
  return gaussLegendre(integrand, 0, wMax, 6)
}

// ---------------------------------------------------------------------------
// RK4 integrator in regularised conformal time (dtau = a deta, w = da/deta)
// ---------------------------------------------------------------------------

type ConformalState = [number, number, number] // [a, w, tau]

function rk4Step(
  [a, w, tau]: ConformalState,
  h: number,
  omegaM: number,
  ok: number,
  omegaLambda: number,
): ConformalState {
  const f1 = (aa: number, ww: number): ConformalState => [
    ww,
    0.5 * omegaM + ok * aa + 2 * omegaLambda * aa * aa * aa,
    aa,
  ]
  const k1 = f1(a, w)
  const k2 = f1(a + 0.5 * h * k1[0], w + 0.5 * h * k1[1])
  const k3 = f1(a + 0.5 * h * k2[0], w + 0.5 * h * k2[1])
  const k4 = f1(a + h * k3[0], w + h * k3[1])
  return [
    a + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    w + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    tau + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
  ]
}

function makeSample(a: number, w: number, tau: number, omegaM: number, omegaLambda: number): TrajectorySample {
  const safeA = Math.max(0, a)
  const adot = safeA > 1e-8 ? w / safeA : 0
  const vEff = safeA > 1e-8 ? effectivePotential(safeA, omegaM, omegaLambda) : -Infinity
  const hubble = safeA > 1e-8 ? adot / safeA : 0
  return { tau, a: safeA, adot, vEff, hubble }
}

function integrateTrajectoryRK4(
  omegaM: number,
  omegaLambda: number,
  ok: number,
  hasBigBang: boolean,
  recollapses: boolean,
  pastDurationH0: number,
  tauCrunch: number | null,
): { trajectory: TrajectorySample[]; maxEnergyError: number } {
  const E = 0.5 * ok
  const baseStep = 0.008
  let maxEnergyError = 0

  const checkDrift = (a: number, w: number) => {
    if (a < 0.05) return
    const v = w / a
    const err = Math.abs(0.5 * v * v + effectivePotential(a, omegaM, omegaLambda) - E)
    if (err > maxEnergyError) maxEnergyError = err
  }

  // Integrate backward from today (a = 1, w = 1, tau = 0).
  const past: TrajectorySample[] = []
  let state: ConformalState = [1, 1, 0]
  const pastTauLimit = hasBigBang ? -pastDurationH0 - 0.5 : -3.4
  for (let step = 0; step < 6000; step++) {
    const h = -baseStep / (1 + Math.max(0, state[0]))
    const next = rk4Step(state, h, omegaM, ok, omegaLambda)
    if (hasBigBang && (next[0] <= 1e-6 || next[1] <= 0)) {
      past.push({ tau: -pastDurationH0, a: 0, adot: 0, vEff: -Infinity, hubble: 0 })
      break
    }
    state = next
    checkDrift(state[0], state[1])
    if (step % 4 === 0 || state[0] < 0.12) {
      past.push(makeSample(state[0], state[1], state[2], omegaM, omegaLambda))
    }
    if (!hasBigBang && (state[0] >= TRAJECTORY_A_CEIL || state[2] <= pastTauLimit)) {
      break
    }
    if (hasBigBang && state[2] <= pastTauLimit) {
      past.push({ tau: -pastDurationH0, a: 0, adot: 0, vEff: -Infinity, hubble: 0 })
      break
    }
  }
  past.reverse()

  // Integrate forward from today (a = 1, w = 1, tau = 0).
  const future: TrajectorySample[] = [makeSample(1, 1, 0, omegaM, omegaLambda)]
  state = [1, 1, 0]
  const futureTauLimit = recollapses && tauCrunch !== null ? Math.min(7.5, tauCrunch + 0.5) : 3.4
  let turnedAround = false
  for (let step = 0; step < 7000; step++) {
    const h = baseStep / (1 + Math.max(0, state[0]))
    const next = rk4Step(state, h, omegaM, ok, omegaLambda)
    if (recollapses && next[1] <= 0) turnedAround = true
    if (recollapses && turnedAround && (next[0] <= 1e-6 || next[1] >= 0)) {
      const endTau = tauCrunch ?? state[2]
      future.push({ tau: endTau, a: 0, adot: 0, vEff: -Infinity, hubble: 0 })
      break
    }
    state = next
    checkDrift(state[0], state[1])
    if (step % 4 === 0 || (recollapses && state[0] < 0.12)) {
      future.push(makeSample(state[0], state[1], state[2], omegaM, omegaLambda))
    }
    if (!recollapses && (state[0] >= TRAJECTORY_A_CEIL || state[2] >= futureTauLimit)) {
      break
    }
    if (recollapses && state[2] >= futureTauLimit) {
      break
    }
  }

  return { trajectory: [...past, ...future], maxEnergyError }
}

// ---------------------------------------------------------------------------
// Complete cosmology calculation & caching
// ---------------------------------------------------------------------------

const modelCache = new Map<string, CosmologyModel>()

/** Compute the complete exact analytical + RK4 FLRW cosmology model for (omegaM, omegaLambda). */
export function computeCosmology(omegaM: number, omegaLambda: number): CosmologyModel {
  const m = Math.max(1e-4, omegaM)
  const key = `${m.toFixed(6)}|${omegaLambda.toFixed(6)}`
  const hit = modelCache.get(key)
  if (hit) return hit

  const info = classifyAndTurningPoints(m, omegaLambda)
  const { omegaK: ok, energy, curvature, curvatureLabel, fate, fateLabel, fateShort, peak, aMin, aMax, forbiddenRange } = info
  const hasBigBang = fate !== 'bounce'
  const recollapses = fate === 'crunch'
  const q0 = decelerationQ0(m, omegaLambda)
  const aPeak = peak?.aPeak ?? null
  const zAcc = peak?.zAcc ?? null
  const vMax = peak?.vMax ?? null
  const reachesTransition = peak !== null && !recollapses && hasBigBang

  let pastDurationH0: number
  let tauBounce: number | null = null
  let tauAcc: number | null = null
  let tauMax: number | null = null
  let tauCrunch: number | null = null
  let crunchLifetimeH0: number | null = null
  let maxRedshift: number | null = null

  if (hasBigBang) {
    pastDurationH0 = integrateFromBigBang(1, m, omegaLambda, aPeak)
    if (reachesTransition && aPeak !== null) {
      if (aPeak <= 1) {
        const tAcc = integrateFromBigBang(aPeak, m, omegaLambda, null)
        tauAcc = tAcc - pastDurationH0
      } else {
        tauAcc = integrateScaleInterval(1, aPeak, m, omegaLambda)
      }
    }
    if (recollapses && aMax !== null) {
      tauMax = integrateToCrunchPeak(aMax, m, omegaLambda)
      crunchLifetimeH0 = 2 * (pastDurationH0 + tauMax)
      tauCrunch = pastDurationH0 + 2 * tauMax
    }
  } else {
    // No-Big-Bang Bounce: aMin in (aPeak, 1).
    pastDurationH0 = integrateFromBounce(aMin!, m, omegaLambda)
    tauBounce = -pastDurationH0
    maxRedshift = 1 / aMin! - 1
  }

  const { trajectory, maxEnergyError } = integrateTrajectoryRK4(
    m,
    omegaLambda,
    ok,
    hasBigBang,
    recollapses,
    pastDurationH0,
    tauCrunch,
  )

  // Determine natural timeline bounds [tauStart, tauEnd] anchored at Today (fraction = 0.5 -> tau = 0).
  const trajMinTau = trajectory[0]?.tau ?? -1
  const trajMaxTau = trajectory[trajectory.length - 1]?.tau ?? 1

  let tauStart: number
  if (hasBigBang) {
    tauStart = -pastDurationH0
  } else {
    // Bounce: span symmetrically back past the bounce minimum into the contracting phase.
    const symmetricPast = 2 * (tauBounce ?? -0.45) - 0.12
    tauStart = Math.max(trajMinTau, Math.min(-0.65, symmetricPast))
  }

  let tauEnd: number
  if (recollapses && tauCrunch !== null && tauCrunch <= 6.8) {
    tauEnd = tauCrunch
  } else {
    // Find first future time where a(tau) crosses FUTURE_TARGET_A.
    let targetTau = trajMaxTau
    for (let i = 1; i < trajectory.length; i++) {
      const p0 = trajectory[i - 1]
      const p1 = trajectory[i]
      if (p1.tau > 0 && p0.a < FUTURE_TARGET_A && p1.a >= FUTURE_TARGET_A) {
        const frac = (FUTURE_TARGET_A - p0.a) / Math.max(1e-12, p1.a - p0.a)
        targetTau = p0.tau + frac * (p1.tau - p0.tau)
        break
      }
    }
    tauEnd = Math.min(trajMaxTau, Math.max(0.55, Math.min(3.1, targetTau)))
  }

  const model: CosmologyModel = {
    omegaM: m,
    omegaLambda,
    omegaK: ok,
    energy,
    q0,
    curvature,
    curvatureLabel,
    fate,
    fateLabel,
    fateShort,
    hasBigBang,
    recollapses,
    aPeak,
    zAcc,
    vMax,
    reachesTransition,
    aMin,
    aMax,
    forbiddenRange,
    pastDurationH0,
    pastDurationGyr: pastDurationH0 * HUBBLE_TIME_GYR,
    tauAcc,
    tauBounce,
    tauMax,
    tauCrunch,
    crunchLifetimeH0,
    crunchLifetimeGyr: crunchLifetimeH0 !== null ? crunchLifetimeH0 * HUBBLE_TIME_GYR : null,
    maxRedshift,
    trajectory,
    maxEnergyError,
    tauStart,
    tauEnd,
  }

  if (modelCache.size > 64) modelCache.clear()
  modelCache.set(key, model)
  return model
}

/** Map timeline fraction in [0, 1] to dimensionless cosmic time offset tau, with 0.5 -> tau = 0 (Today). */
export function fractionToTau(model: CosmologyModel, fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  if (f <= 0.5) return model.tauStart * (1 - 2 * f)
  return model.tauEnd * (2 * f - 1)
}

/** Sample a CosmologyModel smoothly at dimensionless cosmic time offset tau. */
export function sampleAtTau(model: CosmologyModel, tauInput: number): EpochSample {
  const { trajectory, omegaM, omegaLambda, energy, hasBigBang, recollapses, pastDurationH0, tauCrunch, aPeak, tauBounce } = model
  const minTau = trajectory[0]?.tau ?? 0
  const maxTau = trajectory[trajectory.length - 1]?.tau ?? 0
  const tau = Math.min(maxTau, Math.max(minTau, tauInput))

  // Check exact singularity endpoints cleanly so readouts and geometry never produce NaN/Infinity.
  if (hasBigBang && tau <= -pastDurationH0 + 1e-4) {
    return {
      tau: -pastDurationH0,
      a: 0,
      adot: 0,
      vEff: -Infinity,
      kinetic: Infinity,
      hubble: Infinity,
      cosmicTimeGyr: 0,
      redshift: null,
      atSingularity: 'big-bang',
      phaseLabel: 'Big Bang singularity',
    }
  }
  if (recollapses && tauCrunch !== null && tau >= tauCrunch - 1e-4) {
    return {
      tau: tauCrunch,
      a: 0,
      adot: 0,
      vEff: -Infinity,
      kinetic: Infinity,
      hubble: -Infinity,
      cosmicTimeGyr: (pastDurationH0 + tauCrunch) * HUBBLE_TIME_GYR,
      redshift: null,
      atSingularity: 'big-crunch',
      phaseLabel: 'Big Crunch singularity',
    }
  }

  // Binary search in trajectory for the bracket [i, i + 1] containing tau.
  let lo = 0
  let hi = trajectory.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (trajectory[mid].tau <= tau) lo = mid
    else hi = mid
  }
  const s0 = trajectory[lo]
  const s1 = trajectory[hi]
  const span = s1.tau - s0.tau
  const t = span > 1e-12 ? (tau - s0.tau) / span : 0

  let a: number
  if (s0.a <= 1e-6 && s1.a > 1e-6) {
    a = Math.max(1e-4, s1.a * Math.pow(Math.max(0, t), 2 / 3))
  } else if (s1.a <= 1e-6 && s0.a > 1e-6) {
    a = Math.max(1e-4, s0.a * Math.pow(Math.max(0, 1 - t), 2 / 3))
  } else {
    const t2 = t * t
    const t3 = t2 * t
    const h00 = 2 * t3 - 3 * t2 + 1
    const h10 = t3 - 2 * t2 + t
    const h01 = -2 * t3 + 3 * t2
    const h11 = t3 - t2
    a = Math.max(1e-4, h00 * s0.a + h10 * span * s0.adot + h01 * s1.a + h11 * span * s1.adot)
  }
  const vEff = effectivePotential(a, omegaM, omegaLambda)
  const kinetic = Math.max(0, energy - vEff)
  // Interpolate velocity sign cleanly through turning points; use exact magnitude from energy conservation away from w = 0.
  const adotInterp = s0.adot + t * (s1.adot - s0.adot)
  const exactSpeed = Math.sqrt(2 * kinetic)
  const adot = Math.abs(adotInterp) < 0.03 ? adotInterp : Math.sign(adotInterp) * exactSpeed
  const hubble = adot / a
  const cosmicTimeGyr = hasBigBang
    ? Math.max(0, (pastDurationH0 + tau) * HUBBLE_TIME_GYR)
    : (tau - (tauBounce ?? -pastDurationH0)) * HUBBLE_TIME_GYR
  const redshift = a > 1e-5 ? 1 / a - 1 : null

  let phaseLabel: string
  if (Math.abs(tau) < 0.015) {
    phaseLabel = 'Today (a = 1)'
  } else if (!hasBigBang && adot < -0.02) {
    phaseLabel = 'Contracting pre-bounce'
  } else if (!hasBigBang && Math.abs(adot) <= 0.02) {
    phaseLabel = 'Bounce turnaround'
  } else if (recollapses && adot < -0.02) {
    phaseLabel = 'Recollapsing toward crunch'
  } else if (recollapses && Math.abs(adot) <= 0.02) {
    phaseLabel = 'Turnaround maximum'
  } else if (aPeak !== null && Math.abs(a - aPeak) < 0.035 && omegaLambda > 0) {
    phaseLabel = 'Barrier inflection (q = 0)'
  } else if (omegaLambda > 0 && aPeak !== null && a > aPeak) {
    phaseLabel = 'Accelerating expansion'
  } else {
    phaseLabel = 'Decelerating expansion'
  }

  return {
    tau,
    a,
    adot,
    vEff,
    kinetic,
    hubble,
    cosmicTimeGyr,
    redshift,
    atSingularity: null,
    phaseLabel,
  }
}

let cachedState: { key: string; state: PhaseSpaceState } | undefined

/**
 * Shared cached frame state for the 3D scene, numeric readouts, and linked ink-on-paper plate.
 */
export function phaseSpaceState(controls: LabControls, fraction: number): PhaseSpaceState {
  const omegaLambda = Math.max(OMEGA_LAMBDA_MIN, Math.min(OMEGA_LAMBDA_MAX, controls.omegaLambda ?? PLANCK_PARAMS.omegaLambda))
  const omegaM = Math.max(OMEGA_M_MIN, Math.min(OMEGA_M_MAX, controls.omegaM ?? PLANCK_PARAMS.omegaM))
  const reference: ReferenceChoice = (controls.reference ?? 1) >= 0.5 ? 1 : 0
  const f = Math.min(1, Math.max(0, fraction))

  const key = `${omegaLambda.toFixed(5)}|${omegaM.toFixed(5)}|${reference}|${f.toFixed(6)}`
  if (cachedState?.key === key) return cachedState.state

  const active = computeCosmology(omegaM, omegaLambda)
  const refParams = reference === 0 ? PLANCK_PARAMS : EDS_PARAMS
  const refModel = computeCosmology(refParams.omegaM, refParams.omegaLambda)
  const referenceLabel = reference === 0 ? 'Planck flat ΛCDM' : 'Einstein-de Sitter'

  const tau = fractionToTau(active, f)
  const current = sampleAtTau(active, tau)
  const refCurrent = sampleAtTau(refModel, tau)

  const state: PhaseSpaceState = {
    controls: { omegaLambda, omegaM, reference },
    fraction: f,
    active,
    reference: refModel,
    referenceLabel,
    current,
    refCurrent,
  }
  cachedState = { key, state }
  return state
}
