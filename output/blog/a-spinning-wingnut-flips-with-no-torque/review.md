# Independent review: intermediate-axis (2026-12-02)

Verdict: ready with caveats. The model, lesson and plate are correct and were not changed. Five prose defects fixed, one test added.

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium (physics wording) | "At mid-flip … the handle is rotating about its crossbar at the full spin rate." | Direct integration gives ω = (−1.000, 0, 0.674) Ω at mid-flip. ω3 is at its peak, so the rotation axis is 34.0° off the crossbar and \|ω\| = 1.206 Ω. The plate shows the ω3 pulse. | Sentence rewritten with ω3 = 0.674 Ω and the 34.0° figure. New model test "still spins about the normal at mid-flip…". |
| Medium (voice rule) | "They are exact circles, which surprised me the first time I plotted them." Invented lived experience. | Contract: no invented anecdotes or experience. | Replaced with the reason (a central plane cuts a sphere in a great circle) and the statement that the same curves are ellipses in ω components. |
| Medium (citation) | "Bracewell and Garriott published the energy argument that year" and the reading-list gloss "Why energy loss sends a spinning satellite to its axis of largest moment". | Nobody has read the paper (Nature redirects to a login). Only the Crossref record and Lienhard's secondary account are available. | Body and reading list now state only that the paper appeared in Nature in September 1958, seven months after launch. |
| Low | "nobody has ever thrown a racket cleanly about that axis". Unverifiable absolute. | — | Reworded: a racket thrown about that axis does not stay on it. |
| Low | "the flip itself … takes the same few turns every time". | Switch of ω2 from +0.9 Ω to −0.9 Ω takes 2.94/(2π × 0.674) = 0.69 turns, not "a few". | Reworded without a number: "is as quick every time". |
| Low | Dzhanibekov sentence added "drift across the cabin", a detail in no source found. | Wikipedia: "T-handle nut"; COMSOL/Labroots: wingnut spun then flipped. | Detail removed. "The story usually told" hedge kept. |

Not defects, checked on request:

- Separatrix. Equation 3 is a pair of planes through the origin of L-space, so on the sphere \|L\| = const it is exactly two great circles. The scene draws the L sphere (legend: "Momentum sphere in the body frame"), so wording and picture agree. In ω-space the curves are planar ellipses (semi-axes 1/I2 = 0.125 and 0.151 for 3 : 8 : 11); the essay now says so.
- "Per turn". The essay and the lesson limitation define a turn as 2π/Ω with Ω = L/I of the spun axis, a nominal constant. In the linear regime ω2 = Ω to second order, so the ×69.1 figure is a true per-rotation factor there.
- 3 : 8 : 11. Brute-force point masses on two thin rods (stem = half the crossbar) give 3.0000 : 8.0000 : 11.0000 in units of ρa³/12. I1 + I2 = I3 exactly: the triangle inequality holds with equality, as it must for a planar body, and the T is planar.
- Symmetric limits. I1 = I2 (stem 1.4274): λ = 0, steady precession. I2 = I3 is not reachable for a flat T.
- Lab-frame attitude. Quaternion kinematics q̇ = ½ q ⊗ (0, ω_body), rotation formula and the three initial attitudes checked by hand; tests hold lab-frame L to 1e-7.

## Independent recomputation

Script: `work/intermediate-axis/review/indep.mjs` (own RK4 on dL/dt = L × ω, 20,000 steps per turn; own midpoint quadrature for K; no imports from the model).

| Quantity | Mine | Essay / Lab |
| --- | --- | --- |
| λ/Ω = √(5/11) | 0.67420 | 0.674 |
| e^{2πλ/Ω} | 69.139 | 69.1 |
| Growth measured over turn 1 → 2 from 10⁻⁴° | 69.129 | 69.1 |
| Flip interval, zero crossings of L2: 0.01°, 0.1°, 1°, 10° | 4.7043, 3.6171, 2.5302, 1.4516 turns | 4.70, 3.62, 2.53, 1.45 |
| k′ exact (L&L formula), approximate | 0.018826, 0.018827 | 0.0188 |
| K by quadrature; ln(4/k′) | 5.35921; 5.35882 | 5.359; 5.359 |
| 2K/n in turns | 2.53018 | 2.53 |
| Mid-flip | 1.2651 turns; L = (−0.375, 0, 0.927); ω1 = −0.9998 Ω; ω3 = 0.6742 Ω | 90.0° after 1.27 turns |
| Separatrix angle from e3 | 22.024° | 22.0° |
| 0.01° reaches 1° | 1.2329 turns | 1.23 |
| Axis 1: cone, wobble period | 0.9270° to 1.0000°, 1.4835 turns | 0.93° to 1.00°, 1.48 |
| Axis 3: cone, wobble period | 0.3750° to 1.0000°, 1.0001 turns | 0.37° to 1.00°, 1 |
| Stem 1.4 | 7.586 : 8 : 15.586, ×2.783, 8.3725 turns | 7.59 : 8.00 : 15.59, ×2.78, 8.37 |
| Per decade | 1.0871 turns | 1.09 |
| Rigid Earth | 304.46 sidereal days | about 304 days |

## Citations

| Reference | Result |
| --- | --- |
| Ashbaugh, Chicone, Cushman, J. Dyn. Diff. Eq. 3(1), 67–85 (1991) | Crossref confirmed. Pages 67–68 read: half-twist about the handle, intermediate axis. Supports the reading-list gloss. |
| Bracewell and Garriott, Nature 182, 760–762 (20 Sept 1958) | Crossref confirmed. Content unread; claim reduced to existence and date. |
| Montgomery, Am. J. Phys. 59(5), 394–398 (1991) | Crossref record and abstract read: "a geometric part and a dynamic part". Supports the sentence. Kept. |
| Tuleja, Gazovic, Tomori, Hanc, Am. J. Phys. 75(3), 240–244 (2007) | Crossref record and abstract read: two-to-one wobble to spin. Kept. |
| Brizard, Eur. J. Phys. 30(4), 729–750 (2009), arXiv:0711.4064 | arXiv and Crossref confirmed; abstract names the force-free asymmetric top. |
| Poinsot, JMPA sér. 1, t. 16 (1851), pp. 9–129 | Numdam record fetched. Text unread; essay attributes only the geometric picture, dated 1834. |
| Landau and Lifshitz, Mechanics, 3rd ed. (1976), §37 | No copy checked. 1976 corroborated by Ashbaugh's reference list; the period and modulus formulas the test attributes to §37 reproduce my direct integration. |
| Explorer 1 | Wikipedia: designed to spin about its long axis, four flexible whips, energy dissipation. Lienhard: flipped after one orbit. "Soon after reaching orbit" stands. |
| Dzhanibekov, 1985, Salyut 7 (Soyuz T-13) | Secondary sources only; they disagree on wingnut vs T-handle nut. Hedge kept. |

## Lab

Previews rendered to `work/intermediate-axis/review/preview/` and inspected: entry perspective, front, top, plate, and the three stills. Subject centred and inside the frame in all three views; top view shows the separatrix as an X that the front view hides; plate labels neither clip nor collide; cursor and readouts agree. Readouts and plate titles dumped for defaults, four presets and four stops: all labelled with units, all match the essay and `e2e.json`. Timing: build 0.003 to 0.012 ms warm, about 1.5 ms on a fresh slider value; readouts under 0.01 ms. 34 lines, 600 triangles, 7 points.

Observation, not changed: on the stable-axis presets the stop names "Mid-flip" and "Inverted" refer to the intermediate-axis reference run, as the limitation text says.

## Links

`/blog/a-gyroscope-falls-sideways/` and `/blog/a-loop-on-a-sphere-turns-an-arrow/` exist with `release: true`; `/lab/gyroscope/` is in the catalogue. The explainer does not link to the essay.

## Gates (final state)

- vitest: 2 files, 58 passed (40 model, 18 lesson).
- eslint on the five code files: exit 0. tsc: no errors in unit files.
- lint-prose: 0 hard findings, exit 0. Em-dashes in the essay: 0.
- check-diagram-coverage: exit 0, 3 sections with diagrams.
- render-graduate-studies --check: exit 0, 3 stills (model, lesson and plate unchanged, so no re-render).

Entry readouts: 3.00 : 8.00 : 11.00 · unstable: tilt grows ×69.1 per turn (λ/Ω = 0.674) · one every 2.53 turns, from K(k) = 5.359 · 90.0° after 1.27 turns.
