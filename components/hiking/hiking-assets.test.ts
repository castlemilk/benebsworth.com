import { describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { hikes } from '@/content/hiking'
import { hikeImagery } from '@/content/hiking-imagery'
import { hikeReels } from '@/content/hiking-reels'
import { localHikeGalleries } from '@/content/hiking-galleries'

describe('hiking image assets', () => {
  it.each(hikes)('keeps $slug source dimensions and original illustration available', async hike => {
    const media = hikeImagery(hike)
    const file = resolve('public', media.src.slice(1))
    const metadata = await sharp(readFileSync(file)).metadata()
    expect(metadata.width).toBe(media.width)
    expect(metadata.height).toBe(media.height)
    expect(statSync(resolve('public', hike.hero.slice(1))).isFile()).toBe(true)
    if (media.srcSet) {
      const [thumb, descriptor] = media.srcSet.split(' ')
      const small = await sharp(readFileSync(resolve('public', thumb.slice(1)))).metadata()
      expect(small.width).toBe(Number(descriptor.match(/\d+/)?.[0]))
      expect(small.height).toBe(Math.round((small.width ?? 0) * media.height / media.width))
    }
  })
})

const publicFile = (url: string) => resolve('public', url.slice(1))
const expectFile = (url: string) => expect(statSync(publicFile(url)).isFile(), url).toBe(true)
const srcSetUrls = (srcSet = '') => srcSet.split(',').map(candidate => candidate.trim().split(/\s+/)[0]).filter(Boolean)

describe('curated hiking media assets', () => {
  it.each(Object.entries(hikeReels))('keeps every %s reel source and derivative available', async (_slug, reel) => {
    for (const item of reel.items) {
      expectFile(item.src)
      if (item.poster) expectFile(item.poster)
      for (const url of srcSetUrls(item.srcSet)) expectFile(url)
      if (item.type === 'image') {
        const metadata = await sharp(readFileSync(publicFile(item.src))).metadata()
        expect((metadata.width ?? 0) / (metadata.height ?? 1), item.src).toBeCloseTo(item.width / item.height, 2)
        for (const url of srcSetUrls(item.srcSet)) {
          const small = await sharp(readFileSync(publicFile(url))).metadata()
          expect((small.width ?? 0) / (small.height ?? 1), url).toBeCloseTo(item.width / item.height, 2)
        }
      }
      if (item.poster) {
        const poster = await sharp(readFileSync(publicFile(item.poster))).metadata()
        expect((poster.width ?? 0) / (poster.height ?? 1), item.poster).toBeCloseTo(item.width / item.height, 2)
      }
    }
  })

  it.each(Object.entries(localHikeGalleries))('keeps every %s gallery photograph and thumbnail accurate', async (_slug, gallery) => {
    expect(new Set(gallery.map(photo => photo.url)).size).toBe(gallery.length)
    for (const photo of gallery) {
      expectFile(photo.url)
      expectFile(photo.thumb)
      const full = await sharp(readFileSync(publicFile(photo.url))).metadata()
      const thumb = await sharp(readFileSync(publicFile(photo.thumb))).metadata()
      expect(full.width, photo.url).toBe(photo.width)
      expect(full.height, photo.url).toBe(photo.height)
      expect((thumb.width ?? 0) / (thumb.height ?? 1), photo.thumb).toBeCloseTo(photo.width / photo.height, 2)
    }
  })
})
