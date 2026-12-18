import { SunSynchronousJ2Diagram } from '../../../../components/lab/spatial/diagrams/sun-synchronous-j2'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  DISPLAY_FLATTENING,
  DISPLAY_FLATTENING_EXAGGERATION,
  R_EARTH,
  SUN_RATE_DEG_PER_DAY,
  nodeDirection,
  orbitNormal,
  orbitPosition,
  precessionState,
  type PrecessionControls,
  type PrecessionState,
  type Vec3 as ModelVec3,
} from '../models/sun-synchronous-j2'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const ROSE = '#ff9ec4'
const SKY = '#38bdf8'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** Entry frame: day 46, one eighth of the year, when Sun and node have both turned 45°. */
export const START = 0.125
/** Earth's equatorial radius in world units for low orbits; larger orbits shrink the whole scene. */
export const EARTH_WORLD_MAX = 1.3
/** World radius the apogee is scaled to once the orbit no longer fits at the low-orbit scale. */
export const ORBIT_WORLD_MAX = 2.25
/** Half-length of the line of nodes, and radius of the arc that shows the node's travel. */
export const NODE_RADIUS = 2.35
/** The translucent patch of orbit plane reaches this far outside the orbit. */
export const PLANE_MARGIN = 0.4
/** Inner radius of the band that measures the node from the mean Sun. */
export const LOCAL_TIME_INNER = 1.95
/** Outer radius of that band, and radius of its arc. */
export const LOCAL_TIME_RADIUS = 2.48
/** Length of the orbit-normal arrow. */
export const NORMAL_LENGTH = 2.2
/** Radius of the equatorial dial that the mean Sun travels round once a year. */
export const DIAL_RADIUS = 2.62
export const STAGE_LIMIT = 3
/**
 * The scene is turned this far about the polar axis before it is drawn, so that on the entry frame
 * the Sun and the node sit on the near side of the stage with the orbit plane open to the camera.
 */
export const DISPLAY_TURN = -50 * DEG
const TURN_COS = Math.cos(DISPLAY_TURN)
const TURN_SIN = Math.sin(DISPLAY_TURN)

export const asControls = (params: SpatialParams): PrecessionControls => ({
  perigeeAltitude: params.perigeeAltitude,
  inclinationDeg: params.inclination,
  eccentricity: params.eccentricity,
})

/** World units per kilometre: true linear scale, the same for Earth and orbit. */
export function worldScale(apogeeRadiusKm: number): number {
  return Math.min(EARTH_WORLD_MAX / R_EARTH, ORBIT_WORLD_MAX / apogeeRadiusKm)
}

/**
 * Right-handed map from the model's inertial frame (x to the March equinox, y, z north) to
 * world (X, Y up, Z): a fixed turn of −50° about the polar axis, then (x, y, z) ↦ (x, z, −y).
 * Determinant +1. North is up, and eastward motion is anticlockwise in the Top camera view. The
 * long tick on the dial marks the model x axis, where the mean Sun starts on day 0.
 */
export function toWorld([x, y, z]: ModelVec3): Vec3 {
  const turnedY = x * TURN_SIN + y * TURN_COS
  return [x * TURN_COS - y * TURN_SIN, z, turnedY === 0 ? 0 : -turnedY]
}

const scaled = (v: ModelVec3, s: number): Vec3 => toWorld([v[0] * s, v[1] * s, v[2] * s])

/** A circle of radius `radius` about the polar axis at model height `height`. */
function parallel(radius: number, height: number, segments = 64): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (TAU * i) / segments
    return toWorld([radius * Math.cos(t), radius * Math.sin(t), height])
  })
}

/** An arc in the equatorial plane from angle `from` to `to` (radians, east positive). */
function equatorialArc(radius: number, from: number, to: number): Vec3[] {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / (5 * DEG)))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps
    return toWorld([radius * Math.cos(t), radius * Math.sin(t), 0])
  })
}

/** Oblate spheroid of equatorial radius `equatorial`, flattened by the display flattening. */
function spheroid(equatorial: number): { surface: SpatialSurface; lines: SpatialLine[] } {
  const polar = equatorial * (1 - DISPLAY_FLATTENING)
  const latSteps = 10
  const lonSteps = 18
  const at = (lat: number, lon: number): Vec3 =>
    toWorld([equatorial * Math.cos(lat) * Math.cos(lon), equatorial * Math.cos(lat) * Math.sin(lon), polar * Math.sin(lat)])
  const vertices: Vec3[] = []
  for (let i = 0; i <= latSteps; i++) {
    const lat = -Math.PI / 2 + (Math.PI * i) / latSteps
    for (let j = 0; j < lonSteps; j++) vertices.push(at(lat, (TAU * j) / lonSteps))
  }
  const indices: number[] = []
  for (let i = 0; i < latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const a = i * lonSteps + j
      const b = i * lonSteps + ((j + 1) % lonSteps)
      indices.push(a, b, a + lonSteps, b, b + lonSteps, a + lonSteps)
    }
  }
  const lines: SpatialLine[] = []
  for (const latDeg of [-60, -30, 30, 60]) {
    const lat = latDeg * DEG
    lines.push({ points: parallel(equatorial * Math.cos(lat), polar * Math.sin(lat), 40), color: GREY, opacity: 0.34 })
  }
  for (let k = 0; k < 6; k++) {
    const lon = (Math.PI * k) / 6
    lines.push({
      points: Array.from({ length: 41 }, (_, i) => at((TAU * i) / 40, lon)),
      color: GREY,
      opacity: 0.28,
    })
  }
  // The sphere through the poles, drawn at the equator: the gap out to the rose ring is the bulge.
  lines.push({ points: parallel(polar, 0, 48), color: GREY, opacity: 0.55 })
  lines.push({ points: parallel(equatorial, 0, 64), color: ROSE, opacity: 0.98 })
  return { surface: { vertices, indices, color: GREY, opacity: 0.2 }, lines }
}

const signed = (value: number, digits: number) => {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text}`
}

export const formatClock = (hours: number) => {
  const minutes = Math.round(hours * 60) % 1440
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export const formatPeriod = (seconds: number) =>
  seconds < 3 * 3600 ? `${(seconds / 60).toFixed(2)} min` : `${(seconds / 3600).toFixed(2)} h`

/** Local-time drift: per year when the orbit is nearly in step with the Sun, per day otherwise. */
export const formatDrift = (state: PrecessionState) =>
  Math.abs(state.localTimeDriftMinPerDay) < 0.05
    ? `${signed(state.localTimeDriftMinPerYear, 1)} min/yr`
    : `${signed(state.localTimeDriftMinPerDay, 2)} min/day`

export const formatSunSync = (state: PrecessionState) =>
  state.sunSynchronousInclinationDeg === null
    ? `none: bulge turns it ${state.strengthDegPerDay.toFixed(4)}°/day at most`
    : `${state.sunSynchronousInclinationDeg.toFixed(3)}°`

export const lesson: SpatialLesson = {
  slug: 'sun-synchronous-j2',
  blogSlug: 'earths-bulge-keeps-a-satellite-in-step-with-the-sun',
  title: 'Sun-synchronous orbits and nodal precession',
  category: 'earth',
  description: 'Tilt an 800 km orbit to 98.6° and watch Earth’s equatorial bulge turn its plane 0.9853° a day, all but matching the Sun’s 0.9856°.',
  accent: SKY,
  diagram: SunSynchronousJ2Diagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · one year, day 0 (mean Sun on the equinox line) to day 365',
  defaults: { perigeeAltitude: 800, inclination: 98.6, eccentricity: 0 },
  controls: [
    { key: 'perigeeAltitude', label: 'Perigee altitude', min: 200, max: 6000, step: 5, unit: 'km' },
    { key: 'inclination', label: 'Inclination i', min: 0, max: 180, step: 0.1, unit: '°' },
    { key: 'eccentricity', label: 'Eccentricity e', min: 0, max: 0.75, step: 0.001 },
  ],
  presets: [
    { label: 'Sun-synchronous (800 km)', params: { perigeeAltitude: 800, inclination: 98.6, eccentricity: 0 } },
    { label: 'Space station (51.6°)', params: { perigeeAltitude: 420, inclination: 51.6, eccentricity: 0 } },
    { label: 'Molniya (63.4°)', params: { perigeeAltitude: 500, inclination: 63.4, eccentricity: 0.741 } },
    { label: 'Polar (90°)', params: { perigeeAltitude: 800, inclination: 90, eccentricity: 0 } },
  ],
  stops: [
    { label: 'Day 0', fraction: 0 },
    { label: 'Day 46', fraction: START },
    { label: 'Day 91', fraction: 0.25 },
    { label: 'Day 183', fraction: 0.5 },
    { label: 'Day 274', fraction: 0.75 },
  ],
  legend: [
    { color: ROSE, label: `Equatorial bulge (drawn ×${DISPLAY_FLATTENING_EXAGGERATION}) and the precession it drives: cone and rate arrow` },
    { color: CYAN, label: 'Orbit, its plane and the plane’s normal' },
    { color: VIOLET, label: 'Line of nodes, ascending node and its travel since day 0' },
    { color: AMBER, label: 'Mean Sun, a uniform clock on the equator, and its travel since day 0' },
    { color: SKY, label: 'Band from mean Sun to ascending node: 15° per hour of local time' },
    { color: WHITE, label: 'Direction of travel at the node; perigee and apsides when e > 0' },
    { color: GREY, label: 'Earth, polar axis and equatorial dial (30° ticks)' },
  ],
  explanation: 'Earth is drawn as a spheroid whose 21.4 km equatorial bulge is exaggerated 40 times; orbit and Earth share one true linear scale. The bulge pulls the orbit plane toward the equator. The orbit carries angular momentum, so its normal moves sideways instead, round a cone about the polar axis at −(3/2) J₂ (R/p)² n cos i. The timeline is one year: the amber arrow is the mean Sun and the violet line is the line of nodes, each with a faint copy left at day 0. When the two have turned through the same angle, the sky-blue arc between them, which is the local solar time at the ascending node, has not changed. The satellite is not animated: it laps the 800 km orbit 5,214 times in the year shown.',
  limitation: 'First-order secular J₂ theory in mean elements: no short-period wobble, no J₂² terms, no J₃ or higher harmonics, no drag, no lunar or solar gravity and no solar radiation pressure. Direct integration of the J₂ equations of motion agrees with the node rate to 0.08%. Local time is measured against the mean Sun, a uniform clock on the equator; the true Sun rides the ecliptic and runs up to 16.4 min ahead of it or 14.2 min behind. The quoted period is Keplerian.',
  readouts(params, fraction = START) {
    const state = precessionState(asControls(params), fraction)
    return [
      { label: 'Node rate dΩ/dt against the mean Sun', value: `${signed(state.nodeRateDegPerDay, 4)}°/day vs ${signed(SUN_RATE_DEG_PER_DAY, 4)}°/day` },
      { label: 'Sun-synchronous inclination for this orbit', value: formatSunSync(state) },
      { label: 'Local solar time at the ascending node', value: `${formatClock(state.localTimeHours)} on day ${state.day.toFixed(0)} · ${formatDrift(state)}` },
      { label: 'Perigee rate dω/dt and Kepler period', value: `${signed(state.perigeeRateDegPerDay, 4)}°/day · ${formatPeriod(state.shape.periodS)}` },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = precessionState(asControls(params), fraction)
    const { shape, inclination, node, node0, argPerigee, argPerigee0, meanSun } = state
    const e = shape.eccentricity
    const s = worldScale(shape.apogeeRadius)
    const earthRadius = s * R_EARTH

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Oblate Earth, polar axis and the equatorial dial the mean Sun runs round.
    const earth = spheroid(earthRadius)
    surfaces.push(earth.surface)
    lines.push(...earth.lines)
    lines.push(...arrow(toWorld([0, 0, -1.8]), toWorld([0, 0, 2.88]), GREY).map(line => ({ ...line, opacity: 0.6 })))
    lines.push({ points: parallel(DIAL_RADIUS, 0, 96), color: GREY, opacity: 0.42 })
    for (let k = 0; k < 12; k++) {
      const t = (TAU * k) / 12
      const inner = k === 0 ? DIAL_RADIUS - 0.14 : DIAL_RADIUS - 0.06
      lines.push({
        points: [toWorld([inner * Math.cos(t), inner * Math.sin(t), 0]), toWorld([(DIAL_RADIUS + 0.07) * Math.cos(t), (DIAL_RADIUS + 0.07) * Math.sin(t), 0])],
        color: GREY,
        opacity: 0.55,
      })
    }

    // 2. Mean Sun on the equator, its day-0 direction and its travel since then.
    const sunDir: ModelVec3 = [Math.cos(meanSun), Math.sin(meanSun), 0]
    lines.push({ points: [toWorld([earthRadius + 0.06, 0, 0]), toWorld([DIAL_RADIUS, 0, 0])], color: AMBER, opacity: 0.42 })
    lines.push(...arrow(scaled(sunDir, earthRadius + 0.06), scaled(sunDir, DIAL_RADIUS), AMBER))
    if (meanSun > 1e-9) lines.push({ points: equatorialArc(DIAL_RADIUS, 0, meanSun), color: AMBER, opacity: 0.85 })
    points.push({ position: scaled(sunDir, DIAL_RADIUS + 0.2), color: AMBER, size: 0.1 })

    // 3. Orbit, its plane and its normal.
    const orbitAt = (nu: number, nodeAngle = node, perigee = argPerigee): Vec3 =>
      scaled(orbitPosition(shape.a, e, inclination, nodeAngle, perigee, nu), s)
    lines.push({ points: Array.from({ length: 121 }, (_, i) => orbitAt((TAU * i) / 120)), color: CYAN, opacity: 0.98 })
    const nodeDir = nodeDirection(node)
    const normal = orbitNormal(inclination, node)
    // The plane patch is the orbit pushed outward by a fixed margin, so it shows past the Earth.
    const planeSegments = 60
    const patch: Vec3[] = Array.from({ length: planeSegments + 1 }, (_, i) => {
      const nu = (TAU * i) / planeSegments
      const position = orbitPosition(shape.a, e, inclination, node, argPerigee, nu)
      const radius = Math.hypot(position[0], position[1], position[2])
      const grow = (radius * s + PLANE_MARGIN) / radius
      return toWorld([position[0] * grow, position[1] * grow, position[2] * grow])
    })
    const patchIndices: number[] = []
    for (let i = 0; i < planeSegments; i++) patchIndices.push(0, 1 + i, 2 + i)
    surfaces.push({ vertices: [[0, 0, 0], ...patch], indices: patchIndices, color: CYAN, opacity: 0.12 })
    lines.push({ points: patch, color: CYAN, opacity: 0.22 })
    const normalTip = scaled(normal, NORMAL_LENGTH)
    lines.push(...arrow([0, 0, 0], normalTip, CYAN))

    // 4. Precession: the cone the normal sweeps about the polar axis, and where its tip is heading.
    lines.push({
      points: parallel(NORMAL_LENGTH * Math.sin(inclination), NORMAL_LENGTH * Math.cos(inclination), 72),
      color: ROSE,
      opacity: 0.5,
    })
    const tipSpeed = state.nodeRateDegPerDay * Math.sin(inclination)
    if (Math.abs(tipSpeed) > 1e-6) {
      const length = Math.sign(tipSpeed) * Math.min(0.85, 0.25 + 0.12 * Math.abs(tipSpeed))
      const tipModel: ModelVec3 = [normal[0] * NORMAL_LENGTH, normal[1] * NORMAL_LENGTH, normal[2] * NORMAL_LENGTH]
      lines.push(...arrow(normalTip, toWorld([tipModel[0] + length * nodeDir[0], tipModel[1] + length * nodeDir[1], tipModel[2]]), ROSE))
    }

    // 5. Line of nodes, ascending node, its day-0 direction and its travel (at most one turn).
    lines.push({ points: [scaled(nodeDir, -NODE_RADIUS), scaled(nodeDir, NODE_RADIUS)], color: VIOLET, opacity: 0.95 })
    lines.push({ points: [[0, 0, 0], scaled(nodeDirection(node0), NODE_RADIUS)], color: VIOLET, opacity: 0.42 })
    const travel = Math.max(-TAU, Math.min(TAU, state.nodeTravel))
    if (Math.abs(travel) > 1e-9) lines.push({ points: equatorialArc(NODE_RADIUS, node - travel, node), color: VIOLET, opacity: 0.8 })
    const nodePoint = orbitAt(-argPerigee)
    points.push({ position: nodePoint, color: VIOLET, size: 0.08 })

    // 6. Mean Sun to ascending node: the local solar time there, as a band now and on day 0.
    const wedge = (from: number, sweep: number, opacity: number): SpatialSurface => {
      const steps = Math.max(2, Math.ceil(Math.abs(sweep) / (6 * DEG)))
      const vertices: Vec3[] = []
      const indices: number[] = []
      for (let i = 0; i <= steps; i++) {
        const t = from + (sweep * i) / steps
        vertices.push(toWorld([LOCAL_TIME_INNER * Math.cos(t), LOCAL_TIME_INNER * Math.sin(t), 0]), toWorld([LOCAL_TIME_RADIUS * Math.cos(t), LOCAL_TIME_RADIUS * Math.sin(t), 0]))
        if (i < steps) indices.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2)
      }
      return { vertices, indices, color: SKY, opacity }
    }
    const sun0 = state.sun0.meanRightAscension
    surfaces.push(wedge(sun0, state.nodeFromSun0, 0.14), wedge(meanSun, state.nodeFromSun, 0.34))
    lines.push({ points: equatorialArc(LOCAL_TIME_RADIUS, sun0, sun0 + state.nodeFromSun0), color: SKY, opacity: 0.45 })
    lines.push({ points: equatorialArc(LOCAL_TIME_RADIUS, meanSun, meanSun + state.nodeFromSun), color: SKY, opacity: 0.98 })

    // 7. Direction of travel through the ascending node; perigee and the line of apsides.
    const justAfter = orbitAt(-argPerigee + 0.02)
    const step = Math.hypot(justAfter[0] - nodePoint[0], justAfter[1] - nodePoint[1], justAfter[2] - nodePoint[2])
    const reach = 0.55 / Math.max(step, 1e-9)
    lines.push(...arrow(nodePoint, [
      nodePoint[0] + (justAfter[0] - nodePoint[0]) * reach,
      nodePoint[1] + (justAfter[1] - nodePoint[1]) * reach,
      nodePoint[2] + (justAfter[2] - nodePoint[2]) * reach,
    ], WHITE))
    if (e > 0.0005) {
      // Live line of apsides, and where it would lie in today's plane had ω not moved since day 0.
      const perigeePoint = orbitAt(0)
      lines.push({ points: [[0, 0, 0], perigeePoint], color: WHITE, opacity: 0.9 })
      lines.push({ points: [[0, 0, 0], orbitAt(Math.PI)], color: WHITE, opacity: 0.5 })
      lines.push({ points: [orbitAt(0, node, argPerigee0), orbitAt(Math.PI, node, argPerigee0)], color: WHITE, opacity: 0.24 })
      points.push({ position: perigeePoint, color: WHITE, size: 0.07 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'node-keeps-pace-with-sun', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'molniya-frozen-perigee', kind: 'scene', params: { perigeeAltitude: 500, inclination: 63.4, eccentricity: 0.741 }, fraction: 0.25, view: 'perspective' },
  { name: 'node-and-perigee-rates', kind: 'plate', fraction: START },
]
