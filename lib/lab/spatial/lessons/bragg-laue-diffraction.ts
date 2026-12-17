import { BraggLaueDiffractionDiagram } from '../../../../components/lab/spatial/diagrams/bragg-laue-diffraction'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, START_FRACTION, diffractionState, type LatticeKind, type MillerIndex,
} from '../models/bragg-laue-diffraction'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#b16cea'
const SKY = '#7dd3fc'
const WHITE = '#eff8ff'
const ROSE = '#ff8fab'
const GREY = '#9199ae'

/** Edge length of the drawn conventional cubic unit cell in world units. */
export const CELL_EDGE = 2.02
/** Nominal length of each incident and reflected X-ray ray arm in world units. */
export const RAY_LENGTH = 1.72
/** Maximum world-space ball radius so every ray stays strictly inside +-3.05. */
export const STAGE_RADIUS = 2.95

// Proper yaw about world +y so crystal [111] sits nearly broadside (80 deg) to the perspective camera,
// while crystal [100] remains vertical (+y) so (100) and (200) planes stay horizontal.
const YAW = 115 * DEG
const COS_Y = Math.cos(YAW)
const SIN_Y = Math.sin(YAW)

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scaleVec = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const normalize = (a: Vec3): Vec3 => {
  const len = Math.hypot(a[0], a[1], a[2])
  return len > 1e-12 ? [a[0] / len, a[1] / len, a[2] / len] : [0, 1, 0]
}

/** Rotate a cyclic-permuted vector `(z, x, y)` about world +y by `YAW`. Determinant = +1. */
function rotateCrystalVec([x, y, z]: Vec3): Vec3 {
  const wx = z
  const wy = x
  const wz = y
  return [COS_Y * wx + SIN_Y * wz, wy, -SIN_Y * wx + COS_Y * wz]
}

/**
 * Proper right-handed rotation from crystal fractional coordinates `(u, v, w)` in `[0, 1]^3`
 * to centred world space, keeping crystal `[100]` along world `+y` and turning `[111]` broadside.
 */
export function crystalToWorld([u, v, w]: Vec3): Vec3 {
  const r = rotateCrystalVec([u - 0.5, v - 0.5, w - 0.5])
  return [r[0] * CELL_EDGE + 0, r[1] * CELL_EDGE + 0, r[2] * CELL_EDGE + 0]
}

/** Proper rotation of a crystal-frame direction vector into world coordinates. */
export function crystalDirToWorld(v: Vec3): Vec3 {
  return normalize(rotateCrystalVec(v))
}

/** Clip ray length from `origin` along unit `dir` so `|origin + t * dir| <= STAGE_RADIUS`. */
function clippedLength(origin: Vec3, dir: Vec3, desired: number): number {
  const b = dot(origin, dir)
  const c = dot(origin, origin) - STAGE_RADIUS * STAGE_RADIUS
  const disc = b * b - c
  if (disc <= 0) return Math.min(desired, 0.3)
  const tMax = -b + Math.sqrt(disc)
  return Math.max(0.25, Math.min(desired, tMax))
}

/**
 * Intersect the plane `n . p = rhs` with an axis-aligned crystal-frame box `[min, max]` and
 * return the ordered convex polygon vertices in crystal coordinates.
 */
function clipPlaneToBox(normal: Vec3, rhs: number, minB: Vec3, maxB: Vec3): Vec3[] {
  const [x0, y0, z0] = minB
  const [x1, y1, z1] = maxB
  const corners: Vec3[] = [
    [x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1],
  ]
  const edges: [number, number][] = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ]
  const raw: Vec3[] = []
  for (const [ia, ib] of edges) {
    const a = corners[ia]
    const b = corners[ib]
    const fa = dot(normal, a) - rhs
    const fb = dot(normal, b) - rhs
    if (Math.abs(fa) < 1e-9 && Math.abs(fb) < 1e-9) {
      raw.push(a, b)
    } else if (Math.abs(fa) < 1e-9) {
      raw.push(a)
    } else if (Math.abs(fb) < 1e-9) {
      raw.push(b)
    } else if (fa * fb < 0) {
      const t = fa / (fa - fb)
      raw.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])])
    }
  }
  const unique: Vec3[] = []
  for (const pt of raw) {
    if (!unique.some(q => Math.hypot(pt[0] - q[0], pt[1] - q[1], pt[2] - q[2]) < 1e-6)) unique.push(pt)
  }
  if (unique.length < 3) return []
  const cx = unique.reduce((s, p) => s + p[0], 0) / unique.length
  const cy = unique.reduce((s, p) => s + p[1], 0) / unique.length
  const cz = unique.reduce((s, p) => s + p[2], 0) / unique.length
  const nUnit = normalize(normal)
  const ref: Vec3 = Math.abs(nUnit[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]
  const uAxis = normalize(cross(nUnit, ref))
  const vAxis = cross(nUnit, uAxis)
  unique.sort((a, b) => {
    const da: Vec3 = [a[0] - cx, a[1] - cy, a[2] - cz]
    const db: Vec3 = [b[0] - cx, b[1] - cy, b[2] - cz]
    return Math.atan2(dot(da, vAxis), dot(da, uAxis)) - Math.atan2(dot(db, vAxis), dot(db, uAxis))
  })
  return unique
}

function addPlane(
  hkl: MillerIndex,
  level: number,
  minB: Vec3,
  maxB: Vec3,
  color: string,
  fillOpacity: number,
  edgeOpacity: number,
  lines: SpatialLine[],
  surfaces: SpatialSurface[],
) {
  const poly = clipPlaneToBox([hkl[0], hkl[1], hkl[2]], level, minB, maxB)
  if (poly.length < 3) return
  const worldPoly = poly.map(crystalToWorld)
  const indices: number[] = []
  for (let i = 1; i < worldPoly.length - 1; i++) indices.push(0, i, i + 1)
  surfaces.push({ vertices: worldPoly, indices, color, opacity: fillOpacity })
  lines.push({ points: [...worldPoly, worldPoly[0]], color, opacity: edgeOpacity })
}

/** Unit-cell atoms (all 8 corners plus interior body/face basis atoms visible in [0, 1]^3). */
function cellAtoms(lattice: LatticeKind): { corners: Vec3[]; basis: Vec3[] } {
  const corners: Vec3[] = []
  for (const x of [0, 1]) {
    for (const y of [0, 1]) {
      for (const z of [0, 1]) corners.push([x, y, z])
    }
  }
  const basis: Vec3[] = []
  if (lattice === 'BCC') {
    basis.push([0.5, 0.5, 0.5])
  } else if (lattice === 'FCC') {
    basis.push(
      [0, 0.5, 0.5], [1, 0.5, 0.5],
      [0.5, 0, 0.5], [0.5, 1, 0.5],
      [0.5, 0.5, 0], [0.5, 0.5, 1],
    )
  }
  return { corners, basis }
}

/** Adjacent integer plane scattering centres and optional half-plane centre in crystal coordinates. */
function familyGeometry(familyId: number): {
  levels: number[]; halfLevel: number; minB: Vec3; maxB: Vec3; p0: Vec3; p1: Vec3
} {
  if (familyId === 0) {
    return {
      levels: [0, 1], halfLevel: 0.5, minB: [0, 0, 0], maxB: [1, 1, 1],
      p0: [1, 0.5, 0.5], p1: [0, 0.5, 0.5],
    }
  }
  if (familyId === 1) {
    return {
      levels: [0, 1, 2], halfLevel: 0.5, minB: [-0.12, -0.12, 0], maxB: [1.12, 1.12, 1],
      p0: [0.5, 0.5, 0.5], p1: [0, 0, 0.5],
    }
  }
  if (familyId === 2) {
    return {
      levels: [1, 2], halfLevel: 1.5, minB: [0, 0, 0], maxB: [1, 1, 1],
      p0: [2 / 3, 2 / 3, 2 / 3], p1: [1 / 3, 1 / 3, 1 / 3],
    }
  }
  return {
    levels: [0, 1, 2], halfLevel: 1.5, minB: [0, 0, 0], maxB: [1, 1, 1],
    p0: [1, 0.5, 0.5], p1: [0.5, 0.5, 0.5],
  }
}

/** Place perpendicular wavecrest ticks wherever optical path `(s0 + u) / lamW - travel` is an integer. */
function addWavecrestTicks(
  start: Vec3,
  dir: Vec3,
  perp: Vec3,
  length: number,
  s0: number,
  lamW: number,
  travel: number,
  color: string,
  opacity: number,
  halfWidth: number,
  lines: SpatialLine[],
): number[] {
  const positions: number[] = []
  if (length <= 1e-6 || lamW <= 1e-6) return positions
  const mMin = Math.ceil(s0 / lamW - travel - 1e-9)
  const mMax = Math.floor((s0 + length) / lamW - travel + 1e-9)
  for (let m = mMin; m <= mMax; m++) {
    const u = (m + travel) * lamW - s0
    if (u < 0.04 || u > length - 0.04) continue
    positions.push(u)
    const centre = add(start, scaleVec(dir, u))
    lines.push({
      points: [add(centre, scaleVec(perp, -halfWidth)), add(centre, scaleVec(perp, halfWidth))],
      color,
      opacity,
    })
  }
  return positions
}

const CUBE_EDGES: readonly [Vec3, Vec3][] = [
  [[0, 0, 0], [1, 0, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[0, 1, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 0]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]],
]

export const lesson: SpatialLesson = {
  slug: 'bragg-laue-diffraction',
  blogSlug: 'why-a-crystal-only-reflects-at-magic-angles',
  title: 'Bragg law and 3D structure factor',
  category: 'physics',
  description: 'Scatter X-rays off SC, BCC and FCC crystal planes and see why basis interference erases entire families of reflections.',
  accent: VIOLET,
  diagram: BraggLaueDiffractionDiagram,
  cameraDistance: 7.4,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · specular grazing scan across the Bragg condition (0.5λ to 1.5λ)',
  defaults: { lambdaRatio: 0.5, lattice: 2, family: 2 },
  controls: [
    { key: 'lambdaRatio', label: 'Wavelength ratio λ/a', min: 0.25, max: 1.2, step: 0.01 },
    {
      key: 'lattice',
      label: 'Crystal lattice',
      min: 0,
      max: 2,
      step: 1,
      choices: [{ label: 'SC', value: 0 }, { label: 'BCC', value: 1 }, { label: 'FCC', value: 2 }],
    },
    {
      key: 'family',
      label: 'Reflection family',
      min: 0,
      max: 3,
      step: 1,
      choices: [
        { label: '(100)', value: 0 },
        { label: '(110)', value: 1 },
        { label: '(111)', value: 2 },
        { label: '(200)', value: 3 },
      ],
    },
  ],
  presets: [
    { label: 'FCC (111) · constructive', params: { lambdaRatio: 0.5, lattice: 2, family: 2 } },
    { label: 'FCC (100) · basis extinct', params: { lambdaRatio: 0.5, lattice: 2, family: 0 } },
    { label: 'BCC (110) · body-centred', params: { lambdaRatio: 0.5, lattice: 1, family: 1 } },
    { label: 'SC (100) · long-wave limit', params: { lambdaRatio: 1.2, lattice: 0, family: 0 } },
  ],
  stops: [
    { label: 'Half-wave detuned (0.5λ)', fraction: 0 },
    { label: 'Bragg condition (1.0λ)', fraction: START_FRACTION },
    { label: 'Three-halves wave (1.5λ)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Corner atoms of the cubic conventional cell' },
    { color: CYAN, label: 'Interior basis atoms (body/face centres) and half-plane ray' },
    { color: VIOLET, label: 'Miller planes (hkl) separated by d = a/√(h²+k²+l²)' },
    { color: SKY, label: 'Incident X-ray rays k_i and incoming wavecrests' },
    { color: WHITE, label: 'Reflected rays k_f, wavefronts and resultant wave' },
    { color: ROSE, label: 'Extra optical path segment 2 d sin θ' },
    { color: GREY, label: 'Cubic unit cell edges and plane normal' },
  ],
  explanation: 'A monochromatic X-ray beam enters along the sky-blue wavevectors and scatters specularly off adjacent violet Miller planes (hkl) of the cubic unit cell. The rose V-segment marks the exact geometric path difference 2 d sin θ between neighbouring integer planes, while ticks along the rays mark wavecrests spaced by λ. At the Bragg stop (1.0λ), the upper and lower white crests lock onto common outgoing wavefronts, yet switching to FCC (100) reveals a cyan half-plane of face-centred atoms whose reflected crests sit half a wavelength out of step and flatten the resultant wave to zero.',
  limitation: 'Kinematic single-scattering model with identical point-like isotropic scatterers (atomic form factor f = 1) and zero thermal vibration (Debye-Waller factor = 1). Real X-ray intensities also fall off with angle through f(q), the Lorentz-polarisation factor and absorption, and dynamical multiple scattering modifies thick perfect crystals. The explicit lattice check sums a 3×3×3 finite crystal rather than a macroscopic sample, so its off-Bragg fringes are broader than a real powder peak.',
  readouts(params, fraction = START_FRACTION) {
    const state = diffractionState(
      { lambdaRatio: params.lambdaRatio, lattice: params.lattice, family: params.family },
      fraction,
    )
    const angleText = state.bragg.twoThetaDeg !== null
      ? `${state.bragg.twoThetaDeg.toFixed(2)}° (θ = ${state.bragg.thetaDeg!.toFixed(2)}°) · d/a = ${state.dRatio.toFixed(4)}`
      : `cut off (λ/2d = ${state.bragg.sinTheta.toFixed(3)} > 1) · d/a = ${state.dRatio.toFixed(4)}`
    return [
      { label: `Bragg angle 2θ and spacing d${state.familyLabel}/a`, value: angleText },
      {
        label: `Structure factor S${state.familyLabel}`,
        value: `|S| = ${state.braggStructure.magnitude.toFixed(2)} (${state.allowed ? 'allowed' : 'extinct'}) · |S|² = ${state.braggStructure.intensity.toFixed(0)}`,
      },
      {
        label: `3×3×3 crystal sum |A| (${state.finiteSum.atomCount} atoms)`,
        value: `${state.finiteSum.magnitude.toFixed(2)} at 2α = ${state.twoAlphaDeg.toFixed(2)}° (path ${state.effectiveOrder.toFixed(2)}λ)`,
      },
      {
        label: 'Powder diffraction lines ≤ 180°',
        value: `${state.powder.allowedCount} allowed · ${state.powder.absentCount} systematically absent`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = diffractionState(
      { lambdaRatio: params.lambdaRatio, lattice: params.lattice, family: params.family },
      fraction,
    )
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Conventional cubic unit cell wireframe.
    for (const [a, b] of CUBE_EDGES) {
      lines.push({ points: [crystalToWorld(a), crystalToWorld(b)], color: GREY, opacity: 0.45 })
    }

    // 2. Corner atoms (AMBER) and interior basis atoms (CYAN).
    const atoms = cellAtoms(state.lattice)
    for (const pos of atoms.corners) {
      points.push({ position: crystalToWorld(pos), color: AMBER, size: 0.11 })
    }
    for (const pos of atoms.basis) {
      points.push({ position: crystalToWorld(pos), color: CYAN, size: 0.11 })
    }

    // 3. Translucent integer Miller planes (hkl) in VIOLET, plus interleaved basis half-plane in CYAN when extinct.
    const geom = familyGeometry(state.familyId)
    for (const level of geom.levels) {
      addPlane(state.hkl, level, geom.minB, geom.maxB, VIOLET, 0.16, 0.85, lines, surfaces)
    }
    if (state.hasHalfPlaneBasis) {
      addPlane(state.hkl, geom.halfLevel, [0, 0, 0], [1, 1, 1], CYAN, 0.12, 0.78, lines, surfaces)
    }

    // 4. Scattering-plane orthonormal basis (nW normal to Miller planes; tW broadside to perspective camera).
    const nW = crystalDirToWorld([state.hkl[0], state.hkl[1], state.hkl[2]])
    const screenRight: Vec3 = [0.83, 0, -0.56]
    const rawT = add(screenRight, scaleVec(nW, -dot(screenRight, nW)))
    const tW = Math.hypot(...rawT) > 1e-6 ? normalize(rawT) : normalize(cross(nW, [0, 1, 0]))
    const outOfPlane = normalize(cross(tW, nW))

    const p0W = crystalToWorld(geom.p0)
    const p1W = crystalToWorld(geom.p1)
    const dW = CELL_EDGE * state.dRatio
    const lamW = CELL_EDGE * state.lambdaRatio
    const cosA = Math.cos(state.alpha)
    const sinA = Math.sin(state.alpha)

    // Interplanar spacing guide segment P1 -> P0 (length d_hkl).
    lines.push({ points: [p1W, p0W], color: GREY, opacity: 0.72 })

    // Incident and reflected unit directions in world space.
    const kiW = normalize(add(scaleVec(tW, cosA), scaleVec(nW, -sinA)))
    const kfW = normalize(add(scaleVec(tW, cosA), scaleVec(nW, sinA)))
    const kiPerp = normalize(add(scaleVec(tW, sinA), scaleVec(nW, cosA)))
    const kfPerp = normalize(add(scaleVec(tW, -sinA), scaleVec(nW, cosA)))

    // Near normal backscattering (cutoff), separate incoming & outgoing rays laterally so both stay crisp.
    const split = cosA < 0.08 ? 0.075 : 0
    const inShift = scaleVec(tW, -split)
    const outShift = scaleVec(tW, split)

    // Exact perpendicular wavefront feet A and B on the lower ray.
    const aW = add(p1W, scaleVec(kiW, -dW * sinA))
    const bW = add(p1W, scaleVec(kfW, dW * sinA))

    // Clip ray arm lengths evenly so all endpoints remain strictly inside STAGE_RADIUS = 2.95.
    const negKi: Vec3 = [-kiW[0], -kiW[1], -kiW[2]]
    const inLen = Math.min(
      clippedLength(add(p0W, inShift), negKi, RAY_LENGTH),
      clippedLength(add(aW, inShift), negKi, RAY_LENGTH),
    )
    const outLen = Math.min(
      clippedLength(add(p0W, outShift), kfW, RAY_LENGTH),
      clippedLength(add(bW, outShift), kfW, RAY_LENGTH),
    )

    // Four optical wave cycles across the timeline; exact integer at stops 0, 0.5, 1.
    const travel = 4 * fraction

    // Upper ray (scatters at P0).
    const uInEnd = add(p0W, inShift)
    const uInStart = add(uInEnd, scaleVec(kiW, -inLen))
    const uOutStart = add(p0W, outShift)
    const uOutEnd = add(uOutStart, scaleVec(kfW, outLen))
    lines.push(...arrow(uInStart, uInEnd, SKY))
    lines.push(...arrow(uOutStart, uOutEnd, WHITE))
    addWavecrestTicks(uInStart, kiW, kiPerp, inLen, 0, lamW, travel, SKY, 0.92, 0.1, lines)
    const uOutCrests = addWavecrestTicks(uOutStart, kfW, kfPerp, outLen, inLen, lamW, travel, WHITE, 0.96, 0.105, lines)

    // Lower ray (scatters at P1, adding extra path A -> P1 -> B of length 2 d sin(alpha)).
    const lInFoot = add(aW, inShift)
    const lInStart = add(lInFoot, scaleVec(kiW, -inLen))
    const lScatIn = add(p1W, inShift)
    const lScatOut = add(p1W, outShift)
    const lOutFoot = add(bW, outShift)
    const lOutEnd = add(lOutFoot, scaleVec(kfW, outLen))
    lines.push({ points: [lInStart, lInFoot], color: SKY, opacity: 0.85 })
    lines.push(...arrow(lOutFoot, lOutEnd, WHITE))
    addWavecrestTicks(lInStart, kiW, kiPerp, inLen, 0, lamW, travel, SKY, 0.85, 0.095, lines)
    addWavecrestTicks(
      lOutFoot, kfW, kfPerp, outLen, inLen + 2 * dW * sinA, lamW, travel, WHITE, 0.92, 0.1, lines,
    )

    // Subtle wavefront tie-lines at each upper outgoing crest so phase alignment vs half-wave shift is immediate.
    if (dW * cosA > 0.06) {
      for (const u of uOutCrests) {
        lines.push({
          points: [add(uOutStart, scaleVec(kfW, u)), add(lOutFoot, scaleVec(kfW, u))],
          color: WHITE,
          opacity: 0.22,
        })
      }
    }

    // Extra optical path-length V-segment A -> P1 -> B in ROSE (length 2 d sin(alpha)) and wavefront drops.
    lines.push({ points: [lInFoot, lScatIn], color: ROSE, opacity: 1 })
    lines.push({ points: [lScatOut, lOutFoot], color: ROSE, opacity: 1 })
    if (split > 0) {
      lines.push({ points: [lScatIn, lScatOut], color: ROSE, opacity: 0.95 })
    }
    if (dW * cosA > 0.05) {
      lines.push({ points: [uInEnd, lInFoot], color: WHITE, opacity: 0.5 })
      lines.push({ points: [uOutStart, lOutFoot], color: WHITE, opacity: 0.5 })
    }
    addWavecrestTicks(lInFoot, kiW, kiPerp, dW * sinA, inLen, lamW, travel, ROSE, 1, 0.09, lines)
    addWavecrestTicks(
      lScatOut, kfW, kfPerp, dW * sinA, inLen + dW * sinA, lamW, travel, ROSE, 1, 0.09, lines,
    )

    // Interleaved basis half-plane reflected ray (CYAN) whenever basis atoms sit halfway between (hkl) planes.
    if (state.hasHalfPlaneBasis) {
      const pHalfW = scaleVec(add(p0W, p1W), 0.5)
      const hOrigin = add(pHalfW, outShift)
      const bHalfW = add(hOrigin, scaleVec(kfW, 0.5 * dW * sinA))
      const hLen = Math.min(outLen, clippedLength(bHalfW, kfW, RAY_LENGTH))
      const hOutEnd = add(bHalfW, scaleVec(kfW, hLen))
      lines.push({ points: [hOrigin, hOutEnd], color: CYAN, opacity: 0.95 })
      addWavecrestTicks(
        bHalfW, kfW, kfPerp, hLen, inLen + dW * sinA, lamW, travel, CYAN, 1, 0.11, lines,
      )
    }

    // Superposed resultant wave riding along the outgoing beam midline: amplitude scales with |A| / A_max.
    const maxAmp = 27 * state.braggStructure.basisCount
    const normAmp = state.finiteSum.magnitude / maxAmp
    const waveAmp = 0.2 * normAmp
    const waveOrigin = scaleVec(add(uOutStart, lOutFoot), 0.5)
    const wavePts: Vec3[] = []
    const waveSamples = 36
    const waveLen = outLen * 0.9
    for (let i = 0; i <= waveSamples; i++) {
      const u = (waveLen * i) / waveSamples
      const arg = TAU * ((inLen + u) / lamW - travel)
      const disp = waveAmp * Math.cos(arg)
      wavePts.push(add(add(waveOrigin, scaleVec(kfW, u)), scaleVec(outOfPlane, disp)))
    }
    lines.push({ points: wavePts, color: WHITE, opacity: normAmp > 0.2 ? 0.95 : 0.38 })

    // Active scattering centres P0 and P1.
    points.push({ position: p0W, color: ROSE, size: 0.065 })
    points.push({ position: p1W, color: ROSE, size: 0.065 })

    return { lines, surfaces, points } satisfies SpatialFrame
  },
}

export const stills: SpatialStill[] = [
  { name: 'fcc-111-bragg-scene', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'fcc-100-basis-cancellation', kind: 'scene', params: { lattice: 2, family: 0 }, fraction: START_FRACTION, view: 'perspective' },
  { name: 'structure-factor-powder-plate', kind: 'plate', params: { lattice: 2, family: 0 }, fraction: START_FRACTION },
]
