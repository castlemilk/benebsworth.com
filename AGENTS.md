# Agent notes — benebsworth.com

## ui-sdk (SPEC-01 hardware skin)

Before using ui-sdk, follow the `ui-sdk` skill if it's installed, and read
`node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also
search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read
`rendering.md` next to it.

- Packages: `@ui-sdk/react` + `@ui-sdk/core` (npm).
- Styles: `app/globals.css` imports `@ui-sdk/core/web.css` in
  `layer(components)` after Tailwind — keep that order so Tailwind's base
  doesn't reset the skin.
- Components come from the SPEC-01 shadcn registry, registered as
  `@spec-01` in `components.json`: `npx shadcn@latest add @spec-01/<name>`.
- Only the knowledge console is wrapped in `<Hardware>` (`components/ui/hardware.tsx`).
  Keep the editorial shell outside it; everything inside inherits its skin.

## Interactive study diagrams

For new or substantially revised Study packets and technical posts, use the
[interactive-study-diagrams skill](.agents/skills/interactive-study-diagrams/SKILL.md).
Plan visuals by section in a co-located `diagram-plan.json` and run
`task lint:diagrams` before handoff. Review the rendered figures against their
learning goals in the browser.

For narrated studies, use [study-slide-reels](.agents/skills/study-slide-reels/SKILL.md)
when authoring or reviewing the visuals that follow the transcript.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
