import { PcaVarianceEllipsoidDiagram } from '../../../../components/lab/spatial/diagrams/pca-variance-ellipsoid'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  add,
  fixed,
  pcaState,
  scale as scaleVec,
  type PcaInput,
} from '../models/pca-variance-ellipsoid'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const PINK = '#f472b6'
const WHITE = '#eff8ff'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const CORAL = '#ff6b6b'
const VIOLET = '#b59aff'

/** World units per data standard-deviation unit. Keeps every cloud point and 2σ ellipsoid inside ±2.95. */
export const WORLD_SCALE = 0.72
export const STAGE_LIMIT = 2.95
export const START = 0.5

const ELLIPSOID_BANDS = 10
const ELLIPSOID_SEGMENTS = 20
const RING_SEGMENTS = 48

/**
 * Proper right-handed mapping from 3D data space (x₁, x₂, x₃) to world space (X, Y, Z) with y up:
 * data x₁ → world +X, data x₃ → world +Y (vertical), data x₂ → world −Z.
 * Determinant is +WORLD_SCALE³.
 */
export const toWorld = ([x1, x2, x3]: Vec3): Vec3 => [
  WORLD_SCALE * x1,
  WORLD_SCALE * x3,
  -WORLD_SCALE * x2,
]

const inputOf = (params: SpatialParams): PcaInput => ({
  rho: params.rho,
  sigma3: params.sigma3,
  tiltDeg: params.tilt,
})

/** Build a translucent 2σ covariance ellipsoid aligned with eigenvectors (v₁, v₂, v₃) plus its 3 principal equators. */
function ellipsoidParts(
  values: readonly [number, number, number],
  vectors: readonly [Vec3, Vec3, Vec3],
): { surface: SpatialSurface; lines: SpatialLine[] } {
  const [l1, l2, l3] = values
  const [v1, v2, v3] = vectors
  const r1 = 2 * Math.sqrt(Math.max(0, l1))
  const r2 = 2 * Math.sqrt(Math.max(0, l2))
  const r3 = 2 * Math.sqrt(Math.max(0, l3))

  const at = (theta: number, phi: number): Vec3 => {
    const st = Math.sin(theta)
    const ct = Math.cos(theta)
    const cp = Math.cos(phi)
    const sp = Math.sin(phi)
    const p1 = scaleVec(v1, r1 * st * cp)
    const p2 = scaleVec(v2, r2 * st * sp)
    const p3 = scaleVec(v3, r3 * ct)
    return toWorld(add(add(p1, p2), p3))
  }

  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= ELLIPSOID_BANDS; j++) {
    const theta = (Math.PI * j) / ELLIPSOID_BANDS
    for (let i = 0; i <= ELLIPSOID_SEGMENTS; i++) {
      vertices.push(at(theta, (TAU * i) / ELLIPSOID_SEGMENTS))
    }
  }
  const stride = ELLIPSOID_SEGMENTS + 1
  for (let j = 0; j < ELLIPSOID_BANDS; j++) {
    for (let i = 0; i < ELLIPSOID_SEGMENTS; i++) {
      const a = j * stride + i
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }

  const ring = (a: Vec3, ra: number, b: Vec3, rb: number, opacity: number): SpatialLine => ({
    points: Array.from({ length: RING_SEGMENTS + 1 }, (_, i) => {
      const ang = (TAU * i) / RING_SEGMENTS
      return toWorld(add(scaleVec(a, ra * Math.cos(ang)), scaleVec(b, rb * Math.sin(ang))))
    }),
    color: PINK,
    opacity,
  })

  return {
    surface: { vertices, indices, color: PINK, opacity: 0.12 },
    lines: [
      ring(v1, r1, v2, r2, 0.72),
      ring(v1, r1, v3, r3, 0.42),
      ring(v2, r2, v3, r3, 0.42),
    ],
  }
}

export const lesson: SpatialLesson = {
  slug: 'pca-variance-ellipsoid',
  blogSlug: 'why-rotating-your-axes-drops-half-your-dimensions-for-free',
  title: 'PCA and the covariance ellipsoid',
  category: 'ai',
  description:
    'Rotate a tilted 3D cloud onto the eigenvectors of its covariance matrix and watch a 2D plane keep 96.97% of the variance while cutting reconstruction error from 0.3818 to 0.0625.',
  accent: PINK,
  diagram: PcaVarianceEllipsoidDiagram,
  cameraDistance: 7.8,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · orthogonal projection of the 60 points onto the candidate 2D plane',
  defaults: { rho: 0.85, sigma3: 0.25, tilt: 0 },
  controls: [
    { key: 'rho', label: 'In-plane correlation ρ', min: 0, max: 0.96, step: 0.01 },
    { key: 'sigma3', label: 'Out-of-plane thickness σ₃', min: 0.05, max: 1, step: 0.05 },
    { key: 'tilt', label: 'Candidate plane tilt Δθ', min: -60, max: 60, step: 2, unit: '°' },
  ],
  presets: [
    { label: 'Aligned PCA plane (optimal)', params: { rho: 0.85, sigma3: 0.25, tilt: 0 } },
    { label: 'Tilted 40° (lost variance)', params: { rho: 0.85, sigma3: 0.25, tilt: 40 } },
    { label: 'Nearly flat pancake (σ3 = 0.10)', params: { rho: 0.85, sigma3: 0.1, tilt: 0 } },
    { label: 'Isotropic cloud (ρ = 0)', params: { rho: 0, sigma3: 1, tilt: 0 } },
  ],
  stops: [
    { label: 'Full 3D cloud', fraction: 0 },
    { label: 'Halfway projection', fraction: START },
    { label: 'Near plane', fraction: 0.75 },
    { label: 'Collapsed to 2D', fraction: 1 },
  ],
  legend: [
    { color: PINK, label: '2σ covariance ellipsoid and principal axis arrows 2√λₖ vₖ' },
    { color: WHITE, label: 'Original centred 3D cloud (N = 60 points) and origin' },
    { color: CYAN, label: 'Candidate 2D projection plane (tilted Δθ from PC1–PC2)' },
    { color: AMBER, label: 'Animated points sliding orthogonally onto their 2D shadows' },
    { color: CORAL, label: 'Orthogonal residual drop lines (mean squared length = MSE)' },
    { color: VIOLET, label: 'Unrotated x₁x₂ reference frame (raw x₃-drop benchmark)' },
  ],
  explanation:
    'The 60 centred points sit obliquely in raw (x₁, x₂, x₃) coordinates, so dropping raw x₃ discards 0.3818 of variance (18.51%). Computing the 3×3 empirical covariance matrix Σ and finding its orthonormal eigenvectors rotates the axes onto the natural geometry of the cloud: the translucent pink 2σ ellipsoid has semi-axes 2√λ₁, 2√λ₂, 2√λ₃ along v₁, v₂, v₃. Projecting orthogonally onto the cyan PC1–PC2 plane retains 96.97% of the total variance and cuts reconstruction MSE to λ₃ = 0.0625. Tilt the candidate plane away by Δθ and the coral orthogonal drop lines lengthen; by Pythagoras, projected variance plus orthogonal MSE always equals the fixed trace tr(Σ) = λ₁ + λ₂ + λ₃.',
  limitation:
    'PCA is a linear, mean-centred second-moment method: it sees only the covariance ellipsoid Σ and assumes Euclidean distance across coordinates. Nonlinear curved manifolds (such as a Swiss roll), heavy-tailed outliers, and unscaled features with mismatched physical units can mislead it. The cloud here is Cholesky-whitened to exact sample covariance before scaling, so finite-sample eigenvector jitter is removed to isolate the exact geometry.',
  readouts(params, fraction = START) {
    const state = pcaState(inputOf(params), fraction)
    const [l1, l2, l3] = state.eigen.values
    return [
      {
        label: 'Eigenvalues λ₁, λ₂, λ₃ (trace tr Σ)',
        value: `${fixed(l1, 4)}, ${fixed(l2, 4)}, ${fixed(l3, 4)} (tr ${fixed(state.totalVariance, 4)})`,
      },
      {
        label: 'Candidate plane variance captured',
        value: `${fixed(state.capturedRatio * 100, 2)}% (${fixed(state.projectedVariance, 4)} of ${fixed(state.totalVariance, 4)}; optimal ${fixed(state.optimalRatio * 100, 2)}%)`,
      },
      {
        label: 'Orthogonal MSE vs raw x₃-drop MSE',
        value: `${fixed(state.orthogonalMse, 4)} (${fixed((1 - state.capturedRatio) * 100, 2)}% lost; raw x₃-drop ${fixed(state.rawZDropMse, 4)})`,
      },
      {
        label: '2D slice: PCA orthogonal vs OLS vertical MSE',
        value: `PCA ${fixed(state.slice.pcaOrthogonalMse, 4)} vs OLS ${fixed(state.slice.olsVerticalMse, 4)} (slope ${fixed(state.slice.olsSlope, 2)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = pcaState(inputOf(params), fraction)
    const { eigen, planeU1, planeU2, points: cloud } = state
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Translucent 2σ covariance ellipsoid + principal equator rings.
    const ellip = ellipsoidParts(eigen.values, eigen.vectors)
    surfaces.push(ellip.surface)
    lines.push(...ellip.lines)

    // 2. Three principal axis arrows scaled to 2√λₖ (touching the 2σ ellipsoid).
    for (let k = 0; k < 3; k++) {
      const tip = scaleVec(eigen.vectors[k], 2 * Math.sqrt(Math.max(0, eigen.values[k])))
      lines.push(...arrow(toWorld([0, 0, 0]), toWorld(tip), PINK))
    }

    // 3. Unrotated x₁x₂ reference frame (z = 0 plane) showing the raw coordinate benchmark.
    const refHalf = 2.0
    const refCorners: Vec3[] = [
      toWorld([-refHalf, -refHalf, 0]),
      toWorld([refHalf, -refHalf, 0]),
      toWorld([refHalf, refHalf, 0]),
      toWorld([-refHalf, refHalf, 0]),
    ]
    lines.push({ points: [...refCorners, refCorners[0]], color: VIOLET, opacity: 0.34 })
    lines.push(
      { points: [toWorld([-refHalf, 0, 0]), toWorld([refHalf, 0, 0])], color: VIOLET, opacity: 0.24 },
      { points: [toWorld([0, -refHalf, 0]), toWorld([0, refHalf, 0])], color: VIOLET, opacity: 0.24 },
    )

    // 4. Candidate 2D projection plane patch spanning planeU1 × planeU2.
    const halfU = 2.6
    const halfV = 1.9
    const corner = (su: number, sv: number): Vec3 =>
      toWorld(add(scaleVec(planeU1, su * halfU), scaleVec(planeU2, sv * halfV)))
    const c0 = corner(-1, -1)
    const c1 = corner(1, -1)
    const c2 = corner(1, 1)
    const c3 = corner(-1, 1)
    surfaces.push({
      vertices: [c0, c1, c2, c3],
      indices: [0, 1, 2, 0, 2, 3],
      color: CYAN,
      opacity: 0.14,
    })
    lines.push(
      { points: [c0, c1, c2, c3, c0], color: CYAN, opacity: 0.72 },
      { points: [corner(-1, 0), corner(1, 0)], color: CYAN, opacity: 0.35 },
      { points: [corner(0, -1), corner(0, 1)], color: CYAN, opacity: 0.35 },
    )

    // 5. Centred 3D cloud, orthogonal residual drop lines, and animated projected points.
    points.push({ position: toWorld([0, 0, 0]), color: WHITE, size: 0.05 })
    for (const item of cloud) {
      const wOrig = toWorld(item.point)
      const wProj = toWorld(item.projected)
      const wAnim = toWorld(item.animated)
      points.push({ position: wOrig, color: WHITE, size: 0.036 })
      points.push({ position: wAnim, color: AMBER, size: 0.048 })
      if (Math.abs(item.signedResidual) > 1e-4) {
        lines.push({ points: [wOrig, wProj], color: CORAL, opacity: 0.72 })
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'pca-aligned-ellipsoid', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'pca-tilted-residuals', kind: 'scene', params: { rho: 0.85, sigma3: 0.25, tilt: 40 }, fraction: START, view: 'perspective' },
  { name: 'scree-and-ols-comparison', kind: 'plate', fraction: START },
]
