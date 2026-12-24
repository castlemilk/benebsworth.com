import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LaplaceHarmonicMembraneDiagram } from '../../../../components/lab/spatial/diagrams/laplace-harmonic-membrane'
import {
  MEAN_TEMP,
  circleMean,
  fixed,
  harmonicCartesian,
  harmonicValue,
  laplaceState,
  poissonIntegral,
  probeRadiusFor,
} from '../models/laplace-harmonic-membrane'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './laplace-harmonic-membrane'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { n: 2, an: 1.2, a1: 1.0 },
  { n: 10, an: 1.2, a1: 1.0 },
  { n: 3, an: 0.6, a1: 0.25 },
  { n: 7, an: 0.9, a1: 0 },
)

const fractions = [0, 0.25, START, 0.75, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const stateOf = (params: SpatialParams, fraction: number) =>
  laplaceState({ n: params.n, an: params.an, a1: params.a1 }, fraction)
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe("Laplace's equation and the maximum principle lesson", () => {
  it('defines valid lesson metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('laplace-harmonic-membrane')
    expect(lesson.blogSlug).toBe('why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle')
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(LaplaceHarmonicMembraneDiagram)
    expect(lesson.controls).toHaveLength(3)
    expect(lesson.presets).toHaveLength(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control bounds on whole steps, and first slider at max changes build(params, 2π)', () => {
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

    const first = lesson.controls[0]
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('cross-checks the analytical Dirichlet solution against numerical quadrature of the Poisson integral formula', () => {
    const testCases = [
      { n: 4, an: 0.8, a1: 0.5 },
      { n: 8, an: 0.8, a1: 0.5 },
      { n: 6, an: 0.8, a1: 0 },
      { n: 10, an: 1.2, a1: 0.7 },
    ]
    const radii = [0.1, 0.35, 0.5, 0.72, 0.85]
    const angles = [0, 0.43, Math.PI / 3, 2.1, Math.PI, 4.9]

    for (const input of testCases) {
      for (const r of radii) {
        for (const theta of angles) {
          const exact = harmonicValue(input, r, theta)
          const poisson = poissonIntegral(input, r, theta, 256)
          expect(exact).toBeCloseTo(poisson, 10)
        }
      }
    }
  })

  it('satisfies Laplace’s PDE ∇²u = 0, the mean-value property (centred and off-centre), and the strong maximum principle', () => {
    const h = 1e-4
    for (const params of states) {
      const input = { n: params.n, an: params.an, a1: params.a1 }
      const isNonConstant = input.a1 > 0 || input.an > 0

      // 1. Finite-difference Cartesian Laplacian ∇²u = u_xx + u_yy ≈ 0 at interior points.
      for (const [x, y] of [[0.25, 0.15], [-0.3, 0.4], [0.55, -0.2]]) {
        const u0 = harmonicCartesian(input, x, y)
        const laplacian =
          (harmonicCartesian(input, x + h, y) +
            harmonicCartesian(input, x - h, y) +
            harmonicCartesian(input, x, y + h) +
            harmonicCartesian(input, x, y - h) -
            4 * u0) /
          (h * h)
        expect(Math.abs(laplacian)).toBeLessThan(1e-5)
      }

      // 2. Origin-centred and off-centre mean-value property.
      for (const r of [0.2, 0.5, 0.8]) {
        expect(circleMean(input, 0, 0, r, 128)).toBeCloseTo(MEAN_TEMP, 12)
      }
      const offCentre = harmonicCartesian(input, 0.25, -0.2)
      expect(circleMean(input, 0.25, -0.2, 0.35, 128)).toBeCloseTo(offCentre, 11)

      // 3. Strong maximum principle: interior probe extrema sit strictly inside rim extrema.
      for (const fraction of fractions) {
        const state = stateOf(params, fraction)
        if (isNonConstant) {
          expect(state.probeExtrema.max).toBeLessThan(state.rimExtrema.max)
          expect(state.probeExtrema.min).toBeGreaterThan(state.rimExtrema.min)
          expect(state.maxMargin).toBeGreaterThan(0)
          expect(state.minMargin).toBeGreaterThan(0)
        }
      }
    }
  })

  it('matches all worked headline numbers for entry and every preset', () => {
    expect(probeRadiusFor(START)).toBeCloseTo(0.5, 12)

    // Entry: Four-lobe rim (n = 4, an = 0.80, a1 = 0.50) at r₀ = 0.50
    const entry = stateOf(lesson.defaults, START)
    expect(fixed(entry.centreValue, 4)).toBe('1.0000')
    expect(fixed(entry.probeMean, 4)).toBe('1.0000')
    expect(entry.modeDecay).toBeCloseTo(0.0625, 12)
    expect(fixed(entry.modeDecay * 100, 2)).toBe('6.25')
    expect(fixed(entry.probeRippleAmplitude, 4)).toBe('0.0500')
    expect(fixed(entry.rimExtrema.max, 4)).toBe('2.3000')
    expect(fixed(entry.rimExtrema.min, 4)).toBe('−0.1583')
    expect(fixed(entry.probeExtrema.max, 4)).toBe('1.3000')
    expect(fixed(entry.probeExtrema.min, 4)).toBe('0.7568')

    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('1.0000 (mean on r₀ = 0.50 is 1.0000)')
    expect(entryText).toContain('6.25% at r₀ = 0.50 (amplitude 0.0500 of 0.80)')
    expect(entryText).toContain('probe max 1.3000 < rim max 2.3000')
    expect(entryText).toContain('probe [0.7568, 1.3000] inside rim [−0.1583, 2.3000]')

    // High-frequency ripple (n = 8, an = 0.80, a1 = 0.50) at r₀ = 0.50
    const high = stateOf(presets[1], START)
    expect(high.modeDecay).toBeCloseTo(Math.pow(0.5, 8), 12)
    expect(fixed(high.modeDecay * 100, 2)).toBe('0.39')
    expect(fixed(high.probeRippleAmplitude, 4)).toBe('0.0031')
    expect(fixed(high.probeExtrema.max, 4)).toBe('1.2531')
    expect(fixed(high.rimExtrema.max, 4)).toBe('2.3000')

    // Pure dipole ramp (an = 0, a1 = 0.50) at r₀ = 0.50
    const dipole = stateOf(presets[2], START)
    expect(fixed(dipole.rimExtrema.max, 4)).toBe('1.5000')
    expect(fixed(dipole.rimExtrema.min, 4)).toBe('0.5000')
    expect(fixed(dipole.probeExtrema.max, 4)).toBe('1.2500')
    expect(fixed(dipole.probeExtrema.min, 4)).toBe('0.7500')

    // Symmetric crown (a1 = 0, n = 6, an = 0.80) at r₀ = 0.50
    const crown = stateOf(presets[3], START)
    expect(crown.modeDecay).toBeCloseTo(Math.pow(0.5, 6), 12)
    expect(fixed(crown.modeDecay * 100, 2)).toBe('1.56')
    expect(fixed(crown.probeRippleAmplitude, 4)).toBe('0.0125')
    expect(fixed(crown.probeExtrema.max, 4)).toBe('1.0125')
    expect(fixed(crown.probeExtrema.min, 4)).toBe('0.9875')
    expect(fixed(crown.rimExtrema.max, 4)).toBe('1.8000')
    expect(fixed(crown.rimExtrema.min, 4)).toBe('0.2000')
  })

  it('keeps all drawn geometry finite, inside ±3 world units, within budgets, and using only legend colours', () => {
    const legendColors = new Set(lesson.legend.map(entry => entry.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(200)
        let maxCoord = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxCoord = Infinity
          maxCoord = Math.max(maxCoord, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxCoord).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        const triangles = (frame.surfaces ?? []).reduce((sum, s) => sum + s.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(1200)
        const allInLegend = [
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ].every(color => legendColors.has(color))
        expect(allInLegend).toBe(true)
      }
    }

    const entryFrame = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entryFrame.lines.map(l => l.color),
      ...(entryFrame.points ?? []).map(p => p.color),
      ...(entryFrame.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('is deterministic, fast (< 8 ms/tick), and renders an accessible plate and three stills', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, START * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, START * TAU)),
    )
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, TAU)),
    )

    lesson.build(lesson.defaults, START * TAU)
    const t0 = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 25
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - t0) / 25).toBeLessThan(8)

    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(s => s.name)).size).toBe(3)

    const svg = renderToStaticMarkup(createElement(LaplaceHarmonicMembraneDiagram, { params: lesson.defaults, fraction: START }))
    expect(svg).not.toMatch(/NaN|Infinity|undefined/)
    expect(svg).toContain('role="img"')
    expect(svg).toContain('<title>')
    expect(svg).toContain('6.25%')
    expect(svg).toContain('1.0000')
    expect(svg).toContain('2.3000')
  })
})
