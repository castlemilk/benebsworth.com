# Designing an experiment and its companion essay

Use this route for a new blog/Lab pair or a review of an existing animation. For a revision, open both reader surfaces and start at the passage that asks the reader to predict, compare or measure something. Compare the resting frame with the passage before adding an effect. Record the reader's question, the source equation or observation, the input held fixed, the action and the mark or value that settles the question. Put the static evidence in that section's existing `diagram-plan.json`. A dry run ends with the brief.

## Choose the view that reveals the answer

Use the treatment guide and pinned design references in [MLSys study visuals](../../mlsys-study-visuals/SKILL.md). The same choices apply to optics, geometry and engineering.

| If the reader needs to… | Draw… | Worked example |
| --- | --- | --- |
| Trace an event across a boundary | A Diagram Design sequence or two traces with a shared clock. Mark the event on the clock. | In refraction, the pulse crosses at time 2 of 5. The ray shows the angle. The slope of distance against time shows the speed. |
| Measure a surface hidden by curvature | An Anatomy-style section or developed surface with the same physical endpoints. Keep distances to scale. | Cut one helical turn at its seam. The flat sheet is one circumference wide and one lead high. Its diagonal measures the thread. |
| Change one input and inspect its influence | A Hairline-style gesture or named control. Keep the reference pose and scale fixed. | Stop a cubic Bézier at its midpoint. Lowering the first handle changes the height while the four weights stay at 1/8, 3/8, 3/8, 1/8. |

An aligned static pair often answers a comparison in full. Use motion when the path, ordering or changing relationship carries evidence. For an essentially planar measurement, open square to its plane. Use a rotatable camera when looking from a second angle resolves an overlap or reveals depth.

## Graduate-level experiments

For a master's or doctoral audience, name the prerequisite and start with a prediction that fails under a familiar approximation. Identify the observable, its norm or normalisation, the boundary conditions and which parameter stays fixed. Build a control that lets the reader reproduce a calculation and a limiting case. Give a derivation or a route to the primary paper, and say which extension would require solving a different problem.

Two implemented examples show the distinction. The [Kelvin-mode essay](../../../../content/blog/energy-growth-in-a-decaying-kelvin-mode/index.mdx) separates finite-time energy gain from enstrophy decay and optimises over the initial tilt. The [Hatano–Nelson essay](../../../../content/blog/what-one-cut-does-to-a-non-hermitian-spectrum/index.mdx) changes the boundary condition and compares Euclidean right density with biorthogonal density. Derive an independent numerical check such as quadrature of a dissipation integral or a residual against the finite Hamiltonian.

## Connect the working parts

For a study with a decisive moment, open paused at that frame. A reader can choose Play to see how it arose. Keep a spatial lesson’s equations, units, defaults, camera and named timeline stops in its [model](../../../../lib/lab/spatial/curve-studies.ts). The [workbench](../../../../components/lab/spatial/workbench.tsx) consumes that lesson on both routes. When comparing settings at one event, hold the timeline and camera fixed. Reserve Reset for the starting conditions. Derive the live diagram, projected fallback and text from the same parameters and elapsed fraction. Keep whole-run measurements distinguishable from current-frame values.

For a pair, check the [catalogue](../../../../lib/lab/spatial/catalog.ts), lazy lesson loader, standalone Lab explainer and the essay's `<SpatialLab slug="…" />`. Place a captioned still, table or worked figure beside the relevant paragraph so the evidence survives Markdown export. For the three [linked diagrams](../../../../components/lab/spatial/curve-diagram.tsx), regenerate the stills with `node --import tsx scripts/render-curve-diagrams.mts` and verify both copies with `--check`. Other figure types can use their existing export path.

## Review the inference

Recalculate one event and one changed setting independently. Open the actual Lab and companion essay at desktop and 390 px across light and dark themes. From a paused frame, reach the event with the keyboard and touch. Change a preset there, check the visible geometry and numeric result, then reset. For WebGL scenes, repeat the decisive action with WebGL disabled and reduced motion enabled. A pixel change alone cannot verify a measured value.

Follow the static figure in the built essay's `index.md` and run `task lint:diagrams`. For draft essays use the blog skill's disposable preview workflow. Report the reader action, observed result, and which surfaces were exercised.
