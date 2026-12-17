/**
 * Kimura diffusion approximation and exact discrete diploid Wright-Fisher Markov chain
 * under genetic drift and genic (additive) selection.
 *
 * Conventions and units.
 * - Population: a diploid panmictic population of effective size N_e holds M = 2 N_e allele copies
 *   at a single biallelic locus (focal allele A at frequency x = i / M in [0, 1], wild-type a at 1 - x).
 * - Additive (semidominant, h = 1/2) fitness scheme: w_aa = 1, w_Aa = 1 + s, w_AA = 1 + 2s, where
 *   s is the per-copy selective advantage of allele A (positive = beneficial, 0 = neutral,
 *   negative = deleterious). After deterministic viability selection, the expected frequency in
 *   the gamete pool is p'(x; s) = x(1 + s + s x) / (1 + 2 s x), with per-generation drift
 *   M_delta(x) = s x(1 - x) + O(s^2) and sampling variance V_delta(x) = x(1 - x) / (2 N_e).
 * - Scaled selection parameter: gamma = 2 N_e s (dimensionless), so 4 N_e s = 2 gamma.
 *   Kimura's (1962) diffusion fixation probability is
 *     u(p_0; gamma) = (1 - exp(-2 gamma p_0)) / (1 - exp(-2 gamma)),
 *   which reduces smoothly to u(p_0; 0) = p_0 in the neutral limit and to Haldane's 2s asymptote
 *   for a single mutant p_0 = 1 / (2 N_e) when 4 N_e s >> 1 and s << 1.
 * - Scaled time: tau = t / (2 N_e) in coalescent time units (dimensionless), where t is discrete
 *   generation count. The horizon is TAU_MAX = 2.0 (4 N_e generations).
 * - Exact discrete Markov chain: N_GRID = 30 diploid individuals (TWO_N_GRID = 60 allele copies,
 *   states i = 0..60). Column-stochastic transition matrix P_{i,j} = Binom(M, i; p'(j/M)) with
 *   absorbing states i = 0 (extinction) and i = M (fixation). Interior probability density is
 *   f(x_i, t) = M * P(i, t) so P_ext(t) + P_fix(t) + sum_{i=1}^{M-1} f(x_i, t) * (1/M) = 1.
 * - Mean heterozygosity: H(t) = E[2 x(1 - x)] = sum_{i=1}^{M-1} 2 (i/M)(1 - i/M) P(i, t).
 *   At neutrality (gamma = 0), H(t) = H(0) * (1 - 1/M)^t exactly at every generation.
 */

export const N_GRID = 30
export const TWO_N_GRID = 2 * N_GRID
export const TAU_MAX = 2.0
export const MAX_GENERATIONS = Math.round(TAU_MAX * TWO_N_GRID)

/** Reference diploid population size for the headline single-mutant calculation. */
export const WORKED_N = 1000
export const WORKED_S = 0.02

export type WrightFisherControls = {
  /** Scaled selection parameter gamma = 2 N_e s, dimensionless. */
  selection: number
  /** Initial focal allele frequency p_0 in (0, 1). */
  p0: number
}

export type GenerationSnapshot = {
  generation: number
  tau: number
  /** Full discrete probability vector over states i = 0..TWO_N_GRID (sums to 1). */
  probs: Float64Array
  /** Interior probability density f(x_i, t) = M * P(i, t) for states i = 0..TWO_N_GRID (0 at walls). */
  density: Float64Array
  extinctionMass: number
  fixationMass: number
  polymorphicMass: number
  meanFreq: number
  heterozygosity: number
  deterministicFreq: number
}

export type ChainEvolution = {
  selection: number
  p0: number
  twoN: number
  sGrid: number
  kimuraFixationProb: number
  discreteFixationProb: number
  discreteMeanAbsTau: number
  initialHeterozygosity: number
  snapshots: GenerationSnapshot[]
}

export type DiffusionFrameState = {
  selection: number
  p0: number
  fraction: number
  tau: number
  generation: number
  evolution: ChainEvolution
  neutralEvolution: ChainEvolution
  snapshot: GenerationSnapshot
  neutralSnapshot: GenerationSnapshot
  singleMutantS: number
  singleMutantFixation: number
}

/**
 * Kimura (1962) diffusion fixation probability u(p_0) = (1 - exp(-4 N_e s p_0)) / (1 - exp(-4 N_e s)),
 * parametrised by scaled selection gamma = 2 N_e s (so alpha = 4 N_e s = 2 gamma).
 * Numerically stable for all real gamma, with smooth reduction to u(p_0) = p_0 at gamma = 0.
 */
export function kimuraFixation(p0: number, scaledSelection: number): number {
  const p = Math.min(1, Math.max(0, p0))
  if (p <= 0) return 0
  if (p >= 1) return 1
  const alpha = 2 * scaledSelection
  if (Math.abs(alpha) <= 1e-6) {
    return p * (1 + 0.5 * alpha * (1 - p) + (alpha * alpha * (1 - p) * (1 - 2 * p)) / 12)
  }
  if (alpha > 0) {
    return -Math.expm1(-alpha * p) / -Math.expm1(-alpha)
  }
  const beta = -alpha
  return Math.exp(-beta * (1 - p)) * (-Math.expm1(-beta * p) / -Math.expm1(-beta))
}

/** Kimura fixation probability for a single new mutant copy p_0 = 1 / (2 N) in a diploid population of size N. */
export function kimuraSingleMutant(populationN: number, s: number): number {
  const twoN = 2 * populationN
  return kimuraFixation(1 / twoN, twoN * s)
}

/** Haldane (1927) large-population weak-selection asymptote u ≈ 2s for beneficial single mutants. */
export function haldaneAsymptote(s: number): number {
  return s <= 0 ? 0 : Math.min(1, 2 * s)
}

/**
 * Exact survival probability of a Poisson Galton-Watson branching process with mean offspring 1 + s,
 * solving 1 - u = exp(-(1 + s) u) via Newton-Raphson iteration.
 */
export function poissonBranchingFixation(s: number): number {
  if (s <= 0) return 0
  let u = Math.min(0.999999, 2 * s / (1 + s))
  const lambda = 1 + s
  for (let iter = 0; iter < 30; iter++) {
    const e = Math.exp(-lambda * u)
    const f = 1 - u - e
    const df = -1 + lambda * e
    const step = f / df
    u -= step
    if (Math.abs(step) < 1e-14) break
  }
  return Math.min(1, Math.max(0, u))
}

/** Deterministic logistic allele-frequency trajectory dx/dtau = gamma x(1 - x) in scaled time tau = t / (2 N_e). */
export function deterministicLogistic(p0: number, scaledSelection: number, tau: number): number {
  const p = Math.min(1, Math.max(0, p0))
  if (p <= 0) return 0
  if (p >= 1) return 1
  const exponent = -scaledSelection * tau
  if (exponent > 500) return 0
  if (exponent < -500) return 1
  return p / (p + (1 - p) * Math.exp(exponent))
}

/** Neutral Kimura-Ohta (1969) diffusion mean time to absorption (extinction or fixation) in units of 2 N_e generations. */
export function neutralMeanAbsorptionTau(p0: number): number {
  const p = Math.min(1, Math.max(0, p0))
  if (p <= 0 || p >= 1) return 0
  return -2 * (p * Math.log(p) + (1 - p) * Math.log(1 - p))
}

/** Neutral Kimura-Ohta (1969) diffusion conditional mean time to fixation in units of 2 N_e generations. */
export function neutralMeanFixationTau(p0: number): number {
  const p = Math.min(1, Math.max(0, p0))
  if (p <= 1e-12) return 2
  if (p >= 1) return 0
  return (-2 * (1 - p) * Math.log(1 - p)) / p
}

/** Post-selection allele frequency under diploid additive selection w_aa = 1, w_Aa = 1 + s, w_AA = 1 + 2s. */
export function postSelectionFreq(x: number, s: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const wAA = Math.max(1e-9, 1 + 2 * s)
  const wAa = Math.max(1e-9, 1 + s)
  const wBar = x * x * wAA + 2 * x * (1 - x) * wAa + (1 - x) * (1 - x)
  return Math.min(1, Math.max(0, (x * x * wAA + x * (1 - x) * wAa) / wBar))
}

const logFactCache = new Map<number, Float64Array>()
function getLogFactorials(m: number): Float64Array {
  const hit = logFactCache.get(m)
  if (hit) return hit
  const table = new Float64Array(m + 1)
  for (let i = 1; i <= m; i++) table[i] = table[i - 1] + Math.log(i)
  logFactCache.set(m, table)
  return table
}

export type TransitionMatrix = {
  twoN: number
  s: number
  /** Column-major flat array of length (twoN + 1)^2: entry P[i, j] = data[j * (twoN + 1) + i]. */
  data: Float64Array
}

/**
 * Build the exact discrete Wright-Fisher column-stochastic transition matrix
 * P_{i, j} = Binom(2N, i; p'_j) for i, j in {0, ..., 2N}, absorbed at 0 and 2N.
 */
export function buildTransitionMatrix(twoN: number, s: number): TransitionMatrix {
  const size = twoN + 1
  const data = new Float64Array(size * size)
  const logFact = getLogFactorials(twoN)
  const logM = logFact[twoN]

  // Absorbing boundaries: state 0 stays at 0, state 2N stays at 2N.
  data[0] = 1
  data[twoN * size + twoN] = 1

  for (let j = 1; j < twoN; j++) {
    const colOffset = j * size
    const pPrime = postSelectionFreq(j / twoN, s)
    const logP = Math.log(pPrime)
    const logQ = Math.log(1 - pPrime)
    let colSum = 0
    for (let i = 0; i <= twoN; i++) {
      const prob = Math.exp(logM - logFact[i] - logFact[twoN - i] + i * logP + (twoN - i) * logQ)
      data[colOffset + i] = prob
      colSum += prob
    }
    if (colSum > 0) {
      const inv = 1 / colSum
      for (let i = 0; i <= twoN; i++) data[colOffset + i] *= inv
    }
  }
  return { twoN, s, data }
}

/**
 * Solve a dense n x n linear system A x = b by Gaussian elimination with partial pivoting.
 * Mutates copies internally; inputs are untouched.
 */
function solveLinearSystem(a: Float64Array, b: Float64Array, n: number): Float64Array {
  const mat = new Float64Array(a)
  const rhs = new Float64Array(b)
  for (let col = 0; col < n; col++) {
    let pivotRow = col
    let maxVal = Math.abs(mat[col * n + col])
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(mat[row * n + col])
      if (v > maxVal) { maxVal = v; pivotRow = row }
    }
    if (pivotRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = mat[col * n + k]
        mat[col * n + k] = mat[pivotRow * n + k]
        mat[pivotRow * n + k] = tmp
      }
      const tmpR = rhs[col]
      rhs[col] = rhs[pivotRow]
      rhs[pivotRow] = tmpR
    }
    const pivot = mat[col * n + col]
    if (Math.abs(pivot) < 1e-15) continue
    for (let row = col + 1; row < n; row++) {
      const factor = mat[row * n + col] / pivot
      if (factor === 0) continue
      mat[row * n + col] = 0
      for (let k = col + 1; k < n; k++) mat[row * n + k] -= factor * mat[col * n + k]
      rhs[row] -= factor * rhs[col]
    }
  }
  const x = new Float64Array(n)
  for (let row = n - 1; row >= 0; row--) {
    let sum = rhs[row]
    for (let k = row + 1; k < n; k++) sum -= mat[row * n + k] * x[k]
    x[row] = sum / mat[row * n + row]
  }
  return x
}

/**
 * Exact absorbing-Markov-chain quantities for a discrete Wright-Fisher chain:
 * - fixation[j]: exact fixation probability starting from j copies (0..2N), solving (I - Q^T) u = r.
 * - meanAbsGens[j]: exact mean generations to absorption from j copies, solving (I - Q^T) T = 1.
 */
export function solveDiscreteAbsorption(matrix: TransitionMatrix): {
  fixation: Float64Array
  meanAbsGens: Float64Array
} {
  const { twoN, data } = matrix
  const size = twoN + 1
  const n = twoN - 1
  const a = new Float64Array(n * n)
  const rhsFix = new Float64Array(n)
  const rhsTime = new Float64Array(n)

  for (let row = 0; row < n; row++) {
    const j = row + 1
    const colOffset = j * size
    for (let col = 0; col < n; col++) {
      const i = col + 1
      a[row * n + col] = (row === col ? 1 : 0) - data[colOffset + i]
    }
    rhsFix[row] = data[colOffset + twoN]
    rhsTime[row] = 1
  }

  const uInterior = solveLinearSystem(a, rhsFix, n)
  const tInterior = solveLinearSystem(a, rhsTime, n)

  const fixation = new Float64Array(size)
  const meanAbsGens = new Float64Array(size)
  fixation[0] = 0
  fixation[twoN] = 1
  for (let row = 0; row < n; row++) {
    fixation[row + 1] = Math.min(1, Math.max(0, uInterior[row]))
    meanAbsGens[row + 1] = Math.max(0, tInterior[row])
  }
  return { fixation, meanAbsGens }
}

/** Convenience helper: exact discrete Wright-Fisher fixation probability for any (twoN, s, initialCopies). */
export function exactWrightFisherFixation(twoN: number, s: number, initialCopies: number): number {
  const matrix = buildTransitionMatrix(twoN, s)
  const { fixation } = solveDiscreteAbsorption(matrix)
  const clamped = Math.min(twoN, Math.max(0, initialCopies))
  const lo = Math.floor(clamped)
  const hi = Math.min(twoN, lo + 1)
  const w = clamped - lo
  return fixation[lo] * (1 - w) + fixation[hi] * w
}

type MatrixEntry = {
  matrix: TransitionMatrix
  fixation: Float64Array
  meanAbsGens: Float64Array
}

const matrixCache = new Map<string, MatrixEntry>()
function getGridMatrix(selection: number): MatrixEntry {
  const key = selection.toFixed(6)
  const hit = matrixCache.get(key)
  if (hit) return hit
  const sGrid = selection / TWO_N_GRID
  const matrix = buildTransitionMatrix(TWO_N_GRID, sGrid)
  const { fixation, meanAbsGens } = solveDiscreteAbsorption(matrix)
  const entry: MatrixEntry = { matrix, fixation, meanAbsGens }
  if (matrixCache.size > 64) matrixCache.clear()
  matrixCache.set(key, entry)
  return entry
}

function makeSnapshot(
  probs: Float64Array,
  generation: number,
  twoN: number,
  selection: number,
  p0: number,
): GenerationSnapshot {
  const tau = generation / twoN
  const density = new Float64Array(twoN + 1)
  let polymorphicMass = 0
  let meanFreq = probs[twoN]
  let heterozygosity = 0
  for (let i = 1; i < twoN; i++) {
    const prob = probs[i]
    const x = i / twoN
    density[i] = prob * twoN
    polymorphicMass += prob
    meanFreq += x * prob
    heterozygosity += 2 * x * (1 - x) * prob
  }
  return {
    generation,
    tau,
    probs,
    density,
    extinctionMass: probs[0],
    fixationMass: probs[twoN],
    polymorphicMass,
    meanFreq,
    heterozygosity,
    deterministicFreq: deterministicLogistic(p0, selection, tau),
  }
}

const evolutionCache = new Map<string, ChainEvolution>()

/**
 * Evolve the exact discrete Wright-Fisher distribution over MAX_GENERATIONS generations
 * (tau = 0 to TAU_MAX = 2.0) on the TWO_N_GRID = 60 allele grid. Cached on (selection, p0).
 */
export function evolveWrightFisher(selection: number, p0: number): ChainEvolution {
  const p = Math.min(1 - 1e-6, Math.max(1e-6, p0))
  const key = `${selection.toFixed(6)}|${p.toFixed(6)}`
  const hit = evolutionCache.get(key)
  if (hit) return hit

  const { matrix, fixation, meanAbsGens } = getGridMatrix(selection)
  const twoN = TWO_N_GRID
  const size = twoN + 1
  const data = matrix.data

  const initial = new Float64Array(size)
  const pos = p * twoN
  const lo = Math.floor(pos)
  const hi = Math.min(twoN, lo + 1)
  const frac = pos - lo
  initial[lo] += 1 - frac
  initial[hi] += frac

  const discreteFixationProb = fixation[lo] * (1 - frac) + fixation[hi] * frac
  const discreteMeanAbsTau = (meanAbsGens[lo] * (1 - frac) + meanAbsGens[hi] * frac) / twoN

  const snapshots: GenerationSnapshot[] = new Array(MAX_GENERATIONS + 1)
  let current = initial
  snapshots[0] = makeSnapshot(current, 0, twoN, selection, p)

  for (let gen = 1; gen <= MAX_GENERATIONS; gen++) {
    const next = new Float64Array(size)
    next[0] = current[0]
    next[twoN] = current[twoN]
    for (let j = 1; j < twoN; j++) {
      const weight = current[j]
      if (weight <= 0) continue
      const colOffset = j * size
      for (let i = 0; i <= twoN; i++) {
        next[i] += data[colOffset + i] * weight
      }
    }
    current = next
    snapshots[gen] = makeSnapshot(current, gen, twoN, selection, p)
  }

  const evolution: ChainEvolution = {
    selection,
    p0: p,
    twoN,
    sGrid: selection / twoN,
    kimuraFixationProb: kimuraFixation(p, selection),
    discreteFixationProb,
    discreteMeanAbsTau,
    initialHeterozygosity: snapshots[0].heterozygosity,
    snapshots,
  }
  if (evolutionCache.size > 64) evolutionCache.clear()
  evolutionCache.set(key, evolution)
  return evolution
}

let cachedFrame: { key: string; state: DiffusionFrameState } | undefined

/**
 * Full Lab frame state at scaled selection `selection` (2 N_e s), initial frequency `p0`,
 * and timeline fraction in [0, 1]. Cached on its inputs so scene, readouts, and plate share one calculation.
 */
export function diffusionState({ selection, p0 }: WrightFisherControls, fraction: number): DiffusionFrameState {
  const f = Math.min(1, Math.max(0, fraction))
  const generation = Math.round(f * MAX_GENERATIONS)
  const key = `${selection.toFixed(6)}|${p0.toFixed(6)}|${generation}`
  if (cachedFrame?.key === key) return cachedFrame.state

  const evolution = evolveWrightFisher(selection, p0)
  const neutralEvolution = selection === 0 ? evolution : evolveWrightFisher(0, p0)
  const snapshot = evolution.snapshots[generation]
  const neutralSnapshot = neutralEvolution.snapshots[generation]
  const singleMutantS = selection / (2 * WORKED_N)
  const singleMutantFixation = kimuraSingleMutant(WORKED_N, singleMutantS)

  const state: DiffusionFrameState = {
    selection,
    p0: evolution.p0,
    fraction: f,
    tau: snapshot.tau,
    generation,
    evolution,
    neutralEvolution,
    snapshot,
    neutralSnapshot,
    singleMutantS,
    singleMutantFixation,
  }
  cachedFrame = { key, state }
  return state
}
