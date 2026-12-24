#!/usr/bin/env node
/**
 * Build step for the two-inks pages. Writes to public/ink/ (gitignored apart from the fixed art):
 *
 *   field-{light,dark}.avif  the landing field, finished
 *   field-phone-*.avif       the same for phones, simpler
 *   seed-{light,dark}.avif   the seed head at the top of the vector library
 *   field.json               titles and links for the living field, fetched on computers only
 *   studies/<theme>/<id>.svg the vector library's thumbnails
 *   artwork/<id>.webp        a preview of each editorial PNG (the PNG itself is the download)
 *   plates/<slug>-<w>.webp   each published article's picture with its sheet and mat removed
 *
 * Bitmaps are kept by content in BUILD_MEDIA_CACHE_DIR, like scripts/gen-blog-thumbs.mjs, or in
 * node_modules/.cache when that is not set.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { getPublishedPosts } from '../lib/content'
import { fieldFile, fieldForPhones, THEMES } from '../lib/ink/field-svg'
import { DESK, GOLDEN, seedPaths } from '../lib/ink/seed-head'
import { fieldWorks } from '../lib/ink/works'
import { hasPlate } from '../lib/ink/plates'
import { plate } from './ink-plate'
import { writeStudies } from './ink-studies'
import { ARTWORK } from '../lib/editorial-artwork/registry'

const OUT = path.join(process.cwd(), 'public/ink')
const PLATES = path.join(OUT, 'plates')
const CACHE = process.env.BUILD_MEDIA_CACHE_DIR ? path.join(process.env.BUILD_MEDIA_CACHE_DIR, 'plates-v1') : path.join(process.cwd(), 'node_modules/.cache/two-inks')
const WIDTHS = [480, 720, 960, 1440]
fs.mkdirSync(PLATES, { recursive: true })
fs.mkdirSync(CACHE, { recursive: true })

const works = fieldWorks()
/** A drawing with hundreds of strokes costs a phone or a laptop more to paint than a picture of it. */
async function bitmap(svg: string, bg: string, scale: number, quality: number, name: string) {
  const kept = path.join(CACHE, `${createHash('sha256').update(`${scale} ${quality} ${svg}`).digest('hex')}.avif`)
  if (!fs.existsSync(kept)) await sharp(Buffer.from(svg), { density: 72 * scale }).flatten({ background: bg }).avif({ quality, effort: 3, chromaSubsampling: '4:4:4' }).toFile(kept)
  fs.copyFileSync(kept, path.join(OUT, name))
}
/** The opening of /vectors/: 900 seeds, each edged in paper so that they stay apart where they touch. */
const { ink: seeds, red, vein } = seedPaths(GOLDEN, 460, DESK)
const seedFile = (c: (typeof THEMES)['light']) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-480 -480 960 960" width="960" height="960"><g stroke="${c.bg}" stroke-width=".8"><path fill="${c.ink}" d="${seeds}"/><path fill="${c.red}" d="${red}"/><path fill="none" stroke-width=".55" d="${vein}"/></g></svg>`
await Promise.all(Object.entries(THEMES).flatMap(([theme, ink]) => [
  bitmap(fieldFile(works, ink), ink.bg, 1.6, 42, `field-${theme}.avif`),
  bitmap(seedFile(ink), ink.bg, 1.6, 36, `seed-${theme}.avif`),
  bitmap(fieldForPhones(works, ink), ink.bg, 1.5, 50, `field-phone-${theme}.avif`),
]))
fs.writeFileSync(path.join(OUT, 'field.json'), JSON.stringify(works))
console.log(`gen-ink: ${writeStudies(path.join(OUT, 'studies'))}`)

fs.mkdirSync(path.join(OUT, 'artwork'), { recursive: true })
await Promise.all(ARTWORK.map(async ({ id, src }) => {
  const from = path.join(process.cwd(), 'public', src)
  const to = path.join(OUT, 'artwork', `${id}.webp`)
  const made = fs.statSync(to, { throwIfNoEntry: false })
  if (!made || made.mtimeMs < fs.statSync(from).mtimeMs) await sharp(from).resize(640).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(to)
}))

const wanted = new Set<string>()
const jobs = getPublishedPosts().filter(hasPlate).flatMap((post) => {
  const source = path.join(process.cwd(), 'public', post.heroImage)
  const files = WIDTHS.map((width) => ({ width, file: `${post.slug}-${width}.webp` }))
  files.forEach(({ file }) => wanted.add(file))
  const { mtimeMs } = fs.statSync(source)
  const fresh = files.every(({ file }) => {
    const made = fs.statSync(path.join(PLATES, file), { throwIfNoEntry: false })
    return made && made.size > 0 && made.mtimeMs >= mtimeMs
  })
  return fresh ? [] : [{ source, files }]
})

let cached = 0
async function print({ source, files }: (typeof jobs)[number]) {
  const bytes = fs.readFileSync(source)
  const key = createHash('sha256').update(bytes).digest('hex')
  const kept = files.map(({ width }) => path.join(CACHE, `${key}-${width}.webp`))
  if (kept.every((file) => fs.existsSync(file))) {
    files.forEach(({ file }, i) => fs.copyFileSync(kept[i], path.join(PLATES, file)))
    cached++
    return
  }
  const picture = await (await plate(bytes)).png().toBuffer()
  await Promise.all(files.map(async ({ width, file }, i) => {
    const out = await sharp(picture)
      .resize(width, Math.round((width * 2) / 3), { fit: 'cover', kernel: 'lanczos3' })
      .webp({ quality: width > 1000 ? 78 : 80, smartSubsample: true, effort: 5 })
      .toBuffer()
    fs.writeFileSync(path.join(PLATES, file), out)
    fs.writeFileSync(kept[i], out)
  }))
}

const queue = [...jobs]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await print(job)
}))

const stale = fs.readdirSync(PLATES).filter((file) => !wanted.has(file))
stale.forEach((file) => fs.rmSync(path.join(PLATES, file)))
console.log(`gen-ink: field of ${works.posts.length + works.labs.length + works.drawings.length} stalks, ${wanted.size / WIDTHS.length} plates (${jobs.length} printed, ${cached} cached, ${stale.length} files removed)`)
