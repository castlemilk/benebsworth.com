import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPlaywrightArgs, discoverSpecs, E2E_GROUPS, partitionSiteSubgroups, partitionSpecs, toExactPlaywrightFilters } from './e2e-shard.mjs'

test('partitionSpecs covers every e2e spec file once with zero overlap', () => {
  const all = discoverSpecs(process.cwd())
  assert.ok(all.length > 0, 'expected e2e spec files')
  const groups = partitionSpecs(all)
  const seen = []
  for (const group of E2E_GROUPS) {
    assert.ok(groups[group].length > 0, `${group} should not be empty`)
    seen.push(...groups[group])
  }
  assert.equal(seen.length, all.length, 'every spec must belong to exactly one group')
  assert.deepEqual([...new Set(seen)].sort(), [...all].sort())
  assert.deepEqual(groups['schol-core'], ['e2e/schol.spec.ts'])
  assert.deepEqual(groups['schol-layers'], ['e2e/schol-layers.spec.ts'])
  assert.ok(
    groups['schol-other'].every(
      (spec) => spec.startsWith('e2e/schol-') && spec !== 'e2e/schol-layers.spec.ts' && spec !== 'e2e/schol-smoke.spec.ts',
    ),
  )
  assert.ok(groups.site.includes('e2e/schol-smoke.spec.ts'))
  assert.ok(groups.site.every((spec) => !spec.startsWith('e2e/schol') || spec === 'e2e/schol-smoke.spec.ts'))

  const sub = partitionSiteSubgroups(groups.site)
  assert.deepEqual(sub.spatial, ['e2e/spatial-science.spec.ts'])
  assert.ok(sub['site-core'].includes('e2e/schol-smoke.spec.ts'))
  assert.ok(!sub['site-core'].includes('e2e/spatial-science.spec.ts'))
  assert.deepEqual([...sub.spatial, ...sub['site-core']].sort(), [...groups.site].sort())
})

test('toExactPlaywrightFilters anchors basenames so short names cannot collide', () => {
  const [labFilter] = toExactPlaywrightFilters(['e2e/lab.spec.ts'])
  const re = new RegExp(labFilter)
  assert.equal(re.test('e2e/lab.spec.ts'), true)
  assert.equal(re.test('lab.spec.ts'), true)
  assert.equal(re.test('e2e/spatial-lab.spec.ts'), false)
  assert.equal(re.test('e2e/labXspec.ts'), false)
})

test('buildPlaywrightArgs enforces valid groups, shard bounds, and configurable worker concurrency', () => {
  const all = discoverSpecs(process.cwd())
  const args = buildPlaywrightArgs({ group: 'schol-core', shardIndex: 2, shardTotal: 5, specFiles: all })
  assert.ok(args.includes('playwright.remote.config.ts'))
  assert.ok(args.includes('--fully-parallel'))
  assert.ok(args.includes('--workers=1'))
  assert.ok(args.includes('--shard=2/5'))

  const multiWorker = buildPlaywrightArgs({ group: 'site', shardIndex: 1, shardTotal: 2, workers: 4, specFiles: all })
  assert.ok(multiWorker.includes('--workers=4'))
  assert.ok(multiWorker.includes('--shard=1/2'))

  assert.throws(() => buildPlaywrightArgs({ group: 'unknown', shardIndex: 1, shardTotal: 2, specFiles: all }), /Unknown E2E group/)
  assert.throws(() => buildPlaywrightArgs({ group: 'site', shardIndex: 0, shardTotal: 4, specFiles: all }), /Invalid shard/)
  assert.throws(() => buildPlaywrightArgs({ group: 'site', shardIndex: 5, shardTotal: 4, specFiles: all }), /Invalid shard/)
  assert.throws(() => buildPlaywrightArgs({ group: 'site', shardIndex: 1, shardTotal: 2, workers: 0, specFiles: all }), /Invalid workers/)
  assert.throws(() => buildPlaywrightArgs({ group: 'site', shardIndex: 1, shardTotal: 2, workers: 9, specFiles: all }), /Invalid workers/)
  assert.throws(() => buildPlaywrightArgs({ group: 'site', shardIndex: 1, shardTotal: 2, workers: Number.NaN, specFiles: all }), /Invalid workers/)
})
