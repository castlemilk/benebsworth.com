/**
 * Exact fields of an oscillating Hertzian (point) electric dipole in vacuum, and the moment its
 * electric field lines pinch off and leave as closed loops.
 *
 * Conventions.
 * - The dipole sits at the origin with moment p(t) = p₀ cos(ωt) along +ẑ. The charge on the upper
 *   end is q(t) = (p₀ / dl) cos(ωt), so the current in the element is I(t) = dq/dt = −I₀ sin(ωt)
 *   with I₀ = ω p₀ / dl the peak current. Texts that start from I(t) = I₀ cos(ωt) instead are a
 *   quarter period later: add 90° to every phase quoted here.
 * - Spherical coordinates (r, θ, φ) with θ measured from +ẑ. Dimensionless radius ρ = k r with
 *   k = ω / c = 2π / λ, dimensionless time τ = ω t, retarded phase ψ = ρ − τ.
 * - E is in units of E₀ = k³ p₀ / (4π ε₀) = Z₀ I₀ dl k² / (4π); H is in units of E₀ / Z₀, so a
 *   plane wave has |e| = |h|. With those units, away from the origin,
 *     e_r = 2 cos θ [cos ψ / ρ³ + sin ψ / ρ²]
 *     e_θ = sin θ [cos ψ / ρ³ + sin ψ / ρ² − cos ψ / ρ]
 *     h_φ = −sin θ [cos ψ / ρ − sin ψ / ρ²]
 *   which satisfy ∇ × e = −∂h/∂τ and ∇ × h = ∂e/∂τ exactly (checked numerically in the tests).
 * - Because ∇ · e = 0 and the field is axisymmetric, the lines of e in a meridional plane are the
 *   contours of the Stokes stream function
 *     Ψ(ρ, θ, τ) = sin²θ · g(ρ, τ),   g(ρ, τ) = cos(ρ − τ) / ρ + sin(ρ − τ),
 *   with e_r = (1 / (ρ² sin θ)) ∂Ψ/∂θ and e_θ = −(1 / (ρ sin θ)) ∂Ψ/∂ρ. 2πΨ is the electric flux
 *   (in units of E₀ / k²) through the spherical cap bounded by the circle (ρ, θ), so contours at
 *   equal steps of Ψ carry equal flux between neighbours.
 * - Critical points of Ψ sit on the equator θ = π/2 where ∂g/∂ρ = 0, which is e = 0. There
 *   tan ψ = ρ − 1/ρ, so they exist at phase τ = q(ρ) (mod π) with q(ρ) = ρ − arctan(ρ − 1/ρ), and
 *   carry |Ψ| = ρ² / √(ρ⁴ − ρ² + 1). q has its minimum at ρ = √2, so a null ring (X-point) and a
 *   loop centre (O-point) are born together there at τ* = √2 − arctan(1/√2).
 * - Z₀ = μ₀ c = 376.730 Ω. The familiar 80π² = 789.6 in the radiation resistance uses Z₀ ≈ 120π.
 */

/** Impedance of free space μ₀c in ohms (CODATA; 376.730313… Ω). */
export const Z0 = 376.730313668
export const TAU = 2 * Math.PI
const HALF_PI = Math.PI / 2

/** Radius ρ = kr at which the first null ring forms. */
export const RHO_PINCH = Math.SQRT2
/** Phase τ = ωt (mod π) after the dipole-moment peak at which the first null ring forms. */
export const TAU_PINCH = Math.SQRT2 - Math.atan(Math.SQRT1_2)
/** Stream-function level |Ψ| of the first line to pinch; lines above it never detach. */
export const PSI_PINCH = 2 / Math.sqrt(3)
/** Contour levels span (0, LEVEL_SPAN) in equal steps. */
export const LEVEL_SPAN = 1.5
/** Display windows, as ρ = kr: 0.75 λ for the near view and 2.25 λ for the far view. */
export const VIEW_RADIUS = [1.5 * Math.PI, 4.5 * Math.PI] as const
/** Innermost radius used when tracing a line into the point dipole. */
export const RHO_CORE = 0.04

export type DipoleParams = { radius: number; levels: number; view: number }

/** g(ρ, τ): the stream function on the equator, Ψ(ρ, π/2, τ). */
export const equatorialFlux = (rho: number, tau: number) => Math.cos(rho - tau) / rho + Math.sin(rho - tau)

/** ∂g/∂ρ = −e_θ on the equator. */
export function equatorialSlope(rho: number, tau: number) {
  const psi = rho - tau
  return Math.cos(psi) * (1 - 1 / (rho * rho)) - Math.sin(psi) / rho
}

export const streamFunction = (rho: number, theta: number, tau: number) =>
  Math.sin(theta) ** 2 * equatorialFlux(rho, tau)

/** Exact instantaneous field components in units of E₀ (e) and E₀/Z₀ (h). */
export function fieldAt(rho: number, theta: number, tau: number) {
  const psi = rho - tau
  const c = Math.cos(psi)
  const s = Math.sin(psi)
  const r2 = rho * rho
  const near = c / (r2 * rho) + s / r2
  return {
    er: 2 * Math.cos(theta) * near,
    etheta: Math.sin(theta) * (near - c / rho),
    hphi: -Math.sin(theta) * (c / rho - s / r2),
  }
}

/** Phase q(ρ) (mod π) at which the equator carries a critical point at radius ρ. */
export const criticalPhase = (rho: number) => rho - Math.atan(rho - 1 / rho)
/** |Ψ| at an equatorial critical point of radius ρ. */
export const criticalFlux = (rho: number) => (rho * rho) / Math.sqrt(rho ** 4 - rho * rho + 1)
/** Phase h(ρ) (mod π) at which the sphere of radius ρ is a zero of Ψ. */
export const shellPhase = (rho: number) => rho + Math.atan(1 / rho)

/** Radial speed of an equatorial critical point, in units of c (negative means inward). */
export const criticalSpeed = (rho: number) => (rho ** 4 - rho * rho + 1) / (rho ** 4 - 2 * rho * rho)
/** Radial speed of a Ψ = 0 sphere, in units of c. */
export const shellSpeed = (rho: number) => 1 + 1 / (rho * rho)

function bisect(fn: (x: number) => number, lo: number, hi: number, iterations = 56) {
  let a = lo
  let b = hi
  let fa = fn(a)
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (a + b)
    const fm = fn(mid)
    if ((fm < 0) === (fa < 0)) {
      a = mid
      fa = fm
    } else b = mid
  }
  return 0.5 * (a + b)
}

/** Split τ into the half-cycle phase τ_h in [0, π) and the sign σ with g(ρ, τ) = σ g(ρ, τ_h). */
export function halfCycle(tau: number) {
  // Leave an in-range phase untouched: wrapping costs a bit, and the pinch-off root is ill-conditioned in τ.
  const wrapped = tau >= 0 && tau < TAU ? tau : ((tau % TAU) + TAU) % TAU
  const second = wrapped >= Math.PI
  return { tauH: second ? wrapped - Math.PI : wrapped, sign: second ? -1 : 1 }
}

const PINCH_SLACK = 1e-9

/** The null ring (X-point) on the equator, present for τ_h in [τ*, π/2). */
export function nullRing(tau: number): { rho: number; psi: number } | null {
  const { tauH, sign } = halfCycle(tau)
  if (tauH < TAU_PINCH - PINCH_SLACK || tauH >= HALF_PI) return null
  const target = Math.max(tauH, TAU_PINCH)
  // q falls from π/2 at ρ = 0 to τ* at ρ = √2.
  const rho = target <= TAU_PINCH ? RHO_PINCH : bisect(r => criticalPhase(r) - target, 1e-9, RHO_PINCH)
  return { rho, psi: sign * criticalFlux(rho) }
}

/** Radius of the loop centre whose critical phase q(ρ) equals target (≥ τ*), on the branch ρ ≥ √2. */
function centreRadius(target: number) {
  // q rises from τ* at ρ = √2 and stays above ρ − π/2.
  return target <= TAU_PINCH ? RHO_PINCH : bisect(r => criticalPhase(r) - target, RHO_PINCH, target + HALF_PI + 1)
}

/** Loop centres (O-points) on the equator out to rhoMax, innermost first. */
export function loopCentres(tau: number, rhoMax: number): { rho: number; psi: number }[] {
  const { tauH, sign } = halfCycle(tau)
  const out: { rho: number; psi: number }[] = []
  for (let m = tauH >= TAU_PINCH - PINCH_SLACK ? 0 : 1; ; m++) {
    const rho = centreRadius(Math.max(tauH + m * Math.PI, TAU_PINCH))
    if (rho > rhoMax) break
    out.push({ rho, psi: sign * (m % 2 === 0 ? 1 : -1) * criticalFlux(rho) })
  }
  return out
}

/** Radii of the Ψ = 0 spheres out to rhoMax, innermost first. */
export function zeroShells(tau: number, rhoMax: number): number[] {
  const { tauH } = halfCycle(tau)
  const out: number[] = []
  for (let n = 0; ; n++) {
    const target = tauH + n * Math.PI
    if (target <= HALF_PI + 1e-12) continue
    const rho = bisect(r => shellPhase(r) - target, 1e-9, target)
    if (rho > rhoMax) break
    out.push(rho)
  }
  return out
}

/** Where and when the line of level |Ψ| = level pinches off (first half cycle), or null if it never does. */
export function detachment(level: number): { rho: number; tau: number } | null {
  const s = Math.abs(level)
  if (s <= 0 || s > PSI_PINCH) return null
  const s2 = s * s
  const rho2 = Math.abs(1 - s2) < 1e-12 ? 1 : (s * (Math.sqrt(Math.max(0, 4 - 3 * s2)) - s)) / (2 * (1 - s2))
  const rho = Math.sqrt(rho2)
  return { rho, tau: criticalPhase(rho) }
}

/** Where and when a detached loop of level 1 < |Ψ| ≤ 2/√3 shrinks onto its centre and vanishes. */
export function loopCollapse(level: number): { rho: number; tau: number } | null {
  const s = Math.abs(level)
  if (s <= 1 || s > PSI_PINCH) return null
  const s2 = s * s
  const rho = Math.sqrt((s * (s + Math.sqrt(Math.max(0, 4 - 3 * s2)))) / (2 * (s2 - 1)))
  return { rho, tau: criticalPhase(rho) }
}

/** Contour levels for a given count: (j − ½) · LEVEL_SPAN / count, j = 1 … count. */
export function contourLevels(count: number): number[] {
  const n = Math.max(1, Math.round(count))
  return Array.from({ length: n }, (_, j) => ((j + 0.5) * LEVEL_SPAN) / n)
}

export type FieldLoop = {
  /** Signed Ψ on this line. */
  level: number
  /** The line runs into the dipole at the origin. */
  attached: boolean
  /** The line closes inside the window (its outer end is an equator crossing). */
  closed: boolean
  /** Equator crossing radii ρ (inner is 0 for an attached line; outer is rhoMax if clipped). */
  inner: number
  outer: number
  /** Upper half (0 ≤ θ ≤ π/2) from the inner end to the outer end, as (ρ sin θ, ρ cos θ). */
  upper: [number, number][]
}

function sampleUpper(
  absLevel: number,
  sign: number,
  tau: number,
  a: number,
  b: number,
  rhoMax: number,
  fromOrigin: boolean,
): [number, number][] {
  // Tall outer loops need as many points as wide inner ones.
  const count = Math.round(Math.min(48, 16 + (60 * (b - a) + 16 * b) / rhoMax))
  const out: [number, number][] = fromOrigin ? [[0, 0]] : []
  for (let i = 0; i <= count; i++) {
    const rho = a + ((b - a) * (1 - Math.cos((Math.PI * i) / count))) / 2
    const ratio = Math.min(1, Math.max(0, absLevel / (sign * equatorialFlux(rho, tau))))
    const sinTheta = Math.sqrt(ratio)
    out.push([rho * sinTheta, rho * Math.sqrt(1 - ratio)])
  }
  return out
}

/**
 * Trace every piece of the contours Ψ = ±level for each level. On a contour sin²θ = Ψ / g(ρ, τ),
 * so each piece is a graph over an interval of ρ on which g / Ψ ≥ 1.
 */
export function traceField(levels: readonly number[], tau: number, rhoMax: number, gridSteps = 240): FieldLoop[] {
  const h = (rhoMax - RHO_CORE) / gridSteps
  const grid = Array.from({ length: gridSteps + 1 }, (_, i) => equatorialFlux(RHO_CORE + i * h, tau))
  const loops: FieldLoop[] = []
  for (const sign of [1, -1]) {
    for (const level of levels) {
      const f = (rho: number) => sign * equatorialFlux(rho, tau) - level
      let start: number | null = sign * grid[0] >= level ? RHO_CORE : null
      const attachedStart = start !== null
      for (let i = 0; i < gridSteps; i++) {
        const fa = sign * grid[i] - level
        const fb = sign * grid[i + 1] - level
        if (fa < 0 === fb < 0) continue
        const root = bisect(f, RHO_CORE + i * h, RHO_CORE + (i + 1) * h, 30)
        if (start === null) start = root
        else {
          const attached = attachedStart && start === RHO_CORE
          loops.push({
            level: sign * level, attached, closed: true, inner: attached ? 0 : start, outer: root,
            upper: sampleUpper(level, sign, tau, start, root, rhoMax, attached),
          })
          start = null
        }
      }
      if (start !== null) {
        const attached = attachedStart && start === RHO_CORE
        loops.push({
          level: sign * level, attached, closed: false, inner: attached ? 0 : start, outer: rhoMax,
          upper: sampleUpper(level, sign, tau, start, rhoMax, rhoMax, attached),
        })
      }
    }
  }
  return loops
}

export type Separatrix = {
  /** Signed Ψ on the separatrix (the value at the null ring). */
  level: number
  nullRho: number
  /** Outer equator crossing of the lobe that is about to leave. */
  outerRho: number
  /** Upper halves of the lobe still attached to the dipole and of the lobe about to leave. */
  innerLobe: [number, number][]
  outerLobe: [number, number][]
}

/** The figure-of-eight contour through the null ring, or null when there is no null ring. */
export function separatrix(tau: number, rhoMax: number): Separatrix | null {
  const ring = nullRing(tau)
  if (!ring) return null
  const { tauH, sign } = halfCycle(tau)
  const level = Math.abs(ring.psi)
  const centre = centreRadius(Math.max(tauH, TAU_PINCH))
  // Ψ on the equator falls from its maximum at the centre to zero at the first shell beyond it.
  const shell = bisect(r => shellPhase(r) - (tauH + Math.PI), 1e-9, tauH + Math.PI)
  // At the instant of birth the leaving lobe has no size: centre and null ring coincide.
  const excess = (r: number) => sign * equatorialFlux(r, tau) - level
  const outerRho = centre >= shell || excess(centre) <= 1e-12 ? centre : bisect(excess, centre, shell)
  const inner = sampleUpper(level, sign, tau, Math.min(RHO_CORE, ring.rho), ring.rho, rhoMax, true)
  const outer = sampleUpper(level, sign, tau, ring.rho, Math.max(ring.rho, outerRho), rhoMax, false)
  return { level: ring.psi, nullRho: ring.rho, outerRho, innerLobe: inner, outerLobe: outer }
}

/** Magnitudes of the three terms of e_θ on the equator, in units of E₀. They are equal at ρ = 1. */
export const termMagnitudes = (rho: number) => ({ static: 1 / rho ** 3, induction: 1 / rho ** 2, radiation: 1 / rho })

/** |E_θ / H_φ| in ohms: the wave impedance of the dipole field at radius ρ. */
export const waveImpedance = (rho: number) =>
  (Z0 * Math.sqrt(rho ** 4 - rho * rho + 1)) / (rho * Math.sqrt(1 + rho * rho))

/** |Im| / Re of the complex Poynting flux through the sphere of radius ρ: reactive over radiated power. */
export const reactiveRatio = (rho: number) => 1 / rho ** 3

/** Radiation resistance per (dl/λ)², in ohms: (2π/3) Z₀. */
export const RADIATION_RESISTANCE_COEFFICIENT = ((2 * Math.PI) / 3) * Z0
export const radiationResistance = (dlOverLambda: number) => RADIATION_RESISTANCE_COEFFICIENT * dlOverLambda ** 2
/**
 * A practical short dipole of length l has a current that tapers linearly to zero at the ends, so
 * its moment is half that of a uniform element and its radiation resistance a quarter: (π/6) Z₀ (l/λ)².
 */
export const SHORT_DIPOLE_RESISTANCE_COEFFICIENT = RADIATION_RESISTANCE_COEFFICIENT / 4
/** Time-averaged radiated power in watts for peak current I₀ (amperes): (π/3) Z₀ I₀² (dl/λ)². */
export const radiatedPower = (peakCurrent: number, dlOverLambda: number) =>
  (Math.PI / 3) * Z0 * peakCurrent ** 2 * dlOverLambda ** 2

/** Normalised power pattern U(θ)/U_max = sin²θ. */
export const powerPattern = (theta: number) => Math.sin(theta) ** 2
export const DIRECTIVITY = 1.5
export const DIRECTIVITY_DBI = 10 * Math.log10(DIRECTIVITY)
export const HALF_POWER_BEAMWIDTH_DEG = 90
/** Fraction of the radiated power that leaves inside the half-power belt 45° ≤ θ ≤ 135°: 5√2/8. */
export const HALF_POWER_BELT_FRACTION = (5 * Math.SQRT2) / 8

export type DipoleSummary = {
  tau: number
  phaseDeg: number
  /** p(t)/p₀ = cos ωt. */
  moment: number
  viewRadius: number
  levels: number[]
  nullRing: { rho: number; psi: number; wavelengths: number } | null
  /** Phase in degrees, in [0°, 360°), at which the next null ring forms. */
  nextPinchDeg: number
  centres: { rho: number; psi: number }[]
  shells: number[]
  /** Drawn levels that currently have a free loop around the innermost loop centre. */
  freedLevels: number
  observation: {
    rho: number
    wavelengths: number
    /** 1/r³ : 1/r² : 1/r term magnitudes relative to the 1/r term. */
    ratios: [number, number, number]
    impedance: number
    reactive: number
  }
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

/** Everything the readouts and the plate need at one instant; cheap (no contour tracing). */
export function dipoleSummary(params: DipoleParams, fraction: number): DipoleSummary {
  const tau = clamp(fraction, 0, 1) * TAU
  const view = Math.round(params.view) === 1 ? 1 : 0
  const viewRadius = VIEW_RADIUS[view]
  const levels = contourLevels(params.levels)
  const ring = nullRing(tau)
  const centres = loopCentres(tau, viewRadius)
  const phaseDeg = (tau * 180) / Math.PI
  const pinchDeg = (TAU_PINCH * 180) / Math.PI
  // The following period repeats this one, so past the second pinch the next is at τ* again.
  const nextPinchDeg = phaseDeg > pinchDeg && phaseDeg <= 180 + pinchDeg ? 180 + pinchDeg : pinchDeg
  // Around the innermost loop centre, free loops carry |Ψ| between the null-ring value (0 if none) and the centre value.
  const lo = ring ? Math.abs(ring.psi) : 0
  const hi = centres.length ? Math.abs(centres[0].psi) : 0
  const freedLevels = levels.filter(level => level > lo && level < hi).length
  const rho = params.radius
  return {
    tau,
    phaseDeg,
    moment: Math.cos(tau),
    viewRadius,
    levels,
    nullRing: ring ? { ...ring, wavelengths: ring.rho / TAU } : null,
    nextPinchDeg,
    centres: centres.map(centre => ({ rho: centre.rho, psi: centre.psi })),
    shells: zeroShells(tau, viewRadius),
    freedLevels,
    observation: {
      rho,
      wavelengths: rho / TAU,
      ratios: [1 / (rho * rho), 1 / rho, 1],
      impedance: waveImpedance(rho),
      reactive: reactiveRatio(rho),
    },
  }
}
