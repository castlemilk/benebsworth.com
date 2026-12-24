# Algorithmic Realism Engine (`lib/generative-svg/realism.ts`)

Use `realism.ts` to produce sculpted, physically-grounded 3D CAD cutaways, lofted hulls, molecular models, and stitched scalar-field contours that compile cleanly into pure, deterministic, transparent SVG marks.

## Core Pipelines

### 1. 3D Shaded Scene Renderer (`renderScene3D`)
- Accepts `{ faces, wires, dots }` and `Camera3D` (`yaw`, `pitch`, `roll`, `persp`, `creaseMode`, `shadow`, `specularRim`, `contrast`).
- **`creaseMode: 'crease'` (recommended for smooth 3D solids)**: Computes exact half-edge dihedral angles across adjacent faces and emits strokes ONLY for true silhouette edges, open boundaries, and sharp mechanical creases (`dot(n1, n2) < 0.76`). Cuts per-study SVG payload by **50–65%** compared to `'mesh'` while producing sculpted studio shading.
- **`shadow: true`**: Casts a soft foreshortened elliptical ground shadow beneath the object.
- **`specularRim: true`**: Accents key-lit silhouette edges with fine rim highlights.
- **Cross-Engine Determinism**: Always quantize Painter's sort depths (`Math.round(depth * 1e3)`) and luminance (`Math.round(lit * 1e4) / 1e4`) with insertion-order tie-breaking (`a.order - b.order`). Unquantized `a.depth - b.depth` causes SSR (Node) vs browser (Chromium) React hydration mismatches when symmetric faces differ by 1 ULP in `Math.sin`/`Math.cos`.

### 2. High-Level 3D Parametric Builders
- `loftedHull3D(stations, radialSteps, opts)`: Smoothly lofts aircraft fuselages, spaceplanes, cars, ships, cetaceans, and instruments across typed cross-sections (`ellipse`, `chined`, `arch`, `flatbot`).
- `revolvedSolid3D(profile, segments, opts)`: Surface-of-revolution / engineering lathe with optional `sweep < 2π` cutaway and automatically capped cutaway section walls.
- `sweptTube3D(curve, radiusFn, lengthSteps, radialSteps, opts)`: Parallel-transport (Bishop frame) 3D swept variable-radius tubes with zero gimbal-lock flipping (knots, hoses, arteries, coils, tentacles).
- `molecule3D(atoms, bonds, cam)`: Shaded ball-and-stick molecular renderer supporting single, double, and triple bonds with ground shadows and specular rim glints.
- `parametricSurface3D`, `extrudedPrism3D`, `box3D`, `cylinder3D`, `sphere3D`, `geodesicSphere3D`: Composable hard-surface & mathematical primitives.

### 3. 2D Scalar Fields & Engraving
- `marchingSquaresContours(field, levels, opts)`: Stitched Marching-Squares iso-contour extraction with linear edge interpolation (long smooth polylines instead of fragmented cell segments).
- `hatchPolygon2D(polygon, angle, spacing, role, stroke)`: Scanline-clipped copperplate/blueprint cross-hatching.
- `shadedSilhouette2D(upper, lower, opts)`: Dorsal-ventral counter-shaded organic/fauna silhouettes.

## Hard-Won Gotchas & Invariants
1. **Never pass `clampPoint` directly to `Array.prototype.map(clampPoint)`**: `clampPoint(pt, pad = 10)` receives the array index as `pad`, inverting coordinates when `index > 160`! Always write `.map((pt) => clampPoint(pt))`.
2. **Preserve Test Contracts**:
   - `STUDY_CATEGORIES` is asserted exact in `path.test.ts`.
   - Do not add new studies to `'Biology'` or `'Anatomy'` unless updating `life.test.ts` (`series['Life sciences']` expects 27 studies with 3D counterparts).
   - Do not combine `category: 'Electronics'` + `tag: 'modulation'` + `'signal'` in title/tags (asserted exact `['qam-constellation']` in `registry.test.ts`).
   - Tags must match `/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/` (never start with a digit like `3d` or `4d`; use `three-dimensional` / `four-dimensional`) and contain no duplicates per study.
3. **Byte Budget**: Keep individual realistic 3D studies around **4–16 KB** raw SVG by using `creaseMode: 'crease'` or `'silhouette'` and `cull: true` on closed solids.
4. **Contact-Sheet Visual Review**: After authoring a module, run a full parameter-sweep bounds validator (`geometryFor` at every `min..max` step) and render a 5×5 dark contact-sheet PNG via `sharp` to inspect silhouettes, framing, and proportions visually before wiring tests.
