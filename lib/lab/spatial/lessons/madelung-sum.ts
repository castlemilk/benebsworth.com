import { MadelungSumDiagram } from '../../../../components/lab/spatial/diagrams/madelung-sum'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  MAX_SIZE,
  MIN_SIZE,
  STRUCTURES,
  cubeIons,
  madelungState,
  sphereIons,
  type MadelungState,
  type RegionIon,
  type StructureKey,
} from '../models/madelung-sum'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SILVER = '#dce6f5'
const AMBER = '#ffc46b'
const TEAL = '#4ce0c6'
const SKY = '#7dd3fc'

/** The entry frame is the end of the timeline: the region at its chosen size. */
const START = 1
/**
 * Half-extent of the largest region in world units. The whole-ion cube's outline sits at ±FIT, so
 * its corners are FIT·√3 from the origin; 2.2 with the camera at 11 keeps every corner inside the
 * 42° WebGL frustum and inside the 640 × 460 projected fallback.
 */
export const FIT = 2.2

/**
 * World units per ion-plane spacing d. One scale per structure and size, so that switching
 * between the sphere and the cube leaves every ion where it was.
 */
export function sceneScale(structure: StructureKey, size: number): number {
  return FIT / Math.max(size + 0.5, size * STRUCTURES[structure].r0OverD)
}

/**
 * Lattice to world: the cubic axes a, b, c map to world +X, +Y (up) and +Z (towards the default
 * camera). The map is a positive scaling of the identity, so the scene stays right-handed.
 */
export function toWorld(structure: StructureKey, size: number, [i, j, k]: Vec3): Vec3 {
  const s = sceneScale(structure, size)
  return [s * i, s * j, s * k]
}

/** Painter's order for the projected renderer: far ions first along the perspective view axis. */
const depth = (ion: RegionIon) => 0.504 * ion.i + 0.447 * ion.j + 0.747 * ion.k

const minus = (text: string) => text.replace('-', '−')
const plain = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return minus(clean.toFixed(digits))
}
const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}
const chargeText = (charge: number) => {
  const rounded = Math.round(charge)
  return rounded === 0 ? 'Q = 0' : `Q = ${rounded < 0 ? '−' : '+'}${Math.abs(rounded)} e`
}

/** A globe of meridians every 30° and parallels every 30°, with the three principal circles drawn stronger. */
function sphereOutline(radius: number, opacity: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  for (let m = 0; m < 6; m++) {
    const turn = (Math.PI * m) / 6
    const points: Vec3[] = []
    for (let n = 0; n <= 64; n++) {
      const a = (TAU * n) / 64
      points.push([radius * Math.sin(a) * Math.cos(turn), radius * Math.cos(a), radius * Math.sin(a) * Math.sin(turn)])
    }
    lines.push({ points, color: SKY, opacity: m % 3 === 0 ? opacity : opacity * 0.38 })
  }
  for (const latitude of [-60, -30, 0, 30, 60]) {
    const polar = (latitude * Math.PI) / 180
    const points: Vec3[] = []
    for (let n = 0; n <= 64; n++) {
      const a = (TAU * n) / 64
      points.push([radius * Math.cos(polar) * Math.cos(a), radius * Math.sin(polar), radius * Math.cos(polar) * Math.sin(a)])
    }
    lines.push({ points, color: SKY, opacity: latitude === 0 ? opacity : opacity * 0.38 })
  }
  return lines
}

function sphereSurface(radius: number, opacity: number): SpatialSurface {
  const rings = 10
  const sectors = 20
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let r = 0; r <= rings; r++) {
    const polar = (Math.PI * r) / rings
    for (let s = 0; s < sectors; s++) {
      const a = (TAU * s) / sectors
      vertices.push([radius * Math.sin(polar) * Math.cos(a), radius * Math.cos(polar), radius * Math.sin(polar) * Math.sin(a)])
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sectors; s++) {
      const a = r * sectors + s
      const b = r * sectors + ((s + 1) % sectors)
      const c = a + sectors
      const d = b + sectors
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color: SKY, opacity }
}

const cubeCorners = (h: number): Vec3[] => [
  [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
  [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h],
]

function cubeOutline(h: number, opacity: number): SpatialLine[] {
  const c = cubeCorners(h)
  return [
    { points: [c[0], c[1], c[2], c[3], c[0]], color: SKY, opacity },
    { points: [c[4], c[5], c[6], c[7], c[4]], color: SKY, opacity },
    ...[0, 1, 2, 3].map(n => ({ points: [c[n], c[n + 4]], color: SKY, opacity })),
  ]
}

function cubeSurface(h: number, opacity: number): SpatialSurface {
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]
  return { vertices: cubeCorners(h), indices: faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]), color: SKY, opacity }
}

const isSphere = (state: MadelungState) => state.method === 'sphere' || state.method === 'neutral-sphere'

/** Region extent in plane spacings d: the sphere radius, or the half-width of the cube that is drawn. */
function regionExtent(state: MadelungState, size: number): number {
  if (isSphere(state)) return size * state.structure.r0OverD
  // Whole ions own their full cells, so the whole-ion cube is drawn half a plane outside its last layer.
  return state.method === 'evjen' ? size : size + 0.5
}

function regionText(state: MadelungState): string {
  const { step, steps, stepIndex, structure } = state
  const position = `${stepIndex + 1} of ${steps.length}`
  if (isSphere(state)) return `shell ${position} at ${step.size.toFixed(3)} r₀`
  const half = structure.key === 'nacl' ? `${step.size} r₀` : `${step.size} planes = ${(step.size / structure.r0OverD).toFixed(3)} r₀`
  return `${state.method === 'evjen' ? 'Evjen cube' : 'whole-ion cube'} ${position}, half-width ${half}`
}

export const lesson: SpatialLesson = {
  slug: 'madelung-sum',
  blogSlug: 'the-sum-that-holds-salt-together-depends-on-how-you-add-it',
  title: 'Madelung sums and Evjen cubes',
  category: 'chemistry',
  description:
    'Add up the Coulomb energy of one ion in rock salt shell by shell and watch it swing, then cut the same lattice into neutral cubes and reach 1.7518 in two steps.',
  accent: '#f472b6',
  diagram: MadelungSumDiagram,
  cameraDistance: 11,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · the summation region grows from its first shell or cube to the chosen size',
  defaults: { method: 3, size: 2, structure: 0 },
  controls: [
    {
      key: 'method',
      label: 'How the ions are added',
      min: 0,
      max: 3,
      step: 1,
      choices: [
        { label: 'Spheres, whole ions', value: 0 },
        { label: 'Spheres, neutralised', value: 1 },
        { label: 'Cubes, whole ions', value: 2 },
        { label: 'Cubes, Evjen fractions', value: 3 },
      ],
    },
    { key: 'size', label: 'Region size n (sphere radius n r₀, or cube half-width of n ion planes)', min: MIN_SIZE, max: MAX_SIZE, step: 1 },
    {
      key: 'structure',
      label: 'Crystal structure',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Rock salt (NaCl)', value: 0 },
        { label: 'Caesium chloride (CsCl)', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Evjen cube 2 in rock salt', params: { method: 3, size: 2, structure: 0 } },
    { label: 'Whole-ion spheres to 3 r₀', params: { method: 0, size: 3, structure: 0 } },
    { label: 'Whole-ion cube 3 (charge −e)', params: { method: 2, size: 3, structure: 0 } },
    { label: 'Evjen cube 3 in CsCl (Cl⁻ faces)', params: { method: 3, size: 3, structure: 1 } },
  ],
  stops: [
    { label: 'First shell or cube', fraction: 0 },
    { label: 'Halfway', fraction: 0.5 },
    { label: 'Chosen size', fraction: START },
  ],
  legend: [
    { color: SILVER, label: 'Reference cation at the origin and its nearest-neighbour distance r₀' },
    { color: AMBER, label: 'Cations (same sign as the reference: they raise its energy)' },
    { color: TEAL, label: 'Anions (opposite sign: they lower its energy)' },
    { color: SKY, label: 'Summation region, the newest shell, and the neutralising surface' },
  ],
  explanation:
    'The silver ion at the centre is the cation whose electrostatic energy is being added up, and silver spokes mark its nearest neighbours at r₀. Amber ions share its sign and teal ions oppose it. The area of each ion scales with the fraction of its charge that is counted, so the halves, quarters and eighths of an Evjen cube sit visibly on its faces, edges and corners. The sky outline is the summation region. A whole-ion cube is drawn half a plane outside its last layer because every ion inside it owns its full cell. A filled sky sphere carries the neutralising surface charge. Scrubbing the timeline grows the region step by step and the readout follows the partial sum.',
  limitation:
    'Ions are fixed point charges ±e on an ideal lattice at zero temperature, and only Coulomb terms are added: no short-range repulsion, polarisation, covalency or zero-point motion. The energies are therefore the Madelung part of a lattice energy, converted with r₀ taken from experiment. The scene stops at n = 4 and the plate at n = 8. For rock salt the whole-ion sphere is proven to diverge and the whole-ion cube to converge (Borwein, Borwein and Taylor 1985). For the neutralised sphere the model shows only that the sums stay near the limit out to 8 r₀.',
  readouts(params, fraction = START) {
    const state = madelungState({ structure: params.structure, method: params.method, size: params.size }, fraction)
    const { step, structure } = state
    let region: string
    if (state.method === 'evjen' && state.cube) {
      const w = state.cube.weights
      region = `${chargeText(step.netCharge)} · ${step.ions} neighbours: ${w.full} whole, ${w.half} half, ${w.quarter} quarter, ${w.eighth} eighth`
    } else if (state.method === 'cube') {
      region = `${chargeText(step.netCharge)} · ${step.ions} whole neighbours`
    } else {
      const shell = state.shell!
      const ratio = `Q/R = ${signed(shell.netCharge / shell.distance, 4)}`
      region = state.method === 'sphere'
        ? `${chargeText(shell.netCharge)} · ${shell.ions} whole neighbours · ${ratio}`
        : `${chargeText(shell.netCharge)} cancelled on the sphere · ${shell.ions} neighbours · adds ${ratio}`
    }
    if (structure.key === 'cscl' && state.method === 'evjen') {
      const faces = state.faces === 'cation' ? structure.cation : structure.anion
      region += ` · ${faces} faces tend to ${plain(state.blockLimit!, 4)}`
      if (state.pairMean !== undefined) region += ` · mean with the previous cube ${plain(state.pairMean, 4)}`
    }
    return [
      { label: 'Partial sum for the reference cation', value: `${plain(step.value, 4)} · ${regionText(state)}` },
      {
        label: 'Madelung constant by Ewald sum, and the error',
        value: `M = ${state.limit.toFixed(6)} · error ${signed(state.error, 4)} (${signed(state.errorPercent, 2)}%)`,
      },
      { label: 'Net charge and neighbours in the region', value: region },
      {
        label: `Coulomb energy per mole at r₀ = ${structure.r0Angstrom.toFixed(2)} Å`,
        value: `${plain(state.energy, 1)} kJ/mol from this sum · ${plain(state.limitEnergy, 1)} kJ/mol at the limit`,
      },
    ]
  },
  build(params, phase) {
    // Keep fraction exactly 1 at the end of the timeline so the entry frame is the chosen size.
    const fraction = Math.abs(phase - TAU) < 1e-12 ? 1 : Math.min(1, Math.max(0, phase / TAU))
    const state = madelungState({ structure: params.structure, method: params.method, size: params.size }, fraction)
    const key = state.structure.key
    const s = sceneScale(key, state.size)
    const world = (p: Vec3) => toWorld(key, state.size, p)
    const sphere = isSphere(state)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. The ions counted so far, far ones first so the projected renderer overlaps them correctly.
    const ions = sphere
      ? sphereIons(key, state.step.size)
      : cubeIons(key, state.step.size, state.method === 'evjen' ? 'evjen' : 'whole')
    const ionRadius = Math.min(0.17, 0.17 * s)
    const drawn: (RegionIon & { reference?: boolean })[] = [...ions, { i: 0, j: 0, k: 0, q: 1, weight: 1, reference: true }]
    drawn.sort((a, b) => depth(a) - depth(b))
    for (const ion of drawn) {
      points.push({
        position: world([ion.i, ion.j, ion.k]),
        color: ion.reference ? SILVER : ion.q > 0 ? AMBER : TEAL,
        // Area in projection proportional to the counted charge: 1, ½, ¼ or ⅛.
        size: ion.reference ? 1.45 * ionRadius : ionRadius * Math.sqrt(ion.weight),
      })
    }

    // 2. Silver spokes to the nearest neighbours mark the unit of distance r₀.
    const nearest = key === 'nacl'
      ? [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
      : [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]]
    for (const [i, j, k] of nearest) lines.push({ points: [[0, 0, 0], world([i, j, k])], color: SILVER, opacity: 0.55 })

    // 3. The summation region at the current step, and a ghost of the chosen size while it grows.
    const extent = regionExtent(state, state.step.size) * s
    const finalExtent = regionExtent(state, state.size) * s
    if (sphere) {
      lines.push(...sphereOutline(extent, 0.8))
      // A faint ball marks the whole-ion sphere; the neutralised sphere carries a visibly charged skin.
      surfaces.push(sphereSurface(extent, state.method === 'neutral-sphere' ? 0.16 : 0.05))
      // Sky spokes pick out the shell that was added last.
      const n2 = state.shell!.n2
      for (const ion of ions) {
        if (ion.i * ion.i + ion.j * ion.j + ion.k * ion.k === n2) lines.push({ points: [[0, 0, 0], world([ion.i, ion.j, ion.k])], color: SKY, opacity: 0.42 })
      }
      if (finalExtent - extent > 1e-6) lines.push(...sphereOutline(finalExtent, 0.2))
    } else {
      lines.push(...cubeOutline(extent, 0.9))
      surfaces.push(cubeSurface(extent, state.method === 'evjen' ? 0.09 : 0.04))
      if (finalExtent - extent > 1e-6) lines.push(...cubeOutline(finalExtent, 0.22))
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'sphere-shells-swing', kind: 'scene', params: { method: 0, size: 3, structure: 0 }, fraction: START, view: 'perspective' },
  { name: 'evjen-cube-fractions', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'partial-sums-by-method', kind: 'plate', fraction: START },
]
