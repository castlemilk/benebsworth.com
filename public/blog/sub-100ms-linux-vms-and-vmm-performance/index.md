---
title: 'Sub-100 ms Linux VMs: chasing every exit, wakeup and flush in Micropod'
date: '2026-12-10T00:00:00.000Z'
description: >-
  Paired Apple M5 Max benchmarks of Micropod's HVF VMM: 154x fewer boot MMIO
  exits, 15.4x fewer idle wakeups, 7.2 GiB/s eth0 downloads, 4.09x fsync-storm
  disk IOPS and the 4-queue VirtioFs bug we caught.
homepage:
  title: "Booting Linux in under 100\_ms"
  description: "Each byte of the boot log triggered a VM exit. Batching console writes and memory-mapping the kernel cut median cold boot time from 127 to 98\_ms on an idle M5\_Max."
labels: 'software,performance,rust,apple-silicon,linux'
release: true
heroImage: /blog/sub-100ms-linux-vms-and-vmm-performance/hero.webp
takeaways:
  - >-
    VirtioConsole (hvc0) cut boot MMIO exits 154x (36,460 to 236). Quiet cold
    Linux boots dropped to 98.36 ms median.
  - >-
    Event-driven kqueue, coalesced GIC SPIs and VIRTIO_RING_F_EVENT_IDX dropped
    idle host wakeups 15.4x (423.5/s to 27.5/s) and quiet idle CPU 2.69x (0.805%
    to 0.299%).
  - >-
    Multi-queue VirtioBlk lifted 16 KiB random reads under an fsync storm 4.09x
    (21,506 to 87,894 IOPS), while GUEST_TSO4 doubled eth0 downloads to 7,200
    MiB/s.
  - >-
    Defaulting VirtioFs to 4 queues regressed parallel walks by 79% from
    Mutex<FsCore> contention. Reverting to 1 queue turned it into a 12.7% win.
markdown_url: /blog/sub-100ms-linux-vms-and-vmm-performance/
canonical_url: 'https://benebsworth.com/blog/sub-100ms-linux-vms-and-vmm-performance/'
---
## Key takeaways

- VirtioConsole (hvc0) cut boot MMIO exits 154x (36,460 to 236). Quiet cold Linux boots dropped to 98.36 ms median.
- Event-driven kqueue, coalesced GIC SPIs and VIRTIO_RING_F_EVENT_IDX dropped idle host wakeups 15.4x (423.5/s to 27.5/s) and quiet idle CPU 2.69x (0.805% to 0.299%).
- Multi-queue VirtioBlk lifted 16 KiB random reads under an fsync storm 4.09x (21,506 to 87,894 IOPS), while GUEST_TSO4 doubled eth0 downloads to 7,200 MiB/s.
- Defaulting VirtioFs to 4 queues regressed parallel walks by 79% from Mutex<FsCore> contention. Reverting to 1 queue turned it into a 12.7% win.

Even after Micropod's shared container engine beat OrbStack on Virtio-FS mounts and Testcontainers, `micropod-vmm` still carried obvious desktop-class overhead. Every boot trapped 36,460 MMIO exits printing early kernel bytes through an emulated PL011 UART. Every idle VM woke macOS 423 times per second with all four vCPUs asleep in `WFI`.

I profiled the Rust VMM, `mp-hvf-init` and our Linux VM paths on Gamma. Gamma is an 18-core Apple M5 Max with 128 GiB RAM, macOS 26.5.1 and Linux `7.3.5-micropod-cc` (16 KiB pages). Every number below compares `v0.20.0` (`c6dbe1837`) against `perf/vmm-linux-vms` (`77356ad78`) using paired interleaved runs, with raw JSON receipts in [docs/benchmarks/2026-12-10/hvf-vmm-and-linux-vms.json](https://github.com/castlemilk/micropod/blob/master/docs/benchmarks/2026-12-10/hvf-vmm-and-linux-vms.json).

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Cutting 154x boot exits and 15.4x idle wakeups

Tracing a cold boot showed 99.3% of MMIO traps came from `printk` writing one byte at a time to PL011. Adding `VirtioConsole` (`hvc0`) moved console traffic onto batched virtqueue descriptors. Boot MMIO exits fell from 36,460 to 236.

Zero-copy `mmap` kernel loading (plus transparent `Image.gz` support) stopped the VMM from touching unused boot RAM. Idle host physical footprint dropped 29.6 MiB (`145.3` to `115.7 MiB`). Quiet cold Linux boot fell 22.3% from `126.67 ms` to `98.36 ms` median.

Idle wakeups came from 5 to 20 ms host poll timeouts and redundant interrupt calls. Four changes fixed them:

- **Event-driven `kqueue`**: `EVFILT_USER` wakeups and `EVFILT_VNODE` watchers let host device threads sleep until work arrives.
- **Coalesced GIC SPI assertion**: an asserted-SPI bitmap suppresses duplicate `hv_gic_set_spi` calls while an interrupt line stays high.
- **Lock-free `INTERRUPT_ACK`**: `AtomicU32::fetch_and` removes a hot mutex on every guest IRQ return.
- **`EVENT_IDX` and `INDIRECT_DESC`**: negotiated ring features cut unnecessary doorbell kicks and handle deep scatter-gather chains cleanly.

> [BenchmarkRings component] Interactive grid of concentric radial ring gauges encoding large overhead reductions (for example 154x fewer exits or 15.4x lower wakeups) as remaining inner arcs against a 100% baseline ring, with hover tooltips showing exact before and after measurements.

## Doubling eth0 and isolating fsync storms

Guest egress over `eth0` previously pushed 1,500-byte MTU frames one descriptor at a time. Negotiating `VIRTIO_NET_F_MRG_RXBUF`, `CSUM`, `GUEST_CSUM` and `GUEST_TSO4` lets the host emit 64 KiB GSO super-frames directly into merged guest RX buffers. An async TX worker stops outbound socket backpressure from stalling RX delivery.

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

Single-stream upload stayed flat (`4,195` vs `4,110 MiB/s`). The 2x win lives strictly on host-to-guest downloads where `MRG_RXBUF` and `GUEST_TSO4` coalesce frames.

`VirtioBlk` had a nastier stall. With one virtqueue in `v0.20.0`, an `F_BARRIERFSYNC` flush blocked every read queued behind it. Adding 4 hardware queues (`VIRTIO_BLK_F_MQ`) with per-queue worker threads plus `WRITE_ZEROES` and `DISCARD` (`F_PUNCHHOLE`) isolates flushes from concurrent readers.

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

## The 4-queue VirtioFs bug we caught and reverted

Multi-queue worked so well on block I/O that we tried the same default on `VirtioFs`. In commit `bdd4d4837`, we bumped default `request_queues` from `1` to `4` alongside unlocked `pread`/`pwrite` I/O, `FALLOCATE`/`LSEEK`/`STATX` parity and `kqueue` watch deduplication.

The benchmark caught an immediate 79% regression. `virtiofs_workspace par8_read` jumped from `42.14 ms` to `75.38 ms`, and small writes jumped from `17.98 ms` to `45.31 ms`.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Adding worker threads to a metadata-heavy FUSE tree walk turned cheap single-core inode lookups into four-core Mutex cache-line ping-pong.

A 512-file source walk spends most of its time in short `LOOKUP`, `OPEN`, `GETATTR` and `RELEASE` calls that touch the shared inode map under `Mutex<FsCore>`. Spreading those calls across four host threads made lock contention worse than serial execution.

In commit `30af7093b`, we restored `1` default request queue (keeping `MICROPOD_VIRTIOFS_QUEUES=N` for parallel bulk-read workloads) while keeping unlocked `pread`/`pwrite` and watch deduplication. Workspace `par8_read` dropped to `41.02 ms` (`-12.7%` paired) and small writes dropped `-10.2%` (`19.83` to `17.81 ms`).

<BenchmarkProgression
  title="Commit progression: catching the 4-queue VirtioFs mutex regression"
  subtitle="VirtioFs workspace par8_read (512 files, 32 MiB, lower wins). Scrub across commits to inspect exact causes."
  footer="Commits c6dbe1837 through bdd4d4837 from quiet progression captures; final 77356ad78 from 3-pair interleaved A/B median (paired baseline: 46.98 ms)."
  unit="ms"
  seriesLabel="workspace par8_read"
  baselineLine={{ value: 42.14, label: "v0.20.0 quiet baseline" }}
  points={[
    { label: "v0.20.0", commit: "c6dbe1837", value: 42.14, note: "1 request queue baseline" },
    { label: "Idle / IRQ", commit: "8caa3c5bb", value: 42.72, note: "kqueue + EVENT_IDX + GIC dedup" },
    { label: "VM HW", commit: "8ec7762b1", value: 46.25, note: "VirtioConsole + PL031 + PSCI" },
    { label: "4Q VirtioFs", commit: "bdd4d4837", value: 75.38, tone: "warn", callout: "4Q mutex bug: 75.4 ms (+79%)", badge: "+78.9%", note: "OPEN/RELEASE/LOOKUP contended on Mutex<FsCore>" },
    { label: "1Q default", commit: "77356ad78", value: 41.02, tone: "win", callout: "Fixed: 41.0 ms (-12.7% paired)", badge: "-12.7% paired", note: "1Q default + unlocked pread/pwrite + kq dedup" },
  ]}
/>

## Faster sandboxes and persistent Linux VMs

Moving `micropod sandbox run` onto `micropod-vmm` and `mp-hvf-init` cut ephemeral Debian sandbox startups in half compared with Apple Virtualization.framework. Each run clones an 8 GiB sparse ext4 rootfs with `clonefile(2)` and boots straight into PID 1 without systemd. A framed vsock channel (`frameExecAck`) streams stdio and exit codes.

> [BenchmarkDumbbell component] Interactive paired A/B dumbbell comparison chart plotting individual trial runs as translucent dots beside baseline and optimised medians connected by a directional rail, with hover dimming and per-pair tooltips. The rendered post shows the live trial distribution.

Persistent `micropod vm` Linux VMs reuse that same runtime for stateful devboxes (`create`, `exec`, `shell`, `snapshot`, `clone`, `stop`, `start`). On a 4 vCPU, 2 GiB Debian VM:

| Operation | Quiet Gamma (`30af7093b`) | Loaded Gamma (`load1 24.34`) | Notes |
| --- | ---: | ---: | --- |
| `vm create` (APFS clone + boot) | 169.4 / 288.4 ms CLI | 329.9 ms CLI | 154 / 273 ms internal boot |
| Warm `vm exec -- /bin/echo` | 16.7 ms median (16.2 min) | 25.0 ms median | ~15 ms debug Swift CLI startup, ~1–2 ms vsock |
| `vm snapshot` (APFS CoW) | 26.6 ms | 31.4 ms | Metadata-only `clonefile(2)` |
| `vm clone` (APFS CoW + boot) | 278.2 ms CLI (263 boot) | 464.8 ms CLI | Independent writable ext4 rootfs |
| `vm stop` (graceful PSCI) | 80.1 ms | 215.8 ms | `SIGTERM` + `sync` + read-only ext4 remount |
| Idle 2 GiB Debian VM (5 s) | — | 0.252% CPU, 20.6/s wakeups | 143.9 MiB host physical footprint |

## Honest caveats and background load

Gamma runs a live CI rig. Halfway through the 3-pair VMM sweep, a CI wave raised 1-minute load to `24.34`. That jump skewed the non-interleaved 5-boot loop inside Suite A (`B_opt_1` and `B_opt_2` absorbed the wave while `A_base_0` and `A_base_1` ran quiet). A strictly alternating 5-pair boot check under load `24.34` still dropped cold boot from `219.15` to `183.57 ms` (4/5 pairs). We publish both quiet and loaded figures side by side.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Three rows did not win under load: single-stream eth0 upload stayed flat (-2.0%), virtiofs_extra small writes rose +1.1 ms (+6.5% while gaining full kqueue invalidation and FALLOCATE/LSEEK/STATX parity) and VirtioBalloon reclaim improved quiet (6.56 to 4.47 ms) but sat within noise at load 24 (7.29 vs 6.79 ms).

Two more notes matter for reproducing these numbers. Sandbox and `micropod vm` runs used the signed 129 MB debug Swift binary (~15 ms launch tax). Both VZ and HVF paid that same tax in the 2.03x ratio. Ephemeral sandboxes also fall back to Apple VZ automatically when `--allow-host`, `--secret`, `--rootless-docker` or `-p` flags appear.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod
