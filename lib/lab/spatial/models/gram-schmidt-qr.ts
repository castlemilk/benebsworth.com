/**
 * QR factorisation of a nearly collinear 3x3 cone in IEEE 754 single and double precision,
 * comparing classical Gram-Schmidt (CGS), modified Gram-Schmidt (MGS), reorthogonalised
 * classical Gram-Schmidt (CGS2) and Householder reflections.
 *
 * Conventions.
 * - Matrices are stored as triples of column vectors `Mat3 = [col0, col1, col2]` in R^3.
 *   Upper-triangular factors `R` follow the same column-major convention so `R[j][i]` is entry R_{i,j}.
 * - The test family is A(eps) = U7 * A0(eps), where:
 *     U7 = (1/7) * [[6, -3, 2], [3, 2, -6], [2, 6, 3]]  (exact proper orthogonal, det U7 = +1),
 *     A0(eps) = [[1, 1, 1], [eps, -eps/2, -eps/2], [0, (sqrt(3)/2)*eps, -(sqrt(3)/2)*eps]].
 *   Each column of A(eps) has exact length sqrt(1 + eps^2). The three columns form an equilateral
 *   cone around u1 = (6, 3, 2)/7 with pairwise angle arccos((1 - eps^2/2)/(1 + eps^2)).
 * - Exact singular values of A(eps) are sigma_1 = sqrt(3) and sigma_2 = sigma_3 = sqrt(3/2)*eps,
 *   so the exact 2-norm condition number is kappa_2(A) = sigma_1 / sigma_3 = sqrt(2) / eps.
 * - Sign convention: every QR factorisation normalises column signs of Q and matching row signs of R
 *   so that R_{j,j} >= 0. For Householder QR this is an exact sign-bit flip that leaves
 *   ||Q^T Q - I||_F and ||A - QR||_F unchanged while aligning Q with the Gram-Schmidt triads.
 * - Single-precision arithmetic uses IEEE 754 binary32 rounding (`Math.fround`, unit roundoff
 *   u_32 = 2^-24 ~= 5.9604645e-8) on every input cast, multiplication, addition, subtraction,
 *   square root and division. Double precision uses IEEE 754 binary64 (u_64 = 2^-53 ~= 1.110223e-16).
 * - Orthogonality loss is evaluated in float64 against the identity: ||Q^T Q - I||_F.
 *   Relative backward residual is ||A - QR||_F / ||A||_F.
 * - Lengths are dimensionless; angles are radians unless named `*Deg`.
 */
import type { Vec3 } from '../types'

/** Three column vectors [col0, col1, col2] of a 3x3 matrix. */
export type Mat3 = [Vec3, Vec3, Vec3]
/** Highlighted Gram-Schmidt method: 0 = CGS (float32), 1 = MGS (float32), 2 = CGS (float64). */
export type MethodId = 0 | 1 | 2

export type QRResult = {
  Q: Mat3
  R: Mat3
  /** Frobenius orthogonality loss ||Q^T Q - I||_F measured in float64. */
  orthoLoss: number
  /** Relative reconstruction residual ||A - QR||_F / ||A||_F measured in float64. */
  residual: number
  /** Pairwise angles in degrees: [∠(q1, q2), ∠(q1, q3), ∠(q2, q3)]. */
  anglesDeg: [number, number, number]
  /** Largest absolute deviation from 90° among the three pairs, in degrees. */
  maxDeviationDeg: number
}

export type HouseholderResult = QRResult & {
  /** Unit normals n1, n2 of the two Householder mirror planes H_k = I - 2 n_k n_k^T (in model space). */
  normals: [Vec3, Vec3]
  /** Columns of H_1 A after the first reflection. */
  afterH1: Mat3
  /** Columns of H_2 H_1 A after the second reflection (before diagonal sign flip). */
  afterH2: Mat3
  /** Diagonal signs S_jj in {-1, +1} applied so R_jj >= 0. */
  signs: [number, number, number]
}

export type SweepPoint = {
  logEps: number
  eps: number
  kappa: number
  cgs32: number
  mgs32: number
  cgs2_32: number
  house32: number
  cgs64: number
  mgs64: number
}

export type QRState = {
  logEps: number
  eps: number
  kappa: number
  singularValues: [number, number, number]
  /** Pairwise angle between any two input columns a_i, a_j, in degrees. */
  columnSpreadDeg: number
  /** Exact parallelepiped volume det(A) = (3 sqrt(3) / 2) eps^2. */
  volume: number
  A: Mat3
  exact: QRResult
  cgs32: QRResult
  mgs32: QRResult
  cgs2_32: QRResult
  house32: HouseholderResult
  cgs64: QRResult
  mgs64: QRResult
  house64: HouseholderResult
}

export const DEG = Math.PI / 180
export const UNIT_ROUNDOFF_32 = 2 ** -24
export const UNIT_ROUNDOFF_64 = 2 ** -53

/** Rows of the exact Pythagorean orthogonal matrix U7 = (1/7) * [[6,-3,2],[3,2,-6],[2,6,3]]. */
export const U7: readonly [Vec3, Vec3, Vec3] = [
  [6 / 7, -3 / 7, 2 / 7],
  [3 / 7, 2 / 7, -6 / 7],
  [2 / 7, 6 / 7, 3 / 7],
]

const SQRT3 = Math.sqrt(3)
const HALF_SQRT3 = SQRT3 / 2
const f = Math.fround

export const dot64 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const norm64 = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const cross64 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** Multiply a 3x3 row-major matrix M by a column vector v in float64. */
export const mulU7 = (v: Vec3): Vec3 => [
  U7[0][0] * v[0] + U7[0][1] * v[1] + U7[0][2] * v[2],
  U7[1][0] * v[0] + U7[1][1] * v[1] + U7[1][2] * v[2],
  U7[2][0] * v[0] + U7[2][1] * v[1] + U7[2][2] * v[2],
]

/** Multiply U7^T by a vector v (maps model coordinates back to the cone frame A0). */
export const mulU7T = (v: Vec3): Vec3 => [
  U7[0][0] * v[0] + U7[1][0] * v[1] + U7[2][0] * v[2],
  U7[0][1] * v[0] + U7[1][1] * v[1] + U7[2][1] * v[2],
  U7[0][2] * v[0] + U7[1][2] * v[1] + U7[2][2] * v[2],
]

const dot32 = (a: Vec3, b: Vec3) => f(f(f(f(a[0]) * f(b[0])) + f(f(a[1]) * f(b[1]))) + f(f(a[2]) * f(b[2])))
const norm32 = (a: Vec3) => f(Math.sqrt(dot32(a, a)))

/** Apply an exact Householder reflection H = I - 2 n n^T across the plane with unit normal n. */
export function applyReflector(n: Vec3, x: Vec3): Vec3 {
  const s = 2 * dot64(n, x)
  return [x[0] - s * n[0], x[1] - s * n[1], x[2] - s * n[2]]
}

/** Spherical linear interpolation between two unit vectors, falling back cleanly for small angles. */
export function slerpUnit(a: Vec3, b: Vec3, t: number): Vec3 {
  const c = Math.max(-1, Math.min(1, dot64(a, b)))
  const omega = Math.acos(c)
  if (omega < 1e-6) {
    const v: Vec3 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]
    const len = norm64(v)
    return len > 1e-12 ? [v[0] / len, v[1] / len, v[2] / len] : a
  }
  const s = Math.sin(omega)
  const w0 = Math.sin((1 - t) * omega) / s
  const w1 = Math.sin(t * omega) / s
  return [w0 * a[0] + w1 * b[0], w0 * a[1] + w1 * b[1], w0 * a[2] + w1 * b[2]]
}

/** Exact columns of A(eps) = U7 * A0(eps). */
export function coneColumns(eps: number): Mat3 {
  return [
    mulU7([1, eps, 0]),
    mulU7([1, -0.5 * eps, HALF_SQRT3 * eps]),
    mulU7([1, -0.5 * eps, -HALF_SQRT3 * eps]),
  ]
}

/** Exact singular values of A(eps): [sqrt(3), sqrt(3/2)*eps, sqrt(3/2)*eps]. */
export function singularValues(eps: number): [number, number, number] {
  const minor = Math.sqrt(1.5) * eps
  return [SQRT3, minor, minor]
}

/** Exact 2-norm condition number kappa_2(A(eps)) = sqrt(2) / eps. */
export const conditionNumber = (eps: number) => Math.SQRT2 / eps

/** Exact pairwise angle in radians between any two columns of A(eps). */
export function columnSpread(eps: number) {
  const e2 = eps * eps
  return Math.acos(Math.max(-1, Math.min(1, (1 - 0.5 * e2) / (1 + e2))))
}

/** Frobenius orthogonality loss ||Q^T Q - I||_F evaluated in float64. */
export function orthogonalityLoss(Q: Mat3) {
  let sum = 0
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const d = dot64(Q[i], Q[j]) - (i === j ? 1 : 0)
      sum += d * d
    }
  }
  return Math.sqrt(sum)
}

/** Relative backward reconstruction residual ||A - Q R||_F / ||A||_F evaluated in float64. */
export function reconstructionResidual(A: Mat3, Q: Mat3, R: Mat3) {
  let err2 = 0
  let norm2 = 0
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const qr = Q[0][i] * R[j][0] + Q[1][i] * R[j][1] + Q[2][i] * R[j][2]
      const diff = A[j][i] - qr
      err2 += diff * diff
      norm2 += A[j][i] * A[j][i]
    }
  }
  return Math.sqrt(err2 / norm2)
}

/** Pairwise angles in degrees: [∠(q1, q2), ∠(q1, q3), ∠(q2, q3)]. */
export function triadAnglesDeg(Q: Mat3): [number, number, number] {
  const angle = (u: Vec3, v: Vec3) => {
    const den = norm64(u) * norm64(v)
    if (den < 1e-30) return 0
    return Math.acos(Math.max(-1, Math.min(1, dot64(u, v) / den))) / DEG
  }
  return [angle(Q[0], Q[1]), angle(Q[0], Q[2]), angle(Q[1], Q[2])]
}

function summarize(A: Mat3, Q: Mat3, R: Mat3): QRResult {
  const anglesDeg = triadAnglesDeg(Q)
  const maxDeviationDeg = Math.max(
    Math.abs(anglesDeg[0] - 90),
    Math.abs(anglesDeg[1] - 90),
    Math.abs(anglesDeg[2] - 90),
  )
  return { Q, R, orthoLoss: orthogonalityLoss(Q), residual: reconstructionResidual(A, Q, R), anglesDeg, maxDeviationDeg }
}

/**
 * Exact closed-form QR factorisation of A(eps) = U7 * A0(eps) with R_jj > 0.
 * Derived analytically from A0 = Q0 R with:
 *   r11 = sqrt(1 + eps^2), r22 = (sqrt(3)/2) eps sqrt((4 + eps^2)/(1 + eps^2)), r33 = 3 eps / sqrt(4 + eps^2).
 */
export function exactQR(eps: number): QRResult {
  const e2 = eps * eps
  const r11 = Math.sqrt(1 + e2)
  const d4 = Math.sqrt(4 + e2)
  const d2 = r11 * d4
  const q1 = mulU7([1 / r11, eps / r11, 0])
  const q2 = mulU7([(SQRT3 * eps) / d2, -SQRT3 / d2, (1 + e2) / d2])
  const q3 = mulU7([eps / d4, -1 / d4, -SQRT3 / d4])
  const Q: Mat3 = [q1, q2, q3]
  const r12 = (1 - 0.5 * e2) / r11
  const r22 = (HALF_SQRT3 * eps * d4) / r11
  const r23 = (HALF_SQRT3 * eps * (2 - e2)) / d2
  const r33 = (3 * eps) / d4
  const R: Mat3 = [
    [r11, 0, 0],
    [r12, r22, 0],
    [r12, r23, r33],
  ]
  return summarize(coneColumns(eps), Q, R)
}

/** Classical Gram-Schmidt in IEEE 754 single precision (float32 via Math.fround). */
export function cgs32(A: Mat3): QRResult {
  const Q: Vec3[] = []
  const R: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let j = 0; j < 3; j++) {
    const a: Vec3 = [f(A[j][0]), f(A[j][1]), f(A[j][2])]
    for (let i = 0; i < j; i++) R[j][i] = dot32(Q[i], a)
    const v: Vec3 = [a[0], a[1], a[2]]
    for (let i = 0; i < j; i++) {
      for (let k = 0; k < 3; k++) v[k] = f(v[k] - f(R[j][i] * Q[i][k]))
    }
    const nv = norm32(v)
    R[j][j] = nv
    Q.push([f(v[0] / nv), f(v[1] / nv), f(v[2] / nv)])
  }
  return summarize(A, Q as Mat3, R as Mat3)
}

/** Modified Gram-Schmidt in IEEE 754 single precision (float32 via Math.fround). */
export function mgs32(A: Mat3): QRResult {
  const Q: Vec3[] = []
  const R: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let j = 0; j < 3; j++) {
    const v: Vec3 = [f(A[j][0]), f(A[j][1]), f(A[j][2])]
    for (let i = 0; i < j; i++) {
      const r = dot32(Q[i], v)
      R[j][i] = r
      for (let k = 0; k < 3; k++) v[k] = f(v[k] - f(r * Q[i][k]))
    }
    const nv = norm32(v)
    R[j][j] = nv
    Q.push([f(v[0] / nv), f(v[1] / nv), f(v[2] / nv)])
  }
  return summarize(A, Q as Mat3, R as Mat3)
}

/** Classical Gram-Schmidt with one reorthogonalisation pass (CGS2, "twice is enough") in float32. */
export function cgs2_32(A: Mat3): QRResult {
  const Q: Vec3[] = []
  const R: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let j = 0; j < 3; j++) {
    const v: Vec3 = [f(A[j][0]), f(A[j][1]), f(A[j][2])]
    for (let pass = 0; pass < 2; pass++) {
      const dr = [f(0), f(0), f(0)]
      for (let i = 0; i < j; i++) dr[i] = dot32(Q[i], v)
      for (let i = 0; i < j; i++) {
        R[j][i] = f(R[j][i] + dr[i])
        for (let k = 0; k < 3; k++) v[k] = f(v[k] - f(dr[i] * Q[i][k]))
      }
    }
    const nv = norm32(v)
    R[j][j] = nv
    Q.push([f(v[0] / nv), f(v[1] / nv), f(v[2] / nv)])
  }
  return summarize(A, Q as Mat3, R as Mat3)
}

/** Householder QR factorisation in IEEE 754 single precision, with Golub-Van Loan sign choice. */
export function householder32(A: Mat3): HouseholderResult {
  const R: Vec3[] = A.map(col => [f(col[0]), f(col[1]), f(col[2])])
  const vs: Vec3[] = []
  const betas: number[] = []
  const normals: Vec3[] = []
  let afterH1: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  let afterH2: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]

  for (let j = 0; j < 2; j++) {
    const x: Vec3 = [j === 0 ? R[0][0] : f(0), j <= 1 ? R[j][1] : f(0), R[j][2]]
    const nx = norm32(x)
    const v: Vec3 = [x[0], x[1], x[2]]
    v[j] = f(v[j] + (v[j] >= 0 ? nx : f(-nx)))
    const vv = dot32(v, v)
    const beta = vv === 0 ? f(0) : f(f(2) / vv)
    vs.push(v)
    betas.push(beta)
    const nv = norm64(v)
    normals.push(nv > 1e-30 ? [v[0] / nv, v[1] / nv, v[2] / nv] : [0, 0, 1])

    for (let c = j; c < 3; c++) {
      const s = dot32(v, R[c])
      const t = f(beta * s)
      for (let i = j; i < 3; i++) R[c][i] = f(R[c][i] - f(t * v[i]))
    }
    // Zero subdiagonal entries explicitly in R (matching standard Householder storage).
    for (let i = j + 1; i < 3; i++) R[j][i] = f(0)
    if (j === 0) afterH1 = [[...R[0]], [...R[1]], [...R[2]]] as Mat3
    else afterH2 = [[...R[0]], [...R[1]], [...R[2]]] as Mat3
  }

  // Accumulate Q = H1 * H2 by applying reflectors in reverse order to canonical basis vectors.
  const signs: [number, number, number] = [R[0][0] < 0 ? -1 : 1, R[1][1] < 0 ? -1 : 1, R[2][2] < 0 ? -1 : 1]
  const Q: Vec3[] = []
  for (let c = 0; c < 3; c++) {
    const q: Vec3 = [c === 0 ? f(1) : f(0), c === 1 ? f(1) : f(0), c === 2 ? f(1) : f(0)]
    for (let j = 1; j >= 0; j--) {
      const s = dot32(vs[j], q)
      const t = f(betas[j] * s)
      for (let i = j; i < 3; i++) q[i] = f(q[i] - f(t * vs[j][i]))
    }
    const sign = signs[c]
    Q.push([f(sign * q[0]), f(sign * q[1]), f(sign * q[2])])
  }
  const Rpos: Mat3 = [
    [f(signs[0] * R[0][0]), f(signs[1] * R[0][1]), f(signs[2] * R[0][2])],
    [f(signs[0] * R[1][0]), f(signs[1] * R[1][1]), f(signs[2] * R[1][2])],
    [f(signs[0] * R[2][0]), f(signs[1] * R[2][1]), f(signs[2] * R[2][2])],
  ]
  return {
    ...summarize(A, Q as Mat3, Rpos),
    normals: [normals[0], normals[1]],
    afterH1,
    afterH2,
    signs,
  }
}

/** Classical Gram-Schmidt in IEEE 754 double precision (float64). */
export function cgs64(A: Mat3): QRResult {
  const Q: Vec3[] = []
  const R: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let j = 0; j < 3; j++) {
    const a: Vec3 = [A[j][0], A[j][1], A[j][2]]
    for (let i = 0; i < j; i++) R[j][i] = dot64(Q[i], a)
    const v: Vec3 = [a[0], a[1], a[2]]
    for (let i = 0; i < j; i++) {
      for (let k = 0; k < 3; k++) v[k] -= R[j][i] * Q[i][k]
    }
    const nv = norm64(v)
    R[j][j] = nv
    Q.push([v[0] / nv, v[1] / nv, v[2] / nv])
  }
  return summarize(A, Q as Mat3, R as Mat3)
}

/** Modified Gram-Schmidt in IEEE 754 double precision (float64). */
export function mgs64(A: Mat3): QRResult {
  const Q: Vec3[] = []
  const R: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let j = 0; j < 3; j++) {
    const v: Vec3 = [A[j][0], A[j][1], A[j][2]]
    for (let i = 0; i < j; i++) {
      const r = dot64(Q[i], v)
      R[j][i] = r
      for (let k = 0; k < 3; k++) v[k] -= r * Q[i][k]
    }
    const nv = norm64(v)
    R[j][j] = nv
    Q.push([v[0] / nv, v[1] / nv, v[2] / nv])
  }
  return summarize(A, Q as Mat3, R as Mat3)
}

/** Householder QR factorisation in IEEE 754 double precision (float64). */
export function householder64(A: Mat3): HouseholderResult {
  const R: Vec3[] = A.map(col => [col[0], col[1], col[2]])
  const vs: Vec3[] = []
  const betas: number[] = []
  const normals: Vec3[] = []
  let afterH1: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  let afterH2: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]

  for (let j = 0; j < 2; j++) {
    const x: Vec3 = [j === 0 ? R[0][0] : 0, j <= 1 ? R[j][1] : 0, R[j][2]]
    const nx = norm64(x)
    const v: Vec3 = [x[0], x[1], x[2]]
    v[j] += v[j] >= 0 ? nx : -nx
    const vv = dot64(v, v)
    const beta = vv === 0 ? 0 : 2 / vv
    vs.push(v)
    betas.push(beta)
    const nv = norm64(v)
    normals.push(nv > 1e-30 ? [v[0] / nv, v[1] / nv, v[2] / nv] : [0, 0, 1])

    for (let c = j; c < 3; c++) {
      const s = dot64(v, R[c])
      const t = beta * s
      for (let i = j; i < 3; i++) R[c][i] -= t * v[i]
    }
    for (let i = j + 1; i < 3; i++) R[j][i] = 0
    if (j === 0) afterH1 = [[...R[0]], [...R[1]], [...R[2]]] as Mat3
    else afterH2 = [[...R[0]], [...R[1]], [...R[2]]] as Mat3
  }

  const signs: [number, number, number] = [R[0][0] < 0 ? -1 : 1, R[1][1] < 0 ? -1 : 1, R[2][2] < 0 ? -1 : 1]
  const Q: Vec3[] = []
  for (let c = 0; c < 3; c++) {
    const q: Vec3 = [c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0]
    for (let j = 1; j >= 0; j--) {
      const s = dot64(vs[j], q)
      const t = betas[j] * s
      for (let i = j; i < 3; i++) q[i] -= t * vs[j][i]
    }
    const sign = signs[c]
    Q.push([sign * q[0], sign * q[1], sign * q[2]])
  }
  const Rpos: Mat3 = [
    [signs[0] * R[0][0], signs[1] * R[0][1], signs[2] * R[0][2]],
    [signs[0] * R[1][0], signs[1] * R[1][1], signs[2] * R[1][2]],
    [signs[0] * R[2][0], signs[1] * R[2][1], signs[2] * R[2][2]],
  ]
  return {
    ...summarize(A, Q as Mat3, Rpos),
    normals: [normals[0], normals[1]],
    afterH1,
    afterH2,
    signs,
  }
}

/** Ordinary least-squares slope of log10(y) against log10(x) for positive pairs. */
export function logLogSlope(pairs: [number, number][]) {
  const logs = pairs.map(([x, y]) => [Math.log10(x), Math.log10(y)] as [number, number])
  const n = logs.length
  const meanX = logs.reduce((s, [x]) => s + x, 0) / n
  const meanY = logs.reduce((s, [, y]) => s + y, 0) / n
  let num = 0
  let den = 0
  for (const [x, y] of logs) {
    num += (x - meanX) * (y - meanY)
    den += (x - meanX) ** 2
  }
  return num / den
}

export const methodOf = (value: number): MethodId => (value >= 1.5 ? 2 : value >= 0.5 ? 1 : 0)

export function activeResult(state: QRState, method: MethodId): QRResult {
  if (method === 1) return state.mgs32
  if (method === 2) return state.cgs64
  return state.cgs32
}

export function methodLabel(method: MethodId) {
  if (method === 1) return 'MGS (f32)'
  if (method === 2) return 'CGS (f64)'
  return 'CGS (f32)'
}

const stateCache = new Map<string, QRState>()

/**
 * Full QR comparison state for column spread exponent `logEps` (eps = 10^logEps).
 * Cached on its input so the 3D scene, readouts and linked SVG plate share one calculation.
 */
export function qrState(logEps: number): QRState {
  const clamped = Math.max(-4.5, Math.min(-0.5, logEps))
  const key = clamped.toFixed(6)
  const hit = stateCache.get(key)
  if (hit) return hit
  const eps = 10 ** clamped
  const A = coneColumns(eps)
  const state: QRState = {
    logEps: clamped,
    eps,
    kappa: conditionNumber(eps),
    singularValues: singularValues(eps),
    columnSpreadDeg: columnSpread(eps) / DEG,
    volume: 1.5 * SQRT3 * eps * eps,
    A,
    exact: exactQR(eps),
    cgs32: cgs32(A),
    mgs32: mgs32(A),
    cgs2_32: cgs2_32(A),
    house32: householder32(A),
    cgs64: cgs64(A),
    mgs64: mgs64(A),
    house64: householder64(A),
  }
  if (stateCache.size > 64) stateCache.clear()
  stateCache.set(key, state)
  return state
}

let cachedSweep: readonly SweepPoint[] | undefined

/** 41-point sweep across log10(eps) from -0.5 down to -4.5 (increasing condition number kappa). */
export function scalingSweep(): readonly SweepPoint[] {
  if (cachedSweep) return cachedSweep
  const points: SweepPoint[] = []
  for (let i = 0; i <= 40; i++) {
    const logEps = Number((-0.5 - 0.1 * i).toFixed(1))
    const state = qrState(logEps)
    points.push({
      logEps,
      eps: state.eps,
      kappa: state.kappa,
      cgs32: state.cgs32.orthoLoss,
      mgs32: state.mgs32.orthoLoss,
      cgs2_32: state.cgs2_32.orthoLoss,
      house32: state.house32.orthoLoss,
      cgs64: state.cgs64.orthoLoss,
      mgs64: state.mgs64.orthoLoss,
    })
  }
  cachedSweep = points
  return points
}
