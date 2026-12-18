'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { LabEntry } from '@/lib/lab/registry'
import { labThumbFor } from '@/lib/lab/posters'
import { createPainter, type Preview } from '@/components/landing/previews/frame'
import { loadPreview } from '@/components/landing/previews/load'

const motionQuery = '(prefers-reduced-motion: reduce)'

function subscribeMotion(notify: () => void) {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => true)
}

type Props = { entry: LabEntry; tiny?: boolean; paused: boolean }

/** A small, self-contained scene. The simulation and its controls stay on the lab page. */
export function HomeEmbed({ entry, tiny = false, paused }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pause = useRef<((paused: boolean) => void) | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || failed) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) {
      setFailed(true)
      return
    }

    let disposed = false
    let visible = false
    let frozen = true
    let requested = false
    let preview: Preview | undefined
    let paint: ReturnType<typeof createPainter> | undefined
    let raf = 0
    let last = 0
    let time = 1.7 // A composed frame even before motion starts.
    const interval = 1000 / (tiny ? 18 : 24)

    function draw() {
      if (!paint) return
      try {
        paint(time)
      } catch {
        paint = undefined
        setFailed(true)
      }
    }

    function tick(now: number) {
      raf = 0
      if (last === 0 || now - last >= interval - 0.5) {
        if (last) time += Math.min(now - last, 100) / 1000
        last = now
        draw()
      }
      schedule()
    }

    function schedule() {
      if (!visible || !paint || frozen || document.hidden || disposed) {
        cancelAnimationFrame(raf)
        raf = last = 0
      } else if (!raf) {
        raf = requestAnimationFrame(tick)
      }
    }

    function resize() {
      if (!preview || !canvas || !ctx || !visible) return
      // A square foreignObject may be scaled by its SVG viewBox. Only the
      // backing bitmap uses screen pixels. CSS always fills the local tile.
      const box = canvas.getBoundingClientRect()
      if (box.width < 2 || box.height < 2) return
      const density = Math.min(2, window.devicePixelRatio || 1)
      const width = Math.round(box.width * density)
      const height = Math.round(box.height * density)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      paint = createPainter(ctx, preview, tiny, document.documentElement.classList.contains('dark'))
      draw()
      canvas.dataset.ready = 'true'
      schedule()
    }

    const visibility = new IntersectionObserver(entries => {
      // The daily shuffle and an anchor jump can enqueue opposite states for
      // the same canvas before the browser delivers a single batch.
      visible = entries.at(-1)?.isIntersecting ?? false
      if (!visible) return schedule()
      if (requested) return resize()
      requested = true
      loadPreview(entry).then(scene => {
        if (disposed) return
        preview = scene
        resize()
      }).catch(() => { if (!disposed) setFailed(true) })
    })
    const observer = new ResizeObserver(resize)
    const theme = new MutationObserver(resize)
    visibility.observe(canvas)
    observer.observe(canvas)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    document.addEventListener('visibilitychange', schedule)
    pause.current = value => { frozen = value; schedule() }
    return () => {
      disposed = true
      pause.current = null
      cancelAnimationFrame(raf)
      visibility.disconnect()
      observer.disconnect()
      theme.disconnect()
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [entry, tiny, failed])
  useEffect(() => { pause.current?.(paused) }, [entry, paused, tiny])

  // Keep the local poster visible until the first real frame. Once ready, the
  // canvas hides it without a React update or an extra redraw on pointer input.
  return (
    <>
      {!failed && <canvas ref={ref} aria-hidden="true" data-lab-preview={entry.slug} data-paused={paused}
        className="peer block h-full w-full opacity-0 data-[ready=true]:opacity-100" />}
      <img className="absolute inset-0 h-full w-full object-cover peer-data-[ready=true]:hidden"
        src={labThumbFor(entry.slug)} alt="" loading="lazy" decoding="async" fetchPriority="low" />
    </>
  )
}
