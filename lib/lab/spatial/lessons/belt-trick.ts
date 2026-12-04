import { BeltTrickDiagram } from '../../../../components/lab/spatial/diagrams/belt-trick'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  beltFrame, beltLift, boundaryCrossings, boundaryStations, buckleTurn, centreline, column, liftEndpoint,
  rotationAngle, rotationAxis, rotationVector, totalTwist,
} from '../models/belt-trick'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialParams, Vec3 } from '../types'

const VIOLET = '#b59aff', CYAN = '#55e6d0', AMBER = '#ffc46b', WHITE = '#eff8ff', ROSE = '#ff9ec4', GREY = '#9199ae', SKY = '#7dd3fc'

/** Belt length and half-width in world units. The half-width is 0.05 belt lengths. */
export const BELT_LENGTH = 3.5
export const HALF_WIDTH = 0.05
const SEGMENTS = 96
/** The belt's swing plane leans back by this angle so the camera sees both it and the loop in the ball. */
const LEAN = 40 * Math.PI / 180
const CLAMP: Vec3 = [-1.15, -0.7, 0.15]
const BALL_CENTRE: Vec3 = [1.6, 1.25, -1.4]
const BALL_RADIUS = 1

/** Belt coordinates (across, normal, along) to world directions: along is +x, across leans up and back. */
const direction = ([x, y, z]: Vec3): Vec3 => [z, x * Math.cos(LEAN) + y * Math.sin(LEAN), -x * Math.sin(LEAN) + y * Math.cos(LEAN)]
const place = (origin: Vec3, v: Vec3, scale: number): Vec3 => {
  const d = direction(v)
  return [origin[0] + scale * d[0], origin[1] + scale * d[1], origin[2] + scale * d[2]]
}
const add = (a: Vec3, b: Vec3, scale: number): Vec3 => [a[0] + scale * b[0], a[1] + scale * b[1], a[2] + scale * b[2]]

export const turnsOf = (params: SpatialParams) => params.turns === 1 ? 1 : 2
export const homotopyAt = (fraction: number) => Math.min(1, Math.max(0, fraction))
const START = 0.5
const degrees = (radians: number) => radians * 180 / Math.PI
const tidy = (value: number, digits: number) => (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits).replace('-', '−')
const signed = (value: number) => Math.abs(value) < 0.0005 ? '0.000' : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(3)}`

/** A frame drawn as a triad: an arrow along the belt, a long bar across it and a short bar along its normal. */
function triad(origin: Vec3, frame: ReturnType<typeof beltFrame>, color: string): SpatialLine[] {
  const axis = (j: number) => direction(column(frame, j))
  return [
    ...arrow(origin, add(origin, axis(2), 0.55), color),
    { points: [add(origin, axis(0), -0.34), add(origin, axis(0), 0.34)], color },
    { points: [origin, add(origin, axis(1), 0.3)], color },
  ]
}

function ball(s: number, turns: number, station: number): Pick<SpatialFrame, 'lines' | 'points'> {
  const lines: SpatialLine[] = []
  const circle = (u: Vec3, v: Vec3, radius: number, lift = 0, w: Vec3 = [0, 0, 0]): Vec3[] => Array.from({ length: 49 }, (_, i) => {
    const a = i / 48 * TAU
    return place(BALL_CENTRE, [0, 1, 2].map(k => radius * (Math.cos(a) * u[k] + Math.sin(a) * v[k]) + lift * w[k]) as Vec3, BALL_RADIUS)
  })
  const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1]
  for (const [u, v] of [[X, Y], [Y, Z], [Z, X]] as const) lines.push({ points: circle(u, v, 1), color: GREY, opacity: 0.6 })
  for (const lift of [-0.6, 0.6]) lines.push({ points: circle(Z, X, 0.8, lift, Y), color: GREY, opacity: 0.28 })
  lines.push({ points: [place(BALL_CENTRE, [0, 0, -1], BALL_RADIUS), place(BALL_CENTRE, [0, 0, 1], BALL_RADIUS)], color: GREY, opacity: 0.4 })
  const toBall = (t: number) => place(BALL_CENTRE, rotationVector(beltLift(s, t, turns)), BALL_RADIUS / Math.PI)
  const cuts = boundaryStations(s, turns), edges = [0, ...cuts, 1]
  edges.slice(0, -1).forEach((from, i) => {
    const to = edges[i + 1]
    lines.push({ points: Array.from({ length: 61 }, (_, j) => toBall(Math.min(to - (i < cuts.length ? 1e-6 : 0), Math.max(from + (i > 0 ? 1e-6 : 0), from + (to - from) * j / 60)))), color: SKY })
  })
  const points: SpatialFrame['points'] = [
    ...cuts.flatMap(t => [toBall(t - 1e-6), toBall(t + 1e-6)]).map(position => ({ position, color: SKY, size: 0.05 })),
    { position: toBall(station), color: ROSE, size: 0.06 },
  ]
  return { lines, points }
}

export const lesson: SpatialLesson = {
  slug: 'belt-trick', blogSlug: 'two-full-turns-undo-themselves', title: 'The belt trick and SO(3)', category: 'physics', accent: VIOLET,
  description: 'Deform a twisted belt with both end frames held: two full turns come out, one cannot, and the loop of frames in the rotation group shows why.',
  diagram: BeltTrickDiagram, cameraDistance: 7, inspectionStart: START,
  timelineLabel: 'Animation timeline · homotopy parameter s from 0 to 1',
  defaults: { turns: 2, station: 0.5, ball: 1 },
  controls: [
    { key: 'turns', label: 'Full turns put into the belt', min: 1, max: 2, step: 1, choices: [{ label: 'One', value: 1 }, { label: 'Two', value: 2 }] },
    { key: 'station', label: 'Marked rung, fraction of belt length', min: 0, max: 1, step: 0.01 },
    { key: 'ball', label: 'Rotation-vector ball', min: 0, max: 1, step: 1, choices: [{ label: 'Hide', value: 0 }, { label: 'Show', value: 1 }] },
  ],
  presets: [
    { label: 'Two turns: undo it', params: { turns: 2, station: 0.5, ball: 1 } },
    { label: 'One turn: stuck', params: { turns: 1, station: 1, ball: 1 } },
    { label: 'Quarter-belt rung', params: { turns: 2, station: 0.25, ball: 1 } },
    { label: 'Belt alone', params: { turns: 2, station: 0.5, ball: 0 } },
  ],
  stops: [{ label: 'Fully twisted', fraction: 0 }, { label: 'Passing around the end', fraction: START }, { label: 'Flat', fraction: 1 }],
  legend: [
    { label: 'Belt surface and rungs', color: VIOLET },
    { label: 'Belt edge A', color: CYAN },
    { label: 'Belt edge B', color: AMBER },
    { label: 'Clamp and buckle frames', color: WHITE },
    { label: 'Marked rung, in the belt and in the ball', color: ROSE },
    { label: 'Rotation-vector ball, radius π', color: GREY },
    { label: 'The belt’s frames as a path in the ball', color: SKY },
  ],
  explanation: 'The violet strip runs from a fixed clamp to a buckle, and each white triad is an arrow along the belt, a long bar across it and a short bar out of its face. The timeline is the homotopy parameter s: the buckle is carried around behind the clamp while its triad stays parallel to the clamp’s. Count twists where the cyan and amber edges swap sides. The grey ball holds every rotation as a vector of length up to π, and the blue curve is the belt read as a path of rotations, which shrinks to the centre for two turns.',
  limitation: 'A kinematic homotopy of an inextensible framed curve, with no elasticity, thickness, gravity or contact forces. The belt is drawn in the gauge that conjugates each loop by a rotation of 3πs/2 about the normal axis, which keeps this strip from passing through itself. The ungauged family crosses itself near s = 0.30. In the one-turn setting the same formula is applied with half the angle, and the buckle is forced to turn. The spinor sign is cited from neutron interferometry, not derived from the belt.',
  readouts(params, fraction = START) {
    const turns = turnsOf(params), s = homotopyAt(fraction)
    const rung = beltLift(s, params.station, turns), axis = rotationAxis(rung)
    const crossings = boundaryCrossings(s, turns)
    const count = crossings.closed ? `${crossings.count} (${crossings.count % 2 ? 'odd' : 'even'})${crossings.grazing ? ' · grazing at 180°' : ''}` : `${crossings.count} · open path`
    return [
      { label: 'Twist left in the belt (this frame)', value: `${tidy(totalTwist(s, turns), 3)} turns` },
      { label: 'Marked rung against the clamp frame', value: axis ? `${degrees(rotationAngle(rung)).toFixed(1)}° about (${axis.map(v => tidy(v, 2)).join(', ')})` : '0.0° (same frame)' },
      { label: 'Crossings of the ball boundary (this frame)', value: count },
      { label: 'Buckle turned · lift ends at', value: `${degrees(buckleTurn(s, turns)).toFixed(1)}° · ${signed(liftEndpoint(s, turns)[0])}` },
    ]
  },
  build(params, phase) {
    const turns = turnsOf(params), s = homotopyAt(phase / TAU), station = Math.min(1, Math.max(0, params.station))
    const at = (t: number) => place(CLAMP, centreline(s, t, turns), BELT_LENGTH)
    const left: Vec3[] = [], right: Vec3[] = [], lines: SpatialLine[] = []
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, centre = at(t), across = direction(column(beltFrame(s, t, turns), 0))
      left.push(add(centre, across, -HALF_WIDTH * BELT_LENGTH))
      right.push(add(centre, across, HALF_WIDTH * BELT_LENGTH))
      if (i % 4 === 0) lines.push({ points: [left[i], right[i]], color: VIOLET, opacity: 0.55 })
    }
    const indices: number[] = []
    for (let i = 0; i < SEGMENTS; i++) indices.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2)
    lines.push({ points: left, color: CYAN }, { points: right, color: AMBER })
    lines.push(...triad(at(0), beltFrame(s, 0, turns), WHITE), ...triad(at(1), beltFrame(s, 1, turns), WHITE))
    const marked = at(station), markedFrame = beltFrame(s, station, turns)
    lines.push(
      { points: [add(marked, direction(column(markedFrame, 0)), -0.3), add(marked, direction(column(markedFrame, 0)), 0.3)], color: ROSE },
      { points: [marked, add(marked, direction(column(markedFrame, 1)), 0.3)], color: ROSE },
    )
    const points: SpatialFrame['points'] = [
      { position: at(0), color: WHITE, size: 0.075 }, { position: at(1), color: WHITE, size: 0.075 }, { position: marked, color: ROSE, size: 0.06 },
    ]
    if (params.ball >= 0.5) {
      const extra = ball(s, turns, station)
      lines.push(...extra.lines)
      points.push(...(extra.points ?? []))
    }
    return { lines, surfaces: [{ vertices: left.flatMap((p, i) => [p, right[i]]), indices, color: VIOLET, opacity: 0.34 }], points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'belt-halfway', kind: 'scene', fraction: 0.5 },
  { name: 'two-turns', kind: 'plate', fraction: 0.25 },
  { name: 'one-turn', kind: 'plate', params: { turns: 1, station: 1 }, fraction: 0.25 },
]
