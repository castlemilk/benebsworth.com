#!/usr/bin/env node
// Delta + bounded-chunk zstd archiver for the stamped static export.
//
// Files in out/ that are byte-identical to git-tracked public/ files (~358 MB
// of committed audio, WebP, GLB, PNG, and SVG media) — and optionally the
// SHA-256-verified grounded artwork restored from CI cache (~36 MB) — are
// recorded in a rehydrate list and restored via hardlink/copy on unpack from
// the shard's own workspace. All remaining generated files are balanced by
// estimated compressed weight into 16 batch-grouped zstd parts (part-a1..h2,
// ~9 MB each) so both GitHub Actions and Cuttlefish shared artifact storage
// upload and finalize reliably while downstream jobs download in 8 bounded
// pairs (parallel E2E shards) or 1 parallel call (solo publish/check).
// Downstream jobs always verify every restored byte with
// `site-release.mjs verify-artifact`.
import { createHash } from 'node:crypto'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PART_GROUPS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
export const PART_NAMES = PART_GROUPS.flatMap((group) => [1, 2].map((index) => `part-${group}${index}`))
const GROUNDED_PUBLIC_SUBDIRS = ['artwork/grounded', 'artwork/grounded-discovery']
const REHYDRATE_FILE = '.next/site-export-rehydrate.json'
const INCOMPRESSIBLE_EXTS = new Set([
  '.png', '.webp', '.jpg', '.jpeg', '.avif', '.gif', '.woff2',
  '.m4a', '.mp3', '.mp4', '.webm', '.ogg', '.glb', '.wasm',
  '.gz', '.br', '.zst', '.zip', '.pdf',
])

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

export function trackedPublicPaths(root) {
  const raw = execFileSync('git', ['ls-files', '-z', 'public'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const set = new Set()
  for (const entry of raw.split('\0')) {
    if (entry.startsWith('public/')) set.add(entry.slice('public/'.length))
  }
  return set
}

function collectRelativeFiles(baseDir, prefix, into) {
  if (!existsSync(baseDir)) return
  for (const entry of readdirSync(baseDir, { withFileTypes: true })) {
    const full = join(baseDir, entry.name)
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) collectRelativeFiles(full, rel, into)
    else if (entry.isFile()) into.add(rel)
  }
}

export function rehydratablePublicPaths(root, { rehydrateGrounded = false } = {}) {
  const set = trackedPublicPaths(root)
  if (rehydrateGrounded) {
    for (const subdir of GROUNDED_PUBLIC_SUBDIRS) {
      collectRelativeFiles(join(root, 'public', subdir), subdir, set)
    }
  }
  return set
}

function estimatedPackedWeight(relPath, rawBytes) {
  const ext = extname(relPath).toLowerCase()
  return INCOMPRESSIBLE_EXTS.has(ext) ? rawBytes : Math.max(64, Math.round(rawBytes * 0.25))
}

export function classifyExportFiles(root, stampedFiles, trackedPublic = trackedPublicPaths(root)) {
  const rehydrate = []
  const packed = []

  for (const rel of Object.keys(stampedFiles).sort()) {
    if (trackedPublic.has(rel)) {
      const pubPath = join(root, 'public', rel)
      if (existsSync(pubPath) && statSync(pubPath).isFile() && sha256File(pubPath) === stampedFiles[rel]) {
        rehydrate.push(rel)
        continue
      }
    }
    const outRel = `out/${rel}`
    const size = statSync(join(root, outRel)).size
    packed.push({ path: outRel, weight: estimatedPackedWeight(rel, size) })
  }

  return { rehydrate, packed }
}

export function splitBalancedWeighted(items, parts) {
  const buckets = Array.from({ length: parts }, (_, index) => ({ index, weight: 0, files: [] }))
  const sorted = [...items].sort((a, b) => b.weight - a.weight || a.path.localeCompare(b.path))
  for (const item of sorted) {
    buckets.sort((a, b) => a.weight - b.weight || a.index - b.index)
    buckets[0].files.push(item.path)
    buckets[0].weight += item.weight
  }
  buckets.sort((a, b) => a.index - b.index)
  return buckets.map((bucket) => bucket.files.sort())
}

function tarZstdPack(root, fileList, archivePath) {
  const listPath = `${archivePath}.files`
  const tarPath = `${archivePath}.tar`
  writeFileSync(listPath, fileList.join('\n') + (fileList.length ? '\n' : ''))
  try {
    const tarArgs = fileList.length > 0 ? ['-cf', tarPath, '-T', listPath] : ['-cf', tarPath, '-T', '/dev/null']
    const tar = spawnSync('tar', tarArgs, { cwd: root, stdio: 'inherit' })
    if (tar.error) throw tar.error
    if (tar.status !== 0) throw new Error(`tar failed for ${archivePath} (exit ${tar.status})`)

    const zstd = spawnSync('zstd', ['-T0', '-3', '-q', '-f', '--rm', tarPath, '-o', archivePath], {
      cwd: root,
      stdio: 'inherit',
    })
    if (zstd.error) throw zstd.error
    if (zstd.status !== 0) throw new Error(`zstd failed for ${archivePath} (exit ${zstd.status})`)
  } finally {
    rmSync(listPath, { force: true })
    rmSync(tarPath, { force: true })
  }
}

function tarZstdUnpack(root, archivePath) {
  const tarPath = `${archivePath}.unpack.tar`
  try {
    const zstd = spawnSync('zstd', ['-dq', '-f', archivePath, '-o', tarPath], {
      cwd: root,
      stdio: 'inherit',
    })
    if (zstd.error) throw zstd.error
    if (zstd.status !== 0) throw new Error(`zstd -d failed for ${archivePath} (exit ${zstd.status})`)

    const tar = spawnSync('tar', ['-xf', tarPath], { cwd: root, stdio: 'inherit' })
    if (tar.error) throw tar.error
    if (tar.status !== 0) throw new Error(`tar -xf failed for ${archivePath} (exit ${tar.status})`)
  } finally {
    rmSync(tarPath, { force: true })
  }
}

export function packSiteExport(root, destDir, { rehydrateGrounded = false } = {}) {
  const manifestPath = join(root, '.next/site-release.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const candidates = rehydratablePublicPaths(root, { rehydrateGrounded })
  const { rehydrate, packed } = classifyExportFiles(root, manifest.files, candidates)

  mkdirSync(destDir, { recursive: true })
  writeFileSync(join(root, REHYDRATE_FILE), JSON.stringify({ rehydrate }, null, 2) + '\n')

  try {
    const splits = splitBalancedWeighted(packed, PART_NAMES.length)
    splits[0] = [...splits[0], 'out/build-info.json', '.next/site-release.json', REHYDRATE_FILE]
    for (let i = 0; i < PART_NAMES.length; i++) {
      tarZstdPack(root, splits[i], join(destDir, `${PART_NAMES[i]}.tar.zst`))
    }
  } finally {
    rmSync(join(root, REHYDRATE_FILE), { force: true })
  }

  const sizes = {}
  for (const part of PART_NAMES) {
    sizes[`${part}.tar.zst`] = statSync(join(destDir, `${part}.tar.zst`)).size
  }
  return {
    rehydratedFromPublic: rehydrate.length,
    packedFiles: packed.length,
    sizes,
  }
}

async function tarZstdPackAsync(root, fileList, archivePath) {
  const listPath = `${archivePath}.files`
  writeFileSync(listPath, fileList.join('\n') + (fileList.length ? '\n' : ''))
  try {
    const tarArgs = fileList.length > 0 ? ['-cf', '-', '-T', listPath] : ['-cf', '-', '-T', '/dev/null']
    await new Promise((resolvePromise, reject) => {
      const tar = spawn('tar', tarArgs, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] })
      const zstd = spawn('zstd', ['-1', '-q', '-f', '-o', archivePath], {
        cwd: root,
        stdio: ['pipe', 'inherit', 'inherit'],
      })
      tar.stdout.pipe(zstd.stdin)
      let settled = false
      const fail = (err) => {
        if (settled) return
        settled = true
        tar.kill()
        zstd.kill()
        reject(err)
      }
      let tarDone = false
      let zstdDone = false
      const maybeResolve = () => {
        if (!settled && tarDone && zstdDone) {
          settled = true
          resolvePromise()
        }
      }
      tar.on('error', fail)
      zstd.on('error', fail)
      tar.on('exit', (code, signal) => {
        if (code !== 0) fail(new Error(`tar failed for ${archivePath} (code=${code}, signal=${signal})`))
        else { tarDone = true; maybeResolve() }
      })
      zstd.on('exit', (code, signal) => {
        if (code !== 0) fail(new Error(`zstd failed for ${archivePath} (code=${code}, signal=${signal})`))
        else { zstdDone = true; maybeResolve() }
      })
    })
  } finally {
    rmSync(listPath, { force: true })
  }
}

export async function packSiteExportAsync(root, destDir, { rehydrateGrounded = false, concurrency = 8 } = {}) {
  const manifestPath = join(root, '.next/site-release.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const candidates = rehydratablePublicPaths(root, { rehydrateGrounded })
  const { rehydrate, packed } = classifyExportFiles(root, manifest.files, candidates)

  mkdirSync(destDir, { recursive: true })
  writeFileSync(join(root, REHYDRATE_FILE), JSON.stringify({ rehydrate }, null, 2) + '\n')

  try {
    const splits = splitBalancedWeighted(packed, PART_NAMES.length)
    splits[0] = [...splits[0], 'out/build-info.json', '.next/site-release.json', REHYDRATE_FILE]
    let cursor = 0
    const worker = async () => {
      while (cursor < PART_NAMES.length) {
        const i = cursor++
        await tarZstdPackAsync(root, splits[i], join(destDir, `${PART_NAMES[i]}.tar.zst`))
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, PART_NAMES.length) }, worker))
  } finally {
    rmSync(join(root, REHYDRATE_FILE), { force: true })
  }

  const sizes = {}
  for (const part of PART_NAMES) {
    sizes[`${part}.tar.zst`] = statSync(join(destDir, `${part}.tar.zst`)).size
  }
  return {
    rehydratedFromPublic: rehydrate.length,
    packedFiles: packed.length,
    sizes,
  }
}

async function tarZstdUnpackStream(root, archivePath) {
  await new Promise((resolvePromise, reject) => {
    const zstd = spawn('zstd', ['-dcq', archivePath], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] })
    const tar = spawn('tar', ['-xf', '-'], { cwd: root, stdio: ['pipe', 'inherit', 'inherit'] })
    zstd.stdout.pipe(tar.stdin)
    let settled = false
    const fail = (err) => {
      if (settled) return
      settled = true
      zstd.kill()
      tar.kill()
      reject(err)
    }
    let zstdDone = false
    let tarDone = false
    const maybeResolve = () => {
      if (!settled && zstdDone && tarDone) {
        settled = true
        resolvePromise()
      }
    }
    zstd.on('error', fail)
    tar.on('error', fail)
    zstd.on('exit', (code, signal) => {
      if (code !== 0) fail(new Error(`zstd -dcq failed for ${archivePath} (code=${code}, signal=${signal})`))
      else { zstdDone = true; maybeResolve() }
    })
    tar.on('exit', (code, signal) => {
      if (code !== 0) fail(new Error(`tar -xf failed for ${archivePath} (code=${code}, signal=${signal})`))
      else { tarDone = true; maybeResolve() }
    })
  })
}

export async function unpackSiteExportAsync(root, srcDir, { deleteArchives = false } = {}) {
  const archivePaths = []
  for (const part of PART_NAMES) {
    const archivePath = join(srcDir, `${part}.tar.zst`)
    if (!existsSync(archivePath)) throw new Error(`Missing export archive part: ${archivePath}`)
    archivePaths.push(archivePath)
  }
  // Stream each part directly from zstd into tar with zero temporary .tar disk
  // staging so tight container filesystems never hit ENOSPC, and optionally
  // unlink each compressed part immediately after extraction.
  for (const archivePath of archivePaths) {
    await tarZstdUnpackStream(root, archivePath)
    if (deleteArchives) rmSync(archivePath, { force: true })
  }

  const rehydratePath = join(root, REHYDRATE_FILE)
  const { rehydrate } = JSON.parse(readFileSync(rehydratePath, 'utf8'))
  const dirs = new Set()
  for (const rel of rehydrate) {
    const src = join(root, 'public', rel)
    const dst = join(root, 'out', rel)
    if (!existsSync(src)) throw new Error(`Missing public asset for rehydration: public/${rel}`)
    const parent = dirname(dst)
    if (!dirs.has(parent)) {
      mkdirSync(parent, { recursive: true })
      dirs.add(parent)
    }
    rmSync(dst, { force: true })
    try {
      linkSync(src, dst)
    } catch {
      copyFileSync(src, dst)
    }
  }
  rmSync(rehydratePath, { force: true })
  return { rehydrated: rehydrate.length }
}

export function unpackSiteExport(root, srcDir) {
  for (const part of PART_NAMES) {
    const archivePath = join(srcDir, `${part}.tar.zst`)
    if (!existsSync(archivePath)) throw new Error(`Missing export archive part: ${archivePath}`)
    tarZstdUnpack(root, archivePath)
  }

  const rehydratePath = join(root, REHYDRATE_FILE)
  const { rehydrate } = JSON.parse(readFileSync(rehydratePath, 'utf8'))
  for (const rel of rehydrate) {
    const src = join(root, 'public', rel)
    const dst = join(root, 'out', rel)
    if (!existsSync(src)) throw new Error(`Missing public asset for rehydration: public/${rel}`)
    mkdirSync(dirname(dst), { recursive: true })
    rmSync(dst, { force: true })
    try {
      linkSync(src, dst)
    } catch {
      copyFileSync(src, dst)
    }
  }
  rmSync(rehydratePath, { force: true })
  return { rehydrated: rehydrate.length }
}

const VECTOR_EVIDENCE_RE = /^(gallery-print-.*\.pdf|forced-colors-.*\.png|gallery-view-.*\.png)$/
export const MAX_EVIDENCE_PARTS = 10

function collectVectorEvidence(srcDir) {
  if (!existsSync(srcDir)) return []
  const matches = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && VECTOR_EVIDENCE_RE.test(entry.name)) {
        matches.push({ full, rel: relative(srcDir, full), size: statSync(full).size })
      }
    }
  }
  walk(srcDir)
  return matches.sort((a, b) => b.size - a.size || a.rel.localeCompare(b.rel))
}

/**
 * Partition vector presentation evidence files into bounded parts so every
 * artifact upload stays small (~12 MB target) on both GitHub Actions and
 * Cuttlefish shared artifact storage without dropping any screenshots or PDFs.
 */
export function stageEvidenceParts(
  srcDir,
  destDir,
  { maxParts = MAX_EVIDENCE_PARTS, targetBytes = Math.round(6.5 * 1024 * 1024) } = {},
) {
  rmSync(destDir, { recursive: true, force: true })
  const files = collectVectorEvidence(srcDir)
  if (files.length === 0) return { files: 0, totalBytes: 0, parts: [] }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
  const partCount = Math.min(maxParts, Math.max(1, Math.ceil(totalBytes / targetBytes)))
  const buckets = Array.from({ length: partCount }, (_, i) => ({
    name: `part-${i + 1}`,
    bytes: 0,
    files: [],
  }))

  for (const file of files) {
    buckets.sort((a, b) => a.bytes - b.bytes || a.name.localeCompare(b.name))
    buckets[0].files.push(file)
    buckets[0].bytes += file.size
  }

  const parts = buckets
    .filter((bucket) => bucket.files.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const part of parts) {
    for (const file of part.files) {
      const dst = join(destDir, part.name, file.rel)
      mkdirSync(dirname(dst), { recursive: true })
      try {
        linkSync(file.full, dst)
      } catch {
        copyFileSync(file.full, dst)
      }
    }
  }

  return {
    files: files.length,
    totalBytes,
    parts: parts.map((part) => ({ name: part.name, files: part.files.length, bytes: part.bytes })),
  }
}

async function main() {
  const rawArgs = process.argv.slice(2)
  const rehydrateGrounded = rawArgs.includes('--rehydrate-grounded')
  const deleteArchives = rawArgs.includes('--delete-archives')
  const [command, dir, destDir] = rawArgs.filter((arg) => arg !== '--rehydrate-grounded' && arg !== '--delete-archives')
  const root = process.cwd()
  if (command === 'stage-evidence') {
    if (!dir || !destDir) {
      throw new Error('Usage: site-export-archive.mjs stage-evidence <src-dir> <dest-dir>')
    }
    const result = stageEvidenceParts(resolve(dir), resolve(destDir))
    if (process.env.GITHUB_OUTPUT) {
      const lines = []
      const active = new Set(result.parts.map((part) => part.name))
      for (let i = 1; i <= MAX_EVIDENCE_PARTS; i++) {
        lines.push(`part_${i}=${active.has(`part-${i}`) ? 'true' : 'false'}`)
      }
      appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n')
    }
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    return
  }
  if (!dir || (command !== 'pack' && command !== 'unpack')) {
    throw new Error('Usage: site-export-archive.mjs <pack|unpack|stage-evidence> <directory> [dest-dir] [--rehydrate-grounded] [--delete-archives]')
  }
  const result =
    command === 'pack'
      ? await packSiteExportAsync(root, resolve(dir), { rehydrateGrounded })
      : await unpackSiteExportAsync(root, resolve(dir), { deleteArchives })
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
