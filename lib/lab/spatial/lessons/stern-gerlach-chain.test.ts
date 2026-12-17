import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SternGerlachChainDiagram } from '../../../../components/lab/spatial/diagrams/stern-gerlach-chain'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorldDir } from './stern-gerlach-chain'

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
// Extra corner combinations covering every mode and analyser tilt.
states.push(
  { theta: 0, mode: 1, theta3: 180 },
  { theta: 180, mode: 1, theta3: 180 },
  { theta: 60, mode: 0, theta3: 180 },
  { theta: 90, mode: 0, theta3: 120 },
  { theta: 90, mode: 1, theta3: 0 },
  { theta: 135, mode: 0, theta3: 45 },
)

const fractions = [0, 0.1, 0.2, 0.38, 0.5, 0.65, 0.8, 0.95, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Sequential Stern-Gerlach analysers lesson contract', () => {
  it('matches collection metadata and declares valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'stern-gerlach-chain')
    expect(lesson.slug).toBe('stern-gerlach-chain')
    expect(lesson.blogSlug).toBe('measuring-spin-sideways-erases-what-you-just-knew')
    expect(lesson.title).toBe('Sequential Stern-Gerlach analysers')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.diagram).toBe(SternGerlachChainDiagram)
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

  it('keeps defaults and presets within control bounds and satisfies the first-slider E2E contract', () => {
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

    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('theta')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const atDefault = text(lesson.defaults, start)
    const maxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMax = text(maxParams, start)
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

  it('is deterministic and averages well under 8 ms per frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    lesson.build(lesson.defaults, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 24
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.5, lesson.inspectionStart ?? 0.95]) {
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
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports exact worked readouts on entry and responds accurately to controls and timeline', () => {
    const start = lesson.inspectionStart ?? 0.95
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('50.0% (cos² 45.0°)')
    expect(entry).toContain('25.0% of |+z⟩ (12.5% of oven)')
    expect(entry).toContain('A₊ +0.500 · A₋ blocked (−0.500)')
    expect(entry).toContain('Stage 3 · detector hit · r = (0.00, 0, −1.00)')

    // Coherent recombine at 90° restores 0.0% at Stage 3.
    const recomb = text({ theta: 90, mode: 1, theta3: 180 }, start)
    expect(recomb).toContain('100.0% (both branches recombined)')
    expect(recomb).toContain('0.0% of |+z⟩ (0.0% of oven)')
    expect(recomb).toContain('A₊ +0.500 · A₋ −0.500 (sum 0.000)')
    expect(recomb).toContain('Stage 3 · dark detector · r = (0, 0, 0)')

    // Aligned middle magnet (0°) gives 100% Stage 2, 0% Stage 3.
    const aligned = text({ theta: 0, mode: 0, theta3: 180 }, start)
    expect(aligned).toContain('100.0% (cos² 0.0°)')
    expect(aligned).toContain('0.0% of |+z⟩ (0.0% of oven)')

    // End of slider (180°) extinguishes Stage 2 and gives 0% Stage 3.
    const endSlider = text({ theta: 180, mode: 0, theta3: 180 }, start)
    expect(endSlider).toContain('0.0% (cos² 90.0°)')
    expect(endSlider).toContain('0.0% of |+z⟩ (0.0% of oven)')

    // Parallel analysers θ₃ = 0°: 25% blocked vs 100% recombined.
    const parallelBlocked = text({ theta: 90, mode: 0, theta3: 0 }, start)
    expect(parallelBlocked).toContain('25.0% of |+z⟩ (12.5% of oven)')
    const parallelRecomb = text({ theta: 90, mode: 1, theta3: 0 }, start)
    expect(parallelRecomb).toContain('100.0% of |+z⟩ (50.0% of oven)')

    // Scrubbing timeline updates both probe readout and 3D wavepacket position.
    expect(text(lesson.defaults, 0)).toContain('Oven · unpolarised')
    expect(text(lesson.defaults, 0.2)).toContain('Stage 1 · |+z⟩ prepared')
    expect(text(lesson.defaults, 0.5)).toContain('Stage 2 · |−θ⟩ blocked')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.2 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.95 * TAU)),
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

  it('uses a proper right-handed basis map from physical coordinates to world coordinates', () => {
    const [ex, ey, ez] = [toWorldDir([1, 0, 0]), toWorldDir([0, 1, 0]), toWorldDir([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBe(1)
  })

  it('renders a valid ink-on-paper SVG plate with exact measurements and valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(SternGerlachChainDiagram, { params, fraction: lesson.inspectionStart ?? 0.95 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const blockedSvg = renderToStaticMarkup(
      createElement(SternGerlachChainDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0.95 }),
    )
    expect(blockedSvg).toContain('With Stage 2 at 90° and Stage 3 pass axis at 180° under blocking the |−θ⟩ branch')
    expect(blockedSvg).toContain('Stage 3 transmits 25.0% (12.5% of the oven beam)')
    expect(blockedSvg).toContain('A₊ = +0.500 and A₋ = −0.500')

    const recombSvg = renderToStaticMarkup(
      createElement(SternGerlachChainDiagram, { params: { theta: 90, mode: 1, theta3: 180 }, fraction: lesson.inspectionStart ?? 0.95 }),
    )
    expect(recombSvg).toContain('under coherent recombination')
    expect(recombSvg).toContain('Stage 2 passes 100.0% of the |+z⟩ beam and Stage 3 transmits 0.0% (0.0% of the oven beam)')
  })
})
