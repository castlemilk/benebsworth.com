#!/usr/bin/env node
/**
 * Generate compact responsive WebP thumbnails for published blog posts into
 * `public/blog-thumbs/<slug>-{400,800}.webp`.
 *
 * - Only published posts (`release !== false && !draft`) are processed so draft
 *   artwork is never emitted into `public/` or `out/`.
 * - Uses source mtime + size comparison so repeat builds are near-instant.
 * - Cleans up stale thumbnails for unpublished or removed posts.
 */
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import sharp from 'sharp'

const CACHE_ROOT = process.env.BUILD_MEDIA_CACHE_DIR || ''
const THUMB_CACHE_DIR = CACHE_ROOT ? path.join(CACHE_ROOT, 'thumbs-v1') : ''
const THUMB_EFFORT = 4

const ROOT = process.cwd()
const BLOG_DIR = path.join(ROOT, 'content/blog')
const PUBLIC_DIR = path.join(ROOT, 'public')
const OUT_DIR = path.join(PUBLIC_DIR, 'blog-thumbs')
const LAB_PREVIEWS_DIR = path.join(PUBLIC_DIR, 'lab/previews')
const LAB_OUT_DIR = path.join(PUBLIC_DIR, 'lab-thumbs')

const VARIANTS = [
  { suffix: '400', width: 360, height: 240, quality: 72 },
  { suffix: '800', width: 720, height: 480, quality: 74 },
]
const LAB_VARIANT = { suffix: '560', width: 560, height: 315, quality: 76 }

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.mkdirSync(LAB_OUT_DIR, { recursive: true })
  const expectedFiles = new Set()
  const expectedLabFiles = new Set()
  const jobs = []

  for (const entry of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const slug = entry.name
    const mdxPath = path.join(BLOG_DIR, slug, 'index.mdx')
    if (!fs.existsSync(mdxPath)) continue
    const { data } = matter(fs.readFileSync(mdxPath, 'utf8'))
    if (data.release === false || data.draft) continue

    const hero = String(data.heroImage ?? data.hero_image ?? '')
    if (!hero || !hero.startsWith('/blog/') || hero.endsWith('.svg')) continue

    const srcPath = path.join(PUBLIC_DIR, hero.slice(1))
    if (!fs.existsSync(srcPath)) continue
    const srcStat = fs.statSync(srcPath)

    for (const v of VARIANTS) {
      const filename = `${slug}-${v.suffix}.webp`
      expectedFiles.add(filename)
      const destPath = path.join(OUT_DIR, filename)
      if (fs.existsSync(destPath)) {
        const destStat = fs.statSync(destPath)
        if (destStat.mtimeMs >= srcStat.mtimeMs && destStat.size > 0) continue
      }
      jobs.push({ slug, srcPath, destPath, ...v })
    }
  }

  if (fs.existsSync(LAB_PREVIEWS_DIR)) {
    for (const entry of fs.readdirSync(LAB_PREVIEWS_DIR, { withFileTypes: true })) {
      if (!entry.isFile()) continue
      if (!/\.(webp|png|jpe?g)$/i.test(entry.name)) continue
      const slug = entry.name.replace(/\.[^.]+$/, '')
      const srcPath = path.join(LAB_PREVIEWS_DIR, entry.name)
      const srcStat = fs.statSync(srcPath)
      const filename = `${slug}-${LAB_VARIANT.suffix}.webp`
      expectedLabFiles.add(filename)
      const destPath = path.join(LAB_OUT_DIR, filename)
      if (fs.existsSync(destPath)) {
        const destStat = fs.statSync(destPath)
        if (destStat.mtimeMs >= srcStat.mtimeMs && destStat.size > 0) continue
      }
      jobs.push({ slug, srcPath, destPath, ...LAB_VARIANT })
    }
  }

  const spatialCatalogPath = path.join(ROOT, 'lib/lab/spatial/catalog.ts')
  if (fs.existsSync(spatialCatalogPath)) {
    const catalogSrc = fs.readFileSync(spatialCatalogPath, 'utf8')
    for (const match of catalogSrc.matchAll(/slug:\s*'([^']+)'[\s\S]*?blogSlug:\s*'([^']+)'/g)) {
      const [, slug, blogSlug] = match
      const srcPath = path.join(PUBLIC_DIR, 'blog', blogSlug, 'hero.webp')
      if (!fs.existsSync(srcPath)) continue
      const srcStat = fs.statSync(srcPath)
      const filename = `${slug}-${LAB_VARIANT.suffix}.webp`
      expectedLabFiles.add(filename)
      const destPath = path.join(LAB_OUT_DIR, filename)
      if (fs.existsSync(destPath)) {
        const destStat = fs.statSync(destPath)
        if (destStat.mtimeMs >= srcStat.mtimeMs && destStat.size > 0) continue
      }
      jobs.push({ slug, srcPath, destPath, ...LAB_VARIANT })
    }
  }

  let removed = 0
  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (!expectedFiles.has(existing)) {
      fs.rmSync(path.join(OUT_DIR, existing), { force: true })
      removed++
    }
  }
  for (const existing of fs.readdirSync(LAB_OUT_DIR)) {
    if (!expectedLabFiles.has(existing)) {
      fs.rmSync(path.join(LAB_OUT_DIR, existing), { force: true })
      removed++
    }
  }

  let generated = 0
  let cacheHits = 0
  const CONCURRENCY = 16
  let cursor = 0
  const worker = async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor++]
      const srcBytes = fs.readFileSync(job.srcPath)
      let cachePath = ''
      if (THUMB_CACHE_DIR) {
        const key = createHash('sha256')
          .update(`v1:${job.width}x${job.height}:q${job.quality}:e${THUMB_EFFORT}\0`)
          .update(srcBytes)
          .digest('hex')
        cachePath = path.join(THUMB_CACHE_DIR, `${key}.webp`)
        try {
          if (fs.existsSync(cachePath)) {
            const cached = fs.readFileSync(cachePath)
            if (cached.length > 12) {
              fs.writeFileSync(job.destPath, cached)
              generated++
              cacheHits++
              continue
            }
          }
        } catch {
          // Fall through to fresh encode.
        }
      }
      const outBytes = await sharp(srcBytes)
        .resize(job.width, job.height, { fit: 'cover', position: 'centre' })
        .webp({ quality: job.quality, effort: THUMB_EFFORT })
        .toBuffer()
      fs.writeFileSync(job.destPath, outBytes)
      if (cachePath) {
        try {
          fs.mkdirSync(THUMB_CACHE_DIR, { recursive: true })
          const tmp = `${cachePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`
          fs.writeFileSync(tmp, outBytes)
          try {
            fs.renameSync(tmp, cachePath)
          } catch {
            fs.rmSync(tmp, { force: true })
          }
        } catch {
          // Best-effort cache write.
        }
      }
      generated++
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker))

  const cacheNote = THUMB_CACHE_DIR && generated > 0 ? `, ${cacheHits} cached` : ''
  console.log(`gen-blog-thumbs: ${expectedFiles.size} blog + ${expectedLabFiles.size} lab tracked (${generated} generated${cacheNote}, ${removed} removed)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
