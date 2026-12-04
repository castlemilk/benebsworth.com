import { SpaceVectorDiagram } from '../../../../components/lab/spatial/diagrams/space-vector'
import type { SpatialStill } from '../graduate-studies'
import {
  SCHEME, SIX_STEP_LINE, SPACE_VECTOR_LIMIT, SWITCH_STATES, cubeEdges, cubeSection, dutyArcs, dutyRange, fixed, frameAt,
  insideCube, legDuties, lineFundamental, linearLimit, toScheme,
  type Scheme, type Triple,
} from '../models/space-vector'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const GREY = '#9199ae'
const VIOLET = '#b59aff'
const SKY = '#7dd3fc'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const TEAL = '#7edecf'
const LIME = '#bef264'

/** World length of one cube edge. The cube stands on its 000 corner with the (1, 1, 1) diagonal vertical. */
export const SIDE = 2.7
const TAU = 2 * Math.PI

/**
 * Duty space to world space, a rigid rotation and scale about the cube centre. World y is the
 * zero-sequence diagonal, world x the α axis (phase a) and world −z the β axis, so the top view
 * (x right, z down the screen) is the usual space-vector hexagon with α to the right and β up.
 */
export function toWorld(d: Triple): Vec3 {
  const a = d[0] - 0.5, b = d[1] - 0.5, c = d[2] - 0.5
  return [SIDE * (2 * a - b - c) / Math.sqrt(6), SIDE * (a + b + c) / Math.sqrt(3), -SIDE * (b - c) / Math.SQRT2]
}

const scale = (v: Triple, k: number): Triple => [v[0] * k, v[1] * k, v[2] * k]
const add = (p: Triple, q: Triple): Triple => [p[0] + q[0], p[1] + q[1], p[2] + q[2]]

const CUBE_LINES: SpatialLine[] = cubeEdges().map(([p, q]) => ({ points: [toWorld(p), toWorld(q)], color: GREY, opacity: 0.6 }))
const DIAGONAL: SpatialLine = { points: [toWorld(SWITCH_STATES[0]), toWorld(SWITCH_STATES[7])], color: VIOLET, opacity: 0.75 }
const SECTION = cubeSection(0.5).map(toWorld)
const SECTION_OUTLINE: SpatialLine = { points: [...SECTION, SECTION[0]], color: SKY, opacity: 0.8 }
const SECTION_SURFACE: SpatialSurface = { vertices: [[0, 0, 0], ...SECTION], indices: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 1], color: SKY, opacity: 0.16 }

/** How far a duty point is outside the cube: negative inside, zero on a face. */
const excess = (d: Triple) => Math.max(d[0] - 1, d[1] - 1, d[2] - 1, -d[0], -d[1], -d[2])

/** Cut one polyline of duty points into runs that are inside or outside the cube, splitting where it crosses a face. */
export function splitRuns(points: Triple[]): { inside: boolean; points: Triple[] }[] {
  const runs: { inside: boolean; points: Triple[] }[] = []
  let current: { inside: boolean; points: Triple[] } | undefined
  points.forEach((point, i) => {
    const inside = insideCube(point)
    if (current && current.inside !== inside) {
      const before = points[i - 1], e0 = excess(before), e1 = excess(point)
      const t = e0 === e1 ? 0.5 : Math.min(1, Math.max(0, e0 / (e0 - e1)))
      const crossing = add(before, scale(add(point, scale(before, -1)), t))
      current.points.push(crossing)
      runs.push(current)
      current = { inside, points: [crossing] }
    }
    current ??= { inside, points: [] }
    current.points.push(point)
  })
  if (current) runs.push(current)
  return runs
}

type Cycle = { arcs: { inside: boolean; points: Triple[] }[]; shadow: { inside: boolean; points: Triple[] }[]; struts: [Triple, Triple][]; min: number; max: number; delivered: number }
const cycles = new Map<string, Cycle>()

/** Everything that depends on the scheme and M but not on the timeline, computed once per setting. */
function cycleFor(scheme: Scheme, m: number): Cycle {
  const key = `${scheme}:${m}`
  const cached = cycles.get(key)
  if (cached) return cached
  const sampled = dutyArcs(scheme, m, 30).map(arc => arc.map(sample => sample.duty))
  const arcs = sampled.flatMap(splitRuns)
  const planar = scheme === SCHEME.sine
  // Where sine PWM would put the same reference: the circle in the mid-plane that every scheme projects onto.
  const shadow = planar ? [] : splitRuns(Array.from({ length: 121 }, (_, i) => legDuties(SCHEME.sine, m, TAU / 12 + TAU * i / 120)))
  const struts: [Triple, Triple][] = planar ? [] : Array.from({ length: 24 }, (_, i) => {
    const theta = TAU * (i + 0.5) / 24
    return [legDuties(SCHEME.sine, m, theta), legDuties(scheme, m, theta)]
  })
  // DPWM1 hops between faces of the cube: join the ends of consecutive arcs, a pure slide along the diagonal.
  sampled.forEach((arc, k) => {
    const end = arc[arc.length - 1], start = sampled[(k + 1) % 6][0]
    if (Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]) > 1e-6) struts.push([end, start])
  })
  const cycle = { arcs, shadow, struts, ...dutyRange(scheme, m), delivered: lineFundamental(scheme, m) }
  if (cycles.size > 400) cycles.clear()
  cycles.set(key, cycle)
  return cycle
}

const same = (p: Triple, q: Triple) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2]

export const lesson: SpatialLesson = {
  slug: 'space-vector', title: 'Space-vector modulation', category: 'engineering',
  blogSlug: 'an-inverter-lives-on-the-corners-of-a-cube', accent: AMBER,
  description: 'Stand the cube of inverter leg duties on its corner, trace one electrical cycle through it, and slide the path along the diagonal to gain 15.5% more voltage.',
  diagram: SpaceVectorDiagram, cameraDistance: 9.5, inspectionStart: 0,
  timelineLabel: 'Animation timeline · electrical angle θ, 0° to 360°',
  defaults: { modulation: 1.1, scheme: SCHEME.minMax },
  controls: [
    { key: 'modulation', label: 'Modulation index M', min: 0, max: 1.3, step: 0.01 },
    { key: 'scheme', label: 'Zero-sequence scheme', min: 0, max: 3, step: 1, choices: [
      { label: 'Sine PWM', value: SCHEME.sine },
      { label: 'Third harmonic', value: SCHEME.thirdHarmonic },
      { label: 'Min-max (space vector)', value: SCHEME.minMax },
      { label: 'Discontinuous', value: SCHEME.discontinuous },
    ] },
  ],
  presets: [
    { label: 'Sine PWM at its limit (M = 1)', params: { modulation: 1, scheme: SCHEME.sine } },
    { label: 'Sine PWM overdriven (M = 1.1)', params: { modulation: 1.1, scheme: SCHEME.sine } },
    { label: 'Space vector at its limit (M = 1.155)', params: { modulation: SPACE_VECTOR_LIMIT, scheme: SCHEME.minMax } },
    { label: 'Third harmonic, M = 1.1', params: { modulation: 1.1, scheme: SCHEME.thirdHarmonic } },
  ],
  stops: [
    { label: 'Phase a peak', fraction: 0 },
    { label: 'Mid-sector (30°)', fraction: 1 / 12 },
    { label: 'Sector boundary (60°)', fraction: 1 / 6 },
  ],
  legend: [
    { color: GREY, label: 'Duty cube: one axis per leg, eight switch states at the corners' },
    { color: VIOLET, label: 'Zero-sequence diagonal from 000 up to 111, and every slide along it' },
    { color: SKY, label: 'Mid-plane section, where sine PWM stays' },
    { color: AMBER, label: 'Leg-duty path over one cycle and the present point' },
    { color: ROSE, label: 'Path outside the cube: a duty below 0 or above 1' },
    { color: TEAL, label: 'Active state that opens the sector, held for T₁' },
    { color: LIME, label: 'Active state that closes the sector, held for T₂' },
  ],
  explanation: 'The cube holds every combination of three leg duties, and it stands on its 000 corner so the violet diagonal, which the motor cannot see, is vertical. The top view is the familiar hexagon and the amber path always looks like the same circle there, so compare heights instead: sine PWM stays in the blue mid-plane, while the other schemes slide each point along the diagonal (the thin violet struts) to stay inside. From the bottom corner, the teal, lime and violet legs add T₁ of one active state, T₂ of the next and the 111 share of the zero time to reach the present point. Rose marks any stretch of path the inverter cannot produce.',
  limitation: 'Duties are averages over one switching period with ideal switches: no dead time, device drops, current ripple, switching harmonics or bus sag, so every scheme inside the cube looks equally good here. Past its limit a leg is held at its rail, and the delivered-voltage readout uses those clipped duties; proper overmodulation strategies, multilevel converters and the common-mode voltage at the motor neutral are not modelled.',
  readouts({ modulation, scheme: raw }, fraction = 0) {
    const scheme = toScheme(raw)
    const frame = frameAt(scheme, modulation, fraction * TAU)
    const cycle = cycleFor(scheme, modulation)
    const limit = linearLimit(scheme)
    const peak = Math.max(cycle.max, 1 - cycle.min)
    const within = cycle.max <= 1 + 1e-9 && cycle.min >= -1e-9
    const asked = Math.sqrt(3) * modulation / 2
    return [
      { label: 'Sector and dwell fractions T₁ / T₂ / T₀ at this angle', value: `Sector ${frame.sector} · ${fixed(frame.t1)} / ${fixed(frame.t2)} / ${fixed(frame.t0)}` },
      { label: 'Leg duties a / b / c at this angle', value: frame.duty.map(value => fixed(value, 4)).join(' / ') },
      { label: 'Peak leg duty over the whole cycle', value: `${fixed(peak, 4)} · ${within ? 'inside the cube' : 'outside the cube'} (limit M = ${limit.toFixed(3)})` },
      { label: 'Line-to-line fundamental delivered, whole cycle', value: within
        ? `${fixed(cycle.delivered)} V_dc · ${(100 * cycle.delivered / SIX_STEP_LINE).toFixed(1)}% of six-step`
        : `${fixed(cycle.delivered)} V_dc of ${fixed(asked)} asked · clipped` },
    ]
  },
  build({ modulation, scheme: raw }, phase): SpatialFrame {
    const scheme = toScheme(raw)
    const frame = frameAt(scheme, modulation, phase)
    const cycle = cycleFor(scheme, modulation)
    const lines: SpatialLine[] = [...CUBE_LINES, DIAGONAL, SECTION_OUTLINE]
    for (const run of cycle.shadow) lines.push({ points: run.points.map(toWorld), color: run.inside ? AMBER : ROSE, opacity: run.inside ? 0.28 : 0.45 })
    for (const [from, to] of cycle.struts) lines.push({ points: [toWorld(from), toWorld(to)], color: VIOLET, opacity: 0.45 })
    for (const run of cycle.arcs) lines.push({ points: run.points.map(toWorld), color: run.inside ? AMBER : ROSE })

    // The dwell construction from the 000 corner: T1 of the first state, T2 of the second, then the 111 share of T0.
    const origin = SWITCH_STATES[0]
    const knee = scale(frame.first, frame.t1)
    const flat = add(knee, scale(frame.second, frame.t2))
    lines.push(
      { points: [toWorld(origin), toWorld(frame.first)], color: TEAL, opacity: 0.35 },
      { points: [toWorld(origin), toWorld(frame.second)], color: LIME, opacity: 0.35 },
      { points: [toWorld(origin), toWorld(knee)], color: TEAL },
      { points: [toWorld(knee), toWorld(flat)], color: LIME },
      { points: [toWorld(flat), toWorld(frame.duty)], color: VIOLET },
    )
    // The slide of the present point away from where sine PWM would put it.
    if (scheme !== SCHEME.sine) lines.push({ points: [toWorld(legDuties(SCHEME.sine, modulation, phase)), toWorld(frame.duty)], color: VIOLET })

    const points: SpatialPoint[] = SWITCH_STATES.map((state, i) => {
      if (i === 0 || i === 7) return { position: toWorld(state), color: VIOLET, size: 0.085 }
      if (same(state, frame.first)) return { position: toWorld(state), color: TEAL, size: 0.09 }
      if (same(state, frame.second)) return { position: toWorld(state), color: LIME, size: 0.09 }
      return { position: toWorld(state), color: GREY, size: 0.06 }
    })
    points.push(
      { position: toWorld(knee), color: TEAL, size: 0.045 },
      { position: toWorld(flat), color: LIME, size: 0.045 },
      { position: toWorld(frame.duty), color: frame.inside ? AMBER : ROSE, size: 0.095 },
    )
    return { lines, surfaces: [SECTION_SURFACE], points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'duty-cube', kind: 'scene', fraction: 1 / 12, view: 'perspective' },
  { name: 'saddle', kind: 'plate', fraction: 0 },
  { name: 'limit', kind: 'plate', params: { modulation: SPACE_VECTOR_LIMIT }, fraction: 1 / 12 },
]
