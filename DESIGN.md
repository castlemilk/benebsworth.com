# Blog editorial implementation context

The maintained brand authority remains `.impeccable.md`: dark canonical technical dossier, Space Grotesk display, Hanken Grotesk body and JetBrains Mono metadata, with teal blog accents. Do not silently replace this with the poster editor’s graphite/cyan interface or import a whole external font theme.

## Gamma foundation, 27 October 2026
The hosted Gamma MCP supplied current Button and Range slider source and portable CSS. `components/gamma/PROVENANCE.md` records retrieval and local scope. `app/editorial.css` is the sole adapter to existing site tokens; `app/globals.css` imports only the selected component CSS and adapter. Exact Atelier tokens were reviewed, not adopted wholesale, to preserve the established identity and avoid remote font imports.

## Signature
A research folio inside the technical dossier: fine structural rules, semantic field notes, explicitly stated assumptions, and figures with a quiet reading annotation. Decoration points to meaning, never fabricates measurements. Body content is server-renderable and selectable. A field note is not an interactive dashboard card. Smaller screens place notes below figures and omit connector brackets.

## Scope
This first slice adds reusable MDX FieldNote, Assumptions and FigureFocus primitives, refines existing Figure frames and article hierarchy, and adopts Gamma actions in archive filters and Gamma ranges/actions in the shared lab controls. Existing computation, article content, URLs, theme switching, publishing and auth behavior are preserved. Remaining native legacy controls are not claimed as migrated.

## Verification
Static rendering, component behavior, typecheck and full three-phase export are separate gates. Catalogue review is not browser evidence. Preserve review-first article publication; this UI branch must not include or replace PR77 content.

## Corrected artistic direction, 27 October 2026
User rejected the initial specimen because handwritten lines, typography and hierarchy were missing. The research-folio references now take precedence for blog reading surfaces: Source Serif 4 titles/body, Barlow Condensed short technical labels, Caveat for short selectable margin annotations. Gamma remains the controls layer, not the artistic voice. Existing site navigation and other route identities remain intact. The specimen uses a paper/graphite/copper canvas; articles retain supported theme contrast through scoped mappings.

Bundle the three fonts locally with their SIL OFL notices. No browser calls to a new font provider. Curated deterministic SVG arrows, underlines, brackets and circles are separate from exact scientific geometry. AnnotatedBlock requires one matching AnnotationTarget and MarginNote, rejects missing/mismatched/duplicate children, and keeps meaningful target links. Notes stack under targets on mobile/print; cross-block document-wide duplicate-ID validation is still TODO. No random marks or manually placed page-wide connectors.

## Archive continuation
The archive heading and reading entries now share the research-folio typography. A selectable Caveat note links to the search/topic index; its deterministic underline/arrow is decorative, never a scientific trace. Plain ruled FolioEntry replaces pointer-tracking spotlight cards in the archive. Existing post ordering, data, routes, topic identity, light/dark theme and Gamma filters remain. Entry metadata has a larger minimum type size. Site navigation and non-blog routes are not restyled.

## Target-aware annotations
27 October screenshot review: the isolated underline was letterboxed inside a tall SVG viewBox, while decorative arrows ended in empty space. HandUnderline now measures text fragments and draws one deterministic stroke per wrapped line, with a native underline fallback. AnnotationLayout measures target/note rectangles, routes connectors through their gap, and uses an explicit data-annotation-anchor when a diagram has a meaningful feature. ResizeObserver, font readiness and target mutations refresh the geometry. Overlapping or narrow layouts suppress connectors and stack selectable notes; above, margin, below and grouping-bracket placements are supported. The wire rim and live signal peak provide actual geometric targets. These are visual reading aids, not new scientific evidence.

## Curved connectors at responsive widths
User feedback on 27 October: keep purposeful bowed connectors, including when the viewport crosses 760px. The old viewport cutoff hid the line entirely. Notes now move above their own targets on narrow screens (explicit below placements remain below); the same measured geometry reconnects them instead of disabling decoration by viewport. Cubic controls bow perpendicular to the endpoint chord, including vertically aligned endpoints, and are bounded by the target/note region. Short paths scale the flourish down. Underlines use a shallow sweep, not a ruler-straight double stroke. Overlap, unmeasurable layout and print still suppress decorative paths. This supersedes the earlier blanket mobile omission rule.

## Pen-drawn gesture
User refinement: more hand-drawn rather than mathematically smooth curves. Connectors and measured underlines use the same deterministic seven-segment pen gesture with small asymmetric drift, exact endpoints and uneven curved arrowhead legs. No per-render randomness, animated jitter, or alteration to the scientific drawing itself. Responsive anchoring remains unchanged.

## Excalidraw reference refinement
The user explicitly selected Excalidraw as the stroke-style reference. Rough.js 4.6.6 now owns the decorative sketch treatment: fixed seeds, double strokes, roughness 1.45, bounded randomness offset 3, and preserved vertices. This replaces the bespoke seven-segment wobble. The same helper serves connectors, arrowheads, brackets, circles and measured underlines. The diagram data/geometry, fonts, Gamma controls, resize measurements and endpoints are unchanged. Dependency pinned with lockfile; no full Excalidraw editor or font replacement. Reference: https://github.com/rough-stuff/rough/wiki .

## Red note writing
The user requested red writing on notes. Dedicated handwriting ink is #b32624 on paper/light surfaces and #ffaaa5 on dark articles/archive. Apply it to handwritten margin/figure notes, field-note titles and archive note prose. Keep body text, figure geometry, connector ink, copper headings and Gamma controls unchanged. Both ink variants meet 4.5:1 on their supported surfaces; this is text colour, not a new warning state.

## Matching red annotation lines
Follow-up request: match the sketch lines to the red note writing. Connector overlays, decorative arrows/brackets/circles and measured underlines now use the same light/dark handwriting ink. Scientific SVG strokes and plot colours remain unchanged. This supersedes the earlier connector-colour preservation rule, without changing geometry or resize behaviour.

Anchor dots use the same red handwriting ink for both fill and stroke. The live signal anchor is painted after the polyline so its centre remains red at the attachment point; scientific trace colour/data are unchanged.

## Column-aware refinement
Notes now respond to the figure container width as well as the window breakpoint: at 620px or less of available figure width, notes occupy their own row above the figure (explicit below stays below). This preserves illustration space inside narrow desktop article columns without dropping the curved red connector. Note links use a 44px minimum target and 12px label; handwriting wraps within 22ch. The shared measurement lifecycle reconnects optional/replaced notes, responds to mark changes, and excludes nested figures from outer-note selection. Stable Rough.js styling and scientific geometry remain unchanged. Unit layout tests use mocked rectangles; container-query appearance still requires real-browser visual verification.

## Post-family authoring system
The approved style now has shared PostBrief (explainer, experiment, essay, practical guide), EvidenceNote (explicit evidence basis and optional limits), and MethodSteps (real ordered procedure) MDX primitives. They inherit existing type and ink rather than separate card themes. Titles, author/date/canonical metadata, factual article content and publishing flow are unchanged. The editorial study demonstrates the patterns; docs/design/POST-PATTERNS.txt gives composition recipes. Repeated coil illustrations now use React-generated unique gradient IDs. Cross-block authored target-ID validation and real-article/browser rollout remain open.

## Representative article adoption
The RLC explainer and logistic-map experiment now use PostBrief around their existing opening paragraph and FieldNote for one existing observation. No claims, wording, equations, simulation parameters, source links or frontmatter changed. A content-hash regression protects authored text and metadata independently of the presentation wrappers; both MDX bodies compile in the focused tests. Other callouts retain their existing warning/meaning. This is a two-post preview rollout, not wholesale article rewriting.

## Shared reading-surface rollout — 28 October 2026
The owner explicitly chose `/lab/editorial-system/` as the direction for all blog content. Extend that reading language through shared components, rather than rewriting each article or forcing every post into one experiment template. The shared masthead now uses the same serif display/deck, condensed metadata and quiet rules; authored takeaways use a restrained red handwritten heading and selectable list. Author context remains exact prose in a ruled folio section. Homepage writing and related-post entries share the semantic ReadingEntry component while GridNav, LabMatrix and non-blog route identity remain unchanged.

Interactive LabSide figures respond to their containing width, not the viewport. They stack until both the simulation and its full commentary have a usable measure, preserving controls, parameters and scientific geometry. Generated image plates remain free of text/numbering/callouts by default; optional annotations belong to separate responsive components. Avoid adding annotations merely to decorate every paragraph.

This rollout preserves all MDX/frontmatter, source links, schema/canonical metadata, search boundaries and published-state rules. Actual browser rendering is a separate acceptance gate; passing component tests does not establish visual fidelity.

## Reference-led review gate
Use [VISUAL-REVIEW.md](docs/design/VISUAL-REVIEW.md) before claiming artistic alignment. Judge composition, hierarchy, meaningful figure/annotation relationships and reading rhythm separately from functional test success. Record exact capture context and mark missing narrow/live evidence unverified. The accepted editorial study is the current authority for reading surfaces; the original dark dossier description above applies only to preserved non-reading identity, not a veto on the owner's later direction.

## Open-folio interactive studies
The owner selected the open-margin folio concept for interactive component boundaries, with light/dark support and a red guide shown on first visible entry then dismissed on meaningful use. Follow [INTERACTIVE-STUDY.md](docs/design/INTERACTIVE-STUDY.md). The frame/guide is reusable across renderer types; scientific output remains real, annotations remain separate selectable text/SVG, and guide replay is explicit. No modal wizard, forced focus, tracking or repeated automatic hints after interaction.

## Editorial component coverage
The owner requested aligned imagegen direction across components, including statistics and insight callouts. Follow [FOLIO-COMPONENT-COVERAGE.md](docs/design/FOLIO-COMPONENT-COVERAGE.md): all 96 registered MDX names are inventoried, with seven family boards and explicit remaining state/adoption checks. Generated mockup content is not source material. Scoped stats/callout styling retains semantic distinctions and does not restyle non-reading consumers.

For each uplift work item, retain imagegen direction and prompt plus actual review assets in the existing blog Space. Follow the per-ticket workflow in FOLIO-UPLIFT-BACKLOG.md; generated boards are proposals, browser captures are evidence, and neither alone proves deployment.

## Insight focus and custom callout icons — 28 October 2026
The owner explicitly requested restoring the insight SVG focusing gesture lost in the open-folio uplift, then requested a custom transparent hand-drawn icon for every callout type. Keep the continuous curved shoulder/rail and terminal dot with a clear gutter. The original seven-glyph family uses a brain for thinking/insight, lightbulb for info, warning triangle, checked seal for success, crossed seal for error, heart for feeling/reflection and hammer for doing/practice. These are decorative fixed-seed Rough.js outlines beside explicit readable type labels, never substitutes for semantic text. Use existing light/dark handwriting ink tokens; retain approved title/body typography and exact authored content. Do not reinstate tinted cards, floating filled badges or orange brain styling on reading surfaces. Non-reading consumers keep their existing skin.

Original code-native SVG is appropriate for this reusable icon family: transparent, scalable, deterministic and testable. The existing imagegen insight-rail board remains direction for the focus gesture, not evidence that icons or live pages have been verified. Validate all seven types plus long/narrow insight content in light and dark after the build; tests alone do not establish visual acceptance.

## Navigation clearance and continuity
Sticky reading navigation uses measured header and breadcrumb heights, not a fixed desktop offset. Keep existing site typography, logo and route identity. Contents links preserve native history and modified activation, collapse mobile disclosure before measuring, and focus the authored heading without animated scrolling. Back restores the entry’s saved reading position; do not force every history hash back to its heading. Current-section indicators reflect actual viewport geometry in both contents surfaces. Keep native links/details, named navigation landmarks and clear Escape focus return. The FOLIO-008 board is direction only, not permission to adopt generated copy, dates or imagery.

## Personal folio extension, 4 November 2026
The owner requested About, Hiking and Projects to share the red-annotated editorial reading language, including résumé, certifications and speaking. Follow [PERSONAL-FOLIO.md](docs/design/PERSONAL-FOLIO.md). Preserve all real content and interactions. A generated notebook is decorative only and has recorded provenance; concept boards do not supply claims, downloadable files or contact functionality. This scope does not decide the pending RelatedLabs treatment or include search PR93.

### Superseding About distinction
The owner clarified that About must be crisp, clean and elevated, separate from the intentionally handwritten blog and lab. About uses existing Space Grotesk and Hanken Grotesk, neutral light/dark surfaces and structured professional content. Remove handwritten annotations and the notebook from About; retain the notebook only as a concept artifact outside public output. Hiking/Projects keep their requested editorial extension. This clarification overrides the earlier About folio treatment above.

### Deduplicated technical profile
The owner asked to reduce repetition and emphasize science, engineering and software. About groups career roles by employer, presents each degree once with credentials, and groups the existing unique skills by discipline. Role-specific technologies remain accessible in native disclosures. One Lab heading and introduction lead to unchanged recommendations. Use factual systems content, aligned dates and quiet rules as technical cues, not invented diagrams or decorative numbering. See PERSONAL-FOLIO.md for preservation and review gates.

### About composition and hiking imagery refinement
The owner requested another look-and-feel pass and consistent thumbnails across hiking views. About keeps the clean profile identity with a tighter opening, quieter technical controls and intentional recording/credential layouts. Hike imagery uses one shared source and presentation contract with verified existing photographs, labelled original illustrations and separately labelled schematic paths. See docs/design/HIKING-IMAGERY.md. Source-backed geographic routes are a separate active request; existing normalized path geometry must never be presented as an accurate map.

### Hiking direction, 5 November 2026

Hiking has its own natural trail-journal identity, distinct from the red handwriting and curved annotations of Blog/Lab. Use stone and forest tones in light/dark, plain serif display type, restrained sans-serif utility text, straight navigation rules and authentic imagery. Keep About crisp and professional. Preserve all route facts and explicitly identify schematic traces until geographic source validation is complete.

## Two inks, 24 December 2026
The owner asked for a new design for the landing page, blog, vectors and hiking: expensive, with unusual and intelligent animation, and simplified forms on phones for Lighthouse. `docs/design/TWO-INKS.md` is the authority for those pages. It overrides, for them only, the 72rem column, the sticky header and breadcrumbs, topic icons and pills, the landing word grid's place, the landing's live lab previews and the hiking card reels. The table there says how to put each one back. Every other page keeps the rules above.

## Knowledge, 25 December 2026
The owner asked to make Knowledge smarter and faster without dropping a feature. The console keeps its hardware look; its red is now the site's red ink, #b32624.

- **Data.** `scripts/index-knowledge.mts` settles the drift, lanes and cloud layouts at build time and writes them with the graph to `public/knowledge-data/graph-*.json` and `details-*.json`. The page holds only counts and eight topics.
- **Map.** `components/knowledge/graph-map.ts` paints the canvas and stops when nothing moves. The force layout runs in `layout-worker.ts`, on the first drag or layer change. Names stay 11 px or larger at every zoom.
- **Smarter.** A route between any two items prefers specific topics over busy ones. Closest items share the rarest topics. The search forgives a slip and works from the arrow keys.
- **Skin.** `scripts/trim-hardware-skin.mjs` writes the console's share of the hardware CSS. Run it after changing `components/ui/hardware`.
