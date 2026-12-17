import { SphericalHarmonicsDiagram } from '../../../../components/lab/spatial/diagrams/spherical-harmonics-spectrum'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  harmonicState,
  realSphericalHarmonic,
  spherePoint,
  type HarmonicState,
} from '../models/spherical-harmonics-spectrum'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const POS = '#4c9be8'
const NEG = '#f59e56'
const NODE = '#f4f8ff'
const REF = '#7f8ea8'

/** World units per sphere radius (R = 1). Keeps all vertices well inside ±3.15 even at l = 6, A = 0.75. */
export const WORLD_SCALE = 1.72
const START = 0

/** Proper rotation taking model +Z (north pole) to world +Y (up), with a fixed turn for perspective clarity. */
const TURN = 54 * DEG
const COS_T = Math.cos(TURN)
const SIN_T = Math.sin(TURN)

export function toWorld([x, y, z]: Vec3, scale = WORLD_SCALE): Vec3 {
  const rx = COS_T * x - SIN_T * y
  const ry = SIN_T * x + COS_T * y
  return [scale * rx, scale * z, -scale * ry]
}

const cleanZero = (v: number, digits: number) => (Math.abs(v) < 0.5 * Math.pow(10, -digits) ? (0).toFixed(digits) : v.toFixed(digits))

/** Merge sorted nodal angles into a uniform grid, dropping base points too close to a node to avoid sliver triangles. */
function buildSortedGrid(minVal: number, maxVal: number, baseSteps: number, required: number[], periodic: boolean): number[] {
  const span = maxVal - minVal
  const tol = 0.035
  const nearRequired = (v: number) => required.some(req => {
    const d = Math.abs(v - req)
    return periodic ? Math.min(d, span - d) < tol : d < tol
  })
  const pts: number[] = []
  for (let i = 0; i < baseSteps; i++) {
    const v = minVal + (span * i) / baseSteps
    if (!periodic && (v <= minVal + tol || v >= maxVal - tol)) continue
    if (!nearRequired(v)) pts.push(v)
  }
  for (const r of required) pts.push(r)
  if (!periodic) pts.push(minVal, maxVal)
  pts.sort((a, b) => a - b)
  const dedup: number[] = []
  for (const v of pts) {
    if (dedup.length === 0 || v - dedup[dedup.length - 1] > 1e-6) dedup.push(v)
  }
  if (periodic) dedup.push(maxVal)
  return dedup
}

type ModeMeshCache = {
  thetas: number[]
  phis: number[]
  unitDirs: Vec3[]
  yValues: number[]
  posIndices: number[]
  negIndices: number[]
  maxPosIndex: number
  minNegIndex: number
  latRibThetas: number[]
  merRibPhis: number[]
}

const meshCache = new Map<string, ModeMeshCache>()

function getModeMesh(state: HarmonicState): ModeMeshCache {
  const key = `${state.l}|${state.m}`
  const hit = meshCache.get(key)
  if (hit) return hit

  const { l, m, nodalColatitudes } = state
  const halfMeridians = m === 0 ? [] : Array.from({ length: 2 * m }, (_, k) => ((2 * k + 1) * Math.PI) / (2 * m))
  const thetas = buildSortedGrid(0, Math.PI, 26, nodalColatitudes, false)
  const phis = buildSortedGrid(0, TAU, 40, halfMeridians, true)
  const nTheta = thetas.length
  const nPhi = phis.length
  const unitDirs: Vec3[] = []
  const yValues: number[] = []
  let maxPosIndex = 0
  let maxPosVal = -Infinity
  let minNegIndex = 0
  let minNegVal = Infinity

  for (let i = 0; i < nTheta; i++) {
    const theta = thetas[i]
    for (let j = 0; j < nPhi; j++) {
      const phi = phis[j]
      const idx = i * nPhi + j
      unitDirs.push(spherePoint(1, theta, phi))
      const yVal = realSphericalHarmonic(l, m, theta, phi)
      yValues.push(yVal)
      if (yVal > maxPosVal) { maxPosVal = yVal; maxPosIndex = idx }
      if (yVal < minNegVal) { minNegVal = yVal; minNegIndex = idx }
    }
  }

  const posIndices: number[] = []
  const negIndices: number[] = []
  for (let i = 0; i < nTheta - 1; i++) {
    const tMid = 0.5 * (thetas[i] + thetas[i + 1])
    const northCap = i === 0
    const southCap = i === nTheta - 2
    for (let j = 0; j < nPhi - 1; j++) {
      const pMid = 0.5 * (phis[j] + phis[j + 1])
      const target = realSphericalHarmonic(l, m, tMid, pMid) >= 0 ? posIndices : negIndices
      const a = i * nPhi + j
      const b = i * nPhi + j + 1
      const c = (i + 1) * nPhi + j
      const d = (i + 1) * nPhi + j + 1
      if (northCap) {
        target.push(a, c, d)
      } else if (southCap) {
        target.push(a, c, b)
      } else {
        target.push(a, c, b, b, c, d)
      }
    }
  }

  // Latitude ribs placed cleanly inside each latitudinal nodal band so they never sit on a nodal ring.
  const latBounds = [0, ...nodalColatitudes, Math.PI]
  const latRibThetas: number[] = []
  for (let b = 0; b < latBounds.length - 1; b++) {
    const lo = latBounds[b]
    const hi = latBounds[b + 1]
    const span = hi - lo
    const sub = span > 1.3 ? 3 : span > 0.7 ? 2 : 1
    for (let s = 1; s <= sub; s++) {
      const t = lo + (span * s) / (sub + 1)
      if (t > 0.14 && t < Math.PI - 0.14) latRibThetas.push(t)
    }
  }

  // Meridian ribs through the antinode longitudes (or 8 symmetric meridians for zonal modes).
  const merRibPhis = m === 0
    ? Array.from({ length: 8 }, (_, k) => (TAU * k) / 8)
    : Array.from({ length: 2 * m }, (_, k) => (Math.PI * k) / m)

  const built: ModeMeshCache = {
    thetas,
    phis,
    unitDirs,
    yValues,
    posIndices,
    negIndices,
    maxPosIndex,
    minNegIndex,
    latRibThetas,
    merRibPhis,
  }
  meshCache.set(key, built)
  return built
}

function sampleCircle(fn: (t: number) => Vec3, count = 64): Vec3[] {
  return Array.from({ length: count + 1 }, (_, i) => fn((TAU * i) / count))
}

export const lesson: SpatialLesson = {
  slug: 'spherical-harmonics-spectrum',
  blogSlug: 'why-a-sphere-only-rings-at-integer-squares',
  title: 'Laplace-Beltrami spherical harmonics',
  category: 'maths',
  description: 'Excite standing eigenmodes on a sphere, count their nodal circles, and verify discrete l(l+1) eigenvalues.',
  accent: POS,
  diagram: SphericalHarmonicsDiagram,
  cameraDistance: 6.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · standing-wave phase, one full oscillation cycle',
  defaults: { l: 3, m: 1, amplitude: 0.6 },
  controls: [
    { key: 'l', label: 'Angular degree l', min: 1, max: 6, step: 1 },
    { key: 'm', label: 'Azimuthal order m (clamped to l)', min: 0, max: 6, step: 1 },
    { key: 'amplitude', label: 'Deformation amplitude A', min: 0.1, max: 0.75, step: 0.05 },
  ],
  presets: [
    { label: 'Tesseral (l=3, m=1)', params: { l: 3, m: 1, amplitude: 0.6 } },
    { label: 'Sectoral (l=3, m=3)', params: { l: 3, m: 3, amplitude: 0.6 } },
    { label: 'Zonal (l=4, m=0)', params: { l: 4, m: 0, amplitude: 0.55 } },
    { label: 'High degree (l=6, m=2)', params: { l: 6, m: 2, amplitude: 0.55 } },
  ],
  stops: [
    { label: 'Peak +', fraction: START },
    { label: 'Zero crossing', fraction: 0.25 },
    { label: 'Peak −', fraction: 0.5 },
    { label: 'Return zero', fraction: 0.75 },
  ],
  legend: [
    { color: POS, label: 'Outward-bulging lobe (positive instantaneous phase)' },
    { color: NEG, label: 'Inward-dimpling lobe (negative instantaneous phase)' },
    { color: NODE, label: 'Stationary nodal circles on the unit sphere (Y = 0)' },
    { color: REF, label: 'Unit reference sphere (r = 1) and polar axis' },
  ],
  explanation: 'The deformed surface plots r = 1 + A cos(phase) Y_l^m(θ, ϕ) for one real orthonormal eigenmode of the spherical Laplacian. Blue lobes bulge outside the unit sphere and amber lobes dimple inside it, swapping roles each half-cycle while the white nodal circles stay motionless on the unit sphere. Press play to watch the standing wave pass through the unit sphere at every quarter-cycle without shifting a single node.',
  limitation: 'Each frame displays one pure cosine eigenmode Y_l^m with m ≥ 0 for degrees l = 1 to 6; negative m rotates the same pattern by π/(2|m|) around the polar axis. Raising amplitude A exaggerates the radial deformation for visibility, while the linear Laplace-Beltrami operator governs infinitesimal displacements on the unperturbed unit sphere.',
  readouts(params, fraction = START) {
    const state = harmonicState({ l: params.l, m: params.m, amplitude: params.amplitude }, fraction)
    const clampNote = state.clamped ? ` (clamped from ${state.mRequested})` : ''
    const signed = `${state.signedExcursion >= 0 ? '+' : '−'}${Math.abs(state.signedExcursion).toFixed(3)} R`
    return [
      {
        label: 'Eigenvalue λ = l(l + 1)',
        value: `${state.eigenvalue} (flat l² = ${state.naiveSquare}, shift +${state.l}; 2l+1 = ${state.degeneracy} modes)`,
      },
      {
        label: 'Nodal circles & domains',
        value: `${state.totalNodes} circles (${state.meridianNodes} meridian + ${state.latitudeNodes} latitude), ${state.nodalDomains} lobes${clampNote}`,
      },
      {
        label: 'Gauss-Legendre L² check (8 pt)',
        value: `‖Y‖² = ${cleanZero(state.normQuad, 5)}, ⟨Y, Y(${state.crossDegree})⟩ = ${cleanZero(state.crossQuad, 5)}`,
      },
      {
        label: 'Peak standing excursion',
        value: `${signed} (max |Y| = ${state.harmonicMax.toFixed(3)})`,
      },
    ]
  },
  build(params, phase) {
    const state = harmonicState({ l: params.l, m: params.m, amplitude: params.amplitude }, phase / TAU)
    const mesh = getModeMesh(state)
    const scaleA = state.amplitude * state.cosPhase
    const flipped = state.cosPhase < -1e-6

    const vertices: Vec3[] = new Array<Vec3>(mesh.unitDirs.length)
    for (let k = 0; k < mesh.unitDirs.length; k++) {
      const u = mesh.unitDirs[k]
      const r = 1 + scaleA * mesh.yValues[k]
      vertices[k] = toWorld([r * u[0], r * u[1], r * u[2]])
    }

    const posSurface: SpatialSurface = {
      vertices,
      indices: flipped ? mesh.negIndices : mesh.posIndices,
      color: POS,
      opacity: 0.34,
    }
    const negSurface: SpatialSurface = {
      vertices,
      indices: flipped ? mesh.posIndices : mesh.negIndices,
      color: NEG,
      opacity: 0.34,
    }
    const surfaces: SpatialSurface[] = [posSurface, negSurface]
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []

    // Reference unit sphere (r = 1) equator, two orthogonal meridians, and polar axis.
    lines.push({ points: sampleCircle(phi => toWorld(spherePoint(1, Math.PI / 2, phi)), 60), color: REF, opacity: 0.34 })
    lines.push({ points: sampleCircle(t => toWorld([Math.sin(t), 0, Math.cos(t)]), 56), color: REF, opacity: 0.22 })
    lines.push({ points: sampleCircle(t => toWorld([0, Math.sin(t), Math.cos(t)]), 56), color: REF, opacity: 0.22 })
    lines.push({ points: [toWorld([0, 0, -1.28]), toWorld([0, 0, 1.28])], color: REF, opacity: 0.48 })
    points.push({ position: toWorld([0, 0, 1.28]), color: REF, size: 0.042 })
    points.push({ position: toWorld([0, 0, -1.28]), color: REF, size: 0.042 })

    // Deformed latitude ribs split cleanly across the exact meridian nodal cuts.
    const { l, m } = state
    const merCuts = m === 0
      ? [0, TAU]
      : [...Array.from({ length: 2 * m }, (_, k) => ((2 * k + 1) * Math.PI) / (2 * m)), ((4 * m + 1) * Math.PI) / (2 * m)]
    for (const theta of mesh.latRibThetas) {
      for (let s = 0; s < merCuts.length - 1; s++) {
        const p0 = merCuts[s]
        const p1 = merCuts[s + 1]
        const steps = m === 0 ? 48 : Math.max(8, Math.round(36 / m))
        const midY = realSphericalHarmonic(l, m, theta, 0.5 * (p0 + p1))
        const isPos = flipped ? midY < 0 : midY >= 0
        const pts: Vec3[] = []
        for (let k = 0; k <= steps; k++) {
          const phi = p0 + ((p1 - p0) * k) / steps
          const r = 1 + scaleA * realSphericalHarmonic(l, m, theta, phi)
          pts.push(toWorld(spherePoint(r, theta, phi)))
        }
        lines.push({ points: pts, color: isPos ? POS : NEG, opacity: 0.72 })
      }
    }

    // Deformed antinode meridian ribs split cleanly across the exact latitude nodal cuts.
    const latCuts = [0, ...state.nodalColatitudes, Math.PI]
    for (const phi of mesh.merRibPhis) {
      for (let b = 0; b < latCuts.length - 1; b++) {
        const t0 = latCuts[b]
        const t1 = latCuts[b + 1]
        const steps = Math.max(6, Math.round((t1 - t0) * 14))
        const midY = realSphericalHarmonic(l, m, 0.5 * (t0 + t1), phi)
        const isPos = flipped ? midY < 0 : midY >= 0
        const pts: Vec3[] = []
        for (let k = 0; k <= steps; k++) {
          const theta = t0 + ((t1 - t0) * k) / steps
          const r = 1 + scaleA * realSphericalHarmonic(l, m, theta, phi)
          pts.push(toWorld(spherePoint(r, theta, phi)))
        }
        lines.push({ points: pts, color: isPos ? POS : NEG, opacity: 0.82 })
      }
    }

    // Crisp white stationary nodal circles projected onto the unit sphere (r = 1.008 to prevent z-fighting).
    const nodeR = 1.008
    for (const theta of state.nodalColatitudes) {
      lines.push({
        points: sampleCircle(phi => toWorld(spherePoint(nodeR, theta, phi)), 72),
        color: NODE,
        opacity: 0.96,
      })
    }
    for (const phi of state.nodalMeridians) {
      lines.push({
        points: sampleCircle(t => toWorld([nodeR * Math.sin(t) * Math.cos(phi), nodeR * Math.sin(t) * Math.sin(phi), nodeR * Math.cos(t)]), 72),
        color: NODE,
        opacity: 0.96,
      })
    }

    // White nodal intersection beads where nodal meridians cross nodal latitudes (plus poles when m > 0).
    if (m > 0) {
      points.push({ position: toWorld([0, 0, nodeR]), color: NODE, size: 0.044 })
      points.push({ position: toWorld([0, 0, -nodeR]), color: NODE, size: 0.044 })
      for (const theta of state.nodalColatitudes) {
        for (const phi of state.nodalMeridians) {
          points.push({ position: toWorld(spherePoint(nodeR, theta, phi)), color: NODE, size: 0.04 })
          points.push({ position: toWorld(spherePoint(nodeR, theta, phi + Math.PI)), color: NODE, size: 0.04 })
        }
      }
    }

    // Peak antinode beads showing instantaneous radial displacement of one positive and one negative crest.
    points.push({ position: vertices[mesh.maxPosIndex], color: flipped ? NEG : POS, size: 0.062 })
    points.push({ position: vertices[mesh.minNegIndex], color: flipped ? POS : NEG, size: 0.062 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'tesseral-eigenmode', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'sectoral-eigenmode', kind: 'scene', params: { l: 3, m: 3, amplitude: 0.6 }, fraction: START, view: 'perspective' },
  { name: 'spectrum-plate', kind: 'plate', fraction: START },
]
