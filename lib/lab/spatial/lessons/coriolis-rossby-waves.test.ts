import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CoriolisRossbyWavesDiagram } from '../../../../components/lab/spatial/diagrams/coriolis-rossby-waves'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { earthPoint, lesson, localBasis, stills } from './coriolis-rossby-waves'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corner extremes across all three sliders.
for (const wind of [0, 50]) {
  for (const wavenumber of [2, 8]) {
    for (const meridional of [0, 4]) states.push({ wind, wavenumber, meridional })
  }
}
const fractions = [0, 0.17, 0.35, 0.5, 0.78, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Rossby planetary waves lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'coriolis-rossby-waves')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.diagram).toBe(CoriolisRossbyWavesDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and presets inside control ranges and places a range slider first', () => {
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
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('wind')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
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
        expect(vertices.length).toBeGreaterThan(200)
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
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy = { wind: 50, wavenumber: 8, meridional: 4 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    for (const params of states) {
      const frame = lesson.build(params, startPhase)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked numbers on entry and responds to first slider max, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('−12.85 m/s (west)')
    expect(entry).toContain('8.5 d')
    expect(entry).toContain('+46.28 m/s (east · k > l)')
    expect(entry).toContain('m_s = 3.93')
    expect(entry).toContain('U_s = 32.85 m/s')
    expect(entry).toContain('−21.2° · +33.0° · +76.3°')

    // First non-choice slider moved to max MUST change both readouts and 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const atMax = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('+17.15 m/s (east)')
    expect(maxText).toContain('+76.28 m/s (east · k > l)')
    expect(maxText).toContain('+28.3° · +82.4° · +125.7°')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Stationary blocking preset: wavenumber 4 nearly freezes at U = 20 m/s.
    const blocking = text({ wind: 20, wavenumber: 4, meridional: 1 }, start)
    expect(blocking).toContain('+0.68 m/s (east)')
    expect(blocking).toContain('121.2 d')
    expect(blocking).toContain('+1.1°')

    // Westward energy preset (k < l): both phase and group speeds point west.
    const westEnergy = text({ wind: 5, wavenumber: 2, meridional: 3 }, start)
    expect(westEnergy).toContain('−20.27 m/s (west)')
    expect(westEnergy).toContain('−4.72 m/s (west · k < l)')
    expect(westEnergy).toContain('m_s = 7.53')

    // Zero-wind limit: still air, crests march west, energy marches east.
    const zeroWind = text({ wind: 0, wavenumber: 3, meridional: 1 }, start)
    expect(zeroWind).toContain('−32.85 m/s (west)')
    expect(zeroWind).toContain('+26.28 m/s (east · k > l)')
    expect(zeroWind).toContain('none (all west)')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('uses a right-handed spherical coordinate basis so Northern Hemisphere cyclonic spin is anticlockwise', () => {
    for (const latDeg of [-45, 0, 45, 70]) {
      for (const lonDeg of [-90, -55, 0, 120]) {
        const { east, north, up } = localBasis((latDeg * Math.PI) / 180, (lonDeg * Math.PI) / 180)
        const det = east[0] * (north[1] * up[2] - north[2] * up[1])
          - east[1] * (north[0] * up[2] - north[2] * up[0])
          + east[2] * (north[0] * up[1] - north[1] * up[0])
        expect(det).toBeCloseTo(1, 12)
        const p = earthPoint(1, (latDeg * Math.PI) / 180, (lonDeg * Math.PI) / 180)
        expect(Math.hypot(p[0] - up[0], p[1] - up[1], p[2] - up[2])).toBeLessThan(1e-12)
      }
    }
  })

  it('renders a plate whose title states exact measurements, for stills naming valid params', () => {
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

    const svg = renderToStaticMarkup(createElement(CoriolisRossbyWavesDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svg).toContain('mean eastward jet U = 20 m/s, zonal wavenumber m = 3')
    expect(svg).toContain('phase speed c_x is −12.85 m/s')
    expect(svg).toContain('group speed c_gx is +46.28 m/s')
    expect(svg).toContain('stationary wavenumber m_s is 3.93')
    expect(svg).toContain('±1.44×10⁻⁵ s⁻¹')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const rendered = renderToStaticMarkup(createElement(CoriolisRossbyWavesDiagram, { params, fraction }))
        expect(rendered).not.toContain('NaN')
        expect(rendered).not.toContain('Infinity')
      }
    }

    const westSvg = renderToStaticMarkup(
      createElement(CoriolisRossbyWavesDiagram, { params: { wind: 5, wavenumber: 2, meridional: 3 }, fraction: 0.5 }),
    )
    expect(westSvg).toContain('−20.27 m/s')
    expect(westSvg).toContain('−4.72 m/s')
    expect(westSvg).toContain('m_s=7.53')
  })
})
