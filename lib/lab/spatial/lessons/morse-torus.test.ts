import { describe, expect, it } from 'vitest'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { criticalValues, radians, sublevelTopology, waterLevel } from '../models/morse-torus'
import type { SpatialFrame, SpatialParams } from '../types'
import { CRITICAL_BAND, MESH, WORLD_SCALE, lesson, stills } from './morse-torus'

const TAU = 2 * Math.PI
const FRACTIONS = [0, 0.05, 0.1, 0.225, 0.35, 0.5, 0.65, 0.775, 0.9, 1]
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
states.push({ tilt: 30, ratio: 0.5 }, { tilt: 90, ratio: 0.6 }, { tilt: 1, ratio: 0.2 })

const coordinates = (frame: SpatialFrame) => [
  ...frame.lines.flatMap(line => line.points), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices), ...(frame.points ?? []).map(point => point.position),
].flat()
const text = (params: SpatialParams, fraction: number) => lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('morse-torus lesson contract', () => {
  it('is the study registered for this slug and essay', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'morse-torus')
    expect(lesson.slug).toBe('morse-torus')
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('maths')
    expect(lesson.diagram).toBeTypeOf('function')
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges', () => {
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => preset.params)]) {
        if (!(control.key in params)) continue
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
      }
      expect(Object.keys(lesson.defaults)).toContain(control.key)
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(Object.keys(lesson.defaults)).toContain(key)
  })

  it('opens paused on a named stop, between the saddles', () => {
    const stops = lesson.stops ?? []
    expect(stops.length).toBeGreaterThanOrEqual(2)
    expect(stops.length).toBeLessThanOrEqual(4)
    expect(stops.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of stops) { expect(stop.fraction).toBeGreaterThanOrEqual(0); expect(stop.fraction).toBeLessThanOrEqual(1) }
    const { tilt, ratio } = lesson.defaults, alpha = radians(tilt)
    const level = waterLevel(lesson.inspectionStart ?? 0, alpha, ratio), values = criticalValues(alpha, ratio)
    expect(level).toBeGreaterThan(values[1])
    expect(level).toBeLessThan(values[2])
    expect(stops.map(stop => sublevelTopology(waterLevel(stop.fraction, alpha, ratio), alpha, ratio).name))
      .toEqual(['disc', 'cylinder', 'torus minus a disc', 'torus'])
  })

  it('builds finite geometry inside ±3.2 world units, within the object budgets', () => {
    for (const params of states) for (const fraction of FRACTIONS) {
      const frame = lesson.build(params, fraction * TAU)
      const values = coordinates(frame)
      expect(values.length).toBeGreaterThan(300)
      expect(values.every(value => Number.isFinite(value) && Math.abs(value) <= 3.2)).toBe(true)
      expect(frame.lines.length).toBeLessThanOrEqual(300)
      expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
      const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
      expect(triangles).toBeLessThanOrEqual(6000)
      for (const surface of frame.surfaces ?? []) {
        expect(surface.indices.length % 3).toBe(0)
        expect(surface.indices.length).toBeGreaterThan(0)
        expect(surface.indices.every(index => Number.isInteger(index) && index >= 0 && index < surface.vertices.length)).toBe(true)
      }
      for (const line of frame.lines) expect(line.points.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('is deterministic, including after another state has replaced the cached mesh', () => {
    const first = JSON.stringify(lesson.build(lesson.defaults, 2))
    lesson.build({ tilt: 12, ratio: 0.55 }, 4)
    lesson.readouts({ tilt: 77, ratio: 0.25 }, 0.3)
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(first)
    expect(text(lesson.defaults, 0.5)).toBe(text({ ...lesson.defaults }, 0.5))
  })

  it('uses every legend colour and no colour outside the legend', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    const used = new Set<string>()
    for (const params of states) for (const fraction of FRACTIONS) {
      const frame = lesson.build(params, fraction * TAU)
      for (const item of [...frame.lines, ...(frame.surfaces ?? []), ...(frame.points ?? [])]) used.add(item.color)
    }
    expect([...used].sort()).toEqual([...legend].sort())
    const entry = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const atEntry = new Set([...entry.lines, ...(entry.surfaces ?? []), ...(entry.points ?? [])].map(item => item.color))
    for (const colour of legend) expect(atEntry.has(colour)).toBe(true)
  })

  it('draws the water plane, the shoreline and the critical points where the model puts them', () => {
    const frame = lesson.build(lesson.defaults, 0.775 * TAU)
    const level = waterLevel(0.775, radians(60), 0.4)
    const shore = frame.lines.filter(line => line.color === '#eff8ff')
    expect(shore).toHaveLength(1)
    for (const point of shore[0].points) expect(point[1]).toBeCloseTo(WORLD_SCALE * level, 12)
    expect((frame.points ?? []).map(point => Number((point.position[1] / WORLD_SCALE).toFixed(3)))).toEqual([-1.266, -0.466, 0.466, 1.266])
    expect((frame.points ?? []).every(point => Math.abs(point.position[0]) < 1e-12)).toBe(true)
    // Lying flat there are no isolated critical points: two critical circles are drawn instead.
    const flat = lesson.build({ tilt: 0, ratio: 0.4 }, Math.PI)
    expect(flat.points).toEqual([])
    expect(flat.lines.filter(line => line.color === '#bef264' || line.color === '#ff9ec4')).toHaveLength(2)
  })

  it('reads out the level, the wet-mesh count, the Betti numbers and the critical heights', () => {
    expect(lesson.readouts(lesson.defaults, 0.5).map(item => item.value)).toEqual([
      '0.000 R', '578 − 1680 + 1102 = 0', '(1, 1, 0) cylinder · 2 loops round the tube', '−1.266, −0.466, +0.466, +1.266 R',
    ])
    expect(lesson.readouts(lesson.defaults, 0.225)[0].value).toBe('−0.866 R')
    expect(lesson.readouts(lesson.defaults, 0.775)[0].value).toBe('+0.866 R')
    expect(text(lesson.defaults, 0.225)).toContain('123 − 325 + 203 = +1')
    expect(text(lesson.defaults, 0.225)).toContain('(1, 0, 0) disc · 1 loop bounding a disc')
    expect(text(lesson.defaults, 0.775)).toContain('1031 − 3051 + 2019 = −1')
    expect(text(lesson.defaults, 0.775)).toContain('(1, 2, 0) torus minus a disc')
    expect(text(lesson.defaults, 1)).toContain(`${MESH.nTheta * MESH.nPhi} − 3456 + 2304 = 0`)
    expect(text(lesson.defaults, 1)).toContain('(1, 2, 1) whole torus · no shoreline')
    expect(text({ tilt: 30, ratio: 0.4 }, 0.5)).toContain('−0.900, −0.100, +0.100, +0.900 R')
    expect(text({ tilt: 90, ratio: 0.4 }, 0.5)).toContain('−1.400, −0.600, +0.600, +1.400 R')
    expect(text({ tilt: 2, ratio: 0.4 }, 0.225)).toContain('−0.435, −0.365, +0.365, +0.435 R')
    expect(text({ tilt: 2, ratio: 0.4 }, 0.225)).toContain('(1, 0, 0) disc')
    expect(text({ tilt: 2, ratio: 0.4 }, 0.5)).toContain('2 loops round the axis')
    expect(text({ tilt: 0, ratio: 0.4 }, 0.5)).toContain('two circles at −0.400 and +0.400 R, degenerate')
    expect(text({ tilt: 0, ratio: 0.4 }, 0.225)).toContain('−0.400 R, at a critical height')
    expect(text({ tilt: 0, ratio: 0.4 }, 0.225)).toContain('48 − 48 + 0 = 0')
    expect(text({ tilt: 0, ratio: 0.4 }, 0.5)).toContain('624 − 1776 + 1152 = 0')
    expect(text({ tilt: 0, ratio: 0.4 }, 0.775)).toContain('(1, 2, 1) whole torus')
    expect(text({ tilt: 90, ratio: 0.4 }, 0.5)).toContain('600 − 1752 + 1152 = 0')
    expect(text({ tilt: 90, ratio: 0.4 }, 0.775)).toContain('1043 − 3090 + 2046 = −1')
    expect(text({ tilt: 2, ratio: 0.4 }, 0.225)).toContain('59 − 128 + 70 = +1')
    expect(text({ tilt: 2, ratio: 0.4 }, 0.775)).toContain('1093 − 3230 + 2136 = −1')
    expect(text({ tilt: 30, ratio: 0.5 }, 0.5)).toContain('−1.000, 0.000, 0.000, +1.000 R')
    for (const params of states) for (const fraction of FRACTIONS) {
      const items = lesson.readouts(params, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) { expect(item.label.trim()).not.toBe(''); expect(item.value.trim()).not.toBe(''); expect(item.value).not.toMatch(/NaN|undefined|Infinity/) }
    }
  })

  it('states the entry measurement in the plate title', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement } = await import('react')
    const title = (params: SpatialParams, fraction: number) => renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))
    expect(title(lesson.defaults, 0.5)).toContain('At tilt 60° and water level 0.00 R the flooded part is a cylinder with Betti numbers (1, 1, 0) and Euler characteristic 0, bounded by 2 shoreline loops.')
    expect(title({ tilt: 90, ratio: 0.4 }, 0.775)).toContain('At tilt 90° and water level +1.00 R the flooded part is a torus minus a disc with Betti numbers (1, 2, 0) and Euler characteristic −1')
    expect(title({ tilt: 0, ratio: 0.4 }, 0.5)).toContain('Flat torus, degenerate: at water level 0.00 R the flooded part is a cylinder')
  })

  it('changes readouts and geometry with each control and with the timeline', () => {
    for (const control of lesson.controls) {
      const pushed = { ...lesson.defaults, [control.key]: control.max }
      expect(text(pushed, 0.5)).not.toBe(text(lesson.defaults, 0.5))
      expect(JSON.stringify(lesson.build(pushed, Math.PI))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
    }
    expect(text(lesson.defaults, 0.3)).not.toBe(text(lesson.defaults, 0.5))
  })

  it('never contradicts the closed-form stage outside the critical band', () => {
    for (const params of states) for (let n = 0; n <= 100; n++) {
      const alpha = radians(params.tilt), level = waterLevel(n / 100, alpha, params.ratio)
      if (criticalValues(alpha, params.ratio).some(value => Math.abs(value - level) < CRITICAL_BAND)) continue
      const stage = sublevelTopology(level, alpha, params.ratio)
      const shown = lesson.readouts(params, n / 100)
      expect(shown[1].value.endsWith(`= ${stage.euler > 0 ? '+' : stage.euler < 0 ? '−' : ''}${Math.abs(stage.euler)}`)).toBe(true)
      expect(shown[2].value.startsWith(`(${stage.betti.join(', ')})`)).toBe(true)
      expect(shown[0].value).not.toContain('critical')
    }
  })

  it('builds and reads out one frame in well under a 30 fps tick', () => {
    lesson.build(lesson.defaults, 1)
    const start = performance.now()
    for (let n = 0; n < 60; n++) { lesson.build(lesson.defaults, n * TAU / 60); lesson.readouts(lesson.defaults, n / 60) }
    expect((performance.now() - start) / 60).toBeLessThan(5)
  })

  it('declares stills that name existing controls and stay on the timeline', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    expect(new Set(stills.map(still => still.name)).size).toBe(stills.length)
    for (const still of stills) {
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      for (const [key, value] of Object.entries(still.params ?? {})) {
        const control = lesson.controls.find(item => item.key === key)
        expect(control).toBeDefined()
        expect(value).toBeGreaterThanOrEqual(control!.min)
        expect(value).toBeLessThanOrEqual(control!.max)
      }
    }
  })
})
