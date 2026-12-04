---
title: The checkpoint is the workload
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  A 175B training run reads a 6 TB corpus all epoch, yet the storage system is
  provisioned for petabytes. What generates the other 10.6 PB — and why does it
  arrive as a burst every ten minutes? The write side of training dwarfs the
  read side by three orders of magnitude, and procurement that sizes for the
  corpus prices the wrong workload.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-checkpoint-is-the-workload/hero.webp
takeaways:
  - >-
    The corpus is the small end of the story: a resumable checkpoint costs 14
    bytes per parameter — 2,450 GB per save at 175B — and at ten-minute
    intervals a 30-day run writes 4,320 checkpoints totaling 10.6 PB, over a
    thousand times the epoch's entire read volume.
  - >-
    Database storage instincts invert: ML reads are megabyte-scale sequential
    scans through immutable shards, not 4 KB random access — the same drive that
    streams 7-14 GB/s sequentially falls to 0.5 GB/s on random reads, and a
    corpus read randomly would take weeks where streaming takes minutes.
  - >-
    Checkpointing is a two-phase trick because the naive version is absurd:
    writing 980 GB synchronously at 100 GB/s stalls training for hours, so the
    pause covers only the local NVMe write (0.34 s) while the durable copy
    happens asynchronously — the checkpoint interval is then an optimization,
    not a default, trading pause cost against expected lost work.
  - >-
    A checkpoint that can't restore is worse than none: the write-completion
    contract and the commit boundary — write rows under stable keys so
    at-least-once replay yields an effectively exactly-once table — are
    correctness machinery, not operational polish.
markdown_url: /blog/the-checkpoint-is-the-workload/
canonical_url: 'https://benebsworth.com/blog/the-checkpoint-is-the-workload/'
---
## Key takeaways

- The corpus is the small end of the story: a resumable checkpoint costs 14 bytes per parameter — 2,450 GB per save at 175B — and at ten-minute intervals a 30-day run writes 4,320 checkpoints totaling 10.6 PB, over a thousand times the epoch's entire read volume.
- Database storage instincts invert: ML reads are megabyte-scale sequential scans through immutable shards, not 4 KB random access — the same drive that streams 7-14 GB/s sequentially falls to 0.5 GB/s on random reads, and a corpus read randomly would take weeks where streaming takes minutes.
- Checkpointing is a two-phase trick because the naive version is absurd: writing 980 GB synchronously at 100 GB/s stalls training for hours, so the pause covers only the local NVMe write (0.34 s) while the durable copy happens asynchronously — the checkpoint interval is then an optimization, not a default, trading pause cost against expected lost work.
- A checkpoint that can't restore is worse than none: the write-completion contract and the commit boundary — write rows under stable keys so at-least-once replay yields an effectively exactly-once table — are correctness machinery, not operational polish.

A 175B training run reads a 6 TB tokenized corpus all epoch — twenty-five days of continuous streaming. Yet the storage system for that run is provisioned and priced for petabytes, and the question the chapter opens with is the right kind of trap: what generates the other 10.6 petabytes of traffic, and why does it arrive as a burst every ten minutes? The answer is the write side of training, and the ratio is the whole lesson: **the corpus is the small end of the story**. Procurement that sizes storage for the dataset misses the actual workload by three orders of magnitude.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. Last time: [the elephants move in lockstep](/blog/the-elephants-move-in-lockstep/) — the fabric as gradient bus. This is chapter 4 of volume 2: data storage, the fuel line and the save button.

## The arithmetic of the save button

The checkpoint contract is fourteen bytes per parameter: FP16 weights, FP32 master weights, two FP32 Adam moments — everything needed to resume, since gradients can be recomputed. At 175B parameters one save is 2,450 gigabytes. At ten-minute intervals across a thirty-day run, that is 4,320 checkpoints totaling 10.6 petabytes — over a thousand times the epoch's entire 6 TB read volume. The traffic profile is as lopsided as the volume: reads arrive as a thin continuous stream (the text job's required feed bandwidth is almost comic — 2.7 megabytes per second for the entire 2,048-GPU fleet), while writes arrive as a synchronized burst every ten minutes, every node at once, because the barrier from chapter 1 synchronizes saving exactly as it synchronizes stepping. The fleet's storage workload is not a fuel line with occasional saves. It is a save engine with a fuel line attached.

And the naive version of the save is absurd at scale: writing the full state synchronously to durable storage at 100 GB/s would stall training for hours per checkpoint. The survivable design is two-phase: pause only for the write to local NVMe — 0.34 seconds per node for its 9.6 GB shard across a RAID-0 stripe — then copy to the parallel file system asynchronously while training continues. The pause is what you pay; the durability is what overlaps. Which transforms the checkpoint interval from a default into a decision, because now both sides of the trade are priced: shorter intervals cost more pauses and more traffic; longer intervals risk more lost work when the fleet — remember, a failure every day or so at this scale — finally drops a replica.

> [CheckpointIntervalDemo component] An interactive checkpoint-economics explorer for the checkpoint-is-the-workload essay. The save interval as an explicit optimization: sliders for checkpoint interval (1 to 60 minutes) and model size (7B to 1T parameters, log scale) drive a cost decomposition — pause cost falling with longer intervals in amber, expected lost work rising in indigo, the bold total curve with its minimum. The optimum marker sits near 4 minutes at 175B, set by the fleet failure rate (50,000 hour device MTTF across 2,048 GPUs). Readouts show save size (2.45 TB at 175B), pause per checkpoint (0.34 s for the local NVMe write), write traffic per 30 days (10.6 PB at the book configuration), and the writes-to-reads ratio — 1.8 thousand times the epoch read volume, the arithmetic behind the essay title. The verdict text explains why the book sits at 10 minutes, right of optimum: checkpoints serve rollback and evaluation too, not just crash recovery. The rendered post has the live version.

## The inversion, again

The read side has its own inversion, and by now the pattern is familiar: database storage was built for small random accesses with strong consistency, and ML inverts each assumption. Training reads are megabyte-scale sequential scans through immutable shards — the same NVMe drive that streams 7 to 14 GB/s sequentially collapses to half a gigabyte per second on 4 KB random reads, a ten-to-thirty-fold penalty per access pattern, so a corpus read as random elements would take weeks where streaming takes minutes. SGD needs shuffled batches but global shuffle destroys sequential I/O, so the compromise is shard-order shuffle plus within-shard buffer mixing — and notice what that admits: mixing quality depends on buffer size and shard composition, which makes shuffle quality a validation step, not a constant. Even the ordering of your data is now an engineering budget with a correctness term.

The hierarchy that serves all this is six tiers deep, and the chapter's subtleties repay attention: host DRAM reaches first byte *sooner* than HBM — HBM wins on sustained bandwidth, not latency — and local NVMe striped across four drives beats the node's individual share of the parallel file system by sevenfold, which is why warm data stages locally at all. Prestaging the working set once costs 80 seconds; paying the shared file system on every read costs the fleet forever. And beneath everything sits the I/O wall in its normalized form: when input delivery is a quarter of compute time and perfectly overlapped, a 16× faster accelerator buys only 4× batch throughput — beyond the crossover the pipeline is delivery-bound and compute speed simply stops mattering. Volume 1's iron law, discovered in the fuel line.

## The commit boundary is correctness machinery

The chapter's quietest lesson is its most important, because it is about wrongness rather than slowness. A worker writes the output row for an event, then crashes before recording the commit. The replacement worker cannot tell whether the row exists, so it replays — and now the click counts twice in every dataset built from that table, silently, forever. The fix is the stable key: write under a deterministic key and the replay overwrites the same row, converting at-least-once delivery into an effectively exactly-once table. This is volume 1's silent-corruption thesis in yet another costume — the series has now found it in the model, the wiring, and the storage layer — and the same discipline applies to the checkpoint itself: between the local write and the manifest publication, the new generation is staged but not restorable, so the previous committed generation remains the restore point. A checkpoint that can't restore is worse than none, because it spends the pause and delivers nothing. Retention, meanwhile, is a separate decision from saving: keeping every generation of the 175B run is itself a petabyte decision, so the retention policy is a budget line that somebody should sign.

## The discipline generalizes

What makes this chapter feel like a hinge in the volume is that its lessons are the series' lessons with new physics. The workload inversion is the same inversion networking taught, one layer down: systems built for the old workload misprice the new one, and the mispricing is multiplicative, not additive. The two-phase checkpoint is the alpha-beta split wearing a durability costume: pay the small fixed cost synchronously, move the large variable cost off the critical path. And the silent double-count is the series' founding observation once more — the system does not fail loudly, it fails into the data, and the instruments that would catch it are exactly the ones nobody built because the dashboards were all pointed at the machines. Procurement sizes for the corpus because the corpus is what the data team talks about. The checkpoint is the workload because the checkpoint is what the system actually does.

Next time: collective communication — the algorithms that move the gradients across the fabric, and why the ring is a proof as much as a protocol.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The checkpoint contract, the traffic volumes, the two-phase timings, the tier subtleties, and the commit-boundary mechanics are the book's. Any errors in the retelling are mine.*

*Reading further: the book's data storage chapter for the full hierarchy and the MLPerf Storage feed-rate measurements; the [GPUDirect Storage documentation](https://docs.nvidia.com/gpudirect-storage/) for the copy-path elimination the chapter prices.*
