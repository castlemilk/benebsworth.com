import { EulerBucklingPitchforkDiagram } from '../../../../components/lab/spatial/diagrams/euler-buckling-pitchfork'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  bucklingState, fixed, potential, solveEquilibria,
  type BucklingInput,
} from '../models/euler-buckling-pitchfork'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b16cea'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const LIME = '#bef264'
const WHITE = '#eff8ff'

/** Entry timeline fraction: ruler has settled into the buckled minimum while Play replays the snap. */
export const START = 0.85
/** Every drawn vertex stays inside this half-width on all three world axes. */
export const STAGE_LIMIT = 2.95

/** Column stage placement on the left half of the scene. */
const COL_X = -1.45
const COL_Y = -1.15
const COL_SCALE = 1.75
const RIBBON_HALF_Z = 0.14

/** 3D potential energy surface U(a, λ) placement on the right half of the scene. */
const SURF_X_MIN = 0.25
const SURF_X_MAX = 2.65
const SURF_Z_FRONT = 1.25 // λ = 0.20
const SURF_Z_BACK = -1.25 // λ = 2.20
const A_SPAN = 1.15
const LAM_MIN = 0.2
const LAM_MAX = 2.2

const inputOf = (params: SpatialParams): BucklingInput => ({
  loadRatio: params.loadRatio,
  imperfection: params.imperfection,
  kFactor: params.kFactor,
})

const colToWorld = (xM: number, yM: number, z = 0): Vec3 => [
  COL_X + xM * COL_SCALE,
  COL_Y + yM * COL_SCALE,
  z,
]

const surfToWorld = (a: number, lam: number, u: number): Vec3 => {
  const x = SURF_X_MIN + ((a + A_SPAN) / (2 * A_SPAN)) * (SURF_X_MAX - SURF_X_MIN)
  const z = SURF_Z_FRONT + ((lam - LAM_MIN) / (LAM_MAX - LAM_MIN)) * (SURF_Z_BACK - SURF_Z_FRONT)
  // Scale potential energy smoothly so shallow double wells read clearly without leaving ±1.4.
  const clampedU = Math.max(-0.42, Math.min(0.62, u))
  const y = -0.15 + clampedU * 2.15
  return [x, y, z]
}

/** Build a thin 3D ribbon strip along the elastica profile so the ruler reads as a solid physical blade. */
function columnRibbon(points2D: [number, number][], color: string, opacity: number): { surface: SpatialSurface; edges: SpatialLine[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const frontEdge: Vec3[] = []
  const backEdge: Vec3[] = []
  for (let i = 0; i < points2D.length; i++) {
    const [x, y] = points2D[i]
    const f = colToWorld(x, y, RIBBON_HALF_Z)
    const b = colToWorld(x, y, -RIBBON_HALF_Z)
    vertices.push(f, b)
    frontEdge.push(f)
    backEdge.push(b)
    if (i > 0) {
      const k = 2 * (i - 1)
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  return {
    surface: { vertices, indices, color, opacity },
    edges: [
      { points: frontEdge, color, opacity: 1 },
      { points: backEdge, color, opacity: 0.75 },
    ],
  }
}

export const lesson: SpatialLesson = {
  slug: 'euler-buckling-pitchfork',
  blogSlug: 'why-a-straight-ruler-snaps-sideways-at-one-exact-load',
  title: 'Euler buckling and pitchfork bifurcation',
  category: 'physics',
  accent: VIOLET,
  description: 'Compress a 1 m column past its Euler critical load of 9.8696 N and watch the single energy minimum split into a double well with equilibrium amplitude 0.4502.',
  diagram: EulerBucklingPitchforkDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · buckling relaxation into the energy minimum',
  defaults: { loadRatio: 1.25, imperfection: 0, kFactor: 1.0 },
  controls: [
    { key: 'loadRatio', label: 'Load ratio λ = P / P_cr', min: 0.2, max: 2.2, step: 0.05 },
    { key: 'imperfection', label: 'Initial imperfection ε', min: 0, max: 0.15, step: 0.01 },
    {
      key: 'kFactor',
      label: 'Boundary condition (K)',
      min: 0.5,
      max: 2.0,
      step: 0.5,
      choices: [
        { label: 'Pinned–pinned (K = 1.0)', value: 1.0 },
        { label: 'Cantilever (K = 2.0)', value: 2.0 },
        { label: 'Clamped–clamped (K = 0.5)', value: 0.5 },
      ],
    },
  ],
  presets: [
    { label: 'Just past critical (λ = 1.25)', params: { loadRatio: 1.25, imperfection: 0, kFactor: 1.0 } },
    { label: 'Subcritical stable (λ = 0.70)', params: { loadRatio: 0.7, imperfection: 0, kFactor: 1.0 } },
    { label: 'Imperfect ruler (ε = 0.08)', params: { loadRatio: 1.25, imperfection: 0.08, kFactor: 1.0 } },
    { label: 'Clamped ends (4× critical load)', params: { loadRatio: 1.25, imperfection: 0, kFactor: 0.5 } },
  ],
  stops: [
    { label: 'Initial nudge', fraction: 0 },
    { label: 'Mid-snap', fraction: 0.4 },
    { label: 'Entry position', fraction: START },
    { label: 'Settled equilibrium', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: '3D potential energy surface U(a, λ) across load ratio λ' },
    { color: AMBER, label: 'Current-load potential slice U(a) and downward axial load arrow P' },
    { color: CYAN, label: 'Buckled 3D elastica column and stable equilibrium pitchfork valleys' },
    { color: ROSE, label: 'Unstable hilltop ridge (a = 0 for λ > 1) and mirror buckled branch' },
    { color: LIME, label: 'Rolling state ball on U(a) and live deflection marker on the column' },
    { color: WHITE, label: 'Ghost straight column, end supports and pitchfork reference axis' },
  ],
  explanation: 'Press straight down on a slender ruler and nothing bends until the axial load P reaches Euler’s critical threshold P_cr = π² EI / (K L)². Below λ = 1 the potential energy U(a) is a single valley centred on the straight column a = 0, so any sideways nudge springs back. At λ = 1 the curvature U″(0) = 1 − λ crosses zero and turns negative: the straight state becomes a hilltop and two symmetric buckled valleys open on either side, creating a supercritical pitchfork bifurcation. Add even a tiny initial bow ε > 0 and the symmetry breaks: the valley tilts before λ = 1, the column bends smoothly from the first Newton, and the opposite branch detaches to a higher fold threshold λ_fold.',
  limitation: 'Uses the fourth-order Landau–Koiter potential U(a; λ, ε) = ½(1 − λ)a² + ¼γ a⁴ − λεa with the exact leading pinned–pinned elastica coefficient γ = π²/8 for a slender inextensible column of length L = 1 m and bending stiffness EI = 1 N·m². The 3D deflected ruler integrates the exact nonlinear elastica θ″ + ω² sin θ = 0 preserving length L = 1 m, while the potential-energy readouts reflect the fourth-order truncation, which starts to overshoot the exact elliptic-integral elastica above λ ≈ 1.15. Material yielding, shear deformation, dynamic snap-through inertia, and higher buckling modes (n ≥ 2) are excluded.',
  readouts(params, fraction = START) {
    const state = bucklingState(inputOf(params), fraction)
    const { input, criticalLoad: pCr, appliedLoad, primary, secondary, barrierHeight, foldLoad, liveAmplitude, profile } = state
    const regime = secondary
      ? `double well (barrier ΔU = ${fixed(barrierHeight, 4)})`
      : input.imperfection > 0
        ? `broken pitchfork (fold at λ = ${fixed(foldLoad, 4)})`
        : 'subcritical single well'
    return [
      {
        label: 'Euler critical load P_cr = π² EI / (K L)²',
        value: `${fixed(pCr, 4)} N (${state.boundaryLabel}), applied P = ${fixed(appliedLoad, 4)} N`,
      },
      {
        label: 'Equilibrium amplitude a_eq and live ball a(t)',
        value: `a_eq = ${fixed(primary.a, 4)} (live ${fixed(liveAmplitude, 4)}, ${regime})`,
      },
      {
        label: 'Modal stiffness U″(a_eq) and straight U″(0)',
        value: `U″(a_eq) = ${fixed(primary.curvature, 4)} (straight state ${fixed(1 - input.loadRatio, 4)})`,
      },
      {
        label: 'Inextensible 3D column deflection and shortening',
        value: `w_max = ${fixed(profile.maxDeflection, 4)} m, ΔL = ${fixed(profile.shortening, 4)} m (arc ${fixed(profile.arcLength, 4)} m)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = bucklingState(inputOf(params), fraction)
    const { input, profile, mirrorProfile, liveAmplitude, liveEnergy, boundaryKind } = state
    const { loadRatio: lam, imperfection: eps } = input

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Ghost straight column reference and support fixtures on the left.
    lines.push({ points: [colToWorld(0, 0), colToWorld(0, 1)], color: WHITE, opacity: 0.35 })

    // Support fixtures tailored to K = 1.0 (pinned), K = 2.0 (cantilever), K = 0.5 (clamped).
    const basePlateW = boundaryKind === 'pinned-pinned' ? 0.14 : 0.24
    lines.push({
      points: [colToWorld(-basePlateW, 0, -0.18), colToWorld(basePlateW, 0, -0.18), colToWorld(basePlateW, 0, 0.18), colToWorld(-basePlateW, 0, 0.18), colToWorld(-basePlateW, 0, -0.18)],
      color: WHITE,
      opacity: 0.7,
    })
    const topEnd = profile.points[profile.points.length - 1]
    if (boundaryKind === 'clamped-clamped') {
      lines.push({
        points: [colToWorld(topEnd[0] - 0.22, topEnd[1], -0.18), colToWorld(topEnd[0] + 0.22, topEnd[1], -0.18), colToWorld(topEnd[0] + 0.22, topEnd[1], 0.18), colToWorld(topEnd[0] - 0.22, topEnd[1], 0.18), colToWorld(topEnd[0] - 0.22, topEnd[1], -0.18)],
        color: WHITE,
        opacity: 0.7,
      })
    } else if (boundaryKind === 'pinned-pinned') {
      points.push(
        { position: colToWorld(0, 0), color: WHITE, size: 0.055 },
        { position: colToWorld(topEnd[0], topEnd[1]), color: WHITE, size: 0.055 },
      )
    }

    // 2. Alternative mirror buckled branch (when λ > λ_fold) in rose.
    if (mirrorProfile) {
      lines.push({
        points: mirrorProfile.points.map(([x, y]) => colToWorld(x, y, 0)),
        color: ROSE,
        opacity: 0.45,
      })
    }

    // 3. Live 3D elastica ruler ribbon in cyan.
    const ribbon = columnRibbon(profile.points, CYAN, 0.48)
    surfaces.push(ribbon.surface)
    lines.push(...ribbon.edges)

    // Midpoint (or free-tip for cantilever) deflection marker on the column.
    const markIdx = boundaryKind === 'cantilever' ? profile.points.length - 1 : Math.floor(profile.points.length / 2)
    const markPt = profile.points[markIdx]
    points.push({ position: colToWorld(markPt[0], markPt[1], 0), color: LIME, size: 0.07 })

    // 4. Axial load arrow P pushing down on the top end of the column.
    const arrowLen = 0.28 + 0.28 * lam
    const topWorld = colToWorld(topEnd[0], topEnd[1], 0)
    const arrowFrom: Vec3 = [topWorld[0], Math.min(STAGE_LIMIT - 0.1, topWorld[1] + arrowLen), 0]
    lines.push(...arrow(arrowFrom, topWorld, AMBER))

    // 5. Right side: 3D potential energy surface U(a, λ) as a translucent violet mesh + ribs.
    const na = 24
    const nl = 16
    const surfVerts: Vec3[] = []
    const surfIdx: number[] = []
    for (let j = 0; j <= nl; j++) {
      const lVal = LAM_MIN + ((LAM_MAX - LAM_MIN) * j) / nl
      for (let i = 0; i <= na; i++) {
        const aVal = -A_SPAN + (2 * A_SPAN * i) / na
        surfVerts.push(surfToWorld(aVal, lVal, potential(aVal, lVal, eps)))
      }
    }
    const stride = na + 1
    for (let j = 0; j < nl; j++) {
      for (let i = 0; i < na; i++) {
        const k = j * stride + i
        surfIdx.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride)
      }
    }
    surfaces.push({ vertices: surfVerts, indices: surfIdx, color: VIOLET, opacity: 0.22 })

    // Wireframe cross-ribs at 5 constant-λ slices so the bowl → double-well transition reads clearly.
    for (let j = 0; j <= 4; j++) {
      const lVal = LAM_MIN + ((LAM_MAX - LAM_MIN) * j) / 4
      const rib: Vec3[] = Array.from({ length: 33 }, (_, i) => {
        const aVal = -A_SPAN + (2 * A_SPAN * i) / 32
        return surfToWorld(aVal, lVal, potential(aVal, lVal, eps))
      })
      lines.push({ points: rib, color: VIOLET, opacity: 0.35 })
    }

    // Reference axis a = 0 along the base of the energy surface.
    lines.push({
      points: [surfToWorld(0, LAM_MIN, -0.42), surfToWorld(0, LAM_MAX, -0.42)],
      color: WHITE,
      opacity: 0.3,
    })

    // 6. Pitchfork equilibrium trajectories riding on the 3D surface: stable valleys (cyan), unstable ridge (rose).
    const primaryCurve: Vec3[] = []
    const secondaryCurve: Vec3[] = []
    const unstableCurve: Vec3[] = []
    const trajSteps = 44
    for (let j = 0; j <= trajSteps; j++) {
      const lVal = LAM_MIN + ((LAM_MAX - LAM_MIN) * j) / trajSteps
      const eq = solveEquilibria(lVal, eps)
      primaryCurve.push(surfToWorld(eq.primary.a, lVal, eq.primary.energy))
      if (eq.secondary) secondaryCurve.push(surfToWorld(eq.secondary.a, lVal, eq.secondary.energy))
      if (eq.unstable) unstableCurve.push(surfToWorld(eq.unstable.a, lVal, eq.unstable.energy))
    }
    lines.push({ points: primaryCurve, color: CYAN, opacity: 0.95 })
    if (secondaryCurve.length >= 2) lines.push({ points: secondaryCurve, color: CYAN, opacity: 0.85 })
    if (unstableCurve.length >= 2) lines.push({ points: unstableCurve, color: ROSE, opacity: 0.95 })

    // 7. Highlighted current-λ slice U(a; λ, ε) in amber.
    const currentSlice: Vec3[] = Array.from({ length: 49 }, (_, i) => {
      const aVal = -A_SPAN + (2 * A_SPAN * i) / 48
      return surfToWorld(aVal, lam, potential(aVal, lam, eps))
    })
    lines.push({ points: currentSlice, color: AMBER, opacity: 1 })

    // 8. Rolling state ball on the current potential slice.
    const ballPos = surfToWorld(liveAmplitude, lam, liveEnergy)
    points.push({ position: ballPos, color: LIME, size: 0.085 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'buckled-elastica-double-well', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'imperfect-pitchfork-tilt', kind: 'scene', params: { loadRatio: 1.25, imperfection: 0.08, kFactor: 1.0 }, fraction: START, view: 'perspective' },
  { name: 'pitchfork-and-potential-well', kind: 'plate', fraction: START },
]
