import { describe, expect, it } from 'vitest'
import { getPublishedPosts } from '@/lib/content'
import { topicKeyFor } from '@/lib/topics'
import { CURVES, TALL, archive, sample } from './curves'

describe('the line under the blog title', () => {
  it('has a curve for every topic in the archive', () => {
    const topics = new Set(getPublishedPosts().map(topicKeyFor))
    expect([...topics].filter((topic) => !CURVES[topic])).toEqual([])
  })

  it.each(Object.entries(CURVES))('keeps %s on the paper and its red dot on the line', (_, curve) => {
    const { h, u, top } = sample(curve)
    expect(Math.min(...h)).toBeGreaterThanOrEqual(-1)
    expect(Math.max(...h)).toBeLessThanOrEqual(TALL + 1)
    expect(u).toBeGreaterThanOrEqual(0)
    expect(u).toBeLessThanOrEqual(1)
    expect(top).toBeGreaterThanOrEqual(-1)
  })

  it('counts every article in the archive, including the ones before the line starts', () => {
    const dates = getPublishedPosts().map((post) => post.date)
    const curve = archive(dates)
    expect(curve.f(curve.x[1])).toBe(dates.length)
    expect(curve.note).toBe(`${dates.length} so far`)
  })

  it('says true things about the points it marks', () => {
    const at = (topic: keyof typeof CURVES) => CURVES[topic]!.f(CURVES[topic]!.at)
    expect(at('software')).toBeCloseTo(4)
    expect(at('ee')).toBeCloseTo(0.53, 2)
    expect(at('istio')).toBeCloseTo(0.5, 2)
    expect(at('general')).toBeCloseTo(0.37, 2)
    expect(at('hiking')).toBe(6)
    expect(CURVES.kubernetes!.f(54.9)).toBe(4)
    expect(CURVES.kubernetes!.f(55.1)).toBe(5)
    expect(CURVES.chemistry!.f(24.95)).toBeCloseTo(4, 1)
    expect(CURVES.chemistry!.f(25.05)).toBeCloseTo(10, 1)
  })
})
