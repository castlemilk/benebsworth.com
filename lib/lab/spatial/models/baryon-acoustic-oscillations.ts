/**
 * Early-universe baryon-photon acoustic physics, comoving sound horizon and spherical Green's-function pulse.
 *
 * Conventions and units.
 * - Comoving distances (sound horizon r_s, conformal time η, Silk damping length r_Silk, shell radius r) are
 *   in megaparsecs (Mpc). 1 Mpc = 3.26156378 × 10⁶ light-years.
 * - Speed of light c = 299 792.458 km s⁻¹; Hubble parameter H(a) = 100 h E(a) in km s⁻¹ Mpc⁻¹, so
 *   c / (100 km s⁻¹ Mpc⁻¹) = 2997.92458 Mpc.
 * - Physical densities are ω_X = Ω_X h² (dimensionless). CMB temperature T_CMB = 2.7255 K gives
 *   ω_γ = 2.469 × 10⁻⁵; with N_eff = 3.044 neutrino species, ω_r = ω_γ (1 + 0.2271 N_eff) = 4.1758 × 10⁻⁵.
 * - Flat ΛCDM background fixes h = 0.6736 (Planck 2018), with ω_Λ = h² − ω_m − ω_r > 0 across ω_m ∈ [0.08, 0.24].
 * - Baryon-to-photon momentum-density ratio: R_b(a) = (3 ρ_b)/(4 ρ_γ) = (3 ω_b)/(4 ω_γ) · a, where a = 1/(1 + z).
 * - Acoustic sound speed: c_s(a) = c / √(3(1 + R_b(a))).
 * - Comoving sound horizon: r_s(z) = ∫₀^{1/(1+z)} c_s(a) / (a² H(a)) da, evaluated by composite 16-point
 *   Gauss-Legendre quadrature in u = √a.
 * - Baryon drag epoch z_drag = 1059.9 (Planck 2018) is held fixed when scanning ω_b and ω_m so the baryon
 *   inertia effect on c_s(a) separates cleanly from the Hubble-rate effect of ω_m.
 * - Radial overdensity profiles report fractional mass per comoving radius, P_X(r) = 4π r² δ_X(r) (units Mpc⁻¹),
 *   following Eisenstein, Seo & White (2007), normalized so ∫₀^∞ P_DM(r) dr = ∫₀^∞ P_b(r) dr = 1 and adiabatic
 *   photon weight ∫₀^∞ P_γ(r) dr = 4/3 before decoupling.
 */

export const C_KM_S = 299792.458
export const C_OVER_H100_MPC = C_KM_S / 100
export const T_CMB_K = 2.7255
export const OMEGA_GAMMA_H2 = 2.469e-5
export const N_EFF = 3.044
export const NEUTRINO_FACTOR = 0.2271
export const OMEGA_RAD_H2 = OMEGA_GAMMA_H2 * (1 + NEUTRINO_FACTOR * N_EFF)

/** Planck 2018 TT,TE,EE+lowE+lensing baseline parameters. */
export const PLANCK_H = 0.6736
export const PLANCK_OMEGA_B = 0.02237
export const PLANCK_OMEGA_C = 0.1200
export const PLANCK_OMEGA_M = PLANCK_OMEGA_B + PLANCK_OMEGA_C
export const Z_DRAG = 1059.9
export const A_DRAG = 1 / (1 + Z_DRAG)

/** Slider defaults rounded to exact control steps (r_s differs from exact Planck by 0.03 Mpc). */
export const DEFAULT_OMEGA_B = 0.0224
export const DEFAULT_OMEGA_M = 0.1424
export const Z_MAX = 1e5
export const Z_EQ_DEFAULT = DEFAULT_OMEGA_M / OMEGA_RAD_H2 - 1

export const MPC_TO_MLY = 3.26156378
const MPC_TO_KM = 3.085677581491367e19
const JULIAN_YEAR_S = 365.25 * 86400

/** Initial acoustic impulse width σ₀ (Mpc), dark-matter potential well width σ_DM (Mpc) and radial plot extent. */
export const SIGMA_CORE_MPC = 4.5
export const SIGMA_DM_MPC = 8.0
export const PROFILE_MAX_R_MPC = 220

/** Named timeline fractions: plasma → equality → decoupling freeze (entry) → photon release → today. */
export const DECOUPLING_FRACTION = 0.65
export const PHOTON_EXIT_FRACTION = 0.80
const Z_PHOTON_EXIT = 550
/** Exact fraction of z_eq on the single unbroken log10(1+z) ramp from z = 10⁵ to z_drag = 1059.9. */
export const EQUALITY_FRACTION = DECOUPLING_FRACTION
  * (Math.log10(1 + Z_MAX) - Math.log10(1 + Z_EQ_DEFAULT))
  / (Math.log10(1 + Z_MAX) - Math.log10(1 + Z_DRAG))

/** 16-point Gauss-Legendre nodes and weights on [−1, 1] (exact for polynomials up to degree 31). */
const GL16: readonly [number, number][] = [
  [-0.9894009349916499, 0.027152459411754096],
  [-0.9445750230732326, 0.06225352393864789],
  [-0.8656312023878318, 0.09515851168249279],
  [-0.755404408355003, 0.12462897125553388],
  [-0.6178762444026438, 0.14959598881657674],
  [-0.4580167776572274, 0.16915651939500254],
  [-0.2816035507792589, 0.18260341504492358],
  [-0.0950125098376374, 0.1894506104550685],
  [0.0950125098376374, 0.1894506104550685],
  [0.2816035507792589, 0.18260341504492358],
  [0.4580167776572274, 0.16915651939500254],
  [0.6178762444026438, 0.14959598881657674],
  [0.755404408355003, 0.12462897125553388],
  [0.8656312023878318, 0.09515851168249279],
  [0.9445750230732326, 0.06225352393864789],
  [0.9894009349916499, 0.027152459411754096],
]

function gl16(fn: (x: number) => number, a: number, b: number): number {
  const mid = 0.5 * (a + b)
  const half = 0.5 * (b - a)
  let sum = 0
  for (let i = 0; i < GL16.length; i++) sum += GL16[i][1] * fn(mid + half * GL16[i][0])
  return half * sum
}

/**
 * Integrate ∫₀^{aMax} fn(a) da using u = √a split at a_eq and at a = 0.05 (where Λ enters),
 * giving machine-precision accuracy from radiation domination through Λ domination.
 */
function integrateScaleFactor(fn: (a: number) => number, aMax: number, aEq: number): number {
  if (aMax <= 0) return 0
  const uMax = Math.sqrt(aMax)
  const g = (u: number) => 2 * u * fn(u * u)
  const knots = [0]
  const uEq = Math.sqrt(Math.max(1e-12, aEq))
  if (uEq < uMax) knots.push(uEq)
  const uLambda = Math.sqrt(0.05)
  if (uLambda < uMax && uLambda > uEq * 1.1) knots.push(uLambda)
  knots.push(uMax)
  let total = 0
  for (let i = 0; i < knots.length - 1; i++) total += gl16(g, knots[i], knots[i + 1])
  return total
}

/** Flat-universe dark energy density ω_Λ = h² − ω_m − ω_r. */
export const omegaLambdaH2 = (omegaM: number, h = PLANCK_H) => Math.max(0, h * h - omegaM - OMEGA_RAD_H2)

/** Matter-radiation equality scale factor a_eq = ω_r / ω_m and redshift z_eq = ω_m / ω_r − 1. */
export const equalityScaleFactor = (omegaM: number) => OMEGA_RAD_H2 / omegaM
export const equalityRedshift = (omegaM: number) => omegaM / OMEGA_RAD_H2 - 1

/** Baryon-to-photon momentum density ratio R_b(a) = (3 ω_b)/(4 ω_γ) · a. */
export const baryonLoading = (omegaB: number, a: number) => ((3 * omegaB) / (4 * OMEGA_GAMMA_H2)) * a

/** Baryon-photon plasma sound speed as a fraction of c: c_s(a)/c = 1 / √(3(1 + R_b(a))). */
export const soundSpeedOverC = (omegaB: number, a: number) => 1 / Math.sqrt(3 * (1 + baryonLoading(omegaB, a)))

/** Hubble expansion rate H(a) in km s⁻¹ Mpc⁻¹ for flat ΛCDM with radiation. */
export function hubbleRate(omegaM: number, a: number, h = PLANCK_H): number {
  const ol = omegaLambdaH2(omegaM, h)
  const a2 = a * a
  return 100 * Math.sqrt(OMEGA_RAD_H2 / (a2 * a2) + omegaM / (a2 * a) + ol)
}

/**
 * Comoving sound horizon r_s(z) in Mpc by composite 16-point Gauss-Legendre quadrature:
 * r_s(z) = ∫₀^{1/(1+z)} c_s(a) / (a² H(a)) da.
 */
export function soundHorizonMpc(omegaB: number, omegaM: number, z: number, h = PLANCK_H): number {
  const aMax = 1 / (1 + Math.max(0, z))
  const ol = omegaLambdaH2(omegaM, h)
  const r1 = (3 * omegaB) / (4 * OMEGA_GAMMA_H2)
  return integrateScaleFactor(
    a => C_OVER_H100_MPC / (Math.sqrt(3 * (1 + r1 * a)) * Math.sqrt(OMEGA_RAD_H2 + omegaM * a + ol * a * a * a * a)),
    aMax,
    equalityScaleFactor(omegaM),
  )
}

/**
 * Exact closed-form sound horizon neglecting Ω_Λ (Eisenstein & Hu 1998, Eq. 6), in Mpc.
 * Accurate to ~10⁻⁸ Mpc at z_drag where Ω_Λ a⁴ / (Ω_m a) ~ 10⁻⁹.
 */
export function soundHorizonAnalyticMpc(omegaB: number, omegaM: number, z: number): number {
  const a = 1 / (1 + Math.max(0, z))
  if (omegaB <= 1e-12) return naiveSoundHorizonMpc(omegaM, z)
  const r1 = (3 * omegaB) / (4 * OMEGA_GAMMA_H2)
  const r = r1 * a
  const rEq = r1 * equalityScaleFactor(omegaM)
  return (C_OVER_H100_MPC / Math.sqrt(3)) * (2 / Math.sqrt(r1 * omegaM))
    * Math.log((Math.sqrt(1 + r) + Math.sqrt(r + rEq)) / (1 + Math.sqrt(rEq)))
}

/** Naive baryon-free relativistic sound horizon (c_s = c/√3, R_b = 0), in Mpc. */
export function naiveSoundHorizonMpc(omegaM: number, z: number, h = PLANCK_H): number {
  const aMax = 1 / (1 + Math.max(0, z))
  const ol = omegaLambdaH2(omegaM, h)
  if (ol === 0 || z > 20) {
    // Exact analytical form when Λ is negligible: 2c / (100 √(3 ω_m)) · (√(ω_r + ω_m a) − √ω_r).
    if (ol === 0) return (2 * C_OVER_H100_MPC / (Math.sqrt(3) * omegaM)) * (Math.sqrt(OMEGA_RAD_H2 + omegaM * aMax) - Math.sqrt(OMEGA_RAD_H2))
  }
  return integrateScaleFactor(
    a => C_OVER_H100_MPC / (Math.sqrt(3) * Math.sqrt(OMEGA_RAD_H2 + omegaM * a + ol * a * a * a * a)),
    aMax,
    equalityScaleFactor(omegaM),
  )
}

/** Comoving conformal time (particle horizon) η(z) = ∫₀^{1/(1+z)} c / (a² H(a)) da in Mpc. */
export function conformalTimeMpc(omegaM: number, z: number, h = PLANCK_H): number {
  const aMax = 1 / (1 + Math.max(0, z))
  const ol = omegaLambdaH2(omegaM, h)
  return integrateScaleFactor(
    a => C_OVER_H100_MPC / Math.sqrt(OMEGA_RAD_H2 + omegaM * a + ol * a * a * a * a),
    aMax,
    equalityScaleFactor(omegaM),
  )
}

/** Proper cosmic age t(z) = ∫₀^{1/(1+z)} da / (a H(a)) in Julian years. */
export function cosmicTimeYr(omegaM: number, z: number, h = PLANCK_H): number {
  const aMax = 1 / (1 + Math.max(0, z))
  const ol = omegaLambdaH2(omegaM, h)
  const mpcPerKmS = integrateScaleFactor(
    a => (a / 100) / Math.sqrt(OMEGA_RAD_H2 + omegaM * a + ol * a * a * a * a),
    aMax,
    equalityScaleFactor(omegaM),
  )
  return mpcPerKmS * (MPC_TO_KM / JULIAN_YEAR_S)
}

/**
 * Comoving Silk photon-diffusion damping length r_Silk = 1 / k_Silk at decoupling (Mpc),
 * from Eisenstein & Hu (1998) Eq. (4): k_Silk = 1.6 ω_b^{0.52} ω_m^{0.73} [1 + (10.4 ω_m)^{−0.95}] Mpc⁻¹.
 */
export function silkDampingScaleMpc(omegaB: number, omegaM: number): number {
  const kSilk = 1.6 * Math.pow(omegaB, 0.52) * Math.pow(omegaM, 0.73) * (1 + Math.pow(10.4 * omegaM, -0.95))
  return 1 / kSilk
}

/**
 * Linear cold-matter growth factor D(a) solved by RK4 on x = ln a from deep radiation domination:
 *   D'' + (2 + d ln H / dx) D' − (3/2) Ω_m(a) D = 0,
 * initialized on the exact Meszaros growing mode D(a) = 1 + (3/2)(a / a_eq).
 */
export function linearGrowthFactor(omegaM: number, aTarget: number, h = PLANCK_H, omegaLambdaOverride?: number): number {
  const ol = omegaLambdaOverride ?? omegaLambdaH2(omegaM, h)
  const aEq = equalityScaleFactor(omegaM)
  const a0 = Math.min(aTarget, aEq * 1e-3)
  const x0 = Math.log(a0)
  const x1 = Math.log(aTarget)
  if (x1 <= x0) return 1 + 1.5 * (aTarget / aEq)
  const steps = Math.max(40, Math.ceil((x1 - x0) * 16))
  const dx = (x1 - x0) / steps
  const deriv = (x: number, d: number, v: number): [number, number] => {
    const a = Math.exp(x)
    const a2 = a * a
    const rad = OMEGA_RAD_H2 / (a2 * a2)
    const mat = omegaM / (a2 * a)
    const tot = rad + mat + ol
    const dlnH = (-2 * rad - 1.5 * mat) / tot
    return [v, -(2 + dlnH) * v + 1.5 * (mat / tot) * d]
  }
  let x = x0
  let d = 1 + 1.5 * (a0 / aEq)
  let v = 1.5 * (a0 / aEq)
  for (let i = 0; i < steps; i++) {
    const [k1d, k1v] = deriv(x, d, v)
    const [k2d, k2v] = deriv(x + 0.5 * dx, d + 0.5 * dx * k1d, v + 0.5 * dx * k1v)
    const [k3d, k3v] = deriv(x + 0.5 * dx, d + 0.5 * dx * k2d, v + 0.5 * dx * k2v)
    const [k4d, k4v] = deriv(x + dx, d + dx * k3d, v + dx * k3v)
    d += (dx / 6) * (k1d + 2 * k2d + 2 * k3d + k4d)
    v += (dx / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
    x += dx
  }
  return d
}

const TIMELINE_KNOTS: readonly { f: number; log1pZ: number }[] = [
  { f: 0, log1pZ: Math.log10(1 + Z_MAX) },
  { f: DECOUPLING_FRACTION, log1pZ: Math.log10(1 + Z_DRAG) },
  { f: PHOTON_EXIT_FRACTION, log1pZ: Math.log10(1 + Z_PHOTON_EXIT) },
  { f: 1, log1pZ: 0 },
]

/** Strictly decreasing piecewise-log mapping from timeline fraction f ∈ [0, 1] to redshift z ∈ [0, 10⁵]. */
export function redshiftOfFraction(fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  if (f <= 0) return Z_MAX
  if (f >= 1) return 0
  for (let i = 0; i < TIMELINE_KNOTS.length - 1; i++) {
    const lo = TIMELINE_KNOTS[i]
    const hi = TIMELINE_KNOTS[i + 1]
    if (f <= hi.f) {
      const t = (f - lo.f) / (hi.f - lo.f)
      const log1pZ = lo.log1pZ + t * (hi.log1pZ - lo.log1pZ)
      return Math.max(0, Math.pow(10, log1pZ) - 1)
    }
  }
  return 0
}

/** Inverse of redshiftOfFraction: maps redshift z ∈ [0, 10⁵] back to timeline fraction f ∈ [0, 1]. */
export function fractionOfRedshift(z: number): number {
  const log1pZ = Math.log10(1 + Math.max(0, z))
  if (log1pZ >= TIMELINE_KNOTS[0].log1pZ) return 0
  if (log1pZ <= 0) return 1
  for (let i = 0; i < TIMELINE_KNOTS.length - 1; i++) {
    const lo = TIMELINE_KNOTS[i]
    const hi = TIMELINE_KNOTS[i + 1]
    if (log1pZ >= hi.log1pZ) {
      const t = (lo.log1pZ - log1pZ) / (lo.log1pZ - hi.log1pZ)
      return lo.f + t * (hi.f - lo.f)
    }
  }
  return 1
}

/**
 * Exact 3D Gaussian-convolved spherical shell radial mass density P(r; r₀, σ) = 4π r² G_3D(r; r₀, σ) (Mpc⁻¹),
 * the inverse 3D Fourier transform of j₀(k r₀) exp(−k² σ² / 2).
 * Satisfies ∫₀^∞ P(r; r₀, σ) dr = 1 for all r₀ ≥ 0 and σ > 0.
 */
export function sphericalShellProfile(r: number, r0: number, sigma: number): number {
  if (r <= 0 || sigma <= 0) return 0
  const s2 = sigma * sigma
  const x = (r * r0) / s2
  const invSqrt2Pi = 1 / Math.sqrt(2 * Math.PI)
  if (x < 0.05) {
    // Overflow- and cancellation-free Taylor series for (e^{-(r-r0)²/2σ²} − e^{-(r+r0)²/2σ²}) / r0.
    const x2 = x * x
    const series = 1 + x2 / 6 + (x2 * x2) / 120
    return invSqrt2Pi * ((2 * r * r) / (sigma * s2)) * Math.exp(-(r * r + r0 * r0) / (2 * s2)) * series
  }
  const dMinus = (r - r0) / sigma
  const dPlus = (r + r0) / sigma
  return (invSqrt2Pi / sigma) * (r / r0) * (Math.exp(-0.5 * dMinus * dMinus) - Math.exp(-0.5 * dPlus * dPlus))
}

export type BaoControls = { omegaB: number; omegaM: number; silkDamping: number }

export type HorizonSample = { fraction: number; z: number; rsLoaded: number; rsNaive: number }
export type RadialSample = { r: number; dm: number; baryon: number; photon: number }

export type BaoBackground = {
  omegaB: number
  omegaM: number
  omegaC: number
  baryonFraction: number
  zEq: number
  zEqFraction: number
  rsDragMpc: number
  rsDragMly: number
  rsNaiveDragMpc: number
  rbDrag: number
  csDragOverC: number
  etaDragMpc: number
  growthDrag: number
  rSilkDragMpc: number
  horizonCurve: HorizonSample[]
}

export type BaoState = BaoBackground & {
  fraction: number
  z: number
  a: number
  cosmicTimeYr: number
  decoupled: boolean
  silkEnabled: boolean
  /** Comoving baryon shell radius (r_s(z) before z_drag, frozen at r_s(z_drag) after). */
  baryonRadiusMpc: number
  /** Comoving photon shell radius (equals r_s(z) before z_drag, then r_s(z_drag) + η(z) − η(z_drag)). */
  photonRadiusMpc: number
  /** Instantaneous R_b(z) (or R_b(z_drag) after decoupling). */
  rbActive: number
  /** Instantaneous c_s(z)/c (or c_s(z_drag)/c at freeze after decoupling). */
  csActiveOverC: number
  /** Active Silk diffusion length σ_D (Mpc): 0 when Silk damping is disabled. */
  silkWidthMpc: number
  /** Effective Gaussian width of the acoustic shell √(σ₀² + σ_D²) (Mpc). */
  shellSigmaMpc: number
  /** Post-decoupling linear growth ratio D(a) / D(a_drag) (1 for z ≥ z_drag). */
  growthRatio: number
  /** Exact two-fluid unmixed fraction α(a) = D(a_drag) / D(a) ∈ (0, 1] (1 at decoupling, → 0 today). */
  mixingAlpha: number
  /** Fraction of dark matter mass seeded into the secondary acoustic ring at r_s(z_drag): f_b (1 − α). */
  secondaryDmWeight: number
  /** Fraction of baryon mass that has fallen back into the central DM well: f_c (1 − α). */
  centralBaryonWeight: number
  /** Radial shell mass-density profiles P_X(r) = 4π r² δ_X(r) on r ∈ [0, 220] Mpc. */
  profiles: RadialSample[]
}

let cachedBg: { key: string; value: BaoBackground } | undefined
let cachedFrame: { key: string; value: BaoState } | undefined

export function baoBackground(omegaB: number, omegaM: number): BaoBackground {
  const key = `${omegaB.toFixed(6)}|${omegaM.toFixed(6)}`
  if (cachedBg?.key === key) return cachedBg.value
  const omegaC = Math.max(1e-6, omegaM - omegaB)
  const baryonFraction = omegaB / omegaM
  const zEq = equalityRedshift(omegaM)
  const rsDragMpc = soundHorizonMpc(omegaB, omegaM, Z_DRAG)
  const rsNaiveDragMpc = naiveSoundHorizonMpc(omegaM, Z_DRAG)
  const rbDrag = baryonLoading(omegaB, A_DRAG)
  const csDragOverC = soundSpeedOverC(omegaB, A_DRAG)
  const etaDragMpc = conformalTimeMpc(omegaM, Z_DRAG)
  const growthDrag = linearGrowthFactor(omegaM, A_DRAG)
  const rSilkDragMpc = silkDampingScaleMpc(omegaB, omegaM)

  const horizonCurve: HorizonSample[] = []
  const count = 48
  for (let i = 0; i <= count; i++) {
    const f = i / count
    const z = redshiftOfFraction(f)
    const rsLoaded = z >= Z_DRAG ? soundHorizonMpc(omegaB, omegaM, z) : rsDragMpc
    const rsNaive = z >= Z_DRAG ? naiveSoundHorizonMpc(omegaM, z) : rsNaiveDragMpc
    horizonCurve.push({ fraction: f, z, rsLoaded, rsNaive })
  }
  // Ensure the exact decoupling knot appears in the curve so the plateau corner is crisp.
  if (!horizonCurve.some(sample => Math.abs(sample.fraction - DECOUPLING_FRACTION) < 1e-6)) {
    horizonCurve.push({ fraction: DECOUPLING_FRACTION, z: Z_DRAG, rsLoaded: rsDragMpc, rsNaive: rsNaiveDragMpc })
    horizonCurve.sort((a, b) => a.fraction - b.fraction)
  }

  const value: BaoBackground = {
    omegaB,
    omegaM,
    omegaC,
    baryonFraction,
    zEq,
    zEqFraction: fractionOfRedshift(zEq),
    rsDragMpc,
    rsDragMly: rsDragMpc * MPC_TO_MLY,
    rsNaiveDragMpc,
    rbDrag,
    csDragOverC,
    etaDragMpc,
    growthDrag,
    rSilkDragMpc,
    horizonCurve,
  }
  cachedBg = { key, value }
  return value
}

/**
 * Full cached frame state for the BAO spatial Lab, readouts and linked SVG plate.
 * Before z_drag: dark matter sits at r = 0 while coupled baryons and photons travel together at r_s(z).
 * After z_drag: baryons freeze at r_s(z_drag), photons stream freely at r_s(z_drag) + η(z) − η(z_drag),
 * and two-fluid linear gravity mixes baryons and dark matter onto the shared matter profile.
 */
export function baoState(controls: BaoControls, fraction: number): BaoState {
  const f = Math.min(1, Math.max(0, fraction))
  const silkEnabled = controls.silkDamping >= 0.5
  const key = `${controls.omegaB.toFixed(6)}|${controls.omegaM.toFixed(6)}|${silkEnabled ? 1 : 0}|${f.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.value

  const bg = baoBackground(controls.omegaB, controls.omegaM)
  const z = redshiftOfFraction(f)
  const a = 1 / (1 + z)
  const decoupled = z < Z_DRAG - 1e-6
  const timeYr = cosmicTimeYr(controls.omegaM, z)

  const baryonRadiusMpc = decoupled ? bg.rsDragMpc : soundHorizonMpc(controls.omegaB, controls.omegaM, z)
  const etaNow = decoupled ? conformalTimeMpc(controls.omegaM, z) : bg.etaDragMpc
  const photonRadiusMpc = decoupled ? bg.rsDragMpc + Math.max(0, etaNow - bg.etaDragMpc) : baryonRadiusMpc

  const rbActive = decoupled ? bg.rbDrag : baryonLoading(controls.omegaB, a)
  const csActiveOverC = decoupled ? bg.csDragOverC : soundSpeedOverC(controls.omegaB, a)

  // Silk diffusion scale grows as (a / a_drag)^{5/4} before decoupling and freezes at z_drag.
  const silkFactor = decoupled ? 1 : Math.pow(Math.min(1, a / A_DRAG), 1.25)
  const silkWidthMpc = silkEnabled ? bg.rSilkDragMpc * silkFactor : 0
  const shellSigmaMpc = Math.hypot(SIGMA_CORE_MPC, silkWidthMpc)

  const growthRatio = decoupled ? linearGrowthFactor(controls.omegaM, a) / bg.growthDrag : 1
  const mixingAlpha = 1 / Math.max(1, growthRatio)
  const fc = 1 - bg.baryonFraction
  const fb = bg.baryonFraction
  const secondaryDmWeight = decoupled ? fb * (1 - mixingAlpha) : 0
  const centralBaryonWeight = decoupled ? fc * (1 - mixingAlpha) : 0

  // Free-streaming photons broaden and dilute geometrically after decoupling.
  const freeStreamMpc = Math.max(0, photonRadiusMpc - bg.rsDragMpc)
  const photonSigmaMpc = Math.hypot(shellSigmaMpc, 0.08 * freeStreamMpc)
  const photonAmplitude = decoupled ? (4 / 3) * (bg.rsDragMpc / Math.max(bg.rsDragMpc, photonRadiusMpc)) : 4 / 3

  const profiles: RadialSample[] = []
  const steps = 110
  for (let i = 0; i <= steps; i++) {
    const r = (PROFILE_MAX_R_MPC * i) / steps
    const pCore = sphericalShellProfile(r, 0, SIGMA_DM_MPC)
    const pShell = sphericalShellProfile(r, baryonRadiusMpc, shellSigmaMpc)
    const dm = (fc + fb * mixingAlpha) * pCore + secondaryDmWeight * pShell
    const baryon = centralBaryonWeight * pCore + (fb + fc * mixingAlpha) * pShell
    const photon = photonRadiusMpc <= PROFILE_MAX_R_MPC + 4 * photonSigmaMpc
      ? photonAmplitude * sphericalShellProfile(r, photonRadiusMpc, photonSigmaMpc)
      : 0
    profiles.push({ r, dm, baryon, photon })
  }

  const state: BaoState = {
    ...bg,
    fraction: f,
    z,
    a,
    cosmicTimeYr: timeYr,
    decoupled,
    silkEnabled,
    baryonRadiusMpc,
    photonRadiusMpc,
    rbActive,
    csActiveOverC,
    silkWidthMpc,
    shellSigmaMpc,
    growthRatio,
    mixingAlpha,
    secondaryDmWeight,
    centralBaryonWeight,
    profiles,
  }
  cachedFrame = { key, value: state }
  return state
}

/** Format proper cosmic age cleanly from kyr through Myr to Gyr. */
export function formatCosmicAge(years: number): string {
  if (years >= 1e9) return `${(years / 1e9).toFixed(2)} Gyr`
  if (years >= 1e6) return `${(years / 1e6).toFixed(2)} Myr`
  return `${(years / 1e3).toFixed(1)} kyr`
}

/** Format comoving distance in Mpc (switching to Gpc above 1000 Mpc). */
export function formatComovingDistance(mpc: number): string {
  if (mpc >= 1000) return `${(mpc / 1000).toFixed(2)} Gpc`
  return `${mpc.toFixed(1)} Mpc`
}
