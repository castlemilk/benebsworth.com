// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Geometry, Mark, Point, Study } from './definition'
import {
  clipSegmentToPolygon,
  closedSpline,
  compoundFill,
  contourHatch,
  crossHatchPolygon,
  cubicSpline,
  dotMark,
  pointInPolygon,
  shadedFaces,
  stipplePolygon,
  variableRibbon,
  type Face3D,
} from './engraving'
import { geometryFor } from './model'
import { geometryMarkup, presetAppearance, renderStudySvg } from './render'

const parse = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml')
const wrap = (marks: Mark[]): Study => ({
  id: 'engraving-fixture',
  title: 'Engraving fixture',
  category: 'Illustration',
  provenance: 'illustrative',
  description: 'Fixture for procedural engraving and extended mark primitives.',
  basis: 'Pure deterministic geometry test fixture.',
  tags: ['engraving'],
  aliases: ['engraving test'],
  parameters: [],
  model: () => ({ marks }),
})

describe('extended mark grammar and validation', () => {
  it('supports mist/deep tones, hairline strokes, dashed/dotted styles and filled stipple circles', () => {
    const marks: Mark[] = [
      dotMark([160, 120], 2.5, 'ink', 'deep'),
      dotMark([140, 120], 1.5, 'accent', 'mist'),
      { kind: 'line', points: [[40, 60], [280, 60]], role: 'ink', stroke: 'hairline', dash: 'dashed' },
      { kind: 'line', points: [[40, 80], [280, 80]], role: 'guide', stroke: 'fine', dash: 'dotted' },
      closedSpline([[100, 100], [220, 100], [220, 180], [100, 180]], 'accent', { paint: 'fill', tone: 'deep' }),
    ]
    const svg = renderStudySvg(wrap(marks), {}, presetAppearance('engraving', 'light'))
    const doc = parse(svg)
    expect(doc.querySelector('parsererror,script,image,filter')).toBeNull()
    const circles = [...doc.querySelectorAll('circle')]
    expect(circles).toHaveLength(2)
    expect(circles[0].getAttribute('stroke')).toBe('none')
    expect(circles[0].getAttribute('fill-opacity')).toBe('0.62')
    expect(circles[1].getAttribute('fill-opacity')).toBe('0.07')
    const lines = [...doc.querySelectorAll('polyline')]
    expect(lines[0].getAttribute('stroke-dasharray')).toBeTruthy()
    expect(lines[1].getAttribute('stroke-dasharray')).toBeTruthy()
    expect(Number(lines[0].getAttribute('stroke-width'))).toBeCloseTo(1.8 * 0.22, 3)
  })

  it('rejects invalid stroke tiers, dash styles, circle tones and mixed fill/stroke attributes', () => {
    const bad: Geometry['marks'][] = [
      [{ kind: 'line', points: [[40, 40], [80, 80]], role: 'ink', stroke: 'ultra' as never }],
      [{ kind: 'line', points: [[40, 40], [80, 80]], role: 'ink', dash: 'wavy' as never }],
      [{ kind: 'circle', center: [80, 80], radius: 5, role: 'ink', paint: 'fill', stroke: 'fine' } as never],
      [{ kind: 'circle', center: [80, 80], radius: 5, role: 'ink', paint: 'fill', dash: 'dashed' } as never],
      [{ kind: 'circle', center: [80, 80], radius: 5, role: 'ink', paint: 'fill', tone: 'solid' as never }],
      [{ kind: 'circle', center: [80, 80], radius: 5, role: 'ink', paint: 'stroke', tone: 'wash' } as never],
    ]
    for (const marks of bad) {
      expect(() => geometryFor(wrap(marks))).toThrow()
      expect(() => geometryMarkup({ marks })).toThrow()
    }
  })
})

describe('procedural engraving and 3D-to-2D geometry engine', () => {
  const concaveL: Point[] = [
    [60, 40],
    [160, 40],
    [160, 100],
    [240, 100],
    [240, 200],
    [60, 200],
  ]

  it('clips segments and parallel hatching strictly inside concave polygons', () => {
    expect(pointInPolygon([100, 80], concaveL)).toBe(true)
    expect(pointInPolygon([200, 70], concaveL)).toBe(false)
    const spans = clipSegmentToPolygon([40, 70], [260, 70], concaveL, 0.5)
    expect(spans).toHaveLength(1)
    expect(spans[0][0][0]).toBeGreaterThanOrEqual(60)
    expect(spans[0][1][0]).toBeLessThanOrEqual(160)

    const hatches = crossHatchPolygon(concaveL, {
      angle: Math.PI / 4,
      spacing: 6,
      density: ([x]) => (x - 60) / 180,
      threshold: 0.2,
    })
    expect(hatches.length).toBeGreaterThan(10)
    for (const mark of hatches) {
      expect(mark.kind).toBe('line')
      if (mark.kind === 'line') {
        const mid: Point = [(mark.points[0][0] + mark.points[1][0]) / 2, (mark.points[0][1] + mark.points[1][1]) / 2]
        expect(pointInPolygon(mid, concaveL)).toBe(true)
      }
    }
  })

  it('generates deterministic, strictly interior R2 stipple fields bounded by maxDots', () => {
    const a = stipplePolygon(concaveL, { samples: 200, maxDots: 40, density: () => 0.9 })
    const b = stipplePolygon(concaveL, { samples: 200, maxDots: 40, density: () => 0.9 })
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(10)
    expect(a.length).toBeLessThanOrEqual(40)
    for (const mark of a) {
      expect(mark.kind).toBe('circle')
      if (mark.kind === 'circle') {
        expect(mark.paint).toBe('fill')
        expect(pointInPolygon(mark.center, concaveL)).toBe(true)
      }
    }
  })

  it('builds bounded cubic splines, variable ribbons, contour hatches and compound cutouts', () => {
    const spline = cubicSpline([[40, 120], [100, 40], [200, 200], [280, 120]], 'ink', { stroke: 'fine' })
    const ribbon = variableRibbon((t) => [40 + 240 * t, 120 + 30 * Math.sin(t * Math.PI)], (t) => 10 * (1 - 0.7 * t), 'accent', { tone: 'shade' })
    const contour = contourHatch((u, v) => [60 + 200 * u, 60 + 120 * v], { lines: 6, steps: 10 })
    const cutout = compoundFill([[[60, 60], [260, 60], [260, 180], [60, 180]], [[110, 90], [210, 90], [210, 150], [110, 150]]], 'ink', { tone: 'wash' })
    const marks: Mark[] = [spline, ...ribbon, ...contour, cutout]
    expect(() => geometryFor(wrap(marks))).not.toThrow()
    expect(renderStudySvg(wrap(marks))).toContain('fill-rule="evenodd"')
  })

  it('culls back-faces, painter-sorts and quantizes Lambert shading in shadedFaces', () => {
    const s = 40
    const faces: Face3D[] = [
      // Front face (+z, counter-clockwise in screen space -> negative signed area)
      { vertices: [[-s, -s, s], [-s, s, s], [s, s, s], [s, -s, s]], role: 'ink', striations: 3 },
      // Back face (-z, opposite winding)
      { vertices: [[-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s]], role: 'ink' },
    ]
    const marks = shadedFaces(faces, { yaw: 0, pitch: 0, center: [160, 120], scale: 1 }, { cullBackfaces: true })
    // Only the front face should survive culling: 1 fill + 3 striations + 1 outline = 5 marks
    expect(marks).toHaveLength(5)
    expect(() => geometryFor(wrap(marks))).not.toThrow()
  })
})
