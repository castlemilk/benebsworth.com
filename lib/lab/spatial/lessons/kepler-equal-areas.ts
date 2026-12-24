import { KeplerEqualAreasDiagram } from '../../../../components/lab/spatial/diagrams/kepler-equal-areas'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  AU_PER_YR_TO_KM_S, fixed, keplerState, sampleHodograph, sampleOrbitEllipse,
  type KeplerInput,
} from '../models/kepler-equal-areas'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const INDIGO = '#818cf8'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'
const LIME = '#bef264'
const WHITE = '#eff8ff'

/** Entry timeline fraction: planet sits cleanly on the upper arc between the two wedges. */
export const START = 0.14
/** Exact timeline fraction where the default e = 0.60 orbit crosses the latus rectum (ν = 90°). */
export const LATUS_STOP = (Math.acos(0.6) - 0.6 * 0.8) / TAU
/** World units per AU in the position-space panel on the left. */
export const POS_SCALE = 0.72
/** World centre of the orbital ellipse (left half of stage). */
export const POS_CENTRE: Vec3 = [-1.10, -0.15, 0]
/** World position of the velocity-space origin O_v (right half of stage). */
export const HODO_ORIGIN: Vec3 = [1.75, -0.15, 0]
/** Every drawn vertex stays inside this half-width on all three world axes. */
export const STAGE_LIMIT = 2.95

const inputOf = (params: SpatialParams): KeplerInput => ({
  eccentricity: params.eccentricity,
  semiMajor: params.semiMajor,
  inclinationDeg: params.inclination,
})

/** Map 3D ecliptic coordinates [X, Y, Z] (right-handed, Z up) to world [x, y, z] (y up). */
const eclipticToWorldOffset = ([x, y, z]: Vec3, scale: number): Vec3 => [
  x * scale,
  z * scale,
  -y * scale,
]

/** Map an ecliptic position (relative to the star at F₁) to the left-side position stage. */
export function posToWorld(ecliptic: Vec3, ellipseShiftX: number): Vec3 {
  const [dx, dy, dz] = eclipticToWorldOffset([ecliptic[0] + ellipseShiftX, ecliptic[1], ecliptic[2]], POS_SCALE)
  return [POS_CENTRE[0] + dx, POS_CENTRE[1] + dy, POS_CENTRE[2] + dz]
}

/** Adaptive velocity scale so the hodograph stays legible and inside the right half of the stage. */
export function velocityScale(hodographRadius: number, eccentricity: number): number {
  const maxSpeed = hodographRadius * (1 + eccentricity)
  return Math.min(0.105, 0.95 / Math.max(maxSpeed, 1e-6))
}

/** Map a 3D ecliptic velocity vector into the right-side hodograph stage. */
export function velToWorld(eclipticVel: Vec3, velScale: number): Vec3 {
  const [dx, dy, dz] = eclipticToWorldOffset(eclipticVel, velScale)
  return [HODO_ORIGIN[0] + dx, HODO_ORIGIN[1] + dy, HODO_ORIGIN[2] + dz]
}

/** Build a triangle fan surface from the star at F₁ across an orbital wedge arc. */
function wedgeSurface(starWorld: Vec3, arcWorld: Vec3[], color: string): SpatialSurface {
  const vertices: Vec3[] = [starWorld, ...arcWorld]
  const indices: number[] = []
  for (let i = 1; i < arcWorld.length; i++) {
    indices.push(0, i, i + 1)
  }
  return { vertices, indices, color, opacity: 0.34 }
}

export const lesson: SpatialLesson = {
  slug: 'kepler-equal-areas',
  blogSlug: 'every-orbit-draws-a-perfect-circle-in-velocity-space',
  title: "Kepler's second law and the velocity hodograph",
  category: 'cosmology',
  accent: INDIGO,
  description: 'Sweep two equal-time wedges at perihelion and aphelion with identical area 0.1257 AU² while the velocity vector traces an exact circle of radius 7.8540 AU/yr.',
  diagram: KeplerEqualAreasDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · mean anomaly M (fraction of one orbital period)',
  defaults: { eccentricity: 0.6, semiMajor: 1.0, inclination: 18 },
  controls: [
    { key: 'eccentricity', label: 'Orbital eccentricity e', min: 0, max: 0.85, step: 0.01 },
    { key: 'semiMajor', label: 'Semi-major axis a', min: 0.5, max: 2.0, step: 0.05, unit: ' AU' },
    { key: 'inclination', label: 'Orbital inclination i', min: 0, max: 60, step: 2, unit: '°' },
  ],
  presets: [
    { label: 'Eccentric orbit (e = 0.60)', params: { eccentricity: 0.6, semiMajor: 1.0, inclination: 18 } },
    { label: 'Halley-like comet (e = 0.85)', params: { eccentricity: 0.85, semiMajor: 1.5, inclination: 18 } },
    { label: 'Earth-like (e = 0.02)', params: { eccentricity: 0.02, semiMajor: 1.0, inclination: 0 } },
    { label: 'Mercury (e = 0.21)', params: { eccentricity: 0.21, semiMajor: 0.5, inclination: 8 } },
  ],
  stops: [
    { label: 'Perihelion (fastest)', fraction: 0 },
    { label: 'Latus rectum (90°)', fraction: LATUS_STOP },
    { label: 'Aphelion (slowest)', fraction: 0.5 },
    { label: 'Entry position', fraction: START },
  ],
  legend: [
    { color: INDIGO, label: 'Tilted elliptical orbit and horizontal ecliptic reference ring' },
    { color: AMBER, label: 'Star at focus F₁ and perihelion equal-time wedge (5% of one orbit)' },
    { color: CYAN, label: 'Aphelion equal-time wedge (same duration, identical area ΔA)' },
    { color: ROSE, label: 'Laplace–Runge–Lenz eccentricity vector e⃗ and hodograph centre offset e·v₀' },
    { color: VIOLET, label: 'Exact circular velocity hodograph of radius v₀ = μ / h' },
    { color: LIME, label: 'Planet position r⃗(t) and live velocity vector v⃗(t) in both spaces' },
    { color: WHITE, label: 'Line of apsides, velocity origin O_v and hodograph centre C' },
  ],
  explanation: 'An inverse-square orbit conserves angular momentum h, so the radius vector sweeps area at the constant rate dA/dt = h / 2. On the left, two wedges each span 5% of one orbital period: the amber wedge at perihelion is short and wide, the cyan wedge at aphelion is long and narrow, and their areas match to the last digit. Because the gravitational acceleration points radially with magnitude μ / r² and angular speed is h / r², the velocity change per radian of true anomaly has constant magnitude v₀ = μ / h. Integrating around the orbit produces a perfect circle in velocity space (right), even for the most stretched ellipse. Its centre sits at (0, e·v₀), displaced perpendicular to the rose Laplace–Runge–Lenz vector that points toward perihelion.',
  limitation: 'An ideal two-body point-mass Kepler problem around a 1 M☉ star in AU and Julian years, with no planetary perturbations, general-relativistic perihelion precession, or solar radiation pressure. The line of nodes is aligned with the line of apsides (argument of periapsis ω = 0°) so inclination tilts the orbit cleanly about the major axis. The semi-major axis slider stops at 0.50 AU, so the Mercury preset matches Mercury’s eccentricity (0.21) and inclination (8°) at a = 0.50 AU rather than 0.387 AU, and the Halley-like preset sits at e = 0.85, a = 1.50 AU rather than Halley’s e = 0.967, a = 17.8 AU so both foci stay clearly visible.',
  readouts(params, fraction = START) {
    const state = keplerState(inputOf(params), fraction)
    const { orbit, point } = state
    const kmPerSec = point.speed * AU_PER_YR_TO_KM_S
    return [
      {
        label: 'Areal velocity dA/dt = h / 2 (constant)',
        value: `${fixed(orbit.arealVelocity, 4)} AU²/yr (5% wedge ΔA = ${fixed(orbit.wedgeArea, 4)} AU²)`,
      },
      {
        label: 'Hodograph circle radius v₀ and offset e·v₀',
        value: `v₀ = ${fixed(orbit.hodographRadius, 4)} AU/yr, centre (0, ${fixed(orbit.hodographCentreY, 4)})`,
      },
      {
        label: 'Live distance from hodograph centre |v⃗ − C|',
        value: `${fixed(point.hodographDistance, 4)} AU/yr (speed ${fixed(point.speed, 4)} AU/yr, ${fixed(kmPerSec, 1)} km/s)`,
      },
      {
        label: 'Orbital position and equal-time wedge spans',
        value: `r = ${fixed(point.r, 4)} AU at ν = ${fixed(point.trueAnomalyDeg, 1)}° (${fixed(orbit.perihelionWedgeSpanDeg, 1)}° vs ${fixed(orbit.aphelionWedgeSpanDeg, 1)}°)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = keplerState(inputOf(params), fraction)
    const { orbit, point, perihelionWedge, aphelionWedge } = state
    const shiftX = orbit.semiMajor * orbit.eccentricity
    const vScale = velocityScale(orbit.hodographRadius, orbit.eccentricity)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const toPos = (ecl: Vec3) => posToWorld(ecl, shiftX)
    const toVel = (eclV: Vec3) => velToWorld(eclV, vScale)

    const starWorld = toPos([0, 0, 0])

    // Horizontal ecliptic reference ring around the ellipse centre so 3D inclination reads immediately.
    const refR = orbit.semiMajor * POS_SCALE
    const eclipticRing: Vec3[] = Array.from({ length: 73 }, (_, i) => {
      const ang = (TAU * i) / 72
      return [POS_CENTRE[0] + refR * Math.cos(ang), POS_CENTRE[1], POS_CENTRE[2] - refR * Math.sin(ang)]
    })
    lines.push({ points: eclipticRing, color: INDIGO, opacity: 0.25 })

    // Line of apsides (major axis) connecting aphelion to perihelion.
    const periWorld = toPos([orbit.perihelion, 0, 0])
    const aphWorld = toPos([-orbit.aphelion, 0, 0])
    lines.push({ points: [aphWorld, periWorld], color: WHITE, opacity: 0.35 })

    // Full tilted elliptical orbit.
    const orbitPts = sampleOrbitEllipse(orbit, 128).ecliptic.map(toPos)
    lines.push({ points: orbitPts, color: INDIGO, opacity: 0.95 })

    // Equal-time swept wedges: perihelion (amber) and aphelion (cyan).
    const periArcW = perihelionWedge.arcEcliptic.map(toPos)
    const aphArcW = aphelionWedge.arcEcliptic.map(toPos)
    surfaces.push(wedgeSurface(starWorld, periArcW, AMBER))
    surfaces.push(wedgeSurface(starWorld, aphArcW, CYAN))
    lines.push(
      { points: [starWorld, periArcW[0]], color: AMBER, opacity: 0.9 },
      { points: [starWorld, periArcW[periArcW.length - 1]], color: AMBER, opacity: 0.9 },
      { points: periArcW, color: AMBER, opacity: 1 },
      { points: [starWorld, aphArcW[0]], color: CYAN, opacity: 0.9 },
      { points: [starWorld, aphArcW[aphArcW.length - 1]], color: CYAN, opacity: 0.9 },
      { points: aphArcW, color: CYAN, opacity: 1 },
    )

    // Laplace–Runge–Lenz eccentricity vector pointing from star toward perihelion.
    const lrlTip = toPos([Math.max(0.12, orbit.eccentricity * orbit.semiMajor * 0.55), 0, 0])
    if (orbit.eccentricity > 0.005) {
      lines.push(...arrow(starWorld, lrlTip, ROSE))
    }

    // Live planet position r⃗(t) and parallel velocity arrow in position space.
    const planetWorld = toPos(point.eclipticPos)
    lines.push({ points: [starWorld, planetWorld], color: LIME, opacity: 0.85 })
    const tangentScale = Math.min(vScale * 0.55, 0.55 / Math.max(point.speed, 1e-6))
    const velOffset = eclipticToWorldOffset(point.eclipticVel, tangentScale)
    const planetVelTip: Vec3 = [planetWorld[0] + velOffset[0], planetWorld[1] + velOffset[1], planetWorld[2] + velOffset[2]]
    lines.push(...arrow(planetWorld, planetVelTip, LIME))

    // Star and planet markers.
    points.push(
      { position: starWorld, color: AMBER, size: 0.095 },
      { position: planetWorld, color: LIME, size: 0.075 },
    )

    // Right side: velocity hodograph in a parallel plane tilted by the same inclination i.
    const hodoPts = sampleHodograph(orbit, 96).ecliptic.map(toVel)
    const hodoOrigin = HODO_ORIGIN
    const hodoCentre = toVel([0, orbit.hodographCentreY * Math.cos(orbit.inclination), orbit.hodographCentreY * Math.sin(orbit.inclination)])
    const hodoTip = toVel(point.eclipticVel)

    // Subtle velocity-space axes (v_x and v_y in the tilted orbital plane).
    const axisSpan = orbit.hodographRadius * 1.15
    const vxNeg = toVel([-axisSpan, 0, 0])
    const vxPos = toVel([axisSpan, 0, 0])
    const vyNeg = toVel([0, -axisSpan * Math.cos(orbit.inclination), -axisSpan * Math.sin(orbit.inclination)])
    const vyPos = toVel([0, (orbit.hodographCentreY + axisSpan) * Math.cos(orbit.inclination), (orbit.hodographCentreY + axisSpan) * Math.sin(orbit.inclination)])
    lines.push(
      { points: [vxNeg, vxPos], color: WHITE, opacity: 0.25 },
      { points: [vyNeg, vyPos], color: WHITE, opacity: 0.25 },
    )

    // Filled translucent hodograph disc so its exact circularity stands out in 3D.
    surfaces.push({
      vertices: [hodoCentre, ...hodoPts],
      indices: Array.from({ length: hodoPts.length - 1 }, (_, i) => [0, i + 1, i + 2]).flat(),
      color: VIOLET,
      opacity: 0.12,
    })
    lines.push({ points: hodoPts, color: VIOLET, opacity: 1 })

    // Hodograph centre shift vector (0, e·v₀) perpendicular to the LRL vector.
    if (orbit.eccentricity > 0.005) {
      lines.push(...arrow(hodoOrigin, hodoCentre, ROSE))
    }

    // Constant radius vector from hodograph centre C to live velocity tip v⃗(t).
    lines.push({ points: [hodoCentre, hodoTip], color: VIOLET, opacity: 0.75 })

    // Live velocity vector v⃗(t) from origin O_v to the circle.
    lines.push(...arrow(hodoOrigin, hodoTip, LIME))

    // Velocity origin, hodograph centre, and live velocity tip markers.
    points.push(
      { position: hodoOrigin, color: WHITE, size: 0.055 },
      { position: hodoCentre, color: ROSE, size: 0.055 },
      { position: hodoTip, color: LIME, size: 0.075 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'eccentric-orbit-and-hodograph', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'halley-comet-velocity-shift', kind: 'scene', params: { eccentricity: 0.85, semiMajor: 1.5, inclination: 18 }, fraction: 0.08, view: 'perspective' },
  { name: 'position-and-velocity-space', kind: 'plate', fraction: START },
]
