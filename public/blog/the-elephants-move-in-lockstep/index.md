---
title: The elephants move in lockstep
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  During an AllGather, 256 senders converge on one egress port backed by a 32 MB
  switch buffer — which sounds generous, until you price it: the buffer holds
  for microseconds, less time than the congestion signal needs to come back.
  Every instinct web networking trained into you fails here, because the
  elephants move in lockstep.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-elephants-move-in-lockstep/hero.webp
takeaways:
  - >-
    ML traffic inverts every assumption web fleets run on: few elephant-sized
    flows instead of many small ones, lockstep synchronization instead of
    statistical multiplexing, loss-intolerance at the transport, east-west
    instead of north-south — ECMP hashing built for web flows maps training's
    fat flows onto colliding paths and persistent hot spots.
  - >-
    The alpha-beta model prices every transfer as startup plus size over rate: a
    4 KB control message shows a 3.4x NDR-vs-RoCE gap that is almost all alpha,
    a 350 MB gradient shard a 4x gap that is almost all beta — doubling link
    rate cannot fix the wrong half, and below the 75 KB crossover the transfer
    term is a rounding error.
  - >-
    Incast is what synchronized fan-in does to buffers: 32 MB at 50 GB/s holds
    640 microseconds of steady traffic, but 256 senders arriving at once
    oversubscribe the egress 256x and overflow it in microseconds — before any 5
    microsecond feedback signal can return. Deeper buffers buy microseconds, not
    safety.
  - >-
    The silent failure mode is a degraded transceiver: 10% of one link's
    bandwidth slows every step 2-3% across a 737,280 GPU-hour run with no alarm
    ever firing, and at 24,576 transceivers per cluster the probability
    something is degrading today is about 22% — the same quiet failure volume 1
    found in models, now in the wiring.
markdown_url: /blog/the-elephants-move-in-lockstep/
canonical_url: 'https://benebsworth.com/blog/the-elephants-move-in-lockstep/'
---
## Key takeaways

- ML traffic inverts every assumption web fleets run on: few elephant-sized flows instead of many small ones, lockstep synchronization instead of statistical multiplexing, loss-intolerance at the transport, east-west instead of north-south — ECMP hashing built for web flows maps training's fat flows onto colliding paths and persistent hot spots.
- The alpha-beta model prices every transfer as startup plus size over rate: a 4 KB control message shows a 3.4x NDR-vs-RoCE gap that is almost all alpha, a 350 MB gradient shard a 4x gap that is almost all beta — doubling link rate cannot fix the wrong half, and below the 75 KB crossover the transfer term is a rounding error.
- Incast is what synchronized fan-in does to buffers: 32 MB at 50 GB/s holds 640 microseconds of steady traffic, but 256 senders arriving at once oversubscribe the egress 256x and overflow it in microseconds — before any 5 microsecond feedback signal can return. Deeper buffers buy microseconds, not safety.
- The silent failure mode is a degraded transceiver: 10% of one link's bandwidth slows every step 2-3% across a 737,280 GPU-hour run with no alarm ever firing, and at 24,576 transceivers per cluster the probability something is degrading today is about 22% — the same quiet failure volume 1 found in models, now in the wiring.

During an AllGather on a SuperPOD scalable unit, 256 senders converge on one egress port. The switch buffer is 32 MB, which sounds generous — a committee-approved buffer, the kind of number that looks like headroom in a design review. Price it. At 50 GB/s of egress, 32 MB holds 640 microseconds of traffic in the steady state. But the senders are synchronized, so they finish at once: the arrival burst oversubscribes the egress 256-to-1, and the buffer overflows in a few microseconds — before the roughly 5-microsecond feedback signal can even complete its round trip. The answer to the opening question is microseconds, and the deeper answer is that no buffer depth fixes it, because the problem was never buffering. The problem is that everything web networking taught you is false here.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. Last time: [bandwidth is baked into the package](/blog/bandwidth-is-baked-into-the-package/) — the node ending at its NVLink boundary. This is chapter 3 of volume 2: network fabrics, everything that happens after the traffic leaves the node.

## The inversion

Chapter 2 ended at the node boundary with a ratio: 450 GB/s per direction inside on NVLink, 50 GB/s outside on the first NDR port — a 9× cliff that has never closed since NVLink's first product year. Everything the fabric does is downstream of that ratio, and what crosses it is collectives: AllReduce summing a 350 GB gradient every step, AllGather concatenating shards, AllToAll carrying MoE expert traffic. The synchronous step ends when the last contribution lands. The fabric is the gradient bus — the memory bus of the fleet, nine times narrower than the one inside.

Now the inversion, which is the chapter's organizing insight. Web fleets assume many small independent requests, statistical multiplexing, drop-tolerant TCP, north-south traffic. ML inverts every one: the flows are elephant-sized and few; they move in lockstep because the barrier synchronizes them; the transport is loss-intolerant because one dropped packet at 50 GB/s with a 5-microsecond round trip resends a quarter-megabyte of flight; and the traffic is east-west, accelerator to accelerator. The consequences are concrete: ECMP hashing — designed to spread many small web flows evenly — maps training's few fat flows onto colliding paths and produces persistent hot spots that never rebalance, because there is no statistical multiplexing to average them away. Averaging is a property of the web workload. Lockstep elephants do not average; they collide, deterministically, forever. This is why the rest of the chapter's machinery — RDMA, lossless transport, PFC, rail-optimized topology — exists at all: not as exotic performance jewelry, but as the minimum required to survive a workload the internet was never shaped like.

## Alpha, beta, and the wrong half

The performance model is one line: transfer time is a fixed startup plus size over sustained rate, alpha plus n over beta. Every design decision in the fabric reduces to which term you are paying. The chapter's anchors make it vivid: a 4 KB control message shows a 3.4× gap between NDR and RoCE that is almost entirely alpha — fixed startup cost, latency — while a 350 MB gradient shard shows a 4× gap that is almost entirely beta. The crossover sits at alpha times beta, about 75 KB on NDR, and below it the transfer term is a rounding error. **Doubling link rate cannot fix the wrong half**: if your collective is alpha-dominated, faster wires buy nothing, and if it is beta-dominated, lower latency protocols buy nothing. Procurement that doesn't know which term the workload pays is shopping in the dark — the same lesson as the accelerator ridge, one level up the stack.

> [AlphaBetaDemo component] An interactive transport-model explorer for the elephants-move-in-lockstep essay. The alpha-beta model made tangible: a log-scale message-size slider from 1 KB to 500 MB sweeps transfer-time curves for NDR (alpha 1.5 microseconds, 50 GB/s) and RoCEv2 (5 microseconds, 12.5 GB/s) on a log-log plot. The crossover n-star at 75 KB is marked — below it the transfer term is a rounding error and the small-message regime buys latency not bandwidth. A dashed red line marks the measured NCCL floor at 17 microseconds, honest evidence that the model ranks paths but does not predict the floor. Operating-point dots ride both curves; readouts show both transfer times, the gap ratio, and what percent of the NDR time is fixed startup. The verdict text switches across three regimes: alpha-dominated small messages where doubling link rate moves nothing, beta-dominated gradient shards where only bandwidth matters, and the crossover in between. The rendered post has the live version.

And here the book does something rare in systems texts: it prices its own model honestly. Measured NCCL AllReduce on a real NVSwitch node shows a 17-microsecond floor against the model's 1.5 — an order of magnitude worse at small sizes, converging only past a few megabytes. The model ranks paths and sizes correctly; it does not predict the floor. That is volume 1's benchmarking chapter wearing network clothes: the boundary of every number, stated.

## PFC is a blunt instrument, and incast is why it's needed

Lossless transport is required because loss is catastrophic, and losslessness needs back-pressure. Priority Flow Control is the blunt version: a pause frame stops *all* traffic on a priority class, victims and causes together, and the storms propagate upstream — cyclic buffer dependency can deadlock the entire fabric, with recovery requiring a watchdog that briefly drops the lossless guarantee the whole edifice was built for. The cure is end-to-end congestion control marking rates before queues build — but notice what the cure admits: you cannot buffer your way out. Which brings back the opening question. Incast is not a sizing problem to be patched with deeper buffers; it is the arithmetic of synchronization. Deeper buffers buy microseconds, not safety. The fix is scheduling and rate control — shaping when the elephants move, since you cannot stop them moving together.

## The topology math and its price tags

The fat-tree math falls out of the port count with unusual cleanliness: radix k switches give k²/2 hosts in two tiers, k³/4 in three — 2,048 and 65,536 respectively for 64-port silicon. Saving money with oversubscription costs exactly the ratio, and the book prices it: a 4:1 oversubscribed spine quarters bisection bandwidth, and a worst-case-placed ring AllReduce runs 0.80 seconds instead of 0.20 — across a 30%-communicating step on a $300M cluster, the waste pencils to **$142 million**. The cheap fabric is the most expensive line item in the building. Rail-optimized topology is the smarter saving: keep each rank's traffic on one switch where the parallel strategy allows it, and three hops collapse to one. Even the alternatives are priced in the same currency — a 3D torus cuts the bisection links fourfold against the fat-tree at the cost of a 24-hop diameter. Everything is a trade; the chapter's discipline is that the trades are priced in seconds and dollars, not adjectives.

## The quietest failure in the volume

The debugging case is the chapter's closing argument, and it is volume 1's silent-failure thesis discovering the wiring. On day 3, step time moves from 4.2 to 4.8 seconds — plus 14% — with GPU busy rate sliding 92% to 85%. No alarm fired. The bisection workflow eventually finds it with a pairwise bandwidth test: one link at half the healthy rate, a single degraded lane negotiation, invisible to every fleet-level dashboard. Now price the silent version: a transceiver degrading 10% of one link's bandwidth slows every step 2–3% across a 737,280 GPU-hour run — tens of thousands of dollars, never attributed. And the exposure is actuarial: a 4,096-GPU cluster carries 24,576 transceivers, and at a per-module degradation rate of 0.001% per day, the probability that *something is degrading today* is about 22%. Not the probability of a dramatic failure — of a quiet tax. The fleet's most expensive failures are not the ones that page you. They never page anyone; they just make every step slightly slower, forever, on hardware you already paid for. Volume 1 ended with the observation that the method is always the same: name the invisible quantity, build the instrument, price the trade. The invisible quantity here is link health; the instrument is pairwise probing; the trade is the 22% you are probably paying right now.

Next time: collective communication — the algorithms that move the gradients, and why the ring is a proof as much as a protocol.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The alpha-beta anchors, the incast arithmetic, the oversubscription pricing, the fat-tree math, and the silent-degradation actuarial are the book's. Any errors in the retelling are mine.*

*Reading further: the book's network fabrics chapter for the full five-level treatment; the [NCCL documentation](https://docs.nvidia.com/deeplearning/nccl/) for how the theory survives contact with the wire.*
