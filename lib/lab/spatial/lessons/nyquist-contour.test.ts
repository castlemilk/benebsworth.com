import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NyquistContourDiagram } from '../../../../components/lab/spatial/diagrams/nyquist-contour'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { FLOOR_Y, PLANE_SCALE, TOWER_BOT, TOWER_TOP, lesson, stills, toWorld } from './nyquist-contour'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extra edge states: marginal crossings (K = 4 on Plant 0, K = 8 on Plant 2) and conditional extremes.
states.push(
  { gain: 4, plant: 0, highlight: 0 },
  { gain: 8, plant: 2, highlight: 0 },
  { gain: 0.5, plant: 1, highlight: 2 },
  { gain: 14, plant: 1, highlight: 1 },
  { gain: 14, plant: 2, highlight: 2 },
)

const fractions = [0, 0.15, 0.375, 0.5, 0.625, 0.85, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Nyquist stability criterion lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'nyquist-contour')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('nyquist-contour')
    expect(lesson.blogSlug).toBe('why-an-unstable-plant-can-still-be-stabilised-by-feedback')
    expect(lesson.title).toBe('Nyquist stability criterion')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(NyquistContourDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control bounds and valid choices, with first slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('gain')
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
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy: SpatialParams = { gain: 12, plant: 1, highlight: 2 }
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

  it('satisfies the first-slider E2E contract and reports exact worked numbers across plants, presets and timeline', () => {
    const firstRange = lesson.controls.find(control => !control.choices)!
    const start = lesson.inspectionStart ?? 0
    const atDefault = readoutText(lesson.defaults, start)
    const atMaxParams: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const atMax = readoutText(atMaxParams, start)

    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Entry state: Unstable P = 1 at K = 6.0 (stabilised by N = −1).
    expect(atDefault).toContain('P = 1, N = −1 ⇒ Z = 0 (roots: 0 · stable)')
    expect(atDefault).toContain('GM −3.52 dB (↓1.50×)')
    expect(atDefault).toContain('PM +106.6° at 4.47 rad/s')
    expect(atDefault).toContain('r_min = 0.500 (M_s = 2.00) · max Re(s) = −0.228 rad/s')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Slider max K = 14 on Plant 0: margins and pole shift sharply.
    expect(atMax).toContain('GM −10.88 dB (↓3.50×)')
    expect(atMax).toContain('PM +98.1° at 13.42 rad/s')
    expect(atMax).toContain('r_min = 1.000 (M_s = 1.00) · max Re(s) = −0.610 rad/s')

    // Low-gain failure on Plant 0 (K = 2): unstable with Z = 1 and no unity crossing.
    const lowUnstable = readoutText({ gain: 2, plant: 0, highlight: 0 }, start)
    expect(lowUnstable).toContain('P = 1, N = 0 ⇒ Z = 1 (roots: 1 · unstable)')
    expect(lowUnstable).toContain('PM none (|L| ≤ 1)')
    expect(lowUnstable).toContain('max Re(s) = +0.372 rad/s')

    // Conditionally stable window (Plant 1): unstable at K = 0.5, stable at K = 6, unstable at K = 14.
    const condMid = readoutText({ gain: 6, plant: 1, highlight: 0 }, start)
    expect(condMid).toContain('P = 0, N = 0 ⇒ Z = 0 (roots: 0 · stable)')
    expect(condMid).toContain('GM +3.14 dB (↑1.43×, ↓4.54×)')
    expect(condMid).toContain('PM +25.4° at 1.77 rad/s')
    expect(readoutText({ gain: 0.5, plant: 1, highlight: 0 }, start)).toContain('P = 0, N = +2 ⇒ Z = 2 (roots: 2 · unstable)')
    expect(readoutText({ gain: 14, plant: 1, highlight: 0 }, start)).toContain('P = 0, N = +2 ⇒ Z = 2 (roots: 2 · unstable)')

    // 3rd-order lag (Plant 2): GM = 8/K, stable at K = 6, overrun at K = 12.
    expect(readoutText({ gain: 6, plant: 2, highlight: 0 }, start)).toContain('GM +2.50 dB (1.333×)')
    const lagOver = readoutText({ gain: 12, plant: 2, highlight: 0 }, start)
    expect(lagOver).toContain('P = 0, N = +2 ⇒ Z = 2 (roots: 2 · unstable)')
    expect(lagOver).toContain('GM −3.52 dB (0.667×)')
    expect(lagOver).toContain('PM −12.3° at 2.06 rad/s')

    // Marginal states never emit NaN or Infinity.
    expect(readoutText({ gain: 4, plant: 0, highlight: 0 }, 0.5)).toContain('Marginal · passes through −1')
    expect(readoutText({ gain: 8, plant: 2, highlight: 0 }, start)).toContain('Marginal · passes through −1')

    // Timeline scrub updates both readouts and 3D frame.
    expect(readoutText(lesson.defaults, 0.5)).toContain('Δ arg(1+L) = +180.0°')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.375 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.625 * TAU)),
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

  it('preserves right-handed complex-plane orientation so counter-clockwise loops read counter-clockwise from above', () => {
    const o = toWorld([0, 0], 0)
    const eRe = toWorld([1, 0], 0).map((v, i) => v - o[i])
    const eIm = toWorld([0, 1], 0).map((v, i) => v - o[i])
    // e_Re × e_Im must point straight up (+y).
    const cross = [
      eRe[1] * eIm[2] - eRe[2] * eIm[1],
      eRe[2] * eIm[0] - eRe[0] * eIm[2],
      eRe[0] * eIm[1] - eRe[1] * eIm[0],
    ]
    expect(cross[0]).toBeCloseTo(0, 12)
    expect(cross[1]).toBeCloseTo(PLANE_SCALE * PLANE_SCALE, 12)
    expect(cross[2]).toBeCloseTo(0, 12)
    expect(FLOOR_Y).toBeLessThan(TOWER_BOT)
    expect(TOWER_BOT).toBeLessThan(TOWER_TOP)
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(NyquistContourDiagram, { params, fraction: lesson.inspectionStart ?? 0 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const entrySvg = renderToStaticMarkup(
      createElement(NyquistContourDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(entrySvg).toContain('Nyquist plane &amp; margins')
    expect(entrySvg).toContain('STABLE · Z = 0')
    expect(entrySvg).toContain('P = 1, N = −1 ⇒ Z = 0 (roots: 0)')
    expect(entrySvg).toContain('PM +106.6° at ω=4.47')

    const condSvg = renderToStaticMarkup(
      createElement(NyquistContourDiagram, { params: { gain: 6, plant: 1, highlight: 0 }, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(condSvg).toContain('P = 0, N = 0 ⇒ Z = 0 (roots: 0)')
    expect(condSvg).toContain('PM +25.4° at ω=1.77')

    const lagSvg = renderToStaticMarkup(
      createElement(NyquistContourDiagram, { params: { gain: 12, plant: 2, highlight: 0 }, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(lagSvg).toContain('UNSTABLE · Z = 2')
    expect(lagSvg).toContain('P = 0, N = +2 ⇒ Z = 2 (roots: 2)')
  })
})
