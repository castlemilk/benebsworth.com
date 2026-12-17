import { MilankovitchInsolationDiagram } from '../../../../components/lab/spatial/diagrams/milankovitch-insolation'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  PRESENT_ORBIT,
  TARGET_LATITUDE_DEG,
  orbitalState,
  sunsetHourAngle,
  type OrbitalParams,
} from '../models/milankovitch-insolation'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#38bdf8'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'
const GREY = '#9199ae'

/** June solstice (λ_s = 90°) sits at fraction 0.25 of the solar-longitude cycle. */
export const JUNE_SOLSTICE_FRACTION = 0.25
/** World-space semi-major axis of Earth's orbit, centred at the origin so all states fit inside ±3.12. */
export const ORBIT_SEMI_MAJOR = 2.36
/** Visual exaggeration factor for eccentricity e ∈ [0, 0.06], capped at 0.48 so perihelion never clips the Sun. */
export const ECCENTRICITY_VIS_SCALE = 8.0
export const ECCENTRICITY_VIS_CAP = 0.48
/** Azimuth turning the ecliptic so June solstice sits right of centre with obliquity seen in full profile. */
const STAGE_AZIMUTH = 124 * DEG
const SUN_RADIUS = 0.24
const EARTH_RADIUS = 0.54
const EQUATOR_RADIUS = 0.72
const SPIN_HALF_LENGTH = 0.78
const PHI_65 = TARGET_LATITUDE_DEG * DEG

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const normalize = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2])
  return len > 1e-12 ? [v[0] / len, v[1] / len, v[2] / len] : [1, 0, 0]
}

/** Unit vector in the horizontal ecliptic plane, rotating anticlockwise about +y as angle grows. */
const eclipticDir = (angleRad: number): Vec3 => [Math.cos(angleRad), 0, -Math.sin(angleRad)]
/** Unit vector from Earth to the Sun at geocentric solar longitude λ_s. */
export const earthToSunDirection = (lambdaRad: number): Vec3 => eclipticDir(lambdaRad + STAGE_AZIMUTH)
/** Unit vector of Earth's North spin pole, tilted by ε toward the Sun at June solstice (λ_s = 90°). */
export const spinAxisVector = (obliquityRad: number): Vec3 => {
  const juneToSun = earthToSunDirection(Math.PI / 2)
  return add([0, Math.cos(obliquityRad), 0], scale(juneToSun, Math.sin(obliquityRad)))
}
/** Visually exaggerated eccentricity used solely for the drawn ellipse; all physics uses true e. */
export const visualEccentricity = (e: number) => Math.min(ECCENTRICITY_VIS_CAP, Math.max(0, e * ECCENTRICITY_VIS_SCALE))

/** Precomputed unit-sphere meshes so Sun and Earth build with zero per-frame trig overhead. */
function makeUnitSphere(rows: number, cols: number): { vertices: Vec3[]; indices: number[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const polar = (Math.PI * i) / rows
    const sinP = Math.sin(polar)
    const cosP = Math.cos(polar)
    for (let j = 0; j < cols; j++) {
      const az = (TAU * j) / cols
      vertices.push([sinP * Math.cos(az), cosP, -sinP * Math.sin(az)])
      if (i < rows) {
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices }
}

const SUN_UNIT_MESH = makeUnitSphere(8, 16)
const EARTH_UNIT_MESH = makeUnitSphere(12, 22)

function placeSphere(mesh: { vertices: Vec3[]; indices: number[] }, centre: Vec3, radius: number, color: string, opacity: number): SpatialSurface {
  return {
    vertices: mesh.vertices.map(v => add(centre, scale(v, radius))),
    indices: mesh.indices,
    color,
    opacity,
  }
}

/** Sunlit hemisphere cap on Earth around unit direction `toSun`, with orthonormal tangent vectors `t1`, `t2`. */
function sunlitCapSurface(centre: Vec3, radius: number, toSun: Vec3, t1: Vec3, t2: Vec3): SpatialSurface {
  const rows = 7
  const cols = 20
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const theta = ((Math.PI / 2) * i) / rows
    const cT = Math.cos(theta)
    const sT = Math.sin(theta)
    for (let j = 0; j < cols; j++) {
      const phi = (TAU * j) / cols
      const radial = add(scale(t1, Math.cos(phi)), scale(t2, Math.sin(phi)))
      const dir = add(scale(toSun, cT), scale(radial, sT))
      vertices.push(add(centre, scale(dir, radius)))
      if (i < rows) {
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices, color: AMBER, opacity: 0.14 }
}

/** Static circular e = 0 reference orbit and solstice/equinox ecliptic axes. */
const REFERENCE_RING: Vec3[] = Array.from({ length: 73 }, (_, i) => scale(eclipticDir((TAU * i) / 72), ORBIT_SEMI_MAJOR))
const SEASON_AXES: SpatialLine[] = [
  { points: [scale(earthToSunDirection(0), -ORBIT_SEMI_MAJOR), scale(earthToSunDirection(0), ORBIT_SEMI_MAJOR)], color: GREY, opacity: 0.22 },
  { points: [scale(earthToSunDirection(Math.PI / 2), -ORBIT_SEMI_MAJOR), scale(earthToSunDirection(Math.PI / 2), ORBIT_SEMI_MAJOR)], color: GREY, opacity: 0.26 },
]

function circleInPlane(centre: Vec3, radius: number, u: Vec3, v: Vec3, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = (TAU * i) / segments
    return add(centre, add(scale(u, radius * Math.cos(a)), scale(v, radius * Math.sin(a))))
  })
}

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

const toOrbit = (params: Record<string, number>): OrbitalParams => ({
  obliquity: params.obliquity,
  eccentricity: params.eccentricity,
  perihelion: params.perihelion,
})

export const lesson: SpatialLesson = {
  slug: 'milankovitch-insolation',
  blogSlug: 'why-a-circular-orbit-wont-stop-ice-ages',
  title: 'Milankovitch orbital forcing',
  category: 'earth',
  description: 'Combine Earth’s eccentricity, obliquity and axial precession and measure why 65°N summer insolation swings by over 100 W/m².',
  accent: SKY,
  diagram: MilankovitchInsolationDiagram,
  cameraDistance: 7.8,
  inspectionStart: JUNE_SOLSTICE_FRACTION,
  timelineLabel: 'Animation timeline · Earth’s orbital year (solar longitude λ_s, March to March)',
  defaults: {
    obliquity: PRESENT_ORBIT.obliquity,
    eccentricity: PRESENT_ORBIT.eccentricity,
    perihelion: PRESENT_ORBIT.perihelion,
  },
  controls: [
    { key: 'obliquity', label: 'Axial tilt (obliquity), ε', min: 22.0, max: 24.5, step: 0.02, unit: '°' },
    { key: 'eccentricity', label: 'Orbital eccentricity, e', min: 0, max: 0.06, step: 0.0001 },
    { key: 'perihelion', label: 'Perihelion longitude, ϖ', min: 0, max: 360, step: 0.1, unit: '°' },
  ],
  presets: [
    { label: 'Present day', params: { obliquity: PRESENT_ORBIT.obliquity, eccentricity: PRESENT_ORBIT.eccentricity, perihelion: PRESENT_ORBIT.perihelion } },
    { label: 'Circular, low tilt (e = 0)', params: { obliquity: 22.1, eccentricity: 0, perihelion: 90 } },
    { label: 'Glacial trigger (cold summer)', params: { obliquity: 22.1, eccentricity: 0.05, perihelion: 90 } },
    { label: 'Warm interglacial (hot summer)', params: { obliquity: 24.5, eccentricity: 0.05, perihelion: 270 } },
  ],
  stops: [
    { label: 'March equinox', fraction: 0 },
    { label: 'June solstice', fraction: JUNE_SOLSTICE_FRACTION },
    { label: 'September equinox', fraction: 0.5 },
    { label: 'December solstice', fraction: 0.75 },
  ],
  legend: [
    { color: AMBER, label: 'Sun, incoming solar rays and sunlit hemisphere' },
    { color: CYAN, label: '65°N latitude ring (bright arc sunlit) and local noon' },
    { color: SKY, label: 'Eccentric Earth orbit (exaggerated) and Earth’s globe' },
    { color: WHITE, label: 'Spin axis rod (north pole marked) and equatorial plane' },
    { color: ROSE, label: 'Perihelion (closest approach)' },
    { color: VIOLET, label: 'Aphelion (farthest point)' },
    { color: GREY, label: 'Circular e = 0 reference orbit, ecliptic normal and terminator' },
  ],
  explanation: 'The Sun sits at one focus of Earth’s orbit (blue), with the grey circle marking a circular e = 0 path for comparison. Earth orbits anticlockwise while its white spin axis stays fixed in inertial space, tilting by the true obliquity ε. At June solstice the cyan 65°N circle leans toward the amber solar rays so its bright sunlit arc spans more than twenty hours, while perihelion (rose) and aphelion (violet) mark the orbital extremes. Raise obliquity or switch between Glacial trigger and Warm interglacial to see 65°N June insolation jump by 140 W/m² while the global annual mean barely moves.',
  limitation: 'Exact spherical-astronomy top-of-atmosphere insolation with S₀ = 1361 W/m² and Keplerian orbital timing, evaluated with no atmosphere, clouds, albedo feedback or ice-sheet inertia. In the 3D view orbital eccentricity is exaggerated 8.0× (capped at 0.48) and Earth’s radius is scaled up so the focus offset, axial tilt and 65°N ring stay legible, while every readout and both curves on the plate use the true unexaggerated orbital parameters. The 200 kyr bottom panel uses a synthetic multi-frequency Berger-style series anchored to today’s orbit rather than a full N-body planetary integration.',
  readouts(params, fraction = JUNE_SOLSTICE_FRACTION) {
    const state = orbitalState(toOrbit(params), fraction)
    return [
      {
        label: `65°N now (λ_s = ${state.lambdaDeg.toFixed(0)}°) · daylight`,
        value: `${state.insolation65N.toFixed(1)} W/m² · ${state.daylight65N.toFixed(2)} h (r = ${state.rOverA.toFixed(4)} AU)`,
      },
      {
        label: '65°N June solstice · vs present day',
        value: `${state.june65N.toFixed(1)} W/m² (${signed(state.juneDeltaVsPresent, 1)} W/m²)`,
      },
      {
        label: 'Global annual mean · 65°N annual mean',
        value: `${state.globalMean.toFixed(2)} W/m² (+${state.globalMeanPctVsCircular.toFixed(3)}%) · ${state.annualMean65N.toFixed(1)} W/m²`,
      },
      {
        label: 'NH summer (Mar to Sep) · precession e sin ϖ',
        value: `${state.nhSummerDays.toFixed(1)} days · ${signed(state.precessionIndex, 4)}`,
      },
    ]
  },
  build(params, phase) {
    const orbit = toOrbit(params)
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = orbitalState(orbit, fraction)
    const lamRad = state.lambdaDeg * DEG
    const epsRad = orbit.obliquity * DEG
    const varpiRad = orbit.perihelion * DEG
    const eVis = visualEccentricity(orbit.eccentricity)

    // Ellipse centred at the origin: perihelion lies along periDir (λ_s = ϖ + π), Sun sits at +A·e_vis·periDir.
    const periDir = earthToSunDirection(varpiRad)
    const sunPos = scale(periDir, ORBIT_SEMI_MAJOR * eVis)
    const orbitPoint = (lambda: number): Vec3 => {
      const rVis = (ORBIT_SEMI_MAJOR * (1 - eVis * eVis)) / (1 - eVis * Math.cos(lambda - varpiRad))
      const sunToEarth = scale(earthToSunDirection(lambda), -1)
      return add(sunPos, scale(sunToEarth, rVis))
    }

    const earthPos = orbitPoint(lamRad)
    const toSun = earthToSunDirection(lamRad)
    const sunToEarth = scale(toSun, -1)
    const spinAxis = spinAxisVector(epsRad)
    const sinDelta = dot(spinAxis, toSun)
    const deltaRad = Math.asin(Math.max(-1, Math.min(1, sinDelta)))

    // Earth-centred orthonormal frame: spinAxis (north), e1 (equatorial noon), e2 (equatorial 6 PM).
    const e1 = normalize(sub(toSun, scale(spinAxis, sinDelta)))
    const e2 = cross(spinAxis, e1)
    // Terminator basis perpendicular to toSun.
    const term1 = e2
    const term2 = normalize(cross(toSun, term1))

    const lines: SpatialLine[] = [
      { points: REFERENCE_RING, color: GREY, opacity: 0.3 },
      ...SEASON_AXES,
      { points: Array.from({ length: 97 }, (_, i) => orbitPoint((TAU * i) / 96)), color: SKY, opacity: 0.92 },
    ]
    const surfaces: SpatialSurface[] = [
      placeSphere(SUN_UNIT_MESH, sunPos, SUN_RADIUS, AMBER, 0.34),
      placeSphere(EARTH_UNIT_MESH, earthPos, EARTH_RADIUS, SKY, 0.16),
      sunlitCapSurface(earthPos, EARTH_RADIUS * 1.008, toSun, term1, term2),
    ]
    const points: SpatialPoint[] = [
      { position: sunPos, color: AMBER, size: 0.105 },
    ]

    // Four seasonal positions on the active orbit.
    for (const seasonLam of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      points.push({ position: orbitPoint(seasonLam), color: GREY, size: 0.036 })
    }

    // Perihelion and aphelion markers and line of apsides (only defined when e > 0).
    if (orbit.eccentricity > 1e-4) {
      const periPos = orbitPoint(varpiRad + Math.PI)
      const aphPos = orbitPoint(varpiRad)
      const periOut = add(periPos, scale(periDir, 0.22))
      const aphOut = add(aphPos, scale(periDir, -0.22))
      lines.push(
        { points: [sunPos, periOut], color: ROSE, opacity: 0.72 },
        { points: [sunPos, aphOut], color: VIOLET, opacity: 0.65 },
        { points: [add(periPos, [0, -0.18, 0]), add(periPos, [0, 0.18, 0])], color: ROSE, opacity: 0.95 },
        { points: [add(aphPos, [0, -0.18, 0]), add(aphPos, [0, 0.18, 0])], color: VIOLET, opacity: 0.95 },
      )
      points.push(
        { position: periOut, color: ROSE, size: 0.068 },
        { position: aphOut, color: VIOLET, size: 0.068 },
      )
    }

    // Sun wireframe rings and subtle ecliptic corona rays.
    lines.push(
      { points: circleInPlane(sunPos, SUN_RADIUS * 1.04, [1, 0, 0], [0, 0, -1], 32), color: AMBER, opacity: 0.7 },
      { points: circleInPlane(sunPos, SUN_RADIUS * 1.04, [1, 0, 0], [0, 1, 0], 32), color: AMBER, opacity: 0.58 },
      { points: circleInPlane(sunPos, SUN_RADIUS * 1.04, [0, 0, -1], [0, 1, 0], 32), color: AMBER, opacity: 0.58 },
    )
    for (let k = 0; k < 8; k++) {
      const rayDir = eclipticDir((TAU * k) / 8)
      lines.push({
        points: [add(sunPos, scale(rayDir, SUN_RADIUS * 1.15)), add(sunPos, scale(rayDir, SUN_RADIUS * 1.48))],
        color: AMBER,
        opacity: 0.5,
      })
    }

    // Main incoming solar ray from Sun edge to Earth's subsolar point, plus flanking southern ray.
    const rayStart = add(sunPos, scale(sunToEarth, SUN_RADIUS * 1.42))
    const subsolarPoint = add(earthPos, scale(toSun, EARTH_RADIUS * 1.02))
    lines.push(...arrow(rayStart, add(earthPos, scale(toSun, EARTH_RADIUS * 1.12)), AMBER))
    const southHit = add(earthPos, add(scale(toSun, EARTH_RADIUS * 0.85), [0, -EARTH_RADIUS * 0.52, 0]))
    lines.push(...arrow(add(southHit, scale(toSun, 0.62)), southHit, AMBER))
    points.push({ position: subsolarPoint, color: AMBER, size: 0.056 })

    // Earth spinning meridians (12 turns per year so timeline scrubbing shows rotation).
    const spinPhase = 12 * phase
    for (let k = 0; k < 6; k++) {
      const lon = spinPhase + (Math.PI * k) / 6
      const merDir = add(scale(e1, Math.cos(lon)), scale(e2, Math.sin(lon)))
      lines.push({ points: circleInPlane(earthPos, EARTH_RADIUS * 1.004, merDir, spinAxis, 32), color: SKY, opacity: 0.28 })
    }
    // Earth reference latitude circles (−60°, −30°, +30°).
    for (const latDeg of [-60, -30, 30]) {
      const latRad = latDeg * DEG
      const ringCentre = add(earthPos, scale(spinAxis, EARTH_RADIUS * Math.sin(latRad)))
      lines.push({ points: circleInPlane(ringCentre, EARTH_RADIUS * Math.cos(latRad) * 1.004, e1, e2, 36), color: SKY, opacity: 0.3 })
    }

    // Day/night terminator great circle.
    lines.push({ points: circleInPlane(earthPos, EARTH_RADIUS * 1.015, term1, term2, 44), color: GREY, opacity: 0.78 })

    // Equatorial plane disc + equator ring on globe.
    const eqRim = circleInPlane(earthPos, EQUATOR_RADIUS, e1, e2, 40)
    const eqIndices: number[] = []
    for (let i = 0; i < 40; i++) eqIndices.push(0, 1 + i, 1 + ((i + 1) % 40))
    surfaces.push({ vertices: [earthPos, ...eqRim.slice(0, 40)], indices: eqIndices, color: WHITE, opacity: 0.1 })
    lines.push(
      { points: eqRim, color: WHITE, opacity: 0.55 },
      { points: circleInPlane(earthPos, EARTH_RADIUS * 1.012, e1, e2, 44), color: WHITE, opacity: 0.85 },
    )

    // Ecliptic normal reference vertical rod + obliquity tilt arc through Earth.
    lines.push({ points: [add(earthPos, [0, -0.74, 0]), add(earthPos, [0, 0.82, 0])], color: GREY, opacity: 0.52 })
    const tiltDir = earthToSunDirection(Math.PI / 2)
    lines.push({
      points: Array.from({ length: 13 }, (_, i) => {
        const a = (epsRad * i) / 12
        return add(earthPos, scale(add([0, Math.cos(a), 0], scale(tiltDir, Math.sin(a))), 0.68))
      }),
      color: GREY,
      opacity: 0.78,
    })

    // Axial spin rod piercing poles with North Pole arrow and polar dots.
    const southTip = add(earthPos, scale(spinAxis, -SPIN_HALF_LENGTH))
    const northTip = add(earthPos, scale(spinAxis, SPIN_HALF_LENGTH + 0.07))
    lines.push(...arrow(southTip, northTip, WHITE))
    points.push(
      { position: northTip, color: WHITE, size: 0.06 },
      { position: southTip, color: WHITE, size: 0.038 },
    )

    // Highlighted 65°N latitude ring: full ring dim + bright sunlit arc + subtle 65°N ribbon + noon marker & solar ray.
    const r65 = EARTH_RADIUS * 1.028
    const c65 = add(earthPos, scale(spinAxis, r65 * Math.sin(PHI_65)))
    const rad65 = r65 * Math.cos(PHI_65)
    const point65 = (hourAngle: number): Vec3 => add(c65, scale(add(scale(e1, Math.cos(hourAngle)), scale(e2, Math.sin(hourAngle))), rad65))
    lines.push({ points: circleInPlane(c65, rad65, e1, e2, 44), color: CYAN, opacity: 0.4 })
    const h0 = sunsetHourAngle(PHI_65, deltaRad)
    if (h0 > 1e-4) {
      const sunlitArc = Array.from({ length: 33 }, (_, i) => point65(-h0 + (2 * h0 * i) / 32))
      lines.push(
        { points: sunlitArc, color: CYAN, opacity: 1.0 },
        { points: sunlitArc.map(p => add(p, scale(spinAxis, 0.012))), color: CYAN, opacity: 0.9 },
      )
    }
    const noon65 = point65(0)
    const noon65Normal = normalize(sub(noon65, earthPos))
    lines.push(
      { points: [noon65, add(noon65, scale(noon65Normal, 0.24))], color: CYAN, opacity: 0.9 },
      ...arrow(add(noon65, scale(toSun, 0.66)), noon65, AMBER),
    )
    points.push({ position: noon65, color: CYAN, size: 0.068 })

    const frame: SpatialFrame = { lines, surfaces, points }
    return frame
  },
}

export const stills: SpatialStill[] = [
  { name: 'present-solstice-orbit', kind: 'scene', fraction: JUNE_SOLSTICE_FRACTION, view: 'perspective' },
  { name: 'glacial-trigger-orbit', kind: 'scene', params: { obliquity: 22.1, eccentricity: 0.05, perihelion: 90 }, fraction: JUNE_SOLSTICE_FRACTION, view: 'perspective' },
  { name: 'circular-vs-full-plate', kind: 'plate', params: { obliquity: 22.1, eccentricity: 0, perihelion: 90 }, fraction: JUNE_SOLSTICE_FRACTION },
]
