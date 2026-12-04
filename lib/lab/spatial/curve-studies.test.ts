import { describe, expect, it } from 'vitest'
import { curveLesson } from './curve-studies'
import { TAU } from './geometry'

const cases: [string, number, number[]][] = [
  ['rolling-wheel', 1, [2 * Math.PI, 0, 0]],
  ['unwinding-string', 90, [Math.PI / 2, Math.hypot(1, Math.PI / 2)]],
  ['hanging-chain', 2.5, [0.84359, 4.44053]],
  ['torus-winding', 3, [2, 3, 1.5]],
  ['bezier-handles', 1.6, [1.6, 0.225, 0.375]],
  ['refracted-ray', 30, [19.47122, 2 / 3]],
  ['parabolic-focus', 1, [1, 3, 0.25]],
  ['helical-pitch', 1, [6.36227, 9.04306]],
  ['scope-figures', 45, [Math.SQRT1_2, Math.PI / Math.SQRT2]],
  ['sphere-to-plane', 30, [Math.sqrt(3) / 2, Math.sqrt(3)]],
]

describe('curve experiments', () => {
  it.each(cases)('%s agrees with the worked case and draws finite animated geometry', (slug, setting, values) => {
    const model = curveLesson(slug)!
    const readouts = model.readouts({ setting })
    expect(readouts).toHaveLength(values.length)
    readouts.forEach((item, i) => expect(Math.abs(parseFloat(item.value) - values[i])).toBeLessThanOrEqual(0.0051))
    for (const setting of [model.controls[0].min, model.controls[0].max]) {
      const middle = model.build({ setting }, 0.37 * TAU)
      expect(middle.points).not.toEqual(model.build({ setting }, 0).points)
      expect(middle.lines.flatMap(line => line.points).flat().every(Number.isFinite)).toBe(true)
    }
  })
  it('brings the whole mirror wavefront to one focus', () => {
    const rays = curveLesson('parabolic-focus')!.build({ setting: 1 }, TAU)
    for (const point of rays.points!) {
      expect(point.position[0]).toBeCloseTo(0)
      expect(point.position[1]).toBeCloseTo(0.2)
    }
  })
})

describe('inspection frames', () => {
  it('places the pulse at the interface and covers smaller distances in the following unit of time', () => {
    const lesson = curveLesson('refracted-ray')!
    const at = (time: number) => lesson.build({ setting: 60 }, TAU * time / 5).points![0].position
    const separation = (a: number[], b: number[]) => Math.hypot(...a.map((n, i) => n - b[i]))
    expect(lesson.stops!.find(stop => stop.label === 'At the interface')!.fraction).toBe(2 / 5)
    expect(separation(at(2), [0, 0, 0])).toBeLessThan(1e-10)
    expect(separation(at(2), at(1))).toBeCloseTo(1)
    expect(separation(at(3), at(2))).toBeCloseTo(2 / 3)
  })

  it('moves the Bézier midpoint by three eighths of a handle edit', () => {
    const lesson = curveLesson('bezier-handles')!
    const height = (setting: number) => lesson.build({ setting }, Math.PI).points!.at(-1)!.position[1]
    expect(height(1.6)).toBeCloseTo(0.225)
    expect(height(1.6) - height(0)).toBeCloseTo(1.6 * 3 / 8)
  })
})
