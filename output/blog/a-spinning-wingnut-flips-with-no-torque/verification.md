# Verification (2026-12-02)

Model tests: `lib/lab/spatial/models/intermediate-axis.test.ts` (M). Lesson tests: `lib/lab/spatial/lessons/intermediate-axis.test.ts` (L).

## Quantitative claims

| Claim in the essay | Value | Asserted by |
| --- | --- | --- |
| Thin-rod T-handle moments, stem = half crossbar | 3 : 8 : 11 | M "has moments 3 : 8 : 11…", brute-force point-mass tensor test |
| Separatrix is two exact great circles through ±e2 | planes of Eq. 3 | M "puts the separatrix on two great circles…" |
| Separatrix planes either side of the normal | 22.0° | M same test (22.02°) and "reaches ω1 = −Ω and L 22.0° from e3…" |
| Growth rate | λ/Ω = √(5/11) = 0.674 | M "gives λ/Ω = √(5/11) = 0.674 and a 69.1-fold growth…" |
| Growth per turn | ×69.1 | same; M "matches the growth rate measured from the nonlinear RK4 run" |
| 0.01° release reaches 1° | 1.23 turns | M "takes 1.23 turns for a 0.01° release to reach 1°" |
| Linear theory vs full solution | within 3% up to 30° | M "keeps linear theory within 3%…" |
| Entry frame | 90.0° after 1.27 turns | M "reaches ω1 = −Ω…", L "reads the worked numbers of the essay on entry" |
| Flip interval, 1° | 2.53 turns | M "is 2.53 turns…", "matches the zero crossings of ω2 found in the RK4 run" |
| Long-axis preset | 0.93° to 1.00°, no flip | M "bounds the wobble cone…", L "reports the presets…" |
| ω1 = −Ω at mid-flip; pulse signs | — | M "pulses ω1 with alternating sign…" |
| ω3 = 0.674 Ω at mid-flip; ω 34.0° off the crossbar; separatrix an ellipse in ω | — | M "still spins about the normal at mid-flip…" (added in review) |
| Worked digits: 1.079, 0.01745 rad, k′ = 0.0188, ln(4/k′) = 5.359, K = 5.359 | — | M "evaluates the small-tilt flip interval for 1° in digits" |
| Per-decade increment | 1.09 turns | M "diverges as the logarithm of 1/tilt: 1.087 more turns…" |
| 0.01°, 0.1°, 10° intervals | 4.70, 3.62, 1.45 turns | M "is 2.53 turns…", L "reports the presets…" |
| Ratio 0.01° to 10° | 3.24 | M "evaluates the small-tilt flip interval…" |
| Symmetric stem length | 1.4274 | M "keeps the stem axis intermediate up to…" |
| Nearly symmetric preset | 7.59 : 8.00 : 15.59, ×2.78, 8.37 turns | L "reports the presets…", M "slows the flips…" |
| I1 = I2: steady precession, no growth | — | M "swaps exponential growth for a slow precession ∝ tilt when I1 = I2" |
| Flat body wobbles about its normal once per turn; cone 0.37° to 1.00° | — | M "makes any flat body wobble…", L "reports the presets…" |
| RK4: 2,400 steps, drift below 1 part in 10⁸ | — | L "holds the integrator drift below the bound…" |
| Rigid-Earth free wobble | about 304 days | M "gives the 304.5-day Euler period…" (304.46 sidereal days) |
| Chandler wobble | about 433 days | literature value (IERS EOP constants page), not computed |

## Commands and results

- `npx vitest run lib/lab/spatial/models/intermediate-axis.test.ts lib/lab/spatial/lessons/intermediate-axis.test.ts` → 2 files, 58 tests passed (40 model, 18 lesson) after review, exit 0.
- `npx eslint <five code files>` → clean, exit 0.
- `npx tsc --noEmit -p . | grep intermediate-axis` → no type errors in these files.
- `node scripts/lint-prose.mjs --files …/index.mdx content/lab/intermediate-axis.mdx --ci` → 0 hard findings, exit 0 (45 and 1 style warnings).
- `node scripts/check-diagram-coverage.mjs …/diagram-plan.json` → exit 0, 3 sections with diagrams.
- `node --import tsx scripts/render-graduate-studies.mts --check intermediate-axis` → exit 0, 3 stills.

## Previews inspected

Entry perspective, front and top views, entry plate, and the three stills (`polhodes`, `flip`, `straighter`), plus scratch renders of the upright and inverted frames and the long-axis preset. Handle and sphere sit side by side inside the frame; the six axis points, violet polhode and rose separatrix are distinguishable; the top view shows the separatrix crossing as an X that the front view hides (the two circles coincide there, asserted in L). Plate: no clipped or colliding labels, cursor on the mid-flip frame, dashed linear theory visible over the ink curve.

## Not verified

- Live WebGL rendering and the workbench UI: no browser was run. Stills come from the SVG fallback projection.
- Paywalled papers (Ashbaugh et al., Bracewell & Garriott, Montgomery, Tuleja et al.) were confirmed bibliographically only; Landau & Lifshitz §37 and Poinsot were not read. See `sources.md`.
- The Dzhanibekov anecdote and the timing of Explorer 1's tumble have no primary source here; the essay hedges both.
- `e2e.json` steps assume the browser test applies them in sequence without resetting (the stop step expects the "Released 100× straighter" state).
