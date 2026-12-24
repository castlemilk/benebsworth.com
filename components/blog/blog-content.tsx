'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Film } from '@/components/ink/film'
import { Plate } from '@/components/ink/plate'
import { replaceFilters, useFilterParams } from '@/components/site/use-filter-params'
import type { BlogPostSummary } from '@/lib/content'
import { hasPlate } from '@/lib/ink/plates'
import { TOPIC, resolveSummaryTopicKey } from '@/lib/topic-catalog'
import { cx } from './archive-cx'
import { BlogFilter, type BlogFilterItem } from './blog-filter'

/** The archive opens with this many rows; the rest wait for a press. */
const OPENING_ROWS = 24
const RECENT = 6

const topicKey = (post: BlogPostSummary): string => resolveSummaryTopicKey(post)
const meta = (post: BlogPostSummary) => `${TOPIC[resolveSummaryTopicKey(post)].label}, ${post.readingTime} min`
const plateOf = (post: BlogPostSummary) => ({ slug: post.slug, image: post.heroImage, printed: hasPlate(post) })
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-AU', { ...options, timeZone: 'UTC' })
  return (date: string) => formatter.format(new Date(date))
}
const fullDate = format({ day: 'numeric', month: 'long', year: 'numeric' })
const month = format({ month: 'long', year: 'numeric' })
const day = format({ day: 'numeric' })

export function BlogContent({ posts }: { posts: BlogPostSummary[] }) {
  const params = useFilterParams()
  // The distinct q parameter belongs to the site-wide search dialog.
  const query = params.get('archiveQuery') ?? ''
  const requestedTopic = params.get('topic')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)

  const navItems: BlogFilterItem[] = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const p of posts) {
      const k = topicKey(p)
      counts[k] = (counts[k] ?? 0) + 1
    }
    return Object.entries(TOPIC)
      .filter(([key]) => counts[key] > 0)
      .map(([key, { label }]) => ({ key, label, count: counts[key] }))
      .sort((a, b) => b.count - a.count)
  }, [posts])

  const topicFilter = navItems.some(item => item.key === requestedTopic) ? requestedTopic : null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let results = posts
    if (q) {
      results = results.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)),
      )
    }
    if (topicFilter) {
      results = results.filter((p) => topicKey(p) === topicFilter)
    }
    if (!q && !topicFilter) return null
    return results
  }, [query, topicFilter, posts])

  const filterLabel = [
    query.trim() && `"${query.trim()}"`,
    topicFilter && TOPIC[topicFilter as keyof typeof TOPIC].label,
  ].filter(Boolean).join(' · ')

  const rows = filtered ?? posts
  const late = !filtered && !open && rows.length > OPENING_ROWS
  const months = useMemo(() => {
    const groups: { name: string; rows: { post: BlogPostSummary; index: number }[] }[] = []
    rows.forEach((post, index) => {
      const name = month(post.date)
      if (groups.at(-1)?.name !== name) groups.push({ name, rows: [] })
      groups.at(-1)!.rows.push({ post, index })
    })
    return groups
  }, [rows])
  const [lead, ...others] = posts
  const recent = others.slice(0, RECENT)
  const lateClass = (index: number) => (late && index >= OPENING_ROWS ? cx('late') : undefined)

  return (
    <>
      <BlogFilter
        topics={navItems}
        searchQuery={query}
        onSearchChange={q => replaceFilters({ archiveQuery: q })}
        activeTopic={topicFilter}
        onTopicChange={topic => replaceFilters({ topic })}
        searchInputRef={searchInputRef}
      />

      {!filtered && lead && <>
        <section className={cx('section wrap grid lead')} aria-label="Newest">
          <Link href={`/blog/${lead.slug}/`} prefetch={false}>
            <Plate {...plateOf(lead)} sizes="(min-width: 900px) 856px, 92vw" className={cx('lead-plate')} />
            <div>
              <p className={cx('t-label')}><time dateTime={lead.date}>{fullDate(lead.date)}</time>. {meta(lead)}</p>
              <h2 className={cx('t-lead')}>{lead.title}</h2>
              <p className={cx('t-body')}>{lead.description}</p>
            </div>
          </Link>
        </section>
        {recent.length > 0 && <section className={cx('section wrap recent')} aria-label="Recent">
          <ul className={cx('grid')}>
            {recent.map((post) => <li key={post.slug}>
              <Link href={`/blog/${post.slug}/`} prefetch={false}>
                <Plate {...plateOf(post)} sizes="(min-width: 900px) 416px, (min-width: 700px) 45vw, 38vw" />
                <div>
                  <h3 className={cx('t-item')}>{post.title}</h3>
                  <p className={cx('t-label')}>{meta(post)}</p>
                </div>
              </Link>
            </li>)}
          </ul>
        </section>}
        <Film name="ink" className={cx('section film-over')}>Generated film, ink in water.</Film>
      </>}

      <section className={cx('wrap section archive')} aria-labelledby="archive-heading">
        <header className={cx('head archive-head')}>
          <h2 className={cx('t-section')} id="archive-heading">The archive</h2>
          {filtered || posts.length === 0
            ? <p role="status" className={cx('t-label')}>
              {filtered ? <>{filtered.length} result{filtered.length !== 1 ? 's' : ''}{filterLabel && <> for {filterLabel}</>}</> : 'No posts are available yet.'}
            </p>
            : <p className={cx('t-label')}>{posts.length} articles, newest first</p>}
        </header>

        {months.map(({ name, rows: entries }) => <section key={name} className={[cx('month'), lateClass(entries[0].index)].filter(Boolean).join(' ')} aria-label={name}
          // the height of its rows, so that the page is the right length before they are drawn
          style={{ containIntrinsicSize: `auto ${2.5 + 2.58 * entries.filter(({ index }) => !lateClass(index)).length}rem` }}
        >
          <h3 className={cx('t-item')}>{name}</h3>
          <ol>
            {entries.map(({ post, index }) => <li key={post.slug} data-archive-row="" className={lateClass(index)}>
              <Link href={`/blog/${post.slug}/`} prefetch={false}>
                <time dateTime={post.date} aria-label={fullDate(post.date)}>{day(post.date)}</time>
                <span className={cx('row-t')}>{post.title}</span>
                <span className={cx('t-label')}>{meta(post)}</span>
              </Link>
            </li>)}
          </ol>
        </section>)}
        {late && <>
          <button type="button" className={cx('more show-all')} onClick={() => setOpen(true)}><span>Show all {posts.length} articles</span> <i aria-hidden="true">↓</i></button>
          <noscript><style>{`.${cx('late').split(' ')[0]}{display:revert}.${cx('month').split(' ')[0]}{display:grid}`}</style></noscript>
        </>}

        {filtered?.length === 0 && posts.length > 0 && <div className={cx('none')}>
          <h3 className={cx('t-lead')}>No matching field notes</h3>
          <p className={cx('t-body')}>No posts match your search. Try a different term or topic.</p>
          <button
            type="button" className={cx('more')}
            onClick={() => {
              replaceFilters({ archiveQuery: '', topic: null })
              searchInputRef.current?.focus()
            }}
          ><span>Clear filters</span></button>
        </div>}
      </section>
    </>
  )
}
