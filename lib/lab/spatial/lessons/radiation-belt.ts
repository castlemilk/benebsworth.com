import { RadiationBeltDiagram } from '../../../../components/lab/spatial/diagrams/radiation-belt'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEFAULT_BOUNCES, beltOrbit, beltState, bounceIntegrals, drawnOrbitDisagrees, fateText, formatPeriod, latitudeText, sampleIndex, speciesOf,
  type BeltParams, type Orbit,
} from '../models/radiation-belt'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const WHITE = '#eff8ff'
const ROSE = '#ff9ec4'
const GREY = '#9199ae'

const DEG = Math.PI / 180
/** The chosen shell always spans this many world units, so Earth shrinks as L grows. */
export const SHELL_WORLD = 2.5
/** East longitude that the middle of the run faces; the default camera sits near −51°. */
const STAGE_LONGITUDE = -45 * DEG
/** Timeline fraction of the second arrival at the northern mirror point: 1¼ of 4 bounces. */
export const MIRROR_STOP = 1.25 / DEFAULT_BOUNCES
const CAGE_LONGITUDES = 12
const TRAIL_VERTEX_BUDGET = 5200

type Stage = {
  scale: number
  /** Rotation about the dipole axis applied to the run, so its middle faces the camera. */
  cos: number
  sin: number
  offset: number
  lines: SpatialLine[]
  surfaces: SpatialSurface[]
  trail: Vec3[]
  /** Orbit sample index of each trail vertex. */
  trailStep: Int32Array
}

const stageCache = new Map<string, Stage>()
const asBelt = (params: Record<string, number>) => params as unknown as BeltParams

/** A point at radius r (Earth radii), latitude and east longitude, in world units. */
const spherical = (scale: number, radius: number, latitude: number, longitude: number): Vec3 => [
  scale * radius * Math.cos(latitude) * Math.cos(longitude),
  scale * radius * Math.sin(latitude),
  -scale * radius * Math.cos(latitude) * Math.sin(longitude),
]

const fieldLine = (scale: number, shell: number, longitude: number, reach: number, count = 49): Vec3[] =>
  Array.from({ length: count }, (_, i) => {
    const latitude = -reach + 2 * reach * i / (count - 1)
    return spherical(scale, shell * Math.cos(latitude) ** 2, latitude, longitude)
  })

const ring = (scale: number, radius: number, latitude: number, count = 73): Vec3[] =>
  Array.from({ length: count }, (_, i) => spherical(scale, radius, latitude, TAU * i / (count - 1)))

function buildStage(params: BeltParams, orbit: Orbit): Stage {
  const { shell, gyro } = params
  const state = beltState(params, 0)
  const scale = SHELL_WORLD / shell
  // Bounce-averaged drift over the whole run, east positive, centres the run on the stage longitude.
  const predicted = -state.species.sign * 12 * DEFAULT_BOUNCES * gyro * bounceIntegrals(params.pitch * DEG).drift
  const offset = STAGE_LONGITUDE - predicted / 2
  const cos = Math.cos(offset), sin = Math.sin(offset)

  const lines: SpatialLine[] = []
  // Earth: a wire sphere of radius one Earth radius.
  for (let i = 0; i < 6; i++) lines.push({ points: Array.from({ length: 49 }, (_, j) => spherical(scale, 1, -Math.PI + TAU * j / 48, Math.PI * i / 6)), color: GREY, opacity: 0.3 })
  for (const latitude of [-60, -30, 0, 30, 60]) lines.push({ points: ring(scale, 1, latitude * DEG, 49), color: GREY, opacity: 0.3 })
  // The cage: dipole field lines of this shell, foot to foot, and its equatorial circle.
  for (let i = 0; i < CAGE_LONGITUDES; i++) lines.push({ points: fieldLine(scale, shell, TAU * i / CAGE_LONGITUDES, state.foot), color: SKY, opacity: 0.3 })
  lines.push({ points: ring(scale, shell, 0), color: SKY, opacity: 0.3 })
  // Where the shell meets the surface.
  for (const side of [-1, 1]) lines.push({ points: ring(scale, 1, side * state.foot), color: ROSE, opacity: state.insideLossCone ? 0.95 : 0.55 })

  const surfaces: SpatialSurface[] = []
  const earth: SpatialSurface = { vertices: [], indices: [], color: GREY, opacity: 0.1 }
  const EARTH_LON = 20, EARTH_LAT = 10
  for (let i = 0; i <= EARTH_LAT; i++) for (let j = 0; j < EARTH_LON; j++) {
    earth.vertices.push(spherical(scale, 1, -Math.PI / 2 + Math.PI * i / EARTH_LAT, TAU * j / EARTH_LON))
    if (i < EARTH_LAT) {
      const a = i * EARTH_LON + j, b = i * EARTH_LON + (j + 1) % EARTH_LON
      earth.indices.push(a, b, a + EARTH_LON, b, b + EARTH_LON, a + EARTH_LON)
    }
  }
  surfaces.push(earth)

  // The band of the shell the guiding centre can reach: between the mirror latitudes, or down to the surface.
  const reach = Math.min(state.mirror, state.foot)
  if (!state.insideLossCone) {
    for (const side of state.mirror > 1e-6 ? [-1, 1] : [1]) {
      lines.push({ points: ring(scale, shell * Math.cos(state.mirror) ** 2, side * state.mirror), color: VIOLET, opacity: 0.9 })
    }
  }
  if (reach > 1e-6) {
    const band: SpatialSurface = { vertices: [], indices: [], color: VIOLET, opacity: 0.1 }
    const BAND_LON = 48, BAND_LAT = 10
    for (let i = 0; i <= BAND_LAT; i++) for (let j = 0; j < BAND_LON; j++) {
      const latitude = -reach + 2 * reach * i / BAND_LAT
      band.vertices.push(spherical(scale, shell * Math.cos(latitude) ** 2, latitude, TAU * j / BAND_LON))
      if (i < BAND_LAT) {
        const a = i * BAND_LON + j, b = i * BAND_LON + (j + 1) % BAND_LON
        band.indices.push(a, b, a + BAND_LON, b, b + BAND_LON, a + BAND_LON)
      }
    }
    surfaces.push(band)
  }

  // The trail: every `stride`-th sample of the run, rotated to the stage and scaled to world units.
  const stride = Math.max(1, Math.round(0.3 / orbit.stepAngle), Math.ceil(orbit.steps / TRAIL_VERTEX_BUDGET))
  const count = Math.floor(orbit.steps / stride) + 1
  const trail: Vec3[] = new Array(count)
  const trailStep = new Int32Array(count)
  for (let n = 0; n < count; n++) {
    const i = n * stride
    trailStep[n] = i
    trail[n] = place(orbit.position[3 * i], orbit.position[3 * i + 1], orbit.position[3 * i + 2], scale, cos, sin)
  }
  return { scale, cos, sin, offset, lines, surfaces, trail, trailStep }
}

/** Rotate a model position about the dipole axis by the stage offset and scale it to world units. */
const place = (x: number, y: number, z: number, scale: number, cos: number, sin: number): Vec3 =>
  [scale * (x * cos + z * sin), scale * y, scale * (z * cos - x * sin)]

function stageFor(params: BeltParams, orbit: Orbit) {
  const key = `${params.shell}|${params.pitch}|${params.species >= 0.5 ? 1 : 0}|${params.gyro}`
  const cached = stageCache.get(key)
  if (cached) return cached
  const stage = buildStage(params, orbit)
  if (stageCache.size >= 24) stageCache.delete(stageCache.keys().next().value as string)
  stageCache.set(key, stage)
  return stage
}

/** Number of trail vertices whose orbit sample is at or before `step`. */
function trailCount(stage: Stage, step: number) {
  let low = 0, high = stage.trailStep.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (stage.trailStep[mid] <= step) low = mid + 1
    else high = mid
  }
  return low
}

const percent = (value: number) => value >= 0.0995 ? `${(100 * value).toFixed(0)}%` : value >= 0.00995 ? `${(100 * value).toFixed(1)}%` : `${(100 * value).toFixed(2)}%`

export const lesson: SpatialLesson = {
  slug: 'radiation-belt', title: 'Trapped particles in a dipole field', category: 'earth',
  blogSlug: 'a-trapped-proton-keeps-three-clocks', accent: SKY,
  description: 'Follow one charged particle through its gyration, bounce and drift in Earth’s dipole field, and read the mirror latitude, loss cone and three periods against the adiabatic invariants.',
  cameraDistance: 7.6,
  diagram: RadiationBeltDiagram,
  inspectionStart: MIRROR_STOP,
  timelineLabel: 'Animation timeline · four bounce periods',
  stops: [
    { label: 'One bounce', fraction: 1 / DEFAULT_BOUNCES },
    { label: 'Mirror point', fraction: MIRROR_STOP },
    { label: 'Four bounces', fraction: 1 },
  ],
  defaults: { shell: 2, pitch: 45, species: 0, gyro: 0.05 },
  controls: [
    { key: 'shell', label: 'L shell (equatorial distance)', min: 1.5, max: 6, step: 0.1, unit: 'Earth radii' },
    { key: 'pitch', label: 'Equatorial pitch angle', min: 5, max: 90, step: 1, unit: '°' },
    { key: 'species', label: 'Species', min: 0, max: 1, step: 1, choices: [{ label: '10 MeV proton', value: 0 }, { label: '1 MeV electron', value: 1 }] },
    { key: 'gyro', label: 'Drawn gyroradius ÷ shell radius, η', min: 0.02, max: 0.12, step: 0.01 },
  ],
  presets: [
    { label: 'Inner-belt proton', params: { shell: 2, pitch: 45, species: 0, gyro: 0.05 } },
    { label: 'Outer-belt electron', params: { shell: 4, pitch: 30, species: 1, gyro: 0.05 } },
    { label: 'Equatorially trapped (90°)', params: { shell: 3, pitch: 90, species: 0, gyro: 0.1 } },
    { label: 'Inside the loss cone', params: { shell: 2, pitch: 12, species: 0, gyro: 0.05 } },
  ],
  legend: [
    { label: 'Dipole field lines of the chosen L shell', color: SKY },
    { label: 'Particle path, gyroradius exaggerated', color: AMBER },
    { label: 'Particle now', color: WHITE },
    { label: 'Mirror latitudes and the shell between them', color: VIOLET },
    { label: 'Where the shell meets the surface', color: ROSE },
    { label: 'Earth', color: GREY },
  ],
  explanation: 'The amber helix is one particle followed by a full-orbit integrator: it winds around a field line, turns back at the violet mirror rings and steps sideways from one field line to the next. The bright blue line is the field line under its guiding centre, and the violet band is the part of the shell that centre can reach. Hold Mirror point and compare the two mirror latitudes in the readouts: one comes from the first adiabatic invariant alone, the other from the orbit. The paper plate beside the scene shows the same turn as a level meeting the wall of a magnetic bottle.',
  limitation: 'A static, centred dipole with one particle and no electric field, collisions or waves. The gyroradius is drawn too large (5.4 times for the proton at L = 2 and 130 times for the electron at L = 4, at the default setting of 0.05), which also squeezes the three periods together: a real 10 MeV proton at L = 2 makes about 89 turns per bounce and 140 bounces per drift orbit, where the drawn one makes 16 and 26. The scene is rescaled so the chosen shell always has the same width, and the particle is absorbed at the solid surface, not at the top of the atmosphere. The three periods in the readouts are computed for the real particle, not the drawn one; the drift from launch, the turning latitudes and the spread of μ belong to the drawn orbit. The loss cone is a statement about the guiding centre: within a few degrees of it the wide drawn helix can touch the surface while its guiding centre mirrors above it, or mirror where the invariant says it cannot, and the readouts then mark which statement is the drawn orbit’s.',
  readouts(params, fraction = MIRROR_STOP) {
    const belt = asBelt(params)
    const state = beltState(belt, fraction)
    const fate = fateText(state)
    const driftDeg = state.drift / DEG
    const turnings = state.orbit.turningLatitudes.map(value => (value / DEG).toFixed(2))
    const low = turnings.reduce((a, b) => Number(b) < Number(a) ? b : a, turnings[0]), high = turnings.reduce((a, b) => Number(b) > Number(a) ? b : a, turnings[0])
    const range = belt.pitch >= 90 ? '0.00°' : turnings.length === 0 ? 'none' : low === high ? `${low}°` : `${low}° to ${high}°`
    // Inside the loss cone a wide drawn helix can still mirror: say that the turning points are the drawn orbit's alone.
    const run = state.insideLossCone && turnings.length > 0 && drawnOrbitDisagrees(state) ? `${range} (drawn orbit only)` : range
    const formula = `${(state.mirror / DEG).toFixed(2)}°${state.insideLossCone ? ' (below the surface)' : ''}`
    return [
      { label: 'Now, drawn orbit: guiding-centre latitude · drift from launch', value: fate ?? `${latitudeText(state.latitude)} · ${Math.abs(driftDeg).toFixed(1)}° ${driftDeg < 0 ? 'west' : 'east'}` },
      { label: 'Mirror latitude: invariant formula / range over the drawn run', value: `${formula} / ${run}` },
      { label: `Loss cone at L = ${Number(belt.shell.toFixed(2))} · spread of μ over the drawn run`, value: `${(state.lossCone / DEG).toFixed(2)}° · ±${percent(state.orbit.momentSpread)} in μ` },
      { label: `Real ${speciesOf(belt).name}: gyro / bounce / drift period`, value: state.insideLossCone ? `${formatPeriod(state.periods.gyro)} / no bounce / no drift` : `${formatPeriod(state.periods.gyro)} / ${formatPeriod(state.periods.bounce)} / ${formatPeriod(state.periods.drift)}` },
    ]
  },
  build(params, phase) {
    const belt = asBelt(params)
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const orbit = beltOrbit(belt)
    const stage = stageFor(belt, orbit)
    const state = beltState(belt, fraction)
    const { scale, cos, sin } = stage

    // Current particle position, interpolated along the last chord.
    const i = sampleIndex(orbit, state.time), next = Math.min(i + 1, orbit.steps)
    const span = orbit.time[next] - orbit.time[i]
    const weight = span > 0 ? (state.time - orbit.time[i]) / span : 0
    const at = (k: number) => orbit.position[3 * i + k] + weight * (orbit.position[3 * next + k] - orbit.position[3 * i + k])
    const particle = place(at(0), at(1), at(2), scale, cos, sin)

    // Trail so far, with the most recent half bounce drawn at full strength.
    const upTo = trailCount(stage, i)
    const recentFrom = Math.max(0, trailCount(stage, sampleIndex(orbit, state.time - 0.5 * orbit.bouncePeriod)) - 1)
    const lines: SpatialLine[] = [...stage.lines]
    const longitudeNow = stage.offset + orbit.longitude[0] + state.drift
    lines.push({ points: fieldLine(scale, belt.shell, longitudeNow, state.foot), color: SKY, opacity: 0.95 })
    if (recentFrom > 0) lines.push({ points: stage.trail.slice(0, recentFrom + 1), color: AMBER, opacity: 0.45 })
    lines.push({ points: [...stage.trail.slice(recentFrom, upTo), particle], color: AMBER, opacity: 1 })

    const points: SpatialPoint[] = []
    if (!state.insideLossCone && state.mirror > 1e-6) {
      for (const side of [-1, 1]) points.push({ position: spherical(scale, belt.shell * Math.cos(state.mirror) ** 2, side * state.mirror, longitudeNow), color: VIOLET, size: 0.05 })
    }
    points.push(state.ended && orbit.end === 'lost' ? { position: particle, color: ROSE, size: 0.085 } : { position: particle, color: WHITE, size: 0.07 })
    const frame: SpatialFrame = { lines, surfaces: stage.surfaces, points }
    return frame
  },
}

export const stills: SpatialStill[] = [
  { name: 'bottle', kind: 'plate', fraction: MIRROR_STOP },
  { name: 'bounce', kind: 'scene', fraction: MIRROR_STOP, view: 'perspective' },
  { name: 'loss-cone', kind: 'plate', params: { shell: 2, pitch: 12, species: 0, gyro: 0.05 }, fraction: MIRROR_STOP },
]
