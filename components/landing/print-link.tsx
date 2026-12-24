'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { mayAnimate } from '@/components/ink/motion'
import { cx } from './landing-cx'

/** A project print that makes its one gesture when it is first seen, and again under the hand. */
export function PrintLink({ slug, href, children }: { slug: string; href: string; children: ReactNode }) {
  const link = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const el = link.current
    const print = el?.querySelector('svg')
    if (!el || !print || !mayAnimate()) return
    let timer: ReturnType<typeof setTimeout>
    const play = () => {
      if (el.dataset.play) return
      el.dataset.play = slug
      void Promise.allSettled(el.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => { delete el.dataset.play })
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      seen.disconnect()
      timer = setTimeout(play, 350)
    }, { threshold: 0.6 })
    seen.observe(print)
    el.addEventListener('pointerenter', play)
    el.addEventListener('focus', play)
    return () => {
      clearTimeout(timer)
      seen.disconnect()
      el.removeEventListener('pointerenter', play)
      el.removeEventListener('focus', play)
    }
  }, [slug])

  return <Link ref={link} href={href} prefetch={false} className={cx('print')}>{children}</Link>
}
