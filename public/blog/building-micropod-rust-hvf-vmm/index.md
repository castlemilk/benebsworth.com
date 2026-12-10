---
title: 'Building Micropod: a Rust Hypervisor.framework VMM for Apple Silicon'
date: '2026-12-06T00:00:00.000Z'
description: >-
  Why per-container micro-VMs hit a wall under CI concurrency, and how one Rust
  VMM on Apple's Hypervisor.framework now backs shared containers, sandboxes and
  persistent Linux VMs.
labels: 'software,rust,apple-silicon,virtualisation,containers'
release: true
heroImage: /blog/building-micropod-rust-hvf-vmm/hero.webp
takeaways:
  - >-
    Booting one micro-VM per container breaks down under parallel CI load: ten
    concurrent containers take 6.5 to 9 seconds on Apple's container CLI,
    compared with 0.1 to 0.25 seconds on a shared Linux VM.
  - >-
    Writing micropod-vmm directly in Rust on Apple's Hypervisor.framework gave
    us full control over GICv3 interrupts, Virtio-FS host notifications, sparse
    mincore(2) snapshots and sub-100 ms boots.
  - >-
    One VMM binary now drives three distinct workloads on Apple Silicon: a
    shared Docker engine, 171.7 ms ephemeral sandboxes and persistent
    APFS-backed Linux VMs.
  - >-
    Correctness bugs across host-guest boundaries hurt more than raw speed:
    hard-link FUSE inodes, O_APPEND writes and stable MAC addresses across
    restarts all bit real workloads first.
markdown_url: /blog/building-micropod-rust-hvf-vmm/
canonical_url: 'https://benebsworth.com/blog/building-micropod-rust-hvf-vmm/'
---
## Key takeaways

- Booting one micro-VM per container breaks down under parallel CI load: ten concurrent containers take 6.5 to 9 seconds on Apple's container CLI, compared with 0.1 to 0.25 seconds on a shared Linux VM.
- Writing micropod-vmm directly in Rust on Apple's Hypervisor.framework gave us full control over GICv3 interrupts, Virtio-FS host notifications, sparse mincore(2) snapshots and sub-100 ms boots.
- One VMM binary now drives three distinct workloads on Apple Silicon: a shared Docker engine, 171.7 ms ephemeral sandboxes and persistent APFS-backed Linux VMs.
- Correctness bugs across host-guest boundaries hurt more than raw speed: hard-link FUSE inodes, O_APPEND writes and stable MAC addresses across restarts all bit real workloads first.

Micropod started as a thin macOS front end over Apple's `container` CLI. That model gives every container its own Linux kernel and Virtualization.framework VM. It feels clean for one shell session. It falls apart the moment a CI build starts ten containers at once.

Ten parallel starts on Apple's per-VM runtime took 6.5 to 9 seconds on an Apple M5 Max. Its `apiserver` serialised deletes and image reads behind one lock. Every new container booted another kernel, burned fresh guest RAM and dropped the Linux page cache on exit.

We kept per-VM isolation for untrusted code. For everyday Docker, Compose, BuildKit and CI fleets, we built a custom Rust virtual machine monitor (`micropod-vmm`) directly on Apple's `Hypervisor.framework`.

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Why build on Hypervisor.framework instead of Virtualization.framework

Apple's `Virtualization.framework` (`VZ`) hides almost every lever that decides VM speed and POSIX fidelity. You cannot inspect dirty guest pages with `mincore(2)` for sparse memory snapshots. You cannot wire custom `kqueue` and `FSEvents` invalidations into a Virtio-FS server. You cannot tune virtqueue sizes, multi-queue block threads or GIC interrupt coalescing.

`Hypervisor.framework` sits one layer lower. It exposes ARM64 vCPU execution (`hv_vcpu_run`), stage-2 guest memory mapping (`hv_vm_map`) and the hardware GICv3 distributor (`hv_gic_*`). Everything above that belongs to your own process.

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

Writing a VMM in Rust sounds daunting until you count the devices a modern ARM64 Linux guest actually needs. Linux 7.3 boots cleanly with a flat device tree, a `VirtioConsole`, a `PL031` real-time clock, `PSCI` power calls and five Virtio MMIO devices: block, filesystem, network, vsock and balloon.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Ownership of the virtio ring matters more than raw CPU speed. Every big win in Micropod came from deleting wasted exits, copies or host-guest round-trips.

## Three languages, clear ownership

Micropod splits cleanly along the host-guest boundary. Each layer uses the language with the cleanest direct bindings for its job.

- **Rust (`vmm/`)** owns `micropod-vmm`: `Hypervisor.framework` vCPU loops, zero-copy `mmap` kernel loading, GICv3 SPI deduplication, `VirtioConsole` (`hvc0`), `VirtioBlk` (multi-queue + `F_PUNCHHOLE`), `VirtioFs`, `VirtioNet` (`GUEST_TSO4`), `VirtioVsock`, `VirtioBalloon` and sparse `mincore(2)` snapshots.
- **Go (`vmm/guest-init/` and `guest/runner/`)** owns PID 1 inside Linux (`mp-hvf-init`) and the container daemon. It speaks CRI to `containerd` 2.2, serves the Docker Engine API over vsock, enforces per-family isolation and manages BuildKit and 15-ecosystem caches.
- **Swift (`Sources/`)** owns the macOS CLI, desktop app, Connect and REST API, 81-tool MCP server, Sparkle updater and `launchd` supervision.

Keeping the Rust VMM self-contained pays off every time we add a new workload. One tested binary (`163` Rust tests) boots the shared container host, ephemeral sandboxes and persistent Linux VMs alike.

## Making Linux feel native on macOS

Speed alone fails if normal developer tools trip over subtle virtual hardware quirks. Early guests exposed three gaps that broke real scripts before any benchmark ran.

1. **Wall clock at boot**: without a hardware RTC, Linux booted into `1970-01-01`. TLS checks failed and `make` choked on future timestamps. An ARM `PL031` RTC (`0x09010000`) sets UTC before PID 1 starts.

2. **Entropy and vCPU hotplug**: `/chosen/rng-seed` injects 64 bytes of macOS CSPRNG entropy so `getrandom(2)` never stalls boot. Parking secondary vCPUs on `PSCI_CPU_OFF` fixes crashes during CPU hotplug.

3. **POSIX coherence over Virtio-FS**: hard links once returned distinct FUSE `nodeid` values, breaking `git` and `go build`. `O_APPEND` writes also landed at stale offsets. Indexing nodes by `(st_dev, st_ino)` and routing appends through `writev` closed both gaps.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Host-guest boundaries punish hidden assumptions. Stock Git, Go and Docker tests inside the real guest uncovered our stable-MAC, hard-link FUSE nodeid and O_APPEND bugs.

## One VMM for containers, sandboxes and persistent Linux VMs

Once `micropod-vmm` booted under 100 ms and idled at ~27 wakeups per second, reusing it beyond Docker became obvious.

- **Shared HVF Docker engine (`micropod machine`)**: one VM serves `docker`, Compose, BuildKit, Testcontainers and `kind`. Our scale rig ran 1,000 live containers on 16 vCPUs at ~7 MiB idle guest RAM each.

- **Ephemeral sandboxes (`micropod sandbox run`)**: untrusted commands boot an isolated micro-VM on HVF over an APFS-cloned rootfs (`171.7 ms` median, 2.03x faster than Apple VZ). Flags that need Apple VZ's MITM proxy route back to VZ automatically.

- **Persistent Linux VMs (`micropod vm`)**: Debian or OCI devboxes run directly on `micropod-vmm` with `mp-hvf-init` as PID 1. `vm create` boots in 154 to 273 ms, `vm exec` answers in 16.7 ms CLI wall, `vm snapshot` takes 26.6 ms and idle host CPU sits at 0.252%.

```bash
# Shared Docker engine, fast sandbox and persistent Linux VM from one CLI
micropod machine start
micropod sandbox run golang:1.27.4 -- go test ./...
micropod vm create devbox golang:1.27.4 --disk 8
micropod vm snapshot devbox clean
```

## What stays hard

Building your own VMM trades framework limits for maintenance ownership. We avoid Rosetta for Linux because it depends on undocumented Apple Virtio-FS ioctls, so `linux/amd64` binaries run under QEMU 10.0.13 user-mode emulation (fine for light tooling, 11x to 13x slower on heavy CPU builds).

Docker API parity also takes steady grinding. We recently unlocked concurrent `docker create` I/O outside the engine mutex, added zero-spool native `arm64` `docker load`, fixed pre-start `docker cp` and parallelised Compose waves. The remaining edge cases live in Swarm and legacy plugin APIs.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod

## Read next

- [Sub-100 ms Linux VMs: chasing every exit, wakeup and flush in Micropod](/blog/sub-100ms-linux-vms-and-vmm-performance/) — paired A/B receipts for the VMM, Virtio devices and Linux VMs.
- [Running Cuttlefish CI rigs on Micropod](/blog/running-cuttlefish-ci-rigs-on-micropod/) — multi-tenant job isolation, 15-ecosystem caches and atomic rig upgrades.
- [Eight CI services on one Mac with Micropod](/blog/micropod-ci-on-apple-silicon/) — our earlier bridge networking and Virtio-FS keep-cache measurements against OrbStack.
