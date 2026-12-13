'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/** Map section offsets to the side track as fonts, diagrams and sticky headers resize. */
export function useScrollMap(items: readonly { id: string }[]) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [geom, setGeom] = useState<{ docH: number; vh: number; trackH: number; tops: (number | null)[] } | null>(null)
  const [scrollY, setScrollY] = useState(0)
  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    setGeom({
      docH: Math.max(1, document.documentElement.scrollHeight),
      vh: window.innerHeight,
      trackH: track.getBoundingClientRect().height,
      tops: items.map((i) => {
        const el = document.getElementById(i.id)
        return el ? el.getBoundingClientRect().top + window.scrollY : null
      }),
    })
  }, [items])

  // Heading offsets shift as images/charts/fonts lay out — re-measure whenever
  // the document body resizes, plus the usual viewport events.
  useEffect(() => {
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(document.body)
    if (trackRef.current) ro?.observe(trackRef.current)
    window.addEventListener('resize', measure)
    window.addEventListener('load', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('load', measure)
    }
  }, [measure])

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setScrollY(window.scrollY))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return { trackRef, geom, scrollY }
}
