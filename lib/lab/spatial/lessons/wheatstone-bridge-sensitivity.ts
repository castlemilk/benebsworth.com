import { WheatstoneBridgeDiagram } from '../../../../components/lab/spatial/diagrams/wheatstone-bridge-sensitivity'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  bridgeSurfaceVoltage, configLabel, fixed, solveBridge, wheatstoneState,
  type BridgeConfig, type WheatstoneInput,
} from '../models/wheatstone-bridge-sensitivity'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'
const LIME = '#bef264'

/** Entry inspection fraction: nominal supply (zero sinusoidal ripple). */
export const START = 0
export const STAGE_LIMIT = 2.95

/** Resistance-ratio domain [0.5, 1.5] mapped to ±2.0 world units. */
const RATIO_MIN = 0.5
const RATIO_MAX = 1.5
const PLANE_HALF = 2.0
/** Vertical scale: world units per volt (kept inside ±2.1 even at max full-bridge surge). */
export const VOLT_SCALE = 0.36

const inputOf = (params: SpatialParams): WheatstoneInput => ({
  deltaPct: params.deltaPct,
  config: (params.config === 2 || params.config === 4 ? params.config : 1) as BridgeConfig,
  supplyDriftPct: params.supplyDriftPct,
  loadRatio: params.loadRatio,
})

/** Map (r_x = R₂/R₀, r_3 = R₄/R₀, voltage V) into world coordinates. */
export const bridgeToWorld = (rx: number, r3Ratio: number, voltage: number): Vec3 => [
  PLANE_HALF * ((rx - 1) / 0.5),
  VOLT_SCALE * voltage,
  PLANE_HALF * ((r3Ratio - 1) / 0.5),
]

/** Build the curved quarter-bridge output surface V_out(r_x, r_3) over [0.5, 1.5]². */
function quarterSurface(vSupply: number, loadRatio: number, n = 16): { surface: SpatialSurface; grid: SpatialLine[] } {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= n; j++) {
    const r3Ratio = RATIO_MIN + (RATIO_MAX - RATIO_MIN) * (j / n)
    for (let i = 0; i <= n; i++) {
      const rx = RATIO_MIN + (RATIO_MAX - RATIO_MIN) * (i / n)
      const v = bridgeSurfaceVoltage(rx, r3Ratio, vSupply, loadRatio)
      vertices.push(bridgeToWorld(rx, r3Ratio, v))
    }
  }
  const stride = n + 1
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * stride + i
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }

  const grid: SpatialLine[] = []
  for (const frac of [0, 0.25, 0.75, 1]) {
    const rFixed = RATIO_MIN + (RATIO_MAX - RATIO_MIN) * frac
    const rowPts: Vec3[] = []
    const colPts: Vec3[] = []
    for (let k = 0; k <= 24; k++) {
      const rVar = RATIO_MIN + (RATIO_MAX - RATIO_MIN) * (k / 24)
      rowPts.push(bridgeToWorld(rVar, rFixed, bridgeSurfaceVoltage(rVar, rFixed, vSupply, loadRatio)))
      colPts.push(bridgeToWorld(rFixed, rVar, bridgeSurfaceVoltage(rFixed, rVar, vSupply, loadRatio)))
    }
    grid.push({ points: rowPts, color: AMBER, opacity: frac === 0 || frac === 1 ? 0.55 : 0.22 })
    grid.push({ points: colPts, color: AMBER, opacity: frac === 0 || frac === 1 ? 0.55 : 0.22 })
  }

  return {
    surface: { vertices, indices, color: AMBER, opacity: 0.16 },
    grid,
  }
}

export const lesson: SpatialLesson = {
  slug: 'wheatstone-bridge-sensitivity',
  blogSlug: 'why-a-balanced-bridge-measures-one-part-in-a-million',
  title: 'Wheatstone bridge and null sensitivity',
  category: 'engineering',
  description: 'Balance two voltage dividers so supply drift vanishes at 0.0000 V, then compare curved quarter-bridge sag (−4.76% at δ = +10%) against exact push-pull linearity.',
  accent: AMBER,
  diagram: WheatstoneBridgeDiagram,
  cameraDistance: 7.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · ±20% supply-voltage ripple cycle testing null rejection',
  defaults: { deltaPct: 10, config: 1, supplyDriftPct: 0, loadRatio: 1000 },
  controls: [
    { key: 'deltaPct', label: 'Fractional resistance change δ', min: -40, max: 40, step: 1, unit: '%' },
    {
      key: 'config',
      label: 'Bridge configuration',
      min: 1,
      max: 4,
      step: 1,
      choices: [
        { label: 'Quarter (1 active)', value: 1 },
        { label: 'Half push-pull (2 active)', value: 2 },
        { label: 'Full (4 active)', value: 4 },
      ],
    },
    { key: 'supplyDriftPct', label: 'Supply drift ΔVs (from 10 V)', min: -20, max: 20, step: 1, unit: '%' },
    { key: 'loadRatio', label: 'Detector load ratio Rg / R₀', min: 1, max: 1000, step: 1 },
  ],
  presets: [
    { label: 'Quarter-bridge strain (δ = +10%)', params: { deltaPct: 10, config: 1, supplyDriftPct: 0, loadRatio: 1000 } },
    { label: 'Balanced null (supply drift test)', params: { deltaPct: 0, config: 1, supplyDriftPct: 20, loadRatio: 1000 } },
    { label: 'Half-bridge push-pull (exact linear)', params: { deltaPct: 10, config: 2, supplyDriftPct: 0, loadRatio: 1000 } },
    { label: 'Full-bridge loaded (Rg = 2 R0)', params: { deltaPct: 10, config: 4, supplyDriftPct: 0, loadRatio: 2 } },
  ],
  stops: [
    { label: 'Nominal supply', fraction: 0 },
    { label: 'Supply +14% rise', fraction: 0.125 },
    { label: 'Supply +20% surge', fraction: 0.25 },
    { label: 'Supply −20% sag', fraction: 0.75 },
  ],
  legend: [
    { color: BLUE, label: 'Zero-output plane (V_out = 0) over ratios R₂/R₀ and R₄/R₀' },
    { color: AMBER, label: 'Quarter-bridge output surface V_out(R₂/R₀, R₄/R₀) and δ slice' },
    { color: CYAN, label: 'Balanced null diagonal (R₂ = R₄) pinned at 0.0000 V under supply drift' },
    { color: ROSE, label: 'Linear push-pull full-bridge response along opposite strain (+δ, −δ)' },
    { color: VIOLET, label: 'Small-signal linear tangent to the active bridge at δ = 0' },
    { color: LIME, label: 'Live operating point and voltage stem at current δ and supply phase' },
  ],
  explanation: 'A Wheatstone bridge subtracts two resistor dividers driven by the same excitation V_s. Over the resistance-ratio plane (R₂/R₀, R₄/R₀), the amber surface shows the bridge output V_out. Where the two ratios match (R₂ = R₄), the surface cuts the blue zero-voltage plane along the cyan diagonal. Press Play to ripple the supply ±20%: the entire amber surface rocks up and down around that cyan hinge, yet every point on the null line stays at 0.0000 V. Away from balance, a single active gauge (quarter-bridge) bends below its violet linear tangent because the active divider current falls as R₂ grows: V_th = V_s δ / (4 + 2δ), sagging by −4.76% at δ = +10%. Pairing opposite-sign gauges in a half- or full-bridge holds each divider sum constant at 2R₀, cancelling nonlinearity completely and multiplying sensitivity by 2× or 4× along the straight rose line.',
  limitation: 'Ideal lumped-element DC bridge with matched nominal arms R₀ = 350 Ω, zero lead-wire resistance, zero thermal EMF, zero self-heating and purely resistive detector input impedance R_g. Real microstrain measurements also face Johnson–Nyquist thermal noise (about 2.4 nV/√Hz across a 350 Ω bridge at room temperature), amplifier offset drift, gauge transverse sensitivity and lead-wire temperature mismatch (addressed in practice with three-wire quarter-bridges and AC carrier excitation).',
  readouts(params, fraction = START) {
    const state = wheatstoneState(inputOf(params), fraction)
    const { live, vSupplyLive, input } = state
    const signDelta = input.deltaPct > 0 ? '+' : ''
    return [
      {
        label: `Bridge output (${configLabel(input.config)}, δ = ${signDelta}${fixed(input.deltaPct, 0)}%)`,
        value: `V_out = ${fixed(live.vOut, 4)} V (open-circuit V_th = ${fixed(live.vTh, 4)} V)`,
      },
      {
        label: 'Live excitation and node voltages',
        value: `V_s = ${fixed(vSupplyLive, 2)} V · V_A ${fixed(live.vA, 4)} V, V_B ${fixed(live.vB, 4)} V`,
      },
      {
        label: 'Nonlinearity vs small-signal linear tangent',
        value: `${fixed(live.nonlinearityPct, 2)}% (linear V_lin = ${fixed(live.vLinear, 4)} V)`,
      },
      {
        label: `Thévenin source and sensitivity (Rg = ${input.loadRatio} R₀)`,
        value: `R_th = ${fixed(live.rTh, 2)} Ω (load ${fixed(live.loadingDropPct, 2)}%) · ${fixed(live.microvoltsPerPpm, 3)} µV/ppm`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = wheatstoneState(inputOf(params), fraction)
    const { input, delta, vSupplyLive, live } = state
    const { config, loadRatio } = input

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Horizontal zero-voltage reference plane (V_out = 0) over [0.5, 1.5]².
    const c00 = bridgeToWorld(RATIO_MIN, RATIO_MIN, 0)
    const c10 = bridgeToWorld(RATIO_MAX, RATIO_MIN, 0)
    const c11 = bridgeToWorld(RATIO_MAX, RATIO_MAX, 0)
    const c01 = bridgeToWorld(RATIO_MIN, RATIO_MAX, 0)
    surfaces.push({ vertices: [c00, c10, c11, c01], indices: [0, 1, 2, 0, 2, 3], color: BLUE, opacity: 0.08 })
    lines.push({ points: [c00, c10, c11, c01, c00], color: BLUE, opacity: 0.6 })
    // Cross-axes at r_x = 1 and r_3 = 1 on the zero plane.
    lines.push(
      { points: [bridgeToWorld(RATIO_MIN, 1, 0), bridgeToWorld(RATIO_MAX, 1, 0)], color: BLUE, opacity: 0.35 },
      { points: [bridgeToWorld(1, RATIO_MIN, 0), bridgeToWorld(1, RATIO_MAX, 0)], color: BLUE, opacity: 0.35 },
    )

    // 2. Curved quarter-bridge 3D surface V_out(r_x, r_3).
    const { surface, grid } = quarterSurface(vSupplyLive, loadRatio)
    surfaces.push(surface)
    lines.push(...grid)

    // 3. Cyan diagonal null line r_x = r_3 pinned at V_out = 0.0000 V.
    lines.push({ points: [c00, c11], color: CYAN, opacity: 1 })
    points.push({ position: bridgeToWorld(1, 1, 0), color: CYAN, size: 0.055 })

    // 4. Curved quarter-bridge slice along r_3 = 1 (δ ∈ [−0.45, +0.45]).
    const sliceSamples = 40
    const quarterSlice: Vec3[] = []
    const fullDiag: Vec3[] = []
    const activeLinear: Vec3[] = []
    const loadScaleZero = loadRatio / (loadRatio + 1)

    for (let i = 0; i <= sliceSamples; i++) {
      const d = -0.45 + 0.9 * (i / sliceSamples)
      const qRead = solveBridge(d, 1, vSupplyLive, loadRatio)
      quarterSlice.push(bridgeToWorld(1 + d, 1, qRead.vOut))

      const fRead = solveBridge(d, 4, vSupplyLive, loadRatio)
      fullDiag.push(bridgeToWorld(1 + d, 1 - d, fRead.vOut))

      const vLinLoaded = ((config * vSupplyLive * d) / 4) * loadScaleZero
      const r3AtConfig = config === 4 ? 1 - d : 1
      activeLinear.push(bridgeToWorld(1 + d, r3AtConfig, vLinLoaded))
    }
    lines.push({ points: quarterSlice, color: AMBER, opacity: 1 })
    lines.push({ points: fullDiag, color: ROSE, opacity: 0.95 })
    lines.push({ points: activeLinear, color: VIOLET, opacity: 0.9 })

    // When half-bridge is active, also draw its straight line along r_3 = 1 in rose so the operating point rides it.
    if (config === 2) {
      const halfSlice: Vec3[] = []
      for (let i = 0; i <= sliceSamples; i++) {
        const d = -0.45 + 0.9 * (i / sliceSamples)
        const hRead = solveBridge(d, 2, vSupplyLive, loadRatio)
        halfSlice.push(bridgeToWorld(1 + d, 1, hRead.vOut))
      }
      lines.push({ points: halfSlice, color: ROSE, opacity: 1 })
    }

    // 5. Live operating point and vertical drop stem to the V = 0 reference plane.
    const opRx = 1 + delta
    const opR3 = config === 4 ? 1 - delta : 1
    const opBase = bridgeToWorld(opRx, opR3, 0)
    const opPos = bridgeToWorld(opRx, opR3, live.vOut)
    lines.push({ points: [opBase, opPos], color: LIME, opacity: 0.95 })
    points.push({ position: opPos, color: LIME, size: 0.085 })
    points.push({ position: opBase, color: LIME, size: 0.045 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'quarter-bridge-surface', kind: 'scene', fraction: 0, view: 'perspective' },
  { name: 'balanced-null-surge', kind: 'scene', params: { deltaPct: 0, config: 1, supplyDriftPct: 20, loadRatio: 1000 }, fraction: 0.25, view: 'perspective' },
  { name: 'schematic-and-nonlinearity', kind: 'plate', fraction: 0 },
]
