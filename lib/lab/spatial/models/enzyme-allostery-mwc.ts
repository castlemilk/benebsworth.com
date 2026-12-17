/**
 * Monod–Wyman–Changeux (1965) concerted two-state allosteric model for an n = 4 haemoglobin tetramer.
 *
 * Conventions and units.
 * - Oxygen partial pressure pO₂ and microscopic dissociation constants K_R, K_T and P₅₀ are in mmHg.
 * - Dimensionless ligand activity is α = pO₂ / K_R ≥ 0; myoglobin shares the R-state intrinsic haem
 *   affinity K_Mb = 2.8 mmHg with non-cooperative hyperbolic saturation Y_Mb(pO₂) = pO₂ / (pO₂ + K_Mb).
 * - Allosteric equilibrium constant L = [T₀] / [R₀] = 10^(log₁₀ L) is dimensionless; affinity ratio
 *   c = K_R / K_T ∈ (0, 1] is dimensionless, so K_T = K_R / c ≥ K_R.
 * - Concerted grand partition function for n = 4 identical sites:
 *     Z(α) = L (1 + cα)⁴ + (1 + α)⁴
 *   Fraction in the relaxed quaternary state:
 *     R̄(α) = (1 + α)⁴ / Z(α),  T̄(α) = 1 − R̄(α)
 *   Fractional oxygen saturation:
 *     Y(α) = [L c α (1 + cα)³ + α (1 + α)³] / Z(α)
 * - Statistical-mechanics Hill slope identity: since ⟨k⟩ = 4Y = ∂ ln Z / ∂ ln α and
 *   Var(k) = ∂⟨k⟩ / ∂ ln α = 4 ∂Y / ∂ ln α, the exact local Hill slope is
 *     n_H(pO₂) = d ln[Y / (1 − Y)] / d ln(pO₂) = Var(k) / [4 Y (1 − Y)].
 * - Free energies are in kJ/mol at physiological body temperature T = 310.15 K (37 °C, RT ≈ 2.5787 kJ/mol).
 * - Quaternary 3D convention: the molecular two-fold (C₂) symmetry axis lies along +y, and the inter-dimer
 *   Baldwin–Chothia rotation axis lies along x. Dimer α₁β₁ (on −x) and dimer α₂β₂ (on +x) counter-rotate by
 *   ∓7.5° · R̄ about x, producing an exact relative rotation Δθ = 15° · R̄ between T-state (0°) and R-state (15°).
 */

export const SUBUNITS = 4
export const BINOMIAL_4 = [1, 4, 6, 4, 1] as const

export const DEFAULT_LOG_L = 3.95
export const DEFAULT_C = 0.014
export const DEFAULT_KR = 2.8
export const MYOGLOBIN_P50 = 2.8

export const LUNG_PO2 = 100
export const VENOUS_PO2 = 40
export const MUSCLE_PO2 = 20
export const MAX_PO2 = 120
export const MAX_DIMER_ROTATION_DEG = 15

/** Gas constant times physiological body temperature (310.15 K = 37 °C), in kJ/mol. */
export const PHYSIOLOGICAL_RT = 8.314462618e-3 * 310.15

export type MwcParams = {
  /** Base-10 logarithm of the T₀/R₀ equilibrium constant L. */
  logL: number
  /** Affinity ratio c = K_R / K_T ∈ (0, 1]. */
  c: number
  /** Relaxed-state microscopic dissociation constant K_R, mmHg. */
  kr: number
}

export type MwcPointState = {
  pO2: number
  alpha: number
  cAlpha: number
  partitionZ: number
  /** Relaxed-state fraction R̄ ∈ [0, 1]. */
  rFraction: number
  /** Tense-state fraction T̄ = 1 − R̄ ∈ [0, 1]. */
  tFraction: number
  /** Haemoglobin fractional oxygen saturation Y ∈ [0, 1]. */
  saturation: number
  /** Myoglobin reference hyperbolic saturation Y_Mb ∈ [0, 1]. */
  myoglobin: number
  /** Microstate probabilities T_0..T_4 summing to T̄. */
  tStates: [number, number, number, number, number]
  /** Microstate probabilities R_0..R_4 summing to R̄. */
  rStates: [number, number, number, number, number]
  /** Total occupancy distribution P(k = 0..4) = T_k + R_k summing to 1. */
  occupancyDist: [number, number, number, number, number]
  /** Expected bound oxygen molecules ⟨k⟩ = 4Y. */
  meanBound: number
  /** Occupancy variance Var(k) = ⟨k²⟩ − ⟨k⟩². */
  varianceBound: number
  /** Exact local Hill slope d ln[Y/(1−Y)] / d ln(pO₂) = Var(k) / [4Y(1−Y)]. */
  hillSlope: number
  /** Relative quaternary dimer rotation 15° · R̄, degrees. */
  dimerRotationDeg: number
}

export type SaturationSample = { pO2: number; yHb: number; yMb: number; rBar: number }
export type HillSample = { log10P: number; pO2: number; logitHb: number; logitMb: number }

export type MwcCurveSummary = {
  params: MwcParams
  L: number
  kt: number
  p50: number
  /** Oxygen pressure where R̄ = 0.5, or null if R̄ never reaches 0.5 (c L^(1/4) ≥ 1). */
  r50: number | null
  hillAtP50: number
  hillAtP50Numerical: number
  lung: MwcPointState
  venous: MwcPointState
  muscle: MwcPointState
  hbDelivery: number
  mbDelivery: number
  deliveryRatio: number
  /** Allosteric free energy ΔG₀ = RT ln L (T₀ → R₀), kJ/mol. */
  deltaG0: number
  /** Wyman interaction energy RT ln[(1 + L)(1 + Lc⁴) / ((1 + Lc)(1 + Lc³))], kJ/mol. */
  deltaGInt: number
  /** Occupancy k* = −ln(L) / ln(c) where T_k = R_k, or null if c ≥ 1 or L ≤ 1. */
  crossoverK: number | null
  saturationCurve: SaturationSample[]
  hillCurve: HillSample[]
}

export type MwcFrameState = MwcCurveSummary & {
  fraction: number
  pO2: number
  current: MwcPointState
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Timeline fraction ∈ [0, 1] → oxygen partial pressure pO₂ ∈ [0, 120] mmHg. */
export const pO2FromFraction = (fraction: number) => MAX_PO2 * clamp(fraction, 0, 1)

/** Allosteric equilibrium constant L = [T₀]/[R₀] = 10^(log₁₀ L). */
export const allostericL = (logL: number) => 10 ** logL

/** Non-cooperative hyperbolic myoglobin binding curve Y_Mb(pO₂) = pO₂ / (pO₂ + P₅₀). */
export function myoglobinSaturation(pO2: number, p50 = MYOGLOBIN_P50): number {
  if (pO2 <= 0) return 0
  return pO2 / (pO2 + p50)
}

/**
 * Theoretical ceiling for oxygen delivery ΔY = Y(pHigh) − Y(pLow) by ANY non-cooperative
 * hyperbolic monomer (n_H = 1). Achieved uniquely at the geometric mean K* = √(pHigh · pLow).
 */
export function optimalHyperbolicDelivery(pHigh = LUNG_PO2, pLow = MUSCLE_PO2) {
  const optimalK = Math.sqrt(pHigh * pLow)
  const yHigh = myoglobinSaturation(pHigh, optimalK)
  const yLow = myoglobinSaturation(pLow, optimalK)
  return { optimalK, yHigh, yLow, delivery: yHigh - yLow }
}

/** Logit log₁₀[Y / (1 − Y)] for Hill plots, returning null at saturated endpoints. */
export function hillLogit(saturation: number): number | null {
  if (!(saturation > 0 && saturation < 1)) return null
  return Math.log10(saturation / (1 - saturation))
}

/** Exact MWC microstates, saturation Y, R-state fraction R̄ and local Hill slope at one pO₂. */
export function mwcPoint(pO2: number, { logL, c, kr }: MwcParams): MwcPointState {
  const safeP = Math.max(0, pO2)
  const safeKr = Math.max(1e-6, kr)
  const safeC = clamp(c, 1e-6, 1)
  const L = allostericL(logL)
  const alpha = safeP / safeKr
  const cAlpha = safeC * alpha
  const oneA = 1 + alpha
  const oneCA = 1 + cAlpha
  const tWeight = L * oneCA ** 4
  const rWeight = oneA ** 4
  const partitionZ = tWeight + rWeight
  const rFraction = rWeight / partitionZ
  const tFraction = tWeight / partitionZ
  const saturation = (L * cAlpha * oneCA ** 3 + alpha * oneA ** 3) / partitionZ

  const tStates: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  const rStates: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  const occupancyDist: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  let meanBound = 0
  let meanBoundSq = 0
  let powA = 1
  let powCA = 1
  for (let k = 0; k <= SUBUNITS; k++) {
    const tk = (L * BINOMIAL_4[k] * powCA) / partitionZ
    const rk = (BINOMIAL_4[k] * powA) / partitionZ
    const pk = tk + rk
    tStates[k] = tk
    rStates[k] = rk
    occupancyDist[k] = pk
    meanBound += k * pk
    meanBoundSq += k * k * pk
    powA *= alpha
    powCA *= cAlpha
  }
  const varianceBound = Math.max(0, meanBoundSq - meanBound * meanBound)
  const denom = SUBUNITS * saturation * (1 - saturation)
  const hillSlope = denom > 1e-15 ? varianceBound / denom : 1

  return {
    pO2: safeP,
    alpha,
    cAlpha,
    partitionZ,
    rFraction,
    tFraction,
    saturation,
    myoglobin: myoglobinSaturation(safeP),
    tStates,
    rStates,
    occupancyDist,
    meanBound,
    varianceBound,
    hillSlope,
    dimerRotationDeg: MAX_DIMER_ROTATION_DEG * rFraction,
  }
}

/** Central finite-difference Hill slope d ln[Y/(1−Y)] / d ln(pO₂) for independent verification. */
export function numericalHillSlope(pO2: number, params: MwcParams, eps = 1e-5): number {
  if (pO2 <= 0) return 1
  const low = mwcPoint(pO2 * Math.exp(-eps), params).saturation
  const high = mwcPoint(pO2 * Math.exp(eps), params).saturation
  if (!(low > 0 && low < 1 && high > 0 && high < 1)) return 1
  const logitLow = Math.log(low / (1 - low))
  const logitHigh = Math.log(high / (1 - high))
  return (logitHigh - logitLow) / (2 * eps)
}

/**
 * Exact half-saturation pressure P₅₀ where Y(P₅₀) = 0.5, by guaranteed bracketed bisection on [K_R, K_T].
 * Because Y(p) is a convex combination of the R-state hyperbola (P₅₀ = K_R) and T-state hyperbola
 * (P₅₀ = K_T = K_R / c), P₅₀ always lies strictly inside [K_R, K_T] for every L ≥ 0 and c ∈ (0, 1].
 */
export function solveP50(params: MwcParams): number {
  const safeKr = Math.max(1e-6, params.kr)
  const safeC = clamp(params.c, 1e-6, 1)
  if (safeC >= 1 - 1e-12) return safeKr
  let lo = safeKr
  let hi = safeKr / safeC
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi)
    if (mwcPoint(mid, params).saturation < 0.5) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/**
 * Closed-form conformational midpoint pO₂ where R̄ = T̄ = 0.5:
 * (1 + α)⁴ = L (1 + cα)⁴ ⇒ α = (L^(1/4) − 1) / (1 − c L^(1/4)).
 * Returns 0 when L ≤ 1 (already ≥ 50% R at zero oxygen) and null when c L^(1/4) ≥ 1 (R̄ never reaches 0.5).
 */
export function solveR50({ logL, c, kr }: MwcParams): number | null {
  const safeKr = Math.max(1e-6, kr)
  const safeC = clamp(c, 1e-6, 1)
  const L = allostericL(logL)
  if (L <= 1) return 0
  const rootL = L ** 0.25
  const denom = 1 - safeC * rootL
  if (denom <= 1e-12) return null
  return safeKr * ((rootL - 1) / denom)
}

/** Wyman allosteric interaction free energy ΔG_int = RT ln[(1 + L)(1 + Lc⁴) / ((1 + Lc)(1 + Lc³))], kJ/mol. */
export function wymanInteractionEnergy({ logL, c }: Pick<MwcParams, 'logL' | 'c'>): number {
  const L = allostericL(logL)
  const safeC = clamp(c, 1e-6, 1)
  const ratio = ((1 + L) * (1 + L * safeC ** 4)) / ((1 + L * safeC) * (1 + L * safeC ** 3))
  return PHYSIOLOGICAL_RT * Math.log(ratio)
}

/** Allosteric free energy difference ΔG₀ = RT ln L between unliganded T₀ and R₀, kJ/mol. */
export const conformationFreeEnergy = (logL: number) => PHYSIOLOGICAL_RT * Math.log(allostericL(logL))

/** Crossover ligation number k* = −ln(L) / ln(c) at which T_k = R_k. */
export function crossoverOccupancy({ logL, c }: Pick<MwcParams, 'logL' | 'c'>): number | null {
  if (c >= 1 - 1e-9 || logL <= 0) return null
  return -logL / Math.log10(c)
}

let cachedCurve: { key: string; summary: MwcCurveSummary } | undefined
let cachedFrame: { key: string; state: MwcFrameState } | undefined

function computeCurveSummary(params: MwcParams): MwcCurveSummary {
  const key = `${params.logL}|${params.c}|${params.kr}`
  if (cachedCurve?.key === key) return cachedCurve.summary

  const L = allostericL(params.logL)
  const kt = params.kr / clamp(params.c, 1e-6, 1)
  const p50 = solveP50(params)
  const r50 = solveR50(params)
  const atP50 = mwcPoint(p50, params)
  const hillAtP50 = atP50.hillSlope
  const hillAtP50Numerical = numericalHillSlope(p50, params)

  const lung = mwcPoint(LUNG_PO2, params)
  const venous = mwcPoint(VENOUS_PO2, params)
  const muscle = mwcPoint(MUSCLE_PO2, params)
  const hbDelivery = lung.saturation - muscle.saturation
  const mbDelivery = lung.myoglobin - muscle.myoglobin
  const deliveryRatio = mbDelivery > 0 ? hbDelivery / mbDelivery : 0

  // Dense saturation curve across [0, 120] mmHg (higher resolution at low pO₂ for steep myoglobin knee).
  const satCount = 96
  const saturationCurve: SaturationSample[] = []
  for (let i = 0; i <= satCount; i++) {
    const u = i / satCount
    // Blend quadratic and linear spacing so low pressures (0..10 mmHg) and high pressures are both smooth.
    const pO2 = MAX_PO2 * (0.45 * u * u + 0.55 * u)
    const pt = mwcPoint(pO2, params)
    saturationCurve.push({ pO2, yHb: pt.saturation, yMb: pt.myoglobin, rBar: pt.rFraction })
  }

  // Hill plot curve across log₁₀(pO₂) ∈ [0, 2.2] (pO₂ from 1 mmHg to 158.5 mmHg).
  const hillCount = 88
  const hillCurve: HillSample[] = []
  for (let i = 0; i <= hillCount; i++) {
    const log10P = (2.2 * i) / hillCount
    const pO2 = 10 ** log10P
    const pt = mwcPoint(pO2, params)
    const logitHb = hillLogit(pt.saturation)
    const logitMb = hillLogit(pt.myoglobin)
    if (logitHb !== null && logitMb !== null) {
      hillCurve.push({ log10P, pO2, logitHb, logitMb })
    }
  }

  const summary: MwcCurveSummary = {
    params,
    L,
    kt,
    p50,
    r50,
    hillAtP50,
    hillAtP50Numerical,
    lung,
    venous,
    muscle,
    hbDelivery,
    mbDelivery,
    deliveryRatio,
    deltaG0: conformationFreeEnergy(params.logL),
    deltaGInt: wymanInteractionEnergy(params),
    crossoverK: crossoverOccupancy(params),
    saturationCurve,
    hillCurve,
  }
  cachedCurve = { key, summary }
  return summary
}

/**
 * Full cached Lab state for a given (logL, c, kr) and timeline fraction ∈ [0, 1].
 * Scene, readouts, and SVG plate share this single cached calculation per frame.
 */
export function mwcFrameState(params: MwcParams, fraction: number): MwcFrameState {
  const clampedFraction = clamp(fraction, 0, 1)
  const key = `${params.logL}|${params.c}|${params.kr}|${clampedFraction}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const summary = computeCurveSummary(params)
  const pO2 = pO2FromFraction(clampedFraction)
  const current = mwcPoint(pO2, params)
  const state: MwcFrameState = { ...summary, fraction: clampedFraction, pO2, current }
  cachedFrame = { key, state }
  return state
}
