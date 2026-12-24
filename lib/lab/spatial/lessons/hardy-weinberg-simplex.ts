import { HardyWeinbergSimplexDiagram } from '../../../../components/lab/spatial/diagrams/hardy-weinberg-simplex'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  GENERATIONS, fixed, hardyWeinbergState, meanFitnessAt, simplexCoords,
  type HardyWeinbergInput,
} from '../models/hardy-weinberg-simplex'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const EMERALD = '#34d399'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const LIME = '#bef264'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'

/** Entry inspection fraction: generation 8 of 40. */
export const START = 0.2
export const STAGE_LIMIT = 2.95

const TRI_HALF_WIDTH = 2.0
const TRI_HALF_DEPTH = Math.sqrt(3)
const BASE_Y = -1.15
const FITNESS_HEIGHT = 2.15

const inputOf = (params: SpatialParams): HardyWeinbergInput => ({
  s2: params.s2,
  s1: params.s1,
  p0: params.p0,
  f0: params.f0,
})

/** Map genotype frequencies (D, H, R) and fitness height w̄ ∈ [0, 1] into world coordinates. */
export function simplexToWorld(D: number, H: number, R: number, wBar: number): Vec3 {
  const { u, h } = simplexCoords(D, H, R)
  return [
    TRI_HALF_WIDTH * u,
    BASE_Y + FITNESS_HEIGHT * wBar,
    TRI_HALF_DEPTH * (1 - 2 * h),
  ]
}

/** Build the triangulated De Finetti surface mesh at height w̄(D, H, R) = 1 − s₁D − s₂R. */
function fitnessSurface(s1: number, s2: number, steps = 12): { surface: SpatialSurface; grid: SpatialLine[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const rowOffsets: number[] = []

  // Barycentric lattice: row j has H = j / steps, column i has R = i / steps, D = 1 − H − R.
  for (let j = 0; j <= steps; j++) {
    rowOffsets.push(vertices.length)
    const H = j / steps
    const cols = steps - j
    for (let i = 0; i <= cols; i++) {
      const R = i / steps
      const D = Math.max(0, 1 - H - R)
      vertices.push(simplexToWorld(D, H, R, meanFitnessAt(D, H, R, s1, s2)))
    }
  }

  for (let j = 0; j < steps; j++) {
    const r0 = rowOffsets[j]
    const r1 = rowOffsets[j + 1]
    const cols = steps - j
    for (let i = 0; i < cols; i++) {
      indices.push(r0 + i, r0 + i + 1, r1 + i)
      if (i < cols - 1) {
        indices.push(r0 + i + 1, r1 + i + 1, r1 + i)
      }
    }
  }

  const grid: SpatialLine[] = []
  // Outer rim of the lifted fitness plane.
  const vAA = simplexToWorld(1, 0, 0, meanFitnessAt(1, 0, 0, s1, s2))
  const vaa = simplexToWorld(0, 0, 1, meanFitnessAt(0, 0, 1, s1, s2))
  const vAa = simplexToWorld(0, 1, 0, meanFitnessAt(0, 1, 0, s1, s2))
  grid.push({ points: [vAA, vaa, vAa, vAA], color: EMERALD, opacity: 0.9 })

  // Three interior iso-heterozygosity lines across the tilted fitness surface.
  for (const h of [0.25, 0.5, 0.75]) {
    const dMax = 1 - h
    const left = simplexToWorld(dMax, h, 0, meanFitnessAt(dMax, h, 0, s1, s2))
    const right = simplexToWorld(0, h, dMax, meanFitnessAt(0, h, dMax, s1, s2))
    grid.push({ points: [left, right], color: EMERALD, opacity: 0.32 })
  }

  return {
    surface: { vertices, indices, color: EMERALD, opacity: 0.18 },
    grid,
  }
}

export const lesson: SpatialLesson = {
  slug: 'hardy-weinberg-simplex',
  blogSlug: 'why-recessive-genes-never-disappear-on-their-own',
  title: 'Hardy–Weinberg simplex and balancing selection',
  category: 'biology',
  description: 'Watch a population snap onto the Hardy–Weinberg parabola in one generation and climb a tilted fitness ridge to the sickle-cell equilibrium q* = 0.1579.',
  accent: EMERALD,
  diagram: HardyWeinbergSimplexDiagram,
  cameraDistance: 7.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · generations 0 to 40 across the De Finetti simplex',
  defaults: { s2: 0.8, s1: 0.15, p0: 0.3, f0: -0.25 },
  controls: [
    { key: 's2', label: 'Selection against aa (s₂)', min: 0, max: 1, step: 0.02 },
    { key: 's1', label: 'Selection against AA (s₁)', min: 0, max: 0.8, step: 0.01 },
    { key: 'p0', label: 'Initial A frequency (p₀)', min: 0.05, max: 0.95, step: 0.01 },
    { key: 'f0', label: 'Initial HW departure (F₀)', min: -0.4, max: 0.6, step: 0.05 },
  ],
  presets: [
    { label: 'Heterozygote advantage (sickle-cell)', params: { s2: 0.8, s1: 0.15, p0: 0.3, f0: -0.25 } },
    { label: 'Neutral Hardy–Weinberg (s1=s2=0)', params: { s2: 0, s1: 0, p0: 0.3, f0: 0 } },
    { label: 'Recessive lethal (s2=1)', params: { s2: 1, s1: 0, p0: 0.5, f0: 0 } },
    { label: 'Off-equilibrium snap (F = −0.30)', params: { s2: 0, s1: 0, p0: 0.5, f0: -0.3 } },
  ],
  stops: [
    { label: 'Gen 0 (off-HW start)', fraction: 0 },
    { label: 'Gen 1 (HW snap)', fraction: 0.025 },
    { label: 'Gen 8 (entry)', fraction: START },
    { label: 'Gen 40 (end)', fraction: 1 },
  ],
  legend: [
    { color: BLUE, label: 'Base De Finetti triangle (D + H + R = 1) and constant-q grid' },
    { color: EMERALD, label: 'Mean-fitness plane w̄(D, H, R) = 1 − s₁D − s₂R above the simplex' },
    { color: CYAN, label: 'Hardy–Weinberg parabola (H = 2pq) lifted onto the fitness surface' },
    { color: AMBER, label: '40-generation population path snapping onto and climbing the ridge' },
    { color: LIME, label: 'Current generation marker and vertical drop to the base simplex' },
    { color: ROSE, label: 'Selection equilibrium (q* = s₁ / (s₁ + s₂) under heterozygote advantage)' },
    { color: WHITE, label: 'Corner pillars measuring fitness at AA, Aa and aa' },
  ],
  explanation: 'Every diploid population sits inside the blue De Finetti triangle according to its three genotype shares D, H and R. Raising each point by mean fitness w̄ = 1 − s₁D − s₂R turns the triangle into a tilted emerald plane highest at the heterozygote apex Aa. Random mating cannot reach that corner: after a single round of mating, every generation is locked onto the cyan Hardy–Weinberg parabola H = 2pq. Even if generation 0 starts off that curve, generation 1 snaps onto it in one step. Under neutral mating (s₁ = s₂ = 0) the fitness plane is flat and the recessive allele frequency q never budges. Under a recessive lethal (s₂ = 1, s₁ = 0) selection clears aa homozygotes, yet heterozygote carriers shelter a so q falls only as 1/t. Under heterozygote advantage (s₁ > 0, s₂ > 0) the amber path climbs the cyan arch to its crest at q* = s₁ / (s₁ + s₂) and stops.',
  limitation: 'Deterministic infinite-population model for one autosomal biallelic locus with discrete non-overlapping generations, constant viability coefficients and random mating. It omits genetic drift, mutation, migration, linkage, assortative mating and frequency-dependent fitness. When an extreme initial p₀ makes the requested departure F₀ violate D₀ ≥ 0 or R₀ ≥ 0, F₀ is clamped to the feasible simplex edge while keeping p₀ exact. The timeline displays the first 40 generations; the recessive lethal equilibrium q* = 0 is approached algebraically and is never reached in finite time.',
  readouts(params, fraction = START) {
    const state = hardyWeinbergState(inputOf(params), fraction)
    const { current, equilibrium, generationIndex, input } = state
    const regimeLine = equilibrium.regime === 'balancing'
      ? `q* = ${fixed(equilibrium.qStar, 4)}, w̄* = ${fixed(equilibrium.wStar, 4)} (balancing)`
      : equilibrium.regime === 'neutral'
        ? `q* = ${fixed(equilibrium.qStar, 4)}, w̄* = 1.0000 (neutral)`
        : `q* = ${fixed(equilibrium.qStar, 4)}, w̄* = ${fixed(equilibrium.wStar, 4)} (directional)`
    const carrierText = equilibrium.carrierRatioAtCurrent !== null
      ? `${fixed(equilibrium.carrierRatioAtCurrent, 2)} carriers per aa (H ${fixed(current.H, 4)}, R ${fixed(current.R, 4)})`
      : 'no aa homozygotes remaining'
    return [
      {
        label: `Generation ${generationIndex} of ${GENERATIONS} · allele frequencies`,
        value: `p = ${fixed(current.p, 4)}, q = ${fixed(current.q, 4)} (F = ${fixed(current.inbreeding, 2)})`,
      },
      {
        label: 'Genotype shares (AA, Aa, aa)',
        value: `D ${fixed(current.D, 4)}, H ${fixed(current.H, 4)}, R ${fixed(current.R, 4)}`,
      },
      {
        label: `Mean fitness w̄ (w_AA ${fixed(1 - input.s1, 2)}, w_aa ${fixed(1 - input.s2, 2)})`,
        value: `w̄ = ${fixed(current.meanFitness, 4)} · ${regimeLine}`,
      },
      {
        label: 'Recessive shelter ratio (Aa / aa)',
        value: carrierText,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = hardyWeinbergState(inputOf(params), fraction)
    const { input, trajectory, interpolated, equilibrium } = state
    const { s1, s2 } = input

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Base De Finetti triangle at w̄ = 0 plus constant-q grid lines and flat HW shadow.
    const bAA = simplexToWorld(1, 0, 0, 0)
    const baa = simplexToWorld(0, 0, 1, 0)
    const bAa = simplexToWorld(0, 1, 0, 0)
    surfaces.push({ vertices: [bAA, baa, bAa], indices: [0, 1, 2], color: BLUE, opacity: 0.08 })
    lines.push({ points: [bAA, baa, bAa, bAA], color: BLUE, opacity: 0.72 })

    for (const q of [0.2, 0.4, 0.6, 0.8]) {
      const maxH = 1 - Math.abs(2 * q - 1)
      const basePt = simplexToWorld(1 - q, 0, q, 0)
      const edgePt = q <= 0.5
        ? simplexToWorld(1 - 2 * q, 2 * q, 0, 0)
        : simplexToWorld(0, 2 * (1 - q), 2 * q - 1, 0)
      if (maxH > 0) lines.push({ points: [basePt, edgePt], color: BLUE, opacity: 0.28 })
    }

    // 2. Corner fitness pillars from base triangle up to the lifted fitness corners.
    const corners: [number, number, number][] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    for (const [D, H, R] of corners) {
      const w = meanFitnessAt(D, H, R, s1, s2)
      const bottom = simplexToWorld(D, H, R, 0)
      const top = simplexToWorld(D, H, R, w)
      if (w > 1e-4) lines.push({ points: [bottom, top], color: WHITE, opacity: 0.42 })
      points.push({ position: top, color: WHITE, size: 0.04 })
    }

    // 3. Lifted 3D mean-fitness plane.
    const { surface, grid } = fitnessSurface(s1, s2)
    surfaces.push(surface)
    lines.push(...grid)

    // 4. Hardy–Weinberg parabola on the base simplex (shadow) and lifted onto the fitness surface.
    const hwBase: Vec3[] = []
    const hwLifted: Vec3[] = []
    for (let i = 0; i <= 64; i++) {
      const q = i / 64
      const p = 1 - q
      const D = p * p
      const H = 2 * p * q
      const R = q * q
      hwBase.push(simplexToWorld(D, H, R, 0))
      hwLifted.push(simplexToWorld(D, H, R, meanFitnessAt(D, H, R, s1, s2)))
    }
    lines.push({ points: hwBase, color: BLUE, opacity: 0.48 })
    lines.push({ points: hwLifted, color: CYAN, opacity: 1 })

    // 5. 40-generation trajectory lifted onto w̄, plus its shadow on the base triangle.
    const trajLifted = trajectory.map(pt => simplexToWorld(pt.D, pt.H, pt.R, pt.meanFitness))
    const trajBase = trajectory.map(pt => simplexToWorld(pt.D, pt.H, pt.R, 0))
    lines.push({ points: trajLifted, color: AMBER, opacity: 1 })
    lines.push({ points: trajBase, color: AMBER, opacity: 0.35 })

    // Generation 0 start marker in amber and equilibrium point in rose.
    points.push({ position: trajLifted[0], color: AMBER, size: 0.055 })
    const eqPos = simplexToWorld(equilibrium.DStar, equilibrium.HStar, equilibrium.RStar, equilibrium.wStar)
    const eqBase = simplexToWorld(equilibrium.DStar, equilibrium.HStar, equilibrium.RStar, 0)
    lines.push({ points: [eqBase, eqPos], color: ROSE, opacity: 0.55 })
    points.push({ position: eqPos, color: ROSE, size: 0.065 })

    // 6. Moving population sphere at current timeline fraction + drop line to simplex.
    const curPos = simplexToWorld(interpolated.D, interpolated.H, interpolated.R, interpolated.meanFitness)
    const curBase = simplexToWorld(interpolated.D, interpolated.H, interpolated.R, 0)
    lines.push({ points: [curBase, curPos], color: LIME, opacity: 0.85 })
    points.push({ position: curPos, color: LIME, size: 0.08 })
    points.push({ position: curBase, color: LIME, size: 0.042 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'balancing-selection-ridge', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'recessive-lethal-crawl', kind: 'scene', params: { s2: 1, s1: 0, p0: 0.5, f0: 0 }, fraction: 0.5, view: 'perspective' },
  { name: 'simplex-and-trajectory', kind: 'plate', fraction: START },
]
