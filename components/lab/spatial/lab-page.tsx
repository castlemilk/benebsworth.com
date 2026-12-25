'use client'

import { use } from 'react'
import dynamic from 'next/dynamic'
import { Otherwise } from '@/components/lab/otherwise'
import { SpatialLab } from '@/components/mdx/spatial-lab'
import { loadSpatialLesson } from '@/lib/lab/spatial/loaders'
import type { SpatialLesson } from '@/lib/lab/spatial/types'

const Workbench = dynamic(() => import('./workbench').then(m => m.SpatialWorkbench))
const lessons = new Map<string, Promise<SpatialLesson>>()
function lessonOf(slug: string) {
  let lesson = lessons.get(slug)
  if (!lesson) lessons.set(slug, lesson = loadSpatialLesson(slug))
  return lesson
}
const Bench = ({ slug }: { slug: string }) => <Workbench lesson={use(lessonOf(slug))} page />

/**
 * The instrument on a Lab's own page, written into the page when the site is built, so it is there at its
 * full height from the start and nothing below it moves. Its code then wakes the controls and the scene.
 * It has no Suspense boundary of its own: React would send that part late and leave a gap to be filled.
 * If that code can't be fetched, the lab as articles embed it takes over: it has a retry button.
 */
export function SpatialLabPage({ slug }: { slug: string }) {
  return <Otherwise instead={<SpatialLab slug={slug} />}>
    <div className="not-prose my-10 min-w-0" data-spatial-lab={slug}>
      <Bench slug={slug} />
    </div>
  </Otherwise>
}
