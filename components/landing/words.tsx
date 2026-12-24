'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { pack, type Cell, type Placement } from './packer'
import { mulberry32, shuffle } from './rng'
import { cx } from './landing-cx'

const COLS = 5
const ROWS = 4
const SIZE = 120
const WORDS = [
  { key: 'projects', text: 'PROJECTS', href: '/projects/', label: 'Projects' },
  { key: 'blog', text: 'BLOG', href: '/blog/', label: 'Blog' },
  { key: 'about', text: 'ABOUT', href: '/about/', label: 'About' },
]
/** The first arrangement is part of the page; Shuffle packs a new one. */
const FIRST: Placement = {
  projects: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3]],
  blog: [[2, 0], [3, 0], [3, 1], [4, 1]],
  about: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]],
}
const centre = ([column, row]: Cell) => [column * SIZE + SIZE / 2, row * SIZE + SIZE / 2]

/** The word grid: each word is one path that only steps right or down. */
export function Words() {
  const [{ place, seed }, setGrid] = useState({ place: FIRST, seed: 1 })
  const taken = new Set(Object.values(place).flat().map(([c, r]) => c + r * COLS))
  const free = Array.from({ length: COLS * ROWS }, (_, i) => i).filter((i) => !taken.has(i)).map((i): Cell => [i % COLS, Math.floor(i / COLS)])
  const gaps = shuffle(free, mulberry32(seed))
  const again = () => {
    const next = Math.floor(Math.random() * 2 ** 31)
    const packed = pack(COLS, ROWS, WORDS, next)
    if (packed) setGrid({ place: packed, seed: next })
  }

  return <div className={cx('index-grid')}>
    <svg className={cx('words')} viewBox={`0 0 ${COLS * SIZE} ${ROWS * SIZE}`} role="group" aria-label="Index">
      {WORDS.map(({ key, text, href, label }) => {
        const path = place[key].map(centre)
        return <Link key={key} href={href} prefetch={false} aria-label={label}>
          <path d={`M${path.map((point) => point.join(' ')).join('L')}`} />
          {path.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="37" /><text x={x} y={y}>{text[i]}</text></g>)}
        </Link>
      })}
      <Gap cell={gaps[0]} href="https://github.com/castlemilk" label="GitHub"><text className={cx('glyph')}>{'{ }'}</text></Gap>
      <Gap cell={gaps[1]} href="/lab/" label="The lab"><path d="M-21 0C-14 -21 -7 -21 0 0S14 21 21 0" /></Gap>
      <Gap cell={gaps[2]} href="/archive/" label="The old site"><text className={cx('glyph')}>⌘</text></Gap>
    </svg>
    <button type="button" className={cx('more shuffle')} onClick={again}><span>Shuffle the grid</span></button>
  </div>
}

function Gap({ cell, href, label, children }: { cell: Cell; href: string; label: string; children: ReactNode }) {
  return <g transform={`translate(${centre(cell).join(' ')})`}><a className={cx('gap')} href={href} aria-label={label}><circle r="37" />{children}</a></g>
}
