/**
 * Exact 3D cubic X-ray crystallography: Bragg's law, Laue scattering vectors, geometric
 * structure factors for SC, BCC and FCC conventional cells, explicit 3x3x3 finite-lattice
 * phase summation, and powder diffraction stick spectra with systematic absences.
 *
 * Conventions and units:
 * - All lengths are dimensionless ratios to the cubic conventional lattice constant `a`
 *   (so `d/a`, `lambdaRatio = lambda / a`, and atomic coordinates lie in `[0, 1]^3` for one
 *   unit cell and `[0, N)^3` for an `N x N x N` finite crystal).
 * - Wavevectors use the physicist's convention `|k_i| = |k_f| = 2 * pi / lambda`, in units
 *   of `1 / a`. The scattering vector is `Delta k = k_f - k_i`, and the Laue condition is
 *   `Delta k = G_hkl = (2 * pi / a) * (h, k, l)`.
 * - Right-handed Cartesian crystal axes `(x, y, z)` along the cube edges. Conventional unit-cell
 *   bases (fractional coordinates):
 *     * SC  (0, 1 atom):  (0,0,0)
 *     * BCC (1, 2 atoms): (0,0,0), (1/2,1/2,1/2)
 *     * FCC (2, 4 atoms): (0,0,0), (0,1/2,1/2), (1/2,0,1/2), (1/2,1/2,0)
 * - Angles are in radians unless a field or function name ends in `Deg`.
 * - For specular reflection off planes `(h, k, l)` with unit normal `n = (h, k, l) / sqrt(n2)`
 *   at grazing angle `alpha` to the plane:
 *     * `k_i = (2*pi/lambda) * (cos(alpha) * t - sin(alpha) * n)`
 *     * `k_f = (2*pi/lambda) * (cos(alpha) * t + sin(alpha) * n)`
 *     * `Delta k = k_f - k_i = (4*pi*sin(alpha)/lambda) * n = (2*pi*q/a) * (h, k, l)`
 *   where `q = 2 * d_hkl * sin(alpha) / lambda` is the optical path difference between adjacent
 *   integer `(hkl)` planes in units of the wavelength `lambda`. Exact Bragg diffraction is `q = 1`.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
const TAU = 2 * Math.PI

export type LatticeKind = 'SC' | 'BCC' | 'FCC'
export type MillerIndex = readonly [number, number, number]
export type Complex = { re: number; im: number }

export const LATTICES: readonly { id: number; kind: LatticeKind; name: string; basis: readonly Vec3[] }[] = [
  { id: 0, kind: 'SC', name: 'Simple cubic (SC)', basis: [[0, 0, 0]] },
  { id: 1, kind: 'BCC', name: 'Body-centred cubic (BCC)', basis: [[0, 0, 0], [0.5, 0.5, 0.5]] },
  {
    id: 2,
    kind: 'FCC',
    name: 'Face-centred cubic (FCC)',
    basis: [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]],
  },
] as const

export const FAMILIES: readonly { id: number; hkl: MillerIndex; label: string; n2: number }[] = [
  { id: 0, hkl: [1, 0, 0], label: '(100)', n2: 1 },
  { id: 1, hkl: [1, 1, 0], label: '(110)', n2: 2 },
  { id: 2, hkl: [1, 1, 1], label: '(111)', n2: 3 },
  { id: 3, hkl: [2, 0, 0], label: '(200)', n2: 4 },
] as const

export const FINITE_CELLS = 3
export const START_FRACTION = 0.5

export type BasisPhasor = {
  basisIndex: number
  position: Vec3
  /** Dot product `h*x_j + k*y_j + l*z_j` (plane coordinate in units of `d_hkl`). */
  planeCoord: number
  /** Phase `2*pi * order * planeCoord` in radians. */
  phase: number
  re: number
  im: number
  isCorner: boolean
}

export type StructureFactorResult = {
  re: number
  im: number
  magnitude: number
  intensity: number
  basisCount: number
  phasors: BasisPhasor[]
}

export type BraggResult = {
  n2: number
  /** Interplanar spacing `d_hkl / a = 1 / sqrt(h^2 + k^2 + l^2)`. */
  dRatio: number
  /** `lambda / (2 * d_hkl) = (lambda / a) * sqrt(h^2 + k^2 + l^2) / 2`. */
  sinTheta: number
  /** Maximum physically achievable order `2 * d_hkl / lambda` at backscattering (`alpha = 90 deg`). */
  maxOrder: number
  /** True when `lambda <= 2 * d_hkl` (`sinTheta <= 1`). */
  accessible: boolean
  /** Grazing Bragg angle `theta` in radians (`null` when cut off). */
  theta: number | null
  /** Scattering angle `2*theta` in radians (`null` when cut off). */
  twoTheta: number | null
  thetaDeg: number | null
  twoThetaDeg: number | null
}

export type FiniteSumResult = {
  re: number
  im: number
  magnitude: number
  intensity: number
  atomCount: number
}

export type PowderLine = {
  n2: number
  /** Canonical representative family labels sharing this `n^2`, e.g. `111` or `300+221`. */
  label: string
  /** Total multiplicity of all symmetry-equivalent planes with `h^2 + k^2 + l^2 = n^2`. */
  multiplicity: number
  dRatio: number
  twoThetaDeg: number
  /** Exact `|S(h,k,l)|` for the active lattice (`0` when systematically absent). */
  structureMagnitude: number
  /** Integrated stick weight `|S|^2 * multiplicity` (summed across forms sharing `n^2`). */
  weight: number
  allowed: boolean
}

export type PowderSpectrum = {
  lattice: LatticeKind
  lambdaRatio: number
  lines: PowderLine[]
  allowedCount: number
  absentCount: number
  maxWeight: number
}

export type DiffractionControls = {
  lambdaRatio: number
  lattice: number
  family: number
}

export type DiffractionState = {
  lambdaRatio: number
  latticeId: number
  lattice: LatticeKind
  latticeName: string
  familyId: number
  hkl: MillerIndex
  familyLabel: string
  /** Interplanar spacing `d_hkl / a`. */
  dRatio: number
  /** Bragg geometry for exact `q = 1`. */
  bragg: BraggResult
  /** Exact crystallographic selection rule at `q = 1`. */
  allowed: boolean
  /** Exact crystallographic structure factor `S(h, k, l)` at `q = 1`. */
  braggStructure: StructureFactorResult
  /** True when the basis places atoms on half-integer planes (`h*x_j+k*y_j+l*z_j = half-integer`). */
  hasHalfPlaneBasis: boolean
  /** Timeline fraction clamped to `[0, 1]`. */
  fraction: number
  /** Target Bragg order `q_target = 0.5 + fraction` in `[0.5, 1.5]`. */
  targetOrder: number
  /** Physically achievable order `q_eff = min(q_target, 2*d/lambda)`. */
  effectiveOrder: number
  /** True if `targetOrder` exceeded the `2*d/lambda` backscattering ceiling and was clamped. */
  clampedToLimit: boolean
  /** Live grazing angle `alpha` in radians (`alpha = theta_B` at `fraction = 0.5` when accessible). */
  alpha: number
  alphaDeg: number
  /** Live scattering angle `2*alpha` in degrees. */
  twoAlphaDeg: number
  /** Live scattering vector `Delta k = (2*pi*q_eff) * (h, k, l)` in units of `1/a`. */
  deltaK: Vec3
  /** Live basis structure factor evaluated at `Delta k` (`q_eff`). */
  liveStructure: StructureFactorResult
  /** Live exact Laue geometric lattice factor `L_3(Delta k)`. */
  laueFactor: Complex & { magnitude: number }
  /** Live explicit brute-force 3x3x3 finite-lattice phase sum `A(Delta k)`. */
  finiteSum: FiniteSumResult
  /** Explicit 3x3x3 finite-lattice sum at the exact Bragg vector `G_hkl` (`q = 1`). */
  braggFiniteSum: FiniteSumResult
  /** Full powder diffraction stick pattern up to `2*theta <= 180 deg`. */
  powder: PowderSpectrum
}

export function latticeEntry(id: number) {
  const index = Math.max(0, Math.min(LATTICES.length - 1, Math.round(id)))
  return LATTICES[index]
}

export function familyEntry(id: number) {
  const index = Math.max(0, Math.min(FAMILIES.length - 1, Math.round(id)))
  return FAMILIES[index]
}

export function basisFor(lattice: LatticeKind): readonly Vec3[] {
  const found = LATTICES.find(entry => entry.kind === lattice)
  return found ? found.basis : LATTICES[0].basis
}

/** Cubic interplanar spacing `d_hkl / a = 1 / sqrt(h^2 + k^2 + l^2)`. */
export function dSpacingRatio(h: number, k: number, l: number): number {
  const n2 = h * h + k * k + l * l
  return 1 / Math.sqrt(n2)
}

/** Exact Bragg condition `sin(theta) = lambda / (2 * d_hkl)` and cutoff status. */
export function braggAngles(lambdaRatio: number, h: number, k: number, l: number): BraggResult {
  const n2 = h * h + k * k + l * l
  const dRatio = 1 / Math.sqrt(n2)
  const sinTheta = (lambdaRatio * Math.sqrt(n2)) / 2
  const maxOrder = (2 * dRatio) / lambdaRatio
  if (sinTheta > 1 + 1e-12) {
    return {
      n2, dRatio, sinTheta, maxOrder, accessible: false,
      theta: null, twoTheta: null, thetaDeg: null, twoThetaDeg: null,
    }
  }
  const theta = Math.asin(Math.min(1, Math.max(0, sinTheta)))
  const twoTheta = 2 * theta
  return {
    n2, dRatio, sinTheta, maxOrder, accessible: true,
    theta, twoTheta, thetaDeg: theta / DEG, twoThetaDeg: twoTheta / DEG,
  }
}

/** Exact analytical crystallographic selection rule for cubic Bravais centring. */
export function selectionRuleAllowed(lattice: LatticeKind, h: number, k: number, l: number): boolean {
  if (lattice === 'SC') return true
  if (lattice === 'BCC') return ((h + k + l) & 1) === 0
  return (h & 1) === (k & 1) && (k & 1) === (l & 1)
}

/**
 * Geometric structure factor over the conventional cell basis:
 * `S(order * h, order * k, order * l) = sum_j exp(2*pi*i * order * (h*x_j + k*y_j + l*z_j))`.
 * At `order = 1`, this is the exact crystallographic structure factor `S(h, k, l)`.
 */
export function structureFactor(
  lattice: LatticeKind,
  h: number,
  k: number,
  l: number,
  order = 1,
): StructureFactorResult {
  const basis = basisFor(lattice)
  let re = 0
  let im = 0
  const phasors: BasisPhasor[] = basis.map((position, basisIndex) => {
    const planeCoord = h * position[0] + k * position[1] + l * position[2]
    const phase = TAU * order * planeCoord
    const c = Math.cos(phase)
    const s = Math.sin(phase)
    re += c
    im += s
    return {
      basisIndex,
      position,
      planeCoord,
      phase,
      re: c,
      im: s,
      isCorner: basisIndex === 0,
    }
  })
  // Snap sub-1e-13 numerical noise to exact zero for clean display and strict zero checks.
  const cleanRe = Math.abs(re) < 1e-13 ? 0 : re
  const cleanIm = Math.abs(im) < 1e-13 ? 0 : im
  const intensity = cleanRe * cleanRe + cleanIm * cleanIm
  return {
    re: cleanRe,
    im: cleanIm,
    magnitude: Math.sqrt(intensity),
    intensity,
    basisCount: basis.length,
    phasors,
  }
}

/**
 * Specular scattering wavevectors `k_i`, `k_f`, and `Delta k = k_f - k_i` in crystal coordinates
 * (units of `1 / a`), for elastic scattering off `(hkl)` at grazing angle `alpha`.
 */
export function specularScattering(
  lambdaRatio: number,
  h: number,
  k: number,
  l: number,
  alpha: number,
): { ki: Vec3; kf: Vec3; deltaK: Vec3; normal: Vec3; tangent: Vec3 } {
  const norm = Math.hypot(h, k, l)
  const normal: Vec3 = [h / norm, k / norm, l / norm]
  // Deterministic reference vector not parallel to `normal`.
  const ref: Vec3 = Math.abs(normal[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]
  const dot = ref[0] * normal[0] + ref[1] * normal[1] + ref[2] * normal[2]
  const rawT: Vec3 = [ref[0] - dot * normal[0], ref[1] - dot * normal[1], ref[2] - dot * normal[2]]
  const tLen = Math.hypot(...rawT)
  const tangent: Vec3 = [rawT[0] / tLen, rawT[1] / tLen, rawT[2] / tLen]
  const kMag = TAU / lambdaRatio
  const cosA = Math.cos(alpha)
  const sinA = Math.sin(alpha)
  const ki: Vec3 = [
    kMag * (cosA * tangent[0] - sinA * normal[0]),
    kMag * (cosA * tangent[1] - sinA * normal[1]),
    kMag * (cosA * tangent[2] - sinA * normal[2]),
  ]
  const kf: Vec3 = [
    kMag * (cosA * tangent[0] + sinA * normal[0]),
    kMag * (cosA * tangent[1] + sinA * normal[1]),
    kMag * (cosA * tangent[2] + sinA * normal[2]),
  ]
  const deltaK: Vec3 = [kf[0] - ki[0], kf[1] - ki[1], kf[2] - ki[2]]
  return { ki, kf, deltaK, normal, tangent }
}

/**
 * Direct brute-force path-difference phase summation over every atom of an `N x N x N` finite
 * cubic crystal: `A(Delta k) = sum_{n in [0,N)^3} sum_{j in basis} exp(i * Delta k . (n + u_j))`.
 */
export function finiteLatticeSum(
  lattice: LatticeKind,
  deltaK: Vec3,
  cells = FINITE_CELLS,
): FiniteSumResult {
  const basis = basisFor(lattice)
  const [dkx, dky, dkz] = deltaK
  let re = 0
  let im = 0
  let atomCount = 0
  for (let nx = 0; nx < cells; nx++) {
    for (let ny = 0; ny < cells; ny++) {
      for (let nz = 0; nz < cells; nz++) {
        for (let j = 0; j < basis.length; j++) {
          const [bx, by, bz] = basis[j]
          const phase = dkx * (nx + bx) + dky * (ny + by) + dkz * (nz + bz)
          re += Math.cos(phase)
          im += Math.sin(phase)
          atomCount++
        }
      }
    }
  }
  const cleanRe = Math.abs(re) < 1e-11 ? 0 : re
  const cleanIm = Math.abs(im) < 1e-11 ? 0 : im
  const intensity = cleanRe * cleanRe + cleanIm * cleanIm
  return { re: cleanRe, im: cleanIm, magnitude: Math.sqrt(intensity), intensity, atomCount }
}

/** Exact closed-form 1D geometric series `sum_{n=0}^{N-1} exp(i * n * phi)`. */
function geometricSeries1D(phi: number, n: number): Complex {
  const half = phi / 2
  const sinHalf = Math.sin(half)
  if (Math.abs(sinHalf) < 1e-12) {
    // sin(phi/2) = 0 iff phi is an integer multiple of 2*pi, so every term exp(i*k*phi) = 1.
    return { re: n, im: 0 }
  }
  const ratio = Math.sin((n * phi) / 2) / sinHalf
  const mid = ((n - 1) * phi) / 2
  return { re: ratio * Math.cos(mid), im: ratio * Math.sin(mid) }
}

/** Multiply two complex numbers. */
function cmul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }
}

/**
 * Analytical 3D Laue interference factor `L_N(Delta k) = prod_{mu=x,y,z} sum_{n=0}^{N-1} exp(i*n*dk_mu)`.
 * Independently cross-checks `finiteLatticeSum = L_N * S_basis`.
 */
export function laueLatticeFactor(deltaK: Vec3, cells = FINITE_CELLS): Complex & { magnitude: number } {
  const fx = geometricSeries1D(deltaK[0], cells)
  const fy = geometricSeries1D(deltaK[1], cells)
  const fz = geometricSeries1D(deltaK[2], cells)
  const prod = cmul(cmul(fx, fy), fz)
  const re = Math.abs(prod.re) < 1e-11 ? 0 : prod.re
  const im = Math.abs(prod.im) < 1e-11 ? 0 : prod.im
  return { re, im, magnitude: Math.hypot(re, im) }
}

/**
 * Timeline mapping: `fraction` in `[0, 1]` sweeps target Bragg path-difference order
 * `q_target = 0.5 + fraction` across `[0.5, 1.5]`. At `fraction = 0.5`, `q_target = 1.0`
 * (exact Bragg condition `2 d sin(theta) = lambda`).
 */
export function timelineOrder(fraction: number): number {
  const clamped = Math.min(1, Math.max(0, fraction))
  return 0.5 + clamped
}

/**
 * Full cubic powder diffraction stick spectrum up to `2*theta <= 180 deg` (`n^2 <= (2 / lambdaRatio)^2`),
 * enumerated directly over all integer triples `(h, k, l)` so multiplicities and degeneracies
 * (e.g. `{300}` and `{221}` both at `n^2 = 9`) arise from first principles.
 */
const powderCache = new Map<string, PowderSpectrum>()

export function powderPattern(lattice: LatticeKind, lambdaRatio: number): PowderSpectrum {
  const key = `${lattice}|${lambdaRatio.toFixed(6)}`
  const hit = powderCache.get(key)
  if (hit) return hit

  const maxN2 = Math.floor((2 / lambdaRatio) ** 2 + 1e-9)
  const limit = Math.floor(Math.sqrt(maxN2) + 1e-9)
  type Bucket = {
    multiplicity: number
    weight: number
    allowed: boolean
    structureMagnitude: number
    forms: Set<string>
  }
  const buckets = new Map<number, Bucket>()

  for (let h = -limit; h <= limit; h++) {
    for (let k = -limit; k <= limit; k++) {
      for (let l = -limit; l <= limit; l++) {
        const n2 = h * h + k * k + l * l
        if (n2 === 0 || n2 > maxN2) continue
        const sf = structureFactor(lattice, h, k, l, 1)
        const allowed = sf.intensity > 1e-9
        const sorted = [Math.abs(h), Math.abs(k), Math.abs(l)].sort((a, b) => b - a)
        const form = `${sorted[0]}${sorted[1]}${sorted[2]}`
        let bucket = buckets.get(n2)
        if (!bucket) {
          bucket = { multiplicity: 0, weight: 0, allowed: false, structureMagnitude: 0, forms: new Set() }
          buckets.set(n2, bucket)
        }
        bucket.multiplicity += 1
        bucket.weight += sf.intensity
        if (allowed) {
          bucket.allowed = true
          bucket.structureMagnitude = sf.magnitude
        }
        bucket.forms.add(form)
      }
    }
  }

  const lines: PowderLine[] = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n2, bucket]) => {
      const dRatio = 1 / Math.sqrt(n2)
      const sinTheta = Math.min(1, (lambdaRatio * Math.sqrt(n2)) / 2)
      const twoThetaDeg = (2 * Math.asin(sinTheta)) / DEG
      const label = [...bucket.forms].sort().reverse().join('+')
      return {
        n2,
        label,
        multiplicity: bucket.multiplicity,
        dRatio,
        twoThetaDeg,
        structureMagnitude: bucket.structureMagnitude,
        weight: bucket.weight,
        allowed: bucket.allowed,
      }
    })

  const allowedCount = lines.filter(line => line.allowed).length
  const absentCount = lines.length - allowedCount
  const maxWeight = Math.max(1, ...lines.map(line => line.weight))
  const spectrum: PowderSpectrum = { lattice, lambdaRatio, lines, allowedCount, absentCount, maxWeight }
  if (powderCache.size >= 32) powderCache.clear()
  powderCache.set(key, spectrum)
  return spectrum
}

let stateCache: { key: string; state: DiffractionState } | undefined

/**
 * Full cached frame state shared by the 3D scene, readouts and SVG plate.
 */
export function diffractionState(controls: DiffractionControls, fraction: number): DiffractionState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const lambdaRatio = Math.max(0.1, controls.lambdaRatio)
  const lat = latticeEntry(controls.lattice)
  const fam = familyEntry(controls.family)
  const key = `${lambdaRatio.toFixed(6)}|${lat.id}|${fam.id}|${clampedFraction.toFixed(6)}`
  if (stateCache?.key === key) return stateCache.state

  const [h, k, l] = fam.hkl
  const bragg = braggAngles(lambdaRatio, h, k, l)
  const braggStructure = structureFactor(lat.kind, h, k, l, 1)
  const allowed = selectionRuleAllowed(lat.kind, h, k, l)
  const hasHalfPlaneBasis = braggStructure.phasors.some(p => Math.abs(Math.abs((p.planeCoord % 1 + 1) % 1) - 0.5) < 1e-9)

  const targetOrder = timelineOrder(clampedFraction)
  const clampedToLimit = targetOrder > bragg.maxOrder + 1e-12
  const effectiveOrder = Math.min(targetOrder, bragg.maxOrder)
  const sinAlpha = Math.min(1, Math.max(0, effectiveOrder * bragg.sinTheta))
  const alpha = Math.asin(sinAlpha)
  const alphaDeg = alpha / DEG
  const twoAlphaDeg = 2 * alphaDeg

  // Exact specular scattering vector Delta k = (2*pi*effectiveOrder)*(h, k, l).
  const deltaK: Vec3 = [TAU * effectiveOrder * h, TAU * effectiveOrder * k, TAU * effectiveOrder * l]
  const liveStructure = structureFactor(lat.kind, h, k, l, effectiveOrder)
  const laueFactor = laueLatticeFactor(deltaK, FINITE_CELLS)
  const finiteSum = finiteLatticeSum(lat.kind, deltaK, FINITE_CELLS)
  const braggDeltaK: Vec3 = [TAU * h, TAU * k, TAU * l]
  const braggFiniteSum = finiteLatticeSum(lat.kind, braggDeltaK, FINITE_CELLS)
  const powder = powderPattern(lat.kind, lambdaRatio)

  const state: DiffractionState = {
    lambdaRatio,
    latticeId: lat.id,
    lattice: lat.kind,
    latticeName: lat.name,
    familyId: fam.id,
    hkl: fam.hkl,
    familyLabel: fam.label,
    dRatio: bragg.dRatio,
    bragg,
    allowed,
    braggStructure,
    hasHalfPlaneBasis,
    fraction: clampedFraction,
    targetOrder,
    effectiveOrder,
    clampedToLimit,
    alpha,
    alphaDeg,
    twoAlphaDeg,
    deltaK,
    liveStructure,
    laueFactor,
    finiteSum,
    braggFiniteSum,
    powder,
  }
  stateCache = { key, state }
  return state
}
