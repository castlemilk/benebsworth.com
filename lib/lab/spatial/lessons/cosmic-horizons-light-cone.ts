import { CosmicHorizonsLightConeDiagram } from '../../../../components/lab/spatial/diagrams/cosmic-horizons-light-cone'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  START_FRACTION, TIME_WINDOW_GYR, clipRuns, horizonState, profileOf, radiusAt,
  type HorizonControls, type HorizonFrame, type HorizonState, type Profile,
} from '../models/cosmic-horizons-light-cone'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const INDIGO = '#6366f1'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** World height of the Big Bang, and world units per gigayear of cosmic time. */
export const TIME_ORIGIN_Y = -2.3
export const TIME_SCALE = 0.2255
/** World units per Gly, and the radius at which surfaces are cut off, for each coordinate choice. */
export const FRAME_SCALE: Record<HorizonFrame, number> = { 0: 0.162, 1: 0.043 }
export const FRAME_CLIP_GLY: Record<HorizonFrame, number> = { 0: 18, 1: 65 }
/** Comoving worldlines drawn for reference, labelled by their distance today in Gly. */
const WORLDLINES_GLY: Record<HorizonFrame, number[]> = { 0: [5, 10, 15], 1: [10, 20, 30, 40, 50, 60] }
/** Epochs (Gyr) at which the Hubble sphere and both horizons carry a ring. */
const RING_EPOCHS_GYR = [4, 8, 12, 16]
/** Extra early rings that give the fast-growing particle horizon its shape. */
const EARLY_RING_EPOCHS_GYR = [1, 2, 3]

const asControls = (params: Record<string, number>): HorizonControls => ({
  omegaM: params.omegaM,
  h0: params.h0,
  redshift: params.redshift,
  frame: (params.frame ?? 0) >= 0.5 ? 1 : 0,
})

/**
 * Right-handed world frame: two orthogonal directions of space lie along +x (right) and +z
 * (towards the viewer), and cosmic time runs up +y from the Big Bang at y = −2.3 at 0.2255 world
 * units per Gyr. Distances are proper (0.162 units per Gly) or comoving (0.043 units per Gly).
 * We sit on the y axis; the highlighted galaxy lies in the +x direction.
 */
export const toWorld = (east: number, tGyr: number, south: number, frame: HorizonFrame): Vec3 => [
  FRAME_SCALE[frame] * east,
  TIME_ORIGIN_Y + TIME_SCALE * tGyr,
  FRAME_SCALE[frame] * south,
]

const ring = (radius: number, tGyr: number, frame: HorizonFrame, color: string, opacity: number, segments = 48): SpatialLine => ({
  points: Array.from({ length: segments + 1 }, (_, i) => {
    const phi = (TAU * i) / segments
    return toWorld(radius * Math.cos(phi), tGyr, radius * Math.sin(phi), frame)
  }),
  color,
  opacity,
})

const meridian = (run: Profile, phi: number, frame: HorizonFrame, color: string, opacity: number): SpatialLine => ({
  points: run.map(point => toWorld(point.r * Math.cos(phi), point.t, point.r * Math.sin(phi), frame)),
  color,
  opacity,
})

/** Surface of revolution about the time axis through every `stride`-th sample of a run. */
function revolve(run: Profile, stride: number, segments: number, frame: HorizonFrame, color: string, opacity: number): SpatialSurface {
  const rows = run.filter((_, i) => i % stride === 0 || i === run.length - 1)
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (const row of rows) {
    for (let j = 0; j < segments; j++) {
      const phi = (TAU * j) / segments
      vertices.push(toWorld(row.r * Math.cos(phi), row.t, row.r * Math.sin(phi), frame))
    }
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const next = (j + 1) % segments
      const a = i * segments + j
      const b = i * segments + next
      const c = (i + 1) * segments + j
      const d = (i + 1) * segments + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color, opacity }
}

type StaticScene = {
  lines: SpatialLine[]
  surfaces: SpatialSurface[]
  points: SpatialPoint[]
  cone: Profile
  hubble: Profile
}

const sceneCache = new Map<string, StaticScene>()

/** Everything that depends only on the cosmology and the coordinate choice. */
function buildStatic(state: HorizonState): StaticScene {
  const frame = state.controls.frame
  const clip = FRAME_CLIP_GLY[frame]
  const { summary, samples } = state
  const lines: SpatialLine[] = []
  const surfaces: SpatialSurface[] = []
  const points: SpatialPoint[] = []

  const cone = profileOf(samples, 'cone', frame)
  const hubble = profileOf(samples, 'hubble', frame)
  const event = profileOf(samples, 'event', frame)
  const particle = profileOf(samples, 'particle', frame)

  // Past light cone of here and now: the surface, twelve meridians and a ring at each ticked redshift.
  for (const run of clipRuns(cone, clip)) {
    surfaces.push(revolve(run, 2, 32, frame, AMBER, 0.3))
    for (let k = 0; k < 12; k++) lines.push(meridian(run, (TAU * k) / 12, frame, AMBER, k % 3 === 0 ? 0.8 : 0.34))
  }
  for (const tick of state.ticks) {
    const radius = frame === 1 ? tick.coneChi : tick.a * tick.coneChi
    if (radius <= clip) lines.push(ring(radius, tick.tGyr, frame, AMBER, 0.62))
  }

  // Hubble sphere: a tube in proper distance, a spindle in comoving distance.
  for (const run of clipRuns(hubble, clip)) {
    surfaces.push(revolve(run, 3, 24, frame, CYAN, 0.1))
    for (let k = 0; k < 8; k++) lines.push(meridian(run, (TAU * k) / 8, frame, CYAN, k % 2 === 0 ? 0.9 : 0.3))
  }
  // Both horizons as wire profiles, so the cone stays readable inside them.
  for (const run of clipRuns(event, clip)) {
    for (let k = 0; k < 8; k++) lines.push(meridian(run, (TAU * k) / 8, frame, INDIGO, k % 2 === 0 ? 1 : 0.42))
  }
  for (const run of clipRuns(particle, clip)) {
    for (let k = 0; k < 8; k++) lines.push(meridian(run, (TAU * k) / 8, frame, ROSE, k % 2 === 0 ? 0.95 : 0.36))
  }
  const ringed: [Profile, string, number][] = [[hubble, CYAN, 0.42], [event, INDIGO, 0.5], [particle, ROSE, 0.42]]
  for (const [profile, color, opacity] of ringed) {
    const epochs = profile === particle ? [...EARLY_RING_EPOCHS_GYR, ...RING_EPOCHS_GYR, TIME_WINDOW_GYR] : [...RING_EPOCHS_GYR, TIME_WINDOW_GYR]
    for (const epoch of epochs) {
      const radius = radiusAt(profile, epoch)
      if (radius !== null && radius <= clip) lines.push(ring(radius, epoch, frame, color, opacity))
    }
    // Close each surface where it leaves the frame.
    for (const run of clipRuns(profile, clip)) {
      for (const end of [run[0], run[run.length - 1]]) {
        if (Math.abs(end.r - clip) < 1e-9 && end.t > 0 && end.t < TIME_WINDOW_GYR) lines.push(ring(clip, end.t, frame, color, opacity))
      }
    }
  }
  // The widest ring of the cone is where the Hubble sphere cuts it.
  const turnRadius = frame === 1 ? summary.turn.comovingGly : summary.turn.properGly
  if (turnRadius <= clip) lines.push(ring(turnRadius, summary.turn.tGyr, frame, CYAN, 1))

  // Our worldline, the slice of constant time "today", and reference comoving worldlines.
  lines.push({ points: [toWorld(0, 0, 0, frame), toWorld(0, TIME_WINDOW_GYR, 0, frame)], color: GREY, opacity: 0.85 })
  lines.push(ring(clip, summary.ageGyr, frame, GREY, 0.55, 64))
  surfaces.push(revolve([{ t: summary.ageGyr, r: 0 }, { t: summary.ageGyr, r: clip }], 1, 32, frame, GREY, 0.06))
  for (const chi of WORLDLINES_GLY[frame]) {
    const worldline: Profile = samples.map(sample => ({ t: sample.tGyr, r: frame === 1 ? chi : sample.a * chi }))
    for (const run of clipRuns(worldline, clip)) {
      for (const phi of [Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) lines.push(meridian(run, phi, frame, GREY, 0.36))
    }
  }
  points.push({ position: toWorld(0, summary.ageGyr, 0, frame), color: AMBER, size: 0.075 })
  points.push({ position: toWorld(0, 0, 0, frame), color: GREY, size: 0.05 })

  return { lines, surfaces, points, cone, hubble }
}

function staticFor(state: HorizonState): StaticScene {
  const key = `${state.controls.omegaM}|${state.controls.h0}|${state.controls.frame}`
  const hit = sceneCache.get(key)
  if (hit) return hit
  const built = buildStatic(state)
  if (sceneCache.size >= 24) sceneCache.delete(sceneCache.keys().next().value as string)
  sceneCache.set(key, built)
  return built
}

const gly = (value: number) => `${value.toFixed(2)} Gly`
const speed = (value: number) => `${value.toFixed(2)} c`

/** How the incoming light's proper distance is changing on the slice. */
export function driftText(drift: number) {
  if (!Number.isFinite(drift)) return 'light recedes without bound'
  if (Math.abs(drift) < 0.005) return 'light stands still (0.00 c)'
  return drift > 0 ? `light recedes at ${speed(drift)}` : `light approaches at ${speed(-drift)}`
}

export const lesson: SpatialLesson = {
  slug: 'cosmic-horizons-light-cone',
  blogSlug: 'galaxies-receding-faster-than-light-are-still-in-view',
  title: 'Cosmic horizons and the teardrop light cone',
  category: 'cosmology',
  description: 'Stack the past light cone, the Hubble sphere and both horizons of a flat universe on one spacetime diagram, and find the ring 5.85 Gly from us where incoming light stands still.',
  accent: INDIGO,
  diagram: CosmicHorizonsLightConeDiagram,
  cameraDistance: 9,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · cosmic time of the slice: Big Bang to the cone’s widest ring in the first half, then on to today',
  defaults: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 0 },
  controls: [
    { key: 'omegaM', label: 'Matter density Ω_m (flat, Ω_Λ = 1 − Ω_m)', min: 0.15, max: 1, step: 0.005 },
    { key: 'h0', label: 'Hubble constant H₀', min: 60, max: 80, step: 0.2, unit: 'km/s/Mpc' },
    { key: 'redshift', label: 'Highlighted galaxy redshift z', min: 0.2, max: 10, step: 0.1 },
    {
      key: 'frame',
      label: 'Distance coordinate',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Proper', value: 0 },
        { label: 'Comoving', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Planck 2018, galaxy at z = 3', params: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 0 } },
    { label: 'Galaxy at z = 1.5: slower than light then, faster now', params: { omegaM: 0.315, h0: 67.4, redshift: 1.5, frame: 0 } },
    { label: 'Einstein-de Sitter: no event horizon', params: { omegaM: 1, h0: 67.4, redshift: 3, frame: 0 } },
    { label: 'Comoving coordinates', params: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 1 } },
  ],
  stops: [
    { label: 'Big Bang (t = 0)', fraction: 0 },
    { label: 'Widest ring: light stands still', fraction: START_FRACTION },
    { label: 'Today', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Past light cone of here and now, ringed at z = 0.5, 1, 2, 5 and 10' },
    { color: CYAN, label: 'Hubble sphere c/H, where recession speed equals c' },
    { color: INDIGO, label: 'Event horizon: events outside it are never seen' },
    { color: ROSE, label: 'Particle horizon: edge of what could have been seen by then' },
    { color: WHITE, label: 'Highlighted galaxy, the path of its light to us, and the time slice' },
    { color: GREY, label: 'Our worldline, today, and comoving galaxies' },
  ],
  explanation: 'Cosmic time runs upwards from the Big Bang and the two horizontal directions are distance from us. The amber teardrop is our past light cone: every event whose light arrives today. The cyan Hubble sphere marks where galaxies recede at exactly c, and it cuts the teardrop at its widest ring. The white galaxy sends its light from outside that sphere, so the light first loses ground, stands still as the growing Hubble sphere overtakes it, and only then closes in on us. Scrub the timeline to move the white slice, change the redshift to move the galaxy, and switch to comoving distance to straighten every galaxy into a vertical line.',
  limitation: 'A spatially flat universe of pressureless matter and a cosmological constant, with radiation left out. Adding the measured radiation density shrinks the particle horizon by about 2%, moves the age, the event horizon and the crossing redshifts by less than 0.1%, and makes a z = 10 galaxy’s light leave 0.4% earlier. Galaxies are treated as exactly comoving, with no peculiar velocities. Time and distance are drawn at different scales, so light does not travel at 45°, and surfaces are cut off at 18 Gly of proper distance or 65 Gly of comoving distance where they leave the frame.',
  readouts(params, fraction = START_FRACTION) {
    const state = horizonState(asControls(params), fraction)
    const { summary, galaxy, slice } = state
    const comoving = state.controls.frame === 1
    const scale = comoving ? 1 : slice.a
    const sliceZ = Number.isFinite(slice.z) ? `z = ${slice.z.toFixed(2)}` : 'z → ∞'
    return [
      {
        label: 'Age t₀ · Hubble radius c/H₀',
        value: `${summary.ageGyr.toFixed(2)} Gyr · ${gly(summary.hubbleRadiusGly)}`,
      },
      {
        label: 'Particle horizon · event horizon, today',
        value: `${gly(summary.particleHorizonGly)} · ${summary.eventHorizonGly === null ? 'none (Λ = 0)' : gly(summary.eventHorizonGly)}`,
      },
      {
        label: 'Cone’s widest radius · faster than light today beyond',
        value: `${gly(summary.turn.properGly)} at z = ${summary.turn.z.toFixed(2)} · z = ${summary.zLuminalNow.toFixed(2)}`,
      },
      {
        label: `Galaxy at z = ${galaxy.z.toFixed(1)} · light left at t = ${galaxy.tEmitGyr.toFixed(2)} Gyr`,
        value: `${gly(galaxy.emitGly)} at ${speed(galaxy.vEmit)} then · ${gly(galaxy.comovingGly)} at ${speed(galaxy.vNow)} now`,
      },
      {
        label: `Slice t = ${slice.tGyr.toFixed(2)} Gyr (${sliceZ}) · cone · Hubble sphere, ${comoving ? 'comoving' : 'proper'}`,
        value: `${gly(scale * slice.coneChi)} · ${gly(scale * slice.hubbleChi)} · ${driftText(slice.lightDrift)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = horizonState(asControls(params), fraction)
    const frame = state.controls.frame
    const clip = FRAME_CLIP_GLY[frame]
    const { summary, galaxy, slice, samples } = state
    const base = staticFor(state)
    const lines: SpatialLine[] = [...base.lines]
    const surfaces: SpatialSurface[] = [...base.surfaces]
    const points: SpatialPoint[] = [...base.points]

    // The highlighted galaxy's worldline on +x, cut where it leaves the frame.
    const worldline: Profile = samples.map(sample => ({ t: sample.tGyr, r: frame === 1 ? galaxy.comovingGly : sample.a * galaxy.comovingGly }))
    for (const run of clipRuns(worldline, clip)) lines.push(meridian(run, 0, frame, WHITE, 0.95))
    const emitRadius = frame === 1 ? galaxy.comovingGly : galaxy.emitGly
    if (emitRadius <= clip) points.push({ position: toWorld(emitRadius, galaxy.tEmitGyr, 0, frame), color: WHITE, size: 0.1 })
    if (galaxy.comovingGly <= clip) points.push({ position: toWorld(galaxy.comovingGly, summary.ageGyr, 0, frame), color: WHITE, size: 0.06 })

    // Its light: the +x meridian of the cone from the emission event up to the apex.
    const path: Profile = [
      { t: galaxy.tEmitGyr, r: emitRadius },
      ...base.cone.filter(point => point.t > galaxy.tEmitGyr),
    ]
    for (const run of clipRuns(path, clip)) lines.push(meridian(run, 0, frame, WHITE, 1))

    // The time slice: one ring on the cone, one on the Hubble sphere, and the light on our sightline.
    const scale = frame === 1 ? 1 : slice.a
    const coneRadius = scale * slice.coneChi
    const hubbleRadius = scale * slice.hubbleChi
    if (coneRadius <= clip) lines.push(ring(coneRadius, slice.tGyr, frame, WHITE, 0.92))
    if (hubbleRadius <= clip) {
      lines.push(ring(hubbleRadius, slice.tGyr, frame, CYAN, 1))
      points.push({ position: toWorld(hubbleRadius, slice.tGyr, 0, frame), color: CYAN, size: 0.085 })
    }
    if (coneRadius <= clip) points.push({ position: toWorld(coneRadius, slice.tGyr, 0, frame), color: WHITE, size: 0.05 })
    lines.push(ring(clip, slice.tGyr, frame, GREY, 0.22, 64))

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'teardrop-light-cone-entry', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'comoving-horizons-section', kind: 'scene', params: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 1 }, fraction: START_FRACTION, view: 'front' },
  { name: 'horizon-section-velocity-plate', kind: 'plate', params: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 0 }, fraction: START_FRACTION },
]
