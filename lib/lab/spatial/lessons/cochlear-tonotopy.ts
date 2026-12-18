import { CochlearTonotopyDiagram } from '../../../../components/lab/spatial/diagrams/cochlear-tonotopy'
import { arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  COIL_BASE_RADIUS_MM, COIL_RISE_MM, DAMPING_RATIO, MEMBRANE_LENGTH_MM, OCTAVE_TICK_SEMITONES,
  coilPoint, displacementAt, distanceFromBaseMm, frequencyOfSemitone, hertzPerMm, membraneWidthMm,
  mmPerOctaveAt, noteName, placeOfFrequency, separationMm, travellingWave,
  type TravellingWave,
} from '../models/cochlear-tonotopy'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const LIME = '#a3e635'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

const START = 0 // pressure peak at the base; at the defaults a crest then stands on each envelope maximum

/**
 * Right-handed world frame: +x to the right, +y up, +z toward the default camera.
 *
 * Coiled view. The coil's axis (the modiolus) is the +y axis and the apex is up. The base of the
 * membrane, where sound enters, is the lowest and outermost point; the ribbon winds 2.5 turns
 * inward and upward to the apex. The ribbon's width is radial, and membrane displacement is drawn
 * along +y. Lengths along the ribbon are true to scale (COIL_SCALE world units per mm) and so is
 * its width. The winding sense is a drawing choice: a left and a right ear are mirror images.
 *
 * Unrolled view. The same 35 mm is laid straight along x, base at x = −FLAT_HALF and apex at
 * x = +FLAT_HALF, width along z, displacement along +y. Here the width is exaggerated relative
 * to the length so the taper stays visible.
 *
 * In both views displacement is exaggerated beyond any physical scale and each wave is scaled to
 * its own crest.
 */
const COIL_SCALE = 2.75 / COIL_BASE_RADIUS_MM // world units per mm in the coiled view
const COIL_START_ANGLE = -0.05 * Math.PI // turns the places of the default tones toward the camera
const COIL_WAVE_HEIGHT = 0.42
const FLAT_HALF = 2.7
const FLAT_WIDTH_SCALE = 1.5 // world units per mm of membrane width in the unrolled view
const FLAT_WAVE_HEIGHT = 0.85
const SAMPLES = 281
const ENVELOPE_FLOOR = 0.08 // the long basal tail below 8% of the crest is not drawn

const isFlat = (params: SpatialParams) => params.view >= 0.5

/** Centre of the membrane at arc-length fraction u from the base, and the unit vector across its width. */
export function membranePoint(u: number, flat: boolean): { centre: Vec3; across: Vec3; half: number } {
  if (flat) {
    return {
      centre: [-FLAT_HALF + 2 * FLAT_HALF * u, 0, 0],
      across: [0, 0, 1],
      half: 0.5 * membraneWidthMm(u) * FLAT_WIDTH_SCALE,
    }
  }
  const { radiusMm, angle, riseMm } = coilPoint(u)
  const phi = COIL_START_ANGLE + angle
  const r = radiusMm * COIL_SCALE
  return {
    centre: [r * Math.cos(phi), (riseMm - COIL_RISE_MM / 2) * COIL_SCALE, r * Math.sin(phi)],
    across: [Math.cos(phi), 0, Math.sin(phi)],
    half: 0.5 * membraneWidthMm(u) * COIL_SCALE,
  }
}

const offset = (p: Vec3, dir: Vec3, s: number, lift = 0): Vec3 => [p[0] + dir[0] * s, p[1] + dir[1] * s + lift, p[2] + dir[2] * s]

type StaticScene = { lines: SpatialLine[]; surface: SpatialSurface; points: SpatialPoint[]; centres: Vec3[] }
const staticCache = new Map<boolean, StaticScene>()

/** Ribbon, octave ticks and the grey reference geometry: fixed for each view. */
function staticScene(flat: boolean): StaticScene {
  const hit = staticCache.get(flat)
  if (hit) return hit

  const lines: SpatialLine[] = []
  const points: SpatialPoint[] = []
  const centres: Vec3[] = []
  const inner: Vec3[] = []
  const outer: Vec3[] = []
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < SAMPLES; i++) {
    const { centre, across, half } = membranePoint(i / (SAMPLES - 1), flat)
    const a = offset(centre, across, -half)
    const b = offset(centre, across, half)
    centres.push(centre)
    inner.push(a)
    outer.push(b)
    vertices.push(a, b)
    if (i > 0) {
      const k = 2 * i
      indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  lines.push({ points: inner, color: LIME, opacity: 0.9 }, { points: outer, color: LIME, opacity: 0.9 })

  // Octave ticks: every A from A0 to A9, drawn across the ribbon a little wider than it is.
  for (const n of OCTAVE_TICK_SEMITONES) {
    const u = 1 - placeOfFrequency(frequencyOfSemitone(n))
    const { centre, across, half } = membranePoint(u, flat)
    const reach = half + (flat ? 0.12 : 0.07)
    lines.push({ points: [offset(centre, across, -reach), offset(centre, across, reach)], color: WHITE, opacity: 0.95 })
  }

  const base = membranePoint(0, flat)
  points.push({ position: base.centre, color: GREY, size: 0.07 })
  if (flat) {
    // Millimetre scale under the ribbon, a tick every 5 mm from the base.
    const y = -1.15
    const z = 0.55
    lines.push({ points: [[-FLAT_HALF, y, z], [FLAT_HALF, y, z]], color: GREY, opacity: 0.6 })
    for (let mm = 0; mm <= MEMBRANE_LENGTH_MM; mm += 5) {
      const x = -FLAT_HALF + (2 * FLAT_HALF * mm) / MEMBRANE_LENGTH_MM
      const tall = mm % 10 === 0 ? 0.16 : 0.09
      lines.push({ points: [[x, y, z], [x, y + tall, z]], color: GREY, opacity: 0.6 })
    }
    for (const seg of arrow([-FLAT_HALF, 1.25, 0], [-FLAT_HALF + 1.1, 1.25, 0], GREY)) lines.push({ ...seg, opacity: 0.7 })
  } else {
    // The coil's axis, and an arrow beside the base showing the direction the wave travels.
    lines.push({ points: [[0, -1.45, 0], [0, 1.75, 0]], color: GREY, opacity: 0.45 })
    const from = membranePoint(0.012, false)
    const to = membranePoint(0.075, false)
    for (const seg of arrow(offset(from.centre, from.across, 0.2), offset(to.centre, to.across, 0.2), GREY)) {
      lines.push({ ...seg, opacity: 0.7 })
    }
  }

  const scene: StaticScene = { lines, surface: { vertices, indices, color: LIME, opacity: 0.16 }, points, centres }
  staticCache.set(flat, scene)
  return scene
}

/** One tone's envelope curtain, instantaneous wave and place pin. */
function toneGeometry(wave: TravellingWave, phase: number, color: string, flat: boolean, centres: Vec3[]) {
  const lines: SpatialLine[] = []
  const surfaces: SpatialSurface[] = []
  const points: SpatialPoint[] = []
  const height = flat ? FLAT_WAVE_HEIGHT : COIL_WAVE_HEIGHT
  const cos = Math.cos(phase)
  const sin = Math.sin(phase)

  const upper: Vec3[] = []
  const lower: Vec3[] = []
  const live: Vec3[] = []
  for (let i = 0; i < SAMPLES; i++) {
    const u = i / (SAMPLES - 1)
    const sample = displacementAt(wave, u * MEMBRANE_LENGTH_MM)
    if (sample.envelope < ENVELOPE_FLOOR) continue
    const centre = centres[i]
    upper.push([centre[0], centre[1] + height * sample.envelope, centre[2]])
    lower.push([centre[0], centre[1] - height * sample.envelope, centre[2]])
    live.push([centre[0], centre[1] + height * (sample.real * cos - sample.imag * sin), centre[2]])
  }
  if (upper.length >= 2) {
    const vertices: Vec3[] = []
    const indices: number[] = []
    for (let i = 0; i < upper.length; i++) {
      vertices.push(lower[i], upper[i])
      if (i > 0) {
        const k = 2 * i
        indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
    }
    surfaces.push({ vertices, indices, color, opacity: 0.16 })
    lines.push({ points: upper, color, opacity: 0.5 }, { points: lower, color, opacity: 0.5 })
    lines.push({ points: live, color, opacity: 1 })
  }

  // Pin at the Greenwood place of the tone: the resonant place of the model.
  const place = membranePoint(wave.placeMm / MEMBRANE_LENGTH_MM, flat).centre
  const top: Vec3 = [place[0], place[1] + height * 1.3, place[2]]
  lines.push({ points: [place, top], color, opacity: 0.95 })
  points.push({ position: place, color, size: 0.075 }, { position: top, color, size: 0.05 })
  return { lines, surfaces, points }
}

const tones = (params: SpatialParams) => {
  const pitch = Math.round(params.pitch)
  const interval = Math.round(params.interval)
  const f1 = frequencyOfSemitone(pitch)
  const f2 = frequencyOfSemitone(pitch + interval)
  return { pitch, interval, f1, f2, name1: noteName(pitch), name2: noteName(pitch + interval) }
}

export const lesson: SpatialLesson = {
  slug: 'cochlear-tonotopy',
  blogSlug: 'the-inner-ear-unrolls-pitch-along-a-spiral',
  title: 'Cochlear place map and travelling wave',
  category: 'biology',
  description: 'Lay two tones on a 35 mm basilar membrane, coiled or unrolled, and read where the Greenwood map places each one and how far apart they land.',
  accent: LIME,
  diagram: CochlearTonotopyDiagram,
  cameraDistance: 8,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · phase of each tone across one of its own periods',
  defaults: { pitch: 0, interval: 12, view: 0 },
  controls: [
    { key: 'pitch', label: 'Tone 1 pitch, semitones from A4 (440 Hz)', min: -48, max: 39, step: 1, unit: 'st' },
    { key: 'interval', label: 'Tone 2 interval above tone 1', min: 1, max: 24, step: 1, unit: 'st' },
    {
      key: 'view',
      label: 'Membrane',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Coiled (2.5 turns)', value: 0 },
        { label: 'Unrolled (35 mm)', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Concert A and its octave (440, 880 Hz)', params: { pitch: 0, interval: 12, view: 0 } },
    { label: 'Lowest piano octave, unrolled (A0 to A1)', params: { pitch: -48, interval: 12, view: 1 } },
    { label: 'Top piano key and two octaves up (C8 to C10)', params: { pitch: 39, interval: 24, view: 1 } },
    { label: 'One semitone at 20 mm (D6, D♯6)', params: { pitch: 17, interval: 1, view: 1 } },
  ],
  stops: [
    { label: 'Pressure peak at the base', fraction: START },
    { label: 'Quarter period', fraction: 0.25 },
    { label: 'Half period', fraction: 0.5 },
    { label: 'Three quarters', fraction: 0.75 },
  ],
  legend: [
    { color: LIME, label: 'Basilar membrane, narrow at the base and wide at the apex' },
    { color: AMBER, label: 'Tone 1: passive travelling wave, its envelope and a pin at its Greenwood place' },
    { color: CYAN, label: 'Tone 2: the same for the higher tone' },
    { color: WHITE, label: 'Octave ticks at every A, from A0 (27.5 Hz) near the apex to A9 (14.08 kHz) near the base' },
    { color: GREY, label: 'Base-end bead, direction of travel, and the coil axis or millimetre scale' },
  ],
  explanation: 'The lime ribbon is 35 mm of basilar membrane. Sound enters at the grey bead, the base, and a wave runs along the ribbon toward the apex. Each pin stands at the place Greenwood\'s map assigns to its tone: 440 Hz sits 25.85 mm from the base, and the octave above it lands 4.06 mm nearer the base. Each translucent curtain is the envelope of that tone\'s travelling wave, and the bright line inside it is the wave at one instant. White ticks mark every A: they are 4.94 mm apart beside the base and close up to 1.07 mm at the apex. Switch to the unrolled membrane to read the spacing as a ruler.',
  limitation: `Places come from Greenwood's empirical human fit on a 35 mm membrane, and real ducts differ in length. The wave is a one-dimensional passive long-wave model with illustrative parameters (1 mm duct, 0.5 kg/m² partition, loss factor 1/Q = ${DAMPING_RATIO}) and no outer-hair-cell amplifier, so its envelope is a qualitative guide: a living ear at low sound levels is far more sharply tuned and peaks closer to the pin. Each wave is slowed to one of its own periods per loop and scaled to its own crest, displacement is exaggerated far beyond its nanometre scale, and the coil is a drawn spiral with the correct arc length, not an anatomical reconstruction.`,
  readouts(params, fraction = START) {
    const { interval, f1, f2, name1, name2 } = tones(params)
    const wave = travellingWave(f1)
    const d1 = distanceFromBaseMm(f1)
    const d2 = distanceFromBaseMm(f2)
    const cycle = ((fraction % 1) + 1) % 1
    return [
      {
        label: `Tone 1 · ${name1} · ${f1.toFixed(1)} Hz`,
        value: `place ${d1.toFixed(2)} mm from the base (x = ${placeOfFrequency(f1).toFixed(4)} from the apex)`,
      },
      {
        label: `Tone 2 · ${name2} · ${f2.toFixed(1)} Hz (+${interval} semitone${interval === 1 ? '' : 's'})`,
        value: `place ${d2.toFixed(2)} mm from the base · ${separationMm(f1, f2).toFixed(2)} mm basal of tone 1`,
      },
      {
        label: 'Map scale at tone 1',
        value: `${mmPerOctaveAt(f1).toFixed(2)} mm per octave · ${hertzPerMm(f1).toFixed(1)} Hz per mm`,
      },
      {
        label: `Passive wave of tone 1 at ${cycle.toFixed(2)} of a period`,
        value: `crest ${wave.shortfallMm.toFixed(2)} mm short of the place · ${wave.halfWidthMm.toFixed(2)} mm wide at half height`,
      },
    ]
  },
  build(params, phase) {
    const flat = isFlat(params)
    const { f1, f2 } = tones(params)
    const scene = staticScene(flat)
    const lines: SpatialLine[] = [...scene.lines]
    const surfaces: SpatialSurface[] = [scene.surface]
    const points: SpatialPoint[] = [...scene.points]
    // Tone 2 first, so tone 1 is drawn over it where the two envelopes overlap.
    for (const [frequency, color] of [[f2, CYAN], [f1, AMBER]] as const) {
      const tone = toneGeometry(travellingWave(frequency), phase, color, flat, scene.centres)
      lines.push(...tone.lines)
      surfaces.push(...tone.surfaces)
      points.push(...tone.points)
    }
    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'two-tones-on-the-coil', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'greenwood-map-and-wave-envelopes', kind: 'plate', fraction: START },
  { name: 'unrolled-octave-ruler', kind: 'scene', params: { view: 1 }, fraction: START, view: 'perspective' },
]
