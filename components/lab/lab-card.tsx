'use client'
import { useEffect, useRef, useState } from 'react'
import { getEffect, EFFECT_LOADERS } from '@/lib/lab/registry'
import { useEffectModule } from '@/lib/lab/use-effect-module'
import { labThumbFor } from '@/lib/lab/posters'
import { EffectCanvas } from './effect-canvas'

// Some entries get a static poster instead of a live mini-canvas: bespoke labs
// without EffectModules, and explainers where an editorial thumbnail reads
// better in a dense grid.
const CARD_CLASS =
  'aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-stage)]'

function LiveLabCard({ slug, title }: { slug: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (visible) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        setVisible(true)
      },
      { rootMargin: '250px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  return (
    <div ref={ref} className="w-full">
      {visible ? <LoadedLabCanvas slug={slug} title={title} /> : <div className={CARD_CLASS} />}
    </div>
  )
}

function LoadedLabCanvas({ slug, title }: { slug: string; title: string }) {
  const effectModule = useEffectModule(slug)
  if (!effectModule) {
    const pending = slug in EFFECT_LOADERS // true → still loading; false → no live preview
    return <div className={pending ? `${CARD_CLASS} animate-pulse` : CARD_CLASS} />
  }
  return (
    <EffectCanvas effect={effectModule} params={effectModule.defaults} quality="mini"
      ariaLabel={`${title} preview`}
      className={CARD_CLASS} />
  )
}

export function LabCard({ slug, priority = false }: { slug: string; priority?: boolean }) {
  const e = getEffect(slug)!
  const poster = labThumbFor(slug)
  if (poster) {
    return (
      <img
        src={poster}
        alt={`${e.title} preview`}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        width={560}
        height={315}
        className={`${CARD_CLASS} object-cover`}
      />
    )
  }

  return <LiveLabCard slug={slug} title={e.title} />
}
