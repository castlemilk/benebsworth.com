import { describe, expect, it } from 'vitest'
import {
  BACKBONE, BOND_OFFSETS, CONFORMATIONS, HYDROGEN_BOND, atomAt, buildBackbone, closedFormRotation, contourLines, helix, helixMap,
  hydrogenBond, hydrogenBonds, pairingLabel, placeAtom, residuesPerTurnContours, ringLines, riseContours, screw, signedTurn,
  tetrahedralRotation, twofoldIndicator, twofoldLine, windingTorsions,
  type BackboneGeometry, type Vec,
} from './backbone-helix'

const RAD = Math.PI / 180
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec) => Math.hypot(...a)
const distance = (a: Vec, b: Vec) => norm(sub(a, b))
const angleAt = (a: Vec, b: Vec, c: Vec) => Math.acos(dot(sub(a, b), sub(c, b)) / (distance(a, b) * distance(c, b))) / RAD
/** IUPAC torsion A–B–C–D measured back from coordinates with the atan2 form, independent of `placeAtom`. */
function torsion(a: Vec, b: Vec, c: Vec, d: Vec) {
  const b1 = sub(b, a), b2 = sub(c, b), b3 = sub(d, c)
  const n1 = cross(b1, b2), n2 = cross(b2, b3)
  return Math.atan2(dot(cross(n1, n2), b2) / norm(b2), dot(n1, n2)) / RAD
}
const wrap = (degrees: number) => ((degrees + 180) % 360 + 360) % 360 - 180
const withTau = (tau: number): BackboneGeometry => ({ ...BACKBONE, nCaC: tau })
const SAMPLES: [number, number][] = [[-57, -47], [-49, -26], [-57, -70], [-139, 135], [-75, 145], [57, 47], [-118.5, 66.5], [23, -161], [150, 20], [-8, 97]]

describe('internal coordinates', () => {
  it('places an atom with the IUPAC sense: a positive torsion is clockwise looking along the central bond', () => {
    // Looking from B to C along +z, A sits at azimuth 0; +60° is a right-hand turn about +z.
    const d = placeAtom([1, 0, 0], [0, 0, 0], [0, 0, 1], 1, 90, 60)
    expect(d[0]).toBeCloseTo(0.5, 12)
    expect(d[1]).toBeCloseTo(Math.sqrt(3) / 2, 12)
    expect(d[2]).toBeCloseTo(1, 12)
    expect(torsion([1, 0, 0], [0, 0, 0], [0, 0, 1], d)).toBeCloseTo(60, 10)
  })

  it('rebuilds every bond length, bond angle and torsion it was given', () => {
    for (const [phi, psi] of SAMPLES) {
      const chain = buildBackbone(phi, psi, 6)
      expect(chain).toHaveLength(6)
      for (let i = 0; i < 5; i++) {
        const r = chain[i], next = chain[i + 1]
        expect(distance(r.n, r.ca)).toBeCloseTo(BACKBONE.nCa, 10)
        expect(distance(r.ca, r.c)).toBeCloseTo(BACKBONE.caC, 10)
        expect(distance(r.c, next.n)).toBeCloseTo(BACKBONE.cN, 10)
        expect(distance(r.c, r.o)).toBeCloseTo(BACKBONE.cO, 10)
        expect(distance(next.n, next.h)).toBeCloseTo(BACKBONE.nH, 10)
        expect(angleAt(r.n, r.ca, r.c)).toBeCloseTo(BACKBONE.nCaC, 8)
        expect(angleAt(r.ca, r.c, next.n)).toBeCloseTo(BACKBONE.caCN, 8)
        expect(angleAt(r.c, next.n, next.ca)).toBeCloseTo(BACKBONE.cNCa, 8)
        expect(angleAt(r.ca, r.c, r.o)).toBeCloseTo(BACKBONE.caCO, 8)
        expect(wrap(torsion(r.c, next.n, next.ca, next.c) - phi)).toBeCloseTo(0, 8)
        expect(wrap(torsion(r.n, r.ca, r.c, next.n) - psi)).toBeCloseTo(0, 8)
        expect(Math.abs(torsion(r.ca, r.c, next.n, next.ca))).toBeCloseTo(180, 8)
      }
    }
  })

  it('keeps the peptide group planar with N–H antiparallel to the preceding C=O', () => {
    for (const [phi, psi] of SAMPLES) {
      const [r, next] = buildBackbone(phi, psi, 2)
      // The three angles at the carbonyl carbon close to 360°, so O lies in the plane of Cα, C and N.
      expect(angleAt(r.ca, r.c, next.n) + angleAt(r.ca, r.c, r.o) + angleAt(r.o, r.c, next.n)).toBeCloseTo(360, 8)
      expect(angleAt(r.o, r.c, next.n)).toBeCloseTo(123.0, 8)
      expect(Math.abs(torsion(r.o, r.c, next.n, next.h))).toBeCloseTo(180, 6)
      expect(dot(sub(next.h, next.n), sub(r.o, r.c)) / BACKBONE.cO).toBeCloseTo(-1, 10)
      expect(angleAt(r.c, next.n, next.h)).toBeCloseTo(123.0, 8)
    }
  })

  it('holds consecutive Cα atoms 3.80 Å apart whatever φ and ψ are', () => {
    // Independent of the builder: the trans peptide is a planar zigzag Cα–C–N–Cα, so lay it out in 2D.
    const turnAtC = (180 - BACKBONE.caCN) * RAD, turnAtN = (180 - BACKBONE.cNCa) * RAD
    const x = BACKBONE.caC + BACKBONE.cN * Math.cos(turnAtC) + BACKBONE.nCa * Math.cos(turnAtC - turnAtN)
    const y = BACKBONE.cN * Math.sin(turnAtC) + BACKBONE.nCa * Math.sin(turnAtC - turnAtN)
    const virtualBond = Math.hypot(x, y)
    expect(virtualBond).toBeCloseTo(3.804, 3)
    for (let phi = -180; phi <= 180; phi += 30) for (let psi = -180; psi <= 180; psi += 30) {
      const chain = buildBackbone(phi, psi, 4)
      for (let i = 0; i < 3; i++) expect(distance(chain[i].ca, chain[i + 1].ca)).toBeCloseTo(virtualBond, 10)
    }
  })
})

describe('the screw extracted from two residues', () => {
  it('regenerates the whole built chain: every interatomic distance and the chirality match', () => {
    const names = ['n', 'ca', 'c', 'o', 'h'] as const
    for (const [phi, psi] of SAMPLES) {
      const h = helix(phi, psi)
      const built = buildBackbone(phi, psi, 9).flatMap(r => names.map(name => r[name]))
      const regenerated = Array.from({ length: 9 }, (_, i) => names.map(name => atomAt(h, name, i))).flat()
      for (let a = 0; a < built.length; a += 3) for (let b = a + 1; b < built.length; b += 2) {
        expect(distance(regenerated[a], regenerated[b])).toBeCloseTo(distance(built[a], built[b]), 8)
      }
      // A mirror image would pass the distance test, so compare a signed volume as well.
      const volume = (p: Vec[]) => dot(cross(sub(p[1], p[0]), sub(p[6], p[0])), sub(p[12], p[0]))
      expect(volume(regenerated)).toBeCloseTo(volume(built), 6)
    }
  })

  it('agrees with a least-assumption fit to the Cα coordinates alone (bisector construction)', () => {
    for (const [phi, psi] of SAMPLES) {
      const p = buildBackbone(phi, psi, 12).map(r => r.ca)
      // For points on a helix, P(i−1) + P(i+1) − 2P(i) points straight at the axis.
      const inward = (i: number): Vec => [0, 1, 2].map(k => p[i - 1][k] + p[i + 1][k] - 2 * p[i][k]) as Vec
      const b2 = inward(2), b3 = inward(3)
      const theta = Math.acos(dot(b2, b3) / (norm(b2) * norm(b3)))
      const radius = norm(b2) / (2 * (1 - Math.cos(theta)))
      const axis = cross(b2, b3)
      const rise = dot(sub(p[3], p[2]), axis) / norm(axis)
      const h = helix(phi, psi)
      expect(theta / RAD).toBeCloseTo(h.rotation, 6)
      expect(radius).toBeCloseTo(h.radius, 6)
      expect(Math.abs(rise)).toBeCloseTo(h.rise, 6)
      // With θ taken in (0°, 180°), b2 × b3 points along the travel of a right-handed helix and against it for a left-handed one.
      if (h.hand !== 0) expect(Math.sign(rise)).toBe(h.hand)
      // Every Cα is the same distance from the fitted axis.
      const onAxis: Vec = [0, 1, 2].map(k => p[2][k] + b2[k] / norm(b2) * radius) as Vec
      for (const point of p) {
        const rel = sub(point, onAxis)
        const along = dot(rel, axis) / norm(axis)
        expect(Math.sqrt(dot(rel, rel) - along * along)).toBeCloseTo(h.radius, 6)
      }
    }
  })

  it('satisfies the chord identity |Cα(i) − Cα(i+k)|² = 4r² sin²(kθ/2) + k²d²', () => {
    for (const [phi, psi] of SAMPLES) {
      const h = helix(phi, psi), p = buildBackbone(phi, psi, 8).map(r => r.ca)
      for (let k = 1; k <= 6; k++) {
        const chord = 4 * h.radius ** 2 * Math.sin(k * h.rotation * RAD / 2) ** 2 + (k * h.rise) ** 2
        expect(distance(p[0], p[k]) ** 2).toBeCloseTo(chord, 8)
      }
    }
  })

  it('matches the transfer-matrix route, which builds no coordinates, across the map and three backbone angles', () => {
    for (const tau of [105, BACKBONE.nCaC, 117]) for (let phi = -180; phi <= 180; phi += 9) for (let psi = -180; psi <= 180; psi += 9) {
      const built = helix(phi, psi, withTau(tau)), direct = screw(phi, psi, withTau(tau))
      // acos near 180° turns rounding error ε into √(2ε), so compare the angle to 1e-5°.
      expect(direct.rotation).toBeCloseTo(built.rotation, 5)
      expect(direct.rise).toBeCloseTo(built.rise, 10)
      expect(direct.hand).toBe(built.hand)
      expect(Math.abs(direct.residuesPerTurn)).toBeCloseTo(Math.abs(built.residuesPerTurn), 6)
    }
  })

  it('reports a pitch of residues per turn times rise, and a signed turn that carries the hand', () => {
    for (const [phi, psi] of SAMPLES) {
      const h = helix(phi, psi)
      expect(h.pitch).toBeCloseTo(Math.abs(h.residuesPerTurn) * h.rise, 10)
      expect(Math.abs(h.residuesPerTurn) * h.rotation).toBeCloseTo(360, 8)
      expect(Math.sign(signedTurn(h))).toBe(h.hand === 0 ? 1 : h.hand)
      expect(h.atoms.ca.azimuth).toBeCloseTo(0, 10)
      expect(h.atoms.ca.height).toBeCloseTo(0, 10)
    }
  })
})

describe('closed form for the rotation per residue', () => {
  it('equals the rotation extracted from built coordinates for any φ, ψ and backbone angle', () => {
    for (const tau of [105, BACKBONE.nCaC, 117]) for (let phi = -180; phi <= 180; phi += 15) for (let psi = -180; psi <= 180; psi += 15) {
      // acos is ill-conditioned at 180°, where an error ε in the cosine becomes √(2ε) in the angle.
      expect(closedFormRotation(phi, psi, withTau(tau))).toBeCloseTo(helix(phi, psi, withTau(tau)).rotation, 5)
    }
  })

  it('works the α-helix by hand: cos(θ/2) = 0.6471, θ = 99.36°, 3.62 residues per turn', () => {
    const a = Math.sin(BACKBONE.nCaC * RAD / 2) * Math.cos(2.75 * RAD), b = Math.cos(BACKBONE.nCaC * RAD / 2) * Math.sin(2.75 * RAD)
    expect(a).toBeCloseTo(0.8242, 4)
    expect(b).toBeCloseTo(0.0271, 4)
    expect(a * Math.sin(-52 * RAD)).toBeCloseTo(-0.6494, 4)
    expect(b * Math.sin(5 * RAD)).toBeCloseTo(0.0024, 4)
    expect(Math.abs(twofoldIndicator(-57, -47))).toBeCloseTo(0.6471, 4)
    expect(closedFormRotation(-57, -47)).toBeCloseTo(99.36, 2)
    expect(360 / closedFormRotation(-57, -47)).toBeCloseTo(3.62, 2)
  })

  it('reduces to 3 cos θ = 1 − 4 cos²((φ + ψ)/2) for a tetrahedral Cα and equal angles at C and N', () => {
    const tetrahedral: BackboneGeometry = { ...BACKBONE, nCaC: Math.acos(-1 / 3) / RAD, caCN: 119, cNCa: 119 }
    for (const [phi, psi] of SAMPLES) {
      expect(helix(phi, psi, tetrahedral).rotation).toBeCloseTo(tetrahedralRotation(phi, psi), 6)
      expect(closedFormRotation(phi, psi, tetrahedral)).toBeCloseTo(tetrahedralRotation(phi, psi), 8)
    }
    // With the real angles the shortcut is good for the α-helix and poor far from ψ = φ.
    expect(360 / tetrahedralRotation(-57, -47)).toBeCloseTo(3.60, 2)
    expect(360 / tetrahedralRotation(-75, 145)).toBeCloseTo(2.90, 2)
    expect(360 / closedFormRotation(-75, 145)).toBeCloseTo(2.99, 2)
  })

  it('bounds the residues per turn: θ ≥ 180° − τ − (∠CNCα − ∠CαCN), reached by a flat ring at (0°, 180°)', () => {
    const minimum = 180 - BACKBONE.nCaC - (BACKBONE.cNCa - BACKBONE.caCN)
    expect(minimum).toBeCloseTo(63.3, 10)
    expect(360 / minimum).toBeCloseTo(5.687, 3)
    const ring = helix(0, 180)
    expect(ring.rotation).toBeCloseTo(minimum, 8)
    expect(ring.rise).toBeCloseTo(0, 10)
    expect(ring.hand).toBe(0)
    let most = 0
    for (let phi = -180; phi <= 180; phi += 3) for (let psi = -180; psi <= 180; psi += 3) most = Math.max(most, Math.abs(screw(phi, psi).residuesPerTurn))
    expect(most).toBeCloseTo(360 / minimum, 8)
  })

  it('depends on φ + ψ far more than on ψ − φ near the α-helix', () => {
    // Slide 40° along the antidiagonal φ + ψ = −104° …
    const along = [helix(-42, -62), helix(-52, -52), helix(-62, -42)]
    expect(along.map(h => +h.residuesPerTurn.toFixed(2))).toEqual([3.66, 3.64, 3.61])
    expect(along.map(h => +h.rise.toFixed(2))).toEqual([1.58, 1.56, 1.56])
    // … against 40° across it.
    expect(helix(-47, -37).residuesPerTurn).toBeCloseTo(3.17, 2)
    expect(helix(-67, -57).residuesPerTurn).toBeCloseTo(4.14, 2)
    expect(helix(-47, -37).rise).toBeCloseTo(1.88, 2)
    expect(helix(-67, -57).rise).toBeCloseTo(1.09, 2)
  })
})

describe('reference conformations', () => {
  const at = (key: keyof typeof CONFORMATIONS, tau: number = BACKBONE.nCaC) => helix(CONFORMATIONS[key].phi, CONFORMATIONS[key].psi, withTau(tau))

  it('winds the α-helix of Pauling, Corey & Branson (1951): about 3.6 residues per turn, 1.5 Å rise, 5.4 Å pitch', () => {
    // IUPAC-IUB (1970) torsions (−57°, −47°) on the Engh & Huber (1991) backbone.
    const alpha = at('alpha')
    expect(alpha.hand).toBe(1)
    expect(alpha.residuesPerTurn).toBeCloseTo(3.623, 3)
    expect(alpha.rotation).toBeCloseTo(99.36, 2)
    expect(alpha.rise).toBeCloseTo(1.558, 3)
    expect(alpha.pitch).toBeCloseTo(5.644, 3)
    expect(alpha.radius).toBeCloseTo(2.276, 3)
    // Within 1% of 3.6 residues and 2.3 Å, and 4% long in rise and pitch against the fibre values.
    expect(Math.abs(alpha.residuesPerTurn - 3.6) / 3.6).toBeLessThan(0.01)
    expect(alpha.rise / 1.5).toBeCloseTo(1.04, 2)
    expect(alpha.pitch / 5.4).toBeCloseTo(1.05, 2)
    expect(Math.abs(alpha.radius - 2.3)).toBeLessThan(0.03)
  })

  it('recovers 1.50 Å and 5.39 Å for the α-helix when the Cα angle is tetrahedral', () => {
    const tetrahedral = at('alpha', 109.5)
    expect(tetrahedral.residuesPerTurn).toBeCloseTo(3.59, 2)
    expect(tetrahedral.rise).toBeCloseTo(1.50, 2)
    expect(tetrahedral.pitch).toBeCloseTo(5.39, 2)
    const at110 = at('alpha', 110)
    expect(at110.residuesPerTurn).toBeCloseTo(3.60, 2)
    expect(at110.rise).toBeCloseTo(1.52, 2)
    expect(at110.pitch).toBeCloseTo(5.47, 2)
    // Rise climbs 0.032 Å and residues per turn 0.021 for each degree the angle opens.
    expect(at('alpha', 111.7).rise - at('alpha', 110.7).rise).toBeCloseTo(0.032, 3)
    expect(at('alpha', 111.7).residuesPerTurn - at('alpha', 110.7).residuesPerTurn).toBeCloseTo(0.021, 3)
  })

  it('reaches the textbook rise by a second route: a peptide twisted 2° out of plane at the default Cα angle', () => {
    // Review addition: the Cα angle is not the only way to 1.5 Å, so the essay must not say it is "needed".
    const twisted = helix(-57, -47, { ...BACKBONE, omega: 178 })
    expect(twisted.residuesPerTurn).toBeCloseTo(3.60, 2)
    expect(twisted.rise).toBeCloseTo(1.51, 2)
    expect(twisted.pitch).toBeCloseTo(5.43, 2)
    // The screw must agree with a Cα-only bisector fit of the built chain, which knows nothing of ω.
    const ca = buildBackbone(-57, -47, 6, { ...BACKBONE, omega: 178 }).map(r => r.ca)
    const bisector = (i: number): Vec => { const b: Vec = [0, 1, 2].map(k => ca[i - 1][k] + ca[i + 1][k] - 2 * ca[i][k]) as Vec; return b.map(x => x / norm(b)) as Vec }
    const b1 = bisector(2), b2 = bisector(3), axis = cross(b1, b2)
    expect(Math.acos(dot(b1, b2)) / RAD).toBeCloseTo(twisted.rotation, 6)
    expect(dot(sub(ca[3], ca[2]), axis) / norm(axis)).toBeCloseTo(twisted.rise, 6)
    // The opposite twist lengthens the helix instead: the sign of ω − 180° matters.
    expect(helix(-57, -47, { ...BACKBONE, omega: -178 }).rise).toBeCloseTo(1.61, 2)
  })

  it('gives the 3₁₀ helix three residues per turn and a 2.0 Å rise', () => {
    const three10 = at('three10')
    expect(three10.residuesPerTurn).toBeCloseTo(2.988, 3)
    expect(three10.rotation).toBeCloseTo(120.49, 2)
    expect(three10.rise).toBeCloseTo(1.992, 3)
    expect(three10.pitch).toBeCloseTo(5.95, 2)
    expect(three10.radius).toBeCloseTo(1.87, 2)
  })

  it('needs the Cα angle opened to 114.9° before the π-helix torsions give 4.4 residues and 1.15 Å', () => {
    const tight = at('pi')
    expect(tight.residuesPerTurn).toBeCloseTo(4.264, 3)
    expect(tight.rise).toBeCloseTo(1.016, 3)
    expect(hydrogenBond(tight, 5).distanceNO).toBeCloseTo(2.28, 2)
    expect(hydrogenBonds(tight).best).toBeUndefined()
    const opened = at('pi', 114.9)
    expect(opened.residuesPerTurn).toBeCloseTo(4.406, 3)
    expect(opened.rise).toBeCloseTo(1.135, 3)
    expect(opened.pitch).toBeCloseTo(5.00, 2)
    expect(opened.radius).toBeCloseTo(2.78, 2)
    expect(hydrogenBonds(opened).best?.offset).toBe(5)
    expect(hydrogenBond(opened, 5).distanceNO).toBeCloseTo(2.74, 2)
  })

  it('makes β-strands nearly flat twofold ribbons rising 3.3 to 3.5 Å', () => {
    const antiparallel = at('beta'), parallel = at('parallelBeta')
    expect(Math.abs(antiparallel.residuesPerTurn)).toBeCloseTo(2.013, 3)
    expect(antiparallel.rotation).toBeCloseTo(178.8, 1)
    expect(antiparallel.rise).toBeCloseTo(3.467, 3)
    expect(antiparallel.pitch).toBeCloseTo(6.98, 2)
    expect(antiparallel.radius).toBeCloseTo(0.78, 2)
    expect(Math.abs(parallel.residuesPerTurn)).toBeCloseTo(2.024, 3)
    expect(parallel.rise).toBeCloseTo(3.273, 3)
    expect(hydrogenBonds(antiparallel).best).toBeUndefined()
  })

  it('winds polyproline II left-handed with three residues per turn and a 3.1 Å rise', () => {
    const ppII = at('ppII')
    expect(ppII.hand).toBe(-1)
    expect(ppII.residuesPerTurn).toBeCloseTo(-2.994, 3)
    expect(ppII.rise).toBeCloseTo(3.083, 3)
    expect(ppII.pitch).toBeCloseTo(9.23, 2)
    expect(ppII.radius).toBeCloseTo(1.29, 2)
    expect(hydrogenBonds(ppII).best).toBeUndefined()
  })

  it('stretches the fully extended chain to a flat zigzag: exactly twofold, 3.64 Å rise, 7.29 Å repeat', () => {
    const extended = at('extended')
    expect(extended.rotation).toBeCloseTo(180, 5)
    expect(extended.hand).toBe(0)
    expect(extended.residuesPerTurn).toBeCloseTo(2, 6)
    expect(extended.rise).toBeCloseTo(3.644, 3)
    expect(extended.pitch).toBeCloseTo(7.289, 3)
    expect(extended.radius).toBeCloseTo(0.545, 3)
    // Independent: the rise of a planar zigzag is the virtual bond projected on the line through alternate Cα atoms.
    const p = buildBackbone(180, 180, 3).map(r => r.ca)
    expect(distance(p[0], p[2]) / 2).toBeCloseTo(extended.rise, 8)
    // No conformation rises further.
    for (let phi = -180; phi <= 180; phi += 6) for (let psi = -180; psi <= 180; psi += 6) expect(screw(phi, psi).rise).toBeLessThanOrEqual(extended.rise + 1e-9)
    // All four corners of the map are this one chain.
    for (const [phi, psi] of [[-180, 180], [180, -180], [-180, -180]]) expect(helix(phi, psi).rise).toBeCloseTo(extended.rise, 9)
  })

  it('mirrors under (φ, ψ) → (−φ, −ψ): the hand flips and nothing else changes', () => {
    for (const [phi, psi] of SAMPLES) {
      const one = helix(phi, psi), mirror = helix(-phi, -psi)
      expect(mirror.rotation).toBeCloseTo(one.rotation, 9)
      expect(mirror.rise).toBeCloseTo(one.rise, 9)
      expect(mirror.radius).toBeCloseTo(one.radius, 9)
      expect(mirror.hand).toBe(one.hand === 0 ? 0 : -one.hand)
      expect(mirror.residuesPerTurn).toBeCloseTo(-one.residuesPerTurn, 8)
      for (const offset of BOND_OFFSETS) expect(hydrogenBond(mirror, offset).distanceNO).toBeCloseTo(hydrogenBond(one, offset).distanceNO, 9)
    }
    expect(helix(57, 47).residuesPerTurn).toBeCloseTo(-3.623, 3)
  })
})

describe('hydrogen bonds', () => {
  it('finds the i → i+4 bond of the α-helix at 3.09 Å and 163°, and no other', () => {
    const alpha = helix(-57, -47)
    const { bonded, best, nearest } = hydrogenBonds(alpha)
    expect(bonded.map(bond => bond.offset)).toEqual([4])
    expect(best?.distanceNO).toBeCloseTo(3.092, 3)
    expect(best?.distanceHO).toBeCloseTo(2.12, 2)
    expect(best?.angle).toBeCloseTo(163.0, 1)
    expect(nearest.offset).toBe(4)
    expect(pairingLabel(4)).toBe('O(i)···H–N(i+4)')
    expect(pairingLabel(-4)).toBe('N–H(i)···O(i+4)')
    // With a tetrahedral Cα the same torsions close the bond to 2.90 Å.
    expect(hydrogenBonds(helix(-57, -47, withTau(109.5))).best?.distanceNO).toBeCloseTo(2.90, 2)
  })

  it('measures the same geometry from built coordinates', () => {
    for (const [phi, psi, offset] of [[-57, -47, 4], [-49, -26, 3], [-57, -70, 5], [-139, 135, 2]] as const) {
      const chain = buildBackbone(phi, psi, offset + 1)
      const bond = hydrogenBond(helix(phi, psi), offset)
      expect(bond.distanceNO).toBeCloseTo(distance(chain[offset].n, chain[0].o), 9)
      expect(bond.distanceHO).toBeCloseTo(distance(chain[offset].h, chain[0].o), 9)
      expect(bond.angle).toBeCloseTo(angleAt(chain[offset].n, chain[offset].h, chain[0].o), 7)
    }
  })

  it('pairs i → i+3 in the 3₁₀ helix at 2.83 Å', () => {
    const { bonded, best } = hydrogenBonds(helix(-49, -26))
    expect(bonded.map(bond => bond.offset)).toEqual([3])
    expect(best?.distanceNO).toBeCloseTo(2.833, 3)
    expect(best?.angle).toBeGreaterThan(175)
  })

  it('applies the stated window: 2.6 to 3.5 Å between N and O, and at least 120° at the hydrogen', () => {
    expect(HYDROGEN_BOND).toEqual({ minNO: 2.6, maxNO: 3.5, minAngle: 120 })
    for (const [phi, psi] of SAMPLES) for (const offset of BOND_OFFSETS) {
      const bond = hydrogenBond(helix(phi, psi), offset)
      expect(bond.bonded).toBe(bond.distanceNO >= 2.6 && bond.distanceNO <= 3.5 && bond.angle >= 120)
    }
  })
})

describe('winding path', () => {
  it('runs straight from the extended corner on the β side to the target', () => {
    expect(windingTorsions(-57, -47, 0)).toMatchObject({ phi: -180, psi: 180 })
    expect(windingTorsions(-57, -47, 1)).toMatchObject({ phi: -57, psi: -47 })
    expect(windingTorsions(-57, -47, 0.5)).toMatchObject({ phi: -118.5, psi: 66.5 })
    expect(windingTorsions(57, 47, 0)).toMatchObject({ phi: 180, psi: -180 })
    expect(windingTorsions(-57, -47, 7)).toMatchObject({ phi: -57, psi: -47 })
    expect(windingTorsions(-57, -47, -1)).toMatchObject({ phi: -180, psi: 180 })
  })

  it('tightens monotonically into the α-helix without changing hand', () => {
    let residues = 0, rise = Infinity
    for (let k = 0; k <= 100; k++) {
      const now = windingTorsions(-57, -47, k / 100), h = helix(now.phi, now.psi)
      expect(h.hand).toBeGreaterThanOrEqual(0)
      expect(h.residuesPerTurn).toBeGreaterThanOrEqual(residues - 1e-9)
      expect(h.rise).toBeLessThanOrEqual(rise + 1e-9)
      residues = h.residuesPerTurn; rise = h.rise
    }
    const halfway = helix(-118.5, 66.5)
    expect(halfway.residuesPerTurn).toBeCloseTo(2.55, 2)
    expect(halfway.rise).toBeCloseTo(2.88, 2)
    expect(halfway.pitch).toBeCloseTo(7.36, 2)
  })

  it('hands the hydrogen bond from i+3 to i+4 over the last tenth of the path', () => {
    const partner = (fraction: number) => { const now = windingTorsions(-57, -47, fraction); return hydrogenBonds(helix(now.phi, now.psi)).bonded.map(bond => bond.offset) }
    expect(partner(0.5)).toEqual([])
    expect(partner(0.9)).toEqual([3])
    expect(partner(0.96)).toEqual([3, 4])
    expect(partner(1)).toEqual([4])
  })

  it('would cross a closed ring and change hand if it left from (−180°, −180°) instead', () => {
    const hands = new Set<number>()
    let least = Infinity
    for (let k = 1; k <= 200; k++) {
      const f = k / 200, h = helix(-180 + f * 123, -180 + f * 133)
      hands.add(h.hand); least = Math.min(least, h.rise)
    }
    expect([...hands].sort()).toEqual([-1, 1])
    expect(least).toBeLessThan(0.05)
  })
})

describe('the map', () => {
  it('samples the screw on a 5° grid that is symmetric under inversion', () => {
    const map = helixMap()
    expect(map.axis).toHaveLength(73)
    expect(map.axis[0]).toBe(-180)
    expect(map.axis[72]).toBe(180)
    for (let i = 0; i < 73; i += 4) for (let j = 0; j < 73; j += 4) {
      expect(map.rise[72 - i][72 - j]).toBeCloseTo(map.rise[i][j], 9)
      expect(map.cosRotation[72 - i][72 - j]).toBeCloseTo(map.cosRotation[i][j], 9)
    }
    expect(helixMap()).toBe(map)
    expect(helixMap(110)).not.toBe(map)
  })

  it('draws contours that sit on their level when re-evaluated off the grid', () => {
    for (const turns of [3, 3.6, 4.4]) {
      const contours = residuesPerTurnContours(turns)
      expect(contours.length).toBeGreaterThanOrEqual(4)
      for (const contour of contours) for (const [phi, psi] of contour.points) {
        expect(Math.abs(Math.abs(screw(phi, psi).residuesPerTurn) - turns)).toBeLessThan(0.02)
      }
      // Each long run stays on one hand; right-handed runs lie below the n = 2 diagonal or in the far corner.
      for (const contour of contours) {
        const [phi, psi] = contour.points[Math.floor(contour.points.length / 2)]
        expect(screw(phi, psi).hand).toBe(contour.hand)
      }
      expect(new Set(contours.map(contour => contour.hand))).toEqual(new Set([1, -1]))
    }
    for (const rise of [1.5, 2.5, 3.5]) for (const arc of riseContours(rise)) for (const [phi, psi] of arc) expect(Math.abs(screw(phi, psi).rise - rise)).toBeLessThan(0.01)
    for (const line of ringLines()) for (const [phi, psi] of line) expect(screw(phi, psi).rise).toBeLessThan(0.02)
    for (const line of twofoldLine()) for (const [phi, psi] of line) expect(screw(phi, psi).rotation).toBeGreaterThan(179.9)
  })

  it('has one n = 2 line from corner to corner and two ring curves through the edge midpoints, for every backbone angle', () => {
    const ends = (line: [number, number][]) => [line[0], line[line.length - 1]].map(point => point.map(Math.round))
    for (const tau of [105, BACKBONE.nCaC, 117]) {
      expect(twofoldLine(tau)).toHaveLength(1)
      expect(ends(twofoldLine(tau)[0])).toEqual([[-180, 180], [180, -180]])
      const rings = ringLines(tau)
      expect(rings).toHaveLength(2)
      expect(rings.map(ends)).toEqual([[[-180, 0], [0, -180]], [[0, 180], [180, 0]]])
    }
  })

  it('runs the n = 2 line along ψ = −φ exactly when the angles at C and N are equal', () => {
    const symmetric: BackboneGeometry = { ...BACKBONE, caCN: 119, cNCa: 119 }
    for (let phi = -180; phi <= 180; phi += 20) {
      expect(twofoldIndicator(phi, -phi, symmetric)).toBeCloseTo(0, 12)
      expect(helix(phi, -phi, symmetric).rotation).toBeCloseTo(180, 4)
    }
    // With the real 5.5° difference it bows away by up to about 4° of φ + ψ.
    let widest = 0
    for (const [phi, psi] of twofoldLine()[0]) widest = Math.max(widest, Math.abs(phi + psi))
    expect(widest).toBeGreaterThan(3)
    expect(widest).toBeLessThan(4.5)
  })

  it('puts the α-helix where rise is nearly stationary along its own contour', () => {
    // The least rise anywhere on the n = 3.6 line, by brute force over a 0.25° grid.
    let least = { rise: Infinity, phi: 0, psi: 0 }
    for (let phi = -100; phi <= -20; phi += 0.25) for (let psi = -90; psi <= 0; psi += 0.25) {
      const s = screw(phi, psi)
      if (Math.abs(s.residuesPerTurn - 3.6) < 0.003 && s.rise < least.rise) least = { rise: s.rise, phi, psi }
    }
    expect(least.rise).toBeCloseTo(1.57, 2)
    expect(Math.abs(least.phi + 62)).toBeLessThan(1.5)
    expect(Math.abs(least.psi + 41.5)).toBeLessThan(1.5)
  })

  it('chains marching-squares segments into whole polylines', () => {
    const axis = [-2, -1, 0, 1, 2]
    const circle = contourLines(axis, axis.map(x => axis.map(y => x * x + y * y)), 2.5)
    expect(circle).toHaveLength(1)
    expect(circle[0][0]).toEqual(circle[0][circle[0].length - 1])
    for (const [x, y] of circle[0]) expect(Math.abs(Math.hypot(x, y) - Math.sqrt(2.5))).toBeLessThan(0.2)
  })
})
