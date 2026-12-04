# hosts: Marcus | Iris

A: Today, the agent harness, chapter ten. A repair trajectory can run for hours of wall clock, hundreds of thousands of tokens, and dozens of model calls while approvals wait and other tenants queue. So where does the harness draw the boundary of a turn, a budget, a trajectory?

B: Start with what a turn even is. By the time a test runs against the candidate revision, the harness has assembled context, admitted a model call, validated the proposal, admitted the tool invocation, and arranged to collect the result. That whole chain is one turn, even when the tool yields and the worker goes off to serve other trajectories.

A: And control can only happen at the seams.

B: Exactly. Continuation is rechecked immediately before the model dispatch and again before each external tool invocation. Those dispatch boundaries are the only points where a pause, a budget, or a policy can actually bite.

::fig[turn-dispatch-boundaries]

A: What happens when someone hits pause mid-generation?

B: The request gets authenticated and a pending hold is recorded right away. But acting on it is the interesting part. At an optimistic decode floor of about twenty one milliseconds per token, a four thousand ninety six token output allowance postpones the boundary by roughly eighty six point three seconds. A pause that waits for the reply to finish is not a pause, it is a minute and a half of standing there.

A: So the harness cannot wait for end of reply.

B: Right. Halving the allowance halves the wait, but streaming cancellation removes the dependence on generation length entirely. Turn boundaries govern admission, cancellation stops work in flight. Both, not either.

::fig[cancellation-timing]

A: Meanwhile the test is still running somewhere remote.

B: And this is where registration matters. The harness registers the attempt before dispatching it: owning trajectory, logical operation, attempt number, expected revision, reservation. A callback that arrives later has to authenticate and match that registration before it means anything.

A: The tricky part is when evidence arrives late.

B: Settling and observing are different events. If a deadline already closed the turn with the outcome unknown, a late success settles the operation, finalizes the money, but does not rewrite what that turn knew. Whether a later context may use the result is a separate eligibility decision. That is how the repair can use a valid test result while keeping an honest history.

::fig[late-evidence-timeline]

A: Approvals are the other long wait.

B: Escrow. Before contacting the reviewer, the harness freezes the exact proposal: patch digest, revision, intended action, expiry. The decision binds to that immutable thing, not to the model's description of it. A withdrawn or expired approval cannot authorize anything, and dispatch still rechecks freshness, credentials, preconditions, and budget afterward.

A: What does the wait cost?

B: Two different currencies. Repair reviews arrive at six per hour with a two hour mean decision, so about twelve trajectories are held at once, each keeping a five hundred twelve megabyte workspace lease. That is six gigabytes of memory asleep while nobody waits on it. For remediation the memory is negligible but the time is brutal: a fifteen minute mean decision inside a thirty minute time to mitigate means approval is fifty percent of the mitigation, all of it with the service degraded.

::fig[approval-escrow-binding]

A: While all that waits, other work wants the same model service.

B: Weighted deficit round robin. Interactive weight three, maintenance weight one, quantum eight thousand charge tokens per unit weight per round. Interactive is credited twenty four thousand per round and its calls charge twenty five hundred, so nine point six calls per round. Maintenance calls charge forty two thousand against eight thousand per round, so credit has to accumulate for five point two five rounds per admission.

A: So the interactive class gets three quarters of the token capacity but a far bigger share of actual calls.

B: Roughly fifty times as many admitted calls. Weights divide the charge, call rates depend on request size. And compaction is a fairness lever: halving the maintenance input cuts the wait to about two point eight rounds without touching any weights.

::fig[drr-credit-rounds]

A: The budget check has its own trap.

B: The ledger example is beautiful. Allowance three dollars fifty. Settled spend two fifty eight. An unsettled test reservation of fifty cents and a finalization reserve of thirty cents. The next call's liability is twenty one cents. A naive check sees ninety two cents of headroom and admits. Bounded liability subtracts everything and leaves twelve cents, so it refuses. Admitted anyway, the final checks land nine cents short.

A: And the fix is not a smaller output cap.

B: No, input is seventy point nine percent of the liability. The call fits only if compaction drops input to about nineteen and a half thousand tokens, or the test settles and releases the reservation. Every unsettled dime removes about thirty three thousand input tokens of capacity. Prompt settlement beats cosmetic caps.

::fig[bounded-liability-ledger]

A: Four allowances at once, then.

B: Turns, tokens, wall time, dollars. After thirty of forty turns, turns lead at seventy five percent, wall time fifty one point one, tokens forty four point nine, dollars fourteen point two. But that dollar figure assumes cached billing. At uncached rates the same tokens cost five point five times more, and dollars lead at seventy nine point one percent instead.

A: So cache policy decides which constraint binds.

B: Including the security chapter's cache isolation. Cut cross domain reuse and you flip the leading allowance mid trajectory. The meter ranking is a snapshot too; the next admission still needs a worst case check in every dimension.

::fig[allowance-meter]

A: Where do call ceilings come from?

B: From accepted run distributions, measured on your own workload. Five published configurations on the same five hundred repair tasks: failed runs take more calls in every one of them. A ceiling at the accepted ninetieth percentile halts at most ten percent of eventual successes but fifteen to thirty one percent of eventual failures. The tail is mostly spend on attempts that will never converge.

A: But you cannot borrow someone else's number.

B: The percentile ranges from forty six to one hundred and one calls across the five configurations. Even two agents on the same model differ, eighty two versus a hundred and one. And these are post hoc truncations; a visible ceiling changes how the agent spends earlier calls, so candidates need confirmation in enforced trials.

::fig[call-ceiling-distributions]

A: Last, the compounding problem.

B: Ninety nine percent compliance per decision sounds safe. Across thirty decisions it is zero point nine nine to the thirtieth power, seventy four percent. One in four trajectories breaks the instruction. So rules that matter get enforced mechanically at dispatch. Pinning the revision, sending only the approved bundle, those are harness checks. Hoping the model remembers is not a control.

A: The through line.

B: The harness borrows monitors, guarded statecharts, optimistic concurrency, escrow, and fair queueing from fifty years of systems. It pays for them in elapsed time, retained memory, and serialized updates. What it earns is control you can verify afterward. When the bill or the incident review arrives, the record is the only witness that was always awake. Next chapter, durable execution.
