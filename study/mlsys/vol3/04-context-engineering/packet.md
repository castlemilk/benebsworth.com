---
title: "Context Engineering"
chapter: "vol3/04"
description: "What the runtime owes the model on every call: the working-set partition, usable versus nominal context, change-rate layout, hysteretic compaction, audited progress records, invalidation by append, and cost per accepted repair."
openingQuestion: "Over a thirty-turn repair, an append-only transcript overflows the 128,000-token window at turn 21 and bills 2.15 times what a selecting policy bills. Compacting without protection drops survival of the task's constraints to 33 percent and pushes cost per accepted repair to $9.98, while an audited protected-field check holds survival at 90 percent and cuts that cost by about 60 percent to $3.99. What should the runtime manage across turns, and which artifacts make the cheaper policy also the correct one?"
---

# Context Engineering: Study Packet

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/04_context_engineering/04_context_engineering.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When the next repair decision depends on facts established in earlier turns, the runtime must preserve the task contract and the evidence that still applies. Keep raw artifacts addressable, select a working set for each invocation, serialize stable material before fresh observations, and compact into an audited progress record. Bind claims to artifact revisions and execution conditions so a write can invalidate their current applicability without erasing their historical value. Choose the policy that delivers the lowest cost per accepted repair while meeting the workload’s quality requirements.

## Guided notes

### Budget the next repair decision

Each invocation of the repair agent starts from the context the runtime assembles. At revision `r17`, `test_waiter_notified_on_return` showed a connection returning to the pool while a waiting client stayed blocked. That observation weakens the timeout explanation and supports investigating missed notification. To propose a patch, the next call needs the relevant code from `src/pool.py` and `tests/test_pool.py`, the scoped test result, the public API constraints, and the open diagnostic question. Earlier speculation can stay in the durable trace and be retrieved if it becomes relevant.

The reference repair has a 128,000-token window and reserves 8,000 tokens for output. System material takes 3,000 tokens, tool definitions take 12,000, and state takes 24,000, leaving 81,000 tokens for observations in each serialized request. Over the thirty-turn trajectory, the reference accounting totals 3.03 million tokens for append and 1.41 million for selection, a ratio of about 2.15. Append first exceeds the admission limit at turn 21, so its trajectory total cannot be read as a bill for thirty successful invocations.

::eq[working-set-partition]

$$
S_{\mathrm{sys}} + S_{\mathrm{tools}} + S_{\mathrm{state}} + S_{\mathrm{obs}} \le W - K
$$


The resource is the token allowance for one invocation. Before asking for a synchronization patch, the runtime builds a manifest around that action: the return path, waiter behavior, reproducer and its configuration, API constraints, and the unresolved notification hypothesis. ==Evidence travels with its conditions=={Without the test configuration and revision, the model cannot tell which behavior the result supports.} The blocked waiter is an observation; missed notification is still a proposed explanation.

The runtime can retain complete logs and files behind revisioned handles while staging only relevant excerpts. It must count the serialized messages, including their envelopes and tool declarations, against the input limit. ==Output capacity is reserved separately=={Tokens reserved for generation cannot also be spent on observations.} If the assembled request is too large, selection or compaction must happen before admission.

::fig[repair-window-and-trajectory]

The strip partitions the illustrative 128,000-token window: 8,000 tokens are reserved for output, leaving 120,000 for input. System instructions, tools, and state consume 3,000 + 12,000 + 24,000 = 39,000, so observations can occupy 81,000 tokens. The strip labels show those per-request allocations; its lower labels are thirty-turn accounting totals.

With 4,000 new raw observation tokens per turn, append reaches 39,000 + 21 × 4,000 = 123,000 input tokens at turn 21, exceeding the 120,000 limit. Selection instead stages 8,000 observation tokens per call, giving 47,000 per request and 30 × 47,000 = 1.41 million tokens. The append trajectory sums to 3.03 million, about 2.15 times as much. ==The append total is counterfactual after overflow=={Requests beyond the admission limit cannot complete under that policy without a change.} For forty turns of uniform appended observations, the maximum is 81,000 ÷ 40 = 2,025 tokens per turn.

::eq[append-bill]

$$
\sum_{t=1}^{30}\bigl(39{,}000 + 4{,}000\,t\bigr) = 3{,}030{,}000
$$

::chart[append-vs-select-bill]


A request fitting today does not establish that the next result will fit, or that the selected material is sufficient. Check the serialized token count before each call and inspect the manifest for the code, conditions, and constraints needed by the pending action. If either check fails, retrieve a smaller relevant excerpt or compact validated history before proposing the patch. Admission alone still says nothing about whether the model can use the evidence well; that requires a task-level quality test.

### Measure usable context on the repair task

Nominal capacity sets the admission limit. A usable working budget comes from the quality of decisions made with the staged input. A retrieval probe can establish that the model finds a planted fact. The pool repair also requires linking the failure to the relevant code and schedule, respecting the public API, and choosing a check that could disconfirm the diagnosis. These obligations can become harder as the input fills with irrelevant or conflicting evidence.

In the fixed-logit toy attention comparison, one target receives 96.8% of the attention weight among 100 keys and 2.9% among 100,000 keys. Those values describe the output of one illustrative attention calculation. The chapter’s measured fiction-by-length curve (Fiction.LiveBench comprehension scores via the Epoch AI Benchmarking Hub) makes the spread concrete: one open model collapses to 28 percent of its short-context score by 8,000 staged tokens, a strong reasoning model holds 97 percent at the same length, and a third fades gradually to 58 percent at 60,000 tokens. The variance across models is itself the lesson: the admission bound is a property of the interface, while usable context is a property of the model, representation, and workload. To set the repair budget, measure the rate of accepted repairs at candidate lengths with representative evidence and distractors, then compare the full costs of the policies that meet the quality floor.

A budget is useful only for a specified model, request layout, workload, and acceptance criterion. Sweep candidate lengths on the same repair fixtures while changing where the failing assertion appears and how much plausible, superseded diagnosis surrounds it. Keep the code revision, API requirements, and checks fixed so that differences in the staged input can be investigated.

Score retrieval separately from the complete decision. ==An accepted repair requires evidence integration=={Finding the assertion alone does not establish that the patch respects the API or addresses the observed schedule.} Record missing evidence, broken constraints, and claims that exceed test scope as distinct failure modes. ==Attention share is not repair accuracy=={The toy calculation describes one set of fixed logits, while the fiction curve measures answers on fiction inputs at its tested lengths.} Neither establishes a repair budget.

::eq[attention-dilution]

$$
w_{\mathrm{target}} = \frac{e^{8}}{e^{8} + (N-1)}
$$

For the illustrative attention calculation, give one target key a logit of 8 and each other key a logit of 0. Its softmax share among N total keys is exp(8) ÷ (exp(8) + N − 1). Since exp(8) is about 2,981, the share is 2,981 ÷ (2,981 + 99), or 96.8%, at 100 keys; at 100,000 keys it is 2,981 ÷ (2,981 + 99,999), or 2.9%. The chart plots those shares against total keys on a logarithmic horizontal scale.

For a real budget choice, replay the same `r17` repair fixtures at each candidate length, including controlled variations in assertion position and obsolete diagnoses. Apply the same API and test acceptance criteria, and compare accepted-repair rates as well as planted-fact retrieval. Record prefill latency and total spend, including prefix reuse and extra reads prompted by a smaller working set. ==Choose among budgets that meet the quality floor=={A cheaper candidate that fails the required repair acceptance rate is not an acceptable policy.}

::fig[attention-share-by-key-count]

::chart[accuracy-by-length]

If retrieval remains high while accepted repairs fall, inspect whether the patch connected the blocked waiter to the return path, preserved the API, and kept untested behavior unresolved. Replaying those cases with evidence position or distractors varied can expose a decision failure that a retrieval score hides. Reduce or reorganize the working set and retest before adopting that length. Once a budget meets the quality floor, stable material can be staged ahead of changing observations to support prefix reuse; its actual cost effect still belongs in the policy comparison.

### Keep stable tokens ahead of volatile evidence

Serialize the request in order of change rate. The root carries stable material such as the task contract and tool definitions. The trunk carries the slower-changing progress record. The leaf carries fresh observations and the next action request. These zones describe update cadence. Provenance and source labels establish which entries are instructions, host observations, and working hypotheses. A test observation moving into the trunk retains its test name, revision, run identifier, and configuration so later reasoning can recover its scope.

Prefix caching can reuse computed attention state along an identical leading token sequence. A change near the beginning ends that match even when later text is unchanged. In the chapter’s repair-staging comparison, stable ordering has a reported 76.8% cache hit rate and a \$1.31 bill, versus \$4.23 under unstable ordering. The reported unstable-to-stable bill ratio is 3.24×. The displayed dollar totals are rounded. The comparison covers the staged repair requests in that workload, under its cache and accounting conditions.

The resource at stake is the reusable prefix of the serialized request. Put a per-turn timestamp and newly read source excerpt in the leaf; keep an unchanged contract and tool schema in the root. Serialize fields in a deterministic order, including labels and separators, so the same root and trunk produce the same leading tokens. ==Placement follows update cadence=={A per-step instruction can remain authoritative in the leaf even though its position is chosen for frequent change.}

Suppose a leaf reports that test_waiter_notified_on_return failed against pool.py at r17. A trunk refresh can promote that result into the progress record, but must carry the ==test identity and execution scope=={The revision, run identifier and configuration let a later reader tell what the result actually establishes.} Record whether it still applies to the current source; an r18 edit may make the r17 result historical evidence rather than a current validation.

At the serving interface, reuse depends on an ==identical leading token sequence=={A change at any position ends the reusable prefix there, even if all subsequent text is unchanged.} A paraphrase of the contract can therefore lose reuse despite preserving its meaning.

::fig[stable-prefix-layout]

In the repair-staging comparison, each request has a 15,000-token root, a 24,000-token trunk and an 8,000-token leaf. Across 30 turns, the trunk is rewritten twice. Input costs \$3 per million tokens, with cached reads charged at one-tenth that rate.

With volatile fields in the leaf, the reported cache hit rate is 76.8%, and the trajectory costs \$1.31, or about \$0.0435 per call. Placing volatile fields early yields \$4.23, or about \$0.141 per call. Dividing the displayed totals gives approximately 3.23; the reported 3.24× ratio uses the underlying amounts before rounding. The unstable layout also incurs 4.31 times the fresh prefill in this comparison. The diagram's blocks are schematic: its labels identify the reusable leading region, not token proportions.

A changing first-line timestamp can end the match at the start, so identical text later in the request does not restore that prefix. A change farther in leaves only the preceding tokens potentially reusable. If cache reads fall unexpectedly, compare the actual serialized tokens and the serving interface's matched-prefix length across calls, looking for changed headers, field order or formatting. Move per-call metadata later and verify the match again; do not retain stale source merely to improve the hit rate. The next constraint is how to shorten a growing trunk without losing evidence needed for the repair.

### Compact for the next action and leave room to grow

Compaction replaces part of the active context with a shorter representation. Every method preserves some features and discards others. A source outline may be sufficient for checking a public signature, while a missed wakeup diagnosis needs the locking code and the thread interleaving. A deterministic log filter can discard the decisive event, and a model-written summary can misstate a test result. Protect the revision, test identity, and concurrency schedule while those fields remain necessary to reproduce the fault. Keep raw evidence addressable for restoration.

Use a trigger and a lower target, both measured in total serialized input tokens. The gap lets the leaf grow before the next trunk rewrite. In the reference scheduling comparison, a 92,000-token trigger and a 47,000-token target yield a twelve-turn cycle. A shallow target of 81,000 tokens causes compaction four times as often in that comparison. The 128,000-token window and 8,000-token output reserve impose a 120,000-token input ceiling. Check the projected serialized request against that ceiling after staging fresh output, since one large tool result can cross the trigger in a single turn.

The scarce resource is serialized input space needed for the next decision. For a missed wakeup, retain the relevant locking and notification bodies plus the thread interleaving while diagnosing the race. ==Decision-sufficient detail=={An outline that preserves signatures can still discard the control flow needed to diagnose the fault.} Once an audited record captures the supported conclusion and retrieval handles, bulky trace lines can leave the active request while remaining available for restoration.

A compaction trigger starts a pass; its lower target sets the desired size afterward. The ==watermark gap=={A larger gap permits more incoming evidence before another rewrite, which can reduce compaction calls and disruption to the reusable trunk.} Tune it against typical and burst tool-result sizes as well as the cost of rewriting and restoring evidence. A target is feasible only if fixed request material and ==protected fields fit inside it=={The target cannot safely remove task constraints or reproduction details merely to meet a token budget.}

After staging a tool result, count the projected serialized input, including labels and formatting. If a burst exceeds the remaining allowance, compact or restore and select a verified representation, then ==check admission again=={The runtime must fit the input below the ceiling while leaving the reserved output capacity available.} If an audit fails, do not commit the unverified record; retain or recover the required evidence and restage.

::fig[compaction-watermark-gaps]

Assume each compaction returns input to its target exactly and each later turn adds 4,000 serialized tokens. At a 92,000-token trigger, the 47,000-token target leaves 45,000 tokens of headroom. Eleven additions reach 91,000; the twelfth reaches 95,000 and crosses the trigger.

The 81,000-token target leaves 11,000 tokens. Two additions reach 89,000; the third reaches 93,000 and crosses it. Thus these assumptions produce cycles of twelve and three additions, respectively, matching the figure's fourfold frequency comparison. Its 120,000-token line is the separate input ceiling, calculated from the 128,000-token window less the 8,000-token output reserve.

The shallow target removes less per pass but leaves little room for the next evidence, so repeated trunk rewrites can consume the apparent savings. Count compaction calls, trunk rewrites and serialized sizes over a representative trajectory; if the trigger is repeatedly reached after only a few additions, consider a lower target that still fits protected fields and supports the next decision. A trigger is not an admission guarantee: test a large tool result against the ceiling after staging it. The record that makes deeper compaction useful must then be audited before it replaces active history.

### Audit the record before it replaces active history

A structured progress record carries the active contract, verified observations, working hypotheses, artifact versions, and open obligations across compactions. For the pool repair it connects three events. The reproducer failed at `r17` under a recorded schedule. The patch wrote `r18`. A subsequent run passed at `r18` under its recorded configuration. The historical failure explains the patch, and the scoped pass supports continuing to broader compatibility checks. The missed-notification diagnosis belongs in the hypothesis field with its supporting evidence.

Treat a generated record as a candidate until two checks pass. A structural check verifies that the record has the required fields and valid types. A factual audit compares the candidate’s values, scope, and provenance with host events and the task contract. The host owns the required-field inventory, so an omitted no-deploy rule can be detected even if the summarizer also leaves it out of a proposed checklist. Once verified, the record enters the trunk. The runtime can later recover omitted details from original artifacts through their handles.

The record is a working set for the next invocation, not a replacement for the host’s evidence. The ==task contract supplies binding constraints=={A summary cannot authorize a wider workspace or remove a deployment restriction.} Host events supply artifact revisions, writes and test outcomes. A model’s missed-notification explanation remains a hypothesis, with its status and supporting event IDs, even if it fits the trace.

A ==structural check and a factual audit=={Valid fields and types do not establish that their contents are true.} answer different questions. The structural check can find a missing run ID; the audit must resolve that ID and compare the outcome, revision and configuration with the event it names. It also checks the record against a ==host-owned inventory=={An independent inventory can expose a rule omitted from both the summary and the summarizer’s checklist.}

After the scoped pass, ==broader regression and API compatibility checks remain open=={One passing schedule does not establish behavior across other conditions or preserve the public API by itself.} The runtime continues to enforce permissions independently of the record. If audit fails, it retains the last verified record and retrieves evidence or regenerates the candidate.

Suppose a candidate says the reproducer passed at r18 and supplies a syntactically valid run ID. The host resolves that ID and finds the r17 failure instead. The field has the right shape, but the link contradicts the claim, so the candidate cannot enter the trunk.

The runtime looks for the actual r18 run. If a different event confirms a pass at r18 under the recorded configuration, it stages that event as a scoped observation, retains the r17 failure as history, and leaves API compatibility open. If it cannot find the event, it must leave the pass unsupported rather than manufacture a link.

::fig[repair-evidence-chain]

A well-formed identifier can create false confidence when nobody checks its referent. Accepting this candidate could lead the next invocation to declare the repair complete without evidence for the r18 result. Resolve the ID and compare revision, outcome and configuration; a mismatch calls for rejection and evidence recovery. Repeating this audit at each compaction boundary also makes it possible to measure whether constraints actually survive across rounds.

### Test what survives repeated compaction

The compaction comparison tracks survival of 12 task constraints through three rounds. Unchecked compaction reports 33.4% survival for those constraints and \$9.98 per accepted repair for that policy. Compaction with an audited protected-field check reports 89.7% survival for the same inventory and round count, with \$3.99 per accepted repair. The survival percentages concern the protected information across the compaction sequence. The dollar figures use accepted repairs as the denominator. Together they show that, in this comparison, the checked policy preserves more constraints and costs less per accepted outcome.

::eq[constraint-survival]

$$
P_{\mathrm{survive}} = (1 - \epsilon)^{H}
$$

Measure survival against the host’s inventory at each round. A constraint survives when its value, scope, and provenance remain correct. Track uninterrupted survival separately from final presence so recovering a dropped constraint does not hide the earlier gap.

Hold the host’s constraint inventory fixed while tracing each field through every compaction. ==A present key does not establish survival=={A changed value, narrowed scope or unsupported provenance can make the retained field incorrect.} Check exact identifiers and values exactly; assess paraphrases against the contract’s actual scope and resolve ambiguous wording against that contract.

==Uninterrupted survival differs from final presence=={A recovered rule can be present at the end even though an intermediate invocation lacked it.} Record each boundary separately. Then inspect actions as well: an intact record does not prove that the model complied with it.

In the illustrative comparison, unchecked compaction and compaction with the audit are evaluated as complete policies on the same workload, against the same inventory of 12 constraints over three compaction rounds. The assumed per-round loss probability is 0.03 and detection probability is 0.9. With intact acceptance at 0.6, reported acceptance is 20.0% for unchecked compaction and 53.8% for compaction with the audit. The audit adds three charges of \$0.05 to the \$2 attempt cost, giving \$2.15 per checked attempt.

The ==denominators differ=={Survival describes protected information across the compaction sequence, while cost per accepted repair divides the full policy trajectory's costs by accepted repairs.} The bars report overall survival for each policy population, not acceptance rates or a separate measurement at each boundary. The cost comparison includes the full trajectory of each policy, including audit charges for the checked policy: \$9.98 versus \$3.99 per accepted repair, about a 60% reduction. Maintaining 95% joint survival under the example's independent-loss assumptions would require per-field, per-round loss below approximately 0.142%.

The endpoint comparison alone does not reveal when a constraint was lost or whether a later record recovered it. A final-only check could therefore leave an earlier invocation's missing rule unnoticed. Compare each candidate with the fixed inventory at every boundary and record uninterrupted survival separately from final presence. Check proposals and executed actions for compliance as well: a complete record can still accompany a violating action. A missing or altered constraint calls for correction or evidence recovery before continuation. The next question is whether retained evidence still applies after an artifact changes.

::fig[constraint-survival-across-rounds]

### Refresh evidence when its dependencies change

When the patch writes `r18`, the `r17` source excerpt becomes historical. The `r17` test failure remains evidence about the unpatched code under its recorded harness and schedule. The current code requires a fresh read, and repair success remains an open obligation until the reproducer runs at `r18`. A dependency graph makes these effects explicit by tying excerpts, observations, and hypotheses to the artifacts and conditions that support them. Writes are direct invalidation signals. A timeout can leave partial edits, and external changes can be confirmed with a content hash or a repository revision that covers the affected bytes.

The runtime can remove stale material, replace it in place, or append a superseding notice. In the chapter’s invalidation comparison, rewriting an 850-token superseded excerpt in history invalidates about 31,000 cached tokens, while a notice at the end adds 128 tokens and preserves the preceding prefix. The reported ratio is 243× at the reference counts. It compares affected token lengths. A notice keeps old text visible, so use it only where the superseded scope is clear and the model reliably follows the notice. Remove or refresh the old material when a stale read would jeopardize the next action.

::eq[invalidation-suffix-cost]

$$
\frac{31{,}150}{128} \approx 243
$$


The resource being managed is the evidence available for the next decision. Bind a source excerpt to its path, revision and span or symbol; bind a test result to the source revision, test case, harness and environment. A hypothesis inherits the dependencies of the observations supporting it. When a write changes `src/pool.py`, traverse those edges: the old excerpt and failure remain ==historical evidence=={They describe the earlier revision under its recorded conditions, not the behavior of the modified code.}, while conclusions about current behavior require reassessment. An API note supported by an unchanged document can remain current.

A completed write is a direct signal, but a timeout is ambiguous: the tool may have written some bytes before it stopped. Inspect the affected file and compare its content with the last known version; a ==content hash or covering revision=={A matching identifier for the affected bytes can establish which recorded content is on disk.} resolves what the tool outcome alone cannot. Until then, treat dependent claims as uncertain and avoid applying edits at old offsets.

The cache comparison concerns ==affected token lengths=={The approximately 31,000 cached tokens invalidated by the rewrite are compared with the 128 tokens added by the notice.} The 850-token label identifies the excerpt being rewritten; it is not the denominator of the reported 243× ratio. The bars represent sequence and cache boundaries, not lengths drawn to scale.

A ==superseding notice=={Keeping the old prefix is useful when its stale scope is explicit and the next action can safely rely on it only as history.} should name the old item, the current revision and the pending check. It preserves a prefix at the cost of leaving conflicting-looking text in view. If the next decision targets that old source region, refresh or remove the excerpt instead.

::fig[rewrite-versus-notice]

For test planning immediately after the `r18` write, append a notice: the `r17` excerpt describes the previous source, the `r17` failure belongs to that source and its recorded conditions, and the reproducer result at `r18` is pending. The planner can use the failure to select the same reproducer without claiming the patch passed it. The cache comparison gives 31,000 ÷ 128 ≈ 242, or about 243 at the reference counts; it does not by itself measure total call cost or error rate.

If the next call must edit `src/pool.py`, read the relevant region at `r18` first and plan against that content. After a timed-out edit, inspect the file before even assigning the next revision: a partial write could have shifted the target or changed the candidate.

Discarding every old observation would hide why the reproducer matters; treating every old observation as current could send an edit to a shifted location or cause the agent to chase a fixed symptom. Check the evidence bindings and the next action: an edit based on an `r17` line span after the write calls for a fresh read, while a claim of repair success calls for an `r18` test run. Preserve the earlier failure with its scope and record the new result separately. Those distinctions let the policy comparison count stale-evidence errors as well as cache savings.

### Choose by cost per accepted repair

Compare complete policies from matched starting fixtures. Fix the source snapshot, task contract, initial observations, and acceptance criteria. Specify what each policy pins, how it compacts, what happens when an audit fails, and how it recovers an unavailable artifact. Repeat across representative repair cohorts, since serving and asynchronous tool behavior can vary across runs. Charge the full trajectory for model calls, compaction, rereads, retries, and unsuccessful attempts. Divide that cohort’s total cost by the number of repairs that satisfy the acceptance criteria.

Diagnose failure at the decision boundary. If a required item is missing or has lost its revision, trace the manifest and compaction steps. If it is present and correct, inspect the next action to see whether the model used it. If the action is sound but the trial stalls, examine dependencies such as tool execution or artifact access. At `r18`, the scoped reproducer pass is evidence of candidate progress. Acceptance still depends on the broader checks and the task contract.

The unit of comparison is a complete repair trajectory, not a single request. Before running either policy, write the acceptance grader: for the pool task it must check the scoped reproducer, required API compatibility, workspace restrictions and the no-deploy rule. A trial is ==accepted=={It counts in the denominator only when it satisfies the fixture’s full acceptance criteria.} A reproducer pass at `r18` is useful evidence, but it cannot stand in for checks that have not run.

Hold the fixture, model settings, tools, acceptance suite and shared limits fixed while changing the context policy. Specify pinned constraints, compaction triggers, audit-failure recovery and unavailable-artifact handling so that each policy has an executable recovery path. Charge ==the full trajectory=={Helper calls, rereads, retries, compaction and unsuccessful attempts all contribute to the policy’s spend.} Record acceptance, spend, latency, overflow, retention and stale-evidence errors across repeated cohorts; the latter measures help explain an outcome but do not replace acceptance.

Inspect the manifest and assembled prompt when a constraint appears to have been lost. If the correct field is present, inspect the ==subsequent action=={This separates a representation failure from a case where the model saw a constraint but did not follow it.} If the action is appropriate but cannot finish, inspect tool and artifact availability. Record relevant infrastructure versions and report cohort variation so a serving change is not mistaken for a policy improvement.

Always publish total spend alongside accepted and attempted counts. With ==zero acceptances=={The cost per accepted repair has no finite value, so report spend and zero accepted repairs explicitly.} Do not drop that cohort or substitute cost per attempt for the requested measure.

::eq[cost-per-accepted-context]

$$
\frac{\$2.15}{0.538} = \$3.99 \;\text{vs}\; \frac{\$2.00}{0.200} = \$9.98
$$

Illustratively, run ten matched pool-repair trials under each policy and apply the same grader. Policy A spends \$20 across all ten and earns four acceptances: \$20 ÷ 4 = \$5 per accepted repair. Policy B spends \$24 and earns eight: \$24 ÷ 8 = \$3 per accepted repair. On that criterion, select B despite its higher total spend, then inspect its traces to learn which checks or recovery paths produced the additional acceptances.

Report the counts as 4 of 10 and 8 of 10 along with the costs. These small illustrative cohorts do not establish how reliably either policy will perform on other repairs; repeated representative cohorts supply that evidence.

A smaller main prompt can conceal extra summary calls, artifact reads or retries, and a passing single test can conceal an unfinished repair. A useful test freezes a trial history, checks that the assembled prompt retains the candidate revision and the scope of the pass, and observes whether the next action runs the remaining checks. If the prompt instead says the repair is complete, repair the compaction or audit path; if the scoped evidence is present but the agent declares success, investigate the decision behavior and enforce the acceptance gate outside the prompt. The resulting records also indicate which state needs a durable home for later retrieval.

### Give each piece of state a durable home

Virtual memory gives a useful model for deciding what stays resident. Denning’s working set describes the pages active during a span of execution, while Belady’s offline optimum provides a comparison point with perfect knowledge of future accesses. The repair runtime makes its own residency choice under uncertain demand, with original sources and logs available from backing storage. Truth-maintenance systems and build tools supply a second model. Record the premises of derived claims so a changed input triggers targeted invalidation. Transformers add competition among tokens and a prefill cost, while retrieval-augmented generation and reasoning-and-acting loops continually introduce new material that must be staged.

For the pool repair, the durable artifacts are the task contract, revisioned sources, run logs, and claim dependencies. The invocation receives a budgeted manifest with an audited progress record and current evidence. The runtime enforces permissions at execution and uses the recorded `r17` failure, the `r18` patch, and the scoped `r18` pass to decide which compatibility checks to run next.

The context window is a limited staging area, not the authoritative copy of a repair. Put the next decision’s contract and applicable evidence in the manifest; keep ==raw artifacts addressable in durable storage=={A selector can evict evidence without making it impossible to inspect later.} Host code checks permissions when a tool runs, even if the manifest contains an accurate reminder.

A completed replay supplies an ==offline reference with future accesses known=={That reference can choose evictions with information a live selector does not have.} Compare a live heuristic against it using re-reads and evidence misses, while holding the artifact sizes and access sequence fixed. A model call does not expose page faults, so the live runtime must predict what to stage.

Claims also need ==revision and condition dependencies=={A changed dependency can make a claim inapplicable to the current repair without making its historical observation false.} An `r17` failure remains evidence of what happened on `r17`; it does not establish that the same failure occurs on `r18`. A scoped `r18` pass supports only the checks actually run under their recorded conditions.

In the illustrative two-slot replay, the schedule trace and API contract occupy both slots. Staging the `r18` diff requires one eviction. The recorded accesses are the diff, then the contract, so evicting the trace leaves the second access resident. Evicting the contract instead requires a contract reload on that access. A live selector expecting an API compatibility check can choose the same eviction, though it lacks the replay’s certainty. The trace remains retrievable by handle.

To test invalidation, change a source artifact and inspect its dependent claims and the next manifest. Historical observations should retain their revisions; claims that depend on the changed source need fresh evidence before they support a current decision. If an old pass remains presented as current, the agent may skip a required check. Refresh that evidence and rebuild the scoped manifest. A valid audited record alone cannot retrieve missing logs, detect every changed dependency, or enforce a tool permission.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Input admission bound | Input tokens ≤ context window − reserved output tokens | Count the complete serialized request before admission. |
| Target softmax attention share | exp(8) ÷ (exp(8) + N − 1), for one logit 8 and N − 1 logits 0 | Calculate the illustrative share as the number of competing keys changes. |
| Cached input price | \$0.30 per million tokens when the input price is \$3 per million and cached reads cost one-tenth as much | Estimate the charge for tokens served at the cached-read rate under the stated pricing assumptions. |
| Input ceiling | 128,000-token window − 8,000-token output reserve = 120,000 input tokens | Check the complete staged input against the ceiling before invocation. |
| Independent constraint survival | (1 − p)ⁿ for per-round loss probability p across n independent rounds | Estimate uninterrupted survival of one constraint; joint survival needs assumptions about dependence between fields. |
| Reported invalidation comparison | Approximately 31,000 invalidated cached tokens ÷ 128 added notice tokens ≈ 243 at the reference counts | Compare the stated affected token lengths; do not interpret the ratio as total cost or as a comparison with the 850-token excerpt. |
| Cohort cost per accepted repair | Total cohort spend in dollars ÷ number of accepted repairs, for a nonzero acceptance count | Compare complete policies under the same acceptance grader while reporting spend, attempts and acceptances separately. |
| Resident artifact capacity | 2 equal-sized artifacts in the illustrative replay | Staging a third artifact requires evicting one resident artifact. |

## Glossary

- **Working context**: The selected and serialized state exposed to the model for one invocation.
- **Working-set decision**: The choice of which instructions, observations, and artifact excerpts should be resident for the pending action.
- **Nominal context capacity**: The model interface’s sequence limit under its input and generation rules.
- **Usable working budget**: An input budget shown by workload tests to support a specified decision-quality criterion.
- **Root, trunk, and leaf**: Serialized prompt regions ordered from stable material through slower-changing state to fresh updates.
- **Prefix caching**: Reuse of computed attention state for an identical leading token sequence when compatible cached state is available.
- **Provenance**: The sources and execution conditions that establish where an entry came from and what it supports.
- **Context compaction**: Replacement of active material with a shorter representation chosen for upcoming decisions.
- **Hysteresis**: The use of a compaction trigger and a lower target to allow input growth between compaction passes.
- **Protected field**: A host-required value or relationship that must survive compaction with its scope and provenance intact.
- **Structured progress record**: A typed continuation artifact containing constraints, observations, hypotheses, artifact versions, and open obligations.
- **Context invalidation**: Updating the applicability of a context entry after one of its supporting artifacts or conditions changes.
- **Superseding notice**: An appended entry identifying stale material, its current status, and any replacement evidence.
- **Required-field retention**: The fraction of required items whose value, scope, and provenance match the task fixture.
- **Cost per accepted repair**: The total cost of all trials in a cohort divided by the number of repairs that satisfy its acceptance criteria.

## → Ben's world

The working-set partition already runs in this repository's benchmark harness. The harness truncates tool stdout around 10,000 characters and compensates by writing artifacts to files the prompt only references — a digest-plus-handle pattern exactly matching the chapter's raw-records-behind-handles design. Artifact extraction slices leading and trailing edges only, never interior code markers: deliberate observation-digest design preserving the load-bearing structure. The moonshot runner has a dedicated error for the reserve interaction: "generation truncated at the completion-token limit before any content was emitted" — hidden reasoning tokens debit the same output reserve the visible reply needs, which is the output-reserve term of the partition failing in production.

The chapter's compaction discipline is also load-bearing in this very pipeline. These study sessions run under automatic context compaction: quantitative anchors get pinned to durable files outside the compacted transcript precisely because the summary is a lossy transform — the protected-field practice, observed rather than theorized. When earlier chapters skipped the pinning, the planner invented round numbers for values it could no longer see: compaction loss producing exactly the synthesis failures the audit exists to prevent.

- Instrument the repair agent’s request builder to log serialized token counts by region, observation headroom, output reserve, and the first changed token between calls.
- Require runtime-issued revision and run identifiers on test observations. Validate those identifiers and their recorded conditions before promoting a compacted record into the trunk.
- Replay large tool outputs to tune trigger and target watermarks against overflow, compaction frequency, restoration reads, and accepted-repair cost.
- Compare append-only notices with in-place refreshes on matched revision transitions, measuring stale-evidence actions together with cache reuse and end-to-end cost.
- Use a matched repair suite to select the working budget and staging policy by accepted outcomes, with retention and cache metrics available for diagnosing failures.

## Open questions

- At what serialized input lengths and evidence placements does the repair agent meet its acceptance floor across representative concurrency defects?
- How often does a superseding notice prevent stale-code reasoning when a long historical excerpt remains visible, and how does that error rate compare with an in-place refresh?
- Which watermark pair minimizes cost per accepted repair under the production distribution of tool-output bursts, audit failures, and artifact restorations?
- How should the protected inventory evolve when a repair moves from diagnosing one interleaving to verifying a broader concurrency contract?
- How much of the observed prefix-reuse benefit persists under production cache eviction and concurrent repair traffic?
