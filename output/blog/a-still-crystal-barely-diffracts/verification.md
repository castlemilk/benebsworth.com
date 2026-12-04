# Verification

Tests: `lib/lab/spatial/models/ewald-sphere.test.ts` (M) and `lib/lab/spatial/lessons/ewald-sphere.test.ts` (L).

| Claim in the essay | Value | Asserted in |
| --- | --- | --- |
| Cu Kα1, Mo Kα1 wavelengths | 1.5406 Å, 0.7093 Å | M "places low-index powder lines" |
| Copper reflections inside the limiting sphere, families, d limit | 112, 8, d ≥ 0.770 Å | M "counts 112 copper…", M "puts copper 111…" |
| Copper 111 d, sin θ, 2θ | 2.0871 Å, 0.36908, 43.32° | M "places low-index…", "puts copper 111…" |
| First lines of bcc and fcc | 110, 200, 211; 111, 200, 220 | M "reproduces the first lines" |
| Sum of d, ⟨n⟩ at τ 0.002 and 0.0002 | 122.1 Å, 0.244, 0.024 | M "excites nothing in a perfect crystal…" |
| About one random orientation in five lit; zero for a perfect crystal | 0.19 to 0.23 | M Monte Carlo test |
| Crossing cosine and angles for 111 | −0.4520; 71.87°, 198.13° | M "puts copper 111…" |
| Nearest miss along [100] | 0.0688 Å⁻¹ | M electrons test, L readouts |
| Full turn: recorded, blind, percentage | 68, 44, 60.7% | M "records 68…", "sweeps a horn torus", L |
| Per-family record (200 4/6, 311 16/24, 331 and 420 8/24) | as stated | M "records 68…" |
| Horn torus fraction | 3π/16 = 0.589 | M quadrature and dense-lattice test |
| Lit fraction of the turn | 12.5% (τ 0.002), 1.25% (τ 0.0002) | M "is lit for 12.5%…" (brute-force scan) |
| Electron wavelength, radius, ratio a/λ | 0.02508 Å, 39.87 Å⁻¹, 144 | M "gives the relativistic electron wavelength" |
| s for 002 and 024; lit radius; 20 lit as 4, 4, 4, 8 | 0.0038, 0.0192 Å⁻¹; 1.26 Å⁻¹; 20 | M electrons tests |
| Electron limiting-sphere count | 25,087,076 = 2.51 × 10⁷ | M counts, L readouts |
| X-ray sphere radius | 0.649 Å⁻¹ | M "puts copper 111…" |
| Bragg cut-off 2d111 | 4.174 Å | M "has no Bragg angle…" |
| Lab readout strings | exact | L "reports readouts…", "renders a plate…" |
| 112 counts hkl and its opposite separately, origin excluded | 56 Friedel pairs, never lit together | M "counts hkl and its opposite…" |
| Electrons within 3 Å⁻¹: crossing vs excited | 1,352 cross, 1,356 excited (00±2, 00±4 stay inside τ) | M "separates reflections that cross…", L readouts |
| Entry stop label is true under every preset | "Turned 71.87°" | L "names the entry stop by its angle…" |

Commands run (final state):
- `npx vitest run` on both files: 33 passed, 0 failed (after review; 30 before).
- `npx eslint` on the five source files: exit 0, no warnings.
- `npx tsc --noEmit -p .` filtered to ewald-sphere: no errors.
- `node scripts/lint-prose.mjs --files … --ci`: exit 0, 0 hard findings (advisory warnings only).
- `node scripts/check-diagram-coverage.mjs …/diagram-plan.json`: exit 0, 3 sections with diagrams.
- `node --import tsx scripts/render-graduate-studies.mts --check ewald-sphere`: exit 0.
- Both MDX files compile with @mdx-js/mdx plus remark-gfm and remark-math.

Previews inspected (PNG, via the SVG fallback projection): entry perspective, front and top; entry plate; all three stills. Scene is centred on the lattice origin with the limiting sphere inside the frame; amber, teal and white dots are distinguishable; the electron cap reads as a flat disc. First plate pass had two label collisions ("absent in F" over the subtitle, track caption over "360°"); both fixed and re-checked. Bars 200 and 222 carry no hkl label because they sit within 11 px of 111 and 311.

Not verified: the WebGL renderer, the workbench in a browser, phone width and themes (no browser allowed). In the top view lattice columns overlap, so it shows fewer dots than exist. During play at 30 fps a 0.002 Å⁻¹ excitation window lasts about one frame, so amber flashes can be skipped; teal colouring and the plate are computed analytically and do not depend on frame sampling.
