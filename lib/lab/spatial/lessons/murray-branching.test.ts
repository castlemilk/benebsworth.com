import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MurrayBranchingDiagram } from '../../../../components/lab/spatial/diagrams/murray-branching'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { INLET, OUTLETS, forkState } from '../models/murray-branching'
import type { SpatialFrame, SpatialParams } from '../types'
import { PARENT_RADIUS, SCALE, forkOf, lesson, shearColor, stills, toWorld } from './murray-branching'

const TAU = 2 * Math.PI
const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control box, where the geometry is most strained.
for (const split of [50, 90]) for (const exponent of [2, 4]) for (const offset of [-25, 30]) states.push({ split, exponent, offset })
const fractions = [0, 0.1, 0.33, 0.5, 0.75, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const colours = (frame: SpatialFrame) => new Set([
  ...frame.lines.map(line => line.color),
  ...(frame.points ?? []).map(point => point.color),
  ...(frame.surfaces ?? []).map(surface => surface.color),
])
const [LIME, AMBER, CYAN, WHITE, GREY] = lesson.legend.map(entry => entry.color)

describe('Murray branching lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'murray-branching')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('why-an-arterys-radius-cubed-is-shared-by-its-branches')
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(MurrayBranchingDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel?.length).toBeGreaterThan(0)
    expect(lesson.explanation.length).toBeGreaterThan(0)
    expect(lesson.limitation.length).toBeGreaterThan(0)
  })

  it('keeps defaults and every preset inside the control ranges and on a whole step', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
  })

  it('builds finite geometry inside ±3 within the object budgets, for every state and frame', () => {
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
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const strained = { split: 90, exponent: 2, offset: 30 }
    lesson.build(strained, startPhase)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build({ ...strained, offset: 30 - i }, f * TAU)
      lesson.readouts({ ...strained, offset: 30 - i }, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and keeps each colour to its meaning', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of [0, lesson.inspectionStart ?? 0, 1]) {
        for (const colour of colours(lesson.build(params, fraction * TAU))) expect(legend.has(colour)).toBe(true)
      }
    }
    // The entry frame is the optimum: every wall is at the parent's shear, so no amber or cyan.
    const entry = colours(lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU))
    expect([...entry].sort()).toEqual([LIME, WHITE, GREY].sort())
    // Too narrow is amber, too wide is cyan, and a Murray side branch stays in the parent's colour.
    expect(colours(lesson.build({ ...lesson.defaults, exponent: 2 }, 0)).has(AMBER)).toBe(true)
    expect(colours(lesson.build({ ...lesson.defaults, exponent: 2 }, 0)).has(CYAN)).toBe(false)
    expect(colours(lesson.build({ ...lesson.defaults, exponent: 4 }, 0)).has(CYAN)).toBe(true)
    expect(colours(lesson.build({ ...lesson.defaults, exponent: 4 }, 0)).has(AMBER)).toBe(false)
    expect([...colours(lesson.build({ ...lesson.defaults, split: 90 }, 0))].sort()).toEqual([LIME, WHITE, GREY].sort())
    expect(shearColor(1)).toBe(LIME)
    expect(shearColor(Math.SQRT2)).toBe(AMBER)
    expect(shearColor(0.84)).toBe(CYAN)
    // Every legend colour is used by some preset or control extreme.
    const seen = new Set(states.flatMap(params => [...colours(lesson.build(params, 0))]))
    for (const entryColour of legend) expect(seen.has(entryColour)).toBe(true)
  })

  it('draws the vessels to scale between the fixed terminals, in the plane z = 0', () => {
    for (const params of states) {
      const fork = forkOf(params)
      const frame = lesson.build(params, 0)
      // Terminal beads sit at the model's fixed inlet and outlets.
      const beads = (frame.points ?? []).filter(point => point.color === GREY).map(point => point.position)
      for (const terminal of [INLET, ...OUTLETS]) {
        const world = toWorld(terminal)
        expect(beads.some(bead => Math.hypot(bead[0] - world[0], bead[1] - world[1], bead[2]) < 1e-12)).toBe(true)
      }
      // Tube surfaces: the first three are parent, daughter 1, daughter 2, with radii in the model's ratio.
      const radii = (frame.surfaces ?? []).slice(0, 3).map(surface => {
        const zs = surface.vertices.map(vertex => vertex[2])
        return Math.max(...zs)
      })
      expect(radii[0]).toBeCloseTo(SCALE * PARENT_RADIUS, 9)
      expect(radii[1] / radii[0]).toBeCloseTo(fork.radius[0], 9)
      expect(radii[2] / radii[0]).toBeCloseTo(fork.radius[1], 9)
    }
    expect(toWorld([0, 0])[2]).toBe(0)
    expect(toWorld(OUTLETS[0])[1]).toBeGreaterThan(0)
    expect(toWorld(OUTLETS[0])[0]).toBeGreaterThan(toWorld(INLET)[0])
  })

  it('reports worked entry readouts, satisfies the first-slider max contract and responds to presets', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('50 : 50 split with n = 3.00')
    expect(entry).toContain('0.794 and 0.794 r₀ · Σr³ = 1.000 r₀³ · area ×1.260')
    expect(entry).toContain('dye at t = 0.75 r₀/U₀')
    expect(entry).toContain('shear ×1.000 and ×1.000 · speed ×0.794 and ×0.794')
    expect(entry).toContain('cheapest for these radii: 37.47° + 37.47°')
    expect(entry).toContain('37.47° + 37.47° = 74.93°')
    expect(entry).toContain('+0.00 % (radii +0.00 %, junction +0.00 %)')

    // The first control is a slider whose default sits below its maximum; the maximum changes readouts and frame.
    const first = lesson.controls[0]
    expect(first.key).toBe('split')
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const maxed = { ...lesson.defaults, [first.key]: first.max }
    const maxedText = text(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('0.965 and 0.464 r₀ · Σr³ = 1.000 r₀³ · area ×1.148')
    expect(maxedText).toContain('12.16° + 65.68° = 77.83°')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    const area = text({ ...lesson.defaults, exponent: 2 }, start)
    expect(area).toContain('0.707 and 0.707 r₀ · Σr³ = 0.707 r₀³ · area ×1.000')
    expect(area).toContain('shear ×1.414 and ×1.414 · speed ×1.000 and ×1.000')
    expect(area).toContain('41.41° + 41.41° = 82.82°')
    expect(area).toContain('+3.11 % (radii +3.11 %, junction +0.00 %)')
    const wide = text({ ...lesson.defaults, offset: 30 }, start)
    expect(wide).toContain('52.47° + 52.47° = 104.93°')
    expect(wide).toContain('+1.46 % (radii +0.00 %, junction +1.46 %)')
    expect(text({ ...lesson.defaults, exponent: 4 }, start)).toContain('shear ×0.841 and ×0.841 · speed ×0.707 and ×0.707')
    expect(text({ ...lesson.defaults, offset: -25 }, start)).toContain('+1.90 % (radii +0.00 %, junction +1.90 %)')
    expect(text(lesson.defaults, 1)).toContain('dye at t = 1.00 r₀/U₀')

    for (const params of states) {
      const fork = forkState({ split: params.split / 100, exponent: params.exponent, offset: params.offset })
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBe(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(`${item.label}${item.value}`).not.toMatch(/NaN|Infinity|undefined/)
        }
        // Readouts are the model's numbers.
        expect(items[0].value).toContain(`${fork.radius[0].toFixed(3)} and ${fork.radius[1].toFixed(3)} r₀`)
        expect(items[1].value).toContain(`shear ×${fork.shear[0].toFixed(3)} and ×${fork.shear[1].toFixed(3)}`)
        expect(items[2].value).toContain(`= ${(((fork.angles[0] + fork.angles[1]) * 180) / Math.PI).toFixed(2)}°`)
        expect(items[3].value.startsWith(`+${Math.abs(100 * fork.excessTotal).toFixed(2)} %`)).toBe(true)
      }
    }
    // The dye fronts move with the timeline; the vessels do not.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('renders the linked SVG plate cleanly across states for valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBe(3)
    expect(stills.filter(still => still.kind === 'scene').length).toBe(2)
    expect(stills.filter(still => still.kind === 'plate').length).toBe(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
    }

    const svg = renderToStaticMarkup(createElement(MurrayBranchingDiagram, { params: lesson.defaults, fraction: 0.75 }))
    expect(svg).toContain('role="img"')
    expect(svg).toContain('Two shallow minima')
    expect(svg).toContain('radii 0.794 and 0.794 of the parent')
    expect(svg).toContain('wall shear ×1.000 and ×1.000')
    expect(svg).toContain('total cross-section ×1.260')
    expect(svg).toContain('leave at 37.5° and 37.5°, 74.9° apart')
    expect(svg).toContain('dye tips of parent and daughters are 1.50, 1.50 and 1.50 of their own radii')
    expect(svg).toContain('one shape')
    expect(svg).not.toMatch(/NaN|Infinity|undefined/)

    for (const params of states) {
      for (const fraction of [0, 0.75, 1]) {
        const markup = renderToStaticMarkup(createElement(MurrayBranchingDiagram, { params, fraction }))
        expect(markup).not.toMatch(/NaN|Infinity|undefined/)
      }
    }

    const area = renderToStaticMarkup(createElement(MurrayBranchingDiagram, { params: { ...lesson.defaults, exponent: 2 }, fraction: 0.75 }))
    expect(area).toContain('per unit length they cost +5.83 % and +5.83 %')
    expect(area).toContain('shapes differ')
    expect(area).toContain('1.50, 2.12 and 2.12 of their own radii')
    expect(area).toContain('costs +3.11 % against the best fork')
    const wide = renderToStaticMarkup(createElement(MurrayBranchingDiagram, { params: { ...lesson.defaults, offset: 30 }, fraction: 0.75 }))
    expect(wide).toContain('104.9° apart, where 74.9° is cheapest')
    expect(wide).toContain('costs +1.46 % against the best fork')
  })
})
