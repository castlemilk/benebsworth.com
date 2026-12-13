'use client'

import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { X } from 'lucide-react'
import { useScrollMap } from '@/components/site/use-scroll-map'
import { arriveAtArticleHeading, isPlainAnchorActivation, useArticleNavigation } from './use-article-navigation'
import styles from './article-scroller.module.css'

export function ArticleScroller() {
  const navigation = useArticleNavigation()
  if (navigation.headings.length < 2) return null
  return <SectionTrack {...navigation} />
}

function SectionTrack({ headings, activeId }: ReturnType<typeof useArticleNavigation>) {
  const { trackRef, geom, scrollY } = useScrollMap(headings)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const panelId = useId()
  const [open, setOpen] = useState<'hover' | 'pinned' | null>(null)
  const drag = useRef<{ start: number; offset: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)
  const current = headings.findIndex(h => h.id === activeId)
  const maxScroll = geom ? Math.max(0, geom.docH - geom.vh) : 0
  const thumb = geom ? Math.min(geom.trackH, Math.max(32, geom.trackH * geom.vh / geom.docH)) : 0
  const travel = geom ? geom.trackH - thumb : 0
  const top = maxScroll ? travel * Math.min(1, Math.max(0, scrollY / maxScroll)) : 0

  useEffect(() => {
    if (!open) return
    const outside = (event: globalThis.PointerEvent) => {
      if (!trackRef.current?.contains(event.target as Node)) setOpen(null)
    }
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (trackRef.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true })
      setOpen(null)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', dismiss)
    }
  }, [open, trackRef])

  // Keep long indexes usable without scrolling the page or moving keyboard focus.
  useEffect(() => {
    const container = list.current
    const row = container?.children[current] as HTMLElement | undefined
    if (!open || !container || !row || container.contains(document.activeElement)) return
    if (row.offsetTop < container.scrollTop || row.offsetTop + row.offsetHeight > container.scrollTop + container.clientHeight) {
      container.scrollTop = row.offsetTop - (container.clientHeight - row.offsetHeight) / 2
    }
  }, [open, current])

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    skipClick.current = false
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    // Grab the visible band in place. A drag starting elsewhere centres it.
    const grab = y >= top && y <= top + thumb ? y - top : thumb / 2
    drag.current = { start: event.clientY, offset: event.clientY - y + grab, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function scrub(event: PointerEvent<HTMLButtonElement>) {
    const point = drag.current
    if (!point || !event.isPrimary || travel <= 0) return
    if (!point.moved && Math.abs(event.clientY - point.start) < 4) return
    point.moved = true
    const progress = Math.max(0, Math.min(1, (event.clientY - point.offset) / travel))
    window.scrollTo({ top: progress * maxScroll, behavior: 'instant' })
  }

  return (
    <div
      ref={trackRef}
      className={styles.track}
      data-pagefind-ignore=""
      data-section-scroller=""
      data-idle={!maxScroll || undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(value => value ?? 'hover') }}
      onPointerLeave={() => setOpen(value => value === 'hover' ? null : value)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null) }}
    >
      <button
        ref={trigger}
        type="button"
        className={styles.handle}
        aria-label="Browse sections"
        aria-expanded={Boolean(open)}
        aria-controls={panelId}
        onPointerDown={startDrag}
        onPointerMove={scrub}
        onPointerUp={event => {
          if (!event.isPrimary) return
          skipClick.current = Boolean(drag.current?.moved)
          if (skipClick.current) setOpen(null)
          drag.current = null
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onClick={event => {
          if (skipClick.current && event.detail) return
          setOpen(value => value === 'pinned' ? null : 'pinned')
        }}
      >
        <span className={styles.thumb} aria-hidden style={{ top, height: thumb }} />
        {geom?.tops.map((y, i) => y != null && headings[i] && (
          <span key={headings[i].id} aria-hidden className={styles.tick}
            style={{ top: `${y / geom.docH * 100}%` }} data-depth={headings[i].level}
            data-current={i === current || undefined} />
        ))}
      </button>
      <nav className={styles.panel} hidden={!open} aria-label="Article sections" id={panelId}
        onFocus={() => setOpen('pinned')}>
        <div className={styles.head}>
          <span>Sections</span>
          <span className={styles.count}>{current + 1} / {headings.length}</span>
          <button type="button" aria-label="Close sections" onClick={() => {
            trigger.current?.focus({ preventScroll: true })
            setOpen(null)
          }}><X size={17} aria-hidden /></button>
        </div>
        <ol ref={list}>
          {headings.map((heading, i) => (
            <li key={heading.id} data-depth={heading.level}>
              <a href={`#${encodeURIComponent(heading.id)}`}
                aria-current={i === current ? 'location' : undefined}
                onClick={event => {
                  if (!isPlainAnchorActivation(event)) return
                  event.preventDefault()
                  setOpen(null)
                  arriveAtArticleHeading(heading.id)
                }}>
                <span aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                {heading.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}
