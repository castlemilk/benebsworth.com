import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MinimalSoapFilmDiagram } from '../../../../components/lab/spatial/diagrams/minimal-soap-film'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { STOP_DISCS, STOP_EQUILIBRIUM, STOP_PINCH, STOP_SADDLE } from '../models/minimal-soap-film'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorldCyl } from './minimal-soap-film'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Also include an unequal-ring asymmetric state near and past its lower fold.
states.push({ separation: 0.58, ratio: 0.8, unstable: 1 }, { separation: 0.58, ratio: 0.6, unstable: 1 }, { separation: 0.2, ratio: 0.6, unstable: 1 })
const fractions = [0, 0.15, 0.45, 0.6, 0.72, 0.86, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Catenoid soap film collapse lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'minimal-soap-film')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('minimal-soap-film')
    expect(lesson.blogSlug).toBe('why-a-soap-film-snaps-before-the-rings-are-two-radii-apart')
    expect(lesson.title).toBe('Catenoid soap film collapse')
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(MinimalSoapFilmDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and satisfies the first-slider E2E contract', () => {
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
    // Critical E2E contract: first non-choice control is a range slider with default < max, and
    // setting it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const start = lesson.inspectionStart ?? 0
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    expect(text(atMax, start)).not.toBe(text(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    expect(text(atMax, start)).toContain('Snapped to discs')
  })

  it('builds finite geometry strictly inside ±3.2 within object budgets for every state and frame', () => {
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
    expect(JSON.stringify(lesson.build(lesson.defaults, 1.5))).toBe(JSON.stringify(lesson.build(lesson.defaults, 1.5)))
    const heavy = { separation: 0.58, ratio: 0.8, unstable: 1 }
    lesson.build(heavy, 0)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = (i / 20) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.45, 0.72, 1]) {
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

  it('reports the worked numbers on entry and responds to every preset and timeline stop', () => {
    const entry = text(lesson.defaults, STOP_EQUILIBRIUM)
    expect(entry).toContain('Metastable · 2h = 1.160 R (fold 1.325 R)')
    expect(entry).toContain('1.0837 (two discs 1.0000 · +0.0837)')
    expect(entry).toContain('c₊ = 0.772 R · c₋ = 0.323 R (active 0.772 R)')
    expect(entry).toContain('ΔA = 0.0500 · tangents hit r = 0.522 R')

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

    expect(text(lesson.defaults, STOP_SADDLE)).toContain('1.1337')
    expect(text(lesson.defaults, STOP_SADDLE)).toContain('active 0.323 R')
    expect(text(lesson.defaults, STOP_PINCH)).toContain('active 0.000 R')
    expect(text(lesson.defaults, STOP_DISCS)).toContain('1.0000 (two discs 1.0000 · +0.0000)')

    expect(text({ ...lesson.defaults, separation: 0.4 }, STOP_EQUILIBRIUM)).toContain('Globally stable')
    expect(text({ ...lesson.defaults, separation: 0.4 }, STOP_EQUILIBRIUM)).toContain('0.7773')
    expect(text({ ...lesson.defaults, separation: 0.66 }, STOP_EQUILIBRIUM)).toContain('ΔA = 0.0003')
    expect(text({ ...lesson.defaults, separation: 0.75 }, STOP_EQUILIBRIUM)).toContain('two flat Goldschmidt discs')
    expect(JSON.stringify(lesson.build(lesson.defaults, 1))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 4)))
  })

  it('maps cylindrical model coordinates to world space via a proper right-handed rotation', () => {
    const ex = toWorldCyl(1, 0, 0)
    const ey = toWorldCyl(1, 0, Math.PI / 2)
    const ez = toWorldCyl(0, 1, 0)
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states exact measurements and declares valid stills', () => {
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

    const svg = renderToStaticMarkup(createElement(MinimalSoapFilmDiagram, { params: lesson.defaults, fraction: STOP_EQUILIBRIUM }))
    expect(svg).toContain('At half-separation h/R = 0.58 (ring ratio 1.00), the soap film is metastable.')
    expect(svg).toContain('Stable outer catenoid area is 1.0837 and unstable inner saddle area is 1.1337')
    expect(svg).toContain('Metastable [0.528, 0.663]')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    const snappedSvg = renderToStaticMarkup(createElement(MinimalSoapFilmDiagram, { params: { ...lesson.defaults, separation: 0.75 }, fraction: STOP_EQUILIBRIUM }))
    expect(snappedSvg).toContain('exceed the fold catastrophe h_c = 0.663')
    expect(snappedSvg).toContain('Snapped past fold')
    expect(snappedSvg).not.toContain('NaN')

    const asymSvg = renderToStaticMarkup(createElement(MinimalSoapFilmDiagram, { params: { separation: 0.58, ratio: 0.6, unstable: 0 }, fraction: 0.5 }))
    expect(asymSvg).toContain('h_c = 0.506')
    expect(asymSvg).not.toContain('NaN')
  })
})
