# Verification

## Quantitative claims → tests

Model tests: `lib/lab/spatial/models/hopf-fibration.test.ts` (M). Lesson tests: `lib/lab/spatial/lessons/hopf-fibration.test.ts` (L).

| Claim in essay | Value | Test |
| --- | --- | --- |
| h is phase-invariant and lands on the unit sphere at (ϑ, ϕ) | residual below 1e-12 | M "sends every point of a fibre…", "is constant along the circle action" |
| North pole fibre = unit circle, south pole fibre = vertical axis | exact | M "puts the poles where the conventions say" |
| Torus radii R = sec(ϑ/2), r = tan(ϑ/2), R² − r² = 1 | identity | M "reproduces Villarceau…", fibres on torus in "each fibre is planar…" |
| Tori nested, each enclosing the last | strict | M "nests the tori" |
| Fibre circle centre, radius, normal (eq 4); tilt ϑ/2 = asin(r/R) | 1e-9 | M "each fibre is planar and equidistant…", "reproduces Villarceau" |
| Equator: R 1.414, r 1, tilt 45°, centre 1 from axis | 1.414 / 1.000 | M "gives the quoted radii", L "reports the worked numbers on entry" |
| B cuts A's plane at 0.414 and −2.414; disc covers −0.414 to 2.414; crossing 0.586 from centre | √2−1, √2+1, 2−√2, 2+√2 | M "works the default pair in digits" |
| One crossing for 400 random pairs, positive | count 1, sign +1 | M "agrees with the second algorithm" |
| Near the pole (latitude 60°): R 1.035, r 0.268 | | M "gives the quoted radii", L readouts |
| Latitude 40° (preset): 1.103 and 0.466 | | M, L |
| Default pair: 8 points → 1.0002, 16 points within 1e-6 | | M "converges geometrically…" |
| 150 random pairs ≥ 20° apart, 128 points, error below 0.0002 | worst 9.3e-5 | M "rounds to +1 for 150 random pairs" |
| 30° pair: 0.595 at 8 points, within 1e-9 at 128; the plate prints "Sum at 8 points: +0.5952" | | M "converges geometrically…", L "renders a plate whose title…" |
| Fibres a constant distance apart = half base angle | brute force | M "keeps two fibres a constant distance apart" |
| Two parallels of one torus: Gauss integral 0 | below 1e-12 | M "gives 0 for two parallels" |
| ∮A = 2π cos²(ϑ/2), −2π sin²(ϑ/2); difference 2π; −π on equator; minus half the cap's solid angle | 1e-6 | M "has holonomy…" |
| Sign +1 with stated conventions; mirror gives −1 | | M "gives +1 for the unit circle and the upward axis", "flips sign in a mirror" |
| Lab draws through a proper rotation | det > 0 | L "maps model space to the world by a proper rotation" |
| Clip at 3.21 radii | 2.95 / 0.92 = 3.207 | L "clips long fibres to the ball" (CLIP_RADIUS, WORLD_SCALE constants) |
| 128-point sum within 1e-4 of +1 over all controls and timeline | | M "keeps the 128-point sum within 1e-4" |

## Commands and results

- `npx vitest run lib/lab/spatial/models/hopf-fibration.test.ts lib/lab/spatial/lessons/hopf-fibration.test.ts` → 2 files, 30 tests passed (re-run by the reviewer after the review edits: 30 passed).
- `npx eslint` on the five source files → exit 0.
- `npx tsc --noEmit -p .` filtered on hopf-fibration → no type errors in my files.
- `node scripts/lint-prose.mjs --files … --ci` → exit 0, no hard findings (warnings only: long sentences, two long paragraphs).
- `node scripts/check-diagram-coverage.mjs …/diagram-plan.json` → exit 0, 3 sections with diagrams.
- `node --import tsx scripts/render-graduate-studies.mts --check hopf-fibration` → exit 0.

## Previews inspected (work/hopf-fibration/preview)

Entry frame from perspective, front and top; all three stills; extra frames for Two nested tori, Near the pole, B at the core circle, B at latitude −54° and B as the axis. Subject centred; amber disc faces the default camera after a fixed 130° turn about the vertical; the cyan crossing bead is visible on the disc; inset base sphere sits lower left clear of the torus. Plate: fixed two label collisions (south pole label against the 180° tick, over-long panel caption). The nested-tori frame is busy but the two highlighted fibres stay legible.

## Not verified

- Nothing was run in a browser: WebGL framing at `cameraDistance` 8.6 is inferred from the SVG fallback (63 px per unit), not seen.
- Hopf's and Ricca–Nipoti's paper bodies were not read; the claims resting on them were checked against Hilton's obituary of Hopf and the Crossref abstract (see sources.md and review.md). Hatcher's unverified section specifics were removed.
- Incident: the contract's plain render command `render-graduate-studies.mts <slug>` drops its first positional argument when `--preview` is absent (`i !== previewAt + 1` with previewAt = −1), so one run of mine rendered ALL slugs and rewrote the stills of intermediate-axis, ewald-sphere and morse-torus from their current lessons before failing on a missing lesson. My own stills were written by the `--preview` form.
