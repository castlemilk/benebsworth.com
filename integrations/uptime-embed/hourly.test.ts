import { expect, it } from 'vitest'
import { hour, hourlySlots, startOfHour, summarizeHours } from './hourly'
import type { Reading } from './quick-check'

const end = Date.parse('2026-12-12T00:00:00Z')
function item(offset: number, status: Reading['status'], path = '/'): Reading {
  return { path, status, at: new Date(end + offset).toISOString() }
}

it('aligns 24 UTC hours across midnight and leaves missing and unavailable hours unmeasured', () => {
  expect(startOfHour(end + hour - 1)).toBe(end)
  const readings = summarizeHours([
    item(-23 * hour - 1, 'failed'), item(-23 * hour, 'up'), item(-1, 'timeout'),
    item(0, 'up'), item(hour, 'failed'), item(-hour * 2, 'unavailable'), item(1, 'failed', '/blog/'),
  ], end)
  const slots = hourlySlots(readings, '/', end)
  expect(slots).toHaveLength(24)
  expect(slots[0].reading?.status).toBe('up')
  expect(slots[21].reading).toBeUndefined()
  expect(slots[22].reading?.status).toBe('timeout')
  expect(slots[23].reading?.status).toBe('up')
  expect(slots.filter(r => r.reading)).toHaveLength(3)
})

it('uses a failure for mixed hours regardless of arrival order and ignores duplicates', () => {
  for (const records of [[item(1, 'up'), item(2, 'failed'), item(3, 'up')], [item(2, 'failed'), item(2, 'failed'), item(1, 'up')]]) {
    expect(summarizeHours(records, end)).toEqual([item(2, 'failed')])
  }
})
