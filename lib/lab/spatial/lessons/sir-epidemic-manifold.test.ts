import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SirEpidemicManifoldDiagram } from '../../../../components/lab/spatial/diagrams/sir-epidemic-manifold'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './sir-epidemic-manifold'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.5, 0.72, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('SIR epidemic manifold lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'sir-epidemic-manifold')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(SirEpidemicManifoldDiagram)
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, Math.PI))).toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
    const heavy = { ...lesson.defaults, r0: 6.0, v0: 0, family: 1 }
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
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0.5) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0.5) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to the first slider at max and timeline scrubbing', () => {
    const startFraction = lesson.inspectionStart ?? 0.5
    const entry = readoutText(lesson.defaults, startFraction)
    expect(entry).toContain('S 33.3% · I 30.1% · R 36.6%')
    expect(entry).toContain('h = 66.7% (S* = 33.3%) · R_eff = 1.00')
    expect(entry).toContain('30.1% at S = 33.3%')
    expect(entry).toContain('94.06% (+27.4 pp past h)')

    // E2E slider contract: first non-choice control is a range slider with default < max,
    // and setting it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('r0')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const maxReadout = readoutText(atMax, startFraction)
    expect(maxReadout).not.toBe(entry)
    expect(maxReadout).toContain('53.5%')
    expect(maxReadout).toContain('99.75%')
    expect(JSON.stringify(lesson.build(atMax, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Vaccinated case gives zero growth and zero overshoot.
    const vaccinated = readoutText({ ...lesson.defaults, v0: 0.67 }, startFraction)
    expect(vaccinated).toContain('zero growth')
    expect(vaccinated).toContain('0.0 pp overshoot')

    // Scrubbing timeline updates both readouts and 3D frame.
    expect(readoutText(lesson.defaults, 0)).not.toBe(entry)
    expect(readoutText(lesson.defaults, 1)).not.toBe(entry)
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.2 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.8 * TAU)),
    )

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

  it('maps the simplex vertices into a right-handed frame with infected I pointing upward', () => {
    const o = toWorld([0, 0, 0])
    const sAxis = toWorld([1, 0, 0]).map((v, k) => v - o[k])
    const iAxis = toWorld([0, 1, 0]).map((v, k) => v - o[k])
    const rAxis = toWorld([0, 0, 1]).map((v, k) => v - o[k])
    expect(iAxis[1]).toBeGreaterThan(0)
    expect(rAxis[0]).toBeGreaterThan(0)
    expect(sAxis[2]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states the exact measurements and validates all stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svg = renderToStaticMarkup(createElement(SirEpidemicManifoldDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svg).toContain('R₀ = 3.0')
    expect(svg).toContain('h = 66.7%')
    expect(svg).toContain('I_max = 30.1%')
    expect(svg).toContain('R∞ = 94.06%')
    expect(svg).toContain('27.4 percentage points')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const rendered = renderToStaticMarkup(createElement(SirEpidemicManifoldDiagram, { params, fraction }))
        expect(rendered).not.toContain('NaN')
        expect(rendered).not.toContain('Infinity')
      }
    }
  })
})
