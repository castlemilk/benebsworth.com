import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SkinEffectConductorDiagram } from '../../../../components/lab/spatial/diagrams/skin-effect-conductor'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { skinState } from '../models/skin-effect-conductor'
import type { SpatialParams } from '../types'
import { ARROW_AZIMUTH, DISC_RADIUS, FLOOR_Y, GAUGE_RADIUS, HEIGHT, lesson, stills, toWorld } from './skin-effect-conductor'

const TAU = 2 * Math.PI
const LOG50 = Math.log10(50)
const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const EMERALD = '#4ade80'

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners of the control space: the thinnest and thickest conductors in skin depths, and steel at RF.
states.push(
  { logFreq: 1, radius: 0.5, material: 1 },
  { logFreq: 6, radius: 60, material: 2 },
  { logFreq: 6, radius: 60, material: 0 },
  { logFreq: 3, radius: 12, material: 1 },
  { logFreq: 2.3, radius: 60, material: 2 },
)

const fractions = [0, 0.125, 0.25, 0.361, 0.5, 0.75, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

// These cases sweep every control corner. They take well under a second alone, but the suite
// shares the machine with renders and other suites, so the default 5 s limit is too tight.
vi.setConfig({ testTimeout: 30_000 })

describe('skin effect in a round conductor lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'skin-effect-conductor')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.slug).toBe('skin-effect-conductor')
    expect(lesson.blogSlug).toBe('mains-current-avoids-the-middle-of-a-thick-wire')
    expect(lesson.title).toBe('Skin effect in a round conductor')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(SkinEffectConductorDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('ωt')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation).toContain('proximity')
    // The blurb's two numbers are the model's entry-frame axis values, rounded.
    const entry = skinState({ logFreq: LOG50, radius: 30, material: 0 }, 0)
    expect(lesson.description).toContain(`${Math.round(entry.centreMagnitude * 100)}% of the surface density`)
    expect(lesson.description).toContain(`${Math.round(entry.centreLagDeg)}° behind`)
    expect(lesson.description).toContain('21%')
    expect(lesson.description).toContain('160°')
    expect(entry.centreNow).toBeLessThan(0)
  })

  it('keeps defaults and every preset inside control bounds and valid choices, with the first slider below its maximum', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('logFreq')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    expect(lesson.defaults.logFreq).toBeCloseTo(LOG50, 15)

    for (const control of lesson.controls) {
      expect(Object.keys(lesson.defaults)).toContain(control.key)
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.step).toBe(1)
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    // The radius presets sit on the 0.01 mm slider grid.
    const radius = lesson.controls.find(control => control.key === 'radius')!
    for (const preset of lesson.presets) {
      const steps = (preset.params.radius - radius.min) / radius.step
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
    }
  })

  it('builds finite geometry inside ±3 world units within object budgets across every state and frame', () => {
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
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy: SpatialParams = { logFreq: 6, radius: 60, material: 2 }
    lesson.build(heavy, startPhase)
    // The cost of a tick is measured as processor time, taking the quietest of several 30-frame
    // batches. A wall-clock average measures whatever else the machine is doing, and this suite
    // runs beside other work: at a load average above 200 the same frames took 13 to 48 ms of
    // wall time while costing about 1 ms of processor time each.
    type CpuUsage = { user: number; system: number }
    const runtime = (globalThis as { process?: { cpuUsage?: (previous?: CpuUsage) => CpuUsage } }).process
    // Milliseconds of processor time, falling back to the wall clock where the runtime has no counter.
    const clock = () => {
      const usage = runtime?.cpuUsage?.()
      return usage ? (usage.user + usage.system) / 1000 : performance.now()
    }
    let best = Infinity
    for (let batch = 0; batch < 7; batch++) {
      const started = clock()
      for (let i = 0; i < 30; i++) {
        const f = i / 29
        lesson.build(heavy, f * TAU)
        lesson.readouts(heavy, f)
      }
      best = Math.min(best, (clock() - started) / 30)
    }
    expect(best).toBeGreaterThan(0)
    expect(best).toBeLessThan(8)
  }, 60_000)

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of fractions) {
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
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('shows the decisive idea in the entry frame: the surface flows up while the axis flows down', () => {
    const frame = lesson.build(lesson.defaults, 0)
    const state = skinState({ logFreq: LOG50, radius: 30, material: 0 }, 0)
    const dots = frame.points ?? []
    // Amber dots at both ends of the arrow diameter, one full height above the section.
    const surfaceDots = dots.filter(point => point.color === AMBER)
    expect(surfaceDots).toHaveLength(2)
    for (const dot of surfaceDots) {
      expect(dot.position[1]).toBeCloseTo(FLOOR_Y + HEIGHT, 12)
      expect(Math.hypot(dot.position[0], dot.position[2])).toBeCloseTo(DISC_RADIUS, 12)
    }
    // One cyan dot on the axis, below the section by the model's instantaneous value.
    const axisDots = dots.filter(point => point.color === CYAN)
    expect(axisDots).toHaveLength(1)
    expect(axisDots[0].position[0]).toBeCloseTo(0, 12)
    expect(axisDots[0].position[2]).toBeCloseTo(0, 12)
    expect(axisDots[0].position[1]).toBeCloseTo(FLOOR_Y + HEIGHT * state.centreNow, 12)
    expect(axisDots[0].position[1]).toBeLessThan(FLOOR_Y - 0.3)
    // Cyan arrows exist only inside the reversal radius; amber only outside it.
    const reversal = state.reversalRadius! * DISC_RADIUS
    for (const line of frame.lines) {
      if (line.color !== AMBER && line.color !== CYAN) continue
      for (const [px, py, pz] of line.points) {
        const radius = Math.hypot(px, pz)
        if (Math.abs(py - FLOOR_Y) < 1e-9) continue
        if (line.color === CYAN) {
          expect(py).toBeLessThan(FLOOR_Y)
          expect(radius).toBeLessThan(reversal + 0.03)
        } else {
          expect(py).toBeGreaterThan(FLOOR_Y)
          expect(radius).toBeGreaterThan(reversal - 0.03)
        }
      }
    }
    // The emerald ring sits one skin depth inside the rim, on the section.
    const emerald = frame.lines.filter(line => line.color === EMERALD)
    expect(emerald).toHaveLength(1)
    for (const [px, py, pz] of emerald[0].points) {
      expect(py).toBeCloseTo(FLOOR_Y, 12)
      expect(Math.hypot(px, pz)).toBeCloseTo(DISC_RADIUS * (1 - 1 / state.ratio), 10)
    }
    // Half a cycle later every arrow has turned over.
    const half = lesson.build(lesson.defaults, Math.PI)
    const halfAxis = (half.points ?? []).filter(point => point.color === AMBER && Math.hypot(point.position[0], point.position[2]) < 1e-9)
    expect(halfAxis).toHaveLength(1)
    expect(halfAxis[0].position[1]).toBeCloseTo(FLOOR_Y - HEIGHT * state.centreNow, 10)
    // Phase bands count lag modulo a whole cycle. At a/δ = 5.5 (copper, 50 Hz, a = 51.4 mm) the axis
    // lags by 291.9° yet still carries 2.8% of the surface density: it is back within a quarter
    // cycle of being in step, so the bowl's centre is white, as the legend says, not violet.
    const lateRadius = 5.5 * 9.3459
    const lateState = skinState({ logFreq: LOG50, radius: lateRadius, material: 0 }, 0)
    expect(lateState.centreLagDeg).toBeCloseTo(291.9, 1)
    expect(lateState.centreMagnitude).toBeCloseTo(0.0283, 4)
    const late = lesson.build({ logFreq: LOG50, radius: lateRadius, material: 0 }, 0)
    const centreSpoke = late.lines.find(line => line.points.some(([px, , pz]) => Math.hypot(px, pz) < 1e-9 && Math.abs(line.points[0][1] - FLOOR_Y - HEIGHT * lateState.centreMagnitude) < 1e-9))
    expect(centreSpoke?.color).toBe('#eff8ff')
    expect(lesson.legend.find(entry => entry.color === '#eff8ff')?.label).toContain('whole cycle')
    expect(lesson.legend.find(entry => entry.color === '#b59aff')?.label).toContain('mod 360°')

    // A thin wire has no ring and no reversed current at the surface peak.
    const thin = lesson.build({ logFreq: LOG50, radius: 0.89, material: 0 }, 0)
    expect(thin.lines.some(line => line.color === EMERALD)).toBe(false)
    expect(thin.lines.some(line => line.color === CYAN)).toBe(false)
  })

  it('satisfies the first-slider contract and reports the worked numbers across presets and the timeline', () => {
    const firstRange = lesson.controls.find(control => !control.choices)!
    const start = lesson.inspectionStart ?? 0
    const atDefault = readoutText(lesson.defaults, start)
    const atMaxParams: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const atMax = readoutText(atMaxParams, start)

    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )

    // Entry state: solid copper bar, a = 30 mm, 50 Hz, at the surface peak.
    expect(atDefault).toContain('Frequency, skin depth and radius in skin depths: f = 50 Hz · δ = 9.35 mm · a/δ = 3.21')
    expect(atDefault).toContain('R_ac/R_dc = 1.877 · R_ac = 11.45 µΩ/m')
    expect(atDefault).toContain('|J(0)|/|J_s| = 0.212 · lags 160.2°')
    expect(atDefault).toContain('ωt = 0° · surface +1.000 · axis −0.199 · mean +0.313')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // First slider at its maximum: the same bar at 1 MHz.
    expect(atMax).toContain('f = 1 MHz · δ = 66.1 µm · a/δ = 454')
    expect(atMax).toContain('R_ac/R_dc = 227.2 · R_ac = 1.386 mΩ/m')
    expect(atMax).toContain('|J(0)|/|J_s| = 4.48 × 10⁻¹⁹⁶ · lags 72.2 cycles')

    // House wire at 50 Hz: nothing to see.
    const house = readoutText({ logFreq: LOG50, radius: 0.89, material: 0 }, start)
    expect(house).toContain('δ = 9.35 mm · a/δ = 0.0952')
    expect(house).toContain('R_ac/R_dc = 1.0000017 · R_ac = 6.929 mΩ/m')
    expect(house).toContain('|J(0)|/|J_s| = 1.000 · lags 0.3°')
    expect(house).toContain('surface +1.000 · axis +1.000 · mean +1.000')

    // The same wire at 1 MHz.
    const rf = readoutText({ logFreq: 6, radius: 0.89, material: 0 }, start)
    expect(rf).toContain('f = 1 MHz · δ = 66.1 µm · a/δ = 13.47')
    expect(rf).toContain('R_ac/R_dc = 6.991 · R_ac = 48.43 mΩ/m')
    expect(rf).toContain('|J(0)|/|J_s| = 1.54 × 10⁻⁵ · lags 748.8°')
    expect(rf).toContain('axis +0.000 · mean +0.074')

    // Steel rod at 50 Hz.
    const steel = readoutText({ logFreq: LOG50, radius: 10, material: 2 }, start)
    expect(steel).toContain('δ = 2.91 mm · a/δ = 3.44')
    expect(steel).toContain('R_ac/R_dc = 1.995 · R_ac = 1.059 mΩ/m')
    expect(steel).toContain('|J(0)|/|J_s| = 0.174 · lags 173.5°')
    expect(steel).toContain('axis −0.173 · mean +0.292')

    // Aluminium bar of the default size, and the control extremes.
    expect(readoutText({ ...lesson.defaults, material: 1 }, start)).toContain('δ = 12.0 mm · a/δ = 2.51')
    expect(readoutText({ ...lesson.defaults, material: 1 }, start)).toContain('R_ac/R_dc = 1.509')
    expect(readoutText({ ...lesson.defaults, radius: 60 }, start)).toContain('R_ac/R_dc = 3.474 · R_ac = 5.296 µΩ/m')
    expect(readoutText({ ...lesson.defaults, logFreq: 1 }, start)).toContain('f = 10 Hz · δ = 20.9 mm · a/δ = 1.44')
    // The log slider's mid-range reads in kilohertz: 10^3.5 Hz = 3.16 kHz, δ = 9.3459 mm/√63.25 = 1.18 mm.
    expect(readoutText({ ...lesson.defaults, logFreq: 3.5 }, start)).toContain('f = 3.16 kHz · δ = 1.18 mm · a/δ = 25.53')
    expect(readoutText({ logFreq: 6, radius: 60, material: 2 }, start)).toContain('|J(0)|/|J_s| = 9.94 × 10⁻¹²⁶⁷ · lags 464.7 cycles')

    // The timeline moves the instantaneous values and the scene, not the steady-state numbers.
    expect(readoutText(lesson.defaults, 0.25)).toContain('ωt = 90° · surface +0.000 · axis +0.072 · mean +0.262')
    expect(readoutText(lesson.defaults, 0.5)).toContain('ωt = 180° · surface −1.000 · axis +0.199 · mean −0.313')
    expect(readoutText(lesson.defaults, 0.75)).toContain('ωt = 270° · surface +0.000 · axis −0.072 · mean −0.262')
    expect(readoutText(lesson.defaults, 0.5)).toContain('R_ac/R_dc = 1.877')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.5 * TAU)),
    )
    // Every stop label states its own ωt.
    for (const stop of lesson.stops ?? []) {
      expect(stop.label).toContain(`ωt = ${(stop.fraction * 360).toFixed(0)}°`)
      expect(readoutText(lesson.defaults, stop.fraction)).toContain(`ωt = ${(stop.fraction * 360).toFixed(0)}°`)
    }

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
  })

  it('agrees with the model to the digits shown', () => {
    for (const preset of lesson.presets) {
      const params = { ...lesson.defaults, ...preset.params }
      const state = skinState({ logFreq: params.logFreq, radius: params.radius, material: params.material }, 0.25)
      const text = readoutText(params, 0.25)
      const ratio = /R_ac\/R_dc = ([\d.]+)/.exec(text)!
      expect(Number(ratio[1])).toBeCloseTo(state.resistanceRatio, state.resistanceRatio - 1 < 5e-4 ? 7 : 3)
      const mean = /mean ([+−])([\d.]+)/.exec(text)!
      expect((mean[1] === '−' ? -1 : 1) * Number(mean[2])).toBeCloseTo(state.meanNow, 3)
    }
  })

  it('is right-handed with the wire axis up and azimuth counter-clockwise seen from above', () => {
    const origin = toWorld(0, 0, 0)
    const eRadial = toWorld(1, 0, 0).map((v, i) => v - origin[i])
    const eAzimuth = toWorld(1, Math.PI / 2, 0).map((v, i) => v - origin[i])
    const eAxis = toWorld(0, 0, 1).map((v, i) => v - origin[i])
    const cross = [
      eRadial[1] * eAzimuth[2] - eRadial[2] * eAzimuth[1],
      eRadial[2] * eAzimuth[0] - eRadial[0] * eAzimuth[2],
      eRadial[0] * eAzimuth[1] - eRadial[1] * eAzimuth[0],
    ]
    // e_r × e_φ points along +y, the direction of positive current.
    expect(cross[0]).toBeCloseTo(0, 12)
    expect(cross[1]).toBeCloseTo(DISC_RADIUS * DISC_RADIUS, 12)
    expect(cross[2]).toBeCloseTo(0, 12)
    expect(eAxis[0]).toBeCloseTo(0, 12)
    expect(eAxis[1]).toBeCloseTo(HEIGHT, 12)
    expect(eAxis[2]).toBeCloseTo(0, 12)
    expect(origin[0]).toBeCloseTo(0, 12)
    expect(origin[1]).toBe(FLOOR_Y)
    expect(origin[2]).toBeCloseTo(0, 12)
    expect(FLOOR_Y - HEIGHT).toBeGreaterThan(-2.35)
    expect(GAUGE_RADIUS * DISC_RADIUS).toBeLessThan(3)
    // The arrow diameter runs across the default 3D view (camera azimuth atan2(6.8, 8.5) = 38.7°).
    expect((ARROW_AZIMUTH * 180) / Math.PI).toBeCloseTo(36, 12)
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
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
      for (const fraction of [0, 0.361, 1]) {
        const svg = renderToStaticMarkup(createElement(SkinEffectConductorDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).not.toContain('undefined')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const entrySvg = renderToStaticMarkup(
      createElement(SkinEffectConductorDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(entrySvg).toContain('Profile and AC resistance')
    expect(entrySvg).toContain('Copper · 50 Hz · a = 30 mm · δ = 9.35 mm')
    expect(entrySvg).toContain('Copper conductor of radius 30 mm at 50 Hz: skin depth 9.35 mm, radius 3.21 skin depths, AC resistance 1.877 times the DC value.')
    expect(entrySvg).toContain('The current density on the axis is 0.212 of the surface value and lags it by 160.2°; a plane slab of the same depth would give 0.040.')
    expect(entrySvg).toContain('At ωt = 0° the surface density is +1.000 and the axis density −0.199 of the surface amplitude.')
    expect(entrySvg).toContain('Axis 0.212 of surface, lag 160.2°')
    expect(entrySvg).toContain('slab 0.040')
    expect(entrySvg).toContain('mean +0.313')
    expect(entrySvg).toContain('1.877')
    expect(entrySvg).toContain('3.21')

    const rfSvg = renderToStaticMarkup(
      createElement(SkinEffectConductorDiagram, { params: { logFreq: 6, radius: 0.89, material: 0 }, fraction: 0 }),
    )
    expect(rfSvg).toContain('Copper · 1 MHz · a = 0.89 mm · δ = 66.1 µm')
    expect(rfSvg).toContain('AC resistance 6.991 times the DC value')
    expect(rfSvg).toContain('Axis 1.54 × 10⁻⁵ of surface, lag 748.8°')

    const houseSvg = renderToStaticMarkup(
      createElement(SkinEffectConductorDiagram, { params: { logFreq: LOG50, radius: 0.89, material: 0 }, fraction: 0.25 }),
    )
    expect(houseSvg).toContain('AC resistance 1.0000017 times the DC value')
    expect(houseSvg).toContain('ωt = 90°')
    expect(houseSvg).toContain('← 0.0952')
    // At ωt = 90° the surface current is zero, so the node dot sits on the surface at zero lag
    // (right edge of the lag panel, on its baseline), and nowhere else in a thin wire.
    expect(houseSvg.match(/r="2\.7"/g)).toHaveLength(1)
    expect(houseSvg).toContain('cx="140.00" cy="196.00" r="2.7"')
    // The default bar at its entry frame has one node, where the lag is 90° (r/a = 0.5287):
    // x = 40 + 100 × 0.5287 = 92.87, halfway up a lag axis that tops out at 180°.
    expect(entrySvg.match(/r="2\.7"/g)).toHaveLength(1)
    expect(entrySvg).toContain('cx="92.87" cy="165.00" r="2.7"')
    const quarterSvg = renderToStaticMarkup(createElement(SkinEffectConductorDiagram, { params: lesson.defaults, fraction: 0.25 }))
    expect(quarterSvg.match(/r="2\.7"/g)).toHaveLength(1)
    expect(quarterSvg).toContain('cx="140.00" cy="196.00" r="2.7"')
    // The second zero (ωt = 270°) puts the same node back on the surface.
    const threeQuarterSvg = renderToStaticMarkup(createElement(SkinEffectConductorDiagram, { params: lesson.defaults, fraction: 0.75 }))
    expect(threeQuarterSvg).toContain('cx="140.00" cy="196.00" r="2.7"')

    const steelSvg = renderToStaticMarkup(
      createElement(SkinEffectConductorDiagram, { params: { logFreq: LOG50, radius: 10, material: 2 }, fraction: 0 }),
    )
    expect(steelSvg).toContain('Steel · 50 Hz · a = 10 mm · δ = 2.91 mm')
    expect(steelSvg).toContain('Axis 0.174 of surface, lag 173.5°')
    expect(steelSvg).toContain('>slab ')
    expect(steelSvg).not.toContain('lag, cycles')

    // The thick-wire asymptote coincides with the exact law beyond a/δ ≈ 3, so it must be painted
    // after it (it was once drawn underneath and vanished), and the key sits on its own paper.
    expect(entrySvg.lastIndexOf('stroke-dasharray="3 3"')).toBeGreaterThan(entrySvg.lastIndexOf('stroke-width="1.9"'))
    expect(entrySvg).toContain('width="76" height="42"')

    // The far corner: the axis line is too long to share its row, so the slab figure stays in the
    // title sentence only, and the lag axis is labelled in whole cycles.
    const cornerSvg = renderToStaticMarkup(
      createElement(SkinEffectConductorDiagram, { params: { logFreq: 6, radius: 60, material: 2 }, fraction: 0.6 }),
    )
    expect(cornerSvg).toContain('Axis 9.94 × 10⁻¹²⁶⁷ of surface, lag 464.7 cycles')
    expect(cornerSvg).toContain('lag, cycles')
    expect(cornerSvg).not.toContain('>slab ')
    expect(cornerSvg).toContain('a plane slab of the same depth would give')
  })
})
