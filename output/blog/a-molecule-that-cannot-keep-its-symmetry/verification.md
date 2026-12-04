# Verification

Tests: M = `lib/lab/spatial/models/jahn-teller.test.ts`, L = `lib/lab/spatial/lessons/jahn-teller.test.ts`.

| Claim in the essay | Value | Asserted by |
| --- | --- | --- |
| Surfaces E± = ½Kρ² ± Fρ at G = 0; trough radius F/K, depth F²/2K; lower sheet back to zero at 2ρ₀ | 1 ρ₀, −1 E_JT | M "reduces to the Mexican hat"; L readout "trough −1.000 E_JT at 1.000 ρ₀" |
| Lower eigenvector (cos α/2, sin α/2), α = arg(a + ib) | n/a | M "returns a normalised lower eigenvector…" |
| Overlap cos(φ/2): 120°, 180°, 360° | 0.500, 0.000, −1.000 | M "turns the trough eigenvector at half the rate"; L "reports the numbers the essay quotes" |
| Phase π, state turned 180.0°, 1 cone inside (entry) | π | M "is π for an odd number…"; L readouts |
| Wilson loop is gauge independent | n/a | M "agrees with a brute-force Wilson loop… random eigenvector signs" |
| Missing loop (radius 0.8, offset 1.6): swing 15°, overlap dips to 0.966, phase 0 | 15.00°, 0.9659 | M "swings 15° and returns…"; L readout "0 · state turned 0.0° · 0 cones inside" |
| Equation 1 in polar form; G = g/2 against the k, g convention | n/a | M "is the matrix of essay equation 1 written out in polar form…" (added in review) |
| Equation 5 | n/a | M "match numerical diagonalisation…" (independent Jacobi solver) |
| Wells ρ = F/(K−2G), E = −F²/2(K−2G); saddles with K+2G | g = 0.1: 1.250/−1.250, 0.833/−0.833; g = 0.3: 2.500/−2.500, 0.625/−0.625 | M "agree with a brute-force valley-floor search", "Hessian signature", "reproduces the numbers quoted for the Lab presets"; L readouts |
| Barrier 2F²G/(K²−4G²); small-G limit 4(G/K)E_JT | 0.417, 1.875 E_JT | M "obeys Bersuker's barrier formula… vanishes linearly"; L readouts |
| Three outer intersections at ρ = F/G on the saddle rays | 3.33 ρ₀, 11.1 E_JT at g = 0.3 | M "finds exactly four degeneracies… by scanning the gap", "places the outer three at ρ = F/G" |
| Outer cone gap opens 3 times faster across the ray than along it | slopes 6 and 2 | M "are cones: the gap grows linearly…" |
| γ = π(n₀ − n_outer) mod 2π; winding +1 near, −2 far | n/a | M "equals π times the winding number…", "is π for an odd number… 0 for an even number" |
| Wide loop (g = 0.3, radius 3.7): turn −360.0°, overlap −1.000 at 180°, +1.000 at 360° | as stated | M "swings 15°… one full turn around four cones"; L readouts and plate title |
| One outer cone (g = 0.3, offset 2.0, radius 1.6): turn −180.0° | −180.0° | L readout "π · state turned −180.0° · 1 cone inside" |
| Opened cone: π(1 − m/√(m² + w²)); m = w | 52.7° | M "follows Berry's half-solid-angle rule…" |
| X₃ goes acute, obtuse, acute, three times per circuit | 6 changes | M "goes acute, obtuse, acute…" |
| Each atom circles its own site at radius ρ/√3 | ρ/√3, one turn | M "moves each atom once around its own site…" (added in review) |
| Height scale 0.7 and 0.2 world units per E_JT | 0.7, 0.2 | L "switches from the close to the wide stage…", "maps energy linearly to height" |

## Commands (run from SITE, 2026-12-02)

See the final report for the last run's counts and exit codes: vitest on both test files, eslint on the five source files, `tsc --noEmit` filtered to this unit, `lint-prose --ci`, `check-diagram-coverage`, `render-graduate-studies --check jahn-teller`.

## Previews inspected (Read tool, PNG)

- Entry scene in perspective, top and front views: bowl centred, cone tip on the white intersection, loop, marker, arrow trail and X₃ triangle all inside the frame and legible.
- Presets in perspective: warped trough (three lime wells, three copper saddles), missing loop, wide loop (three outer violet caps on the rim; busy but readable; the top view is the clear one), plus two slider states (strong warping on the close stage; a loop around one outer cone).
- Stills: `mexican-hat` (scene, loop closed, arrow opposite its ghost), `half-turn` and `four-cones` (plates). Plate guide line no longer crosses the lower panel's label.

## Not verified

- Nothing was run in a browser (contract forbids it). `e2e.json` assumes a preset click keeps the current timeline fraction, as the sibling units' files do; its strings were generated from `lesson.readouts` and the plate component by `work/jahn-teller/e2e.mts`.
- Source caveats are in `sources.md` (Bersuker's text not viewed; 1958 paper body not read; Zwanziger and Grant's paper body not read). The spin-orbit remark is now sourced. See `review.md` for the second reader's checks.
- The catalogue and loader wiring is the orchestrator's; the lesson test only checks that `GRADUATE_STUDIES` lists the slug pair.
