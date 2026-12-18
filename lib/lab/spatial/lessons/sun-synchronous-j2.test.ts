import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SunSynchronousJ2Diagram } from '../../../../components/lab/spatial/diagrams/sun-synchronous-j2'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  DEG,
  DISPLAY_FLATTENING,
  R_EARTH,
  SUN_RATE_DEG_PER_DAY,
  integrateSecularRates,
  nodeRate,
  orbitShape,
  precessionState,
  sunPosition,
} from '../models/sun-synchronous-j2'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import {
  DIAL_RADIUS,
  DISPLAY_TURN,
  EARTH_WORLD_MAX,
  LOCAL_TIME_RADIUS,
  NODE_RADIUS,
  NORMAL_LENGTH,
  ORBIT_WORLD_MAX,
  PLANE_MARGIN,
  STAGE_LIMIT,
  START,
  asControls,
  formatClock,
  formatPeriod,
  lesson,
  stills,
  toWorld,
  worldScale,
} from './sun-synchronous-j2'

const TAU = 2 * Math.PI
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const ROSE = '#ff9ec4'
const SKY = '#38bdf8'
const WHITE = '#eff8ff'

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control box and awkward tilts: equatorial, exactly polar, the largest ellipse.
states.push(
  { perigeeAltitude: 200, inclination: 0, eccentricity: 0 },
  { perigeeAltitude: 200, inclination: 180, eccentricity: 0.75 },
  { perigeeAltitude: 6000, inclination: 0, eccentricity: 0.75 },
  { perigeeAltitude: 6000, inclination: 180, eccentricity: 0 },
  { perigeeAltitude: 6000, inclination: 63.4, eccentricity: 0.75 },
  { perigeeAltitude: 5975, inclination: 179.9, eccentricity: 0 },
  { perigeeAltitude: 800, inclination: 98.6, eccentricity: 0.05 },
  { perigeeAltitude: 500, inclination: 116.6, eccentricity: 0.4 },
)
const fractions = [0, 0.03, START, 0.25, 0.5, 0.62, 0.75, 0.999, 1]

const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]
const colours = (frame: SpatialFrame) => [
  ...frame.lines.map(line => line.color),
  ...(frame.points ?? []).map(point => point.color),
  ...(frame.surfaces ?? []).map(surface => surface.color),
]
/** Undo `toWorld`, to test drawn geometry against the model's own frame. */
const toModel = ([x, y, z]: Vec3): Vec3 => {
  const c = Math.cos(DISPLAY_TURN)
  const s = Math.sin(DISPLAY_TURN)
  return [x * c - z * s, -x * s - z * c, y]
}
const plate = (params: SpatialParams, fraction = START) =>
  renderToStaticMarkup(createElement(SunSynchronousJ2Diagram, { params, fraction }))

describe('Sun-synchronous J₂ lesson contract', () => {
  it('matches the collection entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'sun-synchronous-j2')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.blogSlug).toBe('earths-bulge-keeps-a-satellite-in-step-with-the-sun')
    expect(study!.level).toBe('university')
    expect(lesson.category).toBe('earth')
    expect(lesson.accent).toBe('#38bdf8')
    expect(lesson.diagram).toBe(SunSynchronousJ2Diagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
      // Stop labels are the day count the model reports at that fraction.
      expect(stop.label).toBe(`Day ${precessionState(asControls(lesson.defaults), stop.fraction).day.toFixed(0)}`)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toMatch(/^Animation timeline · one year/)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(100)
  })

  it('keeps defaults and every preset inside the control ranges and on the slider steps', () => {
    for (const control of lesson.controls) {
      expect(control.choices).toBeUndefined()
      for (const params of [lesson.defaults, ...presets]) {
        const value = params[control.key]
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
        const steps = (value - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    // First-slider contract: a range slider whose default is below its maximum, and dragging it
    // to the maximum on the entry frame changes both the readouts and the scene.
    const first = lesson.controls[0]
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, START * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, START * TAU)))
  })

  it('builds finite geometry inside the stage, within the object budgets, for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(300)
        let extent = 0
        for (const vertex of all) {
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(STAGE_LIMIT)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(index => Number.isInteger(index) && index >= 0 && index < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(1200)
      }
    }
  })

  it('is deterministic, scrubs visibly and is fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.4))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 5.2)))
    // Phases outside one cycle clamp to its ends.
    expect(JSON.stringify(lesson.build(lesson.defaults, -1))).toBe(JSON.stringify(lesson.build(lesson.defaults, 0)))
    expect(JSON.stringify(lesson.build(lesson.defaults, 9))).toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
    const heavy: SpatialParams = { perigeeAltitude: 500, inclination: 63.4, eccentricity: 0.741 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.2 + i * 0.28
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and shows every one of them on the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of [0, START, 0.5, 1]) {
        for (const colour of colours(lesson.build(params, fraction * TAU))) expect(legend.has(colour)).toBe(true)
      }
    }
    const used = new Set(colours(lesson.build(lesson.defaults, START * TAU)))
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('maps the model frame to a right-handed world with north up and east anticlockwise from above', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez).toEqual([0, 1, 0])
    // Top view puts world −Z up the screen: a quarter turn east from x must be a quarter turn
    // anticlockwise there, i.e. (screen right, screen up) rotates as (x, y) does.
    const screen = (v: Vec3): [number, number] => [v[0], -v[2]]
    const [ax, ay] = screen(ex)
    const [bx, by] = screen(ey)
    expect(ax * by - ay * bx).toBeCloseTo(1, 12)
    const round = toModel(toWorld([0.3, -1.2, 0.7]))
    expect(round[0]).toBeCloseTo(0.3, 12)
    expect(round[1]).toBeCloseTo(-1.2, 12)
    expect(round[2]).toBeCloseTo(0.7, 12)
  })

  it('draws Earth and orbit at one true scale, with the stated flattening', () => {
    for (const params of states) {
      const state = precessionState(asControls(params), START)
      const scale = worldScale(state.shape.apogeeRadius)
      expect(scale * R_EARTH).toBeLessThanOrEqual(EARTH_WORLD_MAX + 1e-12)
      expect(scale * state.shape.apogeeRadius).toBeLessThanOrEqual(ORBIT_WORLD_MAX + 1e-12)
      expect(scale * state.shape.apogeeRadius + PLANE_MARGIN).toBeLessThan(STAGE_LIMIT)
      const frame = lesson.build(params, START * TAU)

      // The orbit is the 121-point cyan curve: every point lies on the model conic in the model plane.
      const orbit = frame.lines.find(line => line.color === CYAN && line.points.length === 121)
      expect(orbit).toBeDefined()
      const radii = orbit!.points.map(point => Math.hypot(...point) / scale)
      expect(Math.min(...radii)).toBeCloseTo(state.shape.perigeeRadius, 6)
      expect(Math.max(...radii)).toBeCloseTo(state.shape.apogeeRadius, 6)
      const normal = [
        Math.sin(state.inclination) * Math.sin(state.node),
        -Math.sin(state.inclination) * Math.cos(state.node),
        Math.cos(state.inclination),
      ]
      for (const point of orbit!.points) {
        const model = toModel(point)
        expect(model[0] * normal[0] + model[1] * normal[1] + model[2] * normal[2]).toBeCloseTo(0, 9)
      }

      // The rose equator ring has Earth's equatorial radius; the spheroid's poles sit lower by f × 40.
      const equator = frame.lines.find(line => line.color === ROSE && line.points.length === 65)
      expect(equator).toBeDefined()
      for (const point of equator!.points) {
        expect(point[1]).toBeCloseTo(0, 12)
        expect(Math.hypot(point[0], point[2])).toBeCloseTo(scale * R_EARTH, 9)
      }
      const earth = frame.surfaces![0]
      const top = Math.max(...earth.vertices.map(vertex => vertex[1]))
      expect(top).toBeCloseTo(scale * R_EARTH * (1 - DISPLAY_FLATTENING), 9)
    }
    // Low orbits keep the Earth at full size; only large orbits shrink the scene.
    expect(worldScale(R_EARTH + 800) * R_EARTH).toBeCloseTo(EARTH_WORLD_MAX, 12)
    expect(worldScale(46234.89) * 46234.89).toBeCloseTo(ORBIT_WORLD_MAX, 12)
  })

  it('points the Sun, the node, the normal and the precession arrow where the model says', () => {
    for (const params of [...presets, { perigeeAltitude: 800, inclination: 98.6, eccentricity: 0.05 }]) {
      for (const fraction of [START, 0.5, 0.75]) {
        const state = precessionState(asControls(params), fraction)
        const frame = lesson.build(params, fraction * TAU)

        // Big amber dot: the mean Sun, just outside the dial at right ascension 2π × fraction.
        const sun = frame.points!.find(point => point.color === AMBER)!
        const sunModel = toModel(sun.position)
        expect(Math.hypot(...sun.position)).toBeCloseTo(DIAL_RADIUS + 0.2, 9)
        expect(sunModel[2]).toBeCloseTo(0, 12)
        expect(Math.atan2(sunModel[1], sunModel[0])).toBeCloseTo(Math.atan2(Math.sin(state.meanSun), Math.cos(state.meanSun)), 9)

        // Violet full line: the line of nodes, in the equatorial plane along Ω.
        const nodeLine = frame.lines.find(line => line.color === VIOLET && line.points.length === 2 && (line.opacity ?? 0) > 0.9)!
        const end = toModel(nodeLine.points[1])
        expect(Math.hypot(...end)).toBeCloseTo(NODE_RADIUS, 9)
        expect(end[2]).toBeCloseTo(0, 12)
        expect(Math.atan2(end[1], end[0])).toBeCloseTo(Math.atan2(Math.sin(state.node), Math.cos(state.node)), 9)

        // Violet dot: the ascending node, on the equator, on the orbit, on that line.
        const nodePoint = toModel(frame.points!.find(point => point.color === VIOLET)!.position)
        expect(nodePoint[2]).toBeCloseTo(0, 9)
        expect(nodePoint[0] * end[1] - nodePoint[1] * end[0]).toBeCloseTo(0, 9)
        expect(nodePoint[0] * end[0] + nodePoint[1] * end[1]).toBeGreaterThan(0)

        // Cyan arrow shaft from the centre: the orbit normal, tilted i from the pole.
        const shaft = frame.lines.find(line => line.color === CYAN && line.points.length === 2 && Math.hypot(...line.points[0]) === 0)!
        const tip = toModel(shaft.points[1])
        expect(Math.hypot(...tip)).toBeCloseTo(NORMAL_LENGTH, 9)
        expect(Math.acos(tip[2] / NORMAL_LENGTH)).toBeCloseTo(state.inclination, 9)
        expect(tip[0] * end[0] + tip[1] * end[1]).toBeCloseTo(0, 9)

        // Rose arrow at that tip: along +n̂ when the node advances east, −n̂ when it regresses.
        const rate = frame.lines.find(line => line.color === ROSE && line.points.length === 2)
        if (Math.abs(state.nodeRateDegPerDay) < 1e-9) {
          expect(rate).toBeUndefined()
        } else {
          const from = toModel(rate!.points[0])
          const to = toModel(rate!.points[1])
          for (let axis = 0; axis < 3; axis++) expect(from[axis]).toBeCloseTo(tip[axis], 9)
          const along = (to[0] - from[0]) * end[0] + (to[1] - from[1]) * end[1]
          expect(Math.sign(along)).toBe(Math.sign(state.nodeRateDegPerDay))
          expect(to[2]).toBeCloseTo(from[2], 12)
        }

        // Sky band: from the mean Sun to the node, 15° per hour away from noon.
        const band = frame.surfaces!.filter(surface => surface.color === SKY)
        expect(band).toHaveLength(2)
        const live = band[1].vertices.map(toModel)
        const first = Math.atan2(live[1][1], live[1][0])
        const last = Math.atan2(live[live.length - 1][1], live[live.length - 1][0])
        expect(Math.hypot(...live[1])).toBeCloseTo(LOCAL_TIME_RADIUS, 9)
        expect(Math.cos(first - state.meanSun)).toBeCloseTo(1, 9)
        expect(Math.cos(last - state.node)).toBeCloseTo(1, 9)
        expect(state.localTimeHours).toBeCloseTo((((12 + state.nodeFromSun / DEG / 15) % 24) + 24) % 24, 12)
      }
    }
  })

  it('shows perigee and the apsides only for an eccentric orbit, and travel arrows through the node', () => {
    const circular = lesson.build(lesson.defaults, START * TAU)
    expect(circular.points!.filter(point => point.color === WHITE)).toHaveLength(0)
    // White on a circular orbit is just the arrow of travel: shaft and head.
    expect(circular.lines.filter(line => line.color === WHITE)).toHaveLength(2)

    const params = { perigeeAltitude: 500, inclination: 63.4, eccentricity: 0.741 }
    const state = precessionState(asControls(params), 0.25)
    const scale = worldScale(state.shape.apogeeRadius)
    const molniya = lesson.build(params, 0.25 * TAU)
    const perigee = molniya.points!.find(point => point.color === WHITE)!
    expect(Math.hypot(...perigee.position) / scale).toBeCloseTo(state.shape.perigeeRadius, 6)
    // ω = 270°: perigee is the southernmost point of the orbit, apogee the northernmost.
    expect(toModel(perigee.position)[2] / scale).toBeCloseTo(-state.shape.perigeeRadius * Math.sin(state.inclination), 0)
    expect(molniya.lines.filter(line => line.color === WHITE)).toHaveLength(5)

    // Retrograde sun-synchronous orbits head north-west through the ascending node; prograde ones north-east.
    const heading = (frame: SpatialFrame, nodeAngle: number) => {
      const shaft = frame.lines.find(line => line.color === WHITE && line.points.length === 2)!
      const from = toModel(shaft.points[0])
      const to = toModel(shaft.points[1])
      const east = [-Math.sin(nodeAngle), Math.cos(nodeAngle)]
      return { north: to[2] - from[2], east: (to[0] - from[0]) * east[0] + (to[1] - from[1]) * east[1] }
    }
    const sunSync = heading(circular, precessionState(asControls(lesson.defaults), START).node)
    expect(sunSync.north).toBeGreaterThan(0)
    expect(sunSync.east).toBeLessThan(0)
    const stationParams = { perigeeAltitude: 420, inclination: 51.6, eccentricity: 0 }
    const station = heading(lesson.build(stationParams, START * TAU), precessionState(asControls(stationParams), START).node)
    expect(station.north).toBeGreaterThan(0)
    expect(station.east).toBeGreaterThan(0)
  })

  it('reports the worked numbers on entry and for every preset, agreeing with the model', () => {
    const entry = lesson.readouts(lesson.defaults, START)
    expect(entry.map(item => item.label)).toEqual([
      'Node rate dΩ/dt against the mean Sun',
      'Sun-synchronous inclination for this orbit',
      'Local solar time at the ascending node',
      'Perigee rate dω/dt and Kepler period',
    ])
    expect(entry.map(item => item.value)).toEqual([
      '+0.9853°/day vs +0.9856°/day',
      '98.603°',
      '13:30 on day 46 · −0.5 min/yr',
      '−2.9262°/day · 100.87 min',
    ])
    // With no fraction the readouts describe the entry frame.
    expect(lesson.readouts(lesson.defaults)).toEqual(entry)

    expect(lesson.readouts(presets[1], START).map(item => item.value)).toEqual([
      '−4.9510°/day vs +0.9856°/day',
      '97.103°',
      '19:26 on day 46 · −23.75 min/day',
      '+3.7029°/day · 92.97 min',
    ])
    expect(lesson.readouts(presets[2], START).map(item => item.value)).toEqual([
      '−0.1490°/day vs +0.9856°/day',
      'none: bulge turns it 0.3327°/day at most',
      '10:03 on day 46 · −4.54 min/day',
      '+0.0004°/day · 11.96 h',
    ])
    expect(lesson.readouts(presets[3], START).map(item => item.value)).toEqual([
      '+0.0000°/day vs +0.9856°/day',
      '98.603°',
      '10:30 on day 46 · −3.94 min/day',
      '−3.2945°/day · 100.87 min',
    ])
    // A quarter of a year on, the polar orbit has lost six hours and the sun-synchronous one none.
    expect(text(presets[3], 0.25)).toContain('07:30 on day 91')
    expect(text(presets[2], 0.25)).toContain('06:36 on day 91')
    expect(text(presets[1], 0.25)).toContain('01:22 on day 91')
    expect(text(lesson.defaults, 0.25)).toContain('13:30 on day 91')
    expect(text(lesson.defaults, 1)).toContain('13:29 on day 365')

    for (const params of states) {
      for (const fraction of fractions) {
        const state = precessionState(asControls(params), fraction)
        const items = lesson.readouts(params, fraction)
        expect(items).toHaveLength(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value).not.toMatch(/NaN|Infinity|undefined/)
          expect(item.value).not.toContain('-')
        }
        expect(Number(items[0].value.split('°')[0].replace('−', '-'))).toBeCloseTo(state.nodeRateDegPerDay, 4)
        expect(items[0].value).toContain(`+${SUN_RATE_DEG_PER_DAY.toFixed(4)}°/day`)
        if (state.sunSynchronousInclinationDeg === null) expect(items[1].value).toContain(state.strengthDegPerDay.toFixed(4))
        else expect(items[1].value).toBe(`${state.sunSynchronousInclinationDeg.toFixed(3)}°`)
        expect(items[2].value.startsWith(`${formatClock(state.localTimeHours)} on day ${state.day.toFixed(0)}`)).toBe(true)
        expect(Number(items[3].value.split('°')[0].replace('−', '-'))).toBeCloseTo(state.perigeeRateDegPerDay, 4)
        expect(items[3].value.endsWith(formatPeriod(state.shape.periodS))).toBe(true)
      }
    }
    expect(formatClock(23.9999)).toBe('00:00')
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(13.5)).toBe('13:30')
    expect(formatPeriod(6052.41)).toBe('100.87 min')
    expect(formatPeriod(43069.28)).toBe('11.96 h')
  })

  it('states only numbers the model produces in the legend, explanation and limitation', () => {
    const state = precessionState(asControls(lesson.defaults), START)
    expect(lesson.description).toContain('98.6°')
    expect(lesson.description).toContain('800 km')
    expect(lesson.description).toContain(`${SUN_RATE_DEG_PER_DAY.toFixed(4)}°`)
    // The slider value 98.6° turns the node at the rate the entry readout shows, not the Sun's.
    expect(lesson.description).toContain(`${state.nodeRateDegPerDay.toFixed(4)}°`)
    expect(state.nodeRateDegPerDay.toFixed(4)).not.toBe(SUN_RATE_DEG_PER_DAY.toFixed(4))
    expect(lesson.legend[0].label).toContain('×40')
    expect(DISPLAY_FLATTENING / (1 / 298.257223563)).toBeCloseTo(40, 10)
    expect(lesson.explanation).toContain('21.4 km')
    expect(lesson.explanation).toContain('exaggerated 40 times')
    expect(lesson.explanation).toContain(`${Math.round(state.orbitsPerYear).toLocaleString('en-AU')} times`)
    expect(lesson.explanation).toContain('5,214')

    const { a } = orbitShape(800, 0)
    const run = integrateSecularRates({ a, e: 0, inclination: state.sunSynchronousInclinationDeg! * DEG }, { orbits: 16, stepsPerOrbit: 720 })
    const mismatch = Math.abs(run.nodeRate / nodeRate(run.meanA, run.meanE, run.meanInclination) - 1) * 100
    expect(lesson.limitation).toContain(`${mismatch.toFixed(2)}%`)
    let ahead = -Infinity
    let behind = Infinity
    for (let day = 0; day <= 365.25; day += 0.25) {
      const eot = sunPosition(day).equationOfTimeMin
      ahead = Math.max(ahead, eot)
      behind = Math.min(behind, eot)
    }
    expect(lesson.limitation).toContain(`${ahead.toFixed(1)} min ahead`)
    expect(lesson.limitation).toContain(`${Math.abs(behind).toFixed(1)} min behind`)
  })

  it('renders a valid plate for every state, with the same numbers as the readouts', () => {
    for (const params of states) {
      for (const fraction of [0, START, 1]) {
        const svg = plate(params, fraction)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('63.43°')
        expect(svg).toContain('116.57°')
        expect(svg).toContain('5,974 km')
        expect(svg).toContain('+0.9856')
        const state = precessionState(asControls(params), fraction)
        const node = lesson.readouts(params, fraction)[0].value.split(' vs ')[0]
        const perigee = lesson.readouts(params, fraction)[3].value.split(' · ')[0]
        expect(svg).toContain(`Node ${node}`)
        expect(svg).toContain(`perigee ${perigee}`)
        if (state.sunSynchronousInclinationDeg === null) expect(svg).toContain('No sun-synchronous tilt')
        else expect(svg).toContain(`Sun-synchronous at ${state.sunSynchronousInclinationDeg.toFixed(3)}°`)
      }
    }

    const entry = plate(lesson.defaults)
    expect(entry).toContain('viewBox="0 0 320 278"')
    expect(entry).toContain('Orbit: 800 km perigee, e 0, i 98.6°')
    expect(entry).toContain('Node +0.9853°/day · perigee −2.9262°/day')
    expect(entry).toContain('Sun-synchronous at 98.603° · node time −0.5 min/yr')
    expect(entry).toContain('the node moves +0.9853°/day against the mean Sun&#x27;s +0.9856°/day')
    expect(entry).toContain('A 400 km circle needs 97.03°')
    expect(entry).toContain('no circular orbit above 5,974 km can be sun-synchronous')
    // The plate does not depend on the day: it graphs the laws, not the calendar.
    expect(plate(lesson.defaults, 0.9)).toBe(entry)

    const molniya = plate(presets[2])
    expect(molniya).toContain('Orbit: 500 km perigee, e 0.741, i 63.4°')
    expect(molniya).toContain('Node −0.1490°/day · perigee +0.0004°/day')
    expect(molniya).toContain('No sun-synchronous tilt: at most 0.3327°/day')
    expect(plate(presets[1])).toContain('node time −23.75 min/day')
    expect(plate(presets[3])).toContain('Node +0.0000°/day · perigee −3.2945°/day')
  })

  it('exports three stills, two scenes and one plate, named for what they show', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      const params = { ...lesson.defaults, ...still.params }
      for (const control of lesson.controls) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
      }
    }
    expect(stills[0]).toMatchObject({ name: 'node-keeps-pace-with-sun', kind: 'scene', fraction: START })
    expect(stills[0].params).toBeUndefined()
  })
})
