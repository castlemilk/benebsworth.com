# 0012 — Reviewer findings were lost to invented section labels

**Executive summary.** The study-engine reviewer often identified a real defect
but labeled it with a paraphrased section id or the figure id rather than the
exact section id. The chapter writer treated any mismatch as an unknown section
and aborted the run after model spend, even when ownership was unambiguous. The
writer now remaps exact figure ownership and strong unambiguous token overlap,
with regression tests for both paths, and still fails closed when ownership is
unclear.

## Timeline

- **Date unrecovered** — during the vol3/08 Sandboxes generation, reviewer findings
  labeled with hallucinated section or figure ids repeatedly aborted otherwise
  usable runs. The underlying defect was real, but the routing key was not one
  of the supplied section ids. Fixed in the uncommitted working tree after the
  final accepted generation.

## Root cause

The reviewer is instructed to return exact ids, but exact-string validation was
the only ownership mechanism. That conflated two different failures: a reviewer
inventing an unlocatable finding, which must block the run, and a reviewer
using an imperfect but resolvable label for a finding whose ownership was
already constrained by the chapter structure. Figure ids are unique and each
belongs to one planned section, so an exact figure-id label carries ownership
information. Hyphenated section labels also carry partial evidence when enough
content tokens overlap one and only one valid section.

The failure looked like prompt noncompliance, but the writer had no recovery
path. Each abort discarded a long generation and forced another paid rewrite.

## Guardrails

- `scripts/study-engine/chapter-write.mjs` — exact figure ids now resolve to
  the section that owns the figure; hallucinated section labels remap only when
  hyphen-token overlap covers at least half the best candidate and is strictly
  unambiguous. Otherwise the writer still throws `Unknown reviewed section`.
- `scripts/study-engine/chapter-write.test.mjs` — `'remaps a reviewer finding
  whose section label is a strong unambiguous token overlap'`.
- `scripts/study-engine/chapter-write.test.mjs` — `'remaps a reviewer finding
  labeled with a figure id to the section owning that figure'`.
- Known gap: token-overlap routing is heuristic by design. Ambiguous or weak
  labels still cost a generation run rather than asking the reviewer to correct
  only its routing keys.
