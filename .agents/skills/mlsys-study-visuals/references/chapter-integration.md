# Putting a visual in a chapter

## Use the current reader surfaces

| Deliverable | Integration |
| --- | --- |
| Original SVG or a motion still | Save it in the chapter's `diagrams/` directory, register it in `diagrams.json`, and place a standalone `::fig[id]` beside the worked passage. Reuse that ID for the plan, Markdown sibling and any appropriate audio cue. |
| Quantitative comparison | Use `charts.json` and `::chart[id]` when the existing native chart can show the evidence. Use numeric `XY` for continuous inputs, `LINE` for ISO dates and grouped bars for independent categories. Keep data, caption and units aligned. |
| Interactive simulation or Three.js explorer | Keep the deciding evidence in the packet as a figure, chart or table. For a short chapter-specific interaction, register an inline explorer on its static figure. Link to a site-native Lab for a longer experiment. Read the [spatial catalog](../../../../lib/lab/spatial/catalog.ts) and [workbench](../../../../components/lab/spatial/workbench.tsx) for the existing model, control, camera and fallback patterns. |
| Blog adaptation | For a later essay using MDX, register the client component in the site's MDX registry. The [InteractiveStudy frame](../../../../components/mdx/interactive-study.tsx) can give it a named control and a first-interaction hint. Pair it with evidence that survives the Markdown export. |

The [chapter renderer](../../../../app/study/%5Bvolume%5D/%5Bchapter%5D/page.tsx)
reads plain Markdown. The chapter embed contract is `::fig[id]` and
`::chart[id]` with unique IDs across manifests. Keep the markers in standalone
paragraphs. The [inline explorer registry](../../../../components/study/figure-explorers/index.tsx)
pairs a curriculum chapter ID and a figure ID with a named disclosure and a
lazy component. Opening the disclosure loads the model. Closing it unmounts
the model and preserves the static figure. Cover the geometry, controls and
static export as in the [figure browser tests](../../../../e2e/study-figure-explorers.spec.ts).

Use [Study slide reels](../../study-slide-reels/SKILL.md) when a recording needs
the figure. Cue a static frame that shows the deciding state. Use `::fig[id]`
or an existing supported image cue. For a chart or simulation, point at a
chapter still with the relevant values and units.

For a standalone experiment and its companion essay, use the [blog/Lab visual workflow](../../blog/references/lab-visuals.md). It covers named inspection frames, changes of preset at a fixed time, and generating a Markdown still from the live diagram.

## Build an interaction that makes a prediction checkable

Keep a pure model for the numbers and event rules. Drive the SVG or Three.js
scene, the visible readout, reset and the fallback from the same state.
A step control should land on a meaningful event, such as appending a token
that crosses a block boundary. A slider should vary one input with a useful
range and reveal the result in its original units. Keep shared inputs fixed
when comparing two policies. Read the first frame and the deciding frame
with the controls untouched and then using only the keyboard.

Use fixed or stepped 2D views for sequences that can be read front on. Use
Three.js when an alternate projection exposes a relationship the resting
view hides. Choose an initial camera that answers a useful part of the
question, and offer named views or steps when the learner needs a second
angle. Keep text and controls outside the canvas. Prefer rendering on state
or camera changes for an inspection view. For playback, pause offscreen and
when the tab is hidden. Under reduced motion, keep explicit step and reset
actions usable. Release renderer-owned resources, controls, observers and
frame callbacks on teardown. Show the same decisive relation in the SVG,
text or data fallback when WebGL is unavailable.
[Three.js rendering on demand](https://threejs.org/manual/pages/rendering-on-demand.html)
[Three.js resource disposal](https://threejs.org/manual/pages/how-to-dispose-of-objects.html)

## Worked routing examples

- **KV cache paging**. In the chapter's 4-token-block example, position 9
  selects logical block 2, physical block 9 and slot 1. Step through appends
  10, 11 and 12. The first two fill the remaining slots and the third adds
  one block-table entry. Use a Diagram Design state sequence or a Hairline
  selection gesture on the two rows. Keep physical labels fixed, and use a
  still pairing the last slot with the first slot in the new block.
  [Paging example](../../../../study/mlsys/vol3/05-kv-cache/packet.md)
- **Network fabrics**. To trace a leaf-to-spine route, use aligned 2D paths
  and a labelled cut. To inspect a 3D torus, compare fixed oblique and
  orthographic views across the same cut. A linked Three.js view earns its
  place if rotating exposes the wraparound links. Keep the comparison of
  the cut's link counts in the chapter's static figure or caption.
  [Switch and topology section](../../../../study/mlsys/vol2/03-network-fabrics/packet.md)
- **Responsible AI**. Compare 40/45 and 30/50 on the same percentage axis.
  Use grouped bars or aligned dots with the denominators beside the marks.
  Label their difference as about 29 percentage points. If the reader can
  try a new threshold, recalculate both rates from the same cohort and
  keep the original comparison visible.
  [Equal opportunity example](../../../../study/mlsys/vol2/16-responsible-ai/packet.md)

## Verify the shipped view

1. Run `task lint:diagrams -- study/mlsys/<vol>/<slug>/diagram-plan.json`,
   then `task lint:diagrams`. The plan's source and figure must refer to the
   actual section and manifest entry. Check numerical claims and browser
   rendering against the underlying evidence.
2. For a changed chapter, build through `task build` and exercise the real
   route using the [learning packet browser tests](../../../../e2e/learning-packet.spec.ts).
   For a new Lab or live surface, exercise the actual learner action and check
   the resulting state or values. Check 1440 and 390 px, light and dark, with
   no page errors. Inspect the decisive mark at reading size.
3. For interactive work, verify keyboard and touch, gesture or control
   equivalence, reset and reduced motion. When applicable exercise no WebGL
   and offscreen pause. Check that changed inputs move the expected geometry
   and readout while the baseline stays fixed.
4. Follow the figure in the exported `index.md` and the deciding audio cue
   if present. Caption, scene, chart and fallback should support the same
   answer under the same assumptions.
