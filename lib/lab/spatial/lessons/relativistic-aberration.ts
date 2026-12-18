import { RelativisticAberrationDiagram } from '../../../../components/lab/spatial/diagrams/relativistic-aberration'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  PATCH_RADIUS_DEG,
  STAR_COUNT,
  aberrateDirection,
  aberrationState,
  apparentAngle,
  directionAt,
  dopplerClass,
  starField,
} from '../models/relativistic-aberration'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b16cea'
const SLATE = '#8fa3bf'
const BLUE = '#6ea8ff'
const CYAN = '#55e6d0'
const ORANGE = '#ff9f43'
const RED = '#ff5d73'
const WHITE = '#f1f5f9'
const GOLD = '#ffe066'

/** Star colour by Doppler class, indexed by `DopplerClass` (0 = D < ½ … 3 = D ≥ 2). */
const CLASS_COLOURS = [RED, ORANGE, CYAN, BLUE] as const

/**
 * Scene orientation (right-handed): +x is the direction of motion (the bow), +y is up and +z points
 * toward the viewer in the front view. The observer sits at the origin and the celestial sphere has
 * radius SKY_RADIUS. Polar angles θ and θ′ are measured from +x; the highlighted source lies in the
 * xy-plane on the +y side, so the front view shows its angles at true size.
 */
export const SKY_RADIUS = 2.5
const START = 0.5
/** Rest-frame polar angles of the grid circles, degrees. The 90° circle is drawn separately. */
export const GRID_CIRCLES_DEG = [15, 30, 45, 60, 75, 105, 120, 135, 150, 165] as const
const MERIDIAN_COUNT = 12

const onSky = (direction: Vec3, radius = SKY_RADIUS): Vec3 => [direction[0] * radius, direction[1] * radius, direction[2] * radius]

/** Circle of constant polar angle about the +x axis, on the sky. */
function polarCircle(theta: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => onSky(directionAt(theta, (TAU * i) / segments)))
}

/** Half great circle of constant azimuth from the bow to the stern. The boost leaves it in place. */
function meridian(azimuth: number, samples = 30): Vec3[] {
  return Array.from({ length: samples + 1 }, (_, i) => onSky(directionAt((Math.PI * i) / samples, azimuth)))
}

/** Dashed circle of constant polar angle about +x, on the sky: each dash covers just over half its share of the turn. */
function dashedCircle(theta: number, color: string, opacity: number, dashes = 24): SpatialLine[] {
  return Array.from({ length: dashes }, (_, i) => ({
    points: [0, 1, 2].map(j => onSky(directionAt(theta, (TAU * (i + 0.28 * j)) / dashes))),
    color,
    opacity,
  }))
}

/** Dashed straight segment between two world points. */
function dashedSegment(from: Vec3, to: Vec3, color: string, opacity: number, dashes: number): SpatialLine[] {
  const at = (u: number): Vec3 => [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u]
  return Array.from({ length: dashes }, (_, i) => ({ points: [at(i / dashes), at(Math.min(1, (i + 0.56) / dashes))], color, opacity }))
}

/** Cone from the observer to the sky circle at the given half-angle about +x. */
function coneSurface(halfAngle: number, color: string, opacity: number, segments = 32): SpatialSurface {
  const vertices: Vec3[] = [[0, 0, 0]]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) vertices.push(onSky(directionAt(halfAngle, (TAU * i) / segments)))
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  return { vertices, indices, color, opacity }
}

/** Rim of the rest-frame circle of angular radius ρ about the direction at polar angle θ, azimuth 0. */
function patchRim(theta: number, rho: number, segments = 40): Vec3[] {
  const axis = directionAt(theta)
  const u = directionAt(theta + Math.PI / 2)
  return Array.from({ length: segments + 1 }, (_, i) => {
    const psi = (TAU * i) / segments
    return [
      Math.cos(rho) * axis[0] + Math.sin(rho) * Math.cos(psi) * u[0],
      Math.cos(rho) * axis[1] + Math.sin(rho) * Math.cos(psi) * u[1],
      Math.sin(rho) * Math.sin(psi),
    ] as Vec3
  })
}

/** Four significant figures, without exponent notation above 10⁻⁶. */
function formatFactor(value: number): string {
  return value >= 1000 ? value.toFixed(0) : value.toPrecision(4)
}

export const lesson: SpatialLesson = {
  slug: 'relativistic-aberration',
  blogSlug: 'at-ninety-percent-of-light-speed-the-sky-crowds-ahead',
  title: 'Relativistic aberration and Doppler beaming',
  description: 'Fly through a star field at a chosen fraction of light speed and watch the forward hemisphere crowd into a cone of half-angle arccos β while the Doppler factor recolours the sky.',
  category: 'physics',
  accent: VIOLET,
  diagram: RelativisticAberrationDiagram,
  cameraDistance: 8.8,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · rapidity climbs to the chosen β at 50%, then falls back to rest',
  defaults: { beta: 0.9, source: 90, plot: 1 },
  controls: [
    { key: 'beta', label: 'Cruise speed β = v/c', min: 0, max: 0.99, step: 0.01 },
    { key: 'source', label: 'Highlighted source: rest-frame angle θ', min: 0, max: 180, step: 1, unit: '°' },
    {
      key: 'plot',
      label: 'Place the sky at',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Rest-frame angle θ', value: 0 }, { label: 'Apparent angle θ′', value: 1 }],
    },
  ],
  presets: [
    { label: 'Ninety percent (β = 0.9)', params: { beta: 0.9, source: 90, plot: 1 } },
    { label: 'One octave ahead (β = 0.6)', params: { beta: 0.6, source: 90, plot: 1 } },
    { label: 'Star from astern (β = 0.99)', params: { beta: 0.99, source: 150, plot: 1 } },
    { label: 'Rest-frame sky (β = 0.9)', params: { beta: 0.9, source: 90, plot: 0 } },
  ],
  stops: [
    { label: 'At rest', fraction: 0 },
    { label: 'Half the rapidity', fraction: 0.25 },
    { label: 'Cruise speed', fraction: START },
    { label: 'Braking', fraction: 0.75 },
  ],
  legend: [
    { color: VIOLET, label: 'Velocity, the image of the rest-frame 90° circle, and the cone of half-angle arccos β it bounds (dashed: that circle at the cruise speed)' },
    { color: SLATE, label: 'Rest-frame grid: circles every 15° of θ and meridians every 30°' },
    { color: BLUE, label: 'Stars with D ≥ 2, more than an octave bluer' },
    { color: CYAN, label: 'Stars with 1 ≤ D < 2' },
    { color: ORANGE, label: 'Stars with ½ ≤ D < 1' },
    { color: RED, label: 'Stars with D < ½, more than an octave redder' },
    { color: WHITE, label: 'No-shift circle, D = 1' },
    { color: GOLD, label: 'Highlighted source and its 10° patch (dashed: rest-frame direction)' },
  ],
  explanation: 'The observer sits at the centre of a celestial sphere and moves along +x. The 144 marker stars each own an equal patch of the rest-frame sky, and each is placed by boosting the photon that arrives from it. Every source slides forward along its meridian: the violet circle is where the rest-frame 90° circle lands, so the violet cone always holds the 72 stars of the forward hemisphere. The dashed violet circle marks where it settles at the chosen cruise speed, so the target stays in view while the observer speeds up and brakes. Colour is the Doppler factor D = ν′/ν by octave, and the white circle is where it equals 1. The yellow source shows one direction before and after, with a 10° patch that stays circular while its area scales by about 1/D².',
  limitation: 'An inertial observer and infinitely distant point sources, so there is no parallax and no light-travel delay. Colour encodes the Doppler factor itself, not what an eye or a camera records in a fixed band: that depends on each star’s spectrum. The cosmic microwave background, interstellar gas and dust, and the hazard of running into them at this speed are left out. The marker stars are an even lattice, not a catalogue.',
  readouts(params, fraction = START) {
    const state = aberrationState({ beta: params.beta, source: params.source }, fraction)
    const doppler = state.sourceDoppler
    return [
      {
        label: 'Speed β, Lorentz factor γ and rapidity η at this frame',
        value: `β = ${state.beta.toFixed(3)}, γ = ${state.gamma.toFixed(3)}, η = ${state.rapidity.toFixed(3)}`,
      },
      {
        label: 'Cone holding the rest-frame forward hemisphere',
        value: `${(state.coneHalfAngle / DEG).toFixed(2)}° half-angle, ${(100 * state.coneSkyFraction).toFixed(2)}% of the sky, ${state.census.inCone} of ${STAR_COUNT} stars`,
      },
      {
        label: 'Doppler factor D ahead, astern and at no shift',
        value: state.beta === 0
          ? '1.000 ahead, 1.000 astern, D = 1 in every direction'
          : `${state.dopplerAhead.toFixed(3)} ahead, ${state.dopplerAstern.toFixed(3)} astern, D = 1 at θ′ = ${(state.noShiftApparent / DEG).toFixed(2)}°`,
      },
      {
        label: 'Highlighted source θ → θ′',
        value: `${params.source.toFixed(0)}° → ${(state.sourceApparent / DEG).toFixed(2)}°, D = ${doppler.toFixed(3)}, D² = ${formatFactor(doppler ** 2)}, D⁴ = ${formatFactor(doppler ** 4)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = aberrationState({ beta: params.beta, source: params.source }, fraction)
    const beta = state.beta
    const apparent = params.plot >= 0.5
    // Where a rest-frame direction is drawn: boosted, or left where the star frame has it.
    const place = (direction: Vec3): Vec3 => (apparent ? aberrateDirection(direction, beta).direction : direction)
    const placeAngle = (theta: number) => (apparent ? apparentAngle(theta, beta) : theta)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []

    // 1. Rest-frame grid. Meridians are fixed by the boost; the circles of constant θ slide forward.
    for (let i = 0; i < MERIDIAN_COUNT; i++) lines.push({ points: meridian((TAU * i) / MERIDIAN_COUNT), color: SLATE, opacity: 0.16 })
    for (const deg of GRID_CIRCLES_DEG) lines.push({ points: polarCircle(placeAngle(deg * DEG)), color: SLATE, opacity: 0.36 })
    lines.push({ points: [[-SKY_RADIUS, 0, 0], [SKY_RADIUS, 0, 0]], color: SLATE, opacity: 0.3 })

    // 2. Image of the rest-frame 90° circle and the cone it bounds. Velocity arrow of length ∝ β.
    const coneAngle = placeAngle(Math.PI / 2)
    const surfaces: SpatialSurface[] = [coneSurface(coneAngle, VIOLET, 0.11)]
    lines.push({ points: polarCircle(coneAngle, 64), color: VIOLET, opacity: 0.95 })
    for (let i = 0; i < 4; i++) lines.push({ points: [[0, 0, 0], onSky(directionAt(coneAngle, (TAU * i) / 4))], color: VIOLET, opacity: 0.5 })
    for (const segment of arrow([0, 0, 0], [1.25 * beta, 0, 0], VIOLET)) lines.push({ ...segment, opacity: 0.95 })
    // The same circle at the chosen cruise speed, dashed, so the cruise control shows at every frame of the climb and the braking.
    if (apparent) lines.push(...dashedCircle(apparentAngle(Math.PI / 2, params.beta), VIOLET, 0.55))

    // 3. No-shift circle D = 1.
    lines.push({ points: polarCircle(apparent ? state.noShiftApparent : state.noShiftRest, 64), color: WHITE, opacity: 0.7 })

    // 4. Marker stars, coloured by the Doppler factor of the photon each one sends.
    for (const star of starField()) {
      const boosted = aberrateDirection(star, beta)
      points.push({
        position: onSky(apparent ? boosted.direction : star),
        color: CLASS_COLOURS[dopplerClass(boosted.doppler)],
        size: 0.04 * Math.min(2, Math.max(0.5, boosted.doppler)) ** 0.4,
      })
    }
    points.push({ position: [0, 0, 0], color: VIOLET, size: 0.07 })

    // 5. Highlighted source: its direction, its 10° patch, and (dashed) where the star frame has it.
    const rho = PATCH_RADIUS_DEG * DEG
    const restDirection = directionAt(state.sourceRest)
    const shown = onSky(place(restDirection))
    if (apparent) {
      lines.push(...dashedSegment([0, 0, 0], onSky(restDirection), GOLD, 0.6, 9))
      lines.push({ points: patchRim(state.sourceRest, rho).map(point => onSky(point)), color: GOLD, opacity: 0.4 })
      // Arc from the rest-frame direction to the apparent one, with a head showing the swing forward.
      const arcRadius = 1.05
      const arc = Array.from({ length: 25 }, (_, i) =>
        onSky(directionAt(state.sourceRest + ((state.sourceApparent - state.sourceRest) * i) / 24), arcRadius))
      lines.push({ points: arc, color: GOLD, opacity: 0.8 })
      const head = arrow(arc[20], arc[24], GOLD)[1]
      if (head) lines.push({ ...head, opacity: 0.8 })
      points.push({ position: onSky(restDirection), color: GOLD, size: 0.05 })
    }
    lines.push({ points: [[0, 0, 0], shown], color: GOLD, opacity: 1 })
    lines.push({ points: patchRim(state.sourceRest, rho).map(point => onSky(place(point))), color: GOLD, opacity: 1 })
    points.push({ position: shown, color: GOLD, size: 0.085 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'observer-sky-crowds-ahead', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'rest-frame-sky-doppler-classes', kind: 'scene', params: { beta: 0.9, source: 90, plot: 0 }, fraction: START, view: 'perspective' },
  { name: 'aberration-and-doppler-ellipse-plate', kind: 'plate', fraction: START },
]
