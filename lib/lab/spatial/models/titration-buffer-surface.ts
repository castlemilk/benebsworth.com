/**
 * Exact monoprotic acid–base titration and Van Slyke buffer capacity model.
 *
 * Chemistry & conventions.
 * - Initial analyte: V_a = 25.00 mL of monoprotic acid HA of analytical concentration C (mol L⁻¹)
 *   and dissociation constant K_a = 10^(−pK_a), titrated with equimolar strong base NaOH (C_b = C)
 *   at 25 °C (K_w = 1.0 × 10⁻¹⁴).
 * - Because C_b = C_a = C, equivalence always occurs at V_b = V_a = 25.00 mL and half-equivalence at
 *   V_b = 12.50 mL, regardless of dilution.
 * - After adding volume V_b (mL) of base, total volume is V_tot = V_a + V_b, diluted analytical acid
 *   concentration is C_tot = C · V_a / V_tot, and sodium ion concentration is [Na⁺] = C · V_b / V_tot.
 * - Ionisation (Bjerrum) fractions:
 *     α_HA = [H⁺] / ([H⁺] + K_a),     α_A⁻ = K_a / ([H⁺] + K_a),     α_HA + α_A⁻ = 1.
 * - Exact electroneutrality (charge balance):
 *     [H⁺] + [Na⁺] = [OH⁻] + [A⁻] = K_w / [H⁺] + α_A⁻ · C_tot.
 * - Solving for V_b as a closed-form function of pH (with Δ = [OH⁻] − [H⁺]):
 *     V_b(pH) = V_a · (α_A⁻ · C + Δ) / (C − Δ).
 * - Inverting for pH(V_b): the charge-balance residual g(pH) = [H⁺] + [Na⁺] − [OH⁻] − α_A⁻ C_tot is
 *   strictly decreasing across pH ∈ [0, 14.5], so 64-step bisection yields exact pH(V_b) to < 10⁻¹²
 *   with zero Henderson–Hasselbalch approximation error.
 * - Exact Van Slyke buffer capacity β (mol L⁻¹ per pH unit):
 *     β = (ln 10) · (K_w / [H⁺] + [H⁺] + C_tot · α_HA · α_A⁻).
 * - Exact analytical titration slope verified against finite differences in tests:
 *     d(pH)/dV_b = (C − Δ) / ((V_a + V_b) · β).
 */

export const KW = 1e-14
export const VA_ML = 25
export const VB_MAX_ML = 50
export const PKA_MIN = 1
export const PKA_MAX = 10

export type TitrationInput = {
  /** Acid dissociation constant pK_a ∈ [1, 10]. */
  pka: number
  /** Equimolar concentration C = C_a = C_b in mol L⁻¹ (M). */
  conc: number
  /** Burette drop volume ΔV in mL (default 0.05 mL). */
  dropMl: number
}

export type TitrationPoint = {
  vbMl: number
  ph: number
  hPlus: number
  ohMinus: number
  cTot: number
  alphaHA: number
  alphaA: number
  /** Van Slyke buffer capacity β in mol L⁻¹ per pH unit (M). */
  beta: number
  /** Exact analytical slope d(pH)/dV_b in pH units per mL. */
  slopePerMl: number
}

export type TitrationState = {
  input: TitrationInput
  fraction: number
  current: TitrationPoint
  start: TitrationPoint
  halfEq: TitrationPoint
  preDrop: TitrationPoint
  equivalence: TitrationPoint
  postDrop: TitrationPoint
  /** Exact pH jump across ±dropMl centred on equivalence: pH(25 + ΔV) − pH(25 − ΔV). */
  cliffJumpPh: number
  /** Ratio of buffer capacity at half-equivalence to equivalence: β_half / β_eq. */
  bufferCollapseRatio: number
  /** Exact ideal strong-acid (K_a → ∞) jump across ±dropMl at the same concentration C. */
  idealStrongAcidJumpPh: number
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Format molar buffer capacity β cleanly in mM or µM. */
export function formatBeta(betaM: number): string {
  if (betaM >= 1e-3) return `${fixed(betaM * 1e3, 2)} mM`
  return `${fixed(betaM * 1e6, 2)} µM`
}

/** Speciation fractions α_HA and α_A⁻ at a given pH and pK_a. */
export function speciation(pka: number, ph: number): { alphaHA: number; alphaA: number } {
  const ka = Math.pow(10, -pka)
  const h = Math.pow(10, -ph)
  const denom = h + ka
  return { alphaHA: h / denom, alphaA: ka / denom }
}

/** Exact closed-form added base volume V_b(pH) in mL from charge balance. */
export function volumeAtPh(pka: number, conc: number, ph: number): number {
  const h = Math.pow(10, -ph)
  const oh = KW / h
  const delta = oh - h
  const { alphaA } = speciation(pka, ph)
  return VA_ML * (alphaA * conc + delta) / (conc - delta)
}

/** Exact pH(V_b) by strictly monotone bisection of the full charge-balance equation (< 10⁻¹² error). */
export function phAtVolume(pka: number, conc: number, vbMl: number): number {
  const ka = Math.pow(10, -pka)
  const vTot = VA_ML + vbMl
  const cTot = (conc * VA_ML) / vTot
  const cNa = (conc * vbMl) / vTot
  let lo = 0
  let hi = 14.5
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi)
    const h = Math.pow(10, -mid)
    const residual = h + cNa - KW / h - (cTot * ka) / (h + ka)
    if (residual > 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/** Exact ideal strong-acid (K_a → ∞, complete dissociation) pH at V_b mL for comparison. */
export function idealStrongAcidPh(conc: number, vbMl: number): number {
  const vTot = VA_ML + vbMl
  const net = (conc * (VA_ML - vbMl)) / vTot
  // [H⁺] − K_w/[H⁺] = net  ⇒  [H⁺] = (net + √(net² + 4 K_w)) / 2
  const h = 0.5 * (net + Math.sqrt(net * net + 4 * KW))
  return -Math.log10(h)
}

/** Full equilibrium point at a given added base volume V_b (mL). */
export function titrationPoint(pka: number, conc: number, vbMl: number): TitrationPoint {
  const vb = Math.min(VB_MAX_ML, Math.max(0, vbMl))
  const ph = phAtVolume(pka, conc, vb)
  const hPlus = Math.pow(10, -ph)
  const ohMinus = KW / hPlus
  const vTot = VA_ML + vb
  const cTot = (conc * VA_ML) / vTot
  const { alphaHA, alphaA } = speciation(pka, ph)
  const beta = Math.LN10 * (ohMinus + hPlus + cTot * alphaHA * alphaA)
  const delta = ohMinus - hPlus
  const slopePerMl = (conc - delta) / (vTot * beta)
  return { vbMl: vb, ph, hPlus, ohMinus, cTot, alphaHA, alphaA, beta, slopePerMl }
}

/** Non-uniform V_b sample grid (mL) that clusters densely around the equivalence cliff at 25.00 mL. */
export function titrationVolumeGrid(samples = 84): number[] {
  const grid: number[] = []
  const pushRange = (from: number, to: number, count: number) => {
    for (let i = 0; i <= count; i++) {
      const v = from + ((to - from) * i) / count
      if (grid.length === 0 || Math.abs(v - grid[grid.length - 1]) > 1e-9) grid.push(v)
    }
  }
  const nOuter = Math.max(8, Math.round(samples * 0.25))
  const nMid = Math.max(6, Math.round(samples * 0.14))
  const nCliff = Math.max(8, Math.round(samples * 0.22))
  pushRange(0, 22, nOuter)
  pushRange(22, 24.6, nMid)
  pushRange(24.6, 25.4, nCliff)
  pushRange(25.4, 28, nMid)
  pushRange(28, VB_MAX_ML, nOuter)
  return grid
}

/** Everything the lesson and linked plate compute for one parameter set and timeline fraction. */
export function titrationState(input: TitrationInput, fraction: number): TitrationState {
  const f = Math.min(1, Math.max(0, fraction))
  const vb = f * VB_MAX_ML
  const { pka, conc, dropMl } = input
  const current = titrationPoint(pka, conc, vb)
  const start = titrationPoint(pka, conc, 0)
  const halfEq = titrationPoint(pka, conc, VA_ML / 2)
  const preDrop = titrationPoint(pka, conc, VA_ML - dropMl)
  const equivalence = titrationPoint(pka, conc, VA_ML)
  const postDrop = titrationPoint(pka, conc, VA_ML + dropMl)
  const idealPre = idealStrongAcidPh(conc, VA_ML - dropMl)
  const idealPost = idealStrongAcidPh(conc, VA_ML + dropMl)
  return {
    input,
    fraction: f,
    current,
    start,
    halfEq,
    preDrop,
    equivalence,
    postDrop,
    cliffJumpPh: postDrop.ph - preDrop.ph,
    bufferCollapseRatio: halfEq.beta / equivalence.beta,
    idealStrongAcidJumpPh: idealPost - idealPre,
  }
}
