import { afterEach, expect, it, vi } from 'vitest'
import { createUptimeHandler } from './quick-check'

const origin = 'https://example.org'
const request = new Request(origin + '/api/uptime?url=https://other.example/')
const time = '2026-01-17T02:11:39Z'
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('checks only configured paths and exposes only public timing and status', async () => {
  const post = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('https://api.telesis.dev/v1/quick-check')
    expect(init.method).toBe('POST')
    const data = JSON.parse(String(init.body))
    expect(data).toEqual({ type: 'uptime', url: origin + '/', timeout_seconds: 10 })
    return Response.json({
      url: data.url, status: 'success', http_status: 200, executed_at: time,
      duration_ms: 127, body: 'internal data', id: 'private', headers: { cookie: 'private' },
    })
  })
  vi.stubGlobal('fetch', post)
  const cache = { match: vi.fn(), put: vi.fn() }
  vi.stubGlobal('caches', { default: cache })
  const get = createUptimeHandler(origin, ['/'])
  const response = await get({ request })
  expect(await response.json()).toEqual([{ path: '/', status: 'up', http: 200, ms: 127, at: time }])
  expect(response.headers.get('Cache-Control')).toContain('max-age=3600')
  const cacheKey = cache.put.mock.calls[0][0]
  expect(cacheKey).not.toContain('other.example')
  expect(cache.put.mock.calls[0][1].headers.get('Cache-Control')).toContain('max-age=86400')
  cache.match.mockResolvedValueOnce(cache.put.mock.calls[0][1])
  await get({ request: new Request(origin + '/api/uptime?x=2') })
  expect(cache.match).toHaveBeenLastCalledWith(cacheKey)
  expect(post).toHaveBeenCalledTimes(1)
})

function edgeCache() {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', { default: {
    match: async (key: string) => store.get(key)?.clone(),
    put: async (key: string, value: Response) => { store.set(key, value) },
  } })
}

it('shares concurrent cache misses and keeps earlier measurements behind the latest results, including provider errors', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(time))
  edgeCache()
  const post = vi.fn(async (_url: string, init: RequestInit) => {
    const { url } = JSON.parse(String(init.body))
    if (new Date().getUTCHours() === 3) return new Response(null, { status: 429 })
    const down = url.endsWith('/docs')
    return Response.json({ url, status: down ? 'failure' : 'success', http_status: down ? 503 : 200,
      executed_at: new Date().toISOString(), duration_ms: 15 })
  })
  vi.stubGlobal('fetch', post)
  const get = createUptimeHandler(origin, ['/', '/docs', '/blog'])
  const [one, two] = await Promise.all([get({ request }), get({ request: new Request(origin + '/api/uptime?x=2') })])
  const first = await one.json()
  expect(await two.json()).toEqual(first)
  expect(first.map((row: { status: string }) => row.status)).toEqual(['up', 'failed', 'up'])
  expect(post).toHaveBeenCalledTimes(3)

  vi.setSystemTime(new Date('2026-01-17T03:00:00Z'))
  const cached = await get({ request })
  expect(cached.headers.get('Age')).toBe('2901')
  expect(await cached.json()).toEqual(first)
  expect(post).toHaveBeenCalledTimes(3)

  vi.setSystemTime(new Date('2026-01-17T03:11:39Z'))
  const unavailable = await (await get({ request })).json()
  expect(unavailable).toEqual([
    { path: '/', status: 'unavailable' }, { path: '/docs', status: 'unavailable' },
    { path: '/blog', status: 'unavailable' }, ...first,
  ])
  expect(await (await get({ request })).json()).toEqual(unavailable)
  expect(post).toHaveBeenCalledTimes(6)

  vi.setSystemTime(new Date('2026-01-17T08:11:39Z'))
  const recovered = await (await get({ request })).json()
  expect(recovered).toHaveLength(6)
  expect(recovered.slice(3)).toEqual(first)
  expect(post).toHaveBeenCalledTimes(9)
})

it('prunes elapsed UTC buckets even within the current cache lifetime', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  edgeCache()
  const post = vi.fn(async () => Response.json({
    url: origin + '/', status: 'success', http_status: 200, executed_at: new Date().toISOString(), duration_ms: 40,
  }))
  vi.stubGlobal('fetch', post)
  const get = createUptimeHandler(origin, ['/'])
  for (let offset = 0; offset < 24; offset++) {
    vi.setSystemTime(new Date(Date.parse(time) + offset * 3600000))
    const readings = await (await get({ request })).json()
    expect(readings).toHaveLength(offset + 1)
    expect(readings[0].at).toBe(new Date().toISOString())
  }
  vi.setSystemTime(new Date('2026-01-18T02:00:00Z'))
  const readings = await (await get({ request })).json()
  expect(readings).toHaveLength(23)
  expect(readings.at(-1).at).toBe('2026-01-17T03:11:39.000Z')
  expect(post).toHaveBeenCalledTimes(24)
})

it('distinguishes a failed site, timeout, quota, wrong URL and provider errors', async () => {
  const response = (path: string, status: string, http?: number) => Response.json({
    url: origin + path, status, http_status: http, executed_at: time, duration_ms: 240,
  })
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(response('/down', 'failure', 503))
    .mockResolvedValueOnce(response('/timeout', 'timeout'))
    .mockResolvedValueOnce(new Response('', { status: 429 }))
    .mockResolvedValueOnce(response('/wrong', 'success', 200))
    .mockRejectedValueOnce(new Error('provider unreachable')))
  const get = createUptimeHandler(origin, ['/down', '/timeout', '/quota', '/other', '/error'])
  expect(await (await get({ request })).json()).toEqual([
    { path: '/down', status: 'failed', http: 503, ms: 240, at: time },
    { path: '/timeout', status: 'timeout', ms: 240, at: time },
    { path: '/quota', status: 'unavailable' },
    { path: '/other', status: 'unavailable' },
    { path: '/error', status: 'unavailable' },
  ])
})

it('rejects external URLs, non-HTTPS origins and query strings during setup', () => {
  expect(() => createUptimeHandler('http://example.org', ['/'])).toThrow()
  for (const path of ['//other.example/', 'https://other.example/', '/?url=abc', '/#fragment']) {
    expect(() => createUptimeHandler(origin, [path])).toThrow()
  }
})
