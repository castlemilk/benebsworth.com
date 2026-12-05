# 0013 — The lazy transcript hid its own activation control

**Executive summary.** The study-audio perf change moved transcript JSON out of
the page payload and loaded it only after playback or transcript-panel intent.
The transcript button was still rendered only when transcript segments were
already present, so a lazy transcript had no control that could start its own
fetch. The production browser gate caught it only after the build and most of
the remote e2e suite had already run. The control now keys off the declared
`transcriptSrc`, and a regression test exercises the lazy path.

## Timeline

- **2026-11-17** (`69991f7`) — `AudioOverview` gained `transcriptSrc` while
  inline transcript segments remained the normal path.
- **2026-12-04** (`7cf90fb`) — the study payload overhaul made chapter
  transcripts lazy to keep aligned-word JSON out of the initial page payload.
- **2026-12-05** — production publish run `47459690885` failed the transcript
  and narration-figure browser tests: `Show transcript` never appeared.

## Root cause

Availability was derived from loaded data rather than declared input. With no
inline segments, the fetch waited for `open || playing`; opening required the
transcript button; the button waited for segments; and segments only arrived
through the fetch. Playing was technically another activation path, but the
tests and readers correctly expected the visible transcript control. The unit
suite only constructed players with inline segments, so the circular dependency
was invisible until the full static export reached browser tests.

## Guardrails

- `components/mdx/audio-overview.tsx` — renders the control when a
  `transcriptSrc` exists, even before segments load, and hides the segment
  count until the count is real.
- `components/mdx/audio-overview.test.tsx` —
  `'shows the transcript control before a lazy transcript arrives'` clicks the
  control with no inline segments and verifies the fetch and loaded transcript.
- `e2e/transcript-slides.spec.ts` and `e2e/study-figure-explorers.spec.ts` —
  exercise the lazy path against the exact static export in the remote gate.
- Known gap: a missing or malformed transcript fetch still fails silently in
  the UI; there is no user-visible error state or automated 404-path assertion.
