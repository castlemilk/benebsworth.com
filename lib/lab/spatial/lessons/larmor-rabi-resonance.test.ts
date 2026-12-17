import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LarmorRabiResonanceDiagram } from '../../../../components/lab/spatial/diagrams/larmor-rabi-resonance'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { STOP_FOUR_PI, STOP_PI, STOP_PI_HALF, STOP_TWO_PI } from '../models/larmor-rabi-resonance'
import type { SpatialParams } from '../types'
import { OMEGA_SCALE, SPHERE_RADIUS, lesson, stills, toWorld } from './larmor-rabi-resonance'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme corner combinations for bounding-box and budget stress tests.
states.push(
  { detuning: -3, drive: 0.04, view: 0 },
  { detuning: 3, drive: 0.04, view: 0 },
  { detuning: -3, drive: 0.2, view: 1 },
  { detuning: 3, drive: 0.2, view: 2 },
)

const fractions = [0, 0.06, STOP_PI_HALF, 1 / (4 * Math.SQRT2), STOP_PI, STOP_TWO_PI, 0.75, 0.999, STOP_FOUR_PI]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Larmor-Rabi resonance lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'larmor-rabi-resonance')
    expect(lesson.slug).toBe('larmor-rabi-resonance')
    expect(lesson.blogSlug).toBe('a-tiny-sideways-field-can-flip-a-spin-upside-down')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.title).toBe('Rabi oscillations in the rotating frame')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(LarmorRabiResonanceDiagram)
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

  it('keeps defaults and every preset inside control ranges and valid choices', () => {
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

  it('builds finite geometry strictly inside ±3.15 within object budgets across every state and frame', () => {
    expect(SPHERE_RADIUS).toBeLessThan(2.5)
    expect(OMEGA_SCALE * Math.sqrt(10)).toBeLessThan(3.1)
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
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy = { detuning: -3, drive: 0.04, view: 0 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const f of [0, STOP_PI_HALF, STOP_PI, STOP_TWO_PI]) {
        const frame = lesson.build(params, f * TAU)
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

  it('satisfies the first-slider E2E contract, reports worked entry readouts, and responds to controls and timeline', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('detuning')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('100.0% (peak 100.0%, Sz = −1.000)')
    expect(entry).toContain('1.000 Ω₁ · 90.0° from +z')
    expect(entry).toContain('6.25 turns (static B₁ max 0.64%)')
    expect(entry).toContain('max |ΔS| =')

    // Setting the first range slider (detuning) to max = 3 changes both readouts and 3D frame.
    const atMaxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMax = readoutText(atMaxParams, start)
    expect(atMax).not.toBe(entry)
    expect(atMax).toContain('9.4% (peak 10.0%')
    expect(atMax).toContain('3.162 Ω₁ · 18.4° from +z')
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Half-maximum detuning Δ = Ω₁ at its first peak (τ = π/√2) reaches 50.0% inversion with Ω_R = 1.414 Ω₁ and α = 45.0°.
    const halfMaxAtPeak = readoutText({ detuning: 1, drive: 0.08, view: 0 }, 1 / (4 * Math.SQRT2))
    expect(halfMaxAtPeak).toContain('50.0% (peak 50.0%, Sz = 0.000)')
    expect(halfMaxAtPeak).toContain('1.414 Ω₁ · 45.0° from +z')

    // Very weak drive preset Ω₁/Ω₀ = 0.04 doubles Larmor turns to 12.5 per π-pulse while keeping 100% inversion.
    const weak = readoutText({ detuning: 0, drive: 0.04, view: 0 }, STOP_PI)
    expect(weak).toContain('100.0% (peak 100.0%')
    expect(weak).toContain('12.50 turns (static B₁ max 0.16%)')

    // Timeline scrubbing moves from π/2 pulse (50.0%) through π pulse (100.0%) to 2π return (0.0%).
    expect(readoutText(lesson.defaults, STOP_PI_HALF)).toContain('50.0% (peak 100.0%, Sz = 0.000)')
    expect(readoutText(lesson.defaults, STOP_TWO_PI)).toContain('0.0% (peak 100.0%, Sz = +1.000)')
    expect(JSON.stringify(lesson.build(lesson.defaults, STOP_PI_HALF * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, STOP_PI * TAU)),
    )

    // Frame view choice switches geometry cleanly.
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, view: 1 }, start * TAU))).not.toBe(
      JSON.stringify(lesson.build({ ...lesson.defaults, view: 2 }, start * TAU)),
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

  it('maps model space to world space by a proper rotation with +Sz mapped to +Y up', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0], 1), toWorld([0, 1, 0], 1), toWorld([0, 0, 1], 1)]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBeCloseTo(1, 12)
  })

  it('renders a valid ink-on-paper plate with accessible measurements and valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(LarmorRabiResonanceDiagram, { params, fraction: STOP_PI }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('FWHM = 2Ω₁')
    }

    const resonantSvg = renderToStaticMarkup(
      createElement(LarmorRabiResonanceDiagram, { params: lesson.defaults, fraction: STOP_PI }),
    )
    expect(resonantSvg).toContain('generalised Rabi frequency is 1.000 Ω₁ with effective-field tilt 90.0°')
    expect(resonantSvg).toContain('Current inversion at Ω₁t = 3.14 is 100.0%, Lorentzian peak inversion is 100.0%')

    const halfMaxSvg = renderToStaticMarkup(
      createElement(LarmorRabiResonanceDiagram, {
        params: { detuning: 1, drive: 0.08, view: 0 },
        fraction: 1 / (4 * Math.SQRT2),
      }),
    )
    expect(halfMaxSvg).toContain('generalised Rabi frequency is 1.414 Ω₁ with effective-field tilt 45.0°')
    expect(halfMaxSvg).toContain('is 50.0%, Lorentzian peak inversion is 50.0% with FWHM = 2Ω₁')
  })
})
