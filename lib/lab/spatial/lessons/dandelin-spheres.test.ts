import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DandelinSpheresDiagram } from '../../../../components/lab/spatial/diagrams/dandelin-spheres'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { dandelinState, fixed } from '../models/dandelin-spheres'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { APEX_HEIGHT, RIM_RADIUS, RIM_UP, STAGE_LIMIT, START, WORLD_SCALE, lesson, rimDown, stills, toWorld } from './dandelin-spheres'

const TAU = 2 * Math.PI
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const AMBER = '#ffc46b'
const LIME = '#bef264'

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners and near-degenerate tilts: steepest and shallowest planes, widest and narrowest cones,
// the parabola of the widest cone and its neighbours one step either side.
states.push(
  { beta: 0, alpha: 38, offset: 1.2 },
  { beta: 0, alpha: 20, offset: 0.5 },
  { beta: 90, alpha: 38, offset: 1.2 },
  { beta: 90, alpha: 20, offset: 0.5 },
  { beta: 38, alpha: 38, offset: 1.2 },
  { beta: 39, alpha: 38, offset: 1.2 },
  { beta: 37, alpha: 38, offset: 1.2 },
  { beta: 21, alpha: 20, offset: 0.5 },
  { beta: 1, alpha: 20, offset: 1.2 },
  { beta: 89, alpha: 30, offset: 1 },
)

const fractions = [0, 0.12, 0.25, 0.5, START, 0.75, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const stateOf = (params: SpatialParams, fraction: number) =>
  dandelinState({ alphaDeg: params.alpha, betaDeg: params.beta, offset: params.offset }, fraction)
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]
const length = (points: Vec3[]) => Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1], points[1][2] - points[0][2])
/** Undo `toWorld`, to test drawn geometry against the model's own equations. */
const toModel = ([x, y, z]: Vec3): Vec3 => [-x / WORLD_SCALE, -z / WORLD_SCALE, (APEX_HEIGHT - y) / WORLD_SCALE]

describe('Dandelin spheres lesson contract', () => {
  it('matches the collection entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'dandelin-spheres')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.blogSlug).toBe('two-spheres-in-a-cone-find-the-foci-of-an-ellipse')
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(DandelinSpheresDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('generator through P')
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and every preset inside control ranges, on whole steps, and reacts to the first slider', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    expect(presets[0]).toEqual(lesson.defaults)
    expect(presets.map(params => stateOf(params, START).geometry.kind)).toEqual(['ellipse', 'circle', 'parabola', 'hyperbola'])

    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, START * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, START * TAU)))
  })

  it('builds finite geometry inside the stage, within object budgets, for every state and frame', () => {
    for (const params of states) {
      const floor = APEX_HEIGHT - WORLD_SCALE * rimDown(Math.tan(params.alpha * Math.PI / 180))
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let sideways = 0
        let top = -Infinity
        let bottom = Infinity
        for (const vertex of all) {
          if (!vertex.every(Number.isFinite)) sideways = Infinity
          sideways = Math.max(sideways, Math.abs(vertex[0]), Math.abs(vertex[2]))
          top = Math.max(top, vertex[1])
          bottom = Math.min(bottom, vertex[1])
        }
        expect(sideways).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(top).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        // Nothing hangs below the lower rim of the drawn cone.
        expect(bottom).toBeGreaterThanOrEqual(floor - 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(1200)
      }
    }
  })

  it('keeps the lower rim on the stage floor for the default cone and inside the still frame for wide ones', () => {
    expect(rimDown(Math.tan(30 * Math.PI / 180))).toBeCloseTo((STAGE_LIMIT + APEX_HEIGHT) / WORLD_SCALE, 12)
    // The default far sphere reaches 4.0981 below the apex and must fit above that rim.
    expect(rimDown(Math.tan(30 * Math.PI / 180))).toBeGreaterThan(4.0981)
    for (let alpha = 20; alpha <= 38; alpha++) {
      const tan = Math.tan(alpha * Math.PI / 180)
      expect(rimDown(tan) * tan * WORLD_SCALE).toBeLessThanOrEqual(RIM_RADIUS + 1e-12)
      expect(-RIM_UP * tan * WORLD_SCALE).toBeLessThanOrEqual(RIM_RADIUS)
    }
  })

  it('is deterministic and averages well under 8 ms per tick', () => {
    const startPhase = START * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { beta: 10, alpha: 35, offset: 0.6 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const phase = (i / 25) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours and shows every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of [0, START, 0.5]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('draws the theorem itself in the entry frame: equal tangents, a section on both surfaces, foci on the plane', () => {
    const state = stateOf(lesson.defaults, START)
    const { geometry, point } = state
    const frame = lesson.build(lesson.defaults, START * TAU)

    // Two straight cyan segments leave P: one to F₁, one up the generator to the near circle. Same length.
    const cyan = frame.lines.filter(line => line.color === CYAN && line.points.length === 2 && line.opacity === 1)
    const rose = frame.lines.filter(line => line.color === ROSE && line.points.length === 2 && line.opacity === 1)
    expect(cyan).toHaveLength(2)
    expect(rose).toHaveLength(2)
    for (const line of cyan) expect(length(line.points) / WORLD_SCALE).toBeCloseTo(point!.pf1, 10)
    for (const line of rose) expect(length(line.points) / WORLD_SCALE).toBeCloseTo(point!.pf2!, 10)
    expect((length(cyan[0].points) + length(rose[0].points)) / WORLD_SCALE).toBeCloseTo(geometry.slantGap!, 10)

    // The amber section is one closed curve lying on the cone and on the cutting plane.
    const amber = frame.lines.filter(line => line.color === AMBER)
    expect(amber).toHaveLength(1)
    const tan = geometry.sinA / geometry.cosA
    for (const world of amber[0].points) {
      const [x, y, z] = toModel(world)
      expect(x * x + y * y - z * z * tan * tan).toBeCloseTo(0, 10)
      expect(x * geometry.normal[0] + z * geometry.normal[2]).toBeCloseTo(geometry.offset, 10)
    }
    const amberPoints = amber[0].points
    expect(Math.hypot(...amberPoints[0].map((v, i) => v - amberPoints[amberPoints.length - 1][i]))).toBeLessThan(1e-9)

    // P, both foci and both tangent points are marked where the model puts them.
    const dots = frame.points ?? []
    const at = (model: Vec3) => dots.filter(dot => Math.hypot(...dot.position.map((v, i) => v - toWorld(model)[i])) < 1e-9)
    expect(at(point!.point).map(dot => dot.color)).toEqual([LIME])
    expect(at(geometry.sphere1.focus).map(dot => dot.color)).toEqual([CYAN])
    expect(at(geometry.sphere2!.focus).map(dot => dot.color)).toEqual([ROSE])
    expect(at(point!.tangent1).map(dot => dot.color)).toEqual([CYAN])
    expect(at(point!.tangent2!).map(dot => dot.color)).toEqual([ROSE])
    expect(at([0, 0, 0])).toHaveLength(1)
  })

  it('shows one sphere for the parabola and puts the second in the other nappe for the hyperbola', () => {
    const surfacesOf = (params: SpatialParams, color: string) =>
      (lesson.build(params, START * TAU).surfaces ?? []).filter(surface => surface.color === color)
    expect(surfacesOf(presets[2], CYAN)).toHaveLength(1)
    expect(surfacesOf(presets[2], ROSE)).toHaveLength(0)
    const far = surfacesOf(presets[3], ROSE)
    expect(far).toHaveLength(1)
    // Entirely above the apex: the other nappe.
    for (const vertex of far[0].vertices) expect(vertex[1]).toBeGreaterThan(APEX_HEIGHT)
    for (const vertex of surfacesOf(presets[3], CYAN)[0].vertices) expect(vertex[1]).toBeLessThan(APEX_HEIGHT)
    for (const vertex of surfacesOf(lesson.defaults, ROSE)[0].vertices) expect(vertex[1]).toBeLessThan(APEX_HEIGHT)
    // The hyperbola is drawn as two arcs, one on each nappe.
    const amber = lesson.build(presets[3], START * TAU).lines.filter(line => line.color === AMBER)
    expect(amber).toHaveLength(2)
    expect(amber.some(line => line.points.every(p => p[1] > APEX_HEIGHT))).toBe(true)
    expect(amber.some(line => line.points.every(p => p[1] < APEX_HEIGHT))).toBe(true)
  })

  it('reports the worked numbers on entry and for each preset, in agreement with the model', () => {
    const entry = text(lesson.defaults, START)
    expect(entry).toContain('Section and eccentricity e = cos β / cos α: ellipse, e = 0.5774')
    expect(entry).toContain('Focal distances at P (same length unit as d): PF₁ + PF₂ = 1.7321 (PF₁ 1.0591, PF₂ 0.6730)')
    expect(entry).toContain('Slant gap between the tangent circles: T₁T₂ = 1.7321 (circles 0.6340 and 2.3660 from the apex)')
    expect(entry).toContain('Focus to directrix ratio PF₁ / PD₁: 0.5774 (PF₁ 1.0591, PD₁ 1.8344)')

    const circle = text(presets[1], START)
    expect(circle).toContain('circle, e = 0.0000')
    expect(circle).toContain('PF₁ + PF₂ = 1.1547 (PF₁ 0.5774, PF₂ 0.5774)')
    expect(circle).toContain('T₁T₂ = 1.1547 (circles 0.5774 and 1.7321 from the apex)')
    expect(circle).toContain('directrix at infinity, ratio 0.0000')

    const parabola = text(presets[2], 0.2)
    expect(parabola).toContain('parabola, e = 1.0000')
    expect(parabola).toContain('PF₁ = 0.8982 (one sphere, one focus)')
    expect(parabola).toContain('second circle at infinity')
    expect(parabola).toContain('1.0000 (PF₁ 0.8982, PD₁ 0.8982)')
    const parabolaFar = text(presets[2], 0.5)
    expect(parabolaFar.match(/P is at infinity on this generator/g)).toHaveLength(2)

    const hyperbola = text(presets[3], START)
    expect(hyperbola).toContain('hyperbola, e = 1.2022')
    expect(hyperbola).toContain('|PF₁ − PF₂| = 1.8867 (PF₁ 3.4124, PF₂ 1.5257)')
    expect(hyperbola).toContain('T₁T₂ = 1.8867 through the apex (circles 0.6578 and 1.2289 from it)')
    expect(hyperbola).toContain('1.2022 (PF₁ 3.4124, PD₁ 2.8384)')

    // Near vertex of the default ellipse: PF₁ is the near sphere's radius and PF₂ the far one's. The
    // rounded parts add to 1.7320, so the readout must not print them as a sum equal to 1.7321.
    const vertex = text(lesson.defaults, 0)
    expect(vertex).toContain('PF₁ + PF₂ = 1.7321 (PF₁ 0.3660, PF₂ 1.3660)')
    expect(vertex).toContain('0.5774 (PF₁ 0.3660, PD₁ 0.6340)')

    // No readout prints an arithmetic chain "x op y = z" of rounded numbers that could be false as shown.
    const chain = /\d\.\d+\s*\|?\s*[+−/×]\s*\|?\s*\d\.\d+\|?\s*=/
    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items).toHaveLength(4)
        for (const item of items) expect(item.value).not.toMatch(chain)
        const state = stateOf(params, fraction)
        expect(items[0].value).toBe(`${state.geometry.kind}, e = ${fixed(state.geometry.eccentricity, 4)}`)
        if (state.focal) expect(items[1].value).toContain(`= ${fixed(state.focal.value, 4)}`)
        if (state.geometry.slantGap !== null) expect(items[2].value).toContain(`T₁T₂ = ${fixed(state.geometry.slantGap, 4)}`)
        if (state.focusDirectrixRatio !== null) {
          expect(items[3].value.startsWith(`${fixed(state.focusDirectrixRatio, 4)} (`)).toBe(true)
          // The ratio shown is the eccentricity shown.
          expect(fixed(state.focusDirectrixRatio, 4)).toBe(fixed(state.geometry.eccentricity, 4))
        }
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toMatch(/NaN|Infinity|undefined|null/)
        }
      }
    }
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)))
  })

  it('maps the model to the world by a proper rotation with the apex up and the main nappe below it', () => {
    const origin = toWorld([0, 0, 0])
    const axes = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).map(axis => toWorld(axis).map((v, i) => v - origin[i]))
    const [ex, ey, ez] = axes
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(WORLD_SCALE ** 3, 12)
    expect(origin.map(Math.abs)).toEqual([0, APEX_HEIGHT, 0])
    expect(ez[1]).toBeLessThan(0)
    expect(toModel(toWorld([0.3, -0.7, 1.9])).map(v => Number(v.toFixed(12)))).toEqual([0.3, -0.7, 1.9])
  })

  it('renders an accessible plate for every state and lists exactly three stills', () => {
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
      for (const fraction of [0, 0.25, 0.5, START]) {
        const svg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
        const state = stateOf(params, fraction)
        expect(svg).toContain(`eccentricity ${fixed(state.geometry.eccentricity, 4)}`)
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('With cone half-angle 30°, plane angle 60° and apex-to-plane distance 1.00, the section is an ellipse of eccentricity 0.5774 and semi-latus rectum 0.5774.')
    expect(entrySvg).toContain('The spheres of radius 0.3660 and 1.3660 touch the plane at foci 1.0000 apart, and their tangent circles are 1.7321 apart along a generator.')
    expect(entrySvg).toContain('At P, PF₁ + PF₂ = 1.7321 (PF₁ 1.0591, PF₂ 0.6730). PF₁ / PD₁ = 0.5774 (PF₁ 1.0591, PD₁ 1.8344).')
    expect(entrySvg).toContain('>PF₁ + PF₂ = 1.7321 (1.0591, 0.6730)<')

    const hyperbolaSvg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params: presets[3], fraction: START }))
    expect(hyperbolaSvg).toContain('the section is a hyperbola of eccentricity 1.2022 and semi-latus rectum 0.4201')
    expect(hyperbolaSvg).toContain('The spheres of radius 0.4606 and 0.8605 touch the plane at foci 2.2682 apart, and their tangent circles are 1.8867 apart along a generator, measured through the apex.')
    expect(hyperbolaSvg).toContain('|PF₁ − PF₂| = 1.8867 (PF₁ 3.4124, PF₂ 1.5257)')

    // The plate never prints a chain of rounded numbers either (0.3660 + 1.3660 = 1.7321 would be false as shown).
    const chain = /\d\.\d+\s*\|?\s*[+−/×]\s*\|?\s*\d\.\d+\|?\s*=/
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5, START]) {
        expect(renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params, fraction }))).not.toMatch(chain)
      }
    }
    const vertexSvg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(vertexSvg).toContain('PF₁ + PF₂ = 1.7321 (PF₁ 0.3660, PF₂ 1.3660)')

    const parabolaSvg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params: presets[2], fraction: 0.5 }))
    expect(parabolaSvg).toContain('The one sphere, of radius 0.5000, touches the plane at the focus, 0.5774 from the directrix. P is at infinity on this generator.')
    const circleSvg = renderToStaticMarkup(createElement(DandelinSpheresDiagram, { params: presets[1], fraction: START }))
    expect(circleSvg).toContain('touch the plane at the same point, the centre')
    expect(circleSvg).toContain('The directrices are at infinity.')
  })
})
