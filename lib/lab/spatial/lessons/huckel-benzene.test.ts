import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HuckelBenzeneDiagram } from '../../../../components/lab/spatial/diagrams/huckel-benzene'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, ringRadius, stills, toWorld } from './huckel-benzene'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Clamped orbital state (k = 7 on n = 4) and ionic 4k+2 / 4k edge states.
  { n: 4, orbital: 7, charge: 0 },
  { n: 3, orbital: 0, charge: 1 },
  { n: 7, orbital: 2, charge: 1 },
  { n: 6, orbital: 0, charge: 0 },
  { n: 6, orbital: 5, charge: 0 },
  { n: 8, orbital: 7, charge: -1 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}

const fractions = [0, 0.125, 0.25, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Hückel aromaticity and Frost circles lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and first range slider', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'huckel-benzene')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('huckel-benzene')
    expect(lesson.blogSlug).toBe('why-six-pi-electrons-stabilise-a-ring-and-four-destabilise-it')
    expect(lesson.title).toBe('Huckel aromaticity and Frost circles')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(HuckelBenzeneDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)

    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('n')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
  })

  it('keeps defaults and every preset inside the control ranges and on valid choices', () => {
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

  it('builds finite geometry inside ±3.15 within the object budgets for every state and frame', () => {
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
          expect(surface.indices.length % 3).toBe(0)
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
    const heavy = { n: 8, orbital: 7, charge: 0 }
    lesson.build(heavy, 0.5)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    const entry = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entryItem of lesson.legend) expect(used.has(entryItem.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to first slider End=8, presets, clamping and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('k = 1 (m = 1, cos)')
    expect(entry).toContain('E = α + 1.000β')
    expect(entry).toContain('C₆H₆ (6 π e⁻) · E_π = 6α + 8.000β · aromatic · gap 2.000|β|')
    expect(entry).toContain('+2.000β vs ethylenes · +1.012β vs linear chain')
    expect(entry).toContain('p_π = 0.667 / bond')
    expect(entry).toContain('c₀ = +0.577')

    // E2E contract: setting FIRST non-choice slider (n) to max (8) changes both readouts and 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxedText = readoutText(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('C₈H₈ (8 π e⁻) · E_π = 8α + 9.657β · antiaromatic · 2 unpaired, gap 0')
    expect(maxedText).toContain('+1.657β vs ethylenes · +0.139β vs linear chain')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Cyclobutadiene preset (4π antiaromatic).
    const cbd = readoutText({ n: 4, orbital: 1, charge: 0 }, start)
    expect(cbd).toContain('E = α + 0.000β')
    expect(cbd).toContain('C₄H₄ (4 π e⁻) · E_π = 4α + 4.000β · antiaromatic · 2 unpaired, gap 0')
    expect(cbd).toContain('0.000β vs ethylenes · −0.472β vs linear chain')

    // Cyclopentadienyl anion preset (6π aromatic).
    const cp = readoutText({ n: 5, orbital: 1, charge: -1 }, start)
    expect(cp).toContain('C₅H₅⁻ (6 π e⁻) · E_π = 6α + 6.472β · aromatic · gap 2.236|β|')
    expect(cp).toContain('+2.472β vs ethylenes · +1.008β vs linear chain')

    // Clamped orbital notice when k > n − 1.
    expect(readoutText({ n: 4, orbital: 7, charge: 0 }, start)).toContain('clamped from 7')

    // Timeline stops change both readout coefficients and 3D frame.
    const at90 = readoutText(lesson.defaults, 0.25)
    expect(at90).toContain('φ = 90°')
    expect(at90).toContain('c₀ = 0.000')
    expect(readoutText(lesson.defaults, 0.5)).toContain('c₀ = −0.577')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU)))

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

  it('maps model space to world space by a proper rotation taking +Z (2p_z axis) strictly to +Y up', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBeCloseTo(1, 12)
    expect(ringRadius(6)).toBeCloseTo(1.81, 12)
  })

  it('renders a valid ink-on-paper Frost-circle plate and validates all stills', () => {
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

    const benzeneSvg = renderToStaticMarkup(createElement(HuckelBenzeneDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(benzeneSvg).toContain('Benzene (C₆H₆, n = 6, 6 π electrons) is aromatic (4k+2)')
    expect(benzeneSvg).toContain('Total π energy is 6α + 8.000β')
    expect(benzeneSvg).toContain('delocalisation energy +2.000β over isolated ethylenes and +1.012β relative to the open linear polyene')
    expect(benzeneSvg).toContain('vs linear +1.012β')
    expect(benzeneSvg).not.toContain('NaN')
    expect(benzeneSvg).not.toContain('Infinity')

    const cbdSvg = renderToStaticMarkup(createElement(HuckelBenzeneDiagram, { params: { n: 4, orbital: 1, charge: 0 }, fraction: 0 }))
    expect(cbdSvg).toContain('Cyclobutadiene (C₄H₄, n = 4, 4 π electrons) is antiaromatic (4k)')
    expect(cbdSvg).toContain('vs ethylenes 0.000β')
    expect(cbdSvg).toContain('vs linear −0.472β')

    const cpSvg = renderToStaticMarkup(createElement(HuckelBenzeneDiagram, { params: { n: 5, orbital: 1, charge: -1 }, fraction: 0 }))
    expect(cpSvg).toContain('Cyclopentadienyl anion (C₅H₅⁻, n = 5, 6 π electrons) is aromatic (4k+2)')
    expect(cpSvg).toContain('vs linear +1.008β')

    for (const params of states) {
      const markup = renderToStaticMarkup(createElement(HuckelBenzeneDiagram, { params, fraction: 0.25 }))
      expect(markup).not.toContain('NaN')
      expect(markup).not.toContain('Infinity')
    }
  })
})
