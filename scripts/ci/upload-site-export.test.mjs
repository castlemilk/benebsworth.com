import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCliArgs, uploadAllExportParts, uploadPartWithRetry } from './upload-site-export.mjs'

test('uploadPartWithRetry accepts artifacts that finalized after an HTTP timeout', async () => {
  const calls = []
  const client = {
    async uploadArtifact(name) {
      calls.push(['upload', name])
      throw new Error('Failed to FinalizeArtifact: ETIMEDOUT')
    },
    async getArtifact(name) {
      calls.push(['get', name])
      return { artifact: { id: 42, name, size: 1234 } }
    },
  }
  const result = await uploadPartWithRetry(client, {
    baseName: 'site-export-part-a1-99',
    filePath: '/tmp/part-a1.tar.zst',
    rootDirectory: '/tmp',
    retentionDays: 1,
    verifyDelayMs: 0,
  })
  assert.equal(result.name, 'site-export-part-a1-99')
  assert.equal(result.id, 42)
  assert.equal(result.verifiedAfterTimeout, true)
  assert.deepEqual(calls, [
    ['upload', 'site-export-part-a1-99'],
    ['get', 'site-export-part-a1-99'],
  ])
})

test('uploadPartWithRetry rotates to -r2/-r3 names when unfinalized and fails closed after exhaustion', async () => {
  const uploadedNames = []
  const client = {
    async uploadArtifact(name) {
      uploadedNames.push(name)
      if (name.endsWith('-r2')) return { id: 7, size: 900 }
      throw new Error('transient network reset')
    },
    async getArtifact() {
      throw new Error('Artifact not found')
    },
  }
  const result = await uploadPartWithRetry(client, {
    baseName: 'site-export-part-b1-99',
    filePath: '/tmp/part-b1.tar.zst',
    rootDirectory: '/tmp',
    retentionDays: 7,
    verifyDelayMs: 0,
  })
  assert.equal(result.name, 'site-export-part-b1-99-r2')
  assert.equal(result.attempt, 2)
  assert.deepEqual(uploadedNames, ['site-export-part-b1-99', 'site-export-part-b1-99-r2'])

  const alwaysFail = {
    async uploadArtifact() {
      throw new Error('boom')
    },
    async getArtifact() {
      throw new Error('missing')
    },
  }
  await assert.rejects(
    uploadPartWithRetry(alwaysFail, {
      baseName: 'site-export-part-c1-99',
      filePath: '/tmp/part-c1.tar.zst',
      rootDirectory: '/tmp',
      retentionDays: 1,
      verifyDelayMs: 0,
    }),
    /Failed to upload site-export-part-c1-99 after 3 attempts/,
  )
})

test('uploadAllExportParts uploads parts concurrently with bounded concurrency and compressionLevel 0', async () => {
  let inFlight = 0
  let maxInFlight = 0
  const seenOptions = []
  const client = {
    async uploadArtifact(name, files, rootDir, options) {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      seenOptions.push({ name, files, rootDir, options })
      await new Promise((r) => setTimeout(r, 15))
      inFlight--
      return { id: seenOptions.length, size: 100 }
    },
    async getArtifact() {
      throw new Error('not needed')
    },
  }
  const parts = ['part-a1', 'part-a2', 'part-b1', 'part-b2', 'part-c1', 'part-c2']
  const results = await uploadAllExportParts(client, {
    stagingDir: '/tmp/stage',
    runId: '12345',
    retentionDays: 1,
    concurrency: 3,
    partNames: parts,
    verifyDelayMs: 0,
  })
  assert.equal(results.length, 6)
  assert.ok(maxInFlight > 1 && maxInFlight <= 3, `expected bounded concurrency 2..3, got ${maxInFlight}`)
  for (const call of seenOptions) {
    assert.equal(call.options.compressionLevel, 0)
    assert.equal(call.options.retentionDays, 1)
  }
})

test('parseCliArgs supports --skip-pack and custom staging dir', () => {
  const parsed = parseCliArgs([
    '--run-id',
    '777',
    '--retention-days',
    '3',
    '--concurrency',
    '4',
    '--staging-dir',
    '.next/site-export-stage',
    '--skip-pack',
  ])
  assert.equal(parsed.runId, '777')
  assert.equal(parsed.retentionDays, 3)
  assert.equal(parsed.concurrency, 4)
  assert.equal(parsed.skipPack, true)
  assert.ok(parsed.stagingDir.endsWith('.next/site-export-stage'))
})
