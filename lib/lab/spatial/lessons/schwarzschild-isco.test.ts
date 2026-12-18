import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SchwarzschildIscoDiagram } from '../../../../components/lab/spatial/diagrams/schwarzschild-isco'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  ISCO_BINDING_FRACTION, L_ISCO, classifyOrbit, flammHeight, iscoFrequencyHz, iscoState, newtonianOrbit,
} from '../models/schwarzschild-isco'
import type { SpatialParams, Vec3 } from '../types'
import { WORLD_SCALE, lesson, sheetToWorld, stills } from './schwarzschild-isco'

const TAU = 2 * Math.PI
const DEG = 180 / Math.PI
const presetStates: SpatialParams[] = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presetStates]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control cube and one state of every other orbit class.
states.push(
  { L: 2.8, r0: 3, ghost: 1 },
  { L: 2.8, r0: 20, ghost: 0 },
  { L: 4.6, r0: 3, ghost: 1 },
  { L: 4.6, r0: 20, ghost: 1 },
  { L: 4, r0: 4, ghost: 1 },
  { L: 4, r0: 12, ghost: 1 },
  { L: 4.4, r0: 10, ghost: 1 },
  { L: 4.4, r0: 5, ghost: 1 },
  { L: 3.465, r0: 6, ghost: 1 },
  { L: 3.465, r0: 5.85, ghost: 1 },
  { L: 3.46, r0: 6, ghost: 0 },
)
const fractions = [0, 0.13, 0.25, 0.5, 0.75, 0.95, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(SchwarzschildIscoDiagram, { params, fraction }))

describe('Schwarzschild ISCO lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'schwarzschild-isco')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(SchwarzschildIscoDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('proper time')
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)
  })

  it('keeps defaults and every preset inside the control ranges, with choices on whole steps', () => {
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...presetStates]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        for (const choice of control.choices) expect(Number.isInteger((choice.value - control.min) / control.step)).toBe(true)
      }
      // The defaults sit on the slider grid.
      expect(Math.abs(Math.round((lesson.defaults[control.key] - control.min) / control.step) * control.step + control.min - lesson.defaults[control.key])).toBeLessThan(1e-9)
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    // The first preset is the entry state, and the ISCO preset is exactly √12 M at 6 M.
    expect(presetStates[0]).toEqual(lesson.defaults)
    expect(lesson.presets[2].params).toEqual({ L: Math.sqrt(12), r0: 6, ghost: 1 })
  })

  it('builds finite geometry inside ±3 world units, within object budgets, for every state and frame', () => {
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
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(3 + 1e-5)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 1.5))).toBe(JSON.stringify(lesson.build(lesson.defaults, 1.5)))
    const heavy = { L: 3.465, r0: 5.85, ghost: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      lesson.build(heavy, 1 + i * 0.05)
      lesson.readouts(heavy, (1 + i * 0.05) / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the entry frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, startPhase)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) expect(legend.has(color)).toBe(true)
    }
    const entry = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
    // Hiding the Newtonian orbit removes exactly its colour.
    const hidden = lesson.build({ ...lesson.defaults, ghost: 0 }, startPhase)
    expect(hidden.lines.some(line => line.color === '#7dd3fc')).toBe(false)
    expect(hidden.lines.length).toBe(entry.lines.length - 1)
  })

  it('draws the particle on the sheet at the model radius and azimuth, with the path split at it', () => {
    for (const params of [lesson.defaults, ...presetStates]) {
      for (const fraction of [0, 0.25, 0.5, 0.95, 1]) {
        const state = iscoState({ L: params.L, r0: params.r0 }, fraction)
        const frame = lesson.build(params, fraction * TAU)
        const particle = frame.points![frame.points!.length - 1].position
        const [x, y, z] = particle
        expect(Math.hypot(x, z) / WORLD_SCALE).toBeCloseTo(state.r, 9)
        expect(y).toBeCloseTo(sheetToWorld(state.r, 0)[1], 12)
        const travelled = frame.lines[frame.lines.length - 1]
        const ahead = frame.lines[frame.lines.length - 2]
        expect(travelled.points[travelled.points.length - 1]).toEqual(particle)
        expect(ahead.points[0]).toEqual(particle)
        expect(travelled.points.length + ahead.points.length).toBe(state.path.r.length + (fraction === 1 ? 3 : 2))
        // Every drawn vertex of the orbit lies on the paraboloid z = √(8(r − 2)). The tolerance
        // allows for the square root's infinite slope at the throat.
        for (const [px, py, pz] of [...travelled.points, ...ahead.points]) {
          const r = Math.hypot(px, pz) / WORLD_SCALE
          expect(py / WORLD_SCALE).toBeCloseTo(flammHeight(r) - flammHeight(20) + 3, 6)
        }
      }
    }
  })

  it('reports the worked numbers on entry and for each preset, in agreement with the model', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('Angular momentum L · energy E per unit rest mass: 3.450 M · 0.9445')
    expect(entry).toContain('Circular orbits for this L (none below √12 M = 3.464 M): none: the barrier is gone')
    expect(entry).toContain('Orbit from r₀ = 9.00 M: plunge · horizon after 1.51 turns, τ = 99.4 M')
    expect(entry).toContain('Particle at τ = 94.4 M: r = 3.75 M after 1.21 turns · Newton: ellipse 9.00 to 17.57 M')

    const rosette = text(presetStates[1], start)
    expect(rosette).toContain('4.400 M · 0.9714')
    expect(rosette).toContain('3.71 M unstable · 15.65 M stable')
    expect(rosette).toContain('bound 12.74 to 20.00 M · advance 99.4° (6πM/p gives 69.4°)')
    expect(rosette).toContain('Newton: ellipse 18.76 to 20.00 M')

    const isco = text(presetStates[2], start)
    expect(isco).toContain('3.464 M · 0.9428')
    expect(isco).toContain('one, marginally stable, at 6.00 M')
    expect(isco).toContain('ISCO · binding 5.72% · 219.9 Hz for 10 M☉')
    expect(isco).toContain('r = 6.00 M after 2.85 turns · Newton: open conic from 6.00 M')

    const whirl = text(presetStates[3], 0.25)
    expect(whirl).toContain('3.650 M · 0.9597')
    expect(whirl).toContain('4.56 M unstable · 8.76 M stable')
    expect(whirl).toContain('bound 4.64 to 16.20 M · advance 833.6° (6πM/p gives 149.7°)')
    expect(whirl).toContain('Particle at τ = 176.6 M: r = 4.64 M after 1.66 turns · Newton: ellipse 11.31 to 16.20 M')

    // Other classes the sliders reach.
    expect(text({ L: 4, r0: 4, ghost: 1 }, 1)).toContain('unstable circle · a nudge grows e-fold every τ = 5.66 M (one lap 25.1 M)')
    expect(text({ L: 4, r0: 12, ghost: 1 }, 1)).toContain('stable circle · binding 3.77% · advance 149.1° if nudged')
    expect(text({ L: 4.4, r0: 10, ghost: 1 }, 1)).toContain('bound 10.00 to 31.61 M · leaves the drawn sheet')
    expect(text({ L: 4.4, r0: 5, ghost: 1 }, 1)).toContain('unbound (E ≥ 1) · escapes from 5.00 M')
    expect(text({ L: 3.46, r0: 6, ghost: 1 }, 1)).toContain('plunge · horizon after 3.13 turns, τ = 161.1 M')
    expect(text({ L: 3.465, r0: 6, ghost: 1 }, 1)).toContain('5.87 M unstable · 6.14 M stable')

    // The strings are the model's numbers, not copies.
    const orbit = classifyOrbit(3.65, 16.2)
    expect(whirl).toContain(`advance ${(orbit.advance! * DEG).toFixed(1)}°`)
    expect(isco).toContain(`binding ${(ISCO_BINDING_FRACTION * 100).toFixed(2)}%`)
    expect(isco).toContain(`${iscoFrequencyHz(10).toFixed(1)} Hz`)
    expect(entry).toContain(`ellipse 9.00 to ${newtonianOrbit(3.45, 9).rMax.toFixed(2)} M`)
    expect(lesson.explanation).toContain('3.450 M')
    expect(lesson.explanation).toContain('between 9.00 and 17.57 M')
    expect(lesson.explanation).toContain('1.51 turns')
    expect(lesson.explanation).toContain(`${((1 - 3.45 / L_ISCO) * 100).toFixed(1)}% short`)
    expect(lesson.description).toContain('6M')
  })

  it('responds to each control and to the timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    const entryFrame = JSON.stringify(lesson.build(lesson.defaults, start * TAU))
    for (const control of lesson.controls) {
      for (const value of [control.min, control.max]) {
        if (value === lesson.defaults[control.key]) continue
        const changed = { ...lesson.defaults, [control.key]: value }
        expect(JSON.stringify(lesson.build(changed, start * TAU))).not.toBe(entryFrame)
        if (!control.choices) expect(text(changed, start)).not.toBe(entry)
      }
    }
    expect(text(lesson.defaults, 0)).toContain('Particle at τ = 0.0 M: r = 9.00 M after 0.00 turns')
    expect(text(lesson.defaults, 1)).toContain('Particle at τ = 99.4 M: r = 2.00 M after 1.51 turns')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(entryFrame)

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBe(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(`${item.label}${item.value}`).not.toMatch(/NaN|Infinity|undefined/)
        }
      }
    }
  })

  it('maps the sheet to world coordinates right-handed, axis up, prograde anticlockwise from above', () => {
    const lift = (r: number, phi: number) => sheetToWorld(r, phi)
    // Radius is preserved in the horizontal plane; height rises from the throat to the rim.
    expect(Math.hypot(lift(20, 0)[0], lift(20, 0)[2])).toBeCloseTo(3, 12)
    expect(lift(20, 1)[1]).toBeGreaterThan(lift(2, 1)[1])
    expect(lift(20, 0)[1] - lift(2, 0)[1]).toBeCloseTo(12 * WORLD_SCALE, 12)
    // (e_r, e_φ, e_up) is right-handed: e_r × e_φ points along +y.
    const a = lift(10, 0.4)
    const b = lift(10.001, 0.4)
    const c = lift(10, 0.4001)
    const er: Vec3 = [b[0] - a[0], 0, b[2] - a[2]]
    const ephi: Vec3 = [c[0] - a[0], 0, c[2] - a[2]]
    expect(er[2] * ephi[0] - er[0] * ephi[2]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states the current numbers, for every state', () => {
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.95, 1]) {
        const svg = plate(params, fraction)
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('viewBox="0 0 320 278"')
      }
    }
    const entry = plate(lesson.defaults, lesson.inspectionStart ?? 0)
    expect(entry).toContain('Schwarzschild radial potential for L = 3.450 M')
    expect(entry).toContain('E = 0.9445, level (E² − 1)/2 = −0.0540;')
    expect(entry).toContain('the orbit is plunge and falls from 9.00 M through the horizon')
    expect(entry).toContain('no circular orbit, because L is below √12 M = 3.464 M')
    expect(entry).toContain('The particle is at r = 3.75 M')
    expect(entry).toContain('no circular orbit: L &lt; √12 M = 3.464 M')

    const whirl = plate(presetStates[3], 0.25)
    expect(whirl).toContain('L = 3.650 M')
    expect(whirl).toContain('E = 0.9597')
    expect(whirl).toContain('moves between 4.64 M and 16.20 M')
    expect(whirl).toContain('circular orbits at 4.56 M (unstable) and 8.76 M (stable)')
    expect(whirl).toContain('The particle is at r = 4.64 M')

    const isco = plate(presetStates[2], 0.5)
    expect(isco).toContain('the orbit is the ISCO and stays at 6.00 M')
    expect(isco).toContain('one marginally stable circular orbit at 6.00 M')
    // The timeline moves the particle marker.
    expect(plate(lesson.defaults, 0.2)).not.toBe(plate(lesson.defaults, 0.8))
  })

  it('exports exactly three stills: two scenes and one plate', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBe(3)
    expect(stills.filter(still => still.kind === 'scene').length).toBe(2)
    expect(stills.filter(still => still.kind === 'plate').length).toBe(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
  })
})
