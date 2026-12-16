import { spawnSync } from 'node:child_process'
import { it, expect } from 'vitest'
import { localTimeout } from '@/scripts/tests/local-timeout.mjs'

// The scan now verifies 155 works/1395 assets; retain a finite bound with CPU headroom.
it('gates imported art integrity, safe SVG and bounded thumbnails through the owned CLI regressions', () => {
  const run = spawnSync(process.execPath, ['--test', 'scripts/tests/import-grounded-artwork.test.mjs'], { encoding: 'utf8', timeout: localTimeout(60_000) })
  expect(run.error).toBeUndefined()
  expect(run.status, run.stdout + run.stderr).toBe(0)
  expect(run.stdout).toMatch(/(?:pass|passed) 24/)
}, localTimeout(65_000))
