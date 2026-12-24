import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SnellRainbowCausticDiagram } from '../../../../components/lab/spatial/diagrams/snell-rainbow-caustic'
import {
  GREEN_NM, RED_NM, VIOLET_NM, descartesCaustic, fixed, rainbowState,
  traceRay, viewingAngleDeg, waterRefractiveIndex,
} from '../models/snell-rainbow-caustic'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './snell-rainbow-caustic'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { impact: 0.05, wavelength: 405, bounces: 1 },
  { impact: 0.99, wavelength: 405, bounces: 2 },
  { impact: 0.86, wavelength: 532, bounces: 1 },
  { impact: 0.95, wavelength: 405, bounces: 2 },
)

const fractions = [0, 0.25, 0.5, 0.75, START, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Rainbow caustic optics model', () => {
  it('reproduces water dispersion at 656 nm, 532 nm, and 405 nm and stays strictly monotone', () => {
    expect(waterRefractiveIndex(RED_NM)).toBeCloseTo(1.3314, 4)
    expect(waterRefractiveIndex(GREEN_NM)).toBeCloseTo(1.3350, 4)
    expect(waterRefractiveIndex(VIOLET_NM)).toBeCloseTo(1.3435, 4)
    let prev = Infinity
    for (let nm = 405; nm <= 656; nm += 1) {
      const n = waterRefractiveIndex(nm)
      expect(n).toBeLessThan(prev)
      prev = n
    }
  })

  it('matches exact Descartes primary and secondary caustics and Alexander’s dark band', () => {
    const nRed = waterRefractiveIndex(RED_NM)
    const nViolet = waterRefractiveIndex(VIOLET_NM)

    const red1 = descartesCaustic(nRed, 1)
    expect(red1.impact).toBeCloseTo(0.8617, 4)
    expect(red1.incidenceDeg).toBeCloseTo(59.50, 2)
    expect(red1.refractionDeg).toBeCloseTo(40.33, 2)
    expect(red1.viewingAngleDeg).toBeCloseTo(42.31, 2)

    const violet1 = descartesCaustic(nViolet, 1)
    expect(violet1.impact).toBeCloseTo(0.8554, 4)
    expect(violet1.viewingAngleDeg).toBeCloseTo(40.58, 2)

    const red2 = descartesCaustic(nRed, 2)
    expect(red2.impact).toBeCloseTo(0.9505, 4)
    expect(red2.incidenceDeg).toBeCloseTo(71.89, 2)
    expect(red2.refractionDeg).toBeCloseTo(45.55, 2)
    expect(red2.viewingAngleDeg).toBeCloseTo(50.47, 2)

    const violet2 = descartesCaustic(nViolet, 2)
    expect(violet2.impact).toBeCloseTo(0.9484, 4)
    expect(violet2.viewingAngleDeg).toBeCloseTo(53.61, 2)

    // Primary red is a true maximum of φ₁(b) and secondary red is a true minimum of φ₂(b).
    for (let b = 0.02; b <= 0.99; b += 0.01) {
      expect(viewingAngleDeg(b, nRed, 1)).toBeLessThanOrEqual(red1.viewingAngleDeg + 1e-9)
      expect(viewingAngleDeg(b, nRed, 2)).toBeGreaterThanOrEqual(red2.viewingAngleDeg - 1e-9)
    }
    // Alexander's dark band: 50.47° − 42.31° = 8.16°.
    expect(red2.viewingAngleDeg - red1.viewingAngleDeg).toBeCloseTo(8.16, 2)
  })

  it('satisfies Snell’s law and specular reflection geometry at every contact point on the unit circle', () => {
    const n = waterRefractiveIndex(RED_NM)
    for (const bounces of [1, 2] as const) {
      for (const b of [0.3, 0.86, 0.95]) {
        const ray = traceRay(b, n, bounces)
        expect(ray.contacts).toHaveLength(bounces + 2)
        // Every contact lies on the unit circle.
        for (const [x, y] of ray.contacts) expect(Math.hypot(x, y)).toBeCloseTo(1, 12)
        // Entry Snell check: sin(i) = n sin(r).
        const p0 = ray.contacts[0]
        const p1 = ray.contacts[1]
        const d0 = [p1[0] - p0[0], p1[1] - p0[1]]
        const len0 = Math.hypot(d0[0], d0[1])
        const u0 = [d0[0] / len0, d0[1] / len0]
        // Angle between incoming (+1, 0) and inward normal (-p0): cos i = -p0[0].
        const cosI = -p0[0]
        const sinI = Math.sqrt(1 - cosI * cosI)
        // Angle between internal ray u0 and inward normal (-p0): cos r = -(u0 · p0).
        const cosR = -(u0[0] * p0[0] + u0[1] * p0[1])
        const sinR = Math.sqrt(1 - cosR * cosR)
        expect(sinI / sinR).toBeCloseTo(n, 10)
        // Exit direction angle against antisolar (-1, 0) matches viewingAngleDeg.
        const cosPhi = -ray.exitDir[0]
        expect(Math.acos(Math.max(-1, Math.min(1, cosPhi))) * (180 / Math.PI)).toBeCloseTo(ray.viewingAngleDeg, 9)
      }
    }
  })
})

describe('Rainbow caustic lesson contract', () => {
  it('defines valid metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('snell-rainbow-caustic')
    expect(lesson.blogSlug).toBe('why-a-rainbow-is-always-at-forty-two-degrees')
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.diagram).toBe(SnellRainbowCausticDiagram)
    expect(lesson.controls.length).toBe(3)
    expect(lesson.presets.length).toBe(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBe(6)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control ranges on whole steps and reacts to the first slider at phase 2π', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(c => c.value === params[control.key])).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('builds finite geometry within ±3 world units and object budgets across all states and frames', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxCoord = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxCoord = Infinity
          maxCoord = Math.max(maxCoord, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxCoord).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
      }
    }
  })

  it('uses only legend colours and displays every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      const frame = lesson.build(params, START * TAU)
      const colors = [
        ...frame.lines.map(l => l.color),
        ...(frame.points ?? []).map(p => p.color),
        ...(frame.surfaces ?? []).map(s => s.color),
      ]
      for (const c of colors) expect(legend.has(c)).toBe(true)
    }
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and across every preset', () => {
    const entry = text(lesson.defaults, START)
    expect(entry).toContain('i = 59.32°, r = 40.24° (n = 1.3314)')
    expect(entry).toContain('φ = 42.31° (primary caustic 42.31° at b/R = 0.8617)')
    expect(entry).toContain('1.74° bow (red outside) · 8.16° dark band (42.31° to 50.47°)')
    expect(entry).toContain('exiting along beam')

    const bounceStop = text(lesson.defaults, 0.5)
    expect(bounceStop).toContain('internal reflection')

    const violet = text(presets[1], START)
    expect(violet).toContain('n = 1.3435')
    expect(violet).toContain('primary caustic 40.58° at b/R = 0.8554')

    const secondary = text(presets[2], START)
    expect(secondary).toContain('φ = 50.47° (secondary caustic 50.47° at b/R = 0.9505)')
    expect(secondary).toContain('3.13° bow (violet outside)')

    const central = text(presets[3], START)
    expect(central).toContain('i = 17.46°, r = 13.02° (n = 1.3314)')
    expect(central).toContain('φ = 17.17° (primary caustic 42.31° at b/R = 0.8617)')

    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, START))
  })

  it('renders an accessible plate for every state and exports three stills', () => {
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(SnellRainbowCausticDiagram, { params, fraction: START }))
      expect(svg).not.toMatch(/NaN|Infinity|undefined/)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('<title>')
      const bounces: 1 | 2 = params.bounces >= 2 ? 2 : 1
      const state = rainbowState({ impact: params.impact, wavelengthNm: params.wavelength, bounces }, START)
      expect(svg).toContain(`${fixed(state.caustic.viewingAngleDeg, 2)}°`)
    }
    const entrySvg = renderToStaticMarkup(createElement(SnellRainbowCausticDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('At impact parameter b/R = 0.86 and wavelength 656 nm (n = 1.3314), the primary ray enters at i = 59.32°, refracts to r = 40.24°, and exits at viewing angle 42.31° from the antisolar axis. The primary caustic lies at 42.31° (b/R = 0.8617), with Alexander&#x27;s dark band spanning 42.31° to 50.47°.')
  })
})
