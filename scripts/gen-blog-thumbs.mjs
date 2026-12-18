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
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import sharp from 'sharp'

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
  const CONCURRENCY = 8
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    await Promise.all(
      jobs.slice(i, i + CONCURRENCY).map(async (job) => {
        await sharp(job.srcPath)
          .resize(job.width, job.height, { fit: 'cover', position: 'centre' })
          .webp({ quality: job.quality, effort: 6 })
          .toFile(job.destPath)
        generated++
      }),
    )
  }

  console.log(`gen-blog-thumbs: ${expectedFiles.size} blog + ${expectedLabFiles.size} lab tracked (${generated} generated, ${removed} removed)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
