# 0015 — Tailwind automatic scanning outgrew the build deadline

**Executive summary.** Tailwind v4's automatic source detection scans every
non-ignored plain-text file in the repository, not just files that author UI.
As generated study payloads, benchmark data, prose, SVGs and the code graph
grew, cold macOS builds spent minutes scanning tens of megabytes of non-source
text and Turbopack's PostCSS worker missed its IPC deadline. The stylesheet now
disables automatic detection and names the UI-bearing TypeScript, TSX and MDX
roots explicitly.

## Timeline

- **2026-05-30** (`a56b6ec`) — the Tailwind v4 migration used bare
  `@import "tailwindcss"`, enabling automatic repository-wide source detection.
- **2026-12-04** (`7cf90fb`) — the release payload added a large generated
  study/AI-indexing corpus to an already large repository scan.
- **2026-12-05** — two cold local production builds failed in
  `app/globals.css` with `timeout while receiving message from process`; a
  direct PostCSS run with explicit sources completed in about 18 seconds.

## Root cause

Tailwind intentionally treats source files as plain text and scans everything
not ignored. That default is safe in small applications but scales with every
artifact in the repository, including files that cannot author site UI:
generated Markdown siblings, benchmark result JSON, transcript JSON, SVG
diagrams, the committed code graph and vendored book material. The scan cost
was therefore coupled to corpus growth rather than UI growth. Because the work
happened inside a PostCSS child process, the visible error was an IPC deadline
far removed from the scanning decision.

## Guardrails

- `app/globals.css` — uses `@import "tailwindcss" source(none)` and explicit
  `@source` globs for `app`, `components`, `content` and `lib` TypeScript,
  TSX and MDX files.
- `task build` — the production export now completes from a cold `.next/` and
  remains part of the pre-push and remote-release gates.
- `e2e/transcript-slides.spec.ts` and `e2e/spatial-science.spec.ts` — targeted
  browser coverage passed against the export produced with the scoped scan.
- Known gap: there is no machine-independent budget assertion for CSS source
  scanning, and an omitted future source root would drop utilities rather than
  fail the compile. Review visual/browser output when adding a new UI-bearing
  root outside the declared globs.
