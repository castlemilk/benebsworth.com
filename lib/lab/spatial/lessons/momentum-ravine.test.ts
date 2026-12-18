import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MomentumRavineDiagram } from '../../../../components/lab/spatial/diagrams/momentum-ravine'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { ENTRY_FRACTION, ITERATIONS, START, momentumRavineState } from '../models/momentum-ravine'
import type { SpatialParams } from '../types'
import { FLOOR, GAUGE_X, HEIGHT, SCALE, X_MAX, X_MIN, Y_HALF, lesson, stills } from './momentum-ravine'

const TAU = 2 * Math.PI
const AMBER = '#f5a623'
const VIOLET = '#b392ff'
const presetParams = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presetParams]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control box and a few awkward interior states (marginal step, mild ravine).
states.push(
  { logKappa: 3, stepFactor: 1.2, momentumOffset: 0.95 },
  { logKappa: 0.5, stepFactor: 0.2, momentumOffset: -1 },
  { logKappa: 3, stepFactor: 0.2, momentumOffset: 0.95 },
  { logKappa: 2, stepFactor: 1.01, momentumOffset: 0 },
  { logKappa: 1, stepFactor: 1, momentumOffset: 0 },
)
const fractions = [0, 4 / ITERATIONS, 0.13, 0.25, 0.5, 0.72, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(MomentumRavineDiagram, { params, fraction }))

describe('momentum ravine spatial lesson contract', () => {
  it('matches the graduate-studies entry and configures plate, stops, camera and controls', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'momentum-ravine')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(MomentumRavineDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(ENTRY_FRACTION)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('k = 0 to 120')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    // 3.71 is the steep offset, not a height on the loss surface: the loss itself rises 9.70-fold.
    expect(lesson.explanation).toContain('3.71 times its starting offset')
    expect(lesson.explanation).toContain('9.70-fold')
    expect(lesson.explanation).not.toContain('starting height')
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control bounds and on exact slider steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...presetParams]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const ticks = (value - control.min) / control.step
        expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === value)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
  })

  it('builds finite geometry inside ±3 within object budgets for every state and frame', () => {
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
        expect(extent).toBeLessThanOrEqual(3)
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

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)),
    )
    // A different parameter set every tick, so nothing is served from the model's cache.
    const tick = (i: number) => {
      const heavy = { logKappa: 3, stepFactor: 0.2 + i * 0.01, momentumOffset: 0.95 }
      const phase = (((i % 20) + 1) / 21) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    for (let i = 20; i < 30; i++) tick(i) // let the JIT settle before timing
    const started = performance.now()
    for (let i = 0; i < 20; i++) tick(i)
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    const coloursOf = (params: SpatialParams, fraction: number) => {
      const frame = lesson.build(params, fraction * TAU)
      return [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
    }
    for (const params of states) {
      for (const color of coloursOf(params, ENTRY_FRACTION)) expect(legend.has(color)).toBe(true)
    }
    const used = new Set(coloursOf(lesson.defaults, lesson.inspectionStart ?? 0))
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('draws the scene the comment describes: start on the left, minimum on the floor, walls up', () => {
    const state = momentumRavineState({ logKappa: 2, stepFactor: 1, momentumOffset: 0 }, ENTRY_FRACTION)
    const frame = lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)
    const dots = frame.points ?? []
    const mid = (X_MIN + X_MAX) / 2
    // The large amber and violet dots are the current iterates, on the surface in world coordinates.
    const current = (color: string) => dots.filter(dot => dot.color === color && dot.size === 0.085)[0].position
    const gd = current(AMBER)
    const hb = current(VIOLET)
    expect(gd[0]).toBeCloseTo(SCALE * (state.gd.position[0] - mid), 12)
    expect(gd[2]).toBeCloseTo(SCALE * state.gd.position[1], 12)
    expect(hb[0]).toBeCloseTo(SCALE * (state.hb.position[0] - mid), 12)
    // Gradient descent is still well up the valley; the heavy ball is beside the minimum.
    const minimumX = SCALE * (0 - mid)
    expect(minimumX - gd[0]).toBeGreaterThan(1.5)
    expect(Math.abs(minimumX - hb[0])).toBeLessThan(0.06)
    // Start left of the minimum (−x) and towards the camera (+z); every vertex at or above the floor.
    const start = dots.filter(dot => dot.size === 0.075)[0].position
    expect(start[0]).toBeCloseTo(SCALE * (START[0] - mid), 12)
    expect(start[0]).toBeLessThan(minimumX)
    expect(start[2]).toBeGreaterThan(0)
    const surface = frame.surfaces?.[0]
    expect(Math.min(...(surface?.vertices ?? []).map(vertex => vertex[1]))).toBeCloseTo(FLOOR, 2)
    expect(Math.max(...(surface?.vertices ?? []).map(vertex => vertex[1]))).toBeCloseTo(FLOOR + HEIGHT, 9)
    expect(SCALE * Y_HALF).toBeLessThan(GAUGE_X)
    // Both gauge readings sit below their starting-loss tick, the heavy ball's lower.
    const gauge = (color: string) => dots.filter(dot => dot.color === color && dot.size === 0.07)[0].position[1]
    expect(gauge(VIOLET)).toBeLessThan(gauge(AMBER))
  })

  it('cuts a diverging path at the box instead of drawing it off the stage', () => {
    for (const params of [{ logKappa: 2, stepFactor: 1, momentumOffset: -1 }, { logKappa: 2, stepFactor: 1.2, momentumOffset: 0 }]) {
      const frame = lesson.build(params, TAU)
      for (const line of frame.lines.filter(item => item.color === VIOLET || item.color === AMBER)) {
        for (const [x, , z] of line.points) {
          if (Math.abs(x - GAUGE_X) < 1e-9) continue
          expect(Math.abs(x)).toBeLessThanOrEqual(2.7 + 1e-9)
          expect(Math.abs(z)).toBeLessThanOrEqual(SCALE * Y_HALF + 1e-9)
          expect(Math.abs(z)).toBeLessThan(2)
        }
      }
    }
  })

  it('reports the worked entry numbers and responds to every control and preset', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('0.9802/step · distance 0.549 · loss 0.301 (k = 30)')
    expect(entry).toContain('0.8182/step · distance 0.0253 · loss 0.0127 (k = 30)')
    expect(entry).toContain('691 vs 86 (rate alone: 69)')
    expect(entry).toContain('GD 1.980 of 2.000 · heavy ball 3.306 of 3.339 (κ = 100, β = 0.6694)')

    // Readouts agree with the model.
    const state = momentumRavineState({ logKappa: 2, stepFactor: 1, momentumOffset: 0 }, start)
    expect(entry).toContain(`${state.gd.rate.toFixed(4)}/step`)
    expect(entry).toContain(`${state.hb.rate.toFixed(4)}/step`)
    expect(entry).toContain(`${state.gd.tolerance.steps} vs ${state.hb.tolerance.steps}`)

    // CRITICAL E2E CONTRACT: first non-choice slider starts < max, and setting it to max changes readouts and frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMaxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMax = readoutText(atMaxParams, start)
    expect(atMax).not.toBe(entry)
    expect(atMax).toContain('0.9980/step · distance 0.942 · loss 0.887 (k = 30)')
    expect(atMax).toContain('0.9387/step · distance 1.38 · loss 75.3 (k = 30)')
    expect(atMax).toContain('6,908 vs 289 (rate alone: 219)')
    expect(atMax).toContain('(κ = 1000, β = 0.8811)')
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Each control changes both the readouts and the frame.
    for (const control of lesson.controls) {
      for (const value of [control.min, control.max]) {
        const params = { ...lesson.defaults, [control.key]: value }
        expect(readoutText(params, start)).not.toBe(entry)
        expect(JSON.stringify(lesson.build(params, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
      }
    }

    // Preset headline numbers.
    const tooMuch = readoutText(presetParams[1], start)
    expect(tooMuch).toContain('0.9749/step · distance 0.323 · loss 0.392 (k = 30)')
    expect(tooMuch).toContain('691 vs 537 (rate alone: 544)')
    expect(tooMuch).toContain('heavy ball 3.306 of 3.901 (κ = 100, β = 0.9504)')
    const off = readoutText(presetParams[2], start)
    expect(off).toContain('2.3058/step (diverges) · distance 1.14×10¹⁰')
    expect(off).toContain('691 vs never')
    expect(off).toContain('heavy ball 3.306 of 2.000 (κ = 100, β = 0.0000)')
    const past = readoutText(presetParams[3], start)
    expect(past).toContain('1.0792/step (diverges) · distance 1.55 · loss 67.2 (k = 30)')
    expect(past).toContain('1.2777/step (diverges) · distance 598')
    expect(past).toContain('never vs never')
    expect(past).toContain('GD 2.079 of 2.000 · heavy ball 3.471 of 3.339')

    // Timeline stops.
    expect(readoutText(lesson.defaults, 4 / ITERATIONS)).toContain('0.8182/step · distance 0.943 · loss 9.70 (k = 4)')
    expect(readoutText(lesson.defaults, 86 / ITERATIONS)).toContain('distance 9.14×10⁻⁷ · loss 1.76×10⁻¹¹ (k = 86)')
    expect(readoutText(lesson.defaults, 86 / ITERATIONS)).toContain('distance 0.179 · loss 0.0321 (k = 86)')
    expect(readoutText(lesson.defaults, 1)).toContain('distance 0.0907 · loss 0.00823 (k = 120)')
    expect(readoutText({ ...lesson.defaults, logKappa: 1 }, start)).toContain('69 vs 26 (rate alone: 22)')
    expect(readoutText({ ...lesson.defaults, stepFactor: 1.01 }, start)).toContain('1.0000/step (marginal)')

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('undefined')
        }
      }
    }
  })

  it('renders a valid linked SVG plate with exact measurements and valid stills definitions', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const entrySvg = plate(lesson.defaults, ENTRY_FRACTION)
    expect(entrySvg).toContain('role="img"')
    expect(entrySvg).toContain('condition number κ = 100, after 30 iterations')
    expect(entrySvg).toContain('multiplies the error by 0.9802 per step and has 0.549 of its starting distance left')
    expect(entrySvg).toContain('momentum β = 0.6694, has spectral radius 0.8182 and has 0.0253 left')
    expect(entrySvg).toContain('takes 691 iterations for gradient descent and 86 iterations for heavy ball, against 69 from the rate alone')
    const entryText = entrySvg.replace(/<[^>]+>/g, '')
    expect(entryText).toContain('rates 0.9802 vs 0.8182')
    expect(entryText).toContain('k = 30 · left: GD 0.549 · heavy ball 0.0253')
    // Each method's numbers carry that method's colour on the plate, as in the scene and legend.
    expect(entrySvg).toMatch(/<tspan fill="#a64227">0\.9802<\/tspan> vs <tspan fill="#5b4b9a">0\.8182<\/tspan>/)

    const stillSvg = plate(lesson.defaults, 86 / ITERATIONS)
    expect(stillSvg).toContain('after 86 iterations')
    expect(stillSvg).toContain('has 9.14×10⁻⁷ left')

    const offSvg = plate(presetParams[2], ENTRY_FRACTION)
    expect(offSvg).toContain('spectral radius 2.3058')
    expect(offSvg).toContain('forever, because it does not converge for heavy ball')

    for (const params of states) {
      for (const fraction of fractions) {
        const svg = plate(params, fraction)
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).not.toContain('undefined')
      }
    }
  })
})
