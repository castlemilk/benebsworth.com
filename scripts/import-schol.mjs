#!/usr/bin/env node
// Import a verified @schol/viewer release (tarball + static assets) built by
// skunkworq/schol's decoupled CI pipeline into benebsworth.com.
//
// Usage:
//   node scripts/import-schol.mjs <tag> [--repo skunkworq/schol] [--replace-credits]
//   node scripts/import-schol.mjs --latest [--repo skunkworq/schol]
//   node scripts/import-schol.mjs --from <local-dist-dir> [--replace-credits]
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const DEFAULT_SCHOL_REPO = 'skunkworq/schol'
const VIEWER_TAR_RE = /^schol-viewer-(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.tgz$/
const ASSETS_TAR_RE = /^schol-assets-(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.tgz$/

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex')
}

export function parseChecksums(text) {
  const entries = new Map()
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = /^([0-9a-f]{64})\s+\*?([^\s/][^\r\n]*)$/.exec(line)
    if (!match) throw new Error(`Malformed sha256sums line: ${rawLine}`)
    const [, digest, filename] = match
    if (filename.includes('/') || filename.includes('\\') || filename === '..' || filename === '.') {
      throw new Error(`Unsafe filename in sha256sums: ${filename}`)
    }
    entries.set(filename, digest)
  }
  if (entries.size === 0) throw new Error('sha256sums.txt contains no checksum entries')
  return entries
}

export function verifyChecksums(dir, checksumMap, requiredFiles = []) {
  for (const file of requiredFiles) {
    if (!checksumMap.has(file)) {
      throw new Error(`Missing required file in sha256sums.txt: ${file}`)
    }
  }
  for (const [filename, expected] of checksumMap.entries()) {
    const fullPath = join(dir, filename)
    if (!existsSync(fullPath)) {
      throw new Error(`Checksummed artifact missing: ${fullPath}`)
    }
    const actual = sha256File(fullPath)
    if (actual !== expected) {
      throw new Error(`SHA-256 mismatch for ${filename}: expected ${expected}, got ${actual}`)
    }
  }
}

export function discoverReleaseArtifacts(dir) {
  const names = readdirSync(dir).sort()
  const viewers = names.filter((name) => VIEWER_TAR_RE.test(name))
  const assets = names.filter((name) => ASSETS_TAR_RE.test(name))
  if (viewers.length !== 1) {
    throw new Error(`Expected exactly 1 schol-viewer-*.tgz in ${dir}, found ${viewers.length}`)
  }
  if (assets.length !== 1) {
    throw new Error(`Expected exactly 1 schol-assets-*.tgz in ${dir}, found ${assets.length}`)
  }
  const viewerVersion = VIEWER_TAR_RE.exec(viewers[0])[1]
  const assetsVersion = ASSETS_TAR_RE.exec(assets[0])[1]
  if (viewerVersion !== assetsVersion) {
    throw new Error(`Version mismatch: ${viewers[0]} vs ${assets[0]}`)
  }
  return {
    version: viewerVersion,
    viewerFile: viewers[0],
    assetsFile: assets[0],
    viewerPath: join(dir, viewers[0]),
    assetsPath: join(dir, assets[0]),
    checksumPath: existsSync(join(dir, 'sha256sums.txt')) ? join(dir, 'sha256sums.txt') : null,
  }
}

export function validateAssetArchiveEntries(entries) {
  if (entries.length === 0) throw new Error('schol-assets archive is empty')
  for (const raw of entries) {
    const clean = raw.replace(/^\.\//, '')
    if (!clean) continue
    if (clean.startsWith('/') || clean.split('/').includes('..')) {
      throw new Error(`Unsafe path in schol-assets archive: ${raw}`)
    }
    if (clean !== 'schol' && !clean.startsWith('schol/')) {
      throw new Error(`Unexpected path outside schol/ in archive: ${raw}`)
    }
  }
}

export function inspectAssetTarball(tarPath) {
  const raw = execFileSync('tar', ['-tzf', tarPath], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  const entries = raw.split(/\r?\n/).filter(Boolean)
  validateAssetArchiveEntries(entries)
  return entries
}

export function applyScholImport({
  root,
  srcDir,
  requireChecksums = false,
  keepCredits = true,
  runInstall = true,
  runVerify = true,
}) {
  const artifacts = discoverReleaseArtifacts(srcDir)
  if (artifacts.checksumPath) {
    const checksums = parseChecksums(readFileSync(artifacts.checksumPath, 'utf8'))
    verifyChecksums(srcDir, checksums, [artifacts.viewerFile, artifacts.assetsFile])
  } else if (requireChecksums) {
    throw new Error(`Missing required sha256sums.txt in ${srcDir}`)
  }

  inspectAssetTarball(artifacts.assetsPath)

  // Stage unpacked assets first so a broken archive never leaves public/schol half-written.
  const staging = mkdtempSync(join(tmpdir(), 'benebsworth-schol-import-'))
  try {
    execFileSync('tar', ['-xzf', artifacts.assetsPath, '-C', staging])
    const stagedSchol = join(staging, 'schol')
    if (!existsSync(join(stagedSchol, 'models', 'skeletal.glb'))) {
      throw new Error('Unpacked schol-assets archive is missing schol/models/skeletal.glb')
    }

    const targetSchol = join(root, 'public', 'schol')
    const existingCreditsPath = join(targetSchol, 'credits.txt')
    if (keepCredits && existsSync(existingCreditsPath)) {
      copyFileSync(existingCreditsPath, join(stagedSchol, 'credits.txt'))
    }

    const vendorDir = join(root, 'vendor')
    mkdirSync(vendorDir, { recursive: true })
    for (const existing of readdirSync(vendorDir)) {
      if (VIEWER_TAR_RE.test(existing) && existing !== artifacts.viewerFile) {
        rmSync(join(vendorDir, existing), { force: true })
      }
    }
    copyFileSync(artifacts.viewerPath, join(vendorDir, artifacts.viewerFile))

    const pkgPath = join(root, 'package.json')
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    pkg.dependencies ??= {}
    pkg.dependencies['@schol/viewer'] = `file:vendor/${artifacts.viewerFile}`
    writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')

    mkdirSync(join(root, 'public'), { recursive: true })
    const backup = join(root, 'public', `.schol-prev-${process.pid}`)
    rmSync(backup, { recursive: true, force: true })
    const hadPrevious = existsSync(targetSchol)
    if (hadPrevious) renameSync(targetSchol, backup)
    try {
      renameSync(stagedSchol, targetSchol)
    } catch (error) {
      // Cross-device rename fallback (e.g. /tmp on a separate filesystem from workspace).
      if (error && error.code === 'EXDEV') {
        rmSync(targetSchol, { recursive: true, force: true })
        execFileSync('cp', ['-R', stagedSchol, targetSchol])
      } else {
        if (hadPrevious && existsSync(backup)) renameSync(backup, targetSchol)
        throw error
      }
    }
    rmSync(backup, { recursive: true, force: true })
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }

  if (runInstall) {
    const install = spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' })
    if (install.error) throw install.error
    if (install.status !== 0) throw new Error(`npm install failed (exit ${install.status})`)
  }

  if (runVerify) {
    const vitest = join(root, 'node_modules', '.bin', 'vitest')
    const verify = spawnSync(vitest, ['run', 'integrations/schol/assets.test.ts'], { cwd: root, stdio: 'inherit' })
    if (verify.error) throw verify.error
    if (verify.status !== 0) throw new Error(`integrations/schol/assets.test.ts failed (exit ${verify.status})`)
  }

  return {
    version: artifacts.version,
    viewer: `vendor/${artifacts.viewerFile}`,
    assets: 'public/schol',
    verifiedChecksums: Boolean(artifacts.checksumPath),
  }
}

export function parseCliArgs(argv) {
  let repo = DEFAULT_SCHOL_REPO
  let fromDir = null
  let tag = null
  let latest = false
  let keepCredits = true
  let runInstall = true
  let runVerify = true

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--repo') {
      repo = argv[++i]
      if (!repo) throw new Error('--repo requires an <owner/name> value')
    } else if (arg === '--from') {
      fromDir = argv[++i]
      if (!fromDir) throw new Error('--from requires a directory path')
    } else if (arg === '--latest') {
      latest = true
    } else if (arg === '--replace-credits') {
      keepCredits = false
    } else if (arg === '--skip-install') {
      runInstall = false
    } else if (arg === '--skip-verify') {
      runVerify = false
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`)
    } else if (!tag) {
      tag = arg
    } else {
      throw new Error(`Unexpected extra argument: ${arg}`)
    }
  }

  if (fromDir && (tag || latest)) {
    throw new Error('Specify either --from <dir> or a GitHub Release tag / --latest, not both')
  }
  if (!fromDir && !tag && !latest) {
    throw new Error(
      'Usage: node scripts/import-schol.mjs <viewer-vX.Y.Z|--latest|--from <dist-dir>> [--repo skunkworq/schol] [--replace-credits]',
    )
  }
  return { repo, fromDir, tag, latest, keepCredits, runInstall, runVerify }
}

function resolveLatestViewerTag(repo) {
  const raw = execFileSync(
    'gh',
    ['release', 'list', '--repo', repo, '--limit', '20', '--json', 'tagName'],
    { encoding: 'utf8' },
  )
  const releases = JSON.parse(raw)
  const match = releases.find((item) => /^viewer-v\d+\.\d+\.\d+/.test(item.tagName))
  if (!match) throw new Error(`No viewer-v* release found in ${repo}`)
  return match.tagName
}

function downloadReleaseBundle(repo, tag, destDir) {
  execFileSync(
    'gh',
    [
      'release',
      'download',
      tag,
      '--repo',
      repo,
      '--dir',
      destDir,
      '--pattern',
      'schol-viewer-*.tgz',
      '--pattern',
      'schol-assets-*.tgz',
      '--pattern',
      'sha256sums.txt',
    ],
    { stdio: 'inherit' },
  )
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2))
  const root = process.cwd()

  if (opts.fromDir) {
    const result = applyScholImport({
      root,
      srcDir: resolve(opts.fromDir),
      requireChecksums: false,
      keepCredits: opts.keepCredits,
      runInstall: opts.runInstall,
      runVerify: opts.runVerify,
    })
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    return
  }

  const tag = opts.latest ? resolveLatestViewerTag(opts.repo) : opts.tag
  const downloadDir = mkdtempSync(join(tmpdir(), 'schol-release-download-'))
  try {
    downloadReleaseBundle(opts.repo, tag, downloadDir)
    const result = applyScholImport({
      root,
      srcDir: downloadDir,
      requireChecksums: true,
      keepCredits: opts.keepCredits,
      runInstall: opts.runInstall,
      runVerify: opts.runVerify,
    })
    process.stdout.write(JSON.stringify({ repo: opts.repo, tag, ...result }, null, 2) + '\n')
  } finally {
    rmSync(downloadDir, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
