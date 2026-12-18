import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SymmetricalComponentsDiagram } from '../../../../components/lab/spatial/diagrams/symmetrical-components'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { healthyPhaseVoltage, symState } from '../models/symmetrical-components'
import type { SpatialParams } from '../types'
import {
  CURRENT_SCALE,
  LANE_Y,
  VOLTAGE_SCALE,
  WIRE_Z,
  X_MAX,
  X_MIN,
  lesson,
  scaleOf,
  stills,
  xOfFraction,
} from './symmetrical-components'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Every fault type in both quantities, at the corners of the two sliders.
for (const fault of [0, 1, 2, 3]) {
  for (const quantity of [0, 1]) {
    states.push(
      { ratio: 0.25, fault, rf: 0, quantity },
      { ratio: 6, fault, rf: 0.3, quantity },
      { ratio: 0.25, fault, rf: 0.3, quantity },
      { ratio: 1, fault, rf: 0.05, quantity },
    )
  }
}

const fractions = [0, 0.1, 0.25, 0.375, 0.5, 0.625, 0.8, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const plate = (params: SpatialParams, fraction: number) =>
  renderToStaticMarkup(createElement(SymmetricalComponentsDiagram, { params, fraction }))

describe('Symmetrical components lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'symmetrical-components')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study!.slug)
    expect(lesson.blogSlug).toBe(study!.blogSlug)
    expect(lesson.blogSlug).toBe('any-unbalanced-three-phase-fault-is-three-balanced-sets')
    expect(lesson.title).toBe('Symmetrical components of a fault')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(SymmetricalComponentsDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.inspectionStart).toBe(0.625)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.timelineLabel).toContain('720°')
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and every preset inside control bounds, on whole steps and valid choices', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(lesson.controls[0]).toBe(firstRange)
    expect(firstRange?.key).toBe('ratio')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(control => control.key).sort())

    for (const control of lesson.controls) {
      if (control.choices) {
        expect(control.step).toBe(1)
        expect(control.choices.map(choice => choice.value)).toEqual(
          Array.from({ length: control.max - control.min + 1 }, (_, i) => control.min + i),
        )
      }
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
  })

  it('builds finite geometry inside ±3 world units within object budgets across every state and frame', () => {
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
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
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
    expect(worst).toBeGreaterThan(2.5)
  })

  it('keeps every lane clear of its neighbours over the whole control range', () => {
    // The largest set and the largest phase quantity the controls can produce, in world units.
    let set = 0
    let total = 0
    for (let ratio = 0.25; ratio <= 6; ratio += 0.25) {
      for (let rf = 0; rf <= 0.3001; rf += 0.05) {
        for (const fault of [0, 1, 2, 3]) {
          for (const quantity of [0, 1]) {
            const state = symState({ ratio, fault, rf, quantity }, 0)
            set = Math.max(set, state.peakSet * scaleOf(quantity))
            total = Math.max(total, state.peakPhase * scaleOf(quantity))
          }
        }
      }
    }
    expect(set).toBeLessThanOrEqual(0.58)
    expect(total).toBeLessThanOrEqual(0.9)
    expect(LANE_Y.positive - LANE_Y.negative).toBeGreaterThanOrEqual(2 * 0.58)
    expect(LANE_Y.negative - LANE_Y.zero).toBeGreaterThanOrEqual(2 * 0.58)
    expect(LANE_Y.zero - LANE_Y.total).toBeGreaterThanOrEqual(0.58 + 0.9)
    expect(LANE_Y.positive + 0.58).toBeLessThanOrEqual(3)
    expect(LANE_Y.total - 0.9).toBeGreaterThanOrEqual(-3)
    expect(CURRENT_SCALE).toBe(0.115)
    expect(VOLTAGE_SCALE).toBe(0.58)
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy: SpatialParams = { ratio: 0.25, fault: 2, rf: 0.3, quantity: 0 }
    lesson.build(heavy, startPhase)
    const started = performance.now()
    for (let i = 0; i < 30; i++) {
      const f = i / 29
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 30).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    expect(legend.size).toBe(lesson.legend.length)
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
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

  it('draws the model: waveform heights, coil handedness and the cursor dots follow the phasors', () => {
    const start = lesson.inspectionStart ?? 0
    const frame = lesson.build(lesson.defaults, start * TAU)
    const xc = xOfFraction(start)
    expect(xOfFraction(0)).toBe(X_MIN)
    expect(xOfFraction(1)).toBe(X_MAX)

    // Twelve cursor dots: per lane, phase c, b, a. Their heights are (2, −1, −1), (2, −1, −1), (2, 2, 2), (6, 0, 0) pu.
    const dots = frame.points ?? []
    expect(dots.length).toBe(12)
    const expected = [[2, -1, -1], [2, -1, -1], [2, 2, 2], [6, 0, 0]]
    const laneY = [LANE_Y.positive, LANE_Y.negative, LANE_Y.zero, LANE_Y.total]
    dots.forEach((dot, index) => {
      const lane = Math.floor(index / 3)
      const phase = 2 - (index % 3)
      expect(dot.position[0]).toBeCloseTo(xc, 12)
      expect((dot.position[1] - laneY[lane]) / CURRENT_SCALE).toBeCloseTo(expected[lane][phase], 10)
      expect(dot.position[2]).toBe(WIRE_Z[phase])
    })

    // The positive coil is right-handed about +x (y then z), the negative coil left-handed.
    const coilOf = (color: string) => frame.lines.find(line => line.color === color && line.points.length === 145)!
    const turn = (points: number[][], y0: number) => {
      const [a, b] = [points[10], points[11]]
      return (a[1] - y0) * b[2] - a[2] * (b[1] - y0)
    }
    expect(turn(coilOf('#4ade80').points, LANE_Y.positive)).toBeGreaterThan(0)
    expect(turn(coilOf('#ff6b7a').points, LANE_Y.negative)).toBeLessThan(0)
    // For this fault the two coils have equal radius, so their sum has no depth at all: a pulsating field.
    const totalCoil = coilOf('#eff8ff')
    for (const point of totalCoil.points) expect(Math.abs(point[2])).toBeLessThan(1e-12)
    expect(Math.max(...totalCoil.points.map(point => point[1] - LANE_Y.total)) / CURRENT_SCALE).toBeCloseTo(4, 6)

    // A voltage frame at X0/X1 = 3 lifts the healthy phases to 1.249 pu, above the 1.00 pu reference lines.
    const rise = lesson.build({ ratio: 3, fault: 0, rf: 0, quantity: 1 }, start * TAU)
    const waves = rise.lines.filter(line => line.points.length === 97)
    expect(waves.length).toBe(12)
    const totalB = waves[10]
    expect(totalB.color).toBe('#55e6d0')
    const peak = Math.max(...totalB.points.map(point => Math.abs(point[1] - LANE_Y.total))) / VOLTAGE_SCALE
    expect(peak).toBeCloseTo(healthyPhaseVoltage(3), 3)
    expect(peak).toBeGreaterThan(1)
  })

  it('satisfies the first-slider E2E contract and reports the worked numbers for every preset', () => {
    const firstRange = lesson.controls.find(control => !control.choices)!
    const start = lesson.inspectionStart ?? 0
    const atDefault = readoutText(lesson.defaults, start)
    const atMaxParams: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const atMax = readoutText(atMaxParams, start)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Entry frame: line-to-ground, X0/X1 = 0.5, currents.
    expect(lesson.readouts(lesson.defaults, start)).toEqual([
      {
        label: 'Fault current against a bolted three-phase fault (5.00 pu)',
        value: '|I_a| = 6.00 pu, all returning through earth · 1.20 × three-phase',
      },
      {
        label: 'Sequence currents into the fault (positive · negative · zero)',
        value: 'I₁ = 2.00∠−90.0° · I₂ = 2.00∠−90.0° · I₀ = 2.00∠−90.0° pu',
      },
      {
        label: 'Unbalance factors and phase magnitudes',
        value: '|I₂|/|I₁| = 100.0% · |I₀|/|I₁| = 100.0% · a 6.00 · b 0.00 · c 0.00 pu',
      },
      {
        label: 'Cursor instant: positive + negative + zero = total',
        value: 'ωt = 450° · a +2.00 +2.00 +2.00 = +6.00 · b −1.00 −1.00 +2.00 = 0.00 · c −1.00 −1.00 +2.00 = 0.00 pu',
      },
    ])

    // First slider at its maximum, X0/X1 = 6.
    expect(atMax).toContain('|I_a| = 1.88 pu, all returning through earth · 0.38 × three-phase')
    expect(atMax).toContain('I₁ = 0.63∠−90.0°')

    // Line-to-line preset.
    const lineToLine = readoutText({ ratio: 0.5, fault: 1, rf: 0, quantity: 0 }, start)
    expect(lineToLine).toContain('|I_b| = |I_c| = 4.33 pu · no earth current · 0.87 × three-phase')
    expect(lineToLine).toContain('I₁ = 2.50∠−90.0° · I₂ = 2.50∠90.0° · I₀ = 0.00 pu')
    expect(lineToLine).toContain('|I₂|/|I₁| = 100.0% · |I₀|/|I₁| = 0.0% · a 0.00 · b 4.33 · c 4.33 pu')
    // The zero-sequence ratio does nothing to a fault with no zero-sequence current.
    expect(readoutText({ ratio: 6, fault: 1, rf: 0, quantity: 0 }, start)).toBe(lineToLine)
    expect(readoutText({ ratio: 0.5, fault: 1, rf: 0, quantity: 0 }, 0.5)).toContain(
      'ωt = 360° · a 0.00 0.00 0.00 = 0.00 · b −2.17 −2.17 0.00 = −4.33 · c +2.17 +2.17 0.00 = +4.33 pu',
    )

    // Line-to-ground on a line, voltages.
    const onLine = readoutText({ ratio: 3, fault: 0, rf: 0, quantity: 1 }, start)
    expect(onLine).toContain('|I_a| = 3.00 pu, all returning through earth · 0.60 × three-phase')
    expect(onLine).toContain('Sequence voltages at the fault point (positive · negative · zero)')
    expect(onLine).toContain('V₁ = 0.800∠0.0° · V₂ = 0.200∠180.0° · V₀ = 0.600∠180.0° pu')
    expect(onLine).toContain('|V₂|/|V₁| = 25.0% · |V₀|/|V₁| = 75.0% · a 0.000 · b 1.249 · c 1.249 pu')
    // Voltages keep three decimals in the cursor sum, so the printed terms add up to the printed total.
    expect(onLine).toContain(
      'ωt = 450° · a 0.000 0.000 0.000 = 0.000 · b +0.693 +0.173 0.000 = +0.866 · c −0.693 −0.173 0.000 = −0.866 pu',
    )
    expect(onLine).not.toContain('+0.69 +0.17')
    expect(readoutText({ ratio: 3, fault: 0, rf: 0, quantity: 1 }, 0.5)).toContain(
      'ωt = 360° · a +0.800 −0.200 −0.600 = 0.000 · b −0.400 +0.100 −0.600 = −0.900 · c −0.400 +0.100 −0.600 = −0.900 pu',
    )

    // Double line-to-ground preset.
    const double = readoutText({ ratio: 0.5, fault: 2, rf: 0, quantity: 0 }, start)
    expect(double).toContain('|I_b| = 5.73 pu · |I_c| = 5.73 pu · earth 3|I₀| = 7.50 pu · 1.15 × three-phase')
    expect(double).toContain('I₁ = 3.75∠−90.0° · I₂ = 1.25∠90.0° · I₀ = 2.50∠90.0° pu')
    expect(double).toContain('|I₂|/|I₁| = 33.3% · |I₀|/|I₁| = 66.7%')

    // Three-phase, and the voltages of the default fault.
    expect(readoutText({ ratio: 0.5, fault: 3, rf: 0, quantity: 0 }, start)).toContain(
      '|I_a| = |I_b| = |I_c| = 5.00 pu · no earth current · 1.00 × three-phase',
    )
    expect(readoutText({ ratio: 0.5, fault: 3, rf: 0, quantity: 1 }, start)).toContain('|V₂|/|V₁| = undefined')
    const nearVoltages = readoutText({ ratio: 0.5, fault: 0, rf: 0, quantity: 1 }, start)
    expect(nearVoltages).toContain('V₁ = 0.600∠0.0° · V₂ = 0.400∠180.0° · V₀ = 0.200∠180.0° pu')
    expect(nearVoltages).toContain('|V₂|/|V₁| = 66.7% · |V₀|/|V₁| = 33.3% · a 0.000 · b 0.917 · c 0.917 pu')

    // A fault resistance of 0.10 pu enters the series loop three times.
    expect(readoutText({ ratio: 0.5, fault: 0, rf: 0.1, quantity: 0 }, start)).toContain(
      '|I_a| = 5.14 pu, all returning through earth · 1.03 × three-phase',
    )

    // Scrubbing the timeline changes the readout and the frame.
    expect(readoutText(lesson.defaults, 0.5)).toContain('ωt = 360° · a 0.00 0.00 0.00 = 0.00 · b −1.73 +1.73 0.00 = 0.00')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.375 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.625 * TAU)),
    )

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
          // Negative numbers carry a true minus sign, never an ASCII hyphen.
          expect(item.value).not.toMatch(/-\d/)
          expect(item.value).toContain('pu')
        }
      }
    }
  })

  it('agrees with the model on every number the preset labels promise', () => {
    const numbers = lesson.presets.map(preset => {
      const params = { ...lesson.defaults, ...preset.params }
      const state = symState({ ratio: params.ratio, fault: params.fault, rf: params.rf, quantity: params.quantity }, 0)
      return [state.faultCurrent, state.earthCurrent, state.peakPhase]
    })
    expect(lesson.presets[0].label).toContain(numbers[0][0].toFixed(2))
    expect(lesson.presets[1].label).toContain(numbers[1][0].toFixed(2))
    expect(lesson.presets[2].label).toContain(numbers[2][2].toFixed(3))
    expect(lesson.presets[3].label).toContain(numbers[3][1].toFixed(2))
    expect(lesson.explanation).toContain('2.00 pu each')
    expect(lesson.explanation).toContain('6.00 pu on phase a')
    expect(lesson.explanation).toContain('5.00 pu')
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBe(3)
    expect(stills.filter(still => still.kind === 'scene').length).toBe(2)
    expect(stills.filter(still => still.kind === 'plate').length).toBe(1)
    expect(new Set(stills.map(still => still.name)).size).toBe(3)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, 0.3, lesson.inspectionStart ?? 0, 1]) {
        const svg = plate(params, fraction)
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).not.toContain('undefined,')
        expect(svg).toContain('<title>')
        expect(svg).toContain('role="img"')
      }
    }

    const entry = plate(lesson.defaults, lesson.inspectionStart ?? 0)
    expect(entry).toContain('Three sets, tip to tail')
    expect(entry).toContain('a–g fault · currents · X₀/X₁ 0.50 · R_f 0.00 pu')
    expect(entry).toContain('a positive-sequence set of 2.00 at −90.0° pu, a negative-sequence set of 2.00 at −90.0° pu and a zero-sequence set of 2.00 at −90.0° pu')
    expect(entry).toContain('phase magnitudes of 6.00, 0.00 and 0.00 pu')
    expect(entry).toContain('The fault current is 6.00 pu against 5.00 pu for a bolted three-phase fault')
    expect(entry).toContain('|I_a| = 6.00 pu · 1.20 × three-phase')
    expect(entry).toContain('|I₂|/|I₁| = 100.0% · |I₀|/|I₁| = 100.0%')
    expect(entry).toContain('drawn at ωt = 450° · a +6.00 · b 0.00 · c 0.00 pu')
    expect(entry).toContain('b = c = 0')
    expect(entry).not.toContain('∠')

    const lineToLine = plate({ ratio: 0.5, fault: 1, rf: 0, quantity: 0 }, 0.5)
    expect(lineToLine).toContain('|I_b| = |I_c| = 4.33 pu · 0.87 × three-phase')
    expect(lineToLine).toContain('|I₂|/|I₁| = 100.0% · |I₀|/|I₁| = 0.0%')
    expect(lineToLine).toContain('drawn at ωt = 360° · a 0.00 · b −4.33 · c +4.33 pu')
    expect(lineToLine).toContain('absent')
    expect(lineToLine).toContain('a = 0')

    const onLine = plate({ ratio: 3, fault: 0, rf: 0, quantity: 1 }, lesson.inspectionStart ?? 0)
    expect(onLine).toContain('a–g fault · voltages · X₀/X₁ 3.00 · R_f 0.00 pu')
    expect(onLine).toContain('phase magnitudes of 0.000, 1.249 and 1.249 pu')
    expect(onLine).toContain('|V₂|/|V₁| = 25.0% · |V₀|/|V₁| = 75.0%')
    expect(onLine).toContain('drawn at ωt = 450° · a 0.000 · b +0.866 · c −0.866 pu')

    const double = plate({ ratio: 0.5, fault: 2, rf: 0, quantity: 0 }, lesson.inspectionStart ?? 0)
    expect(double).toContain('|I_b| 5.73 · |I_c| 5.73 · earth 7.50 pu')
  })

  it('keeps the rotating phase letters off the plate captions at every timeline position', () => {
    // The whole diagram turns with ωt, so a letter at the tip of a resultant sweeps every corner of the
    // panel once per cycle. The axis and circle captions sit under the panel, and the note naming the
    // phases that sum to zero moves to a corner no letter is in.
    const panel = { x: 148, y: 48, size: 154 }
    const number = '(-?[\\d.]+)'
    const letterPattern = new RegExp(`<text x="${number}" y="${number}" text-anchor="middle"[^>]*>([abc])</text>`, 'g')
    const notePattern = new RegExp(`<text x="${number}" y="${number}" text-anchor="(start|end)"[^>]*>((?:[abc] = )+0)</text>`)
    const captionPattern = new RegExp(`<text x="${number}" y="${number}"[^>]*>(Re →  Im ↑|circle: 1 pu)</text>`, 'g')
    const cases: SpatialParams[] = [
      lesson.defaults,
      ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
      { ratio: 0.5, fault: 3, rf: 0, quantity: 0 },
      { ratio: 6, fault: 0, rf: 0.3, quantity: 1 },
      { ratio: 0.25, fault: 2, rf: 0.05, quantity: 0 },
    ]
    let notes = 0
    let moved = 0
    for (const params of cases) {
      for (let step = 0; step <= 144; step++) {
        const svg = plate(params, step / 144)
        const captions = [...svg.matchAll(captionPattern)]
        expect(captions.length).toBe(2)
        for (const caption of captions) expect(Number(caption[2])).toBeGreaterThan(panel.y + panel.size)
        const letters = [...svg.matchAll(letterPattern)].map(match => [Number(match[1]), Number(match[2])])
        for (const [x, y] of letters) {
          expect(x).toBeGreaterThan(panel.x)
          expect(x).toBeLessThan(panel.x + panel.size)
          expect(y).toBeGreaterThan(panel.y)
          expect(y).toBeLessThan(panel.y + panel.size + 4)
        }
        const note = svg.match(notePattern)
        if (!note) continue
        notes++
        const width = note[4].length * 6.2
        const left = note[3] === 'start' ? Number(note[1]) : Number(note[1]) - width
        const baseline = Number(note[2])
        if (note[3] === 'end' || baseline > panel.y + 20) moved++
        for (const [x, y] of letters) {
          const inside = x > left - 8 && x < left + width + 8 && y > baseline - 16 && y < baseline + 12
          expect(inside).toBe(false)
        }
      }
    }
    expect(notes).toBeGreaterThan(400)
    // The note does leave the top-left corner in some frames; without that the test would be vacuous.
    expect(moved).toBeGreaterThan(0)

    // A worked case: at ωt = 205° the phase-a current of the default fault points up and to the left,
    // where the note used to be, so the note moves to the top-right corner.
    const swept = plate(lesson.defaults, 205 / 720)
    expect(swept.match(notePattern)?.[3]).toBe('end')
    expect(swept.match(notePattern)?.[4]).toBe('b = c = 0')
  })
})
