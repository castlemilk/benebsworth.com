import { DiffusionScoreFlowDiagram } from '../../../../components/lab/spatial/diagrams/diffusion-score-flow'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  INIT_RADIUS, RK4_STEPS, SIGMA_0, alphaBar, evaluateScore, frameState,
} from '../models/diffusion-score-flow'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#a78bfa'
const ROSE = '#ff8fab'
const WHITE = '#eff8ff'
const GREY = '#8d99ae'

export const START_FRACTION = 0.7
export const BASE_HORIZ_SCALE = 0.86
export const MAX_HORIZ_EXTENT = 2.55
export const TIME_HALF_HEIGHT = 2.0

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))
const signed = (value: number, digits = 3) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Right-handed world mapping from diffusion spacetime (x₁, x₂, t) to Three.js (x, y up, z):
 *   x = scale · x₁,  y = −2 + 4 t (t = 0 data bottom, t = 1 noise top),  z = −scale · x₂.
 */
export function computeHorizScale(radius: number, maxTrajectoryRadius: number): number {
  const needed = Math.max(2.35, radius + 2 * SIGMA_0 + 0.15, maxTrajectoryRadius + 0.1)
  return Math.min(BASE_HORIZ_SCALE, MAX_HORIZ_EXTENT / needed)
}

export function toWorld(x1: number, x2: number, t: number, scale: number): Vec3 {
  return [x1 * scale, -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t, -x2 * scale]
}

function horizontalCircle(
  cx: number,
  cy: number,
  r: number,
  t: number,
  scale: number,
  segments: number,
  clipHalf?: number,
): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i <= segments; i++) {
    const ang = TAU * i / segments
    let px = (cx + r * Math.cos(ang)) * scale
    let pz = -(cy + r * Math.sin(ang)) * scale
    if (clipHalf !== undefined) {
      px = clamp(px, -clipHalf, clipHalf)
      pz = clamp(pz, -clipHalf, clipHalf)
    }
    pts.push([px, -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t, pz])
  }
  return pts
}

function horizontalDisc(
  cx: number,
  cy: number,
  r: number,
  t: number,
  scale: number,
  segments: number,
  color: string,
  opacity: number,
): SpatialSurface {
  const y = -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t
  const vertices: Vec3[] = [[cx * scale, y, -cy * scale]]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const ang = TAU * i / segments
    vertices.push([(cx + r * Math.cos(ang)) * scale, y, -(cy + r * Math.sin(ang)) * scale])
    indices.push(0, 1 + i, 1 + (i + 1) % segments)
  }
  return { vertices, indices, color, opacity }
}

function horizontalSquare(half: number, t: number): Vec3[] {
  const y = -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t
  return [
    [-half, y, -half],
    [half, y, -half],
    [half, y, half],
    [-half, y, half],
    [-half, y, -half],
  ]
}

function horizontalPlaneSurface(half: number, t: number, color: string, opacity: number): SpatialSurface {
  const y = -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t
  return {
    vertices: [
      [-half, y, -half],
      [half, y, -half],
      [half, y, half],
      [-half, y, half],
    ],
    indices: [0, 1, 2, 0, 2, 3],
    color,
    opacity,
  }
}

/** Flat in-plane 2D arrow lying inside the horizontal slicing plane at diffusion time t. */
function inPlaneArrow(
  x1: number,
  x2: number,
  dx1: number,
  dx2: number,
  t: number,
  scale: number,
  clipHalf: number,
  color: string,
  opacity: number,
): SpatialLine[] {
  const y = -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * t
  const sx = clamp(x1 * scale, -clipHalf, clipHalf)
  const sz = clamp(-x2 * scale, -clipHalf, clipHalf)
  const ex = clamp((x1 + dx1) * scale, -clipHalf, clipHalf)
  const ez = clamp(-(x2 + dx2) * scale, -clipHalf, clipHalf)
  const vx = ex - sx
  const vz = ez - sz
  const len = Math.hypot(vx, vz)
  if (len < 1e-4) return []
  const ux = vx / len
  const uz = vz / len
  const head = Math.min(0.11, len * 0.34)
  const wing = head * 0.52
  const hx = ex - ux * head
  const hz = ez - uz * head
  const left: Vec3 = [clamp(hx - uz * wing, -clipHalf, clipHalf), y, clamp(hz + ux * wing, -clipHalf, clipHalf)]
  const right: Vec3 = [clamp(hx + uz * wing, -clipHalf, clipHalf), y, clamp(hz - ux * wing, -clipHalf, clipHalf)]
  return [
    { points: [[sx, y, sz], [ex, y, ez]], color, opacity },
    { points: [left, [ex, y, ez], right], color, opacity },
  ]
}

export const lesson: SpatialLesson = {
  slug: 'diffusion-score-flow',
  blogSlug: 'how-reversing-noise-turns-a-cloud-into-a-manifold',
  title: 'Score-based diffusion and probability flow ODE',
  category: 'ai',
  description: 'Follow the exact score vector field of a noised Gaussian mixture backward in time and turn isotropic noise deterministically into sharp modes.',
  accent: '#7c5cff',
  diagram: DiffusionScoreFlowDiagram,
  cameraDistance: 8.6,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · reverse sampling from isotropic noise (t = 1) to data modes (t = 0)',
  defaults: { radius: 1.5, guidance: 1.0, modes: 3 },
  controls: [
    { key: 'radius', label: 'Mode separation radius R₀', min: 0.5, max: 2.2, step: 0.1 },
    { key: 'guidance', label: 'Score scale w (1 = exact ODE)', min: 0.5, max: 2.0, step: 0.05 },
    {
      key: 'modes',
      label: 'Target geometry',
      min: 3,
      max: 4,
      step: 1,
      choices: [
        { label: '3-mode triangle', value: 3 },
        { label: '4-mode ring', value: 4 },
      ],
    },
  ],
  presets: [
    { label: 'Exact probability flow (default)', params: { radius: 1.5, guidance: 1.0, modes: 3 } },
    { label: 'Tight modes, late split (R₀ = 0.5)', params: { radius: 0.5, guidance: 1.0, modes: 3 } },
    { label: 'Naive reverse drift (w = 2.0)', params: { radius: 1.5, guidance: 2.0, modes: 3 } },
    { label: 'Four-mode ring (K = 4)', params: { radius: 1.5, guidance: 1.0, modes: 4 } },
  ],
  stops: [
    { label: 'Isotropic noise (t = 1.00)', fraction: 0 },
    { label: 'Symmetry breaking (t = 0.37)', fraction: 0.63 },
    { label: 'Active score split (t = 0.30)', fraction: START_FRACTION },
    { label: 'Sharp data modes (t = 0.00)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Reverse ODE paths (even noise angles) and active beads' },
    { color: CYAN, label: 'Reverse ODE paths (odd noise angles) and active beads' },
    { color: VIOLET, label: 'Exact Stein score field s_t(x) on the active time slice' },
    { color: ROSE, label: 'Target data modes μ_k(0), 1σ₀/2σ₀ rings and mode tracks' },
    { color: WHITE, label: 'Isotropic noise ring (t = 1) and active 1σ(t) density rings' },
    { color: GREY, label: 'Spacetime frame, active slice plane and t* split ring' },
  ],
  explanation: 'Vertical height is diffusion time t from t = 1 at the top (near-isotropic Gaussian noise) down to t = 0 at the bottom (sharp Gaussian modes of width σ₀ = 0.25). Eighteen deterministic trajectories start evenly around the median radius of N(0, I₂) and integrate the Probability Flow ODE dx/dt = −½ β(t) (x + w s_t(x)) downward by RK4. Alternating amber and cyan strands sit on opposite sides of every Voronoi boundary, so you can watch adjacent noise samples peel into separate modes after the symmetry-breaking ring at t*. The horizontal slice carries live violet score arrows pointing uphill in log p_t(x).',
  limitation: 'Exact closed-form score for a low-dimensional symmetric Gaussian mixture with fixed linear VP schedule (β_min = 0.1, β_max = 10.0) and base width σ₀ = 0.25. Real image and audio diffusion models live in thousands of dimensions where the score is learned by a neural network with score-matching error, discretisation drift and stochastic Langevin correctors that this noiseless analytical ODE leaves out.',
  readouts(params, fraction = START_FRACTION) {
    const { run, slice } = frameState({
      radius: params.radius,
      guidance: params.guidance,
      modes: params.modes,
    }, fraction)
    const snrStr = slice.logSnr === null
      ? '+∞ (clean data)'
      : `${signed(slice.logSnr, 3)} nats`
    const regime = slice.isMultimodal ? 'multimodal' : 'unimodal'
    const logPErrStr = run.maxLogDensityError < 1e-3
      ? `Δlog p = ${run.maxLogDensityError.toFixed(4)} (exact)`
      : `Δlog p = ${run.maxLogDensityError.toFixed(2)} nats`
    return [
      {
        label: `Active time t = ${slice.t.toFixed(2)} and log-SNR`,
        value: `ᾱ = ${slice.alphaBar.toFixed(3)} · log-SNR = ${snrStr}`,
      },
      {
        label: 'Mean score norm ‖s_t‖ and confidence',
        value: `${slice.meanScoreNorm.toFixed(3)} · ${(slice.meanConfidence * 100).toFixed(1)}% top-mode weight`,
      },
      {
        label: 'Symmetry-breaking split time t*',
        value: `t* = ${run.splitTime.toFixed(3)} (${regime} at t = ${slice.t.toFixed(2)})`,
      },
      {
        label: 'Terminal t = 0 mode error and conservation',
        value: `${run.meanTerminalDistance.toFixed(3)} mean dist (σ₀ = ${SIGMA_0.toFixed(2)}) · ${logPErrStr}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = clamp(phase / TAU, 0, 1)
    const { run, slice } = frameState({
      radius: params.radius,
      guidance: params.guidance,
      modes: params.modes,
    }, fraction)
    const { controls, modeCount, modes0, splitTime, trajectories } = run
    const scale = computeHorizScale(controls.radius, run.maxTrajectoryRadius)
    const sliceHalf = Math.min(
      2.6,
      Math.max(1.75, (controls.radius + 0.72) * scale, run.maxTrajectoryRadius * scale + 0.1),
    )

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Spacetime cage: vertical time axis, bottom data axes, top/bottom squares, corner posts.
    lines.push({ points: [[0, -TIME_HALF_HEIGHT, 0], [0, TIME_HALF_HEIGHT, 0]], color: GREY, opacity: 0.5 })
    lines.push({ points: [[-sliceHalf, -TIME_HALF_HEIGHT, 0], [sliceHalf, -TIME_HALF_HEIGHT, 0]], color: GREY, opacity: 0.35 })
    lines.push({ points: [[0, -TIME_HALF_HEIGHT, -sliceHalf], [0, -TIME_HALF_HEIGHT, sliceHalf]], color: GREY, opacity: 0.35 })
    lines.push({ points: horizontalSquare(sliceHalf, 0), color: GREY, opacity: 0.45 })
    lines.push({ points: horizontalSquare(sliceHalf, 1), color: GREY, opacity: 0.3 })
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      lines.push({
        points: [[cx * sliceHalf, -TIME_HALF_HEIGHT, cz * sliceHalf], [cx * sliceHalf, TIME_HALF_HEIGHT, cz * sliceHalf]],
        color: GREY,
        opacity: 0.16,
      })
    }

    // Symmetry-breaking ring at t = t* showing the exact speciation height.
    if (splitTime > 0.01 && splitTime < 0.99) {
      const splitRadius = Math.max(0.45, Math.sqrt(alphaBar(splitTime)) * controls.radius)
      lines.push({
        points: horizontalCircle(0, 0, splitRadius, splitTime, scale, 48, sliceHalf),
        color: GREY,
        opacity: 0.62,
      })
    }

    // 2. Top isotropic noise ring at t = 1 (median radius √(2 ln 2) of N(0, I₂)).
    surfaces.push(horizontalDisc(0, 0, INIT_RADIUS, 1, scale, 36, WHITE, 0.06))
    lines.push({ points: horizontalCircle(0, 0, INIT_RADIUS, 1, scale, 48, sliceHalf), color: WHITE, opacity: 0.85 })

    // 3. Bottom target data modes at t = 0 and shrunk mode-mean tracks μ_k(t) rising through spacetime.
    for (let k = 0; k < modeCount; k++) {
      const [mx, my] = modes0[k]
      surfaces.push(horizontalDisc(mx, my, 2 * SIGMA_0, 0, scale, 20, ROSE, 0.16))
      lines.push({ points: horizontalCircle(mx, my, SIGMA_0, 0, scale, 28, sliceHalf), color: ROSE, opacity: 0.95 })
      lines.push({ points: horizontalCircle(mx, my, 2 * SIGMA_0, 0, scale, 28, sliceHalf), color: ROSE, opacity: 0.42 })
      const track: Vec3[] = []
      for (let s = 0; s <= 24; s++) {
        const t = s / 24
        const sab = Math.sqrt(alphaBar(t))
        track.push(toWorld(sab * mx, sab * my, t, scale))
      }
      lines.push({ points: track, color: ROSE, opacity: 0.34 })
      points.push({ position: toWorld(mx, my, 0, scale), color: ROSE, size: 0.064 })
    }

    // 4. Eighteen RK4 Probability Flow ODE trajectories (alternating amber & cyan across Voronoi splits).
    const splitStep = (1 - slice.t) * RK4_STEPS
    const splitFloor = Math.floor(splitStep)
    for (let i = 0; i < trajectories.length; i++) {
      const traj = trajectories[i]
      const color = i % 2 === 0 ? AMBER : CYAN
      const activePos = slice.positions[i]
      const activeWorld = toWorld(activePos[0], activePos[1], slice.t, scale)

      // Upper traversed segment (t = 1 down to active t).
      if (slice.t < 0.999) {
        const upper: Vec3[] = []
        for (let s = 0; s <= splitFloor; s += 2) {
          const [px, py] = traj.points[s]
          upper.push(toWorld(px, py, 1 - s / RK4_STEPS, scale))
        }
        upper.push(activeWorld)
        if (upper.length >= 2) lines.push({ points: upper, color, opacity: 0.92 })
      }

      // Lower remaining segment (active t down to t = 0).
      if (slice.t > 0.001) {
        const lower: Vec3[] = [activeWorld]
        const firstNext = Math.min(RK4_STEPS, splitFloor + 1)
        for (let s = firstNext; s < RK4_STEPS; s += 2) {
          const [px, py] = traj.points[s]
          lower.push(toWorld(px, py, 1 - s / RK4_STEPS, scale))
        }
        const [endX, endY] = traj.points[RK4_STEPS]
        lower.push(toWorld(endX, endY, 0, scale))
        if (lower.length >= 2) lines.push({ points: lower, color, opacity: 0.34 })
      }

      // Beads at top noise ring (t = 1), active slice (t) and terminal data plane (t = 0).
      const [startX, startY] = traj.points[0]
      const [termX, termY] = traj.points[RK4_STEPS]
      points.push(
        { position: toWorld(startX, startY, 1, scale), color, size: 0.036 },
        { position: activeWorld, color, size: 0.068 },
        { position: toWorld(termX, termY, 0, scale), color, size: 0.044 },
      )
    }

    // 5. Animated horizontal slicing plane at active time t with density rings, Voronoi rays and score arrows.
    surfaces.push(horizontalPlaneSurface(sliceHalf, slice.t, GREY, 0.1))
    lines.push({ points: horizontalSquare(sliceHalf, slice.t), color: GREY, opacity: 0.72 })

    // Voronoi decision boundary rays on the active slice.
    const rayWorld = sliceHalf * 0.96
    const sliceY = -TIME_HALF_HEIGHT + 2 * TIME_HALF_HEIGHT * slice.t
    for (let k = 0; k < modeCount; k++) {
      const ang = TAU * (k + 0.5) / modeCount
      const rx = rayWorld * Math.cos(ang)
      const rz = -rayWorld * Math.sin(ang)
      lines.push({ points: [[0, sliceY, 0], [rx, sliceY, rz]], color: GREY, opacity: 0.38 })
    }

    // Active marginal component 1σ(t) rings on the slicing plane.
    for (const [mx, my] of slice.modesT) {
      lines.push({
        points: horizontalCircle(mx, my, slice.sigma, slice.t, scale, 32, sliceHalf),
        color: WHITE,
        opacity: 0.48,
      })
    }

    // Live exact Stein score-field arrows s_t(x) arranged on three concentric polar rings on the active slice.
    const maxDataSpan = sliceHalf / scale
    const arrowRings: [number, number][] = [
      [0.28 * maxDataSpan, 6],
      [0.54 * maxDataSpan, 12],
      [0.82 * maxDataSpan, 16],
    ]
    const maxArrowData = 0.28 * maxDataSpan
    for (const [ringR, count] of arrowRings) {
      for (let j = 0; j < count; j++) {
        const ang = TAU * (j + 0.5) / count
        const px = ringR * Math.cos(ang)
        const py = ringR * Math.sin(ang)
        const { score } = evaluateScore([px, py], slice.t, controls.radius, modeCount)
        const mag = Math.hypot(score[0], score[1])
        if (mag < 1e-4) continue
        const len = maxArrowData * Math.tanh(mag / 2.2)
        const arrowLines = inPlaneArrow(
          px,
          py,
          (score[0] / mag) * len,
          (score[1] / mag) * len,
          slice.t,
          scale,
          sliceHalf,
          VIOLET,
          0.92,
        )
        for (const line of arrowLines) lines.push(line)
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'spacetime-score-funnel', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'naive-reverse-collapse', kind: 'scene', params: { guidance: 2.0 }, fraction: START_FRACTION, view: 'perspective' },
  { name: 'log-snr-and-score-slice', kind: 'plate', fraction: START_FRACTION },
]
