import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CyclohexanePuckerSphereDiagram } from '../../../../components/lab/spatial/diagrams/cyclohexane-pucker-sphere'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams, Vec3 } from '../types'
import {
  RING_CENTRE,
  RING_SCALE,
  SPHERE_CENTRE,
  SPHERE_SCALE,
  lesson,
  ringToWorld,
  sphereDirection,
  stills,
} from './cyclohexane-pucker-sphere'

// The ring solver is cheap, but these sweeps share the machine with other suites.
vi.setConfig({ testTimeout: 30000 })

const TAU = 2 * Math.PI
const ROSE = '#f472b6'
const AMBER = '#ffc46b'
const TEAL = '#4ce0c6'

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Inverted chair, an envelope, a point between landmarks, and the corners of the amplitude range.
  { theta: 180, phi: 90, Q: 0.625 },
  { theta: 54.7, phi: 0, Q: 0.625 },
  { theta: 72, phi: 203, Q: 0.71 },
  { theta: 90, phi: 45, Q: 0.9 },
  { theta: 129.2, phi: 330, Q: 0.3 },
  { theta: 0, phi: 0, Q: 0.9 },
  { theta: 180, phi: 360, Q: 0.3 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}

const fractions = [0, 0.125, 0.25, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('Cyclohexane on the puckering sphere lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and first range slider', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'cyclohexane-pucker-sphere')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.slug).toBe('cyclohexane-pucker-sphere')
    expect(lesson.blogSlug).toBe('a-six-membered-ring-flips-across-a-sphere-of-shapes')
    expect(lesson.title).toBe('Cyclohexane on the puckering sphere')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(CyclohexanePuckerSphereDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('Animation timeline')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation).toContain('not an energy surface')

    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('theta')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    for (const control of lesson.controls) expect(control.unit).toBeTruthy()
  })

  it('keeps defaults and every preset inside the control ranges and on the slider steps', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const stepsFromMin = (params[control.key] - control.min) / control.step
        expect(Math.abs(stepsFromMin - Math.round(stepsFromMin))).toBeLessThan(1e-6)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry inside ±3 within the object budgets for every state and frame', () => {
    let worst = 0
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
        worst = Math.max(worst, extent)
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
    expect(worst).toBeGreaterThan(2)
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { theta: 180, phi: 37, Q: 0.9 }
    lesson.build(heavy, 0.5)
    // Every frame below is a fresh solve (distinct fractions, so the model's memo never hits).
    // The fastest of eight 20-frame batches is the cost of the code; slower batches measure a busy machine.
    let fastest = Infinity
    for (let batch = 0; batch < 8; batch++) {
      const started = performance.now()
      for (let i = 0; i < 20; i++) {
        const f = (i + batch / 9) / 20
        lesson.build(heavy, f * TAU)
        lesson.readouts(heavy, f)
      }
      fastest = Math.min(fastest, (performance.now() - started) / 20)
    }
    expect(fastest).toBeLessThan(8)
  }, 30000)

  it('uses only legend colours, and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.25, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    const entry = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entryItem of lesson.legend) expect(used.has(entryItem.color)).toBe(true)
    expect(lesson.legend).toHaveLength(6)
  })

  it('reports the worked numbers on entry and responds to the first slider, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    expect(start).toBe(1)
    const entry = lesson.readouts(lesson.defaults, start)
    expect(entry.map(item => item.value)).toEqual([
      'θ = 50.8° · φ = 90° · Q = 0.625 Å (q₂ = 0.484 Å, q₃ = +0.395 Å)',
      'half-chair, C2 down and C3 up · 45.2 kJ/mol above the chair (measured ΔH‡)',
      '+0.161, −0.403, +0.403, −0.161, −0.081, +0.081 Å',
      '105.6° to 118.5° · amber 16.6°, teal 58.7°',
    ])
    // The workbench omits the fraction before the first tick; that must be the entry frame too.
    expect(lesson.readouts(lesson.defaults).map(item => item.value)).toEqual(entry.map(item => item.value))

    // E2E contract: the FIRST slider (θ) at its maximum changes both the readouts and the 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxedText = readoutText(maxed, start)
    expect(maxedText).not.toBe(readoutText(lesson.defaults, start))
    expect(maxedText).toContain('θ = 180° · φ = 90° · Q = 0.625 Å (q₂ = 0.000 Å, q₃ = −0.625 Å)')
    expect(maxedText).toContain('inverted chair, odd carbons down · 0 kJ/mol, the reference')
    expect(maxedText).toContain('−0.255, +0.255, −0.255, +0.255, −0.255, +0.255 Å')
    expect(maxedText).toContain('109.5° to 109.5° · amber 70.5°, teal 0.0°')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    const preset = (index: number) => lesson.readouts({ ...lesson.defaults, ...lesson.presets[index].params }, start).map(item => item.value)
    expect(preset(0)).toEqual([
      'θ = 0° · φ = 90° · Q = 0.625 Å (q₂ = 0.000 Å, q₃ = +0.625 Å)',
      'chair, odd carbons up · 0 kJ/mol, the reference',
      '+0.255, −0.255, +0.255, −0.255, +0.255, −0.255 Å',
      '109.5° to 109.5° · amber 0.0°, teal 70.5°',
    ])
    expect(preset(1)).toEqual(entry.map(item => item.value))
    expect(preset(2)).toEqual([
      'θ = 90° · φ = 90° · Q = 0.838 Å (q₂ = 0.838 Å, q₃ = +0.000 Å)',
      'twist-boat, axis through C1 and C4 · 23.0 kJ/mol above the chair (measured)',
      '+0.000, −0.419, +0.419, +0.000, −0.419, +0.419 Å',
      '109.5° to 109.5° · amber 39.7°, teal 39.7°',
    ])
    expect(preset(3)).toEqual([
      'θ = 90° · φ = 0° · Q = 0.833 Å (q₂ = 0.833 Å, q₃ = +0.000 Å)',
      'boat, C1 and C4 up · 27 to 31 kJ/mol above the chair (textbook range)',
      '+0.481, −0.240, −0.240, +0.481, −0.240, −0.240 Å',
      '109.5° to 109.5° · amber 19.5°, teal 90.0°',
    ])

    // Timeline: fraction 0 is the θ = 0° chair whatever the sliders say; 0.5 is halfway down the meridian.
    const atPole = readoutText(lesson.defaults, 0)
    expect(atPole).toContain('θ = 0° · φ = 90° · Q = 0.625 Å')
    expect(atPole).toContain('chair, odd carbons up · 0 kJ/mol, the reference')
    expect(atPole).toContain('amber 0.0°, teal 70.5°')
    const halfway = readoutText(lesson.defaults, 0.5)
    expect(halfway).toContain('θ = 25.4° · φ = 90°')
    // 25.4° is 25.37° from the half-chair and 25.40° from the chair, so the half-chair is the nearer landmark.
    expect(halfway).toContain('25.4° of arc from the half-chair, C2 down and C3 up · no literature value between landmarks')
    expect(readoutText(lesson.defaults, 0.25)).toContain('12.7° of arc from the chair, odd carbons up · no literature value between landmarks')
    expect(readoutText({ theta: 180, phi: 90, Q: 0.625 }, 0.5)).toContain('twist-boat, axis through C1 and C4')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.5 * TAU)))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.5 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

    // φ and Q move the readouts and the frame as well.
    for (const control of lesson.controls) {
      const moved = { ...lesson.defaults, [control.key]: control.max }
      expect(readoutText(moved, start)).not.toBe(readoutText(lesson.defaults, start))
    }
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, phi: 30 }, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, Q: 0.9 }, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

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
          expect(item.value).not.toContain('-0.000')
        }
      }
    }
  })

  it('places the sphere and the ring by proper rotations with the pole and the ring axis along +Y', () => {
    // Sphere: θ = 0 is straight up, the equator is horizontal, and φ runs counter-clockwise seen from above.
    expect(sphereDirection(0, 0)[1]).toBeCloseTo(1, 12)
    expect(sphereDirection(180, 77)[1]).toBeCloseTo(-1, 12)
    expect(sphereDirection(90, 123)[1]).toBeCloseTo(0, 12)
    const a = sphereDirection(90, 0)
    const b = sphereDirection(90, 90)
    // Counter-clockwise from above (+Y towards the viewer) means a × b points up.
    expect(a[2] * b[0] - a[0] * b[2]).toBeCloseTo(1, 12)
    for (const [theta, phi] of [[30, 10], [90, 200], [140, 355]]) expect(Math.hypot(...sphereDirection(theta, phi))).toBeCloseTo(1, 12)

    // Ring: a similarity of scale RING_SCALE with determinant +1 that sends the model z axis to +Y.
    const origin = ringToWorld([0, 0, 0])
    expect(origin).toEqual(RING_CENTRE)
    const [ex, ey, ez] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[])
      .map(axis => ringToWorld(axis).map((value, i) => (value - origin[i]) / RING_SCALE) as Vec3)
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBeCloseTo(1, 12)
    expect(Math.hypot(...ex)).toBeCloseTo(1, 12)
    expect(Math.hypot(...ey)).toBeCloseTo(1, 12)
  })

  it('draws the rose point at radius Q on the sphere and the ring with 1.53 Å bonds', () => {
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const rose = (frame.points ?? []).filter(point => point.color === ROSE)
        // Path dots, then the point on the sphere, then carbon C1.
        const marker = rose[rose.length - 2].position
        expect(distance(marker, SPHERE_CENTRE)).toBeCloseTo(SPHERE_SCALE * params.Q, 9)
        const theta = (params.theta * fraction * Math.PI) / 180
        expect(marker[1] - SPHERE_CENTRE[1]).toBeCloseTo(SPHERE_SCALE * params.Q * Math.cos(theta), 9)

        const ring = frame.lines.find(line => line.points.length === 7 && line.opacity === 1 && line.color !== ROSE)!
        expect(ring).toBeDefined()
        for (let j = 0; j < 6; j++) expect(distance(ring.points[j], ring.points[j + 1]) / RING_SCALE).toBeCloseTo(1.53, 9)
        expect(distance(ring.points[0], ring.points[6])).toBe(0)
        // Twelve substituent bonds, six of each colour, one of each on every carbon.
        const amber = frame.lines.filter(line => line.color === AMBER)
        const teal = frame.lines.filter(line => line.color === TEAL)
        expect(amber).toHaveLength(6)
        expect(teal).toHaveLength(6)
        for (let j = 0; j < 6; j++) {
          expect(amber.filter(line => distance(line.points[0], ring.points[j]) < 1e-12)).toHaveLength(1)
          expect(teal.filter(line => distance(line.points[0], ring.points[j]) < 1e-12)).toHaveLength(1)
        }
      }
    }
    // In the θ = 0° chair amber is vertical; in the θ = 180° chair teal is.
    const vertical = (color: string, params: SpatialParams) => lesson.build(params, TAU).lines
      .filter(line => line.color === color)
      .map(line => Math.abs(line.points[1][1] - line.points[0][1]) / distance(line.points[0], line.points[1]))
    for (const value of vertical(AMBER, { theta: 0, phi: 90, Q: 0.625 })) expect(value).toBeCloseTo(1, 4)
    // Q = 0.625 Å is 0.0004 Å off the exact tetrahedral chair, so the equatorial slope is 1/3 to three places.
    for (const value of vertical(TEAL, { theta: 0, phi: 90, Q: 0.625 })) expect(value).toBeCloseTo(1 / 3, 3)
    for (const value of vertical(TEAL, { theta: 180, phi: 90, Q: 0.625 })) expect(value).toBeCloseTo(1, 4)
    for (const value of vertical(AMBER, { theta: 180, phi: 90, Q: 0.625 })) expect(value).toBeCloseTo(1 / 3, 3)
  })

  it('renders a valid ink-on-paper plate and validates all stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills).toHaveLength(3)
    expect(stills.filter(still => still.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(still => still.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
    }

    const entrySvg = renderToStaticMarkup(createElement(CyclohexanePuckerSphereDiagram, { params: lesson.defaults, fraction: 1 }))
    expect(entrySvg).toContain('role="img"')
    expect(entrySvg).toContain('At θ = 50.8°, φ = 90° and Q = 0.625 Å the ring is the half-chair, C2 down and C3 up')
    expect(entrySvg).toContain('heights z₁ to z₆ of +0.161, −0.403, +0.403, −0.161, −0.081, +0.081 Å above the mean plane')
    expect(entrySvg).toContain('half-chair 45.2 kJ/mol at θ = 50.8°, twist-boat 23.0 kJ/mol at θ = 90°, boats 27 to 31 kJ/mol on the equator')
    expect(entrySvg).toContain('The Eyring rate out of the chair at 298 K is 3.1 × 10⁵ per second')
    expect(entrySvg).toContain('The curve between the marked values is a guide, not a calculation')
    expect(entrySvg).toContain('Flip path and ring heights')
    expect(entrySvg).not.toContain('NaN')
    expect(entrySvg).not.toContain('Infinity')

    const twistSvg = renderToStaticMarkup(createElement(CyclohexanePuckerSphereDiagram, { params: { theta: 90, phi: 90, Q: 0.838 }, fraction: 1 }))
    expect(twistSvg).toContain('At θ = 90°, φ = 90° and Q = 0.838 Å the ring is the twist-boat, axis through C1 and C4')
    expect(twistSvg).toContain('+0.000, −0.419, +0.419, +0.000, −0.419, +0.419 Å')

    const midSvg = renderToStaticMarkup(createElement(CyclohexanePuckerSphereDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(midSvg).toContain('At θ = 25.4°, φ = 90° and Q = 0.625 Å the ring is 25.4° of arc from the half-chair, C2 down and C3 up')
    expect(midSvg).not.toBe(entrySvg)

    for (const params of states) {
      for (const fraction of [0, 0.25, 1]) {
        const markup = renderToStaticMarkup(createElement(CyclohexanePuckerSphereDiagram, { params, fraction }))
        expect(markup).not.toContain('NaN')
        expect(markup).not.toContain('Infinity')
      }
    }
  })
})
