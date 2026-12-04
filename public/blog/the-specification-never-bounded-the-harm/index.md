---
title: The specification never bounded the harm
date: '2026-12-01T00:00:00.000Z'
author: Ben Ebsworth
description: >-
  A credit model approves 90% of qualified majority applicants and 60% of
  equally qualified minority applicants. Aggregate accuracy is healthy, every
  dashboard is green — and the system did not fail, because the specification
  never bounded the harm. Optimization succeeds while the specification fails.
labels: 'machine-learning,mlsys'
draft: false
release: true
heroImage: /blog/the-specification-never-bounded-the-harm/hero.webp
takeaways:
  - >-
    A system can satisfy every stated objective and still cause harm, because
    the objectives never bounded the harm: the credit service's optimization
    succeeds exactly as specified while equally qualified applicants are
    approved at 90% versus 60% — the silent failure here is social, not
    statistical, and no drift detector pages on it.
  - >-
    Fairness criteria measure different errors and they conflict: demographic
    parity compares selection rates, equalized odds compares error rates,
    calibration compares score meaning — a model can be calibrated across groups
    while violating equalized odds, so choosing the criterion is a policy
    decision engineering must surface, not silently make.
  - >-
    Subgroup evaluation is an engineering budget, not an aspiration: a
    1%-of-users subgroup needs 10,000 evaluation samples for a 1-point error
    bound, and random sampling expects a million to yield them — stratified
    recruitment is a 100x cost difference, priced before launch, not after.
  - >-
    In operation fairness is a stability property, not a launch property: the
    model's decisions shape who enters the next training set, so a disparity the
    feedback loop amplifies drifts like any other signal — and compression
    inherits the obligation, because a compressed model can hold aggregate
    accuracy while shifting error onto protected slices.
markdown_url: /blog/the-specification-never-bounded-the-harm/
canonical_url: 'https://benebsworth.com/blog/the-specification-never-bounded-the-harm/'
---
## Key takeaways

- A system can satisfy every stated objective and still cause harm, because the objectives never bounded the harm: the credit service's optimization succeeds exactly as specified while equally qualified applicants are approved at 90% versus 60% — the silent failure here is social, not statistical, and no drift detector pages on it.
- Fairness criteria measure different errors and they conflict: demographic parity compares selection rates, equalized odds compares error rates, calibration compares score meaning — a model can be calibrated across groups while violating equalized odds, so choosing the criterion is a policy decision engineering must surface, not silently make.
- Subgroup evaluation is an engineering budget, not an aspiration: a 1%-of-users subgroup needs 10,000 evaluation samples for a 1-point error bound, and random sampling expects a million to yield them — stratified recruitment is a 100x cost difference, priced before launch, not after.
- In operation fairness is a stability property, not a launch property: the model's decisions shape who enters the next training set, so a disparity the feedback loop amplifies drifts like any other signal — and compression inherits the obligation, because a compressed model can hold aggregate accuracy while shifting error onto protected slices.

A credit model approves 90 percent of qualified majority applicants and 60 percent of equally qualified minority applicants. Its aggregate accuracy is healthy. Every dashboard is green — latency, uptime, drift detectors all silent. Did the system fail? Chapter 15 of *Machine Learning Systems* gives the uncomfortable answer: no — and that is precisely the problem. The system did exactly what it was told. The optimization succeeded while the specification failed, because the specification never bounded the harm. Nothing in the objective function mentions equally qualified applicants, so nothing in the system notices when they are treated unequally. The silent failure this time is not statistical, like chapter 1's, and not operational, like chapter 14's dying recommender. It is social — and none of the instruments built across this series can hear it, because they were all pointed at the machine.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This essay is part of a series where I work through *[Machine Learning Systems](https://mlsysbook.ai)* (Vijay Janapa Reddi, Harvard CS249r, CC-BY-NC-SA), one idea per chapter. The series so far: chapters [1](/blog/ml-systems-fail-silently/) through [14](/blog/the-machine-is-not-the-model/) — most recently [the machine is not the model](/blog/the-machine-is-not-the-model/) (ML operations). This is chapter 15, responsible engineering, where the constraints stop being economic.

## Undeclared slices cannot be tested

The chapter's most concrete contribution is a reframing of representation from aspiration to budget. Suppose the specification does its job — declares a protected subgroup comprising 1 percent of users, and requires the system to work for them within one percentage point of error at 95 percent confidence. That requirement is testable, and its test has a price: statistics says the subgroup needs about ten thousand evaluation samples. Now the trap: a random draw of production data expects a **million** evaluation items to yield those ten thousand. Stratified recruitment needs only the ten thousand — a hundred-fold difference in evaluation cost, and the choice between them is made before launch, not after, because the stratified set takes time to assemble. The lesson generalizes into what the chapter calls duties per stage: fairness begins at specification, with protected slices, error budgets, and evidence requirements declared while the model does not yet exist. Undeclared slices cannot be tested. Unbudgeted representation cannot be afforded. A team that discovers its subgroup evaluation gap after launch has not found a bug — it has found the price of skipping the first duty.

## The criteria measure different errors, and they conflict

Here is the section I consider the chapter's centerpiece, because it dismantles the most seductive misconception in the whole space: that fairness is a property a model either has or lacks. The standard criteria measure different things. Demographic parity asks whether selection rates match across groups — who gets approved. Equalized odds asks whether error rates match — who bears the misses. Calibration asks whether a score means the same thing everywhere — whether 0.8 means 0.8 for everyone. And the chapter walks the credit confusion matrices to the uncomfortable destination: Group A's approval rate is 55 percent, Group B's is 40 — a 0.73 ratio, below the four-fifths line that turns fifty years of employment-discrimination doctrine into a number a release gate can check. Group B's false-negative rate is about 40 percent against Group A's 10 — a glaring equalized-odds violation. And yet the scores can remain calibrated across both groups. **A model can pass calibration and fail odds at the same time**, because the criteria are not stronger and weaker versions of one fairness — they are different commitments about which errors matter, and under unequal base rates with imperfect prediction, satisfying one can violate another. Choosing the criterion is a policy decision. Engineering's job is to surface it, not silently make it — and the worst outcome, the one the opening scenario describes, is the choice made by default because nobody knew a choice existed.

> [FairnessCriteriaDemo component] An interactive fairness-criteria explorer for the the-specification-never-bounded-the-harm essay. The book credit example live: selection-rate bars for Group A fixed at 55 percent and Group B adjustable 20 to 70 percent, with the four-fifths line marked at 44 percent. Three criteria evaluated side by side — demographic parity ratio against 0.8, the equal-opportunity TPR gap fixed at 30 points (90 versus 60), and calibration passing throughout, the COMPAS shape. The teaching interaction: pushing Group B approvals until parity passes leaves the error-rate gap unmoved — the criteria measure different errors on independent axes. Default state reproduces the book exactly: ratio 0.73 fails the four-fifths line, 30-point gap fails odds, calibration passes. The rendered post has the live version.

## The proxy decorrelates under optimization

Between specification and measurement sits a subtler trap, and it deserves attention because it is the same shape as a trap this series has met before. A legal objective — *creditworthiness*, say — is not directly measurable, so the system optimizes a proxy: repayment history, income stability, whatever the data offers. The proxy correlates with the objective at specification time. Then optimization does what optimization does — chapter 5's iron law, applied to a metric — and pushes the proxy further than the correlation was ever observed to hold. The recruiting tool that learned to penalize resumes is the canonical casualty, but the deeper lesson is Goodhart pressure wearing legal clothes: any measurable proxy for a human objective is a boundary object, and the benchmark chapter's question returns one final time — measured inside what? The specification must say what the proxy is for, or the optimization will decide.

## In operation, fairness is a stability property

The operational sections close the loop — literally, because they are chapter 14's loop machinery pointed at a new signal. A fairness gap is not a launch defect you fix once: the model's decisions shape who enters the next training set, so a disparity the feedback loop amplifies drifts like any other signal, and the controls are the same kind — per-group telemetry, bounded retraining, slice-structured quality gates. Compression inherits the obligation in a way worth pausing on: chapter 10's gates were accuracy, latency, size. A compressed model can pass all three in aggregate while quietly shifting its errors onto the groups the specification protects — quantization's clipped tail is not demographically neutral. The revalidation must run on the same slices the specification declared, or the release gates are measuring the machine again. And the resource ledger completes its arc: energy and carbon enter the accounting in car-lifetimes rather than kilowatt-hours, training is one entry while serving dominates at scale, and every efficiency decision is also a responsibility decision because costs the task cannot justify are costs someone else pays.

What I take from this chapter, fifteen in, is that the series' own method is the chapter's method. Every essay so far has been the same move: name the invisible quantity, build the instrument, price the trade. Responsible engineering is not a different discipline layered on top — it is the same discipline pointed at harms, which are invisible in exactly the same way dispatch overhead and activation memory were invisible before someone built the instruments. The specification is the instrument's spec sheet. Undeclared slices cannot be tested, unbounded harms cannot be detected, and a dashboard that is green everywhere may simply not be looking — which is, in the end, the sentence this entire book has been circling since its first chapter.

Next time: chapter 16, the conclusion — where the book steps back and asks what kind of discipline this is becoming.

---

*Machine Learning Systems is published under CC-BY-NC-SA 4.0 and freely available at [mlsysbook.ai](https://mlsysbook.ai). The credit scenario, the worked matrices, the sampling arithmetic, and the criteria analysis are the book's — including the COMPAS observation, which originates with the ProPublica analysis and Northpointe's rebuttal the book cites. Any errors in the retelling are mine.*

*Reading further: the book's chapter 15 for explainability costs, governance machinery, and the environmental ledger in full; [Inherent Trade-Offs in the Fair Determination of Risk Scores](https://arxiv.org/abs/1609.05807) for the impossibility results underneath the criteria conflict.*
