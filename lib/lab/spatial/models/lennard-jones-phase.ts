/**
 * Exact Lennard-Jones 12-6 crystal lattice sums, harmonic Einstein cage stiffness, and virial gas.
 *
 * Conventions and reduced units:
 * - Distances are in units of the zero-crossing diameter σ (for argon, σ = 3.405 Å).
 * - Energies are in units of the pair well depth ε (for argon, ε/k_B = 119.8 K).
 * - Reduced temperature is T* = k_B T / ε, reduced force is F* = F σ / ε, reduced pressure is
 *   P* = P σ³ / ε, and reduced second virial coefficient is B₂* = B₂ / σ³.
 * - Pair potential: U*(r) = 4 (r⁻¹² − r⁻⁶). Minimum at r₀ = 2^(1/6) ≈ 1.122462 with U*(r₀) = −1.
 * - Radial pair force: F*(r) = −dU* / dr = 24 (2 r⁻¹³ − r⁻⁷). Positive means repulsive (pushing
 *   outward, r < r₀); negative means attractive (pulling inward, r > r₀).
 * - FCC lattice: conventional cube edge a = √2 · r, sites at (n₁, n₂, n₃) · (r / √2) with
 *   n₁ + n₂ + n₃ even. Shell index m = (n₁² + n₂² + n₃²) / 2 sits at radius r_m = √m · r.
 * - Crystal cohesive energy per atom: u*(r) = ½ Σ_{j≠0} U*(r_j) = 2 (A₁₂ r⁻¹² − A₆ r⁻⁶),
 *   where A_p = Σ_{j≠0} (r / r_j)^p. Hydrostatic pressure P* = −du* / dv with v = r³ / √2.
 * - Second virial coefficient: B₂*(T*) = −2π ∫₀^∞ (exp(−U*(r)/T*) − 1) r² dr, split at r = 1
 *   into repulsive core (r < 1, positive) and attractive tail (r > 1, negative). Zero at the
 *   Boyle temperature T_B* ≈ 3.417928.
 */
import type { Vec3 } from '../types'

export type ShellMode = 0 | 1 | 2

export type FccSite = {
  /** Integer FCC coordinates (n₁, n₂, n₃) with n₁ + n₂ + n₃ even. */
  integer: Vec3
  /** Position in units of the nearest-neighbour spacing r: (n₁, n₂, n₃) / √2. */
  unit: Vec3
  shell: 1 | 2 | 3
  radiusRatio: number
}

export type ShellSumRow = {
  shell: number
  m: number
  count: number
  radiusRatio: number
  /** Cumulative A₁₂ up to and including this shell. */
  a12: number
  /** Cumulative A₆ up to and including this shell. */
  a6: number
  /** Equilibrium nearest-neighbour spacing r_eq / σ for this truncated sum. */
  rEq: number
  /** Cohesive energy per atom u₀ / ε at r_eq for this truncated sum. */
  u0: number
}

export type LatticeSums = {
  a6: number
  a8: number
  a12: number
  a14: number
  rawA6: number
  rawA12: number
  cutoffRatio: number
  shells: ShellSumRow[]
}

export type VirialBreakdown = {
  total: number
  repulsive: number
  attractive: number
}

export type LabControls = {
  spacing: number
  temperature: number
  shells: number
}

export type PhaseState = {
  spacing: number
  temperature: number
  mode: ShellMode
  modeLabel: string
  fraction: number
  /** Equilibrium spacing r_eq / σ for the active shell mode. */
  rEq: number
  /** Minimum energy (pair U or cohesive u per atom, in ε) for the active shell mode. */
  u0: number
  /** Active energy at current spacing r (pair U for mode 0, cohesive u per atom for modes 1–2). */
  energy: number
  /** Full FCC cohesive energy u_FCC(r) / ε at current spacing r. */
  fccEnergy: number
  /** 1st-shell cohesive energy u₁(r) / ε at current spacing r. */
  firstShellEnergy: number
  /** Isolated pair energy U(r) / ε at current spacing r. */
  pairEnergy: number
  /** Effective A₁₂ and A₆ sums for the active mode (1, 1 for pair; 12, 12 for 1st shell; full FCC). */
  a12: number
  a6: number
  /** Radial pair forces F*(r_m) on 1st, 2nd, and 3rd shells (+ repulsive, − attractive). */
  pairForce1: number
  pairForce2: number
  pairForce3: number
  /** Hydrostatic crystal pressure P*(r) in ε/σ³ (0 for pair mode). */
  pressure: number
  /** Exact harmonic stiffness (Einstein K_E* in modes 1–2, pair curvature k* in mode 0). */
  stiffness: number
  /** True when the harmonic well has positive restoring curvature at this spacing. */
  cageStable: boolean
  /** Harmonic RMS displacement u_rms / σ from classical equipartition (Infinity if unstable). */
  harmonicUrms: number
  /** Lindemann ratio u_rms / r when stable (Infinity if unstable). */
  lindemannRatio: number
  /** Smoothly bounded visual oscillation amplitude in σ units for the 3D scene. */
  visualUrms: number
  /** Instantaneous central-atom displacement vector at `fraction`, in σ units. */
  centreDisplacement: Vec3
  /** Second virial coefficient B₂*(T*) and its repulsive/attractive decomposition in σ³. */
  virial: VirialBreakdown
}

const TAU = 2 * Math.PI
export const START_FRACTION = 0.25
export const PAIR_MIN_R = Math.pow(2, 1 / 6)
export const PAIR_INFLECTION_R = Math.pow(26 / 7, 1 / 6)
export const ARGON_SIGMA_ANGSTROM = 3.405
export const ARGON_EPS_OVER_KB = 119.8

/** Lennard-Jones 12-6 pair potential U*(r) = 4 (r⁻¹² − r⁻⁶). */
export function pairPotential(r: number): number {
  const inv2 = 1 / (r * r)
  const inv6 = inv2 * inv2 * inv2
  return 4 * (inv6 * inv6 - inv6)
}

/** Radial pair force F*(r) = −dU* / dr = 24 (2 r⁻¹³ − r⁻⁷). Positive = repulsive, negative = attractive. */
export function pairForce(r: number): number {
  const inv = 1 / r
  const inv2 = inv * inv
  const inv6 = inv2 * inv2 * inv2
  return 24 * inv * (2 * inv6 * inv6 - inv6)
}

/** Pair potential curvature d²U* / dr² = 24 (26 r⁻¹⁴ − 7 r⁻⁸). */
export function pairCurvature(r: number): number {
  const inv2 = 1 / (r * r)
  const inv6 = inv2 * inv2 * inv2
  const inv8 = inv6 * inv2
  return 24 * (26 * inv8 * inv6 - 7 * inv8)
}

/** FCC cohesive energy per atom u*(r) = 2 (A₁₂ r⁻¹² − A₆ r⁻⁶). */
export function cohesiveEnergy(r: number, a12: number, a6: number): number {
  const inv2 = 1 / (r * r)
  const inv6 = inv2 * inv2 * inv2
  return 2 * (a12 * inv6 * inv6 - a6 * inv6)
}

/** Derivative du* / dr = 12 (A₆ r⁻⁷ − 2 A₁₂ r⁻¹³) of the cohesive energy per atom. */
export function cohesiveDerivative(r: number, a12: number, a6: number): number {
  const inv = 1 / r
  const inv2 = inv * inv
  const inv6 = inv2 * inv2 * inv2
  return 12 * inv * (a6 * inv6 - 2 * a12 * inv6 * inv6)
}

/** Static hydrostatic pressure P*(r) = −du* / dv = (4√2 / r³)(2 A₁₂ r⁻¹² − A₆ r⁻⁶). */
export function crystalPressure(r: number, a12: number, a6: number): number {
  const inv2 = 1 / (r * r)
  const inv3 = inv2 / r
  const inv6 = inv3 * inv3
  return 4 * Math.SQRT2 * inv3 * (2 * a12 * inv6 * inv6 - a6 * inv6)
}

/** Static bulk modulus B*(r) = −v dP* / dv = (4√2 / r³)(10 A₁₂ r⁻¹² − 3 A₆ r⁻⁶). */
export function bulkModulus(r: number, a12: number, a6: number): number {
  const inv2 = 1 / (r * r)
  const inv3 = inv2 / r
  const inv6 = inv3 * inv3
  return 4 * Math.SQRT2 * inv3 * (10 * a12 * inv6 * inv6 - 3 * a6 * inv6)
}

/** Exact 3D Einstein cage spring constant K_E*(r) = ⅓ Σ ∇²U*(r_j) = 176 A₁₄ r⁻¹⁴ − 40 A₈ r⁻⁸. */
export function einsteinStiffness(r: number, a14: number, a8: number): number {
  const inv2 = 1 / (r * r)
  const inv6 = inv2 * inv2 * inv2
  const inv8 = inv6 * inv2
  return 176 * a14 * inv8 * inv6 - 40 * a8 * inv8
}

/**
 * Directly enumerate all FCC lattice vectors inside a sphere of radius R_c = (maxIndex / √2) r,
 * accumulate shell-by-shell sums, and add the analytical continuum tail beyond R_c.
 */
export function computeFccLatticeSums(maxIndex = 30): LatticeSums {
  const maxM = (maxIndex * maxIndex) / 2
  const shellCounts = new Map<number, number>()
  for (let i = -maxIndex; i <= maxIndex; i++) {
    for (let j = -maxIndex; j <= maxIndex; j++) {
      for (let k = -maxIndex; k <= maxIndex; k++) {
        if ((i + j + k) & 1) continue
        const s = i * i + j * j + k * k
        if (s === 0) continue
        const m = s / 2
        if (m > maxM) continue
        shellCounts.set(m, (shellCounts.get(m) ?? 0) + 1)
      }
    }
  }
  const sorted = [...shellCounts.entries()].sort((a, b) => a[0] - b[0])
  let rawA6 = 0
  let rawA8 = 0
  let rawA12 = 0
  let rawA14 = 0
  const shells: ShellSumRow[] = []
  for (let idx = 0; idx < sorted.length; idx++) {
    const [m, count] = sorted[idx]
    const invM = 1 / m
    const invM3 = invM * invM * invM
    const invM6 = invM3 * invM3
    rawA6 += count * invM3
    rawA8 += count * invM3 * invM
    rawA12 += count * invM6
    rawA14 += count * invM6 * invM
    if (idx < 12) {
      shells.push({
        shell: idx + 1,
        m,
        count,
        radiusRatio: Math.sqrt(m),
        a12: rawA12,
        a6: rawA6,
        rEq: Math.pow((2 * rawA12) / rawA6, 1 / 6),
        u0: -(rawA6 * rawA6) / (2 * rawA12),
      })
    }
  }
  // Continuum correction beyond R_c = √maxM · r using FCC number density ρ = √2 / r³:
  // ∫_{R_c}^∞ 4π R² (√2 / r³) (r / R)^p dR = 4π√2 / ((p − 3) (R_c / r)^(p − 3)).
  const cutoffRatio = Math.sqrt(maxM)
  const coeff = 4 * Math.PI * Math.SQRT2
  const a6 = rawA6 + coeff / (3 * Math.pow(cutoffRatio, 3))
  const a8 = rawA8 + coeff / (5 * Math.pow(cutoffRatio, 5))
  const a12 = rawA12 + coeff / (9 * Math.pow(cutoffRatio, 9))
  const a14 = rawA14 + coeff / (11 * Math.pow(cutoffRatio, 11))
  return { a6, a8, a12, a14, rawA6, rawA12, cutoffRatio, shells }
}

export const FULL_FCC_SUMS: LatticeSums = computeFccLatticeSums(30)
export const FCC_EQUILIBRIUM_R = Math.pow((2 * FULL_FCC_SUMS.a12) / FULL_FCC_SUMS.a6, 1 / 6)
export const FCC_COHESIVE_U0 = -(FULL_FCC_SUMS.a6 * FULL_FCC_SUMS.a6) / (2 * FULL_FCC_SUMS.a12)
export const FCC_SPINODAL_R = Math.pow(((10 / 3) * FULL_FCC_SUMS.a12) / FULL_FCC_SUMS.a6, 1 / 6)
export const FCC_CAGE_INSTABILITY_R = Math.pow((176 * FULL_FCC_SUMS.a14) / (40 * FULL_FCC_SUMS.a8), 1 / 6)

/** Enumerate the 42 FCC neighbours around the origin: 1st shell (12), 2nd shell (6), 3rd shell (24). */
function buildFccCluster(): { sites: FccSite[]; cuboctahedronEdges: [number, number][] } {
  const sites: FccSite[] = []
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      for (let k = -2; k <= 2; k++) {
        if ((i + j + k) & 1) continue
        const s = i * i + j * j + k * k
        if (s !== 2 && s !== 4 && s !== 6) continue
        const shell = (s / 2) as 1 | 2 | 3
        sites.push({
          integer: [i, j, k],
          unit: [i * Math.SQRT1_2, j * Math.SQRT1_2, k * Math.SQRT1_2],
          shell,
          radiusRatio: Math.sqrt(shell),
        })
      }
    }
  }
  sites.sort((a, b) => a.shell - b.shell || a.integer[0] - b.integer[0] || a.integer[1] - b.integer[1] || a.integer[2] - b.integer[2])
  // The 12 first-shell atoms form a regular cuboctahedron of edge length r (distance 1 in unit coords).
  const cuboctahedronEdges: [number, number][] = []
  for (let a = 0; a < 12; a++) {
    for (let b = a + 1; b < 12; b++) {
      const dx = sites[a].unit[0] - sites[b].unit[0]
      const dy = sites[a].unit[1] - sites[b].unit[1]
      const dz = sites[a].unit[2] - sites[b].unit[2]
      if (Math.abs(Math.hypot(dx, dy, dz) - 1) < 1e-6) cuboctahedronEdges.push([a, b])
    }
  }
  return { sites, cuboctahedronEdges }
}

const CLUSTER = buildFccCluster()
export const FCC_SITES: readonly FccSite[] = CLUSTER.sites
export const CUBOCTAHEDRON_EDGES: readonly [number, number][] = CLUSTER.cuboctahedronEdges

/** 16-point Gauss-Legendre nodes and weights on [−1, 1], computed once to machine precision. */
function buildGaussLegendre(n: number): { nodes: number[]; weights: number[] } {
  const nodes: number[] = []
  const weights: number[] = []
  for (let i = 1; i <= n / 2; i++) {
    let z = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5))
    let pp = 1
    for (let iter = 0; iter < 25; iter++) {
      let p1 = 1
      let p2 = 0
      for (let j = 1; j <= n; j++) {
        const p3 = p2
        p2 = p1
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1)
      const step = p1 / pp
      z -= step
      if (Math.abs(step) < 1e-15) break
    }
    const w = 2 / ((1 - z * z) * pp * pp)
    nodes.push(-z, z)
    weights.push(w, w)
  }
  return { nodes, weights }
}

const GL16 = buildGaussLegendre(16)

function integrateGL16(fn: (x: number) => number, a: number, b: number, panels: number): number {
  const h = (b - a) / panels
  let sum = 0
  for (let p = 0; p < panels; p++) {
    const mid = a + (p + 0.5) * h
    const half = 0.5 * h
    for (let i = 0; i < GL16.nodes.length; i++) {
      sum += GL16.weights[i] * fn(mid + half * GL16.nodes[i])
    }
  }
  return sum * (0.5 * h)
}

/**
 * Exact second virial coefficient B₂*(T*) = −2π ∫₀^∞ (exp(−U*(r)/T*) − 1) r² dr,
 * decomposed at r = 1 into the repulsive core (r < 1) and attractive tail (r > 1).
 * Uses composite 16-point Gauss-Legendre quadrature plus the exact u = 1/r transformation on [4, ∞).
 */
export function secondVirialBreakdown(temperature: number): VirialBreakdown {
  const t = Math.max(0.1, temperature)
  // For r <= rCore, U*(r)/T* > 700 whenever rCore <= (4 / (700 T*))^(1/12); 0.5 holds for all T* <= 100.
  const rCore = Math.min(0.5, Math.pow(4 / (80 * t), 1 / 12))
  const mayerR2 = (r: number) => {
    const arg = -pairPotential(r) / t
    const f = arg < -700 ? -1 : Math.expm1(arg)
    return f * r * r
  }
  const coreIntegral = -(rCore * rCore * rCore) / 3
  const wallIntegral = integrateGL16(mayerR2, rCore, 1.0, 2)
  const wellNear = integrateGL16(mayerR2, 1.0, 1.8, 2)
  const wellMid = integrateGL16(mayerR2, 1.8, 4.0, 2)
  // Tail [4, ∞) mapped by u = 1/r ∈ (0, 0.25]: r² dr = du / u⁴.
  const tail = integrateGL16(u => {
    const u2 = u * u
    const u6 = u2 * u2 * u2
    const arg = (-4 * (u6 * u6 - u6)) / t
    return Math.expm1(arg) / (u2 * u2)
  }, 0, 0.25, 2)

  const repulsive = -TAU * (coreIntegral + wallIntegral)
  const attractive = -TAU * (wellNear + wellMid + tail)
  return { total: repulsive + attractive, repulsive, attractive }
}

export const secondVirial = (temperature: number): number => secondVirialBreakdown(temperature).total

/** Lanczos approximation of the Euler Gamma function, used to cross-check B₂* via Lennard-Jones's series. */
function gammaFn(z: number): number {
  const coeff = [
    0.9999999999998099, 676.5203681218851, -1259.1392167224028,
    771.3234287776531, -176.6150291621406, 12.507343278686905,
    -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
  ]
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gammaFn(1 - z))
  const w = z - 1
  let x = coeff[0]
  for (let i = 1; i < coeff.length; i++) x += coeff[i] / (w + i)
  const t = w + 7.5
  return Math.sqrt(TAU) * Math.pow(t, w + 0.5) * Math.exp(-t) * x
}

/**
 * Independent analytical representation: Lennard-Jones's (1924) exact power series in T*^(−1/2):
 * B₂*(T*) = −(2π / 3) Σ_{n=0}^∞ (1 / (4 n!)) (4 / T*)^((2n+1)/4) Γ((2n − 1) / 4).
 */
export function secondVirialSeries(temperature: number): number {
  const y = 2 / Math.sqrt(temperature)
  let sum = 0
  let fact = 1
  for (let n = 0; n < 90; n++) {
    if (n > 0) fact *= n
    const term = (Math.pow(y, n + 0.5) * gammaFn((2 * n - 1) / 4)) / (4 * fact)
    sum += term
    if (n > 12 && Math.abs(term) < 1e-15 * Math.abs(sum)) break
  }
  return -((2 * Math.PI) / 3) * sum
}

/** Exact Boyle temperature T_B* where B₂*(T_B*) = 0, found by bisection to 1e-12. */
export function findBoyleTemperature(): number {
  let lo = 3.0
  let hi = 4.0
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi)
    if (secondVirial(mid) < 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

export const BOYLE_TEMPERATURE = findBoyleTemperature()

const VIRIAL_CURVE_CACHE: { t: number; b2: number }[] = Array.from({ length: 91 }, (_, i) => {
  const t = 0.5 + (4.5 * i) / 90
  return { t, b2: secondVirial(t) }
})

export function secondVirialCurve(): readonly { t: number; b2: number }[] {
  return VIRIAL_CURVE_CACHE
}

/**
 * Harmonic thermal displacement of an atom at cycle phase φ ∈ [0, 2π], in σ units.
 * For the reference atom (siteIndex = 0), ⟨|u₀(φ)|²⟩_φ = visualUrms² exactly.
 */
export function thermalDisplacement(
  siteIndex: number,
  unitPos: Vec3,
  phase: number,
  visualUrms: number,
  isPair: boolean,
): Vec3 {
  if (visualUrms <= 0) return [0, 0, 0]
  if (isPair) {
    // Diatomic radial oscillation along the pair bond axis [1, 0, 0] (in unit coords).
    const amp = visualUrms * Math.SQRT2
    if (siteIndex === 0) return [0.5 * amp * Math.sin(phase), 0.18 * amp * Math.sin(2 * phase), 0]
    return [-0.5 * amp * Math.sin(phase), -0.18 * amp * Math.sin(2 * phase), 0]
  }
  if (siteIndex === 0) {
    const s = visualUrms * Math.sqrt(2 / 3)
    return [
      s * Math.sin(phase),
      s * Math.sin(phase + (2 * Math.PI) / 3),
      s * Math.cos(2 * phase),
    ]
  }
  // Neighbours vibrate with deterministic lattice phase offsets at 42% of the central amplitude.
  const delta = 1.7 * unitPos[0] + 2.3 * unitPos[1] - 1.9 * unitPos[2]
  const s = 0.42 * visualUrms * Math.sqrt(2 / 3)
  return [
    s * Math.sin(phase + delta),
    s * Math.sin(phase + delta + (2 * Math.PI) / 3),
    s * Math.cos(2 * phase - delta),
  ]
}

const MODE_LABELS: Record<ShellMode, string> = {
  0: 'Pair only',
  1: '1st shell (12)',
  2: 'Full FCC shells',
}

function normalizeMode(raw: number): ShellMode {
  const rounded = Math.round(raw)
  if (rounded <= 0) return 0
  if (rounded === 1) return 1
  return 2
}

let cached: { key: string; state: PhaseState } | undefined

/**
 * Compute and cache the complete physical state for a Lab frame so the 3D scene,
 * readouts, and linked SVG plate share a single evaluation.
 */
export function phaseState(controls: LabControls, fraction: number): PhaseState {
  const spacing = Math.min(2.0, Math.max(0.85, controls.spacing))
  const temperature = Math.min(10.0, Math.max(0.2, controls.temperature))
  const mode = normalizeMode(controls.shells)
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${spacing.toFixed(6)}|${temperature.toFixed(6)}|${mode}|${clampedFraction.toFixed(6)}`
  if (cached?.key === key) return cached.state

  const pairEnergy = pairPotential(spacing)
  const firstShellEnergy = cohesiveEnergy(spacing, 12, 12)
  const fccEnergy = cohesiveEnergy(spacing, FULL_FCC_SUMS.a12, FULL_FCC_SUMS.a6)

  let a12: number
  let a6: number
  let rEq: number
  let u0: number
  let energy: number
  let pressure: number
  let stiffness: number

  if (mode === 0) {
    a12 = 1
    a6 = 1
    rEq = PAIR_MIN_R
    u0 = -1
    energy = pairEnergy
    pressure = 0
    stiffness = pairCurvature(spacing)
  } else if (mode === 1) {
    a12 = 12
    a6 = 12
    rEq = PAIR_MIN_R
    u0 = -6
    energy = firstShellEnergy
    pressure = crystalPressure(spacing, 12, 12)
    stiffness = einsteinStiffness(spacing, 12, 12)
  } else {
    a12 = FULL_FCC_SUMS.a12
    a6 = FULL_FCC_SUMS.a6
    rEq = FCC_EQUILIBRIUM_R
    u0 = FCC_COHESIVE_U0
    energy = fccEnergy
    pressure = crystalPressure(spacing, a12, a6)
    stiffness = einsteinStiffness(spacing, FULL_FCC_SUMS.a14, FULL_FCC_SUMS.a8)
  }

  const cageStable = stiffness > 0
  const dof = mode === 0 ? 1 : 3
  const harmonicUrms = cageStable ? Math.sqrt((dof * temperature) / stiffness) : Infinity
  const lindemannRatio = cageStable ? harmonicUrms / spacing : Infinity
  // Bound visual displacement smoothly so stretched/hot scenes stay legible inside the world box.
  const effectiveK = Math.max(stiffness, mode === 0 ? 25 : 45)
  const visualUrms = Math.min(0.22, Math.sqrt((dof * temperature) / effectiveK))
  const centreDisplacement = thermalDisplacement(0, [0, 0, 0], clampedFraction * TAU, visualUrms, mode === 0)

  const state: PhaseState = {
    spacing,
    temperature,
    mode,
    modeLabel: MODE_LABELS[mode],
    fraction: clampedFraction,
    rEq,
    u0,
    energy,
    fccEnergy,
    firstShellEnergy,
    pairEnergy,
    a12,
    a6,
    pairForce1: pairForce(spacing),
    pairForce2: pairForce(spacing * Math.SQRT2),
    pairForce3: pairForce(spacing * Math.sqrt(3)),
    pressure,
    stiffness,
    cageStable,
    harmonicUrms,
    lindemannRatio,
    visualUrms,
    centreDisplacement,
    virial: secondVirialBreakdown(temperature),
  }
  cached = { key, state }
  return state
}
