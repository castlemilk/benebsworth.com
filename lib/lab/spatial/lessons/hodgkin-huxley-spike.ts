import { HodgkinHuxleySpikeDiagram } from '../../../../components/lab/spatial/diagrams/hodgkin-huxley-spike'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  PULSE_START_MS, SECOND_PULSE_DELAY_MS, VIEW_MS,
  sampleAtTime, simulateHH, subthresholdGhost, timeOfFraction, vNullclineFold, vNullclineH,
  type HHPoint,
} from '../models/hodgkin-huxley-spike'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const LIME = '#a3e635'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

const START = 0.175 // t = 3.50 ms, perched at the default +39.1 mV spike summit
const V_MIN = -80
const V_MAX = 50
const N_MIN = 0.2
const N_MAX = 0.85
const H_MIN = 0.0
const H_MAX = 0.75

const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value))
const minus = (value: number, digits: number) => value.toFixed(digits).replace('-', '−')
const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Map phase-space coordinates (V in mV, n in [0, 1], h in [0, 1]) to world [x, y, z] inside ±2.2:
 * - x encodes potassium activation n (left to right)
 * - y (vertical up) encodes membrane voltage V (resting floor to +40 mV summit)
 * - z encodes sodium availability h (inactivated back to available front)
 */
export function toWorld(V: number, n: number, h: number): Vec3 {
  const x = -2.1 + 4.2 * ((clamp(n, N_MIN, N_MAX) - N_MIN) / (N_MAX - N_MIN))
  const y = -2.0 + 4.2 * ((clamp(V, V_MIN, V_MAX) - V_MIN) / (V_MAX - V_MIN))
  const z = -2.0 + 4.0 * ((clamp(h, H_MIN, H_MAX) - H_MIN) / (H_MAX - H_MIN))
  return [x, y, z]
}

type NullclineMesh = { surface: SpatialSurface; ribs: SpatialLine[]; foldLine: SpatialLine }
const nullclineCache = new Map<number, NullclineMesh>()

/** Find V ∈ [lo, hi] where h_null(V, n, gNaScale) = target, assuming monotonicity on the branch. */
function bisectNullclineV(
  n: number,
  gNaScale: number,
  lo: number,
  hi: number,
  target: number,
  decreasing: boolean,
): number {
  let a = lo
  let b = hi
  for (let k = 0; k < 22; k++) {
    const mid = 0.5 * (a + b)
    const val = vNullclineH(mid, n, gNaScale)
    if (decreasing ? val > target : val < target) a = mid
    else b = mid
  }
  return 0.5 * (a + b)
}

/**
 * Build and cache the fast-subsystem V-nullcline surface h = h_null(V, n), rib contours, and fold
 * curve for a given sodium conductance scale, smoothly clipped to h ≤ 0.72 with exact branch roots
 * so the manifold edges have zero stair-stepping.
 */
function buildNullcline(gNaScale: number): NullclineMesh {
  const key = Math.round(gNaScale * 1e4)
  const hit = nullclineCache.get(key)
  if (hit) return hit

  const hClip = 0.72
  const vLoCap = -66
  const vHiCap = 42
  const nCount = 24
  const vCount = 24

  // Keep only n columns whose fold lies below hClip.
  const columns: { n: number; vLo: number; vHi: number; fold: { V: number; h: number } }[] = []
  for (let i = 0; i < nCount; i++) {
    const n = 0.24 + ((0.80 - 0.24) * i) / (nCount - 1)
    const fold = vNullclineFold(n, gNaScale)
    if (!Number.isFinite(fold.h) || fold.h >= hClip - 0.01) continue
    const vLo = vNullclineH(vLoCap, n, gNaScale) <= hClip
      ? vLoCap
      : bisectNullclineV(n, gNaScale, vLoCap, fold.V, hClip, true)
    const vHi = vNullclineH(vHiCap, n, gNaScale) <= hClip
      ? vHiCap
      : bisectNullclineV(n, gNaScale, fold.V, vHiCap, hClip, false)
    columns.push({ n, vLo, vHi, fold })
  }

  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < columns.length; i++) {
    const { n, vLo, vHi, fold } = columns[i]
    for (let j = 0; j < vCount; j++) {
      // Cluster samples gently around the fold knee for crisp curvature on both walls.
      const u = j / (vCount - 1)
      const V = u <= 0.5
        ? vLo + (fold.V - vLo) * (2 * u)
        : fold.V + (vHi - fold.V) * (2 * u - 1)
      const h = clamp(vNullclineH(V, n, gNaScale), H_MIN, hClip)
      vertices.push(toWorld(V, n, h))
    }
  }
  for (let i = 0; i < columns.length - 1; i++) {
    for (let j = 0; j < vCount - 1; j++) {
      const a = i * vCount + j
      const b = (i + 1) * vCount + j
      const c = i * vCount + j + 1
      const d = (i + 1) * vCount + j + 1
      indices.push(a, b, c, c, b, d)
    }
  }

  const ribs: SpatialLine[] = []
  for (const nRib of [0.32, 0.48, 0.64, 0.78]) {
    const fold = vNullclineFold(nRib, gNaScale)
    if (!Number.isFinite(fold.h) || fold.h >= hClip - 0.01) continue
    const vLo = vNullclineH(vLoCap, nRib, gNaScale) <= hClip
      ? vLoCap
      : bisectNullclineV(nRib, gNaScale, vLoCap, fold.V, hClip, true)
    const vHi = vNullclineH(vHiCap, nRib, gNaScale) <= hClip
      ? vHiCap
      : bisectNullclineV(nRib, gNaScale, fold.V, vHiCap, hClip, false)
    const pts: Vec3[] = []
    for (let j = 0; j < 36; j++) {
      const V = vLo + ((vHi - vLo) * j) / 35
      const h = clamp(vNullclineH(V, nRib, gNaScale), H_MIN, hClip)
      pts.push(toWorld(V, nRib, h))
    }
    if (pts.length >= 2) ribs.push({ points: pts, color: CYAN, opacity: 0.42 })
  }

  const foldPts = columns.map(col => toWorld(col.fold.V, col.n, col.fold.h))
  const foldLine: SpatialLine = {
    points: foldPts.length >= 2 ? foldPts : [toWorld(-20, 0.3, 0.02), toWorld(-20, 0.7, 0.1)],
    color: CYAN,
    opacity: 0.92,
  }

  const mesh: NullclineMesh = {
    surface: { vertices, indices, color: CYAN, opacity: 0.14 },
    ribs,
    foldLine,
  }
  if (nullclineCache.size > 32) nullclineCache.clear()
  nullclineCache.set(key, mesh)
  return mesh
}

/** Downsample a trajectory into [0, VIEW_MS] world points, keeping fast upstrokes dense. */
function sampleTrajectory(samples: HHPoint[], maxTimeMs: number, stride = 5): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i]
    if (p.t > maxTimeMs + 1e-9) break
    const nearEdge = i === 0 || i === samples.length - 1 || samples[i + 1]?.t > maxTimeMs
    const fast = i > 0 && Math.abs(p.V - samples[i - 1].V) > 0.6
    if (nearEdge || fast || i % stride === 0) pts.push(toWorld(p.V, p.n, p.h))
  }
  return pts
}

/** Static phase-space floor grid, coordinate axes and V = 0 mV overshoot reference frame. */
const STATIC_LINES: SpatialLine[] = (() => {
  const lines: SpatialLine[] = []
  // Floor grid at V = −80 mV
  for (let k = 0; k <= 4; k++) {
    const n = N_MIN + ((N_MAX - N_MIN) * k) / 4
    lines.push({ points: [toWorld(V_MIN, n, H_MIN), toWorld(V_MIN, n, H_MAX)], color: GREY, opacity: 0.22 })
    const h = H_MIN + ((H_MAX - H_MIN) * k) / 4
    lines.push({ points: [toWorld(V_MIN, N_MIN, h), toWorld(V_MIN, N_MAX, h)], color: GREY, opacity: 0.22 })
  }
  // Three coordinate axes from the back-left-bottom corner (V = −80, n = 0.20, h = 0)
  const origin = toWorld(V_MIN, N_MIN, H_MIN)
  for (const seg of arrow(origin, toWorld(V_MAX, N_MIN, H_MIN), GREY)) lines.push({ ...seg, opacity: 0.55 })
  for (const seg of arrow(origin, toWorld(V_MIN, N_MAX, H_MIN), GREY)) lines.push({ ...seg, opacity: 0.55 })
  for (const seg of arrow(origin, toWorld(V_MIN, N_MIN, H_MAX), GREY)) lines.push({ ...seg, opacity: 0.55 })
  // V = 0 mV overshoot reference plane perimeter
  lines.push({
    points: [
      toWorld(0, N_MIN, H_MIN),
      toWorld(0, N_MAX, H_MIN),
      toWorld(0, N_MAX, H_MAX),
      toWorld(0, N_MIN, H_MAX),
      toWorld(0, N_MIN, H_MIN),
    ],
    color: WHITE,
    opacity: 0.22,
  })
  return lines
})()

export const lesson: SpatialLesson = {
  slug: 'hodgkin-huxley-spike',
  blogSlug: 'why-a-neuron-cannot-fire-half-a-spike',
  title: 'Hodgkin-Huxley action potential manifold',
  category: 'biology',
  description: 'Inject current into a squid giant axon and watch sodium feedback launch an all-or-nothing trajectory in (V, n, h) phase space.',
  accent: LIME,
  diagram: HodgkinHuxleySpikeDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · elapsed time t across the 20 ms membrane response',
  defaults: { iStim: 10, gNaScale: 1, mode: 0 },
  controls: [
    { key: 'iStim', label: 'Stimulus pulse amplitude I_stim', min: 2, max: 20, step: 0.1, unit: 'µA/cm²' },
    { key: 'gNaScale', label: 'Sodium conductance scale ḡ_Na', min: 0.2, max: 1.2, step: 0.05, unit: '×' },
    {
      key: 'mode',
      label: 'Stimulus protocol',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Single 1 ms pulse', value: 0 },
        { label: 'Paired refractory pulse', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Clean action potential', params: { iStim: 10, gNaScale: 1, mode: 0 } },
    { label: 'Subthreshold cliff (6.8 µA/cm²)', params: { iStim: 6.8, gNaScale: 1, mode: 0 } },
    { label: 'TTX sodium block (0.2× ḡ_Na)', params: { iStim: 10, gNaScale: 0.2, mode: 0 } },
    { label: 'Paired refractory pulse (+6 ms)', params: { iStim: 10, gNaScale: 1, mode: 1 } },
  ],
  stops: [
    { label: 'Resting equilibrium', fraction: 0 },
    { label: 'Action potential peak', fraction: START },
    { label: 'Refractory trough', fraction: 0.32 },
    { label: 'Return to rest', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Action potential trajectory in (V, n, h) space and floor shadow' },
    { color: LIME, label: 'Moving state bead at time t with drop-line to V = −80 mV' },
    { color: CYAN, label: 'Fast V-nullcline manifold (dV/dt = 0 at m = m∞) and fold knee' },
    { color: WHITE, label: 'Resting equilibrium (V*, n*, h*) and V = 0 mV level' },
    { color: GREY, label: 'Subthreshold ghost loop and phase-space axes (V up, n right, h front)' },
  ],
  explanation: 'Vertical height is membrane voltage V, right is potassium activation n, and front is sodium availability h. The amber loop is an exact RK4 solution of the 1952 Hodgkin-Huxley equations for a 1 ms current pulse. Push I_stim above 6.92 µA/cm² and the state punches past the cyan V-nullcline wall, arches to +39.1 mV, then sweeps back through high-n, low-h refractory space before gliding along the floor to the white resting bead. A grey subthreshold loop curls beside rest for comparison.',
  limitation: 'This is the space-clamped squid giant axon at 6.3 °C, with deterministic macroscopic conductances and no axial cable propagation along the axon. Real mammalian axons run warmer, express dozens of channel subtypes beyond Na⁺ and delayed-rectifier K⁺, and experience single-channel thermal noise near threshold. The 3D projection plots (V, n, h) while fast sodium activation m evolves dynamically in 4D; only the translucent cyan reference surface sets m = m∞(V).',
  readouts(params, fraction = START) {
    const sim = simulateHH({ iStim: params.iStim, gNaScale: params.gNaScale, mode: params.mode })
    const cur = sampleAtTime(sim, timeOfFraction(fraction))
    const thText = sim.threshold1ms === null ? 'none' : `${sim.threshold1ms.toFixed(2)} µA/cm²`
    const outcome = sim.fired
      ? `Peak ${signed(sim.vPeak, 1)} mV at ${sim.tPeak.toFixed(2)} ms · trough ${minus(sim.vTrough, 1)} mV`
      : `Subthreshold, peak ${minus(sim.vPeak, 1)} mV (no spike)`
    const modeReadout = params.mode >= 0.5
      ? {
          label: `2nd pulse at +${SECOND_PULSE_DELAY_MS.toFixed(0)} ms (h = ${sim.secondPulseOnsetH.toFixed(2)}, n = ${sim.secondPulseOnsetN.toFixed(2)})`,
          value: sim.secondPulseFired
            ? `Fired, peak ${signed(sim.secondPulseVPeak, 1)} mV at ${sim.secondPulseTPeak.toFixed(2)} ms`
            : `Blocked (refractory), peak ${minus(sim.secondPulseVPeak, 1)} mV`,
        }
      : {
          label: `Conductances at t = ${cur.t.toFixed(2)} ms (rest V* = ${minus(sim.rest.V, 1)} mV)`,
          value: `gNa ${cur.gNa.toFixed(2)} · gK ${cur.gK.toFixed(2)} mS/cm²`,
        }
    return [
      {
        label: `Membrane state at t = ${cur.t.toFixed(2)} ms`,
        value: `V = ${signed(cur.V, 1)} mV · n = ${cur.n.toFixed(3)} · h = ${cur.h.toFixed(3)}`,
      },
      {
        label: `Spike outcome (1 ms threshold ${thText})`,
        value: outcome,
      },
      {
        label: 'Peak conductances gNa and gK',
        value: `${sim.gNaPeak.toFixed(2)} and ${sim.gKPeak.toFixed(2)} mS/cm²`,
      },
      modeReadout,
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const sim = simulateHH({ iStim: params.iStim, gNaScale: params.gNaScale, mode: params.mode })
    const ghost = subthresholdGhost(params.gNaScale)
    const timeMs = timeOfFraction(fraction)
    const cur = sampleAtTime(sim, timeMs)
    const nullcline = buildNullcline(params.gNaScale)

    const lines: SpatialLine[] = [...STATIC_LINES]
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    if (nullcline.surface.indices.length >= 3) surfaces.push(nullcline.surface)
    lines.push(...nullcline.ribs, nullcline.foldLine)

    // Subthreshold grey ghost loop and its floor projection.
    const ghostPts = sampleTrajectory(ghost, VIEW_MS, 6)
    if (ghostPts.length >= 2) {
      lines.push({ points: ghostPts, color: GREY, opacity: 0.85 })
      lines.push({
        points: ghostPts.map(([x, , z]) => [x, toWorld(V_MIN, N_MIN, H_MIN)[1], z]),
        color: GREY,
        opacity: 0.3,
      })
    }

    // Active trajectory in glowing amber: full 20 ms orbit + brighter travelled arc + floor shadow.
    const fullPts = sampleTrajectory(sim.samples, VIEW_MS, 5)
    if (fullPts.length >= 2) {
      lines.push({ points: fullPts, color: AMBER, opacity: 0.68 })
      lines.push({
        points: fullPts.map(([x, , z]) => [x, toWorld(V_MIN, N_MIN, H_MIN)[1], z]),
        color: AMBER,
        opacity: 0.34,
      })
    }
    const elapsedPts = sampleTrajectory(sim.samples, timeMs, 4)
    const curPos = toWorld(cur.V, cur.n, cur.h)
    if (elapsedPts.length >= 1) {
      const trail = [...elapsedPts, curPos]
      if (trail.length >= 2) lines.push({ points: trail, color: AMBER, opacity: 1.0 })
    }

    // Drop-line from moving state bead to the V = −80 mV floor.
    const curFloor = toWorld(V_MIN, cur.n, cur.h)
    lines.push({ points: [curFloor, curPos], color: LIME, opacity: 0.85 })

    // Key landmark beads: resting equilibrium (white), spike peak (amber), moving state (lime).
    points.push({ position: toWorld(sim.rest.V, sim.rest.n, sim.rest.h), color: WHITE, size: 0.095 })
    if (sim.fired) {
      const peakSample = sampleAtTime(sim, sim.tPeak)
      points.push({ position: toWorld(peakSample.V, peakSample.n, peakSample.h), color: AMBER, size: 0.075 })
    }
    if (params.mode >= 0.5) {
      const p2 = sampleAtTime(sim, PULSE_START_MS + SECOND_PULSE_DELAY_MS)
      points.push({ position: toWorld(p2.V, p2.n, p2.h), color: AMBER, size: 0.06 })
    }
    points.push({ position: curPos, color: LIME, size: 0.11 })
    points.push({ position: curFloor, color: LIME, size: 0.05 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'phase-space-manifold', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'spike-and-conductances', kind: 'plate', fraction: START },
  { name: 'paired-refractory-block', kind: 'plate', params: { mode: 1 }, fraction: 0.4 },
]
