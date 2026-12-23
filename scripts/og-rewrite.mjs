// Postbuild: Next emits OpenGraph images as EXTENSIONLESS route files named
// `opengraph-image`. Our CloudFront function rewrites any extensionless path to
// `<path>/index.html` (trailing-slash static hosting), so `/opengraph-image`
// 404s. Give the files a `.png` extension, compress the emitted RGBA PNGs into
// compact palette PNGs (cutting ~309 MB -> ~89 MB for faster social cards,
// Cloudflare Pages uploads and CI artifact transfer), and rewrite HTML refs to
// match.
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const OUT = 'out'
const CONCURRENCY = 16
const PNG_OPTIONS = { palette: true, quality: 85, compressionLevel: 4, effort: 1, dither: 0 }
const PRESET_ID = 'palette-q85-c4-e1-d0-v1'
const CACHE_ROOT = process.env.BUILD_MEDIA_CACHE_DIR || process.env.OG_CARD_CACHE_DIR || ''
const CACHE_DIR = CACHE_ROOT ? join(CACHE_ROOT, 'og-rewrite-v1') : ''

function walk(dir, fn) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) walk(p, fn)
    else if (entry.isFile()) fn(p)
  }
}

function isPngBuffer(buf) {
  return buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
}

function atomicWrite(dest, bytes) {
  try {
    mkdirSync(CACHE_DIR, { recursive: true })
    const tmp = `${dest}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`
    writeFileSync(tmp, bytes)
    try {
      renameSync(tmp, dest)
    } catch {
      rmSync(tmp, { force: true })
    }
  } catch {
    // Best-effort cache write.
  }
}

const renamedFiles = []
walk(OUT, (p) => {
  if (p.endsWith('/opengraph-image')) {
    const dest = `${p}.png`
    renameSync(p, dest)
    renamedFiles.push(dest)
  }
})

let bytesBefore = 0
let bytesAfter = 0
let cacheHits = 0
if (renamedFiles.length > 0) {
  let cursor = 0
  const worker = async () => {
    while (cursor < renamedFiles.length) {
      const file = renamedFiles[cursor++]
      const raw = readFileSync(file)
      bytesBefore += raw.length
      let cachePath = ''
      if (CACHE_DIR) {
        const key = createHash('sha256').update(PRESET_ID).update('\0').update(raw).digest('hex')
        cachePath = join(CACHE_DIR, `${key}.png`)
        try {
          if (existsSync(cachePath)) {
            const cached = readFileSync(cachePath)
            if (isPngBuffer(cached) && cached.length < raw.length) {
              writeFileSync(file, cached)
              bytesAfter += cached.length
              cacheHits++
              continue
            }
          }
        } catch {
          // Fall through to fresh encode.
        }
      }
      try {
        const optimized = await sharp(raw).png(PNG_OPTIONS).toBuffer()
        if (optimized.length < raw.length) {
          writeFileSync(file, optimized)
          if (cachePath) atomicWrite(cachePath, optimized)
          bytesAfter += optimized.length
          continue
        }
      } catch {
        // Keep original bytes if an OG image cannot be re-encoded.
      }
      bytesAfter += raw.length
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, renamedFiles.length) }, worker))
}

let rewritten = 0
walk(OUT, (p) => {
  if (!p.endsWith('.html')) return
  const html = readFileSync(p, 'utf8')
  if (!html.includes('opengraph-image?')) return
  // og:image / twitter:image URLs always carry a ?<hash> query → match precisely.
  writeFileSync(p, html.replaceAll('opengraph-image?', 'opengraph-image.png?'))
  rewritten++
})

const mb = (n) => `${(n / 1e6).toFixed(1)} MB`
const compressionNote =
  bytesBefore > 0 ? ` (${mb(bytesBefore)} → ${mb(bytesAfter)}${CACHE_DIR ? `, ${cacheHits}/${renamedFiles.length} cached` : ''})` : ''
console.log(
  `[og-rewrite] renamed ${renamedFiles.length} OG image files → .png${compressionNote}; rewrote ${rewritten} HTML files`,
)
