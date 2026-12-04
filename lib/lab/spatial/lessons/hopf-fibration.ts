import { HopfFibrationDiagram } from '../../../../components/lab/spatial/diagrams/hopf-fibration'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import { DEG, basePosition, circlePoint, fibreCircle, pairState, torusRadii, type BasePoint } from '../models/hopf-fibration'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b', CYAN = '#55e6d0', VIOLET = '#b59aff', SKY = '#7dd3fc', ROSE = '#ff9ec4', WHITE = '#eff8ff', GREY = '#9199ae'
const BANDS = [VIOLET, SKY, ROSE]

/** World units per model unit, and the radius of the ball the scene is clipped to. */
export const WORLD_SCALE = 0.92
export const CLIP_RADIUS = 2.95
/** Centre and radius of the inset base sphere, in world units. */
export const INSET_CENTRE: Vec3 = [-2.4, -1.55, 2.0]
export const INSET_RADIUS = 0.5
const START = 0.5

/** Model (X, Y, Z) with the torus axis along Z → world (x, y up, z): a proper rotation, so handedness survives. */
const TURN = 130 * DEG, COS = Math.cos(TURN), SIN = Math.sin(TURN)
/** A proper rotation taking the model's Z axis to world up, then a fixed turn about it so A's disc faces the default camera. */
const rotate = ([x, y, z]: Vec3, scale: number): Vec3 => [scale * (COS * x - SIN * y), scale * z, scale * (-SIN * x - COS * y)]
export const toWorld = (p: Vec3): Vec3 => rotate(p, WORLD_SCALE)
const onInset = (base: BasePoint): Vec3 => {
  const [x, y, z] = rotate(basePosition(base), INSET_RADIUS)
  return [INSET_CENTRE[0] + x, INSET_CENTRE[1] + y, INSET_CENTRE[2] + z]
}

/** The arc of a projected fibre inside the clip ball, as a polyline. The fibre over the south pole is the axis. */
export function fibreArc(base: BasePoint, samples = 72): Vec3[] {
  const limit = CLIP_RADIUS / WORLD_SCALE
  if (Math.PI - base.colatitude < 1e-6) return [toWorld([0, 0, -limit]), toWorld([0, 0, limit])]
  const circle = fibreCircle(base)
  const offset = Math.hypot(...circle.centre)
  // |p(s)|² = offset² + radius² + 2·radius·offset·sin s, so the ball keeps sin s ≤ k.
  const k = offset < 1e-12 ? 2 : (limit * limit - circle.radius ** 2 - offset ** 2) / (2 * circle.radius * offset)
  const from = k >= 1 ? 0 : Math.PI - Math.asin(k), to = k >= 1 ? TAU : TAU + Math.asin(k)
  const count = k >= 1 ? samples : Math.max(8, Math.ceil(samples * Math.min(1, 6 / circle.radius)))
  return Array.from({ length: count + 1 }, (_, i) => toWorld(circlePoint(circle, from + (to - from) * i / count)))
}

const torusCache = new Map<number, SpatialSurface>()
function torusSurface(colatitude: number, opacity: number): SpatialSurface {
  const hit = torusCache.get(colatitude)
  if (hit) return { ...hit, opacity }
  const { major, minor } = torusRadii(colatitude), nu = 40, nv = 14
  const vertices: Vec3[] = [], indices: number[] = []
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = TAU * i / nu, v = TAU * j / nv, rho = major + minor * Math.cos(v)
    vertices.push(toWorld([rho * Math.cos(u), rho * Math.sin(u), minor * Math.sin(v)]))
    const a = i * nv + j, b = ((i + 1) % nu) * nv + j, c = i * nv + (j + 1) % nv, d = ((i + 1) % nu) * nv + (j + 1) % nv
    indices.push(a, b, c, c, b, d)
  }
  const surface = { vertices, indices, color: GREY, opacity }
  if (torusCache.size > 24) torusCache.clear()
  torusCache.set(colatitude, surface)
  return surface
}

const bandOf = (longitudeDeg: number) => BANDS[Math.min(2, Math.floor((((longitudeDeg % 360) + 360) % 360) / 120))]
const fits = (colatitude: number) => { const t = torusRadii(colatitude); return (t.major + t.minor) * WORLD_SCALE <= CLIP_RADIUS }
const formatRadius = (value: number) => value > 1e6 ? 'unbounded (a line)' : value.toFixed(3)

export const lesson: SpatialLesson = {
  slug: 'hopf-fibration', blogSlug: 'every-circle-here-links-every-other', title: 'The Hopf fibration', category: 'maths',
  description: 'Project the circles of the Hopf fibration into space, watch them fill nested tori, and measure the linking number of any two.',
  accent: VIOLET, diagram: HopfFibrationDiagram, cameraDistance: 8.6, inspectionStart: START,
  timelineLabel: 'Animation timeline · base point of fibre B, north pole to south pole',
  defaults: { latitude: 0, gap: 180, fibres: 18, second: 0 },
  controls: [
    { key: 'latitude', label: 'Base latitude of fibre A', min: -20, max: 60, step: 5, unit: '°' },
    { key: 'gap', label: 'Longitude from A to B', min: 30, max: 330, step: 5, unit: '°' },
    { key: 'fibres', label: 'Fibres drawn over A’s latitude', min: 1, max: 36, step: 1 },
    { key: 'second', label: 'Torus under B', min: 0, max: 1, step: 1, choices: [{ label: 'Hide', value: 0 }, { label: 'Show', value: 1 }] },
  ],
  presets: [
    { label: 'One torus of fibres', params: { latitude: 0, gap: 180, fibres: 18, second: 0 } },
    { label: 'Two nested tori', params: { latitude: 40, gap: 90, fibres: 12, second: 1 } },
    { label: 'Two fibres, linked once', params: { latitude: 0, gap: 180, fibres: 1, second: 0 } },
    { label: 'Near the pole', params: { latitude: 60, gap: 180, fibres: 12, second: 0 } },
  ],
  stops: [{ label: 'B is the core circle', fraction: 0 }, { label: 'B over the equator', fraction: START }, { label: 'B is the axis', fraction: 1 }],
  legend: [
    { color: AMBER, label: 'Fibre A and the flat disc it spans' },
    { color: CYAN, label: 'Fibre B, crossing that disc once' },
    { color: VIOLET, label: 'Fibre colour follows base longitude: 0° to 120° from A' },
    { color: SKY, label: '120° to 240°' },
    { color: ROSE, label: '240° to 360°' },
    { color: WHITE, label: 'Polar fibres: unit circle (north) and axis (south)' },
    { color: GREY, label: 'Torus and base sphere' },
  ],
  explanation: 'Every circle is the set of points of the 3-sphere that the Hopf map sends to one point of the small base sphere at lower left, drawn after stereographic projection. The fibres over one circle of latitude fill a torus. Fibre A is amber with the flat disc it spans, and fibre B is cyan with a bead where it crosses that disc. Play carries the base point of B from the north pole to the south pole, so B grows from the core circle to the vertical axis while the crossing count stays at one.',
  limitation: 'One map, drawn exactly: the fibres are true circles and the readouts come from closed forms and a 128-point quadrature. Stereographic projection distorts size, so equal circles of the 3-sphere look unequal, and anything beyond 3.21 radii from the centre is clipped: fibres near the south pole show only an arc and the last one is a straight line. Fibre colours come in three bands, not a continuous hue. The Lab measures a linking number. It does not prove that this integer classifies maps from the 3-sphere to the 2-sphere.',
  readouts(params, fraction = START) {
    const state = pairState({ latitude: params.latitude, gap: params.gap }, fraction)
    const gauss = state.ladder[state.ladder.length - 1]
    const crossing = state.crossings[0]
    return [
      { label: 'Gauss linking integral, whole loops A and B', value: `${gauss < 0 ? '−' : '+'}${Math.abs(gauss).toFixed(4)} (128 points each)` },
      { label: 'B crosses the disc spanned by A', value: state.crossings.length === 1 ? `once, ${crossing.fromCentre.toFixed(3)} from its centre` : `${state.crossings.length} times` },
      { label: 'Torus under A: major and minor radius', value: `${state.torusA.major.toFixed(3)} and ${state.torusA.minor.toFixed(3)}` },
      { label: 'Radius of fibre A, fibre B', value: `${state.torusA.major.toFixed(3)}, ${formatRadius(state.torusB.major)}` },
    ]
  },
  build(params, phase) {
    const state = pairState({ latitude: params.latitude, gap: params.gap }, phase / TAU)
    const { a, b } = state
    const count = Math.max(1, Math.round(params.fibres)), family = count > 1
    const lines: SpatialLine[] = [], points: SpatialPoint[] = [], surfaces: SpatialSurface[] = []
    const sameTorus = Math.abs(a.colatitude - b.colatitude) < 1e-9
    const drawFamily = (colatitude: number, opacity: number, skipA: boolean) => {
      for (let k = skipA ? 1 : 0; k < count; k++) {
        const longitudeDeg = 360 * k / count
        if (Math.abs(colatitude - b.colatitude) < 1e-9 && Math.abs(longitudeDeg - state.gapDeg) < 1e-9) continue
        const base = { colatitude, longitude: longitudeDeg * DEG }
        lines.push({ points: fibreArc(base, 56), color: bandOf(longitudeDeg), opacity })
        points.push({ position: onInset(base), color: bandOf(longitudeDeg), size: 0.04 })
      }
    }
    if (family) {
      surfaces.push(torusSurface(a.colatitude, 0.1))
      drawFamily(a.colatitude, 0.6, true)
      lines.push({ points: fibreArc({ colatitude: 0, longitude: 0 }), color: WHITE, opacity: 0.55 })
      lines.push({ points: fibreArc({ colatitude: Math.PI, longitude: 0 }), color: WHITE, opacity: 0.55 })
    }
    if (params.second >= 0.5 && !sameTorus && b.colatitude > 1e-6) {
      if (fits(b.colatitude)) surfaces.push(torusSurface(b.colatitude, 0.07))
      if (Math.PI - b.colatitude > 1e-6) drawFamily(b.colatitude, 0.38, false)
    }
    // Fibre A with its spanning disc, fibre B and the crossing.
    const disc = fibreCircle(a), rim = Array.from({ length: 48 }, (_, i) => toWorld(circlePoint(disc, TAU * i / 48)))
    surfaces.push({ vertices: [toWorld(disc.centre), ...rim], indices: rim.flatMap((_, i) => [0, 1 + i, 1 + (i + 1) % 48]), color: AMBER, opacity: 0.2 })
    lines.push({ points: [...rim, rim[0]], color: AMBER, opacity: 1 })
    lines.push({ points: fibreArc(b, 96), color: CYAN, opacity: 1 })
    for (const crossing of state.crossings) points.push({ position: toWorld(crossing.point), color: CYAN, size: 0.075 })
    // Inset: the base sphere, with A's circle of latitude in the three longitude bands and B's meridian.
    const ring = (fn: (t: number) => BasePoint, from: number, to: number, n = 24) => Array.from({ length: n + 1 }, (_, i) => onInset(fn(from + (to - from) * i / n)))
    lines.push({ points: ring(t => ({ colatitude: Math.PI / 2, longitude: t }), 0, TAU, 36), color: GREY, opacity: 0.6 })
    lines.push({ points: ring(t => ({ colatitude: t, longitude: 0 }), 0, TAU, 36), color: GREY, opacity: 0.6 })
    lines.push({ points: ring(t => ({ colatitude: t, longitude: Math.PI / 2 }), 0, TAU, 36), color: GREY, opacity: 0.6 })
    BANDS.forEach((color, i) => lines.push({ points: ring(t => ({ colatitude: a.colatitude, longitude: t }), i * TAU / 3, (i + 1) * TAU / 3, 16), color, opacity: 0.9 }))
    lines.push({ points: ring(t => ({ colatitude: t, longitude: b.longitude }), 0, Math.PI), color: CYAN, opacity: 0.55 })
    points.push({ position: onInset({ colatitude: 0, longitude: 0 }), color: WHITE, size: 0.04 }, { position: onInset({ colatitude: Math.PI, longitude: 0 }), color: WHITE, size: 0.04 })
    points.push({ position: onInset(a), color: AMBER, size: 0.07 }, { position: onInset(b), color: CYAN, size: 0.07 })
    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'fibres-on-a-torus', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'two-fibres-linked', kind: 'scene', params: { fibres: 1 }, fraction: START, view: 'perspective' },
  { name: 'linking-integral', kind: 'plate', params: { gap: 30 }, fraction: START },
]
