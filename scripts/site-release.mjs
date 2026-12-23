#!/usr/bin/env node
// Portable release evidence. This script never uploads or changes source files.
import { createHash } from 'node:crypto'
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
export function validateSha(value) {
  if (!/^[0-9a-f]{40}$/.test(value ?? '')) throw new Error('Expected a full lowercase 40-character commit SHA')
  return value
}
export function validateArticlePath(value) {
  if (!/^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(value ?? '')) throw new Error('Expected /blog/<published-slug>/')
  return value
}
export function assertCommit(root, expected, { allowLocalEnv = false } = {}) {
  validateSha(expected)
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  if (git('rev-parse', 'HEAD') !== expected) throw new Error('Checkout does not match the selected commit')
  if (git('status', '--porcelain', '--untracked-files=normal')) throw new Error('Release requires a clean, fully committed checkout')
  const allowedEnvExamples = new Set(['.env.example'])
  if (!allowLocalEnv && readdirSync(root).some((name) => name.startsWith('.env') && !allowedEnvExamples.has(name))) throw new Error('Remote release must use explicit workflow configuration, not local .env files')
}
export function inventory(directory) {
  const files = {}
  function visit(dir, prefix = '') {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name), rel = prefix + name
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) throw new Error(`Export contains symlink: ${rel}`)
      if (stat.isDirectory()) visit(path, rel + '/')
      else if (stat.isFile() && rel !== 'build-info.json') files[rel] = sha256(readFileSync(path))
      else if (!stat.isFile()) throw new Error(`Export contains unsupported entry: ${rel}`)
    }
  }
  visit(directory)
  for (const required of ['index.html', 'blog/index.html', 'sitemap.xml', 'pagefind/pagefind.js']) {
    if (!files[required]) throw new Error(`Incomplete export: ${required}`)
  }
  return files
}
export async function inventoryAsync(directory, concurrency = 32) {
  const entries = []
  function visit(dir, prefix = '') {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name), rel = prefix + name
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) throw new Error(`Export contains symlink: ${rel}`)
      if (stat.isDirectory()) visit(path, rel + '/')
      else if (stat.isFile() && rel !== 'build-info.json') entries.push([rel, path])
      else if (!stat.isFile()) throw new Error(`Export contains unsupported entry: ${rel}`)
    }
  }
  visit(directory)
  const hashes = new Array(entries.length)
  let cursor = 0
  const worker = async () => {
    while (cursor < entries.length) {
      const idx = cursor++
      hashes[idx] = sha256(await readFile(entries[idx][1]))
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker))
  const files = {}
  for (let i = 0; i < entries.length; i++) files[entries[i][0]] = hashes[i]
  for (const required of ['index.html', 'blog/index.html', 'sitemap.xml', 'pagefind/pagefind.js']) {
    if (!files[required]) throw new Error(`Incomplete export: ${required}`)
  }
  return files
}
export function assertAnalytics(root, measurementId, knownFiles) {
  if (!/^G-[A-Z0-9]+$/.test(measurementId ?? '')) throw new Error('Production requires NEXT_PUBLIC_GA_MEASUREMENT_ID (existing public GA4 setting)')
  const marker = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  const htmlFiles = Object.keys(knownFiles ?? inventory(join(root, 'out'))).filter((file) => file.endsWith('.html'))
  // Prioritize index.html so the check finishes in a single file read on valid exports.
  htmlFiles.sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)))
  if (!htmlFiles.some((file) => readFileSync(join(root, 'out', file), 'utf8').includes(marker))) {
    throw new Error('Export is missing the configured production GA4 loader')
  }
}
export function stamp(root, commit, options) {
  assertCommit(root, commit, options)
  const files = inventory(join(root, 'out'))
  const info = { commit, artifactSha256: sha256(JSON.stringify(files)), builtAt: new Date().toISOString() }
  mkdirSync(join(root, '.next'), { recursive: true })
  writeFileSync(join(root, '.next/site-release.json'), JSON.stringify({ info, files }, null, 2) + '\n')
  writeFileSync(join(root, 'out/build-info.json'), JSON.stringify(info, null, 2) + '\n')
  return info
}
export async function stampAsync(root, commit, options) {
  assertCommit(root, commit, options)
  const files = await inventoryAsync(join(root, 'out'))
  const info = { commit, artifactSha256: sha256(JSON.stringify(files)), builtAt: new Date().toISOString() }
  mkdirSync(join(root, '.next'), { recursive: true })
  writeFileSync(join(root, '.next/site-release.json'), JSON.stringify({ info, files }, null, 2) + '\n')
  writeFileSync(join(root, 'out/build-info.json'), JSON.stringify(info, null, 2) + '\n')
  return info
}
export function verifyArtifact(root, commit) {
  assertCommit(root, commit)
  const manifest = JSON.parse(readFileSync(join(root, '.next/site-release.json'), 'utf8'))
  const info = JSON.parse(readFileSync(join(root, 'out/build-info.json'), 'utf8'))
  if (info.commit !== commit || JSON.stringify(info) !== JSON.stringify(manifest.info)) throw new Error('Build receipt does not match selected commit')
  if (sha256(JSON.stringify(inventory(join(root, 'out')))) !== info.artifactSha256) throw new Error('Export changed after validation')
  return manifest
}
export async function verifyArtifactAsync(root, commit) {
  assertCommit(root, commit)
  const manifest = JSON.parse(readFileSync(join(root, '.next/site-release.json'), 'utf8'))
  const info = JSON.parse(readFileSync(join(root, 'out/build-info.json'), 'utf8'))
  if (info.commit !== commit || JSON.stringify(info) !== JSON.stringify(manifest.info)) throw new Error('Build receipt does not match selected commit')
  if (sha256(JSON.stringify(await inventoryAsync(join(root, 'out')))) !== info.artifactSha256) throw new Error('Export changed after validation')
  return manifest
}
export function sitemapPaths(xml) {
  if (!xml.includes('<urlset')) throw new Error('Expected a sitemap urlset')
  const paths = new Set([...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map((match) => new URL(match[1].trim().replaceAll('&amp;', '&')).pathname))
  if (!paths.size) throw new Error('Sitemap has no URLs')
  return paths
}
export function redirectEntries(text) {
  const entries = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const [source, target, status] = trimmed.split(/\s+/)
    if (!source?.startsWith('/') || !target || !['301', '308'].includes(status ?? '')) continue
    let targetPath = null
    try {
      const url = new URL(target, 'https://benebsworth.com')
      if (url.origin === 'https://benebsworth.com') targetPath = url.pathname
    } catch {
      // A malformed target cannot satisfy route preservation.
      continue
    }
    entries.push({ source, targetPath })
  }
  return entries
}
export function assertPreservesRoutes(liveXml, builtXml, { redirects = '' } = {}) {
  const live = sitemapPaths(liveXml), built = sitemapPaths(builtXml)
  const redirected = new Set()
  for (const entry of redirectEntries(redirects)) {
    // Internal redirect targets must themselves survive the release. External
    // targets are deliberately out of scope for the local sitemap check.
    if (entry.targetPath && !built.has(entry.targetPath)) continue
    redirected.add(entry.source)
    if (!entry.source.endsWith('/')) redirected.add(`${entry.source}/`)
  }
  const missing = [...live].filter((path) => !built.has(path) && !redirected.has(path))
  if (missing.length) throw new Error(`Release would remove ${missing.length} published routes: ${missing.join(', ')}`)
  return { liveRoutes: live.size, builtRoutes: built.size, missing: [] }
}
export async function readPublic(url, fetcher = fetch) {
  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'Cache-Control': 'no-cache' } })
  if (!response.ok) throw new Error(`Read-only verification failed: ${url} HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}
// Cloudflare Web Analytics may append its known beacon to otherwise static HTML.
// Do not strip arbitrary scripts, attributes or article text to manufacture a pass.
export function normalizeEdgeHtml(html) {
  return html
    .replace(/<!--\s*Cloudflare Web Analytics\s*-->/g, '')
    .replace(/<script\b(?=[^>]*\bsrc=["']https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js(?:\/[^"']*)?["'])(?=[^>]*\bdata-cf-beacon=)[^>]*>\s*<\/script>/g, '')
    .replace(/\s+(<\/body>)/g, '$1')
}
export async function preflight(root, base, fetcher = fetch) {
  const live = await readPublic(`${base}/sitemap.xml?release-check=${Date.now()}`, fetcher)
  const redirects = existsSync(join(root, 'out/_redirects')) ? readFileSync(join(root, 'out/_redirects'), 'utf8') : ''
  return assertPreservesRoutes(live.toString(), readFileSync(join(root, 'out/sitemap.xml'), 'utf8'), { redirects })
}
export function articleFiles(root, files, articlePath) {
  validateArticlePath(articlePath)
  const htmlFile = `${articlePath.slice(1)}index.html`
  if (!files[htmlFile]) throw new Error('Selected article is absent from the validated export (possibly a draft)')
  const html = readFileSync(join(root, 'out', htmlFile), 'utf8')
  const paths = new Set([articlePath, `${articlePath}index.md`])
  const base = 'https://benebsworth.com'
  // Check the article plus a bounded set of its own images/OG image.
  for (const match of html.matchAll(/(?:src|content)="([^"]+)"/g)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), base)
    if (url.origin === new URL(base).origin && url.pathname.startsWith(articlePath) && /\.(?:png|webp|jpe?g|svg|avif)$/.test(url.pathname)) paths.add(url.pathname)
    if (paths.size >= 10) break
  }
  for (const path of paths) {
    const file = path === articlePath ? htmlFile : path.slice(1)
    if (!files[file]) throw new Error(`Referenced article asset absent from export: ${path}`)
  }
  return { htmlFile, paths: [...paths] }
}
export function pickArticlePath(root, files, { expected = '', base = '' } = {}) {
  const hasExportedArticle = (slug) => Boolean(files[`blog/${slug}/index.html`] && files[`blog/${slug}/index.md`])
  if (
    /^[0-9a-f]{40}$/.test(expected) &&
    /^[0-9a-f]{40}$/.test(base) &&
    base !== expected &&
    isAncestor(root, base, expected)
  ) {
    const changed = execFileSync('git', ['diff', '--name-only', `${base}..${expected}`, '--', 'content/blog'], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .sort()
    for (const file of changed) {
      const match = /^content\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/index\.mdx?$/.exec(file)
      if (match && hasExportedArticle(match[1])) {
        return validateArticlePath(`/blog/${match[1]}/`)
      }
    }
  }
  if (hasExportedArticle('flamechart-driven-micropod-optimizations')) {
    return '/blog/flamechart-driven-micropod-optimizations/'
  }
  const exported = Object.keys(files)
    .sort()
    .map((file) => /^blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/index\.html$/.exec(file)?.[1])
    .filter((slug) => slug && hasExportedArticle(slug))
  if (!exported.length) throw new Error('No published article found in the validated export')
  return validateArticlePath(`/blog/${exported[exported.length - 1]}/`)
}
export async function verifyLive(
  root,
  base,
  commit,
  articlePath,
  fetcher = fetch,
  { attempts = 1, delayMs = 0, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), onRetry } = {},
) {
  const { info, files } = await verifyArtifactAsync(root, commit)
  const { htmlFile, paths } = articleFiles(root, files, articlePath)
  const maxAttempts = Math.max(1, attempts)
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const liveInfo = JSON.parse((await readPublic(`${base}/build-info.json?release-check=${Date.now()}`, fetcher)).toString())
    if (liveInfo.commit !== info.commit || liveInfo.artifactSha256 !== info.artifactSha256) {
      const message = 'Live build receipt differs from the validated export'
      if (attempt < maxAttempts) {
        onRetry?.(attempt, maxAttempts, message)
        if (delayMs > 0) await sleep(delayMs)
        continue
      }
      throw new Error(message)
    }
    const fetched = await Promise.all(
      paths.map(async (path) => ({
        path,
        data: await readPublic(`${base}${path}?release-check=${Date.now()}`, fetcher),
      })),
    )
    let mismatch = ''
    for (const { path, data } of fetched) {
      const file = path === articlePath ? htmlFile : path.slice(1)
      const matches = file.endsWith('.html')
        ? normalizeEdgeHtml(data.toString()) === normalizeEdgeHtml(readFileSync(join(root, 'out', file), 'utf8'))
        : sha256(data) === files[file]
      if (!matches) {
        mismatch = `Live bytes differ from validated export: ${path}`
        break
      }
    }
    if (mismatch) {
      if (attempt < maxAttempts) {
        onRetry?.(attempt, maxAttempts, mismatch)
        if (delayMs > 0) await sleep(delayMs)
        continue
      }
      throw new Error(mismatch)
    }
    return { commit, artifactSha256: info.artifactSha256, checked: [...paths], attempts: attempt }
  }
}

export async function preparePublish(
  root,
  base,
  commit,
  {
    articlePath = '',
    baseSha = '',
    measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '',
    rollbackOverride = process.env.ALLOW_PROD_ROLLBACK ?? '',
    fetcher = fetch,
    checkRemoteMaster = true,
  } = {},
) {
  const manifest = await verifyArtifactAsync(root, commit)
  assertAnalytics(root, measurementId, manifest.files)
  let resolvedBase = baseSha
  if (!resolvedBase || resolvedBase === '0'.repeat(40)) {
    const parent = spawnSync('git', ['rev-parse', `${commit}~1`], { cwd: root, encoding: 'utf8' })
    resolvedBase = parent.status === 0 ? parent.stdout.trim() : ''
  }
  const resolvedArticle = articlePath || pickArticlePath(root, manifest.files, { expected: commit, base: resolvedBase })
  const article = articleFiles(root, manifest.files, resolvedArticle)
  const [routes, liveCommit, remoteMaster] = await Promise.all([
    preflight(root, base, fetcher),
    readLiveCommit(base, fetcher),
    checkRemoteMaster
      ? execFileAsync('git', ['ls-remote', 'origin', 'refs/heads/master'], { cwd: root, encoding: 'utf8' })
          .then(({ stdout }) => stdout.split(/\s+/)[0]?.trim() ?? '')
      : Promise.resolve(commit),
  ])
  const forward = assertForward(root, liveCommit, commit, rollbackOverride)
  if (checkRemoteMaster && remoteMaster !== commit) {
    throw new Error(`Selected commit is no longer remote master (remote=${remoteMaster.slice(0, 12)}, expected=${commit.slice(0, 12)}); review the new commit`)
  }
  return {
    commit,
    artifactSha256: manifest.info.artifactSha256,
    articlePath: resolvedArticle,
    article,
    routes,
    forward,
  }
}

// Production may only move forward along master: a release must contain the
// commit production already serves. Publishing anything else silently drops
// work that is live (docs/postmortem/0010). ALLOW_PROD_ROLLBACK must name the
// live commit exactly, so a deliberate rollback is a typed decision, not a default.
export function isAncestor(root, ancestor, descendant) {
  let result = spawnSync('git', ['merge-base', '--is-ancestor', ancestor, descendant], { cwd: root })
  if (result.status === 0) return true
  if (result.status === 1) return false
  // Shallow checkouts (e.g. fetch-depth: 20) may not yet hold an older live commit;
  // unshallow once before failing closed.
  const isShallow = spawnSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' })
  if (isShallow.status === 0 && isShallow.stdout.trim() === 'true') {
    const fetched = spawnSync('git', ['fetch', '--no-tags', '--unshallow', 'origin'], { cwd: root })
    if (fetched.status === 0) {
      result = spawnSync('git', ['merge-base', '--is-ancestor', ancestor, descendant], { cwd: root })
      if (result.status === 0) return true
      if (result.status === 1) return false
    }
  }
  throw new Error(`Commit ${ancestor} is not in this checkout's history; fetch master (full depth) and retry`)
}
export async function readLiveCommit(base, fetcher = fetch) {
  let receipt
  try { receipt = JSON.parse((await readPublic(`${base}/build-info.json?release-check=${Date.now()}`, fetcher)).toString()) }
  catch (error) { throw new Error(`Cannot read the live build receipt, refusing to publish blind: ${error.message}`) }
  return validateSha(receipt?.commit)
}
export function assertForward(root, live, candidate, override = '') {
  validateSha(candidate); validateSha(live)
  if (isAncestor(root, live, candidate)) return { live, candidate, forward: true }
  if (override && override === live) return { live, candidate, forward: false, override: 'ALLOW_PROD_ROLLBACK' }
  throw new Error(`Release ${candidate.slice(0, 12)} does not contain live ${live.slice(0, 12)}: publishing it would roll production back or sideways and drop live work. Merge to master and release master, or set ALLOW_PROD_ROLLBACK=${live} for a deliberate rollback.`)
}
// Daily drift check: production must sit on master, and master must not sit
// unreleased for long. Pure so the thresholds are testable.
export function assessDrift({ live, master, liveOnMaster, unreleased, oldestUnreleasedHours, maxHours = 72 }) {
  if (!liveOnMaster) return { ok: false, reason: `Production serves ${live.slice(0, 12)}, which is not on master. Work may have been published from a branch and will be lost on the next master release.` }
  if (live === master || unreleased === 0) return { ok: true, reason: 'Production serves the master tip.' }
  if (oldestUnreleasedHours > maxHours) return { ok: false, reason: `${unreleased} master commit(s) unreleased; the oldest landed ${Math.round(oldestUnreleasedHours)}h ago. Run the "Publish checked site" workflow.` }
  return { ok: true, reason: `${unreleased} master commit(s) unreleased for under ${maxHours}h.` }
}
export async function drift(root, base, fetcher = fetch, now = Date.now()) {
  const live = await readLiveCommit(base, fetcher)
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  const master = git('rev-parse', 'HEAD')
  let liveOnMaster
  try { liveOnMaster = isAncestor(root, live, master) } catch { liveOnMaster = false }
  const pending = liveOnMaster ? git('log', '--format=%ct', `${live}..${master}`).split('\n').filter(Boolean).map(Number) : []
  const oldestUnreleasedHours = pending.length ? (now / 1000 - Math.min(...pending)) / 3600 : 0
  return { live, master, ...assessDrift({ live, master, liveOnMaster, unreleased: pending.length, oldestUnreleasedHours }) }
}

async function main() {
  const [command, expected, articlePath, baseSha] = process.argv.slice(2), root = process.cwd()
  const base = 'https://benebsworth.com'
  let result
  if (command === 'assert-clean') { assertCommit(root, expected); result = { commit: expected, clean: true } }
  else if (command === 'assert-analytics') { assertAnalytics(root, process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID); result = { analytics: 'present' } }
  else if (command === 'stamp') result = await stampAsync(root, expected)
  else if (command === 'stamp-local') result = await stampAsync(root, expected, { allowLocalEnv: true })
  else if (command === 'assert-forward') result = assertForward(root, await readLiveCommit(base), expected, process.env.ALLOW_PROD_ROLLBACK ?? '')
  else if (command === 'drift') { result = await drift(root, base); if (!result.ok) process.exitCode = 1 }
  else if (command === 'verify-artifact') { result = (await verifyArtifactAsync(root, expected)).info }
  else if (command === 'check-article') { result = articleFiles(root, (await verifyArtifactAsync(root, expected)).files, articlePath) }
  else if (command === 'pick-article') {
    const { files } = await verifyArtifactAsync(root, expected)
    process.stdout.write(pickArticlePath(root, files, { expected, base: articlePath ?? '' }) + '\n')
    return
  }
  else if (command === 'prepare-publish') {
    result = await preparePublish(root, base, expected, {
      articlePath: articlePath || '',
      baseSha: baseSha || process.env.PROSE_BASE || '',
    })
  }
  else if (command === 'preflight') result = await preflight(root, base)
  else if (command === 'verify-live') {
    result = await verifyLive(root, base, expected, articlePath, fetch, {
      attempts: 12,
      delayMs: 5000,
      onRetry: (attempt, total, reason) => {
        process.stderr.write(`[verify-live] attempt ${attempt}/${total}: ${reason}; waiting 5s for Cloudflare Pages edge propagation...\n`)
      },
    })
  }
  else throw new Error('Usage: site-release.mjs assert-clean|stamp|stamp-local|verify-artifact|assert-forward <sha> | pick-article <sha> [base] | prepare-publish <sha> [articlePath] [base] | preflight | drift | verify-live <sha> /blog/<slug>/')
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { process.stderr.write(error.message + '\n'); process.exitCode = 1 })
}
