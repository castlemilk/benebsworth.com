'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { mayAnimate } from '@/components/ink/motion'
import { altitude, sentence, sunAt, type Place } from '@/lib/ink/sun'
import { cx } from './hiking-cx'

const HOUR = 3600e3
/** On arrival the sun travels this much of its path in nine seconds. */
const RUN = 5 * HOUR
const FRAMES = 60

const Reading = createContext('')

/**
 * The sun where it stands now over a walk. Left to right is the time of day with noon in the
 * middle; it runs right to left in the south, because there you face north to see it. Height is
 * linear, 0° at the horizon and 90° at the top. The arrival is a compositor animation, so the
 * page does no work per frame. Without JavaScript there is no sun and nothing is missing.
 */
export function SunSky({ id, place, className, children }: { id: string; place: Place; className: string; children: ReactNode }) {
  const sky = useRef<HTMLDivElement>(null)
  const disc = useRef<HTMLSpanElement>(null)
  const arc = useRef<SVGPathElement>(null)
  const [reading, setReading] = useState('')
  const { lat, lon, tz } = place

  useEffect(() => {
    const box = sky.current!
    const sun = disc.current!
    const across = (hourAngle: number) => 0.5 + ((lat < 0 ? -1 : 1) * hourAngle) / 360
    const down = (alt: number) => 1 - alt / 90
    const at = (time: number) => {
      const { H, alt } = sunAt(time, lat, lon)
      return `translate(${(across(H) * box.clientWidth).toFixed(1)}px, ${(down(alt) * box.clientHeight).toFixed(1)}px)`
    }
    const settle = () => {
      const now = Date.now()
      const { dec } = sunAt(now, lat, lon)
      const points = Array.from({ length: 121 }, (_, i) => i * 3 - 180)
        .map((hourAngle) => [hourAngle, altitude(hourAngle, lat, dec)])
        .filter(([, alt]) => alt > -2)
        .map(([hourAngle, alt]) => `${(across(hourAngle) * 1000).toFixed(1)} ${(down(alt) * 1000).toFixed(1)}`)
      arc.current!.setAttribute('d', points.length ? `M${points.join('L')}` : 'M0 0')
      sun.style.transform = at(now)
      setReading(sentence(now, { lat, lon, tz }))
    }
    settle()
    box.dataset.ready = ''
    const minute = setInterval(() => { if (!document.hidden) settle() }, 60000)
    window.addEventListener('resize', settle, { passive: true })

    let travel: Animation | undefined
    const arrival = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      arrival.disconnect()
      const now = Date.now()
      travel = sun.animate(
        Array.from({ length: FRAMES + 1 }, (_, i) => ({ transform: at(now - RUN * (1 - i / FRAMES)) })),
        { duration: 9000, easing: 'cubic-bezier(.25, .1, .2, 1)' },
      )
    }, { threshold: 0.35 })
    if (mayAnimate()) arrival.observe(box)

    return () => {
      clearInterval(minute)
      window.removeEventListener('resize', settle)
      arrival.disconnect()
      travel?.cancel()
    }
  }, [lat, lon, tz])

  return <article id={id} className={className}>
    <div ref={sky} className={cx('sky')} aria-hidden="true">
      <svg preserveAspectRatio="none" viewBox="0 0 1000 1000"><path ref={arc} vectorEffect="non-scaling-stroke" /></svg>
      <span ref={disc} className={cx('sun')} />
    </div>
    <Reading.Provider value={reading}>{children}</Reading.Provider>
  </article>
}

/** "3:25 pm there now. The sun is 48° up and sets at 7:28 pm." */
export function SunReading() {
  return <p className={cx('t-label below-sun')}>{useContext(Reading)}</p>
}
