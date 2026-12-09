import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = new URL('..', import.meta.url).pathname

test('Task does not load dotenv files globally', () => {
  const taskfile = readFileSync(join(root, 'Taskfile.yml'), 'utf8')
  assert.equal(/^dotenv:/m.test(taskfile), false)
  assert.match(taskfile, /--summary.*prints loaded environment values/s)
})

test('.env and legacy .env.secrets are ignored', () => {
  const gitignore = readFileSync(join(root, '.gitignore'), 'utf8')
  assert.match(gitignore, /^\.env$/m)
  assert.match(gitignore, /^\.env\.secrets$/m)
})

test('load-env sources only .env without printing values', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'bene-env-'))
  try {
    mkdirSync(join(fixture, 'scripts'))
    writeFileSync(join(fixture, '.env'), 'BENE_TEST_PUBLIC=public\nBENE_TEST_SECRET=secret\nBENE_TEST_OVERRIDDEN=public\n')
    writeFileSync(join(fixture, '.env.secrets'), 'BENE_TEST_SECRET=legacy\nBENE_TEST_OVERRIDDEN=legacy\n')
    const script = `. '${join(root, 'scripts/load-env.sh')}' && printf '%s,%s,%s' "$BENE_TEST_PUBLIC" "$BENE_TEST_SECRET" "$BENE_TEST_OVERRIDDEN"`
    const result = spawnSync('bash', ['-c', script], {
      env: { ...process.env, BENE_ENV_ROOT: fixture },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout, 'public,secret,public')
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
})

test('credential-using task entry points load env explicitly', () => {
  const files = ['taskfiles/deploy.yml', 'taskfiles/benchmark.yml', 'taskfiles/infra.yml', 'Taskfile.yml']
    .map((file) => [file, readFileSync(join(root, file), 'utf8')])
  for (const [file, text] of files) {
    assert.equal(/requires:\s*\n\s*vars: \[[^\]]*(CLOUDFLARE_API_TOKEN|DNSSIMPLE_TOKEN)/s.test(text), false, `${file} must not require secrets before commands can load them`)
  }
  const benchmark = readFileSync(join(root, 'taskfiles/benchmark.yml'), 'utf8')
  const runLines = benchmark.split('\n').filter((entry) => entry.includes('load-env.sh') && entry.includes('scripts/run-benchmark.mjs'))
  assert.equal(runLines.length, 2, 'profile and bare benchmark runs should both load env')
  for (const command of ['scripts/prompt-probe.mjs', 'scripts/sweep-recovery.mjs']) {
    const line = benchmark.split('\n').find((entry) => entry.includes(command) && entry.trim().startsWith('-'))
    assert.ok(line?.includes('load-env.sh'), `${command} should run through load-env.sh`)
  }
})
