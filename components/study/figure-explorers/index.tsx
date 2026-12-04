'use client'

import { lazy, Suspense, useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import styles from './styles.module.css'

const figures = {
  'vol3/05_kv_cache': { id: 'logical-to-physical-kv-blocks', label: 'Step through the token writes', Component: lazy(() => import('./paging')) },
  'vol2/03_network_fabrics': { id: 'torus-bisection', label: 'Explore the cut in 3D', Component: lazy(() => import('./torus')) },
}

export function FigureExplorer({ chapterId, body }: { chapterId: string; body: RefObject<HTMLDivElement | null> }) {
  const figure = Object.hasOwn(figures, chapterId) ? figures[chapterId as keyof typeof figures] : undefined
  const [caption, setCaption] = useState<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setCaption(figure && body.current?.querySelector<HTMLElement>(`#fig-${figure.id} > figcaption`) || null)
  }, [figure, body])
  if (!caption || !figure) return null
  return createPortal(<details className={styles.explorer} data-study-explorer onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{figure.label}</summary>
    {open && <Suspense fallback={<p role="status">Loading model…</p>}><figure.Component /></Suspense>}
  </details>, caption)
}
