# Verification: backbone-helix

## Numbers in the essay and the test that asserts each

All in `lib/lab/spatial/models/backbone-helix.test.ts` unless marked (lesson) for `lib/lab/spatial/lessons/backbone-helix.test.ts`.

| Claim | Test |
| --- | --- |
| Cα–Cα 3.80 Å for all (φ, ψ) | "holds consecutive Cα atoms 3.80 Å apart" (independent 2D zigzag) |
| α: θ 99.36°, n 3.62, rise 1.56 Å, pitch 5.64 Å, bond 3.09 Å at 163°, i→i+4 only | "winds the α-helix…", "finds the i → i+4 bond…" |
| Prefactors 0.8242, 0.0271; bracket −0.6494 + 0.0024 = −0.6471 | "works the α-helix by hand" |
| Two routes agree to 1e-5° over the map | "matches the transfer-matrix route…", "equals the rotation extracted from built coordinates" |
| 3.66 → 3.61 along φ+ψ = −104°; 3.17 → 4.14 across | "depends on φ + ψ far more than on ψ − φ" |
| β 2.01 / 3.47 Å; PPII left, 2.99 / 3.08 Å; extended 2.00 / 3.64 Å | reference-conformation tests |
| Shortcut: 3.60 for α; 2.90 vs 2.99 for PPII; exact when τ tetrahedral and angles equal | "reduces to 3 cos θ = 1 − 4 cos²…" |
| θ_min 63.3°, n_max 5.69, flat ring at (0°, 180°) | "bounds the residues per turn" |
| 3₁₀: 2.99, 1.99 Å, i→i+3 at 2.83 Å | "gives the 3₁₀ helix…", "pairs i → i+3" |
| Bond partner i+3 → i+4 in the last tenth | "hands the hydrogen bond from i+3 to i+4" |
| Least rise on n = 3.6 is 1.57 Å near (−62°, −41°) | "puts the α-helix where rise is nearly stationary" |
| 0.032 Å per degree τ; τ 109.5° → 3.59, 1.50 Å, 5.39 Å | "recovers 1.50 Å and 5.39 Å…" |
| ω 178° at τ 111.2° → 3.60, 1.51 Å, 5.43 Å (review addition) | "reaches the textbook rise by a second route…" |
| π at τ 111.2°: 4.26, 1.02 Å, 2.28 Å overlap; τ 114.9°: 4.41, 1.14 Å, 2.74 Å | "needs the Cα angle opened to 114.9°" |
| Bond window 2.6–3.5 Å, ≥120°, H at 1.0 Å | "applies the stated window", "keeps the peptide group planar" |
| Readout strings, plate titles, handedness on stage, 10 Å bar, 14 residues | (lesson) |
| 3.69, 1.47 Å, 5.44 Å, 5.13 (Pauling, Corey & Branson) | literature, read in the paper; not model output |

## Independent checks

Bisector fit to Cα coordinates alone; chord identity; quaternion transfer matrices with no coordinates; closed form; mirror symmetry; torsions measured back by an atan2 formula independent of the builder.

## Commands (run in the site copy, 2026-12-02)

- vitest: 2 files, 50 tests (37 model, 13 lesson), all pass (re-run after review)
- eslint on the five source files: exit 0
- tsc --noEmit: no errors in backbone-helix files
- lint-prose --ci: exit 0 (essay 2,052 words by the linter count, which includes frontmatter; 0 hard)
- check-diagram-coverage: exit 0 (3 sections with diagrams, 1 prose-only)
- render-graduate-studies --check: exit 0 (3 stills)

## Visual review

Previews opened: entry perspective, front, top, plate; all stops and presets. Scene centred, inside frame, wheel legible; plate labels clear at τ 105°, 111.2°, 117°. Not checked in a browser (out of scope for this unit).

## Brief anchors corrected

- N–Cα–C is 111.2° in Engh & Huber (1991), not 111.0°.
- α rise 1.56 Å and pitch 5.64 Å on that backbone (brief: 1.5 / 5.4); N···O 3.09 Å (brief: 2.9 to 3.0). The textbook values need τ ≈ 109.5°.
- π-helix (−57°, −70°) gives 4.26 / 1.02 Å at τ 111.2°; 4.41 / 1.14 Å needs τ 114.9°.
- β n = 2.01, rise 3.47 Å; parallel β 3.27 Å.
- Not 3.6 exactly in the 1951 paper: 3.69 residues per turn.

## After independent review (2026-12-02)

See `review.md`. Model, lesson and plate unchanged, so stills and `e2e.json` stand. Essay wording changed in five places (equal-size torsion moves, the τ claim and the ω route, Miyazawa attribution, tangency hedge, map-is-not-the-steric-plot sentence); one model test added.
