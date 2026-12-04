import { SupercoilingDiagram } from '../../../../components/lab/spatial/diagrams/supercoiling'
import type { SpatialStill } from '../graduate-studies'
import {
  RING_BASE_PAIRS, bucklingThreshold, energyUnitKT, frameAt, relaxedLinking, ribbonHalfWidth, ringRadiusNm, superhelicalDensity,
} from '../models/supercoiling'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialSurface, Vec3 } from '../types'

const LIME = '#bef264', VIOLET = '#b59aff', WHITE = '#eff8ff', AMBER = '#ffc46b', TEAL = '#7edecf', GREY = '#9199ae'

/** World units per relaxed-ring radius: the contour length is the same in every frame. */
export const WORLD_SCALE = 1.9
const RUNGS = 96
const TAU = 2 * Math.PI
const minus = (value: number, digits: number) => value.toFixed(digits).replace('-', '−')
const frameFor = (p: SpatialParams, fraction: number) => frameAt(p.deltaLk, p.stiffness, p.aspectCap, fraction)

export const lesson: SpatialLesson = {
  slug: 'supercoiling', blogSlug: 'a-twisted-loop-must-writhe', title: 'Twist, writhe and linking number', category: 'biology',
  description: 'Wring a closed elastic ribbon at fixed linking number and watch twist turn into writhe, with the rod energy choosing the plectoneme.',
  accent: LIME, diagram: SupercoilingDiagram, cameraDistance: 7.4, inspectionStart: 0.5,
  timelineLabel: 'Animation timeline · nodes n, from flat ring through the energy minimum to over-writhed',
  defaults: { deltaLk: -6, stiffness: 2, aspectCap: 30 },
  controls: [
    { key: 'deltaLk', label: 'Linking difference ΔLk', min: -6, max: 6, step: 1, unit: 'turns' },
    { key: 'stiffness', label: 'Twist-to-bend stiffness C/A', min: 0.5, max: 2.5, step: 0.01 },
    { key: 'aspectCap', label: 'Slenderness limit (loop length ÷ width)', min: 2, max: 30, step: 1 },
  ],
  presets: [
    { label: 'Relaxed ring, ΔLk = 0', params: { deltaLk: 0 } },
    { label: 'Below the buckling threshold', params: { deltaLk: -1, stiffness: 1.5 } },
    { label: 'Fat loop, aspect ≤ 4', params: { aspectCap: 4 } },
    { label: 'Positively supercoiled, ΔLk = +4', params: { deltaLk: 4 } },
  ],
  stops: [{ label: 'Flat ring, all twist', fraction: 0 }, { label: 'Energy minimum', fraction: 0.5 }, { label: 'Over-writhed', fraction: 1 }],
  legend: [
    { color: LIME, label: 'Ribbon edge 1' },
    { color: VIOLET, label: 'Ribbon edge 2' },
    { color: WHITE, label: 'Ribbon axis (the duplex centreline)' },
    { color: AMBER, label: 'Cross-rungs: twist' },
    { color: TEAL, label: 'Ribbon surface' },
    { color: GREY, label: 'Relaxed ring of the same length' },
  ],
  explanation: 'The ribbon is a closed loop of fixed length whose two edges are linked ΔLk times; it stands for the excess winding of a DNA ring over its relaxed state. Follow the amber rungs to read twist, and the white axis crossing over itself to read writhe. The timeline wrings the loop through n half-turns at fixed linking number, so every crossing the axis gains is paid for by rungs that unwind. The plate plots the elastic energy of each shape, and the Lab opens on its minimum.',
  limitation: 'A two-parameter family of smooth loops stands in for all shapes, so its minimum is an upper bound on the true elastic energy, not the equilibrium shape. The gentle onset just above the buckling threshold belongs to the family; a real ring is reported to jump. The rod is inextensible, isotropic and infinitely thin, with no electrostatics, thermal motion, sequence or strand separation. The ribbon shows only the excess ΔLk; real DNA adds about 100 relaxed turns per 1,050 bp. Ribbon width is a drawing choice.',
  readouts(p, fraction = 0.5) {
    const { state, landscape, linking } = frameFor(p, fraction)
    const unit = energyUnitKT(RING_BASE_PAIRS)
    const share = p.deltaLk === 0 ? '' : `, Wr/ΔLk = ${(landscape.writhe / -Math.abs(p.deltaLk)).toFixed(2)}`
    return [
      { label: 'Writhe and excess twist at this frame', value: `Wr ${minus(state.writhe, 3)} · ΔTw ${minus(state.twist, 3)}` },
      { label: 'Their sum, and the Gauss linking integral of the two edges', value: `${minus(state.writhe + state.twist, 3)} · edges link ${minus(linking, 3)}` },
      { label: `Elastic energy at this frame (flat ring ${landscape.flatEnergy.toFixed(2)} E₀)`, value: `${state.energy.toFixed(2)} E₀ = ${(state.energy * unit).toFixed(1)} kT, limbs ${(2 * state.sample.halfWidth * ringRadiusNm(RING_BASE_PAIRS)).toFixed(1)} nm apart` },
      { label: `Energy minimum of the whole run (σ = ${minus(superhelicalDensity(p.deltaLk, RING_BASE_PAIRS), 3)} on a 1,050 bp ring, Lk₀ = ${relaxedLinking(RING_BASE_PAIRS)})`, value: `${landscape.nodes === 0 ? 'flat ring, n = 0' : `n = ${landscape.nodes.toFixed(2)}${share}`}; ring buckles above |ΔLk| = ${bucklingThreshold(p.stiffness).toFixed(3)}` },
    ]
  },
  build(p, phase) {
    const { state } = frameFor(p, phase / TAU)
    const { sample, ribbon } = state
    const count = sample.count, half = ribbonHalfWidth(sample)
    const at = (i: number, offset: number): Vec3 => {
      const k = 3 * (i % count)
      return [WORLD_SCALE * (sample.position[k] + offset * ribbon.normal[k]), WORLD_SCALE * (sample.position[k + 1] + offset * ribbon.normal[k + 1]), WORLD_SCALE * (sample.position[k + 2] + offset * ribbon.normal[k + 2])]
    }
    const loop = (offset: number) => Array.from({ length: count + 1 }, (_, i) => at(i, offset))
    const surface: SpatialSurface = { vertices: [], indices: [], color: TEAL, opacity: 0.2 }
    for (let i = 0; i < count; i++) {
      surface.vertices.push(at(i, half), at(i, -half))
      const a = 2 * i, b = 2 * ((i + 1) % count)
      surface.indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
    // Rungs at equal steps of contour length.
    const arc = new Float64Array(count + 1)
    for (let i = 0; i < count; i++) arc[i + 1] = arc[i] + 0.5 * (sample.speed[i] + sample.speed[(i + 1) % count]) * sample.step
    const rungs: SpatialLine[] = []
    let cursor = 0
    for (let r = 0; r < RUNGS; r++) {
      const target = arc[count] * r / RUNGS
      while (arc[cursor + 1] < target) cursor++
      rungs.push({ points: [at(cursor, half), at(cursor, -half)], color: AMBER, opacity: 0.75 })
    }
    const circle: Vec3[] = Array.from({ length: 97 }, (_, i) => [WORLD_SCALE * Math.cos(TAU * i / 96), WORLD_SCALE * Math.sin(TAU * i / 96), 0])
    return {
      lines: [
        { points: circle, color: GREY, opacity: 0.3 },
        ...rungs,
        { points: loop(0), color: WHITE, opacity: 0.55 },
        { points: loop(half), color: LIME },
        { points: loop(-half), color: VIOLET },
      ],
      surfaces: [surface],
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'energy-minimum', kind: 'plate', fraction: 0.5 },
  { name: 'plectoneme', kind: 'scene', fraction: 0.5, view: 'perspective' },
  { name: 'below-threshold', kind: 'plate', params: { deltaLk: -1, stiffness: 1.5 }, fraction: 1 },
]
