---
title: "Agent Harness — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/10_agent_harness/10_agent_harness.html"
canonical_url: "https://benebsworth.com/study/vol3/10-agent-harness/"
---

# Agent Harness: Study Packet

A repair trajectory can run for hours of wall-clock, hundreds of thousands of tokens, and dozens of model calls while approvals wait and other tenants queue. So where does the harness draw the boundary of a turn, a budget, and a trajectory, and what does each control cost when it is enforced honestly?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/10_agent_harness/10_agent_harness.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

A model proposes; the harness disposes. Between those two facts sits every control this chapter develops: the turn boundary where continuation is rechecked, the trajectory record only the harness may write, cancellation that acts during streaming rather than after it, escrow that binds an approval to one immutable proposal, admission that charges worst-case liability against reservations instead of settled spend, and budgets metered in turns, tokens, time, and dollars at once. For the r18 connection-pool repair, the harness is what makes pause mean pause, evidence mean evidence, and a dollar ceiling mean a dollar ceiling. At the price of serialized record updates, retained workspaces, and service credit carried across rounds.

## Guided notes

### Where control passes from the model to the harness

By the time a test runs against candidate r18, the harness has already made several distinct decisions. It assembled the context, admitted a model call, validated the completed proposal, admitted the tool invocation, and arranged to collect the result and assess it against the task contract. That chain is **one model-led turn** *(why it matters: A turn can contain several dispatch boundaries even though the model acts once.)* even when the tool yields and the worker serves another trajectory in the meantime. Continuation is checked immediately before the model dispatch and again before each external tool invocation, so the points where control can actually be exercised are the dispatch boundaries, not the reasoning steps.

The trajectory spans all the turns, and its record is the control plane's memory: task scope, lifecycle state, control requests, grants, resource commitments, and the live plan, plus references to the immutable revision, the assembled context, and any external job. Only the harness updates that record. A passing targeted test advances one live-plan step for r18 under the recorded container flags; the broader suite and the task's acceptance checks still carry their own evidence requirements, so one green test is a step, not a verdict.

References are what keep this cheap. The scheduler reads a small record while workspaces, logs, and remote jobs stay allocated underneath it. **A reference is not the resource** *(why it matters: Losing the handle to a running job strands its cost even when the job itself still exists.)*. Losing the handle means paying for work whose result can no longer be collected, which is why the record's references are themselves guarded state.

![Dispatch boundaries inside one turn](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/turn-dispatch-boundaries.svg)

*The harness assembles context, admits the model call, validates the completed proposal, admits the tool invocation, and collects the result. Continuation is rechecked immediately before the model dispatch and again before each external tool invocation, so control is exercised at the boundaries rather than between them.*
### How a pause takes effect during generation

A pause request can arrive while the model is streaming or while the r18 test runs remotely. The control path authenticates the operator and sets a pending hold as soon as the request is recorded; the hold blocks new admissions while in-flight work reaches a documented disposition. During generation the harness can request cancellation, fence off the local reply, and record usage as it becomes known. A partial tool proposal has no dispatch path at all, and a canceled reply records a different outcome from a completed reply that validation rejected. The first was stopped, the second was heard and refused.

The arithmetic is what forces this design. At an optimistic decode floor of 21.075 milliseconds per token on the reference node, a 4,096-token output allowance postpones the turn boundary by roughly 86.3 seconds before queueing and memory stalls. **A pause that waits for generation is not a pause** *(why it matters: Passive waiting would hold the operator for over a minute on one call, and serving queues only lengthen it.)* Halving the allowance halves the wait at fixed rate; streaming cancellation removes the dependence on generation length entirely. The harness therefore uses both mechanisms: turn boundaries govern discrete admission, while cancellation stops active generations in flight.

The lifecycle enters PAUSED from READY once the active call or wait has been reconciled for handoff. A remote test can remain tracked while paused if policy lets it finish, the evidence may still be worth collecting, or the harness can request its cancellation and await confirmation. Resume makes the trajectory eligible for fresh checks. Cancel and kill instead lead to FINALIZING, where standard admission stops, delegated access is revoked, the exit reason is recorded, and an owner remains for unresolved effects and charges. A kill can enforce local termination immediately, but **even a kill cannot unspend** *(why it matters: Local termination stops future work; committed remote mutations and consumed budget stay settled facts.)* what remote services already committed or the meter already consumed.

![Passive wait versus streaming cancellation](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/cancellation-timing.svg)

*At the single-request decode floor of 21.075 milliseconds per token, waiting out a 4,096-token reply postpones the boundary by about 86.3 seconds before queueing. Streaming cancellation acts in flight and removes the dependence on generation length entirely.*
### Who owns a result while the worker is away

The r18 test can run remotely while the worker returns to the shared pool because the harness registers the attempt before sending it. The operation entry names the owning trajectory, the logical operation, the attempt number, the expected revision, the observation policy, and the reservation, with the external handle attached when available. Registration is what makes the result ownable: the event handler stays active while the trajectory waits, pauses, or finalizes, and a callback first has to authenticate and match the registered attempt before it means anything.

Once matched, the harness records the physical outcome and settles whatever accounting the payload can substantiate. Observation eligibility is a separate decision. If a deadline already closed a turn with the outcome recorded as unknown, a later success settles the operation without rewriting that turn's observation. **Settling and observing are different events** *(why it matters: A cost can become final after the decision it would have informed has already been made and recorded.)* Evidence reaches a later context only if the eligibility policy still permits it, which is how the resumed r18 repair can use a valid test result while preserving the history of what it knew at each decision.

Follow the awkward cases. A fast callback can arrive before the dispatch response itself, and a duplicate can follow it; the registered attempt correlates both against one operation, and an idempotent update absorbs the repeat. A deadline, a retry, and then the original callback arriving late is the dangerous ordering. **a versioned record prevents the stale writer** *(why it matters: Without version checks, an old callback can overwrite newer state and resurrect a dead attempt.)* from overwriting the retry's truth. Meanwhile the inventory of what stays allocated while the worker yields, the sandbox, the workspace, the job subscription, the reserved budget, is exactly what escrow and admission must account for next.

![Settlement and observation are different events](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/late-evidence-timeline.svg)

*A deadline closes the turn with the outcome recorded as unknown; the original callback arriving late settles the operation without rewriting that turn's observation. The versioned record prevents the stale writer from overwriting the retry's state.*
### What an approval actually authorizes

The r18 submission proposal contains a specific patch and selected verification records. Before contacting the reviewer, the harness freezes that proposal in **approval escrow** *(why it matters: The binding is to immutable contents, not to the model's description of them.)* and binds the request to its task, version, immutable contents, intended action, and expiry. An authenticated decision can satisfy the approval requirement only for that active request; duplicate, withdrawn, and expired deliveries create no new authorization. Once approved, the proposal still passes dispatch checks for operator control, proposal freshness, credentials, target preconditions, and remaining budget. Approval is one gate, not the whole fence.

The races are the design. If an operator pauses during AWAITING_APPROVAL, the harness withdraws the outstanding request and records its disposition; a delayed click on that request has no power to resume the repair or submit the patch. If the proposal and relevant conditions remain current through dispatch, the approved submission proceeds under its original binding. Some conditions can clear while waiting for a worker, a free executor slot, while others, like a moved target branch, void the proposal and require a fresh one.

Escrow costs even while it sleeps. Repair reviews arrive at 6 per hour and a decision takes 2 hours on average, so about **12 trajectories are held at once** *(why it matters: Little's law: the held population is the arrival rate times the mean wait, no model polling required.)*. Each held trajectory retains its 512 MiB workspace lease in the reference coding-agent profile, 6 GiB of sandbox memory held while no user waits on the outcome. The remediation inversion is starker: approvals arrive at 2 per hour, so on average half a trajectory is held and retained resources are negligible. But with 6 minutes of diagnosis, a 15-minute mean decision, and 9 minutes to apply and verify, approval is **50 percent of the 30-minute time to mitigate** *(why it matters: fifteen of the thirty minutes pass with the service degraded and no computation running.)*, all of it spent with the service degraded. The approval service and harness require no model polling turns during any of this; the cost is time and retained memory, not tokens.

![Escrow binds the decision to one immutable proposal](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/approval-escrow-binding.svg)

*The frozen proposal binds task, version, contents, intended action, and expiry. Withdrawn or expired deliveries cannot authorize anything, and dispatch rechecks follow approval. While decisions pend, twelve held repair trajectories retain 6 GiB of workspace memory.*
### How interactive and maintenance work share model service

When the r18 repair is ready for its next model call, the fairness scheduler allocates that call as a unit of service. It charges the full input token count plus the declared maximum output, so one large maintenance prompt can consume far more service credit than one small interactive prompt. In weighted deficit round-robin, each class receives a quantum proportional to its weight; backlogged classes carry unused credit forward, and a persistent rotation decides which class gets the chance to spend it.

The running example has the interactive class at weight 3 and maintenance at weight 1, with a base quantum of 8,000 charge tokens per unit weight per round. So interactive is credited 24,000 per round and maintenance 8,000. An interactive call carries 2,000 input tokens and a 500-token output allowance, a charge of 2,500, so the class averages **9.6 calls per round** *(why it matters: The quantum divides by the charge: 24,000 over 2,500.)*. A maintenance call carries 40,000 input tokens and a 2,000-token output allowance, a charge of 42,000, more than five times its per-round credit, so it must accumulate for **5.25 rounds per admitted call** *(why it matters: Carried credit is the mechanism that lets unequal request sizes share one scheduler at all.)*. The interactive class receives 75 percent of the total token-charge capacity, yet dispatches roughly 50 times as many admitted calls as maintenance. Class weights divide the token charge; call rates depend on request size.

Two operational consequences follow. Halving the maintenance input to 20,000 tokens, through compaction or targeted retrieval, cuts its mean interval to about 2.8 rounds per admission without touching class weights, which is why prompt size is a fairness lever. And the credit ceiling must accommodate at least one complete maintenance charge, or that class never accumulates enough deficit credit to dispatch at all. Note what the scheduler does not decide: a nominated call still needs its trajectory budget, provider quota, and local execution capacity checked before dispatch, so interactive work continues even when a maintenance call has credit but waits on a different gate.

![Carried credit lets unequal requests share one scheduler](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/drr-credit-rounds.svg)

*Maintenance is credited 8,000 charge tokens per round against a 42,000-token call charge, so credit first covers a full call in round six — a mean interval of 5.25 rounds per admission. Interactive credit covers 9.6 calls every round. The interactive class holds 75 percent of token-charge capacity yet admits roughly 50 times as many calls.*
### How outstanding bills can block an affordable-looking call

A hard trajectory dollar ceiling has to cover settled spend, outstanding reservations, and the upper bound on the work about to be admitted. All three at once. The integration test result may already have arrived when the r18 handoff call reaches the scheduler, yet its unsettled bill still claims part of the allowance. The harness computes the proposed call's conservative charge, then checks and records the reservation atomically against the trajectory, so concurrent dispatches that each see the same apparent balance cannot both spend it. When a bill becomes final, settlement replaces the reservation with the actual cost and releases the unused amount.

The ledger for one decision. The trajectory has a \$3.50 allowance, \$2.58 of settled spend, a \$0.50 reservation on its unsettled test job, and a \$0.30 finalization reserve. The next call carries 50,000 input tokens and a 4,096-token output allowance at hypothetical prices of \$3 and \$15 per million. That is a bounded liability of \$0.15 input plus \$0.06 output, \$0.21 in all. A naive spend check sees \$3.50 − \$2.58 = \$0.92 of headroom and admits. Bounded-liability admission subtracts the reservation and the finalization reserve as well, leaving **\$0.12 of true headroom** *(why it matters: the affordable-looking call fails by nine cents once every outstanding claim is honored.)*, and refuses. Admitted anyway, the call would leave the final checks \$0.09 short once the test settles in full.

The composition of the liability is the lever. Input is 70.9 percent of this call's liability, so trimming the output allowance barely helps; the call fits only if input falls to about 19,500 tokens through compaction, or if the test job settles and releases part of its reservation. Every \$0.10 of unsettled liability removes about 33,300 input tokens from what the next call may carry. **settling promptly is worth more than a smaller cap** *(why it matters: Usage evidence that finalizes bills quickly returns real capacity; cosmetic caps do not.)*, which is why the meter reads usage evidence rather than assumed consumption.

![True headroom refuses the affordable-looking call](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/bounded-liability-ledger.svg)

*Against the $3.50 allowance, settled spend of $2.58, the $0.50 reservation, and the $0.30 finalization reserve leave $0.12 of true headroom. The proposed call's bounded liability is $0.21, so bounded-liability admission refuses what the naive $0.92 spend check would admit — the final checks would land $0.09 short.*
### Which allowance is closest to its limit

A trajectory can exhaust its turn, token, wall-time, or dollar allowance first, and the dimensions fail differently: turn limits bound opportunities to iterate, token limits bound accumulated input and output, elapsed time includes queue and approval delays, and the dollar meter prices billed model and tool work. The harness shows the fraction used in each dimension while keeping the units visible, because **the binding allowance is the control** *(why it matters: The dimension nearest its limit is the one the next admission decision actually negotiates with.)*.

The snapshot for the coding workload: 30 turns completed under allowances of 40 turns, 2 million effective tokens, 900 seconds, and \$3.50, with the clock at 460 seconds. The base prompt is 8,000 tokens, 1,500 tokens append per turn, and 200 output tokens emit per turn. That is 892,500 input tokens over the trajectory, 898,500 with output. At prices of \$3 per million uncached input, \$0.30 per million cached input, and \$15 per million output, the answer splits on prefix reuse. Under reuse, 841,000 of those input tokens bill as cached, the model charge is \$0.50, and the trajectory has used 75 percent of its turns, 51.1 percent of its time, 44.9 percent of its tokens, and 14.2 percent of its dollars. **Turns lead** *(why it matters: the iteration cap binds first when repeated context is cheap.)*. Billed entirely as uncached input the same tokens cost \$2.77, and dollars lead at 79.1 percent. The cache ratio is 5.5 times on identical work.

Two cautions complete the picture. These rankings describe proximity at the snapshot, not safety: the next admission still needs a worst-case check in every relevant dimension, because a trajectory can be far from every average limit and one call from a hard one. And the reuse assumption is an operator decision, not a constant. Cross-domain cache isolation from the security chapter can revoke the cheap path entirely, flipping which allowance leads mid-trajectory.

![Which allowance leads depends on prefix reuse](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/allowance-meter.svg)

*After 30 of 40 turns: turns lead at 75 percent, then wall time 51.1, tokens 44.9, dollars 14.2 with cached-input billing. At the uncached rate the same tokens cost 5.5 times more and dollars lead at 79.1 percent.*
### Where another model call still buys accepted repairs

To choose a call ceiling for work like the r18 repair, measure when representative runs first meet independent task acceptance and what the whole cohort consumes. Including the failures, because extra calls spent on runs that never converge are part of the price of a higher ceiling. The distribution evidence comes from five published agent configurations on the same 500 repository-repair tasks. In every configuration, **failed runs take more calls than accepted ones** *(why it matters: The right tail of the call distribution is mostly spend on attempts that will never be accepted.)*, so a ceiling drawn from successful runs stops a disproportionate share of runs that would have failed anyway.

The arithmetic of one candidate: a ceiling at the accepted runs' 90th percentile halts at most 10 percent of eventual successes but 15 to 31 percent of eventual failures across the five configurations. That asymmetry is the entire case for ceilings. But the percentile itself ranges from 46 to 101 calls across the five, and differs even between two agents built on the same model, at 82 and 101 calls, so **no ceiling transfers between configurations** *(why it matters: The scaffold changes the distribution as much as the model does; borrowing a number imports someone else's workload.)*. These percentiles are also post-hoc truncations of unconstrained runs, not enforced-policy trials: a ceiling the agent can see changes how it spends the calls before it.

Confirmation needs enforced ceilings, and a computer-use benchmark supplies the shape of that evidence: five models at step limits of 15, 50, and 100 actions. Three of the five gain nothing from the last 50 steps, while the strongest gains 20 points between the lowest and highest ceiling. **A generous fixed ceiling buys nothing for most configurations** *(why it matters: It still costs the extra spend of every run that uses it. The flat majority pays for the climber's progress.)* and costs the extra spend of every run that uses it, while a tight one forfeits real successes for the configurations that convert steps into progress. The deployment question is therefore a vector, not a number: compare enforced budgets on matched representative tasks and measure verified acceptance, total resource use, and incomplete outcomes together.

![The right tail is mostly spend on failures](https://benebsworth.com/study/vol3/10-agent-harness/diagrams/call-ceiling-distributions.svg)

*Across five published configurations on 500 repair tasks, failed runs take more calls than accepted ones. A ceiling at the accepted runs' 90th percentile halts at most 10 percent of eventual successes but 15 to 31 percent of eventual failures — and the percentile itself ranges from 46 to 101 calls, so no ceiling transfers between configurations.*
### What single-turn compliance misses over a repair

For instructions that must hold throughout a repair, the outcome that matters is compliance across the whole trajectory, not in any one turn. Suppose the chance of following an instruction on each relevant decision is 99 percent conditional on having followed it so far. Across the 30 decisions of the reference trajectory, the chance of holding throughout is 0.99 to the 30th power. **74 percent, so a 26 percent break rate** *(why it matters: per-decision reliability compounds against you; near-perfect turns still yield a one-in-four trajectory failure.)* Even though each individual decision looked nearly certain. The conditional-rate assumption is illustrative; real decisions get harder after compaction, retries, and long waits, which is exactly when compliance matters most.

The engineering consequence reorders the defenses. A compliant proposal from the model is welcome, but the submission guarantee rests on every actual dispatch satisfying the recorded revision and approval checks. Rules the harness can verify mechanically at the dispatch boundary. Pinning the tested revision and sending only the approved verification bundle are harness-enforceable; hoping the model remembers a constraint through thirty turns of compaction is not. Test the guards separately from the model's tendency to propose well, because the two failure rates multiply different populations.

### What the harness borrows from operating systems and networks

The r18 trajectory assembles several established systems ideas into one control plane. Monitors motivate the serialized update to the control record. Guarded statecharts explain why READY gives the scheduler an opportunity to consider a call while the call still needs permission to proceed. Eligibility is not admission. Optimistic concurrency control lets a worker prepare outside the critical section and then check the record version before committing, which is what makes the stale-callback ordering safe. Escrow reserves scarce allowance ahead of settlement, and deficit round-robin carries service credit across rounds to accommodate unequal request sizes.

Each idea invoices its cost in a concrete place. A held submission consumes elapsed time with the service degraded. A yielded test retains storage and a dollar reservation while the worker is gone. A serialized record update adds work at every guarded transition, and credit accumulation delays exactly the maintenance work it exists to protect. The harness earns those costs back in control it can verify: for r18 it can hold new work immediately, retain valid test evidence across pauses and worker yields, and establish afterward which dispatches, approvals, and charges were actually authorized. **the audit trail is the product** *(why it matters: When the bill or the incident review arrives, the record is the only witness that was always awake.)*.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Passive-wait boundary delay | 4,096 tokens × 21.075 ms ≈ 86.3 s | Justify streaming cancellation over end-of-reply checks. |
| Escrow-held population | 6/hr × 2 hr = 12 trajectories; 12 × 512 MiB = 6 GiB retained | Price approval wait in memory, not tokens. |
| Approval share of mitigation | 15 min of 30 min = 50 percent, service degraded throughout | Decide which remediation actions can pre-clear or auto-approve. |
| Maintenance dispatch interval | 42,000 charge ÷ 8,000 credit/round = 5.25 rounds | Size scheduler credit ceilings and predict maintenance throughput. |
| True admission headroom | \$3.50 − \$2.58 − \$0.50 − \$0.30 = \$0.12 < \$0.21 liability | Refuse calls the naive spend check would admit. |
| Compaction fit target | input ≤ about 19,500 tokens | Set the compaction goal that makes the refused call admissible. |
| Settlement value | \$0.10 unsettled ≈ 33,300 input tokens of capacity | Value prompt settlement over cosmetic output caps. |
| Leading allowance with reuse | turns 75 percent > wall 51.1 > tokens 44.9 > dollars 14.2 | Pick which meter the next admission negotiates with first. |
| Leading allowance without reuse | dollars 79.1 percent; charge ratio 5.5× on identical tokens | Price cache isolation decisions in allowance terms. |
| Ceiling asymmetry | ≤10 percent of successes vs 15–31 percent of failures halted | Justify ceilings drawn from accepted-run distributions. |
| Persistence decay | 0.99³⁰ ≈ 74 percent hold, 26 percent break | Convert per-turn compliance into trajectory-level expectation. |

## Glossary

- **Control plane**: the harness-owned layer that admits, tracks, and settles every operation; the only writer of the trajectory record.
- **Turn**: one model-led chain of context assembly, generation, validation, guarded dispatch, observation, and assessment, however many dispatch boundaries it contains.
- **Dispatch boundary**: a point immediately before a model or tool dispatch where continuation is rechecked against the record.
- **Trajectory record**: the harness-owned state of task scope, lifecycle, control requests, grants, commitments, and live plan.
- **Live plan**: the current step sequence for the active candidate revision, advanced only by harness-accepted evidence.
- **Pending control hold**: a recorded operator request that blocks new admissions while in-flight work reaches a documented disposition.
- **Observation eligibility**: the policy decision of whether settled evidence may enter a later context, separate from settlement itself.
- **Approval escrow**: the frozen, immutable binding of a proposal to its task, version, contents, action, and expiry while a decision pends.
- **Scheduling charge**: the full input count plus declared maximum output a call costs in scheduler credit, regardless of actual generation.
- **Weighted deficit round-robin**: fair queueing that credits each class quantum-by-weight per round and carries unspent credit forward.
- **Reservation**: a conservative charge held against the trajectory allowance for admitted-but-unsettled work.
- **Settlement**: replacing a reservation with the final billed cost and releasing the unused amount.
- **Prefix cache reuse**: billing shared prompt prefixes at the cached-input price, which decides whether turns or dollars lead the allowance meter.

## → Ben's world

This harness is a budgeted trajectory in the chapter's exact sense. A Devin session has a token ceiling, a wall-clock shape, turn boundaries where control passes back, and a finalization obligation. The report you owe at the end. Bounded-liability admission is what the session summary does implicitly: it reserves enough remaining capacity to write down what matters before the budget runs out. The sessions that end well are the ones that treat the last ten percent as already spent.

The benchmark harness is the metering case study. Every model call carries a reservation against real money, results merge incrementally so a killed run cannot destroy completed work, and seeded records stay disclosed. That is settlement from usage evidence rather than assumed consumption. The benched agents are also the maintenance class in the scheduling sense: long batch workloads that must not starve the interactive work happening in the same terminal.

The droplet approval pattern is escrow in production. Deployments hold their workspace leases while a human decision pends, and the harness hard-blocks destructive remote operations precisely because a client-side timeout says nothing about whether the remote mutation committed. Approval time is mitigation time: the 50 percent figure for the remediation agent is what co-locating four products on one box costs when something needs a decision fast.

Prefix caching is not abstract here either. The study pipeline and benchmark traffic share commercial inference endpoints, so the cached-versus-uncached price ratio decides whether turns or dollars lead the allowance meter. In the chapter's example a 5.5 times cost swing on identical tokens.

- Instrument one automation trajectory with the four-allowance meter and record which allowance actually binds first.
- Compute the true headroom before your next batch of benchmark calls: settled spend, unsettled reservations, and a finalization reserve for the merge step.
- Draw a candidate call ceiling from accepted-run distributions of your own harness history, then test whether failed runs really do sit to the right of it.
- Queue one maintenance-class workload behind interactive sessions with explicit weights and measure whether either starves.
- Practice honest escrow: when an approval is pending, account for everything the paused trajectory still holds open.

## Open questions

- Under representative streaming load, what are the tail latencies from pause receipt to actual generation stop across providers?
- Which interactive and maintenance weights meet an interactive wait target under the real arrival mix?
- How frequently do unavailable invoices or ambiguous cancel confirmations keep reservations open past their usefulness?
- How does the joint distribution of approval delays and prefix-cache misses change which allowance leads across a fleet?
- Which enforced call and dollar ceiling vectors preserve verified acceptance across heterogeneous scaffolds?
- Which events most reduce instruction compliance conditional on prior compliance. Compaction, retries, waits, or handoffs?


---

## Self-test

1. During the r18 repair, the model completes a reply containing a well-formed tool proposal while a pause request is already recorded. What should the harness do with the proposal, and why?
   - A. Dispatch it because validation passed before the pause request was recorded in the control path.
   - B. Dispatch it because a completed reply cannot be canceled once streamed.
   - C. Recheck the hold at the dispatch boundary and refuse admission while the hold is pending.
   - D. Discard it outright and record the entire turn as canceled by the operator in the trajectory record.

2. A model generates at an optimistic 21.075 milliseconds per token with a 4,096-token output allowance. Roughly how long would a pause that passively waits for end-of-reply block, and what mechanism removes that dependence on generation length?

3. A deadline closes a turn with the r18 test outcome recorded as unknown. The original test later completes successfully. Explain what the harness may settle, what it must not rewrite, and what decides whether a later context can use the result.

4. Repair reviews arrive at 6 per hour with a mean decision time of 2 hours, and each held trajectory retains a 512 MiB workspace lease. How much sandbox memory does approval escrow retain on average, and what else does the wait cost in the remediation case?
   - A. About 3 GiB, and remediation also loses tokens because the harness polls the approval service every turn.
   - B. About 12 GiB, and remediation pays double compute because paused workers keep their full CPU shares warm.
   - C. About 6 GiB, and remediation loses nothing further because held trajectories release their workspaces while waiting.
   - D. About 6 GiB, and remediation spends half its 30-minute time to mitigate waiting while the service stays degraded.

5. Interactive weight 3, maintenance weight 1, base quantum 8,000 charge tokens per unit weight per round. A maintenance call charges 42,000 tokens. Which statement correctly describes the long-run outcome?
   - A. Interactive receives 75 percent of token-charge capacity but far more than 75 percent of admitted calls.
   - B. Maintenance dispatches at least once in every round because its unspent credit carries forward without any ceiling.
   - C. The classes admit calls in exactly their 3-to-1 weight ratio because the weights fix the call rates directly.
   - D. Maintenance can never dispatch at all because its charge exceeds a single round of credit under any rotation.

6. A trajectory has a \$3.50 allowance, \$2.58 settled, a \$0.50 unsettled reservation, and a \$0.30 finalization reserve. The next call's bounded liability is \$0.21. Which admission outcome is correct?
   - A. Admit, because \$2.58 of settled spend plus the \$0.21 liability stays below the \$3.50 allowance.
   - B. Refuse, because true headroom is \$0.12, and admitting would leave the final checks short once the test settles.
   - C. Admit, because the reservation is only an estimate and may never convert into real settled spend.
   - D. Refuse, because any open reservation permanently blocks all further model calls for the rest of the trajectory.

7. After 30 turns the meter reads: turns 75 percent used, wall time 51.1 percent, tokens 44.9 percent, dollars 14.2 percent under cached billing. But the same tokens billed uncached cost \$2.77 instead of \$0.50. Which allowance leads in each case, and by what cache cost ratio?

8. Across five published repair-agent configurations, a ceiling at the accepted runs' 90th percentile of calls halts at most 10 percent of eventual successes but 15 to 31 percent of eventual failures. A colleague proposes adopting the 46-call ceiling from the cheapest configuration for all agents. Why is that unsound?
   - A. Because ceilings should always be drawn at the 95th percentile rather than the 90th for repair workloads.
   - B. Because ceilings in practice halt only successful runs and leave failed runs untouched at any threshold.
   - C. Because the percentile ranges from 46 to 101 across configurations, so one ceiling misprices the rest.
   - D. Because post-hoc truncation of unconstrained runs exactly reproduces what an enforced ceiling would do.

9. Suppose each relevant decision follows an instruction with probability 0.99 conditional on having followed it so far. What is the probability of holding the instruction across all 30 decisions of the reference trajectory, and what does that imply for where enforcement should live?

10. A platform team argues the harness's serialized trajectory record is needless overhead because the model rarely misbehaves. Explain what the control plane's costs actually buy, naming at least two concrete costs and what each purchases.

## Answer key

1. C. Continuation is rechecked immediately before each dispatch. The pending hold blocks new admissions, so the completed proposal waits behind the boundary regardless of when validation ran. A completed reply is not a canceled one, and the turn's outcome must reflect what actually happened.

2. About 86.3 seconds (4,096 multiplied by 21.075 milliseconds) before queueing and memory stalls. Streaming cancellation removes the dependence: it stops the generation in flight instead of waiting for the allowance to complete.

   The wait grows linearly with the output allowance, so halving the allowance halves it, but only cancellation removes the dependence entirely.

3. The harness may settle the operation. Record the physical outcome and finalize its accounting against the registered attempt. It must not rewrite the closed turn's observation, which stays unknown because that is what the turn knew when it closed. Whether a later context may use the result is a separate observation-eligibility decision governed by the eligibility policy.

   Settlement and observation are different events. Preserving what each decision knew keeps the audit honest while still letting valid evidence reach later work.

4. D. Little's law: 6 per hour times 2 hours holds 12 trajectories, and 12 times 512 MiB is 6 GiB. In the remediation case, approval takes 15 of the 30 minutes to mitigate, 50 percent, with the service degraded throughout, and no model polling turns are consumed in either case.

5. A. Weights divide the token charge, not the call count. Interactive averages 9.6 calls per round while maintenance accumulates credit for 5.25 rounds per call. Roughly a fifty-fold difference in admitted call rates. Carried credit is exactly what lets maintenance dispatch at all, and shrinking maintenance inputs accelerates its admission without changing weights.

6. B. Bounded-liability admission subtracts settled spend, the reservation, and the finalization reserve: \$3.50 − \$2.58 − \$0.50 − \$0.30 = \$0.12, below the \$0.21 liability. Admitted anyway, the call would leave the final checks \$0.09 short. Settlement that releases part of the reservation, or compaction that shrinks the input, can make the call admissible later.

7. With prefix reuse, turns lead at 75 percent. Without reuse, dollars lead at 79.1 percent of the \$3.50 allowance. The uncached-to-cached charge ratio is 2.77 over 0.50, about 5.5 times for identical tokens.

   The leading allowance is the one the next admission negotiates with first, and cache policy, including cross-domain isolation, can flip it mid-trajectory.

8. C. The scaffold changes the call distribution as much as the model does. The two agents on one model need 82 versus 101. Post-hoc truncation also differs from enforcement because a visible ceiling changes how the agent spends earlier calls, which is why candidates must be confirmed in enforced trials.

9. 0.99 to the 30th power, about 74 percent. So the trajectory breaks the instruction about 26 percent of the time even with near-perfect per-decision compliance. Because per-decision reliability compounds against you, rules that matter must be enforced mechanically at dispatch boundaries, not entrusted to the model's memory of constraints.

   Near-perfect turns still yield a one-in-four trajectory failure over thirty decisions, which is why harness-checked guards outrank hoped-for compliance.

10. The costs buy verifiable control. A held submission consumes elapsed time with the service degraded, and escrowed workspaces retain memory. Purchasing the guarantee that an approval binds one immutable proposal and cannot be replayed or misdirected. Serialized record updates add work at every guarded transition. Purchasing a versioned history that rejects stale writes and afterward establishes which dispatches, approvals, and charges were actually authorized. When the bill or incident review arrives, the record is the only witness that was always awake.

    The audit trail is the product: control that can be verified after the fact is what the overhead pays for.

## Audio overview

[Listen to the Marcus & Iris read-along (~8 min)](https://benebsworth.com/study-audio/vol3/10-agent-harness.m4a) — a generated podcast walking this packet's argument.
