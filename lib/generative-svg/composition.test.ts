import { expect, it } from 'vitest'
import { composeSvg, frames, effects, presets } from './composition'
import { series, atlasInk, edition } from './atlas'
import { geometryFor, STUDIES } from './model'

it('keeps all 24 designs within bounds and each control changes the drawing', () => {
  const designs = series['Design collection']
  expect(designs).toHaveLength(24)
  for (const study of designs) {
    const p = study.parameters[0]
    const hashes = new Set<string>()
    for (let n = p.min; n <= p.max; n++) hashes.add(JSON.stringify(geometryFor(study, { [p.key]: n })))
    expect(hashes.size, study.id).toBe(p.max - p.min + 1)
  }
  for (const collection of Object.values(series)) {
    expect(collection.length).toBeGreaterThan(0)
    expect(edition(4, undefined, atlasInk('dark'), collection)).toHaveLength(collection.length)
  }
})
it('builds complete, bounded standalone compositions for every frame and repeat', () => {
  for (const frame of frames)
    for (const effect of effects) {
      const c = { ...presets['Signal seal'], count: 4, frame, effect }
      const svg = composeSvg(c, atlasInk('light'))
      expect(svg.match(/<use /g)?.length).toBe({ Single: 1, Echo: 4, Mirror: 2, Orbit: 4, Tiles: 16 }[effect])
      expect(svg.includes('<clipPath')).toBe(frame !== 'Open')
      expect(svg).not.toMatch(/<image|<script|NaN|Infinity|href="[^#]/)
    }
})
it('round trips independent layer settings, themes and all available study shapes', () => {
  for (const study of STUDIES) {
    const c = { ...presets['Signal seal'], base: study.id, overlayValues: { amount: 12 } }
    const svg = composeSvg(c, atlasInk('dark'))
    const metadata = JSON.parse(svg.match(/<metadata>(.*?)<\/metadata>/)![1])
    expect(metadata.overlayValues.amount).toBe(12)
    expect(composeSvg(metadata, metadata.appearance)).toEqual(svg)
    expect(svg).not.toEqual(composeSvg(c, atlasInk('light')))
  }
})
it('rejects unknown models, invalid controls and unsafe markup', () => {
  for (const change of [
    { base: 'unknown' },
    { overlay: '"><script>' },
    { scale: NaN },
    { count: 1000 },
    { rotation: -360 },
    { opacity: 101 },
    { baseValues: { amount: 999 } },
  ]) {
    expect(() => composeSvg({ ...presets['Signal seal'], ...change }, {})).toThrow()
  }
})
it('lays out the correct number of branch components and planar terminations', () => {
  const bank = series.Circuits.find((s) => s.id === 'capacitor-bank')!
  const marks = geometryFor(bank, { amount: 5 }).marks
  expect(marks.filter((m) => m.kind === 'circle')).toHaveLength(10)
  expect(marks.filter((m) => m.kind === 'line' && m.role === 'accent')).toHaveLength(10)
})
