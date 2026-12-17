import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HohmannTransferDiagram } from '../../../../components/lab/spatial/diagrams/hohmann-transfer'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { displayRadius, lesson, radialExponent, stills, toWorld } from './hohmann-transfer'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.85, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Hohmann transfer lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'hohmann-transfer')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(HohmannTransferDiagram)
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and satisfies the first-slider E2E contract', () => {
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

    // Critical E2E contract: first non-choice control is a range slider, default < max,
    // and moving it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe(lesson.controls[0].key)
    const start = lesson.inspectionStart ?? 0
    const defaultVal = lesson.defaults[firstRange!.key]
    expect(defaultVal).toBeLessThan(firstRange!.max)
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    expect(readoutText(atMax, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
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
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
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
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy: SpatialParams = { radiusRatio: 20, mode: 1, apogeeRatio: 4.0 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.2 + i * 0.28
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default entry frame', () => {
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

  it('reports the worked numbers on entry and responds to every preset, control and timeline stop', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('0.1879 v₁')
    expect(entry).toContain('0.0989 + 0.0890')
    expect(entry).toContain('4.45')
    expect(entry).toContain('φ₀ = 44.4°')

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
        }
      }
    }

    // Rendezvous hits 0.0° cleanly at fraction = 1.
    expect(readoutText(lesson.defaults, 1)).toContain('rendezvous 0.0°')
    expect(readoutText(lesson.defaults, 0)).toContain('r = 1.000 r₁')

    // Bi-elliptic wins preset at r₂/r₁ = 20, r_b/r₂ = 2.5.
    const bi20 = readoutText({ radiusRatio: 20, mode: 1, apogeeRatio: 2.5 }, start)
    expect(bi20).toContain('0.5228 v₁')
    expect(bi20).toContain('Bi-elliptic saves 0.0119 v₁')

    // Deep swing-out preset at r₂/r₁ = 20, r_b/r₂ = 4.0.
    const biDeep = readoutText({ radiusRatio: 20, mode: 1, apogeeRatio: 4.0 }, start)
    expect(biDeep).toContain('0.5178 v₁')
    expect(biDeep).toContain('Bi-elliptic saves 0.0169 v₁')

    // Timeline scrubbing visibly changes the 3D scene.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.4))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 5.2)))
  })

  it('uses a proper right-handed world mapping and keeps inner orbits legible across r_max up to 80', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)

    expect(radialExponent(1.524)).toBe(1)
    expect(displayRadius(1, 1.524) / displayRadius(1.524, 1.524)).toBeCloseTo(1 / 1.524, 12)
    expect(displayRadius(1, 80)).toBeGreaterThan(0.6)
    expect(displayRadius(20, 80)).toBeGreaterThan(displayRadius(1, 80) + 0.8)
    expect(displayRadius(80, 80)).toBeCloseTo(2.62, 12)
  })

  it('renders a valid plate SVG with exact measured values and valid stills metadata', () => {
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
      const svg = renderToStaticMarkup(createElement(HohmannTransferDiagram, { params, fraction: 0.5 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('11.94')
    }

    const marsSvg = renderToStaticMarkup(createElement(HohmannTransferDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(marsSvg).toContain('r₂/r₁ = 1.524')
    expect(marsSvg).toContain('0.1879')
    expect(marsSvg).toContain('44.4°')

    const biSvg = renderToStaticMarkup(
      createElement(HohmannTransferDiagram, { params: { radiusRatio: 20, mode: 1, apogeeRatio: 2.5 }, fraction: 0.5 }),
    )
    expect(biSvg).toContain('Bi-elliptic transfer at radius ratio r₂/r₁ = 20.0')
    expect(biSvg).toContain('0.5228')
    expect(biSvg).toContain('0.5347')
    expect(biSvg).toContain('Bi-elliptic saves 0.0119 v₁')
  })
})
