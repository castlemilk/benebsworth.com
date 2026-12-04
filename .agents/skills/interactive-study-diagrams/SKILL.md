---
name: interactive-study-diagrams
description: Plan, build, and verify visual coverage throughout Study packets and technical blog posts on benebsworth.com. Use for chapter packets, model reports, science explainers, chart selection or conversion, and interactive diagrams.
metadata:
  internal: true
---

# Interactive study diagrams

## Plan the whole reading path

For a new or substantially revised technical blog post or Study packet, inventory the substantive H2 and H3 sections before drafting. A heading that only groups subsections needs no entry. For each other heading, identify what a reader should be able to trace, compare, calculate, or infer. Choose the evidence that makes that task easiest. A worked paragraph, equation or lookup table can carry a teaching section. When a figure helps, name the question its marks or paths will answer. Record the primary figure or a brief proseOnly reason in the plan.

Save the inventory as `diagram-plan.json` beside `index.mdx` or `packet.md`. Use the visible heading text as the key. Plan in reading order so the later training, evaluation, and limitations sections get the same attention as the opening. A page-level explorer can orient the reader. Put each primary figure inside the section that explains it.

```json
{
  "source": "packet.md",
  "sections": {
    "Follow the cache writes": {
      "figure": "::fig[cache-writes]",
      "teaches": "Predict which layer keeps the oldest cached key.",
      "source": "Technical report Figure 4 and checkpoint config. The token count is illustrative."
    },
    "Glossary": {
      "proseOnly": "Use searchable definitions for the terms introduced in the cache walkthrough."
    }
  }
}
```

Use a Markdown image with descriptive alt text, a standalone MLSys chapter marker with its entry in `diagrams.json` or `charts.json` (`::fig[id]` or `::chart[id]`), or a standalone registered MDX component (`<Component />`). For a component whose Markdown sibling loses the visual, give the reader a static figure, a worked example, or a table nearby. Use `./name.svg` for blog images mirrored under `public/blog/<slug>/` and a site-root URL for a public Study image. Research packets use public images. Keep a brief or dry run at the planning stage.

## Choose the diagram

### Draw among suitable styles

Start with the sentence the reader should be able to finish, such as “These two requests miss the deadline because …”. For a new figure with several good treatments, shortlist two or three that expose the needed evidence at phone width. The options can vary the geometry, composition or annotation style. Use these as starting points and add your own.

| What the reader needs to see | Treatments worth considering |
|---|---|
| Which cases gained or lost against a baseline | Aligned dot plots, paired bars, before-and-after panels with a shared scale |
| Where time goes or work overlaps | Request swimlanes, a start/finish trace, a waterfall for serial stages |
| Which path a request or signal takes | A fork with labelled destinations, two overlaid paths with a direct key, side-by-side route sketches |
| Where a limit or distribution changes the decision | A curve with a labelled crossing, an enlarged view of the tail, a counted dot strip for discrete observations |
| Where something lives or changes state | A labelled cutaway, a highlighted layer in a stack, successive snapshots of the same object |

Style can vary even when the diagram family stays fixed. A timing trace could read like an instrument display with a threshold line, an annotated notebook sketch tracing one late request, or a wide view with a close-up of the missed deadline. Keep the treatments that let the reader answer the particular question. Follow any style the user has specified.

Filter first. For instance, an aggregate waterfall loses the identity of an individual missed request. Within the shortlist, draw once. For hand authoring, run this with the actual candidates from the section:

```sh
python3 -c 'import secrets, sys; print(secrets.choice(sys.argv[1:]))' 'request swimlanes' 'aligned arrival and finish traces'
```

The chapter engine supplies a shuffled preference order per section for the same decision. Carry the selected treatment into the outline or figure brief so drafting, repair and reel playback reuse it. If one treatment clearly wins, use it directly. A second scheduling policy on the same requests should inherit the first policy’s rows and time axis. A short definition can stay in prose.

Across unrelated figures, leave a habitual layout out of the draw when other options explain the evidence equally well. Keep units, semantic colours, contrast and the identities of recurring objects consistent. If the sketch hides the answer at reading size, try the next suitable option.

### Check the evidence

Start with the inference. Sketch what position, distance, overlap, direction or repetition would let the reader see it. A queue approaching saturation benefits from a continuous utilization axis. A shadow deployment needs a path that ends in a log and another that reaches the caller. For interactive figures, identify the control, the resulting change and what stays fixed. For model reports, cite the relevant figure, config, or equation and identify every illustrative input and assumption. Leave benchmark claims in the prose unless the visual uses the authors’ actual data and conditions.

Cover the adjacent prose and answer the planned question from the figure and caption. If the reader must compare two numerical outcomes, show both on a common scale with units and the assumptions needed to interpret them. For instance, with zero point zero and nearest rounding, an activation of 0.04 reconstructs as 0 at a step of 0.10 and as 0.04 at a step of 0.02. A diagram titled “Where a weak feature loses resolution” should expose that difference. A flow earns its place when following an arrow explains which dependency or state changes next. Use baseline inputs in the figure when a changed case belongs to the self-test.

At phone width, read the labels first and the caption second. If the caption retells every bar, keep the deciding observation and any assumption missing from the labels. Put the derivation in the worked passage. For an error chart, a useful caption tells the reader which input benefits from the finer step and which one clips.

If the opening links straight to a figure, read the opening question and then jump there. Name each case from the question and locate it using the labels or caption. A roofline can show the crossover at 100 FLOP/byte clearly while leaving readers to guess where their workloads fall. Labelling batch 1 at about 1 FLOP/byte and batch 256 at 227.56 FLOP/byte lets them use the curves immediately.

At 390 px, cover the caption and read the smallest decisive nonzero mark, its comparator and their unit with the chart at rest. Responsive charts may suppress a value inside a short bar even when the SVG fits perfectly. Put that value outside the bar or in a compact labelled row alongside the plot, then repeat the comparison at the same width. For a chart comparing devices across batches, group by batch so the reader compares devices doing the same work.

- **Mechanism or sequence**. Use a labelled SVG, a layer stack, or a flow. Organise it by what changes during a step. Read [Diagram Design](https://github.com/cathrynlavery/diagram-design) for layout and semantic patterns. Use the site's surface, foreground, and accent tokens. Give nodes and edges meaning and cap complexity by splitting a diagram into consecutive views.
- **Spatial mechanism**. Read `../anatomy/SKILL.md` for React and isometric construction. [Hairline](https://github.com/lucasmarkes/hairline) is a reference for quiet linework, layering, and pointer response. Use projected depth when it helps the reader locate a part or follow a path. Keep selection available through a named keyboard control and mirror it in the geometry.
- **Quantity that changes**. Pick the kind from the axis semantics — read [Choose the chart kind](#choose-the-chart-kind) below before defaulting to bars. The renderers live in `components/study/study-chart.tsx` (dispatch), `study-xy-chart.tsx` (continuous numeric) and `iron-law-explorer.tsx`, built on the vendored [Bklit](https://bklit.com) primitives in `components/charts/`. Put exact numbers in the DOM with units. Label a derived estimate and its inputs. Use colour and labels together.
- **Control**. Follow `../ui-sdk/SKILL.md` and `AGENTS.md`. Compare composition in [the UI SDK Sink](https://ui-sdk.dev/sink) and use the installed docs to verify APIs. Use tabs for independent views, radios for discrete values, and a slider for an ordered range. Use shipped entry points and named parts.

### Choose the chart kind

Read the x-axis before reaching for a kind — the axis semantics decide, not the shape of the data at hand:

| What x means | Kind | The teaching lives in |
|---|---|---|
| A continuous numeric quantity — context length, batch size, fleet size, probability, interval, intensity | `XY` | the crossing, the minimum, the slope — invisible at four or five bar positions |
| A small set of categories forming a whole — layers, devices, causes, pipeline stages | `BAR_STACKED` | composition: the parts genuinely sum to a total |
| Independent quantities across categories — rates, measurements, group comparisons | `BAR_GROUPED` | side-by-side magnitude comparison; stacking non-additive series invents meaningless sums |
| Calendar time | `LINE` | trend over ISO dates |
| A movement/compute/overhead budget the reader should re-price | `IRON_LAW_EXPLORER` | interactive re-pricing under a compute-rate slider |

**`XY`** — continuous numeric relationships. Dense, formula-true sampling (tens of points, not five); log or linear scales on both axes (`xScale`, `yScale`); dashed `markers` for crossings and thresholds (`{x, label}`); series carry de-collided end-of-line labels, so keep labels short. Use for crossovers, scaling laws, growth and collapse, cost minima, saturation and tail curves. Scale choice is a teaching decision: log-log straightens power laws and spreads small magnitudes apart, linear preserves honest proportions — a crossover usually wants log-log, a cost minimum in currency usually wants linear. Two to four series at most; a second series that stays flat (weights against a climbing cache) is often the most honest way to make the caption's comparison visible. When replacing sparse bars, regenerate the points densely from the caption's own formula — never interpolate the old bar positions — and verify the formula against every original point first, as with `retrain-cost` in vol1/14, where cost(T) = 5000/T + 564T reproduces all five legacy bars exactly.

**`BAR_STACKED`** — horizontal categorical composition. Legitimate uses: budget decomposition across a few categories (where the step time goes, memory by training state), per-case magnitude comparison (per-layer MACs, interruptions by cause), one or two category groups. The stacking itself is a claim: the series must be parts that genuinely sum to a meaningful whole (time, memory, energy, cost). Not for: numeric x dressed as categories, trends, independent measurements, or more than about five groups — beyond that the bars become an unreadable stripe pattern. If the x-points are numbers with units or percent signs, the chart is almost always a misused `XY`.

**`BAR_GROUPED`** — vertical grouped columns for independent quantities across categories: rates by group, advertised versus effective per method, before/after measurements. The test is additivity — if series A plus series B is a meaningless number (89% TPR for group A stacked on 60% for group B implies a 149% nothing), the chart must be grouped, never stacked. The corpus audit found stacking almost everywhere legitimate precisely because authors chose decompositions; the fairness worked example (vol2/16) was the exception.

**`LINE`** — time series only. The vendored machinery feeds x-points to `new Date(x)` and validation requires ISO dates. Do not bend it to numeric axes — that limitation is exactly what produced the bar monoculture, and `XY` exists now.

**`IRON_LAW_EXPLORER`** — the one interactive budget explorer: series are the movement/compute/overhead terms with a single baseline value each, and the UI derives sequential and overlapped scenarios under a compute-rate slider.

**The misuse diagnostic.** A bar chart is probably a misused `XY` when the title pairs a quantity with "vs" a numeric variable, the id or title says "curve", "growth", "decay" or "collapse", the caption carries a formula, or the x-points are numerics dressed as labels ("batch 8", "99.9%", "5 runs"). Known remaining candidates in the corpus: `intensity-batch` (vol1/05), `amortized-roi` (vol1/09), `false-wake-curve` (vol1/04) — batch size, run count and rejection probability are all continuous axes. Genuine categorical use looks like `mac-share` (vol1/05): the x-points are layer identities, not numbers.

**Vary the treatment across the packet.** Audit the chapter's charts as a set, not one at a time. Consecutive sections answering different questions with the same bar geometry flatten the reading experience — the reader stops looking because every figure demands the same decoding work. Levers, in rough order of information gained: (1) fix misused kinds first, per the diagnostic; (2) choose scale per chart — a log-log scaling law beside a linear cost decomposition beside a categorical budget bar each asks a different visual question; (3) annotate the decisive point with a marker rather than leaving the reader to find the crossing; (4) consider whether some quantitative content wants a mechanism diagram, an explorer or a worked table instead of a chart at all — the chart kinds depict relationships between quantities, not mechanisms, and a third chart in a row often means the section actually wants a flow or a swimlane from the treatments table above.

**Authoring mechanics.** `charts.json` keys are camelCase (`xPoints`, `xLabel`, `xScale`, `yScale`, `markers`); `xPoints` are numeric strings for `XY` ("512", "1024") and series `values` must match their length exactly — validation in `lib/study/load.ts` fails the build otherwise, and also rejects non-date `LINE` points and non-numeric `XY` points. After editing any chart manifest, regenerate the compiled study artifacts (`node scripts/gen-study-md.mjs`) or the publish pipeline's dirty-checkout guard will refuse to stamp. The schema in `proto/study.proto` is the source of truth; regenerating it wipes the hand-written `LabCategory` block in `lib/gen/content.ts` — re-apply from the diff, per the CLAUDE.md footgun.

## Author and integrate

1. Put arithmetic in a pure module under `lib/study/`. Derive the geometry, active labels, accessible summary, and readout from the same state. Include a hand-calculated case and an invariant test when the diagram models a formula.
2. Pick a meaningful initial state and readable labels. Keep exact values separate from axis ticks. Use `components/study/use-reduced-motion.ts` for chart transitions, and make every state readable with motion reduced and when touch provides no hover.
3. For a study, use a named section and a table-of-contents target, or the existing chart and figure markers when their contracts match. For MDX, register the component in `components/mdx/mdx-components.tsx`. Add its short text equivalent in the Markdown-sibling component registry. Retain the static prose or figure where readers need an export or a no-script explanation.
4. Inspect the selected data with Playwright. Use Tab and arrow keys, then click or tap. Verify the output changes correctly and check mobile width, desktop, both themes, and reduced motion. Check the static build includes the study and the Markdown export contains useful material. Preview drafts in a disposable copy using its normal route.

## Review the coverage

1. Run `task lint:diagrams`. It checks all enrolled documents, including drafts. It validates heading coverage, section-local primary embeds, image references and blog mirrors, MDX registration, and MLSys marker manifest references. Use `task lint:diagrams -- path/to/diagram-plan.json` during a single edit. The full check runs as part of `task verify` and remote site checks. Enrol older documents when you substantially revise them.
2. Scan the figures in reading order alongside a neighbouring chapter. If a row of cards could take another section’s labels without changing what its geometry says, try a more informative shape or keep the explanation in prose. Repeated axes and layouts can help readers compare related cases. For each figure, try to answer its learning question using its labels, arrows, data and caption. Check legibility at phone width, including SVG labels, units, and a readable fallback for interactive results. Check that toy inputs are labelled as such and that factual claims hold against their cited sources. Review any supporting figures even when the plan names one primary.
3. Open the exported Markdown for the same document and verify the section still teaches the relationship through text, a figure, or a table. Include the coverage result and browser checks in the handoff.

Kolibri has [a Study plan](../../../study/research/kolibri/diagram-plan.json) and [a blog plan](../../../content/blog/kolibri-systems-tradeoffs/diagram-plan.json). Its shared `components/study/kolibri-explorers.tsx` connects a token walkthrough, an illustrative router, and a cache chart to semantic controls. Its math and tests live in `lib/study/kolibri-explorers.ts` and `lib/study/kolibri-explorers.test.ts`.
