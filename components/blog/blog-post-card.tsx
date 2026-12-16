import Link from 'next/link'
import type { BlogPostSummary } from '@/lib/content'
import { topicFor } from '@/lib/topics'
import { fmtDate } from '@/lib/format'
import { FolioEntry } from './folio-entry'
import { TopicMarker } from './topic-marker'
import styles from './archive-discovery.module.css'

/** The lead and each search result use the same date, topic and reading order. */
export function BlogPostCard({ post, featured = false }: { post: BlogPostSummary; featured?: boolean }) {
  const topic = topicFor(post)
  const image = featured ? post.heroImage : post.thumbnail || post.heroImage
  return (
    <Link href={`/blog/${post.slug}/`} className={styles.link} aria-labelledby={`post-${post.slug}`}>
      <FolioEntry accent={topic.accent} className={featured ? styles.feature : styles.row}>
        <div className={styles.meta}>
          {featured && <span className={styles.latest}>Latest</span>}
          <TopicMarker topic={topic} />
          <time dateTime={post.date}>{fmtDate(post.date)}</time>
          {post.readingTime > 0 && <span>{post.readingTime} min read</span>}
        </div>
        <h2 id={`post-${post.slug}`}>{post.title}</h2>
        {post.description && <p>{post.description}</p>}
        {image ? (
          <img
            className={styles.art}
            src={image}
            alt=""
            loading={featured ? 'eager' : 'lazy'}
            fetchPriority={featured ? 'high' : 'auto'}
            decoding="async"
            width={featured ? 600 : 160}
            height={featured ? 400 : 112}
          />
        ) : featured && <img className={styles.symbol} src={topic.icon} alt="" aria-hidden width={112} height={112} />}
      </FolioEntry>
    </Link>
  )
}
