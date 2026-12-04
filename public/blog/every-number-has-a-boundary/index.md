---
title: Every number has a boundary
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  An H100 delivers 989 TFLOP/s of peak FP16 arithmetic. ResNet-50 training
  measured in MLPerf sustains 123 — twelve percent. Neither number is wrong;
  they were measured inside different boundaries. A benchmark is a claim turned
  into a controlled test, and the number only exists inside its measurement
  boundary.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/every-number-has-a-boundary/hero.webp
takeaways:
  - >-
    A benchmark is a claim turned into a controlled test, and the number only
    exists inside its boundary: throughput measured on an isolated warm
    accelerator with a narrow input distribution describes that setup, not your
    deployment — every result must name the boundary it was taken inside.
  - >-
    Granularity dilutes: a 5x inference speedup in a pipeline that spends 8 ms
    preprocessing and 10 ms inferring improves the request from 18 ms to 10 ms —
    1.8x end-to-end, not 5x — and the camera trap's isolated 7.5x narrows to
    about 3x because preprocessing never leaves the host.
  - >-
    The performance specification couples a quality floor with execution limits:
    throughput that never reaches the accuracy target is waste however fast,
    which is why training benchmarks measure time-to-accuracy rather than images
    per second.
  - >-
    Energy obeys E = P times t and every ambiguity lives in which P and which t
    you integrate: the measurement boundary alone can more than double the
    reported energy, and at a 0.8% duty cycle the standby floor — not the
    inference — sets battery life.
markdown_url: /blog/every-number-has-a-boundary/
canonical_url: 'https://benebsworth.com/blog/every-number-has-a-boundary/'
---
## Key takeaways

- A benchmark is a claim turned into a controlled test, and the number only exists inside its boundary: throughput measured on an isolated warm accelerator with a narrow input distribution describes that setup, not your deployment — every result must name the boundary it was taken inside.
- Granularity dilutes: a 5x inference speedup in a pipeline that spends 8 ms preprocessing and 10 ms inferring improves the request from 18 ms to 10 ms — 1.8x end-to-end, not 5x — and the camera trap's isolated 7.5x narrows to about 3x because preprocessing never leaves the host.
- The performance specification couples a quality floor with execution limits: throughput that never reaches the accuracy target is waste however fast, which is why training benchmarks measure time-to-accuracy rather than images per second.
- Energy obeys E = P times t and every ambiguity lives in which P and which t you integrate: the measurement boundary alone can more than double the reported energy, and at a 0.8% duty cycle the standby floor — not the inference — sets battery life.

An H100 delivers 989 TFLOP/s of dense FP16 arithmetic at peak. Measured in MLPerf Training, a 64-accelerator H100 system training ResNet-50 sustains about 123 TFLOP/s of model arithmetic per accelerator. Twelve percent. Neither number is wrong, and neither number is a lie — they were measured inside different boundaries, one the fused peak of the silicon's matrix units under ideal conditions, the other the sustained useful arithmetic of a real training pipeline with its memory waits, synchronizations, input pipeline, and imperfect overlap. The 866 missing TFLOP/s are not missing. They were never inside the second measurement's boundary to begin with.

Chapter 12 of *Machine Learning Systems* is the benchmarking chapter, and its thesis generalizes the example into a discipline: **a benchmark is a claim turned into a controlled test, and the number only exists inside its boundary**. Every performance figure you have ever read — vendor TOPS, model throughput, energy per inference — was produced inside a specific enclosure of granularity, warmth, distribution, window, and percentile. The number is meaningless until the boundary is named, and most of the craft of benchmarking is the carpentry of that enclosure.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/), [2](/blog/deployment-is-a-physics-result/), [3](/blog/the-most-expensive-sentence-in-ml-engineering/), [4](/blog/your-dataset-is-a-build-artifact/), [5](/blog/a-neural-network-is-a-budget-before-it-is-a-program/), [6](/blog/your-architecture-is-a-cost-signature/), [7](/blog/the-silicon-waits-on-python/), [8](/blog/the-iron-law-run-backwards/), [9](/blog/every-token-costs-the-same/), [10](/blog/the-fastest-candidate-fails/), and [11](/blog/the-workload-picks-the-winner/). This is chapter 12, benchmarking: how to measure any of it honestly.

## The vendor card problem

The chapter opens with a puzzle that is funny until you have lived it. A camera-trap project needs a board. Vendor A quotes 8 TOPS at INT8. Vendor B quotes 15 TOPS at INT4. Vendor C cites an MLPerf score — from two hardware generations ago. Which do you buy? The honest answer is that the question is unanswerable as posed, and learning exactly why is a tour of every boundary at once. B's 15 TOPS is larger than A's 8 the way fifteen oranges are more than eight kilometers: INT4 operations are smaller work than INT8 operations, so the rates count different things. Even normalized, both are peaks — fused-matrix-unit ceilings under ideal shapes, not pipeline rates — and the roofline of last chapter says the realized rate depends on the workload's intensity, not the silicon's marketing. C's MLPerf score at least names its boundary, because that is what MLPerf is for: shared task, shared model, shared run rules, a number you can argue with. But the boundary is two generations stale, and the camera trap's duty cycle, preprocessing path, and temperature range are nowhere inside anyone's measurement. The cards don't compose because they were never measured in the same universe. The chapter's answer is not a board but a procedure: normalize every claim into work-per-request inside a named boundary, then measure the one stage the decision actually hinges on.

## Granularity: where the speedup goes

Of all the boundaries, granularity is the one that eats the most engineering optimism. Microbenchmarks isolate a kernel. Macro benchmarks time the model. End-to-end benchmarks measure the pipeline the request actually travels, and the pipeline is where speedups go to be diluted. The chapter's canonical arithmetic: a vision pipeline spends 8 milliseconds preprocessing and 10 inferring. Make inference five times faster — a genuine, heroic, kernel-level 5x — and the request improves from 18 milliseconds to 10. End-to-end: 1.8x. The 5x and the 1.8x are the same measurement at different boundaries, and only one of them is the user's experience. The camera trap makes it concrete: the attached accelerator's isolated inference speedup is 7.5x, but preprocessing never moves off the host, so the deployment sees about 3x. Amdahl's law with its modern refinement, the one last chapter ended on: the accelerated fraction belongs to a particular change, measured in the baseline request. JPEG decode, resize, normalize — the unglamorous host work — can cost more than the inference it feeds, and no kernel benchmark will ever tell you so, because the host work is outside its boundary by construction.

This is also where the roofline and the measurement reconcile rather than contradict. The roofline puts ResNet-50 training's compute-roof ceiling near 40,200 images per second. The MLPerf measurement reports about 5,000. The floor tells you where to look; the measurement tells you what the machine did; the eightfold gap between them is the subject of the profiling disciplines from chapter 8. Prediction and measurement do different work, and confusing them is its own category error — a floor is a bound inside a model's boundary, a measurement is a fact inside a harness's boundary, and neither speaks for the other.

> [PipelineDilutionDemo component] An interactive Amdahl dilution explorer for the every-number-has-a-boundary essay. A request pipeline drawn as stage bars — fixed host preprocessing in one color, shrinking inference in another — with a speedup slider from 1x to 20x applied only to inference. Before and after bars show the inference segment collapsing while preprocessing sits immobile, and a small dilution chart plots the end-to-end gain peeling away from the isolated claim toward the asymptote. Two presets reproduce the book exactly: the canonical 8 ms preprocess plus 10 ms inference pipeline where a heroic 5x becomes 1.8x end-to-end, and the camera trap where the accelerator isolated 7.5x narrows to about 3x because JPEG decode, resize and normalize never leave the host. Readouts show isolated claim, end-to-end gain, the asymptote 1/(1-f), and the inference share of the baseline. The rendered post has the live version.

## The specification is a floor plus limits

What should the benchmark even demand? The chapter's answer is worth memorizing because it kills an entire genre of meaningless comparisons: the performance specification couples **a quality floor with execution limits**. Not accuracy alone — throughput that never reaches the accuracy target is waste however fast — and not speed alone, because speed is meaningless while quality is unspecified. This is why training benchmarks measure time-to-accuracy: the time required to reach a predefined quality target, so doubling images per second by doubling the minibatch buys nothing if the run needs twice the epochs or misses the floor. MLPerf Training requires 75.9 percent top-1 for ResNet-50 precisely so submissions compete on machines rather than convergence luck. And it is why the anomaly-detection benchmark reports AUC rather than accuracy: an always-normal predictor already scores 99.9 percent when anomalies are 0.1 percent of the data, so accuracy is inside a boundary where it measures nothing at all. The metric is part of the boundary too.

Serving has its own versions of the same lesson. Latency is a distribution, not a number: report percentiles, because if 1 percent of requests take ten times longer, that is ten thousand slow requests per million — a user-facing quantity, not noise — and a fan-out request that waits on ten backends is dominated by the slowest of them, a composition rule the mean completely hides. Generative serving splits the experience into time-to-first-token and time-per-output-token, because a 750-token response takes 30 seconds at 25 tokens per second and 7.5 at 100, and those are different products. Cold start is the percentile serverless users actually feel: a 7B model in FP16 is 14 gigabytes, and at 25 GB/s of effective PCIe bandwidth the load alone is a 560-millisecond floor — a boundary fact that makes caching and speculative loading design requirements rather than optimizations.

## Energy: the boundary you integrate

The chapter's final measurement domain is the one where boundary discipline pays the most visible dividend, because energy obeys one identity — E equals power times time — and every ambiguity lives in which power and which time you integrate. The measurement window alone can more than double the reported energy. The chapter's lighthouse: Google's median Gemini prompt drew 0.10 watt-hours at the accelerators, and 0.24 counting everything the service needs — active accelerators 58 percent, host CPUs and DRAM 25, idle reserve and overhead 17. Same prompt, same service, both numbers honest, a factor of 2.4 apart, differing only in the boundary. Precision is an energy lever before it is a size lever: decomposing MobileNetV2, FP32 spends comparable energy reading weights and computing, and INT8 takes the total from 4,463 microjoules to 681 — a 6.5x energy win against the nominal 4x size win, because movement is the bill, as the hardware chapter taught.

And then the inversion that makes battery-powered machine learning its own discipline: at low duty cycle, the idle floor dominates, not the inference. A keyword spotter infers for 8.3 milliseconds inside each one-second window — a 0.8 percent duty cycle — so standby power sets the drain and the active-efficiency comparison barely matters. Optimizing the inference energy of a duty-cycled device is accelerating the wrong fraction again, Amdahl in the energy domain. The boundary decides what matters. It always does.

## The discipline in one line

The series has now priced deployment, data, compute, frameworks, training, selection, compression, and hardware, and this chapter is the epistemology of all of it: how you know any of those numbers are true. The answer is the carpentry — task and dataset, model and metrics, harness, hardware specification, run rules, report, all six, because omitting one reduces the number from evidence to assertion. And the question to carry into every vendor card, every paper table, every dashboard, is the one this essay opened with: not "is this number big" but **measured inside what?** Every number has a boundary. The ones that matter tell you where it is.

Next time: chapter 13, model serving, where the measurement meets the production distribution — queues, tails, and the economics of the request path.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The MFU figures, the pipeline arithmetic, the Gemini energy decomposition, and the camera-trap numbers are the book's. Any errors in the retelling are mine.*

*Reading further: the [MLPerf Training results](https://mlcommons.org/) for benchmark carpentry at industrial scale; Google's [measurement of Gemini serving energy](https://cloud.google.com/blog/products/infrastructure/measuring-the-environmental-impact-of-ai-inference) for the boundary decomposition; the book's chapter 12 for benchmark suites, power measurement practice, and the full vendor-card exercise.*
