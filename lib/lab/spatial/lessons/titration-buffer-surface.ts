import { TitrationBufferSurfaceDiagram } from '../../../../components/lab/spatial/diagrams/titration-buffer-surface'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  PKA_MAX, PKA_MIN, VA_ML, VB_MAX_ML, fixed, formatBeta, phAtVolume, titrationState, titrationVolumeGrid,
  type TitrationInput,
} from '../models/titration-buffer-surface'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const WHITE = '#eff8ff'
const AMBER = '#f59e0b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const LIME = '#bef264'

export const STAGE_LIMIT = 2.95
/** Opening paused frame: right at the equivalence point (25.00 mL) where β collapses and the cliff sits. */
export const START = 0.5

/** Non-uniform V_b grid for the 3D surface mesh (26 points -> 25 intervals, crisp around 25 mL). */
const SURFACE_VB: readonly number[] = [
  0, 2, 5, 8, 11, 14, 17, 20, 22, 23.5, 24.3, 24.75, 24.95, 25, 25.05, 25.25, 25.7, 26.5, 28, 30, 33, 36, 40, 44, 47, 50,
]
const SURFACE_PKA: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const ACTIVE_VB: readonly number[] = titrationVolumeGrid(88)

/**
 * Map (V_b in [0, 50], pH in [0, 14], pK_a in [1, 10]) to world (X, Y, Z) within ±2.2 × ±1.75 × ±1.8.
 * Strongest acids (pK_a = 1) sit in the foreground (+Z) so the tall equivalence cliff faces the camera
 * and the higher-pK_a curves rise behind it without self-occlusion.
 */
export function toWorld(vbMl: number, ph: number, pka: number): Vec3 {
  const x = -2.2 + (4.4 * vbMl) / VB_MAX_ML
  const y = -1.75 + (3.5 * ph) / 14
  const z = 1.8 - (3.6 * (pka - PKA_MIN)) / (PKA_MAX - PKA_MIN)
  return [x, y, z]
}

const inputOf = (params: SpatialParams): TitrationInput => ({
  pka: params.pka,
  conc: params.conc,
  dropMl: params.dropMl,
})

export const lesson: SpatialLesson = {
  slug: 'titration-buffer-surface',
  blogSlug: 'why-one-extra-drop-flips-a-titration-by-six-ph-units',
  title: 'Acid–base titration and buffer cliff',
  category: 'chemistry',
  description: 'Sweep NaOH across 25 mL of weak acid and watch the 3D (pKₐ, Vb, pH) surface flatten into a buffer plateau before collapsing into a vertical equivalence cliff.',
  accent: AMBER,
  diagram: TitrationBufferSurfaceDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · added strong base volume Vb (0 to 50 mL; equivalence at 25.00 mL)',
  defaults: { pka: 4.76, conc: 0.1, dropMl: 0.05 },
  controls: [
    { key: 'pka', label: 'Acid strength pKₐ', min: 1, max: 10, step: 0.01 },
    { key: 'conc', label: 'Concentration C', min: 0.01, max: 0.5, step: 0.01, unit: ' M' },
    { key: 'dropMl', label: 'Drop volume ΔV', min: 0.02, max: 0.2, step: 0.01, unit: ' mL' },
  ],
  presets: [
    { label: 'Acetic acid (pKa 4.76)', params: { pka: 4.76, conc: 0.1, dropMl: 0.05 } },
    { label: 'Strong acid (HCl-like, pKa 1.0)', params: { pka: 1, conc: 0.1, dropMl: 0.05 } },
    { label: 'Formic acid (pKa 3.75)', params: { pka: 3.75, conc: 0.1, dropMl: 0.05 } },
    { label: 'Hydrocyanic acid (pKa 9.21)', params: { pka: 9.21, conc: 0.1, dropMl: 0.05 } },
  ],
  stops: [
    { label: 'Start (0 mL)', fraction: 0 },
    { label: 'Half-equivalence (pH = pKa)', fraction: 0.25 },
    { label: 'One drop before (24.95 mL)', fraction: 0.499 },
    { label: 'Equivalence (25.00 mL)', fraction: START },
    { label: 'One drop after (25.05 mL)', fraction: 0.501 },
  ],
  legend: [
    { color: BLUE, label: 'Exact charge-balance surface pH(pKₐ, Vb) across pKₐ 1 to 10' },
    { color: WHITE, label: 'Axis box, neutral pH = 7 reference plane, and equivalence plane Vb = 25 mL' },
    { color: AMBER, label: 'Active acid titration curve pH(Vb) at the selected pKₐ' },
    { color: CYAN, label: 'Buffer plateau (pH within pKₐ ± 1) and half-equivalence midpoint (12.50 mL)' },
    { color: ROSE, label: 'Equivalence ridge across all pKₐ and the ±ΔV drop-jump bracket at 25 mL' },
    { color: LIME, label: 'Current burette volume Vb and live pH readout marker' },
  ],
  explanation: 'Titrate 25.00 mL of monoprotic acid HA with equimolar NaOH and every drop obeys exact electroneutrality: [H⁺] + [Na⁺] = [OH⁻] + [A⁻]. Halfway to equivalence (12.50 mL), half the acid has turned into its conjugate base A⁻, so α_HA = α_A⁻ = 0.50 and the Van Slyke buffer capacity β hits its peak (38.42 mM for 0.10 M acetic acid): added OH⁻ is quietly absorbed by HA and pH barely budges. As Vb approaches 25.00 mL, the remaining reservoir of HA runs out and β collapses by more than a thousand-fold (to 24.70 µM for acetic acid, or 0.56 µM for pKₐ 1.0). With no buffer left, a single 0.05 mL drop on either side of equivalence swings pH across a sheer vertical cliff — 2.54 units for acetic acid, 5.82 units for pKₐ 1.0 (6.00 units for an ideal strong acid), and just 0.05 units for very weak HCN (pKₐ 9.21).',
  limitation: 'Uses ideal activities (activity coefficients γ = 1) in water at 25 °C with K_w = 1.0 × 10⁻¹⁴, ignoring ionic-strength Debye–Hückel shifts (typically 0.05–0.15 pH units at 0.10–0.50 M) and dissolved atmospheric CO₂, which gently rounds off the alkaline edge of real titrations. Only monoprotic acids with equimolar titrant C_b = C_a are modelled here; polyprotic acids such as phosphoric or carbonic acid produce stepped multi-cliff curves.',
  readouts(params, fraction = START) {
    const s = titrationState(inputOf(params), fraction)
    const { dropMl } = s.input
    return [
      {
        label: 'Current volume Vb & exact pH',
        value: `Vb = ${fixed(s.current.vbMl, 2)} mL, pH = ${fixed(s.current.ph, 2)} (slope ${fixed(s.current.slopePerMl, 2)} pH/mL)`,
      },
      {
        label: `Cliff across ±${fixed(dropMl, 2)} mL (1 drop each side)`,
        value: `ΔpH = ${fixed(s.cliffJumpPh, 2)} (${fixed(s.preDrop.ph, 2)} → ${fixed(s.postDrop.ph, 2)}, pH_eq ${fixed(s.equivalence.ph, 2)})`,
      },
      {
        label: 'Van Slyke buffer capacity β',
        value: `now ${formatBeta(s.current.beta)} (half-eq ${formatBeta(s.halfEq.beta)}, eq ${formatBeta(s.equivalence.beta)})`,
      },
      {
        label: 'Speciation fractions α_HA & α_A⁻',
        value: `α_HA = ${fixed(s.current.alphaHA, 3)}, α_A⁻ = ${fixed(s.current.alphaA, 3)} (pH_½ ${fixed(s.halfEq.ph, 2)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const s = titrationState(inputOf(params), fraction)
    const { pka, conc, dropMl } = s.input
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Smooth 3D titration surface pH(pK_a, V_b) across pK_a ∈ [1, 10] and V_b ∈ [0, 50].
    const vertices: Vec3[] = []
    const indices: number[] = []
    const nVb = SURFACE_VB.length
    const nPka = SURFACE_PKA.length
    for (let j = 0; j < nPka; j++) {
      const pk = SURFACE_PKA[j]
      for (let i = 0; i < nVb; i++) {
        const vb = SURFACE_VB[i]
        vertices.push(toWorld(vb, phAtVolume(pk, conc, vb), pk))
      }
    }
    for (let j = 0; j < nPka - 1; j++) {
      for (let i = 0; i < nVb - 1; i++) {
        const a = j * nVb + i
        indices.push(a, a + 1, a + nVb, a + 1, a + nVb + 1, a + nVb)
      }
    }
    surfaces.push({ vertices, indices, color: BLUE, opacity: 0.22 })

    // Faint iso-pK_a and iso-V_b grid curves on the surface.
    for (let j = 0; j < nPka; j++) {
      const pk = SURFACE_PKA[j]
      lines.push({
        points: SURFACE_VB.map(vb => toWorld(vb, phAtVolume(pk, conc, vb), pk)),
        color: BLUE,
        opacity: j === 0 || j === nPka - 1 ? 0.55 : 0.25,
      })
    }
    for (const vb of [0, 12.5, 37.5, 50]) {
      lines.push({
        points: SURFACE_PKA.map(pk => toWorld(vb, phAtVolume(pk, conc, vb), pk)),
        color: BLUE,
        opacity: 0.28,
      })
    }

    // 2. Reference frame: floor perimeter (pH = 0), neutral pH = 7 ring, vertical pH axis, equivalence frame.
    const floorBox: Vec3[] = [
      toWorld(0, 0, PKA_MIN),
      toWorld(VB_MAX_ML, 0, PKA_MIN),
      toWorld(VB_MAX_ML, 0, PKA_MAX),
      toWorld(0, 0, PKA_MAX),
      toWorld(0, 0, PKA_MIN),
    ]
    const neutralRing: Vec3[] = [
      toWorld(0, 7, PKA_MIN),
      toWorld(VB_MAX_ML, 7, PKA_MIN),
      toWorld(VB_MAX_ML, 7, PKA_MAX),
      toWorld(0, 7, PKA_MAX),
      toWorld(0, 7, PKA_MIN),
    ]
    const eqPlaneFrame: Vec3[] = [
      toWorld(VA_ML, 0, PKA_MIN),
      toWorld(VA_ML, 14, PKA_MIN),
      toWorld(VA_ML, 14, PKA_MAX),
      toWorld(VA_ML, 0, PKA_MAX),
      toWorld(VA_ML, 0, PKA_MIN),
    ]
    lines.push(
      { points: floorBox, color: WHITE, opacity: 0.35 },
      { points: neutralRing, color: WHITE, opacity: 0.24 },
      { points: eqPlaneFrame, color: WHITE, opacity: 0.24 },
      { points: [toWorld(0, 0, PKA_MIN), toWorld(0, 14, PKA_MIN)], color: WHITE, opacity: 0.55 },
      { points: [toWorld(0, 0, PKA_MAX), toWorld(0, 14, PKA_MAX)], color: WHITE, opacity: 0.35 },
    )

    // 3. Active acid titration curve (amber) + its floor shadow.
    const activePts = ACTIVE_VB.map(vb => ({ vb, ph: phAtVolume(pka, conc, vb) }))
    lines.push(
      { points: activePts.map(p => toWorld(p.vb, p.ph, pka)), color: AMBER, opacity: 1 },
      { points: [toWorld(0, 0, pka), toWorld(VB_MAX_ML, 0, pka)], color: AMBER, opacity: 0.32 },
    )

    // 4. Buffer plateau band (cyan): segment of the active curve with |pH − pK_a| ≤ 1, plus half-eq marker.
    const bufferSegment = activePts
      .filter(p => p.vb <= VA_ML && Math.abs(p.ph - pka) <= 1.0)
      .map(p => toWorld(p.vb, p.ph, pka))
    if (bufferSegment.length >= 2) {
      // Slight vertical offset (+0.03 in Y) so the cyan buffer highlight sits cleanly atop the amber line.
      lines.push({
        points: bufferSegment.map(([x, y, z]) => [x, y + 0.03, z] as Vec3),
        color: CYAN,
        opacity: 1,
      })
    }
    // Horizontal cyan pK_a guide from V_b = 0 to half-equivalence (12.5 mL) and drop-line to floor.
    const halfPos = toWorld(VA_ML / 2, s.halfEq.ph, pka)
    lines.push(
      { points: [toWorld(0, s.halfEq.ph, pka), halfPos], color: CYAN, opacity: 0.72 },
      { points: [toWorld(VA_ML / 2, 0, pka), halfPos], color: CYAN, opacity: 0.55 },
    )
    points.push({ position: halfPos, color: CYAN, size: 0.06 })

    // 5. Equivalence ridge across all pK_a (rose) + the ±ΔV drop-jump bracket on the active curve.
    const eqRidge: Vec3[] = Array.from({ length: 37 }, (_, k) => {
      const pk = PKA_MIN + ((PKA_MAX - PKA_MIN) * k) / 36
      return toWorld(VA_ML, phAtVolume(pk, conc, VA_ML), pk)
    })
    const prePos = toWorld(VA_ML - dropMl, s.preDrop.ph, pka)
    const eqPos = toWorld(VA_ML, s.equivalence.ph, pka)
    const postPos = toWorld(VA_ML + dropMl, s.postDrop.ph, pka)
    lines.push(
      { points: eqRidge, color: ROSE, opacity: 0.9 },
      // Vertical rose cliff bar offset slightly in +X so the jump height reads unmistakably.
      { points: [[eqPos[0] + 0.08, prePos[1], eqPos[2]], [eqPos[0] + 0.08, postPos[1], eqPos[2]]], color: ROSE, opacity: 1 },
      { points: [prePos, [eqPos[0] + 0.08, prePos[1], eqPos[2]]], color: ROSE, opacity: 0.8 },
      { points: [postPos, [eqPos[0] + 0.08, postPos[1], eqPos[2]]], color: ROSE, opacity: 0.8 },
    )
    points.push(
      { position: prePos, color: ROSE, size: 0.045 },
      { position: eqPos, color: ROSE, size: 0.058 },
      { position: postPos, color: ROSE, size: 0.045 },
    )

    // 6. Live burette volume marker (lime) + drop-line to floor + horizontal projection to pH axis.
    const curPos = toWorld(s.current.vbMl, s.current.ph, pka)
    lines.push(
      { points: [toWorld(s.current.vbMl, 0, pka), curPos], color: LIME, opacity: 0.85 },
      { points: [toWorld(0, s.current.ph, pka), curPos], color: LIME, opacity: 0.6 },
    )
    points.push(
      { position: curPos, color: LIME, size: 0.08 },
      { position: toWorld(s.current.vbMl, 0, pka), color: LIME, size: 0.042 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'acetic-buffer-and-cliff', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'strong-acid-six-unit-cliff', kind: 'scene', params: { pka: 1, conc: 0.1, dropMl: 0.05 }, fraction: START, view: 'perspective' },
  { name: 'titration-speciation-plate', kind: 'plate', fraction: START },
]
