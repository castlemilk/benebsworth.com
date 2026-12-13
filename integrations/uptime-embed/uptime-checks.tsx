'use client'

import { useEffect, useRef, useState } from 'react'
import { HourStrip } from './hour-strip'
import { rememberBrowserChecks, startOfHour, summarizeHours } from './hourly'
import type { Reading } from './quick-check'
import styles from './uptime-checks.module.css'

type Props = {
  siteName?: string
  logoSrc?: string
  pages: readonly { label: string; path: string }[]
} & (
  | { endpoint: string; snapshot?: readonly Reading[]; standaloneOrigin?: never }
  | { standaloneOrigin: string; snapshot: readonly Reading[]; endpoint?: never }
)

const names = { up: 'Up', failed: 'Failed', timeout: 'Timeout', unavailable: 'No result' }
const timestamp = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
})

async function browserCheck(path: string, origin: string, signal: AbortSignal): Promise<Reading> {
  const start = performance.now()
  try {
    const url = new URL(path, origin)
    if (url.origin !== origin || url.pathname !== path) throw new Error('Expected a site path')
    const response = await fetch(url, {
      method: 'HEAD', cache: 'no-store', credentials: 'omit', signal,
    })
    return {
      path, status: response.ok ? 'up' : 'failed', http: response.status,
      ms: Math.round(performance.now() - start), at: new Date().toISOString(),
    }
  } catch {
    return { path, status: 'unavailable' }
  }
}

export function UptimeChecks({ endpoint, pages, snapshot, standaloneOrigin, siteName, logoSrc }: Props) {
  // Standalone HTML has no server. Only send a request to the specified public
  // site when someone explicitly chooses the browser view.
  const publicSite = standaloneOrigin ? new URL(standaloneOrigin) : null
  if (publicSite && publicSite.protocol !== 'https:') throw new Error('Expected an HTTPS site')
  const publicOrigin = publicSite?.origin
  const [source, setSource] = useState<'cloud' | 'browser'>('cloud')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<readonly Reading[] | null>(null)
  const [clock, setClock] = useState(0)
  const browserHistory = useRef<Reading[]>([])
  const [history, setHistory] = useState<Reading[]>([])
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    if (!publicOrigin && location.protocol === 'file:') {
      setOffline(true)
      setResult([])
      return
    }
    if (source === 'cloud' && !endpoint) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    let mounted = true
    async function load() {
      try {
        if (source === 'browser') {
          const origin = publicOrigin ?? location.origin
          return await Promise.all(pages.map(page => browserCheck(page.path, origin, ctrl.signal)))
        }
        if (!endpoint) return []
        const response = await fetch(endpoint, { signal: ctrl.signal, credentials: 'omit' })
        if (!response.ok) return []
        const data = await response.json()
        if (!Array.isArray(data)) return []
        return data.filter(item => item && typeof item.path === 'string'
          && typeof item.status === 'string' && Object.hasOwn(names, item.status)
          && (item.http == null || (Number.isInteger(item.http) && item.http >= 100 && item.http <= 599))
          && (item.status === 'unavailable' ? item.at == null && item.ms == null && item.http == null
            : typeof item.at === 'string' && Number.isFinite(Date.parse(item.at)) && Number.isFinite(item.ms) && item.ms >= 0))
      } catch {
        return []
      }
    }
    void load().then(records => {
      clearTimeout(timer)
      if (!mounted) return
      setResult(records)
      const now = startOfHour(Date.now())
      setClock(now)
      if (source === 'browser') {
        const key = 'telesis:hours:v1:' + (publicOrigin ?? location.origin)
        browserHistory.current = rememberBrowserChecks(key, browserHistory.current, records, now)
        setHistory(browserHistory.current)
      }
    })
    const tick = () => { if (!document.hidden) setClock(startOfHour(Date.now())) }
    const refresh = setInterval(() => {
      if (!document.hidden) setAttempt(current => current + 1)
    }, source === 'cloud' ? 3600000 : 60000)
    const advance = source === 'cloud' ? setInterval(tick, 60000) : undefined
    document.addEventListener('visibilitychange', tick)
    return () => {
      mounted = false
      ctrl.abort()
      clearTimeout(timer)
      clearInterval(refresh)
      clearInterval(advance)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [attempt, endpoint, pages, publicOrigin, source])

  const snapshotView = source === 'cloud' && !endpoint
  const pending = !snapshotView && result === null
  const recorded = snapshotView || (source === 'cloud' && result?.length === 0 && !!snapshot?.length)
  const rows = recorded ? snapshot : result
  const checks = pages.map(page => {
    const row = rows?.find(reading => reading.path === page.path)
    return { ...page, row, status: row?.status ?? 'unavailable' }
  })
  const up = checks.filter(check => check.status === 'up').length
  const failed = checks.some(check => check.status === 'failed' || check.status === 'timeout')
  const state = pending ? 'pending' : failed ? 'failed' : up && up === checks.length ? 'up' : 'unavailable'
  const end = recorded ? startOfHour((snapshot ?? []).reduce((last, r) =>
    Math.max(last, Date.parse(r.at ?? '') || 0), 0)) : clock
  const samples = source === 'browser' ? history : summarizeHours(rows ?? [], end)
  const host = source === 'browser' && !pending ? publicSite?.host ?? location.host : siteName ?? publicSite?.host
  const update = (next: typeof source) => {
    setResult(null)
    setSource(next)
    setAttempt(current => current + 1)
  }

  return (
    <div className={styles.widget} role="group" aria-label="Embedded Telesis status monitor">
      <div className={styles.toolbar}>
        <div className={styles.brand}>
          {logoSrc && <img src={logoSrc} alt="" width={30} height={24} />}
          <strong>Telesis</strong>
          <span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18" /></svg>Embedded view</span>
        </div>
        <div className={styles.actions}>
          <div role="group" aria-label="Check location">
            <button type="button" aria-pressed={source === 'cloud'} onClick={() => update('cloud')}>Telesis</button>
            <button type="button" aria-pressed={source === 'browser'} disabled={offline} onClick={() => update('browser')}>This browser</button>
          </div>
          {!offline && !snapshotView && <button type="button" disabled={pending} aria-label="Refresh checks" title="Refresh checks" onClick={() => update(source)}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6" /></svg>
            <span>Refresh</span>
          </button>}
        </div>
      </div>
      <div className={styles.body} aria-live="polite" aria-atomic="true" aria-busy={pending}>
        <div className={styles.summary}>
          <strong>{host ?? 'Endpoint status'}</strong>
          <span data-state={state}>
            {pending ? 'Checking…' : state === 'unavailable' && !up ? 'Status unavailable'
              : up + ' of ' + checks.length + (checks.length === 1 ? ' endpoint up' : ' endpoints up')}
          </span>
        </div>
        <p className={styles.note}>
          {pending ? 'Checking endpoints…'
            : snapshotView ? 'Recorded Telesis checks · Choose “This browser” to check the live site.'
            : recorded ? 'Recorded Telesis checks · Live results unavailable.'
            : source === 'cloud' ? 'Telesis Quick Check · Results cached for up to one hour.'
            : 'HTTP HEAD from this browser to ' + host + ' · Rechecked every minute while visible.'}
        </p>
        <div className={styles.history}>
          <strong>24 hours · One bar per hour</strong>
          <span><i data-sample="up" />Up</span>
          <span><i data-sample="failed" />Failure or timeout</span>
          <span><i data-sample="unavailable" />No data</span>
        </div>
        <ul className={styles.checks}>
          {checks.map(({ label, path, row, status }) => (
              <li key={path}>
                <a href={publicOrigin ? new URL(path, publicOrigin).href : path}>{label}</a>
                <div className={styles.status} data-health={pending ? 'pending' : status}>
                  {pending ? 'Checking' : names[status]}{row?.http ? ' · ' + row.http : ''}
                </div>
                <code>{path}</code>
                <b>{row?.ms != null ? row.ms + ' ms' : '—'}</b>
                {end > 0 && <HourStrip label={label} path={path} observations={samples} end={end} />}
                {row?.at ? <time dateTime={row.at}>Latest · {timestamp.format(new Date(row.at))} UTC</time> : <span>—</span>}
              </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
