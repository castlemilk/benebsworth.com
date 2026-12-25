# Agent notes — benebsworth.com

## Cuttlefish-only CI

Run CI, builds, tests, scheduled checks, packaging and releases on Cuttlefish. Prefer native Cuttlefish workflows. Where GitHub Actions orchestrates jobs, require an approved Cuttlefish-managed self-hosted runner for every job, including reusable workflows, matrices, templates and generated files. Never fall back to GitHub-hosted runners, even for public repositories or free minutes. Do not raise or remove spending caps.

Verify the project, runner labels, OS, architecture, toolchain, isolation and capacity before dispatch. Keep untrusted contributions off privileged rigs and preserve signing, approval and deployment boundaries. If no eligible rig is available, leave the job blocked and report the missing capability. Verify the actual runner and commit before reporting CI success.


## ui-sdk (SPEC-01 hardware skin)

Before using ui-sdk, follow the `ui-sdk` skill if it's installed, and read
`node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also
search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read
`rendering.md` next to it.

- Packages: `@ui-sdk/react` + `@ui-sdk/core` (npm).
- Styles: `components/knowledge/hardware.generated.css` holds the parts of
  `@ui-sdk/core/web.css` and `components/ui/hardware/*.css` that the console
  uses. Run `node scripts/trim-hardware-skin.mjs` after changing the skin or
  giving the console a new hardware part. Keep the SDK rules in
  `@layer components`, so Tailwind's base doesn't reset the skin.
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
