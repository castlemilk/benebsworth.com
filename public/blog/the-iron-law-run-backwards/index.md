---
title: 'The iron law, run backwards'
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Training a 7B model with Adam needs 112 GB of memory for optimizer state
  alone, more than one accelerator holds, before a single activation exists.
  Inference needed 14. The training-time law explains the difference: the
  operation count is the workload's, the peak is the silicon's, and eta is the
  engineer's — but memory decides whether the step exists at all.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-iron-law-run-backwards/hero.webp
takeaways:
  - >-
    A training run is the iron law run backwards: T = O/(R_peak times eta),
    where the workload fixes the operation count at 6 FLOPs per parameter per
    token, the silicon fixes the peak, and every engineering decision —
    prefetching, fusion, overlap, recompute — moves exactly one factor, eta.
  - >-
    Memory sits outside the law entirely: capacity is a feasibility constraint,
    not a speed factor. A step whose four-term state does not fit does not run
    slowly, it does not run, which is why fitting comes before profiling in
    every training plan.
  - >-
    The standard mixed-precision Adam recipe costs 16 bytes per parameter of
    static state — eight times the FP16 inference footprint — before any
    activation is stored, and only the activation term grows with batch and
    sequence.
  - >-
    Measured efficiency is sobering: MT-NLG trained at about 30% MFU and PaLM at
    46%, so most of the accelerator you bought is idle most of the time, and the
    discipline of training systems is buying it back inside eta.
markdown_url: /blog/the-iron-law-run-backwards/
canonical_url: 'https://benebsworth.com/blog/the-iron-law-run-backwards/'
---
## Key takeaways

- A training run is the iron law run backwards: T = O/(R_peak times eta), where the workload fixes the operation count at 6 FLOPs per parameter per token, the silicon fixes the peak, and every engineering decision — prefetching, fusion, overlap, recompute — moves exactly one factor, eta.
- Memory sits outside the law entirely: capacity is a feasibility constraint, not a speed factor. A step whose four-term state does not fit does not run slowly, it does not run, which is why fitting comes before profiling in every training plan.
- The standard mixed-precision Adam recipe costs 16 bytes per parameter of static state — eight times the FP16 inference footprint — before any activation is stored, and only the activation term grows with batch and sequence.
- Measured efficiency is sobering: MT-NLG trained at about 30% MFU and PaLM at 46%, so most of the accelerator you bought is idle most of the time, and the discipline of training systems is buying it back inside eta.

Train a 7-billion-parameter model with Adam, the standard optimizer, and the optimizer state alone needs 112 gigabytes of memory. That is more than one H100 holds, and it exists before a single activation is stored, before a single batch is loaded, before arithmetic even enters the picture. Inference needed 14 gigabytes for the same model. The weights are identical, the arithmetic is the same multiplication and addition, the silicon is the same silicon. What is training doing that inference is not?

Chapter 8 of *Machine Learning Systems* answers with a law, and the law is the series' iron law turned around. In chapter 1 the iron law was a forward decomposition: performance is data times algorithm times machine. Training writes it backwards, as a division: **T = O/(R_peak times eta)**. The time a run takes is the operation count divided by the rate the machine actually achieves. And the backward form is where the engineering lives, because each term has exactly one owner. The operation count is the workload's: six FLOPs per parameter per token, fixed by the model and the corpus, non-negotiable. The peak rate is the silicon's: fixed at purchase. And eta, the efficiency factor in the denominator, is the engineer's. Every idle cycle, stall, bubble, recompute pass, and synchronization wait lowers it. Every prefetch, fusion, and overlap raises it. Nothing else about the run is yours to move.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: [ML systems fail silently](/blog/ml-systems-fail-silently/) (chapter 1), [deployment is a physics result](/blog/deployment-is-a-physics-result/) (chapter 2), [the most expensive sentence in ML engineering](/blog/the-most-expensive-sentence-in-ml-engineering/) (chapter 3), [your dataset is a build artifact](/blog/your-dataset-is-a-build-artifact/) (chapter 4), [a neural network is a budget before it is a program](/blog/a-neural-network-is-a-budget-before-it-is-a-program/) (chapter 5), [your architecture is a cost signature](/blog/your-architecture-is-a-cost-signature/) (chapter 6), and [the silicon waits on Python](/blog/the-silicon-waits-on-python/) (chapter 7). This is chapter 8, model training, where all of that machinery runs the longest job in the system.

## The memory term that is not in the law

Look at the law again and notice what is missing. There is no memory term. Capacity does not appear anywhere in T = O/(R_peak times eta), and the chapter is explicit about why: memory is not a speed factor, it is a feasibility constraint. A step whose state does not fit does not run slowly. It does not run. There is no eta small enough to price a step that cannot exist, so memory never enters the arithmetic of time. It enters earlier, as a gate, and that ordering is the first real lesson of training systems: feasibility comes before speed in every plan. Fit the step, then make it fast.

What has to fit is the four-term budget, and the terms explain the opening question. Training keeps weights, gradients, optimizer state, and saved activations. The standard mixed-precision recipe prices the first three with precision: FP16 weights and gradients for speed, 2 bytes each per parameter, an FP32 master copy of the weights for stability at 4, and Adam's two moments in FP32 at 8. Total: **16 bytes per parameter, eight times the FP16 inference footprint**, static, present before any activation exists. That is where 112 gigabytes for a 7B model comes from, and it is why inference's 14 gigabytes is the wrong mental anchor: inference keeps one copy of the weights. Training keeps the weights, their shadows, their history, and the momentum of their history, because the backward sweep needs all of it. Training is inference plus the machinery to undo inference, and the machinery is most of the memory.

The fourth term is the one that moves. Saved activations, the tape's retention from last chapter, scale with batch and sequence, and they dwarf the static terms at any serious batch size. The chapter's lighthouse walkthrough makes the magnitudes concrete, and it is worth following step by step because the walkthrough is really the discipline in disguise.

## 598 gigabytes down to 66.8

GPT-2 XL, batch 32, sequence 1,024, one 80 GB H100. The naive FP32 training step needs 598 GB: 24 static plus 574 of saved activations. Seven times capacity. The run fails the machine constraint before throughput is even a topic, and the book's six-step sequence fixes whatever blocks the next, memory first, in an order that is itself the teaching.

Mixed precision comes first: activations halve to about 287 GB, total 311. Progress, still nearly four times over the line. Then FlashAttention, and here is the number that reorders your intuition: **about 201 of those 287 gigabytes are attention score matrices**. Seventy percent of the activation mountain is one operation's refusal to fit in cache, the quadratic storage from chapter 6 arriving to collect its toll at training scale. FlashAttention tiles the computation and never materializes the scores: activations drop to 85.6, total 109.6. Closer, still 24 gigabytes over. Then the final move is not a technique but a restructuring: gradient accumulation, two micro-batches of 16 contributing to the same gradient, because only the resident micro-batch needs to fit. Activations 42.8 plus static 24: **66.8 gigabytes, inside the line, nine times below the FP32 baseline**. The step exists now. Only now does speed become a question.

There was an alternative ending, and the chapter prices it honestly because the alternative is a trade, not a free win. Activation checkpointing, storing only segment boundaries and recomputing the interiors during backward, fits the whole batch of 32 into about 35.5 GB, tighter than accumulation. But recomputation is arithmetic: roughly one extra forward pass, about 33 percent more compute per step, which lands in eta and costs twelve days on this run. The walkthrough takes accumulation because the batch it needs fits without recompute. The general rule prices both sides: the optimal checkpoint count scales with the square root of depth, about seven segments for a 48-layer model, saving roughly 71 percent of activation memory for that one extra forward. Compute for memory, at a ratio you can calculate before you commit.

> [TrainingMemoryDemo component] An interactive training-memory budget explorer for the iron-law-backwards essay, reproducing the book lighthouse walkthrough on one 80 GB H100. The reader sets batch size and micro-batch count and toggles mixed precision, FlashAttention, and activation checkpointing in any order; a stacked bar shows the four-term budget (weights, gradients, optimizer state, activations) against the red 80 GB capacity line, with a fit verdict that reads does-not-fit-runs-at-no-speed until the configuration fits. The arithmetic reproduces the walkthrough exactly: 598 GB FP32 baseline at batch 32, 311 with mixed precision, about 110 with FlashAttention removing the score matrices, 66.8 with two micro-batches of 16, and 35.5 fully checkpointed at the cost of thirty-three percent more compute, stretching the 35-day run toward 47. Readouts show resident batch, activation memory per sequence, run time, and energy. The rendered post has the live version.

## Eta is the engineer's

With the step fitting, the law's remaining question is how much of the silicon's peak the run actually achieves, and the measured answer is the most sobering number in the chapter. MT-NLG trained at about 30 percent model FLOPs utilization. PaLM, one of the best-engineered runs ever published, reached 46. **Most of the accelerator you bought is idle most of the time**, at the scale where a percentage point is a small power plant. The gap between peak and achieved is eta, and everything in the second half of the chapter is a technique for buying it back.

The structure of the buying is overlap. A training step is really three operations in sequence: prepare the batch on the host, transfer it to the device, compute on it. Serial, the step costs the sum. Overlapped, with prefetching and double buffering hiding batch n+1's preparation under batch n's compute, the step costs the maximum of the three, not the sum. The book's reference numbers: 30, 10, and 50 milliseconds serial cost 90, overlapped cost 50, a 1.8x throughput gain bought entirely with scheduling. Nothing about the arithmetic changed. Nothing about the silicon changed. The interval floor is the slowest stage, and overlap cannot go below it, which is the same lesson the dispatch law taught last chapter wearing different clothes: you cannot schedule your way past the bottleneck, you can only stop adding to it.

Synchronization is the other eta-eater, and it has a shape worth knowing because it inverts the naive scaling intuition. Data parallelism replicates the model and splits the data, and the replicas must agree on gradients, which costs a ring AllReduce at the end of every step. The volume each device sends is 2(N-1)/N times the parameter volume, which tends to a fixed 2P as the replica count N grows. Read that again: the per-device synchronization cost depends on the parameter count, not on the cluster size. Adding GPUs does not raise the synchronization bill per GPU, but it does shrink each GPU's share of the batch, so the sync share of step time grows as you scale out even though the sync volume stays fixed. Every replica buys arithmetic with synchronization. Scaling is the last resort of the discipline, not the first, because it is the one lever that spends eta to buy peak.

## What training systems actually buy

The chapter ends where the law began, with the only three levers that exist. Shrink the work: better algorithms, sparsity, selection, the subject of next chapter. Raise the peak: better silicon, lower precision, the hardware chapter's subject. Raise eta: everything in this one. The measured utilizations, 30 and 46 percent, say the third lever is where most of the recoverable value sits for most teams, because the first two are usually fixed by the time training starts.

And the closing arithmetic reframes what the buying is for. The GPT-2 XL walkthrough, fitted and overlapped at an assumed 50 percent efficiency, trains in about 35 days on one H100: 0.6 seconds a step, 55,000 tokens a second, 590 kWh at the accelerator, about $79 of electricity, a quarter tonne of carbon. The same run checkpointed takes 47 days. Those numbers are small enough to feel like a curiosity until the chapter's real point lands: a lab that trains in three days explores over a hundred designs a year, and a lab that takes a month explores about a dozen. Iteration rate, not step speed, is what training systems engineering actually buys. The iron law run backwards is not a formula for time. It is a formula for how many ideas you get to test before the money or the patience runs out, and eta is the only factor in it that answers to engineering.

The series arc: deployment is physics, the physics is written down on day one, the data is a build artifact, the network's bill is computable, the architecture picks the bill, the framework decides whether it arrives on time, and now the run itself is priced. Next time: chapter 9, data selection, the one lever that shrinks the operation count itself, and the question of which tokens deserve their six FLOPs per parameter.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The walkthrough numbers, the MFU measurements, the checkpoint arithmetic, and the overlap model are the book's. Any errors in the retelling are mine.*

*Reading further: the [Megatron-LM paper](https://arxiv.org/abs/1909.08053) for the utilization measurements at scale; [FlashAttention](https://arxiv.org/abs/2205.14135) again, now for what the tiling buys at training memory rather than serving latency; [PaLM](https://arxiv.org/abs/2204.02311) for what 46 percent MFU takes to achieve; the book's chapter 8 for the full derivation of the law, the budget, and the discipline.*
