import { defineConfig } from '@playwright/test'

// An explicit port lets concurrent work avoid reusing an unrelated listener.
const port = Number(process.env.E2E_PORT ?? 4321)

export default defineConfig({
  testDir: './e2e',
  webServer: { command: `npx serve out -l ${port}`, port, reuseExistingServer: !process.env.E2E_PORT },
  // Eight shards can share one CI machine, where a page may take longer than the default 5 s to respond.
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  // On CI, keep a trace and screenshot of every failure so a runner-only
  // failure can be read rather than guessed at (uploaded by site-checks.yml).
  use: {
    baseURL: `http://localhost:${port}`,
    trace: process.env.CI ? 'retain-on-failure' : 'off',
    screenshot: process.env.CI ? 'only-on-failure' : 'off',
  },
})
