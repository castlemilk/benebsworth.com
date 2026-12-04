---
title: Your dataset is a build artifact
date: '2026-11-28T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  A model regresses and git bisect finds nothing, because the change was never
  in the repository. In machine learning the dataset is source code, the
  pipeline is the compiler, and training is the build. Most teams version their
  code with git and their data with hope, and a broken data build does not fail.
  It ships.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/your-dataset-is-a-build-artifact/hero.webp
takeaways:
  - >-
    Changing a dataset changes the trained model exactly as changing source code
    changes a program. The pipeline that produces a dataset is the system's
    build, every retraining is a rebuild, and the dataset itself is the
    specification the model is compiled against.
  - >-
    A broken software build fails loudly at compile time; a broken data build
    finishes cleanly and fails in production. The defect produces valid-looking
    wrong answers, and every stage it passes adds artifacts that must be
    rebuilt.
  - >-
    The cost arithmetic is inverted: labeling a dataset costs roughly 600 to
    1,000 times one training run on it, and practitioners report spending most
    of their time on data work. The most expensive artifact in the system
    typically gets the least engineering rigor.
  - >-
    Taking data-as-code seriously means four disciplines: executable validation
    (schemas are the type system, statistical checks are the integration tests),
    immutable lineage, versioned releases, and debugging by diff instead of
    guesswork.
markdown_url: /blog/your-dataset-is-a-build-artifact/
canonical_url: 'https://benebsworth.com/blog/your-dataset-is-a-build-artifact/'
---
## Key takeaways

- Changing a dataset changes the trained model exactly as changing source code changes a program. The pipeline that produces a dataset is the system's build, every retraining is a rebuild, and the dataset itself is the specification the model is compiled against.
- A broken software build fails loudly at compile time; a broken data build finishes cleanly and fails in production. The defect produces valid-looking wrong answers, and every stage it passes adds artifacts that must be rebuilt.
- The cost arithmetic is inverted: labeling a dataset costs roughly 600 to 1,000 times one training run on it, and practitioners report spending most of their time on data work. The most expensive artifact in the system typically gets the least engineering rigor.
- Taking data-as-code seriously means four disciplines: executable validation (schemas are the type system, statistical checks are the integration tests), immutable lineage, versioned releases, and debugging by diff instead of guesswork.

The regression report lands on a Tuesday. Production accuracy is down four points on the fraud model, nobody knows why, and the first investigation is the one every engineer reaches for: what changed? The answer is unnerving. `git log` is clean for three weeks. `git bisect` finds nothing, because there is nothing to find. The model artifact is bit-identical to last month's. The serving code is unchanged. The infrastructure is the same. And yet the system is measurably worse at its job.

What changed was the data. Not the training data, nobody touched that either. The *world* changed underneath a static artifact, or a schema drifted at an upstream boundary, or a preprocessing job started reading a column one version too stale. The change that matters is real, consequential, and completely invisible to the version control system the team trusts. That is the tell. The team versions its code with git and its data with hope, and the hope is where the regression lives.

Chapter 4 of *Machine Learning Systems* opens with a reframing I have not been able to put down since reading it: **the dataset is not input. The dataset is the program.** Taking that seriously is what the chapter calls data engineering, and it turns out to mean something very specific, very concrete, and almost entirely absent from how most teams actually operate.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: [ML systems fail silently](/blog/ml-systems-fail-silently/) (chapter 1), [where a model runs is physics, not preference](/blog/deployment-is-a-physics-result/) (chapter 2), and [the most expensive sentence in ML engineering](/blog/the-most-expensive-sentence-in-ml-engineering/) (chapter 3). This is chapter 4, data engineering, and the idea that stuck: the pipeline that produces your training data deserves the same rigor as the code that consumes it, because they are the same kind of thing.

## The compile you didn't know you were running

In conventional software, programmers write logic. The reasoning lives in the source, the compiler translates it, and the artifact behaves according to what was written. Machine learning rearranges this completely. The programmer writes an optimization procedure, and the logic, the actual decision-making content of the system, is *extracted from data*. The trained model is a compressed summary of its training set. It can represent only the evidence the data contains, and it treats the labels as the definition of a correct answer.

Follow the implication literally and the vocabulary of software engineering snaps into place, except every piece lands somewhere unfamiliar. If changing the dataset changes the program, then the dataset is source code. The pipeline that collects, validates, transforms, and splits the data is the compiler. Training is the build, and every retraining is a rebuild against updated source. The validation suite is the test harness. The released dataset, versioned and immutable, is the artifact you pin in production.

This is not a metaphor. It is accounting. A model trained on last quarter's fraud corpus is a binary compiled from last quarter's source, and it is exactly as trustworthy as that implies. The bitter lesson, which opened this series in chapter 1, is the reason the dependence keeps growing: methods that learn from data at scale keep overtaking hand-encoded knowledge, so knowledge that engineers once wrote into programs must now arrive through data. The logic moved. The engineering discipline mostly did not follow it.

## The inverted cost structure

Here is the arithmetic that makes the neglect so strange. Labeling the image-classification dataset the chapter uses as its running example costs roughly **600 to 1,000 times** the price of one training run on it. Not 60% more. Closer to three orders of magnitude more, in the direction nobody expects. The training run is the cheap part. The data is the capital asset.

The time allocation rhymes. In the CrowdFlower survey the chapter cites, about 80% of practitioners name cleaning and organizing data as where their time goes; about 16% name model work. The artifact most practitioners call their main time sink has no type system, no tests, no review process, and no version control. The artifact that has all four is the one the minority name.

Imagine a software team that operated this way. The most expensive source file in the project, the one that took the most person-years to produce, the one whose contents determine what the system actually does, is edited by dozens of people simultaneously, in tools with no error checking, with no history kept, no review before merge, and no way to answer the question "what changed between last month and this month?" except memory. You would not call that team unlucky when things regress. You would call the outcome overdue.

## The build that fails by succeeding

The asymmetry at the center of the chapter is the one that makes everything else dangerous. A broken software build fails loudly. The type error is caught at compile time, the failing test turns CI red, the crash produces a stack trace with a line number. The feedback is immediate, local, and free. A broken data build **finishes cleanly and fails in production**. Every green checkmark stays green. The pipeline runs to completion, the model trains, the evaluation passes, the deployment succeeds. The system then produces valid-looking outputs that are simply, silently, wrong.

The chapter walks through three failure shapes, and what strikes me is how ordinary they are. A ZIP-code column gets retyped as float somewhere upstream: well-formed data, cleanly parsed, semantically mangled. A microphone revision ships in new devices: the audio is valid audio, the acoustic distribution is nothing the training set contains. A fraud corpus ages six months out of date: the schema is perfect, the labels are perfect, the world has moved. In each case the defect enters early, every downstream stage trusts it and converts it into new derived state, and the failure surfaces at deployment wearing no costume at all, because everything still looks like success.

Sambasivan and colleagues gave this shape its name in the data-cascades paper, and the essential word is silence. A crash raises an alarm. A data-induced model error raises nothing. Detection distance, the number of stages between where the defect enters and where anyone notices, is the multiplier on the repair bill, because every stage the defect passes adds artifacts that must be rebuilt: the transformed features, the splits, the releases, the trained models, the validation evidence, all of it now downstream of a corrupted source.

> [DataBuildDemo component] An interactive data-build pipeline for the dataset-as-build-artifact essay. The reader injects one of three defect shapes (a ZIP column retyped as float, a new microphone revision, a fraud corpus six months stale) and chooses a validation level: none, schema only, or schema plus statistical. A packet animates through the pipeline stages (sources, ingest, transform, split and release, train, deploy); schema and statistical gates stop what they can, and whatever passes reaches deployment with every checkmark green while the accuracy readout silently sags, the silence made visible. The rebuild-cost readout prices detection distance in engineer-days: zero when caught at ingestion, 33 when the defect reaches production, because every downstream artifact hardened around a corrupted source. The rendered post has the live version.

## What the rigor actually looks like

If the dataset is a build, then the disciplines are not optional process. They are the difference between a system that can be debugged and one that can only be endured. The chapter itemizes four, and each one maps to something software engineering already knows how to do.

**Executable validation is the type system plus the test suite.** Synchronous schema validation runs at the ingestion boundary, checking type, range, and presence as each record enters: the compile-time type error, caught where it happens. But schemas only prove the data is well-formed. The microphone revision passes schema validation cleanly, because the failure is statistical, not structural. So asynchronous statistical checks run off the hot path over windows of accepted data, comparing distributions against the training baseline. Those are the integration tests. You need both, for the same reason you need both in software: types catch malformed input, tests catch wrong behavior of well-formed input.

**Immutable lineage is version control.** A dataset release is a frozen, versioned record: which sources, which split assignment, which label rubric version, which feature configuration. Nothing is edited in place, ever, for the same reason you do not edit deployed binaries in place. When the keyword-spotting system the chapter follows assigns splits by hashing the speaker key, so the same speaker never appears in both train and test, that is not a convenience. It is a test-design decision recorded in the artifact, the kind of decision that is invisible until the day it is the only thing standing between you and a nonsense evaluation.

**Debugging by diff is bisect.** With lineage in place, a production regression stops being a mystery and becomes a comparison: which inputs changed between release *n* and release *n+1*? The question has an answer. Without lineage the question is not even well-formed, and the Tuesday-morning investigation from the opening of this essay is what you get instead: a week of guesswork, a postmortem that says "data issue," and no structural change.

**Labels are the specification, so spec quality is measured.** This one has no clean software analog, and it is the deepest cut of the four. The model learns the labels' mistakes as confidently as their truths. A labeling error is not noise in the training data; it is a change to the definition of correct, compiled silently into the artifact. So the chapter treats label quality as a measurable quantity: Cohen's kappa discounts the agreement two annotators would reach by chance, gold-standard probes catch careless work, predictive entropy flags examples where the supervision contradicts itself. The spec, like any spec, is reviewed.

And then there is the failure mode that hides inside the tooling itself. Fit a scaler or a vocabulary on the full dataset *before* splitting, and test-set statistics leak into training features. Every validation score the system ever reports is inflated, and no schema check or distribution comparison will ever catch it, because the contamination is in the methodology, not the data. It is the data-build equivalent of linking the test suite against the answer key. The rule is absolute: fit transforms on the training split only, persist the fitted state with the model, replay it identically at serving.

## The paragraph I keep returning to

Software engineering spent fifty years learning that artifacts you cannot inspect, reproduce, and diff will eventually hurt you, and the learning was expensive enough that the industry built its entire tooling culture around it. Machine learning moved the program's logic into the data and then, mostly, kept operating as if the data were plumbing. The chapter's quiet claim is that the migration of knowledge from code into data is not reversible, so the migration of *discipline* is not optional. Datasheets that document provenance and consent. Releases that cannot be mutated. Validation that executes rather than assumes. Lineage that turns a regression into a diff.

None of this is exotic. That is almost the point. Every piece of it exists, mature and boring, one profession over. The dataset does not have to be a pile of files with a README that lies. It can be a build: reproducible, inspectable, versioned, and debuggable. The teams that figure this out stop having regressions nobody can explain. The teams that don't keep having Tuesdays.

Next time: chapter 5 goes inside the model itself, neural computation, where the same pattern repeats one level down. The budget you fail to write down before the program you write turns out to govern what the program can even be.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The cost anchors, failure shapes, and validation taxonomy are the book's; the data-cascades framing is Sambasivan et al., ["Everyone Wants to Do the Model Work, Not the Data Work"](https://research.google/pubs/everyone-wants-to-do-the-model-work-not-the-data-work-data-cascades-in-high-stakes-ai/) (2021). Any errors in the retelling are mine.*

*Reading further: the data-cascades paper for the field evidence on how these failures actually propagate; Gebru et al., [Datasheets for Datasets](https://arxiv.org/abs/1803.09010) for the documentation discipline; the book's own chapter 4 for the full two-contract treatment, including the throughput bound this essay deliberately left for another day.*
