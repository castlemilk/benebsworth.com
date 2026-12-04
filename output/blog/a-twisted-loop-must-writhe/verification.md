# Verification (2026-12-02)

## Claim → value → test

| Claim in essay | Value | Test (file: case) |
|---|---|---|
| Lk₀ of 1,050 bp; repeat if all twist | 100; 11.17 bp/turn | models: DNA numbers |
| Contour, E₀ | 357 nm; 2.765 kT | models: DNA numbers |
| Flat ring cost | 73 E₀ = 201.8 kT | models: timeline (default frame); lessons: essay numbers |
| Expansion coefficients | 9/8, 3π²/8, −3π/8 | models: second-order expansion (finite differences) |
| Threshold √3·A/C | 0.866, 1.155; wire 2.165 | models: second-order expansion |
| ΔLk −1 stays flat at C/A 1.5; leaves at 1.73→1.74; 0.31 nodes, 2.96 vs 3 at C/A 2 | as stated | models: keeps the circle below the threshold |
| Minimum at defaults | n 5.12, a 18.0, Wr −4.526, ΔTw −1.474, 26.35 = 22.01 + 4.35, 72.9 kT, share 0.75 | models: three quarters; default frame |
| Limbs 9.0 nm apart | 9.0 | models: default frame |
| Over-writhed | Wr −6.597, ΔTw +0.597 | models: default frame |
| Below-threshold still | 2.50 → 9.75; Wr −1.674, ΔTw +0.674 | lessons: essay numbers (energies via readout strings) |
| C/A 1.5 share; fat loop share | 0.68; 0.24 | models: three quarters |
| Relaxed ring wrung | Wr −0.786, ΔTw +0.786 | models: default frame |
| Boles 2.6:1 | 0.72 | models: three quarters (arithmetic only) |
| pBR322 | Lk₀ 415.3, ΔLk ≈ −25 | models: DNA numbers |
| Bryant 410 pN nm² | 100 nm | models: DNA numbers (arithmetic) |
| Wr = 0 planar and on a sphere; odd in n | < 1e-12, < 1e-6 | models: writhe |
| Lk = Tw + Wr | < 2e-4 over 36 cases; edge linking integer to 1e-9 (exact polygon) | models: CWF; linking number |
| Second writhe algorithm | Klenin–Langowski polygon; signed-crossing average over 400 directions | models: writhe |
| Third Gauss kernel (review) | Van Oosterom–Strackee solid angle: Wr(5.12, 18) to 4 decimals, edge linking −6 and +4 to 1e-9 | models: second-reader checks |
| Threshold is exact, not a bound | pure mode-2 ripple built without the family gives 4.5ε² + 6ζ², Wr = −3εζ, √3; mode 3 gives √8 | models: second-reader checks |
| Onset continuous in the family | no member below the flat ring at C/A 1.5, 1.7 (exact evaluation) | models: second-reader checks |
| Node share 5.12/6 | 0.85 | models: three quarters |

Not test-asserted (literature, not model output): 89% node count, 2 nm diameter, dates.

## Commands and results

- vitest (2 files): see final run in the hand-back.
- eslint on five files: exit 0, no warnings.
- tsc: no errors in supercoiling files.
- lint-prose --ci: exit 0, 0 hard findings (warnings only).
- check-diagram-coverage: exit 0, 2 sections with diagrams.
- render-graduate-studies --check: exit 0, 3 stills.

## Preview inspection

Viewed entry perspective, front and top, the plectoneme still and both plates. Scene: plectoneme centred, inside the frame (about ±2.7 units), five crossings readable, edges and rungs distinguishable, relaxed circle faint behind. Ribbon widened in review from 0.42 to 0.48 of the half-gap between the limbs at the default (now limited by 0.85 of the tightest radius of curvature at the end caps, so the edges stay regular); it cannot go wider without the edges folding at the caps. Top view is edge-on to the relaxed circle. Plates: curves, minimum tick, cursor and both text lines legible; spacing defect in the two summary lines fixed with dx offsets, then re-rendered. Plate x ticks are non-integer (1.9, 3.8, 5.7).

No browser run, per constraints.

## Review pass (second reader, 2026-12-02)

- vitest: 33 passed (24 model + 9 lesson). eslint exit 0. tsc: no errors in supercoiling files. lint-prose exit 0 (warnings only). diagram plan exit 0. stills re-rendered, `--check` exit 0.
- Timing after review (median / p95, machine under load): tick build+readouts 1.0 / 2.9 ms; plate 1.1 / 2.2 ms; a new slider value (landscape + frame + plate) 5.0 / 6.8 ms, down from 8.7 / 13.7 ms. The 130–160 ms table build happens once per page load, on the first model call, never on a slider move.
- Entry readouts unchanged: Wr −4.526 · ΔTw −1.474; −6.000 · edges link −6.000; 26.35 E₀ = 72.9 kT, limbs 9.0 nm apart; n = 5.12, Wr/ΔLk = 0.75; ring buckles above |ΔLk| = 0.866. e2e.json strings re-checked against `lesson.readouts` and the plate title (presets merge over defaults).
