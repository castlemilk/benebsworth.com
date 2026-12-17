import { OfdmCyclicPrefixDiagram } from '../../../../components/lab/spatial/diagrams/ofdm-cyclic-prefix'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  ENTRY_FRACTION,
  NUM_SUBCARRIERS,
  QPSK_CORNERS,
  cabs,
  ofdmState,
  subcarrierWave,
} from '../models/ofdm-cyclic-prefix'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#4ee2d4'
const SKY = '#74c7ff'
const ROSE = '#ff6e96'
const VIOLET = '#b392ff'
const WHITE = '#eef6ff'
const GREY = '#8a95ad'

export const X_FFT_START = -1.42
export const SAMPLE_DX = 0.165
export const HELIX_RADIUS = 0.33
export const RAIL_Y = [1.56, 0.64, -0.28, -1.2] as const
export const CONST_CENTRE: Vec3 = [2.28, 0.16, -0.58]
export const CONST_SCALE = 0.6
export const CONST_LIMIT = 1.48

const U_I: Vec3 = [Math.SQRT1_2, 0, -Math.SQRT1_2]
const U_Q: Vec3 = [0, 1, 0]
const U_N: Vec3 = [Math.SQRT1_2, 0, Math.SQRT1_2]

/** Map continuous discrete-time sample index t to world x coordinate. */
export const sampleToX = (t: number): number => X_FFT_START + t * SAMPLE_DX

/** Map complex constellation point (re, im) and depth offset into the right-hand 3D plane. */
export function constellationToWorld(re: number, im: number, depth = 0): Vec3 {
  const cr = Math.max(-CONST_LIMIT, Math.min(CONST_LIMIT, re)) * CONST_SCALE
  const ci = Math.max(-CONST_LIMIT, Math.min(CONST_LIMIT, im)) * CONST_SCALE
  return [
    CONST_CENTRE[0] + cr * U_I[0] + ci * U_Q[0] + depth * U_N[0],
    CONST_CENTRE[1] + cr * U_I[1] + ci * U_Q[1] + depth * U_N[1],
    CONST_CENTRE[2] + cr * U_I[2] + ci * U_Q[2] + depth * U_N[2],
  ]
}

function sampleHelix(
  symbolRow: number,
  subcarrier: number,
  yRail: number,
  tStart: number,
  tEnd: number,
  stepsPerSample = 5,
): Vec3[] {
  const span = Math.max(0, tEnd - tStart)
  const count = Math.max(2, Math.ceil(span * stepsPerSample))
  const pts: Vec3[] = []
  for (let i = 0; i <= count; i++) {
    const t = tStart + (span * i) / count
    const [re, im] = subcarrierWave(symbolRow, subcarrier, t)
    pts.push([sampleToX(t), yRail + HELIX_RADIUS * re, HELIX_RADIUS * im])
  }
  return pts
}

function quadSurface(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: string, opacity: number): SpatialSurface {
  return { vertices: [a, b, c, d], indices: [0, 1, 2, 0, 2, 3], color, opacity }
}

function formatCursorSample(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : `${n}`
}

export const lesson: SpatialLesson = {
  slug: 'ofdm-cyclic-prefix',
  blogSlug: 'why-wi-fi-copies-the-end-of-every-symbol-to-the-front',
  title: 'OFDM subcarriers and cyclic prefix',
  category: 'engineering',
  description:
    'Prepend a copy of an OFDM symbol’s tail to its front and watch multipath ISI vanish the moment the prefix covers the channel.',
  accent: AMBER,
  diagram: OfdmCyclicPrefixDiagram,
  cameraDistance: 8.8,
  inspectionStart: ENTRY_FRACTION,
  timelineLabel: 'Animation timeline · receiver sample cursor from cyclic prefix across the 16-sample FFT window',
  defaults: { cp: 2, taps: 4, echo: 0.8 },
  controls: [
    { key: 'cp', label: 'Cyclic prefix length L_cp', min: 0, max: 6, step: 1, unit: ' samples' },
    { key: 'taps', label: 'Multipath channel taps L_ch', min: 2, max: 6, step: 1, unit: ' taps' },
    { key: 'echo', label: 'Multipath echo strength α', min: 0, max: 1, step: 0.05 },
  ],
  presets: [
    { label: 'One sample short', params: { cp: 2, taps: 4, echo: 0.8 } },
    { label: 'Exact guard cover', params: { cp: 3, taps: 4, echo: 0.8 } },
    { label: 'No cyclic prefix', params: { cp: 0, taps: 4, echo: 0.8 } },
    { label: 'Echo-free channel', params: { cp: 0, taps: 4, echo: 0 } },
  ],
  stops: [
    { label: 'Inside cyclic prefix', fraction: 0 },
    { label: 'FFT window entry (n = 0)', fraction: ENTRY_FRACTION },
    { label: 'Mid-symbol payload (n = 7)', fraction: 0.6 },
    { label: 'Copied symbol tail (n = 15)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Copied cyclic prefix at front and matched symbol tail at back' },
    { color: CYAN, label: 'Odd orthogonal subcarriers (k = 1, 3) and even-symbol QPSK cloud' },
    { color: SKY, label: 'Even orthogonal subcarriers (k = 2, 4) and odd-symbol QPSK cloud' },
    { color: ROSE, label: 'Previous symbol tail, leaking multipath tap and QPSK decision errors' },
    { color: VIOLET, label: 'Multipath channel taps inside the guard and equalisation error spokes' },
    { color: WHITE, label: 'FFT window gate (n = 0), direct tap, active phasors and ideal QPSK corners' },
    { color: GREY, label: 'Subcarrier axes, 16-sample FFT frame and QPSK decision plane' },
  ],
  explanation:
    'On the left, four orthogonal complex subcarrier helices (1, 2, 3 and 4 full turns across the 16-sample FFT frame) sit above the sliding multipath channel tap comb. The amber cyclic prefix at the front is an exact copy of the amber tail at the back, bridged by overhead copy arcs. On the right sits the 3D received QPSK constellation after linear channel convolution, prefix stripping, a 16-point DFT and single-tap frequency equalisation. At the default 2-sample prefix against a 4-tap channel, the furthest echo tap pokes past the prefix into the rose predecessor at n = 0 and shatters the constellation to 18.20% RMS EVM. Raising L_cp to 3 (or 6) swallows the echo comb, turning linear convolution into exact circular convolution and locking all 64 points onto the four corners at 0.000% EVM.',
  limitation:
    'The Lab models noiseless discrete-time baseband QPSK over a static linear time-invariant channel with exact timing and frequency synchronisation and perfect channel knowledge H[k]. Real Wi-Fi and 5G receivers also contend with additive thermal noise, carrier frequency offset (which breaks subcarrier orthogonality directly), timing offset and channel estimation error. For visual clarity only subcarriers k = 1 to 4 are drawn as 3D helices, while the equaliser and constellation run the full 16-subcarrier transform over four consecutive symbols.',
  readouts(params, fraction = ENTRY_FRACTION) {
    const state = ofdmState({ cp: params.cp, taps: params.taps, echo: params.echo }, fraction)
    const diff = state.cp - state.delaySpread
    const marginText =
      state.echo === 0
        ? 'no echoes (α = 0)'
        : diff < 0
          ? `${Math.abs(diff)} sample${Math.abs(diff) === 1 ? '' : 's'} short (${state.cp} vs ${state.delaySpread})`
          : diff === 0
            ? `exact cover (${state.cp} = ${state.delaySpread})`
            : `+${diff} sample${diff === 1 ? '' : 's'} margin (${state.cp} vs ${state.delaySpread})`
    const evmText = state.isProtected
      ? '0.000% (exact zero, < 1e−12%)'
      : `${state.evmPct.toFixed(2)}% (ISI ${state.isiPct.toFixed(1)}%, ICI ${state.iciPct.toFixed(1)}%)`
    const cursorText = state.inPrefix
      ? `prefix n = ${formatCursorSample(state.cursorSample)} (discarded)`
      : state.cursorLeakage < 1e-12
        ? `0.000 at n = ${state.cursorSample} (exact circular)`
        : `${state.cursorLeakage.toFixed(3)} at n = ${state.cursorSample} (${state.leakingTapCount} leaking tap${state.leakingTapCount === 1 ? '' : 's'})`
    return [
      { label: 'RMS EVM (64 equalised QPSK points)', value: evmText },
      { label: 'Guard margin and payload efficiency', value: `${marginText} · η = ${state.efficiencyPct.toFixed(1)}%` },
      { label: 'Silent-guard (zero-pad) EVM', value: `${state.zeroPadEvmPct.toFixed(2)}% (ICI floor ${state.zeroPadFloorPct.toFixed(2)}%)` },
      { label: 'Time-domain tap leakage at cursor', value: cursorText },
    ]
  },
  build(params, phase) {
    const fraction = Math.max(0, Math.min(1, phase / TAU))
    const state = ofdmState({ cp: params.cp, taps: params.taps, echo: params.echo }, fraction)
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const cp = state.cp
    const prevStart = -cp - 2.8
    const xPrevStart = sampleToX(prevStart)
    const xCpStart = sampleToX(-cp)
    const xFftStart = sampleToX(0)
    const xTailStart = sampleToX(NUM_SUBCARRIERS - cp)
    const xFftEnd = sampleToX(NUM_SUBCARRIERS)
    const yBottom = -1.62
    const yTop = 2.02
    const zFrame = 0.42

    // 1. Translucent amber highlight slabs for the copied prefix [−L_cp, 0] and source tail [N−L_cp, N].
    if (cp > 0) {
      surfaces.push(
        quadSurface(
          [xCpStart, yBottom, 0],
          [xFftStart, yBottom, 0],
          [xFftStart, yTop, 0],
          [xCpStart, yTop, 0],
          AMBER,
          0.16,
        ),
        quadSurface(
          [xTailStart, yBottom, 0],
          [xFftEnd, yBottom, 0],
          [xFftEnd, yTop, 0],
          [xTailStart, yTop, 0],
          AMBER,
          0.12,
        ),
      )

      // Overhead copy-bridge arcs showing the symbol tail copied to the front as the cyclic prefix.
      const arcAnchors: [number, number, number][] = [
        [NUM_SUBCARRIERS - cp * 0.5, -cp * 0.5, 2.62],
        [NUM_SUBCARRIERS - cp, -cp, 2.4],
      ]
      for (const [fromT, toT, peakY] of arcAnchors) {
        const xFrom = sampleToX(fromT)
        const xTo = sampleToX(toT)
        const arcPts: Vec3[] = []
        const segs = 32
        for (let i = 0; i <= segs; i++) {
          const u = i / segs
          const x = xFrom + (xTo - xFrom) * u
          const y = yTop + 0.04 + (peakY - yTop) * Math.sin(Math.PI * u)
          arcPts.push([x, y, 0])
        }
        lines.push({ points: arcPts, color: AMBER, opacity: 0.85 })
        // Planar (x, y) arrowhead pointing into the front amber cyclic prefix.
        const tip = arcPts[segs]
        const prev = arcPts[segs - 2]
        const dx = tip[0] - prev[0]
        const dy = tip[1] - prev[1]
        const len = Math.hypot(dx, dy)
        if (len > 1e-6) {
          const ux = dx / len
          const uy = dy / len
          const headLen = 0.13
          const wing = 0.065
          lines.push({
            points: [
              [tip[0] - ux * headLen - uy * wing, tip[1] - uy * headLen + ux * wing, 0],
              tip,
              [tip[0] - ux * headLen + uy * wing, tip[1] - uy * headLen - ux * wing, 0],
            ],
            color: AMBER,
            opacity: 0.92,
          })
        }
      }
    }

    // 2. 16-sample FFT window wireframe box + crisp WHITE gate at n = 0.
    const boxCorners = (x: number): Vec3[] => [
      [x, yBottom, -zFrame],
      [x, yTop, -zFrame],
      [x, yTop, zFrame],
      [x, yBottom, zFrame],
      [x, yBottom, -zFrame],
    ]
    lines.push({ points: boxCorners(xFftStart), color: WHITE, opacity: 0.75 })
    lines.push({ points: boxCorners(xFftEnd), color: GREY, opacity: 0.45 })
    for (const [y, z] of [
      [yBottom, -zFrame],
      [yTop, -zFrame],
      [yTop, zFrame],
      [yBottom, zFrame],
    ] as const) {
      lines.push({ points: [[xFftStart, y, z], [xFftEnd, y, z]], color: GREY, opacity: 0.35 })
    }

    // 3. Four orthogonal helical subcarrier waves k = 1, 2, 3, 4.
    const cursorT = state.cursorT
    const xCur = sampleToX(cursorT)
    for (let idx = 0; idx < RAIL_Y.length; idx++) {
      const k = idx + 1
      const yRail = RAIL_Y[idx]
      const bodyColor = k % 2 === 1 ? CYAN : SKY

      // Rail centreline
      lines.push({ points: [[xPrevStart, yRail, 0], [xFftEnd, yRail, 0]], color: GREY, opacity: 0.28 })
      // Previous symbol tail [−L_cp − 3.2, −L_cp] in ROSE (different QPSK phase → sharp boundary jump).
      lines.push({ points: sampleHelix(0, k, yRail, prevStart, -cp, 5), color: ROSE, opacity: 0.78 })
      // Copied cyclic prefix [−L_cp, 0] in AMBER.
      if (cp > 0) {
        lines.push({ points: sampleHelix(1, k, yRail, -cp, 0, 6), color: AMBER, opacity: 1 })
      }
      // Main FFT payload body [0, N − L_cp] in CYAN / SKY.
      lines.push({ points: sampleHelix(1, k, yRail, 0, NUM_SUBCARRIERS - cp, 4), color: bodyColor, opacity: 0.94 })
      // Matched source tail [N − L_cp, N] in AMBER.
      if (cp > 0) {
        lines.push({ points: sampleHelix(1, k, yRail, NUM_SUBCARRIERS - cp, NUM_SUBCARRIERS, 6), color: AMBER, opacity: 0.96 })
      }

      // Live complex phasor spoke and bead at the timeline sample cursor.
      const [re, im] = subcarrierWave(1, k, cursorT)
      const tip: Vec3 = [xCur, yRail + HELIX_RADIUS * re, HELIX_RADIUS * im]
      lines.push({ points: [[xCur, yRail, 0], tip], color: WHITE, opacity: 0.85 })
      points.push({ position: tip, color: WHITE, size: 0.048 })
    }

    // 4. Translucent receiver cursor plane and sliding multipath channel tap comb at bottom rail.
    const cursorIsLeaking = state.leakingTapCount > 0
    surfaces.push(
      quadSurface(
        [xCur, yBottom, -zFrame],
        [xCur, yTop, -zFrame],
        [xCur, yTop, zFrame],
        [xCur, yBottom, zFrame],
        cursorIsLeaking ? ROSE : WHITE,
        cursorIsLeaking ? 0.14 : 0.08,
      ),
    )

    const yComb = -2.32
    lines.push({ points: [[xPrevStart, yComb, 0], [xFftEnd, yComb, 0]], color: GREY, opacity: 0.45 })
    lines.push({ points: [[xCur, yComb, 0], [xCur, yBottom, 0]], color: cursorIsLeaking ? ROSE : WHITE, opacity: 0.6 })
    if (cp > 0) {
      // Mark the cyclic prefix boundary on the tap rail so overhanging taps are immediately legible.
      lines.push({ points: [[xCpStart, yComb - 0.1, 0], [xCpStart, yComb + 0.54, 0]], color: AMBER, opacity: 0.75 })
    }

    const tapSpanStart = cursorT - state.delaySpread
    const xSpanStart = sampleToX(Math.max(prevStart, tapSpanStart))
    const xGuardBound = Math.max(xSpanStart, Math.min(xCur, xCpStart))
    if (xGuardBound > xSpanStart + 1e-4 && !state.inPrefix && state.echo > 0) {
      lines.push({ points: [[xSpanStart, yComb - 0.06, 0], [xGuardBound, yComb - 0.06, 0]], color: ROSE, opacity: 0.95 })
      lines.push({ points: [[xGuardBound, yComb - 0.06, 0], [xCur, yComb - 0.06, 0]], color: VIOLET, opacity: 0.95 })
    } else {
      lines.push({ points: [[xSpanStart, yComb - 0.06, 0], [xCur, yComb - 0.06, 0]], color: VIOLET, opacity: 0.95 })
    }

    for (let l = 0; l < state.channel.length; l++) {
      const tapT = cursorT - l
      if (tapT < prevStart - 0.05) continue
      const xTap = sampleToX(tapT)
      const gain = cabs(state.channel[l])
      const height = 0.06 + 0.44 * gain
      const leaksPrev = l > 0 && !state.inPrefix && state.echo > 0 && state.cursorSample - l < -cp
      const tapColor = l === 0 ? WHITE : leaksPrev ? ROSE : VIOLET
      lines.push({ points: [[xTap, yComb, 0], [xTap, yComb + height, 0]], color: tapColor, opacity: 0.95 })
      points.push({ position: [xTap, yComb + height, 0], color: tapColor, size: leaksPrev ? 0.062 : 0.048 })
    }

    // 5. Right-hand 3D received equalised QPSK constellation cloud.
    const half = CONST_LIMIT
    const frameLoop: Vec3[] = [
      constellationToWorld(-half, -half, 0),
      constellationToWorld(half, -half, 0),
      constellationToWorld(half, half, 0),
      constellationToWorld(-half, half, 0),
      constellationToWorld(-half, -half, 0),
    ]
    surfaces.push(quadSurface(frameLoop[0], frameLoop[1], frameLoop[2], frameLoop[3], GREY, 0.09))
    lines.push({ points: frameLoop, color: GREY, opacity: 0.58 })
    lines.push({ points: [constellationToWorld(-half, 0, 0), constellationToWorld(half, 0, 0)], color: GREY, opacity: 0.55 })
    lines.push({ points: [constellationToWorld(0, -half, 0), constellationToWorld(0, half, 0)], color: GREY, opacity: 0.55 })

    // Reference unit circle passing through the four ideal QPSK corners.
    const unitCircle: Vec3[] = Array.from({ length: 33 }, (_, i) => {
      const a = (TAU * i) / 32
      return constellationToWorld(Math.cos(a), Math.sin(a), 0)
    })
    lines.push({ points: unitCircle, color: GREY, opacity: 0.35 })

    // Four ideal QPSK target diamonds and centre dots.
    const dSize = 0.11
    for (const [ci, cq] of QPSK_CORNERS) {
      lines.push({
        points: [
          constellationToWorld(ci, cq + dSize, 0),
          constellationToWorld(ci + dSize, cq, 0),
          constellationToWorld(ci, cq - dSize, 0),
          constellationToWorld(ci - dSize, cq, 0),
          constellationToWorld(ci, cq + dSize, 0),
        ],
        color: WHITE,
        opacity: 0.85,
      })
      points.push({ position: constellationToWorld(ci, cq, 0), color: WHITE, size: 0.036 })
    }

    // All 64 received equalised QPSK symbols plus error-vector spokes for symbol 0.
    const depthStep = state.isProtected ? 0.04 : 0.1
    for (const pt of state.constellation) {
      const depth = (pt.symbolIndex - 1.5) * depthStep
      const pos = constellationToWorld(pt.received[0], pt.received[1], depth)
      const ptColor = pt.isDecisionError ? ROSE : pt.symbolIndex % 2 === 0 ? CYAN : SKY
      points.push({ position: pos, color: ptColor, size: pt.isDecisionError ? 0.064 : 0.044 })
      if (pt.symbolIndex === 0 && pt.errorMag > 1e-4) {
        const idealPos = constellationToWorld(pt.ideal[0], pt.ideal[1], depth)
        lines.push({ points: [idealPos, pos], color: pt.isDecisionError ? ROSE : VIOLET, opacity: 0.9 })
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'prefix-one-short', kind: 'scene', fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'exact-circular-lock', kind: 'scene', params: { cp: 3 }, fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'spectra-and-evm-cliff', kind: 'plate', fraction: ENTRY_FRACTION },
]
