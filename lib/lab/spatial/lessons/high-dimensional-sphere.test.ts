import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HighDimensionalSphereDiagram } from '../../../../components/lab/spatial/diagrams/high-dimensional-sphere'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { DIMENSIONS, ENTRY_FRACTION, SAMPLE_COUNTS, shadowRms, sphereState } from '../models/high-dimensional-sphere'
import type { SpatialParams } from '../types'
import { BALL_RADIUS, lesson, stills } from './high-dimensional-sphere'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
  for (const choice of control.choices ?? []) states.push({ ...lesson.defaults, [control.key]: choice.value })
}
const fractions = [0, 0.13, 1 / 6, 0.25, 1 / 3, 0.5, 2 / 3, 0.72, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(HighDimensionalSphereDiagram, { params, fraction }))

describe('high-dimensional sphere spatial lesson contract', () => {
  it('matches the graduate-studies entry and configures plate, stops, camera and controls', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'high-dimensional-sphere')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('in-high-dimensions-nearly-all-of-a-sphere-sits-at-its-equator')
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(HighDimensionalSphereDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(ENTRY_FRACTION)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.stops?.every(stop => stop.fraction >= 0 && stop.fraction <= 1)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toMatch(/^Animation timeline/)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
    expect(lesson.description).toContain('0.165')
    // The band holds 90% about any one equator; no point is near every equator at once (the essay's PullQuote).
    expect(lesson.description).toContain('any equator')
    expect(lesson.description).not.toContain('every equator')
  })

  it('keeps defaults and presets inside control bounds and on exact steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const ticks = (value - control.min) / control.step
        expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === value)).toBe(true)
      }
      for (const choice of control.choices ?? []) {
        const ticks = (choice.value - control.min) / control.step
        expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-9)
        expect(choice.value).toBeGreaterThanOrEqual(control.min)
        expect(choice.value).toBeLessThanOrEqual(control.max)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(lesson.controls.find(control => control.key === 'dim')?.choices?.map(choice => choice.value)).toEqual([...DIMENSIONS])
    expect(lesson.controls.find(control => control.key === 'count')?.choices?.map(choice => choice.value)).toEqual([...SAMPLE_COUNTS])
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
        expect(vertices.length).toBeGreaterThan(100)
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
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('draws the sample where the model puts it, coloured by membership of the band', () => {
    for (const params of states) {
      for (const fraction of [0, 1 / 6, 0.5, 0.9]) {
        const state = sphereState({ dim: params.dim, share: params.share, count: params.count }, fraction)
        const frame = lesson.build(params, fraction * TAU)
        const points = frame.points ?? []
        expect(points).toHaveLength(state.count)
        const cyan = lesson.legend[2].color
        const rose = lesson.legend[3].color
        expect(points.filter(point => point.color === cyan)).toHaveLength(state.insideCount)
        expect(points.filter(point => point.color === rose)).toHaveLength(state.count - state.insideCount)
        // Every dot lies inside the unit ball of the three displayed coordinates, on its surface when d = 3.
        for (const point of points) {
          const radius = Math.hypot(...point.position) / BALL_RADIUS
          expect(radius).toBeLessThanOrEqual(1 + 1e-12)
          if (state.dim === 3) expect(radius).toBeCloseTo(1, 12)
        }
        // x₁ is world y: at the entry pole the dot's height over the equator is its y coordinate.
        if (fraction === 0) {
          const heights = points.map(point => point.position[1] / BALL_RADIUS).sort((a, b) => a - b)
          const expected = [...state.heights].sort((a, b) => a - b)
          heights.forEach((height, i) => expect(height).toBeCloseTo(expected[i], 12))
        }
        // The mean square radius of the drawn cloud is close to 3/d.
        const meanSquare = points.reduce((sum, point) => sum + (Math.hypot(...point.position) / BALL_RADIUS) ** 2, 0) / points.length
        expect(Math.sqrt(meanSquare) / shadowRms(state.dim)).toBeGreaterThan(0.85)
        expect(Math.sqrt(meanSquare) / shadowRms(state.dim)).toBeLessThan(1.15)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, ENTRY_FRACTION * TAU)),
    )
    const heavy = { dim: 1000, share: 99, count: 150 }
    lesson.build(heavy, 1)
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
    expect(legend.size).toBe(lesson.legend.length)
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
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports the worked entry numbers, responds to the first slider at max, and follows the pole', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toBe([
      'Band holding 90% of the area, in radii (d = 100): |x| ≤ 0.1646 = 1.646/√d',
      'Sample points inside the band at this pole: 129 of 150 (exact share 90%)',
      'Area outside the band · bound 2e^(−dε²/2): 10.0% ≤ 51.6%',
      'Angle between two random directions · neighbour contrast: 90° ± 5.76° · 0.297',
    ].join('\n'))
    expect(readoutText(lesson.defaults, start)).toBe(lesson.readouts(lesson.defaults).map(item => `${item.label}: ${item.value}`).join('\n'))

    // E2E contract: the first range slider starts below its maximum, and its maximum changes readouts and frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange?.key).toBe('share')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMaxParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const atMaxReadout = readoutText(atMaxParams, start)
    expect(atMaxReadout).not.toBe(entry)
    expect(atMaxReadout).toContain('|x| ≤ 0.2552 = 2.552/√d')
    expect(atMaxReadout).toContain('1.0% ≤ 7.7%')
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    // The same holds at the end of the timeline, where the e2e test presses End first.
    expect(readoutText(atMaxParams, 1)).not.toBe(readoutText(lesson.defaults, 1))
    expect(JSON.stringify(lesson.build(atMaxParams, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

    // The timeline turns the pole: the band keeps its width, the count moves within sampling scatter.
    const counts = (lesson.stops ?? []).map(stop => lesson.readouts(lesson.defaults, stop.fraction)[1].value)
    expect(counts).toEqual([
      '129 of 150 (exact share 90%)',
      '139 of 150 (exact share 90%)',
      '144 of 150 (exact share 90%)',
      '133 of 150 (exact share 90%)',
    ])
    for (const stop of lesson.stops ?? []) {
      expect(lesson.readouts(lesson.defaults, stop.fraction)[0].value).toBe('|x| ≤ 0.1646 = 1.646/√d')
    }
    expect(JSON.stringify(lesson.build(lesson.defaults, TAU / 6))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0)))
    // A full turn of the timeline returns the pole to x₁.
    expect(readoutText(lesson.defaults, 1)).toBe(entry)

    // Presets.
    const preset = (label: string) => ({ ...lesson.defaults, ...lesson.presets.find(item => item.label === label)!.params })
    expect(readoutText(preset('Archimedes (d = 3)'), start)).toBe([
      'Band holding 90% of the area, in radii (d = 3): |x| ≤ 0.9000 = 1.559/√d',
      'Sample points inside the band at this pole: 140 of 150 (exact share 90%)',
      'Area outside the band · bound 2e^(−dε²/2): 10.0% ≤ 59.3%',
      'Angle between two random directions · neighbour contrast: 90° ± 39.17° · 27.916',
    ].join('\n'))
    const ball = readoutText(preset('Uniform ball (d = 5)'), start)
    expect(ball).toContain('|x| ≤ 0.7293 = 1.631/√d')
    expect(ball).toContain('131 of 150')
    expect(ball).toContain('90° ± 28.37° · 5.221')
    const half = readoutText(preset('Half the area (d = 100)'), start)
    expect(half).toContain('Band holding 50% of the area, in radii (d = 100): |x| ≤ 0.0679 = 0.679/√d')
    expect(half).toContain('79 of 150 (exact share 50%)')
    expect(half).toContain('50.0% ≤ 158.8% (says nothing)')
    expect(readoutText(preset('Embedding scale (d = 1000, 99%)'), start)).toBe([
      'Band holding 99% of the area, in radii (d = 1000): |x| ≤ 0.0814 = 2.573/√d',
      'Sample points inside the band at this pole: 148 of 150 (exact share 99%)',
      'Area outside the band · bound 2e^(−dε²/2): 1.0% ≤ 7.3%',
      'Angle between two random directions · neighbour contrast: 90° ± 1.81° · 0.082',
    ].join('\n'))

    // Readouts agree with the model in every state.
    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        const state = sphereState({ dim: params.dim, share: params.share, count: params.count }, fraction)
        expect(items).toHaveLength(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value).not.toMatch(/NaN|Infinity|undefined/)
        }
        expect(items[0].label).toBe(`Band holding ${state.sharePercent}% of the area, in radii (d = ${state.dim})`)
        expect(items[0].value).toBe(`|x| ≤ ${state.halfWidth.toFixed(4)} = ${state.scaledHalfWidth.toFixed(3)}/√d`)
        expect(items[1].value).toContain(`${state.insideCount} of ${state.count}`)
        expect(items[2].value).toContain(`${(state.tail * 100).toFixed(1)}% ≤ ${(state.tailBound * 100).toFixed(1)}%`)
        expect(items[3].value).toBe(`90° ± ${state.angleSdDeg.toFixed(2)}° · ${state.neighbours.contrast.toFixed(3)}`)
      }
    }
  })

  it('renders a valid linked SVG plate with exact measurements and valid stills definitions', () => {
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

    const entrySvg = plate(lesson.defaults, ENTRY_FRACTION)
    expect(entrySvg).toContain('role="img"')
    expect(entrySvg).toContain('Unit sphere in d = 100 dimensions. The band |x| ≤ 0.1646 (1.646/√d) about any equator holds 90% of the area, and 129 of 150 seeded points lie inside it at this pole.')
    expect(entrySvg).toContain('The exact area outside is 10.0% against the bound 2e^(−dε²/2) = 51.6%.')
    expect(entrySvg).toContain('The angle between two random directions is 90° ± 5.76°, and the 11,175 pairwise angles of the sample have standard deviation 5.81°.')
    expect(entrySvg).toContain('The nearest and farthest neighbours of point 1 sit at 76.3° and 106.5°, a distance contrast of 0.297.')
    expect(entrySvg).toContain('The outer 1% shell of the unit ball holds 63.4% of its volume.')
    expect(entrySvg).toContain('d = 100: 90% of the area within |x| ≤ 0.1646')
    expect(entrySvg).toContain('outside 10.0% ≤ bound 51.6%')
    expect(entrySvg).toContain('129 of 150 inside')
    expect(entrySvg).toContain('1% shell: 63.4%')
    // Teal means "inside the band" in the scene and the rug; the pair-angle bars count every pair, so they are not teal.
    expect(entrySvg).not.toMatch(/<rect[^>]*fill="#006e64"/)
    expect(entrySvg.match(/<rect[^>]*fill="#1f5f99"/g)?.length ?? 0).toBeGreaterThan(5)

    const embeddingSvg = plate({ dim: 1000, share: 99, count: 150 }, ENTRY_FRACTION)
    expect(embeddingSvg).toContain('Unit sphere in d = 1000 dimensions. The band |x| ≤ 0.0814 (2.573/√d) about any equator holds 99% of the area, and 148 of 150 seeded points lie inside it at this pole.')
    expect(embeddingSvg).toContain('90° ± 1.81°, and the 11,175 pairwise angles of the sample have standard deviation 1.79°')
    expect(embeddingSvg).toContain('a distance contrast of 0.082')
    expect(embeddingSvg).toContain('holds 99.996% of its volume')

    const halfSvg = plate({ dim: 100, share: 50, count: 50 }, 1 / 3)
    expect(halfSvg).toContain('against the bound 2e^(−dε²/2) = 158.8%, which says nothing.')
    expect(halfSvg).toContain('the 1,225 pairwise angles')

    // The plate follows the timeline: the rug and the count move with the pole.
    expect(plate(lesson.defaults, 1 / 3)).toContain('144 of 150 inside')
    expect(plate(lesson.defaults, 1 / 3)).not.toBe(entrySvg)

    for (const params of states) {
      for (const fraction of [0, 1 / 6, 0.5, 1]) {
        const svg = plate(params, fraction)
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg.length).toBeLessThan(60_000)
        // One rug tick per sample point.
        expect(svg.match(/v-5"/g)).toHaveLength(params.count)
      }
    }
  })
})
