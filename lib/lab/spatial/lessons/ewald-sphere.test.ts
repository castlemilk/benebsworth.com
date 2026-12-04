import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { TAU } from '../geometry'
import { experimentFrom, sphereState } from '../models/ewald-sphere'
import type { SpatialFrame, SpatialParams } from '../types'
import { COPPER_111_ANGLE, DRAWN_POINTS, EXTRA_POINTS, FRAME_RADIUS, drawnCount, lesson, stills } from './ewald-sphere'

const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
const fractions = [0, 0.137, lesson.inspectionStart!, 0.5, 0.8123, 1]
const coordinates = (frame: SpatialFrame) => [
  ...frame.lines.flatMap(line => line.points), ...(frame.points ?? []).map(point => point.position), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
].flat()
const text = (params: SpatialParams, fraction?: number) => lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Ewald sphere lesson contract', () => {
  it('opens on copper 111 at 71.87° and names that frame as a stop', () => {
    expect(lesson.slug).toBe('ewald-sphere')
    expect(lesson.blogSlug).toBe('a-still-crystal-barely-diffracts')
    expect(lesson.inspectionStart! * 360).toBeCloseTo(71.87, 2)
    expect(lesson.inspectionStart).toBe(COPPER_111_ANGLE / TAU)
    expect(lesson.stops!.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.stops!.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops!.length).toBeLessThanOrEqual(4)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
  })
  it('keeps defaults and presets on the control grid', () => {
    for (const control of lesson.controls) for (const params of states) {
      const value = params[control.key]
      expect(value).toBeGreaterThanOrEqual(control.min)
      expect(value).toBeLessThanOrEqual(control.max)
      expect(Math.abs((value - control.min) / control.step - Math.round((value - control.min) / control.step))).toBeLessThan(1e-6)
      if (control.choices) expect(control.choices.some(choice => choice.value === value)).toBe(true)
    }
  })
  it('builds finite, bounded, deterministic frames inside the object budgets', () => {
    const extremes = lesson.controls.flatMap(control => [control.min, control.max].map(value => ({ ...lesson.defaults, [control.key]: value })))
    for (const params of [...states, ...extremes, { radiation: 1, centring: 0, a: 6, tolerance: 30 }, { radiation: 2, centring: 0, a: 6, tolerance: 30 }]) for (const fraction of fractions) {
      const frame = lesson.build(params, fraction * TAU)
      const values = coordinates(frame)
      expect(values.length).toBeGreaterThan(300)
      expect(values.every(value => Number.isFinite(value) && Math.abs(value) <= 3.2)).toBe(true)
      expect(JSON.stringify(lesson.build(params, fraction * TAU))).toBe(JSON.stringify(frame))
      expect(frame.lines.length).toBeLessThan(300)
      expect(frame.points!.length).toBeLessThanOrEqual(DRAWN_POINTS + EXTRA_POINTS + 2)
      expect(frame.surfaces!.reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThan(6000)
      for (const surface of frame.surfaces!) expect(surface.indices.every(index => index >= 0 && index < surface.vertices.length)).toBe(true)
    }
  })
  it('uses every legend colour and no colour outside the legend', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    for (const params of states) for (const fraction of fractions) {
      const frame = lesson.build(params, fraction * TAU)
      for (const item of [...frame.lines, ...frame.points!, ...frame.surfaces!]) expect(legend.has(item.color)).toBe(true)
    }
    const entry = lesson.build(lesson.defaults, lesson.inspectionStart! * TAU)
    const used = new Set([...entry.lines, ...entry.points!, ...entry.surfaces!].map(item => item.color))
    for (const colour of legend) expect(used.has(colour)).toBe(true)
  })
  it('draws excited points on the sphere and the whole copper pattern inside the limiting sphere', () => {
    const frame = lesson.build(lesson.defaults, lesson.inspectionStart! * TAU)
    const amber = frame.points!.filter(point => point.color === '#ffc46b')
    expect(amber).toHaveLength(2)
    // Sphere radius is half the frame radius and its centre is that far upstream of the origin.
    for (const { position: [x, y, z] } of amber) expect(Math.hypot(x + FRAME_RADIUS / 2, y, z)).toBeCloseTo(FRAME_RADIUS / 2, 9)
    expect(amber[0].position[1]).toBeCloseTo(-amber[1].position[1], 12)
    expect(frame.points!.filter(point => point.color === '#7edecf')).toHaveLength(25)
    expect(frame.points!).toHaveLength(112 + 2)
    const { record } = experimentFrom(lesson.defaults)
    expect(drawnCount(record.families)).toBe(112)
    expect(drawnCount(experimentFrom({ ...lesson.defaults, radiation: 1 }).record.families)).toBe(112)
    // At the full turn every recorded point is teal and the 44 blind ones stay white, plus the origin.
    const end = lesson.build(lesson.defaults, TAU)
    expect(end.points!.filter(point => point.color === '#7edecf')).toHaveLength(68)
    expect(end.points!.filter(point => point.color === '#eff8ff')).toHaveLength(45)
  })
  it('draws the electron sphere as a nearly flat cap through the origin', () => {
    const params = { ...lesson.defaults, ...lesson.presets[3].params }
    const frame = lesson.build(params, 0)
    const xs = frame.surfaces![0].vertices.map(vertex => vertex[0])
    expect(Math.max(...xs)).toBeCloseTo(0, 12)
    expect(Math.min(...xs)).toBeGreaterThan(-0.11)
    expect(frame.points!.filter(point => point.color === '#ffc46b')).toHaveLength(20)
  })
  it('reports readouts that follow the controls and the timeline', () => {
    const entry = text(lesson.defaults, lesson.inspectionStart)
    expect(entry).toContain('2 · 111 and 11−1 · 2θ 43.32° · d 2.087 Å')
    expect(entry).toContain('27 of 112 by 71.87°')
    expect(entry).toContain('112 reflections, d ≥ 0.770 Å')
    expect(entry).toContain('68 of 112 excited · lit 12.5% of the turn')
    expect(text(lesson.defaults)).toBe(entry)
    expect(text(lesson.defaults, 0)).toContain('0 · nearest −420 misses by 0.0688 Å⁻¹')
    expect(text(lesson.defaults, 1)).toContain('68 of 112 by 360.00°')
    const iron = text({ ...lesson.defaults, ...lesson.presets[1].params }, 1)
    expect(iron).toContain('86 reflections')
    expect(iron).toContain('52 of 86 by 360.00°')
    const moly = text({ ...lesson.defaults, ...lesson.presets[2].params }, 1)
    expect(moly).toContain('1,066 reflections, d ≥ 0.355 Å')
    expect(moly).toContain('664 of 1,066 excited')
    const electrons = text({ ...lesson.defaults, ...lesson.presets[3].params }, 0)
    expect(electrons).toContain('20 · lowest 020 · 2θ 0.80° · d 1.807 Å')
    expect(electrons).toContain('2.51 × 10⁷ reflections, d ≥ 0.0125 Å')
    expect(electrons).toContain('of 1,362 within 3 Å⁻¹')
    expect(electrons).toContain('lit 100.0% of the turn')
    // 1,352 points cross the sphere; 00±2 and 00±4 sit on the axis inside the tolerance and never cross.
    expect(electrons).toContain('1,356 of 1,362 within 3 Å⁻¹ excited')
    expect(electrons).not.toContain('cross')
    for (const params of states) for (const fraction of fractions) {
      const items = lesson.readouts(params, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) { expect(item.label.length).toBeGreaterThan(0); expect(item.value.length).toBeGreaterThan(0) }
    }
  })
  it('names the entry stop by its angle, because 111 is on the sphere only for copper in Cu Kα1', () => {
    const entryStop = lesson.stops!.find(stop => stop.fraction === lesson.inspectionStart)!
    expect(entryStop.label).toBe('Turned 71.87°')
    for (const stop of lesson.stops!) expect(stop.label).not.toMatch(/111|Cu /)
    expect(text(lesson.defaults, entryStop.fraction)).toContain('2 · 111 and 11−1')
    for (const preset of lesson.presets!.slice(1)) expect(text({ ...lesson.defaults, ...preset.params }, entryStop.fraction)).not.toMatch(/· 111 | 111 and/)
  })
  it('renders a plate whose title states the same measurement', () => {
    const plate = (params: SpatialParams, fraction: number) => renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))
    const entry = plate(lesson.defaults, lesson.inspectionStart!)
    expect(entry).toContain('At rotation 71.87°, 2 reflections lie on the Ewald sphere (111 and 11−1, lowest at 2θ 43.32°) and 27 of 112 have been recorded this turn.')
    expect(entry).toContain('Something diffracts for 12.5% of a full turn.')
    expect(plate(lesson.defaults, 1)).toContain('At rotation 360.00°, no reflection lies on the Ewald sphere and 68 of 112 have been recorded this turn.')
    expect(plate(lesson.defaults, 0)).not.toBe(entry)
    for (const params of states) expect(plate(params, 0.3)).not.toMatch(/NaN|Infinity|undefined/)
    expect(entry).not.toMatch(/NaN|Infinity|undefined/)
  })
  it('names existing parameters in every still and stays fast', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(key in lesson.defaults).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
    for (const params of states) {
      lesson.build(params, 1)
      const began = performance.now()
      for (let i = 0; i < 50; i++) { lesson.build(params, i * 0.1); lesson.readouts(params, i / 50) }
      expect((performance.now() - began) / 50).toBeLessThan(5)
    }
    const setup = experimentFrom(lesson.defaults)
    expect(sphereState(setup.record.reflections, setup.a, setup.lambda, setup.tolerance, COPPER_111_ANGLE).excited).toHaveLength(2)
  })
})
