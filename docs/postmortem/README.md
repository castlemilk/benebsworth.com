# Postmortems

A postmortem is written when a bug reached a place it should not have: it
survived the checks that existed, cost real time or real money to rediscover,
and would cost the same again next time. The point is not the incident. The
point is the guardrail the incident bought.

## When to write one

All three, or don't bother:

- **Subtle** — the code looked correct. A reviewer reading the diff would have
  approved it. If a linter or a typechecker would have caught it, fix the tool
  instead.
- **Systemic** — the mechanism generalises. One provider was miswired, but the
  wiring shape means the *next* provider will be miswired too.
- **Costly to rediscover** — the symptom is far from the cause, or the failure
  is silent, or reproducing it means spending money or waiting out a long run.

A crash with a stack trace pointing at its own cause is not a postmortem. A
sweep that writes correct results and then never exits is.

## Rules

- **Every postmortem ends in guardrails, and every guardrail is real.** Cite the
  test name, the file, the commit, the skill section. Verify each one exists
  before writing it down — a postmortem citing a phantom test is worse than no
  postmortem, because it retires a worry that is still live. Where the class is
  still unguarded, say so in the same list.
- **Mechanism, not blame.** "The inner timer defaults independently of the outer
  one" is a root cause. "The timeout was not passed" is a symptom.
- **Dates come from git.** `git log --format='%h %ad %s' --date=short`,
  `git log -S <symbol>`. Where the history genuinely does not record when
  something was first observed, write "date unrecovered" rather than inventing
  one.
- **Short.** Sixty-odd lines. A reader gets the executive summary in thirty
  seconds and stops there unless they need the mechanism. If it needs more than
  a screen of root cause, the mechanism is not understood yet — but never cut a
  verified guardrail to hit the number.

## Template

```markdown
# NNNN — Short name

**Executive summary.** Two or three sentences. What broke, what it cost, what
now prevents it. A reader who stops here should be able to recognise the class.

## Timeline

- **YYYY-MM-DD** (`sha`) — what happened.

## Root cause

The mechanism. Why the code was wrong in a way that reading it did not reveal.

## Guardrails

- `path/to/file.ts` — what it now does.
- `some.test.ts` — `'exact test name'`.
- Known gap: what is still unguarded.
```

## Index

| # | Incident | Class |
|---|---|---|
| [0001](0001-sweep-hang.md) | Sweeps wrote every result, then never exited | Un-owned live handle keeps the event loop alive |
| [0002](0002-timeout-config-miswire.md) | A 25-minute cap silently ran at 10 | Two timers, one name; per-provider opt-in with a silent default |
| [0003](0003-bearer-blip-misclassification.md) | A transient pool blip read as a revoked key | Classification keyed on a message's wording, not its distribution |
| [0004](0004-results-json-race.md) | A long sweep's startup snapshot clobbered newer writes | Whole-file write from a stale in-memory baseline |
| [0005](0005-cli-permission-handoff.md) | CLI permission prompts became benchmark artifacts | Successful process exit did not prove file delivery |
| [0006](0006-python-probe-imports.md) | Python probe shims rejected working modules | Import and network shims changed standard-library behavior |
| [0007](0007-html-webgl-observation.md) | Complete documents and visible animation disappeared | Cleanup and capture observed a different artifact from the browser |
| [0008](0008-browser-callback-loader.md) | Working racers failed every telemetry check | The CLI transform captured a helper absent from the browser |
| [0009](0009-theme-context-stuck-skeleton.md) | Blog posts stayed on the loading skeleton when JavaScript lagged the HTML | A root context changed while Suspense boundaries were still hydrating |
| [0010](0010-redesign-never-reached-production.md) | The folio redesign looked "wiped" from production | Two publishing paths, and production could move sideways off master |
| [0011](0011-ci-build-dropped-public-config.md) | Hike photos vanished when production moved to a CI build | Public client config silently defaulted to unconfigured in a clean build |
| [0012](0012-reviewer-section-labels.md) | Reviewer findings were lost to invented section labels | Exact-string validation discarded resolvable ownership evidence |
| [0013](0013-lazy-transcript-control.md) | Lazy transcripts could never be opened | Data availability depended on the control hidden behind that data |
| [0014](0014-draft-export-poster-scrub.md) | Draft sanitisation deleted reusable posters | One path represented both a route and a static asset namespace |
| [0015](0015-tailwind-autoscan-deadline.md) | Cold CSS compilation missed its worker deadline | Repository-wide text scanning coupled build cost to corpus growth |
