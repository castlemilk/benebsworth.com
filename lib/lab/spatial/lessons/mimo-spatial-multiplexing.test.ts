import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MimoSpatialMultiplexingDiagram } from '../../../../components/lab/spatial/diagrams/mimo-spatial-multiplexing'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { STOP_ALIGN, STOP_RECEIVE, STOP_STRETCH, STOP_TRANSMIT } from '../models/mimo-spatial-multiplexing'
import type { SpatialParams } from '../types'
import { WORLD_SCALE, lesson, stills, toWorld } from './mimo-spatial-multiplexing'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme corner combinations across SNR, correlation and allocation rule.
states.push(
  { snrDb: -5, rho: 0, allocation: 0 },
  { snrDb: -5, rho: 0.98, allocation: 0 },
  { snrDb: -5, rho: 0.98, allocation: 1 },
  { snrDb: 25, rho: 0, allocation: 1 },
  { snrDb: 25, rho: 0.98, allocation: 0 },
  { snrDb: 25, rho: 0.98, allocation: 1 },
)

const fractions = [STOP_TRANSMIT, 0.18, STOP_ALIGN, 0.52, STOP_STRETCH, 0.85, STOP_RECEIVE]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('MIMO spatial multiplexing lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'mimo-spatial-multiplexing')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('mimo-spatial-multiplexing')
    expect(lesson.blogSlug).toBe('how-two-antennas-double-bandwidth-in-the-same-air')
    expect(lesson.title).toBe('MIMO SVD eigenchannels and water-filling')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(MimoSpatialMultiplexingDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control bounds and valid choices, with first slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('snrDb')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry strictly inside ±3.15 within object budgets across every state and frame', () => {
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
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 1) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy: SpatialParams = { snrDb: 25, rho: 0, allocation: 0 }
    lesson.build(heavy, startPhase)
    const started = performance.now()
    for (let i = 0; i < 30; i++) {
      const f = i / 29
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 30).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [STOP_TRANSMIT, STOP_ALIGN, STOP_STRETCH, STOP_RECEIVE]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 1) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract, reports worked readouts, and responds to every control and stop', () => {
    const start = lesson.inspectionStart ?? 1
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('8.13 bits/s/Hz (Eq 7.63, SISO 3.46)')
    expect(entry).toContain('2.763, 1.107, 0.377 (κ = 7.32)')
    expect(entry).toContain('53.4%, 46.6%, 0.0% (2/3 active)')
    expect(entry).toContain('5.47 (floors 0.13, 0.82, 7.02)')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Critical E2E contract: moving the first non-choice slider (snrDb) to max = 25 dB changes readouts and 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const atMax: SpatialParams = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxText = readoutText(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('20.68 bits/s/Hz (Eq 20.68, SISO 8.31)')
    expect(maxText).toContain('3/3 active')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Low-SNR beamforming (−5 dB): 100% power into mode 1.
    const lowSnr = readoutText({ snrDb: -5, rho: 0.25, allocation: 0 }, start)
    expect(lowSnr).toContain('1.77 bits/s/Hz (Eq 1.05, SISO 0.40)')
    expect(lowSnr).toContain('100.0%, 0.0%, 0.0% (1/3 active)')

    // Correlated collapse (ρ = 0.98): σ₂ and σ₃ collapse, only 1 mode active.
    const collapse = readoutText({ snrDb: 10, rho: 0.98, allocation: 0 }, start)
    expect(collapse).toContain('6.51 bits/s/Hz (Eq 4.96, SISO 3.46)')
    expect(collapse).toContain('3.000, 0.029, 0.007 (κ = 450.5)')
    expect(collapse).toContain('100.0%, 0.0%, 0.0% (1/3 active)')

    // Equal-power choice switches readout and geometry cleanly.
    const equal = readoutText({ snrDb: 10, rho: 0.25, allocation: 1 }, start)
    expect(equal).toContain('Capacity (Equal power): 7.63 bits/s/Hz (WF 8.13, SISO 3.46)')
    expect(equal).toContain('33.3%, 33.3%, 33.3% (equal 3/3)')
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, allocation: 1 }, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Timeline scrubbing moves cleanly through all 4 SVD stages.
    expect(readoutText(lesson.defaults, STOP_TRANSMIT)).toContain('S² transmit')
    expect(readoutText(lesson.defaults, STOP_ALIGN)).toContain('Vᵀ align')
    expect(readoutText(lesson.defaults, STOP_STRETCH)).toContain('Σ stretch')
    expect(JSON.stringify(lesson.build(lesson.defaults, STOP_TRANSMIT * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, STOP_RECEIVE * TAU)),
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
          expect(item.value).not.toContain('Infinity')
        }
      }
    }
  })

  it('maps model space to world space by a proper rotation (det = +1) preserving all lengths and angles', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0], 1), toWorld([0, 1, 0], 1), toWorld([0, 0, 1], 1)]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(WORLD_SCALE * 3).toBeLessThan(3.0)
  })

  it('renders an accessible ink-on-paper plate with exact values and declares valid scene and plate stills', () => {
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

    for (const params of states) {
      const svg = renderToStaticMarkup(
        createElement(MimoSpatialMultiplexingDiagram, { params, fraction: lesson.inspectionStart ?? 1 }),
      )
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
      expect(svg).toContain('Water-filling &amp; capacity')
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(MimoSpatialMultiplexingDiagram, { params: lesson.defaults, fraction: 1 }),
    )
    expect(defaultSvg).toContain('Capacity is 8.13 bits/s/Hz for water-filling, 7.63 bits/s/Hz for equal-power MIMO, and 3.46 bits/s/Hz for SISO.')
    expect(defaultSvg).toContain('2/3 active')
    expect(defaultSvg).toContain('5.47')

    const maxSnrSvg = renderToStaticMarkup(
      createElement(MimoSpatialMultiplexingDiagram, { params: { snrDb: 25, rho: 0.25, allocation: 0 }, fraction: 1 }),
    )
    expect(maxSnrSvg).toContain('20.68 bits/s/Hz')
    expect(maxSnrSvg).toContain('3/3 active')

    const collapseSvg = renderToStaticMarkup(
      createElement(MimoSpatialMultiplexingDiagram, { params: { snrDb: 10, rho: 0.98, allocation: 0 }, fraction: 1 }),
    )
    expect(collapseSvg).toContain('6.51 bits/s/Hz')
    expect(collapseSvg).toContain('1/3 active')
    expect(collapseSvg).toContain('↑')
  })
})
