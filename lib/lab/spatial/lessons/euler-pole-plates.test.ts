import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EulerPolePlatesDiagram } from '../../../../components/lab/spatial/diagrams/euler-pole-plates'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  DEG,
  PAIRS,
  pairPole,
  plateState,
  relativeOmega,
  rotateAbout,
  siteStates,
  unit,
  unitVector,
} from '../models/euler-pole-plates'
import type { SpatialParams, Vec3 } from '../types'
import { asControls, lesson, polePoint, stills, toWorld, vectorToWorld } from './euler-pole-plates'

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
// The heaviest and widest frames: fastest pair at the largest rate, probe at each end.
states.push({ probe: 175, rateScale: 1.5, pair: 2 }, { probe: 5, rateScale: 1.5, pair: 2 }, { probe: 90, rateScale: 0.5, pair: 1 })
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.85, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plateSvg = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(EulerPolePlatesDiagram, { params, fraction })).replace(/<!-- -->/g, '')
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('Euler pole lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'euler-pole-plates')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('every-tectonic-plate-turns-about-a-pole')
    expect(lesson.diagram).toBe(EulerPolePlatesDiagram)
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBeCloseTo(2 / 3, 12)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('30 Myr')
    expect(lesson.legend.length).toBe(7)
  })

  it('keeps defaults and every preset inside the control ranges and satisfies the first-slider E2E contract', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
        // Every value sits on the slider's own step grid.
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(lesson.controls.find(control => control.choices)?.choices?.length).toBe(PAIRS.length)

    // Critical E2E contract: first non-choice control is a range slider, default < max,
    // and moving it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe(lesson.controls[0].key)
    const start = lesson.inspectionStart ?? 0
    const defaultVal = lesson.defaults[firstRange!.key]
    expect(defaultVal).toBeLessThan(firstRange!.max)
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    expect(readoutText(atMax, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('builds finite geometry inside ±3.15 within the object budgets, for every state and frame', () => {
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy: SpatialParams = { probe: 90, rateScale: 1.5, pair: 2 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.2 + i * 0.28
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to every preset, control and timeline stop', () => {
    const start = lesson.inspectionStart ?? 0
    expect(lesson.readouts(lesson.defaults, start).map(item => `${item.label}: ${item.value}`)).toEqual([
      'NUVEL-1A pole and rate: North America relative to Pacific: 48.7°N 78.2°W · 0.7486°/Myr',
      'Probe speed v = ωR sin δ: 45.7 mm/yr at δ = 33.3° (arm 3498 km)',
      'Probe today: position and heading: 36.0°N 120.6°W · S35.8°E',
      'Turn and travel at this rate: 20.0 Myr · 14.97° · 914 km',
    ])
    // The default call (no fraction) is the entry frame.
    expect(lesson.readouts(lesson.defaults).map(item => item.value)).toEqual(lesson.readouts(lesson.defaults, start).map(item => item.value))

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
          expect(item.value).not.toContain('undefined')
        }
      }
    }

    // Timeline stops.
    expect(readoutText(lesson.defaults, 0)).toContain('0.0 Myr · 0.00° · 0 km')
    expect(readoutText(lesson.defaults, 1 / 3)).toContain('10.0 Myr · 7.49° · 457 km')
    expect(readoutText(lesson.defaults, 1)).toContain('30.0 Myr · 22.46° · 1371 km')

    // Presets: each label carries the speed the readout reports.
    const values = lesson.presets.map(preset => lesson.readouts({ ...lesson.defaults, ...preset.params }, start).map(item => item.value))
    expect(values[0]).toEqual(lesson.readouts(lesson.defaults, start).map(item => item.value))
    expect(values[1]).toEqual([
      '62.4°N 135.8°E · 0.2137°/Myr',
      '12.1 mm/yr at δ = 30.7° (arm 3253 km)',
      '85.0°N 11.0°E · S41.9°E',
      '20.0 Myr · 4.27° · 243 km',
    ])
    expect(values[2]).toEqual([
      '62.4°N 135.8°E · 0.2137°/Myr',
      '23.1 mm/yr at δ = 76.9° (arm 6205 km)',
      '40.0°N 29.6°W · S83.1°E',
      '20.0 Myr · 4.27° · 463 km',
    ])
    expect(values[3]).toEqual([
      '55.6°N 90.1°W · 1.3599°/Myr',
      '148.0 mm/yr at δ = 78.2° (arm 6236 km)',
      '20.0°S 113.7°W · S76.6°E',
      '20.0 Myr · 27.20° · 2960 km',
    ])
    lesson.presets.forEach((preset, index) => {
      const speed = /\(([\d.]+) mm\/yr\)/.exec(preset.label)?.[1]
      expect(speed).toBeDefined()
      expect(values[index][1].startsWith(`${speed} mm/yr`)).toBe(true)
    })

    // Rate slider: the 1990 calibration (NUVEL-1) and the rate that matches the GPS speed.
    expect(readoutText({ probe: 33.3, rateScale: 1.046, pair: 0 }, start)).toContain('0.7486 × 1.046 = 0.7831°/Myr')
    expect(readoutText({ probe: 33.3, rateScale: 1.046, pair: 0 }, start)).toContain('47.8 mm/yr')
    expect(readoutText({ probe: 33.3, rateScale: 1.081, pair: 0 }, start)).toContain('49.4 mm/yr')
    // The probe at 90° reads the pair's fastest speed; 5° and 175° read the same speed.
    expect(readoutText({ probe: 90, rateScale: 1, pair: 0 }, start)).toContain('83.2 mm/yr at δ = 90.0° (arm 6371 km)')
    expect(lesson.readouts({ probe: 5, rateScale: 1, pair: 0 }, start)[1].value.split(' at ')[0])
      .toBe(lesson.readouts({ probe: 175, rateScale: 1, pair: 0 }, start)[1].value.split(' at ')[0])

    // Timeline scrubbing visibly changes the 3D scene.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.4))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 5.2)))
    // So does every control.
    for (const control of lesson.controls) {
      const changed = { ...lesson.defaults, [control.key]: control.max }
      expect(JSON.stringify(lesson.build(changed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    }
  })

  it('maps geography into the scene by a proper rotation, with the pole up and the plate turning anticlockwise', () => {
    for (let pairIndex = 0; pairIndex < PAIRS.length; pairIndex++) {
      const [ex, ey, ez] = [
        vectorToWorld(pairIndex, [1, 0, 0], 1),
        vectorToWorld(pairIndex, [0, 1, 0], 1),
        vectorToWorld(pairIndex, [0, 0, 1], 1),
      ]
      const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
        - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
        + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
      expect(det).toBeCloseTo(1, 12)
      for (const e of [ex, ey, ez]) expect(Math.hypot(...e)).toBeCloseTo(1, 12)

      // The Euler pole is the top of the globe.
      const pole = pairPole(PAIRS[pairIndex])
      const top = toWorld(pairIndex, pole.lat, pole.lon)
      expect(top[0]).toBeCloseTo(0, 10)
      expect(top[1]).toBeCloseTo(2.2, 10)
      expect(top[2]).toBeCloseTo(0, 10)

      // The geographic and pole-frame routes to a site agree.
      for (const site of siteStates(PAIRS[pairIndex])) {
        expect(distance(toWorld(pairIndex, site.lat, site.lon), polePoint(site.delta, site.psi))).toBeLessThan(1e-9)
      }

      // A positive rotation about the geographic Euler vector is a positive (right-hand) rotation
      // about world +Y, which the Top camera shows as anticlockwise.
      const axis = unit(relativeOmega(PAIRS[pairIndex].moving, PAIRS[pairIndex].fixed))
      const start = unitVector(12, -140)
      const before = vectorToWorld(pairIndex, start, 1)
      const after = vectorToWorld(pairIndex, rotateAbout(start, axis, 10 * DEG), 1)
      const c = Math.cos(10 * DEG)
      const s = Math.sin(10 * DEG)
      expect(after[0]).toBeCloseTo(before[0] * c + before[2] * s, 10)
      expect(after[1]).toBeCloseTo(before[1], 10)
      expect(after[2]).toBeCloseTo(-before[0] * s + before[2] * c, 10)
    }
  })

  it('draws the probe where the model puts it, on its small circle and on the plate', () => {
    for (const params of states) {
      for (const fraction of [0, 2 / 3, 1]) {
        const state = plateState(asControls(params), fraction)
        const frame = lesson.build(params, fraction * TAU)
        const probe = (frame.points ?? []).filter(point => point.color === '#eff8ff').reduce((a, b) => ((b.size ?? 0) > (a.size ?? 0) ? b : a))
        expect(distance(probe.position, toWorld(state.pairIndex, state.lat, state.lon, 2.2 * 1.004))).toBeLessThan(1e-9)
        // Height above the centre is R cos δ and distance from the axis is R sin δ.
        expect(probe.position[1]).toBeCloseTo(2.2 * 1.004 * Math.cos(state.delta * DEG), 10)
        expect(Math.hypot(probe.position[0], probe.position[2])).toBeCloseTo(2.2 * 1.004 * Math.sin(state.delta * DEG), 10)
      }
    }
    // Three real sites, each a rose dot at its true position.
    const frame = lesson.build(lesson.defaults, 0)
    const dots = (frame.points ?? []).filter(point => point.color === '#ff9ec4')
    expect(dots).toHaveLength(3)
    siteStates(PAIRS[0]).forEach((site, index) => {
      expect(distance(dots[index].position, toWorld(0, site.lat, site.lon, 2.2 * 1.004))).toBeLessThan(1e-9)
    })
    // No violet sea floor before any motion; one violet surface afterwards.
    expect((frame.surfaces ?? []).filter(surface => surface.color === '#b59aff')).toHaveLength(0)
    expect((lesson.build(lesson.defaults, TAU).surfaces ?? []).filter(surface => surface.color === '#b59aff')).toHaveLength(1)
  })

  it('renders a valid plate SVG with exact measured values and valid stills metadata', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
    }

    for (const params of states) {
      for (const fraction of [0, 2 / 3, 1]) {
        const svg = plateSvg(params, fraction)
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).not.toContain('undefined')
        expect(svg).toContain('role="img"')
        expect(svg).toContain('Sine law and circuit closure')
      }
    }

    const entry = plateSvg(lesson.defaults, 2 / 3)
    expect(entry).toContain('probe δ = 33.3° · 45.7 mm/yr')
    expect(entry).toContain('San Andreas · δ 33.3° · 45.7 mm/yr')
    // The San Andreas value is a GPS plate-motion estimate, not a slip measurement on the fault.
    expect(entry).toContain('GPS 49.4 ± 0.3')
    expect(entry).not.toContain('measured 49.4')
    expect(entry).toContain('against a GPS plate-motion estimate of 49.4 ± 0.3 mm/yr')
    expect(entry).toContain('Queen Charlotte · δ 33.9° · 46.4 mm/yr')
    expect(entry).toContain('Gulf of California · δ 34.7° · 47.4 mm/yr')
    expect(entry).toContain('Mendocino triple junction, mm/yr')
    expect(entry).toContain('N America / Pacific 46.0 S30.1°E')
    expect(entry).toContain('Pacific / Juan de Fuca 55.5 N65.9°W')
    expect(entry).toContain('Juan de Fuca / N America 32.5 N58.2°E')
    expect(entry).toContain('Sum of the three: 0.0 mm/yr, circuit closes')
    expect(entry).toContain('North America relative to Pacific, NUVEL-1A pole 48.7°N 78.2°W at 0.7486°/Myr')
    expect(entry).toContain('lever arm of 3498 km')

    const atlantic = plateSvg({ probe: 76.9, rateScale: 1, pair: 1 }, 2 / 3)
    expect(atlantic).toContain('probe δ = 76.9° · 23.1 mm/yr')
    expect(atlantic).toContain('Gakkel Ridge · δ 30.7° · 12.1 mm/yr')
    expect(atlantic).toContain('Iceland · δ 50.3° · 18.3 mm/yr')
    expect(atlantic).toContain('Atlantic 40°N · δ 76.9° · 23.1 mm/yr')
    expect(atlantic).toContain('measured 22.9 ± 0.1')
    expect(atlantic).toContain('against a measured 22.9 ± 0.1 mm/yr')
    expect(atlantic).toContain('Eurasia / N America 23.2 S83.2°E')
    expect(atlantic).toContain('N America / Africa 19.4 N75.8°W')
    expect(atlantic).toContain('Africa / Eurasia 4.7 S64.4°W')
    expect(atlantic).toContain('90° from the pole the speed is 23.8 mm/yr')
    expect(entry).toContain('90° from the pole the speed is 83.2 mm/yr')

    const rise = plateSvg({ probe: 78.2, rateScale: 1, pair: 2 }, 1)
    expect(rise).toContain('probe δ = 78.2° · 148.0 mm/yr')
    expect(rise).toContain('measured 120 ± 3')
    expect(rise).toContain('Galápagos triple junction, mm/yr')

    // Rescaling one rate opens the circuit and draws the published curve for comparison.
    const scaled = plateSvg({ probe: 33.3, rateScale: 1.046, pair: 0 }, 2 / 3)
    expect(scaled).toContain('probe δ = 33.3° · 47.8 mm/yr')
    expect(scaled).toContain('Sum of the three: 2.1 mm/yr, circuit open')
    expect(scaled).toContain('0.7486 × 1.046 = 0.7831°/Myr')
    expect(scaled).toContain('stroke-dasharray="3 2.5"')
    expect(entry).not.toContain('stroke-dasharray="3 2.5"')
    const wide = plateSvg({ probe: 78.2, rateScale: 1.114, pair: 2 }, 2 / 3)
    expect(wide).toContain('Sum of the three: 14.0 mm/yr, circuit open')
  })
})
