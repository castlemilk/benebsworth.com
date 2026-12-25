'use client'

import { Suspense, use, useEffect, useRef, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { Otherwise } from '@/components/lab/otherwise'
import { SPATIAL_CATALOG } from '@/lib/lab/spatial/catalog'
import { loadSpatialLesson } from '@/lib/lab/spatial/loaders'
import type { SpatialLesson } from '@/lib/lab/spatial/types'

const Workbench = dynamic(() => import('@/components/lab/spatial/workbench').then(m => m.SpatialWorkbench))

const lessons = new Map<string, Promise<SpatialLesson>>()
function lessonOf(slug: string) {
  let lesson = lessons.get(slug)
  if (!lesson) lessons.set(slug, lesson = loadSpatialLesson(slug))
  return lesson
}
const Written = ({ slug, page }: { slug: string; page: boolean }) => <Workbench lesson={use(lessonOf(slug))} page={page} />

/**
 * A spatial Lab, written into the page when the site is built, so it stands at its full height from the
 * start and nothing below it moves. Its code then wakes the controls, and the scene once it is near.
 *
 * In an article it may wake after the words around it. On its own page (`page`) it has no Suspense
 * boundary: React would send that part late and leave a gap to be filled, in full view.
 */
export function SpatialLab({ slug, page = false }: { slug: string; page?: boolean }) {
  if (!SPATIAL_CATALOG.some(item => item.slug === slug)) return null
  const lab = <Written slug={slug} page={page} />
  return <Otherwise instead={<FetchedLab slug={slug} />}>
    <div className="not-prose my-10 min-w-0" data-spatial-lab={slug}>
      {page ? lab : <Suspense fallback={<Waiting slug={slug}>Loading interactive model…</Waiting>}>{lab}</Suspense>}
    </div>
  </Otherwise>
}

function Waiting({ slug, children }: { slug: string; children: ReactNode }) {
  const entry = SPATIAL_CATALOG.find(item => item.slug === slug)!
  return <div className="flex min-h-[440px] flex-col justify-center rounded-2xl border border-[var(--color-border)] bg-surface p-8">
    <p className="type-label text-muted">Spatial lab</p>
    <p className="mt-3 font-display text-2xl text-fg">{entry.title}</p>
    <p className="mt-3 max-w-prose text-muted">{entry.blurb}</p>
    {typeof children === 'string' ? <p className="mt-6 text-sm text-muted" role="status">{children}</p> : children}
  </div>
}

/** Takes over when the lab's code could not be fetched: it tries again as the lab comes near, or on request. */
function FetchedLab({ slug }: { slug: string }) {
  const root = useRef<HTMLDivElement>(null)
  const [lesson, setLesson] = useState<SpatialLesson | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      observer.disconnect()
      loadSpatialLesson(slug).then(data => { if (!cancelled) setLesson(data) }).catch(() => { if (!cancelled) setFailed(true) })
    }, { rootMargin: '400px' })
    if (root.current) observer.observe(root.current)
    return () => { cancelled = true; observer.disconnect() }
  }, [slug, attempt])
  return <div ref={root} className="not-prose my-10 min-w-0" data-spatial-lab={slug}>
    {lesson?.slug === slug ? <Workbench key={slug} lesson={lesson} /> : <Waiting slug={slug}>
      {failed ? <button className="mt-4 self-start underline" onClick={() => { setFailed(false); setAttempt(n => n + 1) }}>Retry loading experiment</button> : 'Loading interactive model…'}
    </Waiting>}
  </div>
}
