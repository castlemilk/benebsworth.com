import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RopeRotaryEmbeddingsDiagram } from '../../../../components/lab/spatial/diagrams/rope-rotary-embeddings'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { ENTRY_FRACTION } from '../models/rope-rotary-embeddings'
import type { SpatialParams } from '../types'
import { lesson, stills } from './rope-rotary-embeddings'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.5, 0.72, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('RoPE spatial lesson contract', () => {
  it('matches the graduate-studies entry and configures plate, stops, camera and controls', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'rope-rotary-embeddings')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(RopeRotaryEmbeddingsDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and presets inside control bounds and on exact slider steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const ticks = (value - control.min) / control.step
        expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === value)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry inside ±3.2 within object budgets for every state and frame', () => {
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
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)),
    )
    const heavy = { delta: 128, logBase: 2.5, shift: 64 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = ((i + 1) / 21) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, ENTRY_FRACTION * TAU)
      const colors = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colors) expect(legend.has(color)).toBe(true)
    }
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked entry numbers, responds to the first slider at max, and proves shift invariance', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('+0.6054 (drift < 1e−13)')
    expect(entry).toContain('0.4636 vs 0.4636')
    expect(entry).toContain('16 → 32 (Δ = 16 tok · add. +0.152)')
    expect(entry).toContain('6.28 to 47.1k tok (b = 10.0k)')

    // CRITICAL E2E CONTRACT: first non-choice slider starts < max, and setting it to max changes readouts and frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMaxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMaxReadout = readoutText(atMaxParams, start)
    expect(atMaxReadout).not.toBe(entry)
    expect(atMaxReadout).toContain('+0.2839 (drift < 1e−13)')
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Global shift spins the 3D frame and updates m → n while K(Δ) stays identical.
    const shifted = { ...lesson.defaults, shift: 48 }
    expect(lesson.readouts(shifted, start)[0].value).toBe(lesson.readouts(lesson.defaults, start)[0].value)
    expect(lesson.readouts(shifted, start)[2].value).toContain('64 → 80')
    expect(JSON.stringify(lesson.build(shifted, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // ABF preset shows b = 500k kernel recovery and 2.08M slowest wavelength.
    const abf = readoutText({ delta: 128, logBase: 5.699, shift: 0 }, start)
    expect(abf).toContain('+0.5934 (drift < 1e−13)')
    expect(abf).toContain('0.4013 vs 0.2878')
    expect(abf).toContain('6.28 to 2.08M tok (b = 500k)')

    // Coincident limiting case.
    expect(readoutText({ delta: 0, logBase: 4.0, shift: 0 }, start)).toContain('+1.0000 (drift < 1e−13)')

    // All states produce 3-4 non-empty readouts with shift invariance < 1e-13.
    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
        }
        expect(items[0].value).toContain('drift < 1e−13')
      }
    }
  })

  it('renders a valid linked SVG plate with exact measurements and valid stills definitions', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const entrySvg = renderToStaticMarkup(
      createElement(RopeRotaryEmbeddingsDiagram, { params: lesson.defaults, fraction: ENTRY_FRACTION }),
    )
    expect(entrySvg).toContain('RoPE head (d = 64, base b = 10,000) at relative distance Δ = 16 tokens')
    expect(entrySvg).toContain('Relative kernel K(16) is +0.6054 versus +0.6054 at base 10,000')
    expect(entrySvg).toContain('K(16) = +0.6054')
    expect(entrySvg).not.toContain('NaN')
    expect(entrySvg).not.toContain('Infinity')

    const abfSvg = renderToStaticMarkup(
      createElement(RopeRotaryEmbeddingsDiagram, {
        params: { delta: 128, logBase: 5.699, shift: 0 },
        fraction: ENTRY_FRACTION,
      }),
    )
    expect(abfSvg).toContain('base b = 500,000')
    expect(abfSvg).toContain('Relative kernel K(128) is +0.5934 versus +0.2839 at base 10,000')
    expect(abfSvg).toContain('K(128) = +0.5934')
    expect(abfSvg).not.toContain('NaN')

    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(RopeRotaryEmbeddingsDiagram, { params, fraction: ENTRY_FRACTION }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }
  })
})
