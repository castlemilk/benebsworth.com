import { HuckelBenzeneDiagram } from '../../../../components/lab/spatial/diagrams/huckel-benzene'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import { continuousWaveValue, huckelState } from '../models/huckel-benzene'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const TEAL = '#4ce0c6'
const ROSE = '#f472b6'
const AMBER = '#ffc46b'
const SKY = '#7dd3fc'
const SILVER = '#dce6f5'

const START = 0
const LOBE_SCALE = 2.55
const CH_LENGTH = 0.44
const LOBE_PEAK_NORM = 0.4754

/** Proper right-handed rotation taking model +Z (p_z axis) to world +Y (up) with a +24° viewing turn. */
const TURN = (24 * Math.PI) / 180
const COS_T = Math.cos(TURN)
const SIN_T = Math.sin(TURN)

export function toWorld([x, y, z]: Vec3): Vec3 {
  const rx = COS_T * x - SIN_T * y
  const ry = SIN_T * x + COS_T * y
  return [rx, z, -ry]
}

export const ringRadius = (n: number) => 0.85 + 0.16 * n

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const signedOrZero = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  if (clean === 0) return (0).toFixed(digits)
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const energyFormula = (x: number, digits: number) => {
  const clean = Math.abs(x) < 0.5 * Math.pow(10, -digits) ? 0 : x
  if (clean === 0) return 'α + 0.000β'
  return `α ${clean < 0 ? '−' : '+'} ${Math.abs(clean).toFixed(digits)}β`
}

/**
 * Append one sculpted 2p_z teardrop lobe anchored at (cx, cy, 0) extending along `dir` (+1 or −1)
 * with tip height `length` and maximum equatorial radius `maxRadius`.
 */
function addLobeGeometry(
  cx: number,
  cy: number,
  dir: 1 | -1,
  length: number,
  maxRadius: number,
  vertices: Vec3[],
  indices: number[],
  lines: SpatialLine[],
  color: string,
) {
  const nRings = 7
  const nSec = 12
  const base = vertices.length
  const tipIndex = base
  vertices.push(toWorld([cx, cy, dir * length]))

  const ringProfile = (ir: number) => {
    const theta = (Math.PI * 0.5 * ir) / nRings
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    const z = dir * length * Math.pow(c, 2.15)
    const r = (maxRadius * Math.pow(c, 1.15) * s) / LOBE_PEAK_NORM
    return { z, r }
  }

  // Rings ir = 1 .. nRings - 1 around the lobe body.
  for (let ir = 1; ir < nRings; ir++) {
    const { z, r } = ringProfile(ir)
    for (let is = 0; is < nSec; is++) {
      const a = (TAU * is) / nSec
      vertices.push(toWorld([cx + r * Math.cos(a), cy + r * Math.sin(a), z]))
    }
  }
  const nucIndex = vertices.length
  vertices.push(toWorld([cx, cy, 0]))

  // Tip fan.
  for (let is = 0; is < nSec; is++) {
    const next = (is + 1) % nSec
    indices.push(tipIndex, base + 1 + is, base + 1 + next)
  }
  // Middle quad bands.
  for (let ir = 1; ir < nRings - 1; ir++) {
    const rowA = base + 1 + (ir - 1) * nSec
    const rowB = base + 1 + ir * nSec
    for (let is = 0; is < nSec; is++) {
      const next = (is + 1) % nSec
      indices.push(rowA + is, rowB + is, rowA + next, rowA + next, rowB + is, rowB + next)
    }
  }
  // Bottom pinch fan at carbon nucleus.
  const lastRow = base + 1 + (nRings - 2) * nSec
  for (let is = 0; is < nSec; is++) {
    const next = (is + 1) % nSec
    indices.push(lastRow + is, nucIndex, lastRow + next)
  }

  // Two orthogonal meridian loops + one belly ring keep the lobe crisp in both Three.js and SVG fallback.
  for (const meridianAngle of [0, Math.PI / 2]) {
    const ca = Math.cos(meridianAngle)
    const sa = Math.sin(meridianAngle)
    const loop: Vec3[] = [toWorld([cx, cy, 0])]
    for (let ir = nRings - 1; ir >= 1; ir--) {
      const { z, r } = ringProfile(ir)
      loop.push(toWorld([cx + r * ca, cy + r * sa, z]))
    }
    loop.push(toWorld([cx, cy, dir * length]))
    for (let ir = 1; ir < nRings; ir++) {
      const { z, r } = ringProfile(ir)
      loop.push(toWorld([cx - r * ca, cy - r * sa, z]))
    }
    loop.push(toWorld([cx, cy, 0]))
    lines.push({ points: loop, color, opacity: 0.72 })
  }

  const belly = ringProfile(Math.round(nRings * 0.45))
  const eqRing: Vec3[] = []
  for (let is = 0; is <= nSec; is++) {
    const a = (TAU * is) / nSec
    eqRing.push(toWorld([cx + belly.r * Math.cos(a), cy + belly.r * Math.sin(a), belly.z]))
  }
  lines.push({ points: eqRing, color, opacity: 0.52 })
}

export const lesson: SpatialLesson = {
  slug: 'huckel-benzene',
  blogSlug: 'why-six-pi-electrons-stabilise-a-ring-and-four-destabilise-it',
  title: 'Huckel aromaticity and Frost circles',
  category: 'chemistry',
  description:
    'Place carbon p orbitals on a regular polygon, read their energies off an inscribed Frost circle, and see why 6 pi electrons stabilise while 4 do not.',
  accent: ROSE,
  diagram: HuckelBenzeneDiagram,
  cameraDistance: 7.5,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · orbital phase / degenerate mixing angle φ from 0° to 360°',
  defaults: { n: 6, orbital: 1, charge: 0 },
  controls: [
    { key: 'n', label: 'Ring size n (carbons)', min: 3, max: 8, step: 1 },
    { key: 'orbital', label: 'Molecular orbital index k', min: 0, max: 7, step: 1 },
    {
      key: 'charge',
      label: 'Ring charge q (π electrons = n − q)',
      min: -1,
      max: 1,
      step: 1,
      choices: [
        { label: '−1 anion (+1 e⁻)', value: -1 },
        { label: '0 neutral', value: 0 },
        { label: '+1 cation (−1 e⁻)', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Benzene HOMO (6π, aromatic)', params: { n: 6, orbital: 1, charge: 0 } },
    { label: 'Cyclobutadiene SOMO (4π, antiaromatic)', params: { n: 4, orbital: 1, charge: 0 } },
    { label: 'Cyclopentadienyl anion (6π, aromatic)', params: { n: 5, orbital: 1, charge: -1 } },
    { label: 'Cyclooctatetraene SOMO (8π, planar)', params: { n: 8, orbital: 3, charge: 0 } },
  ],
  stops: [
    { label: 'Cosine basis (0°)', fraction: START },
    { label: 'Sine partner (90°)', fraction: 0.25 },
    { label: 'Sign inverted (180°)', fraction: 0.5 },
  ],
  legend: [
    { color: TEAL, label: 'Positive 2p_z lobe phase (+)' },
    { color: ROSE, label: 'Negative 2p_z lobe phase (−)' },
    { color: AMBER, label: 'Vertical nodal planes (ψ = 0)' },
    { color: SKY, label: 'Continuous standing wave u(θ, φ) and reference ring' },
    { color: SILVER, label: 'Carbon ring σ skeleton and C–H bonds' },
  ],
  explanation:
    'Each carbon of the planar regular polygon carries a vertical 2p_z dumbbell scaled by the exact real Hückel eigenvector coefficient c_j. Teal lobes mark positive wavefunction phase and rose lobes mark negative phase (opposite above and below the molecular plane). Translucent amber sheets mark the m vertical nodal planes where the continuous sky-blue standing wave crosses zero. Scrubbing the timeline rotates a degenerate pair smoothly through its 2D eigenspace while keeping Hc = Ec exact.',
  limitation:
    'Nearest-neighbour Hückel theory assumes planar regular polygons with uniform C–C resonance integral β < 0, zero overlap between neighbours, and no explicit electron-electron repulsion. Real antiaromatic rings escape their degenerate nonbonding shells by distorting: cyclobutadiene goes rectangular via pseudo-Jahn–Teller bond alternation and cyclooctatetraene folds into a non-planar D_2d tub. The model isolates the purely topological π-orbital origin of the 4k + 2 rule.',
  readouts(params, fraction = START) {
    const state = huckelState({ n: params.n, orbital: params.orbital, charge: params.charge }, fraction)
    const clampTag = state.clampedOrbital ? `, clamped from ${state.requestedOrbital}` : ''
    const phaseNote = state.active.degenerate
      ? `φ = ${(state.fraction * 360).toFixed(0)}°`
      : `cos φ = ${signed(state.waveScale, 3)}`
    const shellTag =
      state.classification === 'aromatic'
        ? `aromatic · gap ${state.homoLumoGap.toFixed(3)}|β|`
        : state.classification === 'antiaromatic'
          ? `antiaromatic · ${state.unpaired} unpaired, gap 0`
          : `radical · ${state.unpaired} unpaired, gap 0`
    const maxAmp = Math.max(...state.coefficients.map(Math.abs))
    return [
      {
        label: 'Active orbital & eigenvalue (Hc = Ec)',
        value: `k = ${state.k} (m = ${state.active.m}, ${state.active.parity}${clampTag}) · E = ${energyFormula(state.active.x, 3)} · ${phaseNote} · ‖Ac−xc‖ = ${state.eigenResidual.toExponential(1)}`,
      },
      {
        label: 'Total π energy & shell classification',
        value: `${state.formula} (${state.electrons} π e⁻) · E_π = ${state.electrons}α + ${state.bCyclic.toFixed(3)}β · ${shellTag}`,
      },
      {
        label: 'Delocalisation energy (β < 0)',
        value: `${signedOrZero(state.deLocalised, 3)}β vs ethylenes · ${signed(state.deLinear, 3)}β vs linear chain`,
      },
      {
        label: 'Coulson π bond order & lobe amplitude',
        value: `p_π = ${state.piBondOrder.toFixed(3)} / bond · max |c_j| = ${maxAmp.toFixed(3)} (c₀ = ${signedOrZero(state.coefficients[0], 3)})`,
      },
    ]
  },
  build(params, phase) {
    // Preserve exact fraction = 1 when phase === TAU so stop queries stay exact.
    const resolvedFraction = Math.abs(phase - TAU) < 1e-12 ? 1 : Math.min(1, Math.max(0, phase / TAU))
    const state = huckelState({ n: params.n, orbital: params.orbital, charge: params.charge }, resolvedFraction)
    const R = ringRadius(state.n)
    const bondLen = 2 * R * Math.sin(Math.PI / state.n)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    const posVertices: Vec3[] = []
    const posIndices: number[] = []
    const negVertices: Vec3[] = []
    const negIndices: number[] = []

    // 1. Carbon ring σ skeleton and radial C–H bonds.
    const ringWorld: Vec3[] = []
    for (let j = 0; j < state.n; j++) {
      const theta = (TAU * j) / state.n
      const cx = R * Math.cos(theta)
      const cy = R * Math.sin(theta)
      const hx = (R + CH_LENGTH) * Math.cos(theta)
      const hy = (R + CH_LENGTH) * Math.sin(theta)
      const cWorld = toWorld([cx, cy, 0])
      const hWorld = toWorld([hx, hy, 0])
      ringWorld.push(cWorld)
      lines.push({ points: [cWorld, hWorld], color: SILVER, opacity: 0.55 })
      points.push({ position: cWorld, color: SILVER, size: 0.075 })
      points.push({ position: hWorld, color: SILVER, size: 0.042 })

      // 2. Sculpted 2p_z dumbbell lobes scaled by |c_j|, with opposite phase above and below z = 0.
      const coeff = state.coefficients[j]
      const amp = Math.abs(coeff)
      if (amp > 0.015) {
        const len = Math.min(2.15, LOBE_SCALE * amp)
        const maxRad = Math.min(0.41 * len, 0.35 * bondLen)
        const upperPos = coeff >= 0
        addLobeGeometry(
          cx, cy, 1, len, maxRad,
          upperPos ? posVertices : negVertices,
          upperPos ? posIndices : negIndices,
          lines,
          upperPos ? TEAL : ROSE,
        )
        addLobeGeometry(
          cx, cy, -1, len, maxRad,
          upperPos ? negVertices : posVertices,
          upperPos ? negIndices : posIndices,
          lines,
          upperPos ? ROSE : TEAL,
        )
        // Accent bead on the teal (+) lobe tip that rides on the continuous standing wave.
        points.push({
          position: toWorld([cx, cy, (upperPos ? 1 : -1) * len]),
          color: TEAL,
          size: 0.042,
        })
      } else {
        // Carbon lies on a nodal plane: short vertical axis tick shows the empty 2p_z site.
        lines.push({
          points: [toWorld([cx, cy, -0.22]), toWorld([cx, cy, 0.22])],
          color: SILVER,
          opacity: 0.45,
        })
      }
    }
    // Closed C–C ring polygon plus subtle inner aromatic ring rail when aromatic.
    lines.push({ points: [...ringWorld, ringWorld[0]], color: SILVER, opacity: 0.96 })
    if (state.classification === 'aromatic') {
      const innerR = R * 0.72
      const innerPts: Vec3[] = []
      for (let i = 0; i <= 48; i++) {
        const a = (TAU * i) / 48
        innerPts.push(toWorld([innerR * Math.cos(a), innerR * Math.sin(a), 0]))
      }
      lines.push({ points: innerPts, color: SILVER, opacity: 0.38 })
    }

    // 3. Reference circle and continuous standing wave u(θ, φ) around the carbon ring.
    const refCircle: Vec3[] = []
    for (let i = 0; i <= 64; i++) {
      const a = (TAU * i) / 64
      refCircle.push(toWorld([R * Math.cos(a), R * Math.sin(a), 0]))
    }
    lines.push({ points: refCircle, color: SKY, opacity: 0.34 })

    const waveSamples = 96
    const waveCurve: Vec3[] = []
    for (let i = 0; i <= waveSamples; i++) {
      const a = (TAU * i) / waveSamples
      const u = continuousWaveValue(state.n, state.k, a, state.phase)
      const z = Math.max(-2.15, Math.min(2.15, LOBE_SCALE * u))
      waveCurve.push(toWorld([R * Math.cos(a), R * Math.sin(a), z]))
    }
    lines.push({ points: waveCurve, color: SKY, opacity: 0.92 })

    // 4. Translucent vertical nodal planes slicing through the ring.
    const nodeVertices: Vec3[] = []
    const nodeIndices: number[] = []
    const planeW = R + 0.46
    const planeH = 1.66
    for (const alpha of state.nodalAngles) {
      const ca = Math.cos(alpha)
      const sa = Math.sin(alpha)
      const p0 = toWorld([-planeW * ca, -planeW * sa, -planeH])
      const p1 = toWorld([planeW * ca, planeW * sa, -planeH])
      const p2 = toWorld([planeW * ca, planeW * sa, planeH])
      const p3 = toWorld([-planeW * ca, -planeW * sa, planeH])
      const base = nodeVertices.length
      nodeVertices.push(p0, p1, p2, p3)
      nodeIndices.push(base, base + 1, base + 2, base, base + 2, base + 3)

      lines.push({ points: [p0, p1, p2, p3, p0], color: AMBER, opacity: 0.72 })
      lines.push({
        points: [toWorld([-planeW * ca, -planeW * sa, 0]), toWorld([planeW * ca, planeW * sa, 0])],
        color: AMBER,
        opacity: 0.94,
      })
      points.push(
        { position: toWorld([R * ca, R * sa, 0]), color: AMBER, size: 0.056 },
        { position: toWorld([-R * ca, -R * sa, 0]), color: AMBER, size: 0.056 },
      )
    }

    if (nodeIndices.length > 0) surfaces.push({ vertices: nodeVertices, indices: nodeIndices, color: AMBER, opacity: 0.1 })
    if (posIndices.length > 0) surfaces.push({ vertices: posVertices, indices: posIndices, color: TEAL, opacity: 0.24 })
    if (negIndices.length > 0) surfaces.push({ vertices: negVertices, indices: negIndices, color: ROSE, opacity: 0.24 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'benzene-homo-lobes', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'cyclobutadiene-somo', kind: 'scene', params: { n: 4, orbital: 1, charge: 0 }, fraction: START, view: 'perspective' },
  { name: 'frost-circle-stability', kind: 'plate', fraction: START },
]
