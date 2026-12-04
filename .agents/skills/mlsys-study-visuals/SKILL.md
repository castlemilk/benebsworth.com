---
name: mlsys-study-visuals
description: Design bespoke diagrams, charts, and interactive animations for Machine Learning Systems study chapters on benebsworth.com. Use when an MLSys section needs a custom mechanism drawing, quantitative comparison, motion study, or Three.js explorer.
metadata:
  internal: true
---

# MLSys study visuals

Make the section's hardest inference visible. Use the chapter's own workload,
quantities and vocabulary so a reader can move from the worked example to the
figure and back. [Interactive study diagrams](../interactive-study-diagrams/SKILL.md)
owns section coverage and `diagram-plan.json`. This skill takes a specific
figure from that plan through design, implementation and review.

## Frame the visual

Read the target section, its source evidence, the existing figure and one
nearby chapter. Write a short brief for the figure or outline.

- **Question** the reader can answer from the visual and caption.
- **Evidence** needed to answer it, with source rows or equations, units,
  denominator and conditions. Identify illustrative inputs.
- **Composition** that gives the evidence a visual form. Name what each mark,
  path or object means and what stays aligned across cases.
- **Interaction**, when it earns space. State the action, the resulting
  change, what stays fixed and how the reader checks their prediction.
- **Resting view** that teaches the same point at phone width and in the
  Markdown export. For motion, identify the decisive frame or before/after pair.

Keep the existing plan's `figure`, `teaches`, and `source` fields. Carry the
chosen treatment and stable figure ID through outline repairs and any audio
reel. Preserve an approved figure when the section's teaching question and
evidence still hold.

## Choose a treatment

| Evidence the reader needs | Starting point |
| --- | --- |
| Boundaries, route choices, time order, or a before/after topology | **Diagram Design**. Pick the meaning of each node and edge first, then choose a sequence, swimlane, state map or architecture delta. |
| A part occludes, contains, connects to or moves through another | **Anatomy**. Use a cutaway or fixed isometric SVG with real attachment points and meaningful depth order. |
| One gesture reveals a layer, boundary, local group or adjacency | **Hairline**. Start with a complete resting composition and emphasize one response. Mirror the gesture with a named control. |
| Magnitude, rate, threshold, or trade-off | **Native study chart**. Choose from the axis semantics, group only comparable cases, label the units and surface the decisive numbers in text. |
| A distribution, linked comparison or annotation the native chart cannot express | **Custom SVG chart**. Reuse the site's D3 scales for geometry. Keep the decisive values available in a table or text. |
| A state transition or scheduling policy | **Stepped SVG or DOM**. Align actors and fixed inputs, then make each event inspectable. Use CSS or Anime.js when interpolation clarifies the change. |
| Hidden links, occlusion, or a topology that genuinely changes when viewed from a different angle | **Three.js**. Provide a useful fixed camera and labelled views. Keep navigation and numeric readouts in the DOM. |

Follow the coverage skill's style draw when multiple treatments answer the
question equally well. Add detail where a reader can trace a dependency or
identify a part. Keep quantitative distances on a common scale even when a
companion topology view uses depth.

Read [Upstream patterns](references/upstream-patterns.md) for the chosen
design reference. Read [Chapter integration](references/chapter-integration.md)
for the packet, Lab, motion and browser contracts.

## Verify the inference

Recompute the decisive value or state independently. Load the actual chapter
at desktop and 390 px in both themes. Read the labels and marks at rest.
For an interactive figure, exercise the named controls with keyboard and
touch, inspect the changed state, and verify reset and reduced motion. For
Three.js, also run with WebGL unavailable and compare the fallback's answer
with the live scene. Confirm the Markdown sibling and any narrated cue show
the same evidence. Run the chapter and collection diagram checks described in
[Chapter integration](references/chapter-integration.md).
