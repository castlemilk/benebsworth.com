# Verification: belt-trick

## Quantitative claims → tests

Model tests are in `lib/lab/spatial/models/belt-trick.test.ts` (M), lesson tests in `lib/lab/spatial/lessons/belt-trick.test.ts` (L).

| Claim in the essay | Value | Asserted by |
| --- | --- | --- |
| Two-turn loop leaves the ball at stations | 0.25, 0.75 | M "keeps the parity of a closed loop" |
| Both end frames identity for all s (two turns) | to 1e-12 | M "holds both end frames at the identity" |
| Lift is a circle of radius cos(πs/2); far point −cos πs | 0.707 at s = 0.5, 0.924 at s = 0.25 | M "traces a circle of radius…" (independent circumcentre check) |
| Mid-belt frame at s = 0.5 | 180° about y | M "reads the worked rungs", L readouts |
| Quarter-belt frame at s = 0.5 | R_z(90°)R_x(90°) = cyclic permutation, 120° about the cube diagonal; Lab reads (−0.82, 0.58, 0.00) | M "reads the worked rungs", L readouts |
| Crossings 2 then 0 (two turns), 1 (one turn), parity constant | — | M brute-force sign-change count, parity test |
| Twist N cos³(πs/2) | 2.000, 1.577, 0.707, 0.000 | M "integrates the twist density" (finite-difference quadrature), L readouts |
| Two-turn twist passes through exactly 1 turn | s = 0.416 | M "passes through a whole turn of twist" (added in review) |
| Ungauged strip passes through itself | s from 0.28 to 0.37 at half-width 0.05 | M "is embedded in the drawn gauge…" |
| Drawn strip embedded, half-width 0.05 belt lengths | 0 intersections on 201 values of s | M same test, L "draws a strip narrow enough" |
| Drawn strip keeps clear of itself (second criterion) | centreline points ≥ 0.15 belt lengths apart stay > 0.13 apart (strip width 0.10) | M "keeps far-apart parts of the drawn strip…" (added in review) |
| Buckle at halfway | (0.25, 0, −0.25), 0.354 belt lengths from the clamp | M "carries the buckle…" |
| One turn: lift ends at −cos πs, end frame R_y(−2πs) | w = −0.707 and 90° at s = 0.25, 180° at 0.5, 360° at 1 | M "forces the end frame", L readouts and plate title |
| Interference period 4π | I(α) = ½(1 + cos α/2) | M "has period 4π" |
| Measured period | 716.8 ± 3.8°, within 1σ of 720° | M "agrees with the measured period" (constant from Rauch et al. 1978) |
| Field integral for 4π at 2,200 m/s | 0.151 mT m (15 mT over 1 cm) | M "needs 0.151 mT m" |

## Commands run (2026-12-02)

- `npx vitest run lib/lab/spatial/models/belt-trick.test.ts lib/lab/spatial/lessons/belt-trick.test.ts` → 2 files, 33 tests passed (31 by the author, 2 added in review).
- `npx eslint` on the five source files → exit 0.
- `npx tsc --noEmit -p . | grep belt-trick` → no type errors in my files.
- `node scripts/lint-prose.mjs --files … --ci` → exit 0, 0 hard findings (37 style warnings on the essay, 0 on the explainer).
- `node scripts/check-diagram-coverage.mjs …/diagram-plan.json` → exit 0, 3 sections with diagrams.
- `node --import tsx scripts/render-graduate-studies.mts --check belt-trick` → exit 0.
- Timing: build + readouts ≈ 0.8 ms per tick.

## Previews inspected

Entry frame from all three cameras, the entry plate, the three stills, and scratch strips of six timeline frames in perspective (one and two turns), front and top. Findings fixed: a spurious line and misplaced marker on the plate at exactly s = 0.5 (rounding picked the antipode), clipped caption text, an overlapping axis label, and a one-turn frame that left the ±3.2 box. Remaining: at the entry frame the belt is bunched near the clamp, so it reads small beside the ball; the top view sees the loop in the ball edge-on (orbiting reveals it).

## Not verified

- No browser run (WebGL scene, keyboard, themes, 390 px): previews use the SVG fallback projection only.
- Werner et al. (1975) numerical result (not used in the essay) and the MTW section number (cited by chapter only). Rauch (1978) 716.8 ± 3.8° is confirmed from the publisher's abstract and the neutron gyromagnetic ratio from the NIST CODATA 2022 page (review, 2026-12-02). See sources.md and review.md.
- The fallback previews ignore `cameraDistance`, so the WebGL framing at 8.5 is unchecked; in the previews the belt reads small at the entry frame.
- The one-turn "attempt" is one family, not a proof; the essay says so.
