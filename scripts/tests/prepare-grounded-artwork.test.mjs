import { describe, test } from 'node:test'
import { localTimeout } from './local-timeout.mjs'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { cp, lstat, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import { ROOT, THEMES, sha256, checkCatalogue } from '../import-grounded-artwork.mjs'
import { CHUNK_BYTES, MAX_PART_TEXT_BYTES, MAX_CATALOGUE_BYTES, encodeArtwork, encodeArtworkAsync, decodeArtwork, prepareGroundedAssets } from '../prepare-grounded-artwork.mjs'

const catalogue = JSON.parse(await readFile(resolve(ROOT, 'lib/grounded-artwork/catalogue.json')))
const manifest = JSON.parse(await readFile(resolve(ROOT, 'assets/grounded/manifest.json')))
const assetPath = (root, variant, kind = 'master') => resolve(root, `public${variant[kind]}`)
const partPath = (root, part) => resolve(root, `assets/grounded/parts/${part.sha256}.br.b64`)
async function fixture(t, outputs = true) {
 const root = await mkdtemp(join(await realpath(tmpdir()), 'grounded-source-test-'))
 t.after(() => rm(root, { recursive: true, force: true }))
 await mkdir(join(root, 'lib/grounded-artwork'), { recursive: true })
 await cp(join(ROOT, 'lib/grounded-artwork/catalogue.json'), join(root, 'lib/grounded-artwork/catalogue.json'))
 await cp(join(ROOT, 'assets/grounded'), join(root, 'assets/grounded'), { recursive: true })
 if (outputs) await cp(join(ROOT, 'public/artwork/grounded'), join(root, 'public/artwork/grounded'), { recursive: true })
 return root
}
const writeManifest = (root, data) => writeFile(join(root, 'assets/grounded/manifest.json'), JSON.stringify(data))

describe('grounded artwork packaging', { concurrency: 4 }, () => {
test('all original SVG bytes round-trip and packaging is deterministic with the installed runtime', async () => {
 let originalBytes = 0, compressedBytes = 0, encodedBytes = 0, parts = 0
 let cursor = 0
 const worker = async () => {
  while (cursor < catalogue.length) {
   const index = cursor++
   const art = catalogue[index], entry = manifest.artworks[index]
   const originals = await Promise.all(THEMES.map(theme => readFile(assetPath(ROOT, art.variants[theme]))))
   const [first, second] = await Promise.all([encodeArtworkAsync(art, originals), encodeArtworkAsync(art, originals)])
   assert.deepEqual(first, second)
   // Do not require a future Brotli version to reproduce the same compressed bits:
   // the committed stream hash pins transport, original hashes pin artwork identity.
   const committed = []
   for (const part of entry.parts) {
    const text = await readFile(partPath(ROOT, part)); assert(text.length <= MAX_PART_TEXT_BYTES)
    encodedBytes += text.length; committed.push(Buffer.from(text.toString().trim(), 'base64')); parts++
   }
   const decoded = decodeArtwork(entry, art, committed)
   decoded.forEach((bytes, theme) => assert(bytes.equals(originals[theme])))
   originalBytes += entry.rawBytes; compressedBytes += entry.compressedBytes
  }
 }
 await Promise.all(Array.from({ length: 8 }, worker))
 assert.deepEqual({ originalBytes, compressedBytes, encodedBytes, parts }, { originalBytes: 14181219, compressedBytes: 1114462, encodedBytes: 1486339, parts: 171 })
})

test('a fresh checkout restores all 1395 exact public bytes, dimensions and alpha sequentially', { timeout: localTimeout(180_000) }, async t => {
 const root = await fixture(t, false)
 const report = await prepareGroundedAssets({ root })
 assert.equal(report.written, 1395); assert.equal(report.verified, 0)
 assert.equal((await checkCatalogue(catalogue, { root, regenerate: false })).files, 1395)
 for (const art of catalogue) for (const theme of THEMES) for (const kind of ['master', 'thumbnail', 'preview']) {
  const variant = art.variants[theme]
  assert((await readFile(assetPath(root, variant, kind))).equals(await readFile(assetPath(ROOT, variant, kind))))
 }
})

test('warm outputs are skipped only after all source and public hashes pass, without rewriting', async t => {
 const root = await fixture(t), path = assetPath(root, catalogue.at(-1).variants.mono)
 const before = await lstat(path)
 const report = await prepareGroundedAssets({ root, renderer: () => { throw Error('Warm run must not render') } })
 assert.equal(report.written, 0); assert.equal(report.verified, 1395)
 assert.equal((await lstat(path)).mtimeMs, before.mtimeMs)
 await prepareGroundedAssets({ root, check: true })
})

test('partial preparation restores only missing files with the same fingerprints', async t => {
 const root = await fixture(t), variant = catalogue[0].variants.light
 for (const kind of ['master', 'thumbnail', 'preview']) await rm(assetPath(root, variant, kind))
 const report = await prepareGroundedAssets({ root })
 assert.equal(report.written, 3); assert.equal(report.verified, 1392)
 for (const kind of ['master', 'thumbnail', 'preview']) assert((await readFile(assetPath(root, variant, kind))).equals(await readFile(assetPath(ROOT, variant, kind))))
})

test('renderer drift fails before writing the affected artwork and check mode never regenerates', async t => {
 const root = await fixture(t), variant = catalogue[0].variants.light
 await rm(assetPath(root, variant)); await rm(assetPath(root, variant, 'thumbnail'))
 await assert.rejects(prepareGroundedAssets({ root, check: true }), /Missing prepared asset/)
 await assert.rejects(prepareGroundedAssets({ root, renderer: async () => Buffer.alloc(variant.thumbnailBytes) }), /Renderer hash drift/)
 await assert.rejects(lstat(assetPath(root, variant)), { code: 'ENOENT' })
 await assert.rejects(lstat(assetPath(root, variant, 'thumbnail')), { code: 'ENOENT' })
})

test('changed existing output fails instead of silently replacing tested bytes', async t => {
 const root = await fixture(t), path = assetPath(root, catalogue.at(-1).variants.mono)
 const damaged = await readFile(path); damaged[10] ^= 1; await writeFile(path, damaged)
 await assert.rejects(prepareGroundedAssets({ root }), /Existing asset hash mutation/)
 assert((await readFile(path)).equals(damaged))
})

test('catalogue edits fail the authority pin before creating output directories', async t => {
 const root = await fixture(t, false)
 await writeFile(join(root, 'lib/grounded-artwork/catalogue.json'), JSON.stringify(catalogue))
 await assert.rejects(prepareGroundedAssets({ root }), /Catalogue length mutation/)
 await assert.rejects(lstat(join(root, 'public')), { code: 'ENOENT' })
})

test('truncated, altered and noncanonical transport fail even when public assets exist', async t => {
 for (const mutate of [text => text.subarray(0, -3), text => Buffer.from(`!${text.toString().slice(1)}`), text => { const copy = Buffer.from(text); copy[0] ^= 128; return copy }]) {
  const root = await fixture(t), path = partPath(root, manifest.artworks[0].parts[0])
  await writeFile(path, mutate(await readFile(path)))
  await assert.rejects(prepareGroundedAssets({ root }), /Non-canonical|part length|part hash/)
 }
 const root = await fixture(t), path = partPath(root, manifest.artworks[0].parts[0])
 const bytes = Buffer.from((await readFile(path)).toString().trim(), 'base64'); bytes[0] ^= 1
 await writeFile(path, `${bytes.toString('base64')}\n`)
 await assert.rejects(prepareGroundedAssets({ root }), /Compressed part hash/)
})

test('unsafe metadata keys, path-like digests, oversized counts and missing chunks are rejected', async t => {
 for (const mutate of [
  m => { m.artworks[0].parts[0].filename = '../../outside.svg' },
  m => { m.artworks[0].parts[0].sha256 = '../outside' },
  m => { m.artworks[0].rawBytes = 2 ** 40 },
  m => { m.artworks[0].compressedBytes = 2 ** 40 },
  m => { m.artworks[0].parts.push(m.artworks[0].parts[0]) },
 ]) {
  const root = await fixture(t), damaged = structuredClone(manifest); mutate(damaged); await writeManifest(root, damaged)
  await assert.rejects(prepareGroundedAssets({ root }), /packet keys|Invalid SHA|differs from catalogue|bounded packet|part count/)
 }
 const root = await fixture(t); await rm(partPath(root, manifest.artworks[0].parts[0]))
 await assert.rejects(prepareGroundedAssets({ root }), { code: 'ENOENT' })
})

test('native decompression has a hard output limit and refuses valid compressed wrong original bytes', () => {
 const original = Buffer.from('small SVG'), art = { slug: 'test', variants: Object.fromEntries(THEMES.map(theme => [theme, { bytes: original.length, sha256: sha256(original) }])) }
 const { entry, chunks } = encodeArtwork(art, [original, original, original])
 const bomb = brotliCompressSync(Buffer.alloc(1024 * 1024, 65))
 assert(bomb.length < CHUNK_BYTES)
 const damaged = { ...entry, compressedBytes: bomb.length, compressedSha256: sha256(bomb), parts: [{ sha256: sha256(bomb), bytes: bomb.length }] }
 assert.throws(() => decodeArtwork(damaged, art, [bomb]), /larger than|Output|buffer/i)
 const wrongArt = structuredClone(art); wrongArt.variants.mono.sha256 = '0'.repeat(64)
 assert.throws(() => decodeArtwork(entry, wrongArt, chunks), /Original SVG hash mutation/)
})

test('symlinked source, output file and output ancestor never escape the checkout', async t => {
 for (const mode of ['source', 'output-file', 'output-directory']) {
  const root = await fixture(t), variant = catalogue[0].variants.light
  const path = mode === 'source' ? partPath(root, manifest.artworks[0].parts[0]) : mode === 'output-file' ? assetPath(root, variant) : dirname(assetPath(root, variant))
  const target = mode === 'source' ? partPath(ROOT, manifest.artworks[0].parts[0]) : mode === 'output-file' ? assetPath(ROOT, variant) : dirname(assetPath(ROOT, variant))
  await rm(path, { recursive: true }); await symlink(target, path)
  await assert.rejects(prepareGroundedAssets({ root }), /ELOOP|Unexpected artwork|Unsafe/)
 }
})

test('FIFO source files fail promptly rather than hanging in open', async t => {
 for (const mode of ['part', 'manifest']) {
  const root = await fixture(t)
  const path = mode === 'part' ? partPath(root, manifest.artworks[0].parts[0]) : join(root, 'assets/grounded/manifest.json')
  await rm(path)
  const fifo = spawnSync('mkfifo', [path], { encoding: 'utf8', timeout: 5000 })
  assert.equal(fifo.status, 0, fifo.stderr)
  const script = `import { prepareGroundedAssets } from ${JSON.stringify(pathToFileURL(join(ROOT, 'scripts/prepare-grounded-artwork.mjs')).href)}; await prepareGroundedAssets({ root: ${JSON.stringify(root)} })`
  // The part case rechecks all 1,395 output files before reaching the FIFO.
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: localTimeout(5000) })
  assert.equal(run.error, undefined)
  assert.equal(run.status, 1, run.stderr)
  assert.match(run.stderr, /Unsafe or oversized file/)
 }
})

test('unexpected files and oversized source parts cannot be silently ignored', async t => {
 const root = await fixture(t)
 await writeFile(join(dirname(assetPath(root, catalogue[0].variants.light)), 'extra.svg'), 'unexpected')
 await assert.rejects(prepareGroundedAssets({ root }), /Unexpected artwork file/)
 const oversized = await fixture(t)
 await writeFile(partPath(oversized, manifest.artworks[0].parts[0]), Buffer.alloc(MAX_PART_TEXT_BYTES + 1))
 await assert.rejects(prepareGroundedAssets({ root: oversized }), /oversized file/)
})

test('npm, Task, remote verification and watch paths prepare before consumers without worker races', async () => {
 const pkg = JSON.parse(await readFile(join(ROOT, 'package.json')))
 const prepare = 'node scripts/prepare-grounded-artwork.mjs && node --import tsx scripts/prepare-grounded-discovery.mts'
 for (const hook of ['pretest', 'pretest:watch']) assert.equal(pkg.scripts[hook], prepare)
 assert.equal(pkg.scripts.predev, `${prepare} && node --import tsx scripts/gen-ink.mts`)
 assert(pkg.scripts.prebuild.startsWith('node scripts/prepare-grounded-artwork.mjs && '))
 const build = await readFile(join(ROOT, 'taskfiles/build.yml'), 'utf8')
 for (const name of ['default', 'clean']) {
  const block = build.split(`  ${name}:\n`)[1].split(/\n {2}[a-z]/)[0]
  assert(block.indexOf('- task: gen:grounded') < block.indexOf("'{{.BIN}}/next build'"))
 }
 assert(build.includes('- assets/grounded/**/*'))
 assert(build.includes('- scripts/prepare-grounded-discovery.mts'))
 assert.match(build, /- node scripts\/prepare-grounded-artwork.mjs\n {6}- node --import tsx scripts\/prepare-grounded-discovery.mts/)
 const unit = await readFile(join(ROOT, 'taskfiles/test.yml'), 'utf8')
 assert.match(unit, /task: ':build:gen:grounded'\n {6}- '\{\{.BIN\}\}\/vitest run'/)
 assert.match(unit, /task: ':build:gen:grounded'\n {6}- '\{\{.BIN\}\}\/vitest'/)
 const remote = await readFile(join(ROOT, 'taskfiles/remote.yml'), 'utf8')
 assert(remote.indexOf('task: ":build:gen:grounded"') < remote.indexOf("task: ':verify'"))
 const tasks = await readFile(join(ROOT, 'Taskfile.yml'), 'utf8')
 assert.match(tasks, /task: build:gen:grounded\n {6}- task: build:gen:ink\n {6}- '\{\{.BIN\}\}\/next dev'/)
})

test('historical Set05 output validation accepts exactly its 55-work catalogue and 495 assets', async t => {
 const root = await fixture(t)
 for (const art of catalogue.slice(55)) await rm(join(root, 'public/artwork/grounded', art.slug), { recursive: true })
 const prefix = catalogue.slice(0,55)
 const { verifySet05Catalogue } = await import('../import-grounded-set05.mjs')
 verifySet05Catalogue(prefix)
 assert.equal((await checkCatalogue(prefix, { root, regenerate: false, expectedCount: 55 })).files, 495)
 await assert.rejects(checkCatalogue(prefix, { root, regenerate: false }), /55.*155|55 !== 155/s)
 const source = await readFile(join(ROOT, 'scripts/import-grounded-set05.mjs'), 'utf8')
 assert.match(source, /checkCatalogue\(catalogue,\{root,regenerate:false,expectedCount:55\}\)/)
})

test('catalogue growth remains bounded and oversized files fail before output creation', async t => {
 const root = await fixture(t, false)
 assert((await readFile(join(root, 'lib/grounded-artwork/catalogue.json'))).length === MAX_CATALOGUE_BYTES)
 await writeFile(join(root, 'lib/grounded-artwork/catalogue.json'), Buffer.alloc(MAX_CATALOGUE_BYTES + 1, 32))
 await assert.rejects(prepareGroundedAssets({ root }), /Unsafe or oversized file/)
 await assert.rejects(lstat(join(root, 'public')), { code: 'ENOENT' })
})

test('historical Set06 output validation retains exactly 80 works and 720 assets', async t => {
 const root=await fixture(t)
 for(const art of catalogue.slice(80)) await rm(join(root,'public/artwork/grounded',art.slug),{recursive:true})
 const prefix=catalogue.slice(0,80)
 const {verifySet06Catalogue}=await import('../import-grounded-set06.mjs')
 verifySet06Catalogue(prefix)
 assert.equal((await checkCatalogue(prefix,{root,regenerate:false,expectedCount:80})).files,720)
 await assert.rejects(checkCatalogue(prefix,{root,regenerate:false}),/80.*155|80 !== 155/s)
 const source=await readFile(join(ROOT,'scripts/import-grounded-set06.mjs'),'utf8')
 assert.match(source,/checkCatalogue\(catalogue,\{root,regenerate:false,expectedCount:80\}\)/)
})

test('reviewed catalogue rejects undersized and same-size mutated metadata before outputs', async t => {
 for (const difference of [-1, 0]) {
  const root = await fixture(t, false)
  const path = join(root, 'lib/grounded-artwork/catalogue.json')
  const data = await readFile(path)
  if (difference === -1) await writeFile(path, data.subarray(0, data.length - 1))
  else { data[0] = 32; await writeFile(path, data) }
  await assert.rejects(prepareGroundedAssets({ root }), difference === -1 ? /Catalogue length mutation/ : /Catalogue metadata mutation/)
  await assert.rejects(lstat(join(root, 'public')), { code: 'ENOENT' })
 }
})
})
