import { AragoSpotDiagram } from '../../../../components/lab/spatial/diagrams/arago-spot'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  APERTURE,
  DISC,
  PROBE_SPAN,
  aragoState,
  formatScreenLength,
  lambdaBMm2,
  radialProfile,
  rimPhasor,
  sampleProfile,
  type AragoControls,
} from '../models/arago-spot'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const GOLD = '#ffd166'
const AMBER = '#ff9f43'
const CYAN = '#55e6d0'
const ROSE = '#ff6b9d'
const VIOLET = '#b16cea'
const SLATE = '#8fa3bf'

/**
 * Scene orientation (right-handed, y up). The plane wave travels straight down, along −y. The
 * obstacle lies in the horizontal plane y = OBSTACLE_Y, centred on the y axis, and the screen is
 * the horizontal plane y = screenY(b) below it. Intensity I/I₀ is raised above the screen as a
 * relief of height INTENSITY_HEIGHT per I₀, drawn out to PROBE_SPAN radii. The detector scans
 * along +x.
 *
 * Two scales are used and neither is hidden: transverse lengths are MM_TO_WORLD world units per
 * millimetre, while the axial distance (0.3 m to 3 m, a thousand times the transverse size) is
 * compressed onto a logarithmic scale.
 */
export const MM_TO_WORLD = 1.15
export const STAGE_RADIUS = 2.6
export const OBSTACLE_Y = 2.3
export const INTENSITY_HEIGHT = 0.7
const START = 0
const RIM_RAYS = 24
const THIRD = 1 / 3

/** Screen height in world units for a screen distance b in metres: −0.6 at 0.3 m, −2.5 at 3 m. */
export function screenY(distanceM: number): number {
  return OBSTACLE_Y - (2.9 + 1.9 * Math.log10(distanceM / 0.3))
}

const controlsOf = (params: Record<string, number>): AragoControls =>
  ({ radius: params.radius, distance: params.distance, wavelength: params.wavelength, obstacle: params.obstacle })

/** Horizontal circle of world radius r at height y. */
function ring(radius: number, y: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const phi = (TAU * i) / segments
    return [radius * Math.cos(phi), y, radius * Math.sin(phi)] as Vec3
  })
}

/** Append a flat annulus between two world radii at height y to a vertex and index list. */
function pushAnnulus(vertices: Vec3[], indices: number[], inner: number, outer: number, y: number, segments = 24) {
  const base = vertices.length
  for (let i = 0; i < segments; i++) {
    const phi = (TAU * i) / segments
    const c = Math.cos(phi), s = Math.sin(phi)
    vertices.push([inner * c, y, inner * s], [outer * c, y, outer * s])
  }
  for (let i = 0; i < segments; i++) {
    const a = base + 2 * i, b = a + 1, c = base + 2 * ((i + 1) % segments), d = c + 1
    indices.push(a, b, c, b, d, c)
  }
}

type Mesh = { vertices: Vec3[]; indices: number[] }

function dashed(from: Vec3, to: Vec3, color: string, opacity: number, dashes: number): SpatialLine[] {
  return Array.from({ length: dashes }, (_, i) => {
    const u0 = i / dashes, u1 = (i + 0.55) / dashes
    const at = (u: number) => from.map((v, k) => v + (to[k] - v) * u) as Vec3
    return { points: [at(u0), at(u1)], color, opacity }
  })
}

export const lesson: SpatialLesson = {
  slug: 'arago-spot',
  blogSlug: 'a-round-shadow-has-a-bright-centre',
  title: 'The Arago spot',
  description: 'Put a round disc in a plane wave, find the centre of its shadow at full brightness, and swap in a hole to swing the same point from zero to four times brighter.',
  category: 'physics',
  accent: VIOLET,
  diagram: AragoSpotDiagram,
  cameraDistance: 9.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · detector scanned from the axis out to 1.5 radii',
  defaults: { radius: 1, distance: 0.79, wavelength: 633, obstacle: DISC },
  controls: [
    { key: 'radius', label: 'Disc or hole radius a', min: 0.5, max: 1.5, step: 0.05, unit: 'mm' },
    { key: 'distance', label: 'Screen distance b', min: 0.3, max: 3, step: 0.01, unit: 'm' },
    { key: 'wavelength', label: 'Wavelength λ', min: 400, max: 700, step: 1, unit: 'nm' },
    {
      key: 'obstacle',
      label: 'Obstacle',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Opaque disc', value: DISC }, { label: 'Hole of the same size', value: APERTURE }],
    },
  ],
  presets: [
    { label: 'Disc at N = 2 (bright centre)', params: { radius: 1, distance: 0.79, wavelength: 633, obstacle: DISC } },
    { label: 'Hole at N = 2 (dark centre)', params: { radius: 1, distance: 0.79, wavelength: 633, obstacle: APERTURE } },
    { label: 'Hole at N = 1 (four times brighter)', params: { radius: 1, distance: 1.58, wavelength: 633, obstacle: APERTURE } },
    { label: '3 mm bearing at 0.5 m (N = 7.1)', params: { radius: 1.5, distance: 0.5, wavelength: 633, obstacle: DISC } },
  ],
  stops: [
    { label: 'On the axis', fraction: START },
    { label: 'Half a radius out', fraction: THIRD },
    { label: 'Geometric edge', fraction: 2 * THIRD },
    { label: '1.5 radii out', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: 'Opaque obstacle and the edge of its geometric shadow' },
    { color: GOLD, label: 'Diffracted intensity I/I₀, raised above the screen' },
    { color: SLATE, label: 'Unobstructed level I₀, the axis and the incoming plane wave' },
    { color: CYAN, label: 'Odd Fresnel zones, and rim wavelets within a quarter cycle of the rim\'s mean phase' },
    { color: ROSE, label: 'Even Fresnel zones, and rim wavelets more than a quarter cycle from it' },
    { color: AMBER, label: 'Detector and the intensity it reads' },
  ],
  explanation: 'A plane wave travels straight down onto a round obstacle in the upper plane. The lower plane is the screen, and the gold relief above it is the diffracted intensity in units of the unobstructed intensity I₀, whose level the slate ring marks. The cyan and rose rings on the upper plane are the Fresnel zones seen from the centre of the screen: neighbouring zones arrive half a cycle apart and have equal areas, and the obstacle covers or exposes exactly N = a²/(λb) of them. Every point of the rim is the same distance from the centre of the screen, so the 24 rim wavelets drawn to a detector there arrive in step. Behind the disc they rebuild the full open-beam amplitude; behind the hole the same rim wave is subtracted from the direct beam, which is why the centre can go dark. Scan the detector outwards and the wavelets fall out of step, and near the axis the intensity behind the disc traces J₀²(2πar/λb).',
  limitation: 'Scalar, paraxial (Fresnel) diffraction of a monochromatic plane wave at normal incidence by a perfectly round, perfectly opaque, thin obstacle. The dropped phase term (π/4)N(a/b)² stays below 4 × 10⁻⁴ rad over these ranges. Keeping the obliquity factor lowers the on-axis disc intensity by at most (a/b)², which is 1.6 × 10⁻⁶ at the entry state, and the three standard boundary conditions give none, half or all of that. A rim rough on the scale of the Fresnel zones beside it (about λb/2a, 250 µm at the entry state) or an extended source weakens the spot; white light leaves the centre bright and blurs the rings around it. Axial distance is drawn on a compressed logarithmic scale.',
  readouts(params, fraction = START) {
    const state = aragoState(controlsOf(params), fraction)
    const hole = state.obstacle === APERTURE
    const onAxis = hole
      ? `${state.apertureAxis.toFixed(3)} behind the hole, ${state.discAxis.toFixed(3)} behind the matching disc`
      : `${state.discAxis.toFixed(3)} behind the disc, ${state.apertureAxis.toFixed(3)} behind the matching hole`
    const ringText = hole
      ? `${state.ring.kind} ring at ${formatScreenLength(state.ringRadiusUm)}, ${state.ring.intensity.toFixed(3)} I₀`
      : `dark ring at ${formatScreenLength(state.ringRadiusUm)} (0.383 λb/a gives ${formatScreenLength(state.spotEstimateUm)})`
    const side = Math.abs(state.probeU - 1) < 0.005 ? 'on the geometric edge' : (state.probeU < 1) === hole ? 'geometrically lit' : 'in geometric shadow'
    return [
      {
        label: 'Fresnel number N = a²/(λb)',
        value: `${state.N.toFixed(3)} (first zone radius √(λb) = ${state.zoneOneMm.toFixed(3)} mm)`,
      },
      { label: 'Intensity on the axis, I/I₀', value: onAxis },
      { label: 'First ring off the axis', value: ringText },
      {
        label: 'Detector on the timeline',
        value: `r = ${formatScreenLength(state.probeRadiusUm)} (${state.probeU.toFixed(2)} a), I/I₀ = ${state.probeIntensity.toFixed(3)}, ${side}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = aragoState(controlsOf(params), fraction)
    const hole = state.obstacle === APERTURE
    const rim = state.radiusMm * MM_TO_WORLD
    const yS = screenY(state.distanceM)
    const profile = radialProfile(state.N, state.obstacle, PROBE_SPAN)
    const reliefRadius = PROBE_SPAN * rim
    const height = (value: number) => yS + INTENSITY_HEIGHT * Math.min(4.2, value)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Axis and the incoming plane wave, travelling down. Arrowheads lie in the xy plane.
    lines.push({ points: [[0, 2.95, 0], [0, yS, 0]], color: SLATE, opacity: 0.4 })
    for (const x of [-2, -1, 1, 2]) {
      lines.push({ points: [[x, 2.95, 0], [x, 2.42, 0]], color: SLATE, opacity: 0.65 })
      lines.push({ points: [[x - 0.07, 2.56, 0], [x, 2.42, 0], [x + 0.07, 2.56, 0]], color: SLATE, opacity: 0.65 })
    }

    // 2. Fresnel zones on the wavefront in the obstacle plane, exposed part only.
    const lambdaB = lambdaBMm2(state.wavelengthNm, state.distanceM)
    const zoneWorld = (n: number) => Math.sqrt(n * lambdaB) * MM_TO_WORLD
    const exposedFrom = hole ? 0 : rim
    const exposedTo = hole ? rim : STAGE_RADIUS
    const firstZone = hole ? 1 : Math.floor(state.N + 1e-9) + 1
    const zoneCount = hole ? 20 : 8
    const odd: Mesh = { vertices: [], indices: [] }
    const even: Mesh = { vertices: [], indices: [] }
    for (let n = firstZone; n < firstZone + zoneCount; n++) {
      const inner = Math.max(exposedFrom, zoneWorld(n - 1))
      const outer = Math.min(exposedTo, zoneWorld(n))
      if (inner >= exposedTo) break
      // A sliver of a zone at the rim (N just short of a whole number) is too thin to draw.
      if (outer - inner < 0.01) continue
      const target = n % 2 === 1 ? odd : even
      pushAnnulus(target.vertices, target.indices, inner, outer, OBSTACLE_Y)
      if (zoneWorld(n) < exposedTo - 0.01) lines.push({ points: ring(zoneWorld(n), OBSTACLE_Y, 40), color: n % 2 === 1 ? CYAN : ROSE, opacity: 0.55 })
    }
    if (odd.indices.length) surfaces.push({ ...odd, color: CYAN, opacity: 0.32 })
    if (even.indices.length) surfaces.push({ ...even, color: ROSE, opacity: 0.32 })

    // 3. The obstacle: an opaque disc, or an opaque screen with a hole of the same radius.
    const obstacle: Mesh = { vertices: [], indices: [] }
    if (hole) pushAnnulus(obstacle.vertices, obstacle.indices, rim, STAGE_RADIUS, OBSTACLE_Y)
    else pushAnnulus(obstacle.vertices, obstacle.indices, 0, rim, OBSTACLE_Y)
    surfaces.push({ ...obstacle, color: VIOLET, opacity: hole ? 0.34 : 0.8 })
    lines.push({ points: ring(rim, OBSTACLE_Y, 56), color: VIOLET, opacity: 1 })
    if (hole) lines.push({ points: ring(STAGE_RADIUS, OBSTACLE_Y, 64), color: VIOLET, opacity: 0.55 })

    // 4. Geometric shadow: the rim projected straight down onto the screen.
    for (let i = 0; i < 12; i++) {
      const phi = (TAU * (i + 0.5)) / 12
      const x = rim * Math.cos(phi), z = rim * Math.sin(phi)
      lines.push({ points: [[x, OBSTACLE_Y, z], [x, yS, z]], color: VIOLET, opacity: 0.2 })
    }
    lines.push({ points: ring(rim, yS, 56), color: VIOLET, opacity: 0.95 })

    // 5. The screen, and the unobstructed level I₀ above it at the edge of the relief.
    const screen: Mesh = { vertices: [], indices: [] }
    pushAnnulus(screen.vertices, screen.indices, 0, STAGE_RADIUS, yS)
    surfaces.push({ ...screen, color: SLATE, opacity: 0.1 })
    lines.push({ points: ring(STAGE_RADIUS, yS, 64), color: SLATE, opacity: 0.5 })
    lines.push({ points: ring(reliefRadius, height(1), 64), color: SLATE, opacity: 0.75 })
    lines.push(...dashed([-reliefRadius, height(1), 0], [reliefRadius, height(1), 0], SLATE, 0.7, 18))

    // 6. Wavelets from 24 points of the rim to the detector, cyan within a quarter cycle of the
    // rim's mean path and rose beyond it. Drawn first so the relief stays readable on top of them.
    const probeX = state.probeU * rim
    const foot: Vec3 = [probeX, yS, 0]
    const reading: Vec3 = [probeX, height(state.probeIntensity), 0]
    const { phases } = rimPhasor(state.N, state.probeU, RIM_RAYS)
    for (let j = 0; j < RIM_RAYS; j++) {
      const phi = (TAU * (j + 0.5)) / RIM_RAYS
      lines.push({
        points: [[rim * Math.cos(phi), OBSTACLE_Y, rim * Math.sin(phi)], foot],
        color: Math.cos(phases[j]) >= 0 ? CYAN : ROSE,
        opacity: 0.38,
      })
    }

    // 7. Diffracted intensity as a relief over the screen, out to PROBE_SPAN radii.
    const relief: Mesh = { vertices: [], indices: [] }
    const azimuths = 24
    const radial: number[] = []
    const stride = Math.max(1, Math.round(profile.u.length / 36))
    for (let i = 0; i < profile.u.length; i += stride) radial.push(i)
    if (radial[radial.length - 1] !== profile.u.length - 1) radial.push(profile.u.length - 1)
    for (const i of radial) {
      const r = profile.u[i] * rim
      const y = height(profile.intensity[i])
      for (let j = 0; j < azimuths; j++) {
        const phi = (TAU * j) / azimuths
        relief.vertices.push([r * Math.cos(phi), y, r * Math.sin(phi)])
      }
    }
    for (let i = 0; i < radial.length - 1; i++) {
      for (let j = 0; j < azimuths; j++) {
        const next = (j + 1) % azimuths
        const a = i * azimuths + j, b = i * azimuths + next, c = (i + 1) * azimuths + j, d = (i + 1) * azimuths + next
        relief.indices.push(a, c, b, b, c, d)
      }
    }
    surfaces.push({ ...relief, color: GOLD, opacity: 0.22 })
    // Bright fringes as rings at their own height, the first twelve from the axis.
    let fringes = 0
    for (let i = 1; i < profile.u.length - 1 && fringes < 12; i++) {
      const value = profile.intensity[i]
      if (value > profile.intensity[i - 1] && value >= profile.intensity[i + 1] && profile.u[i] * rim > 0.03) {
        lines.push({ points: ring(profile.u[i] * rim, height(value), 44), color: GOLD, opacity: 0.3 + 0.4 * Math.min(1, value) })
        fringes++
      }
    }
    // The profile along the detector's diameter, exact at every sample.
    const meridian: Vec3[] = []
    for (let i = profile.u.length - 1; i > 0; i--) meridian.push([-profile.u[i] * rim, height(profile.intensity[i]), 0])
    for (let i = 0; i < profile.u.length; i++) meridian.push([profile.u[i] * rim, height(profile.intensity[i]), 0])
    lines.push({ points: meridian, color: GOLD, opacity: 1 })
    // A cross-section of a bright central spot along z, so the spike reads as a peak from the side.
    if (state.ring.kind === 'dark') {
      const spot: Vec3[] = []
      const reach = Math.min(PROBE_SPAN, state.ring.u)
      for (let i = -16; i <= 16; i++) {
        const u = (reach * i) / 16
        spot.push([0, height(sampleProfile(profile, Math.abs(u))), u * rim])
      }
      lines.push({ points: spot, color: GOLD, opacity: 0.95 })
    }

    // 8. Detector and its reading.
    lines.push({ points: [foot, reading], color: AMBER, opacity: 1 })
    points.push({ position: foot, color: AMBER, size: 0.04 })
    points.push({ position: reading, color: AMBER, size: 0.062 })
    points.push({ position: [0, OBSTACLE_Y, 0], color: VIOLET, size: 0.04 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'disc-shadow-bright-centre', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'hole-dark-centre-two-zones', kind: 'scene', params: { radius: 1, distance: 0.79, wavelength: 633, obstacle: APERTURE }, fraction: START, view: 'perspective' },
  { name: 'radial-profile-and-axis-plate', kind: 'plate', params: { radius: 1, distance: 0.79, wavelength: 633, obstacle: DISC }, fraction: START },
]
