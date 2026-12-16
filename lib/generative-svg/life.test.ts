import { describe, it, expect } from 'vitest'
import { STUDIES, geometryFor, STUDY_REGISTRY } from './model'
import { searchStudies } from './registry'
import { series, atlasInk, specimenInk } from './atlas'
import { geometryMarkup, renderStudySvg } from './render'
import { rotate, homeView, spatialIds, spatialModel, spatialSvg } from './spatial'

describe('life sciences', () => {
  it('keeps a 3D counterpart and a bounded tunable illustration for each specimen', () => {
    expect(series['Life sciences']).toHaveLength(16)
    for (const s of series['Life sciences']) {
      expect(spatialIds).toContain(s.id)
      expect(s.provenance).toBe('illustrative')
      const [p] = s.parameters
      for (let i = p.min; i <= p.max; i++) expect(geometryFor(s, { detail: i }).marks.length).toBeGreaterThan(0)
      for (const theme of ['light', 'dark'] as const)
        for (const weight of [1.5, 4]) {
          const svg = renderStudySvg(s, {}, { ...specimenInk(s, atlasInk(theme)), weight })
          expect(svg).not.toMatch(/NaN|Infinity|<image|<script/)
        }
    }
    expect(searchStudies(STUDY_REGISTRY, 'DNA', { category: 'Biology' })[0].id).toBe('double-helix')
    expect(searchStudies(STUDY_REGISTRY, 'lungs', { category: 'Anatomy' })[0].id).toBe('bronchial-tree')
  })
  it('allows only the defined translucent fill tones', () => {
    const g = geometryFor(STUDY_REGISTRY.get('animal-cell')!)
    expect(geometryMarkup(g)).toContain('fill-opacity="0.13"')
    const wash = g.marks.find((m) => m.kind === 'path' && m.paint === 'fill' && m.tone)
    expect(() => geometryMarkup({ marks: [{ ...wash, tone: '" onload="x' } as never] })).toThrow()
  })
})
describe('spatial views', () => {
  it('preserves distance, turns the z axis into x and closes a full turn', () => {
    const p = [20, -40, 15] as const
    const q = rotate(p, homeView)
    expect(Math.hypot(...q)).toBeCloseTo(Math.hypot(...p), 10)
    expect(rotate([0, 0, 1], { ...homeView, yaw: 90, pitch: 0 })[0]).toBeCloseTo(1)
    rotate(p, { ...homeView, yaw: homeView.yaw + 360 }).forEach((v, i) => expect(v).toBeCloseTo(q[i], 10))
  })
  it.each([...spatialIds])('renders %s with real depth, no raster fallback and a reproducible camera', (id) => {
    const parts = spatialModel(id)
    const z = parts.flatMap((p) => p.points.map((v) => v[2]))
    expect(Math.max(...z) - Math.min(...z)).toBeGreaterThan(8)
    const view = { ...homeView, yaw: 91, pitch: -37, roll: 71, zoom: 2.7, x: 13, y: 5 }
    const svg = spatialSvg(id, view, 'dark', parts)
    expect(svg).not.toMatch(/NaN|Infinity|<script|<image|foreignObject/)
    const recipe = JSON.parse(svg.match(/<metadata>(.*?)<\/metadata>/)![1])
    expect(recipe.view).toEqual(view)
    expect(spatialSvg(recipe.study, recipe.view, recipe.theme) === svg).toBe(true)
    expect(spatialSvg(id, { ...view, yaw: 37 }, 'dark', parts) === svg).toBe(false)
  })
  it('rejects invalid projection parameters', () => {
    for (const patch of [{ yaw: NaN }, { zoom: 0 }, { x: Infinity }, { zoom: 6 }])
      expect(() => spatialSvg('iris-fibres', { ...homeView, ...patch }, 'dark')).toThrow()
    expect(STUDIES.length).toBeGreaterThanOrEqual(108)
  })
})
