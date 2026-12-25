import { useEffect, useState, type RefObject } from 'react'

/** True once the element has been near the screen. Always true where that can't be observed. */
export function useNear(ref: RefObject<Element | null>, wanted = true) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!wanted || near || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '400px' })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [ref, wanted, near])
  return near || typeof IntersectionObserver === 'undefined'
}
