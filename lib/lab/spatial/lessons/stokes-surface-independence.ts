import { StokesSurfaceIndependenceDiagram } from '../../../../components/lab/spatial/diagrams/stokes-surface-independence'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  HALF_PI, field, ringTangent, stokesState, surfacePoint, type LabControls, type LoopFrame,
} from '../models/stokes-surface-independence'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const WHITE = '#eff8ff'
const VIOLET = '#b59aff'
const LIME = '#bef264'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const CYAN = '#55e6d0'

/** World units per loop radius a = 1. */
export const WORLD_SCALE = 1.6
/** The loop centre sits below the stage centre so a sock two radii deep and a bowl one radius deep both fit. */
export const WORLD_DROP = -0.65
/** World length of a field arrow per unit of |F| (ωa). */
const FIELD_ARROW = 0.85
const START = 0.5
const THETA_STEPS = 12
const PHI_STEPS = 24

/**
 * Right-handed map from model axes to the stage: model x stays world +x, model z (the axis the curl decays
 * along) becomes world +y (up), and model y becomes world −z (away from the default camera). Its determinant
 * is +1, so counter-clockwise loops and right-hand normals keep their sense on screen.
 */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [WORLD_SCALE * x, WORLD_SCALE * z + WORLD_DROP, 0 - WORLD_SCALE * y]

const controlsOf = (params: SpatialParams): LabControls => ({ depth: params.depth, decay: params.decay, tilt: params.tilt })

const fixed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

export const residualText = (value: number) => {
  if (value <= 1e-12) return '≤1e−12'
  const exponent = Math.floor(Math.log10(value))
  return `${(value / 10 ** exponent).toFixed(1)}e${exponent < 0 ? `−${Math.abs(exponent)}` : exponent}`
}

export const degreesText = (value: number) => `${Number(value.toFixed(1))}°`

const ring = (depth: number, frame: LoopFrame, theta: number, samples = 72): Vec3[] =>
  Array.from({ length: samples + 1 }, (_, j) => toWorld(surfacePoint(depth, frame, theta, TAU * j / samples)))

/** Triangles of the patch 0 ≤ θ ≤ thetaMax on a regular grid, already in world coordinates. */
function patchMesh(depth: number, frame: LoopFrame, thetaMax: number, color: string, opacity: number): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= THETA_STEPS; i++) {
    for (let j = 0; j <= PHI_STEPS; j++) vertices.push(toWorld(surfacePoint(depth, frame, thetaMax * i / THETA_STEPS, TAU * j / PHI_STEPS)))
  }
  const stride = PHI_STEPS + 1
  for (let i = 0; i < THETA_STEPS; i++) {
    for (let j = 0; j < PHI_STEPS; j++) {
      const a = i * stride + j, b = a + stride, c = a + 1, d = b + 1
      indices.push(a, b, d)
      if (i > 0) indices.push(a, d, c)
    }
  }
  return { vertices, indices, color, opacity }
}

export const lesson: SpatialLesson = {
  slug: 'stokes-surface-independence',
  blogSlug: 'any-surface-on-the-same-loop-catches-the-same-curl',
  title: 'Stokes’ theorem on any spanning surface',
  category: 'maths',
  description: 'Stretch a disc into a hemisphere, a sock or a bowl on one loop and watch the curl flux hold at the circulation, 3.1416 ωa².',
  accent: BLUE,
  diagram: StokesSurfaceIndependenceDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · the ring grows from the pole (θ = 0°) to the loop (θ = 90°)',
  defaults: { depth: 1, decay: 1, tilt: 0 },
  controls: [
    { key: 'depth', label: 'Bulge depth h', min: -1, max: 2, step: 0.1, unit: 'a' },
    { key: 'decay', label: 'Curl decay rate k', min: 0, max: 1.5, step: 0.1, unit: '1/a' },
    { key: 'tilt', label: 'Loop tilt τ', min: 0, max: 45, step: 5, unit: '°' },
  ],
  presets: [
    { label: 'Hemisphere (h = 1)', params: { depth: 1, decay: 1, tilt: 0 } },
    { label: 'Flat disc (h = 0)', params: { depth: 0, decay: 1, tilt: 0 } },
    { label: 'Deep sock (h = 2)', params: { depth: 2, decay: 1, tilt: 0 } },
    { label: 'Tilted loop, bowl below', params: { depth: -1, decay: 1, tilt: 30 } },
  ],
  stops: [
    { label: 'Pole (θ = 0°)', fraction: 0 },
    { label: 'Halfway (θ = 45°)', fraction: START },
    { label: 'Near the rim (θ = 72°)', fraction: 0.8 },
    { label: 'Whole surface (θ = 90°)', fraction: 1 },
  ],
  legend: [
    { color: WHITE, label: 'Loop C of radius a, traversed counter-clockwise about its normal' },
    { color: LIME, label: 'Field F sampled on the loop (its part along the loop sums to Γ)' },
    { color: BLUE, label: 'Spanning surface of depth h, shaded more heavily inside the ring' },
    { color: VIOLET, label: 'Flat reference disc that closes the pair' },
    { color: AMBER, label: 'Curl lines carrying 5% of the flux each, and dots where they cross along the normal' },
    { color: ROSE, label: 'Curl lines that go in and out of the surface, and dots where they cross against the normal' },
    { color: CYAN, label: 'Ring at parameter θ on both surfaces' },
  ],
  explanation: 'The white loop is fixed. The blue surface and the violet flat disc both span it, so together they close off a volume. Twenty amber curl lines start from cells of equal flux on the disc, and because the curl has zero divergence and never vanishes here, each one must also cross the blue surface, however far that surface is stretched: out through a dome or a sock, in through a bowl. Deepen the bulge and the piercings spread out, the flux density at the pole drops, and the totals in the readouts do not move. The cyan ring marks the same parameter θ on both surfaces: the patches inside it hold different shares of the flux until the ring reaches the loop.',
  limitation: 'One explicit field, F = ½ e^(−kz)(−y, x, 0) in units where the loop radius a and the curl ω on the plane z = 0 are both 1, and one family of spanning surfaces, the half-spheroids of depth h. Fluxes use 32-point Gauss-Legendre quadrature in θ and a 64-point periodic sum in φ, which agree with the closed form π cos τ I₀(k sin τ) to better than 1e−12 across the control ranges. The theorem needs a smooth field on an orientable surface with the loop as its whole boundary; the Lab does not draw surfaces with handles, self-intersections or a singular field line threading the loop. The return lines are a sample chosen for visibility, not an equal-flux set.',
  readouts(params, fraction = START) {
    const state = stokesState(controlsOf(params), fraction)
    return [
      {
        label: 'Circulation Γ around the loop',
        value: `${fixed(state.circulation, 4)} ωa² (three integrals agree to ${residualText(state.maxResidual)})`,
      },
      {
        label: 'Curl flux, surface | flat disc',
        value: `${fixed(state.fluxActive, 4)} | ${fixed(state.fluxDisc, 4)} ωa² (closed pair ${fixed(state.closedPairFlux, 4)})`,
      },
      {
        label: 'Flux density at pole, surface | disc',
        value: `${fixed(state.poleDensityActive, 3)} | ${fixed(state.poleDensityDisc, 3)} ω`,
      },
      {
        label: `Patch inside ring θ = ${degreesText(state.thetaRingDeg)}, surface | disc`,
        value: `${fixed(state.patchActive, 4)} | ${fixed(state.patchDisc, 4)} ωa² (${(100 * state.patchShareActive).toFixed(1)}% | ${(100 * state.patchShareDisc).toFixed(1)}% of Γ)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = stokesState(controlsOf(params), fraction)
    const { depth, decay, frame, thetaRing } = state

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // Translucent spanning surface and flat reference disc, plus a second layer over the patch inside the ring.
    surfaces.push(patchMesh(depth, frame, HALF_PI, BLUE, 0.16))
    surfaces.push(patchMesh(0, frame, HALF_PI, VIOLET, 0.13))
    if (thetaRing > 1e-6) surfaces.push(patchMesh(depth, frame, thetaRing, BLUE, 0.18))

    // Parameter grid: latitudes every 15° and meridians every 30° on the surface, a sparser copy on the disc.
    for (const thetaDeg of [15, 30, 45, 60, 75]) {
      lines.push({ points: ring(depth, frame, thetaDeg * Math.PI / 180), color: BLUE, opacity: 0.38 })
    }
    for (let j = 0; j < 12; j++) {
      const phi = TAU * j / 12
      lines.push({
        points: Array.from({ length: 19 }, (_, i) => toWorld(surfacePoint(depth, frame, HALF_PI * i / 18, phi))),
        color: BLUE, opacity: 0.3,
      })
    }
    for (const thetaDeg of [30, 60]) {
      lines.push({ points: ring(0, frame, thetaDeg * Math.PI / 180), color: VIOLET, opacity: 0.34 })
    }
    for (let j = 0; j < 3; j++) {
      const phi = Math.PI * j / 3
      lines.push({
        points: [toWorld(surfacePoint(0, frame, HALF_PI, phi)), toWorld(surfacePoint(0, frame, HALF_PI, phi + Math.PI))],
        color: VIOLET, opacity: 0.3,
      })
    }

    // The loop, with three chevrons for its direction of travel.
    lines.push({ points: ring(0, frame, HALF_PI, 96), color: WHITE, opacity: 1 })
    for (let j = 0; j < 3; j++) {
      const phi = TAU * (j + 0.5) / 3
      const at = surfacePoint(0, frame, HALF_PI, phi)
      const tangent = ringTangent(frame, HALF_PI, phi)
      const ahead: Vec3 = [at[0] + 0.14 * tangent[0], at[1] + 0.14 * tangent[1], at[2] + 0.14 * tangent[2]]
      const head = arrow(toWorld(at), toWorld(ahead), WHITE)[1]
      if (head) lines.push({ ...head, opacity: 1 })
    }

    // The field itself at sixteen points of the loop; only its component along the loop enters Γ.
    for (let j = 0; j < 16; j++) {
      const phi = TAU * j / 16
      const at = surfacePoint(0, frame, HALF_PI, phi)
      const f = field(at, decay)
      const from = toWorld(at)
      const to: Vec3 = [from[0] + FIELD_ARROW * f[0], from[1] + FIELD_ARROW * f[2], from[2] - FIELD_ARROW * f[1]]
      lines.push(...arrow(from, to, LIME))
    }

    // Curl lines with an arrowhead at the downstream end, and a dot at every crossing.
    for (const line of state.lines) {
      const color = line.kind === 'thread' ? AMBER : ROSE
      const path = line.path.map(toWorld)
      lines.push({ points: path, color, opacity: line.kind === 'thread' ? 0.95 : 0.85 })
      const head = arrow(path[path.length - 2], path[path.length - 1], color)[1]
      if (head) lines.push(head)
      for (const crossing of line.crossings) {
        if (crossing.surface === 'disc') {
          if (Math.abs(depth) > 1e-9) points.push({ position: toWorld(crossing.point), color: VIOLET, size: 0.04 })
        } else {
          points.push({ position: toWorld(crossing.point), color: crossing.sign > 0 ? AMBER : ROSE, size: 0.05 })
        }
      }
    }

    // The ring at the timeline's θ on the surface and on the disc.
    if (thetaRing > 1e-6) {
      lines.push({ points: ring(depth, frame, thetaRing, 96), color: CYAN, opacity: 1 })
      if (Math.abs(depth) > 1e-9) lines.push({ points: ring(0, frame, thetaRing, 96), color: CYAN, opacity: 0.7 })
    } else {
      points.push({ position: toWorld(surfacePoint(depth, frame, 0, 0)), color: CYAN, size: 0.05 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'hemisphere-and-disc-threaded', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'deep-sock-same-twenty-lines', kind: 'scene', params: { depth: 2, decay: 1, tilt: 0 }, fraction: START, view: 'perspective' },
  { name: 'bowl-flux-overshoots-and-returns', kind: 'plate', params: { depth: -1, decay: 1, tilt: 30 }, fraction: 0.8 },
]
