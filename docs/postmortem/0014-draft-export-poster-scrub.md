# 0014 — The draft scrub deleted reusable poster assets

**Executive summary.** Draft blog routes must not be emitted, but `public/` is
copied verbatim into the static export, so draft asset directories also appear
under `out/blog/<draft>/`. The export scrubber removed each whole directory.
Spatial Lab cards deliberately reuse some of those editorial hero images as
posters, so the scrubber passed its draft-route invariant while breaking an
unrelated public surface. It now removes only generated draft Markdown and
keeps static assets, while still failing closed on draft HTML or unsafe paths.

## Timeline

- **2026-11-10** (`a0b0aa8`) — export sanitisation was added to keep draft
  routes and generated draft text out of production.
- **2026-12-04** (`7cf90fb`) — the spatial-science essays entered the release
  as drafts, while existing Lab cards referenced their hero images as posters.
- **2026-12-05** — production publish run `47459690885` failed the spatial
  poster browser test because the exported poster files had been deleted.

## Root cause

The scrubber treated a directory name as a content classification. In this
export layout, `out/blog/<slug>/` means two different things at once: a draft
route when it contains HTML or generated Markdown, and a static asset namespace
because `public/blog/<slug>/` is copied verbatim. Deleting the whole namespace
enforced the first meaning by destroying the second. The preflight test covered
draft removal but modeled the directory as disposable, so it encoded the same
mistaken assumption.

## Guardrails

- `scripts/check-blog-assets.mjs` — `sanitizeDraftExport` removes generated
  `index.md` files only, preserves reusable static assets, and still refuses
  deletion when draft HTML, symlinks, invalid metadata, or missing build output
  are present.
- `scripts/check-blog-assets.test.mjs` —
  `'sanitisation removes stale export Markdown while preserving reusable draft assets'`
  pins the split.
- `e2e/spatial-science.spec.ts` —
  `'all spatial labs appear in their category with loaded posters'` verifies
  the real exported poster bytes in the remote gate.
- Known gap: non-Markdown textual assets inside a draft namespace are still
  treated as reusable static assets. If drafts begin carrying text data files,
  the scrubber needs an explicit media allowlist or reference graph.
