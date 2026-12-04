import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { formatAngle } from '../../../../components/lab/spatial/diagrams/intermediate-axis'
import { TAU } from '../geometry'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { RUN_STEPS, study, type SpinAxis } from '../models/intermediate-axis'
import type { SpatialFrame, SpatialParams } from '../types'
import { lesson, stills } from './intermediate-axis'

const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of control.choices ? control.choices.map(choice => choice.value) : [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push({ stem: 0.4, tilt: 10, axis: 2 }, { stem: 1.4, tilt: 0.01, axis: 2 }, { stem: 1.4, tilt: 10, axis: 3 }, { stem: 0.4, tilt: 0.01, axis: 1 })
const fractions = [0, 0.1, 0.25, 0.37, 0.5, 0.75, 0.93, 1]
const text = (params: SpatialParams, fraction?: number) => lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const coordinates = (frame: SpatialFrame) => [
  ...frame.lines.flatMap(line => line.points), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices), ...(frame.points ?? []).map(point => point.position),
].flat()
const plate = (params: SpatialParams, fraction: number) => renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))
const plateTitle = (params: SpatialParams, fraction: number) => /<title>([^<]*)<\/title>/.exec(plate(params, fraction))![1]

describe('intermediate-axis lesson contract', () => {
  it('is registered under the slugs the collection expects', () => {
    const entry = GRADUATE_STUDIES.find(item => item.slug === 'intermediate-axis')
    expect(lesson.slug).toBe(entry?.slug)
    expect(lesson.blogSlug).toBe(entry?.blogSlug)
    expect(lesson.category).toBe('physics')
  })

  it('keeps defaults and every preset inside the control ranges, on allowed choices', () => {
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    for (const control of lesson.controls) for (const params of [lesson.defaults, ...lesson.presets.map(preset => preset.params)]) {
      const value = params[control.key]
      expect(value).toBeGreaterThanOrEqual(control.min)
      expect(value).toBeLessThanOrEqual(control.max)
      if (control.choices) expect(control.choices.map(choice => choice.value)).toContain(value)
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
  })

  it('opens paused on a named stop and names two to four stops', () => {
    expect(lesson.stops!.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops!.length).toBeLessThanOrEqual(4)
    expect(lesson.stops!.map(stop => stop.fraction)).toContain(lesson.inspectionStart)
    for (const stop of lesson.stops!) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
      // Every stop lands exactly on an RK4 sample, so the stop frames carry no interpolation error.
      expect(Number.isInteger(stop.fraction * RUN_STEPS)).toBe(true)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('builds finite geometry inside ±3 world units within the object budgets', () => {
    for (const params of states) for (const fraction of fractions) {
      const frame = lesson.build(params, fraction * TAU)
      const values = coordinates(frame)
      expect(values.length).toBeGreaterThan(500)
      expect(values.every(Number.isFinite)).toBe(true)
      expect(Math.max(...values.map(Math.abs))).toBeLessThanOrEqual(3)
      expect(frame.lines.length).toBeLessThan(300)
      expect(frame.points!.length).toBeLessThan(150)
      expect(frame.surfaces!.reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThan(6000)
      for (const surface of frame.surfaces!) expect(surface.indices.every(index => Number.isInteger(index) && index >= 0 && index < surface.vertices.length)).toBe(true)
      for (const line of frame.lines) expect(line.points.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('is deterministic and does not mutate its cached stage between calls', () => {
    for (const params of states.slice(0, 5)) for (const fraction of [0, 0.25, 0.6]) {
      const first = JSON.stringify(lesson.build(params, fraction * TAU))
      lesson.build(params, 0.9 * TAU)
      expect(JSON.stringify(lesson.build({ ...params }, fraction * TAU))).toBe(first)
    }
  })

  it('uses every legend colour and no colour outside the legend', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      const frame = lesson.build(params, lesson.inspectionStart! * TAU)
      const used = new Set([...frame.lines.map(line => line.color), ...frame.surfaces!.map(surface => surface.color), ...frame.points!.map(point => point.color)])
      expect([...used].filter(color => !legend.has(color))).toEqual([])
      expect([...legend].filter(color => !used.has(color))).toEqual([])
    }
  })

  it('moves the handle and the momentum marker with the timeline and with each control', () => {
    const base = JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.3 * TAU))).not.toBe(base)
    for (const control of lesson.controls) {
      const other = control.choices ? control.choices.find(choice => choice.value !== lesson.defaults[control.key])!.value : control.max
      expect(JSON.stringify(lesson.build({ ...lesson.defaults, [control.key]: other }, 0.25 * TAU))).not.toBe(base)
      expect(text({ ...lesson.defaults, [control.key]: other }, 0.25)).not.toBe(text(lesson.defaults, 0.25))
    }
  })

  it('is genuinely three-dimensional: the two separatrix circles coincide from the front and split from above', () => {
    const frame = lesson.build(lesson.defaults, 0.25 * TAU)
    const rose = frame.lines.filter(line => line.color === '#ff9ec4')
    expect(rose.length).toBe(2)
    const [first, second] = rose.map(line => line.points)
    const centre = first.reduce((sum, p) => sum + p[0], 0) / first.length
    // Mirror images in x about the sphere's centre, with equal y and z: identical outlines in the front view.
    first.forEach((p, i) => {
      expect(p[0] - centre).toBeCloseTo(-(second[i][0] - centre), 9)
      expect(p[1]).toBeCloseTo(second[i][1], 12)
      expect(p[2]).toBeCloseTo(second[i][2], 12)
    })
    expect(Math.max(...first.map((p, i) => Math.abs(p[0] - second[i][0])))).toBeGreaterThan(0.5)
  })

  it('keeps build and readouts fast enough for the 30 fps timeline', () => {
    lesson.build(lesson.defaults, 1)
    const started = performance.now()
    for (let i = 0; i < 200; i++) {
      lesson.build(lesson.defaults, TAU * i / 200)
      lesson.readouts(lesson.defaults, i / 200)
    }
    expect((performance.now() - started) / 200).toBeLessThan(5)
  })
})

describe('intermediate-axis readouts', () => {
  it('returns three or four non-empty strings for every state and frame', () => {
    for (const params of states) for (const fraction of fractions) {
      const items = lesson.readouts(params, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) {
        expect(item.label.length).toBeGreaterThan(3)
        expect(item.value.length).toBeGreaterThan(3)
        expect(`${item.label}${item.value}`).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
  })

  it('reads the worked numbers of the essay on entry', () => {
    const entry = text(lesson.defaults)
    expect(entry).toContain('3.00 : 8.00 : 11.00')
    expect(entry).toContain('unstable: tilt grows ×69.1 per turn (λ/Ω = 0.674)')
    expect(entry).toContain('one every 2.53 turns, from K(k) = 5.359')
    expect(entry).toContain('90.0° after 1.27 turns')
    expect(text(lesson.defaults)).toBe(text(lesson.defaults, lesson.inspectionStart))
  })

  it('follows the timeline through upright, inverted and back', () => {
    expect(text(lesson.defaults, 0)).toContain('1.00° after 0.00 turns')
    expect(text(lesson.defaults, 0.5)).toContain('179.0° after 2.53 turns')
    expect(text(lesson.defaults, 0.75)).toContain('90.0° after 3.80 turns')
    expect(text(lesson.defaults, 1)).toContain('1.00° after 5.06 turns')
  })

  it('reports the presets the essay asks the reader to try', () => {
    const preset = (label: string) => ({ ...lesson.defaults, ...lesson.presets.find(item => item.label === label)!.params })
    const long = text(preset('Same spin on the long axis'), 0.25)
    expect(long).toContain('stable: one wobble every 1.48 turns')
    expect(long).toContain('none: axis stays 0.93° to 1.00° from L')
    expect(long).toContain('0.95° after 1.27 turns')
    const straighter = text(preset('Released 100× straighter'), 0.25)
    expect(straighter).toContain('one every 4.70 turns, from K(k) = 9.964')
    expect(straighter).toContain('90.0° after 2.35 turns')
    const symmetric = text(preset('Nearly symmetric handle'), 0.25)
    expect(symmetric).toContain('7.59 : 8.00 : 15.59')
    expect(symmetric).toContain('unstable: tilt grows ×2.78 per turn (λ/Ω = 0.163)')
    expect(symmetric).toContain('one every 8.37 turns')
    const flat = text({ ...lesson.defaults, axis: 3 }, 0.25)
    expect(flat).toContain('stable: one wobble every 1.00 turns')
    expect(flat).toContain('none: axis stays 0.37° to 1.00° from L')
    expect(text({ ...lesson.defaults, tilt: 0.1 })).toContain('one every 3.62 turns, from K(k) = 7.661')
    expect(text({ ...lesson.defaults, tilt: 10 })).toContain('one every 1.45 turns, from K(k) = 3.082')
  })

  it('formats angles with enough digits at every scale', () => {
    expect([0.00375, 0.01, 0.927, 1, 9.99, 90, 179].map(formatAngle)).toEqual(['0.004', '0.010', '0.93', '1.00', '9.99', '90.0', '179.0'])
  })

  it('holds the integrator drift below the bound quoted in the model boundary', () => {
    for (const control of lesson.controls) expect(lesson.controls.filter(item => item.key === control.key).length).toBe(1)
    for (const params of states) {
      const { run } = study(params.stem, params.tilt, Math.round(params.axis) as SpinAxis)
      expect(run.energyDrift).toBeLessThan(1e-8)
      expect(run.momentumDrift).toBeLessThan(1e-8)
      expect(run.labDrift).toBeLessThan(1e-7)
    }
    expect(lesson.limitation).toContain('2,400 steps')
    expect(RUN_STEPS).toBe(2400)
  })
})

describe('intermediate-axis plate and stills', () => {
  it('states the current measurement in the plate title', () => {
    expect(plateTitle(lesson.defaults, 0.25)).toBe('After 1.27 turns the spun axis is 90.0° from L. About the intermediate axis the handle flips every 2.53 turns and a small tilt grows 69.1 times per turn.')
    expect(plateTitle({ ...lesson.defaults, axis: 1 }, 0.25)).toBe('After 1.27 turns the spun axis is 0.95° from L. About the smallest axis it never flips: the axis stays between 0.93° and 1.00° from L.')
    expect(plateTitle({ ...lesson.defaults, tilt: 0.01 }, 0.5)).toContain('After 4.70 turns the spun axis is 180.0° from L.')
  })

  it('renders a self-contained plate with a cursor at the current frame for every state', () => {
    for (const params of states) for (const fraction of [0, 0.25, 0.8, 1]) {
      const svg = plate(params, fraction)
      expect(svg).toContain('viewBox="0 0 320 278"')
      expect(svg).not.toMatch(/NaN|undefined|Infinity/)
      const sizes = [...svg.matchAll(/font-size="(\d+)"/g)].map(match => Number(match[1]))
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11)
      // The cursor is the only path stroked in ink at x = 36 + 270 × fraction.
      expect(svg).toContain(`M${36 + 270 * fraction} `)
    }
  })

  it('declares two or three stills that name existing parameters, with a plate among them', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    expect(new Set(stills.map(still => still.name)).size).toBe(stills.length)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z][a-z0-9-]*$/)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      for (const [key, value] of Object.entries(still.params ?? {})) {
        const control = lesson.controls.find(item => item.key === key)
        expect(control, `still ${still.name} names unknown parameter ${key}`).toBeDefined()
        expect(value).toBeGreaterThanOrEqual(control!.min)
        expect(value).toBeLessThanOrEqual(control!.max)
      }
    }
  })
})
