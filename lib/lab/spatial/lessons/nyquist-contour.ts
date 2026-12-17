import { NyquistContourDiagram } from '../../../../components/lab/spatial/diagrams/nyquist-contour'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  LINEAR_RADIUS,
  MAX_COMPRESSED_RADIUS,
  compressComplex,
  fractionFromOmega,
  nyquistState,
  type Complex,
} from '../models/nyquist-contour'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const CRIMSON = '#ff6b7a'
const WHITE = '#eff8ff'
const EMERALD = '#4ade80'
const VIOLET = '#b59aff'
const SLATE = '#8d99b2'

/** Complex-plane placement in world coordinates. */
export const PLANE_SCALE = 0.9
export const ORIGIN_X = 0.25
export const FLOOR_Y = -1.78
export const TOWER_BOT = -1.05
export const TOWER_TOP = 1.78
const START = 0.675

const signed = (value: number, digits: number) =>
  `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const signedInt = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0')

/**
 * Map a complex L-plane value and world height y to a right-handed world point:
 * +Re → +x, +Im → −z, so (e_Re × e_Im) = +y (upward) and counter-clockwise loops
 * in the complex plane appear counter-clockwise when viewed from above.
 */
export function toWorld(z: Complex, y: number): Vec3 {
  const [re, im] = compressComplex(z, LINEAR_RADIUS, MAX_COMPRESSED_RADIUS)
  return [ORIGIN_X + re * PLANE_SCALE, y, -im * PLANE_SCALE]
}

export const yOfFraction = (fraction: number) =>
  TOWER_BOT + (TOWER_TOP - TOWER_BOT) * Math.min(1, Math.max(0, fraction))

function ringLine(centre: Complex, radius: number, y: number, color: string, opacity: number, segs = 56): SpatialLine {
  const pts: Vec3[] = Array.from({ length: segs + 1 }, (_, i) => {
    const th = (TAU * i) / segs
    return toWorld([centre[0] + radius * Math.cos(th), centre[1] + radius * Math.sin(th)], y)
  })
  return { points: pts, color, opacity }
}

/** Thin 6-sided vertical prism for the critical pillar at (−1, y, 0). */
function pillarSurface(yBottom: number, yTop: number, radius: number, color: string, opacity: number): SpatialSurface {
  const sides = 6
  const [cx, , cz] = toWorld([-1, 0], 0)
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < sides; i++) {
    const th = (TAU * i) / sides
    const x = cx + radius * Math.cos(th)
    const z = cz + radius * Math.sin(th)
    vertices.push([x, yBottom, z], [x, yTop, z])
  }
  for (let i = 0; i < sides; i++) {
    const a = 2 * i
    const b = 2 * i + 1
    const c = 2 * ((i + 1) % sides)
    const d = c + 1
    indices.push(a, c, b, b, c, d)
  }
  return { vertices, indices, color, opacity }
}

/** Ruled winding ribbon connecting the vertical critical pillar (−1, y, 0) to the 3D helix L(jω). */
function windingRibbon(
  helixPoints: Vec3[],
  pillarPoints: Vec3[],
  color: string,
  opacity: number,
): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < helixPoints.length; i++) {
    vertices.push(pillarPoints[i], helixPoints[i])
  }
  for (let i = 0; i < helixPoints.length - 1; i++) {
    const a = 2 * i
    const b = 2 * i + 1
    const c = 2 * (i + 1)
    const d = 2 * (i + 1) + 1
    indices.push(a, b, c, b, d, c)
  }
  return { vertices, indices, color, opacity }
}

function unitDiscSurface(y: number, color: string, opacity: number, segs = 40): SpatialSurface {
  const centre = toWorld([0, 0], y)
  const rim: Vec3[] = Array.from({ length: segs }, (_, i) => {
    const th = (TAU * i) / segs
    return toWorld([Math.cos(th), Math.sin(th)], y)
  })
  const indices: number[] = []
  for (let i = 0; i < segs; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segs))
  return { vertices: [centre, ...rim], indices, color, opacity }
}

export const lesson: SpatialLesson = {
  slug: 'nyquist-contour',
  blogSlug: 'why-an-unstable-plant-can-still-be-stabilised-by-feedback',
  title: 'Nyquist stability criterion',
  category: 'engineering',
  description:
    'Follow an open-loop frequency contour around −1 + 0j and see how feedback stabilises an open-loop unstable plant.',
  accent: AMBER,
  diagram: NyquistContourDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · frequency ω along the imaginary axis, −∞ through 0 to +∞',
  defaults: { gain: 6, plant: 0, highlight: 0 },
  controls: [
    { key: 'gain', label: 'Loop gain K', min: 0.5, max: 14, step: 0.25 },
    {
      key: 'plant',
      label: 'Open-loop plant L(s)',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Unstable (P = 1)', value: 0 },
        { label: 'Conditional (P = 0)', value: 1 },
        { label: '3rd-order lag (P = 0)', value: 2 },
      ],
    },
    {
      key: 'highlight',
      label: 'Frequency highlight',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Full contour (−∞ to +∞)', value: 0 },
        { label: 'Positive ω ≥ 0 only', value: 1 },
        { label: 'Crossovers (ω_gc, ω_pc)', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'Stabilised unstable plant (K = 6)', params: { gain: 6, plant: 0, highlight: 0 } },
    { label: 'Low gain stays unstable (K = 2)', params: { gain: 2, plant: 0, highlight: 0 } },
    { label: 'Conditionally stable window (K = 6)', params: { gain: 6, plant: 1, highlight: 0 } },
    { label: '3rd-order lag overrun (K = 12)', params: { gain: 12, plant: 2, highlight: 0 } },
  ],
  stops: [
    { label: 'Negative mirror (ω = −2.87 rad/s)', fraction: 0.325 },
    { label: 'DC axis crossing (ω = 0)', fraction: 0.5 },
    { label: 'Active sweep (ω = +2.87 rad/s)', fraction: START },
    { label: 'High frequency (ω = +522 rad/s)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Positive-frequency helix and floor contour (ω ≥ 0)' },
    { color: CYAN, label: 'Negative-frequency conjugate mirror (ω < 0)' },
    { color: CRIMSON, label: 'Critical pillar at −1 + 0j (encirclement axis)' },
    { color: VIOLET, label: 'Winding ribbon sweeping 1 + L(jω) around the pillar' },
    { color: WHITE, label: 'Live frequency cursor, phasor 1 + L(jω) and floor plumb line' },
    { color: EMERALD, label: 'Gain and phase margin markers on real axis and unit circle' },
    { color: SLATE, label: 'Nyquist floor axes, unit circle |L| = 1 and origin axis' },
  ],
  explanation:
    'The open-loop frequency response L(jω) is lifted vertically by compressed signed frequency asinh(ω/0.35), forming a 3D helix above the 2D Nyquist plane. A violet ribbon connects each point on the helix horizontally to the crimson critical pillar at −1 + 0j, tracing the vector 1 + L(jω). For the default open-loop unstable plant (P = 1) at K = 6, the ribbon wraps one full counter-clockwise turn around the pillar (N = −1), cancelling the unstable pole so Z = P + N = 0. Scrubbing the timeline carries the white cursor and phasor from −∞ through DC to +∞ while updating the swept angle Δ arg(1 + L).',
  limitation:
    'All three plants are strictly proper rational functions with no poles on the imaginary axis, so the infinite right-half-plane semicircle collapses to the origin without indentation. Points beyond |L| = 2.0 are compressed radially toward radius 3.0 by a smooth diffeomorphism that keeps the unit circle, −1 + 0j and the winding count N exact while hiding DC amplitudes above 2. The linked plate draws the exact linear complex plane clipped to [−3.2, 2.2] × [−1.56, 1.56].',
  readouts(params, fraction = START) {
    const state = nyquistState({ gain: params.gain, plant: params.plant }, fraction)
    const gm = state.gainMargin
    const pm = state.phaseMargin
    const nyquistVal = state.marginal
      ? `Marginal · passes through −1 (${state.imagAxisPoles} pole${state.imagAxisPoles === 1 ? '' : 's'} on jω)`
      : `P = ${state.P}, N = ${signedInt(state.N)} ⇒ Z = ${state.ZNyquist} (roots: ${state.ZRoots} · ${state.stable ? 'stable' : 'unstable'})`

    const gmPart = !gm
      ? 'GM none'
      : gm.kind === 'lower-only'
        ? `GM ${signed(gm.dB, 2)} dB (↓${gm.lowerFactor!.toFixed(2)}×)`
        : gm.kind === 'window'
          ? `GM ${signed(gm.dB, 2)} dB (↑${gm.upperFactor!.toFixed(2)}×, ↓${gm.lowerFactor!.toFixed(2)}×)`
          : `GM ${signed(gm.dB, 2)} dB (${gm.linear.toFixed(3)}×)`

    const pmPart = pm ? `PM ${signed(pm.deg, 1)}° at ${pm.omega.toFixed(2)} rad/s` : 'PM none (|L| ≤ 1)'
    const msText = Number.isFinite(state.sensitivityPeak) ? state.sensitivityPeak.toFixed(2) : 'unbounded'
    const mod1L = Math.hypot(state.cursorOnePlusL[0], state.cursorOnePlusL[1])

    return [
      { label: 'Nyquist criterion (Z = P + N)', value: nyquistVal },
      { label: 'Gain and phase margin', value: `${gmPart} · ${pmPart}` },
      {
        label: 'Closest approach to −1 and dominant pole',
        value: `r_min = ${state.vectorMargin.toFixed(3)} (M_s = ${msText}) · max Re(s) = ${signed(state.maxPoleReal, 3)} rad/s`,
      },
      {
        label: 'Live cursor frequency and swept angle',
        value: `ω = ${signed(state.omega, 2)} rad/s · Δ arg(1+L) = ${signed(state.cursorCumulativeDeg, 1)}° · |1+L| = ${mod1L.toFixed(2)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = nyquistState({ gain: params.gain, plant: params.plant }, fraction)
    const highlight = Math.round(params.highlight)
    const posOnly = highlight === 1
    const focusCrossovers = highlight === 2

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Floor reference frame: axes, unit circle, outer linear-zone boundary, subtle unit disc.
    lines.push(
      { points: [toWorld([-MAX_COMPRESSED_RADIUS, 0], FLOOR_Y), toWorld([MAX_COMPRESSED_RADIUS, 0], FLOOR_Y)], color: SLATE, opacity: 0.45 },
      { points: [toWorld([0, -MAX_COMPRESSED_RADIUS], FLOOR_Y), toWorld([0, MAX_COMPRESSED_RADIUS], FLOOR_Y)], color: SLATE, opacity: 0.45 },
      ringLine([0, 0], 1, FLOOR_Y, SLATE, 0.72, 64),
      ringLine([0, 0], LINEAR_RADIUS, FLOOR_Y, SLATE, 0.22, 64),
      // Origin vertical axis (0, y, 0).
      { points: [toWorld([0, 0], FLOOR_Y), toWorld([0, 0], TOWER_TOP + 0.12)], color: SLATE, opacity: 0.35 },
    )
    surfaces.push(unitDiscSurface(FLOOR_Y, SLATE, 0.06, 40))

    // 2. Vertical critical pillar at (−1, y, 0) + floor crosshair and DC collar ring.
    const pillarTop = TOWER_TOP + 0.18
    lines.push(
      { points: [toWorld([-1, 0], FLOOR_Y), toWorld([-1, 0], pillarTop)], color: CRIMSON, opacity: 0.95 },
      { points: [toWorld([-1.14, -0.14], FLOOR_Y), toWorld([-0.86, 0.14], FLOOR_Y)], color: CRIMSON, opacity: 0.9 },
      { points: [toWorld([-1.14, 0.14], FLOOR_Y), toWorld([-0.86, -0.14], FLOOR_Y)], color: CRIMSON, opacity: 0.9 },
      ringLine([-1, 0], 0.14, FLOOR_Y, CRIMSON, 0.85, 24),
      ringLine([-1, 0], 0.1, yOfFraction(0.5), CRIMSON, 0.5, 24),
    )
    surfaces.push(pillarSurface(FLOOR_Y, pillarTop, 0.028, CRIMSON, 0.25))
    points.push({ position: toWorld([-1, 0], FLOOR_Y), color: CRIMSON, size: 0.065 })

    // 3. Split pre-sampled contour into negative (ω ≤ 0) and positive (ω ≥ 0) branches.
    const mid = Math.floor(state.samples.length / 2)
    const negSamples = state.samples.slice(0, mid + 1)
    const posSamples = state.samples.slice(mid)

    const negHelix = negSamples.map(s => toWorld(s.point, yOfFraction(s.fraction)))
    const posHelix = posSamples.map(s => toWorld(s.point, yOfFraction(s.fraction)))
    const negFloor = negSamples.map(s => toWorld(s.point, FLOOR_Y))
    const posFloor = posSamples.map(s => toWorld(s.point, FLOOR_Y))
    const negPillar = negSamples.map(s => toWorld([-1, 0], yOfFraction(s.fraction)))
    const posPillar = posSamples.map(s => toWorld([-1, 0], yOfFraction(s.fraction)))

    const negOpacity = posOnly ? 0.14 : focusCrossovers ? 0.42 : 0.78
    const posOpacity = focusCrossovers ? 0.75 : 1.0
    const negRibbonOpacity = posOnly ? 0.04 : focusCrossovers ? 0.09 : 0.15
    const posRibbonOpacity = focusCrossovers ? 0.12 : 0.2

    // Winding ribbons connecting the critical pillar (−1, y, 0) to the 3D helix.
    surfaces.push(
      windingRibbon(negHelix, negPillar, VIOLET, negRibbonOpacity),
      windingRibbon(posHelix, posPillar, VIOLET, posRibbonOpacity),
    )

    // Subtle radial ribs showing the angle of 1 + L(jω) twisting around the critical pillar.
    const ribStep = 16
    for (let i = ribStep; i < posSamples.length - 1; i += ribStep) {
      lines.push({ points: [posPillar[i], posHelix[i]], color: VIOLET, opacity: 0.34 })
    }
    if (!posOnly) {
      for (let i = ribStep; i < negSamples.length - 1; i += ribStep) {
        lines.push({ points: [negPillar[i], negHelix[i]], color: VIOLET, opacity: 0.24 })
      }
    }

    // 3D frequency helix + 2D floor projection curves.
    lines.push(
      { points: negHelix, color: CYAN, opacity: negOpacity },
      { points: posHelix, color: AMBER, opacity: posOpacity },
      { points: negFloor, color: CYAN, opacity: posOnly ? 0.1 : 0.55 },
      { points: posFloor, color: AMBER, opacity: 0.88 },
    )

    // Vertical drop-curtain spokes tying key frequencies down to the Nyquist floor.
    const dropFreqs = posOnly ? [0, 0.4, 1, 2.5, 6] : [-6, -2.5, -1, -0.4, 0, 0.4, 1, 2.5, 6]
    for (const w of dropFreqs) {
      const f = fractionFromOmega(w)
      const idx = Math.round(f * (state.samples.length - 1))
      const pt = state.samples[idx].point
      lines.push({
        points: [toWorld(pt, yOfFraction(state.samples[idx].fraction)), toWorld(pt, FLOOR_Y)],
        color: SLATE,
        opacity: 0.24,
      })
    }

    // 4. Gain and phase margin geometry on the floor (and horizontal crossover slices when highlighted).
    const gm = state.gainMargin
    if (gm) {
      const gmPt: Complex = [gm.crossingReal, 0]
      const gmY = yOfFraction(fractionFromOmega(gm.omega))
      lines.push({ points: [toWorld([-1, 0], FLOOR_Y), toWorld(gmPt, FLOOR_Y)], color: EMERALD, opacity: 0.95 })
      points.push({ position: toWorld(gmPt, FLOOR_Y), color: EMERALD, size: 0.06 })
      if (focusCrossovers) {
        lines.push(
          { points: [toWorld([-1, 0], gmY), toWorld(gmPt, gmY)], color: EMERALD, opacity: 0.95 },
          { points: [toWorld(gmPt, gmY), toWorld(gmPt, FLOOR_Y)], color: EMERALD, opacity: 0.55 },
          ringLine([-1, 0], 0.18, gmY, EMERALD, 0.75, 24),
        )
        points.push({ position: toWorld(gmPt, gmY), color: EMERALD, size: 0.075 })
      }
    }

    const pm = state.phaseMargin
    if (pm) {
      const pmRad = (pm.deg * Math.PI) / 180
      const arcSteps = Math.max(12, Math.ceil(Math.abs(pm.deg) / 6))
      const startAngle = pm.deg >= 0 ? -Math.PI : Math.PI
      const arcPts: Vec3[] = Array.from({ length: arcSteps + 1 }, (_, i) => {
        const th = startAngle + (pmRad * i) / arcSteps
        return toWorld([Math.cos(th), Math.sin(th)], FLOOR_Y)
      })
      lines.push({ points: arcPts, color: EMERALD, opacity: 0.95 })
      points.push({ position: toWorld(pm.point, FLOOR_Y), color: EMERALD, size: 0.065 })

      if (focusCrossovers) {
        const pmY = yOfFraction(fractionFromOmega(pm.omega))
        lines.push(
          ringLine([0, 0], 1, pmY, EMERALD, 0.6, 48),
          { points: [toWorld([-1, 0], pmY), toWorld(pm.point, pmY)], color: EMERALD, opacity: 0.9 },
          { points: [toWorld(pm.point, pmY), toWorld(pm.point, FLOOR_Y)], color: EMERALD, opacity: 0.55 },
        )
        points.push({ position: toWorld(pm.point, pmY), color: EMERALD, size: 0.075 })
      }
    }

    // 5. Live frequency cursor: 3D bead, pillar reference bead, 3D phasor 1 + L(jω), plumb line, floor bead & floor phasor.
    const yCur = yOfFraction(fraction)
    const cur3d = toWorld(state.cursor, yCur)
    const curFloor = toWorld(state.cursor, FLOOR_Y)
    const pil3d = toWorld([-1, 0], yCur)
    const pilFloor = toWorld([-1, 0], FLOOR_Y)

    lines.push(
      ...arrow(pil3d, cur3d, WHITE),
      ...arrow(pilFloor, curFloor, WHITE).map(line => ({ ...line, opacity: 0.72 })),
      { points: [cur3d, curFloor], color: WHITE, opacity: 0.75 },
    )
    points.push(
      { position: cur3d, color: WHITE, size: 0.088 },
      { position: curFloor, color: WHITE, size: 0.072 },
      { position: pil3d, color: CRIMSON, size: 0.055 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'unstable-plant-stabilised', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'conditional-window-plate', kind: 'plate', params: { gain: 6, plant: 1 }, fraction: START },
  { name: 'third-order-overrun', kind: 'scene', params: { gain: 12, plant: 2 }, fraction: 0.625, view: 'perspective' },
]
