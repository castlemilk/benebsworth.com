import { WrightFisherDriftDiagram } from '../../../../components/lab/spatial/diagrams/wright-fisher-drift'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  MAX_GENERATIONS,
  TAU_MAX,
  TWO_N_GRID,
  diffusionState,
  type ChainEvolution,
} from '../models/wright-fisher-drift'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const LIME = '#a3e635'
const CYAN = '#55e6d0'
const ROSE = '#ff6b8a'
const AMBER = '#ffc46b'
const WHITE = '#eff8ff'
const VIOLET = '#b59aff'
const SLATE = '#64748b'

const START = 0.5

const X_MIN = -2.45
const X_SPAN = 4.9
const Z_MIN = -2.2
const Z_SPAN = 4.4
const FLOOR_Y = -0.92
const WALL_HEIGHT = 1.85

/** Frequency bin indices sampled for the 3D waterfall triangle mesh (dense near boundaries). */
const FREQ_INDICES = [
  0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30,
  32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 57, 58, 59, 60,
] as const

/** Generation rows sampled for the 3D waterfall mesh (t >= 1 so the density is smooth). */
const TIME_GENS = [
  1, 2, 4, 7, 10, 14, 18, 23, 28, 34, 40, 46, 52,
  58, 64, 70, 76, 82, 88, 94, 100, 106, 112, 116, 120,
] as const

/** Subset of generation rows drawn as crisp iso-time cross-section ribs. */
const RIB_GENS = [1, 4, 10, 18, 28, 38, 48, 58, 68, 78, 88, 98, 108, 120] as const
const NEUTRAL_RIB_GENS = [2, 10, 22, 36, 52, 70, 90, 110, 120] as const
const STREAM_FREQS = [0.1, 0.25, 0.5, 0.75, 0.9] as const

export const xToWorld = (x: number) => X_MIN + X_SPAN * Math.min(1, Math.max(0, x))
export const tauToWorld = (tau: number) => Z_MIN + Z_SPAN * Math.min(1, Math.max(0, tau / TAU_MAX))
export const densityHeight = (f: number) => Math.min(2.55, 0.78 * Math.log1p(1.8 * Math.max(0, f)))
export const wallHeight = (prob: number) => WALL_HEIGHT * Math.min(1, Math.max(0, prob))

function toWorldDensity(x: number, tau: number, f: number, lift = 0): Vec3 {
  return [xToWorld(x), FLOOR_Y + densityHeight(f) + lift, tauToWorld(tau)]
}

function toWorldWall(side: 0 | 1, tau: number, prob: number, lift = 0): Vec3 {
  return [xToWorld(side), FLOOR_Y + wallHeight(prob) + lift, tauToWorld(tau)]
}

function sampleDensityAt(evo: ChainEvolution, gen: number, x: number): number {
  const clampedGen = Math.min(MAX_GENERATIONS, Math.max(1, gen))
  const snap = evo.snapshots[clampedGen]
  const pos = Math.min(TWO_N_GRID, Math.max(0, x * TWO_N_GRID))
  const lo = Math.floor(pos)
  const hi = Math.min(TWO_N_GRID, lo + 1)
  const w = pos - lo
  return snap.density[lo] * (1 - w) + snap.density[hi] * w
}

function buildWaterfallSurface(evo: ChainEvolution, color: string, opacity: number): SpatialSurface {
  const nF = FREQ_INDICES.length
  const nT = TIME_GENS.length
  const vertices: Vec3[] = []
  const indices: number[] = []

  for (let r = 0; r < nT; r++) {
    const snap = evo.snapshots[TIME_GENS[r]]
    for (let c = 0; c < nF; c++) {
      const idx = FREQ_INDICES[c]
      const x = idx / TWO_N_GRID
      vertices.push(toWorldDensity(x, snap.tau, snap.density[idx]))
    }
  }

  for (let r = 0; r < nT - 1; r++) {
    for (let c = 0; c < nF - 1; c++) {
      const a = r * nF + c
      const b = a + 1
      const d = (r + 1) * nF + c
      const e = d + 1
      indices.push(a, b, e, a, e, d)
    }
  }
  return { vertices, indices, color, opacity }
}

function buildWallCurtain(evo: ChainEvolution, side: 0 | 1, color: string, opacity: number): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const wallGens = [0, ...TIME_GENS]
  for (let r = 0; r < wallGens.length; r++) {
    const snap = evo.snapshots[wallGens[r]]
    const prob = side === 0 ? snap.extinctionMass : snap.fixationMass
    const xw = xToWorld(side)
    const zw = tauToWorld(snap.tau)
    vertices.push([xw, FLOOR_Y, zw], [xw, FLOOR_Y + wallHeight(prob), zw])
    if (r < wallGens.length - 1) {
      const i0 = r * 2
      indices.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2)
    }
  }
  return { vertices, indices, color, opacity }
}

type StaticSceneCache = {
  surfaces: SpatialSurface[]
  lines: SpatialLine[]
}

const sceneCache = new Map<string, StaticSceneCache>()

function buildStaticWaterfall(evo: ChainEvolution, neutralEvo: ChainEvolution, compareDrift: boolean): StaticSceneCache {
  const key = `${evo.selection.toFixed(6)}|${evo.p0.toFixed(6)}|${compareDrift ? 1 : 0}`
  const hit = sceneCache.get(key)
  if (hit) return hit

  const surfaces: SpatialSurface[] = [
    buildWaterfallSurface(evo, CYAN, compareDrift ? 0.14 : 0.18),
    buildWallCurtain(evo, 0, ROSE, 0.16),
    buildWallCurtain(evo, 1, LIME, 0.16),
  ]
  if (compareDrift) {
    surfaces.push(buildWaterfallSurface(neutralEvo, VIOLET, 0.11))
  }

  const lines: SpatialLine[] = []

  // Floor coordinate grid and absorbing boundary rails (SLATE).
  const floorPt = (x: number, tau: number): Vec3 => [xToWorld(x), FLOOR_Y, tauToWorld(tau)]
  lines.push({
    points: [floorPt(0, 0), floorPt(1, 0), floorPt(1, TAU_MAX), floorPt(0, TAU_MAX), floorPt(0, 0)],
    color: SLATE,
    opacity: 0.55,
  })
  for (const xTick of [0.2, 0.4, 0.6, 0.8]) {
    lines.push({ points: [floorPt(xTick, 0), floorPt(xTick, TAU_MAX)], color: SLATE, opacity: 0.24 })
  }
  for (const tTick of [0.25, 0.5, 1.0, 1.5]) {
    lines.push({ points: [floorPt(0, tTick), floorPt(1, tTick)], color: SLATE, opacity: 0.24 })
  }
  // Wall top reference rails at P = 1.0 on x = 0 and x = 1.
  lines.push(
    { points: [toWorldWall(0, 0, 1), toWorldWall(0, TAU_MAX, 1)], color: SLATE, opacity: 0.3 },
    { points: [toWorldWall(1, 0, 1), toWorldWall(1, TAU_MAX, 1)], color: SLATE, opacity: 0.3 },
    { points: [floorPt(0, 0), toWorldWall(0, 0, 1)], color: SLATE, opacity: 0.3 },
    { points: [floorPt(1, 0), toWorldWall(1, 0, 1)], color: SLATE, opacity: 0.3 },
  )

  // Iso-time cross-section density ribs across the active waterfall (CYAN).
  for (const gen of RIB_GENS) {
    const snap = evo.snapshots[gen]
    lines.push({
      points: FREQ_INDICES.map(idx => toWorldDensity(idx / TWO_N_GRID, snap.tau, snap.density[idx], 0.008)),
      color: CYAN,
      opacity: compareDrift ? 0.46 : 0.6,
    })
  }
  for (const xStream of STREAM_FREQS) {
    const idx = Math.round(xStream * TWO_N_GRID)
    lines.push({
      points: TIME_GENS.map(gen => {
        const snap = evo.snapshots[gen]
        return toWorldDensity(idx / TWO_N_GRID, snap.tau, snap.density[idx], 0.01)
      }),
      color: CYAN,
      opacity: compareDrift ? 0.22 : 0.32,
    })
  }

  // Absorbing wall accumulation curves: extinction (ROSE) and fixation (LIME).
  const wallGens = [0, ...TIME_GENS]
  lines.push({
    points: wallGens.map(gen => toWorldWall(0, evo.snapshots[gen].tau, evo.snapshots[gen].extinctionMass, 0.015)),
    color: ROSE,
    opacity: 0.95,
  })
  lines.push({
    points: wallGens.map(gen => toWorldWall(1, evo.snapshots[gen].tau, evo.snapshots[gen].fixationMass, 0.015)),
    color: LIME,
    opacity: 0.95,
  })

  // Deterministic logistic selection curve (AMBER): elevated over the surface plus floor projection.
  const detGens = Array.from({ length: 49 }, (_, k) => Math.round((MAX_GENERATIONS * k) / 48))
  const launchPeakH = densityHeight(sampleDensityAt(evo, 1, evo.p0))
  lines.push(
    {
      points: detGens.map(gen => {
        const snap = evo.snapshots[gen]
        const h = gen === 0 ? launchPeakH : densityHeight(sampleDensityAt(evo, gen, snap.deterministicFreq))
        return [xToWorld(snap.deterministicFreq), FLOOR_Y + h + 0.14, tauToWorld(snap.tau)]
      }),
      color: AMBER,
      opacity: 0.98,
    },
    {
      points: detGens.map(gen => {
        const snap = evo.snapshots[gen]
        return [xToWorld(snap.deterministicFreq), FLOOR_Y + 0.018, tauToWorld(snap.tau)]
      }),
      color: AMBER,
      opacity: 0.35,
    },
  )

  // Stochastic ensemble mean frequency E[x(tau)] along the floor (VIOLET).
  lines.push({
    points: detGens.map(gen => {
      const snap = evo.snapshots[gen]
      return [xToWorld(snap.meanFreq), FLOOR_Y + 0.032, tauToWorld(snap.tau)]
    }),
    color: VIOLET,
    opacity: 0.9,
  })

  // In "Selection vs Drift" mode, overlay neutral drift (gamma = 0) ribs and wall curves in VIOLET.
  if (compareDrift) {
    for (const gen of NEUTRAL_RIB_GENS) {
      const snap = neutralEvo.snapshots[gen]
      lines.push({
        points: FREQ_INDICES.map(idx => toWorldDensity(idx / TWO_N_GRID, snap.tau, snap.density[idx], 0.014)),
        color: VIOLET,
        opacity: 0.58,
      })
    }
    lines.push(
      {
        points: wallGens.map(gen => toWorldWall(0, neutralEvo.snapshots[gen].tau, neutralEvo.snapshots[gen].extinctionMass, 0.024)),
        color: VIOLET,
        opacity: 0.78,
      },
      {
        points: wallGens.map(gen => toWorldWall(1, neutralEvo.snapshots[gen].tau, neutralEvo.snapshots[gen].fixationMass, 0.024)),
        color: VIOLET,
        opacity: 0.78,
      },
    )
  }

  // Launch beacon spike at (p_0, tau = 0) in WHITE.
  lines.push({
    points: [
      [xToWorld(evo.p0), FLOOR_Y, tauToWorld(0)],
      [xToWorld(evo.p0), FLOOR_Y + launchPeakH + 0.14, tauToWorld(0)],
    ],
    color: WHITE,
    opacity: 0.85,
  })

  const built: StaticSceneCache = { surfaces, lines }
  if (sceneCache.size > 48) sceneCache.clear()
  sceneCache.set(key, built)
  return built
}

export const lesson: SpatialLesson = {
  slug: 'wright-fisher-drift',
  blogSlug: 'why-most-beneficial-mutations-still-die-out',
  title: 'Kimura diffusion and allele fixation',
  description: 'Evolve an allele-frequency distribution under drift and selection and see why a +2 percent beneficial mutation still dies out 96 percent of the time.',
  category: 'biology',
  accent: LIME,
  diagram: WrightFisherDriftDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · scaled time τ = t / (2 Nₑ) from 0 to 2.0 (0 to 4 Nₑ generations)',
  defaults: { selection: 4, p0: 0.1, mode: 0 },
  controls: [
    { key: 'selection', label: 'Scaled selection 2 Nₑ s', min: -4, max: 12, step: 0.2 },
    { key: 'p0', label: 'Initial frequency p₀', min: 0.05, max: 0.8, step: 0.05 },
    {
      key: 'mode',
      label: 'View mode',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Diffusion waterfall', value: 0 },
        { label: 'Selection vs Drift', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Positive selection (2Nₑs = 4)', params: { selection: 4, p0: 0.1, mode: 0 } },
    { label: 'Pure neutral drift', params: { selection: 0, p0: 0.1, mode: 0 } },
    { label: 'Nearly neutral vs drift', params: { selection: 0.2, p0: 0.1, mode: 1 } },
    { label: 'Deleterious drift escape', params: { selection: -2, p0: 0.5, mode: 1 } },
  ],
  stops: [
    { label: 'Initial state (τ = 0)', fraction: 0 },
    { label: 'Early drift (τ = 0.25)', fraction: 0.125 },
    { label: 'Mid-diffusion (τ = 1.0)', fraction: START },
    { label: 'Near absorption (τ = 2.0)', fraction: 1 },
  ],
  legend: [
    { color: CYAN, label: 'Interior density waterfall f(x, τ) from exact Wright–Fisher steps' },
    { color: ROSE, label: 'Extinction wall mass P(0, τ) at x = 0' },
    { color: LIME, label: 'Fixation wall mass P(1, τ) at x = 1' },
    { color: AMBER, label: 'Deterministic logistic selection trajectory x_det(τ)' },
    { color: WHITE, label: 'Live time slice f(x, τ) and initial launch frequency p₀' },
    { color: VIOLET, label: 'Stochastic mean E[x(τ)] (and neutral drift reference in Selection vs Drift)' },
    { color: SLATE, label: 'Frequency–time domain grid and probability wall rails' },
  ],
  explanation: 'Allele frequency runs left to right from extinction (x = 0) to fixation (x = 1), and scaled time τ = t/(2Nₑ) flows forward from 0 to 2.0. The cyan waterfall is the exact discrete diploid Wright–Fisher probability density for 2N = 60 alleles, compressed logarithmically in height so both the narrow launch packet and the late sweeping wave stay legible. As time advances, probability drains into the rose extinction wall on the left and the lime fixation wall on the right, while the amber curve tracks the deterministic logistic trajectory that ignores drift. Switch to Selection vs Drift to overlay the pure neutral drift distribution in violet.',
  limitation: 'Exact single-locus biallelic Wright–Fisher Markov chain with additive diploid selection (w_aa = 1, w_Aa = 1 + s, w_AA = 1 + 2s), constant effective population size Nₑ, random mating, and zero recurrent mutation or migration. The 3D waterfall uses 2N = 60 alleles so discrete finite-N effects differ slightly from the continuous Kimura diffusion limit at large 2Nₑs; dominance (h ≠ 1/2), linkage hitchhiking, and demographic bottlenecks are omitted.',
  readouts(params, fraction = START) {
    const state = diffusionState({ selection: params.selection ?? 4, p0: params.p0 ?? 0.1 }, fraction)
    const { evolution, snapshot } = state
    const uK = evolution.kimuraFixationProb * 100
    const uWF = evolution.discreteFixationProb * 100
    const lossK = (1 - evolution.kimuraFixationProb) * 100
    const hRatio = evolution.initialHeterozygosity > 0
      ? (snapshot.heterozygosity / evolution.initialHeterozygosity) * 100
      : 0

    return [
      {
        label: 'Kimura fixation u(p₀) · discrete WF',
        value: `${uK.toFixed(1)}% · WF ${uWF.toFixed(1)}% (loss ${lossK.toFixed(1)}%)`,
      },
      {
        label: 'This slice τ = t/(2Nₑ) · wall masses',
        value: `τ = ${state.tau.toFixed(2)} · lost ${(snapshot.extinctionMass * 100).toFixed(1)}%, fixed ${(snapshot.fixationMass * 100).toFixed(1)}%, active ${(snapshot.polymorphicMass * 100).toFixed(1)}%`,
      },
      {
        label: 'Deterministic vs stochastic mean',
        value: `x_det ${snapshot.deterministicFreq.toFixed(3)} vs E[x] ${snapshot.meanFreq.toFixed(3)}`,
      },
      {
        label: 'Heterozygosity H(τ) · decay H/H₀',
        value: `${snapshot.heterozygosity.toFixed(3)} (${hRatio.toFixed(1)}% of H₀ = ${evolution.initialHeterozygosity.toFixed(3)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const selection = params.selection ?? 4
    const p0 = params.p0 ?? 0.1
    const compareDrift = (params.mode ?? 0) >= 0.5
    const state = diffusionState({ selection, p0 }, fraction)
    const { evolution, neutralEvolution, snapshot, neutralSnapshot } = state
    const staticScene = buildStaticWaterfall(evolution, neutralEvolution, compareDrift)

    const lines: SpatialLine[] = [...staticScene.lines]
    const points: SpatialPoint[] = []

    const zNow = tauToWorld(state.tau)

    // Launch point marker at (p_0, tau = 0).
    points.push({ position: [xToWorld(evolution.p0), FLOOR_Y + 0.04, tauToWorld(0)], color: WHITE, size: 0.068 })

    // Live time-slice floor baseline (WHITE).
    lines.push({
      points: [[xToWorld(0), FLOOR_Y + 0.012, zNow], [xToWorld(1), FLOOR_Y + 0.012, zNow]],
      color: WHITE,
      opacity: 0.42,
    })

    // Live interior probability density cross-section at current generation (WHITE).
    if (state.generation === 0) {
      const x0 = evolution.p0
      const w = 0.025
      lines.push({
        points: [
          [xToWorld(0), FLOOR_Y + 0.02, zNow],
          [xToWorld(Math.max(0, x0 - w)), FLOOR_Y + 0.02, zNow],
          [xToWorld(x0), FLOOR_Y + 1.65, zNow],
          [xToWorld(Math.min(1, x0 + w)), FLOOR_Y + 0.02, zNow],
          [xToWorld(1), FLOOR_Y + 0.02, zNow],
        ],
        color: WHITE,
        opacity: 1,
      })
      points.push({ position: [xToWorld(x0), FLOOR_Y + 1.65, zNow], color: WHITE, size: 0.082 })
    } else {
      const slicePts: Vec3[] = []
      let peakIdx = Math.round(evolution.p0 * TWO_N_GRID)
      let peakDensity = -1
      for (let i = 0; i <= TWO_N_GRID; i++) {
        const d = snapshot.density[i]
        slicePts.push(toWorldDensity(i / TWO_N_GRID, state.tau, d, 0.026))
        if (i > 0 && i < TWO_N_GRID && d > peakDensity) {
          peakDensity = d
          peakIdx = i
        }
      }
      lines.push({ points: slicePts, color: WHITE, opacity: 1 })
      points.push({
        position: toWorldDensity(peakIdx / TWO_N_GRID, state.tau, Math.max(0, peakDensity), 0.032),
        color: WHITE,
        size: 0.078,
      })
    }

    // Neutral live time-slice overlay in Selection vs Drift mode (VIOLET).
    if (compareDrift && state.generation > 0) {
      lines.push({
        points: FREQ_INDICES.map(idx => toWorldDensity(idx / TWO_N_GRID, state.tau, neutralSnapshot.density[idx], 0.03)),
        color: VIOLET,
        opacity: 0.95,
      })
    }

    // Live absorbing wall stems and beads (ROSE extinction, LIME fixation).
    const extTop = toWorldWall(0, state.tau, snapshot.extinctionMass, 0.02)
    const fixTop = toWorldWall(1, state.tau, snapshot.fixationMass, 0.02)
    lines.push(
      { points: [[xToWorld(0), FLOOR_Y, zNow], extTop], color: ROSE, opacity: 0.95 },
      { points: [[xToWorld(1), FLOOR_Y, zNow], fixTop], color: LIME, opacity: 0.95 },
    )
    points.push(
      { position: extTop, color: ROSE, size: 0.088 },
      { position: fixTop, color: LIME, size: 0.088 },
    )

    // Live deterministic trajectory bead + stem (AMBER).
    const detX = snapshot.deterministicFreq
    const detH = state.generation === 0
      ? densityHeight(sampleDensityAt(evolution, 1, evolution.p0))
      : densityHeight(sampleDensityAt(evolution, state.generation, detX))
    const detPos: Vec3 = [xToWorld(detX), FLOOR_Y + detH + 0.14, zNow]
    lines.push({ points: [[xToWorld(detX), FLOOR_Y + 0.015, zNow], detPos], color: AMBER, opacity: 0.72 })
    points.push({ position: detPos, color: AMBER, size: 0.09 })

    // Live stochastic mean bead (VIOLET).
    points.push({ position: [xToWorld(snapshot.meanFreq), FLOOR_Y + 0.045, zNow], color: VIOLET, size: 0.082 })

    return {
      lines,
      surfaces: staticScene.surfaces,
      points,
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'selection-drift-waterfall', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'nearly-neutral-comparison', kind: 'scene', params: { selection: 0.2, p0: 0.1, mode: 1 }, fraction: START, view: 'perspective' },
  { name: 'kimura-haldane-plate', kind: 'plate', fraction: START },
]
