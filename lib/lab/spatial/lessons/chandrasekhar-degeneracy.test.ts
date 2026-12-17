import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChandrasekharDegeneracyDiagram } from '../../../../components/lab/spatial/diagrams/chandrasekhar-degeneracy'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { EARTH_RADIUS_KM, MU_E_FE, integrateChandrasekhar } from '../models/chandrasekhar-degeneracy'
import type { SpatialParams } from '../types'
import { MAX_WORLD_RADIUS, lesson, stills, worldScalePerKm } from './chandrasekhar-degeneracy'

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
const fractions = [0, 0.15, 0.35, 0.5, 0.65, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Chandrasekhar relativistic white dwarf lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'chandrasekhar-degeneracy')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(ChandrasekharDegeneracyDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges and on valid choices', () => {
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

  it('builds finite geometry inside ±3.2 within object budgets for every state and frame', () => {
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
        expect(extent).toBeLessThanOrEqual(3.2)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(
            surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length),
          ).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect(
          (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0),
        ).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy = { ...lesson.defaults, xc: 10.0, compareNr: 1 }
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
      for (const fraction of [0, lesson.inspectionStart ?? 0.35, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0.35) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked entry readouts and responds to first slider max, composition, and timeline', () => {
    const start = lesson.inspectionStart ?? 0.35
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('0.7356 M☉ (50.5% of 1.4563 M☉)')
    expect(entry).toContain('7,700 km (1.209 R⊕ · n=3/2: 9,835 km)')
    expect(entry).toContain('Γ_eff(0) = 1.4701')
    expect(entry).toContain('r/R = 0.35 · x = 1.219')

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

    // E2E contract: FIRST non-choice control is a range slider with default < max,
    // and setting it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('1.3947 M☉ (95.8% of 1.4563 M☉)')
    expect(maxText).toContain('2,073 km (0.325 R⊕ · n=3/2: 7,947 km)')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Iron core shifts M_Ch down to 1.2555 M_sun.
    const ironText = text({ ...lesson.defaults, xc: 5.0, muE: MU_E_FE }, start)
    expect(ironText).toContain('1.0973 M☉ (87.4% of 1.2555 M☉)')

    // Timeline scrubbing changes both readouts and 3D frame.
    expect(text(lesson.defaults, 0)).not.toBe(text(lesson.defaults, 1))
    expect(text(lesson.defaults, 1)).toContain('m = 100.0% M')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.1 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.85 * TAU)),
    )
  })

  it('preserves exact linear radius ratios R / R_Earth and R / R_NR within the world box', () => {
    for (const xc of [0.2, 0.35, 1.5, 5.0, 10.0]) {
      const sol = integrateChandrasekhar(xc)
      const scale = worldScalePerKm(sol.radiusKm, sol.nrRadiusKm)
      expect(Math.max(sol.radiusKm, sol.nrRadiusKm, EARTH_RADIUS_KM) * scale).toBeLessThanOrEqual(
        MAX_WORLD_RADIUS + 1e-9,
      )
      expect((sol.radiusKm * scale) / (EARTH_RADIUS_KM * scale)).toBeCloseTo(sol.radiusEarth, 12)
      expect((sol.nrRadiusKm * scale) / (EARTH_RADIUS_KM * scale)).toBeCloseTo(sol.nrRadiusEarth, 12)
    }
  })

  it('renders a plate whose title states exact measurements, for valid stills with zero NaN', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const start = lesson.inspectionStart ?? 0.35
    const svgDefault = renderToStaticMarkup(
      createElement(ChandrasekharDegeneracyDiagram, { params: lesson.defaults, fraction: start }),
    )
    expect(svgDefault).toContain('mass M = 0.7356 M_sun (50.5% of Chandrasekhar limit 1.4563 M_sun)')
    expect(svgDefault).toContain('radius R = 7,700 km (1.209 Earth radii)')
    expect(svgDefault).toContain('non-relativistic n = 3/2 radius 9,835 km')
    expect(svgDefault).toContain('Γ_eff = 1.4701')
    expect(svgDefault).not.toContain('NaN')
    expect(svgDefault).not.toContain('Infinity')

    for (const params of states) {
      for (const fraction of [0, start, 1]) {
        const svg = renderToStaticMarkup(
          createElement(ChandrasekharDegeneracyDiagram, { params, fraction }),
        )
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const svgIron = renderToStaticMarkup(
      createElement(ChandrasekharDegeneracyDiagram, {
        params: { ...lesson.defaults, xc: 5.0, muE: MU_E_FE },
        fraction: start,
      }),
    )
    expect(svgIron).toContain('iron-56 (μ_e = 2.154)')
    expect(svgIron).toContain('Chandrasekhar limit 1.2555 M_sun')
  })
})
