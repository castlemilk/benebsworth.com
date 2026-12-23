#!/usr/bin/env node
// Balanced Playwright shard runner for CI/release pipelines.
// Partitions every e2e/*.spec.ts file into four disjoint groups so slow
// SwiftShader WebGL suites (schol.spec.ts, schol-layers.spec.ts) never
// bottleneck a single runner while executing 100% of remote E2E specs
// with configurable per-shard worker concurrency (default --workers=1).
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const E2E_GROUPS = ['schol-core', 'schol-layers', 'schol-other', 'site']
export const SITE_SUBGROUPS = ['spatial', 'site-core']
export const ALL_SELECTABLE_GROUPS = [...E2E_GROUPS, ...SITE_SUBGROUPS]

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function discoverSpecs(root = process.cwd()) {
  const dir = join(root, 'e2e')
  return readdirSync(dir)
    .filter((name) => name.endsWith('.spec.ts'))
    .sort()
    .map((name) => `e2e/${name}`)
}

export function partitionSpecs(specFiles) {
  const groups = {
    'schol-core': [],
    'schol-layers': [],
    'schol-other': [],
    site: [],
  }

  for (const spec of [...specFiles].sort()) {
    const file = basename(spec)
    if (file === 'schol-smoke.spec.ts') groups.site.push(spec)
    else if (file === 'schol.spec.ts') groups['schol-core'].push(spec)
    else if (file === 'schol-layers.spec.ts') groups['schol-layers'].push(spec)
    else if (file.startsWith('schol-')) groups['schol-other'].push(spec)
    else groups.site.push(spec)
  }

  for (const group of E2E_GROUPS) {
    if (groups[group].length === 0) {
      throw new Error(`E2E shard group "${group}" matched zero spec files`)
    }
  }

  return groups
}

export function toExactPlaywrightFilters(specFiles) {
  return specFiles.map((spec) => `(?:^|/)${escapeRegex(basename(spec))}$`)
}

export function partitionSiteSubgroups(siteSpecs) {
  const spatial = []
  const siteCore = []
  for (const spec of [...siteSpecs].sort()) {
    if (basename(spec) === 'spatial-science.spec.ts') spatial.push(spec)
    else siteCore.push(spec)
  }
  if (spatial.length === 0 || siteCore.length === 0) {
    throw new Error('Site subgroup partition produced an empty group')
  }
  return { spatial, 'site-core': siteCore }
}

export function buildPlaywrightArgs({ group, shardIndex, shardTotal, specFiles, workers = 1, listOnly = false }) {
  if (!ALL_SELECTABLE_GROUPS.includes(group)) {
    throw new Error(`Unknown E2E group "${group}". Expected one of: ${ALL_SELECTABLE_GROUPS.join(', ')}`)
  }
  if (!Number.isInteger(shardIndex) || !Number.isInteger(shardTotal) || shardIndex < 1 || shardIndex > shardTotal) {
    throw new Error(`Invalid shard ${shardIndex}/${shardTotal}`)
  }
  if (!Number.isInteger(workers) || workers < 1 || workers > 8) {
    throw new Error(`Invalid workers "${workers}". Expected integer 1..8`)
  }
  const groups = partitionSpecs(specFiles)
  const selected =
    group === 'spatial' || group === 'site-core'
      ? partitionSiteSubgroups(groups.site)[group]
      : groups[group]
  const filters = toExactPlaywrightFilters(selected)
  return [
    'test',
    '--config',
    'playwright.remote.config.ts',
    '--fully-parallel',
    `--workers=${workers}`,
    `--shard=${shardIndex}/${shardTotal}`,
    ...(listOnly ? ['--list'] : []),
    ...filters,
  ]
}

function main() {
  const args = process.argv.slice(2)
  const listOnly = args.includes('--list')
  const positional = args.filter((arg) => arg !== '--list')
  const [group, rawIndex, rawTotal, rawWorkers] = positional
  const shardIndex = Number(rawIndex)
  const shardTotal = Number(rawTotal)
  const workers =
    rawWorkers !== undefined
      ? Number(rawWorkers)
      : process.env.E2E_WORKERS !== undefined
        ? Number(process.env.E2E_WORKERS)
        : 1

  const root = process.cwd()
  const specFiles = discoverSpecs(root)
  const pwArgs = buildPlaywrightArgs({ group, shardIndex, shardTotal, specFiles, workers, listOnly })
  const bin = join(root, 'node_modules', '.bin', 'playwright')
  const result = spawnSync(bin, pwArgs, { cwd: root, stdio: 'inherit' })
  if (result.error) throw result.error
  process.exit(result.status ?? 1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
