import { BIOLOGY, ANATOMY } from './life'
import { COLLECTION_STUDIES } from './collections'
import { INSTRUMENTS } from './instruments'
import { ADDITIONAL_STUDIES } from './additional-studies'
import { ORNAMENTAL_STUDIES } from './ornamental-studies'
import { PATTERN_ATLAS_STUDIES } from './pattern-atlas'
import { ARTISTIC_NATURE } from './artistic-nature'
import { ARTISTIC_PAPER_INK } from './artistic-paper-ink'
import { HIGH_FIDELITY_PLATES } from './plates'
import { FAUNA_STUDIES } from './fauna'
import { SCIFI_PHYSICS_STUDIES } from './scifi-physics'
import { SCIFI_TECH_STUDIES } from './scifi-tech'
import { SCIFI_FORMS_STUDIES } from './scifi-forms'
import { SCIFI_COSMOS_STUDIES } from './scifi-cosmos'
import { SCIFI_QUANTUM_STUDIES } from './scifi-quantum'
import { SCIFI_CYBER_STUDIES } from './scifi-cyber'
import { SCIFI_HUD_STUDIES } from './scifi-hud'
import { SCIFI_COMPUTE_STUDIES } from './scifi-compute'
import { SCIFI_MATH_STUDIES } from './scifi-math'
import { SCIFI_ARCH_STUDIES } from './scifi-arch'
import { SCIFI_BIO_STUDIES } from './scifi-bio'
import { REAL_AEROSPACE_STUDIES } from './real-aerospace'
import { REAL_MECHA_STUDIES } from './real-mecha'
import { REAL_ENERGY_STUDIES } from './real-energy'
import { REAL_OPTICS_STUDIES } from './real-optics'
import { REAL_FAUNA_STUDIES } from './real-fauna'
import { REAL_ANATOMY_STUDIES } from './real-anatomy'
import { REAL_MATERIALS_STUDIES } from './real-materials'
import { REAL_ARCH_STUDIES } from './real-arch'
import { REAL_COMPUTE_STUDIES } from './real-compute'
import { REAL_MATH3D_STUDIES } from './real-math3d'
import { REAL_INSTRUMENTS_STUDIES } from './real-instruments'
import { REAL_HUD_STUDIES } from './real-hud'
import { STUDIO_VEHICLES_STUDIES } from './studio-vehicles'
import { STUDIO_OPTICS_ART_STUDIES } from './studio-optics-art'
import { STUDIO_MEGAFAUNA_STUDIES } from './studio-megafauna'
import { STUDIO_BOTANY_STUDIES } from './studio-botany'
import { STUDIO_SCIFI_WORLDS_STUDIES } from './studio-scifi-worlds'
import { STUDIO_ELECTRONICS_STUDIES } from './studio-electronics'
import { STUDIO_CHEMISTRY_STUDIES } from './studio-chemistry'
import { STUDIO_ARCHITECTURE_STUDIES } from './studio-architecture'
import { STUDIO_GADGETS_STUDIES } from './studio-weapons-relics'
import { STUDIO_FLUID_CHAOS_STUDIES } from './studio-fluid-chaos'
import { STUDIO_COSMOS2_STUDIES } from './studio-cosmos2'

import { createStudyRegistry } from './registry'
import { markPoints, parametersFor, type Study, type Point, type InkRole, type Mark, type Geometry } from './definition'
import { DASH_STYLES, FILL_TONES, STROKE_TIERS, validatePathMark } from './path'
export { parametersFor, moveTo, lineTo, cubicTo, closePath, pathPoints, markPoints } from './definition'
export type { Study, Point, InkRole, Mark, CircleMark, PathCommand, PathMark, Geometry, Parameter, StrokeTier, DashStyle, FillTone } from './definition'

const line = (points: readonly Point[], role: InkRole = 'ink', closed = false): Extract<Mark, { kind: 'line' }> => ({ kind: 'line', points, role, closed })
const circle = (center: Point, radius: number, role: InkRole = 'ink'): Extract<Mark, { kind: 'circle'; paint?: 'stroke' }> => ({ kind: 'circle', center, radius, role })
const axes = (): Mark[] => [line([[28, 120], [292, 120]], 'guide'), line([[32, 28], [32, 212]], 'guide')]
export function sampleCurve(fn: (x: number) => number, from: number, to: number, count = 256): Point[] {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || !Number.isInteger(count) || count < 2 || count > 4096) throw new Error('Invalid sampling domain')
  return Array.from({ length: count + 1 }, (_, index) => {
    const x = from + (to - from) * index / count
    const y = fn(x)
    if (!Number.isFinite(y)) throw new Error('Non-finite curve: split discontinuities before sampling')
    return [x, y] as const
  })
}

const DEFINITIONS: readonly Study[] = [
  {
    id: 'sine-wave', tags: ["trigonometry", "periodic", "signal-processing"], aliases: ["sinusoid", "sine"], title: 'Sine wave', category: 'Mathematics', provenance: 'math-derived',
    description: 'A periodic curve, sampled from its equation. Change amplitude or cycle count without changing its drawing language.',
    basis: 'y = A sin(kx), x ∈ [0, 2π]. 256 equal intervals; the maximum interpolation error is below 0.1 viewBox units over the supported parameters.',
    parameters: [{ key: 'amplitude', label: 'Amplitude', min: 0.2, max: 1, step: 0.1, initial: 0.8 }, { key: 'cycles', label: 'Cycles', min: 1, max: 4, step: 1, initial: 2 }],
    model: p => {
      const points = sampleCurve(x => p.amplitude * Math.sin(p.cycles * x), 0, Math.PI * 2).map(([x, y]) => [32 + x / (Math.PI * 2) * 256, 120 - y * 76] as const)
      // Accent is an exact subset of the same samples, never a redrawn approximation.
      return { marks: [...axes(), line(points), line(points.slice(8, 25), 'accent')] }
    },
  },
  {
    id: 'cartesian-parabola', tags: ["algebra", "quadratic", "curves"], aliases: ["quadratic curve"], title: 'Parabola', category: 'Mathematics', provenance: 'math-derived',
    description: 'A symmetric quadratic with a fixed origin. Its curvature changes; the vertex and axes remain exact.',
    basis: 'y = ax², x ∈ [−1, 1]. 128 equal intervals; maximum interpolation error below 0.01 viewBox units. Display axes use separate x/y scales.',
    parameters: [{ key: 'curvature', label: 'Curvature', min: 0.3, max: 1, step: 0.1, initial: 0.8 }],
    model: p => ({ marks: [line([[28, 200], [292, 200]], 'guide'), line([[160, 28], [160, 212]], 'guide'), line(sampleCurve(x => p.curvature * x * x, -1, 1, 128).map(([x, y]) => [160 + x * 124, 200 - y * 160])), circle([160, 200], 4, 'accent')] }),
  },
  {
    id: 'fourier-harmonics', tags: ["fourier", "harmonics", "signal-processing"], aliases: ["Fourier series", "square-wave approximation"], title: 'Fourier harmonics', category: 'Mathematics', provenance: 'math-derived',
    description: 'Odd harmonics approach a square wave. Overshoot is retained rather than smoothed away.',
    basis: 'y = (4/π) Σ sin((2n−1)x)/(2n−1), n = 1…N, x ∈ [0, 2π]. 512 intervals; N ≤ 5. This is a finite partial sum, not an exact square wave.',
    parameters: [{ key: 'terms', label: 'Odd harmonics', min: 1, max: 5, step: 1, initial: 3 }],
    model: p => {
      const points = sampleCurve(x => Array.from({ length: p.terms }, (_, i) => Math.sin((2 * i + 1) * x) / (2 * i + 1)).reduce((a, b) => a + b, 0) * 4 / Math.PI, 0, Math.PI * 2, 512).map(([x, y]) => [32 + x / (Math.PI * 2) * 256, 120 - y * 62] as const)
      return { marks: [...axes(), line(points), line(points.slice(80, 128), 'accent')] }
    },
  },
  {
    id: 'vector-field', tags: ["vector-calculus", "rotation", "fields"], aliases: ["rotational vector field"], title: 'Rotational field', category: 'Mathematics', provenance: 'math-derived',
    description: 'A rotation field drawn as a regular set of vectors. Direction and magnitude come from the same rule.',
    basis: 'F(x, y) = (−y, x), sampled on a 5 × 5 grid. Vector lengths use one common scale; the zero vector is a point.',
    parameters: [],
    model: () => {
      const marks: Mark[] = []
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        const start: Point = [160 + x * 40, 120 - y * 40]
        const end: Point = [start[0] - y * 7, start[1] - x * 7]
        const role = x === 1 && y === 1 ? 'accent' : 'ink'
        if (x === 0 && y === 0) { marks.push(circle(start, 2)); continue }
        const angle = Math.atan2(end[1] - start[1], end[0] - start[0])
        marks.push(line([start, end], role), line([[end[0] - 5 * Math.cos(angle - 0.5), end[1] - 5 * Math.sin(angle - 0.5)], end, [end[0] - 5 * Math.cos(angle + 0.5), end[1] - 5 * Math.sin(angle + 0.5)]], role))
      }
      return { marks }
    },
  },
  {
    id: 'binary-search-tree', tags: ["data-structures", "trees", "search"], aliases: ["BST", "binary tree"], title: 'Binary search tree', category: 'Algorithms', provenance: 'topology',
    description: 'Seven ordered keys and six parent-child edges. The highlighted path follows the search for a selected key.',
    basis: 'Balanced binary search tree over keys 1…7. Left descendants are smaller; right descendants are larger. Accent follows comparisons from root 4 to the selected key.',
    parameters: [{ key: 'target', label: 'Find key', min: 1, max: 7, step: 1, initial: 1 }],
    model: p => {
      const nodes: Record<number, Point> = { 4: [160, 42], 2: [92, 116], 6: [228, 116], 1: [48, 196], 3: [132, 196], 5: [188, 196], 7: [272, 196] }
      const edges = [[4, 2], [4, 6], [2, 1], [2, 3], [6, 5], [6, 7]]
      const visited = [4]
      if (p.target !== 4) { visited.push(p.target < 4 ? 2 : 6); if (p.target !== 2 && p.target !== 6) visited.push(p.target) }
      const marks: Mark[] = edges.map(([a, b]) => {
        const start = nodes[a], end = nodes[b], length = Math.hypot(end[0] - start[0], end[1] - start[1])
        const dx = (end[0] - start[0]) / length * 18, dy = (end[1] - start[1]) / length * 18
        const emphasis = visited.includes(a) && visited.includes(b)
        return { ...line([[start[0] + dx, start[1] + dy], [end[0] - dx, end[1] - dy]], emphasis ? 'accent' : 'ink'), emphasis }
      })
      for (const [key, center] of Object.entries(nodes)) {
        const emphasis = visited.includes(Number(key)), role = emphasis ? 'accent' : 'ink'
        marks.push({ ...circle(center, 18, role), emphasis }, { kind: 'text', at: center, text: key, role, emphasis })
      }
      return { marks }
    },
  },
  {
    id: 'prism-dispersion', tags: ["optics", "geometry", "illustrative"], aliases: ["prism", "dispersion illustration"], title: 'Prism study', category: 'Physics', provenance: 'illustrative',
    description: 'A triangular prism and a fan of emerging rays, kept as an illustrative geometric study.',
    basis: 'Illustrative geometry only. These rays are not computed with Snell’s law, wavelength-dependent refractive indices or a physical glass model.',
    parameters: [],
    model: () => ({ marks: [line([[154, 40], [76, 198], [240, 198]], 'ink', true), line([[37, 130], [154 + 86 * 90 / 158, 130]], 'ink'), line([[154 + 86 * 90 / 158, 130], [286, 104]], 'ink'), line([[154 + 86 * 90 / 158, 130], [286, 130]], 'accent'), line([[154 + 86 * 90 / 158, 130], [286, 156]], 'ink')] }),
  },
  {
    id: 'phase-space-orbit', tags: ["mechanics", "oscillation", "phase-space"], aliases: ["SHO", "simple harmonic oscillator"], title: 'Phase-space orbit', category: 'Physics', provenance: 'math-derived',
    description: 'An ideal harmonic oscillator in normalized position–momentum space. Pick a phase to inspect its state along a closed orbit.',
    basis: 'q = A cos θ, p = −A sin θ; normalized m = ω = 1, H = (q² + p²)/2 = A²/2. Equal axis scales; 256 straight segments approximate the orbit. No damping, forcing or time animation.',
    parameters: [{ key: 'amplitude', label: 'Orbit amplitude', min: 0.3, max: 1, step: 0.1, initial: 0.8 }, { key: 'phase', label: 'Phase (π/4)', min: 0, max: 7, step: 1, initial: 1 }],
    model: p => {
      const point = (theta: number): Point => [160 + 78 * p.amplitude * Math.cos(theta), 120 + 78 * p.amplitude * Math.sin(theta)]
      const theta = p.phase * Math.PI / 4
      return { marks: [line([[54, 120], [266, 120]], 'guide'), line([[160, 20], [160, 220]], 'guide'), line(Array.from({ length: 257 }, (_, i) => point(i * Math.PI / 128))), { ...circle(point(theta), 5, 'accent'), emphasis: true }, { kind: 'text', at: [280, 120], text: 'q', role: 'ink' }, { kind: 'text', at: [160, 16], text: 'p', role: 'ink' }] }
    },
  },
  {
    id: 'qam-constellation', tags: ["modulation", "radio-frequency", "signal-processing"], aliases: ["QAM", "RF constellation", "4 QAM", "16 QAM", "64 QAM"], title: 'QAM constellation', category: 'Electronics', provenance: 'math-derived',
    description: 'Ideal square constellation points with equal average symbol energy. Compare 4, 16 and 64 symbols without adding simulated noise.',
    basis: 'L = 2ᵇ levels per axis, M = L² symbols. I,Q ∈ {−L+1, −L+3, …, L−1}/√(2(L²−1)/3), so mean(I²+Q²) = 1. Equal axis scales. No channel, pulse shaping, decision regions or bit labelling.',
    parameters: [{ key: 'bits', label: 'Bits per axis', min: 1, max: 3, step: 1, initial: 2 }],
    model: p => {
      const levels = 2 ** p.bits, norm = Math.sqrt(2 * (levels ** 2 - 1) / 3)
      const marks: Mark[] = [line([[48, 120], [272, 120]], 'guide'), line([[160, 16], [160, 224]], 'guide')]
      for (let i = 0; i < levels; i++) for (let q = 0; q < levels; q++) marks.push(circle([160 + 76 * (2 * i - levels + 1) / norm, 120 - 76 * (2 * q - levels + 1) / norm], 3.5))
      marks.push({ kind: 'text', at: [286, 120], text: 'I', role: 'ink' }, { kind: 'text', at: [160, 12], text: 'Q', role: 'ink' })
      return { marks }
    },
  },
  {
    id: 'state-machine', tags: ["automata", "state-machines", "graphs"], aliases: ["FSM", "DFA", "deterministic finite automaton"], title: 'Finite state machine', category: 'Algorithms', provenance: 'topology',
    description: 'A three-state deterministic automaton. Inspect its active state while keeping every transition and accepting-state ring intact.',
    basis: 'States {0,1,2}, alphabet {next}, δ(s,next) = (s+1) mod 3. Initial state 0, accepting state 2 (double ring). The control selects a state; it does not run a simulation.',
    parameters: [{ key: 'state', label: 'Active state', min: 0, max: 2, step: 1, initial: 0 }],
    model: p => {
      const nodes: Point[] = [[160, 46], [72, 190], [248, 190]], marks: Mark[] = []
      const arrow = (start: Point, end: Point) => {
        const a = Math.atan2(end[1] - start[1], end[0] - start[0])
        marks.push(line([start, end]), line([[end[0] - 7 * Math.cos(a - 0.5), end[1] - 7 * Math.sin(a - 0.5)], end, [end[0] - 7 * Math.cos(a + 0.5), end[1] - 7 * Math.sin(a + 0.5)]]))
      }
      arrow([160, 10], [160, 22])
      nodes.forEach((start, i) => {
        const end = nodes[(i + 1) % 3], length = Math.hypot(end[0] - start[0], end[1] - start[1]), dx = (end[0] - start[0]) / length * 24, dy = (end[1] - start[1]) / length * 24
        arrow([start[0] + dx, start[1] + dy], [end[0] - dx, end[1] - dy])
      })
      for (const at of ([[98, 110], [160, 174], [222, 110]] as Point[])) marks.push({ kind: 'text', at, text: 'next', role: 'ink' })
      nodes.forEach((center, state) => {
        const emphasis = state === p.state, role = emphasis ? 'accent' : 'ink'
        marks.push({ ...circle(center, 24, role), emphasis }, { kind: 'text', at: center, text: String(state), role, emphasis })
        if (state === 2) marks.push({ ...circle(center, 14, role), emphasis })
      })
      return { marks }
    },
  },
  ...ADDITIONAL_STUDIES,
  ...ORNAMENTAL_STUDIES,
  ...PATTERN_ATLAS_STUDIES,
  ...ARTISTIC_NATURE,
  ...ARTISTIC_PAPER_INK,
  ...INSTRUMENTS,
  ...COLLECTION_STUDIES,
  ...BIOLOGY,
  ...ANATOMY,
  ...HIGH_FIDELITY_PLATES,
  ...FAUNA_STUDIES,
  ...SCIFI_PHYSICS_STUDIES,
  ...SCIFI_TECH_STUDIES,
  ...SCIFI_FORMS_STUDIES,
  ...SCIFI_COSMOS_STUDIES,
  ...SCIFI_QUANTUM_STUDIES,
  ...SCIFI_CYBER_STUDIES,
  ...SCIFI_HUD_STUDIES,
  ...SCIFI_COMPUTE_STUDIES,
  ...SCIFI_MATH_STUDIES,
  ...SCIFI_ARCH_STUDIES,
  ...SCIFI_BIO_STUDIES,
  ...REAL_AEROSPACE_STUDIES,
  ...REAL_MECHA_STUDIES,
  ...REAL_ENERGY_STUDIES,
  ...REAL_OPTICS_STUDIES,
  ...REAL_FAUNA_STUDIES,
  ...REAL_ANATOMY_STUDIES,
  ...REAL_MATERIALS_STUDIES,
  ...REAL_ARCH_STUDIES,
  ...REAL_COMPUTE_STUDIES,
  ...REAL_MATH3D_STUDIES,
  ...REAL_INSTRUMENTS_STUDIES,
  ...REAL_HUD_STUDIES,
  ...STUDIO_VEHICLES_STUDIES,
  ...STUDIO_OPTICS_ART_STUDIES,
  ...STUDIO_MEGAFAUNA_STUDIES,
  ...STUDIO_BOTANY_STUDIES,
  ...STUDIO_SCIFI_WORLDS_STUDIES,
  ...STUDIO_ELECTRONICS_STUDIES,
  ...STUDIO_CHEMISTRY_STUDIES,
  ...STUDIO_ARCHITECTURE_STUDIES,
  ...STUDIO_GADGETS_STUDIES,
  ...STUDIO_FLUID_CHAOS_STUDIES,
  ...STUDIO_COSMOS2_STUDIES,
]

export const STUDY_REGISTRY = createStudyRegistry(DEFINITIONS)
export const STUDIES = STUDY_REGISTRY.studies

const DEFAULT_GEOMETRY_CACHE = new WeakMap<Study, Geometry>()

function isDefaultValues(study: Study, values: Readonly<Record<string, number>>): boolean {
  const keys = Object.keys(values)
  if (keys.length === 0) return true
  if (keys.length > study.parameters.length) return false
  for (const key of keys) {
    const param = study.parameters.find((p) => p.key === key)
    if (!param || values[key] !== param.initial) return false
  }
  return true
}

export function geometryFor(study: Study, values: Readonly<Record<string, number>> = {}): Geometry {
  const useCache = isDefaultValues(study, values)
  if (useCache) {
    const cached = DEFAULT_GEOMETRY_CACHE.get(study)
    if (cached) return cached
  }
  const geometry = study.model(parametersFor(study, values))
  for (const mark of geometry.marks) {
    if (mark.kind === 'path') {
      validatePathMark(mark)
    } else {
      if (mark.kind === 'circle' && mark.paint === 'fill') {
        if (mark.stroke !== undefined || mark.emphasis !== undefined || mark.dash !== undefined) throw new Error('Invalid circle paint')
        if (mark.tone !== undefined && !(FILL_TONES as readonly string[]).includes(mark.tone)) throw new Error('Invalid fill tone')
      } else {
        if (mark.kind === 'circle' && ((mark.paint !== undefined && mark.paint !== 'stroke') || mark.tone !== undefined)) throw new Error('Invalid circle paint')
        if (mark.stroke !== undefined && !(STROKE_TIERS as readonly string[]).includes(mark.stroke)) throw new Error('Invalid stroke tier')
        if (mark.dash !== undefined && !(DASH_STYLES as readonly string[]).includes(mark.dash)) throw new Error('Invalid dash style')
      }
    }
    const points = markPoints(mark)
    for (const [x, y] of points) if (!Number.isFinite(x) || !Number.isFinite(y) || x < 8 || x > 312 || y < 8 || y > 232) throw new Error('Geometry exceeds the drawing bounds')
    if (mark.kind === 'circle' && (!Number.isFinite(mark.radius) || mark.radius <= 0 || mark.center[0] - mark.radius < 8 || mark.center[0] + mark.radius > 312 || mark.center[1] - mark.radius < 8 || mark.center[1] + mark.radius > 232)) throw new Error('Circle exceeds the drawing bounds')
  }
  if (useCache) DEFAULT_GEOMETRY_CACHE.set(study, geometry)
  return geometry
}
