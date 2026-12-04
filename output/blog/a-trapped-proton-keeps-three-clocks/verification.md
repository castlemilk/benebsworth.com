# Verification

Model tests: `lib/lab/spatial/models/radiation-belt.test.ts` (M). Lesson tests: `lib/lab/spatial/lessons/radiation-belt.test.ts` (L).

## Quantitative claims in the essay

| Claim | Value | Test |
|---|---|---|
| Field line from equator to surface on L = 2 | 10,918 km | M "opens with a naive 0.36 s flight…" |
| Proton speed, parallel speed at 45° | 43,423 km/s (0.14484 c), 30,700 km/s | same; M "computes relativistic β, γ and pc" |
| Naive time to impact | 0.36 s | same |
| Mirror latitude for 45° / 30° / 60° / 12° | 23.13° / 33.15° / 14.69° / 49.87° | M "gives the mirror latitudes quoted in the essay" |
| Mirror field ratio at 45°, 30°, 12° | 2, 4, 23.13 | same |
| Mirror point radius and altitude, L = 2, 45° | 1.691 R_E, 4,405 km | M "opens with a naive 0.36 s flight…" |
| Mirror latitude independent of L, energy, charge | function of pitch only | same block (`mirrorLatitude.length`), M "reverses the drift exactly…" |
| Orbit turns at 23.15° to 23.17°, seven passes | readout string; 7 | L "opens on the mirror point…"; M "turns at the invariant's mirror latitude…", "scatters the turning latitudes…" |
| Drawn gyroradius 5.4 times real; 16 against 89 turns per bounce | 5.4; 16.5; 89.0 | M "keeps the ratios of the clocks consistent…" |
| Loss cone closed form | sin²α = 1/√(4L⁶ − 3L⁵) | M "has the closed-form surface loss cone…" (against the mirror equation and the foot latitude) |
| Loss cone at L = 2, 4, 6.6; at 100 km for L = 2 | 16.33°, 5.34°, 2.46°; 16.77° | M "gives a few degrees in the outer belt…" |
| Far-field approximation at L = 6.6 | 2.39° | M "approximates the far loss cone…" |
| Field at the L = 2 foot (45°) | 12.65 × equatorial | M "follows r = L cos²λ…" |
| 12° particle absorbed after 0.20 bounce periods | 0.198 | M "absorbs a particle inside the loss cone…"; L "keeps the 90° particle on the equator and reports the absorbed one honestly" |
| Proton momentum, equatorial field, gyroradius, shell radius, η | 137.35 MeV/c, 3,888 nT, 118 km, 12,742 km, 0.00925 | M "computes relativistic…", "uses the textbook surface field…", "gives the Størmer parameter…", "opens with a naive…" |
| Proton gyroperiod at L = 2 | 17.05 ms | M "gives milliseconds, about a second and minutes…", "reproduces the gyroperiod from SI constants" |
| T(45°), bounce period, Hamlin fit and its error | 0.8869, 1.041 s, 0.904, 1.9% | M "gives the values used in the worked example", "gives milliseconds…", "agrees with the fits of Hamlin…", "gives the drift integral…" |
| T(90°) limit; 90° preset bounce period | π√2/6 = 0.7405; 1.30 s | M "reaches the exact limits…", "gives the drift integral, the 90° preset's clocks…"; L readout `0.00° / 0.00°` |
| D/T from 1/3 to 1/2; D(45°) | 0.4034 | M "reaches the exact limits…", "gives the drift integral…" |
| Period ratios for the proton; drift period | 61.0, 140.4; 146.1 s = 2.44 min | M "gives milliseconds, about a second and minutes…" |
| Electron row: η, gyro, bounce, drift | 0.000383, 0.217 ms, 0.361 s, 19.4 min | M "gives the Størmer parameter…", "gives a fraction of a millisecond…" |
| Protons west, electrons east | sign of drift | M "sends protons west and electrons east…", "reverses the drift exactly…"; L "gives the outer-belt electron an eastward drift…" |
| Drift over four drawn bounces; the real proton over the same four | 55.1°; 10.3° | M "drifts at the bounce-averaged rate…" |
| 17° at L = 2: guiding centre mirrors at 44.31°, drawn orbit absorbed on its fourth bounce (3.26 periods); real η stays trapped | 44.31°, 3.26 | M "absorbs a particle inside the loss cone…"; L "says so when the drawn orbit and the invariant disagree…" |
| μ spread at η = 0.02, 0.05, 0.08, 0.12 | 0.07%, 1.1%, 5.8%, 18% | M "holds μ to 0.07% at η = 0.02…" |
| Turning latitudes scattered by several degrees at η = 0.12 | more than 3° | M "scatters the turning latitudes…" |
| p_φ held to 5 parts in a million on the default run, fourfold per step halving, better than 1 in 10,000 everywhere | 5.0 × 10⁻⁶; ratio 3.5 to 4.5; below 10⁻⁴ | M "conserves the canonical angular momentum…", "scatters the turning latitudes…" |
| Speed conserved to round-off | below 10⁻¹² | M "conserves speed to round-off…" |
| B₀ textbook against 2020 dipole; shifted periods | 3.11 against 2.98 × 10⁻⁵ T (4%); 17.8 ms, 140 s | M "uses the textbook surface field…", "gives the drift integral…" |
| Entry readouts and plate numbers | see e2e.json | L "opens on the mirror point of an inner-belt proton" |

Not covered by a test (sourced, see sources.md): the Explorer 1 account and the 35,000 counts per second figure; "in the inner belt that can mean years" (softened in review); the qualitative remarks on the South Atlantic, storms and wave scattering.

## Independent checks inside the tests

- Field: divergence and curl by central differences; tangent to r = L cos²λ; strength formula.
- Bounce integrals: 48-point Gauss–Legendre against a 20,000-point midpoint rule; exact limits; arc length of a field line.
- Literature: Hamlin et al. fits (within 2.5% and 1%); Walt Appendix B (g = 4T, and the 1.981 × 10³ s electron drift example, matched to 0.3%).
- Orbit against theory: mirror latitude within 0.03° at η ≤ 0.02; bounce period within 0.1%; drift within 0.2%; charge reversal exact; second-order convergence of p_φ.

## Commands run (from SITE) and results

| Command | Result |
|---|---|
| `npx vitest run …/models/radiation-belt.test.ts …/lessons/radiation-belt.test.ts` | 2 files, 59 tests passed, 0 failed (after review) |
| `npx eslint` on the five source files | exit 0, no findings |
| `npx tsc --noEmit -p .` filtered to radiation-belt | no type errors in my files |
| `node --import tsx scripts/render-graduate-studies.mts radiation-belt` | rendered 3 stills |
| `… --preview ../work/radiation-belt/preview radiation-belt` | 7 PNGs written |
| `node scripts/lint-prose.mjs --files … --ci` | exit 0; essay 1,990 words, 0 hard; explainer 245 words, 0 hard (after review) |
| `node scripts/check-diagram-coverage.mjs …/diagram-plan.json` | exit 0, 3 sections with diagrams |
| `node --import tsx scripts/render-graduate-studies.mts --check radiation-belt` | exit 0, 3 stills checked |

Both MDX files were also compiled with `@mdx-js/mdx` plus remark-math and remark-gfm in a scratch script (no site build): both parse.

## Previews inspected

- Entry perspective, front and top: shell centred and filling roughly half the frame width; Earth wire sphere, 12-line cage, two violet mirror rings, rose foot rings, bright guide line and amber helix all distinguishable; the particle sits on the upper mirror ring.
- Entry plate and `bottle`: level at 2.00 meets the curve at ±23.13°; label sits in the clear band at the top; clock labels do not collide.
- `loss-cone` plate: dashed level at 23.13 meets the curve in the shaded region; marker at the 45° foot; only the gyro clock is shown.
- Contact sheets (scratch `sheet.mts`) for all four presets at four timeline fractions, three views and the plate. An earlier label overlap with the curve was fixed by moving the label to the top band.

## Could not verify

- No browser run: interaction, camera framing in the real WebGL scene and the fallback renderer were not exercised (contract forbids it). The previews come from the render script only.
- Resolved in review: the first stop is now named "One bounce" (it is exactly one bounce period after launch for every preset; the drawn guiding centre reads 0.8° S there by default).
- Resolved in review: near the loss cone the drawn orbit and the invariant can disagree in both directions (L = 2, 17°, η = 0.05 is absorbed although the guiding centre mirrors; L = 2.6, 10°, η = 0.08 mirrors although the invariant puts the mirror underground). Readouts, plate, `limitation`, the essay and the explainer now say which statement belongs to the drawn orbit; both cases are asserted in tests.
- Citation caveats are listed in sources.md.

See `review.md` for the second reader's independent recomputation and changes.
