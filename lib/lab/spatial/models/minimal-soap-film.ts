/**
 * Minimal surface of revolution (catenoid) between two coaxial rings, its fold bifurcation
 * (Lindelöf conjugate point), Goldschmidt area crossover, metastability barrier and collapse.
 *
 * Conventions.
 * - Two coaxial rings lie in horizontal planes z = −h (lower ring, radius R₁ = 1) and z = +h
 *   (upper ring, radius R₂ = ρ ∈ (0, 1]). Every length is in units of the lower ring radius R₁ = R.
 * - Areas are reported in normalised form a = A / (2π R₁²), so two equal unit Goldschmidt discs
 *   (ρ = 1) have normalised area a_G = 1, and unequal discs have a_G(ρ) = (1 + ρ²) / 2.
 * - From the Euler–Lagrange equation (Beltrami first integral) of A[r] = 2π ∫ r √(1 + r'²) dz,
 *   every smooth minimal surface of revolution is a catenoid r(z) = c cosh((z − z_m) / c) with
 *   axial tension constant c > 0 and catenary symmetry plane z_m.
 * - Parameterising all catenoids meeting r(−h) = 1 and r(+h) = ρ by the dimensionless upper
 *   argument u₂ = (h − z_m) / c ∈ (−∞, +∞) gives c = ρ / cosh(u₂), u₁ = arcosh(cosh(u₂) / ρ) > 0,
 *   h(u₂) = c (u₁ + u₂) / 2 and z_m(u₂) = c (u₁ − u₂) / 2.
 * - The unique maximum h_c(ρ) of h(u₂) occurs at the Lindelöf conjugate point u₁ + u₂ = coth u₁ + coth u₂,
 *   where the tangents at the two rings meet on the symmetry axis. For equal rings (ρ = 1),
 *   u₁ = u₂ = z₀ ≈ 1.19967864 satisfies coth z₀ = z₀, giving h_c = 1 / sinh z₀ ≈ 0.66274342
 *   (full ring separation 2h_c ≈ 1.32548684), waist c* = 1 / cosh z₀ ≈ 0.55243412 and
 *   critical normalised area a_c = z₀ ≈ 1.19967864.
 * - For h < h_c(ρ), there are two branches: the outer stable catenoid (u₂ < u₂*, larger c₊,
 *   lowest Jacobi eigenvalue λ₀ > 0) and the inner unstable catenoid (u₂ > u₂*, smaller c₋,
 *   λ₀ < 0, Morse index 1). Between the Goldschmidt crossover h_g(ρ) and h_c(ρ) (for ρ = 1,
 *   [0.527697, 0.662743]), the outer catenoid has larger area than two flat discs yet persists
 *   metastably behind the barrier Δa = a₋ − a₊.
 * - Timeline fraction τ ∈ [0, 1] animates an axisymmetric pinch-and-snap path at fixed (h, ρ):
 *   τ = 0 equilibrium film, τ = 0.45 inner unstable saddle catenoid, τ = 0.72 neck pinch-off
 *   (r = 0), and τ = 1 two flat Goldschmidt discs. Past the fold (h > h_c), no catenoid exists
 *   and the film stays snapped into two flat discs.
 */

export type ProfilePoint = [number, number]

export type CatenoidBranch = {
  /** Beltrami / catenary waist parameter c (units of R₁). */
  c: number
  /** Dimensionless lower endpoint argument u₁ = (h + z_m) / c > 0. */
  u1: number
  /** Dimensionless upper endpoint argument u₂ = (h − z_m) / c (negative when waist lies above +h). */
  u2: number
  /** Half-separation h / R₁. */
  h: number
  /** Axial height z_m / R₁ of the catenary's symmetry plane. */
  zm: number
  /** Normalised surface area A / (2π R₁²). */
  areaNorm: number
  /** Minimum film radius on z ∈ [−h, +h] (equals c when z_m ∈ [−h, +h], else ρ). */
  waistRadius: number
  /** Axial position of the narrowest circle on z ∈ [−h, +h]. */
  waistZ: number
  /** True when the catenary minimum z_m lies inside [−h, +h] (u₂ ≥ 0). */
  waistInside: boolean
  /** Intersection (r, z) of the meridian tangents at z = −h and z = +h when u₂ > 0. */
  tangentHitR: number
  tangentHitZ: number
  /** Jacobi shooting determinant ψ₀(u₂): > 0 stable, 0 at fold, < 0 unstable. */
  jacobiDet: number
}

export type FilmRegime = 'stable' | 'metastable' | 'snapped'
export type TimelineStage = 'equilibrium' | 'climbing' | 'saddle' | 'pinching' | 'pinched' | 'recoiling' | 'discs'

export type BranchSolution = {
  h: number
  ratio: number
  exists: boolean
  fold: CatenoidBranch
  goldschmidtH: number
  goldschmidtAreaNorm: number
  stable: CatenoidBranch | null
  unstable: CatenoidBranch | null
  /** Area barrier (a₋ − a₊) in units of 2π R₁², or 0 past the fold. */
  barrierNorm: number
  regime: FilmRegime
}

export type CurvePoint = { h: number; areaNorm: number; c: number }
export type BranchCurves = {
  ratio: number
  fold: CatenoidBranch
  goldschmidtH: number
  goldschmidtAreaNorm: number
  stable: CurvePoint[]
  unstable: CurvePoint[]
}

export type FilmFrameState = BranchSolution & {
  fraction: number
  stage: TimelineStage
  /** True while the film is a single connected bridge between the rings. */
  connected: boolean
  /** Meridian samples [r, z] from the lower ring (1, −h) up to the waist or disc centre. */
  bottomHalf: ProfilePoint[]
  /** Meridian samples [r, z] from the waist or disc centre up to the upper ring (ρ, +h). */
  topHalf: ProfilePoint[]
  /** Active minimum radius of the drawn film (0 after pinch-off or snap). */
  activeWaistRadius: number
  /** Axial height of the active waist or pinch point. */
  activeWaistZ: number
  /** Normalised area A / (2π R₁²) of the active film at this timeline fraction. */
  activeAreaNorm: number
}

/** Named timeline milestone fractions. */
export const STOP_EQUILIBRIUM = 0
export const STOP_SADDLE = 0.45
export const STOP_PINCH = 0.72
export const STOP_DISCS = 1

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const smoothstep = (t: number) => {
  const s = clamp(t, 0, 1)
  return s * s * (3 - 2 * s)
}

/** Normalised area A_G / (2π R₁²) = (1 + ρ²) / 2 of two flat Goldschmidt discs. */
export const goldschmidtAreaNorm = (ratio = 1) => 0.5 * (1 + ratio * ratio)

/** Construct a catenoid branch from ring ratio ρ ∈ (0, 1] and upper argument u₂ ∈ (−∞, ∞). */
export function catenoidFromU2(ratio: number, u2: number): CatenoidBranch {
  const ch2 = Math.cosh(u2)
  const sh2 = Math.sinh(u2)
  const c = ratio / ch2
  const ch1 = Math.max(1, ch2 / ratio)
  const u1 = Math.acosh(ch1)
  const sh1 = Math.sinh(u1)
  const h = 0.5 * c * (u1 + u2)
  const zm = 0.5 * c * (u1 - u2)
  // A = π c² (u₁ + u₂ + sinh u₁ cosh u₁ + sinh u₂ cosh u₂) = π c (2h + sinh u₁ + ρ sinh u₂).
  const areaNorm = 0.5 * c * (2 * h + sh1 + ratio * sh2)
  const waistInside = u2 >= 0
  const waistRadius = waistInside ? c : ratio
  const waistZ = waistInside ? zm : h
  const denom = sh1 + sh2
  const tangentHitZ = u2 > 1e-9 && Math.abs(denom) > 1e-12
    ? (1 - ratio + h * (sh2 - sh1)) / denom
    : zm
  const tangentHitR = u2 > 1e-9 && Math.abs(denom) > 1e-12
    ? (sh2 + ratio * sh1 - 2 * h * sh1 * sh2) / denom
    : c
  // Exact closed-form Jacobi shooting determinant ψ₀(u₂) for Lψ = −ψ'' − 2 sech²(u) ψ = 0.
  const th1 = Math.tanh(u1)
  const th2 = Math.tanh(u2)
  const jacobiDet = th1 + th2 - (u1 + u2) * th1 * th2
  return { c, u1, u2, h, zm, areaNorm, waistRadius, waistZ, waistInside, tangentHitR, tangentHitZ, jacobiDet }
}

/** Catenoid radius r(z) = c cosh((z − z_m) / c). */
export const catenoidRadius = (branch: CatenoidBranch, z: number) =>
  branch.c * Math.cosh((z - branch.zm) / branch.c)

/**
 * Exact principal curvatures κ₁, κ₂, mean curvature H = (κ₁ + κ₂)/2 and Gaussian curvature K = κ₁κ₂
 * at axial height z on a catenoid. Minimal surfaces satisfy H = 0 identically and K < 0 everywhere.
 */
export function catenoidCurvatures(branch: CatenoidBranch, z: number) {
  const u = (z - branch.zm) / branch.c
  const r = branch.c * Math.cosh(u)
  const rp = Math.sinh(u)
  const rpp = Math.cosh(u) / branch.c
  const root = Math.sqrt(1 + rp * rp)
  const k1 = -rpp / (root * root * root)
  const k2 = 1 / (r * root)
  return { k1, k2, mean: 0.5 * (k1 + k2), gaussian: k1 * k2 }
}

/** Solve coth(z₀) = z₀ by Newton's method. */
export function solveSymmetricZ0() {
  let z = 1.2
  for (let i = 0; i < 20; i++) {
    const sh = Math.sinh(z)
    const f = Math.cosh(z) / sh - z
    const df = -1 / (sh * sh) - 1
    const step = f / df
    z -= step
    if (Math.abs(step) < 1e-15) break
  }
  return z
}

const foldCache = new Map<string, CatenoidBranch>()

/**
 * Solve the exact fold bifurcation (Lindelöf conjugate point) u₁ + u₂ = coth u₁ + coth u₂
 * for ring ratio ρ ∈ (0, 1] by bisection followed by Newton polishing.
 */
export function solveFold(ratio = 1): CatenoidBranch {
  const key = ratio.toFixed(8)
  const hit = foldCache.get(key)
  if (hit) return hit
  if (Math.abs(ratio - 1) < 1e-14) {
    const fold = catenoidFromU2(1, solveSymmetricZ0())
    foldCache.set(key, fold)
    return fold
  }
  const g = (u2: number) => {
    const ch2 = Math.cosh(u2)
    const u1 = Math.acosh(Math.max(1, ch2 / ratio))
    return u1 + u2 - 1 / Math.tanh(u1) - 1 / Math.tanh(u2)
  }
  let lo = 1e-5
  let hi = 8
  while (g(hi) < 0) hi *= 2
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (g(mid) < 0) lo = mid
    else hi = mid
  }
  // Newton polish using exact derivative of g(u₂).
  let u2 = 0.5 * (lo + hi)
  for (let i = 0; i < 10; i++) {
    const ch2 = Math.cosh(u2)
    const sh2 = Math.sinh(u2)
    const u1 = Math.acosh(Math.max(1, ch2 / ratio))
    const sh1 = Math.sinh(u1)
    const du1 = sh2 / (ratio * sh1)
    const f = u1 + u2 - Math.cosh(u1) / sh1 - ch2 / sh2
    const df = du1 * (1 + 1 / (sh1 * sh1)) + (1 + 1 / (sh2 * sh2))
    const step = f / df
    u2 -= step
    if (Math.abs(step) < 1e-15) break
  }
  const fold = catenoidFromU2(ratio, u2)
  if (foldCache.size > 64) foldCache.clear()
  foldCache.set(key, fold)
  return fold
}

/** Exact derivative dh/du₂ along the catenoid family for Newton polishing. */
function dhDu2(ratio: number, u2: number) {
  const ch2 = Math.cosh(u2)
  const sh2 = Math.sinh(u2)
  const u1 = Math.acosh(Math.max(1, ch2 / ratio))
  const sh1 = Math.sinh(u1)
  const du1 = sh1 > 1e-12 ? sh2 / (ratio * sh1) : 1
  return 0.5 * (ratio / ch2) * (du1 + 1 - (u1 + u2) * Math.tanh(u2))
}

/** Solve h(u₂) = target on a monotonic bracket [lo, hi] by bisection plus safeguarded Newton. */
function solveU2OnBracket(ratio: number, targetH: number, loInit: number, hiInit: number, increasing: boolean) {
  let lo = loInit
  let hi = hiInit
  for (let i = 0; i < 70; i++) {
    const mid = 0.5 * (lo + hi)
    const val = catenoidFromU2(ratio, mid).h - targetH
    if ((increasing && val < 0) || (!increasing && val > 0)) lo = mid
    else hi = mid
  }
  let u2 = 0.5 * (lo + hi)
  for (let i = 0; i < 8; i++) {
    const f = catenoidFromU2(ratio, u2).h - targetH
    const df = dhDu2(ratio, u2)
    if (Math.abs(df) < 1e-13) break
    const next = u2 - f / df
    if (next <= lo || next >= hi) break
    u2 = next
    if (Math.abs(f) < 1e-15) break
  }
  return catenoidFromU2(ratio, u2)
}

const goldschmidtHCache = new Map<string, number>()

/**
 * Solve for the Goldschmidt equal-area crossover h_g(ρ), where the outer stable catenoid's area
 * equals the area of two flat discs a_G(ρ) = (1 + ρ²) / 2.
 */
export function solveGoldschmidtCrossover(ratio = 1): number {
  const key = ratio.toFixed(8)
  const hit = goldschmidtHCache.get(key)
  if (hit !== undefined) return hit
  const fold = solveFold(ratio)
  const target = goldschmidtAreaNorm(ratio)
  let lo = Math.abs(ratio - 1) < 1e-14 ? 0 : -12
  let hi = fold.u2
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (catenoidFromU2(ratio, mid).areaNorm < target) lo = mid
    else hi = mid
  }
  const hg = catenoidFromU2(ratio, 0.5 * (lo + hi)).h
  if (goldschmidtHCache.size > 64) goldschmidtHCache.clear()
  goldschmidtHCache.set(key, hg)
  return hg
}

/**
 * Solve both catenoid branches (outer stable c₊ and inner unstable c₋) at half-separation h and
 * ring radius ratio ρ = R₂/R₁. Returns `exists: false` past the fold catastrophe h > h_c(ρ).
 */
export function solveBranches(h: number, ratio = 1): BranchSolution {
  const fold = solveFold(ratio)
  const goldschmidtH = solveGoldschmidtCrossover(ratio)
  const aGold = goldschmidtAreaNorm(ratio)
  if (h > fold.h + 1e-12) {
    return {
      h, ratio, exists: false, fold, goldschmidtH, goldschmidtAreaNorm: aGold,
      stable: null, unstable: null, barrierNorm: 0, regime: 'snapped',
    }
  }
  if (h >= fold.h - 1e-12) {
    return {
      h, ratio, exists: true, fold, goldschmidtH, goldschmidtAreaNorm: aGold,
      stable: fold, unstable: fold, barrierNorm: 0, regime: 'metastable',
    }
  }
  const stableLo = Math.abs(ratio - 1) < 1e-14 ? 0 : -40
  const stable = solveU2OnBracket(ratio, h, stableLo, fold.u2, true)
  let unstableHi = Math.max(fold.u2 + 2, 12)
  while (catenoidFromU2(ratio, unstableHi).h > h && unstableHi < 80) unstableHi *= 1.5
  const unstable = solveU2OnBracket(ratio, h, fold.u2, unstableHi, false)
  const barrierNorm = Math.max(0, unstable.areaNorm - stable.areaNorm)
  const regime: FilmRegime = stable.areaNorm > aGold ? 'metastable' : 'stable'
  return {
    h, ratio, exists: true, fold, goldschmidtH, goldschmidtAreaNorm: aGold,
    stable, unstable, barrierNorm, regime,
  }
}

/**
 * Lowest Dirichlet eigenvalue λ₀ of the catenoid second-variation (Jacobi / Pöschl–Teller)
 * operator Lψ = −ψ'' − 2 sech²(u) ψ = λ ψ on [−u₁, u₂], computed by RK4 Sturm shooting and
 * bisection. Positive on the stable branch, zero at the fold, negative on the unstable branch.
 */
export function lowestJacobiEigenvalue(branch: CatenoidBranch, steps = 160): number {
  const a = -branch.u1
  const b = branch.u2
  const span = b - a
  if (span <= 1e-12) return Infinity
  const du = span / steps

  // Integrate ψ'' = −(λ + 2 sech² u) ψ from a to b and count interior sign changes.
  const shoot = (lambda: number) => {
    let y = 0
    let dy = 1
    let zeros = 0
    const potential = (u: number) => {
      const ch = Math.cosh(u)
      return lambda + 2 / (ch * ch)
    }
    for (let i = 0; i < steps; i++) {
      const u0 = a + i * du
      const um = u0 + 0.5 * du
      const u1 = u0 + du
      const p0 = potential(u0)
      const pm = potential(um)
      const p1 = potential(u1)

      const k1y = dy
      const k1v = -p0 * y
      const k2y = dy + 0.5 * du * k1v
      const k2v = -pm * (y + 0.5 * du * k1y)
      const k3y = dy + 0.5 * du * k2v
      const k3v = -pm * (y + 0.5 * du * k2y)
      const k4y = dy + du * k3v
      const k4v = -p1 * (y + du * k3y)

      const nextY = y + (du / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
      const nextDy = dy + (du / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
      if (i > 0 && ((y > 0 && nextY <= 0) || (y < 0 && nextY >= 0))) zeros++
      y = nextY
      dy = nextDy
    }
    return { end: y, zeros }
  }

  // The Pöschl–Teller potential −2 sech² u has lower bound −1 on ℝ, so λ₀ > −1 always.
  let lo = -1.05
  let hi = (Math.PI / span) ** 2 + 0.5
  while (shoot(hi).zeros === 0 && shoot(hi).end > 0) hi = hi * 2 + 1
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi)
    const res = shoot(mid)
    if (res.zeros === 0 && res.end > 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/** Exact equal-ring bifurcation constants computed to double precision. */
export const SYMMETRIC_Z0 = solveSymmetricZ0()
export const SYMMETRIC_FOLD = solveFold(1)
export const SYMMETRIC_HC = SYMMETRIC_FOLD.h
export const SYMMETRIC_C_CRIT = SYMMETRIC_FOLD.c
export const SYMMETRIC_HG = solveGoldschmidtCrossover(1)

/** Normalised area A / (2π R₁²) of a parametric meridian [(r, z), ...] by trapezoidal quadrature. */
export function numericProfileAreaNorm(points: ProfilePoint[]): number {
  let sum = 0
  for (let i = 0; i < points.length - 1; i++) {
    const [r0, z0] = points[i]
    const [r1, z1] = points[i + 1]
    sum += 0.5 * (r0 + r1) * Math.hypot(r1 - r0, z1 - z0)
  }
  return sum
}

const curveCache = new Map<string, BranchCurves>()

/** Sample the complete lower stable and upper unstable area curves A/(2π R₁²) vs h/R₁ for the plate. */
export function branchCurves(ratio = 1, samples = 72): BranchCurves {
  const key = `${ratio.toFixed(6)}|${samples}`
  const hit = curveCache.get(key)
  if (hit) return hit
  const fold = solveFold(ratio)
  const goldschmidtH = solveGoldschmidtCrossover(ratio)
  const aGold = goldschmidtAreaNorm(ratio)
  const stable: CurvePoint[] = []
  const unstable: CurvePoint[] = []
  // Prepend the exact h → 0 flat-annulus limit (area (1 − ρ²)/2) for smooth curves at every ratio.
  const uStableMin = Math.abs(ratio - 1) < 1e-14 ? 0 : -4.2
  if (uStableMin < 0) stable.push({ h: 0, areaNorm: 0.5 * (1 - ratio * ratio), c: 0 })
  // Cluster samples near the fold (1 − (1 − t)²) so the beak cusp is resolved sharply.
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const s = 1 - (1 - t) * (1 - t)
    const u2 = uStableMin + (fold.u2 - uStableMin) * s
    const br = catenoidFromU2(ratio, u2)
    stable.push({ h: br.h, areaNorm: br.areaNorm, c: br.c })
  }
  // Unstable branch from the fold out to small h, ending at the exact Goldschmidt two-disc limit.
  const uUnstableMax = fold.u2 + 5.2
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const s = t * t
    const u2 = fold.u2 + (uUnstableMax - fold.u2) * s
    const br = catenoidFromU2(ratio, u2)
    unstable.push({ h: br.h, areaNorm: br.areaNorm, c: br.c })
  }
  unstable.push({ h: 0, areaNorm: aGold, c: 0 })
  const built: BranchCurves = { ratio, fold, goldschmidtH, goldschmidtAreaNorm: aGold, stable, unstable }
  if (curveCache.size > 32) curveCache.clear()
  curveCache.set(key, built)
  return built
}

/** Sample one catenoid branch into bottom (rim→waist) and top (waist→rim) meridian halves. */
function sampleBranchHalves(branch: CatenoidBranch, halfN: number): { bottom: ProfilePoint[]; top: ProfilePoint[] } {
  const uMid = branch.u2 > 0 ? 0 : 0.5 * (-branch.u1 + branch.u2)
  const bottom: ProfilePoint[] = []
  const top: ProfilePoint[] = []
  for (let i = 0; i <= halfN; i++) {
    const t = i / halfN
    const u = -branch.u1 + (uMid + branch.u1) * t
    bottom.push([branch.c * Math.cosh(u), branch.zm + branch.c * u])
  }
  for (let i = 0; i <= halfN; i++) {
    const t = i / halfN
    const u = uMid + (branch.u2 - uMid) * t
    top.push([branch.c * Math.cosh(u), branch.zm + branch.c * u])
  }
  return { bottom, top }
}

/** Sample the singular pinched double-funnel touching at (0, z_p), steep enough to lie below the saddle area. */
function samplePinchHalves(h: number, ratio: number, zp: number, exponent: number, halfN: number) {
  const bottom: ProfilePoint[] = []
  const top: ProfilePoint[] = []
  for (let i = 0; i <= halfN; i++) {
    const t = i / halfN // 0 at lower ring (1, −h), 1 at pinch (0, zp)
    bottom.push([1 - t, -h + (zp + h) * t ** exponent])
  }
  for (let i = 0; i <= halfN; i++) {
    const t = i / halfN // 0 at pinch (0, zp), 1 at upper ring (ρ, +h)
    top.push([ratio * t, h - (h - zp) * (1 - t) ** exponent])
  }
  return { bottom, top }
}

/** Sample two flat Goldschmidt discs at z = −h (radius 1) and z = +h (radius ρ). */
function sampleDiscHalves(h: number, ratio: number, halfN: number) {
  const bottom: ProfilePoint[] = []
  const top: ProfilePoint[] = []
  for (let i = 0; i <= halfN; i++) {
    const t = i / halfN
    bottom.push([1 - t, -h])
    top.push([ratio * t, h])
  }
  return { bottom, top }
}

function lerpHalves(
  a: { bottom: ProfilePoint[]; top: ProfilePoint[] },
  b: { bottom: ProfilePoint[]; top: ProfilePoint[] },
  s: number,
) {
  const bottom: ProfilePoint[] = a.bottom.map(([r0, z0], i) => [r0 + (b.bottom[i][0] - r0) * s, z0 + (b.bottom[i][1] - z0) * s])
  const top: ProfilePoint[] = a.top.map(([r0, z0], i) => [r0 + (b.top[i][0] - r0) * s, z0 + (b.top[i][1] - z0) * s])
  return { bottom, top }
}

/** High-accuracy composite Simpson area integral along a smooth meridian profile (even interval count). */
function simpsonHalfArea(pts: ProfilePoint[]): number {
  const n = pts.length - 1
  let sum = 0
  for (let i = 0; i < n; i += 2) {
    const [r0, z0] = pts[i]
    const [r1, z1] = pts[i + 1]
    const [r2, z2] = pts[i + 2]
    const ds0 = Math.hypot(r1 - r0, z1 - z0)
    const ds1 = Math.hypot(r2 - r1, z2 - z1)
    // Exact conic frustum area on each subsegment, summed over all segments.
    sum += 0.5 * (r0 + r1) * ds0 + 0.5 * (r1 + r2) * ds1
  }
  return sum
}

let frameCache: { key: string; state: FilmFrameState } | undefined

/**
 * Full cached state of the soap-film Lab for half-separation h/R₁, ring ratio ρ = R₂/R₁ and
 * timeline fraction τ ∈ [0, 1]. Shared by the 3D scene, numeric readouts and linked SVG plate.
 */
export function filmFrameState(h: number, ratio: number, fraction: number): FilmFrameState {
  const tau = clamp(fraction, 0, 1)
  const key = `${h.toFixed(6)}|${ratio.toFixed(6)}|${tau.toFixed(6)}`
  if (frameCache?.key === key) return frameCache.state

  const sol = solveBranches(h, ratio)
  const halfN = 16
  const quadN = 64

  if (!sol.exists || !sol.stable || !sol.unstable) {
    const discs = sampleDiscHalves(h, ratio, halfN)
    const state: FilmFrameState = {
      ...sol,
      fraction: tau,
      stage: 'discs',
      connected: false,
      bottomHalf: discs.bottom,
      topHalf: discs.top,
      activeWaistRadius: 0,
      activeWaistZ: 0,
      activeAreaNorm: sol.goldschmidtAreaNorm,
    }
    frameCache = { key, state }
    return state
  }

  const stable = sol.stable
  const unstable = sol.unstable
  // Adaptive funnel exponent so the pinched profile always drops below the unstable saddle area.
  const exponent = Math.max(6, Math.min(18, Math.round(2.4 / Math.max(0.05, unstable.c))))
  const zp = unstable.zm

  const buildHalves = (n: number) => {
    const sH = sampleBranchHalves(stable, n)
    const uH = sampleBranchHalves(unstable, n)
    const pH = samplePinchHalves(h, ratio, zp, exponent, n)
    const dH = sampleDiscHalves(h, ratio, n)
    if (tau <= STOP_SADDLE) return lerpHalves(sH, uH, smoothstep(tau / STOP_SADDLE))
    if (tau <= STOP_PINCH) return lerpHalves(uH, pH, smoothstep((tau - STOP_SADDLE) / (STOP_PINCH - STOP_SADDLE)))
    return lerpHalves(pH, dH, smoothstep((tau - STOP_PINCH) / (STOP_DISCS - STOP_PINCH)))
  }

  const drawHalves = buildHalves(halfN)
  const quadHalves = buildHalves(quadN)

  let stage: TimelineStage
  if (tau <= 1e-6) stage = 'equilibrium'
  else if (Math.abs(tau - STOP_SADDLE) <= 1e-6) stage = 'saddle'
  else if (tau < STOP_SADDLE) stage = 'climbing'
  else if (Math.abs(tau - STOP_PINCH) <= 1e-6) stage = 'pinched'
  else if (tau < STOP_PINCH) stage = 'pinching'
  else if (tau >= 1 - 1e-6) stage = 'discs'
  else stage = 'recoiling'

  const connected = tau < STOP_PINCH - 1e-6
  let activeWaistRadius = 0
  let activeWaistZ = zp
  if (connected) {
    let bestR = Infinity
    let bestZ = 0
    for (const [r, z] of [...drawHalves.bottom, ...drawHalves.top]) {
      if (r < bestR) {
        bestR = r
        bestZ = z
      }
    }
    activeWaistRadius = bestR
    activeWaistZ = bestZ
  }

  let activeAreaNorm: number
  if (stage === 'equilibrium') activeAreaNorm = stable.areaNorm
  else if (stage === 'saddle') activeAreaNorm = unstable.areaNorm
  else if (stage === 'discs') activeAreaNorm = sol.goldschmidtAreaNorm
  else activeAreaNorm = simpsonHalfArea(quadHalves.bottom) + simpsonHalfArea(quadHalves.top)

  const state: FilmFrameState = {
    ...sol,
    fraction: tau,
    stage,
    connected,
    bottomHalf: drawHalves.bottom,
    topHalf: drawHalves.top,
    activeWaistRadius,
    activeWaistZ,
    activeAreaNorm,
  }
  frameCache = { key, state }
  return state
}
