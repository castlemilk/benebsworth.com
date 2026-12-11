import { describe, expect, it } from 'vitest'
import { hikes } from '@/content/hiking'

function waypointDays(slug: string) {
  const hike = hikes.find(hike => hike.slug === slug)!
  return hike.waypoints.map(waypoint => Number(waypoint.day.match(/\d+/)?.[0] ?? 0))
}

describe('verified hiking itinerary metadata', () => {
  it('keeps the owner-corrected 2025 durations and dates', () => {
    const alta = hikes.find(hike => hike.slug === 'dolomites-alta-via-1')!
    const larapinta = hikes.find(hike => hike.slug === 'larapinta-trail')!
    expect(alta.days).toBe(7)
    expect(alta.dates).toBe('20–26 September 2025')
    expect(larapinta.days).toBe(11)
    expect(larapinta.dates).toBe('15–25 July 2025')
  })

  it('keeps every waypoint day within its hike duration and in route order', () => {
    for (const hike of hikes) {
      const days = waypointDays(hike.slug)
      expect(days.every(day => day >= 1 && day <= hike.days), hike.slug).toBe(true)
      expect([...days].sort((a, b) => a - b), hike.slug).toEqual(days)
    }
  })

  it('records the photographed west-to-east Larapinta direction', () => {
    const larapinta = hikes.find(hike => hike.slug === 'larapinta-trail')!
    expect(larapinta.summary).toContain('west to east')
    expect(larapinta.waypoints[0].name).toBe('Mt Sonder')
    expect(larapinta.waypoints.at(-1)?.name).toBe('Telegraph Station')
    expect(waypointDays('larapinta-trail')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  })

  it('records the photographed seven-day Alta Via hut sequence', () => {
    const alta = hikes.find(hike => hike.slug === 'dolomites-alta-via-1')!
    expect(alta.waypoints.map(waypoint => waypoint.name)).toEqual([
      'Lago di Braies',
      'Rifugio Fanes',
      'Rifugio Lagazuoi',
      'Rifugio Città di Fiume',
      'Rifugio Coldai',
      'Rifugio Vazzoler',
      'Rifugio Pian de Fontana',
      'La Pissa',
    ])
    expect(waypointDays('dolomites-alta-via-1')).toEqual([1, 1, 2, 3, 4, 5, 6, 7])
  })
})
