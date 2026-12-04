# Verification: An inverter lives on the corners of a cube

Tests: `M` = `lib/lab/spatial/models/space-vector.test.ts`, `L` = `lib/lab/spatial/lessons/space-vector.test.ts`.

## Quantitative claims

| Claim in the essay | Value | Asserting test |
| --- | --- | --- |
| Eight switch states; active states at radius 2/3, 60° apart; zero states at the centre | 2/3 | M "sends the six active corners to vectors of length 2/3 V_dc at 60° spacing…" |
| Each edge joins states differing in one leg | 12 edges | M "joins only states that differ in one leg" |
| Extra voltage | 2/√3 = 1.1547, 15.47% | M "measures both inscribed radii by bisection…", "leaves the cube exactly when M passes the scheme limit" |
| Sine PWM stays in the mid-plane, d0 = 1/2 | duties sum to 3/2 | M "reproduces the worked frame at M = 1.1 and θ = 0" |
| Mid-plane section corners are edge midpoints such as (1, ½, 0); inscribed radius 1/2 | 0.5 | M "cuts the mid-plane through six edge midpoints…", "measures both inscribed radii…" |
| Shadow inscribed radius; scale 2/√3; one third more area; turned 30° | 0.577, 1.1547, 4/3 | M "measures both inscribed radii…", "cuts the mid-plane…" (corner angles 30° + 60°k) |
| Reference is a circle of radius M/2 whatever z does | same α-β for all schemes | M "moves the duty point only along the diagonal" |
| M = 1.1, θ = 0 sine duties | 1.05, 0.225, 0.225 | M "reproduces the worked frame…"; L "reports each preset…" |
| Min-max offset and duties at that frame | z = −M/8 = −0.1375; 0.9125, 0.0875, 0.0875 | M "reproduces the worked frame…", "swings the zero sequence by M/8…"; L "opens on the worked frame" |
| Leg a minus leg b unchanged | 0.825 | M "reproduces the worked frame…" |
| Heights: state 100 at 1/3, 110 at 2/3, min-max point at 0.3625 | 1/3, 2/3, 0.3625 | M "shrinks the section to a triangle…", "reproduces the worked frame…" |
| Peak duty ½ + √3M/4, 0.9763 at M = 1.1 | 0.9763 | M "has the peak duties the closed forms give"; L "opens on the worked frame" |
| Line-to-line fundamental √3M/2, exactly V_dc at the limit | 0.953 at 1.1, 1.000 at 1.1547 | M "gives a line-to-line fundamental of √3M/2 V_dc for every scheme, by numerical Fourier integral"; L "reports each preset…" |
| Overdriven sine outside the cube in six stretches covering 82% of the cycle | 6, 82% | L "keeps the min-max path inside…", "splits a path exactly where it crosses a face" |
| Clipped sine delivers 0.922 of 0.953 V_dc, 3.2% short, fifth harmonic 2.1% | 0.9217, 3.2%, 2.1% | M "loses fundamental and gains a fifth harmonic…", "tiles the cube…" (3.2%) |
| Dwell fractions, eq. 5; M = 1.1: 0.825 / 0 / 0.175 at 0°, 0.476 / 0.476 / 0.047 at 30° | as stated | M "matches the published sector-1 expressions and the worked numbers", "rebuilds the reference vector from T1·V1 + T2·V2" |
| Sorting identity, eq. 6; even sectors swap roles | exact | M "agrees with the sort-only decomposition for every scheme…", "numbers the sectors anticlockwise…" |
| Six tetrahedra of volume 1/6 tile the cube | 1/6 | M "tiles the cube with six sector tetrahedra…" |
| Equal zero split is the min-max rule | exact | M "is the carrier min-max scheme…" |
| DPWM1 duties at the frame; each leg clamped a third of the cycle | 1, 0.175, 0.175; 1/3 | M "reproduces the worked frame…", "parks each DPWM1 leg on a rail for one third of the cycle"; L "reports each preset…" |
| Third harmonic M/6: duties and limit | 0.9583, 0.1333, 0.1333; 1.1547 | M "reproduces the worked frame…", "leaves the cube exactly…"; L "reports each preset…" |
| At the limit and 30°: T1 = T2 = 0.5, T0 = 0, duties 1 / 0.5 / 0 on the 100-110 edge midpoint | as stated | M "runs out of zero time at mid-sector exactly at M = 2/√3…"; L "reports each preset…" |
| M → 0: centre of the cube, zero states half each | exact | M "collapses to the cube centre…" |
| Six-step phase fundamental (2/π)V_dc; 78.5% and 90.7% | 0.6366, 78.54%, 90.69% | M "reproduces six-step operation and the two utilisation figures" |
| 400 V supply: 540 V bus, 331 V (83%) and 382 V (95%) | as stated | M "turns the limits into volts for a 400 V supply" |
| Neutral steps by V_dc/3 at every commutation (added in review) | 1/3 | M "steps the common-mode voltage by V_dc/3 between neighbouring switch states" |
| One-sixth third harmonic is the coefficient that reaches 2/√3 (one quarter reaches only 1.122) | 1.1547, 1.1223 | M "is maximised at one sixth…" |
| Three-level states | 27 | M "tiles the cube…" |
| Lab readout strings quoted in the essay and explainer | exact strings | L "opens on the worked frame of the essay", "reports each preset the way the essay quotes it"; plate titles in L "states the entry measurement in its title…" |

## Commands (run from SITE, final pass)

| Command | Result |
| --- | --- |
| `npx vitest run lib/lab/spatial/models/space-vector.test.ts lib/lab/spatial/lessons/space-vector.test.ts` | 2 files, 44 tests passed (29 model, 15 lesson) after the second-reader pass |
| `npx eslint` on the five code files | exit 0, no warnings |
| `npx tsc --noEmit -p . \| grep space-vector` | no type errors in my files |
| `node scripts/lint-prose.mjs --files …index.mdx content/lab/space-vector.mdx --ci` | exit 0, 0 hard findings (27 and 3 style warnings, mostly long sentences) |
| `node scripts/check-diagram-coverage.mjs …/diagram-plan.json` | exit 0, 3 sections with diagrams |
| `node --import tsx scripts/render-graduate-studies.mts --check space-vector` | exit 0, 3 stills |

## Previews inspected

Rendered to the scratch folder `work/space-vector/preview/` and opened: entry perspective, top and front; entry plate; the three stills; and extra frames for sine PWM overdriven, sine PWM at its limit, third harmonic, DPWM1 at two indices, the limit preset in perspective and front, a mid-cycle top view, and plates at M = 0.3 and M = 1.3.

- Scene: cube centred, standing on the 000 corner with all eight corners inside the frame; mid-plane hexagon, amber path and dwell construction legible; the top view matches the plate's hexagon orientation; rose segments appear only where a duty is outside 0 to 1.
- Plate: no clipped or overlapping text at any setting tried; DPWM1 jumps draw as vertical steps; zero-time split printed to 4 decimals so the halves sum.
- Previews use the static fallback renderer, not WebGL. The live scene was not opened (no browser allowed).

## Not verified

- Dwell-time formula checked by derivation and tests, not against the paywalled full text of van der Broeck et al.
- Houldsworth and Grant's one-sixth coefficient not confirmed from the full text (abstract only).
- `e2e.json` steps assume a preset click keeps the timeline at the entry frame and that steps run in order (step 3 holds the 30° stop under the limit preset chosen in step 2).
- The linter counts 2,338 words including frontmatter, captions and alt text; body prose is near the 2,000-word ceiling.
- Shared script note: `scripts/render-graduate-studies.mts` drops the first positional slug when `--preview` is absent (`previewAt + 1 === 0`), so a plain `render-graduate-studies.mts space-vector` renders every lesson. Stills were rendered with the `--preview <dir> space-vector` form.
