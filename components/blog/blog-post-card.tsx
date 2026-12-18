import Link from 'next/link'
import type { BlogPostSummary } from '@/lib/content'
import { resolveSummaryTopic } from '@/lib/topic-catalog'
import { fmtDate } from '@/lib/format'
import { FolioEntry } from './folio-entry'
import { TopicMarker } from './topic-marker'
import styles from './archive-discovery.module.css'

/** The lead and each search result use the same date, topic and reading order. */
export function BlogPostCard({ post, featured = false }: { post: BlogPostSummary; featured?: boolean }) {
  const topic = resolveSummaryTopic(post)
  const image = featured ? post.heroImage : post.thumbnail || post.heroImage
  const hasGeneratedThumbs = post.thumbnail === `/blog-thumbs/${post.slug}-400.webp`
  const leadSrcSet = featured && hasGeneratedThumbs && post.heroImage
    ? `/blog-thumbs/${post.slug}-400.webp 360w, /blog-thumbs/${post.slug}-800.webp 720w`
    : undefined
  return (
    <FolioEntry accent={topic.accent} className={featured ? styles.feature : styles.row}>
      <div className={styles.meta}>
        {featured && <span className={styles.latest}>Latest</span>}
        <TopicMarker topic={topic} />
        <time dateTime={post.date}>{fmtDate(post.date)}</time>
        {post.readingTime > 0 && <span>{post.readingTime} min read</span>}
      </div>
      <h2 id={`post-${post.slug}`}>
        <Link href={`/blog/${post.slug}/`} prefetch={false} className={styles.link}>
          {post.title}
        </Link>
      </h2>
      {post.description && <p>{post.description}</p>}
      {image ? (
        <img
          className={styles.art}
          src={image}
          srcSet={leadSrcSet}
          sizes={leadSrcSet ? '(max-width: 760px) calc(100vw - 32px), 520px' : undefined}
          alt=""
          loading={featured ? 'eager' : 'lazy'}
          fetchPriority={featured ? 'high' : 'auto'}
          decoding="async"
          width={featured ? 600 : 160}
          height={featured ? 400 : 112}
        />
      ) : featured && <img className={styles.symbol} src={topic.icon} alt="" aria-hidden width={112} height={112} />}
    </FolioEntry>
  )
}
