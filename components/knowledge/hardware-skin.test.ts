import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'

it('carries the current hardware styles for the parts the console uses', () => {
  expect(() => execFileSync('node', ['scripts/trim-hardware-skin.mjs', '--check'], { stdio: 'pipe' })).not.toThrow()
})
