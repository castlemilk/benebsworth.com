#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${EXPECTED_SHA:?set EXPECTED_SHA}"
: "${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN in the authorized release environment}"
: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID in the authorized release environment}"
[[ "${PUBLISH_CONFIRMATION:-}" == 'publish-benebsworth.com' ]] || { echo 'Explicit production confirmation is required' >&2; exit 1; }
[[ "${GITHUB_REF:-}" == 'refs/heads/master' && ( "${GITHUB_EVENT_NAME:-}" == 'push' || "${GITHUB_EVENT_NAME:-}" == 'workflow_dispatch' ) ]] || { echo 'Use the release workflow on master (push or workflow_dispatch)' >&2; exit 1; }

# Single-pass cryptographic verification, analytics check, route preservation
# preflight, forward-only master check, and remote master tip check.
prepare_json="$(node scripts/site-release.mjs prepare-publish "$EXPECTED_SHA" "${ARTICLE_PATH:-}" "${PROSE_BASE:-}")"
printf '%s\n' "$prepare_json"
ARTICLE_PATH="$(printf '%s' "$prepare_json" | node -e "const d = JSON.parse(require('node:fs').readFileSync(0, 'utf8')); process.stdout.write(d.articlePath)")"

WRANGLER_BIN="${WRANGLER_BIN:-}"
if [[ -z "$WRANGLER_BIN" ]]; then
  if [[ -x node_modules/.bin/wrangler ]]; then
    WRANGLER_BIN="node_modules/.bin/wrangler"
  elif command -v wrangler >/dev/null 2>&1; then
    WRANGLER_BIN="$(command -v wrangler)"
  else
    echo 'wrangler binary not found (run npm ci or setup-wrangler-safe)' >&2
    exit 1
  fi
fi

# Existing Pages project and production branch; no infrastructure mutations.
# Explicit SHA/clean metadata replaces the legacy script's commit-dirty=true.
"$WRANGLER_BIN" pages deploy out --project-name=benebsworth --branch=master --commit-hash="$EXPECTED_SHA" --commit-dirty=false
rm -rf .wrangler
node scripts/site-release.mjs verify-live "$EXPECTED_SHA" "$ARTICLE_PATH"
