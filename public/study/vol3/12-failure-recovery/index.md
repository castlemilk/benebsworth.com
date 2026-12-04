---
title: "Failure Recovery — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/12_failure_recovery/12_failure_recovery.html"
canonical_url: "https://benebsworth.com/study/vol3/12-failure-recovery/"
---

# Failure Recovery: Study Packet

A durable record tells a restarted agent what it intended and what it observed, but the record does not change the world. The remote environment keeps billing, the timeout says nothing, and every health check is green while the edits alternate. So how does the runtime settle what it owes, and when does it stop?

## Thesis

The durable log reconstructs what the runtime intended and observed, but passive records cannot tear down an orphaned environment, resolve a lost acknowledgment, or decide whether another attempt is worth its cost. Recovery is decision-making on incomplete evidence, and it starts with a refusal: a timeout is not a failure, an absence is not a success, and every dispatched operation sits in one of three evidence states until correlated proof moves it. The runtime registers the cleanup it owes before the effect that creates it, weighs repair against unwinding by costs still ahead rather than costs already spent, pushes every check it can ahead of the irreversible pivot, and watches for the failures that never raise an error at all. Over a long horizon, the authority an agent has exercised becomes a set of obligations the runtime must settle, and the measure of recovery is not that the run finished but that nothing is left leaking.

## Guided notes

### Why recording is not recovering

The replacement worker restores workspace snapshot ws_r18 and folds the surviving log: the integration test's outcome is unknown, and the provisioned test environment may or may not exist. Rolling back the local workspace resets files the runtime controls, while the remote environment keeps running and billing. **Local rollback cannot undo distributed side effects** *(why it matters: Reclaiming external resources requires an explicit compensating operation plus evidence that its postconditions actually hold.)*. The runtime faces a choice the record alone cannot make: wait for delayed evidence, attempt a targeted repair, unwind what it can, or hand the obligations to a human.

Worse, the timeout that hides the provisioning reply is not a defect of this one tool. Over a channel that can lose messages, no finite exchange lets both parties know the last message arrived, and in a fully asynchronous system a crashed process cannot be told apart from a slow one. Every tool-call timeout inherits that ambiguity. A runtime that reads timeout as failure sends a second request and can leak a second resource; one that reads it as success builds on an effect that may never have happened. Recovery therefore runs on **three evidence states** *(why it matters: Established, established absent, or unknown. An outcome starts unknown and only correlated evidence, read through the endpoint's contract, moves it.)*: an unknown outcome keeps its liability reservation, keeps a durable record with a named owner, and blocks any forward action that presupposes either success or failure.

The failures that never raise an error are the harder half of the chapter. A trajectory can alternate between two edits for dozens of turns, every call returning success and every health check green, while each turn resends a longer context. Recovery is therefore not only about what escaped but about what continues: the runtime must halt work that makes no progress at the gate where new actions are admitted, because a warning in the prompt is advice the model may ignore and a runtime bound is not.

![Three evidence states govern every dispatched operation](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/evidence-states.svg)

*Every outcome begins unknown and moves to established or established absent only through correlated evidence read through the endpoint's contract. A timeout, an absent query result, or an accepted-but-pending status moves nothing, and the unknown outcome keeps its liability reservation, its named owner, and its block on forward actions that presuppose either branch.*
### Why no shared transaction spans the runtime and its tools

Rolling back the runtime's local database cannot reach across the network to deallocate a remote virtual machine. The cloud provider's service may run strict ACID transactions internally, but its database and the runtime's log commit in separate administrative domains with no shared atomic boundary. Two-phase commit cannot fix this. External endpoints commit each request on receipt and rarely expose a prepare phase, and even where they could, holding locks across model generation, long integration tests, or human review would stall competing work for unacceptable periods. Across independent services, recovery relies on tentative operations, explicit cancellations, and idempotent exchanges rather than a shared transaction.

What remains is compensation: **a forward operation that establishes acceptable postconditions** *(why it matters: Compensation does not erase history. The provisioning event, network logs, and accrued charges remain permanent, and the teardown request itself can fail.)* after a prior effect has already committed. The saga pattern structures this: partition the trajectory into independently committed steps and pair each with a compensating action. Gray's 1981 coordinator logged the compensator only after the forward step returned, which is too late for an agent: a dropped connection would orphan live infrastructure with no recovery record. The trajectory saga records the obligation first.

The admission check governs every candidate operation equally, whether forward progress, a retry, a repair, a status probe, or a cleanup. Recovery operations receive no exemption: valid authority, satisfied dependencies, capacity, deadline headroom, and a reservation whose bounded liability fits beside unsettled operations and the protected finalization reserve. Organizational liability does outlive the reasoning loop, though, so administrative cleanup backed by independent operational credentials can still pass admission and decommission orphaned resources after model-directed continuation has ended.

### How obligations get registered before the effect

Registering a compensating step before dispatch creates an addressing problem: the environment handle needed for teardown does not exist yet. Waiting for the reply to log the cleanup would open a crash window in which a dropped connection orphans a live, billed environment with no local record. The runtime instead durably registers a cleanup template before forward dispatch, binding the target identifier when evidence arrives. The logical operation identities are stable across retries and restarts: provision_test_env_r18 and release_test_env_r18 name the operations, while env_r18_01, the endpoint-generated handle, becomes known only when correlated evidence settles the forward operation.

The template records the exact forward operation and payload, the authorized capability scope, preconditions, dependencies, and the binding rule, and it rides the forward attempt's own storage acknowledgment, so intent-before-effect now covers **the recovery obligation itself** *(why it matters: The obligation is a binding commitment for future recovery, not a claim that the resource exists. Missing evidence authorizes neither another creation nor a closed cleanup.)*. The orphaned-resource race is the failure this prevents: a naive runtime queries the service, observes the environment absent, and closes the cleanup record, while the original request was merely delayed and the environment materializes seconds later, billing indefinitely with no controlling process.

Compensation is semantic, never physical. Releasing the environment terminates its allocation; it does not un-send packets, erase audit logs, or refund consumed compute. The compensation contract declares a set of postcondition predicates, and the compensation succeeds exactly when the compensated state and the pre-forward state agree on every one of them. Billing records and audit histories sit outside the predicate set, which is why financial settlement runs its own lifecycle, often hours behind teardown. The contract also moves with the world: if a peer workflow has attached to the environment for joint debugging, the admission check inspects live ownership at the moment of compensation rather than following stale planning text.

![Register the cleanup before the effect, bind the handle on evidence](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/obligation-registration-timeline.svg)

*The cleanup template is written durably before forward dispatch, riding the forward attempt's own storage acknowledgment. The endpoint-generated environment identifier binds only when correlated evidence arrives. Waiting for the reply to register the cleanup would open a crash window in which a dropped connection orphans live, billed infrastructure with no recovery record.*
### What cleanup itself owes

Cleanup actions cross the same external boundaries as forward actions, so they face the same failure modes and follow the same rules: admission control, durable intent before dispatch, a fresh attempt identity per retry, and retirement only on verifiable outcome evidence. If a release call times out, three states remain possible: gone, still deallocating, or still allocated. The settlement rule keeps all three open, and if cleanup cannot progress within its budget, the obligation stays on record with its accumulated evidence and an assigned escalation owner. **A failed trajectory can terminate safely without masking unresolved external leaks** *(why it matters: The handoff record captures verified state changes, indeterminate operations, active leases, unreleased reservations, and the next responsible owner.)*.

Obligations also have structure. The cleanup graph orders compensations by dependency rather than by simple reverse invocation order, because a reversed undo stack of inverse calls breaks the moment an endpoint drops responses or reuses identifiers. Compensation is scoped to branches too: abandoning one exploratory branch triggers only the obligations that branch registered, not the teardown of shared infrastructure other branches still depend on.

### When another attempt beats unwinding

When the environment is already running and only the test configuration failed validation, tearing down and rebuilding wastes every second spent provisioning. Yet repairing without a cap turns a bounded fix into an open-ended loop. Forward recovery prices the choice with costs still ahead, never sunk costs. One bounded repair attempt costs R and succeeds with probability p; unwinding and rebuilding to the same readiness endpoint costs F. The expected cost of trying repair first is R plus one-minus-p times F, so **repair first pays whenever p exceeds R over F** *(why it matters: The break-even probability is the ratio of the attempt's cost to the fallback's. At the scenario's prices, one success in sixteen attempts justifies the try.)*. The scenario puts numbers on it: the fallback is 86.6 seconds and 16.2 cents, one bounded repair call is 4.09 seconds and about one cent, so break-even is 4.7 percent on time and 6.1 percent on dollars. At an assumed even chance of success, repair-first cuts expected time to readiness nearly in half.

The cap is what makes the arithmetic safe. Corrective attempts are grouped into a bounded repair episode with a unique identity and an attempt counter against an explicit allowance. The counter increments at admission rather than success, so failed, timed-out, and aborted executions cannot evade the limit, and transport retries stay tied to their parent operations rather than silently consuming fresh allowance. An agent that renames the step does not reset its budget.

![Repair first pays above a small break-even probability](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/repair-vs-rebuild-breakeven.svg)

*The expected cost of attempting one bounded repair before falling back is the attempt cost plus the failure probability times the fallback cost. It crosses the immediate-fallback line at a break-even probability of 4.7 percent on time and 6.1 percent on dollars; one success in sixteen justifies the try, and at even odds the expected time to readiness is nearly halved.*
### What cannot be undone

Releasing a test environment is compensable: the allocation ends even though the charges remain. Publishing a package to a registry or rolling a configuration across a live fleet is different, because no operation in the agent's authority can pull back downloaded artifacts or undo dropped customer requests. Reversibility is always relative to a boundary of control, and every effect carries one of three recovery contracts: restore selected state, compensate a known effect, or manage a commitment that cannot be undone within scope. The third kind is a **pivot action** *(why it matters: The designated irreversible commitment within a bounded region of a plan, after which restoring the region's precommitment state stops being an available strategy. Being a pivot is a property of the action under this authority grant, not of the endpoint name.)*, and it splits its commitment region into compensable preparation before and irreversible follow-up after.

The organizing rule follows directly: every validation that can legitimately precede commitment belongs before the pivot. The publishing workflow makes the mistake concrete: publish first and validate signatures second, and the defective package is already mirrored publicly when the check fails. The reordered plan validates locally, stages release notes privately, confirms authority and records intent, publishes, then delivers the staged notification after publication evidence. Nothing a check catches before the pivot can become permanent damage. True dependencies bound the hoisting: confirming that a public mirror resolves the new identifier cannot run before release, so that verification stays after the pivot as an explicitly owned operational risk.

The pricing formula names what reordering buys. The expected irreversible loss of a plan sums, over every action, the probability the action is defective times its consequence times the unrecoverable fraction. A pre-pivot canary check transforms an unrecoverable failure mode into a partially compensable rollback, but only by the product of its catch rate and its revert fidelity, and keeping those factors apart shows which one an engineering investment moves. The remediation scenario prices it: rollout-first carries **\$480 of expected loss against \$134 for canary-first** *(why it matters: A 3.6 times reduction, and 71 percent of the residual loss comes from defective changes the canary misses rather than from imperfect reverts, which is why catch rate is the investment that matters. Raising the catch rate to 0.9 cuts the residual to \$91.)*, and the residual is dominated by the changes the canary misses, not by imperfect reversion. Compare that residual against the \$20.45 cost of one remediation attempt: the unchecked pivot loses more than twenty attempts' worth of budget in expectation.

A pivot does not end the bookkeeping. Crashing between the pivot and a dependent follow-up can leave the commitment complete while the obligation vanishes, so the runtime stages follow-ups in an outbox, a durable local log of outbound obligations written in the same local transaction that records the pivot's outcome. And before any irreversible commitment, the finalization contract names what the protected reserve must buy: allowable remediation, resource bounds, hard deadlines, and the escalation targets for anything left unresolved. When automated finalization cannot establish the postconditions, the runtime writes the complete handoff record and pages a human whose acknowledgment transfers custody.

![Hoisting checks ahead of the pivot prices the reorder](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/commitment-region-reorder.svg)

*The naive plan publishes first and validates second, so a caught defect is already public. The reordered plan runs every legitimate check and compensable preparation before the publish pivot, then notifies in a second region after publication evidence. In the remediation scenario the same reordering cuts expected irreversible loss from 480 dollars to 134, a 3.6 times reduction.*
### How work halts without an error

After the targeted check on r18 fails, the agent can oscillate between two edits that each undo the other and reproduce the exact same test failure. Every invocation succeeds, every health check is green, and the trace lengthens while the defect sits untouched. Classical liveness monitoring cannot catch this: heartbeats detect the absence of activity, and a looping agent is hyperactive. Hard cumulative caps eventually stop the runaway, but only after it consumes nearly its entire budget. The semantic watchdog supplies the missing evidence: **a runtime policy that monitors task-level observations** *(why it matters: Detection is decoupled from control. The detector supplies the heuristic signal; the admission hold, enforced by the runtime rather than the model, is what stops new work. Liveness cannot be proven from finite observations, so the watchdog converts the question into a safety property a gate can enforce.)*, flags stagnation or oscillation, and executes a bounded intervention through the admission hold rather than through prompt advice.

Three signals cover the primary patterns, each with its own failure modes. Repeated captured state flags a candidate whose canonicalized digest returns to a previously recorded projection within a bounded window, though planned backtracking repeats contents legitimately. Stagnant verification results flag declared metrics that fail to improve over an interval, though exploration can worsen a metric temporarily. Repeated proposed action and outcome flags similar requests recurring after the same failure, though waiting on a valid job can look identical. All three are heuristics inside the budget envelope: a malfunctioning detector can never grant more attempts than the hard ceilings permit.

The cost of missing the loop is computable. With 1,000 tokens of first input, 1,100 tokens appended per turn, and 10 seconds per turn, an undetected loop running to the 50-turn ceiling resends **1.4 million input tokens for \$4.42 and 500 seconds** *(why it matters: A stop after 4 turns spends 10,600 input tokens, 5 cents, and 40 seconds. The ratio is 89 times on cost. Every looped turn resends the whole append-only context, so the bill grows faster than the turn count.)*; an intervention after 4 turns spends 10,600 tokens, 5 cents, and 40 seconds. The ratio is 89 times on cost because every looped turn resends the whole growing context. Detection latency is the dominant term in the price of unproductive work, which is why progress evidence is worth engineering even though the signals are heuristic.

![The loop bill grows faster than the turn count](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/watchdog-loop-cost.svg)

*An undetected oscillating loop resends the whole append-only context every turn, so cost accumulates superlinearly: 1.4 million input tokens, 4.42 dollars, and 500 seconds by the 50-turn ceiling. A watchdog stop after 4 turns spends 10,600 tokens, 5 cents, and 40 seconds, an 89 times ratio. Detection latency, not the budget ceiling, is the price that matters.*
### How retries multiply against a failing dependency

When the testing service degrades, every layer of the stack can helpfully retry on its own allowance, and the allowances multiply. Three attempts each in the agent loop, the gateway, and the client library produce **27 wire attempts where a coordinated owner would send 3** *(why it matters: Retry amplification: independent layers each exhaust their own allowance against the same failure. The fix is a single retry owner per dependency, with the other layers surfacing the failure rather than masking it.)*, nine times the load on a dependency that is already failing. The fix is architectural, not behavioral: one retry owner per dependency, with other layers surfacing failure upward rather than masking it.

Timing matters as much as count. When 128 retries fire inside the same 2 millisecond window after a shared stimulus, the instantaneous rate is 64,000 per second; spreading the same retries uniformly over a 2-second jitter span averages 64 per second. The spread ratio is **1,000 times, and a synchronized cohort can itself be the outage** *(why it matters: Decorrelated jitter converts a convoy into a drizzle. Expected arrivals in any 2 millisecond window drop from 128 to 0.128.)*. Circuit breakers add the scoped response: a breaker classifies failures, opens for the specific dependency and operation family rather than globally, and lets a probe through after a cool-down, because a breaker that trips on all traffic punishes healthy operations alongside degraded ones.

Even disciplined retries need capacity isolation. A burst of 256 blocking calls to a stalled tool, uncapped, occupies 256 of 300 workers and leaves 44 for every other tenant. Capped at 64 with 32 queued, the same burst rejects 160 calls fast while **236 workers stay protected** *(why it matters: Bulkhead isolation: the cap converts a slow cascading failure into fast, bounded rejection. The rejected calls fail cheaply at admission instead of occupying workers while the dependency lies stalled.)*. The bulkhead converts a slow cascade into a fast, bounded refusal, and rejection at admission costs nothing like occupancy of a worker while the dependency lies stalled.

![Independent retry allowances multiply against the failure](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/retry-amplification-stack.svg)

*Three attempts in the agent loop, each retried three times by the gateway, each of those retried three times by the client library, produce 27 wire attempts against a dependency that is already failing, where a single coordinated retry owner would send 3. The fix is architectural: one owner per dependency, with other layers surfacing failure upward.*
### What incident containment owes

On August 1, 2012, Knight Capital's order router deployment missed one of its eight servers, which still held Power Peg, a trading function retired in 2003 whose activation flag the new code reused. Orders carrying the flag triggered the stale path, which lacked any logic to track cumulative fills and continuously routed child orders for 212 parent orders already complete. Over roughly 45 minutes the router executed more than 4 million trades across 154 stocks totaling over 397 million shares, accumulating a \$3.5 billion net long position and a \$3.15 billion net short position, for a realized loss of **\$460 million** *(why it matters: The SEC order's figures. Ninety seven automated warning emails arrived before the market opened and were disregarded because the system did not classify them as critical.)*. The compounding failures are the lesson. Knight had no conservation check comparing orders leaving the router against orders entering it, no mechanism to halt the router on abnormal activity, and when operators intervened they uninstalled the new code from the seven correct servers, directing all remaining traffic into Power Peg across the entire cluster.

The two failures map directly onto runtime obligations. First, containment must live in the external supervisor, enforced at dispatch boundaries: halting a trajectory can never depend on the cooperative shutdown of the thing being halted. Second, recovery actions must be registered in advance and pass the same admission checks as forward work, so an unvetted rollback cannot activate an untested path. And the conservation check itself must live **outside the component it checks** *(why it matters: The same separation that keeps the watchdog's detector outside the model whose progress it judges. A component cannot be trusted to report its own misbehavior.)*.

Containment is also sequenced. Until a restriction is confirmed, its source keeps leaking: rollouts keep changing hosts, adapters keep forwarding queued requests, other trajectories keep retrieving a tainted artifact. Spending a minute confirming one restriction delays every remaining restriction by the same minute, so the ordering rule is exposure removed per minute of confirmation time, and a fast restriction on a moderate leak can rightly precede a slow restriction on a severe one. Two constraints override the ranking: no restriction may destroy the incident record, and none may strand a registered cleanup by revoking the grant the cleanup needs. Containment narrows the blast radius while preserving evidence; it does not pretend prior side effects have stopped.

![Recovery failures compounded the deployment defect](https://benebsworth.com/study/vol3/12-failure-recovery/diagrams/knight-capital-timeline.svg)

*The 2012 Knight Capital incident: a deployment missed one of eight servers, a reused flag woke retired Power Peg code, and 97 automated warning emails were disregarded. Operators then uninstalled the good code from the seven correct servers, routing everything into the defective path: 45 minutes, over 4 million executions, 397 million shares, 460 million dollars lost. Halts and conservation checks must live outside the component they check, and recovery actions must pass the same admission as forward work.*
### How the mechanisms compose

The recovery worksheet assembles the chapter in order. The durable log and checkpoint rebuild what was intended and observed. Evidence states keep the unknown owned. The pre-registered cleanup template for the test environment binds env_r18_01 when evidence arrives, and the cleanup graph orders what compensation owes. Forward repair gets one bounded episode because its break-even arithmetic favors the try. The fleet rollout, had the task included one, would have been organized as a commitment region with every check hoisted ahead of its pivot and an outbox staging its follow-ups. The watchdog watches progress while budgets watch consumption, breakers and the single retry owner protect the degraded test service, and the bulkhead keeps a burst of blocking calls from evicting every other tenant. If a security incident is suspected, the containment protocol holds admission, restricts channels, preserves the record, and governs cleanup, in the order that removes the most exposure per minute.

Evaluation closes the loop, and it is not local status. A recovery policy is measured by **accepted tasks, residual obligations, and unresolved outcomes** *(why it matters: Not by whether the run finished. A trajectory that terminates cleanly while leaking a billed environment is a failure the finish line cannot see.)*: a trajectory that finishes its plan while leaking a billed environment, or abandons it while every obligation is settled and owned, are respectively worse and better than their surface outcomes suggest. The fallacies are the negations of the same lessons: treating timeout as failure, undo as inverse invocation, compensation as erasure, green health checks as progress, retry allowances as independent, and containment as the end of the story.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Repair break-even probability | p* = R/F; 4.7% time, 6.1% dollars | Try one bounded repair when at least 1 in 16 succeeds. |
| Repair-first expectation at p=0.5 | 47.4 s vs 86.6 s fallback; \$0.091 vs \$0.162 | Cut expected time to readiness nearly in half. |
| Pivot reorder loss | \$480 rollout-first vs \$134 canary-first, 3.6× | Hoist every legitimate check ahead of the pivot. |
| Residual loss composition | 71% from missed catches; catch 0.9 → \$91 | Invest in catch rate before revert fidelity. |
| Undetected loop cost | \$4.42/500 s ceiling vs \$0.05/40 s stop at 4 turns, 89× | Price detection latency, not just budget caps. |
| Retry amplification | 3 layers × 3 attempts = 27 wire attempts vs 3 coordinated | Assign one retry owner per dependency. |
| Jitter spread | 64,000/s synchronized vs 64/s jittered, 1000× | Spread retry cohorts over a jitter window. |
| Bulkhead protection | 236 of 300 workers protected; 160 rejected fast | Cap blocking calls; reject cheaply at admission. |
| Knight Capital loss | \$460M in 45 min; 4M+ executions, 397M+ shares | Halts and conservation checks live outside the component. |

## Glossary

- **Evidence states**: established, established absent, or unknown; an outcome starts unknown and only correlated evidence moves it.
- **Compensation**: a forward operation establishing declared postconditions after a committed effect, never an erasure of history.
- **Cleanup template**: the durable recovery obligation registered before forward dispatch, binding the resource identifier when evidence arrives.
- **Orphaned resource**: infrastructure left billing with no controlling process after a premature cleanup closure.
- **Repair episode**: a bounded group of corrective attempts with a counter that increments at admission, not success.
- **Pivot action**: the single irreversible commitment of a commitment region, splitting compensable preparation from irreversible follow-up.
- **Expected irreversible loss**: the sum over actions of defect probability times consequence times unrecoverable fraction.
- **Outbox**: the durable local log of outbound obligations written atomically with the state change that creates them.
- **Semantic watchdog**: a runtime policy monitoring task-level progress evidence and intervening through the admission hold.
- **Bulkhead**: a capacity cap that converts slow cascading failure into fast bounded rejection.

## → Ben's world

The droplet's hard block on destructive remote operations is the settlement rule as policy: a client-side timeout proves nothing about the remote mutation, so the system refuses to guess and a human reconciles. The four-tenant box is also a bulkhead problem in reverse. One tenant's runaway polling loop does not just waste its own budget; it shares a kernel, a network stack, and a Caddy front door with three other products. The chapter's answer is the same either way: cap the share, reject fast, keep 236 of 300 workers metaphorically protected.

The benchmark harness is the repair-episode discipline in production. Bounded attempts, incremental merge-protected results, and real-money reservations are exactly the pattern of costing recovery by what lies ahead rather than what is sunk. The retry-amplification lesson applies to the deploy scripts too: a deploy script that retries, inside a CI job that retries, inside a Makefile target that retries, is the three-layer stack waiting for its 27-attempt afternoon.

Knight Capital is the canonical argument for the work this repository already does. The e2e gates, the admission checks before dispatch, and the pre-push build are all hoisted checks in front of pivots. Deploying to production is the pivot; everything verified before it is compensation-free insurance. The operators' fatal rollback, uninstalling the good code from seven healthy servers, is what happens when recovery actions skip the same admission checks as forward work.

- Count the retry layers in one production deploy path and multiply their allowances. If the product exceeds one, name the owner.
- Write the cleanup template for one resource your automations provision, before the next time they provision it.

## Open questions

- The canary catch rate dominates residual pivot loss in the scenario, but what instrumentation would measure a real fleet's actual catch rate rather than its hoped-for one?
- Watchdog signals are heuristics inside the budget envelope. What false-positive rate makes a semantic watchdog net-negative on exploratory workloads?
- Containment ordering assumes exposure rates are known per source. How should a runtime estimate them during an incident that is still being understood?


---

## Self-test

1. A provisioning request times out after dispatch, and a status query returns nothing. What may the runtime conclude, and what must it do?
   - A. Treat the operation as failed because no confirming evidence exists, close out its reservation, and redispatch the provisioning request immediately to keep the task moving
   - B. Keep the outcome unknown: retain the liability reservation and the named owner, and block every forward action that presupposes either the success or the failure of the provisioning request
   - C. Treat the operation as succeeded but unconfirmed, proceed with the integration testing it blocks, and let a background process keep polling for the missing acknowledgment meanwhile
   - D. Hold the record open for a fixed grace period, then close it as abandoned, because indefinite uncertainty otherwise blocks all forward progress on the task in the incident window that follows under the same admission rules

2. Why does the trajectory saga register the cleanup template before dispatching the provisioning request, when the environment handle it must target does not yet exist?
   - A. Because pre-registration lets the endpoint pre-allocate teardown capacity alongside the provisioning request, which measurably reduces the latency of any later release call the runtime must make
   - B. Because registering the cleanup only after the reply arrives would couple the recovery bookkeeping to forward success, making compensation conditional on exactly the wrong event in the failure cases that matter
   - C. Because a crash between dispatch and registration would orphan a live, billed environment with no local recovery record; the endpoint-generated identifier is bound later, when correlated evidence arrives
   - D. Because the write-ahead log cannot accept new records once dispatch of an operation has begun, so every piece of recovery metadata for the operation must be appended before it

3. Releasing the test environment env_r18_01 returns success. Which claim does semantic compensation actually support?
   - A. The environment now matches its pre-provisioning state in every observable respect, since a successful release reverses the allocation along with the billing records and audit entries the provisioning created
   - B. The declared postcondition predicates hold, such as the environment being unallocated and no admitted test depending on it, while billing residue and audit history follow their own settlement lifecycles
   - C. The release is final and the cleanup obligation may be fully closed without further checks, because a success return from the endpoint constitutes verifiable outcome evidence of the declared postconditions
   - D. The compensation may be rerun safely any number of times without coordination, because release operations are inherently idempotent on cloud provider endpoints regardless of their contracts

4. Unwinding and rebuilding costs 86.6 seconds, and one bounded repair attempt costs 4.09 seconds. At what repair success probability does attempting repair first become cheaper in expectation on time?
   - A. Above roughly 50 percent, because the repair must be more likely than not before diverting effort from the known fallback path can be justified on expected value grounds
   - B. Above roughly 21 percent, since the attempt costs about one fifth of the fallback once its validation time is included in the comparison alongside the pure model generation time
   - C. Above roughly 4.7 percent, since the break-even is the attempt cost divided by the fallback cost, and even one success in sixteen attempts already justifies trying repair first on time
   - D. Only when success is certain, because any failed repair adds its full cost on top of the unchanged fallback cost and therefore can never pay for itself in expectation in the incident window that follows

5. In the remediation scenario, expected irreversible loss falls from \$480 rollout-first to \$134 canary-first. What accounts for most of the remaining \$134?
   - A. Imperfect reversion of the defective changes the canary catches, because rolling back the canary slice cannot recall the client requests it already served during the exposure window
   - B. Defective changes the canary check misses entirely, which recover nothing because they proceed to the fleet-wide rollout in fully unrecoverable form with no compensating action available
   - C. The dollar cost of running the canary infrastructure itself, which the expected-loss definition counts as irreversible because it is spent regardless of whether a defect is present
   - D. Human approval latency at the pivot boundary, which the analysis prices as additional exposure while the fleet rollout waits for the engineer's review to complete in the incident window that follows

6. An agent oscillates between two edits for dozens of turns, every call returning success. Why do cumulative budget ceilings alone fail to address this failure well?
   - A. Because the ceilings halt the loop only after nearly the whole budget is consumed, while progress evidence can stop it after a handful of turns at a small fraction of that cost
   - B. Because budget ceilings are enforced through instructions in the prompt rather than at admission, and a looping agent has effectively learned to disregard its own operating instructions
   - C. Because each oscillating edit resets the consumption counters whenever the workspace state returns to a digest the trajectory has already recorded in an earlier turn
   - D. Because the loop's cost is dominated by output token generation, which the cumulative budget ceilings deliberately exclude from their accounting to avoid penalizing verbose tasks

7. The agent loop, the gateway, and the client library each retry three times against a degraded test service. What is the correct architectural response?
   - A. Reduce each layer's allowance from three attempts to two, which more than halves the worst-case amplification from twenty-seven wire attempts down to eight at full exhaustion
   - B. Designate one retry owner per dependency and have the other layers surface failure upward, because independent allowances multiply to 27 attempts where a coordinated owner sends 3
   - C. Add decorrelated jitter independently at every layer in the stack, so overlapping retry cohorts spread out in time even though the total attempt count they produce is unchanged
   - D. Open a single global circuit breaker after the first observed failure, so no operation of any kind reaches the dependency until a probe shows it has recovered in the incident window that follows

8. A burst of 256 blocking calls arrives against a stalled tool on a 300-worker fleet. What does capping the tool at 64 workers with a 32-deep queue actually buy?
   - A. It guarantees the queued calls eventually complete once the tool recovers, because the bounded queue preserves their ordering and none of them are dropped under load
   - B. It reduces total latency for the burst itself, because fewer concurrently occupied workers mean each blocking call is served faster by the remaining fleet capacity in the incident window that follows
   - C. It converts slow cascading failure into fast bounded rejection: 160 calls fail cheaply at admission while 236 workers stay available for every other tenant of the fleet
   - D. It prevents retry amplification across the stack, because callers whose invocations sit inside the bounded queue are unable to issue retries until those calls complete

9. Knight Capital's operators responded to the runaway router by uninstalling the new code from the seven correctly deployed servers, which routed all remaining traffic into the defective path. Which runtime obligation does this failure most directly violate?
   - A. The finalization contract, because the operators intervened in live trading without first declaring the hard deadlines and resource bounds a finalization phase requires
   - B. The outbox pattern, because the rollback intent should have been staged in durable local storage atomically with the incident record before any server was touched
   - C. The settlement rule, because the operators acted while the router's state was still unknown rather than waiting for correlated evidence of which servers were defective
   - D. The rule that recovery actions are registered in advance and pass the same admission checks as forward work, so an unvetted rollback cannot activate an untested path

10. During an incident, several independent restriction actions are available, each with its own confirmation time. Which ordering minimizes total accumulated exposure?
    - A. Order by exposure removed per minute of confirmation time, subject to never destroying the incident record and never stranding a registered cleanup by revoking its grant
    - B. Order strictly by blast radius of the leak, because the most severe source always costs the most per minute of delay regardless of how long its restriction takes to confirm
    - C. Order by reverse dependency in the architecture, because downstream restrictions cannot meaningfully hold while upstream sources of the same exposure remain active
    - D. Issue every available restriction in parallel rather than sequencing them, because containment obligations overlap in practice and ordering is therefore unnecessary

## Answer key

1. B. A timeout and an empty status query are both compatible with the request being delayed, running, or completed. Only correlated evidence read through the endpoint's contract settles an outcome; unknown keeps its reservation, its owner, and its block on presupposing actions.

2. C. The crash window is the reason. The template is durable before the effect, the logical operation identity is stable across retries, and the endpoint-generated handle binds only when correlated evidence supports it.

3. B. Compensation establishes agreement on an explicitly declared predicate set only. Accrued charges and history sit outside it, asynchronous acceptance is not outcome evidence, and endpoint repeat contracts rather than assumptions govern safe retries.

4. C. Expected cost of repair-first is R + (1-p)F, which beats immediate fallback whenever p exceeds R/F. With R at 4.09 s and F at 86.6 s the break-even is 4.7 percent; the failed attempt's cost is already inside the formula.

5. B. The recoverable fraction is the product of catch rate and revert fidelity, and 71 percent of the residual comes from the missed-catch factor. Raising the catch rate to 0.9 cuts the residual to \$91, which is why catch rate is the investment that matters.

6. A. Caps respond to consumption, and consumption says nothing about progress. In the scenario the ceiling spends \$4.42 and 500 seconds while a watchdog stop at turn 4 spends 5 cents and 40 seconds, an 89 times difference driven by detection latency.

7. B. Amplification is multiplicative across layers, so trimming allowances only reduces the constant. The single-owner rule removes the multiplication itself; jitter spreads timing but not count, and a global breaker punishes healthy operations alongside degraded ones.

8. C. The bulkhead is capacity isolation, not a latency optimization. Uncapped, the burst occupies 256 workers and evicts every other tenant; capped, most of the fleet stays protected and rejection at admission costs nothing like occupancy.

9. D. The improvised rollback bypassed every control a forward deployment would have faced and activated the stale Power Peg path across the whole cluster. Recovery operations receive no admission exemptions, precisely because they are executed under stress.

10. A. Every unconfirmed source keeps leaking in parallel, and a minute spent confirming one restriction delays all the rest. The ratio rule means a fast restriction on a moderate leak can rightly precede a slow restriction on a severe one, subject to the two safety overrides.

## Audio overview

[Listen to the Marcus & Iris read-along (~10 min)](https://benebsworth.com/study-audio/vol3/12-failure-recovery.m4a) — a generated podcast walking this packet's argument.
