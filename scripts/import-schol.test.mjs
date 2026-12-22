import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  applyScholImport,
  parseChecksums,
  parseCliArgs,
  validateAssetArchiveEntries,
} from './import-schol.mjs'

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

test('parseChecksums and validateAssetArchiveEntries fail closed on unsafe entries', () => {
  const valid = parseChecksums(`${'a'.repeat(64)}  schol-viewer-0.8.0.tgz\n`)
  assert.equal(valid.get('schol-viewer-0.8.0.tgz'), 'a'.repeat(64))

  assert.throws(() => parseChecksums(''), /no checksum entries/)
  assert.throws(() => parseChecksums('not-a-hash  file.tgz'), /Malformed/)
  assert.throws(() => parseChecksums(`${'a'.repeat(64)}  ../escape.tgz`), /Unsafe filename/)

  validateAssetArchiveEntries(['schol/', 'schol/models/skeletal.glb', './schol/credits.txt'])
  assert.throws(() => validateAssetArchiveEntries([]), /empty/)
  assert.throws(() => validateAssetArchiveEntries(['schol/../evil.txt']), /Unsafe path/)
  assert.throws(() => validateAssetArchiveEntries(['/etc/passwd']), /Unsafe path/)
  assert.throws(() => validateAssetArchiveEntries(['other/file.txt']), /outside schol\//)
})

test('parseCliArgs validates mutually exclusive sources and options', () => {
  assert.equal(parseCliArgs(['viewer-v0.7.4']).tag, 'viewer-v0.7.4')
  assert.equal(parseCliArgs(['--latest']).latest, true)
  assert.equal(parseCliArgs(['--from', '/tmp/dist', '--replace-credits']).keepCredits, false)
  assert.throws(() => parseCliArgs([]), /Usage:/)
  assert.throws(() => parseCliArgs(['--from', '/tmp/dist', 'viewer-v0.7.4']), /not both/)
  assert.throws(() => parseCliArgs(['--unknown']), /Unknown flag/)
})

test('applyScholImport verifies checksums, replaces vendor tarball, updates package.json, and preserves site credits', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'import-schol-host-'))
  const releaseDir = mkdtempSync(join(tmpdir(), 'import-schol-dist-'))
  const stageDir = mkdtempSync(join(tmpdir(), 'import-schol-stage-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(releaseDir, { recursive: true, force: true })
    rmSync(stageDir, { recursive: true, force: true })
  })

  // Existing host tree with Schol 0.7.3 and custom site credits.txt.
  mkdirSync(join(root, 'vendor'), { recursive: true })
  mkdirSync(join(root, 'public/schol/models'), { recursive: true })
  writeFileSync(join(root, 'vendor/schol-viewer-0.7.3.tgz'), 'old-tarball')
  writeFileSync(join(root, 'public/schol/credits.txt'), 'custom-site-credits')
  writeFileSync(join(root, 'public/schol/models/stale.glb'), 'stale-model')
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'host', dependencies: { '@schol/viewer': 'file:vendor/schol-viewer-0.7.3.tgz' } }, null, 2) + '\n',
  )

  // Build valid 0.7.4 release artifacts in releaseDir.
  const viewerFile = 'schol-viewer-0.7.4.tgz'
  const assetsFile = 'schol-assets-0.7.4.tgz'
  writeFileSync(join(releaseDir, viewerFile), 'new-viewer-tarball-0.7.4')
  mkdirSync(join(stageDir, 'schol/models'), { recursive: true })
  writeFileSync(join(stageDir, 'schol/models/skeletal.glb'), 'new-skeleton-bytes')
  writeFileSync(join(stageDir, 'schol/credits.txt'), 'upstream-credits')
  execFileSync('tar', ['-czf', join(releaseDir, assetsFile), '-C', stageDir, 'schol'])

  const sums = [
    `${sha256(join(releaseDir, viewerFile))}  ${viewerFile}`,
    `${sha256(join(releaseDir, assetsFile))}  ${assetsFile}`,
  ].join('\n') + '\n'
  writeFileSync(join(releaseDir, 'sha256sums.txt'), sums)

  const res = applyScholImport({
    root,
    srcDir: releaseDir,
    requireChecksums: true,
    keepCredits: true,
    runInstall: false,
    runVerify: false,
  })

  assert.equal(res.version, '0.7.4')
  assert.equal(res.verifiedChecksums, true)
  assert.equal(existsSync(join(root, 'vendor/schol-viewer-0.7.3.tgz')), false)
  assert.equal(readFileSync(join(root, 'vendor/schol-viewer-0.7.4.tgz'), 'utf8'), 'new-viewer-tarball-0.7.4')
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['@schol/viewer'], 'file:vendor/schol-viewer-0.7.4.tgz')
  assert.equal(readFileSync(join(root, 'public/schol/models/skeletal.glb'), 'utf8'), 'new-skeleton-bytes')
  assert.equal(existsSync(join(root, 'public/schol/models/stale.glb')), false)
  assert.equal(readFileSync(join(root, 'public/schol/credits.txt'), 'utf8'), 'custom-site-credits')

  // Tampered archive must fail checksum verification before touching host files.
  writeFileSync(join(releaseDir, viewerFile), 'tampered-bytes')
  assert.throws(
    () =>
      applyScholImport({
        root,
        srcDir: releaseDir,
        requireChecksums: true,
        runInstall: false,
        runVerify: false,
      }),
    /SHA-256 mismatch/,
  )
})
