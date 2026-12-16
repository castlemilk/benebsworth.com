'use client'

import styles from './archive-discovery.module.css'
import { useMemo, useRef } from 'react'
import { replaceFilters, useFilterParams } from '@/components/site/use-filter-params'
import { TOPIC, topicFor } from '@/lib/topics'
import type { BlogPostSummary } from '@/lib/content'
import { BlogFilter, type BlogFilterItem } from '@/components/blog/blog-filter'
import { BlogPostCard } from '@/components/blog/blog-post-card'
import { GammaButton } from '@/components/gamma/GammaButton'

const TOPIC_ACCENT_REVERSE: Record<string, string> = {}
for (const [key, t] of Object.entries(TOPIC)) {
  TOPIC_ACCENT_REVERSE[t.label] = key
}

function topicKey(post: BlogPostSummary): string {
  const t = topicFor(post)
  return TOPIC_ACCENT_REVERSE[t.label] ?? 'technology'
}

export function BlogContent({ posts }: { posts: BlogPostSummary[] }) {
  const params = useFilterParams()
  // The distinct q parameter belongs to the site-wide search dialog.
  const query = params.get('archiveQuery') ?? ''
  const requestedTopic = params.get('topic')
  const searchInputRef = useRef<HTMLInputElement>(null)

  const navItems: BlogFilterItem[] = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const p of posts) {
      const k = topicKey(p)
      counts[k] = (counts[k] ?? 0) + 1
    }
    return Object.entries(TOPIC)
      .filter(([key]) => counts[key] > 0)
      .map(([key, t]) => ({
        key,
        label: t.label,
        accent: t.accent,
        count: counts[key] ?? 0,
      }))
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

  const filterLabel = (() => {
    const parts: string[] = []
    if (query.trim()) parts.push(`"${query.trim()}"`)
    if (topicFilter) {
      const t = Object.values(TOPIC).find((t) => TOPIC_ACCENT_REVERSE[t.label] === topicFilter)
      if (t) parts.push(t.label)
    }
    return parts.join(' · ')
  })()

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

      {filtered !== null ? (
        <section className="pt-6">
          <div>
            <p role="status" className={`${styles.status} font-label text-base text-muted`}>
              {filtered.length} result{filtered.length !== 1 ? 's' : ''}
              {filterLabel && <> for {filterLabel}</>}
            </p>
          </div>
          {filtered.length > 0 ? (
            <div className="mt-2">
              {filtered.map((p) => (
                <BlogPostCard key={p.slug} post={p} />
              ))}
            </div>
          ) : (
            <div className={styles.emptyRecovery}>
              <h2>No matching field notes</h2>
              <p>No posts match your search. Try a different term or topic.</p>
              {posts.length > 0 && <GammaButton
                type="button"
                variant="secondary"
                onClick={() => {
                  replaceFilters({ archiveQuery: '', topic: null })
                  searchInputRef.current?.focus()
                }}
              >Clear filters</GammaButton>}
            </div>
          )}
        </section>
      ) : (
        <section>
          {posts.length === 0 && <p role="status" className={styles.empty}>No posts are available yet.</p>}
          {posts.map((post, index) => (
            <BlogPostCard key={post.slug} post={post} featured={index === 0} />
          ))}
        </section>
      )}
    </>
  )
}
