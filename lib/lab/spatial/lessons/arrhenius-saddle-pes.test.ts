import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArrheniusSaddlePesDiagram } from '../../../../components/lab/spatial/diagrams/arrhenius-saddle-pes'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './arrhenius-saddle-pes'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Extreme corners across regimes, energies, vibrations, and phases.
  { energy: 0.15, regime: 0, vibration: 0, phase: 0 },
  { energy: 1.0, regime: 0, vibration: 0.4, phase: 180 },
  { energy: 0.15, regime: 1, vibration: 0, phase: 0 },
  { energy: 1.0, regime: 1, vibration: 0.4, phase: 270 },
  { energy: 0.85, regime: 2, vibration: 0, phase: 0 },
  { energy: 0.55, regime: 2, vibration: 0.35, phase: 90 },
  { energy: 1.0, regime: 2, vibration: 0.4, phase: 330 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, 0.38, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Potential energy surface and saddle point lesson contract', () => {
  it('matches the study specification and defines valid controls, presets, stops, and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'arrhenius-saddle-pes')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('arrhenius-saddle-pes')
    expect(lesson.blogSlug).toBe('why-a-reaction-climbs-a-mountain-pass-instead-of-going-straight')
    expect(lesson.title).toBe('Potential energy surface and saddle point')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(ArrheniusSaddlePesDiagram)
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

  it('keeps defaults and presets inside control ranges and satisfies the E2E first-slider contract', () => {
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
    expect(lesson.controls[0]).toBe(firstSlider)
    expect(firstSlider?.key).toBe('energy')
    const start = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = readoutText(lesson.defaults, start)
    const maxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(maxParams, start)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(maxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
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
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and averages well under 8 ms per frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy = { energy: 0.55, regime: 2, vibration: 0.35, phase: 0 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 24
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      const colors = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colors) expect(legend.has(color)).toBe(true)
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds accurately to controls and timeline', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('Reactive · crossed at 18.3 fs · +0.128 eV vs E_a')
    expect(entry).toContain('0.422 eV (9.73 kcal/mol, 8.9% of D_e) at (0.931, 0.931) Å')
    expect(entry).toContain('ν‡ = 2025i cm⁻¹, ν_s = 2113 cm⁻¹ · λ = (−5.06, +16.55) eV/Å²')
    expect(entry).toContain('t = 24.0 fs · (0.75, 1.31) Å · V 0.217 eV · prod vib 0.002 eV')

    // End of first slider (energy = 1.00 eV): faster crossing and strong bobsled product vibration.
    const fast = readoutText({ ...lesson.defaults, energy: 1.0 }, start)
    expect(fast).toContain('Reactive · crossed at 12.4 fs · +0.578 eV vs E_a')
    expect(fast).toContain('prod vib 0.351 eV')

    // Sub-barrier bounce preset (0.30 eV < 0.422 eV).
    const bounce = readoutText({ ...lesson.defaults, energy: 0.3 }, start)
    expect(bounce).toContain('Non-reactive bounce · turned at 23.7 fs · −0.122 eV vs E_a')

    // Exothermic early pass preset.
    const exo = readoutText({ ...lesson.defaults, regime: 1 }, start)
    expect(exo).toContain('0.201 eV (4.64 kcal/mol, 4.2% of D_e) at (1.085, 0.831) Å')
    expect(exo).toContain('V −0.344 eV · prod vib 0.345 eV')

    // Endothermic late pass with vibration (Polanyi's rule) vs pure translation bounce.
    const endoVib = readoutText({ energy: 0.55, regime: 2, vibration: 0.35, phase: 0 }, start)
    expect(endoVib).toContain('Reactive · crossed at 17.4 fs · +0.177 eV vs E_a')
    expect(endoVib).toContain('0.723 eV (16.67 kcal/mol, 15.2% of D_e) at (0.857, 1.041) Å')

    const endoBounce = readoutText({ energy: 0.85, regime: 2, vibration: 0, phase: 0 }, start)
    expect(endoBounce).toContain('Non-reactive bounce · turned at 16.0 fs · +0.127 eV vs E_a')

    // Timeline scrubbing moves the reaction bead from reactant valley over the pass to exit channel.
    expect(readoutText(lesson.defaults, 0)).toContain('t = 0.0 fs · (2.78, 0.74) Å')
    expect(readoutText(lesson.defaults, 0.38)).toContain('t = 18.2 fs · (0.88, 0.87) Å')
    expect(readoutText(lesson.defaults, 1)).toContain('(0.74, 2.97) Å')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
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

  it('maps bond coordinates monotonically and clips extreme energies inside world bounds', () => {
    const low = toWorld(0.5, 0.5, -0.6)
    const high = toWorld(3.0, 3.0, 20.0)
    expect(high[0]).toBeGreaterThan(low[0])
    expect(high[2]).toBeGreaterThan(low[2])
    expect(high[1]).toBeGreaterThan(low[1])
    for (const v of [...low, ...high]) expect(Math.abs(v)).toBeLessThanOrEqual(2.5)
  })

  it('renders an accessible ink-on-paper plate with zero NaN/Infinity and valid stills', () => {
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
        createElement(ArrheniusSaddlePesDiagram, { params, fraction: lesson.inspectionStart ?? 0.5 }),
      )
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(ArrheniusSaddlePesDiagram, { params: lesson.defaults, fraction: 0.5 }),
    )
    expect(defaultSvg).toContain('E_a = 0.422 eV (8.9% of bond dissociation D_e = 4.75 eV)')
    expect(defaultSvg).toContain('2025i cm⁻¹')
    expect(defaultSvg).toContain('reactive crossing')
    expect(defaultSvg).toContain('10^72.7 times faster')

    const bounceSvg = renderToStaticMarkup(
      createElement(ArrheniusSaddlePesDiagram, { params: { ...lesson.defaults, energy: 0.3 }, fraction: 0.5 }),
    )
    expect(bounceSvg).toContain('non-reactive bounce')
  })
})
