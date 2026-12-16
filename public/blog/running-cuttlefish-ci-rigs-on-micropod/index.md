---
title: Running Cuttlefish CI rigs on Micropod
date: '2026-12-08T00:00:00.000Z'
description: >-
  How Cuttlefish runs multi-tenant CI on Micropod's shared HVF engine: scoped
  Docker sockets, 15-ecosystem caches, isolated kind clusters and atomic
  upgrades.
homepage:
  title: Sharing one Mac across CI jobs
  description: >-
    Two Cuttlefish jobs can both tag an image “app:ci” in the same VM. Micropod
    gives each job a private Docker socket and keeps its tags separate.
labels: 'kubernetes,ci,containers,apple-silicon,performance'
release: true
heroImage: /blog/running-cuttlefish-ci-rigs-on-micropod/hero.webp
takeaways:
  - >-
    Cuttlefish runs multi-tenant CI jobs on one shared Micropod HVF machine.
    Every job's Docker socket and image tags stay scoped to its own family.
  - >-
    A persistent 15-ecosystem cache disk plus sealed Go build stores cut fresh
    untrusted Go jobs from 4.88 s to 0.35 s without letting fork pull requests
    poison shared stores.
  - >-
    Stock kind clusters hit Ready in 25.2 s (faster than OrbStack in 11 of 11
    rounds) while micropod kind hits Ready in 12.7 s and loads 150 MiB images in
    0.83 s without crossing vsock.
  - >-
    Journaled rig upgrades stage signed payloads while jobs run, drain through
    Cuttlefish and swap Micropod.app atomically via renamex_np with automatic
    rollback on a failed health gate.
markdown_url: /blog/running-cuttlefish-ci-rigs-on-micropod/
canonical_url: 'https://benebsworth.com/blog/running-cuttlefish-ci-rigs-on-micropod/'
---
## Key takeaways

- Cuttlefish runs multi-tenant CI jobs on one shared Micropod HVF machine. Every job's Docker socket and image tags stay scoped to its own family.
- A persistent 15-ecosystem cache disk plus sealed Go build stores cut fresh untrusted Go jobs from 4.88 s to 0.35 s without letting fork pull requests poison shared stores.
- Stock kind clusters hit Ready in 25.2 s (faster than OrbStack in 11 of 11 rounds) while micropod kind hits Ready in 12.7 s and loads 150 MiB images in 0.83 s without crossing vsock.
- Journaled rig upgrades stage signed payloads while jobs run, drain through Cuttlefish and swap Micropod.app atomically via renamex_np with automatic rollback on a failed health gate.

Desktop container apps assume one developer owns every container on the Mac. On a shared CI rig, that assumption breaks on day one. Any job holding `/var/run/docker.sock` can kill another job's containers, hijack `golang:1` or corrupt a shared cache.

That gap shaped how we wired [Cuttlefish](https://github.com/skunkworq/cuttlefish) onto Micropod's shared HVF engine. One M5 Max runs a single rootless Linux VM sized at 16 vCPU and 48 GiB RAM. Cuttlefish schedules CI attempts and GitHub Actions jobs onto it. Micropod isolates each job's containers, image tags and cache writes.

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Per-family Docker sockets and scoped image names

Under `micropod machine cache policy --docker-socket any --image-names family`, every job that mounts `/var/run/docker.sock` gets its own delegated family socket instead of root access to the engine.

- **Scoped containers and networks**: `docker ps -a`, `docker logs` and `docker rm -f` only see containers created inside that job's family. When the parent job exits, Micropod reaps every child container, network and anonymous volume in the family.

- **Scoped image tags (`imageNames: family`)**: when a job runs `docker build -t app:ci` or `docker tag`, Micropod stores that name under `micropod.invalid/<family key>/`. Two parallel jobs building `app:ci` never clobber each other, and an untrusted job can never hijack a trusted pipeline tag.

- **24-hour anonymous pull leases**: family-scoped pulls previously vanished when the job ended, forcing repeated downloads of `testcontainers/ryuk` (4.2 to 4.6 s) or `moby/buildkit` (8.3 to 8.8 s). Anonymous pulls now stay cached for 24 hours under an unnamed lease (32 images or 4 GiB max). The next job verifies the tag with one HEAD request and reads bytes locally.

```bash
# Shared-engine Cuttlefish rig policy on a dedicated Mac
micropod machine cache policy --docker-socket any --default-limits none --image-names family
micropod machine host-ports allow 7678
micropod machine host-reach refuse
```

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Only the Mac's local owner socket (`~/.micropod/api.sock`) can change trust tiers, socket delegation or privileged policy. Calls over loopback TCP return `permission_denied`.

## Fifteen shared caches and sealed Go stores

Most CI waste comes from repeating package downloads and cold compiler work. Micropod attaches a dedicated persistent `caches.ext4` disk into the HVF VM and wires environment variables and mounts automatically across 15 ecosystems: `gomod`, `gobuild`, `npm`, `pnpm`, `yarn`, `yarnberry`, `pip`, `uv`, `cargo`, `corepack`, `maven`, `gradle`, `bun`, `sccache` and `playwright`.

Trust boundaries stay strict without sacrificing speed:

1. **L0 verified stores**: content-hash-verified caches (`gomod`, `npm`, `pnpm`) share globally across projects. POSIX default ACLs keep files readable across non-root container UIDs.

2. **Volatile overlayfs CoW views**: untrusted fork PRs mount the shared cache read-only with a volatile upper layer discarded on exit. Untrusted jobs read warm dependencies at ext4 speed and never poison shared bytes.

3. **Sealed Go build store**: a fresh project with no trusted writer once compiled 229 stdlib and 125 third-party packages cold (`4.88 to 5.27 s`). Seeding those slices in the engine cut untrusted readers to `0.35 to 0.43 s` and `1.4 MB` written.

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

## Running kind and docker-in-docker inside CI jobs

Integration pipelines often need a real Kubernetes cluster (`kind`) or nested `docker:dind`. Micropod blocks `--privileged` by default because every job shares one guest kernel. Operators opt in explicitly via `micropod machine cache policy --privileged trusted`, allowing trusted jobs on delegated sockets while refusing untrusted ones.

Even better, Micropod publishes a kind node's API server port straight onto the job's own loopback. Stock `kind create cluster` works inside a Cuttlefish job with zero `docker network connect` or `kind export kubeconfig --internal` glue.

Across 11 interleaved rounds on Gamma (8 vCPU, 16 GiB per engine), Micropod beat OrbStack in 9 to 11 rounds. It ran on par with Docker Desktop and Colima. A second ordinary job beside the cluster listed `0 of 2` of the first job's nodes on Micropod. On OrbStack, Docker Desktop and Colima it saw `2 of 2` and could run `docker rm -f` on them.

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

For faster cluster turns than kubeadm and systemd allow, `micropod kind` uses tuned `k3s` with tmpfs SQLite and static CNI. One-node Ready drops from `25.9 s` to `12.7 s` (2.04x faster) and idle host CPU drops from `15.0%` to `8.8%`. `micropod kind load` streams 150 MiB images inside the guest in `0.83 s` with zero vsock traffic.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

On a shared CI engine, a job's Docker socket should act like a private daemon, not root over the fleet.

## Atomic fleet upgrades without dropping jobs

Upgrading container runtimes on headless Mac rigs used to risk broken launch agents or half-stopped builds. Cuttlefish and Micropod run upgrades through a journaled state machine (`~/.micropod/rig-upgrade/journal.json`, fsynced before every step):

1. **Stage offline**: `micropod update stage` fetches the release, verifies the Ed25519 manifest and Developer ID signature and unpacks under `~/.micropod/releases/`. Active CI jobs keep running.

2. **Drain intake**: `cuttle micropod upgrade` pauses the rig in the Cuttlefish control plane and waits for active attempts to finish.

3. **Atomic swap and health gate**: `micropod update apply --disruptive --already-drained` freezes the old app and swaps `/Applications/Micropod.app` via `renamex_np(RENAME_SWAP)`. It then restarts launchd agents and verifies live sockets plus a smoke container.

4. **Automatic rollback**: if any required service misses the 120-second health gate, the engine restores the previous release before Cuttlefish reopens intake.

```bash
# Fleet upgrade driven by Cuttlefish with zero dropped jobs
cuttle micropod upgrade --version 0.20.0 --print-commands
cuttle micropod upgrade --version 0.20.0 --yes
```

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Shared-engine rigs trade kernel isolation between jobs for speed and shared caches. Privileged jobs (`--privileged trusted`) run as root on the shared kernel, so enable them only where you trust that tier.

## What we still watch closely

BuildKit's shared layer cache keys steps on declared inputs, not secrets or network side effects. Aligning BuildKit cache isolation with `imageNames: family` stays on the roadmap. We also pin CRI pod sandbox CPU weight at `100` instead of CRI's default `1`. That keeps sequential `docker run` tail latency under `0.50 s` beside 32 busy compiler loops.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod
