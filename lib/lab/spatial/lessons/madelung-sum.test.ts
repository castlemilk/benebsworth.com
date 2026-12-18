import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MadelungSumDiagram } from '../../../../components/lab/spatial/diagrams/madelung-sum'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { MAX_SIZE, cubeStep, madelungLimit, madelungState, sphereSteps } from '../models/madelung-sum'
import type { SpatialFrame, SpatialParams } from '../types'
import { FIT, lesson, sceneScale, stills, toWorld } from './madelung-sum'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
// Every method at every size in both structures: 32 states.
for (let structure = 0; structure <= 1; structure++) {
  for (let method = 0; method <= 3; method++) {
    for (let size = 1; size <= MAX_SIZE; size++) states.push({ structure, method, size })
  }
}
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}

const fractions = [0, 0.125, 0.25, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const verticesOf = (frame: SpatialFrame) => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Madelung sums and Evjen cubes lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and a range slider', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'madelung-sum')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.blogSlug).toBe('the-sum-that-holds-salt-together-depends-on-how-you-add-it')
    expect(lesson.title).toBe('Madelung sums and Evjen cubes')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(MadelungSumDiagram)
    expect(lesson.timelineLabel).toMatch(/^Animation timeline · /)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(1)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(3)
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)

    // The browser test drives the first range slider to its maximum; it must have room to move.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange?.key).toBe('size')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
  })

  it('keeps defaults and every preset inside the control ranges, on whole steps and valid choices', () => {
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        expect(Number.isInteger((params[control.key] - control.min) / control.step)).toBe(true)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        expect(control.step).toBe(1)
        for (const choice of control.choices) expect(Number.isInteger(choice.value)).toBe(true)
        expect(control.choices.map(choice => choice.value)).toEqual(Array.from({ length: control.max - control.min + 1 }, (_, n) => control.min + n))
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    expect(new Set(lesson.presets.map(preset => JSON.stringify(preset.params))).size).toBe(lesson.presets.length)
  })

  it('builds finite geometry inside ±3 for every state and frame, within the object budgets', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = verticesOf(frame)
        expect(vertices.length).toBeGreaterThan(20)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(FIT + 1e-9)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        for (const point of frame.points ?? []) expect(point.size).toBeGreaterThan(0)
        expect(frame.lines.length).toBeLessThanOrEqual(90)
        // The largest scene is the 9 × 9 × 9 rock-salt cube.
        expect((frame.points ?? []).length).toBeLessThanOrEqual(729)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(400)
      }
    }
  })

  it('draws exactly the ions the partial sum counts, sized by the fraction counted', () => {
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const state = madelungState({ structure: params.structure, method: params.method, size: params.size }, fraction)
        const frame = lesson.build(params, fraction * TAU)
        // One point per counted neighbour plus the reference ion.
        expect(frame.points).toHaveLength(state.step.ions + 1)
        const silver = frame.points!.filter(point => point.color === '#dce6f5')
        expect(silver).toHaveLength(1)
        expect(silver[0].position).toEqual([0, 0, 0])
      }
    }
    // Entry frame: 26 whole, 54 half, 36 quarter and 8 eighth ions, with area proportional to weight.
    const entry = lesson.build(lesson.defaults, TAU)
    const neighbours = entry.points!.filter(point => point.color !== '#dce6f5')
    const full = Math.max(...neighbours.map(point => point.size!))
    const count = (weight: number) => neighbours.filter(point => Math.abs((point.size! / full) ** 2 - weight) < 1e-9).length
    expect([count(1), count(0.5), count(0.25), count(0.125)]).toEqual([26, 54, 36, 8])
    // Rock salt is half cations: 62 amber and 62 teal neighbours around the silver cation.
    expect(neighbours.filter(point => point.color === '#ffc46b')).toHaveLength(62)
    expect(neighbours.filter(point => point.color === '#4ce0c6')).toHaveLength(62)
    // The six nearest neighbours are anions at one plane spacing.
    const s = sceneScale('nacl', 2)
    const nearest = neighbours.filter(point => Math.abs(Math.hypot(...point.position) - s) < 1e-9)
    expect(nearest).toHaveLength(6)
    expect(nearest.every(point => point.color === '#4ce0c6')).toBe(true)
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { structure: 0, method: 3, size: MAX_SIZE }
    lesson.build(heavy, 0.5)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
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
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to the size slider, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('1.7518 · Evjen cube 2 of 2, half-width 2 r₀')
    expect(entry).toContain('M = 1.747565 · error +0.0042 (+0.24%)')
    expect(entry).toContain('Q = 0 · 124 neighbours: 26 whole, 54 half, 36 quarter, 8 eighth')
    expect(entry).toContain('Coulomb energy per mole at r₀ = 2.82 Å: −863.1 kJ/mol from this sum · −861.0 kJ/mol at the limit')
    // Omitting the fraction gives the entry frame.
    expect(lesson.readouts(lesson.defaults).map(item => item.value)).toEqual(lesson.readouts(lesson.defaults, start).map(item => item.value))

    // Browser contract: the first range slider (size) at its maximum changes readouts and frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxedText = readoutText(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('1.7477 · Evjen cube 4 of 4, half-width 4 r₀')
    expect(maxedText).toContain('error +0.0002 (+0.01%)')
    expect(maxedText).toContain('Q = 0 · 728 neighbours: 342 whole, 294 half, 84 quarter, 8 eighth')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Preset: whole-ion spheres to 3 r₀.
    const spheres = readoutText({ method: 0, size: 3, structure: 0 }, start)
    expect(spheres).toContain('5.8260 · shell 8 of 8 at 3.000 r₀')
    expect(spheres).toContain('M = 1.747565 · error +4.0785 (+233.38%)')
    expect(spheres).toContain('Q = −13 e · 122 whole neighbours · Q/R = −4.3333')
    expect(spheres).toContain('−2870.4 kJ/mol from this sum · −861.0 kJ/mol at the limit')

    // Preset: whole-ion cube 3.
    const whole = readoutText({ method: 2, size: 3, structure: 0 }, start)
    expect(whole).toContain('1.9125 · whole-ion cube 3 of 3, half-width 3 r₀')
    expect(whole).toContain('error +0.1649 (+9.44%)')
    expect(whole).toContain('Q = −1 e · 342 whole neighbours')

    // Preset: Evjen cube 3 in caesium chloride.
    const cscl = readoutText({ method: 3, size: 3, structure: 1 }, start)
    expect(cscl).toContain('0.4397 · Evjen cube 3 of 3, half-width 3 planes = 1.732 r₀')
    expect(cscl).toContain('M = 1.762675 · error −1.3230 (−75.06%)')
    expect(cscl).toContain('Q = 0 · 90 neighbours: 34 whole, 24 half, 24 quarter, 8 eighth · Cl⁻ faces tend to 0.4023 · mean with the previous cube 1.7522')
    expect(cscl).toContain('Coulomb energy per mole at r₀ = 3.57 Å: −171.1 kJ/mol from this sum · −686.0 kJ/mol at the limit')

    // Neutralised sphere at 2 r₀.
    const neutral = readoutText({ method: 1, size: 2, structure: 0 }, start)
    expect(neutral).toContain('1.6335 · shell 4 of 4 at 2.000 r₀')
    expect(neutral).toContain('Q = +5 e cancelled on the sphere · 32 neighbours · adds Q/R = +2.5000')

    // Timeline stops walk the partial sums and change the frame.
    expect(readoutText(lesson.defaults, 0)).toContain('1.4560 · Evjen cube 1 of 2, half-width 1 r₀')
    expect(readoutText(lesson.defaults, 0)).toContain('error −0.2915 (−16.68%)')
    expect(readoutText({ method: 0, size: 3, structure: 0 }, 0)).toContain('6.0000 · shell 1 of 8 at 1.000 r₀')
    expect(readoutText({ method: 0, size: 3, structure: 0 }, 0.5)).toContain('−0.8665 · shell 4 of 8 at 2.000 r₀')
    expect(readoutText({ method: 0, size: 3, structure: 0 }, 0.5)).toContain('426.9 kJ/mol from this sum')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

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
          expect(item.value).not.toContain('undefined')
          // Typographic minus only.
          expect(item.value).not.toMatch(/-\d/)
        }
      }
    }
  })

  it('agrees with the model in every state', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const state = madelungState({ structure: params.structure, method: params.method, size: params.size }, fraction)
        const [sum, limit] = lesson.readouts(params, fraction)
        expect(sum.value.startsWith(state.step.value.toFixed(4).replace('-', '−'))).toBe(true)
        expect(limit.value).toContain(`M = ${madelungLimit(state.structure.key).toFixed(6)}`)
      }
    }
    // Readouts of the last step equal the direct sums at the chosen size.
    expect(readoutText({ method: 3, size: 3, structure: 0 }, 1)).toContain(cubeStep('nacl', 3, 'evjen').sum.toFixed(4))
    expect(readoutText({ method: 0, size: 4, structure: 0 }, 1)).toContain(sphereSteps('nacl', 4).at(-1)!.sum.toFixed(4).replace('-', '−'))
  })

  it('keeps every vertex of every state inside the WebGL camera frustum and the projected fallback', () => {
    // The workbench camera: 42° vertical field of view, looking at the origin from (6.8, 4.6, 8.5)
    // scaled to cameraDistance. The fallback projects 63 px per unit into a 640 × 460 frame.
    const forward = [6.8, 4.6, 8.5].map(v => v / Math.hypot(6.8, 4.6, 8.5))
    const camera = forward.map(v => v * lesson.cameraDistance!)
    const right = [forward[2], 0, -forward[0]].map(v => v / Math.hypot(forward[2], forward[0]))
    const up = [
      forward[1] * right[2] - forward[2] * right[1],
      forward[2] * right[0] - forward[0] * right[2],
      forward[0] * right[1] - forward[1] * right[0],
    ]
    const halfHeight = Math.tan((21 * Math.PI) / 180)
    let worstWebgl = 0
    let worstFallback = 0
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        for (const vertex of verticesOf(lesson.build(params, fraction * TAU))) {
          const d = vertex.map((value, i) => value - camera[i])
          const depth = -(d[0] * forward[0] + d[1] * forward[1] + d[2] * forward[2])
          const lift = d[0] * up[0] + d[1] * up[1] + d[2] * up[2]
          const across = d[0] * right[0] + d[1] * right[1] + d[2] * right[2]
          worstWebgl = Math.max(worstWebgl, Math.abs(lift / depth) / halfHeight, Math.abs(across / depth) / halfHeight)
          const [x, y, z] = vertex
          worstFallback = Math.max(worstFallback, (Math.abs(y * 0.9 - x * 0.25 - z * 0.37) * 63) / 230, (Math.abs(x * 0.83 - z * 0.56) * 63) / 320)
        }
      }
    }
    // Horizontal is checked against the vertical half-angle, the worst case of a square canvas.
    expect(worstWebgl).toBeLessThan(0.95)
    expect(worstFallback).toBeLessThan(0.95)
    // Nothing reaches the floor grid the scene draws at y = −2.35.
    expect(FIT).toBeLessThan(2.35)
  })

  it('maps the lattice to world space by a positive scaling that fits each region inside ±FIT', () => {
    expect(toWorld('nacl', 2, [1, 0, 0])).toEqual([sceneScale('nacl', 2), 0, 0])
    expect(toWorld('nacl', 2, [0, 1, 0])).toEqual([0, sceneScale('nacl', 2), 0])
    expect(toWorld('nacl', 2, [0, 0, 1])).toEqual([0, 0, sceneScale('nacl', 2)])
    expect(sceneScale('nacl', 2)).toBeCloseTo(FIT / 2.5, 12)
    // In caesium chloride the sphere of radius n r₀ = n√3 d sets the scale.
    expect(sceneScale('cscl', 2)).toBeCloseTo(FIT / (2 * Math.sqrt(3)), 12)
    for (const structure of ['nacl', 'cscl'] as const) {
      for (let size = 1; size <= MAX_SIZE; size++) expect(sceneScale(structure, size)).toBeGreaterThan(0)
    }
    // Switching between sphere and cube leaves the shared ions where they were.
    const cube = lesson.build({ method: 2, size: 2, structure: 0 }, TAU).points!.map(point => point.position.join(','))
    const sphere = lesson.build({ method: 0, size: 2, structure: 0 }, TAU).points!.map(point => point.position.join(','))
    expect(sphere.every(position => cube.includes(position))).toBe(true)
  })

  it('renders the plate with the current numbers in its title for every state, and lists three stills', () => {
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

    const entry = renderToStaticMarkup(createElement(MadelungSumDiagram, { params: lesson.defaults, fraction: 1 }))
    expect(entry).toContain('role="img"')
    expect(entry).toContain('Rock salt (NaCl), cubes, Evjen fractions, cube 2 of 2: partial sum 1.7518 against the Madelung constant 1.747565 from an Ewald sum, error +0.0042 (+0.24%).')
    expect(entry).toContain('The region has net charge 0 and 124 neighbours.')
    expect(entry).toContain('Out to n = 8 the whole-ion sphere ranges from −8.87 to 13.04 while Evjen cube 8 gives 1.747574.')
    expect(entry).toContain('cube 2: 1.7518')
    expect(entry).toContain('error +0.0042')

    const spheres = renderToStaticMarkup(createElement(MadelungSumDiagram, { params: { method: 0, size: 3, structure: 0 }, fraction: 1 }))
    expect(spheres).toContain('Rock salt (NaCl), spheres, whole ions, shell 8 of 8 at 3.000 r₀: partial sum 5.8260')
    expect(spheres).toContain('error +4.0785 (+233.38%)')
    expect(spheres).toContain('net charge −13 e and 122 neighbours')

    const neutral = renderToStaticMarkup(createElement(MadelungSumDiagram, { params: { method: 1, size: 3, structure: 0 }, fraction: 1 }))
    expect(neutral).toContain('spheres, neutralised, shell 8 of 8 at 3.000 r₀: partial sum 1.4927')
    expect(neutral).toContain('The net charge −13 e of its 122 neighbours and the reference ion is cancelled on the sphere.')

    const cscl = renderToStaticMarkup(createElement(MadelungSumDiagram, { params: { method: 3, size: 3, structure: 1 }, fraction: 1 }))
    expect(cscl).toContain('Caesium chloride (CsCl), cubes, Evjen fractions, cube 3 of 3: partial sum 0.4397 against the Madelung constant 1.762675')
    expect(cscl).toContain('error −1.3230 (−75.06%)')

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const markup = renderToStaticMarkup(createElement(MadelungSumDiagram, { params, fraction }))
        expect(markup).not.toContain('NaN')
        expect(markup).not.toContain('Infinity')
        expect(markup).not.toContain('undefined')
        expect(markup).toContain('<title>')
      }
    }
  })
})
