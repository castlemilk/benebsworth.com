// @vitest-environment jsdom
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { atlasInk, series, specimenInk } from './atlas'
import { geometryFor, STUDY_REGISTRY } from './model'
import { HIGH_FIDELITY_PLATES, traceAchromaticRay } from './plates'
import { searchStudies } from './registry'
import { renderStudySvg } from './render'
import { homeView, spatialIds, spatialModel, spatialSvg, type SpatialId } from './spatial'

describe('high-fidelity folio plates', () => {
  it('registers all 12 plates in the Folio plates series with discoverable aliases and 3D counterparts', () => {
    expect(HIGH_FIDELITY_PLATES).toHaveLength(12)
    expect(series['Folio plates']).toHaveLength(12)
    for (const plate of HIGH_FIDELITY_PLATES) {
      expect(STUDY_REGISTRY.get(plate.id)).toBeDefined()
      expect(spatialIds).toContain(plate.id)
      for (const alias of plate.aliases) {
        expect(searchStudies(STUDY_REGISTRY, alias).map((s) => s.id)).toContain(plate.id)
      }
    }
  })

  it.each(HIGH_FIDELITY_PLATES)('keeps $id bounded, deterministic and appearance-invariant across all parameters', (plate) => {
    const [param] = plate.parameters
    const hashes = new Set<string>()
    for (let v = param.min; v <= param.max + 1e-9; v += param.step) {
      const value = Number(v.toFixed(6))
      const g = geometryFor(plate, { [param.key]: value })
      expect(g.marks.length).toBeGreaterThan(25)
      hashes.add(JSON.stringify(g))
    }
    expect(hashes.size).toBeGreaterThan(1)

    const light = renderStudySvg(plate, {}, specimenInk(plate, atlasInk('light')))
    const dark = renderStudySvg(plate, {}, specimenInk(plate, atlasInk('dark')))
    const mono = renderStudySvg(plate, {}, { palette: 'monochrome', weight: 4 })
    expect(light).toBe(renderStudySvg(plate, {}, specimenInk(plate, atlasInk('light'))))
    for (const svg of [light, dark, mono]) {
      expect(svg).not.toMatch(/NaN|Infinity|<script|<image|<rect|url\(|currentColor/)
    }
  })

  it('satisfies Snell’s law n1 sin(theta_i) = n2 sin(theta_t) at all three spherical surfaces of the achromatic doublet', () => {
    for (const y0 of [82, 98, 120, 142, 158]) {
      const { points, interfaces } = traceAchromaticRay(y0)
      expect(points).toHaveLength(5)
      expect(interfaces).toHaveLength(3)
      for (const hit of interfaces) {
        expect(hit.n1 * hit.sinI).toBeCloseTo(hit.n2 * hit.sinT, 12)
      }
    }
    // Marginal rays above and below the optical axis converge symmetrically toward y = 120
    const upper = traceAchromaticRay(80).points.at(-1)!
    const lower = traceAchromaticRay(160).points.at(-1)!
    expect(upper[1] + lower[1]).toBeCloseTo(240, 6)
  })

  it('renders transparent PNG alpha cleanly with true background transparency on the escapement cutouts', async () => {
    const plate = STUDY_REGISTRY.get('mechanical-escapement')!
    const svg = renderStudySvg(plate, {}, specimenInk(plate, atlasInk('light')))
    const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const alpha = (x: number, y: number) => data[(y * info.width + x) * info.channels + 3]
    expect(alpha(0, 0)).toBe(0)
    expect(alpha(315, 235)).toBe(0)
    // Balance center jewel is solidly painted
    expect(alpha(226, 122)).toBeGreaterThan(100)
  }, 15000)

  it('renders 3D spatial counterparts in both shaded perspective and engraved modes with reproducible recipes', () => {
    for (const plate of HIGH_FIDELITY_PLATES) {
      const id = plate.id as SpatialId
      const parts = spatialModel(id)
      const shaded = spatialSvg(id, { ...homeView, perspective: 0.45, shading: 'shaded' }, 'light', parts)
      const engraved = spatialSvg(id, { ...homeView, perspective: 0.45, shading: 'engraved' }, 'dark', parts)
      expect(shaded).not.toBe(engraved)
      expect(shaded).toContain('"projection":"perspective"')
      expect(engraved).not.toMatch(/NaN|Infinity|<script|<image|foreignObject/)
      const recipe = JSON.parse(engraved.match(/<metadata>(.*?)<\/metadata>/)![1])
      expect(spatialSvg(recipe.study, recipe.view, recipe.theme, parts)).toBe(engraved)
    }
  })
})
