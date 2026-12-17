import { RopeRotaryEmbeddingsDiagram } from '../../../../components/lab/spatial/diagrams/rope-rotary-embeddings'
import { arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  ENTRY_FRACTION,
  TAU,
  ropeState,
} from '../models/rope-rotary-embeddings'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#4ee2d4'
const VIOLET = '#b392ff'
const WHITE = '#eef6ff'
const ROSE = '#ff6e96'
const GREY = '#8a95ad'

const BAND_COLORS = [AMBER, CYAN, VIOLET] as const

/** Concentric cylinder geometry along the token axis (x) and coaxial phase-clock end-cap. */
export const TUBE_LEFT = -2.85
export const TUBE_RIGHT = 0.85
export const CAP_X = 2.4
export const BAND_RADII = [0.54, 1.04, 1.54] as const
export const SLICE_RADIUS = 1.62

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

function formatCompact(value: number): string {
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (value >= 1e5) return `${(value / 1e3).toFixed(0)}k`
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`
  return value.toFixed(0)
}

function formatPos(value: number): string {
  return Math.abs(value - Math.round(value)) < 1e-6 ? `${Math.round(value)}` : value.toFixed(1)
}

/** Ring in the (y, z) complex plane at world coordinate x. */
function complexRing(x: number, radius: number, segments = 40): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = (TAU * i) / segments
    return [x, radius * Math.cos(a), radius * Math.sin(a)]
  })
}

/** Translucent circular disc in the (y, z) plane at world coordinate x. */
function complexDisc(x: number, radius: number, color: string, opacity: number, segments = 28): SpatialSurface {
  const vertices: Vec3[] = [[x, 0, 0]]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const a = (TAU * i) / segments
    vertices.push([x, radius * Math.cos(a), radius * Math.sin(a)])
    indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  }
  return { vertices, indices, color, opacity }
}

/** Translucent open cylinder along x ∈ [x0, x1] of radius r. */
function openCylinder(x0: number, x1: number, radius: number, color: string, opacity: number, segments = 24): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const a = (TAU * i) / segments
    const y = radius * Math.cos(a)
    const z = radius * Math.sin(a)
    vertices.push([x0, y, z], [x1, y, z])
    const a0 = 2 * i
    const b0 = 2 * i + 1
    const a1 = 2 * ((i + 1) % segments)
    const b1 = a1 + 1
    indices.push(a0, b0, a1, a1, b0, b1)
  }
  return { vertices, indices, color, opacity }
}

/** Translucent annular sector wedge on the coaxial end-cap spanning sweepAngle from startAngle. */
function phaseWedge(
  x: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  sweepAngle: number,
  color: string,
  opacity: number,
): SpatialSurface {
  const segs = Math.max(3, Math.ceil((Math.abs(sweepAngle) / Math.PI) * 16))
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (sweepAngle * i) / segs
    const c = Math.cos(a)
    const s = Math.sin(a)
    vertices.push([x, rInner * c, rInner * s], [x, rOuter * c, rOuter * s])
    if (i < segs) {
      const k = 2 * i
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Sample a RoPE band helix over token range [t0, t1]. */
function sampleHelix(
  t0: number,
  t1: number,
  radius: number,
  theta: number,
  tokenToX: (t: number) => number,
  minSamples = 20,
  maxSamples = 320,
): Vec3[] {
  const span = Math.max(0, t1 - t0)
  const count = Math.max(minSamples, Math.min(maxSamples, Math.ceil(span * theta * 7)))
  const pts: Vec3[] = []
  for (let i = 0; i <= count; i++) {
    const t = t0 + (span * i) / count
    const angle = t * theta
    pts.push([tokenToX(t), radius * Math.cos(angle), radius * Math.sin(angle)])
  }
  return pts
}

export const lesson: SpatialLesson = {
  slug: 'rope-rotary-embeddings',
  blogSlug: 'why-rotating-pairs-of-numbers-teaches-a-transformer-distance',
  title: 'Rotary position embeddings (RoPE)',
  category: 'ai',
  description:
    'Rotate query and key feature pairs at geometric frequencies and verify that attention logits depend only on relative token distance.',
  accent: '#7c5cff',
  diagram: RopeRotaryEmbeddingsDiagram,
  cameraDistance: 8.8,
  inspectionStart: ENTRY_FRACTION,
  timelineLabel: 'Animation timeline · live global token shift m → m + Δ (0 to 64 tokens)',
  defaults: { delta: 16, logBase: 4.0, shift: 0 },
  controls: [
    { key: 'delta', label: 'Relative distance Δ = n − m', min: 0, max: 128, step: 1, unit: 'tokens' },
    { key: 'logBase', label: 'RoPE base log₁₀(b)', min: 2.5, max: 6.0, step: 0.001 },
    { key: 'shift', label: 'Global token shift s', min: 0, max: 64, step: 1, unit: 'tokens' },
  ],
  presets: [
    { label: 'Standard RoPE (b = 10k)', params: { delta: 16, logBase: 4.0, shift: 0 } },
    { label: 'Coincident tokens (Δ = 0)', params: { delta: 0, logBase: 4.0, shift: 0 } },
    { label: 'Long-context ABF (b = 500k)', params: { delta: 128, logBase: 5.699, shift: 0 } },
    { label: 'Small-base aliasing (b = 316)', params: { delta: 128, logBase: 2.5, shift: 32 } },
  ],
  stops: [
    { label: 'Origin (m = s)', fraction: 0 },
    { label: 'Shifted +16 tok', fraction: ENTRY_FRACTION },
    { label: 'Shifted +32 tok', fraction: 0.5 },
    { label: 'Shifted +64 tok', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Fast band i = 0 (θ₀ = 1 rad/tok, λ₀ = 6.28 tok, inner cylinder)' },
    { color: CYAN, label: 'Mid band i = 10 (middle cylinder)' },
    { color: VIOLET, label: 'Slow band i = 24 (outer cylinder)' },
    { color: WHITE, label: 'Query slice at token m and rotated vectors R_m q' },
    { color: ROSE, label: 'Key slice at token n = m + Δ and rotated vectors R_n k' },
    { color: GREY, label: 'Concentric frequency cylinders, token axis and end-cap grid' },
  ],
  explanation:
    'Three coaxial frequency cylinders run along the token axis, showing pair i = 0 (amber, inner), pair i = 10 (cyan, middle) and pair i = 24 (violet, outer) of a 64-dimensional attention head. The white slice marks the rotated query R_m q at token m, the rose slice marks the rotated key R_n k at n = m + Δ, and each helix glows between m and n. On the right, the coaxial end-cap projects all three pairs onto one complex plane with shaded wedges showing their exact relative angles Δθᵢ. Press Play or drag Global token shift s: the helices corkscrew and every vector spins at its own geometric rate, yet all three wedges stay rigidly locked and the full 32-pair kernel K(Δ) stays constant to better than 1e−13.',
  limitation:
    'The Lab computes exact Su et al. (2021) rotations for a single 64-dimensional head (32 pairs) and plots the aligned-pair kernel K(Δ) where every complex pair starts at (1, 0). Real transformer attention combines learned content vectors q and k whose pair amplitudes and phases vary by token, then applies softmax normalisation and causal masking across all heads. Only three representative bands (i = 0, 10, 24) are drawn in 3D, while K(Δ), the Abel envelope and the shift-invariance check sum all 32 pairs. Long-context base scaling (ABF / NTK-aware) is shown without YaRN attention-temperature rescaling or fine-tuning.',
  readouts(params, fraction = ENTRY_FRACTION) {
    const state = ropeState({ delta: params.delta, logBase: params.logBase, shift: params.shift }, fraction)
    const errText = state.invarianceError < 1e-13 ? 'drift < 1e−13' : `drift ${state.invarianceError.toExponential(1)}`
    return [
      {
        label: 'Relative kernel K(Δ) · shift invariance',
        value: `${signed(state.kernel, 4)} (${errText})`,
      },
      {
        label: 'Abel decay envelope (active vs b = 10k)',
        value: `${state.abel.normalized.toFixed(4)} vs ${state.refAbel.normalized.toFixed(4)}`,
      },
      {
        label: 'Token positions m → n (additive PE drift)',
        value: `${formatPos(state.queryPos)} → ${formatPos(state.keyPos)} (Δ = ${state.delta} tok · add. ${signed(state.additiveDrift, 3)})`,
      },
      {
        label: 'Wavelength span λ₀ to λ₃₁ (base b)',
        value: `${state.fastestWavelength.toFixed(2)} to ${formatCompact(state.slowestWavelength)} tok (b = ${formatCompact(state.base)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = ropeState({ delta: params.delta, logBase: params.logBase, shift: params.shift }, fraction)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const padLeft = 6
    const spanRight = Math.max(24, state.delta + 6)
    const tLeft = state.queryPos - padLeft
    const tRight = state.queryPos + spanRight
    const tSpan = tRight - tLeft
    const tokenToX = (t: number) => TUBE_LEFT + ((t - tLeft) / tSpan) * (TUBE_RIGHT - TUBE_LEFT)

    const xQuery = tokenToX(state.queryPos)
    const xKey = tokenToX(state.keyPos)

    // 1. Token centre axis, scrolling integer token ticks, and concentric cylinder guides.
    lines.push({ points: [[TUBE_LEFT - 0.08, 0, 0], [CAP_X, 0, 0]], color: GREY, opacity: 0.45 })
    const tickStride = tSpan > 80 ? 16 : 8
    const firstTick = Math.ceil(tLeft / tickStride) * tickStride
    for (let t = firstTick; t <= tRight; t += tickStride) {
      const xt = tokenToX(t)
      lines.push({ points: [[xt, -0.09, 0], [xt, 0.09, 0]], color: GREY, opacity: 0.48 })
    }

    surfaces.push(openCylinder(TUBE_LEFT, TUBE_RIGHT, BAND_RADII[2], GREY, 0.045, 24))
    for (let slot = 0; slot < 3; slot++) {
      const r = BAND_RADII[slot]
      lines.push({ points: complexRing(TUBE_LEFT, r, 36), color: GREY, opacity: 0.28 })
      lines.push({ points: complexRing(TUBE_RIGHT, r, 36), color: GREY, opacity: 0.28 })
      for (let g = 0; g < 4; g++) {
        const a = (TAU * g) / 4
        const y = r * Math.cos(a)
        const z = r * Math.sin(a)
        lines.push({ points: [[TUBE_LEFT, y, z], [TUBE_RIGHT, y, z]], color: GREY, opacity: 0.14 })
      }
    }

    // 2. Three concentric multi-frequency RoPE helices, brighter along the active span [m, n].
    for (let slot = 0; slot < 3; slot++) {
      const band = state.bands[slot]
      const r = BAND_RADII[slot]
      const color = BAND_COLORS[slot]
      if (state.delta > 0) {
        lines.push({ points: sampleHelix(tLeft, state.queryPos, r, band.theta, tokenToX, 12, 80), color, opacity: 0.36 })
        lines.push({ points: sampleHelix(state.queryPos, state.keyPos, r, band.theta, tokenToX, 24, 300), color, opacity: 1 })
        lines.push({ points: sampleHelix(state.keyPos, tRight, r, band.theta, tokenToX, 12, 80), color, opacity: 0.36 })
      } else {
        lines.push({ points: sampleHelix(tLeft, tRight, r, band.theta, tokenToX, 32, 240), color, opacity: 0.72 })
      }
    }

    // 3. Query slice (m, WHITE) and Key slice (n = m + Δ, ROSE) with rotated vectors R_m q and R_n k.
    surfaces.push(complexDisc(xQuery, SLICE_RADIUS, WHITE, 0.065, 28))
    lines.push({ points: complexRing(xQuery, SLICE_RADIUS, 44), color: WHITE, opacity: 0.72 })
    if (state.delta > 0) {
      surfaces.push(complexDisc(xKey, SLICE_RADIUS, ROSE, 0.065, 28))
      lines.push({ points: complexRing(xKey, SLICE_RADIUS, 44), color: ROSE, opacity: 0.78 })
    } else {
      lines.push({ points: complexRing(xKey, SLICE_RADIUS - 0.05, 44), color: ROSE, opacity: 0.85 })
    }

    for (let slot = 0; slot < 3; slot++) {
      const band = state.bands[slot]
      const r = BAND_RADII[slot]
      const qTip: Vec3 = [xQuery, r * Math.cos(band.queryAngle), r * Math.sin(band.queryAngle)]
      const kTip: Vec3 = [xKey, r * Math.cos(band.keyAngle), r * Math.sin(band.keyAngle)]

      for (const seg of arrow([xQuery, 0, 0], qTip, WHITE)) lines.push({ ...seg, opacity: 0.94 })
      points.push({ position: qTip, color: WHITE, size: state.delta === 0 ? 0.072 : 0.062 })

      for (const seg of arrow([xKey, 0, 0], kTip, ROSE)) lines.push({ ...seg, opacity: 0.96 })
      points.push({ position: kTip, color: ROSE, size: 0.058 })
    }

    // 4. Coaxial relative-phase end-cap at x = CAP_X: spins as rigid wedges under global shift s.
    surfaces.push(complexDisc(CAP_X, SLICE_RADIUS, GREY, 0.075, 32))
    lines.push({ points: complexRing(CAP_X, SLICE_RADIUS, 44), color: GREY, opacity: 0.5 })
    lines.push({ points: [[CAP_X, -SLICE_RADIUS, 0], [CAP_X, SLICE_RADIUS, 0]], color: GREY, opacity: 0.34 })
    lines.push({ points: [[CAP_X, 0, -SLICE_RADIUS], [CAP_X, 0, SLICE_RADIUS]], color: GREY, opacity: 0.34 })

    for (let slot = 0; slot < 3; slot++) {
      const band = state.bands[slot]
      const r = BAND_RADII[slot]
      const color = BAND_COLORS[slot]
      lines.push({ points: complexRing(CAP_X, r, 40), color, opacity: 0.45 })

      if (Math.abs(band.wrappedRelAngle) > 0.005) {
        surfaces.push(phaseWedge(CAP_X, Math.max(0.14, r - 0.16), r, band.queryAngle, band.wrappedRelAngle, color, 0.28))
        const arcSegs = Math.max(6, Math.ceil((Math.abs(band.wrappedRelAngle) / Math.PI) * 20))
        const arcPts: Vec3[] = Array.from({ length: arcSegs + 1 }, (_, i) => {
          const a = band.queryAngle + (band.wrappedRelAngle * i) / arcSegs
          return [CAP_X, r * Math.cos(a), r * Math.sin(a)]
        })
        lines.push({ points: arcPts, color, opacity: 1 })
      }

      const capQ: Vec3 = [CAP_X, r * Math.cos(band.queryAngle), r * Math.sin(band.queryAngle)]
      const capK: Vec3 = [CAP_X, r * Math.cos(band.keyAngle), r * Math.sin(band.keyAngle)]
      lines.push({ points: [[CAP_X, 0, 0], capQ], color: WHITE, opacity: 0.9 })
      points.push({ position: capQ, color: WHITE, size: state.delta === 0 ? 0.068 : 0.054 })
      lines.push({ points: [[CAP_X, 0, 0], capK], color: ROSE, opacity: 0.96 })
      points.push({ position: capK, color: ROSE, size: 0.054 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'multi-frequency-helices', kind: 'scene', fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'long-context-abf', kind: 'scene', params: { delta: 128, logBase: 5.699, shift: 0 }, fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'kernel-and-phase-clocks', kind: 'plate', params: { delta: 128, logBase: 5.699, shift: 0 }, fraction: ENTRY_FRACTION },
]
