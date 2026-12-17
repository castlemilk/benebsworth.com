---
title: Hunting tail latency across three kernels
date: '2026-12-17T00:00:00.000Z'
description: >-
  Four real bugs caught by live CI telemetry across ext4 journals, OCI
  manifests, Linux overlayfs index links, and a SwiftNIO half-close trap, plus
  the native Acceleration Advisor we built to keep rigs tuned.
labels: 'software,linux,go,swift,performance,apple-silicon'
release: true
heroImage: /blog/hunting-tail-latency-across-three-kernels/hero.webp
takeaways:
  - >-
    Renaming deleted Docker volumes into a synced trash directory cut DELETE
    /volumes/{id} from 7,462.7 ms to 1.64 ms (4,550x faster) while keeping crash
    durability intact.
  - >-
    Normalizing Docker Hub arm64/v8 descriptors and skipping remote registry
    round-trips on local @sha256: digests cut warm digest pulls from 1,396 ms to
    2.02 ms over HTTP (692x faster).
  - >-
    Live telemetry caught an overlayfs index=Y hardlink bug refusing Go 1.27.5
    std seeding and a SwiftNIO BaseStreamSocketChannel bug dropping ~200 KiB on
    TCP half-close.
markdown_url: /blog/hunting-tail-latency-across-three-kernels/
canonical_url: 'https://benebsworth.com/blog/hunting-tail-latency-across-three-kernels/'
---
## Key takeaways

- Renaming deleted Docker volumes into a synced trash directory cut DELETE /volumes/{id} from 7,462.7 ms to 1.64 ms (4,550x faster) while keeping crash durability intact.
- Normalizing Docker Hub arm64/v8 descriptors and skipping remote registry round-trips on local @sha256: digests cut warm digest pulls from 1,396 ms to 2.02 ms over HTTP (692x faster).
- Live telemetry caught an overlayfs index=Y hardlink bug refusing Go 1.27.5 std seeding and a SwiftNIO BaseStreamSocketChannel bug dropping ~200 KiB on TCP half-close.

Performance work gets more interesting once the obvious bottlenecks are gone. After [moving ephemeral Postgres volumes off disk and into RAM](/blog/turning-524000-postgres-flushes-into-zero), our two Apple Silicon CI rigs (`Gamma-128GB` and `Gamma-64GB`) ran `36,235` Docker Engine API requests with zero `5xx` responses, yet tail latency still jumped into multi-second territory at unpredictable moments.

Chasing those spikes across `v0.24.9` and `v0.24.10` turned into a four-stop tour through ext4 journal commits, OCI multi-arch manifests, Linux `overlayfs` hardlink indexes, and SwiftNIO's socket shutdown state machine.

> [StatGroup component] Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.

> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.



> [Stat component] Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.

## Case 1: The 7.5-second `DELETE /volumes/{id}` stall

On `v0.24.8`, our live API histogram flagged `DELETE /volumes/{id}` hitting **`7,462.7 ms`**. Nothing was deadlocked. The engine was faithfully calling recursive `os.RemoveAll` on a multi-thousand-file volume synchronously inside the HTTP handler before returning `204 No Content`.

Docker's crash-safety contract does not require waiting for every inode unlink to finish before replying. It only requires two invariants: if the VM loses power one millisecond after HTTP `204`, the volume name stays gone, and an immediate `POST /volumes/create` with the same name sees a clean empty directory.

In `v0.24.9`, we split deletion into two phases (`guest/runner/docker_volumes_linux.go`):

1. Under the engine lock, `os.Rename` moves `volumes/<name>` into `volume-trash/<unique>` and removes `volume-meta/<name>.json`.

2. Outside the lock, one `syncHookedDirs` barrier flushes `volumes/`, `volume-meta/`, and `volume-trash/` to ext4, and the handler immediately answers HTTP `204`.

3. A background worker unlinks `volume-trash/<unique>` in parallel and notifies our FITRIM discard tracker. On boot after a crash, startup sweeps anything left in `volume-trash/`.

Measured live on a 3,001-file (`~48 MiB`) volume, `DELETE /volumes/{id}` dropped from **`7,462.7 ms` to `1.64 ms`** on `Gamma-128GB` (`4,550x` faster) and **`3.70 ms`** on `Gamma-64GB`, with immediate recreate taking `1.51 ms`. In `v0.24.10`, we extended the exact same async commit path to `reapFamilyResources` (alongside parallel multi-network teardown) and coalesced container retirement plus anonymous volume directory syncs into a single ext4 journal commit on `/dev/vda`.

We also taught the engine to tell reusable cache volumes apart from abandoned test fixtures. `GET /micropod/volumes/stale?unused_for=72h&measure=0` answers in `1.02` to `1.44 ms` with zero disk walks, preserving `55` reusable caches (`10.09 GiB`) on `Gamma-128GB` while flagging abandoned non-cache volumes for async pruning. Paired with warm-floor guest page-cache reclaim and FITRIM, `Gamma-128GB` handed **`78.0 GiB`** back to macOS APFS cleanly.

## Case 2: Why warm `arm64/v8` and `@sha256:` pulls still took 1.4 seconds

Next in the `Gamma-128GB` API profile sat `POST /images/create`: `25` calls burning **`43.83 seconds`** (`1,753 ms` average, `4,531 ms` max). Even images already pulled minutes earlier were hitting the network and forcing a full `unix.Syncfs`.

Two separate assumptions were wrong:

- **Docker Hub `arm64/v8` indexes and attestation manifests.** Docker Hub multi-arch indexes tag ARM64 entries as `architecture=arm64, variant=v8` and include `unknown/unknown` provenance attestation entries. Checking raw platform strings without `platforms.Normalize` and without filtering non-manifest descriptors (`isManifestDescriptor`) made `pulledImageAlreadyDurable` return `false`, triggering an unnecessary `unix.Syncfs` on every repeated pull.
- **Immutable digest pulls hitting the registry anyway.** CI runners love digest-pinned references (`repo@sha256:...`). Once the manifest, blobs, and unpacked snapshots are locally present and durable, asking an upstream registry whether a SHA-256 digest changed is a `300` to `1,000 ms` tax for zero new information.

In `v0.24.10` ([PR #480](https://github.com/castlemilk/micropod/pull/480)), `verifyLocalImageState` normalizes OCI platform descriptors and skips attestations, and `localDigestImageReady` short-circuits host-facing `@sha256:` pulls once local durability is confirmed (delegated job sockets keep full CRI policy checks).

Measured live immediately after deploying `v0.24.10`:
- Warm multi-arch `alpine:3.21` tag pulls skipped `unix.Syncfs` cleanly on both rigs (`image_syncs_skipped` incremented with `0` extra `image_syncs`).
- Warm `@sha256:` digest pulls dropped from **`1,396.5 ms`** to **`38.9 ms`** end-to-end CLI (**`2.02 ms`** raw HTTP, **`692x` faster**) on `Gamma-128GB`, and from **`1,469.3 ms`** to **`53.8 ms`** CLI (**`2.74 ms`** HTTP, **`536x` faster**) on `Gamma-64GB`.

## Case 3: The `overlayfs` `index=Y` hardlink surprise in `go1.27.5` seeding

While watching `Gamma-128GB` right after pinning `golang:1.27.5` into our sealed Go build store, `micropod cache status` printed a line that made me stop everything:

```text
9f5b3f30f3c4; go1.27.5; std gen-000002 (4072 files, 180.8 MiB); 3 batch(es): 2 published, 1 failed
```

Querying the raw batch status showed `cgo1` and `cgo0` published fine, while `notrimpath` failed with:

```text
staged batch refused: f3/f3cc73a4b54099f557e731d93292503fdea88b5bfcbb7d349ddd4395e2e2619c-a has 2 links
```

How could an isolated seed container's freshly created overlay `upperdir` end up with a file whose `st_nlink` was `2`?

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

When Linux overlayfs runs with kernel-default index=Y over a hardlinked lower generation, copying up one file quietly plants a second hardlink inside work/index/, leaving st_nlink at 2 even after unmount.

Here was the exact chain reaction:

1. `cgo1` published `gen-000001`. Then `cgo0` published `gen-000002` by hardlinking unchanged files from `gen-000001`. Because a running CI job still held a pin on `gen-000001`, every shared file in `gen-000002` had `nlink == 2`.

2. Next, `notrimpath` mounted its staging overlay over `gen-000002`, inheriting our guest kernel's defaults (`index=Y, metacopy=Y`).

3. When `go` touched a lower cache entry, `overlayfs` copied it up into `staging/upper` **and** created an index hardlink in `staging/work/index/<fh>` to preserve lower hardlink identity.

4. After unmounting `merged`, `validateSealedStaging` inspected `staging/upper` while `staging/work/` still sat on disk. It saw `est.Nlink == 2` and refused the whole batch as a deterministic error, locking `notrimpath` out for seven days.

The fix took twenty lines: mount sealed-Go seed staging overlays with `index=off,metacopy=off` (also preventing zero-byte `metacopy` stubs on `Chtimes`), remove `staging/work` right after unmount before validating `staging/upper`, and let `queueStd` heal a single prior `"has 2 links"` refusal on boot. Within seconds of booting `v0.24.10` on `Gamma-128GB`, `go1.27.5` `notrimpath` automatically re-queued itself (`queue 1`).

## Case 4: The SwiftNIO half-close trap hiding in CI

While PR #480 ran through CI, an unrelated Swift test (`PortForwardingParityTests.testConnectionChurnBackpressureAndHalfCloseWithoutLeaks`) failed twice in a row with a curiously specific symptom. A 4 MiB backpressure echo test over TCP half-close expected `4,194,308` bytes and got `3,915,036` on run one and `4,020,284` on run two, losing the final ~200 KiB.

Reproducing it locally took three runs (`0.14 s` each). Opening SwiftNIO's own `BaseStreamSocketChannel.swift` exposed the trap in five lines:

```swift
case .output:
    if self.outputShutdown {
        promise?.fail(ChannelError._outputClosed)
        return
    }
    if self.inputShutdown {
        // Escalate to full closure
        self.close0(error: error, mode: .all, promise: promise)
        return
    }
```

When the client finished sending 4 MiB and called `shutdown(fd, SHUT_WR)`, our relay's inbound channel recorded `inputShutdown = true`. When the upstream finished writing its 4 MiB response and closed, our `GlueHandler` forwarded the chunks to the client channel (which still had ~200 KiB queued in `PendingWritesManager` under backpressure) and then called `close(mode: .output)`. Because `inputShutdown` was already `true`, SwiftNIO skipped `pendingWrites.closeOutbound()`, escalated immediately to `close0(mode: .all)`, and threw the last 200 KiB away.

The fix in `Sources/MicropodRuntime/SandboxForwarding.swift` queues a 0-byte `ByteBuffer` via `context.writeAndFlush(NIOAny(empty))` strictly behind every pending chunk in `PendingWritesManager`, and only invokes `channel.close(mode: .output)` or `channel.close()` inside its `.whenComplete` callback. Re-running the 4 MiB half-close stress test passed **20/20 consecutive times** with zero dropped bytes.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

In the same pass we also fixed a subtle race in `rwLayerSizeCache.refreshAsync` (`docker_system_df_linux.go`): concurrent callers that both observed a stale entry before a fast background walk finished could trigger a second walk. Re-checking freshness after claiming the per-key `refreshing` slot made `TestRWLayerSizeCacheStaleWhileRevalidateAndUpperReuse` pass 20/20 under Go's `-race` detector.

## Closing the loop with an Acceleration Advisor

After ten point releases of VMM, kernel, and engine tuning, live metrics revealed one last gap no daemon flag can solve for you: **version fragmentation across repos**.

Running our new `micropod cache recommendations` command on `Gamma-128GB` minutes after `v0.24.10` booted printed the story in plain English:

```text
ACCELERATION SCORE: 69/100  (6/6 accelerators active, 4 recommendation(s))

VERSION ALIGNMENT:
  go             CONSOLIDATE -> go1.27.5        go1.27.5 (1), go1.27.4 (1), 1.27.4 (1), 1 (1)
  alpine         CONSOLIDATE -> 3.21            3.21 (1), 3.20 (1), 3.19 (1)
  node           CONSOLIDATE -> 26.13.1         26.13.1 (1), 24-bookworm (1), 22 (1)
  postgres       CONSOLIDATE -> 17-alpine       17-alpine (1), 16-alpine (1)
  debian         ALIGNED (12)                   12 (1)
  golangci-lint  ALIGNED (v2.14.0)              v2.14.0 (1)
  python         ALIGNED (3.12-alpine)          3.12-alpine (1)
  redis          ALIGNED (7-alpine)             7-alpine (1)
```

Every extra Go minor, Node base image, or Postgres tag duplicates OCI layers and splits compiler caches. In `v0.24.10`, `GET /micropod/recommendations` computes that score, alignment matrix, and prioritized copy-paste fixes in **`4.19 ms`** with zero disk walks, feeding both `micropod cache recommendations` and a native macOS SwiftUI **Accelerate** tab inside MicropodApp (plus compact summary cards on the Rig and Cache views).

Hardware and kernel tuning buy you orders of magnitude. Turning live telemetry into clear feedback that tells teams when three repos drifted onto three different Node or Go images keeps those gains compounding.

## Reading further

- [From 7.5-Second Volume Deletes to 1.6 ms on Micropod](https://castlemilk.github.io/micropod/blog/async-volume-deletion-digest-pulls-and-recommendations/): companion Micropod release engineering breakdown with charts and architecture flows.
- [Turning 524,000 Postgres disk flushes into zero](/blog/turning-524000-postgres-flushes-into-zero): part one of this series covering bounded `tmpfs` service volumes (`v0.24.8`).
- [Micropod PR #480](https://github.com/castlemilk/micropod/pull/480): digest pull fast-path, async family reap, `overlayfs` index fix, SwiftNIO drain-before-close, and the Acceleration Recommendations UI.

> [GithubLink component] GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.

Link: https://github.com/castlemilk/micropod
