/**
 * Backbone torsions and the helix they wind.
 *
 * A polypeptide backbone with fixed bond lengths, fixed bond angles and planar trans peptide groups has
 * two free torsions per residue. Repeating one (φ, ψ) pair makes every residue a rigid copy of the last,
 * so the chain is a helix: a rotation θ about an axis combined with a rise d along it.
 *
 * Units and conventions
 * - Lengths in ångström, angles in degrees.
 * - Torsions follow IUPAC-IUB (1970): φ = C(i−1)–N(i)–Cα(i)–C(i), ψ = N(i)–Cα(i)–C(i)–N(i+1),
 *   ω = Cα(i)–C(i)–N(i+1)–Cα(i+1). Trans is 180°, cis is 0°, and a positive torsion turns the far bond
 *   clockwise when you look along the central bond.
 * - Residues per turn n = 360°/θ with 0° < θ ≤ 180°, signed positive for a right-handed helix and
 *   negative for a left-handed one. Rise d and pitch |n|·d are reported as non-negative lengths.
 * - Bond lengths and angles are the Engh & Huber (1991) peptide values. The amide hydrogen, which X-ray
 *   data do not locate, is placed as in Kabsch & Sander (1983): 1.0 Å from N, antiparallel to the C=O
 *   bond of the preceding residue.
 */

export type Vec = [number, number, number]

const RAD = Math.PI / 180
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const length = (a: Vec) => Math.hypot(a[0], a[1], a[2])
const unit = (a: Vec): Vec => scale(a, 1 / length(a))

/** Engh & Huber (1991), Acta Cryst. A47, 392: peptide bond lengths (Å) and angles (degrees). */
export type BackboneGeometry = {
  nCa: number; caC: number; cN: number; cO: number; nH: number
  nCaC: number; caCN: number; cNCa: number; caCO: number; omega: number
}
export const BACKBONE: BackboneGeometry = {
  nCa: 1.458, caC: 1.525, cN: 1.329, cO: 1.231,
  /** Conventional amide N–H length (Kabsch & Sander 1983). */
  nH: 1.0,
  nCaC: 111.2, caCN: 116.2, cNCa: 121.7, caCO: 120.8,
  /** Planar trans peptide. */
  omega: 180,
}

/** A conventional loose geometric hydrogen-bond test: donor N to acceptor O distance and the angle at H. */
export const HYDROGEN_BOND = { minNO: 2.6, maxNO: 3.5, minAngle: 120 } as const

/**
 * Natural extension reference frame: the point D with |CD| = bond, angle B–C–D = angle and
 * torsion A–B–C–D = torsion (IUPAC sign).
 */
export function placeAtom(a: Vec, b: Vec, c: Vec, bond: number, angleDeg: number, torsionDeg: number): Vec {
  const bc = unit(sub(c, b))
  const n = unit(cross(sub(b, a), bc))
  const m = cross(n, bc)
  const angle = angleDeg * RAD, torsion = torsionDeg * RAD
  const along = -bond * Math.cos(angle), across = bond * Math.sin(angle)
  return [0, 1, 2].map(i => c[i] + along * bc[i] + across * (Math.cos(torsion) * m[i] + Math.sin(torsion) * n[i])) as Vec
}

export type Residue = { n: Vec; ca: Vec; c: Vec; o: Vec; h: Vec }

/**
 * Build `count` residues atom by atom from internal coordinates, every residue with the same (φ, ψ).
 * One extra residue is built ahead of the first so that residue 0 has its amide hydrogen.
 */
export function buildBackbone(phiDeg: number, psiDeg: number, count: number, g: BackboneGeometry = BACKBONE): Residue[] {
  let n: Vec = [0, 0, 0]
  let ca: Vec = [g.nCa, 0, 0]
  let c = placeAtom([0, 1, 0], n, ca, g.caC, g.nCaC, 180)
  const residues: Residue[] = []
  let h: Vec | undefined
  for (let i = -1; i < count; i++) {
    const o = placeAtom(n, ca, c, g.cO, g.caCO, psiDeg + 180)
    if (h) residues.push({ n, ca, c, o, h })
    const nextN = placeAtom(n, ca, c, g.cN, g.caCN, psiDeg)
    const nextCa = placeAtom(ca, c, nextN, g.nCa, g.cNCa, g.omega)
    const nextC = placeAtom(c, nextN, nextCa, g.caC, g.nCaC, phiDeg)
    h = add(nextN, scale(unit(sub(c, o)), g.nH))
    n = nextN; ca = nextCa; c = nextC
  }
  return residues
}

/** Cylindrical coordinates about the helix axis: radius (Å), azimuth (radians), height along the axis (Å). */
export type Cylindrical = { radius: number; azimuth: number; height: number }
export type AtomName = 'n' | 'ca' | 'c' | 'o' | 'h'
export const ATOM_NAMES: AtomName[] = ['n', 'ca', 'c', 'o', 'h']

export type Helix = {
  phi: number
  psi: number
  /** Rotation per residue about the axis, 0° < θ ≤ 180°. */
  rotation: number
  /** Rise per residue along the axis, ≥ 0 (Å). */
  rise: number
  /** +1 right-handed, −1 left-handed, 0 for a twofold ribbon or a closed ring, where the hand is undefined. */
  hand: -1 | 0 | 1
  /** Signed residues per turn: 360°/θ, negative for a left-handed helix. */
  residuesPerTurn: number
  /** Axial advance in one full turn, (360°/θ)·d (Å). */
  pitch: number
  /** Distance of each Cα from the axis (Å). */
  radius: number
  /**
   * Residue 0 in the helix frame: axis along the direction of travel, Cα at azimuth 0 and height 0.
   * Residue j is the same set turned by j·θ·hand and lifted by j·d.
   */
  atoms: Record<AtomName, Cylindrical>
}

const TWOFOLD_TOLERANCE = 1e-6
const RING_TOLERANCE = 1e-9

/**
 * The screw that carries residue i onto residue i + 1. Local frames on (N, Cα, C) of two consecutive
 * residues give the rotation matrix R and translation t; θ comes from the trace of R, the axis from
 * the symmetric part of R (stable up to θ = 180°), the rise from t projected on the axis, and a point
 * on the axis from the fixed point of the motion in the plane normal to it.
 */
export function helix(phiDeg: number, psiDeg: number, geometry: BackboneGeometry = BACKBONE): Helix {
  const [r0, r1] = buildBackbone(phiDeg, psiDeg, 2, geometry)
  const frame = (r: Residue) => {
    const e1 = unit(sub(r.c, r.ca))
    const e3 = unit(cross(e1, sub(r.n, r.ca)))
    return [e1, cross(e3, e1), e3]
  }
  const f0 = frame(r0), f1 = frame(r1)
  const R = [0, 1, 2].map(i => [0, 1, 2].map(j => f1[0][i] * f0[0][j] + f1[1][i] * f0[1][j] + f1[2][i] * f0[2][j]))
  const apply = (v: Vec): Vec => [dot(R[0] as Vec, v), dot(R[1] as Vec, v), dot(R[2] as Vec, v)]
  const t = sub(r1.ca, apply(r0.ca))
  const cosTheta = Math.min(1, Math.max(-1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2))
  const theta = Math.acos(cosTheta)

  // (R + Rᵀ)/2 − cos θ·I = (1 − cos θ)·u uᵀ: the largest diagonal entry picks a well-conditioned column.
  const symmetric = [0, 1, 2].map(i => [0, 1, 2].map(j => (R[i][j] + R[j][i]) / 2 - (i === j ? cosTheta : 0)))
  const k = [0, 1, 2].reduce((best, i) => symmetric[i][i] > symmetric[best][best] ? i : best, 0)
  let u = unit([symmetric[0][k], symmetric[1][k], symmetric[2][k]])
  // R − Rᵀ carries 2 sin θ·u, which fixes the sense of u whenever θ < 180°.
  const sense: Vec = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]
  if (dot(sense, u) < 0) u = scale(u, -1)

  const signedRise = dot(t, u)
  const twofold = Math.PI - theta < TWOFOLD_TOLERANCE
  const ring = Math.abs(signedRise) < RING_TOLERANCE
  const hand = twofold || ring ? 0 : signedRise > 0 ? 1 : -1
  // Point the axis along the direction of travel, so residue index always climbs.
  const axis = signedRise < 0 ? scale(u, -1) : u
  const rise = Math.abs(signedRise)

  const tPerp = sub(t, scale(u, signedRise))
  const centre = scale(add(tPerp, scale(cross(u, tPerp), 1 / Math.tan(theta / 2))), 0.5)
  const radial = (p: Vec) => { const rel = sub(p, centre); return sub(rel, scale(axis, dot(rel, axis))) }
  const caRadial = radial(r0.ca)
  const radius = length(caRadial)
  const p1 = radius > 1e-9 ? unit(caRadial) : unit(cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]))
  const p2 = cross(axis, p1)
  const baseHeight = dot(sub(r0.ca, centre), axis)
  const cylindrical = (p: Vec): Cylindrical => {
    const rel = sub(p, centre)
    const x = dot(rel, p1), y = dot(rel, p2)
    return { radius: Math.hypot(x, y), azimuth: Math.atan2(y, x), height: dot(rel, axis) - baseHeight }
  }
  const turns = 360 / (theta / RAD)
  return {
    phi: phiDeg, psi: psiDeg,
    rotation: theta / RAD, rise, hand,
    residuesPerTurn: hand < 0 ? -turns : turns,
    pitch: turns * rise,
    radius,
    atoms: { n: cylindrical(r0.n), ca: cylindrical(r0.ca), c: cylindrical(r0.c), o: cylindrical(r0.o), h: cylindrical(r0.h) },
  }
}

/** Signed rotation per residue about the direction of travel, in radians: negative for a left-handed helix. */
export const signedTurn = (h: Helix) => (h.hand < 0 ? -1 : 1) * h.rotation * RAD

/**
 * Position of one atom of residue `index` in the helix frame: x and y across the axis, z along it.
 * Fractional indices trace the continuous helix through the same atom type.
 */
export function atomAt(h: Helix, name: AtomName, index: number): Vec {
  const { radius, azimuth, height } = h.atoms[name]
  const angle = azimuth + index * signedTurn(h)
  return [radius * Math.cos(angle), radius * Math.sin(angle), height + index * h.rise]
}

/**
 * The same screw by a second route, with no coordinates built: the transfer-matrix method of
 * Miyazawa (1961). Give each bond a frame with x along the bond. Stepping to the next bond is a turn
 * about x by the torsion, then about z by the supplement of the bond angle. Three such steps
 * (N–Cα with φ, Cα–C with ψ, C–N with ω) carry a residue onto the next. Their product, as a unit
 * quaternion (w, v), holds the screw: θ = 2·atan2(|v|, w), the axis is v/|v|, and the rise is the
 * N to N displacement projected on the axis.
 */
export function screw(phiDeg: number, psiDeg: number, g: BackboneGeometry = BACKBONE) {
  type Quat = [number, number, number, number]
  const mul = (a: Quat, b: Quat): Quat => [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ]
  const aboutX = (deg: number): Quat => [Math.cos(deg * RAD / 2), Math.sin(deg * RAD / 2), 0, 0]
  const aboutZ = (deg: number): Quat => [Math.cos(deg * RAD / 2), 0, 0, Math.sin(deg * RAD / 2)]
  const bondAxis = ([w, x, y, z]: Quat): Vec => [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)]
  const caC = mul(aboutX(phiDeg), aboutZ(180 - g.nCaC))
  const cN = mul(mul(caC, aboutX(psiDeg)), aboutZ(180 - g.caCN))
  const q = mul(mul(cN, aboutX(g.omega)), aboutZ(180 - g.cNCa))
  const b2 = bondAxis(caC), b3 = bondAxis(cN)
  const t: Vec = [g.nCa + g.caC * b2[0] + g.cN * b3[0], g.caC * b2[1] + g.cN * b3[1], g.caC * b2[2] + g.cN * b3[2]]
  const sign = q[0] < 0 ? -1 : 1
  const vector = Math.hypot(q[1], q[2], q[3])
  const theta = 2 * Math.atan2(vector, sign * q[0])
  // The advance along the unnormalised axis v: continuous over the whole map, zero where the chain closes into a ring.
  const advance = (t[0] * q[1] + t[1] * q[2] + t[2] * q[3]) / vector
  const signedRise = sign * advance
  const hand = Math.PI - theta < TWOFOLD_TOLERANCE || Math.abs(signedRise) < RING_TOLERANCE ? 0 : signedRise > 0 ? 1 : -1
  const turns = 360 / (theta / RAD)
  return { rotation: theta / RAD, rise: Math.abs(signedRise), hand: hand as -1 | 0 | 1, residuesPerTurn: hand < 0 ? -turns : turns, pitch: turns * Math.abs(signedRise), advance }
}

/**
 * The scalar part of that quaternion in closed form, for a planar trans peptide:
 *
 *   cos(θ/2) = | sin(τ/2)·cos δ·sin((φ + ψ)/2) + cos(τ/2)·sin δ·sin((ψ − φ)/2) |
 *
 * with τ the N–Cα–C angle and δ = (∠C–N–Cα − ∠Cα–C–N)/2. The expression inside the bars changes
 * sign across the n = 2 line. With a tetrahedral τ and δ = 0 it reduces to the textbook shortcut
 * 3 cos θ = 1 − 4 cos²((φ + ψ)/2).
 */
export function twofoldIndicator(phiDeg: number, psiDeg: number, g: BackboneGeometry = BACKBONE) {
  const tau = g.nCaC * RAD / 2
  const delta = (g.cNCa - g.caCN) * RAD / 2
  const sum = (phiDeg + psiDeg) * RAD / 2, difference = (psiDeg - phiDeg) * RAD / 2
  return Math.sin(tau) * Math.cos(delta) * Math.sin(sum) + Math.cos(tau) * Math.sin(delta) * Math.sin(difference)
}

/** Rotation per residue in degrees from the closed form. */
export const closedFormRotation = (phiDeg: number, psiDeg: number, g: BackboneGeometry = BACKBONE) =>
  2 * Math.acos(Math.min(1, Math.abs(twofoldIndicator(phiDeg, psiDeg, g)))) / RAD

/** The tetrahedral shortcut 3 cos θ = 1 − 4 cos²((φ + ψ)/2), in degrees. It ignores ψ − φ altogether. */
export const tetrahedralRotation = (phiDeg: number, psiDeg: number) =>
  Math.acos((1 - 4 * Math.cos((phiDeg + psiDeg) * RAD / 2) ** 2) / 3) / RAD

export type HydrogenBond = {
  /** Donor residue minus acceptor residue: +4 means C=O(i) accepts from N–H(i+4). */
  offset: number
  /** Donor N to acceptor O (Å). */
  distanceNO: number
  /** Amide H to acceptor O (Å). */
  distanceHO: number
  /** Angle N–H···O at the hydrogen (degrees); 180° is a straight bond. */
  angle: number
  /** True when the pair passes `HYDROGEN_BOND`. */
  bonded: boolean
}

/** Geometry of the contact between the carbonyl O of residue i and the amide N–H of residue i + offset. */
export function hydrogenBond(h: Helix, offset: number): HydrogenBond {
  const o = atomAt(h, 'o', 0), n = atomAt(h, 'n', offset), hydrogen = atomAt(h, 'h', offset)
  const toN = sub(n, hydrogen), toO = sub(o, hydrogen)
  const distanceNO = length(sub(n, o)), distanceHO = length(toO)
  const angle = Math.acos(Math.min(1, Math.max(-1, dot(toN, toO) / (length(toN) * distanceHO)))) / RAD
  const bonded = distanceNO >= HYDROGEN_BOND.minNO && distanceNO <= HYDROGEN_BOND.maxNO && angle >= HYDROGEN_BOND.minAngle
  return { offset, distanceNO, distanceHO, angle, bonded }
}

/**
 * Offsets scanned for backbone hydrogen bonds. Positive offsets are the 3₁₀ (+3), α (+4) and π (+5)
 * pattern; negative ones run the other way along the chain, as in Pauling's γ-helix (−4). Offsets 0
 * and +1 are left out: they join atoms that are covalently one or two bonds apart.
 */
export const BOND_OFFSETS = [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]

export function hydrogenBonds(h: Helix) {
  const all = BOND_OFFSETS.map(offset => hydrogenBond(h, offset))
  const bonded = all.filter(bond => bond.bonded)
  const shortest = (list: HydrogenBond[]) => list.reduce((best, bond) => bond.distanceNO < best.distanceNO ? bond : best)
  return { bonded, best: bonded.length ? shortest(bonded) : undefined, nearest: shortest(all) }
}

/** "i → i+4" for a carbonyl accepting from a later amide, "i ← i+4" for the reverse sense. */
export const pairingLabel = (offset: number) => offset > 0 ? `O(i)···H–N(i+${offset})` : `N–H(i)···O(i+${-offset})`

/** The fully extended corner of the map nearest a target torsion: ±180° are the same conformation. */
/**
 * The winding path of the timeline: a straight line on the (φ, ψ) map from the fully extended chain
 * to the target. All four corners of the map are that same extended chain; the path leaves from
 * (−180°, +180°) when the target φ is negative or zero and from the mirror corner (+180°, −180°)
 * otherwise. For the reference helices this keeps the chain on one hand all the way, where a start
 * from (−180°, −180°) would cross the closed-ring curve on the way to the α-helix.
 */
export function windingTorsions(phiTarget: number, psiTarget: number, fraction: number) {
  const f = Math.min(1, Math.max(0, fraction))
  const phi0 = phiTarget <= 0 ? -180 : 180, psi0 = -phi0
  return { phi: phi0 + f * (phiTarget - phi0), psi: psi0 + f * (psiTarget - psi0), phi0, psi0 }
}

/**
 * Reference conformations. The α-helix, both β-strands and the extended chain are from Table II of
 * IUPAC-IUB (1970). The 3₁₀ and π torsions are the widely tabulated textbook pairs, which are not in
 * that table, and (−75°, +145°) is the commonly quoted polyproline II pair (the table has −78°, +149°).
 */
export const CONFORMATIONS = {
  alpha: { label: 'α-helix', phi: -57, psi: -47 },
  three10: { label: '3₁₀ helix', phi: -49, psi: -26 },
  pi: { label: 'π-helix', phi: -57, psi: -70 },
  beta: { label: 'β-strand', phi: -139, psi: 135 },
  parallelBeta: { label: 'Parallel β-strand', phi: -119, psi: 113 },
  ppII: { label: 'Polyproline II', phi: -75, psi: 145 },
  leftAlpha: { label: 'Left-handed α-helix', phi: 57, psi: 47 },
  extended: { label: 'Fully extended', phi: 180, psi: 180 },
} as const

// ── The map ────────────────────────────────────────────────────────────────────────────────────────

export const MAP_STEP = 5
export type HelixMap = { axis: number[]; cosRotation: number[][]; rise: number[][]; advance: number[][]; twofold: number[][] }
export type MapContour = { hand: -1 | 1; points: [number, number][] }
type MapEntry = { map: HelixMap; turns: Map<number, MapContour[]>; rises: Map<number, [number, number][][]>; twofold?: [number, number][][]; rings?: [number, number][][] }
const MAP_CACHE_SIZE = 6
const mapCache = new Map<number, MapEntry>()

function mapEntry(tau: number): MapEntry {
  const cached = mapCache.get(tau)
  if (cached) return cached
  const g = { ...BACKBONE, nCaC: tau }
  const axis = Array.from({ length: 360 / MAP_STEP + 1 }, (_, i) => -180 + i * MAP_STEP)
  const cells = axis.map(phi => axis.map(psi => screw(phi, psi, g)))
  const entry: MapEntry = {
    map: {
      axis,
      cosRotation: cells.map(row => row.map(cell => Math.cos(cell.rotation * RAD))),
      rise: cells.map(row => row.map(cell => cell.rise)),
      advance: cells.map(row => row.map(cell => cell.advance)),
      twofold: axis.map(phi => axis.map(psi => twofoldIndicator(phi, psi, g))),
    },
    turns: new Map(), rises: new Map(),
  }
  // A slider drag visits many τ values: keep only the most recent few.
  if (mapCache.size >= MAP_CACHE_SIZE) mapCache.delete(mapCache.keys().next().value as number)
  mapCache.set(tau, entry)
  return entry
}

/** The screw sampled on a 5° grid over −180° ≤ φ, ψ ≤ 180°, indexed [φ][ψ], for one N–Cα–C angle. */
export const helixMap = (tau: number = BACKBONE.nCaC) => mapEntry(tau).map

/** Marching squares on a square grid, with segments chained through shared cell edges into polylines. */
export function contourLines(axis: number[], values: number[][], level: number): [number, number][][] {
  const size = axis.length
  const points = new Map<number, [number, number]>()
  const links = new Map<number, number[]>()
  const cut = (a: number, b: number, va: number, vb: number) => a + (b - a) * Math.min(1, Math.max(0, (level - va) / (vb - va)))
  const join = (p: number, q: number) => { const list = links.get(p); if (list) list.push(q); else links.set(p, [q]) }
  const link = (p: number, q: number) => { join(p, q); join(q, p) }
  // Edge ids are shared with the neighbouring cell: horizontal edges are even, vertical edges odd.
  const horizontal = (i: number, j: number) => 2 * (i * size + j), vertical = (i: number, j: number) => 2 * (i * size + j) + 1
  const table: Record<number, [number, number][]> = {
    1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]],
    8: [[3, 2]], 9: [[0, 2]], 10: [[3, 0], [1, 2]], 11: [[1, 2]], 12: [[3, 1]], 13: [[0, 1]], 14: [[3, 0]],
  }
  for (let i = 0; i < size - 1; i++) for (let j = 0; j < size - 1; j++) {
    const v00 = values[i][j], v10 = values[i + 1][j], v11 = values[i + 1][j + 1], v01 = values[i][j + 1]
    const code = (v00 > level ? 1 : 0) | (v10 > level ? 2 : 0) | (v11 > level ? 4 : 0) | (v01 > level ? 8 : 0)
    if (code === 0 || code === 15) continue
    // Edges of the cell: 0 bottom, 1 right, 2 top, 3 left.
    const keys = [horizontal(i, j), vertical(i + 1, j), horizontal(i, j + 1), vertical(i, j)]
    const place = (key: number, point: () => [number, number]) => { if (!points.has(key)) points.set(key, point()) }
    place(keys[0], () => [cut(axis[i], axis[i + 1], v00, v10), axis[j]])
    place(keys[1], () => [axis[i + 1], cut(axis[j], axis[j + 1], v10, v11)])
    place(keys[2], () => [cut(axis[i], axis[i + 1], v01, v11), axis[j + 1]])
    place(keys[3], () => [axis[i], cut(axis[j], axis[j + 1], v00, v01)])
    for (const [a, b] of table[code]) link(keys[a], keys[b])
  }
  const seen = new Set<number>()
  const walk = (start: number) => {
    const chain = [start]
    seen.add(start)
    for (let current = start; ;) {
      const next = links.get(current)!.find(key => !seen.has(key))
      if (next === undefined) break
      seen.add(next); chain.push(next); current = next
    }
    return chain
  }
  const lines: [number, number][][] = []
  for (const [key, joined] of links) if (!seen.has(key) && joined.length === 1) lines.push(walk(key).map(p => points.get(p)!))
  for (const key of links.keys()) if (!seen.has(key)) { const chain = walk(key); lines.push([...chain, chain[0]].map(p => points.get(p)!)) }
  return lines
}

/**
 * The curve of constant |n| on the map, split where the hand changes. Rotation depends on (φ, ψ)
 * smoothly through cos θ, so the level set cos θ = cos(360°/|n|) is contoured, and each run of
 * vertices is then labelled with the hand of the helix it lies on.
 */
export function residuesPerTurnContours(turns: number, tau: number = BACKBONE.nCaC): MapContour[] {
  const entry = mapEntry(tau)
  const cached = entry.turns.get(turns)
  if (cached) return cached
  const g = { ...BACKBONE, nCaC: tau }
  const runs: MapContour[] = []
  for (const line of contourLines(entry.map.axis, entry.map.cosRotation, Math.cos(360 / turns * RAD))) {
    let run: MapContour | undefined
    for (const point of line) {
      const hand = screw(point[0], point[1], g).hand < 0 ? -1 : 1
      if (!run || run.hand !== hand) { run = { hand, points: run ? [run.points[run.points.length - 1], point] : [point] }; runs.push(run) }
      else run.points.push(point)
    }
  }
  const kept = runs.filter(run => run.points.length > 1)
  entry.turns.set(turns, kept)
  return kept
}

/** The n = 2 line: the zero set of the closed form, where the chain is a flat twofold ribbon. */
export function twofoldLine(tau: number = BACKBONE.nCaC) {
  const entry = mapEntry(tau)
  entry.twofold ??= contourLines(entry.map.axis, entry.map.twofold, 0)
  return entry.twofold
}

/** The rise = 0 curves, where the chain closes into a flat ring. The hand flips across them and across n = 2. */
export function ringLines(tau: number = BACKBONE.nCaC) {
  const entry = mapEntry(tau)
  entry.rings ??= contourLines(entry.map.axis, entry.map.advance, 0)
  return entry.rings
}

/** Curves of constant rise per residue (Å). */
export function riseContours(rise: number, tau: number = BACKBONE.nCaC) {
  const entry = mapEntry(tau)
  if (!entry.rises.has(rise)) entry.rises.set(rise, contourLines(entry.map.axis, entry.map.rise, rise))
  return entry.rises.get(rise)!
}
