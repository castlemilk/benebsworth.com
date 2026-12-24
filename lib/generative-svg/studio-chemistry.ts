import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  cylinder3D,
  molecule3D,
  renderScene3D,
  sphere3D,
  sweptTube3D,
  type Dot3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, sqrt } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

type Atom = { pos: Vec3; r?: number; accent?: boolean }
type Bond = readonly [number, number, (1 | 2 | 3)?]

function chemStudy(
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  return {
    id,
    title,
    category: 'Physics',
    provenance: 'illustrative',
    description,
    basis,
    tags: ['realistic', 'studio-3d', 'chemistry', 'molecule', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

function ringAtoms(
  cx: number,
  cy: number,
  cz: number,
  r: number,
  n: number,
  phase = 0,
  zJitter?: (i: number) => number,
  accentIdx: readonly number[] = [],
  atomR = 7.2,
): Atom[] {
  const acc = new Set(accentIdx)
  const out: Atom[] = []
  for (let i = 0; i < n; i++) {
    const a = phase + (tau * i) / n
    out.push({
      pos: [cx + r * cos(a), cy + r * sin(a), cz + (zJitter ? zJitter(i) : 0)],
      r: acc.has(i) ? atomR * 1.08 : atomR,
      accent: acc.has(i),
    })
  }
  return out
}

export const STUDIO_CHEMISTRY_STUDIES: readonly Study[] = [
  chemStudy(
    'caffeine-purine-3d',
    'Caffeine purine alkaloid',
    ['alkaloid', 'organic', 'purine'],
    ['caffeine', 'methylxanthine', 'coffee molecule'],
    'Fused pyrimidinedione and imidazole bicyclic purine core with three N-methyl substituents and twin carbonyl oxygens.',
    'Planar conjugated sp2 purine scaffold with tetrahedral methyl groups and double-bonded carbonyl oxygens.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const s = 28
      const atoms: Atom[] = [
        // 6-membered ring: N1, C2, N3, C4, C5, C6
        { pos: [-s * 1.0, s * 0.52, 0], r: 7.4, accent: true }, // 0 N1
        { pos: [-s * 1.0, -s * 0.52, 0], r: 7.0 }, // 1 C2
        { pos: [-s * 0.1, -s * 1.04, 0], r: 7.4, accent: true }, // 2 N3
        { pos: [s * 0.8, -s * 0.52, 0], r: 7.0 }, // 3 C4
        { pos: [s * 0.8, s * 0.52, 0], r: 7.0 }, // 4 C5
        { pos: [-s * 0.1, s * 1.04, 0], r: 7.0 }, // 5 C6
        // 5-membered imidazole: N7, C8, N9
        { pos: [s * 1.75, s * 0.82, 0], r: 7.4, accent: true }, // 6 N7
        { pos: [s * 2.34, 0, 0], r: 7.0 }, // 7 C8
        { pos: [s * 1.75, -s * 0.82, 0], r: 7.4, accent: true }, // 8 N9
        // Carbonyl O2, O6
        { pos: [-s * 1.88, -s * 1.02, 0], r: 7.8, accent: true }, // 9 O2
        { pos: [-s * 0.1, s * 2.02, 0], r: 7.8, accent: true }, // 10 O6
        // Three methyl carbons on N1, N3, N7
        { pos: [-s * 1.92, s * 1.06, 6], r: 6.8 }, // 11 Me-N1
        { pos: [-s * 0.1, -s * 2.04, -6], r: 6.8 }, // 12 Me-N3
        { pos: [s * 2.08, s * 1.78, 6], r: 6.8 }, // 13 Me-N7
      ]
      const bonds: Bond[] = [
        [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 2], [4, 5, 1], [5, 0, 1],
        [4, 6, 1], [6, 7, 1], [7, 8, 2], [8, 3, 1],
        [1, 9, 2], [5, 10, 2],
        [0, 11, 1], [2, 12, 1], [6, 13, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.25 + n * 0.16, pitch: 0.34 })
    },
  ),

  chemStudy(
    'adrenaline-catecholamine-3d',
    'Adrenaline catecholamine',
    ['neurotransmitter', 'hormone', 'organic'],
    ['epinephrine', 'adrenaline', 'catechol'],
    'Catechol aromatic diol linked to a chiral beta-hydroxyl ethanolamine side chain.',
    'Planar 1,2-dihydroxybenzene ring attached to a staggered sp3 carbon-nitrogen backbone.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = [
        ...ringAtoms(-44, 0, 0, 28, 6, 0, undefined, [], 6.8),
        // Two phenolic OH oxygens
        { pos: [-86, -24, 2], r: 7.6, accent: true }, // 6
        { pos: [-86, 24, -2], r: 7.6, accent: true }, // 7
        // Side chain: CH(OH) - CH2 - NH - CH3
        { pos: [8, 0, 6], r: 7.0 }, // 8 chiral C
        { pos: [14, 34, 18], r: 7.6, accent: true }, // 9 beta-OH
        { pos: [38, -14, -10], r: 7.0 }, // 10 CH2
        { pos: [70, 2, 6], r: 7.6, accent: true }, // 11 NH
        { pos: [98, -14, -8], r: 6.8 }, // 12 CH3
      ]
      const bonds: Bond[] = [
        [0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1],
        [2, 7, 1], [3, 6, 1], [0, 8, 1], [8, 9, 1], [8, 10, 1], [10, 11, 1], [11, 12, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.32 + n * 0.14, pitch: 0.36 })
    },
  ),

  chemStudy(
    'dopamine-phenethylamine-3d',
    'Dopamine neurotransmitter',
    ['neurotransmitter', 'organic', 'catechol'],
    ['dopamine', 'phenethylamine'],
    '3,4-Dihydroxyphenethylamine built from a planar catechol ring and flexible ethylamine tail.',
    'Catechol diol conjugated ring joined to a trans-conformation CH2-CH2-NH2 tether.',
    ['Conformation', 0, 2, 6],
    (n) => {
      const twist = (n - 2) * 0.25
      const atoms: Atom[] = [
        ...ringAtoms(-42, 0, 0, 28, 6, 0, undefined, [], 6.8),
        { pos: [-84, 24, 0], r: 7.6, accent: true }, // 6 O
        { pos: [-84, -24, 0], r: 7.6, accent: true }, // 7 O
        { pos: [10, 0, 4], r: 7.0 }, // 8 C-alpha
        { pos: [40, 18 * cos(twist), 18 * sin(twist) - 10], r: 7.0 }, // 9 C-beta
        { pos: [74, 6 * cos(twist), 14 * sin(twist) + 8], r: 8.0, accent: true }, // 10 N
        { pos: [88, 22, 18], r: 4.8 }, // 11 H
        { pos: [88, -12, 16], r: 4.8 }, // 12 H
      ]
      const bonds: Bond[] = [
        [0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1],
        [2, 6, 1], [3, 7, 1], [0, 8, 1], [8, 9, 1], [9, 10, 1], [10, 11, 1], [10, 12, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.38, pitch: 0.34 })
    },
  ),

  chemStudy(
    'serotonin-indole-3d',
    'Serotonin indoleamine',
    ['neurotransmitter', 'indole', 'organic'],
    ['serotonin', '5-ht', 'tryptamine'],
    '5-Hydroxytryptamine bicyclic indole heterocycle with hydroxyl group and ethylamine chain.',
    'Planar aromatic 6+5 indole scaffold bearing an accent pyrrole nitrogen and primary amine.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = [
        ...ringAtoms(-42, 0, 0, 28, 6, 0, undefined, [], 6.8),
        { pos: [-84, 24, 0], r: 7.6, accent: true }, // 6 5-OH
        { pos: [12, 22, 0], r: 7.0 }, // 7 C3
        { pos: [30, 0, 0], r: 7.0 }, // 8 C2
        { pos: [12, -22, 0], r: 7.6, accent: true }, // 9 N1
        { pos: [32, 46, 10], r: 7.0 }, // 10 CH2
        { pos: [66, 38, -8], r: 7.0 }, // 11 CH2
        { pos: [88, 56, 8], r: 8.0, accent: true }, // 12 NH2
      ]
      const bonds: Bond[] = [
        [0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1],
        [2, 6, 1], [1, 7, 1], [7, 8, 2], [8, 9, 1], [9, 5, 1],
        [7, 10, 1], [10, 11, 1], [11, 12, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.28 + n * 0.16, pitch: 0.36 })
    },
  ),

  chemStudy(
    'penicillin-beta-lactam-3d',
    'Penicillin beta-lactam core',
    ['antibiotic', 'lactam', 'organic'],
    ['penicillin', 'beta-lactam', 'thiazolidine'],
    'Strained four-membered beta-lactam ring fused to a puckered five-membered thiazolidine sulfur heterocycle.',
    'Non-planar butterfly fold between the reactive strained 4-ring carbonyl and sulfur-bearing 5-ring.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = [
        // Beta-lactam 4-ring (N, C=O, CH, CH)
        { pos: [-8, -14, 0], r: 7.6, accent: true }, // 0 N
        { pos: [-38, -12, 10], r: 7.0 }, // 1 C=O
        { pos: [-36, 18, 14], r: 7.0 }, // 2 CH
        { pos: [-6, 16, 4], r: 7.0 }, // 3 bridgehead CH
        { pos: [-64, -26, 18], r: 7.8, accent: true }, // 4 lactam O
        // Thiazolidine 5-ring folded away in -z
        { pos: [24, 24, -12], r: 8.6, accent: true }, // 5 S
        { pos: [42, -4, -18], r: 7.0 }, // 6 C(Me)2
        { pos: [20, -28, -8], r: 7.0 }, // 7 CH-COOH
        // Gem-dimethyl + carboxyl + acylamide stub
        { pos: [68, 4, -8], r: 6.4 }, // 8 Me1
        { pos: [54, -14, -44], r: 6.4 }, // 9 Me2
        { pos: [28, -56, -2], r: 7.0 }, // 10 COOH C
        { pos: [52, -66, 8], r: 7.6, accent: true }, // 11 O
        { pos: [8, -74, -10], r: 7.6, accent: true }, // 12 O
        { pos: [-56, 42, 22], r: 7.4, accent: true }, // 13 amide N
        { pos: [-84, 38, 12], r: 7.0 }, // 14 amide C
      ]
      const bonds: Bond[] = [
        [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 0, 1], [1, 4, 2],
        [3, 5, 1], [5, 6, 1], [6, 7, 1], [7, 0, 1],
        [6, 8, 1], [6, 9, 1], [7, 10, 1], [10, 11, 2], [10, 12, 1],
        [2, 13, 1], [13, 14, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.34 + n * 0.16, pitch: 0.38 })
    },
  ),

  chemStudy(
    'aspirin-acetylsalicylic-3d',
    'Aspirin acetylsalicylic acid',
    ['analgesic', 'ester', 'organic'],
    ['aspirin', 'salicylate'],
    'Ortho-substituted benzene bearing a planar carboxylic acid and tilted acetoxy ester arm.',
    'Steric ortho-twist rotates the acetyl ester plane ~65 degrees out of the aromatic benzene plane.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = [
        ...ringAtoms(-24, 0, 0, 28, 6, 0, undefined, [], 6.8),
        // Carboxyl at atom 0 (+x)
        { pos: [34, 6, 4], r: 7.0 }, // 6 C
        { pos: [54, 26, 8], r: 7.6, accent: true }, // 7 =O
        { pos: [50, -18, 4], r: 7.6, accent: true }, // 8 -OH
        // Ester at atom 1 (+x,+y)
        { pos: [6, 48, 8], r: 7.6, accent: true }, // 9 -O-
        { pos: [14, 68, -18], r: 7.0 }, // 10 C=O
        { pos: [-6, 80, -34], r: 7.6, accent: true }, // 11 =O
        { pos: [42, 74, -24], r: 6.8 }, // 12 CH3
      ]
      const bonds: Bond[] = [
        [0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1],
        [0, 6, 1], [6, 7, 2], [6, 8, 1],
        [1, 9, 1], [9, 10, 1], [10, 11, 2], [10, 12, 1],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.36 + n * 0.15, pitch: 0.38 })
    },
  ),

  chemStudy(
    'cholesterol-steroid-3d',
    'Cholesterol steroid tetracycle',
    ['lipid', 'steroid', 'membrane'],
    ['cholesterol', 'sterol', 'tetracycle'],
    'Four fused trans-chair steroid rings (A-B-C-D) tipped by a polar hydroxyl head and branched hydrocarbon tail.',
    'Cyclopentanoperhydrophenanthrene scaffold with puckered chair conformations and angular methyls.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = [
        // Ring A (0..5)
        { pos: [-96, -12, 6], r: 6.2 }, { pos: [-76, -26, -6], r: 6.2 }, { pos: [-54, -14, 6], r: 6.2 },
        { pos: [-54, 14, -6], r: 6.2 }, { pos: [-76, 26, 6], r: 6.2 }, { pos: [-96, 14, -6], r: 6.2 },
        // Ring B (2,3 shared + 6..9)
        { pos: [-30, -26, -4], r: 6.2 }, { pos: [-8, -14, 6], r: 6.2 }, { pos: [-8, 14, -6], r: 6.2 }, { pos: [-30, 26, 4], r: 6.2 },
        // Ring C (7,8 shared + 10..13)
        { pos: [14, 28, 6], r: 6.2 }, { pos: [36, 16, -6], r: 6.2 }, { pos: [36, -12, 6], r: 6.2 }, { pos: [14, -24, -4], r: 6.2 },
        // Ring D 5-membered (11,12 shared + 14..16)
        { pos: [60, 16, 4], r: 6.2 }, { pos: [70, -6, -6], r: 6.2 }, { pos: [54, -24, 4], r: 6.2 },
        // Polar OH at A-ring C3 + angular methyls + iso-octyl tail
        { pos: [-118, -22, 12], r: 7.6, accent: true }, // 17 OH
        { pos: [-54, 20, 24], r: 5.8, accent: true }, // 18 C19 Me
        { pos: [36, 22, 24], r: 5.8, accent: true }, // 19 C18 Me
        { pos: [88, 22, 8], r: 6.0 }, { pos: [108, 12, -6], r: 6.0 }, { pos: [126, 26, 6], r: 6.0 },
      ]
      const bonds: Bond[] = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
        [2, 6, 2], [6, 7], [7, 8], [8, 9], [9, 3],
        [8, 10], [10, 11], [11, 12], [12, 13], [13, 7],
        [11, 14], [14, 15], [15, 16], [16, 12],
        [0, 17], [3, 18], [11, 19], [14, 20], [20, 21], [21, 22],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.25 + n * 0.14, pitch: 0.42 })
    },
  ),

  chemStudy(
    'chlorophyll-chlorin-mg',
    'Chlorophyll Mg-chlorin ring',
    ['photosynthesis', 'macrocycle', 'coordination'],
    ['chlorophyll', 'chlorin', 'magnesium'],
    'Planar tetrapyrrole chlorin macrocycle coordinating a central magnesium(II) ion in square-planar geometry.',
    'Four nitrogen donors bound radially to central Mg2+ surrounded by methine bridges and conjugated pyrroles.',
    ['View pitch', 1, 3, 6],
    (n) => {
      const atoms: Atom[] = [{ pos: [0, 0, 0], r: 10.5, accent: true }]
      const bonds: Bond[] = []
      const rN = 32
      const rB = 62
      for (let q = 0; q < 4; q++) {
        const a = q * (PI / 2) + PI / 4
        const base = atoms.length
        // Pyrrole N + 4 ring carbons
        atoms.push(
          { pos: [rN * cos(a), rN * sin(a), 0], r: 7.4, accent: true },
          { pos: [48 * cos(a - 0.34), 48 * sin(a - 0.34), 0], r: 6.4 },
          { pos: [74 * cos(a - 0.22), 74 * sin(a - 0.22), 0], r: 6.4 },
          { pos: [74 * cos(a + 0.22), 74 * sin(a + 0.22), 0], r: 6.4 },
          { pos: [48 * cos(a + 0.34), 48 * sin(a + 0.34), 0], r: 6.4 },
        )
        bonds.push(
          [0, base, 1],
          [base, base + 1, 1], [base + 1, base + 2, 1], [base + 2, base + 3, q === 3 ? 1 : 2],
          [base + 3, base + 4, 1], [base + 4, base, 1],
        )
      }
      // 4 methine bridge carbons
      for (let q = 0; q < 4; q++) {
        const am = q * (PI / 2)
        const mIdx = atoms.length
        atoms.push({ pos: [rB * cos(am), rB * sin(am), 0], r: 6.4 })
        const prevC = 1 + ((q + 3) % 4) * 5 + 4
        const nextC = 1 + q * 5 + 1
        bonds.push([prevC, mIdx, 2], [mIdx, nextC, 1])
      }
      return molecule3D(atoms, bonds, { yaw: 0.36, pitch: 0.22 + n * 0.14 })
    },
  ),

  chemStudy(
    'porphyrin-heme-core',
    'Heme iron porphyrin complex',
    ['metalloprotein', 'macrocycle', 'iron'],
    ['heme', 'porphyrin', 'hemoglobin'],
    'Iron(II) protoporphyrin IX octahedral coordination center with axial histidine nitrogen and dioxygen ligand.',
    'Planar aromatic porphyrin ring with Fe center, proximal axial donor below, and bent O2 ligand above.',
    ['O2 angle', 1, 3, 6],
    (n) => {
      const atoms: Atom[] = [{ pos: [0, 0, 0], r: 11.2, accent: true }]
      const bonds: Bond[] = []
      for (let q = 0; q < 4; q++) {
        const a = (q * PI) / 2
        const base = atoms.length
        atoms.push(
          { pos: [34 * cos(a), 0, 34 * sin(a)], r: 7.4, accent: true },
          { pos: [54 * cos(a - 0.32), 0, 54 * sin(a - 0.32)], r: 6.2 },
          { pos: [74 * cos(a - 0.18), 0, 74 * sin(a - 0.18)], r: 6.2 },
          { pos: [74 * cos(a + 0.18), 0, 74 * sin(a + 0.18)], r: 6.2 },
          { pos: [54 * cos(a + 0.32), 0, 54 * sin(a + 0.32)], r: 6.2 },
        )
        bonds.push(
          [0, base, 1],
          [base, base + 1, 1], [base + 1, base + 2, 1], [base + 2, base + 3, 2], [base + 3, base + 4, 1], [base + 4, base, 1],
        )
      }
      for (let q = 0; q < 4; q++) {
        const am = q * (PI / 2) + PI / 4
        const mIdx = atoms.length
        atoms.push({ pos: [66 * cos(am), 0, 66 * sin(am)], r: 6.2 })
        bonds.push([1 + q * 5 + 4, mIdx, 1], [mIdx, 1 + ((q + 1) % 4) * 5 + 1, 2])
      }
      // Axial O2 (bent Pauling geometry) + proximal His N below
      const oa = 0.55 + n * 0.12
      const o1 = atoms.length
      atoms.push(
        { pos: [0, 32, 0], r: 8.2, accent: true },
        { pos: [24 * sin(oa), 32 + 24 * cos(oa), 8], r: 8.2, accent: true },
        { pos: [0, -34, 0], r: 7.6, accent: true },
      )
      bonds.push([0, o1, 1], [o1, o1 + 1, 2], [0, o1 + 2, 1])
      return molecule3D(atoms, bonds, { yaw: 0.52, pitch: 0.44 })
    },
  ),

  chemStudy(
    'crown-ether-18-6',
    '18-Crown-6 potassium host',
    ['supramolecular', 'macrocycle', 'host-guest'],
    ['crown ether', '18-crown-6', 'ionophore'],
    'Alternating ethylene-oxy macrocycle chelating a central potassium cation in D3d crown symmetry.',
    'Six inward-facing ether oxygen donors alternating above and below the mean ring plane.',
    ['Ring pucker', 1, 3, 6],
    (n) => {
      const pucker = 4 + n * 2.8
      const atoms: Atom[] = [{ pos: [0, 0, 0], r: 12.5, accent: true }]
      const bonds: Bond[] = []
      const ringCount = 18
      for (let i = 0; i < ringCount; i++) {
        const a = (tau * i) / ringCount
        const isO = i % 3 === 0
        const rad = isO ? 46 : 64
        const y = (i % 2 === 0 ? 1 : -1) * (isO ? pucker : pucker * 0.65)
        atoms.push({ pos: [rad * cos(a), y, rad * sin(a)], r: isO ? 7.8 : 6.2, accent: isO })
        const cur = i + 1
        const next = ((i + 1) % ringCount) + 1
        bonds.push([cur, next, 1])
        if (isO) bonds.push([0, cur, 1])
      }
      return molecule3D(atoms, bonds, { yaw: 0.42, pitch: 0.56 })
    },
  ),

  chemStudy(
    'ferrocene-sandwich-3d',
    'Ferrocene metallocene sandwich',
    ['organometallic', 'sandwich', 'iron'],
    ['ferrocene', 'metallocene', 'cyclopentadienyl'],
    'Bis(cyclopentadienyl)iron(II) sandwich complex suspending an Fe center between two parallel aromatic pentagons.',
    'Two staggered D5d cyclopentadienyl decks coordinated symmetrically to a central iron(II) atom.',
    ['Ring twist', 0, 3, 6],
    (n) => {
      const twist = (n / 6) * (PI / 5)
      const atoms: Atom[] = [{ pos: [0, 0, 0], r: 12.5, accent: true }]
      const bonds: Bond[] = []
      const rCp = 40
      const h = 36
      for (let deck = 0; deck < 2; deck++) {
        const y = deck === 0 ? h : -h
        const phase = deck === 0 ? 0 : twist
        const base = atoms.length
        for (let i = 0; i < 5; i++) {
          const a = phase + (tau * i) / 5
          atoms.push({ pos: [rCp * cos(a), y, rCp * sin(a)], r: 7.4 })
        }
        for (let i = 0; i < 5; i++) {
          bonds.push([base + i, base + ((i + 1) % 5), 1], [0, base + i, 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.56, pitch: 0.36 })
    },
  ),

  chemStudy(
    'cubane-c8h8-cage',
    'Cubane strained C8H8 cage',
    ['polyhedrane', 'strained', 'cage'],
    ['cubane', 'platonic hydrocarbon'],
    'Octahedrally symmetric cubic hydrocarbon locking eight sp3 carbons into 90-degree bond angles.',
    'Perfect 8-vertex cube core with radial C-H bonds extending along all four cube body diagonals.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const s = 32
      const hs = 56
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      for (let i = 0; i < 8; i++) {
        const sx = i & 1 ? 1 : -1
        const sy = i & 2 ? 1 : -1
        const sz = i & 4 ? 1 : -1
        atoms.push({ pos: [sx * s, sy * s, sz * s], r: 8.6, accent: (i % 3) === 0 })
      }
      for (let i = 0; i < 8; i++) {
        const sx = i & 1 ? 1 : -1
        const sy = i & 2 ? 1 : -1
        const sz = i & 4 ? 1 : -1
        atoms.push({ pos: [sx * hs, sy * hs, sz * hs], r: 5.0 })
        bonds.push([i, 8 + i, 1])
      }
      for (let i = 0; i < 8; i++) {
        for (let bit = 1; bit <= 4; bit <<= 1) {
          if ((i & bit) === 0) bonds.push([i, i | bit, 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.54 + n * 0.14, pitch: 0.42 })
    },
  ),

  chemStudy(
    'adamantane-diamondoid-3d',
    'Adamantane diamondoid cage',
    ['diamondoid', 'cage', 'organic'],
    ['adamantane', 'tricyclodecane'],
    'Strain-free C10H16 cage composed of three fused chair cyclohexane rings matching the diamond unit cell.',
    'Four bridgehead tetrahedral vertices linked by six methylene bridges in Td point-group symmetry.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const s = 34
      const atoms: Atom[] = [
        // 4 tetrahedral bridgeheads
        { pos: [s, s, s], r: 8.8, accent: true },
        { pos: [s, -s, -s], r: 8.8, accent: true },
        { pos: [-s, s, -s], r: 8.8, accent: true },
        { pos: [-s, -s, s], r: 8.8, accent: true },
        // 6 octahedral methylene bridges
        { pos: [s * 1.45, 0, 0], r: 7.4 },
        { pos: [-s * 1.45, 0, 0], r: 7.4 },
        { pos: [0, s * 1.45, 0], r: 7.4 },
        { pos: [0, -s * 1.45, 0], r: 7.4 },
        { pos: [0, 0, s * 1.45], r: 7.4 },
        { pos: [0, 0, -s * 1.45], r: 7.4 },
      ]
      const bonds: Bond[] = [
        [0, 4], [1, 4], [2, 5], [3, 5],
        [0, 6], [2, 6], [1, 7], [3, 7],
        [0, 8], [3, 8], [1, 9], [2, 9],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.58 + n * 0.14, pitch: 0.38 })
    },
  ),

  chemStudy(
    'helicene-chiral-spiral',
    'Hexahelicene chiral helix',
    ['chiral', 'aromatic', 'helix'],
    ['helicene', 'hexahelicene', 'helical aromatic'],
    'Ortho-fused polycyclic aromatic rings forced out of planarity into a screw-sense molecular helix.',
    'Steric overlap between terminal benzene rings generates axial helical chirality without stereocenters.',
    ['Fused rings', 5, 6, 8],
    (n) => {
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      const rings = n
      const rIn = 24
      const rOut = 54
      const stepA = 0.72
      const dz = 11
      for (let i = 0; i <= rings; i++) {
        const a = i * stepA
        const z = (i - rings / 2) * dz
        const idx = atoms.length
        atoms.push(
          { pos: [rIn * cos(a), z, rIn * sin(a)], r: 6.8, accent: i === 0 || i === rings },
          { pos: [rOut * cos(a), z + 1.5, rOut * sin(a)], r: 6.4 },
        )
        bonds.push([idx, idx + 1, 1])
        if (i > 0) {
          const prev = idx - 2
          const am = (i - 0.5) * stepA
          const mid = atoms.length
          atoms.push({ pos: [(rOut + 12) * cos(am), z - dz * 0.5, (rOut + 12) * sin(am)], r: 6.2 })
          bonds.push([prev, idx, 1], [prev + 1, mid, 2], [mid, idx + 1, 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.5, pitch: 0.46 })
    },
  ),

  chemStudy(
    'rotaxane-molecular-shuttle',
    'Rotaxane molecular shuttle',
    ['supramolecular', 'nanomachine', 'mechanical-bond'],
    ['rotaxane', 'molecular shuttle', 'interlocked'],
    'Mechanically interlocked macrocyclic ring threaded onto a dumbbell axle capped by bulky stoppers.',
    'Non-covalent host-guest ring translating between two recognition stations along a linear axle.',
    ['Ring position', 0, 3, 6],
    (n) => {
      const shift = (n - 3) * 14
      const faces: Face3D[] = []
      // Linear axle + recognition stations
      faces.push(...cylinder3D([-88, 0, 0], [88, 0, 0], 4.2, 4.2, 10, { role: 'ink' }))
      faces.push(...cylinder3D([-44, 0, 0], [-28, 0, 0], 7.5, 7.5, 10, { role: 'accent' }))
      faces.push(...cylinder3D([28, 0, 0], [44, 0, 0], 7.5, 7.5, 10, { role: 'accent' }))
      // Bulky dendritic stopper spheres on both ends
      for (const sx of [-92, 92]) {
        faces.push(...sphere3D([sx, 0, 0], 14, 14, 14, 10, 8, { role: 'ink', cull: true }))
        for (let k = 0; k < 3; k++) {
          const a = (tau * k) / 3
          faces.push(...sphere3D([sx + Math.sign(sx) * 12, 16 * cos(a), 16 * sin(a)], 9, 9, 9, 8, 6, { role: 'ink', cull: true }))
        }
      }
      // Threaded torus macrocycle ring
      faces.push(
        ...sweptTube3D(
          (t) => [shift + 4 * sin(t * tau * 2), 26 * cos(t * tau), 26 * sin(t * tau)],
          () => 5.6,
          28,
          8,
          { closed: true, role: 'accent', cull: true },
        ),
      )
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.34 })
    },
  ),

  chemStudy(
    'catenane-interlocked-rings',
    'Catenane interlocked rings',
    ['supramolecular', 'topology', 'mechanical-bond'],
    ['catenane', 'hopf link', 'olympiadane'],
    'Two mechanically interlocked macrocyclic rings linked like a Hopf chain without any covalent bond between them.',
    'Orthogonal macrocycles passing through each other’s cavity in topologically permanent entanglement.',
    ['Link count', 2, 2, 3],
    (n) => {
      const faces: Face3D[] = []
      const r = 38
      faces.push(
        ...sweptTube3D((t) => [-20 + r * cos(t * tau), r * sin(t * tau), 0], () => 6.2, 32, 8, { closed: true, role: 'ink', cull: true }),
      )
      faces.push(
        ...sweptTube3D((t) => [20 + r * cos(t * tau), 0, r * sin(t * tau)], () => 6.2, 32, 8, { closed: true, role: 'accent', cull: true }),
      )
      if (n >= 3) {
        faces.push(
          ...sweptTube3D((t) => [60 + r * cos(t * tau), r * sin(t * tau), 0], () => 6.2, 32, 8, { closed: true, role: 'ink', cull: true }),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.44 })
    },
  ),

  chemStudy(
    'calixarene-molecular-cup',
    'Calix[4]arene molecular chalice',
    ['supramolecular', 'macrocycle', 'receptor'],
    ['calixarene', 'molecular cup', 'cone conformer'],
    'Cone-conformation cyclic tetramer of phenol rings forming a hydrophobic chalice with a hydrogen-bonded lower rim.',
    'Four flared aromatic walls bridged by methylene hinges creating an upper wide rim and narrow polar base.',
    ['Ring units', 4, 4, 6],
    (n) => {
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        const base = atoms.length
        // Bottom OH + 4-point tilted benzene facet + top tert-butyl anchor
        atoms.push(
          { pos: [26 * cos(a), -36, 26 * sin(a)], r: 7.4, accent: true }, // OH
          { pos: [34 * cos(a), -18, 34 * sin(a)], r: 6.4 }, // C1
          { pos: [48 * cos(a - 0.24), 4, 48 * sin(a - 0.24)], r: 6.4 }, // C2
          { pos: [60 * cos(a), 26, 60 * sin(a)], r: 6.8 }, // C4 top
          { pos: [48 * cos(a + 0.24), 4, 48 * sin(a + 0.24)], r: 6.4 }, // C6
        )
        bonds.push([base, base + 1, 1], [base + 1, base + 2, 2], [base + 2, base + 3, 1], [base + 3, base + 4, 2], [base + 4, base + 1, 1])
      }
      // Methylene bridges between adjacent rings
      for (let i = 0; i < n; i++) {
        const am = (tau * (i + 0.5)) / n
        const mIdx = atoms.length
        atoms.push({ pos: [46 * cos(am), -8, 46 * sin(am)], r: 6.2 })
        bonds.push([i * 5 + 4, mIdx, 1], [mIdx, ((i + 1) % n) * 5 + 2, 1])
      }
      return molecule3D(atoms, bonds, { yaw: 0.44, pitch: 0.34 })
    },
  ),

  chemStudy(
    'dendrimer-pamam-starburst',
    'PAMAM starburst dendrimer',
    ['polymer', 'nanomedicine', 'fractal'],
    ['dendrimer', 'starburst polymer', 'nanocarrier'],
    'Radially branched tree-like macromolecule doubling its terminal functional groups at every synthetic generation.',
    '3D Cayley-tree molecular branching radiating symmetrically from a tetrahedral focal core.',
    ['Generations', 2, 3, 3],
    (n) => {
      const atoms: Atom[] = [{ pos: [0, 0, 0], r: 9.0, accent: true }]
      const bonds: Bond[] = []
      const dirs: Vec3[] = [
        [1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1],
      ]
      const branch = (parentIdx: number, p: Vec3, dir: Vec3, gen: number, len: number) => {
        if (gen === 0) return
        const dlen = sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2) || 1
        const u: Vec3 = [dir[0] / dlen, dir[1] / dlen, dir[2] / dlen]
        const next: Vec3 = [p[0] + u[0] * len, p[1] + u[1] * len, p[2] + u[2] * len]
        const idx = atoms.length
        atoms.push({ pos: next, r: gen === 1 ? 6.4 : 5.4, accent: gen === 1 })
        bonds.push([parentIdx, idx, 1])
        if (gen > 1) {
          const ref: Vec3 = Math.abs(u[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]
          const bx: Vec3 = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]]
          const bl = sqrt(bx[0] ** 2 + bx[1] ** 2 + bx[2] ** 2) || 1
          const v1: Vec3 = [bx[0] / bl, bx[1] / bl, bx[2] / bl]
          const v2: Vec3 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]]
          for (let k = 0; k < 2; k++) {
            const sign = k === 0 ? 1 : -1
            const childDir: Vec3 = [
              u[0] * 0.65 + (v1[0] * sign + v2[0] * (gen % 2 ? 0.5 : -0.5)) * 0.72,
              u[1] * 0.65 + (v1[1] * sign + v2[1] * (gen % 2 ? 0.5 : -0.5)) * 0.72,
              u[2] * 0.65 + (v1[2] * sign + v2[2] * (gen % 2 ? 0.5 : -0.5)) * 0.72,
            ]
            branch(idx, next, childDir, gen - 1, len * 0.74)
          }
        }
      }
      for (const d of dirs) branch(0, [0, 0, 0], d, n, 36)
      return molecule3D(atoms, bonds, { yaw: 0.52, pitch: 0.36 })
    },
  ),

  chemStudy(
    'graphene-armchair-ribbon',
    'Armchair graphene nanoribbon',
    ['nanomaterial', 'carbon', 'lattice'],
    ['graphene', 'nanoribbon', 'sp2 carbon'],
    'Finite-width honeycomb carbon strip exhibiting armchair edge quantization and delocalized pi-bonding.',
    'Hexagonal sp2 carbon lattice tilted in perspective with gently rippled acoustic phonon undulation.',
    ['Ribbon length', 4, 5, 7],
    (n) => {
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      const map = new Map<string, number>()
      const s = 17
      const rows = 3
      const addNode = (x: number, z: number, edge: boolean) => {
        const key = `${Math.round(x * 2)},${Math.round(z * 2)}`
        const ex = map.get(key)
        if (ex !== undefined) return ex
        const y = 6 * sin(x * 0.04) * cos(z * 0.05)
        const idx = atoms.length
        atoms.push({ pos: [x, y, z], r: edge ? 5.8 : 5.2, accent: edge })
        map.set(key, idx)
        return idx
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < n; c++) {
          const cx = (c - (n - 1) / 2) * s * 1.5
          const cz = (r - (rows - 1) / 2) * s * sqrt(3) + (c % 2) * s * sqrt(3) * 0.5
          const ids: number[] = []
          for (let k = 0; k < 6; k++) {
            const a = (tau * k) / 6
            ids.push(addNode(cx + s * cos(a), cz + s * sin(a), r === 0 || r === rows - 1))
          }
          for (let k = 0; k < 6; k++) bonds.push([ids[k], ids[(k + 1) % 6], 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.44, pitch: 0.52 })
    },
  ),

  chemStudy(
    'hexagonal-boron-nitride',
    'Hexagonal boron nitride sheet',
    ['nanomaterial', 'ceramic', 'lattice'],
    ['h-bn', 'white graphene', 'boron nitride'],
    'Alternating B-N honeycomb monolayer forming a wide-bandgap 2D dielectric insulator.',
    'Isostructural to graphene with polar boron (accent) and nitrogen (ink) sublattices.',
    ['Sheet span', 3, 4, 5],
    (n) => {
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      const map = new Map<string, number>()
      const s = 18
      const addNode = (x: number, z: number, isB: boolean) => {
        const key = `${Math.round(x * 2)},${Math.round(z * 2)}`
        const ex = map.get(key)
        if (ex !== undefined) return ex
        const idx = atoms.length
        atoms.push({ pos: [x, 0, z], r: isB ? 6.0 : 5.4, accent: isB })
        map.set(key, idx)
        return idx
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const cx = (c - (n - 1) / 2) * s * 1.5
          const cz = (r - (n - 1) / 2) * s * sqrt(3) + (c % 2) * s * sqrt(3) * 0.5
          const ids: number[] = []
          for (let k = 0; k < 6; k++) {
            const a = (tau * k) / 6
            ids.push(addNode(cx + s * cos(a), cz + s * sin(a), k % 2 === 0))
          }
          for (let k = 0; k < 6; k++) bonds.push([ids[k], ids[(k + 1) % 6], 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.54, pitch: 0.58 })
    },
  ),

  chemStudy(
    'quartz-silicate-helix',
    'Alpha-quartz SiO4 helical chain',
    ['mineral', 'crystal', 'silicate'],
    ['quartz', 'silica', 'sio2'],
    'Corner-sharing SiO4 tetrahedra spiraling around a 3-fold screw axis responsible for optical piezoelectricity.',
    'Helical chain of silicon centers bridged by shared oxygen vertices in trigonal symmetry.',
    ['Tetrahedra', 4, 6, 8],
    (n) => {
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      let prevO = -1
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / 3
        const y = (i - (n - 1) / 2) * 24
        const siPos: Vec3 = [26 * cos(a), y, 26 * sin(a)]
        const siIdx = atoms.length
        atoms.push({ pos: siPos, r: 8.2, accent: true })
        if (prevO >= 0) bonds.push([prevO, siIdx, 1])
        // Two terminal oxygens + one bridging oxygen to next Si
        const o1: Vec3 = [siPos[0] + 18 * cos(a + 0.5), y + 4, siPos[2] + 18 * sin(a + 0.5)]
        const o2: Vec3 = [siPos[0] + 18 * cos(a - 0.5), y - 4, siPos[2] + 18 * sin(a - 0.5)]
        const i1 = atoms.length
        atoms.push({ pos: o1, r: 5.8 }, { pos: o2, r: 5.8 })
        bonds.push([siIdx, i1, 1], [siIdx, i1 + 1, 1])
        if (i + 1 < n) {
          const an = ((i + 1) * tau) / 3
          const ob: Vec3 = [22 * cos((a + an) * 0.5), y + 12, 22 * sin((a + an) * 0.5)]
          prevO = atoms.length
          atoms.push({ pos: ob, r: 6.2 })
          bonds.push([siIdx, prevO, 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.5, pitch: 0.34 })
    },
  ),

  chemStudy(
    'spinel-crystal-cell',
    'Spinel AB2O4 oxide unit cell',
    ['crystal', 'mineral', 'solid-state'],
    ['spinel', 'magnetite', 'cubic oxide'],
    'Cubic oxide lattice combining tetrahedral A-site cations and octahedral B-site coordination polyhedra.',
    'Representative octant of the Fd-3m spinel crystal showing linked oxygen cages around metal centers.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const s = 42
      const atoms: Atom[] = [
        // Central tetrahedral A-cation + 4 O corners
        { pos: [0, 0, 0], r: 9.2, accent: true },
        { pos: [20, 20, 20], r: 6.4 },
        { pos: [20, -20, -20], r: 6.4 },
        { pos: [-20, 20, -20], r: 6.4 },
        { pos: [-20, -20, 20], r: 6.4 },
        // Four octahedral B-cations on cubic octant corners
        { pos: [s, s, -s], r: 8.0, accent: true },
        { pos: [s, -s, s], r: 8.0, accent: true },
        { pos: [-s, s, s], r: 8.0, accent: true },
        { pos: [-s, -s, -s], r: 8.0, accent: true },
        // 6 face-center O atoms
        { pos: [s, 0, 0], r: 6.2 }, { pos: [-s, 0, 0], r: 6.2 },
        { pos: [0, s, 0], r: 6.2 }, { pos: [0, -s, 0], r: 6.2 },
        { pos: [0, 0, s], r: 6.2 }, { pos: [0, 0, -s], r: 6.2 },
      ]
      const bonds: Bond[] = [
        [0, 1], [0, 2], [0, 3], [0, 4],
        [5, 9], [5, 11], [5, 14], [6, 9], [6, 12], [6, 13],
        [7, 10], [7, 11], [7, 13], [8, 10], [8, 12], [8, 14],
        [1, 9], [1, 11], [1, 13], [2, 9], [2, 12], [2, 14],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.56 + n * 0.14, pitch: 0.42 })
    },
  ),

  chemStudy(
    'fluorite-caf2-lattice',
    'Fluorite CaF2 cubic lattice',
    ['crystal', 'mineral', 'ionic'],
    ['fluorite', 'calcium fluoride', 'cubic'],
    'Face-centered cubic calcium array enclosing eight tetrahedral fluoride anions in cubic coordination.',
    'Fm-3m ionic crystal showing 8-fold cubic coordination of Ca2+ and 4-fold tetrahedral F- sites.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const s = 48
      const h = 24
      const atoms: Atom[] = []
      const bonds: Bond[] = []
      // 8 FCC corner Ca atoms
      for (let i = 0; i < 8; i++) {
        atoms.push({ pos: [(i & 1 ? 1 : -1) * s, (i & 2 ? 1 : -1) * s, (i & 4 ? 1 : -1) * s], r: 8.2, accent: true })
      }
      // 8 inner F atoms
      for (let i = 0; i < 8; i++) {
        const fx = (i & 1 ? 1 : -1) * h
        const fy = (i & 2 ? 1 : -1) * h
        const fz = (i & 4 ? 1 : -1) * h
        atoms.push({ pos: [fx, fy, fz], r: 6.2 })
        bonds.push([i, 8 + i, 1])
      }
      // Connect inner F cube
      for (let i = 0; i < 8; i++) {
        for (let b = 1; b <= 4; b <<= 1) {
          if ((i & b) === 0) bonds.push([8 + i, 8 + (i | b), 1])
        }
      }
      return molecule3D(atoms, bonds, { yaw: 0.54 + n * 0.14, pitch: 0.4 })
    },
  ),

  chemStudy(
    'rutile-tio2-octahedra',
    'Rutile TiO2 octahedral cell',
    ['crystal', 'photocatalyst', 'oxide'],
    ['rutile', 'titanium dioxide', 'tetragonal'],
    'Tetragonal TiO2 crystal of edge-sharing TiO6 octahedra running along the c-axis.',
    'Body-centered titanium atom octahedrally coordinated by six planar oxygen neighbors.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const a = 44
      const c = 32
      const atoms: Atom[] = [
        // Central Ti + 8 corner Ti
        { pos: [0, 0, 0], r: 9.2, accent: true },
        { pos: [a, c, a], r: 7.4, accent: true }, { pos: [a, c, -a], r: 7.4, accent: true },
        { pos: [-a, c, a], r: 7.4, accent: true }, { pos: [-a, c, -a], r: 7.4, accent: true },
        { pos: [a, -c, a], r: 7.4, accent: true }, { pos: [a, -c, -a], r: 7.4, accent: true },
        { pos: [-a, -c, a], r: 7.4, accent: true }, { pos: [-a, -c, -a], r: 7.4, accent: true },
        // 6 equatorial & apical oxygens around central Ti
        { pos: [26, 0, 26], r: 6.2 }, { pos: [-26, 0, -26], r: 6.2 },
        { pos: [18, c, -18], r: 6.2 }, { pos: [-18, c, 18], r: 6.2 },
        { pos: [18, -c, -18], r: 6.2 }, { pos: [-18, -c, 18], r: 6.2 },
      ]
      const bonds: Bond[] = [
        [0, 9], [0, 10], [0, 11], [0, 12], [0, 13], [0, 14],
        [9, 1], [9, 5], [10, 4], [10, 8], [11, 2], [12, 3], [13, 6], [14, 7],
      ]
      return molecule3D(atoms, bonds, { yaw: 0.48 + n * 0.14, pitch: 0.36 })
    },
  ),

  chemStudy(
    'ice-ih-hexagonal-cage',
    'Ice Ih hexagonal hydrogen cage',
    ['water', 'crystal', 'hydrogen-bond'],
    ['ice crystal', 'ice ih', 'hexagonal ice'],
    'Open six-fold puckered chair cage of tetrahedrally hydrogen-bonded water molecules causing ice buoyancy.',
    'Two stacked chair-conformation H2O hexagons linked by vertical axial hydrogen bridges.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const atoms: Atom[] = []
      const wires: Wire3D[] = []
      const r = 42
      for (let layer = 0; layer < 2; layer++) {
        const y0 = layer === 0 ? 28 : -28
        for (let i = 0; i < 6; i++) {
          const a = (tau * i) / 6
          const dy = (i % 2 === 0 ? 1 : -1) * 7
          atoms.push({ pos: [r * cos(a), y0 + dy, r * sin(a)], r: 8.2, accent: true })
        }
      }
      // Hydrogen bonds between oxygen nodes (dashed wires + mid H atoms)
      const pairs: Array<[number, number]> = []
      for (let i = 0; i < 6; i++) {
        pairs.push([i, (i + 1) % 6], [6 + i, 6 + ((i + 1) % 6)])
        if (i % 2 === 0) pairs.push([i, 6 + i])
      }
      const dots: Dot3D[] = []
      for (const [ia, ib] of pairs) {
        const a = atoms[ia].pos
        const b = atoms[ib].pos
        const hPos: Vec3 = [a[0] * 0.65 + b[0] * 0.35, a[1] * 0.65 + b[1] * 0.35, a[2] * 0.65 + b[2] * 0.35]
        wires.push({ pts: [a, hPos], role: 'ink', emphasis: true })
        dots.push({ pt: hPos, radius: 4.5, role: 'ink', glossy: true, worldRadius: true })
        wires.push({ pts: [hPos, b], role: 'accent', stroke: 'fine', dash: 'dashed' })
      }
      for (const atom of atoms) {
        dots.push({ pt: atom.pos, radius: atom.r ?? 8, role: 'accent', glossy: true, worldRadius: true })
      }
      return renderScene3D({ faces: [], wires, dots }, { shadow: true, padX: 26, padY: 22, yaw: 0.48 + n * 0.14, pitch: 0.42 })
    },
  ),
]
