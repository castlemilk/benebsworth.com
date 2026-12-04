import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BACKBONE, helix } from '../models/backbone-helix'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { MAX_SCALE, RESIDUES, frameHelix, lesson, stageLayout, stageTurn, stills } from './backbone-helix'

const TAU = 2 * Math.PI
const FRACTIONS = [0, 0.25, 0.5, 0.75, 1]
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
states.push({ ...lesson.defaults, phi: 0, psi: 180 }, { ...lesson.defaults, phi: -92, psi: -60 }, { ...lesson.defaults, phi: 0, psi: 0 })

const vertices = (frame: SpatialFrame): Vec3[] => [...frame.lines.flatMap(line => line.points), ...(frame.points ?? []).map(point => point.position), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices)]
const readoutText = (p: SpatialParams, fraction?: number) => lesson.readouts(p, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plateTitle = (p: SpatialParams, fraction: number) => /<title>([^<]*)<\/title>/.exec(renderToStaticMarkup(createElement(lesson.diagram!, { params: p, fraction })))![1]

describe('backbone-helix lesson contract', () => {
  it('declares the catalogue fields, three controls, four presets and three stops', () => {
    expect(lesson.slug).toBe('backbone-helix')
    expect(lesson.blogSlug).toBe('two-angles-wind-a-protein-helix')
    expect(lesson.category).toBe('biology')
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops!.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops!.length).toBeLessThanOrEqual(4)
    expect(lesson.stops!.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.defaults.tau).toBe(BACKBONE.nCaC)
  })

  it('keeps defaults and every preset inside the control ranges', () => {
    for (const control of lesson.controls) for (const p of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
      expect(p[control.key]).toBeGreaterThanOrEqual(control.min)
      expect(p[control.key]).toBeLessThanOrEqual(control.max)
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
  })

  it('builds finite geometry inside ±3 world units for defaults, presets, control extremes and degenerate rings', () => {
    for (const p of states) for (const fraction of FRACTIONS) {
      const frame = lesson.build(p, fraction * TAU)
      const all = vertices(frame)
      expect(all.length).toBeGreaterThan(200)
      for (const v of all) for (const n of v) { expect(Number.isFinite(n)).toBe(true); expect(Math.abs(n)).toBeLessThanOrEqual(3) }
      for (const surface of frame.surfaces ?? []) expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
    }
  })

  it('stays within the renderer budgets and is deterministic', () => {
    for (const p of states) for (const fraction of FRACTIONS) {
      const frame = lesson.build(p, fraction * TAU)
      expect(frame.lines.length).toBeLessThanOrEqual(300)
      expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
      expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      expect(JSON.stringify(lesson.build(p, fraction * TAU))).toBe(JSON.stringify(frame))
    }
    const entry = lesson.build(lesson.defaults, TAU)
    expect(entry.lines.length).toBe(74)
    expect(entry.points!.length).toBe(RESIDUES * 5)
  })

  it('uses every legend colour and no colour outside the legend', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    for (const p of states) {
      const frame = lesson.build(p, TAU)
      const used = new Set([...frame.lines.map(l => l.color), ...(frame.points ?? []).map(point => point.color), ...(frame.surfaces ?? []).map(s => s.color)])
      for (const color of used) expect(legend.has(color)).toBe(true)
    }
    const alpha = lesson.build(lesson.defaults, TAU)
    const used = new Set([...alpha.lines.map(l => l.color), ...alpha.points!.map(point => point.color), ...alpha.surfaces!.map(s => s.color)])
    expect(used).toEqual(legend)
  })

  it('opens on the α-helix with the numbers the essay quotes', () => {
    const text = readoutText(lesson.defaults, lesson.inspectionStart)
    expect(text).toContain('3.62, right-handed')
    expect(text).toContain('1.56 Å · 5.64 Å')
    expect(text).toContain('2.28 Å · 99.4°')
    expect(text).toContain('3.09 Å, O(i)···H–N(i+4), bonded')
    expect(readoutText(lesson.defaults)).toBe(text)
    expect(plateTitle(lesson.defaults, 1)).toBe('At φ = −57°, ψ = −47° the chain winds a right-handed helix with 3.62 residues per turn, rising 1.56 Å per residue (pitch 5.64 Å).')
  })

  it('returns non-empty readouts that follow the controls and the timeline', () => {
    for (const p of states) for (const fraction of FRACTIONS) {
      const items = lesson.readouts(p, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) { expect(item.label.length).toBeGreaterThan(0); expect(item.value.length).toBeGreaterThan(0); expect(item.value).not.toMatch(/NaN|undefined|Infinity/) }
    }
    expect(readoutText(lesson.defaults, 0)).toContain('2.00, flat twofold ribbon')
    expect(readoutText(lesson.defaults, 0)).toContain('3.64 Å · 7.29 Å')
    expect(readoutText(lesson.defaults, 0.5)).toContain('2.55, right-handed')
    expect(readoutText(lesson.defaults, 0.5)).toContain('2.88 Å · 7.36 Å')
    expect(readoutText(lesson.defaults, 0.9)).toContain('O(i)···H–N(i+3), bonded')
    const preset = (label: string) => ({ ...lesson.defaults, ...lesson.presets.find(item => item.label.startsWith(label))!.params })
    expect(readoutText(preset('3₁₀'), 1)).toContain('2.99, right-handed')
    expect(readoutText(preset('3₁₀'), 1)).toContain('1.99 Å · 5.95 Å')
    expect(readoutText(preset('3₁₀'), 1)).toContain('2.83 Å, O(i)···H–N(i+3), bonded')
    expect(readoutText(preset('π'), 1)).toContain('4.41, right-handed')
    expect(readoutText(preset('π'), 1)).toContain('1.14 Å · 5.00 Å')
    expect(readoutText(preset('π'), 1)).toContain('2.74 Å, O(i)···H–N(i+5), bonded')
    expect(readoutText({ ...preset('π'), tau: BACKBONE.nCaC }, 1)).toContain('2.28 Å, O(i)···H–N(i+5), atoms overlap')
    expect(readoutText(preset('β'), 1)).toContain('2.01, right-handed')
    expect(readoutText(preset('β'), 1)).toContain('3.47 Å · 6.98 Å')
    expect(readoutText(preset('β'), 1)).toContain('too far to bond')
    expect(readoutText(preset('Polyproline'), 1)).toContain('2.99, left-handed')
    expect(readoutText(preset('Polyproline'), 1)).toContain('3.08 Å · 9.23 Å')
    expect(readoutText({ ...lesson.defaults, tau: 109.5 }, 1)).toContain('1.50 Å · 5.39 Å')
    expect(readoutText({ ...lesson.defaults, phi: 57, psi: 47 }, 1)).toContain('3.62, left-handed')
    expect(readoutText({ ...lesson.defaults, phi: 0, psi: 180 }, 1)).toContain('5.69, closed ring')
  })

  it('keeps the plate title in step with the readouts at every stop and preset', () => {
    expect(plateTitle(lesson.defaults, 0)).toContain('flat twofold ribbon: 2.00 residues per turn, rising 3.64 Å')
    expect(plateTitle(lesson.defaults, 0.5)).toContain('φ = −119°, ψ = 67°')
    expect(plateTitle(lesson.defaults, 0.5)).toContain('2.55 residues per turn, rising 2.88 Å')
    expect(plateTitle({ ...lesson.defaults, ...lesson.presets[3].params }, 1)).toContain('left-handed helix with 2.99 residues per turn')
    for (const p of states) for (const fraction of FRACTIONS) {
      const markup = renderToStaticMarkup(createElement(lesson.diagram!, { params: p, fraction }))
      expect(markup).not.toMatch(/NaN|undefined|Infinity/)
      expect(markup.startsWith('<svg')).toBe(true)
    }
  })

  it('preserves handedness on stage: the α-helix climbs anticlockwise seen from above', () => {
    expect(stageTurn(lesson.defaults, 1)).toBeCloseTo(99.36, 2)
    expect(stageTurn({ ...lesson.defaults, phi: 57, psi: 47 }, 1)).toBeCloseTo(-99.36, 2)
    // Independent of the model: a signed volume of four consecutive Cα atoms in world coordinates.
    const signedVolume = (p: SpatialParams) => {
      const { atom } = stageLayout(frameHelix(p, 1))
      const [a, b, c, d] = [4, 5, 6, 7].map(i => atom('ca', i))
      const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - b[k]), w = d.map((x, k) => x - c[k])
      return (u[1] * v[2] - u[2] * v[1]) * w[0] + (u[2] * v[0] - u[0] * v[2]) * w[1] + (u[0] * v[1] - u[1] * v[0]) * w[2]
    }
    expect(signedVolume(lesson.defaults)).toBeGreaterThan(0)
    expect(signedVolume({ ...lesson.defaults, phi: 57, psi: 47 })).toBeLessThan(0)
    expect(signedVolume({ ...lesson.defaults, ...lesson.presets[3].params })).toBeLessThan(0)
    const { atom } = stageLayout(frameHelix(lesson.defaults, 1))
    for (let i = 1; i < RESIDUES; i++) expect(atom('ca', i)[1]).toBeGreaterThan(atom('ca', i - 1)[1])
  })

  it('rescales honestly: stage distances divided by the scale are ångström, and the white bar is 10 Å', () => {
    for (const p of states) {
      const h = frameHelix(p, 1), layout = stageLayout(h)
      expect(layout.scale).toBeLessThanOrEqual(MAX_SCALE)
      const a = layout.atom('ca', 3), b = layout.atom('ca', 4)
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / layout.scale).toBeCloseTo(3.804, 3)
      const frame = lesson.build(p, TAU)
      const bar = frame.lines[frame.lines.length - 1]
      expect(bar.color).toBe('#eff8ff')
      expect((bar.points[2][1] - bar.points[1][1]) / layout.scale).toBeCloseTo(10, 9)
    }
    // The amber bracket is one pitch tall.
    const layout = stageLayout(helix(-57, -47))
    const bracket = lesson.build(lesson.defaults, TAU).lines.filter(line => line.color === '#ffc46b')[1]
    expect((bracket.points[2][1] - bracket.points[1][1]) / layout.scale).toBeCloseTo(5.644, 3)
  })

  it('draws one hydrogen bond per bonded pair in the α-helix: 10 lines for 14 residues', () => {
    const cyan = (p: SpatialParams, fraction: number) => lesson.build(p, fraction * TAU).lines.filter(line => line.color === '#55e6d0').length
    expect(cyan(lesson.defaults, 1)).toBe(RESIDUES - 4)
    expect(cyan(lesson.defaults, 0)).toBe(0)
    expect(cyan({ ...lesson.defaults, ...lesson.presets[0].params }, 1)).toBe(RESIDUES - 3)
    expect(cyan({ ...lesson.defaults, ...lesson.presets[2].params }, 1)).toBe(0)
  })

  it('names only real parameters in its stills, with at least one plate', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    expect(new Set(stills.map(still => still.name)).size).toBe(stills.length)
    for (const still of stills) {
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      for (const key of Object.keys(still.params ?? {})) expect(key in lesson.defaults).toBe(true)
    }
  })

  it('is fast enough to run on every animation tick', () => {
    lesson.build(lesson.defaults, 1); lesson.readouts(lesson.defaults, 0.3)
    const start = performance.now()
    for (let k = 0; k < 100; k++) { lesson.build(lesson.defaults, k / 100 * TAU); lesson.readouts(lesson.defaults, k / 100) }
    expect((performance.now() - start) / 100).toBeLessThan(15)
  })
})
