import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LoraLowRankSubspaceDiagram } from '../../../../components/lab/spatial/diagrams/lora-low-rank-subspace'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { WORLD_SCALE, lesson, stills, toWorld } from './lora-low-rank-subspace'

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
const fractions = [0, 0.18, 0.35, 0.52, 0.7, 0.85, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('LoRA low-rank subspace lesson contract', () => {
  it('matches the collection entry and names a plate, stops, cameraDistance, and entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'lora-low-rank-subspace')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(LoraLowRankSubspaceDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control bounds with first non-choice slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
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

  it('builds finite geometry strictly inside ±3.15 within object budgets for every state and frame', () => {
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

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    lesson.build(lesson.defaults, startPhase)
    const started = performance.now()
    for (let i = 0; i < 40; i++) {
      const f = i / 39
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 40).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.35, 0.7, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colours = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const colour of colours) expect(legend.has(colour)).toBe(true)
      }
    }
    const entry = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds to first slider max, rank choices, and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('0.299 · 0.299 (93.2% energy)')
    expect(entry).toContain('95.72% at r = 8 (r₉₅ = 7)')
    expect(entry).toContain('65,536 / 16.78M (0.391% · 256× fewer)')
    expect(entry).toContain('0.172')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Critical E2E contract: moving the first non-choice slider (alpha) to max changes BOTH readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const atMax: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('0.111 · 0.111 (98.9% energy)')
    expect(maxText).toContain('99.95% at r = 8 (r₉₅ = 2)')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Flat spectrum failure preset and rank choices respond accurately.
    const flat = text({ ...lesson.defaults, alpha: 0.3 }, start)
    expect(flat).toContain('5.81% at r = 8 (r₉₅ = 3,617)')
    expect(flat).toContain('0.719 · 0.719 (76.2% energy)')

    const r1 = text({ ...lesson.defaults, rank3d: 1 }, 0.35)
    expect(r1).toContain('0.467 · 0.554 (76.5% energy)')
    expect(r1).toContain('0.467 (along v₂ · attains σ₂)')

    const r3 = text({ ...lesson.defaults, rank3d: 3, rankLlm: 64 }, start)
    expect(r3).toContain('0.000 · 0.000 (100.0% energy)')
    expect(r3).toContain('99.63% at r = 64')
    expect(r3).toContain('524,288 / 16.78M (3.125% · 32× fewer)')

    // Timeline scrub changes both readouts and 3D frame.
    expect(text(lesson.defaults, 0)).toContain('0.000 (along v₁ · zero gap)')
    expect(text(lesson.defaults, 1)).toContain('0.299 (along v₃ · attains σ₃)')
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

  it('preserves positive orientation and keeps WORLD_SCALE comfortably inside the ±3.15 box', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(WORLD_SCALE).toBeLessThan(2.8)
  })

  it('renders a plate with accessible title and exact values, and defines valid scene and plate stills', () => {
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
        createElement(LoraLowRankSubspaceDiagram, { params, fraction: lesson.inspectionStart ?? 0.7 }),
      )
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(LoraLowRankSubspaceDiagram, { params: lesson.defaults, fraction: 0.7 }),
    )
    expect(defaultSvg).toContain('Spectral energy vs rank')
    expect(defaultSvg).toContain('95.72%')
    expect(defaultSvg).toContain('65,536')
    expect(defaultSvg).toContain('0.391%')
    expect(defaultSvg).toContain('256×')
    expect(defaultSvg).toContain('r₉₅ = 7')

    const flatSvg = renderToStaticMarkup(
      createElement(LoraLowRankSubspaceDiagram, { params: { ...lesson.defaults, alpha: 0.3 }, fraction: 0.7 }),
    )
    expect(flatSvg).toContain('5.81%')
    expect(flatSvg).toContain('3,617')
  })
})
