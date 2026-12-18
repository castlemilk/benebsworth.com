import type { CSSProperties } from 'react'
import clsx from 'clsx'
import type { Topic } from '@/lib/topic-catalog'

type TopicMarkerProps = {
  topic: Topic
  /** marker glyph size in px (the icon sits in a circular ink well) */
  size?: number
  className?: string
}

/**
 * Refined topic *marker* — a small accent-tinted chip carrying the original
 * topic glyph + a readable label. Deliberately NOT a big rounded hero icon: it reads
 * as an editorial category tag, color-coded by topic. Plain <img> keeps the
 * asset path in the statically-exported HTML and avoids CLS (fixed dimensions).
 */
export function TopicMarker({ topic, size = 16, className }: TopicMarkerProps) {
  return (
    <span
      className={clsx(
        'topic-lozenge topic-lozenge--primary',
        className,
      )}
      style={{ '--ink': topic.accent } as CSSProperties}
    >
      <TopicGlyph topic={topic} size={size} />
      <span>{topic.label}</span>
    </span>
  )
}

/** Brand images retain their colours; reviewed custom SVGs inherit theme ink. */
export function TopicGlyph({ topic, size = 16 }: { topic: Topic; size?: number }) {
  return <span aria-hidden="true" className="topic-lozenge__glyph" style={{ width: size, height: size }}>
    {topic.renderMode === 'mask' ? <span style={{ display: 'block', width: size, height: size,
      backgroundColor: 'currentColor', mask: `url("${topic.icon}") center / contain no-repeat`,
      WebkitMask: `url("${topic.icon}") center / contain no-repeat` }} /> :
      <img src={topic.icon} alt="" loading="lazy" decoding="async" width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} />}
  </span>
}
