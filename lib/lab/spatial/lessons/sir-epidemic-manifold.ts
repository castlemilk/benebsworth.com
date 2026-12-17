import { SirEpidemicManifoldDiagram } from '../../../../components/lab/spatial/diagrams/sir-epidemic-manifold'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  simplexFlowFamily, sirFrameState, type SimplexPoint,
} from '../models/sir-epidemic-manifold'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const WHITE = '#eff8ff'
const AMBER = '#ffc46b'
const LIME = '#a3e635'
const ROSE = '#ff85a8'
const CYAN = '#55e6d0'
const GREY = '#9199ae'

const START = 0.5
const SCALE = 3.8
const CENTRE_R = 0.42
const CENTRE_I = 0.40
const CENTRE_S = 0.42

/**
 * Map positive-octant state (S, I, R) ∈ [0, 1]³ into world (x, y up, z):
 * x follows R (recovered, left to right), y follows I (infected, vertical climb),
 * z follows S (susceptible, front-left to back-right).
 */
export function toWorld([s, i, r]: SimplexPoint): Vec3 {
  return [SCALE * (r - CENTRE_R), SCALE * (i - CENTRE_I), SCALE * (s - CENTRE_S)]
}

/** Build a translucent vertical curtain dropping from a simplex curve (S, I, R) to the floor I = 0. */
function verticalCurtain(curve: SimplexPoint[], color: string, opacity: number): SpatialSurface | null {
  if (curve.length < 2) return null
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let k = 0; k < curve.length; k++) {
    const [s, i, r] = curve[k]
    vertices.push(toWorld([s, i, r]), toWorld([s, 0, r]))
    if (k < curve.length - 1) {
      const a = 2 * k
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, c, b, d)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Trim a simplex curve [S, I, R] (ordered by decreasing S) to the portion reached by current S. */
function clipCurveToS(curve: SimplexPoint[], currentS: number, currentPt: SimplexPoint): SimplexPoint[] {
  if (curve.length < 2) return []
  const startS = curve[0][0]
  if (currentS >= startS) return []
  const out: SimplexPoint[] = []
  for (const pt of curve) {
    if (pt[0] >= currentS) out.push(pt)
    else break
  }
  if (out.length === 0) return []
  if (out.length < curve.length) out.push(currentPt)
  return out.length >= 2 ? out : []
}

const pct1 = (v: number) => `${(v * 100).toFixed(1)}%`
const pct2 = (v: number) => `${(v * 100).toFixed(2)}%`

export const lesson: SpatialLesson = {
  slug: 'sir-epidemic-manifold',
  blogSlug: 'why-stopping-an-epidemic-never-needs-vaccinating-everyone',
  title: 'SIR phase simplex and epidemic overshoot',
  category: 'biology',
  description: 'Follow Kermack-McKendrick trajectories across the S+I+R=1 simplex and measure how far an outbreak overshoots herd immunity.',
  accent: LIME,
  diagram: SirEpidemicManifoldDiagram,
  cameraDistance: 7.8,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · dimensionless time τ = γt from outbreak start through peak to R∞',
  defaults: { r0: 3.0, v0: 0, family: 1 },
  controls: [
    { key: 'r0', label: 'Basic reproduction number R₀', min: 1.2, max: 6.0, step: 0.1 },
    { key: 'v0', label: 'Pre-existing immune fraction v₀', min: 0, max: 0.85, step: 0.01 },
    {
      key: 'family',
      label: 'Simplex flow family',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Hide', value: 0 }, { label: 'Show', value: 1 }],
    },
  ],
  presets: [
    { label: 'Unmitigated, R₀ = 3', params: { r0: 3.0, v0: 0, family: 1 } },
    { label: 'Near threshold, R₀ = 1.2', params: { r0: 1.2, v0: 0, family: 1 } },
    { label: 'High R₀ = 6', params: { r0: 6.0, v0: 0, family: 1 } },
    { label: 'Vaccinated to herd immunity (67%)', params: { r0: 3.0, v0: 0.67, family: 1 } },
  ],
  stops: [
    { label: 'Outbreak start', fraction: 0 },
    { label: 'Peak at S = 1/R₀', fraction: START },
    { label: 'Outbreak end, R∞', fraction: 1 },
  ],
  legend: [
    { color: WHITE, label: 'Live state bead (S, I, R) and simplex boundary S + I + R = 1' },
    { color: AMBER, label: 'Active trajectory climbing to peak infection I_max (R_eff > 1)' },
    { color: LIME, label: 'Overshoot segment plunging past herd immunity to final size R∞' },
    { color: ROSE, label: 'Herd-immunity line S = 1/R₀ and subcritical zone (R_eff < 1)' },
    { color: CYAN, label: 'Supercritical simplex, octant axes and floor shadow (I = 0)' },
    { color: GREY, label: 'Simplex grid and Kermack-McKendrick integral curve family' },
  ],
  explanation: 'Every trajectory of the closed Kermack-McKendrick SIR system lives on the triangular simplex S + I + R = 1 in the positive octant, with infected fraction I rising vertically above the (S, R) floor. The rose line S = 1/R₀ slices the triangle into a supercritical growth zone on the left and a subcritical decay zone on the right. Press play from Outbreak start: the white bead climbs the amber arc to its exact peak I_max on the rose line, then plunges down the lime overshoot segment to R∞ while remaining cases clear out.',
  limitation: 'The deterministic Kermack-McKendrick equations assume a large, homogeneously mixed, closed population with constant transmission rate β, exponentially distributed infectious period 1/γ, and permanent sterilising immunity. They leave out age or contact-network heterogeneity, incubation latency, behavioural changes, waning immunity, demographic turnover, and stochastic extinction when active infections are small.',
  readouts(params, fraction = START) {
    const state = sirFrameState({ r0: params.r0, v0: params.v0 }, fraction)
    const { trajectory: traj } = state
    return [
      {
        label: `State at t = ${state.time.toFixed(2)} / γ`,
        value: `S ${pct1(state.s)} · I ${pct1(state.i)} · R ${pct1(state.r)}`,
      },
      {
        label: 'Herd immunity h and live R_eff',
        value: `h = ${pct1(traj.herdImmunity)} (S* = ${pct1(traj.sStar)}) · R_eff = ${state.rEff.toFixed(2)}`,
      },
      {
        label: 'Exact peak infection I_max',
        value: traj.supercritical
          ? `${pct1(traj.peakI)} at S = ${pct1(traj.sStar)}`
          : `${pct1(traj.peakI)} (zero growth, R_eff0 = ${traj.rEff0.toFixed(2)})`,
      },
      {
        label: 'Final size R∞ and overshoot',
        value: traj.supercritical
          ? `${pct2(traj.finalR)} (+${(traj.overshoot * 100).toFixed(1)} pp past h)`
          : `${pct2(traj.finalR)} (0.0 pp overshoot)`,
      },
    ]
  },
  build(params, phase) {
    const state = sirFrameState({ r0: params.r0, v0: params.v0 }, phase / TAU)
    const { trajectory: traj } = state
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    const vS = toWorld([1, 0, 0])
    const vI = toWorld([0, 1, 0])
    const vR = toWorld([0, 0, 1])
    const vO = toWorld([0, 0, 0])

    // 1. Positive-octant coordinate axes (S, I, R) and floor boundary triangle (I = 0).
    for (const tip of [[1.08, 0, 0], [0, 1.08, 0], [0, 0, 1.08]] as SimplexPoint[]) {
      for (const seg of arrow(vO, toWorld(tip), CYAN)) {
        lines.push({ ...seg, opacity: 0.42 })
      }
    }
    lines.push({ points: [vO, vS], color: CYAN, opacity: 0.25 })
    lines.push({ points: [vO, vR], color: CYAN, opacity: 0.25 })

    // 2. Translucent conservation simplex S + I + R = 1 split along the rose line S = 1/R₀.
    const sStar = traj.sStar
    const h = traj.herdImmunity
    const vHerdFloor = toWorld([sStar, 0, h])
    const vHerdTop = toWorld([sStar, h, 0])

    // Supercritical trapezoid (S ≥ 1/R₀): vertices vS, vHerdFloor, vHerdTop.
    surfaces.push({
      vertices: [vS, vHerdFloor, vHerdTop],
      indices: [0, 1, 2],
      color: CYAN,
      opacity: 0.10,
    })
    // Subcritical trapezoid (S ≤ 1/R₀): vertices vHerdFloor, vR, vI, vHerdTop.
    surfaces.push({
      vertices: [vHerdFloor, vR, vI, vHerdTop],
      indices: [0, 1, 2, 0, 2, 3],
      color: ROSE,
      opacity: 0.11,
    })

    // 3. Simplex boundary S + I + R = 1 (bright white triangle frame).
    lines.push({ points: [vS, vI, vR, vS], color: WHITE, opacity: 0.85 })

    // 4. Barycentric grid lines every 0.2 in S, I, R.
    for (const k of [0.2, 0.4, 0.6, 0.8]) {
      lines.push({ points: [toWorld([k, 0, 1 - k]), toWorld([k, 1 - k, 0])], color: GREY, opacity: 0.22 })
      lines.push({ points: [toWorld([1 - k, k, 0]), toWorld([0, k, 1 - k])], color: GREY, opacity: 0.22 })
      lines.push({ points: [toWorld([1 - k, 0, k]), toWorld([0, 1 - k, k])], color: GREY, opacity: 0.22 })
    }

    // 5. Optional family of grey Kermack-McKendrick integral curves.
    if (params.family >= 0.5) {
      for (const curve of simplexFlowFamily(traj.r0)) {
        lines.push({ points: curve.map(toWorld), color: GREY, opacity: 0.42 })
      }
    }

    // 6. Rose herd-immunity threshold line S = 1/R₀ on simplex + floor projection.
    lines.push({ points: [vHerdFloor, vHerdTop], color: ROSE, opacity: 0.98 })
    lines.push({ points: [toWorld([sStar, 0, 0]), vHerdFloor], color: ROSE, opacity: 0.42 })
    points.push({ position: vHerdFloor, color: ROSE, size: 0.065 })

    // 7. Active trajectory: amber pre-peak ascent + lime overshoot descent + vertical sails + floor shadow.
    const currentSimplex: SimplexPoint = [state.s, state.i, state.r]
    if (traj.prePeakCurve.length >= 2) {
      const preWorld = traj.prePeakCurve.map(toWorld)
      lines.push({ points: preWorld, color: AMBER, opacity: 0.55 })
      const elapsedPre = clipCurveToS(traj.prePeakCurve, state.s, currentSimplex)
      if (elapsedPre.length >= 2) {
        lines.push({ points: elapsedPre.map(toWorld), color: AMBER, opacity: 1 })
      }
      const preSail = verticalCurtain(traj.prePeakCurve, AMBER, 0.13)
      if (preSail) surfaces.push(preSail)
      // Shadow of pre-peak arc on the I = 0 floor.
      lines.push({
        points: traj.prePeakCurve.map(([s, , r]) => toWorld([s, 0, r])),
        color: CYAN,
        opacity: 0.45,
      })
    }

    if (traj.postPeakCurve.length >= 2) {
      const postWorld = traj.postPeakCurve.map(toWorld)
      lines.push({ points: postWorld, color: LIME, opacity: 0.65 })
      const elapsedPost = clipCurveToS(traj.postPeakCurve, state.s, currentSimplex)
      if (elapsedPost.length >= 2) {
        lines.push({ points: elapsedPost.map(toWorld), color: LIME, opacity: 1 })
      }
      const postSail = verticalCurtain(traj.postPeakCurve, LIME, 0.16)
      if (postSail) surfaces.push(postSail)
      // Shadow of overshoot arc on the I = 0 floor.
      lines.push({
        points: traj.postPeakCurve.map(([s, , r]) => toWorld([s, 0, r])),
        color: CYAN,
        opacity: 0.45,
      })
    }

    // Highlight the exact overshoot span on the I = 0 base edge from R = h to R = R∞.
    const vStart = toWorld([traj.s0, traj.i0, traj.v0])
    const vFinal = toWorld([traj.finalS, 0, traj.finalR])
    points.push({ position: vStart, color: AMBER, size: 0.06 })
    points.push({ position: vFinal, color: LIME, size: 0.075 })

    if (traj.supercritical) {
      const vPeak = toWorld([traj.peakS, traj.peakI, traj.peakR])
      const vPeakFloor = toWorld([traj.peakS, 0, traj.peakR])
      lines.push({ points: [vPeak, vPeakFloor], color: AMBER, opacity: 0.85 })
      points.push({ position: vPeak, color: AMBER, size: 0.075 })
      lines.push({ points: [vHerdFloor, vFinal], color: LIME, opacity: 1 })
    }

    // 8. Live state bead, floor drop-line, floor shadow bead, and tangent velocity vector.
    const vNow = toWorld(currentSimplex)
    const vNowFloor = toWorld([state.s, 0, state.r])
    lines.push({ points: [vNow, vNowFloor], color: WHITE, opacity: 0.65 })
    points.push({ position: vNow, color: WHITE, size: 0.095 })
    points.push({ position: vNowFloor, color: CYAN, size: 0.05 })

    const speed = Math.hypot(state.ds, state.di, state.dr)
    if (speed > 1e-4) {
      const velWorld: Vec3 = [SCALE * state.dr, SCALE * state.di, SCALE * state.ds]
      const vNorm = Math.hypot(...velWorld)
      if (vNorm > 1e-6) {
        const len = Math.min(0.42, 0.18 + 0.35 * Math.min(1, speed))
        const tip: Vec3 = [
          vNow[0] + (velWorld[0] / vNorm) * len,
          vNow[1] + (velWorld[1] / vNorm) * len,
          vNow[2] + (velWorld[2] / vNorm) * len,
        ]
        for (const seg of arrow(vNow, tip, WHITE)) {
          lines.push({ ...seg, opacity: 0.92 })
        }
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'simplex-peak-overshoot', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'vaccinated-below-threshold', kind: 'scene', params: { r0: 3.0, v0: 0.67 }, fraction: START, view: 'perspective' },
  { name: 'time-series-and-overshoot', kind: 'plate', params: { r0: 3.0, v0: 0 }, fraction: START },
]
