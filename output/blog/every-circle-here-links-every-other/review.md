# Independent review: hopf-fibration / every-circle-here-links-every-other

Reviewed 2026-12-02. Scratch scripts and previews: `work/hopf-fibration/review/` (`indep.mjs`, `lab.mts`, `preview/`).

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| High (history) | The essay credited Hopf (1931) with the classification π₃(S²) ≅ ℤ. | Hilton's LMS obituary of Hopf: he proved the linking invariant is a homotopy invariant and that there are essential maps and infinitely many classes. Wikipedia "Hopf invariant": π₃(S²) ≅ ℤ "was later shown". | Reworded: Hopf showed invariance and infinitely many classes; classification "shown later", no name attached (not confirmed who). |
| Medium (figure) | Essay, alt text and explainer tell the reader the 8-point Gauss sum for the 30° pair is 0.595, but neither plate nor readouts printed it: the plate showed only an error dot on a log axis. | Preview of `linking-integral` before the change. | Plate now prints "Sum at 8 points: +0.5952 · at 128: +1.00000"; alt text rewritten to what the figure shows; lesson test asserts the strings. |
| Medium (links) | Two internal links pointed at unpublished drafts (`where-a-latitude-lands-on-paper`, `two-counts-tie-a-trefoil`: both `draft: true`, `release: false`). | grep of their frontmatter. | Links removed; the latitude sentence dropped, the trefoil sentence kept without a link. |
| Medium (citation) | Hatcher "section 4.B" and "Hopf bundle in section 4.2" were from memory. | Hatcher's contents page lists 4.2 Elementary Methods of Calculation (with Fiber Bundles) and "The Hopf Invariant" as an unlettered additional topic. | Wording limited to what the contents page confirms. |
| Low (argument) | "Why no product can do this" showed two sections failing but gave no reason a third could not succeed. | Reading. | One sentence added: π₁ distinguishes S³ from S² × S¹. |
| Low (history) | "found on the torus by Yvon Villarceau in 1848". | Wikipedia: named for him because he wrote about them in 1848. | "described". |
| Low (test) | Model test line `expect(norm(...)).toBeGreaterThanOrEqual(0)` could not fail. | Reading. | Replaced by an independent check: points of the closed-form circle are lifted to S³ by inverse stereographic projection and sent through the Hopf map to the base point (1e-9). |
| Low (test) | Timing gate allowed 15 ms per tick; the brief treats 8 ms as a defect. | Measured mean 0.75 ms build, 0.14 ms readouts. | Gate tightened to 8 ms. |
| Low (plate) | B's meridian line ran through the "south pole · axis" label on the entry frame; the error floor label read "1e−12" for errors that are exactly at or below it. | Entry plate preview. | Label moves to the end of the map the meridian is not crossing; floor label is "≤1e−12". |

No defect found in the model. Not changed: Chern number sign (+1 is right for the essay's orientation; the sign is convention-dependent, as its callout says of the linking sign).

## Independent recomputation (`indep.mjs`, no imports from the unit)

| Result | Mine | Essay / model |
| --- | --- | --- |
| h(fibre) − base point | 3e-16 | exact |
| Circle through three projected fibre points vs equation (4): centre, radius, normal | differences below 1e-15 at five base points; orientation of the normal agrees | equation (4) |
| Torus radii from min/max distance to the axis: equator, 60°, 40°, −20° | 1.4142/1.0000, 1.0353/0.2679, 1.1034/0.4663, 1.7434/1.4281; tilts 45°, 15°, 25°, 55° | sec(ϑ/2), tan(ϑ/2), tilt ϑ/2 |
| Gauss sign: anticlockwise unit circle with upward axis (closed far away) | +1.0000 | +1 |
| Midpoint ladder, equatorial pair 180° apart (finite-difference tangents) | 1.0002005, 1.0000001, 1, 1, 1 | 1.0002; 16 points within 1e-6 |
| Midpoint ladder, 30° apart | 0.5952, 0.9847, 0.99867, 0.9999999, 1.0000000 | 0.595 … +1 |
| Third algorithm: signed crossings of a generic planar diagram, 296 random pairs | +1 every time | +1 |
| B meets A's plane (default pair) | y = 0.4142 and −2.4142; 0.5858 from A's centre | 0.414, −2.414, 0.586 |
| ∮A, south and north sections, colatitude 90° and 40° | π, −π; 5.54819, −0.73499; difference 2π | 2π cos²(ϑ/2), −2π sin²(ϑ/2) |
| Orientation of the stereographic chart, det[n, ∂X, ∂Y, ∂Z] | positive | "preserves orientation" |
| S³ distance between two fibres (brute force) | 1.031296 | half base angle 1.031296 |
| Lab range scan (415,837 states, every slider step, 401 frames) | worst |sum₁₂₈ − 1| = 4.4e-5; exactly one disc crossing in every state | within 1e-4 |
| Timing | build 0.7 ms mean, readouts 0.13 ms | under 8 ms |

## Citations

| Reference | Check | Result |
| --- | --- | --- |
| Hopf 1931, Math. Ann. 104, 637–665, doi 10.1007/BF01457962 | Crossref record | Confirmed. Body not read; content claim checked against Hilton's obituary. |
| Lyons 2003, Math. Mag. 76(2) 87–98, arXiv 2212.01642 | arXiv record and PDF text | Confirmed, including the linking of projected fibres. |
| Urbantke 2003, J. Geom. Phys. 46(2) 125–150 | Crossref; section titles | Confirmed; qubit and monopole are two of the seven. |
| Hatcher 2002 | Online contents page | Confirmed after rewording. |
| Ricca and Nipoti 2011, JKTR 20(10) 1325–1343 | Crossref record with abstract | Confirmed; 1833 date confirmed. |
| Nouv. Ann. Math. sér. 1, 7 (1848) 345–347 | Numdam record | Confirmed; Numdam lists Terquem as author, so citing the note without an author is right. |

## Gates (final state)

- vitest: 2 files, 30 tests passed.
- eslint on the five source files: exit 0. tsc: no errors in the unit's files.
- lint-prose: exit 0, 0 hard findings (2,035 words counted including frontmatter and alt text).
- check-diagram-coverage: exit 0. Stills re-rendered; `--check`: exit 0.
- `e2e.json` strings re-derived from `lesson.readouts` and unchanged.

## Unresolved

- Who first proved π₃(S²) ≅ ℤ is not stated because it was not confirmed.
- The Lab explainer is 252 words by the linter's count against a 250-word guide.
- Nothing was seen in a browser; WebGL framing is inferred from the SVG fallback previews.
- The Marques–Neves reference in a test comment was not checked online.
