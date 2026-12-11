'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Hike } from '@/lib/gen/content'
import { hikeImagery } from '@/content/hiking-imagery'
import { hikeReelFor, type HikeReelItem } from '@/content/hiking-reels'
import styles from './hike-media-card.module.css'

type HikeMediaCardProps = {
  hike: Hike
  variant?: 'feature' | 'standard' | 'compact'
  priority?: boolean
}

function imageryItem(hike: Hike, useIllustration = false): HikeReelItem {
  const media = hikeImagery(hike, useIllustration)
  return {
    type: 'image',
    src: media.src,
    srcSet: media.srcSet,
    width: media.width,
    height: media.height,
    alt: media.alt,
    caption: media.kind === 'photograph' ? media.caption : '',
    position: media.position,
  }
}

function ReelVideo({ item, active, current, onError }: {
  item: HikeReelItem
  active: boolean
  current: boolean
  onError: () => void
}) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (active && current) {
      node.currentTime = 0
      void node.play().catch(() => undefined)
    } else {
      node.pause()
      node.currentTime = 0
    }
  }, [active, current])

  return <video
    ref={ref}
    className={`${styles.mediaItem} ${styles.videoItem}${current ? ` ${styles.current}` : ''}`}
    src={item.src}
    poster={item.poster}
    width={item.width}
    height={item.height}
    muted
    playsInline
    loop
    preload={active ? 'auto' : 'none'}
    aria-hidden="true"
    style={{ objectPosition: item.position }}
    onError={onError}
  />
}

export function HikeMediaCard({ hike, variant = 'standard', priority = false }: HikeMediaCardProps) {
  const reel = hikeReelFor(hike.slug)
  const fallback = useMemo(() => imageryItem(hike), [hike])
  const illustrationFallback = useMemo(() => imageryItem(hike, true), [hike])
  const items = useMemo<HikeReelItem[]>(() => reel?.items ?? [fallback], [reel, fallback])
  const [active, setActive] = useState(false)
  const [hasActivated, setHasActivated] = useState(false)
  const [index, setIndex] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [failedSources, setFailedSources] = useState<string[]>([])

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!active || reducedMotion || items.length < 2) return
    const item = items[index % items.length]
    const delay = item.type === 'video' ? 4200 : 1450
    const timer = window.setTimeout(() => setIndex(current => (current + 1) % items.length), delay)
    return () => window.clearTimeout(timer)
  }, [active, index, items, reducedMotion])

  const activate = () => {
    setActive(true)
    setHasActivated(true)
  }
  const deactivate = () => {
    setActive(false)
    setIndex(0)
  }
  const markFailed = (src: string) => setFailedSources(sources => sources.includes(src) ? sources : [...sources, src])
  const shownIndex = reducedMotion ? 0 : index % items.length
  const resolveItem = (item: HikeReelItem): HikeReelItem | null => {
    if (!item.src) return null
    if (!failedSources.includes(item.src)) return item
    if (item.type === 'video' && item.poster && !failedSources.includes(item.poster)) {
      return { ...item, type: 'image', src: item.poster, srcSet: undefined }
    }
    if (fallback.src && item.src !== fallback.src && !failedSources.includes(fallback.src)) return fallback
    if (illustrationFallback.src && item.src !== illustrationFallback.src && !failedSources.includes(illustrationFallback.src)) return illustrationFallback
    return null
  }
  const currentItem = resolveItem(items[shownIndex]) ?? resolveItem(fallback)
  const currentCaption = currentItem?.caption ?? 'Image unavailable'
  const style = { '--card-accent': hike.accent } as CSSProperties

  return <Link
    href={`/hiking/${hike.slug}/`}
    className={`${styles.card} ${styles[variant]}${active && !reducedMotion ? ` ${styles.active}` : ''}`}
    style={style}
    onMouseEnter={activate}
    onMouseLeave={deactivate}
    onFocus={activate}
    onBlur={deactivate}
  >
    <div className={styles.media} aria-hidden="true">
      {items.map((item, itemIndex) => {
        if (itemIndex !== 0 && (!hasActivated || reducedMotion)) return null
        const resolved = resolveItem(item)
        const current = itemIndex === shownIndex
        if (!resolved) return <div key={item.src} className={`${styles.mediaItem} ${styles.unavailable}${current ? ` ${styles.current}` : ''}`}>Image unavailable</div>
        if (resolved.type === 'video') {
          return <ReelVideo key={resolved.src} item={resolved} active={active && !reducedMotion} current={current} onError={() => markFailed(resolved.src)} />
        }
        return <img
          key={`${item.src}-${resolved.src}`}
          className={`${styles.mediaItem}${current ? ` ${styles.current}` : ''}`}
          src={resolved.src}
          srcSet={resolved.srcSet}
          sizes={variant === 'feature' ? '(max-width: 900px) 100vw, 62vw' : variant === 'compact' ? '(max-width: 700px) 100vw, 33vw' : '(max-width: 700px) 100vw, 50vw'}
          alt=""
          width={resolved.width}
          height={resolved.height}
          loading={priority && itemIndex === 0 ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority && itemIndex === 0 ? 'high' : undefined}
          style={{ objectPosition: resolved.position }}
          onError={() => markFailed(resolved.src)}
        />
      })}
      <div className={styles.scrim} />
    </div>
    {items.length > 1 && <div className={styles.reelProgress} aria-hidden="true">
      {items.map((item, itemIndex) => <span key={item.src} className={itemIndex === shownIndex ? styles.progressCurrent : itemIndex < shownIndex ? styles.progressSeen : undefined} />)}
    </div>}
    <div className={styles.content}>
      <div className={styles.topline}>
        <span>{hike.region} · {hike.country}</span>
        <span>{hike.status === 'planned' ? 'Planned' : hike.year}</span>
      </div>
      <div className={styles.bottom}>
        {currentCaption && <p className={styles.caption} aria-hidden="true">{currentCaption}</p>}
        <h3>{hike.name}</h3>
        <p className={styles.summary}>{hike.summary}</p>
        <div className={styles.bottomRow}>
          <dl className={styles.stats}>
            <div><dt>Distance</dt><dd>{hike.distanceKm} km</dd></div>
            <div><dt>Duration</dt><dd>{hike.days} days</dd></div>
            <div><dt>High point</dt><dd>{hike.maxAltitudeM.toLocaleString('en-AU')} m</dd></div>
          </dl>
          <span className={styles.action}>
            Open journal
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </div>
      </div>
    </div>
  </Link>
}
