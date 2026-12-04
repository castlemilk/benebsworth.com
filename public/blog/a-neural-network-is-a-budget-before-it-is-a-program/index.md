---
title: A neural network is a budget before it is a program
date: '2026-11-28T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Before a single line of training code runs, the layer shapes have already
  decided what the machine will pay: every parameter, every FLOP, every byte of
  memory. A tiny MNIST network carries the whole lesson. Width costs
  quadratically, depth costs linearly plus latency, training is three times the
  forward pass, and batch size is the knob that turns a memory-bound chore into
  compute.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/a-neural-network-is-a-budget-before-it-is-a-program/hero.webp
takeaways:
  - >-
    Architecture decisions are resource decisions written in linear algebra. The
    parameter count, per-example FLOPs, and memory footprint of a network are
    fixed by the layer shapes alone, readable before any code runs.
  - >-
    Width costs quadratically because every weight sits inside a matrix product;
    depth costs linearly but adds sequential latency and one more set of
    activations that must survive until the backward pass.
  - >-
    A training step costs roughly three times the forward arithmetic and several
    times the memory, because gradients, optimizer state, and saved activations
    exist only for training. Inference keeps exactly one of the four memory
    states: the weights.
  - >-
    Batch size is the systems knob: at batch one every layer is a matrix-vector
    product at about 0.5 FLOP per byte, memory-bound and hopeless; batching
    converts it to matrix-matrix reuse that climbs the bandwidth slope of the
    roofline.
markdown_url: /blog/a-neural-network-is-a-budget-before-it-is-a-program/
canonical_url: >-
  https://benebsworth.com/blog/a-neural-network-is-a-budget-before-it-is-a-program/
---
## Key takeaways

- Architecture decisions are resource decisions written in linear algebra. The parameter count, per-example FLOPs, and memory footprint of a network are fixed by the layer shapes alone, readable before any code runs.
- Width costs quadratically because every weight sits inside a matrix product; depth costs linearly but adds sequential latency and one more set of activations that must survive until the backward pass.
- A training step costs roughly three times the forward arithmetic and several times the memory, because gradients, optimizer state, and saved activations exist only for training. Inference keeps exactly one of the four memory states: the weights.
- Batch size is the systems knob: at batch one every layer is a matrix-vector product at about 0.5 FLOP per byte, memory-bound and hopeless; batching converts it to matrix-matrix reuse that climbs the bandwidth slope of the roofline.

Somewhere right now, in a design review, someone is projecting a layer stack onto a screen. Input layer, a few hidden layers, output layer. The room is having the usual conversation: is this expressive enough, should it be deeper, what accuracy should we expect. It is a good conversation, and it is also missing the thing that is actually decidable at this moment. Because the shapes on that screen have already fixed everything the machine will pay. The parameter count. The arithmetic per example. The memory footprint in both phases of the network's life. Nobody in the room is reading the numbers, and the numbers are sitting in plain sight.

Chapter 5 of *Machine Learning Systems* puts the claim plainly: **a neural network is a budget before it is a program**. Architecture decisions are resource decisions written in linear algebra, and the proof is that you can price an architecture exactly, in dollars of compute and bytes of memory, before the first training run, before the first line of framework code, before anything exists except the shapes. This essay is the derivation, carried by the smallest network that makes the point: a fully connected digit classifier, 784 inputs to 128 to 64 to 10 outputs, the kind of thing a beginner trains in an afternoon. It is small enough to count by hand, and it turns out to contain the entire cost structure of the field.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: [ML systems fail silently](/blog/ml-systems-fail-silently/) (chapter 1), [where a model runs is physics, not preference](/blog/deployment-is-a-physics-result/) (chapter 2), [the most expensive sentence in ML engineering](/blog/the-most-expensive-sentence-in-ml-engineering/) (chapter 3), and [your dataset is a build artifact](/blog/your-dataset-is-a-build-artifact/) (chapter 4). This is chapter 5, neural computation, and the idea that stuck: the bill is computable in advance.

## The ledger is readable off the shapes

A dense layer does exactly two things: one matrix product with a bias add, then an element-wise nonlinearity. That is the entire mechanism. The parameter count of a layer is $(n_{in}+1) \times n_{out}$, weights plus biases, no estimation required. Count the running network and the ledger writes itself: the first layer, 784 inputs into 128 outputs, holds 100,480 parameters. The second, 128 into 64, holds 8,256. The output layer, 64 into 10, holds 650. Total: 109,386 parameters, about 438 kilobytes in single precision.

Now look at where the arithmetic lives. Each layer's per-example cost is proportional to the product of its input and output widths, so the first layer, the one meeting the widest operand at the widest matrix, carries **91.9% of the network's multiply-accumulates**. Nine of every ten operations the network ever performs happen in its first layer. The room in the design review is debating the depth of the network, and the depth is nearly irrelevant to the bill. The bill is the input dimension, and the input dimension was chosen when somebody decided how to flatten the image.

This is the first asymmetry worth internalizing: **width costs quadratically, depth costs linearly**. Doubling a layer's width quadruples its arithmetic, because every weight sits inside the matrix product and the product grows in both dimensions at once. Adding a layer only adds one more matrix, but it also adds a sequential step, work that cannot start until the previous layer finishes, and one more set of activations that must be kept alive for the backward pass. Width is the expensive direction to grow, and depth is the latency direction to grow, and both facts are visible in the shapes before anything runs.

One parenthesis matters here, because it is the only part of the network that is not arithmetic accounting. Strip the nonlinearities and the entire stack, however deep, collapses into a single matrix product: composing linear maps produces a linear map, so depth without activation functions adds nothing at any price. The nonlinearity is the cheapest operation in the layer and the only one that makes the rest worth computing. ReLU, the one that won, is a comparator, roughly fifty times cheaper in transistor area than the exponential datapath sigmoid and tanh demand. Even the activation function is a budget line.

## Training is a different machine

Here is a fact that surprises people the first time they price it: the forward pass, the entire computation the network exists to perform, is the minority of what training costs. The backward pass, the chain rule marched in reverse, runs two matrix products of forward size at every dense layer, one to compute the weight gradient and one to carry the error signal to the layer below. The classic rule of thumb follows directly: backward is about twice forward, so **a training step costs about three times the forward arithmetic**. (The digit network comes in a bit lower, because its enormous first layer has no layer below it and skips the carry. Even the exceptions are readable off the shapes.)

Memory tells the same story with a sharper edge. A network in training holds four kinds of state: the weights, the gradients, the optimizer's accumulators, and the saved activations. The last one is the hidden contract. Every forward output has to stay alive until the backward pass reaches back to consume it, so memory peaks exactly at the turnaround between the passes, the moment when every layer's output is simultaneously resident. Inference keeps exactly one of the four states, the weights, plus a rolling pair of activation buffers it can free as it goes. The same network, the same weights, the same forward arithmetic: at batch 32 the digit classifier's inference footprint is under half a megabyte while its training-step footprint is three times that. This is why a model that trains on a machine may not fit there for inference tuning, and more often the reverse, why a model that infers comfortably on a device cannot be trained on it. The budgets are different because the machines are different. They just share a name.

## The knob hiding in plain sight

At batch size one, every layer of the network is a matrix-vector product. Read a weight once, use it once, in one multiply-accumulate, then move on to the next weight. The arithmetic intensity, the ratio of computation to bytes moved, is about 0.5 FLOP per byte. On any real machine this is hopeless: memory bandwidth, not arithmetic, sets the speed, and the multipliers sit idle waiting for weights to arrive.

Batching is the systems knob because it changes the shape of the problem, not the problem. Thirty-two examples through the same layer is a matrix-matrix product: each weight is read once and serves thirty-two multiply-accumulates. The intensity climbs to roughly 12 FLOPs per byte. Run both points on the book's reference roofline and the same network in the same precision goes from about 25 to about 595 GFLOP/s on the CPU, and from about 2 to about 40 TFLOP/s on the accelerator. Both machines are still on the bandwidth slope, nowhere near their compute ceilings. Nothing about the network changed. The accuracy of the trained model is the same statistical object. The only thing that moved was the reuse factor, and the reuse factor moved throughput by twenty-four times.

Two lessons hide in that sentence. The first is the correct reading of the accelerator itself: it wins on bandwidth, not multipliers. Its compute ceiling is so far above the operating point that the ceiling is decorative; what the expensive hardware buys is the ability to feed the operation. The second lesson is the inversion of the beginner's mental model. Batching is not a statistical convenience that happens to cost memory. It is the difference between a memory-bound chore and a compute job, and its price, the activation memory that scales with batch, is priced exactly by the ledger from the first section. Even the knob is a budget line.

> [ArchitectureLedgerDemo component] An interactive architecture budget calculator for the budget-before-program essay. The reader shapes a small fully connected digit network (uniform hidden width 32 to 512, depth 1 to 4 hidden layers, batch 1 to 64) and the demo prices it exactly and live: parameter count, FLOPs per example, a per-layer arithmetic ledger showing the first layer carrying most of the cost because it meets the widest operand, memory footprints in both phases (inference keeps weights plus a rolling activation pair, training adds gradients, optimizer state, and saved activations at several times the footprint), and arithmetic intensity placed on the book reference roofline. The roofline plot shows CPU and accelerator bandwidth slopes with the operating point climbing as batch size grows: about 0.5 FLOP per byte at batch one, memory-bound and hopeless, rising toward 12 at batch 32 for roughly twenty-four times the throughput on the same network at the same accuracy. The rendered post has the live version.

## Scores are not decisions

The chapter closes the loop with a deployment detail I have never seen in a tutorial, and it is the detail that ties the budget framing to the systems this series has been about. In 1989, USPS mail-sorting machines were reading handwritten ZIP codes with an early convolutional network, about 9,760 parameters, an order of magnitude smaller than the digit network above. The network's output is a vector of scores. Scores are not decisions. Somewhere downstream a threshold divides the traffic: confident enough, the machine's answer ships; below the cutoff, the item routes to a human.

The measured operating point is the fact to carry: the system reported **1% error on accepted digits only by rejecting 12.1% of them** into the human-review stream. An error rate quoted on accepted items means nothing without the rejection fraction, because the threshold trades one for the other along a curve. Chow's expected-cost rule, 1970, picks the point that minimizes review cost weighted by volume plus error cost weighted by residual mistakes. The operating point is an economic object, not a statistical one. And the boundary effects are pure Amdahl: the network classified at over 30 digits a second after normalization, but the full pipeline, acquisition and segmentation included, ran at 10 to 12. Once the network is fast, everything that is not the network dominates.

This is the pattern the whole chapter teaches, visible at deployment scale. The budget decides what is feasible, the threshold decides what ships, and the pipeline decides what the machine actually does all day. The neural network is the glamorous third of it.

## The point of counting

There is a temptation, reading all this, to treat it as trivia about a toy network. Nothing in this essay required the network to be small. Every count here scales: the transformer you cannot afford to train has its arithmetic concentrated in predictable places for the same algebraic reasons, its memory states multiply by the same four categories, its serving cost is set by the same intensity arithmetic. The digit classifier is just the smallest canvas on which the entire structure fits.

And the structure is the series' continuing argument, one level deeper than before. Chapter 2 said deployment is physics. Chapter 3 said the physics has to be written down on day one or it accrues interest. Chapter 4 said the data is the program and deserves a build. Chapter 5 adds the piece that makes the rest operational: the physics is not just real, it is *computable*, in advance, from the shapes. The design review where nobody reads the numbers is a choice. The budget was always sitting in the document being projected. Reading it is the whole skill.

Next time: chapter 6 walks the zoo, the actual architecture families, convolutions and recurrents and attention, and what each one's cost signature looks like when you read it with this chapter's eyes.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The digit-network counts, the roofline figures, and the USPS case study are the book's; the reject-option cost rule is Chow (1970). Any errors in the retelling are mine.*

*Reading further: [Chow, "On optimum recognition error and reject tradeoff"](https://ieeexplore.ieee.org/document/1054406) for the decision theory; the roofline model paper, [Williams, Waterman and Patterson (2009)](https://doi.org/10.1145/1498765.1498785), for the bandwidth-slope framing the whole field now uses; the book's own chapter 5 for the full derivations this essay compressed.*
