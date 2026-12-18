/**
 * Concentration of measure on the unit sphere S^(d−1) = { x ∈ ℝ^d : |x| = 1 }.
 *
 * Conventions and units.
 * - d ≥ 2 is the dimension of the ambient space, so the surface itself is (d − 1)-dimensional. "Area"
 *   always means the rotation-invariant surface measure normalised to 1, and every "fraction" is a
 *   probability under that measure. Lengths are in units of the sphere's radius; angles are in radians
 *   unless a name ends in `Deg`.
 * - One coordinate x₁ = ⟨X, e₁⟩ of a uniform point X has the density
 *     f_d(x) = c_d (1 − x²)^((d − 3)/2) on [−1, 1],   c_d = Γ(d/2) / (√π Γ((d − 1)/2)),
 *   so x₁² ~ Beta(1/2, (d − 1)/2), E[x₁] = 0 and Var(x₁) = 1/d exactly. For d = 3 the density is the
 *   constant 1/2 (Archimedes' hat-box theorem).
 * - The equatorial band of half-width ε about the pole u is { x : |⟨x, u⟩| ≤ ε }. Its area fraction is
 *     P(|x₁| ≤ ε) = I_{ε²}(1/2, (d − 1)/2),
 *   the regularised incomplete beta function, and the two polar caps outside it hold
 *     P(|x₁| > ε) = I_{1 − ε²}((d − 1)/2, 1/2) ≤ 2 exp(−d ε² / 2)     (the cap bound in Ball 1997, Lecture 2).
 * - The angle θ ∈ [0, π] between two independent uniform directions has cos θ distributed like x₁, hence
 *   density c_d sin^(d − 2) θ, mean π/2 and variance ψ₁(d/2)/2 (ψ₁ is the trigamma function), which is
 *   1/d + 1/d² + O(d⁻³). Their chord distance is D = √(2 − 2 cos θ) = 2 sin(θ/2), with E[D²] = 2.
 * - The first three coordinates (x₁, x₂, x₃) of X are the "3D shadow". Its squared radius is
 *   Beta(3/2, (d − 3)/2) distributed with mean 3/d; for d = 5 the shadow is uniform in the unit ball.
 * - The unit ball B^d has the fraction 1 − (1 − δ)^d of its volume within depth δ of its surface.
 * - The sample is seeded and deterministic: a mulberry32 stream feeds Box–Muller normals, each vector
 *   of d normals is normalised, and the first n rows of the 150-row sample are the n-point sample.
 */

export const TAU = 2 * Math.PI
export const DIMENSIONS = [3, 5, 10, 30, 100, 300, 1000] as const
export const SAMPLE_COUNTS = [50, 100, 150] as const
export const MAX_SAMPLE = 150
export const SAMPLE_SEED = 20261218
/** Entry frame: the pole of the band along x₁, the ordinary equator. */
export const ENTRY_FRACTION = 0
/** Depth of the surface shell quoted for the ball, as a fraction of the radius. */
export const SHELL_DEPTH = 0.01
/** Width of the pairwise-angle histogram bins, in degrees. */
export const ANGLE_BIN_DEG = 3
export const ANGLE_BINS = 180 / ANGLE_BIN_DEG

export type Vec3 = [number, number, number]

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
] as const

/** ln Γ(x) for real x > 0 by the Lanczos approximation (g = 7, nine terms), reflected below 1/2. */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x)
  const z = x - 1
  let sum: number = LANCZOS[0]
  for (let i = 1; i < LANCZOS.length; i++) sum += LANCZOS[i] / (z + i)
  const t = z + 7.5
  return 0.5 * Math.log(TAU) + (z + 0.5) * Math.log(t) - t + Math.log(sum)
}

/** Continued fraction of the incomplete beta function, evaluated by the modified Lentz method. */
function betaContinuedFraction(x: number, a: number, b: number): number {
  const tiny = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < tiny) d = tiny
  d = 1 / d
  let h = d
  for (let m = 1; m <= 20000; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < tiny) d = tiny
    c = 1 + aa / c
    if (Math.abs(c) < tiny) c = tiny
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < tiny) d = tiny
    c = 1 + aa / c
    if (Math.abs(c) < tiny) c = tiny
    d = 1 / d
    const delta = d * c
    h *= delta
    if (Math.abs(delta - 1) < 1e-16) break
  }
  return h
}

/**
 * I_x(a, b) with the complement y = 1 − x passed separately, so a value of x within rounding of 1 keeps
 * the relative precision of its small complement.
 */
function incompleteBeta(x: number, y: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (y <= 0) return 1
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(y))
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(x, a, b)) / a
  return 1 - (front * betaContinuedFraction(y, b, a)) / b
}

/** Regularised incomplete beta function I_x(a, b) for 0 ≤ x ≤ 1 and a, b > 0. */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  return incompleteBeta(x, 1 - x, a, b)
}

/** Normalising constant c_d = Γ(d/2) / (√π Γ((d − 1)/2)): the density of one coordinate at x = 0. */
export function densityPeak(d: number): number {
  return Math.exp(lnGamma(d / 2) - lnGamma((d - 1) / 2)) / Math.sqrt(Math.PI)
}

/** Density f_d(x) of one coordinate of a uniform point on S^(d−1). */
export function coordinateDensity(x: number, d: number): number {
  if (Math.abs(x) > 1) return 0
  return densityPeak(d) * (1 - x * x) ** ((d - 3) / 2)
}

/** The shape (1 − x²)^((d − 3)/2): the coordinate density divided by its value at the equator. */
export function densityShape(x: number, d: number): number {
  if (Math.abs(x) > 1) return 0
  return (1 - x * x) ** ((d - 3) / 2)
}

/** Shape of the Gaussian limit N(0, 1/d) on the same footing: exp(−d x² / 2). */
export const gaussianShape = (x: number, d: number): number => Math.exp((-d * x * x) / 2)

/** Density of the Gaussian limit N(0, 1/d) of one coordinate. */
export const gaussianDensity = (x: number, d: number): number => Math.sqrt(d / TAU) * gaussianShape(x, d)

/** Fraction of the area of S^(d−1) inside the band |x₁| ≤ ε. */
export function bandFraction(epsilon: number, d: number): number {
  const e = Math.min(1, Math.max(0, epsilon))
  return incompleteBeta(e * e, 1 - e * e, 0.5, (d - 1) / 2)
}

/** Fraction of the area outside the band, in the two caps |x₁| > ε, without cancellation when it is small. */
export function bandTail(epsilon: number, d: number): number {
  const e = Math.min(1, Math.max(0, epsilon))
  return incompleteBeta(1 - e * e, e * e, (d - 1) / 2, 0.5)
}

/** The concentration bound P(|x₁| > ε) ≤ 2 exp(−d ε² / 2). Values above 1 say nothing. */
export const tailBound = (epsilon: number, d: number): number => 2 * Math.exp((-d * epsilon * epsilon) / 2)

/** Half-width ε of the equatorial band that holds the area fraction `share`, by bisection on [0, 1]. */
export function bandHalfWidth(share: number, d: number): number {
  if (share <= 0) return 0
  if (share >= 1) return 1
  let lo = 0
  let hi = 1
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (bandFraction(mid, d) < share) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** erf(x) by the all-positive series (2/√π) e^(−x²) Σ 2ⁿ x^(2n+1) / (1·3·…·(2n+1)). */
export function erf(x: number): number {
  const ax = Math.abs(x)
  if (ax > 6) return Math.sign(x)
  let term = ax
  let sum = ax
  for (let n = 1; n < 400; n++) {
    term *= (2 * ax * ax) / (2 * n + 1)
    sum += term
    if (term < sum * 1e-17) break
  }
  return Math.sign(x) * (2 / Math.sqrt(Math.PI)) * Math.exp(-ax * ax) * sum
}

/** P(|Z| ≤ z) for a standard normal Z: the d → ∞ limit of bandFraction(z/√d, d). */
export const gaussianBandFraction = (z: number): number => erf(z / Math.SQRT2)

/** The z with P(|Z| ≤ z) = share, so that the band half-width tends to z/√d. */
export function gaussianBandQuantile(share: number): number {
  let lo = 0
  let hi = 9
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (gaussianBandFraction(mid) < share) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Fraction of the unit ball's volume within depth δ of the surface: 1 − (1 − δ)^d. */
export const shellFraction = (delta: number, d: number): number => -Math.expm1(d * Math.log1p(-delta))

/**
 * Variance of the angle between two independent uniform directions, in rad².
 * With n = d − 2 and V_n the variance under the density ∝ sinⁿ θ, integration by parts gives
 * V_n = V_(n−2) − 2/n², with V_0 = π²/12 (d = 2) and V_1 = π²/4 − 2 (d = 3). The sum is ψ₁(d/2)/2.
 */
export function angleVariance(d: number): number {
  const n = Math.round(d) - 2
  let variance = n % 2 === 0 ? (Math.PI * Math.PI) / 12 : (Math.PI * Math.PI) / 4 - 2
  for (let k = n % 2 === 0 ? 2 : 3; k <= n; k += 2) variance -= 2 / (k * k)
  return variance
}

/** Standard deviation of the angle between two random directions, in radians. */
export const angleSd = (d: number): number => Math.sqrt(angleVariance(d))

/** Density of that angle, c_d sin^(d − 2) θ on [0, π], per radian. */
export function angleDensity(theta: number, d: number): number {
  if (theta < 0 || theta > Math.PI) return 0
  return densityPeak(d) * Math.sin(theta) ** (d - 2)
}

/** P(x₁ ≤ x) for one coordinate of a uniform point, exact through the incomplete beta function. */
export function coordinateCdf(x: number, d: number): number {
  if (x <= -1) return 0
  if (x >= 1) return 1
  return x >= 0 ? 1 - 0.5 * bandTail(x, d) : 0.5 * bandTail(-x, d)
}

/** P(angle ≤ θ) for two random directions: the chance that their cosine is at least cos θ. */
export function angleCdf(theta: number, d: number): number {
  if (theta <= 0) return 0
  if (theta >= Math.PI) return 1
  return coordinateCdf(-Math.cos(theta), d)
}

/** Mean chord distance E[D] between two random points: 2 Γ(d/2) Γ(d − 1) / (Γ(d − 1/2) Γ((d − 1)/2)). */
export function chordMean(d: number): number {
  return 2 * Math.exp(lnGamma(d / 2) + lnGamma(d - 1) - lnGamma(d - 0.5) - lnGamma((d - 1) / 2))
}

/** Standard deviation of the chord distance, from E[D²] = 2 exactly. */
export function chordSd(d: number): number {
  const mean = chordMean(d)
  return Math.sqrt(Math.max(0, 2 - mean * mean))
}

/** Root-mean-square radius √(3/d) of the three-coordinate shadow, since E[x₁² + x₂² + x₃²] = 3/d. */
export const shadowRms = (d: number): number => Math.sqrt(3 / d)

/** P(shadow radius ≤ r) = I_{r²}(3/2, (d − 3)/2) for d > 3; at d = 3 the shadow is the surface itself. */
export function shadowRadiusCdf(r: number, d: number): number {
  if (d <= 3) return r >= 1 ? 1 : 0
  const s = Math.min(1, Math.max(0, r))
  return incompleteBeta(s * s, 1 - s * s, 1.5, (d - 3) / 2)
}

/**
 * Largest n for which a union bound over n(n − 1)/2 pairs leaves a positive chance that every pair of
 * n random directions has |cos| ≤ ε: the largest n with n(n − 1)/2 × pairTail < 1.
 */
export function unionBoundCapacity(pairTail: number): number {
  if (!(pairTail > 0)) return Infinity
  let n = Math.floor((1 + Math.sqrt(1 + 8 / pairTail)) / 2)
  while ((n * (n - 1)) / 2 * pairTail >= 1) n--
  while (((n + 1) * n) / 2 * pairTail < 1) n++
  return n
}

/** mulberry32: a small, well-mixed 32-bit generator returning uniforms in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * `count` points uniform on S^(d−1) from one seed: rows of d Box–Muller normals, each normalised.
 * Rotation invariance of the isotropic Gaussian makes the direction uniform.
 */
export function drawSphereRows(d: number, count: number, seed: number): Float64Array[] {
  const next = mulberry32(seed)
  const rows: Float64Array[] = []
  for (let i = 0; i < count; i++) {
    const row = new Float64Array(d)
    let norm2 = 0
    for (let k = 0; k < d; k += 2) {
      const radius = Math.sqrt(-2 * Math.log(1 - next()))
      const angle = TAU * next()
      row[k] = radius * Math.cos(angle)
      if (k + 1 < d) row[k + 1] = radius * Math.sin(angle)
    }
    for (let k = 0; k < d; k++) norm2 += row[k] * row[k]
    const scale = 1 / Math.sqrt(norm2)
    for (let k = 0; k < d; k++) row[k] *= scale
    rows.push(row)
  }
  return rows
}

type SphereSample = { d: number; rows: Float64Array[]; cosines: Float64Array }
const sampleCache = new Map<number, SphereSample>()

/** The Lab's sample: 150 seeded points on S^(d−1), cached per dimension with all pairwise cosines. */
export function sphereSample(d: number): SphereSample {
  const cached = sampleCache.get(d)
  if (cached) return cached
  const rows = drawSphereRows(d, MAX_SAMPLE, SAMPLE_SEED + d)
  const cosines = new Float64Array(MAX_SAMPLE * MAX_SAMPLE)
  for (let i = 0; i < MAX_SAMPLE; i++) {
    cosines[i * MAX_SAMPLE + i] = 1
    for (let j = i + 1; j < MAX_SAMPLE; j++) {
      let dot = 0
      const a = rows[i]
      const b = rows[j]
      for (let k = 0; k < d; k++) dot += a[k] * b[k]
      const clamped = Math.min(1, Math.max(-1, dot))
      cosines[i * MAX_SAMPLE + j] = clamped
      cosines[j * MAX_SAMPLE + i] = clamped
    }
  }
  const sample = { d, rows, cosines }
  sampleCache.set(d, sample)
  return sample
}

/** The three-coordinate shadow (x₁, x₂, x₃) of the first `count` sample points. */
export function shadowPoints(d: number, count: number): Vec3[] {
  const { rows } = sphereSample(d)
  return rows.slice(0, count).map(row => [row[0], row[1], row[2]])
}

export type AngleHistogram = {
  /** Number of sample pairs i < j whose angle falls in each 3° bin of [0°, 180°]. */
  counts: number[]
  /** Exact probability of each bin for two independent uniform directions. */
  exact: number[]
  pairs: number
  /** Sample mean and standard deviation of the pairwise angle, in degrees. */
  meanDeg: number
  sdDeg: number
}

const DEG = 180 / Math.PI

/** Histogram of all pairwise angles among the first `count` sample points, with exact bin masses. */
export function angleHistogram(d: number, count: number): AngleHistogram {
  const { cosines } = sphereSample(d)
  const counts = new Array<number>(ANGLE_BINS).fill(0)
  let sum = 0
  let sumSq = 0
  let pairs = 0
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const deg = Math.acos(cosines[i * MAX_SAMPLE + j]) * DEG
      counts[Math.min(ANGLE_BINS - 1, Math.floor(deg / ANGLE_BIN_DEG))]++
      sum += deg
      sumSq += deg * deg
      pairs++
    }
  }
  const meanDeg = sum / pairs
  const exact = Array.from({ length: ANGLE_BINS }, (_, bin) =>
    angleCdf(((bin + 1) * ANGLE_BIN_DEG) / DEG, d) - angleCdf((bin * ANGLE_BIN_DEG) / DEG, d))
  return { counts, exact, pairs, meanDeg, sdDeg: Math.sqrt(Math.max(0, sumSq / pairs - meanDeg * meanDeg)) }
}

export type NeighbourContrast = {
  /** Chord distance from the query (sample point 1) to its nearest and farthest neighbours. */
  nearest: number
  farthest: number
  /** Relative contrast (D_max − D_min) / D_min. */
  contrast: number
  nearestDeg: number
  farthestDeg: number
}

/** Nearest and farthest of the other `count − 1` sample points from sample point 1, by chord distance. */
export function neighbourContrast(d: number, count: number): NeighbourContrast {
  const { cosines } = sphereSample(d)
  let maxCos = -1
  let minCos = 1
  for (let j = 1; j < count; j++) {
    const c = cosines[j]
    if (c > maxCos) maxCos = c
    if (c < minCos) minCos = c
  }
  const nearest = Math.sqrt(2 - 2 * maxCos)
  const farthest = Math.sqrt(2 - 2 * minCos)
  return { nearest, farthest, contrast: (farthest - nearest) / nearest, nearestDeg: Math.acos(maxCos) * DEG, farthestDeg: Math.acos(minCos) * DEG }
}

/**
 * Pole of the equatorial band in the coordinates (x₁, x₂, x₃), as the timeline fraction runs 0 → 1:
 * three quarter-turns along great circles, e₁ → e₂ → e₃ → e₁.
 */
export function poleDirection(fraction: number): Vec3 {
  const f = Math.min(1, Math.max(0, fraction)) * 3
  const leg = Math.min(2, Math.floor(f))
  const a = ((f - leg) * Math.PI) / 2
  const c = Math.cos(a)
  const s = Math.sin(a)
  if (leg === 0) return [c, s, 0]
  if (leg === 1) return [0, c, s]
  return [s, 0, c]
}

export type SphereControls = {
  /** Dimension d of the ambient space, one of DIMENSIONS. */
  dim: number
  /** Share of the area the band must hold, in percent, 50 to 99. */
  share: number
  /** Number of sample points drawn, one of SAMPLE_COUNTS. */
  count: number
}

type StaticState = {
  dim: number
  sharePercent: number
  share: number
  count: number
  /** Half-width ε of the band holding `share` of the area. */
  halfWidth: number
  /** ε √d, which tends to the two-sided Gaussian quantile as d grows. */
  scaledHalfWidth: number
  gaussianQuantile: number
  /** Latitude asin ε that the band reaches on either side of its equator, in degrees. */
  bandLatitudeDeg: number
  /** Binomial standard deviation √(n p (1 − p)) of the number of sample points inside the band. */
  countSd: number
  /** Exact fraction outside the band and the bound 2 exp(−d ε²/2) on it. */
  tail: number
  tailBound: number
  coordinateSd: number
  shadowRms: number
  angleSdRad: number
  angleSdDeg: number
  inverseRootDeg: number
  shell: number
  chordMean: number
  chordSd: number
  neighbours: NeighbourContrast
  histogram: AngleHistogram
  shadow: Vec3[]
}

export type SphereState = StaticState & {
  fraction: number
  /** Unit pole of the band in (x₁, x₂, x₃). */
  pole: Vec3
  /** Signed height ⟨x, pole⟩ of each shown point above the equator of this pole. */
  heights: number[]
  inside: boolean[]
  insideCount: number
}

export const nearestDimension = (value: number): number =>
  DIMENSIONS.reduce((best, d) => (Math.abs(d - value) < Math.abs(best - value) ? d : best), DIMENSIONS[0] as number)
export const nearestCount = (value: number): number =>
  SAMPLE_COUNTS.reduce((best, n) => (Math.abs(n - value) < Math.abs(best - value) ? n : best), SAMPLE_COUNTS[0] as number)

const staticCache = new Map<string, StaticState>()

function staticState(controls: SphereControls): StaticState {
  const dim = nearestDimension(controls.dim)
  const count = nearestCount(controls.count)
  const sharePercent = Math.min(99, Math.max(50, controls.share))
  const key = `${dim}:${count}:${sharePercent}`
  const cached = staticCache.get(key)
  if (cached) return cached
  const share = sharePercent / 100
  const halfWidth = bandHalfWidth(share, dim)
  const sd = angleSd(dim)
  const state: StaticState = {
    dim,
    sharePercent,
    share,
    count,
    halfWidth,
    scaledHalfWidth: halfWidth * Math.sqrt(dim),
    gaussianQuantile: gaussianBandQuantile(share),
    bandLatitudeDeg: Math.asin(halfWidth) * DEG,
    countSd: Math.sqrt(count * share * (1 - share)),
    tail: bandTail(halfWidth, dim),
    tailBound: tailBound(halfWidth, dim),
    coordinateSd: 1 / Math.sqrt(dim),
    shadowRms: shadowRms(dim),
    angleSdRad: sd,
    angleSdDeg: sd * DEG,
    inverseRootDeg: DEG / Math.sqrt(dim),
    shell: shellFraction(SHELL_DEPTH, dim),
    chordMean: chordMean(dim),
    chordSd: chordSd(dim),
    neighbours: neighbourContrast(dim, count),
    histogram: angleHistogram(dim, count),
    shadow: shadowPoints(dim, count),
  }
  if (staticCache.size > 256) staticCache.clear()
  staticCache.set(key, state)
  return state
}

/** Everything the Lab shows for one set of controls and one timeline fraction. */
export function sphereState(controls: SphereControls, fraction: number = ENTRY_FRACTION): SphereState {
  const base = staticState(controls)
  const f = Math.min(1, Math.max(0, fraction))
  const pole = poleDirection(f)
  const heights = base.shadow.map(p => p[0] * pole[0] + p[1] * pole[1] + p[2] * pole[2])
  const inside = heights.map(h => Math.abs(h) <= base.halfWidth)
  return { ...base, fraction: f, pole, heights, inside, insideCount: inside.filter(Boolean).length }
}
