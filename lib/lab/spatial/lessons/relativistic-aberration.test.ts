import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RelativisticAberrationDiagram } from '../../../../components/lab/spatial/diagrams/relativistic-aberration'
import { GRADUATE_STUDIES } from '../graduate-studies'
import {
  DEG,
  STAR_COUNT,
  aberrationState,
  apparentAngle,
  coneHalfAngle,
  directionAt,
  dopplerFromRest,
  headOnDoppler,
  lorentzFactor,
  noShiftApparentAngle,
  noShiftRestAngle,
  starField,
} from '../models/relativistic-aberration'
import type { SpatialParams } from '../types'
import { GRID_CIRCLES_DEG, SKY_RADIUS, lesson, stills } from './relativistic-aberration'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Corners: fastest and slowest speed with the source on either pole, in both placements.
  { beta: 0.99, source: 0, plot: 1 },
  { beta: 0.99, source: 180, plot: 1 },
  { beta: 0.99, source: 180, plot: 0 },
  { beta: 0, source: 0, plot: 1 },
  { beta: 0, source: 180, plot: 0 },
  { beta: 0.37, source: 7, plot: 1 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.1, 0.25, 0.4, 0.5, 0.62, 0.75, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const start = lesson.inspectionStart ?? 0
/** The sweeps over every state and fraction take about half a second, but 5 s was not enough on a heavily loaded machine. */
const SWEEP_TIMEOUT_MS = 30_000

describe('Relativistic aberration lesson contract', () => {
  it('matches the collection entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string; level: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'relativistic-aberration')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.blogSlug).toBe('at-ninety-percent-of-light-speed-the-sky-crowds-ahead')
    expect(study?.level).toBe('university')
    expect(lesson.title).toBe('Relativistic aberration and Doppler beaming')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(RelativisticAberrationDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('rapidity')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(100)
    expect(new Set(lesson.legend.map(entry => entry.color)).size).toBe(lesson.legend.length)
  })

  it('keeps defaults and every preset inside control ranges and satisfies the first-slider contract', () => {
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())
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
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
    }
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(lesson.controls[0]).toBe(firstSlider)
    expect(firstSlider?.key).toBe('beta')
    expect(lesson.defaults.beta).toBeLessThan(firstSlider!.max)
    const maxParams = { ...lesson.defaults, beta: firstSlider!.max }
    expect(readoutText(maxParams, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(maxParams, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('builds finite geometry inside ±3 within object budgets across every state and frame', () => {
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
        for (const point of frame.points ?? []) expect(point.size).toBeGreaterThan(0)
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(160)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(200)
      }
    }
  }, SWEEP_TIMEOUT_MS)

  it('is deterministic and averages well under 8 ms per frame', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, start * TAU))).toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    const heavy = { beta: 0.99, source: 150, plot: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 24
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    const coloursOf = (frame: ReturnType<typeof lesson.build>) => [
      ...frame.lines.map(line => line.color),
      ...(frame.points ?? []).map(point => point.color),
      ...(frame.surfaces ?? []).map(surface => surface.color),
    ]
    for (const params of states) {
      for (const fraction of fractions) {
        for (const color of coloursOf(lesson.build(params, fraction * TAU))) expect(legend.has(color)).toBe(true)
      }
    }
    const used = new Set(coloursOf(lesson.build(lesson.defaults, start * TAU)))
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  }, SWEEP_TIMEOUT_MS)

  it('marks the cruise cone with a dashed violet circle at every frame, so the cruise speed shows even at rest', () => {
    const violet = lesson.legend.find(entry => entry.label.startsWith('Velocity'))!.color
    const onSkySphere = (line: { points: readonly (readonly number[])[] }) => line.points.every(point => Math.abs(Math.hypot(point[0], point[1], point[2]) - SKY_RADIUS) < 1e-9)
    for (const beta of [0.3, 0.9, 0.99]) {
      for (const fraction of [0, 0.25, start, 1]) {
        const dashes = lesson.build({ beta, source: 90, plot: 1 }, fraction * TAU).lines.filter(line => line.color === violet && line.points.length === 3 && onSkySphere(line))
        expect(dashes.length).toBeGreaterThan(12)
        for (const dash of dashes) for (const point of dash.points) expect(point[0]).toBeCloseTo(SKY_RADIUS * beta, 10)
      }
      // In the rest-frame plot the sky is not boosted, so there is no cruise cone to mark.
      expect(lesson.build({ beta, source: 90, plot: 0 }, 0).lines.filter(line => line.color === violet && line.points.length === 3 && onSkySphere(line))).toHaveLength(0)
    }
    // At rest a faster cruise speed changes the drawing.
    expect(JSON.stringify(lesson.build({ beta: 0.99, source: 90, plot: 1 }, TAU))).not.toBe(JSON.stringify(lesson.build({ beta: 0.9, source: 90, plot: 1 }, TAU)))
  })

  it('places the stars, the cone and the no-shift circle where the model says', () => {
    const colourOf = (label: string) => lesson.legend.find(entry => entry.label.startsWith(label))!.color
    const violet = colourOf('Velocity')
    const white = colourOf('No-shift')
    for (const beta of [0, 0.6, 0.9, 0.99]) {
      for (const plot of [0, 1]) {
        const frame = lesson.build({ beta, source: 60, plot }, start * TAU)
        const starPoints = (frame.points ?? []).slice(0, STAR_COUNT)
        expect(starPoints).toHaveLength(STAR_COUNT)
        starField().forEach((star, i) => {
          const theta = Math.acos(star[0])
          const azimuth = Math.atan2(star[2], star[1])
          const expected = directionAt(plot ? apparentAngle(theta, beta) : theta, azimuth)
          for (let axis = 0; axis < 3; axis++) expect(starPoints[i].position[axis]).toBeCloseTo(SKY_RADIUS * expected[axis], 10)
        })
        // The violet circle is the image of θ = 90°, and it always encloses exactly half the stars.
        const edge = plot ? coneHalfAngle(beta) : Math.PI / 2
        const circle = frame.lines.find(line => line.color === violet && line.points.length === 65)!
        for (const point of circle.points) expect(point[0]).toBeCloseTo(SKY_RADIUS * Math.cos(edge), 10)
        expect(starPoints.filter(point => point.position[0] > SKY_RADIUS * Math.cos(edge)).length).toBe(72)
        const cone = frame.surfaces![0]
        expect(cone.color).toBe(violet)
        expect(cone.vertices[0]).toEqual([0, 0, 0])
        for (const vertex of cone.vertices.slice(1)) expect(vertex[0]).toBeCloseTo(SKY_RADIUS * Math.cos(edge), 10)
        // The white circle separates the stars with D ≥ 1 from the rest.
        const noShift = plot ? noShiftApparentAngle(beta) : noShiftRestAngle(beta)
        const whiteCircle = frame.lines.find(line => line.color === white)!
        for (const point of whiteCircle.points) expect(point[0]).toBeCloseTo(SKY_RADIUS * Math.cos(noShift), 10)
        if (beta > 0) {
          const blueSide = starPoints.filter(point => point.position[0] > SKY_RADIUS * Math.cos(noShift)).length
          expect(blueSide).toBe(aberrationState({ beta, source: 60 }, start).census.blueshifted)
        }
      }
    }
    // Grid circles at the default entry frame sit at the apparent angles of 15°, 30°, …
    const entry = lesson.build(lesson.defaults, start * TAU)
    const slate = colourOf('Rest-frame grid')
    const gridCircles = entry.lines.filter(line => line.color === slate && line.points.length === 49)
    expect(gridCircles).toHaveLength(GRID_CIRCLES_DEG.length)
    gridCircles.forEach((line, i) => {
      expect(line.points[7][0]).toBeCloseTo(SKY_RADIUS * Math.cos(apparentAngle(GRID_CIRCLES_DEG[i] * DEG, 0.9)), 10)
    })
    // The highlighted source marker is the last point and sits at the apparent direction.
    const marker = entry.points!.at(-1)!
    const expected = directionAt(apparentAngle(Math.PI / 2, 0.9))
    for (let axis = 0; axis < 3; axis++) expect(marker.position[axis]).toBeCloseTo(SKY_RADIUS * expected[axis], 10)
  })

  it('reports the worked numbers on entry and responds to controls, presets and the timeline', () => {
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('β = 0.900, γ = 2.294, η = 1.472')
    expect(entry).toContain('25.84° half-angle, 5.00% of the sky, 72 of 144 stars')
    expect(entry).toContain('4.359 ahead, 0.229 astern, D = 1 at θ′ = 51.19°')
    expect(entry).toContain('90° → 25.84°, D = 2.294, D² = 5.263, D⁴ = 27.70')
    // Without a fraction the readouts describe the entry frame.
    expect(lesson.readouts(lesson.defaults).map(item => `${item.label}: ${item.value}`).join('\n')).toBe(entry)

    const octave = readoutText({ beta: 0.6, source: 90, plot: 1 }, start)
    expect(octave).toContain('β = 0.600, γ = 1.250, η = 0.693')
    expect(octave).toContain('53.13° half-angle, 20.00% of the sky, 72 of 144 stars')
    expect(octave).toContain('2.000 ahead, 0.500 astern, D = 1 at θ′ = 70.53°')
    expect(octave).toContain('90° → 53.13°, D = 1.250, D² = 1.563, D⁴ = 2.441')

    const fast = readoutText({ beta: 0.99, source: 150, plot: 1 }, start)
    expect(fast).toContain('β = 0.990, γ = 7.089, η = 2.647')
    expect(fast).toContain('8.11° half-angle, 0.50% of the sky, 72 of 144 stars')
    expect(fast).toContain('14.107 ahead, 0.071 astern, D = 1 at θ′ = 29.82°')
    expect(fast).toContain('150° → 29.64°, D = 1.011, D² = 1.022, D⁴ = 1.045')

    // The placement choice redraws the sky but changes no measurement.
    expect(readoutText({ beta: 0.9, source: 90, plot: 0 }, start)).toBe(entry)
    expect(JSON.stringify(lesson.build({ beta: 0.9, source: 90, plot: 0 }, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Timeline: rest, half the rapidity, cruise, braking.
    const atRest = readoutText(lesson.defaults, 0)
    expect(atRest).toContain('β = 0.000, γ = 1.000, η = 0.000')
    expect(atRest).toContain('90.00° half-angle, 50.00% of the sky, 72 of 144 stars')
    expect(atRest).toContain('D = 1 in every direction')
    expect(atRest).toContain('90° → 90.00°, D = 1.000, D² = 1.000, D⁴ = 1.000')
    const half = readoutText(lesson.defaults, 0.25)
    expect(half).toContain('β = 0.627, γ = 1.283, η = 0.736')
    expect(half).toContain('51.19° half-angle, 18.66% of the sky')
    expect(half).toContain('2.088 ahead, 0.479 astern')
    expect(readoutText(lesson.defaults, 0.75)).toBe(half)
    expect(readoutText(lesson.defaults, 1)).toBe(atRest)

    // Extremes of the source slider at the default speed.
    expect(readoutText({ ...lesson.defaults, source: 0 }, start)).toContain('0° → 0.00°, D = 4.359, D² = 19.00, D⁴ = 361.0')
    expect(readoutText({ ...lesson.defaults, source: 180 }, start)).toContain('180° → 180.00°, D = 0.229, D² = 0.05263, D⁴ = 0.002770')
    expect(readoutText({ beta: 0.99, source: 0, plot: 1 }, start)).toContain('D⁴ = 39601')

    // Every readout number is the model's number.
    for (const params of states) {
      for (const fraction of fractions) {
        const state = aberrationState({ beta: params.beta, source: params.source }, fraction)
        const text = readoutText(params, fraction)
        expect(text).toContain(`γ = ${lorentzFactor(state.beta).toFixed(3)}`)
        expect(text).toContain(`${(coneHalfAngle(state.beta) / DEG).toFixed(2)}° half-angle`)
        expect(text).toContain(`${headOnDoppler(state.beta).toFixed(3)} ahead`)
        expect(text).toContain(`→ ${(apparentAngle(params.source * DEG, state.beta) / DEG).toFixed(2)}°`)
        expect(text).toContain(`D = ${dopplerFromRest(params.source * DEG, state.beta).toFixed(3)}`)
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
          expect(item.value).not.toMatch(/e[-+]\d/)
        }
      }
    }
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
      for (const fraction of fractions) {
        const svg = renderToStaticMarkup(createElement(RelativisticAberrationDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const defaultSvg = renderToStaticMarkup(createElement(RelativisticAberrationDiagram, { params: lesson.defaults, fraction: start }))
    expect(defaultSvg).toContain('At β = 0.900 (γ = 2.294, rapidity 1.472)')
    expect(defaultSvg).toContain('a cone of half-angle 25.84°, 5.00% of the sky')
    expect(defaultSvg).toContain('from 4.359 dead ahead to 0.229 astern and equals 1 at θ′ = 51.19°')
    expect(defaultSvg).toContain('rest-frame angle 90° appears at θ′ = 25.84° with D = 2.294')
    expect(defaultSvg).toContain('Half the stars inside 25.84°')
    expect(defaultSvg).toContain('arccos β = 25.84°')
    expect(defaultSvg).toContain('semi-axes γ = 2.294 and 1')

    const fastSvg = renderToStaticMarkup(createElement(RelativisticAberrationDiagram, { params: { beta: 0.99, source: 150, plot: 1 }, fraction: start }))
    expect(fastSvg).toContain('a cone of half-angle 8.11°, 0.50% of the sky')
    expect(fastSvg).toContain('rest-frame angle 150° appears at θ′ = 29.64° with D = 1.011')

    // At every preset and stop, no curve label of the upper panel is covered by the highlighted
    // source's marker, and on the frame a preset opens on, none is crossed by its dashed guide.
    // (The 0.99 label once sat exactly on the "Star from astern" source.) Elsewhere on the timeline
    // a guide may pass behind a label, which is why each label carries a paper halo.
    // Boxes use 5.6 px per character at the 9.5 px label size.
    for (const preset of lesson.presets) {
      for (const stop of lesson.stops ?? []) {
        const svg = renderToStaticMarkup(createElement(RelativisticAberrationDiagram, { params: { ...lesson.defaults, ...preset.params }, fraction: stop.fraction }))
        const marker = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="4.5"/)
        expect(marker).not.toBeNull()
        const cx = Number(marker![1])
        const cy = Number(marker![2])
        const labels = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="(start|end)" font-size="9.5"[^>]*paint-order="stroke"[^>]*>([^<]+)<\/text>/g)]
        expect(labels).toHaveLength(4)
        for (const [, xText, yText, anchor, text] of labels) {
          const width = 5.6 * text.length
          const left = anchor === 'start' ? Number(xText) : Number(xText) - width
          const right = left + width
          const top = Number(yText) - 7.5
          const bottom = Number(yText) + 1.5
          const where = `${preset.label} at ${stop.label}: label ${text}`
          // Marker disc of radius 4.5 against the label box.
          const nearestX = Math.min(right, Math.max(left, cx))
          const nearestY = Math.min(bottom, Math.max(top, cy))
          expect(Math.hypot(cx - nearestX, cy - nearestY), where).toBeGreaterThan(4.5)
          if (stop.fraction !== start) continue
          // Horizontal guide runs from the left axis (x = 44) to the marker at height cy.
          expect(cy > top && cy < bottom && cx > left, where).toBe(false)
          // Vertical guide runs from the bottom axis (y = 128) up to the marker at x = cx.
          expect(cx > left && cx < right && cy < bottom, where).toBe(false)
        }
      }
    }

    const restSvg = renderToStaticMarkup(createElement(RelativisticAberrationDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(restSvg).toContain('The Doppler factor is 1 in every direction.')
    expect(restSvg).toContain('Half the stars inside 90.00°')
  }, SWEEP_TIMEOUT_MS)
})
