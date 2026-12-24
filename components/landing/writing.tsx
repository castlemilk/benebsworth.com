'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { hasMouse, isWide } from '@/components/ink/motion'
import { Plate, plateUrl, type PlateSource } from '@/components/ink/plate'
import { cx } from './landing-cx'

export type Entry = PlateSource & { title: string; description: string; meta: string }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * The newest article as a large plate beside the next six titles. Pointing at a title puts
 * its picture in the frame; the picture is fetched first, so the frame is never empty.
 */
export function Writing({ entries }: { entries: Entry[] }) {
  const [newest, ...rest] = entries
  const [shown, setShown] = useState(newest)
  const [current, setCurrent] = useState<string | null>(null)
  const [swapping, setSwapping] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const turn = useRef(0)

  async function show(entry: Entry, pointed: boolean) {
    const mine = ++turn.current
    const stale = () => mine !== turn.current
    setCurrent(pointed ? entry.slug : null)
    if (entry.slug === shown.slug) {
      setSwapping(false)
      return
    }
    const dark = document.documentElement.classList.contains('dark')
    const next = new Image()
    next.src = !entry.printed ? entry.image : dark ? `/blog-thumbs/${entry.slug}-800.webp` : plateUrl(entry.slug, 960)
    await next.decode().catch(() => undefined)
    if (stale()) return
    setSwapping(true)
    await wait(240)
    if (stale()) return
    setShown(entry)
    await wait(60)
    if (!stale()) setSwapping(false)
  }
  const soon = (entry: Entry, pointed: boolean, delay: number) => {
    if (!hasMouse() || !isWide()) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void show(entry, pointed), delay)
  }

  return <div className={cx('grid writing')}>
    <Link className={cx('writing-now')} href={`/blog/${shown.slug}/`} prefetch={false} data-swap={swapping || undefined}>
      <Plate slug={shown.slug} image={shown.image} printed={shown.printed} sizes="(min-width: 900px) 746px, 92vw" className={cx('writing-plate')} />
      <h3 className={cx('t-lead')}>{shown.title}</h3>
      <p className={cx('t-deck')}>{shown.description}</p>
    </Link>
    <ol className={cx('writing-list rows')} onPointerLeave={() => soon(newest, false, 500)}>
      {rest.map((entry) => <li key={entry.slug}>
        <Link
          href={`/blog/${entry.slug}/`} prefetch={false} data-current={current === entry.slug || undefined}
          onPointerEnter={() => soon(entry, true, 130)} onFocus={() => soon(entry, true, 0)}
        >
          <span className={cx('t-item')}>{entry.title}</span>
          <span className={cx('t-label')}>{entry.meta}</span>
        </Link>
      </li>)}
    </ol>
  </div>
}
