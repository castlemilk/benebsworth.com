import { MurrayBranchingDiagram } from '../../../../components/lab/spatial/diagrams/murray-branching'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DYE_TIME_MAX, INLET, OUTLETS, dyeTime, dyeTipAdvance, forkState,
  type ForkState, type Point,
} from '../models/murray-branching'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const LIME = '#a3e635'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

const START = 0.75 // t = 0.75 r₀/U₀: every Murray dye tip is 1.50 of its own radii ahead of the wall
/** Parent radius in model units; every other radius is drawn to the same scale. */
export const PARENT_RADIUS = 0.38
/** World units per model unit, and the world x of the model's origin, so the fork fills the stage. */
export const SCALE = 1.15
export const X_SHIFT = 0.35
/** Nothing is drawn further than this from the world origin along x. */
const STAGE_LIMIT = 2.9
/** A daughter's wall shear within this fraction of the parent's is drawn in the parent's colour. */
export const SHEAR_BAND = 0.005

const degrees = (radians: number) => (radians * 180) / Math.PI
const signedPercent = (fraction: number, digits = 2) => {
  const value = 100 * fraction
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text} %`
}

export const forkOf = (params: SpatialParams): ForkState =>
  forkState({ split: params.split / 100, exponent: params.exponent, offset: params.offset })

export const shearColor = (shear: number) => shear > 1 + SHEAR_BAND ? AMBER : shear < 1 - SHEAR_BAND ? CYAN : LIME

/**
 * Right-handed world frame: +x to the right, +y up, +z toward the default camera. The fork lies in
 * the plane z = 0 and blood flows toward +x: the fixed inlet is on the left at (−2.41, 0, 0) and the
 * two fixed outlets are on the right at (2.54, ±1.68, 0), daughter 1 (the `split` share) going up.
 * A model point (x, y) in the plane of the fork, z across it, maps to world
 * (SCALE x + X_SHIFT, SCALE y, SCALE z), so the front view shows every branch angle true to size.
 */
export function toWorld(point: Point, z = 0): Vec3 {
  return [SCALE * point[0] + X_SHIFT, SCALE * point[1], SCALE * z]
}

type Vessel = { from: Point; dir: Point; normal: Point; length: number; radius: number; color: string }

function vessel(from: Point, to: Point, radius: number, color: string): Vessel {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const dir: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  return { from, dir, normal: [-dir[1], dir[0]], length, radius, color }
}

/** A point `along` the axis, `across` in the plane of the fork and `z` out of it, as [x, y, z] in model axes. */
function local(v: Vessel, along: number, across: number, z: number): Vec3 {
  return [v.from[0] + v.dir[0] * along + v.normal[0] * across, v.from[1] + v.dir[1] * along + v.normal[1] * across, z]
}

function insideAny(p: Vec3, others: Vessel[]): boolean {
  for (const o of others) {
    const du = p[0] - o.from[0]
    const dv = p[1] - o.from[1]
    const along = du * o.dir[0] + dv * o.dir[1]
    if (along <= 0 || along >= o.length) continue
    const across = du * o.normal[0] + dv * o.normal[1]
    if (across * across + p[2] * p[2] < (o.radius - 1e-3) ** 2) return true
  }
  return false
}

/** Keep the parts of a wall curve that are not buried inside another vessel, cut at the crossing. */
function visibleRuns(points: Vec3[], others: Vessel[], color: string, opacity: number): SpatialLine[] {
  const crossing = (inside: Vec3, outside: Vec3): Vec3 => {
    let a = inside
    let b = outside
    for (let i = 0; i < 12; i++) {
      const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
      if (insideAny(mid, others)) a = mid
      else b = mid
    }
    return b
  }
  const lines: SpatialLine[] = []
  let run: Vec3[] = []
  const flush = () => {
    if (run.length >= 2) lines.push({ points: run.map(p => toWorld([p[0], p[1]], p[2])), color, opacity })
    run = []
  }
  let previousInside = false
  points.forEach((p, i) => {
    const inside = insideAny(p, others)
    if (i > 0 && inside !== previousInside) {
      const cut = inside ? crossing(p, points[i - 1]) : crossing(points[i - 1], p)
      run.push(cut)
      if (inside) flush()
    }
    if (!inside) run.push(p)
    previousInside = inside
  })
  flush()
  return lines
}

const RING_SEGMENTS = 24
const ringPoints = (v: Vessel, along: number, radius: number): Vec3[] =>
  Array.from({ length: RING_SEGMENTS + 1 }, (_, i) => {
    const phi = (TAU * i) / RING_SEGMENTS
    return local(v, along, radius * Math.cos(phi), radius * Math.sin(phi))
  })

function tubeLines(v: Vessel, others: Vessel[]): SpatialLine[] {
  const lines: SpatialLine[] = []
  for (let k = 0; k < 8; k++) {
    const phi = (TAU * k) / 8
    const wall = Array.from({ length: 33 }, (_, i) =>
      local(v, (v.length * i) / 32, v.radius * Math.cos(phi), v.radius * Math.sin(phi)))
    lines.push(...visibleRuns(wall, others, v.color, k % 2 === 0 ? 0.78 : 0.42))
  }
  const count = Math.max(2, Math.round(v.length / 0.48))
  for (let i = 0; i <= count; i++) {
    lines.push(...visibleRuns(ringPoints(v, (v.length * i) / count, v.radius), others, v.color, i === 0 || i === count ? 0.85 : 0.5))
  }
  return lines
}

function tubeSurface(v: Vessel): SpatialSurface {
  const around = 16
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (const along of [0, v.length]) {
    for (let k = 0; k < around; k++) {
      const phi = (TAU * k) / around
      const p = local(v, along, v.radius * Math.cos(phi), v.radius * Math.sin(phi))
      vertices.push(toWorld([p[0], p[1]], p[2]))
    }
  }
  for (let k = 0; k < around; k++) {
    const next = (k + 1) % around
    indices.push(k, next, around + k, around + k, next, around + next)
  }
  return { vertices, indices, color: v.color, opacity: 0.13 }
}

/**
 * An initially flat dye front released `start` along the vessel: after the tip has moved `advance`
 * the front is the paraboloid along = start + advance (1 − q²), q being radius over wall radius,
 * because Poiseuille flow moves each ring of fluid at 2U(1 − q²) and the wall ring not at all.
 */
function dyeFront(v: Vessel, start: number, advance: number) {
  const at = (q: number, phi: number): Vec3 => {
    const p = local(v, start + advance * (1 - q * q), v.radius * q * Math.cos(phi), v.radius * q * Math.sin(phi))
    return toWorld([p[0], p[1]], p[2])
  }
  const meridian = (phi: number): Vec3[] => Array.from({ length: 25 }, (_, i) => {
    const q = -1 + i / 12
    return q < 0 ? at(-q, phi + Math.PI) : at(q, phi)
  })
  const ring = (q: number): Vec3[] => Array.from({ length: RING_SEGMENTS + 1 }, (_, i) => at(q, (TAU * i) / RING_SEGMENTS))
  const lines: SpatialLine[] = [
    { points: meridian(0), color: WHITE, opacity: 1 },
    { points: meridian(Math.PI / 2), color: WHITE, opacity: 0.8 },
    { points: ring(1), color: WHITE, opacity: 0.8 },
    { points: ring(0.6), color: WHITE, opacity: 0.45 },
  ]
  const radial = 6
  const around = 16
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= radial; j++) for (let k = 0; k < around; k++) vertices.push(at(j / radial, (TAU * k) / around))
  for (let j = 0; j < radial; j++) {
    for (let k = 0; k < around; k++) {
      const a = j * around + k
      const b = j * around + ((k + 1) % around)
      indices.push(a, b, a + around, a + around, b, b + around)
    }
  }
  const surface: SpatialSurface = { vertices, indices, color: WHITE, opacity: 0.12 }
  const tip: SpatialPoint = { position: at(0, 0), color: WHITE, size: 0.045 }
  return { lines, surface, tip }
}

/** Arc of radius `radius` about `centre`, from the parent's forward axis round to a daughter's axis. */
function angleArc(centre: Point, axis: Point, toward: Point, radius: number): SpatialLine {
  const sweep = Math.atan2(axis[0] * toward[1] - axis[1] * toward[0], axis[0] * toward[0] + axis[1] * toward[1])
  const base = Math.atan2(axis[1], axis[0])
  const points = Array.from({ length: 19 }, (_, i) => {
    const angle = base + (sweep * i) / 18
    return toWorld([centre[0] + radius * Math.cos(angle), centre[1] + radius * Math.sin(angle)])
  })
  return { points, color: GREY, opacity: 0.9 }
}

export const lesson: SpatialLesson = {
  slug: 'murray-branching',
  blogSlug: 'why-an-arterys-radius-cubed-is-shared-by-its-branches',
  title: 'Murray\'s law at an arterial fork',
  category: 'biology',
  description: 'Split an artery in two and watch the cheapest radii, wall shear and branch angles follow from one trade between pumping power and blood volume.',
  accent: LIME,
  diagram: MurrayBranchingDiagram,
  cameraDistance: 7.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · time since flat dye fronts were released, 0 to 1 r₀/U₀',
  defaults: { split: 50, exponent: 3, offset: 0 },
  controls: [
    { key: 'split', label: 'Flow share to the upper daughter', min: 50, max: 90, step: 1, unit: '%' },
    { key: 'exponent', label: 'Radius exponent n in r₀ⁿ = r₁ⁿ + r₂ⁿ', min: 2, max: 4, step: 0.05 },
    { key: 'offset', label: 'Branch angle offset from the cheapest', min: -25, max: 30, step: 1, unit: '°' },
  ],
  presets: [
    { label: 'Murray optimum, even split', params: { split: 50, exponent: 3, offset: 0 } },
    { label: 'Area-preserving daughters (n = 2)', params: { split: 50, exponent: 2, offset: 0 } },
    { label: 'Side branch taking 10 %', params: { split: 90, exponent: 3, offset: 0 } },
    { label: 'Fork 30° too wide', params: { split: 50, exponent: 3, offset: 30 } },
  ],
  stops: [
    { label: 'Dye released as flat fronts', fraction: 0 },
    { label: 'Fronts at t = 0.75 r₀/U₀', fraction: START },
    { label: 'Fronts at t = 1.00 r₀/U₀', fraction: 1 },
  ],
  legend: [
    { color: LIME, label: 'Vessel wall at the parent\'s wall shear stress (within 0.5 %), radii to scale' },
    { color: AMBER, label: 'Daughter too narrow for its flow: wall shear above the parent\'s' },
    { color: CYAN, label: 'Daughter too wide for its flow: wall shear below the parent\'s' },
    { color: WHITE, label: 'Dye fronts released flat at t = 0; the slope at the wall is shear rate × t' },
    { color: GREY, label: 'Fixed inlet and outlets, parent axis, branch angles, and the best fork with its Murray radii' },
  ],
  explanation: 'Blood enters on the left and leaves through two fixed outlets on the right. Each vessel pays for pumping (∝ Q²/r⁴) and for the blood it holds (∝ r²); the cheapest radius carries Q ∝ r³, so at a fork r₀³ = r₁³ + r₂³. With an even split each daughter is 0.794 r₀, the total cross-section grows 1.260 times and the blood slows to 0.794 of its speed. The white dye fronts are then three scaled copies of one paraboloid, which is what equal wall shear looks like, and the cheapest junction sends the daughters off at 37.5° each. Change the exponent and a daughter turns amber or cyan; slide the fork and the readout prices the detour.',
  limitation: 'Steady, laminar, fully developed Poiseuille flow of a Newtonian fluid in straight rigid tubes, with a cost of blood proportional to volume. Real arteries pulse, taper and curve, the flow near a junction is three-dimensional for several diameters, and blood stops behaving as a uniform fluid in vessels narrower than about 0.3 mm. The aorta and the capillaries both sit outside the law. The junction is priced by centreline length only, and the dye fronts ignore diffusion.',
  readouts(params, fraction = START) {
    const fork = forkOf(params)
    const time = dyeTime(fraction)
    const share = Math.round(params.split)
    return [
      {
        label: `Daughter radii for a ${share} : ${100 - share} split with n = ${params.exponent.toFixed(2)}`,
        value: `${fork.radius[0].toFixed(3)} and ${fork.radius[1].toFixed(3)} r₀ · Σr³ = ${fork.cubeSum.toFixed(3)} r₀³ · area ×${fork.areaRatio.toFixed(3)}`,
      },
      {
        label: `Wall shear and mean speed against the parent (dye at t = ${time.toFixed(2)} r₀/U₀)`,
        value: `shear ×${fork.shear[0].toFixed(3)} and ×${fork.shear[1].toFixed(3)} · speed ×${fork.speed[0].toFixed(3)} and ×${fork.speed[1].toFixed(3)}`,
      },
      {
        label: `Branch angles (cheapest for these radii: ${degrees(fork.ownAngles[0]).toFixed(2)}° + ${degrees(fork.ownAngles[1]).toFixed(2)}°)`,
        value: `${degrees(fork.angles[0]).toFixed(2)}° + ${degrees(fork.angles[1]).toFixed(2)}° = ${degrees(fork.angles[0] + fork.angles[1]).toFixed(2)}°`,
      },
      {
        label: 'Running cost against the best fork for these endpoints',
        value: `${signedPercent(fork.excessTotal)} (radii ${signedPercent(fork.excessRadii)}, junction ${signedPercent(fork.excessAngle)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const fork = forkOf(params)
    const time = dyeTime(fraction)
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    const parent = vessel(INLET, fork.junction, PARENT_RADIUS, LIME)
    const daughters = [0, 1].map(i =>
      vessel(fork.junction, OUTLETS[i], PARENT_RADIUS * fork.radius[i], shearColor(fork.shear[i])))
    const vessels = [parent, ...daughters]

    for (const v of vessels) {
      surfaces.push(tubeSurface(v))
      lines.push(...tubeLines(v, vessels.filter(other => other !== v)))
    }

    // Flow direction, fixed terminals, the parent's axis carried past the junction, and the two angles.
    const upstream: Point = [INLET[0] - 0.5 * fork.axis[0], INLET[1] - 0.5 * fork.axis[1]]
    const mouth: Point = [INLET[0] - 0.12 * fork.axis[0], INLET[1] - 0.12 * fork.axis[1]]
    for (const segment of arrow(toWorld(upstream), toWorld(mouth), GREY)) lines.push({ ...segment, opacity: 0.85 })
    for (const terminal of [INLET, ...OUTLETS]) points.push({ position: toWorld(terminal), color: GREY, size: 0.045 })
    // Keep the carried axis, and so the arcs that end on it, inside the stage on the outlet side.
    const room = ((STAGE_LIMIT - X_SHIFT) / SCALE - fork.junction[0]) / fork.axis[0]
    const arcRadius = Math.min(1.5, 0.9 * Math.min(fork.lengths[1], fork.lengths[2]), room - 0.2)
    lines.push({
      points: [toWorld(fork.junction), toWorld([fork.junction[0] + (arcRadius + 0.2) * fork.axis[0], fork.junction[1] + (arcRadius + 0.2) * fork.axis[1]])],
      color: GREY,
      opacity: 0.7,
    })
    for (const daughter of daughters) lines.push(angleArc(fork.junction, fork.axis, daughter.dir, arcRadius))

    // The best fork for these terminals, wherever the drawn one departs from it.
    const drift = Math.hypot(fork.junction[0] - fork.bestJunction[0], fork.junction[1] - fork.bestJunction[1])
    if (drift > 0.01) {
      for (const terminal of [INLET, ...OUTLETS]) {
        lines.push({ points: [toWorld(terminal), toWorld(fork.bestJunction)], color: GREY, opacity: 0.8 })
      }
      points.push({ position: toWorld(fork.bestJunction), color: GREY, size: 0.06 })
    }
    daughters.forEach((daughter, i) => {
      if (Math.abs(fork.radiusOverOptimum[i] - 1) <= SHEAR_BAND) return
      for (const station of [0.62, 0.9]) {
        const ring = ringPoints(daughter, daughter.length * station, PARENT_RADIUS * fork.murrayRadius[i])
        lines.push({ points: ring.map(p => toWorld([p[0], p[1]], p[2])), color: GREY, opacity: 0.9 })
      }
    })

    // Dye fronts: one clock for all three vessels, each front starting where its vessel has room.
    const speeds = [1, fork.speed[0], fork.speed[1]]
    vessels.forEach((v, i) => {
      const reach = PARENT_RADIUS * dyeTipAdvance(speeds[i], DYE_TIME_MAX)
      const start = Math.max(0.06, Math.min(i === 0 ? 0.3 : 0.62, v.length - reach - 0.08))
      const front = dyeFront(v, start, PARENT_RADIUS * dyeTipAdvance(speeds[i], time))
      lines.push(...front.lines)
      surfaces.push(front.surface)
      points.push(front.tip)
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'even-murray-fork', kind: 'scene', fraction: START, view: 'front' },
  { name: 'side-branch-leaves-steeply', kind: 'scene', params: { split: 90 }, fraction: START, view: 'front' },
  { name: 'cost-against-radius-and-angle', kind: 'plate', fraction: START },
]
