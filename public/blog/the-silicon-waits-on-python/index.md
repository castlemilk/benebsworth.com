---
title: The silicon waits on Python
date: '2026-11-30T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Decoding one token reads three gigabytes of weights in under a millisecond of
  device time. In eager mode the framework needs almost ten times that long just
  to launch the work. The model did not change, the hardware did not change.
  What the runtime is allowed to see decided everything, and it decides far more
  than speed.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-silicon-waits-on-python/hero.webp
takeaways:
  - >-
    Whether a step costs one millisecond or ten is a framework decision, not a
    model decision: eager execution spends the step feeding the accelerator its
    instructions, and the dispatch overhead law prices exactly when the host
    becomes the bottleneck.
  - >-
    Every optimization has a visibility prerequisite: eager mode shows the
    runtime one operation at a time and is structurally unfusable, graph capture
    reveals a region and pays a graph break wherever capture fails, export
    reveals the whole program and enables layout, scheduling and arena
    allocation.
  - >-
    Compilation is a purchase, not a feature: it pays when production executions
    amortize compile time, the break-even sits near 135,000 images for reference
    ResNet-50 serving, and a research loop that recompiles every iteration can
    run forty times slower than staying eager. Compile the artifact, not the
    experiment.
  - >-
    Reverse mode is a recorded program whose bill is saved forward state:
    training peaks routinely reach 82 to 121 times weight storage, and the
    operator surface decides whether export is even possible, because the model
    being the same never means the artifact is the same.
markdown_url: /blog/the-silicon-waits-on-python/
canonical_url: 'https://benebsworth.com/blog/the-silicon-waits-on-python/'
---
## Key takeaways

- Whether a step costs one millisecond or ten is a framework decision, not a model decision: eager execution spends the step feeding the accelerator its instructions, and the dispatch overhead law prices exactly when the host becomes the bottleneck.
- Every optimization has a visibility prerequisite: eager mode shows the runtime one operation at a time and is structurally unfusable, graph capture reveals a region and pays a graph break wherever capture fails, export reveals the whole program and enables layout, scheduling and arena allocation.
- Compilation is a purchase, not a feature: it pays when production executions amortize compile time, the break-even sits near 135,000 images for reference ResNet-50 serving, and a research loop that recompiles every iteration can run forty times slower than staying eager. Compile the artifact, not the experiment.
- Reverse mode is a recorded program whose bill is saved forward state: training peaks routinely reach 82 to 121 times weight storage, and the operator surface decides whether export is even possible, because the model being the same never means the artifact is the same.

Decode one token from GPT-2 XL and the physics is simple. The step reads about three gigabytes of half-precision weights, and at H100 memory speeds that read costs about 0.9 milliseconds. That is the bandwidth-bound workload from last time, doing what bandwidth-bound workloads do. Now ask a different question: how long does the framework need to *issue* that step? The eager answer is about 8.6 milliseconds of host time, because the step is not one instruction. It is roughly a dozen kernel launches per transformer block across 48 blocks, 576 launches in all, each carrying driver overhead and Python dispatch cost. The device can read the weights in 0.9 milliseconds. The host needs nearly ten times that long to tell it to start. The silicon waits on Python.

Same model. Same weights, same silicon, same arithmetic. Nothing about the neural network changed. What changed is invisible in the model text: whether each operation executes as written or the whole sequence is captured, fused, and launched as a unit. Chapter 7 of *Machine Learning Systems* is the frameworks chapter, and its thesis is the one this essay is built around: **a framework is a compiler wearing a library's clothes**. The tensor API reads like a numerical library, but every call is also source code for a lowering pipeline, and which pipeline runs decides speed, memory, and portability before the first kernel launches. The model fixes the operation count. The framework decides where every other cost lands.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: [ML systems fail silently](/blog/ml-systems-fail-silently/) (chapter 1), [deployment is a physics result](/blog/deployment-is-a-physics-result/) (chapter 2), [the most expensive sentence in ML engineering](/blog/the-most-expensive-sentence-in-ml-engineering/) (chapter 3), [your dataset is a build artifact](/blog/your-dataset-is-a-build-artifact/) (chapter 4), [a neural network is a budget before it is a program](/blog/a-neural-network-is-a-budget-before-it-is-a-program/) (chapter 5), and [your architecture is a cost signature](/blog/your-architecture-is-a-cost-signature/) (chapter 6). This is chapter 7, deep learning frameworks, where the cost signatures become somebody's kernel scheduler problem.

## The overhead law

The decode hook is one instance of a law, and the chapter writes the law down. Every operation costs the host a fixed overhead, call it fifteen microseconds of Python dispatch plus driver work. Every operation also costs the device some compute-plus-memory time. The ratio of total host time to total device time is the dispatch ratio, and the behavior of the whole step depends only on which side of one it sits. Below one, the accelerator is the bottleneck, as it should be. Above one, the accelerator waits on the host, and the step time is a software fact, not a hardware fact.

The law explains both ends of the workload spectrum, which is what makes it a law rather than an anecdote. At the small end, a chain of five one-microsecond elementwise kernels: the host spends seventy-five microseconds issuing fifteen microseconds of overhead per launch while the device does five microseconds of arithmetic. The GPU idles about 94 percent of the sequence, not because anything is slow, but because it is fed one instruction at a time by a feeder that cannot keep up. At the large end, a training step full of hundred-microsecond matrix multiplications: the same fifteen microseconds of overhead per launch rounds to nothing, a few percent of step time, and GPT-3's dispatch share is noise. Nothing about the framework changed between the two cases. The workload's kernel sizes did. When a profiler shows a small model at 8 percent GPU utilization, the instinct is to blame the model. The law says to count launches instead.

There is a second, quieter consequence. Because the ratio is what matters, there are exactly two ways out: fewer launches, or more work per launch. Everything in the execution half of the chapter is one of those two levers wearing a different costume.

## What the runtime can see

The reason eager execution cannot fix the ratio is structural, and it is the deepest idea in the chapter: **every optimization has a visibility prerequisite**. Eager mode shows the runtime one operation at a time. By construction there is never a next operation to fuse with, never a full sequence to schedule, never a complete memory plan to allocate against. Fusion, scheduling, and arena allocation are impossible not because the runtime is lazy but because the information they require does not exist yet at the moment each decision must be made. Debuggability is what you get in exchange: every line executes as written, and the state is inspectable at every point. The trade is honest. It is also invisible in the API, which is why it surprises.

Graph capture shows more. Trace a region and the compiler can see a slice of the program: enough to fuse adjacent elementwise chains, enough to plan memory across the region, enough to launch the slice as a unit. The arithmetic on fusion is pure memory-traffic accounting, the same bandwidth logic as the last two chapters. A chain of k elementwise kernels, each reading and writing an N-element tensor, moves 2kN elements of traffic unfused, because every intermediate result makes a round trip to memory. One fused kernel reads the input once and writes the output once: 2N. A LayerNorm plus dropout plus activation chain pays about three times idealized traffic before counting the launches it removes, and on a memory-bound workload traffic is time. The catch is the graph break: wherever capture fails, on data-dependent control flow or an unsupported operation or a side effect, the compiled region ends and execution falls back to eager. A traced `if x.sum() > 0` silently bakes in whichever branch fired at trace time. Break frequency is the real compatibility metric, and the compile success message hides it.

Export shows everything. The whole program as a static artifact enables whole-program layout, scheduling, and allocation, plus portability to runtimes that never run Python at all. The cost is constraint: control flow must live in the graph, and the Python that built the graph no longer runs it. The continuum is one direction. Eager, capture, export: each step right trades flexibility for visibility, and what the runtime can see decides what it is allowed to optimize.

> [DispatchTimelineDemo component] An interactive dispatch-overhead timeline for the frameworks essay, built on the fact that a step can cost ten times its device time purely in launch overhead. Two lanes render the sequence proportionally: a host lane of serial launch blocks (15 microseconds of Python dispatch plus driver cost each) and a device lane of kernel executions with the idle gaps visible as empty lane. Three presets span the law: a 24-kernel elementwise chain with a kernel-time slider sweeping the overhead share from about 97 percent down toward the 13 percent large-kernel regime, the GPT-2 XL decode step (576 launches, 900 microseconds of device work, 8.6 milliseconds of host time in eager mode, the essay opening hook), and a GEMM-heavy training step where capture buys almost nothing because the device was already fed. Toggling from eager to captured collapses the host lane into one graph launch and the step into contiguous device execution, with live readouts for host time, device idle share, capture speedup, and the dispatch ratio R against its threshold of one. The rendered post has the live version.

## Compilation is a purchase

If capture is so valuable, why not compile everything? Because compilation has a price, and the chapter prices it like everything else. Compile time is paid once per artifact, again per change. The benefit is per execution. Whether the purchase clears is arithmetic, not taste.

The numbers make the shape of the question concrete. A compiled ResNet-50 serving deployment runs about 47 percent faster than eager, and at the reference compile cost the break-even sits near 135,000 images. Any serious serving endpoint crosses that in its first hour, so compilation is trivially correct in serving. The research loop is the opposite sign. A workflow that recompiles on every iteration, because the model changed or the batch shape changed, can run more than forty times slower than staying eager, paying the full compile price for one execution of benefit. The book's broader cost model puts the eager-to-JIT crossover near two million executions and JIT-to-AOT near seven million under one illustrative accounting. The numbers move with every workload. The shape of the question does not: how many times will this exact artifact run, unchanged, and what does each run save? Compile the artifact, not the experiment.

## The other two problems in one pass

Execution is only a third of the chapter. Every framework must also differentiate, and abstract the hardware, and both problems turn out to rhyme with the first.

Differentiation is solved by reverse mode, and the chapter's description is exact: reverse mode is a recorded program. The forward pass is taped as it executes, every operation logged with the values it needs later, and the backward sweep replays the tape in reverse, propagating adjoints as vector-Jacobian products from the scalar loss. The payoff is the entire reason deep learning is trainable: every gradient in one backward sweep, at a small constant multiple of forward cost, instead of one sweep per parameter. For ten million parameters that is one sweep instead of ten million. The Jacobian this avoids materializing is worth pricing once: a single 100,000-wide layer pair would be 40 gigabytes in FP32, larger than most models. It is never formed. The bill arrives instead as saved forward state, the activations the tape retains for the backward sweep, and the retention is not small. ResNet-50 at batch 64 carries about 102 megabytes of weights and a training peak of 8.4 to 12.4 gigabytes, 82 to 121 times the weight storage. The mountain is activations, not parameters. The tape is visibility again, turned backwards in time: the framework keeps exactly what the backward program will need to see, and recomputation, the checkpointing trick from next chapter, exists to trade compute for that retention.

Hardware abstraction is the third problem, and its boundary is quantitative in a way that surprises people: the operator surface. PyTorch's eager API exposes about 2,658 operation schemas. The compiler-facing Core ATen set has about 192. XLA lowers about 123 operations, ONNX runs near 203, JAX about 135. The gap between what you can write and what a compiler or runtime can lower is roughly fourteenfold, and export is a subset test: it works only if every operation you wrote exists in the smaller set. This is why "the model is the same" never means "the artifact is the same". Two implementations of one architecture, mathematically identical, can straddle the line, one exporting cleanly and one breaking on a single out-of-set op. Portability is decided at authorship time, in the choice of which operations you reach for, long before anyone runs an exporter.

## The cost of feeding the machine

The series arc tightens again. Deployment is physics, the physics must be written down on day one, the data is a build artifact, the network's bill is computable in advance, the architecture decides which bill dominates, and now the executor of the bill enters the frame: **the framework decides whether the bill even arrives at the silicon on time**. The cost signatures of chapter 6 were properties of shapes. This chapter is what executes them, and its lesson is that the distance between the model and the machine is a pipeline of visibility choices, each one trading flexibility for optimization, each one priced in the same arithmetic as everything else in this series. The GPU was never the slow part. The slow part is whatever the runtime cannot see.

Next time: chapter 8, model training, where all of this machinery runs the longest job in the system, and the iron law gets run backwards, from the workload's fixed operation count to the efficiency the engineer can actually defend.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The dispatch accounting, the crossover arithmetic, the operator counts, and the ResNet-50 memory profile are the book's. Any errors in the retelling are mine.*

*Reading further: the [PyTorch 2.x torch.compile documentation](https://pytorch.org/get-started/pytorch-2.0/) for the capture continuum in production form; [Automatic differentiation in machine learning: a survey](https://arxiv.org/abs/1502.05767) for reverse mode as a recorded program; the [ONNX operator catalog](https://onnx.ai/onnx/operators/) for one side of the operator-surface gap; the book's chapter 7 for the full treatment of everything compressed here.*
