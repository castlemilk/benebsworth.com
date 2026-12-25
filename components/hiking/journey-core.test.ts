import { describe, it, expect } from 'vitest'
import { project, smoothPath, buildProfile, labelShift, peakIndex, placeLabels, reach, stageAnchor, VB_W, VB_H } from './journey-core'
import { hikes } from '@/content/hiking'
import type { HikeWaypoint } from '@/lib/gen/content'

const wp = (x: number, y: number, elev: number): HikeWaypoint =>
  ({ name: 'p', x, y, elev, day: '', note: '' }) as HikeWaypoint

describe('journey-core', () => {
  it('projects normalized coords into the padded viewBox', () => {
    expect(project(wp(0, 0, 0))).toEqual({ x: 9, y: 9 })
    expect(project(wp(1, 1, 0))).toEqual({ x: VB_W - 9, y: VB_H - 9 })
  })

  it('smoothPath starts with a moveto and is empty for <2 points', () => {
    expect(smoothPath([])).toBe('')
    const d = smoothPath([{ x: 0, y: 0 }, { x: 10, y: 10 }])
    expect(d.startsWith('M 0.00 0.00')).toBe(true)
    expect(d).toContain('C ')
  })

  it('peakIndex finds the highest waypoint', () => {
    expect(peakIndex([wp(0, 0, 100), wp(0, 0, 900), wp(0, 0, 300)])).toBe(1)
  })

  it('buildProfile returns line/area/marks with one mark per waypoint', () => {
    const wps = [wp(0, 0.5, 100), wp(0.5, 0.2, 800), wp(1, 0.5, 200)]
    const p = buildProfile(wps)
    expect(p.line.startsWith('M ')).toBe(true)
    expect(p.area.endsWith('Z')).toBe(true)
    expect(p.marks).toHaveLength(3)
  })

  it('buildProfile pins the highest waypoint to the top of the strip', () => {
    const wps = [wp(0, 0.5, 100), wp(0.5, 0.2, 800), wp(1, 0.5, 200)]
    const { marks } = buildProfile(wps)
    // top=2 is the highest point; the peak mark should sit there, valleys lower.
    expect(marks[1].y).toBeCloseTo(2, 5)
    expect(marks[0].y).toBeGreaterThan(marks[1].y)
    expect(marks[2].y).toBeGreaterThan(marks[1].y)
  })

  it('stageAnchor normalizes day labels and numbers to the same slug', () => {
    expect(stageAnchor(3)).toBe('day-3')
    expect(stageAnchor('Day 3')).toBe('day-3')
    expect(stageAnchor('day 3')).toBe('day-3')
    expect(stageAnchor('')).toBeNull()
    expect(stageAnchor(null)).toBeNull()
    expect(stageAnchor(undefined)).toBeNull()
  })

  it.each([['phone', 310], ['tablet', 560], ['desktop', 900]])('never lets two place names cover each other on a %s', (_, width) => {
    for (const hike of hikes) {
      const points = hike.waypoints.map(project)
      const names = hike.waypoints.map((stop) => stop.name)
      const boxes = placeLabels(points, names, width as number, peakIndex(hike.waypoints)).flatMap((side, i) => {
        if (!side) return []
        const w = names[i].length * 6.5
        const left = points[i].x * (width as number) / VB_W + labelShift(points[i].x) * w
        return [{ left, right: left + w, top: points[i].y * (width as number) / VB_W + (side === 'above' ? -18 : 6) + (side === 'above' ? -2.2 : 2.2) * (width as number) / VB_W }]
      })
      expect(boxes.length, hike.slug).toBeGreaterThanOrEqual(2)
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        expect(a.right <= b.left || b.right <= a.left || Math.abs(a.top - b.top) >= 12, hike.slug).toBe(true)
      }))
    }
  })

  it('names a crest above the route and a dip below it', () => {
    const line = [wp(0, 0.5, 1), wp(0.5, 0.1, 9), wp(1, 0.5, 1)].map(project)
    expect(placeLabels(line, ['Start', 'Pass', 'End'], 560, 1)).toEqual(['below', 'above', 'below'])
  })

  it('keeps each stop within reach of its nearest neighbour', () => {
    expect(reach([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 40, y: 0 }]).map(Math.round)).toEqual([5, 5, 37])
  })

  it('names every stop on the Larapinta when the map is as wide as a desktop page', () => {
    const { waypoints } = hikes.find((hike) => hike.slug === 'larapinta-trail')!
    expect(placeLabels(waypoints.map(project), waypoints.map((stop) => stop.name), 900, 0)).not.toContain(null)
  })
})
