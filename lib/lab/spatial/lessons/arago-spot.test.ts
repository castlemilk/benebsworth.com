import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AragoSpotDiagram } from '../../../../components/lab/spatial/diagrams/arago-spot'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { APERTURE, DISC, aragoState, fresnelNumber, zoneRadiusMm } from '../models/arago-spot'
import type { SpatialParams } from '../types'
import { INTENSITY_HEIGHT, MM_TO_WORLD, OBSTACLE_Y, STAGE_RADIUS, lesson, screenY, stills } from './arago-spot'

const TAU = 2 * Math.PI
const CYAN = '#55e6d0'
const ROSE = '#ff6b9d'
const VIOLET = '#b16cea'
const GOLD = '#ffd166'
const AMBER = '#ff9f43'
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Corners of the control ranges: largest and smallest Fresnel number, tallest relief, nearest screen.
  { radius: 1.5, distance: 0.3, wavelength: 400, obstacle: DISC },
  { radius: 1.5, distance: 0.3, wavelength: 400, obstacle: APERTURE },
  { radius: 0.5, distance: 3, wavelength: 700, obstacle: DISC },
  { radius: 0.5, distance: 3, wavelength: 700, obstacle: APERTURE },
  { radius: 1, distance: 0.32, wavelength: 633, obstacle: APERTURE },
  { radius: 1.5, distance: 3, wavelength: 700, obstacle: APERTURE },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.126, 1 / 3, 0.5, 2 / 3, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const verticesOf = (params: SpatialParams, fraction: number) => {
  const frame = lesson.build(params, fraction * TAU)
  return [
    ...frame.lines.flatMap(line => line.points),
    ...(frame.points ?? []).map(point => point.position),
    ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
  ]
}

describe('Arago spot lesson contract', () => {
  it('matches the study specification and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'arago-spot')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(study!.level).toBe('university')
    expect(lesson.slug).toBe('arago-spot')
    expect(lesson.blogSlug).toBe('a-round-shadow-has-a-bright-centre')
    expect(lesson.title).toBe('The Arago spot')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(AragoSpotDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('detector')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and every preset inside control ranges, on whole steps, with a live first slider', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        // Every value sits on the control's step grid.
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        expect(control.step).toBe(1)
        for (const choice of control.choices) expect(Number.isInteger(choice.value)).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())

    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(lesson.controls[0]).toBe(firstSlider)
    expect(firstSlider?.key).toBe('radius')
    const start = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)
    const maxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    expect(readoutText(maxParams, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(maxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
  })

  it('builds finite geometry inside ±3 within object budgets across every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = verticesOf(params, fraction)
        expect(vertices.length).toBeGreaterThan(100)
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

  it('never lets the intensity relief reach the obstacle plane, and keeps the screen below it', () => {
    for (const params of states) {
      const yS = screenY(params.distance)
      expect(yS).toBeLessThan(OBSTACLE_Y - 2.8)
      expect(yS).toBeGreaterThanOrEqual(-2.5 - 1e-12)
      const frame = lesson.build(params, 0)
      const relief = (frame.surfaces ?? []).find(surface => surface.color === GOLD)
      expect(relief).toBeDefined()
      const top = Math.max(...relief!.vertices.map(vertex => vertex[1]))
      expect(top).toBeLessThan(OBSTACLE_Y)
      expect(Math.min(...relief!.vertices.map(vertex => vertex[1]))).toBeGreaterThanOrEqual(yS - 1e-9)
    }
    expect(screenY(0.3)).toBeCloseTo(-0.6, 12)
    expect(screenY(3)).toBeCloseTo(-2.5, 12)
  })

  it('is deterministic and scrubs the timeline in well under 8 ms per frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { radius: 1.5, distance: 0.3, wavelength: 400, obstacle: DISC }
    lesson.build(heavy, 1)
    // The machine is shared, so judge the quickest frame of many rather than a noisy average: a
    // frame that is slow by construction is slow every time, and one that is merely pre-empted is not.
    let best = Infinity
    for (let i = 0; i < 125; i++) {
      const f = (i % 25) / 24
      const started = performance.now()
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
      best = Math.min(best, performance.now() - started)
    }
    expect(best).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.126, 1]) {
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
    expect(lesson.legend.some(entry => entry.color === lesson.accent)).toBe(true)
  })

  it('draws what the model computes: rim, zones, the spike at I₀ and rim wavelets in step', () => {
    const entry = lesson.build(lesson.defaults, 0)
    const state = aragoState({ radius: 1, distance: 0.79, wavelength: 633, obstacle: DISC }, 0)
    const yS = screenY(0.79)

    // The obstacle rim and its geometric shadow are circles of radius a at both planes.
    const rims = entry.lines.filter(line => line.color === VIOLET && line.points.length > 40)
    expect(rims).toHaveLength(2)
    for (const rim of rims) {
      for (const [x, , z] of rim.points) expect(Math.hypot(x, z)).toBeCloseTo(MM_TO_WORLD * 1, 12)
    }
    expect(rims.map(rim => rim.points[0][1]).sort((p, q) => p - q)).toEqual([yS, OBSTACLE_Y])

    // The detector reads I/I₀ = 1 at the centre of the shadow: its marker sits on the I₀ level.
    const reading = (entry.points ?? []).filter(point => point.color === AMBER).map(point => point.position)
    expect(reading).toHaveLength(2)
    expect(Math.max(...reading.map(position => position[1]))).toBeCloseTo(yS + INTENSITY_HEIGHT * state.probeIntensity, 12)
    expect(Math.max(...reading.map(position => position[1]))).toBeCloseTo(yS + INTENSITY_HEIGHT, 12)
    for (const position of reading) expect(Math.hypot(position[0], position[2])).toBe(0)

    // All 24 rim wavelets reach the axis in step; at the first dark ring they split 12 to 12.
    const rays = (frame: ReturnType<typeof lesson.build>) =>
      frame.lines.filter(line => line.points.length === 2 && line.points[0][1] === OBSTACLE_Y && Math.abs(Math.hypot(line.points[0][0], line.points[0][2]) - MM_TO_WORLD) < 1e-9 && line.points[1][1] === yS && (line.color === CYAN || line.color === ROSE))
    expect(rays(entry)).toHaveLength(24)
    expect(rays(entry).every(line => line.color === CYAN)).toBe(true)
    const darkRing = lesson.build(lesson.defaults, (state.ring.u / 1.5) * TAU)
    expect(rays(darkRing).filter(line => line.color === CYAN)).toHaveLength(12)
    expect(rays(darkRing).filter(line => line.color === ROSE)).toHaveLength(12)
    // The colour rule is a quarter cycle either side of the rim's mean phase, as the legend says:
    // at half a radius out (2πNu = 6.28) count the wavelets with |phase| < π/2 independently.
    const halfway = lesson.build(lesson.defaults, TAU / 3)
    const x = 2 * Math.PI * state.N * 0.5
    const within = Array.from({ length: 24 }, (_, j) => Math.cos(x * Math.cos((TAU * (j + 0.5)) / 24))).filter(c => c >= 0).length
    expect(rays(halfway).filter(line => line.color === CYAN)).toHaveLength(within)
    expect(lesson.legend.find(entry => entry.color === CYAN)?.label).toContain('quarter cycle')

    // Exposed Fresnel zones start at the rim: with N = 2 the first one drawn is zone 3, an odd zone.
    const zoneRings = entry.lines.filter(line => (line.color === CYAN || line.color === ROSE) && line.points.length > 30)
    const radii = zoneRings.map(line => Math.hypot(line.points[0][0], line.points[0][2]))
    expect(radii[0]).toBeCloseTo(zoneRadiusMm(3, 0.79, 633) * MM_TO_WORLD, 12)
    expect(zoneRings[0].color).toBe(CYAN)
    expect(zoneRings[1].color).toBe(ROSE)
    for (const radius of radii) {
      expect(radius).toBeGreaterThan(MM_TO_WORLD)
      expect(radius).toBeLessThan(STAGE_RADIUS)
    }

    // Behind the hole at N = 2 exactly two zones are exposed, one of each sign.
    const hole = lesson.build({ ...lesson.defaults, obstacle: APERTURE }, 0)
    const zoneSurfaces = (hole.surfaces ?? []).filter(surface => surface.color === CYAN || surface.color === ROSE)
    expect(zoneSurfaces).toHaveLength(2)
    for (const surface of zoneSurfaces) {
      const outer = Math.max(...surface.vertices.map(vertex => Math.hypot(vertex[0], vertex[2])))
      expect(outer).toBeLessThanOrEqual(MM_TO_WORLD + 1e-9)
      expect(surface.indices.length).toBe(24 * 6)
    }
    expect(fresnelNumber(1, 0.79, 633).toFixed(3)).toBe('2.000')
  })

  it('reports exact worked numbers on entry and responds to controls, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('Fresnel number N = a²/(λb): 2.000 (first zone radius √(λb) = 0.707 mm)')
    expect(entry).toContain('Intensity on the axis, I/I₀: 1.000 behind the disc, 0.000 behind the matching hole')
    expect(entry).toContain('First ring off the axis: dark ring at 189 µm (0.383 λb/a gives 191 µm)')
    expect(entry).toContain('Detector on the timeline: r = 0 µm (0.00 a), I/I₀ = 1.000, in geometric shadow')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Preset 2: the hole of the same size at the same N has a dark centre.
    const holeDark = readoutText({ ...lesson.defaults, ...lesson.presets[1].params }, start)
    expect(holeDark).toContain('0.000 behind the hole, 1.000 behind the matching disc')
    expect(holeDark).toContain('bright ring at 305 µm, 1.936 I₀')
    expect(holeDark).toContain('I/I₀ = 0.000, geometrically lit')

    // Preset 3: one exposed zone, four times the unobstructed intensity.
    const holeBright = readoutText({ ...lesson.defaults, ...lesson.presets[2].params }, start)
    expect(holeBright).toContain('1.000 (first zone radius √(λb) = 1.000 mm)')
    expect(holeBright).toContain('4.000 behind the hole, 1.000 behind the matching disc')
    expect(holeBright).toContain('dark ring at 573 µm, 0.710 I₀')

    // Preset 4: a larger disc closer in, a narrower spot.
    const bearing = readoutText({ ...lesson.defaults, ...lesson.presets[3].params }, start)
    expect(bearing).toContain('7.109 (first zone radius √(λb) = 0.563 mm)')
    expect(bearing).toContain('1.000 behind the disc, 3.884 behind the matching hole')
    expect(bearing).toContain('dark ring at 81 µm (0.383 λb/a gives 81 µm)')

    // End of the first slider.
    const wide = readoutText({ ...lesson.defaults, radius: 1.5 }, start)
    expect(wide).toContain('4.499 (first zone radius √(λb) = 0.707 mm)')
    expect(wide).toContain('1.000 behind the disc, 1.996 behind the matching hole')
    expect(wide).toContain('dark ring at 127 µm (0.383 λb/a gives 128 µm)')

    // Timeline: the detector leaves the spot, crosses the geometric edge and reaches the lit side.
    expect(readoutText(lesson.defaults, 1 / 3)).toContain('r = 500 µm (0.50 a), I/I₀ = 0.105, in geometric shadow')
    expect(readoutText(lesson.defaults, 2 / 3)).toContain('r = 1.00 mm (1.00 a), I/I₀ = 0.335, on the geometric edge')
    expect(readoutText(lesson.defaults, 1)).toContain('r = 1.50 mm (1.50 a), I/I₀ = 1.236, geometrically lit')
    expect(readoutText({ ...lesson.defaults, obstacle: APERTURE }, 1)).toContain('I/I₀ = 0.025, in geometric shadow')
    expect(JSON.stringify(lesson.build(lesson.defaults, TAU / 3))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        const state = aragoState({ radius: params.radius, distance: params.distance, wavelength: params.wavelength, obstacle: params.obstacle }, fraction)
        // Readouts carry the model's numbers, digit for digit.
        expect(items[0].value).toContain(state.N.toFixed(3))
        expect(items[1].value).toContain(state.apertureAxis.toFixed(3))
        expect(items[3].value).toContain(`I/I₀ = ${state.probeIntensity.toFixed(3)}`)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
        }
      }
    }
  })

  it('renders an accessible plate for every state and lists three valid stills', () => {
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

    for (const params of states) {
      for (const fraction of [0, 0.126, 2 / 3, 1]) {
        const svg = renderToStaticMarkup(createElement(AragoSpotDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
        expect(svg).toContain('viewBox="0 0 320 278"')
      }
    }

    const defaultSvg = renderToStaticMarkup(createElement(AragoSpotDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(defaultSvg).toContain('With an opaque disc of radius 1.00 mm, a screen 0.79 m behind it and light of 633 nm, the Fresnel number is N = 2.000')
    expect(defaultSvg).toContain('the on-axis intensity is 1.000 I₀ behind the disc and 0.000 I₀ behind the matching hole')
    expect(defaultSvg).toContain('the first dark ring sits at 189 µm (J₀ estimate 191 µm)')
    expect(defaultSvg).toContain('the detector at r = 0 µm reads 1.000 I₀')
    expect(defaultSvg).toContain('A lit centre in the shadow')
    expect(defaultSvg).toContain('dark ring 189 µm · J₀² gives 191 µm')

    const holeSvg = renderToStaticMarkup(
      createElement(AragoSpotDiagram, { params: { ...lesson.defaults, ...lesson.presets[2].params }, fraction: 0 }),
    )
    expect(holeSvg).toContain('With a hole of radius 1.00 mm, a screen 1.58 m behind it')
    expect(holeSvg).toContain('N = 1.000')
    expect(holeSvg).toContain('the on-axis intensity is 4.000 I₀ behind the hole and 1.000 I₀ behind the matching disc')
    expect(holeSvg).not.toContain('matching hole')
    expect(holeSvg).toContain('the first dark ring sits at 573 µm with 0.710 I₀')
    expect(holeSvg).toContain('A hole swings from 0 to 4')
  })
})
