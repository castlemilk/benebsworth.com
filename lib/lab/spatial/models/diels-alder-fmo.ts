/**
 * Frontier Molecular Orbital (FMO) analysis of suprafacial concerted cycloadditions
 * using exact Hückel linear polyene orbitals and Slater-type intermolecular overlap.
 *
 * Units, axes and sign conventions.
 * - Distances (inter-molecular separation z, bond lengths) are in Angstroms (Å).
 *   1 a₀ (Bohr radius) = 0.529177210903 Å.
 * - Orbital energies are reported in dimensionless reduced Hückel units
 *   x_m = (ε_m − α) / |β| = −2 cos(π m / (N + 1)), where β < 0 is the carbon–carbon
 *   π resonance integral. Negative values are bonding (below α); positive values are
 *   antibonding (above α).
 * - Linear polyene indices run j = 1, …, N from left terminus (j = 1) to right terminus
 *   (j = N) across the bisecting mirror plane σ_v at x = 0. Under σ_v (j ↔ N + 1 − j),
 *   ψ_m has parity (−1)^(m − 1): odd m is symmetric (S), even m is antisymmetric (A).
 * - Molecular planes lie parallel to the horizontal xz-plane separated vertically by z
 *   along the approach axis (y). Atomic 2p basis functions are oriented inward across the
 *   approaching gap: on the upper fragment the bottom (facing) lobe carries the sign of
 *   c_{m,j}, and on the lower fragment the top (facing) lobe carries the sign of c_{m,j}.
 *   Same-sign facing lobes therefore give positive (constructive, bonding) terminal overlap
 *   +c_up · c_low · S(z) > 0, whereas opposite-sign facing lobes give destructive overlap < 0.
 * - Atomic terminal overlap uses the smooth Slater radial envelope
 *   S(z) = (1 + ζ z + (ζ z)² / 3) exp(−ζ z) with effective carbon 2p exponent ζ = 1.85 Å⁻¹,
 *   calibrated to the exact Roothaan carbon 2pσ–2pσ Slater overlap (ζ_C = 1.625 a₀⁻¹)
 *   across the 2.0 to 2.6 Å cycloaddition transition-state window.
 */

export const BOHR_ANGSTROM = 0.529177210903
/** Effective Slater decay exponent (Å⁻¹) matching carbon 2pσ–2pσ overlap across 2.0–2.6 Å. */
export const ZETA_EFF = 1.85
/** Carbon 2p Slater orbital exponent from Slater's rules: Z_eff / n = 3.25 / 2 = 1.625 a₀⁻¹. */
export const CARBON_2P_ZETA_AU = 1.625
/** Hoffmann (1963) Wolfsberg–Helmholz proportionality constant for intermolecular coupling. */
export const WOLFSBERG_HELMHOLZ_K = 1.75

export const Z_BOND = 1.54
export const Z_MIN = 1.6
export const Z_TS = 2.2
export const Z_DEFAULT = 2.4
export const Z_MAX = 4.0
/**
 * Entry timeline fraction: chosen so the default approach (4.0 → 2.4 → 1.54 Å) runs at uniform
 * speed without a kink: (4.0 − 2.4) / (4.0 − 1.54) = 0.6504 ≈ 0.65.
 */
export const INSPECTION_START = 0.65

/** 0 = Thermal [4+2], 1 = Thermal [2+2], 2 = Photochemical [2+2]*. */
export type Pathway = 0 | 1 | 2
/** 0 = Primary FMO (HOMO–LUMO or SOMO–LUMO), 1 = Inverse FMO (LUMO–HOMO or lower SOMO–HOMO). */
export type OrbitalPairView = 0 | 1
export type SymmetryParity = 'S' | 'A'

export type HuckelOrbital = {
  /** Number of conjugated carbons N. */
  n: number
  /** Orbital index m ∈ {1, …, N} in order of increasing energy. */
  m: number
  /** Reduced energy x_m = (ε_m − α) / |β| = −2 cos(π m / (N + 1)). */
  energy: number
  /** Exact normalised atomic 2p coefficients c_{m,1}, …, c_{m,N}. */
  coefficients: number[]
  /** Number of internal π nodal planes (m − 1). */
  nodes: number
  /** Mirror-plane parity under σ_v: 'S' (+1) for odd m, 'A' (−1) for even m. */
  parity: SymmetryParity
  /** Parity sign (+1 symmetric, −1 antisymmetric). */
  paritySign: 1 | -1
  /** Short symbolic label such as ψ₂ or ψ₂*. */
  symbol: string
}

export type FragmentLadder = {
  name: string
  shortName: string
  n: number
  orbitals: HuckelOrbital[]
  /** Electron occupancy (0, 1, or 2) per orbital index 0..n-1. */
  occupancies: number[]
  /** Zero-based index of the active frontier orbital in `orbitals`. */
  activeIndex: number
  /** Role tag of the active frontier orbital (HOMO, LUMO, SOMO, or SOMO₁). */
  activeRole: string
  /** True when the fragment is UV-excited (one electron promoted HOMO → LUMO). */
  excited: boolean
}

export type FmoControls = {
  separation: number
  pathway: number
  pair: number
}

export type OverlapSample = {
  z: number
  sAtomic: number
  sLeft: number
  sRight: number
  sTotal: number
}

export type FmoState = {
  pathway: Pathway
  pair: OrbitalPairView
  pathwayLabel: string
  pathwayShort: string
  pairLabel: string
  /** Slider target separation (Å). */
  targetZ: number
  /** Active separation at the current timeline fraction (Å). */
  z: number
  /** Timeline fraction clamped to [0, 1]. */
  fraction: number
  /** Upper approaching fragment (butadiene in 4+2; ethylene A in 2+2 and UV 2+2*). */
  upper: FragmentLadder
  /** Lower approaching fragment (ethylene in 4+2; ethylene B in 2+2 and UV 2+2*). */
  lower: FragmentLadder
  upperOrbital: HuckelOrbital
  lowerOrbital: HuckelOrbital
  /** Atomic Slater overlap S(z) at separation z. */
  sAtomic: number
  /** Exact Roothaan carbon 2pσ–2pσ overlap at separation z for cross-check. */
  sRoothaan2p: number
  /** Signed left-terminus FMO overlap c_up(1) · c_low(1) · S(z). */
  sLeft: number
  /** Signed right-terminus FMO overlap c_up(N_u) · c_low(N_l) · S(z). */
  sRight: number
  /** Net FMO overlap S_total(z) = S_left(z) + S_right(z). */
  sTotal: number
  /** Magnitude of each single-terminus overlap |S_left| = |S_right|. */
  sEndMagnitude: number
  /** Dimensionless energy gap |x_upper − x_lower| in units of |β|. */
  energyGap: number
  /** Off-diagonal Wolfsberg–Helmholz MO coupling H_ab = −K · S_total in units of |β|. */
  couplingH: number
  /** Exact 2×2 secular FMO stabilisation energy ΔE_FMO (≤ 0, units of |β|). */
  deltaEExact: number
  /** Perturbative FMO stabilisation (2nd-order for thermal, 1st-order for degenerate UV, units of |β|). */
  deltaEPerturb: number
  /** Perturbation order: 1 for degenerate photochemical SOMO pairing, 2 for thermal HOMO–LUMO. */
  perturbationOrder: 1 | 2
  /** Whether the concerted suprafacial pathway is Woodward–Hoffmann symmetry-allowed. */
  allowed: boolean
  /** Exact 2pσ coupling parameter h_at(z) = K · S(z) (|β| units). */
  atomicCoupling: number
}

export const clampPathway = (value: number): Pathway => {
  const rounded = Math.round(value)
  if (rounded <= 0) return 0
  if (rounded === 1) return 1
  return 2
}

export const clampPair = (value: number): OrbitalPairView => (Math.round(value) >= 1 ? 1 : 0)

/** Reduced Hückel eigenvalue x_m = (ε_m − α) / |β| = −2 cos(π m / (N + 1)) for 1 ≤ m ≤ N. */
export function huckelEnergy(n: number, m: number): number {
  return -2 * Math.cos((Math.PI * m) / (n + 1))
}

/** Exact Hückel linear-polyene coefficient c_{m,j} = √(2/(N+1)) sin(π m j / (N+1)), 1-indexed. */
export function huckelCoefficient(n: number, m: number, j: number): number {
  return Math.sqrt(2 / (n + 1)) * Math.sin((Math.PI * m * j) / (n + 1))
}

/** Build the complete metadata for the m-th Hückel π MO of an N-carbon linear polyene. */
export function huckelOrbital(n: number, m: number): HuckelOrbital {
  const coefficients = Array.from({ length: n }, (_, idx) => huckelCoefficient(n, m, idx + 1))
  const paritySign: 1 | -1 = m % 2 === 1 ? 1 : -1
  const antibonding = m > n / 2
  const subscript = String(m).replace(/./g, digit => '₀₁₂₃₄₅₆₇₈₉'[Number(digit)] ?? digit)
  return {
    n,
    m,
    energy: huckelEnergy(n, m),
    coefficients,
    nodes: m - 1,
    parity: paritySign === 1 ? 'S' : 'A',
    paritySign,
    symbol: `ψ${subscript}${antibonding ? '*' : ''}`,
  }
}

/** All N Hückel orbitals of a linear polyene ordered from lowest to highest energy. */
export function polyeneOrbitals(n: number): HuckelOrbital[] {
  return Array.from({ length: n }, (_, idx) => huckelOrbital(n, idx + 1))
}

/** Tridiagonal N × N Hückel matrix in reduced |β| units (diagonal 0, nearest neighbours −1). */
export function huckelMatrix(n: number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (Math.abs(i - j) === 1 ? -1 : 0)),
  )
}

/**
 * Classical cyclic Jacobi eigensolver for real symmetric matrices.
 * Returns eigenvalues sorted in ascending order along with corresponding orthonormal eigenvectors
 * (each eigenvector stored as an array of length N).
 */
export function jacobiEigen(matrix: number[][], tolerance = 1e-13, maxSweeps = 60): {
  values: number[]
  vectors: number[][]
} {
  const n = matrix.length
  const a = matrix.map(row => [...row])
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j): number => (i === j ? 1 : 0)),
  )

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        maxOff = Math.max(maxOff, Math.abs(a[p][q]))
      }
    }
    if (maxOff < tolerance) break

    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q]
        if (Math.abs(apq) <= tolerance * 0.1) continue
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
        for (let r = 0; r < n; r++) {
          const vrp = v[r][p]
          const vrq = v[r][q]
          v[r][p] = c * vrp - s * vrq
          v[r][q] = s * vrp + c * vrq
        }
      }
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[i][i] - a[j][j])
  return {
    values: order.map(i => a[i][i]),
    vectors: order.map(i => Array.from({ length: n }, (_, r) => v[r][i])),
  }
}

/**
 * Smooth Slater-type exponential overlap S(z) = (1 + ζ z + (ζ z)² / 3) exp(−ζ z).
 * Dimensionless, strictly decreasing for z > 0, with S(0) = 1 and S'(0) = 0.
 */
export function slaterOverlap(z: number, zeta = ZETA_EFF): number {
  const u = Math.max(0, zeta * z)
  return (1 + u + (u * u) / 3) * Math.exp(-u)
}

/** Exact analytical derivative dS/dz = −(1/3) ζ² z (1 + ζ z) exp(−ζ z). */
export function slaterOverlapDerivative(z: number, zeta = ZETA_EFF): number {
  const u = Math.max(0, zeta * z)
  return -(zeta / 3) * u * (1 + u) * Math.exp(-u)
}

/**
 * Exact Roothaan (1951) analytical homonuclear 2pσ–2pσ Slater overlap integral for facing
 * lobes oriented head-on along the approach axis (positive in the bonding window z > 0.7 Å).
 */
export function roothaan2pSigmaOverlap(zAngstrom: number, zetaAU = CARBON_2P_ZETA_AU): number {
  const p = Math.max(1e-6, zetaAU * (zAngstrom / BOHR_ANGSTROM))
  const p2 = p * p
  const p3 = p2 * p
  const p4 = p2 * p2
  const a4 = 24 + 24 * p + 12 * p2 + 4 * p3 + p4
  const a2 = (2 + 2 * p + p2) * p2
  const a0 = p4
  return (Math.exp(-p) * (-(2 / 3) * a4 + (12 / 5) * a2 - (2 / 3) * a0)) / 16
}

/**
 * Map slider target separation (Å) and timeline fraction f ∈ [0, 1] to the active separation z (Å).
 * - f = 0: separated reactants at Z_MAX = 4.00 Å
 * - f = INSPECTION_START (0.65): exact slider targetZ
 * - f = 1: covalent C–C σ-bond length Z_BOND = 1.54 Å
 */
export function activeSeparation(targetZ: number, fraction: number): number {
  const clampedZ = Math.min(Z_MAX, Math.max(Z_MIN, targetZ))
  const f = Math.min(1, Math.max(0, fraction))
  if (f <= INSPECTION_START) {
    return Z_MAX + (f / INSPECTION_START) * (clampedZ - Z_MAX)
  }
  const u = (f - INSPECTION_START) / (1 - INSPECTION_START)
  return clampedZ + u * (Z_BOND - clampedZ)
}

/**
 * Full coupled (N_A + N_B) × (N_A + N_B) Hückel supermolecule matrix for suprafacial approach
 * at separation z, turning on both terminal intermolecular bonds with resonance −h_at(z) = −K S(z).
 * Indices 0..N_A−1 belong to the upper polyene; indices N_A..N_A+N_B−1 belong to the lower polyene.
 */
export function supermoleculeMatrix(nA: number, nB: number, z: number, kWH = WOLFSBERG_HELMHOLZ_K): number[][] {
  const total = nA + nB
  const h = Array.from({ length: total }, () => Array.from({ length: total }, () => 0))
  for (let i = 0; i < nA - 1; i++) {
    h[i][i + 1] = -1
    h[i + 1][i] = -1
  }
  for (let i = 0; i < nB - 1; i++) {
    h[nA + i][nA + i + 1] = -1
    h[nA + i + 1][nA + i] = -1
  }
  const inter = -kWH * slaterOverlap(z)
  // Left terminal bond: upper C1 (0) to lower C1' (nA)
  h[0][nA] = inter
  h[nA][0] = inter
  // Right terminal bond: upper C_{nA} (nA − 1) to lower C_{nB}' (total − 1)
  h[nA - 1][total - 1] = inter
  h[total - 1][nA - 1] = inter
  return h
}

/**
 * General Woodward–Hoffmann suprafacial-suprafacial frontier test for any two neutral even
 * linear polyenes of lengths nA and nB (each even ≥ 2), under thermal or photochemical conditions.
 */
export function woodwardHoffmannCheck(nA: number, nB: number, photochemical: boolean, z = Z_TS): {
  allowed: boolean
  electronCount: number
  sLeft: number
  sRight: number
  sTotal: number
  donorOrbital: HuckelOrbital
  acceptorOrbital: HuckelOrbital
} {
  const donorIndex = photochemical ? nA / 2 + 1 : nA / 2
  const acceptorIndex = nB / 2 + 1
  const donorOrbital = huckelOrbital(nA, donorIndex)
  const acceptorOrbital = huckelOrbital(nB, acceptorIndex)
  const sAt = slaterOverlap(z)
  const sLeft = donorOrbital.coefficients[0] * acceptorOrbital.coefficients[0] * sAt
  const sRight = donorOrbital.coefficients[nA - 1] * acceptorOrbital.coefficients[nB - 1] * sAt
  const sTotal = sLeft + sRight
  const electronCount = nA + nB
  const allowed = photochemical ? electronCount % 4 === 0 : electronCount % 4 === 2
  return { allowed, electronCount, sLeft, sRight, sTotal, donorOrbital, acceptorOrbital }
}

const BUTADIENE_MOS = polyeneOrbitals(4)
const ETHYLENE_MOS = polyeneOrbitals(2)

function buildLadders(pathway: Pathway, pair: OrbitalPairView): {
  upper: FragmentLadder
  lower: FragmentLadder
  pathwayLabel: string
  pathwayShort: string
  pairLabel: string
} {
  if (pathway === 0) {
    // Thermal [4+2]: 1,3-butadiene (4π) over ethylene (2π).
    const primary = pair === 0
    return {
      pathwayLabel: 'Thermal [4+2] Diels–Alder',
      pathwayShort: 'Thermal 4+2',
      pairLabel: primary ? 'Diene HOMO (ψ₂) + Alkene LUMO (ψ₂*)' : 'Diene LUMO (ψ₃*) + Alkene HOMO (ψ₁)',
      upper: {
        name: '1,3-Butadiene (4π)',
        shortName: 'Butadiene',
        n: 4,
        orbitals: BUTADIENE_MOS,
        occupancies: [2, 2, 0, 0],
        activeIndex: primary ? 1 : 2,
        activeRole: primary ? 'HOMO' : 'LUMO',
        excited: false,
      },
      lower: {
        name: 'Ethylene (2π)',
        shortName: 'Ethylene',
        n: 2,
        orbitals: ETHYLENE_MOS,
        occupancies: [2, 0],
        activeIndex: primary ? 1 : 0,
        activeRole: primary ? 'LUMO' : 'HOMO',
        excited: false,
      },
    }
  }
  if (pathway === 1) {
    // Thermal [2+2]: ground-state ethylene A over ground-state ethylene B.
    const primary = pair === 0
    return {
      pathwayLabel: 'Thermal [2+2] cycloaddition',
      pathwayShort: 'Thermal 2+2',
      pairLabel: primary ? 'Alkene A HOMO (ψ₁) + Alkene B LUMO (ψ₂*)' : 'Alkene A LUMO (ψ₂*) + Alkene B HOMO (ψ₁)',
      upper: {
        name: 'Ethylene A (2π)',
        shortName: 'Ethylene A',
        n: 2,
        orbitals: ETHYLENE_MOS,
        occupancies: [2, 0],
        activeIndex: primary ? 0 : 1,
        activeRole: primary ? 'HOMO' : 'LUMO',
        excited: false,
      },
      lower: {
        name: 'Ethylene B (2π)',
        shortName: 'Ethylene B',
        n: 2,
        orbitals: ETHYLENE_MOS,
        occupancies: [2, 0],
        activeIndex: primary ? 1 : 0,
        activeRole: primary ? 'LUMO' : 'HOMO',
        excited: false,
      },
    }
  }
  // Photochemical [2+2]*: UV-excited ethylene A* (ψ₁¹ ψ₂*¹) over ground-state ethylene B (ψ₁²).
  const primary = pair === 0
  return {
    pathwayLabel: 'Photochemical [2+2]* (UV)',
    pathwayShort: 'UV 2+2*',
    pairLabel: primary ? 'Excited SOMO (ψ₂*) + Ground LUMO (ψ₂*)' : 'Lower SOMO (ψ₁) + Ground HOMO (ψ₁)',
    upper: {
      name: 'Ethylene A* (UV)',
      shortName: 'Ethylene A*',
      n: 2,
      orbitals: ETHYLENE_MOS,
      occupancies: [1, 1],
      activeIndex: primary ? 1 : 0,
      activeRole: primary ? 'SOMO' : 'SOMO₁',
      excited: true,
    },
    lower: {
      name: 'Ethylene B (2π)',
      shortName: 'Ethylene B',
      n: 2,
      orbitals: ETHYLENE_MOS,
      occupancies: [2, 0],
      activeIndex: primary ? 1 : 0,
      activeRole: primary ? 'LUMO' : 'HOMO',
      excited: false,
    },
  }
}

let cached: { key: string; state: FmoState } | undefined

/**
 * Compute the complete FMO state for a Lab frame, cached on its inputs so the 3D scene,
 * quantitative readouts, and linked SVG plate all share one fast calculation.
 */
export function fmoState(controls: FmoControls, fraction = INSPECTION_START): FmoState {
  const pathway = clampPathway(controls.pathway)
  const pair = clampPair(controls.pair)
  const targetZ = Math.min(Z_MAX, Math.max(Z_MIN, controls.separation))
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const z = activeSeparation(targetZ, clampedFraction)
  const key = `${pathway}|${pair}|${targetZ.toFixed(4)}|${z.toFixed(6)}`
  if (cached?.key === key) return cached.state

  const { upper, lower, pathwayLabel, pathwayShort, pairLabel } = buildLadders(pathway, pair)
  const upperOrbital = upper.orbitals[upper.activeIndex]
  const lowerOrbital = lower.orbitals[lower.activeIndex]

  const sAtomic = slaterOverlap(z)
  const sRoothaan2p = roothaan2pSigmaOverlap(z)
  const sLeft = upperOrbital.coefficients[0] * lowerOrbital.coefficients[0] * sAtomic
  const sRight = upperOrbital.coefficients[upper.n - 1] * lowerOrbital.coefficients[lower.n - 1] * sAtomic
  const rawTotal = sLeft + sRight
  const sTotal = Math.abs(rawTotal) < 1e-14 ? 0 : rawTotal
  const sEndMagnitude = Math.abs(sLeft)

  const energyGap = Math.abs(upperOrbital.energy - lowerOrbital.energy)
  const rawCouplingH = -WOLFSBERG_HELMHOLZ_K * sTotal
  const couplingH = Math.abs(rawCouplingH) < 1e-14 ? 0 : rawCouplingH
  const perturbationOrder: 1 | 2 = energyGap < 1e-12 ? 1 : 2
  const rawDeltaEExact =
    perturbationOrder === 1
      ? -Math.abs(couplingH)
      : energyGap - Math.hypot(energyGap, 2 * couplingH)
  const rawDeltaEPerturb =
    perturbationOrder === 1
      ? -Math.abs(couplingH)
      : (-2 * couplingH * couplingH) / energyGap
  const deltaEExact = Math.abs(rawDeltaEExact) < 1e-14 ? 0 : rawDeltaEExact
  const deltaEPerturb = Math.abs(rawDeltaEPerturb) < 1e-14 ? 0 : rawDeltaEPerturb
  const allowed = upperOrbital.paritySign === lowerOrbital.paritySign

  const state: FmoState = {
    pathway,
    pair,
    pathwayLabel,
    pathwayShort,
    pairLabel,
    targetZ,
    z,
    fraction: clampedFraction,
    upper,
    lower,
    upperOrbital,
    lowerOrbital,
    sAtomic,
    sRoothaan2p,
    sLeft,
    sRight,
    sTotal,
    sEndMagnitude,
    energyGap,
    couplingH,
    deltaEExact,
    deltaEPerturb,
    perturbationOrder,
    allowed,
    atomicCoupling: WOLFSBERG_HELMHOLZ_K * sAtomic,
  }
  cached = { key, state }
  return state
}

/** Sample S_left(z), S_right(z) and S_total(z) over z ∈ [Z_BOND, Z_MAX] for the linked plate. */
export function overlapCurve(pathway: Pathway, pair: OrbitalPairView, count = 65): OverlapSample[] {
  const { upper, lower } = buildLadders(pathway, pair)
  const uOrb = upper.orbitals[upper.activeIndex]
  const lOrb = lower.orbitals[lower.activeIndex]
  const cLeft = uOrb.coefficients[0] * lOrb.coefficients[0]
  const cRight = uOrb.coefficients[upper.n - 1] * lOrb.coefficients[lower.n - 1]

  return Array.from({ length: count }, (_, idx) => {
    const z = Z_BOND + ((Z_MAX - Z_BOND) * idx) / (count - 1)
    const sAtomic = slaterOverlap(z)
    const sLeft = cLeft * sAtomic
    const sRight = cRight * sAtomic
    const rawTotal = sLeft + sRight
    return {
      z,
      sAtomic,
      sLeft,
      sRight,
      sTotal: Math.abs(rawTotal) < 1e-14 ? 0 : rawTotal,
    }
  })
}
