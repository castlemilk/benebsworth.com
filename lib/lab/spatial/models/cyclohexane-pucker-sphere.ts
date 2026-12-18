/**
 * Cremer-Pople puckering coordinates of a six-membered ring, and a cyclohexane carbon skeleton
 * drawn at any point (Q, θ, φ) of the puckering sphere.
 *
 * Conventions and units.
 * - Lengths in ångström (Å), angles in radians inside this module unless a name ends in `Deg`,
 *   energies in kJ/mol (1 kcal = 4.184 kJ), temperature in kelvin, rates in s⁻¹.
 * - Ring atoms are numbered j = 1..6 (array index j − 1). Following Cremer and Pople (1975),
 *   the mean plane passes through the centroid with unit normal n = R′ × R″ / |R′ × R″|, where
 *   R′ = Σ R_j sin(2π(j − 1)/N) and R″ = Σ R_j cos(2π(j − 1)/N). The positive side of n is the
 *   "top" of the ring: seen from there the numbering runs clockwise.
 * - Out-of-plane displacements z_j = R_j · n obey Σ z_j = 0, Σ z_j cos(2π(j − 1)/6) = 0 and
 *   Σ z_j sin(2π(j − 1)/6) = 0, leaving three puckering degrees of freedom:
 *     z_j = √(1/3) q₂ cos(φ + 2π·2(j − 1)/6) + √(1/6) q₃ (−1)^(j−1),
 *     q₂ = Q sin θ ≥ 0,  q₃ = Q cos θ,  Q² = Σ z_j²,  0 ≤ θ ≤ π,  0 ≤ φ < 2π.
 *   θ = 0 and θ = π are the two chairs, θ = π/2 holds six boats (φ = 0°, 60°, …) and six
 *   twist-boats (φ = 30°, 90°, …).
 * - Model frame of the drawn ring: z along n, atom 1 on the +y axis, numbering clockwise seen
 *   from +z. This is the frame of Cremer and Pople's Table I.
 *
 * What is geometry and what is literature.
 * - Everything about shape is computed here: the coordinate transform and its inverse, the
 *   landmark colatitudes, the ideal amplitudes, and a least-angle-strain skeleton (bond length
 *   fixed, C-C-C angles as close to tetrahedral as the prescribed pucker allows).
 * - Energies are NOT computed. `LITERATURE` holds measured or calculated values with their
 *   sources; `flipGuideCurve` only joins them with a smooth guide for the plate.
 */
import type { Vec3 } from '../types'

export const TAU = 2 * Math.PI
export const DEG = Math.PI / 180
export const RING = 6

/** C-C bond length of the drawn ring, Å. */
export const BOND_LENGTH = 1.53
/** Tetrahedral angle, arccos(−1/3) = 109.4712°. */
export const TETRAHEDRAL = Math.acos(-1 / 3)

/** tan θ = √(3/2): four neighbouring atoms coplanar on a regular hexagonal projection. */
export const HALF_CHAIR_COLATITUDE = Math.atan(Math.sqrt(3 / 2))
/** tan θ = √2: five atoms coplanar on a regular hexagonal projection. */
export const ENVELOPE_COLATITUDE = Math.atan(Math.SQRT2)

export const KCAL_TO_KJ = 4.184
/** CODATA 2018 exact SI values. */
export const BOLTZMANN = 1.380649e-23
export const PLANCK = 6.62607015e-34
export const GAS_CONSTANT = 8.314462618

/**
 * Literature values. None of these is an output of the geometric model.
 * - halfChair: activation enthalpy of the chair to twist-boat step, 10.8 kcal/mol, with activation
 *   entropy 2.8 cal/(mol K), from NMR line shapes of cyclohexane-d11 (Anet and Bourn 1967).
 * - twistBoat: chair to twist-boat energy difference, 5.5 kcal/mol, by low-temperature infrared
 *   spectroscopy (Squillacote, Sheridan, Chapman and Anet 1975, as quoted by Carey and Sundberg
 *   2007, who say "energy" without naming the thermodynamic function).
 * - boat: 1 to 2 kcal/mol above the twist-boat, where it is the transition state between twist
 *   forms (Carey and Sundberg 2007, section 2.2.2, citing Leventis, Hanna and Sotiriou-Leventis
 *   1997 and Sauers 2000). A textbook range, not one measurement.
 * - electronDiffraction: gas-phase chair, C-C 1.528 Å, C-C-C 111.05°, torsion 55.9°
 *   (Geise, Buys and Mijlhoff 1971, as quoted by Carey and Sundberg 2007).
 */
export const LITERATURE = {
  halfChairKcal: 10.8,
  activationEntropyCal: 2.8,
  twistBoatKcal: 5.5,
  boatAboveTwistKcal: [1, 2] as const,
  electronDiffraction: { bond: 1.528, angleDeg: 111.05, torsionDeg: 55.9 },
} as const

export const HALF_CHAIR_KJ = LITERATURE.halfChairKcal * KCAL_TO_KJ
export const TWIST_BOAT_KJ = LITERATURE.twistBoatKcal * KCAL_TO_KJ
export const BOAT_KJ_RANGE: [number, number] = [
  (LITERATURE.twistBoatKcal + LITERATURE.boatAboveTwistKcal[0]) * KCAL_TO_KJ,
  (LITERATURE.twistBoatKcal + LITERATURE.boatAboveTwistKcal[1]) * KCAL_TO_KJ,
]
export const BOAT_KJ_MID = (BOAT_KJ_RANGE[0] + BOAT_KJ_RANGE[1]) / 2
/** Activation entropy in J/(mol K). */
export const ACTIVATION_ENTROPY = LITERATURE.activationEntropyCal * KCAL_TO_KJ

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const unit = (a: Vec3): Vec3 => { const n = norm(a); return [a[0] / n, a[1] / n, a[2] / n] }
const clampUnit = (value: number) => Math.max(-1, Math.min(1, value))

// ---------------------------------------------------------------------------------------------
// Puckering coordinates: forward (shape to displacements) and inverse (coordinates to shape).
// ---------------------------------------------------------------------------------------------

/** The six displacements z_j (Å) at total amplitude Q (Å), colatitude θ and phase φ (radians). */
export function displacements(Q: number, theta: number, phi: number): number[] {
  const q2 = Q * Math.sin(theta)
  const q3 = Q * Math.cos(theta)
  return Array.from({ length: RING }, (_, i) =>
    Math.sqrt(1 / 3) * q2 * Math.cos(phi + (TAU * 2 * i) / RING) + Math.sqrt(1 / 6) * q3 * (i % 2 ? -1 : 1))
}

export type MeanPlane = { centroid: Vec3; normal: Vec3; z: number[] }

/** Cremer-Pople mean plane of any N-membered ring given in ring order. */
export function meanPlane(points: Vec3[]): MeanPlane {
  const N = points.length
  const centroid: Vec3 = [0, 0, 0]
  for (const p of points) for (let k = 0; k < 3; k++) centroid[k] += p[k] / N
  const rp: Vec3 = [0, 0, 0]
  const rpp: Vec3 = [0, 0, 0]
  points.forEach((p, j) => {
    const s = Math.sin((TAU * j) / N)
    const c = Math.cos((TAU * j) / N)
    for (let k = 0; k < 3; k++) { rp[k] += (p[k] - centroid[k]) * s; rpp[k] += (p[k] - centroid[k]) * c }
  })
  const normal = unit(cross(rp, rpp))
  return { centroid, normal, z: points.map(p => dot(sub(p, centroid), normal)) }
}

export type PuckerAmplitudes = {
  z: number[]
  normal: Vec3
  /** Amplitude-phase pairs for m = 2, 3, …; phases in [0, 2π). */
  pairs: { m: number; q: number; phi: number }[]
  /** The single signed amplitude q_{N/2} of an even ring; undefined for odd N. */
  crown?: number
  /** Total amplitude, Q² = Σ z_j². */
  Q: number
}

/** General Cremer-Pople amplitudes and phases of an N-membered ring (N ≥ 4). */
export function puckerAmplitudes(points: Vec3[]): PuckerAmplitudes {
  const N = points.length
  const { normal, z } = meanPlane(points)
  const last = N % 2 ? (N - 1) / 2 : N / 2 - 1
  const pairs: PuckerAmplitudes['pairs'] = []
  for (let m = 2; m <= last; m++) {
    let a = 0
    let b = 0
    z.forEach((value, j) => { a += value * Math.cos((TAU * m * j) / N); b += value * Math.sin((TAU * m * j) / N) })
    a *= Math.sqrt(2 / N)
    b *= -Math.sqrt(2 / N)
    pairs.push({ m, q: Math.hypot(a, b), phi: (Math.atan2(b, a) + TAU) % TAU })
  }
  const crown = N % 2 ? undefined : z.reduce((sum, value, j) => sum + value * (j % 2 ? -1 : 1), 0) / Math.sqrt(N)
  return { z, normal, pairs, crown, Q: Math.hypot(...z) }
}

export type SphereCoordinates = { Q: number; theta: number; phi: number; q2: number; q3: number; z: number[]; normal: Vec3 }

/** Inverse transform for a six-membered ring: Cartesian coordinates to (Q, θ, φ). */
export function puckerFromCoordinates(points: Vec3[]): SphereCoordinates {
  if (points.length !== RING) throw new Error('puckerFromCoordinates needs six ring atoms')
  const { z, normal, pairs, crown, Q } = puckerAmplitudes(points)
  const q2 = pairs[0].q
  const q3 = crown ?? 0
  return { Q, theta: Math.atan2(q2, q3), phi: pairs[0].phi, q2, q3, z, normal }
}

// ---------------------------------------------------------------------------------------------
// Closed forms for the strain-free shapes.
// ---------------------------------------------------------------------------------------------

/**
 * Amplitude of a D3d chair with bond length L and C-C-C angle α. Neighbours differ in height by
 * 2h and second neighbours share a height, so L² = ρ² + 4h² and 3ρ² = 2L²(1 − cos α) for a
 * projected hexagon of radius ρ. Hence h = (L/2)√((1 + 2 cos α)/3) and Q = √6 h.
 */
export const chairAmplitude = (L: number, alpha: number) => L * Math.sqrt((1 + 2 * Math.cos(alpha)) / 2)

/** Ring torsion of that chair: cos ω = −cos α / (1 + cos α), 60° at the tetrahedral angle. */
export const chairTorsion = (alpha: number) => Math.acos(-Math.cos(alpha) / (1 + Math.cos(alpha)))

/**
 * Amplitude of the C2v boat with every bond L and every angle α. Atoms 2, 3, 5, 6 form a
 * rectangle and atoms 1, 4 stand h = L√(sin²α − sin²(α/2)) above it, so the six displacements
 * are (2h/3, −h/3, −h/3, 2h/3, −h/3, −h/3) and Q = 2h/√3.
 */
export const boatAmplitude = (L: number, alpha: number) =>
  (2 / Math.sqrt(3)) * L * Math.sqrt(Math.sin(alpha) ** 2 - Math.sin(alpha / 2) ** 2)

/**
 * Amplitude of the D2 twist-boat with every bond L and every angle α. With atoms 1 and 4 on a
 * twofold axis at (±a, 0, 0) and the others at (±b, ±c, ±e): (a − b)² = L²(1 + cos α)/2,
 * b² + e² = L²/4 and e² − b(a − b) = (L²/2) cos α. The displacements are (0, e, −e, 0, e, −e) up
 * to sign and order, so Q = 2e.
 */
export function twistBoatAmplitude(L: number, alpha: number) {
  const A = Math.sqrt((1 + Math.cos(alpha)) / 2)
  const b = (-A + Math.sqrt(A * A + 2 * (0.5 - Math.cos(alpha)))) / 2
  return 2 * L * Math.sqrt(0.25 - b * b)
}

// ---------------------------------------------------------------------------------------------
// The 38 landmarks of the sphere.
// ---------------------------------------------------------------------------------------------

export type LandmarkKind = 'chair' | 'half-chair' | 'envelope' | 'twist-boat' | 'boat'
export type Landmark = {
  kind: LandmarkKind
  /** Degrees. */
  thetaDeg: number
  phiDeg: number
  name: string
  /** Role on the cyclohexane surface: a minimum, a transition state, or a purely geometric landmark. */
  role: 'minimum' | 'transition state' | 'landmark'
}

const carbon = (index: number) => `C${index + 1}`

function describe(kind: LandmarkKind, theta: number, phi: number): string {
  const z = displacements(1, theta, phi)
  const order = z.map((value, i) => ({ i, value })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  if (kind === 'chair') return theta < 1 ? 'chair, odd carbons up' : 'inverted chair, odd carbons down'
  if (kind === 'boat') {
    const pair = [order[0].i, order[1].i].sort((a, b) => a - b)
    return `boat, ${carbon(pair[0])} and ${carbon(pair[1])} ${order[0].value > 0 ? 'up' : 'down'}`
  }
  if (kind === 'twist-boat') {
    const pair = [order[4].i, order[5].i].sort((a, b) => a - b)
    return `twist-boat, axis through ${carbon(pair[0])} and ${carbon(pair[1])}`
  }
  if (kind === 'envelope') return `envelope, flap ${carbon(order[0].i)} ${order[0].value > 0 ? 'up' : 'down'}`
  const down = order[0].value < 0 ? order[0].i : order[1].i
  const up = order[0].value < 0 ? order[1].i : order[0].i
  return `half-chair, ${carbon(down)} down and ${carbon(up)} up`
}

/** Two chairs, twelve half-chairs, twelve envelopes, six twist-boats and six boats. */
export const LANDMARKS: Landmark[] = (() => {
  const list: Landmark[] = []
  const add = (kind: LandmarkKind, theta: number, phiDeg: number, role: Landmark['role']) =>
    list.push({ kind, thetaDeg: theta / DEG, phiDeg, name: describe(kind, theta, phiDeg * DEG), role })
  add('chair', 0, 0, 'minimum')
  add('chair', Math.PI, 0, 'minimum')
  for (let k = 0; k < 6; k++) {
    add('boat', Math.PI / 2, 60 * k, 'transition state')
    add('twist-boat', Math.PI / 2, 30 + 60 * k, 'minimum')
    for (const hemisphere of [0, 1]) {
      add('envelope', hemisphere ? Math.PI - ENVELOPE_COLATITUDE : ENVELOPE_COLATITUDE, 60 * k, 'landmark')
      add('half-chair', hemisphere ? Math.PI - HALF_CHAIR_COLATITUDE : HALF_CHAIR_COLATITUDE, 30 + 60 * k, 'transition state')
    }
  }
  return list
})()

/** Great-circle angle between two points of the sphere, radians. */
export function greatCircle(theta1: number, phi1: number, theta2: number, phi2: number) {
  return Math.acos(clampUnit(Math.cos(theta1) * Math.cos(theta2) + Math.sin(theta1) * Math.sin(theta2) * Math.cos(phi1 - phi2)))
}

export function nearestLandmark(theta: number, phi: number): { landmark: Landmark; distance: number } {
  let best = LANDMARKS[0]
  let distance = Infinity
  for (const landmark of LANDMARKS) {
    const d = greatCircle(theta, phi, landmark.thetaDeg * DEG, landmark.phiDeg * DEG)
    if (d < distance - 1e-12) { distance = d; best = landmark }
  }
  return { landmark: best, distance }
}

/**
 * Largest distance (in units of the projected radius times the displacement scale) of the listed
 * atoms from their best common plane, taking the projection to be a regular hexagon as Cremer
 * and Pople do when they define the half-chair and the envelope. Zero means coplanar.
 */
export function coplanarityDefect(z: number[], atoms: number[]): number {
  // Least-squares plane z = a + b x + c y over the listed atoms of the unit hexagon.
  const rows = atoms.map(i => [1, Math.sin((TAU * i) / RING), Math.cos((TAU * i) / RING), z[i]])
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const v = [0, 0, 0]
  for (const row of rows) for (let a = 0; a < 3; a++) { v[a] += row[a] * row[3]; for (let b = 0; b < 3; b++) m[a][b] += row[a] * row[b] }
  const coefficients = solveLinear(m, v)
  if (!coefficients) return NaN
  return Math.max(...rows.map(row => Math.abs(row[3] - coefficients[0] - coefficients[1] * row[1] - coefficients[2] * row[2])))
}

// ---------------------------------------------------------------------------------------------
// A ring to draw: fixed bond length, angles as near tetrahedral as the pucker allows.
// ---------------------------------------------------------------------------------------------

/** Gaussian elimination with partial pivoting; null when the matrix is singular. */
export function solveLinear(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length
  const a = matrix.map((row, i) => [...row, rhs[i]])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[pivot][c])) pivot = r
    if (Math.abs(a[pivot][c]) < 1e-13) return null
    const swap = a[c]; a[c] = a[pivot]; a[pivot] = swap
    for (let r = c + 1; r < n; r++) {
      const f = a[r][c] / a[c][c]
      if (f !== 0) for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = a[r][n]
    for (let k = r + 1; k < n; k++) s -= a[r][k] * x[k]
    x[r] = s / a[r][r]
  }
  return x
}

export type RingGeometry = {
  /** Carbon positions in the model frame, Å. */
  positions: Vec3[]
  /** C-C-C angle at each carbon, radians. */
  angles: number[]
  /** Ring torsion about the bond from atom j to atom j + 1, radians, in (−π, π]. */
  torsions: number[]
  /** Root-mean-square deviation of the six C-C-C angles from tetrahedral, radians. */
  angleStrain: number
  /** Residual of the planar closure condition, Å; zero to rounding. */
  closure: number
  /** Norm of the constrained gradient of the angle strain; zero at the minimum. */
  stationarity: number
  iterations: number
}

const bondAngleAt = (p: number[], d: number[], beta: number[], j: number, L: number) => {
  const i = (j + RING - 1) % RING
  return Math.acos(clampUnit(-(p[i] * p[j] * Math.cos(beta[i] - beta[j]) + d[i] * d[j]) / (L * L)))
}

/**
 * Carbon skeleton at (Q, θ, φ) with every bond equal to L.
 *
 * The puckering coordinates fix only the heights z_j. Each bond then has a known projected length
 * p_j = √(L² − (z_{j+1} − z_j)²), and the projection is a closed hexagon with those six sides,
 * which leaves three in-plane freedoms. They are set by minimising Σ (α_j − α_tet)² over the six
 * C-C-C angles: Gauss-Newton on the six bond azimuths with the two closure equations and the
 * overall rotation held by Lagrange multipliers, started from the hexagon inscribed in a circle.
 * No energy is implied; it is a rule for drawing a ring whose bonds do not stretch.
 */
export function ringGeometry(Q: number, theta: number, phi: number, L = BOND_LENGTH): RingGeometry {
  const z = displacements(Q, theta, phi)
  const d = z.map((value, j) => z[(j + 1) % RING] - value)
  const p = d.map(value => Math.sqrt(L * L - value * value))

  // Start: the cyclic hexagon with these sides, traversed clockwise from atom 1 on +y.
  let lo = Math.max(...p) / 2
  let hi = 4 * L
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2
    if (p.reduce((sum, side) => sum + Math.asin(Math.min(1, side / (2 * mid))), 0) > Math.PI) lo = mid
    else hi = mid
  }
  const radius = (lo + hi) / 2
  let beta: number[] = []
  let turned = 0
  for (let j = 0; j < RING; j++) {
    const half = Math.asin(Math.min(1, p[j] / (2 * radius)))
    // Atom at clockwise angle `turned` from +y; the chord to the next atom points along −(turned + half).
    beta.push(-(turned + half))
    turned += 2 * half
  }

  const residuals = (b: number[]) => b.map((_, j) => bondAngleAt(p, d, b, j, L) - TETRAHEDRAL)
  const closureOf = (b: number[]): [number, number] => [
    b.reduce((sum, angle, j) => sum + p[j] * Math.cos(angle), 0),
    b.reduce((sum, angle, j) => sum + p[j] * Math.sin(angle), 0),
  ]
  const jacobian = (b: number[]) => {
    const J = Array.from({ length: RING }, () => new Array<number>(RING).fill(0))
    for (let j = 0; j < RING; j++) {
      const i = (j + RING - 1) % RING
      const t = b[i] - b[j]
      const cosAlpha = clampUnit(-(p[i] * p[j] * Math.cos(t) + d[i] * d[j]) / (L * L))
      const g = -(p[i] * p[j] * Math.sin(t)) / (L * L) / Math.sqrt(Math.max(1e-12, 1 - cosAlpha * cosAlpha))
      J[j][i] += g
      J[j][j] -= g
    }
    return J
  }
  const constraintRows = (b: number[]) => [
    b.map((angle, j) => -p[j] * Math.sin(angle)),
    b.map((angle, j) => p[j] * Math.cos(angle)),
    new Array<number>(RING).fill(1),
  ]
  const merit = (b: number[]) => {
    const c = closureOf(b)
    return residuals(b).reduce((sum, r) => sum + r * r, 0) + 1e3 * (c[0] * c[0] + c[1] * c[1])
  }

  let damping = 1e-6
  let iterations = 0
  for (; iterations < 120; iterations++) {
    const r = residuals(beta)
    const c = closureOf(beta)
    const J = jacobian(beta)
    const A = constraintRows(beta)
    const matrix = Array.from({ length: 9 }, () => new Array<number>(9).fill(0))
    const rhs = new Array<number>(9).fill(0)
    for (let a = 0; a < RING; a++) {
      for (let b = 0; b < RING; b++) for (let k = 0; k < RING; k++) matrix[a][b] += J[k][a] * J[k][b]
      matrix[a][a] += damping
      for (let k = 0; k < RING; k++) rhs[a] -= J[k][a] * r[k]
      for (let k = 0; k < 3; k++) { matrix[RING + k][a] = A[k][a]; matrix[a][RING + k] = A[k][a] }
    }
    rhs[6] = -c[0]
    rhs[7] = -c[1]
    const solution = solveLinear(matrix, rhs)
    if (!solution) { damping *= 10; continue }
    let step = solution.slice(0, RING)
    const largest = Math.max(...step.map(Math.abs))
    if (largest > 0.3) step = step.map(value => (value * 0.3) / largest)
    const trial = beta.map((angle, j) => angle + step[j])
    if (largest < 1e-6 || merit(trial) <= merit(beta)) {
      beta = trial
      damping = Math.max(damping / 4, 1e-12)
      if (largest < 1e-13) { iterations++; break }
    } else {
      damping *= 8
      if (damping > 1e6) break
    }
  }
  // Restore closure to rounding with minimum-norm corrections.
  for (let k = 0; k < 3; k++) {
    const c = closureOf(beta)
    const A = constraintRows(beta).slice(0, 2)
    const gram = [[0, 0], [0, 0]]
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let j = 0; j < RING; j++) gram[a][b] += A[a][j] * A[b][j]
    const lambda = solveLinear(gram, [-c[0], -c[1]])
    if (!lambda) break
    beta = beta.map((angle, j) => angle + A[0][j] * lambda[0] + A[1][j] * lambda[1])
  }

  // Constrained gradient: the part of Jᵀr not spanned by the constraint rows.
  const r = residuals(beta)
  const J = jacobian(beta)
  const A = constraintRows(beta)
  const gradient = new Array<number>(RING).fill(0)
  for (let a = 0; a < RING; a++) for (let k = 0; k < RING; k++) gradient[a] += J[k][a] * r[k]
  const gram = Array.from({ length: 3 }, () => new Array<number>(3).fill(0))
  const projected = new Array<number>(3).fill(0)
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) for (let j = 0; j < RING; j++) gram[a][b] += A[a][j] * A[b][j]
    for (let j = 0; j < RING; j++) projected[a] += A[a][j] * gradient[j]
  }
  const multipliers = solveLinear(gram, projected) ?? [0, 0, 0]
  const stationarity = Math.hypot(...gradient.map((value, j) => value - A[0][j] * multipliers[0] - A[1][j] * multipliers[1] - A[2][j] * multipliers[2]))

  // Build positions, centre them, and turn atom 1 onto +y.
  const raw: Vec3[] = [[0, 0, z[0]]]
  for (let j = 0; j < RING - 1; j++) raw.push([raw[j][0] + p[j] * Math.cos(beta[j]), raw[j][1] + p[j] * Math.sin(beta[j]), z[j + 1]])
  const cx = raw.reduce((sum, point) => sum + point[0], 0) / RING
  const cy = raw.reduce((sum, point) => sum + point[1], 0) / RING
  const centred = raw.map(point => [point[0] - cx, point[1] - cy, point[2]] as Vec3)
  const turn = Math.atan2(centred[0][0], centred[0][1])
  const positions = centred.map(([x, y, height]) => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), height] as Vec3)

  const closure = Math.hypot(...closureOf(beta))
  return {
    positions,
    angles: ringAngles(positions),
    torsions: ringTorsions(positions),
    angleStrain: Math.sqrt(r.reduce((sum, value) => sum + value * value, 0) / RING),
    closure,
    stationarity,
    iterations,
  }
}

/** C-C-C angle at each atom of a ring given in order, radians. */
export function ringAngles(points: Vec3[]): number[] {
  const N = points.length
  return points.map((point, j) => {
    const a = sub(points[(j + N - 1) % N], point)
    const b = sub(points[(j + 1) % N], point)
    return Math.acos(clampUnit(dot(a, b) / (norm(a) * norm(b))))
  })
}

/** Torsion about the bond from atom j to atom j + 1 (atoms j − 1, j, j + 1, j + 2), radians. */
export function ringTorsions(points: Vec3[]): number[] {
  const N = points.length
  return points.map((point, j) => {
    const b0 = sub(points[(j + N - 1) % N], point)
    const b1 = unit(sub(points[(j + 1) % N], point))
    const b2 = sub(points[(j + 2) % N], points[(j + 1) % N])
    const v = sub(b0, b1.map(value => value * dot(b0, b1)) as Vec3)
    const w = sub(b2, b1.map(value => value * dot(b2, b1)) as Vec3)
    return Math.atan2(dot(cross(b1, v), w), dot(v, w))
  })
}

export type Substituents = {
  /** Unit vector of the bond on the top (+n) face of each carbon. */
  top: Vec3[]
  /** Unit vector of the bond on the bottom face of each carbon. */
  bottom: Vec3[]
  /** Acute angle between each bond and the ring axis n: 0 is axial, 70.5° is an ideal equatorial bond. */
  topTilt: number[]
  bottomTilt: number[]
}

/**
 * The two exocyclic bonds at each carbon: in the plane that bisects the C-C-C angle, on either
 * side of the local C-C-C plane, with a tetrahedral angle between them. At a tetrahedral carbon
 * this reproduces the exact axial and equatorial directions of the chair.
 */
export function substituents(positions: Vec3[], normal: Vec3 = [0, 0, 1]): Substituents {
  const N = positions.length
  const half = TETRAHEDRAL / 2
  const top: Vec3[] = []
  const bottom: Vec3[] = []
  positions.forEach((point, j) => {
    const a = unit(sub(positions[(j + N - 1) % N], point))
    const b = unit(sub(positions[(j + 1) % N], point))
    const outward = unit([-(a[0] + b[0]), -(a[1] + b[1]), -(a[2] + b[2])])
    const face = unit(cross(a, b))
    top.push(unit([0, 1, 2].map(k => Math.cos(half) * outward[k] + Math.sin(half) * face[k]) as Vec3))
    bottom.push(unit([0, 1, 2].map(k => Math.cos(half) * outward[k] - Math.sin(half) * face[k]) as Vec3))
  })
  const tilt = (bond: Vec3) => Math.acos(Math.min(1, Math.abs(dot(bond, normal))))
  return { top, bottom, topTilt: top.map(tilt), bottomTilt: bottom.map(tilt) }
}

/** True when the top-face bond of carbon index i (0-based) is the axial one in the θ = 0 chair. */
export const axialAtNorthIsTop = (index: number) => index % 2 === 0

// ---------------------------------------------------------------------------------------------
// Kinetics from the literature barrier.
// ---------------------------------------------------------------------------------------------

/** Eyring rate constant, s⁻¹, for activation enthalpy (kJ/mol) and entropy (J/(mol K)) at T kelvin. */
export function eyringRate(enthalpyKj: number, entropyJ: number, temperature: number) {
  return (BOLTZMANN * temperature) / PLANCK * Math.exp(entropyJ / GAS_CONSTANT) * Math.exp((-enthalpyKj * 1000) / (GAS_CONSTANT * temperature))
}

/** Free energy of activation ΔG‡ = ΔH‡ − TΔS‡ in kJ/mol. */
export const activationFreeEnergy = (enthalpyKj: number, entropyJ: number, temperature: number) => enthalpyKj - (temperature * entropyJ) / 1000

/** Rate at which a chair reaches a twist-boat, from the measured ΔH‡ and ΔS‡. */
export const chairEscapeRate = (temperature: number) => eyringRate(HALF_CHAIR_KJ, ACTIVATION_ENTROPY, temperature)

/** Boltzmann factor exp(−ΔE/RT) for an energy gap in kJ/mol. */
export const boltzmannFactor = (gapKj: number, temperature: number) => Math.exp((-gapKj * 1000) / (GAS_CONSTANT * temperature))

/**
 * A guide curve for the plate: literature energies at the chair (0), the half-chair, the
 * twist-boat, the second half-chair and the inverted chair, joined by half-cosine arcs along a
 * meridian through a twist-boat. Only the five anchor values are data.
 */
export function flipGuideCurve(thetaDeg: number): number {
  const pass = HALF_CHAIR_COLATITUDE / DEG
  const anchors: [number, number][] = [[0, 0], [pass, HALF_CHAIR_KJ], [90, TWIST_BOAT_KJ], [180 - pass, HALF_CHAIR_KJ], [180, 0]]
  const t = Math.max(0, Math.min(180, thetaDeg))
  for (let i = 0; i < anchors.length - 1; i++) {
    const [t0, e0] = anchors[i]
    const [t1, e1] = anchors[i + 1]
    if (t <= t1) return e0 + (e1 - e0) * (1 - Math.cos((Math.PI * (t - t0)) / (t1 - t0))) / 2
  }
  return 0
}

// ---------------------------------------------------------------------------------------------
// The state the lesson, the readouts and the plate share.
// ---------------------------------------------------------------------------------------------

export type PuckerParams = { theta: number; phi: number; Q: number }

export type PuckerState = {
  /** Slider values, degrees and Å. */
  target: { thetaDeg: number; phiDeg: number; Q: number }
  /** Timeline position: fraction of the meridian path from the θ = 0 chair to the target. */
  fraction: number
  /** The shape on stage. */
  thetaDeg: number
  phiDeg: number
  Q: number
  q2: number
  q3: number
  z: number[]
  ring: RingGeometry
  bonds: Substituents
  nearest: { landmark: Landmark; distanceDeg: number }
  /** Literature energy text for the nearest landmark when the shape sits on it, else null. */
  onLandmark: boolean
  angleMinDeg: number
  angleMaxDeg: number
}

/** Tolerance, in degrees of arc, inside which a shape is reported as sitting on a landmark. */
export const LANDMARK_TOLERANCE_DEG = 0.5

/** The scene, the readouts and the plate ask for the same state each frame; solve it once. */
const stateCache = new Map<string, PuckerState>()

export function puckerState(params: PuckerParams, fraction = 1): PuckerState {
  const key = `${params.theta}|${params.phi}|${params.Q}|${fraction}`
  const cached = stateCache.get(key)
  if (cached) return cached
  const state = solveState(params, fraction)
  if (stateCache.size >= 16) stateCache.delete(stateCache.keys().next().value as string)
  stateCache.set(key, state)
  return state
}

function solveState(params: PuckerParams, fraction: number): PuckerState {
  const f = Math.max(0, Math.min(1, fraction))
  const thetaTarget = Math.max(0, Math.min(180, params.theta))
  const phiDeg = ((params.phi % 360) + 360) % 360
  const Q = Math.max(0.05, params.Q)
  const thetaDeg = thetaTarget * f
  const theta = thetaDeg * DEG
  const phi = phiDeg * DEG
  const z = displacements(Q, theta, phi)
  const ring = ringGeometry(Q, theta, phi)
  const bonds = substituents(ring.positions)
  const found = nearestLandmark(theta, phi)
  const distanceDeg = found.distance / DEG
  const anglesDeg = ring.angles.map(angle => angle / DEG)
  return {
    target: { thetaDeg: thetaTarget, phiDeg, Q },
    fraction: f,
    thetaDeg,
    phiDeg,
    Q,
    q2: Q * Math.sin(theta),
    q3: Q * Math.cos(theta),
    z,
    ring,
    bonds,
    nearest: { landmark: found.landmark, distanceDeg },
    onLandmark: distanceDeg <= LANDMARK_TOLERANCE_DEG,
    angleMinDeg: Math.min(...anglesDeg),
    angleMaxDeg: Math.max(...anglesDeg),
  }
}

/** Literature energy above the chair for a landmark kind, as display text with its kind of evidence. */
export function literatureEnergy(kind: LandmarkKind): string {
  if (kind === 'chair') return '0 kJ/mol, the reference'
  if (kind === 'half-chair') return `${HALF_CHAIR_KJ.toFixed(1)} kJ/mol above the chair (measured ΔH‡)`
  if (kind === 'twist-boat') return `${TWIST_BOAT_KJ.toFixed(1)} kJ/mol above the chair (measured)`
  if (kind === 'boat') return `${BOAT_KJ_RANGE[0].toFixed(0)} to ${BOAT_KJ_RANGE[1].toFixed(0)} kJ/mol above the chair (textbook range)`
  return 'no literature value used'
}
