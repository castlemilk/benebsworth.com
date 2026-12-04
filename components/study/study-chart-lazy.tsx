'use client'

import { lazy, Suspense } from 'react'
import type { StudyChart } from '@/lib/gen/study'

// React.lazy, not next/dynamic: dynamic() preloads its chunk whenever the
// wrapping component renders, so every chapter page paid for the chart +
// motion bundle even with zero charts. lazy() only fetches when a chart
// actually mounts, so chart-free chapters ship nothing.
const Inner = lazy(() => import('@/components/study/study-chart').then((m) => ({ default: m.StudyChartFigure })))

export function StudyChartFigureLazy({ chart }: { chart: StudyChart }) {
  return (
    <Suspense fallback={<div className="min-h-32 animate-pulse rounded-lg bg-muted/40" aria-hidden />}>
      <Inner chart={chart} />
    </Suspense>
  )
}
