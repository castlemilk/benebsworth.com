/**
 * E ⊗ e Jahn–Teller model: a doubly degenerate electronic state (E) coupled to one doubly degenerate
 * vibration (e), with linear and quadratic vibronic coupling on a harmonic background.
 *
 * Conventions, used by the lesson, the plate and the tests alike:
 *
 * - Nuclear coordinates Q = (Qx, Qy) = ρ(cos φ, sin φ) are the two mass-weighted components of the e mode,
 *   measured from the symmetric geometry. φ increases counter-clockwise.
 * - In a real (diabatic) electronic basis (|1⟩, |2⟩) the Hamiltonian is
 *
 *       H(Q) = ½Kρ² · 1 − [a(Q) σz + b(Q) σx],
 *       a = F Qx + G (Qx² − Qy²),   b = F Qy − 2G Qx Qy,
 *
 *   so a + ib = F Q₊ + G Q₋² with Q± = Qx ± iQy, the only first- and second-order terms that transform
 *   like (Qx, Qy) under the three-fold axis. K is the force constant, F the linear and G the quadratic
 *   vibronic coupling constant (Bersuker's K_E, F_E, G_E). The overall sign of the electronic term is a
 *   basis convention; it is chosen so the lower state is (cos α/2, sin α/2).
 * - Adiabatic sheets: E±(ρ, φ) = ½Kρ² ± ρ √(F² + G²ρ² + 2FGρ cos 3φ).
 * - Mixing angle α = arg(a + ib). Lower-sheet eigenvector (cos α/2, sin α/2), upper (−sin α/2, cos α/2).
 * - Units are any consistent set. The Lab uses the reduction K = F = 1 (`reducedCoupling`), so lengths
 *   are in ρ₀ = F/K and energies in F²/K = 2 E_JT, where E_JT = F²/2K is the linear stabilisation energy.
 * - The model needs K > 2|G|, otherwise the lower sheet is unbounded below.
 */

export const TAU = 2 * Math.PI

export type Vec2 = [number, number]

export type Coupling = {
  /** Harmonic force constant of the e mode, energy per length². Must exceed 2|G|. */
  K: number
  /** Linear vibronic coupling constant, energy per length. */
  F: number
  /** Quadratic vibronic coupling constant, energy per length². */
  G: number
}

/**
 * A circular loop in the (Qx, Qy) plane: Q(θ) = (−offset + radius cos θ, radius sin θ), traversed
 * counter-clockwise from θ = 0. The centre moves along −Qx, towards a saddle and, beyond it, an outer
 * intersection when FG > 0.
 */
export type Loop = { radius: number; offset: number }

/** The Lab's dimensionless reduction: K = F = 1 and G = g, so g is the ratio G/K. */
export const reducedCoupling = (g: number): Coupling => ({ K: 1, F: 1, G: g })

/** Largest distance from the symmetric geometry that a Lab loop may reach, in units of ρ₀. */
export const LOOP_REACH_LIMIT = 4

/** Shrink the radius, never the offset, so the whole loop stays within `LOOP_REACH_LIMIT`. */
export const fitLoop = (radius: number, offset: number): Loop => ({ radius: Math.min(radius, LOOP_REACH_LIMIT - offset), offset })

export const loopPoint = ({ radius, offset }: Loop, theta: number): Vec2 => [-offset + radius * Math.cos(theta), radius * Math.sin(theta)]

/** The two real coupling functions (a, b) of the electronic term −(a σz + b σx). */
export function couplingTerms(qx: number, qy: number, { F, G }: Coupling): Vec2 {
  return [F * qx + G * (qx * qx - qy * qy), F * qy - 2 * G * qx * qy]
}

/** The symmetric 2 × 2 diabatic Hamiltonian at Q, elastic term included. */
export function vibronicMatrix(qx: number, qy: number, coupling: Coupling) {
  const [a, b] = couplingTerms(qx, qy, coupling)
  const elastic = 0.5 * coupling.K * (qx * qx + qy * qy)
  return { h11: elastic - a, h12: -b, h22: elastic + a }
}

/** Closed-form adiabatic sheet in polar coordinates (ρ ≥ 0). `sheet` is −1 for the lower, +1 for the upper. */
export function sheetEnergy(rho: number, phi: number, { K, F, G }: Coupling, sheet: -1 | 1) {
  const radicand = F * F + G * G * rho * rho + 2 * F * G * rho * Math.cos(3 * phi)
  return 0.5 * K * rho * rho + sheet * rho * Math.sqrt(Math.max(0, radicand))
}

/** Both closed-form sheets at a Cartesian point. */
export function adiabaticEnergies(qx: number, qy: number, coupling: Coupling) {
  const rho = Math.hypot(qx, qy), phi = Math.atan2(qy, qx)
  return { lower: sheetEnergy(rho, phi, coupling, -1), upper: sheetEnergy(rho, phi, coupling, 1) }
}

/**
 * Eigenvalues and orthonormal eigenvectors of a real symmetric 2 × 2 matrix, from its entries alone.
 * The eigenvector comes from the better-conditioned row of (H − λ), so its overall sign is whatever
 * the arithmetic gives: a raw gauge with jumps, as from any numerical diagonaliser.
 */
export function diagonalise(h11: number, h12: number, h22: number) {
  const mean = 0.5 * (h11 + h22), half = 0.5 * (h11 - h22), radius = Math.hypot(half, h12)
  const raw: Vec2 = half >= 0 ? [-h12, half + radius] : [radius - half, -h12]
  const norm = Math.hypot(raw[0], raw[1])
  const lowerVector: Vec2 = norm > 0 ? [raw[0] / norm, raw[1] / norm] : [1, 0]
  return { lower: mean - radius, upper: mean + radius, lowerVector, upperVector: [-lowerVector[1], lowerVector[0]] as Vec2 }
}

/** Lower-sheet electronic eigenvector at Q in the raw gauge of `diagonalise`. */
export function lowerState(qx: number, qy: number, coupling: Coupling): Vec2 {
  const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
  return diagonalise(h11, h12, h22).lowerVector
}

/** Mixing angle α = arg(a + ib) in (−π, π]. It is undefined (returned as 0) at an intersection. */
export function mixingAngle(qx: number, qy: number, coupling: Coupling) {
  const [a, b] = couplingTerms(qx, qy, coupling)
  return Math.atan2(b, a)
}

/** Refine a loop step until neighbouring eigenvectors differ by less than about 18°. */
const COS_STEP = 0.95
const MAX_DEPTH = 48

type Carried = { state: Vec2; turn: number }

/**
 * Carry the lower eigenvector from θa to θb with its sign fixed by continuity (parallel transport of a
 * real state), bisecting wherever the raw eigenvectors turn too fast. `turn` accumulates the signed
 * rotation of the vector in radians, counter-clockwise positive.
 */
function carry(coupling: Coupling, loop: Loop, thetaA: number, from: Carried, thetaB: number, depth = 0): Carried {
  const [qx, qy] = loopPoint(loop, thetaB)
  const raw = lowerState(qx, qy, coupling)
  const dot = from.state[0] * raw[0] + from.state[1] * raw[1]
  if (Math.abs(dot) < COS_STEP && depth < MAX_DEPTH) {
    const mid = 0.5 * (thetaA + thetaB)
    return carry(coupling, loop, mid, carry(coupling, loop, thetaA, from, mid, depth + 1), thetaB, depth + 1)
  }
  const sign = dot < 0 ? -1 : 1
  const state: Vec2 = [sign * raw[0], sign * raw[1]]
  const cross = from.state[0] * state[1] - from.state[1] * state[0]
  return { state, turn: from.turn + Math.atan2(cross, sign * dot) }
}

/** Product of raw-gauge overlaps between θa and θb on a partition refined like `carry`. */
function overlapProduct(coupling: Coupling, loop: Loop, thetaA: number, rawA: Vec2, thetaB: number, rawB: Vec2, depth = 0): number {
  const dot = rawA[0] * rawB[0] + rawA[1] * rawB[1]
  if (Math.abs(dot) >= COS_STEP || depth >= MAX_DEPTH) return dot
  const mid = 0.5 * (thetaA + thetaB)
  const [qx, qy] = loopPoint(loop, mid)
  const rawM = lowerState(qx, qy, coupling)
  return overlapProduct(coupling, loop, thetaA, rawA, mid, rawM, depth + 1) * overlapProduct(coupling, loop, mid, rawM, thetaB, rawB, depth + 1)
}

/**
 * Discrete Wilson loop: the product of overlaps ⟨ψ(θj)|ψ(θj+1)⟩ of numerically diagonalised lower
 * eigenvectors around the closed loop. Every eigenvector appears twice, so the product does not depend
 * on their arbitrary signs. For a real Hamiltonian it is real, and the geometric phase is its argument:
 * 0 if positive, π if negative.
 */
export function wilsonLoop(coupling: Coupling, loop: Loop, steps = 360) {
  let product = 1
  const first = lowerState(...loopPoint(loop, 0), coupling)
  let previous = first
  for (let j = 1; j <= steps; j++) {
    const thetaA = TAU * (j - 1) / steps, thetaB = TAU * j / steps
    const next = j === steps ? first : lowerState(...loopPoint(loop, thetaB), coupling)
    product *= overlapProduct(coupling, loop, thetaA, previous, thetaB, next)
    previous = next
  }
  return { product, phase: product < 0 ? Math.PI : 0, signReversed: product < 0 }
}

/** The intersections of the two sheets: the central cone and, when G ≠ 0, three outer ones at ρ = |F/G|. */
export function conicalIntersections({ K, F, G }: Coupling) {
  const points = [{ qx: 0, qy: 0, rho: 0, phi: 0, energy: 0, charge: 1 }]
  if (G !== 0 && F !== 0) {
    const rho = Math.abs(F / G)
    // F² + G²ρ² + 2FGρ cos 3φ vanishes only where ρ = |F/G| and cos 3φ = −sign(FG).
    const first = F * G > 0 ? Math.PI / 3 : 0
    for (let k = 0; k < 3; k++) {
      const phi = first + k * TAU / 3
      points.push({ qx: rho * Math.cos(phi), qy: rho * Math.sin(phi), rho, phi, energy: 0.5 * K * rho * rho, charge: -1 })
    }
  }
  return points
}

/**
 * Which intersections a loop encloses. `charge` sums the winding of the mixing angle that each one
 * contributes (+1 for the central cone, −1 for each outer cone); the eigenvector changes sign when the
 * count, equivalently the charge, is odd. `grazing` is the smallest distance from the loop to any
 * intersection.
 */
export function enclosedIntersections(coupling: Coupling, { radius, offset }: Loop) {
  let count = 0, charge = 0, grazing = Infinity
  for (const point of conicalIntersections(coupling)) {
    const distance = Math.hypot(point.qx + offset, point.qy)
    grazing = Math.min(grazing, Math.abs(distance - radius))
    if (distance < radius) { count += 1; charge += point.charge }
  }
  return { count, charge, grazing }
}

/**
 * Closed-form stationary points of the lower sheet. With G = 0 the minimum is a circle of radius F/K
 * (the trough) and the barrier vanishes. With G ≠ 0 three wells sit where cos 3φ = sign(FG) and three
 * saddles between them.
 */
export function stationaryPoints({ K, F, G }: Coupling) {
  const g = Math.abs(G), f = Math.abs(F)
  const wellAngle = F * G >= 0 ? 0 : Math.PI / 3, saddleAngle = F * G >= 0 ? Math.PI / 3 : 0
  const wells = { rho: f / (K - 2 * g), energy: -F * F / (2 * (K - 2 * g)), angles: [0, 1, 2].map(k => wellAngle + k * TAU / 3) }
  const saddles = { rho: f / (K + 2 * g), energy: -F * F / (2 * (K + 2 * g)), angles: [0, 1, 2].map(k => saddleAngle + k * TAU / 3) }
  return {
    /** Trough radius of the linear problem, ρ₀ = |F|/K. */
    troughRadius: f / K,
    /** Linear Jahn–Teller stabilisation energy, E_JT = F²/2K. */
    stabilisation: F * F / (2 * K),
    wells, saddles,
    /** Saddle minus well: 2F²|G|/(K² − 4G²), which is 4|G|/(K + 2|G|) times the well depth. */
    barrier: saddles.energy - wells.energy,
  }
}

export type LoopProfile = {
  coupling: Coupling
  loop: Loop
  steps: number
  /** Loop angle at each of the steps + 1 nodes, 0 to 2π. */
  thetas: number[]
  points: Vec2[]
  lower: number[]
  upper: number[]
  /** Sign-continued lower eigenvector at each node. */
  states: Vec2[]
  /** Signed rotation of that eigenvector since θ = 0, radians. */
  turns: number[]
  /** ⟨ψ(0)|ψ(θ)⟩ at each node; equal to cos(turn). */
  overlaps: number[]
  /** Rotation after the closed loop, a multiple of π. */
  netTurn: number
  /** Winding number of the mixing angle α around the loop, netTurn/π. */
  winding: number
  /** Discrete Wilson-loop product and the geometric phase it gives, 0 or π. */
  product: number
  phase: number
  signReversed: boolean
  enclosed: { count: number; charge: number; grazing: number }
}

const profiles = new Map<string, LoopProfile>()

/**
 * Everything the scene, the plate and the readouts need about one closed loop, sampled at `steps`
 * equal angles. Memoised on the parameter values because it runs on every animation tick.
 */
export function loopProfile(coupling: Coupling, loop: Loop, steps = 360): LoopProfile {
  const key = [coupling.K, coupling.F, coupling.G, loop.radius, loop.offset, steps].join('|')
  const cached = profiles.get(key)
  if (cached) return cached
  const thetas: number[] = [], points: Vec2[] = [], lower: number[] = [], upper: number[] = []
  const states: Vec2[] = [], turns: number[] = [], overlaps: number[] = []
  let carried: Carried = { state: lowerState(...loopPoint(loop, 0), coupling), turn: 0 }
  for (let j = 0; j <= steps; j++) {
    const theta = TAU * j / steps
    if (j > 0) carried = carry(coupling, loop, TAU * (j - 1) / steps, carried, theta)
    const point = loopPoint(loop, theta)
    const energies = adiabaticEnergies(point[0], point[1], coupling)
    thetas.push(theta); points.push(point); lower.push(energies.lower); upper.push(energies.upper)
    states.push(carried.state); turns.push(carried.turn)
    overlaps.push(carried.state[0] * states[0][0] + carried.state[1] * states[0][1])
  }
  const { product, phase, signReversed } = wilsonLoop(coupling, loop, steps)
  const netTurn = turns[steps]
  const profile: LoopProfile = {
    coupling, loop, steps, thetas, points, lower, upper, states, turns, overlaps,
    netTurn, winding: Math.round(netTurn / Math.PI) || 0, product, phase, signReversed,
    enclosed: enclosedIntersections(coupling, loop),
  }
  if (profiles.size > 24) profiles.delete(profiles.keys().next().value as string)
  profiles.set(key, profile)
  return profile
}

/** The carried eigenvector, its rotation and its overlap with the start at any loop angle in [0, 2π]. */
export function carriedState(profile: LoopProfile, theta: number) {
  const { coupling, loop, steps } = profile
  const clamped = Math.min(TAU, Math.max(0, theta))
  const node = Math.min(steps, Math.floor(clamped / TAU * steps + 1e-9))
  const from: Carried = { state: profile.states[node], turn: profile.turns[node] }
  const { state, turn } = clamped - profile.thetas[node] > 1e-12 ? carry(coupling, loop, profile.thetas[node], from, clamped) : from
  const start = profile.states[0]
  return { state, turn, overlap: state[0] * start[0] + state[1] * start[1] }
}

/** A loop that passes closer than this to an intersection (in ρ₀) has no defined geometric phase. */
export const GRAZING_TOLERANCE = 1e-6

/**
 * One frame of the Lab in its own units: lengths in ρ₀ = F/K, energies in E_JT = F²/2K, angles in
 * degrees. `fraction` is the timeline position, 0 to 1, mapped to the loop angle θ = 360° × fraction.
 * Whole-loop quantities (`phase`, `enclosed`, `netTurnDegrees`) do not depend on the fraction.
 */
export function labMeasurement(g: number, radius: number, offset: number, fraction: number) {
  const coupling = reducedCoupling(g), loop = fitLoop(radius, offset)
  const profile = loopProfile(coupling, loop)
  const stationary = stationaryPoints(coupling)
  const unit = stationary.stabilisation
  const theta = TAU * Math.min(1, Math.max(0, fraction))
  const point = loopPoint(loop, theta)
  const energies = adiabaticEnergies(point[0], point[1], coupling)
  const carried = carriedState(profile, theta)
  return {
    coupling, loop, profile, theta, point,
    /** E_JT in the reduced units, F²/2K = 0.5: divide a model energy by it to get E_JT. */
    unit,
    degrees: theta * 360 / TAU,
    /** Lower- and upper-sheet energy at the marker, in E_JT. */
    energy: energies.lower / unit,
    upperEnergy: energies.upper / unit,
    state: carried.state,
    overlap: carried.overlap,
    turnDegrees: carried.turn * 360 / TAU,
    /** False when the loop passes through an intersection, where the phase is not defined. */
    defined: profile.enclosed.grazing > GRAZING_TOLERANCE,
    phase: profile.phase,
    enclosed: profile.enclosed.count,
    netTurnDegrees: profile.netTurn * 360 / TAU,
    /** Closed-form landmarks in Lab units. */
    wells: { rho: stationary.wells.rho, energy: stationary.wells.energy / unit },
    saddles: { rho: stationary.saddles.rho, energy: stationary.saddles.energy / unit },
    barrier: stationary.barrier / unit,
    outerRadius: g > 0 ? 1 / g : Infinity,
    outerEnergy: g > 0 ? 1 / (g * g) : Infinity,
  }
}

/**
 * Geometric phase, modulo 2π, of a loop at constant coupling strength w around a cone opened by a
 * term m σy that makes the Hamiltonian complex. This is the two-state illustration of what spin–orbit
 * coupling does to the phase (Schön & Köppel, J. Chem. Phys. 108, 1503 (1998): it varies smoothly
 * between π and 0); the mapping of a real molecule's spin–orbit operator onto m is not modelled. The state
 * then sweeps a cone on the Bloch sphere and Berry's rule gives half its solid angle:
 * π(1 − m/√(m² + w²)). It returns to π as m → 0 and to 0 as m → ∞.
 */
export const openedConePhase = (strength: number, gap: number) => Math.PI * (1 - Math.abs(gap) / Math.hypot(gap, strength))

/** Equilibrium directions of the three atoms of an equilateral X₃ molecule: 0°, 120° and 240°. */
export const TRIMER_ANGLES = [0, TAU / 3, 2 * TAU / 3]

/**
 * In-plane displacements of the three atoms for the e′ pair of an equilateral X₃ molecule with equal
 * masses, per unit circumradius: d_k = conj(Q z_k)/√3 with Q = Qx + iQy and z_k the atom's direction.
 * The pattern carries no translation, rotation or breathing, and Σ|d_k|² = ρ². As Q goes once around
 * the origin each atom goes once around its own equilibrium site on a circle of radius ρ/√3. With this sign, Qx > 0
 * moves atom 1 outwards and closes the opposite side: an acute isosceles triangle.
 */
export function trimerDisplacements(qx: number, qy: number): Vec2[] {
  return TRIMER_ANGLES.map(angle => {
    const c = Math.cos(angle), s = Math.sin(angle)
    return [(qx * c - qy * s) / Math.sqrt(3), -(qx * s + qy * c) / Math.sqrt(3)] as Vec2
  })
}

/**
 * Atom positions for a unit-circumradius triangle displaced by `amplitude` × the e′ pattern, with the
 * three side lengths (opposite atoms 1, 2, 3) and interior angles in degrees (at atoms 1, 2, 3).
 */
export function trimerShape(qx: number, qy: number, amplitude: number) {
  const moves = trimerDisplacements(qx, qy)
  const atoms = TRIMER_ANGLES.map((angle, k) => [Math.cos(angle) + amplitude * moves[k][0], Math.sin(angle) + amplitude * moves[k][1]] as Vec2)
  const side = (i: number, j: number) => Math.hypot(atoms[i][0] - atoms[j][0], atoms[i][1] - atoms[j][1])
  const sides = [side(1, 2), side(2, 0), side(0, 1)]
  const angles = [0, 1, 2].map(k => {
    const a = sides[k], b = sides[(k + 1) % 3], c = sides[(k + 2) % 3]
    return Math.acos((b * b + c * c - a * a) / (2 * b * c)) * 360 / TAU
  })
  return { atoms, sides, angles }
}
