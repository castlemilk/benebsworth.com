#!/usr/bin/env node
// Parallel pack + concurrent bounded upload of stamped static export parts.
// Replaces 16 sequential composite upload-artifact steps (~45s) with a single
// Node process that packs in parallel (~1.5s) and uploads concurrently (~6s)
// via the official @actions/artifact SDK, retaining per-part finalize-timeout
// verification and fresh -r2/-r3 retry names.
import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DefaultArtifactClient } from '@actions/artifact'
import { PART_NAMES, packSiteExportAsync } from '../site-export-archive.mjs'

const DEFAULT_CONCURRENCY = 6
const DEFAULT_MAX_ATTEMPTS = 3
const DEFAULT_VERIFY_DELAY_MS = 6_000

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

export async function uploadPartWithRetry(
  client,
  {
    baseName,
    filePath,
    rootDirectory,
    retentionDays,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    verifyDelayMs = DEFAULT_VERIFY_DELAY_MS,
    wait = sleep,
  },
) {
  let lastError
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const artifactName = attempt === 1 ? baseName : `${baseName}-r${attempt}`
    try {
      const response = await client.uploadArtifact(artifactName, [filePath], rootDirectory, {
        compressionLevel: 0,
        retentionDays,
      })
      return { name: artifactName, attempt, id: response.id, size: response.size, digest: response.digest }
    } catch (error) {
      lastError = error
      // Cuttlefish/GHA FinalizeArtifact HTTP timeouts can still succeed server-side.
      // Pause briefly and verify publication before retrying under a fresh name.
      if (verifyDelayMs > 0) await wait(verifyDelayMs)
      try {
        const existing = await client.getArtifact(artifactName)
        if (existing?.artifact?.id) {
          return {
            name: artifactName,
            attempt,
            id: existing.artifact.id,
            size: existing.artifact.size,
            verifiedAfterTimeout: true,
          }
        }
      } catch {
        // Not finalized; proceed to next attempt with fresh -r2/-r3 suffix.
      }
    }
  }
  throw new Error(`Failed to upload ${baseName} after ${maxAttempts} attempts: ${lastError?.message ?? lastError}`)
}

export async function uploadAllExportParts(
  client,
  {
    stagingDir,
    runId,
    retentionDays = 7,
    concurrency = DEFAULT_CONCURRENCY,
    partNames = PART_NAMES,
    verifyDelayMs = DEFAULT_VERIFY_DELAY_MS,
    wait = sleep,
  },
) {
  const results = new Array(partNames.length)
  let cursor = 0
  const worker = async () => {
    while (cursor < partNames.length) {
      const index = cursor++
      const part = partNames[index]
      const filePath = join(stagingDir, `${part}.tar.zst`)
      results[index] = await uploadPartWithRetry(client, {
        baseName: `site-export-${part}-${runId}`,
        filePath,
        rootDirectory: stagingDir,
        retentionDays,
        verifyDelayMs,
        wait,
      })
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, partNames.length) }, worker))
  return results
}

export function parseCliArgs(argv) {
  let runId = process.env.GITHUB_RUN_ID ?? ''
  let retentionDays = 7
  let concurrency = DEFAULT_CONCURRENCY
  let stagingDir = '/tmp/site-export'
  let rehydrateGrounded = true
  let skipPack = false

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--run-id') runId = argv[++i] ?? ''
    else if (arg === '--retention-days') retentionDays = Number(argv[++i])
    else if (arg === '--concurrency') concurrency = Number(argv[++i])
    else if (arg === '--staging-dir') stagingDir = argv[++i] ?? stagingDir
    else if (arg === '--no-rehydrate-grounded') rehydrateGrounded = false
    else if (arg === '--skip-pack') skipPack = true
    else throw new Error(`Unknown option: ${arg}`)
  }
  if (!runId) throw new Error('Missing --run-id (or GITHUB_RUN_ID)')
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 90) {
    throw new Error(`Invalid --retention-days: ${retentionDays}`)
  }
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
    throw new Error(`Invalid --concurrency: ${concurrency}`)
  }
  return { runId, retentionDays, concurrency, stagingDir: resolve(stagingDir), rehydrateGrounded, skipPack }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2))
  const root = process.cwd()
  const t0 = performance.now()
  if (!opts.skipPack) {
    rmSync(opts.stagingDir, { recursive: true, force: true })
  }
  try {
    const packed = opts.skipPack
      ? null
      : await packSiteExportAsync(root, opts.stagingDir, {
          rehydrateGrounded: opts.rehydrateGrounded,
        })
    const packMs = opts.skipPack ? 0 : Math.round(performance.now() - t0)
    const tUpload = performance.now()
    const client = new DefaultArtifactClient()
    const uploaded = await uploadAllExportParts(client, {
      stagingDir: opts.stagingDir,
      runId: opts.runId,
      retentionDays: opts.retentionDays,
      concurrency: opts.concurrency,
    })
    const uploadMs = Math.round(performance.now() - tUpload)
    const totalBytes = packed
      ? Object.values(packed.sizes).reduce((sum, n) => sum + n, 0)
      : uploaded.reduce((sum, entry) => sum + (entry.size ?? 0), 0)
    process.stdout.write(
      JSON.stringify(
        {
          rehydratedFromPublic: packed?.rehydratedFromPublic ?? null,
          packedFiles: packed?.packedFiles ?? null,
          parts: uploaded.length,
          totalBytes,
          packMs,
          uploadMs,
          retries: uploaded.filter((entry) => entry.attempt > 1 || entry.verifiedAfterTimeout).length,
        },
        null,
        2,
      ) + '\n',
    )
  } finally {
    if (!opts.skipPack) {
      rmSync(opts.stagingDir, { recursive: true, force: true })
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
