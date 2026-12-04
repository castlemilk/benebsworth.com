import { IntermediateAxisDiagram, formatAngle } from '../../../../components/lab/spatial/diagrams/intermediate-axis'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  RUN_STEPS, coneBounds, growthPerTurn, growthRate, initialMomentum, polhode, rotate, sampleAt, separatrixDirections, study,
  tHandleCentreOffset, type SpinAxis, type Study,
} from '../models/intermediate-axis'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const WHITE = '#eff8ff', TEAL = '#7edecf', AMBER = '#ffc46b', SKY = '#7dd3fc', VIOLET = '#b59aff', ROSE = '#ff9ec4', GREY = '#9199ae'
const AXIS_COLOUR = [TEAL, AMBER, SKY]
const DEG = 180 / Math.PI

/** World layout: the tumbling handle on the left (lab frame), the momentum sphere on the right (body frame). */
const BODY: Vec3 = [-1.5, 0, 0.75]
const GLOBE: Vec3 = [1.5, 0, -0.75]
const HALF_BAR = 1
const BAR_WIDTH = 0.07
const AXIS_LENGTH = 1.3
const MOMENTUM_LENGTH = 1.75
const GLOBE_RADIUS = 1.25
const TRAIL_STRIDE = 5

const START = 0.25
const axisOf = (params: SpatialParams) => Math.min(3, Math.max(1, Math.round(params.axis))) as SpinAxis
const studyOf = (params: SpatialParams) => study(params.stem, params.tilt, axisOf(params))
const shift = (origin: Vec3, v: Vec3, scale = 1): Vec3 => [origin[0] + scale * v[0], origin[1] + scale * v[1], origin[2] + scale * v[2]]
const circle = (count: number, fn: (angle: number) => Vec3) => Array.from({ length: count + 1 }, (_, i) => fn(TAU * i / count))

/** Corners of an axis-aligned box in body coordinates; bit 0, 1, 2 of the index picks +x, +y, +z. */
const boxCorners = (centre: Vec3, half: Vec3): Vec3[] => Array.from({ length: 8 }, (_, i) =>
  [centre[0] + (i & 1 ? half[0] : -half[0]), centre[1] + (i & 2 ? half[1] : -half[1]), centre[2] + (i & 4 ? half[2] : -half[2])] as Vec3)
const BOX_OUTLINES = [[0, 1, 3, 2, 0, 4, 5, 7, 6, 4], [1, 5], [3, 7], [2, 6]]
const BOX_FACES = [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5]

/** The translucent momentum sphere never changes, so its mesh is built once. */
const globeSurface: SpatialSurface = (() => {
  const rows = 12, columns = 24
  const vertices: Vec3[] = [], indices: number[] = []
  for (let i = 0; i <= rows; i++) for (let j = 0; j < columns; j++) {
    const polar = Math.PI * i / rows, azimuth = TAU * j / columns
    vertices.push(shift(GLOBE, [Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)], GLOBE_RADIUS))
    if (i < rows) {
      const a = i * columns + j, b = i * columns + (j + 1) % columns
      indices.push(a, b, a + columns, b, b + columns, a + columns)
    }
  }
  return { vertices, indices, color: GREY, opacity: 0.1 }
})()

type Stage = { lines: SpatialLine[]; points: SpatialPoint[]; trail: Vec3[]; bars: Vec3[] }
const stages = new Map<string, Stage>()

/** Everything that depends on the controls but not on the timeline. */
function stageOf(params: SpatialParams, state: Study): Stage {
  const key = `${params.stem}|${params.tilt}|${state.axis}`
  const cached = stages.get(key)
  if (cached) return cached
  const { moments, axis, tilt, run } = state
  const onGlobe = (v: Vec3, lift = 1) => shift(GLOBE, v, GLOBE_RADIUS * lift)
  const lines: SpatialLine[] = []
  // Neighbouring polhodes: two loops around each end of e1 and of e3.
  for (const sign of [1, -1]) for (const degrees of [30, 60]) {
    const c = sign * Math.cos(degrees / DEG), s = Math.sin(degrees / DEG)
    lines.push({ points: polhode(moments, [c, s, 0], 72).map(v => onGlobe(v)), color: GREY, opacity: 0.42 })
    lines.push({ points: polhode(moments, [0, s, c], 72).map(v => onGlobe(v)), color: GREY, opacity: 0.42 })
  }
  for (const d of separatrixDirections(moments)) {
    lines.push({ points: circle(96, angle => onGlobe([Math.sin(angle) * d[0], Math.cos(angle), Math.sin(angle) * d[2]], 1.002)), color: ROSE, opacity: 0.95 })
  }
  lines.push({ points: polhode(moments, initialMomentum(axis, tilt), 192).map(v => onGlobe(v, 1.004)), color: VIOLET })
  const points: SpatialPoint[] = []
  for (let k = 0; k < 3; k++) {
    const e: Vec3 = [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0]
    lines.push({ points: [onGlobe(e, -1.16), onGlobe(e, 1.16)], color: AXIS_COLOUR[k], opacity: 0.6 })
    points.push({ position: onGlobe(e), color: AXIS_COLOUR[k], size: 0.07 }, { position: onGlobe(e, -1), color: AXIS_COLOUR[k], size: 0.045 })
  }
  // Lab frame: the fixed line of L and the plane perpendicular to it.
  lines.push({ points: [shift(BODY, [0, -MOMENTUM_LENGTH, 0]), BODY], color: VIOLET, opacity: 0.45 })
  lines.push(...arrow(BODY, shift(BODY, [0, MOMENTUM_LENGTH, 0]), VIOLET))
  lines.push({ points: circle(72, angle => shift(BODY, [Math.cos(angle), 0, Math.sin(angle)], AXIS_LENGTH)), color: GREY, opacity: 0.4 })
  const spun: Vec3 = [axis === 1 ? 1 : 0, axis === 2 ? 1 : 0, axis === 3 ? 1 : 0]
  const trail: Vec3[] = []
  for (let i = 0; i <= run.steps; i += TRAIL_STRIDE) trail.push(shift(BODY, rotate(run.attitude, spun, 4 * i), AXIS_LENGTH))
  // Thin-rod T-handle about its centre of mass: crossbar along e1, stem along −e2.
  const offset = tHandleCentreOffset(params.stem) * HALF_BAR, stem = params.stem * HALF_BAR
  const bars = [
    ...boxCorners([0, offset, 0], [HALF_BAR, BAR_WIDTH, BAR_WIDTH]),
    ...boxCorners([0, offset - BAR_WIDTH - (stem - BAR_WIDTH) / 2, 0], [BAR_WIDTH, (stem - BAR_WIDTH) / 2, BAR_WIDTH]),
  ]
  const made = { lines, points, trail, bars }
  if (stages.size > 48) stages.clear()
  stages.set(key, made)
  return made
}

const AXIS_WORD = ['smallest', 'intermediate', 'largest']

export const lesson: SpatialLesson = {
  slug: 'intermediate-axis', blogSlug: 'a-spinning-wingnut-flips-with-no-torque', title: 'Intermediate-axis instability', category: 'physics',
  description: 'Spin a free T-handle about each principal axis and watch the middle one turn itself over, with the same motion drawn on the body-frame momentum sphere.',
  accent: VIOLET, diagram: IntermediateAxisDiagram, cameraDistance: 8.6, inspectionStart: START,
  timelineLabel: 'Animation timeline · one full flip cycle, in turns of the handle',
  defaults: { stem: 1, tilt: 1, axis: 2 },
  controls: [
    { key: 'axis', label: 'Spin about the axis of', min: 1, max: 3, step: 1, choices: [{ label: 'Smallest moment', value: 1 }, { label: 'Intermediate moment', value: 2 }, { label: 'Largest moment', value: 3 }] },
    { key: 'tilt', label: 'Initial tilt of that axis off L', min: 0.01, max: 10, step: 0.01, choices: [{ label: '0.01°', value: 0.01 }, { label: '0.1°', value: 0.1 }, { label: '1°', value: 1 }, { label: '10°', value: 10 }] },
    { key: 'stem', label: 'Stem length ÷ half the crossbar', min: 0.4, max: 1.4, step: 0.05 },
  ],
  presets: [
    { label: 'T-handle, 1° off the middle axis', params: { stem: 1, tilt: 1, axis: 2 } },
    { label: 'Same spin on the long axis', params: { stem: 1, tilt: 1, axis: 1 } },
    { label: 'Released 100× straighter', params: { stem: 1, tilt: 0.01, axis: 2 } },
    { label: 'Nearly symmetric handle', params: { stem: 1.4, tilt: 1, axis: 2 } },
  ],
  stops: [{ label: 'Upright', fraction: 0 }, { label: 'Mid-flip', fraction: START }, { label: 'Inverted', fraction: 0.5 }, { label: 'Flipping back', fraction: 0.75 }],
  legend: [
    { label: 'T-handle in the lab frame (left)', color: WHITE },
    { label: 'e₁ · smallest moment, along the crossbar', color: TEAL },
    { label: 'e₂ · intermediate moment, along the stem', color: AMBER },
    { label: 'e₃ · largest moment, normal to the T', color: SKY },
    { label: 'Angular momentum L and its polhode', color: VIOLET },
    { label: 'Separatrix through ±e₂', color: ROSE },
    { label: 'Momentum sphere in the body frame (right) and other polhodes', color: GREY },
  ],
  explanation: 'On the left a free T-handle tumbles about its centre of mass while its angular momentum L (violet) stays fixed in space; the spun axis leaves a trail in its own colour. On the right is the same motion seen from the handle: the three principal axes hold still and the tip of L slides along a polhode, a curve of constant energy on the sphere of constant |L|. Closed loops surround e₁ and e₃, but the rose separatrix crosses itself at e₂, so a path that starts beside e₂ is carried to −e₂ and back. Use the top view to look straight down that crossing.',
  limitation: 'A rigid body with no torque and no internal friction. The handle is two thin uniform rods, drawn with some thickness so you can see them, which fixes I₃ = I₁ + I₂. Time is counted in turns at the spin rate Ω = L/I of the spun axis, and the timeline always spans one flip cycle of the intermediate-axis run, so it stretches as the tilt shrinks. The attitude comes from fixed-step RK4 with 2,400 steps, which holds energy and |L| to better than one part in 10⁸ here. A real spacecraft flexes and loses energy, and then only the largest-moment axis stays stable: that needs a different model.',
  readouts(params, fraction = START) {
    const state = studyOf(params)
    const { moments, axis, flipTurns, exact } = state
    const now = sampleAt(state, fraction)
    const [coneMin, coneMax] = coneBounds(moments, axis, state.tilt).map(value => value * DEG)
    const wobbleTurns = exact.period / (TAU * moments[axis - 1])
    return [
      { label: 'Moments I₁ : I₂ : I₃ of the thin-rod handle', value: moments.map(value => value.toFixed(2)).join(' : ') },
      { label: `Spin about the ${AXIS_WORD[axis - 1]} axis`, value: axis === 2
        ? `unstable: tilt grows ×${growthPerTurn(moments).toPrecision(3)} per turn (λ/Ω = ${growthRate(moments).toFixed(3)})`
        : `stable: one wobble every ${wobbleTurns.toFixed(2)} turns` },
      { label: 'Whole run · flips', value: axis === 2
        ? `one every ${flipTurns.toFixed(2)} turns, from K(k) = ${exact.K.toFixed(3)}`
        : `none: axis stays ${formatAngle(coneMin)}° to ${formatAngle(coneMax)}° from L` },
      { label: 'This frame · spun axis to L', value: `${formatAngle(now.angle * DEG)}° after ${now.turns.toFixed(2)} turns` },
    ]
  },
  build(params, phase) {
    const state = studyOf(params)
    const stage = stageOf(params, state)
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const now = sampleAt(state, fraction)
    const toLab = (v: Vec3, scale = 1) => shift(BODY, rotate(now.attitude, v), scale)
    const corners = stage.bars.map(v => toLab(v))
    const lines: SpatialLine[] = [...stage.lines]
    for (const start of [0, 8]) for (const outline of BOX_OUTLINES) lines.push({ points: outline.map(i => corners[start + i]), color: WHITE })
    const tips: Vec3[] = [toLab([1, 0, 0], AXIS_LENGTH), toLab([0, 1, 0], AXIS_LENGTH), toLab([0, 0, 1], AXIS_LENGTH)]
    tips.forEach((tip, k) => lines.push(...arrow(BODY, tip, AXIS_COLOUR[k])))
    const reached = Math.floor(fraction * RUN_STEPS / TRAIL_STRIDE)
    lines.push({ points: [...stage.trail.slice(0, reached + 1), tips[state.axis - 1]], color: AXIS_COLOUR[state.axis - 1], opacity: 0.55 })
    const marker = shift(GLOBE, now.momentum, GLOBE_RADIUS * 1.006)
    lines.push({ points: [GLOBE, marker], color: VIOLET })
    return {
      lines,
      surfaces: [globeSurface, { vertices: corners, indices: [...BOX_FACES, ...BOX_FACES.map(i => i + 8)], color: WHITE, opacity: 0.3 }],
      points: [...stage.points, { position: marker, color: VIOLET, size: 0.085 }],
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'polhodes', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'flip', kind: 'plate', fraction: START },
  { name: 'straighter', kind: 'plate', params: { tilt: 0.01 }, fraction: START },
]
