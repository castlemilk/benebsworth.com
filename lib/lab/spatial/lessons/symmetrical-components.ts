import { SymmetricalComponentsDiagram } from '../../../../components/lab/spatial/diagrams/symmetrical-components'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  CYCLES,
  fixedText,
  instantaneous,
  percentText,
  phasorText,
  rotate,
  conj,
  signedText,
  spaceVector,
  symState,
  type Complex,
  type SymState,
  type Triple,
} from '../models/symmetrical-components'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const EMERALD = '#4ade80'
const CRIMSON = '#ff6b7a'
const WHITE = '#eff8ff'
const SLATE = '#8d99b2'

const PHASE_COLORS = [AMBER, CYAN, VIOLET] as const
const START = 0.625

/**
 * World frame (right-handed, x × y = z):
 *   +x  time, ωt from 0° at X_MIN to 720° at X_MAX;
 *   +y  the real axis, so the height of a curve above its lane is an instantaneous value;
 *   +z  the imaginary axis, toward the viewer in the default camera.
 * A phasor X·e^{jωt} therefore turns from +y toward +z as x increases: a forward-rotating space
 * vector is a right-handed helix about +x and a backward-rotating one is left-handed.
 * Four lanes are stacked in y: positive, negative and zero-sequence sets, then their sum.
 */
export const X_MIN = -2.86
export const X_MAX = 2.86
export const LANE_Y = { positive: 2.2, negative: 0.95, zero: -0.3, total: -1.85 } as const
/** World units per per-unit of current and of voltage. Fixed, so a control change is visible as a size change. */
export const CURRENT_SCALE = 0.115
export const VOLTAGE_SCALE = 0.58
/** The three phase waveforms of a lane are drawn on three parallel wires, a nearest the viewer. */
export const WIRE_Z = [0.1, 0, -0.1] as const
const WAVE_SEGMENTS = 96
const HELIX_SEGMENTS = 144
/** One spoke per 30° of ωt: 144 segments span 720°. */
const SPOKE_EVERY = 6

export const xOfFraction = (fraction: number) => X_MIN + (X_MAX - X_MIN) * Math.min(1, Math.max(0, fraction))
export const scaleOf = (quantity: number) => (Math.round(quantity) === 1 ? VOLTAGE_SCALE : CURRENT_SCALE)

const controlsOf = (params: Record<string, number>) => ({
  ratio: params.ratio,
  fault: params.fault,
  rf: params.rf,
  quantity: params.quantity,
})

function wave(phasor: Complex, laneY: number, wireZ: number, scale: number, color: string, opacity: number): SpatialLine {
  const points: Vec3[] = Array.from({ length: WAVE_SEGMENTS + 1 }, (_, i) => {
    const u = i / WAVE_SEGMENTS
    return [xOfFraction(u), laneY + scale * instantaneous(phasor, u * CYCLES * TAU), wireZ]
  })
  return { points, color, opacity }
}

/** Space-vector locus over the window as world points, and the helicoid between it and the lane axis. */
function helix(vectorAt: (theta: number) => Complex, laneY: number, scale: number): Vec3[] {
  return Array.from({ length: HELIX_SEGMENTS + 1 }, (_, i) => {
    const u = i / HELIX_SEGMENTS
    const [re, im] = vectorAt(u * CYCLES * TAU)
    return [xOfFraction(u), laneY + scale * re, scale * im]
  })
}

function helicoid(curve: Vec3[], laneY: number, color: string, opacity: number): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (const point of curve) vertices.push([point[0], laneY, 0], point)
  for (let i = 0; i < curve.length - 1; i++) {
    const a = 2 * i
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  return { vertices, indices, color, opacity }
}

function faultCurrentText(state: SymState): string {
  const [ia, ib, ic] = state.phaseCurrents.map(value => fixedText(value))
  const multiple = `${fixedText(state.faultCurrent / state.threePhaseCurrent)} × three-phase`
  if (state.kind === 0) return `|I_a| = ${ia} pu, all returning through earth · ${multiple}`
  if (state.kind === 1) return `|I_b| = |I_c| = ${ib} pu · no earth current · ${multiple}`
  if (state.kind === 2) return `|I_b| = ${ib} pu · |I_c| = ${ic} pu · earth 3|I₀| = ${fixedText(state.earthCurrent)} pu · ${multiple}`
  return `|I_a| = |I_b| = |I_c| = ${ia} pu · no earth current · ${multiple}`
}

export const lesson: SpatialLesson = {
  slug: 'symmetrical-components',
  blogSlug: 'any-unbalanced-three-phase-fault-is-three-balanced-sets',
  title: 'Symmetrical components of a fault',
  category: 'engineering',
  description:
    'Split a fault into positive, negative and zero-sequence sets and watch three balanced sets of waveforms add up to one loaded phase.',
  accent: AMBER,
  diagram: SymmetricalComponentsDiagram,
  cameraDistance: 9.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · two supply cycles, ωt from 0° to 720° (40 ms at 50 Hz)',
  defaults: { ratio: 0.5, fault: 0, rf: 0, quantity: 0 },
  controls: [
    { key: 'ratio', label: 'Zero-sequence ratio X₀/X₁', min: 0.25, max: 6, step: 0.25 },
    {
      key: 'fault',
      label: 'Fault type',
      min: 0,
      max: 3,
      step: 1,
      choices: [
        { label: 'Line-to-ground (a–g)', value: 0 },
        { label: 'Line-to-line (b–c)', value: 1 },
        { label: 'Double line-to-ground (b–c–g)', value: 2 },
        { label: 'Three-phase', value: 3 },
      ],
    },
    { key: 'rf', label: 'Fault resistance R_f', min: 0, max: 0.3, step: 0.05, unit: 'pu' },
    {
      key: 'quantity',
      label: 'Quantity shown',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Currents into the fault', value: 0 },
        { label: 'Voltages at the fault point', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Line-to-ground near a source (6.00 pu)', params: { ratio: 0.5, fault: 0, rf: 0, quantity: 0 } },
    { label: 'Line-to-line (4.33 pu, no zero sequence)', params: { ratio: 0.5, fault: 1, rf: 0, quantity: 0 } },
    { label: 'Line-to-ground on a line (healthy phases 1.249 pu)', params: { ratio: 3, fault: 0, rf: 0, quantity: 1 } },
    { label: 'Double line-to-ground (7.50 pu through earth)', params: { ratio: 0.5, fault: 2, rf: 0, quantity: 0 } },
  ],
  stops: [
    { label: 'Start of the window (ωt = 0°)', fraction: 0 },
    { label: 'One full cycle (ωt = 360°, 20 ms)', fraction: 0.5 },
    { label: 'Quarter cycle later (ωt = 450°, 25 ms)', fraction: START },
    { label: 'Three quarters later (ωt = 630°, 35 ms)', fraction: 0.875 },
  ],
  legend: [
    { color: AMBER, label: 'Phase a waveform (the faulted phase of a line-to-ground fault)' },
    { color: CYAN, label: 'Phase b waveform' },
    { color: VIOLET, label: 'Phase c waveform' },
    { color: EMERALD, label: 'Positive-sequence set, top lane: order a-b-c, space vector turning forward' },
    { color: CRIMSON, label: 'Negative-sequence set, second lane: order a-c-b, space vector turning backward' },
    { color: SLATE, label: 'Zero-sequence set, third lane: three phases in step, and the reference level below' },
    { color: WHITE, label: 'The fault itself, bottom lane: the sum of the three sets, its space vector and the time cursor' },
  ],
  explanation:
    'Time runs left to right over two supply cycles and height is instantaneous value in per unit. The top three lanes hold the positive, negative and zero-sequence sets as amber, cyan and violet waveforms for phases a, b and c, and the bottom lane is their sum: the quantity a relay actually measures. For the default line-to-ground fault the three sets are equal, 2.00 pu each, yet they add to 6.00 pu on phase a and to nothing on phases b and c. The coil around each lane is that set’s space vector, the rotating field it would drive in a machine: a right-handed helix for the positive set, a left-handed one for the negative set, none for the zero set, and a flattened ellipse for the sum. The slate lines in the bottom lane mark a bolted three-phase fault, 5.00 pu, or the prefault voltage, 1.00 pu.',
  limitation:
    'The network is a single Thévenin source of 1.00 pu behind purely reactive sequence impedances X₁ = X₂ = 0.20 pu and X₀ = (X₀/X₁) × 0.20 pu, with a resistive fault path. It is the sinusoidal steady state only: there is no decaying DC offset, no change from subtransient to synchronous reactance, no load current and no line charging. Currents are drawn at 0.115 world units per per-unit and voltages at 0.58, and the three phase waveforms of a lane are spread 0.1 units apart in depth so that coincident curves stay visible.',
  readouts(params, fraction = START) {
    const state = symState(controlsOf(params), fraction)
    const letter = state.quantity === 0 ? 'I' : 'V'
    const digits = state.quantity === 0 ? 2 : 3
    const [x0, x1, x2] = state.seq
    const mags = state.phase.map(phasor => fixedText(Math.hypot(phasor[0], phasor[1]), digits))
    // Voltages carry three decimals everywhere, so the cursor sum reads +0.693 +0.173 0.000 = +0.866
    // and not the two-decimal +0.69 +0.17 0.00 = +0.87, which does not add up on the page.
    const sumRow = (index: 0 | 1 | 2) =>
      `${'abc'[index]} ${signedText(state.instants.positive[index], digits)} ${signedText(state.instants.negative[index], digits)} ${signedText(state.instants.zero[index], digits)} = ${signedText(state.instants.total[index], digits)}`
    return [
      {
        label: `Fault current against a bolted three-phase fault (${fixedText(state.threePhaseCurrent)} pu)`,
        value: faultCurrentText(state),
      },
      {
        label: state.quantity === 0
          ? 'Sequence currents into the fault (positive · negative · zero)'
          : 'Sequence voltages at the fault point (positive · negative · zero)',
        value: `${letter}₁ = ${phasorText(x1, digits)} · ${letter}₂ = ${phasorText(x2, digits)} · ${letter}₀ = ${phasorText(x0, digits)} pu`,
      },
      {
        label: 'Unbalance factors and phase magnitudes',
        value: `|${letter}₂|/|${letter}₁| = ${percentText(state.negativeFactor)} · |${letter}₀|/|${letter}₁| = ${percentText(state.zeroFactor)} · a ${mags[0]} · b ${mags[1]} · c ${mags[2]} pu`,
      },
      {
        label: 'Cursor instant: positive + negative + zero = total',
        value: `ωt = ${fixedText(state.thetaDeg, 0)}° · ${sumRow(0)} · ${sumRow(1)} · ${sumRow(2)} pu`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = symState(controlsOf(params), fraction)
    const scale = scaleOf(state.quantity)
    const xc = xOfFraction(fraction)

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Lane axes, coloured by set, and the reference level in the bottom lane.
    const rail = (y: number, color: string, opacity: number): SpatialLine => ({
      points: [[X_MIN - 0.14, y, 0], [X_MAX + 0.14, y, 0]],
      color,
      opacity,
    })
    lines.push(
      rail(LANE_Y.positive, EMERALD, 0.55),
      rail(LANE_Y.negative, CRIMSON, 0.55),
      rail(LANE_Y.zero, SLATE, 0.7),
      rail(LANE_Y.total, WHITE, 0.45),
    )
    const reference = (state.quantity === 0 ? state.threePhaseCurrent : 1) * scale
    for (const sign of [1, -1]) {
      lines.push({
        points: [[X_MIN, LANE_Y.total + sign * reference, 0], [X_MAX, LANE_Y.total + sign * reference, 0]],
        color: SLATE,
        opacity: 0.42,
      })
    }

    // 2. Space-vector coils: forward for the positive set, backward for the negative set, their sum below.
    //    Each coil is a helicoid from its lane axis, with a spoke every 30° so the handedness reads.
    const [, x1, x2] = state.seq
    const coils: [Vec3[], number, string, number, number][] = [
      [helix(theta => rotate(x1, theta), LANE_Y.positive, scale), LANE_Y.positive, EMERALD, 0.85, 0.16],
      [helix(theta => rotate(conj(x2), -theta), LANE_Y.negative, scale), LANE_Y.negative, CRIMSON, 0.85, 0.16],
      [helix(theta => spaceVector(state.seq, theta), LANE_Y.total, scale), LANE_Y.total, WHITE, 0.6, 0.1],
    ]
    for (const [curve, laneY, color, opacity, fill] of coils) {
      surfaces.push(helicoid(curve, laneY, color, fill))
      lines.push({ points: curve, color, opacity })
      for (let i = 0; i < curve.length; i += SPOKE_EVERY) {
        lines.push({ points: [[curve[i][0], laneY, 0], curve[i]], color, opacity: 0.3 })
      }
    }

    // 3. The three waveforms of every lane, drawn over the coils.
    const lanes: [Triple, number][] = [
      [state.sets.positive, LANE_Y.positive],
      [state.sets.negative, LANE_Y.negative],
      [state.sets.zero, LANE_Y.zero],
      [state.phase, LANE_Y.total],
    ]
    for (const [triple, laneY] of lanes) {
      // Phase c first and phase a last, so the nearest wire is drawn on top.
      for (const k of [2, 1, 0]) lines.push(wave(triple[k], laneY, WIRE_Z[k], scale, PHASE_COLORS[k], 0.95))
    }

    // 4. The time cursor: one instant read down through all four lanes.
    lines.push({ points: [[xc, LANE_Y.total - 0.95, 0], [xc, LANE_Y.positive + 0.65, 0]], color: WHITE, opacity: 0.7 })
    const tip = (vector: Complex, laneY: number): Vec3 => [xc, laneY + scale * vector[0], scale * vector[1]]
    lines.push(
      ...arrow([xc, LANE_Y.positive, 0], tip(state.vector.positive, LANE_Y.positive), EMERALD),
      ...arrow([xc, LANE_Y.negative, 0], tip(state.vector.negative, LANE_Y.negative), CRIMSON),
      ...arrow([xc, LANE_Y.total, 0], tip(state.vector.total, LANE_Y.total), WHITE),
    )
    const instants = [state.instants.positive, state.instants.negative, state.instants.zero, state.instants.total]
    lanes.forEach(([, laneY], lane) => {
      for (const k of [2, 1, 0]) {
        points.push({ position: [xc, laneY + scale * instants[lane][k], WIRE_Z[k]], color: PHASE_COLORS[k], size: 0.055 })
      }
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'three-equal-sets-one-loaded-phase', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'line-to-line-phasor-sum', kind: 'plate', params: { fault: 1 }, fraction: 0.5 },
  { name: 'healthy-phase-voltage-rise', kind: 'scene', params: { ratio: 3, quantity: 1 }, fraction: START, view: 'front' },
]
