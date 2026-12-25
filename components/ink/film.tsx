'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from './cx'
import { mayAnimate, savesData } from './motion'

type Film = 'sea' | 'ink' | 'plotter'

/**
 * A short generated film. The picture is the page: the film itself is fetched only on a
 * computer with a mouse, when the reader comes near it, and never with reduced motion or
 * data saving on. The sea keeps going; ink and plotter play once.
 */
export function Film({ name, className, children }: { name: Film; className?: string; children: ReactNode }) {
  const figure = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = figure.current
    if (!el || !mayAnimate() || savesData()) return
    let video: HTMLVideoElement | null = null
    let watched = false
    const play = () => {
      if (!video) return
      if (watched && !video.ended) void video.play().catch(() => undefined)
      else video.pause()
    }

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || video) return
      near.disconnect()
      video = document.createElement('video')
      Object.assign(video, { muted: true, playsInline: true, loop: name === 'sea', preload: 'auto', tabIndex: -1 })
      video.setAttribute('aria-hidden', 'true')
      for (const [ext, type] of [['webm', 'video/webm; codecs="av01.0.05M.10"'], ['mp4', 'video/mp4']]) {
        const source = document.createElement('source')
        source.src = `/ink/film-${name}.${ext}`
        source.type = type
        video.append(source)
      }
      video.addEventListener('playing', () => { el.dataset.playing = '' }, { once: true })
      el.append(video)
      play() // a jump down the page can put it in view before it exists
    }, { rootMargin: '300px' })

    const visible = new IntersectionObserver(([entry]) => {
      watched = entry.isIntersecting
      play()
    }, { threshold: 0.35 })

    near.observe(el)
    visible.observe(el)
    return () => {
      near.disconnect()
      visible.disconnect()
      video?.remove()
      delete el.dataset.playing
    }
  }, [name])

  return <figure ref={figure} className={[cx(`film film-${name}`), className].filter(Boolean).join(' ')}>
    <img
      src={`/ink/film-${name}.webp`} srcSet={`/ink/film-${name}-768.webp 768w, /ink/film-${name}.webp 1280w`} sizes="100vw"
      width={1280} height={720} alt="" loading="lazy" decoding="async"
    />
    <figcaption className={cx('t-label')}>{children}</figcaption>
  </figure>
}
