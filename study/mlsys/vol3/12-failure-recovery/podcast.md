# hosts: Marcus | Iris

A: Today, failure recovery, chapter twelve. A durable record tells a restarted agent what it intended and what it observed, but the record does not change the world. The test environment may still be billing, the timeout says nothing, and every health check is green while the edits alternate. Where does recovery actually start?

B: With a refusal. A timeout is not a failure, an absent query result is not a success, and every dispatched operation sits in one of three evidence states: established, established absent, or unknown. Unknown is where outcomes start, and only correlated evidence, read through the endpoint's contract, moves them out.

A: Why does that matter so much?

B: Because the two wrong guesses are both expensive. Read timeout as failure and you send a second provisioning request, which can leak a second billed environment. Read it as success and you build on an effect that may never have happened. Unknown keeps its liability reservation, keeps a named owner, and blocks every forward action that presupposes either branch.

::fig[evidence-states]

A: And this is not a defect of one particular tool.

B: No, it is the two generals problem. Over a channel that can lose messages, no finite exchange lets both sides know the last message arrived. And in a fully asynchronous system you cannot tell a crashed process from a slow one. Every tool-call timeout inherits that ambiguity, permanently.

A: So why can't the runtime and the cloud service just share a transaction?

B: Because they commit in separate administrative domains. Two-phase commit needs a prepare phase that external endpoints do not offer, and even where they could, holding locks across model generation and human review would stall everyone else. What remains is compensation: a forward operation that establishes acceptable postconditions after the effect has already committed. It never erases history. The provisioning event, the network logs, the accrued charges, all permanent.

A: The saga pattern, then.

B: Right. Partition the trajectory into independently committed steps, pair each with a compensating action. But here is the twist: Gray's original coordinator logged the compensator after the forward step returned. That is too late for an agent. A dropped connection would orphan live infrastructure with no recovery record.

A: So the obligation gets registered first.

B: Before the dispatch, yes, and that creates an addressing problem, because the environment handle you need for teardown does not exist yet. The answer is a cleanup template: registered durably before forward dispatch, binding the endpoint-generated identifier later, when evidence arrives.

::fig[obligation-registration-timeline]

A: What goes wrong without it?

B: The orphaned-resource race. A naive runtime queries the service, sees no environment, closes the cleanup record. But the original request was just delayed, the environment materializes seconds later, and now it bills indefinitely with no controlling process.

A: And when compensation does run, what does it actually restore?

B: Only what its contract declares. Semantic compensation succeeds when the compensated state and the pre-forward state agree on every declared postcondition predicate: the environment is unallocated, no admitted test depends on it. Billing records and audit histories sit outside the predicate set. Financial settlement runs its own lifecycle, hours behind.

A: Now the forward recovery question. The environment is running, only the test config failed validation. Repair or rebuild?

B: Price it with costs still ahead, never sunk costs. The fallback, unwind plus rebuild, is 86.6 seconds and about sixteen cents. One bounded repair attempt is 4 seconds and about a cent. Expected cost of trying first is the attempt cost plus the failure probability times the fallback. Break-even is when the success probability exceeds the ratio, 4.7 percent on time.

A: One success in sixteen attempts justifies the try?

B: Exactly. And at even odds it nearly halves the expected time to readiness, 47 seconds against 87. But the cap is what makes it safe: a repair episode with a counter that increments at admission, not success, so failures and timeouts cannot evade the allowance, and renaming the step does not reset the budget.

::fig[repair-vs-rebuild-breakeven]

A: Some effects cannot be compensated at all, though.

B: Right. Publishing a package to a registry, rolling a config across a live fleet: no operation in the agent's authority pulls back downloaded artifacts or undoes dropped customer requests. That is the pivot action, and it splits its commitment region into compensable preparation before and irreversible follow-up after.

A: So the organizing rule is?

B: Every validation that can legitimately precede commitment belongs before the pivot. The publishing workflow makes it concrete: publish first, validate second, and the defective package is already publicly mirrored when the check fails. Reorder it: validate locally, stage privately, publish, then notify after evidence.

A: And the pricing?

B: Expected irreversible loss sums defect probability times consequence times the unrecoverable fraction. In the remediation scenario, rollout-first carries 480 dollars of expected loss. Canary-first drops it to 134, a 3.6 times reduction. And 71 percent of that residual is changes the canary misses, not imperfect reverts, so catch rate is the investment that matters.

::fig[commitment-region-reorder]

A: What about a crash between the pivot and its follow-ups?

B: The outbox. Stage the follow-up obligation in the same local transaction that records the pivot's outcome. And before any irreversible commitment, the finalization contract names what the protected reserve buys: allowable remediation, deadlines, escalation targets. If automated finalization fails, a complete handoff record goes to a human whose acknowledgment transfers custody.

A: Now the failures that never raise an error. The agent oscillates between two edits for dozens of turns, every call succeeding.

B: Classical heartbeats cannot catch it, because they detect absence of activity and the looping agent is hyperactive. The semantic watchdog monitors task-level progress evidence instead: repeated state digests, stagnant verification results, repeated action-and-outcome pairs. All heuristics, all fallible, but detection is decoupled from control. The detector signals; the admission hold, enforced by the runtime rather than the model, is what stops new work.

A: And the cost of missing the loop is computable.

B: Every looped turn resends the whole growing context. Run to the 50-turn ceiling: 1.4 million input tokens, four dollars forty-two, 500 seconds. A stop at turn 4: five cents, 40 seconds. Eighty-nine times cheaper. Detection latency is the dominant price of unproductive work.

::fig[watchdog-loop-cost]

A: Meanwhile the test service degrades and everyone helpfully retries.

B: And the allowances multiply. Three attempts in the agent loop, each retried three times by the gateway, each of those three times by the client library: 27 wire attempts where one coordinated owner sends 3. The fix is architectural: one retry owner per dependency, everyone else surfaces failure upward.

A: Timing matters too.

B: A hundred twenty-eight retries fired in the same 2-millisecond window is an instantaneous rate of 64,000 per second, and the synchronized cohort can itself be the outage. Spread over 2 seconds of jitter: 64 per second. A thousand times thinner.

A: And the bulkhead?

B: Capacity isolation. A burst of 256 blocking calls uncapped occupies 256 of 300 workers, evicting every other tenant. Capped at 64 plus a small queue, 160 calls reject fast and cheap at admission while 236 workers stay protected. Slow cascade becomes fast bounded refusal.

::fig[retry-amplification-stack]

A: End with the incident. Knight Capital, August 2012.

B: The deployment missed one of eight servers, which still held Power Peg, a trading function retired nine years earlier, and the new code reused its activation flag. Orders hit the stale path, which could not track cumulative fills, and kept routing child orders for 212 parent orders already complete. Ninety-seven automated warning emails arrived before the open and were disregarded. Forty-five minutes: over 4 million executions, 397 million shares, 460 million dollars lost.

A: And the compounding failure was the recovery itself.

B: Operators uninstalled the new code from the seven correct servers, routing everything into Power Peg across the whole cluster. Two runtime lessons. Containment lives in the external supervisor; halting a trajectory never depends on the cooperation of the thing being halted. And recovery actions pass the same admission checks as forward work, so an unvetted rollback cannot activate an untested path.

::fig[knight-capital-timeline]

A: The conservation check has to live outside the component too.

B: Same separation as the watchdog. A component cannot be trusted to report its own misbehavior. And when restrictions are sequenced during an incident, order by exposure removed per minute of confirmation time, because every unconfirmed source keeps leaking in parallel, subject to two overrides: never destroy the incident record, never strand a registered cleanup.

A: So how do you evaluate a recovery policy?

B: Not by whether the run finished. Count accepted tasks, residual obligations, and unresolved outcomes. A trajectory that completes its plan while leaking a billed environment is worse than one that abandons it with every obligation settled and owned. Recovery starts where recording ends, and it ends when nothing is left leaking.
