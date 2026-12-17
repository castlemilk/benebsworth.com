import { KalmanCovarianceDiagram } from '../../../../components/lab/spatial/diagrams/kalman-covariance'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  STEPS, covEigen, ellipsePoint, frameState, type Sym2, type Vec2,
} from '../models/kalman-covariance'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const WHITE = '#eff8ff'
const ROSE = '#ff8fab'
const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const GREY = '#8d99ae'

export const TIME_HALF = 2.55
export const BASE_P_SCALE = 0.23
export const BASE_V_SCALE = 0.48
export const MAX_WORLD_Y = 2.25
export const MAX_WORLD_Z = 2.05
export const START_FRACTION = 1
const RING_SEGMENTS = 24

/**
 * World coordinate mapping from spacetime (step k, position p, velocity v) to Three.js (x, y, z).
 * - World x runs left-to-right across time steps k ∈ [0, 24] in [-2.55, +2.55].
 * - World y is upward position p, scaled to stay strictly within ±2.25 (fixed scale for default q).
 * - World z is -v so +v points upward in top view and positive (p, v) shear correlation aligns
 *   with maximum visual elongation in the default perspective camera.
 */
export function computeScales(maxExtentP: number, maxExtentV: number) {
  return {
    pScale: Math.min(BASE_P_SCALE, MAX_WORLD_Y / Math.max(1e-6, maxExtentP)),
    vScale: Math.min(BASE_V_SCALE, MAX_WORLD_Z / Math.max(1e-6, maxExtentV)),
  }
}

export function toWorld(k: number, p: number, v: number, pScale: number, vScale: number): Vec3 {
  return [TIME_HALF * (2 * k / STEPS - 1), p * pScale, -v * vScale]
}

function ringVertices(k: number, mean: Vec2, cov: Sym2, pScale: number, vScale: number): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const [p, v] = ellipsePoint(mean, cov, TAU * i / RING_SEGMENTS, 2)
    pts.push(toWorld(k, p, v, pScale, vScale))
  }
  return pts
}

function closedRing(verts: Vec3[]): Vec3[] {
  return [...verts, verts[0]]
}

/** Append a quad strip connecting two rings of equal vertex count into a shared mesh. */
function appendStrip(vertices: Vec3[], indices: number[], ringA: Vec3[], ringB: Vec3[]) {
  const baseA = vertices.length
  for (const pt of ringA) vertices.push(pt)
  const baseB = vertices.length
  for (const pt of ringB) vertices.push(pt)
  const n = ringA.length
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n
    indices.push(baseA + i, baseB + i, baseA + next, baseA + next, baseB + i, baseB + next)
  }
}

/** Filled elliptical disc surface centred at the active mean. */
function discSurface(centre: Vec3, ring: Vec3[], color: string, opacity: number): SpatialSurface {
  const vertices: Vec3[] = [centre, ...ring]
  const indices: number[] = []
  const n = ring.length
  for (let i = 0; i < n; i++) indices.push(0, 1 + i, 1 + (i + 1) % n)
  return { vertices, indices, color, opacity }
}

const signed = (value: number, digits = 3) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

export const lesson: SpatialLesson = {
  slug: 'kalman-covariance',
  blogSlug: 'how-a-kalman-filter-weighs-a-noisy-sensor-against-physics',
  title: 'Kalman filter covariance ellipsoid',
  category: 'engineering',
  description: 'Watch a 2-sigma uncertainty tube stretch during prediction and pinch inward at every noisy measurement toward the Riccati fixed point.',
  accent: AMBER,
  diagram: KalmanCovarianceDiagram,
  cameraDistance: 8.6,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · step k = 0 to 24 (predict shear then measurement pinch)',
  defaults: { sigmaZ: 0.8, processQ: 0.2, dropout: 0 },
  controls: [
    { key: 'sigmaZ', label: 'Sensor noise σ_z', min: 0.1, max: 2.5, step: 0.05, unit: ' m' },
    { key: 'processQ', label: 'Process noise q', min: 0.01, max: 2.0, step: 0.01, unit: ' m²/s³' },
    {
      key: 'dropout',
      label: 'Measurement stream',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Every step', value: 0 },
        { label: '5-step blackout', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Balanced filter (default)', params: { sigmaZ: 0.8, processQ: 0.2, dropout: 0 } },
    { label: '5-step sensor blackout', params: { sigmaZ: 0.8, processQ: 0.2, dropout: 1 } },
    { label: 'Noisy sensor (σ_z = 2.5 m)', params: { sigmaZ: 2.5, processQ: 0.2, dropout: 0 } },
    { label: 'Sharp sensor (σ_z = 0.1 m)', params: { sigmaZ: 0.1, processQ: 0.2, dropout: 0 } },
  ],
  stops: [
    { label: 'Initial transient (k = 3)', fraction: 3 / STEPS },
    { label: 'End of blackout (k = 15)', fraction: 15 / STEPS },
    { label: 'First recovery (k = 16)', fraction: 16 / STEPS },
    { label: 'Riccati steady state (k = 24)', fraction: START_FRACTION },
  ],
  legend: [
    { color: WHITE, label: 'True state trajectory (p, v)' },
    { color: ROSE, label: 'Noisy position readings z_k and sensor hyperplane' },
    { color: AMBER, label: 'Predicted 2σ covariance tube (sheared by F and Q)' },
    { color: CYAN, label: 'Kalman posterior path and pinched 2σ ellipses' },
    { color: GREY, label: 'Spacetime frame (time k, position p, velocity v)' },
  ],
  explanation: 'Time runs left to right across 24 one-second steps, position runs vertically and velocity runs into depth. At every predict step the kinematics matrix F shears the 2-sigma ellipse diagonally into positive position-velocity correlation and process noise Q inflates it (amber). When a position-only sensor reading arrives (rose), the constraint line slices across the tilted ellipse, pinching both position and velocity uncertainty inward (cyan) toward the exact discrete algebraic Riccati fixed point.',
  limitation: 'Exact linear Gaussian constant-velocity model in one spatial dimension with fixed Δt = 1 s, known process noise q and sensor variance R = σ_z², and a single deterministic noise realisation. Nonlinear kinematics, non-Gaussian outliers, unknown model parameters and correlated measurement errors require extended, unscented or particle filters.',
  readouts(params, fraction = START_FRACTION) {
    const { run, active } = frameState({
      sigmaZ: params.sigmaZ,
      processQ: params.processQ,
      dropout: params.dropout,
    }, fraction)
    const { dare } = run
    const step = active.step
    const gainValue = active.stage === 'blackout'
      ? `K_p = 0.000, K_v = 0.000 s⁻¹ (blackout at k = ${active.k})`
      : active.stage === 'initial'
        ? `prior at k = 0 (DARE K_p = ${dare.kp.toFixed(3)}, K_v = ${dare.kv.toFixed(3)} s⁻¹)`
        : `K_p = ${active.gain[0].toFixed(3)}, K_v = ${active.gain[1].toFixed(3)} s⁻¹ (DARE ${dare.kp.toFixed(3)})`
    const posValue = active.stage === 'update'
      ? `${step.sigmaPPred.toFixed(3)} → ${active.sigmaP.toFixed(3)} m (DARE ${dare.sigmaP.toFixed(3)} m)`
      : `${active.sigmaP.toFixed(3)} m (±2σ = ${(2 * active.sigmaP).toFixed(2)} m, DARE ${dare.sigmaP.toFixed(3)} m)`
    const velValue = `${active.sigmaV.toFixed(3)} m/s · ρ_pv = ${signed(active.correlation, 3)} (DARE ${dare.sigmaV.toFixed(3)} m/s)`
    const ratioValue = `q/R = ${dare.rho.toFixed(3)} · RMS ${run.rmsPosError.toFixed(3)} m vs raw ${run.rmsRawError.toFixed(3)} m`
    return [
      { label: `Kalman gain at k = ${active.k}`, value: gainValue },
      { label: 'Position uncertainty σ_p', value: posValue },
      { label: 'Velocity σ_v and correlation', value: velValue },
      { label: 'Noise ratio and run RMS error', value: ratioValue },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const { run, active } = frameState({
      sigmaZ: params.sigmaZ,
      processQ: params.processQ,
      dropout: params.dropout,
    }, fraction)
    const { steps } = run
    const { pScale, vScale } = computeScales(run.maxExtentP, run.maxExtentV)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Spacetime reference axes (k left-to-right, p vertical, v into depth) and 6-step ticks.
    const xStart = -TIME_HALF
    const xEnd = TIME_HALF
    lines.push({ points: [[xStart - 0.12, 0, 0], [xEnd + 0.14, 0, 0]], color: GREY, opacity: 0.55 })
    lines.push({ points: [[xStart, -1.9, 0], [xStart, 1.9, 0]], color: GREY, opacity: 0.5 })
    lines.push({ points: [[xStart, 0, -1.65], [xStart, 0, 1.65]], color: GREY, opacity: 0.45 })
    for (const tickK of [6, 12, 18, 24]) {
      const tx = TIME_HALF * (2 * tickK / STEPS - 1)
      lines.push({ points: [[tx, -0.11, 0], [tx, 0.11, 0]], color: GREY, opacity: 0.45 })
      lines.push({ points: [[tx, 0, -0.11], [tx, 0, 0.11]], color: GREY, opacity: 0.4 })
    }

    // 2. Build translucent 2σ predict-shear spacetime tube and cyan update-pinch collars.
    const pastTubeVerts: Vec3[] = []
    const pastTubeIdx: number[] = []
    const futureTubeVerts: Vec3[] = []
    const futureTubeIdx: number[] = []
    const pinchVerts: Vec3[] = []
    const pinchIdx: number[] = []

    const postRings: Vec3[][] = steps.map(step => ringVertices(step.k, step.meanPost, step.covPost, pScale, vScale))
    const predRings: Vec3[][] = [postRings[0]]
    for (let k = 1; k <= STEPS; k++) {
      const step = steps[k]
      const predK = step.observed ? k - 0.04 : k
      predRings.push(ringVertices(predK, step.meanPred, step.covPred, pScale, vScale))
    }

    // Sawtooth ±2σ_p upper and lower crest polylines for crisp front-view and perspective silhouette.
    const upperRidge: Vec3[] = [toWorld(0, steps[0].meanPost[0] + 2 * steps[0].sigmaP, steps[0].meanPost[1], pScale, vScale)]
    const lowerRidge: Vec3[] = [toWorld(0, steps[0].meanPost[0] - 2 * steps[0].sigmaP, steps[0].meanPost[1], pScale, vScale)]

    // Posterior initial prior ring at k = 0.
    lines.push({ points: closedRing(postRings[0]), color: CYAN, opacity: 0.6 })

    for (let k = 1; k <= STEPS; k++) {
      const step = steps[k]
      const reached = k <= active.k
      const isCurrent = k === active.k
      const predK = step.observed ? k - 0.04 : k

      if (reached) appendStrip(pastTubeVerts, pastTubeIdx, postRings[k - 1], predRings[k])
      else appendStrip(futureTubeVerts, futureTubeIdx, postRings[k - 1], predRings[k])

      // Predicted sheared 2σ ring at every step.
      lines.push({
        points: closedRing(predRings[k]),
        color: AMBER,
        opacity: isCurrent ? 0.92 : reached ? 0.54 : 0.2,
      })

      if (step.observed) {
        if (reached) appendStrip(pinchVerts, pinchIdx, predRings[k], postRings[k])
        lines.push({
          points: closedRing(postRings[k]),
          color: CYAN,
          opacity: isCurrent ? 0.92 : reached ? 0.68 : 0.24,
        })
      }

      upperRidge.push(
        toWorld(predK, step.meanPred[0] + 2 * step.sigmaPPred, step.meanPred[1], pScale, vScale),
        toWorld(k, step.meanPost[0] + 2 * step.sigmaP, step.meanPost[1], pScale, vScale),
      )
      lowerRidge.push(
        toWorld(predK, step.meanPred[0] - 2 * step.sigmaPPred, step.meanPred[1], pScale, vScale),
        toWorld(k, step.meanPost[0] - 2 * step.sigmaP, step.meanPost[1], pScale, vScale),
      )
    }

    if (pastTubeIdx.length) surfaces.push({ vertices: pastTubeVerts, indices: pastTubeIdx, color: AMBER, opacity: 0.16 })
    if (futureTubeIdx.length) surfaces.push({ vertices: futureTubeVerts, indices: futureTubeIdx, color: AMBER, opacity: 0.06 })
    if (pinchIdx.length) surfaces.push({ vertices: pinchVerts, indices: pinchIdx, color: CYAN, opacity: 0.15 })

    lines.push({ points: upperRidge, color: AMBER, opacity: 0.48 })
    lines.push({ points: lowerRidge, color: AMBER, opacity: 0.48 })

    // 3. True trajectory (white) and Kalman predict-update sawtooth posterior trajectory (cyan).
    const truePath: Vec3[] = steps.map(step => toWorld(step.k, step.truth[0], step.truth[1], pScale, vScale))
    lines.push({ points: truePath, color: WHITE, opacity: 0.95 })

    const postPathReached: Vec3[] = [toWorld(0, steps[0].meanPost[0], steps[0].meanPost[1], pScale, vScale)]
    const postPathFuture: Vec3[] = []
    for (let k = 1; k <= STEPS; k++) {
      const step = steps[k]
      const predPt = toWorld(step.observed ? k - 0.04 : k, step.meanPred[0], step.meanPred[1], pScale, vScale)
      const postPt = toWorld(k, step.meanPost[0], step.meanPost[1], pScale, vScale)
      if (k <= active.k) {
        postPathReached.push(predPt, postPt)
      } else {
        if (!postPathFuture.length) postPathFuture.push(postPathReached[postPathReached.length - 1])
        postPathFuture.push(predPt, postPt)
      }
    }
    if (postPathReached.length >= 2) lines.push({ points: postPathReached, color: CYAN, opacity: 1 })
    if (postPathFuture.length >= 2) lines.push({ points: postPathFuture, color: CYAN, opacity: 0.35 })

    // 4. Noisy position-only observations z_k and vertical innovation whiskers.
    for (let k = 1; k <= STEPS; k++) {
      const step = steps[k]
      if (!step.observed) continue
      const reached = k <= active.k
      const obsPos = toWorld(k, step.measurement, step.meanPred[1], pScale, vScale)
      const predPos = toWorld(k, step.meanPred[0], step.meanPred[1], pScale, vScale)
      lines.push({ points: [predPos, obsPos], color: ROSE, opacity: reached ? 0.65 : 0.25 })
      points.push({ position: obsPos, color: ROSE, size: reached ? 0.052 : 0.032 })
    }

    // 5. Active timeline slice: filled 2σ ellipse disc, principal axes and active measurement hyperplane.
    const activeRing = ringVertices(active.s, active.mean, active.cov, pScale, vScale)
    const activeCentre = toWorld(active.s, active.mean[0], active.mean[1], pScale, vScale)
    const activeColor = active.stage === 'predict' || active.stage === 'blackout' ? AMBER : CYAN
    surfaces.push(discSurface(activeCentre, activeRing, activeColor, 0.2))
    lines.push({ points: closedRing(activeRing), color: activeColor, opacity: 1 })

    // Major and minor principal axes of the active 2σ ellipse showing diagonal kinematic shear.
    const eig = covEigen(active.cov)
    const ca = Math.cos(eig.angle)
    const sa = Math.sin(eig.angle)
    const r1 = 2 * Math.sqrt(eig.lambda1)
    const r2 = 2 * Math.sqrt(eig.lambda2)
    lines.push({
      points: [
        toWorld(active.s, active.mean[0] - r1 * ca, active.mean[1] - r1 * sa, pScale, vScale),
        toWorld(active.s, active.mean[0] + r1 * ca, active.mean[1] + r1 * sa, pScale, vScale),
      ],
      color: activeColor,
      opacity: 0.9,
    })
    lines.push({
      points: [
        toWorld(active.s, active.mean[0] + r2 * sa, active.mean[1] - r2 * ca, pScale, vScale),
        toWorld(active.s, active.mean[0] - r2 * sa, active.mean[1] + r2 * ca, pScale, vScale),
      ],
      color: activeColor,
      opacity: 0.75,
    })

    // Position-only measurement constraint line H x = z_k parallel to the velocity axis at the active step.
    if (active.k >= 1 && active.step.observed) {
      const spanV = Math.min(1.8 * active.step.sigmaVPred, run.maxExtentV - Math.abs(active.step.meanPred[1]))
      const vLo = Math.max(-run.maxExtentV, active.step.meanPred[1] - Math.max(0.25, spanV))
      const vHi = Math.min(run.maxExtentV, active.step.meanPred[1] + Math.max(0.25, spanV))
      lines.push({
        points: [
          toWorld(active.step.k, active.step.measurement, vLo, pScale, vScale),
          toWorld(active.step.k, active.step.measurement, vHi, pScale, vScale),
        ],
        color: ROSE,
        opacity: 0.95,
      })
    }

    points.push(
      { position: toWorld(active.s, active.truth[0], active.truth[1], pScale, vScale), color: WHITE, size: 0.068 },
      { position: activeCentre, color: CYAN, size: 0.068 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'spacetime-covariance-tube', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'blackout-balloon-recovery', kind: 'scene', params: { dropout: 1 }, fraction: 16 / STEPS, view: 'perspective' },
  { name: 'error-envelope-riccati-plate', kind: 'plate', fraction: START_FRACTION },
]
