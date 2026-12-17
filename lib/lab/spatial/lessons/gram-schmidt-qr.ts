import {
  GramSchmidtQRDiagram, formatKappa, formatSci, formatSpread,
} from '../../../../components/lab/spatial/diagrams/gram-schmidt-qr'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, activeResult, applyReflector, cross64, dot64, methodLabel, methodOf, mulU7T, norm64, qrState, slerpUnit,
  type Mat3,
} from '../models/gram-schmidt-qr'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'
const GREY = '#9199ae'
const ACCENT = '#4c9be8'

/** World units per model unit. All drawn objects stay strictly inside a ball of radius 2.55. */
export const VECTOR_SCALE = 2.35
export const MIRROR_RADIUS = 2.15
const START = 1
const HALF_SQRT3 = Math.sqrt(3) / 2
const ORIGIN: Vec3 = [0, 0, 0]

/**
 * Proper rotation (det = +1) from model coordinates to world (x, y up, z):
 * sends the cone axis u1 to world +y (up), the limiting q2 to +z (front-left) and the limiting q3
 * to +x (front-right), so the (q2, q3) collapse quadrant faces the default perspective camera.
 */
export function toWorld(v: Vec3, scale = VECTOR_SCALE): Vec3 {
  const [x0, y0, z0] = mulU7T(v)
  return [
    scale * (-0.5 * y0 - HALF_SQRT3 * z0),
    scale * x0,
    scale * (-HALF_SQRT3 * y0 + 0.5 * z0),
  ]
}

const unit = (v: Vec3): Vec3 => {
  const len = norm64(v)
  return len > 1e-12 ? [v[0] / len, v[1] / len, v[2] / len] : [1, 0, 0]
}
const smoothstep = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + t * (b[0] - a[0]),
  a[1] + t * (b[1] - a[1]),
  a[2] + t * (b[2] - a[2]),
]
const angleDeg = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot64(unit(a), unit(b))))) / DEG

/** Static unit-sphere reference rings (equator in the q2-q3 plane and two meridians), cached once. */
const SPHERE_RINGS: SpatialLine[] = (() => {
  const ring = (fn: (a: number) => Vec3, n = 64): Vec3[] => Array.from({ length: n + 1 }, (_, i) => fn((TAU * i) / n))
  return [
    { points: ring(a => [VECTOR_SCALE * Math.cos(a), 0, VECTOR_SCALE * Math.sin(a)]), color: GREY, opacity: 0.45 },
    { points: ring(a => [VECTOR_SCALE * Math.cos(a), VECTOR_SCALE * Math.sin(a), 0]), color: GREY, opacity: 0.24 },
    { points: ring(a => [0, VECTOR_SCALE * Math.sin(a), VECTOR_SCALE * Math.cos(a)]), color: GREY, opacity: 0.24 },
  ]
})()

/** Right-angle square marker of size `s` between two unit world vectors u and v. */
function cornerSquare(u: Vec3, v: Vec3, s: number, color: string): SpatialLine {
  const a: Vec3 = [u[0] * s, u[1] * s, u[2] * s]
  const b: Vec3 = [(u[0] + v[0]) * s, (u[1] + v[1]) * s, (u[2] + v[2]) * s]
  const c: Vec3 = [v[0] * s, v[1] * s, v[2] * s]
  return { points: [a, b, c], color, opacity: 0.85 }
}

/** Great-circle arc between two unit model vectors, scaled to radius `r` in world coordinates. */
function sphereArc(a: Vec3, b: Vec3, steps: number, r: number): Vec3[] {
  return Array.from({ length: steps + 1 }, (_, i) => toWorld(slerpUnit(a, b, i / steps), r))
}

/** Circular mirror disc orthogonal to unit model normal `n`, with rim and orthogonal crosshairs. */
function mirrorDisc(n: Vec3, radius: number): { surface: SpatialSurface; rim: SpatialLine; cross: SpatialLine[] } {
  const ref: Vec3 = Math.abs(n[0]) < 0.85 ? [1, 0, 0] : [0, 1, 0]
  const u = unit(cross64(n, ref))
  const v = unit(cross64(n, u))
  const segments = 24
  const rimPts: Vec3[] = []
  for (let i = 0; i < segments; i++) {
    const a = (TAU * i) / segments
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    rimPts.push(toWorld([ca * u[0] + sa * v[0], ca * u[1] + sa * v[1], ca * u[2] + sa * v[2]], radius))
  }
  const indices: number[] = []
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  const uPos = toWorld(u, radius)
  const uNeg = toWorld([-u[0], -u[1], -u[2]], radius)
  const vPos = toWorld(v, radius)
  const vNeg = toWorld([-v[0], -v[1], -v[2]], radius)
  return {
    surface: { vertices: [ORIGIN, ...rimPts], indices, color: VIOLET, opacity: 0.14 },
    rim: { points: [...rimPts, rimPts[0]], color: VIOLET, opacity: 0.65 },
    cross: [
      { points: [uNeg, uPos], color: VIOLET, opacity: 0.28 },
      { points: [vNeg, vPos], color: VIOLET, opacity: 0.28 },
    ],
  }
}

/** Interpolated Householder and active Gram-Schmidt triads at timeline fraction in [0, 1]. */
function animatedTriads(A: Mat3, hhQ: Mat3, gsQ: Mat3, fraction: number) {
  const f = Math.max(0, Math.min(1, fraction))
  const aHat: Mat3 = [unit(A[0]), unit(A[1]), unit(A[2])]
  const t2 = smoothstep((f - 0.12) / 0.48)
  const t3 = smoothstep((f - 0.48) / 0.44)
  const hh: Mat3 = [hhQ[0], slerpUnit(aHat[1], hhQ[1], t2), slerpUnit(aHat[2], hhQ[2], t3)]
  const gs: Mat3 = [gsQ[0], slerpUnit(aHat[1], gsQ[1], t2), slerpUnit(aHat[2], gsQ[2], t3)]
  return { aHat, hh, gs, t2, t3 }
}

function stageWord(fraction: number) {
  if (fraction < 0.12) return 'input cone'
  if (fraction < 0.5) return 'reflector H₁'
  if (fraction < 0.92) return 'reflector H₂'
  return 'completed triads'
}

export const lesson: SpatialLesson = {
  slug: 'gram-schmidt-qr',
  blogSlug: 'why-classic-gram-schmidt-loses-orthogonality',
  title: 'QR factorisation and orthogonality loss',
  category: 'maths',
  description: 'Orthogonalise three nearly collinear vectors in finite precision and compare classical Gram-Schmidt against Householder.',
  accent: ACCENT,
  diagram: GramSchmidtQRDiagram,
  cameraDistance: 7.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · input cone A through reflectors H₁, H₂ to completed triads',
  defaults: { logEps: -3.2, method: 0, mirror: 1 },
  controls: [
    { key: 'logEps', label: 'Column spread exponent log₁₀(ε)', min: -4.5, max: -0.5, step: 0.1 },
    {
      key: 'method',
      label: 'Compared Gram-Schmidt method',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Classical GS (f32)', value: 0 },
        { label: 'Modified GS (f32)', value: 1 },
        { label: 'Classical GS (f64)', value: 2 },
      ],
    },
    {
      key: 'mirror',
      label: 'Householder mirror plane',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Show', value: 1 },
        { label: 'Hide', value: 0 },
      ],
    },
  ],
  presets: [
    { label: 'Worked cone (ε = 10⁻³·²)', params: { logEps: -3.2, method: 0, mirror: 1 } },
    { label: 'Total CGS collapse (ε = 10⁻⁴·⁵)', params: { logEps: -4.5, method: 0, mirror: 1 } },
    { label: 'Modified GS rescue (ε = 10⁻³·⁵)', params: { logEps: -3.5, method: 1, mirror: 1 } },
    { label: 'Well-conditioned cone (ε = 10⁻⁰·⁵)', params: { logEps: -0.5, method: 0, mirror: 1 } },
  ],
  stops: [
    { label: 'Input cone A', fraction: 0 },
    { label: 'Reflector H₁ · q₂', fraction: 0.35 },
    { label: 'Reflector H₂ · q₃', fraction: 0.7 },
    { label: 'Completed triads', fraction: START },
  ],
  legend: [
    { color: SKY, label: 'Skewed input columns a₁, a₂, a₃ and their tip triangle' },
    { color: CYAN, label: 'Householder (f32) orthonormal triad with 90° squares' },
    { color: AMBER, label: 'Active Gram-Schmidt first two vectors q₁, q₂' },
    { color: ROSE, label: 'Active Gram-Schmidt q₃ and orthogonality drift wedge' },
    { color: VIOLET, label: 'Householder reflection mirror plane and normal' },
    { color: GREY, label: 'Unit sphere reference rings (equator is the q₂–q₃ plane)' },
  ],
  explanation: 'Three sky-blue input columns a₁, a₂, a₃ form an equilateral cone of half-angle arctan(ε) around the vertical axis, giving exact condition number κ₂(A) = √2/ε. Householder QR (cyan) uses rigid orthogonal reflections across the violet mirror planes H₁ and H₂, so its triad holds 90.0° to single-precision machine epsilon at every κ₂. Single-precision classical Gram-Schmidt subtracts projections against the original column a₃, amplifying roundoff as κ₂²u: its rose vector q₃ visibly collapses across the horizontal equator toward amber q₂ as ε shrinks below 10⁻³. Use Top view to look straight down q₁ onto the collapsing angle.',
  limitation: 'One 3×3 equilateral-cone family rotated by the exact orthogonal matrix U₇ = (1/7)[[6,−3,2],[3,2,−6],[2,6,3]] so rounding errors behave generically rather than cancelling on coordinate axes. Single precision is simulated with IEEE 754 binary32 rounding (`Math.fround`, u = 2⁻²⁴) in scalar order without fused multiply-add or extended accumulators. Householder Q columns have their sign bits normalised so R_jj ≥ 0 for direct visual comparison; orthogonality loss and backward residual are invariant under sign flips. Reorthogonalised CGS (CGS2) is analysed in the essay and tests but not added as a fourth toggle.',
  readouts(params, fraction = START) {
    const state = qrState(params.logEps)
    const method = methodOf(params.method)
    const active = activeResult(state, method)
    const { hh, gs } = animatedTriads(state.A, state.house32.Q, active.Q, fraction)
    const angActive = angleDeg(gs[1], gs[2])
    const angHh = angleDeg(hh[1], hh[2])
    return [
      { label: 'Condition number κ₂(A) · column spread', value: `${formatKappa(state.kappa)} · ${formatSpread(state.columnSpreadDeg)}` },
      { label: `${methodLabel(method)} orthogonality loss ‖QᵀQ − I‖`, value: `${formatSci(active.orthoLoss)} (residual ${formatSci(active.residual)})` },
      { label: 'Householder (f32) vs MGS (f32) loss', value: `${formatSci(state.house32.orthoLoss)} vs ${formatSci(state.mgs32.orthoLoss)}` },
      { label: 'This frame · angle(q₂, q₃) active vs Householder', value: `${angActive.toFixed(1)}° vs ${angHh.toFixed(1)}° (${stageWord(fraction)})` },
    ]
  },
  build(params, phase) {
    const fraction = Math.max(0, Math.min(1, phase / TAU))
    const state = qrState(params.logEps)
    const method = methodOf(params.method)
    const active = activeResult(state, method)
    const { hh, gs, t2, t3 } = animatedTriads(state.A, state.house32.Q, active.Q, fraction)

    const lines: SpatialLine[] = [...SPHERE_RINGS]
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Input column vectors a1, a2, a3 and the equilateral triangle spanning their tips.
    const aTips: Vec3[] = state.A.map(col => toWorld(col))
    for (const tip of aTips) {
      lines.push(...arrow(ORIGIN, tip, SKY))
      points.push({ position: tip, color: SKY, size: 0.05 })
    }
    lines.push({ points: [aTips[0], aTips[1], aTips[2], aTips[0]], color: SKY, opacity: 0.75 })
    surfaces.push({ vertices: [aTips[0], aTips[1], aTips[2]], indices: [0, 1, 2], color: SKY, opacity: 0.16 })

    // 2. Householder orthonormal triad (cyan) and its 90° right-angle markers as it forms.
    const hhTips: Vec3[] = hh.map(q => toWorld(q))
    for (const tip of hhTips) {
      lines.push(...arrow(ORIGIN, tip, CYAN))
      points.push({ position: tip, color: CYAN, size: 0.055 })
    }
    if (t2 > 0.85) lines.push(cornerSquare(unit(hhTips[0]), unit(hhTips[1]), 0.4, CYAN))
    if (t3 > 0.85) {
      lines.push(cornerSquare(unit(hhTips[1]), unit(hhTips[2]), 0.4, CYAN))
      lines.push(cornerSquare(unit(hhTips[0]), unit(hhTips[2]), 0.4, CYAN))
    }

    // 3. Active Gram-Schmidt triad: q1, q2 in amber and q3 in rose (with drift arc & wedge).
    const gsTips: Vec3[] = gs.map(q => toWorld(q))
    lines.push(...arrow(ORIGIN, gsTips[0], AMBER))
    lines.push(...arrow(ORIGIN, gsTips[1], AMBER))
    points.push({ position: gsTips[1], color: AMBER, size: 0.06 })
    lines.push(...arrow(ORIGIN, gsTips[2], ROSE))
    points.push({ position: gsTips[2], color: ROSE, size: 0.072 })

    // Sweeping orthogonalisation trail from a3 to exact q3 (cyan) and to active GS q3 (rose).
    if (t3 > 0.02) {
      lines.push({ points: sphereArc(unit(state.A[2]), hh[2], 18, VECTOR_SCALE), color: CYAN, opacity: 0.35 })
      lines.push({ points: sphereArc(unit(state.A[2]), gs[2], 18, VECTOR_SCALE), color: ROSE, opacity: 0.45 })
    }

    // Highlight the orthogonality collapse gap between exact Householder q3 and active GS q3.
    const driftDeg = angleDeg(hh[2], gs[2])
    if (driftDeg > 0.2) {
      const steps = 16
      const arcPts = sphereArc(hh[2], gs[2], steps, VECTOR_SCALE)
      lines.push({ points: arcPts, color: ROSE, opacity: 0.95 })
      const wedgeIndices: number[] = []
      for (let i = 0; i < steps; i++) wedgeIndices.push(0, 1 + i, 2 + i)
      surfaces.push({ vertices: [ORIGIN, ...arcPts], indices: wedgeIndices, color: ROSE, opacity: 0.22 })
      // Inner protractor arc between active q2 and q3 showing the shrinking angle (< 90°).
      lines.push({ points: sphereArc(gs[1], gs[2], 18, 0.72 * VECTOR_SCALE), color: ROSE, opacity: 0.78 })
    } else if (t3 > 0.5) {
      // Even when orthogonal (e.g. MGS or well-conditioned cone), show the crisp 90° rose-amber arc.
      lines.push({ points: sphereArc(gs[1], gs[2], 16, 0.72 * VECTOR_SCALE), color: ROSE, opacity: 0.55 })
    }

    // 4. Householder mirror plane (animated smoothly from H1 to H2 along the timeline).
    if (params.mirror >= 0.5) {
      const [n1, n2] = state.house32.normals
      const blend = smoothstep((fraction - 0.45) / 0.35)
      const normal = slerpUnit(n1, n2, blend)
      const disc = mirrorDisc(normal, MIRROR_RADIUS)
      surfaces.push(disc.surface)
      lines.push(disc.rim, ...disc.cross)
      const normalTip = toWorld(normal, 1.25)
      lines.push(...arrow(ORIGIN, normalTip, VIOLET))
      points.push({ position: normalTip, color: VIOLET, size: 0.05 })

      // Animated reflection chord perpendicular to the active mirror plane: x -> H x.
      const sourceVec = fraction < 0.5 ? state.A[0] : unit(state.house32.afterH1[1])
      const mirrorVec = applyReflector(normal, sourceVec)
      const sweepT = fraction < 0.5 ? smoothstep(fraction / 0.45) : smoothstep((fraction - 0.5) / 0.45)
      const startW = toWorld(sourceVec, VECTOR_SCALE * 0.85)
      const endW = toWorld(mirrorVec, VECTOR_SCALE * 0.85)
      const movingW = lerp3(startW, endW, sweepT)
      lines.push({ points: [startW, endW], color: VIOLET, opacity: 0.6 })
      lines.push({ points: [ORIGIN, movingW], color: VIOLET, opacity: 0.75 })
      points.push({ position: movingW, color: VIOLET, size: 0.068 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'cgs-collapse', kind: 'scene', params: { logEps: -3.5, method: 0, mirror: 1 }, fraction: START, view: 'perspective' },
  { name: 'top-protractor', kind: 'scene', params: { logEps: -4.0, method: 0, mirror: 0 }, fraction: START, view: 'top' },
  { name: 'orthogonality-scaling', kind: 'plate', params: { logEps: -3.2, method: 0, mirror: 1 }, fraction: START },
]
