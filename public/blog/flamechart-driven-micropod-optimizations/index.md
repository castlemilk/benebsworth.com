---
title: >-
  Flamechart-driven VMM optimization: 71.5 Gbps eth0, 96.9% leaner disks, and
  eBPF profiling in Micropod
date: '2026-12-11T00:00:00.000Z'
description: >-
  How we upgraded Micropod's host and guest profiling stack (macOS sample, Go
  pprof, lock-free per-CPU eBPF), fixed real-world golangci-lint and npm caches,
  cut APFS unpack bloat 96.9%, and used live flamecharts to push bidirectional
  eth0 to 71.5 Gbps at 63% less CPU.
homepage:
  title: "Why Micropod copied 4.2\_GiB to download 128\_MiB"
  description: "My changes sped up two-way traffic but cut single-stream download speed by 56%. I traced the slowdown to a TCP buffer that shifted nearly 2\_MiB with every acknowledgement."
labels: 'software,performance,rust,apple-silicon,linux,ebpf,profiling'
release: true
heroImage: /blog/flamechart-driven-micropod-optimizations/hero.webp
takeaways:
  - >-
    Real-world CI hygiene came first: dedicated golangci-lint L1 caching,
    inode-pressure eviction, a built-in Go/npm depproxy reading straight from
    caches.ext4, and zstd --sparse cutting 2 GiB APFS ext4 unpacks by 96.9%
    (2,049 MiB to 64.1 MiB, 5.27x faster).
  - >-
    We wired a repeatable flamechart pipeline across all three layers: Rust
    [profile.profiling] + macOS /usr/bin/sample, Go pprof, and a 13-instruction
    lock-free BPF_MAP_TYPE_PERCPU_ARRAY covering 11 Linux kernel raw tracepoints
    plus PSI.
  - >-
    Host flamecharts exposed vCPU MMIO packet copying, 97.7% IO-thread mutex
    stalls, and 60 KiB overflow_norm heap churn. Fixing them pushed concurrent
    bidirectional eth0 from 1,891 to 8,527 MiB/s (71.5 Gbps, 4.51x) while
    cutting host CPU 63% below Round 1.
  - >-
    Paired A/B checks caught a 4.2 GiB memmove compaction bug in EgressTxBuf
    before shipping, and live Go pprof caught inspectCaches burning 78.8% of the
    guest daemon's CPU inside filepath.WalkDir.
markdown_url: /blog/flamechart-driven-micropod-optimizations/
canonical_url: 'https://benebsworth.com/blog/flamechart-driven-micropod-optimizations/'
---
## Key takeaways

- Real-world CI hygiene came first: dedicated golangci-lint L1 caching, inode-pressure eviction, a built-in Go/npm depproxy reading straight from caches.ext4, and zstd --sparse cutting 2 GiB APFS ext4 unpacks by 96.9% (2,049 MiB to 64.1 MiB, 5.27x faster).
- We wired a repeatable flamechart pipeline across all three layers: Rust [profile.profiling] + macOS /usr/bin/sample, Go pprof, and a 13-instruction lock-free BPF_MAP_TYPE_PERCPU_ARRAY covering 11 Linux kernel raw tracepoints plus PSI.
- Host flamecharts exposed vCPU MMIO packet copying, 97.7% IO-thread mutex stalls, and 60 KiB overflow_norm heap churn. Fixing them pushed concurrent bidirectional eth0 from 1,891 to 8,527 MiB/s (71.5 Gbps, 4.51x) while cutting host CPU 63% below Round 1.
- Paired A/B checks caught a 4.2 GiB memmove compaction bug in EgressTxBuf before shipping, and live Go pprof caught inspectCaches burning 78.8% of the guest daemon's CPU inside filepath.WalkDir.

Once Micropod booted Linux under 100 ms, the next bottlenecks stopped looking like synthetic microbenchmarks. They looked like a real week of CI and local development: `golangci-lint` re-running cold because it had no persistent L1 unit, `node_modules` exhausting ext4 inodes before hitting byte quotas, sparse VM images inflating to 2 GiB on APFS, macOS `fseventsd` waking up on our own writes, and virtual networking stalling whenever uploads and downloads ran together.

I worked through this in two rounds on `perf/caches-disk-net-ebpf-vmm` on Gamma (Apple M5 Max, 18 cores, 128 GiB RAM, macOS 26.5.1, Linux `7.3.5-micropod-cc`). Round 1 fixed caches, disk hygiene, Spotlight noise, network package caching, and kernel observability. Round 2 let real CPU flamecharts dictate every single line we touched next.

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Round 1: caches, sparse APFS disks, Spotlight silence, and `depproxy`

Most of Round 1 was removing waste that only shows up once a container runtime runs real Go and JavaScript builds all day.

### Real-world CI caches (`golangci-lint`, Go, npm, pnpm)

- **Dedicated `golangci-lint` L1 cache:** previously `golangci-lint` caches lived inside ephemeral workspace directories and vanished on job exit. Promoting `golangcilint` to its own persistent L1 unit alongside `go-build` and `gomod` keeps typecheck artifacts warm across runs.
- **`capTake` eviction fix and inode pressure:** oversized entries could distort `capTake` eviction budgets under disk pressure, and ext4 cache volumes frequently ran out of inodes (`node_modules`, Go build shards) long before reaching their byte ceiling. Eviction now enforces both byte and inode high-water marks.
- **Partial L0 reuse and streaming scans:** `gomod` and `npm` support partial L0 hydration instead of all-or-nothing misses, archive integrity checks stream in 64 KiB chunks instead of buffering whole archives, `pnpm` uses copy mode across overlayfs boundaries, and SharedFS defaults to LZ4 compression with batched GC.

### Stopping 32x APFS disk inflation and `fseventsd` churn

Decompressing a 2 GiB ext4 base image containing only 64 MiB of files with plain `zstd -d` wrote 2,049 MiB of zero blocks onto APFS. Adding `--sparse` punches zero extents directly, cutting allocated APFS blocks by **96.9%** (`2,049.0 MiB` down to **`64.1 MiB`**) and cutting provisioning wall time **5.27x** (`1,090 ms` down to **`207 ms`**).

<BenchmarkRings
  title="Storage, CPU, and memory overhead reduction: v0.21.0 to Round 2"
  subtitle="Inner arc encodes remaining cost relative to the 100% baseline ring; hover any gauge for exact before/after figures."
  footer="APFS unpack measured on a 2 GiB ext4 image with 64 MiB populated; VirtioFs from 4-worker 1,200-file walk+read; VM RSS from 3-run median (4 vCPU, 1 GiB)."
  items={[
    { label: "APFS unpack blocks", before: 2049.0, after: 64.1, beforeLabel: "2,049 MiB", afterLabel: "64.1 MiB", delta: "-96.9%", deltaSub: "-1.98 GiB", detail: "zstd -d --sparse skips zero extents on APFS" },
    { label: "Unpack wall time", before: 1090, after: 207, beforeLabel: "1,090 ms", afterLabel: "207 ms", delta: "5.27x", deltaSub: "faster", detail: "Base-image provisioning skips 1.98 GiB of zero writes" },
    { label: "VirtioFs host CPU", before: 5437, after: 1596, beforeLabel: "5,437 smp", afterLabel: "1,596 smp", delta: "-70.6%", deltaSub: "2.29x ops", detail: "13.4k to 30.6k files/s while dropping active CPU 70.6%" },
    { label: "VM host RSS", before: 150.97, after: 134.58, beforeLabel: "151.0 MiB", afterLabel: "134.6 MiB", delta: "-10.9%", deltaSub: "-16.4 MiB", detail: "Box<TcpFlow>, lightweight /healthz, idle tx_unacked shrink" },
  ]}
/>

Four companion changes keep long-running machines quiet on macOS:

- **Automatic `FITRIM` (`minlen = 1 MiB`) and `SEEK_DATA`/`SEEK_HOLE` sparse digests:** pruned layers return blocks to APFS via `VIRTIO_BLK_F_DISCARD`, and sparse hashing skips unallocated holes.
- **Spotlight and Time Machine exclusion (`StorageExclusion`):** VM storage roots are marked with `isExcludedFromBackup`, `.metadata_never_index`, and `.noindex` so `mds_stores` stops chewing CPU over disk images.
- **`fseventsd` noise suppression:** our host file-watch bridge now sets `kFSEventStreamCreateFlagIgnoreSelf`, skips noisy `$HOME` system folders, and filters `.DS_Store` metadata churn before taking the mount lock.
- **BuildKit torn-DB pruning and container log caps:** corrupted BuildKit databases clean up automatically and chatty containers can no longer fill the root disk with unbounded stdout logs.

### A built-in Go and npm proxy that reuses `caches.ext4`

I wanted network package caching without maintaining a separate proxy container that duplicates gigabytes of tarballs on disk. We embedded `depproxy` directly into the guest runner on `10.42.0.1:7677` (explicitly allowlisted in `vmm-net`). Containers point `GOPROXY` and `npm_config_registry` at the gateway. Hits stream straight off the existing `caches.ext4` volume, and concurrent misses collapse onto one upstream fetch via single-flight deduplication before writing atomically back into the shared cache.

## Upgrading observability: per-CPU eBPF, PSI, and one-command flamecharts

Guessing where a hypervisor spends CPU wastes days. Before Round 2, we wired symbolicated profiling across all three layers of Micropod:

- **Host Rust VMM (`[profile.profiling]`):** added a release-speed Cargo profile (`debug = "line-tables-only"`, `strip = false`) so macOS `/usr/bin/sample` resolves full Rust frames at production throughput. We also moved vCPU exit counters to 128-byte cache-line-padded per-vCPU structs across all seven ARM64 exit reasons (`mmio`, `wfi`, `vtimer`, `psci`, `sysreg`, `brk`, `other`) and replaced OTLP trace polling with a `Condvar`.
- **Guest Linux kernel (`psi=1` + lock-free eBPF):** booted Linux with Pressure Stall Information enabled (`psi=1`) and BTF preserved (`btf=true`, `jit=1`). Inside `guest/runner/docker_ebpf_linux.go`, we upgraded our pure-Go `SYS_BPF` profiler from a contended global array to a **13-instruction lock-free `BPF_MAP_TYPE_PERCPU_ARRAY`** covering **11 raw tracepoints** (`sched_wakeup`, `sched_switch`, `sched_process_exec`, `sched_process_fork`, `block_rq_issue`, `block_rq_complete`, `ext4_sync_file_enter`, `tcp_retransmit_skb`, `tcp_send_reset`, `mm_vmscan_direct_reclaim_begin`, `mm_vmscan_kswapd_wake`), plus optional `probes` filtering and live `pprofCpuBase64` capture.
- **Zero-dependency flamechart tooling (`scripts/flamechart.py` + `micropod telemetry flamegraph`):** converts macOS `/usr/bin/sample` call trees (exact inclusive-to-self subtraction plus Rust v0 symbol demangling) and Go 1.27 `go tool pprof -raw` dumps into `.folded` stacks, differential tables, compact JSON trees, and standalone interactive HTML flamecharts.

```bash
# Capture a 5-second CPU flamechart from the host VMM or guest runner
micropod telemetry flamegraph --target vmm --seconds 5 -o vmm-cpu.html
micropod telemetry flamegraph --target runner --seconds 5 -o runner-cpu.html
```

## Flamechart #1: taking bidirectional `eth0` to 71.5 Gbps at 63% less CPU

In Round 1, bumping the egress TCP window to 2 MiB, arming `EVFILT_WRITE` with `EV_ONESHOT`, coalescing Guest-to-Host `libc::writev` across virtqueue chains, and fixing a missing window-update ACK pushed single-stream download from **`211.7 MiB/s`** (`v0.21.0`) to **`4,921.1 MiB/s`** and concurrent bidirectional throughput (2 uploads + 2 downloads at once) from **`1,890.9 MiB/s`** to **`4,580.5 MiB/s`**.

Capturing a 3-second host flamechart during that bidirectional stress test immediately showed why `4,581 MiB/s` was burning **5,227 active CPU samples**:

1. **The guest vCPU was copying network frames inline on MMIO exit (`178 samples`).** Refilling the RX ring triggered `handle_queue(0)`, which locked `rx` and ran `drain_overflow -> try_push_direct -> _platform_memmove` directly on the vCPU thread (`78` mutex-wait + `92` copy samples).

2. **`vmm-net-egress` spent 97.7% of its sampled time waiting on a mutex (`638 / 653 samples`).** Because `vmm-net-egress-tx` also ran `pump_tcp_from_host` inline on every ACK, the two threads fought over flow and RX locks, and every `kevent` loop walked all flows under lock just to choose a timer timeout.

3. **`overflow_norm` double-copied 60 KiB GSO chunks on the heap (`557 samples`).** Whenever the guest RX ring momentarily filled, `send_parts_with_vhdr` allocated a `Vec<u8>`, copied 60 KiB out of `tx_unacked`, and copied it again into guest RAM a few microseconds later.

4. **An extra `scratch -> VecDeque` `memmove` (`107 samples`).** Every host socket `read()` landed in a scratch array before extending `tx_unacked`.

> [FlameChart component] Interactive icicle CPU flamechart with before/after profile comparison tabs, a Fill-100% vs Proportional-CPU width toggle, live frame search filtering with matched percentage readout, click-to-zoom call-stack inspection, and floating hover tooltips showing inclusive and self sample counts.

Four targeted changes in `vmm-net` addressed every single hotspot in that tree:

- Replaced `tx_unacked: VecDeque<u8>` with a contiguous `EgressTxBuf` that reads straight from the socket into `Vec::spare_capacity_mut()`.
- Added `try_send_parts_no_overflow`: when the guest RX ring is dry, unsent bytes simply remain in `tx_unacked` (zero allocation, zero copy) until the next RX refill kick.
- Made `handle_queue(0)` lock-free on the guest vCPU MMIO path (atomic flag + `EGRESS_WAKE_IDENT` signal instead of locking `rx` inline).
- Split thread ownership cleanly (`vmm-net-egress` reads Host-to-Guest sockets while `vmm-net-egress-tx` owns Guest-to-Host `writev`) and replaced the per-`kevent` all-flow mutex walk with `fast_sweep_needed` and `active_flows` atomics.

### The 4.2 GiB `memmove` bug we caught mid-round

Right after those changes pushed bidirectional throughput to `5,983 MiB/s`, I re-ran our 3-run single-stream benchmark (`run_bench.py`) as a sanity check, and watched single-stream 128 MiB download **collapse from `4,921 MiB/s` down to `2,170 MiB/s`**.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

A buffer that compacts whenever `capacity - len < want` turns a 2 MiB TCP window into 4.2 GiB of `memmove` for a 128 MiB download.

Once a fast single-stream download filled the 2 MiB `EgressTxBuf`, `capacity - len` hit zero. Every 60 KiB ACK triggered `copy_within(60 KiB .. 2 MiB, 0)`, shifting **1.94 MiB** left on *every single ACK* (`2,184 × 1.94 MiB = 4.2 GiB` of useless memory copies), and `drain_front` called `shrink_to(256 KiB)` mid-stream whenever the buffer emptied.

<BenchmarkProgression
  title="Single-stream eth0 download: catching and fixing the 4.2 GiB EgressTxBuf memmove bug"
  subtitle="128 MiB single-stream TCP download median (MiB/s, higher wins). Scrub points to inspect each change."
  footer="3-run medians on Gamma (4 vCPU, 1 GiB RAM, --published-net). Peak Round 2b single-stream download hit 5,930.7 MiB/s (49.8 Gbps)."
  unit="MiB/s"
  seriesLabel="eth0 1-stream download"
  baselineLine={{ value: 211.7, label: "v0.21.0 baseline (212 MiB/s)" }}
  points={[
    { label: "v0.21.0", commit: "baseline", value: 211.7, note: "64 KiB window + missing window-update ACK" },
    { label: "Round 1", commit: "2 MiB wnd", value: 4921.1, badge: "23.2x", note: "2 MiB window + EV_ONESHOT + writev" },
    { label: "Round 2a", commit: "bug", value: 2170.4, tone: "warn", callout: "4.2 GiB memmove bug (-56%)", badge: "-55.9%", note: "maybe_compact shifted 1.94 MiB on every 60 KiB ACK" },
    { label: "Round 2b", commit: "fixed", value: 5745.6, tone: "win", callout: "Fixed: 5,746 MiB/s (27.1x)", badge: "27.1x", note: "4 MiB headroom (compact when head>=live) + SeqCst Dekker retry" },
  ]}
/>

Giving `EgressTxBuf` 4 MiB headroom (compacting only when `head >= live`, 34x fewer `memmove`s), moving `shrink_idle()` into the 1-second idle sweep, and closing the `rx_backpressured` wakeup race with a `SeqCst` Dekker retry unlocked both curves at once:

> [BenchmarkBars component] Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.

Toggle the Round 2 tab in the flamechart above to verify every fix directly: `vmm-vcpu` MMIO `handle_queue(0)` dropped from **`178` to `0` samples**, `vmm-net-egress` mutex wait dropped **`638` to `41` (-93.6%)**, `_xzm_free` overflow churn dropped **`557` to `9` (-98.4%)**, and throughput per CPU sample jumped **7.7x** over `v0.21.0`. Meanwhile, the `vmm-net` timer sweep (`4 Hz publish_flows` + `Box<TcpFlow>`) stays at **6.1 us** for 1K idle flows, **27.4 us** for 4K, and **136.9 us** for 16K.

## Flamechart #2: cutting VirtioFs spin burn by 81.5%

Next I profiled a 4-worker Linux guest walking and reading a 1,200-file Go source tree over Virtio-FS. Round 1's `open_files_by_ino` lookup table and stack-allocated `fd_path_buf` had already lifted throughput from **`13,383`** to **`22,105 files/s`** (+65%) while cutting active host CPU samples from **`5,437`** to **`1,754`**.

Yet the Round 1 flamechart showed `vmm_virtio::virtiofs::VirtioFs::ensure_worker_started` still burning **455 self samples (25.9% of total CPU)** inside its `15 us / 150 us` adaptive spin loop. Tightening `run_fs_queue_loop` to a `10 us` hot spin, `yield_now()` after `15 us`, and a `35 us` park cap gave the P-cores back to the guest vCPUs and host syscalls. Throughput climbed another **38.4%** to **`30,596 files/s`** (**2.29x vs `v0.21.0`**) at **1,596 samples (-70.6% CPU, 7.8x better files/sample efficiency)**.

> [FlameChart component] Interactive icicle CPU flamechart with before/after profile comparison tabs, a Fill-100% vs Proportional-CPU width toggle, live frame search filtering with matched percentage readout, click-to-zoom call-stack inspection, and floating hover tooltips showing inclusive and self sample counts.

## Flamechart #3: the 78.8% Go `pprof` surprise inside the guest daemon

Finally, I captured a live Go `pprof` CPU profile from the guest container daemon (`guest/runner`) during 82 rapid container runs alongside `/micropod/caches?stats=1` telemetry scrapes.

I expected `containerd` gRPC or overlayfs mounts to dominate. Instead, **78.8% (`3,670 ms` of `4,660 ms`) of total guest daemon CPU sat inside one call chain: `inspectCaches -> measureUnit -> walkDirUsageCold -> filepath.WalkDir`**, dwarfing `containerLifecycle` (`60 ms`, 1.3%) by 61x.

> [FlameChart component] Interactive icicle CPU flamechart with before/after profile comparison tabs, a Fill-100% vs Proportional-CPU width toggle, live frame search filtering with matched percentage readout, click-to-zoom call-stack inspection, and floating hover tooltips showing inclusive and self sample counts.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

`filepath.WalkDir` is convenient until you point it at 50,000 sharded Go and npm cache files on every UI poll. Sorting every directory entry alphabetically and running `filepathlite.Clean` + `Join` (6.1% CPU on string cleanup alone) adds zero value when all you want is `st_blocks` and a file count.

Two small changes in `guest/runner` eliminated the spike:

1. **Replaced `filepath.WalkDir` with `dirfd`-relative `openat` + unsorted `Readdirnames(-1)` + `unix.Fstatat(..., AT_SYMLINK_NOFOLLOW)`:** zero path joins, zero alphabetical sorting, zero `os.FileInfo` allocations. Benchmarked natively on ARM64 Linux across 5,120 sharded Go build cache files (10 runs), cold walks fell from **`11.80 ms`** to **`10.37 ms`** (**1.14x**).
2. **Added a 3-second TTL snapshot cache to `inspectCachesShared`:** repeated telemetry polls and UI refreshes return in **under 0.1 ms** instead of walking ext4 repeatedly. `pruneCaches` invalidates the snapshot immediately via `defer s.invalidateCacheInspect()`, and callers wanting a forced recount can pass `?fresh=1`.

## All verified numbers at a glance

| Workload (Gamma, Apple M5 Max, 128 GiB) | v0.21.0 | Round 1 | Round 2 (Final) | Net Delta |
| --- | ---: | ---: | ---: | ---: |
| `eth0` bidirectional total (2 UL + 2 DL) | 1,890.9 MiB/s | 4,580.5 MiB/s | **8,527.2 MiB/s (71.5 Gbps)** | **4.51x** |
| `eth0` bidirectional active host CPU | 3,321 samples | 5,227 samples | **1,933 samples** | **-41.8% (-63% vs R1)** |
| `eth0` 1-stream download (128 MiB med.) | 211.7 MiB/s | 4,921.1 MiB/s | **5,745.6 MiB/s** (peak 5,931) | **27.1x** |
| `eth0` 1-stream upload (128 MiB med.) | 2,995.2 MiB/s | 4,699.0 MiB/s | **4,427.0 MiB/s** (peak 4,562) | **+47.8%** |
| VirtioFs 4-worker walk+read (1,200 files) | 13,383 files/s | 22,105 files/s | **30,596 files/s** | **2.29x** |
| VirtioFs active host CPU samples | 5,437 samples | 1,754 samples | **1,596 samples** | **-70.6% (7.8x eff.)** |
| VM host physical RSS (4 vCPU / 1 GiB) | 150.97 MiB | 133.36 MiB | **134.58 MiB** | **-10.9% (-16.4 MiB)** |
| 2 GiB ext4 sparse unpack (APFS blocks) | 2,049.0 MiB | 64.1 MiB | **64.1 MiB** (207 ms) | **-96.9% (5.27x time)** |
| Guest cache walk (5,120 Go entries) | 11.80 ms (78.8% CPU) | 11.80 ms | **10.37 ms cold / under 0.1 ms TTL** | **1.14x / ~0% poll** |
| Kernel eBPF + PSI observability | `psi=false`, 6 array tp | `psi=true`, per-vCPU | **11 per-CPU raw tp + pprof** | **Lock-free + flamecharts** |

The lesson across both rounds was consistent: build the profiler before optimizing, pair stress flamecharts with single-stream A/B benchmarks so compaction regressions cannot hide, and never trust intuition over what `sample` and `pprof` actually show.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod

## Read next

- [Sub-100 ms Linux VMs: chasing every exit, wakeup and flush in Micropod](/blog/sub-100ms-linux-vms-and-vmm-performance/): boot exits, idle wakeups, 4-queue `VirtioBlk`, and persistent `micropod vm`.
- [Building Micropod: a Rust Hypervisor.framework VMM for Apple Silicon](/blog/building-micropod-rust-hvf-vmm/): why we left per-container micro-VMs for a custom Rust HVF monitor.
- [Running Cuttlefish CI rigs on Micropod](/blog/running-cuttlefish-ci-rigs-on-micropod/): multi-tenant job isolation, 15-ecosystem caches, and atomic rig upgrades.
