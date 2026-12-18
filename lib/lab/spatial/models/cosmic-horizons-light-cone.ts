/**
 * Horizons of a spatially flat Lambda-CDM universe on one spacetime diagram, after
 * Davis and Lineweaver (2004), "Expanding confusion".
 *
 * Conventions and units.
 * - Flat Friedmann-Lemaitre-Robertson-Walker metric ds² = −c² dt² + a(t)² (dχ² + χ² dΩ²), with
 *   pressureless matter Ω_m and a cosmological constant Ω_Λ = 1 − Ω_m − Ω_r. The Lab sets the
 *   radiation density Ω_r to zero; the integrals accept a non-zero Ω_r so the size of that
 *   omission can be stated (it moves the particle horizon by about 2%, the age, the event
 *   horizon and the crossing redshifts by less than 0.1%, and the emission time at z = 10 by 0.4%).
 * - Scale factor a is dimensionless with a = 1 today, so redshift is 1 + z = 1/a.
 * - Cosmic time t is in gigayears (Julian, 3.15576e16 s) measured from the Big Bang, distances
 *   are in billions of light-years, and c = 1 Gly/Gyr exactly. H₀ is quoted in km s⁻¹ Mpc⁻¹ with
 *   the IAU parsec, so 1/H₀ = 977.792 Gyr / H₀ and c/H₀ is the same number in Gly.
 * - E(a) = H(a)/H₀ = √(Ω_r a⁻⁴ + Ω_m a⁻³ + Ω_Λ).
 * - Dimensionless integrals (multiply by 1/H₀ for a time, by c/H₀ for a distance):
 *     cosmic time          H₀ t(a) = ∫₀ᵃ da′ / (a′ E)
 *     conformal time       H₀ η(a) = ∫₀ᵃ da′ / (a′² E)
 *     future conformal     H₀ [η(∞) − η(1)] = ∫₀¹ du / √(Ω_r u⁴ + Ω_m u³ + Ω_Λ),  u = 1/a
 * - Comoving radii at scale factor a, all measured from our worldline at χ = 0:
 *     particle horizon     χ_p(a) = c η(a)                 everything that could have signalled us by then
 *     event horizon        χ_e(a) = c [η(∞) − η(a)]        events at that epoch we will ever see
 *     Hubble sphere        χ_H(a) = c / (a H) = c / ȧ      where recession speed equals c
 *     past light cone      χ_lc(a) = c [η(1) − η(a)]       events whose light arrives today (a ≤ 1)
 *   Proper radii are a times these. A comoving galaxy at χ recedes at v = ȧ χ = H D, the rate of
 *   change of its proper distance D = a χ at fixed cosmic time; v > c is allowed because it is not
 *   a velocity measured in any single inertial frame.
 * - The incoming light on the past light cone changes its proper distance at dD/dt = H D − c.
 *   It recedes while D exceeds the Hubble radius c/H, stands still on the Hubble sphere, and
 *   approaches afterwards. That stationary point is the widest part of the cone and the maximum
 *   of the angular-diameter distance.
 */

/** Kilometres in one megaparsec (IAU 2015 parsec). */
export const KM_PER_MPC = 3.085677581491367e19
/** Seconds in one Julian gigayear. */
export const SECONDS_PER_GYR = 3.15576e16
/** Hubble time in Gyr for H₀ = 1 km s⁻¹ Mpc⁻¹; divide by H₀ to get 1/H₀. Numerically c/H₀ in Gly too. */
export const HUBBLE_TIME_GYR_UNIT = KM_PER_MPC / SECONDS_PER_GYR

/** Planck 2018 base Lambda-CDM (TT,TE,EE+lowE+lensing): Ω_m = 0.315, H₀ = 67.4 km s⁻¹ Mpc⁻¹. */
export const PLANCK_2018 = { omegaM: 0.315, h0: 67.4 } as const
/** Davis and Lineweaver's fiducial model, used to reproduce their quoted redshift 1.46. */
export const DAVIS_LINEWEAVER_2004 = { omegaM: 0.3, h0: 70 } as const

/** Photon density Ω_γ h² for a 2.7255 K blackbody. */
export const OMEGA_GAMMA_H2 = 2.473e-5
/** Effective number of neutrino species in the standard model. */
export const N_EFF = 3.046
/** Radiation density today, photons plus N_eff massless neutrino species. */
export const radiationDensity = (h0: number) =>
  (OMEGA_GAMMA_H2 * (1 + (7 / 8) * (4 / 11) ** (4 / 3) * N_EFF)) / (h0 / 100) ** 2

/** Time window drawn by the Lab and the plate, Gyr after the Big Bang. */
export const TIME_WINDOW_GYR = 20
/** Timeline fraction at which the slice sits on the widest ring of the light cone. */
export const START_FRACTION = 0.5
/** Redshifts ringed on the light cone and ticked on the plate. */
export const REDSHIFT_TICKS = [0.5, 1, 2, 5, 10] as const

export type Cosmology = { omegaM: number; h0: number; omegaR?: number }
export type HorizonFrame = 0 | 1
export type HorizonControls = { omegaM: number; h0: number; redshift: number; frame: HorizonFrame }

const LAMBDA_FLOOR = 1e-9

export const hubbleTimeGyr = (h0: number) => HUBBLE_TIME_GYR_UNIT / h0
export const omegaLambda = (c: Cosmology) => {
  const value = 1 - c.omegaM - (c.omegaR ?? 0)
  return value < LAMBDA_FLOOR ? 0 : value
}

/** E(a) = H(a)/H₀. */
export function expansionRate(a: number, c: Cosmology) {
  const r = c.omegaR ?? 0
  return Math.sqrt(r / a ** 4 + c.omegaM / a ** 3 + omegaLambda(c))
}

/** ȧ/H₀ = a E(a) = √(Ω_r/a² + Ω_m/a + Ω_Λ a²); infinite at the Big Bang. */
export function scaleFactorRate(a: number, c: Cosmology) {
  if (a <= 0) return Infinity
  const r = c.omegaR ?? 0
  return Math.sqrt(r / (a * a) + c.omegaM / a + omegaLambda(c) * a * a)
}

/**
 * Deceleration parameter q = −ä a / ȧ² = (Ω_r a⁻⁴ + Ω_m a⁻³/2 − Ω_Λ) / E². The proper Hubble
 * radius grows at d(c/H)/dt = c (1 + q): faster than light while the expansion decelerates.
 */
export function decelerationParameter(a: number, c: Cosmology) {
  const r = c.omegaR ?? 0
  const e2 = r / a ** 4 + c.omegaM / a ** 3 + omegaLambda(c)
  return (r / a ** 4 + c.omegaM / (2 * a ** 3) - omegaLambda(c)) / e2
}

/**
 * The special-relativistic Doppler speed for a redshift, v/c = ((1+z)² − 1) / ((1+z)² + 1).
 * It is the wrong formula for cosmological recession and is kept only to show by how much.
 */
export const specialRelativisticSpeed = (z: number) => ((1 + z) ** 2 - 1) / ((1 + z) ** 2 + 1)

/** Gauss-Legendre nodes and weights on [−1, 1], found by Newton iteration on P_n. */
export function gaussLegendre(n: number): { nodes: number[]; weights: number[] } {
  const nodes: number[] = []
  const weights: number[] = []
  for (let i = 0; i < n; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5))
    let derivative = 1
    for (let iteration = 0; iteration < 60; iteration++) {
      let p0 = 1
      let p1 = x
      for (let k = 2; k <= n; k++) {
        const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k
        p0 = p1
        p1 = p2
      }
      derivative = (n * (x * p1 - p0)) / (x * x - 1)
      const step = p1 / derivative
      x -= step
      if (Math.abs(step) < 1e-16) break
    }
    nodes.push(x)
    weights.push(2 / ((1 - x * x) * derivative * derivative))
  }
  return { nodes, weights }
}

const GL = gaussLegendre(8)

/** Composite 8-point Gauss-Legendre quadrature of a smooth integrand on [from, to]. */
export function integrate(fn: (x: number) => number, from: number, to: number, panels: number) {
  if (to === from) return 0
  const width = (to - from) / panels
  let sum = 0
  for (let p = 0; p < panels; p++) {
    const mid = from + (p + 0.5) * width
    for (let k = 0; k < GL.nodes.length; k++) sum += GL.weights[k] * fn(mid + 0.5 * width * GL.nodes[k])
  }
  return 0.5 * width * sum
}

const panelsFor = (span: number) => Math.max(4, Math.ceil(Math.abs(span) / 0.02))

/**
 * H₀ η(a) = ∫₀ᵃ da′ / √(Ω_r + Ω_m a′ + Ω_Λ a′⁴), the conformal time since the Big Bang.
 * Substituting a = x⁴ removes the inverse-square-root end point: the integrand becomes
 * 4x³ / √(Ω_r + Ω_m x⁴ + Ω_Λ x¹⁶), which is smooth on the whole range for any Ω_r ≥ 0.
 */
export function conformalTime(a: number, c: Cosmology, fromA = 0) {
  if (a <= 0) return 0
  const r = c.omegaR ?? 0
  const m = c.omegaM
  const l = omegaLambda(c)
  const integrand = (x: number) => {
    const x4 = (x * x) ** 2
    const x12 = x4 * x4 * x4
    return r > 0 ? (4 * x * x * x) / Math.sqrt(r + m * x4 + l * x12 * x4) : (4 * x) / Math.sqrt(m + l * x12)
  }
  const lower = fromA <= 0 ? 0 : fromA ** 0.25
  const upper = a ** 0.25
  return integrate(integrand, lower, upper, panelsFor(upper - lower))
}

/**
 * H₀ [η(∞) − η(1)] = ∫₀¹ du / √(Ω_r u⁴ + Ω_m u³ + Ω_Λ) with u = 1/a: the conformal time still to
 * come. Infinite without a cosmological constant, where no event horizon exists.
 */
export function futureConformalTime(c: Cosmology) {
  const l = omegaLambda(c)
  if (l <= 0) return Infinity
  const r = c.omegaR ?? 0
  const m = c.omegaM
  return integrate(u => 1 / Math.sqrt(r * u ** 4 + m * u * u * u + l), 0, 1, 96)
}

/** H₀ t(a) by quadrature: ∫₀ᵃ a′ da′ / √(Ω_r + Ω_m a′ + Ω_Λ a′⁴), again with a = x⁴. */
export function cosmicTimeQuadrature(a: number, c: Cosmology) {
  if (a <= 0) return 0
  const r = c.omegaR ?? 0
  const m = c.omegaM
  const l = omegaLambda(c)
  const upper = a ** 0.25
  return integrate(x => {
    const x4 = (x * x) ** 2
    const x12 = x4 * x4 * x4
    return r > 0 ? (4 * x4 * x * x * x) / Math.sqrt(r + m * x4 + l * x12 * x4) : (4 * x4 * x) / Math.sqrt(m + l * x12)
  }, 0, upper, panelsFor(upper))
}

/**
 * H₀ t(a). Without radiation the integral closes:
 * H₀ t = 2 asinh(√(Ω_Λ/Ω_m) a^{3/2}) / (3 √Ω_Λ), and 2 a^{3/2} / (3 √Ω_m) when Ω_Λ = 0.
 */
export function cosmicTime(a: number, c: Cosmology) {
  if (a <= 0) return 0
  if ((c.omegaR ?? 0) > 0) return cosmicTimeQuadrature(a, c)
  const l = omegaLambda(c)
  if (l <= 0) return (2 * a ** 1.5) / (3 * Math.sqrt(c.omegaM))
  return (2 * Math.asinh(Math.sqrt(l / c.omegaM) * a ** 1.5)) / (3 * Math.sqrt(l))
}

/** Inverse of the radiation-free closed form: a(τ) with τ = H₀ t. */
export function scaleFactorAt(tau: number, c: Cosmology) {
  if (tau <= 0) return 0
  const l = omegaLambda(c)
  if (l <= 0) return (1.5 * Math.sqrt(c.omegaM) * tau) ** (2 / 3)
  return Math.cbrt(c.omegaM / l) * Math.sinh(1.5 * Math.sqrt(l) * tau) ** (2 / 3)
}

/** Comoving distance today to redshift z in units of c/H₀: H₀ [η(1) − η(1/(1+z))]. */
export function comovingDistance(z: number, c: Cosmology) {
  if (z <= 0) return 0
  return conformalTime(1, c, 1 / (1 + z))
}

/** Bisection for a root of a function that changes sign once on [lo, hi]. */
export function bisect(fn: (x: number) => number, lo: number, hi: number, iterations = 60) {
  let low = lo
  let high = hi
  const lowPositive = fn(low) > 0
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (low + high)
    if ((fn(mid) > 0) === lowPositive) low = mid
    else high = mid
  }
  return 0.5 * (low + high)
}

export type TurnPoint = {
  /** Redshift of the widest ring of the past light cone. */
  z: number
  a: number
  tGyr: number
  /** Proper radius of the cone there, equal to the Hubble radius c/H at that epoch. */
  properGly: number
  comovingGly: number
}

export type HorizonSummary = {
  cosmology: Cosmology
  omegaL: number
  /** 1/H₀ in Gyr, and c/H₀ in Gly. */
  hubbleTimeGyr: number
  hubbleRadiusGly: number
  ageGyr: number
  /** Proper (and, today, comoving) radius of the particle horizon. */
  particleHorizonGly: number
  /** Radius of the event horizon today; null when Ω_Λ = 0. */
  eventHorizonGly: number | null
  /** Comoving radius the particle horizon approaches as t → ∞; null when Ω_Λ = 0. */
  finalParticleHorizonGly: number | null
  /** Hubble radius as t → ∞, c/(H₀ √Ω_Λ); null when Ω_Λ = 0. */
  finalHubbleRadiusGly: number | null
  /** Galaxies beyond this redshift recede faster than light today. */
  zLuminalNow: number
  turn: TurnPoint
  /** Redshift of a galaxy sitting on the event horizon today; null when none qualifies. */
  zEventHorizonNow: number | null
  /** Onset of acceleration ä = 0; null when Ω_Λ = 0 or it lies in the future. */
  acceleration: { a: number; z: number; tGyr: number } | null
  /** Largest comoving Hubble radius c/ȧ, reached at the onset of acceleration; null when Ω_Λ = 0. */
  maxComovingHubbleGly: number | null
  /** Galaxies beyond this redshift have receded faster than light at every epoch; null when Ω_Λ = 0. */
  zAlwaysSuperluminal: number | null
  /** H₀ η(1), kept so that galaxy and slice lookups need one quadrature each. */
  eta1: number
  /** H₀ [η(∞) − η(1)]; Infinity when Ω_Λ = 0. */
  etaFuture: number
}

const summaryCache = new Map<string, HorizonSummary>()
const keyOf = (c: Cosmology) => `${c.omegaM}|${c.h0}|${c.omegaR ?? 0}`
const remember = <T>(cache: Map<string, T>, key: string, value: T, limit: number) => {
  if (cache.size >= limit) cache.delete(cache.keys().next().value as string)
  cache.set(key, value)
  return value
}

/** Scale factor at which today's comoving distance equals `target` (units of c/H₀). */
function scaleFactorAtDistance(target: number, c: Cosmology, eta1: number) {
  return bisect(a => eta1 - conformalTime(a, c) - target, 1e-9, 1)
}

export function horizonSummary(cosmology: Cosmology): HorizonSummary {
  const key = keyOf(cosmology)
  const hit = summaryCache.get(key)
  if (hit) return hit
  const c = cosmology
  const dh = hubbleTimeGyr(c.h0)
  const omegaL = omegaLambda(c)
  const eta1 = conformalTime(1, c)
  const etaFuture = futureConformalTime(c)
  const hasHorizon = Number.isFinite(etaFuture)

  // Recession at c today: χ = c/H₀.
  const aLuminal = scaleFactorAtDistance(1, c, eta1)
  // Widest ring: the cone's comoving radius equals the comoving Hubble radius 1/ȧ.
  const aTurn = bisect(a => (eta1 - conformalTime(a, c)) * scaleFactorRate(a, c) - 1, 1e-9, 1)
  const chiTurn = eta1 - conformalTime(aTurn, c)

  const aAccel = omegaL > 0 ? Math.cbrt(c.omegaM / (2 * omegaL)) : null
  const minRate = aAccel === null ? null : scaleFactorRate(aAccel, c)
  const maxComovingHubble = minRate === null ? null : 1 / minRate

  const summary: HorizonSummary = {
    cosmology: c,
    omegaL,
    hubbleTimeGyr: dh,
    hubbleRadiusGly: dh,
    ageGyr: dh * cosmicTime(1, c),
    particleHorizonGly: dh * eta1,
    eventHorizonGly: hasHorizon ? dh * etaFuture : null,
    finalParticleHorizonGly: hasHorizon ? dh * (eta1 + etaFuture) : null,
    finalHubbleRadiusGly: omegaL > 0 ? dh / Math.sqrt(omegaL) : null,
    zLuminalNow: 1 / aLuminal - 1,
    turn: {
      z: 1 / aTurn - 1,
      a: aTurn,
      tGyr: dh * cosmicTime(aTurn, c),
      properGly: dh * aTurn * chiTurn,
      comovingGly: dh * chiTurn,
    },
    zEventHorizonNow: hasHorizon && etaFuture < eta1 ? 1 / scaleFactorAtDistance(etaFuture, c, eta1) - 1 : null,
    acceleration: aAccel !== null && aAccel < 1
      ? { a: aAccel, z: 1 / aAccel - 1, tGyr: dh * cosmicTime(aAccel, c) }
      : null,
    maxComovingHubbleGly: maxComovingHubble === null ? null : dh * maxComovingHubble,
    zAlwaysSuperluminal: maxComovingHubble !== null && maxComovingHubble < eta1
      ? 1 / scaleFactorAtDistance(maxComovingHubble, c, eta1) - 1
      : null,
    eta1,
    etaFuture,
  }
  return remember(summaryCache, key, summary, 48)
}

export type GalaxyState = {
  z: number
  /** Scale factor when the light we see left it. */
  a: number
  tEmitGyr: number
  lookbackGyr: number
  /** Proper distance today, which is also its comoving coordinate. */
  comovingGly: number
  /** Proper distance when the light left. */
  emitGly: number
  /** Recession speed H D in units of c, when the light left and today. */
  vEmit: number
  vNow: number
  /** Hubble radius c/H when the light left. */
  hubbleAtEmitGly: number
  /** True when light it emits today can never reach us. */
  beyondEventHorizon: boolean
  /** Widest proper distance its light reached on the way; the emission distance when it only ever approached. */
  lightMaxGly: number
  /** True when the light first receded: it was emitted outside the Hubble sphere. */
  lightReceded: boolean
}

/** The comoving galaxy whose light arrives today with redshift z. */
export function galaxyAt(z: number, c: Cosmology): GalaxyState {
  const summary = horizonSummary(c)
  const dh = summary.hubbleTimeGyr
  const a = 1 / (1 + z)
  const chi = summary.eta1 - conformalTime(a, c)
  const tEmit = dh * cosmicTime(a, c)
  const vEmit = chi * scaleFactorRate(a, c)
  const lightReceded = z > summary.turn.z
  return {
    z,
    a,
    tEmitGyr: tEmit,
    lookbackGyr: summary.ageGyr - tEmit,
    comovingGly: dh * chi,
    emitGly: dh * a * chi,
    vEmit,
    vNow: chi,
    hubbleAtEmitGly: dh / expansionRate(a, c),
    beyondEventHorizon: summary.eventHorizonGly !== null && dh * chi > summary.eventHorizonGly,
    lightMaxGly: lightReceded ? summary.turn.properGly : dh * a * chi,
    lightReceded,
  }
}

/**
 * Cosmic time of the timeline slice. The first half of the timeline runs from the Big Bang to the
 * widest ring of the cone and the second half from there to today, so the midpoint is always the
 * epoch at which the incoming light stands still.
 */
export function sliceTimeGyr(fraction: number, summary: HorizonSummary) {
  const f = Math.min(1, Math.max(0, fraction))
  const turn = summary.turn.tGyr
  if (f >= 1) return summary.ageGyr
  return f <= START_FRACTION
    ? (f / START_FRACTION) * turn
    : turn + ((f - START_FRACTION) / (1 - START_FRACTION)) * (summary.ageGyr - turn)
}

export type SliceState = {
  fraction: number
  tGyr: number
  a: number
  /** Redshift of light arriving today that was on this slice; Infinity at the Big Bang. */
  z: number
  /** Comoving radii on the slice, Gly. Multiply by `a` for proper radii. */
  coneChi: number
  hubbleChi: number
  particleChi: number
  eventChi: number | null
  /** dD/dt of the incoming light in units of c: positive while it recedes. Infinity at t = 0. */
  lightDrift: number
}

/** Radii of every surface at one cosmic time (t ≤ today for the cone). */
export function sliceAt(tGyr: number, c: Cosmology, fraction = NaN): SliceState {
  const summary = horizonSummary(c)
  const dh = summary.hubbleTimeGyr
  const a = tGyr === summary.ageGyr ? 1 : scaleFactorAt(tGyr / dh, c)
  const eta = conformalTime(a, c)
  const rate = scaleFactorRate(a, c)
  const coneChi = Math.max(0, summary.eta1 - eta)
  return {
    fraction,
    tGyr,
    a,
    z: a > 0 ? 1 / a - 1 : Infinity,
    coneChi: dh * coneChi,
    hubbleChi: a > 0 ? dh / rate : 0,
    particleChi: dh * eta,
    eventChi: Number.isFinite(summary.etaFuture) ? dh * (summary.eta1 + summary.etaFuture - eta) : null,
    lightDrift: a > 0 ? coneChi * rate - 1 : Infinity,
  }
}

export type HorizonSample = {
  tGyr: number
  a: number
  /** Comoving radii in Gly; `coneChi` is null after today and `eventChi` is null when Ω_Λ = 0. */
  particleChi: number
  hubbleChi: number
  eventChi: number | null
  coneChi: number | null
}

const sampleCache = new Map<string, HorizonSample[]>()

/**
 * The four curves sampled from the Big Bang to the end of the drawn window. Samples are quadratic
 * in time so the t^{2/3} start of every proper radius is resolved, and the widest ring and today
 * are sample points exactly.
 */
export function horizonSamples(c: Cosmology, count = 72): HorizonSample[] {
  const key = `${keyOf(c)}|${count}`
  const hit = sampleCache.get(key)
  if (hit) return hit
  const summary = horizonSummary(c)
  const dh = summary.hubbleTimeGyr
  const times = Array.from({ length: count + 1 }, (_, i) => TIME_WINDOW_GYR * (i / count) ** 2)
  for (const special of [summary.turn.tGyr, summary.ageGyr]) {
    if (special >= TIME_WINDOW_GYR) continue
    const at = times.findIndex(t => t >= special)
    // Move the nearer neighbour onto the special epoch so the grid stays strictly increasing.
    const near = at > 0 && special - times[at - 1] < times[at] - special ? at - 1 : at
    times[Math.max(1, near)] = special
  }
  const hasHorizon = Number.isFinite(summary.etaFuture)
  let eta = 0
  let previousA = 0
  const samples = times.map(tGyr => {
    const isToday = tGyr === summary.ageGyr
    const a = isToday ? 1 : scaleFactorAt(tGyr / dh, c)
    eta += a > previousA ? conformalTime(a, c, previousA) : 0
    previousA = a
    const stepEta = isToday ? summary.eta1 : eta
    return {
      tGyr,
      a,
      particleChi: dh * stepEta,
      hubbleChi: a > 0 ? dh / scaleFactorRate(a, c) : 0,
      eventChi: hasHorizon ? dh * (summary.eta1 + summary.etaFuture - stepEta) : null,
      coneChi: tGyr <= summary.ageGyr ? dh * Math.max(0, summary.eta1 - stepEta) : null,
    }
  })
  return remember(sampleCache, key, samples, 48)
}

/** Radius in Gly against cosmic time in Gyr, in one coordinate choice. */
export type Profile = { t: number; r: number }[]
export type CurveKey = 'cone' | 'hubble' | 'event' | 'particle'

const chiOf = (sample: HorizonSample, key: CurveKey) =>
  key === 'cone' ? sample.coneChi : key === 'hubble' ? sample.hubbleChi : key === 'event' ? sample.eventChi : sample.particleChi

/** One curve of the diagram as radius against cosmic time in the chosen coordinates. */
export function profileOf(samples: HorizonSample[], key: CurveKey, frame: HorizonFrame): Profile {
  const profile: Profile = []
  for (const sample of samples) {
    const chi = chiOf(sample, key)
    if (chi === null) continue
    profile.push({ t: sample.tGyr, r: frame === 1 ? chi : sample.a * chi })
  }
  return profile
}

/** Split a profile into the stretches that lie inside the clip radius, ending each exactly on it. */
export function clipRuns(profile: Profile, clip: number): Profile[] {
  const runs: Profile[] = []
  let run: Profile = []
  for (let i = 0; i < profile.length; i++) {
    const here = profile[i]
    const before = profile[i - 1]
    if (before && (before.r <= clip) !== (here.r <= clip)) {
      const u = (clip - before.r) / (here.r - before.r)
      const edge = { t: before.t + u * (here.t - before.t), r: clip }
      if (here.r <= clip) run = [edge]
      else { run.push(edge); runs.push(run); run = [] }
    }
    if (here.r <= clip) run.push(here)
  }
  if (run.length > 1) runs.push(run)
  return runs.filter(item => item.length > 1)
}

/** Radius of a profile at a given time by linear interpolation; null outside its span. */
export function radiusAt(profile: Profile, t: number): number | null {
  if (!profile.length || t < profile[0].t || t > profile[profile.length - 1].t) return null
  for (let i = 1; i < profile.length; i++) {
    if (t <= profile[i].t) {
      const a = profile[i - 1]
      const b = profile[i]
      const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t)
      return a.r + u * (b.r - a.r)
    }
  }
  return profile[profile.length - 1].r
}

export type RedshiftTick = { z: number; tGyr: number; a: number; coneChi: number }

const tickCache = new Map<string, RedshiftTick[]>()

/** Where the labelled redshifts sit on the past light cone. */
export function redshiftTicks(c: Cosmology): RedshiftTick[] {
  const key = keyOf(c)
  const hit = tickCache.get(key)
  if (hit) return hit
  const summary = horizonSummary(c)
  const ticks = REDSHIFT_TICKS.map(z => {
    const a = 1 / (1 + z)
    return {
      z,
      a,
      tGyr: summary.hubbleTimeGyr * cosmicTime(a, c),
      coneChi: summary.hubbleTimeGyr * (summary.eta1 - conformalTime(a, c)),
    }
  })
  return remember(tickCache, key, ticks, 48)
}

export type VelocityPoint = { z: number; vNow: number; vEmit: number }

const velocityCache = new Map<string, VelocityPoint[]>()

/** Recession speed today and at emission against redshift, log-spaced in 1 + z. */
export function velocityCurve(c: Cosmology, zMin: number, zMax: number, count = 64): VelocityPoint[] {
  const key = `${keyOf(c)}|${zMin}|${zMax}|${count}`
  const hit = velocityCache.get(key)
  if (hit) return hit
  const eta1 = horizonSummary(c).eta1
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const z = zMin * (zMax / zMin) ** (i / count)
    const a = 1 / (1 + z)
    const chi = eta1 - conformalTime(a, c)
    return { z, vNow: chi, vEmit: chi * scaleFactorRate(a, c) }
  })
  return remember(velocityCache, key, points, 48)
}

export type HorizonState = {
  controls: HorizonControls
  cosmology: Cosmology
  summary: HorizonSummary
  galaxy: GalaxyState
  slice: SliceState
  samples: HorizonSample[]
  ticks: RedshiftTick[]
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Everything the lesson, the readouts and the plate need for one set of controls. */
export function horizonState(controls: HorizonControls, fraction: number): HorizonState {
  const clean: HorizonControls = {
    omegaM: clamp(Number.isFinite(controls.omegaM) ? controls.omegaM : PLANCK_2018.omegaM, 0.05, 1),
    h0: clamp(Number.isFinite(controls.h0) ? controls.h0 : PLANCK_2018.h0, 40, 100),
    redshift: clamp(Number.isFinite(controls.redshift) ? controls.redshift : 3, 0.01, 1200),
    frame: controls.frame === 1 ? 1 : 0,
  }
  const cosmology: Cosmology = { omegaM: clean.omegaM, h0: clean.h0 }
  const summary = horizonSummary(cosmology)
  const f = clamp(Number.isFinite(fraction) ? fraction : START_FRACTION, 0, 1)
  return {
    controls: clean,
    cosmology,
    summary,
    galaxy: galaxyAt(clean.redshift, cosmology),
    slice: sliceAt(sliceTimeGyr(f, summary), cosmology, f),
    samples: horizonSamples(cosmology),
    ticks: redshiftTicks(cosmology),
  }
}
