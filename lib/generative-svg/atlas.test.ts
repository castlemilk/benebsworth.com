import { describe, expect, it, vi } from 'vitest'
import { STUDIES, geometryFor, parametersFor } from './model'
import { searchStudies } from './registry'
import { STUDY_REGISTRY } from './model'
import { edition, instruments, neighbours, sheetSvg } from './atlas'
import * as renderer from './render'

const { renderStudySvg } = renderer

describe('Instrument series', () => {
  it('samples every control position inside the production drawing bounds', () => {
    expect(instruments).toHaveLength(16)
    for (const study of instruments) {
      const [p] = study.parameters
      for (let i = p.min; i <= p.max; i += p.step)
        expect(geometryFor(study, { [p.key]: i }).marks.length).toBeGreaterThan(8)
      for (const weight of [1.5, 4])
        for (const theme of ['dark', 'light'] as const) {
          expect(renderStudySvg(study, {}, { weight, theme, palette: 'monochrome' })).not.toMatch(
            /NaN|Infinity|<image|<script/,
          )
        }
    }
    expect(searchStudies(STUDY_REGISTRY, 'globe', { tag: 'wireframe' }).map((s) => s.id)).toContain(
      'meridian-cage',
    )
  })
  it('keeps the globe on its sphere and sends all reflected rays through the same focus', () => {
    const marks = (id: string) =>
      geometryFor(STUDY_REGISTRY.get(id)!).marks.filter((m) => m.kind === 'line' && m.role !== 'guide')
    for (const m of marks('meridian-cage'))
      if (m.kind === 'line' && m.points.length > 2)
        for (const [x, y] of m.points) expect(Math.hypot(x - 160, y - 120)).toBeLessThanOrEqual(88.000001)
    const rays = marks('focal-fan').filter((m) => m.kind === 'line' && m.points.length === 3)
    expect(rays).toHaveLength(17)
    for (const m of rays)
      if (m.kind === 'line') {
        const [, [x, y], end] = m.points
        expect(4 * 48 * (x - 51)).toBeCloseTo((y - 120) ** 2)
        expect(end).toEqual([99, 120])
      }
  })
  it('makes predictable, separable vector groups with their own recipes', () => {
    const first = edition(0),
      second = edition(1)
    expect(first.map((item) => item.values)).toEqual(instruments.map((s) => parametersFor(s)))
    expect(second.every((item, i) => item.svg !== first[i].svg)).toBe(true)
    const svg = sheetSvg(second)
    expect(svg).toBe(sheetSvg(edition(1)))
    expect(svg.match(/<metadata>/g)).toHaveLength(16)
    expect(svg).toContain('translate(960 720)')
    expect(() => edition(-1)).toThrow()
  })
  it('draws a sheet only as its drawings are asked for, and each one once', () => {
    const draw = vi.spyOn(renderer, 'renderStudySvg')
    const [item] = edition(2)
    expect(draw).not.toHaveBeenCalled()
    expect(item.svg).toBe(item.svg)
    expect(draw).toHaveBeenCalledTimes(1)
    draw.mockRestore()
  })
  it('ranks only genuine connections and builds a related sheet with no duplicates', () => {
    for (const root of STUDIES) {
      const edges = neighbours(root)
      expect(edges.length).toBeGreaterThan(0)
      for (const [i, { study, score }] of edges.entries()) {
        expect(study.id).not.toBe(root.id)
        expect(
          study.category === root.category ||
            study.provenance === root.provenance ||
            study.tags.some((t) => root.tags.includes(t)),
        ).toBe(true)
        expect(score).toBeLessThanOrEqual(edges[i - 1]?.score ?? Infinity)
      }
    }
    const related = edition(13, STUDIES[0])
    expect(related[0].study.id).toBe('sine-wave')
    expect(new Set(related.map((i) => i.study.id)).size).toBe(related.length)
  })
})
