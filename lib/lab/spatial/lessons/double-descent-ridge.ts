import { DoubleDescentRidgeDiagram } from '../../../../components/lab/spatial/diagrams/double-descent-ridge'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  GAMMA_MAX,
  GAMMA_MIN,
  LOG_LAMBDA_MAX,
  LOG_LAMBDA_MIN,
  NSR_MAX,
  NSR_MIN,
  RISK_CEILING,
  START_FRACTION,
  frameState,
  ridgeRisk,
  type SliceSample,
} from '../models/double-descent-ridge'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const ROSE = '#ff7aa8'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const SLATE = '#9199ae'
const ACCENT = '#7c5cff'

export const X_HALF = 2.35
export const Z_HALF = 1.85
export const Y_FLOOR = -1.4
export const Y_SPAN = 2.95

/**
 * Map (γ, log₁₀ λ, excess risk R) into world (x, y up, z):
 * - x runs left-to-right across aspect ratio γ ∈ [0.2, 3.5] in [−2.35, +2.35].
 * - z runs back-to-front across log₁₀(λ) ∈ [−4.0, +0.5] in [−1.85, +1.85], so the tall
 *   near-ridgeless volcano wall rises cleanly at the back while higher ridge penalties slope
 *   down toward the viewer with zero occlusion.
 * - y is excess test risk R ∈ [0, 4.0] r² mapped linearly to [−1.40, +1.55].
 */
export function xOfGamma(gamma: number): number {
  const clamped = Math.min(GAMMA_MAX, Math.max(GAMMA_MIN, gamma))
  return -X_HALF + (2 * X_HALF * (clamped - GAMMA_MIN)) / (GAMMA_MAX - GAMMA_MIN)
}

export function zOfLogLambda(logLambda: number): number {
  const clamped = Math.min(LOG_LAMBDA_MAX, Math.max(LOG_LAMBDA_MIN, logLambda))
  return -Z_HALF + (2 * Z_HALF * (clamped - LOG_LAMBDA_MIN)) / (LOG_LAMBDA_MAX - LOG_LAMBDA_MIN)
}

export function yOfRisk(risk: number): number {
  const clamped = Math.min(RISK_CEILING, Math.max(0, risk))
  return Y_FLOOR + (Y_SPAN * clamped) / RISK_CEILING
}

export function toWorld(gamma: number, logLambda: number, risk: number, lift = 0): Vec3 {
  return [xOfGamma(gamma), yOfRisk(risk) + lift, zOfLogLambda(logLambda)]
}

/** Non-uniform γ mesh grid concentrated around γ = 1 (and containing γ = 1.0 exactly). */
const MESH_GAMMAS: readonly number[] = (() => {
  const pts = new Set<number>()
  const add = (a: number, b: number, n: number) => {
    for (let i = 0; i <= n; i++) pts.add(Number((a + ((b - a) * i) / n).toFixed(5)))
  }
  add(GAMMA_MIN, 0.84, 8)
  add(0.84, 0.96, 6)
  add(0.96, 1.04, 10)
  add(1.04, 1.24, 6)
  add(1.24, 2.2, 8)
  add(2.2, GAMMA_MAX, 6)
  pts.add(1.0)
  return [...pts].sort((a, b) => a - b)
})()

const MESH_LOG_LAMBDAS: readonly number[] = Array.from(
  { length: 23 },
  (_, i) => Number((LOG_LAMBDA_MIN + ((LOG_LAMBDA_MAX - LOG_LAMBDA_MIN) * i) / 22).toFixed(5)),
)

type LandscapeCache = {
  surface: SpatialSurface
  wallSurface: SpatialSurface
  lines: SpatialLine[]
}

const landscapeCache = new Map<string, LandscapeCache>()

/**
 * Build the smoothly ceiling-clipped 3D test-risk surface R(γ, log₁₀ λ) ≤ RISK_CEILING,
 * coordinate ribs, γ = 1 interpolation threshold wall, optimal-ridge path λ* = γ σ² / r²,
 * and base reference frame. Cached on nsr so animation ticks stay well below 1 ms.
 */
function buildLandscape(nsr: number): LandscapeCache {
  const cacheKey = nsr.toFixed(4)
  const hit = landscapeCache.get(cacheKey)
  if (hit) return hit

  const ng = MESH_GAMMAS.length
  const nl = MESH_LOG_LAMBDAS.length
  const gridR: number[][] = Array.from({ length: ng }, (_, i) =>
    Array.from({ length: nl }, (_, j) => ridgeRisk(MESH_GAMMAS[i], 10 ** MESH_LOG_LAMBDAS[j], nsr).total),
  )

  const vertices: Vec3[] = []
  const indices: number[] = []
  const vertIndex = new Map<string, number>()

  const addVert = (g: number, logL: number, r: number): number => {
    const key = `${Math.round(g * 1e4)},${Math.round(logL * 1e4)},${Math.round(r * 1e4)}`
    const found = vertIndex.get(key)
    if (found !== undefined) return found
    const idx = vertices.length
    vertices.push(toWorld(g, logL, r))
    vertIndex.set(key, idx)
    return idx
  }

  type TriPt = [number, number, number]
  const clipEdge = (a: TriPt, b: TriPt): TriPt => {
    const denom = b[2] - a[2]
    const t = Math.abs(denom) < 1e-12 ? 0.5 : (RISK_CEILING - a[2]) / denom
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), RISK_CEILING]
  }

  const rimSegments: [Vec3, Vec3][] = []
  const emitTri = (p0: TriPt, p1: TriPt, p2: TriPt) => {
    const pts = [p0, p1, p2]
    const inside = pts.filter(p => p[2] <= RISK_CEILING)
    const outside = pts.filter(p => p[2] > RISK_CEILING)
    if (inside.length === 0) return
    if (inside.length === 3) {
      indices.push(addVert(...p0), addVert(...p1), addVert(...p2))
      return
    }
    if (inside.length === 1) {
      const a = inside[0]
      const b = clipEdge(a, outside[0])
      const c = clipEdge(a, outside[1])
      indices.push(addVert(...a), addVert(...b), addVert(...c))
      rimSegments.push([toWorld(b[0], b[1], RISK_CEILING, 0.015), toWorld(c[0], c[1], RISK_CEILING, 0.015)])
      return
    }
    const a = inside[0]
    const b = inside[1]
    const out = outside[0]
    const ac = clipEdge(a, out)
    const bc = clipEdge(b, out)
    const ia = addVert(...a)
    const ib = addVert(...b)
    const iac = addVert(...ac)
    const ibc = addVert(...bc)
    indices.push(ia, ib, ibc, ia, ibc, iac)
    rimSegments.push([toWorld(ac[0], ac[1], RISK_CEILING, 0.015), toWorld(bc[0], bc[1], RISK_CEILING, 0.015)])
  }

  for (let i = 0; i < ng - 1; i++) {
    for (let j = 0; j < nl - 1; j++) {
      const p00: TriPt = [MESH_GAMMAS[i], MESH_LOG_LAMBDAS[j], gridR[i][j]]
      const p10: TriPt = [MESH_GAMMAS[i + 1], MESH_LOG_LAMBDAS[j], gridR[i + 1][j]]
      const p11: TriPt = [MESH_GAMMAS[i + 1], MESH_LOG_LAMBDAS[j + 1], gridR[i + 1][j + 1]]
      const p01: TriPt = [MESH_GAMMAS[i], MESH_LOG_LAMBDAS[j + 1], gridR[i][j + 1]]
      emitTri(p00, p10, p11)
      emitTri(p00, p11, p01)
    }
  }

  const surface: SpatialSurface = { vertices, indices, color: SKY, opacity: 0.16 }
  const lines: SpatialLine[] = []

  // Base floor coordinate frame and null-risk plane guide R = r² = 1.
  const floorCorner = (g: number, logL: number): Vec3 => [xOfGamma(g), Y_FLOOR, zOfLogLambda(logL)]
  const nullY = yOfRisk(1.0)
  lines.push(
    {
      points: [
        floorCorner(GAMMA_MIN, LOG_LAMBDA_MIN),
        floorCorner(GAMMA_MAX, LOG_LAMBDA_MIN),
        floorCorner(GAMMA_MAX, LOG_LAMBDA_MAX),
        floorCorner(GAMMA_MIN, LOG_LAMBDA_MAX),
        floorCorner(GAMMA_MIN, LOG_LAMBDA_MIN),
      ],
      color: SLATE,
      opacity: 0.44,
    },
    {
      points: [
        [xOfGamma(GAMMA_MIN), nullY, zOfLogLambda(LOG_LAMBDA_MIN)],
        [xOfGamma(GAMMA_MAX), nullY, zOfLogLambda(LOG_LAMBDA_MIN)],
        [xOfGamma(GAMMA_MAX), nullY, zOfLogLambda(LOG_LAMBDA_MAX)],
        [xOfGamma(GAMMA_MIN), nullY, zOfLogLambda(LOG_LAMBDA_MAX)],
        [xOfGamma(GAMMA_MIN), nullY, zOfLogLambda(LOG_LAMBDA_MIN)],
      ],
      color: SLATE,
      opacity: 0.24,
    },
  )
  for (const gTick of [0.5, 1.5, 2.0, 2.5, 3.0]) {
    lines.push({
      points: [floorCorner(gTick, LOG_LAMBDA_MIN), floorCorner(gTick, LOG_LAMBDA_MAX)],
      color: SLATE,
      opacity: 0.2,
    })
  }
  for (const lTick of [-3.0, -2.0, -1.0, 0.0]) {
    lines.push({
      points: [floorCorner(GAMMA_MIN, lTick), floorCorner(GAMMA_MAX, lTick)],
      color: SLATE,
      opacity: 0.2,
    })
  }

  // Surface wireframe ribs along fixed log₁₀(λ) slices, cleanly clamped at the height ceiling.
  const lambdaRibs = [-4.0, -3.25, -2.5, -1.75, -1.0, -0.25, 0.5]
  for (const logL of lambdaRibs) {
    const lambda = 10 ** logL
    const pts = MESH_GAMMAS.map(g => toWorld(g, logL, Math.min(RISK_CEILING, ridgeRisk(g, lambda, nsr).total), 0.01))
    lines.push({ points: pts, color: SKY, opacity: logL <= -2.5 ? 0.44 : 0.3 })
  }

  // Surface wireframe ribs along fixed γ slices.
  const gammaRibs = [0.2, 0.5, 0.82, 1.25, 1.75, 2.3, 2.9, 3.5]
  for (const g of gammaRibs) {
    const pts = MESH_LOG_LAMBDAS.map(logL =>
      toWorld(g, logL, Math.min(RISK_CEILING, ridgeRisk(g, 10 ** logL, nsr).total), 0.01),
    )
    lines.push({ points: pts, color: SKY, opacity: 0.28 })
  }

  // Continuous caldera ceiling-clip contour along the clipped volcano crest (every rim edge, zero gaps).
  for (const seg of rimSegments) {
    lines.push({ points: seg, color: SKY, opacity: 0.62 })
  }

  // Highlighted γ = 1 interpolation threshold wall: floor line, translucent vertical curtain, and crest.
  const wallVerts: Vec3[] = []
  const wallIndices: number[] = []
  const wallCrest: Vec3[] = []
  for (let j = 0; j < MESH_LOG_LAMBDAS.length; j++) {
    const logL = MESH_LOG_LAMBDAS[j]
    const r = Math.min(RISK_CEILING, ridgeRisk(1.0, 10 ** logL, nsr).total)
    const top = toWorld(1.0, logL, r, 0.018)
    const bot = floorCorner(1.0, logL)
    wallCrest.push(top)
    wallVerts.push(bot, top)
    if (j > 0) {
      const a = 2 * (j - 1)
      wallIndices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
  }
  const wallSurface: SpatialSurface = { vertices: wallVerts, indices: wallIndices, color: ROSE, opacity: 0.14 }
  lines.push(
    { points: [floorCorner(1.0, LOG_LAMBDA_MIN), floorCorner(1.0, LOG_LAMBDA_MAX)], color: ROSE, opacity: 0.72 },
    { points: wallCrest, color: ROSE, opacity: 0.96 },
  )
  for (const lPost of [-4.0, -3.0, -2.0, -1.0, 0.5]) {
    const r = Math.min(RISK_CEILING, ridgeRisk(1.0, 10 ** lPost, nsr).total)
    lines.push({ points: [floorCorner(1.0, lPost), toWorld(1.0, lPost, r, 0.018)], color: ROSE, opacity: 0.48 })
  }

  // Optimal ridge path λ*(γ) = γ σ² / r² smoothly threading the valley across the surface and floor.
  const optSurfacePts: Vec3[] = []
  const optFloorPts: Vec3[] = []
  for (let i = 0; i <= 54; i++) {
    const g = GAMMA_MIN + ((GAMMA_MAX - GAMMA_MIN) * i) / 54
    const logOpt = Math.min(LOG_LAMBDA_MAX, Math.max(LOG_LAMBDA_MIN, Math.log10(g * nsr)))
    const optR = ridgeRisk(g, 10 ** logOpt, nsr).total
    optSurfacePts.push(toWorld(g, logOpt, optR, 0.032))
    optFloorPts.push(floorCorner(g, logOpt))
  }
  lines.push(
    { points: optSurfacePts, color: CYAN, opacity: 0.96 },
    { points: optFloorPts, color: CYAN, opacity: 0.34 },
  )

  const built: LandscapeCache = { surface, wallSurface, lines }
  if (landscapeCache.size > 32) landscapeCache.clear()
  landscapeCache.set(cacheKey, built)
  return built
}

/** Build the clamped polyline and translucent vertical curtain for the glowing active-λ ridge slice. */
function buildActiveSlice(slice: SliceSample[], logLambda: number): { curve: Vec3[]; floor: Vec3[]; curtain: SpatialSurface } {
  const curve: Vec3[] = []
  const floor: Vec3[] = []
  const vertices: Vec3[] = []
  const indices: number[] = []

  const z = zOfLogLambda(logLambda)
  for (let i = 0; i < slice.length; i++) {
    const g = slice[i].gamma
    const r = Math.min(RISK_CEILING, slice[i].total)
    const x = xOfGamma(g)
    const top: Vec3 = [x, yOfRisk(r) + 0.038, z]
    const bot: Vec3 = [x, Y_FLOOR, z]
    curve.push(top)
    floor.push(bot)
    vertices.push(bot, top)
    if (i > 0) {
      const a = 2 * (i - 1)
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
  }
  return { curve, floor, curtain: { vertices, indices, color: AMBER, opacity: 0.09 } }
}

const fmtRisk = (value: number) => (value >= 10 ? value.toFixed(2) : value.toFixed(3))

export const lesson: SpatialLesson = {
  slug: 'double-descent-ridge',
  blogSlug: 'why-adding-more-parameters-makes-a-model-overfit-then-recover',
  title: 'Double descent and minimum-norm interpolation',
  category: 'ai',
  description: 'Push model parameter count past sample count, watch test error explode at p = n, and see minimum-norm interpolation recover beyond it.',
  accent: ACCENT,
  diagram: DoubleDescentRidgeDiagram,
  cameraDistance: 8.6,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · capacity scan γ = p/n from 0.20 across the γ = 1 wall to 3.50',
  defaults: { gamma: 1.05, logLambda: -3.0, nsr: 0.25 },
  controls: [
    { key: 'gamma', label: 'Aspect ratio γ = p/n', min: GAMMA_MIN, max: GAMMA_MAX, step: 0.05 },
    { key: 'logLambda', label: 'Ridge penalty log₁₀(λ)', min: LOG_LAMBDA_MIN, max: LOG_LAMBDA_MAX, step: 0.05 },
    { key: 'nsr', label: 'Noise-to-signal σ²/r²', min: NSR_MIN, max: NSR_MAX, step: 0.05 },
  ],
  presets: [
    { label: 'Near threshold (γ = 1.05)', params: { gamma: 1.05, logLambda: -3.0, nsr: 0.25 } },
    { label: 'Overparameterised valley (γ = 2.0)', params: { gamma: 2.0, logLambda: -3.0, nsr: 0.25 } },
    { label: 'Optimal ridge at threshold', params: { gamma: 1.0, logLambda: -0.6, nsr: 0.25 } },
    { label: 'High noise, SNR = 1', params: { gamma: 2.0, logLambda: -3.0, nsr: 1.0 } },
  ],
  stops: [
    { label: 'Classical OLS (γ = 0.50)', fraction: 0.15 },
    { label: 'Interpolation peak (γ = 1.00)', fraction: 0.35 },
    { label: 'Just past peak (γ = 1.05)', fraction: START_FRACTION },
    { label: 'Valley floor (γ = 2.00)', fraction: 0.7 },
  ],
  legend: [
    { color: SKY, label: 'Exact excess test-risk surface R(γ, log₁₀ λ), clipped at 4.0 r²' },
    { color: ROSE, label: 'Interpolation threshold wall γ = 1 (σ_min = 0) and zero-singular-value mark' },
    { color: AMBER, label: 'Active ridge slice at log₁₀(λ) and live vertical beacon at selected γ' },
    { color: CYAN, label: 'Bayes-optimal ridge path λ* = γ σ² / r² (monotonically eliminates the peak)' },
    { color: WHITE, label: 'Timeline capacity scan cursor and MP singular-value support [σ_min, σ_max]' },
    { color: SLATE, label: 'Parameter floor (γ, log₁₀ λ) and null-risk reference plane R = r²' },
  ],
  explanation: 'Aspect ratio γ = p/n runs left to right, ridge penalty log₁₀(λ) runs back to front, and height is exact asymptotic excess test risk R(γ, λ) clipped cleanly at 4.0 r². At tiny λ near the back edge, a rose volcano wall erupts along γ = 1 because the smallest nonzero singular value σ_min = |1 − √γ| collapses to zero and amplifies noise without bound. The amber slice traces risk at your chosen λ with a vertical beacon at your chosen γ, while the cyan curve threads the Bayes-optimal ridge λ* = γ σ² / r² down the front slope where the peak disappears completely. Press play to sweep the white cursor across the wall while watching the floating singular-value bar at upper right pinch onto zero at γ = 1 and reopen in the overparameterised valley.',
  limitation: 'Exact high-dimensional proportional limit (p, n → ∞ with p/n → γ) for isotropic Gaussian features X_{ij} ~ N(0, 1) and additive homoscedastic noise, with excess test risk reported in units of signal power r² = ‖β‖₂² = 1 and heights above 4.0 r² clipped visually. Anisotropic feature covariance (benign overfitting in spiked spectra), finite-sample variance O(1/n), non-linear random feature maps, and implicit bias of stochastic gradient descent beyond minimum ℓ₂ norm are outside this closed-form isotropic model.',
  readouts(params, fraction = START_FRACTION) {
    const state = frameState(
      {
        gamma: params.gamma ?? 1.05,
        logLambda: params.logLambda ?? -3.0,
        nsr: params.nsr ?? 0.25,
      },
      fraction,
    )
    const { selected, selectedSupport, scanGamma, scan, scanSupport } = state
    const ratio = selected.total / selected.optimalRisk
    const optNote = ratio <= 1.005 ? 'at optimum' : `current ${ratio.toFixed(1)}× R*`
    const kappaStr = Number.isFinite(selectedSupport.conditionNumber)
      ? `κ = ${selectedSupport.conditionNumber.toFixed(1)}`
      : 'κ = ∞ (singular)'

    return [
      {
        label: `Excess test risk at γ = ${state.controls.gamma.toFixed(2)}`,
        value: `${fmtRisk(selected.total)} r² (Bias² ${fmtRisk(selected.bias2)} + Var ${fmtRisk(selected.variance)})`,
      },
      {
        label: 'Optimal ridge λ* = γ σ² / r²',
        value: `λ* = ${selected.optimalLambda.toFixed(3)} → R* = ${fmtRisk(selected.optimalRisk)} r² (${optNote})`,
      },
      {
        label: 'MP singular values [σ_min, σ_max]',
        value: `[${selectedSupport.sigmaMin.toFixed(3)}, ${selectedSupport.sigmaMax.toFixed(3)}] · ${kappaStr}`,
      },
      {
        label: 'Timeline scan γ_scan',
        value: `γ = ${scanGamma.toFixed(2)} → R = ${fmtRisk(scan.total)} r² (σ_min = ${scanSupport.sigmaMin.toFixed(3)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = frameState(
      {
        gamma: params.gamma ?? 1.05,
        logLambda: params.logLambda ?? -3.0,
        nsr: params.nsr ?? 0.25,
      },
      fraction,
    )
    const { controls, selected, scanGamma, scan, scanSupport, slice } = state
    const landscape = buildLandscape(controls.nsr)
    const activeSlice = buildActiveSlice(slice, controls.logLambda)

    const lines: SpatialLine[] = [...landscape.lines]
    const surfaces: SpatialSurface[] = [landscape.surface, landscape.wallSurface, activeSlice.curtain]
    const points: SpatialPoint[] = []

    // Glowing amber ridge slice at active log₁₀(λ) and its floor projection.
    lines.push(
      { points: activeSlice.curve, color: AMBER, opacity: 1 },
      { points: activeSlice.floor, color: AMBER, opacity: 0.34 },
    )

    // Live vertical beacon at selected (γ, log₁₀ λ) with a Bias² crossbar separating Bias² below from Variance above.
    const bx = xOfGamma(controls.gamma)
    const bz = zOfLogLambda(controls.logLambda)
    const byTop = yOfRisk(Math.min(RISK_CEILING, selected.total)) + 0.045
    const byBias = yOfRisk(Math.min(RISK_CEILING, selected.bias2))
    lines.push(
      { points: [[bx, Y_FLOOR, bz], [bx, byTop, bz]], color: AMBER, opacity: 0.95 },
      { points: [[bx - 0.1, byBias, bz], [bx + 0.1, byBias, bz]], color: AMBER, opacity: 0.8 },
    )
    points.push(
      { position: [bx, byTop, bz], color: AMBER, size: 0.105 },
      { position: [bx, Y_FLOOR, bz], color: AMBER, size: 0.055 },
    )

    // Matching optimal-ridge benchmark marker at the same γ and horizontal floor tether.
    const logOpt = Math.min(LOG_LAMBDA_MAX, Math.max(LOG_LAMBDA_MIN, Math.log10(selected.optimalLambda)))
    const optPos = toWorld(controls.gamma, logOpt, selected.optimalRisk, 0.045)
    const optFloor: Vec3 = [bx, Y_FLOOR, zOfLogLambda(logOpt)]
    lines.push(
      { points: [[bx, Y_FLOOR, bz], optFloor], color: CYAN, opacity: 0.5 },
      { points: [optFloor, optPos], color: CYAN, opacity: 0.72 },
    )
    points.push({ position: optPos, color: CYAN, size: 0.082 })

    // Live timeline capacity-sweep cursor gliding along the active λ slice.
    const sx = xOfGamma(scanGamma)
    const syTop = yOfRisk(Math.min(RISK_CEILING, scan.total)) + 0.048
    lines.push({ points: [[sx, Y_FLOOR, bz], [sx, syTop, bz]], color: WHITE, opacity: 0.72 })
    points.push({ position: [sx, syTop, bz], color: WHITE, size: 0.082 })

    // Floating Marchenko–Pastur singular-value spectrum bar [σ_min, σ_max] in the upper-right sky.
    const barX0 = 0.6
    const barX1 = 2.3
    const barY = 1.66
    const barZ = -1.42
    const sigmaX = (sigma: number) => barX0 + ((barX1 - barX0) * Math.min(3.0, Math.max(0, sigma))) / 3.0
    const sMinX = sigmaX(scanSupport.sigmaMin)
    const sMaxX = sigmaX(scanSupport.sigmaMax)
    lines.push(
      { points: [[barX0, barY, barZ], [barX1, barY, barZ]], color: WHITE, opacity: 0.28 },
      { points: [[barX0, barY - 0.12, barZ], [barX0, barY + 0.12, barZ]], color: ROSE, opacity: 0.9 },
      { points: [[sMinX, barY, barZ], [sMaxX, barY, barZ]], color: WHITE, opacity: 1 },
    )
    points.push(
      { position: [barX0, barY, barZ], color: ROSE, size: 0.052 },
      { position: [sMinX, barY, barZ], color: WHITE, size: 0.068 },
      { position: [sMaxX, barY, barZ], color: WHITE, size: 0.068 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'risk-landscape-volcano', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  {
    name: 'optimal-ridge-flattening',
    kind: 'scene',
    params: { gamma: 1.0, logLambda: -0.6, nsr: 0.25 },
    fraction: 0.35,
    view: 'perspective',
  },
  { name: 'bias-variance-and-spectrum', kind: 'plate', fraction: START_FRACTION },
]
