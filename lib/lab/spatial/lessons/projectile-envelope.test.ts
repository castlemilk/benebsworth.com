import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProjectileEnvelopeDiagram } from '../../../../components/lab/spatial/diagrams/projectile-envelope'
import {
  DEG, GRAVITY, envelopeHeight, fixed, flightTime, optimalLaunchAngle, pointAtTime,
  projectileState, rangeAtAngle, touchTime,
} from '../models/projectile-envelope'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './projectile-envelope'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { theta: 5, height: 0, speed: 10, drag: 0 },
  { theta: 85, height: 40, speed: 30, drag: 0 },
  { theta: 5, height: 40, speed: 30, drag: 0.3 },
  { theta: 85, height: 0, speed: 10, drag: 0.3 },
  { theta: 45, height: 15, speed: 20, drag: 0 },
  { theta: 45, height: 0, speed: 20, drag: 0.2 },
)

const fractions = [0, 0.2, 0.36, 0.5, START, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Projectile safety parabola physics model', () => {
  it('reproduces exact closed-form vacuum kinematics, Torricelli envelope, and optimal angle', () => {
    // Cliff default: v0 = 20 m/s, h = 15 m, g = 9.81 m/s^2, k = 0.
    const v0 = 20
    const h = 15
    const expectedOptDeg = Math.asin(1 / Math.sqrt(2 + (2 * GRAVITY * h) / (v0 * v0))) * (180 / Math.PI)
    const expectedRmax = ((v0 * v0) / GRAVITY) * Math.sqrt(1 + (2 * GRAVITY * h) / (v0 * v0))
    expect(optimalLaunchAngle(v0, h, 0)).toBeCloseTo(expectedOptDeg, 10)
    expect(expectedOptDeg).toBeCloseTo(37.1994, 4)
    expect(rangeAtAngle(v0, h, expectedOptDeg, 0)).toBeCloseTo(expectedRmax, 10)
    expect(expectedRmax).toBeCloseTo(53.7198, 4)

    // Flat ground: h = 0 -> θ* = 45°, R_max = v0^2 / g.
    expect(optimalLaunchAngle(v0, 0, 0)).toBeCloseTo(45, 10)
    expect(rangeAtAngle(v0, 0, 45, 0)).toBeCloseTo((v0 * v0) / GRAVITY, 10)
    expect(rangeAtAngle(v0, 0, 45, 0)).toBeCloseTo(40.7747, 4)

    // Steep cliff: h = 30 m -> θ* = 32.4601°, R_max = 64.1020 m, R(45°) = 60.8705 m.
    expect(optimalLaunchAngle(v0, 30, 0)).toBeCloseTo(32.4601, 4)
    expect(rangeAtAngle(v0, 30, optimalLaunchAngle(v0, 30, 0), 0)).toBeCloseTo(64.1020, 4)
    expect(rangeAtAngle(v0, 30, 45, 0)).toBeCloseTo(60.8705, 4)

    // Every trajectory lies on or below the Torricelli envelope and touches it tangentially at t_touch.
    for (const thetaDeg of [15, 35, expectedOptDeg, 45, 65, 80]) {
      const T = flightTime(v0, h, thetaDeg, 0)
      const tT = touchTime(v0, thetaDeg, 0)
      const touch = pointAtTime(v0, h, thetaDeg, 0, tT)
      expect(envelopeHeight(v0, h, 0, touch.x)).toBeCloseTo(touch.z, 10)
      for (let i = 0; i <= 40; i++) {
        const pt = pointAtTime(v0, h, thetaDeg, 0, (T * i) / 40)
        const env = envelopeHeight(v0, h, 0, pt.x)!
        expect(pt.z).toBeLessThanOrEqual(env + 1e-9)
      }
    }
    // Optimal trajectory touches the envelope right on the ground z = 0.
    expect(touchTime(v0, expectedOptDeg, 0)).toBeCloseTo(flightTime(v0, h, expectedOptDeg, 0), 10)
  })

  it('satisfies exact linear-drag ODE, bounding envelope tangency, and optimal-angle identity', () => {
    const v0 = 20
    const h = 15
    const k = 0.2
    // Verify ODE: a_x = -k v_x, a_z = -g - k v_z via central finite differences.
    const dt = 1e-5
    for (const t of [0.3, 1.1, 2.4]) {
      const p0 = pointAtTime(v0, h, 35, k, t)
      const pm = pointAtTime(v0, h, 35, k, t - dt)
      const pp = pointAtTime(v0, h, 35, k, t + dt)
      expect((pp.x - pm.x) / (2 * dt)).toBeCloseTo(p0.vx, 7)
      expect((pp.z - pm.z) / (2 * dt)).toBeCloseTo(p0.vz, 7)
      expect((pp.vx - pm.vx) / (2 * dt)).toBeCloseTo(-k * p0.vx, 6)
      expect((pp.vz - pm.vz) / (2 * dt)).toBeCloseTo(-GRAVITY - k * p0.vz, 6)
    }

    // Optimal angle under drag: θ* = 29.2610°, R_max = 39.6771 m, R(45°) = 36.5108 m.
    const optDeg = optimalLaunchAngle(v0, h, k)
    expect(optDeg).toBeCloseTo(29.2610, 4)
    expect(rangeAtAngle(v0, h, optDeg, k)).toBeCloseTo(39.6771, 4)
    expect(rangeAtAngle(v0, h, 45, k)).toBeCloseTo(36.5108, 4)
    expect(rangeAtAngle(v0, h, 35, k)).toBeCloseTo(39.2592, 4)

    // Even under linear drag, every trajectory touches z_env(r) tangentially at t_touch and stays inside it.
    for (const thetaDeg of [20, optDeg, 35, 45, 65]) {
      const T = flightTime(v0, h, thetaDeg, k)
      const tT = touchTime(v0, thetaDeg, k)
      const touch = pointAtTime(v0, h, thetaDeg, k, tT)
      expect(envelopeHeight(v0, h, k, touch.x)).toBeCloseTo(touch.z, 9)
      for (let i = 0; i <= 30; i++) {
        const pt = pointAtTime(v0, h, thetaDeg, k, (T * i) / 30)
        const env = envelopeHeight(v0, h, k, pt.x)!
        expect(pt.z).toBeLessThanOrEqual(env + 1e-8)
      }
    }
    // Optimal trajectory under linear drag also touches the drag safety dome right at ground level!
    expect(touchTime(v0, optDeg, k)).toBeCloseTo(flightTime(v0, h, optDeg, k), 5)
    // Check flat ground with linear drag k = 0.2 s^-1: θ* drops below 45° to 40.3523°.
    expect(optimalLaunchAngle(v0, 0, k)).toBeCloseTo(40.3523, 4)
    expect(DEG * 180).toBeCloseTo(Math.PI, 12)
  })
})

describe('Projectile safety parabola lesson contract', () => {
  it('defines valid metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('projectile-envelope')
    expect(lesson.blogSlug).toBe('why-forty-five-degrees-is-rarely-the-best-launch-angle')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(ProjectileEnvelopeDiagram)
    expect(lesson.controls.length).toBe(4)
    expect(lesson.presets.length).toBe(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBe(6)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control ranges on whole steps and reacts to the first slider at phase 2π', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('builds finite geometry within ±3 world units and object budgets across all states and frames', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxCoord = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxCoord = Infinity
          maxCoord = Math.max(maxCoord, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxCoord).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
      }
    }
  })

  it('uses only legend colours and displays every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      const frame = lesson.build(params, START * TAU)
      const colors = [
        ...frame.lines.map(l => l.color),
        ...(frame.points ?? []).map(p => p.color),
        ...(frame.surfaces ?? []).map(s => s.color),
      ]
      for (const c of colors) expect(legend.has(c)).toBe(true)
    }
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and across every preset', () => {
    const entry = text(lesson.defaults, START)
    expect(entry).toContain('53.62 m in 3.27 s (+1.18 m vs 45°)')
    expect(entry).toContain('θ* = 37.20°, R_max = 53.72 m')
    expect(entry).toContain('52.44 m (short by 1.28 m)')

    const flat = text(presets[1], START)
    expect(flat).toContain('40.77 m in 2.88 s (matches 45°)')
    expect(flat).toContain('θ* = 45.00°, R_max = 40.77 m')

    const steep = text(presets[2], START)
    expect(steep).toContain('64.10 m in 3.78 s (+3.23 m vs 45°)')
    expect(steep).toContain('θ* = 32.46°, R_max = 64.10 m')
    expect(steep).toContain('60.87 m (short by 3.23 m)')

    const drag = text(presets[3], START)
    expect(drag).toContain('39.26 m in 3.26 s (+2.75 m vs 45°)')
    expect(drag).toContain('θ* = 29.26°, R_max = 39.68 m')
    expect(drag).toContain('36.51 m (short by 3.17 m)')

    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, START))
  })

  it('renders an accessible plate for every state and exports three stills', () => {
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(ProjectileEnvelopeDiagram, { params, fraction: START }))
      expect(svg).not.toMatch(/NaN|Infinity|undefined/)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('<title>')
      const state = projectileState({ speed: params.speed, height: params.height, thetaDeg: params.theta, drag: params.drag }, START)
      expect(svg).toContain(`${fixed(state.optimal.thetaDeg, 2)}°`)
    }
    const entrySvg = renderToStaticMarkup(createElement(ProjectileEnvelopeDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('Launched at 35° from height 15 m at 20 m/s with no air drag, the projectile travels 53.62 m in 3.27 s (1.18 m further than 45°). Optimal launch angle is 37.20° for 53.72 m, against 52.44 m at 45°.')
  })
})
