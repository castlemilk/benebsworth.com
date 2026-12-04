import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { JahnTellerDiagram } from '../../../../components/lab/spatial/diagrams/jahn-teller'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { labMeasurement, reducedCoupling, sheetEnergy } from '../models/jahn-teller'
import type { SpatialFrame, SpatialParams } from '../types'
import { CLOSE_REACH, clipRadius, lesson, stageFor, stills, toWorld } from './jahn-teller'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
states.push({ quadratic: 0.3, radius: 3.8, offset: 2.4 }, { quadratic: 0.3, radius: 2.4, offset: 0 }, { quadratic: 0.3, radius: 1.6, offset: 2 }, { quadratic: 0.26, radius: 3.8, offset: 0.2 }, { quadratic: 0, radius: 1, offset: 1 })
const fractions = [0, 0.13, 0.5, 0.77, 1]
const vertices = (frame: SpatialFrame) => [...frame.lines.flatMap(line => line.points), ...(frame.points ?? []).map(point => point.position), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices)]
const text = (p: SpatialParams, fraction?: number) => lesson.readouts(p, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('lesson contract', () => {
  it('is registered under its graduate-study slugs', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === lesson.slug)
    expect(study?.blogSlug).toBe(lesson.blogSlug)
    expect(lesson.category).toBe('chemistry')
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and presets inside the control ranges and on the slider steps', () => {
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    for (const control of lesson.controls) for (const p of [lesson.defaults, ...lesson.presets.map(preset => preset.params)]) {
      expect(p[control.key]).toBeGreaterThanOrEqual(control.min)
      expect(p[control.key]).toBeLessThanOrEqual(control.max)
      const ticks = (p[control.key] - control.min) / control.step
      expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(lesson.defaults).toHaveProperty(key)
  })

  it('opens on a named stop and names existing params in every still', () => {
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(lesson.defaults).toHaveProperty(key)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
  })

  it('builds finite, bounded, deterministic frames within the drawing budgets', () => {
    for (const p of states) for (const fraction of fractions) {
      const frame = lesson.build(p, fraction * TAU)
      const all = vertices(frame)
      expect(all.length).toBeGreaterThan(500)
      expect(all.every(vertex => vertex.every(value => Number.isFinite(value) && Math.abs(value) <= 3.2))).toBe(true)
      expect(frame.lines.length).toBeLessThan(300)
      expect(frame.points?.length ?? 0).toBeLessThan(150)
      expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThan(6000)
      for (const surface of frame.surfaces ?? []) expect(surface.indices.every(index => Number.isInteger(index) && index >= 0 && index < surface.vertices.length)).toBe(true)
      expect(JSON.stringify(lesson.build(p, fraction * TAU))).toBe(JSON.stringify(frame))
    }
  })

  it('uses only legend colours, and every legend colour appears in some preset', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    const seen = new Set<string>()
    for (const p of states) {
      const frame = lesson.build(p, Math.PI)
      for (const color of [...frame.lines.map(line => line.color), ...(frame.points ?? []).map(point => point.color), ...(frame.surfaces ?? []).map(surface => surface.color)]) {
        expect(legend.has(color)).toBe(true)
        seen.add(color)
      }
    }
    expect(seen.size).toBe(legend.size)
  })

  it('responds to every control and to the timeline', () => {
    for (const control of lesson.controls) {
      const pushed = { ...lesson.defaults, [control.key]: control.key === 'offset' ? 1.6 : control.max }
      expect(JSON.stringify(lesson.build(pushed, Math.PI))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
      expect(text(pushed, 0.5)).not.toBe(text(lesson.defaults, 0.5))
    }
    expect(JSON.stringify(lesson.build(lesson.defaults, 1))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    expect(text(lesson.defaults, 0.25)).not.toBe(text(lesson.defaults, 0.5))
    // phase = 2π is the closed loop, not a wrap back to the start.
    expect(text(lesson.defaults, 1)).toContain('−1.000 at θ = 360.0°')
    expect(text(lesson.defaults, 0)).toContain('1.000 at θ = 0.0°')
  })
})

describe('readouts', () => {
  it('returns three or four non-empty strings for every state', () => {
    for (const p of states) for (const fraction of fractions) {
      const items = lesson.readouts(p, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) {
        expect(item.label.length).toBeGreaterThan(0)
        expect(item.value.length).toBeGreaterThan(0)
        expect(item.value).not.toMatch(/NaN|undefined ·.*NaN|Infinity/)
      }
    }
  })

  it('reports the numbers the essay quotes', () => {
    expect(text(lesson.defaults)).toContain('π · state turned 180.0° · 1 cone inside')
    expect(text(lesson.defaults)).toContain('0.000 at θ = 180.0°')
    expect(text(lesson.defaults)).toContain('trough −1.000 E_JT at 1.000 ρ₀')
    expect(text(lesson.defaults)).toContain('no barrier · no outer cones')
    expect(text(lesson.defaults, 1 / 3)).toContain('0.500 at θ = 120.0°')
    const [, warped, missed, wide] = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
    expect(text(warped)).toContain('wells −1.250 E_JT at 1.250 ρ₀ · saddles −0.833 E_JT at 0.833 ρ₀')
    expect(text(warped)).toContain('0.417 E_JT · cones at 10.00 ρ₀')
    expect(text(warped)).toContain('π · state turned 180.0° · 1 cone inside')
    expect(text(missed)).toContain('0 · state turned 0.0° · 0 cones inside')
    expect(text(missed)).toContain('1.000 at θ = 180.0°')
    expect(text(missed, 0.25)).toContain('0.973 at θ = 90.0°')
    expect(text(wide)).toContain('0 · state turned −360.0° · 4 cones inside')
    expect(text(wide)).toContain('−1.000 at θ = 180.0°')
    expect(text(wide, 1)).toContain('1.000 at θ = 360.0°')
    expect(text(wide)).toContain('wells −2.500 E_JT at 2.500 ρ₀ · saddles −0.625 E_JT at 0.625 ρ₀')
    expect(text(wide)).toContain('1.875 E_JT · cones at 3.33 ρ₀')
    expect(text({ quadratic: 0.3, radius: 1.6, offset: 2 })).toContain('π · state turned −180.0° · 1 cone inside')
    expect(text({ quadratic: 0, radius: 1, offset: 1 })).toContain('undefined · the loop crosses a cone')
    expect(text({ quadratic: 0, radius: 3.8, offset: 2.4 })).toContain('radius held at 1.60 ρ₀')
  })
})

describe('stage', () => {
  it('switches from the close to the wide stage when the loop reaches past 2.4 ρ₀', () => {
    expect(stageFor(0, 1, 0)).toMatchObject({ wide: false, scale: 1, rise: 0.7, viewRadius: 2.6, outerCones: false })
    expect(stageFor(0.3, 2.4, 0).wide).toBe(false)
    expect(stageFor(0, 0.8, 1.6).wide).toBe(false)
    expect(stageFor(0.3, 2.45, 0).wide).toBe(true)
    expect(stageFor(0.3, 3.7, 0)).toMatchObject({ wide: true, scale: 0.62, rise: 0.2, viewRadius: 4.2, outerCones: true })
    expect(stageFor(0.2, 3.7, 0).outerCones).toBe(false)
    expect(CLOSE_REACH).toBe(2.4)
  })

  it('maps energy linearly to height and keeps the loop under the sheet ceiling', () => {
    for (const p of states) {
      const stage = stageFor(p.quadratic, p.radius, p.offset)
      expect(toWorld(stage, 0, 0, 0)).toEqual([0, stage.datum, -0])
      expect(toWorld(stage, 1, 2, 3)[1] - toWorld(stage, 1, 2, 1)[1]).toBeCloseTo(2 * stage.rise, 12)
      const m = labMeasurement(p.quadratic, p.radius, p.offset, 0)
      expect(Math.max(...m.profile.lower) / m.unit).toBeLessThan(stage.ceiling)
      expect(m.loop.radius + m.loop.offset).toBeLessThanOrEqual(stage.viewRadius)
      expect(stage.arrow).toBeGreaterThan(0.4)
    }
  })

  it('clips each sheet where it crosses the ceiling', () => {
    const hat = reducedCoupling(0)
    // x² − 2x = 0.5 E_JT at x = 1 + √1.5; the upper sheet x² + 2x = 2 at x = √3 − 1.
    expect(clipRadius(hat, 0.7, -1, 0.5, 2.6)).toBeCloseTo(1 + Math.sqrt(1.5), 6)
    expect(clipRadius(hat, 0.7, 1, 2, 2.6)).toBeCloseTo(Math.sqrt(3) - 1, 6)
    expect(clipRadius(hat, 0.7, -1, 50, 2.6)).toBe(2.6)
    const rim = clipRadius(reducedCoupling(0.3), Math.PI, -1, 0.5, 2.6)
    expect(sheetEnergy(rim, Math.PI, reducedCoupling(0.3), -1) / 0.5).toBeCloseTo(0.5, 6)
  })
})

describe('plate', () => {
  const render = (p: SpatialParams, fraction: number) => renderToStaticMarkup(createElement(JahnTellerDiagram, { params: p, fraction }))

  it('states the current measurement in its title', () => {
    expect(render(lesson.defaults, 0.5)).toContain('At loop angle 180°, the lower-sheet energy is −1.000 E_JT and the eigenvector overlap with its start is 0.000. The closed loop encloses 1 intersection and its geometric phase is π.')
    expect(render(lesson.defaults, 1)).toContain('overlap with its start is −1.000.')
    const wide = { ...lesson.defaults, ...lesson.presets[3].params }
    expect(render(wide, 1)).toContain('At loop angle 360°, the lower-sheet energy is −1.924 E_JT and the eigenvector overlap with its start is 1.000. The closed loop encloses 4 intersections and its geometric phase is 0.')
    expect(render({ quadratic: 0, radius: 1, offset: 1 }, 0.5)).toContain('its geometric phase is undefined')
  })

  it('renders finite geometry for every state and moves its marker with the timeline', () => {
    for (const p of states) for (const fraction of fractions) {
      const svg = render(p, fraction)
      expect(svg).not.toMatch(/NaN|Infinity/)
      expect(svg.startsWith('<svg')).toBe(true)
    }
    expect(render(lesson.defaults, 0.25)).not.toBe(render(lesson.defaults, 0.5))
  })
})
