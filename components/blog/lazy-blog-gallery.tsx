'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const BlogGalleryInner = lazy(() => import('./blog-gallery').then((m) => ({ default: m.BlogGallery })))

/**
 * Viewport-gated wrapper around BlogGallery. Keeps GCS manifest/storage
 * utilities and lightbox UI out of the initial article JS bundle until the
 * reader approaches the end of the article.
 */
export function LazyBlogGallery({ slug, accent }: { slug: string; accent?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        setVisible(true)
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (!visible) return <div ref={ref} aria-hidden="true" />
  return (
    <Suspense fallback={null}>
      <BlogGalleryInner slug={slug} accent={accent} />
    </Suspense>
  )
}
