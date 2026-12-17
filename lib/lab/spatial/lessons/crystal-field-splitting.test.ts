import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CrystalFieldSplittingDiagram } from '../../../../components/lab/spatial/diagrams/crystal-field-splitting'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { START_FRACTION, lesson, stills, toWorld } from './crystal-field-splitting'

const TAU = 2 * Math.PI

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
// Extreme corners across all orbitals, geometries, electron counts and field strengths.
states.push(
  { fieldRatio: 0.3, electrons: 1, orbital: 0, geometry: 0 },
  { fieldRatio: 2.2, electrons: 9, orbital: 1, geometry: 0 },
  { fieldRatio: 0.3, electrons: 5, orbital: 2, geometry: 1 },
  { fieldRatio: 2.2, electrons: 6, orbital: 1, geometry: 1 },
  { fieldRatio: 2.2, electrons: 4, orbital: 2, geometry: 0 },
  { fieldRatio: 1.0, electrons: 7, orbital: 0, geometry: 0 },
)

const fractions = [0, 0.25, 0.5, 0.7, 0.85, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Crystal field splitting lesson contract', () => {
  it('matches metadata, collection entry when registered, plate, stops and camera bounds', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'crystal-field-splitting')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.slug).toBe('crystal-field-splitting')
    expect(lesson.blogSlug).toBe('why-iron-complexes-flip-from-magnetic-to-non-magnetic')
    expect(lesson.title).toBe('Crystal field d-orbital splitting')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(CrystalFieldSplittingDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges and valid choices', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry strictly inside ±3.15 within object budgets across every state and frame', () => {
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
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
        }
        expect(extent).toBeLessThanOrEqual(3.15)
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

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = START_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy = { fieldRatio: 1.875, electrons: 6, orbital: 1, geometry: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.7, START_FRACTION]) {
        const frame = lesson.build(params, fraction * TAU)
        for (const color of [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]) {
          expect(legend.has(color)).toBe(true)
        }
      }
    }
    const entryFrame = lesson.build(lesson.defaults, START_FRACTION * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports worked numbers across presets and stops', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('fieldRatio')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = readoutText(lesson.defaults, startFraction)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, startFraction)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Default entry: high-spin d^6 at Delta_o / P = 0.600 (10,560 cm^-1), dx2-y2 clashing with 4/6 ligands.
    expect(atDefault).toContain('High-spin t2g^4 eg^2 · 4 unpaired · μ_s = 4.90 BM')
    expect(atDefault).toContain('Δ_o = 0.600 P (10,560 cm⁻¹) at R = 1.00 a')
    expect(atDefault).toContain('−0.4 Δ_o = −0.240 P (−4,224 cm⁻¹)')
    expect(atDefault).toContain('dx²−y² (e_g): +0.60 Δ_o (+6,336 cm⁻¹) · clash 4/6 ligands · ΣE = 0')

    // End of first slider (Delta_o / P = 2.2): flips to low-spin diamagnetic!
    expect(atMax).toContain('Low-spin t2g^6 eg^0 · 0 unpaired · μ_s = 0.00 BM (diamagnetic)')
    expect(atMax).toContain('−2.4 Δ_o + 2P = −3.280 P (−57,728 cm⁻¹)')

    // Worked [Fe(CN)6]^4- preset: Delta_o = 33,000 cm^-1, d_xy tucked between ligands (0/6 clash).
    const cyano = readoutText({ fieldRatio: 1.875, electrons: 6, orbital: 2, geometry: 0 }, START_FRACTION)
    expect(cyano).toContain('Low-spin t2g^6 eg^0 · 0 unpaired · μ_s = 0.00 BM (diamagnetic)')
    expect(cyano).toContain('Δ_o = 1.875 P (33,000 cm⁻¹) at R = 1.00 a')
    expect(cyano).toContain('−2.4 Δ_o + 2P = −2.500 P (−44,000 cm⁻¹)')
    expect(cyano).toContain('dxy (t_2g): −0.40 Δ_o (−13,200 cm⁻¹) · clash 0/6 ligands · ΣE = 0')

    // Stretching [Fe(CN)6]^4- by 15% (fraction = 0.7, R = 1.15 a) flips it back to high-spin 4.90 BM!
    const cyanoStretched = readoutText({ fieldRatio: 1.875, electrons: 6, orbital: 2, geometry: 0 }, 0.7)
    expect(cyanoStretched).toContain('High-spin t2g^4 eg^2 · 4 unpaired · μ_s = 4.90 BM')
    expect(cyanoStretched).toContain('R = 1.15 a')

    // High-spin d^5 preset: zero CFSE, 5 unpaired, 5.92 BM, dz2 clashes with all 6/6 ligands.
    const d5 = readoutText({ fieldRatio: 0.6, electrons: 5, orbital: 1, geometry: 0 }, START_FRACTION)
    expect(d5).toContain('High-spin t2g^3 eg^2 · 5 unpaired · μ_s = 5.92 BM')
    expect(d5).toContain('0.0 Δ_o = 0.000 P (0 cm⁻¹)')
    expect(d5).toContain('dz² (e_g): +0.60 Δ_o (+6,336 cm⁻¹) · clash 6/6 ligands · ΣE = 0')

    // Tetrahedral inversion preset: strong ligand strength 1.875 still gives Delta_t = 0.833 P < 1 -> high spin!
    const tet = readoutText({ fieldRatio: 1.875, electrons: 6, orbital: 0, geometry: 1 }, START_FRACTION)
    expect(tet).toContain('High-spin e^3 t2^3 · 4 unpaired · μ_s = 4.90 BM')
    expect(tet).toContain('Δ_t = 0.833 P (14,667 cm⁻¹, 4/9 Δ_o)')
    expect(tet).toContain('dx²−y² (e): −0.60 Δ_t (−8,800 cm⁻¹) · clash 0/4 ligands · ΣE = 0')

    // Scrubbing timeline changes 3D frame.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )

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
        }
      }
    }
  })

  it('maps crystal axes to world space by a proper rotation with +z mapped to +Y up', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBeCloseTo(1, 12)
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, 0.7, START_FRACTION]) {
        const svg = renderToStaticMarkup(createElement(CrystalFieldSplittingDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(CrystalFieldSplittingDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(defaultSvg).toContain('Splitting and spin crossover')
    expect(defaultSvg).toContain('Octahedral O_h d6 complex (high-spin, t2g^4 eg^2)')
    expect(defaultSvg).toContain('4 unpaired electrons, spin-only magnetic moment 4.90 BM')
    expect(defaultSvg).toContain('CFSE = −0.4 Δ_o')

    const cyanoSvg = renderToStaticMarkup(
      createElement(CrystalFieldSplittingDiagram, {
        params: { fieldRatio: 1.875, electrons: 6, orbital: 2, geometry: 0 },
        fraction: START_FRACTION,
      }),
    )
    expect(cyanoSvg).toContain('Octahedral O_h d6 complex (low-spin, t2g^6 eg^0)')
    expect(cyanoSvg).toContain('0 unpaired electrons, spin-only magnetic moment 0.00 BM')
    expect(cyanoSvg).toContain('CFSE = −2.4 Δ_o + 2P')

    const tetSvg = renderToStaticMarkup(
      createElement(CrystalFieldSplittingDiagram, {
        params: { fieldRatio: 1.875, electrons: 6, orbital: 0, geometry: 1 },
        fraction: START_FRACTION,
      }),
    )
    expect(tetSvg).toContain('Tetrahedral T_d d6 complex (high-spin, e^3 t2^3)')
    expect(tetSvg).toContain('flip at 2.25')
  })
})
