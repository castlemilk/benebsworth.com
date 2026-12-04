---
title: Every token costs the same
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  Every optimization so far shrank the denominator of the training-time law:
  faster silicon, better kernels, tighter efficiency. Data selection is the only
  lever that shrinks the numerator, because every token costs the same forward
  pass, backward pass, and update whether it teaches anything or not — and
  marginal learning signal varies by orders of magnitude across the corpus.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/every-token-costs-the-same/hero.webp
takeaways:
  - >-
    Data selection is the only lever that shrinks the numerator of the
    training-time law: O = 6PD is linear in tokens, every token costs the same
    compute whether it teaches anything or not, and marginal learning signal
    varies by orders of magnitude — so deleting the worthless share is the
    cheapest FLOP in the system.
  - >-
    The data wall is asymmetric: WebText holds about 10 billion unique tokens
    against a Chinchilla-fitted want of 30 billion for a 1.5B model, and the gap
    was covered by re-reading the corpus roughly seventeen times, paying full
    step cost for tokens the model already owns.
  - >-
    Selection is not free: it only counts as an optimization when selection time
    plus subset training time beats full training time at matched quality and
    coverage, and scorer cost — not the retained fraction — usually decides.
  - >-
    The economics amortize: the chapter's worked dedup pipeline loses 82% ROI on
    its first run and returns +809% by the fiftieth, because the one-time
    curation bill divides across every run that shares it — and coverage
    validation is its own step, since a coreset can hold top-1 accuracy while
    quietly deleting a rare class.
markdown_url: /blog/every-token-costs-the-same/
canonical_url: 'https://benebsworth.com/blog/every-token-costs-the-same/'
---
## Key takeaways

- Data selection is the only lever that shrinks the numerator of the training-time law: O = 6PD is linear in tokens, every token costs the same compute whether it teaches anything or not, and marginal learning signal varies by orders of magnitude — so deleting the worthless share is the cheapest FLOP in the system.
- The data wall is asymmetric: WebText holds about 10 billion unique tokens against a Chinchilla-fitted want of 30 billion for a 1.5B model, and the gap was covered by re-reading the corpus roughly seventeen times, paying full step cost for tokens the model already owns.
- Selection is not free: it only counts as an optimization when selection time plus subset training time beats full training time at matched quality and coverage, and scorer cost — not the retained fraction — usually decides.
- The economics amortize: the chapter's worked dedup pipeline loses 82% ROI on its first run and returns +809% by the fiftieth, because the one-time curation bill divides across every run that shares it — and coverage validation is its own step, since a coreset can hold top-1 accuracy while quietly deleting a rare class.

Here is an observation so simple it hides in plain sight. Every token in a training corpus costs the same: the same forward pass, the same backward pass, the same update, the same six FLOPs per parameter from last chapter's law. The cost is perfectly uniform. The value is anything but. The marginal learning signal in the next token varies by orders of magnitude across the corpus, from genuinely new information to the seventeen-thousandth near-copy of a boilerplate disclaimer the model memorized epochs ago. Uniform cost, wildly nonuniform value. In any other engineering discipline, that mismatch is a screaming opportunity, and chapter 9 of *Machine Learning Systems* is the chapter that prices it: **data selection is the only lever that shrinks the numerator**.

Everything in the series so far has been denominator work. The training-time law says T = O/(R_peak times eta), and every optimization of the last three chapters moved the bottom of that fraction: better silicon raised the peak, kernels and fusion and overlap raised eta, precision raised both. The numerator just sat there, fixed by fiat: O = 6PD, six FLOPs per parameter per token, times the number of tokens you decided to train on. This chapter is about that last phrase. The token count is a decision, it is linear in the cost of the entire run, and it is the only term of the law that selection can move. Delete data, keep the accuracy, and the run shrinks in exact proportion. There is no cheaper FLOP anywhere in the system than the one you never spend.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/), [2](/blog/deployment-is-a-physics-result/), [3](/blog/the-most-expensive-sentence-in-ml-engineering/), [4](/blog/your-dataset-is-a-build-artifact/), [5](/blog/a-neural-network-is-a-budget-before-it-is-a-program/), [6](/blog/your-architecture-is-a-cost-signature/), [7](/blog/the-silicon-waits-on-python/), and [8](/blog/the-iron-law-run-backwards/). This is chapter 9, data selection, the lever that moves the operation count itself.

## The wall the numerator hides behind

Before pricing selection, the chapter establishes why the corpus is already compromised: the supply of unique tokens is smaller than the appetite. GPT-2 XL trained on WebText, about 40 gigabytes of text, roughly 10 billion unique tokens. The Chinchilla-fitted balance between model size and data wants about 20 unique tokens per parameter, which for a 1.5-billion-parameter model is 30 billion unique tokens. Three times the supply. The original run covered the gap the way everyone covers it: by re-reading the corpus roughly seventeen times, paying full step cost for tokens the model already owned. GPT-3 sat even lower, at about 1.7 unique tokens per parameter. This is the data-starved regime, and the chapter is blunt about the correct responses: more unique tokens, or a smaller model. More epochs of the same corpus is the one response that does not work, because a repeated token is not a new token no matter how many times you pay for it.

Scale makes the waste concrete. On the eight-accelerator machine of the training chapter at 50 percent efficiency, the full 167-billion-token budget runs about 4.4 days and 590 kWh. Halving the token work halves both, and halving is not a fantasy target: it is roughly what a competent deduplication pass buys on a web-crawled corpus, because web text is saturated with near-duplicates, and near-duplicates are the purest case of paying full price for zero marginal signal.

## Value needs a unit price

To delete the right tokens you have to price them, and the chapter's unit of account is the one this series has been using all along: compute. The information-compute ratio is learning signal gained per unit of training compute spent, and it turns the vague question "is this example useful" into the decidable question "is this example worth the FLOPs it will burn". Two properties matter. First, ICR decays as the corpus grows: under the chapter's illustrative model the marginal ratio falls with the inverse of data size, so doubling the dataset halves what the next FLOP learns. Second, the ratio is measurable, and the measurements are encouraging. On ImageNet, a half-size coreset gained 4.5 accuracy points in one epoch against full data's 5.0: slightly less gain at exactly half the compute, which works out to 1.8 times the information-compute ratio. You lose a little absolute learning and roughly double the efficiency of the learning you do. At fixed compute budget, which is the budget that actually constrains, the coreset wins.

The catch is that the aggregate measurement can lie by omission. Dropping 640,000 ImageNet images can hold top-line accuracy while quietly deleting a rare class, skewing the distribution away from production, or concentrating the mislabeled examples in what survives. So validation is its own step, with its own metrics: per-class and per-slice floors the retained set must satisfy, compression ratios validated separately from quality. Selection that optimizes the aggregate while violating the floors is not compression. It is a smaller, worse dataset wearing a compression claim, which is exactly the build-artifact discipline of chapter 4 applied to the act of deletion.

## The inequality that decides

Selection itself costs compute: scoring, hashing, re-reads. So the chapter writes the one law the whole discipline lives under, the selection inequality: selection time plus subset training time must come in under full training time, at matched quality and coverage. Everything else is commentary.

The commentary is where the engineering lives, because the inequality has a non-obvious fulcrum. The intuition says the retained fraction decides: prune harder, save more. The arithmetic says the scorer decides. The chapter's worked example: a 128,117-image coreset, ten percent of ImageNet, for ResNet-50 on one H100. The expensive option scores every candidate with a forward pass, which costs about a third of a full epoch, once. A light proxy scorer costs less still. Meanwhile subset training shrinks every epoch of the hundred-epoch run. The one-time cost is a fraction of one epoch; the savings repeat a hundred times. The inequality clears by a wide margin, and it clears because the cost is paid once while the savings are per-epoch. A too-fancy scorer can flip the sign, which is why a cheap proxy often beats an accurate one: the scorer's job is not to be right, it is to be cheap enough that being approximately right is worth it.

And amortization is the multiplier that turns a marginal call into a rout. The one-time curation bill should be divided across every training run that reuses the pipeline, and the chapter's worked dedup pipeline shows what division does: the same fixed cost loses 82 percent ROI on its first run and returns plus 809 percent by the fiftieth. Nothing about the pipeline changed. The bill is fixed, the savings are per-run, and the ROI is arithmetic about how many times you intend to train. Which means the real question selection asks is not "is my data worth pruning" but "how many runs will share this corpus" — a question about your research program, not your dataset.

> [SelectionInequalityDemo component] An interactive selection-economics explorer for the every-token-costs-the-same essay. The selection inequality, T_select plus subset training time versus full training time, drawn as cumulative-compute curves across a fifty-run campaign: the train-on-everything line climbs straight from zero while the select-then-train line starts at the pipeline one-time cost and climbs at the retained fraction slope, crossing at the break-even run marked in red. The reader sets retained data from 10 to 100 percent and the pipeline one-time cost in epoch-equivalents, and the demo reports saving per run, break-even run, and ROI on the first and fiftieth runs. Defaults reproduce the book dedup anchors exactly: at fifty percent retained and a cost five and a half times the per-run saving, ROI is minus 82 percent on the first run and plus 809 percent by the fiftieth — the amortization rule made visible. The rendered post has the live version.

## The catch

So: delete data, keep the accuracy, and the numerator shrinks. What is the catch? The chapter is honest, and the catch has three teeth.

The first is that scoring is inference-shaped work in the data path, and it must be engineered like anything else: a scorer pass over a hundred-million-example corpus is itself a small training-scale job, and if it becomes the bottleneck the optimization has merely moved the wait. The second is coverage, the validation step above, which is not optional and not free. The third is subtler and the most important: selection is a bet that the value ranking is stable. A coreset scored against one model family encodes that family's blind spots. Mixup, augmentation, and domain shift all reprice the examples. The curriculum that helps one architecture can mislead the next, and the foundation-model break-even is real: below some scale of downstream reuse, the elaborate pipeline loses to just training on everything. The honest summary is the chapter's own: selection is not a cleaning step you do once to the data. It is an engineering discipline you apply to the numerator, with the same measure-validate-amortize rigor as everything else in this series, because every token costs the same and almost none of them are worth it.

Next time: chapter 10, model compression, where the model itself becomes the thing that has to fit — and the budget it has to fit is written in the deployment physics of chapter 2.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The data-wall arithmetic, the coreset measurements, the worked scorer economics, and the ROI amortization numbers are the book's. Any errors in the retelling are mine.*

*Reading further: the [Chinchilla paper](https://arxiv.org/abs/2203.15556) for the compute-optimal token balance the wall is measured against; [Dedupifying training data](https://arxiv.org/abs/2104.09618) for the near-duplicate economics at web scale; the book's chapter 9 for the full treatment of curriculum learning, active learning, and the unlabeled-data levers this essay compressed.*
