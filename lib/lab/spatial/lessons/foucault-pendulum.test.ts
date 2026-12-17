import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FoucaultPendulumDiagram } from '../../../../components/lab/spatial/diagrams/foucault-pendulum'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { EARTH_CENTRE, EARTH_RADIUS, FLOOR_CENTRE, FLOOR_RADIUS, lesson, stills, toFloorWorld } from './foucault-pendulum'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme corner combinations (poles + high/low spin + both release modes).
states.push(
  { latitude: 90, release: 1, spin: 0.24 },
  { latitude: -90, release: 1, spin: 0.04 },
  { latitude: 0, release: 1, spin: 0.24 },
  { latitude: -33.87, release: 1, spin: 0.24 },
)

const fractions = [0, 0.13, 0.25, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Foucault pendulum lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'foucault-pendulum')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('foucault-pendulum')
    expect(lesson.blogSlug).toBe('the-floor-turns-under-a-pendulum-slower-than-the-earth')
    expect(lesson.title).toBe('Foucault pendulum precession')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(FoucaultPendulumDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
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
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    lesson.build(lesson.defaults, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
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

  it('satisfies the first-slider E2E contract and reports exact worked numbers across presets and timeline', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('latitude')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atParis = readoutText(lesson.defaults, startFraction)
    const atPoleParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atPole = readoutText(atPoleParams, startFraction)
    expect(atPole).not.toBe(atParis)
    expect(JSON.stringify(lesson.build(atPoleParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Paris entry readouts (48.85°N, Rest at rim, half sidereal day).
    expect(atParis).toContain('31.79 h clockwise (+11.33°/h)')
    expect(atParis).toContain('135.5° CW at 11.97 h (271.1°/day)')
    expect(atParis).toContain('1.552 sr (88.9° short of 360°)')
    expect(atParis).toContain('cusps · miss 0.105 A · rim speed 0.000 v₀')

    // North Pole max slider (90°N): period drops from 31.79 h to 23.93 h.
    expect(atPole).toContain('23.93 h clockwise (+15.04°/h)')
    expect(atPole).toContain('180.0° CW at 11.97 h (360.0°/day)')
    expect(atPole).toContain('0.000 sr (0.0° short of 360°)')

    // Sydney (−33.87°S): reverses to anticlockwise, 42.95 h.
    const atSydney = readoutText({ ...lesson.defaults, latitude: -33.87 }, startFraction)
    expect(atSydney).toContain('42.95 h anticlockwise (−8.38°/h)')
    expect(atSydney).toContain('100.3° CCW at 11.97 h (200.6°/day)')
    expect(atSydney).toContain('9.785 sr (southern cap 2.782 sr · 159.4°)')

    // Equator (0°): no precession, no Infinity string.
    const atEquator = readoutText({ ...lesson.defaults, latitude: 0 }, startFraction)
    expect(atEquator).toContain('unbounded · no precession (0.00°/h)')
    expect(atEquator).toContain('6.283 sr (360.0° short of 360°)')

    // Impulse at centre (Paris): zero centre miss, nonzero rim speed.
    const atImpulse = readoutText({ ...lesson.defaults, release: 1 }, startFraction)
    expect(atImpulse).toContain('loops · miss 0.000 A · rim speed 0.105 v₀')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)),
    )
  })

  it('preserves right-handed East-North-Up compass orientation and separates the Earth inset from the floor', () => {
    const origin = toFloorWorld([0, 0], 1)
    const east = toFloorWorld([1, 0], 1).map((v, i) => v - origin[i])
    const north = toFloorWorld([0, 1], 1).map((v, i) => v - origin[i])
    // east × north should point straight up (+y).
    const up = [
      east[1] * north[2] - east[2] * north[1],
      east[2] * north[0] - east[0] * north[2],
      east[0] * north[1] - east[1] * north[0],
    ]
    expect(up[0]).toBeCloseTo(0, 12)
    expect(up[1]).toBeCloseTo(1, 12)
    expect(up[2]).toBeCloseTo(0, 12)
    // Earth inset sits strictly outside the compass floor horizontally.
    const horizontalGap = Math.hypot(EARTH_CENTRE[0] - FLOOR_CENTRE[0], EARTH_CENTRE[2] - FLOOR_CENTRE[2])
    expect(horizontalGap).toBeGreaterThan(FLOOR_RADIUS + EARTH_RADIUS + 0.15)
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
      const svg = renderToStaticMarkup(createElement(FoucaultPendulumDiagram, { params, fraction: lesson.inspectionStart ?? 0 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }

    const parisSvg = renderToStaticMarkup(
      createElement(FoucaultPendulumDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(parisSvg).toContain('At latitude 48.85°N, the Foucault pendulum precesses clockwise at 11.33°/h with period 31.79 h, turning 271.1° per sidereal day (1.552 sr northern cap solid angle).')
    expect(parisSvg).toContain('Syd 42.9h')
    expect(parisSvg).toContain('Paris 31.8h')
    expect(parisSvg).toContain('Pole 23.9h')
    expect(parisSvg).toContain('Miss 0.105 A · rim 0.000')

    const sydneySvg = renderToStaticMarkup(
      createElement(FoucaultPendulumDiagram, { params: { ...lesson.defaults, latitude: -33.87 }, fraction: 0.5 }),
    )
    expect(sydneySvg).toContain('precesses anticlockwise at 8.38°/h with period 42.95 h')

    const equatorSvg = renderToStaticMarkup(
      createElement(FoucaultPendulumDiagram, { params: { ...lesson.defaults, latitude: 0 }, fraction: 0.5 }),
    )
    expect(equatorSvg).toContain('does not precess (unbounded period, 0.00°/h, northern cap solid angle 6.283 sr)')

    const impulseSvg = renderToStaticMarkup(
      createElement(FoucaultPendulumDiagram, { params: { ...lesson.defaults, release: 1 }, fraction: 0.5 }),
    )
    expect(impulseSvg).toContain('Miss 0.000 A · rim 0.105 v₀')
  })
})
