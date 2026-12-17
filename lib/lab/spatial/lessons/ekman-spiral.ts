import { EkmanSpiralDiagram } from '../../../../components/lab/spatial/diagrams/ekman-spiral'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  E_FOLD_FRACTION, REVERSAL_FRACTION, ekmanState,
  type EkmanControls,
} from '../models/ekman-spiral'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const SKY = '#38bdf8'
const WHITE = '#eff8ff'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const GREY = '#9199ae'

const START = E_FOLD_FRACTION
const Y_TOP = 1.80
const Y_WIND = 2.02
const Y_BASE = -2.02
const REF_DE = 19.6945

const asControls = (params: Record<string, number>): EkmanControls => ({
  latitude: params.latitude,
  viscosity: params.viscosity,
  hemisphere: params.hemisphere,
})

/**
 * Map right-handed geophysical vector (east, north, up) into Three.js world (X east, Y up, Z south).
 * Jacobian determinant is +1, so clockwise turning viewed from above in the Northern Hemisphere
 * appears clockwise viewed from above (+Y) in the 3D scene and in the Top camera view.
 */
export const toWorld = ([east, north, up]: Vec3): Vec3 => [east, up, north === 0 ? 0 : -north]

/** Horizontal-plane arrow in Three.js world space (wings lie in the XZ plane for crisp top views). */
function horizontalArrow(from: Vec3, to: Vec3, color: string, opacity = 0.95, headMax = 0.17): SpatialLine[] {
  const dx = to[0] - from[0]
  const dz = to[2] - from[2]
  const len = Math.hypot(dx, dz)
  if (len < 1e-6) return []
  const nx = dx / len
  const nz = dz / len
  const px = -nz
  const pz = nx
  const head = Math.min(headMax, len * 0.28)
  const wing = head * 0.48
  const a: Vec3 = [to[0] - nx * head + px * wing, to[1], to[2] - nz * head + pz * wing]
  const b: Vec3 = [to[0] - nx * head - px * wing, to[1], to[2] - nz * head - pz * wing]
  return [
    { points: [from, to], color, opacity },
    { points: [a, to, b], color, opacity },
  ]
}

/** Closed horizontal circle at height `y` with radius `r`. */
function horizontalRing(y: number, r: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (TAU * i) / segments
    return [r * Math.cos(t), y, r * Math.sin(t)]
  })
}

/** Flat horizontal filled disc surface at height `y` with radius `r`. */
function horizontalDisc(y: number, r: number, color: string, opacity: number, segments = 32): SpatialSurface {
  const vertices: Vec3[] = [[0, y, 0]]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const t = (TAU * i) / segments
    vertices.push([r * Math.cos(t), y, r * Math.sin(t)])
    indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  }
  return { vertices, indices, color, opacity }
}

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const depthText = (z: number) => Math.abs(z) < 0.05 ? '0.0 m' : `−${Math.abs(z).toFixed(1)} m`
const angleText = (deg: number) => `${deg < 0 ? '−' : '+'}${Math.abs(deg).toFixed(1)}°`

export const lesson: SpatialLesson = {
  slug: 'ekman-spiral',
  blogSlug: 'why-wind-pushes-surface-ocean-water-ninety-degrees-sideways',
  title: 'Ekman spiral and coastal upwelling',
  category: 'earth',
  description: 'Descend through a wind-driven ocean boundary layer and watch surface currents spiral 45 degrees off the wind while net transport runs at 90 degrees.',
  accent: SKY,
  diagram: EkmanSpiralDiagram,
  cameraDistance: 7.8,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · depth from sea surface (0) to column base (−3.5 dₑ)',
  defaults: { latitude: 45, viscosity: 0.02, hemisphere: 1 },
  controls: [
    { key: 'latitude', label: 'Latitude magnitude', min: 10, max: 70, step: 5, unit: '°' },
    { key: 'viscosity', label: 'Vertical eddy viscosity', min: 0.005, max: 0.10, step: 0.005, unit: 'm²/s' },
    {
      key: 'hemisphere',
      label: 'Hemisphere',
      min: -1,
      max: 1,
      step: 2,
      choices: [
        { label: 'Northern (+90° right)', value: 1 },
        { label: 'Southern (−90° left)', value: -1 },
      ],
    },
  ],
  presets: [
    { label: 'Mid-latitude (45°N)', params: { latitude: 45, viscosity: 0.02, hemisphere: 1 } },
    { label: 'Storm mixing (5× viscosity)', params: { latitude: 45, viscosity: 0.10, hemisphere: 1 } },
    { label: 'Subpolar shelf (70°N)', params: { latitude: 70, viscosity: 0.02, hemisphere: 1 } },
    { label: 'Peru upwelling (15°S)', params: { latitude: 15, viscosity: 0.02, hemisphere: -1 } },
  ],
  stops: [
    { label: 'Sea surface', fraction: 0 },
    { label: 'One e-folding depth', fraction: START },
    { label: 'Reversal depth', fraction: REVERSAL_FRACTION },
    { label: 'Column base', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Northward surface wind stress (0.10 N/m²)' },
    { color: SKY, label: 'Ekman current arrows and 3D spiral envelope' },
    { color: WHITE, label: 'Active depth disc and current vector' },
    { color: CYAN, label: 'Net Ekman transport Mₑ (90° to wind)' },
    { color: ROSE, label: 'Reversal depth Dₑ = πdₑ (180° turn, 4.32% speed)' },
    { color: GREY, label: 'Sea surface, compass axes and depth spine' },
  ],
  explanation: 'An amber wind arrow blows steadily north over the sea surface. Below it, twenty sky-blue horizontal current arrows descend through the water column, turning clockwise in the Northern Hemisphere (anticlockwise in the Southern) and decaying exponentially inside the helical envelope. The white disc tracks the depth selected on the timeline, the rose ring marks the reversal depth Dₑ = πdₑ where flow points opposite to the surface at 4.32% speed, and the cyan arrow at the base shows the depth-integrated Ekman transport strictly 90° to the wind.',
  limitation: 'Steady, horizontally uniform flow on an f-plane in an infinitely deep, unstratified ocean with constant vertical eddy viscosity A_z and fixed northward wind stress 0.10 N/m². Real ocean mixed layers have depth-varying turbulence, diurnal stratification and finite depth, which typically reduce the surface deflection angle to 15° to 35° while leaving the 90° integrated Ekman transport intact away from the equator. At very low latitudes or minimal viscosity, extreme velocities and transports are gently scaled to stay inside the stage frame while the readouts report exact physical values.',
  readouts(params, fraction = START) {
    const state = ekmanState(asControls(params), fraction)
    const { scales, active, transport } = state
    const side = scales.sign > 0 ? '90° right, east' : '90° left, west'
    const surfDir = scales.sign > 0 ? '+45.0° (NE)' : '−45.0° (NW)'
    return [
      {
        label: 'Active depth z · speed · turning angle',
        value: `${depthText(active.z)} · ${(active.speed * 100).toFixed(2)} cm/s (${(active.speedRatio * 100).toFixed(1)}%) · ${angleText(active.deflectionDeg)}`,
      },
      {
        label: 'Surface current V₀ · deflection from wind',
        value: `${(scales.surfaceSpeed * 100).toFixed(2)} cm/s · ${surfDir}`,
      },
      {
        label: 'e-folding depth dₑ · reversal depth Dₑ',
        value: `${scales.dE.toFixed(1)} m · ${scales.DE.toFixed(1)} m`,
      },
      {
        label: 'Net Ekman transport Mₑ (mass · volume)',
        value: `${signed(transport.mx, 0)} kg/(m·s) · ${signed(transport.ux, 3)} m²/s (${side})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = ekmanState(asControls(params), fraction)
    const { scales, active, surface, reversal, transport, layers, spiral } = state

    // Vertical column height scales monotonically with d_E so deeper mixing visibly deepens the spiral.
    const colHeight = Math.min(3.45, Math.max(1.85, 2.65 * Math.pow(scales.dE / REF_DE, 0.38)))
    const yOfZ = (z: number) => Y_TOP + (z / scales.maxDepth) * colHeight

    // Horizontal velocity scale is strictly linear across all four presets and capped safely below ±2.65.
    const velScale = Math.min(24.0, 2.65 / Math.max(scales.surfaceSpeed, 1e-6))
    const r0 = scales.surfaceSpeed * velScale
    const vecToWorld = (u: number, v: number, z: number): Vec3 => toWorld([u * velScale, v * velScale, yOfZ(z)])

    // Net transport length scales linearly across all four presets and stays inside ±2.80.
    const transLen = Math.min(2.80, 0.00100 * transport.magnitudeMass)
    const transTip: Vec3 = toWorld([scales.sign * transLen, 0, Y_BASE])

    const surfDiscR = Math.min(2.70, Math.max(1.65, r0 * 1.12))
    const baseRingR = Math.min(2.85, Math.max(1.30, transLen * 1.06))
    const activeY = yOfZ(active.z)
    const activeTip = vecToWorld(active.u, active.v, active.z)
    const activeR = Math.min(2.65, Math.max(0.32, active.speed * velScale))
    const revY = yOfZ(reversal.z)
    const revTip = vecToWorld(reversal.u, reversal.v, reversal.z)
    const revRingR = Math.min(1.25, Math.max(0.45, r0 * 0.44))

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Sea surface plane, compass axes, vertical depth spine, and base transport plane (GREY).
    surfaces.push(horizontalDisc(Y_TOP, surfDiscR, GREY, 0.08, 36))
    lines.push({ points: horizontalRing(Y_TOP, surfDiscR, 48), color: GREY, opacity: 0.36 })
    lines.push({ points: [toWorld([-surfDiscR, 0, Y_TOP]), toWorld([surfDiscR, 0, Y_TOP])], color: GREY, opacity: 0.28 })
    lines.push({ points: [toWorld([0, -surfDiscR, Y_TOP]), toWorld([0, surfDiscR, Y_TOP])], color: GREY, opacity: 0.32 })
    // Vertical depth spine from sea surface down to the base transport plane.
    lines.push({ points: [[0, Y_TOP, 0], [0, Y_BASE, 0]], color: GREY, opacity: 0.55 })
    // Base plane reference circle and north-south wind line to make the 90° transport angle obvious.
    lines.push({ points: horizontalRing(Y_BASE, baseRingR, 48), color: GREY, opacity: 0.26 })
    lines.push({ points: [toWorld([0, -baseRingR * 0.55, Y_BASE]), toWorld([0, baseRingR * 0.85, Y_BASE])], color: GREY, opacity: 0.36 })

    // 2. Northward surface wind arrow rooted at the origin just above z = 0 (AMBER).
    const windFrom = toWorld([0, 0, Y_WIND])
    const windTo = toWorld([0, 1.65, Y_WIND])
    lines.push(...horizontalArrow(windFrom, windTo, AMBER, 1.0, 0.24))
    lines.push({ points: [toWorld([-0.34, 0.10, Y_WIND]), toWorld([-0.34, 1.25, Y_WIND])], color: AMBER, opacity: 0.42 })
    lines.push({ points: [toWorld([0.34, 0.10, Y_WIND]), toWorld([0.34, 1.25, Y_WIND])], color: AMBER, opacity: 0.42 })
    points.push({ position: windTo, color: AMBER, size: 0.065 })

    // 3. Twenty stacked horizontal velocity arrows + continuous 3D logarithmic helix + swept ribbon (SKY).
    layers.forEach((layer, idx) => {
      const y = yOfZ(layer.z)
      const tip = vecToWorld(layer.u, layer.v, layer.z)
      const fade = 0.94 - 0.42 * (idx / (layers.length - 1))
      lines.push(...horizontalArrow([0, y, 0], tip, SKY, fade, 0.14))
    })
    const helixPoints = spiral.map(sample => vecToWorld(sample.u, sample.v, sample.z))
    lines.push({ points: helixPoints, color: SKY, opacity: 0.95 })
    points.push({ position: vecToWorld(surface.u, surface.v, 0), color: SKY, size: 0.065 })

    // Translucent helical ribbon swept from the vertical spine out to the logarithmic spiral.
    const ribbonVerts: Vec3[] = []
    const ribbonIndices: number[] = []
    const stride = 2
    let rows = 0
    for (let i = 0; i < spiral.length; i += stride) {
      const s = spiral[i]
      ribbonVerts.push([0, yOfZ(s.z), 0], vecToWorld(s.u, s.v, s.z))
      if (rows > 0) {
        const prev = (rows - 1) * 2
        const curr = rows * 2
        ribbonIndices.push(prev, prev + 1, curr, curr, prev + 1, curr + 1)
      }
      rows++
    }
    surfaces.push({ vertices: ribbonVerts, indices: ribbonIndices, color: SKY, opacity: 0.14 })

    // 4. Ekman reversal depth horizon ring and reversed current vector at z = -D_E = -pi d_E (ROSE).
    lines.push({ points: horizontalRing(revY, revRingR, 40), color: ROSE, opacity: 0.72 })
    lines.push(...horizontalArrow([0, revY, 0], revTip, ROSE, 0.95, 0.10))
    points.push({ position: revTip, color: ROSE, size: 0.06 })

    // 5. Highlighted active depth disc and current vector moved by the timeline (WHITE).
    surfaces.push(horizontalDisc(activeY, activeR, WHITE, 0.15, 32))
    lines.push({ points: horizontalRing(activeY, activeR, 40), color: WHITE, opacity: 0.85 })
    lines.push(...horizontalArrow([0, activeY, 0], activeTip, WHITE, 1.0, 0.17))
    points.push({ position: [0, activeY, 0], color: WHITE, size: 0.045 })
    points.push({ position: activeTip, color: WHITE, size: 0.075 })

    // 6. Perpendicular net Ekman transport arrow M_E at the base + 90° right-angle marker (CYAN).
    const corner = Math.min(0.28, transLen * 0.35)
    lines.push({
      points: [
        toWorld([0, corner, Y_BASE]),
        toWorld([scales.sign * corner, corner, Y_BASE]),
        toWorld([scales.sign * corner, 0, Y_BASE]),
      ],
      color: CYAN,
      opacity: 0.85,
    })
    lines.push(...horizontalArrow([0, Y_BASE, 0], transTip, CYAN, 1.0, 0.24))
    points.push({ position: transTip, color: CYAN, size: 0.075 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'ekman-spiral-column', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'ekman-hodograph-plate', kind: 'plate', fraction: START },
  { name: 'peru-upwelling-column', kind: 'scene', params: { latitude: 15, viscosity: 0.02, hemisphere: -1 }, fraction: START, view: 'perspective' },
]
