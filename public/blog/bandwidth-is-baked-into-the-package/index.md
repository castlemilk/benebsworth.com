---
title: Bandwidth is baked into the package
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Your serving fleet must decode a 2 TB model under a 150 ms per-token floor.
  Part A advertises over 4,000 TFLOP/s FP8 on HBM3 at 8 TB/s; part B has half
  the FLOPs but HBM4 at 16 TB/s. The FLOP-heavy spec sheet looks obviously
  better — and fails the floor, because batch-1 decode never touches it.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/bandwidth-is-baked-into-the-package/hero.webp
takeaways:
  - >-
    Batch-1 decode reads every weight once per token — an arithmetic intensity
    of 1 FLOP per byte, roughly 300 to 500x below any modern part's ridge point
    — so the per-token floor is bytes divided by bandwidth and the TFLOP/s
    column never enters the calculation. Part A misses a 150 ms floor at 250 ms;
    half-FLOPs part B meets it at 125 ms.
  - >-
    The same model is a different purchase at different batch sizes: below both
    ridge points bandwidth decides and B wins, above them compute decides and A
    wins — accelerator selection is intensity matching, not spec-sheet
    comparison.
  - >-
    The memory wall is an energy wall wearing a bandwidth costume: an HBM
    operand fetch costs 30-60x the energy of the arithmetic consuming it, which
    is why bandwidth is physical — stacked dies centimeters from the logic,
    baked into the package, impossible to buy after the fact.
  - >-
    Peak is a laboratory number: a run estimated at 1,000 GPU-hours from the
    nameplate needs 2,500 real hours at MFU 0.4, and a budget priced at the FP8
    column but run at FP16 throughput is a 2x error before MFU is even
    considered — always ask which nameplate the plan priced.
markdown_url: /blog/bandwidth-is-baked-into-the-package/
canonical_url: 'https://benebsworth.com/blog/bandwidth-is-baked-into-the-package/'
---
## Key takeaways

- Batch-1 decode reads every weight once per token — an arithmetic intensity of 1 FLOP per byte, roughly 300 to 500x below any modern part's ridge point — so the per-token floor is bytes divided by bandwidth and the TFLOP/s column never enters the calculation. Part A misses a 150 ms floor at 250 ms; half-FLOPs part B meets it at 125 ms.
- The same model is a different purchase at different batch sizes: below both ridge points bandwidth decides and B wins, above them compute decides and A wins — accelerator selection is intensity matching, not spec-sheet comparison.
- The memory wall is an energy wall wearing a bandwidth costume: an HBM operand fetch costs 30-60x the energy of the arithmetic consuming it, which is why bandwidth is physical — stacked dies centimeters from the logic, baked into the package, impossible to buy after the fact.
- Peak is a laboratory number: a run estimated at 1,000 GPU-hours from the nameplate needs 2,500 real hours at MFU 0.4, and a budget priced at the FP8 column but run at FP16 throughput is a 2x error before MFU is even considered — always ask which nameplate the plan priced.

Your serving fleet must decode a 2 TB model under a 150 ms per-token floor, and procurement has narrowed it to two parts. Option A leads its spec sheet with over 4,000 TFLOP/s FP8 backed by HBM3 at 8 TB/s. Option B is the next-generation part with *half* the FLOPs but HBM4 at 16 TB/s. The FLOP-heavy spec sheet looks obviously better — the kind of decision a committee can approve in one slide. It is also wrong, and the reason it is wrong is the single most portable lesson in volume 2's infrastructure chapter: for the workload you are actually buying for, the headline number never enters the calculation.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. Last time: [only one term does arithmetic](/blog/only-one-term-does-arithmetic/), volume 2's opening — the fleet step decomposing into compute, communication, and coordination. This is chapter 2: compute infrastructure, the silicon and plumbing underneath everything.

## The floor is a bandwidth statement

The resolution of the opening question is one division. Batch-1 decode reads every weight once per token — an arithmetic intensity of one FLOP per byte. Part A's ridge point, peak rate divided by bandwidth, sits around 500 FLOPs per byte; part B's around 125. The workload at intensity 1 is hundreds of times below *both* ridges, deep in the region where the roofline's memory term governs and the compute term is irrelevant. So the per-token floor is bytes divided by bandwidth, nothing else: A delivers 2 TB ÷ 8 TB/s = **250 ms and fails the floor**; B delivers 125 ms and passes it with headroom. The part with half the FLOPs is the correct purchase, and the 4,000 TFLOP/s column — the number the spec sheet leads with, the number the pricing is justified by — contributes literally nothing, because at batch 1 the machine uses a fraction of a percent of it. Volume 1's iron law, run backwards and wearing a memory-bound lens: the nameplate is a ceiling you only approach above the ridge, and decode serving lives its whole life below it.

> [FloorIsBandwidthDemo component] An interactive accelerator-selection explorer for the bandwidth-is-baked-into-the-package essay. The procurement question made answerable: a log-scale batch slider drives per-token latency curves for two fictional parts serving a 2 TB model — part A with 4,000 TFLOP/s FP8 on 8 TB/s HBM3, part B with half the FLOPs on 16 TB/s HBM4. At batch 1 the floor is pure bandwidth: A misses the 150 ms SLO at 250 ms while B passes at 125 ms, the FLOP-heavy spec sheet irrelevant. A dashed red floor line, a crossover marker near batch 250, and two operating-point dots ride the curves as the batch slides; past the crossover the memory term amortizes and part A wins on the peak it can finally reach. Readouts show per-token latency for both parts with pass-fail coloring, the winner at the current batch, and the fraction of the nameplate actually in use — a fraction of a percent at batch 1. The rendered post has the live version.

## The same model is a different purchase

Here is the twist that turns the opening question from trivia into method: batch the workload and the answer *flips*. Batching shares each weight read across more tokens, so intensity scales linearly with batch size — and the crossover points are exactly the two ridges. Past batch 125, part B goes compute-bound; past 500, part A does. At batch 512, A's superior peak makes it the faster part by two to one. **The same model is a different purchase at different batch sizes and phases**: prefill and training care about peak FLOPs because they run above the ridge; batch-1 decode cares about exactly two numbers, bandwidth and capacity. Accelerator selection is not spec-sheet comparison — it is intensity matching, matching the workload's intensity to the part's ridge. Which means the first question of any procurement is not "how fast is the part" but "where does my workload live on the roofline" — and a serving fleet that can't answer that is comparison-shopping in the dark.

## Why bandwidth can't be bought later

The wall is physical, and the physics is worth understanding because it explains why the constraint never relaxes. Compute per device has grown roughly 18× across the V100-to-B200 era while memory bandwidth grew about 8.9× and power delivery about 3.3× — the arithmetic intensity required to keep a chip fed roughly doubles every hardware generation. The memory wall is not that memory is slow; it is that compute outgrows feeding it. And the wall is really an energy wall wearing a bandwidth costume: fetching an operand from HBM costs thirty to sixty times the energy of the multiply-accumulate that consumes it, and off-package DRAM sits another five times above that. This is why HBM exists as stacked dies on a silicon interposer centimeters from the logic — one stack supplying 670 GB/s across an interface wide enough that the interposer spans ten times the stack's area — and it is why the essay's title is literal: **bandwidth is baked into the package**. You cannot retrofit it, upgrade it, or provision around it. The part you buy is the bandwidth you have, forever, which is what makes the opening question a procurement question rather than an optimization question.

Even the chip itself is already a compromise with these physics. A single reticle exposure tops out around 858 mm², so the B200's dual-die package stitches two dies with a die-to-die link faster than the chip's entire NVLink budget — the "one chip" in the spec sheet is already two. And the precision columns are a second trick hiding in the same sheet: the same silicon advertises a different peak per precision, with the FP8 number reachable only if the model tolerates the format, the kernels exist, and the run actually converts. The book's accounting is sharp: about half the H100's per-watt FP8 gain is the precision change itself. Which nameplate did the plan price? A GPU-hour budget computed at the FP8 column and run at FP16 throughput is a 2× error before utilization is even considered — and utilization is the next nameplate tax, since a run estimated at 1,000 GPU-hours from peak needs 2,500 real hours at MFU 0.4. Every plan that books peak rate under-books the job by one over MFU.

## The staircase inside the chassis

The memory wall has a geography, and inside the node it is a literal staircase. HBM3 on-package: 3.35 TB/s. NVLink between the node's eight GPUs: 450 GB/s per direction — a 7.4× drop at the first boundary. InfiniBand NDR out of the chassis: 50 GB/s per port, another 9×. Storage: 7 GB/s, 7× further still. Each boundary drops bandwidth by most of an order of magnitude, and the numbers decide where parallelism may live — this is the infrastructure fact that the distribution chapters will spend a book exploiting. Tensor parallelism's frequent small exchanges, each under a millisecond, belong inside the node on NVLink: run the same exchanges over PCIe and communication eats 47% of the step instead of 11%. Pipeline parallelism's rare large sends can cross nodes; data parallelism's infrequent all-reduce tolerates the fabric. The parallel strategy is the memory staircase wearing a scheduling costume, which is why bandwidth provisioned without knowing the strategy wastes the budget where the bands meet — the coupled-system lesson one level up, exactly as the volume's opening promised.

And the node's memory partitions the job before any strategy is chosen. Training's static state runs about twelve bytes per parameter — weights, gradients, FP32 optimizer moments, master weights — so the 175B reference model carries 2.1 TB of static state against the node's 640 GB of aggregate HBM. Nothing fits, and the reference layout answers with the now-familiar decomposition: tensor parallelism across the node's eight GPUs, pipeline stages crossing nodes, data replicas spread across the fleet. The infrastructure constrains the strategy; the strategy is an admission of the infrastructure.

## The rack is plumbing, the pod is a power grid

One level up, silicon meets plumbing. A DGX H100 rack draws 33.5 kW against a traditional enterprise rack's 12 — and heat flux is the binding number: 700 watts spread over 814 mm² is 86 W/cm², well past air's practical range, because water carries per unit volume what air needs thousands-fold more flow to move. Direct-to-chip liquid stops being optional somewhere around a 1,000-watt package; a GB200-class rack wants 170 liters per minute of coolant. Power is also *dynamic*, which is the part that trips people literally: a synchronized training step swings the cluster's draw by hundreds of kilowatts at a ramp measured in gigawatts per second, because ten thousand GPUs enter the all-reduce together and leave it together. Provision for the average rather than the peak and the first collective trips your breakers — the barrier from chapter 1, visible now on the power meter. And at pod scale the room becomes the computer: 1,024 nodes, 130 metric tons, 7–10 MW, an interruption every five hours, and a training run whose compute-only floor of 24 hours becomes 51 once failure recovery is priced in. The compute-only number is a floor, not a plan — the same honesty the benchmarking chapter demanded of speed, now demanded of the building.

## The portable lesson

Volume 1 ended with the observation that the discipline is one move repeated: name the invisible quantity, build the instrument, price the trade. Compute infrastructure is where the quantity stops being invisible and becomes *physical* — you can touch it, or more precisely you can't, because it is sandwiched into an interposer you will never open. The spec sheet is a marketing document that happens to contain engineering numbers; the engineering reading of it is a ridge point, a memory capacity, and a power draw, everything else being a ceiling you will approach only in the regimes you may never run. The team that bought part A for a decode fleet did not make a arithmetic error. They made a category error — they priced the wrong machine, because the machine they needed was made of bandwidth, and bandwidth is baked into the package.

Next time: networking — the fabric between the nodes, where the communication term gets its own physics.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The ridge arithmetic, the energy ratios, the memory staircase, the static-state budget, the heat-flux numbers, and the power-ramp dynamics are the book's. Any errors in the retelling are mine.*

*Reading further: the book's compute infrastructure chapter for the full node and rack engineering; the [roofline model paper](https://arxiv.org/abs/2204.01674) for the intensity framework the whole selection method stands on.*
