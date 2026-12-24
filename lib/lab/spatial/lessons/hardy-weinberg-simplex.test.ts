import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HardyWeinbergSimplexDiagram } from '../../../../components/lab/spatial/diagrams/hardy-weinberg-simplex'
import {
  GENERATIONS, fixed, hardyWeinbergState, hwMeanFitness, meanFitnessAt,
  recessiveLethalGenerations, recessiveLethalQ,
} from '../models/hardy-weinberg-simplex'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './hardy-weinberg-simplex'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
// Corner cases: extreme p₀ with negative and positive F₀, maximal selection on both homozygotes.
states.push(
  { s2: 1, s1: 0.8, p0: 0.05, f0: -0.4 },
  { s2: 1, s1: 0.8, p0: 0.95, f0: 0.6 },
  { s2: 0, s1: 0.8, p0: 0.5, f0: 0.6 },
  { s2: 1, s1: 0, p0: 0.05, f0: 0 },
)

const fractions = [0, 0.025, 0.1, START, 0.5, 0.75, 1]

const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Hardy–Weinberg simplex mathematical model', () => {
  it('snaps off-equilibrium populations vertically onto the HW parabola in 1 step under neutral mating', () => {
    const state = hardyWeinbergState({ s2: 0, s1: 0, p0: 0.5, f0: -0.3 }, 1)
    const [g0, g1, g40] = [state.trajectory[0], state.trajectory[1], state.trajectory[GENERATIONS]]

    // Generation 0 starts off the parabola with excess heterozygotes.
    expect(g0.onParabola).toBe(false)
    expect(g0.D).toBeCloseTo(0.175, 12)
    expect(g0.H).toBeCloseTo(0.65, 12)
    expect(g0.R).toBeCloseTo(0.175, 12)
    expect(g0.p).toBeCloseTo(0.5, 12)

    // Generation 1 snaps directly onto H = 2pq without changing p or q.
    expect(g1.onParabola).toBe(true)
    expect(g1.p).toBeCloseTo(0.5, 12)
    expect(g1.q).toBeCloseTo(0.5, 12)
    expect(g1.D).toBeCloseTo(0.25, 12)
    expect(g1.H).toBeCloseTo(0.5, 12)
    expect(g1.R).toBeCloseTo(0.25, 12)

    // Remains fixed for all 40 generations.
    expect(g40.p).toBeCloseTo(0.5, 12)
    expect(g40.H).toBeCloseTo(0.5, 12)
    expect(g40.meanFitness).toBeCloseTo(1, 12)
  })

  it('matches the exact algebraic 1/t decay for a recessive lethal (s₁ = 0, s₂ = 1)', () => {
    const state = hardyWeinbergState({ s2: 1, s1: 0, p0: 0.5, f0: 0 }, 1)
    for (let t = 0; t <= GENERATIONS; t++) {
      expect(state.trajectory[t].q).toBeCloseTo(recessiveLethalQ(0.5, t), 12)
    }
    expect(state.trajectory[GENERATIONS].q).toBeCloseTo(1 / 42, 12)
    // Independent check: dropping from q = 0.5 to q = 0.01 takes exactly 98 generations.
    expect(recessiveLethalGenerations(0.5, 0.01)).toBeCloseTo(98, 12)
    // At generation 40, heterozygote carriers outnumber lethal aa homozygotes by 2p/q = 82×.
    const g40 = state.trajectory[40]
    expect(g40.H / g40.R).toBeCloseTo(82, 10)
  })

  it('converges to the exact balancing-selection equilibrium q* = s₁ / (s₁ + s₂) with non-decreasing w̄ on HW', () => {
    const state = hardyWeinbergState({ s2: 0.8, s1: 0.15, p0: 0.3, f0: -0.25 }, 1)
    const expectedQStar = 0.15 / (0.15 + 0.8)
    const expectedWStar = 1 - (0.15 * 0.8) / (0.15 + 0.8)

    expect(state.equilibrium.regime).toBe('balancing')
    expect(state.equilibrium.qStar).toBeCloseTo(expectedQStar, 12)
    expect(state.equilibrium.wStar).toBeCloseTo(expectedWStar, 12)
    expect(fixed(state.equilibrium.qStar, 4)).toBe('0.1579')
    expect(fixed(state.equilibrium.wStar, 4)).toBe('0.8737')

    // Once on the HW parabola (t ≥ 1), mean fitness never decreases (Wright's adaptive topography).
    for (let t = 1; t < GENERATIONS; t++) {
      expect(state.trajectory[t + 1].meanFitness).toBeGreaterThanOrEqual(state.trajectory[t].meanFitness - 1e-12)
    }
    // By generation 40 it is within 0.0003 of the asymptotic equilibrium crest.
    expect(state.trajectory[GENERATIONS].q).toBeCloseTo(expectedQStar, 3)
    expect(hwMeanFitness(state.equilibrium.pStar, 0.15, 0.8)).toBeCloseTo(expectedWStar, 12)
  })

  it('keeps D + H + R = 1, all shares non-negative and p₀ exact even when F₀ hits the simplex edge', () => {
    for (const p0 of [0.05, 0.15, 0.5, 0.85, 0.95]) {
      for (const f0 of [-0.4, -0.25, 0, 0.3, 0.6]) {
        const state = hardyWeinbergState({ s2: 0.8, s1: 0.15, p0, f0 }, 0)
        const g0 = state.trajectory[0]
        expect(g0.D).toBeGreaterThanOrEqual(-1e-12)
        expect(g0.H).toBeGreaterThanOrEqual(-1e-12)
        expect(g0.R).toBeGreaterThanOrEqual(-1e-12)
        expect(g0.D + g0.H + g0.R).toBeCloseTo(1, 12)
        expect(g0.D + 0.5 * g0.H).toBeCloseTo(p0, 12)
        expect(g0.meanFitness).toBeCloseTo(meanFitnessAt(g0.D, g0.H, g0.R, 0.15, 0.8), 12)
      }
    }
  })
})

describe('Hardy–Weinberg simplex lesson contract', () => {
  it('defines valid metadata, controls, presets, stops, timeline label and stills', () => {
    expect(lesson.slug).toBe('hardy-weinberg-simplex')
    expect(lesson.blogSlug).toBe('why-recessive-genes-never-disappear-on-their-own')
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#34d399')
    expect(lesson.diagram).toBe(HardyWeinbergSimplexDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.controls.length).toBe(4)
    expect(lesson.presets.length).toBe(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)

    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    // First slider at max changes both readouts and build(atMax, 2π).
    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

    // Stills contract: 2 scene + 1 plate.
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
  })

  it('builds finite 3D geometry inside ±3 world units using only legend colours', () => {
    const legendColors = new Set(lesson.legend.map(entry => entry.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(80)
        let maxAbs = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxAbs = Infinity
          maxAbs = Math.max(maxAbs, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT)
        const used = new Set([
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ])
        for (const color of used) expect(legendColors.has(color)).toBe(true)
      }
    }

    // Entry frame uses every legend colour.
    const entry = lesson.build(lesson.defaults, START * TAU)
    const entryColors = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(entryColors.has(item.color)).toBe(true)
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)),
    )
  })

  it('renders exact worked readouts and accessible plate SVG across all presets', () => {
    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('Generation 8 of 40')
    expect(entryText).toContain('q* = 0.1579')
    expect(entryText).toContain('w̄* = 0.8737')

    const neutralText = text(presets[1], 1)
    expect(neutralText).toContain('p = 0.3000, q = 0.7000')
    expect(neutralText).toContain('w̄ = 1.0000')

    const lethalText = text(presets[2], 1)
    expect(lethalText).toContain('q = 0.0238')
    expect(lethalText).toContain('82.00 carriers per aa')

    const snapGen0 = text(presets[3], 0)
    expect(snapGen0).toContain('D 0.1750, H 0.6500, R 0.1750')
    const snapGen1 = text(presets[3], 0.025)
    expect(snapGen1).toContain('D 0.2500, H 0.5000, R 0.2500')

    for (const params of states) {
      for (const fraction of [0, 0.025, START, 1]) {
        const svg = renderToStaticMarkup(createElement(HardyWeinbergSimplexDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
      }
    }
  })
})
