/**
 * Exact electrostatic crystal field theory for octahedral (O_h) and tetrahedral (T_d) transition-metal
 * complexes: real 3d angular wavefunctions, hexadecapole point-charge perturbation splitting,
 * barycentre conservation, high-spin vs low-spin crossover, CFSE, and spin-only magnetic moments.
 *
 * Units, axes, and sign conventions:
 * - Cartesian unit vectors (x, y, z) on S² use standard physics spherical coordinates:
 *   x = sin(theta) cos(phi), y = sin(theta) sin(phi), z = cos(theta), theta in [0, pi], phi in [0, 2pi).
 * - Octahedral (O_h) ligands sit at radius a along +/-x, +/-y, +/-z (6 identical point charges -q_L).
 * - Tetrahedral (T_d) ligands sit at radius a on four alternating cube corners:
 *   (1/sqrt(3)) { (1,1,1), (1,-1,-1), (-1,1,-1), (-1,-1,1) }.
 * - Real 3d harmonics Y_{2,alpha}(r_hat) are normalised on S²: integral Y_a Y_b dOmega = delta_{ab}.
 * - Crystal field potential inside r < a expands in Legendre polynomials P_L(r_hat . R_hat_k).
 *   For l = 2, only L = 0, 2, 4 contribute. L = 0 is the isotropic spherical shift (the barycentre);
 *   L = 2 vanishes identically in both O_h and T_d; L = 4 produces the entire splitting with exact
 *   identity S_4^{T_d}(r_hat) = -(4/9) S_4^{O_h}(r_hat), hence Delta_t = (4/9) Delta_o and level inversion.
 * - Energies are expressed in both dimensionless pairing-energy units (E / P) and spectroscopic
 *   wavenumbers (cm^-1) using the worked Fe^2+ (d^6) mean pairing energy P = 17,600 cm^-1.
 * - CFSE follows the standard relative-to-free-ion pairing convention:
 *   CFSE = E_orbital + (p - p_free) * P, where p_free = max(0, n - 5) is the number of paired
 *   electrons already present in the Hund-rule free ion.
 *   For d^6 in O_h: HS t2g^4 eg^2 has CFSE = -0.4 Delta_o; LS t2g^6 eg^0 has CFSE = -2.4 Delta_o + 2P.
 * - Ligand approach timeline fraction f in [0, 1] moves ligands linearly from R = 1.50 a (f = 0)
 *   to equilibrium R = 1.00 a (f = 1), scaling the crystal field by the exact inverse-fifth-power law
 *   Delta_eff(f) = Delta_eq * (a / R(f))^5.
 * - Spin-only magnetic moment mu_s = sqrt(u (u + 2)) in Bohr magnetons (BM), where u is the count
 *   of unpaired electrons.
 */
import type { Vec3 } from '../types'

export type Geometry = 'oh' | 'td'
export type OrbitalId = 'dx2y2' | 'dz2' | 'dxy' | 'dxz' | 'dyz'
export type ShownOrbitalId = 'dx2y2' | 'dz2' | 'dxy'
export type SpinRegime = 'high' | 'low' | 'unique'

/** Worked Fe^2+ (d^6) spectroscopic constants in wavenumbers (cm^-1). */
export const PAIRING_ENERGY_FE2 = 17600
export const FE_H2O_DELTA_O = 10400
export const FE_CN_DELTA_O = 33000

/** Exact geometric ratio Delta_t / Delta_o for identical ligands at identical metal-ligand distance a. */
export const TETRAHEDRAL_RATIO = 4 / 9

/** Peak angular amplitude of the real 3d harmonics: |Y_{dz2}(0, 0)| = sqrt(5 / (4 pi)). */
export const Y_DZ2_PEAK = Math.sqrt(5 / (4 * Math.PI))
/** Magic polar angle theta = arccos(1/sqrt(3)) = 54.7356... deg of the d_z2 nodal cone. */
export const MAGIC_ANGLE_RAD = Math.acos(1 / Math.sqrt(3))

/** Ligand approach stretch at timeline start (f = 0) vs equilibrium (f = 1). */
export const APPROACH_START_RATIO = 1.5

export const ORBITAL_IDS: readonly OrbitalId[] = ['dx2y2', 'dz2', 'dxy', 'dxz', 'dyz']
export const SHOWN_ORBITALS: readonly ShownOrbitalId[] = ['dx2y2', 'dz2', 'dxy']

export const ORBITAL_META: Record<OrbitalId, { label: string; ohSym: 'e_g' | 't_2g'; tdSym: 'e' | 't_2' }> = {
  dx2y2: { label: 'dx²−y²', ohSym: 'e_g', tdSym: 'e' },
  dz2: { label: 'dz²', ohSym: 'e_g', tdSym: 'e' },
  dxy: { label: 'dxy', ohSym: 't_2g', tdSym: 't_2' },
  dxz: { label: 'dxz', ohSym: 't_2g', tdSym: 't_2' },
  dyz: { label: 'dyz', ohSym: 't_2g', tdSym: 't_2' },
}

const INV_SQRT3 = 1 / Math.sqrt(3)

export const OH_LIGANDS: readonly Vec3[] = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
]

export const TD_LIGANDS: readonly Vec3[] = [
  [INV_SQRT3, INV_SQRT3, INV_SQRT3],
  [INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
  [-INV_SQRT3, INV_SQRT3, -INV_SQRT3],
  [-INV_SQRT3, -INV_SQRT3, INV_SQRT3],
]

const NORM_DZ2 = Math.sqrt(5 / (16 * Math.PI))
const NORM_DX2Y2 = Math.sqrt(15 / (16 * Math.PI))
const NORM_DXY = Math.sqrt(15 / (4 * Math.PI))

/** Orthonormal real 3d angular wavefunction Y_{2,alpha}(x, y, z) on the unit sphere x² + y² + z² = 1. */
export function realDOrbitalXYZ(id: OrbitalId, x: number, y: number, z: number): number {
  switch (id) {
    case 'dz2': return NORM_DZ2 * (3 * z * z - 1)
    case 'dx2y2': return NORM_DX2Y2 * (x * x - y * y)
    case 'dxy': return NORM_DXY * x * y
    case 'dxz': return NORM_DXY * x * z
    case 'dyz': return NORM_DXY * y * z
  }
}

/** Real 3d angular wavefunction in spherical coordinates (theta polar from +z, phi azimuth from +x). */
export function realDOrbital(id: OrbitalId, theta: number, phi: number): number {
  const st = Math.sin(theta)
  return realDOrbitalXYZ(id, st * Math.cos(phi), st * Math.sin(phi), Math.cos(theta))
}

/** Unsöld sum sum_{alpha=1..5} |Y_{2,alpha}(r_hat)|^2, identically 5 / (4 pi) everywhere on S². */
export function unsoldSum(x: number, y: number, z: number): number {
  let sum = 0
  for (const id of ORBITAL_IDS) {
    const v = realDOrbitalXYZ(id, x, y, z)
    sum += v * v
  }
  return sum
}

/** Legendre polynomials P_0(u), P_2(u), and P_4(u). */
export function legendreP(l: 0 | 2 | 4, u: number): number {
  if (l === 0) return 1
  const u2 = u * u
  if (l === 2) return 0.5 * (3 * u2 - 1)
  return 0.125 * (35 * u2 * u2 - 30 * u2 + 3)
}

/** Unit vectors pointing from the central metal ion to each ligand point charge. */
export const ligandDirections = (geometry: Geometry): readonly Vec3[] =>
  geometry === 'oh' ? OH_LIGANDS : TD_LIGANDS

/**
 * Exact multipole lattice sum S_L(r_hat) = sum_{k=1..N} P_L(r_hat . R_hat_k).
 * For L = 4, S_4^{O_h} = (35/4)(x^4 + y^4 + z^4 - 3/5) and S_4^{T_d} = -(4/9) S_4^{O_h}.
 */
export function multipoleLatticeSum(geometry: Geometry, l: 0 | 2 | 4, x: number, y: number, z: number): number {
  let sum = 0
  for (const [lx, ly, lz] of ligandDirections(geometry)) {
    sum += legendreP(l, x * lx + y * ly + z * lz)
  }
  return sum
}

/**
 * 8-point Gauss-Legendre nodes and weights on [-1, 1], exact for all polynomials up to degree 15.
 * Combined with a 16-point uniform trapezoidal rule in phi, spherical integrals of products
 * Y_a * S_4 * Y_b (polynomial degree 8) are exact to IEEE-754 double precision (< 1e-14).
 */
const GL8_NODES: readonly number[] = [
  -0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498,
  0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363,
]
const GL8_WEIGHTS: readonly number[] = [
  0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.362683783378362,
  0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763,
]
const PHI_QUAD_STEPS = 16

/** Integrate a function f(x, y, z) over the unit sphere S² via Gauss-Legendre x trapezoidal quadrature. */
export function integrateSphere(fn: (x: number, y: number, z: number) => number): number {
  const dPhi = (2 * Math.PI) / PHI_QUAD_STEPS
  let total = 0
  for (let i = 0; i < GL8_NODES.length; i++) {
    const z = GL8_NODES[i]
    const w = GL8_WEIGHTS[i]
    const rho = Math.sqrt(Math.max(0, 1 - z * z))
    let ring = 0
    for (let j = 0; j < PHI_QUAD_STEPS; j++) {
      const phi = j * dPhi
      ring += fn(rho * Math.cos(phi), rho * Math.sin(phi), z)
    }
    total += w * ring * dPhi
  }
  return total
}

/** 5x5 overlap matrix <Y_{2,alpha} | Y_{2,beta}> by spherical quadrature (verifies exact orthonormality). */
export function orbitalOverlapMatrix(): number[][] {
  return ORBITAL_IDS.map(a =>
    ORBITAL_IDS.map(b =>
      integrateSphere((x, y, z) => realDOrbitalXYZ(a, x, y, z) * realDOrbitalXYZ(b, x, y, z)),
    ),
  )
}

/**
 * 5x5 crystal-field perturbation matrix in units of Delta_o = (5/3) * c_4:
 * V_{ab} = (3/5) * integral Y_a(r_hat) * S_4(r_hat; geometry) * Y_b(r_hat) dOmega.
 *
 * In O_h this yields diag(+0.6, +0.6, -0.4, -0.4, -0.4) with trace 0.
 * In T_d this yields diag(-4/15, -4/15, +8/45, +8/45, +8/45) = (4/9) diag(-0.6, -0.6, +0.4, +0.4, +0.4).
 */
export function perturbationMatrix(geometry: Geometry): number[][] {
  return ORBITAL_IDS.map(a =>
    ORBITAL_IDS.map(b =>
      0.6 * integrateSphere((x, y, z) =>
        realDOrbitalXYZ(a, x, y, z) * multipoleLatticeSum(geometry, 4, x, y, z) * realDOrbitalXYZ(b, x, y, z)),
    ),
  )
}

/** Analytical orbital energy in units of the geometry's own splitting Delta (Delta_o for O_h, Delta_t for T_d). */
export function orbitalEigenvalueInDelta(geometry: Geometry, id: OrbitalId): number {
  const isE = id === 'dx2y2' || id === 'dz2'
  if (geometry === 'oh') return isE ? 0.6 : -0.4
  return isE ? -0.6 : 0.4
}

/** Analytical orbital energy in units of Delta_o (including the exact 4/9 factor in T_d). */
export function orbitalEigenvalueInDeltaO(geometry: Geometry, id: OrbitalId): number {
  const scale = geometry === 'oh' ? 1 : TETRAHEDRAL_RATIO
  return scale * orbitalEigenvalueInDelta(geometry, id)
}

/** Orbital probability density |Y_{2,alpha}(R_hat_k)|^2 evaluated at each ligand site. */
export function ligandDensities(geometry: Geometry, id: OrbitalId): number[] {
  return ligandDirections(geometry).map(([lx, ly, lz]) => {
    const val = realDOrbitalXYZ(id, lx, ly, lz)
    return val * val
  })
}

/** Ligand distance R(f) / a along the approach timeline f in [0, 1]. */
export function approachRadiusRatio(fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  return APPROACH_START_RATIO - (APPROACH_START_RATIO - 1) * f
}

/** Exact electrostatic scaling (a / R(f))^5 along the ligand-approach timeline. */
export function approachFieldScale(fraction: number): number {
  const r = approachRadiusRatio(fraction)
  const inv = 1 / r
  return inv * inv * inv * inv * inv
}

/** Spin-only magnetic moment mu_s = sqrt(u (u + 2)) in Bohr magnetons (BM). */
export function spinOnlyMoment(unpaired: number): number {
  return Math.sqrt(Math.max(0, unpaired) * (Math.max(0, unpaired) + 2))
}

export type SpinConfig = {
  /** Number of electrons in the lower degenerate set (t_2g in O_h, e in T_d). */
  lowerCount: number
  /** Number of electrons in the upper degenerate set (e_g in O_h, t_2 in T_d). */
  upperCount: number
  /** Per-orbital electron count [0 | 1 | 2] for the lower set (length 3 in O_h, 2 in T_d). */
  lowerOrbitals: number[]
  /** Per-orbital electron count [0 | 1 | 2] for the upper set (length 2 in O_h, 3 in T_d). */
  upperOrbitals: number[]
  /** Total doubly occupied orbitals p. */
  totalPairs: number
  /** Free-ion Hund pairs p_free = max(0, n - 5). */
  freeIonPairs: number
  /** Additional pairs relative to free ion: Delta_p = p - p_free. */
  extraPairs: number
  /** Number of unpaired electrons u = n - 2p. */
  unpaired: number
  /** Spin-only magnetic moment mu_s in Bohr magnetons. */
  muSpin: number
  /** Pure crystal-field orbital energy coefficient in units of the geometry's own Delta. */
  cfseCoeffDelta: number
  /** Pure crystal-field orbital energy coefficient in units of Delta_o. */
  cfseCoeffDeltaO: number
  /** Label such as "t2g^4 eg^2" or "e^3 t2^3". */
  notation: string
}

function distributeHund(electrons: number, slots: number): number[] {
  const occ = new Array<number>(slots).fill(0)
  let rem = electrons
  for (let i = 0; i < slots && rem > 0; i++) { occ[i] += 1; rem -= 1 }
  for (let i = 0; i < slots && rem > 0; i++) { occ[i] += 1; rem -= 1 }
  return occ
}

/**
 * Build the exact high-spin or low-spin electron configuration for d^n in O_h or T_d.
 * High-spin populates all 5 orbitals singly before pairing; low-spin fills the lower set completely
 * before promoting electrons to the upper set.
 */
export function spinConfiguration(geometry: Geometry, rawElectrons: number, preference: 'high' | 'low'): SpinConfig {
  const n = Math.min(9, Math.max(1, Math.round(rawElectrons)))
  const lowerSlots = geometry === 'oh' ? 3 : 2
  const upperSlots = geometry === 'oh' ? 2 : 3
  const lowerEnergy = geometry === 'oh' ? -0.4 : -0.6
  const upperEnergy = geometry === 'oh' ? 0.6 : 0.4

  let lowerCount: number
  let upperCount: number
  if (preference === 'high') {
    // Fill lower singly (up to lowerSlots), then upper singly (up to upperSlots),
    // then pair lower, then pair upper.
    const firstPassLower = Math.min(n, lowerSlots)
    const firstPassUpper = Math.min(Math.max(0, n - lowerSlots), upperSlots)
    const secondPassLower = Math.min(Math.max(0, n - 5), lowerSlots)
    const secondPassUpper = Math.max(0, n - 5 - lowerSlots)
    lowerCount = firstPassLower + secondPassLower
    upperCount = firstPassUpper + secondPassUpper
  } else {
    // Low-spin: fill lower set up to 2 * lowerSlots first, then upper set.
    lowerCount = Math.min(n, 2 * lowerSlots)
    upperCount = n - lowerCount
  }

  const lowerOrbitals = distributeHund(lowerCount, lowerSlots)
  const upperOrbitals = distributeHund(upperCount, upperSlots)
  const totalPairs = Math.max(0, lowerCount - lowerSlots) + Math.max(0, upperCount - upperSlots)
  const freeIonPairs = Math.max(0, n - 5)
  const extraPairs = totalPairs - freeIonPairs
  const unpaired = n - 2 * totalPairs
  const cfseCoeffDelta = lowerCount * lowerEnergy + upperCount * upperEnergy
  const scale = geometry === 'oh' ? 1 : TETRAHEDRAL_RATIO
  const notation = geometry === 'oh'
    ? `t2g^${lowerCount} eg^${upperCount}`
    : `e^${lowerCount} t2^${upperCount}`

  return {
    lowerCount,
    upperCount,
    lowerOrbitals,
    upperOrbitals,
    totalPairs,
    freeIonPairs,
    extraPairs,
    unpaired,
    muSpin: spinOnlyMoment(unpaired),
    cfseCoeffDelta,
    cfseCoeffDeltaO: cfseCoeffDelta * scale,
    notation,
  }
}

/** Total stabilisation energy E / P = cfseCoeffDeltaO * (Delta_o / P) + extraPairs. */
export function totalEnergyOverP(config: SpinConfig, deltaOOverP: number): number {
  return config.cfseCoeffDeltaO * deltaOOverP + config.extraPairs
}

/** Exact crossover value of Delta_o / P where E_LS = E_HS (1.0 in O_h, 2.25 in T_d, null when unique). */
export function crossoverDeltaOOverP(geometry: Geometry, electrons: number): number | null {
  const hs = spinConfiguration(geometry, electrons, 'high')
  const ls = spinConfiguration(geometry, electrons, 'low')
  if (hs.lowerCount === ls.lowerCount) return null
  return geometry === 'oh' ? 1 : 1 / TETRAHEDRAL_RATIO
}

export type CrystalFieldControls = {
  /** Equilibrium octahedral field splitting in units of pairing energy P: Delta_o / P. */
  fieldRatio: number
  /** d-electron count n in 1..9. */
  electrons: number
  /** Active orbital choice index: 0 = dx2-y2, 1 = dz2, 2 = dxy. */
  orbitalIndex: number
  /** Geometry choice index: 0 = O_h, 1 = T_d. */
  geometryIndex: number
}

export type CrystalFieldState = {
  geometry: Geometry
  orbital: ShownOrbitalId
  electrons: number
  /** Target equilibrium Delta_o / P from slider. */
  fieldRatioEq: number
  /** Ligand approach radius R(f) / a in [1.0, 1.5]. */
  approachRadius: number
  /** Inverse-fifth-power approach factor (a / R(f))^5 in [0.1317, 1.0]. */
  approachScale: number
  /** Effective Delta_o / P at the current timeline fraction. */
  deltaOEffOverP: number
  /** Effective splitting of the active geometry in units of P (Delta_o/P in O_h, Delta_t/P in T_d). */
  deltaEffOverP: number
  /** Equilibrium splitting of the active geometry in units of P. */
  deltaEqOverP: number
  /** Effective splitting in cm^-1 using Fe^2+ P = 17,600 cm^-1. */
  deltaEffCm1: number
  /** Equilibrium splitting in cm^-1 using Fe^2+ P = 17,600 cm^-1. */
  deltaEqCm1: number
  /** Active orbital energy in units of Delta (+0.6/-0.4 in O_h, -0.6/+0.4 in T_d). */
  orbitalEnergyInDelta: number
  /** Active orbital energy in units of P at the current timeline frame. */
  orbitalEnergyOverP: number
  /** Active orbital energy in cm^-1 at the current timeline frame. */
  orbitalEnergyCm1: number
  /** |Y(R_hat_k)|^2 at each ligand site for the active orbital. */
  ligandHits: number[]
  /** Sum of |Y(R_hat_k)|^2 across all ligand sites. */
  totalLigandDensity: number
  /** High-spin candidate configuration. */
  highSpin: SpinConfig
  /** Low-spin candidate configuration. */
  lowSpin: SpinConfig
  /** Whether a distinct high-spin vs low-spin competition exists for this (geometry, electrons). */
  hasCrossover: boolean
  /** Crossover ratio Delta_o / P (1.0 in O_h, 2.25 in T_d, null if unique). */
  crossoverRatio: number | null
  /** Active ground-state spin regime. */
  regime: SpinRegime
  /** Active ground-state configuration. */
  active: SpinConfig
  /** Ground-state total stabilisation energy in units of P. */
  groundEnergyOverP: number
  /** Ground-state total stabilisation energy in cm^-1. */
  groundEnergyCm1: number
  /** High-spin energy in units of P at the current frame. */
  highSpinEnergyOverP: number
  /** Low-spin energy in units of P at the current frame. */
  lowSpinEnergyOverP: number
}

let cached: { key: string; state: CrystalFieldState } | undefined

/**
 * Full cached crystal-field state for one frame, shared by the 3D scene, readouts, and linked plate.
 */
export function crystalFieldState(controls: CrystalFieldControls, fraction: number): CrystalFieldState {
  const f = Math.min(1, Math.max(0, fraction))
  const electrons = Math.min(9, Math.max(1, Math.round(controls.electrons)))
  const orbitalIndex = Math.min(2, Math.max(0, Math.round(controls.orbitalIndex)))
  const geometry: Geometry = Math.round(controls.geometryIndex) === 1 ? 'td' : 'oh'
  const fieldRatioEq = Math.max(0, controls.fieldRatio)
  const key = `${fieldRatioEq.toFixed(6)}|${electrons}|${orbitalIndex}|${geometry}|${f.toFixed(6)}`
  if (cached?.key === key) return cached.state

  const orbital = SHOWN_ORBITALS[orbitalIndex]
  const approachRadius = approachRadiusRatio(f)
  const approachScale = approachFieldScale(f)
  const deltaOEffOverP = fieldRatioEq * approachScale
  const geomScale = geometry === 'oh' ? 1 : TETRAHEDRAL_RATIO
  const deltaEqOverP = fieldRatioEq * geomScale
  const deltaEffOverP = deltaOEffOverP * geomScale
  const deltaEqCm1 = deltaEqOverP * PAIRING_ENERGY_FE2
  const deltaEffCm1 = deltaEffOverP * PAIRING_ENERGY_FE2

  const orbitalEnergyInDelta = orbitalEigenvalueInDelta(geometry, orbital)
  const orbitalEnergyOverP = orbitalEnergyInDelta * deltaEffOverP
  const orbitalEnergyCm1 = orbitalEnergyOverP * PAIRING_ENERGY_FE2
  const ligandHits = ligandDensities(geometry, orbital)
  const totalLigandDensity = ligandHits.reduce((sum, v) => sum + v, 0)

  const highSpin = spinConfiguration(geometry, electrons, 'high')
  const lowSpin = spinConfiguration(geometry, electrons, 'low')
  const hasCrossover = highSpin.lowerCount !== lowSpin.lowerCount
  const crossoverRatio = hasCrossover ? (geometry === 'oh' ? 1 : 1 / TETRAHEDRAL_RATIO) : null
  const highSpinEnergyOverP = totalEnergyOverP(highSpin, deltaOEffOverP)
  const lowSpinEnergyOverP = totalEnergyOverP(lowSpin, deltaOEffOverP)

  let regime: SpinRegime
  let active: SpinConfig
  if (!hasCrossover) {
    regime = 'unique'
    active = highSpin
  } else if (deltaEffOverP > 1) {
    regime = 'low'
    active = lowSpin
  } else {
    regime = 'high'
    active = highSpin
  }

  const groundEnergyOverP = totalEnergyOverP(active, deltaOEffOverP)
  const groundEnergyCm1 = groundEnergyOverP * PAIRING_ENERGY_FE2

  const state: CrystalFieldState = {
    geometry,
    orbital,
    electrons,
    fieldRatioEq,
    approachRadius,
    approachScale,
    deltaOEffOverP,
    deltaEffOverP,
    deltaEqOverP,
    deltaEffCm1,
    deltaEqCm1,
    orbitalEnergyInDelta,
    orbitalEnergyOverP,
    orbitalEnergyCm1,
    ligandHits,
    totalLigandDensity,
    highSpin,
    lowSpin,
    hasCrossover,
    crossoverRatio,
    regime,
    active,
    groundEnergyOverP,
    groundEnergyCm1,
    highSpinEnergyOverP,
    lowSpinEnergyOverP,
  }
  cached = { key, state }
  return state
}
