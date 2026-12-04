---
title: Your architecture is a cost signature
date: '2026-11-29T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Three requests hit the same accelerator — a camera frame, a prompt, a click —
  and expose three completely different limits. The silicon is identical; the
  architecture is what differs. Every neural network family carries a cost
  signature: weights stored, multiply-accumulates performed, bytes that must
  move. Read the triple and you know which bill saturates before a single
  benchmark runs.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/your-architecture-is-a-cost-signature/hero.webp
takeaways:
  - >-
    An architecture is a cost signature before it is a model: the triple of
    weights, MACs, and resident bytes predicts which resource saturates first —
    compute for a batched CNN, bandwidth for transformer decode, capacity for an
    embedding table.
  - >-
    Inductive bias is a contract with physics: a shared 3×3 filter uses ~5,575×
    fewer weights than one dense detector over the same image, and the same
    mechanism cuts the data needed to learn. Weak priors only win when data and
    compute are large enough to pay for them.
  - >-
    Almost every family lowers onto matrix multiply, so matrix engines dominate
    the operation count — and the operations that resist lowering, gathers and
    elementwise adds, are the memory-bound remainder.
  - >-
    A transformer is two machines sharing one set of weights: prefill is
    parallel matrix-matrix work and usually compute-bound; decode emits one
    token per step, rereading every weight plus a growing KV cache at about 1
    FLOP per byte, which is why serving cost is a bandwidth story.
markdown_url: /blog/your-architecture-is-a-cost-signature/
canonical_url: 'https://benebsworth.com/blog/your-architecture-is-a-cost-signature/'
---
## Key takeaways

- An architecture is a cost signature before it is a model: the triple of weights, MACs, and resident bytes predicts which resource saturates first — compute for a batched CNN, bandwidth for transformer decode, capacity for an embedding table.
- Inductive bias is a contract with physics: a shared 3×3 filter uses ~5,575× fewer weights than one dense detector over the same image, and the same mechanism cuts the data needed to learn. Weak priors only win when data and compute are large enough to pay for them.
- Almost every family lowers onto matrix multiply, so matrix engines dominate the operation count — and the operations that resist lowering, gathers and elementwise adds, are the memory-bound remainder.
- A transformer is two machines sharing one set of weights: prefill is parallel matrix-matrix work and usually compute-bound; decode emits one token per step, rereading every weight plus a growing KV cache at about 1 FLOP per byte, which is why serving cost is a bandwidth story.

Three requests arrive at the same accelerator in the same millisecond. The first is a camera frame, a batch of images to classify. The second is a prompt, tokens streaming toward a language model. The third is a click, a user ID and an item ID to score for a recommender. Same silicon, same memory, same arithmetic units. And yet the first request saturates the multipliers and wishes it had more of them. The second starves the multipliers, waiting on memory, unable to feed the arithmetic it already has. The third never gets that far: it is blocked before arithmetic even begins, because the table it needs does not fit in the machine. Three different limits, exposed by three different shapes of work, on identical hardware. The hardware did not choose. The architecture did.

Chapter 6 of *Machine Learning Systems* is the zoo chapter, the walk through the families: dense layers, convolutions, recurrent networks, attention, transformers, embedding tables. What makes the book's version worth reading is that it refuses the usual organization, which is historical, or the other usual organization, which is by what the math looks like. Instead it reads each family through the same three counts: **weights stored, multiply-accumulates performed, bytes that must move or stay resident**. The triple is the family's cost signature, and the claim of this essay is the chapter's claim: an architecture is a cost signature before it is a model. The signature does not fix the numbers, but it chooses which one saturates first, and it chooses before a single benchmark runs.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: [ML systems fail silently](/blog/ml-systems-fail-silently/) (chapter 1), [where a model runs is physics, not preference](/blog/deployment-is-a-physics-result/) (chapter 2), [the most expensive sentence in ML engineering](/blog/the-most-expensive-sentence-in-ml-engineering/) (chapter 3), [your dataset is a build artifact](/blog/your-dataset-is-a-build-artifact/) (chapter 4), and [a neural network is a budget before it is a program](/blog/a-neural-network-is-a-budget-before-it-is-a-program/) (chapter 5). This is chapter 6, network architectures, and the idea that stuck: you do not get to choose whether you pay. You choose which bill arrives first.

## The contract with physics

Last time, the ledger was the point: a fixed network's costs are computable from its shapes. The obvious next question is where the shapes come from, and the honest answer is that they encode a bet. The field calls it inductive bias: a structural constraint, fixed at design time, that restricts the hypothesis space before any training run. It is not regularization, which nudges an already-chosen space during training. The bias exists in the architecture itself, prior to evidence, and it is a bet about the structure of the data.

The magnitude of a good bet is worth pricing. Take a single 3×3 convolutional filter, shared across a 224×224 RGB image, and compare it to one dense feature detector covering the same pixels. The dense detector needs a weight for every input: 150,528 of them. The shared filter needs 27, the kernel times the channels, because the same weights are reused at every position. That is a **5,575-fold reduction**, nearly four orders of magnitude, from one structural assumption: features are local, and the same feature is worth detecting everywhere. Locality is not an optimization. It is a different answer to the question of where parameters come from, and the same mechanism cuts the data needed to learn, because the model does not have to rediscover the edge detector at every position from scratch.

The bet cuts both ways, and the chapter is honest about it. Ordered by assumption strength, the families run convolution (locality plus translation equivariance), then recurrence (order matters, but not which positions), then attention (only content-based routing), then the dense layer (nothing at all). Stronger priors need fewer samples on a task that matches, and fail harder on one that does not. This is the fine print on the bitter lesson from chapter 1. Weak priors win in the limit, but only when data and compute are large enough to pay for the freedom. A vision transformer matches a convolutional network's accuracy only with much larger pretraining data. The contract with physics is a trade: representational freedom, exchanged for sample and compute efficiency, at a rate set by how well the assumption fits the world.

## The zoo, read in three counts

Walk the families with the triple and each one resolves into a distinct shape of cost.

**The dense layer** is the null hypothesis: every input connected to every output, a weight for every pair, including relationships the data never uses. Weights dominate, reuse is zero, and at batch one the layer degenerates to a matrix-vector product at about 0.5 FLOP per byte, the floor of the intensity spectrum. The dense layer never disappears, though. It persists inside everything else: the transformer's feed-forward network is a dense stack, the recommender's towers are dense stacks. The other families do not replace dense layers. They add structure around them.

**The convolution** inverts the dense signature completely. Few weights, reused massively: one filter serves at every one of roughly fifty thousand spatial positions, so the arithmetic-per-weight ratio explodes and the bytes that matter are feature maps, not parameters. ResNet-50 is the lighthouse: about 25.6 million parameters, 8.2 billion FLOPs per image, and batched reuse puts it comfortably compute-bound, the regime where the multipliers are the wall. Even the family's optimizations are signature-shaped. The depthwise separable convolution, the trick behind MobileNet, factors filtering from mixing and cuts arithmetic by eight or nine times, but the depthwise stage cannot form wide matrix products, so its intensity drops and the FLOP cut buys much less than its face value in wall-clock on a big GPU. You can trade arithmetic for bandwidth trouble. The triple always balances.

**The recurrent network** pays a cost no matrix trick can remove: the time loop is serial. Batch instances parallelize freely, but step one thousand cannot start before step nine hundred ninety-nine, because the state is the dependency chain. Throughput cannot grow with batch the way convolutional throughput can, and that serial floor is the family's signature. The counterpoint is worth knowing because it is the same fact read from the other side: constant-size state, kilobytes of it, is exactly what an always-on keyword spotter needs. The serial floor that kills you in the datacenter is the streaming win at the edge. A cost signature is not a defect list. It is a description of which machine the computation wants to be.

And underneath all three, one quiet fact organizes the whole zoo: **almost everything lowers onto matrix multiply**. Convolution gets there through im2col, unfolding patches into rows at the price of up to ninefold data expansion, a straight memory-for-simplicity trade. Attention and recurrent gates fuse their projections into wide products. A 1×1 convolution already is one. Matrix engines dominate the operation count of every family, and what remains after the lowering, the gathers, the residual additions, the normalizations, is the memory-bound remainder: an unfused residual add runs at under 0.1 FLOP per byte, pure bandwidth work. When you buy a matrix engine you are buying the machine the zoo already runs on.

## The transformer is two machines

Then there is the family that breaks the frame, because a transformer does not have one cost signature. It has two, and they share nothing but the weights.

Generation splits into phases with different machine profiles. **Prefill** evaluates the whole prompt in one parallel pass: every token's query, key, and value computed together, matrix-matrix products with weight reuse across every position. It is usually compute-bound, like training, the regime where the multipliers earn their keep. **Decode** is the opposite machine. One token per step, each step a matrix-vector product that rereads every weight in the model plus the growing cache of past keys and values, at an arithmetic intensity of about 1 FLOP per byte. Firmly on the bandwidth slope, near the floor the dense layer occupies at batch one. A 70-billion-parameter model in half precision streams over a hundred gigabytes of weights per generated token. GPT-2 XL's three gigabytes of weights is a millisecond of memory traffic at HBM speeds, every token, and the arithmetic units mostly wait.

The same model. The same weights, the same forward pass, the same math. Compute-bound in one phase, bandwidth-bound in the other, and a benchmark in either regime says nothing about the other. This is why inference economics feel counterintuitive to people trained on the prefill mental model: the serving cost of a language model is a bandwidth story, and it scales with everything the user does, because every token pays the full weight-read toll again.

The context length is where the two regimes meet the third count, resident bytes, and the chapter's arithmetic here is the part I find myself re-deriving on whiteboards. Attention's score work is quadratic in sequence length: the linear layers of a block cost proportionally to sequence times dimension squared, while the attention products cost sequence squared times dimension. Set them equal and the crossover falls out at **sequence length six times the hidden width**, about 9,600 tokens for GPT-2 XL's 1,600. Below the crossover, the boring matrix multiplies dominate and attention's quadratic is a rounding error. Above it, the quadratic owns the block. Meanwhile the KV cache grows linearly, about 307 kilobytes per token for GPT-2 XL, crossing the model's own weight memory around ten thousand tokens, per concurrent request. And if you materialize the attention scores themselves, one layer's score matrix at forty thousand tokens would fill an entire accelerator, which is exactly why tiled kernels like FlashAttention exist: they keep the quadratic arithmetic but refuse the quadratic storage. Three memory regimes, three growth rates, one knob. The knob is the user's prompt.

> [PrefillDecodeDemo component] An interactive two-regime cost explorer for the cost-signature essay, built on the fact that a transformer is two machines sharing one set of weights. The reader picks a model class (GPT-2 small, GPT-2 XL, or a 70B-class stand-in), drags context length from 512 to 65,536 tokens, and sets concurrent requests, and the demo prices everything live in FP16. A log-log memory chart plots three growth rates against an 80 GB accelerator line: weights flat, the KV cache linear in context and concurrency (crossing the weight memory near ten thousand tokens for one request), and materialized attention scores quadratic (one layer of which would fill the device around forty thousand tokens, the reason tiled kernels like FlashAttention refuse the storage). A share bar shows attention fraction of block arithmetic crossing fifty percent exactly at sequence length six times the hidden width, 9,600 tokens for GPT-2 XL. Decode readouts stream the per-token toll: all weights plus the whole cache reread every generated token at about 1 FLOP per byte, with the bandwidth-ceiling token rate at the reference accelerator. The rendered post has the live version.

## The table that never computes

The recommender's embedding table completes the zoo by breaking the frame in the opposite direction. A transformer is arithmetic-heavy and capacity-light. The embedding table is arithmetic-free and capacity-fatal. High-cardinality categorical IDs index learned rows, and the lookup is a gather: a copy, not a computation. Arithmetic intensity is not low here. It is undefined, because there is no arithmetic.

So the binding constraint arrives before both execution terms of the iron law. A hundred-million-item table at 128 single-precision values per row is 51.2 gigabytes, sixty-four percent of an 80-gigabyte accelerator, before any model work happens. Production tables reach terabytes. The question is never how fast the lookups run. It is where the table can live: device memory if it fits, host memory over the interconnect if it does not, partitioned across accelerators at the price of all-to-all traffic if it must. Shrink, move, or partition. Every escape costs something the triple measures, and the chapter's point lands cleanly: capacity is a *feasibility* constraint, ahead of compute and bandwidth in the queue. Some architectures do not get to be fast or slow. They get to be possible or impossible.

## Selection is a triage

Which brings the zoo back to engineering. Choosing an architecture, in the chapter's telling, is not picking a winner. It is a triage: the structure of the data nominates candidate families, grids to convolutions, sequences to attention or recurrence, tabular rows to dense stacks, high-cardinality categories to embeddings, and then the deployment constraints eliminate. Memory capacity, compute budget, latency target, accuracy floor, hardware readiness. A mismatch chosen here cannot be rescued later by kernel tuning, because the signature is in the shapes, and the shapes are the choice.

The cautionary tale is the Netflix Prize, and it is worth retelling precisely because it is not about architecture at all. The ensemble that won the million dollars never shipped. Integration cost and a shifted business objective, DVD to streaming, ate the accuracy gain whole. The best model by the metric was worthless by the system. Accuracy-only selection is a fallacy the chapter names explicitly, alongside its siblings: that one bottleneck dominates across regimes, that hybrid architectures add their advantages linearly, that training hardware resembles deployment hardware. Every one is a way of forgetting that the cost signature, not the accuracy table, is what production executes.

The series arc continues to tighten. Deployment is physics, the physics must be written down on day one, the data is a build artifact, the network's bill is computable in advance, and now the completion of the loop: **the family you choose decides which bill dominates**. You do not get to choose whether you pay. You choose whether the multipliers starve or saturate, whether memory capacity blocks you before arithmetic starts, whether your serving cost scales with weights or with context. Three requests, one accelerator, three different limits. The machine was never the variable. The architecture was, and the signature was readable all along.

Next time: chapter 7, deep learning frameworks, where all of this algebra meets the software that actually executes it, and where the cost signatures become somebody's kernel scheduler problem.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The lighthouse numbers, the crossover arithmetic, the KV cache accounting, and the Netflix case are the book's. Any errors in the retelling are mine.*

*Reading further: [Attention is all you need](https://arxiv.org/abs/1706.03762) for the architecture at the center of the two regimes; [FlashAttention](https://arxiv.org/abs/2205.14135) for the tiled kernel that refuses to materialize the quadratic; Netflix's own retrospective, [Netflix Recommendations: Beyond the 5 stars](https://netflixtechblog.com/netflix-recommendations-beyond-the-5-stars-part-1-55838468f429), for the prize ensemble that never shipped; the book's chapter 6 for the full derivation of every signature this essay compressed.*
