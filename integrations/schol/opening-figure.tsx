'use client'

import { useEffect, useState } from 'react'
import './opening.css'
import { fetchAfterScripts, filesForLink, nameLink, OPENING_FILES } from './opening'

/** The opening view has about two hundred bones; a loading one has a floor. */
const DRAWN = 80

type Scene = { traverseVisible(visit: (object: { type: string }) => void): void }
function modelDrawn(): boolean {
  let meshes = 0
  ;(window as { __scholScene?: Scene }).__scholScene?.traverseVisible(object => { if (object.type === 'Mesh') meshes++ })
  return meshes > DRAWN
}

/**
 * The skeleton as a picture, standing exactly where the model will stand. It
 * goes as soon as the model is drawn, or when the visitor asks for another view.
 */
export function OpeningFigure({ page }: { page: boolean }) {
  const [state, setState] = useState<'waiting' | 'leaving' | 'gone'>('waiting')
  useEffect(() => {
    if (state === 'gone') return
    if (state === 'leaving') {
      const timer = setTimeout(() => setState('gone'), 350)
      return () => clearTimeout(timer)
    }
    const look = () => {
      if (modelDrawn()) setState('leaving')
      else if ((page && location.search) || document.querySelector('.schol-fallback')) setState('gone')
    }
    const choose = (event: Event) => {
      const target = event.target as HTMLElement
      // Turning the empty stage keeps the picture. Any control may change the view.
      if (target.closest('.schol') && target.tagName !== 'CANVAS') setState('gone')
    }
    const timer = setInterval(look, 100)
    document.addEventListener('click', choose, true)
    document.addEventListener('change', choose, true)
    return () => {
      clearInterval(timer)
      document.removeEventListener('click', choose, true)
      document.removeEventListener('change', choose, true)
    }
  }, [state, page])
  if (state === 'gone') return null
  return (
    <div className="schol-opening" data-page={page || undefined} data-leaving={state === 'leaving' || undefined}>
      <img src="/schol-opening.avif" width={566} height={1079} alt="" fetchPriority={page ? 'high' : undefined} loading={page ? 'eager' : 'lazy'} decoding="async" />
      <p role="status">The 3D model is on its way</p>
    </div>
  )
}

const LAST_VIEW = 'schol:last-view'
const LONGEST = 2000

/** The full page's own files: the skeleton, and whatever its link needs. */
export function OpeningFiles() {
  useEffect(() => fetchAfterScripts([...OPENING_FILES, ...filesForLink(location.search)]), [])
  return null
}

/** Remember where a visitor was, and offer it when they open the plain page. */
export function LastView() {
  const [last, setLast] = useState<string | null>(null)
  useEffect(() => {
    const read = () => {
      try {
        const saved = location.search ? null : localStorage.getItem(LAST_VIEW)
        if (saved?.startsWith('?') && saved.length < LONGEST) setLast(saved)
      } catch { /* Storage is off, so there is nothing to offer. */ }
    }
    const save = () => {
      if (document.visibilityState !== 'hidden' || !location.search || location.search.length >= LONGEST) return
      try { localStorage.setItem(LAST_VIEW, location.search) } catch { /* as above */ }
    }
    const timer = setTimeout(read, 0)
    document.addEventListener('visibilitychange', save)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', save)
    }
  }, [])
  // Once they start on something else, the offer is in the way.
  useEffect(() => {
    if (!last) return
    const leave = (event: Event) => { if ((event.target as HTMLElement).closest('.schol')) setLast(null) }
    document.addEventListener('pointerdown', leave)
    return () => document.removeEventListener('pointerdown', leave)
  }, [last])
  if (!last) return null
  return (
    <aside className="schol-last-view" aria-label="Your last visit">
      <a href={`/schol/${last}`}>Go back to {nameLink(last)}</a>
      <button type="button" aria-label="Dismiss" onClick={() => setLast(null)}>×</button>
    </aside>
  )
}
