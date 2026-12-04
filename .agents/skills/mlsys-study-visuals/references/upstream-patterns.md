# Upstream patterns for MLSys figures

Use the reference that answers the figure brief. The source links below point
to reviewed revisions. Apply the chapter's existing typography, figure
tokens and semantic colours when translating a pattern to the site.

## Anatomy for parts and paths

Open the [installed Anatomy skill](../../anatomy/SKILL.md) and the relevant
[craft](../../anatomy/references/craft.md) or [kit](../../anatomy/references/kit.md)
section. The local lock pins this copy to the upstream revision below.
[Anatomy at the pinned revision](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80)

- Define a camera and build related parts in one geometry model. Keep their
  attachment points and world coordinates consistent across states.
- For a route through hardware, draw real terminals and show which crossings
  pass behind another object. Use exploded views or a cutaway when the
  interior relationship answers the question.
- Inspect overlaps at the resting and changed poses. Use Anatomy’s geometry
  and line audits when using its kit for routed or articulated parts.
- Use an original compact SVG for a fixed teaching view. Detail should make
  an interface, slot, link or failure boundary easier to identify.

## Hairline for a single responsive gesture

Use **create** for an original line figure and **adopt** when the input is an
existing SVG to reinterpret as solids. Read the rule sheet alongside the
matching skill when adapting the pattern.
[Create](https://github.com/lucasmarkes/hairline/blob/034f4bf9902c6adcf3cf39d82f85e6010cb4e094/skills/hairline-create/SKILL.md)
[Adopt](https://github.com/lucasmarkes/hairline/blob/034f4bf9902c6adcf3cf39d82f85e6010cb4e094/skills/hairline-adopt/SKILL.md)
[Rules](https://github.com/lucasmarkes/hairline/blob/034f4bf9902c6adcf3cf39d82f85e6010cb4e094/skills/hairline-create/rules.md)

- Make the rest pose establish the object and its parts. Change one
  property that exposes a real relation, such as lifting a logical block
  above its physical slot or isolating all the links in one rail.
- Base hit testing on stable positions when the rendered parts move, so a
  change caused by selecting an object cannot immediately deselect it.
- Keep line emphasis quiet and place exact names and values beside the
  stage. Mirror pointer selection with DOM controls and a visible readout.
- For a tour, pick the stops that move the explanation forward. Leave the
  requested comparison on screen long enough to read it.

## Diagram Design for structure and editorial hierarchy

Read the semantic pattern first, then the one type reference it recommends.
For example, use a sequence or swimlane for the first stalled request, an
architecture delta for a changed route, or a layer stack for ownership.
[Skill](https://github.com/cathrynlavery/diagram-design/blob/c2ca51da4add9bb0ab0e4f3acecb96567cfb93b2/skills/diagram-design/SKILL.md)
[Semantic patterns](https://github.com/cathrynlavery/diagram-design/blob/c2ca51da4add9bb0ab0e4f3acecb96567cfb93b2/skills/diagram-design/references/semantic-patterns.md)
[Animation](https://github.com/cathrynlavery/diagram-design/blob/c2ca51da4add9bb0ab0e4f3acecb96567cfb93b2/skills/diagram-design/references/animation.md)

- Give every edge a meaning a learner can trace, such as a message, a
  dependency or a permitted transition. Group shared regions and keep the
  viewpoint aligned across baseline and variant.
- Put the first divergence or bottleneck in the strongest accent. Use direct
  labels for the deciding marks. Split a dense topology into successive
  views that preserve node names and coordinates.
- Use SVG or native charts for the packet. Keep the upstream HTML template
  useful as a prototype when exploring composition.

The upstream repositories license their code under MIT. Preserve the
applicable notices and check asset-specific terms if adapting upstream code
or artwork. The workflow uses design references and the site's installed
dependencies by default.
