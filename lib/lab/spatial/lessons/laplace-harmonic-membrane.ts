import { LaplaceHarmonicMembraneDiagram } from '../../../../components/lab/spatial/diagrams/laplace-harmonic-membrane'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  MEAN_TEMP,
  boundaryTemperature,
  dipoleValue,
  fixed,
  harmonicValue,
  laplaceState,
  type LaplaceInput,
} from '../models/laplace-harmonic-membrane'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'

/** World radius of the unit disc r = 1 and vertical scale per unit temperature above a₀. */
export const DISC_RADIUS = 2.05
export const Z_SCALE = 0.78
export const STAGE_LIMIT = 2.95
export const START = 0.5

const RADIAL_RINGS = 12
const ANGULAR_SEGMENTS = 40
const RIM_SEGMENTS = 120
const PROBE_SEGMENTS = 96

/**
 * Right-handed world coordinates with y up:
 * polar (r, θ) and temperature u map to (DISC_RADIUS·r cos θ, Z_SCALE·(u − a₀), −DISC_RADIUS·r sin θ).
 */
export const toWorld = (r: number, theta: number, u: number): Vec3 => [
  DISC_RADIUS * r * Math.cos(theta),
  Z_SCALE * (u - MEAN_TEMP),
  -DISC_RADIUS * r * Math.sin(theta),
]

const inputOf = (params: SpatialParams): LaplaceInput => ({
  n: params.n,
  an: params.an,
  a1: params.a1,
})

function ringPoints(r: number, segments: number, evalU: (theta: number) => number): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const theta = (TAU * i) / segments
    return toWorld(r, theta, evalU(theta))
  })
}

export const lesson: SpatialLesson = {
  slug: 'laplace-harmonic-membrane',
  blogSlug: 'why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle',
  title: "Laplace's equation and the maximum principle",
  category: 'maths',
  description:
    'Clamp a wavy temperature f(θ) around the rim of a circular plate and watch steady-state conduction crush mode n = 4 to 6.25% halfway to the centre while locking every peak onto the boundary.',
  accent: BLUE,
  diagram: LaplaceHarmonicMembraneDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · averaging probe circle radius r₀ from 0.10 to 0.90',
  defaults: { n: 4, an: 0.8, a1: 0.5 },
  controls: [
    { key: 'n', label: 'Boundary harmonic mode n', min: 2, max: 10, step: 1 },
    { key: 'an', label: 'Ripple amplitude aₙ', min: 0, max: 1.2, step: 0.05 },
    { key: 'a1', label: 'Dipole tilt a₁', min: 0, max: 1, step: 0.05 },
  ],
  presets: [
    { label: 'Four-lobe rim (n = 4)', params: { n: 4, an: 0.8, a1: 0.5 } },
    { label: 'High-frequency ripple (n = 8)', params: { n: 8, an: 0.8, a1: 0.5 } },
    { label: 'Pure dipole ramp (aₙ = 0)', params: { n: 4, an: 0, a1: 0.5 } },
    { label: 'Symmetric crown (a₁ = 0, n = 6)', params: { n: 6, an: 0.8, a1: 0 } },
  ],
  stops: [
    { label: 'Near centre (r₀ = 0.10)', fraction: 0 },
    { label: 'Halfway in (r₀ = 0.50)', fraction: START },
    { label: 'Outer disc (r₀ = 0.70)', fraction: 0.75 },
    { label: 'Near rim (r₀ = 0.90)', fraction: 1 },
  ],
  legend: [
    { color: BLUE, label: 'Harmonic membrane u(r, θ) satisfying ∇²u = 0' },
    { color: AMBER, label: 'Boundary temperature rim f(θ) at r = 1 (holds global max & min)' },
    { color: CYAN, label: 'Averaging probe circle at r₀ (mean equals centre u(0, 0))' },
    { color: WHITE, label: 'Mean level u = a₀ and exact centre point (0, 0, a₀)' },
    { color: ROSE, label: 'Boundary peak at θ = 0 and radial profile u(r, 0)' },
    { color: VIOLET, label: 'Dipole baseline a₀ + a₁ r cos θ (dominant mode near centre)' },
  ],
  explanation:
    'A steady-state temperature field with no interior heat sources obeys Laplace’s equation ∇²u = 0. Because every point equals the average of its neighbours on any surrounding circle, no interior point can stand strictly higher than all points around it—so both the global maximum and minimum must sit on the amber rim r = 1. Expanding the boundary data in Fourier harmonics shows why: each mode cos(nθ) shrinks radially as rⁿ. Halfway in at r₀ = 0.50, mode n = 4 drops to 0.5⁴ = 6.25% of its rim amplitude, and mode n = 8 drops to 0.39%, leaving the cyan probe circle hugging the violet dipole plane.',
  limitation:
    'Models a steady-state, isotropic, homogeneous two-dimensional disc with zero internal heat generation (∇²u = 0) and prescribed Dirichlet rim temperature consisting of a mean, a dipole, and a single harmonic mode. Transient diffusion (u_t = α∇²u), internal sources (Poisson’s equation ∇²u = −q), insulated Neumann boundaries, and non-circular domains require additional terms or conformal mapping.',
  readouts(params, fraction = START) {
    const state = laplaceState(inputOf(params), fraction)
    return [
      {
        label: 'Centre value and circle mean u(0, 0)',
        value: `${fixed(state.centreValue, 4)} (mean on r₀ = ${fixed(state.probeRadius, 2)} is ${fixed(state.probeMean, 4)})`,
      },
      {
        label: `Mode-${state.input.n} radial survival r₀ⁿ`,
        value: `${fixed(state.modeDecay * 100, 2)}% at r₀ = ${fixed(state.probeRadius, 2)} (amplitude ${fixed(state.probeRippleAmplitude, 4)} of ${fixed(state.input.an, 2)})`,
      },
      {
        label: 'Maximum principle (probe vs rim max)',
        value: `probe max ${fixed(state.probeExtrema.max, 4)} < rim max ${fixed(state.rimExtrema.max, 4)}`,
      },
      {
        label: 'Range on probe circle vs rim',
        value: `probe [${fixed(state.probeExtrema.min, 4)}, ${fixed(state.probeExtrema.max, 4)}] inside rim [${fixed(state.rimExtrema.min, 4)}, ${fixed(state.rimExtrema.max, 4)}]`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const input = inputOf(params)
    const state = laplaceState(input, fraction)
    const r0 = state.probeRadius

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Harmonic membrane surface mesh over the unit disc (12 rings × 40 segments = 920 triangles).
    const vertices: Vec3[] = [toWorld(0, 0, MEAN_TEMP)]
    const indices: number[] = []
    for (let j = 1; j <= RADIAL_RINGS; j++) {
      const r = j / RADIAL_RINGS
      for (let i = 0; i < ANGULAR_SEGMENTS; i++) {
        const theta = (TAU * i) / ANGULAR_SEGMENTS
        vertices.push(toWorld(r, theta, harmonicValue(input, r, theta)))
      }
    }
    // Inner fan around the centre vertex 0.
    for (let i = 0; i < ANGULAR_SEGMENTS; i++) {
      const next = (i + 1) % ANGULAR_SEGMENTS
      indices.push(0, 1 + i, 1 + next)
    }
    // Outer concentric quads.
    for (let j = 1; j < RADIAL_RINGS; j++) {
      const ringA = 1 + (j - 1) * ANGULAR_SEGMENTS
      const ringB = 1 + j * ANGULAR_SEGMENTS
      for (let i = 0; i < ANGULAR_SEGMENTS; i++) {
        const next = (i + 1) % ANGULAR_SEGMENTS
        indices.push(ringA + i, ringB + i, ringB + next, ringA + i, ringB + next, ringA + next)
      }
    }
    surfaces.push({ vertices, indices, color: BLUE, opacity: 0.24 })

    // Subtle concentric circles and radial spokes on the membrane surface.
    for (const r of [0.25, 0.5, 0.75]) {
      lines.push({
        points: ringPoints(r, 64, theta => harmonicValue(input, r, theta)),
        color: BLUE,
        opacity: 0.36,
      })
    }
    for (let k = 0; k < 8; k++) {
      const theta = (TAU * k) / 8
      lines.push({
        points: Array.from({ length: 17 }, (_, i) => {
          const r = i / 16
          return toWorld(r, theta, harmonicValue(input, r, theta))
        }),
        color: BLUE,
        opacity: 0.28,
      })
    }

    // 2. Mean-temperature base reference circle u = a₀ at r = 1, plus exact centre point (0, 0, a₀).
    lines.push({
      points: ringPoints(1, 72, () => MEAN_TEMP),
      color: WHITE,
      opacity: 0.34,
    })
    points.push({ position: toWorld(0, 0, MEAN_TEMP), color: WHITE, size: 0.075 })

    // 3. Wavy boundary temperature rim f(θ) at r = 1, with vertical elevation ribs to the mean plane.
    lines.push({
      points: ringPoints(1, RIM_SEGMENTS, theta => boundaryTemperature(input, theta)),
      color: AMBER,
      opacity: 1,
    })
    for (let k = 0; k < 16; k++) {
      const theta = (TAU * k) / 16
      lines.push({
        points: [toWorld(1, theta, MEAN_TEMP), toWorld(1, theta, boundaryTemperature(input, theta))],
        color: AMBER,
        opacity: 0.34,
      })
    }

    // 4. Dipole baseline ring at r = r₀ (shows the flat tilted plane surviving deep inside).
    lines.push({
      points: ringPoints(r0, 72, theta => dipoleValue(input, r0, theta)),
      color: VIOLET,
      opacity: 0.65,
    })

    // 5. Glowing cyan averaging probe circle at r = r₀ + probe max marker.
    lines.push({
      points: ringPoints(r0, PROBE_SEGMENTS, theta => harmonicValue(input, r0, theta)),
      color: CYAN,
      opacity: 1,
    })
    points.push({
      position: toWorld(r0, state.probeExtrema.maxTheta, state.probeExtrema.max),
      color: CYAN,
      size: 0.068,
    })

    // 6. Radial profile along θ = 0 and rim global peak marker (maximum principle).
    lines.push({
      points: Array.from({ length: 25 }, (_, i) => {
        const r = i / 24
        return toWorld(r, 0, harmonicValue(input, r, 0))
      }),
      color: ROSE,
      opacity: 0.95,
    })
    points.push({
      position: toWorld(1, state.rimExtrema.maxTheta, state.rimExtrema.max),
      color: ROSE,
      size: 0.08,
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'harmonic-membrane-four-lobes', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'harmonic-membrane-high-mode', kind: 'scene', params: { n: 8, an: 0.8, a1: 0.5 }, fraction: START, view: 'perspective' },
  { name: 'radial-decay-and-probe-trace', kind: 'plate', fraction: START },
]
