import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DelaunayParaboloidLiftDiagram } from '../../../../components/lab/spatial/diagrams/delaunay-paraboloid-lift'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { STAGE_RADIUS, analyseSet, liftHeight, liftState, planeHeight } from '../models/delaunay-paraboloid-lift'
import type { SpatialParams, Vec3 } from '../types'
import { GROUND_Y, VERTEX_Y, WORLD_SCALE, lesson, planePatch, stills, toWorld } from './delaunay-paraboloid-lift'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Every corner of the probe square on every point set.
for (const pointSet of [0, 1, 2]) {
  for (const qx of [-0.8, 0.8]) for (const qy of [-0.8, 0.8]) states.push({ qx, qy, pointSet })
}

const fractions = [0, 0.07, 0.12, 0.25, 0.33, 0.49, 0.5, 0.6, 0.75, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Delaunay by paraboloid lift lesson contract', () => {
  it('matches the graduate study entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level?: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'delaunay-paraboloid-lift')
    expect(study).toBeDefined()
    expect(study?.level).toBe('masters')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe('lifting-points-onto-a-paraboloid-triangulates-them')
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(DelaunayParaboloidLiftDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toBeTruthy()
    expect(lesson.explanation.length).toBeGreaterThan(100)
    expect(lesson.limitation.length).toBeGreaterThan(100)
  })

  it('keeps defaults and every preset inside control ranges and satisfies the E2E first-slider contract', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
      if (control.choices) {
        expect(control.step).toBe(1)
        for (const choice of control.choices) expect(Number.isInteger(choice.value)).toBe(true)
        expect(control.choices.map(choice => choice.value)).toEqual([0, 1, 2])
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    expect(lesson.presets[0].params).toEqual(lesson.defaults)
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    const key = firstRange!.key
    expect(lesson.defaults[key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const atDefault = text(lesson.defaults, start)
    const atMax = text({ ...lesson.defaults, [key]: firstRange!.max }, start)
    expect(atMax).not.toBe(atDefault)

    const frameDefault = JSON.stringify(lesson.build(lesson.defaults, start * TAU))
    const frameMax = JSON.stringify(lesson.build({ ...lesson.defaults, [key]: firstRange!.max }, start * TAU))
    expect(frameMax).not.toBe(frameDefault)
  })

  it('builds finite geometry inside ±3 within object budgets for every state and frame', () => {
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
        expect(extent).toBeLessThanOrEqual(3)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const line of frame.lines) {
          expect(line.opacity ?? 1).toBeGreaterThan(0)
          expect(line.opacity ?? 1).toBeLessThanOrEqual(1)
        }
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

  it('is deterministic and averages well under 8 ms per tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { qx: -0.35, qy: 0.6, pointSet: 0 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const phase = (i / 25) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      for (const fraction of fractions) {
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
    // No reflex crease is drawn once the surface is the lower hull.
    const hullFrame = lesson.build(lesson.defaults, TAU)
    expect(hullFrame.lines.some(line => line.color === '#ff7fa8')).toBe(false)
    expect((hullFrame.points ?? []).some(point => point.color === '#ff7fa8')).toBe(false)
  })

  it('reports the worked numbers on entry and responds to the controls and the timeline', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('+0.2036 · outside the circle, lift above the plane')
    expect(entry).toContain('−0.0926 with A = 0.2275, R = 0.5436')
    expect(entry).toContain('0.6435 · flip 6 of 6, 0% folded · lower hull 0.6212')
    expect(entry).toContain('14.62° against 29.12° for Delaunay · 10 triangles, 18 edges')

    const inside = text({ ...lesson.defaults, ...lesson.presets[1].params }, start)
    expect(inside).toContain('−0.2304 · inside the circle, lift below the plane')
    expect(inside).toContain('+0.1048 with A = 0.2275, R = 0.5436')

    const near = text({ ...lesson.defaults, ...lesson.presets[2].params }, start)
    expect(near).toContain('−0.1729 · inside the circle, lift below the plane')
    expect(near).toContain('+0.0609 with A = 0.1762, R = 0.4162')
    expect(near).toContain('0.9066 · flip 5 of 5, 0% folded · lower hull 0.9054')
    expect(near).toContain('25.32° against 25.32° for Delaunay · 11 triangles, 19 edges')

    const ring = text({ ...lesson.defaults, ...lesson.presets[3].params }, start)
    expect(ring).toContain('−0.5721 · inside the circle, lift below the plane')
    expect(ring).toContain('1.0613 · flip 7 of 7, 0% folded · lower hull 1.0302')
    expect(ring).toContain('24.49° against 25.19° for Delaunay · 6 triangles, 13 edges')

    const tent = text(lesson.defaults, 0)
    expect(tent).toContain('0.8867 · flip 1 of 6, 0% folded · lower hull 0.6212')
    expect(tent).toContain('1.60° against 29.12° for Delaunay')

    const mid = text(lesson.defaults, 0.75)
    expect(mid).toContain('0.6324 · flip 6 of 6, 50% folded · lower hull 0.6212')

    const hull = text(lesson.defaults, 1)
    expect(hull).toContain('+0.8583 · outside the circle, lift above the plane')
    expect(hull).toContain('−0.2511 with A = 0.1463, R = 0.3426')
    expect(hull).toContain('0.6212 · flip 6 of 6, 100% folded · lower hull 0.6212')
    expect(hull).toContain('29.12° against 29.12° for Delaunay')

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        const state = liftState({ qx: params.qx, qy: params.qy, pointSet: params.pointSet }, fraction)
        // Readouts are the model's numbers, formatted.
        expect(items[0].value.includes('inside the circle')).toBe(state.probe.inside)
        expect(items[1].value).toContain(`A = ${state.watched.area.toFixed(4)}`)
        expect(items[2].value.startsWith(state.volume.toFixed(4))).toBe(true)
        expect(items[3].value.startsWith(`${state.minAngle.toFixed(2)}°`)).toBe(true)
        expect(items[3].value).toContain(`${state.analysis.triangleCount} triangles, ${state.analysis.edgeCount} edges`)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
        }
      }
    }
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)))
  })

  it('maps the model to the world by a proper rotation and one scale, with the lifted height pointing up', () => {
    const origin = toWorld([0, 0, 0])
    const axis = (v: Vec3): Vec3 => {
      const w = toWorld(v)
      return [w[0] - origin[0], w[1] - origin[1], w[2] - origin[2]]
    }
    const [ex, ey, ez] = [axis([1, 0, 0]), axis([0, 1, 0]), axis([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(WORLD_SCALE ** 3, 10)
    expect(ez).toEqual([0, WORLD_SCALE, 0])
    expect(ex).toEqual([WORLD_SCALE, 0, 0])
    expect(origin[1]).toBe(VERTEX_Y)
    expect(VERTEX_Y - GROUND_Y).toBeCloseTo(0.85, 12)
    expect(WORLD_SCALE * STAGE_RADIUS).toBeLessThanOrEqual(3)
    expect(VERTEX_Y + WORLD_SCALE * STAGE_RADIUS ** 2).toBeLessThanOrEqual(3)
  })

  it('draws the cutting plane only inside the bowl, with its edge on the lifted circle or the rim', () => {
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5, 1]) {
        const state = liftState({ qx: params.qx, qy: params.qy, pointSet: params.pointSet }, fraction)
        for (const sample of planePatch(state)) {
          const z = planeHeight(state.watched.plane, sample.p)
          expect(Math.hypot(sample.p[0], sample.p[1])).toBeLessThanOrEqual(STAGE_RADIUS + 1e-9)
          expect(z).toBeLessThanOrEqual(STAGE_RADIUS ** 2 + 1e-9)
          // Inside the circle the plane is above the paraboloid; on the circle the two meet.
          expect(z).toBeGreaterThanOrEqual(liftHeight(sample.p) - 1e-9)
          if (sample.onCircle) expect(z).toBeCloseTo(liftHeight(sample.p), 9)
          else expect(z).toBeCloseTo(STAGE_RADIUS ** 2, 9)
        }
      }
    }
  })

  it('renders an accessible plate for every state and defines the three stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const svg = renderToStaticMarkup(createElement(DelaunayParaboloidLiftDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
        expect(svg).toContain(`All ${analyseSet(params.pointSet).all.length} triangulations`)
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(DelaunayParaboloidLiftDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(entrySvg).toContain('With 9 points, 6 on the hull, every triangulation has 10 triangles and 18 edges, and this set has 380 triangulations.')
    expect(entrySvg).toContain('Flip 6 of 6 is 0% folded: the lifted surface holds volume 0.6435 against 0.6212 for the lower hull')
    expect(entrySvg).toContain('minimum angle 14.62° against 29.12° for Delaunay')
    expect(entrySvg).toContain('InCircle +0.1341 and moves the quadrilateral&#x27;s smallest angle from 14.62° to 49.97°; the vertex across the watched triangle&#x27;s edge has height −0.2946.')
    expect(entrySvg).toContain('The query point is outside the watched circle with height +0.2036 and InCircle −0.0926.')

    const ringSvg = renderToStaticMarkup(createElement(DelaunayParaboloidLiftDiagram, { params: { ...lesson.defaults, ...lesson.presets[3].params }, fraction: 1 }))
    expect(ringSvg).toContain('With 8 points, 8 on the hull, every triangulation has 6 triangles and 13 edges, and this set has 132 triangulations.')
    expect(ringSvg).toContain('Flip 7 of 7 is 100% folded: the lifted surface holds volume 1.0302 against 1.0302 for the lower hull')
  })
})
