#!/usr/bin/env bash
set -euo pipefail
# Copy the frozen legacy Gatsby archive into out/archive.
#
# The legacy Gatsby source and Firebase contact function are dormant archival
# material, not active applications. Their npm manifests are quarantined as
# *.archived because the Gatsby v2 / Node 8 dependency chains carry hundreds of
# known vulnerabilities and cannot be modernised without a real migration.
# Do not restore those manifests merely to rebuild: the checked-in legacy/public
# output is the frozen archive artifact. If the archive ever needs regeneration,
# treat it as a migration project in an isolated disposable toolchain.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/legacy"

if [ ! -f public/index.html ]; then
  echo "legacy/public/index.html is missing; the frozen archive artifact is unavailable" >&2
  exit 1
fi

mkdir -p "$ROOT/out/archive"
cp -R public/* "$ROOT/out/archive/"
echo "frozen archive copied into out/archive"
