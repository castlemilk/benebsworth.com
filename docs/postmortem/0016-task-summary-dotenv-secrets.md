# 0016 — Task summaries turned dotenv documentation into credential disclosure

**Executive summary.** The repository used Task's global `dotenv: ['.env']` so
deploy, benchmark and infrastructure commands could see local credentials.
Task `--summary` prints loaded environment values as part of its documentation
output. Asking for routine task documentation therefore printed real API tokens
into the terminal transcript. The global dotenv hook is now removed; commands
that genuinely need local configuration source a small explicit loader inside
their own shell.

## Timeline

- **Before 2026-12-05** — `Taskfile.yml` loaded `.env` globally through Task's
  `dotenv:` feature.
- **2026-12-05** — a `task <name> --summary` documentation read printed the
  loaded credential environment into the agent transcript. The values were
  redacted locally afterwards, but redaction is not rotation and cannot undo
  the original disclosure.
- **2026-12-05** — the global dotenv hook was removed and credential-using
  entry points were moved to explicit, non-printing shell loading.

## Root cause

The configuration mechanism optimised for convenience rather than disclosure
surface. Once `.env` was loaded globally, every task inherited credentials,
including tasks that only needed public build configuration or no credentials
at all. Task's documented summary behaviour displays loaded environment values;
marking Task variables secret cannot protect values that arrive as ordinary
environment entries. The leak was therefore structural, not a single careless
print statement.

## Guardrails

- `Taskfile.yml` must not reintroduce global `dotenv:`; a regression test
  asserts its absence.
- `scripts/load-env.sh` is sourced only by commands that need local `.env`
  values. It prints nothing. It deliberately does not walk upward from a
  subdirectory: an unrelated parent `.env` must never shadow the repository's
  file. Infra tasks pass the repository root explicitly.
- Deploy, benchmark, infrastructure and knowledge-reindex entry points load
  credentials inside the command shell rather than through Task templates.
  DNSimple is mapped to `TF_VAR_dnsimple_token` in the shell so the token never
  becomes a Task template value.
- `scripts/task-env.test.mjs` checks the loader, `.gitignore` coverage and the
  credential-using task entry points.
- `.env` is gitignored and `.env.example` documents both public and private
  values without carrying real secrets. The release inventory explicitly allows
  only that documented example file while still rejecting real local env files.
  `.env.secrets` remains gitignored as legacy local residue, but repository
  commands deliberately do not read it; `.env` is the single local source.
- The loader explicitly exports parsed key names because Task's embedded shell
  does not propagate nested-source assignments and `set -a` in the same way as
  native bash. `task doctor` is the live smoke test for that behaviour.

## Residual risk

Task cannot stop a user from pasting a secret into a command or storing one in
an unrelated shell environment. The repository control removes the automatic
disclosure path; exposed values still have to be rotated at their providers.
