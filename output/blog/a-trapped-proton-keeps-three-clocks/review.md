# Second-reader review: radiation-belt / a-trapped-proton-keeps-three-clocks

Reviewed 2026-12-02. Scratch scripts: `work/radiation-belt/review/{indep.mjs,probe.mts,final.mts}`; previews in `work/radiation-belt/review/preview/`.

## Findings

| Severity | What was wrong | Evidence | Change |
|---|---|---|---|
| Major (Lab wording) | Near the loss cone the drawn orbit and the invariant disagree, and the readouts contradicted each other. L = 2, 17°, η = 0.05: "absorbed … after 3.26 bounce periods" beside a mirror latitude above the surface and finite bounce and drift periods. The converse also occurs (L = 2.6, 10°, η = 0.08): "(below the surface)" and "no bounce / no drift" while the helix bounces for the whole run. | Scan of 1,432 slider settings within about 7° of the cone: 214 absorbed although the invariant says trapped (up to 7° outside the cone at η = 0.12), 18 mirroring although inside the cone. At the real η = 0.00925 the 17° proton stays trapped. | `drawnOrbitDisagrees` in the model; fate text now reads "drawn orbit absorbed at …; the real particle mirrors"; turning range is tagged "(drawn orbit only)"; plate label and title distinguish the cases; one sentence each in `limitation`, the essay and the explainer. Three new tests (model and lesson). |
| Moderate | "16.33° · ±1.1%" read as an uncertainty on the loss cone. | Entry readout. | Value is now "16.33° · ±1.1% in μ"; label "Loss cone at L = 2 · spread of μ over the drawn run". The old e2e substring still matches. |
| Moderate | Stop "Equator crossing" read 0.8° S. | `lesson.readouts(defaults, 0.25)`. | Renamed "One bounce" (exactly one bounce period for every preset); test rewritten to assert that and the 0.8° S readout. |
| Moderate | Drawn-orbit quantities (17.3° west, turning range, μ spread) were not marked as belonging to the exaggerated orbit; the real proton drifts 10.3° in four bounces, not 55.1°. | 4 × 360°/140.4 = 10.3°. | Readout labels say "drawn orbit" / "drawn run"; essay gives both numbers (tested); scene still's alt text states the 5.4× exaggeration. |
| Moderate (citation) | Fit coefficients attributed flatly to Hamlin et al. (1961), which nobody has read; explainer said the "formulas follow" that paper. | Primary not retrievable (see sources.md). | "A linear fit usually credited to Hamlin and colleagues (1961)"; explainer cites the paper for first evaluating the integrals. Still unverified at the level of coefficients. |
| Minor | "for years" uncited. | NASA GSFC page supports stability and accumulation over years, no lifetime figure. | Softened: "Left undisturbed … in the inner belt that can mean years." |
| Minor | Plate text "No mirror above 45.0°" was ambiguous (the mirror latitude, 49.87°, is above 45°). | loss-cone still. | "No mirror above ground". Stills re-rendered. |
| Note | Cold `build` after a slider move integrates a new orbit: median 1.0 ms, p90 3.8 ms, max 10 to 26 ms at the corners (L = 6, 5°, η = 0.02). Per-frame cost with the run cached is at most 1.4 ms (build) and 0.1 ms (readouts). | `probe.mts`, `final.mts`. | None; one-off per parameter set. |

No scientific error found in the model, tests or essay numbers.

## Independent recomputation (`indep.mjs`, SI units, no model imports)

| Quantity | Mine | Essay / model |
|---|---|---|
| Mirror latitude, 45° / 30° / 60° / 12° | 23.132° / 33.153° / 14.692° / 49.865° | 23.13 / 33.15 / 14.69 / 49.87 |
| Loss cone from the foot latitude, L = 2 / 4 / 6.6 | 16.330° / 5.342° / 2.463° (equal to the closed form) | 16.33 / 5.34 / 2.46 |
| 10 MeV proton, L = 2, 45°: γ, β, η | 1.010658, 0.144844, 0.009249 | same |
| … gyroperiod 2πγm/(qB_eq) | 17.053 ms | 17.05 ms |
| … bounce, quadrature with λ = λ_m − u² | T = 0.88686, 1.04099 s | 0.8869, 1.041 s |
| … drift, bounce average of (γm/qB³)(v∥² + v⊥²/2) B × ∇B with ∇B by finite differences | 146.10 s, westward | 146.1 s, west |
| 1 MeV electron, L = 4, 30° | 0.21738 ms, 0.36122 s, 1161.4 s = 19.36 min, eastward | 0.217 ms, 0.361 s, 19.4 min, east |
| 1 MeV electron, L = 4, 90° bounce | 0.2676 s | 0.268 s (so the bounce spans 0.27 to 0.36 s with pitch angle) |
| Walt's worked example, 1 MeV electron, L = 2, 90° | 1975.8 s | Walt 1981 s (0.3% from his rounded 5300 constant) |
| IGRF-13 2020 dipole | 29,806 nT | 2.98 × 10⁻⁵ T |
| RK4 full orbit, η = 0.05, zeroth-order guiding centre | 22.7° N, 17.5° west at 1.25 bounces; 55.5° west after four; sign reversed exactly for an electron | 23.2° N, 17.3° west; 55.1° (first-order guiding centre) |
| μ spread against step (0.1 / 0.05 / 0.025 rad) | η = 0.05: 1.10 / 1.11 / 1.11%; η = 0.12: 18.4 / 18.4 / 18.5% | step-converged, so "physics, not numerics" holds |

Handedness: with B north at the equator and ∇B inward, B × ∇B at +x is +z; east is −z in the scene (anticlockwise seen from +y), so positive charge drifts west. The top preview shows the trail moving clockwise seen from the north. Equation (5) ratios re-derived by hand: 2T/(πη) = 61.0, π/(6ηD) = 140.4.

## Citations

- Van Allen et al. (1958), Northrop (1961), Walt (1994), Qin et al. (2013), Alken et al. (2021): as recorded by the author; not re-fetched.
- Hamlin, Karplus, Vik & Watson (1961), J. Geophys. Res. 66(1), 1–4: existence and metadata confirmed; fit coefficients not read in the primary (wording softened).
- Explorer 1: APS News (35,000 counts per second for an identical counter) and NASA GSFC "Explorer 1 and 3" (launch date, zero counts at the top of the orbit, laboratory confirmation) agree with the essay's sentence.
- Størmer (1955), Boris (1970), Northrop (1963): not cited in the essay; "Størmer's invariant" is used as a name only.

## Links

`/blog/the-sun-pulls-harder-but-the-moon-makes-the-tides/` and `/blog/stable-lagrange-points-sit-on-hilltops/` exist with `release: true` and no `draft`; `/lab/radiation-belt/` is this unit. The explainer does not link to the essay.

## Gates (final state)

| Gate | Result |
|---|---|
| vitest, model + lesson | 59 passed, 0 failed |
| eslint on the five source files | exit 0 |
| tsc filtered to this unit | no errors |
| lint-prose | exit 0; essay 1,990 words, explainer 245 words, 0 hard |
| check-diagram-coverage | exit 0 |
| render `--check` | exit 0, 3 stills (re-rendered after the plate change) |

Entry readouts: `23.2° N · 17.3° west` · `23.13° / 23.15° to 23.17°` · `16.33° · ±1.1% in μ` · `17.1 ms / 1.04 s / 2.44 min`.

Shared-file note: `e2e/graduate-studies.spec.ts` carries a copy of this unit's e2e strings; all of them still match as substrings, so no change is needed.
