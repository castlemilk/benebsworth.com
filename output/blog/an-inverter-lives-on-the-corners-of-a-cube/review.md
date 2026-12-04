# Second-reader review: space-vector / An inverter lives on the corners of a cube

Reviewed 2026-12-02. Verdict: ready. No defect in the model, lesson or plate; five wording fixes in the essay; two tests added.

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium | "The offset z ... drives bearing and leakage currents through stray capacitance." The low-frequency offset (150 Hz at a 50 Hz fundamental) is not what drives bearing currents; the switching-frequency common-mode steps are, and they exist with z = 0. | Common-mode level of a switch state is (a+b+c)/3 V_dc; neighbouring states differ by exactly V_dc/3 (all 12 edges). | Sentence rewritten to say the neutral steps by V_dc/3 at every commutation whatever z is. New test asserts the 1/3 step. |
| Low | "Every modern drive" uses non-sinusoidal references: an unhedged universal. | Not checkable. | "Almost every modern drive". |
| Low | Opening quotes 331 V and 382 V "from a 400 V supply" without the rectifier assumption that makes the numbers true (it arrived 1,800 words later). | 3√2/π × 400 = 540.2 V bus; 330.8 V and 382.0 V. | "through a diode rectifier" added to the opening. |
| Low | "which is why the offset is a third harmonic": the min-max offset is a triangular wave, third harmonic plus higher triplens. | Model test finds 0.2067 M at n = 3, not the whole signal. | "mostly third harmonic". |
| Low | Six-step described as "each leg switches once per cycle". | Each leg switches up once and down once. | "switches up and down once per cycle". |
| Test gap | Nothing guarded the claim (model doc comment, essay callout) that one sixth is the coefficient that reaches 2/√3, nor distinguished it from one quarter. | Independent scan: limit 1.15470 at k = 1/6, 1.12226 at k = 1/4, below 2/√3 for every other k tried. | Test "is maximised at one sixth…" added. One quarter is not mentioned in the essay, correctly. |

Checked and found sound: Clarke scaling (amplitude-invariant 2/3 everywhere: model, plate, scene top view, eq. 2; active vectors 2/3, reference radius M/2, inradii 1/2 and 1/√3); the "% of six-step" figure (see below); sector convention (sector k covers (k−1)·60° ≤ θ < k·60°, documented in the model, exact boundaries biased into the sector they open, so the 60° stop reads sector 2 with T2 = 0 and 359.9996° reads sector 6; θ = 360° wraps to sector 1); legend covers all seven scene colours; links (both related essays are `release: true`, both Labs exist, the explainer does not link to the essay); no em-dashes; prose not padded, so not trimmed.

## Independent recomputation (`work/space-vector/review/indep.mjs`, no imports from the unit)

| Quantity | Mine | Essay / Lab |
| --- | --- | --- |
| Linear limit by θ scan + bisection: sine, 1/6 third harmonic, min-max, (1/4 third harmonic) | 1.00000, 1.15470, 1.15470, (1.12226) | 1, 1.1547, 1.1547 |
| Duties at M = 1.1, θ = 0: sine / min-max / third harmonic | 1.05, 0.225, 0.225 / 0.9125, 0.0875, 0.0875 / 0.9583, 0.1333, 0.1333 | same |
| Peak min-max duty at M = 1.1 (36,000-point scan) | 0.976314 | 0.9763 |
| Dwell fractions by solving T1·V1 + T2·V2 = V_ref as a 2×2 system (no sine formula) | 0.825 / 0 / 0.175 at 0°; 0.4763 / 0.4763 / 0.0474 at 30°; 0.5 / 0.5 / 0 at M = 2/√3, 30° | same |
| Dwell-rebuilt duties with equal zero split vs min-max carrier duties, 27 M × 720 θ | worst difference 5.6e-16 | identity claimed |
| Line-to-line fundamental at M = 1.1 (20,000-point Fourier sum) | 0.95263 V_dc for third harmonic and min-max; clipped sine 0.92171, 3.25% short, fifth 2.08%, seventh 1.18% | 0.953; 0.922, 3.2%, 2.1% |
| Six-step fundamentals by Fourier sum of the square-wave states | phase 0.63662, line-to-line 1.10265 V_dc | 2/π, 2√3/π |
| Share of six-step at M = 1.1 | 86.39% against the phase fundamental AND against the line-to-line one (the ratio is the same, both scale by √3) | 86.4% |
| Sine and space-vector limits as a share of six-step | 78.54%, 90.69% | 78.5%, 90.7% |
| Overdriven sine outside the cube | 6 stretches, 82.07% of the cycle | 6, 82% |
| 400 V supply | bus 540.19 V; 330.8 V (82.7%) and 382.0 V (95.5%) | 540, 331 (83%), 382 (95%) |
| Hexagon inradii in Clarke units | slice 0.5000, shadow 0.5774 | 1/2, 0.577 |

## Citations

All five linked DOIs re-queried on Crossref and match (van der Broeck 1988 TIA 24(1):142-150; Hava 1999 TPEL 14(1):49-61; Zhou and Wang 2002 TIE 49(1):186-196; Houldsworth and Grant 1984 TIA IA-20(5):1224-1228; Holmes and Lipo 2003). Not confirmed from full text: Houldsworth and Grant's one-sixth coefficient (the essay does not attribute it), and van der Broeck's dwell formula as printed (re-derived independently here by a 2×2 solve). The 78.5% / 90.7% sentence names Hava, Kerkman and Lipo; the author read those figures in the 1998 TIA paper, while the reading list links the 1999 TPEL paper by the same authors, which uses the same modulation-index definition.

## Lab

Fresh previews rendered to `work/space-vector/review/preview/` and opened (entry perspective, front, top, entry plate, limit plate, duty-cube still). Cube centred and inside the frame from all three cameras; top view is the hexagon with α right and β up, agreeing with the plate; front view shows the three-lobed path against the flat sine circle, which the top view hides. Plate legible, no clipped or colliding labels; its title and marker agree with the readouts at every preset × stop (15 combinations dumped by `readouts.mts`). Timing over 300 settings: build 1.4 ms worst on a cache miss, 0.2 ms cached; readouts 0.03 ms. 63 lines, 11 points, 1 surface. Not seen: the live WebGL scene (no browser allowed).

## Gates (final state)

- vitest: 2 files, 44 passed (29 model, 15 lesson)
- eslint on the five code files: exit 0
- tsc: no errors in this unit's files
- lint-prose: 0 hard findings (essay 2,338 words counted, 28 style warnings; explainer 240 words, 3)
- check-diagram-coverage: exit 0, 3 sections with diagrams
- render-graduate-studies --check space-vector: exit 0, 3 stills (model, lesson and plate untouched, so no re-render and `e2e.json` unchanged)
