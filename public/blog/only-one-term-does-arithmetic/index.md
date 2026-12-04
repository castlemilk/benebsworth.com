---
title: Only one term does arithmetic
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Your 1,024-GPU training job runs 8.71-second steps — 7.25 seconds of compute,
  0.53 of pipeline bubble, 0.93 of gradient exchange. Leadership asks whether
  doubling to 2,048 GPUs halves your time-to-train. The answer hides in a
  decomposition: of the three kinds of time in a step, only one does arithmetic.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/only-one-term-does-arithmetic/hero.webp
takeaways:
  - >-
    The fleet law decomposes every synchronous step into compute, communication,
    and coordination — and only the first does arithmetic. Doubling the fleet
    halves only the compute term, so the 1,024-GPU step at 8.71 seconds does not
    halve at 2,048: it improves to roughly 1.7x while the non-compute 1.46
    seconds taxes everything after it.
  - >-
    The synchronization barrier is what makes a fleet one computer and also what
    makes it fragile: unlike MapReduce, there is no work stealing at a barrier,
    only waiting — every worker is on the critical path of every step.
  - >-
    Communication intensity decides the regime: growing the fleet shrinks
    per-replica compute but not the exchange payload, so the same job on the
    same fabric moves 8x closer to the network wall going from 1,024 to 8,192
    GPUs — fleet size is a network-pressure decision, not just a capacity one.
  - >-
    Reliability inverts at scale: device MTTF of 50,000 hours means a failure
    every 2 hours across 25,000 GPUs, four-nines per-node availability leaves a
    37% chance that 10,000 nodes are all up at once — so fleets checkpoint and
    assume interruption rather than chase uptime.
markdown_url: /blog/only-one-term-does-arithmetic/
canonical_url: 'https://benebsworth.com/blog/only-one-term-does-arithmetic/'
---
## Key takeaways

- The fleet law decomposes every synchronous step into compute, communication, and coordination — and only the first does arithmetic. Doubling the fleet halves only the compute term, so the 1,024-GPU step at 8.71 seconds does not halve at 2,048: it improves to roughly 1.7x while the non-compute 1.46 seconds taxes everything after it.
- The synchronization barrier is what makes a fleet one computer and also what makes it fragile: unlike MapReduce, there is no work stealing at a barrier, only waiting — every worker is on the critical path of every step.
- Communication intensity decides the regime: growing the fleet shrinks per-replica compute but not the exchange payload, so the same job on the same fabric moves 8x closer to the network wall going from 1,024 to 8,192 GPUs — fleet size is a network-pressure decision, not just a capacity one.
- Reliability inverts at scale: device MTTF of 50,000 hours means a failure every 2 hours across 25,000 GPUs, four-nines per-node availability leaves a 37% chance that 10,000 nodes are all up at once — so fleets checkpoint and assume interruption rather than chase uptime.

Your 1,024-GPU training job runs 8.71-second steps. Leadership asks a reasonable-sounding question: if we double to 2,048 GPUs, does time-to-train halve? The answer is no — and the reason is visible in the step's own decomposition: 7.25 seconds of local computation, 0.53 of pipeline bubble, 0.93 of gradient exchange. Of the three kinds of time in a fleet step, only one of them does arithmetic. Volume 2 of *Machine Learning Systems* opens here, at the discontinuity where the unit of engineering stops being the chip and becomes the fleet, and the opening question is the right hook because almost everyone gets it wrong the first time — including, the book gently implies, most leadership teams.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. Volume 1 is complete — chapters [1](/blog/ml-systems-fail-silently/) through [16](/blog/the-system-is-the-model/), ending with [the system is the model](/blog/the-system-is-the-model/). Volume 2 begins where the boundaries get large: clusters, fleets, and the scale at which failure stops being rare.

## Half the growth was the fleet

Before the mechanics, the frame: roughly half the compute growth behind frontier training runs is fleet scale — accelerator counts and days trained — not faster silicon. Two GTX 580s trained AlexNet; about ten thousand V100s trained GPT-3; 16,384 H100s trained Llama 3 405B, four orders of magnitude in a decade. GPT-3's estimated 3×10²³ FLOPs, run on a single A100 at peak, is about thirty years of ideal compute. Scaling out is not a detail layered on faster chips — it is half the story. And the moment the fleet becomes the computer, three walls replace the one volume 1 lived behind: memory, because the model and activations exceed one device; network, because workers must exchange data every step; energy, because a hundred-megawatt campus now powers what a rack once did. The same optimization instincts apply — but they apply to a different wall.

## The barrier has no spare capacity

The mechanism that makes a fleet one computer is also what makes it strange. Each worker computes its share of the gradient, exchanges partial results, and waits at a barrier until every worker reports. That synchronization barrier is the defining difference from traditional scale-out, and the book is right to make it vivid: a MapReduce job retries a slow task on spare capacity, but a synchronous training step has no spare capacity — **every worker is on the critical path of every step**. There is no work stealing at a barrier. There is only waiting.

Which is why the step decomposes the way it does: compute plus communication plus coordination, and only the first term does arithmetic. Now the opening question answers itself. Doubling the fleet halves only the compute term — 7.25 seconds becomes 3.63. The other 1.46 seconds does not halve: the bubble is pipeline structure, and the exchange is bytes, not FLOPs. The step improves from 8.71 to about 5.1 seconds — a 1.7× speedup where leadership expected 2×, before accounting for the exchange getting worse, which it does, because of what the fleet does to communication intensity.

> [FleetScalingDemo component] An interactive fleet-scaling explorer for the only-one-term-does-arithmetic essay. The opening question made answerable: a fleet-size slider from 256 to 8,192 GPUs drives the step decomposition — compute shrinking as one-over-N while the pipeline bubble and gradient exchange hold constant — with a stacked bar showing compute falling from 83 percent of the step toward 38. Below, actual-versus-ideal speedup curves on a log fleet axis, the lines diverging as the non-arithmetic term eats the scaling. At exactly 2,048 GPUs the footer answers the leadership question: 5.1 seconds against the hoped-for 4.4, a 1.71x speedup not 2x. Readouts show step time, speedup against ideal, compute share, and communication intensity as a percent of fabric balance — 6 percent at 1,024 climbing toward 48 percent at 8,192, the journey toward the network wall. The rendered post has the live version.

## Fleet size is a network-pressure decision

The deeper mechanism is the one worth internalizing, because it converts the opening question from arithmetic into design. Communication intensity — bytes exchanged per local FLOP — is the ratio that decides whether you are compute- or communication-bound, measured against the fabric's balance point. And here is the trap: growing the fleet shrinks per-replica compute but not the exchange payload. Same global batch spread across 8× more workers means each replica's local work drops from 96 sequences to 12 — local FLOPs per step fall roughly 8× while the bytes that must be exchanged do not. The book's comparison is exact: on the same fabric, the 1,024-GPU configuration sits below ten percent of balance; the 8,192-GPU configuration sits near half. Same fabric, same model, eight times the GPUs — and the job moved eight times closer to the network wall. Fleet size is a network-pressure decision, not just a capacity one. Procurement that treats it as pure capacity is buying hardware for a problem that is not compute.

This is the C³ taxonomy earning its keep. Compute, communication, coordination — the fleet law's three terms are also the diagnosis instrument: a faster accelerator relieves only compute, a better collective algorithm relieves communication, checkpointing and straggler mitigation relieve coordination. The faster-accelerator fallacy — the volume's first named fallacy — is misdiagnosing the term: on a step already at fifty percent of fabric balance, doubling peak FLOPs buys far less than doubling, because communication was never the accelerator's problem.

## The walls that don't care about your step time

Two further walls bind what scale can buy, and both invert intuition. Reliability: a single device with a mean time to failure of fifty thousand hours — 5.7 years — looks like a non-issue. Across a fleet, mean time between failures divides by N: at 25,000 GPUs, expect a failure every two hours. Meta's Llama 3 production record shows the cadence in the wild: 419 unexpected interruptions in 54 days on 16,384 H100s — one every 3.1 hours. Fault tolerance at this scale is not operational polish; it is the difference between a job that finishes and one that spends its life recovering. Availability multiplies the same way: an all-up requirement across ten thousand nodes at four-nines per node leaves a thirty-seven percent chance everything is up at once — e to the minus one, for the mathematically minded — and three-nines is hopeless. Which is why fleet design attacks N, not A: checkpoint, replicate, assume interruption. Procurement math that prices uptime per box misprices the job by four orders of magnitude.

And over the engineering walls sits a governance one: a fleet that trains a frontier model in weeks is a concentration of compute worth governing — hundred-megawatt campuses, tens of thousands of accelerators, months of wall-clock. The physical inputs of frontier training are visible, countable, and regulable, which is why export controls enter a systems textbook. The constraints of scale stop being purely technical at exactly the point where the system succeeds.

## The taxonomy is the volume's map

The book organizes the rest as four bands — infrastructure, distribution, serving, governance — with the warning that they cannot be optimized independently: bandwidth provisioned without knowing the parallel strategy wastes budget where the bands meet, which is volume 1's coupled-system lesson one level up. Three lighthouse archetypes will carry the concrete numbers the way the five model families carried volume 1: the frontier training fleet, synchronous and failure-dominated; the inference fleet, arrival-driven and tail-dominated; the edge fleet, intermittent and energy-dominated. Each stresses a different C — training pays coordination, serving pays communication latency, edge pays the energy accounting.

Sixteen chapters into volume 1, the method was constant: name the invisible quantity, build the instrument, price the trade. Volume 2 begins by naming the quantity that scale makes invisible: inside every step time you are quoted, most of the wall-clock is not arithmetic. The fleet law is short enough to fit on a business card — compute plus communication plus coordination — and deep enough that misreading it costs eight-figure clusters. Only one term does arithmetic. The other two are the price of acting like one machine, and this volume is the account of what that price buys and what it costs.

Next time: compute infrastructure — the silicon, power, and buildings underneath the first band, where the energy ledger stops being a metaphor.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The step decomposition, the communication-intensity comparison, the MTBF arithmetic, the availability math, and the Llama 3 interruption record are the book's. Any errors in the retelling are mine.*

*Reading further: the book's volume 2 introduction for the full C³ taxonomy and fleet-stack bands; the [Llama 3 herd paper](https://arxiv.org/abs/2407.21783) for the production failure record behind the two-hour MTBF.*
