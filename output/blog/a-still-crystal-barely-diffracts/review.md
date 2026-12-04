# Independent review: ewald-sphere / a-still-crystal-barely-diffracts

Reviewed 2026-12-02. Scratch scripts: `work/ewald-sphere/review/{indep.mjs,readouts.mts,e2e-check.mts}`.

## Findings

| Severity | What was wrong | Evidence | Change |
| --- | --- | --- | --- |
| Medium (history) | Essay said the construction was one "Paul Ewald published in 1921". The sphere of reflection dates from 1913; the 1921 paper is the full exposition. | Dictionary of Scientific Biography: "he invented the 'sphere of reflection' (1913)", listing Phys. Z. 14 (1913) 465-472. | Essay now says "introduced in 1913 and set out in full in 1921"; 1913 paper added to the reading list without a URL; explainer wording adjusted. |
| Medium (Lab) | Stop label "Cu 111 on the sphere" was shown under every preset, but is true only for copper in Cu Kα1. | Readouts at that stop: iron "0 · nearest 121 misses by 0.0079 Å⁻¹"; Cu/Mo "0 · nearest −284"; electrons "10 · lowest 002". | Stop renamed "Turned 71.87°" (exported `ENTRY_STOP`); essay and explainer updated and the essay says why. New lesson test. |
| Medium (Lab) | Whole-turn readout said "N of M cross", but counted reflections excited within τ. For electrons these differ. | Independent sign-change scan: 1,352 cross; model reported 1,356. The extra four are 00±2 and 00±4, on the axis and inside τ = 0.02 Å⁻¹ at every angle. | Readout word changed to "excited"; tests and `e2e.json` updated; new model test pins 1,352 vs 1,356 and the four extras. X-ray counts agree (68) at τ 0.5 to 30. |
| Medium (prose) | Blind region described as "a cusp hugging the rotation axis". It is 41% of the limiting sphere and at radius 2/λ only the equator is reachable. | Reachability needs sin ψ ≥ Gλ/2 (ψ from the axis). | Sentence rewritten to say the cusp widens with G. |
| Low (science) | "rescatters within a few tens of ångströms": unsourced and shorter than extinction distances for strong low-order reflections. | No source in `sources.md`. | Number removed; sentence now qualitative. |
| Low (clarity) | Opening says "one per plane" but 112 counts hkl and its opposite separately. | 56 Friedel pairs; origin excluded. | Clause added where 112 is introduced; new model test (pairs present, never on the sphere together: opposite misses by √(1/λ² + 2G²) − 1/λ ≥ 0.289 Å⁻¹). |
| Low (notes) | Lattice-parameter source unknown. | WebElements: Cu 361.49 pm (Straumanis & Yu 1969), Fe 286.65 pm (Kohlhaas et al. 1967), Al 404.95 pm (Witt 1967). | `sources.md` and the test comment updated. |

## Independent recomputation (no model imports)

| Quantity | Mine | Author |
| --- | --- | --- |
| Cu allowed reflections inside 2/λ, families | 112, 8 | 112, 8 |
| Volume estimate | 108.2 | 108 |
| Fe (bcc) count; Cu with Mo Kα1 | 86; 1,066 | 86; 1,066 |
| 2θ Cu 111, Fe 110, Al 111 | 43.318°, 44.672°, 38.474° | 43.32°, brief anchors |
| 111 crossing angle (bisection on explicit rotation matrix) | 71.874° | 71.87° |
| On the sphere at 71.87° | 111 and 11−1 only; next nearest misses by 0.0093 Å⁻¹ | 2 |
| Crossing in a full turn (sign-change scan, 360,000 steps) | 68 | 68 |
| Lit fraction, τ = 0.002 and 0.0002 Å⁻¹ | 12.48%, 1.248% | 12.5%, 1.25% |
| Horn torus / limiting sphere (4 × 10⁶ Monte Carlo points) | 0.5888 | 3π/16 = 0.5890 |
| Random orientation, τ = 0.002: mean excited; P(any) | 0.2432; 0.221 | 0.244; "about one in five" |
| τ Σd | 0.2442 (Σd = 122.1 Å) | 0.244 |
| λ at 200 kV (relativistic; non-relativistic) | 0.0250793 Å; 0.0274237 Å | 0.02508 Å |
| 1/λ; a/λ | 39.873 Å⁻¹; 144.14 | 39.87; 144 |
| s for 002, 024, 044 along [100] | 0.00384, 0.01919, 0.03070 Å⁻¹ | 0.0038, 0.0192 |
| Lit along [100], τ = 0.02 | 20 (4 + 4 + 4 + 8, all h = 0) | 20 |
| Electrons within 3 Å⁻¹; crossing in a turn | 1,362; 1,352 | 1,362; reported 1,356 as "cross" (fixed) |
| Electron limiting-sphere estimate | 2.509 × 10⁷ | 25,087,076 exact |
| Nearest miss, X-rays along [100] | 0.06878 Å⁻¹ (−4 ±2 0 and −4 0 ±2) | 0.0688 |

The τd probability was re-derived: |s| ≤ τ bounds the beam component of G to an interval of width exactly 2τ, so the zone fraction is τ/G. Conventions (right-handed turn about +y, b* along −z at φ = 0) are consistent between the model and my rotation matrix.

## Citations

- Ewald 1921, FKL 1913, Bernal 1926, Dauter 1999: DOI, authors, journal, volume and pages confirmed via Crossref.
- Bragg 1913: title "…by a Crystal", Proc. Camb. Phil. Soc. 17, 43-57, confirmed from the Crossref record of the 1966 reprint. No DOI for the original; left without a URL.
- Ewald 1913: confirmed from a secondary source only (DSB); cited without a URL.
- Not verified: the IUCr dictionary page (HTTP 403); the primary lattice-parameter papers; a four-figure printed table for the electron wavelength (independently recomputed; 9.3% relativistic shift matches a published figure).

## Lab as seen

Previews rendered to `work/ewald-sphere/review/preview/` and inspected: entry perspective, entry front, entry plate, rotation-record plate, electron still. Entry frame shows two amber points on the rose sphere with beams from the centre; plate marker and counts agree with the readouts. `build` and `readouts` average under 0.1 ms at every preset and stop. Not inspected: the top view; nothing in a browser.

## Gates (final)

- vitest, both files: 33 passed, 0 failed.
- eslint on the five source files: exit 0. tsc: no errors in unit files.
- lint-prose: exit 0, 0 hard findings. diagram coverage: exit 0. stills re-rendered, `--check` exit 0.
- `e2e.json` strings replayed against `lesson.readouts` and the plate: 0 mismatches.
