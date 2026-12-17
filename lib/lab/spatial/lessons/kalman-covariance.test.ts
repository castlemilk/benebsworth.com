import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KalmanCovarianceDiagram } from '../../../../components/lab/spatial/diagrams/kalman-covariance'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { STEPS } from '../models/kalman-covariance'
import type { SpatialParams } from '../types'
import { START_FRACTION, computeScales, lesson, stills, toWorld } from './kalman-covariance'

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
// Extreme corner combinations (high/low sensor noise, high/low process noise, blackout on/off).
states.push(
  { sigmaZ: 2.5, processQ: 2.0, dropout: 1 },
  { sigmaZ: 0.1, processQ: 2.0, dropout: 1 },
  { sigmaZ: 2.5, processQ: 0.01, dropout: 1 },
  { sigmaZ: 0.1, processQ: 0.01, dropout: 0 },
)

const fractions = [0, 0.05, 3 / STEPS, 0.45, 15 / STEPS, 16 / STEPS, 0.85, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Kalman filter covariance ellipsoid lesson contract', () => {
  it('matches metadata, collection entry when registered, plate, stops and camera bounds', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'kalman-covariance')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('kalman-covariance')
    expect(lesson.blogSlug).toBe('how-a-kalman-filter-weighs-a-noisy-sensor-against-physics')
    expect(lesson.title).toBe('Kalman filter covariance ellipsoid')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(KalmanCovarianceDiagram)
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
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = START_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy = { sigmaZ: 2.5, processQ: 2.0, dropout: 1 }
    lesson.build(heavy, 1)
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
      for (const fraction of [0, 15 / STEPS, 16 / STEPS, START_FRACTION]) {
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
    const entryFrame = lesson.build(lesson.defaults, START_FRACTION * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports exact worked readouts across presets and stops', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('sigmaZ')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = readoutText(lesson.defaults, startFraction)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, startFraction)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Worked entry readouts at σ_z = 0.8 m, q = 0.2 m²/s³, k = 24 (Riccati steady state).
    expect(atDefault).toContain('K_p = 0.653, K_v = 0.329 s⁻¹ (DARE 0.653)')
    expect(atDefault).toContain('1.096 → 0.646 m (DARE 0.646 m)')
    expect(atDefault).toContain('0.544 m/s · ρ_pv = +0.600 (DARE 0.544 m/s)')
    expect(atDefault).toContain('q/R = 0.312 · RMS 0.586 m vs raw 0.753 m')

    // Setting first slider to max (σ_z = 2.5 m) shrinks K_p to 0.450 and widens σ_p to 1.677 m.
    expect(atMax).toContain('K_p = 0.450, K_v = 0.133 s⁻¹ (DARE 0.450)')
    expect(atMax).toContain('2.262 → 1.677 m (DARE 1.677 m)')
    expect(atMax).toContain('0.761 m/s')
    expect(atMax).toContain('q/R = 0.032 · RMS 1.233 m vs raw 2.354 m')

    // 5-step blackout at k = 15 (balloon peak) and k = 16 (recovery gain spike).
    const blackoutEnd = readoutText({ ...lesson.defaults, dropout: 1 }, 15 / STEPS)
    expect(blackoutEnd).toContain('K_p = 0.000, K_v = 0.000 s⁻¹ (blackout at k = 15)')
    expect(blackoutEnd).toContain('4.274 m (±2σ = 8.55 m, DARE 0.646 m)')
    expect(blackoutEnd).toContain('1.138 m/s · ρ_pv = +0.862')

    const blackoutRecover = readoutText({ ...lesson.defaults, dropout: 1 }, 16 / STEPS)
    expect(blackoutRecover).toContain('K_p = 0.978, K_v = 0.195 s⁻¹')
    expect(blackoutRecover).toContain('5.292 → 0.791 m')

    // Every state and fraction returns 3 to 4 finite, non-empty readouts.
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

    // Scrubbing timeline changes 3D frame.
    expect(JSON.stringify(lesson.build(lesson.defaults, 3 / STEPS * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )
  })

  it('keeps fixed spatial scale across the full σ_z slider range at default q so ellipse growth is directly visible', () => {
    const s1 = computeScales(4.29, 2.23)
    const s2 = computeScales(6.19, 2.43)
    const s3 = computeScales(9.55, 2.80)
    expect(s1.pScale).toBe(s2.pScale)
    expect(s2.pScale).toBe(s3.pScale)
    // Check world coordinate orientation: +k is +x, +p is +y, +v is -z.
    const a = toWorld(0, 0, 0, s2.pScale, s2.vScale)
    const b = toWorld(24, 1, 1, s2.pScale, s2.vScale)
    expect(b[0]).toBeGreaterThan(a[0])
    expect(b[1]).toBeGreaterThan(a[1])
    expect(b[2]).toBeLessThan(a[2])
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
      for (const fraction of [0, 15 / STEPS, START_FRACTION]) {
        const svg = renderToStaticMarkup(createElement(KalmanCovarianceDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(KalmanCovarianceDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(defaultSvg).toContain('Shear, pinch and Riccati gain')
    expect(defaultSvg).toContain('K_{p,∞} = 0.653')
    expect(defaultSvg).toContain('σ_{p,∞} = 0.646 m')
    expect(defaultSvg).toContain('RMS 0.586 vs raw 0.753 m')
    expect(defaultSvg).toContain('24/24 in ±2σ')

    const blackoutSvg = renderToStaticMarkup(
      createElement(KalmanCovarianceDiagram, { params: { ...lesson.defaults, dropout: 1 }, fraction: 15 / STEPS }),
    )
    expect(blackoutSvg).toContain('blackout k = 11..15')
    expect(blackoutSvg).toContain('σ_p 4.274 m (∞ 0.646)')
    expect(blackoutSvg).toContain('K_p 0.000')
  })
})
