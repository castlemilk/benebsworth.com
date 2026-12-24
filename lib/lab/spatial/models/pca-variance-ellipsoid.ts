/**
 * PCA and the covariance ellipsoid: rotating 3D coordinates onto the eigenvectors of the empirical
 * covariance matrix Σ concentrates variance onto the leading principal axes and minimises the
 * orthogonal reconstruction mean squared error (MSE).
 *
 * Conventions.
 * - We start from N = 60 deterministic 3D vectors Z ∈ ℝ^{60×3} constructed via a seeded Box–Muller
 *   draw, centred to exact zero mean and Cholesky-whitened so (1/N) ZᵀZ = I₃ to machine precision.
 * - In intrinsic principal coordinates (q₁, q₂, q₃), we scale by (√(1 + ρ), √(1 − ρ), σ₃) where
 *   ρ ∈ [0, 0.96] is the in-plane correlation and σ₃ ∈ [0.05, 1.0] is the out-of-plane standard
 *   deviation. The unrotated in-plane pair u = (q₁ − q₂)/√2, v = (q₁ + q₂)/√2 has exact variances
 *   Var(u) = Var(v) = 1 and exact covariance Cov(u, v) = ρ.
 * - To place the cloud obliquely in 3D data space (x₁, x₂, x₃), we apply a fixed proper rotation R₀:
 *   tilt (q₁, q₃) by α₀ = 25° around q₂, then rotate (p₁, p₂) by 45°. The empirical covariance
 *   Σ = (1/N) XᵀX therefore has exact eigenvalues {1 + ρ, 1 − ρ, σ₃²} (sorted descending) and
 *   exact trace tr(Σ) = 2 + σ₃², while none of the raw axes align with any principal axis.
 * - Exact symmetric 3×3 Jacobi eigendecomposition recovers λ₁ ≥ λ₂ ≥ λ₃ and orthonormal right-handed
 *   eigenvectors (v₁, v₂, v₃) directly from Σ.
 * - A candidate 2D projection plane is tilted from the optimal PC1–PC2 plane by Δθ around v₂:
 *     u₁ = cos(Δθ) v₁ + sin(Δθ) v₃,   u₂ = v₂,   n = −sin(Δθ) v₁ + cos(Δθ) v₃.
 *   Orthogonal projection onto this plane satisfies the Pythagorean variance conservation law:
 *     projected variance + orthogonal MSE = tr(Σ) = λ₁ + λ₂ + λ₃.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
export const POINT_COUNT = 60
/** Fixed tilt of the intrinsic cloud plane into raw x₃ so unrotated axes are oblique. */
export const BASE_TILT_DEG = 25

export type Mat3 = [Vec3, Vec3, Vec3]

export type PcaInput = {
  /** In-plane correlation ρ ∈ [0, 0.96]. */
  rho: number
  /** Out-of-plane standard deviation σ₃ ∈ [0.05, 1.0]. */
  sigma3: number
  /** Candidate plane tilt Δθ in degrees away from the optimal PC1–PC2 plane, ∈ [−60, 60]. */
  tiltDeg: number
}

export type Eigen3 = {
  /** Eigenvalues sorted descending: λ₁ ≥ λ₂ ≥ λ₃. */
  values: [number, number, number]
  /** Corresponding right-handed orthonormal eigenvectors [v₁, v₂, v₃]. */
  vectors: [Vec3, Vec3, Vec3]
}

export type CloudPoint = {
  /** 3D point in raw data coordinates (x₁, x₂, x₃). */
  point: Vec3
  /** Orthogonal projection onto the candidate 2D plane. */
  projected: Vec3
  /** Interpolated position (1 − t) x + t x̂ along the orthogonal drop line. */
  animated: Vec3
  /** Signed orthogonal distance x · n from the candidate plane. */
  signedResidual: number
  /** Intrinsic correlated 2D slice coordinates (u, v) with Var(u) = Var(v) = 1, Cov(u, v) = ρ. */
  slice: [number, number]
}

export type SliceComparison = {
  /** Orthogonal MSE of the 1D PCA line v = u in the (u, v) slice: exact 1 − ρ. */
  pcaOrthogonalMse: number
  /** Vertical MSE of the 1D PCA line v = u in the (u, v) slice: exact 2(1 − ρ). */
  pcaVerticalMse: number
  /** OLS regression slope β̂ = Cov(u, v) / Var(u) = ρ. */
  olsSlope: number
  /** Vertical MSE of the OLS line v = ρu: exact 1 − ρ². */
  olsVerticalMse: number
  /** Orthogonal MSE of the OLS line v = ρu: exact (1 − ρ²) / (1 + ρ²). */
  olsOrthogonalMse: number
}

export type PcaState = {
  input: PcaInput
  fraction: number
  /** Empirical 3×3 covariance matrix Σ = (1/N) XᵀX. */
  sigma: Mat3
  /** Jacobi eigendecomposition of Σ. */
  eigen: Eigen3
  /** Total variance tr(Σ) = λ₁ + λ₂ + λ₃. */
  totalVariance: number
  /** Orthonormal basis [u₁, u₂] spanning the candidate 2D plane, plus its unit normal n. */
  planeU1: Vec3
  planeU2: Vec3
  planeNormal: Vec3
  /** Variance retained by projecting onto the candidate 2D plane. */
  projectedVariance: number
  /** Fraction of total variance captured by the candidate 2D plane, in [0, 1]. */
  capturedRatio: number
  /** Optimal 2D variance λ₁ + λ₂ and its fraction of total variance. */
  optimalVariance: number
  optimalRatio: number
  /** Empirical orthogonal reconstruction MSE onto the candidate plane. */
  orthogonalMse: number
  /** Minimum possible orthogonal MSE onto any 2D plane (= λ₃). */
  optimalMse: number
  /** MSE of dropping the unrotated x₃ coordinate directly (= Σ₃₃). */
  rawZDropMse: number
  /** Fraction of variance captured by PC1 alone (= λ₁ / tr(Σ)). */
  pc1Ratio: number
  /** Fraction of variance captured by each PC: [λ₁/tr, λ₂/tr, λ₃/tr]. */
  varianceRatios: [number, number, number]
  /** 2D cross-section comparison between PCA orthogonal and OLS vertical residuals. */
  slice: SliceComparison
  /** All N = 60 points with projections and residuals. */
  points: CloudPoint[]
}

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

/** Multiply symmetric/general 3×3 matrix by Vec3. */
export function matVec(m: Mat3, v: Vec3): Vec3 {
  return [dot(m[0], v), dot(m[1], v), dot(m[2], v)]
}

/** Deterministic PRNG (Mulberry32) used once at module load to build the whitened cloud. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Build N = 60 Gaussian-like 3D points, centred to exact zero mean and Cholesky-whitened so that
 * (1/N) ZᵀZ = I₃ to machine precision (~1e-15).
 */
function buildWhitenedCloud(): readonly Vec3[] {
  const rand = mulberry32(20261224)
  const gaussian = () => {
    const u1 = Math.max(1e-12, rand())
    const u2 = rand()
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  }

  const raw: Vec3[] = []
  while (raw.length < POINT_COUNT) {
    const p: Vec3 = [gaussian(), gaussian(), gaussian()]
    // Trim extreme 3σ outliers before whitening so the 60-point cloud fits comfortably in ±3 world units.
    if (norm(p) <= 2.45) raw.push(p)
  }

  // Subtract exact sample mean.
  const mean: Vec3 = [0, 0, 0]
  for (const p of raw) {
    mean[0] += p[0]
    mean[1] += p[1]
    mean[2] += p[2]
  }
  mean[0] /= POINT_COUNT
  mean[1] /= POINT_COUNT
  mean[2] /= POINT_COUNT
  const centred: Vec3[] = raw.map(p => sub(p, mean))

  // Empirical covariance C = (1/N) Z₀ᵀ Z₀.
  const c = empiricalCovariance(centred)

  // Lower-triangular Cholesky factor L with L Lᵀ = C.
  const l00 = Math.sqrt(c[0][0])
  const l10 = c[1][0] / l00
  const l11 = Math.sqrt(c[1][1] - l10 * l10)
  const l20 = c[2][0] / l00
  const l21 = (c[2][1] - l20 * l10) / l11
  const l22 = Math.sqrt(c[2][2] - l20 * l20 - l21 * l21)

  // Solve L y = z₀ for each point, giving exact (1/N) Yᵀ Y = I₃.
  return centred.map(([x, y, z]) => {
    const y0 = x / l00
    const y1 = (y - l10 * y0) / l11
    const y2 = (z - l20 * y0 - l21 * y1) / l22
    return [y0, y1, y2] as Vec3
  })
}

export const WHITENED_CLOUD: readonly Vec3[] = buildWhitenedCloud()

/** Empirical sample covariance Σ = (1/N) Σᵢ xᵢ xᵢᵀ (assumes centred points). */
export function empiricalCovariance(points: readonly Vec3[]): Mat3 {
  const s: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const n = points.length
  for (const [x, y, z] of points) {
    s[0][0] += x * x
    s[0][1] += x * y
    s[0][2] += x * z
    s[1][1] += y * y
    s[1][2] += y * z
    s[2][2] += z * z
  }
  s[0][0] /= n
  s[0][1] /= n
  s[0][2] /= n
  s[1][0] = s[0][1]
  s[1][1] /= n
  s[1][2] /= n
  s[2][0] = s[0][2]
  s[2][1] = s[1][2]
  s[2][2] /= n
  return s
}

/** Fixed proper rotation R₀ placing the intrinsic principal axes obliquely in data space (x₁, x₂, x₃). */
const COS_TILT = Math.cos(BASE_TILT_DEG * DEG)
const SIN_TILT = Math.sin(BASE_TILT_DEG * DEG)
const INV_SQRT2 = Math.SQRT1_2

export function intrinsicToData([q1, q2, q3]: Vec3): Vec3 {
  const p1 = q1 * COS_TILT - q3 * SIN_TILT
  const p2 = q2
  const p3 = q1 * SIN_TILT + q3 * COS_TILT
  return [(p1 - p2) * INV_SQRT2, (p1 + p2) * INV_SQRT2, p3]
}

const REF_V1: Vec3 = intrinsicToData([1, 0, 0])
const REF_V2: Vec3 = intrinsicToData([0, 1, 0])

/**
 * Exact symmetric 3×3 Jacobi eigendecomposition.
 * Iteratively zeroes the largest off-diagonal entry via Givens rotations until off-diagonals
 * fall below 1e-14, then sorts eigenvalues descending and enforces a deterministic right-handed
 * eigenvector frame.
 */
export function jacobiEigen3x3(matrix: Mat3): Eigen3 {
  const a: Mat3 = [
    [matrix[0][0], matrix[0][1], matrix[0][2]],
    [matrix[1][0], matrix[1][1], matrix[1][2]],
    [matrix[2][0], matrix[2][1], matrix[2][2]],
  ]
  const v: Mat3 = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]

  const pairs: readonly [number, number][] = [[0, 1], [0, 2], [1, 2]]
  for (let iter = 0; iter < 50; iter++) {
    let p = 0
    let q = 1
    let maxOff = Math.abs(a[0][1])
    for (const [i, j] of pairs) {
      const mag = Math.abs(a[i][j])
      if (mag > maxOff) {
        maxOff = mag
        p = i
        q = j
      }
    }
    if (maxOff < 1e-14) break

    const app = a[p][p]
    const aqq = a[q][q]
    const apq = a[p][q]
    const tau = (aqq - app) / (2 * apq)
    const t = tau >= 0 ? 1 / (tau + Math.hypot(1, tau)) : -1 / (-tau + Math.hypot(1, tau))
    const c = 1 / Math.hypot(1, t)
    const s = t * c

    a[p][p] = app - t * apq
    a[q][q] = aqq + t * apq
    a[p][q] = 0
    a[q][p] = 0

    const r = 3 - p - q
    const arp = a[r][p]
    const arq = a[r][q]
    a[r][p] = c * arp - s * arq
    a[p][r] = a[r][p]
    a[r][q] = s * arp + c * arq
    a[q][r] = a[r][q]

    for (let i = 0; i < 3; i++) {
      const vip = v[i][p]
      const viq = v[i][q]
      v[i][p] = c * vip - s * viq
      v[i][q] = s * vip + c * viq
    }
  }

  const order = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i])
  const col = (k: number): Vec3 => {
    const raw: Vec3 = [v[0][k], v[1][k], v[2][k]]
    const len = norm(raw)
    return len > 0 ? scale(raw, 1 / len) : [1, 0, 0]
  }

  let v1 = col(order[0])
  let v2 = col(order[1])
  if (dot(v1, REF_V1) < -1e-9 || (Math.abs(dot(v1, REF_V1)) <= 1e-9 && v1[0] + v1[1] + v1[2] < 0)) {
    v1 = scale(v1, -1)
  }
  if (dot(v2, REF_V2) < -1e-9 || (Math.abs(dot(v2, REF_V2)) <= 1e-9 && v2[1] - v2[0] < 0)) {
    v2 = scale(v2, -1)
  }
  const v3Raw = cross(v1, v2)
  const v3 = scale(v3Raw, 1 / norm(v3Raw))

  return {
    values: [a[order[0]][order[0]], a[order[1]][order[1]], a[order[2]][order[2]]],
    vectors: [v1, v2, v3],
  }
}

/** Exact closed-form eigenvalues {1 + ρ, 1 − ρ, σ₃²} sorted descending, for independent cross-checks. */
export function analyticEigenvalues(rho: number, sigma3: number): [number, number, number] {
  return [1 + rho, 1 - rho, sigma3 * sigma3].sort((a, b) => b - a) as [number, number, number]
}

/** Full state for one parameter setting and timeline fraction t ∈ [0, 1]. */
export function pcaState(input: PcaInput, fraction: number): PcaState {
  const { rho, sigma3, tiltDeg } = input
  const s1 = Math.sqrt(1 + rho)
  const s2 = Math.sqrt(1 - rho)
  const s3 = sigma3

  const rawPoints: Vec3[] = []
  const slices: [number, number][] = []
  for (const [z1, z2, z3] of WHITENED_CLOUD) {
    const q1 = s1 * z1
    const q2 = s2 * z2
    const q3 = s3 * z3
    rawPoints.push(intrinsicToData([q1, q2, q3]))
    slices.push([(q1 - q2) * INV_SQRT2, (q1 + q2) * INV_SQRT2])
  }

  const sigma = empiricalCovariance(rawPoints)
  const eigen = jacobiEigen3x3(sigma)
  const [l1, l2, l3] = eigen.values
  const [v1, v2, v3] = eigen.vectors
  const totalVariance = sigma[0][0] + sigma[1][1] + sigma[2][2]

  // Candidate 2D plane tilted by Δθ around v₂ (rotating v₁ towards v₃).
  const tiltRad = tiltDeg * DEG
  const ct = Math.cos(tiltRad)
  const st = Math.sin(tiltRad)
  const planeU1 = add(scale(v1, ct), scale(v3, st))
  const planeU2: Vec3 = v2
  const planeNormal = add(scale(v1, -st), scale(v3, ct))

  let projSumSq = 0
  let orthSumSq = 0
  let rawZSumSq = 0
  const points: CloudPoint[] = rawPoints.map((point, index) => {
    const signedResidual = dot(point, planeNormal)
    const residual = scale(planeNormal, signedResidual)
    const projected = sub(point, residual)
    const animated = add(scale(point, 1 - fraction), scale(projected, fraction))
    projSumSq += dot(projected, projected)
    orthSumSq += signedResidual * signedResidual
    rawZSumSq += point[2] * point[2]
    return { point, projected, animated, signedResidual, slice: slices[index] }
  })

  const projectedVariance = projSumSq / POINT_COUNT
  const orthogonalMse = orthSumSq / POINT_COUNT
  const rawZDropMse = rawZSumSq / POINT_COUNT
  const optimalVariance = l1 + l2
  const optimalMse = l3

  // 2D slice empirical comparison: PCA line v = u vs OLS regression line v = β̂ u.
  let sumUU = 0
  let sumUV = 0
  let pcaOrthSq = 0
  let pcaVertSq = 0
  for (const [u, v] of slices) {
    sumUU += u * u
    sumUV += u * v
    const diff = v - u
    pcaVertSq += diff * diff
    pcaOrthSq += 0.5 * diff * diff
  }
  const olsSlope = sumUV / sumUU
  let olsVertSq = 0
  let olsOrthSq = 0
  const olsDenom = 1 + olsSlope * olsSlope
  for (const [u, v] of slices) {
    const r = v - olsSlope * u
    olsVertSq += r * r
    olsOrthSq += (r * r) / olsDenom
  }

  return {
    input,
    fraction,
    sigma,
    eigen,
    totalVariance,
    planeU1,
    planeU2,
    planeNormal,
    projectedVariance,
    capturedRatio: projectedVariance / totalVariance,
    optimalVariance,
    optimalRatio: optimalVariance / totalVariance,
    orthogonalMse,
    optimalMse,
    rawZDropMse,
    pc1Ratio: l1 / totalVariance,
    varianceRatios: [l1 / totalVariance, l2 / totalVariance, l3 / totalVariance],
    slice: {
      pcaOrthogonalMse: pcaOrthSq / POINT_COUNT,
      pcaVerticalMse: pcaVertSq / POINT_COUNT,
      olsSlope,
      olsVerticalMse: olsVertSq / POINT_COUNT,
      olsOrthogonalMse: olsOrthSq / POINT_COUNT,
    },
    points,
  }
}
