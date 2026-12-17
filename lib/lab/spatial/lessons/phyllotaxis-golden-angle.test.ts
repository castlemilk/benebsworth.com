import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PhyllotaxisGoldenAngleDiagram } from '../../../../components/lab/spatial/diagrams/phyllotaxis-golden-angle'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './phyllotaxis-golden-angle'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.9, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Vogel phyllotaxis lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'phyllotaxis-golden-angle')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(PhyllotaxisGoldenAngleDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry inside ±3.15 within the object budgets, for every state and frame', () => {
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { ...lesson.defaults, dome: 1.2, overlay: 1 }
    lesson.build(heavy, startPhase)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const p = ((i + 1) / 20) * TAU
      lesson.build(heavy, p)
      lesson.readouts(heavy, p / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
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

  it('reports the worked numbers on entry and satisfies the first-slider E2E contract', () => {
    const startFraction = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, startFraction)
    expect(entry).toContain('0.8174 (60.6% hard-disc area)')
    expect(entry).toContain('(13 CW, 21 CCW) · Fibonacci pair')
    expect(entry).toContain('1.603 / 1.718 c (hex 1.961 c)')
    expect(entry).toContain('Δα −0.008° · A/A₀ 1.060 · near 13/34')

    // First non-choice control MUST be a range slider with default < max, and setting to max must change readouts & 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('alpha')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const maxReadout = readoutText(atMax, startFraction)
    expect(maxReadout).not.toBe(entry)
    expect(maxReadout).toContain('0.4837 (21.2% hard-disc area)')
    expect(maxReadout).toContain('18 radial spokes')
    expect(JSON.stringify(lesson.build(atMax, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Presets and stops update readouts cleanly.
    expect(readoutText({ ...lesson.defaults, alpha: 137.0 }, startFraction)).toContain('0.6323 (36.3% hard-disc area)')
    expect(readoutText({ ...lesson.defaults, alpha: 138.45 }, startFraction)).toContain('13 radial spokes')
    expect(readoutText({ ...lesson.defaults, dome: 0 }, startFraction)).toContain('0.8409 (64.1% hard-disc area)')
    expect(readoutText(lesson.defaults, 0)).toContain('(5 CW, 8 CCW) · Fibonacci pair')
    expect(readoutText(lesson.defaults, 0.25)).toContain('(13 CW, 8 CCW) · Fibonacci pair')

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

  it('maps model space to the world by a proper rotation, preserving spiral handedness', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a valid linked plate SVG across states and exports valid stills', () => {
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

    const entrySvg = renderToStaticMarkup(createElement(PhyllotaxisGoldenAngleDiagram, { params: lesson.defaults, fraction: 1 }))
    expect(entrySvg).toContain('At divergence angle 137.50° and dome curvature 0.55 across 120 florets')
    expect(entrySvg).toContain('packing uniformity is 0.8174 (60.6% hard-disc area')
    expect(entrySvg).toContain('(13 clockwise, 21 anticlockwise) parastichies')
    expect(entrySvg).toContain('U = 0.817')
    expect(entrySvg).not.toContain('NaN')
    expect(entrySvg).not.toContain('Infinity')

    const halfDegSvg = renderToStaticMarkup(
      createElement(PhyllotaxisGoldenAngleDiagram, { params: { ...lesson.defaults, alpha: 137.0 }, fraction: 1 }),
    )
    expect(halfDegSvg).toContain('packing uniformity is 0.6323 (36.3% hard-disc area')
    expect(halfDegSvg).toContain('Closest small rational is 8/21')
    expect(halfDegSvg).not.toContain('NaN')

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const svg = renderToStaticMarkup(createElement(PhyllotaxisGoldenAngleDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }
  })
})
