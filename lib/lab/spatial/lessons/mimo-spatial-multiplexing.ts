import { MimoSpatialMultiplexingDiagram } from '../../../../components/lab/spatial/diagrams/mimo-spatial-multiplexing'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  STOP_ALIGN,
  STOP_RECEIVE,
  STOP_STRETCH,
  STOP_TRANSMIT,
  cross3,
  matVec3,
  mimoState,
  svdStageTransform,
  unit3,
  type Mat3,
} from '../models/mimo-spatial-multiplexing'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const ACCENT = '#f5a623'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const SKY = '#7dd3fc'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

const MODE_COLORS: [string, string, string] = [AMBER, CYAN, VIOLET]

/** World units per channel-gain unit. Since max σ₁ = 3, max extent is 3 × 0.98 = 2.94 ≤ 3.15. */
export const WORLD_SCALE = 0.98
const START = STOP_RECEIVE

/**
 * Fixed proper rotation R_world ∈ SO(3) (det = +1) placing the three singular axes at a true
 * three-quarter oblique angle to the default perspective camera so σ₁ (amber), σ₂ (cyan) and
 * σ₃ (violet) all project cleanly without foreshortening collapse.
 */
const M1 = unit3([1, 1, 1])
const M2 = unit3([-1, 0, 1])
const M3 = cross3(M1, M2)

// Perspective camera looks along ~(-0.50, -0.45, -0.74). Keep the shortest singular axis (M3)
// nearly perpendicular to the camera ray so σ₃ (violet) never foreshortens into the origin,
// while tilting σ₁ (amber) and σ₂ (cyan) at a three-quarter angle so the 3D hoops open cleanly.
const W3 = unit3([0.22, -0.82, 0.53])
const W1_GUIDE: Vec3 = [0.92, 0.36, -0.14]
const dot31 = W3[0] * W1_GUIDE[0] + W3[1] * W1_GUIDE[1] + W3[2] * W1_GUIDE[2]
const W1 = unit3([
  W1_GUIDE[0] - dot31 * W3[0],
  W1_GUIDE[1] - dot31 * W3[1],
  W1_GUIDE[2] - dot31 * W3[2],
])
const W2 = cross3(W3, W1)

const WORLD_ROT: Mat3 = [
  [W1[0] * M1[0] + W2[0] * M2[0] + W3[0] * M3[0], W1[0] * M1[1] + W2[0] * M2[1] + W3[0] * M3[1], W1[0] * M1[2] + W2[0] * M2[2] + W3[0] * M3[2]],
  [W1[1] * M1[0] + W2[1] * M2[0] + W3[1] * M3[0], W1[1] * M1[1] + W2[1] * M2[1] + W3[1] * M3[1], W1[1] * M1[2] + W2[1] * M2[2] + W3[1] * M3[2]],
  [W1[2] * M1[0] + W2[2] * M2[0] + W3[2] * M3[0], W1[2] * M1[1] + W2[2] * M2[1] + W3[2] * M3[1], W1[2] * M1[2] + W2[2] * M2[2] + W3[2] * M3[2]],
]

export function toWorld(p: Vec3, scale = WORLD_SCALE): Vec3 {
  const r = matVec3(WORLD_ROT, p)
  return [r[0] * scale, r[1] * scale, r[2] * scale]
}

const scaleVec = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s]
const addVec = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

function ellipseRing(a: Vec3, b: Vec3, ra: number, rb: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (TAU * i) / segments
    const c = ra * Math.cos(t)
    const s = rb * Math.sin(t)
    return toWorld([c * a[0] + s * b[0], c * a[1] + s * b[1], c * a[2] + s * b[2]])
  })
}

function ellipsoidSurface(
  axes: [Vec3, Vec3, Vec3],
  radii: Vec3,
  color: string,
  opacity: number,
  nu = 28,
  nv = 14,
): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const [a1, a2, a3] = axes
  const [r1, r2, r3] = radii

  for (let j = 0; j <= nv; j++) {
    const phi = (Math.PI * j) / nv
    const sp = Math.sin(phi)
    const cp = Math.cos(phi)
    for (let i = 0; i < nu; i++) {
      const theta = (TAU * i) / nu
      const x = r1 * sp * Math.cos(theta)
      const y = r2 * sp * Math.sin(theta)
      const z = r3 * cp
      vertices.push(
        toWorld([
          x * a1[0] + y * a2[0] + z * a3[0],
          x * a1[1] + y * a2[1] + z * a3[1],
          x * a1[2] + y * a2[2] + z * a3[2],
        ]),
      )
    }
  }

  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const next = (i + 1) % nu
      const a = j * nu + i
      const b = j * nu + next
      const c = (j + 1) * nu + i
      const d = (j + 1) * nu + next
      if (j > 0) indices.push(a, c, b)
      if (j < nv - 1) indices.push(b, c, d)
    }
  }

  return { vertices, indices, color, opacity }
}

function ellipseDisc(a: Vec3, b: Vec3, ra: number, rb: number, color: string, opacity: number, segments = 48): SpatialSurface {
  const vertices: Vec3[] = [toWorld([0, 0, 0])]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const t = (TAU * i) / segments
    const c = ra * Math.cos(t)
    const s = rb * Math.sin(t)
    vertices.push(toWorld([c * a[0] + s * b[0], c * a[1] + s * b[1], c * a[2] + s * b[2]]))
    indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  }
  return { vertices, indices, color, opacity }
}

function rightAngleBracket(u: Vec3, v: Vec3, size: number): Vec3[] {
  const p1 = toWorld(scaleVec(u, size))
  const p2 = toWorld(addVec(scaleVec(u, size), scaleVec(v, size)))
  const p3 = toWorld(scaleVec(v, size))
  return [p1, p2, p3]
}

function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

function formatFloor(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}

export const lesson: SpatialLesson = {
  slug: 'mimo-spatial-multiplexing',
  blogSlug: 'how-two-antennas-double-bandwidth-in-the-same-air',
  title: 'MIMO SVD eigenchannels and water-filling',
  category: 'engineering',
  description: 'Split one noisy radio channel into parallel spatial pipes with the SVD and pour power into them by water-filling.',
  accent: ACCENT,
  diagram: MimoSpatialMultiplexingDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · unit transmit sphere S² through Vᵀ, Σ and U into receive ellipsoid H·S²',
  defaults: { snrDb: 10, rho: 0.25, allocation: 0 },
  controls: [
    { key: 'snrDb', label: 'Transmit SNR', min: -5, max: 25, step: 0.5, unit: ' dB' },
    { key: 'rho', label: 'Antenna correlation ρ', min: 0, max: 0.98, step: 0.01 },
    {
      key: 'allocation',
      label: 'Power allocation',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Water-filling', value: 0 },
        { label: 'Equal power', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Worked channel (10 dB, ρ = 0.25)', params: { snrDb: 10, rho: 0.25, allocation: 0 } },
    { label: 'High-SNR multiplexing (25 dB, ρ = 0)', params: { snrDb: 25, rho: 0, allocation: 0 } },
    { label: 'Low-SNR beamforming (−5 dB, ρ = 0.25)', params: { snrDb: -5, rho: 0.25, allocation: 0 } },
    { label: 'Correlated collapse (10 dB, ρ = 0.98)', params: { snrDb: 10, rho: 0.98, allocation: 0 } },
  ],
  stops: [
    { label: 'Transmit sphere S²', fraction: STOP_TRANSMIT },
    { label: 'Align input Vᵀ', fraction: STOP_ALIGN },
    { label: 'Stretch by Σ', fraction: STOP_STRETCH },
    { label: 'Receive ellipsoid H·S²', fraction: STOP_RECEIVE },
  ],
  legend: [
    { color: GREY, label: 'Unit transmit sphere S² (radius 1) and orthogonality markers' },
    { color: SKY, label: 'Receive ellipsoid H(ρ)·S² with semi-axes σ₁, σ₂, σ₃' },
    { color: AMBER, label: 'Eigenchannel 1: axis σ₁u₁ and power-scaled output √P₁·σ₁u₁' },
    { color: CYAN, label: 'Eigenchannel 2: axis σ₂u₂ and power-scaled output √P₂·σ₂u₂' },
    { color: VIOLET, label: 'Eigenchannel 3: axis σ₃u₃ and power-scaled output √P₃·σ₃u₃' },
    { color: WHITE, label: 'Active received-signal shell H·Q¹/²·S² carrying bits' },
    { color: ROSE, label: 'Receiver AWGN noise ball of radius √N₀ = 1/√SNR' },
  ],
  explanation: 'The grey wireframe is the unit transmit sphere of all unit-power 3-antenna waveforms. The channel matrix H(ρ) maps that sphere onto the sky-blue receive ellipsoid with orthogonal semi-axes σ₁, σ₂, σ₃ along u₁, u₂, u₃. Bold amber, cyan and violet arrows show the singular output vectors scaled by √Pᵢ·σᵢ under the active power rule, enclosing the white received-signal shell against the rose receiver noise sphere of radius 1/√SNR. Press play to watch the SVD decompose H into input rotation Vᵀ, axial stretch Σ and output rotation U.',
  limitation: 'Models one deterministic real 3×3 narrowband baseband channel H(ρ) normalised to ‖H‖_F² = 9 under symmetric exponential Kronecker correlation, perfect channel state information at transmitter and receiver, and circularly symmetric white Gaussian noise. Real wireless links experience complex frequency-selective fading, channel estimation delay, finite constellations and mutual antenna coupling.',
  readouts(params, fraction = START) {
    const state = mimoState({ snrDb: params.snrDb, rho: params.rho, allocation: params.allocation })
    const stage = svdStageTransform(state.svd, fraction)
    const { svd, wf, eq } = state
    const isEqual = state.allocation === 1
    const capLabel = isEqual ? 'Capacity (Equal power)' : 'Capacity (Water-filling)'
    const capValue = isEqual
      ? `${eq.capacity.toFixed(2)} bits/s/Hz (WF ${wf.capacity.toFixed(2)}, SISO ${state.sisoCapacity.toFixed(2)})`
      : `${wf.capacity.toFixed(2)} bits/s/Hz (Eq ${eq.capacity.toFixed(2)}, SISO ${state.sisoCapacity.toFixed(2)})`

    const kappaStr = svd.conditionNumber >= 100 ? svd.conditionNumber.toFixed(1) : svd.conditionNumber.toFixed(2)
    const powerTag = isEqual ? 'equal 3/3' : `${wf.activeModes}/3 active`

    return [
      { label: capLabel, value: capValue },
      {
        label: 'Singular values σ₁, σ₂, σ₃',
        value: `${svd.sigma[0].toFixed(3)}, ${svd.sigma[1].toFixed(3)}, ${svd.sigma[2].toFixed(3)} (κ = ${kappaStr})`,
      },
      {
        label: 'Power split P₁, P₂, P₃',
        value: `${formatPct(state.activePowers[0])}, ${formatPct(state.activePowers[1])}, ${formatPct(state.activePowers[2])} (${powerTag})`,
      },
      {
        label: 'Water level μ/N₀ & stage',
        value: `${formatFloor(wf.muNoise)} (floors ${wf.noiseFloors.map(formatFloor).join(', ')}) · ${stage.stageName}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.max(0, Math.min(1, phase / TAU))
    const state = mimoState({ snrDb: params.snrDb, rho: params.rho, allocation: params.allocation })
    const { svd, activePowers } = state
    const stage = svdStageTransform(svd, fraction)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Reference unit transmit sphere S² (grey wireframe cage).
    const ex: Vec3 = [1, 0, 0]
    const ey: Vec3 = [0, 1, 0]
    const ez: Vec3 = [0, 0, 1]
    lines.push(
      { points: ellipseRing(ex, ey, 1, 1, 44), color: GREY, opacity: 0.34 },
      { points: ellipseRing(ey, ez, 1, 1, 44), color: GREY, opacity: 0.34 },
      { points: ellipseRing(ez, ex, 1, 1, 44), color: GREY, opacity: 0.34 },
    )

    // 2. Active channel ellipsoid M(fraction)·S² (sky-blue translucent shell + principal ellipses).
    const [a1, a2, a3] = stage.axes
    const [s1, s2, s3] = stage.semiAxes
    surfaces.push(ellipsoidSurface(stage.axes, stage.semiAxes, SKY, 0.14, 28, 14))
    lines.push(
      { points: ellipseRing(a1, a2, s1, s2, 56), color: SKY, opacity: 0.72 },
      { points: ellipseRing(a2, a3, s2, s3, 48), color: SKY, opacity: 0.52 },
      { points: ellipseRing(a3, a1, s3, s1, 56), color: SKY, opacity: 0.62 },
    )
    // Two cross-section ribs perpendicular to a1 (at ±0.55 s1) plus two azimuth ±45° meridians on M(f)·S².
    const crossSectionRib = (u: number, segments = 40): Vec3[] => {
      const k = Math.sqrt(Math.max(0, 1 - u * u))
      const offset = scaleVec(a1, u * s1)
      return Array.from({ length: segments + 1 }, (_, i) => {
        const t = (TAU * i) / segments
        const y = k * s2 * Math.cos(t)
        const z = k * s3 * Math.sin(t)
        return toWorld([
          offset[0] + y * a2[0] + z * a3[0],
          offset[1] + y * a2[1] + z * a3[1],
          offset[2] + y * a2[2] + z * a3[2],
        ])
      })
    }
    const meridianRib = (azimuth: number, segments = 44): Vec3[] => {
      const ca = Math.cos(azimuth)
      const sa = Math.sin(azimuth)
      return Array.from({ length: segments + 1 }, (_, i) => {
        const phi = (TAU * i) / segments
        const sp = Math.sin(phi)
        const cp = Math.cos(phi)
        const x = s1 * ca * sp
        const y = s2 * sa * sp
        const z = s3 * cp
        return toWorld([
          x * a1[0] + y * a2[0] + z * a3[0],
          x * a1[1] + y * a2[1] + z * a3[1],
          x * a1[2] + y * a2[2] + z * a3[2],
        ])
      })
    }
    lines.push(
      { points: crossSectionRib(0.55), color: SKY, opacity: 0.34 },
      { points: crossSectionRib(-0.55), color: SKY, opacity: 0.34 },
      { points: meridianRib(Math.PI / 4), color: SKY, opacity: 0.24 },
      { points: meridianRib(-Math.PI / 4), color: SKY, opacity: 0.24 },
    )

    // 3. Orthogonality corner squares at the origin on the active eigenbasis.
    const bracketSize = Math.min(0.24, Math.max(0.08, s2 * 0.22))
    lines.push(
      { points: rightAngleBracket(a1, a2, bracketSize), color: GREY, opacity: 0.55 },
      { points: rightAngleBracket(a2, a3, Math.min(bracketSize, Math.max(0.06, s3 * 0.45))), color: GREY, opacity: 0.45 },
      { points: rightAngleBracket(a3, a1, Math.min(bracketSize, Math.max(0.06, s3 * 0.45))), color: GREY, opacity: 0.45 },
    )

    // 4. Three orthogonal channel eigenaxes ±sᵢ aᵢ and power-allocated output vectors √Pᵢ·σᵢ uᵢ.
    const origin = toWorld([0, 0, 0])
    const powerBlend = 0.25 + 0.75 * stage.receiveBlend

    for (let i = 0; i < 3; i++) {
      const axis = stage.axes[i]
      const gain = stage.semiAxes[i]
      const color = MODE_COLORS[i]
      const posTip = toWorld(scaleVec(axis, gain))
      const negTip = toWorld(scaleVec(axis, -gain))

      // Full channel semi-axis chord and ellipsoid pole markers (always drawn so all 3 eigenaxes show).
      lines.push({ points: [negTip, posTip], color, opacity: stage.receiveBlend > 0.5 ? 0.36 : 0.78 })
      points.push(
        { position: posTip, color, size: 0.042 },
        { position: negTip, color, size: 0.032 },
      )

      // During early SVD stages, put crisp arrowheads on the unit/stretched basis vectors.
      if (stage.receiveBlend < 0.15) {
        for (const seg of arrow(origin, posTip, color)) {
          lines.push({ ...seg, opacity: 0.92 })
        }
      } else {
        // Power-scaled singular output vector √Pᵢ · sᵢ · aᵢ (bold arrow + glowing tip bead).
        const amp = Math.sqrt(activePowers[i]) * gain * powerBlend
        if (amp > 0.015) {
          const powerTip = toWorld(scaleVec(axis, amp))
          const powerNeg = toWorld(scaleVec(axis, -amp))
          lines.push({ points: [powerNeg, origin], color, opacity: 0.65 })
          for (const seg of arrow(origin, powerTip, color)) {
            lines.push({ ...seg, opacity: 1 })
          }
          points.push({ position: powerTip, color, size: 0.068 })
        }
      }
    }

    // 5. Active received-signal shell H · Q^{1/2} · S² (white) carrying bits inside the channel ellipsoid.
    const sigRadii: Vec3 = [
      Math.sqrt(activePowers[0]) * s1 * powerBlend,
      Math.sqrt(activePowers[1]) * s2 * powerBlend,
      Math.sqrt(activePowers[2]) * s3 * powerBlend,
    ]
    const activeDims = sigRadii.filter(r => r > 0.012).length
    if (activeDims >= 3) {
      surfaces.push(ellipsoidSurface(stage.axes, sigRadii, WHITE, 0.12, 20, 10))
      lines.push(
        { points: ellipseRing(a1, a2, sigRadii[0], sigRadii[1], 48), color: WHITE, opacity: 0.88 },
        { points: ellipseRing(a2, a3, sigRadii[1], sigRadii[2], 40), color: WHITE, opacity: 0.72 },
        { points: ellipseRing(a3, a1, sigRadii[2], sigRadii[0], 48), color: WHITE, opacity: 0.78 },
      )
    } else if (activeDims === 2) {
      surfaces.push(ellipseDisc(a1, a2, sigRadii[0], sigRadii[1], WHITE, 0.16, 48))
      lines.push({ points: ellipseRing(a1, a2, sigRadii[0], sigRadii[1], 48), color: WHITE, opacity: 0.92 })
    } else {
      const tipPos = toWorld(scaleVec(a1, sigRadii[0]))
      const tipNeg = toWorld(scaleVec(a1, -sigRadii[0]))
      lines.push({ points: [tipNeg, tipPos], color: WHITE, opacity: 0.95 })
      points.push(
        { position: tipPos, color: WHITE, size: 0.055 },
        { position: tipNeg, color: WHITE, size: 0.055 },
      )
    }

    // 6. Receiver AWGN noise sphere of radius √N₀ = 1/√SNR (rose), visible as Shannon's noise cloud.
    const noiseR = Math.max(0.055, state.noiseRadius)
    const noiseOpacity = 0.25 + 0.75 * stage.receiveBlend
    surfaces.push(ellipsoidSurface([ex, ey, ez], [noiseR, noiseR, noiseR], ROSE, 0.13 * noiseOpacity, 18, 10))
    lines.push(
      { points: ellipseRing(ex, ey, noiseR, noiseR, 36), color: ROSE, opacity: 0.78 * noiseOpacity },
      { points: ellipseRing(ey, ez, noiseR, noiseR, 36), color: ROSE, opacity: 0.65 * noiseOpacity },
      { points: ellipseRing(ez, ex, noiseR, noiseR, 36), color: ROSE, opacity: 0.65 * noiseOpacity },
    )
    points.push({ position: origin, color: ROSE, size: 0.045 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'receive-ellipsoid', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'correlated-collapse', kind: 'scene', params: { snrDb: 10, rho: 0.98, allocation: 0 }, fraction: START, view: 'perspective' },
  { name: 'water-filling-plate', kind: 'plate', fraction: START },
]
