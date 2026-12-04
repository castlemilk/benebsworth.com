import { BackboneHelixDiagram } from '../../../../components/lab/spatial/diagrams/backbone-helix'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  ATOM_NAMES, BACKBONE, CONFORMATIONS, HYDROGEN_BOND, atomAt, helix, hydrogenBonds, pairingLabel, signedTurn, windingTorsions,
  type AtomName, type Helix, type Vec,
} from '../models/backbone-helix'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialParams, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const LIME = '#bef264'
const GREY = '#9199ae'
const ROSE = '#ff9ec4'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const WHITE = '#eff8ff'

/** Residues drawn. */
export const RESIDUES = 14
/** The chain is centred here and rescaled to fill this half-height, so it clears the floor grid at y = −2.35. */
const CENTRE_Y = 0.15
const HALF_HEIGHT = 2.45
/** World units per ångström never exceed this, so a chain that closes into a ring stays in frame. */
export const MAX_SCALE = 0.26
const SCALE_BAR = 10
/** The floor wheel: the direction of every Cα seen straight down the axis, drawn at a fixed radius. */
const WHEEL_RADIUS = 1.7
const WHEEL_Y = -2.32
const MID = (RESIDUES - 1) / 2
const RIBBON_STEPS = 6

const geometryFor = (p: SpatialParams) => ({ ...BACKBONE, nCaC: p.tau })

/** The conformation on stage at a timeline fraction: a point on the straight path from the extended chain to the target. */
export function frameHelix(p: SpatialParams, fraction: number): Helix {
  const now = windingTorsions(p.phi, p.psi, fraction)
  return helix(now.phi, now.psi, geometryFor(p))
}

/**
 * Place the helix frame on stage: axis up the world y axis, the middle of the chain at azimuth 0
 * facing the viewer. The map (x, y, z) → (y, z, x) is a proper rotation, so handedness is preserved.
 */
export function stageLayout(h: Helix) {
  const heights = ATOM_NAMES.map(name => h.atoms[name].height)
  const low = Math.min(...heights) - MID * h.rise, high = Math.max(...heights) + MID * h.rise
  const scale = Math.min(MAX_SCALE, 2 * HALF_HEIGHT / (high - low))
  const centre = (low + high) / 2
  const place = ([x, y, z]: Vec): Vec3 => [y * scale, (z - centre) * scale + CENTRE_Y, x * scale]
  const atom = (name: AtomName, index: number) => place(atomAt(h, name, index - MID))
  const reach = Math.max(...ATOM_NAMES.map(name => h.atoms[name].radius)) * scale
  return { scale, place, atom, reach, bottom: (low - centre) * scale + CENTRE_Y, top: (high - centre) * scale + CENTRE_Y }
}

const fixed = (value: number, digits: number) => value.toFixed(digits)

function handWords(h: Helix) {
  const turns = Math.abs(h.residuesPerTurn)
  if (Math.abs(turns - 2) < 0.005) return '2.00, flat twofold ribbon'
  if (h.hand === 0) return `${fixed(turns, 2)}, closed ring`
  return `${fixed(turns, 2)}, ${h.hand > 0 ? 'right' : 'left'}-handed`
}

function bondWords(h: Helix) {
  const { best, nearest } = hydrogenBonds(h)
  if (best) return `${fixed(best.distanceNO, 2)} Å, ${pairingLabel(best.offset)}, bonded`
  const reason = nearest.distanceNO < HYDROGEN_BOND.minNO ? 'atoms overlap'
    : nearest.distanceNO > HYDROGEN_BOND.maxNO ? 'too far to bond'
    : `N–H···O bent to ${fixed(nearest.angle, 0)}°, no bond`
  return `${fixed(nearest.distanceNO, 2)} Å, ${pairingLabel(nearest.offset)}, ${reason}`
}

export const lesson: SpatialLesson = {
  slug: 'backbone-helix', title: 'Backbone torsions and helices', category: 'biology',
  blogSlug: 'two-angles-wind-a-protein-helix', accent: LIME,
  description: 'Repeat one pair of backbone torsions along a polypeptide and read off the helix it winds: residues per turn, rise, radius and hydrogen bonds.',
  cameraDistance: 9.5,
  diagram: BackboneHelixDiagram,
  inspectionStart: 1,
  timelineLabel: 'Animation timeline · winding from the extended strand to the target φ, ψ',
  stops: [{ label: 'Extended strand', fraction: 0 }, { label: 'Halfway', fraction: 0.5 }, { label: 'Target fold', fraction: 1 }],
  defaults: { phi: CONFORMATIONS.alpha.phi, psi: CONFORMATIONS.alpha.psi, tau: BACKBONE.nCaC },
  controls: [
    { key: 'phi', label: 'Target φ, torsion about N–Cα', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'psi', label: 'Target ψ, torsion about Cα–C', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'tau', label: 'Backbone angle τ at Cα (N–Cα–C)', min: 105, max: 117, step: 0.1, unit: '°' },
  ],
  presets: [
    { label: '3₁₀ helix', params: { phi: CONFORMATIONS.three10.phi, psi: CONFORMATIONS.three10.psi } },
    { label: 'π-helix, τ opened to 114.9°', params: { phi: CONFORMATIONS.pi.phi, psi: CONFORMATIONS.pi.psi, tau: 114.9 } },
    { label: 'β-strand', params: { phi: CONFORMATIONS.beta.phi, psi: CONFORMATIONS.beta.psi } },
    { label: 'Polyproline II', params: { phi: CONFORMATIONS.ppII.phi, psi: CONFORMATIONS.ppII.psi } },
  ],
  legend: [
    { label: 'Cα atoms, the staircase to each from the axis, and the floor wheel of their directions', color: LIME },
    { label: 'Amide nitrogen and its N–H bond', color: SKY },
    { label: 'Carbonyl carbon and the backbone bonds', color: GREY },
    { label: 'Carbonyl oxygen and its C=O bond', color: ROSE },
    { label: 'Hydrogen bond N–H···O', color: CYAN },
    { label: 'One full turn and its pitch', color: AMBER },
    { label: 'Helix axis and a 10 Å scale bar', color: WHITE },
  ],
  explanation: 'Fourteen residues share one (φ, ψ) pair, so each is a copy of the last, turned about the white axis and lifted along it. The lime staircase joins the axis to every Cα: count the treads inside the amber turn for residues per turn, and read the amber bracket as the pitch. Cyan lines appear wherever an amide N–H meets a carbonyl oxygen at bonding distance and angle. The wheel on the floor is the view down the axis, one spoke per residue with dots growing along the chain: a whole number of residues per turn closes it into a polygon. Play winds the chain from the fully extended strand to the target.',
  limitation: 'Backbone only, with Engh and Huber bond lengths and angles held rigid, a planar trans peptide and the same torsions at every residue. There are no side chains, no steric exclusion and no energies, so the Lab will happily draw conformations in which atoms overlap. The view rescales to keep the chain in frame, so the white bar is 10 Å at every frame, and the floor wheel shows directions only, at a fixed radius. Hydrogen bonds are a geometric test (N···O from 2.6 to 3.5 Å, N–H···O at least 120°) with the hydrogen placed 1.0 Å from N.',
  readouts(p, fraction = 1) {
    const h = frameHelix(p, fraction)
    return [
      { label: 'Residues per turn at this frame', value: handWords(h) },
      { label: 'Rise per residue · pitch', value: `${fixed(h.rise, 2)} Å · ${fixed(h.pitch, 2)} Å` },
      { label: 'Cα radius · turn per residue', value: `${fixed(h.radius, 2)} Å · ${fixed(h.rotation, 1)}°` },
      { label: 'Closest backbone N···O', value: bondWords(h) },
    ]
  },
  build(p, phase) {
    const h = frameHelix(p, phase / TAU)
    const { scale, place, atom, reach, bottom, top } = stageLayout(h)
    const lines: SpatialLine[] = []
    const points: NonNullable<SpatialFrame['points']> = []
    const size = (ångström: number) => Math.max(0.034, ångström * scale)

    // The staircase: a helicoid from the axis out to the continuous helix through the Cα atoms.
    const ca = h.atoms.ca
    const onAxis = (index: number): Vec3 => place([0, 0, ca.height + (index - MID) * h.rise])
    const ribbon: SpatialSurface = { vertices: [], indices: [], color: LIME, opacity: 0.13 }
    const edge: Vec3[] = []
    const steps = (RESIDUES - 1) * RIBBON_STEPS
    for (let k = 0; k <= steps; k++) {
      const index = k / RIBBON_STEPS
      const outer = atom('ca', index)
      ribbon.vertices.push(onAxis(index), outer)
      edge.push(outer)
      if (k < steps) ribbon.indices.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2)
    }
    lines.push({ points: edge, color: LIME, opacity: 0.45 })
    lines.push({ points: [[0, bottom - 0.12, 0], [0, top + 0.12, 0]], color: WHITE, opacity: 0.6 })

    const backbone: Vec3[] = []
    for (let i = 0; i < RESIDUES; i++) {
      const n = atom('n', i), alpha = atom('ca', i), c = atom('c', i), o = atom('o', i)
      backbone.push(n, alpha, c)
      lines.push({ points: [onAxis(i), alpha], color: LIME, opacity: 0.55 })
      lines.push({ points: [c, o], color: ROSE })
      lines.push({ points: [n, atom('h', i)], color: SKY })
      points.push({ position: n, color: SKY, size: size(0.3) }, { position: alpha, color: LIME, size: size(0.36) },
        { position: c, color: GREY, size: size(0.3) }, { position: o, color: ROSE, size: size(0.3) })
    }
    lines.push({ points: backbone, color: GREY })

    for (const bond of hydrogenBonds(h).bonded) {
      for (let i = Math.max(0, -bond.offset); i < RESIDUES - Math.max(0, bond.offset); i++) {
        lines.push({ points: [atom('o', i), atom('h', i + bond.offset)], color: CYAN })
      }
    }

    // One full turn, starting on a Cα near the middle of the chain, and its height beside the helix.
    const turns = Math.abs(h.residuesPerTurn)
    const first = Math.round(MID - turns / 2)
    const samples = 28
    const oneTurn = Array.from({ length: samples + 1 }, (_, k) => atom('ca', first + turns * k / samples))
    lines.push({ points: oneTurn, color: AMBER })
    const side = -(reach + 0.3)
    const low = oneTurn[0][1], high = oneTurn[samples][1]
    lines.push({ points: [[side + 0.12, low, 0], [side, low, 0], [side, high, 0], [side + 0.12, high, 0]], color: AMBER })

    // The wheel on the floor: one spoke per residue, joined in chain order, dots growing from first to last.
    const turn = signedTurn(h)
    const rim = (index: number): Vec3 => [WHEEL_RADIUS * Math.sin((index - MID) * turn), WHEEL_Y, WHEEL_RADIUS * Math.cos((index - MID) * turn)]
    lines.push({ points: Array.from({ length: 73 }, (_, k): Vec3 => [WHEEL_RADIUS * Math.sin(k * TAU / 72), WHEEL_Y, WHEEL_RADIUS * Math.cos(k * TAU / 72)]), color: WHITE, opacity: 0.3 })
    lines.push({ points: Array.from({ length: RESIDUES }, (_, i) => rim(i)), color: LIME, opacity: 0.4 })
    for (let i = 0; i < RESIDUES; i++) {
      lines.push({ points: [[0, WHEEL_Y, 0], rim(i)], color: LIME, opacity: 0.25 + 0.6 * i / (RESIDUES - 1) })
      points.push({ position: rim(i), color: LIME, size: 0.04 + 0.04 * i / (RESIDUES - 1) })
    }

    const bar = reach + 0.3
    lines.push({ points: [[bar - 0.12, bottom, 0], [bar, bottom, 0], [bar, bottom + SCALE_BAR * scale, 0], [bar - 0.12, bottom + SCALE_BAR * scale, 0]], color: WHITE })

    return { lines, surfaces: [ribbon], points }
  },
}

/** Signed turn per residue on stage, in degrees: positive is anticlockwise seen from above, a right-handed climb. */
export const stageTurn = (p: SpatialParams, fraction: number) => signedTurn(frameHelix(p, fraction)) * 360 / TAU

export const stills: SpatialStill[] = [
  { name: 'alpha-helix', kind: 'scene', fraction: 1, view: 'perspective' },
  { name: 'torsion-map', kind: 'plate', fraction: 1 },
  { name: 'alpha-wheel', kind: 'scene', fraction: 1, view: 'top' },
]
