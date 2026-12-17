import { MatchedFilterChirpDiagram } from '../../../../components/lab/spatial/diagrams/matched-filter-chirp'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DOPPLER_MAX,
  SURFACE_TAU_MAX,
  ambiguityMagnitude,
  chirpState,
  cwAmbiguityMagnitude,
  ridgeDelay,
  sinc,
} from '../models/matched-filter-chirp'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#38e8d8'
const CORAL = '#ff6b6b'
const VIOLET = '#a78bfa'
const SLATE = '#8fa3bf'

export const WORLD_TAU_HALF = 2.4
export const WORLD_DOPPLER_HALF = 2.2
export const FLOOR_Y = -1.05
export const HEIGHT_SCALE = 2.4
export const SLICE_PLANE_HEIGHT = 2.55
const START = 0.5

/** Map dimensionless delay tau/T, Doppler f_d*T, and magnitude |chi| into world coordinates inside ±2.5. */
export function toWorld(tau: number, doppler: number, magnitude: number): Vec3 {
  const x = (tau / SURFACE_TAU_MAX) * WORLD_TAU_HALF
  const y = FLOOR_Y + HEIGHT_SCALE * magnitude
  const z = (doppler / DOPPLER_MAX) * WORLD_DOPPLER_HALF
  return [x, y, z]
}

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const minus = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value
  return `${clean < 0 ? '−' : ''}${Math.abs(clean).toFixed(digits)}`
}

/** Smooth monotonic clustering [0, 1] -> [0, 1] resolving both the sharp knife ridge and outer sidelobes cleanly. */
const cluster = (u: number) => 0.52 * u + 0.48 * u * u

/** Precompute the exact -3 dB (|chi_CW| = 1/sqrt(2)) footprint oval of an unmodulated pulse on the floor. */
const CW_FOOTPRINT_POINTS: Vec3[] = (() => {
  const tauLimit = 1 - Math.SQRT1_2
  const halfSamples = 32
  const upper: Vec3[] = []
  const lower: Vec3[] = []
  for (let i = 0; i <= halfSamples; i++) {
    const theta = (Math.PI * i) / halfSamples
    const tau = -tauLimit * Math.cos(theta)
    const overlap = 1 - Math.abs(tau)
    const targetSinc = Math.SQRT1_2 / overlap
    let nu = 0
    if (targetSinc < 1) {
      let lo = 0
      let hi = 0.99
      for (let iter = 0; iter < 32; iter++) {
        const mid = 0.5 * (lo + hi)
        if (sinc(mid) > targetSinc) lo = mid
        else hi = mid
      }
      nu = (0.5 * (lo + hi)) / overlap
    }
    upper.push(toWorld(tau, nu, 0.005))
    lower.push(toWorld(tau, -nu, 0.005))
  }
  return [...upper, ...lower.reverse()]
})()

/** Precompute the unmodulated CW zero-Doppler triangular envelope curve. */
const CW_ROOF_POINTS: Vec3[] = Array.from({ length: 49 }, (_, i) => {
  const tau = -SURFACE_TAU_MAX + (2 * SURFACE_TAU_MAX * i) / 48
  return toWorld(tau, 0, cwAmbiguityMagnitude(tau, 0))
})

type CachedSurface = {
  surface: SpatialSurface
  isoDopplerLines: SpatialLine[]
  ridgeRibs: SpatialLine[]
  floorTrace: SpatialLine[]
}

const surfaceCache = new Map<string, CachedSurface>()

/**
 * Build and cache the ridge-aligned 3D Woodward ambiguity surface mesh and contours for (bt, window).
 * Aligning the central column s = 0 directly onto tau = -f_d / B keeps the knife ridge crisp without
 * sawtooth aliasing even at BT = 64 while staying well inside the 6000-triangle budget.
 */
function ambiguitySurfaceGeometry(bt: number, window: number): CachedSurface {
  const winKind = window >= 0.5 ? 1 : 0
  const key = `${bt}|${winKind}`
  const hit = surfaceCache.get(key)
  if (hit) return hit

  const nNu = 28
  const nS = 84
  const cols = nS + 1
  const vertices: Vec3[] = []
  const indices: number[] = []
  const grid: Vec3[][] = []

  for (let j = 0; j <= nNu; j++) {
    const nu = -DOPPLER_MAX + (2 * DOPPLER_MAX * j) / nNu
    const rawCentre = ridgeDelay(nu, bt)
    const centre = Math.max(-SURFACE_TAU_MAX * 0.92, Math.min(SURFACE_TAU_MAX * 0.92, rawCentre))
    const row: Vec3[] = []
    for (let i = 0; i <= nS; i++) {
      const s = -1 + (2 * i) / nS
      const tau =
        s >= 0
          ? centre + (SURFACE_TAU_MAX - centre) * cluster(s)
          : centre - (centre + SURFACE_TAU_MAX) * cluster(-s)
      const mag = ambiguityMagnitude(tau, nu, bt, winKind)
      const pt = toWorld(tau, nu, mag)
      vertices.push(pt)
      row.push(pt)
    }
    grid.push(row)
  }

  for (let j = 0; j < nNu; j++) {
    for (let i = 0; i < nS; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = (j + 1) * cols + i
      const d = c + 1
      indices.push(a, b, c, c, b, d)
    }
  }

  const isoDopplerLines: SpatialLine[] = []
  for (let j = 0; j <= nNu; j += 2) {
    isoDopplerLines.push({
      points: grid[j],
      color: AMBER,
      opacity: j === nNu / 2 ? 0.62 : 0.34,
    })
  }

  // Exact knife-ridge crest plus parallel half-power shoulder rails at constant offset ±0.443 / BT.
  const ridgeRibs: SpatialLine[] = []
  const halfPowerOffset = (winKind === 1 ? 0.65 : 0.443) / bt
  for (const offset of [-halfPowerOffset, 0, halfPowerOffset]) {
    const pts: Vec3[] = []
    for (let j = 0; j <= 44; j++) {
      const nu = -DOPPLER_MAX + (2 * DOPPLER_MAX * j) / 44
      const tau = ridgeDelay(nu, bt) + offset
      if (Math.abs(tau) <= SURFACE_TAU_MAX) {
        pts.push(toWorld(tau, nu, ambiguityMagnitude(tau, nu, bt, winKind)))
      }
    }
    if (pts.length >= 2) {
      ridgeRibs.push({ points: pts, color: AMBER, opacity: offset === 0 ? 1 : 0.5 })
    }
  }

  // Exact analytical sheared ridge trace projected onto the delay-Doppler floor, plus ±1/(2 BT) corridor walls.
  const floorTrace: SpatialLine[] = []
  const halfWidth = 0.5 / bt
  for (const shift of [0, -halfWidth, halfWidth]) {
    const pts: Vec3[] = []
    for (let j = 0; j <= 40; j++) {
      const nu = -DOPPLER_MAX + (2 * DOPPLER_MAX * j) / 40
      const tau = ridgeDelay(nu, bt) + shift
      if (Math.abs(tau) <= SURFACE_TAU_MAX) pts.push(toWorld(tau, nu, 0.004))
    }
    if (pts.length >= 2) {
      floorTrace.push({ points: pts, color: AMBER, opacity: shift === 0 ? 0.72 : 0.35 })
    }
  }

  const built: CachedSurface = {
    surface: { vertices, indices, color: AMBER, opacity: 0.15 },
    isoDopplerLines,
    ridgeRibs,
    floorTrace,
  }
  if (surfaceCache.size > 32) surfaceCache.clear()
  surfaceCache.set(key, built)
  return built
}

/** Build the high-resolution active Doppler slice curve and translucent curtain underneath it. */
function buildActiveSlice(bt: number, doppler: number, window: number, peakTau: number): {
  curve: Vec3[]
  curtain: SpatialSurface
} {
  const n = 112
  const clampedPeak = Math.max(-SURFACE_TAU_MAX * 0.94, Math.min(SURFACE_TAU_MAX * 0.94, peakTau))
  const curve: Vec3[] = []
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= n; i++) {
    const s = -1 + (2 * i) / n
    const tau =
      s >= 0
        ? clampedPeak + (SURFACE_TAU_MAX - clampedPeak) * cluster(s)
        : clampedPeak - (clampedPeak + SURFACE_TAU_MAX) * cluster(-s)
    const mag = ambiguityMagnitude(tau, doppler, bt, window)
    const top = toWorld(tau, doppler, mag)
    const bot = toWorld(tau, doppler, 0)
    curve.push(top)
    vertices.push(bot, top)
    if (i < n) {
      const k = 2 * i
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  return {
    curve,
    curtain: { vertices, indices, color: CYAN, opacity: 0.18 },
  }
}

/** Static reference frame: delay/Doppler floor rectangle, crosshairs, and vertical |chi| axis post. */
const REFERENCE_FRAME_LINES: SpatialLine[] = (() => {
  const lines: SpatialLine[] = []
  const y0 = FLOOR_Y
  const x = WORLD_TAU_HALF
  const z = WORLD_DOPPLER_HALF
  // Floor perimeter and central axes.
  lines.push({
    points: [[-x, y0, -z], [x, y0, -z], [x, y0, z], [-x, y0, z], [-x, y0, -z]],
    color: SLATE,
    opacity: 0.55,
  })
  lines.push({ points: [[-x, y0, 0], [x, y0, 0]], color: SLATE, opacity: 0.45 })
  lines.push({ points: [[0, y0, -z], [0, y0, z]], color: SLATE, opacity: 0.45 })
  // Subtle grid ticks at tau = ±0.16 T and f_d T = ±2.
  for (const frac of [-0.5, 0.5]) {
    lines.push({ points: [[frac * x, y0, -z], [frac * x, y0, z]], color: SLATE, opacity: 0.22 })
    lines.push({ points: [[-x, y0, frac * z], [x, y0, frac * z]], color: SLATE, opacity: 0.22 })
  }
  // Vertical magnitude axis at back-left corner with ticks at 0.217 (-13.3 dB), 0.5, and 1.0.
  lines.push({ points: [[-x, y0, -z], [-x, y0 + HEIGHT_SCALE, -z]], color: SLATE, opacity: 0.6 })
  for (const level of [0.2172, 0.5, 1]) {
    const y = y0 + HEIGHT_SCALE * level
    lines.push({ points: [[-x, y, -z], [-x + 0.14, y, -z]], color: SLATE, opacity: 0.55 })
  }
  return lines
})()

export const lesson: SpatialLesson = {
  slug: 'matched-filter-chirp',
  blogSlug: 'how-radar-sees-a-pulse-buried-below-the-noise',
  title: 'Linear FM chirp pulse compression',
  description: 'Compress a long noisy frequency-swept pulse into a sharp spike and inspect its sheared Woodward ambiguity ridge.',
  category: 'engineering',
  accent: AMBER,
  diagram: MatchedFilterChirpDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · correlator delay lag τ/T (−0.25 to +0.25)',
  defaults: { bt: 32, doppler: 0, window: 0 },
  controls: [
    { key: 'bt', label: 'Time-bandwidth product BT', min: 4, max: 64, step: 2 },
    { key: 'doppler', label: 'Doppler shift f_d·T', min: -4, max: 4, step: 0.25, unit: 'cycles' },
    {
      key: 'window',
      label: 'Receiver window',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Rectangular', value: 0 },
        { label: 'Hamming', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Buried echo rescue (BT = 40)', params: { bt: 40, doppler: 0, window: 0 } },
    { label: 'Weak compression (BT = 4)', params: { bt: 4, doppler: 0, window: 0 } },
    { label: 'Approaching target (f_d·T = +2.5)', params: { bt: 32, doppler: 2.5, window: 0 } },
    { label: 'Hamming taper (BT = 64)', params: { bt: 64, doppler: 0, window: 1 } },
  ],
  stops: [
    { label: 'Early lag (−0.25 T)', fraction: 0 },
    { label: 'Zero lag (τ = 0)', fraction: START },
    { label: 'Late lag (+0.25 T)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Chirp ambiguity surface |χ(τ, f_d)| and sheared knife ridge' },
    { color: CYAN, label: 'Active Doppler slice plane f_d·T and shifted compressed peak' },
    { color: CORAL, label: 'Correlator lag probe τ sweeping along the active slice' },
    { color: VIOLET, label: 'Unmodulated pulse (B = 0): wide triangle and −3 dB footprint' },
    { color: SLATE, label: 'Delay τ/T, Doppler f_d·T, and magnitude axes' },
  ],
  explanation: 'The amber mountain is the exact Woodward ambiguity surface |χ(τ, f_d)| of a linear FM chirp over delay τ/T and Doppler shift f_d·T. Sweeping frequency linearly across the pulse shears the blunt violet triangle of an unmodulated pulse into a razor-thin diagonal knife ridge of width 1/B while conserving total volume. The glowing cyan vertical plane cuts the surface at the active Doppler shift, exposing range-Doppler coupling: a moving target slides the compressed peak sideways along τ_peak = −(T/B) f_d. Scrubbing the timeline moves the coral correlator probe across delay lag on that active slice.',
  limitation: 'Baseband complex-envelope model with unit pulse duration T = 1 and ideal constant-modulus transmission. The Hamming option tapers only the receiver reference filter (matching real saturated radar transmitters) and accounts for its exact −1.34 dB mismatch loss and finite-BT overlap twist. Real radar receivers add discrete ADC quantisation, clutter, range-straddling loss, and carrier-frequency Doppler stretch neglected under the narrowband assumption B ≪ f_c.',
  readouts(params, fraction = START) {
    const state = chirpState({ bt: params.bt, doppler: params.doppler, window: params.window }, fraction)
    return [
      {
        label: 'SNR gain & −6 dB echo output',
        value: `${signed(state.gainDb, 2)} dB → ${signed(state.outputSnrDb, 2)} dB out`,
      },
      {
        label: 'Compressed width (1/B · −3 dB)',
        value: `${state.rayleighWidthT.toFixed(4)} T · ${state.width3dBT.toFixed(4)} T`,
      },
      {
        label: 'Peak sidelobe & ridge delay',
        value: `${minus(state.pslDb, 2)} dB · peak τ ${minus(state.peakTau, 4)} T`,
      },
      {
        label: 'Correlator probe at active lag',
        value: `τ ${minus(state.scanTau, 3)} T · |χ| ${state.scanMagnitude.toFixed(3)} (${minus(state.scanDb, 1)} dB)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = chirpState({ bt: params.bt, doppler: params.doppler, window: params.window }, fraction)
    const { bt, doppler, window } = state

    const cached = ambiguitySurfaceGeometry(bt, window.kind)
    const activeSlice = buildActiveSlice(bt, doppler, window.kind, state.peakTau)

    const zPlane = (doppler / DOPPLER_MAX) * WORLD_DOPPLER_HALF
    const planeTopY = FLOOR_Y + SLICE_PLANE_HEIGHT
    const slicePlane: SpatialSurface = {
      vertices: [
        [-WORLD_TAU_HALF, FLOOR_Y, zPlane],
        [WORLD_TAU_HALF, FLOOR_Y, zPlane],
        [WORLD_TAU_HALF, planeTopY, zPlane],
        [-WORLD_TAU_HALF, planeTopY, zPlane],
      ],
      indices: [0, 1, 2, 0, 2, 3],
      color: CYAN,
      opacity: 0.08,
    }

    const lines: SpatialLine[] = [
      ...REFERENCE_FRAME_LINES,
      ...cached.isoDopplerLines,
      ...cached.ridgeRibs,
      ...cached.floorTrace,
      // Unmodulated CW comparison (violet): broad triangular roof at f_d = 0, edge posts, and -3 dB footprint.
      { points: CW_ROOF_POINTS, color: VIOLET, opacity: 0.85 },
      { points: CW_FOOTPRINT_POINTS, color: VIOLET, opacity: 0.72 },
      { points: [toWorld(-SURFACE_TAU_MAX, 0, 0), toWorld(-SURFACE_TAU_MAX, 0, cwAmbiguityMagnitude(-SURFACE_TAU_MAX, 0))], color: VIOLET, opacity: 0.42 },
      { points: [toWorld(SURFACE_TAU_MAX, 0, 0), toWorld(SURFACE_TAU_MAX, 0, cwAmbiguityMagnitude(SURFACE_TAU_MAX, 0))], color: VIOLET, opacity: 0.42 },
      // Active Doppler slice plane border and intersection profile (cyan).
      {
        points: [
          [-WORLD_TAU_HALF, FLOOR_Y, zPlane],
          [WORLD_TAU_HALF, FLOOR_Y, zPlane],
          [WORLD_TAU_HALF, planeTopY, zPlane],
          [-WORLD_TAU_HALF, planeTopY, zPlane],
          [-WORLD_TAU_HALF, FLOOR_Y, zPlane],
        ],
        color: CYAN,
        opacity: 0.55,
      },
      { points: activeSlice.curve, color: CYAN, opacity: 1 },
    ]

    const clampedPeakTau = Math.max(-SURFACE_TAU_MAX, Math.min(SURFACE_TAU_MAX, state.peakTau))
    const peakPoint = toWorld(clampedPeakTau, doppler, ambiguityMagnitude(clampedPeakTau, doppler, bt, window.kind))
    const peakFloor = toWorld(clampedPeakTau, doppler, 0)
    lines.push({ points: [peakFloor, peakPoint], color: CYAN, opacity: 0.78 })
    if (Math.abs(clampedPeakTau) > 1e-4) {
      lines.push({ points: [toWorld(0, doppler, 0.008), toWorld(clampedPeakTau, doppler, 0.008)], color: CYAN, opacity: 0.9 })
    }

    // Correlator lag probe (coral) inside the active Doppler plane.
    const probePoint = toWorld(state.scanTau, doppler, state.scanMagnitude)
    const probeFloor = toWorld(state.scanTau, doppler, 0)
    const probeTop: Vec3 = [probeFloor[0], planeTopY, zPlane]
    lines.push(
      { points: [probeFloor, probeTop], color: CORAL, opacity: 0.38 },
      { points: [probeFloor, probePoint], color: CORAL, opacity: 0.95 },
      { points: [[probeFloor[0] - 0.1, FLOOR_Y + 0.01, zPlane], [probeFloor[0] + 0.1, FLOOR_Y + 0.01, zPlane]], color: CORAL, opacity: 0.85 },
    )

    const points: SpatialPoint[] = [
      { position: toWorld(0, 0, state.zeroDopplerPeak), color: AMBER, size: 0.055 },
      { position: toWorld(0, 0, 1), color: VIOLET, size: 0.045 },
      { position: toWorld(0, 0, 0), color: SLATE, size: 0.04 },
      { position: peakPoint, color: CYAN, size: 0.07 },
      { position: peakFloor, color: CYAN, size: 0.048 },
      { position: probePoint, color: CORAL, size: 0.082 },
      { position: probeFloor, color: CORAL, size: 0.048 },
    ]

    return {
      lines,
      surfaces: [cached.surface, slicePlane, activeSlice.curtain],
      points,
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'ambiguity-knife-ridge', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'doppler-coupled-slice', kind: 'scene', params: { bt: 32, doppler: 2.5, window: 0 }, fraction: START, view: 'perspective' },
  { name: 'chirp-compression-plate', kind: 'plate', params: { bt: 32, doppler: 2.5, window: 1 }, fraction: START },
]
