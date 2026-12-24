import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArchimedesHatBoxDiagram } from '../../../../components/lab/spatial/diagrams/archimedes-hat-box'
import {
  cancellationAtDeg, fixed, hatBoxState, numericalZoneArea,
} from '../models/archimedes-hat-box'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, WORLD_SCALE, lesson, stills, toWorld } from './archimedes-hat-box'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { phi1: -80, dz: 0.05, radius: 0.6 },
  { phi1: 70, dz: 1.0, radius: 1.4 },
  { phi1: 40, dz: 0.35, radius: 1.0 },
  { phi1: -45, dz: 0.9, radius: 1.2 },
)

const fractions = [0, 0.25, START, 0.75, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const stateOf = (params: SpatialParams, fraction: number) =>
  hatBoxState({ phi1Deg: params.phi1, dzRatio: params.dz, radius: params.radius }, fraction)
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe("Archimedes' hat-box theorem model", () => {
  it('matches direct Simpson integration of the spherical surface integral across every belt', () => {
    for (const params of states) {
      const s = stateOf(params, START)
      const numeric = numericalZoneArea(s.radius, s.phi1, s.phi2, 400)
      expect(s.sphereArea).toBeCloseTo(numeric, 10)
      expect(s.sphereArea).toBeCloseTo(s.cylinderArea, 12)
      expect(s.sphereArea).toBeCloseTo(2 * Math.PI * s.radius * s.height, 12)
      expect(s.meanRadiusRatio * s.meanSlantFactor).toBeCloseTo(1, 12)
      expect(s.totalSphereArea).toBeCloseTo(4 * Math.PI * s.radius * s.radius, 12)
      expect(s.sphereVolume / s.cylinderVolume).toBeCloseTo(2 / 3, 12)
      expect(s.totalSphereArea / s.totalCylinderWithCapsArea).toBeCloseTo(2 / 3, 12)
    }
  })

  it('gives identical area 2.1991 for equal-height belts at equatorial, mid-latitude and high-latitude bands', () => {
    const eq = stateOf({ phi1: -10, dz: 0.35, radius: 1 }, START)
    const mid = stateOf({ phi1: 20, dz: 0.35, radius: 1 }, START)
    const high = stateOf({ phi1: 40, dz: 0.35, radius: 1 }, START)

    for (const band of [eq, mid, high]) {
      expect(band.clamped).toBe(false)
      expect(band.height).toBeCloseTo(0.35, 12)
      expect(band.sphereArea).toBeCloseTo(2 * Math.PI * 0.35, 12)
      expect(fixed(band.sphereArea, 4)).toBe('2.1991')
      expect(band.areaFraction).toBeCloseTo(0.175, 12)
    }
    expect(eq.meanSlantFactor).toBeCloseTo(1.0052, 4)
    expect(mid.meanSlantFactor).toBeCloseTo(1.1863, 4)
    expect(high.meanSlantFactor).toBeCloseTo(2.1500, 4)
    expect(mid.meanRadiusRatio).toBeCloseTo(0.8429, 4)
    expect(high.meanRadiusRatio).toBeCloseTo(0.4651, 4)
  })

  it('matches exact headline values for polar slant ×3 and polar hemisphere cap', () => {
    const polar = stateOf({ phi1: 65, dz: 0.07, radius: 1 }, START)
    expect(polar.clamped).toBe(false)
    expect(polar.phi2Deg).toBeCloseTo(77.50, 2)
    expect(polar.arcLength).toBeCloseTo(0.2182, 4)
    expect(polar.meanRadiusRatio).toBeCloseTo(0.3208, 4)
    expect(polar.meanSlantFactor).toBeCloseTo(3.1174, 4)
    expect(polar.sphereArea).toBeCloseTo(0.4398, 4)

    const hemi = stateOf({ phi1: 0, dz: 1, radius: 1 }, START)
    expect(hemi.phi2Deg).toBeCloseTo(90, 6)
    expect(hemi.arcLength).toBeCloseTo(Math.PI / 2, 12)
    expect(hemi.meanRadiusRatio).toBeCloseTo(2 / Math.PI, 12)
    expect(hemi.meanSlantFactor).toBeCloseTo(Math.PI / 2, 12)
    expect(hemi.sphereArea).toBeCloseTo(2 * Math.PI, 12)
    expect(hemi.areaFraction).toBeCloseTo(0.5, 12)

    for (let deg = 0; deg <= 80; deg += 5) {
      const c = cancellationAtDeg(deg)
      expect(c.product).toBeCloseTo(1, 12)
    }
  })
})

describe("Archimedes' hat-box lesson contract", () => {
  it('defines valid controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('archimedes-hat-box')
    expect(lesson.blogSlug).toBe('every-belt-around-a-sphere-has-the-same-area')
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(ArchimedesHatBoxDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control ranges on whole steps and reacts to the first slider at 2π', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('builds finite geometry within ±3 world units and object budgets for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxAbs = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxAbs = Infinity
          maxAbs = Math.max(maxAbs, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT)
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
        const triangles = (frame.surfaces ?? []).reduce((sum, surf) => sum + surf.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(1200)
      }
    }
  })

  it('uses only legend colours, shows every legend colour on entry, and maps with proper rotation', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    expect(legend.size).toBe(lesson.legend.length)
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const color of used) expect(legend.has(color)).toBe(true)
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)

    const [ex, ey, ez] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).map(toWorld)
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(WORLD_SCALE ** 3, 12)
  })

  it('reports exact worked numbers on entry and presets, and renders accessible plate and 3 stills', () => {
    const entry = text(lesson.defaults, START)
    expect(entry).toContain('A = 2.1991 (17.50% of 4πR² = 12.5664)')
    expect(entry).toContain('Δz = 0.3500 (φ: 20.0° to 43.8°, Δs = 0.4152)')
    expect(entry).toContain('r̄/R = 0.8429, Δs/Δz = 1.1863 (exact product 1.0000)')
    expect(entry).toContain('V_sph 4.1888 vs V_cyl 6.2832 (2:3), proj 55%')

    const polar = text(presets[1], START)
    expect(polar).toContain('A = 0.4398 (3.50% of 4πR² = 12.5664)')
    expect(polar).toContain('r̄/R = 0.3208, Δs/Δz = 3.1174 (exact product 1.0000)')

    const hemi = text(presets[3], START)
    expect(hemi).toContain('A = 6.2832 (50.00% of 4πR² = 12.5664)')
    expect(hemi).toContain('r̄/R = 0.6366, Δs/Δz = 1.5708 (exact product 1.0000)')

    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)

    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(ArchimedesHatBoxDiagram, { params, fraction: START }))
      expect(svg).not.toMatch(/NaN|Infinity|undefined/)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('<title>')
    }
    const entrySvg = renderToStaticMarkup(createElement(ArchimedesHatBoxDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('2.1991')
    expect(entrySvg).toContain('0.8429')
    expect(entrySvg).toContain('1.1863')
  })
})
