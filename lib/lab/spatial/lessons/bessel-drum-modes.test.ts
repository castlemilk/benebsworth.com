import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BesselDrumModesDiagram } from '../../../../components/lab/spatial/diagrams/bessel-drum-modes'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { MIX_MAX, M_MAX, N_MAX, drumState, membraneDisplacement, stringDisplacement } from '../models/bessel-drum-modes'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import {
  HEIGHT_WORLD,
  REST_Y,
  RIM_WORLD,
  STRING_HEIGHT,
  STRING_Y,
  STRING_Z,
  lesson,
  stills,
  stringPoint,
  toWorld,
} from './bessel-drum-modes'

const TAU = 2 * Math.PI
const UP = '#b16cea'
const DOWN = '#ff9f43'
const NODE = '#f4f8ff'
const STRING = '#55e6d0'
const REF = '#8fa3bf'

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Corners of the control box, where the relief and the line count are largest.
  { m: M_MAX, n: N_MAX, mix: 0 },
  { m: M_MAX, n: N_MAX, mix: MIX_MAX },
  { m: 0, n: N_MAX, mix: MIX_MAX },
  { m: M_MAX, n: 1, mix: 0.4 },
  { m: 3, n: 2, mix: 0.25 },
  { m: 2, n: 2, mix: 0 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.07, 0.25, 0.3925, 0.5, 0.75, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const allVertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Bessel drumhead lesson contract', () => {
  it('matches the collection entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'bessel-drum-modes')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(study!.level).toBe('university')
    expect(lesson.slug).toBe('bessel-drum-modes')
    expect(lesson.blogSlug).toBe('a-drum-cannot-play-a-harmonic-series')
    expect(lesson.title).toBe('Bessel modes of a drumhead')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(BesselDrumModesDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0.25)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('four periods')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation).toContain('no bending stiffness')
  })

  it('keeps defaults and every preset inside the control ranges, on whole steps', () => {
    const sets = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
    for (const control of lesson.controls) {
      for (const params of sets) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      expect(Object.hasOwn(lesson.defaults, control.key)).toBe(true)
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    expect(lesson.presets[0].params).toEqual(lesson.defaults)
    expect(lesson.presets.map(preset => `${preset.params.m},${preset.params.n}`)).toEqual(['1,1', '0,1', '2,1', '0,2'])

    // The first slider drives both the readouts and the geometry from the entry frame.
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(lesson.controls[0]).toBe(firstSlider)
    expect(firstSlider?.key).toBe('m')
    expect(lesson.defaults.m).toBeLessThan(firstSlider!.max)
    const start = lesson.inspectionStart ?? 0
    const maxParams = { ...lesson.defaults, m: firstSlider!.max }
    expect(readoutText(maxParams, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(maxParams, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('builds finite geometry inside ±3 world units within the object budgets at every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = allVertices(frame)
        expect(vertices.length).toBeGreaterThan(100)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(3)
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

  it('is deterministic and averages well under 8 ms per frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { m: M_MAX, n: N_MAX, mix: 0.4 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 24
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect([...legend].sort()).toEqual([UP, DOWN, NODE, STRING, REF].sort())
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entry = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).filter(surface => surface.indices.length > 0).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports the worked numbers on entry and at every preset', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('(1, 1): j₁₁ = 3.8317, 1 nodal diameter, 0 inner circles')
    expect(entry).toContain('f₁₁/f₀₁ = 1.5933, 393.5 cents below 2')
    expect(entry).toContain('Worked drumhead (a = 0.33 m, T = 4000 N/m, σ = 0.26 kg/m²): f₀₁ = 143.86 Hz, f₁₁ = 229.21 Hz (c = 124.03 m/s)')
    expect(entry).toContain('t = 1.00 T₀₁: drum 1.593 (phase 213.6°), string 2.000 (phase 0.0°)')

    const fundamental = readoutText({ m: 0, n: 1, mix: 0 }, start)
    expect(fundamental).toContain('(0, 1): j₀₁ = 2.4048, 0 nodal diameters, 0 inner circles')
    expect(fundamental).toContain('f₀₁/f₀₁ = 1.0000, the fundamental itself')
    expect(fundamental).toContain('f₀₁ = 143.86 Hz (c = 124.03 m/s)')
    expect(fundamental).toContain('drum 1.000 (phase 0.0°), string 1.000 (phase 0.0°)')

    const twoDiameters = readoutText({ m: 2, n: 1, mix: 0 }, start)
    expect(twoDiameters).toContain('(2, 1): j₂₁ = 5.1356, 2 nodal diameters, 0 inner circles')
    expect(twoDiameters).toContain('f₂₁/f₀₁ = 2.1355, 113.5 cents above 2')
    expect(twoDiameters).toContain('f₂₁ = 307.22 Hz')
    expect(twoDiameters).toContain('drum 2.136 (phase 48.8°), string 2.000 (phase 0.0°)')

    const oneCircle = readoutText({ m: 0, n: 2, mix: 0 }, start)
    expect(oneCircle).toContain('(0, 2): j₀₂ = 5.5201, 0 nodal diameters, 1 inner circle')
    expect(oneCircle).toContain('f₀₂/f₀₁ = 2.2954, 238.5 cents above 2')
    expect(oneCircle).toContain('f₀₂ = 330.21 Hz')
    expect(oneCircle).toContain('drum 2.295 (phase 106.4°), string 2.000 (phase 0.0°)')

    // End of the first slider: four nodal diameters.
    const fourDiameters = readoutText({ ...lesson.defaults, m: 4 }, start)
    expect(fourDiameters).toContain('(4, 1): j₄₁ = 7.5883, 4 nodal diameters, 0 inner circles')
    expect(fourDiameters).toContain('f₄₁/f₀₁ = 3.1555, 87.5 cents above 3')

    // The timeline counts fundamental periods; the string is back in step at each whole one.
    expect(readoutText(lesson.defaults, 0)).toContain('t = 0.00 T₀₁: drum 0.000 (phase 0.0°), string 0.000 (phase 0.0°)')
    expect(readoutText(lesson.defaults, 0.5)).toContain('t = 2.00 T₀₁: drum 3.187 (phase 67.2°), string 4.000 (phase 0.0°)')
    expect(readoutText(lesson.defaults, 0.75)).toContain('t = 3.00 T₀₁: drum 4.780 (phase 280.8°), string 6.000 (phase 0.0°)')
    expect(readoutText(lesson.defaults, 1)).toContain('t = 4.00 T₀₁: drum 6.373 (phase 134.4°), string 8.000 (phase 0.0°)')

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
          expect(item.value).not.toContain('360.0°')
        }
      }
    }
  })

  it('draws the model: readouts, surface, beads and string all come from the same state', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const controls = { m: params.m, n: params.n, mix: params.mix }
        const state = drumState(controls, fraction)
        const frame = lesson.build(params, fraction * TAU)
        // Membrane bead: the first antinode on the x diameter, at the model displacement.
        const membraneBead = (frame.points ?? []).find(point => point.color === UP || point.color === DOWN)
        expect(membraneBead).toBeDefined()
        const u = membraneDisplacement(controls, state.antinodeRho, 0, state.tau)
        const expected = toWorld(state.antinodeRho, 0, u)
        for (let k = 0; k < 3; k++) expect(membraneBead!.position[k]).toBeCloseTo(expected[k], 10)
        expect(membraneBead!.color).toBe(u >= 0 ? UP : DOWN)
        // String bead at the first antinode of its harmonic.
        const stringBead = (frame.points ?? []).find(point => point.color === STRING)
        const s = 1 / (2 * state.harmonic)
        const y = stringDisplacement(controls, s, state.tau)
        const expectedString = stringPoint(s, y)
        for (let k = 0; k < 3; k++) expect(stringBead!.position[k]).toBeCloseTo(expectedString[k], 10)
        // The surface is cut along the rest plane: every vertex of the upper sheet is on or above it.
        const [above, below] = frame.surfaces!
        expect(above.color).toBe(UP)
        expect(below.color).toBe(DOWN)
        let lowestAbove = Infinity, highestBelow = -Infinity
        for (const index of above.indices) lowestAbove = Math.min(lowestAbove, above.vertices[index][1])
        for (const index of below.indices) highestBelow = Math.max(highestBelow, below.vertices[index][1])
        expect(lowestAbove).toBeGreaterThanOrEqual(REST_Y - 1e-9)
        expect(highestBelow).toBeLessThanOrEqual(REST_Y + 1e-9)
      }
    }
  })

  it('puts the string back on its release shape at whole periods and leaves the drum off it', () => {
    const entry = lesson.build(lesson.defaults, 0.25 * TAU)
    const stringNow = entry.lines.find(line => line.color === STRING)!
    const release = lesson.build(lesson.defaults, 0)
    const stringThen = release.lines.find(line => line.color === STRING)!
    expect(stringNow.points.length).toBe(stringThen.points.length)
    for (let i = 0; i < stringNow.points.length; i++) {
      for (let k = 0; k < 3; k++) expect(stringNow.points[i][k]).toBeCloseTo(stringThen.points[i][k], 10)
    }
    const bead = (frame: SpatialFrame) => (frame.points ?? []).find(point => point.color === UP || point.color === DOWN)!.position[1]
    // Released one unit up; one fundamental period later the antinode sits at cos(213.6°) = −0.833.
    expect((bead(release) - REST_Y) / HEIGHT_WORLD).toBeCloseTo(1, 10)
    expect(((bead(entry) - REST_Y) / HEIGHT_WORLD).toFixed(3)).toBe('-0.833')
    // Nodal lines of a pure mode stay in the rest plane at every frame.
    for (const fraction of fractions) {
      const frame = lesson.build({ m: 2, n: 2, mix: 0 }, fraction * TAU)
      const nodes = frame.lines.filter(line => line.color === NODE)
      expect(nodes.length).toBe(3)
      for (const line of nodes) for (const point of line.points) expect(point[1]).toBeCloseTo(REST_Y, 12)
    }
  })

  it('maps membrane coordinates to a right-handed world with y up', () => {
    const east = toWorld(1, 0, 0)
    expect(east[0]).toBeCloseTo(RIM_WORLD, 12)
    expect(east[1]).toBeCloseTo(REST_Y, 12)
    expect(east[2]).toBeCloseTo(0, 12)
    const quarter = toWorld(1, Math.PI / 2, 0)
    expect(quarter[0]).toBeCloseTo(0, 12)
    expect(quarter[2]).toBeCloseTo(-RIM_WORLD, 12)
    expect(toWorld(0, 0, 1)[1]).toBeCloseTo(REST_Y + HEIGHT_WORLD, 12)
    // e_ρ(θ=0) × e_ρ(θ=90°) points along +y, the displacement axis: x̂ × (−ẑ) = ŷ.
    const ex = [1, 0, 0], ey = [0, 0, -1]
    const cross = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]]
    expect(cross.map(value => value + 0)).toEqual([0, 1, 0])
    expect(stringPoint(0, 0)).toEqual([-RIM_WORLD, STRING_Y, STRING_Z])
    expect(stringPoint(1, 1)).toEqual([RIM_WORLD, STRING_Y + STRING_HEIGHT, STRING_Z])
    expect(REST_Y + HEIGHT_WORLD).toBeLessThanOrEqual(3)
    expect(Math.abs(STRING_Y) + STRING_HEIGHT).toBeLessThan(REST_Y + 1)
  })

  it('renders an accessible plate with no NaN in every state, and three valid stills', () => {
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

    for (const params of states) {
      for (const fraction of fractions) {
        const svg = renderToStaticMarkup(createElement(BesselDrumModesDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(BesselDrumModesDiagram, { params: lesson.defaults, fraction: 0.25 }))
    expect(entrySvg).toContain('Mode (1, 1) of an ideal drumhead has 1 nodal diameter and 0 inner nodal circles')
    expect(entrySvg).toContain('Bessel zero j₁₁ = 3.8317')
    expect(entrySvg).toContain('1.5933 times the fundamental, 393.5 cents below harmonic 2')
    expect(entrySvg).toContain('229.21 Hz against a fundamental of 143.86 Hz')
    expect(entrySvg).toContain('After 1.00 fundamental periods it has completed 1.593 cycles (phase 213.6°)')
    expect(entrySvg).toContain('harmonic 2 of a string has completed 2.000 (phase 0.0°)')
    expect(entrySvg).toContain('rim: j₁₁ = 3.8317')
    // The profile panel shows the release shape, so its colours are the release signs, not the current ones:
    // on entry the θ = 0 lobe is below the rest plane in the scene but drawn violet (started above) here.
    expect(entrySvg).toContain('Release shape J')
    expect(drumState({ m: 1, n: 1, mix: 0 }, 0.25).cosSelected).toBeLessThan(0)
    expect(lesson.explanation).toContain('Mix the fundamental into (1, 1)')

    const circleSvg = renderToStaticMarkup(createElement(BesselDrumModesDiagram, { params: { m: 0, n: 2, mix: 0 }, fraction: 0.25 }))
    expect(circleSvg).toContain('Mode (0, 2) of an ideal drumhead has 0 nodal diameters and 1 inner nodal circle,')
    expect(circleSvg).toContain('2.2954 times the fundamental, 238.5 cents above harmonic 2')
    expect(circleSvg).toContain('330.21 Hz')

    const fundamentalSvg = renderToStaticMarkup(createElement(BesselDrumModesDiagram, { params: { m: 0, n: 1, mix: 0 }, fraction: 0 }))
    expect(fundamentalSvg).toContain('1.0000 times the fundamental, the fundamental itself')
  })
})
