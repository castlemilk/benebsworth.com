'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { CATEGORIES, LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { HomeEmbed, useReducedMotion } from '@/components/lab/home-embed'
import { mulberry32, shuffle } from './rng'
import styles from './lab-matrix.module.css'

export const MATRIX_EFFECTS = LAB_DEMO_EFFECTS

// These scenes draw their own night sky in both site themes.
const nightSkies = new Set([
  'black-hole', 'black-hole-sim', 'cosmic-expansion', 'gravitational-lensing',
  'exoplanet-transit', 'universe-scale',
])

/** Every demo appears exactly once in the day's shuffle. */
export function dailyEffects(day: number) {
  return shuffle(MATRIX_EFFECTS, mulberry32(day))
}

export function LabMatrix({ count = 6 }: { count?: number }) {
  const [effects, setEffects] = useState(MATRIX_EFFECTS)
  const [page, setPage] = useState(0)
  const reduced = useReducedMotion()
  const [hovered, setHovered] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const active = hovered ?? focused
  const pages = Math.ceil(effects.length / count)
  const start = page * count
  const entries = effects.slice(start, start + count)
  useEffect(() => {
    setEffects(dailyEffects(Math.floor(Date.now() / 86_400_000)))
  }, [])

  return (
    <div className={styles.matrix}>
      <div className={styles.controls}>
        <span role="status" aria-atomic="true">{start + 1}–{start + entries.length} of {effects.length}</span>
        <button type="button" aria-label="Previous lab previews" aria-controls="lab-previews"
          onClick={() => setPage(i => (i + pages - 1) % pages)}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        <button type="button" aria-label="Next lab previews" aria-controls="lab-previews"
          onClick={() => setPage(i => (i + 1) % pages)}>
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <ul className={styles.grid} id="lab-previews">
        {entries.map(entry => (
          <li key={entry.slug}
            onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(entry.slug) }}
            onPointerLeave={() => setHovered(null)}
            onPointerCancel={() => setHovered(null)}>
            <Link href={`/lab/${entry.slug}/`} prefetch={false} className={styles.stage}
              onFocus={event => {
                if (event.currentTarget.matches(':focus-visible')) {
                  setHovered(null)
                  setFocused(entry.slug)
                }
              }}
              onBlur={() => setFocused(null)}
              data-active={active === entry.slug || undefined}
              data-night-sky={nightSkies.has(entry.slug) || undefined}>
              <HomeEmbed entry={entry} paused={reduced || active !== entry.slug} />
              <h3>{entry.title}</h3>
              <div className={styles.label}>
                <span>{CATEGORIES.find(c => c.key === entry.category)?.label}</span>
                <ArrowUpRight size={16} aria-hidden />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
