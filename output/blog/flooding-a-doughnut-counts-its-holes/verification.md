# Verification

Tests: `lib/lab/spatial/models/morse-torus.test.ts` (M) and `lib/lab/spatial/lessons/morse-torus.test.ts` (L).

## Quantitative claims in the essay

| Claim | Value | Asserted by |
|---|---|---|
| Critical heights, any tilt | ±R sin α ± r | M "puts the critical heights at ±sin α ± ρ"; M "agrees with critical points found numerically" (Newton on finite differences, no closed form) |
| Heights at 60°, r/R 0.4 | −1.266, −0.466, +0.466, +1.266 | M same test; L readout test |
| Heights at 2° | −0.435, −0.365, +0.365, +0.435 | M (to 4 d.p.), L readout test |
| Heights upright | ±0.6, ±1.4 | M "reproduces Milnor's upright torus" |
| Indices 0, 1, 1, 2; saddles on the K < 0 half | | M numerical Hessian classification; M curvature signs |
| Hessian determinant = K at a critical point | | M "agrees with critical points found numerically" (determinant / metric vs K) |
| K formula; K = +1.786 and −4.167 /R² at r/R 0.4 | | M finite-difference curvature test |
| (1/2π)∫|K| dA = 4; ∫K dA = 0 | | M quadrature test |
| Stage table: Betti numbers, χ, loops | (1,0,0) +1 1; (1,1,0) 0 2; (1,2,0) −1 1; (1,2,1) 0 0 | M wet-mesh test over 7 tilts × 3 ratios; M GF(2) boundary-rank homology (independent of union-find); M marching-triangle loop counts |
| Water levels at the stops, 60° | −0.866, 0, +0.866 | L readout test (exact strings) |
| Mesh counts 123 − 325 + 203, 578 − 1680 + 1102, 1031 − 3051 + 2019, 1152 − 3456 + 2304 | | L readout test; M "counts a vertex at the water level as wet" (review: the earlier 122 and 1029 were decided by the last bit of a sine, see review.md) |
| Upright middle count 600 − 1752 + 1152 | | L readout test |
| 2° Bowl count 59 − 128 + 70 = +1 | | L readout test |
| Flat Bowl count 48 − 48 + 0 = 0; flat circles at ±r | | L readout test; M Morse-Bott test |
| Morse count 1 − 2 + 1 = 0; Morse-Bott (1+t) + t(1+t) | | M "perfect Morse function"; M "treats the flat torus as Morse-Bott" |
| Pair separation 2R sin 2° = 0.070 R | 0.0698 | M "splits each critical circle" |
| Tails 2r, loop height 2(R sin α − r) | | M same test |
| Saddle swap at sin α = r/R: 23.6° for 0.4, 30° for 0.5 | 23.578°, 30° | M Villarceau test |
| Shorelines round the tube above the swap, round the axis below | | M winding test (24° vs 23°) |
| Villarceau circles of radius R, crossing at the saddles | | M Villarceau test (implicit-equation residual, saddle distances, meshed shoreline) |
| Reeb graph: one loop, none at the swap, no tails flat | | M Reeb graph test |
| Timeline knots 10, 35, 65, 90% | | M timeline test |
| Mesh disagreement at most 0.005 R from a critical height | measured worst 0.0045 R over all 91 × 9 slider states (scratch `band.mts`); bound ρ(1 − cos 7.5°) | M band test (sampled states, asserts below 0.006) |

## Commands and results (run from SITE, 2026-12-02)

- `npx vitest run lib/lab/spatial/models/morse-torus.test.ts lib/lab/spatial/lessons/morse-torus.test.ts`: 2 files, 37 tests, all pass (35 from the author, 2 added in review).
- `npx eslint` on the five code files: exit 0, no findings.
- `npx tsc --noEmit -p . | grep morse-torus`: no type errors in my files.
- `node scripts/lint-prose.mjs --files … --ci`: exit 0, 0 hard findings (warnings only: long sentences, three semicolons in frontmatter and alt text, a few passives).
- `node scripts/check-diagram-coverage.mjs …/diagram-plan.json`: exit 0, 3 sections with diagrams.
- `node --import tsx scripts/render-graduate-studies.mts morse-torus` then `--check morse-torus`: exit 0, 3 stills.
- Both MDX files compile with `@mdx-js/mdx` + remark-math + remark-gfm in a scratch script (no site build was run). Prose count about 1,960 words including callouts; no em or en dashes.

## Previews inspected (work/morse-torus/preview and shots)

- Entry perspective, front and top: torus centred, inside the frame, wet half clearly bluer than the dry half, two white shoreline loops, all four dots visible in perspective. From the front the upper saddle is behind the tube, as intended.
- Plates `reeb-tilted` and `reeb-flat`: no label collisions or clipping; the five-row panel fits; level marker and crossing dots readable.
- Extra states rendered with a scratch script: Bowl, One hole left to close, Upright, Tilted 30°, 2°, flat, flat at Bowl, and the tie (ratio 0.5, tilt 30°) from the top, where the shoreline is the two crossing circles.

## Not verified, or verified only outside the test suite

- The live WebGL scene was not opened (no browser allowed). Stills use the SVG fallback, which clamps surface opacity, so wet/dry contrast in WebGL may differ.
- The Morse-Smale statement (upright torus has saddle-to-saddle descent paths; a tilt removes them) is now asserted by M "is not Morse–Smale upright, and sends the upper saddle to the minimum once tilted" (RK4 steepest descent in the induced metric at 90°, 89°, 60°, 30°, 10°), added in review.
- e2e steps are sequential and assume presets keep the timeline position, which is what `workbench.tsx` does when a lesson has stops.
- Citation caveats are listed in `sources.md` and `review.md` (Reeb 1946 confirmed in secondary sources only; AMS bookstore page for Matsumoto returns 403 to a fetch but is indexed at that URL; no page ranges or Milnor section numbers are quoted in the essay).
- No hero image was generated. `hero.webp` in the content folder is not mine.
