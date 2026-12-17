/**
 * Exact Chandrasekhar (1935) relativistic electron-degeneracy white dwarf equilibrium model.
 *
 * Conventions and units.
 * - Physical constants follow CODATA 2018 / IAU 2015 SI values:
 *     m_e = 9.1093837015e-31 kg, c = 2.99792458e8 m/s, h = 6.62607015e-34 J·s,
 *     m_u = 1.66053906660e-27 kg, G = 6.67430e-11 m³ kg⁻¹ s⁻²,
 *     M_☉ = 1.98841e30 kg, R_⊕ = 6,371 km.
 * - Local electron Fermi momentum is parameterised by the dimensionless relativity parameter
 *     x = p_F / (m_e c) >= 0.
 * - Exact zero-temperature Fermi–Dirac equation of state:
 *     P(x) = A · f(x),   f(x) = x (2x² − 3) √(1 + x²) + 3 asinh(x),
 *     A = π m_e⁴ c⁵ / (3 h³) ≈ 6.002332e21 Pa,
 *     ρ(x) = B · x³,     B = (8π m_u μ_e / 3) (m_e c / h)³ ≈ 9.739322e8 · μ_e kg/m³.
 * - Mean molecular weight per electron μ_e = A/Z:
 *     μ_e = 2.0   for fully ionised ¹²C/¹⁶O or ⁴He (B ≈ 1.947864e9 kg/m³),
 *     μ_e = 2.154 for ⁵⁶Fe (56/26 ≈ 2.15385, B ≈ 2.097850e9 kg/m³).
 * - Chandrasekhar dimensionless variables:
 *     y_0 = √(1 + x_c²),  y(η) = √(1 + x(r)²) / y_0,  r = α η,  α = α_0 / y_0,
 *     α_0 = √(2A / (π G B²)),  M_0 = 4π B α_0³ = (4π / B²) (2A / (π G))^(3/2).
 * - Hydrostatic equilibrium reduces identically to the first-order dimensionless ODE system:
 *     dy/dη = −μ / η²,   dμ/dη = η² (y² − y_0⁻²)^(3/2),
 *   where μ(η) = −η² dy/dη = m(r) / M_0 is dimensionless enclosed mass, with y(0) = 1, μ(0) = 0,
 *   integrated outward to the surface y(η_1) = 1 / y_0 where x = 0, ρ = 0, P = 0.
 * - Non-relativistic limit (x_c → 0): n = 3/2 polytrope with P = (8A / 5B^(5/3)) ρ^(5/3),
 *     Γ_eff → 5/3, R_NR(M) ∝ μ_e^(−5/3) M^(−1/3).
 * - Ultra-relativistic limit (x_c → ∞): n = 3 polytrope with P = (2A / B^(4/3)) ρ^(4/3),
 *     Γ_eff → 4/3, M → M_Ch = M_0 · ω_3 ≈ 5.8253 / μ_e² M_☉ (1.4563 M_☉ for μ_e = 2.0), R → 0.
 * - Radii are reported in kilometres (km) or Earth radii (R_⊕), masses in solar masses (M_☉),
 *   densities in kg/m³, pressures in Pa, and force densities in N/m³.
 */

export const ELECTRON_MASS = 9.1093837015e-31
export const SPEED_OF_LIGHT = 2.99792458e8
export const PLANCK_H = 6.62607015e-34
export const HBAR = PLANCK_H / (2 * Math.PI)
export const ATOMIC_MASS_UNIT = 1.66053906660e-27
export const GRAVITATIONAL_G = 6.67430e-11
export const SOLAR_MASS = 1.98841e30
export const EARTH_RADIUS_KM = 6371

export const MU_E_CO = 2.0
export const MU_E_FE = 2.154

/** Chandrasekhar pressure constant A = π m_e⁴ c⁵ / (3 h³) in Pa. */
export const PRESSURE_SCALE_A =
  (Math.PI * ELECTRON_MASS ** 4 * SPEED_OF_LIGHT ** 5) / (3 * PLANCK_H ** 3)

/** Chandrasekhar density constant per unit μ_e: B_1 = (8π m_u / 3)(m_e c / h)³ in kg/m³. */
export const DENSITY_SCALE_B1 =
  ((8 * Math.PI * ATOMIC_MASS_UNIT) / 3) * (ELECTRON_MASS * SPEED_OF_LIGHT / PLANCK_H) ** 3

/** Density scale B(μ_e) = B_1 · μ_e in kg/m³. */
export const densityScaleB = (muE: number): number => DENSITY_SCALE_B1 * muE

/** Characteristic length scale α_0 = √(2A / (π G B²)) in metres. */
export function lengthScaleAlpha0(muE: number): number {
  const b = densityScaleB(muE)
  return Math.sqrt((2 * PRESSURE_SCALE_A) / (Math.PI * GRAVITATIONAL_G * b * b))
}

/** Characteristic mass scale M_0 = 4π B α_0³ in kg. */
export function massScaleM0(muE: number): number {
  const b = densityScaleB(muE)
  const a0 = lengthScaleAlpha0(muE)
  return 4 * Math.PI * b * a0 * a0 * a0
}

/**
 * Exact dimensionless pressure function f(x) = x(2x² − 3)√(1 + x²) + 3 asinh(x).
 * Uses the exact Taylor expansion for x < 0.05 to avoid catastrophic cancellation of O(x) terms.
 */
export function fermiF(x: number): number {
  if (x <= 0) return 0
  if (x < 0.05) {
    const x2 = x * x
    const x4 = x2 * x2
    return (
      x * x4 *
      (8 / 5 - (4 / 7) * x2 + (1 / 3) * x4 - (5 / 22) * x4 * x2 + (35 / 208) * x4 * x4)
    )
  }
  return x * (2 * x * x - 3) * Math.sqrt(1 + x * x) + 3 * Math.asinh(x)
}

/** Exact derivative f'(x) = 8 x⁴ / √(1 + x²). */
export function fermiFPrime(x: number): number {
  if (x <= 0) return 0
  const x2 = x * x
  return (8 * x2 * x2) / Math.sqrt(1 + x2)
}

/** Electron degeneracy pressure P(x) = A · f(x) in Pa. */
export const fermiPressure = (x: number): number => PRESSURE_SCALE_A * fermiF(x)

/** Mass density ρ(x) = B(μ_e) · x³ in kg/m³. */
export const fermiDensity = (x: number, muE: number): number =>
  x <= 0 ? 0 : densityScaleB(muE) * x * x * x

/**
 * Local effective adiabatic index Γ_eff(x) = d ln P / d ln ρ = (x / 3) f'(x) / f(x)
 * = 8 x⁵ / (3 √(1 + x²) f(x)). Smoothly descends from 5/3 (x → 0) to 4/3 (x → ∞).
 */
export function effectiveGamma(x: number): number {
  if (x <= 1e-6) return 5 / 3 - (5 / 21) * x * x
  const fx = fermiF(x)
  if (fx <= 0) return 5 / 3
  return (8 * x ** 5) / (3 * Math.sqrt(1 + x * x) * fx)
}

export type LaneEmdenConstants = {
  n: number
  /** First zero ξ_1 where θ(ξ_1) = 0. */
  xi1: number
  /** Surface mass invariant ω_n = −ξ_1² θ'(ξ_1). */
  omega: number
}

/**
 * Integrate the polytropic Lane–Emden equation (1/ξ²) d/dξ(ξ² dθ/dξ) = −θ^n via RK4
 * in first-order conservative form dθ/dξ = −μ / ξ², dμ/dξ = ξ² θ^n, with bisection at θ = 0.
 */
export function solveLaneEmden(n: number, step = 1e-3): LaneEmdenConstants {
  const xi0 = Math.min(1e-4, step * 0.1)
  let xi = xi0
  let theta = 1 - (xi * xi) / 6 + (n * xi ** 4) / 120
  let mu = xi ** 3 / 3 - (n * xi ** 5) / 30

  const deriv = (x: number, th: number, m: number): [number, number] => [
    -m / (x * x),
    x * x * (th > 0 ? Math.pow(th, n) : 0),
  ]

  const rk4Step = (x: number, th: number, m: number, h: number): [number, number] => {
    const [k1t, k1m] = deriv(x, th, m)
    const [k2t, k2m] = deriv(x + h * 0.5, th + h * 0.5 * k1t, m + h * 0.5 * k1m)
    const [k3t, k3m] = deriv(x + h * 0.5, th + h * 0.5 * k2t, m + h * 0.5 * k2m)
    const [k4t, k4m] = deriv(x + h, th + h * k3t, m + h * k3m)
    return [
      th + (h * (k1t + 2 * k2t + 2 * k3t + k4t)) / 6,
      m + (h * (k1m + 2 * k2m + 2 * k3m + k4m)) / 6,
    ]
  }

  for (let i = 0; i < 200_000; i++) {
    const [nextTheta, nextMu] = rk4Step(xi, theta, mu, step)
    if (nextTheta <= 0) {
      let lo = 0
      let hi = step
      for (let it = 0; it < 32; it++) {
        const mid = 0.5 * (lo + hi)
        const [midTheta] = rk4Step(xi, theta, mu, mid)
        if (midTheta > 0) lo = mid
        else hi = mid
      }
      const hSurf = 0.5 * (lo + hi)
      const [, surfMu] = rk4Step(xi, theta, mu, hSurf)
      return { n, xi1: xi + hSurf, omega: surfMu }
    }
    xi += step
    theta = nextTheta
    mu = nextMu
  }
  return { n, xi1: xi, omega: mu }
}

/** Exact n = 3/2 (non-relativistic) and n = 3 (ultra-relativistic) Lane–Emden invariants. */
export const LANE_EMDEN_N15: LaneEmdenConstants = solveLaneEmden(1.5, 5e-4)
export const LANE_EMDEN_N3: LaneEmdenConstants = solveLaneEmden(3.0, 5e-4)

/**
 * Exact Chandrasekhar limiting mass M_Ch = M_0 · ω_3 in solar masses.
 * Independently equals (ω_3 √(3π) / 2) (ħc / G)^(3/2) / ((μ_e m_u)² M_☉).
 */
export function chandrasekharMassSolar(muE: number): number {
  return (massScaleM0(muE) * LANE_EMDEN_N3.omega) / SOLAR_MASS
}

/**
 * Exact non-relativistic n = 3/2 polytrope radius (in km) for a white dwarf of mass M (M_☉)
 * and electron molecular weight μ_e: R_NR = (α_0 / 2) ξ_{1,3/2} ω_{3/2}^(1/3) (M_0 / M)^(1/3).
 */
export function nonRelativisticRadiusKm(massSolar: number, muE: number): number {
  if (massSolar <= 0) return Infinity
  const a0Km = lengthScaleAlpha0(muE) / 1e3
  const m0Solar = massScaleM0(muE) / SOLAR_MASS
  return (
    0.5 *
    a0Km *
    LANE_EMDEN_N15.xi1 *
    Math.cbrt(LANE_EMDEN_N15.omega * (m0Solar / massSolar))
  )
}

/** Non-relativistic n = 3/2 polytrope (M, R) evaluated at central Fermi parameter x_c. */
export function nonRelativisticAtXc(xc: number, muE: number): { massSolar: number; radiusKm: number } {
  const a0Km = lengthScaleAlpha0(muE) / 1e3
  const m0Solar = massScaleM0(muE) / SOLAR_MASS
  const radiusKm = (a0Km / Math.sqrt(2 * xc)) * LANE_EMDEN_N15.xi1
  const massSolar = m0Solar * Math.pow(xc / 2, 1.5) * LANE_EMDEN_N15.omega
  return { massSolar, radiusKm }
}

export type RadialSample = {
  /** Fractional radius r / R in [0, 1]. */
  rFrac: number
  /** Physical radius r in km. */
  rKm: number
  /** Dimensionless Chandrasekhar radius η. */
  eta: number
  /** Dimensionless potential variable y = √(1 + x²) / y_0. */
  y: number
  /** Local Fermi relativity parameter x(r) = p_F(r) / (m_e c). */
  x: number
  /** Local mass density ρ(r) in kg/m³. */
  rho: number
  /** Local degeneracy pressure P(r) in Pa. */
  pressure: number
  /** Enclosed mass m(r) in M_☉. */
  massSolar: number
  /** Enclosed mass fraction m(r) / M in [0, 1]. */
  massFrac: number
  /** Local effective adiabatic index Γ_eff(x(r)). */
  gamma: number
  /** Local gravitational acceleration g(r) = G m(r) / r² in m/s². */
  gravitySI: number
  /** Local hydrostatic force density |dP/dr| = ρ g in N/m³. */
  forceDensitySI: number
}

export type WhiteDwarfSolution = {
  xc: number
  muE: number
  y0: number
  /** Radial length scale α = α_0 / y_0 in metres. */
  alphaMeters: number
  /** Dimensionless surface radius η_1 where y(η_1) = 1 / y_0. */
  eta1: number
  /** Dimensionless total mass μ_1 = −η_1² y'(η_1). */
  mu1: number
  /** Total stellar mass M in solar masses. */
  massSolar: number
  /** Chandrasekhar limiting mass M_Ch(μ_e) in solar masses. */
  mChSolar: number
  /** Fraction of Chandrasekhar limit M / M_Ch. */
  massRatioToLimit: number
  /** Stellar radius R in km. */
  radiusKm: number
  /** Stellar radius in Earth radii R / R_⊕. */
  radiusEarth: number
  /** Non-relativistic n = 3/2 radius at the same mass M, in km. */
  nrRadiusKm: number
  /** Non-relativistic n = 3/2 radius in Earth radii. */
  nrRadiusEarth: number
  /** Central mass density ρ_c in kg/m³. */
  centralDensity: number
  /** Mean mass density ρ̄ = 3M / (4π R³) in kg/m³. */
  meanDensity: number
  /** Central degeneracy pressure P_c in Pa. */
  centralPressure: number
  /** Central effective adiabatic index Γ_eff(x_c). */
  centralGamma: number
  /** Pressure-weighted mean adiabatic index ∫ Γ P dV / ∫ P dV (stability requires > 4/3). */
  meanGamma: number
  /** Fractional radius where x(r) drops below 1 (0 if x_c <= 1). */
  relativisticCoreFrac: number
  /** Peak hydrostatic force density |dP/dr| inside the star, in N/m³. */
  maxForceDensitySI: number
  /** Newtonian virial theorem check: 3 ∫ P dV (J). */
  pressureIntegral3PdV: number
  /** Gravitational binding energy W = −∫ (G m / r) dm (J). */
  gravitationalEnergyW: number
  /** Relative virial residual |3 ∫ P dV + W| / |W|. */
  virialResidual: number
  /** Uniformly spaced radial profile samples from r/R = 0 to r/R = 1. */
  profile: RadialSample[]
}

const solutionCache = new Map<string, WhiteDwarfSolution>()

/**
 * Integrate the exact Chandrasekhar relativistic white dwarf ODE via 4th-order Runge–Kutta
 * from the centre (η = 0) out to the exact zero-density surface y(η_1) = 1 / y_0.
 */
export function integrateChandrasekhar(
  xc: number,
  muE: number = MU_E_CO,
  sampleCount = 64,
): WhiteDwarfSolution {
  const safeXc = Math.max(0.05, Math.min(200, xc))
  const safeMuE = Math.max(1.0, Math.min(4.0, muE))
  const cacheKey = `${safeXc.toFixed(6)}|${safeMuE.toFixed(6)}|${sampleCount}`
  const hit = solutionCache.get(cacheKey)
  if (hit) return hit

  const y0 = Math.sqrt(1 + safeXc * safeXc)
  const ySurf = 1 / y0
  const invY0Sq = ySurf * ySurf
  const q0 = 1 - invY0Sq

  // Estimate η_1 cleanly so every integration takes ~550–700 RK4 steps with < 1e-8 error.
  const estEta1 = Math.max(3.5, Math.min(22, 3.65 / Math.sqrt(2 * safeXc) + 3.2))
  const step = estEta1 / 600
  const eta0 = step * 0.05

  let eta = eta0
  let y = 1 - (Math.pow(q0, 1.5) * eta * eta) / 6 + (q0 * q0 * eta ** 4) / 40
  let mu = (Math.pow(q0, 1.5) * eta ** 3) / 3 - (q0 * q0 * eta ** 5) / 10

  const deriv = (e: number, yv: number, mv: number): [number, number] => {
    const dy = -mv / (e * e)
    const diff = yv * yv - invY0Sq
    const dm = e * e * (diff > 0 ? Math.pow(diff, 1.5) : 0)
    return [dy, dm]
  }

  const rk4Step = (e: number, yv: number, mv: number, h: number): [number, number] => {
    const [k1y, k1m] = deriv(e, yv, mv)
    const [k2y, k2m] = deriv(e + h * 0.5, yv + h * 0.5 * k1y, mv + h * 0.5 * k1m)
    const [k3y, k3m] = deriv(e + h * 0.5, yv + h * 0.5 * k2y, mv + h * 0.5 * k2m)
    const [k4y, k4m] = deriv(e + h, yv + h * k3y, mv + h * k3m)
    return [
      yv + (h * (k1y + 2 * k2y + 2 * k3y + k4y)) / 6,
      mv + (h * (k1m + 2 * k2m + 2 * k3m + k4m)) / 6,
    ]
  }

  // Raw ODE nodes for accurate profile resampling and virial quadrature.
  const rawEta: number[] = [0, eta]
  const rawY: number[] = [1, y]
  const rawMu: number[] = [0, mu]

  let eta1 = eta
  let mu1 = mu

  for (let i = 0; i < 40_000; i++) {
    const [nextY, nextMu] = rk4Step(eta, y, mu, step)
    if (nextY <= ySurf) {
      let lo = 0
      let hi = step
      for (let it = 0; it < 32; it++) {
        const mid = 0.5 * (lo + hi)
        const [midY] = rk4Step(eta, y, mu, mid)
        if (midY > ySurf) lo = mid
        else hi = mid
      }
      const hSurf = 0.5 * (lo + hi)
      const [, surfMu] = rk4Step(eta, y, mu, hSurf)
      eta1 = eta + hSurf
      mu1 = surfMu
      rawEta.push(eta1)
      rawY.push(ySurf)
      rawMu.push(mu1)
      break
    }
    eta += step
    y = nextY
    mu = nextMu
    rawEta.push(eta)
    rawY.push(y)
    rawMu.push(mu)
  }

  const b = densityScaleB(safeMuE)
  const alpha0 = lengthScaleAlpha0(safeMuE)
  const alphaMeters = alpha0 / y0
  const m0Kg = massScaleM0(safeMuE)
  const massKg = m0Kg * mu1
  const massSolar = massKg / SOLAR_MASS
  const mChSolar = chandrasekharMassSolar(safeMuE)
  const radiusMeters = alphaMeters * eta1
  const radiusKm = radiusMeters / 1e3
  const nrRadiusKm = nonRelativisticRadiusKm(massSolar, safeMuE)

  // Compute virial integrals and pressure-weighted mean adiabatic index directly on the dense RK4 grid.
  let intPdV = 0
  let intGammaPdV = 0
  let intGravW = 0
  let maxForceDensitySI = 0
  let relativisticCoreFrac = 0

  const xFromY = (yv: number): number => {
    const diff = yv * yv - invY0Sq
    return diff > 0 ? y0 * Math.sqrt(diff) : 0
  }

  for (let i = 1; i < rawEta.length; i++) {
    const r0 = alphaMeters * rawEta[i - 1]
    const r1 = alphaMeters * rawEta[i]
    const dr = r1 - r0
    const x0 = xFromY(rawY[i - 1])
    const x1 = xFromY(rawY[i])
    const p0 = fermiPressure(x0)
    const p1 = fermiPressure(x1)
    const g0 = effectiveGamma(x0)
    const g1 = effectiveGamma(x1)
    const rho0 = fermiDensity(x0, safeMuE)
    const rho1 = fermiDensity(x1, safeMuE)
    const m0 = m0Kg * rawMu[i - 1]
    const m1 = m0Kg * rawMu[i]

    const shell0 = 4 * Math.PI * r0 * r0
    const shell1 = 4 * Math.PI * r1 * r1
    intPdV += 0.5 * (shell0 * p0 + shell1 * p1) * dr
    intGammaPdV += 0.5 * (shell0 * g0 * p0 + shell1 * g1 * p1) * dr

    const w0 = r0 > 0 ? -(GRAVITATIONAL_G * m0 * rho0 * shell0) / r0 : 0
    const w1 = r1 > 0 ? -(GRAVITATIONAL_G * m1 * rho1 * shell1) / r1 : 0
    intGravW += 0.5 * (w0 + w1) * dr

    if (r1 > 0) {
      const f1 = (GRAVITATIONAL_G * m1 * rho1) / (r1 * r1)
      if (f1 > maxForceDensitySI) maxForceDensitySI = f1
    }
    if (x0 >= 1 && x1 < 1) {
      const t = (x0 - 1) / Math.max(1e-12, x0 - x1)
      relativisticCoreFrac = (rawEta[i - 1] + t * (rawEta[i] - rawEta[i - 1])) / eta1
    }
  }

  const pressureIntegral3PdV = 3 * intPdV
  const virialResidual =
    Math.abs(intGravW) > 0 ? Math.abs(pressureIntegral3PdV + intGravW) / Math.abs(intGravW) : 0

  // Resample radial profile uniformly in r / R ∈ [0, 1].
  const profile: RadialSample[] = []
  let cursor = 0
  for (let k = 0; k <= sampleCount; k++) {
    const rFrac = k / sampleCount
    const targetEta = rFrac * eta1
    while (cursor < rawEta.length - 2 && rawEta[cursor + 1] < targetEta) cursor++
    const eA = rawEta[cursor]
    const eB = rawEta[cursor + 1]
    const t = eB > eA ? Math.min(1, Math.max(0, (targetEta - eA) / (eB - eA))) : 0
    const yVal = k === sampleCount ? ySurf : rawY[cursor] + t * (rawY[cursor + 1] - rawY[cursor])
    const muVal = k === sampleCount ? mu1 : rawMu[cursor] + t * (rawMu[cursor + 1] - rawMu[cursor])
    const xVal = k === 0 ? safeXc : k === sampleCount ? 0 : xFromY(yVal)
    const rMeters = alphaMeters * targetEta
    const rho = fermiDensity(xVal, safeMuE)
    const pressure = fermiPressure(xVal)
    const enclosedKg = m0Kg * muVal
    const gravitySI = rMeters > 0 ? (GRAVITATIONAL_G * enclosedKg) / (rMeters * rMeters) : 0
    const forceDensitySI = rho * gravitySI
    profile.push({
      rFrac,
      rKm: rMeters / 1e3,
      eta: targetEta,
      y: yVal,
      x: xVal,
      rho,
      pressure,
      massSolar: enclosedKg / SOLAR_MASS,
      massFrac: mu1 > 0 ? muVal / mu1 : 0,
      gamma: effectiveGamma(xVal),
      gravitySI,
      forceDensitySI,
    })
  }

  const centralDensity = b * safeXc ** 3
  const volume = (4 * Math.PI * radiusMeters ** 3) / 3
  const solution: WhiteDwarfSolution = {
    xc: safeXc,
    muE: safeMuE,
    y0,
    alphaMeters,
    eta1,
    mu1,
    massSolar,
    mChSolar,
    massRatioToLimit: massSolar / mChSolar,
    radiusKm,
    radiusEarth: radiusKm / EARTH_RADIUS_KM,
    nrRadiusKm,
    nrRadiusEarth: nrRadiusKm / EARTH_RADIUS_KM,
    centralDensity,
    meanDensity: volume > 0 ? massKg / volume : 0,
    centralPressure: fermiPressure(safeXc),
    centralGamma: effectiveGamma(safeXc),
    meanGamma: intPdV > 0 ? intGammaPdV / intPdV : 5 / 3,
    relativisticCoreFrac,
    maxForceDensitySI,
    pressureIntegral3PdV,
    gravitationalEnergyW: intGravW,
    virialResidual,
    profile,
  }

  if (solutionCache.size > 64) solutionCache.clear()
  solutionCache.set(cacheKey, solution)
  return solution
}

/** Sample the solved radial profile linearly at any fractional radius rFrac ∈ [0, 1]. */
export function sampleProfile(solution: WhiteDwarfSolution, rFrac: number): RadialSample {
  const f = Math.min(1, Math.max(0, rFrac))
  const n = solution.profile.length - 1
  const scaled = f * n
  const idx = Math.min(n - 1, Math.floor(scaled))
  const t = scaled - idx
  const a = solution.profile[idx]
  const b = solution.profile[idx + 1]
  const lerp = (u: number, v: number) => u + t * (v - u)
  const x = lerp(a.x, b.x)
  return {
    rFrac: f,
    rKm: lerp(a.rKm, b.rKm),
    eta: lerp(a.eta, b.eta),
    y: lerp(a.y, b.y),
    x,
    rho: fermiDensity(x, solution.muE),
    pressure: fermiPressure(x),
    massSolar: lerp(a.massSolar, b.massSolar),
    massFrac: lerp(a.massFrac, b.massFrac),
    gamma: effectiveGamma(x),
    gravitySI: lerp(a.gravitySI, b.gravitySI),
    forceDensitySI: lerp(a.forceDensitySI, b.forceDensitySI),
  }
}

export type MassRadiusPoint = {
  xc: number
  massSolar: number
  radiusKm: number
  nrRadiusKm: number
  centralGamma: number
}

const curveCache = new Map<string, MassRadiusPoint[]>()

/**
 * Exact Chandrasekhar mass–radius sequence for a given composition μ_e, spanning
 * from the low-mass non-relativistic wing (x_c = 0.08) to the ultra-relativistic limit (x_c = 80).
 */
export function massRadiusCurve(muE: number): MassRadiusPoint[] {
  const key = muE.toFixed(6)
  const hit = curveCache.get(key)
  if (hit) return hit
  const samples = 56
  const logMin = Math.log(0.08)
  const logMax = Math.log(80)
  const points: MassRadiusPoint[] = []
  for (let i = 0; i <= samples; i++) {
    const xc = Math.exp(logMin + ((logMax - logMin) * i) / samples)
    const sol = integrateChandrasekhar(xc, muE, 16)
    points.push({
      xc,
      massSolar: sol.massSolar,
      radiusKm: sol.radiusKm,
      nrRadiusKm: sol.nrRadiusKm,
      centralGamma: sol.centralGamma,
    })
  }
  curveCache.set(key, points)
  return points
}

export type WhiteDwarfControls = {
  /** Central Fermi relativity parameter x_c = p_F(0) / (m_e c). */
  xc: number
  /** Electron molecular weight μ_e (2.0 for C/O or He, 2.154 for ⁵⁶Fe). */
  muE: number
  /** Show non-relativistic n = 3/2 polytrope comparison sphere (0 = hide, 1 = show). */
  compareNr: number
}

export type WhiteDwarfState = {
  controls: WhiteDwarfControls
  fraction: number
  solution: WhiteDwarfSolution
  probe: RadialSample
  showNr: boolean
}

let cachedFrame: { key: string; state: WhiteDwarfState } | undefined

/**
 * Compute and cache the complete Lab frame state for `(controls, fraction)` so the 3D scene,
 * quantitative readouts, and linked SVG plate share a single RK4 equilibrium solve.
 */
export function whiteDwarfState(controls: WhiteDwarfControls, fraction: number): WhiteDwarfState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const showNr = controls.compareNr >= 0.5
  const key = `${controls.xc.toFixed(6)}|${controls.muE.toFixed(6)}|${showNr ? 1 : 0}|${clampedFraction.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state
  const solution = integrateChandrasekhar(controls.xc, controls.muE, 64)
  const probe = sampleProfile(solution, clampedFraction)
  const state: WhiteDwarfState = {
    controls: { xc: solution.xc, muE: solution.muE, compareNr: showNr ? 1 : 0 },
    fraction: clampedFraction,
    solution,
    probe,
    showNr,
  }
  cachedFrame = { key, state }
  return state
}
