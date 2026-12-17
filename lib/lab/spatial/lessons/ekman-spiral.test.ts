import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EkmanSpiralDiagram } from '../../../../components/lab/spatial/diagrams/ekman-spiral'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { E_FOLD_FRACTION, REVERSAL_FRACTION } from '../models/ekman-spiral'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './ekman-spiral'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Also include corner extremes across both range sliders and both hemispheres.
for (const latitude of [10, 70]) {
  for (const viscosity of [0.005, 0.10]) {
    for (const hemisphere of [-1, 1]) states.push({ latitude, viscosity, hemisphere })
  }
}
const fractions = [0, 0.12, E_FOLD_FRACTION, 0.5, REVERSAL_FRACTION, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Ekman spiral lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'ekman-spiral')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(EkmanSpiralDiagram)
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
    // Critical E2E contract: first non-choice control is a range slider with default strictly below max.
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('latitude')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy = { latitude: 15, viscosity: 0.10, hemisphere: -1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const p = (i / 19) * TAU
      lesson.build(heavy, p)
      lesson.readouts(heavy, i / 19)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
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

  it('reports the worked numbers on entry and responds to the first slider at max, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('−19.7 m')
    expect(entry).toContain('2.50 cm/s (36.8%)')
    expect(entry).toContain('+102.3°')
    expect(entry).toContain('6.79 cm/s · +45.0° (NE)')
    expect(entry).toContain('19.7 m · 61.9 m')
    expect(entry).toContain('+970 kg/(m·s) · +0.946 m²/s (90° right, east)')

    // First non-choice slider moved to max MUST change both readouts and 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const atMax = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('17.1 m · 53.7 m')
    expect(maxText).toContain('+730 kg/(m·s)')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Viscosity invariance: 5x viscosity deepens the layer and slows surface flow, keeping M_E identical.
    const stormText = text({ ...lesson.defaults, viscosity: 0.10 }, start)
    expect(stormText).toContain('44.0 m · 138.4 m')
    expect(stormText).toContain('3.04 cm/s')
    expect(stormText).toContain('+970 kg/(m·s) · +0.946 m²/s')

    // Southern Hemisphere Peru upwelling preset flips direction to 90° left (west).
    const peruText = text({ latitude: 15, viscosity: 0.02, hemisphere: -1 }, REVERSAL_FRACTION)
    expect(peruText).toContain('11.23 cm/s · −45.0° (NW)')
    expect(peruText).toContain('−2649 kg/(m·s) · −2.585 m²/s (90° left, west)')
    expect(peruText).toContain('4.3%')
    expect(peruText).toContain('−225.0°')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, REVERSAL_FRACTION * TAU)))
  })

  it('maps geophysical coordinates to world space by a proper rotation, preserving clockwise turning', () => {
    const [eEast, eNorth, eUp] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = eEast[0] * (eNorth[1] * eUp[2] - eNorth[2] * eUp[1])
      - eEast[1] * (eNorth[0] * eUp[2] - eNorth[2] * eUp[0])
      + eEast[2] * (eNorth[0] * eUp[1] - eNorth[1] * eUp[0])
    expect(det).toBeCloseTo(1, 12)
    expect(eUp).toEqual([0, 1, 0])
    expect(eNorth).toEqual([0, 0, -1])
  })

  it('renders a plate whose title states exact measurements, for stills naming valid params', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
    const svg = renderToStaticMarkup(createElement(EkmanSpiralDiagram, { params: lesson.defaults, fraction: E_FOLD_FRACTION }))
    expect(svg).toContain('Ekman spiral at 45°N with eddy viscosity 0.020 m²/s')
    expect(svg).toContain('6.79 cm/s')
    expect(svg).toContain('61.9 m')
    expect(svg).toContain('+970 kg/(m·s)')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    // Verify all states render cleanly without NaN or Infinity, including Southern Hemisphere.
    for (const params of states) {
      const rendered = renderToStaticMarkup(createElement(EkmanSpiralDiagram, { params, fraction: REVERSAL_FRACTION }))
      expect(rendered).not.toContain('NaN')
      expect(rendered).not.toContain('Infinity')
    }
    const southSvg = renderToStaticMarkup(createElement(EkmanSpiralDiagram, { params: { latitude: 15, viscosity: 0.02, hemisphere: -1 }, fraction: REVERSAL_FRACTION }))
    expect(southSvg).toContain('15°S')
    expect(southSvg).toContain('−2649 kg/(m·s)')
    expect(southSvg).toContain('90° left')
  })
})
