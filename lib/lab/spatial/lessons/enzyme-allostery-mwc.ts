import { EnzymeAllosteryMwcDiagram } from '../../../../components/lab/spatial/diagrams/enzyme-allostery-mwc'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEFAULT_C,
  DEFAULT_KR,
  DEFAULT_LOG_L,
  MAX_DIMER_ROTATION_DEG,
  mwcFrameState,
} from '../models/enzyme-allostery-mwc'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const LIME = '#a3e635'
const SKY = '#7dd3fc'
const ROSE = '#ff8fab'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const GREY = '#9199ae'

const DEG = Math.PI / 180
/** Entry frame at pO₂ = 30 mmHg (25% of 0–120 mmHg): right across the cooperative T → R cliff. */
export const START_FRACTION = 0.25

/** Six inter-dimer salt-bridge thresholds staggered across R̄ ∈ [0, 1] so rupture tracks R̄ visually. */
const BRIDGE_THRESHOLDS = [0.12, 0.24, 0.38, 0.52, 0.66, 0.80] as const

type SubunitSpec = {
  id: 'alpha1' | 'beta1' | 'alpha2' | 'beta2'
  dimer: -1 | 1
  color: string
  /** T-state centre of the globin subunit in world coordinates. */
  baseCentre: Vec3
  /** Sequence rank (0..3) for displaying mean occupancy ⟨k⟩ = 4Y across the four haem sites. */
  dockOrder: number
}

/**
 * Pseudo-tetrahedral α₂β₂ haemoglobin geometry with exact C₂ symmetry about the vertical y axis.
 * Dimer 1 (α₁β₁) sits on −x; dimer 2 (α₂β₂) sits on +x, spaced cleanly so all four subunits and
 * the central allosteric cleft remain unobstructed from perspective, front and top cameras.
 */
const SUBUNITS_SPEC: readonly SubunitSpec[] = [
  { id: 'alpha1', dimer: -1, color: LIME, baseCentre: [-1.22, 1.00, 0.56], dockOrder: 0 },
  { id: 'beta1', dimer: -1, color: LIME, baseCentre: [-1.22, -1.00, -0.56], dockOrder: 3 },
  { id: 'alpha2', dimer: 1, color: SKY, baseCentre: [1.22, 1.00, -0.56], dockOrder: 2 },
  { id: 'beta2', dimer: 1, color: SKY, baseCentre: [1.22, -1.00, 0.56], dockOrder: 1 },
]

/** Six Perutz inter-dimer salt bridges spanning α₁–β₂, α₂–β₁, and the lower β₁–β₂ BPG cleft. */
const BRIDGE_ANCHORS: readonly { fromDimer: -1 | 1; a: Vec3; toDimer: -1 | 1; b: Vec3 }[] = [
  // Front α₁–β₂ sliding interface (2 bridges)
  { fromDimer: -1, a: [-0.66, 0.60, 0.58], toDimer: 1, b: [0.66, -0.48, 0.58] },
  { fromDimer: -1, a: [-0.64, 0.34, 0.44], toDimer: 1, b: [0.64, -0.72, 0.44] },
  // Back α₂–β₁ sliding interface (2 bridges, C₂ partners)
  { fromDimer: -1, a: [-0.66, -0.48, -0.58], toDimer: 1, b: [0.66, 0.60, -0.58] },
  { fromDimer: -1, a: [-0.64, -0.72, -0.44], toDimer: 1, b: [0.64, 0.34, -0.44] },
  // Lower β₁–β₂ central 2,3-BPG cleft (2 bridges)
  { fromDimer: -1, a: [-0.66, -1.02, -0.24], toDimer: 1, b: [0.66, -1.02, 0.24] },
  { fromDimer: -1, a: [-0.68, -0.82, -0.38], toDimer: 1, b: [0.68, -0.82, 0.38] },
]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scaleVec = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s]
const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const normalize = (v: Vec3): Vec3 => {
  const n = Math.hypot(v[0], v[1], v[2])
  return n > 1e-12 ? [v[0] / n, v[1] / n, v[2] / n] : [0, 1, 0]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/**
 * Rigid-body dimer motion about the Baldwin–Chothia inter-dimer x axis:
 * dimer −1 (α₁β₁) rotates by −7.5° · R̄ and shifts −0.10 · R̄ along x;
 * dimer +1 (α₂β₂) rotates by +7.5° · R̄ and shifts +0.10 · R̄ along x.
 * Relative rotation between the two dimers is exactly 15° · R̄.
 */
export function dimerTransform(point: Vec3, dimer: -1 | 1, rFraction: number): Vec3 {
  const halfAngle = dimer * 0.5 * MAX_DIMER_ROTATION_DEG * DEG * rFraction
  const c = Math.cos(halfAngle)
  const s = Math.sin(halfAngle)
  const x = point[0] + dimer * 0.12 * rFraction
  const y = c * point[1] - s * point[2]
  const z = s * point[1] + c * point[2]
  return [x, y, z]
}

/** Rotate a direction vector rigidly with its dimer (no translation). */
function dimerRotateDir(dir: Vec3, dimer: -1 | 1, rFraction: number): Vec3 {
  const halfAngle = dimer * 0.5 * MAX_DIMER_ROTATION_DEG * DEG * rFraction
  const c = Math.cos(halfAngle)
  const s = Math.sin(halfAngle)
  return [dir[0], c * dir[1] - s * dir[2], s * dir[1] + c * dir[2]]
}

/** Build an orthonormal basis (u, e1, e2) with u pointing radially outward from the tetramer centre. */
function subunitFrame(outward: Vec3): { u: Vec3; e1: Vec3; e2: Vec3 } {
  const u = normalize(outward)
  const ref: Vec3 = Math.abs(u[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0]
  const e1 = normalize(cross(ref, u))
  const e2 = normalize(cross(u, e1))
  return { u, e1, e2 }
}

/** Faceted globular subunit shell (10 × 5 grid = 100 triangles) built in the subunit's local frame. */
function globinShell(
  centre: Vec3,
  u: Vec3,
  e1: Vec3,
  e2: Vec3,
  color: string,
  opacity: number,
): SpatialSurface {
  const nu = 10
  const nv = 5
  const rx = 0.62
  const ry = 0.68
  const rz = 0.64
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let j = 0; j <= nv; j++) {
    const phi = (Math.PI * j) / nv
    const sp = Math.sin(phi)
    const cp = Math.cos(phi)
    for (let i = 0; i < nu; i++) {
      const th = (TAU * i) / nu
      const localU = rx * cp
      const localE1 = ry * sp * Math.cos(th)
      const localE2 = rz * sp * Math.sin(th)
      vertices.push([
        centre[0] + localU * u[0] + localE1 * e1[0] + localE2 * e2[0],
        centre[1] + localU * u[1] + localE1 * e1[1] + localE2 * e2[1],
        centre[2] + localU * u[2] + localE1 * e1[2] + localE2 * e2[2],
      ])
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const next = (i + 1) % nu
      const a = j * nu + i
      const b = j * nu + next
      const c = (j + 1) * nu + i
      const d = (j + 1) * nu + next
      if (j > 0) indices.push(a, b, c)
      if (j < nv - 1) indices.push(b, d, c)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Count how many of the 6 inter-dimer salt bridges remain intact at the given R-state fraction. */
export function intactSaltBridges(rFraction: number): number {
  let count = 0
  for (const threshold of BRIDGE_THRESHOLDS) {
    if (rFraction < threshold) count += 1
  }
  return count
}

const formatL = (L: number) => (L >= 1000 ? Math.round(L).toLocaleString('en-US') : L >= 10 ? L.toFixed(0) : L.toFixed(1))

const mwcParams = (params: SpatialParams) => ({ logL: params.logL, c: params.c, kr: params.kr })

export const lesson: SpatialLesson = {
  slug: 'enzyme-allostery-mwc',
  blogSlug: 'why-haemoglobin-holds-tight-in-the-lungs-and-lets-go-in-muscle',
  title: 'Monod-Wyman-Changeux cooperative binding',
  category: 'biology',
  description:
    'Shift a haemoglobin tetramer between tense and relaxed states and see why sigmoid binding delivers seven times more oxygen than myoglobin.',
  accent: LIME,
  diagram: EnzymeAllosteryMwcDiagram,
  cameraDistance: 8.6,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · oxygen partial pressure pO₂ from 0 to 120 mmHg',
  defaults: { logL: DEFAULT_LOG_L, c: DEFAULT_C, kr: DEFAULT_KR },
  controls: [
    { key: 'logL', label: 'Allosteric constant log₁₀(L) = log₁₀([T₀]/[R₀])', min: 0, max: 5.5, step: 0.05 },
    { key: 'c', label: 'Affinity ratio c = K_R / K_T', min: 0.005, max: 1, step: 0.001 },
    { key: 'kr', label: 'R-state dissociation constant K_R', min: 1.0, max: 6.0, step: 0.2, unit: 'mmHg' },
  ],
  presets: [
    { label: 'Physiological HbA', params: { logL: DEFAULT_LOG_L, c: DEFAULT_C, kr: DEFAULT_KR } },
    { label: 'Bohr shift + 2,3-BPG', params: { logL: 4.5, c: DEFAULT_C, kr: DEFAULT_KR } },
    { label: 'Uncoupled sites (c = 1)', params: { logL: DEFAULT_LOG_L, c: 1.0, kr: DEFAULT_KR } },
    { label: 'R-locked mutant (L = 1)', params: { logL: 0, c: DEFAULT_C, kr: DEFAULT_KR } },
  ],
  stops: [
    { label: 'Deoxy T-state (0 mmHg)', fraction: 0 },
    { label: 'Working muscle (20 mmHg)', fraction: 1 / 6 },
    { label: 'Mid-transition (30 mmHg)', fraction: START_FRACTION },
    { label: 'Alveolar lungs (100 mmHg)', fraction: 5 / 6 },
  ],
  legend: [
    { color: LIME, label: 'α₁β₁ dimer: globin shells, F-helices and intra-dimer brace' },
    { color: SKY, label: 'α₂β₂ dimer: rotates 15° · R̄ relative to α₁β₁' },
    { color: ROSE, label: 'Haem porphyrin rings and central Fe²⁺ (domed in T, planar in R)' },
    { color: CYAN, label: 'Four diatomic O₂ molecules docking proportionally to ⟨k⟩ = 4Y' },
    { color: AMBER, label: 'Six inter-dimer salt bridges that rupture as R̄ rises' },
    { color: GREY, label: 'C₂ symmetry axis, T-state reference bars and 15° rotation arc' },
  ],
  explanation:
    'The haemoglobin tetramer pairs two rigid dimers, α₁β₁ in lime and α₂β₂ in sky, around a vertical two-fold symmetry axis. In the deoxygenated tense T-state, six amber salt bridges lock the inter-dimer interfaces and each rose Fe²⁺ ion sits slightly domed out of its porphyrin ring. Scrubbing the timeline raises oxygen partial pressure from 0 to 120 mmHg: once oxygen binds across the switch region, the salt bridges snap open, the dimers counter-rotate by 15° · R̄ against the grey T-state reference, the irons pull flat into their rings, and cyan O₂ dumbbells dock into all four pockets.',
  limitation:
    'Exact n = 4 Monod–Wyman–Changeux concerted equilibrium with four identical haem sites; it omits α/β chain inequivalence, Koshland–Némethy–Filmer hybrid intermediates, and explicit pH or CO₂ chemistry (represented here by varying L). In the MWC ensemble all four sites share equal average occupancy Y; the 3D scene docks the four O₂ molecules progressively by ⟨k⟩ = 4Y and staggers the six salt-bridge thresholds across R̄ so average occupancy and rupture state stay legible in a single frame. Subunit shells and Fe²⁺ doming are schematic structural geometry.',
  readouts(params, fraction = START_FRACTION) {
    const state = mwcFrameState(mwcParams(params), fraction)
    const bridges = intactSaltBridges(state.current.rFraction)
    return [
      {
        label: 'Oxygen saturation Y · myoglobin Y_Mb',
        value: `Hb ${(state.current.saturation * 100).toFixed(1)}% (${state.current.meanBound.toFixed(2)}/4 O₂) · Mb ${(state.current.myoglobin * 100).toFixed(1)}% at ${state.pO2.toFixed(0)} mmHg`,
      },
      {
        label: 'Relaxed state R̄ · dimer twist',
        value: `${(state.current.rFraction * 100).toFixed(1)}% R-state · ${state.current.dimerRotationDeg.toFixed(1)}° / 15.0° · ${bridges}/6 bridges`,
      },
      {
        label: 'Half-saturation P₅₀ · Hill slope n_H',
        value: `P₅₀ = ${state.p50.toFixed(1)} mmHg · n_H = ${state.hillAtP50.toFixed(2)} (L = ${formatL(state.L)})`,
      },
      {
        label: 'Lung-to-muscle delivery ΔY (100 → 20 mmHg)',
        value: `Hb ${(state.hbDelivery * 100).toFixed(1)}% vs Mb ${(state.mbDelivery * 100).toFixed(1)}% (${state.deliveryRatio.toFixed(1)}×)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = clamp(phase / TAU, 0, 1)
    const state = mwcFrameState(mwcParams(params), fraction)
    const rBar = state.current.rFraction
    const ySat = state.current.saturation

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Molecular C₂ vertical dyad axis and T-state dimer reference frame (GREY).
    lines.push({ points: [[0, -2.35, 0], [0, 2.35, 0]], color: GREY, opacity: 0.38 })
    points.push({ position: [0, -2.35, 0], color: GREY, size: 0.042 }, { position: [0, 2.35, 0], color: GREY, size: 0.042 })

    // Faint T-state dimer reference bars (R̄ = 0) so the 15° relative rotation reads immediately.
    const tAlpha1 = SUBUNITS_SPEC[0].baseCentre
    const tBeta1 = SUBUNITS_SPEC[1].baseCentre
    const tAlpha2 = SUBUNITS_SPEC[2].baseCentre
    const tBeta2 = SUBUNITS_SPEC[3].baseCentre
    lines.push({ points: [tAlpha1, tBeta1], color: GREY, opacity: 0.42 })
    lines.push({ points: [tAlpha2, tBeta2], color: GREY, opacity: 0.42 })

    // 15° quaternary rotation vernier arcs above α₁ and α₂ showing the full T → R counter-rotation.
    const arcSamples = 14
    const arc1Pts: Vec3[] = Array.from({ length: arcSamples + 1 }, (_, i) => dimerTransform([-1.22, 1.82, 0.72], -1, i / arcSamples))
    const arc2Pts: Vec3[] = Array.from({ length: arcSamples + 1 }, (_, i) => dimerTransform([1.22, 1.82, -0.72], 1, i / arcSamples))
    lines.push({ points: arc1Pts, color: GREY, opacity: 0.72 })
    lines.push({ points: arc2Pts, color: GREY, opacity: 0.72 })
    // Subtle central 2,3-BPG cavity ring in the horizontal xz plane around the y dyad.
    const bpgRadius = 0.68 - 0.16 * rBar
    const bpgRing: Vec3[] = Array.from({ length: 25 }, (_, i) => {
      const a = (TAU * i) / 24
      return [bpgRadius * Math.cos(a), -0.96, bpgRadius * Math.sin(a)]
    })
    lines.push({ points: bpgRing, color: GREY, opacity: 0.38 })

    // 2. Rigid intra-dimer α₁–β₁ and α₂–β₂ braces + vernier needles sweeping the 15° arcs.
    const cAlpha1 = dimerTransform(tAlpha1, -1, rBar)
    const cBeta1 = dimerTransform(tBeta1, -1, rBar)
    const cAlpha2 = dimerTransform(tAlpha2, 1, rBar)
    const cBeta2 = dimerTransform(tBeta2, 1, rBar)
    lines.push({ points: [cAlpha1, cBeta1], color: LIME, opacity: 0.88 })
    lines.push({ points: [cAlpha2, cBeta2], color: SKY, opacity: 0.88 })
    const needle1 = dimerTransform([-1.22, 1.82, 0.72], -1, rBar)
    const needle2 = dimerTransform([1.22, 1.82, -0.72], 1, rBar)
    lines.push({ points: [cAlpha1, needle1], color: LIME, opacity: 0.65 })
    lines.push({ points: [cAlpha2, needle2], color: SKY, opacity: 0.65 })
    points.push({ position: needle1, color: LIME, size: 0.048 }, { position: needle2, color: SKY, size: 0.048 })

    // 3. Four globin subunits, their F-helices, haem porphyrin rings, Fe²⁺ domes, and docking O₂ ligands.
    for (const subSpec of SUBUNITS_SPEC) {
      const centre = dimerTransform(subSpec.baseCentre, subSpec.dimer, rBar)
      const outward = dimerRotateDir(normalize(subSpec.baseCentre), subSpec.dimer, rBar)
      const { u, e1, e2 } = subunitFrame(outward)

      // Translucent globin shell + 3 crisp contour rings.
      surfaces.push(globinShell(centre, u, e1, e2, subSpec.color, 0.14))
      for (const ringMode of [0, 1, 2] as const) {
        const ring: Vec3[] = []
        const nRing = 24
        for (let k = 0; k <= nRing; k++) {
          const th = (TAU * k) / nRing
          const cs = Math.cos(th)
          const sn = Math.sin(th)
          const local: Vec3 =
            ringMode === 0
              ? [0, 0.68 * cs, 0.64 * sn]
              : ringMode === 1
                ? [0.62 * cs, 0.68 * sn, 0]
                : [0.62 * cs, 0, 0.64 * sn]
          ring.push([
            centre[0] + local[0] * u[0] + local[1] * e1[0] + local[2] * e2[0],
            centre[1] + local[0] * u[1] + local[1] * e1[1] + local[2] * e2[1],
            centre[2] + local[0] * u[2] + local[1] * e1[2] + local[2] * e2[2],
          ])
        }
        lines.push({ points: ring, color: subSpec.color, opacity: ringMode === 0 ? 0.62 : 0.34 })
      }

      // Proximal F-helix ribbon cradling the back of the haem pocket (shifts slightly as Fe pulls planar).
      const helixShift = 0.06 * rBar
      const fHelix: Vec3[] = Array.from({ length: 22 }, (_, k) => {
        const t = k / 21
        const th = 2.6 * TAU * t
        const ax = (t - 0.5) * 0.72
        const rad = 0.12
        const lU = 0.06 + helixShift + rad * Math.cos(th)
        const l1 = ax
        const l2 = rad * Math.sin(th)
        return [
          centre[0] + lU * u[0] + l1 * e1[0] + l2 * e2[0],
          centre[1] + lU * u[1] + l1 * e1[1] + l2 * e2[1],
          centre[2] + lU * u[2] + l1 * e1[2] + l2 * e2[2],
        ]
      })
      lines.push({ points: fHelix, color: subSpec.color, opacity: 0.9 })
      points.push({ position: centre, color: subSpec.color, size: 0.048 })

      // Planar octagonal haem porphyrin macrocycle nested in the outward pocket.
      const haemCentre = add(centre, scaleVec(u, 0.46))
      const haemRadius = 0.36
      const porphyrinVerts: Vec3[] = Array.from({ length: 8 }, (_, k) => {
        const a = (TAU * k) / 8 + Math.PI / 8
        return add(haemCentre, add(scaleVec(e1, haemRadius * Math.cos(a)), scaleVec(e2, haemRadius * Math.sin(a))))
      })
      surfaces.push({
        vertices: [haemCentre, ...porphyrinVerts],
        indices: porphyrinVerts.flatMap((_, k) => [0, 1 + k, 1 + ((k + 1) % 8)]),
        color: ROSE,
        opacity: 0.24,
      })
      lines.push({ points: [...porphyrinVerts, porphyrinVerts[0]], color: ROSE, opacity: 0.95 })

      // Central Fe²⁺ ion: domed 0.15 world units inward toward His-F8 in T-state, planar in R-state.
      const feDoming = 0.15 * (1 - rBar)
      const fePos = sub(haemCentre, scaleVec(u, feDoming))
      points.push({ position: fePos, color: ROSE, size: 0.082 })
      // Four pyrrole N–Fe coordination spokes (visibly conical when Fe is domed in T-state).
      for (const k of [0, 2, 4, 6]) {
        const pyrrole = add(
          haemCentre,
          add(scaleVec(e1, haemRadius * 0.72 * Math.cos((TAU * k) / 8)), scaleVec(e2, haemRadius * 0.72 * Math.sin((TAU * k) / 8))),
        )
        lines.push({ points: [pyrrole, fePos], color: ROSE, opacity: 0.74 })
      }
      // Proximal His-F8 strut linking the F-helix midpoint to Fe²⁺.
      lines.push({ points: [add(centre, scaleVec(u, 0.12 + helixShift)), fePos], color: subSpec.color, opacity: 0.85 })

      // Diatomic O₂ ligand docking proportionally to total expected occupancy ⟨k⟩ = 4Y.
      const dock = clamp(4 * ySat - subSpec.dockOrder, 0, 1)
      const dockDist = 0.88 * (1 - dock) + 0.15 * dock
      const oProx = add(haemCentre, scaleVec(u, dockDist))
      // Pauling bent geometry (~115° Fe–O–O angle) when docked, gently aligned with outward axis when approaching.
      const oDir = normalize(add(scaleVec(u, 0.42), scaleVec(e1, 0.91)))
      const oDist = add(oProx, scaleVec(oDir, 0.15))
      const oDockEdge = add(haemCentre, scaleVec(u, 0.92))

      // Docking guide line from haem to solvent halo.
      lines.push({ points: [haemCentre, oDockEdge], color: CYAN, opacity: 0.24 + 0.36 * dock })
      // Diatomic O=O bond and two oxygen spheres.
      lines.push({ points: [oProx, oDist], color: CYAN, opacity: 0.58 + 0.42 * dock })
      points.push(
        { position: oProx, color: CYAN, size: 0.056 + 0.024 * dock },
        { position: oDist, color: CYAN, size: 0.052 + 0.020 * dock },
      )
      // Highlighted Fe–O₂ coordination bond once ligand docks past halfway.
      if (dock > 0.35) {
        lines.push({ points: [fePos, oProx], color: CYAN, opacity: clamp((dock - 0.35) / 0.65, 0.25, 1) })
      }
    }

    // 4. Six inter-dimer Perutz salt-bridge struts (AMBER): intact in T-state, snapping open as R̄ rises.
    BRIDGE_ANCHORS.forEach((bridge, idx) => {
      const pA = dimerTransform(bridge.a, bridge.fromDimer, rBar)
      const pB = dimerTransform(bridge.b, bridge.toDimer, rBar)
      const threshold = BRIDGE_THRESHOLDS[idx]
      if (rBar < threshold) {
        lines.push({ points: [pA, pB], color: AMBER, opacity: 0.94 })
        points.push({ position: lerpVec(pA, pB, 0.5), color: AMBER, size: 0.056 })
      } else {
        const rupture = clamp((rBar - threshold) / (1 - threshold), 0, 1)
        const reach = 0.36 - 0.16 * rupture
        const stubA = lerpVec(pA, pB, reach)
        const stubB = lerpVec(pB, pA, reach)
        const stubOpacity = 0.78 - 0.38 * rupture
        lines.push({ points: [pA, stubA], color: AMBER, opacity: stubOpacity })
        lines.push({ points: [pB, stubB], color: AMBER, opacity: stubOpacity })
        points.push({ position: stubA, color: AMBER, size: 0.04 }, { position: stubB, color: AMBER, size: 0.04 })
      }
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'tetramer-lungs-r-state', kind: 'scene', fraction: 5 / 6, view: 'perspective' },
  { name: 'tetramer-muscle-t-state', kind: 'scene', fraction: 1 / 6, view: 'perspective' },
  { name: 'sigmoid-and-hill-plate', kind: 'plate', fraction: START_FRACTION },
]
