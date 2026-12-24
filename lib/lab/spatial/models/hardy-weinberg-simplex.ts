/**
 * Hardy–Weinberg simplex and balancing selection: discrete-generation genotype trajectories
 * on the De Finetti triangle under viability selection and random mating.
 *
 * Conventions.
 * - Single autosomal locus with alleles A (frequency p) and a (frequency q = 1 − p).
 * - Genotype frequencies (D, H, R) = (freq(AA), freq(Aa), freq(aa)) satisfy D + H + R = 1
 *   and p = D + H / 2, q = R + H / 2.
 * - Relative viabilities (fitnesses) are normalised to the heterozygote:
 *     w_AA = 1 − s₁,   w_Aa = 1,   w_aa = 1 − s₂,
 *   with s₁ ∈ [0, 0.80] selection against AA and s₂ ∈ [0, 1.00] selection against aa.
 * - Initial state (generation 0) is specified by initial allele frequency p₀ and departure
 *   from Hardy–Weinberg F₀ (inbreeding coefficient):
 *     D₀ = p₀² + F p₀ q₀,   H₀ = 2 p₀ q₀ (1 − F),   R₀ = q₀² + F p₀ q₀,
 *   where F is clamped to the feasible simplex interval [−min(p₀/q₀, q₀/p₀), 1] so D₀, H₀, R₀ ≥ 0
 *   while preserving p₀ = D₀ + H₀/2 exactly.
 * - Exact discrete-generation recursion (viability selection on zygotes followed by random mating):
 *     w̄_t = D_t (1 − s₁) + H_t + R_t (1 − s₂) = 1 − s₁ D_t − s₂ R_t,
 *     p_{t+1} = (D_t (1 − s₁) + H_t / 2) / w̄_t,   q_{t+1} = 1 − p_{t+1},
 *     (D_{t+1}, H_{t+1}, R_{t+1}) = (p_{t+1}², 2 p_{t+1} q_{t+1}, q_{t+1}²).
 * - For t ≥ 1, every generation lies on the Hardy–Weinberg parabola H = 2pq, so
 *     w̄(p) = 1 − s₁ p² − s₂ q²   and   p' = (p²(1 − s₁) + pq) / w̄(p).
 * - Special regimes verified against independent closed forms in the tests:
 *   1. Neutral (s₁ = s₂ = 0): generation 1 snaps vertically at constant p to (p₀², 2p₀q₀, q₀²)
 *      and stays fixed forever.
 *   2. Recessive lethal (s₁ = 0, s₂ = 1) starting on HW: q_t = q₀ / (1 + t q₀), taking
 *      t = 1/q_target − 1/q₀ = 98 generations to drop from q₀ = 0.5 to q = 0.01.
 *   3. Balancing selection / heterozygote advantage (s₁ > 0, s₂ > 0): stable interior equilibrium
 *      q* = s₁ / (s₁ + s₂), p* = s₂ / (s₁ + s₂), w̄* = 1 − s₁ s₂ / (s₁ + s₂).
 */

export const GENERATIONS = 40

export type SelectionRegime = 'neutral' | 'balancing' | 'directional-a' | 'directional-A'

export type HardyWeinbergInput = {
  /** Selection coefficient s₂ against aa homozygotes, 0 ≤ s₂ ≤ 1. */
  s2: number
  /** Selection coefficient s₁ against AA homozygotes, 0 ≤ s₁ ≤ 0.8. */
  s1: number
  /** Initial frequency p₀ of allele A, 0.05 ≤ p₀ ≤ 0.95. */
  p0: number
  /** Requested initial departure F₀ from Hardy–Weinberg (negative = excess heterozygotes). */
  f0: number
}

export type GenerationPoint = {
  generation: number
  D: number
  H: number
  R: number
  p: number
  q: number
  /** Mean fitness w̄ of this generation's zygotes under (1 − s₁, 1, 1 − s₂). */
  meanFitness: number
  /** Wright's inbreeding / departure coefficient F = 1 − H / (2pq). */
  inbreeding: number
  /** True when the point sits on the Hardy–Weinberg parabola (|H − 2pq| < 1e-12). */
  onParabola: boolean
}

export type EquilibriumSummary = {
  regime: SelectionRegime
  pStar: number
  qStar: number
  DStar: number
  HStar: number
  RStar: number
  wStar: number
  /** Carrier-to-homozygote ratio H / R at the current generation, or null if R < 1e-12. */
  carrierRatioAtCurrent: number | null
}

export type HardyWeinbergState = {
  input: HardyWeinbergInput
  /** Effective initial F after clamping to the feasible simplex bounds for p₀. */
  effectiveF0: number
  /** Full trajectory from generation 0 through GENERATIONS (41 entries). */
  trajectory: GenerationPoint[]
  /** Timeline fraction in [0, 1]. */
  fraction: number
  /** Continuous generation t = fraction * GENERATIONS. */
  continuousGeneration: number
  /** Nearest discrete generation index 0..GENERATIONS for exact readouts. */
  generationIndex: number
  /** Exact state at `generationIndex`. */
  current: GenerationPoint
  /** Smoothly interpolated (D, H, R, w̄) along the trajectory for the moving 3D marker. */
  interpolated: { D: number; H: number; R: number; p: number; q: number; meanFitness: number }
  equilibrium: EquilibriumSummary
}

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Exact mean fitness for any genotype triple (D, H, R). */
export const meanFitnessAt = (D: number, _H: number, R: number, s1: number, s2: number) =>
  1 - s1 * D - s2 * R

/** Exact mean fitness on the Hardy–Weinberg parabola as a function of p = 1 − q. */
export const hwMeanFitness = (p: number, s1: number, s2: number) => {
  const q = 1 - p
  return 1 - s1 * p * p - s2 * q * q
}

/** Feasible bounds on Wright's F for a given allele frequency p₀ so D₀, H₀, R₀ ≥ 0. */
export function feasibleF(p0: number, requestedF: number): number {
  const q0 = 1 - p0
  const minF = -Math.min(p0 / q0, q0 / p0)
  return Math.min(1, Math.max(minF, requestedF))
}

/** Classify the selection regime from (s₁, s₂). */
export function classifyRegime(s1: number, s2: number): SelectionRegime {
  if (s1 <= 1e-12 && s2 <= 1e-12) return 'neutral'
  if (s1 > 1e-12 && s2 > 1e-12) return 'balancing'
  return s2 > 1e-12 ? 'directional-a' : 'directional-A'
}

/** Exact closed-form recessive lethal decay q_t = q₀ / (1 + t q₀) when s₁ = 0, s₂ = 1, F₀ = 0. */
export const recessiveLethalQ = (q0: number, generation: number) => q0 / (1 + generation * q0)

/** Generations required for a recessive lethal to drop from q₀ to qTarget (< q₀). */
export const recessiveLethalGenerations = (q0: number, qTarget: number) => 1 / qTarget - 1 / q0

/** Exact De Finetti barycentric coordinates (u ∈ [−1, 1], h ∈ [0, 1]) from (D, H, R). */
export function simplexCoords(D: number, H: number, R: number): { u: number; h: number } {
  // u = R − D = q − p = 2q − 1 runs from −1 at AA (q=0) to +1 at aa (q=1); h = H runs 0 to 1.
  return { u: R - D, h: H }
}

/** Step one generation forward under viability selection and random mating. */
export function stepGeneration(prev: GenerationPoint, s1: number, s2: number): GenerationPoint {
  const wBar = meanFitnessAt(prev.D, prev.H, prev.R, s1, s2)
  const pNext = Math.min(1, Math.max(0, (prev.D * (1 - s1) + 0.5 * prev.H) / wBar))
  const qNext = 1 - pNext
  const D = pNext * pNext
  const H = 2 * pNext * qNext
  const R = qNext * qNext
  return {
    generation: prev.generation + 1,
    D,
    H,
    R,
    p: pNext,
    q: qNext,
    meanFitness: meanFitnessAt(D, H, R, s1, s2),
    inbreeding: 0,
    onParabola: true,
  }
}

/** Compute the full deterministic trajectory and equilibrium summary. */
export function hardyWeinbergState(input: HardyWeinbergInput, fraction: number): HardyWeinbergState {
  const { s1, s2, p0, f0 } = input
  const q0 = 1 - p0
  const effectiveF0 = feasibleF(p0, f0)
  const D0 = p0 * p0 + effectiveF0 * p0 * q0
  const H0 = 2 * p0 * q0 * (1 - effectiveF0)
  const R0 = q0 * q0 + effectiveF0 * p0 * q0
  const gen0: GenerationPoint = {
    generation: 0,
    D: D0,
    H: H0,
    R: R0,
    p: p0,
    q: q0,
    meanFitness: meanFitnessAt(D0, H0, R0, s1, s2),
    inbreeding: effectiveF0,
    onParabola: Math.abs(H0 - 2 * p0 * q0) < 1e-12,
  }

  const trajectory: GenerationPoint[] = [gen0]
  for (let t = 0; t < GENERATIONS; t++) {
    trajectory.push(stepGeneration(trajectory[t], s1, s2))
  }

  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const continuousGeneration = clampedFraction * GENERATIONS
  const generationIndex = Math.round(continuousGeneration)
  const current = trajectory[generationIndex]

  const lo = Math.floor(continuousGeneration)
  const hi = Math.min(GENERATIONS, lo + 1)
  const alpha = continuousGeneration - lo
  const a = trajectory[lo]
  const b = trajectory[hi]
  const D = a.D + (b.D - a.D) * alpha
  const H = a.H + (b.H - a.H) * alpha
  const R = a.R + (b.R - a.R) * alpha
  const p = D + 0.5 * H
  const q = 1 - p
  const interpolated = { D, H, R, p, q, meanFitness: meanFitnessAt(D, H, R, s1, s2) }

  const regime = classifyRegime(s1, s2)
  let qStar: number
  if (regime === 'balancing') qStar = s1 / (s1 + s2)
  else if (regime === 'directional-a') qStar = 0
  else if (regime === 'directional-A') qStar = 1
  else qStar = q0

  const pStar = 1 - qStar
  const DStar = pStar * pStar
  const HStar = 2 * pStar * qStar
  const RStar = qStar * qStar
  const wStar = meanFitnessAt(DStar, HStar, RStar, s1, s2)

  return {
    input,
    effectiveF0,
    trajectory,
    fraction: clampedFraction,
    continuousGeneration,
    generationIndex,
    current,
    interpolated,
    equilibrium: {
      regime,
      pStar,
      qStar,
      DStar,
      HStar,
      RStar,
      wStar,
      carrierRatioAtCurrent: current.R > 1e-12 ? current.H / current.R : null,
    },
  }
}
