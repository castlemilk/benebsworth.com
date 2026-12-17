import { PhyllotaxisGoldenAngleDiagram } from '../../../../components/lab/spatial/diagrams/phyllotaxis-golden-angle'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  CAPITULUM_RADIUS,
  MAX_FLORETS,
  VOGEL_SCALE,
  capitulumState,
  parastichyCurvePoints,
  wrapDeg,
} from '../models/phyllotaxis-golden-angle'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f59e0b'
const CYAN = '#38e8d6'
const LIME = '#a3e635'
const GOLD = '#fde047'
const CORAL = '#fb7185'
const SLATE = '#7c8aa5'

const START = 1
const MAX_NN_EDGES = 240
export const WORLD_SCALE = 1.18

/**
 * Proper right-handed rotation from model (x, y, z up) to world (x, y up, z):
 * (x, y, z) -> WORLD_SCALE * (x, z - 0.35 * domeHeight, -y), determinant > 0, so anticlockwise
 * spirals in the model remain anticlockwise when viewed from above (+Y).
 */
export const toWorld = ([x, y, z]: Vec3, domeHeight = 0): Vec3 => [
  WORLD_SCALE * x,
  WORLD_SCALE * (z - 0.35 * domeHeight),
  -WORLD_SCALE * y,
]

const signed = (value: number, digits: number) => {
  const fixed = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(fixed) > 0 ? '−' : '+'}${fixed}`
}

const domeSurfaceCache = new Map<string, SpatialSurface>()

function domeSurface(domeHeight: number): SpatialSurface {
  const key = domeHeight.toFixed(4)
  const hit = domeSurfaceCache.get(key)
  if (hit) return hit

  const nr = 14
  const na = 44
  const vertices: Vec3[] = [toWorld([0, 0, domeHeight], domeHeight)]
  const indices: number[] = []

  for (let ir = 1; ir <= nr; ir++) {
    const rho = ir / nr
    const r = CAPITULUM_RADIUS * rho
    const z = domeHeight * (1 - rho * rho)
    for (let ia = 0; ia < na; ia++) {
      const angle = (TAU * ia) / na
      vertices.push(toWorld([r * Math.cos(angle), r * Math.sin(angle), z], domeHeight))
    }
  }

  for (let ia = 0; ia < na; ia++) {
    const next = (ia + 1) % na
    indices.push(0, 1 + ia, 1 + next)
  }
  for (let ir = 1; ir < nr; ir++) {
    const innerBase = 1 + (ir - 1) * na
    const outerBase = 1 + ir * na
    for (let ia = 0; ia < na; ia++) {
      const next = (ia + 1) % na
      const a = innerBase + ia
      const b = innerBase + next
      const c = outerBase + ia
      const d = outerBase + next
      indices.push(a, c, b, b, c, d)
    }
  }

  const surface: SpatialSurface = { vertices, indices, color: SLATE, opacity: 0.22 }
  if (domeSurfaceCache.size > 32) domeSurfaceCache.clear()
  domeSurfaceCache.set(key, surface)
  return surface
}

function domeRing(radius: number, domeHeight: number, segments: number): Vec3[] {
  const rho = Math.min(1, radius / CAPITULUM_RADIUS)
  const z = domeHeight * (1 - rho * rho) + 0.004
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = (TAU * i) / segments
    return toWorld([radius * Math.cos(angle), radius * Math.sin(angle), z], domeHeight)
  })
}

function domeRib(angle: number, domeHeight: number, segments = 12): Vec3[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return Array.from({ length: segments + 1 }, (_, i) => {
    const rho = i / segments
    const r = CAPITULUM_RADIUS * rho
    const z = domeHeight * (1 - rho * rho) + 0.003
    return toWorld([r * cos, r * sin, z], domeHeight)
  })
}

function ageColor(indexZeroBased: number, visibleCount: number): string {
  const ratio = (indexZeroBased + 0.5) / visibleCount
  if (ratio <= 1 / 3) return LIME
  if (ratio <= 2 / 3) return GOLD
  return CORAL
}

export const lesson: SpatialLesson = {
  slug: 'phyllotaxis-golden-angle',
  blogSlug: 'why-a-sunflower-head-counts-in-fibonacci-pairs',
  title: 'Vogel phyllotaxis and Fibonacci spirals',
  category: 'biology',
  description: 'Nudge a plant’s divergence angle half a degree off 137.508 degrees and watch uniform Fibonacci packing shatter into radial spokes.',
  accent: LIME,
  diagram: PhyllotaxisGoldenAngleDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  initialView: 'perspective',
  timelineLabel: 'Animation timeline · capitulum growth from 20 to 120 florets',
  defaults: { alpha: 137.5, dome: 0.55, overlay: 0 },
  controls: [
    { key: 'alpha', label: 'Divergence angle α', min: 135, max: 140, step: 0.05, unit: '°' },
    { key: 'dome', label: 'Dome curvature h₀', min: 0, max: 1.2, step: 0.05 },
    {
      key: 'overlay',
      label: 'Parastichy overlay',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: '(8, 13) & (13, 21)', value: 0 },
        { label: 'Nearest-neighbour links', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Golden angle (137.50°)', params: { alpha: 137.5, dome: 0.55, overlay: 0 } },
    { label: 'Off by half a degree (137.00°)', params: { alpha: 137.0, dome: 0.55, overlay: 0 } },
    { label: '13 radial spokes (138.45°)', params: { alpha: 138.45, dome: 0.55, overlay: 0 } },
    { label: 'Flat Vogel disc (h₀ = 0)', params: { alpha: 137.5, dome: 0, overlay: 0 } },
  ],
  stops: [
    { label: 'Young bud (20 florets)', fraction: 0 },
    { label: 'Mid-growth (45 florets)', fraction: 0.25 },
    { label: 'Mature head (120 florets)', fraction: START },
  ],
  legend: [
    { color: AMBER, label: 'Clockwise parastichy spirals (e.g. 13) or radial spokes' },
    { color: CYAN, label: 'Anticlockwise parastichy spirals (e.g. 21)' },
    { color: LIME, label: 'Youngest florets (meristem apex)' },
    { color: GOLD, label: 'Mid-growth florets' },
    { color: CORAL, label: 'Oldest florets (outer rim) and tightest NN pair' },
    { color: SLATE, label: 'Parabolic capitulum dome' },
  ],
  explanation: 'Each bead is a floret placed by Vogel’s rule r_k = c√k, θ_k = kα on a parabolic dome z_k = h₀(1 − (r_k/R)²), coloured from fresh lime buds at the apex to ripe coral florets at the rim. Amber and cyan curves trace the opposed clockwise and anticlockwise parastichy families detected directly from 3D nearest-neighbour index offsets. Scrub the timeline to grow the head from 20 to 120 florets and watch the dominant pair step up the Fibonacci ladder from (5, 8) through (8, 13) to (13, 21), then nudge α half a degree away from 137.508° to shatter uniform packing into spokes.',
  limitation: 'Vogel’s formula prescribes polar coordinates directly rather than simulating auxin-transport inhibition (PIN1) or mechanical buckling at the shoot apical meristem. The dome maintains constant projected area per floret rather than constant surface area, so increasing dome height stretches the outer rim radially. Real sunflower heads pack 500 to 2,000 florets where higher pairs like (34, 55) and (55, 89) appear; this scene renders 120 florets.',
  readouts(params, fraction = START) {
    const alpha = params.alpha ?? 137.5
    const dome = params.dome ?? 0.55
    const state = capitulumState({ alpha, dome }, fraction)
    const { parastichy } = state
    const parastichyText = parastichy.isRadialSpoke
      ? `${parastichy.cwStride} radial spokes (${signed(parastichy.primaryTwistDeg, 2)}°/step)`
      : parastichy.isFibonacciPair
        ? `(${parastichy.cwStride} CW, ${parastichy.ccwStride} CCW) · Fibonacci pair`
        : `(${parastichy.cwStride} CW, ${parastichy.ccwStride} CCW) · primary ${parastichy.primaryOffset} (${signed(parastichy.primaryTwistDeg, 1)}°/step)`
    return [
      {
        label: 'Packing uniformity (min NN ÷ hex)',
        value: `${state.uniformity.toFixed(4)} (${(state.packingEfficiency * 100).toFixed(1)}% hard-disc area)`,
      },
      {
        label: `Visible parastichies (${state.visibleCount} florets)`,
        value: parastichyText,
      },
      {
        label: 'Nearest-neighbour distance (min / mean)',
        value: `${state.minNNInC.toFixed(3)} / ${state.meanNNInC.toFixed(3)} c (hex ${state.dHexInC.toFixed(3)} c)`,
      },
      {
        label: 'Offset from α_g (137.508°) & dome area',
        value: `Δα ${signed(state.deltaGoldenDeg, 3)}° · A/A₀ ${state.domeAreaRatio.toFixed(3)} · near ${state.bestRational.p}/${state.bestRational.q}`,
      },
    ]
  },
  build(params, phase) {
    const alpha = params.alpha ?? 137.5
    const dome = params.dome ?? 0.55
    const showLinks = (params.overlay ?? 0) >= 0.5
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = capitulumState({ alpha, dome }, fraction)
    const { florets, visibleCount, parastichy } = state

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = [domeSurface(dome)]

    // Subtle dome wireframe: outer rim, mid ring, optional growth front, and 8 radial ribs.
    lines.push({ points: domeRing(CAPITULUM_RADIUS, dome, 64), color: SLATE, opacity: 0.55 })
    lines.push({ points: domeRing(CAPITULUM_RADIUS * 0.5, dome, 48), color: SLATE, opacity: 0.28 })
    if (visibleCount < MAX_FLORETS) {
      const frontRadius = VOGEL_SCALE * Math.sqrt(visibleCount)
      lines.push({ points: domeRing(frontRadius, dome, 48), color: SLATE, opacity: 0.45 })
    }
    for (let i = 0; i < 8; i++) {
      lines.push({ points: domeRib((TAU * i) / 8, dome, 12), color: SLATE, opacity: 0.16 })
    }

    // Glowing age-coloured floret beads seated along the parabolic dome.
    for (let i = 0; i < visibleCount; i++) {
      const floret = florets[i]
      const pos: Vec3 = [floret.position[0], floret.position[1], floret.position[2] + 0.015]
      points.push({
        position: toWorld(pos, dome),
        color: ageColor(i, visibleCount),
        size: 0.05 + 0.028 * floret.age,
      })
    }

    if (!showLinks) {
      // Smooth dome-draped parastichy curves for the detected CW/spoke and CCW families.
      const cwStride = parastichy.cwStride
      if (cwStride >= 1 && cwStride <= 60) {
        const opacity = parastichy.isRadialSpoke ? 0.96 : 0.9
        for (let s = 1; s <= cwStride; s++) {
          const pts = parastichyCurvePoints(s, cwStride, visibleCount, alpha, dome, 4, 0.009)
          if (pts.length >= 2) lines.push({ points: pts.map(p => toWorld(p, dome)), color: AMBER, opacity })
        }
      }
      const ccwStride = parastichy.ccwStride
      const drawCCW = ccwStride >= 1 && ccwStride <= 60 && (!parastichy.isRadialSpoke || ccwStride <= 24)
      if (drawCCW) {
        const opacity = parastichy.isRadialSpoke ? 0.28 : 0.86
        for (let s = 1; s <= ccwStride; s++) {
          const pts = parastichyCurvePoints(s, ccwStride, visibleCount, alpha, dome, 4, 0.011)
          if (pts.length >= 2) lines.push({ points: pts.map(p => toWorld(p, dome)), color: CYAN, opacity })
        }
      }
    } else {
      // Nearest-neighbour link web on the dome: deduplicated 1st-NN, CW-NN and CCW-NN edges.
      const seen = new Set<number>()
      const addEdge = (aIdx: number, bIdx: number, color: string, opacity: number) => {
        if (aIdx < 0 || bIdx < 0 || aIdx === bIdx || seen.size >= MAX_NN_EDGES) return
        const lo = Math.min(aIdx, bIdx)
        const hi = Math.max(aIdx, bIdx)
        const edgeKey = lo * MAX_FLORETS + hi
        if (seen.has(edgeKey)) return
        seen.add(edgeKey)
        const a = florets[lo].position
        const b = florets[hi].position
        const mx = 0.5 * (a[0] + b[0])
        const my = 0.5 * (a[1] + b[1])
        const mRho2 = Math.min(1, (mx * mx + my * my) / (CAPITULUM_RADIUS * CAPITULUM_RADIUS))
        const mz = dome * (1 - mRho2) + 0.014
        lines.push({
          points: [
            toWorld([a[0], a[1], a[2] + 0.014], dome),
            toWorld([mx, my, mz], dome),
            toWorld([b[0], b[1], b[2] + 0.014], dome),
          ],
          color,
          opacity,
        })
      }

      // Highlight the global tightest nearest-neighbour bottleneck pair first.
      addEdge(state.minPair[0] - 1, state.minPair[1] - 1, CORAL, 1)

      for (let i = 0; i < visibleCount; i++) {
        const f = florets[i]
        const twist1 = wrapDeg(Math.abs(f.nn1Index - i) * alpha)
        addEdge(i, f.nn1Index, twist1 > 0.25 ? CYAN : AMBER, 0.85)
      }
      for (let i = 0; i < visibleCount; i++) {
        const f = florets[i]
        if (f.nnCWIndex >= 0) addEdge(i, f.nnCWIndex, AMBER, 0.55)
        if (f.nnCCWIndex >= 0) addEdge(i, f.nnCCWIndex, CYAN, 0.55)
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'golden-capitulum', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'radial-spokes-collapse', kind: 'scene', params: { alpha: 138.45 }, fraction: START, view: 'top' },
  { name: 'packing-uniformity-plate', kind: 'plate', params: { alpha: 137.0 }, fraction: START },
]
