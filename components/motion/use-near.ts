import { useEffect, useState, type RefObject } from 'react'

// The server can't observe it either, but it must agree with the browser's first render, so it says "not yet".
const unobservable = () => typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'

/** True once the element has been near the screen. Always true in a browser that can't tell. */
export function useNear(ref: RefObject<Element | null>, wanted = true) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!wanted || near || unobservable()) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '400px' })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [ref, wanted, near])
  return near || unobservable()
}
