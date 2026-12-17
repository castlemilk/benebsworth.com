/**
 * Exact Vogel (1979) phyllotaxis on a 3D parabolic sunflower capitulum, with nearest-neighbour
 * packing uniformity, parastichy spiral detection and continued-fraction Diophantine analysis.
 *
 * Conventions and units.
 * - Model coordinates are right-handed (x, y, z) in dimensionless capitulum units where the full
 *   head has equatorial radius R_MAX = 2.2 (area-scale constant c = R_MAX / sqrt(N_MAX)).
 * - The +z axis points upward along the capitulum symmetry axis; (x, y) is the horizontal plane
 *   with polar angle theta increasing anticlockwise when viewed from +z.
 * - Floret k in {1, 2, ..., N} (k = 1 youngest primordium near the apex, k = N oldest at the rim)
 *   is placed at:
 *     r_k = c * sqrt(k),   theta_k = k * alpha,   z_k = h_0 * (1 - (r_k / R_MAX)^2).
 * - Angles are in degrees when a name ends in `Deg` and radians otherwise.
 * - Parastichy handedness follows outward growth (k -> k + q):
 *     wrapDeg(q * alphaDeg) < 0  => clockwise spiral (viewed from +z)
 *     wrapDeg(q * alphaDeg) > 0  => anticlockwise spiral (viewed from +z)
 *     |wrapDeg(q * alphaDeg)| < 0.25 deg => radial spoke (near-zero twist).
 * - Packing uniformity U = d_min / d_hex compares the minimum 3D Euclidean nearest-neighbour
 *   separation against the ideal hexagonal lattice spacing d_hex = sqrt(2 A / (sqrt(3) n)) on the
 *   active paraboloid cap of exact surface area A(r_vis, h_0).
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI
export const PHI = (1 + Math.sqrt(5)) / 2
/** Golden divergence fraction 1 - 1/phi = 1/phi^2 = 2 - phi ~= 0.38196601125. */
export const GOLDEN_FRACTION = 1 / (PHI * PHI)
/** Golden angle 360 / phi^2 ~= 137.50776405 deg. */
export const GOLDEN_ANGLE_DEG = 360 * GOLDEN_FRACTION
export const GOLDEN_ANGLE_RAD = TAU * GOLDEN_FRACTION

/** Maximum and minimum floret counts along the developmental growth timeline. */
export const MAX_FLORETS = 120
export const MIN_FLORETS = 20
/** Full capitulum equatorial radius in model units. */
export const CAPITULUM_RADIUS = 2.2
/** Vogel radial scale c = R_MAX / sqrt(N_MAX) so r(N_MAX) = R_MAX. */
export const VOGEL_SCALE = CAPITULUM_RADIUS / Math.sqrt(MAX_FLORETS)
/** Thue's optimal 2D hard-disc hexagonal packing fraction pi / (2 sqrt(3)) ~= 0.9069. */
export const HEX_PACKING_LIMIT = Math.PI / (2 * Math.sqrt(3))
/** Ideal flat-disc hexagonal spacing in units of c: sqrt(2 pi / sqrt(3)) ~= 1.90463. */
export const FLAT_HEX_IN_C = Math.sqrt((2 * Math.PI) / Math.sqrt(3))
/** Asymptotic golden-angle Vogel minimum spacing in units of c: sqrt(2 pi / sqrt(5)) ~= 1.67628. */
export const GOLDEN_ASYMPTOTIC_IN_C = Math.sqrt((2 * Math.PI) / Math.sqrt(5))

/** Fibonacci convergent denominators of 1/phi^2 highlighted on the plate. */
export const FIBONACCI_CONVERGENTS = [
  { index: 5, p: 2, q: 5 },
  { index: 6, p: 3, q: 8 },
  { index: 7, p: 5, q: 13 },
  { index: 8, p: 8, q: 21 },
  { index: 9, p: 13, q: 34 },
] as const

const FIB_SET = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144])
const SPOKE_TWIST_TOL_DEG = 0.25

export type Floret = {
  /** 1-based Vogel index (1 = youngest apex primordium, N = oldest outer floret). */
  k: number
  /** Cylindrical radius r_k = c * sqrt(k). */
  r: number
  /** Cumulative azimuth k * alpha in radians. */
  theta: number
  /** 3D position [x, y, z] on the parabolic capitulum. */
  position: Vec3
  /** Age fraction k / MAX_FLORETS in (0, 1]. */
  age: number
  /** 0-based index of 1st 3D nearest neighbour among visible florets. */
  nn1Index: number
  /** 3D Euclidean distance to 1st nearest neighbour. */
  nn1Dist: number
  /** 0-based index of closest clockwise neighbour (-1 if none). */
  nnCWIndex: number
  /** 0-based index of closest anticlockwise neighbour (-1 if none). */
  nnCCWIndex: number
}

export type FibonacciErrorEntry = {
  index: number
  p: number
  q: number
  /** Rational approximation error |alpha/360 - p/q| at the active divergence angle. */
  error: number
  /** Exact golden-angle error |1/phi^2 - F_{j-2}/F_j| = 1 / (F_j * phi^j). */
  goldenError: number
  /** Signed angular step wrapDeg(q * alphaDeg) in (-180, 180]. */
  twistDeg: number
}

export type RationalApprox = {
  p: number
  q: number
  /** |alpha/360 - p/q|. */
  error: number
  /** Signed angular slip per step q: wrapDeg(q * alphaDeg). */
  twistDeg: number
}

export type ParastichyDetection = {
  /** Most frequent 1st-NN index offset in the outer half of visible florets. */
  primaryOffset: number
  /** Signed angular step wrapDeg(primaryOffset * alphaDeg). */
  primaryTwistDeg: number
  /** True when florets align into near-straight radial spokes (|primaryTwistDeg| < 0.25 deg). */
  isRadialSpoke: boolean
  /** Clockwise spiral family count (or radial spoke count when isRadialSpoke is true). */
  cwStride: number
  cwTwistDeg: number
  /** Anticlockwise spiral family count. */
  ccwStride: number
  ccwTwistDeg: number
  /** True when {cwStride, ccwStride} are consecutive Fibonacci numbers and not radial spokes. */
  isFibonacciPair: boolean
}

export type CapitulumState = {
  alphaDeg: number
  domeHeight: number
  fraction: number
  /** Continuous growth count along timeline [MIN_FLORETS, MAX_FLORETS]. */
  continuousCount: number
  /** Integer number of active florets on the capitulum. */
  visibleCount: number
  florets: Floret[]
  /** Minimum, mean, maximum and standard deviation of 3D nearest-neighbour distances. */
  minNN: number
  meanNN: number
  maxNN: number
  stdNN: number
  /** Same separations normalised by the Vogel scale c. */
  minNNInC: number
  meanNNInC: number
  /** Exact 1-based indices [k1, k2] achieving minNN. */
  minPair: [number, number]
  /** minNN / meanNN. */
  minOverMean: number
  /** Exact surface area of the parabolic cap out to r_vis = c * sqrt(visibleCount). */
  domeArea: number
  /** Projected flat-disc area pi * r_vis^2. */
  flatArea: number
  /** domeArea / flatArea >= 1. */
  domeAreaRatio: number
  /** Ideal hexagonal spacing sqrt(2 * domeArea / (sqrt(3) * visibleCount)). */
  dHex: number
  dHexInC: number
  /** Packing uniformity U = minNN / dHex in (0, 1]. */
  uniformity: number
  /** Hard-disc packing fraction eta = (pi / (2 sqrt(3))) * U^2. */
  packingEfficiency: number
  /** Offset alphaDeg - GOLDEN_ANGLE_DEG in degrees. */
  deltaGoldenDeg: number
  parastichy: ParastichyDetection
  fibonacciErrors: FibonacciErrorEntry[]
  bestRational: RationalApprox
}

export type LandscapePoint = { alphaDeg: number; uniformity: number; flatUniformity: number }

export type LabControls = { alpha: number; dome: number }

/** Wrap an angle in degrees into (-180, 180]. */
export function wrapDeg(angleDeg: number): number {
  let wrapped = ((angleDeg % 360) + 360) % 360
  if (wrapped > 180) wrapped -= 360
  return wrapped
}

/** Exact Fibonacci number F_n (F_0 = 0, F_1 = 1, F_2 = 1, ...). */
export function fibonacci(n: number): number {
  let a = 0, b = 1
  for (let i = 0; i < n; i++) {
    const next = a + b
    a = b
    b = next
  }
  return a
}

/** Exact Euclidean continued-fraction expansion [a_0; a_1, a_2, ...] of x >= 0. */
export function continuedFraction(x: number, maxTerms = 12, tol = 1e-10): number[] {
  const terms: number[] = []
  let rem = x
  for (let i = 0; i < maxTerms; i++) {
    const a = Math.floor(rem + 1e-12)
    terms.push(a)
    const frac = rem - a
    if (frac < tol) break
    rem = 1 / frac
  }
  return terms
}

/** Rational convergents p_j / q_j computed from continued-fraction partial quotients. */
export function convergentsFromCF(terms: number[]): { p: number; q: number }[] {
  const out: { p: number; q: number }[] = []
  let pPrev2 = 0, pPrev1 = 1
  let qPrev2 = 1, qPrev1 = 0
  for (const a of terms) {
    const p = a * pPrev1 + pPrev2
    const q = a * qPrev1 + qPrev2
    out.push({ p, q })
    pPrev2 = pPrev1
    pPrev1 = p
    qPrev2 = qPrev1
    qPrev1 = q
  }
  return out
}

/** Exact Binet identity: F_j / phi^2 - F_{j-2} = (-1)^j * phi^{-j}. */
export function goldenConvergentTwistDeg(fibIndex: number): number {
  const sign = fibIndex % 2 === 0 ? 1 : -1
  return sign * 360 * Math.pow(PHI, -fibIndex)
}

/** Analytical flat-disc optimal index k_q* = q / (4 pi |q d - p|) where parastichy q is shortest. */
export function analyticalParastichyMinimumIndex(q: number, alphaDeg = GOLDEN_ANGLE_DEG): number {
  const d = alphaDeg / 360
  const p = Math.round(q * d)
  const slip = Math.abs(q * d - p)
  if (slip < 1e-12) return Infinity
  return q / (4 * Math.PI * slip)
}

/**
 * Exact surface area of the parabolic cap z(r) = h_0 * (1 - (r / R_MAX)^2) for 0 <= r <= rVis.
 * Uses expm1/log1p to eliminate catastrophic cancellation for arbitrarily small dome height h_0.
 */
export function paraboloidCapArea(rVis: number, domeHeight: number): number {
  const flat = Math.PI * rVis * rVis
  if (rVis <= 0 || domeHeight <= 0) return flat
  const slope = (2 * domeHeight * rVis) / (CAPITULUM_RADIUS * CAPITULUM_RADIUS)
  const s2 = slope * slope
  if (s2 < 1e-14) return flat * (1 + s2 / 4)
  const factor = Math.expm1(1.5 * Math.log1p(s2)) / (1.5 * s2)
  return flat * factor
}

/** Exact 3D Vogel position [x, y, z] for continuous index u > 0 on the parabolic capitulum. */
export function vogelPosition(u: number, alphaDeg: number, domeHeight: number): Vec3 {
  const r = VOGEL_SCALE * Math.sqrt(u)
  const theta = u * alphaDeg * DEG
  const rho2 = Math.min(1, u / MAX_FLORETS)
  const z = domeHeight * (1 - rho2)
  return [r * Math.cos(theta), r * Math.sin(theta), z]
}

/**
 * Smooth curve along one parastichy spiral of stride `stride` starting at floret `startK`,
 * draped over the paraboloid z(r) = h_0 * (1 - r^2 / R_MAX^2) with slight lift `lift` above the mesh.
 */
export function parastichyCurvePoints(
  startK: number,
  stride: number,
  maxU: number,
  alphaDeg: number,
  domeHeight: number,
  subdivisionsPerStep = 4,
  lift = 0.008,
): Vec3[] {
  if (stride < 1 || startK + stride > maxU) return []
  const stepTwistRad = wrapDeg(stride * alphaDeg) * DEG
  const baseTheta = startK * alphaDeg * DEG
  const steps = Math.floor((maxU - startK) / stride)
  const totalSamples = Math.max(2, steps * subdivisionsPerStep + 1)
  const endU = startK + steps * stride
  const points: Vec3[] = []
  for (let i = 0; i < totalSamples; i++) {
    const u = startK + ((endU - startK) * i) / (totalSamples - 1)
    const r = VOGEL_SCALE * Math.sqrt(u)
    const theta = baseTheta + ((u - startK) / stride) * stepTwistRad
    const z = domeHeight * (1 - Math.min(1, u / MAX_FLORETS)) + lift
    points.push([r * Math.cos(theta), r * Math.sin(theta), z])
  }
  return points
}

/** Rational approximation errors |alpha/360 - p/q| at Fibonacci denominators 5, 8, 13, 21, 34. */
export function fibonacciErrors(alphaDeg: number): FibonacciErrorEntry[] {
  const d = alphaDeg / 360
  return FIBONACCI_CONVERGENTS.map(({ index, p: fibP, q }) => {
    const p = Math.round(q * d)
    const goldenError = 1 / (q * Math.pow(PHI, index))
    return {
      index,
      p: p === fibP ? fibP : p,
      q,
      error: Math.abs(d - p / q),
      goldenError,
      twistDeg: wrapDeg(q * alphaDeg),
    }
  })
}

/**
 * Best rational approximation p/q with 1 <= q <= maxDenominator minimising the per-step angular slip
 * |q * (alpha/360) - p| (which directly predicts the resonant spoke denominator on a finite head).
 */
export function bestSmallRational(alphaDeg: number, maxDenominator = 34): RationalApprox {
  const d = alphaDeg / 360
  let bestP = 0
  let bestQ = 1
  let bestSlip = Infinity
  for (let q = 1; q <= maxDenominator; q++) {
    const p = Math.round(q * d)
    const slip = Math.abs(q * d - p)
    if (slip + 1e-12 < bestSlip) {
      bestSlip = slip
      bestP = p
      bestQ = q
    }
  }
  return {
    p: bestP,
    q: bestQ,
    error: Math.abs(d - bestP / bestQ),
    twistDeg: wrapDeg(bestQ * alphaDeg),
  }
}

/** Timeline fraction in [0, 1] -> continuous floret count in [MIN_FLORETS, MAX_FLORETS]. */
export function floretCountAt(fraction: number): number {
  const clamped = Math.min(1, Math.max(0, fraction))
  return MIN_FLORETS + (MAX_FLORETS - MIN_FLORETS) * clamped
}

function isConsecutiveFibonacciPair(a: number, b: number): boolean {
  if (a <= 0 || b <= 0 || a === b) return false
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  return FIB_SET.has(lo) && FIB_SET.has(hi) && FIB_SET.has(lo + hi)
}

function topKey(counts: Map<number, number>): number {
  let bestKey = 0
  let bestCount = -1
  for (const [key, count] of counts) {
    if (count > bestCount || (count === bestCount && key < bestKey)) {
      bestKey = key
      bestCount = count
    }
  }
  return bestKey
}

/**
 * Fast exact packing uniformity U = minNN / d_hex for N florets (used for the dense plate scan).
 */
export function packingUniformity(alphaDeg: number, domeHeight: number, count = MAX_FLORETS): number {
  const alpha = alphaDeg * DEG
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  const zs = new Float64Array(count)
  for (let i = 0; i < count; i++) {
    const k = i + 1
    const r = VOGEL_SCALE * Math.sqrt(k)
    const theta = k * alpha
    xs[i] = r * Math.cos(theta)
    ys[i] = r * Math.sin(theta)
    zs[i] = domeHeight * (1 - k / MAX_FLORETS)
  }
  let minD2 = Infinity
  for (let i = 0; i < count; i++) {
    const xi = xs[i], yi = ys[i], zi = zs[i]
    for (let j = i + 1; j < count; j++) {
      const dx = xi - xs[j]
      const dy = yi - ys[j]
      const dz = zi - zs[j]
      const d2 = dx * dx + dy * dy + dz * dz
      if (d2 < minD2) minD2 = d2
    }
  }
  const rVis = VOGEL_SCALE * Math.sqrt(count)
  const area = paraboloidCapArea(rVis, domeHeight)
  const dHex = Math.sqrt((2 * area) / (Math.sqrt(3) * count))
  return Math.sqrt(minD2) / dHex
}

/** Full exact capitulum computation for a given (alphaDeg, domeHeight, fraction). */
function computeCapitulum(alphaDeg: number, domeHeight: number, fraction: number): CapitulumState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const continuousCount = floretCountAt(clampedFraction)
  const visibleCount = Math.max(MIN_FLORETS, Math.min(MAX_FLORETS, Math.floor(continuousCount + 1e-9)))
  const alpha = alphaDeg * DEG

  const xs = new Float64Array(visibleCount)
  const ys = new Float64Array(visibleCount)
  const zs = new Float64Array(visibleCount)
  const rs = new Float64Array(visibleCount)
  const thetas = new Float64Array(visibleCount)

  for (let i = 0; i < visibleCount; i++) {
    const k = i + 1
    const r = VOGEL_SCALE * Math.sqrt(k)
    const theta = k * alpha
    rs[i] = r
    thetas[i] = theta
    xs[i] = r * Math.cos(theta)
    ys[i] = r * Math.sin(theta)
    zs[i] = domeHeight * (1 - k / MAX_FLORETS)
  }

  // Precompute signed angular twist for every possible index offset 1..visibleCount-1.
  const twistByOffset = new Float64Array(visibleCount)
  for (let off = 1; off < visibleCount; off++) twistByOffset[off] = wrapDeg(off * alphaDeg)

  const florets: Floret[] = new Array(visibleCount)
  const outerStart = Math.floor(visibleCount * 0.5)
  const nn1OffsetCounts = new Map<number, number>()
  const cwCounts = new Map<number, number>()
  const ccwCounts = new Map<number, number>()

  let minNN = Infinity
  let maxNN = 0
  let sumNN = 0
  let minPair: [number, number] = [1, 2]

  for (let i = 0; i < visibleCount; i++) {
    const xi = xs[i], yi = ys[i], zi = zs[i]
    let bestD2 = Infinity, bestJ = -1
    let bestCW2 = Infinity, bestCWJ = -1
    let bestCCW2 = Infinity, bestCCWJ = -1

    for (let j = 0; j < visibleCount; j++) {
      if (i === j) continue
      const dx = xi - xs[j]
      const dy = yi - ys[j]
      const dz = zi - zs[j]
      const d2 = dx * dx + dy * dy + dz * dz
      if (d2 < bestD2) { bestD2 = d2; bestJ = j }
      const off = Math.abs(j - i)
      const twist = twistByOffset[off]
      if (twist < -SPOKE_TWIST_TOL_DEG) {
        if (d2 < bestCW2) { bestCW2 = d2; bestCWJ = j }
      } else if (twist > SPOKE_TWIST_TOL_DEG) {
        if (d2 < bestCCW2) { bestCCW2 = d2; bestCCWJ = j }
      }
    }

    const d1 = Math.sqrt(bestD2)
    sumNN += d1
    if (d1 < minNN) {
      minNN = d1
      minPair = i < bestJ ? [i + 1, bestJ + 1] : [bestJ + 1, i + 1]
    }
    if (d1 > maxNN) maxNN = d1

    if (i >= outerStart) {
      const off1 = Math.abs(bestJ - i)
      nn1OffsetCounts.set(off1, (nn1OffsetCounts.get(off1) ?? 0) + 1)
      if (bestCWJ >= 0) {
        const offCW = Math.abs(bestCWJ - i)
        cwCounts.set(offCW, (cwCounts.get(offCW) ?? 0) + 1)
      }
      if (bestCCWJ >= 0) {
        const offCCW = Math.abs(bestCCWJ - i)
        ccwCounts.set(offCCW, (ccwCounts.get(offCCW) ?? 0) + 1)
      }
    }

    florets[i] = {
      k: i + 1,
      r: rs[i],
      theta: thetas[i],
      position: [xi, yi, zs[i]],
      age: (i + 1) / MAX_FLORETS,
      nn1Index: bestJ,
      nn1Dist: d1,
      nnCWIndex: bestCWJ,
      nnCCWIndex: bestCCWJ,
    }
  }

  const meanNN = sumNN / visibleCount
  let variance = 0
  for (let i = 0; i < visibleCount; i++) {
    const diff = florets[i].nn1Dist - meanNN
    variance += diff * diff
  }
  const stdNN = Math.sqrt(variance / visibleCount)

  const rVis = VOGEL_SCALE * Math.sqrt(visibleCount)
  const flatArea = Math.PI * rVis * rVis
  const domeArea = paraboloidCapArea(rVis, domeHeight)
  const domeAreaRatio = domeArea / flatArea
  const dHex = Math.sqrt((2 * domeArea) / (Math.sqrt(3) * visibleCount))
  const uniformity = minNN / dHex
  const packingEfficiency = HEX_PACKING_LIMIT * uniformity * uniformity

  const primaryOffset = topKey(nn1OffsetCounts)
  const primaryTwistDeg = wrapDeg(primaryOffset * alphaDeg)
  const isRadialSpoke = Math.abs(primaryTwistDeg) < SPOKE_TWIST_TOL_DEG

  const detectedCW = topKey(cwCounts)
  const detectedCCW = topKey(ccwCounts)
  const cwStride = isRadialSpoke ? primaryOffset : (detectedCW || primaryOffset)
  const ccwStride = detectedCCW || (primaryOffset === 8 ? 5 : 13)
  const cwTwistDeg = wrapDeg(cwStride * alphaDeg)
  const ccwTwistDeg = wrapDeg(ccwStride * alphaDeg)
  const isFibonacciPair = !isRadialSpoke && isConsecutiveFibonacciPair(cwStride, ccwStride)

  return {
    alphaDeg,
    domeHeight,
    fraction: clampedFraction,
    continuousCount,
    visibleCount,
    florets,
    minNN,
    meanNN,
    maxNN,
    stdNN,
    minNNInC: minNN / VOGEL_SCALE,
    meanNNInC: meanNN / VOGEL_SCALE,
    minPair,
    minOverMean: minNN / meanNN,
    domeArea,
    flatArea,
    domeAreaRatio,
    dHex,
    dHexInC: dHex / VOGEL_SCALE,
    uniformity,
    packingEfficiency,
    deltaGoldenDeg: alphaDeg - GOLDEN_ANGLE_DEG,
    parastichy: {
      primaryOffset,
      primaryTwistDeg,
      isRadialSpoke,
      cwStride,
      cwTwistDeg,
      ccwStride,
      ccwTwistDeg,
      isFibonacciPair,
    },
    fibonacciErrors: fibonacciErrors(alphaDeg),
    bestRational: bestSmallRational(alphaDeg, 34),
  }
}

let cachedFrame: { key: string; state: CapitulumState } | undefined

/**
 * Cached capitulum state shared by the 3D scene, readouts and linked SVG plate.
 */
export function capitulumState({ alpha, dome }: LabControls, fraction: number): CapitulumState {
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${alpha.toFixed(5)}|${dome.toFixed(5)}|${clampedFraction.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state
  const state = computeCapitulum(alpha, dome, clampedFraction)
  cachedFrame = { key, state }
  return state
}

const landscapeCache = new Map<string, LandscapePoint[]>()
let cachedFlatUniformities: number[] | undefined
const LANDSCAPE_ALPHAS: number[] = (() => {
  const grid = new Set<number>()
  for (let i = 0; i <= 160; i++) grid.add(Number((135 + (5 * i) / 160).toFixed(5)))
  // Exact landmarks: 3/8, 8/21, golden angle, 13/34, 5/13, 7/18.
  for (const landmark of [135, (360 * 8) / 21, GOLDEN_ANGLE_DEG, (360 * 13) / 34, (360 * 5) / 13, 140]) {
    grid.add(landmark)
  }
  return [...grid].sort((a, b) => a - b)
})()

/**
 * Packing uniformity U(alpha) across [135, 140] deg for N = 120 florets at the active dome height,
 * including exact rational spoke angles and the golden angle so peaks and notches are unaliased.
 */
export function uniformityLandscape(domeHeight: number): LandscapePoint[] {
  const key = domeHeight.toFixed(4)
  const hit = landscapeCache.get(key)
  if (hit) return hit

  if (!cachedFlatUniformities) {
    cachedFlatUniformities = LANDSCAPE_ALPHAS.map(alphaDeg => packingUniformity(alphaDeg, 0, MAX_FLORETS))
  }
  const flat = cachedFlatUniformities
  const points: LandscapePoint[] = LANDSCAPE_ALPHAS.map((alphaDeg, idx) => ({
    alphaDeg,
    uniformity: domeHeight < 1e-6 ? flat[idx] : packingUniformity(alphaDeg, domeHeight, MAX_FLORETS),
    flatUniformity: flat[idx],
  }))
  if (landscapeCache.size > 32) landscapeCache.clear()
  landscapeCache.set(key, points)
  return points
}
