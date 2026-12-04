import { EwaldSphereDiagram } from '../../../../components/lab/spatial/diagrams/ewald-sphere'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  CU_K_ALPHA_1, TRACKING_LIMIT, countReflections, countUpTo, crossingAngles, experimentFrom, formatIndices, reciprocalVector,
  sphereState, twoThetaDegrees,
} from '../models/ewald-sphere'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const WHITE = '#eff8ff', TEAL = '#7edecf', AMBER = '#ffc46b', ROSE = '#ff9ec4', SKY = '#7dd3fc', GREY = '#9199ae', VIOLET = '#b59aff'

/** World radius given to the tracked ball of reciprocal space: the limiting sphere for X-rays. */
export const FRAME_RADIUS = 2.6
/** Lattice points drawn whether or not they are excited: whole families, lowest order first. */
export const DRAWN_POINTS = 130
/** Excited reflections beyond that set are drawn too, up to this many. */
export const EXTRA_POINTS = 20
const BEAMS = 36

const COPPER = 3.6149, IRON = 2.8665
const defaults: SpatialParams = { radiation: 0, centring: 2, a: COPPER, tolerance: 2 }

/** Copper 111 crosses the sphere twice per turn. The Lab opens on the first crossing, at 71.87°. */
export const COPPER_111_ANGLE = crossingAngles(COPPER, CU_K_ALPHA_1, 1, 1, 1)[0]
const start = COPPER_111_ANGLE / TAU
/**
 * The entry stop is named by its angle, not by the reflection: 111 is on the sphere there only for
 * copper in Cu Kα1. Stops are shared by every preset, and the readout names what is actually lit.
 */
export const ENTRY_STOP = `Turned ${(COPPER_111_ANGLE * 360 / TAU).toFixed(2)}°`

type Backdrop = { lines: SpatialLine[]; surface: SpatialSurface }
const backdrops = new Map<string, Backdrop>()

/** Everything that does not turn with the crystal: sphere, beam, rotation axis, tracking limit. */
function backdrop(lambda: number, gMax: number): Backdrop {
  const key = `${lambda}|${gMax}`
  const cached = backdrops.get(key)
  if (cached) return cached
  const radius = FRAME_RADIUS / (gMax * lambda)
  // The part of the sphere within the frame, as a cap of half-angle `reach` about the pole at O.
  const reach = 2 * radius <= FRAME_RADIUS * 1.0001 ? Math.PI : 2 * Math.asin(FRAME_RADIUS / (2 * radius))
  const onSphere = (gamma: number, psi: number): Vec3 =>
    [-2 * radius * Math.sin(gamma / 2) ** 2, radius * Math.sin(gamma) * Math.cos(psi), radius * Math.sin(gamma) * Math.sin(psi)]
  const rings = 18, sectors = 36
  const surface: SpatialSurface = { vertices: [], indices: [], color: ROSE, opacity: 0.12 }
  for (let i = 0; i <= rings; i++) for (let j = 0; j < sectors; j++) {
    surface.vertices.push(onSphere(reach * i / rings, TAU * j / sectors))
    if (i === rings) continue
    const p = i * sectors + j, q = i * sectors + (j + 1) % sectors
    surface.indices.push(p, p + sectors, q, q, p + sectors, q + sectors)
  }
  const lines: SpatialLine[] = []
  const parallels = 8
  for (let i = 1; i <= parallels; i++) {
    if (i === parallels && reach === Math.PI) continue
    lines.push({ points: Array.from({ length: 49 }, (_, j) => onSphere(reach * i / parallels, TAU * j / 48)), color: ROSE, opacity: 0.34 })
  }
  for (let j = 0; j < 12; j++) lines.push({ points: Array.from({ length: 25 }, (_, i) => onSphere(reach * i / 24, TAU * j / 12)), color: ROSE, opacity: 0.34 })
  const circle = (place: (c: number, s: number) => Vec3): Vec3[] =>
    Array.from({ length: 73 }, (_, i) => place(FRAME_RADIUS * Math.cos(TAU * i / 72), FRAME_RADIUS * Math.sin(TAU * i / 72)))
  lines.push(
    { points: circle((c, s) => [c, 0, s]), color: GREY, opacity: 0.42 },
    { points: circle((c, s) => [c, s, 0]), color: GREY, opacity: 0.42 },
    { points: circle((c, s) => [0, c, s]), color: GREY, opacity: 0.42 },
    { points: [[0, -2.85, 0], [0, 2.85, 0]], color: VIOLET, opacity: 0.7 },
  )
  // A three-quarter turn about the axis, ending in an arrowhead, shows the sense of positive rotation.
  const turn = (t: number): Vec3 => [0.24 * Math.sin(t), 2.85, 0.24 * Math.cos(t)]
  lines.push({ points: Array.from({ length: 28 }, (_, i) => turn(1.5 * Math.PI * i / 30)), color: VIOLET, opacity: 0.7 })
  lines.push(...arrow(turn(1.35 * Math.PI), turn(1.5 * Math.PI), VIOLET))
  lines.push(...arrow([-2.95, 0, 0], [0, 0, 0], SKY))
  const made = { lines, surface }
  if (backdrops.size >= 6) backdrops.delete(backdrops.keys().next().value as string)
  backdrops.set(key, made)
  return made
}

/** How many of the lowest-order reflections to draw: whole families, at most DRAWN_POINTS. */
export function drawnCount(families: { multiplicity: number }[]) {
  let count = 0
  for (const family of families) {
    if (count && count + family.multiplicity > DRAWN_POINTS) break
    count += family.multiplicity
  }
  return count
}

const big = (value: number) => {
  if (value < 1e6) return value.toLocaleString('en-AU')
  const exponent = Math.floor(Math.log10(value))
  const superscript = String(exponent).replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)])
  return `${(value / 10 ** exponent).toFixed(2)} × 10${superscript}`
}

const limitingCounts = new Map<string, number>()
function limitingCount(a: number, lambda: number, centring: 'P' | 'I' | 'F') {
  const key = `${a}|${lambda}|${centring}`
  let count = limitingCounts.get(key)
  if (count === undefined) {
    count = countReflections(a, 2 / lambda, centring)
    if (limitingCounts.size >= 12) limitingCounts.delete(limitingCounts.keys().next().value as string)
    limitingCounts.set(key, count)
  }
  return count
}

export const lesson: SpatialLesson = {
  slug: 'ewald-sphere', title: 'Ewald sphere', category: 'chemistry',
  blogSlug: 'a-still-crystal-barely-diffracts', accent: ROSE,
  description: 'Turn a cubic reciprocal lattice through the Ewald sphere of an X-ray or electron beam and count which reflections ever meet Bragg’s law.',
  diagram: EwaldSphereDiagram, cameraDistance: 8.6, inspectionStart: start,
  timelineLabel: 'Animation timeline · crystal rotation about [001], 0° to 360°',
  defaults,
  controls: [
    { key: 'radiation', label: 'Radiation', min: 0, max: 2, step: 1, choices: [{ label: 'Cu Kα1 X-rays', value: 0 }, { label: 'Mo Kα1 X-rays', value: 1 }, { label: '200 kV electrons', value: 2 }] },
    { key: 'centring', label: 'Lattice centring', min: 0, max: 2, step: 1, choices: [{ label: 'P · primitive', value: 0 }, { label: 'I · body-centred', value: 1 }, { label: 'F · face-centred', value: 2 }] },
    { key: 'a', label: 'Lattice parameter a', min: 2.5, max: 6, step: 0.0001, unit: 'Å' },
    { key: 'tolerance', label: 'Excitation tolerance τ', min: 0.5, max: 30, step: 0.5, unit: '× 10⁻³ Å⁻¹' },
  ],
  presets: [
    { label: 'Copper, Cu Kα', params: { radiation: 0, centring: 2, a: COPPER, tolerance: 2 } },
    { label: 'Iron, Cu Kα', params: { radiation: 0, centring: 1, a: IRON, tolerance: 2 } },
    { label: 'Copper, Mo Kα', params: { radiation: 1, centring: 2, a: COPPER, tolerance: 2 } },
    { label: 'Copper, 200 kV electrons', params: { radiation: 2, centring: 2, a: COPPER, tolerance: 20 } },
  ],
  stops: [{ label: 'Beam along [100]', fraction: 0 }, { label: ENTRY_STOP, fraction: start }, { label: 'Full turn', fraction: 1 }],
  legend: [
    { label: 'Ewald sphere, radius 1/λ', color: ROSE },
    { label: 'Incident beam, ending at the lattice origin', color: SKY },
    { label: 'Reciprocal-lattice points not yet excited, with the a* and b* axes', color: WHITE },
    { label: 'On the sphere now, with diffracted beams', color: AMBER },
    { label: 'Recorded earlier in this turn', color: TEAL },
    { label: 'Rotation axis [001]', color: VIOLET },
    { label: 'Limiting sphere, radius 2/λ (for electrons, the 3 Å⁻¹ tracking limit)', color: GREY },
  ],
  explanation: 'The dots are the reciprocal-lattice points the centring allows, turning with the crystal about the violet [001] axis. The rose sphere has radius 1/λ and its centre sits one incident wavevector upstream of the lattice origin, so the origin is always on it. A reflection happens only while a dot is on that surface: it turns amber and gets an amber diffracted beam from the sphere centre, and once the sphere has passed through it stays teal. Orbit the view to check that an amber dot really is on the surface and not in front of it.',
  limitation: 'Kinematic geometry only. Every allowed reflection counts the same: no structure factors, intensities, absorption, Lorentz or polarisation factors, and no multiple scattering, which dominates real electron diffraction. The tolerance τ is one number standing for crystal size, mosaic spread and bandwidth. The cell is cubic with [001] on the rotation axis. With Mo Kα and electrons the scene draws only the lowest-order points plus whatever is lit, and the electron beam is tracked to 3 Å⁻¹, where its 39.9 Å⁻¹ sphere looks flat.',
  readouts(params, fraction = start) {
    const { a, lambda, centring, tolerance, complete, record } = experimentFrom(params)
    const phi = Math.min(1, Math.max(0, fraction)) * TAU
    const { excited, nearest, error } = sphereState(record.reflections, a, lambda, tolerance, phi)
    const name = (index: number) => formatIndices(record.reflections[index])
    const first = record.reflections[excited[0] ?? nearest]
    const angle = first ? twoThetaDegrees(a, lambda, first.n2).toFixed(2) : ''
    const now = excited.length === 0 ? (nearest < 0 ? '0' : `0 · nearest ${name(nearest)} misses by ${Math.abs(error).toFixed(4)} Å⁻¹`)
      : excited.length === 1 ? `1 · ${name(excited[0])} · 2θ ${angle}° · d ${(a / Math.sqrt(first.n2)).toFixed(3)} Å`
      : excited.length === 2 ? `2 · ${name(excited[0])} and ${name(excited[1])} · 2θ ${angle}° · d ${(a / Math.sqrt(first.n2)).toFixed(3)} Å`
      : `${excited.length} · lowest ${name(excited[0])} · 2θ ${angle}° · d ${(a / Math.sqrt(first.n2)).toFixed(3)} Å`
    const total = record.reflections.length
    const scope = complete ? `of ${total.toLocaleString('en-AU')}` : `of ${total.toLocaleString('en-AU')} within ${TRACKING_LIMIT} Å⁻¹`
    return [
      { label: 'On the sphere now', value: now },
      { label: 'Recorded so far this turn', value: `${countUpTo(record.sortedFirst, phi).toLocaleString('en-AU')} ${scope} by ${(phi * 360 / TAU).toFixed(2)}°` },
      { label: 'Inside the limiting sphere (whole pattern)', value: `${big(limitingCount(a, lambda, centring))} reflections, d ≥ ${(lambda / 2).toFixed(lambda < 0.1 ? 4 : 3)} Å` },
      { label: 'Whole turn about [001]', value: `${record.sortedFirst.length.toLocaleString('en-AU')} ${scope} excited · lit ${(100 * record.litFraction).toFixed(1)}% of the turn` },
    ]
  },
  build(params, phase) {
    const { a, lambda, tolerance, gMax, record } = experimentFrom(params)
    const phi = Math.min(TAU, Math.max(0, phase))
    const scale = FRAME_RADIUS / gMax
    const radius = scale / lambda
    const { lines: fixedLines, surface } = backdrop(lambda, gMax)
    const world = (h: number, k: number, l: number): Vec3 => {
      const [x, y, z] = reciprocalVector(a, h, k, l, phi)
      return [scale * x, scale * y, scale * z]
    }
    const { excited } = sphereState(record.reflections, a, lambda, tolerance, phi)
    const lit = new Set(excited)
    const drawn = drawnCount(record.families)
    const points: SpatialPoint[] = [{ position: [0, 0, 0], color: WHITE, size: 0.075 }]
    for (let i = 0; i < drawn; i++) {
      if (lit.has(i)) continue
      const { h, k, l } = record.reflections[i]
      points.push({ position: world(h, k, l), color: record.firstAngle[i] <= phi ? TEAL : WHITE, size: 0.045 })
    }
    const lines: SpatialLine[] = [
      ...fixedLines,
      { points: [[0, 0, 0], world(0.96 * gMax * a, 0, 0)], color: WHITE, opacity: 0.3 },
      { points: [[0, 0, 0], world(0, 0.96 * gMax * a, 0)], color: WHITE, opacity: 0.3 },
    ]
    const centre: Vec3 = [-radius, 0, 0]
    const centreVisible = radius <= 2.9
    if (centreVisible) points.push({ position: centre, color: ROSE, size: 0.055 })
    let extras = 0, beams = 0
    for (const index of excited) {
      if (index >= drawn && ++extras > EXTRA_POINTS) break
      const { h, k, l } = record.reflections[index]
      const tip = world(h, k, l)
      points.push({ position: tip, color: AMBER, size: 0.085 })
      if (++beams > BEAMS) continue
      const along = tip.map((value, i) => value - centre[i]) as Vec3
      const length = Math.hypot(...along)
      // With the sphere centre off-stage, draw the last 1.2 world units of the diffracted beam.
      const from = centreVisible ? centre : tip.map((value, i) => value - 1.2 * along[i] / length) as Vec3
      lines.push(...arrow(from, tip, AMBER), { points: [[0, 0, 0], tip], color: AMBER, opacity: 0.4 })
    }
    return { lines, surfaces: [surface], points } satisfies SpatialFrame
  },
}

export const stills: SpatialStill[] = [
  { name: 'ewald-construction', kind: 'scene', fraction: start, view: 'perspective' },
  { name: 'rotation-record', kind: 'plate', fraction: 1 },
  { name: 'electron-zone-axis', kind: 'scene', params: { radiation: 2, tolerance: 20 }, fraction: 0, view: 'perspective' },
]
