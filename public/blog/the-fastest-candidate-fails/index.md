---
title: The fastest candidate fails
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  A phone camera must finish 95% of frames within 33.3 milliseconds. INT8 gets
  there at 26 ms — but night-cyclist recall drops from 97% to 93%. The fastest
  candidate fails the gate that matters, and nothing about the compression ratio
  told you. Compression is not shrinking a model; it is renegotiating a contract
  against budgets and floors.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-fastest-candidate-fails/hero.webp
takeaways:
  - >-
    Compression earns its place when the compiled graph meets the device's time,
    memory and energy budgets and the application's quality floors — an
    aggregate score can hide a loss on a deployment-critical slice, which is why
    the fastest candidate fails where night recall matters.
  - >-
    Identify the resource that binds first: for weight-streaming decode the
    memory interface sets the floor, and weight-only INT4 moves the transfer
    floor from 66 ms to 21 ms per token — about 3.14x — because the model
    streams from memory every token.
  - >-
    Precision is a calibration trade, not a free win: with a fixed code count,
    narrowing the range buys resolution in the dense region at the price of
    clipping the tail, and whether the tail matters is a deployment question,
    not a numerical one.
  - >-
    Nominal ratios lie about execution: a separate unpacking kernel that
    materializes a full FP16 copy adds 6 GB of traffic to the idealized INT4
    path and can erase the entire win — compression is real only in the compiled
    graph, never in the ratio.
markdown_url: /blog/the-fastest-candidate-fails/
canonical_url: 'https://benebsworth.com/blog/the-fastest-candidate-fails/'
---
## Key takeaways

- Compression earns its place when the compiled graph meets the device's time, memory and energy budgets and the application's quality floors — an aggregate score can hide a loss on a deployment-critical slice, which is why the fastest candidate fails where night recall matters.
- Identify the resource that binds first: for weight-streaming decode the memory interface sets the floor, and weight-only INT4 moves the transfer floor from 66 ms to 21 ms per token — about 3.14x — because the model streams from memory every token.
- Precision is a calibration trade, not a free win: with a fixed code count, narrowing the range buys resolution in the dense region at the price of clipping the tail, and whether the tail matters is a deployment question, not a numerical one.
- Nominal ratios lie about execution: a separate unpacking kernel that materializes a full FP16 copy adds 6 GB of traffic to the idealized INT4 path and can erase the entire win — compression is real only in the compiled graph, never in the ratio.

A phone camera pipeline must finish 95 percent of its frames within 33.3 milliseconds, because that is what 30 frames per second costs. The uncompressed model does not make it: FP32 needs 42. INT8 sails through at 26. The decision looks made, until the quality report lands: on night-cyclist frames, recall drops from 97 percent to 93. The cyclists the system most needs to see, in the conditions where seeing them matters most, are exactly what the fast version lost. Which version do you ship?

Chapter 10 of *Machine Learning Systems* is the compression chapter, and it opens with that question because the question contains the whole chapter. The naive framing of compression is shrinking: take a model, make it smaller, keep it accurate. The chapter's framing is a discipline: **a compressed model earns its place when the compiled graph meets the device's budgets and the application's quality floors**. Budgets plural, floors plural, and the word that does the work is *and*. The camera pipeline has a deadline gate, a memory gate, an energy budget, and a recall floor on a slice that matters. INT8 clears the first and fails the last. The fastest candidate fails, and nothing in the compression ratio — 4x! — even warned you, because the ratio is a claim about size, and shipping is a question about gates.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/), [2](/blog/deployment-is-a-physics-result/), [3](/blog/the-most-expensive-sentence-in-ml-engineering/), [4](/blog/your-dataset-is-a-build-artifact/), [5](/blog/a-neural-network-is-a-budget-before-it-is-a-program/), [6](/blog/your-architecture-is-a-cost-signature/), [7](/blog/the-silicon-waits-on-python/), [8](/blog/the-iron-law-run-backwards/), and [9](/blog/every-token-costs-the-same/). This is chapter 10, model compression, where the deployment physics of chapter 2 comes to collect.

## The resource that binds

The discipline's first move is diagnostic: identify which resource actually binds, because compression techniques are specific about what they spend and what they buy, and a technique that relieves the wrong resource buys nothing. The cleanest example in the chapter is the one this series has been circling since chapter 6: weight-streaming decode. A 1.5-billion-parameter model generating text at batch one streams its entire weight memory from off-chip once per token. The multipliers idle; the memory interface sets the floor. Do the arithmetic at 50 GB/s of available bandwidth with a fixed KV cost: FP16 moves 3.00 GB of weights per token, a 66-millisecond transfer floor. Weight-only INT4 moves 0.75 GB, a 21-millisecond floor. A 3.14x speedup on the transfer term — from a 4x change in bit width, and the reason it is not 4x is the KV traffic that does not compress. The point is not the number. The point is the shape: **because the workload is bandwidth-bound, precision acts directly on the bottleneck**. In a compute-bound layer the same bit-width change buys only whatever faster kernel exists, and if the runtime lacks the kernel, it buys literally nothing. Same technique, opposite value, decided entirely by which resource binds.

Now the trap, and it is the chapter's best lesson in the difference between nominal and real. INT4 weights must be unpacked to arithmetic the machine can execute. If the unpacking happens in a separate kernel that writes a full FP16 copy to memory and makes the next kernel read it back, the path gains 6.00 GB of extra traffic — write 3, read 3 — against the 0.75 GB it saved. The compressed path becomes slower than the FP16 original. The fused alternative unpacks small tiles next to the compute and never materializes the copy, and only the fused version banks the 3.14x. Nothing in "INT4, 4x smaller" mentions any of this. Compression is real in the compiled graph or it is not real at all, which is why the chapter insists on inspection: read the execution trace, look for the full-size floating-point tensor materializing between the operations. The ratio is a claim. The trace is the evidence.

## Precision is a calibration trade

Quantization deserves a closer look because it is the technique everyone reaches for and the one whose real trade is least understood. Affine quantization fixes a step size and a zero point, then rounds every real value onto the resulting grid, saturating at the edges. With a fixed number of codes, you are choosing how to spend resolution, and the spending is a trade in the literal sense: the chapter's three-bit example has eight codes either way. Calibrate to the narrow range [0, 7] and the step is 1 — the common value 3.1 rounds to 3, beautiful — but 9.2 clips to 7, destroyed. Calibrate wide to [0, 14] and the step doubles to 2: 3.1 maps to 4, coarse, but 9.2 survives at 10. Narrow buys resolution in the dense region at the price of the tail. Wide saves the tail at the price of the dense region. There is no configuration that wins both, because the codes are fixed and the trade is conservation.

Whether the tail matters is not a numerical question. It is the deployment question wearing numerical clothes, and it connects precision back to the opening gate: if the clipped values concentrate in night-cyclist frames, the narrow calibration is how a 93-percent recall is manufactured. This is why the chapter insists calibration data include the hard conditions — night scenes in the calibration set — and why the quality evaluation needs its own separate slice. Post-training quantization converts frozen weights and estimates activation ranges on representative inputs, cheap and often good enough. Quantization-aware training fine-tunes with the rounding in the loop, expensive and better near the floor. Mixed precision preserves sensitive layers at the cost of boundary handling. All three are the same trade at different prices, and low-bit quality typically holds near baseline until it falls off a threshold — a cliff whose location depends on the model, the workload, and the recipe, which is to say: measure it, on the slices that matter, before the gate review, not after.

> [QuantizationTradeoffDemo component] An interactive quantization-calibration explorer for the fastest-candidate-fails essay. An illustrative weight distribution with a dense cluster and a sparse tail sits under a live quantization grid: the reader sets bit width from 2 to 8 and the calibration range, and watches grid density, the red clipped region beyond the range, and two probe values requantize live — the book exact cases are reproducible, three bits at range 0-7 mapping 3.1 cleanly to 3 while destroying 9.2 at the clip boundary, and range 0-14 saving 9.2 at 10 while coarsening 3.1 to 4. Readouts show mass clipped, dense-region error, and probe errors. A decode payoff panel prices the same bit width in milliseconds for weight-streaming generation of a 1.5B model at 50 GB/s — FP16 66 ms per token, INT4 21 ms for 3.14 times — plus the unpacking trap: materializing the FP16 copy adds 6 GB of traffic and can make the compressed path slower than FP16. The rendered post has the live version.

## The rest of the toolbox in one pass

The structural techniques change what the model computes rather than how values are stored, and each carries the same discipline in miniature. Pruning removes weights by a saliency proxy, iteratively if quality matters, but zeroing a channel and physically removing it are different operations — the producer must export the smaller shape and the consumer must accept it, and padding rules can silently resurrect the cost. Low-rank factorization replaces a matrix with two skinny factors, and the break-even is arithmetic before it is anything else: the rank must sit below mn/(m+n) to save anything at all, half the side length for a square matrix. Distillation moves the budget rather than shrinking it, spending teacher inference and student training for a compact result — but the teacher's soft scores carry information even on examples both models get right, which is why the student can approach the teacher at a fraction of the size. Early exit and mixture-of-experts assign different work to different inputs, with the same accounting trap as decode: a token routed to two of eight experts pays two experts of compute, but the device that keeps all eight resident pays all eight of memory. Count active and resident separately. The toolbox is genuinely useful. It is also genuinely full of ways to compress the ratio while missing the gate.

## Gates, not ratios

Which returns to the camera. The chapter's answer to the opening question is not a candidate but a procedure, and the procedure is the series' oldest lesson in a new costume. Chapter 2 said deployment constraints must be written down on day one. Chapter 10 is where they are collected: the deadline, the memory budget, the energy envelope, and the quality floors per slice — night cyclists written down as a floor, not discovered as a regression. The right candidate is the one that clears every gate, which the chapter's worked table makes concrete: FP32 fails the deadline at 42 ms. INT8 clears the deadline at 26 and fails the night floor at 93. The mixed-precision path — sensitive layers held high, the rest compressed — lands at 30 ms with the slice intact, and ships. Not the fastest candidate. The fastest candidate fails. The one that ships is the one whose compression was real in the compiled graph and whose quality was measured where the deployment actually lives.

Next time: chapter 11, hardware acceleration, the machine underneath everything this series has priced — and why the accelerator's own architecture decides which of these compression techniques were ever worth anything.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The camera gates, the decode transfer floors, the calibration arithmetic, and the unpacking trap are the book's. Any errors in the retelling are mine.*

*Reading further: [Jacob et al. on integer quantization](https://arxiv.org/abs/1712.05877) for the affine arithmetic in production form; [Hinton, Vinyals and Dean on distillation](https://arxiv.org/abs/1503.02531) for what soft targets carry; the book's chapter 10 for pruning, factorization, adaptive computation, and the full release-gate procedure this essay compressed.*
