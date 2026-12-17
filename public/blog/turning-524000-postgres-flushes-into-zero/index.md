---
title: 'Turning 524,000 Postgres disk flushes into zero'
date: '2026-12-17T00:00:00.000Z'
description: >-
  Why ephemeral test databases burned half a million OS-disk flushes while 96%
  of VM RAM sat idle, the four shortcuts we ruled out, and how a bounded tmpfs
  volume pool doubled pgbench TPS.
labels: 'software,linux,postgres,performance,apple-silicon'
release: true
heroImage: /blog/turning-524000-postgres-flushes-into-zero/hero.webp
takeaways:
  - >-
    Ephemeral Postgres and Redis testcontainers declare VOLUME in their OCI
    config, forcing WAL fsync() traffic onto ext4 even when container root
    filesystems mount overlayfs volatile.
  - >-
    Four naive fixes failed safety or compatibility checks, including O_DIRECT
    crashes on Linux tmpfs for MySQL, MariaDB, and MinIO.
  - >-
    A kernel-bounded tmpfs volume pool delivered 2.01x to 3.92x faster Postgres
    commits, zero /dev/vda writes during 2,000 ACID transactions, and an 89.8%
    drop in fleet flush rate over a 10h 50m soak.
markdown_url: /blog/turning-524000-postgres-flushes-into-zero/
canonical_url: 'https://benebsworth.com/blog/turning-524000-postgres-flushes-into-zero/'
---
## Key takeaways

- Ephemeral Postgres and Redis testcontainers declare VOLUME in their OCI config, forcing WAL fsync() traffic onto ext4 even when container root filesystems mount overlayfs volatile.
- Four naive fixes failed safety or compatibility checks, including O_DIRECT crashes on Linux tmpfs for MySQL, MariaDB, and MinIO.
- A kernel-bounded tmpfs volume pool delivered 2.01x to 3.92x faster Postgres commits, zero /dev/vda writes during 2,000 ACID transactions, and an 89.8% drop in fleet flush rate over a 10h 50m soak.

After [fixing the Virtio-Blk lock convoy](/blog/finding-an-8x-disk-stall-inside-my-own-hypervisor) in Micropod `v0.24.2`, reads on our shared Apple Silicon CI rigs stopped stalling behind concurrent flushes. That made heavy flush storms survivable. It still left an embarrassing question sitting in our Prometheus graphs.

Why was a Mac Studio running weekday GitHub Actions jobs issuing **`524,433` host `fsync()` flushes** and **`232.5 GB` of writes** to `disk.ext4` every two hours?

I pulled `/micropod/capacity` and our VMM block telemetry side by side on `Gamma-128GB` (`v0.24.7`). Two numbers refused to sit comfortably in the same sentence:

- `/dev/vda` (`disk.ext4`) spent **`435.2 seconds`** (more than seven minutes) of cumulative host flush wait in roughly two hours.
- Inside the exact same Linux VM, **`49 GiB` of guest RAM sat 96% idle**.

Almost none of those half-million flushes protected data anyone wanted to survive a reboot. Nearly all of them came from throwaway Testcontainers and CI services (`postgres:16-alpine`, `postgres:17-alpine`, `redis:7-alpine`) spinning up for thirty seconds, running `initdb` and schema migrations with `fsync=on`, executing an integration suite, and vanishing on `docker rm -v`.

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Why overlayfs volatile did not save us

A lot of engineers assume throwaway containers already bypass disk barriers once the overlay root filesystem mounts with `volatile`. That only covers files written into the container's overlay `upperdir`.

Official database images explicitly declare `VOLUME` directives in their `Dockerfile`. `postgres` declares `VOLUME /var/lib/postgresql/data`, and `redis` declares `VOLUME /data`. Whenever a caller starts a container without binding a host path or named volume over that mount point, the engine has to allocate an anonymous volume directory on `disk.ext4`, copy up initial ownership and files, and bind-mount it into the container.

From that moment on, every Postgres WAL commit issues a genuine ext4 journal commit and a `VIRTIO_BLK_T_FLUSH` across the Virtio-Blk queue down to macOS `fsync()` or `F_BARRIERFSYNC` on `disk.ext4`. Paying full NVMe crash durability for a database whose lifetime is 18 seconds inside `go test` is pure waste.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Paying full NVMe crash durability for a Postgres instance that gets destroyed 18 seconds later is pure waste while 49 GiB of guest RAM sits idle next door.

## Four shortcuts we ruled out before writing code

Before designing the `v0.24.8` volume pool, we looked closely at four shorter paths and rejected each one:

1. **Turning off host flushes on `disk.ext4`.** Too dangerous. `disk.ext4` also holds containerd's BoltDB metadata (`meta.db`), OCI content blobs, overlay snapshots, and real named volumes. Losing crash safety there means an unclean Mac reboot corrupts the whole engine.

2. **Swapping `VOLUME` paths for per-container OCI `tmpfs` mounts.** Five lines of code, and broken in five ways. Per-container OCI `tmpfs` breaks image copy-up (`copyUpVolumes`), vanishes from `docker volume ls` and `inspect`, breaks `docker cp` and `volumes-from`, loses state across `stop`/`start` within the same boot, and lacks a shared RAM ceiling. Twenty concurrent jobs each claiming a `2 GiB` private `tmpfs` could OOM the guest.

3. **Intercepting `fsync()` via `LD_PRELOAD` or `seccomp`.** Fragile across `musl` and `glibc`, ineffective on static binaries that issue direct syscalls, and invasive inside third-party images callers expect to run untouched.

4. **Routing every image's anonymous `VOLUME` onto `tmpfs`.** Linux `tmpfs` rejects `open(..., O_DIRECT)` with `EINVAL`. MySQL 8, MariaDB (`innodb_flush_method=O_DIRECT`), and MinIO can open data files with `O_DIRECT`. Putting them on `tmpfs` would crash real user workloads on startup.

## One kernel-bounded tmpfs volume pool

In [Micropod PR #471](https://github.com/castlemilk/micropod/pull/471) (`v0.24.8`), we implemented RAM-backed ephemeral service volumes as real Docker volumes allocated inside a single shared `tmpfs` store at `/run/micropod-oci/tmpfs-volumes/`. Every `fsync()` inside Postgres or Redis lands on Linux's `noop_fsync` without touching `/dev/vda` or macOS APFS, while keeping full Docker API compatibility.

Six guardrails keep it safe on multi-tenant rigs:

- **Strict buffered-I/O allowlist.** Only `postgres`, `redis-server`, `valkey-server`, `mongod`, `rabbitmq-server`, and `clickhouse-server` qualify automatically, detected from effective `Entrypoint` plus `Cmd` (even when callers pass flag overrides like `-c max_connections=200`). Shell wrappers, `mysqld`, `mariadbd`, `minio`, `kindest/node`, and `docker:dind` stay on ext4.

- **Durable policies stay on ext4.** Any container with a non-empty `RestartPolicy` (`always`, `unless-stopped`, `on-failure`), named volume, or bind mount always lands on `ext4`.

- **Single RAM ceiling with live resize.** Operators opt in with `micropod cache policy --ephemeral-service-tmpfs 12g` (default `off` on personal Macs). The guest clamps the pool to at most `50%` of VM `MemTotal` and resizes live via `MS_REMOUNT`. On `Gamma-64GB` (~10 GiB VM RAM), setting `6g` automatically clamped the pool to `4.89 GiB`.

- **Automatic fallback under memory pressure.** Before allocating a `tmpfs` volume, the engine verifies at least `20%` free pool space and `25%` VM `MemAvailable`. If pressure rises, new containers drop cleanly to `ext4` and bump `service_tmpfs_volumes.fallbacks`.

- **Zero ext4 directory syncs on create or delete.** When a container only touches `tmpfs` volumes, the engine skips `syncVolumeNames()` and `osDiskReclaim.noteFreed()`, keeping both lifecycle edges off `/dev/vda`.

- **Full Docker volume visibility.** Every volume carries `io.micropod.volume.backing=tmpfs`, works with `copyUpVolumes`, `docker cp`, `volumes-from`, and `docker volume inspect`, and supports per-container overrides (`-l io.micropod.service.tmpfs=off|on`).

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Between v0.24.5 and v0.24.7 we also layered three companion accelerators onto the same rigs: read-only `virtiofs` caching (`cache=auto`), 16-queue Virtio-Blk scaling, and a built-in dependency proxy (`depproxy`) with shared read-only L0 caches across CI scopes. Removing service-container cache probing (`service-image` skip) shaved another wave of wasted startup work off database containers.

## Controlled A/B numbers on both physical Macs

I ran paired `postgres:16-alpine` benchmarks on both `Gamma-128GB` (`osDiskFlush=fsync`) and `Gamma-64GB` (`diskFlush=barrier`), flipping only `-l io.micropod.service.tmpfs=off` versus auto `tmpfs`. To capture exact host I/O with zero scraping lag, we read `/dev/vda` counters straight from `vmm-telemetry.sock` immediately before and after `pgbench -c 4 -j 4 -t 500` (2,000 ACID TPC-B transactions).

| Metric (`pgbench -c 4 -j 4 -t 500`) | `Gamma-128GB` ext4 | `Gamma-128GB` tmpfs | `Gamma-64GB` ext4 | `Gamma-64GB` tmpfs |
| --- | ---: | ---: | ---: | ---: |
| Throughput (TPS) | 4,630.6 | 9,290.6 (2.01x) | 1,205.7 | 2,086.6 (1.73x) |
| Average transaction latency | 0.864 ms | 0.431 ms (-50.1%) | 3.318 ms | 1.917 ms (-42.2%) |
| Cold `initdb` to `SELECT 1` | 733.6 ms | 578.1 ms (-21.2%) | 1,354.3 ms | 942.3 ms (-30.4%) |
| `pgbench -i -s 1` (100k rows) | 111.0 ms | 70.4 ms (-36.6%) | 220.3 ms | 147.4 ms (-33.1%) |
| 200 sequential autocommit `INSERT`s | N/A | N/A | 211.3 ms (946.5 TPS) | 53.9 ms (3,709.9 TPS, 3.92x) |
| `/dev/vda` writes | 2,001 (16.7 MiB) | 0 (0.0 MiB) | 2,001 (16.7 MiB) | 0 (0.0 MiB) |
| `/dev/vda` flushes | 2,001 | 0 (-100%) | 2,001 | 0 (-100%) |
| Host VMM flush wait | 60.17 ms | 0.00 ms (-100%) | 1,159.43 ms | 0.00 ms (-100%) |
| Active `tmpfs` RAM used | 0.0 MiB | 77.3 MiB | 0.0 MiB | 77.3 MiB |

On `Gamma-64GB` (`diskFlush=barrier`, where macOS enforces full `F_BARRIERFSYNC` barriers on every guest flush), **`1,159.4 ms` of the `1,707.1 ms` `pgbench` run (67.9% of total wall time) went straight into NVMe flushes**. Moving the anonymous volume to `tmpfs` eliminated all `2,001` writes and `2,001` flushes while using just `77.3 MiB` of RAM that returned to `0` bytes the millisecond `docker rm -v` ran.

## Nearly 11 hours of production CI traffic

Benchmarks validate an idea. Weekday CI traffic tests whether it holds up without leaking memory or surprising real jobs.

We enabled `--ephemeral-service-tmpfs 12g` on `Gamma-128GB` and observed **10 hours and 50 minutes** of continuous GitHub Actions and test workloads:

- **`139` ephemeral service volumes created in `tmpfs`**, **`138` cleanly reaped**, **`1` active (`38.3 MiB` of `12 GiB`)**, **`0` fallbacks**, **`0` leaked volumes**, **`0` VM restarts**.
- Long-running test Postgres instances that served `778 MB` to `1.07 GB` of reads recorded `0` to `4 KiB` of `/dev/vda` block writes total.
- **Fleet `/dev/vda` flush rate dropped `9.8x` (`-89.8%`)**, from roughly `262,000 flushes/hr` (`524,433` in ~2h on `v0.24.7`) to `26,700 flushes/hr` (`289,286` over 10.83 hours on `v0.24.8`). Cumulative host flush wait fell `68.6%` per hour (`~218 s/hr` to `68.5 s/hr`).

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Because `tmpfs` does not survive a guest VM restart, `--ephemeral-service-tmpfs` ships off by default on personal Macs and is explicitly opted into per machine. Named volumes, bind mounts, and containers with restart policies always remain on ext4.

With the database flush storm gone, the remaining spikes in our live API histograms stood out in sharp relief: a 7.5-second volume delete, multi-arch image pulls ignoring local durability, an `overlayfs` link-count trap in Go toolchain seeding, and a subtle TCP half-close truncation inside SwiftNIO. That detective story is [part two](/blog/hunting-tail-latency-across-three-kernels).

## Reading further

- [In-Memory tmpfs Service Volumes on Micropod](https://castlemilk.github.io/micropod/blog/in-memory-tmpfs-ephemeral-service-volumes/): full technical walkthrough and charts for `v0.24.8`.
- [VirtioFS Read-Only Caching and 16-Queue Virtio-Blk](https://castlemilk.github.io/micropod/blog/virtiofs-ro-cache-and-virtio-blk-16-queues/): companion VMM storage optimizations shipped in `v0.24.6`–`v0.24.7`.
- [Micropod PR #471](https://github.com/castlemilk/micropod/pull/471): bounded `tmpfs` volume store implementation and tests.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod
