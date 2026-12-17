import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MilankovitchInsolationDiagram } from '../../../../components/lab/spatial/diagrams/milankovitch-insolation'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { DEG } from '../models/milankovitch-insolation'
import type { SpatialParams } from '../types'
import {
  JUNE_SOLSTICE_FRACTION,
  earthToSunDirection,
  lesson,
  spinAxisVector,
  stills,
  visualEccentricity,
} from './milankovitch-insolation'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Milankovitch orbital forcing lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'milankovitch-insolation')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.diagram).toBe(MilankovitchInsolationDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on valid keys', () => {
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

  it('builds finite geometry strictly inside ±3.15 within the object budgets, for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(200)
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
    expect(JSON.stringify(lesson.build(lesson.defaults, JUNE_SOLSTICE_FRACTION * TAU)))
      .toBe(JSON.stringify(lesson.build(lesson.defaults, JUNE_SOLSTICE_FRACTION * TAU)))
    const heavy = { obliquity: 24.5, eccentricity: 0.06, perihelion: 270 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = ((i + 0.5) / 20) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, JUNE_SOLSTICE_FRACTION * TAU)
      const colors = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colors) expect(legend.has(color)).toBe(true)
    }
    const defaultFrame = lesson.build(lesson.defaults, JUNE_SOLSTICE_FRACTION * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports exact worked readouts across presets and stops', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('obliquity')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const entryText = readoutText(lesson.defaults, start)
    const entryFrame = JSON.stringify(lesson.build(lesson.defaults, start * TAU))
    const maxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const maxText = readoutText(maxParams, start)
    const maxFrame = JSON.stringify(lesson.build(maxParams, start * TAU))
    expect(maxText).not.toBe(entryText)
    expect(maxFrame).not.toBe(entryFrame)

    // Entry (Present day at June solstice).
    expect(entryText).toContain('477.9 W/m²')
    expect(entryText).toContain('21.12 h')
    expect(entryText).toContain('1.0163 AU')
    expect(entryText).toContain('340.30 W/m² (+0.014%)')
    expect(entryText).toContain('213.7 W/m²')
    expect(entryText).toContain('186.4 days')
    // Max obliquity slider boosts 65°N June insolation by +17.8 W/m² to 495.8 W/m².
    expect(maxText).toContain('495.8 W/m²')
    expect(maxText).toContain('22.37 h')
    expect(maxText).toContain('+17.8 W/m²')

    // Presets: Circular low tilt, Glacial trigger, Warm interglacial.
    const circular = readoutText({ ...lesson.defaults, ...lesson.presets[1].params }, start)
    expect(circular).toContain('471.5 W/m²')
    expect(circular).toContain('−6.4 W/m²')
    expect(circular).toContain('340.25 W/m² (+0.000%)')
    expect(circular).toContain('182.6 days')

    const glacial = readoutText({ ...lesson.defaults, ...lesson.presets[2].params }, start)
    expect(glacial).toContain('427.7 W/m²')
    expect(glacial).toContain('−50.2 W/m²')
    expect(glacial).toContain('340.68 W/m² (+0.125%)')
    expect(glacial).toContain('194.2 days')

    const interglacial = readoutText({ ...lesson.defaults, ...lesson.presets[3].params }, start)
    expect(interglacial).toContain('567.4 W/m²')
    expect(interglacial).toContain('+89.4 W/m²')
    expect(interglacial).toContain('340.68 W/m² (+0.125%)')
    expect(interglacial).toContain('171.0 days')

    // Timeline scrubbing to December solstice drops 65°N insolation to 3.1 W/m².
    const december = readoutText(lesson.defaults, 0.75)
    expect(december).toContain('3.1 W/m²')
    expect(december).toContain('2.88 h')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(entryFrame)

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

  it('aligns the 3D spin axis and Earth-to-Sun direction so s · u = sin ε sin λ_s identically', () => {
    for (const epsDeg of [22.0, 23.44, 24.5]) {
      const s = spinAxisVector(epsDeg * DEG)
      expect(Math.hypot(...s)).toBeCloseTo(1, 12)
      for (const lamDeg of [0, 35, 90, 180, 270, 320]) {
        const u = earthToSunDirection(lamDeg * DEG)
        const dotProduct = s[0] * u[0] + s[1] * u[1] + s[2] * u[2]
        expect(dotProduct).toBeCloseTo(Math.sin(epsDeg * DEG) * Math.sin(lamDeg * DEG), 12)
      }
    }
    expect(visualEccentricity(0)).toBe(0)
    expect(visualEccentricity(0.06)).toBeLessThanOrEqual(0.5)
  })

  it('renders a valid linked SVG plate with accessible title and zero NaN for all states and stills', () => {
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
      const svg = renderToStaticMarkup(createElement(MilankovitchInsolationDiagram, { params, fraction: JUNE_SOLSTICE_FRACTION }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }
    const entrySvg = renderToStaticMarkup(createElement(MilankovitchInsolationDiagram, { params: lesson.defaults, fraction: JUNE_SOLSTICE_FRACTION }))
    expect(entrySvg).toContain('477.9 W/m²')
    expect(entrySvg).toContain('340.30')

    const circularSvg = renderToStaticMarkup(createElement(MilankovitchInsolationDiagram, { params: { ...lesson.defaults, ...lesson.presets[1].params }, fraction: JUNE_SOLSTICE_FRACTION }))
    expect(circularSvg).toContain('471.5 W/m²')
    expect(circularSvg).toContain('340.25')
    expect(circularSvg).toContain('−6.4 W/m²')
  })
})
