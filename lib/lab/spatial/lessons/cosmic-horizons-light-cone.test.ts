import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CosmicHorizonsLightConeDiagram } from '../../../../components/lab/spatial/diagrams/cosmic-horizons-light-cone'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { horizonState } from '../models/cosmic-horizons-light-cone'
import type { SpatialParams } from '../types'
import { FRAME_CLIP_GLY, FRAME_SCALE, TIME_ORIGIN_Y, TIME_SCALE, driftText, lesson, stills, toWorld } from './cosmic-horizons-light-cone'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the parameter cube: oldest and youngest universes, nearest and farthest galaxy, both frames.
states.push(
  { omegaM: 0.15, h0: 60, redshift: 10, frame: 0 },
  { omegaM: 0.15, h0: 60, redshift: 0.2, frame: 1 },
  { omegaM: 1, h0: 80, redshift: 10, frame: 1 },
  { omegaM: 1, h0: 80, redshift: 0.2, frame: 0 },
  { omegaM: 0.995, h0: 73, redshift: 1.3, frame: 0 },
  { omegaM: 0.3, h0: 70, redshift: 1.5, frame: 1 },
)
const fractions = [0, 0.13, 0.25, 0.5, 0.75, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const colours = (params: SpatialParams, fraction: number) => {
  const frame = lesson.build(params, fraction * TAU)
  return [
    ...frame.lines.map(line => line.color),
    ...(frame.points ?? []).map(point => point.color),
    ...(frame.surfaces ?? []).map(surface => surface.color),
  ]
}

describe('cosmic horizons lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'cosmic-horizons-light-cone')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(study?.level).toBe('masters')
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(CosmicHorizonsLightConeDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('cosmic time')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation).toContain('radiation')
    expect(lesson.limitation).toContain('0.4% earlier')
  })

  it('keeps defaults and every preset inside the control ranges and on the control steps', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBe(lesson.controls[0])
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        expect(Number.isInteger(control.step)).toBe(true)
        for (const choice of control.choices) expect(Number.isInteger((choice.value - control.min) / control.step)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
  })

  it('builds finite geometry inside ±3 within object budgets for every state and timeline fraction', () => {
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
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 1.5))).toBe(JSON.stringify(lesson.build(lesson.defaults, 1.5)))
    const heavy = { omegaM: 0.315, h0: 67.4, redshift: 10, frame: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      lesson.build(heavy, 1 + i * 0.05)
      lesson.readouts(heavy, (1 + i * 0.05) / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the entry frame', () => {
    const start = lesson.inspectionStart ?? 0
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, start, 1]) {
        for (const colour of colours(params, fraction)) expect(legend.has(colour)).toBe(true)
      }
    }
    const used = new Set(colours(lesson.defaults, start))
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
    // Without a cosmological constant there is no event horizon to draw.
    expect(new Set(colours({ ...lesson.defaults, omegaM: 1 }, start)).has('#6366f1')).toBe(false)
  })

  it('maps space and time to a right-handed world frame with time up', () => {
    const origin = toWorld(0, 0, 0, 0)
    const ex = toWorld(1, 0, 0, 0).map((v, i) => v - origin[i])
    const ey = toWorld(0, 1, 0, 0).map((v, i) => v - origin[i])
    const ez = toWorld(0, 0, 1, 0).map((v, i) => v - origin[i])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(origin).toEqual([0, TIME_ORIGIN_Y, 0])
    expect(ey[0]).toBe(0)
    expect(ey[1]).toBeCloseTo(TIME_SCALE, 12)
    expect(ey[2]).toBe(0)
    expect(ex[0]).toBeCloseTo(FRAME_SCALE[0], 12)
    expect(toWorld(1, 0, 0, 1)[0]).toBeCloseTo(FRAME_SCALE[1], 12)
    for (const frame of [0, 1] as const) expect(FRAME_SCALE[frame] * FRAME_CLIP_GLY[frame]).toBeLessThanOrEqual(3)
  })

  it('draws the entry frame with the slice on the widest ring, where the cone meets the Hubble sphere', () => {
    const start = lesson.inspectionStart ?? 0
    const state = horizonState({ omegaM: 0.315, h0: 67.4, redshift: 3, frame: 0 }, start)
    const frame = lesson.build(lesson.defaults, start * TAU)
    const y = TIME_ORIGIN_Y + TIME_SCALE * state.summary.turn.tGyr
    const radius = FRAME_SCALE[0] * state.summary.turn.properGly
    const rings = frame.lines.filter(line => line.points.length > 40
      && line.points.every(point => Math.abs(point[1] - y) < 1e-9 && Math.abs(Math.hypot(point[0], point[2]) - radius) < 1e-6))
    // The static crossing ring plus the slice's cone ring and Hubble ring coincide here.
    expect(rings.map(ring => ring.color).sort()).toEqual(['#55e6d0', '#55e6d0', '#eff8ff'])
    // The highlighted galaxy's emission event lies on the cone, outside the Hubble sphere of its day.
    const emission = frame.points!.find(point => point.color === '#eff8ff' && point.size === 0.1)!
    expect(emission.position[0]).toBeCloseTo(FRAME_SCALE[0] * state.galaxy.emitGly, 9)
    expect(emission.position[1]).toBeCloseTo(TIME_ORIGIN_Y + TIME_SCALE * state.galaxy.tEmitGyr, 9)
    expect(state.galaxy.emitGly).toBeGreaterThan(state.galaxy.hubbleAtEmitGly)
    // Its light path climbs from that event to the apex and bulges out to the widest ring on the way.
    const path = frame.lines.find(line => line.color === '#eff8ff' && line.opacity === 1)!
    expect(path.points[0]).toEqual(emission.position)
    expect(path.points[path.points.length - 1][0]).toBeCloseTo(0, 12)
    expect(Math.max(...path.points.map(point => point[0]))).toBeCloseTo(radius, 6)
  })

  it('reports worked numbers on entry and responds to every control, preset and the timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('Age t₀ · Hubble radius c/H₀: 13.80 Gyr · 14.51 Gly')
    expect(entry).toContain('Particle horizon · event horizon, today: 47.01 Gly · 16.68 Gly')
    expect(entry).toContain('Cone’s widest radius · faster than light today beyond: 5.85 Gly at z = 1.59 · z = 1.48')
    expect(entry).toContain('Galaxy at z = 3.0 · light left at t = 2.14 Gyr: 5.30 Gly at 1.67 c then · 21.22 Gly at 1.46 c now')
    expect(entry).toContain('Slice t = 4.06 Gyr (z = 1.59) · cone · Hubble sphere, proper: 5.85 Gly · 5.85 Gly · light stands still (0.00 c)')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // The first slider at its maximum is Einstein-de Sitter.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxedText = text(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('9.67 Gyr · 14.51 Gly')
    expect(maxedText).toContain('29.01 Gly · none (Λ = 0)')
    expect(maxedText).toContain('4.30 Gly at z = 1.25 · z = 3.00')
    expect(maxedText).toContain('3.63 Gly at 2.00 c then · 14.51 Gly at 1.00 c now')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    expect(text({ omegaM: 1, h0: 67.4, redshift: 3, frame: 0 }, start)).toBe(maxedText)

    const between = text({ omegaM: 0.315, h0: 67.4, redshift: 1.5, frame: 0 }, start)
    expect(between).toContain('Galaxy at z = 1.5 · light left at t = 4.26 Gyr: 5.85 Gly at 0.95 c then · 14.62 Gly at 1.01 c now')

    const comoving = text({ omegaM: 0.315, h0: 67.4, redshift: 3, frame: 1 }, start)
    expect(comoving).toContain('cone · Hubble sphere, comoving: 15.15 Gly · 15.15 Gly · light stands still (0.00 c)')
    expect(text({ omegaM: 0.315, h0: 67.4, redshift: 3, frame: 1 }, 0)).toContain('comoving: 47.01 Gly · 0.00 Gly · light recedes without bound')

    // A larger Hubble constant shrinks every length and time in proportion and moves no redshift.
    const fast = text({ ...lesson.defaults, h0: 73 }, start)
    expect(fast).toContain('12.74 Gyr · 13.39 Gly')
    expect(fast).toContain('43.40 Gly · 15.40 Gly')
    expect(fast).toContain('5.40 Gly at z = 1.59 · z = 1.48')

    // Timeline: Big Bang, widest ring, today.
    expect(text(lesson.defaults, 0)).toContain('Slice t = 0.00 Gyr (z → ∞) · cone · Hubble sphere, proper: 0.00 Gly · 0.00 Gly · light recedes without bound')
    expect(text(lesson.defaults, 1)).toContain('Slice t = 13.80 Gyr (z = 0.00) · cone · Hubble sphere, proper: 0.00 Gly · 14.51 Gly · light approaches at 1.00 c')
    expect(text(lesson.defaults, 0.25)).toContain('light recedes at')
    expect(text(lesson.defaults, 0.75)).toContain('light approaches at')
    for (const key of ['omegaM', 'h0', 'redshift', 'frame']) {
      const control = lesson.controls.find(item => item.key === key)!
      const moved = { ...lesson.defaults, [key]: control.max }
      expect(JSON.stringify(lesson.build(moved, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
      expect(text(moved, start)).not.toBe(entry)
    }
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBe(5)
        expect(new Set(items.map(item => item.label)).size).toBe(5)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(`${item.label}${item.value}`).not.toMatch(/NaN|Infinity|undefined|null/)
        }
      }
    }
    expect(driftText(0.004)).toBe('light stands still (0.00 c)')
    expect(driftText(0.31)).toBe('light recedes at 0.31 c')
    expect(driftText(-0.42)).toBe('light approaches at 0.42 c')
  })

  it('renders a plate whose title states the measurements, with no NaN in any state, and valid stills', () => {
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

    for (const params of states) {
      for (const fraction of fractions) {
        const svg = renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(entrySvg).toContain('Ω_m = 0.315 and H₀ = 67.4 km/s/Mpc is 13.80 Gyr old')
    expect(entrySvg).toContain('Hubble radius 14.51 Gly, particle horizon 47.01 Gly and event horizon 16.68 Gly')
    expect(entrySvg).toContain('widest radius, 5.85 Gly, at z = 1.59 (t = 4.06 Gyr)')
    expect(entrySvg).toContain('galaxies beyond z = 1.48 recede faster than light today')
    expect(entrySvg).toContain('The galaxy at z = 3.0 sent its light from 5.30 Gly while receding at 1.67 c and is now 21.22 Gly away receding at 1.46 c')
    expect(entrySvg).toContain('the cone is 5.85 Gly and the Hubble sphere 5.85 Gly in proper distance')
    // On the widest ring the drift is zero to rounding: no signed −0.00.
    expect(entrySvg).toContain('in proper distance, and the incoming light stands still.')
    expect(entrySvg).not.toContain('0.00 c.')
    expect(renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params: lesson.defaults, fraction: 1 }))).toContain('changes its proper distance at −1.00 c.')
    expect(entrySvg).toContain('Widest 5.85 Gly at z 1.59')
    expect(entrySvg).toContain('v = c today at z 1.48')
    expect(entrySvg).toContain('proper distance')

    const edsSvg = renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params: { omegaM: 1, h0: 67.4, redshift: 3, frame: 0 }, fraction: 0.5 }))
    expect(edsSvg).toContain('particle horizon 29.01 Gly and no event horizon')
    expect(edsSvg).toContain('widest radius, 4.30 Gly, at z = 1.25')
    expect(edsSvg).toContain('v = c today at z 3.00')

    const comovingSvg = renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params: { omegaM: 0.315, h0: 67.4, redshift: 3, frame: 1 }, fraction: 0.5 }))
    expect(comovingSvg).toContain('comoving distance')
    expect(comovingSvg).toContain('the cone is 15.15 Gly and the Hubble sphere 15.15 Gly in comoving distance')

    const startSvg = renderToStaticMarkup(createElement(CosmicHorizonsLightConeDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(startSvg).toContain('The slice sits on the Big Bang')
  })
})
