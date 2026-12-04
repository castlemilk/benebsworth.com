# hosts: Marcus | Iris

A: Welcome back to the study readalong. I'm Marcus, joined as always by Iris. Last time we operated agents: traces, canaries, release gates. Today the follow-on question: the fleet has been running for months and the logs are full of trials. Why can't we just fine-tune on them?

B: Hi everyone. I'm Iris. And that is genuinely the opening temptation. Every run recorded what the agent saw, what it proposed, what the runtime refused, what passed. It looks like free training data. This chapter is the systematic answer to why it is not, and it prices the answer at every single stage.

A: The throughline is one repair record. A collection run on the connection-pool task: the model proposes a malformed edit, the runtime refuses it before dispatch, the model reads the schema, corrects the edit, passes acceptance. We follow that record all the way into a published corpus. But the first decision happens before anything is collected: does this failure even belong in the weights?

B: This is the intervention ladder, and the ordering is by ascending cost and descending reversibility. Context fixes, then schemas, then runtime controls, then supervised fine-tuning, then reinforcement learning. And here's the counter-intuitive part: compute cost has essentially nothing to do with the ordering.

A: Run the numbers. Fifty thousand trajectories a month, six percent failing: three thousand failures. Counterfactual probes attribute seventy percent to a tool schema missing a required field, twenty percent to sandbox startup timeouts. That's twenty-seven hundred failures that are system defects. Three hundred residual. Now, fine-tuning on all three thousand failures: thirty-six million tokens, about ten to the nineteenth FLOPs on a seventy-billion-parameter model, and at the cluster's sustained throughput that's one point eight hours. The accelerator bill: fifty-eight dollars.

B: Fifty-eight dollars! Even the wasteful path is cheap. Training only the residual costs five dollars eighty-five. So if anybody argues for the ladder on cost grounds, they're wrong. The reason to probe first is attribution: the schema fix removes those twenty-one hundred failures permanently, for every future checkpoint. The fine-tune teaches the model to guess around a missing field, and the workaround collapses the moment the interface changes.

::fig[intervention-ladder]

A: So a failure earns the weights only if it survives every probe with complete context, a well-formed interface, and a healthy runtime. Now suppose we've triaged. The next mistake is treating task acceptance as training eligibility. One record can feed three different learning artifacts.

B: Imitation material: selected decision steps you supervise. A preference comparison: two continuations of one shared context, with a justified ordering. A rollout fixture: a resettable environment plus a grader, for fresh exploration. Each has its own admission conditions. A failed run can be useless for imitation yet seed the most valuable fixture. A successful run that changed nothing, a correct refusal, can be a perfectly good demonstration.

A: Before collection even starts, you need versioned fixtures and calibrated graders: adequate controls the harness must accept, inadequate controls it must reject. Because a grader that accepts invalid work doesn't just mis-score one run; it pollutes the corpus that trains the next model.

B: Now the split. This is my favorite arithmetic in the chapter, because it's devastating. You collect eight attempts per task and split traces randomly eighty-twenty. What fraction of tasks end up on both sides?

A: A task stays whole only if all eight attempts land on the same side: zero point eight to the eighth plus zero point two to the eighth, which is zero point one six eight. So eighty-three point two percent of tasks straddle the split. The test score measures recall of solved siblings. Split leakage is the default outcome, not an edge case.

::eq[split-straddle]

B: So you partition whole task groups: every attempt, paraphrase, fork, and derived record. And the boundary follows the evaluation claim. Holding out tickets inside one repository cannot tell you about transfer to unseen codebases. And the protection is architectural, not a directory tag: retrieval indexes, synthetic generators, cross-session memory, selection rankers. A ranker that scores candidates by final-test performance tunes the corpus to the test without copying a single token.

A: Similarity screening catches the relatives you didn't know about. MinHash: the collision probability of one component equals Jaccard similarity. A hundred twenty-eight components, worst-case standard error zero point zero four four. Five hundred twelve bytes a signature, fifty-one megabytes for a hundred thousand records. Storage is nothing; review capacity is the constraint.

B: And the banding math: thirty-two bands of four rows. A pair is a candidate if all four rows of any band match. The curve is S-shaped, knee near zero point four two. At Jaccard zero point five you retrieve eighty-seven percent of pairs; at zero point eight, essentially all of them. You tune the geometry to your review budget, not to an abstract similarity target.

::fig[similarity-retrieval-curve]

A: Now the records are grouped and the split is locked. Next: admission. Five predicate families: record adequacy, permitted use, process, outcome, target suitability. Four verdicts each: pass, fail, pending, unknown. And a missing check never defaults to pass.

B: Two distinctions I love here. Record validity versus action validity: a faithful log of a malformed proposal passes record adequacy, while the proposal is never a target. And tamper defense: the twenty twenty-five incident where the model hardcoded expected returns and modified test assertions after repeated failures. In evaluation that skews one score. In collection it trains the next model to repeat the exploit.

A: Then the scheduling result, which is straight out of database query optimization. Order independent checks by cost per rejection: slot time divided by one minus pass probability. In the scenario: record passes ninety-five percent at ten milliseconds, use ninety at forty milliseconds, process eighty at zero point two seconds, outcome forty percent at eight seconds, target seventy-five at two seconds. Costs per rejection: zero point two, zero point four, one, thirteen point three, eight.

B: And outcome looks like it should go early because it rejects sixty percent of what reaches it. But it costs eight seconds a run. Process before outcome: six point two four seconds per attempt. Outcome before process: seven point five. Same admitted set, twenty thousand five hundred twenty of a hundred thousand, twenty point five percent yield either way. The right order saves sixteen point nine percent of verifier time.

::eq[cost-per-rejection]

A: And the checkpoint twist: if the process audit starts passing ninety-five percent at two seconds, its cost per rejection jumps to forty seconds, and now outcome goes first. The order is a measurement, not a doctrine. But dropping or loosening a predicate is never a savings, because it buys you a different corpus.

::fig[cascade-order-cost]

B: Now the heart of the chapter for me: the recovery record itself. Event e-two: malformed edit, refused before dispatch. E-three: the model inspects the schema. E-four: corrected edit. E-five: check summary. E-six: the bounded report. Which tokens do you supervise?

A: E-three, e-four, e-six only. The refused proposal and the check summary stay in the sequence as conditioning context, at zero loss. Because the correction is meaningless without the error it resolves, but imitating the error teaches the error. Delete the refusal and the schema lookup has no observable cause; the justified response looks arbitrary.

B: And this exists because a policy trained only on clean prefixes has never seen the states its own mistakes create. Compounding imitation error can scale with the square of the horizon. Fault injection fills the gap deliberately, but the mock has to preserve causality: drop an acknowledgment after a committed write, and the mock must keep the write. Otherwise you're training blind retry, which is duplicate writes in production.

::fig[repair-recovery-target-mask]

A: Now a quiet accounting result that breaks capacity planning. The recovery class is twenty-five percent of the records in the pool. What share of the training compute?

B: Trick question, because there are three denominators. Records: twenty-five percent. Stored tokens: recovery traces are long, eighteen and a half thousand tokens against seven thousand for direct successes, so forty-five percent of the half-billion stored tokens. But selected target tokens: two thousand per recovery record, so thirty-nine percent of the sixty-four million targets. And processed tokens for a one-pass job: forty-nine point seven percent. A team that configures the mixture by record count requests a quarter recovery and commits half the training compute.

A: Context per target: nine point two five stored tokens per supervised token for recovery, six for direct. Mixtures are specified in target tokens and budgeted in processed tokens. Getting the denominator wrong is a scheduling surprise you meet in production.

::fig[recovery-token-denominators]

B: Then the loop closes: the next policy is trained on data the current policy generated. Rejection-sampling fine-tuning. And the geometry of contrast is cruel: with eight attempts, the mixed-group fraction, at least one success and at least one failure, peaks at ninety-nine percent for a fifty percent pass rate, but falls to thirty-four percent at both five and ninety-five percent.

A: Symmetric. Easy fixtures rarely produce failures; hopeless ones rarely produce successes. The informative fraction measures contrast, not utility. And hard fixtures cost about twenty-four attempts per harvested success. Which is sometimes worth paying, for rare high-consequence coverage, but you should know you're paying it.

::eq[informative-fraction]

B: And across rounds, coverage narrows: distinct action sequences fall, pass-at-one rises while pass-at-k flattens, held-out scores stall. The counters: per-fixture retention caps, external anchor demonstrations self-play can't overwrite, and stop the loop when diversity plateaus even if training acceptance keeps climbing.

A: Now the systems plumbing, which is my favorite section because it's a queueing problem hiding inside a data pipeline. Collection credits: every admitted run holds one credit reserving its maximum payload until durable disposition. Not the mean size, the ceiling. Because means size steady state; ceilings bound the burst.

B: And the burst scenario is terrifying. A thousand concurrent rollouts completing twenty-two point eight records per second. Five hundred twelve verifier slots at sixteen point nine seconds mean service, capacity thirty per second, utilization seventy-five percent. Comfortable. Then one defective fixture forces every verifier to run to its two-minute timeout.

A: Capacity collapses to four point three records per second. Staging grows a hundred forty-eight megabytes per second at the eight-megabyte ceiling. The thirty-two gigabyte store is fully reserved in two hundred sixteen seconds. Three point six minutes, from a healthy-looking pool.

::eq[staging-exhaustion]

B: And the watermark can't sit at the top, because two waves arrive after you react: the in-flight rollouts, up to eight point two gigabytes, plus thirty seconds of controller reaction, another four point four. So the trigger sits at or below sixty percent of the pool. High watermark math, same as the network switches this mechanism came from.

::fig[staging-timeout-headroom]

A: The companion economics: throughput and cost bind in different places. Sixty-four accelerators generate one point zero seven attempts a second; four verifier slots assess zero point six four. Verification binds, forty percent of generation idles, and seven slots would fix it. But the cost per admitted record is twenty cents, ninety-nine point eight percent of it generation. The cheapest stage sets the rate; generation divided by yield sets the price.

B: And the closing number, which should be printed on every data pipeline: cost per emitted artifact. Five hundred attempts, three hundred dollars, and the cohort emits fifteen artifacts. Four hundred seventy assessed but not selected, ten ineligible, three pending, two unknown. Three percent emission yield. Twenty dollars an artifact. Ninety-seven percent of attempts emitted nothing for that consumer.

::eq[cost-per-artifact]

A: Double the yield and the price halves to ten dollars. Which is why you diagnose the four hundred seventy nonselected before buying more generation. High redundancy means too many attempts per task; ineligibility means split defects caught too late; a pending backlog means verification is the bottleneck.

B: Last stage: lineage. Redaction creates a derived record, never an in-place edit, because the source bytes are the only copy of what actually ran. The derived version inherits the split group and the permission, but earns its own admission decision, because a placeholder that strips the causal chain teaches guessing, and retokenization shifts every loss-mask offset.

A: And integrity is not truth. A valid HMAC on the manifest proves unmodified bytes. It says nothing about whether the grader was right or the use is permitted. Withdrawal propagates through reverse references to every descendant, and if final-test evidence reached training, you retire the checkpoint. Deleting the leaked record does nothing; the signal is already in the weights.

B: The synthesis: the redacted record is admitted to the corpus as a recovery demonstration, mask and lineage bound in the manifest. But it can never be a preference pair, because the refusal and the correction follow different prefixes. And it can never be a rollout fixture, because that needs a live resettable environment, not static tokens. One record, one artifact, and the manifest says exactly which.

::fig[published-repair-artifact-routes]

A: The takeaway I'll keep: a trajectory record says what happened; a training example asserts that some part of it is worth reproducing, for a named learner, judged by evidence that learner never saw. Every mechanism in the chapter keeps those two apart.

B: Probes keep system defects out of the weights. Task-group splits keep evaluation evidence out of selection. The mask keeps the mistake in context and out of the loss. Lineage keeps a transformed record from inheriting a decision made about its source. Next time: fine-tuning itself, what actually happens to those masked tokens. Thanks for listening.
