import { CrystalFieldSplittingDiagram } from '../../../../components/lab/spatial/diagrams/crystal-field-splitting'
import { TAU, arrow, linspace } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  MAGIC_ANGLE_RAD,
  ORBITAL_META,
  Y_DZ2_PEAK,
  crystalFieldState,
  ligandDirections,
  realDOrbital,
  type ShownOrbitalId,
} from '../models/crystal-field-splitting'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const TEAL = '#55e6d0'
const ROSE = '#f472b6'
const AMBER = '#ffc46b'
const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const WHITE = '#eff8ff'
const LIME = '#bef264'

export const START_FRACTION = 1
export const LOBE_SCALE = 1.44
const NODE_RADIUS = 1.38
const AXIS_EXTENT = 2.15
const SPIN_GAUGE_X = -2.35
const SPIN_GAUGE_Z = 0.55
const SPIN_GAUGE_BASE_Y = -1.0
const SPIN_GAUGE_HEIGHT = 2.0
const MAX_MU_SPIN = Math.sqrt(35)

/**
 * Proper right-handed rotation from crystal axes (x, y, z with z polar) to world axes (X, Y up, Z):
 * crystal +z maps to world +Y, and crystal (x, y) turns 30 deg about +Y so all 6 octahedral and
 * 4 tetrahedral ligand directions separate cleanly from the default perspective camera ray.
 */
const TURN = (30 * Math.PI) / 180
const COS_T = Math.cos(TURN)
const SIN_T = Math.sin(TURN)

export function toWorld([x, y, z]: Vec3): Vec3 {
  return [COS_T * x + SIN_T * y, z, SIN_T * x - COS_T * y]
}

function sphericalToWorld(theta: number, phi: number, r: number): Vec3 {
  const st = Math.sin(theta)
  return toWorld([r * st * Math.cos(phi), r * st * Math.sin(phi), r * Math.cos(theta)])
}

/** Build a circle of radius `radius` in the plane perpendicular to unit normal `dir`, centred at `centre`. */
function orthoRing(centre: Vec3, dir: Vec3, radius: number, segments = 24): Vec3[] {
  const ref: Vec3 = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
  const ux = dir[1] * ref[2] - dir[2] * ref[1]
  const uy = dir[2] * ref[0] - dir[0] * ref[2]
  const uz = dir[0] * ref[1] - dir[1] * ref[0]
  const uLen = Math.hypot(ux, uy, uz)
  const u: Vec3 = [ux / uLen, uy / uLen, uz / uLen]
  const v: Vec3 = [
    dir[1] * u[2] - dir[2] * u[1],
    dir[2] * u[0] - dir[0] * u[2],
    dir[0] * u[1] - dir[1] * u[0],
  ]
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = (TAU * i) / segments
    const ca = radius * Math.cos(a)
    const sa = radius * Math.sin(a)
    return toWorld([
      centre[0] + ca * u[0] + sa * v[0],
      centre[1] + ca * u[1] + sa * v[1],
      centre[2] + ca * u[2] + sa * v[2],
    ])
  })
}

type CachedOrbital = {
  surfaces: SpatialSurface[]
  contours: SpatialLine[]
  nodes: SpatialLine[]
}

const orbitalCache = new Map<ShownOrbitalId, CachedOrbital>()

/**
 * Polar angle grid that includes exact nodal cone angles of d_z2 (54.7356 deg and 125.2644 deg)
 * and the equator (90 deg), so every mesh quad lies strictly on one side of every nodal surface.
 */
function buildThetaGrid(): number[] {
  const base: number[] = []
  const steps = 20
  for (let i = 0; i <= steps; i++) {
    const th = (Math.PI * i) / steps
    if (Math.abs(th - MAGIC_ANGLE_RAD) > 0.04 && Math.abs(th - (Math.PI - MAGIC_ANGLE_RAD)) > 0.04) {
      base.push(th)
    }
  }
  base.push(MAGIC_ANGLE_RAD, Math.PI - MAGIC_ANGLE_RAD)
  base.sort((a, b) => a - b)
  return base
}

const THETA_GRID = buildThetaGrid()
const PHI_STEPS = 32

function buildOrbitalGeometry(id: ShownOrbitalId): CachedOrbital {
  const hit = orbitalCache.get(id)
  if (hit) return hit

  const scale = LOBE_SCALE / Y_DZ2_PEAK
  const posVerts: Vec3[] = []
  const posIdx: number[] = []
  const negVerts: Vec3[] = []
  const negIdx: number[] = []

  const nT = THETA_GRID.length
  const stride = PHI_STEPS + 1
  for (let i = 0; i < nT; i++) {
    const theta = THETA_GRID[i]
    for (let j = 0; j <= PHI_STEPS; j++) {
      const phi = (TAU * j) / PHI_STEPS
      const val = realDOrbital(id, theta, phi) * scale
      posVerts.push(sphericalToWorld(theta, phi, Math.max(0, val)))
      negVerts.push(sphericalToWorld(theta, phi, Math.max(0, -val)))
    }
  }

  for (let i = 0; i < nT - 1; i++) {
    const tMid = 0.5 * (THETA_GRID[i] + THETA_GRID[i + 1])
    for (let j = 0; j < PHI_STEPS; j++) {
      const pMid = (TAU * (j + 0.5)) / PHI_STEPS
      const vMid = realDOrbital(id, tMid, pMid)
      const a = i * stride + j
      const b = a + stride
      if (vMid > 1e-6) {
        posIdx.push(a, b, a + 1, a + 1, b, b + 1)
      } else if (vMid < -1e-6) {
        negIdx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }

  const surfaces: SpatialSurface[] = [
    { vertices: posVerts, indices: posIdx, color: TEAL, opacity: 0.24 },
    { vertices: negVerts, indices: negIdx, color: ROSE, opacity: 0.24 },
  ]

  const contours: SpatialLine[] = []
  const nodes: SpatialLine[] = []
  const lobePt = (theta: number, phi: number) =>
    sphericalToWorld(theta, phi, Math.abs(realDOrbital(id, theta, phi)) * scale)

  if (id === 'dz2') {
    // 8 meridional slices split cleanly into polar teal caps and equatorial rose doughnut.
    for (let k = 0; k < 8; k++) {
      const phi = (TAU * k) / 8
      contours.push(
        { points: linspace(17, u => lobePt(u * MAGIC_ANGLE_RAD, phi)), color: TEAL, opacity: 0.72 },
        { points: linspace(17, u => lobePt(MAGIC_ANGLE_RAD + u * (Math.PI - 2 * MAGIC_ANGLE_RAD), phi)), color: ROSE, opacity: 0.72 },
        { points: linspace(17, u => lobePt(Math.PI - MAGIC_ANGLE_RAD + u * MAGIC_ANGLE_RAD, phi)), color: TEAL, opacity: 0.72 },
      )
    }
    // Latitude rings on the polar lobes and equatorial torus.
    for (const deg of [20, 38, 142, 160]) {
      const th = (deg * Math.PI) / 180
      contours.push({ points: linspace(37, u => lobePt(th, TAU * u)), color: TEAL, opacity: 0.65 })
    }
    for (const deg of [72, 90, 108]) {
      const th = (deg * Math.PI) / 180
      contours.push({ points: linspace(37, u => lobePt(th, TAU * u)), color: ROSE, opacity: 0.68 })
    }
    // Exact magic-angle nodal cones at 54.74 deg and 125.26 deg.
    for (const th of [MAGIC_ANGLE_RAD, Math.PI - MAGIC_ANGLE_RAD]) {
      nodes.push({ points: linspace(49, u => sphericalToWorld(th, TAU * u, NODE_RADIUS)), color: VIOLET, opacity: 0.55 })
    }
    for (let k = 0; k < 4; k++) {
      const phi = (TAU * k) / 4
      nodes.push({
        points: [
          sphericalToWorld(MAGIC_ANGLE_RAD, phi, NODE_RADIUS),
          toWorld([0, 0, 0]),
          sphericalToWorld(Math.PI - MAGIC_ANGLE_RAD, phi + Math.PI, NODE_RADIUS),
        ],
        color: VIOLET,
        opacity: 0.36,
      })
    }
  } else {
    // Cloverleaf orbitals: dx2-y2 (peaks at 0, 90, 180, 270 deg) or dxy (peaks at 45, 135, 225, 315 deg).
    const offset = id === 'dx2y2' ? 0 : Math.PI / 4
    for (let lobe = 0; lobe < 4; lobe++) {
      const peakPhi = offset + (lobe * Math.PI) / 2
      const color = lobe % 2 === 0 ? TEAL : ROSE
      const phiStart = peakPhi - Math.PI / 4
      const phiEnd = peakPhi + Math.PI / 4
      // Equatorial petal outline + two off-equator loops.
      for (const th of [Math.PI / 2, Math.PI / 3, (2 * Math.PI) / 3]) {
        contours.push({
          points: linspace(21, u => lobePt(th, phiStart + u * (phiEnd - phiStart))),
          color,
          opacity: th === Math.PI / 2 ? 0.8 : 0.55,
        })
      }
      // Vertical meridian profiles along lobe centre and +/-20 deg flanks.
      for (const dPhi of [-0.35, 0, 0.35]) {
        contours.push({
          points: linspace(25, u => lobePt(Math.PI * u, peakPhi + dPhi)),
          color,
          opacity: dPhi === 0 ? 0.78 : 0.48,
        })
      }
    }
    // Two orthogonal vertical nodal planes.
    const nodeOffset = id === 'dx2y2' ? Math.PI / 4 : 0
    for (const phi of [nodeOffset, nodeOffset + Math.PI / 2]) {
      nodes.push({
        points: linspace(49, u => sphericalToWorld(TAU * u, phi, NODE_RADIUS)),
        color: VIOLET,
        opacity: 0.5,
      })
    }
  }

  const built: CachedOrbital = { surfaces, contours, nodes }
  orbitalCache.set(id, built)
  return built
}

const OCT_EDGES: readonly [number, number][] = [
  [0, 2], [0, 3], [0, 4], [0, 5],
  [1, 2], [1, 3], [1, 4], [1, 5],
  [2, 4], [2, 5], [3, 4], [3, 5],
]

const TET_EDGES: readonly [number, number][] = [
  [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
]

const CUBE_CORNERS: readonly Vec3[] = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
]
const CUBE_EDGES: readonly [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
]

const signed = (value: number, digits: number) =>
  Math.abs(value) < 5e-7 ? (0).toFixed(digits) : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

const commaInt = (value: number) => {
  const rounded = Math.round(value)
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rounded === 0 ? '0' : `${rounded < 0 ? '−' : ''}${abs}`
}

const signedCommaInt = (value: number) => {
  const rounded = Math.round(value)
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rounded === 0 ? '0' : `${rounded < 0 ? '−' : '+'}${abs}`
}

export const lesson: SpatialLesson = {
  slug: 'crystal-field-splitting',
  blogSlug: 'why-iron-complexes-flip-from-magnetic-to-non-magnetic',
  title: 'Crystal field d-orbital splitting',
  category: 'chemistry',
  description: 'Surround a transition metal with six ligands and see how electrostatic repulsion splits five degenerate d orbitals and flips spin state.',
  accent: ROSE,
  diagram: CrystalFieldSplittingDiagram,
  cameraDistance: 8.6,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · ligand approach from R = 1.50 a to equilibrium 1.00 a (Δ ∝ R⁻⁵)',
  defaults: { fieldRatio: 0.6, electrons: 6, orbital: 0, geometry: 0 },
  controls: [
    { key: 'fieldRatio', label: 'Field splitting Δ_o / P', min: 0.3, max: 2.2, step: 0.025 },
    { key: 'electrons', label: 'd-electron count', min: 1, max: 9, step: 1 },
    {
      key: 'orbital',
      label: 'Orbital shown',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'dx²−y² (e_g)', value: 0 },
        { label: 'dz² (e_g)', value: 1 },
        { label: 'dxy (t_2g)', value: 2 },
      ],
    },
    {
      key: 'geometry',
      label: 'Geometry',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Octahedral', value: 0 },
        { label: 'Tetrahedral', value: 1 },
      ],
    },
  ],
  presets: [
    { label: '[Fe(H2O)6]²⁺ high-spin d⁶', params: { fieldRatio: 0.6, electrons: 6, orbital: 0, geometry: 0 } },
    { label: '[Fe(CN)6]⁴⁻ low-spin d⁶', params: { fieldRatio: 1.875, electrons: 6, orbital: 2, geometry: 0 } },
    { label: 'High-spin d⁵ · zero CFSE', params: { fieldRatio: 0.6, electrons: 5, orbital: 1, geometry: 0 } },
    { label: 'Tetrahedral T_d · stays high-spin', params: { fieldRatio: 1.875, electrons: 6, orbital: 0, geometry: 1 } },
  ],
  stops: [
    { label: 'Distant ligands (1.50 a)', fraction: 0 },
    { label: 'Approaching (1.25 a)', fraction: 0.5 },
    { label: 'Stretched 15% (1.15 a)', fraction: 0.7 },
    { label: 'Equilibrium (1.00 a)', fraction: START_FRACTION },
  ],
  legend: [
    { color: TEAL, label: 'Positive d-orbital lobes (Y > 0)' },
    { color: ROSE, label: 'Negative d-orbital lobes (Y < 0)' },
    { color: AMBER, label: 'Ligand point charges and direct electrostatic clash rings' },
    { color: SKY, label: 'Coordination polyhedron (octahedron or inscribed cube + tetrahedron)' },
    { color: VIOLET, label: 'Exact angular nodal planes or magic-angle nodal cones' },
    { color: LIME, label: 'Spin-only magnetic moment μ_s and unpaired electron beads' },
    { color: WHITE, label: 'Metal ion core, crystal axes (x, y, z) and metal-ligand bonds' },
  ],
  explanation: 'Six amber ligand charges sit along the Cartesian axes in an octahedron, or four sit on alternating cube corners in a tetrahedron. Teal and rose lobes plot the exact real 3d angular wavefunction on one shared physical scale. Amber clash rings appear wherever the orbital directs electron density straight at a ligand, raising e_g (+0.6 Δ_o) above tucked-between t_2g (−0.4 Δ_o) in O_h, and inverting the order in T_d. On the left, the lime arrow measures the spin-only magnetic moment μ_s; push Δ_o / P past 1.0 in octahedral d⁶ and the arrow collapses to zero as all six electrons pair.',
  limitation: 'Pure electrostatic point-charge crystal field theory with a single mean pairing energy P = 17,600 cm⁻¹ (the Fe²⁺ benchmark). Real complexes share covalent metal-ligand sigma and pi bonding (ligand field theory), Racah interelectronic parameters B and C shift P slightly across d⁴ to d⁷, spin-orbit coupling lifts experimental magnetic moments slightly above the spin-only formula, and degenerate ground terms undergo Jahn-Teller distortion.',
  readouts(params, fraction = START_FRACTION) {
    const state = crystalFieldState({
      fieldRatio: params.fieldRatio,
      electrons: params.electrons,
      orbitalIndex: params.orbital,
      geometryIndex: params.geometry,
    }, fraction)
    const isOh = state.geometry === 'oh'
    const deltaSym = isOh ? 'Δ_o' : 'Δ_t'
    const regimeName = state.regime === 'low' ? 'Low-spin' : state.regime === 'high' ? 'High-spin' : 'Unique'
    const diaNote = state.active.unpaired === 0 ? ' (diamagnetic)' : ''

    const cfseCoeffStr = Math.abs(state.active.cfseCoeffDelta) < 1e-9
      ? '0.0'
      : `${state.active.cfseCoeffDelta < 0 ? '−' : '+'}${Math.abs(state.active.cfseCoeffDelta).toFixed(1)}`
    const cfseExpr = state.active.extraPairs > 0
      ? `${cfseCoeffStr} ${deltaSym} + ${state.active.extraPairs === 1 ? 'P' : `${state.active.extraPairs}P`}`
      : `${cfseCoeffStr} ${deltaSym}`

    const meta = ORBITAL_META[state.orbital]
    const sym = isOh ? meta.ohSym : meta.tdSym
    const hits = state.ligandHits.filter(v => v > 1e-4).length
    const totalLigands = state.ligandHits.length
    const geomNote = isOh ? '' : ', 4/9 Δ_o'

    return [
      {
        label: 'Spin state and magnetic moment',
        value: `${regimeName} ${state.active.notation} · ${state.active.unpaired} unpaired · μ_s = ${state.active.muSpin.toFixed(2)} BM${diaNote}`,
      },
      {
        label: 'Effective splitting and bond distance',
        value: `${deltaSym} = ${state.deltaEffOverP.toFixed(3)} P (${commaInt(state.deltaEffCm1)} cm⁻¹${geomNote}) at R = ${state.approachRadius.toFixed(2)} a`,
      },
      {
        label: 'Crystal field stabilisation (CFSE)',
        value: `${cfseExpr} = ${signed(state.groundEnergyOverP, 3)} P (${commaInt(state.groundEnergyCm1)} cm⁻¹)`,
      },
      {
        label: 'Shown orbital energy and barycentre',
        value: `${meta.label} (${sym}): ${signed(state.orbitalEnergyInDelta, 2)} ${deltaSym} (${signedCommaInt(state.orbitalEnergyCm1)} cm⁻¹) · clash ${hits}/${totalLigands} ligands · ΣE = 0`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = crystalFieldState({
      fieldRatio: params.fieldRatio,
      electrons: params.electrons,
      orbitalIndex: params.orbital,
      geometryIndex: params.geometry,
    }, fraction)

    const orbitalGeom = buildOrbitalGeometry(state.orbital)
    const lines: SpatialLine[] = [...orbitalGeom.contours, ...orbitalGeom.nodes]
    const surfaces: SpatialSurface[] = [...orbitalGeom.surfaces]
    const points: SpatialPoint[] = [{ position: toWorld([0, 0, 0]), color: WHITE, size: 0.1 }]

    // Crystal Cartesian reference axes (x, y, z).
    lines.push(
      { points: [toWorld([-AXIS_EXTENT, 0, 0]), toWorld([AXIS_EXTENT, 0, 0])], color: WHITE, opacity: 0.24 },
      { points: [toWorld([0, -AXIS_EXTENT, 0]), toWorld([0, AXIS_EXTENT, 0])], color: WHITE, opacity: 0.24 },
      { points: [toWorld([0, 0, -AXIS_EXTENT]), toWorld([0, 0, AXIS_EXTENT])], color: WHITE, opacity: 0.24 },
    )

    // Equilibrium ligand radius contracts gently with field strength and noticeably when low-spin empties e_g.
    const fieldNorm = Math.min(1, Math.max(0, (state.fieldRatioEq - 0.3) / 1.9))
    const lsContract = state.regime === 'low' ? 0.1 : 0
    const eqRadius = 1.84 - 0.14 * fieldNorm - lsContract
    const ligandR = eqRadius * state.approachRadius

    const dirs = ligandDirections(state.geometry)
    const ligandWorld = dirs.map(([dx, dy, dz]) => toWorld([dx * ligandR, dy * ligandR, dz * ligandR]))

    // Coordination polyhedron wireframe.
    if (state.geometry === 'oh') {
      for (const [i, j] of OCT_EDGES) {
        lines.push({ points: [ligandWorld[i], ligandWorld[j]], color: SKY, opacity: 0.42 })
      }
    } else {
      for (const [i, j] of TET_EDGES) {
        lines.push({ points: [ligandWorld[i], ligandWorld[j]], color: SKY, opacity: 0.62 })
      }
      const halfCube = ligandR / Math.sqrt(3)
      const cubeWorld = CUBE_CORNERS.map(([cx, cy, cz]) => toWorld([cx * halfCube, cy * halfCube, cz * halfCube]))
      for (const [i, j] of CUBE_EDGES) {
        lines.push({ points: [cubeWorld[i], cubeWorld[j]], color: SKY, opacity: 0.22 })
      }
    }

    // Metal-ligand bonds, ligand spheres, and electrostatic clash halos where |Y(R_hat_k)|^2 > 0.
    const peakDensity = Y_DZ2_PEAK * Y_DZ2_PEAK
    const clashScale = 0.45 + 0.55 * Math.min(1.6, state.deltaEffOverP) / 1.6
    for (let k = 0; k < dirs.length; k++) {
      const dir = dirs[k]
      const posCrystal: Vec3 = [dir[0] * ligandR, dir[1] * ligandR, dir[2] * ligandR]
      lines.push({ points: [toWorld([0, 0, 0]), ligandWorld[k]], color: WHITE, opacity: 0.42 })
      points.push({ position: ligandWorld[k], color: AMBER, size: 0.125 })
      lines.push({ points: orthoRing(posCrystal, dir, 0.15, 18), color: AMBER, opacity: 0.58 })

      const density = state.ligandHits[k]
      if (density > 1e-4) {
        const w = Math.sqrt(density / peakDensity)
        const rInner = (0.14 + 0.11 * clashScale) * w
        const rOuter = rInner * 1.48
        const dInner = Math.max(0.4, ligandR - 0.18)
        const dOuter = Math.max(0.3, ligandR - 0.28)
        const op = Math.min(0.95, 0.35 + 0.6 * state.approachScale * clashScale)
        lines.push(
          { points: orthoRing([dir[0] * dInner, dir[1] * dInner, dir[2] * dInner], dir, rInner, 22), color: AMBER, opacity: op },
          { points: orthoRing([dir[0] * dOuter, dir[1] * dOuter, dir[2] * dOuter], dir, rOuter, 22), color: AMBER, opacity: op * 0.65 },
        )
      }
    }

    // Magnetic spin-only moment gauge on the left: faint scale track + lime arrow proportional to mu_s + u spin beads.
    const gaugeBase: Vec3 = [SPIN_GAUGE_X, SPIN_GAUGE_BASE_Y, SPIN_GAUGE_Z]
    const gaugeTop: Vec3 = [SPIN_GAUGE_X, SPIN_GAUGE_BASE_Y + SPIN_GAUGE_HEIGHT, SPIN_GAUGE_Z]
    lines.push(
      { points: [gaugeBase, gaugeTop], color: WHITE, opacity: 0.24 },
      { points: [[SPIN_GAUGE_X - 0.16, SPIN_GAUGE_BASE_Y, SPIN_GAUGE_Z], [SPIN_GAUGE_X + 0.16, SPIN_GAUGE_BASE_Y, SPIN_GAUGE_Z]], color: WHITE, opacity: 0.5 },
      { points: [[SPIN_GAUGE_X - 0.1, gaugeTop[1], SPIN_GAUGE_Z], [SPIN_GAUGE_X + 0.1, gaugeTop[1], SPIN_GAUGE_Z]], color: WHITE, opacity: 0.28 },
    )
    if (state.active.unpaired > 0) {
      const tipY = SPIN_GAUGE_BASE_Y + SPIN_GAUGE_HEIGHT * (state.active.muSpin / MAX_MU_SPIN)
      const tip: Vec3 = [SPIN_GAUGE_X, tipY, SPIN_GAUGE_Z]
      lines.push(...arrow(gaugeBase, tip, LIME))
      // Second orthogonal barb in the XY plane so the arrowhead reads cleanly in Front view as well.
      const barb = Math.min(0.16, (tipY - SPIN_GAUGE_BASE_Y) * 0.23)
      lines.push({
        points: [
          [SPIN_GAUGE_X - barb * 0.45, tipY - barb, SPIN_GAUGE_Z],
          tip,
          [SPIN_GAUGE_X + barb * 0.45, tipY - barb, SPIN_GAUGE_Z],
        ],
        color: LIME,
      })
      for (let s = 0; s < state.active.unpaired; s++) {
        points.push({
          position: [SPIN_GAUGE_X - 0.2, SPIN_GAUGE_BASE_Y + 0.18 + s * 0.34, SPIN_GAUGE_Z],
          color: LIME,
          size: 0.068,
        })
      }
    } else {
      points.push({ position: gaugeBase, color: WHITE, size: 0.055 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'octahedral-eg-clash', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  {
    name: 'low-spin-t2g-diamagnetic',
    kind: 'scene',
    params: { fieldRatio: 1.875, electrons: 6, orbital: 2, geometry: 0 },
    fraction: START_FRACTION,
    view: 'perspective',
  },
  {
    name: 'splitting-crossover-plate',
    kind: 'plate',
    params: { fieldRatio: 0.6, electrons: 6, orbital: 0, geometry: 0 },
    fraction: START_FRACTION,
  },
]
