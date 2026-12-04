/**
 * Torque-free rotation of a rigid body about its centre of mass: the tennis-racket
 * (Dzhanibekov) theorem.
 *
 * Conventions used by every function in this file:
 *
 * - Principal moments `[I1, I2, I3]` with I1 ≤ I2 ≤ I3, on a right-handed body triad
 *   (e1, e2, e3). Index 0 is the smallest moment, index 2 the largest.
 * - Angular momentum has unit magnitude, |L| = 1. Angular velocity in the body frame is
 *   ω_i = L_i / I_i, so time carries the unit (moment unit) / |L|.
 * - "Turns" count rotations at the nominal spin rate Ω = |L| / I_axis of the axis being spun:
 *   turns = t / (2π I_axis).
 * - Euler's equations, body frame, no torque: I1 ω̇1 = (I2 − I3) ω2 ω3 and cyclic permutations.
 *   Equivalently dL/dt = L × ω in body components.
 * - Attitude is a unit quaternion q = [w, x, y, z] taking body components to lab components,
 *   v_lab = q v_body q*, with q̇ = ½ q ⊗ (0, ω_body). In the lab frame L is the constant +y.
 * - Initial tilt ε is the angle between L and the spun axis. L starts in a principal plane:
 *   toward e3 when spinning about e2, toward e2 when spinning about e1 or e3. On that start the
 *   component along e2 is at an extremum, which is the phase τ = K of the Jacobi solution.
 * - Elliptic functions take the complementary parameter m1 = 1 − k², because near the
 *   separatrix k → 1 and m1 is the small, well-conditioned number.
 */
import type { Vec3 } from '../types'

export type Moments = readonly [number, number, number]
export type Quaternion = [number, number, number, number]
export type SpinAxis = 1 | 2 | 3

const TAU = 2 * Math.PI

// ---------------------------------------------------------------------------------------------
// The body: a T-handle made of two thin uniform rods
// ---------------------------------------------------------------------------------------------

/**
 * Principal moments of a thin-rod T-handle about its centre of mass, in units of ρa³/12, where
 * ρ is the linear density of both rods and a is half the crossbar length. `stem` is the stem
 * length divided by a. The crossbar lies along e1, the stem runs along −e2 from the crossbar's
 * midpoint, and e3 is normal to the T.
 *
 * About e2 (the stem line) only the crossbar counts: (2a)(2a)²/12 = 8 units. About e1 the stem
 * contributes ℓ³/12 about its own centre plus the reduced mass 2aℓ/(2a + ℓ) at separation ℓ/2.
 * The T is planar, so I3 = I1 + I2 exactly (perpendicular-axis theorem).
 *
 * The ordering I1 ≤ I2 holds for stem ≤ `symmetricStem()` ≈ 1.4274.
 */
export function tHandleMoments(stem: number): Moments {
  const i1 = stem ** 3 * (8 + stem) / (2 + stem)
  return [i1, 8, i1 + 8]
}

/** Distance from the crossbar's midpoint to the centre of mass, along the stem, in units of a. */
export const tHandleCentreOffset = (stem: number) => stem * stem / (2 * (2 + stem))

/** Stem length (in units of a) at which I1 = I2 and the T-handle becomes a symmetric top. */
export function symmetricStem(): number {
  let low = 1, high = 2
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2
    if (tHandleMoments(mid)[0] < 8) low = mid
    else high = mid
  }
  return (low + high) / 2
}

// ---------------------------------------------------------------------------------------------
// Euler's equations and their invariants
// ---------------------------------------------------------------------------------------------

/** ω̇ from Euler's torque-free equations in the body frame. */
export function eulerRates(I: Moments, w: Vec3): Vec3 {
  return [
    (I[1] - I[2]) * w[1] * w[2] / I[0],
    (I[2] - I[0]) * w[2] * w[0] / I[1],
    (I[0] - I[1]) * w[0] * w[1] / I[2],
  ]
}

/** 2T = Σ I_i ω_i², twice the rotational kinetic energy. */
export const twiceKineticEnergy = (I: Moments, w: Vec3) => I[0] * w[0] * w[0] + I[1] * w[1] * w[1] + I[2] * w[2] * w[2]

/** Body-frame angular momentum L_i = I_i ω_i. */
export const angularMomentum = (I: Moments, w: Vec3): Vec3 => [I[0] * w[0], I[1] * w[1], I[2] * w[2]]

/** Unit angular momentum in the body frame at t = 0 for a tilt ε (radians) off the spun axis. */
export function initialMomentum(axis: SpinAxis, tilt: number): Vec3 {
  const c = Math.cos(tilt), s = Math.sin(tilt)
  return axis === 1 ? [c, s, 0] : axis === 2 ? [0, c, s] : [0, s, c]
}

// ---------------------------------------------------------------------------------------------
// Linear theory about each principal axis
// ---------------------------------------------------------------------------------------------

/**
 * λ/Ω for spin Ω about the intermediate axis e2: perturbations grow as exp(λt) with
 * λ = Ω √((I2 − I1)(I3 − I2) / (I1 I3)). Zero when two moments coincide.
 */
export const growthRate = (I: Moments) => Math.sqrt(Math.max(0, (I[1] - I[0]) * (I[2] - I[1]) / (I[0] * I[2])))

/** Factor by which a small tilt off e2 grows in one turn: exp(2π λ/Ω). */
export const growthPerTurn = (I: Moments) => Math.exp(TAU * growthRate(I))

/**
 * Linearised tilt (radians) between L and e2 after `turns` rotations, for a start tilted ε toward
 * e3. With p = 1/I2 − 1/I3 and q = 1/I1 − 1/I2 the linear equations L̇1 = −p L3, L̇3 = −q L1 give
 * L3 = ε cosh λt and L1 = −ε √(p/q) sinh λt, so θ = ε √(cosh² λt + (p/q) sinh² λt).
 */
export function linearTilt(I: Moments, tilt: number, turns: number) {
  const p = 1 / I[1] - 1 / I[2], q = 1 / I[0] - 1 / I[1]
  const phase = TAU * growthRate(I) * turns
  return tilt * Math.sqrt(Math.cosh(phase) ** 2 + (q > 0 ? p / q : 0) * Math.sinh(phase) ** 2)
}

/**
 * Body-frame frequency (in units of Ω) of the small wobble about a stable axis:
 * √((I3 − I1)(I2 − I1) / (I2 I3)) about e1 and √((I3 − I2)(I3 − I1) / (I1 I2)) about e3.
 */
export function wobbleRate(I: Moments, axis: 1 | 3) {
  return axis === 1
    ? Math.sqrt((I[2] - I[0]) * (I[1] - I[0]) / (I[1] * I[2]))
    : Math.sqrt((I[2] - I[1]) * (I[2] - I[0]) / (I[0] * I[1]))
}

/**
 * Smallest and largest angle (radians) between L and the spun axis over the whole motion, from
 * the two conserved quadratics alone. About e1 or e3 the polhode is a closed loop around the
 * axis and the starting tilt is its widest point. About e2 the axis swings from ε to π − ε.
 */
export function coneBounds(I: Moments, axis: SpinAxis, tilt: number): [number, number] {
  if (axis === 2) return [tilt, Math.PI - tilt]
  const [a, b, c] = [1 / I[0], 1 / I[1], 1 / I[2]]
  const ratio = axis === 1 ? Math.sqrt((a - b) / (a - c)) : Math.sqrt((b - c) / (a - c))
  return [Math.asin(Math.sin(tilt) * ratio), tilt]
}

// ---------------------------------------------------------------------------------------------
// Elliptic functions (arithmetic-geometric mean, Abramowitz & Stegun 16.4 and 17.6)
// ---------------------------------------------------------------------------------------------

/** Complete elliptic integral of the first kind K, as a function of m1 = 1 − k². */
export function ellipticK(m1: number): number {
  if (!(m1 > 0)) return Infinity
  let a = 1, b = Math.sqrt(m1)
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]
  return Math.PI / (a + b)
}

/** Jacobi sn, cn and dn of argument u for complementary parameter m1 = 1 − k². */
export function jacobi(u: number, m1: number) {
  const m = 1 - m1
  const a = [1], c = [Math.sqrt(m)]
  let b = Math.sqrt(m1), n = 0
  while (Math.abs(c[n]) > 1e-15 && n < 40) {
    c.push((a[n] - b) / 2)
    a.push((a[n] + b) / 2)
    b = Math.sqrt(a[n] * b)
    n++
  }
  let phi = 2 ** n * a[n] * u
  for (let i = n; i > 0; i--) phi = (phi + Math.asin(Math.min(1, Math.max(-1, c[i] * Math.sin(phi) / a[i])))) / 2
  const sn = Math.sin(phi), cn = Math.cos(phi)
  return { sn, cn, dn: Math.sqrt(m1 + m * cn * cn) }
}

// ---------------------------------------------------------------------------------------------
// The exact solution (Landau & Lifshitz, Mechanics, section 37)
// ---------------------------------------------------------------------------------------------

export type ExactSolution = {
  /** Complementary parameter 1 − k² of the Jacobi functions. */
  m1: number
  /** Complete elliptic integral K(k). */
  K: number
  /** Rate n in the elliptic argument τ = nt + K. Tends to λ on the separatrix. */
  rate: number
  /** Period of the body-frame motion, 4K/n. About e2 this is two flips. */
  period: number
  /** Body-frame angular velocity at time t. */
  omega: (t: number) => Vec3
}

/**
 * Closed-form body-frame motion for |L| = 1 starting from `initialMomentum(axis, tilt)`.
 *
 * Spinning about e2 or e3 the start has L1 = 0, so M² > 2E·I2 and the polhode circles e3:
 * ω = (A cn τ, B sn τ, C dn τ). Spinning about e1 the start has L3 = 0, M² < 2E·I2, and the
 * suffixes 1 and 3 swap: ω = (C dn τ, B sn τ, A cn τ). In both cases τ = nt + K.
 */
export function exactSolution(I: Moments, axis: SpinAxis, tilt: number): ExactSolution {
  const [i1, i2, i3] = I
  const L = initialMomentum(axis, tilt)
  const B = L[1] / i2
  if (axis === 1) {
    const p = L[0] * L[0] * (i3 / i1 - 1) + L[1] * L[1] * (i3 / i2 - 1)
    const q = L[1] * L[1] * (1 - i1 / i2)
    const rate = Math.sqrt((i2 - i1) * p / (i1 * i2 * i3))
    const m1 = (i3 - i1) * L[0] * L[0] / (i1 * p)
    const K = ellipticK(m1)
    const A = Math.sqrt(q / (i3 * (i3 - i1))), C = Math.sqrt(p / (i1 * (i3 - i1)))
    return { m1, K, rate, period: 4 * K / rate, omega: t => { const { sn, cn, dn } = jacobi(rate * t + K, m1); return [C * dn, B * sn, A * cn] } }
  }
  const p = L[1] * L[1] * (1 - i1 / i2) + L[2] * L[2] * (1 - i1 / i3)
  const q = L[1] * L[1] * (i3 / i2 - 1)
  const rate = Math.sqrt((i3 - i2) * p / (i1 * i2 * i3))
  const m1 = (i3 - i1) * L[2] * L[2] / (i3 * p)
  const K = ellipticK(m1)
  const A = Math.sqrt(q / (i1 * (i3 - i1))), C = Math.sqrt(p / (i3 * (i3 - i1)))
  return { m1, K, rate, period: 4 * K / rate, omega: t => { const { sn, cn, dn } = jacobi(rate * t + K, m1); return [A * cn, B * sn, C * dn] } }
}

/** Turns of the handle between successive flips about e2: half the body-frame period, 2K/n. */
export function flipIntervalTurns(I: Moments, tilt: number) {
  return exactSolution(I, 2, tilt).period / 2 / (TAU * I[1])
}

/**
 * Small-tilt limit of `flipIntervalTurns`: K → ln(4/k′) with k′ → ε √(I2 (I3 − I1) / (I3 (I2 − I1)))
 * and n → λ, so the wait is ln(4/k′) / (π λ/Ω) turns. It diverges as the logarithm of 1/ε.
 */
export function flipIntervalAsymptote(I: Moments, tilt: number) {
  const kPrime = tilt * Math.sqrt(I[1] * (I[2] - I[0]) / (I[2] * (I[1] - I[0])))
  return Math.log(4 / kPrime) / (Math.PI * growthRate(I))
}

// ---------------------------------------------------------------------------------------------
// Polhodes on the unit momentum sphere
// ---------------------------------------------------------------------------------------------

/**
 * The closed polhode through a unit body-frame momentum `L0`: the intersection of |L| = 1 with
 * the energy ellipsoid Σ L_i²/I_i = 2E, built from the two invariants with no time integration.
 * Curves with 2E < 1/I2 circle ±e3 and those with 2E > 1/I2 circle ±e1.
 */
export function polhode(I: Moments, L0: Vec3, samples = 96): Vec3[] {
  const [a, b, c] = [1 / I[0], 1 / I[1], 1 / I[2]]
  const twoE = a * L0[0] * L0[0] + b * L0[1] * L0[1] + c * L0[2] * L0[2]
  const points: Vec3[] = []
  if (twoE <= b) {
    const span = Math.max(0, twoE - c), sign = L0[2] < 0 ? -1 : 1
    const r1 = Math.sqrt(span / (a - c)), r2 = Math.min(1, Math.sqrt(span / (b - c)))
    for (let i = 0; i <= samples; i++) {
      const x = r1 * Math.cos(TAU * i / samples), y = r2 * Math.sin(TAU * i / samples)
      points.push([x, y, sign * Math.sqrt(Math.max(0, 1 - x * x - y * y))])
    }
  } else {
    const span = Math.max(0, a - twoE), sign = L0[0] < 0 ? -1 : 1
    const r3 = Math.sqrt(span / (a - c)), r2 = Math.min(1, Math.sqrt(span / (a - b)))
    for (let i = 0; i <= samples; i++) {
      const z = r3 * Math.cos(TAU * i / samples), y = r2 * Math.sin(TAU * i / samples)
      points.push([sign * Math.sqrt(Math.max(0, 1 - y * y - z * z)), y, z])
    }
  }
  return points
}

/**
 * Unit vectors in the e1–e3 plane spanning the separatrix with e2. The level set 2E = 1/I2 is
 * the pair of planes (1/I1 − 1/I2) L1² = (1/I2 − 1/I3) L3², so on the sphere it is two great
 * circles cos θ e2 + sin θ d± that cross at ±e2.
 */
export function separatrixDirections(I: Moments): [Vec3, Vec3] {
  const p = 1 / I[1] - 1 / I[2], q = 1 / I[0] - 1 / I[1]
  const norm = Math.sqrt(p + q) || 1
  return [[Math.sqrt(p) / norm, 0, Math.sqrt(q) / norm], [-Math.sqrt(p) / norm, 0, Math.sqrt(q) / norm]]
}

// ---------------------------------------------------------------------------------------------
// Attitude: quaternion kinematics integrated beside Euler's equations
// ---------------------------------------------------------------------------------------------

/** Rotate a body-frame vector into the lab frame with a unit quaternion [w, x, y, z]. */
export function rotate(q: ArrayLike<number>, v: Vec3, offset = 0): Vec3 {
  const w = q[offset], x = q[offset + 1], y = q[offset + 2], z = q[offset + 3]
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
}

/** Starting attitude that points `initialMomentum(axis, tilt)` along the lab +y axis. */
export function initialAttitude(axis: SpinAxis, tilt: number): Quaternion {
  // About e1 the turn is about z; otherwise about x by (angle of L from e3) − 90°.
  const half = (axis === 1 ? Math.PI / 2 - tilt : axis === 2 ? -tilt : tilt - Math.PI / 2) / 2
  return axis === 1 ? [Math.cos(half), 0, 0, Math.sin(half)] : [Math.cos(half), Math.sin(half), 0, 0]
}

export type Run = {
  steps: number
  /** Time step in units of (moment unit)/|L|. */
  dt: number
  /** Turns of the spun axis covered by the whole run. */
  turns: number
  /** ω at each of steps + 1 samples, three numbers per sample. */
  omega: Float64Array
  /** Body-to-lab unit quaternion at each sample, four numbers per sample. */
  attitude: Float64Array
  /** Largest relative departure of 2T from its starting value. */
  energyDrift: number
  /** Largest departure of |L| (body frame) from 1. */
  momentumDrift: number
  /** Largest distance between the lab-frame L and its starting direction +y. */
  labDrift: number
}

/**
 * Fixed-step RK4 on the seven-component state (ω, q) for `turns` rotations of the spun axis.
 * The quaternion is renormalised after every step, so `labDrift` is the honest test of the
 * attitude: it measures how far q carries the body-frame L from the fixed lab direction.
 */
export function integrateRun(I: Moments, axis: SpinAxis, tilt: number, turns: number, steps: number): Run {
  const L0 = initialMomentum(axis, tilt)
  const dt = turns * TAU * I[axis - 1] / steps
  const omega = new Float64Array(3 * (steps + 1)), attitude = new Float64Array(4 * (steps + 1))
  const s = [L0[0] / I[0], L0[1] / I[1], L0[2] / I[2], ...initialAttitude(axis, tilt)]
  const energy0 = twiceKineticEnergy(I, [s[0], s[1], s[2]])
  const derivative = (y: number[]): number[] => {
    const [w1, w2, w3, qw, qx, qy, qz] = y
    return [
      (I[1] - I[2]) * w2 * w3 / I[0], (I[2] - I[0]) * w3 * w1 / I[1], (I[0] - I[1]) * w1 * w2 / I[2],
      0.5 * (-qx * w1 - qy * w2 - qz * w3),
      0.5 * (qw * w1 + qy * w3 - qz * w2),
      0.5 * (qw * w2 + qz * w1 - qx * w3),
      0.5 * (qw * w3 + qx * w2 - qy * w1),
    ]
  }
  const add = (y: number[], k: number[], h: number) => y.map((value, i) => value + h * k[i])
  let energyDrift = 0, momentumDrift = 0, labDrift = 0
  for (let i = 0; ; i++) {
    omega.set(s.slice(0, 3), 3 * i)
    attitude.set(s.slice(3), 4 * i)
    const w: Vec3 = [s[0], s[1], s[2]], L = angularMomentum(I, w)
    const lab = rotate(s, L, 3)
    energyDrift = Math.max(energyDrift, Math.abs(twiceKineticEnergy(I, w) / energy0 - 1))
    momentumDrift = Math.max(momentumDrift, Math.abs(Math.hypot(...L) - 1))
    labDrift = Math.max(labDrift, Math.hypot(lab[0], lab[1] - 1, lab[2]))
    if (i === steps) break
    const k1 = derivative(s), k2 = derivative(add(s, k1, dt / 2)), k3 = derivative(add(s, k2, dt / 2)), k4 = derivative(add(s, k3, dt))
    for (let j = 0; j < 7; j++) s[j] += dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])
    const norm = Math.hypot(s[3], s[4], s[5], s[6])
    for (let j = 3; j < 7; j++) s[j] /= norm
  }
  return { steps, dt, turns, omega, attitude, energyDrift, momentumDrift, labDrift }
}

// ---------------------------------------------------------------------------------------------
// One memoised study per control setting, shared by the scene, the plate and the readouts
// ---------------------------------------------------------------------------------------------

/** RK4 steps across the timeline. Divisible by four, so the quarter-cycle stops land on samples. */
export const RUN_STEPS = 2400

export type Study = {
  moments: Moments
  axis: SpinAxis
  /** Initial tilt in radians. */
  tilt: number
  /** Turns between flips for the intermediate-axis run with this body and tilt, 2K/n. */
  flipTurns: number
  /** Closed-form solution for the axis actually spun. */
  exact: ExactSolution
  /** Numerical run over one full flip cycle (two flips) of the intermediate-axis reference. */
  run: Run
}

const studies = new Map<string, Study>()

/**
 * Everything the Lab needs for one setting of the controls: `stem` in units of a, `tiltDegrees`
 * off the spun axis, and which axis is spun. The timeline always spans 2 × `flipTurns` turns,
 * the full cycle of the intermediate-axis run, so the three axes are compared at equal turns.
 */
export function study(stem: number, tiltDegrees: number, axis: SpinAxis): Study {
  const key = `${stem}|${tiltDegrees}|${axis}`
  const cached = studies.get(key)
  if (cached) return cached
  const moments = tHandleMoments(stem), tilt = tiltDegrees * Math.PI / 180
  const flipTurns = flipIntervalTurns(moments, tilt)
  const made: Study = { moments, axis, tilt, flipTurns, exact: exactSolution(moments, axis, tilt), run: integrateRun(moments, axis, tilt, 2 * flipTurns, RUN_STEPS) }
  if (studies.size > 48) studies.clear()
  studies.set(key, made)
  return made
}

export type Sample = {
  /** Turns elapsed at the spin rate Ω of the spun axis. */
  turns: number
  omega: Vec3
  /** Unit body-frame angular momentum. */
  momentum: Vec3
  attitude: Quaternion
  /** Angle in radians between L and the positive spun axis. */
  angle: number
}

/** The state at a timeline fraction in [0, 1], linearly interpolated between RK4 samples. */
export function sampleAt({ run, moments, axis }: Study, fraction: number): Sample {
  const position = Math.min(1, Math.max(0, fraction)) * run.steps
  const i = Math.min(run.steps - 1, Math.floor(position)), u = position - i
  const mix = (data: Float64Array, width: number, k: number) => data[width * i + k] * (1 - u) + data[width * (i + 1) + k] * u
  const omega: Vec3 = [mix(run.omega, 3, 0), mix(run.omega, 3, 1), mix(run.omega, 3, 2)]
  const q: Quaternion = [mix(run.attitude, 4, 0), mix(run.attitude, 4, 1), mix(run.attitude, 4, 2), mix(run.attitude, 4, 3)]
  const norm = Math.hypot(...q)
  const momentum = angularMomentum(moments, omega)
  const size = Math.hypot(...momentum)
  return {
    turns: run.turns * position / run.steps, omega, momentum,
    attitude: [q[0] / norm, q[1] / norm, q[2] / norm, q[3] / norm],
    angle: Math.acos(Math.min(1, Math.max(-1, momentum[axis - 1] / size))),
  }
}
