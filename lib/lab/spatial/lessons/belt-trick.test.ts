import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ribbonSelfIntersections } from '../models/belt-trick'
import { BELT_LENGTH, HALF_WIDTH, homotopyAt, lesson, stills, turnsOf } from './belt-trick'

const TAU = 2 * Math.PI
const FRACTIONS = [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]
const states = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
const text = (params: typeof lesson.defaults, fraction: number) => lesson.readouts(params, fraction).map(item => item.value)
const preset = (label: string) => ({ ...lesson.defaults, ...lesson.presets.find(item => item.label === label)!.params })

describe('belt-trick lesson contract', () => {
  it('keeps defaults and every preset inside the control ranges', () => {
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    for (const state of states) for (const control of lesson.controls) {
      expect(state[control.key]).toBeGreaterThanOrEqual(control.min)
      expect(state[control.key]).toBeLessThanOrEqual(control.max)
      if (control.choices) expect(control.choices.map(choice => choice.value)).toContain(state[control.key])
    }
  })
  it('opens paused on a named stop and labels its timeline', () => {
    expect(lesson.stops!.map(stop => stop.fraction)).toContain(lesson.inspectionStart)
    expect(lesson.stops!.length).toBeGreaterThanOrEqual(2)
    expect(lesson.timelineLabel).toContain('homotopy')
    expect(lesson.blogSlug).toBe('two-full-turns-undo-themselves')
    expect(homotopyAt(1.2)).toBe(1)
    expect(turnsOf({ turns: 1 })).toBe(1)
  })
  it('builds finite geometry within ±3.2 and inside the object budgets', () => {
    const extremes = lesson.controls.flatMap(control => [control.min, control.max].map(value => ({ ...lesson.defaults, [control.key]: value })))
    for (const state of [...states, ...extremes, { turns: 1, station: 0.3, ball: 1 }]) for (const fraction of FRACTIONS) {
      const frame = lesson.build(state, fraction * TAU)
      const vertices = [...frame.lines.flatMap(line => line.points), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices), ...(frame.points ?? []).map(point => point.position)]
      expect(vertices.length).toBeGreaterThan(200)
      // One assertion per frame: a per-coordinate expect makes this test time out on a busy machine.
      expect(vertices.every(vertex => vertex.every(value => Number.isFinite(value) && Math.abs(value) <= 3.2))).toBe(true)
      expect(frame.lines.length).toBeLessThan(300)
      expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThan(6000)
      expect((frame.points ?? []).length).toBeLessThan(150)
      for (const surface of frame.surfaces ?? []) expect(surface.indices.every(i => i >= 0 && i < surface.vertices.length)).toBe(true)
    }
  })
  it('is deterministic and changes with the timeline and the controls', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 3)))
    for (const control of lesson.controls) {
      const other = lesson.defaults[control.key] === control.min ? control.max : control.min
      expect(JSON.stringify(lesson.build({ ...lesson.defaults, [control.key]: other }, 2))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    }
  })
  it('uses every legend colour and no colour outside the legend', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    for (const state of states) {
      const frame = lesson.build(state, 0.3 * TAU)
      const used = new Set([...frame.lines.map(line => line.color), ...(frame.surfaces ?? []).map(surface => surface.color), ...(frame.points ?? []).map(point => point.color)])
      for (const color of used) expect(legend.has(color)).toBe(true)
      if (state.ball) for (const color of legend) expect(used.has(color)).toBe(true)
    }
  })
  it('draws a strip narrow enough to stay embedded', () => {
    expect(HALF_WIDTH * BELT_LENGTH).toBeCloseTo(0.175, 12)
    for (const turns of [1, 2]) for (let i = 0; i <= 100; i++) expect(ribbonSelfIntersections(i / 100, turns, HALF_WIDTH)).toBe(0)
  })
  it('reads out the worked numbers of the essay', () => {
    for (const state of states) for (const fraction of FRACTIONS) {
      const items = lesson.readouts(state, fraction)
      expect(items.length).toBe(4)
      for (const item of items) { expect(item.label.length).toBeGreaterThan(0); expect(item.value.length).toBeGreaterThan(0); expect(item.value).not.toContain('NaN') }
    }
    expect(text(lesson.defaults, 0.5)).toEqual(['0.707 turns', '180.0° about (0.00, 1.00, 0.00)', '0 (even) · grazing at 180°', '0.0° · +1.000'])
    expect(text(lesson.defaults, 0)).toEqual(['2.000 turns', '0.0° (same frame)', '2 (even)', '0.0° · +1.000'])
    expect(text(lesson.defaults, 0.25)[0]).toBe('1.577 turns')
    expect(text(lesson.defaults, 1)).toEqual(['0.000 turns', '0.0° (same frame)', '0 (even)', '0.0° · +1.000'])
    expect(text(preset('One turn: stuck'), 0)).toEqual(['1.000 turns', '0.0° (same frame)', '1 (odd)', '0.0° · −1.000'])
    expect(text(preset('One turn: stuck'), 0.5)).toEqual(['0.354 turns', '180.0° about (0.00, 1.00, 0.00)', '0 · open path', '180.0° · 0.000'])
    expect(text(preset('One turn: stuck'), 0.25)[3]).toBe('90.0° · −0.707')
    expect(text(preset('One turn: stuck'), 1)[3]).toBe('360.0° · +1.000')
    expect(text(preset('Quarter-belt rung'), 0.5)[1]).toBe('120.0° about (−0.82, 0.58, 0.00)')
    expect(text(preset('Quarter-belt rung'), 0)[1]).toBe('180.0° about (0.00, 0.00, 1.00)')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, lesson.inspectionStart))
  })
  it('renders the plate with a title sentence that carries the measurement', () => {
    const plate = (params: typeof lesson.defaults, fraction: number) => renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))
    expect(plate(lesson.defaults, 0.5)).toContain('crosses the boundary of the rotation ball 0 times (even) and its lift closes at +1 on a circle of radius 0.707.')
    expect(plate(lesson.defaults, 0.25)).toContain('2 times (even)')
    expect(plate(lesson.defaults, 0.25)).toContain('radius 0.924')
    expect(plate(preset('One turn: stuck'), 0)).toContain('1 time (odd), its lift ends at w = −1.000 and the buckle has turned 0.0 degrees.')
    expect(plate(preset('One turn: stuck'), 0.25)).toContain('its lift ends at w = −0.707 and the buckle has turned 90.0 degrees.')
    expect(plate(lesson.defaults, 0.5)).not.toContain('NaN')
  })
  it('names existing params in every still', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      for (const key of Object.keys(still.params ?? {})) expect(Object.keys(lesson.defaults)).toContain(key)
    }
  })
})
