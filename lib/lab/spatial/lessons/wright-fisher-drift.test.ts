import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WrightFisherDriftDiagram } from '../../../../components/lab/spatial/diagrams/wright-fisher-drift'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills } from './wright-fisher-drift'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.125, 0.25, 0.5, 0.75, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Wright-Fisher drift and Kimura diffusion lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'wright-fisher-drift')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(WrightFisherDriftDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry inside ±3.2 within the object budgets, for every state and frame', () => {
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
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(3.2)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, Math.PI))).toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
    const heavy = { ...lesson.defaults, selection: 12, p0: 0.4, mode: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.5 + i * 0.25
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, Math.PI)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const frame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...frame.lines.map(line => line.color),
      ...(frame.points ?? []).map(point => point.color),
      ...(frame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds when the first slider hits max or timeline moves', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('55.1%')
    expect(entry).toContain('WF 53.8%')
    expect(entry).toContain('loss 44.9%')
    expect(entry).toContain('τ = 1.00')
    expect(entry).toContain('x_det 0.858')

    // First non-choice control contract: slider with default < max, setting to max changes readouts and frame.
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
    const atMax = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('90.9%')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Neutral, nearly neutral, and deleterious presets produce distinct worked readouts.
    const neutral = text({ ...lesson.defaults, selection: 0 }, start)
    expect(neutral).toContain('10.0% · WF 10.0%')
    expect(neutral).toContain('x_det 0.100 vs E[x] 0.100')
    const nearlyNeutral = text({ ...lesson.defaults, selection: 0.2 }, start)
    expect(nearlyNeutral).toContain('11.9% · WF 11.9%')
    const deleterious = text({ ...lesson.defaults, selection: -2, p0: 0.5 }, start)
    expect(deleterious).toContain('11.9% · WF 11.1%')

    // Timeline scrub changes both readouts and geometry.
    expect(text(lesson.defaults, 0)).toContain('τ = 0.00')
    expect(text(lesson.defaults, 1)).toContain('τ = 2.00')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.5))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 4.5)))

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
        }
      }
    }
  })

  it('renders a plate whose title states the measurement, for stills that name existing params', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svg = renderToStaticMarkup(createElement(WrightFisherDriftDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svg).toContain('Kimura fixation probability is 55.1%')
    expect(svg).toContain('fixation probability is 3.92%')
    expect(svg).toContain('extinction 96.08%')
    expect(svg).toContain('s = 0.02: 3.92%')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    for (const params of states) {
      const rendered = renderToStaticMarkup(createElement(WrightFisherDriftDiagram, { params, fraction: 0.5 }))
      expect(rendered).not.toContain('NaN')
      expect(rendered).not.toContain('Infinity')
    }
  })
})
