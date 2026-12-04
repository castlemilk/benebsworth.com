# Review: supercoiling / a-twisted-loop-must-writhe (second reader, 2026-12-02)

Verdict: ready with caveats.

## Findings

| Severity | What was wrong | Evidence | What I changed |
|---|---|---|---|
| Medium (science) | The essay presented the gentle, continuous onset above the threshold (0.31 nodes, 2.96 against 3 E₀) without saying it is a property of the trial family. For the real rod, Goriely's review says the instability "appears to be subcritical" (no stable equilibrium close to the unstable ring). | Goriely 2006 introduction as quoted on the St Andrews history page. Direct scan of the family (no table) confirms the family itself has no state below the flat ring under the threshold. | Essay and lesson `limitation` now say the onset belongs to the family and a real ring should jump. New test: exact evaluation finds no family member below the flat ring at C/A 1.5 and 1.7. |
| Medium (claim) | "Its threshold is exact" was asserted in one clause; a restricted family normally only bounds a threshold. "I did not put it into the model" was also not quite true: the table pins the three circle coefficients and `landscape` guards with √3. | The claim is TRUE. With ε = e/2 and ζ = nπ/4 the family's tangent plane at the circle is the pure mode-2 pair ε cos 2θ (in plane), ζ sin 2θ (out of plane). Built without the family: δb = 4.504ε² + 5.998ζ², Wr = −3.000εζ, threshold 1.7327 (√3 = 1.7321); mode 3 gives 2.832 (√8 = 2.828). | Essay now explains why the bound is attained and drops "I did not put it into the model". New test rebuilds modes 2 and 3 independently and ties them to `CIRCLE_EXPANSION`. |
| Medium (claim) | The Boles comparison read as agreement of the model with experiment (takeaway 4 and the paragraph). | The share moves from 0.75 to 0.68 with C/A 2 → 1.5 and to 0.24 with the aspect cap; zero temperature, 1,050 bp, chosen defaults. | Takeaway and paragraph reworded as a consistency check on a tuned toy; node share 85% stated and asserted. |
| Low (fact) | "Type I topoisomerases ... steps of 1" is true only of type IA; type IB swivels and releases several turns per cut. | PMC review tables. | Sentence now names type IA and IB. |
| Low (performance) | A new slider value cost 8.7 ms median, 13.7 ms p95 (landscape 4.4 ms + plate recomputing 61 aspect minimisations on every frame, 3.9 ms per tick). | `timing2.mts`. | `bestAspect` scan 48 → 24 cells, tolerance 1e-7 → 1e-6; landscape grid 72 → 36; plate curves memoised per control setting. Now 5.0 / 6.8 ms per slider value; plate 1.1 ms per tick. All readouts identical to the digit. |
| Low (visual) | Ribbon thin at the default; in extreme frames (ΔLk −6, C/A 2.5, cap 4, end of run) the author's width slightly exceeded the tightest radius of curvature (w·κ = 1.02), so an edge could fold. | Previews; curvature scan. | `ribbonHalfWidth = min(0.09, 0.5·halfWidth, 0.85/κ_max)`: 13% wider at the default (0.48 of the half-gap, was 0.42), and w·κ < 0.86 everywhere (tested). It cannot go wider without folding at the end caps. Camera distance left at 7.4: closer clips the 2.7-unit plectoneme on portrait screens. |
| Low (test) | The O(N²) self-distance test timed out at 5 s when the machine was loaded (load average 60). | One failing run, passes alone in 0.5 s. | 30 s timeout on that test. |

Not defects: the √3·A/C = 0.866 default needs C = 2A, and the essay uses A = 50 nm, C = 100 nm (Bryant 410 pN nm² / 4.1 pN nm). Units are stated: E₀ = 2π²A/L = 2.765 kT on a 1,050 bp, 357 nm ring (R₀ = 56.8 nm), a minicircle with σ = −0.057, not a plasmid; the essay says so and separately explains why pBR322 is out of range. The 130–160 ms table build runs once per page load, never on a slider move.

## Independent recomputations (`work/supercoiling/review/`)

Own sampler (uniform parameter, polygon length), polygon bending by turning angles, Gauss kernel by Van Oosterom–Strackee solid angles, sign calibrated against the raw integrand.

- Default shape (n 5.12, a 18): Wr −4.52617, bending 22.0075, E = 26.3518 E₀ at C/A 2; limb separation 8.96 nm. Model: −4.526, 22.01, 26.35, 9.0.
- Direct two-parameter minimisation without the table: minimum 26.3518 at n = 5.12, a = 18.
- Circle expansion by finite differences: 1.1256, 3.7000, −1.1781 (9/8, 3π²/8, −3π/8); threshold 1.7322.
- Onset at ΔLk = −1: flat ring is the minimum for C/A ≤ 1.74 on a 0.05 grid; 2.7976 at n 0.15 for 1.8; 2.9645 at n 0.30 for 2.0.
- Sign conventions: positive Gauss integrand for the textbook right-handed crossing; right-handed twist positive; right-handed interwinding of antiparallel limbs negative, the handedness of under-wound plectonemes.
- Embedding: wringing map is injective; minimum self-distance stays above half the limb separation over the exposed range.
- Arithmetic: 1050/94 = 11.170; 73 × 2.765 = 201.8; 26.35 × 2.765 = 72.9; 4361/10.5 = 415.3; √3 × 1.25 = 2.165.

## Citation check

Confirmed: Călugăreanu 1961 (Czech. Math. J. 11:588–625, dml.cz record); Fuller 1971 PNAS 68:815–819 (metadata, DNA motivation); Boles, White & Cozzarelli 1990 JMB 213:931–951 (89% and 41% from an indexed abstract, 2.6 : 1 = 0.72/0.28 from the National Academies chapter quoting it); Klenin & Langowski 2000 Biopolymers 54:307–317, PMID 10935971, formula and sign factor; Goriely 2006 J. Elasticity 84:281–299; Coleman & Swigon 2000 J. Elasticity 60:173–221; pBR322 4,361 bp (Watson 1988, GenBank J01749).

Not independently confirmed: that Fuller 1971 itself states the spherical-curve result (author's scan check stands; the fact is proved in the essay and tested); 0.34 nm rise and 2 nm diameter (textbook); full texts of Zajac, Goriely, Coleman–Swigon and Boles were not read.

## Gates (final state)

- vitest: 33 passed (24 model, 9 lesson).
- eslint: exit 0. tsc: no errors in supercoiling files.
- lint-prose --ci: exit 0, warnings only. diagram plan: exit 0.
- Stills re-rendered; `--check`: exit 0, 3 stills.
- Links: `/blog/dna-strands-are-not-opposite/` is published; `/lab/dna-grooves/` is in the catalogue; the explainer does not link to the essay.
- e2e.json strings re-checked against `lesson.readouts` and the plate title; unchanged.

Entry readouts: Wr −4.526 · ΔTw −1.474 | −6.000 · edges link −6.000 | 26.35 E₀ = 72.9 kT, limbs 9.0 nm apart | n = 5.12, Wr/ΔLk = 0.75; ring buckles above |ΔLk| = 0.866.
