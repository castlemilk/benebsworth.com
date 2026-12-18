import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { StokesSurfaceIndependenceDiagram } from '../../../../components/lab/spatial/diagrams/stokes-surface-independence'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { stokesState } from '../models/stokes-surface-independence'
import type { SpatialParams } from '../types'
import { WORLD_DROP, WORLD_SCALE, degreesText, lesson, residualText, stills, toWorld } from './stokes-surface-independence'

const TAU = 2 * Math.PI
const presetStates: SpatialParams[] = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presetStates]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control box, where the scene reaches furthest.
for (const depth of [-1, 2]) {
  for (const decay of [0, 1.5]) {
    for (const tilt of [0, 45]) states.push({ depth, decay, tilt })
  }
}
states.push({ depth: 0.1, decay: 1.5, tilt: 45 }, { depth: -0.1, decay: 0.8, tilt: 25 }, { depth: 0, decay: 1.5, tilt: 45 })

const fractions = [0, 0.12, 0.25, 0.5, 0.75, 0.8, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

const colours = (params: SpatialParams, fraction: number) => {
  const frame = lesson.build(params, fraction * TAU)
  return new Set([
    ...frame.lines.map(line => line.color),
    ...(frame.points ?? []).map(point => point.color),
    ...(frame.surfaces ?? []).map(surface => surface.color),
  ])
}

// These tests take about a second on an idle machine. Twenty authors share this one, and under
// that load single tests have taken three seconds, so the timeout is raised from the default 5 s.
vi.setConfig({ testTimeout: 60_000 })

describe('Stokes’ theorem on any spanning surface: lesson contract', () => {
  it('matches the graduate study entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'stokes-surface-independence')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe('any-surface-on-the-same-loop-catches-the-same-curl')
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(StokesSurfaceIndependenceDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('θ')
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)
  })

  it('keeps defaults and every preset inside the control ranges, on whole steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...presetStates]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const steps = (value - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
      expect(Object.keys(lesson.defaults)).toContain(control.key)
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    // The first control is a slider that moves both the scene and the readouts from the entry frame.
    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const start = lesson.inspectionStart ?? 0
    expect(text({ ...lesson.defaults, [first.key]: first.max }, start)).not.toBe(text(lesson.defaults, start))
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, [first.key]: first.max }, start * TAU)))
      .not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('builds finite geometry inside ±3 world units within object budgets for every state and frame', () => {
    let reach = 0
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
        expect(extent).toBeLessThanOrEqual(3)
        reach = Math.max(reach, extent)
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
    // The stage is used: the deepest sock and bowl come within half a unit of the limit.
    expect(reach).toBeGreaterThan(2.5)
  })

  it('is deterministic and averages well under 8 ms per tick, including a change of controls', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { depth: -1, decay: 1.5, tilt: 45 }
    lesson.build(heavy, 1)
    // The bound is on the cost of the work, not on how often a loaded machine interrupts it. Each
    // of the 25 ticks is timed on seven passes, its quietest timing is kept, and the mean of those
    // 25 is judged. On an idle machine this is the plain average.
    const meanQuietestTick = (work: (tick: number, pass: number) => void) => {
      const quietest = new Array<number>(25).fill(Infinity)
      for (let pass = 0; pass < 7; pass++) {
        for (let tick = 0; tick < 25; tick++) {
          const started = performance.now()
          work(tick, pass)
          quietest[tick] = Math.min(quietest[tick], performance.now() - started)
        }
      }
      return quietest.reduce((sum, value) => sum + value, 0) / 25
    }
    expect(meanQuietestTick(tick => {
      const phase = (tick / 25) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    })).toBeLessThan(8)
    // Dragging a slider asks for a new geometry on every event. Each pass uses its own decay rate,
    // so no state it visits is already in the model's cache.
    expect(meanQuietestTick((tick, pass) => {
      const dragged = { depth: -1 + 0.11 * tick, decay: 1.3 + 0.01 * pass, tilt: 35 }
      lesson.build(dragged, startPhase)
      lesson.readouts(dragged, 0.5)
    })).toBeLessThan(8)
    // 350 ticks cost about a third of a second idle. The allowance is for a machine under load.
  }, 120_000)

  it('uses only legend colours, shows all but the return-line colour on entry and all of them in a preset', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const color of colours(params, lesson.inspectionStart ?? 0)) expect(legend.has(color)).toBe(true)
    }
    const entry = colours(lesson.defaults, lesson.inspectionStart ?? 0)
    const rose = lesson.legend.find(item => item.label.startsWith('Curl lines that go in and out'))!.color
    for (const item of lesson.legend) {
      if (item.color !== rose) expect(entry.has(item.color)).toBe(true)
    }
    // A hemisphere has no backward flux, so it has no return lines; the bowl preset does.
    expect(entry.has(rose)).toBe(false)
    const bowl = colours({ ...lesson.defaults, ...lesson.presets[3].params }, 0.8)
    for (const item of lesson.legend) expect(bowl.has(item.color)).toBe(true)
  })

  it('reports the worked numbers on entry and at every preset and stop', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('Circulation Γ around the loop: 3.1416 ωa² (three integrals agree to ≤1e−12)')
    expect(entry).toContain('Curl flux, surface | flat disc: 3.1416 | 3.1416 ωa² (closed pair 0.0000)')
    expect(entry).toContain('Flux density at pole, surface | disc: 0.368 | 1.000 ω')
    expect(entry).toContain('Patch inside ring θ = 45°, surface | disc: 0.7745 | 1.5708 ωa² (24.7% | 50.0% of Γ)')

    const flat = text({ ...lesson.defaults, ...lesson.presets[1].params }, start)
    expect(flat).toContain('3.1416 | 3.1416 ωa² (closed pair 0.0000)')
    expect(flat).toContain('1.000 | 1.000 ω')
    expect(flat).toContain('1.5708 | 1.5708 ωa² (50.0% | 50.0% of Γ)')

    const sock = text({ ...lesson.defaults, ...lesson.presets[2].params }, start)
    expect(sock).toContain('3.1416 | 3.1416 ωa² (closed pair 0.0000)')
    expect(sock).toContain('0.135 | 1.000 ω')
    expect(sock).toContain('0.3819 | 1.5708 ωa² (12.2% | 50.0% of Γ)')

    const bowl = text({ ...lesson.defaults, ...lesson.presets[3].params }, 0.8)
    expect(bowl).toContain('Circulation Γ around the loop: 2.8934 ωa² (three integrals agree to ≤1e−12)')
    expect(bowl).toContain('2.8934 | 2.8934 ωa² (closed pair 0.0000)')
    expect(bowl).toContain('1.762 | 0.866 ω')
    expect(bowl).toContain('Patch inside ring θ = 72°, surface | disc: 3.2529 | 2.6020 ωa² (112.4% | 89.9% of Γ)')

    expect(text(lesson.defaults, 0)).toContain('Patch inside ring θ = 0°, surface | disc: 0.0000 | 0.0000 ωa² (0.0% | 0.0% of Γ)')
    expect(text(lesson.defaults, 0.8)).toContain('Patch inside ring θ = 72°, surface | disc: 2.0862 | 2.8416 ωa² (66.4% | 90.5% of Γ)')
    expect(text(lesson.defaults, 1)).toContain('Patch inside ring θ = 90°, surface | disc: 3.1416 | 3.1416 ωa² (100.0% | 100.0% of Γ)')
    expect(text({ ...lesson.defaults, depth: 2 }, 0.8)).toContain('1.5316 | 2.8416 ωa² (48.8% | 90.5% of Γ)')
    expect(text({ ...lesson.defaults, ...lesson.presets[3].params }, start)).toContain('2.3285 | 1.4032 ωa² (80.5% | 48.5% of Γ)')
  })

  it('prints readouts that agree with the model for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const state = stokesState({ depth: params.depth, decay: params.decay, tilt: params.tilt }, fraction)
        const items = lesson.readouts(params, fraction)
        expect(items).toHaveLength(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
          expect(item.value).not.toContain('-')
        }
        const plain = (value: string) => Number(value.replace('−', '-'))
        expect(plain(items[0].value.split(' ')[0])).toBeCloseTo(state.circulation, 4)
        expect(items[0].value).toContain('≤1e−12')
        const [active, disc] = items[1].value.split(' ωa²')[0].split(' | ').map(plain)
        expect(active).toBeCloseTo(state.fluxActive, 4)
        expect(disc).toBeCloseTo(state.fluxDisc, 4)
        // The headline: to the four decimals shown, both fluxes are the circulation and the pair nets zero.
        expect(items[1].value.split(' ωa²')[0]).toBe(`${items[0].value.split(' ')[0]} | ${items[0].value.split(' ')[0]}`)
        expect(items[1].value).toContain('(closed pair 0.0000)')
        const [poleActive, poleDisc] = items[2].value.replace(' ω', '').split(' | ').map(plain)
        expect(poleActive).toBeCloseTo(state.poleDensityActive, 3)
        expect(poleDisc).toBeCloseTo(state.poleDensityDisc, 3)
        expect(items[3].label).toContain(`θ = ${degreesText(state.thetaRingDeg)}`)
        const [patchActive, patchDisc] = items[3].value.split(' ωa²')[0].split(' | ').map(plain)
        expect(patchActive).toBeCloseTo(state.patchActive, 4)
        expect(patchDisc).toBeCloseTo(state.patchDisc, 4)
      }
    }
    expect(residualText(3e-16)).toBe('≤1e−12')
    expect(residualText(2.4e-9)).toBe('2.4e−9')
    expect(degreesText(67.5)).toBe('67.5°')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)))
  })

  it('maps model axes to the stage by a proper rotation with the decay axis pointing up', () => {
    const origin = toWorld([0, 0, 0])
    const axis = (v: [number, number, number]) => toWorld(v).map((value, i) => value - origin[i])
    const [ex, ey, ez] = [axis([1, 0, 0]), axis([0, 1, 0]), axis([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(WORLD_SCALE ** 3, 12)
    expect(ez).toEqual([0, WORLD_SCALE, 0])
    expect(origin).toEqual([0, WORLD_DROP, 0])
  })

  it('draws the loop, both surfaces, twenty curl lines and the ring in the entry frame', () => {
    const frame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const [white, lime, blue, violet, amber, , cyan] = lesson.legend.map(item => item.color)
    // Twenty amber curl lines, each with an arrowhead, and one amber dot where each leaves the hemisphere.
    expect(frame.lines.filter(line => line.color === amber)).toHaveLength(40)
    expect((frame.points ?? []).filter(point => point.color === amber)).toHaveLength(20)
    expect((frame.points ?? []).filter(point => point.color === violet)).toHaveLength(20)
    // Sixteen field arrows (shaft and head) and one loop with three chevrons.
    expect(frame.lines.filter(line => line.color === lime)).toHaveLength(32)
    expect(frame.lines.filter(line => line.color === white)).toHaveLength(4)
    expect(frame.lines.filter(line => line.color === cyan)).toHaveLength(2)
    expect((frame.surfaces ?? []).filter(surface => surface.color === blue)).toHaveLength(2)
    expect((frame.surfaces ?? []).filter(surface => surface.color === violet)).toHaveLength(1)
    // Every loop vertex lies on the circle of radius WORLD_SCALE in the plane y = WORLD_DROP.
    const loop = frame.lines.find(line => line.color === white && line.points.length > 50)!
    for (const [x, y, z] of loop.points) {
      expect(Math.hypot(x, z)).toBeCloseTo(WORLD_SCALE, 12)
      expect(y).toBeCloseTo(WORLD_DROP, 12)
    }
    // The flat-disc preset draws a single ring and no separate disc piercings.
    const flat = lesson.build({ ...lesson.defaults, depth: 0 }, 0.5 * TAU)
    expect(flat.lines.filter(line => line.color === cyan)).toHaveLength(1)
    expect((flat.points ?? []).filter(point => point.color === violet)).toHaveLength(0)
  })

  it('renders an accessible plate with finite markup for every state, and valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, 0.5, 0.8, 1]) {
        const svg = renderToStaticMarkup(createElement(StokesSurfaceIndependenceDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(StokesSurfaceIndependenceDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(entrySvg).toContain('At bulge depth h = 1.0 a, decay rate k = 1.0 per a and loop tilt 0°')
    expect(entrySvg).toContain('the circulation is Γ = 3.1416 ωa² and the curl flux is 3.1416 through the surface and 3.1416 through the flat disc, so the closed pair nets 0.0000')
    expect(entrySvg).toContain('Flux density at the pole is 0.368 ω on the surface against 1.000 ω on the disc')
    expect(entrySvg).toContain('Inside the ring at θ = 45° the surface patch holds 0.7745 ωa² (24.7% of Γ) and the disc patch 1.5708 ωa² (50.0%)')

    const bowlSvg = renderToStaticMarkup(createElement(StokesSurfaceIndependenceDiagram, { params: { depth: -1, decay: 1, tilt: 30 }, fraction: 0.8 }))
    expect(bowlSvg).toContain('At bulge depth h = −1.0 a, decay rate k = 1.0 per a and loop tilt 30°')
    expect(bowlSvg).toContain('Γ = 2.8934 ωa²')
    expect(bowlSvg).toContain('the surface patch holds 3.2529 ωa² (112.4% of Γ) and the disc patch 2.6020 ωa² (89.9%)')
  })
})
