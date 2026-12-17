/**
 * Real orthonormal spherical harmonics Y_l^m on the unit 2-sphere S², their exact
 * nodal circles, discrete Laplace-Beltrami eigenvalues l(l+1), and Gauss-Legendre
 * L²(S²) orthonormality verification.
 *
 * Conventions.
 * - Coordinates on S² ⊂ ℝ³: colatitude θ ∈ [0, π] measured from the north pole (+z),
 *   azimuth (longitude) ϕ ∈ [0, 2π) measured anticlockwise about +z from +x.
 *   Unit point u(θ, ϕ) = (sin θ cos ϕ, sin θ sin ϕ, cos θ), x = cos θ ∈ [−1, 1].
 *   Geographic latitude is φ_lat = π/2 − θ ∈ [−π/2, π/2], so sin φ_lat = cos θ.
 * - Surface area element: dΩ = sin θ dθ dϕ = dx dϕ, with ∫_{S²} dΩ = 4π.
 * - Laplace-Beltrami operator:
 *     Δ_{S²} f = (1 / sin θ) ∂_θ(sin θ ∂_θ f) + (1 / sin² θ) ∂²_ϕ f.
 *   Eigenvalue equation: −Δ_{S²} Y_l^m = l(l + 1) Y_l^m, l ∈ {0, 1, 2, …}, |m| ≤ l.
 * - Associated Legendre polynomials P_l^m(x) (0 ≤ m ≤ l) include the Condon-Shortley
 *   phase (−1)^m: P_l^m(x) = (−1)^m (1 − x²)^{m/2} d^m/dx^m P_l(x).
 * - Schmidt semi-normalised functions S_l^m(x) omit the Condon-Shortley phase and
 *   scale by √((2 − δ_{m0}) (l − m)! / (l + m)!), so (1/4π)∫_{S²} [S_l^m cos(mϕ)]² dΩ = 1/(2l+1).
 * - L²-orthonormal polar functions P̄_l^m(x) = √(((2l+1)/2) (l−m)!/(l+m)!) P_l^m(x)
 *   satisfy ∫_{−1}^1 P̄_l^m(x) P̄_{l'}^m(x) dx = δ_{ll'}.
 * - Real L²(S²)-orthonormal spherical harmonics:
 *     Y_l^0(θ, ϕ)   = (1 / √(2π)) P̄_l^0(cos θ)
 *     Y_l^m(θ, ϕ)   = (1 / √π)   P̄_l^m(cos θ) cos(mϕ)   for m > 0
 *     Y_l^{−m}(θ,ϕ) = (1 / √π)   P̄_l^m(cos θ) sin(mϕ)   for m > 0
 *   satisfying ∫_{S²} Y_l^m Y_{l'}^{m'} dΩ = δ_{ll'} δ_{mm'}.
 * - Standing-wave deformed surface: r(θ, ϕ, Φ) = 1 + A cos(Φ) Y_l^m(θ, ϕ), where Φ ∈ [0, 2π]
 *   is the oscillation phase and lengths are in units of the unperturbed sphere radius R = 1.
 * - Angles are in radians unless a name ends in `Deg`.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180
const TAU = 2 * Math.PI

export type ModeSpec = { l: number; m: number }
export type GaussRule = { nodes: number[]; weights: number[] }
export type HarmonicControls = { l: number; m: number; amplitude: number }

export type PolarSample = {
  /** Geographic latitude in degrees, −90 (south pole) to +90 (north pole). */
  latDeg: number
  /** Polar cosine x = cos θ = sin φ_lat ∈ [−1, 1]. */
  x: number
  /** Orthonormal polar amplitude P̄_l^m(x). */
  value: number
}

export type HarmonicState = {
  l: number
  mRequested: number
  m: number
  clamped: boolean
  amplitude: number
  phase: number
  cosPhase: number
  eigenvalue: number
  naiveSquare: number
  degeneracy: number
  meridianNodes: number
  latitudeNodes: number
  totalNodes: number
  nodalDomains: number
  /** Exact roots x = cos θ ∈ (−1, 1) of P_l^m(x), sorted north to south (descending x). */
  nodalCosines: number[]
  /** Exact nodal colatitudes θ = arccos(x) in radians, sorted north to south. */
  nodalColatitudes: number[]
  /** Exact nodal geographic latitudes in degrees, sorted north to south. */
  nodalLatitudesDeg: number[]
  /** Azimuth angles ϕ ∈ [0, π) of the m full meridian great circles (each pairs ϕ with ϕ + π). */
  nodalMeridians: number[]
  /** Maximum of |P̄_l^m(x)| on [−1, 1]. */
  polarMax: number
  /** Maximum of |Y_l^m(θ, ϕ)| on S². */
  harmonicMax: number
  /** Colatitude θ ∈ [0, π] of a global peak of |P̄_l^m(cos θ)|. */
  peakColatitude: number
  /** Instantaneous peak radial excursion |A cos(phase) max|Y_l^m||. */
  peakExcursion: number
  /** Signed peak radial excursion A cos(phase) max|Y_l^m|. */
  signedExcursion: number
  /** 8-point Gauss-Legendre self-normalisation integral ‖Y_l^m‖²_{L²(S²)}. */
  normQuad: number
  /** Comparison degree l' = l + 2 (same m, same equatorial parity: non-trivial orthogonality test). */
  crossDegree: number
  /** 8-point Gauss-Legendre cross-inner product ⟨Y_l^m, Y_{l+2}^m⟩_{L²(S²)}. */
  crossQuad: number
  /** 3-point Gauss-Legendre self-inner product, showing coarse quadrature failure for l ≥ 3. */
  coarseQuad: number
  /** Sampled polar amplitude profile P̄_l^m(cos θ) from south pole to north pole. */
  polarProfile: PolarSample[]
}

/** Exact factorial n! for non-negative integers n ≤ 20. */
export function factorial(n: number): number {
  let out = 1
  for (let k = 2; k <= n; k++) out *= k
  return out
}

/** Exact double factorial n!! = n(n−2)…, with (−1)!! = 0!! = 1. */
export function doubleFactorial(n: number): number {
  let out = 1
  for (let k = n; k > 1; k -= 2) out *= k
  return out
}

/** Discrete Laplace-Beltrami eigenvalue λ_l = l(l + 1) on the unit sphere S². */
export const eigenvalue = (l: number): number => l * (l + 1)

/** Dimension 2l + 1 of the degree-l eigenspace H_l(S²). */
export const degeneracy = (l: number): number => 2 * l + 1

/** Exact nodal-circle breakdown and nodal-domain count for a real harmonic Y_l^m. */
export function nodalCounts(l: number, m: number) {
  const am = Math.abs(m)
  const meridian = am
  const latitude = Math.max(0, l - am)
  const total = meridian + latitude
  const domains = am === 0 ? l + 1 : 2 * am * (latitude + 1)
  return { meridian, latitude, total, domains }
}

/**
 * Reduced associated Legendre polynomial q_k^{(m)}(x) = d^m/dx^m P_{m+k}(x) and its derivative,
 * so P_{m+k}^m(x) = (−1)^m (1 − x²)^{m/2} q_k^{(m)}(x). Free of endpoint square-root singularities.
 */
function reducedLegendreAndDeriv(k: number, m: number, x: number): [number, number] {
  const q0 = doubleFactorial(2 * m - 1)
  if (k === 0) return [q0, 0]
  let qPrev2 = q0
  let dqPrev2 = 0
  let qPrev1 = (2 * m + 1) * x * q0
  let dqPrev1 = (2 * m + 1) * q0
  if (k === 1) return [qPrev1, dqPrev1]
  for (let j = 2; j <= k; j++) {
    const a = 2 * m + 2 * j - 1
    const b = 2 * m + j - 1
    const qCurr = (a * x * qPrev1 - b * qPrev2) / j
    const dqCurr = (a * (qPrev1 + x * dqPrev1) - b * dqPrev2) / j
    qPrev2 = qPrev1
    dqPrev2 = dqPrev1
    qPrev1 = qCurr
    dqPrev1 = dqCurr
  }
  return [qPrev1, dqPrev1]
}

/**
 * Associated Legendre polynomial P_l^m(x) with Condon-Shortley phase (−1)^m for 0 ≤ m ≤ l, x ∈ [−1, 1].
 * Returns 0 when m > l.
 */
export function associatedLegendre(l: number, m: number, x: number): number {
  if (m < 0 || m > l) return 0
  const clampedX = Math.max(-1, Math.min(1, x))
  const sinTheta = Math.sqrt(Math.max(0, 1 - clampedX * clampedX))
  let pmm = doubleFactorial(2 * m - 1) * Math.pow(sinTheta, m)
  if (m % 2 === 1) pmm = -pmm
  if (l === m) return pmm
  const pmmp1 = x * (2 * m + 1) * pmm
  if (l === m + 1) return pmmp1
  let pPrev2 = pmm
  let pPrev1 = pmmp1
  for (let k = m + 2; k <= l; k++) {
    const pCurr = ((2 * k - 1) * clampedX * pPrev1 - (k + m - 1) * pPrev2) / (k - m)
    pPrev2 = pPrev1
    pPrev1 = pCurr
  }
  return pPrev1
}

/**
 * Schmidt semi-normalised associated Legendre function S_l^m(x) (without Condon-Shortley phase).
 * Satisfies ∫_{−1}^1 [S_l^m(x)]² dx = 2(2 − δ_{m0}) / (2l + 1).
 */
export function schmidtLegendre(l: number, m: number, x: number): number {
  if (m < 0 || m > l) return 0
  const phase = m % 2 === 1 ? -1 : 1
  const factor = Math.sqrt((m === 0 ? 1 : 2) * factorial(l - m) / factorial(l + m))
  return phase * factor * associatedLegendre(l, m, x)
}

/**
 * L²([−1, 1])-orthonormal polar function P̄_l^m(x) with Condon-Shortley phase, satisfying
 * ∫_{−1}^1 P̄_l^m(x) P̄_{l'}^m(x) dx = δ_{ll'} for all 0 ≤ m ≤ min(l, l').
 */
export function orthonormalPolar(l: number, m: number, x: number): number {
  if (m < 0 || m > l) return 0
  const norm = Math.sqrt(((2 * l + 1) / 2) * factorial(l - m) / factorial(l + m))
  return norm * associatedLegendre(l, m, x)
}

/**
 * Real L²(S²)-orthonormal spherical harmonic Y_l^m(θ, ϕ) for integer l ≥ 0 and −l ≤ m ≤ l.
 */
export function realSphericalHarmonic(l: number, m: number, theta: number, phi: number): number {
  const am = Math.abs(m)
  if (am > l) return 0
  const polar = orthonormalPolar(l, am, Math.cos(theta))
  if (m === 0) return polar / Math.sqrt(TAU)
  if (m > 0) return (polar / Math.sqrt(Math.PI)) * Math.cos(am * phi)
  return (polar / Math.sqrt(Math.PI)) * Math.sin(am * phi)
}

/**
 * Regular solution P_ν(x) = ₂F₁(−ν, ν + 1; 1; (1 − x)/2) of Legendre's equation normalised to
 * P_ν(1) = 1 at the north pole. Terminates to a polynomial iff ν is a non-negative integer;
 * otherwise diverges logarithmically as x → −1⁺ (the south pole).
 */
export function legendreFunction(nu: number, x: number, terms = 400): number {
  const z = (1 - x) / 2
  let sum = 1
  let term = 1
  for (let k = 0; k < terms; k++) {
    term *= ((k - nu) * (k + nu + 1) * z) / ((k + 1) * (k + 1))
    sum += term
    if (Math.abs(term) < 1e-15 * Math.max(1, Math.abs(sum))) break
  }
  return sum
}

/** Safeguarded Newton-bisection root of q_k^{(m)}(x) inside a strict sign-change bracket (lo, hi). */
function refineBracketRoot(k: number, m: number, lo: number, hi: number): number {
  let a = lo
  let b = hi
  const fa = reducedLegendreAndDeriv(k, m, a)[0]
  let x = 0.5 * (a + b)
  for (let iter = 0; iter < 60; iter++) {
    const [fx, dfx] = reducedLegendreAndDeriv(k, m, x)
    if (Math.abs(fx) < 1e-15 || b - a < 1e-15) return x
    if ((fa > 0) === (fx > 0)) a = x
    else b = x
    const newton = dfx !== 0 ? x - fx / dfx : 0.5 * (a + b)
    x = newton > a && newton < b ? newton : 0.5 * (a + b)
  }
  return 0.5 * (a + b)
}

/**
 * Exact roots x = cos θ ∈ (−1, 1) of P_l^m(x) / (1 − x²)^{m/2}, found by orthogonal-polynomial
 * interlacing from degree 1 up to l − m with safeguarded Newton-bisection. Sorted descending in x
 * (north pole toward south pole).
 */
export function nodalLatitudeCosines(l: number, m: number): number[] {
  const am = Math.abs(m)
  const count = l - am
  if (count <= 0) return []
  let roots: number[] = []
  for (let k = 1; k <= count; k++) {
    const bounds = [-1, ...roots, 1]
    const nextRoots: number[] = []
    for (let i = 0; i < k; i++) nextRoots.push(refineBracketRoot(k, am, bounds[i], bounds[i + 1]))
    roots = nextRoots
  }
  return roots.reverse()
}

/**
 * Azimuths ϕ ∈ [0, π) of the |m| full meridian nodal great circles where cos(mϕ) = 0.
 * Each angle ϕ_k pairs with ϕ_k + π to form one complete great circle through both poles.
 */
export function nodalMeridianAngles(m: number): number[] {
  const am = Math.abs(m)
  if (am === 0) return []
  return Array.from({ length: am }, (_, k) => ((2 * k + 1) * Math.PI) / (2 * am))
}

const gaussCache = new Map<number, GaussRule>()

/**
 * Exact n-point Gauss-Legendre quadrature rule on [−1, 1], computed via Newton's method on P_n(x).
 * Exact for every polynomial of degree up to 2n − 1.
 */
export function gaussLegendreRule(n: number): GaussRule {
  const hit = gaussCache.get(n)
  if (hit) return hit
  const nodes = new Array<number>(n)
  const weights = new Array<number>(n)
  const half = Math.ceil(n / 2)
  for (let i = 0; i < half; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5))
    for (let iter = 0; iter < 30; iter++) {
      let p0 = 1
      let p1 = x
      for (let k = 2; k <= n; k++) {
        const pk = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k
        p0 = p1
        p1 = pk
      }
      const dp = (n * (x * p1 - p0)) / (x * x - 1)
      const dx = p1 / dp
      x -= dx
      if (Math.abs(dx) < 1e-16) break
    }
    let p0 = 1
    let p1 = x
    for (let k = 2; k <= n; k++) {
      const pk = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k
      p0 = p1
      p1 = pk
    }
    const dp = (n * (x * p1 - p0)) / (x * x - 1)
    const w = 2 / ((1 - x * x) * dp * dp)
    nodes[i] = -x
    nodes[n - 1 - i] = x
    weights[i] = w
    weights[n - 1 - i] = w
  }
  const rule = { nodes, weights }
  gaussCache.set(n, rule)
  return rule
}

/** Gauss-Legendre quadrature of ∫_{−1}^1 P̄_{l1}^m(x) P̄_{l2}^m(x) dx using nPoints nodes. */
export function polarInnerProduct(l1: number, l2: number, m: number, nPoints = 8): number {
  const am = Math.abs(m)
  if (am > l1 || am > l2) return 0
  const { nodes, weights } = gaussLegendreRule(nPoints)
  let sum = 0
  for (let i = 0; i < nodes.length; i++) {
    sum += weights[i] * orthonormalPolar(l1, am, nodes[i]) * orthonormalPolar(l2, am, nodes[i])
  }
  return sum
}

/**
 * Full 2D L²(S²) inner product ∫_{S²} Y_{l1}^{m1} Y_{l2}^{m2} dΩ by Gauss-Legendre quadrature
 * in x = cos θ and the midpoint rule in ϕ.
 */
export function sphericalInnerProduct(a: ModeSpec, b: ModeSpec, nTheta = 8, nPhi = 24): number {
  const { nodes, weights } = gaussLegendreRule(nTheta)
  const dPhi = TAU / nPhi
  let sum = 0
  for (let i = 0; i < nodes.length; i++) {
    const theta = Math.acos(nodes[i])
    let phiSum = 0
    for (let j = 0; j < nPhi; j++) {
      const phi = (j + 0.5) * dPhi
      phiSum += realSphericalHarmonic(a.l, a.m, theta, phi) * realSphericalHarmonic(b.l, b.m, theta, phi)
    }
    sum += weights[i] * phiSum * dPhi
  }
  return sum
}

/** Standing-wave deformed radius r = 1 + A cos(phase) Y_l^m(θ, ϕ). */
export function standingRadius(l: number, m: number, amplitude: number, phase: number, theta: number, phi: number): number {
  return 1 + amplitude * Math.cos(phase) * realSphericalHarmonic(l, m, theta, phi)
}

/** Spherical (r, θ, ϕ) → Cartesian model coordinates (X, Y, Z) with north pole on +Z. */
export function spherePoint(r: number, theta: number, phi: number): Vec3 {
  const s = Math.sin(theta)
  return [r * s * Math.cos(phi), r * s * Math.sin(phi), r * Math.cos(theta)]
}

/**
 * Central finite-difference evaluation of −Δ_{S²} Y_l^m(θ, ϕ) in spherical coordinates, away from
 * the poles. Used to verify the eigenvalue equation independently of the algebraic derivation.
 */
export function negLaplaceBeltramiFD(l: number, m: number, theta: number, phi: number, h = 1e-4): number {
  const s = Math.sin(theta)
  const f = (t: number, p: number) => realSphericalHarmonic(l, m, t, p)
  const f0 = f(theta, phi)
  const dTheta = (Math.sin(theta + h / 2) * (f(theta + h, phi) - f0) - Math.sin(theta - h / 2) * (f0 - f(theta - h, phi))) / (s * h * h)
  const dPhi = (f(theta, phi + h) - 2 * f0 + f(theta, phi - h)) / (s * s * h * h)
  return -(dTheta + dPhi)
}

type ModeCacheEntry = {
  nodalCosines: number[]
  nodalColatitudes: number[]
  nodalLatitudesDeg: number[]
  nodalMeridians: number[]
  polarMax: number
  harmonicMax: number
  peakColatitude: number
  normQuad: number
  crossDegree: number
  crossQuad: number
  coarseQuad: number
  polarProfile: PolarSample[]
}

const modeCache = new Map<string, ModeCacheEntry>()

function computeModeEntry(l: number, m: number): ModeCacheEntry {
  const key = `${l}|${m}`
  const hit = modeCache.get(key)
  if (hit) return hit
  const nodalCosines = nodalLatitudeCosines(l, m)
  const nodalColatitudes = nodalCosines.map(x => Math.acos(x))
  const nodalLatitudesDeg = nodalColatitudes.map(theta => 90 - theta / DEG)
  const nodalMeridians = nodalMeridianAngles(m)
  // Sample the polar profile finely and refine the peak of |P̄_l^m(cos θ)| by golden-section search.
  const samples = 121
  const polarProfile: PolarSample[] = []
  let bestIndex = 0
  let bestAbs = -1
  for (let i = 0; i < samples; i++) {
    const latDeg = -90 + (180 * i) / (samples - 1)
    const theta = (90 - latDeg) * DEG
    const x = Math.cos(theta)
    const value = orthonormalPolar(l, m, x)
    polarProfile.push({ latDeg, x, value })
    if (Math.abs(value) > bestAbs) {
      bestAbs = Math.abs(value)
      bestIndex = i
    }
  }
  const latLo = polarProfile[Math.max(0, bestIndex - 1)].latDeg
  const latHi = polarProfile[Math.min(samples - 1, bestIndex + 1)].latDeg
  let a = (90 - latHi) * DEG
  let b = (90 - latLo) * DEG
  const invPhi = (Math.sqrt(5) - 1) / 2
  for (let iter = 0; iter < 40; iter++) {
    const c = b - invPhi * (b - a)
    const d = a + invPhi * (b - a)
    if (Math.abs(orthonormalPolar(l, m, Math.cos(c))) > Math.abs(orthonormalPolar(l, m, Math.cos(d)))) b = d
    else a = c
  }
  const peakColatitude = 0.5 * (a + b)
  const polarMax = Math.abs(orthonormalPolar(l, m, Math.cos(peakColatitude)))
  const harmonicMax = polarMax / Math.sqrt(m === 0 ? TAU : Math.PI)
  const crossDegree = l + 2
  const entry: ModeCacheEntry = {
    nodalCosines,
    nodalColatitudes,
    nodalLatitudesDeg,
    nodalMeridians,
    polarMax,
    harmonicMax,
    peakColatitude,
    normQuad: polarInnerProduct(l, l, m, 8),
    crossDegree,
    crossQuad: polarInnerProduct(l, crossDegree, m, 8),
    coarseQuad: polarInnerProduct(l, l, m, 3),
    polarProfile,
  }
  modeCache.set(key, entry)
  return entry
}

let cachedFrame: { key: string; state: HarmonicState } | undefined

/**
 * Full Lab state for degree l, requested order m (clamped to l), deformation amplitude A, and
 * timeline fraction ∈ [0, 1]. Cached on its inputs so scene, readouts, and plate share one calculation.
 */
export function harmonicState(controls: HarmonicControls, fraction: number): HarmonicState {
  const l = Math.max(1, Math.min(6, Math.round(controls.l)))
  const mRequested = Math.max(0, Math.min(6, Math.round(controls.m)))
  const m = Math.min(mRequested, l)
  const amplitude = Math.max(0, Math.min(0.8, controls.amplitude))
  const clampedFraction = Math.min(1, Math.max(0, fraction))
  const key = `${l}|${mRequested}|${amplitude.toFixed(4)}|${clampedFraction.toFixed(6)}`
  if (cachedFrame?.key === key) return cachedFrame.state
  const phase = clampedFraction * TAU
  const cosPhase = Math.cos(phase)
  const mode = computeModeEntry(l, m)
  const counts = nodalCounts(l, m)
  const state: HarmonicState = {
    l,
    mRequested,
    m,
    clamped: mRequested > l,
    amplitude,
    phase,
    cosPhase,
    eigenvalue: eigenvalue(l),
    naiveSquare: l * l,
    degeneracy: degeneracy(l),
    meridianNodes: counts.meridian,
    latitudeNodes: counts.latitude,
    totalNodes: counts.total,
    nodalDomains: counts.domains,
    ...mode,
    peakExcursion: amplitude * Math.abs(cosPhase) * mode.harmonicMax,
    signedExcursion: amplitude * cosPhase * mode.harmonicMax,
  }
  cachedFrame = { key, state }
  return state
}
