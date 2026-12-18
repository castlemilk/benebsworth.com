import { ReluFoldingRegionsDiagram } from '../../../../components/lab/spatial/diagrams/relu-folding-regions'
import type { SpatialStill } from '../graduate-studies'
import {
  ENTRY_FRACTION,
  FOLDED,
  MAX_DEPTH,
  MAX_WIDTH,
  MIN_DEPTH,
  MIN_WIDTH,
  SEEDED,
  TAU,
  buildNetwork,
  chainCreases,
  cutHeight,
  foldSplit,
  labPartition,
  normaliseControls,
  piecesAlong,
  reluState,
  type Network,
  type Partition,
  type Pt,
} from '../models/relu-folding-regions'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#4ee2d4'
const ROSE = '#ff6e96'
const VIOLET = '#9b84ff'
const WHITE = '#eef6ff'
const GREY = '#8a95ad'

const LAYER_COLOURS = [AMBER, CYAN, ROSE] as const

/**
 * World frame (right-handed, y up): the input window Ω = [−1, 1]² lies flat with x₁ along +x and
 * x₂ along −z, so x₂ grows away from the default camera. The floor copy of Ω sits at y = FLOOR_Y
 * and the output f is drawn above it, rescaled linearly so its range over Ω fills
 * [SURFACE_BASE, SURFACE_BASE + SURFACE_HEIGHT]. Heights are therefore relative, not to scale.
 */
export const INPUT_SCALE = 2
export const FLOOR_Y = -2.2
export const SURFACE_BASE = 0.4
export const SURFACE_HEIGHT = 1.8

/** Unit vector towards the light used only to tint facets by their tilt. */
const LIGHT: Vec3 = [-0.42, 0.78, 0.46]
const SHADES = 4
/**
 * The projected renderer caps a surface at 18% opacity, so brighter facets are drawn as stacked
 * copies of one mesh: shade s uses s + 1 layers at 17%, about 17, 31, 43 and 53% in total.
 */
const SURFACE_LAYER_OPACITY = 0.17
const FLOOR_OPACITY = [0.05, 0.09, 0.13, 0.18] as const

type StaticScene = {
  lines: SpatialLine[]
  surfaces: SpatialSurface[]
  height: (value: number) => number
}

const floorPoint = (point: Pt): Vec3 => [INPUT_SCALE * point[0], FLOOR_Y, -INPUT_SCALE * point[1]]

function heightScale(part: Partition): (value: number) => number {
  const range = part.max - part.min
  if (range < 1e-9) return () => SURFACE_BASE + SURFACE_HEIGHT / 2
  return value => SURFACE_BASE + (SURFACE_HEIGHT * (value - part.min)) / range
}

/** Tilt tint in [0, 1] for a facet with input-space gradient (gx, gy), in the displayed frame. */
function facetLight(gx: number, gy: number, range: number): number {
  const k = range < 1e-9 ? 0 : SURFACE_HEIGHT / range
  // y = k f, X = S x₁, Z = −S x₂, so the upward normal is (−k gx / S, 1, k gy / S).
  const normal: Vec3 = [(-k * gx) / INPUT_SCALE, 1, (k * gy) / INPUT_SCALE]
  const length = Math.hypot(...normal) * Math.hypot(...LIGHT)
  return Math.max(0, (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]) / length)
}

const staticCache = new Map<string, StaticScene>()

function staticScene(weights: number, width: number, depth: number, network: Network): StaticScene {
  const key = `${depth === 1 ? FOLDED : weights}:${width}:${depth}`
  const cached = staticCache.get(key)
  if (cached) return cached
  const part = labPartition(weights, width, depth)
  const height = heightScale(part)
  const range = part.max - part.min
  const surfacePoint = (point: Pt, value: number): Vec3 => [INPUT_SCALE * point[0], height(value), -INPUT_SCALE * point[1]]
  const lines: SpatialLine[] = []

  // 1. Facets: every activation cell is a convex polygon carrying one affine function.
  const lights = part.cells.map(cell => facetLight(cell.affine[0], cell.affine[1], range))
  const low = Math.min(...lights)
  const high = Math.max(...lights)
  const top = Array.from({ length: SHADES }, () => ({ vertices: [] as Vec3[], indices: [] as number[] }))
  const floor = Array.from({ length: SHADES }, () => ({ vertices: [] as Vec3[], indices: [] as number[] }))
  part.cells.forEach((cell, index) => {
    const shade = high - low < 1e-9 ? 1 : Math.min(SHADES - 1, Math.floor((SHADES * (lights[index] - low)) / (high - low)))
    for (const [mesh, lift] of [[top[shade], true], [floor[shade], false]] as const) {
      const start = mesh.vertices.length
      for (const point of cell.polygon) {
        mesh.vertices.push(lift ? surfacePoint(point, cell.affine[0] * point[0] + cell.affine[1] * point[1] + cell.affine[2]) : floorPoint(point))
      }
      for (let i = 1; i + 1 < cell.polygon.length; i++) mesh.indices.push(start, start + i, start + i + 1)
    }
  })
  const surfaces: SpatialSurface[] = []
  for (let shade = 0; shade < SHADES; shade++) {
    if (floor[shade].indices.length) surfaces.push({ ...floor[shade], color: VIOLET, opacity: FLOOR_OPACITY[shade] })
  }
  for (let shade = 0; shade < SHADES; shade++) {
    if (!top[shade].indices.length) continue
    for (let copy = 0; copy <= shade; copy++) surfaces.push({ ...top[shade], color: VIOLET, opacity: SURFACE_LAYER_OPACITY })
  }

  // 2. Window frame on the floor, the lifted rim of the surface and four corner posts.
  const corners: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  lines.push({ points: [...corners, corners[0]].map(floorPoint), color: GREY, opacity: 0.7 })
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % corners.length]
    const rim = piecesAlong(network, corner, next).curve.map(([t, value]) =>
      surfacePoint([corner[0] + t * (next[0] - corner[0]), corner[1] + t * (next[1] - corner[1])], value))
    lines.push({ points: rim, color: GREY, opacity: 0.75 })
    lines.push({ points: [floorPoint(corner), rim[0]], color: GREY, opacity: 0.28 })
  })

  // 3. Creases, coloured by the layer of the unit that switches, on the floor and on the surface.
  const evaluateAt = new Map<string, number>()
  for (const cell of part.cells) {
    for (const point of cell.polygon) {
      evaluateAt.set(`${Math.round(point[0] * 1e6)},${Math.round(point[1] * 1e6)}`, cell.affine[0] * point[0] + cell.affine[1] * point[1] + cell.affine[2])
    }
  }
  for (const chain of chainCreases(part.creases)) {
    const color = LAYER_COLOURS[chain.layer - 1]
    lines.push({ points: chain.points.map(floorPoint), color, opacity: 0.8 })
    lines.push({
      points: chain.points.map(point => surfacePoint(point, evaluateAt.get(`${Math.round(point[0] * 1e6)},${Math.round(point[1] * 1e6)}`) ?? part.min)),
      color,
      opacity: 1,
    })
  }

  const scene = { lines, surfaces, height }
  staticCache.set(key, scene)
  return scene
}

const signed = (value: number, digits = 2) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

export const lesson: SpatialLesson = {
  slug: 'relu-folding-regions',
  blogSlug: 'a-relu-network-folds-space-into-flat-facets',
  title: 'ReLU linear regions and folding',
  category: 'ai',
  description:
    'Count the flat facets a small ReLU network cuts from the plane, then stack the same twelve units three deep and watch folding lift 79 to 176.',
  accent: '#7c5cff',
  diagram: ReluFoldingRegionsDiagram,
  cameraDistance: 9.4,
  inspectionStart: ENTRY_FRACTION,
  timelineLabel: 'Animation timeline · the white cut slides across the window from x₂ = −0.96 to +0.96',
  defaults: { weights: FOLDED, width: 4, depth: 3 },
  controls: [
    {
      key: 'weights',
      label: 'Weight set',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Folding construction', value: FOLDED },
        { label: 'Seeded draw', value: SEEDED },
      ],
    },
    { key: 'width', label: 'Width n (units per hidden layer)', min: MIN_WIDTH, max: MAX_WIDTH, step: 1, unit: 'units' },
    { key: 'depth', label: 'Depth L (hidden layers)', min: MIN_DEPTH, max: MAX_DEPTH, step: 1, unit: 'layers' },
  ],
  presets: [
    { label: 'Folded 3 × 4 (176 regions)', params: { weights: FOLDED, width: 4, depth: 3 } },
    { label: 'One layer of 4 (11 regions)', params: { weights: FOLDED, width: 4, depth: 1 } },
    { label: 'Folded 2 × 4 (44 regions)', params: { weights: FOLDED, width: 4, depth: 2 } },
    { label: 'Seeded 3 × 4 (40 regions)', params: { weights: SEEDED, width: 4, depth: 3 } },
  ],
  stops: [
    { label: 'Near edge x₂ = −0.96', fraction: 0 },
    { label: 'Entry cut x₂ = −0.38', fraction: ENTRY_FRACTION },
    { label: 'Mirror cut x₂ = +0.38', fraction: 0.7 },
    { label: 'Far edge x₂ = +0.96', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Layer 1 creases: straight lines where a first-layer unit switches' },
    { color: CYAN, label: 'Layer 2 creases' },
    { color: ROSE, label: 'Layer 3 creases' },
    { color: VIOLET, label: 'Flat facets of f, one per linear region (brighter where a facet tilts towards the light)' },
    { color: WHITE, label: 'Cut x₂ = const, its profile on the surface and its knots' },
    { color: GREY, label: 'Input window Ω = [−1, 1]², rim and corner posts' },
  ],
  explanation:
    'The square on the floor is the input window Ω = [−1, 1]². Above it the network output f(x₁, x₂) is drawn as a surface made of flat facets, and the same facets are shaded on the floor. Every coloured line is a crease where one unit switches on, coloured by that unit’s layer. In the folding construction the early layers fold the square onto itself along straight creases, so the last layer’s pattern of facets reappears mirrored in every fold cell: three layers of four units make 4 × 4 cells of 11 facets, 176 in all, where twelve units in one layer can make at most 79. Press Play to slide the white cut across the window and read its sawtooth profile on the plate.',
  limitation:
    'Every weight is a fixed constant: nothing is trained, and the seeded draw is one sample from a generator, not a typical trained network. Counts are exact but only inside the window Ω, while the one-layer bound holds over the whole plane. The input is two-dimensional and the widest network has 15 units, far from practical sizes. Heights are rescaled to fit the stage, so slopes are not to scale, and facet tint only encodes tilt. A linear region here is a maximal connected set on which f is one affine function, so neighbouring activation cells with the same function are counted once.',
  readouts(params, fraction = ENTRY_FRACTION) {
    const state = reluState({ weights: params.weights, width: params.width, depth: params.depth }, fraction)
    const [px, py] = foldSplit(state.width)
    const copies = (px * py) ** (state.depth - 1)
    let regions: string
    if (state.depth === 1) regions = `${state.regions} = 1 + ${state.width} + ${(state.width * (state.width - 1)) / 2}`
    else if (state.weights === FOLDED) regions = `${state.regions} = ${copies} ${copies === 1 ? 'copy' : 'copies'} × ${state.layerBound}`
    else regions = `${state.regions} from ${state.cells} activation cells`
    return [
      { label: 'Linear regions of f in the window Ω', value: regions },
      { label: 'Most regions for one layer of the same units', value: `${state.shallowBound} (${state.units} units)` },
      {
        label: 'Pieces of f along the cut',
        value: `${state.profile.pieces} at x₂ = ${signed(state.cut)} (one layer ≤ ${state.shallowPieces})`,
      },
      {
        label: 'Network',
        value: `${state.depth} ${state.depth === 1 ? 'layer' : 'layers'} × ${state.width} units · ${state.parameters} parameters`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const { weights, width, depth } = normaliseControls({ weights: params.weights, width: params.width, depth: params.depth })
    const network = buildNetwork(weights, width, depth)
    const scene = staticScene(weights, width, depth, network)
    const cut = cutHeight(fraction)
    const profile = piecesAlong(network, [-1, cut], [1, cut])

    const lines: SpatialLine[] = [...scene.lines]
    const points: SpatialPoint[] = []
    const z = -INPUT_SCALE * cut
    const lifted: Vec3[] = profile.curve.map(([t, value]) => [INPUT_SCALE * (2 * t - 1), scene.height(value), z])
    lines.push({ points: [[-INPUT_SCALE, FLOOR_Y, z], [INPUT_SCALE, FLOOR_Y, z]], color: WHITE, opacity: 0.9 })
    lines.push({ points: lifted, color: WHITE, opacity: 1 })
    lines.push({ points: [[-INPUT_SCALE, FLOOR_Y, z], lifted[0]], color: WHITE, opacity: 0.3 })
    lines.push({ points: [[INPUT_SCALE, FLOOR_Y, z], lifted[lifted.length - 1]], color: WHITE, opacity: 0.3 })
    const dotSize = profile.knots.length > 24 ? 0.03 : 0.045
    for (const knot of profile.knots) {
      points.push({ position: [INPUT_SCALE * knot.point[0], scene.height(knot.value), z], color: WHITE, size: dotSize })
    }
    return { lines, surfaces: scene.surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'one-layer-eleven-facets', kind: 'scene', params: { weights: FOLDED, width: 4, depth: 1 }, fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'four-mirrored-copies', kind: 'scene', params: { weights: FOLDED, width: 4, depth: 2 }, fraction: ENTRY_FRACTION, view: 'top' },
  { name: 'cut-profile-and-region-counts', kind: 'plate', fraction: ENTRY_FRACTION },
]
