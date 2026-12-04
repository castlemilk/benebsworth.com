# Independent review: belt-trick / two-full-turns-undo-themselves (2026-12-02)

Verdict: ready with caveats. The mathematics, the model and the citations hold up under independent recomputation. One false statement in the essay and a few loose phrasings were fixed.

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium (science, prose) | Equation 4's caption said the twist falls from N to 0 "without ever being a whole number in between". For N = 2 it is exactly 1 turn at s = 0.416. | 2 cos³(πs/2) = 1 at s = (2/π) acos(2^(−1/3)) = 0.4163; own quadrature gives 1.00000 there. | Caption and the following sentence corrected; new model test "passes through a whole turn of twist". |
| Low (precision) | The "food for thought" callout said the family in equation (1) deforms the one-turn loop into its reverse. Equation (1) as a whole does not; its second factor R_n(2πt) does, as a based homotopy. | R_n(s)(2πt) is a loop at the identity for every s, equals R_z(2πt) at s = 0 and R_z(−2πt) at s = 1. | Callout reworded to name the second factor and the fixed ends. |
| Low (precision) | Warning callout said a different frame gives a different motion "for the same loop in SO(3)". The conjugated loop is a different loop in the same class. | A⁻¹γA ≠ γ in general. | Reworded: "a conjugate loop in the same class". |
| Low (wording) | "leaving the boundary at stations 0.25 and 0.75" (the loop reaches the boundary there); alt text called the s = 0.5 curve in the ball a circle (it is an oval, about 14% wider than tall in the section). | Plate at s = 0.5. | "reaching the boundary"; "closed curve". |
| Low (plate) | The "identity" label was struck through by the dashed antipode chords in the two-turn still. | Preview of two-turns. | Paper-coloured halo behind the label; stills re-rendered. |
| Note (not changed) | In the fallback previews the belt is small at the entry frame and the lower third of the stage is empty. The fallback ignores `cameraDistance`, so the WebGL framing could not be judged and was left at 8.5. | entry-perspective preview. | None. Worth a look in the browser. |

## The points the orchestrator asked about

- Conjugated family is a legitimate based homotopy. γ′_s(t) = R_y(−β(s)) γ_s(t) R_y(β(s)) with β = 3πs/2. At t = 0 and, for even N, at t = 1 the bare frame is the identity and so is its conjugate: own matrices (Taylor-series exponential, not Rodrigues) give a maximum end-frame deviation of 3.1e-14 over 201 values of s for N = 2 and 4. β(0) = 0, so s = 0 is still R_z(4πt) (2.1e-15); at s = 1 every frame is the identity (4.2e-14). For N = 1 the end frame R_y(−2πs) commutes with the gauge, so it is unchanged (2.5e-14).
- Author's correction of the brief is right: the one-turn end-frame error is 2π·min(s, 1−s), positive only for 0 < s < 1 and zero at s = 1, where the buckle has turned a full 360°.
- Embeddedness test is real. A second algorithm (triangle against triangle, both directions, 150 segments, own centreline by Simpson quadrature) finds no intersection in the drawn gauge on 201 values of s for N = 1 and N = 2, none on 1,001 values for N = 2, and reproduces the ungauged crossing window s = 0.28 to 0.37 (19 contiguous samples). Minimum centreline clearance in the drawn gauge is 0.140 belt lengths (N = 2, s = 0.40) against a strip width of 0.10. A clearance test was added.
- Topology: lift by continuation from my own matrices ends at +1 for N = 2 at every s and at −cos πs for N = 1; sign changes of w are 2 then 0 (N = 2) and 1 then 0 (N = 1), switching by tangency at s = ½. The essay's parity statement is restricted to closed loops and the Lab prints "open path" when the end frame is not ±1. Correct as stated.

## Independent recomputations (work/belt-trick/review/independent.mts)

| Quantity | Mine | Model / essay |
| --- | --- | --- |
| Model frames vs own, 41 × 41 grid, N = 1, 2 | max difference 4.2e-14 | — |
| Twist, N = 2, s = 0, 0.25, 0.5, 0.75, 1 | 2.00000, 1.57716, 0.70711, 0.11209, 0.00000 | 2.000, 1.577, 0.707, —, 0.000 |
| Twist, N = 1, s = 0.5 | 0.35355 | 0.354 |
| Buckle at s = ½, drawn / ungauged | (0.25, 0, −0.25), 0.3536 / (0.5, 0, 0) | same |
| Quarter rung at s = ½ | R_z(90°)R_x(90°): x → y → z → x, 120° about (1,1,1)/√3; gauged axis (−0.8165, 0.5774, 0) | same |
| Field integral, 4π at 2,200 m/s | 0.1509 mT m | 0.151 mT m |
| 716.8 ± 3.8° against 720° / 360° | 0.84 σ / 93.9 σ | "within one standard error" |
| build / readouts time | mean 0.19 ms, worst 1.4 ms / worst 0.03 ms | under budget |

## Citations

| Reference | Result |
| --- | --- |
| Rauch et al., Phys. Lett. A 54, 425–427 (1975) | Crossref: title, six authors, volume, pages match. |
| Werner, Colella, Overhauser, Eagen, PRL 35, 1053 (1975) | Crossref match. Abstract confirms a direct observation of the sign reversal. The essay quotes no number from it. |
| Rauch, Wilfing, Bauspiess, Bonse, Z. Phys. B 29, 281–284 (1978) | Crossref match; 716.8 ± 3.8° is in the publisher's abstract. Full text not read. |
| Staley, arXiv:1001.1778, Eur. J. Phys. 31, 467–478 (2010) | arXiv page confirms. |
| Bolker, Amer. Math. Monthly 80, 977–984 (1973) | DOI 10.2307/2318771 resolves; Crossref match. |
| MTW chapter 41 | Section number not confirmed from the book; the essay cites the chapter only, which is safe. |
| Neutron gyromagnetic ratio | NIST, 2022 CODATA: 1.832 471 74(43) × 10⁸ s⁻¹ T⁻¹. Matches the constant. |

## Links

`/lab/bloch-sphere/` is in `lib/lab/registry.ts`; `/blog/every-qubit-gate-is-a-rotation/` and `/blog/a-loop-on-a-sphere-turns-an-arrow/` exist with `release: true` and no draft flag. The explainer does not link to the essay.

## Gates (final state)

- vitest: 2 files, 33 tests pass (2 added).
- eslint: 0 issues. tsc: no errors in the unit's files.
- lint-prose `--ci`: exit 0, warnings only. Diagram plan: exit 0, 3 sections with diagrams.
- Stills re-rendered after the plate change; `--check belt-trick`: exit 0.
- Readouts unchanged, so `e2e.json` stands; its strings were re-derived from `lesson.readouts` and match.

## Not verified

No browser run: WebGL framing, themes and narrow viewports. Full texts of the three neutron papers and of Bolker were not read.
