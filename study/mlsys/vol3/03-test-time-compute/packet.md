---
title: "Test-Time Compute"
chapter: "vol3/03"
description: "Deliberation as a budgeted resource: allocation axes, coverage versus selection, verifier precision, selection pressure, bounded search, and the deadline operating point."
openingQuestion: "A repair task has a seventy-five-second deadline and a single attempt passes forty percent of the time. Breadth-of-eight passes ninety-eight percent of tasks but costs three times more per accepted repair than the single attempt; a feedback loop passes sixty-one percent at nearly the single attempt's cost per pass. Which deliberation policy should the runtime choose, and what evidence decides?"
---

# Test-Time Compute: Study Packet

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/03_test_time_compute/03_test_time_compute.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

Choose the least costly policy that meets the required rate of accepted repairs inside the deadline, using an acceptance check whose errors are understood on the candidates the policy actually selects. In the stipulated 75-second comparison, feedback is the economical choice when 61% acceptance is sufficient. Breadth of eight buys 98.3% acceptance at \$0.172 per pass, while a single attempt minimizes spending when 40% acceptance is enough. The connection-pool repair shows how to make that choice defensible. Probe the disputed runtime behavior, track whether generation produces a valid patch and whether selection finds it, then charge every initiated attempt and count every timeout.

> [!note] Reading the marks
> Amber dotted phrases in this packet carry why-it-matters cards. Hover, tap, or tab to them for the evidence or the consequence behind the mark.

### Probe the runtime premise before drafting a repair

An idle connection and a stalled client are consistent with both a premature acquisition timeout and a lost wake-up. A prepared harness can distinguish those explanations on a controlled schedule by establishing that a waiter is blocked, returning a connection, and tracing whether the waiter wakes before its timeout. In the worked timing case, the prepared probe takes 40 ms and a speculative explanation takes 21.6 seconds. The explanation takes 540 times as long, and the probe supplies the dynamic observation the repair decision depends on.

::eq[probe-generation-asymmetry]

$$
\frac{t_{\mathrm{explain}}}{t_{\mathrm{probe}}} = \frac{1024 \times 21.1\,\mathrm{ms}}{40\,\mathrm{ms}} \approx 540
$$

The probe settles what happened on the exercised schedule. The repaired synchronization behavior still needs a final check across the schedules and regressions the service cares about.

The contested resource is an available pool connection. On the controlled schedule, first establish that the client has registered as a waiter and is blocked while the pool is empty. Then return a connection and record its availability, any notification and wake-up, and the timeout. Hold the timeout and scheduling conditions fixed while comparing the event order with each hypothesis.

A premature acquisition timeout predicts that the waiter gives up before the connection can be returned and made available. A lost wake-up predicts that the connection becomes available while the registered waiter remains asleep. The ==order of availability and wake-up=={A connection available before timeout while the registered waiter remains blocked directs the investigation toward signaling.} is therefore more useful than the initial observation that a client stalled.

Reasoning can trace the lock and condition-variable rules already visible in the code. It cannot report an event that has not been observed. A probe buys that observation, but its cost for this invocation includes any harness construction, setup, queueing and trace collection still required. The ==prepared-harness time=={The 40 ms execution time is a fair decision cost only when the harness and other required setup are already available or charged separately.} should not be treated as the cost of building a new reproducer.

In the illustrative run, the harness holds the client until it is registered and blocked, then lets a worker return a connection. The trace records the connection becoming available before the timeout; the waiter remains asleep until it expires. Pursue the lost-wake-up path, change the signaling logic, and rerun this schedule.

The time comparison assumes an already prepared probe. Convert 40 ms to 0.040 s; 21.6 s divided by 0.040 s is 540. On the logarithmic elapsed-time axis, the marker at 40 ms represents the probe and the marker at 21.6 s represents the speculative explanation. Their separation expresses a ratio, not an additive interval.

::fig[probe-explanation-time]

Extending the timeout on the strength of a long explanation could leave a missed notification in place while making affected requests wait longer. Inspect the trace for waiter registration, connection return and wake-up; if those events are missing or ambiguous, improve the instrumentation before choosing between the hypotheses.

A ==passing reproducer=={Passing the exercised schedule supports the fix for that schedule but does not establish acceptance across other interleavings and regressions.} should lead to broader concurrency and service regression checks, not immediate acceptance by itself. The next allocation decision is how much time to spend on reasoning, alternative patches and observations before that final check.

### Spend the same output ceiling on different work

Depth spends output sequentially on one candidate. It can trace a complicated lock interaction, and every generated token extends the same critical path. Breadth samples several candidate paths and can overlap their decoding when capacity is available, while paying for repeated inputs and retaining multiple streams. Feedback runs a check and puts its observation into a later request, adding a serial dependency and potentially enlarging later prompts. All three can consume 4,096 output tokens and still differ in critical-path time, input bills, and peak live state. A model's internal reasoning budget controls work it may do before emitting a visible answer. The external runtime controls calls, tools, and acceptance, and must reserve enough of the internal allowance for an actual patch.

Choose the next operation by the uncertainty it can reduce. ==Depth for known facts, breadth for hypotheses, feedback for observation=={Depth works through available evidence, breadth explores competing repairs, and feedback adds information a later revision can use.} A long lock analysis can follow mutex ownership and condition-variable rules in one evolving candidate. Four independent proposals instead explore four paths from the same prompt; they can still share the model's blind spots. Three feedback calls use a check result from each round to inform the next, so later calls cannot start until their required observations arrive.

Track generated tokens as aggregate work and ==critical-path latency=={Parallel streams can reduce elapsed decode time even though all their generated tokens remain billable.} as the duration of dependent work. Four equally long streams can overlap if serving capacity and accelerator memory permit; their latency is then approximately the longest stream's decode time, not the sum. Queueing, prefill and test execution can change that result. A feedback chain adds checks and later prefills to its serial path.

An output ceiling leaves ==input bills and peak live state=={Repeated context increases input charges, while simultaneous streams and tests can exceed memory or sandbox capacity.} open. Each breadth request may send a fresh copy of the prompt; a feedback request may replay earlier candidates and reports. Apply the deployment's actual prefix-cache rules when pricing those inputs. Measure peak retained accelerator state and sandbox capacity separately from total tokens: concurrent streams and tests can demand more live resources even when they finish sooner.

Check whether the API counts intermediate reasoning against the same output allowance as the patch. If it does, ==reserve artifact space=={A reasoning trace that consumes the allowance can leave the runtime without a complete patch to test.} by stopping or limiting reasoning early enough to emit the required code.

For the illustrative allocation comparison, hold the prompt at 4,096 tokens and the output ceiling at 4,096 tokens. Assume 21.07 ms per output token for the reference batch-1 decode floor, input at \$3 and output at \$15 per million tokens, with no cache discounts. Omit prefill, queueing and transport; these are assumptions for the calculation, not deployment measurements.

Depth generates 4,096 tokens serially. Its decode time is 4,096 × 0.02107 = 86.3 s, and its bill is (4,096 × 3 + 4,096 × 15) / 1,000,000 = \$0.0737. Breadth runs four concurrent 1,024-token streams. At the assumed rate its decode path is 21.6 s, while four prompt copies make input 16,384 tokens. The bill is \$0.1106, about 1.5 times depth's. Serial execution of those streams would take the same 86.3 s of decode as depth. The premium is 12,288 input tokens; an eightfold larger repository context would make that extra input 98,304 tokens under the same copying assumption.

Feedback uses three 1,024-token candidates and three 1.5 s checks, each returning 340 tokens. Replaying the accumulated candidates and reports gives request inputs of 4,096, 5,460 and 6,824 tokens: 16,380 in total.

::eq[feedback-input-growth]

$$
H\,B + \bigl(O + R\bigr)\,\frac{H(H-1)}{2}
$$

Output is 3,072 tokens, leaving 1,024 of the ceiling unused. Three decode intervals plus three checks take about 69.2 s, and the model-call bill is \$0.0952. Breadth repeats the original prompt across streams; feedback grows the history across rounds.

The accompanying diagram uses a separate illustrative set of inputs and rates. Read each horizontal bar as decode time on its shared axis: breadth's four bars overlap, and the feedback bars are serial with two small check intervals. Its printed input counts, times and prices belong to that diagram's assumptions, rather than the 4,096-token-prompt calculation above.

::fig[equal-output-critical-paths]

Equal output ceilings do not imply equal bills or elapsed times. A runtime that prices only the returned patch can overlook repeated prompts and discarded streams; one that sums parallel decode durations as elapsed time can reject a useful breadth policy. Record per-call input and output usage, wall-clock spans, check durations and peak concurrent resource use, then recalculate under the actual cache and capacity rules.

If a request ends without a complete patch, inspect whether intermediate reasoning exhausted its allowance and reserve more output for the artifact. Once a policy can produce candidates within budget, the next question is whether it generates a valid one and whether its selection check can identify it.

### Separate finding a valid candidate from choosing it

A pool succeeds in two stages. Generation must first produce at least one candidate that meets the evaluation criterion. Selection must then return one of those candidates. Pass@k measures the first event across tasks and caps the success rate of any selector confined to the same k candidates and evaluated by the same criterion. Large Language Monkeys illustrates the gap on sampled math answers. For the evaluated MATH problems, coverage counts problems with any benchmark-correct sampled final answer, while majority vote grades the single answer selected by frequency. Coverage can keep rising once vote accuracy plateaus. For the evaluated repository issue tasks in SWE-bench Lite, coverage counts tasks with at least one sampled patch that passes the benchmark's execution checks. That coverage is bounded by the suite's definition of resolution. The measured rows close that gap:

::chart[coverage-vote-gap]

The chapter excerpt sketch illustrates the same divergence qualitatively. For the pool repair, group samples by behavior so that repeated timeout workarounds never stand in for distinct diagnoses.

The resource being allocated is verifier time. Each generated patch enters the same pool, but its path to a returned result has two distinct failure points: ==no passing candidate exists=={More selection effort cannot recover a passing patch that was never generated.} or a passing candidate exists and the selector overlooks it. Record both events for every task under the same acceptance criterion; their difference is the portion of covered tasks lost during selection.

For one fixed task, suppose each sample independently passes the specified check with probability p. All k samples fail with probability (1 − p)^k, so the probability that at least one passes is 1 − (1 − p)^k.

::eq[pass-at-k]

$$
\mathrm{pass}@k = 1-(1-p)^k
$$

==Task conditioning and independence=={The formula can misstate coverage when attempts share failure modes or tasks have different pass probabilities.} For a workload with easy and hard tasks, estimate coverage for each task and then average; inserting the workload's average p into the formula generally gives a different result.

A patch can pass a parser before it is eligible for an expensive execution slot. After that, agreement counts repeated answers, a learned ranker orders patches by its score, and execution checks the behavior exercised by its tests. Neither a popular answer nor the highest score establishes acceptance. Group candidates by ==behavioral differences=={Textually different patches that exercise the same workaround may provide little additional diagnostic coverage.} and reserve execution capacity for distinct approaches when that grouping is reliable.

The ceiling applies only to unchanged candidates judged against ==the same acceptance criterion=={A benchmark pass can overstate deployment coverage when the benchmark omits requirements that matter in production.} A selector that repairs or combines patches creates a different pool and needs its own evaluation.

In the illustrative eight-patch pool, seven candidates use the timeout workaround and one changes the wake-up behavior. The sealed check rejects the seven and passes the wake-up repair. Coverage for this task is therefore one: at least one candidate passes. A behavior-grouped vote selects the workaround because its group has seven members, so its selected-output result is zero. An execution-based selector that runs the sealed check on all eight can return the passing repair.

The seven circles and single square represent those illustrative candidates; their labels identify the vote winner and the sealed-check winner. The benchmark notes describe different measured outcomes, not values encoded by the dots. In a real comparison, run both policies on the same sampled pools, include every initiated task, and count covered tasks, successful selections, and covered tasks missed by each selector.

::fig[pool-coverage-and-vote]

If coverage rises while selected success stays flat, inspect the missed covered pools before buying more samples. Repeated failing approaches winning a vote suggest a selection problem; pools with no passing patch point toward generation or task understanding. Also measure the extra checking time and invalid candidates produced by each increase in pool size. A larger pool is useful only if its marginal coverage can be converted into accepted results within the available budget. That conversion depends on how trustworthy a passing verdict is.

### Price a passing verdict when valid patches are rare

A verifier answers a scoped question. Compilation checks syntax and types, an intermediate trace checks a particular claim, and a sealed outcome suite checks the finished patch against the cases it exercises. Positive predictive value depends on the mix entering the check. If p is candidate validity, r is false rejection among valid candidates, and f is false acceptance among invalid candidates, the pass probability is p(1 − r) + (1 − p)f. Precision divides the true-pass term by that total. In the sparse-pool case, 5% validity and 2% false acceptance, with an illustrative 10% false rejection rate, produce a passing pool that is about 70% valid and 30% defective. At the assumed loss and generation prices, the expected defect loss for an accepted selection is about 149 times its generation bill. Audit the cases the policy actually accepts before treating a pass as grounds to ship.

A scheduler probe can reject a patch as soon as a controlled waiting thread fails to wake, saving the remaining integration run for that candidate. If the probe takes 2 seconds and a full regression takes 30 seconds, each early rejection avoids up to 30 seconds of subsequent regression work, less any setup or scheduling overhead. A passing probe still needs the full run: it establishes behavior only for the schedule it exercises, not for every integration path. ==The checked property=={A pass supports a claim about the cases exercised by that check, not every requirement of the repair.}

Audit independently labeled patches in four cells: valid and passed, valid and rejected, invalid and passed, invalid and rejected. ==False acceptance among invalid patches=={Its denominator is all invalid patches, whereas deployment defect share uses the passing selections as its denominator.} Precision also requires verifier sensitivity, or equivalently the false-rejection rate: ==valid patches can fail the check=={Without their pass rate, prevalence and false acceptance alone do not determine the composition of passing verdicts.}

The population matters as much as the arithmetic. Uniform selection among passes has the passing pool's precision, but a ranker may favor a subset with a different defect rate. ==Audit selected passing patches=={A pool-wide precision estimate may not describe the patches the actual policy returns.} Repeat the audit when generation, search, or ranking changes the candidates reaching acceptance.

For an economic decision, compare expected defect loss per accepted selection with generation spending allocated to that same selection. ==Charge discarded attempts=={Ignoring their generation cost makes the price of an accepted patch appear artificially low.} Add verification and other relevant costs when comparing complete policies.

For the illustrative audit, start with 10,000 candidates: 500 valid and 9,500 invalid. A 10% false-rejection rate leaves 450 valid passes and 50 valid rejections. A 2% false-acceptance rate produces 190 invalid passes and 9,310 invalid rejections. Thus 640 patches pass, and uniform selection among them gives 450/640 = 70.3125% precision and 190/640 = 29.6875% defective selections.

::eq[verifier-precision]

$$
P(\mathrm{valid} \mid \mathrm{pass}) = \frac{v(1-f)}{v(1-f) + (1-v)\,a}
$$

The bar divides those 640 passes into the 450 valid and 190 defective patches; its percentages use 640 as the denominator. At an illustrative \$500 loss per defective deployment, expected defect loss is 190/640 × \$500 = \$148.4375 per selection. Dividing by the assumed \$0.995 of allocated generation spending gives about 149.2. This comparison supports considering a stronger final check, provided its cost and its effect on defects are measured on the same selection boundary.

::fig[composition-of-positive-verdicts]

Mistaking 2% false acceptance for a 2% defect share would underprice the risk of accepting a patch from this sparse pool. Check the four audit counts and sample patches returned by the actual selection policy against independent labels. If the selected defect share is too high for the task, strengthen the outcome check or change the acceptance policy, then remeasure both its errors and costs. Ranking introduces another complication: optimizing a noisy score can change which passing patches reach the final decision.

### Account for the noise that wins a ranking

Picking the highest scorer puts pressure on both random error and systematic blind spots. For N candidates of equal true quality with independent, centered Gaussian score errors of standard deviation σ, the winning error has leading scale σ√(2 ln N). That scale grows with the pool even when the generator delivers no improvement in true quality.

::eq[argmax-noise]

$$
E\!\left[\max_{i \le N} \epsilon_i\right] \approx \sigma\sqrt{2 \ln N}
$$

A candidate that exploits a checker blind spot can also receive a systematic score bonus. The Gaussian expression describes the random component under its assumptions. The presence and size of a blind-spot bonus require separate evidence. For the pool repair, keep the final regression check independent of repeated ranking and measure whether larger pools produce better repairs or merely higher scores.

The resource being allocated is evaluation effort: each additional patch creates another chance to find a repair, but also another chance for an unusually favorable scoring error. Suppose the scorer adds independent Gaussian noise to candidates of equal true quality. The largest error tends to lie near the point where the probability of one error exceeding that level is roughly 1/N. The Gaussian tail falls approximately as exp(−x²/(2σ²)); setting its order to 1/N gives x ≈ σ√(2 ln N). This is a leading scale, not the exact expected maximum for a finite pool. Actual maxima vary from pool to pool.

The ==equal-quality and independent-noise assumptions=={If candidate quality or error correlations differ, the displayed scale does not directly predict the winner’s error.} matter when interpreting a score gain. With unequal quality, the winner reflects both real quality and noise. Correlated errors also change the effective number of independent opportunities for a large error; perfectly shared noise, for example, cannot by itself change the ordering.

Now follow a patch through an outcome check that runs inputs modified by the patch itself. A patch that suppresses the failing assertion can gain a better exposed score while leaving the original waiter wake-up behavior broken. That ==repeated blind-spot bonus=={A checker weakness can systematically favor the same kind of invalid patch across many searches.} is distinct from a lucky positive noise draw. Increasing breadth may make either effect more visible, but the Gaussian model alone establishes neither the existence nor the size of the loophole.

::fig[noise-scale-by-pool-size]

Consider an illustrative scorer with σ = 0.10 score units, independent errors, and patches of equal true quality. At N = 8, the leading scale is 0.10√(2 ln 8) ≈ 0.204 score units. At N = 64, it is 0.10√(2 ln 64) ≈ 0.288. The curve plots that scale against candidate count on a logarithmic horizontal axis; the labeled points identify these two calculations. Neither value is a measured repair improvement or an exact finite-pool expectation.

Run the ranking process at each breadth and compare its winning scores with quality assessed on a sealed regression suite. Keep that suite ==independent of ranking and search=={Repeatedly using its results to choose patches would make it another optimization target.} and apply it under the same conditions to winners from both pool sizes. A score increase of this order calls for that audit before buying more breadth; it does not by itself prove that the increase is noise.

If the exposed score rises while sealed-suite quality stays flat, inspect the selected failures rather than declaring the larger pool better. Failures concentrated around suppressed assertions support investigating a checker blind spot; scattered failures can also arise from noise or other weaknesses. Individual score errors can average to zero while maximum selection favors positive errors, so calibration on unselected candidates is insufficient evidence for selected winners.

Strengthen the affected check, preserve an independent final evaluation, and measure again. An unverified top scorer remains an unverified candidate. The next step is to retain the observations and artifact identities needed to revise a repair without treating an old verdict as proof about new code.

### Revise the artifacts that depend on a refuted premise

A revisable candidate plan is a directed acyclic graph of proposed artifacts and their prerequisites. When the schedule probe refutes the timeout diagnosis, traverse edges from that diagnosis to the patch, test choices, and claims that depended on it. Keep independent work, such as a review of the public API contract. A recorded passing test for a prior patch remains a true observation about that patch. Its relevance to the active candidate expires when the code digest or another test precondition changes. Match observations to their source revision, patch digest, suite and environment, then rebuild only the affected work. A new premise that changes downstream interfaces calls for a wider rebuild than a local correction with stable prerequisites.

The runtime spends generation and test time on artifacts: a diagnosis, a patch, a selected check and an acceptance claim. Draw an edge from each required input to the artifact that relies on it. When evidence refutes a premise, follow outgoing edges and mark reachable dependents for review. A node with several prerequisites still needs review when any one required input loses support; its other inputs may remain valid and useful.

The ==dependency edges=={A missing edge can leave a downstream conclusion looking supported after one of its assumptions has failed.} must include less obvious interface assumptions. For example, API compatibility notes that rely on an unchanged helper signature depend on that signature as well as the public declaration. If a replacement patch changes it, retaining the notes without review would be unsound.

A ==stale observation=={A past pass remains evidence about the tested artifact but does not certify a different artifact.} is different from a refuted premise. Record the source revision, patch digest, suite version and behavior-relevant environment or schedule alongside each result. A matching record can support reuse; a changed precondition calls for a new check, even though the old result remains in the history.

If a replacement preserves the prerequisites used downstream, revalidate the affected dependents locally. If it changes interfaces or assumptions shared by several branches, rebuild that downstream subgraph. The ==scope of replacement=={Changed downstream assumptions widen the work that must be regenerated or checked.} determines how much prior work can be kept.

The waiter-and-return trace reports an idle connection entering the pool while a worker remains blocked past the notification point. Use that observation to retire the timeout diagnosis. Mark its timeout edit and the tests selected specifically for that edit for replacement; the acceptance claim tied to the old patch digest cannot certify the next candidate.

Keep the public API review if its recorded prerequisites still match, along with the reusable harness definition. Use the trace and retained constraints to draft a wake-up repair. Record its new digest and run the harness against that digest in the relevant environment. Only then can the resulting pass support a claim about the new candidate. If the repair changes a helper signature used by the API review, revisit that review too.

A prior green test attached to the old digest is a warning sign if a report presents it as the new patch’s result. Compare the result’s provenance with the active source, patch, suite and environment; rerun the check when they differ. This prevents a stale pass from authorizing an untested edit without falsely claiming the old observation was wrong.

Each further revision should respond to a concrete observation. Record attempted diagnoses and patch identities so that ==repeated revisions=={A return to an already tested candidate can consume the remaining allowance without adding evidence.} are visible. Stop when there is no material new evidence, no meaningful plan change, or no allowance left. Accurate dependencies make selective rebuilding possible; the next question is how early to prune work that is unlikely to justify its remaining cost.

::fig[timeout-plan-invalidation]

### Prune early enough to control search growth

Flat sampling spends a full rollout on every candidate it checks. A beam keeps a limited set of promising partial candidates, and a tree policy can choose which prefixes to extend or probe. Step checks trade the cost of checking a partial state against the future work they can avoid. If each retained node proposes b extensions and each child has rejection probability r, the expected branching factor is b(1 − r). At b = 5 and r = 0.68, the expected branching factor is 1.6,

::eq[effective-branching]

$$
b_{\mathrm{eff}} = b\,(1-r)
$$

so level width still grows geometrically under the worked model. Critical rejection is 1 − 1/5 = 0.8, where expected width stays flat. The expectation gives a growth diagnostic. A width cap and reserved resources provide operational bounds.

The resource at risk is the work and live state needed to explore competing repair hypotheses. In end-only sampling, each hypothesis becomes a complete patch before a test can reject it. A step check can instead inspect a partial patch after a meaningful operation, such as changing how a blocked connection is awakened. A fixed-width beam scores the surviving partial patches and carries only its best few into the next step. A tree policy can allocate further probes or extensions unevenly, but its scoring and bookkeeping must save more work than they consume.

Place a check at a ==decision-bearing step=={A check pays for itself when the downstream work it avoids is worth more than the check and any useful branches it wrongly rejects.} Checking every small edit can serialize generation behind frequent scoring. Waiting until the complete patch wastes more work on a bad premise. A weak check introduces the opposite failure: it can discard a partial patch that would have become valid after a later edit. Measure that loss on prefixes the actual search policy visits, not just on an arbitrary collection of completed patches.

For the constant-rejection model, the ==critical rejection probability is 0.8=={With five proposals per retained node, rejecting 80% leaves an expected one child per parent, the critical branching factor.} The probability is a fraction of proposed children; the branching factor is the expected count that survives. Neither is a hard limit on a particular frontier.

Each child must also inherit an identifiable state. Fork its mutable workspace from its parent revision, isolate sibling files and process state, and bind the probe result to the snapshot it exercised. This ==branch-specific evidence=={A passing check is attributable to a candidate only when it ran against that candidate's state.} Otherwise one branch can change a file or process while another is being checked, making both pruning and later reproduction unreliable.

Use the illustrative assumptions in the core: one root, five proposed children per retained node, and independent rejection probability 0.68 at every step. Multiplying by 1.6 at each level gives expected retained populations of 1, 1.6, 2.56 and 4.096 at depths zero through three. Their sum is 9.256 expected retained node appearances, including the root. These fractional values are averages across searches, not fractions of a node in one run.

The runtime does more work than that retained total suggests. Parents at depths zero, one and two propose and check 5 × (1 + 1.6 + 2.56) = 25.8 children in expectation through depth three, including rejected children. At 0.80 rejection, the expected retained population stays at one per level, while five children per level still need to be proposed and checked.

In the illustrated repair, run the wake-up probe on the timeout branch before generating its full patch. If that branch's snapshot fails a check that rules out its premise, prune it and charge the probe and partial generation to the task. On the chart, depth is horizontal and expected retained nodes are vertical; the 68% line rises to about 4.10 at depth three, while the 80% line stays at 1.00.

::fig[branching-at-critical-rejection]

Rejecting most children does not guarantee a shrinking search: the number proposed per parent matters too. Mistaking 68% rejection for contraction could lead an operator to remove the beam cap, only to exhaust memory or tokens as the expected frontier grows.

Track ==retained width, proposed work and peak expansion state separately=={An expected frontier width does not bound a burst or account for rejected children and their checks.} Compare observed rejection and valid-branch loss at each visited step with the model, and inspect whether peak state includes all simultaneous extensions, caches and parent pointers. Keep depth and width limits for bursts and dependent outcomes that the expectation does not characterize. The next admission decision must also reserve the resources needed to finish and verify any branch allowed to continue.

### Reserve the work before launching another branch

A search runtime keeps four separate accounts. Money is the bill across calls and checks. Physical work is recorded in units such as input tokens, output tokens, scorer passes, and test runs. Wall time follows the longest chain of dependent work, including queueing and checks. Live state is the simultaneous footprint of retained streams, frontier artifacts, and sandbox processes. Before dispatch, reserve each call's maximum allowed output and the associated scorer, check, time, and capacity it needs to yield an eligible result. Apply hard constraints to admission and deadline eligibility first. Return a timely verified pass if the objective is satisficing. When no eligible pass exists, stop if no action fits or if the expected gain from the next feasible action fails to justify its cost.

A scheduler deciding whether to extend a repair branch needs a balance for each scarce resource. Output tokens are counted in tokens; sandbox capacity may be counted in concurrent processes; elapsed time is counted in seconds. The ==limiting account=={The first account whose remaining allowance cannot cover the proposed work prevents admission, even when other accounts have room.} A dollar total is useful for billing, but cannot establish that a worker slot or a deadline is available.

Before dispatch, add the call's maximum output allowance and its required scoring and test capacity to the committed amounts. ==Open reservations are commitments, not settled usage=={Keeping them visible prevents concurrent calls from each spending the same remaining allowance.} When a call settles, charge its actual usage and release the unused reservation. A discarded branch remains in the task's bill, and cancellation does not free a remote commitment until the runtime knows the capacity has actually been released.

The reservation must cover the ==path through verification=={A generated patch is not eligible for return until its required check can finish within the deadline.} Independent branches can overlap when workers and accounts permit; a probe whose result gates the next edit is sequential with that edit. Estimate the entire dependent path conservatively or enforce a dependable execution limit, then check production latency tails to see how often the estimate covers queueing, generation and tests.

On each update, first remove actions that violate hard resource or deadline constraints and determine which completed passes arrived in time. Under a satisficing objective, return a timely verified pass. Otherwise consider another feasible action only if its expected gain justifies its cost. ==Stopping for exhaustion differs from stopping on success=={Running out of room for new work does not invalidate a verified pass already received before the deadline.} If no pass exists when no action fits, report failure rather than treating the highest-scored unverified patch as accepted.

Take the illustrative state at 54 seconds of a 75-second deadline: 21 seconds remain and 1,536 output tokens are unreserved. Two calls capped at 800 output tokens each would commit 1,600 tokens, so they cannot both be admitted against that account.

For one 800-token call, generation at 20 milliseconds per token takes 16 seconds. Adding 2 seconds of queueing and 4 seconds for the check gives 22 seconds, one second beyond the remaining time. A 600-token call takes 12 seconds to generate; the same queue and check bring its path to 18 seconds, leaving 3 seconds of margin. Admit that call only if its monetary, scorer and live-state reservations also fit.

If it passes at 72 seconds, the result is timely and can be returned under the satisficing policy, even if there is then too little budget or time to launch another branch.

A bill inspected only after calls return hides their simultaneous commitments. If several workers each see the same unreserved balance, they can all dispatch and later settle above the ceiling. The observable symptom is settled usage plus outstanding reservations exceeding an account limit, or a supposedly timely patch arriving without enough time for its check.

Instrument admission, settlement and cancellation separately, and compare predicted completion times with observed end-to-end latency tails. Tighten reservations or concurrency when the account limit is breached; adjust the time allowance when verification routinely finishes later than predicted. These controls make the subsequent comparison of operating points meaningful: acceptance rate and cost must include every initiated attempt, including failed and timed-out work.

### Choose an operating point under a 75-second deadline

In the stipulated software-repair comparison, the acceptance boundary is a sealed regression-suite pass within 75 seconds, and every initiated task counts. A single attempt passes 40% at \$0.053 per pass. Eight independent attempts admitted concurrently pass 98.3% at \$0.172 per pass

::eq[cost-per-acceptance]

$$
C_{\mathrm{eff}} = \frac{\text{cost of all initiated attempts}}{\text{accepted tasks}}
$$

::chart[policy-cost-per-pass]

When the required checks also fit, Feedback passes 61% at \$0.059 per pass when one revision can follow an initial failure. At 30 seconds per complete round, two rounds fit and a third would finish after the deadline. The single attempt buys the cheapest accepted repairs on average, breadth buys the highest acceptance rate, and feedback buys an intermediate rate near the single attempt's cost per pass. Use feedback if the required rate fits its operating point, breadth if a higher required rate justifies the additional spend, and the single attempt if 40% is sufficient and cost is the priority. These results are from a stipulated scenario. The deployment choice turns on measured timely acceptance, total spend, and the reliability of the acceptance check for each feasible policy.

The scarce resources are worker time, checker capacity and money spent before a repair is accepted. For a controlled comparison, send the same task distribution to each policy with the model, serving setup, tools, suite and deadline held fixed. If the procurement decision also changes the model or infrastructure, evaluate each complete stack separately; otherwise a difference attributed to deliberation may come from the stack itself.

==Set the acceptance target first=={The cheapest policy that misses a required service level is not a feasible operating point.} Then measure each policy over initiated tasks, including failures, timeouts and work cancelled at the deadline. ==Keep the acceptance boundary and denominator fixed=={Changing either one can make policies appear different even when their actual outcomes are comparable.} Timely acceptance is on-time suite passes divided by initiated tasks; spend per pass is all policy spending divided by on-time passes.

Eight attempts help only if the service can admit and check them in time. ==Test independence and actual admission=={Correlated failures or queued checks can make the nominal eight-draw prediction too optimistic.} Even independently sampled candidates share model blind spots, so estimate breadth outcomes per task before averaging across a workload. Record generator and checker latency together under load, including the capacity needed to run the suite.

Feedback spends a second round only after the first fails. ==Measure rescue conditional on failure and available time=={A revision that succeeds when run has no value for the deadline if it cannot finish its check in time.} Track both the fraction of initial failures with a revision that fits and the fraction of those revisions that pass. Finally, ==distinguish average from marginal cost=={Average spend prices a policy's accepted repairs, while marginal spend prices the extra repairs obtained by upgrading.}

For an illustrative task, take the stipulated 0.40 first-attempt pass probability. Eight independent attempts, all admitted concurrently and checked in time, fail together with probability 0.60⁸. Their chance of at least one pass is therefore 1 − 0.60⁸ = 0.98320384. If a revision rescues 35% of initial failures and always fits, feedback passes with probability 0.40 + 0.60 × 0.35 = 0.61.

Multiply each stipulated cost per pass by its acceptance probability to recover approximate spend per initiated task: \$0.053 × 0.40 = \$0.0212 for single, \$0.059 × 0.61 = \$0.0360 for feedback, and \$0.172 × 0.9832 = \$0.1691 for breadth. These are illustrative expected amounts, not measurements.

The horizontal labels give the fraction of initiated tasks accepted on time; the vertical labels give dollars per accepted pass. At a 60% minimum, feedback meets the requirement at the lower cost per pass. At 95%, breadth is the feasible choice among these three. The upgrade from feedback to breadth spends approximately (\$0.1691 − \$0.0360) / (0.9832 − 0.61) = \$0.357 per additional timely acceptance. Compare that price with the value of another timely repair, or with a mandatory service target.

::fig[deadline-policy-operating-points]

Choosing breadth solely because it has the highest pass rate can buy repairs at a price the service does not need to pay. Conversely, choosing feedback from its average cost alone can miss a required acceptance rate. Check both the on-time acceptance fraction and the total bill for the same initiated cohort, then inspect admission, queueing and check completion under representative load. If fewer than eight attempts actually complete, use the observed operating point rather than the independent-draw projection.

A suite pass is also a proxy for a deployable fix. Audit accepted repairs against a stronger independent standard, especially for the candidates each policy selects; if false acceptance differs by policy, revise the comparison or strengthen the check. Once the operating point is measured, the next question is which search idea addresses the bottleneck revealed by that evidence.

### Reuse search ideas when their evidence still applies

Claude Shannon's chess design separated generating moves from evaluating positions, a distinction that reappears when repair generation and selection are measured separately. Later game-tree methods, including Monte Carlo tree search, allocated more trials to selected branches. STRIPS and PLANEX tied plans to preconditions that observations could overturn, while truth maintenance systems and make made dependency-directed updates explicit. Program synthesis supplied pass@k as a way to measure the reach of repeated sampling. Learned math verifiers ranked sampled solutions, chain-of-thought prompting extended depth within a call, and self-consistency used agreement across samples. For the pool repair, each idea earns its place by addressing a different failure: missed hypotheses, weak selection, stale premises, or wasted work before an inevitable rejection.

A repair generator extends a candidate much as a chess program generates a legal move; a scorer estimates which resulting candidate is promising. A sealed execution check adds evidence about behavior on its tests, although it cannot establish every property of the repair. ==Identify the bottleneck before borrowing a technique=={More exploration cannot recover a valid patch already in the pool if the selector consistently ranks it too low.}

A dependency graph supports a different operation. Suppose a plan assumes pool acquisition times out and derives a timeout workaround from that premise. A runtime trace instead indicates a missed wake-up. Mark the timeout premise and its dependent diagnosis, patch and validation claims stale; revisit those descendants while retaining independently verified work. ==Check the evidence each method needs=={A plan cannot be revised reliably from an observation that does not distinguish its competing premises.}

Assume, illustratively, that the candidate pool already contains a valid wake-up fix for most tasks, but the scorer frequently prefers timeout workarounds. The chess analogy directs effort toward evaluation rather than more generation. Measure selector accuracy as the fraction of tasks with an available valid patch on which the selector actually chooses one.

After a trace overturns the timeout premise, the make analogy directs a dependency update: regenerate or recheck the diagnosis and artifacts that relied on it, and count the verified work that survives. Those measurements distinguish a scoring improvement from savings due to revision reuse.

A game-search technique is not evidence that a repair will improve: its value depends on what the task exposes and what its checker can discriminate. If coverage is high but selection is weak, adding branches may increase cost while repeatedly choosing the wrong repair. Test coverage and selector accuracy separately; improve the scorer or execution checks when valid candidates are present but overlooked. If a new trace invalidates a premise, refresh its descendants before trusting their conclusions.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Elapsed-time ratio | 21.6 s / 0.040 s = 540 | Compare the illustrative explanation time with execution of the prepared probe, excluding uncharged setup. |
| Model-call token charge | (input tokens × input price per million + output tokens × output price per million) / 1,000,000 | Price all calls under the stated token rates, adjusting billed input for actual cache rules. |
| Coverage for one fixed task | 1 − (1 − p)^k, assuming k independent attempts each pass the same criterion with probability p | Estimate the probability that the pool contains at least one passing candidate; average task-level coverage across a heterogeneous workload. |
| Precision of a passing verdict | p(1 − r) / [p(1 − r) + (1 − p)f], assuming a nonzero pass probability; p is validity prevalence, r is false rejection, and f is false acceptance | Calculate the valid share of passing candidates for the audited population. |
| Leading scale of the maximum scoring error | σ√(2 ln N) score units, for N equal-quality candidates with independent centered Gaussian errors of standard deviation σ; large-N approximation | Estimate the scale of winner inflation before interpreting a higher selected score. |
| Dependency invalidation set | Desc(v) = {u : a directed path runs from v to u} | Identify downstream artifacts requiring review when prerequisite v loses support. |
| Expected generated children through depth d | b × Σ from i = 0 to d − 1 of [b(1 − r)]ⁱ; constant b and independent rejection probability r | Account for proposed children, including those rejected before joining the retained frontier. |
| Sequential path duration | queue time + output tokens × seconds per token + check time | Compare the complete generation-to-verification path with the time remaining before admission. |
| Policy cost per on-time accepted repair | Total spend on initiated tasks ÷ number of on-time accepted repairs, in dollars per pass | Compare average economics while charging failed, timed-out and cancelled work. |

## Glossary

- **Test-time deliberation**: Bounded computation and checking performed during one decision to improve the artifact the runtime returns.
- **Rollout**: One bounded candidate-generation path that may interleave generation, observation, and verification.
- **Depth**: Sequential model computation spent developing one candidate.
- **Breadth**: Sampling multiple candidate paths, with concurrency when serving capacity permits.
- **Feedback**: Using an observation from an executed check to inform a later generation or revision.
- **Critical path**: The longest dependency chain controlling elapsed completion time, including any waits along that chain.
- **Pass@k**: The probability that at least one of k sampled candidates for a task passes the specified evaluation.
- **Outcome check**: A check of a complete candidate against a specified external criterion.
- **Step check**: A check of an intermediate claim, prerequisite, or partial candidate state.
- **False acceptance rate**: The fraction of invalid candidates that receive a positive verdict.
- **Precision**: The fraction of positive verdicts that belong to genuinely valid candidates.
- **Selection pressure**: The tendency of optimization against a scorer to favor high score errors or candidates that benefit from its blind spots.
- **Evidence provenance**: The artifact identities, check configuration, and relevant execution conditions that give an observation its scope.
- **Effective branching factor**: The expected number of retained children produced per retained parent after step checks.
- **Satisficing**: Stopping once an eligible candidate meets the stated acceptance threshold.
- **Pareto frontier**: The feasible policies for which improving one relevant outcome requires giving up ground on another.

## → Ben's world

- The depth axis is measured on this machine, not theorized: ==qwen3.8-27b with thinking enabled scores 94.7 against 69.1 without=={From the local LLM benchmark harness: think:true, reasoning_effort:medium buys +25.6 points at roughly 31 versus 50 tokens per second, and a mean task now emits 4,417 output tokens over 144 seconds. Extra generation raised verified acceptance because the harness tasks bottleneck on reasoning; the same spend on a task bottlenecked on missing runtime evidence would buy nothing.} The harness's behavioral checks make that score verified acceptance rather than a self-report.
- Add a schedule-controlled wake-up probe before allocating tokens to a connection-pool patch, and record preparation and execution time separately.
- Instrument per-task candidate availability, selector recovery given availability, and audited validity after acceptance to locate the stage limiting repair quality.
- Store plan dependencies and patch-bound evidence so a revision can preserve API work and invalidate checks tied to a discarded patch.
- Set separate dollar, work, deadline, and live-state limits for search. Reserve generation and verification capacity together before admitting a branch.
- Run a matched production-load comparison of single attempt, breadth, and feedback. Select the least costly feasible policy for the required timely acceptance rate.

## Open questions

- Under representative serving and sandbox load, what fraction of tasks actually admits and evaluates all eight candidates by 75 seconds?
- Among initial failures, which observed trace features predict a successful feedback revision within the remaining time?
- How does independently audited precision change as ranking pressure grows, and which blind spots account for the change?
- Which intermediate checks save end-to-end work after accounting for check latency and the loss of branches that would have produced valid repairs?
- Which additional thread schedules and regressions predict defects that the current sealed suite misses?
