import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { localTimeout } from './scripts/tests/local-timeout.mjs'

export default defineConfig({
  plugins: [react()],
  // Mirror the tsconfig `@/*` path alias so tests can import via `@/...`
  // (e.g. the lab registry pulls in effect modules through `@/components/...`).
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  // Default to 'node': all planned unit tests are pure-logic / fs-based and need
  // no DOM. (jsdom fails to start workers under vitest 4 due to the
  // @asamuzakjp/css-color ESM/CJS conflict.) DOM-needing tests can opt in
  // per-file with `// @vitest-environment jsdom`.
  test: {
    environment: 'node',
    // Let jsdom install its own per-window storage when Node also exposes localStorage.
    execArgv: process.allowedNodeEnvironmentFlags.has('--no-experimental-webstorage')
      ? ['--no-experimental-webstorage']
      : [],
    // Schol ships TypeScript with a CSS side effect. Transform it just like the app.
    server: { deps: { inline: ['@schol/viewer'] } },
    // Bound file-level contention: integrity suites each scan thousands of assets.
    maxWorkers: 1,
    testTimeout: localTimeout(5_000),
    hookTimeout: localTimeout(10_000),
    globals: true,
    // Only run app unit tests. Exclude legacy Gatsby tests and Playwright e2e
    // specs (the latter import @playwright/test and are run via `npm run e2e`).
    include: ['{components,lib,app,integrations}/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'legacy', 'e2e', 'out', '.next'],
  },
})
