'use client'

import { useRef, useState, type RefObject } from 'react'
import { cx } from './archive-cx'

export type BlogFilterItem = { key: string; label: string; count: number }

/** Topics as words with their counts, then the search. Phones open with four topics and the chosen one. */
export function BlogFilter({
  topics,
  searchQuery,
  onSearchChange,
  activeTopic,
  onTopicChange,
  searchInputRef,
}: {
  topics: BlogFilterItem[]
  searchQuery: string
  onSearchChange: (q: string) => void
  activeTopic: string | null
  onTopicChange: (key: string | null) => void
  searchInputRef?: RefObject<HTMLInputElement | null>
}) {
  const localInputRef = useRef<HTMLInputElement>(null)
  const inputRef = searchInputRef ?? localInputRef
  const [expanded, setExpanded] = useState(false)
  const disclosure = useRef<HTMLButtonElement>(null)
  const hasMore = topics.length > 4
  function choose(key: string | null) {
    onTopicChange(key)
    setExpanded(false)
    if (!key) document.getElementById('all-archive-topics')?.focus({ preventScroll: true })
  }
  const total = topics.reduce((sum, topic) => sum + topic.count, 0)
  return (
    <section id="archive-index" className={cx('wrap finder')} aria-label="Find an article">
      <div
        onKeyDown={(event) => {
          if (event.key === 'Escape' && expanded) {
            setExpanded(false)
            disclosure.current?.focus()
          }
        }}
      >
        <div id="archive-topics" className={cx('topics')} data-compact={hasMore && !expanded} role="group" aria-label="Filter by topic">
          <button id="all-archive-topics" type="button" aria-pressed={!activeTopic} onClick={() => choose(null)}>
            <span>All topics</span><sup>{total}</sup>
          </button>
          {topics.map((topic) => (
            <button
              key={topic.key} type="button" aria-pressed={activeTopic === topic.key}
              onClick={() => choose(activeTopic === topic.key ? null : topic.key)}
            ><span>{topic.label}</span><sup>{topic.count}</sup></button>
          ))}
        </div>
        {hasMore && (
          <button
            ref={disclosure} type="button" className={cx('more-topics')}
            aria-expanded={expanded} aria-controls="archive-topics" onClick={() => setExpanded(!expanded)}
          >{expanded ? 'Fewer topics' : 'More topics'}</button>
        )}
      </div>
      <div className={cx('find')}>
        <div className={cx('search')}>
          <label className={cx('t-label')} htmlFor="archive-search">Search the archive</label>
          <input
            id="archive-search" ref={inputRef} type="search" aria-label="Search posts" placeholder="Search posts, topics or ideas…"
            autoComplete="off" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button" className={cx('clear')} aria-label="Clear search"
              onClick={() => {
                onSearchChange('')
                inputRef.current?.focus()
              }}
            ><span aria-hidden="true">×</span></button>
          )}
        </div>
        <p className={cx('note')} aria-hidden="true">Start with a question.</p>
      </div>
    </section>
  )
}
