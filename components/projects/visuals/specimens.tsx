'use client'

import { useState } from 'react'
import { WORDS } from '@/components/landing/artifacts'
import { pack } from '@/components/landing/packer'
import styles from './specimens.module.css'

export function SiteGrid() {
  const [phone, setPhone] = useState(false)
  const [cols, rows] = phone ? [4, 5] : [5, 4]
  // Keep the seed fixed so switching back reproduces the same paths.
  const placement = pack(cols, rows, WORDS, 123)
  if (!placement) return null
  const x = (col: number) => 18 + col * 218 / (cols - 1)
  const y = (row: number) => 16 + row * 120 / (rows - 1)
  const letters = Object.values(placement).flat().length

  return (
    <>
      <div role="group" aria-label="Navigation layout">
        <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>Desktop</button>
        <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>Phone</button>
      </div>
      <svg className={styles.paths} viewBox="0 0 254 152" role="img"
        aria-label={`Blog, Projects and About on a grid of ${cols} columns and ${rows} rows. Each word follows a separate path.`}>
        {Array.from({ length: cols * rows }, (_, i) =>
          <circle key={i} cx={x(i % cols)} cy={y(Math.floor(i / cols))} r="3" fill="var(--muted)" opacity=".45" />)}
        {WORDS.map(word => {
          const cells = placement[word.key]
          return (
            <g key={word.key} stroke={word.accent}>
              <polyline points={cells.map(([c, r]) => `${x(c)},${y(r)}`).join(' ')} fill="none" strokeWidth="3" />
              {cells.map(([c, r], i) => (
                <g key={i} transform={`translate(${x(c)} ${y(r)})`}>
                  <circle r="12" strokeWidth="1.75" fill="var(--bg)" />
                  <text stroke="none" fill="var(--fg)" textAnchor="middle" y="5">{word.text[i]}</text>
                </g>
              ))}
            </g>
          )
        })}
      </svg>
      <p className={styles.caption} aria-live="polite">
        On a {cols} × {rows} grid, {letters} letters leave {cols * rows - letters} spare cells. Each step goes right or down.
      </p>
    </>
  )
}

// Public api.brandbrain.dev/api/v1/brands/{slug} snapshot, 12 December 2026.
// The marks come from BrandBrain’s featured collection. Colours retain API order.
const brands = [
  {
    name: 'Spotify', slug: 'spotify', mark: '/projects/spotify.svg', industry: 'Music & audio',
    font: 'Circular', variants: 3, colours: 2, sample: ['#1DB954', '#191414'],
  },
  {
    name: 'Netflix', slug: 'netflix', mark: '/projects/netflix.svg', industry: 'Entertainment',
    font: 'Netflix Sans Variable', variants: 7, colours: 24, sample: ['#232323', '#a9a9a9', '#808080', '#fff3eb', '#414141'],
  },
  {
    name: 'Patagonia', slug: 'patagonia', mark: '/projects/patagonia.svg', industry: 'Outdoor apparel & gear',
    font: 'RidgewaySans', variants: 1, colours: 20, sample: ['#121212', '#500778', '#180087', '#d7ccfa', '#ea0020'],
  },
]

export function BrandSpecimen() {
  const [brand, setBrand] = useState(brands[0])
  return (
    <>
      <div role="group" aria-label="Brand record view">
        {brands.map(item => (
          <button key={item.slug} type="button" aria-pressed={item === brand} onClick={() => setBrand(item)}>
            {item.name}
          </button>
        ))}
      </div>
      <div className={styles.specimen} aria-live="polite" aria-atomic="true">
        <div className={styles.identity}>
          <img src={brand.mark} alt="" width={brand.slug === 'patagonia' ? 106 : 60} height={60} />
          <div>
            <strong>{brand.name}</strong>
            <span>{brand.slug}.com · {brand.industry}</span>
          </div>
        </div>
        <div className={styles.metadata}>
          <div><span>Logo variants</span><b>{brand.variants}</b></div>
          <div><span>Typeface</span><b>{brand.font}</b></div>
          <div><span>Colours</span><b>{brand.colours}</b></div>
        </div>
        <div>
          <div className={styles.paletteTitle}>
            <span>Observed palette</span><span>{brand.sample.length} of {brand.colours} colours</span>
          </div>
          <ul className={styles.palette} aria-label="Observed palette">
            {brand.sample.map(colour => (
              <li key={colour}>
                <span style={{ backgroundColor: colour }} />
                <code>{colour}</code>
              </li>
            ))}
          </ul>
        </div>
        <a href={'https://brandbrain.dev/brands/' + brand.slug}>Explore {brand.name} on BrandBrain</a>
      </div>
    </>
  )
}

// Illustrative sizes. The first block spans both rows, the second spans the remaining width.
const folders = [
  { name: 'Docker', gib: 20, detail: 'Inspect the Docker images before deciding what to remove.' },
  { name: 'Builds', gib: 12, detail: 'Trace each build back to its repository and worktree.' },
  { name: 'Models', gib: 5, detail: 'Check the paths of local AI models for duplicate copies.' },
  { name: 'npm', gib: 3, detail: 'Review package caches separately from project files.' },
]
const total = folders.reduce((sum, folder) => sum + folder.gib, 0)
const [docker, builds, models, npm] = folders
const right = total - docker.gib
const bottom = models.gib + npm.gib

export function StorageMap() {
  const [selected, setSelected] = useState(folders[0])
  return (
    <>
      <div className={styles.treemap} style={{
        gridTemplateColumns: `${docker.gib}fr ${right * models.gib / bottom}fr ${right * npm.gib / bottom}fr`,
        gridTemplateRows: `${builds.gib}fr ${bottom}fr`,
      }}>
        {folders.map(folder => (
          <button key={folder.name} type="button" aria-pressed={folder === selected} onClick={() => setSelected(folder)}>
            {folder.name}
            <span>{folder.gib} GiB</span>
          </button>
        ))}
      </div>
      <p className={styles.caption} role="status">
        {selected.name} accounts for {100 * selected.gib / total}% of this {total} GiB example. {selected.detail}
      </p>
    </>
  )
}
