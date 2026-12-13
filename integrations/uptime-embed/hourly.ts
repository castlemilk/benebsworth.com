import type { Reading } from './quick-check'

export const hour = 3_600_000
export const startOfHour = (time: number) => Math.floor(time / hour) * hour

// Keep the latest failure in a mixed hour, otherwise the latest successful
// response. Provider errors carry no evidence about the site's availability.
export function summarizeHours(readings: readonly Reading[], end: number) {
  const slots = new Map<string, Reading>()
  for (const row of readings) {
    if (!row?.at || !['up', 'failed', 'timeout'].includes(row.status)) continue
    const time = Date.parse(row.at)
    const start = startOfHour(time)
    if (!Number.isFinite(start) || start > end || start < end - 23 * hour) continue
    const key = start + ':' + row.path
    const saved = slots.get(key)
    if (saved) {
      if (saved.status !== 'up' && row.status === 'up') continue
      if ((saved.status === 'up') === (row.status === 'up') && Date.parse(saved.at!) >= time) continue
    }
    slots.set(key, row)
  }
  return Array.from(slots.values())
}

export function hourlySlots(readings: readonly Reading[], path: string, end: number) {
  const byHour = new Map(readings.filter(r => r.path === path).map(r => [startOfHour(Date.parse(r.at!)), r]))
  return Array.from({ length: 24 }, (_, index) => {
    const start = end - (23 - index) * hour
    return { start, reading: byHour.get(start) }
  })
}

// Save only a bounded, per-site browser history. The latest check itself
// remains separate so a recovery can be visible in an hour with an outage.
export function rememberBrowserChecks(key: string, previous: Reading[], batch: Reading[], end: number) {
  let stored: Reading[] = []
  try {
    const entries = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(entries)) stored = entries.filter(r => typeof r?.path === 'string' && typeof r.at === 'string'
      && Number.isFinite(r.ms) && (r.http == null || Number.isInteger(r.http)))
  } catch { /* Storage is optional in private and file contexts. */ }
  const paths = new Set(batch.map(r => r.path))
  const merged = summarizeHours([...stored, ...previous, ...batch].filter(row => paths.has(row.path)), end)
  try { localStorage.setItem(key, JSON.stringify(merged)) } catch { /* Keep the in-memory series. */ }
  return merged
}
