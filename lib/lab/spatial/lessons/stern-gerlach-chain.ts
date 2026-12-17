import { SternGerlachChainDiagram } from '../../../../components/lab/spatial/diagrams/stern-gerlach-chain'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  chainState,
  recombinerProfile,
} from '../models/stern-gerlach-chain'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SILVER = '#e2ebf8'
const CYAN = '#55e6d0'
const VIOLET = '#b16cea'
const AMBER = '#ffc46b'
const ROSE = '#ff6b8b'
const STEEL = '#7b8ba8'

const START = 0.95
const BEAM_Y = -0.52
const X_START = -2.86
const X_END = 2.86
const X_SPAN = X_END - X_START

const STAGE1_X = -1.72
const STAGE2_X = 0
const STAGE3_X = 1.72
const STAGE1_LEN = 0.98
const STAGE2_LEN = 1.24
const STAGE3_LEN = 0.98

const BLOCH_Y = 1.46
const BLOCH_R = 0.48

/** Proper right-handed map from physical (x_p, y_p, z_p) to world (X beam, Y up, Z sideways). */
export const toWorldDir = ([x, y, z]: Vec3): Vec3 => [y, z, x]

/** Transverse magnet basis in world space for polar tilt θ from +z (+Y) toward +x (+Z). */
function stageBasis(theta: number): { n: Vec3; t: Vec3 } {
  const c = Math.cos(theta), s = Math.sin(theta)
  return { n: [0, c, s], t: [0, -s, c] }
}

function beamPoint(x: number, offsetN: number, n: Vec3, offsetT = 0, t: Vec3 = [0, 0, 1]): Vec3 {
  return [
    x,
    BEAM_Y + offsetN * n[1] + offsetT * t[1],
    offsetN * n[2] + offsetT * t[2],
  ]
}

/** Extrude a 2D polygon in local (t, n) coordinates along the beamline X ∈ [x0, x1]. */
function addExtrudedPrism(
  profile: readonly [number, number][],
  x0: number,
  x1: number,
  n: Vec3,
  t: Vec3,
  color: string,
  opacity: number,
  surfaces: SpatialSurface[],
  lines: SpatialLine[],
  lineOpacity = 0.72,
) {
  const m = profile.length
  const front: Vec3[] = profile.map(([pt, pn]) => beamPoint(x0, pn, n, pt, t))
  const back: Vec3[] = profile.map(([pt, pn]) => beamPoint(x1, pn, n, pt, t))
  const vertices: Vec3[] = [...front, ...back]
  const indices: number[] = []
  // Side quads
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m
    indices.push(i, j, m + j, i, m + j, m + i)
  }
  // End-cap fan (valid for star-shaped wedge and grooved pole cross-sections about centroid)
  let ct = 0, cn = 0
  for (const [pt, pn] of profile) { ct += pt; cn += pn }
  const cFront = vertices.length
  vertices.push(beamPoint(x0, cn / m, n, ct / m, t))
  const cBack = vertices.length
  vertices.push(beamPoint(x1, cn / m, n, ct / m, t))
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m
    indices.push(cFront, j, i, cBack, m + i, m + j)
  }
  surfaces.push({ vertices, indices, color, opacity })

  // Crisp wireframe outline: front face, back face, and key longitudinal ribs.
  lines.push({ points: [...front, front[0]], color, opacity: lineOpacity })
  lines.push({ points: [...back, back[0]], color, opacity: lineOpacity })
  for (let i = 0; i < m; i++) {
    lines.push({ points: [front[i], back[i]], color, opacity: lineOpacity * 0.75 })
  }
}

const WEDGE_PROFILE: readonly [number, number][] = [
  [0, 0.33],
  [0.21, 0.51],
  [0.25, 0.76],
  [-0.25, 0.76],
  [-0.21, 0.51],
]

const GROOVE_PROFILE: readonly [number, number][] = [
  [-0.25, -0.33],
  [-0.11, -0.45],
  [0.11, -0.45],
  [0.25, -0.33],
  [0.25, -0.76],
  [-0.25, -0.76],
]

function addSgMagnet(
  cx: number,
  length: number,
  theta: number,
  surfaces: SpatialSurface[],
  lines: SpatialLine[],
  accentWire = false,
) {
  const { n, t } = stageBasis(theta)
  const x0 = cx - length / 2
  const x1 = cx + length / 2
  addExtrudedPrism(WEDGE_PROFILE, x0, x1, n, t, STEEL, 0.16, surfaces, lines, accentWire ? 0.85 : 0.7)
  addExtrudedPrism(GROOVE_PROFILE, x0, x1, n, t, STEEL, 0.13, surfaces, lines, accentWire ? 0.78 : 0.64)
  // Knife-edge ridge highlight along the pointed +n pole tip so the magnet orientation reads immediately.
  lines.push({
    points: [beamPoint(x0, 0.33, n), beamPoint(x1, 0.33, n)],
    color: accentWire ? VIOLET : CYAN,
    opacity: 0.75,
  })
}

function addPlateBox(
  cx: number,
  thicknessX: number,
  centerN: number,
  halfN: number,
  halfT: number,
  theta: number,
  color: string,
  opacity: number,
  surfaces: SpatialSurface[],
  lines: SpatialLine[],
) {
  const { n, t } = stageBasis(theta)
  const rect: readonly [number, number][] = [
    [-halfT, centerN - halfN],
    [halfT, centerN - halfN],
    [halfT, centerN + halfN],
    [-halfT, centerN + halfN],
  ]
  addExtrudedPrism(rect, cx - thicknessX / 2, cx + thicknessX / 2, n, t, color, opacity, surfaces, lines, 0.92)
}

function addBeamSegment(
  pts: Vec3[],
  intensity: number,
  color: string,
  lines: SpatialLine[],
  points?: Vec3[],
) {
  if (intensity <= 1e-6 || pts.length < 2) return
  const amp = Math.sqrt(Math.min(1, intensity))
  lines.push({ points: pts, color, opacity: 0.32 + 0.68 * amp })
  if (points && points.length >= 2) {
    lines.push({ points, color, opacity: 0.2 + 0.45 * amp })
  }
}

function sampleFourZone(
  x0: number,
  x1: number,
  peak: number,
  branch: 1 | -1,
  n: Vec3,
  uMax = 1,
  samples = 18,
  offsetT = 0,
  t: Vec3 = [0, 0, 1],
): Vec3[] {
  const count = Math.max(2, Math.round(samples * uMax))
  const out: Vec3[] = []
  for (let i = 0; i <= count; i++) {
    const u = (uMax * i) / count
    const { displacement } = recombinerProfile(u)
    out.push(beamPoint(x0 + (x1 - x0) * u, branch * peak * displacement, n, offsetT, t))
  }
  return out
}

function sampleStage3Split(
  x0: number,
  x1: number,
  xEnd: number,
  branch: 1 | -1,
  n: Vec3,
  offsetT = 0,
  t: Vec3 = [0, 0, 1],
): Vec3[] {
  const out: Vec3[] = []
  const magSteps = 10
  const magPeak = 0.25
  const endOffset = 0.48
  for (let i = 0; i <= magSteps; i++) {
    const u = i / magSteps
    out.push(beamPoint(x0 + (x1 - x0) * u, branch * magPeak * u * u, n, offsetT, t))
  }
  const driftSteps = 4
  for (let i = 1; i <= driftSteps; i++) {
    const u = i / driftSteps
    const off = magPeak + (endOffset - magPeak) * u
    out.push(beamPoint(x1 + (xEnd - x1) * u, branch * off, n, offsetT, t))
  }
  return out
}

function stage3OffsetAtX(x: number): number {
  const x0 = STAGE3_X - STAGE3_LEN / 2
  const x1 = STAGE3_X + STAGE3_LEN / 2
  if (x <= x0) return 0
  if (x <= x1) {
    const u = (x - x0) / (x1 - x0)
    return 0.25 * u * u
  }
  const u = Math.min(1, (x - x1) / (X_END - x1))
  return 0.25 + 0.23 * u
}

/** Low-poly translucent Bloch sphere shell cached in local coordinates. */
const UNIT_SPHERE_TEMPLATE = (() => {
  const rings = 7, segs = 14
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= rings; i++) {
    const lat = (Math.PI * i) / rings
    const sy = Math.cos(lat), sr = Math.sin(lat)
    for (let j = 0; j < segs; j++) {
      const lon = (TAU * j) / segs
      vertices.push([sr * Math.cos(lon), sy, sr * Math.sin(lon)])
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const jNext = (j + 1) % segs
      const a = i * segs + j
      const b = i * segs + jNext
      const c = (i + 1) * segs + j
      const d = (i + 1) * segs + jNext
      if (i > 0) indices.push(a, b, c)
      if (i < rings - 1) indices.push(b, d, c)
    }
  }
  return { vertices, indices }
})()

function addBlochSphere(
  cx: number,
  axisTheta: number,
  stateVec: Vec3,
  vectorColor: string,
  secondaryVecs: { vec: Vec3; color: string; scale?: number }[],
  activeStage: boolean,
  surfaces: SpatialSurface[],
  lines: SpatialLine[],
  points: SpatialPoint[],
) {
  const centre: Vec3 = [cx, BLOCH_Y, 0]
  // Translucent sphere shell.
  surfaces.push({
    vertices: UNIT_SPHERE_TEMPLATE.vertices.map(([vx, vy, vz]) => [
      centre[0] + BLOCH_R * vx,
      centre[1] + BLOCH_R * vy,
      centre[2] + BLOCH_R * vz,
    ]),
    indices: UNIT_SPHERE_TEMPLATE.indices,
    color: STEEL,
    opacity: activeStage ? 0.11 : 0.06,
  })

  // Equator (x_p-y_p => world Z-X) and spin measurement meridian (x_p-z_p => world Z-Y).
  const eqPts: Vec3[] = []
  const merPts: Vec3[] = []
  const nSeg = 28
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg
    eqPts.push([centre[0] + BLOCH_R * Math.cos(a), centre[1], BLOCH_R * Math.sin(a)])
    merPts.push([centre[0], centre[1] + BLOCH_R * Math.cos(a), BLOCH_R * Math.sin(a)])
  }
  lines.push({ points: eqPts, color: STEEL, opacity: activeStage ? 0.6 : 0.4 })
  lines.push({ points: merPts, color: STEEL, opacity: activeStage ? 0.85 : 0.6 })

  // Analyser axis diameter along ±n̂(axisTheta) in the Y-Z plane.
  const { n } = stageBasis(axisTheta)
  const ext = BLOCH_R * 1.15
  lines.push({
    points: [
      [centre[0], centre[1] - ext * n[1], -ext * n[2]],
      [centre[0], centre[1] + ext * n[1], ext * n[2]],
    ],
    color: STEEL,
    opacity: 0.55,
  })
  // Vertical leader connecting magnet top to Bloch sphere bottom.
  lines.push({
    points: [[cx, 0.36, 0], [cx, BLOCH_Y - BLOCH_R - 0.08, 0]],
    color: STEEL,
    opacity: 0.3,
  })
  // North (+z) pole reference dot.
  points.push({ position: [centre[0], centre[1] + BLOCH_R, 0], color: STEEL, size: 0.032 })

  // Secondary reference vectors (blocked/rejected or coherent decomposition components).
  for (const item of secondaryVecs) {
    const rw = toWorldDir(item.vec)
    const rLen = Math.hypot(...rw)
    if (rLen > 1e-6) {
      const rScale = BLOCH_R * (item.scale ?? 1)
      const tip: Vec3 = [
        centre[0] + rScale * rw[0],
        centre[1] + rScale * rw[1],
        centre[2] + rScale * rw[2],
      ]
      lines.push({ points: [centre, tip], color: item.color, opacity: 0.52 })
      points.push({ position: tip, color: item.color, size: 0.042 })
    }
  }

  // Primary state vector arrow.
  const sw = toWorldDir(stateVec)
  const sLen = Math.hypot(...sw)
  if (sLen > 1e-6) {
    const tip: Vec3 = [
      centre[0] + BLOCH_R * sw[0],
      centre[1] + BLOCH_R * sw[1],
      centre[2] + BLOCH_R * sw[2],
    ]
    for (const seg of arrow(centre, tip, vectorColor)) {
      lines.push({ ...seg, opacity: 1 })
    }
    points.push({ position: tip, color: vectorColor, size: activeStage ? 0.072 : 0.058 })
  } else {
    points.push({ position: centre, color: STEEL, size: 0.052 })
  }
}

function pctText(p: number): string {
  const val = Math.abs(p * 100) < 1e-9 ? 0 : p * 100
  return `${val.toFixed(1)}%`
}

function signedText(v: number, digits = 3): string {
  if (Math.abs(v) < 0.5 * 10 ** -digits) return `0.${'0'.repeat(digits)}`
  return `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`
}

export const lesson: SpatialLesson = {
  slug: 'stern-gerlach-chain',
  blogSlug: 'measuring-spin-sideways-erases-what-you-just-knew',
  title: 'Sequential Stern-Gerlach analysers',
  category: 'physics',
  description: 'Insert a tilted spin analyser between two crossed magnets and watch a blocked beam climb back to 25 percent transmission.',
  accent: VIOLET,
  diagram: SternGerlachChainDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · silver-atom wavepacket from oven to Stage 3 detector',
  defaults: { theta: 90, mode: 0, theta3: 180 },
  controls: [
    { key: 'theta', label: 'Middle magnet angle θ', min: 0, max: 180, step: 5, unit: '°' },
    {
      key: 'mode',
      label: 'Stage 2 branch handling',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Block |−θ⟩', value: 0 },
        { label: 'Recombine coherently', value: 1 },
      ],
    },
    { key: 'theta3', label: 'Third analyser pass axis θ₃', min: 0, max: 180, step: 5, unit: '°' },
  ],
  presets: [
    { label: 'Blocked at 90° (25% peak)', params: { theta: 90, mode: 0, theta3: 180 } },
    { label: 'Coherent recombine (0%)', params: { theta: 90, mode: 1, theta3: 180 } },
    { label: 'Aligned middle magnet (0°)', params: { theta: 0, mode: 0, theta3: 180 } },
    { label: 'Parallel analysers (θ₃ = 0°)', params: { theta: 90, mode: 0, theta3: 0 } },
  ],
  stops: [
    { label: 'Oven · unpolarised', fraction: 0 },
    { label: 'Stage 1 · prepare |+z⟩', fraction: 0.2 },
    { label: 'Stage 2 · tilted split', fraction: 0.5 },
    { label: 'Stage 3 · detector', fraction: START },
  ],
  legend: [
    { color: SILVER, label: 'Unpolarised oven beam and travelling wavepacket' },
    { color: CYAN, label: 'Stage 1 prepared |+z⟩ beam and Bloch vector' },
    { color: VIOLET, label: 'Stage 2 |+θ⟩ and Stage 3 detected |+θ₃⟩ output' },
    { color: AMBER, label: 'Orthogonal deflected branches (|−z⟩, |−θ⟩, rejected)' },
    { color: ROSE, label: 'Physical beam-stop absorber plates' },
    { color: STEEL, label: 'Wedge-and-groove magnets, goniometer and Bloch spheres' },
  ],
  explanation: 'An unpolarised silver beam leaves the oven on the left and enters Stage 1, whose vertical wedge magnet splits it into |+z⟩ (cyan, upward) and |−z⟩ (amber, blocked by the rose plate). Stage 2 rotates in the transverse x-z plane by angle θ and splits the beam along ±n̂(θ). When its rose beam stop absorbs |−θ⟩, the surviving |+θ⟩ state loses all memory of |+z⟩ and feeds 25% of the prepared beam into the crossed Stage 3 |−z⟩ detector at θ = 90°. Switch Stage 2 to Coherent recombine and the beam stop retracts, both branches reunite smoothly, destructive interference cancels the amplitudes (+0.500 and −0.500), and the detector drops to 0.0%.',
  limitation: 'Each spin-1/2 projection and SU(2) rotation is exact, and the four-zone deflection curve matches RK4 integration of a silver-107 beam. For visibility the transverse beam split is magnified roughly 5,000 times over the real 45 µm laboratory gap, and coherent recombination assumes an ideal zero-phase-error (Δφ = 0) field integral rather than the ~10⁻⁵ field stability demanded by the Humpty-Dumpty problem.',
  readouts(params, fraction = START) {
    const state = chainState({ theta: params.theta, mode: params.mode, theta3: params.theta3 }, fraction)
    const halfTheta = (state.thetaDeg / 2).toFixed(1)
    const stage2Value = state.recombined
      ? '100.0% (both branches recombined)'
      : `${pctText(state.p2Blocked)} (cos² ${halfTheta}°)`
    const stage3Value = `${pctText(state.p3Active)} of |+z⟩ (${pctText(0.5 * state.p3Active)} of oven)`
    const ampValue = state.recombined
      ? `A₊ ${signedText(state.ampPlus)} · A₋ ${signedText(state.ampMinus)} (sum ${signedText(state.ampSum)})`
      : `A₊ ${signedText(state.ampPlus)} · A₋ blocked (${signedText(state.ampMinus)})`
    const [rx, , rz] = state.probe.blochNow
    const blochText = Math.hypot(rx, rz) < 1e-6
      ? 'r = (0, 0, 0)'
      : `r = (${signedText(rx, 2)}, 0, ${signedText(rz, 2)})`
    return [
      { label: 'Stage 2 transmission P₂|₁', value: stage2Value },
      { label: 'Stage 3 output P₃', value: stage3Value },
      { label: 'Path amplitudes to detector', value: ampValue },
      { label: 'Wavepacket probe', value: `${state.probe.stageLabel} · ${blochText}` },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = chainState({ theta: params.theta, mode: params.mode, theta3: params.theta3 }, fraction)
    const { theta, theta3, recombined } = state
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    const b1 = stageBasis(0)
    const b2 = stageBasis(theta)
    const b3 = stageBasis(theta3)

    // 1. Oven housing & collimator at X = -3.02..-2.68.
    addPlateBox(-2.85, 0.30, 0, 0.21, 0.21, 0, STEEL, 0.16, surfaces, lines)
    points.push({ position: [-2.70, BEAM_Y, 0], color: SILVER, size: 0.058 })

    // 2. Three 3D wedge-and-groove Stern-Gerlach magnets.
    addSgMagnet(STAGE1_X, STAGE1_LEN, 0, surfaces, lines, false)
    addSgMagnet(STAGE2_X, STAGE2_LEN, theta, surfaces, lines, true)
    addSgMagnet(STAGE3_X, STAGE3_LEN, theta3, surfaces, lines, false)

    // Stage 2 goniometer ring and θ angle arc from +z (0°) to θ.
    const gonioR = 0.90
    const gonioRing: Vec3[] = []
    for (let i = 0; i <= 36; i++) {
      const a = (TAU * i) / 36
      gonioRing.push([STAGE2_X, BEAM_Y + gonioR * Math.cos(a), gonioR * Math.sin(a)])
    }
    lines.push({ points: gonioRing, color: STEEL, opacity: 0.44 })
    // Reference 0° (+z) tick on goniometer ring.
    lines.push({
      points: [
        [STAGE2_X, BEAM_Y + (gonioR - 0.06), 0],
        [STAGE2_X, BEAM_Y + (gonioR + 0.08), 0],
      ],
      color: CYAN,
      opacity: 0.8,
    })
    if (theta > 1e-4) {
      const arcSteps = Math.max(4, Math.round((theta / Math.PI) * 18))
      const arcPts: Vec3[] = []
      for (let i = 0; i <= arcSteps; i++) {
        const a = (theta * i) / arcSteps
        arcPts.push([STAGE2_X, BEAM_Y + gonioR * Math.cos(a), gonioR * Math.sin(a)])
      }
      lines.push({ points: arcPts, color: VIOLET, opacity: 0.95 })
    }

    // 3. Physical beam-stop absorber plates (Stage 1 fixed on |−z⟩; Stage 2 on |−θ⟩ when blocking).
    addPlateBox(STAGE1_X, 0.07, -0.25, 0.11, 0.15, 0, ROSE, 0.3, surfaces, lines)
    if (!recombined) {
      addPlateBox(STAGE2_X, 0.07, -0.28, 0.11, 0.16, theta, ROSE, 0.32, surfaces, lines)
    }

    // 4. Stage 3 detector plate (+n̂₃) and rejected beam-dump plate (−n̂₃).
    const detPos = beamPoint(X_END, 0.48, b3.n)
    const rejPos = beamPoint(X_END, -0.48, b3.n)
    addPlateBox(X_END, 0.06, 0.48, 0.15, 0.17, theta3, state.stage3Extinguished ? STEEL : VIOLET, state.stage3Extinguished ? 0.14 : 0.3, surfaces, lines)
    addPlateBox(X_END, 0.06, -0.48, 0.15, 0.17, theta3, STEEL, 0.12, surfaces, lines)
    if (!state.stage3Extinguished) {
      points.push({ position: detPos, color: VIOLET, size: 0.06 + 0.045 * Math.sqrt(state.p3Active) })
    }
    if (state.p3RejectedActive > 1e-6) {
      points.push({ position: rejPos, color: AMBER, size: 0.05 + 0.035 * Math.sqrt(state.p3RejectedActive) })
    }

    // 5. Continuous glowing atomic beams across all three stages.
    const s1In = STAGE1_X - STAGE1_LEN / 2
    const s1Out = STAGE1_X + STAGE1_LEN / 2
    const s2In = STAGE2_X - STAGE2_LEN / 2
    const s2Out = STAGE2_X + STAGE2_LEN / 2
    const s3In = STAGE3_X - STAGE3_LEN / 2
    const s3Out = STAGE3_X + STAGE3_LEN / 2

    // Oven → Stage 1 (unpolarised, 100%).
    addBeamSegment(
      [[X_START, BEAM_Y, 0], [s1In, BEAM_Y, 0]],
      1,
      SILVER,
      lines,
      [[X_START, BEAM_Y + 0.02, 0], [s1In, BEAM_Y + 0.02, 0]],
    )

    // Stage 1: |+z⟩ upper branch passes; |−z⟩ lower branch stops at midpoint.
    addBeamSegment(
      sampleFourZone(s1In, s1Out, 0.25, 1, b1.n, 1, 18),
      0.5,
      CYAN,
      lines,
      sampleFourZone(s1In, s1Out, 0.25, 1, b1.n, 1, 18, 0.022, b1.t),
    )
    addBeamSegment(
      sampleFourZone(s1In, s1Out, 0.25, -1, b1.n, 0.5, 10),
      0.5,
      AMBER,
      lines,
    )

    // Stage 1 → Stage 2: pure |+z⟩ beam.
    addBeamSegment(
      [[s1Out, BEAM_Y, 0], [s2In, BEAM_Y, 0]],
      1,
      CYAN,
      lines,
      [[s1Out, BEAM_Y + 0.018, 0], [s2In, BEAM_Y + 0.018, 0]],
    )

    // Stage 2: rotated split along ±n̂₂(θ).
    addBeamSegment(
      sampleFourZone(s2In, s2Out, 0.28, 1, b2.n, 1, 20),
      state.p2Blocked,
      VIOLET,
      lines,
      sampleFourZone(s2In, s2Out, 0.28, 1, b2.n, 1, 20, 0.022, b2.t),
    )
    addBeamSegment(
      sampleFourZone(s2In, s2Out, 0.28, -1, b2.n, recombined ? 1 : 0.5, 20),
      state.p2Minus,
      AMBER,
      lines,
      recombined ? sampleFourZone(s2In, s2Out, 0.28, -1, b2.n, 1, 20, 0.022, b2.t) : undefined,
    )

    // Stage 2 → Stage 3: |+θ⟩ (violet) if blocked, or restored |+z⟩ (cyan) if recombined!
    const midOutColor = recombined ? CYAN : VIOLET
    addBeamSegment(
      [[s2Out, BEAM_Y, 0], [s3In, BEAM_Y, 0]],
      state.p2Active,
      midOutColor,
      lines,
      [[s2Out, BEAM_Y + 0.018, 0], [s3In, BEAM_Y + 0.018, 0]],
    )

    // Stage 3 → Detector & Rejected dump.
    addBeamSegment(
      sampleStage3Split(s3In, s3Out, X_END, 1, b3.n),
      state.p3Active,
      VIOLET,
      lines,
      sampleStage3Split(s3In, s3Out, X_END, 1, b3.n, 0.022, b3.t),
    )
    addBeamSegment(
      sampleStage3Split(s3In, s3Out, X_END, -1, b3.n),
      state.p3RejectedActive,
      AMBER,
      lines,
      sampleStage3Split(s3In, s3Out, X_END, -1, b3.n, 0.022, b3.t),
    )

    // 6. Travelling wavepacket beads driven by timeline fraction ∈ [0, 1].
    const xNow = X_START + X_SPAN * fraction
    if (xNow < s1In) {
      points.push({ position: [xNow, BEAM_Y, 0], color: SILVER, size: 0.085 })
    } else if (xNow <= s1Out) {
      const u = (xNow - s1In) / (s1Out - s1In)
      const d = 0.25 * recombinerProfile(u).displacement
      points.push({ position: beamPoint(xNow, d, b1.n), color: CYAN, size: 0.08 })
      if (u <= 0.5) {
        points.push({ position: beamPoint(xNow, -d, b1.n), color: AMBER, size: 0.074 })
      }
    } else if (xNow < s2In) {
      points.push({ position: [xNow, BEAM_Y, 0], color: CYAN, size: 0.08 })
    } else if (xNow <= s2Out) {
      const u = (xNow - s2In) / (s2Out - s2In)
      const d = 0.28 * recombinerProfile(u).displacement
      if (state.p2Blocked > 1e-6) {
        points.push({
          position: beamPoint(xNow, d, b2.n),
          color: VIOLET,
          size: 0.05 + 0.044 * Math.sqrt(state.p2Blocked),
        })
      }
      if (state.p2Minus > 1e-6 && (recombined || u <= 0.5)) {
        points.push({
          position: beamPoint(xNow, -d, b2.n),
          color: AMBER,
          size: 0.05 + 0.044 * Math.sqrt(state.p2Minus),
        })
      }
    } else if (xNow < s3In) {
      if (state.p2Active > 1e-6) {
        points.push({
          position: [xNow, BEAM_Y, 0],
          color: midOutColor,
          size: 0.054 + 0.038 * Math.sqrt(state.p2Active),
        })
      }
    } else {
      const d3 = stage3OffsetAtX(xNow)
      if (state.p3Active > 1e-6) {
        points.push({
          position: beamPoint(xNow, d3, b3.n),
          color: VIOLET,
          size: 0.054 + 0.044 * Math.sqrt(state.p3Active),
        })
      }
      if (state.p3RejectedActive > 1e-6) {
        points.push({
          position: beamPoint(xNow, -d3, b3.n),
          color: AMBER,
          size: 0.05 + 0.04 * Math.sqrt(state.p3RejectedActive),
        })
      }
    }

    // 7. Three miniature Bloch spheres above Stages 1, 2 and 3.
    const activeStage = state.probe.stage
    addBlochSphere(STAGE1_X, 0, state.bloch1, CYAN, [{ vec: [0, 0, -1], color: AMBER }], activeStage === 1, surfaces, lines, points)

    const s2BlockedVec: Vec3 = [-Math.sin(theta), 0, -Math.cos(theta)]
    const s2Secondary = recombined
      ? [
          { vec: state.bloch2Blocked, color: VIOLET, scale: 0.72 },
          { vec: s2BlockedVec, color: AMBER, scale: 0.72 },
        ]
      : (state.p2Minus > 1e-6 ? [{ vec: s2BlockedVec, color: AMBER }] : [])
    addBlochSphere(
      STAGE2_X,
      theta,
      state.bloch2,
      recombined ? CYAN : VIOLET,
      s2Secondary,
      activeStage === 2,
      surfaces,
      lines,
      points,
    )

    const s3RejectedVec: Vec3 = [-Math.sin(theta3), 0, -Math.cos(theta3)]
    addBlochSphere(
      STAGE3_X,
      theta3,
      state.bloch3,
      VIOLET,
      state.p3RejectedActive > 1e-6 ? [{ vec: s3RejectedVec, color: AMBER }] : [],
      activeStage === 3,
      surfaces,
      lines,
      points,
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'blocked-quarter-revival', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'coherent-recombine-dark', kind: 'scene', params: { mode: 1 }, fraction: START, view: 'perspective' },
  { name: 'transmission-waterfall-plate', kind: 'plate', params: { theta: 90, mode: 0, theta3: 180 }, fraction: START },
]
