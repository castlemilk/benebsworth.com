export type Reading = {
  path: string
  status: 'up' | 'failed' | 'timeout' | 'unavailable'
  http?: number
  ms?: number
  at?: string
}

const endpoint = 'https://api.telesis.dev/v1/quick-check'
const hour = 3_600_000
type Batch = { fetchedAt: number; readings: Reading[] }

// Keep the target list server-owned. Never pass through visitor URLs, headers,
// credentials, response bodies, provider IDs or diagnostic error strings.
async function check(url: URL): Promise<Reading> {
  const path = url.pathname
  const unavailable = { path, status: 'unavailable' } as const
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.href, type: 'uptime', timeout_seconds: 10 }),
      signal: AbortSignal.timeout(12500),
    })
    if (!response.ok) return unavailable
    const data = await response.json()
    if (data?.url !== url.href || data.blocked || typeof data.executed_at !== 'string'
      || !Number.isFinite(Date.parse(data.executed_at)) || !Number.isFinite(data.duration_ms)
      || data.duration_ms < 0) return unavailable

    const http = data.http_status
    if (http != null && (!Number.isInteger(http) || http < 100 || http > 599)) return unavailable
    const status = data.status === 'success' && http >= 200 && http < 400 ? 'up'
      : data.status === 'failure' ? 'failed'
      : data.status === 'timeout' ? 'timeout'
      : 'unavailable'
    if (status === 'unavailable') return unavailable
    return { path, status, http, ms: data.duration_ms, at: data.executed_at }
  } catch {
    return unavailable
  }
}

// Current results always come first, even for a path with no fresh result.
// Only retain measured hours. Skipped hours and provider errors are gaps.
function withHistory(latest: Reading[], previous: Reading[], now: number) {
  const currentHour = Math.floor(now / hour)
  const seen = new Map(latest.map(row => [row.path, new Set<number>()]))
  function keep(row: Reading) {
    const hours = seen.get(row.path)
    if (!hours || !row.at || row.status === 'unavailable') return false
    const bucket = Math.floor(Date.parse(row.at) / hour)
    if (!Number.isFinite(bucket) || bucket <= currentHour - 24 || bucket > currentHour || hours.has(bucket)) return false
    hours.add(bucket)
    return true
  }
  latest.forEach(keep)
  return [...latest, ...previous.filter(keep)]
}

export function createUptimeHandler(site: string, paths: readonly string[]) {
  const origin = new URL(site).origin
  const urls = paths.map(path => {
    const url = new URL(path, origin)
    if (url.protocol !== 'https:' || url.origin !== origin || url.pathname !== path) {
      throw new Error('Expected a same-site HTTPS path')
    }
    return url
  })
  async function load(key: string): Promise<Batch> {
    const cache = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default
    const stored = await cache?.match(key)
    const prior: Batch | undefined = await stored?.json()
    const now = Date.now()
    // The server clock controls refresh even when no check returned a timestamp.
    if (prior && now - prior.fetchedAt < hour) {
      return {
        fetchedAt: prior.fetchedAt,
        readings: withHistory(prior.readings.slice(0, paths.length), prior.readings.slice(paths.length), now),
      }
    }
    const latest = await Promise.all(urls.map(check))
    const fetchedAt = Date.now()
    const batch = { fetchedAt, readings: withHistory(latest, prior?.readings ?? [], fetchedAt) }
    // Keep the history longer than the public response at this edge location.
    if (cache) await cache.put(key, Response.json(batch, { headers: { 'Cache-Control': 'public, max-age=86400' } }))
    return batch
  }

  const pending = new Map<string, Promise<Batch>>()
  return async function onRequestGet({ request }: { request: Request }) {
    const key = new URL(request.url)
    // Isolate the internal cache format and discard all visitor query strings.
    key.search = '?telesis-history=v1'
    key.searchParams.set('targets', JSON.stringify(urls.map(url => url.href)))
    let task = pending.get(key.href)
    if (!task) {
      task = load(key.href).finally(() => pending.delete(key.href))
      pending.set(key.href, task)
    }
    const { readings, fetchedAt } = await task
    return Response.json(readings, {
      headers: {
        'Cache-Control': 'public, max-age=3600',
        Age: String(Math.max(0, Math.floor((Date.now() - fetchedAt) / 1000))),
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
}
