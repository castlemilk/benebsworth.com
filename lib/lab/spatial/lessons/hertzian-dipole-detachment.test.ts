import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HertzianDipoleDetachmentDiagram } from '../../../../components/lab/spatial/diagrams/hertzian-dipole-detachment'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  DIRECTIVITY_DBI,
  RADIATION_RESISTANCE_COEFFICIENT,
  TAU_PINCH,
  VIEW_RADIUS,
  dipoleSummary,
  equatorialFlux,
  reactiveRatio,
  streamFunction,
  waveImpedance,
} from '../models/hertzian-dipole-detachment'
import type { SpatialParams } from '../types'
import { WORLD_RADIUS, fixed, lesson, place, stills, worldScale } from './hertzian-dipole-detachment'

const TAU = 2 * Math.PI
const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const START = lesson.inspectionStart ?? 0

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extra edge states: the observation sphere outside the near window, and the densest far frame.
states.push(
  { radius: 12.5, levels: 9, view: 0 },
  { radius: 0.2, levels: 3, view: 1 },
  { radius: 4.7, levels: 9, view: 0 },
  { radius: 12.5, levels: 9, view: 1 },
)

const fractions = [0, 0.05, TAU_PINCH / TAU, 0.13, START, 0.2499, 0.25, 0.2501, 0.4, 0.5, 0.6271, 0.7, 0.75, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Hertzian dipole field-line detachment lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string; level: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'hertzian-dipole-detachment')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(study!.level).toBe('masters')
    expect(lesson.slug).toBe('hertzian-dipole-detachment')
    expect(lesson.blogSlug).toBe('how-a-field-line-lets-go-of-an-antenna')
    expect(lesson.title).toBe('Hertzian dipole field-line detachment')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(HertzianDipoleDetachmentDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0.185)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.stops?.every(stop => stop.fraction >= 0 && stop.fraction <= 1)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('ωt')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and every preset inside control bounds, on the step grid, with whole-step choices', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('radius')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    for (const control of lesson.controls) {
      expect(Object.hasOwn(lesson.defaults, control.key)).toBe(true)
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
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
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  }, 30_000)

  it('is deterministic and fast enough for a 30 fps tick', () => {
    const startPhase = START * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy: SpatialParams = { radius: 12.5, levels: 9, view: 1 }
    for (let i = 0; i < 10; i++) lesson.build(heavy, startPhase)
    // About 3 ms a tick on an idle machine. Other work on the machine only ever adds time, so the
    // fastest of several passes is the honest cost of each frame of the period.
    const cost = Array.from({ length: 30 }, () => Infinity)
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < 30; i++) {
        const f = i / 29
        const started = performance.now()
        lesson.build(heavy, f * TAU)
        lesson.readouts(heavy, f)
        cost[i] = Math.min(cost[i], performance.now() - started)
      }
    }
    expect(cost.reduce((sum, value) => sum + value, 0) / cost.length).toBeLessThan(12)
    expect(Math.max(...cost)).toBeLessThan(33)
  }, 30_000)

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, START, 0.4, 0.7]) {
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
    const entryFrame = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('draws field lines that lie on contours of the model stream function, coloured by its sign', () => {
    for (const [params, fraction] of [[lesson.defaults, START], [{ radius: 6.3, levels: 9, view: 1 }, 0.25], [lesson.defaults, 0.7]] as const) {
      const tau = fraction * TAU
      const scale = worldScale(params)
      const frame = lesson.build(params, tau)
      const levels = new Set(dipoleSummary({ radius: params.radius, levels: params.levels, view: params.view }, fraction).levels)
      let checked = 0
      for (const line of frame.lines) {
        if ((line.color !== AMBER && line.color !== CYAN) || line.points.length < 12 || line.opacity !== 0.95) continue
        // Front-plane field lines: z = 0, x = ±ρ sin θ · scale, y = ρ cos θ · scale.
        if (line.points.some(point => point[2] !== 0)) continue
        const values = line.points
          .map(([x, y]) => [Math.hypot(x, y) / scale, Math.atan2(Math.abs(x), y)] as const)
          .filter(([rho]) => rho > 0.05)
          .map(([rho, theta]) => streamFunction(rho, theta, tau))
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length
        for (const value of values) expect(Math.abs(value - mean)).toBeLessThan(1e-4)
        expect([...levels].some(level => Math.abs(Math.abs(mean) - level) < 1e-4)).toBe(true)
        expect(line.color).toBe(mean > 0 ? AMBER : CYAN)
        checked++
      }
      expect(checked).toBeGreaterThanOrEqual(12)
    }
  })

  it('draws field lines only in the front plane, as the explanation says', () => {
    expect(lesson.explanation).toContain('in the front plane')
    expect(lesson.explanation).not.toContain('right angles')
    for (const params of [lesson.defaults, { radius: 6.3, levels: 9, view: 1 }]) {
      for (const fraction of [0, START, 0.25, 0.7]) {
        const frame = lesson.build(params, fraction * TAU)
        // Amber and cyan polylines are either field lines (front plane, z = 0) or loop-centre rings
        // (equatorial plane, y = 0); nothing of those colours sits in any other plane.
        for (const line of frame.lines.filter(item => item.color === AMBER || item.color === CYAN)) {
          const front = line.points.every(point => point[2] === 0)
          const equatorial = line.points.every(point => Math.abs(point[1]) < 1e-12)
          expect(front || equatorial).toBe(true)
        }
      }
    }
  })

  it('marks the null ring only while it exists, on the model radius, in white', () => {
    const whiteLines = (fraction: number) => lesson.build(lesson.defaults, fraction * TAU).lines.filter(line => line.color === WHITE)
    expect(whiteLines(0).length).toBe(0)
    expect(whiteLines(0.25).length).toBe(0)
    expect(whiteLines(0.4).length).toBe(0)
    expect(whiteLines(START).length).toBeGreaterThanOrEqual(3)
    expect(whiteLines(0.7).length).toBeGreaterThanOrEqual(3)
    const frame = lesson.build(lesson.defaults, START * TAU)
    const dots = (frame.points ?? []).filter(point => point.color === WHITE)
    expect(dots.length).toBe(2)
    const ring = dipoleSummary({ radius: 1, levels: 6, view: 0 }, START).nullRing!
    expect(dots[0].position[0]).toBeCloseTo(ring.rho * worldScale(lesson.defaults), 9)
    expect(dots[1].position[0]).toBeCloseTo(-ring.rho * worldScale(lesson.defaults), 9)
    expect(dots[0].position[1]).toBe(0)
    // The figure-of-eight lies on the contour through the null ring.
    const tau = START * TAU
    for (const line of whiteLines(START).filter(item => item.points.every(point => point[2] === 0))) {
      for (const [x, y] of line.points) {
        const rho = Math.hypot(x, y) / worldScale(lesson.defaults)
        if (rho < 0.05) continue
        expect(streamFunction(rho, Math.atan2(Math.abs(x), y), tau)).toBeCloseTo(ring.psi, 6)
      }
    }
  })

  it('satisfies the first-slider contract and reports the model numbers across presets and the timeline', () => {
    const firstRange = lesson.controls.find(control => !control.choices)!
    const atDefault = readoutText(lesson.defaults, START)
    const atMaxParams: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const atMax = readoutText(atMaxParams, START)

    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, START * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, START * TAU)))
    // The far preset draws the observation sphere, which the near window cannot hold.
    const farMax: SpatialParams = { radius: 12.5, levels: 6, view: 1 }
    const farMin: SpatialParams = { radius: 0.2, levels: 6, view: 1 }
    expect(JSON.stringify(lesson.build(farMax, START * TAU))).not.toBe(JSON.stringify(lesson.build(farMin, START * TAU)))
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, START))

    // Entry frame: ωt = 66.6°, observation radius on the crossover kr = 1.
    expect(atDefault).toContain('ωt = 66.6° · kr = 0.853 (r = 0.136 λ) · |Ψ| = 0.812')
    expect(atDefault).toContain('kr = 1.00 (r = 0.159 λ) · 1.00 : 1.00 : 1')
    expect(atDefault).toContain('|E_θ/H_φ| = 266.4 Ω · reactive/radiated = 1.00')
    expect(atDefault).toContain('R_r = 789.0 (dl/λ)² Ω · D = 1.50 (1.76 dBi) · HPBW 90.0°')

    // Presets.
    const deep = readoutText({ radius: 0.3, levels: 6, view: 0 }, START)
    expect(deep).toContain('kr = 0.30 (r = 0.048 λ) · 11.1 : 3.33 : 1')
    expect(deep).toContain('|E_θ/H_φ| = 1152.5 Ω · reactive/radiated = 37.0')
    const one = readoutText({ radius: 6.3, levels: 9, view: 1 }, START)
    expect(one).toContain('kr = 6.30 (r = 1.003 λ) · 0.025 : 0.159 : 1')
    expect(one).toContain('|E_θ/H_φ| = 367.5 Ω · reactive/radiated = 0.0040')
    expect(atMax).toContain('kr = 12.50 (r = 1.989 λ) · 0.0064 : 0.080 : 1')
    expect(atMax).toContain('|E_θ/H_φ| = 374.3 Ω · reactive/radiated = 0.00051')
    expect(readoutText({ radius: 12.5, levels: 6, view: 1 }, START)).toContain('kr = 12.50 (r = 1.989 λ) · 0.0064 : 0.080 : 1')
    const closest = readoutText({ ...lesson.defaults, radius: firstRange.min }, START)
    expect(closest).toContain('kr = 0.20 (r = 0.032 λ) · 25.0 : 5.00 : 1')
    expect(closest).toContain('|E_θ/H_φ| = 1811.3 Ω · reactive/radiated = 125')

    // Stops along the timeline.
    expect(readoutText(lesson.defaults, 0)).toContain('ωt = 0.0° · none, next forms at 45.8° at kr = 1.414')
    expect(readoutText(lesson.defaults, TAU_PINCH / TAU)).toContain('ωt = 45.8° · kr = 1.414 (r = 0.225 λ) · |Ψ| = 1.155')
    expect(readoutText(lesson.defaults, 0.25)).toContain('ωt = 90.0° · none, next forms at 225.8° at kr = 1.414')
    expect(readoutText(lesson.defaults, 0.7)).toContain('ωt = 252.0° · kr = 0.770 (r = 0.123 λ) · |Ψ| = 0.680')
    expect(readoutText(lesson.defaults, 1)).toContain('ωt = 360.0° · none, next forms at 45.8° at kr = 1.414')
    for (const stop of lesson.stops ?? []) {
      const degrees = (stop.fraction * 360).toFixed(1)
      expect(readoutText(lesson.defaults, stop.fraction)).toContain(`ωt = ${degrees}°`)
      expect(stop.label).toContain(`ωt = ${Number(degrees) % 1 === 0 ? Number(degrees).toFixed(0) : degrees}°`)
    }

    // Readouts are the model's numbers, formatted.
    const state = dipoleSummary({ radius: 6.3, levels: 6, view: 1 }, START)
    expect(readoutText({ radius: 6.3, levels: 6, view: 1 }, START)).toContain(`|E_θ/H_φ| = ${waveImpedance(6.3).toFixed(1)} Ω`)
    expect(readoutText({ radius: 6.3, levels: 6, view: 1 }, START)).toContain(`reactive/radiated = ${fixed(reactiveRatio(6.3))}`)
    expect(atDefault).toContain(`kr = ${state.nullRing!.rho.toFixed(3)}`)
    expect(atDefault).toContain(`R_r = ${RADIATION_RESISTANCE_COEFFICIENT.toFixed(1)} (dl/λ)² Ω`)
    expect(atDefault).toContain(`${DIRECTIVITY_DBI.toFixed(2)} dBi`)

    // Timeline scrub updates the frame.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.1 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.2 * TAU)))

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
          expect(item.value).not.toContain('e-')
        }
      }
    }
  })

  it('keeps a right-handed frame with the dipole axis up and the far half-plane along −z', () => {
    const scale = worldScale(lesson.defaults)
    expect(scale).toBeCloseTo(WORLD_RADIUS / VIEW_RADIUS[0], 12)
    expect(worldScale({ radius: 1, levels: 6, view: 1 })).toBeCloseTo(WORLD_RADIUS / VIEW_RADIUS[1], 12)
    // θ = 0 is world +y; alpha = 0 is +x; alpha = π/2 is −z, the right-handed azimuth about +y.
    expect(place(0, 1, 0, 1)).toEqual([0, 1, 0])
    expect(place(1, 0, 0, 1)).toEqual([1, 0, 0])
    expect(place(1, 0, Math.PI, 1)).toEqual([-1, 0, 0])
    const quarter = place(1, 0, Math.PI / 2, 1)
    expect(quarter).toEqual([0, 0, -1])
    // ŝ(0) × ŝ(π/2) = x̂ × (−ẑ) = +ŷ: azimuth turns counter-clockwise seen from +y.
    const a = place(1, 0, 0, 1)
    const cross = [a[1] * quarter[2] - a[2] * quarter[1], a[2] * quarter[0] - a[0] * quarter[2], a[0] * quarter[1] - a[1] * quarter[0]]
    expect(cross[1]).toBeCloseTo(1, 12)
    // The moment arrow points along +y while p > 0 and along −y half a period later.
    const tip = (fraction: number) => {
      const crimson = lesson.build(lesson.defaults, fraction * TAU).lines.filter(line => line.color === '#ff6b7a')
      return crimson[1].points[1][1]
    }
    expect(tip(0)).toBeGreaterThan(0)
    expect(tip(0.5)).toBeLessThan(0)
    // An arrowhead on an amber (Ψ > 0) line points down the outside, where e_θ > 0.
    const frame = lesson.build(lesson.defaults, 0)
    const head = frame.lines.find(line => line.color === AMBER && line.points.length === 3)!
    expect(head.points[1][1]).toBeLessThan(head.points[0][1])
    const crossing = Math.abs(head.points[1][0]) / scale
    expect(equatorialFlux(crossing, 0)).toBeGreaterThan(0)
    expect(equatorialFlux(crossing + 1e-4, 0)).toBeLessThan(equatorialFlux(crossing, 0))
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBe(3)
    expect(stills.filter(still => still.kind === 'scene').length).toBe(2)
    expect(stills.filter(still => still.kind === 'plate').length).toBe(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const [key, value] of Object.entries(still.params ?? {})) {
        expect(keys.has(key)).toBe(true)
        const control = lesson.controls.find(item => item.key === key)!
        expect(value).toBeGreaterThanOrEqual(control.min)
        expect(value).toBeLessThanOrEqual(control.max)
      }
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of fractions) {
        const svg = renderToStaticMarkup(createElement(HertzianDipoleDetachmentDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(HertzianDipoleDetachmentDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('Flux on the equator')
    expect(entrySvg).toContain('Null ring at kr = 0.853 · |Ψ| = 0.812')
    expect(entrySvg).toContain('1/r³ : 1/r² : 1/r = 1.00 : 1.00 : 1 at kr = 1.00')
    expect(entrySvg).toContain('789.0 (dl/λ)² Ω')
    expect(entrySvg).toContain('1.76 dBi')
    expect(entrySvg).toContain('1 of 6 drawn levels have a free loop beside it')
    expect(entrySvg).toContain('the wave impedance is 266.4 Ω')

    const peakSvg = renderToStaticMarkup(createElement(HertzianDipoleDetachmentDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(peakSvg).toContain('No null ring · next forms at 45.8°')

    const farSvg = renderToStaticMarkup(
      createElement(HertzianDipoleDetachmentDiagram, { params: { radius: 12.5, levels: 6, view: 1 }, fraction: 0.25 }),
    )
    expect(farSvg).toContain('1/r³ : 1/r² : 1/r = 0.0064 : 0.080 : 1 at kr = 12.50')
    expect(farSvg).toContain('No null ring · next forms at 225.8°')
  }, 30_000)
})
