/**
 * Timelike geodesics in the equatorial plane of the Schwarzschild geometry (G = c = M = 1).
 *
 * Conventions.
 * - Geometrised units G = c = 1 with the hole's mass M = 1. Radii are in units of
 *   M = G M_phys / c², proper time τ and coordinate time t in units of G M_phys / c³.
 *   The Schwarzschild radius is 2M, so the ISCO at 6M is three Schwarzschild radii.
 * - Schwarzschild coordinates (t, r, θ, φ), signature (−, +, +, +), motion in θ = π/2.
 *   r is the areal radius: a circle at r has circumference 2πr.
 * - Per unit rest mass, the conserved energy is E = (1 − 2/r) dt/dτ and the conserved angular
 *   momentum is L = r² dφ/dτ (units of M). L > 0 is prograde, φ increasing.
 * - Radial equation: (dr/dτ)² = E² − V²(r), V²(r) = (1 − 2/r)(1 + L²/r²).
 *   Equivalently ½(dr/dτ)² + U(r) = (E² − 1)/2 with U(r) = −1/r + L²/(2r²) − L²/r³, which is
 *   the Newtonian effective potential −1/r + L²/(2r²) plus one extra attractive term −L²/r³.
 * - Circular orbits solve dV²/dr = 0: r² − L² r + 3L² = 0, r = (L²/2)(1 ± √(1 − 12/L²)).
 *   The + root is stable, the − root unstable. They merge at L = √12, r = 6 (the ISCO).
 * - The orbit is integrated in the relativistic Binet form with u = 1/r:
 *     d²u/dφ² = 1/L² − u + 3u²,   dτ/dφ = 1/(L u²),
 *   by fourth-order Runge-Kutta at a fixed step in φ. Release is from rest in r (du/dφ = 0).
 * - Flamm's paraboloid z(r) = √(8(r − 2)) is the surface of revolution in flat space whose
 *   intrinsic geometry equals that of the equatorial slice t = const. It is a picture of
 *   space, not a potential well, and it exists only for r ≥ 2.
 */

export const TAU = 2 * Math.PI

/** Event horizon, photon sphere, marginally bound orbit and ISCO, in M. */
export const R_HORIZON = 2
export const R_PHOTON = 3
export const R_MARGINALLY_BOUND = 4
export const R_ISCO = 6

/** Angular momentum per unit mass at the ISCO, √12 M, below which no circular orbit exists. */
export const L_ISCO = Math.sqrt(12)
/** Energy per unit rest mass at the ISCO, √(8/9). */
export const E_ISCO = Math.sqrt(8 / 9)
/** Rest-mass fraction released by matter that spirals from rest at infinity to the ISCO. */
export const ISCO_BINDING_FRACTION = 1 - E_ISCO
/** Angular momentum of the marginally bound circular orbit (E = 1, r = 4). */
export const L_MARGINALLY_BOUND = 4
/** Critical impact parameter of the photon sphere, √27 M. */
export const PHOTON_CRITICAL_IMPACT = Math.sqrt(27)

/** Outer edge of the drawn Flamm sheet, in M. */
export const SHEET_RADIUS = 20
/** A path counts as leaving the sheet only once it is clearly past the rim (guards an apoapsis at the rim itself). */
const SHEET_EXIT = SHEET_RADIUS * (1 + 1e-6)
/** Most revolutions integrated for one drawn path. */
export const MAX_TURNS = 12
/** Radial periods drawn for a bound orbit, fewer when they would exceed BOUND_TURNS_BUDGET revolutions. */
export const RADIAL_PERIODS_DRAWN = 3
export const BOUND_TURNS_BUDGET = 7
/** Revolutions drawn for a circular orbit. */
export const CIRCULAR_TURNS_DRAWN = 3

/** Runge-Kutta step in φ and the stride at which samples are kept (3° per kept sample). */
const STEPS_PER_TURN = 720
const SAMPLE_STRIDE = 6
const CIRCULAR_TOLERANCE = 1e-12

// SI and astronomical constants for the worked examples.
/** Speed of light, m/s (exact). */
export const SPEED_OF_LIGHT = 299792458
/** Heliocentric gravitational constant G M_sun, m³/s² (IAU 2015 nominal value). */
export const GM_SUN = 1.3271244e20
/** Solar mass in seconds, G M_sun / c³. */
export const SOLAR_MASS_SECONDS = GM_SUN / SPEED_OF_LIGHT ** 3
/** Solar mass in metres, G M_sun / c². */
export const SOLAR_MASS_METRES = GM_SUN / SPEED_OF_LIGHT ** 2
/** Mercury: semi-major axis (m), eccentricity and sidereal period (days). */
export const MERCURY = { semiMajorAxisM: 5.790905e10, eccentricity: 0.20563, periodDays: 87.9691 } as const
export const DAYS_PER_JULIAN_CENTURY = 36525
/** Atomic masses in unified mass units, for the fusion comparison. */
export const HYDROGEN_1_MASS_U = 1.00782503
export const HELIUM_4_MASS_U = 4.00260325

// ---------------------------------------------------------------------------------------------
// Effective potential
// ---------------------------------------------------------------------------------------------

/** V²(r) = (1 − 2/r)(1 + L²/r²): the square of the energy at which dr/dτ = 0. */
export const effectivePotentialSq = (r: number, L: number) => (1 - 2 / r) * (1 + (L * L) / (r * r))

/** dV²/dr = 2/r² − 2L²/r³ + 6L²/r⁴. Positive means the particle is pulled inward. */
export const potentialSlope = (r: number, L: number) => 2 / (r * r) - (2 * L * L) / r ** 3 + (6 * L * L) / r ** 4

/** d²V²/dr² = −4/r³ + 6L²/r⁴ − 24L²/r⁵. Positive at a circular orbit means it is stable. */
export const potentialCurvature = (r: number, L: number) => -4 / r ** 3 + (6 * L * L) / r ** 4 - (24 * L * L) / r ** 5

/** Relativistic potential in Newtonian form, U = (V² − 1)/2 = −1/r + L²/(2r²) − L²/r³. */
export const relativisticPotential = (r: number, L: number) => -1 / r + (L * L) / (2 * r * r) - (L * L) / r ** 3

/** Newtonian effective potential per unit mass for the same L, −1/r + L²/(2r²). */
export const newtonianPotential = (r: number, L: number) => -1 / r + (L * L) / (2 * r * r)

/** Null-geodesic potential (1 − 2/r)/r², whose single maximum 1/27 at r = 3 is the photon sphere. */
export const photonPotential = (r: number) => (1 - 2 / r) / (r * r)

// ---------------------------------------------------------------------------------------------
// Circular orbits
// ---------------------------------------------------------------------------------------------

export type CircularRadii = { stable: number; unstable: number }

/** Stable and unstable circular radii for angular momentum L, or null when L < √12. */
export function circularRadii(L: number): CircularRadii | null {
  const l2 = L * L
  const disc = 1 - 12 / l2
  // √12 squared is not exactly 12 in floating point: treat a rounding-sized deficit as zero.
  if (disc < -1e-12) return null
  const root = Math.sqrt(Math.max(0, disc))
  return { stable: (l2 / 2) * (1 + root), unstable: (l2 / 2) * (1 - root) }
}

/** Angular momentum of the circular orbit at r > 3: L = r/√(r − 3). Minimum √12 at r = 6. */
export const circularAngularMomentum = (r: number) => r / Math.sqrt(r - 3)

/** Energy of the circular orbit at r > 3: E = (r − 2)/√(r(r − 3)). Minimum √(8/9) at r = 6. */
export const circularEnergy = (r: number) => (r - 2) / Math.sqrt(r * (r - 3))

/** Newtonian circular orbit at r: L = √r, defined and stable at every radius. */
export const newtonianCircularAngularMomentum = (r: number) => Math.sqrt(r)

/** Orbital angular frequency dφ/dt seen from infinity, r^(−3/2) in M⁻¹ (Kepler's law holds in these coordinates). */
export const orbitalFrequency = (r: number) => r ** -1.5

/** Radial epicyclic frequency in coordinate time, √((1 − 6/r)/r³). Zero at the ISCO. */
export const radialEpicyclicFrequency = (r: number) => Math.sqrt(Math.max(0, 1 - 6 / r) / r ** 3)

/** Speed of a circular orbit measured by a static observer at the same radius, √(1/(r − 2)) in units of c. */
export const circularOrbitSpeed = (r: number) => Math.sqrt(1 / (r - 2))

/** Proper time for one revolution of the circular orbit at r, 2πr²/L. */
export const circularProperPeriod = (r: number) => (TAU * r * r) / circularAngularMomentum(r)

/** Coordinate time for one revolution of the circular orbit at r, 2πr^(3/2). */
export const circularCoordinatePeriod = (r: number) => TAU * r ** 1.5

/** Exponential growth rate (per unit proper time) of a radial perturbation of the unstable circular orbit at r. */
export function instabilityRate(r: number) {
  const curvature = potentialCurvature(r, circularAngularMomentum(r))
  return curvature < 0 ? Math.sqrt(-curvature / 2) : 0
}

// ---------------------------------------------------------------------------------------------
// Periapsis advance
// ---------------------------------------------------------------------------------------------

/** Periapsis advance per radial period of a nearly circular orbit at r, 2π(1/√(1 − 6/r) − 1) radians. */
export const nearCircularAdvance = (r: number) => TAU * (1 / Math.sqrt(1 - 6 / r) - 1)

/** First-order (weak-field) advance per radial period, 6π/p radians, p the semi-latus rectum in M. */
export const weakFieldAdvance = (p: number) => (6 * Math.PI) / p

/** Complete elliptic integral of the first kind K(m), parameter m = k² < 1, by the arithmetic-geometric mean. */
export function ellipticK(m: number) {
  let a = 1
  let b = Math.sqrt(1 - m)
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16 * a; i++) {
    const next = (a + b) / 2
    b = Math.sqrt(a * b)
    a = next
  }
  return Math.PI / (2 * a)
}

/**
 * Exact azimuth swept in one radial period of the bound orbit with semi-latus rectum p and
 * eccentricity e (r = p/(1 + e cos χ), Darwin 1959): 4 √(p/(p − 6 + 2e)) K(4e/(p − 6 + 2e)).
 * Bound orbits need p > 6 + 2e; the sweep diverges logarithmically on that separatrix.
 */
export function azimuthPerRadialPeriod(p: number, e: number) {
  const q = p - 6 + 2 * e
  return 4 * Math.sqrt(p / q) * ellipticK((4 * e) / q)
}

/** Exact periapsis advance per radial period, the sweep above minus one full turn. */
export const exactAdvance = (p: number, e: number) => azimuthPerRadialPeriod(p, e) - TAU

/** Energy and angular momentum of the bound orbit (p, e): E² = ((p − 2)² − 4e²)/(p(p − 3 − e²)), L² = p²/(p − 3 − e²). */
export function darwinConstants(p: number, e: number) {
  const d = p - 3 - e * e
  return { energy: Math.sqrt(((p - 2) ** 2 - 4 * e * e) / (p * d)), angularMomentum: p / Math.sqrt(d) }
}

// ---------------------------------------------------------------------------------------------
// The embedding
// ---------------------------------------------------------------------------------------------

/** Height of Flamm's paraboloid above its throat, z = √(8(r − 2)), for r ≥ 2. */
export const flammHeight = (r: number) => Math.sqrt(8 * Math.max(0, r - 2))

/** Proper radial distance from the horizon out to r along the slice t = const, in M. */
export function properDistanceFromHorizon(r: number) {
  const x = Math.sqrt(r / 2)
  return Math.sqrt(r * Math.max(0, r - 2)) + 2 * Math.log(x + Math.sqrt(Math.max(0, x * x - 1)))
}

// ---------------------------------------------------------------------------------------------
// Worked astronomical numbers
// ---------------------------------------------------------------------------------------------

/** Orbital frequency at the ISCO seen from infinity, in hertz, for a hole of the given mass in solar masses. */
export const iscoFrequencyHz = (solarMasses: number) =>
  orbitalFrequency(R_ISCO) / (TAU * solarMasses * SOLAR_MASS_SECONDS)

/** Weak-field perihelion advance of an orbit around the Sun, in arcseconds per Julian century. */
export function perihelionAdvanceArcsecPerCentury(semiMajorAxisM: number, eccentricity: number, periodDays: number) {
  const p = (semiMajorAxisM * (1 - eccentricity * eccentricity)) / SOLAR_MASS_METRES
  const perOrbitRad = weakFieldAdvance(p)
  const orbits = DAYS_PER_JULIAN_CENTURY / periodDays
  return (perOrbitRad * orbits * 180 * 3600) / Math.PI
}

/** Mercury's relativistic perihelion advance from its orbital elements. */
export const MERCURY_ADVANCE_ARCSEC = perihelionAdvanceArcsecPerCentury(
  MERCURY.semiMajorAxisM, MERCURY.eccentricity, MERCURY.periodDays,
)

/**
 * ISCO of a Kerr hole with spin a = J/M² (0 ≤ a < 1) in Boyer-Lindquist r, in M (Bardeen, Press
 * and Teukolsky 1972). Quoted in the essay's limits section: 6 M at a = 0, falling to M for a
 * prograde orbit and rising to 9 M for a retrograde one as a → 1.
 */
export function kerrIscoRadius(a: number, prograde: boolean) {
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a))
  const z2 = Math.sqrt(3 * a * a + z1 * z1)
  return 3 + z2 + (prograde ? -1 : 1) * Math.sqrt((3 - z1) * (3 + z1 + 2 * z2))
}

/** Rest-mass fraction released by fusing four hydrogen-1 atoms into one helium-4 atom. */
export const HYDROGEN_FUSION_FRACTION = (4 * HYDROGEN_1_MASS_U - HELIUM_4_MASS_U) / (4 * HYDROGEN_1_MASS_U)

// ---------------------------------------------------------------------------------------------
// Orbit classification from the release point
// ---------------------------------------------------------------------------------------------

export type OrbitKind =
  | 'circular-stable'
  | 'circular-isco'
  | 'circular-unstable'
  | 'bound'
  | 'plunge'
  | 'leaves-sheet'
  | 'escape'

export type OrbitClass = {
  kind: OrbitKind
  L: number
  r0: number
  /** Energy per unit rest mass, E = V(r0) because release is from rest in r. */
  energy: number
  /** Stable and unstable circular radii for this L, or null below √12. */
  circular: CircularRadii | null
  /** V at the top of the barrier (the unstable circular orbit), or null when there is no barrier. */
  barrierEnergy: number | null
  /** Innermost and outermost radius the orbit reaches. Infinity for an escape, 2 for a plunge. */
  rMin: number
  rMax: number
  /** Semi-latus rectum and eccentricity for a bound orbit, else null. */
  p: number | null
  e: number | null
  /** Exact periapsis advance per radial period for a bound orbit (radians), else null. */
  advance: number | null
  /** First-order estimate 6π/p for the same orbit (radians), else null. */
  weakAdvance: number | null
}

/** Classify the geodesic released from rest in r at radius r0 with angular momentum L. */
export function classifyOrbit(L: number, r0: number): OrbitClass {
  const l2 = L * L
  const u0 = 1 / r0
  const energySq = effectivePotentialSq(r0, L)
  const energy = Math.sqrt(Math.max(0, energySq))
  const circular = circularRadii(L)
  const barrierEnergy = circular ? Math.sqrt(effectivePotentialSq(circular.unstable, L)) : null
  const base = { L, r0, energy, circular, barrierEnergy, p: null, e: null, advance: null, weakAdvance: null }

  // u'' at release decides the direction: positive falls inward, negative climbs outward.
  const pull = 1 / l2 - u0 + 3 * u0 * u0
  if (Math.abs(pull) < CIRCULAR_TOLERANCE) {
    const kind: OrbitKind = Math.abs(r0 - R_ISCO) < 1e-6 ? 'circular-isco' : r0 > R_ISCO ? 'circular-stable' : 'circular-unstable'
    return { ...base, kind, rMin: r0, rMax: r0 }
  }

  // The turning points solve 2L²u³ − L²u² + 2u + (E² − 1) = 0. u0 is one root; the other two
  // have sum 1/2 − u0 and product (1 − E²)/(2L²u0).
  const sum = 0.5 - u0
  const product = (1 - energySq) / (2 * l2 * u0)
  const disc = sum * sum - 4 * product
  const low = disc >= 0 ? (sum - Math.sqrt(disc)) / 2 : NaN
  const bound = (rPeri: number, rApo: number): OrbitClass => {
    const p = (2 * rPeri * rApo) / (rPeri + rApo)
    const e = (rApo - rPeri) / (rApo + rPeri)
    const kind: OrbitKind = rApo > SHEET_EXIT ? 'leaves-sheet' : 'bound'
    return { ...base, kind, rMin: rPeri, rMax: rApo, p, e, advance: exactAdvance(p, e), weakAdvance: weakFieldAdvance(p) }
  }

  if (pull > 0) {
    // Released at an apoapsis. A periapsis exists only if another root lies inside r0.
    if (disc >= 0 && low > u0 * (1 + 1e-12)) return bound(1 / low, r0)
    return { ...base, kind: 'plunge', rMin: R_HORIZON, rMax: r0 }
  }
  // Released at a periapsis, between the unstable and stable circular radii.
  if (disc >= 0 && low > 1e-12) return bound(r0, 1 / low)
  return { ...base, kind: 'escape', rMin: r0, rMax: Infinity }
}

// ---------------------------------------------------------------------------------------------
// Numerical geodesic (Binet form)
// ---------------------------------------------------------------------------------------------

export type OrbitPath = {
  /** Kept samples: azimuth (radians from release), radius (M), du/dφ and proper time (M). */
  phi: number[]
  r: number[]
  w: number[]
  tau: number[]
  /** Why the integration stopped. */
  end: 'horizon' | 'sheet-edge' | 'periods' | 'turn-cap'
  /** Complete radial periods contained in the path (bound orbits). */
  radialPeriods: number
  /** Azimuth swept per radial period measured from the integration, radians, or null. */
  measuredSweep: number | null
  /** Largest drift of E² = (L u')² + V² along the path, relative to its starting value. */
  energyDrift: number
}

type BinetState = [u: number, w: number, tau: number]

function binetStep([u, w, tau]: BinetState, h: number, L: number): BinetState {
  const invL2 = 1 / (L * L)
  const acc = (x: number) => invL2 - x + 3 * x * x
  const rate = (x: number) => 1 / (L * x * x)
  const k1u = w, k1w = acc(u), k1t = rate(u)
  const u2 = u + 0.5 * h * k1u
  const k2u = w + 0.5 * h * k1w, k2w = acc(u2), k2t = rate(u2)
  const u3 = u + 0.5 * h * k2u
  const k3u = w + 0.5 * h * k2w, k3w = acc(u3), k3t = rate(u3)
  const u4 = u + h * k3u
  const k4u = w + h * k3w, k4w = acc(u4), k4t = rate(u4)
  return [
    u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u),
    w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w),
    tau + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t),
  ]
}

/** Shorten the last step so that g(state) = 0 at its end, by the secant method on the step length. */
function landOn(start: BinetState, h: number, L: number, g: (state: BinetState) => number): { state: BinetState; h: number } {
  let a = 0, b = h
  let ga = g(start), gb = g(binetStep(start, h, L))
  let state = binetStep(start, h, L)
  let used = h
  for (let i = 0; i < 24; i++) {
    if (ga === gb) break
    const next = Math.min(h, Math.max(0, b - (gb * (b - a)) / (gb - ga)))
    state = binetStep(start, next, L)
    used = next
    const gn = g(state)
    a = b; ga = gb
    b = next; gb = gn
    if (Math.abs(gn) < 1e-15) break
  }
  return { state, h: used }
}

/**
 * Integrate the geodesic released from rest in r at r0. `stepsPerTurn` is the Runge-Kutta
 * resolution; `stride` keeps every stride-th step as a sample. Deterministic.
 */
export function integrateOrbit(L: number, r0: number, stepsPerTurn = STEPS_PER_TURN, stride = SAMPLE_STRIDE): OrbitPath {
  const cls = classifyOrbit(L, r0)
  const h = TAU / stepsPerTurn
  const phi: number[] = [0]
  const r: number[] = [r0]
  const w: number[] = [0]
  const tau: number[] = [0]
  const energySq0 = effectivePotentialSq(r0, L)
  const energySqAt = ([u, w]: BinetState) => L * L * w * w + effectivePotentialSq(1 / u, L)
  let energyDrift = 0

  if (cls.kind === 'circular-stable' || cls.kind === 'circular-isco' || cls.kind === 'circular-unstable') {
    const samples = Math.round((CIRCULAR_TURNS_DRAWN * stepsPerTurn) / stride)
    for (let i = 1; i <= samples; i++) {
      const angle = (CIRCULAR_TURNS_DRAWN * TAU * i) / samples
      phi.push(angle)
      r.push(r0)
      w.push(0)
      tau.push((angle * r0 * r0) / L)
    }
    return { phi, r, w, tau, end: 'periods', radialPeriods: 0, measuredSweep: null, energyDrift: 0 }
  }

  const uHorizon = 1 / R_HORIZON
  const uEdge = 1 / SHEET_EXIT
  const maxSteps = MAX_TURNS * stepsPerTurn
  let state: BinetState = [1 / r0, 0, 0]
  let angle = 0
  let apsides = 0
  let end: OrbitPath['end'] = 'turn-cap'
  const apsisAngles: number[] = []
  const push = () => { phi.push(angle); r.push(1 / state[0]); w.push(state[1]); tau.push(state[2]) }

  for (let step = 1; step <= maxSteps; step++) {
    const next = binetStep(state, h, L)
    if (next[0] >= uHorizon) {
      const landed = landOn(state, h, L, s => s[0] - uHorizon)
      state = landed.state; angle += landed.h; end = 'horizon'
      state[0] = uHorizon
      push()
      break
    }
    if (next[0] < uEdge && next[1] < 0) {
      const landed = landOn(state, h, L, s => s[0] - uEdge)
      state = landed.state; angle += landed.h; end = 'sheet-edge'
      state[0] = uEdge
      push()
      break
    }
    // An apsis is a sign change of u' after the first step away from the release point.
    if (step > 1 && state[1] !== 0 && Math.sign(next[1]) !== Math.sign(state[1])) {
      const landed = landOn(state, h, L, s => s[1])
      apsides += 1
      apsisAngles.push(angle + landed.h)
      if (apsides % 2 === 0) {
        const periods = apsides / 2
        const sweep = (angle + landed.h) / periods
        const full = periods >= RADIAL_PERIODS_DRAWN || (periods + 1) * sweep > BOUND_TURNS_BUDGET * TAU
        if (full) {
          state = landed.state; angle += landed.h; end = 'periods'
          push()
          break
        }
      }
    }
    state = next
    angle += h
    energyDrift = Math.max(energyDrift, Math.abs(energySqAt(state) - energySq0) / energySq0)
    if (step % stride === 0) push()
    if (step === maxSteps && step % stride !== 0) push()
  }

  const radialPeriods = Math.floor(apsides / 2)
  const measuredSweep = radialPeriods > 0 ? apsisAngles[2 * radialPeriods - 1] / radialPeriods : null
  return { phi, r, w, tau, end, radialPeriods, measuredSweep, energyDrift }
}

/**
 * Azimuth swept inside `radius` during the first radial period of a bound orbit, in radians,
 * summed over half-degree Runge-Kutta steps. Zero for an orbit with no complete radial period.
 */
export function sweepInsideRadius(L: number, r0: number, radius: number) {
  const path = integrateOrbit(L, r0, STEPS_PER_TURN, 1)
  if (path.measuredSweep === null) return 0
  let inside = 0
  for (let i = 1; i < path.phi.length && path.phi[i] <= path.measuredSweep + 1e-9; i++) {
    if ((path.r[i] + path.r[i - 1]) / 2 < radius) inside += path.phi[i] - path.phi[i - 1]
  }
  return inside
}

// ---------------------------------------------------------------------------------------------
// Independent check: the full geodesic equation with Christoffel symbols
// ---------------------------------------------------------------------------------------------

export type GeodesicState = { t: number; r: number; phi: number; ut: number; ur: number; uphi: number }

/**
 * Integrate d²x^μ/dτ² = −Γ^μ_αβ u^α u^β for the equatorial Schwarzschild metric in proper time
 * by fourth-order Runge-Kutta. E, L and the norm u·u are not imposed: they are diagnostics.
 */
export function integrateChristoffel(L: number, r0: number, properTime: number, steps: number): GeodesicState[] {
  const f0 = 1 - 2 / r0
  const energy = Math.sqrt(effectivePotentialSq(r0, L))
  type Y = [number, number, number, number, number, number]
  const rhs = ([, r, , ut, ur, uphi]: Y): Y => {
    const f = 1 - 2 / r
    return [
      ut,
      ur,
      uphi,
      (-2 * ut * ur) / (r * r * f),
      (-f * ut * ut) / (r * r) + (ur * ur) / (r * r * f) + (r - 2) * uphi * uphi,
      (-2 * ur * uphi) / r,
    ]
  }
  const add = (y: Y, k: Y, s: number): Y => y.map((value, i) => value + s * k[i]) as Y
  let y: Y = [0, r0, 0, energy / f0, 0, L / (r0 * r0)]
  const h = properTime / steps
  const out: GeodesicState[] = []
  const record = () => out.push({ t: y[0], r: y[1], phi: y[2], ut: y[3], ur: y[4], uphi: y[5] })
  record()
  for (let i = 0; i < steps; i++) {
    const k1 = rhs(y)
    const k2 = rhs(add(y, k1, h / 2))
    const k3 = rhs(add(y, k2, h / 2))
    const k4 = rhs(add(y, k3, h))
    y = y.map((value, j) => value + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) as Y
    record()
  }
  return out
}

/** Conserved quantities of a state of the full geodesic integration. */
export function geodesicInvariants(state: GeodesicState) {
  const f = 1 - 2 / state.r
  return {
    energy: f * state.ut,
    angularMomentum: state.r * state.r * state.uphi,
    norm: -f * state.ut * state.ut + (state.ur * state.ur) / f + state.r * state.r * state.uphi * state.uphi,
  }
}

// ---------------------------------------------------------------------------------------------
// Newtonian comparison orbit
// ---------------------------------------------------------------------------------------------

export type NewtonianOrbit = {
  /** Eccentricity |L²/r0 − 1| of the conic u(φ) = 1/L² + (1/r0 − 1/L²) cos φ. */
  eccentricity: number
  /** Nearest and farthest radius. rMax is Infinity when the conic is open. */
  rMin: number
  rMax: number
  bound: boolean
}

/** The Kepler conic with the same L released from rest in r at the same r0. */
export function newtonianOrbit(L: number, r0: number): NewtonianOrbit {
  const mean = 1 / (L * L)
  const other = 2 * mean - 1 / r0
  const eccentricity = Math.abs((L * L) / r0 - 1)
  if (other <= 1e-12) return { eccentricity, rMin: r0, rMax: Infinity, bound: false }
  return { eccentricity, rMin: Math.min(r0, 1 / other), rMax: Math.max(r0, 1 / other), bound: true }
}

/** Radius of the Newtonian comparison orbit at azimuth φ from release (Infinity where the conic is open). */
export function newtonianRadius(L: number, r0: number, phi: number) {
  const mean = 1 / (L * L)
  const u = mean + (1 / r0 - mean) * Math.cos(phi)
  return u > 0 ? 1 / u : Infinity
}

// ---------------------------------------------------------------------------------------------
// Lab state
// ---------------------------------------------------------------------------------------------

export type IscoControls = { L: number; r0: number }

export type IscoState = {
  controls: IscoControls
  fraction: number
  orbit: OrbitClass
  path: OrbitPath
  newton: NewtonianOrbit
  /** Proper time covered by the drawn path, and the proper time at the current frame, in M. */
  tauTotal: number
  tau: number
  /** Particle position at the current frame. */
  r: number
  phi: number
  /** Index of the last kept sample at or before the current frame. */
  index: number
  /** Revolutions completed at the current frame and over the whole drawn path. */
  turns: number
  turnsTotal: number
}

const pathCache = new Map<string, { orbit: OrbitClass; path: OrbitPath; newton: NewtonianOrbit }>()

function orbitFor(L: number, r0: number) {
  const key = `${L}|${r0}`
  const hit = pathCache.get(key)
  if (hit) return hit
  const built = { orbit: classifyOrbit(L, r0), path: integrateOrbit(L, r0), newton: newtonianOrbit(L, r0) }
  if (pathCache.size >= 48) pathCache.delete(pathCache.keys().next().value as string)
  pathCache.set(key, built)
  return built
}

/**
 * Full Lab state, shared by the scene, the readouts and the plate. `fraction` is the fraction
 * of the drawn path's proper time that has elapsed since release.
 */
export function iscoState(controls: IscoControls, fraction: number): IscoState {
  const L = Math.max(0.5, controls.L)
  const r0 = Math.max(R_HORIZON + 1e-3, controls.r0)
  const clamped = Math.min(1, Math.max(0, fraction))
  const { orbit, path, newton } = orbitFor(L, r0)
  const last = path.tau.length - 1
  const tauTotal = path.tau[last]
  const tau = clamped * tauTotal

  // Largest index with tau[index] ≤ tau.
  let lo = 0, hi = last
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (path.tau[mid] <= tau) lo = mid
    else hi = mid - 1
  }
  const index = Math.min(lo, last)
  // Between kept samples, advance the geodesic itself from the sample to the frame's proper
  // time, so the particle is as accurate as the integration and not a chord of the drawn path.
  let phi = path.phi[index]
  let u = 1 / path.r[index]
  if (index < last && tau > path.tau[index]) {
    const from: BinetState = [u, path.w[index], path.tau[index]]
    const landed = landOn(from, path.phi[index + 1] - path.phi[index], L, s => s[2] - tau)
    phi += landed.h
    u = landed.state[0]
  }

  return {
    controls: { L, r0 },
    fraction: clamped,
    orbit,
    path,
    newton,
    tauTotal,
    tau,
    r: 1 / u,
    phi,
    index,
    turns: phi / TAU,
    turnsTotal: path.phi[last] / TAU,
  }
}
