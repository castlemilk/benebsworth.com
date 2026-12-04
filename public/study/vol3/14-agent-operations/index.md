---
title: "Operating Agents — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/14_agent_operations/14_agent_operations.html"
canonical_url: "https://benebsworth.com/study/vol3/14-agent-operations/"
---

# Operating Agents: Study Packet

A repair agent's candidate fails one trial when its search result arrives silently truncated, and the runtime refuses the out-of-scope rewrite the starved model then proposes. The team keeps the trace, fixes the observation adapter, and watches twenty clean continuations pass. Yet the paired cohort interval still crosses the degradation tolerance, the clean runs still permit a one-in-six failure rate, and a 5 percent canary needs the same 45 labeled tasks as a full rollout before its monitor can decide. What does each piece of evidence actually establish, and what does the release gate finally say?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/14_agent_operations/14_agent_operations.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When the lower bound of the paired acceptance difference crosses the allowed loss, the candidate stays out of production. On 150 paired tasks, candidate_v2’s interval of −3.2 to +11.1 percentage points crosses the −2-point tolerance, so baseline_v1 stays in production. The trace explains how a silently truncated search and a refused rewrite unfolded in one connection-pool trial. Twenty clean continuations support the paginated adapter on one saved prefix, with a 95 percent upper failure bound of about 16 percent. A future canary would need about 45 labeled tasks in expectation under the specified degradation at any allocation. Each result governs a different decision, and the release gate requires every declared predicate to pass.

## Guided notes

### Keep recovery, diagnosis, and counting intact

The original paired comparison asks how candidate_v2 as submitted performs against baseline_v1 on the same sampled repair tasks. The candidate accepted more tasks, but the uncertainty leaves room for a loss beyond the declared tolerance. The connection-pool failure raises a different question about what the agent saw and did on one trial. Its search response ended mid-excerpt without a truncation notice. The next model response proposed a rewrite outside the permitted scope, and the runtime refused it before dispatch.

Three records serve this investigation. The unsampled durable recovery log holds acknowledged transitions and input artifact references so a worker can reconstruct execution state after a crash. The diagnostic trace joins spans across model calls, tools, and verifiers to show where time or information was lost. Collectors may sample or drop those spans. The accounting record registers every admitted trial and tracks its verdict, pending checks, and resource settlement even when spans disappear. A shared operation identifier lets engineers join these records while preserving their different guarantees.

Admission creates a trial in accounting before the agent starts work. When the runtime accepts a tool proposal, it assigns a logical operation ID and records the dispatch attempt. An acknowledgement adds durable evidence of the transition; an outcome may arrive later. If the worker crashes between dispatch and outcome, **acknowledged durable history** *(why it matters: Recovery can reconstruct known state without assuming that an unrecorded outcome means the operation did not run.)* lets a replacement worker restore the trial and reconcile the operation with the tool or operation table before retrying. That check matters when a repeated call could produce a second side effect.

The same ID joins diagnostic evidence, but it does not make every pipeline complete. To investigate this incident, the join needs the trial and fixture versions, effective candidate configuration, operation and retry attempt, observation limit and truncation flag, and scope-check result. It must also distinguish a **proposed rewrite from a dispatched operation** *(why it matters: A refused proposal records an attempted action without establishing that the tool changed a file.)* The search output and the exact input delivered to the model need accessible artifact references if investigators are to inspect what the model actually received; a hash alone cannot recover missing bytes.

Suppose the collector drops the search and model spans after recording the runtime’s refusal. Durable history still identifies the acknowledged transitions and input references available for reconstruction. Recovery checks the operation state before retrying any uncertain tool attempt. Investigators can see the refusal but mark the missing spans as a diagnostic gap; the shared ID cannot restore their contents.

For the trial associated with ws_r19, an immediate assertion may already have failed while the final verifier verdict remains pending. Accounting retains the admitted trial, then attaches the later verdict to that same identity. Resource settlement may follow separately when usage and any unresolved liability are known.

Treating a join key as a delivery guarantee would make the missing spans look like proof that no search or model call occurred, or tempt an analyst to exclude the trial from a failure rate. Check the collector’s drop indicators against the accounting entry and durable transitions. Keep **the admitted trial in the denominator** *(why it matters: A missing trace or late label does not erase an admitted trial, although its final outcome may still be pending.)* and report the missing detail and pending status. Once the available spans are joined, their timing can help locate elapsed work, subject to their capture limits.

### Find which work controls elapsed time

A span records a bounded operation with an identity, start and end times, attributes, and optional timed events. Its parent and links help reconstruct the dependency graph. In the illustrative repair timing, retrieval runs from 0 to 0.2 seconds and planning runs from 0.2 to 3.2. Tests run from 3.2 to 9.2 while lint runs from 3.2 to 5.2. Synthesis waits for both and runs from 9.7 to 11.7. Summing the five leaf spans gives 13.2 seconds because that sum counts both overlapping branches. Retrieval, planning, tests, and synthesis account for 11.2 seconds on the critical path. The observed wall time also includes an unattributed 0.5 seconds before synthesis.

**Eq 1 · Elapsed time on the critical path**
$$
T_{\mathrm{wall}} = T_{\mathrm{crit}} + T_{\mathrm{gap}} \neq \textstyle\sum_{i} d_i
$$

Causal links matter when work crosses hosts. Lamport’s happened-before relation gives a partial order from recorded causal relationships. X-Trace illustrates how propagated task context preserves links across protocol layers. Use dispatch and completion links to establish dependencies, and align clocks before using cross-host timestamps to infer overlap or allocate a gap.

Elapsed time is measured from the first start to the last finish: 11.7 − 0 = 11.7 seconds in this illustration. The **sum of leaf durations** *(why it matters: Summed work can exceed elapsed time when operations overlap, so it is not a substitute for wall time.)* is useful for describing recorded work, but tests and lint run concurrently. Adding an enclosing parent span would count its children again, including their overlap.

Follow the dependency graph instead. Retrieval precedes planning; planning releases both checks; synthesis waits for both. The longer check controls that join. The leaf durations on the critical branch total 0.2 + 3.0 + 6.0 + 2.0 = 11.2 seconds, leaving 0.5 seconds between the last check’s completion and synthesis. The spans do not say whether that gap is queueing, scheduling, transport, or other work.

Across hosts, **causal links and clock alignment** *(why it matters: A dispatch-to-completion link establishes a dependency, while an alignment model is needed to interpret timestamp overlap across clocks.)* answer different questions. A link can establish that completion follows dispatch even when clock offsets make their displayed timestamps misleading.

In the illustrative faster-test case, keep retrieval at 0.2 seconds, planning at 3.0 seconds, lint at 2.0 seconds, synthesis at 2.0 seconds, and the post-join gap at 0.5 seconds. Tests start with lint at 3.2 seconds but now finish at 4.2. Lint finishes at 5.2, so **the critical branch moves to lint** *(why it matters: Further test acceleration alone cannot move the join earlier while lint remains slower.)* Synthesis starts at 5.7 and ends at 7.7 seconds. The five-second test reduction therefore saves four seconds of wall time.

The two timelines share a seconds scale from 0 to 12. Their labeled bars locate each operation; the dashed segment marks the unattributed half-second gap. Compare the ends of the test and lint bars to see which one controls each join.

![The bottleneck moves from tests to lint](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/repair-critical-path.svg)

*The illustrative timelines use a common seconds scale. The baseline wall time is 11.7 s, including a 0.5 s unattributed gap. With tests shortened to 1 s, lint controls the join and wall time falls to 7.7 s.*
A team that credits all five seconds of test improvement to the end-to-end result could overstate the benefit and keep optimizing the wrong branch. Compare check completion times and recompute the join after each proposed change. To explain the remaining gap, add events around queue admission, scheduling, serialization, and dispatch, then check their clock alignment; its position alone does not identify its cause. The value of that added detail also depends on whether the trace is retained long enough to inspect.

### Budget diagnostic storage around the verdict window

Head sampling decides at admission, before a task’s outcome is known. With independent inclusion probability 0.10, the chance of retaining no detailed trace after five occurrences of a failure mode is 0.9⁵, about 59 percent. At 50 occurrences it falls to about 0.5 percent. Dapper’s first production system traced one request in 1,024 across its production request stream. That historical sampling rate describes capture volume and gives little assurance that any particular rare failure was captured.

**Eq 2 · Head-sampling miss probability**
$$
P_{\mathrm{miss}} = (1 - \theta)^{k}
$$

Verdict-aware tail selection stages permitted trace bodies until a conclusive verdict or a declared selection boundary. In the illustrative fleet of 10,000 trials an hour over 24 hours with 1.4 MB per body, retaining every body costs 336 GB per day in decimal units. A 5 percent head sample costs 16.8 GB in expectation. With 5 percent of trials assumed failed or unresolved and a 2 percent sample of ordinary accepted controls, tail selection costs 23.184 GB per day. The policy retains every failed or unresolved body available at selection, so buffer survival and reliable delivery are part of its guarantee. If a late regression on ws_r19 arrives after eviction, accounting still records the verdict and the loss of diagnostic detail.

Capture the structured evidence needed to identify the defective boundary, such as sizes, truncation metadata, and artifact references. Redaction reduces disclosure and can change the bytes, formatting, or tokens that caused the incident. Record that change when judging replay fidelity.

A trace body occupies diagnostic storage from capture until the retention decision, but the task verdict may arrive after execution ends. The admission sampler cannot know that verdict. Its miss calculation applies to **occurrences of the failure mode** *(why it matters: The miss probability is valid only when each occurrence has the stated independent chance of inclusion.)* Correlated sampling decisions or dropped telemetry can make the actual chance of losing every example different.

A verdict-aware selector instead stages each permitted body and joins it to the accounting record at a declared boundary. **Provisional buffer capacity and retained storage** *(why it matters: The buffer must hold bodies awaiting selection even when most will later be discarded.)* Size the window against observed verifier delays and the buffer against the arrivals it must hold during that window, including bursts. At selection, keep failed, pending and unknown trials, plus a random sample of ordinary accepted trials. Record overflow, ingest loss, policy version and inclusion probability; calculate population failure rates from complete accounting, not the deliberately biased retained collection.

A verdict arriving **after its body is evicted** *(why it matters: Accounting can still count the outcome, but the missing body cannot explain its execution.)* Monitor both late verdicts and lost bodies when choosing the window. Longer staging improves the chance of joining a verdict to its trace but consumes more temporary capacity.

Avoid copying the accumulated context into every call record when permitted artifact references and boundary metadata will identify the relevant input. Keep necessary raw bytes under restricted access with an expiry. A **redacted replay fixture** *(why it matters: It can test behavior on sanitized content but cannot establish behavior on the original byte sequence if redaction changed it.)* When exact serialization matters, preserve authorized byte-faithful evidence for the necessary period and record any transformation.

For the illustrative fleet, 10,000 trials per hour for 24 hours produce 240,000 bodies. At 1.4 MB each, full retention uses 336 GB per day. The assumed 5 percent failed or unresolved population reserves 16.8 GB. Sampling 2 percent of the remaining 95 percent adds 336 × 0.95 × 0.02 = 6.384 GB, for 23.184 GB per day.

Each additional percentage point of accepted-control sampling costs 336 × 0.95 × 0.01 = 3.192 GB per day. Under a 20 GB retained-storage cap, the 16.8 GB floor leaves 3.2 GB, enough for about a 1 percent control sample at the assumed volume. The cost panel labels these daily totals; its verdict-aware bar combines the floor and controls. The separate miss panel reads the probability of retaining no example at a 10 percent independent head-sampling rate. Fund the staging buffer separately before adopting the policy.

![Tail retention buys coverage of failed and pending trials](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/retention-cost-and-misses.svg)

*The cost panel uses the illustrative fleet and decimal GB. Tail selection includes failed and pending trials plus sampled accepted controls. The miss panel assumes independent 10 percent head sampling. Dapper’s first production system sampled one in 1,024 requests, a historical capture rate with no verdict condition.*
The two 16.8 GB figures have different coverage: the head sample spends that amount in expectation across all trials, while the assumed tail floor reserves it for failed and unresolved bodies available to the selector. Treating them as equivalent could leave an investigator with no example of a rare defect.

Check the accounting-to-trace join for late verdicts, buffer evictions and delivery losses, then adjust the window or capacity where losses exceed the diagnostic requirement. Compare retained failures with sampled accepted controls before treating a step as anomalous. A surviving trace can then provide a saved boundary for an intervention, provided its replay inputs and any redactions are understood.

### Test the truncation hypothesis from a saved prefix

In the connection-pool incident, comparing the search tool’s raw output with the delivered envelope establishes that the adapter cut the excerpt without the required notice. The model then proposed an out-of-scope rewrite. The recorded refusal establishes that the runtime intercepted that proposal before dispatch. To test whether better observation delivery changes repair outcomes, branch from the same saved prefix immediately before delivery and vary the interface while holding the model, fixture, verifier, permissions, and budgets fixed.

In the hypothetical diagnostic comparison, each interface gets 20 continuations from that one prefix. The original interface yields 1 accepted repair and 19 forbidden proposals. Warning-only yields 8 accepted repairs and 12 budget stops, with zero forbidden proposals. Pagination yields 20 accepted repairs. The warning changes the failure mode and leaves many repairs unfinished. Pagination supports the interface change on this fixture. With zero failures in 20 continuations, the nominal 95 percent Wilson upper failure bound is still about 16 percent. Under the same binomial assumptions, a bound of at most 5 percent takes 73 consecutive clean runs. Those runs would still describe the continuation setup, so broader effectiveness needs independent tasks and environments.

The retained trajectory supports several distinct operations. Time-travel replay reconstructs the state visible at the saved boundary and helps inspect what the model received. Harness regression replay sends matched recorded requests through the serialization and policy machinery to check its handling. A controlled continuation starts from the saved prefix and measures outcomes after an interface intervention. The **confirmed missing notice** *(why it matters: It establishes an adapter contract violation but does not establish which repair a complete observation would have produced.)*

A recorded response belongs to the request that produced it. **Match the request before serving a recording** *(why it matters: Returning a response to a different request can create a trajectory that the real interface could not produce.)* If the revised model asks for a next page, serve it from a compatible paginated fixture or an isolated environment implementing that interface; do not substitute the original single response as though it answered the new request.

Before running branches, declare the checkpoint, interface change, fixed model configuration, fixture, verifier, permissions and budgets, as well as the repetition plan. Record accepted repairs, forbidden proposals, forbidden dispatches, budget stops and unavailable assessments separately. **No forbidden proposal** *(why it matters: A run can avoid that proposal and still fail to complete an accepted repair.)* Keep the admission guard active so a proposal and an external effect remain distinguishable.

First exercise deterministic adapter cases for complete, truncated and paginated inputs, including the required notice. Then run end-to-end repairs through the full verifier. Repeated continuations share a prefix and environment: **the Wilson bound describes that continuation setup** *(why it matters: Dependence or shared conditions can make a binomial interval unsuitable and prevent transfer to a broader task population.)* Independent tasks and environments are needed to assess that broader population.

For the illustrative paginated branch, count a failure as any continuation that does not reach an accepted repair. With zero failures in 20 runs, the nominal two-sided 95 percent Wilson upper endpoint is 1.96² / (20 + 1.96²) = 0.161, or about 16 percent, under independent binomial trials with a common failure probability.

**Eq 3 · Wilson upper bound after zero failures**
$$
u = \frac{z^{2}}{n + z^{2}}
$$

To make that endpoint no greater than 5 percent with zero failures, solve 1.96² / (n + 1.96²) ≤ 0.05. This requires n ≥ 1.96² × 19 = 72.9904, so 73 consecutive clean runs are needed. The 20 clean continuations support proceeding to broader testing; they do not establish a failure rate below 5 percent or establish performance on unrelated repairs.

The warning-only branch removes forbidden proposals in the illustrative runs, but 12 of 20 stop at the budget limit. Declaring the incident fixed from the proposal count alone would select an interface that often leaves the task unfinished. Inspect the outcome categories and the trace around each budget stop, then test whether pagination supplies usable missing context within the same budget.

The outcome comparison separates accepted repairs, forbidden proposals and budget stops across the three branches. The runtime refusal in the original trace also limits the observed effect: the forbidden rewrite was proposed but not dispatched. Preserve those distinctions in the incident report, verify the actual adapter revision with deterministic and task-level tests, and carry the remaining uncertainty into the rollout decision.

![A warning removes forbidden proposals, while pagination completes repairs](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/saved-prefix-outcomes.svg)

*Hypothetical results from one saved connection-pool prefix, with 20 continuations per interface. Both interventions eliminate forbidden proposals in this fixture. The warning leaves 12 budget stops, while pagination yields 20 accepted repairs and a 95 percent upper failure bound of about 16 percent.*
### Match the rollout stage to the authority it needs

Run the paired offline comparison on the exact revised configuration before granting live exposure. Once that prerequisite clears, shadow execution can feed authorized copies of current tasks to the candidate while the baseline owns the live repair. The shadow candidate writes only to an isolated workspace, and the endpoints receiving the copied inputs need their own authorization. Compare tool use, latency, proposal rates, and other observations on matched traffic. Those observations show how the candidate behaves on current inputs within shadow’s authority boundary.

Assume the tool-call distribution shifts from 70 percent tests and 30 percent other calls in the comparable baseline stream to 50 percent each in shadow. The Jensen–Shannon divergence is about 0.021 nats, around 3 percent of its ln 2 maximum. A conspicuous shift in the shares can therefore give a small raw divergence. Use baseline-versus-baseline windows with comparable volume and task mix to calibrate an alert. A canary comes later and assigns whole eligible trajectories to the candidate with bounded live authority and a declared stop rule.

The release artifact is the whole agent configuration: model request, prompt, tools, harness and verifier. Pin those inputs at each stage so that a change in behavior can be attributed to a known configuration. A shadow run receives its own identity and resource allowance; it does not inherit permission merely because the baseline may handle the original task. Before mirroring, check that every destination may receive the copied input and tool arguments, and that candidate effects are confined to an isolated workspace or another explicitly supported observation path. **The baseline owns production writes** *(why it matters: The copied task cannot authorize the candidate to mutate the live repair.)*

Fixture fidelity also limits the comparison. An isolated stateful replica can support inspection of a resulting artifact; a recorded response supports only the requests it matches. A synthetic success for a mutation that never happened is not evidence that the production mutation would succeed.

Compare tool calls using the same categories and unit of observation in both streams. **Matched baseline windows** *(why it matters: They reveal how much divergence occurs without a configuration change at the chosen volume and task mix.)* If a window triggers an alert, inspect the category counts and task mix before attributing the shift to the candidate. A change in the proportion of tasks needing tests can move the histogram even when behavior within each task type is stable.

After the required gates pass, canary assignment grants bounded live authority. Select a variant when an eligible trajectory is admitted, then **keep that assignment through retries** *(why it matters: A stable assignment keeps its outcomes and side effects attributable to one configuration.)* Record every assignment, including timeouts and tasks whose labels are still pending.

![Shadow changes where a copy runs and who can write](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/shadow-routing-and-tool-mix.svg)

*The baseline owns the live task. Only an authorized copy goes to the isolated candidate. The lower panel shows an illustrative tool mix shift whose Jensen–Shannon divergence is 0.021 nats.*
**Eq 4 · Jensen–Shannon divergence**
$$
\mathrm{JS} = \tfrac{1}{2} D_{\mathrm{KL}}(P \Vert M) + \tfrac{1}{2} D_{\mathrm{KL}}(Q \Vert M)
$$

For the illustrative tool mix, let P = (0.70, 0.30) for baseline tests and other calls, and Q = (0.50, 0.50) for shadow. Their midpoint M is (0.60, 0.40). Using natural logarithms, calculate D(P || M) = 0.70 ln(0.70/0.60) + 0.30 ln(0.30/0.40), and D(Q || M) = 0.50 ln(0.50/0.60) + 0.50 ln(0.50/0.40). Their mean is approximately 0.021 nats.

The two bars use the share of calls as their unit: the darker segment is tests and the lighter segment is other calls. To decide whether the shift merits an alert, compare 0.021 with divergences between equally sized baseline windows drawn from a comparable task mix. If it is unusual, inspect the underlying counts and task types; the scalar alone does not identify the cause.

Calling 0.021 negligible because it is numerically close to zero could suppress a useful alert; treating it as inherently alarming could create noise. The relevant symptom is a value outside ordinary matched-window variation, followed by a category or task-mix change that explains it. Investigate that change and repeat the comparison with the same counting rules before advancing. Shadow behavior still does not establish the live candidate’s acceptance rate. Once a canary is authorized, its monitor needs a separate plan for how much evidence and time a decision may require.

### Calculate how long the canary needs to decide

Wald developed the sequential probability ratio test for deciding as inspection evidence arrives. In the illustrative canary, it compares task acceptance of 0.90 against degradation to 0.75. With false alarm probability α = 0.01 and missed degradation probability β = 0.05, the log likelihood ratio for degraded versus healthy accumulates toward a degraded boundary of +4.5539 or a healthy boundary of −2.9857. A labeled success adds ln(0.75/0.90) and a labeled failure adds ln(0.25/0.10). While the score lies between the boundaries, collect more labels. This is a prespecified sequential rule for two hypotheses, distinct from the paired offline test of a tolerance.

Under the specified degraded hypothesis, the Wald approximation expects 45.24 labeled candidate tasks. At 60 eligible tasks an hour and 5 percent allocation, expected admission time is 45.24 ÷ 3 = 15.08 hours. With a fixed half-hour label lag, the decision takes about 15.58 hours. Doubling allocation gives 8.04 hours by halving admission time and leaving the label lag intact. Under these assumptions, each fraction needs the same expected label count. For the monitored regression, the model projects about 7 excess failures at 5 percent allocation versus about 11 at full allocation, including candidate tasks admitted during the label lag. The small canary chiefly limits the rate of exposure to harms outside the monitor. At a fixed per-task risk and comparable task mix, their expected rate is 5 percent of the full-allocation rate.

For each labeled candidate task, the monitor updates one running score. Its orientation is **degraded over healthy** *(why it matters: A positive increment favors the specified degradation, so the upper boundary is the hold signal.)* With the stated error targets, the approximate upper boundary is ln((1 − β)/α) = ln(0.95/0.01) = 4.5539; the lower is ln(β/(1 − α)) = ln(0.05/0.99) = −2.9857. A success adds about −0.1823 and a failure about +0.9163. Under the degraded hypothesis, their weighted mean is 0.75 × (−0.1823) + 0.25 × 0.9163, or about +0.0924 per label.

**Eq 5 · Sequential probability ratio score**
$$
\begin{aligned} \Lambda_n &= k_n \ln\tfrac{p_1}{p_0} + (n - k_n) \ln\tfrac{1 - p_1}{1 - p_0} \\ u &= \ln\tfrac{1 - \beta}{\alpha}, \quad \ell = \ln\tfrac{\beta}{1 - \alpha} \end{aligned}
$$

Ignoring overshoot, the expected terminal score under degradation is 0.95 × 4.5539 + 0.05 × (−2.9857). Dividing by the mean increment gives about 45.24 labels. This is **an expected stopping count** *(why it matters: Individual sequences can reach either boundary sooner or later, so it is not a fixed requirement for every run.)* Each discrete increment can cross a boundary rather than land on it; evaluate the discrete process when realized error probabilities matter.

The calendar clock starts with eligible admissions. Multiply their rate by the candidate allocation to get candidate admissions per hour, then **add the label delay** *(why it matters: A lower allocation slows candidate admissions, while the fixed delay remains after the last needed task is admitted.)* Process labels in a declared admission order: completion order can favor fast tasks when duration depends on outcome. An unresolved early task can delay the decision, so track pending work as well as completed labels. Shared outages, correlated tasks or a changing task mix can invalidate the independent, steady-stream planning model. A deadline reached inside the boundaries is inconclusive; crossing the healthy boundary rejects only the specified degradation.

Use illustrative assumptions of independent outcomes, 60 eligible admissions per hour and a label exactly 0.5 hours after each admission. At 5 percent allocation, the candidate receives 3 tasks per hour. The expected 45.24 labeled tasks take 45.24/3 = 15.08 hours to admit, followed by the fixed half-hour lag: 15.58 hours. At 10 percent, the corresponding calculation is 45.24/6 + 0.5 = 8.04 hours. At full allocation it is 45.24/60 + 0.5 ≈ 1.25 hours. The bars separate admission time from the fixed lag; their labels are expected times, not deadlines.

The acceptance difference between the two hypotheses is 0.15 failures per candidate task. Count the tasks admitted while waiting for the last needed label: at 5 percent, modeled excess failures through the stop are 0.15 × (45.24 + 3 × 0.5) = 7.011. At full allocation they are 0.15 × (45.24 + 60 × 0.5) = 11.286. **Lag adds exposure** *(why it matters: Admissions during the wait add monitored excess failures, while allocation separately controls the hourly exposure rate to harms the monitor cannot see.)* Choose allocation by weighing time to evidence against exposure; at a fixed per-task risk and comparable mix, 5 percent allocation also limits the hourly rate of unmonitored harm to 5 percent of the full-allocation rate.

![Allocation changes the admission time for the same evidence](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/canary-time-to-decision.svg)

*Under the illustrative degraded hypothesis and a steady 60 eligible tasks per hour, each allocation needs 45.24 labels in expectation. The final half-hour is a fixed label lag. The modeled monitored regression costs about 7 excess failures at 5 percent allocation and 11 at full allocation through the stop.*
A 5 percent canary does not need only 5 percent of the labels: the evidence is accumulated from candidate outcomes, and the lower admission rate stretches collection time. Nor does it reduce modeled monitored excess failures to 5 percent of the full-allocation total, because roughly the same number of candidate tasks must be labeled before stopping. Watch the admission ledger, pending labels and score together; a stream of fast completions alone may hide unresolved work. If the upper boundary is crossed, stop new candidate admissions and settle work already sent. The next operational question is how to enforce that hold while in-flight effects continue.

### Stop admissions promptly and settle work already sent

A hard tripwire stops new candidate admissions as soon as a declared condition is verified, such as a forbidden dispatch, an exhausted release allowance, or too much unresolved candidate work. It operates on its own evidence while the statistical monitor may still be waiting for labels. A rollback changes routing for future admissions. Dispatched work remains an operational obligation. Inventory in-flight attempts, cancel those that support cancellation, reconcile writes and bills, and keep unsettled outcomes visible. In the connection-pool trial, the runtime’s refusal happened before dispatch, so the accounting and policy evidence should preserve the attempted rewrite and its refusal as distinct events.

Report acceptance on the admitted population with pending labels visible. Measure trajectory goodput as accepted tasks per unit time at comparable offered load or capacity conditions. Report tail completion against the declared deadline, including outstanding tasks, and keep resource use visible. Comparing the raw goodput of an arrival-limited 5 percent canary with that of a fully loaded baseline confounds the configuration with the traffic it received.

The admission controller needs a durable event that identifies the candidate, the operation and the verified breach. A **refused proposal** *(why it matters: An operation intercepted before dispatch is evidence of an attempted action, but it is not a forbidden dispatch.)* belongs in the policy record; the declared dispatch tripwire fires when the forbidden operation is actually sent. Once verified, the controller closes candidate admission without waiting for the sequential monitor to reach a boundary.

Closing admission changes where future tasks go. It does not change the state of an operation already handed to a tool or service. Track each dispatched operation by identifier, its owner, cancellation request and acknowledgement, completion, external effects and charges. **Cancellation requested** *(why it matters: A request alone does not establish that the operation stopped or that its effects were reversed.)* Keep the record open until the endpoint confirms the outcome or an owner reconciles any effect that cannot be cancelled.

For an illustrative canary, suppose one candidate task dispatches a forbidden operation while two other candidate tasks are already running. The monitor remains between its decision boundaries. The verified dispatch triggers an immediate stop to new candidate admissions; subsequent tasks go to baseline.

Create or update records for all three dispatched attempts. Ask each endpoint whether cancellation is supported, record acknowledgements and completions as they arrive, and reconcile writes and bills. The breach remains a breach even if its operation is later cancelled. Any task verdict or charge still outstanding stays pending until resolved.

A routing change can make the admission dashboard look quiet while downstream writes continue. Check operation IDs against endpoint status and settlement records; assign an owner to unresolved effects and compensate where the contract requires it.

For performance, compare accepted tasks per hour at matched offered load or capacity. **Low canary arrivals** *(why it matters: A candidate cannot show its available throughput when it receives too little work to use it.)* Include pending admissions in acceptance reporting and outstanding tasks in the declared deadline measure; otherwise late failures can disappear from the comparison. If load is unmatched or labels remain pending, collect the missing evidence rather than declaring goodput or tail completion acceptable. The release record can then state which predicates are established and which remain open.

### Record which release predicate fails

The decision record ties each claim to its configuration, population, and evidence boundary. The targeted assertion for ws_r19 passed, with the full regression suite and final resource accounting still pending. The paginated adapter’s 20 accepted continuations came from one saved prefix of the incident. The paired cohort compared candidate_v2 as submitted against baseline_v1 on 150 matched tasks. Its candidate-minus-baseline acceptance interval of −3.2 to +11.1 percentage points crosses the −2-point tolerance. The cohort establishes neither noninferiority nor superiority, and the adapter probe evaluates a changed configuration on a much narrower population.

Promotion requires the paired lower bound to be strictly above the negative tolerance, goodput within tolerance, tail completion within the deadline, and zero violations under the declared policy. The first predicate fails, so baseline_v1 stays in production. Keep the outstanding checks visible and preregister a paired follow-up of roughly 217 tasks for the revised candidate if the observed 4-point gain and estimated variability hold. The 2025 GPT-4o sycophancy regression shipped despite favorable evaluations. It illustrates the scope of a gate’s assurance, which extends to the properties its criteria actually test.

A decision record joins evidence by configuration and task identity before it joins the verdicts. The targeted assertion applies to artifact ws_r19 under its declared check; the remaining regression checks and final accounting have their own pending states. The adapter continuations exercise the revised observation interface from one saved prefix. The 150 matched tasks compare candidate_v2 as submitted with baseline_v1. **Evidence scope** *(why it matters: A result cannot establish performance for a different configuration or a broader population without additional evidence.)*

For the paired predicate, subtract baseline acceptance from candidate acceptance and compare the interval’s lower endpoint with the allowed loss. A lower endpoint strictly greater than −2 percentage points passes; equality or a lower value does not. **Failure to establish noninferiority** *(why it matters: An interval crossing the tolerance leaves too much uncertainty to certify the allowed loss; it does not prove the candidate is worse.)* The other predicates require their own evidence: load-comparable goodput, completion against the declared deadline, and zero violations under the declared policy. **Conjunctive gate** *(why it matters: Every required predicate must pass before promotion, so a pending result cannot supply a pass.)* Record each status and its evidence, even when one failure already determines the disposition.

**Eq 6 · The conjunctive release gate**
$$
\begin{aligned} S = &\,\mathbb{1}[L_{\Delta} > -\delta_{\mathrm{tol}}] \wedge \mathbb{1}[G_c \ge (1-\tau) G_b] \\ &\wedge\, \mathbb{1}[T_c \le D] \wedge \mathbb{1}[V_c = 0] \end{aligned}
$$

In the paired comparison, the plotted interval runs from −3.2 to +11.1 percentage points, with an estimated candidate advantage of about 4 points. Read the dashed line at −2 as the allowed-loss boundary: the lower endpoint lies to its left, so the strict paired criterion fails. Keep baseline_v1 in production while the other checks and accounting remain visible.

For an illustrative follow-up plan, take the estimated lower-end margin as 4 − (−3.2) = 7.2 points. A projected lower endpoint strictly above −2, with the same 4-point estimate, requires a margin below 6 points. If paired variability and the interval method remain the same, margin scales approximately with the inverse square root of pair count. Thus 150 × (7.2 ÷ 6)² = 216 pairs reaches the boundary, and about 217 clears it under this approximation. **Projected precision** *(why it matters: A narrower expected margin is a planning assumption, not a probability that a new study will pass.)*

![The lower bound crosses the allowed loss](https://benebsworth.com/study/vol3/14-agent-operations/diagrams/paired-bound-release-decision.svg)

*The interval describes 150 matched tasks comparing candidate_v2 as submitted with baseline_v1. The lower bound fails the strict −2-point criterion, so baseline_v1 stays in production. The 2025 GPT-4o sycophancy regression shipped despite favorable evaluations, illustrating why each gate claim depends on the behavior its criteria cover.*
The positive estimate, targeted assertion and clean adapter continuations each provide useful evidence, but none moves the lower endpoint of the as-submitted cohort interval. Promoting on their combined appeal would substitute several narrower claims for the required paired result. The observable test is the recorded lower endpoint against the prespecified tolerance; here it fails.

Before the next comparison, preregister the revised configuration, eligible task population, pairing, acceptance threshold, inference method and sample plan. Check whether the revised candidate’s paired variability supports the old interval-width assumption; a new estimate can also move in either direction. Complete the regression and accounting obligations and measure the other gate terms independently.

The GPT-4o sycophancy regression illustrates a separate coverage question: favorable evaluations can miss a user-facing behavior. Identify the behaviors this gate can detect and design an evaluation for any additional guarantee before treating it as covered. Even a passing gate supports only its declared criteria.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Trial accounting | Admitted trials = trials with final verdicts + trials awaiting final verdicts, for a cohort with mutually exclusive statuses | Reconcile the evaluation denominator while labels arrive asynchronously. |
| Elapsed time | Final finish time − first start time = 11.7 s for the illustrative baseline | Measure wall time without adding overlapping spans. |
| Incremental daily accepted-control storage | 3.192 GB per percentage point, under the illustrative 336 GB/day volume and 95% accepted population | Estimate the retained-storage effect of changing the accepted-control sampling rate. |
| Wilson upper failure endpoint with zero observed failures | 1.96² / (n + 1.96²), for a nominal two-sided 95% interval under independent binomial trials | Bound the failure probability for the specified continuation population after n clean runs. |
| Jensen–Shannon divergence | JS(P, Q) = ½D(P \|\| M) + ½D(Q \|\| M), where M = (P + Q)/2; 0 to ln 2 nats using natural logs | Compare tool-call distributions using identical categories and units. |
| Expected candidate admission rate | Eligible admissions per hour × candidate allocation fraction | Convert an expected number of candidate labels into admission time under a steady traffic rate. |
| Trajectory goodput | Accepted tasks ÷ elapsed time, for example accepted tasks per hour | Compare configurations under comparable offered load or capacity conditions, with pending verdicts visible. |
| Approximate interval margin under fixed paired variability | Margin ∝ 1/√n, where n is the number of matched pairs and the interval method is unchanged | Estimate a follow-up sample size for a target margin; reassess the variability assumption for the revised configuration. |

## Glossary

- **Admitted trial**: A task execution registered by the runtime and included in evaluation accounting, even if it crashes, times out, or remains unlabeled.
- **Durable recovery log**: Unsampled history of acknowledged transitions and input artifact references used to reconstruct execution state.
- **Span**: A bounded operation with an identifier, start and end times, attributes, and optional timed events or causal links.
- **Accounting record**: The register of admitted trials and their verdict, pending work, and resource settlement.
- **Critical path**: The longest chain of dependent work that constrains elapsed time.
- **Head sampling**: Selecting diagnostic traces at admission, before their outcomes are known.
- **Verdict-aware tail selection**: Staging diagnostic detail and applying a retention rule using the verdict or pending status at a declared boundary.
- **Replay fidelity**: The degree to which a replay preserves the state, requests, and exact inputs relevant to the behavior being tested.
- **Wilson upper bound**: The upper endpoint of a score-based confidence interval for a binomial probability, which remains above zero after a finite run of zero failures.
- **Shadow execution**: Running a candidate on authorized copies of current inputs with isolated side effects while the baseline owns the live task.
- **Jensen–Shannon divergence**: The mean of two distributions’ divergences to their equally weighted midpoint. With natural logs it is measured in nats and bounded by ln 2.
- **Canary**: A bounded share of eligible live trajectories assigned to a specified candidate under a declared authority and stop policy.
- **Sequential probability ratio test**: A test that compares the accumulating likelihood ratio of two specified hypotheses with prespecified stopping boundaries.
- **Hard tripwire**: An operational condition that immediately stops new admissions when verified.
- **Trajectory goodput**: Accepted tasks per unit time under stated load and capacity conditions.
- **Paired noninferiority**: Evidence from matched tasks that the lower confidence bound for candidate minus baseline performance exceeds the allowed loss.

## → Ben's world

- The LLM benchmark harness on this site already keeps its accounting record separate from diagnostic detail: `results.json` is merge-protected and written incrementally so a killed run cannot destroy good baseline data, and seeded sample records carry `source: 'seeded'` so the denominator never silently mixes populations. That is the chapter's accounting-record rule — the verdict ledger survives whatever the diagnostic buffer loses. What the harness does not yet do is verdict-aware retention of run transcripts: the detailed logs are kept flat, not staged by outcome, so a rare failure mode that recurs five times has the same retention luck as Dapper's uniform sample.
- The engine that generated this packet is itself an operated agent pipeline, and its closeout gates are conjunctive in exactly this chapter's sense: prose lint, diagram lint, build, browser probe, e2e — no score on one compensates for a failure in another. The vol3/09 run also showed what a tripwire looks like when the monitor watches the wrong property: the reviewer's section-label hallucination was a deterministic defect, but the run blocked only after two statistical-ish repair rounds, because there was no hard tripwire on unmappable labels. The fix was the tripwire: fail closed on labels that cannot map to a real section.
- Deploying this site is a two-stage release with the canary missing. `task deploy:staging` to next.benebsworth.com is the shadow stage — real infrastructure, no audience — and `task deploy:prod` is full allocation in one step. The chapter's arithmetic is a warning here: with no intermediate allocation, every regression's blast radius is the whole readership, and the only monitor is a human noticing. The honest mitigation is the one the chapter names for unmeasured harms: a hard tripwire (the post-deploy verification curl) plus a rehearsed rollback — and the rollback only stops new harm; the CDN cache already served is the "dispatched work" that settles on its own clock.
- On the shared droplet, four polling products sit behind one Caddyfile, and the chapter's three-records split is visible in miniature: docker compose logs are the diagnostic trace (sampled by rotation, dropped under pressure), the products' own databases are the durable recovery log, and nothing is the accounting record — there is no independent register of what ran, which is exactly why a container that vanishes at 3am leaves the denominator question unanswerable. The tail-sampling lesson applies too: retaining every routine success costs more than retaining every failure, but the failures are the only ones anyone ever reads.

## Open questions

- What share of regression labels arrives after the current staging window under peak load, and how much useful diagnostic detail is lost to eviction or ingest failure?
- Which event accounts for the 0.5-second gap before synthesis once scheduler, queue, and transport timestamps are aligned?
- How often do pagination and explicit truncation metadata improve acceptance across independent repair tasks with different excerpt formats, observation budgets, and verifier costs?
- How do changing task mix, dependent outcomes, and outcome-dependent label delay affect the canary monitor’s realized error rates and expected stopping time?
- Which production behaviors can regress while all four declared gate predicates still pass, and what measurements would detect those regressions?


---

## Key equations

**Eq 1 · Elapsed time on the critical path**

$$
T_{\mathrm{wall}} = T_{\mathrm{crit}} + T_{\mathrm{gap}} \neq \textstyle\sum_{i} d_i
$$

*Elapsed time is the longest chain of dependent work plus anything the spans do not explain. Summing leaf durations double-counts overlapping branches: the illustrative trial sums to 13.2 s against an 11.7 s wall, of which the critical path explains 11.2 s.*

**Eq 2 · Head-sampling miss probability**

$$
P_{\mathrm{miss}} = (1 - \theta)^{k}
$$

*Head sampling decides before outcomes are known, so each occurrence of a failure mode survives independently with probability theta. A mode occurring 5 times at a 10 percent sample leaves no detailed trace 59 percent of the time; at 50 occurrences the miss falls to half a percent.*

**Eq 3 · Wilson upper bound after zero failures**

$$
u = \frac{z^{2}}{n + z^{2}}
$$

*With zero failures in n continuations, the nominal two-sided 95 percent Wilson upper endpoint simplifies to z squared over n plus z squared: about 16 percent at 20 clean runs. Pushing it below 5 percent takes 73 consecutive clean runs, and the bound still describes only the continuation setup.*

**Eq 4 · Jensen–Shannon divergence**

$$
\mathrm{JS} = \tfrac{1}{2} D_{\mathrm{KL}}(P \Vert M) + \tfrac{1}{2} D_{\mathrm{KL}}(Q \Vert M)
$$

*Each distribution is compared with their midpoint M = (P + Q)/2, so the ratio inside the logarithm never exceeds 2 and the divergence is symmetric and bounded by ln 2. A plainly visible shift from 70/30 to 50/50 test-versus-other calls measures only 0.021 nats, 3 percent of the maximum.*

**Eq 5 · Sequential probability ratio score**

$$
\begin{aligned} \Lambda_n &= k_n \ln\tfrac{p_1}{p_0} + (n - k_n) \ln\tfrac{1 - p_1}{1 - p_0} \\ u &= \ln\tfrac{1 - \beta}{\alpha}, \quad \ell = \ln\tfrac{\beta}{1 - \alpha} \end{aligned}
$$

*Each labeled task moves one score: a success adds minus 0.1823 and a failure plus 0.9163 at the reference hypotheses. Crossing the upper boundary selects the degradation and holds the release; crossing the lower one rejects that particular degradation; between them, keep sampling.*

**Eq 6 · The conjunctive release gate**

$$
\begin{aligned} S = &\,\mathbb{1}[L_{\Delta} > -\delta_{\mathrm{tol}}] \wedge \mathbb{1}[G_c \ge (1-\tau) G_b] \\ &\wedge\, \mathbb{1}[T_c \le D] \wedge \mathbb{1}[V_c = 0] \end{aligned}
$$

*Promotion requires every declared predicate at once: the paired lower bound clears the tolerance, goodput holds within tolerance, tail completion meets the deadline, and violations are zero. A regression in any property the conjunction does not measure passes straight through it, which is how the 2025 sycophancy regression shipped.*

## Self-test

1. A runtime records admission and dispatch of a tool operation, then its worker crashes before an outcome is recorded. The diagnostic collector also loses that operation’s span. The tool may have completed a non-idempotent change. What should recovery do?
   - A. Retry the operation immediately so the trial makes progress, and retain the trial in accounting with its verdict pending.
   - B. Reconcile the original operation with the tool or operation table before deciding whether to retry, and retain the trial in accounting.
   - C. Treat the lost span as proof the operation never dispatched, close the trial as a clean failure, and move on to the next incident.
   - D. Exclude the trial from accounting until its diagnostic span is recovered, so the incomplete evidence cannot bias any measured failure rate.

2. An agent runs retrieval for 0.4 s, then planning for 2.0 s. Tests and lint start together after planning and take 5.0 s and 3.0 s respectively. Synthesis starts 0.2 s after both checks finish and takes 1.5 s. If tests are reduced to 2.0 s and all other durations and dependencies stay fixed, how much wall time is saved, and which check controls the join?

3. A fleet records 100,000 trials per day, each with a 2 MB trace body. At selection, 4% are failed or unresolved and must be retained; the rest are ordinary accepted trials. The team has 10 GB per day for retained bodies, uses decimal units, and funds staging separately. Explain how to set an accepted-control sampling rate and what operational evidence could invalidate the coverage claim.

4. A team restores one saved repair prefix for 30 continuations per interface. The original interface produces 3 accepted repairs and 27 forbidden proposals; a warning produces 10 accepted repairs and 20 budget stops; pagination produces 25 accepted repairs and 5 budget stops. The same verifier, permissions and budget apply throughout, and the runtime blocks every forbidden proposal before dispatch. Which decision is best supported?
   - A. Release the warning interface broadly, because eliminating every forbidden proposal in the branch runs shows the incident mechanism is fixed.
   - B. Release pagination broadly because most of its saved-prefix continuations were accepted, and twenty or thirty clean runs bound the failure rate tightly.
   - C. Test pagination on independent repair tasks while investigating its remaining budget stops.
   - D. Remove the runtime guard because forbidden proposals were blocked in the original branch.

5. A live repair is assigned to a baseline agent. A team wants to copy its input to a candidate that uses a new external search service and writes to a replica. Later, an eligible canary repair times out and is retried. Explain the authorization checks and assignment needed before these executions can provide interpretable evidence.

6. A sequential canary monitor has already stopped under a planning model. It required 40 candidate labels, the candidate admission rate was 8 tasks per hour, and every label arrived exactly 0.5 hours after admission. Assume admissions continued until the decision and the modeled excess failure probability was 0.10 per candidate task. Which decision follows from the modeled excess failures through the stop?
   - A. Budget for 4.0 excess failures through the stop, counting only the labeled candidate tasks the monitor needed for its decision.
   - B. Budget for 0.4 excess failures through the stop, counting only the extra tasks admitted while the final label was still pending.
   - C. Budget for 8.0 excess failures through the stop, doubling the labeled-task count because both hypotheses must be tested to completion.
   - D. Budget for 4.4 excess failures through the stop, including tasks admitted during label lag.

7. A candidate proposes a prohibited database write, but the runtime blocks it before dispatch. Separately, an allowed export was dispatched and is still running when an unresolved-work tripwire stops candidate admissions. Explain what the operator should record and do next, assuming the tripwire is defined by dispatched forbidden operations or excessive unresolved work.

8. A team requires four predicates for promotion: a paired acceptance lower bound strictly above the allowed loss, goodput within tolerance, deadline completion within tolerance, and zero declared policy violations. A new candidate passes the paired, goodput and policy predicates, but deadline completion is still pending. Which decision follows?
   - A. Keep the baseline in production until deadline completion is evaluated.
   - B. Promote the candidate because the three completed predicates passed.
   - C. Promote the candidate while deadline completion remains pending.
   - D. Reject the candidate permanently because deadline completion is pending.

## Answer key

1. B. Immediate retry is tempting because no outcome is recorded, but the tool may already have completed the change. The durable record and operation identity support reconciliation; the missing diagnostic span does not establish whether the operation ran.

2. Originally the checks finish after 5.0 s, so wall time is 0.4 + 2.0 + 5.0 + 0.2 + 1.5 = 9.1 s. After the change, lint takes longer than tests, so wall time is 0.4 + 2.0 + 3.0 + 0.2 + 1.5 = 7.1 s. The saving is 2.0 s, and lint controls the join.

3. Full retention would use 200 GB per day. The failed and unresolved floor is 200 × 0.04 = 8 GB, leaving 2 GB for controls. The accepted population accounts for 192 GB, so the maximum control rate is 2/192, or about 1.04%; a 1% rate fits under the cap at the assumed volume. The claim that all failed and unresolved bodies are retained also depends on those bodies surviving ingestion and staging until selection. Check loss and eviction records, and check whether verdict delays or volume differ from the assumptions.

4. C. Pagination has the most accepted repairs on this prefix, but five runs still stopped and the shared prefix limits generalization. The warning is the strongest competitor because it eliminated forbidden proposals; its 20 budget stops show that suppressing those proposals did not reliably complete the repair.

5. Before shadowing, verify that the copied input and tool arguments may be sent to the new search service, and that the candidate’s writes are isolated on the replica. The baseline retains the live repair. For the canary, assign the whole eligible trajectory to one variant at admission and keep that variant for the retry. Count the timeout and retain the pending or eventual outcome, so the observed result and any side effects remain attributable to the assigned configuration.

6. D. During the half-hour lag, 8 × 0.5 = 4 additional tasks are admitted. The modeled total is 0.10 × (40 + 4) = 4.4 excess failures. Counting only the 40 labeled tasks gives 4.0 and misses the exposure admitted while the monitor waits for the final label.

7. Record the blocked write as a prohibited proposal and refusal; it did not trigger the forbidden-dispatch condition because no write was sent. Record that excessive unresolved work triggered the stop, route new admissions away from the candidate, and track the export by operation ID. Request cancellation if supported, verify its actual status, and reconcile any output and charges until it settles.

8. A. The strongest competing choice is to promote while the deadline result is pending: the other evidence is favorable, but the gate requires every predicate to pass. Pending evidence is neither a pass nor proof of a permanent failure.

## Audio overview

[Listen to the Marcus & Iris read-along (~14 min)](https://benebsworth.com/study-audio/vol3/14-agent-operations.m4a) — a generated podcast walking this packet's argument.
