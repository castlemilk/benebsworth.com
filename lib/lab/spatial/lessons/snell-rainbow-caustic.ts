import { SnellRainbowCausticDiagram } from '../../../../components/lab/spatial/diagrams/snell-rainbow-caustic'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, fixed, rainbowState, traceRay, type RainbowInput,
} from '../models/snell-rainbow-caustic'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#38bdf8'
const AMBER = '#ffc46b'
const CORAL = '#ff7b6b'
const CYAN = '#55e6d0'
const LIME = '#bef264'
const WHITE = '#eff8ff'

export const STAGE_LIMIT = 2.95
export const DROP_RADIUS = 1.05
export const START = 0.9

const SPHERE_BANDS = 10
const SPHERE_SEGMENTS = 24
const CONE_SEGMENTS = 36

const inputOf = (params: SpatialParams): RainbowInput => ({
  impact: params.impact,
  wavelengthNm: params.wavelength,
  bounces: params.bounces >= 2 ? 2 : 1,
})

const clampWorld = ([x, y, z]: Vec3): Vec3 => [
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, x)),
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, y)),
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, z)),
]

function buildDropSphere(): { surface: SpatialSurface; lines: SpatialLine[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= SPHERE_BANDS; j++) {
    const theta = (Math.PI * j) / SPHERE_BANDS
    for (let i = 0; i <= SPHERE_SEGMENTS; i++) {
      const phi = (TAU * i) / SPHERE_SEGMENTS
      vertices.push([
        DROP_RADIUS * Math.sin(theta) * Math.cos(phi),
        DROP_RADIUS * Math.cos(theta),
        DROP_RADIUS * Math.sin(theta) * Math.sin(phi),
      ])
    }
  }
  const stride = SPHERE_SEGMENTS + 1
  for (let j = 0; j < SPHERE_BANDS; j++) {
    for (let i = 0; i < SPHERE_SEGMENTS; i++) {
      const a = j * stride + i
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }
  const lines: SpatialLine[] = []
  // Equatorial circle in xy-plane (z = 0) where the ray fan travels.
  lines.push({
    points: Array.from({ length: 49 }, (_, i) => {
      const phi = (TAU * i) / 48
      return [DROP_RADIUS * Math.cos(phi), DROP_RADIUS * Math.sin(phi), 0] as Vec3
    }),
    color: SKY,
    opacity: 0.75,
  })
  // Orthogonal meridian in xz-plane (y = 0) and yz-plane (x = 0) for 3D depth.
  lines.push({
    points: Array.from({ length: 49 }, (_, i) => {
      const phi = (TAU * i) / 48
      return [DROP_RADIUS * Math.cos(phi), 0, DROP_RADIUS * Math.sin(phi)] as Vec3
    }),
    color: SKY,
    opacity: 0.35,
  })
  lines.push({
    points: Array.from({ length: 49 }, (_, i) => {
      const phi = (TAU * i) / 48
      return [0, DROP_RADIUS * Math.cos(phi), DROP_RADIUS * Math.sin(phi)] as Vec3
    }),
    color: SKY,
    opacity: 0.35,
  })
  return { surface: { vertices, indices, color: SKY, opacity: 0.16 }, lines }
}

function buildCausticCone(halfAngleDeg: number): { surface: SpatialSurface; lines: SpatialLine[] } {
  const phi = halfAngleDeg * DEG
  const cosP = Math.cos(phi)
  const sinP = Math.sin(phi)
  const uStart = DROP_RADIUS * 1.04
  const uEnd = 2.55
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let ring = 0; ring <= 1; ring++) {
    const u = ring === 0 ? uStart : uEnd
    const x = -u * cosP
    const r = u * sinP
    for (let i = 0; i <= CONE_SEGMENTS; i++) {
      const psi = (TAU * i) / CONE_SEGMENTS
      vertices.push(clampWorld([x, r * Math.cos(psi), r * Math.sin(psi)]))
    }
  }
  const stride = CONE_SEGMENTS + 1
  for (let i = 0; i < CONE_SEGMENTS; i++) {
    indices.push(i, i + 1, i + stride, i + 1, i + stride + 1, i + stride)
  }
  const lines: SpatialLine[] = []
  // Outer rim circle of the rainbow cone.
  lines.push({
    points: Array.from({ length: CONE_SEGMENTS + 1 }, (_, i) => {
      const psi = (TAU * i) / CONE_SEGMENTS
      return clampWorld([-uEnd * cosP, uEnd * sinP * Math.cos(psi), uEnd * sinP * Math.sin(psi)])
    }),
    color: CYAN,
    opacity: 0.8,
  })
  // 8 cone generators.
  for (let k = 0; k < 8; k++) {
    const psi = (TAU * k) / 8
    lines.push({
      points: [
        clampWorld([-uStart * cosP, uStart * sinP * Math.cos(psi), uStart * sinP * Math.sin(psi)]),
        clampWorld([-uEnd * cosP, uEnd * sinP * Math.cos(psi), uEnd * sinP * Math.sin(psi)]),
      ],
      color: CYAN,
      opacity: 0.35,
    })
  }
  return { surface: { vertices, indices, color: CYAN, opacity: 0.14 }, lines }
}

export const lesson: SpatialLesson = {
  slug: 'snell-rainbow-caustic',
  blogSlug: 'why-a-rainbow-is-always-at-forty-two-degrees',
  title: 'Rainbow caustic in a raindrop',
  category: 'earth',
  description: 'Trace sunlight through a spherical raindrop and watch rays pile up at Descartes’s 42.31° red caustic, with a 50.47° secondary bow beyond Alexander’s dark band.',
  accent: SKY,
  diagram: SnellRainbowCausticDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · light pulse along the ray through the raindrop',
  defaults: { impact: 0.86, wavelength: 656, bounces: 1 },
  controls: [
    { key: 'impact', label: 'Impact parameter b / R', min: 0.05, max: 0.99, step: 0.01 },
    { key: 'wavelength', label: 'Wavelength λ', min: 405, max: 656, step: 1, unit: 'nm' },
    {
      key: 'bounces',
      label: 'Internal reflections p',
      min: 1,
      max: 2,
      step: 1,
      choices: [
        { label: 'Primary (1 bounce)', value: 1 },
        { label: 'Secondary (2 bounces)', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'Primary red caustic (656 nm)', params: { impact: 0.86, wavelength: 656, bounces: 1 } },
    { label: 'Primary violet caustic (405 nm)', params: { impact: 0.86, wavelength: 405, bounces: 1 } },
    { label: 'Secondary red caustic (2 bounces)', params: { impact: 0.95, wavelength: 656, bounces: 2 } },
    { label: 'Central ray (b / R = 0.30)', params: { impact: 0.3, wavelength: 656, bounces: 1 } },
  ],
  stops: [
    { label: 'Entry refraction', fraction: 0.25 },
    { label: 'Internal reflection', fraction: 0.5 },
    { label: 'Exit refraction', fraction: 0.75 },
    { label: 'Caustic beam', fraction: START },
  ],
  legend: [
    { color: SKY, label: 'Spherical water raindrop (unit radius R)' },
    { color: AMBER, label: 'Parallel solar ray fan bunching at the caustic angle' },
    { color: CORAL, label: 'Active ray at impact parameter b / R and entry normal' },
    { color: CYAN, label: '3D Descartes caustic cone of half-angle φ_c around the antisolar axis' },
    { color: LIME, label: 'Moving wavefront pulse along the active ray' },
    { color: WHITE, label: 'Antisolar axis and drop-surface contact points' },
  ],
  explanation: 'Parallel sunlight strikes every part of a spherical raindrop, refracts into water by Snell’s law, reflects off the back wall, and refracts back out. Central rays return almost straight toward the Sun, while rays near the edge fold back too little; in between, at impact parameter b/R = 0.8617 for red light (n = 1.3314), the viewing angle φ = 4r − 2i hits a stationary maximum of 42.31°. Because the angle barely changes near that peak, a wide swath of incoming sunlight crowds out along the same 42.31° cone, lighting up the rainbow. Shorter wavelengths refract slightly more (violet 405 nm has n = 1.3435 and peaks at 40.58°), splitting the arc into colours. A second internal reflection reverses the spectrum and sets a minimum viewing angle of 50.47° for red, leaving Alexander’s dark band between 42.31° and 50.47°.',
  limitation: 'Treats light as geometric rays through a perfectly spherical drop of pure liquid water at 20 °C, ignoring Fresnel reflection amplitudes, polarisation, wave interference (Airy supernumerary bows), the Sun’s 0.53° angular diameter, and aerodynamic flattening of large falling raindrops.',
  readouts(params, fraction = START) {
    const state = rainbowState(inputOf(params), fraction)
    const { ray, caustic, redPrimary, redSecondary, pulse } = state
    const bowKind = ray.bounces === 1 ? 'primary' : 'secondary'
    const pulseStage = Math.abs(state.fraction - 0.25) < 0.02
      ? 'entry refraction'
      : Math.abs(state.fraction - 0.5) < 0.02
        ? (ray.bounces === 1 ? 'internal reflection' : 'between internal reflections')
        : Math.abs(state.fraction - 0.75) < 0.02
          ? 'exit refraction'
          : pulse.stage === 'incoming'
            ? 'incoming sunlight'
            : pulse.stage === 'internal'
              ? 'inside raindrop'
              : 'exiting along beam'
    return [
      {
        label: 'Angles at drop entry (Snell’s law)',
        value: `i = ${fixed(ray.incidenceDeg, 2)}°, r = ${fixed(ray.refractionDeg, 2)}° (n = ${fixed(state.n, 4)})`,
      },
      {
        label: 'Exit viewing angle φ from antisolar axis',
        value: `φ = ${fixed(ray.viewingAngleDeg, 2)}° (${bowKind} caustic ${fixed(caustic.viewingAngleDeg, 2)}° at b/R = ${fixed(caustic.impact, 4)})`,
      },
      {
        label: 'Bow width and Alexander’s dark band',
        value: `${fixed(state.bowWidthDeg, 2)}° bow (${ray.bounces === 1 ? 'red outside' : 'violet outside'}) · ${fixed(state.alexandersBandDeg, 2)}° dark band (${fixed(redPrimary.viewingAngleDeg, 2)}° to ${fixed(redSecondary.viewingAngleDeg, 2)}°)`,
      },
      {
        label: 'Wavefront pulse position',
        value: `${pulseStage} (x = ${fixed(pulse.position[0], 2)} R, y = ${fixed(pulse.position[1], 2)} R)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = rainbowState(inputOf(params), fraction)
    const { ray, caustic, pulse } = state

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const toWorld = ([x, y]: [number, number]): Vec3 => clampWorld([x * DROP_RADIUS, y * DROP_RADIUS, 0])

    // Spherical water drop.
    const drop = buildDropSphere()
    surfaces.push(drop.surface)
    lines.push(...drop.lines)

    // 3D Descartes caustic cone around the antisolar axis (−x).
    const cone = buildCausticCone(caustic.viewingAngleDeg)
    surfaces.push(cone.surface)
    lines.push(...cone.lines)

    // Antisolar reference axis through the drop centre.
    lines.push({ points: [[-2.7, 0, 0], [1.65, 0, 0]], color: WHITE, opacity: 0.4 })

    // Parallel ray fan showing bunching near the caustic angle.
    const fanImpacts = ray.bounces === 1
      ? [0.18, 0.34, 0.50, 0.64, 0.74, 0.81, 0.86, 0.90, 0.94, 0.97]
      : [0.60, 0.72, 0.80, 0.86, 0.90, 0.93, 0.95, 0.97, 0.985]
    for (const b of fanImpacts) {
      const tr = traceRay(b, state.n, ray.bounces)
      const p0 = tr.contacts[0]
      const pLast = tr.contacts[tr.contacts.length - 1]
      const pts: Vec3[] = [
        clampWorld([-2.55, p0[1] * DROP_RADIUS, 0]),
        ...tr.contacts.map(toWorld),
        clampWorld([
          (pLast[0] + tr.exitDir[0] * 1.65) * DROP_RADIUS,
          (pLast[1] + tr.exitDir[1] * 1.65) * DROP_RADIUS,
          0,
        ]),
      ]
      lines.push({ points: pts, color: AMBER, opacity: 0.32 })
    }

    // Active traced ray + entry surface normal.
    const p0 = ray.contacts[0]
    const pLast = ray.contacts[ray.contacts.length - 1]
    const activePts: Vec3[] = [
      clampWorld([-2.55, p0[1] * DROP_RADIUS, 0]),
      ...ray.contacts.map(toWorld),
      clampWorld([
        (pLast[0] + ray.exitDir[0] * 1.7) * DROP_RADIUS,
        (pLast[1] + ray.exitDir[1] * 1.7) * DROP_RADIUS,
        0,
      ]),
    ]
    lines.push({ points: activePts, color: CORAL, opacity: 1 })
    lines.push({
      points: [[0, 0, 0], toWorld([p0[0] * 1.4, p0[1] * 1.4])],
      color: CORAL,
      opacity: 0.5,
    })

    // Surface contact points on the drop.
    for (const pt of ray.contacts) {
      points.push({ position: toWorld(pt), color: WHITE, size: 0.048 })
    }

    // Moving wavefront pulse + short transverse wavefront bar.
    const pulseWorld = toWorld(pulse.position)
    points.push({ position: pulseWorld, color: LIME, size: 0.075 })
    const perpX = -pulse.direction[1] * 0.14
    const perpY = pulse.direction[0] * 0.14
    lines.push({
      points: [
        clampWorld([pulseWorld[0] - perpX, pulseWorld[1] - perpY, 0]),
        clampWorld([pulseWorld[0] + perpX, pulseWorld[1] + perpY, 0]),
      ],
      color: LIME,
      opacity: 0.95,
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'primary-caustic-cone', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'secondary-two-bounce-cone', kind: 'scene', params: { impact: 0.95, wavelength: 656, bounces: 2 }, fraction: START, view: 'perspective' },
  { name: 'descartes-deflection-curve', kind: 'plate', fraction: START },
]
