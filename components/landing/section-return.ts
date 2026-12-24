'use client'

import { useEffect } from 'react'

const sections = ['#projects-heading', '#latest-writing-heading', '#from-the-lab-heading']

/** Back to an address with a heading in it returns to where the reader was, not to the heading. */
export function useSectionReturn() {
  useEffect(() => {
    const { hash } = window.location
    // Chromium and WebKit may follow the fragment again on Back when the
    // streamed content replaces the loading screen. Keep the offset per entry.
    function rememberPosition() {
      const { hash } = window.location
      if (!sections.includes(hash)) return
      history.replaceState({ ...history.state, homeSection: { hash, top: window.scrollY } }, '')
    }
    // In-app links leave the document alive, so pagehide won't fire.
    function onLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (link instanceof HTMLAnchorElement && link.pathname !== window.location.pathname) rememberPosition()
    }
    document.addEventListener('click', onLink, true)
    window.addEventListener('pagehide', rememberPosition)
    const frame = requestAnimationFrame(() => {
      if (!sections.includes(hash) || hash !== window.location.hash) return
      const saved = history.state?.homeSection
      if (saved?.hash === hash && Number.isFinite(saved.top)) {
        window.scrollTo({ top: saved.top, behavior: 'instant' })
        return
      }
      // A cold load can miss a heading while the streamed main is hidden.
      const navigation = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
      if ((navigation && navigation.type !== 'navigate') || window.scrollY !== 0) return
      const target = document.getElementById(hash.slice(1))
      if (target && target.getBoundingClientRect().top >= window.innerHeight) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    })
    return () => {
      document.removeEventListener('click', onLink, true)
      window.removeEventListener('pagehide', rememberPosition)
      cancelAnimationFrame(frame)
    }
  }, [])
}

export function SectionReturn() {
  useSectionReturn()
  return null
}
