# hosts: Marcus | Iris

A: Welcome back to the study readalong. I'm Marcus, and joining me as always is Iris. Today we're operating agents: what happens after the evaluation harness says its inconclusive word and a configuration still has to run on live work.

B: Hi everyone. I'm Iris. And the opening situation is uncomfortable. The candidate accepted more paired tasks than the baseline, but the interval crosses the allowed loss, so nobody can call it. One of its trials failed in a strange way. And the team is standing there asking a very operations question: what do we actually know, and what is each piece of evidence worth?

A: The strange failure is the thread we follow all chapter. The repair agent's search result arrived silently truncated, cut off mid-excerpt with no truncation notice. The model, starved of context, proposed rewriting a file outside the permitted scope. And the runtime refused that rewrite before dispatch.

B: Three separate things happened there, and the chapter wants us to keep them separate. The adapter violated its contract. The model behaved badly under starvation. The admission gate worked. Blaming one component for all three is the classic postmortem failure.

A: Before we can even investigate, we need the evidence to exist. And the chapter opens with a split that I think is the single most useful idea in operations: three records with completely different guarantees.

B: Walk me through them.

A: First, the durable recovery log. It holds acknowledged state transitions and input artifact references, and it is never sampled, never dropped under pressure, because a crashed worker reconstructs execution state from it. Second, the diagnostic trace. Spans binding every model call, tool execution, and check to their trial. Collectors may legitimately sample it, truncate it, drop it under load. And third, the accounting record: every admitted trial, its verdict, its pending checks, its spend.

B: And the sin is treating them as interchangeable. If you use the trace pipeline as your recovery log, then one load-shedding event corrupts recovery. If you compute failure rates from the trace collection, you bias toward fast, easy, successful runs, because those are the spans most likely to survive.

A: The accounting record is the denominator. It sits outside the buffer. Every admitted trial enters it directly, along with every recorded drop and eviction, so the population rate survives whatever the diagnostic detail loses.

B: Paint the picture for listeners who can't see it: a trial can lose every one of its spans and still be counted. Counting and explaining are separate functions.

A: Right. Now, once you have spans, the first temptation is to add them up. Which brings us to the critical path lesson, and it's one of those arithmetic results that feels like a magic trick.

B: The timing trial. Retrieval runs zero to zero point two seconds. Planning zero point two to three point two. Then two checks in parallel: tests from three point two to nine point two, lint from three point two to five point two. Synthesis waits for both and runs nine point seven to eleven point seven.

A: Sum the five leaf spans and you get thirteen point two seconds. But the wall clock is eleven point seven. The sum overcounts because tests and lint overlap. The critical path, the longest chain of dependent work, explains eleven point two seconds. And there's a half-second gap before synthesis that the spans don't explain at all.

::fig[repair-critical-path]

B: And the punchline is the intervention. Cut tests from six seconds to one second. That's a five-second reduction. How much wall time do you save?

A: Four seconds. Because once tests drop below lint's two seconds, lint becomes the critical branch. The new wall time is seven point seven seconds. Shortening a branch off the critical path does nothing, and shortening one on it helps only until the next-longest branch takes over.

B: I love that this is the same math as the fleet chapters, just inside one trial. Now, the team has its trace. Next question: do they get to keep it? Because storage is not free and neither is privacy.

A: This is where the chapter inverts a belief I didn't know I had. Head sampling, deciding at admission before outcomes are known, keeps each trial independently with some probability. At a ten percent sample, a failure mode that occurs five times leaves no detailed trace with probability zero point nine to the fifth: fifty-nine percent of the time you have nothing.

::eq[head-miss-probability]

B: Fifty-nine percent. So the rare failures you most need are exactly what uniform sampling loses. Dapper's first production system traced one request in a thousand and twenty-four, which only worked because their events recurred constantly at that scale.

A: The alternative is verdict-aware tail selection. Stage the trace bodies in a buffer until the verdict arrives, then keep every failed and unresolved trial plus a small random control sample of ordinary accepted ones. And here's the inversion: it costs more storage than head sampling, not less.

B: The numbers: ten thousand trials an hour, one point four megabytes a body, over a day. Full retention is three hundred thirty-six gigabytes a day. Head sampling at five percent is sixteen point eight. Verdict-aware tail selection is twenty-three point two gigabytes a day. More than head.

A: What the extra gigabytes buy is a guarantee: every failed and unresolved trial survives. The inelastic floor is sixteen point eight a day, each control point adds three point two, and the control rate is the only dial. And never compute the population failure rate from the retained collection: it's deliberately biased. That's what the accounting record is for.

::fig[retention-cost-and-misses]

B: One more trap in this section: redaction. Scrubbing bytes for privacy changes the exact inputs that drove behavior. A redacted trace can't serve as a bit-exact replay of what the model actually saw. If you need exact replay, the raw payloads go in a separate restricted repository, and the trace stores hashes pointing at them.

A: Now the postmortem itself. The team has the retained trace. They compare the search tool's raw output with what was actually delivered to the model, and they confirm the adapter cut the excerpt without the required notice. That establishes the interface defect. But it does not answer the counterfactual: would a complete observation have produced an accepted repair?

B: And no amount of rereading telemetry can answer a counterfactual. You have to intervene. They restore a compatible saved prefix from just before the delivery, and run twenty fresh continuations under three branches, holding the model, the fixture, the verifier, the permissions and the budgets fixed.

A: The results are beautiful. Original interface: one accepted repair, nineteen forbidden proposals. Warning-only, where you just tell the model results may be incomplete: eight accepted, twelve budget stops, zero forbidden proposals. Paginated interface with typed partial-result metadata: twenty out of twenty accepted.

::fig[saved-prefix-outcomes]

B: The warning branch is the teaching moment. It eliminates every single forbidden proposal, and it still fails, because twelve of twenty runs exhaust their budgets without finishing. Suppressing the illegal write is not the same as completing the repair. If you measured only the safety axis, you'd ship the warning and strand the task.

A: And even twenty out of twenty doesn't close the case. The Wilson upper bound on the failure rate after twenty clean runs is still about sixteen percent. To push that bound below five percent you need seventy-three consecutive clean runs. And even then, the result describes continuations from one saved prefix, not the task population.

::eq[wilson-zero-upper]

B: So the fix is supported on its fixture. Nothing more. Which sets up the release question, and the chapter's staging ladder: offline comparison first, then shadow execution on authorized copies, then a bounded canary, then the decision.

A: Shadow first. The candidate runs on copies of current inputs with isolated side effects while the baseline owns the live task. And the measurement I found most surprising: tool-call drift. If the shadow's call distribution visibly shifts from seventy percent tests to a fifty-fifty split, the Jensen-Shannon divergence is only zero point zero two one nats, three percent of its maximum.

::eq[js-divergence]

B: Three percent for a plainly visible shift. So your alert threshold is a small number, and it means nothing until you compare it against the divergence between two baseline windows of the same size, because that's how far the distribution drifts by chance.

A: Then the canary. And here is, I think, the chapter's most counter-intuitive result. Everyone believes a small canary fraction limits the damage a regression can do. For a regression the monitor actually measures, it's essentially false.

B: The setup: a sequential probability ratio test comparing acceptance of zero point nine against degradation to zero point seven five, with error targets alpha zero point zero one and beta zero point zero five. The expected sample to decide is about forty-five labeled tasks. And that number is fixed by the hypotheses, at any allocation.

::eq[sprt-score]

A: At sixty eligible tasks an hour and a five percent allocation, the candidate gets three tasks an hour, so admitting forty-five takes about fifteen hours, plus a fixed half-hour label delay: fifteen and a half hours to a decision. Doubling the allocation halves it to about eight. The excess failures from the measured regression: about seven at the five percent allocation, versus eleven at full allocation.

B: Seven versus eleven. Not twenty times fewer, even though the exposure rate is twenty times smaller. The fraction enters only through the tasks admitted while labels are pending. What the small canary actually limits is the harm the monitor does not measure, which accrues per admitted task at five percent of the full rate. Monitored harm is sample-count-limited; unmonitored harm is rate-limited. Two different control surfaces.

::fig[canary-time-to-decision]

A: And the sycophancy story is the unmeasured harm at scale. In April twenty twenty-five, a GPT-four-o update skewed overly supportive and disingenuous. The offline evaluations and the A/B test both looked good before launch. It reached users, and it was rolled back. A release gate passes exactly the criteria it declares. No monitor can stop a regression in a property nobody is watching.

B: Which is also why hard tripwires exist. A verified forbidden dispatch doesn't wait for statistical evidence; it stops admission immediately, on its own evidence, while the sequential monitor is still between its boundaries.

A: And the rollback lesson, which I think people get wrong constantly: stopping new admissions settles nothing. Requests already sent, files already changed, allocations already running. Those need owners, cancellation where supported, reconciliation where not. Detection, admission stop, and effect settlement are three distinct intervals.

B: So we land at the release decision. The decision record ties each claim to its configuration and population. The targeted assertion passed, but the regression suite and resource accounting are pending. The adapter probe supports the fix on one saved prefix. And the paired cohort, the only evidence that can satisfy the paired predicate, has an interval from minus three point two to plus eleven point one percentage points, which crosses the minus two-point tolerance.

::fig[paired-bound-release-decision]

A: The gate is conjunctive: paired noninferiority, goodput within tolerance, tail completion within deadline, zero violations. Every term must pass. The first one already fails, so the gate returns zero without even evaluating the rest. Baseline one stays in production.

::eq[release-gate]

B: And the team doesn't just feel bad and give up. They preregister the follow-up: if the four-point gain holds, the margin scaling says roughly two hundred seventeen paired tasks should clear the tolerance, up from the hundred and fifty that left it inconclusive.

A: The ending I find genuinely admirable. The evidence says no, the record says exactly which obligations are open, and the next experiment is already sized. That's what operating an agent actually is: deciding in advance what to record, how to test an explanation, how much live work to expose, and what a release must show before it widens.

B: And writing down what is still unknown. Next time we move from operating agents to curating the trajectories they leave behind: which of these records becomes learning data. Thanks for listening.
