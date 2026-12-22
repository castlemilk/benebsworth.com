// Postbuild: Next emits OpenGraph images as EXTENSIONLESS route files named
// `opengraph-image`. Our CloudFront function rewrites any extensionless path to
// `<path>/index.html` (trailing-slash static hosting), so `/opengraph-image`
// 404s. Give the files a `.png` extension, compress the emitted RGBA PNGs into
// compact palette PNGs (cutting ~309 MB -> ~89 MB for faster social cards,
// Cloudflare Pages uploads and CI artifact transfer), and rewrite HTML refs to
// match.
import { readdirSync, statSync, renameSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const OUT = 'out'
const CONCURRENCY = 8

function walk(dir, fn) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) walk(p, fn); else fn(p)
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
if (renamedFiles.length > 0) {
  let cursor = 0
  const worker = async () => {
    while (cursor < renamedFiles.length) {
      const file = renamedFiles[cursor++]
      const raw = readFileSync(file)
      bytesBefore += raw.length
      try {
        const optimized = await sharp(raw)
          .png({ palette: true, quality: 90, compressionLevel: 6, effort: 4 })
          .toBuffer()
        if (optimized.length < raw.length) {
          writeFileSync(file, optimized)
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
  bytesBefore > 0 ? ` (${mb(bytesBefore)} → ${mb(bytesAfter)})` : ''
console.log(
  `[og-rewrite] renamed ${renamedFiles.length} OG image files → .png${compressionNote}; rewrote ${rewritten} HTML files`,
)
