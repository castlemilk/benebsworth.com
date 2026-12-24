import { describe, expect, it } from 'vitest'
import { nextCrossing, sentence, sunAt } from './sun'

const minutes = (a: number, b: number) => Math.abs(a - b) / 60000

describe('the sun over a walk', () => {
  it('stands at 90° minus latitude plus declination at true noon', () => {
    // Summer solstice 2025 over Belluno: declination 23.44°, true noon at 13:13 local time.
    const { H, alt } = sunAt(Date.parse('2025-06-21T11:13:30Z'), 46.694, 12.085)
    expect(Math.abs(H)).toBeLessThan(0.3)
    expect(alt).toBeCloseTo(90 - 46.694 + 23.44, 1)
  })

  it('finds sunrise and sunset to within two minutes of the published times', () => {
    // Greenwich, 20 March 2025: sunrise 06:03, sunset 18:14 UTC.
    const midnight = Date.parse('2025-03-20T00:00:00Z')
    const rise = nextCrossing(midnight, 51.4779, 0)!
    const set = nextCrossing(rise.at + 60000, 51.4779, 0)!
    expect(rise.rises).toBe(true)
    expect(set.rises).toBe(false)
    expect(minutes(rise.at, Date.parse('2025-03-20T06:03:00Z'))).toBeLessThan(2)
    expect(minutes(set.at, Date.parse('2025-03-20T18:14:00Z'))).toBeLessThan(2)
  })

  it('says when the sun will not rise for weeks', () => {
    const text = sentence(Date.parse('2025-12-20T11:00:00Z'), { lat: 68.35, lon: 18.83, tz: 'Europe/Stockholm' })
    expect(text).toMatch(/^12:00 pm there now\. The sun is \d+° below the horizon and does not rise until \d+ January\.$/)
  })
})
