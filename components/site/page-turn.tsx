'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * A thin red line across the top while the next page is on its way. The page you are reading stays until
 * the next one is ready, so on a slow connection this is what says that the click was taken. It waits a
 * moment before it draws (see `.page-turn`), so a quick turn shows nothing.
 */
export function PageTurn() {
  const path = usePathname()
  const [from, setFrom] = useState<string | null>(null)
  if (from !== null && from !== path) setFrom(null) // arrived

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      // Next takes over a link by preventing the browser's own navigation, so any other click is not a page turn.
      if (event.defaultPrevented && link?.origin === window.location.origin && link.pathname !== window.location.pathname) setFrom(path)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [path])

  return from === path ? <div className="page-turn" aria-hidden /> : null
}
