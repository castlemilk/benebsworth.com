import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DielsAlderFmoDiagram } from '../../../../components/lab/spatial/diagrams/diels-alder-fmo'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { INSPECTION_START, Z_MAX, Z_MIN, Z_TS } from '../models/diels-alder-fmo'
import type { SpatialParams } from '../types'
import { ANGSTROM_TO_WORLD, Y_CENTRE, lesson, stills, toWorld } from './diels-alder-fmo'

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
// Extra corner combinations across all pathways, orbital pairs, and extreme separations.
for (const pathway of [0, 1, 2]) {
  for (const pair of [0, 1]) {
    states.push(
      { separation: Z_MIN, pathway, pair },
      { separation: Z_TS, pathway, pair },
      { separation: Z_MAX, pathway, pair },
    )
  }
}

const fractions = [0, 0.2, 0.325, 0.5, INSPECTION_START, 0.85, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Woodward–Hoffmann orbital symmetry lesson contract', () => {
  it('matches the collection metadata and declares valid controls, presets, stops and camera', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'diels-alder-fmo')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('diels-alder-fmo')
    expect(lesson.blogSlug).toBe('why-four-plus-two-cycloaddition-works-in-the-dark-and-two-plus-two-does-not')
    expect(lesson.title).toBe('Woodward-Hoffmann orbital symmetry')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(DielsAlderFmoDiagram)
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

  it('keeps defaults and presets inside control bounds and satisfies the first-slider E2E contract', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('separation')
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

    const start = lesson.inspectionStart ?? INSPECTION_START
    const atDefault = readoutText(lesson.defaults, start)
    const maxParams: SpatialParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMax = readoutText(maxParams, start)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(maxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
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
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and averages well under 8 ms per tick', () => {
    const startPhase = (lesson.inspectionStart ?? INSPECTION_START) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy: SpatialParams = { separation: Z_MIN, pathway: 0, pair: 1 }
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
      for (const fraction of [0, INSPECTION_START, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        for (const color of [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]) {
          expect(legend.has(color)).toBe(true)
        }
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? INSPECTION_START) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds accurately across pathways, pairs and timeline', () => {
    const start = lesson.inspectionStart ?? INSPECTION_START
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('ALLOWED (A + A) · Diene HOMO (ψ₂) + Alkene LUMO (ψ₂*)')
    expect(entry).toContain('2.40 Å · S(z) = 0.1417')
    expect(entry).toContain('+0.0603, +0.0603 → +0.1205 (+2 S_end)')
    expect(entry).toContain('1.618 |β| · ΔE = −0.0541 |β| (2nd-order)')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Slider max (4.0 Å) drops overlap by ~8.7×.
    const far = readoutText({ separation: Z_MAX, pathway: 0, pair: 0 }, start)
    expect(far).toContain('4.00 Å · S(z) = 0.0163')
    expect(far).toContain('+0.0069, +0.0069 → +0.0139 (+2 S_end)')

    // Diels-Alder TS preset (2.2 Å).
    const ts42 = readoutText({ separation: Z_TS, pathway: 0, pair: 0 }, start)
    expect(ts42).toContain('2.20 Å · S(z) = 0.1809')
    expect(ts42).toContain('+0.0769, +0.0769 → +0.1539 (+2 S_end)')
    expect(ts42).toContain('ΔE = −0.0873 |β|')

    // Inverse FMO in 4+2 switches to S + S with identical overlap.
    const inv42 = readoutText({ separation: 2.4, pathway: 0, pair: 1 }, start)
    expect(inv42).toContain('ALLOWED (S + S) · Diene LUMO (ψ₃*) + Alkene HOMO (ψ₁)')
    expect(inv42).toContain('+0.0603, +0.0603 → +0.1205 (+2 S_end)')

    // Thermal 2+2 forbidden preset (2.2 Å): exact cancellation.
    const ts22 = readoutText({ separation: Z_TS, pathway: 1, pair: 0 }, start)
    expect(ts22).toContain('FORBIDDEN (S × A)')
    expect(ts22).toContain('+0.0904, −0.0904 → 0.0000 (exact cancellation)')
    expect(ts22).toContain('2.000 |β| · ΔE = 0.0000 |β|')

    // UV 2+2* allowed preset (2.2 Å): degenerate first-order stabilisation.
    const uv22 = readoutText({ separation: Z_TS, pathway: 2, pair: 0 }, start)
    expect(uv22).toContain('ALLOWED (A + A) · Excited SOMO (ψ₂*) + Ground LUMO (ψ₂*)')
    expect(uv22).toContain('+0.0904, +0.0904 → +0.1809 (+2 S_end)')
    expect(uv22).toContain('0.000 |β| · ΔE = −0.3165 |β| (1st-order UV)')

    // Scrubbing timeline changes separation, overlap, and 3D frame.
    expect(readoutText(lesson.defaults, 0)).toContain('4.00 Å · S(z) = 0.0163')
    expect(readoutText(lesson.defaults, 1)).toContain('1.54 Å · S(z) = 0.3795')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, TAU)),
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

  it('uses an isotropic right-handed Angstrom-to-world map clearing the floor grid', () => {
    const o = toWorld([0, 0, 0])
    const ex = toWorld([1, 0, 0]).map((v, i) => v - o[i])
    const ey = toWorld([0, 1, 0]).map((v, i) => v - o[i])
    const ez = toWorld([0, 0, 1]).map((v, i) => v - o[i])
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(ANGSTROM_TO_WORLD ** 3, 12)
    expect(o[1]).toBeCloseTo(Y_CENTRE, 12)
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
      const svg = renderToStaticMarkup(
        createElement(DielsAlderFmoDiagram, { params, fraction: INSPECTION_START }),
      )
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const entrySvg = renderToStaticMarkup(
      createElement(DielsAlderFmoDiagram, { params: lesson.defaults, fraction: INSPECTION_START }),
    )
    expect(entrySvg).toContain('Frontier MOs &amp; overlap')
    expect(entrySvg).toContain('Thermal 4+2 · ALLOWED · S_tot = +0.1205')
    expect(entrySvg).toContain('S_L +0.0603')
    expect(entrySvg).toContain('S_R +0.0603')

    const forbiddenSvg = renderToStaticMarkup(
      createElement(DielsAlderFmoDiagram, { params: { separation: Z_TS, pathway: 1, pair: 0 }, fraction: INSPECTION_START }),
    )
    expect(forbiddenSvg).toContain('Thermal 2+2 · FORBIDDEN · S_tot = 0.0000')
    expect(forbiddenSvg).toContain('S_L +0.0904')
    expect(forbiddenSvg).toContain('S_R −0.0904')

    const uvSvg = renderToStaticMarkup(
      createElement(DielsAlderFmoDiagram, { params: { separation: Z_TS, pathway: 2, pair: 0 }, fraction: INSPECTION_START }),
    )
    expect(uvSvg).toContain('UV 2+2* · ALLOWED · S_tot = +0.1809')
    expect(uvSvg).toContain('hν')
    expect(uvSvg).toContain('ΔE −0.317 |β|')
  })
})
