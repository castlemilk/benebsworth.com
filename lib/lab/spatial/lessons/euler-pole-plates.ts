import { EulerPolePlatesDiagram } from '../../../../components/lab/spatial/diagrams/euler-pole-plates'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  BAND_EDGES,
  DEG,
  LEADING_EDGE_PSI,
  NUVEL_1A,
  PAIRS,
  dot,
  formatPosition,
  plateState,
  poleFrame,
  quadrantBearing,
  ridgeOffsets,
  unitVector,
  type PlateControls,
  type Vec,
} from '../models/euler-pole-plates'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const SKY = '#38bdf8'
const VIOLET = '#b59aff'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** Entry frame: 20 Myr into the 30 Myr timeline. */
const START = 2 / 3
/** Globe radius in world units. */
const R = 2.2
/** World azimuth (from +Z towards +X) of the anchor site's meridian of the pole, ψ = 0. */
const ANCHOR_AZIMUTH = 0 * DEG
/** Euler longitude of the row of velocity arrows on the moving plate at the start, degrees. */
const ARROW_PSI = 22
/** World length of a velocity arrow at 90° from the pole at the published rate. */
const ARROW_LENGTH = 0.56
const RING_DELTAS = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165]

export const asControls = (params: Record<string, number>): PlateControls => ({
  probe: params.probe,
  rateScale: params.rateScale,
  pair: params.pair,
})

/**
 * Scene orientation. The world is right-handed with +Y up, and +Y is the Euler pole of the chosen
 * plate pair, so the rotation axis is vertical and every small circle of motion is horizontal. A
 * point at angular distance δ from the pole and Euler longitude ψ sits at
 * R (sin δ sin θ, cos δ, sin δ cos θ) with θ = ANCHOR_AZIMUTH + ψ. Increasing ψ is a positive
 * (right-hand) rotation about +Y, which reads anticlockwise in the Top camera: the sense in which
 * the first-named plate turns relative to the second. Geography is carried along by a proper
 * rotation, so the grey geographic axis is tilted and nothing is mirrored.
 */
export function polePoint(delta: number, psi: number, radius = R): Vec3 {
  const theta = ANCHOR_AZIMUTH + psi * DEG
  const s = Math.sin(delta * DEG)
  return [radius * s * Math.sin(theta), radius * Math.cos(delta * DEG), radius * s * Math.cos(theta)]
}

/** World position of a geographic unit vector for a plate pair (a rotation, determinant +1). */
export function vectorToWorld(pairIndex: number, g: Vec, radius = R): Vec3 {
  const { pole, u, t } = poleFrame(PAIRS[pairIndex])
  const a = dot(g, u)
  const b = dot(g, t)
  const s = Math.sin(ANCHOR_AZIMUTH)
  const c = Math.cos(ANCHOR_AZIMUTH)
  return [radius * (a * s + b * c), radius * dot(g, pole), radius * (a * c - b * s)]
}

/** World position of a geographic latitude and longitude for a plate pair. */
export const toWorld = (pairIndex: number, lat: number, lon: number, radius = R): Vec3 =>
  vectorToWorld(pairIndex, unitVector(lat, lon), radius)

const ring = (delta: number, segments = 64): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => polePoint(delta, (360 * i) / segments))

const meridianArc = (psi: number, from: number, to: number, steps = 6): Vec3[] =>
  Array.from({ length: steps + 1 }, (_, i) => polePoint(from + ((to - from) * i) / steps, psi))

const parallelArc = (delta: number, from: number, to: number): Vec3[] => {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 4))
  return Array.from({ length: steps + 1 }, (_, i) => polePoint(delta, from + ((to - from) * i) / steps))
}

/** Add a patch δ ∈ [d0, d1], ψ ∈ [p0, p1] of the sphere to a triangle list. */
function addPatch(vertices: Vec3[], indices: number[], d0: number, d1: number, p0: number, p1: number): void {
  const nd = 3
  const np = Math.max(1, Math.ceil(Math.abs(p1 - p0) / 7))
  const base = vertices.length
  for (let i = 0; i <= nd; i++) {
    for (let j = 0; j <= np; j++) vertices.push(polePoint(d0 + ((d1 - d0) * i) / nd, p0 + ((p1 - p0) * j) / np, R * 1.002))
  }
  for (let i = 0; i < nd; i++) {
    for (let j = 0; j < np; j++) {
      const a = base + i * (np + 1) + j
      const b = a + np + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
}

let cachedGlobe: SpatialSurface | undefined
function globeSurface(): SpatialSurface {
  if (cachedGlobe) return cachedGlobe
  const rows = 24
  const cols = 48
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) vertices.push(polePoint((180 * i) / rows, (360 * j) / cols, R * 0.995))
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j
      const b = a + cols + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  cachedGlobe = { vertices, indices, color: GREY, opacity: 0.12 }
  return cachedGlobe
}

/**
 * Velocity arrow tangent to the small circle at (δ, ψ), pointing anticlockwise about the pole.
 * The head has one pair of barbs along the meridian and one along the horizontal radius, so it
 * reads from the 3D, Front and Top cameras alike.
 */
function tangentArrow(delta: number, psi: number, length: number, color: string, opacity = 0.95): SpatialLine[] {
  if (length < 0.03) return []
  const theta = ANCHOR_AZIMUTH + psi * DEG
  const base = polePoint(delta, psi, R * 1.004)
  const dir: Vec3 = [Math.cos(theta), 0, -Math.sin(theta)]
  const radial: Vec3 = [Math.sin(theta), 0, Math.cos(theta)]
  const cd = Math.cos(delta * DEG)
  const sd = Math.sin(delta * DEG)
  const meridian: Vec3 = [cd * Math.sin(theta), -sd, cd * Math.cos(theta)]
  const tip: Vec3 = [base[0] + dir[0] * length, base[1], base[2] + dir[2] * length]
  const head = Math.min(0.13, length * 0.4)
  const wing = head * 0.5
  const barb = (side: Vec3, sign: number): Vec3 => [
    tip[0] - dir[0] * head + sign * side[0] * wing,
    tip[1] + sign * side[1] * wing,
    tip[2] - dir[2] * head + sign * side[2] * wing,
  ]
  return [
    { points: [base, tip], color, opacity },
    { points: [barb(meridian, 1), tip, barb(meridian, -1)], color, opacity },
    { points: [barb(radial, 1), tip, barb(radial, -1)], color, opacity },
  ]
}

const formatRate = (rate: number) => rate.toFixed(4)

export const lesson: SpatialLesson = {
  slug: 'euler-pole-plates',
  blogSlug: 'every-tectonic-plate-turns-about-a-pole',
  title: 'Euler poles and plate speeds',
  category: 'earth',
  description: 'Turn a rigid plate about its Euler pole and read the speed of any point from its angular distance to the pole, with three published NUVEL-1A plate pairs.',
  accent: SKY,
  diagram: EulerPolePlatesDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · 0 to 30 Myr of motion at today’s angular velocity',
  defaults: { probe: 33.3, rateScale: 1, pair: 0 },
  controls: [
    { key: 'probe', label: 'Probe distance from the pole δ', min: 5, max: 175, step: 0.1, unit: '°' },
    { key: 'rateScale', label: 'Rotation rate, × NUVEL-1A', min: 0.5, max: 1.5, step: 0.001 },
    {
      key: 'pair',
      label: 'Plate pair (first turns relative to second)',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'North America / Pacific', value: 0 },
        { label: 'Eurasia / North America', value: 1 },
        { label: 'Nazca / Pacific', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'San Andreas (45.7 mm/yr)', params: { probe: 33.3, rateScale: 1, pair: 0 } },
    { label: 'Gakkel Ridge (12.1 mm/yr)', params: { probe: 30.7, rateScale: 1, pair: 1 } },
    { label: 'Atlantic at 40°N (23.1 mm/yr)', params: { probe: 76.9, rateScale: 1, pair: 1 } },
    { label: 'East Pacific Rise (148.0 mm/yr)', params: { probe: 78.2, rateScale: 1, pair: 2 } },
  ],
  stops: [
    { label: 'Today', fraction: 0 },
    { label: '10 Myr on', fraction: 1 / 3 },
    { label: '20 Myr on', fraction: START },
    { label: '30 Myr on', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Euler pole, antipole and rotation axis' },
    { color: CYAN, label: 'Small circles about the pole: paths of motion and transform faults' },
    { color: SKY, label: 'Moving plate, an idealised lune' },
    { color: VIOLET, label: 'Ridge axis and sea floor opened since the start' },
    { color: ROSE, label: 'Velocity arrows, on the plate and at three real boundary sites' },
    { color: WHITE, label: 'Probe: lever arm R sin δ, track and velocity' },
    { color: GREY, label: 'Globe, geographic axis, equator and the pole’s meridian' },
  ],
  explanation: 'The Euler pole of the chosen plate pair sits on top of the globe, so the rotation axis is vertical and every small circle of motion is a horizontal ring. The first-named plate turns anticlockwise about the pole at the NUVEL-1A rate (DeMets and co-authors, 1994) times the rate slider. Each point keeps its angular distance δ and moves at v = ωR sin δ, because R sin δ is its distance from the axis: the white lever arm. Rose arrows grow with sin δ and are scaled to each pair’s own fastest speed. The rose dots are real places at their true distance and bearing from the pole. The violet sea floor opened at the stepped ridge is widest 90° from the pole, and the transform faults between ridge segments lie on small circles.',
  limitation: 'A rigid spherical-shell model: no plate deformation, no ellipticity, and an instantaneous angular velocity held constant for 30 Myr. NUVEL-1A averages the past 3.16 Myr and real poles migrate, so the timeline shows geometry and is not a forecast. The lune and its stepped ridge are schematic: the ridge is drawn through the named sites where it can be, but it is not a mapped boundary, and North America against the Pacific is really a transform margin along one small circle. Arrow lengths compare speeds within a pair, not between pairs.',
  readouts(params, fraction = START) {
    const state = plateState(asControls(params), fraction)
    const pole = formatPosition(state.pole.lat, state.pole.lon)
    const rateText = Math.abs(state.rateScale - 1) < 5e-7
      ? `${formatRate(state.rate)}°/Myr`
      : `${formatRate(state.pole.rate)} × ${state.rateScale.toFixed(3)} = ${formatRate(state.rate)}°/Myr`
    return [
      { label: `NUVEL-1A pole and rate: ${NUVEL_1A[state.pair.moving].name} relative to ${NUVEL_1A[state.pair.fixed].name}`, value: `${pole} · ${rateText}` },
      { label: 'Probe speed v = ωR sin δ', value: `${state.speed.toFixed(1)} mm/yr at δ = ${state.delta.toFixed(1)}° (arm ${state.leverArm.toFixed(0)} km)` },
      { label: 'Probe today: position and heading', value: `${formatPosition(state.startLat, state.startLon)} · ${quadrantBearing(state.startAzimuth)}` },
      { label: 'Turn and travel at this rate', value: `${state.elapsed.toFixed(1)} Myr · ${state.rotation.toFixed(2)}° · ${state.travel.toFixed(0)} km` },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = plateState(asControls(params), fraction)
    const offsets = ridgeOffsets(state.pair)
    const alpha = state.rotation
    const bands = BAND_EDGES.length - 1
    const arrowScale = ARROW_LENGTH * state.rateScale

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = [globeSurface()]

    // 1. Geography carried into the pole frame: spin axis, equator and the meridian through the Euler pole.
    const north: Vec = [0, 0, 1]
    const { pole } = poleFrame(state.pair)
    const northTip = vectorToWorld(state.pairIndex, north, R * 1.13)
    lines.push({ points: [vectorToWorld(state.pairIndex, north, -R * 1.13), northTip], color: GREY, opacity: 0.6 })
    points.push({ position: northTip, color: GREY, size: 0.06 })
    lines.push({
      points: Array.from({ length: 73 }, (_, i) => toWorld(state.pairIndex, 0, i * 5)),
      color: GREY,
      opacity: 0.42,
    })
    const tilt = Math.max(1e-9, Math.hypot(pole[0], pole[1]))
    const eastOfNorth: Vec = [pole[0] / tilt, pole[1] / tilt, 0]
    lines.push({
      points: Array.from({ length: 73 }, (_, i) => {
        const a = i * 5 * DEG
        return vectorToWorld(state.pairIndex, [Math.sin(a) * eastOfNorth[0], Math.sin(a) * eastOfNorth[1], Math.cos(a)])
      }),
      color: GREY,
      opacity: 0.26,
    })

    // 2. Euler axis, pole, antipole and the sense of rotation.
    lines.push({ points: [[0, -2.82, 0], [0, 2.82, 0]], color: AMBER, opacity: 0.95 })
    points.push({ position: [0, R, 0], color: AMBER, size: 0.085 }, { position: [0, -R, 0], color: AMBER, size: 0.055 })
    const sense = Array.from({ length: 23 }, (_, i) => {
      const a = (300 * i * DEG) / 22
      return [0.3 * Math.sin(a), 2.62, 0.3 * Math.cos(a)] as Vec3
    })
    const end = sense[sense.length - 1]
    const endAngle = 300 * DEG
    const endDir: Vec3 = [Math.cos(endAngle), 0, -Math.sin(endAngle)]
    const endOut: Vec3 = [Math.sin(endAngle), 0, Math.cos(endAngle)]
    lines.push(
      { points: sense, color: AMBER, opacity: 0.9 },
      {
        points: [
          [end[0] - endDir[0] * 0.12 + endOut[0] * 0.07, end[1], end[2] - endDir[2] * 0.12 + endOut[2] * 0.07],
          end,
          [end[0] - endDir[0] * 0.12 - endOut[0] * 0.07, end[1], end[2] - endDir[2] * 0.12 - endOut[2] * 0.07],
        ],
        color: AMBER,
        opacity: 0.9,
      },
    )

    // 3. Small circles about the pole, every 15°, and the probe's own small circle.
    for (const delta of RING_DELTAS) lines.push({ points: ring(delta), color: CYAN, opacity: 0.24 })
    lines.push({ points: ring(state.delta, 96), color: CYAN, opacity: 0.95 })

    // 4. Sea floor opened since the start (violet), the old edge on the fixed plate and the ridge axis.
    const plateVertices: Vec3[] = []
    const plateIndices: number[] = []
    const floorVertices: Vec3[] = []
    const floorIndices: number[] = []
    for (let k = 0; k < bands; k++) {
      const d0 = BAND_EDGES[k]
      const d1 = BAND_EDGES[k + 1]
      addPatch(plateVertices, plateIndices, d0, d1, offsets[k] + alpha, LEADING_EDGE_PSI + alpha)
      if (alpha > 1e-6) addPatch(floorVertices, floorIndices, d0, d1, offsets[k], offsets[k] + alpha)
      lines.push({ points: meridianArc(offsets[k] + alpha / 2, d0, d1), color: VIOLET, opacity: 1 })
      lines.push({ points: meridianArc(offsets[k], d0, d1), color: VIOLET, opacity: 0.5 })
      if (k < bands - 1) {
        // Fracture-zone trace across the new sea floor, then the active transform between the two ridge axes.
        const low = Math.min(offsets[k], offsets[k + 1])
        const high = Math.max(offsets[k], offsets[k + 1]) + alpha
        lines.push({ points: parallelArc(d1, low, high), color: CYAN, opacity: 0.4 })
        lines.push({ points: parallelArc(d1, offsets[k] + alpha / 2, offsets[k + 1] + alpha / 2), color: CYAN, opacity: 0.98 })
      }
    }
    surfaces.push({ vertices: plateVertices, indices: plateIndices, color: SKY, opacity: 0.3 })
    if (floorIndices.length) surfaces.push({ vertices: floorVertices, indices: floorIndices, color: VIOLET, opacity: 0.34 })

    // 5. Outline of the moving plate: stepped trailing edge, far end, leading meridian, near end.
    const outline: Vec3[] = []
    for (let k = 0; k < bands; k++) {
      outline.push(...meridianArc(offsets[k] + alpha, BAND_EDGES[k], BAND_EDGES[k + 1]))
      if (k < bands - 1) outline.push(...parallelArc(BAND_EDGES[k + 1], offsets[k] + alpha, offsets[k + 1] + alpha))
    }
    outline.push(...parallelArc(BAND_EDGES[bands], offsets[bands - 1] + alpha, LEADING_EDGE_PSI + alpha))
    outline.push(...meridianArc(LEADING_EDGE_PSI + alpha, BAND_EDGES[bands], BAND_EDGES[0], 40))
    outline.push(...parallelArc(BAND_EDGES[0], LEADING_EDGE_PSI + alpha, offsets[0] + alpha))
    lines.push({ points: outline, color: SKY, opacity: 0.92 })

    // 6. Velocity arrows on one meridian of the plate, growing as sin δ, and at the three real sites.
    for (const delta of RING_DELTAS) {
      for (const seg of tangentArrow(delta, ARROW_PSI + alpha, arrowScale * Math.sin(delta * DEG), ROSE, 0.92)) lines.push(seg)
    }
    for (const site of state.sites) {
      points.push({ position: polePoint(site.delta, site.psi, R * 1.004), color: ROSE, size: 0.062 })
      for (const seg of tangentArrow(site.delta, site.psi, arrowScale * Math.sin(site.delta * DEG), ROSE, 0.98)) lines.push(seg)
    }

    // 7. Probe: start marker, track along its small circle, lever arm from the axis, δ arc and velocity.
    const psiNow = state.startPsi + alpha
    const probe = polePoint(state.delta, psiNow, R * 1.004)
    const foot: Vec3 = [0, R * Math.cos(state.delta * DEG), 0]
    lines.push(
      { points: [foot, probe], color: WHITE, opacity: 0.85 },
      { points: [[0, 0, 0], probe], color: WHITE, opacity: 0.36 },
      { points: meridianArc(psiNow, 0, state.delta, Math.max(4, Math.ceil(state.delta / 5))), color: WHITE, opacity: 0.6 },
    )
    if (alpha > 1e-6) lines.push({ points: parallelArc(state.delta, state.startPsi, psiNow).map(p => [p[0] * 1.004, p[1] * 1.004, p[2] * 1.004] as Vec3), color: WHITE, opacity: 0.98 })
    for (const seg of tangentArrow(state.delta, psiNow, arrowScale * Math.sin(state.delta * DEG), WHITE, 1)) lines.push(seg)
    points.push(
      { position: polePoint(state.delta, state.startPsi, R * 1.004), color: WHITE, size: 0.04 },
      { position: foot, color: WHITE, size: 0.04 },
      { position: probe, color: WHITE, size: 0.085 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'san-andreas-small-circle', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'east-pacific-rise-opening', kind: 'scene', params: { probe: 78.2, rateScale: 1, pair: 2 }, fraction: 1, view: 'front' },
  { name: 'atlantic-sine-law-closure', kind: 'plate', params: { probe: 76.9, rateScale: 1, pair: 1 }, fraction: START },
]
