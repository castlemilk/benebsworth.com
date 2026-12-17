import { GaussBonnetSaddleDiagram } from '../../../../components/lab/spatial/diagrams/gauss-bonnet-saddle'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, RAD, U_LIMIT, osculatingArc, saddleState, surfaceDifferential, surfacePoint,
} from '../models/gauss-bonnet-saddle'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const WHITE = '#eff8ff'
const VIOLET = '#b59aff'
const LIME = '#bef264'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const CYAN = '#55e6d0'

/** World units per catenoid throat radius a = 1; fills the stage while keeping all vertices inside ±3.15. */
export const WORLD_SCALE = 0.86
const START = 0.5
const MESH_U = 48
const MESH_V = 20

/** Proper rotation sending model Z (symmetry/screw axis) to world +y and angling +X 35° off camera so N and saddle arcs read clearly. */
const TURN = -12 * DEG
const COS_T = Math.cos(TURN)
const SIN_T = Math.sin(TURN)

export const toWorld = ([x, y, z]: Vec3): Vec3 => [
  WORLD_SCALE * (COS_T * x - SIN_T * y),
  WORLD_SCALE * z,
  WORLD_SCALE * (-SIN_T * x - COS_T * y),
]

const dirToWorld = ([x, y, z]: Vec3): Vec3 => [
  COS_T * x - SIN_T * y,
  z,
  -SIN_T * x - COS_T * y,
]

const offsetPoint = (p: Vec3, dir: Vec3, dist: number): Vec3 => [
  p[0] + dir[0] * dist,
  p[1] + dir[1] * dist,
  p[2] + dir[2] * dist,
]

const signed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return (0).toFixed(digits)
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(digits)}`
}

const minus = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}

const driftText = (value: number) => {
  if (value <= 1e-12) return '≤1e−12'
  const exp = Math.floor(Math.log10(value))
  const mant = value / 10 ** exp
  return `${mant.toFixed(1)}e${exp < 0 ? `−${Math.abs(exp)}` : exp}`
}

/** Double-ended axis bar along unit direction `dir` through `origin`, with small arrowheads at both tips. */
function doubleArrow(origin: Vec3, dir: Vec3, halfLength: number, color: string): SpatialLine[] {
  const a = offsetPoint(origin, dir, -halfLength)
  const b = offsetPoint(origin, dir, halfLength)
  const tipPos = arrow(origin, b, color)
  const tipNeg = arrow(origin, a, color)
  // Keep one continuous shaft plus the two arrowhead chevrons.
  const lines: SpatialLine[] = [{ points: [a, b], color, opacity: 1 }]
  if (tipPos[1]) lines.push({ ...tipPos[1], opacity: 1 })
  if (tipNeg[1]) lines.push({ ...tipNeg[1], opacity: 1 })
  return lines
}

export const lesson: SpatialLesson = {
  slug: 'gauss-bonnet-saddle',
  blogSlug: 'bending-paper-never-changes-its-curvature',
  title: 'Catenoid to helicoid bending',
  category: 'maths',
  description: 'Bend a catenoid into a helicoid without stretching and check that Gaussian curvature never moves.',
  accent: BLUE,
  diagram: GaussBonnetSaddleDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · probe position along the geodesic, lower rim to upper rim',
  defaults: { alpha: 45, vMax: 1.2, geodesicAngle: 45 },
  controls: [
    { key: 'alpha', label: 'Bonnet bending angle α', min: 0, max: 90, step: 1, unit: '°' },
    { key: 'vMax', label: 'Patch half-width v_max', min: 0.6, max: 1.4, step: 0.1 },
    { key: 'geodesicAngle', label: 'Geodesic heading at waist ψ₀', min: 0, max: 90, step: 5, unit: '°' },
  ],
  presets: [
    { label: 'Mid-bend Bonnet (45°)', params: { alpha: 45, vMax: 1.2, geodesicAngle: 45 } },
    { label: 'Pure catenoid (0°)', params: { alpha: 0, vMax: 1.2, geodesicAngle: 45 } },
    { label: 'Pure helicoid (90°)', params: { alpha: 90, vMax: 1.2, geodesicAngle: 45 } },
    { label: 'Waist circle to axis (ψ₀ = 0°)', params: { alpha: 90, vMax: 1.2, geodesicAngle: 0 } },
  ],
  stops: [
    { label: 'Lower rim', fraction: 0 },
    { label: 'Waist (v = 0)', fraction: START },
    { label: 'Mid-flank', fraction: 0.75 },
    { label: 'Upper rim', fraction: 1 },
  ],
  legend: [
    { color: BLUE, label: 'Minimal surface patch and (u, v) coordinate grid' },
    { color: WHITE, label: 'Waist curve v = 0 (length 2π: circle to vertical axis)' },
    { color: VIOLET, label: 'Central meridian u = 0 (catenary to straight ruling)' },
    { color: LIME, label: 'Constant-length geodesic and probe bead' },
    { color: AMBER, label: 'Positive principal direction (+sech²v) and osculating arc' },
    { color: ROSE, label: 'Negative principal direction (−sech²v) and osculating arc' },
    { color: CYAN, label: 'Unit surface normal N (direction independent of α)' },
  ],
  explanation: 'The blue patch bends continuously through the Bonnet family from a catenoid at α = 0° to a helicoid at α = 90° without stretching any distance inside the surface. The white waist unwinds from a unit circle into the vertical axis, and the violet meridian straightens from a catenary into a horizontal ruling, while the lime geodesic keeps exact constant length. At the probe bead, the cyan normal holds a fixed spatial direction as α changes, while the amber and rose principal curvature axes and their osculating saddle arcs turn by α/2 against the coordinate grid.',
  limitation: 'One single-sheeted patch of the classical catenoid–helicoid associate family with throat radius a = 1, sampled on a 48 × 20 mesh for u ∈ [−π, π] and v ∈ [−v_max, v_max]. The Lab verifies the exact first and second fundamental forms, Brioschi curvature and RK4 geodesic invariance numerically; it does not simulate soap-film stability, surface tension, or self-intersection beyond α = 90°. The osculating arcs at the probe are circular normal sections of exact curvature ±sech²(v), not finite-span surface geodesics.',
  readouts(params, fraction = START) {
    const state = saddleState({ alpha: params.alpha, vMax: params.vMax, geodesicAngle: params.geodesicAngle }, fraction)
    const { probe, probeNode, geodesic, sweep } = state
    return [
      {
        label: 'Gaussian K and mean H at probe',
        value: `K = ${minus(probe.gaussianCurvature, 4)}, H = ${minus(probe.meanCurvature, 4)} (v = ${minus(probeNode.v, 2)})`,
      },
      {
        label: 'Principal curvatures and axis turn α/2',
        value: `±${probe.kappaPlus.toFixed(4)}, turned ${(probe.principalTurn * RAD).toFixed(1)}° from grid`,
      },
      {
        label: 'Grid curvatures k_u, k_v and twist τ_g',
        value: `k_u ${signed(probe.ku, 4)}, k_v ${signed(probe.kv, 4)}, τ_g ${signed(probe.twist, 4)}`,
      },
      {
        label: 'Geodesic length L and 0° to 90° drift',
        value: `${geodesic.length.toFixed(4)} (κ_n ${signed(state.probeGeodesicNormalCurvature, 4)}, drift ${driftText(sweep.maxDriftFromCatenoid)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = saddleState({ alpha: params.alpha, vMax: params.vMax, geodesicAngle: params.geodesicAngle }, fraction)
    const { alpha, vMax, geodesic, probe } = state

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []

    // Translucent minimal surface mesh (MESH_U × MESH_V quads = 1,920 triangles).
    const vertices: Vec3[] = []
    const indices: number[] = []
    for (let j = 0; j <= MESH_V; j++) {
      const v = -vMax + (2 * vMax * j) / MESH_V
      for (let i = 0; i <= MESH_U; i++) {
        const u = -U_LIMIT + (2 * U_LIMIT * i) / MESH_U
        vertices.push(toWorld(surfacePoint(u, v, alpha)))
      }
    }
    const stride = MESH_U + 1
    for (let j = 0; j < MESH_V; j++) {
      for (let i = 0; i < MESH_U; i++) {
        const a = j * stride + i
        const b = a + 1
        const c = a + stride
        const d = c + 1
        indices.push(a, b, c, b, d, c)
      }
    }
    const surfaces: SpatialSurface[] = [{ vertices, indices, color: BLUE, opacity: 0.2 }]

    // Coordinate wireframe: u-curves (parallels -> helices) and v-curves (catenaries -> straight rulings).
    const vCount = 8
    for (let k = 0; k <= vCount; k++) {
      const v = -vMax + (2 * vMax * k) / vCount
      if (Math.abs(v) < 1e-9) continue
      const isRim = k === 0 || k === vCount
      const pts = Array.from({ length: MESH_U + 1 }, (_, i) =>
        toWorld(surfacePoint(-U_LIMIT + (2 * U_LIMIT * i) / MESH_U, v, alpha)),
      )
      lines.push({ points: pts, color: BLUE, opacity: isRim ? 0.65 : 0.34 })
    }
    const uCount = 16
    for (let k = 0; k <= uCount; k++) {
      const u = -U_LIMIT + (2 * U_LIMIT * k) / uCount
      if (Math.abs(u) < 1e-9) continue
      const isSeam = k === 0 || k === uCount
      const pts = Array.from({ length: MESH_V + 1 }, (_, j) =>
        toWorld(surfacePoint(u, -vMax + (2 * vMax * j) / MESH_V, alpha)),
      )
      lines.push({ points: pts, color: BLUE, opacity: isSeam ? 0.58 : 0.3 })
    }

    // Highlighted constant-length coordinate curves: waist (v = 0, length 2π) and central meridian (u = 0, length 2 sinh vMax).
    const waistPts = Array.from({ length: 65 }, (_, i) =>
      toWorld(surfacePoint(-U_LIMIT + (2 * U_LIMIT * i) / 64, 0, alpha)),
    )
    lines.push({ points: waistPts, color: WHITE, opacity: 0.95 })

    const meridianPts = Array.from({ length: 41 }, (_, j) =>
      toWorld(surfacePoint(0, -vMax + (2 * vMax * j) / 40, alpha)),
    )
    lines.push({ points: meridianPts, color: VIOLET, opacity: 0.95 })

    // Highlighted constant-length geodesic from RK4 nodes (nudged slightly along N so it stays clear when ψ₀ = 0° or 90°).
    const geodesicPts: Vec3[] = []
    for (let i = 0; i < geodesic.nodes.length; i += 2) {
      const node = geodesic.nodes[i]
      const diff = surfaceDifferential(node.u, node.v, alpha)
      geodesicPts.push(toWorld(offsetPoint(diff.point, diff.normal, 0.012)))
    }
    lines.push({ points: geodesicPts, color: LIME, opacity: 1 })
    points.push(
      { position: geodesicPts[0], color: LIME, size: 0.045 },
      { position: geodesicPts[geodesicPts.length - 1], color: LIME, size: 0.045 },
    )

    // Field of smaller principal-curvature crosses across the waist and central meridian showing uniform α/2 rotation.
    const stations: [number, number][] = [
      [-2 * Math.PI / 3, 0],
      [-Math.PI / 3, 0],
      [Math.PI / 3, 0],
      [2 * Math.PI / 3, 0],
      [0, -0.7 * vMax],
      [0, -0.35 * vMax],
      [0, 0.35 * vMax],
      [0, 0.7 * vMax],
    ]
    for (const [su, sv] of stations) {
      const d = surfaceDifferential(su, sv, alpha)
      const base = toWorld(offsetPoint(d.point, d.normal, 0.015))
      const wPlus = dirToWorld(d.principalPlus)
      const wMinus = dirToWorld(d.principalMinus)
      const half = 0.24 * (0.55 + 0.45 * Math.sqrt(d.kappaPlus))
      lines.push(
        { points: [offsetPoint(base, wPlus, -half), offsetPoint(base, wPlus, half)], color: AMBER, opacity: 0.72 },
        { points: [offsetPoint(base, wMinus, -half), offsetPoint(base, wMinus, half)], color: ROSE, opacity: 0.72 },
      )
    }

    // Active probe frame at the timeline point along the geodesic: normal, rotating principal axes, and osculating saddle arcs.
    const probeOriginModel = offsetPoint(probe.point, probe.normal, 0.018)
    const probeWorld = toWorld(probeOriginModel)
    const normalWorld = dirToWorld(probe.normal)
    const plusWorld = dirToWorld(probe.principalPlus)
    const minusWorld = dirToWorld(probe.principalMinus)

    points.push({ position: probeWorld, color: LIME, size: 0.08 })
    lines.push(...arrow(probeWorld, offsetPoint(probeWorld, normalWorld, 0.62), CYAN))
    lines.push(...doubleArrow(probeWorld, plusWorld, 0.52, AMBER))
    lines.push(...doubleArrow(probeWorld, minusWorld, 0.52, ROSE))

    // Exact circular normal-section osculating arcs curving toward +N (amber) and −N (rose).
    const arcSpan = 0.62
    const plusArc = osculatingArc(probeOriginModel, probe.principalPlus, probe.normal, probe.kappaPlus, arcSpan, 18).map(toWorld)
    const minusArc = osculatingArc(probeOriginModel, probe.principalMinus, probe.normal, probe.kappaMinus, arcSpan, 18).map(toWorld)
    lines.push(
      { points: plusArc, color: AMBER, opacity: 0.9 },
      { points: minusArc, color: ROSE, opacity: 0.9 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'mid-bend-bonnet', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'helicoid-diagonals', kind: 'scene', params: { alpha: 90 }, fraction: START, view: 'perspective' },
  { name: 'curvature-and-conservation', kind: 'plate', fraction: 0.75 },
]
