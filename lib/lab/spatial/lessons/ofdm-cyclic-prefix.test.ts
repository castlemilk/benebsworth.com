import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OfdmCyclicPrefixDiagram } from '../../../../components/lab/spatial/diagrams/ofdm-cyclic-prefix'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { ENTRY_FRACTION } from '../models/ofdm-cyclic-prefix'
import type { SpatialParams } from '../types'
import { CONST_CENTRE, CONST_LIMIT, CONST_SCALE, constellationToWorld, lesson, sampleToX, stills } from './ofdm-cyclic-prefix'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme corner combinations across the parameter box.
states.push(
  { cp: 0, taps: 6, echo: 1 },
  { cp: 6, taps: 6, echo: 1 },
  { cp: 0, taps: 2, echo: 0 },
  { cp: 5, taps: 6, echo: 0.8 },
)

const fractions = [0, 0.12, ENTRY_FRACTION, 0.45, 0.6, 0.82, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('OFDM cyclic-prefix lesson contract', () => {
  it('matches the collection entry and names a plate, stops, cameraDistance and entry frame', () => {
    expect(lesson.slug).toBe('ofdm-cyclic-prefix')
    expect(lesson.blogSlug).toBe('why-wi-fi-copies-the-end-of-every-symbol-to-the-front')
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'ofdm-cyclic-prefix')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.title).toBe('OFDM subcarriers and cyclic prefix')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(OfdmCyclicPrefixDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges with the first slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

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

  it('builds finite geometry strictly inside ±3.15 within object budgets across all states and frames', () => {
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
        expect(extent).toBeLessThanOrEqual(3.15)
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

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy: SpatialParams = { cp: 6, taps: 6, echo: 1 }
    lesson.build(heavy, startPhase)
    const started = performance.now()
    for (let i = 0; i < 40; i++) {
      const f = i / 39
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 40).toBeLessThan(8)
  })

  it('uses only legend colours in all states and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, ENTRY_FRACTION, 0.6, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colours = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const colour of colours) expect(legend.has(colour)).toBe(true)
      }
    }
    const entry = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds dramatically when first slider moves to max', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('18.20%')
    expect(entry).toContain('ISI 7.3%')
    expect(entry).toContain('ICI 14.4%')
    expect(entry).toContain('1 sample short (2 vs 3)')
    expect(entry).toContain('88.9%')
    expect(entry).toContain('27.74%')
    expect(entry).toContain('25.55%')
    expect(entry).toContain('0.165 at n = 0 (1 leaking tap)')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Critical E2E contract: setting the FIRST non-choice slider to max changes BOTH readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const atMax: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxText = readoutText(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('0.000% (exact zero')
    expect(maxText).toContain('+3 samples margin (6 vs 3)')
    expect(maxText).toContain('72.7%')
    expect(maxText).toContain('0.000 at n = 0 (exact circular)')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Exact guard cover preset (L_cp = 3) and no-prefix preset (L_cp = 0).
    const exactCover = readoutText({ ...lesson.defaults, cp: 3 }, start)
    expect(exactCover).toContain('0.000% (exact zero')
    expect(exactCover).toContain('exact cover (3 = 3)')
    expect(exactCover).toContain('84.2%')
    expect(exactCover).toContain('25.55%')

    const noPrefix = readoutText({ ...lesson.defaults, cp: 0 }, start)
    expect(noPrefix).toContain('31.29%')
    expect(noPrefix).toContain('0.705 at n = 0 (3 leaking taps)')

    // Timeline scrub changes both readouts and 3D frame.
    expect(readoutText(lesson.defaults, 0)).toContain('prefix n = −2 (discarded)')
    expect(readoutText(lesson.defaults, 0.6)).toContain('0.000 at n = 7 (exact circular)')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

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
  })

  it('keeps helices cleanly separated from the right-hand 3D constellation plane in world space', () => {
    const rightHelixEdge = sampleToX(16)
    const leftConstEdge = constellationToWorld(-CONST_LIMIT, 0, -0.15)[0]
    const rightConstEdge = constellationToWorld(CONST_LIMIT, 0, 0.15)[0]
    expect(leftConstEdge - rightHelixEdge).toBeGreaterThan(0.25)
    expect(rightConstEdge).toBeLessThan(3.15)
    expect(CONST_CENTRE[0] + CONST_LIMIT * CONST_SCALE * Math.SQRT1_2).toBeLessThan(3.0)
  })

  it('renders an accessible plate SVG with exact numbers and defines valid scene and plate stills', () => {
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
      const svg = renderToStaticMarkup(createElement(OfdmCyclicPrefixDiagram, { params, fraction: ENTRY_FRACTION }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }
    const defaultSvg = renderToStaticMarkup(createElement(OfdmCyclicPrefixDiagram, { params: lesson.defaults, fraction: ENTRY_FRACTION }))
    expect(defaultSvg).toContain('Orthogonal bins')
    expect(defaultSvg).toContain('18.20%')
    expect(defaultSvg).toContain('27.7%')
    expect(defaultSvg).toContain('88.9%')

    const cleanSvg = renderToStaticMarkup(createElement(OfdmCyclicPrefixDiagram, { params: { ...lesson.defaults, cp: 3 }, fraction: ENTRY_FRACTION }))
    expect(cleanSvg).toContain('0.000% (exact)')
    expect(cleanSvg).toContain('25.5%')
    expect(cleanSvg).toContain('84.2%')
  })
})
