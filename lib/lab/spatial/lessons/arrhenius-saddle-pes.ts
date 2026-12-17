import { ArrheniusSaddlePesDiagram } from '../../../../components/lab/spatial/diagrams/arrhenius-saddle-pes'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  R_MAX,
  R_MIN,
  V_CEILING,
  getRegimeData,
  lepsPotential,
  reactionState,
  type RegimeIndex,
  type Vec2,
} from '../models/arrhenius-saddle-pes'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const ROSE = '#f472b6'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'

const START = 0.5
const R_MID = 0.5 * (R_MIN + R_MAX)
const HORIZ_SCALE = 1.66
const Y_DATUM = -0.84
const Y_SCALE = 0.92
const FLOOR_Y = -1.52

/** Map collinear bond lengths (r_AB, r_BC) in A and potential V in eV into world (x, y up, z). */
export function toWorld(r1: number, r2: number, energyEv: number, lift = 0): Vec3 {
  const clampedR1 = Math.min(R_MAX, Math.max(R_MIN, r1))
  const clampedR2 = Math.min(R_MAX, Math.max(R_MIN, r2))
  const clampedV = Math.min(V_CEILING, Math.max(-0.70, energyEv))
  return [
    HORIZ_SCALE * (clampedR2 - R_MID),
    Y_DATUM + Y_SCALE * clampedV + lift,
    HORIZ_SCALE * (clampedR1 - R_MID),
  ]
}

// Floating collinear A-B-C molecule inset above the back-right sky of the surface.
const INSET_CENTRE: Vec3 = [0.25, 1.82, -1.48]
const INSET_AXIS: Vec3 = [0.829, 0, -0.559]
const ATOM_SCALE = 0.34

function atomPos(offsetA: number): Vec3 {
  return [
    INSET_CENTRE[0] + ATOM_SCALE * offsetA * INSET_AXIS[0],
    INSET_CENTRE[1] + ATOM_SCALE * offsetA * INSET_AXIS[1],
    INSET_CENTRE[2] + ATOM_SCALE * offsetA * INSET_AXIS[2],
  ]
}

type SurfaceMeshCache = {
  surface: SpatialSurface
  lines: SpatialLine[]
}

const meshCache = new Map<RegimeIndex, SurfaceMeshCache>()

/**
 * Build a smoothly ceiling-clipped 3D triangle mesh of V(r_AB, r_BC) <= V_CEILING,
 * plus iso-energy contour rings, saddle-level separatrix, base coordinate frame, and MEP.
 */
function buildStaticSurface(regimeIndex: number): SurfaceMeshCache {
  const data = getRegimeData(regimeIndex)
  const hit = meshCache.get(data.regime.index)
  if (hit) return hit

  const gridN = 32
  const dr = (R_MAX - R_MIN) / gridN
  const gridV: number[][] = Array.from({ length: gridN + 1 }, (_, i) =>
    Array.from({ length: gridN + 1 }, (_, j) => lepsPotential(R_MIN + i * dr, R_MIN + j * dr, data.regime)),
  )

  const vertices: Vec3[] = []
  const indices: number[] = []
  const vertexMap = new Map<string, number>()

  const addVertex = (r1: number, r2: number, v: number): number => {
    const key = `${Math.round(r1 * 1e4)},${Math.round(r2 * 1e4)},${Math.round(v * 1e4)}`
    const existing = vertexMap.get(key)
    if (existing !== undefined) return existing
    const idx = vertices.length
    vertices.push(toWorld(r1, r2, v))
    vertexMap.set(key, idx)
    return idx
  }

  type TriPt = [number, number, number] // [r1, r2, V]
  const clipInterp = (a: TriPt, b: TriPt): TriPt => {
    const t = Math.abs(b[2] - a[2]) < 1e-12 ? 0.5 : (V_CEILING - a[2]) / (b[2] - a[2])
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), V_CEILING]
  }

  const emitClippedTri = (p0: TriPt, p1: TriPt, p2: TriPt) => {
    const pts = [p0, p1, p2]
    const inside = pts.filter(p => p[2] <= V_CEILING)
    const outside = pts.filter(p => p[2] > V_CEILING)
    if (inside.length === 0) return
    if (inside.length === 3) {
      indices.push(addVertex(...p0), addVertex(...p1), addVertex(...p2))
      return
    }
    if (inside.length === 1) {
      const a = inside[0]
      const b = clipInterp(a, outside[0])
      const c = clipInterp(a, outside[1])
      indices.push(addVertex(...a), addVertex(...b), addVertex(...c))
      return
    }
    // Two vertices inside, one outside -> clip to a quad split into two triangles.
    const a = inside[0]
    const b = inside[1]
    const out = outside[0]
    const ac = clipInterp(a, out)
    const bc = clipInterp(b, out)
    const ia = addVertex(...a)
    const ib = addVertex(...b)
    const iac = addVertex(...ac)
    const ibc = addVertex(...bc)
    indices.push(ia, ib, ibc, ia, ibc, iac)
  }

  for (let i = 0; i < gridN; i++) {
    const r1a = R_MIN + i * dr
    const r1b = r1a + dr
    for (let j = 0; j < gridN; j++) {
      const r2a = R_MIN + j * dr
      const r2b = r2a + dr
      const p00: TriPt = [r1a, r2a, gridV[i][j]]
      const p10: TriPt = [r1b, r2a, gridV[i + 1][j]]
      const p11: TriPt = [r1b, r2b, gridV[i + 1][j + 1]]
      const p01: TriPt = [r1a, r2b, gridV[i][j + 1]]
      emitClippedTri(p00, p10, p11)
      emitClippedTri(p00, p11, p01)
    }
  }

  const surface: SpatialSurface = { vertices, indices, color: SKY, opacity: 0.17 }
  const lines: SpatialLine[] = []

  // Iso-energy contours directly on the 3D surface.
  for (const level of data.contours) {
    if (level.energy > V_CEILING + 1e-6) continue
    for (const chain of level.polylines) {
      lines.push({
        points: chain.map(([r1, r2]) => toWorld(r1, r2, level.energy, 0.012)),
        color: SKY,
        opacity: level.energy > 1.9 ? 0.55 : 0.38,
      })
    }
  }

  // Transverse canyon-wall cross-section ribs so the U-shaped valleys and saddle bowl read clearly in 3D.
  const ribPositions = [0.75, 1.0, 1.35, 1.8, 2.3, 2.8]
  const traceRib = (fixedAxis: 'r1' | 'r2', fixedVal: number) => {
    const samples = 44
    let segment: Vec3[] = []
    for (let k = 0; k <= samples; k++) {
      const scan = R_MIN + ((R_MAX - R_MIN) * k) / samples
      const r1 = fixedAxis === 'r1' ? fixedVal : scan
      const r2 = fixedAxis === 'r2' ? fixedVal : scan
      const v = lepsPotential(r1, r2, data.regime)
      if (v <= V_CEILING) {
        segment.push(toWorld(r1, r2, v, 0.008))
      } else if (segment.length >= 2) {
        lines.push({ points: segment, color: SKY, opacity: 0.24 })
        segment = []
      } else {
        segment = []
      }
    }
    if (segment.length >= 2) lines.push({ points: segment, color: SKY, opacity: 0.24 })
  }
  for (const pos of ribPositions) {
    traceRib('r1', pos)
    traceRib('r2', pos)
  }

  // Highlighted saddle-level separatrix contour V = E_a.
  for (const chain of data.saddleContour.polylines) {
    lines.push({
      points: chain.map(([r1, r2]) => toWorld(r1, r2, data.saddle.barrierEv, 0.022)),
      color: VIOLET,
      opacity: 0.78,
    })
  }

  // Crisp coordinate base frame below the valleys showing the (r_AB, r_BC) domain [0.5, 3.0]^2 A.
  const floorCorner = (r1: number, r2: number): Vec3 => [
    HORIZ_SCALE * (r2 - R_MID),
    FLOOR_Y,
    HORIZ_SCALE * (r1 - R_MID),
  ]
  lines.push({
    points: [
      floorCorner(R_MIN, R_MIN),
      floorCorner(R_MAX, R_MIN),
      floorCorner(R_MAX, R_MAX),
      floorCorner(R_MIN, R_MAX),
      floorCorner(R_MIN, R_MIN),
    ],
    color: VIOLET,
    opacity: 0.34,
  })
  // Equilibrium bond guide lines on the floor at r_AB = r_e and r_BC = r_e.
  lines.push(
    { points: [floorCorner(R_MIN, data.regime.re[1]), floorCorner(R_MAX, data.regime.re[1])], color: VIOLET, opacity: 0.24 },
    { points: [floorCorner(data.regime.re[0], R_MIN), floorCorner(data.regime.re[0], R_MAX)], color: VIOLET, opacity: 0.24 },
  )

  // Minimum-energy path (MEP) along the valley floor (on the surface + projected shadow on the floor).
  lines.push(
    {
      points: data.mep.map(pt => toWorld(pt.r1, pt.r2, pt.V, 0.032)),
      color: AMBER,
      opacity: 0.92,
    },
    {
      points: data.mep.map(pt => floorCorner(pt.r1, pt.r2)),
      color: AMBER,
      opacity: 0.26,
    },
  )

  // Saddle-point beacon stem and local Hessian eigenvector cross (unstable vs symmetric stretch).
  const { saddle } = data
  const saddleTop = toWorld(saddle.r1, saddle.r2, saddle.barrierEv, 0.04)
  const saddleFloor = floorCorner(saddle.r1, saddle.r2)
  lines.push({ points: [saddleFloor, saddleTop], color: ROSE, opacity: 0.72 })

  const modeArc = (dir: Vec2, span: number): Vec3[] =>
    Array.from({ length: 13 }, (_, k) => {
      const u = -span + (2 * span * k) / 12
      const r1 = saddle.r1 + u * dir[0]
      const r2 = saddle.r2 + u * dir[1]
      return toWorld(r1, r2, lepsPotential(r1, r2, data.regime), 0.045)
    })
  lines.push(
    { points: modeArc(saddle.vNeg, 0.26), color: ROSE, opacity: 0.95 },
    { points: modeArc(saddle.vPos, 0.20), color: ROSE, opacity: 0.6 },
  )

  const built: SurfaceMeshCache = { surface, lines }
  meshCache.set(data.regime.index, built)
  return built
}

function signedEv(value: number, digits = 3): string {
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `−${abs}` : `+${abs}`
}

function fixedNum(value: number, digits: number): string {
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `−${abs}` : abs
}

export const lesson: SpatialLesson = {
  slug: 'arrhenius-saddle-pes',
  blogSlug: 'why-a-reaction-climbs-a-mountain-pass-instead-of-going-straight',
  title: 'Potential energy surface and saddle point',
  description: 'Send a collinear exchange reaction across a 3D Morse valley and watch it cross a mountain pass instead of snapping a bond.',
  category: 'chemistry',
  accent: ROSE,
  diagram: ArrheniusSaddlePesDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · collision time t from 0 to 48 fs',
  defaults: { energy: 0.55, regime: 0, vibration: 0, phase: 0 },
  controls: [
    { key: 'energy', label: 'Collision energy E_col', min: 0.15, max: 1.0, step: 0.05, unit: 'eV' },
    {
      key: 'regime',
      label: 'Surface asymmetry',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Symmetric H + H₂', value: 0 },
        { label: 'Exothermic · early', value: 1 },
        { label: 'Endothermic · late', value: 2 },
      ],
    },
    { key: 'vibration', label: 'Reactant bond vibration E_vib', min: 0, max: 0.4, step: 0.05, unit: 'eV' },
    { key: 'phase', label: 'Initial vibration phase', min: 0, max: 330, step: 30, unit: '°' },
  ],
  presets: [
    { label: 'Symmetric H + H₂ pass', params: { energy: 0.55, regime: 0, vibration: 0, phase: 0 } },
    { label: 'Sub-barrier bounce', params: { energy: 0.3, regime: 0, vibration: 0, phase: 0 } },
    { label: 'Exothermic early pass', params: { energy: 0.55, regime: 1, vibration: 0, phase: 0 } },
    { label: 'Vibration climbs late pass', params: { energy: 0.55, regime: 2, vibration: 0.35, phase: 0 } },
  ],
  stops: [
    { label: 'Reactant valley', fraction: 0 },
    { label: 'Over the pass', fraction: 0.38 },
    { label: 'Mid-collision', fraction: START },
    { label: 'Exit channel', fraction: 1 },
  ],
  legend: [
    { color: SKY, label: 'LEPS potential surface V(r_AB, r_BC) and iso-energy contours' },
    { color: VIOLET, label: 'Saddle-energy contour V = E_a and coordinate frame' },
    { color: AMBER, label: 'Minimum-energy path (MEP) along the valley floor' },
    { color: ROSE, label: 'First-order saddle point beacon and Hessian modes' },
    { color: CYAN, label: 'Classical RK4 trajectory ribbon and reaction bead' },
    { color: WHITE, label: 'Collinear A–B–C atoms inset (live bond lengths)' },
  ],
  explanation: 'The floor spans the two collinear bond lengths r_AB and r_BC from 0.50 to 3.00 Å, and height is the London–Eyring–Polanyi–Sato potential energy clipped at 2.15 eV. Reactants A + BC enter from the left canyon, products AB + C leave down the right canyon, and the amber minimum-energy path threads the rose first-order saddle pass between them. Play integrates the exact Wilson G-matrix equations of motion by fourth-order Runge–Kutta, carrying the cyan bead and the white three-atom inset above the rim across the pass or back out in a bounce.',
  limitation: 'Collinear 180° geometry only, on an empirical Morse singlet/triplet LEPS surface clipped at 2.15 eV with classical Newtonian trajectories. Bending modes, zero-point vibrational energy, quantum tunnelling through the 2025i cm⁻¹ barrier, and non-adiabatic electronic crossings are omitted.',
  readouts(params, fraction = START) {
    const state = reactionState(
      {
        energy: params.energy ?? 0.55,
        regime: params.regime ?? 0,
        vibration: params.vibration ?? 0,
        phase: params.phase ?? 0,
      },
      fraction,
    )
    const { regimeData, trajectory, current, stageLabel } = state
    const { saddle } = regimeData
    const pctDe = (saddle.barrierFractionOfDe * 100).toFixed(1)

    const outcomeValue = trajectory.reacted
      ? `Reactive · crossed at ${(trajectory.crossingTimeFs ?? 0).toFixed(1)} fs · ${signedEv(trajectory.excessOverBarrierEv)} eV vs E_a`
      : `Non-reactive bounce · turned at ${(trajectory.turningTimeFs ?? 0).toFixed(1)} fs · ${signedEv(trajectory.excessOverBarrierEv)} eV vs E_a`

    const frameDetail = trajectory.reacted && trajectory.productVibEv !== null
      ? `prod vib ${trajectory.productVibEv.toFixed(3)} eV`
      : stageLabel

    return [
      {
        label: 'Outcome · pass excess',
        value: outcomeValue,
      },
      {
        label: 'Saddle pass · E_a and (r_AB‡, r_BC‡)',
        value: `${saddle.barrierEv.toFixed(3)} eV (${saddle.barrierKcal.toFixed(2)} kcal/mol, ${pctDe}% of D_e) at (${saddle.r1.toFixed(3)}, ${saddle.r2.toFixed(3)}) Å`,
      },
      {
        label: 'Saddle modes · imaginary and symmetric',
        value: `ν‡ = ${saddle.nuImagCm1.toFixed(0)}i cm⁻¹, ν_s = ${saddle.nuSymCm1.toFixed(0)} cm⁻¹ · λ = (${fixedNum(saddle.lambdaNeg, 2)}, +${saddle.lambdaPos.toFixed(2)}) eV/Å²`,
      },
      {
        label: 'This frame · bond lengths and energy',
        value: `t = ${current.t.toFixed(1)} fs · (${current.r1.toFixed(2)}, ${current.r2.toFixed(2)}) Å · V ${fixedNum(current.V, 3)} eV · ${frameDetail}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = reactionState(
      {
        energy: params.energy ?? 0.55,
        regime: params.regime ?? 0,
        vibration: params.vibration ?? 0,
        phase: params.phase ?? 0,
      },
      fraction,
    )
    const { regimeData, trajectory, current, travelledIndex } = state
    const staticScene = buildStaticSurface(regimeData.regime.index)

    const lines: SpatialLine[] = [...staticScene.lines]
    const points: SpatialPoint[] = []

    // Saddle-point beacon marker.
    const { saddle } = regimeData
    points.push({
      position: toWorld(saddle.r1, saddle.r2, saddle.barrierEv, 0.055),
      color: ROSE,
      size: 0.085,
    })

    // Full trajectory preview (faint) and travelled trajectory ribbon (bright) slightly lifted above the surface.
    const fullPts = trajectory.samples.map(pt => toWorld(pt.r1, pt.r2, pt.V, 0.048))
    const beadPos = toWorld(current.r1, current.r2, current.V, 0.056)
    const travelledPts = [
      ...trajectory.samples.slice(0, travelledIndex + 1).map(pt => toWorld(pt.r1, pt.r2, pt.V, 0.052)),
      beadPos,
    ]
    if (fullPts.length >= 2) lines.push({ points: fullPts, color: CYAN, opacity: 0.34 })
    if (travelledPts.length >= 2) lines.push({ points: travelledPts, color: CYAN, opacity: 1 })
    points.push({ position: beadPos, color: CYAN, size: 0.095 })

    // Collinear A-B-C molecule inset (exact equal-mass centre-of-mass coordinates at current r_AB, r_BC).
    const r1 = Math.min(R_MAX, Math.max(R_MIN, current.r1))
    const r2 = Math.min(R_MAX, Math.max(R_MIN, current.r2))
    const xA = -(2 * r1 + r2) / 3
    const xB = (r1 - r2) / 3
    const xC = (r1 + 2 * r2) / 3
    const pA = atomPos(xA)
    const pB = atomPos(xB)
    const pC = atomPos(xC)
    const bondOrderAB = Math.min(1, Math.exp(-(r1 - regimeData.regime.re[0]) / 0.45))
    const bondOrderBC = Math.min(1, Math.exp(-(r2 - regimeData.regime.re[1]) / 0.45))

    lines.push(
      { points: [atomPos(-2.2), atomPos(2.2)], color: WHITE, opacity: 0.2 },
      { points: [pA, pB], color: WHITE, opacity: 0.22 + 0.78 * bondOrderAB },
      { points: [pB, pC], color: WHITE, opacity: 0.22 + 0.78 * bondOrderBC },
    )
    points.push(
      { position: pA, color: WHITE, size: 0.072 },
      { position: pB, color: WHITE, size: 0.088 },
      { position: pC, color: WHITE, size: 0.072 },
    )

    return {
      lines,
      surfaces: [staticScene.surface],
      points,
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'symmetric-saddle-pass', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'sub-barrier-bounce', kind: 'scene', params: { energy: 0.3 }, fraction: 0.75, view: 'perspective' },
  { name: 'pes-contour-eyring-plate', kind: 'plate', fraction: START },
]
