# Independent review: morse-torus / flooding-a-doughnut-counts-its-holes

Reviewed 2026-12-02. Scratch scripts: `work/morse-torus/review/` (`indep.mjs` imports nothing from the unit; `lab.mts`, `band.mts` drive the unit's own code).

## Findings

| Severity | What was wrong | Evidence | Change |
|---|---|---|---|
| Medium | Two mesh counts quoted in the essay table (122 − 323 + 202 at Bowl, 1029 − 3043 + 2013 at One hole left to close) were decided by floating-point rounding. Those stops put the water at ∓sin 60°, exactly the height of the mesh vertices at θ = ∓90°, φ = 60°, and `heights[k] <= level` resolved the tie on the last bit. | Nearest vertex to the level: 1.1e-16 R at both stops (also at Upright Bowl and both Tilted 30° stops). The two counts broke the half-turn symmetry #{h ≤ c} + #{h ≤ −c} = V + ties (122 + 1029 = 1151, not 1152 + 2). An independent triangulation with the level a hair higher gives 123 − 325 + 203. A browser whose sine differs in the last bit would print different digits from the essay. | Model: `isWetHeight` with `TIE = 1e-9` used by `wetComplex`, `shoreline`, `splitMesh`, `clipPath`; cut parameter clamped to [0, 1]. Counts are now 123 − 325 + 203 and 1031 − 3051 + 2019 (χ, Betti numbers, loops unchanged). Essay table, lesson test and verification.md updated. New model test perturbs the level by ±1e-14 and ±1e-12 and asserts the symmetry identity. |
| Medium | Internal link to `/blog/two-counts-tie-a-trefoil/`, which is `draft: true`, `release: false`. | Frontmatter of that essay. | Replaced by `/lab/torus-winding/` (in the spatial catalogue). |
| Low | "No height function on a torus can have fewer than four" and "four is the minimum for any torus" omitted the nondegeneracy hypothesis (a function with degenerate critical points can have three; the flat torus itself is a counterexample to the unqualified reading). | Morse inequalities apply to Morse functions only. | Both sentences now say nondegenerate / Morse function. |
| Low | "From the front the upper one sits behind the tube" (essay callout, lesson explanation, Lab explainer). In the exact front view both saddles lie on the silhouette of the hole (they are the top and bottom of tube circles seen edge-on); it is the default perspective view in which the upper saddle is behind the far tube. | Saddle and tube-circle centre share z = −0.5 R at 60°; front preview shows all four dots on one vertical line. | Reworded in all three places. Dropped the suggestion that the top view locates the saddles: from above each saddle is directly under or over an extremum. |
| Low | Lab instructions: after stepping to One hole left to close, "choose Upright … the middle count reads 600 − 1752 + 1152" (a preset keeps the timeline position, so the reader would see 1043 − 3090 + 2046). | `lab.mts` dump. | Now "back at **Between the saddles** the count reads …". |
| Low | Morse–Smale remark rested on a scratch integration. | — | Added a model test: RK4 descent in the induced metric from the upper saddle ends on the lower saddle at 90° and at the minimum at 89°, 60°, 30°, 10° (I also ran 89.9°, 80°, 40°, 25°, 20°, 5°, 2° in scratch: all reach the minimum). Essay sentence stands as written. |
| Low | Milnor "Part I §1" quoted from memory in the diagram plan and a test comment. | Could not open the book. | Both now say "the opening example"; the essay never quoted a section number. |

No change needed: critical values and indices, tilt convention, the saddle tie, stage names, loop counts, Morse–Bott count, Reeb graph shapes, the 0.005 R band, the loss-landscape and TDA aside (hedged, one cited argument), timings.

## Independent recomputations (`indep.mjs`)

- Critical points by multi-start Newton on a finite-difference gradient of my own embedding, 5 ratios (0.2 to 0.99) × 12 tilts (0.5° to 90°): always exactly 4, indices 0, 1, 1, 2, values equal to ±sin α ± ρ to 2e-16. Includes fat tubes at small tilt and exactly upright (points at φ = 0 and 180°). α = 0 is flat, 90° upright.
- 60°, 0.4: −1.2660, −0.4660, +0.4660, +1.2660. 2°: ∓0.4349, ∓0.3651. Upright: ±0.6, ±1.4.
- Saddle values coincide iff sin α = ρ (23.578° for 0.4, 30° for 0.5).
- Wet complex on my own 48 × 24 triangulation: c = 0 gives χ = 0, (1, 1, 0), 2 loops; Bowl 123 − 325 + 203 = +1; top 1152 − 3456 + 2304. On a 150 × 70 mesh, 564 (tilt, ratio, level) cases across all four stages: χ, Betti numbers and loop counts (+1/(1,0,0)/1, 0/(1,1,0)/2, −1/(1,2,0)/1, 0/(1,2,1)/0) with 0 mismatches.
- Flat: c just below −ρ empty; c = −ρ a bare ring 48 − 48 + 0; c = 0 cylinder; above +ρ whole torus. (1 + t) + t(1 + t) = 1 + 2t + t².
- ∫K dA = 0.00000, (1/2π)∫|K| dA = 4.00004 by quadrature of finite-difference fundamental forms; K = +1.7857, −4.1667 on the equators.
- Mesh lag: worst distance from a critical height at which the wet-mesh topology or the loop count disagrees with the prediction, over all 91 × 9 slider states: 0.00447 R (tilt 37°, ratio 0.6).
- Gauss map: one preimage per half of the torus for a generic direction, so two; the four critical points are the preimages of ±up. The essay states only the mean count, which is right.

## Citation check

| Reference | Result |
|---|---|
| Morse 1925, Trans. AMS 27(3), 345–396 | Crossref confirms title, volume, issue, pages. |
| Bott 1954, Ann. of Math. 60(2), from p. 248 | Crossref confirms; essay quotes no pages. |
| Cole-McLaughlin et al. 2004, DCG 32(2) | Crossref confirms; pages not quoted. Genus-g statement from abstract and secondary records. |
| Villarceau via Terquem 1848, Numdam | Record confirms title, volume 7, pages 345–347. |
| Dauphin et al., arXiv:1406.2572 | Known record; hedged in the essay. |
| Reeb 1946 | Secondary only (Wikipedia, nLab agree on C. R. 222, 847–849). Named with year, no link. |
| Milnor 1963 | Theorem 4.1 = Reeb's theorem confirmed (nLab). Section number of the torus example removed from the notes. |
| Matsumoto, AMS MMONO/208 | URL indexed by search as the product page; direct fetch 403. Click before publishing. |

## Lab as read

Entry frame (Between the saddles, 60°, 0.4) is the decisive one; torus centred and inside the frame from perspective, front and top; six legend colours, each used once. Plate legible, marker crosses the loop twice, agrees with the scene. `build` mean 0.26 ms (max 1.2), `readouts` mean 0.15 ms (max 1.3). Objects at most 61 lines, 2,698 triangles, 4 points. The live WebGL scene was not opened (no browser allowed).

## Gates (final state)

- vitest: 2 files, 37 tests, all pass.
- eslint: exit 0. tsc: no errors in unit files.
- lint-prose: exit 0, warnings only. diagram plan: exit 0. Stills re-rendered, `--check`: exit 0.
- e2e.json strings regenerated from `lesson.readouts` and compared: unchanged and still exact.

## Entry readouts

`0.000 R` · `578 − 1680 + 1102 = 0` · `(1, 1, 0) cylinder · 2 loops round the tube` · `−1.266, −0.466, +0.466, +1.266 R`
