# Independent review: backbone-helix / two-angles-wind-a-protein-helix

Second reader, 2026-12-02. Scratch scripts: `work/backbone-helix/review/` (`indep.mjs`, `extra.mjs`, `omega.mjs`, `lesson.mts`, `plate.mts`).

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium | "The textbook 1.50 Å needs a tetrahedral 109.5°" (takeaway 4, warning callout) overclaims. The Cα angle is one route, not the only one. | Independent builder and the model both give 3.60 residues, 1.51 Å, 5.43 Å at the default τ = 111.2° with ω = 178°; rise moves 0.024 Å per degree of ω against 0.032 Å per degree of τ. | Takeaway reworded ("reach … at"); callout gains the ω route and ends "what else you froze"; new model test "reaches the textbook rise by a second route". |
| Medium | Unequal comparison in words: "slide 40° along the diagonal … step 20° across it". Both moves change φ and ψ by 20° each (28° on the map); only the bookkeeping differed. | (−42,−62)→(−62,−42) and (−47,−37)→(−67,−57). Numbers 3.66→3.61 and 3.17→4.14 are right. | Takeaway 3 and body reworded as 20° each in opposite senses / the same sense. |
| Minor | "This is Miyazawa's 1961 route" asserted of a paper neither of us has read, and the essay uses quaternions. | sources.md: record only. | "This follows Miyazawa's 1961 transfer-matrix treatment of polymer chains." |
| Minor | The map was first introduced with no statement that it is not the steric Ramachandran plot (only said four sections later). | Essay section 2. | One sentence added where the plate is introduced. |
| Minor | Tangency speculation said "small backbone wobbles disturb the pitch so little"; only wobbles along the contour (φ against ψ) are protected, φ + ψ wobbles move pitch from 5.96 to 4.51 Å over ±20°. | Model values at (−47,−37) and (−67,−57). | Reworded to "wobbles that trade φ against ψ". |
| Minor | π-helix rarity "fair explanation" stronger than a no-energy model supports. | No source. | "may be part of why … no energies to test it". |
| Note, not changed | `lesson.explanation` has five sentences (contract: three or four). Plate redraw on a new τ costs about 13 ms cold (τ slider only; `build` 0.07 ms, `readouts` 0.02 ms, warm plate 0.5 ms). | `lesson.mts`, `plate.mts`. | None. |
| Note | N–H···O 163° depends on the Kabsch–Sander hydrogen; a bisector-placed H gives 165°. Stated convention, no change. | `indep.mjs`. | None. |

No defect found in the model, lesson, plate, tests' independence, handedness or readout wording.

## Independent recomputation

Own Z-matrix builder (Rodrigues rotations, torsions verified by measuring back), helix parameters from the Cα trace alone (bisector axis, chord radius, hand from the sign of the Cα virtual torsion). Engh & Huber geometry.

| Conformation | n | rise Å | pitch Å | Cα radius Å | hand | model agrees |
| --- | --- | --- | --- | --- | --- | --- |
| α (−57, −47) | 3.623 | 1.558 | 5.644 | 2.276 | right | yes |
| 3₁₀ (−49, −26) | 2.988 | 1.992 | 5.952 | 1.866 | right | yes |
| π (−57, −70), τ 111.2 | 4.264 | 1.016 | 4.333 | 2.728 | right | yes; O(i)···N(i+5) 2.28 Å |
| π, τ 114.9 | 4.406 | 1.135 | 5.00 | — | right | yes; 2.74 Å |
| β (−139, 135) | 2.013 | 3.467 | 6.979 | 0.783 | right | yes |
| PPII (−75, 145) | 2.994 | 3.083 | 9.229 | 1.285 | left | yes |
| left α (57, 47) | 3.623 | 1.558 | 5.644 | 2.276 | left | yes |
| extended | 2 | 3.644 | — | — | none | yes |

- Over a 10° grid the model's θ, rise and radius match the independent build to 1e-12 and the hand matches at every point; equation 3 matches the Cα-trace θ to 1e-12°.
- Cα–Cα = 3.8040 Å at every (φ, ψ) tried.
- α hydrogen bond O(i)···H–N(i+4): N···O 3.092 Å. Along the winding path i+3 bonds until about f = 0.97, i+4 from about f = 0.955.
- 1.56 Å vs 1.50 Å is real: τ 109.5° gives 3.587 / 1.503 / 5.393; 0.0321 Å per degree. Pauling–Corey-style dimensions (1.47, 1.53, 1.32 Å; 110°, 114°, 123°; reviewer's recollection, unverified) give 3.58 / 1.52 / 5.43. Mean crystal torsions (−63, −42) on the Engh & Huber backbone still give 1.545 Å, so torsions alone do not close the gap.
- Least rise on n = 3.6 is 1.572 Å at (−63, −40.7); essay's "1.57 Å near (−62, −41)" stands.
- θ_min = 63.3°, n_max = 5.687 at (0°, 180°), zero rise.
- Plate: every vertex of the n = 3, 3.6, 4.4 contours has that n by the independent code (max error 0.001); n = 2 line has θ = 180.000°; rise contours within 0.002 Å; the hand map from Cα torsion signs matches the two tints.
- Scene: world-space Cα virtual torsion +51.5° (right-handed) for the default, −51.5° for (57, 47).

## Citations

See "Second-reader checks" in `sources.md`. All five linked DOIs resolve to the stated records. Confirmed by content: Pauling 3.69, 5.13, 1.47 Å, 5.44 Å (via search-returned text and BioNumbers, not a direct read); Eisenberg "integral symmetry has no role whatever". Not read by anyone: Miyazawa (1961), Ramachandran et al. (1963). Engh & Huber angles: secondary source only. No primary source for the 3₁₀, π and PPII torsions.

## Links

`/blog/dna-strands-are-not-opposite/` exists with `release: true` and no draft flag; `/lab/dna-grooves/` is in the catalogue; `/lab/backbone-helix/` is this unit. The explainer does not link to the essay.

## Gates (final)

- vitest: 50 passed (37 model, 13 lesson)
- eslint: exit 0; tsc: no errors in this unit's files
- lint-prose --ci: exit 0, 0 hard (essay 2,052 by linter count incl. frontmatter; explainer 198)
- check-diagram-coverage: exit 0 (3 figures, 1 prose-only)
- render-graduate-studies --check: exit 0 (3 stills; lesson unchanged so no re-render)
