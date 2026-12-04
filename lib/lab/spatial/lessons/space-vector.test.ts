import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SCHEME, SPACE_VECTOR_LIMIT, SWITCH_STATES, clarke, frameAt, insideCube, legDuties, type Triple } from '../models/space-vector'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { SIDE, lesson, splitRuns, stills, toWorld } from './space-vector'

const TAU = 2 * Math.PI
const ROSE = '#ff9ec4', AMBER = '#ffc46b'
const FRACTIONS = [0, 1 / 12, 1 / 6, 0.37, 0.5, 0.731, 1]
const merged = (params: SpatialParams) => ({ ...lesson.defaults, ...params })
const settings = (): SpatialParams[] => {
  const all = [lesson.defaults, ...lesson.presets.map(preset => merged(preset.params))]
  for (const control of lesson.controls) for (const value of [control.min, control.max]) all.push(merged({ [control.key]: value }))
  for (const scheme of [0, 1, 2, 3]) for (const modulation of [0, 0.4, 1.3]) all.push({ modulation, scheme })
  return all
}
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points), ...(frame.points ?? []).map(point => point.position), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]
const colours = (frame: SpatialFrame) => new Set([
  ...frame.lines.map(line => line.color), ...(frame.points ?? []).map(point => point.color), ...(frame.surfaces ?? []).map(surface => surface.color),
])
const text = (params: SpatialParams, fraction?: number) => lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) => renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))

describe('space-vector lesson contract', () => {
  it('names the study, opens paused on a stop and keeps two to four of everything it should', () => {
    expect(lesson.slug).toBe('space-vector')
    expect(lesson.blogSlug).toBe('an-inverter-lives-on-the-corners-of-a-cube')
    expect(lesson.category).toBe('engineering')
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops!.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops!.length).toBeLessThanOrEqual(4)
    expect(lesson.stops!.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops!) { expect(stop.fraction).toBeGreaterThanOrEqual(0); expect(stop.fraction).toBeLessThanOrEqual(1) }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('electrical angle')
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)
  })

  it('keeps defaults and every preset inside the control ranges, with scheme values that are real choices', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => merged(preset.params))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
  })

  it('builds finite geometry inside ±3.2 within the object budgets for every setting and frame', () => {
    for (const params of settings()) for (const fraction of FRACTIONS) {
      const frame = lesson.build(params, fraction * TAU)
      const all = vertices(frame)
      expect(all.length).toBeGreaterThan(60)
      expect(all.every(vertex => vertex.every(value => Number.isFinite(value) && Math.abs(value) <= 3.2))).toBe(true)
      expect(frame.lines.length).toBeLessThan(300)
      expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
      expect((frame.points ?? []).length).toBeLessThan(150)
      const triangles = (frame.surfaces ?? []).reduce((count, surface) => count + surface.indices.length / 3, 0)
      expect(triangles).toBeLessThan(6000)
      for (const surface of frame.surfaces ?? []) expect(surface.indices.every(index => Number.isInteger(index) && index >= 0 && index < surface.vertices.length)).toBe(true)
    }
  })

  it('is deterministic and fast enough to run on every animation tick', () => {
    for (const params of settings()) {
      expect(JSON.stringify(lesson.build(params, 2.2))).toBe(JSON.stringify(lesson.build(params, 2.2)))
      expect(text(params, 0.35)).toBe(text(params, 0.35))
    }
    const started = performance.now()
    for (let i = 0; i < 300; i++) { lesson.build(lesson.defaults, TAU * i / 300); lesson.readouts(lesson.defaults, i / 300) }
    expect((performance.now() - started) / 300).toBeLessThan(5)
  })

  it('uses only legend colours, and shows every legend colour in at least one preset', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    const seen = new Set<string>()
    for (const params of settings()) for (const fraction of FRACTIONS) {
      for (const colour of colours(lesson.build(params, fraction * TAU))) { expect(legend.has(colour)).toBe(true); seen.add(colour) }
    }
    const inPresets = new Set<string>()
    for (const preset of lesson.presets) for (const colour of colours(lesson.build(merged(preset.params), 0))) inPresets.add(colour)
    for (const colour of colours(lesson.build(lesson.defaults, 0))) inPresets.add(colour)
    for (const colour of legend) expect(inPresets.has(colour)).toBe(true)
    expect(seen.size).toBe(legend.size)
  })

  it('names existing params in every still and includes a plate and a scene', () => {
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

describe('space-vector readouts', () => {
  it('opens on the worked frame of the essay', () => {
    const entry = text(lesson.defaults, lesson.inspectionStart)
    expect(entry).toContain('Sector 1 · 0.825 / 0.000 / 0.175')
    expect(entry).toContain('0.9125 / 0.0875 / 0.0875')
    expect(entry).toContain('0.9763 · inside the cube (limit M = 1.155)')
    expect(entry).toContain('0.953 V_dc · 86.4% of six-step')
    expect(lesson.readouts(lesson.defaults, 0).length).toBe(4)
  })

  it('returns non-empty strings that follow the controls and the timeline', () => {
    for (const params of settings()) for (const fraction of FRACTIONS) {
      const items = lesson.readouts(params, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) {
        expect(item.label.length).toBeGreaterThan(0)
        expect(item.value.length).toBeGreaterThan(0)
        expect(item.value).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
    expect(text(lesson.defaults, 0)).not.toBe(text(lesson.defaults, 1 / 12))
    expect(text(lesson.defaults, 1 / 12)).toContain('Sector 1 · 0.476 / 0.476 / 0.047')
    expect(text(lesson.defaults, 1 / 12)).toContain('0.9763 / 0.5000 / 0.0237')
    expect(text(lesson.defaults, 1 / 6)).toContain('Sector 2 · 0.825 / 0.000 / 0.175')
    expect(text(lesson.defaults, 1 / 6)).toContain('0.9125 / 0.9125 / 0.0875')
    for (const control of lesson.controls) expect(text(merged({ [control.key]: control.min }), 0)).not.toBe(text(lesson.defaults, 0))
  })

  it('reports each preset the way the essay quotes it', () => {
    const byLabel = (label: string) => merged(lesson.presets.find(preset => preset.label === label)!.params)
    const limit = text(byLabel('Sine PWM at its limit (M = 1)'), 0)
    expect(limit).toContain('1.0000 / 0.2500 / 0.2500')
    expect(limit).toContain('1.0000 · inside the cube (limit M = 1.000)')
    expect(limit).toContain('0.866 V_dc · 78.5% of six-step')
    const overdriven = text(byLabel('Sine PWM overdriven (M = 1.1)'), 0)
    expect(overdriven).toContain('1.0500 / 0.2250 / 0.2250')
    expect(overdriven).toContain('1.0500 · outside the cube (limit M = 1.000)')
    expect(overdriven).toContain('0.922 V_dc of 0.953 asked · clipped')
    const vector = text(byLabel('Space vector at its limit (M = 1.155)'), 1 / 12)
    expect(vector).toContain('Sector 1 · 0.500 / 0.500 / 0.000')
    expect(vector).toContain('1.0000 / 0.5000 / 0.0000')
    expect(vector).toContain('1.0000 · inside the cube (limit M = 1.155)')
    expect(vector).toContain('1.000 V_dc · 90.7% of six-step')
    const third = text(byLabel('Third harmonic, M = 1.1'), 0)
    expect(third).toContain('0.9583 / 0.1333 / 0.1333')
    expect(third).toContain('0.9763 · inside the cube (limit M = 1.155)')
    expect(text({ modulation: 1.1, scheme: SCHEME.discontinuous }, 0)).toContain('1.0000 / 0.1750 / 0.1750')
    expect(text({ modulation: 1.16, scheme: SCHEME.minMax }, 0)).toContain('outside the cube')
    expect(text({ modulation: 1.15, scheme: SCHEME.minMax }, 0)).toContain('inside the cube')
  })
})

describe('space-vector scene geometry', () => {
  it('maps duty space to the world by a rigid rotation and scale with the diagonal vertical', () => {
    toWorld([0.5, 0.5, 0.5]).forEach(value => expect(value).toBeCloseTo(0, 12))
    const bottom = toWorld([0, 0, 0]), top = toWorld([1, 1, 1])
    expect(bottom[0]).toBeCloseTo(0, 12)
    expect(bottom[2]).toBeCloseTo(0, 12)
    expect(top[1] - bottom[1]).toBeCloseTo(SIDE * Math.sqrt(3), 12)
    // The 000 corner rests just above the floor grid at y = −2.35.
    expect(bottom[1]).toBeGreaterThan(-2.35)
    expect(bottom[1]).toBeLessThan(-2.3)
    for (const p of SWITCH_STATES) for (const q of SWITCH_STATES) {
      const a = toWorld(p), b = toWorld(q)
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeCloseTo(SIDE * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 12)
    }
    // Top view is the usual hexagon: world x is α, the screen's up direction (−z) is β, y carries the zero sequence.
    for (const d of [[1, 0, 0], [1, 1, 0], [0.3, 0.9, 0.1]] as Triple[]) {
      const { alpha, beta, zero } = clarke(d), [x, y, z] = toWorld(d)
      expect(x).toBeCloseTo(SIDE * Math.sqrt(1.5) * alpha, 12)
      expect(-z).toBeCloseTo(SIDE * Math.sqrt(1.5) * beta, 12)
      expect(y).toBeCloseTo(SIDE * Math.sqrt(3) * (zero - 0.5), 12)
    }
    // A proper rotation, not a mirror: a × b = c for the three duty axes.
    const [ex, ey, ez] = [[1, 0.5, 0.5], [0.5, 1, 0.5], [0.5, 0.5, 1]].map(d => toWorld(d as Triple).map(value => value / (SIDE / 2)))
    const cross = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]]
    cross.forEach((value, i) => expect(value).toBeCloseTo(ez[i], 12))
  })

  it('puts the marker on the model point and closes the dwell construction on it', () => {
    for (const params of settings()) for (const fraction of FRACTIONS) {
      const frame = lesson.build(params, fraction * TAU)
      const state = frameAt(params.scheme as 0, params.modulation, fraction * TAU)
      const marker = frame.points![frame.points!.length - 1]
      toWorld(state.duty).forEach((value, i) => expect(marker.position[i]).toBeCloseTo(value, 12))
      expect(marker.color).toBe(state.inside ? AMBER : ROSE)
      // T1·first + T2·second + t111·(1,1,1) lands on the duty point, whatever the scheme.
      const rebuilt = [0, 1, 2].map(i => state.t1 * state.first[i] + state.t2 * state.second[i] + state.t111) as Triple
      rebuilt.forEach((value, i) => expect(value).toBeCloseTo(state.duty[i], 12))
    }
  })

  it('keeps the min-max path inside the cube where the sine path of the same M pokes out of six faces', () => {
    const lineColours = (params: SpatialParams) => lesson.build(params, 0).lines.map(line => line.color)
    expect(lineColours({ modulation: 1.1, scheme: SCHEME.sine }).filter(colour => colour === ROSE).length).toBe(6)
    expect(lineColours({ modulation: 1, scheme: SCHEME.sine })).not.toContain(ROSE)
    expect(lineColours({ modulation: SPACE_VECTOR_LIMIT, scheme: SCHEME.minMax }).filter(colour => colour === ROSE).length).toBe(6)
    for (const scheme of [SCHEME.thirdHarmonic, SCHEME.minMax, SCHEME.discontinuous]) {
      // The only rose in these frames is the ghost of the sine circle in the mid-plane.
      const frame = lesson.build({ modulation: 1.1, scheme }, 0)
      for (const line of frame.lines.filter(item => item.color === ROSE)) expect(line.points.every(point => Math.abs(point[1]) < 1e-9)).toBe(true)
      expect(frame.lines.filter(item => item.color === AMBER && (item.opacity ?? 0.9) > 0.5).length).toBeGreaterThanOrEqual(1)
    }
    expect(lineColours({ modulation: 1.2, scheme: SCHEME.minMax }).filter(colour => colour === ROSE).length).toBeGreaterThan(6)
  })

  it('splits a path exactly where it crosses a face', () => {
    const circle = Array.from({ length: 361 }, (_, i) => legDuties(SCHEME.sine, 1.1, TAU / 12 + TAU * i / 360))
    const runs = splitRuns(circle)
    expect(runs.filter(run => !run.inside).length).toBe(6)
    for (const run of runs.filter(item => !item.inside)) {
      for (const end of [run.points[0], run.points[run.points.length - 1]]) {
        expect(Math.min(...end.map(value => Math.min(Math.abs(value), Math.abs(value - 1))))).toBeLessThan(1e-4)
      }
      expect(run.points.slice(1, -1).every(point => !insideCube(point))).toBe(true)
    }
    // Sine PWM at M = 1.1 is outside for acos(1/1.1) = 24.6° either side of each of its six peaks: 82% of the cycle.
    const outside = runs.filter(run => !run.inside).reduce((sum, run) => sum + run.points.length - 2, 0)
    expect(outside / 360).toBeCloseTo(6 * 2 * Math.acos(1 / 1.1) / TAU, 1)
    expect(100 * 6 * 2 * Math.acos(1 / 1.1) / TAU).toBeCloseTo(82, 0)
    expect(splitRuns(circle.map(() => [0.5, 0.5, 0.5] as Triple)).length).toBe(1)
  })
})

describe('space-vector plate', () => {
  it('states the entry measurement in its title and prints the same numbers as the readouts', () => {
    const svg = plate(lesson.defaults, 0)
    expect(svg).toContain('<title>At 0° with M = 1.100 and min-max injection, sector 1: T1 = 0.825, T2 = 0.000, T0 = 0.175. Leg duties 0.9125, 0.0875, 0.0875.</title>')
    expect(svg).toContain('viewBox="0 0 320 278"')
    for (const fragment of ['0.825', '0.175', '0.0875', '1.155', 'sector ']) expect(svg).toContain(fragment)
    expect(plate(lesson.defaults, 1 / 12)).toContain('At 30° with M = 1.100 and min-max injection, sector 1: T1 = 0.476, T2 = 0.476, T0 = 0.047.')
    expect(plate({ modulation: SPACE_VECTOR_LIMIT, scheme: SCHEME.minMax }, 1 / 12)).toContain('T1 = 0.500, T2 = 0.500, T0 = 0.000. Leg duties 1.0000, 0.5000, 0.0000.')
    expect(plate({ modulation: 1.1, scheme: SCHEME.sine }, 0)).toContain('sine PWM, sector 1: T1 = 0.825, T2 = 0.000, T0 = 0.175. Leg duties 1.0500, 0.2250, 0.2250.')
  })

  it('renders every setting and frame without a NaN, and never sets text below 11', () => {
    for (const params of settings()) for (const fraction of FRACTIONS) {
      const svg = plate(params, fraction)
      expect(svg).not.toMatch(/NaN|undefined|Infinity/)
      for (const match of svg.matchAll(/font-size="([\d.]+)"/g)) expect(Number(match[1])).toBeGreaterThanOrEqual(11)
      expect(plate(params, fraction)).toBe(svg)
    }
    expect(plate(lesson.defaults, 0)).not.toBe(plate(lesson.defaults, 0.4))
    expect(plate(lesson.defaults, 0)).not.toBe(plate({ ...lesson.defaults, modulation: 0.6 }, 0))
  })
})
