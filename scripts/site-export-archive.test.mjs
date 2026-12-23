import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stamp, verifyArtifact } from './site-release.mjs'
import { PART_NAMES, packSiteExport, packSiteExportAsync, stageEvidenceParts, unpackSiteExport, unpackSiteExportAsync } from './site-export-archive.mjs'

test('packSiteExport and unpackSiteExport round-trip byte-identically and never rehydrate untracked public files', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'site-export-archive-'))
  const bundleDir = mkdtempSync(join(tmpdir(), 'site-export-parts-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(bundleDir, { recursive: true, force: true })
  })

  const write = (rel, value) => {
    mkdirSync(join(root, rel, '..'), { recursive: true })
    writeFileSync(join(root, rel), value)
  }
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

  git('init')
  write('.gitignore', 'out/\n.next/\npublic/blog-thumbs/\npublic/artwork/grounded/\n')
  write('public/blog/post/hero.webp', 'tracked-hero-bytes')
  write('public/study-audio/ch1.m4a', 'tracked-audio-bytes')
  git('add', '.gitignore', 'public')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-m', 'fixture')
  const commit = git('rev-parse', 'HEAD')

  // Gitignored generated files in public/ must be packed, never assumed present on downstream shards.
  write('public/blog-thumbs/post-400.webp', 'generated-thumb-bytes')
  write('public/artwork/grounded/piece/main.webp', 'generated-grounded-bytes')

  write('out/index.html', '<html>home</html>')
  write('out/blog/index.html', '<html>blog</html>')
  write('out/sitemap.xml', '<urlset><url><loc>https://benebsworth.com/</loc></url></urlset>')
  write('out/pagefind/pagefind.js', 'console.log("pf")')
  write('out/blog/post/hero.webp', 'tracked-hero-bytes')
  write('out/study-audio/ch1.m4a', 'tracked-audio-bytes')
  write('out/blog-thumbs/post-400.webp', 'generated-thumb-bytes')
  write('out/artwork/grounded/piece/main.webp', 'generated-grounded-bytes')
  write('out/opengraph-image.png', 'og-root')
  write('out/blog/post/opengraph-image.png', 'og-post')
  write('out/lab/a/opengraph-image.png', 'og-lab-a')
  write('out/lab/b/opengraph-image.png', 'og-lab-b')

  stamp(root, commit)
  const packed = packSiteExport(root, bundleDir)
  assert.equal(packed.rehydratedFromPublic, 2)
  assert.equal(packed.packedFiles, 10)
  assert.equal(Object.keys(packed.sizes).length, PART_NAMES.length)
  assert.equal(PART_NAMES.length, 16)
  assert.equal(PART_NAMES[0], 'part-a1')
  assert.equal(PART_NAMES.at(-1), 'part-h2')

  // Simulate downstream shard: remove out/, .next/, and gitignored generated public dirs.
  rmSync(join(root, 'out'), { recursive: true, force: true })
  rmSync(join(root, '.next'), { recursive: true, force: true })
  rmSync(join(root, 'public/blog-thumbs'), { recursive: true, force: true })
  rmSync(join(root, 'public/artwork/grounded'), { recursive: true, force: true })

  const unpacked = unpackSiteExport(root, bundleDir)
  assert.equal(unpacked.rehydrated, 2)
  assert.equal(verifyArtifact(root, commit).info.commit, commit)
  assert.equal(readFileSync(join(root, 'out/blog/post/hero.webp'), 'utf8'), 'tracked-hero-bytes')
  assert.equal(readFileSync(join(root, 'out/blog-thumbs/post-400.webp'), 'utf8'), 'generated-thumb-bytes')
  assert.equal(readFileSync(join(root, 'out/artwork/grounded/piece/main.webp'), 'utf8'), 'generated-grounded-bytes')
  assert.equal(readFileSync(join(root, 'out/lab/b/opengraph-image.png'), 'utf8'), 'og-lab-b')
})

test('packSiteExport with rehydrateGrounded omits verified grounded artwork and still packs blog thumbs', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'site-export-grounded-'))
  const bundleDir = mkdtempSync(join(tmpdir(), 'site-export-grounded-parts-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(bundleDir, { recursive: true, force: true })
  })

  const write = (rel, value) => {
    mkdirSync(join(root, rel, '..'), { recursive: true })
    writeFileSync(join(root, rel), value)
  }
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

  git('init')
  write('.gitignore', 'out/\n.next/\npublic/blog-thumbs/\npublic/artwork/grounded/\npublic/artwork/grounded-discovery/\n')
  write('public/blog/post/hero.webp', 'tracked-hero-bytes')
  git('add', '.gitignore', 'public')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-m', 'fixture')
  const commit = git('rev-parse', 'HEAD')

  write('public/blog-thumbs/post-400.webp', 'generated-thumb-bytes')
  write('public/artwork/grounded/piece/main.webp', 'generated-grounded-bytes')
  write('public/artwork/grounded-discovery/index.json', '{"works":1}')

  write('out/index.html', '<html>home</html>')
  write('out/blog/index.html', '<html>blog</html>')
  write('out/sitemap.xml', '<urlset><url><loc>https://benebsworth.com/</loc></url></urlset>')
  write('out/pagefind/pagefind.js', 'console.log("pf")')
  write('out/blog/post/hero.webp', 'tracked-hero-bytes')
  write('out/blog-thumbs/post-400.webp', 'generated-thumb-bytes')
  write('out/artwork/grounded/piece/main.webp', 'generated-grounded-bytes')
  write('out/artwork/grounded-discovery/index.json', '{"works":1}')

  stamp(root, commit)
  const packed = packSiteExport(root, bundleDir, { rehydrateGrounded: true })
  assert.equal(packed.rehydratedFromPublic, 3)
  assert.equal(packed.packedFiles, 5)

  // Downstream job has restored grounded artwork cache, but NOT out/, .next/, or public/blog-thumbs/.
  rmSync(join(root, 'out'), { recursive: true, force: true })
  rmSync(join(root, '.next'), { recursive: true, force: true })
  rmSync(join(root, 'public/blog-thumbs'), { recursive: true, force: true })

  const unpacked = unpackSiteExport(root, bundleDir)
  assert.equal(unpacked.rehydrated, 3)
  assert.equal(verifyArtifact(root, commit).info.commit, commit)
  assert.equal(readFileSync(join(root, 'out/blog-thumbs/post-400.webp'), 'utf8'), 'generated-thumb-bytes')
  assert.equal(readFileSync(join(root, 'out/artwork/grounded/piece/main.webp'), 'utf8'), 'generated-grounded-bytes')
  assert.equal(readFileSync(join(root, 'out/artwork/grounded-discovery/index.json'), 'utf8'), '{"works":1}')

  // If grounded artwork was missing on a downstream shard, unpack fails explicitly.
  rmSync(join(root, 'out'), { recursive: true, force: true })
  rmSync(join(root, '.next'), { recursive: true, force: true })
  rmSync(join(root, 'public/artwork/grounded'), { recursive: true, force: true })
  assert.throws(() => unpackSiteExport(root, bundleDir), /Missing public asset for rehydration/)
})

test('stageEvidenceParts balances vector evidence files into bounded parts without dropping files', (t) => {
  const src = mkdtempSync(join(tmpdir(), 'vector-evidence-src-'))
  const dst = mkdtempSync(join(tmpdir(), 'vector-evidence-dst-'))
  t.after(() => {
    rmSync(src, { recursive: true, force: true })
    rmSync(dst, { recursive: true, force: true })
  })

  const write = (rel, bytes) => {
    mkdirSync(join(src, rel, '..'), { recursive: true })
    writeFileSync(join(src, rel), Buffer.alloc(bytes, 0x41))
  }
  write('grounded-a/gallery-view-grounded-1180.png', 1800)
  write('grounded-a/gallery-view-grounded-390.png', 1700)
  write('grounded-b/gallery-print-light.pdf', 1600)
  write('grounded-b/forced-colors-dark.png', 1500)
  write('grounded-b/trace.zip', 5000) // non-matching file must be ignored

  const result = stageEvidenceParts(src, dst, { maxParts: 4, targetBytes: 2000 })
  assert.equal(result.files, 4)
  assert.equal(result.totalBytes, 6600)
  assert.equal(result.parts.length, 4)
  for (const part of result.parts) {
    assert.equal(part.files, 1)
  }

  // Empty source produces zero parts cleanly.
  const emptySrc = mkdtempSync(join(tmpdir(), 'vector-evidence-empty-'))
  t.after(() => rmSync(emptySrc, { recursive: true, force: true }))
  const empty = stageEvidenceParts(emptySrc, dst)
  assert.deepEqual(empty, { files: 0, totalBytes: 0, parts: [] })
})

test('packSiteExportAsync and unpackSiteExportAsync round-trip byte-identically in parallel', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'site-export-async-'))
  const bundleDir = mkdtempSync(join(tmpdir(), 'site-export-async-parts-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(bundleDir, { recursive: true, force: true })
  })
  const write = (rel, value) => {
    mkdirSync(join(root, rel, '..'), { recursive: true })
    writeFileSync(join(root, rel), value)
  }
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('init')
  write('.gitignore', 'out/\n.next/\n')
  write('public/blog/post/hero.webp', 'tracked-hero-bytes')
  git('add', '.gitignore', 'public')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-m', 'fixture')
  const commit = git('rev-parse', 'HEAD')
  write('out/index.html', '<html>home</html>')
  write('out/blog/index.html', '<html>blog</html>')
  write('out/sitemap.xml', '<urlset><url><loc>https://benebsworth.com/</loc></url></urlset>')
  write('out/pagefind/pagefind.js', 'console.log("pf")')
  write('out/blog/post/hero.webp', 'tracked-hero-bytes')
  write('out/opengraph-image.png', 'og-root')

  stamp(root, commit)
  const packed = await packSiteExportAsync(root, bundleDir, { concurrency: 4 })
  assert.equal(packed.rehydratedFromPublic, 1)
  assert.equal(packed.packedFiles, 5)
  rmSync(join(root, 'out'), { recursive: true, force: true })
  rmSync(join(root, '.next'), { recursive: true, force: true })

  const unpacked = await unpackSiteExportAsync(root, bundleDir, { deleteArchives: true })
  assert.equal(unpacked.rehydrated, 1)
  assert.equal(verifyArtifact(root, commit).info.commit, commit)
  assert.equal(readFileSync(join(root, 'out/opengraph-image.png'), 'utf8'), 'og-root')
  assert.equal(existsSync(join(bundleDir, 'part-a1.tar.zst')), false)
})
