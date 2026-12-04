# Second-reader review: jahn-teller / a-molecule-that-cannot-keep-its-symmetry

Reviewed 2026-12-02. Verdict: ready with caveats (three primary sources verified by record and abstract only).

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium | The warning callout said an mσy term "is what spin-orbit coupling does for each spin projection", with no source. | Author's own flag in `sources.md`. Crossref abstract of Schön and Köppel, J. Chem. Phys. 108, 1503 (1998), supports only the weaker statement: spin-orbit plus vibronic coupling gives a phase varying smoothly between 0 and π. | Callout reworded: mσy is presented as a term that makes the Hamiltonian complex; spin-orbit coupling is cited to Schön and Köppel (1998), added to the reading list. Model doc comment for `openedConePhase` brought into line. |
| Low | "No atom goes around anything" in the pseudorotation paragraph is false for the model's own displacement pattern. | d_k = conj(Q z_k)/√3: each atom traces a circle of radius ρ/√3 about its site, once per circuit, in the sense opposite to Q. | Sentence corrected; new model test "moves each atom once around its own site…". |
| Low | "The phase of π was confirmed … in a different state in 1998". | APS abstract of von Busch et al.: the A ²E″ ← X ²E′ band is reproduced only with a phase of π imposed, for both states. | Reworded to "from a different band, the A ← X transition". `sources.md` row corrected; the unverified erratum reference dropped. |
| Low | Nothing tied equation 1 (polar form) or the G = g/2 relation to the code; every test went through `couplingTerms`/`vibronicMatrix`. | Köppel's Heidelberg notes, section B.5: off-diagonal element kρe^{iχ} + ½gρ²e^{−2iχ}, radicand k²ρ² + ¼g²ρ⁴ + gkρ³cos 3χ, zero at ρ = 2k/g. | New model test "is the matrix of essay equation 1 written out in polar form, with the standard k, g convention G = g/2". `sources.md` flag updated. |

No defect found in the model, lesson, plate, stills or `e2e.json`.

## Independent recomputation (`work/jahn-teller/review/indep.mjs`, no model imports)

- G = 0: brute-force radial minimum −0.5000 F²/K at ρ = 1.0000 (ρ₀ = F/K, E_JT = F²/2K).
- G = 0.1K: global grid minimum −1.2500 E_JT at ρ = 1.2500, φ = 0; radial minimum on φ = 60° and 180° −0.8333 at 0.8333, lower on either side in angle (saddle); barrier 0.4167.
- G = 0.3K: −2.5000 at 2.5000; −0.6250 at 0.6250; barrier 1.8750.
- So for FG > 0: wells where cos 3φ = +1, saddles and outer cones where cos 3φ = −1. Gap zeros found only at the origin and (ρ = F/G, φ = 60°, 180°, 300°); outer-cone energy 11.11 E_JT at G = 0.3K; gap slopes 2.000 along the ray and 6.000 across it.
- Wilson loop with a random sign on every eigenvector (20,000 points): trough −1; G = 0.1 trough −1; missing loop +1; radius 3.7 at G = 0.3 +1 (turn −360.0°, overlap −1.000 at 180°); offset 2.0, radius 1.6 −1 (turn −180.0°); radius 3.2 −1, radius 3.4 +1.
- Trough overlap 0.5000 at 120°, 0.0000 at 180°, −1.000 at 360°. Missing loop minimum overlap 0.9659.
- Opened cone at m = w: 52.72°.
- X₃ pattern: translation, rotation and breathing all below 1e-15; acute at φ = 0°, 120°, 240° (apex atom 1, 2, 3), obtuse at 60°, 180°, 300°.

## Citations

All ten DOIs in the essay and the added one resolve at Crossref with the stated authors, journal, volume, first page and year. Content checked by abstract: Zwanziger and Grant (three further degeneracies at ρ = 2k/g), Koizumi and Bersuker (tunnelling path around four cones, non-degenerate ground state), von Busch et al., Schön and Köppel. Title only: Delacrétaz et al., Ernst and Rakowsky. Not read in the body by either reader: Jahn and Teller 1937, Longuet-Higgins et al. 1958, Herzberg and Longuet-Higgins 1963, Berry 1984, Zwanziger and Grant 1987, Bersuker 2006; the essay attributes only their well-known headline results to them and quotes no page or equation numbers.

## Lab

Fresh previews inspected (entry in three cameras, plate, three stills, four presets and two slider states). Subject centred and in frame; wells, saddles and outer cones on the directions computed above; plate marker agrees with the scene. `build` at most 0.9 ms warm and 1.7 ms cold, `readouts` under 0.1 ms. Readouts at every preset and stop match the essay.

## Gates (final state)

- vitest: 2 files, 40 tests pass (38 + 2 added).
- eslint on the five source files: exit 0. `tsc --noEmit`: no errors in this unit's files.
- `lint-prose --ci`: exit 0, 0 hard findings (1,906 words).
- `check-diagram-coverage`: exit 0. `render-graduate-studies --check jahn-teller`: exit 0, 3 stills.
- `e2e.json` regenerated from `lesson.readouts`: identical.
- Links: both `/blog/` targets exist with `release: true`; `/lab/jahn-teller/` is this unit; the explainer does not link to the essay.
