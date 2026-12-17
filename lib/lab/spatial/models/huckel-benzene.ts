/**
 * Exact Hückel molecular orbital (HMO) theory for monocyclic conjugated polyenes C_n H_n (n = 3..8)
 * with selectable ring charge q ∈ {−1, 0, +1} (π electron count N_e = n − q).
 *
 * Conventions and units.
 * - Basis: one carbon 2p_z atomic orbital χ_j per ring vertex j = 0, ..., n − 1, perpendicular to
 *   the planar regular n-gon in the model XY plane (z = 0). Vertices sit at azimuth θ_j = 2πj/n.
 * - Overlap matrix S_ij = δ_ij (zero differential overlap).
 * - Hückel Hamiltonian H = α I + β A_n, where α is the carbon 2p_z Coulomb integral, β < 0 is the
 *   nearest-neighbour resonance integral, and A_n is the n × n cyclic adjacency matrix:
 *   (A_n)_ij = 1 if (i − j) ≡ ±1 (mod n), else 0.
 * - Dimensionless orbital energy x_k = (E_k − α)/β = 2 cos(2π m_k / n) ∈ [−2, +2]. Because β < 0,
 *   larger positive x_k corresponds to LOWER (more bonding) energy: x = +2 is the lowest bonding
 *   orbital (bottom vertex of the Frost circle) and x = −2 is the highest antibonding orbital.
 * - Energy-ordered orbital index k = 0, ..., n − 1 climbs from lowest energy (k = 0, m = 0) to
 *   highest energy (k = n − 1), pairing degenerate cos/sin partners at angular quantum number
 *   m = ⌈k/2⌉ (cos for odd k = 2m − 1, sin for even k = 2m with 0 < k < n − 1).
 * - Timeline phase φ ∈ [0, 2π] rotates degenerate pairs continuously as
 *   c_j(φ) = √(2/n) cos(2πmj/n − φ) (or sin for the sine partner), preserving Hc = Ec and ‖c‖ = 1
 *   identically; for non-degenerate modes (m = 0, or m = n/2 for even n) it modulates the real
 *   standing-wave time factor cos(φ) around the stationary eigenvector c_j(0).
 * - Reference energies for delocalisation (positive ΔB means cyclic stabilisation since β < 0):
 *   1. Localised Kekulé reference: ⌊n/2⌋ isolated ethylenes (x = +1 bonding, −1 antibonding) plus
 *      (n mod 2) isolated nonbonding p_z orbitals (x = 0), yielding B_loc = n for neutral even rings.
 *   2. Open linear polyene chain P_n of n carbons with eigenvalues x_r^lin = 2 cos(rπ/(n + 1)),
 *      r = 1, ..., n, filled with the same N_e electrons.
 */

export const TAU = 2 * Math.PI
export const MIN_RING = 3
export const MAX_RING = 8
export const RING_SIZES = [3, 4, 5, 6, 7, 8] as const

export type OrbitalParity = 'cos' | 'sin'
export type AromaticClass = 'aromatic' | 'antiaromatic' | 'radical'

export type RingOrbital = {
  /** Energy-ordered index k ∈ {0, ..., n − 1}, lowest energy first. */
  k: number
  /** Angular momentum / nodal plane count m = ⌈k/2⌉ ∈ {0, ..., ⌊n/2⌋}. */
  m: number
  /** Real basis partner ('cos' or 'sin'). */
  parity: OrbitalParity
  /** Whether this orbital belongs to a doubly degenerate e-type pair (0 < m < n/2). */
  degenerate: boolean
  /** Dimensionless eigenvalue x_k = (E_k − α)/β = 2 cos(2π m / n). */
  x: number
  /** Canonical stationary real orthonormal eigenvector at φ = 0. */
  eigenvector: number[]
  /** Electron occupation ν_k ∈ {0, 1, 2} under Aufbau + Hund's rule. */
  occupation: 0 | 1 | 2
  /** Spin configuration for diagram rendering ('updown', 'up', or 'empty'). */
  spins: 'updown' | 'up' | 'empty'
}

export type RingShell = {
  /** Angular quantum number m. */
  m: number
  /** Dimensionless energy x = 2 cos(2π m / n). */
  x: number
  /** Indices k in this shell (length 1 for non-degenerate, 2 for degenerate pair). */
  orbitals: number[]
  /** Total electrons placed in this shell (0..2 or 0..4). */
  electrons: number
}

export type RingStabilityPoint = {
  n: number
  charge: number
  electrons: number
  bCyclic: number
  bLocalised: number
  bLinear: number
  /** Delocalisation energy over localised Kekulé ethylenes, in units of β (positive = stabilised). */
  deLocalised: number
  /** Ring-closure stabilisation over the open linear chain P_n, in units of β (positive = stabilised). */
  deLinear: number
  unpaired: number
  homoLumoGap: number
  classification: AromaticClass
  closedShell: boolean
}

export type HuckelControls = {
  n: number
  orbital: number
  charge: number
}

export type HuckelState = {
  n: number
  charge: number
  electrons: number
  requestedOrbital: number
  k: number
  clampedOrbital: boolean
  phase: number
  fraction: number
  speciesName: string
  formula: string
  orbitals: RingOrbital[]
  shells: RingShell[]
  active: RingOrbital
  /** Live wavefunction coefficients c_j(φ) at the current timeline phase. */
  coefficients: number[]
  /** Stationary orthonormal eigenvector c_j at current mixing angle (always unit norm). */
  stationaryVector: number[]
  /** L2 norm residual ‖A_n c − x_k c‖_2 verifying Hc = Ec on the exact cyclic adjacency matrix. */
  eigenResidual: number
  /** Exact azimuthal angles (radians in [0, π)) of the m vertical nodal planes at this phase. */
  nodalAngles: number[]
  /** Standing-wave phase factor (cos φ for non-degenerate modes; 1 for rotating degenerate modes). */
  waveScale: number
  /** Total π energy coefficient B_cyc in E_π = N_e α + B_cyc β. */
  bCyclic: number
  /** Localised Kekulé reference coefficient B_loc. */
  bLocalised: number
  /** Open-chain linear polyene reference coefficient B_lin. */
  bLinear: number
  /** Delocalisation energy relative to isolated ethylenes (+ lone p_z if n odd), in β. */
  deLocalised: number
  /** Ring-closure resonance energy relative to linear polyene chain P_n, in β. */
  deLinear: number
  /** HOMO–LUMO gap in units of |β| (0 for open-shell systems with half-filled degenerate shells). */
  homoLumoGap: number
  /** Number of unpaired electrons under Hund's rule (0 = closed shell, 1 = doublet, 2 = triplet). */
  unpaired: number
  /** Uniform Coulson π bond order p_π = B_cyc / (2n) for symmetric ring filling. */
  piBondOrder: number
  classification: AromaticClass
  closedShell: boolean
  /** Stability comparison across n = 3..8 at the active ring charge q. */
  ringSeries: RingStabilityPoint[]
}

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
}
const toSub = (n: number) => String(n).split('').map(ch => SUBSCRIPTS[ch] ?? ch).join('')

const RING_BASE_NAMES: Record<number, { neutral: string; ionStem: string }> = {
  3: { neutral: 'Cyclopropenyl radical', ionStem: 'Cyclopropenyl' },
  4: { neutral: 'Cyclobutadiene', ionStem: 'Cyclobutadiene' },
  5: { neutral: 'Cyclopentadienyl radical', ionStem: 'Cyclopentadienyl' },
  6: { neutral: 'Benzene', ionStem: 'Benzene' },
  7: { neutral: 'Cycloheptatrienyl radical', ionStem: 'Tropylium' },
  8: { neutral: 'Cyclooctatetraene', ionStem: 'Cyclooctatetraene' },
}

export function speciesIdentity(n: number, charge: number): { name: string; formula: string } {
  const q = Math.round(charge)
  const chargeSup = q === 1 ? '⁺' : q === -1 ? '⁻' : ''
  const formula = `C${toSub(n)}H${toSub(n)}${chargeSup}`
  const entry = RING_BASE_NAMES[n] ?? { neutral: `C${n}H${n} ring`, ionStem: `C${n}H${n}` }
  if (q === 0) return { name: entry.neutral, formula }
  if (n === 7 && q === 1) return { name: 'Tropylium cation', formula }
  if (n === 7 && q === -1) return { name: 'Cycloheptatrienyl anion', formula }
  const suffix = q > 0 ? 'cation' : 'anion'
  return { name: `${entry.ionStem} ${suffix}`, formula }
}

/** Clamp ring size to valid integer range [3, 8]. */
export function clampRingSize(n: number): number {
  return Math.max(MIN_RING, Math.min(MAX_RING, Math.round(n)))
}

/** Clamp ring charge to {−1, 0, +1}. */
export function clampCharge(charge: number): -1 | 0 | 1 {
  const q = Math.round(charge)
  if (q <= -1) return -1
  if (q >= 1) return 1
  return 0
}

/** Exact n × n cyclic adjacency matrix A_n for the regular ring C_n. */
export function cyclicAdjacencyMatrix(n: number): number[][] {
  const mat = Array.from({ length: n }, () => Array<number>(n).fill(0))
  for (let i = 0; i < n; i++) {
    mat[i][(i + 1) % n] = 1
    mat[i][(i - 1 + n) % n] = 1
  }
  return mat
}

/** Exact n × n linear path adjacency matrix P_n for the open polyene chain C_n H_{n+2}. */
export function linearAdjacencyMatrix(n: number): number[][] {
  const mat = Array.from({ length: n }, () => Array<number>(n).fill(0))
  for (let i = 0; i < n - 1; i++) {
    mat[i][i + 1] = 1
    mat[i + 1][i] = 1
  }
  return mat
}

/** Exact matrix-vector product A_n · c on the cyclic ring. */
export function applyCyclicAdjacency(c: readonly number[]): number[] {
  const n = c.length
  const out = new Array<number>(n)
  for (let j = 0; j < n; j++) {
    out[j] = c[(j - 1 + n) % n] + c[(j + 1) % n]
  }
  return out
}

/** Euclidean residual ‖A_n c − x c‖_2 verifying the Hückel eigenvalue equation Hc = Ec. */
export function cyclicEigenResidual(c: readonly number[], x: number): number {
  const ac = applyCyclicAdjacency(c)
  let sumSq = 0
  for (let j = 0; j < c.length; j++) {
    const diff = ac[j] - x * c[j]
    sumSq += diff * diff
  }
  return Math.sqrt(sumSq)
}

/**
 * Independent numerical symmetric Jacobi eigensolver returning eigenvalues sorted descending
 * (lowest Hückel energy first since β < 0). Used to cross-check exact closed-form eigenvalues
 * of both cyclic rings A_n and linear chains P_n.
 */
export function jacobiEigenvalues(matrix: readonly (readonly number[])[], maxSweeps = 60): number[] {
  const n = matrix.length
  const a = matrix.map(row => [...row])
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q]
        if (Math.abs(apq) > maxOff) maxOff = Math.abs(apq)
        if (Math.abs(apq) < 1e-15) continue
        const tau = (a[q][q] - a[p][p]) / (2 * apq)
        const t = tau >= 0 ? 1 / (tau + Math.hypot(1, tau)) : -1 / (-tau + Math.hypot(1, tau))
        const c = 1 / Math.hypot(1, t)
        const s = t * c
        const app = a[p][p]
        const aqq = a[q][q]
        a[p][p] = app - t * apq
        a[q][q] = aqq + t * apq
        a[p][q] = 0
        a[q][p] = 0
        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue
          const arp = a[r][p]
          const arq = a[r][q]
          a[r][p] = c * arp - s * arq
          a[p][r] = a[r][p]
          a[r][q] = s * arp + c * arq
          a[q][r] = a[r][q]
        }
      }
    }
    if (maxOff < 1e-14) break
  }
  return a.map((row, i) => row[i]).sort((u, v) => v - u)
}

/** Exact analytical eigenvalue x_m = (E_m − α)/β = 2 cos(2π m / n) for cyclic polyene C_n H_n. */
export function cyclicEigenvalue(n: number, m: number): number {
  const val = 2 * Math.cos((TAU * m) / n)
  return Math.abs(val) < 1e-14 ? 0 : val
}

/** Exact analytical eigenvalues x_r = 2 cos(rπ/(n+1)), r = 1..n, of open linear polyene P_n (descending). */
export function linearChainEigenvalues(n: number): number[] {
  const xs: number[] = []
  for (let r = 1; r <= n; r++) {
    const val = 2 * Math.cos((r * Math.PI) / (n + 1))
    xs.push(Math.abs(val) < 1e-14 ? 0 : val)
  }
  return xs
}

/** Localised Kekulé reference eigenvalues: ⌊n/2⌋ ethylenes (+1, −1) plus (n mod 2) nonbonding p_z (0). */
export function localisedEigenvalues(n: number): number[] {
  const pairs = Math.floor(n / 2)
  const xs: number[] = []
  for (let i = 0; i < pairs; i++) xs.push(1)
  if (n % 2 === 1) xs.push(0)
  for (let i = 0; i < pairs; i++) xs.push(-1)
  return xs
}

/** Sum Σ ν_r x_r when filling `electrons` into non-increasing eigenvalues `xs` (2 per orbital). */
export function fillSpectrumEnergy(xs: readonly number[], electrons: number): number {
  let rem = electrons
  let sum = 0
  for (const x of xs) {
    if (rem <= 0) break
    const occ = Math.min(2, rem)
    sum += occ * x
    rem -= occ
  }
  return sum
}

/**
 * Exact real orthonormal eigenvector for energy-ordered orbital k ∈ {0, ..., n − 1}
 * at mixing/rotation phase φ (radians).
 * - For degenerate pairs (0 < m < n/2), φ rotates smoothly inside the 2D eigenspace:
 *   c_j(φ) = √(2/n) cos(2πmj/n − φ) (cos partner) or √(2/n) sin(2πmj/n − φ) (sin partner).
 * - For non-degenerate modes (m = 0 or m = n/2), the spatial eigenvector is unique up to sign,
 *   so `stationaryEigenvector` returns the unit-norm mode independent of φ.
 */
export function stationaryEigenvector(n: number, k: number, phase = 0): {
  m: number
  parity: OrbitalParity
  degenerate: boolean
  x: number
  vector: number[]
} {
  const m = Math.ceil(k / 2)
  const isTopEven = n % 2 === 0 && k === n - 1
  const degenerate = k > 0 && !isTopEven
  const parity: OrbitalParity = !degenerate ? 'cos' : k % 2 === 1 ? 'cos' : 'sin'
  const x = cyclicEigenvalue(n, m)
  const vector = new Array<number>(n)

  if (k === 0) {
    const inv = 1 / Math.sqrt(n)
    for (let j = 0; j < n; j++) vector[j] = inv
  } else if (isTopEven) {
    const inv = 1 / Math.sqrt(n)
    for (let j = 0; j < n; j++) vector[j] = j % 2 === 0 ? inv : -inv
  } else {
    const norm = Math.sqrt(2 / n)
    for (let j = 0; j < n; j++) {
      const arg = (TAU * m * j) / n - phase
      const raw = parity === 'cos' ? Math.cos(arg) : Math.sin(arg)
      const val = norm * raw
      vector[j] = Math.abs(val) < 1e-14 ? 0 : val
    }
  }
  return { m, parity, degenerate, x, vector }
}

/**
 * Continuous angular profile u(θ, φ) evaluated anywhere around the ring azimuth θ ∈ [0, 2π),
 * matching the discrete atomic coefficients c_j(φ) at θ_j = 2πj/n identically.
 */
export function continuousWaveValue(n: number, k: number, theta: number, phase: number): number {
  const m = Math.ceil(k / 2)
  const isTopEven = n % 2 === 0 && k === n - 1
  if (k === 0) return (1 / Math.sqrt(n)) * Math.cos(phase)
  if (isTopEven) return (1 / Math.sqrt(n)) * Math.cos(m * theta) * Math.cos(phase)
  const norm = Math.sqrt(2 / n)
  const arg = m * theta - phase
  return k % 2 === 1 ? norm * Math.cos(arg) : norm * Math.sin(arg)
}

/** Exact azimuthal angles in [0, π) of the m vertical nodal planes for orbital k at phase φ. */
export function nodalPlaneAngles(n: number, k: number, phase: number): number[] {
  const m = Math.ceil(k / 2)
  if (m === 0) return []
  const isTopEven = n % 2 === 0 && k === n - 1
  const angles: number[] = []
  for (let p = 0; p < m; p++) {
    let raw: number
    if (isTopEven) {
      raw = ((p + 0.5) * Math.PI) / m
    } else if (k % 2 === 1) {
      raw = (phase + (p + 0.5) * Math.PI) / m
    } else {
      raw = (phase + p * Math.PI) / m
    }
    const wrapped = ((raw % Math.PI) + Math.PI) % Math.PI
    angles.push(wrapped)
  }
  return angles.sort((a, b) => a - b)
}

/** Build the complete energy-ordered orbital spectrum and shells with Aufbau + Hund's rule filling. */
export function buildRingSpectrum(n: number, electrons: number): {
  orbitals: RingOrbital[]
  shells: RingShell[]
  bCyclic: number
  unpaired: number
  homoLumoGap: number
  classification: AromaticClass
  closedShell: boolean
} {
  const shells: RingShell[] = []
  const orbitals: RingOrbital[] = []

  let k = 0
  while (k < n) {
    const info = stationaryEigenvector(n, k, 0)
    if (info.degenerate) {
      const info2 = stationaryEigenvector(n, k + 1, 0)
      shells.push({ m: info.m, x: info.x, orbitals: [k, k + 1], electrons: 0 })
      orbitals.push(
        { k, m: info.m, parity: info.parity, degenerate: true, x: info.x, eigenvector: info.vector, occupation: 0, spins: 'empty' },
        { k: k + 1, m: info2.m, parity: info2.parity, degenerate: true, x: info2.x, eigenvector: info2.vector, occupation: 0, spins: 'empty' },
      )
      k += 2
    } else {
      shells.push({ m: info.m, x: info.x, orbitals: [k], electrons: 0 })
      orbitals.push({
        k, m: info.m, parity: info.parity, degenerate: false, x: info.x, eigenvector: info.vector, occupation: 0, spins: 'empty',
      })
      k += 1
    }
  }

  let rem = electrons
  let bCyclic = 0
  let unpaired = 0
  let highestOccShellIdx = -1
  let lowestUnoccShellIdx = -1

  for (let s = 0; s < shells.length; s++) {
    const shell = shells[s]
    const capacity = shell.orbitals.length * 2
    const placed = Math.min(capacity, Math.max(0, rem))
    shell.electrons = placed
    rem -= placed
    bCyclic += placed * shell.x
    if (placed > 0) highestOccShellIdx = s
    if (placed < capacity && lowestUnoccShellIdx < 0) lowestUnoccShellIdx = s

    if (shell.orbitals.length === 1) {
      const orb = orbitals[shell.orbitals[0]]
      orb.occupation = placed as 0 | 1 | 2
      orb.spins = placed === 2 ? 'updown' : placed === 1 ? 'up' : 'empty'
      if (placed === 1) unpaired += 1
    } else {
      // Doubly degenerate pair: apply Hund's rule of maximum multiplicity!
      const [orbA, orbB] = [orbitals[shell.orbitals[0]], orbitals[shell.orbitals[1]]]
      if (placed === 0) {
        orbA.occupation = 0; orbA.spins = 'empty'
        orbB.occupation = 0; orbB.spins = 'empty'
      } else if (placed === 1) {
        orbA.occupation = 1; orbA.spins = 'up'
        orbB.occupation = 0; orbB.spins = 'empty'
        unpaired += 1
      } else if (placed === 2) {
        // Hund's rule: one parallel-spin electron in each degenerate orbital (triplet diradical).
        orbA.occupation = 1; orbA.spins = 'up'
        orbB.occupation = 1; orbB.spins = 'up'
        unpaired += 2
      } else if (placed === 3) {
        orbA.occupation = 2; orbA.spins = 'updown'
        orbB.occupation = 1; orbB.spins = 'up'
        unpaired += 1
      } else {
        orbA.occupation = 2; orbA.spins = 'updown'
        orbB.occupation = 2; orbB.spins = 'updown'
      }
    }
  }

  const closedShell = unpaired === 0
  let homoLumoGap = 0
  if (closedShell && highestOccShellIdx >= 0 && lowestUnoccShellIdx >= 0 && lowestUnoccShellIdx > highestOccShellIdx) {
    // Since E = α + xβ with β < 0, ΔE = E_LUMO − E_HOMO = (x_HOMO − x_LUMO)|β|.
    homoLumoGap = shells[highestOccShellIdx].x - shells[lowestUnoccShellIdx].x
  }

  const classification: AromaticClass =
    unpaired === 0 && electrons % 4 === 2
      ? 'aromatic'
      : unpaired === 2 && electrons % 4 === 0
        ? 'antiaromatic'
        : 'radical'

  return { orbitals, shells, bCyclic, unpaired, homoLumoGap, classification, closedShell }
}

/** Exact Coulson π bond order p_{j, j+1} = Σ_k ν_k c_{k,j} c_{k,j+1} computed directly from eigenvectors. */
export function coulsonBondOrders(orbitals: readonly RingOrbital[]): number[] {
  const n = orbitals.length
  const orders = new Array<number>(n).fill(0)
  for (let j = 0; j < n; j++) {
    const next = (j + 1) % n
    let p = 0
    for (const orb of orbitals) {
      if (orb.occupation === 0) continue
      p += orb.occupation * orb.eigenvector[j] * orb.eigenvector[next]
    }
    orders[j] = p
  }
  return orders
}

/** Stability summary for ring size n and charge q. */
export function ringStability(n: number, charge: number): RingStabilityPoint {
  const rn = clampRingSize(n)
  const q = clampCharge(charge)
  const electrons = rn - q
  const spec = buildRingSpectrum(rn, electrons)
  const bLocalised = fillSpectrumEnergy(localisedEigenvalues(rn), electrons)
  const bLinear = fillSpectrumEnergy(linearChainEigenvalues(rn), electrons)
  return {
    n: rn,
    charge: q,
    electrons,
    bCyclic: spec.bCyclic,
    bLocalised,
    bLinear,
    deLocalised: spec.bCyclic - bLocalised,
    deLinear: spec.bCyclic - bLinear,
    unpaired: spec.unpaired,
    homoLumoGap: spec.homoLumoGap,
    classification: spec.classification,
    closedShell: spec.closedShell,
  }
}

/** Ring-stability curve across n = 3..8 for a fixed charge q. Cached per charge. */
const seriesCache = new Map<number, RingStabilityPoint[]>()
export function stabilitySeriesForCharge(charge: number): RingStabilityPoint[] {
  const q = clampCharge(charge)
  const hit = seriesCache.get(q)
  if (hit) return hit
  const series = RING_SIZES.map(n => ringStability(n, q))
  seriesCache.set(q, series)
  return series
}

let cachedState: { key: string; state: HuckelState } | undefined

/**
 * Compute and cache the complete Hückel ring state for `(controls, fraction)`.
 * Shared by the 3D scene builder, quantitative readouts, and linked Frost-circle SVG plate.
 */
export function huckelState(controls: HuckelControls, fraction: number): HuckelState {
  const n = clampRingSize(controls.n)
  const charge = clampCharge(controls.charge)
  const requestedOrbital = Math.max(0, Math.min(MAX_RING - 1, Math.round(controls.orbital)))
  const k = Math.min(requestedOrbital, n - 1)
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${n}|${requestedOrbital}|${charge}|${clampedFraction.toFixed(6)}`
  if (cachedState?.key === key) return cachedState.state

  const electrons = n - charge
  const phase = clampedFraction * TAU
  const { name: speciesName, formula } = speciesIdentity(n, charge)
  const spec = buildRingSpectrum(n, electrons)
  const active = spec.orbitals[k]
  const rotated = stationaryEigenvector(n, k, active.degenerate ? phase : 0)
  const waveScale = active.degenerate ? 1 : Math.cos(phase)
  const coefficients = rotated.vector.map(v => {
    const scaled = v * waveScale
    return Math.abs(scaled) < 1e-14 ? 0 : scaled
  })
  const eigenResidual = cyclicEigenResidual(rotated.vector, active.x)
  const nodalAngles = nodalPlaneAngles(n, k, phase)

  const bLocalised = fillSpectrumEnergy(localisedEigenvalues(n), electrons)
  const bLinear = fillSpectrumEnergy(linearChainEigenvalues(n), electrons)
  const ringSeries = stabilitySeriesForCharge(charge)

  const state: HuckelState = {
    n,
    charge,
    electrons,
    requestedOrbital,
    k,
    clampedOrbital: requestedOrbital !== k,
    phase,
    fraction: clampedFraction,
    speciesName,
    formula,
    orbitals: spec.orbitals,
    shells: spec.shells,
    active,
    coefficients,
    stationaryVector: rotated.vector,
    eigenResidual,
    nodalAngles,
    waveScale,
    bCyclic: spec.bCyclic,
    bLocalised,
    bLinear,
    deLocalised: spec.bCyclic - bLocalised,
    deLinear: spec.bCyclic - bLinear,
    homoLumoGap: spec.homoLumoGap,
    unpaired: spec.unpaired,
    piBondOrder: spec.bCyclic / (2 * n),
    classification: spec.classification,
    closedShell: spec.closedShell,
    ringSeries,
  }
  cachedState = { key, state }
  return state
}
