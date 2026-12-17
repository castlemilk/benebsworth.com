import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MatchedFilterChirpDiagram } from '../../../../components/lab/spatial/diagrams/matched-filter-chirp'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { FLOOR_Y, HEIGHT_SCALE, WORLD_DOPPLER_HALF, WORLD_TAU_HALF, lesson, stills, toWorld } from './matched-filter-chirp'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Extra corner combinations covering extremes of BT, Doppler, and window.
  { bt: 4, doppler: -4, window: 0 },
  { bt: 4, doppler: 4, window: 1 },
  { bt: 64, doppler: -4, window: 0 },
  { bt: 64, doppler: 4, window: 1 },
  { bt: 32, doppler: 2.5, window: 1 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.12, 0.25, 0.5, 0.65, 0.88, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Linear FM chirp pulse compression lesson contract', () => {
  it('matches metadata, collection entry when registered, plate, stops, and camera bounds', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'matched-filter-chirp')
    expect(lesson.slug).toBe('matched-filter-chirp')
    expect(lesson.blogSlug).toBe('how-radar-sees-a-pulse-buried-below-the-noise')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.title).toBe('Linear FM chirp pulse compression')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(MatchedFilterChirpDiagram)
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

  it('keeps defaults and every preset inside control ranges and valid choices', () => {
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

  it('builds finite geometry inside ±3.15 within object budgets across every state and frame', () => {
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
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { bt: 64, doppler: 2.5, window: 1 }
    lesson.build(heavy, startPhase)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports worked numbers across presets and timeline', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('bt')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = readoutText(lesson.defaults, startFraction)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, startFraction)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Default entry BT = 32, f_d T = 0, Rectangular.
    expect(atDefault).toContain('+15.05 dB → +9.05 dB out')
    expect(atDefault).toContain('0.0313 T · 0.0275 T')
    expect(atDefault).toContain('−13.68 dB · peak τ 0.0000 T')
    expect(atDefault).toContain('|χ| 1.000 (0.0 dB)')

    // Max BT = 64, Rectangular.
    expect(atMax).toContain('+18.06 dB → +12.06 dB out')
    expect(atMax).toContain('0.0156 T · 0.0138 T')
    expect(atMax).toContain('−13.46 dB')

    // Worked preset BT = 40 lifting -6 dB echo above +10 dB.
    const rescue = readoutText({ bt: 40, doppler: 0, window: 0 }, startFraction)
    expect(rescue).toContain('+16.02 dB → +10.02 dB out')
    expect(rescue).toContain('0.0250 T')

    // Approaching target Doppler shift f_d T = +2.5 at BT = 32.
    const shifted = readoutText({ bt: 32, doppler: 2.5, window: 0 }, startFraction)
    expect(shifted).toContain('peak τ −0.0777 T')
    expect(shifted).toContain('+8.35 dB out')

    // Hamming window at BT = 64.
    const hamming64 = readoutText({ bt: 64, doppler: 0, window: 1 }, startFraction)
    expect(hamming64).toContain('+16.72 dB → +10.72 dB out')
    expect(hamming64).toContain('−38.62 dB')

    // Timeline endpoints differ cleanly (no modulo-1 wrap bug at fraction = 1).
    expect(readoutText(lesson.defaults, 0)).toContain('τ −0.250 T')
    expect(readoutText(lesson.defaults, 1)).toContain('τ 0.250 T')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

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

  it('maps delay, Doppler, and magnitude coordinates monotonically into the world stage', () => {
    const origin = toWorld(0, 0, 0)
    expect(origin).toEqual([0, FLOOR_Y, 0])
    const apex = toWorld(0, 0, 1)
    expect(apex[1]).toBeCloseTo(FLOOR_Y + HEIGHT_SCALE, 12)
    const corner = toWorld(0.32, 4, 1)
    expect(corner[0]).toBeCloseTo(WORLD_TAU_HALF, 12)
    expect(corner[2]).toBeCloseTo(WORLD_DOPPLER_HALF, 12)
  })

  it('renders a valid ink-on-paper plate with accessible measurements and valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(MatchedFilterChirpDiagram, { params, fraction: lesson.inspectionStart ?? 0 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(MatchedFilterChirpDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(defaultSvg).toContain('BT = 32')
    expect(defaultSvg).toContain('Processing gain is +15.05 dB')
    expect(defaultSvg).toContain('peak sidelobe −13.68 dB')
    expect(defaultSvg).toContain('−13.3 dB')
    expect(defaultSvg).toContain('Gain +15.05 dB')

    const hammingShiftedSvg = renderToStaticMarkup(
      createElement(MatchedFilterChirpDiagram, { params: { bt: 32, doppler: 2.5, window: 1 }, fraction: 0.5 }),
    )
    expect(hammingShiftedSvg).toContain('Hamming window')
    expect(hammingShiftedSvg).toContain('Processing gain is +13.71 dB')
    expect(hammingShiftedSvg).toContain('peak sidelobe −32.69 dB')
    expect(hammingShiftedSvg).toContain('active slice peak at delay −0.0780 T')
  })
})
