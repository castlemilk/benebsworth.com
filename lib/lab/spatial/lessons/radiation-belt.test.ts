import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TAU } from '../geometry'
import { beltOrbit, beltState, footLatitude, integrateOrbit, lossConeAngle, mirrorLatitude } from '../models/radiation-belt'
import type { SpatialFrame } from '../types'
import { MIRROR_STOP, SHELL_WORLD, lesson, stills } from './radiation-belt'

const DEG = Math.PI / 180
const frameAt = (params: Record<string, number>, fraction: number) => lesson.build(params, fraction * TAU)
const readoutsAt = (params: Record<string, number>, fraction: number) => lesson.readouts(params, fraction).map(readout => readout.value)

/** Every corner and midpoint of the continuous sliders, for both species. */
function sweep() {
  const sets: Record<string, number>[] = []
  for (const shell of [1.5, 2, 3.7, 6]) for (const pitch of [5, 12, 45, 90]) for (const species of [0, 1]) for (const gyro of [0.02, 0.05, 0.12]) sets.push({ shell, pitch, species, gyro })
  return sets
}

function everyVertex(frame: SpatialFrame) {
  return [...frame.lines.flatMap(line => line.points), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices), ...(frame.points ?? []).map(point => point.position)]
}

describe('radiation-belt lesson contract', () => {
  it('declares a complete lesson that opens paused on a named stop', () => {
    expect(lesson.slug).toBe('radiation-belt')
    expect(lesson.blogSlug).toBe('a-trapped-proton-keeps-three-clocks')
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#7dd3fc')
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.inspectionStart).toBe(MIRROR_STOP)
    expect(MIRROR_STOP).toBe(0.3125)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toMatch(/four bounce periods/)
    expect(lesson.diagram).toBeTypeOf('function')
    const sentences = lesson.explanation.split(/(?<=[.!?])\s+/).filter(Boolean)
    expect(sentences.length).toBeGreaterThanOrEqual(3)
    expect(sentences.length).toBeLessThanOrEqual(4)
    expect(lesson.limitation).toMatch(/gyroradius is drawn too large/)
  })
  it('keeps defaults and presets inside the control ranges and on their steps', () => {
    for (const params of [lesson.defaults, ...lesson.presets.map(preset => preset.params)]) {
      expect(Object.keys(params).sort()).toEqual(lesson.controls.map(control => control.key).sort())
      for (const control of lesson.controls) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        expect(Math.abs((value - control.min) / control.step - Math.round((value - control.min) / control.step))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.map(choice => choice.value)).toContain(value)
      }
    }
    expect(lesson.presets[0].params).toEqual(lesson.defaults)
    expect(lesson.presets.map(preset => preset.label)).toEqual(['Inner-belt proton', 'Outer-belt electron', 'Equatorially trapped (90°)', 'Inside the loss cone'])
  })
  it('lists every scene colour in the legend, once', () => {
    const legend = lesson.legend.map(item => item.color)
    expect(new Set(legend).size).toBe(legend.length)
    const used = new Set<string>()
    for (const params of [lesson.defaults, ...lesson.presets.map(preset => preset.params)]) for (const fraction of [0, MIRROR_STOP, 1]) {
      const frame = frameAt(params, fraction)
      for (const item of [...frame.lines, ...(frame.surfaces ?? []), ...(frame.points ?? [])]) used.add(item.color)
    }
    for (const color of used) expect(legend).toContain(color)
    for (const color of legend) expect(used).toContain(color)
  })
})

describe('radiation-belt scene', () => {
  it('stays finite and inside the ±3.2 stage across the sliders and the timeline', () => {
    for (const params of sweep()) for (const fraction of [0, 0.13, MIRROR_STOP, 0.5, 0.77, 1]) {
      let extent = 0
      for (const [x, y, z] of everyVertex(frameAt(params, fraction))) extent = Math.max(extent, Math.abs(x), Math.abs(y), Math.abs(z))
      // A NaN anywhere makes the maximum NaN, which fails both comparisons.
      expect(extent).toBeGreaterThan(2.4)
      expect(extent).toBeLessThanOrEqual(3.2)
    }
  })
  it('stays inside the drawing budget: 300 lines, 6000 triangles, 150 points', () => {
    for (const params of sweep()) {
      const frame = frameAt(params, 1)
      expect(frame.lines.length).toBeLessThan(300)
      expect((frame.surfaces ?? []).reduce((total, surface) => total + surface.indices.length / 3, 0)).toBeLessThan(6000)
      expect((frame.points ?? []).length).toBeLessThan(150)
      expect(frame.lines.reduce((total, line) => total + line.points.length, 0)).toBeLessThan(9000)
      for (const surface of frame.surfaces ?? []) expect(Math.max(...surface.indices)).toBeLessThan(surface.vertices.length)
    }
  })
  it('is deterministic and draws the trail as a growing prefix of one run', () => {
    expect(frameAt(lesson.defaults, 0.4)).toEqual(frameAt({ ...lesson.defaults }, 0.4))
    const trailLength = (fraction: number) => frameAt(lesson.defaults, fraction).lines.filter(line => line.color === '#ffc46b').reduce((total, line) => total + line.points.length, 0)
    let previous = 0
    for (const fraction of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
      const length = trailLength(fraction)
      expect(length).toBeGreaterThan(previous)
      previous = length
    }
    const early = frameAt(lesson.defaults, 0.2).lines.filter(line => line.color === '#ffc46b').flatMap(line => line.points)
    const late = frameAt(lesson.defaults, 0.9).lines.filter(line => line.color === '#ffc46b').flatMap(line => line.points)
    expect(late.slice(0, 20)).toEqual(early.slice(0, 20))
  })
  it('scales the chosen shell to a fixed width and draws Earth at 1/L of it', () => {
    for (const shell of [1.5, 2, 4, 6]) {
      const frame = frameAt({ ...lesson.defaults, shell }, 0)
      const earth = frame.surfaces?.[0]
      expect(Math.max(...(earth?.vertices ?? []).map(vertex => Math.hypot(...vertex)))).toBeCloseTo(SHELL_WORLD / shell, 9)
      const cage = frame.lines.filter(line => line.color === '#7dd3fc')
      expect(Math.max(...cage.flatMap(line => line.points).map(vertex => Math.hypot(...vertex)))).toBeCloseTo(SHELL_WORLD, 6)
    }
  })
  it('puts the mirror rings at the invariant latitude and hides them inside the loss cone', () => {
    const rings = (params: Record<string, number>) => frameAt(params, 0).lines.filter(line => line.color === '#b59aff')
    const trapped = rings(lesson.defaults)
    expect(trapped.length).toBe(2)
    for (const ring of trapped) for (const [x, y, z] of ring.points) {
      expect(Math.abs(Math.asin(y / Math.hypot(x, y, z))) / DEG).toBeCloseTo(23.13, 2)
    }
    expect(rings(lesson.presets[2].params).length).toBe(1)
    expect(rings(lesson.presets[3].params).length).toBe(0)
  })
  it('keeps the particle within one drawn gyroradius of the highlighted field line at the mirror stop', () => {
    const frame = frameAt(lesson.defaults, MIRROR_STOP)
    const particle = frame.points?.at(-1)?.position ?? [0, 0, 0]
    const guide = frame.lines.find(line => line.color === '#7dd3fc' && line.opacity === 0.95)?.points ?? []
    const gap = Math.min(...guide.map(point => Math.hypot(point[0] - particle[0], point[1] - particle[1], point[2] - particle[2])))
    expect(gap).toBeLessThan(0.05 * SHELL_WORLD)
    expect(Math.asin(particle[1] / Math.hypot(...particle)) / DEG).toBeGreaterThan(18)
  })
  it('never lets a particle leave the shell anywhere on the sliders', () => {
    for (const params of sweep()) expect(beltOrbit(params as { shell: number; pitch: number; species: number; gyro: number }).end).not.toBe('escaped')
  })
  it('builds a frame and its readouts quickly once the run is cached', () => {
    frameAt(lesson.defaults, 0.3)
    const start = performance.now()
    for (let i = 0; i < 200; i++) { frameAt(lesson.defaults, i / 200); lesson.readouts(lesson.defaults, i / 200) }
    expect((performance.now() - start) / 200).toBeLessThan(5)
  })
})

describe('radiation-belt readouts', () => {
  it('opens on the mirror point of an inner-belt proton', () => {
    const readouts = lesson.readouts(lesson.defaults, lesson.inspectionStart ?? 0)
    expect(readouts.length).toBe(4)
    expect(readouts.map(readout => readout.value)).toEqual([
      '23.2° N · 17.3° west',
      '23.13° / 23.15° to 23.17°',
      '16.33° · ±1.1% in μ',
      '17.1 ms / 1.04 s / 2.44 min',
    ])
    expect(readouts[0].label).toBe('Now, drawn orbit: guiding-centre latitude · drift from launch')
    expect(readouts[2].label).toBe('Loss cone at L = 2 · spread of μ over the drawn run')
    expect(readouts[3].label).toBe('Real 10 MeV proton: gyro / bounce / drift period')
  })
  it('gives the outer-belt electron an eastward drift and a 5.34° loss cone', () => {
    const values = readoutsAt(lesson.presets[1].params, MIRROR_STOP)
    expect(values[0]).toMatch(/^33\.\d° N · \d+\.\d° east$/)
    expect(values[1]).toMatch(/^33\.15° \/ 33\.\d\d° to 33\.\d\d°$/)
    expect(values[2]).toBe('5.34° · ±2.7% in μ')
    expect(values[3]).toBe('217 µs / 361 ms / 19.4 min')
  })
  it('keeps the 90° particle on the equator and reports the absorbed one honestly', () => {
    const equatorial = readoutsAt(lesson.presets[2].params, MIRROR_STOP)
    expect(equatorial[0]).toMatch(/^0\.0° · \d+\.\d° west$/)
    expect(equatorial[1]).toBe('0.00° / 0.00°')
    const lost = readoutsAt(lesson.presets[3].params, MIRROR_STOP)
    expect(lost[0]).toMatch(/^absorbed at 4\d\.\d° N after 0\.20 bounce periods$/)
    expect(lost[1]).toBe('49.87° (below the surface) / none')
    expect(lost[3]).toBe('17.1 ms / no bounce / no drift')
    expect(mirrorLatitude(12 * DEG)).toBeGreaterThan(footLatitude(2))
    expect(12 * DEG).toBeLessThan(lossConeAngle(2))
  })
  it('returns three or four non-empty readouts everywhere', () => {
    for (const params of sweep()) for (const fraction of [0, MIRROR_STOP, 1]) {
      const readouts = lesson.readouts(params, fraction)
      expect(readouts.length).toBeGreaterThanOrEqual(3)
      expect(readouts.length).toBeLessThanOrEqual(4)
      for (const readout of readouts) {
        expect(readout.label.length).toBeGreaterThan(0)
        expect(readout.value.length).toBeGreaterThan(0)
        expect(readout.value).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
  })
  it('names its stops truthfully: one bounce period, the mirror point, four bounces', () => {
    const stops = Object.fromEntries((lesson.stops ?? []).map(stop => [stop.label, stop.fraction]))
    expect(Object.keys(stops)).toEqual(['One bounce', 'Mirror point', 'Four bounces'])
    const defaults = { shell: 2, pitch: 45, species: 0, gyro: 0.05 }
    // One bounce period after launch the drawn guiding centre is near the equator but not on it (0.8° S), so the
    // stop is named for the elapsed time, which is exact for every preset, and not for a crossing.
    for (const preset of lesson.presets.slice(0, 3)) expect(beltState(preset.params as typeof defaults, stops['One bounce']).bouncesElapsed).toBeCloseTo(1, 12)
    expect(readoutsAt(defaults, stops['One bounce'])[0]).toBe('0.8° S · 13.8° west')
    expect(beltState(defaults, stops['Mirror point']).latitude / DEG).toBeCloseTo(23.2, 1)
    expect(stops['Four bounces']).toBe(1)
  })
  it('says so when the drawn orbit and the invariant disagree about trapping near the loss cone', () => {
    // L = 2, 17°: outside the 16.33° cone, so the real particle mirrors (44.31°, above the 45° foot), but the drawn
    // helix at η = 0.05 touches the surface on its fourth bounce.
    const grazing = { shell: 2, pitch: 17, species: 0, gyro: 0.05 }
    expect(17 * DEG).toBeGreaterThan(lossConeAngle(2))
    expect(beltOrbit(grazing).end).toBe('lost')
    const late = readoutsAt(grazing, 1)
    expect(late[0]).toBe('drawn orbit absorbed at 44.7° N after 3.26 bounce periods; the real particle mirrors')
    expect(late[1]).toMatch(/^44\.31° \/ 44\.\d\d° to 44\.\d\d°$/)
    expect(late[3]).toBe('17.1 ms / 1.32 s / 2.80 min')
    expect(readoutsAt(grazing, 0.02)[0]).toMatch(/^\d+\.\d° N · \d+\.\d° west$/)
    // At the real particle's own gyroradius the same launch stays trapped.
    expect(integrateOrbit({ shell: 2, pitch: 17 * DEG, sign: 1, eta: 0.00925 }).end).toBe('runs')
    // L = 2.6, 10°: inside the 10.58° cone, yet the wide helix at η = 0.08 mirrors. The real particle is lost.
    const skimming = { shell: 2.6, pitch: 10, species: 0, gyro: 0.08 }
    expect(10 * DEG).toBeLessThan(lossConeAngle(2.6))
    expect(beltOrbit(skimming).end).toBe('runs')
    const skim = readoutsAt(skimming, 1)
    expect(skim[1]).toMatch(/\(below the surface\) \/ \d+\.\d\d° to \d+\.\d\d° \(drawn orbit only\)$/)
    expect(skim[3]).toMatch(/no bounce \/ no drift$/)
    // Every preset is free of the disagreement, so none of these qualifiers appears on entry.
    for (const preset of lesson.presets) for (const value of readoutsAt(preset.params, 1)) expect(value).not.toMatch(/drawn orbit/)
  })
  it('states the disagreement in the plate title as well', () => {
    const title = (params: Record<string, number>, fraction: number) => renderToStaticMarkup(React.createElement(lesson.diagram!, { params, fraction })).match(/aria-label="([^"]*)"/)?.[1] ?? ''
    expect(title(lesson.defaults, MIRROR_STOP)).toContain('The guiding centre is now at 23.2° N.')
    expect(title(lesson.presets[3].params, 1)).toContain('The guiding centre is absorbed at 44.8° N after 0.20 bounce periods.')
    expect(title({ shell: 2, pitch: 17, species: 0, gyro: 0.05 }, 1)).toContain('The drawn orbit, with its exaggerated gyroradius, was absorbed at 44.7° N, although the real particle mirrors above the surface.')
    expect(title({ shell: 2.6, pitch: 10, species: 0, gyro: 0.08 }, 1)).toContain('the drawn orbit, with its exaggerated gyroradius, still mirrors.')
  })
})

describe('radiation-belt stills', () => {
  it('declares two or three stills with at least one plate, inside the control ranges', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    expect(new Set(stills.map(still => still.name)).size).toBe(stills.length)
    for (const still of stills) {
      for (const [key, value] of Object.entries(still.params ?? {})) {
        const control = lesson.controls.find(item => item.key === key)
        expect(control).toBeDefined()
        expect(value).toBeGreaterThanOrEqual(control?.min ?? Infinity)
        expect(value).toBeLessThanOrEqual(control?.max ?? -Infinity)
      }
    }
  })
})
