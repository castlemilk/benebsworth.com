import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KeplerEqualAreasDiagram } from '../../../../components/lab/spatial/diagrams/kepler-equal-areas'
import {
  AU_PER_YR_TO_KM_S, MU, WEDGE_FRACTION, fixed, integrateSectorArea, keplerState, solveKepler,
} from '../models/kepler-equal-areas'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { LATUS_STOP, STAGE_LIMIT, START, lesson, stills } from './kepler-equal-areas'

const TAU = 2 * Math.PI
const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme corners of the parameter cube.
states.push(
  { eccentricity: 0, semiMajor: 0.5, inclination: 0 },
  { eccentricity: 0, semiMajor: 2.0, inclination: 60 },
  { eccentricity: 0.85, semiMajor: 0.5, inclination: 60 },
  { eccentricity: 0.85, semiMajor: 2.0, inclination: 60 },
  { eccentricity: 0.85, semiMajor: 2.0, inclination: 0 },
)

const fractions = [0, LATUS_STOP, START, 0.25, 0.5, 0.75, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe("Kepler's second law and velocity hodograph lesson contract", () => {
  it('defines valid metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('kepler-equal-areas')
    expect(lesson.blogSlug).toBe('every-orbit-draws-a-perfect-circle-in-velocity-space')
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#818cf8')
    expect(lesson.diagram).toBe(KeplerEqualAreasDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.controls).toHaveLength(3)
    expect(lesson.presets).toHaveLength(4)
    expect(lesson.stops).toHaveLength(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)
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

  it('keeps defaults and presets inside control ranges on whole steps, and reacts to first slider at max', () => {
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
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('verifies Kepler equation, equal areas, angular momentum, vis-viva energy and circular hodograph independently', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const s = keplerState(
          { eccentricity: params.eccentricity, semiMajor: params.semiMajor, inclinationDeg: params.inclination },
          fraction,
        )
        const { orbit, point } = s
        // 1. Kepler's equation solved to 10⁻¹².
        const residual = Math.abs(point.eccentricAnomaly - orbit.eccentricity * Math.sin(point.eccentricAnomaly) - point.meanAnomaly)
        expect(residual).toBeLessThan(1e-12)

        // 2. Polar conic identity r = p / (1 + e cos ν).
        const rPolar = orbit.semiLatus / (1 + orbit.eccentricity * Math.cos(point.trueAnomaly))
        expect(point.r).toBeCloseTo(rPolar, 11)

        // 3. Exact circular velocity hodograph: |v⃗ − (0, e v₀)| = v₀ identically.
        expect(point.hodographDistance).toBeCloseTo(orbit.hodographRadius, 11)

        // 4. Exact conservation of angular momentum h and vis-viva specific energy.
        expect(point.angularMomentumCheck).toBeCloseTo(orbit.angularMomentum, 11)
        expect(point.energyCheck).toBeCloseTo(orbit.specificEnergy, 10)
        expect(point.speed * point.speed).toBeCloseTo(MU * (2 / point.r - 1 / orbit.semiMajor), 10)
      }

      // 5. Equal-time wedges at perihelion and aphelion have identical integrated area ΔA = (h/2) Δt.
      const s0 = keplerState(
        { eccentricity: params.eccentricity, semiMajor: params.semiMajor, inclinationDeg: params.inclination },
        0,
      )
      const halfM = 0.5 * WEDGE_FRACTION * TAU
      const areaPeri = integrateSectorArea(s0.orbit, -halfM, halfM, 400)
      const areaAph = integrateSectorArea(s0.orbit, Math.PI - halfM, Math.PI + halfM, 400)
      expect(areaPeri).toBeCloseTo(s0.orbit.wedgeArea, 5)
      expect(areaAph).toBeCloseTo(s0.orbit.wedgeArea, 5)
      expect(areaPeri).toBeCloseTo(areaAph, 5)
    }

    // Verify Newton solver directly on negative and multi-turn anomalies.
    expect(Math.abs(solveKepler(-0.5, 0.85) - 0.85 * Math.sin(solveKepler(-0.5, 0.85)) + 0.5)).toBeLessThan(1e-12)
  })

  it('matches every headline number quoted in the Lab and companion essay', () => {
    const def = keplerState({ eccentricity: 0.6, semiMajor: 1.0, inclinationDeg: 18 }, START)
    expect(fixed(def.orbit.semiMinor, 4)).toBe('0.8000')
    expect(fixed(def.orbit.perihelion, 4)).toBe('0.4000')
    expect(fixed(def.orbit.aphelion, 4)).toBe('1.6000')
    expect(fixed(def.orbit.arealVelocity, 4)).toBe('2.5133')
    expect(fixed(def.orbit.wedgeArea, 4)).toBe('0.1257')
    expect(fixed(def.orbit.hodographRadius, 4)).toBe('7.8540')
    expect(fixed(def.orbit.hodographCentreY, 4)).toBe('4.7124')
    expect(fixed(def.orbit.perihelionSpeed, 4)).toBe('12.5664')
    expect(fixed(def.orbit.aphelionSpeed, 4)).toBe('3.1416')
    expect(fixed(def.orbit.speedRatio, 4)).toBe('4.0000')
    expect(fixed(def.orbit.perihelionWedgeSpanDeg, 2)).toBe('83.98')
    expect(fixed(def.orbit.aphelionWedgeSpanDeg, 2)).toBe('5.63')
    expect(fixed(def.orbit.latusRectumFraction, 4)).toBe('0.0712')
    expect(fixed(def.point.r, 4)).toBe('0.9438')
    expect(fixed(def.point.speed, 4)).toBe('6.6467')
    expect(fixed(def.point.speed * AU_PER_YR_TO_KM_S, 2)).toBe('31.51')

    // Latus rectum stop hits ν = 90.00° and r = p = 0.6400 AU.
    const latus = keplerState({ eccentricity: 0.6, semiMajor: 1.0, inclinationDeg: 18 }, LATUS_STOP)
    expect(latus.point.trueAnomalyDeg).toBeCloseTo(90, 9)
    expect(latus.point.r).toBeCloseTo(0.64, 10)
    expect(fixed(latus.point.speed, 4)).toBe('9.1592')

    // Check readouts for entry and presets.
    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('2.5133 AU²/yr (5% wedge ΔA = 0.1257 AU²)')
    expect(entryText).toContain('v₀ = 7.8540 AU/yr, centre (0, 4.7124)')
    expect(entryText).toContain('7.8540 AU/yr (speed 6.6467 AU/yr, 31.5 km/s)')
    expect(entryText).toContain('r = 0.9438 AU at ν = 122.4° (84.0° vs 5.6°)')

    const halleyText = text(presets[1], 0.08)
    expect(halleyText).toContain('2.0269 AU²/yr (5% wedge ΔA = 0.1862 AU²)')
    expect(halleyText).toContain('v₀ = 9.7387 AU/yr, centre (0, 8.2779)')
    expect(halleyText).toContain('9.7387 AU/yr')

    const earthText = text(presets[2], START)
    expect(earthText).toContain('v₀ = 6.2844 AU/yr, centre (0, 0.1257)')

    const mercuryText = text(presets[3], START)
    expect(mercuryText).toContain('v₀ = 9.0884 AU/yr, centre (0, 1.9086)')
  })

  it('builds finite geometry inside ±2.95 world units, uses only legend colours, and stays fast', () => {
    const legendColors = new Set(lesson.legend.map(item => item.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxAbs = 0
        for (const v of all) {
          if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) maxAbs = Infinity
          const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
          if (m > maxAbs) maxAbs = m
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const s of frame.surfaces ?? []) {
          expect(s.indices.length % 3).toBe(0)
          expect(s.indices.every(i => Number.isInteger(i) && i >= 0 && i < s.vertices.length)).toBe(true)
        }
        const allColors = [
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ]
        expect(allColors.every(color => legendColors.has(color))).toBe(true)
      }
    }

    // Every legend colour appears in the entry frame.
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)

    // Determinism and speed (< 8 ms/tick).
    expect(JSON.stringify(entry)).toBe(JSON.stringify(lesson.build(lesson.defaults, START * TAU)))
    lesson.build(presets[1], 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 25
      lesson.build(presets[1], f * TAU)
      lesson.readouts(presets[1], f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('renders an accessible plate for every state and exports 2 scene stills + 1 plate still', () => {
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
    for (const params of states) {
      for (const fraction of [0, START, 0.5]) {
        const svg = renderToStaticMarkup(createElement(KeplerEqualAreasDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
      }
    }
    const entrySvg = renderToStaticMarkup(createElement(KeplerEqualAreasDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('v₀ = 7.8540 AU/yr')
    expect(entrySvg).toContain('0.1257 AU²')
  })
})
