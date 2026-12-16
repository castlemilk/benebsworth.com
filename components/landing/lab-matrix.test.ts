import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LAB_CONCEPT_GUIDES, LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { labPosterFor } from '@/lib/lab/posters'
import { dailyEffects, MATRIX_EFFECTS } from './lab-matrix'
import { loadPreview } from './previews/load'

describe('home lab matrix', () => {
  it('includes each demo once per day and leaves written guides in the lab', () => {
    const slugs = (day: number) => dailyEffects(day).map(entry => entry.slug)
    const today = slugs(20261212)
    expect(today).toEqual(slugs(20261212))
    expect(today).not.toEqual(slugs(20261213))
    expect(new Set(today).size).toBe(today.length)
    expect(today.slice().sort()).toEqual(LAB_DEMO_EFFECTS.map(entry => entry.slug).sort())
    for (const guide of LAB_CONCEPT_GUIDES) expect(today).not.toContain(guide.slug)
    expect(today).toEqual(expect.arrayContaining(['circuit-sim', 'black-hole-sim', 'universe-scale']))
  })

  it('loads an animation and has a local fallback for every demo', async () => {
    for (const entry of MATRIX_EFFECTS) {
      expect(await loadPreview(entry), entry.slug).toBeTypeOf('function')
      const poster = labPosterFor(entry.slug)
      expect(poster, entry.slug).toMatch(/^\//)
      expect(existsSync(`public${poster}`), entry.slug).toBe(true)
    }
  }, 60_000)
})
