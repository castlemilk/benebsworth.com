# Schol

The page and project embed use the private `@schol/viewer` package built in the Schol repository. This adapter supplies site-specific navigation and theme controls. Keep the models, previews, Draco decoder, descriptions and attribution in `public/schol/`. Only one live viewer should be mounted per document. For galleries or metadata import `scholStudies` and `studyHref` from `@schol/viewer/studies`.

## The first seconds

The viewer's script and its first model take a while to arrive, so the page does three things around it (`opening.ts`, `opening-figure.tsx`):

- `public/schol-opening.avif` stands where the skeleton will stand, and goes once the model is drawn. It never shows for a link to another view.
- The skeleton and its decoder start downloading as soon as the viewer's scripts have arrived, while those still run. Starting any sooner delays the controls. A link starts its own files too: `filesForLink` maps a query to them. When the viewer needs other files first, change that function.
- Leaving the page saves the current link in the browser. The next plain visit to `/schol/` offers the way back.

`e2e/schol-opening.spec.ts` checks that the picture and the model line up at two sizes, and that no file is fetched twice. If a new viewer frames the skeleton differently, change the four `--figure` pairs in `opening.css`. To redraw the picture, take the canvas alone from the opening view, on a transparent ground.

## Facial animation

Try [a smile while walking](/schol/?mode=head&movement=walking&expression=smile&camera=front&playing=1).
Pause to inspect the lips, eyes or chin. To check a wide opening, switch
to Mouth stretch. Component exports follow the pose visible in the viewer.
A [paused smile over an adjusted walk](/schol/?mode=head&movement=walking&expression=smile&alignment=scoliosis&thoracic=77&lumbar=-68&strength=86&time=0.42&playing=0&camera=front)
retains the curve and step when you return to Body.

Viewer 0.7.3 uses `public/schol/models/rig/face-motion.bin`. Update it with
the matching viewer archive. It contains the solved skin trajectories for
the 14 built-in expressions. Pauses, sustained peaks and custom poses use
the projection worker. The viewer can still use the worker if the sampled
data is unavailable. The asset test verifies the file and its rig binding.
`e2e/schol-face.spec.ts` covers playback, expression changes, missing
motion data, shading inside the mouth and nostrils, and the transition between Body and
Head with an active curve. It checks the skin seams around the jaw,
ears, shoulders and hips during motion. It compares rendered pixels to
detect exposed bone at the neck and chest in a curved walk, the arms
during a press and reach, and the pelvis and legs in a squat and lunge.

## Walking forces

Use **Motion → Gait forces** or open [a walk at landing](/schol/?movement=walking&impact=vertical&time=0.08&playing=0). The force panel, arrows and pressure map use the same 120 Hz balance plan. Choose an impact channel from `vertical`, `anterior`, `lateral`, `resultant`, `free`, `ankle`, `knee`, `hip` or `l5` through `l1`. A joint also takes `jointLoad=force|moment|frontal|sagittal|transverse`. Use `units=bw` to show forces per body weight and moments per kg. Frame and results exports keep SI units.

[Inspect the scoliosis comparison](/schol/?movement=walking&alignment=scoliosis&thoracic=45&leftLeg=15&impact=l5&jointLoad=frontal&basis=legs&forceDelta=1&time=0.14&playing=0). The `legs` baseline keeps the configured leg lengths and removes the spinal curve. The `neutral` baseline removes both. Changes compare the same instant. Each trace’s own peak may occur at a different time. The model uses one walking speed, includes rotation about segment centres and estimates net joint loads. Personal gait prediction, disc pressure and collision peaks are outside its scope.

**Left vs right** compares step measures at each foot’s own event. The signed gap in **Results CSV** is 100 × (left − right) / mean. The [paired recordings](/schol/forces/#pairs) show the absolute gap, averaged first per participant. The full viewer uses world X left, Y up and Z forward. In the comparison report, sideways force is positive inward for both feet.

[Curve effects](/schol/forces/#effect) compares 13 combinations of thoracic bend, lumbar bend and axial rotation at each of three leg lengths. The bars show change across a whole stride. The link selects the largest simultaneous change in the chosen signal. Keep `curve-impact.csv` with the report.

The static [force-plate comparison](/schol/forces/) ships with its two neutral CSV files and reference JSON. It compares the model with 1,998 measured stances from 120 barefoot walkers. Build these together with the viewer. The browser-free API is `@schol/viewer/forces`. The methods and reproduction steps are in Schol’s `docs/gait-forces.md`.

[Check the neutral stride independently](/schol/forces/#checks) against the Walking Biomechanics Dataset. The upper plots use force plates. The lower plots compare estimated joint moments and link to each left peak in the viewer. Ship `overground.json` and `overground.svg` with the report. Keep their embedded aggregates, the neutral CSV and the viewer in sync.

## Motion and layers

The embedded project uses the same viewer and model files as the full page. Open an example in the embed and follow the full-view link to keep its settings.

- [Compare 75 walking configurations](/schol/pressure/) and open individual frames. [Pressure and strain](/schol/pressure/#strain-12-left-mt3-sbl-load) compares a fixed foot, region and chain across the same walks. All data for the comparison ship in the static HTML. Keep `schol/pressure/index.html` and its sibling `pressure-reference.svg` together. The page contains the grid, replay links, CSV and a comparison with the CAD WALK cohort. Bands span the 10th to 90th percentiles of participant means. The SVG compares the neutral peak maps with the MUN104 group templates. Its metadata includes the original licence and the numbers behind the figure.
- [Pressure through a step](/schol/?movement=walking&pressure=live&camera=feet&time=0.12&playing=0)
- [Peak pressure change at the third metatarsal](/schol/?movement=walking&alignment=scoliosis&thoracic=45&leftLeg=15&pressure=peak&pressureDelta=1&camera=feet&region=mt3&time=0.37&playing=0&lines=sbl,ll&track=sbl)
- [Walking with a spinal curve](/schol/?movement=walking&alignment=scoliosis&thoracic=52&lumbar=-36&camera=back&preset=skeleton&lines=ll,sbl&track=ll&xray=1&time=0.42)
- [Scapular winging during a reach](/schol/?movement=overhead-reach&alignment=scapular-winging&camera=back&preset=skeleton&lines=sbal,bfl&track=sbal&xray=1&time=0.5&delta=1)
- [Lower back during a side bend](/schol/?movement=side-bend&time=0.79&alignment=scoliosis&camera=back&lines=sbl,ll&track=sbl&preset=skeleton&section=18&xray=1)
- [Heart with translucent lungs and liver](/schol/?view=heart&organs=heart,lungs:60,liver)

Use `track` with a one-based `section` number to reopen a plotted interval on the same chain. `plot=compare` opens the heat map and `plot=sections` opens the landmark list. In the adjusted view, `delta=1` compares the two path changes in percentage points at the same instant. `samples=frames` includes all frames in the chart, comparison grid and exports. A balance flag is a limit of the simulation. Track lengths can include intersections with the atlas in deep flexion. See `docs/motion-alignment.md` in Schol for the method and numerical audit.

Open **Balance** to export the original 120 Hz foot forces, phases and model limits. Each balance row matches a `frame_index` in the path CSV. The final path sample returns to frame zero. The chart and section table use the same posed length. **Path lengths (mm)** always follows the displayed body.

**Foot pressure** tracks the largest value across both soles until a region is pinned. A link preserves `pressure=live|peak|integral`, `foot`, `region`, `mass`, the active condition and the playback clock. `pressureDelta=1` subtracts the reference at each cell. The comparison table reports changes in regional maxima, which can occur at different cells and times. `pressureAdjust=1` adjusts the displayed correlation for the same foot's vertical load. **Cycle CSV** exports the full set of sampled strain traces and per-chain inclusion flags, including hidden lines. The selected chain keeps its existing columns. **Correlations CSV** includes both raw and adjusted scores. **Map + traces SVG** combines the map, pressure and strain curves, exclusions and both scores. On a difference map the traces still refer to the active model. See the viewer package README and Schol's `docs/plantar-pressure.md` for the method and its limits.

In **Layers**, clicking the name changes the camera focus. The eyes change visibility. A mixed composition keeps the heartbeat and breathing on their own centres. The GLB export captures their current shape.

A condition can be edited before choosing a clip. Select the condition name above the moving figure to return to its editor. The full viewer uses browser history for each transition and updates the current entry on parameter changes. The embedded viewer only publishes a link. A `condition` link can use `resume` to keep the chosen movement paused at the same time. A `movement` link uses `alignment` to apply a profile.

Run `e2e/schol-forces.spec.ts`, `e2e/schol-pressure.spec.ts`, `e2e/schol-flow.spec.ts`, `e2e/schol-motion.spec.ts` and `e2e/schol-layers.spec.ts` alongside the condition and viewer specs. The motion checks cover loading saved settings, interactive comparison, checking flagged frames, tracking fascia and downloading the chart and measurements. The layer checks exercise real models, isolation, opacity and export.

## Refresh the package

Schol builds, verifies, and publishes `@schol/viewer` + `schol-assets` in its own Cuttlefish pipeline (`skunkworq/schol` `.github/workflows/release-viewer.yml`). Import a verified release into this repository in one command:

```bash
task schol:import -- viewer-v0.7.4
# or import the newest viewer-v* release:
task schol:import -- --latest
# or import a local build from ../schol/dist:
task schol:import -- --from ../schol/dist
```

Normal site PRs and deploys (`site-checks.yml`, `publish-site.yml`) run the fast host-integration smoke test (`e2e/schol-smoke.spec.ts`) and `integrations/schol/assets.test.ts`. Any PR or push touching Schol assets, `vendor/schol-viewer-*.tgz`, `integrations/schol/`, or `e2e/schol*.spec.ts` automatically triggers the decoupled full 109-test WebGL regression suite in `.github/workflows/schol-checks.yml` on Cuttlefish.
