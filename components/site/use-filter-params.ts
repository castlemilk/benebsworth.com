'use client'

import { useSyncExternalStore } from 'react'

const change = 'site-filter-change'
const events = ['popstate', 'pageshow', change]

function subscribe(notify: () => void) {
  for (const event of events) window.addEventListener(event, notify)
  return () => {
    for (const event of events) window.removeEventListener(event, notify)
  }
}

/** Export the complete list as static HTML and apply shared filters on hydration. */
export function useFilterParams() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '')
  return new URLSearchParams(search)
}

export function replaceFilters(changes: Record<string, string | null>) {
  const url = new URL(window.location.href)
  const before = url.href
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  if (before === url.href) return
  // Keep the current filters on Back without adding a history entry per keystroke.
  window.history.replaceState(null, '', url)
  window.dispatchEvent(new Event(change))
}
