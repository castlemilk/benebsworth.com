---
title: Load is the hazard
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Your image service answers in 3.5 ms at batch one, traffic peaks at 1,000 QPS,
  each replica sustains 285. Four replicas is 'just enough' — and just enough is
  the wrong answer, because stochastic arrivals make queue lengths diverge
  nonlinearly as load approaches saturation. Training optimizes throughput under
  a schedule you control; serving answers arrivals you don't.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/load-is-the-hazard/hero.webp
takeaways:
  - >-
    The serving inversion: training optimizes throughput under a schedule you
    control, serving must answer every request inside a deadline under arrivals
    you don't control — so load stops being the goal and becomes the hazard, and
    near-saturation is risk, not efficiency.
  - >-
    The knee is nonlinear: mean time in system is service time divided by one
    minus load — 2x at 50% load, 5x at 80%, 10x at 90%, 20x at 95% — so moving
    from 80% to 90% doubles latency while adding only 11% more useful capacity.
    Serving runs left of the knee on purpose.
  - >-
    Fan-out converts leaf-tail probability into user-tail certainty: a request
    waiting on 50 backends each at p99 sees a worse-than-p99 experience 39% of
    the time, which is why hedged requests matter more than shaving the median.
  - >-
    Batching divides the per-inference fixed cost — the same weight stream
    serves every item — but the formation delay is the hidden price, and the
    compiled-plus-batched engine delivering 320x over batch-one owes most of it
    to compilation and batching, not silicon.
markdown_url: /blog/load-is-the-hazard/
canonical_url: 'https://benebsworth.com/blog/load-is-the-hazard/'
---
## Key takeaways

- The serving inversion: training optimizes throughput under a schedule you control, serving must answer every request inside a deadline under arrivals you don't control — so load stops being the goal and becomes the hazard, and near-saturation is risk, not efficiency.
- The knee is nonlinear: mean time in system is service time divided by one minus load — 2x at 50% load, 5x at 80%, 10x at 90%, 20x at 95% — so moving from 80% to 90% doubles latency while adding only 11% more useful capacity. Serving runs left of the knee on purpose.
- Fan-out converts leaf-tail probability into user-tail certainty: a request waiting on 50 backends each at p99 sees a worse-than-p99 experience 39% of the time, which is why hedged requests matter more than shaving the median.
- Batching divides the per-inference fixed cost — the same weight stream serves every item — but the formation delay is the hidden price, and the compiled-plus-batched engine delivering 320x over batch-one owes most of it to compilation and batching, not silicon.

Your image service answers a request in 3.5 milliseconds at batch one. Traffic averages 800 queries per second and peaks at 1,000. Each replica sustains 285. How many replicas do you need? The arithmetic everyone reaches first: 1,000 divided by 285 is 3.5, round up to four. Four replicas, just enough. And just enough is exactly the wrong answer, because at four replicas each one carries 250 queries per second against a 285 capacity — 88 percent load — and at 88 percent load something nonlinear is waiting for you. Chapter 13 of *Machine Learning Systems* is the serving chapter, and it opens with that calculation because the calculation is the trap.

The chapter's frame is an inversion, and it is worth stating plainly because everything else follows from it. Training, the subject of chapter 8, optimizes throughput under a schedule you control: you pick the batches, the order, the rate. Serving must answer every request inside a deadline under **arrivals you don't control**. Traffic swings between daily peaks and troughs. Capacity provisioned for the average collapses at the peak; capacity provisioned for the peak idles the rest of the day. Load stops being the goal — the thing you optimize toward, as in training — and becomes the hazard. Near-saturation is risk, not efficiency. In serving, you run left of the knee on purpose, and the rest of the chapter is the price of the knee.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/) through [12](/blog/every-number-has-a-boundary/) — most recently [the workload picks the winner](/blog/the-workload-picks-the-winner/) (hardware) and [every number has a boundary](/blog/every-number-has-a-boundary/) (benchmarking). This is chapter 13, model serving, where the measurement meets the production distribution.

## The knee is the lesson

The mathematics of the trap is one line of queueing theory, and the chapter is right to put it at the center. Model the replica as a simple queue: arrivals are stochastic, service times vary, and the load factor rho is the ratio of arrival rate to service capacity. The average time a request spends in the system is the service time divided by one minus rho. Read the curve at the points the chapter marks: at 50 percent load, latency is 2 times the service time. At 70 percent, 3.3. At 80, 5. At 90, 10. At 95, 20. The curve does not degrade gracefully — it diverges, because as utilization approaches saturation the queue has no slack left to absorb the randomness of arrivals. Every serving system lives on this curve. The only question is where.

Now the economics, and this is the part that should be printed on the wall of every capacity review. Moving from 80 percent load to 90 percent doubles latency again — while adding about 11 percent more useful capacity. The trade is catastrophic and it gets worse the further right you go, which is exactly backwards from how utilization is usually discussed. In most of computing, high utilization is efficiency. In serving, high utilization is borrowed time. The 3.5-millisecond image service at 88 percent load is not a 3.5-millisecond service: the mean response is already approaching 30 milliseconds, before tail latency even enters the discussion, and the p99 that users actually feel is worse. Five replicas, not four. Headroom is the plan, not the slack.

> [HeadroomKneeDemo component] An interactive queueing-knee explorer for the load-is-the-hazard essay. The M/M/1 divergence curve — mean time in system as service time over one minus load — drawn with the chapter reference points at 50, 70, 80, 90 and 95 percent load (2x, 3.3x, 5x, 10x, 20x). The reader sizes the fleet for the chapter image service: replica count 3 to 8 and peak traffic 500 to 1,500 QPS against 285 QPS per-replica capacity, and the operating point walks the knee live. At the default four replicas and 1,000 QPS peak the point stands at 88 percent load in the red zone, mean response about 28 milliseconds from a 3.5 millisecond service — the "just enough" trap made visible. Readouts show per-replica load, latency multiplier, mean response, and the zone verdict; beyond capacity the readout diverges honestly. The rendered post has the live version.

## Killer microseconds and the hidden stages

Before queueing even enters, the chapter dismantles a simpler illusion: that serving cost is model cost. A request travels network ingress and TLS termination, protocol deserialization, preprocessing, the dynamic batcher, accelerator execution, postprocessing, and response dispatch. The model is one stage among serial ones, and the small stages are not small at request rates. The chapter's example deserves its own name: deserializing a text payload instead of a binary one costs 45 microseconds per request. Trivial. At 10,000 queries per second, that is 0.45 seconds of CPU per wall-clock second — **45 percent of a core spent on serialization alone**. Killer microseconds: costs invisible per-request that compound into capacity at request rates. Every stage of the pipeline is a candidate for this arithmetic, which is why the benchmarking chapter's granularity lesson — measure the pipeline the request travels, not the kernel — is not optional in serving.

Little's Law then sizes what the server must hold: the in-flight population is arrival rate times mean response time. At 1,000 queries per second and a 50-millisecond mean, the system holds 50 requests on average — before any burst — and buffers, threads, and memory must sustain that population or requests drop. Notice the feedback loop hiding in plain sight: latency inflates the population, the population pressures memory, memory pressure inflates latency. Serving systems fail nonlinearly here too.

## The tail is a composition rule

The mean response time, it turns out, is not even the right target, because modern serving is fan-out: one user request scatters across backends and the user waits for the slowest of them. The chapter's arithmetic is a composition rule that converts leaf behavior into user experience, and it is brutal. If each leaf is at its 99th percentile one percent of the time, a request hitting a single leaf sees p99 one percent of the time. A request hitting ten leaves sees worse-than-p99 9.6 percent of the time. At fifty leaves: **39.5 percent**. Four in ten users get a tail experience, from leaves that are each individually fine. Fan-out converts leaf-tail probability into user-tail certainty, which is why the tail-tolerant toolbox — hedged requests that race duplicate calls, tied requests that cancel stragglers, straggler-aware routing — matters more than shaving the median. The median was never the product.

## What batching buys, and the price nobody mentions

Throughput has its own chapter-within-the-chapter, because batching is the great lever of serving economics and the most misreported. The per-inference fixed cost — weight streaming, kernel launch, memory setup — repeats per request at batch one but is paid once per batch: the same weight read serves every item, which is why throughput saturates the hardware at large batch. The numbers are dramatic: ResNet-50 at 3.5 milliseconds per image batch-one takes 35 seconds for ten thousand photos; a compiled INT8 engine at large batch sustains 89,500 images per second — about 0.11 seconds, a 320x improvement, most of it compilation and batching rather than silicon. But the batch-8 latency omits the formation delay: the wait for eight requests to arrive. At low traffic a large batch window adds seconds of queueing before execution even starts — the speedup is spent waiting to start. Traffic decides the window, the latency budget decides the ceiling, and the frontier is a three-way trade the operator must actually tune. The same inversion as everything else in the chapter: in training you choose the batch; in serving the arrivals choose it for you.

The chapter closes in generative territory, where all of these lessons reappear wearing new names. Decode serving is bandwidth-bound per token — the weight stream from chapter 6 arriving at production scale — so throughput is continuous batching's game: requests join and leave the batch at each decode step instead of waiting for a static batch to finish, the throughput gain that made LLM serving economical. And the concurrency limit is not compute but KV memory, each conversation's cache growing with context, which is why session-affinity routing exists. The chapters of this series do not repeat themselves, but they rhyme at the rate of one lesson per layer of the stack: count the bytes, respect the tail, and never provision exactly to the load.

Next time: chapter 14, ML operations — what happens after the deployment, when the system you measured, compressed, and provisioned meets the one adversary no benchmark includes: time.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The queueing arithmetic, the fan-out composition, the batching numbers, and the killer-microseconds example are the book's. Any errors in the retelling are mine.*

*Reading further: [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/) for the fan-out composition and the hedged-request toolbox in their original form; the [continuous batching literature](https://arxiv.org/abs/2309.06180) for how LLM serving escaped the static batch; the book's chapter 13 for runtimes, multi-model serving, and the full deployment spectrum.*
