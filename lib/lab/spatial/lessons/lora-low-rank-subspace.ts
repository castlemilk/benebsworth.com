import {
  LoraLowRankSubspaceDiagram,
  formatParamPct,
  formatReduction,
} from '../../../../components/lab/spatial/diagrams/lora-low-rank-subspace'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  ALPHA_DEFAULT,
  ALPHA_MAX,
  ALPHA_MIN,
  INSPECTION_FRACTION,
  LLM_MAX_RANK,
  RANK_3D_DEFAULT,
  RANK_LLM_DEFAULT,
  U_BASIS,
  evaluateInput,
  fromUBasis,
  loraState,
  norm3,
  probeCoeffs,
  scale3,
  type ProbeSample,
  type Rank3D,
} from '../models/lora-low-rank-subspace'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#7c5cff'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const SKY = '#7dd3fc'
const ROSE = '#ff9ec4'
const GREY = '#9199ae'

/** World units per model unit. Since σ₁ = 1, every ellipsoid and sphere vertex stays within ±2.45. */
export const WORLD_SCALE = 2.45
const ORIGIN: Vec3 = [0, 0, 0]

/** Uniform isotropic scaling from model output space ℝ³ to world space (det = WORLD_SCALE³ > 0). */
export const toWorld = (p: Vec3): Vec3 => [p[0] * WORLD_SCALE, p[1] * WORLD_SCALE, p[2] * WORLD_SCALE]

/** Static unit-sphere S² reference rings (radius σ₁ = 1) so contraction along u₂, u₃ reads visually. */
const UNIT_SPHERE_RINGS: SpatialLine[] = (() => {
  const ring = (fn: (a: number) => Vec3, n = 64): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => fn((TAU * i) / n))
  return [
    { points: ring(a => [WORLD_SCALE * Math.cos(a), 0, WORLD_SCALE * Math.sin(a)]), color: GREY, opacity: 0.28 },
    { points: ring(a => [WORLD_SCALE * Math.cos(a), WORLD_SCALE * Math.sin(a), 0]), color: GREY, opacity: 0.2 },
    { points: ring(a => [0, WORLD_SCALE * Math.sin(a), WORLD_SCALE * Math.cos(a)]), color: GREY, opacity: 0.2 },
  ]
})()

/** Ellipsoid point in world coordinates from spherical angles (theta from u₃ pole, phi in u₁–u₂ plane). */
function ellipsoidPoint(sigmas: Vec3, theta: number, phi: number): Vec3 {
  const sinT = Math.sin(theta)
  return toWorld(fromUBasis([
    sigmas[0] * sinT * Math.cos(phi),
    sigmas[1] * sinT * Math.sin(phi),
    sigmas[2] * Math.cos(theta),
  ]))
}

/** Smooth triangulated ellipsoid surface ΔW(S²) with nTheta × nPhi grid (2·nTheta·nPhi triangles). */
function ellipsoidSurface(sigmas: Vec3, color: string, opacity: number, nTheta = 16, nPhi = 28): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= nTheta; i++) {
    const theta = (Math.PI * i) / nTheta
    for (let j = 0; j < nPhi; j++) {
      const phi = (TAU * j) / nPhi
      vertices.push(ellipsoidPoint(sigmas, theta, phi))
    }
  }
  for (let i = 0; i < nTheta; i++) {
    for (let j = 0; j < nPhi; j++) {
      const nextJ = (j + 1) % nPhi
      const a = i * nPhi + j
      const b = i * nPhi + nextJ
      const c = (i + 1) * nPhi + j
      const d = (i + 1) * nPhi + nextJ
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Three principal great ellipses and two ±45° parallels of the ellipsoid ΔW(S²). */
function ellipsoidWireframe(sigmas: Vec3, color: string, majorOpacity: number, minorOpacity: number): SpatialLine[] {
  const n = 56
  const loop = (fn: (t: number) => Vec3): Vec3[] => Array.from({ length: n + 1 }, (_, i) => fn((TAU * i) / n))
  const e12 = loop(t => toWorld(fromUBasis([sigmas[0] * Math.cos(t), sigmas[1] * Math.sin(t), 0])))
  const e13 = loop(t => toWorld(fromUBasis([sigmas[0] * Math.cos(t), 0, sigmas[2] * Math.sin(t)])))
  const e23 = loop(t => toWorld(fromUBasis([0, sigmas[1] * Math.cos(t), sigmas[2] * Math.sin(t)])))
  const lat = Math.SQRT1_2
  const north = loop(t => toWorld(fromUBasis([sigmas[0] * lat * Math.cos(t), sigmas[1] * lat * Math.sin(t), sigmas[2] * lat])))
  const south = loop(t => toWorld(fromUBasis([sigmas[0] * lat * Math.cos(t), sigmas[1] * lat * Math.sin(t), -sigmas[2] * lat])))
  return [
    { points: e12, color, opacity: majorOpacity },
    { points: e13, color, opacity: majorOpacity },
    { points: e23, color, opacity: majorOpacity },
    { points: north, color, opacity: minorOpacity },
    { points: south, color, opacity: minorOpacity },
  ]
}

/** Filled flat elliptical disc W₂(S²) = span(u₁, u₂) ∩ ΔW(S²) with glowing rim and internal ribs. */
function ellipticalDisc(sigmas: Vec3): { surface: SpatialSurface; lines: SpatialLine[] } {
  const segments = 48
  const rim: Vec3[] = []
  const inner: Vec3[] = []
  for (let i = 0; i < segments; i++) {
    const t = (TAU * i) / segments
    const c = Math.cos(t)
    const s = Math.sin(t)
    rim.push(toWorld(fromUBasis([sigmas[0] * c, sigmas[1] * s, 0])))
    inner.push(toWorld(fromUBasis([0.55 * sigmas[0] * c, 0.55 * sigmas[1] * s, 0])))
  }
  const indices: number[] = []
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  const u1Pos = toWorld(scale3(U_BASIS[0], sigmas[0]))
  const u1Neg = toWorld(scale3(U_BASIS[0], -sigmas[0]))
  const u2Pos = toWorld(scale3(U_BASIS[1], sigmas[1]))
  const u2Neg = toWorld(scale3(U_BASIS[1], -sigmas[1]))
  return {
    surface: { vertices: [ORIGIN, ...rim], indices, color: VIOLET, opacity: 0.25 },
    lines: [
      { points: [...rim, rim[0]], color: VIOLET, opacity: 0.98 },
      { points: [...inner, inner[0]], color: VIOLET, opacity: 0.42 },
      { points: [u1Neg, u1Pos], color: VIOLET, opacity: 0.4 },
      { points: [u2Neg, u2Pos], color: VIOLET, opacity: 0.4 },
    ],
  }
}

/** Right-angle square marker at `foot` between the subspace direction `along` and orthogonal `res`. */
function rightAngleCorner(foot: Vec3, along: Vec3, res: Vec3, size: number, color: string): SpatialLine | undefined {
  const lenA = norm3(along)
  const lenR = norm3(res)
  if (lenA < 1e-4 || lenR < 1e-4) return undefined
  const s = Math.min(size, lenA * 0.45, lenR * 0.45)
  const ua = scale3(along, -s / lenA)
  const ur = scale3(res, s / lenR)
  const p1: Vec3 = [foot[0] + ua[0], foot[1] + ua[1], foot[2] + ua[2]]
  const p2: Vec3 = [p1[0] + ur[0], p1[1] + ur[1], p1[2] + ur[2]]
  const p3: Vec3 = [foot[0] + ur[0], foot[1] + ur[1], foot[2] + ur[2]]
  return { points: [p1, p2, p3], color, opacity: 0.95 }
}

function describeProbe(probe: ProbeSample, rank3d: Rank3D, spectralError3d: number): string {
  if (rank3d === 3) return 'full rank · zero gap'
  if (probe.stopKind === 'v1') return 'along v₁ · zero gap'
  if (probe.stopKind === 'v2') return rank3d === 1 ? 'along v₂ · attains σ₂' : 'along v₂ · inside disc'
  if (probe.stopKind === 'rms') return `equal-mix RMS · σ${rank3d === 1 ? '₂' : '₃'} = ${spectralError3d.toFixed(3)}`
  if (probe.stopKind === 'v3') return rank3d === 2 ? 'along v₃ · attains σ₃' : 'along v₃ · σ₃ component'
  return `sweeping S² · bound ${spectralError3d.toFixed(3)}`
}

export const lesson: SpatialLesson = {
  slug: 'lora-low-rank-subspace',
  blogSlug: 'why-fine-tuning-a-billion-weights-lives-in-a-flat-subspace',
  title: 'Low-rank adaptation and Eckart-Young error',
  category: 'ai',
  description: 'Compress a weight update into rank-r matrices B A and measure exact Eckart-Young spectral energy capture against parameter savings.',
  accent: VIOLET,
  diagram: LoraLowRankSubspaceDiagram,
  cameraDistance: 7.4,
  inspectionStart: INSPECTION_FRACTION,
  timelineLabel: 'Animation timeline · unit input probe x on S² from v₁ through v₂ and equal-mix RMS to v₃',
  defaults: { alpha: ALPHA_DEFAULT, rank3d: RANK_3D_DEFAULT, rankLlm: RANK_LLM_DEFAULT },
  controls: [
    { key: 'alpha', label: 'Spectral decay exponent α', min: ALPHA_MIN, max: ALPHA_MAX, step: 0.1 },
    {
      key: 'rank3d',
      label: '3D LoRA rank r',
      min: 1,
      max: 3,
      step: 1,
      choices: [
        { label: 'Rank 1 (line)', value: 1 },
        { label: 'Rank 2 (disc)', value: 2 },
        { label: 'Full rank 3', value: 3 },
      ],
    },
    { key: 'rankLlm', label: 'LLM layer rank r (d = 4096)', min: 1, max: LLM_MAX_RANK, step: 1 },
  ],
  presets: [
    { label: 'Task update (α = 1.1, r = 8)', params: { alpha: 1.1, rank3d: 2, rankLlm: 8 } },
    { label: 'Steep narrow task (α = 2.0, r = 2)', params: { alpha: 2.0, rank3d: 1, rankLlm: 2 } },
    { label: 'Flat spectrum failure (α = 0.3, r = 8)', params: { alpha: 0.3, rank3d: 2, rankLlm: 8 } },
    { label: 'Full rank 3 (zero 3D error)', params: { alpha: 1.1, rank3d: 3, rankLlm: 64 } },
  ],
  stops: [
    { label: 'Input along v₁ (zero gap)', fraction: 0 },
    { label: 'Input along v₂ (rank-1 gap)', fraction: 0.35 },
    { label: 'Equal-mix RMS probe', fraction: INSPECTION_FRACTION },
    { label: 'Worst-case input v₃ (σ₃ gap)', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: 'Rank-r LoRA image Wᵣ(S²) = (BA)(S²) and projected foot points' },
    { color: CYAN, label: 'Retained singular axes σ₁u₁…σᵣuᵣ kept inside the subspace' },
    { color: AMBER, label: 'Discarded singular axes σₖuₖ (k > r), setting spectral gap σᵣ₊₁' },
    { color: SKY, label: 'Full-rank update ellipsoid ΔW(S²), probe output, and sphere samples' },
    { color: ROSE, label: 'Orthogonal Eckart-Young residuals e = (ΔW − Wᵣ)x' },
    { color: GREY, label: 'Unit sphere S² reference rings (radius σ₁ = 1)' },
  ],
  explanation: 'A full weight update ΔW maps the grey unit sphere S² onto the sky-blue ellipsoid ΔW(S²) with semi-axes σ₁ = 1, σ₂ = 2⁻ᵅ, and σ₃ = 3⁻ᵅ along the orthogonal output axes u₁, u₂, u₃. Factoring ΔW into a rank-r LoRA product BA collapses the ellipsoid onto the glowing violet subspace Wᵣ(S²): a 1D line for rank 1, a flat 2D elliptical disc for rank 2, or the complete shell for rank 3. Each orbiting sample point drops a rose residual segment perpendicularly onto Wᵣ(S²). By the Eckart-Young-Mirsky theorem, no rank-r matrix can shorten the worst residual below the longest amber axis σᵣ₊₁ or cut the squared sum below ∑_{k>r} σₖ². Raise α toward 2.0 to flatten the ellipsoid into the disc; lower α to 0.3 to swell it into a near-sphere that defeats low-rank compression.',
  limitation: 'Models a single power-law spectrum σₖ = k⁻ᵅ across both the 3×3 geometric update and a 4096×4096 transformer projection layer. Real fine-tuning spectra can exhibit bulk noise floors, layer-specific decay rates, and input-covariance weighting (activation-aware SVD) rather than isotropic unit-sphere inputs. LoRA gradient dynamics, optimiser state memory, and Hu et al.’s α/r step-size scaling are discussed in the companion essay rather than simulated step by step.',
  readouts(params, fraction = INSPECTION_FRACTION) {
    const state = loraState(
      { alpha: params.alpha, rank3d: params.rank3d, rankLlm: params.rankLlm },
      fraction,
    )
    const { llm, probe, rank3d, rankLlm } = state
    return [
      {
        label: `3D rank-${rank3d} Eckart-Young error (‖·‖₂ · ‖·‖_F)`,
        value: `${state.spectralError3d.toFixed(3)} · ${state.frobeniusError3d.toFixed(3)} (${(state.energy3d * 100).toFixed(1)}% energy)`,
      },
      {
        label: 'LLM energy captured E(r) · 95% rank (d = 4096)',
        value: `${(llm.energyCaptured * 100).toFixed(2)}% at r = ${rankLlm} (r₉₅ = ${llm.rank95.toLocaleString('en-US')})`,
      },
      {
        label: 'Trainable weights BA vs full 4096×4096',
        value: `${llm.trainableParams.toLocaleString('en-US')} / 16.78M (${formatParamPct(llm.paramFraction)} · ${formatReduction(llm.compressionRatio)} fewer)`,
      },
      {
        label: 'This frame · probe residual ‖(ΔW−Wᵣ)x‖₂',
        value: `${probe.residualNorm.toFixed(3)} (${describeProbe(probe, rank3d, state.spectralError3d)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.max(0, Math.min(1, phase / TAU))
    const state = loraState(
      { alpha: params.alpha, rank3d: params.rank3d, rankLlm: params.rankLlm },
      fraction,
    )
    const { sigmas3d, rank3d, probe, samples } = state

    const lines: SpatialLine[] = [...UNIT_SPHERE_RINGS]
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Translucent full-rank update ellipsoid ΔW(S²) and its principal wireframe ribs.
    if (rank3d < 3) {
      surfaces.push(ellipsoidSurface(sigmas3d, SKY, 0.11))
      lines.push(...ellipsoidWireframe(sigmas3d, SKY, 0.44, 0.22))
    } else {
      lines.push(...ellipsoidWireframe(sigmas3d, SKY, 0.25, 0.14))
    }

    // 2. Glowing rank-r LoRA subspace image W_r(S²) = (B A)(S²).
    if (rank3d === 1) {
      const pPos = toWorld(scale3(U_BASIS[0], sigmas3d[0]))
      const pNeg = toWorld(scale3(U_BASIS[0], -sigmas3d[0]))
      lines.push({ points: [pNeg, pPos], color: VIOLET, opacity: 1 })
      points.push({ position: pPos, color: VIOLET, size: 0.068 }, { position: pNeg, color: VIOLET, size: 0.068 })
    } else if (rank3d === 2) {
      const disc = ellipticalDisc(sigmas3d)
      surfaces.push(disc.surface)
      lines.push(...disc.lines)
    } else {
      surfaces.push(ellipsoidSurface(sigmas3d, VIOLET, 0.2))
      lines.push(...ellipsoidWireframe(sigmas3d, VIOLET, 0.85, 0.42))
    }

    // 3. Principal singular axes σ₁u₁, σ₂u₂, σ₃u₃ (cyan when retained k ≤ r, amber when dropped k > r).
    for (let k = 0; k < 3; k++) {
      const axisColor = k < rank3d ? CYAN : AMBER
      const posTip = toWorld(scale3(U_BASIS[k], sigmas3d[k]))
      const negTip = toWorld(scale3(U_BASIS[k], -sigmas3d[k]))
      lines.push(...arrow(ORIGIN, posTip, axisColor))
      lines.push({ points: [ORIGIN, negTip], color: axisColor, opacity: 0.34 })
      points.push({ position: posTip, color: axisColor, size: 0.054 })
    }

    // 4. Orbiting input-sphere sample outputs on ΔW(S²), LoRA foot points, and orthogonal rose residuals.
    for (const sample of samples) {
      const fullW = toWorld(sample.fullOutput)
      const loraW = toWorld(sample.loraOutput)
      points.push({ position: fullW, color: SKY, size: 0.038 })
      points.push({ position: loraW, color: VIOLET, size: 0.032 })
      if (sample.residualNorm > 1e-6) {
        lines.push({ points: [loraW, fullW], color: ROSE, opacity: 0.78 })
      }
    }

    // 5. Probe path on ΔW(S²) and its LoRA shadow curve on W_r(S²), plus active probe vector and corner square.
    const pathSteps = 44
    const fullTrail: Vec3[] = []
    const loraTrail: Vec3[] = []
    for (let i = 0; i <= pathSteps; i++) {
      const { coeffs } = probeCoeffs(i / pathSteps)
      const pt = evaluateInput(coeffs, sigmas3d, rank3d)
      fullTrail.push(toWorld(pt.fullOutput))
      loraTrail.push(toWorld(pt.loraOutput))
    }
    lines.push({ points: fullTrail, color: SKY, opacity: 0.65 })
    lines.push({ points: loraTrail, color: VIOLET, opacity: 0.72 })

    const probeFullW = toWorld(probe.fullOutput)
    const probeLoraW = toWorld(probe.loraOutput)
    const probeResW = toWorld(probe.residual)
    lines.push(...arrow(ORIGIN, probeFullW, SKY))
    points.push({ position: probeFullW, color: SKY, size: 0.078 })
    points.push({ position: probeLoraW, color: VIOLET, size: 0.064 })

    if (probe.residualNorm > 1e-6) {
      lines.push({ points: [probeLoraW, probeFullW], color: ROSE, opacity: 1 })
      const corner = rightAngleCorner(probeLoraW, probeLoraW, probeResW, 0.22, ROSE)
      if (corner) lines.push(corner)
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'lora-flat-subspace', kind: 'scene', params: { alpha: 1.1, rank3d: 2, rankLlm: 8 }, fraction: INSPECTION_FRACTION, view: 'perspective' },
  { name: 'flat-spectrum-failure', kind: 'scene', params: { alpha: 0.3, rank3d: 2, rankLlm: 8 }, fraction: INSPECTION_FRACTION, view: 'perspective' },
  { name: 'spectral-energy-plate', kind: 'plate', params: { alpha: 1.1, rank3d: 2, rankLlm: 8 }, fraction: INSPECTION_FRACTION },
]
