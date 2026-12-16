'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import Link from 'next/link'
import styles from './site-search.module.css'

/**
 * ⌘K site search, powered by Pagefind.
 *
 * Pagefind builds a tiny WASM-backed search index from the EXPORTED HTML at
 * deploy time (see the `postbuild` script → `scripts/build-search.mts`), writing it
 * to /pagefind/. Blog articles and project headers carry
 * `data-pagefind-body`, so nav/footer/TOC chrome is excluded and results are
 * posts, projects and curated artwork records from scripts/build-search.mts. The index lives only in the built output, so in `next dev` there
 * is nothing to load and the dialog says so gracefully.
 *
 * No backend, no third-party service — the index is static files on the CDN.
 */

import { mapSearchHit, revealSearchSelection, type Hit } from './search-hit'

import { loadPagefind } from './pagefind-loader'
import { announceSearchAnchor } from './search-navigation'

type Status = 'idle' | 'loading' | 'ok' | 'empty' | 'unavailable'

export function SiteSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [active, setActive] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const debounceRef = useRef(0)
  // Monotonic search id: a slow search (cold pagefind WASM load) must not
  // resolve after a later keystroke's search and clobber the newer results.
  const seqRef = useRef(0)
  const invalidateSearch = useCallback(() => { ++seqRef.current }, [])

  // ⌘K / Ctrl-K toggles the palette from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The WebSite JSON-LD advertises `/blog/?q={query}` as a SearchAction — honour it.
  // Plain location parsing (NOT useSearchParams — that forces a Suspense
  // boundary in the static export); runs once on mount, and the debounced
  // search effect below picks the query up and runs it.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')
    if (q) {
      setQuery(q)
      setOpen(true)
    }
  }, [])

  // On open: warm the index, focus the field, lock body scroll.
  useEffect(() => {
    if (!open) return
    loadPagefind()
    const previousFocus = document.activeElement
    const dialog = dialogRef.current
    dialog?.showModal()
    inputRef.current?.focus()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  const runSearch = useCallback(async (q: string) => {
    const id = ++seqRef.current
    if (!q.trim()) {
      setHits([])
      setStatus('idle')
      return
    }
    setStatus('loading')
    try {
      const pf = await loadPagefind()
      if (id !== seqRef.current) return // superseded by a newer keystroke
      if (!pf) {
        setStatus('unavailable')
        return
      }
      const res = await pf.search(q)
      const data = await Promise.all(res.results.slice(0, 8).map((r) => r.data()))
      if (id !== seqRef.current) return
      const mapped = data.map(mapSearchHit)
      setHits(mapped)
      setActive(0)
      setStatus(mapped.length ? 'ok' : 'empty')
    } catch {
      // A rejected search must never leave the dialog stuck on "loading".
      if (id === seqRef.current) setStatus('unavailable')
    }
  }, [])

  // Debounce the query so we don't search on every keystroke.
  useEffect(() => {
    window.clearTimeout(debounceRef.current)
    if (!open) return
    debounceRef.current = window.setTimeout(() => runSearch(query), 140)
    return () => {
      window.clearTimeout(debounceRef.current)
      // Closed or replaced searches must not publish late results. Reopening
      // reruns the retained query, including after a transient loader failure.
      invalidateSearch()
    }
  }, [open, query, runSearch, invalidateSearch])

  // Keep keyboard selection visible inside the bounded result list.
  useEffect(() => {
    if (open) revealSearchSelection(dialogRef.current)
  }, [active, hits, open])

  const onKeyDown = (e: React.KeyboardEvent) => {
    // IME uses Enter and arrow keys to choose/commit text, not search results.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    } else if (e.target !== inputRef.current) {
      return // Preserve native button/link activation outside the query field.
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.max(0, Math.min(a + 1, hits.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && status === 'ok' && hits[active]) {
      e.preventDefault()
      const destination = hits[active].url
      // Close and unlock before a same-document artwork anchor navigation.
      flushSync(() => setOpen(false))
      announceSearchAnchor(destination)
      // Full navigation remains reliable on static hosting (no RSC dependency).
      window.location.href = destination
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          // WebKit leaves focus on the page when a button is clicked. Give the
          // dialog a return target without changing the keyboard shortcut path.
          event.currentTarget.focus({ preventScroll: true })
          setOpen(true)
        }}
        aria-label="Search the site"
        className={styles.trigger}
      >
        <SearchIcon />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border border-[var(--color-border)] px-1 text-[0.75rem] leading-tight text-muted md:inline">
          ⌘K
        </kbd>
      </button>

      {open && createPortal(
        <dialog
          ref={dialogRef}
          className={styles.overlay}
          aria-label="Search"
          onCancel={() => setOpen(false)}
          onClick={(event) => { if (event.target === event.currentTarget) setOpen(false) }}
          onKeyDown={onKeyDown}
        >
          <section className={styles.sheet}>
            <header className={styles.heading}>
              <div>
                <h2>Search the site</h2>
                <p id="search-scope">Find projects, posts and artwork by name or subject.</p>
              </div>
              <button type="button" className={styles.close} aria-label="Close search" onClick={() => setOpen(false)}>×</button>
            </header>
            <div className={styles.field}>
              <SearchIcon />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  const next = e.target.value
                  invalidateSearch()
                  setHits([])
                  setActive(0)
                  setStatus(next.trim() ? 'loading' : 'idle')
                  setQuery(next)
                }}
                placeholder="Try Schol or a double helix"
                aria-label="Search posts and assets"
                aria-describedby="search-scope"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            {status === 'ok' && <div className={styles.cue} data-visible={active === 0} aria-hidden="true">
              <span>follow the thread</span><svg viewBox="0 0 70 30" fill="none"><path d="M65 3C44 0 25 10 9 24M9 24l3-10M9 24l11-1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>}
            <div className={styles.results} aria-busy={status === 'loading'}>
              {status === 'ok' && hits.map((h, i) => (
                <a key={h.url} href={h.url} onClick={() => { flushSync(() => setOpen(false)); announceSearchAnchor(h.url) }} onMouseMove={() => setActive(i)}
                  className={styles.result} data-active={i === active}>
                  {h.topicIcon && <span className={styles.topicIcon} aria-hidden="true">
                    {h.topicMode === 'mask' ? <span style={{ maskImage:`url("${h.topicIcon}")`, WebkitMaskImage:`url("${h.topicIcon}")` }} /> : <img src={h.topicIcon} width={28} height={28} alt=""/>}
                  </span>}
                  <span className={styles.resultCopy}>
                    <span className={styles.resultTitle}>
                      {h.title}
                      {h.topicLabel === 'Project' && <span className={styles.kind}>Project</span>}
                    </span>
                    {h.description ? <span className={styles.excerpt}>{h.description}</span> : <span className={styles.excerpt} dangerouslySetInnerHTML={{ __html: h.excerpt }} />}
                  </span>
                </a>
              ))}
              <p className={styles.status} role="status" aria-live="polite">
                {status === 'loading' && 'Searching…'}
                {status === 'empty' && `No matches for “${query}”. Try a topic or a different phrase.`}
                {status === 'idle' && 'Start with a subject, a title, or a question.'}
                {status === 'unavailable' && 'Search is unavailable right now. You can still browse the archive and asset library.'}
              </p>
              {status === 'unavailable' && <><Link className={styles.browse} href="/projects/" onClick={() => setOpen(false)}>Browse projects</Link><Link className={styles.browse} href="/blog/" onClick={() => setOpen(false)}>Browse the archive</Link><Link className={styles.browse} href="/vectors/" onClick={() => setOpen(false)}>Browse asset library</Link></>}
            </div>
            <footer className={styles.footer}><span>↑ ↓ to choose</span><span>Enter to open</span><span>Esc to close</span></footer>
          </section>
        </dialog>, document.body
      )}
    </>
  )
}

function SearchIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0 text-muted"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}
