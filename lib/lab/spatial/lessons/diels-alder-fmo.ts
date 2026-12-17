import { DielsAlderFmoDiagram, signedFixed } from '../../../../components/lab/spatial/diagrams/diels-alder-fmo'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  INSPECTION_START,
  Z_DEFAULT,
  Z_MAX,
  Z_MIN,
  Z_TS,
  fmoState,
  type FmoState,
} from '../models/diels-alder-fmo'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const TEAL = '#2dd4bf'
const ROSE = '#f472b6'
const WHITE = '#eff8ff'
const SLATE = '#9199ae'

/** Isotropic world units per Angstrom and vertical stage lift so lobes clear the y = −2.35 floor grid. */
export const ANGSTROM_TO_WORLD = 0.86
export const Y_CENTRE = 0.2
const LOBE_LENGTH_SCALE = 1.08
const LOBE_WIDTH_RATIO = 0.82
/** Fixed proper turn about y so the s-cis butadiene arch opens cleanly to the default perspective camera. */
const STAGE_TURN = (18 * Math.PI) / 180
const COS_T = Math.cos(STAGE_TURN)
const SIN_T = Math.sin(STAGE_TURN)

type AtomSpec = { pos: Vec3; coeff: number }

/** Convert molecular Angstrom coordinates [x, y, z] (with y vertical approach axis) to world coordinates. */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [
  (x * COS_T + z * SIN_T) * ANGSTROM_TO_WORLD,
  Y_CENTRE + y * ANGSTROM_TO_WORLD,
  (-x * SIN_T + z * COS_T) * ANGSTROM_TO_WORLD,
]

type MeshAccumulator = { vertices: Vec3[]; indices: number[] }

/**
 * Append a sculpted 3D 2p teardrop lobe r(θ) = L cos^1.35(θ) centred at `origin` and pointing
 * along ±y (`dir` ∈ {+1, −1}). Also pushes two orthogonal meridian loops and an equator ring.
 */
function addOrbitalLobe(
  mesh: MeshAccumulator,
  lines: SpatialLine[],
  origin: Vec3,
  dir: 1 | -1,
  length: number,
  color: string,
  wireOpacity: number,
) {
  const nRings = 6
  const nSegs = 12
  const baseIndex = mesh.vertices.length
  const [ox, oy, oz] = origin

  const profile = (t: number) => {
    const theta = (Math.PI / 2) * (1 - t) // t = 0 at nucleus, t = 1 at tip
    const r = length * Math.cos(theta) ** 1.35
    const h = r * Math.cos(theta)
    const rho = LOBE_WIDTH_RATIO * r * Math.sin(theta)
    return { h, rho }
  }

  // Vertex 0: nucleus pinch; rings 1..nRings-1; last vertex: rounded tip.
  mesh.vertices.push([ox, oy, oz])
  for (let i = 1; i < nRings; i++) {
    const { h, rho } = profile(i / nRings)
    for (let j = 0; j < nSegs; j++) {
      const phi = (TAU * j) / nSegs
      mesh.vertices.push([ox + rho * Math.cos(phi), oy + dir * h, oz + rho * Math.sin(phi)])
    }
  }
  const tipIndex = mesh.vertices.length
  mesh.vertices.push([ox, oy + dir * length, oz])

  // Nucleus fan.
  for (let j = 0; j < nSegs; j++) {
    const next = (j + 1) % nSegs
    mesh.indices.push(baseIndex, baseIndex + 1 + j, baseIndex + 1 + next)
  }
  // Intermediate ring quads.
  for (let i = 0; i < nRings - 2; i++) {
    const rowA = baseIndex + 1 + i * nSegs
    const rowB = baseIndex + 1 + (i + 1) * nSegs
    for (let j = 0; j < nSegs; j++) {
      const next = (j + 1) % nSegs
      mesh.indices.push(rowA + j, rowB + j, rowA + next)
      mesh.indices.push(rowA + next, rowB + j, rowB + next)
    }
  }
  // Tip fan.
  const lastRow = baseIndex + 1 + (nRings - 2) * nSegs
  for (let j = 0; j < nSegs; j++) {
    const next = (j + 1) % nSegs
    mesh.indices.push(lastRow + j, tipIndex, lastRow + next)
  }

  // Two orthogonal meridian silhouettes (xy and yz planes) plus the widest equator ring.
  const samples = 14
  for (const phi of [0, Math.PI / 2]) {
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    const loop: Vec3[] = []
    for (let k = 0; k <= samples; k++) {
      const { h, rho } = profile(k / samples)
      loop.push([ox + rho * c, oy + dir * h, oz + rho * s])
    }
    for (let k = samples - 1; k >= 0; k--) {
      const { h, rho } = profile(k / samples)
      loop.push([ox - rho * c, oy + dir * h, oz - rho * s])
    }
    lines.push({ points: loop, color, opacity: wireOpacity })
  }
  const eq = profile(0.54)
  const equator: Vec3[] = Array.from({ length: 19 }, (_, k) => {
    const a = (TAU * k) / 18
    return [ox + eq.rho * Math.cos(a), oy + dir * eq.h, oz + eq.rho * Math.sin(a)]
  })
  lines.push({ points: equator, color, opacity: wireOpacity * 0.72 })
}

/** Draw a double-line C=C bond (two parallel struts in the horizontal plane). */
function addDoubleBond(lines: SpatialLine[], a: Vec3, b: Vec3, halfOffset = 0.045) {
  const dx = b[0] - a[0]
  const dz = b[2] - a[2]
  const len = Math.hypot(dx, dz) || 1
  const nx = (-dz / len) * halfOffset
  const nz = (dx / len) * halfOffset
  lines.push(
    { points: [[a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz]], color: WHITE, opacity: 0.95 },
    { points: [[a[0] - nx, a[1], a[2] - nz], [b[0] - nx, b[1], b[2] - nz]], color: WHITE, opacity: 0.95 },
  )
}

/** Add a C–H σ-bond stub in the molecular plane (molecular Angstrom direction rotated into world space). */
function addChBond(lines: SpatialLine[], points: SpatialPoint[], carbon: Vec3, dirX: number, dirZ: number) {
  const norm = Math.hypot(dirX, dirZ) || 1
  const ux = dirX / norm
  const uz = dirZ / norm
  const len = 0.94 * ANGSTROM_TO_WORLD
  const hPos: Vec3 = [
    carbon[0] + (ux * COS_T + uz * SIN_T) * len,
    carbon[1],
    carbon[2] + (-ux * SIN_T + uz * COS_T) * len,
  ]
  lines.push({ points: [carbon, hPos], color: WHITE, opacity: 0.34 })
  points.push({ position: hPos, color: SLATE, size: 0.036 })
}

/** Build an orthonormal frame { u, e1, e2 } along the forming terminal bond vector low → up. */
function bondFrame(low: Vec3, up: Vec3): { u: Vec3; e1: Vec3; e2: Vec3; length: number } {
  const dx = up[0] - low[0]
  const dy = up[1] - low[1]
  const dz = up[2] - low[2]
  const length = Math.hypot(dx, dy, dz) || 1
  const u: Vec3 = [dx / length, dy / length, dz / length]
  const ref: Vec3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
  const c1: Vec3 = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]]
  const n1 = Math.hypot(...c1) || 1
  const e1: Vec3 = [c1[0] / n1, c1[1] / n1, c1[2] / n1]
  const e2: Vec3 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]]
  return { u, e1, e2, length }
}

/**
 * Draw a terminal overlap connector between an upper and lower reactive carbon:
 * - Constructive (s > 0): glowing teal waisted bonding tube, axial flux filaments, concentric rings, midpoint bead.
 * - Destructive (s < 0): repelled rose antibonding arcs flanking a central horizontal rose nodal cancellation disc.
 */
function addOverlapConnector(
  low: Vec3,
  up: Vec3,
  signedOverlap: number,
  constructiveMesh: MeshAccumulator,
  destructiveMesh: MeshAccumulator,
  lines: SpatialLine[],
  points: SpatialPoint[],
) {
  const { u, e1, e2, length } = bondFrame(low, up)
  const strength = Math.min(1, Math.abs(signedOverlap) / 0.14)
  const at = (t: number, r1: number, r2: number): Vec3 => [
    low[0] + u[0] * (t * length) + e1[0] * r1 + e2[0] * r2,
    low[1] + u[1] * (t * length) + e1[1] * r1 + e2[1] * r2,
    low[2] + u[2] * (t * length) + e1[2] * r1 + e2[2] * r2,
  ]

  if (signedOverlap > 0) {
    // Constructive bonding overlap bridge (TEAL).
    const rMid = 0.055 + 0.145 * strength
    const segs = 12
    const stations = [0.22, 0.36, 0.5, 0.64, 0.78]
    const base = constructiveMesh.vertices.length
    for (const t of stations) {
      const bulge = 1 - 0.35 * ((t - 0.5) / 0.28) ** 2
      const rad = rMid * bulge
      for (let j = 0; j < segs; j++) {
        const phi = (TAU * j) / segs
        constructiveMesh.vertices.push(at(t, rad * Math.cos(phi), rad * Math.sin(phi)))
      }
    }
    for (let s = 0; s < stations.length - 1; s++) {
      const a = base + s * segs
      const b = base + (s + 1) * segs
      for (let j = 0; j < segs; j++) {
        const next = (j + 1) % segs
        constructiveMesh.indices.push(a + j, b + j, a + next, a + next, b + j, b + next)
      }
    }

    // Central axis + 4 arched bonding-flux filaments.
    const lineOp = 0.28 + 0.72 * strength
    lines.push({ points: [at(0.1, 0, 0), at(0.9, 0, 0)], color: TEAL, opacity: lineOp })
    for (let k = 0; k < 4; k++) {
      const phi = (TAU * k) / 4 + Math.PI / 4
      const c = Math.cos(phi)
      const s = Math.sin(phi)
      const strand: Vec3[] = Array.from({ length: 11 }, (_, idx) => {
        const t = 0.12 + 0.76 * (idx / 10)
        const rad = rMid * 0.9 * Math.sin(Math.PI * ((t - 0.12) / 0.76))
        return at(t, rad * c, rad * s)
      })
      lines.push({ points: strand, color: TEAL, opacity: lineOp * 0.85 })
    }
    // Three concentric overlap density rings near the bond midpoint.
    for (const t of [0.35, 0.5, 0.65]) {
      const rad = rMid * (t === 0.5 ? 1.18 : 0.82)
      const ring: Vec3[] = Array.from({ length: 21 }, (_, j) => {
        const phi = (TAU * j) / 20
        return at(t, rad * Math.cos(phi), rad * Math.sin(phi))
      })
      lines.push({ points: ring, color: TEAL, opacity: t === 0.5 ? lineOp : lineOp * 0.6 })
    }
    points.push({ position: at(0.5, 0, 0), color: TEAL, size: 0.045 + 0.05 * strength })
  } else {
    // Destructive out-of-phase overlap (ROSE): central cancellation disc + repelled antibonding arcs.
    const discRad = 0.15 + 0.16 * strength
    const segs = 16
    const centreIdx = destructiveMesh.vertices.length
    destructiveMesh.vertices.push(at(0.5, 0, 0))
    for (let j = 0; j < segs; j++) {
      const phi = (TAU * j) / segs
      destructiveMesh.vertices.push(at(0.5, discRad * Math.cos(phi), discRad * Math.sin(phi)))
    }
    for (let j = 0; j < segs; j++) {
      const next = (j + 1) % segs
      destructiveMesh.indices.push(centreIdx, centreIdx + 1 + j, centreIdx + 1 + next)
    }

    const lineOp = 0.35 + 0.65 * strength
    const rim: Vec3[] = Array.from({ length: 25 }, (_, j) => {
      const phi = (TAU * j) / 24
      return at(0.5, discRad * Math.cos(phi), discRad * Math.sin(phi))
    })
    lines.push(
      { points: rim, color: ROSE, opacity: lineOp },
      { points: [at(0.5, -discRad * 0.72, -discRad * 0.72), at(0.5, discRad * 0.72, discRad * 0.72)], color: ROSE, opacity: lineOp },
      { points: [at(0.5, -discRad * 0.72, discRad * 0.72), at(0.5, discRad * 0.72, -discRad * 0.72)], color: ROSE, opacity: lineOp },
    )
    // Four repelled antibonding stubs flaring away from the midplane node.
    for (let k = 0; k < 4; k++) {
      const phi = (TAU * k) / 4 + Math.PI / 4
      const c = Math.cos(phi)
      const s = Math.sin(phi)
      const lowerStub: Vec3[] = Array.from({ length: 6 }, (_, idx) => {
        const q = idx / 5
        const t = 0.12 + 0.3 * q
        const rad = 0.04 + discRad * 0.9 * q * q
        return at(t, rad * c, rad * s)
      })
      const upperStub: Vec3[] = Array.from({ length: 6 }, (_, idx) => {
        const q = idx / 5
        const t = 0.88 - 0.3 * q
        const rad = 0.04 + discRad * 0.9 * q * q
        return at(t, rad * c, rad * s)
      })
      lines.push(
        { points: lowerStub, color: ROSE, opacity: lineOp * 0.82 },
        { points: upperStub, color: ROSE, opacity: lineOp * 0.82 },
      )
    }
    points.push({ position: at(0.5, 0, 0), color: ROSE, size: 0.05 + 0.04 * strength })
  }
}

/** Add a translucent vertical frontier nodal plane (ROSE) in molecular Angstrom coordinates. */
function addNodalPlane(
  mesh: MeshAccumulator,
  lines: SpatialLine[],
  xMol: number,
  yBottomMol: number,
  yTopMol: number,
  zBackMol: number,
  zFrontMol: number,
) {
  const base = mesh.vertices.length
  const p0 = toWorld([xMol, yBottomMol, zBackMol])
  const p1 = toWorld([xMol, yBottomMol, zFrontMol])
  const p2 = toWorld([xMol, yTopMol, zFrontMol])
  const p3 = toWorld([xMol, yTopMol, zBackMol])
  mesh.vertices.push(p0, p1, p2, p3)
  mesh.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)

  // Dashed rose perimeter so the nodal plane reads crisply from every view.
  const dashEdge = (a: Vec3, b: Vec3, segments: number) => {
    for (let i = 0; i < segments; i += 2) {
      const t0 = i / segments
      const t1 = Math.min(1, (i + 1) / segments)
      lines.push({
        points: [
          [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[2] + (b[2] - a[2]) * t0],
          [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, a[2] + (b[2] - a[2]) * t1],
        ],
        color: ROSE,
        opacity: 0.62,
      })
    }
  }
  dashEdge(p0, p1, 7)
  dashEdge(p2, p3, 7)
  dashEdge(p1, p2, 9)
  dashEdge(p3, p0, 9)
}

/** Add subtle horizontal molecular plane frame + left vertical approach gauge showing separation z. */
function addReferenceGuides(lines: SpatialLine[], halfZ: number, zAngstrom: number, targetZ: number, isFourPlusTwo: boolean) {
  const rx = isFourPlusTwo ? 2.05 : 1.48
  const zBack = isFourPlusTwo ? -1.28 : -0.92
  const zFront = isFourPlusTwo ? 1.32 : 0.92
  for (const yMol of [-halfZ, halfZ]) {
    const c0 = toWorld([-rx, yMol, zBack])
    const c1 = toWorld([rx, yMol, zBack])
    const c2 = toWorld([rx, yMol, zFront])
    const c3 = toWorld([-rx, yMol, zFront])
    lines.push({ points: [c0, c1, c2, c3, c0], color: SLATE, opacity: 0.26 })
  }
  // Vertical approach separation scale bar positioned cleanly to the left of the complex.
  const gx = isFourPlusTwo ? -2.45 : -1.92
  const targetHalf = 0.5 * targetZ
  const railSpan = Math.max(halfZ, targetHalf)
  lines.push(
    { points: [toWorld([gx, -railSpan, 0]), toWorld([gx, railSpan, 0])], color: SLATE, opacity: 0.45 },
    { points: [toWorld([gx, -halfZ, 0]), toWorld([gx, halfZ, 0])], color: SLATE, opacity: 0.78 },
    { points: [toWorld([gx - 0.16, -halfZ, 0]), toWorld([gx + 0.16, -halfZ, 0])], color: SLATE, opacity: 0.88 },
    { points: [toWorld([gx - 0.16, halfZ, 0]), toWorld([gx + 0.16, halfZ, 0])], color: SLATE, opacity: 0.88 },
    { points: [toWorld([gx - 0.22, -targetHalf, 0]), toWorld([gx - 0.08, -targetHalf, 0])], color: SLATE, opacity: 0.72 },
    { points: [toWorld([gx - 0.22, targetHalf, 0]), toWorld([gx - 0.08, targetHalf, 0])], color: SLATE, opacity: 0.72 },
  )
  // Intermediate 0.5 Å ticks along the separation gauge.
  const steps = Math.floor(zAngstrom / 0.5)
  for (let k = 1; k < steps; k++) {
    const yTick = -halfZ + k * 0.5
    lines.push({ points: [toWorld([gx - 0.08, yTick, 0]), toWorld([gx + 0.08, yTick, 0])], color: SLATE, opacity: 0.48 })
  }
}

function buildGeometry(state: FmoState) {
  const halfZ = 0.5 * state.z
  const isFourPlusTwo = state.pathway === 0

  const lines: SpatialLine[] = []
  const points: SpatialPoint[] = []
  const positiveMesh: MeshAccumulator = { vertices: [], indices: [] }
  const negativeMesh: MeshAccumulator = { vertices: [], indices: [] }
  const constructiveMesh: MeshAccumulator = { vertices: [], indices: [] }
  const destructiveMesh: MeshAccumulator = { vertices: [], indices: [] }
  const nodalMesh: MeshAccumulator = { vertices: [], indices: [] }

  const upperAtoms: AtomSpec[] = []
  const lowerAtoms: AtomSpec[] = []

  if (isFourPlusTwo) {
    // Upper s-cis 1,3-butadiene: C1=C2–C3=C4 in horizontal plane y = +halfZ.
    const c1 = toWorld([-1.38, halfZ, 0.62])
    const c2 = toWorld([-0.73, halfZ, -0.56])
    const c3 = toWorld([0.73, halfZ, -0.56])
    const c4 = toWorld([1.38, halfZ, 0.62])
    const coords: Vec3[] = [c1, c2, c3, c4]
    coords.forEach((pos, idx) => upperAtoms.push({ pos, coeff: state.upperOrbital.coefficients[idx] }))

    addDoubleBond(lines, c1, c2)
    lines.push({ points: [c2, c3], color: WHITE, opacity: 0.95 })
    addDoubleBond(lines, c3, c4)
    // Six trigonal sp² hydrogens on s-cis 1,3-butadiene.
    addChBond(lines, points, c1, -0.96, 0.28)
    addChBond(lines, points, c1, 0.28, 0.96)
    addChBond(lines, points, c2, -0.45, -0.89)
    addChBond(lines, points, c3, 0.45, -0.89)
    addChBond(lines, points, c4, 0.96, 0.28)
    addChBond(lines, points, c4, -0.28, 0.96)

    // Lower ethylene: C5=C6 tucked beneath C1···C4 termini at y = −halfZ.
    const c5 = toWorld([-0.72, -halfZ, 0.56])
    const c6 = toWorld([0.72, -halfZ, 0.56])
    ;[c5, c6].forEach((pos, idx) => lowerAtoms.push({ pos, coeff: state.lowerOrbital.coefficients[idx] }))
    addDoubleBond(lines, c5, c6)
    addChBond(lines, points, c5, -0.55, 0.84)
    addChBond(lines, points, c5, -0.55, -0.84)
    addChBond(lines, points, c6, 0.55, 0.84)
    addChBond(lines, points, c6, 0.55, -0.84)
  } else {
    // Two parallel ethylenes: C1=C2 above, C3=C4 below.
    const u1 = toWorld([-0.72, halfZ, 0])
    const u2 = toWorld([0.72, halfZ, 0])
    const l1 = toWorld([-0.72, -halfZ, 0])
    const l2 = toWorld([0.72, -halfZ, 0])
    ;[u1, u2].forEach((pos, idx) => upperAtoms.push({ pos, coeff: state.upperOrbital.coefficients[idx] }))
    ;[l1, l2].forEach((pos, idx) => lowerAtoms.push({ pos, coeff: state.lowerOrbital.coefficients[idx] }))
    addDoubleBond(lines, u1, u2)
    addDoubleBond(lines, l1, l2)
    for (const [cLeft, cRight] of [[u1, u2], [l1, l2]] as const) {
      addChBond(lines, points, cLeft, -0.52, 0.85)
      addChBond(lines, points, cLeft, -0.52, -0.85)
      addChBond(lines, points, cRight, 0.52, 0.85)
      addChBond(lines, points, cRight, 0.52, -0.85)
    }
  }

  // Carbon nuclei dots + sculpted 3D 2p orbital lobes coloured by exact Hückel phase sign.
  for (const atom of upperAtoms) {
    points.push({ position: atom.pos, color: WHITE, size: 0.064 })
    const len = LOBE_LENGTH_SCALE * Math.abs(atom.coeff)
    const inwardPositive = atom.coeff >= 0
    // Inward-facing (bottom, dir = −1) lobe carries sgn(c_{m,j}); outward (top, dir = +1) carries opposite sign.
    addOrbitalLobe(
      inwardPositive ? positiveMesh : negativeMesh,
      lines,
      atom.pos,
      -1,
      len,
      inwardPositive ? VIOLET : AMBER,
      0.78,
    )
    addOrbitalLobe(
      inwardPositive ? negativeMesh : positiveMesh,
      lines,
      atom.pos,
      1,
      len,
      inwardPositive ? AMBER : VIOLET,
      0.46,
    )
  }

  for (const atom of lowerAtoms) {
    points.push({ position: atom.pos, color: WHITE, size: 0.064 })
    const len = LOBE_LENGTH_SCALE * Math.abs(atom.coeff)
    const inwardPositive = atom.coeff >= 0
    // Inward-facing (top, dir = +1) lobe carries sgn(c_{m,j}); outward (bottom, dir = −1) carries opposite sign.
    addOrbitalLobe(
      inwardPositive ? positiveMesh : negativeMesh,
      lines,
      atom.pos,
      1,
      len,
      inwardPositive ? VIOLET : AMBER,
      0.78,
    )
    addOrbitalLobe(
      inwardPositive ? negativeMesh : positiveMesh,
      lines,
      atom.pos,
      -1,
      len,
      inwardPositive ? AMBER : VIOLET,
      0.46,
    )
  }

  // Glowing terminal bond-overlap connectors (left and right forming σ bonds).
  addOverlapConnector(
    lowerAtoms[0].pos,
    upperAtoms[0].pos,
    state.sLeft,
    constructiveMesh,
    destructiveMesh,
    lines,
    points,
  )
  addOverlapConnector(
    lowerAtoms[lowerAtoms.length - 1].pos,
    upperAtoms[upperAtoms.length - 1].pos,
    state.sRight,
    constructiveMesh,
    destructiveMesh,
    lines,
    points,
  )

  // Frontier orbital nodal planes (ROSE): highlight mirror-plane antisymmetry (A) or ψ₃* internal nodes.
  const zBack = isFourPlusTwo ? -1.12 : -0.82
  const zFront = isFourPlusTwo ? 1.18 : 0.82
  if (state.upperOrbital.parity === 'A' && state.lowerOrbital.parity === 'A') {
    addNodalPlane(nodalMesh, lines, 0, -halfZ - 0.62, halfZ + 0.62, zBack, zFront)
  } else {
    if (state.upperOrbital.parity === 'A') {
      addNodalPlane(nodalMesh, lines, 0, halfZ - 0.54, halfZ + 0.54, zBack, zFront)
    } else if (state.upperOrbital.nodes === 2) {
      // Diene LUMO ψ₃* has two symmetric nodal cuts between C1–C2 and C3–C4.
      for (const xNode of [-1.05, 1.05]) {
        addNodalPlane(nodalMesh, lines, xNode, halfZ - 0.42, halfZ + 0.42, -0.75, 0.86)
      }
    }
    if (state.lowerOrbital.parity === 'A') {
      addNodalPlane(nodalMesh, lines, 0, -halfZ - 0.54, -halfZ + 0.54, -0.78, 1.04)
    }
  }

  addReferenceGuides(lines, halfZ, state.z, state.targetZ, isFourPlusTwo)

  const surfaces: SpatialSurface[] = []
  if (positiveMesh.indices.length) surfaces.push({ ...positiveMesh, color: VIOLET, opacity: 0.2 })
  if (negativeMesh.indices.length) surfaces.push({ ...negativeMesh, color: AMBER, opacity: 0.2 })
  if (constructiveMesh.indices.length) {
    const strength = Math.min(1, state.sEndMagnitude / 0.14)
    surfaces.push({ ...constructiveMesh, color: TEAL, opacity: 0.1 + 0.2 * strength })
  }
  if (destructiveMesh.indices.length) {
    const strength = Math.min(1, state.sEndMagnitude / 0.14)
    surfaces.push({ ...destructiveMesh, color: ROSE, opacity: 0.14 + 0.18 * strength })
  }
  if (nodalMesh.indices.length) surfaces.push({ ...nodalMesh, color: ROSE, opacity: 0.08 })

  return { lines, surfaces, points }
}

export const lesson: SpatialLesson = {
  slug: 'diels-alder-fmo',
  blogSlug: 'why-four-plus-two-cycloaddition-works-in-the-dark-and-two-plus-two-does-not',
  title: 'Woodward-Hoffmann orbital symmetry',
  category: 'chemistry',
  description:
    'Bring two π systems face to face and watch terminal orbital phases reinforce in thermal 4+2 cycloaddition but cancel identically in 2+2.',
  accent: ROSE,
  diagram: DielsAlderFmoDiagram,
  cameraDistance: 8.6,
  inspectionStart: INSPECTION_START,
  timelineLabel: 'Animation timeline · approach separation z from 4.00 Å to 1.54 Å',
  defaults: { separation: Z_DEFAULT, pathway: 0, pair: 0 },
  controls: [
    { key: 'separation', label: 'Inter-molecular separation z', min: Z_MIN, max: Z_MAX, step: 0.05, unit: ' Å' },
    {
      key: 'pathway',
      label: 'Reaction pathway',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Thermal 4+2', value: 0 },
        { label: 'Thermal 2+2', value: 1 },
        { label: 'Photochemical 2+2', value: 2 },
      ],
    },
    {
      key: 'pair',
      label: 'Orbital pair view',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Primary FMO', value: 0 },
        { label: 'Inverse FMO', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Thermal 4+2 (2.4 Å)', params: { separation: Z_DEFAULT, pathway: 0, pair: 0 } },
    { label: 'Diels-Alder TS (2.2 Å)', params: { separation: Z_TS, pathway: 0, pair: 0 } },
    { label: 'Thermal 2+2 forbidden', params: { separation: Z_TS, pathway: 1, pair: 0 } },
    { label: 'UV 2+2* allowed', params: { separation: Z_TS, pathway: 2, pair: 0 } },
  ],
  stops: [
    { label: 'Separated (4.0 Å)', fraction: 0 },
    { label: 'Mid-approach', fraction: 0.325 },
    { label: 'Inspected separation', fraction: INSPECTION_START },
    { label: 'C-C bond (1.54 Å)', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: 'Positive 2p orbital lobe (+ψ)' },
    { color: AMBER, label: 'Negative 2p orbital lobe (−ψ)' },
    { color: TEAL, label: 'Constructive terminal overlap (+S, bonding)' },
    { color: ROSE, label: 'Destructive overlap (−S) and frontier nodal plane' },
    { color: WHITE, label: 'Carbon σ-skeleton and nuclei' },
    { color: SLATE, label: 'Separation gauge z (Å) and molecular planes' },
  ],
  explanation:
    'Two conjugated carbon frameworks descend toward each other along the vertical approach coordinate z. Each carbon carries a 2p orbital scaled by its exact Hückel coefficient and coloured violet (+) or amber (−) by phase sign, with inward-facing lobes meeting across the gap. In thermal 4+2 Diels-Alder cycloaddition, both termini of butadiene HOMO ψ₂ and ethylene LUMO ψ₂* share the central rose nodal plane and match in phase, turning both forming σ-bonds glowing teal. Switch to thermal 2+2 and the left bond stays teal while the right bond clashes in phase behind a rose cancellation node, giving S_total = 0.0000 identically. UV promotion to ψ₂* restores matching antisymmetry at both ends.',
  limitation:
    'Static Hückel π orbitals for unsubstituted s-cis 1,3-butadiene and ethylene along a symmetric suprafacial approach, without carbon pyramidalisation (sp² to sp³ rehybridisation), σ-framework Pauli repulsion, solvent effects, or asynchronous bond formation. Atomic terminal overlap uses the smooth Slater radial envelope S(z) = (1 + ζ z + (ζ z)²/3) exp(−ζ z) with ζ = 1.85 Å⁻¹ calibrated to carbon 2pσ–2pσ overlap across 2.0 to 2.6 Å. Interaction energies are reported in dimensionless Hückel |β| units via Wolfsberg-Helmholz coupling K = 1.75.',
  readouts(params, fraction = INSPECTION_START) {
    const state = fmoState(
      { separation: params.separation, pathway: params.pathway, pair: params.pair },
      fraction,
    )
    const verdict = state.allowed
      ? `ALLOWED (${state.upperOrbital.parity} + ${state.lowerOrbital.parity})`
      : `FORBIDDEN (${state.upperOrbital.parity} × ${state.lowerOrbital.parity})`
    const overlapNote = state.allowed ? '+2 S_end' : 'exact cancellation'
    const orderTag = state.perturbationOrder === 1 ? '1st-order UV' : '2nd-order'
    const dE = Math.abs(state.deltaEExact) < 5e-5 ? '0.0000' : signedFixed(state.deltaEExact, 4, false)
    return [
      { label: 'Symmetry verdict · active orbital pair', value: `${verdict} · ${state.pairLabel}` },
      {
        label: 'Separation z · Slater atomic overlap S(z)',
        value: `${state.z.toFixed(2)} Å · S(z) = ${state.sAtomic.toFixed(4)}`,
      },
      {
        label: 'Terminal overlaps S_left, S_right → S_total',
        value: `${signedFixed(state.sLeft, 4)}, ${signedFixed(state.sRight, 4)} → ${signedFixed(state.sTotal, 4)} (${overlapNote})`,
      },
      {
        label: 'Frontier gap ΔE_gap · FMO stabilisation ΔE',
        value: `${state.energyGap.toFixed(3)} |β| · ΔE = ${dE} |β| (${orderTag})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = fmoState(
      { separation: params.separation, pathway: params.pathway, pair: params.pair },
      fraction,
    )
    return buildGeometry(state)
  },
}

export const stills: SpatialStill[] = [
  { name: 'diels-alder-allowed', kind: 'scene', fraction: INSPECTION_START, view: 'perspective' },
  {
    name: 'thermal-2plus2-cancellation',
    kind: 'scene',
    params: { separation: Z_TS, pathway: 1, pair: 0 },
    fraction: INSPECTION_START,
    view: 'perspective',
  },
  {
    name: 'uv-2plus2-fmo-plate',
    kind: 'plate',
    params: { separation: Z_TS, pathway: 2, pair: 0 },
    fraction: INSPECTION_START,
  },
]
