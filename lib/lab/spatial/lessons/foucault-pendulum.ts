import { FoucaultPendulumDiagram } from '../../../../components/lab/spatial/diagrams/foucault-pendulum'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  PEG_COUNT,
  foucaultState,
  sphereFrame,
  transportedTangent,
  type Complex,
} from '../models/foucault-pendulum'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b16cea'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** Floor centre, outer compass radius and overhead pivot height in world units. */
export const FLOOR_CENTRE: Vec3 = [0.48, -1.25, -0.18]
export const FLOOR_RADIUS = 1.56
export const ROSETTE_RADIUS = 1.38
export const PENDULUM_LENGTH = 3.55
export const PIVOT: Vec3 = [FLOOR_CENTRE[0], FLOOR_CENTRE[1] + PENDULUM_LENGTH, FLOOR_CENTRE[2]]

/** Inset Earth sphere placed at mid-left, clear of the pendulum rig in all three camera views. */
export const EARTH_CENTRE: Vec3 = [-2.0, 0.35, 0.85]
export const EARTH_RADIUS = 0.72
/** Starting longitude on the inset Earth so the active site sits prominently on the front hemisphere at u = 0.5. */
const EARTH_PHI0 = 2.05

const START = 0.5

/** Map complex floor coordinate [east, north] (unit outer radius) to a point on the horizontal compass floor. */
export function toFloorWorld([east, north]: Complex, radius = ROSETTE_RADIUS, lift = 0): Vec3 {
  return [FLOOR_CENTRE[0] + east * radius, FLOOR_CENTRE[1] + lift, FLOOR_CENTRE[2] - north * radius]
}

/** True spherical-cap bob position hanging from PIVOT at floor coordinates [east, north]. */
function bobPosition([east, north]: Complex): Vec3 {
  const dx = east * ROSETTE_RADIUS
  const dz = -north * ROSETTE_RADIUS
  const drop = Math.sqrt(Math.max(0.2, PENDULUM_LENGTH * PENDULUM_LENGTH - dx * dx - dz * dz))
  return [PIVOT[0] + dx, PIVOT[1] - drop, PIVOT[2] + dz]
}

/** Map a unit direction on S² onto the inset Earth sphere. */
function onEarth(dir: Vec3, scale = 1): Vec3 {
  return [
    EARTH_CENTRE[0] + dir[0] * EARTH_RADIUS * scale,
    EARTH_CENTRE[1] + dir[1] * EARTH_RADIUS * scale,
    EARTH_CENTRE[2] + dir[2] * EARTH_RADIUS * scale,
  ]
}

const circle = (segments: number, fn: (angle: number) => Vec3): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => fn((TAU * i) / segments))

/** Static translucent floor disc mesh (36 triangles). */
const floorDiscSurface: SpatialSurface = (() => {
  const n = 36
  const vertices: Vec3[] = [FLOOR_CENTRE]
  const indices: number[] = []
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n
    vertices.push(toFloorWorld([Math.cos(a), Math.sin(a)], FLOOR_RADIUS))
    indices.push(0, 1 + i, 1 + ((i + 1) % n))
  }
  return { vertices, indices, color: GREY, opacity: 0.09 }
})()

/** Static translucent inset Earth sphere mesh (12 × 24 grid = 576 triangles). */
const earthSphereSurface: SpatialSurface = (() => {
  const rows = 12, cols = 24
  const vertices: Vec3[] = [], indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const lat = Math.PI / 2 - (Math.PI * i) / rows
    for (let j = 0; j < cols; j++) {
      const lon = (TAU * j) / cols
      vertices.push(onEarth(sphereFrame(lat, lon).radial))
      if (i < rows) {
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices, color: GREY, opacity: 0.08 }
})()

/** Translucent northern spherical cap surface bounded by latitude λ, illustrating Ω_N = 2π(1 − sin λ). */
function northernCapSurface(latitudeRad: number): SpatialSurface | undefined {
  const colatitude = Math.PI / 2 - latitudeRad
  if (colatitude < 0.03) return undefined
  const rows = 8, cols = 24
  const vertices: Vec3[] = [], indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const lat = Math.PI / 2 - (colatitude * i) / rows
    for (let j = 0; j < cols; j++) {
      const lon = (TAU * j) / cols
      vertices.push(onEarth(sphereFrame(lat, lon).radial, 1.006))
      if (i < rows) {
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices, color: CYAN, opacity: 0.16 }
}

/** Swept precession sector on the compass floor from initial East (0) to current precession angle ψ. */
function sweptWedgeSurface(precessionRad: number): SpatialSurface | undefined {
  const span = Math.min(Math.abs(precessionRad), TAU)
  if (span < 0.02) return undefined
  const steps = Math.max(4, Math.ceil((span / TAU) * 48))
  const sign = precessionRad < 0 ? -1 : 1
  const vertices: Vec3[] = [toFloorWorld([0, 0], ROSETTE_RADIUS, 0.008)]
  const indices: number[] = []
  for (let i = 0; i <= steps; i++) {
    const angle = (sign * span * i) / steps
    vertices.push(toFloorWorld([Math.cos(angle), Math.sin(angle)], ROSETTE_RADIUS, 0.008))
    if (i < steps) indices.push(0, 1 + i, 2 + i)
  }
  return { vertices, indices, color: VIOLET, opacity: 0.1 }
}

/** Static dial markings and architectural Panthéon-style dome arch in the E-W vertical plane. */
const staticRigLines: SpatialLine[] = (() => {
  const lines: SpatialLine[] = []
  // Outer compass dial and rosette turning-point ring.
  lines.push({ points: circle(64, a => toFloorWorld([Math.cos(a), Math.sin(a)], FLOOR_RADIUS)), color: WHITE, opacity: 0.58 })
  lines.push({ points: circle(64, a => toFloorWorld([Math.cos(a), Math.sin(a)], ROSETTE_RADIUS)), color: WHITE, opacity: 0.28 })
  // Cardinal N-S and E-W floor axes + 12 radial compass hour/30° ticks.
  lines.push({ points: [toFloorWorld([-1, 0], FLOOR_RADIUS), toFloorWorld([1, 0], FLOOR_RADIUS)], color: WHITE, opacity: 0.25 })
  lines.push({ points: [toFloorWorld([0, -1], FLOOR_RADIUS), toFloorWorld([0, 1], FLOOR_RADIUS)], color: WHITE, opacity: 0.25 })
  for (let k = 0; k < 12; k++) {
    const a = (TAU * k) / 12
    const inner = k % 3 === 0 ? FLOOR_RADIUS - 0.16 : FLOOR_RADIUS - 0.09
    lines.push({
      points: [toFloorWorld([Math.cos(a), Math.sin(a)], inner), toFloorWorld([Math.cos(a), Math.sin(a)], FLOOR_RADIUS)],
      color: WHITE,
      opacity: k % 3 === 0 ? 0.72 : 0.4,
    })
  }
  // North chevron marker outside the compass rim at +North (world −z).
  lines.push({
    points: [
      toFloorWorld([-0.08, 1.03], FLOOR_RADIUS),
      toFloorWorld([0, 1.12], FLOOR_RADIUS),
      toFloorWorld([0.08, 1.03], FLOOR_RADIUS),
    ],
    color: WHITE,
    opacity: 0.85,
  })
  // Suspension arch in the E-W vertical plane (projects cleanly onto the E-W axis in top view).
  const archSpan = FLOOR_RADIUS + 0.08
  lines.push({
    points: Array.from({ length: 33 }, (_, i) => {
      const t = (Math.PI * i) / 32
      return [
        FLOOR_CENTRE[0] + archSpan * Math.cos(t),
        FLOOR_CENTRE[1] + PENDULUM_LENGTH * Math.sin(t),
        FLOOR_CENTRE[2],
      ]
    }),
    color: WHITE,
    opacity: 0.34,
  })
  // Vertical plumb reference line from pivot to floor centre.
  lines.push({ points: [PIVOT, FLOOR_CENTRE], color: WHITE, opacity: 0.2 })
  return lines
})()

export const lesson: SpatialLesson = {
  slug: 'foucault-pendulum',
  blogSlug: 'the-floor-turns-under-a-pendulum-slower-than-the-earth',
  title: 'Foucault pendulum precession',
  category: 'physics',
  description: 'Watch a pendulum plane turn slower than the Earth and match its daily drift to the solid angle enclosed by its latitude.',
  accent: VIOLET,
  diagram: FoucaultPendulumDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · elapsed fraction of one sidereal day (0 to 23.93 h)',
  defaults: { latitude: 48.85, release: 0, spin: 0.14 },
  controls: [
    { key: 'latitude', label: 'Latitude λ (+ north, − south)', min: -90, max: 90, step: 0.01, unit: '°' },
    {
      key: 'release',
      label: 'Release mode',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Rest at rim', value: 0 },
        { label: 'Impulse at centre', value: 1 },
      ],
    },
    { key: 'spin', label: 'Visual rotation ratio Ω_vis / ω₀', min: 0.04, max: 0.24, step: 0.01 },
  ],
  presets: [
    { label: 'Paris Panthéon (48.85°N)', params: { latitude: 48.85, release: 0, spin: 0.14 } },
    { label: 'Sydney (33.87°S, anticlockwise)', params: { latitude: -33.87, release: 0, spin: 0.14 } },
    { label: 'Equator (0°, no precession)', params: { latitude: 0, release: 0, spin: 0.14 } },
    { label: 'Impulse at centre (Paris)', params: { latitude: 48.85, release: 1, spin: 0.14 } },
  ],
  stops: [
    { label: 'Release (0 h)', fraction: 0 },
    { label: 'Quarter sidereal day (6.0 h)', fraction: 0.25 },
    { label: 'Half sidereal day (12.0 h)', fraction: START },
    { label: 'One sidereal day (23.9 h)', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: 'Traced floor rosette and swept precession sector' },
    { color: AMBER, label: 'Pendulum wire, bob, current swing plane and transported arrow' },
    { color: CYAN, label: 'Initial East reference, latitude ring and northern spherical cap Ω' },
    { color: ROSE, label: 'Standing compass pegs still awaiting the swing plane' },
    { color: WHITE, label: 'Suspension arch, compass graduations and Earth spin axis' },
    { color: GREY, label: 'Compass floor, knocked-down pegs and inset Earth sphere' },
  ],
  explanation: 'A tall pendulum swings above a graduated compass floor while the inset Earth sphere at left completes one sidereal rotation over the timeline. The bob traces a violet rosette whose swing plane turns clockwise in the northern hemisphere and anticlockwise in the south at 15.04 sin λ degrees per hour, knocking down pegs around the rim as it sweeps past. On the Earth sphere, the cyan cap marks the enclosed solid angle 2π(1 − sin λ), and the amber tangent arrow undergoes parallel transport around the latitude ring so its daily rotation matches the floor drift.',
  limitation: 'Exact small-angle linear solution of z″ + 2 i Ω_z z′ + ω₀² z = 0 with visual rotation ratio Ω_vis / ω₀ exaggerated so individual petals, rim cusps and centre misses stay legible within one sidereal day. Real pendulums have Ω_E / ω₀ near 10⁻⁴ and also experience finite-amplitude Airy precession, air drag and suspension anisotropy, none of which appear here.',
  readouts(params, fraction = START) {
    const state = foucaultState({ latitude: params.latitude, release: params.release, spin: params.spin }, fraction)
    const { metrics } = state
    const isEquator = !Number.isFinite(metrics.periodHours)
    const sense = isEquator ? 'no precession' : metrics.sinLat > 0 ? 'clockwise' : 'anticlockwise'
    const shortSense = isEquator ? '' : metrics.sinLat > 0 ? ' CW' : ' CCW'
    const rateSigned = `${metrics.clockwiseRateDegPerHour < -1e-9 ? '−' : metrics.clockwiseRateDegPerHour > 1e-9 ? '+' : ''}${Math.abs(metrics.clockwiseRateDegPerHour).toFixed(2)}°/h`
    const capDetail = metrics.sinLat >= 0
      ? `${metrics.northCapDegrees.toFixed(1)}° short of 360°`
      : `southern cap ${metrics.southCapSolidAngle.toFixed(3)} sr · ${(360 - Math.abs(metrics.dailyTurnDeg)).toFixed(1)}°`
    return [
      {
        label: 'Foucault period T_p and rate',
        value: isEquator
          ? 'unbounded · no precession (0.00°/h)'
          : `${metrics.periodHours.toFixed(2)} h ${sense} (${rateSigned})`,
      },
      {
        label: 'Swing plane turn at elapsed sidereal time',
        value: `${Math.abs(state.precessionDeg).toFixed(1)}°${shortSense} at ${state.elapsedHours.toFixed(2)} h (${Math.abs(metrics.dailyTurnDeg).toFixed(1)}°/day)`,
      },
      {
        label: 'Northern cap solid angle Ω = 2π(1 − sin λ)',
        value: `${metrics.northCapSolidAngle.toFixed(3)} sr (${capDetail})`,
      },
      {
        label: `Release rosette (visual Ω_vis/ω₀ = ${state.spin.toFixed(2)})`,
        value: state.release === 0
          ? `cusps · miss ${state.centreMissFraction.toFixed(3)} A · rim speed 0.000 v₀`
          : `loops · miss 0.000 A · rim speed ${state.rimSpeedFraction.toFixed(3)} v₀`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.max(0, Math.min(1, phase / TAU))
    const state = foucaultState({ latitude: params.latitude, release: params.release, spin: params.spin }, fraction)
    const { metrics } = state
    const lines: SpatialLine[] = [...staticRigLines]
    const points: SpatialPoint[] = [{ position: PIVOT, color: WHITE, size: 0.055 }]
    const surfaces: SpatialSurface[] = [floorDiscSurface, earthSphereSurface]

    const wedge = sweptWedgeSurface(state.precessionRad)
    if (wedge) surfaces.push(wedge)
    const cap = northernCapSurface(metrics.latitudeRad)
    if (cap) surfaces.push(cap)

    // Full-day ghost rosette and active traced rosette on the floor.
    lines.push({
      points: state.fullRosette.map(p => toFloorWorld(p, ROSETTE_RADIUS, 0.012)),
      color: VIOLET,
      opacity: 0.25,
    })
    lines.push({
      points: state.activeRosette.map(p => toFloorWorld(p, ROSETTE_RADIUS, 0.02)),
      color: VIOLET,
      opacity: 0.96,
    })

    // Initial East reference line (cyan) and current swing-plane heading arrow (amber).
    lines.push({
      points: [toFloorWorld([-1, 0], FLOOR_RADIUS, 0.018), toFloorWorld([1, 0], FLOOR_RADIUS, 0.018)],
      color: CYAN,
      opacity: 0.72,
    })
    lines.push(...arrow(toFloorWorld([0, 0], FLOOR_RADIUS, 0.022), toFloorWorld([1.06, 0], FLOOR_RADIUS, 0.022), CYAN))

    const cosP = Math.cos(state.precessionRad), sinP = Math.sin(state.precessionRad)
    lines.push({
      points: [
        toFloorWorld([-cosP, -sinP], FLOOR_RADIUS, 0.026),
        toFloorWorld([cosP, sinP], FLOOR_RADIUS, 0.026),
      ],
      color: AMBER,
      opacity: 0.88,
    })
    lines.push(
      ...arrow(
        toFloorWorld([0, 0], FLOOR_RADIUS, 0.028),
        toFloorWorld([1.04 * cosP, 1.04 * sinP], FLOOR_RADIUS, 0.028),
        AMBER,
      ),
    )

    // 24 knock-down compass pegs around the rim (upright rose when waiting, knocked grey outward when swept).
    const pegBaseR = ROSETTE_RADIUS + 0.08
    const pegLength = 0.2
    for (let k = 0; k < PEG_COUNT; k++) {
      const a = (TAU * k) / PEG_COUNT
      const ca = Math.cos(a), sa = Math.sin(a)
      const base = toFloorWorld([ca, sa], pegBaseR, 0)
      const knocked = state.knockedPegs[k]
      const tip: Vec3 = knocked
        ? toFloorWorld([ca, sa], pegBaseR + pegLength, 0.025)
        : [base[0], base[1] + pegLength, base[2]]
      const color = knocked ? GREY : ROSE
      lines.push({ points: [base, tip], color, opacity: knocked ? 0.55 : 0.95 })
      points.push({ position: tip, color, size: knocked ? 0.026 : 0.036 })
    }

    // Pendulum suspension wire, bob and plumb drop shadow onto the rosette.
    const bob = bobPosition(state.current.position)
    const floorShadow = toFloorWorld(state.current.position, ROSETTE_RADIUS, 0.022)
    lines.push({ points: [PIVOT, bob], color: AMBER, opacity: 0.98 })
    lines.push({ points: [bob, floorShadow], color: VIOLET, opacity: 0.45 })
    points.push({ position: bob, color: AMBER, size: 0.105 })
    points.push({ position: floorShadow, color: VIOLET, size: 0.05 })

    // Inset Earth sphere: equator, meridians turning with Earth, spin axis, latitude ring, transported arrow.
    const deltaPhi = TAU * fraction
    lines.push({ points: circle(48, lon => onEarth(sphereFrame(0, lon).radial)), color: GREY, opacity: 0.5 })
    for (let m = 0; m < 4; m++) {
      const lon = EARTH_PHI0 + deltaPhi + (Math.PI * m) / 4
      lines.push({
        points: circle(36, a => onEarth([Math.cos(a) * Math.cos(lon), Math.sin(a), -Math.cos(a) * Math.sin(lon)])),
        color: GREY,
        opacity: 0.34,
      })
    }
    // Earth spin axis (south-to-north white arrow).
    lines.push(...arrow(onEarth([0, -1, 0], 1.24), onEarth([0, 1, 0], 1.28), WHITE))
    points.push(
      { position: onEarth([0, 1, 0]), color: WHITE, size: 0.04 },
      { position: onEarth([0, -1, 0]), color: WHITE, size: 0.036 },
    )

    // Latitude ring (cyan) + swept arc along the latitude ring up to current Earth longitude.
    if (Math.abs(metrics.latitudeDeg) < 89.5) {
      lines.push({
        points: circle(48, lon => onEarth(sphereFrame(metrics.latitudeRad, lon).radial, 1.012)),
        color: CYAN,
        opacity: 0.9,
      })
    }
    const startFrame = sphereFrame(metrics.latitudeRad, EARTH_PHI0)
    const siteFrame = sphereFrame(metrics.latitudeRad, EARTH_PHI0 + deltaPhi)
    const startSite = onEarth(startFrame.radial, 1.02)
    const curSite = onEarth(siteFrame.radial, 1.02)
    const arrowScale = 0.46

    // Initial East reference tangent arrow at starting site (cyan) and transported swing arrow at active site (amber).
    const startTip: Vec3 = [
      startSite[0] + startFrame.east[0] * arrowScale,
      startSite[1] + startFrame.east[1] * arrowScale,
      startSite[2] + startFrame.east[2] * arrowScale,
    ]
    lines.push(...arrow(startSite, startTip, CYAN))

    const transported = transportedTangent(metrics.latitudeRad, EARTH_PHI0, deltaPhi)
    const curTip: Vec3 = [
      curSite[0] + transported[0] * arrowScale,
      curSite[1] + transported[1] * arrowScale,
      curSite[2] + transported[2] * arrowScale,
    ]
    lines.push(...arrow(curSite, curTip, AMBER))
    points.push(
      { position: startSite, color: CYAN, size: 0.048 },
      { position: curSite, color: AMBER, size: 0.062 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'paris-rosette-and-globe', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'impulse-loops-top', kind: 'scene', params: { release: 1 }, fraction: START, view: 'top' },
  { name: 'latitude-rate-and-rosette', kind: 'plate', fraction: START },
]
