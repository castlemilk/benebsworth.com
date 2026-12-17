import { SoftmaxTemperatureSimplexDiagram } from '../../../../components/lab/spatial/diagrams/softmax-temperature-simplex'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  CENTROID, SIMPLEX_NORMAL, freeEnergyTangentGradient, getStaticIsoEntropyContours,
  isoEntropyContours, isoScoreChord, simplexState,
} from '../models/softmax-temperature-simplex'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff85b3'
const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

export const WORLD_SCALE = 3.05
const START = 0.5
const TURN = (32 * Math.PI) / 180
const COS = Math.cos(TURN)
const SIN = Math.sin(TURN)

/**
 * Proper similarity mapping probability coordinates (p₁, p₂, p₃) → world (x, y, z):
 * centres the uniform centroid (⅓, ⅓, ⅓) at the origin, puts winning corner e₁ = (1, 0, 0) at the
 * top (+y) apex via the cyclic permutation (p₃, p₁, p₂) (det = +1), and turns 32° around +y so
 * both the simplex triangle and the piercing (1, 1, 1) shift-invariance ray read cleanly in 3D.
 */
export function toWorld([p1, p2, p3]: Vec3): Vec3 {
  const cx = (p3 - 1 / 3) * WORLD_SCALE
  const cy = (p1 - 1 / 3) * WORLD_SCALE
  const cz = (p2 - 1 / 3) * WORLD_SCALE
  return [COS * cx + SIN * cz, cy, -SIN * cx + COS * cz]
}

const PROBE_POINTS: Vec3[] = [
  [0.64, 0.21, 0.15],
  [0.21, 0.64, 0.15],
  [0.21, 0.15, 0.64],
  [0.44, 0.44, 0.12],
  [0.44, 0.12, 0.44],
  [0.12, 0.44, 0.44],
]

const formatT = (T: number) => (T < 9.95 ? T.toFixed(2) : T.toFixed(1))
const formatNum = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`

export const lesson: SpatialLesson = {
  slug: 'softmax-temperature-simplex',
  blogSlug: 'how-temperature-bends-the-probability-simplex',
  title: 'Softmax Boltzmann geometry on the simplex',
  category: 'ai',
  description: 'Slide sampling temperature from zero to infinity and trace the exact entropy-regularised geodesic across the 3-class probability simplex.',
  accent: '#7c5cff',
  diagram: SoftmaxTemperatureSimplexDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · log₁₀ temperature T from 0.1 (cold) to 10 (hot)',
  defaults: { gap1: 1.2, gap2: 0.8, shift: 0 },
  controls: [
    { key: 'gap1', label: 'Logit gap z₁ − z₂', min: 0.1, max: 4.0, step: 0.1 },
    { key: 'gap2', label: 'Runner-up gap z₂ − z₃', min: 0.0, max: 3.0, step: 0.1 },
    { key: 'shift', label: 'Logit shift c along (1,1,1)', min: -2.0, max: 2.0, step: 0.2 },
  ],
  presets: [
    { label: 'Balanced logits', params: { gap1: 1.2, gap2: 0.8, shift: 0 } },
    { label: 'Near-tie runner-up', params: { gap1: 0.1, gap2: 2.0, shift: 0 } },
    { label: 'Dominant margin', params: { gap1: 3.6, gap2: 0.4, shift: 0 } },
    { label: 'Shifted +2 along (1,1,1)', params: { gap1: 1.2, gap2: 0.8, shift: 2 } },
  ],
  stops: [
    { label: 'Cold T = 0.1', fraction: 0 },
    { label: 'Standard T = 1', fraction: START },
    { label: 'Hot T = 10', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Boltzmann trajectory p(T) and active probability bead' },
    { color: CYAN, label: 'Iso-entropy contours H(p) = const on the simplex' },
    { color: ROSE, label: 'Free-energy gradient ∇F: uphill field on Δ² and KKT normal at p(T)' },
    { color: SKY, label: 'Iso-score tangent chord ⟨p,z⟩ = const and Fisher covariance ellipse' },
    { color: VIOLET, label: 'Shift-invariance ray (1,1,1) and logit-shift marker c' },
    { color: WHITE, label: 'Simplex boundary Δ², class corners and uniform centroid' },
    { color: GREY, label: 'Positive-octant axes (p₁, p₂, p₃), simplex face and straight median' },
  ],
  explanation: 'The triangle is the 3-class probability simplex Δ² in the positive octant, with class 1 at the top apex and the uniform centroid (⅓, ⅓, ⅓) at the centre. Cyan curves are exact iso-entropy contours of Shannon entropy. As temperature sweeps on a log scale from 0.1 to 10, the amber bead traces the exponential-family geodesic p(T), bowing away from the straight grey median toward the runner-up edge. At p(T) the sky iso-score chord lies tangent to the active entropy contour, rose arrows show the uphill free-energy field and its perpendicular KKT gradient, and sliding c moves only the violet bead along (1, 1, 1) while p(T) stays frozen.',
  limitation: 'Exact closed-form softmax for three classes with fixed logit gaps and scalar temperature scaling. Real language-model decoding operates on vocabularies of 32,000 to 256,000 tokens and often pairs temperature with top-k or nucleus (top-p) truncation, which cuts the simplex boundary discontinuously and breaks the smooth exponential-family geodesic. The normal KKT arrow uses a bounded hyperbolic-tangent display length so large free energies stay inside the viewport.',
  readouts(params, fraction = START) {
    const state = simplexState({ gap1: params.gap1, gap2: params.gap2, shift: params.shift }, fraction)
    return [
      {
        label: 'Simplex probabilities p(T)',
        value: `(${state.p[0].toFixed(3)}, ${state.p[1].toFixed(3)}, ${state.p[2].toFixed(3)}) at T = ${formatT(state.T)}`,
      },
      {
        label: 'Entropy H(p) and perplexity',
        value: `${state.entropy.toFixed(3)} nat (${(state.normalisedEntropy * 100).toFixed(1)}%) · exp H = ${state.perplexity.toFixed(2)}`,
      },
      {
        label: 'Gibbs free energy Φ_T(z)',
        value: `${formatNum(state.freeEnergy, 3)} = ⟨p,z⟩ ${formatNum(state.expectedScore, 3)} + T·H ${state.entropyTerm.toFixed(3)}`,
      },
      {
        label: 'Jacobian ∂p/∂z eigenvalues',
        value: `λ₁ = ${state.spectrum.lambda1.toFixed(3)}, λ₂ = ${state.spectrum.lambda2.toFixed(3)}, λ₀ = 0`,
      },
    ]
  },
  build(params, phase) {
    const state = simplexState({ gap1: params.gap1, gap2: params.gap2, shift: params.shift }, phase / TAU)
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const origin = toWorld([0, 0, 0])
    const e1 = toWorld([1, 0, 0])
    const e2 = toWorld([0, 1, 0])
    const e3 = toWorld([0, 0, 1])
    const centroid = toWorld(CENTROID)

    // 1. Positive-octant coordinate axes (p₁, p₂, p₃) and translucent simplex surface Δ².
    for (const tip of [toWorld([1.16, 0, 0]), toWorld([0, 1.16, 0]), toWorld([0, 0, 1.16])]) {
      for (const seg of arrow(origin, tip, GREY)) lines.push({ ...seg, opacity: 0.65 })
    }
    surfaces.push({ vertices: [e1, e2, e3], indices: [0, 1, 2], color: GREY, opacity: 0.14 })
    // Straight Euclidean reference median from centroid to corner e₁ (contrasts with curved e-geodesic).
    lines.push({ points: [centroid, e1], color: GREY, opacity: 0.48 })
    // Crisp simplex triangle boundary and corner/centroid markers.
    lines.push({ points: [e1, e2, e3, e1], color: WHITE, opacity: 0.92 })
    points.push(
      { position: origin, color: GREY, size: 0.04 },
      { position: e1, color: WHITE, size: 0.055 },
      { position: e2, color: WHITE, size: 0.048 },
      { position: e3, color: WHITE, size: 0.048 },
      { position: centroid, color: WHITE, size: 0.05 },
    )

    // 2. Static iso-entropy contour loops / corner arcs on Δ², plus highlighted active contour through p(T).
    for (const { curves } of getStaticIsoEntropyContours()) {
      for (const curve of curves) {
        lines.push({ points: curve.map(toWorld), color: CYAN, opacity: 0.34 })
      }
    }
    if (state.normalisedEntropy > 0.025 && state.normalisedEntropy < 0.992) {
      for (const curve of isoEntropyContours(state.normalisedEntropy, 48)) {
        lines.push({ points: curve.map(toWorld), color: CYAN, opacity: 0.85 })
      }
    }

    // 3. Violet (1, 1, 1) shift-invariance ray piercing origin and centroid, with shift bead c.
    const rayStart = toWorld([-0.14, -0.14, -0.14])
    const rayEnd = toWorld([1.02, 1.02, 1.02])
    for (const seg of arrow(rayStart, rayEnd, VIOLET)) lines.push({ ...seg, opacity: 0.92 })
    const sShift = 0.62 + 0.16 * state.controls.shift
    points.push({ position: toWorld([sShift, sShift, sShift]), color: VIOLET, size: 0.075 })

    // 4. Iso-score tangent chord ⟨q, z⟩ = ⟨p(T), z⟩ and Fisher covariance ellipse I_θ = diag(p) − p pᵀ at p(T).
    const chord = isoScoreChord(state.p, state.logits)
    if (chord) {
      lines.push({ points: [toWorld(chord[0]), toWorld(chord[1])], color: SKY, opacity: 0.82 })
    }
    const covScale = 0.28
    const r1 = covScale * state.T * state.spectrum.lambda1
    const r2 = covScale * state.T * state.spectrum.lambda2
    if (r1 > 1e-4) {
      const ellipse: Vec3[] = []
      const nSeg = 32
      for (let k = 0; k <= nSeg; k++) {
        const ang = (TAU * k) / nSeg
        const c = Math.cos(ang) * r1, s = Math.sin(ang) * r2
        const q: Vec3 = [
          state.p[0] + c * state.spectrum.axis1[0] + s * state.spectrum.axis2[0],
          state.p[1] + c * state.spectrum.axis1[1] + s * state.spectrum.axis2[1],
          state.p[2] + c * state.spectrum.axis1[2] + s * state.spectrum.axis2[2],
        ]
        ellipse.push(toWorld(q))
      }
      lines.push({ points: ellipse, color: SKY, opacity: 0.9 })
    }

    // 5. Rose free-energy gradient field on Δ² converging on p(T), plus perpendicular KKT normal at p(T).
    for (const probe of PROBE_POINTS) {
      const grad = freeEnergyTangentGradient(probe, state.logits, state.T)
      const mag = Math.hypot(grad[0], grad[1], grad[2])
      if (mag < 1e-4) continue
      const len = 0.155 * Math.tanh(mag / 2.0)
      const tip: Vec3 = [
        probe[0] + (grad[0] / mag) * len,
        probe[1] + (grad[1] / mag) * len,
        probe[2] + (grad[2] / mag) * len,
      ]
      for (const seg of arrow(toWorld(probe), toWorld(tip), ROSE)) lines.push({ ...seg, opacity: 0.68 })
    }
    const activeWorld = toWorld(state.p)
    const normalLen = 0.52 * Math.tanh(state.gradNormalScalar / 1.8)
    if (Math.abs(normalLen) > 0.015) {
      const normalTip = toWorld([
        state.p[0] + SIMPLEX_NORMAL[0] * normalLen,
        state.p[1] + SIMPLEX_NORMAL[1] * normalLen,
        state.p[2] + SIMPLEX_NORMAL[2] * normalLen,
      ])
      for (const seg of arrow(activeWorld, normalTip, ROSE)) lines.push({ ...seg, opacity: 0.98 })
    }

    // 6. Glowing amber Boltzmann temperature trajectory p(T) from T = 0.05 to T = 10 (+ centroid limit) and active bead.
    const trajWorld = state.trajectory.map(pt => toWorld(pt.p))
    lines.push({ points: trajWorld, color: AMBER, opacity: 1 })
    lines.push({ points: [trajWorld[trajWorld.length - 1], centroid], color: AMBER, opacity: 0.45 })
    const coldWorld = toWorld(state.sweep[0].p)
    const hotWorld = toWorld(state.sweep[state.sweep.length - 1].p)
    points.push(
      { position: coldWorld, color: AMBER, size: 0.042 },
      { position: hotWorld, color: AMBER, size: 0.042 },
      { position: activeWorld, color: AMBER, size: 0.088 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'simplex-boltzmann-geodesic', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'near-tie-geodesic-hook', kind: 'scene', params: { gap1: 0.1, gap2: 2.0, shift: 0 }, fraction: START, view: 'perspective' },
  { name: 'temperature-entropy-plate', kind: 'plate', params: { gap1: 0.1, gap2: 2.0, shift: 0 }, fraction: START },
]
