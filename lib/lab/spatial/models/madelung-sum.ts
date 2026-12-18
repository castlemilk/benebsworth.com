/**
 * The Madelung constant as a conditionally convergent lattice sum, for rock salt (NaCl) and
 * caesium chloride (CsCl), summed four ways and checked against an Ewald sum.
 *
 * Conventions and units.
 * - Point charges ±e on the ideal lattice. The reference ion is the cation at the origin (+e).
 * - Lattice sites are integer triples (i, j, k) in units of the spacing d between neighbouring ion
 *   planes along a cube axis.
 *     NaCl: every integer point is occupied, charge (−1)^(i+j+k) in units of e, and d = r₀.
 *     CsCl: points whose three coordinates share a parity; all even is Cs⁺ (+1), all odd is Cl⁻ (−1).
 *           Here d = a/2 and the nearest-neighbour distance is r₀ = √3 d.
 * - Distances are quoted in units of the nearest-neighbour distance r₀.
 * - Madelung constant: M = −Σ′ q_j / (r_j / r₀), summed over every other ion, so that the Coulomb
 *   energy of one ion pair is E = −M e² / (4πε₀ r₀). M > 0 means the lattice is bound.
 * - A "partial sum" is the same expression restricted to a finite region around the reference ion:
 *     sphere           every ion with r ≤ R, whole charges, added shell by shell in order of distance
 *     neutral-sphere   the same ions plus a charge −Q spread on the sphere of radius R, where Q is the
 *                      net charge inside including the reference ion, so the term +Q/R is added to M
 *     cube             every ion with max(|i|, |j|, |k|) ≤ N, whole charges
 *     evjen            the same cube with weights ½ on faces, ¼ on edges, ⅛ on corners (Evjen 1932)
 * - Region size n: sphere radius R = n r₀, or cube half-width N = n planes (n d).
 * - Energies are molar, in kJ/mol, with N_A e²/(4πε₀) = 1389.35 kJ Å/mol from the SI constants.
 */

export const TAU = 2 * Math.PI

export const STRUCTURE_KEYS = ['nacl', 'cscl'] as const
export type StructureKey = typeof STRUCTURE_KEYS[number]
export const METHOD_KEYS = ['sphere', 'neutral-sphere', 'cube', 'evjen'] as const
export type MethodKey = typeof METHOD_KEYS[number]

export const MIN_SIZE = 1
/** Largest region the 3D scene draws (a 9 × 9 × 9 rock-salt block is 729 ions). */
export const MAX_SIZE = 4
/** Largest region the plate plots. */
export const PLATE_SIZE = 8

export type StructureInfo = {
  key: StructureKey
  name: string
  formula: string
  cation: string
  anion: string
  /** Nearest-neighbour distance in units of the plane spacing d. */
  r0OverD: number
  /** Number of nearest neighbours. */
  coordination: number
  /** Nearest-neighbour distance at room temperature, in ångström (an input, not a result). */
  r0Angstrom: number
}

export const STRUCTURES: Record<StructureKey, StructureInfo> = {
  nacl: { key: 'nacl', name: 'Rock salt', formula: 'NaCl', cation: 'Na⁺', anion: 'Cl⁻', r0OverD: 1, coordination: 6, r0Angstrom: 2.82 },
  cscl: { key: 'cscl', name: 'Caesium chloride', formula: 'CsCl', cation: 'Cs⁺', anion: 'Cl⁻', r0OverD: Math.sqrt(3), coordination: 8, r0Angstrom: 3.57 },
}

export const METHOD_LABELS: Record<MethodKey, string> = {
  sphere: 'spheres, whole ions',
  'neutral-sphere': 'spheres, neutralised',
  cube: 'cubes, whole ions',
  evjen: 'cubes, Evjen fractions',
}

/** Charge of the ion at grid point (i, j, k) in units of e, or 0 where the structure has no site. */
export function siteCharge(structure: StructureKey, i: number, j: number, k: number): number {
  const parity = (value: number) => Math.abs(value) % 2
  if (structure === 'nacl') return parity(i + j + k) === 0 ? 1 : -1
  const [a, b, c] = [parity(i), parity(j), parity(k)]
  if (a !== b || b !== c) return 0
  return a === 0 ? 1 : -1
}

export type Shell = {
  /** Squared distance in units of d² (an integer). */
  n2: number
  /** Distance in units of r₀. */
  distance: number
  /** Number of ions at this distance. */
  count: number
  /** Their total charge in units of e. */
  charge: number
}

/** Every occupied shell out to `radius` (in r₀), nearest first. */
export function latticeShells(structure: StructureKey, radius: number): Shell[] {
  const { r0OverD } = STRUCTURES[structure]
  const maxN2 = Math.floor(radius * radius * r0OverD * r0OverD + 1e-9)
  const reach = Math.floor(Math.sqrt(maxN2))
  const count = new Map<number, number>()
  const charge = new Map<number, number>()
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      for (let k = -reach; k <= reach; k++) {
        const n2 = i * i + j * j + k * k
        if (n2 === 0 || n2 > maxN2) continue
        const q = siteCharge(structure, i, j, k)
        if (q === 0) continue
        count.set(n2, (count.get(n2) ?? 0) + 1)
        charge.set(n2, (charge.get(n2) ?? 0) + q)
      }
    }
  }
  return [...count.keys()].sort((a, b) => a - b).map(n2 => ({
    n2,
    distance: Math.sqrt(n2) / r0OverD,
    count: count.get(n2)!,
    charge: charge.get(n2)!,
  }))
}

export type SphereStep = Shell & {
  /** This shell's contribution to M: −(shell charge) / distance. */
  term: number
  /** Whole-ion partial sum out to and including this shell. */
  sum: number
  /** Net charge inside the sphere including the reference ion, in e. */
  netCharge: number
  /** Charge-neutralised partial sum: sum + netCharge / distance. */
  neutralised: number
  /** Number of neighbours inside the sphere. */
  ions: number
}

const sphereCache = new Map<StructureKey, SphereStep[]>()

/** Shell-by-shell partial sums of the whole-ion sphere and of its charge-neutralised version. */
export function sphereSteps(structure: StructureKey, radius: number): SphereStep[] {
  if (radius <= PLATE_SIZE) {
    let cached = sphereCache.get(structure)
    if (!cached) {
      cached = computeSphereSteps(structure, PLATE_SIZE)
      sphereCache.set(structure, cached)
    }
    return cached.filter(step => step.distance <= radius + 1e-9)
  }
  return computeSphereSteps(structure, radius)
}

function computeSphereSteps(structure: StructureKey, radius: number): SphereStep[] {
  let sum = 0
  let netCharge = 1
  let ions = 0
  return latticeShells(structure, radius).map(shell => {
    const term = -shell.charge / shell.distance
    sum += term
    netCharge += shell.charge
    ions += shell.count
    return { ...shell, term, sum, netCharge, neutralised: sum + netCharge / shell.distance, ions }
  })
}

export type CubeWeighting = 'whole' | 'evjen'

export type RegionIon = {
  i: number
  j: number
  k: number
  /** Charge in units of e. */
  q: number
  /** Fraction of the ion counted: 1, ½, ¼ or ⅛. */
  weight: number
}

/** The ions of a cube of half-width N planes, excluding the reference ion. */
export function cubeIons(structure: StructureKey, halfWidth: number, weighting: CubeWeighting): RegionIon[] {
  const N = Math.max(1, Math.round(halfWidth))
  const ions: RegionIon[] = []
  for (let i = -N; i <= N; i++) {
    for (let j = -N; j <= N; j++) {
      for (let k = -N; k <= N; k++) {
        if (i === 0 && j === 0 && k === 0) continue
        const q = siteCharge(structure, i, j, k)
        if (q === 0) continue
        let weight = 1
        if (weighting === 'evjen') {
          if (Math.abs(i) === N) weight *= 0.5
          if (Math.abs(j) === N) weight *= 0.5
          if (Math.abs(k) === N) weight *= 0.5
        }
        ions.push({ i, j, k, q, weight })
      }
    }
  }
  return ions
}

/** The whole ions inside a sphere of the given radius (in r₀), excluding the reference ion. */
export function sphereIons(structure: StructureKey, radius: number): RegionIon[] {
  const { r0OverD } = STRUCTURES[structure]
  const maxN2 = Math.floor(radius * radius * r0OverD * r0OverD + 1e-9)
  const reach = Math.floor(Math.sqrt(maxN2))
  const ions: RegionIon[] = []
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      for (let k = -reach; k <= reach; k++) {
        const n2 = i * i + j * j + k * k
        if (n2 === 0 || n2 > maxN2) continue
        const q = siteCharge(structure, i, j, k)
        if (q !== 0) ions.push({ i, j, k, q, weight: 1 })
      }
    }
  }
  return ions
}

export type CubeStep = {
  /** Half-width in planes. */
  halfWidth: number
  /** Partial sum of M. */
  sum: number
  /** Net charge of the cube including the reference ion, in e. */
  netCharge: number
  /** Number of neighbours that carry a non-zero weight. */
  ions: number
  /** How many neighbours are counted whole, as halves (faces), quarters (edges) and eighths (corners). */
  weights: { full: number; half: number; quarter: number; eighth: number }
  /** Second moment Σ w q r² of the block about the reference ion, in e d². */
  secondMoment: number
}

const cubeCache = new Map<string, CubeStep>()

export function cubeStep(structure: StructureKey, halfWidth: number, weighting: CubeWeighting): CubeStep {
  const N = Math.max(1, Math.round(halfWidth))
  const key = `${structure}:${weighting}:${N}`
  let cached = cubeCache.get(key)
  if (!cached) {
    cached = computeCubeStep(structure, N, weighting)
    cubeCache.set(key, cached)
  }
  return cached
}

function computeCubeStep(structure: StructureKey, N: number, weighting: CubeWeighting): CubeStep {
  const { r0OverD } = STRUCTURES[structure]
  let sum = 0
  let netCharge = 1
  let secondMoment = 0
  const weights = { full: 0, half: 0, quarter: 0, eighth: 0 }
  const ions = cubeIons(structure, N, weighting)
  for (const ion of ions) {
    const n2 = ion.i * ion.i + ion.j * ion.j + ion.k * ion.k
    sum -= (ion.weight * ion.q * r0OverD) / Math.sqrt(n2)
    netCharge += ion.weight * ion.q
    secondMoment += ion.weight * ion.q * n2
    if (ion.weight === 1) weights.full++
    else if (ion.weight === 0.5) weights.half++
    else if (ion.weight === 0.25) weights.quarter++
    else weights.eighth++
  }
  return { halfWidth: N, sum, netCharge, ions: ions.length, weights, secondMoment }
}

/**
 * Offset of an Evjen block's limit from the Madelung constant.
 *
 * A block assembled from neutral, dipole-free cells has a mean inner potential
 * −(2π/3V) Σ_cell q r² (Gaussian units) that an Ewald sum omits with its k = 0 term. In units of M
 * that is ΔM = (2π/3) (r₀/d) T_N / V_N, with T_N the block's second moment and V_N = (2N)³ its
 * volume in d³. It vanishes for rock salt and equals ±π√3/4 for caesium chloride, positive when
 * the faces of the block are cation planes (N even).
 */
export function evjenTerminationShift(structure: StructureKey, halfWidth: number): number {
  const N = Math.max(1, Math.round(halfWidth))
  const { secondMoment } = cubeStep(structure, N, 'evjen')
  return ((2 * Math.PI) / 3) * STRUCTURES[structure].r0OverD * (secondMoment / Math.pow(2 * N, 3))
}

/**
 * Complementary error function to about 1e-15 absolute: the confluent series
 * erf x = (2/√π) e^(−x²) Σ 2ⁿ x^(2n+1) / (2n+1)!! below 2.5 and the Laplace continued fraction above.
 */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x)
  if (x < 2.5) {
    let term = x
    let sum = x
    for (let n = 1; n < 200; n++) {
      term *= (2 * x * x) / (2 * n + 1)
      sum += term
      if (term < 1e-17 * sum) break
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum
  }
  let f = x
  for (let k = 80; k >= 1; k--) f = x + k / 2 / f
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * f)
}

export type EwaldStructure = StructureKey | 'zincblende'

type EwaldCell = { cell: number; r0: number; ions: { p: [number, number, number]; q: number }[] }

function ewaldCell(structure: EwaldStructure): EwaldCell {
  if (structure === 'nacl') {
    // Conventional cube of side 2d: four cations and four anions.
    const ions: EwaldCell['ions'] = []
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
      ions.push({ p: [i, j, k], q: (i + j + k) % 2 === 0 ? 1 : -1 })
    }
    return { cell: 2, r0: 1, ions }
  }
  if (structure === 'cscl') {
    return { cell: 2, r0: Math.sqrt(3), ions: [{ p: [0, 0, 0], q: 1 }, { p: [1, 1, 1], q: -1 }] }
  }
  // Zincblende: fcc cations plus anions displaced by a quarter of the body diagonal, cube side 4.
  const fcc: [number, number, number][] = [[0, 0, 0], [2, 2, 0], [2, 0, 2], [0, 2, 2]]
  const ions: EwaldCell['ions'] = []
  for (const [x, y, z] of fcc) {
    ions.push({ p: [x, y, z], q: 1 })
    ions.push({ p: [x + 1, y + 1, z + 1], q: -1 })
  }
  return { cell: 4, r0: Math.sqrt(3), ions }
}

/**
 * Madelung constant by Ewald summation (tin-foil boundary, k = 0 term omitted):
 * φ = Σ q erfc(αr)/r + (4π/V) Σ_{k≠0} e^(−k²/4α²)/k² Σ q cos(k·r) − 2α/√π, and M = −φ r₀.
 * `alphaCell` is α times the cell edge; the answer must not depend on it.
 */
export function madelungEwald(structure: EwaldStructure, alphaCell = 3.4): number {
  const { cell, r0, ions } = ewaldCell(structure)
  const alpha = alphaCell / cell
  const volume = cell * cell * cell
  const images = Math.ceil(6.3 / alphaCell) + 1
  const waves = Math.ceil((6.3 * alphaCell) / Math.PI)
  const [x0, y0, z0] = ions[0].p
  let phi = 0
  for (const ion of ions) {
    const dx = ion.p[0] - x0
    const dy = ion.p[1] - y0
    const dz = ion.p[2] - z0
    for (let a = -images; a <= images; a++) {
      for (let b = -images; b <= images; b++) {
        for (let c = -images; c <= images; c++) {
          const r = Math.hypot(dx + a * cell, dy + b * cell, dz + c * cell)
          if (r < 1e-12) continue
          phi += (ion.q * erfc(alpha * r)) / r
        }
      }
    }
  }
  const g = TAU / cell
  for (let a = -waves; a <= waves; a++) {
    for (let b = -waves; b <= waves; b++) {
      for (let c = -waves; c <= waves; c++) {
        if (a === 0 && b === 0 && c === 0) continue
        const k2 = g * g * (a * a + b * b + c * c)
        let structureFactor = 0
        for (const ion of ions) {
          structureFactor += ion.q * Math.cos(g * (a * (ion.p[0] - x0) + b * (ion.p[1] - y0) + c * (ion.p[2] - z0)))
        }
        phi += ((4 * Math.PI) / volume) * (Math.exp(-k2 / (4 * alpha * alpha)) / k2) * structureFactor
      }
    }
  }
  phi -= (2 * alpha) / Math.sqrt(Math.PI) * ions[0].q
  return (-phi * r0) / ions[0].q
}

/** Benson's 1956 series for rock salt: M = 12π Σ sech²(π√(m² + n²)/2) over odd m, n ≥ 1. */
export function madelungBenson(maxOdd = 41): number {
  let sum = 0
  for (let m = 1; m <= maxOdd; m += 2) {
    for (let n = 1; n <= maxOdd; n += 2) {
      const c = Math.cosh((Math.PI / 2) * Math.sqrt(m * m + n * n))
      sum += 1 / (c * c)
    }
  }
  return 12 * Math.PI * sum
}

const limitCache = new Map<EwaldStructure, number>()
/** The Madelung constant the partial sums are judged against (Ewald, memoised). */
export function madelungLimit(structure: EwaldStructure): number {
  let value = limitCache.get(structure)
  if (value === undefined) {
    value = madelungEwald(structure)
    limitCache.set(structure, value)
  }
  return value
}

// SI constants: e and N_A are exact (2019 SI), ε₀ is the CODATA 2018 value.
export const ELEMENTARY_CHARGE = 1.602176634e-19
export const AVOGADRO = 6.02214076e23
export const VACUUM_PERMITTIVITY = 8.8541878128e-12
/** N_A e² / (4πε₀) in kJ Å / mol. */
export const COULOMB_KJ_ANGSTROM = (AVOGADRO * ELEMENTARY_CHARGE * ELEMENTARY_CHARGE) / (4 * Math.PI * VACUUM_PERMITTIVITY) * 1e10 * 1e-3

/** Molar Coulomb energy −M N_A e² / (4πε₀ r₀) in kJ/mol for unit charges. */
export const coulombEnergy = (madelung: number, r0Angstrom: number) => (-madelung * COULOMB_KJ_ANGSTROM) / r0Angstrom

/** Born–Landé lattice energy in kJ/mol: the Coulomb term reduced by 1/n for an r⁻ⁿ repulsion at equilibrium. */
export const bornLande = (madelung: number, r0Angstrom: number, bornExponent: number) =>
  coulombEnergy(madelung, r0Angstrom) * (1 - 1 / bornExponent)

/** Born exponent for NaCl: the mean of Pauling's 7 (neon core, Na⁺) and 9 (argon core, Cl⁻). */
export const NACL_BORN_EXPONENT = 8

/**
 * Born–Haber cycle for NaCl at 298 K, kJ/mol. Formation and atomisation enthalpies are the
 * CRC Handbook values; the ionisation energy (5.1391 eV) and electron affinity (3.6127 eV) are
 * the NIST values converted at 96.485 kJ/mol per eV.
 */
export const NACL_BORN_HABER = {
  formation: -411.2,
  sublimationNa: 107.5,
  ionisationNa: 495.8,
  atomisationCl: 121.3,
  electronAffinityCl: 348.6,
} as const

/** Lattice enthalpy Na⁺(g) + Cl⁻(g) → NaCl(s) from the cycle, kJ/mol (negative: energy released). */
export const bornHaberLatticeEnthalpy = () =>
  NACL_BORN_HABER.formation - NACL_BORN_HABER.sublimationNa - NACL_BORN_HABER.ionisationNa
  - NACL_BORN_HABER.atomisationCl + NACL_BORN_HABER.electronAffinityCl

export type SeriesPoint = {
  /** Region size on the plate's axis: sphere radius in r₀ or cube half-width in planes. */
  size: number
  /** Partial sum of M. */
  value: number
  /** Net charge of the region including the reference ion and any fractional weights, in e. */
  netCharge: number
  /** Number of neighbours counted. */
  ions: number
}

export type MethodSeries = Record<MethodKey, SeriesPoint[]>

const seriesCache = new Map<StructureKey, MethodSeries>()

/** Partial sums of all four methods out to PLATE_SIZE, memoised per structure. */
export function methodSeries(structure: StructureKey): MethodSeries {
  const cached = seriesCache.get(structure)
  if (cached) return cached
  const spheres = sphereSteps(structure, PLATE_SIZE)
  const cubes = (weighting: CubeWeighting) => Array.from({ length: PLATE_SIZE }, (_, index) => {
    const step = cubeStep(structure, index + 1, weighting)
    return { size: step.halfWidth, value: step.sum, netCharge: step.netCharge, ions: step.ions }
  })
  const series: MethodSeries = {
    sphere: spheres.map(step => ({ size: step.distance, value: step.sum, netCharge: step.netCharge, ions: step.ions })),
    'neutral-sphere': spheres.map(step => ({ size: step.distance, value: step.neutralised, netCharge: 0, ions: step.ions })),
    cube: cubes('whole'),
    evjen: cubes('evjen'),
  }
  seriesCache.set(structure, series)
  return series
}

export type MadelungControls = { structure: number; method: number; size: number }

export type MadelungState = {
  structure: StructureInfo
  method: MethodKey
  methodLabel: string
  /** Chosen final region size n. */
  size: number
  /** Partial sums of the chosen method from the first step to the chosen size. */
  steps: SeriesPoint[]
  /** Index of the step the timeline has reached. */
  stepIndex: number
  /** The step the timeline has reached. */
  step: SeriesPoint
  /** Shell data for the current step when the region is a sphere. */
  shell?: SphereStep
  /** Cube data for the current step when the region is a cube. */
  cube?: CubeStep
  /** Madelung constant by Ewald summation. */
  limit: number
  /** step.value − limit. */
  error: number
  /** Error as a percentage of the limit. */
  errorPercent: number
  /** Mean of this Evjen cube and the previous one (undefined on the first cube and for other methods). */
  pairMean?: number
  /** Limit an Evjen block of this termination actually approaches: limit + termination shift. */
  blockLimit?: number
  /** For CsCl cubes: which species forms the faces of the block. */
  faces?: 'cation' | 'anion' | 'mixed'
  /** Molar Coulomb energy implied by the partial sum, kJ/mol. */
  energy: number
  /** Molar Coulomb energy at the limit, kJ/mol. */
  limitEnergy: number
  /** All four methods out to PLATE_SIZE, for the plate. */
  series: MethodSeries
}

const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)))

/** Step the timeline has reached: the first step at fraction 0, the chosen size at fraction 1. */
export function stepIndexAt(fraction: number, stepCount: number): number {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 1))
  return Math.min(stepCount - 1, Math.max(0, Math.ceil(f * stepCount - 1e-9) - 1))
}

export function madelungState(controls: MadelungControls, fraction = 1): MadelungState {
  const structureKey = STRUCTURE_KEYS[clampInt(controls.structure, 0, STRUCTURE_KEYS.length - 1)]
  const method = METHOD_KEYS[clampInt(controls.method, 0, METHOD_KEYS.length - 1)]
  const size = clampInt(controls.size, MIN_SIZE, MAX_SIZE)
  const structure = STRUCTURES[structureKey]
  const series = methodSeries(structureKey)
  const steps = series[method].filter(point => point.size <= size + 1e-9)
  const stepIndex = stepIndexAt(fraction, steps.length)
  const step = steps[stepIndex]
  const limit = madelungLimit(structureKey)
  const error = step.value - limit

  const isSphere = method === 'sphere' || method === 'neutral-sphere'
  const shell = isSphere ? sphereSteps(structureKey, size)[stepIndex] : undefined
  const cube = isSphere ? undefined : cubeStep(structureKey, step.size, method === 'evjen' ? 'evjen' : 'whole')
  const faces = isSphere ? undefined : structureKey === 'nacl' ? 'mixed' : step.size % 2 === 0 ? 'cation' : 'anion'
  const pairMean = method === 'evjen' && stepIndex > 0 ? (step.value + steps[stepIndex - 1].value) / 2 : undefined
  const blockLimit = method === 'evjen' ? limit + evjenTerminationShift(structureKey, step.size) : undefined

  return {
    structure,
    method,
    methodLabel: METHOD_LABELS[method],
    size,
    steps,
    stepIndex,
    step,
    shell,
    cube,
    limit,
    error,
    errorPercent: (100 * error) / limit,
    pairMean,
    blockLimit,
    faces,
    energy: coulombEnergy(step.value, structure.r0Angstrom),
    limitEnergy: coulombEnergy(limit, structure.r0Angstrom),
    series,
  }
}
