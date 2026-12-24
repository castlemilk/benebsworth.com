'use client'

import { useState } from 'react'
import { cx } from './hiking-cx'

export type Segment = { slug: string; name: string; km: number; /** Percent along the line. */ left: number; walked: boolean; path: string }

/** Every walk end to end, one unit to the kilometre. Pointing at a name inks its part of the line. */
export function IndexLine({ segments, width, height }: { segments: Segment[]; width: number; height: number }) {
  const [on, setOn] = useState<string | null>(null)
  return <div className={cx('line')}>
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" data-pointed={on ? '' : undefined}>
      {segments.map(({ slug, walked, path }) => <path key={slug} className={walked ? undefined : cx('planned')} data-on={on === slug ? '' : undefined} d={path} />)}
    </svg>
    <ul>
      {segments.map(({ slug, name, km, left, walked }) => <li key={slug} style={{ left: `${left}%` }}>
        <a
          href={`#${slug}`} className={walked ? undefined : cx('is-planned')}
          onPointerEnter={() => setOn(slug)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(slug)} onBlur={() => setOn(null)}
        ><b>{name}</b> <span>{km} km</span></a>
      </li>)}
    </ul>
  </div>
}
