import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FriedmannPhasePlaneDiagram } from '../../../../components/lab/spatial/diagrams/friedmann-phase-plane'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills } from './friedmann-phase-plane'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
const fractions = [0, 0.14, 0.28, 0.5, 0.72, 0.92, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Friedmann phase space lesson contract', () => {
  it('matches the graduate study entry and defines controls, presets, stops and camera bounds', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'friedmann-phase-plane')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(FriedmannPhasePlaneDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset within control bounds and valid choices', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry strictly inside ±3.2 within object budgets across all states and frames', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(100)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
        }
        expect(extent).toBeLessThanOrEqual(3.2)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for interactive 30 fps scrubbing (< 8 ms per tick)', () => {
    const startPhase = (lesson.inspectionStart ?? 0.5) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    lesson.build(lesson.defaults, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = ((i + 0.5) / 20) * TAU
      lesson.build(lesson.defaults, phase)
      lesson.readouts(lesson.defaults, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0.5) * TAU)
      const colours = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colours) expect(legend.has(color)).toBe(true)
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0.5) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and satisfies the first-slider E2E contract', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('Big Bang + Eternal Expansion')
    expect(entry).toContain('Flat (k = 0)')
    expect(entry).toContain('q₀ = −0.5275')
    expect(entry).toContain('z_acc = 0.632')
    expect(entry).toContain('t₀ = 13.80 Gyr')
    expect(entry).toContain('H₀t₀ = 0.951')
    expect(entry).toContain('EdS 9.67 Gyr')

    // CRITICAL E2E CONTRACT: first non-choice control is a slider with default < max,
    // and moving it to max at inspectionStart changes BOTH readouts and the 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
    const atMax: SpatialParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const maxReadout = readoutText(atMax, start)
    expect(maxReadout).not.toBe(entry)
    expect(maxReadout).toContain('No-Big-Bang Bounce')
    expect(maxReadout).toContain('a_min = 0.695')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Verify Flat Big Crunch preset and Einstein-de Sitter preset worked numbers.
    const crunchText = readoutText({ ...lesson.defaults, omegaLambda: -0.4, omegaM: 1.4, reference: 0 }, start)
    expect(crunchText).toContain('Big Crunch recollapse')
    expect(crunchText).toContain('Flat (k = 0)')
    expect(crunchText).toContain('a_max = 1.518')
    expect(crunchText).toContain('48.0 Gyr total')

    const edsText = readoutText({ ...lesson.defaults, omegaLambda: 0, omegaM: 1.0, reference: 0 }, start)
    expect(edsText).toContain('Big Bang + Marginal Coasting')
    expect(edsText).toContain('q₀ = +0.5000')
    expect(edsText).toContain('t₀ = 9.67 Gyr')

    // All states & fractions produce 3..4 non-empty readouts with no NaN/Infinity.
    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
        }
      }
    }

    // Timeline scrubbing moves the 3D frame cleanly.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.28 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.9 * TAU)),
    )
  })

  it('renders a valid linked SVG plate and exports valid scene and plate stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const svg = renderToStaticMarkup(createElement(FriedmannPhasePlaneDiagram, { params, fraction }))
        expect(svg).toContain('<title>')
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const planckSvg = renderToStaticMarkup(createElement(FriedmannPhasePlaneDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(planckSvg).toContain('Curvature is not destiny')
    expect(planckSvg).toContain('13.80 Gyr')
    expect(planckSvg).toContain('0.632')

    const crunchSvg = renderToStaticMarkup(
      createElement(FriedmannPhasePlaneDiagram, {
        params: { ...lesson.defaults, omegaLambda: -0.4, omegaM: 1.4, reference: 0 },
        fraction: 0.5,
      }),
    )
    expect(crunchSvg).toContain('Big Crunch recollapse')
    expect(crunchSvg).toContain('1.518')
    expect(crunchSvg).toContain('8.62 Gyr')
  })
})
