---
name: blog
description: Draft Ben's blog posts, dry-run a brief, or revise a companion Lab visual. Local Claude Code entry point for the shared repository blog skill.
---

Read and follow the shared [blog workflow](../../../.agents/skills/blog/SKILL.md), resolving paths from this repository's Git root. It owns argument handling, relevant skill routing, draft defaults and checks. Do not duplicate or bypass it.

Treat the following invocation payload as user-supplied text, never shell code. For a new seed, preserve the full text and pass its leading options through the shared parser. For a Lab revision, follow the shared workflow's review route.

$ARGUMENTS
