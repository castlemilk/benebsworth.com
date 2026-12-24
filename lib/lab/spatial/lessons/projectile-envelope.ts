import { ProjectileEnvelopeDiagram } from '../../../../components/lab/spatial/diagrams/projectile-envelope'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  envelopeHeight, fixed, projectileState, type ProjectileInput,
} from '../models/projectile-envelope'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b16cea'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const BLUE = '#4c9be8'
const LIME = '#bef264'
const WHITE = '#eff8ff'

export const STAGE_LIMIT = 2.95
export const START = 0.78

const DOME_RINGS = 12
const DOME_SEGMENTS = 32

const inputOf = (params: SpatialParams): ProjectileInput => ({
  speed: params.speed,
  height: params.height,
  thetaDeg: params.theta,
  drag: params.drag,
})

const clampWorld = ([x, y, z]: Vec3): Vec3 => [
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, x)),
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, y)),
  Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, z)),
]

const circleAt = (radius: number, y: number, segments = 48): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => {
    const phi = (TAU * i) / segments
    return [radius * Math.cos(phi), y, radius * Math.sin(phi)] as Vec3
  })

export const lesson: SpatialLesson = {
  slug: 'projectile-envelope',
  blogSlug: 'why-forty-five-degrees-is-rarely-the-best-launch-angle',
  title: 'Projectile safety parabola',
  category: 'physics',
  description: 'Launch from a 15 m cliff at 20 m/s inside the 3D Torricelli paraboloid of safety: 37.20° reaches 53.72 m while 45° stops at 52.44 m.',
  accent: VIOLET,
  diagram: ProjectileEnvelopeDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · flight fraction from launch to landing',
  defaults: { theta: 35, height: 15, speed: 20, drag: 0 },
  controls: [
    { key: 'theta', label: 'Launch angle θ', min: 5, max: 85, step: 1, unit: '°' },
    { key: 'height', label: 'Launch height h', min: 0, max: 40, step: 1, unit: 'm' },
    { key: 'speed', label: 'Launch speed v₀', min: 10, max: 30, step: 1, unit: 'm/s' },
    { key: 'drag', label: 'Linear drag k', min: 0, max: 0.3, step: 0.02, unit: 's⁻¹' },
  ],
  presets: [
    { label: 'Cliff throw (h = 15 m, 35°)', params: { theta: 35, height: 15, speed: 20, drag: 0 } },
    { label: 'Flat ground (h = 0 m, 45°)', params: { theta: 45, height: 0, speed: 20, drag: 0 } },
    { label: 'Steep cliff (h = 30 m, 32°)', params: { theta: 32, height: 30, speed: 20, drag: 0 } },
    { label: 'With air drag (k = 0.2 s⁻¹)', params: { theta: 35, height: 15, speed: 20, drag: 0.2 } },
  ],
  stops: [
    { label: 'Launch', fraction: 0 },
    { label: 'Apex', fraction: 0.36 },
    { label: 'Envelope touch', fraction: START },
    { label: 'Landing', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: '3D paraboloid of safety (Torricelli bounding envelope)' },
    { color: AMBER, label: 'Active trajectory at launch angle θ and landing point' },
    { color: CYAN, label: 'Optimal-range trajectory θ* touching the envelope at ground level' },
    { color: BLUE, label: 'Reference 45° trajectory for direct comparison' },
    { color: LIME, label: 'Moving projectile and instantaneous velocity vector' },
    { color: WHITE, label: 'Launch tower of height h and maximum-range ground ring' },
  ],
  explanation: 'Every trajectory launched with the same speed v₀ from height h stays inside a single dome: the Torricelli paraboloid of safety. A steeper launch hits that dome in midair and drops back inside it; a shallower launch hits the ground before reaching it. Maximum horizontal range occurs at the exact angle θ* whose curve kisses the safety dome right as it strikes the ground. From flat ground (h = 0) with no drag that angle is 45°. Raise the launch point to a 15 m cliff and the extra fall time rewards horizontal speed over hang time, pulling θ* down to 37.20°; turning on linear air drag pulls θ* lower still.',
  limitation: 'Assumes uniform gravity g = 9.81 m/s² over a flat horizontal landing plane and no wind, spin or Magnus lift. Air resistance is modelled as linear viscous drag (−k v) so the trajectory and bounding dome stay closed-form; real fast projectiles experience quadratic drag (−c v²), which skews trajectories more steeply on descent and reduces optimal angles even further.',
  readouts(params, fraction = START) {
    const state = projectileState(inputOf(params), fraction)
    const { input, active, optimal, angle45, current, envelopeMargin } = state
    const diffText = Math.abs(state.deltaVs45) < 0.005
      ? 'matches 45°'
      : state.deltaVs45 > 0
        ? `+${fixed(state.deltaVs45, 2)} m vs 45°`
        : `${fixed(state.deltaVs45, 2)} m vs 45°`
    const clearance = envelopeMargin === null
      ? 'outside drag asymptote'
      : `${fixed(envelopeMargin, 2)} m below dome`
    return [
      {
        label: 'Active range R(θ) and flight time',
        value: `${fixed(active.range, 2)} m in ${fixed(active.flightTime, 2)} s (${diffText})`,
      },
      {
        label: 'Optimal angle θ* and maximum range',
        value: `θ* = ${fixed(optimal.thetaDeg, 2)}°, R_max = ${fixed(optimal.range, 2)} m`,
      },
      {
        label: '45° reference range',
        value: `${fixed(angle45.range, 2)} m (short by ${fixed(state.optimalGainVs45, 2)} m)`,
      },
      {
        label: 'Projectile position and dome clearance',
        value: `x = ${fixed(current.x, 2)} m, z = ${fixed(current.z, 2)} m (${clearance}; t = ${fixed(current.t, 2)} s, h = ${input.height.toFixed(0)} m)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = projectileState(inputOf(params), fraction)
    const { input, active, optimal, angle45, current, maxRange, vacuumMaxRange, vacuumPeakZ } = state

    // Scale against the vacuum reference so turning on drag visibly shrinks the dome and trajectories.
    const scale = Math.min(2.4 / Math.max(vacuumMaxRange, 1), 2.5 / Math.max(vacuumPeakZ, 1))
    const groundY = -0.48 * vacuumPeakZ * scale
    const toWorld = (x: number, y: number, z: number): Vec3 => clampWorld([x * scale, groundY + z * scale, y * scale])

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 3D Paraboloid of safety (translucent mesh + latitude rings + 8 meridian ribs).
    const domeVertices: Vec3[] = []
    const domeIndices: number[] = []
    for (let j = 0; j <= DOME_RINGS; j++) {
      const r = maxRange * (j / DOME_RINGS)
      const z = Math.max(0, envelopeHeight(input.speed, input.height, input.drag, r) ?? 0)
      for (let i = 0; i <= DOME_SEGMENTS; i++) {
        const phi = (TAU * i) / DOME_SEGMENTS
        domeVertices.push(toWorld(r * Math.cos(phi), r * Math.sin(phi), z))
      }
    }
    const stride = DOME_SEGMENTS + 1
    for (let j = 0; j < DOME_RINGS; j++) {
      for (let i = 0; i < DOME_SEGMENTS; i++) {
        const a = j * stride + i
        domeIndices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
      }
    }
    surfaces.push({ vertices: domeVertices, indices: domeIndices, color: VIOLET, opacity: 0.14 })

    // Horizontal contour rings on the safety dome.
    for (const frac of [0.35, 0.65, 0.88]) {
      const r = maxRange * frac
      const z = Math.max(0, envelopeHeight(input.speed, input.height, input.drag, r) ?? 0)
      lines.push({ points: circleAt(r * scale, groundY + z * scale, 48).map(clampWorld), color: VIOLET, opacity: 0.34 })
    }
    // 8 meridian ribs down the safety dome.
    for (let k = 0; k < 8; k++) {
      const phi = (TAU * k) / 8
      const rib: Vec3[] = []
      for (let j = 0; j <= 20; j++) {
        const r = maxRange * (j / 20)
        const z = Math.max(0, envelopeHeight(input.speed, input.height, input.drag, r) ?? 0)
        rib.push(toWorld(r * Math.cos(phi), r * Math.sin(phi), z))
      }
      lines.push({ points: rib, color: VIOLET, opacity: 0.3 })
    }

    // Ground landing ring of radius R_max and launch tower of height h.
    lines.push({ points: circleAt(maxRange * scale, groundY, 64).map(clampWorld), color: WHITE, opacity: 0.65 })
    lines.push({ points: [toWorld(0, 0, 0), toWorld(maxRange, 0, 0)], color: WHITE, opacity: 0.35 })
    if (input.height > 0.01) {
      lines.push({ points: [toWorld(0, 0, 0), toWorld(0, 0, input.height)], color: WHITE, opacity: 0.95 })
    }
    points.push({ position: toWorld(0, 0, input.height), color: WHITE, size: 0.05 })

    // Reference 45° trajectory (muted blue).
    lines.push({
      points: angle45.points.map(p => toWorld(p.x, 0, p.z)),
      color: BLUE,
      opacity: 0.72,
    })
    points.push({ position: toWorld(angle45.range, 0, 0), color: BLUE, size: 0.048 })

    // Optimal-angle trajectory θ* (cyan).
    lines.push({
      points: optimal.points.map(p => toWorld(p.x, 0, p.z)),
      color: CYAN,
      opacity: 0.95,
    })
    points.push({ position: toWorld(optimal.range, 0, 0), color: CYAN, size: 0.058 })

    // Active trajectory at launch angle θ (bright amber).
    lines.push({
      points: active.points.map(p => toWorld(p.x, 0, p.z)),
      color: AMBER,
      opacity: 1,
    })
    points.push({ position: toWorld(active.range, 0, 0), color: AMBER, size: 0.06 })
    if (active.touchesInFlight && active.touchZ > 0.05) {
      points.push({ position: toWorld(active.touchX, 0, active.touchZ), color: VIOLET, size: 0.055 })
    }

    // Moving projectile + instantaneous velocity vector arrow (lime).
    const pos = toWorld(current.x, 0, current.z)
    points.push({ position: pos, color: LIME, size: 0.075 })
    const vNorm = Math.hypot(current.vx, current.vz) || 1
    const vLen = Math.min(0.55, 0.22 + 0.015 * current.speed)
    const tip = clampWorld([
      pos[0] + (current.vx / vNorm) * vLen,
      pos[1] + (current.vz / vNorm) * vLen,
      pos[2],
    ])
    lines.push(...arrow(pos, tip, LIME))

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'cliff-safety-paraboloid', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'drag-shrunk-envelope', kind: 'scene', params: { theta: 35, height: 15, speed: 20, drag: 0.2 }, fraction: 0.82, view: 'perspective' },
  { name: 'range-curve-and-envelope', kind: 'plate', fraction: START },
]
