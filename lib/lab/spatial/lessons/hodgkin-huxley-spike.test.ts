import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HodgkinHuxleySpikeDiagram } from '../../../../components/lab/spatial/diagrams/hodgkin-huxley-spike'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './hodgkin-huxley-spike'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.1, 0.175, 0.32, 0.4, 0.65, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Hodgkin-Huxley action potential lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'hodgkin-huxley-spike')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(HodgkinHuxleySpikeDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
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
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const paired = { ...lesson.defaults, mode: 1 }
    lesson.build(paired, startPhase)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(paired, f * TAU)
      lesson.readouts(paired, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, lesson.inspectionStart ?? 0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked entry readouts, satisfies the first-slider max contract and responds to presets', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('t = 3.50 ms')
    expect(entry).toContain('+39.0 mV')
    expect(entry).toContain('6.92 µA/cm²')
    expect(entry).toContain('Peak +39.1 mV at 3.52 ms')
    expect(entry).toContain('trough −76.2 mV')
    expect(entry).toContain('31.44 and 12.53 mS/cm²')

    // First non-choice control is a range slider whose default < max and setting to max changes readouts & frame.
    const firstSlider = lesson.controls.find(c => !c.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('iStim')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
    const maxedParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const maxedText = text(maxedParams, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('Peak +40.5 mV at 2.54 ms')
    expect(JSON.stringify(lesson.build(maxedParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Subthreshold, TTX block and paired refractory presets report distinct physical outcomes.
    expect(text({ ...lesson.defaults, iStim: 6.8 }, start)).toContain('Subthreshold, peak −58.0 mV')
    expect(text({ ...lesson.defaults, gNaScale: 0.2 }, start)).toContain('Subthreshold, peak −58.2 mV')
    expect(text({ ...lesson.defaults, mode: 1 }, 0.4)).toContain('Blocked (refractory), peak −73.0 mV')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
    // World mapping preserves vertical ordering of voltage.
    expect(toWorld(40, 0.5, 0.3)[1]).toBeGreaterThan(toWorld(-65, 0.32, 0.6)[1])
  })

  it('renders the linked SVG plate cleanly across states for valid stills', () => {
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

    const svg = renderToStaticMarkup(createElement(HodgkinHuxleySpikeDiagram, { params: lesson.defaults, fraction: 0.175 }))
    expect(svg).toContain('All-or-nothing spike')
    expect(svg).toContain('+39.1 mV')
    expect(svg).toContain('−76.2 mV')
    expect(svg).toContain('31.44')
    expect(svg).toContain('12.53')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    for (const params of states) {
      const markup = renderToStaticMarkup(createElement(HodgkinHuxleySpikeDiagram, { params, fraction: 0.4 }))
      expect(markup).not.toContain('NaN')
      expect(markup).not.toContain('Infinity')
    }

    const pairedSvg = renderToStaticMarkup(
      createElement(HodgkinHuxleySpikeDiagram, { params: { ...lesson.defaults, mode: 1 }, fraction: 0.4 }),
    )
    expect(pairedSvg).toContain('blocked during the refractory period')
    expect(pairedSvg).toContain('−73.0 mV')
  })
})
