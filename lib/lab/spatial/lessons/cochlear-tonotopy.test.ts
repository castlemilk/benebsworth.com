import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CochlearTonotopyDiagram } from '../../../../components/lab/spatial/diagrams/cochlear-tonotopy'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  APEX_HZ, BASE_HZ, MEMBRANE_LENGTH_MM, distanceFromBaseMm, frequencyOfSemitone, hertzPerMm, mmPerOctaveAt,
  octaveSpanMm, placeOfFrequency, separationMm, travellingWave,
} from '../models/cochlear-tonotopy'
import type { SpatialParams, Vec3 } from '../types'
import { lesson, membranePoint, stills } from './cochlear-tonotopy'

const TAU = 2 * Math.PI
const presetStates = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presetStates]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Both tones at their extremes, in both views.
states.push({ pitch: -48, interval: 1, view: 0 }, { pitch: 39, interval: 24, view: 0 }, { pitch: 39, interval: 24, view: 1 })
const fractions = [0, 0.1, 0.25, 0.4, 0.5, 0.65, 0.75, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(CochlearTonotopyDiagram, { params, fraction }))

describe('cochlear place map lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'cochlear-tonotopy')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('the-inner-ear-unrolls-pitch-along-a-spiral')
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(CochlearTonotopyDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('Animation timeline')
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)
    expect(lesson.limitation).toContain('qualitative')
    // δ = r/√(sm) is 1/Q, twice the conventional damping ratio: name it as such.
    expect(lesson.limitation).toContain('loss factor 1/Q = 0.2')
    expect(lesson.limitation).not.toContain('damping ratio')
  })

  it('keeps defaults and every preset inside the control ranges and on a whole step', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...presetStates]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        expect(Number.isInteger((params[control.key] - control.min) / control.step)).toBe(true)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        expect(control.step).toBe(1)
        for (const choice of control.choices) expect(Number.isInteger(choice.value)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
    // Every tone the two sliders can reach lies on the map, so both waves always have a place.
    const pitch = lesson.controls.find(control => control.key === 'pitch')!
    const interval = lesson.controls.find(control => control.key === 'interval')!
    expect(frequencyOfSemitone(pitch.min)).toBeGreaterThan(APEX_HZ)
    expect(frequencyOfSemitone(pitch.max + interval.max)).toBeLessThan(BASE_HZ)
  })

  it('builds finite geometry inside ±3 within the object budgets, for every state and frame', () => {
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
        expect(extent).toBeLessThanOrEqual(3)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    for (const params of [lesson.defaults, { ...lesson.defaults, view: 1 }]) {
      lesson.build(params, startPhase)
      const started = performance.now()
      for (let i = 0; i < 20; i++) {
        const f = i / 19
        lesson.build(params, f * TAU)
        lesson.readouts(params, f)
      }
      expect((performance.now() - started) / 20).toBeLessThan(8)
    }
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    for (const params of [lesson.defaults, { ...lesson.defaults, view: 1 }]) {
      const entryFrame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      const used = new Set([
        ...entryFrame.lines.map(line => line.color),
        ...(entryFrame.points ?? []).map(point => point.color),
        ...(entryFrame.surfaces ?? []).map(surface => surface.color),
      ])
      for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
    }
  })

  it('lays equal lengths of membrane along equal lengths of ribbon in both views', () => {
    const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    for (const flat of [false, true]) {
      const n = 700
      const pieces: number[] = []
      for (let i = 0; i < n; i++) pieces.push(dist(membranePoint(i / n, flat).centre, membranePoint((i + 1) / n, flat).centre))
      const mean = pieces.reduce((sum, piece) => sum + piece, 0) / n
      for (const piece of pieces) expect(Math.abs(piece / mean - 1)).toBeLessThan(2e-3)
      // The width vector is a unit vector across the ribbon, perpendicular to the displacement axis.
      for (const u of [0, 0.3, 0.74, 1]) {
        const { across, half } = membranePoint(u, flat)
        expect(Math.hypot(...across)).toBeCloseTo(1, 12)
        expect(across[1]).toBe(0)
        expect(half).toBeGreaterThan(0)
      }
      // The membrane is narrowest at the base and widest at the apex.
      expect(membranePoint(1, flat).half / membranePoint(0, flat).half).toBeCloseTo(5, 9)
    }
    // Coiled: base outermost and lowest, apex innermost and highest.
    const base = membranePoint(0, false).centre
    const apex = membranePoint(1, false).centre
    expect(Math.hypot(base[0], base[2])).toBeCloseTo(2.75, 9)
    expect(Math.hypot(apex[0], apex[2])).toBeLessThan(0.7)
    expect(apex[1]).toBeGreaterThan(base[1])
    // Unrolled: base on the left, apex on the right.
    expect(membranePoint(0, true).centre[0]).toBeLessThan(membranePoint(1, true).centre[0])
  })

  it('reports worked entry readouts that agree with the model, and responds to every control', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('Tone 1 · A4 · 440.0 Hz: place 25.85 mm from the base (x = 0.2614 from the apex)')
    expect(entry).toContain('Tone 2 · A5 · 880.0 Hz (+12 semitones): place 21.79 mm from the base · 4.06 mm basal of tone 1')
    expect(entry).toContain('Map scale at tone 1: 3.77 mm per octave · 80.9 Hz per mm')
    expect(entry).toContain('Passive wave of tone 1 at 0.00 of a period: crest 0.99 mm short of the place · 4.15 mm wide at half height')

    // The same strings rebuilt from the model.
    const wave = travellingWave(440)
    expect(entry).toContain(`place ${distanceFromBaseMm(440).toFixed(2)} mm`)
    expect(entry).toContain(`x = ${placeOfFrequency(440).toFixed(4)}`)
    expect(entry).toContain(`${separationMm(440, 880).toFixed(2)} mm basal`)
    expect(entry).toContain(`${mmPerOctaveAt(440).toFixed(2)} mm per octave`)
    expect(entry).toContain(`${hertzPerMm(440).toFixed(1)} Hz per mm`)
    expect(entry).toContain(`crest ${wave.shortfallMm.toFixed(2)} mm short`)
    expect(entry).toContain(`${wave.halfWidthMm.toFixed(2)} mm wide`)
    // An octave interval is exactly the octave span of the map.
    expect(separationMm(440, 880)).toBeCloseTo(octaveSpanMm(440), 12)

    // First control is a range slider whose default is below its maximum; the maximum changes readouts and frame.
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider?.key).toBe('pitch')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
    const maxed = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const maxedText = text(maxed, start)
    expect(maxedText).toContain('Tone 1 · C8 · 4186.0 Hz: place 11.36 mm from the base')
    expect(maxedText).toContain('Tone 2 · C9 · 8372.0 Hz (+12 semitones): place 6.47 mm from the base · 4.89 mm basal of tone 1')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Presets report distinct outcomes.
    const [concert, lowest, top, semitone] = presetStates
    expect(text(concert, start)).toBe(entry)
    expect(text(lowest, start)).toContain('Tone 1 · A0 · 27.5 Hz: place 34.67 mm from the base (x = 0.0094 from the apex)')
    expect(text(lowest, start)).toContain('Tone 2 · A1 · 55.0 Hz (+12 semitones): place 33.61 mm from the base · 1.07 mm basal of tone 1')
    expect(text(lowest, start)).toContain('0.80 mm per octave · 23.9 Hz per mm')
    expect(text(top, start)).toContain('Tone 2 · C10 · 16744.0 Hz (+24 semitones): place 1.52 mm from the base · 9.85 mm basal of tone 1')
    expect(text(top, start)).toContain('4.85 mm per octave · 598.4 Hz per mm')
    expect(text(semitone, start)).toContain('Tone 1 · D6 · 1174.7 Hz: place 19.96 mm from the base')
    expect(text(semitone, start)).toContain('Tone 2 · D♯6 · 1244.5 Hz (+1 semitone): place 19.59 mm from the base · 0.37 mm basal of tone 1')
    expect(text(semitone, start)).toContain('crest 1.37 mm short of the place · 5.02 mm wide at half height')

    // Every control changes the frame, and the timeline moves the wave but not the places.
    for (const control of lesson.controls) {
      const moved = { ...lesson.defaults, [control.key]: control.max }
      expect(JSON.stringify(lesson.build(moved, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0)))
    }
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0)))
    expect(text(lesson.defaults, 0.25)).toContain('at 0.25 of a period')
    expect(text(lesson.defaults, 1)).toContain('at 0.00 of a period')
    expect(text(lesson.defaults, 0.25).split('\n').slice(0, 3)).toEqual(entry.split('\n').slice(0, 3))

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(`${item.label}${item.value}`).not.toMatch(/NaN|Infinity|undefined/)
        }
      }
    }
  })

  it('stands a crest on each envelope maximum in the entry frame, and pins each Greenwood place', () => {
    const frame = lesson.build({ ...lesson.defaults, view: 1 }, 0)
    // Unrolled: x maps linearly to distance from the base, so a pin can be read straight off.
    const toMm = (x: number) => ((x + 2.7) / 5.4) * MEMBRANE_LENGTH_MM
    const amber = lesson.legend[1].color
    const cyan = lesson.legend[2].color
    const pin = (color: string) => (frame.points ?? []).filter(point => point.color === color).map(point => toMm(point.position[0]))
    for (const x of pin(amber)) expect(x).toBeCloseTo(distanceFromBaseMm(440), 9)
    for (const x of pin(cyan)) expect(x).toBeCloseTo(distanceFromBaseMm(880), 9)
    expect(pin(amber).length).toBe(2)
    expect(pin(cyan).length).toBe(2)
    // The live amber wave is the last amber line with many points; its highest point sits at the crest.
    const live = frame.lines.filter(line => line.color === amber && line.points.length > 20).at(-1)!
    const top = live.points.reduce((best, point) => (point[1] > best[1] ? point : best))
    expect(Math.abs(toMm(top[0]) - travellingWave(440).crestMm)).toBeLessThan(0.15)
    expect(top[1]).toBeCloseTo(0.85, 2)
  })

  it('renders the linked SVG plate cleanly across states for valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBe(3)
    expect(stills.filter(still => still.kind === 'scene').length).toBe(2)
    expect(stills.filter(still => still.kind === 'plate').length).toBe(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svg = plate(lesson.defaults, 0)
    expect(svg).toContain('role="img"')
    expect(svg).toContain('Place map and wave')
    expect(svg).toContain('A4 at 440.0 Hz has its place 25.85 mm from the base')
    expect(svg).toContain('A5 at 880.0 Hz has its place 21.79 mm from the base, 4.06 mm apart')
    expect(svg).toContain('3.77 mm per octave against a limit of 5.02 mm')
    expect(svg).toContain('crests 0.99 mm short of its place and is 4.15 mm wide at half height')
    expect(svg).toContain('crests 1.28 mm short and is 4.83 mm wide')
    expect(svg).toContain('4.06 mm apart')
    expect(svg).not.toMatch(/NaN|Infinity|undefined/)

    for (const params of states) {
      for (const fraction of [0, 0.4, 1]) {
        const markup = plate(params, fraction)
        expect(markup).not.toMatch(/NaN|Infinity|undefined/)
        expect(markup).toContain('<title>')
      }
    }
    expect(plate(presetStates[3], 0)).toContain('0.37 mm apart')
    expect(plate(presetStates[1], 0)).toContain('A0 at 27.5 Hz has its place 34.67 mm from the base')
    // The timeline moves the plate's waveform.
    expect(plate(lesson.defaults, 0.25)).not.toBe(svg)
  })
})
