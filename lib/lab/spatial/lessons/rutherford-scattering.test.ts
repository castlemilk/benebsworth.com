import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RutherfordScatteringDiagram } from '../../../../components/lab/spatial/diagrams/rutherford-scattering'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { DETECTOR_WORLD_RADIUS, lesson, stills, toWorld } from './rutherford-scattering'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Worst-case bounding-box and scaling corners.
  { impact: 2.5, energy: 3, cone: 1 },
  { impact: 0.1, energy: 3, cone: 1 },
  { impact: 2.5, energy: 12, cone: 0 },
  { impact: 0.1, energy: 12, cone: 1 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, 0.32, 0.5, 0.78, 0.94, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Rutherford hyperbolic scattering lesson contract', () => {
  it('matches the study specification and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'rutherford-scattering')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('rutherford-scattering')
    expect(lesson.blogSlug).toBe('how-one-backward-alpha-particle-shrank-the-atom')
    expect(lesson.title).toBe('Rutherford hyperbolic scattering')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(RutherfordScatteringDiagram)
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

  it('keeps defaults and every preset inside control ranges and satisfies the E2E first-slider contract', () => {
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
    expect(firstSlider?.key).toBe('impact')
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
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and averages well under 8 ms per frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { impact: 0.45, energy: 3, cone: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 24
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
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
    expect(entry).toContain('96.0° (backscatter), e = 1.345')
    expect(entry).toContain('48.51 fm (d₀ = 41.37 fm, b = 18.61 fm)')
    expect(entry).toContain('3.50 b/sr (350 fm²/sr, σ>90° = 13.44 b)')
    expect(entry).toContain('r = 48.51 fm, v = 0.384 v∞ (at periapsis)')

    // Boundary preset (b = d₀/2 -> 90.0°).
    const boundary = readoutText({ ...lesson.defaults, impact: 0.5 }, start)
    expect(boundary).toContain('90.0° (boundary), e = 1.414')
    expect(boundary).toContain('49.93 fm')
    expect(boundary).toContain('4.28 b/sr')

    // Near head-on preset (b/d₀ = 0.1).
    const headOn = readoutText({ ...lesson.defaults, impact: 0.1, cone: 0 }, start)
    expect(headOn).toContain('157.4° (backscatter), e = 1.020')
    expect(headOn).toContain('41.78 fm')
    expect(headOn).toContain('1.16 b/sr')

    // End of first slider (b/d₀ = 2.5 at 5.5 MeV -> shallow forward angle 22.6°).
    const forward = readoutText({ ...lesson.defaults, impact: 2.5 }, start)
    expect(forward).toContain('22.6° (forward), e = 5.099')
    expect(forward).toContain('126.15 fm')
    expect(forward).toContain('723 b/sr')

    // Fast forward preset (12 MeV, b/d₀ = 2.5).
    const fast = readoutText({ impact: 2.5, energy: 12, cone: 1 }, start)
    expect(fast).toContain('d₀ = 18.96 fm')
    expect(fast).toContain('152 b/sr')
    expect(fast).toContain('σ>90° = 2.82 b')

    // Timeline scrubbing moves the alpha particle between incoming beam, periapsis, and detector.
    expect(readoutText(lesson.defaults, 0)).toContain('r = 240.00 fm, v = 0.910 v∞ (approaching)')
    expect(readoutText(lesson.defaults, 1)).toContain('r = 240.00 fm, v = 0.910 v∞ (receding)')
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

  it('scales model coordinates uniformly into the detector sphere with right-handed orientation', () => {
    const [ex, ey, ez] = [toWorld([240, 0, 0]), toWorld([0, 240, 0]), toWorld([0, 0, 240])]
    expect(ex[0]).toBeCloseTo(DETECTOR_WORLD_RADIUS, 12)
    expect(ey[1]).toBeCloseTo(DETECTOR_WORLD_RADIUS, 12)
    expect(ez[2]).toBeCloseTo(DETECTOR_WORLD_RADIUS, 12)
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
      const svg = renderToStaticMarkup(createElement(RutherfordScatteringDiagram, { params, fraction: lesson.inspectionStart ?? 0.5 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(RutherfordScatteringDiagram, { params: lesson.defaults, fraction: 0.5 }),
    )
    expect(defaultSvg).toContain('backscattered beyond 90° to θ = 96.0°')
    expect(defaultSvg).toContain('e = 1.345')
    expect(defaultSvg).toContain('r_min = 48.51 fm')
    expect(defaultSvg).toContain('dσ/dΩ = 3.50 b/sr')
    expect(defaultSvg).toContain('b = d₀/2 at 90°')

    const forwardSvg = renderToStaticMarkup(
      createElement(RutherfordScatteringDiagram, { params: { ...lesson.defaults, impact: 2.5 }, fraction: 0.5 }),
    )
    expect(forwardSvg).toContain('forward-scattered below 90° to θ = 22.6°')
    expect(forwardSvg).toContain('dσ/dΩ = 723 b/sr')
  })
})
