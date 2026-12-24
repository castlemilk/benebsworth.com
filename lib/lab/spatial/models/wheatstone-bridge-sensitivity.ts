/**
 * Wheatstone bridge and null sensitivity: exact Thévenin output, quarter-bridge nonlinearity,
 * push-pull linearisation, detector loading and common-mode supply rejection.
 *
 * Conventions.
 * - Four-arm bridge with nominal arm resistance R₀ = 350 Ω (standard foil strain gauge)
 *   and nominal DC excitation V_{s0} = 10 V.
 * - Left divider: top arm R₁, bottom arm R₂, giving node voltage V_A = V_s R₂ / (R₁ + R₂).
 * - Right divider: top arm R₃, bottom arm R₄, giving node voltage V_B = V_s R₄ / (R₃ + R₄).
 * - Open-circuit (Thévenin) bridge voltage and equivalent source resistance:
 *     V_th = V_A − V_B = V_s (R₂ / (R₁ + R₂) − R₄ / (R₃ + R₄)),
 *     R_th = R₁ R₂ / (R₁ + R₂) + R₃ R₄ / (R₃ + R₄).
 * - With a detector / galvanometer of input resistance R_g = loadRatio · R₀ across A–B:
 *     V_out = V_th · R_g / (R_g + R_th),   I_g = V_th / (R_g + R_th).
 * - Three bridge configurations for fractional resistance change δ = ΔR / R₀ ∈ [−0.40, +0.40]:
 *   1. Quarter-bridge (config = 1): R₂ = R₀(1 + δ), R₁ = R₃ = R₄ = R₀.
 *        V_th = V_s δ / (4 + 2δ),   linear tangent V_lin = V_s δ / 4,
 *        relative nonlinearity (V_th − V_lin) / V_lin = −δ / (2 + δ).
 *   2. Half-bridge push-pull (config = 2): R₂ = R₀(1 + δ), R₁ = R₀(1 − δ), R₃ = R₄ = R₀.
 *        V_th = V_s δ / 2   (exact linear for all |δ| < 1, zero nonlinearity).
 *   3. Full-bridge (config = 4): R₂ = R₃ = R₀(1 + δ), R₁ = R₄ = R₀(1 − δ).
 *        V_th = V_s δ       (exact linear, 4× quarter-bridge small-signal sensitivity).
 * - Timeline fraction u ∈ [0, 1] applies a ±20% sinusoidal excitation-ripple probe:
 *     V_live(u) = V_s (1 + 0.20 sin(2π u)),
 *   so at balance (δ = 0) the output holds at 0.0000 V despite supply swings, while off-balance
 *   the output modulates directly with supply drift.
 */

export const NOMINAL_R0 = 350
export const NOMINAL_VS = 10
export const RIPPLE_AMPLITUDE = 0.2
const TAU = 2 * Math.PI

export type BridgeConfig = 1 | 2 | 4

export type WheatstoneInput = {
  /** Fractional resistance change δ in percent, −40 ≤ deltaPct ≤ +40. */
  deltaPct: number
  /** Active arm count: 1 = quarter, 2 = half push-pull, 4 = full bridge. */
  config: BridgeConfig
  /** Static DC supply drift in percent from 10 V, −20 ≤ supplyDriftPct ≤ +20. */
  supplyDriftPct: number
  /** Detector input resistance ratio R_g / R₀, 1 ≤ loadRatio ≤ 1000. */
  loadRatio: number
}

export type BridgeReading = {
  /** Arm resistances in ohms. */
  r1: number
  r2: number
  r3: number
  r4: number
  /** Open-circuit node voltages V_A and V_B (V). */
  vA: number
  vB: number
  /** Open-circuit Thévenin bridge voltage V_th = V_A − V_B (V). */
  vTh: number
  /** Exact linear small-signal prediction V_lin = config · V_live · δ / 4 (V). */
  vLinear: number
  /** Thévenin source resistance R_th (Ω). */
  rTh: number
  /** Loaded detector output voltage V_out = V_th · R_g / (R_g + R_th) (V). */
  vOut: number
  /** Loaded detector current I_g = V_out / R_g (mA). */
  currentMa: number
  /** Loading attenuation factor R_g / (R_g + R_th) ∈ (0, 1]. */
  loadingFactor: number
  /** Loading percentage drop 100 × (V_out − V_th) / V_th (≤ 0, or 0 when V_th = 0). */
  loadingDropPct: number
  /** Relative nonlinearity 100 × (V_th − V_lin) / V_lin (0 when δ = 0 or config = 2, 4). */
  nonlinearityPct: number
  /** Small-signal sensitivity dV_out/dδ at δ = 0 in µV per ppm (i.e. V per unit δ = µV per ppm). */
  microvoltsPerPpm: number
}

export type WheatstoneState = {
  input: WheatstoneInput
  /** Fractional resistance change δ = deltaPct / 100. */
  delta: number
  /** Static supply voltage V_s = 10 × (1 + supplyDriftPct / 100) (V). */
  vSupplyStatic: number
  /** Timeline fraction in [0, 1]. */
  fraction: number
  /** Instantaneous excitation ripple factor 1 + 0.20 sin(2π fraction). */
  rippleFactor: number
  /** Instantaneous excitation voltage V_live = V_s · rippleFactor (V). */
  vSupplyLive: number
  /** Detector resistance R_g = loadRatio · R₀ (Ω). */
  rLoad: number
  /** Full bridge solution at V_live. */
  live: BridgeReading
  /** Static bridge solution at V_s (independent of ripple). */
  nominal: BridgeReading
  /** Exact open-circuit quarter-bridge voltage at the same δ and V_live for comparison. */
  quarterVth: number
  /** Exact open-circuit half-bridge voltage at the same δ and V_live. */
  halfVth: number
  /** Exact open-circuit full-bridge voltage at the same δ and V_live. */
  fullVth: number
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

export function configLabel(config: BridgeConfig): string {
  if (config === 1) return 'quarter-bridge'
  if (config === 2) return 'half-bridge'
  return 'full-bridge'
}

/** Evaluate bridge resistances, Thévenin source and loaded output for a given supply voltage. */
export function solveBridge(
  delta: number,
  config: BridgeConfig,
  vSupply: number,
  loadRatio: number,
  r0 = NOMINAL_R0,
): BridgeReading {
  let r1 = r0
  let r2 = r0
  let r3 = r0
  let r4 = r0
  if (config === 1) {
    r2 = r0 * (1 + delta)
  } else if (config === 2) {
    r1 = r0 * (1 - delta)
    r2 = r0 * (1 + delta)
  } else {
    r1 = r0 * (1 - delta)
    r2 = r0 * (1 + delta)
    r3 = r0 * (1 + delta)
    r4 = r0 * (1 - delta)
  }

  const vA = vSupply * (r2 / (r1 + r2))
  const vB = vSupply * (r4 / (r3 + r4))
  const vTh = vSupply * ((r2 * r3 - r1 * r4) / ((r1 + r2) * (r3 + r4)))
  const vLinear = (config * vSupply * delta) / 4
  const rTh = (r1 * r2) / (r1 + r2) + (r3 * r4) / (r3 + r4)
  const rLoad = loadRatio * r0
  const loadingFactor = rLoad / (rLoad + rTh)
  const vOut = vTh * loadingFactor
  const currentMa = (vOut / rLoad) * 1000
  const loadingDropPct = (loadingFactor - 1) * 100
  const nonlinearityPct = Math.abs(vLinear) > 1e-12 ? ((vTh - vLinear) / vLinear) * 100 : 0
  // At δ = 0, R_th = R₀, so dV_out/dδ = (config/4) V_s · loadRatio / (loadRatio + 1).
  // Since 1 ppm is δ = 10⁻⁶, 1 V per unit δ equals 1 µV per ppm.
  const microvoltsPerPpm = (config / 4) * vSupply * (loadRatio / (loadRatio + 1))

  return {
    r1, r2, r3, r4,
    vA, vB, vTh, vLinear, rTh, vOut, currentMa,
    loadingFactor, loadingDropPct, nonlinearityPct, microvoltsPerPpm,
  }
}

/**
 * Quarter-bridge surface V_out(r_x, r_3) over the resistance-ratio plane where
 * r_x = R₂ / R₀, r_3 = R₄ / R₀, and R₁ = R₃ = R₀.
 * Vanishes identically on the diagonal null line r_x = r_3 regardless of V_s or R_g.
 */
export function bridgeSurfaceVoltage(
  rx: number,
  r3Ratio: number,
  vSupply: number,
  loadRatio: number,
): number {
  const fLeft = rx / (1 + rx)
  const fRight = r3Ratio / (1 + r3Ratio)
  const vTh = vSupply * (fLeft - fRight)
  const rThNorm = fLeft + fRight
  return vTh * (loadRatio / (loadRatio + rThNorm))
}

/** Exact closed-form formulas for the three open-circuit topologies (checked in tests). */
export const quarterBridgeFormula = (vSupply: number, delta: number) => (vSupply * delta) / (4 + 2 * delta)
export const halfBridgeFormula = (vSupply: number, delta: number) => (vSupply * delta) / 2
export const fullBridgeFormula = (vSupply: number, delta: number) => vSupply * delta

/** Full state for both the 3D lesson and the linked schematic/nonlinearity plate. */
export function wheatstoneState(input: WheatstoneInput, fraction: number): WheatstoneState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const delta = input.deltaPct / 100
  const vSupplyStatic = NOMINAL_VS * (1 + input.supplyDriftPct / 100)
  const rippleFactor = 1 + RIPPLE_AMPLITUDE * Math.sin(TAU * clampedFraction)
  const vSupplyLive = vSupplyStatic * rippleFactor
  const rLoad = input.loadRatio * NOMINAL_R0

  const live = solveBridge(delta, input.config, vSupplyLive, input.loadRatio)
  const nominal = solveBridge(delta, input.config, vSupplyStatic, input.loadRatio)

  return {
    input,
    delta,
    vSupplyStatic,
    fraction: clampedFraction,
    rippleFactor,
    vSupplyLive,
    rLoad,
    live,
    nominal,
    quarterVth: quarterBridgeFormula(vSupplyLive, delta),
    halfVth: halfBridgeFormula(vSupplyLive, delta),
    fullVth: fullBridgeFormula(vSupplyLive, delta),
  }
}
