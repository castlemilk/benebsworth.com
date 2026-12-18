import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FOLDED_INK, LAYER_INK, ReluFoldingRegionsDiagram, SEEDED_INK } from '../../../../components/lab/spatial/diagrams/relu-folding-regions'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { ENTRY_FRACTION, FOLDED, SEEDED, reluState } from '../models/relu-folding-regions'
import type { SpatialParams } from '../types'
import { FLOOR_Y, INPUT_SCALE, SURFACE_BASE, SURFACE_HEIGHT, lesson, stills } from './relu-folding-regions'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Every corner of the control box, so the heaviest and the emptiest networks are both covered.
for (const weights of [FOLDED, SEEDED]) {
  for (const width of [2, 3, 5]) {
    for (const depth of [1, 2, 3]) states.push({ weights, width, depth })
  }
}
const fractions = [0, 0.13, 0.25, ENTRY_FRACTION, 0.5, 0.72, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('ReLU linear regions spatial lesson contract', () => {
  it('matches the graduate-studies entry and configures plate, stops, camera and controls', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'relu-folding-regions')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('a-relu-network-folds-space-into-flat-facets')
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(ReluFoldingRegionsDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(ENTRY_FRACTION)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('x₂ = −0.96 to +0.96')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control bounds and on exact slider steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const ticks = (value - control.min) / control.step
        expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === value)).toBe(true)
      }
      if (control.choices) {
        expect(Number.isInteger(control.step)).toBe(true)
        for (const choice of control.choices) expect(Number.isInteger(choice.value)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
  })

  it('states each preset’s headline count in its label', () => {
    for (const preset of lesson.presets) {
      const params = { ...lesson.defaults, ...preset.params }
      const state = reluState({ weights: params.weights, width: params.width, depth: params.depth }, ENTRY_FRACTION)
      expect(preset.label).toContain(`(${state.regions} regions)`)
    }
  })

  it('builds finite geometry inside ±3 within object budgets for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(60)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
        }
        expect(extent).toBeLessThanOrEqual(3)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(160)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(60)
        expect((frame.surfaces ?? []).length).toBeLessThanOrEqual(14)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(4000)
      }
    }
  })

  it('keeps the floor flat, the surface above it and x₂ pointing along −z', () => {
    const frame = lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)
    const heights = (frame.surfaces ?? []).flatMap(surface => surface.vertices.map(vertex => vertex[1]))
    const floor = heights.filter(height => Math.abs(height - FLOOR_Y) < 1e-12)
    const lifted = heights.filter(height => Math.abs(height - FLOOR_Y) >= 1e-12)
    expect(floor.length).toBeGreaterThan(0)
    expect(Math.min(...lifted)).toBeCloseTo(SURFACE_BASE, 9)
    expect(Math.max(...lifted)).toBeCloseTo(SURFACE_BASE + SURFACE_HEIGHT, 9)
    // The cut x₂ = −0.384 sits at z = +0.768, on the camera side of the window.
    const cut = frame.lines.find(line => line.color === '#eef6ff' && line.points.length === 2 && line.points.every(point => point[1] === FLOOR_Y))
    expect(cut?.points[0][2]).toBeCloseTo(0.768, 12)
    expect(cut?.points[0][0]).toBe(-INPUT_SCALE)
    expect(cut?.points[1][0]).toBe(INPUT_SCALE)
    // One white dot per knot of the profile.
    expect(frame.points).toHaveLength(15)
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)),
    )
    const heavy = { weights: FOLDED, width: 5, depth: 3 }
    lesson.build(heavy, 1)
    lesson.readouts(heavy, 0.1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = ((i + 1) / 21) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, ENTRY_FRACTION * TAU)
      const colors = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colors) expect(legend.has(color)).toBe(true)
    }
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
    // Crease colour follows the layer: a one-layer network draws only layer-1 amber creases.
    const single = lesson.build({ weights: FOLDED, width: 4, depth: 1 }, ENTRY_FRACTION * TAU)
    const singleColours = new Set(single.lines.map(line => line.color))
    expect(singleColours.has('#f5a623')).toBe(true)
    expect(singleColours.has('#4ee2d4')).toBe(false)
    expect(singleColours.has('#ff6e96')).toBe(false)
  })

  it('reports the worked entry numbers and responds to the first slider at its maximum', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('Linear regions of f in the window Ω: 176 = 16 copies × 11')
    expect(entry).toContain('Most regions for one layer of the same units: 79 (12 units)')
    expect(entry).toContain('Pieces of f along the cut: 16 at x₂ = −0.38 (one layer ≤ 13)')
    expect(entry).toContain('Network: 3 layers × 4 units · 57 parameters')

    // E2E contract: the first range slider starts below its maximum, and its maximum changes readouts and frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange?.key).toBe('width')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMaxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMax = readoutText(atMaxParams, start)
    expect(atMax).not.toBe(entry)
    expect(atMax).toContain('576 = 36 copies × 16')
    expect(atMax).toContain('121 (15 units)')
    expect(atMax).toContain('45 at x₂ = −0.38 (one layer ≤ 16)')
    expect(atMax).toContain('3 layers × 5 units · 81 parameters')
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Presets.
    const oneLayer = readoutText({ weights: FOLDED, width: 4, depth: 1 }, start)
    expect(oneLayer).toContain('11 = 1 + 4 + 6')
    expect(oneLayer).toContain('11 (4 units)')
    expect(oneLayer).toContain('3 at x₂ = −0.38 (one layer ≤ 5)')
    expect(oneLayer).toContain('1 layer × 4 units · 17 parameters')
    const twoLayers = readoutText({ weights: FOLDED, width: 4, depth: 2 }, start)
    expect(twoLayers).toContain('44 = 4 copies × 11')
    expect(twoLayers).toContain('37 (8 units)')
    expect(twoLayers).toContain('8 at x₂ = −0.38 (one layer ≤ 9)')
    const seeded = readoutText({ weights: SEEDED, width: 4, depth: 3 }, start)
    expect(seeded).toContain('40 from 40 activation cells')
    expect(seeded).toContain('79 (12 units)')
    expect(seeded).toContain('9 at x₂ = −0.38 (one layer ≤ 13)')
    expect(readoutText({ weights: SEEDED, width: 3, depth: 3 }, start)).toContain('21 from 24 activation cells')
    expect(readoutText({ weights: FOLDED, width: 2, depth: 3 }, start)).toContain('4 = 1 copy × 4')

    // The timeline moves the cut and its piece count but never the region count.
    expect(readoutText(lesson.defaults, 0)).toContain('12 at x₂ = −0.96 (one layer ≤ 13)')
    expect(readoutText(lesson.defaults, 0.7)).toContain('16 at x₂ = +0.38 (one layer ≤ 13)')
    expect(readoutText(lesson.defaults, 1)).toContain('12 at x₂ = +0.96 (one layer ≤ 13)')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        const state = reluState({ weights: params.weights, width: params.width, depth: params.depth }, fraction)
        expect(items[0].value.startsWith(`${state.regions} `)).toBe(true)
        expect(items[1].value).toBe(`${state.shallowBound} (${state.units} units)`)
        expect(items[2].value.startsWith(`${state.profile.pieces} at x₂ = `)).toBe(true)
        expect(items[3].value).toContain(`${state.parameters} parameters`)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
        }
      }
    }
  })

  it('renders a linked SVG plate with the current numbers, and lists three stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(stills.map(still => still.name)).toEqual(['one-layer-eleven-facets', 'four-mirrored-copies', 'cut-profile-and-region-counts'])
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const entrySvg = renderToStaticMarkup(createElement(ReluFoldingRegionsDiagram, { params: lesson.defaults, fraction: ENTRY_FRACTION }))
    expect(entrySvg).toContain('role="img"')
    expect(entrySvg).toContain('ReLU network with 3 hidden layers of 4 units (folding construction): 176 linear regions in the window from 176 activation cells')
    expect(entrySvg).toContain('against at most 79 for one layer of the same 12 units and the product bound 1331')
    expect(entrySvg).toContain('Along the cut x₂ = −0.38 the output has 16 affine pieces, against at most 13 for one layer')
    expect(entrySvg).toContain('the folding construction gives 11, 44, 176 regions at depths 1, 2, 3 and the seeded draw gives 11, 24, 40')
    expect(entrySvg).toContain('176 regions · 3 × 4 units')
    expect(entrySvg).toContain('dashed: one layer ≤ 79')
    expect(entrySvg).toContain('folded 176')
    expect(entrySvg).toContain('seeded 40')
    // One knot marker per knot, plus the chart dots.
    expect(entrySvg.match(/<circle/g)?.length).toBe(15 + 4 + 6 + 1)

    // Colour keeps one meaning across panels: copper, teal and rose mark layers 1 to 3 in the
    // profile, so neither depth series may reuse them.
    for (const ink of [FOLDED_INK, SEEDED_INK]) expect((LAYER_INK as readonly string[]).includes(ink)).toBe(false)
    expect(FOLDED_INK).not.toBe(SEEDED_INK)
    expect(entrySvg).toContain(`stroke="${SEEDED_INK}"`)
    expect(entrySvg).toContain(`stroke="${FOLDED_INK}"`)

    const seededSvg = renderToStaticMarkup(createElement(ReluFoldingRegionsDiagram, { params: { weights: SEEDED, width: 4, depth: 3 }, fraction: ENTRY_FRACTION }))
    expect(seededSvg).toContain('(seeded draw): 40 linear regions in the window from 40 activation cells')
    expect(seededSvg).toContain('40 regions · 3 × 4 units')

    const oneSvg = renderToStaticMarkup(createElement(ReluFoldingRegionsDiagram, { params: { weights: FOLDED, width: 5, depth: 1 }, fraction: ENTRY_FRACTION }))
    expect(oneSvg).toContain('ReLU network with 1 hidden layer of 5 units (base arrangement): 16 linear regions')

    for (const params of states) {
      for (const fraction of [0, ENTRY_FRACTION, 0.5, 1]) {
        const svg = renderToStaticMarkup(createElement(ReluFoldingRegionsDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).not.toContain('undefined')
        const state = reluState({ weights: params.weights, width: params.width, depth: params.depth }, fraction)
        expect(svg).toContain(`${state.regions} linear regions in the window`)
        expect(svg).toContain(`the output has ${state.profile.pieces} affine pieces`)
      }
    }
  })
})
