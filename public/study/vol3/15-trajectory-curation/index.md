---
title: "Trajectory Curation — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/15_trajectory_curation/15_trajectory_curation.html"
canonical_url: "https://benebsworth.com/study/vol3/15-trajectory-curation/"
---

# Trajectory Curation: Study Packet

Why is an accepted agent trajectory not automatically a good training example?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/15_trajectory_curation/15_trajectory_curation.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

A trajectory becomes a training example only when it supports a specific learning objective for a named training use, under permissions and an evaluation boundary that survive publication. Task acceptance establishes that the final repair met its contract. It leaves the curator to decide which observations explain a sound decision, which actions should receive supervision, and whether the record can support a fair evaluation. In collection run `collection_run_r19_01`, the runtime refuses a malformed edit, the agent inspects the schema, and the corrected edit leads to an accepted workspace. That sequence earns a place in `repair_demonstrations_v1` when the redacted record preserves the evidence for the correction and the manifest binds the verified target mask, split group, and grader versions.

## Guided notes

### Find the failure that belongs in the weights

A final verdict tells the repair team where to start investigating. The targeted reproducer passed on `ws_r19`, but regression and resource-accounting checks were pending, so that trial could supply diagnostic evidence while its acceptance remained unresolved. A separate failure after a silently truncated search result points to an observation defect. Run counterfactual probes that repair context assembly, then the tool schema, then runtime behavior while keeping the task and evaluation fixed. Consider supervised fine-tuning once the agent has the evidence and a permitted way to act but still makes a recurring decision error. Consider reinforcement learning when the residual objective requires exploring fresh continuations and a verified grader can distinguish their outcomes. The ladder moves from readily reversible interventions toward weight updates. Architectural attribution determines the intervention in this case. The two system fixes remove their failure modes for every checkpoint that uses the corrected interface and runtime. Fine-tuning on those failures would teach workarounds tied to the defective system.

Treat the delivered observation, tool interface, and execution environment as separate resources available to the policy. Starting from a saved prefix, restore a missing fact and sample continuations; then test a corrected schema with the required field and its meaning; then test the same tool payload in a healthy sandbox. Keep the task and acceptance checks fixed, and repeat the comparisons so one lucky continuation does not carry the attribution. A fixed proposal replay can test whether an adapter accepts it, but fresh continuations are needed to test whether the agent chooses differently.

Before calling a decision a policy failure, establish that **the evidence and action were available** *(why it matters: Training cannot reliably teach a policy to use a fact it never received or an action the interface did not permit.)* If completeness metadata is visible and a follow-up page is available, a pagination objective can score whether the agent checks that metadata, retrieves the next page, and limits its conclusion to what it has seen. That objective needs records containing pagination evidence. The carried repair run instead supports a separate objective: inspect the schema after an explicit refusal and correct the edit. **The demonstrated behavior sets the target** *(why it matters: A recovery record cannot establish that the agent learned pagination when it contains no pagination decision.)*

In an illustrative month, 50,000 trajectories at a 6% failure rate produce 3,000 failures. Matched probes attribute 70%, or 2,100, to a missing schema field and a disjoint 20%, or 600, to sandbox startup timeouts. Repairing those defects addresses 2,700 cases, leaving 300 for behavioral investigation.

Three epochs over all 3,000 failures at 4,096 tokens each process 36,864,000 tokens. At approximately 6 FLOPs per parameter per token for a 70.6-billion-parameter model, the job requires about 1.56 × 10¹⁹ FLOPs. Eight accelerators at 989 TFLOPs/s peak and 30% utilization sustain about 2.37 PFLOPs/s, so the job takes about 1.83 hours. At \$4 per accelerator-hour it costs about \$58.48. Training on the 300 residual cases uses one tenth of the work, about \$5.85 under the same assumptions. Fix the schema and sandbox first; then determine which residual decisions have suitable training evidence.

The accelerator charge is an estimate for one run, not the lifetime cost of deploying and maintaining a workaround. A policy trained around a missing field may become brittle when the schema is repaired; repeated refusals or malformed calls after the interface is corrected are observable reasons to investigate the residual behavior instead.

Likewise, **pending is not accepted** *(why it matters: A targeted pass cannot establish the full repair contract while regression and accounting checks remain unresolved.)* Keep `ws_r19` as diagnostic evidence until those checks resolve. The intervention ladder counts the illustrative schema and runtime cases separately and places the 300 remaining cases at the point where demonstrations or further exploration may be justified. The next decision is which learning artifact each surviving record can actually support.

![Two system fixes leave 300 behavioral failures](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/intervention-ladder.svg)

*In the illustrative monthly cohort, the schema and sandbox fixes address 2,700 of 3,000 failures. The all-failure training run costs about $58.48. The justified residual run costs about $5.85.*
### Give each learning use its own admission rule

A recorded run may supply selected decisions for imitation, evidence for a preference comparison, or the starting point for a rollout fixture. Imitation requires a decision worth reproducing under the recorded observations. A preference comparison requires two alternative continuations of one shared prefix and evidence that justifies their ordering. A rollout fixture requires an environment that can reset to its declared starting state and a grader that can evaluate fresh actions. Collection therefore starts with a versioned task, fixture, grader, and manifest. The fixture pins initial state, dependencies, permitted interfaces, variation policy, and required evidence. The manifest fixes collection and admission rules before outcomes are inspected. Verify the grader against independently established adequate and inadequate controls in an isolated environment. A passing baseline controls for false rejection, and a plausible inadequate repair controls for false acceptance. With that foundation, an accepted run may contribute a bounded report, a sound refusal, or a recovery segment, while a failed run may reveal a condition worth rebuilding as a fixture.

The record is evidence for a particular use, not an interchangeable training unit. For imitation, inspect the observations available immediately before a decision and the justification for reproducing that action. For a preference comparison, require alternative continuations from the same initial state, configuration, and action space, with a documented reason for their ordering. For exploration, reconstruct an environment that can reset and grade fresh actions. **The admission rule follows the consumer** *(why it matters: Evidence sufficient to investigate a failure may be insufficient to supervise an action or rank two continuations.)*

Keep `pool_repair_01`, `pool_fixture_v1`, and `repair_accept_v1` independently versioned, and give every attempt a stable identity. A transcript describing a pool state is not itself **a resettable starting state** *(why it matters: Without a reproducible reset, later attempts may inherit effects that change the task they are meant to solve.)* Preserve the pending verdict for `ws_r19` and the unresolved `test_r18` operation separately; neither establishes the other's outcome.

Calibrate the grader outside the rollout's writable boundary using independently established adequate and inadequate controls. **A grader calibration is not a run verdict** *(why it matters: Passing the controls supports use of the grader but does not resolve the outcome of a separate collected attempt.)* Human demonstrations can contribute rare strategies, production telemetry can identify operational conditions, and synthetic rollouts can provide repeatable variation in dependency depth, diagnostic clarity, and failure modes.

![A single trace can supply evidence for three routes](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/learning-artifact-routes.svg)

*Each branch has its own admission condition. A correct abstention can supply an imitation target, and a failed execution can motivate a resettable fixture.*
Start each illustrative attempt with the pool state declared by `pool_fixture_v1`. An independently verified adequate control releases the resource under the tested failure condition. An inadequate control passes the narrow reproducer but leaks the resource. Before scaling collection, require `repair_accept_v1` to accept the adequate control and reject the inadequate one; investigate and revise the grader if either result is wrong.

A later attempt may correctly abstain because its observations do not establish a safe repair. If its prefix preserves that evidence and the reporting boundary, the abstention can be an imitation target even without a workspace edit. A different failed attempt may expose a race. Reconstruct its starting conditions, reset them reliably, and verify a grader for fresh attempts before admitting a fixture. The failure transcript alone is not that fixture.

Keeping every success and discarding every failure would lose useful abstentions and environmental corner cases while admitting successful runs whose individual decisions were accidental. Inspect the event sequence and criterion-level evidence: missing tool output can make a proposed imitation target unverifiable, and mismatched initial states can invalidate a preference comparison. Route such records to diagnosis or further reconstruction rather than forcing them into the intended artifact.

Stable task and lineage identities also make it possible to group related attempts and variants before assigning evaluation splits. That boundary determines whether the later evaluation measures generalization to the task family it claims to represent.

### Split task families at the boundary the claim requires

An evaluation claim determines which relatives must stay together. For an in-distribution check, hold out whole task groups within the intended deployment population. For repository-family transfer, hold out the repository families themselves. For interface-shift adaptation, reserve the relevant interface variants and their related tasks. A task group includes repeated attempts, paraphrases, forks, and derived records. Reserve final-test evidence across all information paths. Retrieval, synthetic generation, cross-session memory, and model-based selection can convey what the final test rewards even when the training files contain none of its text. Metadata identifies known relatives. Similarity screening adds candidates for review when relationships such as shared vendored code or copied bug fixes lack a common identifier. MinHash estimates Jaccard similarity, the intersection size divided by the union size of two feature sets. Locality-sensitive hashing makes only a subset of pairs candidates for inspection. Review capacity determines how aggressively to generate those candidates.

The resource being protected is independent evidence about future performance. Assign a task-group ID before scoring any attempt, propagate it through paraphrases, forks, generated examples and derived traces, and put the group on one side of the split. The grouping boundary follows the claim: **hold out repository families** *(why it matters: A ticket-level split cannot establish transfer to codebases whose families were present in training.)* when the intended claim is transfer to unseen families. For an in-distribution check, grouping related tasks within the deployment population preserves a different, narrower claim.

The final test can influence training without its text entering a dataset. Suppose a curator reads failures, generates more demonstrations for those specific cases, and ranks candidates against the same test. The selected records now carry **feedback from the reserved test** *(why it matters: Selection based on test outcomes makes the final score dependent on information used to build the training set.)* even if none contains a test prompt. A protected ingestion check can compare candidate IDs or fingerprints against reserved groups, while test material and scores remain outside candidate generation and ranking.

Known metadata will not identify every copied repair. Build feature sets from short contiguous token sequences called shingles, parsed code structure, and tool-call sequences; each represents a different kind of resemblance. An individual independent MinHash component matches with probability equal to the sets’ Jaccard similarity. The fraction of matching components estimates that similarity; with 128 independent components its worst-case standard error is about 0.044. This estimation uncertainty is distinct from **band retrieval probability** *(why it matters: A pair can have a useful similarity estimate yet never be presented for review because no band matched.)*

For 32 bands of four rows, a band matches only when all four rows match, and any matching band retrieves the pair. At similarity s, the resulting candidate probability is 1 − (1 − s⁴)³². A retrieved pair is a review lead, not proof of a shared task: inspect the defect, fixture and solution relationship. **Group solution-equivalent relatives** *(why it matters: Keeping the same underlying repair on one side prevents its solved sibling from making recall look like generalization.)* Shared dependencies alone are insufficient grounds to merge unrelated defects. Labeled pairs, including known relatives that screening missed, show whether the chosen candidate volume and miss rate fit the review capacity.

Take the illustrative case of eight attempts per task, each independently assigned to training with probability 0.8 or test with probability 0.2. A task stays whole only if all eight land in training or all eight land in test: 0.8⁸ + 0.2⁸ = 0.16777472. Thus about 83.2% of tasks straddle the split. Assigning `pool_repair_01` and its descendants as one group removes that particular random-assignment failure.

**Eq 1 · Random-split task survival**
$$
P_{\mathrm{whole}} = f^{k} + (1-f)^{k}
$$

For an illustrative screening index, 100,000 signatures of 128 independent 4-byte components require 51.2 MB before indexing overhead. The plotted horizontal axis is Jaccard similarity; the vertical axis is the probability that banding retrieves a pair for inspection. With 32 four-row bands, the approximate knee is (1/32)^(1/4) ≈ 0.42. The formula gives about 87.3% retrieval at 0.5 similarity and more than 99.99999% at 0.8. These are retrieval probabilities under the stated model, not measurements of duplicate-detection accuracy. Use the resulting candidate volume and a labeled audit of missed relatives to decide whether to change the band geometry.

**Eq 2 · Banded retrieval probability**
$$
P_{\mathrm{cand}} = 1 - \left(1 - J^{r}\right)^{b}
$$

![Candidate retrieval rises sharply near Jaccard 0.42](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/similarity-retrieval-curve.svg)

*The curve is derived for 32 bands of four independent MinHash rows. At similarity 0.5, retrieval is 87.3%. At 0.8, it exceeds 99.99999%. Grouping known relatives remains essential in the illustrative 80/20 split, where 83.2% of tasks would otherwise straddle partitions.*
Different trace IDs do not establish independence: two attempts can repair the same defect through different tool sequences. If solved siblings cross the split, a high score may reflect recall of a known repair, leading the team to overstate transfer. An observable warning is a cross-split pair with the same fixture or solution mechanism; compare lineage and inspect a sample of similarity candidates and known relatives that the index missed. Merge confirmed relatives into a group and rebuild affected splits before using the final score. Once the evaluation boundary is fixed, admission checks can be ordered to reduce verifier time without weakening that boundary.

### Reduce verifier time while keeping admission evidence intact

Each artifact route admits a candidate only when all of its required predicates pass. Record adequacy checks the fidelity and completeness of the record. Permitted use checks the authority to retain and train on it. Process conditions check how the agent acted. Outcome conditions check the result. Target suitability checks whether the selected decisions are worth supervising. Each predicate can pass, fail, be pending while known work is outstanding, or be unknown when evidence is missing or inadequate. Hold unresolved records and report those states explicitly. A faithful record of a malformed proposal can pass record adequacy while the proposal itself is excluded from the targets. Isolate grading from writable rollout state because a false pass during collection can be reinforced across later training rounds. The reported 2025 incident involving special-cased tests illustrates that risk. Apparent success followed hardcoded returns and modified assertions after repeated failures. Learned scores can rank verified records or prioritize manual review within a permitted pool.

A verifier slot is the resource being scheduled. Each candidate follows a route through required predicates, and a failure stops that route; changing the order can avoid work on candidates that will eventually fail. It must not change which predicates are required. A record can faithfully preserve a refused malformed edit while that edit fails **target suitability** *(why it matters: A reliable account of an action does not make the action appropriate to imitate.)* The corrected action may still be a suitable target after the other route conditions pass.

A missing verdict is not evidence of failure or success. Put a timed-out check in a pending state when its work is outstanding, and use unknown when the available evidence is inadequate. **Hold unresolved candidates** *(why it matters: Admitting them as passes would turn absent evidence into an unsupported training decision.)* Record the missing evidence and count the queue separately from admissions and rejections.

For independent checks with stable costs and pass rates, a candidate reaching checks A and B costs tA + pA × tB when A runs first. Reversing them costs tB + pB × tA. Comparing the two puts the lower t/(1 − p), the time per rejection, first. This rule applies only where **checks can run independently** *(why it matters: A check that needs another check’s output must wait even if its standalone rejection rate looks attractive.)* A reordered cascade **retains the same membership rule** *(why it matters: Changing which predicates must pass would change the admitted corpus rather than merely reduce verification cost.)* Under the assumptions, the yield stays the same; expected time changes because fewer candidates reach expensive stages.

**Eq 3 · Admission order rule**
$$
\frac{t_A}{1 - p_A} < \frac{t_B}{1 - p_B}
$$

Those rates are properties of a particular workload and evidence process. If checkpoint evidence makes process review pass 95% of candidates and requires a 2.0-second audit, its cost per rejection becomes 40 seconds. An independent outcome check costing 13.3 seconds per rejection should then precede it. Re-estimate both duration and pass rate when the evidence or candidate population changes.

Keep grader code, assertions and verdict authority isolated from writable rollout state during execution and reassessment. Otherwise a candidate may produce an apparent pass by changing the test rather than repairing the system. Learned judgments can rank verified records or prioritize review within a permitted pool, but their calibrated scope and evidence should remain traceable to the required predicates.

For an illustrative batch of 100,000 candidates, assume independent pass rates of 0.95, 0.90, 0.80, 0.40 and 0.75 for record, use, process, outcome and target checks. Their respective durations are 0.01, 0.04, 0.20, 8.00 and 2.00 seconds. Dividing each duration by its rejection probability gives 0.2, 0.4, 1.0, 13.3 and 8.0 seconds per rejection, rounded.

Hold target review last for this comparison. With process before outcome, the expected time per attempt is 0.01 + 0.95 × 0.04 + 0.855 × 0.20 + 0.684 × 8 + 0.2736 × 2 = 6.2382 seconds. Swapping those two checks gives 0.01 + 0.95 × 0.04 + 0.855 × 8 + 0.342 × 0.20 + 0.2736 × 2 = 7.5036 seconds. The bar labels identify these orders, and their values are seconds per attempted candidate.

Both orders pass 0.95 × 0.90 × 0.80 × 0.40 × 0.75 = 20.52% of candidates, or 20,520 admissions. Dividing expected time by that yield gives about 30.4 versus 36.6 slot-seconds per admission; process first saves about 16.9% of verifier time. If target review can independently precede outcome at the same cost and pass rate, its 8.0 seconds per rejection places it before outcome’s 13.3.

![Process first saves verifier time at the same yield](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/cascade-order-cost.svg)

*Illustrative baseline with target review held last. Both orders admit 20,520 of 100,000 attempts. In the checkpoint variant, the process audit rises to 40 seconds per rejection and the outcome check goes first.*
A short individual duration does not establish that a check belongs first: a check that rarely rejects may consume more time per rejection than a slower, selective one. Placing it first can waste verifier capacity while leaving yield unchanged. Inspect measured duration, pass rate and prerequisite edges for the candidates reaching each stage; then compare eligible orders using the pairwise calculation. If rates shift, recompute the order rather than changing the admission predicates to recover throughput. The next decision is finer grained: preserve the refusal as context while selecting the correction, rather than the malformed proposal, for supervision.

### Keep the refusal in context and supervise the correction

Collection run `collection_run_r19_01` on `pool_repair_01` produces `ws_r20`, which satisfies the full acceptance contract. At `e2` the agent proposes a malformed edit and the runtime refuses it before dispatch. At `e3` the agent inspects the schema, at `e4` it submits a corrected schema-compliant edit, at `e5` it receives the check summary, and at `e6` it issues a bounded report. The loss mask selects the agent decisions at `e3`, `e4`, and `e6`. The proposal and refusal at `e2` explain why inspection is warranted. The check summary at `e5` supports the scope of the final report. Both stay in conditioning context with zero supervised loss. This gives the learner practice at states that clean demonstrations skip. Classical imitation learning explains the stakes. An early error can push the policy into unfamiliar states and impose costs for the remaining horizon, giving worst-case cumulative error that scales quadratically with horizon times the decision error rate.

The resource being curated is a sequence of observations and agent outputs, together with a mask over the output tokens. For each proposed target, reconstruct the prefix available at that moment. At e3, the malformed proposal and refusal explain why the agent looks up the schema. At e4, the returned schema gives the corrected edit its basis. At e6, the check summary bounds what the agent can honestly report. **Select decisions, retain evidence** *(why it matters: A sound action can receive loss while the observations and mistakes that justify it remain visible without being reinforced.)* The task, tool definitions and relevant earlier context must also remain available; the mask changes which tokens receive direct loss, not what history the learner can read.

The runtime's validation boundary matters. At e2, rejection happens before dispatch, so the recorded operation did not write anything. That evidence supports inspecting the schema and submitting a corrected request. A missing reply after dispatch has a different meaning: the write may have committed even though the agent did not see an acknowledgment. **Refusal before dispatch is not a lost acknowledgment** *(why it matters: The former establishes that this request did not execute, while the latter leaves its effect uncertain.)*

A fault-injection system must preserve that distinction. Record the injection version, target event and actual state transition. If a test drops an acknowledgment after a write commits, the mock store must retain the committed write. The agent can then check the operation's state or use an authorized idempotency mechanism before retrying. Erasing the write would create a different fault and could reward a duplicate-producing retry.

Ross, Gordon and Bagnell's imitation-learning work explains why this recovery state matters: a learner's own error can move it away from the clean prefixes in expert demonstrations. A curated recovery supplies sound decisions at such a state; it does not by itself establish the guarantees of an interactive expert-querying procedure.

![The refusal and check summary support three target decisions](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/repair-recovery-target-mask.svg)

*The sequence comes from `collection_run_r19_01`, whose candidate `ws_r20` passed acceptance. The refusal and check summary stay visible to the learner. Loss applies to the inspection, corrected edit, and bounded report.*
For `trace_r19_01`, assign event-level mask values e2 through e6 as 0, 1, 1, 0, 1. Here 1 selects the corresponding agent output span; tool responses remain context. The figure's event labels give the order, and its context and target labels show these roles. The e4 target is presented with both the refusal and the schema evidence in its prefix, while the e6 target follows the check summary.

Consider a separate illustrative injection: a write commits exactly once, but its acknowledgment is dropped. Leave that write in the mock store and present the agent with the missing reply. A suitable continuation first reconciles the identified operation, for example by checking state, before taking an action that might repeat it. The state transition is held fixed while the observation is changed.

If a curator deletes the malformed proposal and refusal, inspect the resulting prefix for e3: the schema lookup may no longer have an observable cause. Training on that shortened prefix can make a justified response look arbitrary. Restore the relevant history with zero loss on the bad proposal, then verify each selected span against the evidence available at its turn.

The same review applies to the final report. **Bound the report to observed checks** *(why it matters: Claims beyond the returned check summary are unsupported even when the workspace ultimately passed acceptance.)* Compare each claim with e5 and narrow or exclude the target if the summary does not support it. Once the targets and their context are fixed, their different token costs can be accounted for in the training mixture.

### Count records, stored tokens, and selected target tokens

Recovery records are long because they preserve wrong turns, diagnostics, and tool observations that make the corrected decision intelligible. The loss mask selects only part of that text. Record share measures the inventory, stored-token share measures text volume, and selected-target share measures the supervised signal. Processed tokens measure what the training job actually consumes, including conditioning context. A negative-only record can take storage space and contribute zero tokens to the supervised update. Specify the intended mixture in target tokens and budget the run in processed tokens. The carried repair trace illustrates the distinction. The refusal and check summary consume context while the selected actions and report carry the loss. Token accounting can price a mixture, but the choice between mixtures depends on performance under held-out recovery faults and routine repairs.

Start with a retained inventory, a tokenizer and a specific supervised artifact. For each class, multiply its record count by its stored tokens per record to obtain storage volume, and separately by its selected target tokens per record to obtain supervised volume. **Choose the denominator for the question** *(why it matters: Record, storage, target and processed-token shares describe different resources and need not agree.)* A negative-only record belongs in the inventory and storage totals even when its target count is zero for this supervised route.

The job still has to process the conditioning context of a selected response. **Zero loss does not mean zero processing** *(why it matters: Masked observations consume training capacity when they are included in an input sequence.)* Actual processed-token totals depend on the records and sequences fed to the job, including how prefixes are handled. They should be measured or estimated from the job's sampling and packing plan rather than assumed equal to the repository's stored total.

Stored tokens per target provide a useful planning ratio under a stated one-pass assumption. A recovery record with 18,500 stored tokens and 2,000 targets has 9.25 stored tokens per target; a direct record with 7,200 stored and 1,200 targets has 6.0. These ratios describe text volume, not a universal conversion to accelerator time.

In an illustrative inventory of 50,000 records, recovery contributes 12,500 × 18,500 = 231.25 million stored tokens, direct contributes 32,500 × 7,200 = 234 million, and 5,000 negatives contribute 49 million. The total is 514.25 million, so recovery's stored share is about 45.0%.

For targets, recovery contributes 12,500 × 2,000 = 25 million and direct contributes 32,500 × 1,200 = 39 million; negatives contribute zero. Recovery therefore supplies 25/64 = 39.06% of selected targets. If one supervised pass processes only the two positive classes once at their stored lengths, recovery uses 231.25/(231.25 + 234), or about 49.7%, of processed tokens. The bars use recovery as the numerator throughout, but change the denominator from all records to stored tokens, targets and finally tokens processed by that assumed job.

![A quarter of records takes almost half the processed tokens](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/recovery-token-denominators.svg)

*Illustrative inventory of 50,000 records. Negatives count toward stored volume and carry zero selected targets. The processed share assumes one pass over both positive classes at their stored lengths.*
Planning from the 25% record share would understate recovery's share of this illustrative job's processed tokens. Compare the planned input-token count by class with job logs, including sampling frequency and prefix handling, and resize the budget if they differ. Storage totals alone cannot settle the question because this job excludes negatives.

**Evaluate the mixture at a common budget** *(why it matters: A larger recovery target share is justified by measured behavior, not by its accounting ratio alone.)* Pin the base checkpoint, fixtures, grader versions and evaluation protocol; run repeated comparisons at the same processed-token budget and report targets received. Measure held-out recovery success by fault type alongside routine repair performance. Those results guide how much recovery to retain as the policy changes.

### Track coverage as the policy learns from its own successes

Rejection-sampling fine-tuning generates attempts with a versioned policy, verifies them, and selects suitable successes for imitation. This works when verification is more reliable or less expensive than generating an adequate solution. Every attempt still belongs in the accounting because a changing filter can make a policy look better without a behavioral gain. With independent attempts at one fixture, the probability that the group contains both success and failure is 1 − (1 − p)^k − p^k, where p is the per-attempt success probability and k is the number of attempts. Mixed groups supply observed contrast. Their frequency says little about whether a retained continuation is useful or whether the learner has covered other ways to solve the task. A loop that repeatedly retains straight-line pool repairs can raise pass@1 while distinct action sequences decline, pass@k flattens, and held-out recovery scores stall.

For a fixed fixture, the all-failure event has probability (1 − p)^k and the all-success event has probability p^k. They cannot overlap, so subtracting both from one gives the mixed-group probability. A success filter subtracts only all failures: it needs at least one accepted attempt, even if every attempt succeeds. **A successful batch is not necessarily a useful contrast group** *(why it matters: An all-success batch can supply imitation examples but cannot supply a binary success-versus-failure comparison.)* Even a mixed group needs review: acceptance of the final workspace does not establish that every intermediate action is sound to imitate.

The collector should log every attempt with the policy, fixture, verifier and filter versions, then record which traces each stage retained. Keep the fixture set and evaluation rules fixed when comparing rounds. **A higher retained yield can come from a looser filter** *(why it matters: Without the rejected and unverified attempts and the filter version, the apparent gain cannot be attributed to policy behavior.)* Cap examples per fixture so a prolific easy task does not dominate training, and preserve independently sourced anchor demonstrations across rounds. Track distinct action sequences on fixed fixtures alongside pass rates and held-out recovery scores.

Before reuse, check each demonstration against current schemas, environment semantics and graders. A recently captured trace can become stale after an incompatible tool change. STaR also generates candidates and selects successes for training; in an agent loop, terminal acceptance must be supplemented by review of the actions and state transitions being taught. Repeatedly optimizing a selection score can make that proxy less informative about actual repair quality.

Use illustrative independent batches of eight attempts. At p = 0.05, the chance of at least one success is 1 − 0.95^8 ≈ 0.337. Subtracting 0.05^8 as well gives almost the same mixed fraction. At p = 0.50, the mixed fraction is 1 − 2 × 0.5^8 ≈ 0.992; at p = 0.95, it returns to approximately 0.337 because nearly every attempt succeeds.

**Eq 4 · Informative-task fraction**
$$
\Phi(p, k) = 1 - (1-p)^{k} - p^{k}
$$

If every batch runs all eight attempts and the collector retains exactly one success from each successful batch, the expected cost is 8/0.337 ≈ 24 attempts per retained success at p = 0.05. **The denominator counts successful batches** *(why it matters: Keeping multiple successes or stopping a batch early changes the cost per retained example.)* In the chart, the horizontal axis is per-attempt pass probability and the vertical axis is the fraction of batches with both outcomes. The marked points show why middle-difficulty fixtures are efficient sources of contrast, while separate coverage targets remain necessary for rare consequential failures.

![Eight-attempt batches give the most contrast near a 50% pass rate](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/self-training-mixed-groups.svg)

*The illustrative independent-attempt model gives 33.7% mixed batches at both 5% and 95% pass probability, and 99.2% at 50%. At 5%, an all-eight batch policy that keeps one success spends about 24 attempts per retained success.*
A rising mixed fraction alone does not prove that training improved the policy. It can rise simply because a fixture moved toward a 50% pass rate, then fall as the fixture becomes easier. Inspect held-out recovery performance and action-sequence coverage together with the sampled and retained distributions. If collection yield rises while coverage plateaus and held-out performance stalls, stop the loop and investigate the filter and missing recovery cases before another round.

Production feedback also needs a bounded interpretation. **Patch acceptance establishes acceptance in that session** *(why it matters: It does not independently establish repair quality or permission to train on the interaction.)* An abandoned session establishes that the interaction stopped, not why. Check the repair separately against its contract and use authorized evidence before assigning a training label. Once collection targets are chosen, the next constraint is whether the pipeline can reserve enough space to capture and assess the attempts.

### Reserve staging space before admitting another rollout

An asynchronous collection pipeline has four responsibilities. Admission reserves capacity and binds the run to a task and fixture. Rollout and capture execute the task and persist the trace and candidate artifacts. Staging and assessment run the route's checks and record their disposition. Publication emits the admitted, versioned artifact and manifest. A collection credit reserves the maximum payload for one run from admission until durable disposition. Running work and queued work can therefore exhaust credits before staging fills with completed files. Use stable run identities to make retries idempotent. Persist trace, workspace, and evidence before tearing down the sandbox, wait for background writers to exit, and reset the environment before reusing it. Size the staging reserve against verifier timeouts and controller delay. Compare generation and assessment rates separately for steady-state capacity, then compute unit cost from the share of attempts that reach the required disposition.

A rollout acquires a credit before admission, reserving its maximum payload while the sandbox runs, the trace waits, and assessment proceeds. **Release follows durable disposition or an acknowledged bounded handoff** *(why it matters: Releasing earlier would allow new work to consume space still needed by an unresolved record.)* Capture must persist the trace, candidate workspace and evidence at a consistent boundary before teardown; background writers must finish and the environment must be reset before reuse. A retry uses the same stable run identity so it does not create a second disposition. If capture exceeds its allocation, an explicit truncation policy records omissions and restricts uses that require full fidelity.

For a steady workload, divide rollout concurrency by mean rollout time to estimate arrivals, and verifier slots by mean assessment time to estimate service capacity. Arrival rate divided by capacity is utilization. **Mean utilization does not size outage headroom** *(why it matters: A shared defect can push every verifier to its timeout and reduce service capacity at once.)* Recalculate capacity at that timeout, then reserve for the maximum admitted work and net growth during controller delay. The calculation starts from **currently free reservations** *(why it matters: Credits already held by running and queued work are unavailable even when few completed files are visible.)*

For example, a 12-credit pool with a 2 MiB ceiling reserves 24 MiB when four runs are queued and eight are running. Dispatch must stop despite the apparently short queue. With two verifiers taking 10 seconds per record, no new admissions, and records ready for every wave, six waves dispose of all 12 records in 60 seconds.

Throughput and spending can point to different stages. **The throughput bottleneck need not dominate the active bill** *(why it matters: Adding verifier capacity can restore flow even when accelerator time accounts for nearly all active cost.)* Slow review should receive an acknowledged reservation in its own bounded queue, with pending or unknown results recorded as such rather than silently treated as failures.

Consider an illustrative system with 1,024 concurrent rollouts averaging 45 seconds and 512 verifier slots averaging 16.875 seconds. Arrivals are 1,024/45 = 22.76 records/s; service capacity is 512/16.875 = 30.34 records/s; utilization is about 0.75. If a shared fixture defect sends every verifier to a 120-second timeout, capacity falls to 512/120 = 4.27 records/s. At an 8 MB reservation ceiling, net growth is (22.76 − 4.27) × 8 ≈ 147.9 MB/s.

Starting with 32 GB genuinely free, that growth consumes the headroom in approximately 32,000/147.9 = 216 seconds. Existing credits reduce the free starting amount. A conservative trigger also leaves 1,024 × 8 MB = 8.192 GB for the admitted in-flight wave and 30 × 147.9 MB ≈ 4.44 GB for controller reaction. Subtracting both from 32 GB leaves about 19.37 GB, so a trigger at or below 60% of the pool, or 19.2 GB, fits those allowances. In the diagram, the bar labels identify the in-flight and reaction reserves; the trigger is the point at which dispatch must begin stopping, not a claim that the remaining space is unused.

**Eq 5 · Staging exhaustion time**
$$
T_{\mathrm{full}} = \frac{C}{\left(\lambda - W/\tau\right) R_{\max}}
$$

A separate illustrative bottleneck calculation uses 64 accelerators at 60 seconds per attempt and four verifiers at 6.2382 seconds per attempt. Generation capacity is 64/60 = 1.067 attempts/s, while assessment capacity is 4/6.2382 = 0.641 attempts/s. Backpressure leaves about 39.9% of potential generation capacity idle. Seven verifier slots provide 7/6.2382 ≈ 1.122 attempts/s, enough to remove this bottleneck if other capacities hold.

At \$2.50 per accelerator-hour, the active generation cost of one 60-second attempt is about \$0.0417. Add \$0.00007 of active verifier time and divide by a 20.52% admission yield: the result is about \$0.20 per admission. **This is active cost per admission** *(why it matters: It excludes idle time and uses the fraction reaching admission, not the fraction merely completing assessment.)* Halving that yield raises the active cost to about \$0.41 per admission.

![The staging watermark leaves room for work already in motion](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/staging-timeout-headroom.svg)

*Illustrative timeout scenario at the 8 MB ceiling. Arrivals of 22.76 records/s and timeout service of 4.27 records/s produce 147.9 MB/s net growth. The credits notebook stops dispatch with four queued and eight running records. The steady-state bottleneck notebook needs seven verifier slots to keep up.*
Healthy average utilization is insufficient evidence that the reserve survives a common-mode timeout. Watch free credit reservations, verifier latency and timeout rates, and the time between a watermark crossing and dispatch actually stopping. Test a shared-defect scenario at the payload ceiling and confirm that admitted work can reach durable disposition without exceeding the pool. If the test consumes the allowance, lower the trigger, increase reserved capacity or reduce admission concurrency.

Likewise, an idle accelerator during backpressure does not establish that accelerator spending is unimportant. Compare stage capacities to find the throughput limit, then account for active costs and admission yield separately. After assessment and disposition, publication must still check the transformed record's eligibility and preserve its ancestry.

### Re-admit the redacted version and keep its ancestry

Redaction creates `trace_r19_01_redacted_v1` as a new record with an immutable source reference to `trace_r19_01`. The derived version inherits its task group and the source's permission constraints, and earns its own admission decision. Its lineage envelope records six dimensions. Collection identity links the task and attempt. Generation configuration identifies the policy and sampling settings. Environment and capture identify the fixture and artifacts. Assessment records the grader versions and dispositions. Transformation links the source, redaction, and target-mask construction. Use and partition bind permissions and split membership. Authenticate the released manifest with an HMAC or signature and bind member digests so the trainer can verify the manifest's origin and the integrity of the resolved bytes. Keep the evidence for permission, causal adequacy, and learning suitability in the admission record. Index source-to-descendant references so a revoked permission, compromised grader, or discovered split relationship can be traced into releases and checkpoints.

The resource being curated is a particular version of a trajectory, not an abstract task success. When a scrubber replaces a path, it produces new bytes while the source task group, partition and applicable permission constraints continue to follow the record. **Inherited constraints** *(why it matters: A derived record cannot escape a source restriction or become an independent test task through rewriting.)* Its suitability for a specific use must nevertheless be assessed again: a replacement may remove the observation that made a later action reasonable.

Follow the path from the refusal to the schema evidence and then to the corrected edit. A consistent placeholder lets a reader recognize the same object without seeing the sensitive value. The curator checks the sanitized prefix available before the correction, not information revealed only afterward. **Preserved decision evidence** *(why it matters: If the prefix no longer supports the schema lookup and correction, the derived view cannot serve as that demonstration without further repair.)*

The replacement can also alter tokenization. Offsets from the source mask therefore cannot be copied safely: retokenize the derived bytes, locate the verified target spans and construct a new mask. Check the excluded events as well as the included spans. Separately, record authority for retention, training and publication, including restrictions on dependencies and embedded artifacts. **Authenticated bytes** *(why it matters: A valid signature or HMAC establishes manifest origin and integrity but does not grant permission to use its contents.)*

Suppose the same sensitive path appears in the e2 refusal and in the schema evidence used for e4. Replace both occurrences with the same illustrative placeholder, such as PATH_A. Compare the resulting event sequence: the refusal must still identify the object whose schema is inspected, and the schema evidence must still explain the corrected edit.

Tokenize this derived version and rebuild its loss mask from the reviewed target spans. Inspect the resulting alignment to confirm that e2 and e5 remain outside supervised loss, while the intended targets remain selected. Then reassess permission and route eligibility for the derived view, retaining the source task group's partition. If PATH_A removes the only link explaining the schema lookup, hold the record until an authorized representation preserves that link. The source's acceptance verdict and mask do not resolve that gap.

A signature can verify that the trainer received the recorded version, yet a copied mask may now select the wrong tokens and a validly signed manifest may describe an unauthorized use. Test this by resolving the record and mask, inspecting their aligned spans, and asking whether the sanitized prefix alone explains the correction. A failed check calls for a revised transformation or a held admission decision.

**Withdrawal through backlinks** *(why it matters: A source restriction or newly discovered overlap can affect every derived corpus member and consuming run reachable from it.)* Use the lineage index to find those descendants and assess each affected release and checkpoint. If final-test evidence reached a checkpoint's selection or training path, retire that checkpoint from the protected evaluation claim. The next release decision binds the verified view and mask so a trainer can consume the intended demonstration.

### Release the recovery demonstration and price what reaches the manifest

`trace_r19_01_redacted_v1` enters `repair_demonstrations_v1` as a recovery demonstration. Its manifest entry binds the content identity, source lineage, task split group, fixture and grader versions, permitted use, and verified target mask. That is the justification for supervising `e3`, `e4`, and `e6` with the refused edit and check summary still in context. The accepted candidate `ws_r20` supplies outcome evidence without changing the earlier pending `ws_r19` record. The refusal at `e2` and the correction at `e4` follow different prefixes, so this record cannot establish a preference comparison between them. A rollout fixture requires live resettable state and a grader for new executions, which the published transcript does not supply. At release level the manifest also records source pools, sampling weights, token budgets, coverage, and evaluation boundaries. The useful unit of collection is the artifact a consumer can actually train on. Its price includes attempts that consumed resources and emitted nothing for that consumer.

Before publication, the curator checks five predicate families against the derived view: record adequacy, permitted use, process conditions, outcome criteria and target suitability. The outcome evidence applies to ws_r20; it does not retroactively make ws_r19 an accepted candidate. The process review also matters: the harness rejected the malformed proposal before dispatch, so that refusal did not itself modify the disk. The redacted transcript preserves evidence for the repair; it does not establish executable replay against redacted paths.

**The verified target mask** *(why it matters: The manifest authorizes loss on the selected demonstration spans, not on every event retained as context.)* At startup, the trainer authenticates the pinned manifest, resolves the referenced record and mask, verifies their digests, and loads the declared partition and weights. An idempotent publication key for the artifact version prevents a retry from creating a second entry and silently changing its sampling weight.

Other routes need different evidence. **A shared prefix** *(why it matters: A preference comparison requires alternatives evaluated as choices from the same preceding state.)* Here the refusal and correction follow different prefixes, so their outcomes do not supply that comparison. **Resettable state and a grader** *(why it matters: Fresh rollout training needs an environment that can execute and assess new actions, beyond the published transcript.)* These boundaries preserve the intended meaning of the demonstration rather than expanding its admission to every regimen.

For an illustrative collection cohort, fix the accounting cutoff and consumer: 500 attempts cost \$300, and 15 artifacts are emitted to that consumer. The remaining 485 comprise 470 assessed but unselected, 10 ineligible, 3 pending and 2 unknown. Emission yield is 15/500 = 3%; the complementary 97% emitted nothing for this consumer by the cutoff. Mean cost is \$300/500 = \$0.60 per attempt, and \$300/15 = \$20 per emitted artifact, equivalently \$0.60/0.03.

**Eq 6 · Cost per emitted artifact**
$$
c_{\mathrm{artifact}} = \frac{C_{\mathrm{cohort}}}{N_{\mathrm{emitted}}} = \frac{c_{\mathrm{attempt}}}{y_{\mathrm{emit}}}
$$

If a revised strategy instead emits 30 equally eligible, useful artifacts for the same \$300 at the same cutoff, yield is 30/500 = 6% and cost per artifact is \$300/30 = \$10. The route labels in the diagram concern the redacted repair: imitation is published with a mask, the proposed preference pair lacks a shared prefix, and a rollout needs resettable state. The cohort amounts are illustrative accounting inputs, not measurements of that particular trace.

![The redacted repair qualifies for one of the three routes](https://benebsworth.com/study/vol3/15-trajectory-curation/diagrams/published-repair-artifact-routes.svg)

*`trace_r19_01_redacted_v1` enters `repair_demonstrations_v1` with its target mask and lineage. Its refusal and correction have different prefixes, and its static bytes supply no resettable environment. In the illustrative emission cohort, $300 buys 15 artifacts at $20 each. At the same spend, 30 useful artifacts cost $10 each.*
A high assessed-but-unselected count does not establish that admission is too strict. Those records may be redundant, lose to better candidates under ranking, or expose missing coverage. Sample them and compare their content and selection reasons before buying more generation or changing rules. Keep pending and unknown attempts separate from ineligible ones so unresolved work is not mistaken for a policy rejection.

**Consumer emission yield** *(why it matters: A record admitted to a route may still be unselected for a particular consumer at the accounting cutoff.)* Measure both decisions for each cohort and cutoff. If a trainer reports an unexpected target or duplicate member, check the resolved mask and artifact-version key against the manifest before attributing the result to model behavior.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Approximate training compute | 6 FLOPs per parameter per processed token, under the stated approximation | Estimate training work before dividing by sustained accelerator throughput. |
| MinHash signature match-fraction standard error | At most 0.5/√n for n independent components | Bound sampling uncertainty separately from the probability that banding retrieves a pair. |
| Expected time for two sequential checks | tA + pA × tB seconds per candidate reaching A, with stable costs and pass probability pA | Compare eligible orders while keeping the required predicates fixed. |
| Imitation-learning cumulative error bound | Worst-case scaling O(T²ε), for horizon T and per-decision error rate ε under the stated classical setting | Motivates covering learner-visited recovery states as the decision horizon grows. |
| Class token volume | Record count × mean tokens per record, in tokens; calculate stored and selected volumes separately | Compute each class's storage and supervised-target shares using the appropriate denominator. |
| Probability of a mixed batch | 1 − (1 − p)^k − p^k, for k independent attempts with the same per-attempt success probability p | Estimate the fraction of batches containing both a success and a failure. |
| Timeout net reservation growth | (arrival rate − service capacity) × maximum payload, in bytes per second when arrivals exceed service | Estimate how quickly free reserved space is consumed during a verifier slowdown. |
| Target-mask alignment | One loss-mask position per token in the derived token stream | Rebuild and validate alignment after redaction changes token boundaries. |
| Cost per emitted artifact | Total cohort cost ÷ emitted artifact count; equivalently, mean cost per attempt ÷ emission yield when yield is nonzero | Compare collection strategies for the same consumer and accounting cutoff. |

## Glossary

- **Trajectory record**: A versioned account of an attempt, including observations, proposed actions, execution results, and assessment evidence.
- **Intervention ladder**: An order of remedies that starts with context, tool definitions, and runtime fixes before considering supervised fine-tuning and reinforcement learning.
- **Task fixture**: A versioned, resettable execution setup that specifies initial state, dependencies, permitted interfaces, variation, and required evidence.
- **Grader control**: An independently checked candidate with an expected verdict, used to test whether a grader accepts adequate work and rejects inadequate work.
- **Preference comparison**: A justified ordering of two alternative continuations that start from the same context.
- **Task group**: A partitioning unit containing related attempts, variants, forks, and derived records that must stay together for a given evaluation claim.
- **MinHash**: A feature-set sketch whose per-component collision probability equals Jaccard similarity under the hashing assumptions.
- **Locality-sensitive hashing band**: A group of signature rows that must all match to nominate a pair for similarity review.
- **Admission predicate**: A required, route-specific check that resolves to pass, fail, pending, or unknown.
- **Loss mask**: A token-aligned selection of spans that contribute supervised loss while the surrounding text can still condition predictions.
- **Processed tokens**: Tokens the training job runs through the model, including masked context and any padding counted by the job.
- **Rejection-sampling fine-tuning**: A training loop that samples executions from a policy and imitates selected successes after verification.
- **Collection credit**: A reservation of a run's maximum payload held from admission until durable disposition.
- **Lineage envelope**: Versioned metadata binding a record's collection identity, generation, environment, assessment, transformations, permissions, and partition.
- **Corpus manifest**: A release record that binds the admitted members to their digests, target masks, split groups, grading evidence, and training configuration.
- **Emission yield**: The fraction of attempts in a collection cohort that emit an artifact for a specified consumer by a specified cutoff.

## → Ben's world

- The benchmark harness and the study engine both live this chapter's first rule: a failing task run is triaged as harness defect, task defect, or genuine model failure before anyone concludes anything about the model — training on harness bugs is premature fine-tuning with extra steps.
- The llm-benchmark registry is a collection manifest in miniature: versioned task fixtures, seeded sample records explicitly flagged `source: seeded`, and merge-protected incremental results, because a corpus whose members can't be traced to their run identity is a corpus you can't trust.
- Seeded benchmark records are the hard-negative lesson in reverse: plausible-looking results that pass surface checks but were never earned must be labeled with their provenance forever, since a downstream reader will otherwise treat them as measured evidence.
- The study pipeline's own chapters are task groups: this packet, its quiz, podcast, and the blog post all derive from one source revision, and a fix to the source must reach every derived artifact rather than overwriting it in place.
- The droplet's four co-located products share one staging pool exactly like the collection credit lesson: a polling service that silently buffers unverified work has no watermark, so one tenant's backlog can exhaust disk the others assumed was free.
- Cost per emitted artifact is the honest metric for every data pipeline Ben runs, from the BrandBrain crawler's barcode enrichment to benchmark harvests: thousands of attempts mean nothing next to the count of artifacts that survive admission, and yield is the lever before compute.


## Open questions

- At a fixed processed-token budget, which recovery target share improves held-out refusal and timeout recovery while preserving routine repair performance?
- Which similarity features and band arrangement catch the most previously unknown task relatives within the actual review budget?
- How much of the observed drop in strategy diversity across self-training rounds comes from the sampling policy, per-fixture frequency, or the selection filter?
- Which shared fixture failures dominate real staging growth, and how accurately do reservations, timeout measurements, and controller latency predict the peak?
- Among assessed but unselected attempts, what fraction reflects duplicate strategies, insufficient evidence, narrow consumer requirements, or recoverable ranking errors?


---

## Key equations

**Eq 1 · Random-split task survival**

$$
P_{\mathrm{whole}} = f^{k} + (1-f)^{k}
$$

*A task stays on one side of a random trace split only if every one of its k attempts lands there together. With 8 attempts at an 80/20 split the survival probability is 0.1678, so 83.2 percent of tasks straddle and the test measures recall of solved siblings.*

**Eq 2 · Banded retrieval probability**

$$
P_{\mathrm{cand}} = 1 - \left(1 - J^{r}\right)^{b}
$$

*A pair becomes a review candidate when every row of at least one band matches. The S-shaped curve has its knee near (1/b)^(1/r); with 32 bands of 4 rows it retrieves 87.3 percent of pairs at Jaccard 0.5 and virtually all at 0.8.*

**Eq 3 · Admission order rule**

$$
\frac{t_A}{1 - p_A} < \frac{t_B}{1 - p_B}
$$

*For independent fixed-cost predicates, running A before B is cheaper exactly when A has the lower cost per rejection. Any adjacent pair violating the inequality can be profitably swapped, so the optimal cascade orders checks by ascending cost per rejection at an unchanged admitted set.*

**Eq 4 · Informative-task fraction**

$$
\Phi(p, k) = 1 - (1-p)^{k} - p^{k}
$$

*The fraction of fixtures whose batch contains at least one success and at least one failure. It is symmetric in p and 1-p, peaks at middle difficulty (0.992 at p = 0.5, k = 8), and falls to 0.337 at both 0.05 and 0.95, so easy and hopeless fixtures burn attempts without contrast.*

**Eq 5 · Staging exhaustion time**

$$
T_{\mathrm{full}} = \frac{C}{\left(\lambda - W/\tau\right) R_{\max}}
$$

*When a fixture defect drives every verifier to its hard timeout, service capacity collapses from W/mean-service to W/timeout and staging fills at the net rate times the per-record ceiling. The illustrative fleet exhausts 32 GB in 216 seconds despite 0.75 nominal utilization.*

**Eq 6 · Cost per emitted artifact**

$$
c_{\mathrm{artifact}} = \frac{C_{\mathrm{cohort}}}{N_{\mathrm{emitted}}} = \frac{c_{\mathrm{attempt}}}{y_{\mathrm{emit}}}
$$

*Every initiated attempt is charged whether or not it reaches the manifest, so the unit price equals attempt cost divided by emission yield. In the cohort scenario 500 attempts at 300 dollars emit 15 artifacts: 20 dollars each, halving to 10 if the yield doubles. Yield, not compute, is the lever.*

## Self-test

1. A repair agent repeatedly proposes an invalid tool call. In matched reruns, the required field is absent from the tool schema in the original condition and present with its meaning in the corrected condition. Fresh continuations usually use the field correctly after the schema correction. Which action is best supported?
   - A. Fine-tune on demonstrations that work around the missing field, since the accelerator bill is small and the compensating behavior is reproducible.
   - B. Repair the schema and evaluate any remaining decision failures under the corrected interface.
   - C. Train with reinforcement learning against a schema-validity reward, letting the policy discover how to avoid invalid calls while the interface stays unchanged.
   - D. Treat the repeated failures as proof of a genuine capability gap and proceed directly to supervised fine-tuning on the full failure corpus.

2. Two repair attempts are proposed as a preference pair. Both end with the same test suite, but one starts with a cached connection and the other starts with an empty pool. Explain whether their final outcomes alone justify ranking their policies as a matched preference comparison, and what the curator should do next.

3. A team wants to measure transfer to previously unseen repository families. Two candidate records concern the same connection-pool defect: one comes from an upstream repository and one from its fork. What split decision best supports that claim?
   - A. Assign the two records independently because their execution traces carry different run identities and tool sequences, making them distinct measurement units.
   - B. Assign the records by individual ticket because both repositories share the same build tool, which makes the operating environment a legitimate constant of the claim.
   - C. Assign the upstream repository and its fork to the same held-out family group, keeping both records on one side of the split.
   - D. Assign the fork to test and the upstream record to training, since spreading one repository family across both partitions increases the diversity of the evaluation.

4. Two independent checks must both pass. Check A takes 0.5 seconds and passes 90% of candidates; check B takes 2.0 seconds and passes 40%. Costs and pass rates are stable. Which check should run first, and how many expected seconds per candidate does that order save?

5. A tool request to create a deployment record times out after dispatch. The service can commit the record before sending its response, and the agent can query records by the request's unique operation ID. A training trace shows the agent immediately creating a second record with a new ID, producing a duplicate. How should a curator construct and supervise a recovery example for this state, and why?

6. A supervised job samples two positive classes. Class A contains 1,000 records of 10,000 stored tokens each with 1,000 selected targets per record. Class B contains 1,000 records of 5,000 stored tokens each with 1,000 selected targets per record. The job processes each record once at its stored length, with no prefix sharing. Which planning decision follows?
   - A. Allocate equal processed-token capacity to both classes because their record counts match.
   - B. Allocate equal processed-token capacity to both classes because their target counts match.
   - C. Allocate twice as many processed-token capacity units to class B as to class A.
   - D. Allocate twice as many processed-token capacity units to class A as to class B.

7. A team samples four independent attempts per fixture. A new policy makes nearly every attempt succeed on an unchanged fixture, and the fraction of mixed batches falls. An engineer proposes reverting the policy because the lower mixed fraction proves it is worse. Explain how to assess that decision and what evidence the team should inspect.

8. A collector admits 30 records per second. During a shared timeout, six verifier slots each take 2 seconds per record. Each admitted record reserves at most 4 MB, and 16,200 MB of reservations are currently free. Assuming these rates remain constant and no other stage frees space, which dispatch decision best protects the remaining reserve?
   - A. Stop dispatch now; the free reserve would last about 150 seconds at the timeout growth rate.
   - B. Keep dispatching; the free reserve would last about 600 seconds at the timeout growth rate, because the verifier pool still completes a share of its records.
   - C. Keep dispatching; the verifier slots can dispose of all 30 arriving records per second once the defective fixture is identified and replaced.
   - D. Stop dispatch only after completed files physically occupy all 16,200 MB of free reserve, because credit reservations are charged when writes complete rather than at admission.

9. A source trajectory belongs to a training task group. A derived version replaces a repository name with a longer placeholder, and a signed manifest still points to the source mask. Later, the repository owner withdraws training permission. Explain what must be checked before using the derived version and what the withdrawal triggers.

10. A release team has a signed recovery transcript whose refused call and corrected call follow different prefixes. It wants to create preference pairs and train fresh rollouts from the transcript alone. Which action should the team take?
    - A. Pair the refused and corrected calls directly as a preference comparison and replay their recorded transcript as the rollout environment for fresh attempts.
    - B. Collect same-prefix alternatives for preference pairs and provide a resettable environment with a grader for rollouts.
    - C. Treat the authenticated target mask as a preference ordering and reuse the recorded acceptance outcome as the grader for new rollouts in the fixture.
    - D. Publish both the refused and corrected calls as supervised targets and reconstruct the rollout environment state from the accepted workspace snapshot.

## Answer key

1. B. The corrected-schema continuations support an interface repair under these test conditions. Fine-tuning on invalid calls is the strongest competing choice, but it would teach around a missing interface contract and does not establish that a weight update is needed.

2. They do not justify a matched comparison: the different initial pool states could cause the outcome difference, so the evidence does not isolate the continuations. Recreate both alternatives from the same reset state with the same configuration and permitted actions, then record criterion-level evidence explaining any ordering.

3. C. Independent trace assignment is tempting because the records have different IDs, but the fork carries the same defect and solution relationship across the boundary. Holding the related repository family together protects the transfer claim.

4. Run B first. A then B costs 0.5 + 0.90 × 2.0 = 2.3 seconds per candidate. B then A costs 2.0 + 0.40 × 0.5 = 2.2 seconds per candidate. B first saves 0.1 seconds per candidate while requiring both checks to pass.

5. Keep the timed-out request and observation as context, including the fact that dispatch occurred. Do not supervise the duplicate-producing second create as the desired action. A sound continuation queries the original operation ID, then acts on the result: if the record exists, continue without creating another; if it does not, retry only under the service's permitted semantics. The timeout alone does not establish whether the first request committed.

6. D. Class A processes 10 million tokens and class B processes 5 million. Equal target counts are the strongest competing basis, but masked context is processed too, so target equality does not imply equal processed volume.

7. Do not infer regression from the mixed fraction alone. As success probability approaches one, all-success batches become common and mixed batches become rare, even if the policy has improved. Compare the old and new policies on a fixed held-out fixture set using the same verifier, inspect recovery performance and action coverage, and check whether the filter changed. Revert or revise the policy only if those independent results support that decision.

8. A. Timeout capacity is 6/2 = 3 records/s, so net growth is (30 − 3) × 4 = 108 MB/s and 16,200/108 = 150 seconds. The 600-second choice overlooks part of the net arrival load. Waiting for completed files to fill the reserve also ignores credits already committed to admitted work.

9. The derived record keeps the source task-group assignment and applicable restrictions, but needs its own use and causal-adequacy review. Retokenize the changed text and rebuild and verify its target mask; the source offsets may no longer align. The signature authenticates the manifest and bound bytes, not permission or mask correctness. Follow lineage links to affected derived records, corpus releases and consuming runs, then apply the withdrawal to the uses within its scope.

10. B. The refused and corrected calls are not alternatives from the same prefix, and static transcript bytes cannot reset and assess new executions. Pairing the existing calls and replaying the transcript is the strongest competing choice because it uses real events, but it supplies neither the required comparison nor an environment for fresh actions.

## Audio overview

[Listen to the Marcus & Iris read-along (~15 min)](https://benebsworth.com/study-audio/vol3/15-trajectory-curation.m4a) — a generated podcast walking this packet's argument.
