---
title: Finding an 8x disk stall inside my own hypervisor
date: '2026-12-15T00:00:00.000Z'
description: >-
  Per-disk flush metrics inside Micropod caught a Virtio-Blk lock convoy that
  made reads 8.4x slower on the same Apple Silicon SSD.
labels: 'software,rust,performance,linux,apple-silicon'
release: true
heroImage: /blog/finding-an-8x-disk-stall-inside-my-own-hypervisor/hero.webp
takeaways:
  - >-
    Two virtual disks on the same Apple SSD showed an 8.4x read gap because
    Virtio-Blk ran host fsync() synchronously under a shared mutex.
  - >-
    Async flush coalescing and 8 queues lifted O_DIRECT read IOPS by 28.5%. Host
    fsync() syscalls fell by 39.1%.
  - >-
    Pairing active guest page-cache reclaim, GOGC=400, and cached volume walks
    returned 33.92 GiB to macOS and cut GET /system/df?type=volume 206x to 0.43
    ms.
markdown_url: /blog/finding-an-8x-disk-stall-inside-my-own-hypervisor/
canonical_url: >-
  https://benebsworth.com/blog/finding-an-8x-disk-stall-inside-my-own-hypervisor/
---
## Key takeaways

- Two virtual disks on the same Apple SSD showed an 8.4x read gap because Virtio-Blk ran host fsync() synchronously under a shared mutex.
- Async flush coalescing and 8 queues lifted O_DIRECT read IOPS by 28.5%. Host fsync() syscalls fell by 39.1%.
- Pairing active guest page-cache reclaim, GOGC=400, and cached volume walks returned 33.92 GiB to macOS and cut GET /system/df?type=volume 206x to 0.43 ms.

Two virtual disks inside my Linux VM sat on the exact same Apple Silicon SSD. Reads on `vda` averaged `3.29 ms`. Reads on `vdb` averaged `0.39 ms`.

An 8.4x latency gap on the same piece of flash usually means you broke something in your own software. I built [Micropod](https://castlemilk.github.io/micropod/), a Rust virtual machine monitor on Apple's Hypervisor.framework, to run our shared Mac CI fleet. Last week we put it under live GitHub Actions traffic on `Gamma-128GB`, an 18-core M5 Max running 11 containers at once. The numbers refused to make sense until we fixed our telemetry. [Configuration and benchmark summary](/blog/finding-an-8x-disk-stall-inside-my-own-hypervisor/benchmark-summary.md) · [Raw JSON receipt](https://github.com/castlemilk/micropod/blob/master/docs/benchmarks/2026-12-15/async-blk-flush-and-v0242-live.json)

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Splitting the counters broke the case open

For a while our VMM only exported aggregate block counters across all virtual disks. That looked tidy on a dashboard and hid the whole problem.

In `v0.24.1` we added a `{disk="os"|"cache"}` label to every block and flush metric in Rust. We also wired Linux Pressure Stall Information (PSI), `/proc/meminfo` breakdowns, guest reclaim counters, and real durations for hijacked `/exec/{id}/start` streams. Previously those hijacked Docker exec calls logged `0 µs` because timing stopped at the HTTP header flush. [Observability PR #437](https://github.com/castlemilk/micropod/pull/437)

Thirty seconds after `v0.24.1` booted on `Gamma-128GB`, the mystery vanished.

Our cache disk (`caches.ext4`, mounted as `vdb`) served almost pure reads. Over 12 hours it logged `11.77M` reads against `250k` writes (`97.9%` reads, climbing to `99.84%` on `v0.24.2`). Meanwhile the OS disk (`disk.ext4`, `vda`) took `904,140` flushes and `559,670` host `fsync()` calls in a single busy hour. Over 12 hours `vda` racked up `2,985,166` flushes and `1,875,617` host syncs, averaging `1,196 µs` with a worst spike of `7.87 s`.

Between 99.6% and 99.9% of all host flush wait lived on `vda`. Every ext4 journal commit, containerd BoltDB write, and ephemeral Postgres container hammered the same disk image. A 5-second eBPF trace inside the guest caught `vda` sitting at `24.6%` `io_full` PSI and an average queue depth of `51.5`.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Aggregate block metrics can lie politely for weeks. Splitting `disk.ext4` from `caches.ext4` by one Prometheus label immediately showed that one disk carried 99.8% of the flush load while the other barely wrote at all.

## Why reads stalled behind flushes in Virtio-Blk

I opened `vmm/crates/vmm-virtio/src/lib.rs` expecting a macOS quirk. Instead I found three self-inflicted bottlenecks stacked inside our own `VirtioBlk` device:

1. **Inline host `fsync()` on I/O workers.** Each `vmm-blk-io-{q}` thread popped a batch of reads, writes, and `VIRTIO_BLK_T_FLUSH` requests. It then ran `fsync()` synchronously before raising the virtio interrupt. Finished reads stayed stuck in the used ring waiting on macOS.

2. **A shared `flush_lock` convoy.** All four virtqueue threads contended on one mutex during flushes. When two queues flushed together, every worker parked behind that lock and starved unrelated reads.

3. **A four-queue ceiling.** `BLK_DEFAULT_QUEUES` stayed hardcoded at `4`, even on a 16-vCPU host. Linux `blk-mq` multiplexed four vCPUs onto each queue, amplifying every stall.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Finished `preadv()` reads sat silent in the virtio used ring, waiting on an unrelated `fsync()` to return from macOS.

## Offloading flushes without breaking crash safety

In `v0.24.2` we moved dirty `VIRTIO_BLK_T_FLUSH` requests off the I/O threads and onto a dedicated `vmm-blk-flush` worker per device. We also doubled `BLK_DEFAULT_QUEUES` from `4` to `8`, clamped to the VM's vCPU count. [Async Virtio-Blk PR #443](https://github.com/castlemilk/micropod/pull/443)

Here is how the hot path works now. Each `vmm-blk-io-{q}` thread runs `preadv()` and `pwritev()`, pushes those completions to the used ring, and raises the guest IRQ immediately. Any `pwritev()`, discard, or write-zeroes bumps a shared `AtomicU64` called `write_epoch`.

When a flush arrives, the I/O worker checks `flushed_epoch >= target` (or whether the disk is ephemeral). Clean flushes elide right there with zero syscalls and zero locks. Dirty flushes go onto a shared `flush_queue`, freeing the I/O thread to keep serving reads.

The single `vmm-blk-flush` thread wakes up and swaps out every pending flush across all eight virtqueues. It then runs at most one host sync. The ordering detail here matters a lot:

```rust
// Snapshot write_epoch BEFORE starting host sync so concurrent pwritev calls
// that complete after sync begins are never falsely marked durable.
let sync_epoch = shared.write_epoch.load(Ordering::Acquire).max(max_target);
let began = Instant::now();
let ok = shared.flush.flush(fd).is_ok();
shared.metrics.record_flush_sync(began.elapsed());
if ok {
    shared.flushed_epoch.fetch_max(sync_epoch, Ordering::Release);
}
```

Snapshotting `write_epoch` strictly before calling `fsync()` keeps the durability contract airtight. Any write landing after `fsync()` starts gets a higher epoch. A later flush cannot wrongly mark it durable.

On the way back, `vmm-blk-flush` appends finished flushes to each originating queue and flips a per-queue `AtomicBool` (`has_completed_flushes`). Normal read/write loops only pay a single atomic swap and take zero mutexes when no flush finished.

One sneaky bug almost slipped past me during VM snapshot pause. `park_all_workers()` waits for all eight I/O threads to park, drains in-flight flushes, and pushes late completions directly into `st.queue`. When the worker later unparked, its thread-local `q_local` synced `ready`, `size`, and `event_idx`, but forgot `next_used`. That meant the next I/O after resume would clobber a used-ring slot. Our Rust unit suite (172 tests) caught it immediately, and adding `lq.next_used = updated.next_used` closed the hole before `v0.24.2` ever booted a real VM.

## The overlayfs trap in my own benchmark

Before celebrating, I wanted a clean back-to-back A/B test on an idle `Gamma-128GB`. I wrote a small Go harness with four 4 KiB `O_DIRECT` readers and eight `Pwrite+Fsync` writers. Then I dropped it into a container and hit run.

The first result claimed `7.8M fdatasync ops/s`. I briefly wondered if Apple had invented zero-latency flash overnight. Turns out Linux was just ignoring me. Container root filesystems on overlayfs mount with `volatile`, which turns `fdatasync()` into a deliberate no-op. That is a nice reminder to sanity-check any number that looks too flattering!

To hit real ext4 journal flushes like Postgres or containerd do, I mounted an ext4 Docker volume at `-v /data`. I then ran `v0.24.1` (`vda_mq=4`) against `v0.24.2` (`vda_mq=8`) minutes apart on an idle host.

> [Figure component] A captioned layout image with optional credit and text-wrap placement (full, left, right, inset). Used for layout imagery with proper figure/caption semantics.

Across both consecutive `v0.24.2` runs, the lock convoy disappeared:

| Metric (`disk.ext4` / `vda`) | `v0.24.1` (4q sync) | `v0.24.2` Run 1 | `v0.24.2` Run 2 | Delta (`v0.24.1` to Run 2) |
| --- | ---: | ---: | ---: | ---: |
| `O_DIRECT` 4K random read IOPS | 36,075 | 44,582 | 46,344 | +28.5% |
| `O_DIRECT` read p50 / p95 / p99 | 0.088 / 0.226 / 0.356 ms | 0.067 / 0.164 / 0.263 ms | 0.069 / 0.165 / 0.259 ms | -21.6% / -27.0% / -27.2% |
| Write + `fsync` p99 | 1.779 ms | 2.352 ms | 1.632 ms | -8.3% |
| Guest `vda` `readAvgMs` / `writeAvgMs` (eBPF) | 0.103 / 0.344 ms | 0.082 / 0.296 ms | 0.078 / 0.208 ms | -23.8% / -39.5% |
| Guest `vda` `weightedWaitMs` (eBPF) | 76,814 ms | 74,348 ms | 59,240 ms | -22.9% |
| Guest `VIRTIO_BLK_T_FLUSH` ops | 63,366 | 66,046 | 66,425 | +4.8% |
| Host `fsync()` syscalls | 41,880 | 25,234 | 25,510 | -39.1% |
| Flush coalescing (`flushes / sync`) | 1.51x | 2.62x | 2.60x | +72.2% |

My favourite pair of rows sits at the bottom. `v0.24.2` served `4.8%` more guest flushes (`66,425` vs `63,366`) while issuing `39.1%` fewer host `fsync()` syscalls (`25,510` vs `41,880`). Coalescing across eight queues jumped from `1.51x` to `2.60x`. Inside the Linux kernel, eBPF confirmed `vda` average read time fell `23.8%` and write time fell `39.5%`.

## Three quiet wins from the same telemetry pass

While staring at the live CI metrics, three other resource drains stood out and shipped alongside the telemetry changes in `v0.24.1`. [Memory, GC, and volume df PR #436](https://github.com/castlemilk/micropod/pull/436)

First, busy CI rigs rarely go idle for five straight minutes. That let Linux hoard 12 to 40 GiB of cold build page cache. macOS dutifully compressed those stale pages and billed them to our VMM footprint. We lowered the active clean page-cache cap in `vmm/guest-init/reclaim.go` from `12 GiB` to `min(6 GiB, max(4 GiB, MemTotal/4))`. Every 30 seconds, guest init checks if clean file cache exceeds `6 GiB` while I/O stall sits below 15%. If so, cgroup v2 `memory.reclaim` (`swappiness=0`) trims the coldest clean pages in 2 GiB steps down to `4.5 GiB`.

On `Gamma-128GB`, active and idle reclaim returned `33.92 GiB` (`13` active trims, `2` idle) during live soak. VMM host RSS stayed at `8.83 GiB` against a `25.82 GiB` peak (`17.0 GiB` handed back to macOS). On `Gamma-64GB`, RSS held at `3.20 GiB` against a `14.57 GiB` peak (`16.78 GiB` reclaimed), with zero OOM kills.

Second, our Go guest daemon (`micropod-runner`) still carried `GOGC=80` from an older low-RAM profile. In 34 minutes it ran `3,259` GC cycles (`1.58 GC/s`, `840 ms` total pause) just to guard a `13.1 MiB` heap. Bumping `GOGC=400` alongside `GOMEMLIMIT` dropped that to `46` cycles (`8.36 ms` total pause, `182 µs/GC`) at a modest `26.5 MiB` heap.

Third, `GET /system/df?type=volume` walked active mounted volumes on every API request (`88.68 ms` p50 on `v0.24.0`). Caching those sizes for 15 seconds behind singleflight cut latency to `1.35 ms` on `v0.24.1` at 96% host CPU. On `v0.24.2` it dropped to `0.43 ms`, a 206x speedup. We also punched `35.44 GiB` of untrimmed APFS sparse blocks across both Gamma hosts. `Gamma-128GB` freed `16.85 GiB`, and `Gamma-64GB` freed `18.59 GiB`, lifting host free space from 19 to 101 GiB.

Our everyday `alpine:3.20` lifecycle suite (`n=10`, zero leaks) sped up across the board on `v0.24.2`. Ping hit `0.29 ms`, create hit `1.66 ms`, and start hit `37.77 ms` (min `22.25 ms`). Exec start took `3.08 ms`, and a sequential full lifecycle took `77.95 ms`. Ten concurrent lifecycles finished in `292.99 ms` wall time (`29.3 ms` per container, down `25.5%` from `v0.24.0`).

Live soak numbers backed this up. `Gamma-128GB` reached `2.09x` OS-disk flush coalescing (`388 µs` average sync vs `1,196 µs` on `v0.24.1`) with zero 5xx errors across `22,230` requests. On `Gamma-64GB`, live engine rollback from `v0.24.2` to `v0.24.1` took `793 ms`, and switching back took `585 ms`.

## What still spikes, and what comes next

I like keeping the ugly numbers next to the pretty ones, so here are three caveats from these runs:

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Moving flushes off the VMM worker threads stops lock convoys inside Micropod, not inside macOS APFS. During the 5-second `v0.24.2` A/B runs, a host APFS dirty-checkpoint pause spiked single-request max latency to `110.8-138.2 ms` on reads and `111.5-139.6 ms` on writes. Meanwhile p50, p95, p99, and IOPS all improved 21-29%.

Two measurement disclosures also matter. Our `v0.24.1` lifecycle capture ran at 96% host CPU on `Gamma-128GB`, whereas `v0.24.0` and `v0.24.2` ran under lighter load. (The ext4 A/B above ran back-to-back on the exact same idle host.) Our live soak also compared 12 hours on `v0.24.1` (`2.99M` OS flushes) against 37 minutes on `v0.24.2` (`240k` OS flushes). Multi-day traffic will probably still see higher single-sync outliers when the SSD saturates.

All of `v0.24.2` now runs live on our stable `hvf-v1` channel. Next I want to study how `F_BARRIERFSYNC` versus `fsync()` behaves under multi-day APFS checkpoint load. Hopefully we can keep those 100 ms host checkpoint stalls from touching container reads at all. Watch this space!

## Reading further

- [Async coalescing Virtio-Blk flushes, 8-queue I/O, and live telemetry on v0.24.2](https://castlemilk.github.io/micropod/blog/async-virtio-blk-flush-and-v0242-telemetry/): the companion Micropod engineering write-up with full tables and VMM flow diagrams.
- [Raw benchmark JSON receipt (15 Dec 2026)](https://github.com/castlemilk/micropod/blob/master/docs/benchmarks/2026-12-15/async-blk-flush-and-v0242-live.json): machine-readable captures for all three suites across `Gamma-128GB` and `Gamma-64GB`.
- [Micropod PR #443](https://github.com/castlemilk/micropod/pull/443): the Rust `VirtioBlk` async `vmm-blk-flush` worker, epoch invariants, and 8-queue scaling diff.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod
