'use client'

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { SEARCH_ANCHOR_EVENT } from '@/components/search/search-navigation'

type Gallery = ComponentType<{ query?: string }>

/** What was pressed or focused on the still page, described so it can be found again on the live one. */
function describe(target: EventTarget | null) {
  const control = target instanceof Element ? target.closest('button, select, input') : null
  if (!control) return null
  const name = control.getAttribute('aria-label') ?? control.textContent
  const place = control.tagName === 'SELECT' ? [...document.querySelectorAll('[data-gallery] select')].indexOf(control as HTMLSelectElement) : -1
  return (root: Element) => control.id
    ? root.querySelector<HTMLElement>(`#${CSS.escape(control.id)}`)
    : place >= 0
      ? root.querySelectorAll<HTMLElement>('select')[place]
      : [...root.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent) === name)
}

/**
 * The page arrives with the first drawings and a still picture of the controls. The gallery itself
 * carries the rules for a thousand studies, about 360 KB, so it is fetched when the reader comes to it:
 * on scrolling near, on the first touch or keypress, or when the address already names a study.
 * A press that arrives before the code does is kept and repeated.
 */
export function GalleryGate({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState<{ Gallery: Gallery; query: string } | null>(null)

  useEffect(() => {
    const el = root.current!
    const abort = new AbortController()
    const { signal } = abort
    let loading: Promise<unknown> | null = null
    let find: ReturnType<typeof describe> = null
    let press = false

    const load = () => {
      loading ??= import('./gallery').then(({ GenerativeGallery }) => {
        if (signal.aborted) return
        const typed = el.querySelector<HTMLInputElement>('input[type="search"]')?.value ?? ''
        // Swap in one go. A press during a deferred render would land on a still page nobody is listening
        // to, and on a slow device the repeat below would find the still button instead of the live one.
        flushSync(() => setLive({ Gallery: GenerativeGallery, query: typed }))
        abort.abort()
        const control = find?.(el)
        if (control && document.activeElement !== control) control.focus({ preventScroll: true })
        if (control && press) control.click()
        // Once it is laid out, go to whatever the address names.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const { hash } = window.location
          if (hash.length > 1) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' })
        }))
      }).catch(() => { loading = null }) // offline: the still page stays, and the next touch tries again
    }
    const remember = (event: Event, pressed: boolean) => {
      const found = describe(event.target)
      if (found) {
        find = found
        press = pressed
      }
      load()
    }
    const named = () => {
      if (window.location.search.includes('study=') || /^#(3d\/|atlas|study-editor)/.test(window.location.hash)) load()
    }

    el.addEventListener('pointerenter', load, { signal, passive: true })
    el.addEventListener('focusin', (event) => remember(event, false), { signal })
    el.addEventListener('click', (event) => remember(event, !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)), { signal })
    window.addEventListener('keydown', (event) => event.key === '/' && load(), { signal })
    for (const name of ['popstate', 'hashchange', SEARCH_ANCHOR_EVENT]) window.addEventListener(name, named, { signal })
    named()
    if (typeof IntersectionObserver === 'undefined') return () => abort.abort()
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && load())
    near.observe(el)
    signal.addEventListener('abort', () => near.disconnect())
    return () => abort.abort()
  }, [])

  return <div ref={root}>{live ? <live.Gallery query={live.query} /> : children}</div>
}
