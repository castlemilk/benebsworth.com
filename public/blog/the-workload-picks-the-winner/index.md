---
title: The workload picks the winner
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  One accelerator has twice the matrix compute, another twice the memory
  bandwidth. Which has the lower time floor? At batch 1 the bandwidth machine
  wins two-to-one; at batch 256 the compute machine does. Hardware doesn't have
  a speed — it has a roofline, and the workload decides which side of it you
  live on.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-workload-picks-the-winner/hero.webp
takeaways:
  - >-
    An accelerator has no single speed: the roofline bounds useful rate by the
    smaller of compute peak and memory supply, and which of two machines wins
    the same matrix flips with arithmetic intensity — at batch 1 bandwidth wins
    two-to-one, at batch 256 compute does, with the crossover near batch 105.
  - >-
    Weight reads amortize across the batch: intensity climbs from about 1 FLOP
    per byte at batch 1 to 227 at batch 256 for the same projection, so the
    batch size is not a throughput detail — it is the term that chooses your
    bottleneck and therefore your hardware.
  - >-
    The energy accounting is starker than the time accounting: in the book's
    illustrative numbers one 32-bit DRAM access costs 640 pJ against 5 pJ for
    SRAM and 3.7 pJ for the multiply itself — arithmetic is nearly free,
    movement is the bill, which is why every architectural trick is a locality
    trick.
  - >-
    A floor is a prediction to test, not a measured latency: the graph, compiler
    and silicon must agree on operation, precision, shape and layout, and FP16
    weights in a file prove nothing about whether a matrix unit ever engages —
    the trace is the evidence.
markdown_url: /blog/the-workload-picks-the-winner/
canonical_url: 'https://benebsworth.com/blog/the-workload-picks-the-winner/'
---
## Key takeaways

- An accelerator has no single speed: the roofline bounds useful rate by the smaller of compute peak and memory supply, and which of two machines wins the same matrix flips with arithmetic intensity — at batch 1 bandwidth wins two-to-one, at batch 256 compute does, with the crossover near batch 105.
- Weight reads amortize across the batch: intensity climbs from about 1 FLOP per byte at batch 1 to 227 at batch 256 for the same projection, so the batch size is not a throughput detail — it is the term that chooses your bottleneck and therefore your hardware.
- The energy accounting is starker than the time accounting: in the book's illustrative numbers one 32-bit DRAM access costs 640 pJ against 5 pJ for SRAM and 3.7 pJ for the multiply itself — arithmetic is nearly free, movement is the bill, which is why every architectural trick is a locality trick.
- A floor is a prediction to test, not a measured latency: the graph, compiler and silicon must agree on operation, precision, shape and layout, and FP16 weights in a file prove nothing about whether a matrix unit ever engages — the trace is the evidence.

One accelerator has twice the matrix compute. Another has twice the memory bandwidth. Same projection, same precision, same everything: which one has the lower ideal time floor? Chapter 11 of *Machine Learning Systems* opens with that question and then refuses to answer it, because the question as posed has no answer. At batch 1 the bandwidth machine wins, two to one. At batch 256 the compute machine wins. Nothing about the hardware changed. The batch did, and the batch is the workload. The winner is not a property of the machine. It is a property of the marriage between machine and work, and the chapter's claim is that you cannot even speak sensibly about accelerator performance until you have said which workload you mean.

This is the hardware chapter, the machine underneath everything this series has priced. And the opening move is characteristic of the whole book: before any anatomy, before systolic arrays and matrix units and sparsity encodings, first the discipline — a floor is a prediction to test, not a measured latency, and the prediction has exactly two terms.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/), [2](/blog/deployment-is-a-physics-result/), [3](/blog/the-most-expensive-sentence-in-ml-engineering/), [4](/blog/your-dataset-is-a-build-artifact/), [5](/blog/a-neural-network-is-a-budget-before-it-is-a-program/), [6](/blog/your-architecture-is-a-cost-signature/), [7](/blog/the-silicon-waits-on-python/), [8](/blog/the-iron-law-run-backwards/), [9](/blog/every-token-costs-the-same/), and [10](/blog/the-fastest-candidate-fails/). This is chapter 11, hardware acceleration.

## Two machines, one matrix

The chapter makes the trade concrete with two fictional devices and one honest matrix. The workload: a 4,096 by 4,096 FP16 projection, batch b, counted at the device-memory boundary with an optimistic one-pass model — read each weight and input once, write the output once, nothing spills. The machines: device A, a compute machine, 100 TFLOP/s of FP16 matrix peak against 500 GB/s of bandwidth. Device B, a bandwidth machine, half the compute at 50 TFLOP/s and double the bandwidth at 1,000 GB/s. Every builder of accelerators faces this trade in silicon area and power; the fictional pair just makes it legible.

Now count. At batch 1 the projection performs 33.5 million FLOPs and moves 33.5 million bytes — an arithmetic intensity of almost exactly **1 FLOP per byte**, because each weight participates in a single product and the traffic is dominated by reading the matrix once. Device A's transfer floor is 67 microseconds, its compute floor a third of a microsecond: memory-bound by two orders of magnitude, finished in 67 at best. Device B halves the transfer floor to 33.5. Bandwidth machine wins, two to one, and it is not close.

At batch 256 the same projection performs 8.6 billion FLOPs against 37.7 million bytes — intensity 227 FLOPs per byte, because the weight read is amortized across 256 inputs while the arithmetic multiplies. Now device A's compute floor dominates its transfer and the ratio inverts: the compute machine wins. Somewhere in between, the winner had to flip, and the chapter locates the flip with precision that still surprises people who think in ridges: the devices' two roofline curves cross at an intensity of 100 FLOPs per byte — not at either device's own ridge (50 for B, 200 for A) — and the projection's intensity formula, 4096b/(4096+2b), crosses 100 at batch 105.13. Batch 105 sits just below, batch 106 just above. **A single sample of batch size flips which machine you should buy.**

> [RooflineExplorerDemo component] An interactive two-device roofline explorer for the workload-picks-the-winner essay. Two fictional accelerators on one log-log plot — machine A with 100 TFLOP/s of matrix compute and 500 GB/s of bandwidth against machine B with half the compute and double the bandwidth — their rooflines crossing at an arithmetic intensity of 100 FLOP per byte, marked in red, explicitly not at either device ridge. A batch slider from 1 to 512 moves the operating point of a 4096-square FP16 projection along its intensity curve and flips the winner live: at batch 1 intensity is 1, both machines are memory-bound, and B wins two-to-one at 33.6 against 67.1 microseconds; at batch 256 intensity is 227 and A wins two-to-one; the crossover sits at batch 105 with a one-sample flip either way. Readouts show both time floors, the winner and margin, and which resource binds. The rendered post has the live version.

## Arithmetic is nearly free

Why does bandwidth rule so completely that the entire hardware question reduces to it? The chapter's energy table is the most important three numbers in the chapter, from the book's illustrative 45-nanometer estimates: one 32-bit DRAM access costs 640 picojoules. A 32-bit read from a small SRAM costs 5. An FP32 multiply costs 3.7. Read them as ratios: the DRAM access is 128 times the SRAM read, and **the memory access to distant memory costs more than a hundred times the arithmetic it feeds**. Arithmetic is nearly free. Movement is the bill.

Everything in the accelerator anatomy is a corollary of that ratio, and the chapter's tour suddenly reads as one idea in many costumes. Systolic arrays move operands and partial sums through neighboring processing elements precisely so no value ever makes the expensive round trip — locality as a mechanical design. The memory hierarchy exists because small fast storage near the arithmetic is the only affordable way to keep operands close: registers, scratchpad, cache, device memory, host memory, each tier trading capacity for the energy and bandwidth of access. Operator fusion, from the frameworks chapter, is the same instinct at compile time — never materialize what you can keep near the compute. Even the sparsity encodings are movement tricks: a 2:4 structured sparse path stores two weights in each group of four plus metadata, and the advertised speedup is conditional on format, shape, and a kernel that actually skips the zeros rather than multiplying them anyway. Capacity and bandwidth are different resources, the chapter insists, because they price different failure modes: fitting the model in memory answers where it can reside, while streaming it every token answers whether the decode floor from last chapter is survivable. A model can fit comfortably and still starve.

## The fine print on every floor

The chapter closes the loop the way the series has learned to expect: floors are predictions, and predictions fail in specific, inspectable ways. FP16 weights in a file prove nothing about whether a matrix unit engages — the graph, the compiler, and the silicon must agree on operation, precision, shape, and layout, and the evidence is the trace, not the filename. Low precision offers two separate benefits — fewer bytes per operand and more arithmetic per unit of silicon — and neither follows automatically; a weight-only format may expand back to wide arithmetic before the multiply, banking the traffic win and forfeiting the compute one. Divergent branches serialize lanes. A dependent gather leaves bandwidth idle while an index resolves, which is why low achieved bandwidth has two different causes — wasted bytes from scattered access, or idle interface from latency — and they demand different fixes. And Amdahl's law hangs over the whole enterprise with a refinement worth memorizing: the accelerated fraction belongs to a particular change, measured in the baseline request. A faster arithmetic path, a faster host link, and a fused operator each accelerate different work. Speeding the wrong one is how a 2x kernel becomes a 3-percent request.

The series arc completes another loop. The cost signature from chapter 6 was a workload property — intensity, resident bytes, reuse. This chapter is the other half of the marriage: hardware offers a compute peak and a memory supply, the roofline is their ratio, and the operating point is the workload's. You cannot pick the machine first. The workload picks the winner, and it picks per batch size, per phase, per operator — prefill and decode on the same model can want different machines, which is exactly what chapter 6's two-machines-sharing-weights was already telling you from the other side.

Next time: chapter 12, benchmarking — how to measure any of this honestly, and why the measurement boundary decides what the numbers mean.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The fictional devices, the projection arithmetic, the energy estimates, and the crossover analysis are the book's. Any errors in the retelling are mine.*

*Reading further: the [original roofline paper](https://dl.acm.org/doi/10.1145/1498765.1498785) for the model in its general form; [the Horowitz energy estimates](https://ieeexplore.ieee.org/document/6757323) behind the movement-is-the-bill table; the book's chapter 11 for systolic dataflows, sparsity formats, and the full anatomy this essay compressed.*
