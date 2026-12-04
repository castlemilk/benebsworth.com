# hosts: Marcus | Iris

A: Welcome back to the study sessions. I'm Marcus, and with me is Iris. Today we are reading the chapter on multi-agent coordination, and I want to start with the scene it opens on. The repair agent has been fixing bugs inside single modules. Its next assignment is wider: migrate an authentication module across a whole repository, touching every caller of the interface. The temptation is immediate. Split the work. One worker for the interface, one for the callers.

B: And the chapter's whole argument is that this temptation needs to earn its way past two gatekeepers. First, a systems question: can you even make the split safe? Second, an empirical question: once it is safe, does it actually pay? Most of the chapter is the first question, and the answer is a stack of controls. But the verdict only comes at the end, in a matched trial.

A: So let's start where the chapter starts. Before any fleet exists, what does splitting even buy, over a single controller that can already run concurrent searches and tests?

B: Three things, potentially. Separate working contexts, so caller diagnostics don't crowd out interface design. Genuine task ownership across multi-turn investigations. And narrower authority per worker. But notice what it does not buy you for free. Every handoff is work the single controller never does: packaging assignments, re-ingesting shared context, validating receipts, reconciling results. That is the coordination tax, and it lands in both the cost account and the critical path.

A: And before you build anything, Amdahl's argument gives you a screening bound. Walk me through the numbers.

B: Suppose eighty percent of the migration parallelizes, and each extra worker adds two percent of serial time in overhead. Four workers take about forty-six percent of serial time. Six workers is the optimum, at about forty-three percent, a two point three times speedup. Eight workers already regress. And no worker count ever beats the serial-fraction cap, which here is five times.

::eq[coordination-speedup]

A: What I find interesting is the sensitivity analysis. Halve the per-worker overhead, and the optimum moves from six workers to nine. But the speedup only improves from two point three to two point seven. The overhead governs how many workers are useful. The serial fraction governs how much they can ever help.

B: Which is why the chapter says shrinking the planning and integration work is the larger lever. And then it immediately complicates the picture, because a real decomposition is not one graph. It is three.

A: The dependency graph: which artifacts must exist before downstream work can safely proceed. The communication topology: which paths messages travel. And the supervision tree: who owns each child's lifecycle, including who cancels it and who cleans up.

B: The trap is conflating them. Routing both workers through one supervisor does not erase the fact that the caller's patch depends on the interface version it was written against. Message delivery is not causal ordering, and ownership is neither.

::fig[migration-path-and-slack]

A: The scheduling math here is clean. The migration plan totals two hundred seventy-five slot-seconds of work. But the critical path, the longest dependency chain, is a hundred seventy-four point five seconds. And the lower bound on completion is the maximum of work divided by slots and the critical path.

::eq[dag-makespan-bound]

B: With four slots the work bound is under sixty-nine seconds, so the critical path dominates completely. The earliest schedule peaks at three slots and attains the bound. A fourth slot is already useless. That is the dependency-limited regime, and the chapter's point is that once you are in it, the only lever left is shortening the chain itself.

A: And slack tells you where not to bother. The branch through the fourth module finishes twenty-six and a half seconds early. Optimizing it changes nothing. Okay, so you have a schedule. Now, what physically crosses each handoff?

B: This is the typed task envelope, and I think it's one of the most load-bearing ideas in the chapter. The assignment binds the worker to identified inputs by immutable reference, a scoped grant, a reserved budget, acceptance criteria, and a bounded return format. And the receipt that comes back separates two things that are easy to confuse: runtime-authenticated facts about the attempt, and the worker's own explanation of it.

A: The worker's explanation is a claim. The diff, the observed dependencies, the check evidence, those are facts the runtime can verify independently. And there's a pricing angle here too, because how you deliver context to children is a real cost decision.

B: The worked example: six children, and you paste each one its full slice of context. Two hundred eighty-eight thousand input tokens, about eighty-six cents a round at three dollars per million. Pass references instead and let children read selectively, and the round costs seven cents. Twelve times cheaper.

::fig[handoff-input-costs]

A: With the caveat that selective reading has to actually cover the work. A low retrieval bill paired with unexamined caller paths is not thrift, it's a coverage hole. Break-even is around forty-seven thousand retrieved tokens per child, so references win almost everywhere in practice.

B: Now we get to what I think is the heart of the chapter. The workers finish. The caller edited caller files. The interface worker edited interface files. Disjoint write sets. The merge is textually clean. Ship it?

A: Absolutely not, and this is the section title practically: a clean merge is not a valid change. The caller was written against the interface as of its base snapshot. The interface has since changed. Nothing about disjoint files tells you the caller still compiles or behaves against the new contract.

B: And collisions are not even rare. The birthday-paradox arithmetic: a thousand files, ten writes per worker, and the probability of at least one shared write crosses even odds at five workers.

::eq[write-collision]

A: So the integration service runs a four-step gate. Revalidate dependencies between the worker's base and the current head. Build the exact candidate, fast-forward or staged merge. Run the protected acceptance suite on that exact candidate. Then publish with an expected-head compare-and-swap inside the publication guard.

::fig[publication-gate]

B: Two details I love. First: an empty dependency manifest is treated as unknown, not as disjoint. Absence of evidence is not evidence of disjointness. Second: if the publication response is ambiguous, you query the authoritative log. You never blind-retry, because the first attempt may have landed.

A: And for resources that can't be merged at all, like a physical test bench, optimistic control doesn't apply at all. You need a pessimistic lease with a fencing token, a monotonic generation the resource itself enforces, so a stalled worker that outlives its lease gets its late writes rejected at the destination.

B: Okay, so the merge is guarded. But patches also go through review, and a natural instinct is: add more reviewers. Five model reviewers vote, majority wins. Surely five independent judgments beat one?

A: Only if they're independent, and that's exactly what fails. The chapter's model: every candidate has a latent difficulty, and a difficult candidate is difficult for every reviewer. Conditional on the candidate the votes are independent, but across the population they correlate. At a twenty percent marginal error rate and correlation zero point four, the false-majority rate for five reviewers is sixteen point seven percent, where independence predicts five point eight.

::eq[correlated-errors]

B: And the unanimous case is brutal. All five wrong together: independence says that happens zero point zero three percent of the time. The mixture says three point nine percent. Over a hundred times more likely.

::fig[review-error-panels]

A: But here's the result that really ends the argument. As you add reviewers, the majority error does not decay to zero. It floors at the probability that a candidate's difficulty exceeds one half, here about fifteen percent. Tripling the panel to fifteen reviewers triples the cost and improves the mixture majority from sixteen point seven to fifteen point six. Independence would have reached zero point four.

B: So the chapter's advice is stark. Consensus among reviewers is a heuristic signal, never authority. Even a unanimous vote only advances the candidate to the integration gate. The budget you were going to spend on ten more same-type reviewers is better spent on one protected deterministic check.

A: And there's a distributed-systems irony here. Byzantine agreement tolerates arbitrary faults only below one third of replicas. But correlated errors are exactly the failure mode that breaks that bound no matter how many replicas you add, because the faults are not independent. Shared training data is the opposite of physical diversity.

B: Now suppose the whole migration gets canceled midway. The interface worker is waiting on an external test service. The caller worker just finished a patch that passes every local check. What happens?

A: Three separate milestones, three separate kinds of evidence. Closing admission: the gates stop accepting new work from the whole subtree. Terminating execution: processes actually stop, confirmed by their executors. Releasing resources: reservations and charges actually settle. A canceled parent record is proof of none of these by itself.

::fig[cancellation-evidence-timeline]

B: And the revocation mechanism is elegant. Every grant binds cryptographically to its lineage, the path from the root, with each ancestor's generation number. Canceling an ancestor advances its generation. Admission checks revalidate the lineage at the gate, so the subtree loses eligibility in constant time even if the cancellation message never reaches the leaf. A gateway that can't confirm current ancestor state fails closed.

A: Meanwhile the test the interface worker already submitted? Still admitted. It keeps its operation identity, its owner, and its billing obligation until the provider resolves it. Cancellation is not erasure. What about the tail latency side, because that's where the barrier math comes in?

B: Right. If you need all eight workers to finish, and each independently finishes on time with probability zero point nine, the barrier succeeds with probability zero point nine to the eighth. Forty-three percent. It drops below even odds at seven workers.

::eq[barrier-probability]

A: But if the contract allows interchangeable results, a six-of-eight quorum recovers the deadline probability to ninety-six percent. The migration can't use it though, because its results aren't interchangeable. No majority of caller patches substitutes for the missing interface patch. And hedging, dispatching a duplicate attempt to cut the tail, has a hard rule for mutations: it's a retry before settlement, so both attempts must share one operation identity that the endpoint deduplicates.

B: Last control: flow control between pipeline stages. The producer emits candidate diffs at five per second. The reviewer writes a five-hundred-token critique at forty tokens per second, which is zero point zero eight items per second. Do the subtraction and the backlog grows almost five items per second. After ten minutes, nearly three thousand items are queued, and a new diff faces ten hours of review wait.

::fig[review-backlog-growth]

A: And the killer is not memory. It's that the repository moves while diffs sit in queue, so they arrive stale. This is context rot, but between agents instead of inside one trajectory.

B: The fix is the credit window. The invariant is simple: free credits plus outstanding items always equals the window. Admit nothing without a credit, return the credit only at the release boundary. And Little's law gives you the sizing model: mean residence is the window divided by the service rate.

::eq[credit-window]

A: Then authority. The rule at every hop is containment: the child's allowed accesses are a subset of the parent's. Not broader, never broader. And the chapter is careful about what the subset means: concrete operations on resources, not labels like tool names.

B: The confused-deputy scenario is nasty. A worker spawns an inspection child and names the root orchestrator as its parent. If the runtime resolves authority from the claimed parent identity, that child inherits publication credentials it should never see. The defense is that authority travels in the reference the child holds, never in the identity it claims.

A: Permissions can be shared, but budgets must be partitioned, atomically, or two siblings racing can overdraw the parent's allowance. And approval binds to the exact operation: the task, the content hash, the destination, the base preconditions. Change one byte and you need a fresh approval. Validation passing, approval granted, publication executed: three distinct events, none fungible.

B: Which brings us to the verdict. Everything so far made delegation governable. None of it made delegation worth it. For that you need the matched trial, and the bar is set by token arithmetic. The production research system the chapter cites: a single agent burns four times the tokens of a chat interaction. The multi-agent version burns fifteen times.

A: Ratio three point seven five. So delegation breaks even on cost per accepted task only if acceptance improves almost four-fold, which is mathematically impossible whenever the single-agent baseline passes more than about twenty-seven percent of tasks. And the reported improvement, ninety percent, still leaves cost per accepted task at nearly double.

::eq[delegation-breakeven]

B: Before running the expensive trial, scaling models nominate which worker counts deserve one. The universal scalability law separates two failure mechanisms: contention, the work that serializes, and coherency, pairwise reconciliation. The repair partition, high coherency, peaks at six workers. The research fan-out, low coherency, peaks at twenty-one.

::eq[usl-capacity]

A: Same-shaped curve, wildly different peaks. And the chapter warns the fitted coefficient cannot distinguish true peer reconciliation from a supervisor just processing receipts one at a time. Only traces can.

::fig[repair-and-research-capacity]

B: And the trial itself. One hundred matched migration tasks per configuration. The fleet and the single controller both accept eighty. Same gross acceptance. But the fleet delivers seventy-eight on time against the controller's seventy, at medians of a hundred eighty versus two hundred forty seconds.

::fig[matched-migration-cohort]

A: The cost: eighteen dollars of cohort spend against twelve. So cost per accepted task is one point five times higher. But that's the wrong frame, the chapter says. The right frame: the fleet bought eight extra on-time acceptances for six dollars. Seventy-five cents each. Is an on-time migration worth seventy-five cents to you? That's a business question, and the engineering just has to price it honestly.

B: Every initiated task in the denominator, right-censoring for tasks still running at the cutoff, full system boundary in the cost. The discipline matters as much as the numbers. Because the moment you drop timeouts or meter only successful workers, every delegation looks worth it.

A: So the throughline, one more time. Delegation adds boundaries. Every boundary is a place where evidence has to replace assumption. The envelope says what may cross. The dependency record says what may publish. The credit window says what may accumulate. The attenuated grant says what may be attempted. And the matched comparison says whether the whole design earns its tax.

B: And the loop continues. The next chapter prices all of this properly: what a fleet actually costs to run in production, and when agents pay for themselves at all. That's agent economics, and it is where this volume ends.

A: Thanks for listening. Read the packet, try the quiz, and we'll see you for the finale.
