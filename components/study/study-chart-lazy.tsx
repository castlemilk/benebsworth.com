'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { StudyChart } from '@/lib/gen/study'

// React.lazy + IntersectionObserver: defers fetching the heavy chart + motion
// bundles (~360 KB raw) until the reader scrolls within 400px of a chart slot.
const Inner = lazy(() => import('@/components/study/study-chart').then((m) => ({ default: m.StudyChartFigure })))

export function StudyChartFigureLazy({ chart }: { chart: StudyChart }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (visible) return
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
      { rootMargin: '400px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  if (!visible) {
    return <div ref={ref} className="min-h-32 rounded-lg bg-muted/40" aria-hidden />
  }

  return (
    <Suspense fallback={<div className="min-h-32 animate-pulse rounded-lg bg-muted/40" aria-hidden />}>
      <Inner chart={chart} />
    </Suspense>
  )
}
