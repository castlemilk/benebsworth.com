import { MorseTorusDiagram } from '../../../../components/lab/spatial/diagrams/morse-torus'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  clipPath, criticalCircles, criticalPoints, criticalValues, isFlat, radians, ringPath, shoreline, splitMesh, torusMesh, torusPoint, tubePath,
  waterLevel, wetComplex, type ShoreLoop, type TorusMesh,
} from '../models/morse-torus'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const GREY = '#9199ae'
const WHITE = '#eff8ff'
const LIME = '#bef264'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'

/** World units per centre-circle radius R. */
export const WORLD_SCALE = 1.4
/** Half-width of the drawn water plane, in world units. */
const PLANE = 2.5
/** The triangulation that is both drawn and counted. */
export const MESH = { nTheta: 48, nPhi: 24 }
/** Within this distance of a critical height (units of R) the triangulated count is not to be trusted. */
export const CRITICAL_BAND = 0.006
const KIND_COLOUR = { minimum: LIME, saddle: AMBER, maximum: ROSE } as const

const world = ([x, y, z]: Vec3): Vec3 => [WORLD_SCALE * x, WORLD_SCALE * y, WORLD_SCALE * z]

/** The mesh depends only on the two controls, so keep the last one: the timeline replays it every tick. */
let cached: { key: string; mesh: TorusMesh; points: Vec3[] } | undefined
function meshFor(tilt: number, ratio: number) {
  const key = `${tilt}:${ratio}`
  if (cached?.key !== key) {
    const mesh = torusMesh(radians(tilt), ratio, MESH.nTheta, MESH.nPhi)
    cached = { key, mesh, points: mesh.points.map(world) }
  }
  return cached
}

const signed = (value: number, digits = 3) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

const SHAPE: Record<string, string> = { '0,0,0': 'nothing yet', '1,0,0': 'disc', '1,1,0': 'cylinder', '1,2,0': 'torus minus a disc', '1,2,1': 'whole torus' }

function describeShore(loops: ShoreLoop[]) {
  if (!loops.length) return 'no shoreline'
  if (loops.length === 1) return loops[0].winding.every(turns => turns === 0) ? '1 loop bounding a disc' : '1 loop'
  if (loops.every(loop => loop.winding[0] === 0 && Math.abs(loop.winding[1]) === 1)) return `${loops.length} loops round the tube`
  if (loops.every(loop => Math.abs(loop.winding[0]) === 1 && loop.winding[1] === 0)) return `${loops.length} loops round the axis`
  return `${loops.length} loops`
}

export const lesson: SpatialLesson = {
  slug: 'morse-torus', title: 'Morse theory on a torus', category: 'maths',
  blogSlug: 'flooding-a-doughnut-counts-its-holes', accent: SKY,
  description: 'Raise a water level through a tilted torus and watch the flooded part change topology only at four critical heights.',
  diagram: MorseTorusDiagram, cameraDistance: 9, inspectionStart: 0.5,
  timelineLabel: 'Animation timeline · water level, critical heights at 10, 35, 65 and 90%',
  defaults: { tilt: 60, ratio: 0.4 },
  controls: [
    { key: 'tilt', label: 'Tilt of the axis from vertical', min: 0, max: 90, step: 1, unit: '°' },
    { key: 'ratio', label: 'Tube radius / ring radius, r/R', min: 0.2, max: 0.6, step: 0.05 },
  ],
  presets: [
    { label: 'Upright', params: { tilt: 90 } },
    { label: 'Tilted 30°', params: { tilt: 30 } },
    { label: 'Almost flat (2°)', params: { tilt: 2 } },
    { label: 'Flat: degenerate', params: { tilt: 0 } },
  ],
  stops: [
    { label: 'Bowl', fraction: 0.225 },
    { label: 'Between the saddles', fraction: 0.5 },
    { label: 'One hole left to close', fraction: 0.775 },
    { label: 'Full', fraction: 1 },
  ],
  legend: [
    { label: 'Water plane and the flooded part, h ≤ c', color: SKY },
    { label: 'Dry part of the torus', color: GREY },
    { label: 'Shoreline, the level set h = c', color: WHITE },
    { label: 'Minimum, index 0', color: LIME },
    { label: 'Saddles, index 1', color: AMBER },
    { label: 'Maximum, index 2', color: ROSE },
  ],
  explanation: 'A horizontal water plane rises through a torus whose axis is tilted from the vertical. Blue is the flooded part, which is the sublevel set of the height function, and the white curve is its shoreline. The dots mark the four points where the tangent plane is horizontal, and the shape of the blue part changes only when the water passes one of them. Orbit to find the two saddles on the inner wall, which the front view flattens onto the outline of the hole, or switch to the top view to see the shoreline in true shape.',
  limitation: 'One round torus of revolution and one height function, with lengths in units of the ring radius R. Betti numbers and χ are counted on the drawn 48 × 24 triangulation, so they can run up to 0.005 R ahead of or behind a critical height, and exactly at a critical height they describe a singular set. The timeline is not uniform in height: the minimum, the saddles and the maximum are pinned to fixed positions so each named frame stays in its stage at every tilt. No gradient flow is simulated, so this is the handle-by-handle picture and not Morse homology.',
  readouts({ tilt, ratio }, fraction = 0.5) {
    const alpha = radians(tilt), level = waterLevel(fraction, alpha, ratio)
    const { mesh } = meshFor(tilt, ratio)
    const wet = wetComplex(mesh, level)
    const critical = criticalValues(alpha, ratio), heights = critical.map(value => signed(value))
    const atCritical = critical.some(value => Math.abs(value - level) < CRITICAL_BAND)
    return [
      { label: 'Water level c above the torus centre', value: `${signed(level)} R${atCritical ? ', at a critical height' : ''}` },
      { label: 'Wet mesh count V − E + F = χ', value: `${wet.vertices} − ${wet.edges} + ${wet.faces} = ${signed(wet.euler, 0)}` },
      { label: 'Wet mesh Betti numbers (b₀, b₁, b₂) and shoreline', value: `(${wet.betti.join(', ')}) ${SHAPE[wet.betti.join(',')] ?? 'unresolved'} · ${describeShore(shoreline(mesh, level))}` },
      {
        label: 'Critical heights for this tilt, whole run',
        value: isFlat(alpha) ? `two circles at ${heights[0]} and ${heights[3]} R, degenerate` : `${heights.join(', ')} R`,
      },
    ]
  },
  build({ tilt, ratio }, phase) {
    const alpha = radians(tilt), level = waterLevel(phase / TAU, alpha, ratio)
    const { mesh, points } = meshFor(tilt, ratio)
    const lines: SpatialLine[] = []
    const wire = (ids: number[]) => {
      const runs = clipPath(mesh, ids, level)
      for (const run of runs.dry) lines.push({ points: run.map(world), color: GREY, opacity: 0.34 })
      for (const run of runs.wet) lines.push({ points: run.map(world), color: SKY, opacity: 0.9 })
    }
    for (let j = 0; j < MESH.nPhi; j += 3) wire(ringPath(mesh, j))
    for (let i = 0; i < MESH.nTheta; i += 2) wire(tubePath(mesh, i))

    const y = WORLD_SCALE * level
    const corners: Vec3[] = [[-PLANE, y, -PLANE], [PLANE, y, -PLANE], [PLANE, y, PLANE], [-PLANE, y, PLANE]]
    lines.push({ points: [...corners, corners[0]], color: SKY, opacity: 0.5 })
    for (const loop of shoreline(mesh, level)) lines.push({ points: loop.points.map(world), color: WHITE, opacity: 1 })

    const split = splitMesh(mesh, level)
    const vertices = split.cuts.length ? points.concat(split.cuts.map(world)) : points
    const surfaces: SpatialSurface[] = []
    if (split.dry.length) surfaces.push({ vertices, indices: split.dry, color: GREY, opacity: 0.07 })
    if (split.wet.length) surfaces.push({ vertices, indices: split.wet, color: SKY, opacity: 0.42 })
    surfaces.push({ vertices: corners, indices: [0, 1, 2, 0, 2, 3], color: SKY, opacity: 0.08 })

    const dots: SpatialPoint[] = criticalPoints(alpha, ratio).map(point => ({
      position: world(torusPoint(point.theta, point.phi, alpha, ratio)), color: KIND_COLOUR[point.kind], size: 0.085,
    }))
    // Lying flat, the critical set is two whole circles: draw them in the colours of the extrema.
    for (const circle of criticalCircles(alpha, ratio)) {
      lines.push({
        points: Array.from({ length: 97 }, (_, n) => world(torusPoint(TAU * n / 96, circle.phi, alpha, ratio))),
        color: KIND_COLOUR[circle.kind], opacity: 1,
      })
    }
    return { lines, surfaces, points: dots }
  },
}

export const stills: SpatialStill[] = [
  { name: 'flooded-torus', kind: 'scene', fraction: 0.5 },
  { name: 'reeb-tilted', kind: 'plate', fraction: 0.5 },
  { name: 'reeb-flat', kind: 'plate', params: { tilt: 0 }, fraction: 0.5 },
]
