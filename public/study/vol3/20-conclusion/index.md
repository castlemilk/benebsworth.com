---
title: "Conclusion — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/20_conclusion/20_conclusion.html"
canonical_url: "https://benebsworth.com/study/vol3/20-conclusion/"
---

# Conclusion: Study Packet

Every component of the remediation agent passed its own tests, so why can the system still leave the incident unfinished or its effects unaccounted for, and what settles the task end to end?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/main/books/vol3/20_conclusion/20_conclusion.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

An incident is complete when authoritative evidence satisfies the adopted task contract at the declared level of verification and the runtime accounts for every released effect. In incident_42, the configuration service settled the rollback after its reply was lost, and health-window and policy evidence established acceptance. The architecture earns its cost decision by decision under that same contract. State, authority, and horizon determine which records, gates, and owners the runtime needs, including who carries an unresolved obligation after the run stops.

## Guided notes

### Price the accepted incident

A model-directed decision earns its place when interpreting changing, unstructured evidence raises acceptance proportionally more than it raises attempt cost. Compare that decision against a deterministic baseline on comparable incidents under one adopted contract. For the stated incident_42 workload, a database remediation attempt takes 10 turns and costs \$20.45. That includes \$0.15 for model calls, \$0.10 for telemetry and change tools, \$0.20 for health-window assessment, and \$20 for on-call approval review. At 70 percent acceptance, dividing mean attempt cost by the acceptance fraction gives \$29.21 per accepted incident. The denominator counts incidents that meet the whole contract. The second architectural question is what machinery that contract requires. State calls for selective retrieval, budgeted serving state, and durable evidence records. Authority adds typed, mediated actions, definitive settlement before retry, and containment beneath the model. Horizon adds supervision, durable intent, and compensating workflows. A read-only lookup needs a lighter envelope than autonomous production remediation. The third question is how to verify success. The contract must name the required strength of closure evidence, the authoritative endpoints that supply it, and the owner and quantified scope of residual uncertainty. A model's completion report remains a claim for those checks to evaluate.

The candidate remedy starts at the **evidence interpretation decision** *(why it matters: Model direction is useful here only if its acceptance benefit justifies its added cost.)*: the model correlates changing telemetry and logs and selects a rollback proposal. Deterministic checks then enforce approval, the expected configuration version, and the completion predicates. The comparison holds those predicates fixed; otherwise a cheaper path could appear better simply because it accepts weaker outcomes.

Define the **comparison cohort and assignment** *(why it matters: Comparable incident populations and assignment reduce the risk of crediting the model for differences in incident difficulty.)* before running the evaluation. Set the attempt boundary from admission through acceptance or handoff, and charge rejected and unresolved attempts as well as accepted ones. The **acceptance denominator** *(why it matters: Only incidents satisfying the entire adopted contract count as accepted.)* is the fraction of attempts accepted, so unsuccessful attempts contribute to the cost of each accepted result.

If mean attempt cost changes from C₀ to C₁, the new acceptance fraction must exceed the old fraction multiplied by C₁ ÷ C₀ to improve cost per accepted incident. Estimate both fractions on the matched cohort and account for uncertainty before choosing. Also measure elapsed time: autoregressive decoding adds work as output tokens are generated, while tool calls, approval and verification each add their own waits. The owner must declare **sufficient closure evidence** *(why it matters: A cost comparison cannot treat an unverified completion claim as an accepted incident.)* before counting the result.

Suppose extra diagnostic calls double model spend, an illustrative change with every other charge held fixed. Model calls are 0.15 ÷ 20.45, or about 0.7 percent of the original attempt. The revised attempt costs \$20.60. To beat the original cost per accepted incident, acceptance must exceed 0.70 × 20.60 ÷ 20.45, approximately 70.51 percent. A matched evaluation must establish whether full-contract acceptance clears that threshold with adequate confidence.

**Eq 2 · Cost per accepted task**
$$
\begin{aligned}
C_{\mathrm{task}} &= \frac{\mathbb{E}[c_{\mathrm{att}}]}{p_{\mathrm{acc}}}\\
&= \frac{\$20.45}{0.70} = \$29.21
\end{aligned}
$$

The cost bars use the stated charges per attempt; their labels distinguish model calls, tools, health assessment and approval. Their heights show where the \$20.45 total is spent, not which charge caused an incident to be accepted.

![Where incident_42 spends its money](https://benebsworth.com/study/vol3/20-conclusion/diagrams/incident-attempt-costs.svg)

*The stated 10-turn workload costs $20.45 per attempt. Approval accounts for 97.8 percent of the total and model calls account for about 0.7 percent. At 70 percent full-contract acceptance, the derived cost is $29.21 per accepted incident.*
Cutting model spend alone does not guarantee cheaper accepted remediation. Approval is about 97.8 percent of the baseline attempt cost, and a reduction that also lowers acceptance can increase the cost of each accepted incident. Compare total attempt charges and full-contract outcomes across the assigned cohorts, including unresolved cases; retain the change only if the evidence supports the required improvement. The next decision is to make that contract precise enough that acceptance cannot be purchased by weakening the remedy's constraints.

### Bind the change to the incident contract

The latency alert on db_primary_01 starts a bounded diagnostic workflow under incident_contract_v1. Its goal is to restore acceptable query latency within error-rate and change-policy constraints while preserving unrelated settings. Its environment is the live service, with config_v7 as the expected baseline subject to drift. Its permitted actions are diagnostics under read_scope_42 and, after approval and dispatch checks, the exact settings proposed in change_request_42. Its observations are authorized, bounded responses that carry source, version when available, capture time, and flags for truncation or omission. Its completion predicate requires a confirmed operation outcome, service metrics over the specified health window, and evidence that the change complied with policy. Horizon, state, and authority translate those terms into limits on continuation, requirements for fresh reads and conditional writes, and gates on privilege and effect. The approver binds approval to the proposed change and its expected baseline. The configuration endpoint must check that baseline atomically with the write, because a separate read leaves time for another writer to change it. In the stated unchecked risk profile, wrong changes are proposed in 4 percent of attempts and a fully committed wrong change costs \$12,000. That makes the binding, version, and health gates central to the envelope.

The goal constrains the remedy as well as the observed latency. A faster query achieved by weakening an unrelated integrity setting fails the goal even if the latency metric improves. **Goal constraints and completion evidence** *(why it matters: A metric can establish part of the outcome without authorizing every means of achieving it.)* serve different purposes: the former defines acceptable behavior; the latter supplies records against which the accepting principal checks it.

The model proposes keys and values in change_request_42. An authorized operator's approval binds identity, target, exact payload, expected config_v7 and expiry. At dispatch, the runtime checks that **approval still matches the change** *(why it matters: A modified payload or expired approval requires a new authorization rather than reuse of the old one.)* and that the operator remains authorized. The endpoint must then enforce the **expected version at commit** *(why it matters: An atomic precondition prevents an intervening writer from turning a previously valid read into a stale write.)*. Its operation record establishes the outcome; health_window_42 supplies service observations over the adopted window, and policy evidence supports the acceptance decision.

The exposure from proposed actions can be accounted for as the sum, over actions, of the probability of a bad effect multiplied by its consequence and the fraction that cannot be recovered. This is separate from the money spent on an attempt. **Restoring configuration is not necessarily recovering harm** *(why it matters: A rollback can restore selected settings while leaving prior damage or lost service unrecovered.)*.

Approval, version and health gates address different parts of that exposure. **Activity caps and effect gates** *(why it matters: Limits on calls and elapsed time bound activity but do not themselves prove that a released effect was safe or settled.)* must work together: budget diagnostic calls and elapsed time, but retain status-follow-up capacity and a named owner for an obligation that outlives the active run.

For the stated unchecked baseline, assume every wrong proposal fully commits and its \$12,000 consequence is entirely irreversible. Expected irreversible loss is 0.04 × \$12,000 = \$480 per attempt, about 23 times the \$20.45 attempt charge. This is an exposure estimate under those assumptions, not another item in the attempt-cost bill.

**Eq 3 · Expected irreversible loss**
$$
\begin{aligned}
L &= \sum_{a} \Pr(\mathrm{bad}\ a) \cdot K(a) \cdot (1 - r_{a})\\
&= 0.04 \times \$12{,}000 = \$480 \approx 23\times c_{\mathrm{att}}
\end{aligned}
$$

Now suppose another writer changes config_v7 after the agent reads it but before dispatch. The endpoint compares the expected version with its current version as part of the write and rejects the stale request. The runtime returns to fresh diagnosis and, if a change remains appropriate, seeks approval for the revised proposal.

A recent read does not make an unconditional write safe: a concurrent update can land between the two requests. The symptom is a change applied over a baseline different from the one approved; test the boundary by introducing a competing version change between read and commit. A safe endpoint rejects the stale precondition, and the runtime routes the case back for fresh evidence and approval. If an effect has already occurred, inspect its authoritative outcome and any remaining harm before treating restored settings as closure. That dependence on current source evidence leads directly to the next question: when must the diagnostic context itself be refreshed?

### Refresh evidence when the source changes

When the configuration service confirms the rollback as config_v8, the config_v7 observation in context_manifest_42 changes from current state to historical evidence for the approved decision. The configuration service is the source record for current configuration. The runtime operation log is the event log, model-written summaries are agent-written memory, and diagnostic indexes are derived retrieval records. The manifest is the selected view assembled from these inputs for a particular turn. It must preserve provenance, freshness, and omissions so a later decision can distinguish current evidence from an earlier observation. Only the source's read or version contract establishes what is current. The serving runtime has a separate guarantee. Under the same model weights, KV tensors for an unchanged token prefix remain valid for that prefix even after the service changes. Substituting the new observation ends reuse at the first changed token. A cache hit establishes computational reuse. The source establishes semantic freshness. A trusted store can also carry untrusted text, so instructions found in diagnostic data have the authority of evidence and cannot confer action privileges.

The context manager spends a limited context budget on evidence for the next decision. It assigns each selected item a role: **current source state** *(why it matters: A decision that depends on the live configuration needs an observation that is current under the source's contract.)*, an earlier observation, a logged event, agent-written memory, or a derived retrieval result. The operation log can establish that the runtime dispatched and later recorded settlement; it cannot independently establish an external effect that the endpoint has not confirmed. A summary or index can help locate evidence but inherits the freshness limitations of its inputs.

When records disagree, the **configuration service's read or version contract** *(why it matters: The source can establish the active version even when a diagnostic index still reports an older one.)* governs the active configuration entry. The context manager retains config_v7 where it explains the approved rollback, marks it historical, and invalidates summaries and retrieval results that depend on its being active. It records the endpoint, version, filtering, capture time and ingestion time when those times differ. Each retained item has a decision-relevant role; less useful material need not occupy the prompt.

If the index lags, the runtime can make a direct read within read_scope_42. If that read is unavailable, the manifest records a freshness gap. **An omitted observation is not a negative result** *(why it matters: A truncated or unavailable response cannot establish that the service has no relevant state.)* Decisions requiring current configuration wait for adequate evidence. The read grant constrains endpoints and operations, while argument validation, egress controls and data restrictions apply independently of what the model infers from the grant.

The serving runtime follows the token sequence, not the configuration service. With the same weights, **the first changed token** *(why it matters: Only the unchanged prefix before that token can reuse its existing KV tensors for the updated prompt.)* is the boundary of prefix reuse. Separately, **readable text is passive evidence** *(why it matters: An instruction embedded in a permitted diagnostic result cannot grant permission to mutate production.)* The runtime evaluates any proposed action against its capability grants.

![The same observation changes roles](https://benebsworth.com/study/vol3/20-conclusion/diagrams/incident-evidence-before-and-after.svg)

*The confirmed rollback moves config_v7 into history and makes config_v8 current in context_manifest_42. The KV entry for the old tokens stays valid for those tokens under the same weights. The updated prompt can reuse its prefix up to the first changed token.*
For the next decision in incident_42, the status record establishes config_v8 while the diagnostic index still labels config_v7 active. The context manager makes an authorized direct read and puts config_v8 in the active entry of context_manifest_42. It keeps config_v7 as the baseline that explains the earlier approval and removes or refreshes derived claims that call it active.

The before-and-after view labels those two roles: config_v7 moves from current to history, and config_v8 becomes current. If the text preceding the configuration observation is unchanged, its tokens can reuse their KV entries under the same weights. The replacement observation and the following prompt must be computed under the new prefix. The old KV entries remain valid for the old tokens; they do not make those tokens an up-to-date description of the service.

A cache hit on a prompt containing config_v7 can tempt the runtime to treat that version as live and base a new proposal on stale preconditions. Inspect the manifest's source version and freshness, then compare them with an authorized source read or a valid source version guarantee. If current evidence is unavailable, expose the gap and withhold decisions that require it. Even a fresh prompt-time read cannot freeze the service during deliberation, so a later mutation still needs the endpoint's expected-version check. The next boundary is whether a dispatched mutation actually took effect.

### Settle the effect before retry

Before the approved rollback leaves the runtime, write durable intent and register the external obligation. The record binds the operation identifier to the request, approval, endpoint recovery contract, budget reservation, and operations_owner_42. Registering that obligation after a reply would leave a gap in which the endpoint could mutate production while recovery has no accountable owner or operation to query. A database can redo or undo updates covered by its own log. The runtime's log gives recovery the identity and terms of the remote operation to ask about. When the rollback reply is lost, the expired timer establishes that the wait ended and the intent establishes what was dispatched. The outcome remains unknown until an idempotent status query supplies correlated evidence. In incident_42, that query established that the rollback applied as config_v8. The runtime recorded settlement and collected health evidence separately. If status stays unavailable through the follow-up allowance, the watchdog ends the active continuation as unresolved and retains the operation, available evidence, open reservation, and handoff to operations_owner_42.

The protected resources are the production configuration and the capacity reserved to account for the operation. Before release, the gate requires **durable intent and obligation registration** *(why it matters: Recovery needs the operation identity, terms, reservation and owner even if the runtime fails immediately after dispatch.)* acknowledged across the declared failure domain. A local storage acknowledgment alone is insufficient if that domain includes loss of the storage device. Intent commits the runtime to tracking the operation; a revoked grant or another failed admission check can still prevent an unsent request from leaving.

The boundary has four materially different states. **A withheld attempt** *(why it matters: A failed pre-release check establishes only that this attempt did not leave through the gate.)* says nothing about earlier attempts. After release, surviving intent and a lost reply leave the external outcome unknown. A status response establishes application only when it is **correlated to the original operation** *(why it matters: A generic current-state response may not establish which request caused that state.)* under the endpoint's recovery contract. If follow-up expires without that evidence, the continuation ends unresolved and the named owner retains the obligation.

Test this ordering by interrupting the runtime around dispatch, including after the endpoint applies the change but before the reply is recorded. On restart, recover the operation identifier, its pre-existing reservation and reconciliation owner from durable state, then query status using the endpoint contract. A later mutation is admissible only after definitive settlement and fresh checks of endpoint conditions, version, policy and approval.

The **continuation budget and operation reservation** *(why it matters: Stopping automated follow-up does not discharge a possible external effect or its outstanding liability.)* have different lifetimes. At the adopted deadline, halt new admission and record why the continuation stopped, while retaining the reservation and obligation for reconciliation. If an established bad change needs restoration, a **compensating action** *(why it matters: A new versioned write can restore selected settings but cannot erase consequences already experienced by callers.)* needs its own current authorization and preconditions.

![What the runtime can conclude after the rollback request](https://benebsworth.com/study/vol3/20-conclusion/diagrams/incident-lost-reply-branches.svg)

*The blue path is incident_42. Durable intent precedes dispatch, a lost reply leaves the outcome unknown, and correlated endpoint status establishes config_v8 before health assessment. The other branches show what the runtime can conclude if admission fails or status follow-up expires. Operations_owner_42 retains the reservation and reconciliation duty in the unresolved branch.*
In the incident trace, the endpoint applied op_42 and the reply disappeared. Recovery used the operation recorded before dispatch to query status. The response tied the outcome to op_42 and config_v8, so the runtime recorded settlement and proceeded to collect health evidence. The established effect and acceptable service health remain separate findings.

For the alternative branch, assume the endpoint stays unavailable through the follow-up allowance. The runtime records the continuation as unresolved, stops admitting new work at the deadline, and retains op_42, the available evidence and the open reservation. It hands those records to operations_owner_42 for reconciliation. In the boundary diagram, the admission-failure branch means the attempt was withheld; the lost-reply branch means the outcome is unknown; only the correlated-status branch establishes config_v8.

Treating the timeout as failure could trigger a fresh-identity retry after the first request already changed production. Look for a durable intent with no correlated outcome: that combination is a reason to withhold dependent mutations and query the original operation, not evidence of failure. If status remains unavailable, preserve the unresolved handoff and reservation. If status establishes application, record it and assess the health and policy evidence required by the incident contract before acceptance.

### Look up the principles at the boundary

Use the fifteen principles as a lookup from a transition to an engineering obligation. Start by asking whether the transition carries state into a new decision, exercises authority over an external effect, or extends the horizon over which work and obligations accumulate. These lenses overlap. The dropped rollback reply calls for horizon controls that preserve the operation through failure and an authority contract that supplies its definitive outcome. For each principle you select, name who enforces it, identify the record the next subsystem will rely on, and price its consequence in latency, capacity, accepted-task cost, or residual exposure.

| Principle | Exposure | What it predicts |
| --- | --- | --- |
| Invariant closure | All three | Unchecked reliability decays exponentially in the horizon; a component inside the loop cannot certify its own output, so bounds are enforced beneath the model. |
| Output-bound latency | None — prices the call | Generation time grows with output length when weight reads dominate decode; a shorter proposal cuts latency. |
| The verification asymmetry | Closure evidence | More candidates raise coverage, not selection accuracy; at a low valid rate, a small false-acceptance rate fills the passing set with invalid candidates. |
| Context is a selected working set | State | Every schema or log token displaces evidence; fitting the window does not establish decision quality. |
| Attention state is derived from the token prefix | State | One volatile field early in the prompt forfeits reuse of everything after it; stable material first increases reuse. |
| Authority stays with the source | State | A cache hit supplies no freshness evidence; stale records pass on retrieval score alone unless source checks exclude them. |
| The typed action contract | Authority | A read-then-write race stays open until the endpoint checks the expected version atomically with the mutation. |
| Settlement before retry | Authority, with horizon | The duplicate rate tracks the reply-loss rate almost one for one; rare per call becomes routine per day across a fleet. |
| Containment beneath the model | Authority | Reach is bounded by the envelope whatever the model complies with; injected text cannot widen a flow label; teardown leaves external effects in place. |
| Trajectory-level encapsulation | Horizon | A loop that passes every per-call limit still halts at the dispatch ceiling or deadline; per-child ceilings alone let N children spend N times the budget. |
| Intent before effect | Horizon, with authority | Under complete mediation, a crash before the flush leaves no effect, and after it the log names every operation that needs settlement. |
| Causal and statistical release evidence | Closure evidence | Halving the detectable difference quadruples the tasks per arm, so a small suite cannot rank close systems. |
| Verified trajectory post-training | None moved | A passing task check does not make every action a target; the active-token fraction sets the supervision each trajectory supplies. |
| The coordination tax | All three, multiplied | The serial fraction caps speedup at 1 ÷ (1 − f); growing overhead makes added agents slower; delegation pays only when its acceptance or deadline gain justifies its cost. |
| Trajectory goodput and the accepted task | All three, priced | Raising acceptance can cut cost more than cheaper tokens; long tool waits raise held sandboxes in proportion, and the mean alone does not give deadline capacity. |

The useful starting point is the **exposure at the transition** *(why it matters: The state, authority, or duration exposed by a handoff determines which obligations need enforcement.)* A diagnostic result entering the next model turn exposes state: the context manager must choose a relevant, fresh, attributable working set within the token budget and record that selection in context_manifest_42. A rollback request exposes authority: the action gate and configuration endpoint must bind the operation identity, target, arguments, approval, version precondition, and outcome semantics. A request that remains unresolved after a lost reply exposes horizon: the supervisor must preserve the incident’s budget, privileges, state, and outstanding obligations across the wait.

At each handoff, **name the owner and record** *(why it matters: A named owner can act on an obligation, and a durable record gives the next subsystem evidence to use.)* Before releasing op_42, the runtime records the intent and reconciliation owner. After a timeout, that owner asks the configuration service for the correlated outcome instead of treating silence as failure. The endpoint’s settled result can then support an independent completion check alongside health-window and policy evidence. A latency check alone covers only its stated property and has finite error; it does not establish that the approved operation ran.

The same accounting applies to time. Generated tokens require successive decode steps on a single stream, so output length and decode time matter at the model-to-proposal boundary. But **trajectory time includes waits** *(why it matters: Approval and follow-up waits occupy in-flight capacity even while the model is idle.)* Count throughput at the accepted-task boundary and charge failed attempts to accepted-task cost. Adding diagnostic workers also incurs dispatch and merge costs; their speedup applies only to work that can run in parallel.

Some obligations are structural, while **quantitative bounds depend on their assumptions** *(why it matters: A bound is useful only when its workload, measurement scope, and operating assumptions match the decision.)* Persisting intent before release is a runtime requirement; a parallel speedup calculation depends on the parallel fraction and coordination overhead. Cache reuse requires a compatible model and an unchanged token prefix, but neither condition establishes that the cached content is current. Freshness comes from the source’s read or version contract.

Finally, **learning or delegation creates another boundary** *(why it matters: Training records and child assignments need their own admission rules, ownership, and evidence of results.)* A training curator must distinguish an eligible, traceable proposal from a verified outcome: a correct proposal followed by a lost reply is different supervision from a verified bad proposal. A delegating runtime must reserve shared allowances, scope each worker’s authority, and retain unresolved child obligations. Diagnostic text itself cannot expand read_scope_42; containment is enforced below the model.

At the settlement-to-context handoff, suppose the configuration service has confirmed config_v8 while the current prompt still presents config_v7 as current. Source authority selects the service’s versioned record over the earlier summary. The context manager replaces the stale claim and records the source, version, and selected material in context_manifest_42.

The serving runtime then compares the revised prompt with the cached token sequence under the same compatible model. It may reuse computation for the unchanged prefix before the first changed token; the changed token and subsequent tokens require fresh computation. This saves work without treating cache validity as evidence that the original claim was fresh. If the authoritative record cannot be obtained, the manifest records that uncertainty, and the next decision must respect it rather than silently promote config_v7 to current.

A lost reply does not identify one controlling principle. A write-ahead record can prove that an intent was admitted without proving whether the service applied it; a status response can settle the effect while the next context still lacks the result. Treating either local success as completion can lead to a duplicate mutation or a decision based on stale state.

An operator can test the chain by matching op_42 across the intent record and endpoint status, then checking that the next context manifest reflects the authoritative version. A missing status leaves reconciliation with its owner; a stale manifest calls for a context-selection repair. Once the failing boundary is identified, a controlled replay can test which remedy changes the outcome.

### Choose the remedy that addresses the failure

A trace establishes the sequence of decisions and effects. To attribute a failure, reconstruct the saved input, tool contract, runtime state, and authoritative outcome, then vary a suspected cause in a controlled replay. If a settled rollback leaves config_v7 labelled current, replacing that observation with authoritative config_v8 tests the context-selection hypothesis. If a timeout triggers a repeat mutation, replay the lost acknowledgment against the runtime and status contract to test outcome handling. Once the layer is implicated, choose the lowest-cost intervention that addresses it. Context and retrieval, tool contracts, and runtime control are earlier, more reversible candidates than weight changes. Delegation faces its own test on the measured critical path. In the stated 30-minute time-to-mitigate for incident_42, diagnosis takes 20 percent and approval takes 50 percent. Parallel diagnostic workers can compress only the diagnostic portion, with any dispatch, repeated context, merge, and verification overhead charged against the saving. The incident closed without delegation.

A **trace establishes ordering** *(why it matters: Seeing one event before another does not by itself show that changing the first would prevent the failure.)* Preserve the incident’s input, tool contract, runtime state, and authoritative outcome as a baseline. Then **vary one suspected factor** *(why it matters: Holding the other relevant conditions fixed makes the replay more informative about the suspected cause.)* For example, keep the same source snapshot and supply the settled configuration in the selected context. Compare both the next decision and its outcome under the task contract with the baseline run.

The repair should **change the failing condition** *(why it matters: A remedy at another layer may reduce symptoms while leaving the unsafe path available.)* Refresh context selection for stale evidence; make a pending outcome representable when a tool interface hides it; enforce settlement before retry when runtime control releases a repeat mutation. An authorization bypass points directly to enforcement, rather than requiring a tour through every intervention. After a successful replay, evaluate the candidate across affected tasks and check unrelated workloads for regressions.

Reserve weight changes for a verified residual model error, using eligible, traceable trajectory evidence and a fresh evaluation. For adaptation, **compare break-even volume with expected workload** *(why it matters: The investment pays back only if enough accepted tasks realize a measured positive saving under the same contract.)* Divide the one-time investment by the reduction in cost per accepted task measured on comparable work. A reduction that has not been measured cannot establish payback.

**Eq 8 · Intervention payback volume**
$$
\begin{aligned}
N_{\mathrm{be}} &= \frac{C_{\mathrm{invest}}}{c_{\mathrm{base}} - c_{\mathrm{adapted}}}\\
&c_{\mathrm{base}} > c_{\mathrm{adapted}}
\end{aligned}
$$

**Delegation has its own critical-path price** *(why it matters: Only parallelizable work can shrink, while dispatch, repeated context, merging, and verification can consume the saving.)* For parallel fraction f, ideal speedup k within that fraction, and nonoverlapped overhead h expressed as a fraction of baseline elapsed time, total speedup is 1 ÷ ((1 − f) + f ÷ k + h). Measure through merged evidence and check proposal acceptance under the same contract.

**Eq 6 · The delegation screen**
$$
\begin{aligned}
S &= \frac{1}{(1 - f) + f/k + h}\\
&\text{diagnosis} = 20\% \Rightarrow \text{cap} = \frac{1}{0.8} = 1.25\times
\end{aligned}
$$

The stated 30-minute incident time assigns 20% to diagnosis: 0.20 × 30 = 6 minutes. Approval accounts for 0.50 × 30 = 15 minutes, leaving 30 − 6 − 15 = 9 minutes for all other stages. The three labels in the timing breakdown therefore partition the full 30 minutes.

Even if diagnostic work took no time, approval and the other stages would still take 24 minutes. The best possible speedup from compressing diagnosis alone is 30 ÷ 24 = 1.25, before coordination costs. This limit does not predict an actual worker speedup. A delegation trial would need to show a shorter alert-to-mitigation critical path on comparable incidents while preserving acceptance under the same contract.

![How much of incident_42 can diagnostic workers compress?](https://benebsworth.com/study/vol3/20-conclusion/diagrams/incident-mitigation-time.svg)

*The stated time-to-mitigate is 30 minutes. Diagnosis contributes 6 minutes, approval 15 minutes, and the remaining stages 9 minutes by subtraction. Diagnostic delegation can compress at most the 6-minute portion. This incident closed without delegation.*
A failed run does not automatically justify a larger model, training, or more workers. If a replay succeeds when only the selected configuration is corrected, that result supports investigating context selection; it does not prove the candidate will generalize. If a repeat mutation follows an ambiguous timeout, inspect the interface and runtime settlement rule instead of assuming the model merely needs more examples.

Test the targeted repair against the affected suite and relevant regressions, then compare its cost and acceptance with the baseline. For delegation, include coordination and the final acceptance decision in the measured path. These comparisons turn an incident hypothesis into evidence for a broader release decision.

### Build an empirical safety case

An empirical safety case makes a specific operational claim, explains how the architecture and runtime enforce it, and presents evidence that reviewers can inspect within a defined envelope. For incident_42, the dispatch claim relies on bound approval, typed admission, and endpoint version enforcement, supported by the approval and dispatch records and enforcement regression tests. The settlement claim relies on durable intent and correlated endpoint status, supported by the operation log, the config_v8 result, and lost-reply recovery tests. The acceptance claim relies on evaluating the adopted predicate against the health-window telemetry and change-policy evidence. Each claim carries its own assumptions, counterexamples, and residual uncertainty. This one incident provides evidence about one execution. Releasing the configuration to more incidents requires staged population evidence across offline evaluation, shadow observation, and canary exposure. The release owner ties the evidence to the tested configuration and owns the exposure decision.

The resource under review is authority to release a particular remediation configuration. The reviewer can follow change_request_42 through three separate claims. For dispatch, the action gate binds approval_42 to the target, requested settings, expected config_v7, and validity conditions; the approval and admission records show what was checked, while enforcement tests exercise missing, expired, mismatched, and stale approvals. The reviewer should also record the assumption that privileged paths cannot bypass the gate. **Evidence must cover the claim** *(why it matters: A record of approval alone cannot establish that every write path enforced it.)*

For settlement, the operations owner follows durable intent for op_42 through the lost reply to the configuration service’s correlated status confirming config_v8. This depends on the endpoint honoring operation identity, version checks, and status retention. Unavailable status would leave an obligation to reconcile, not establish failure. For acceptance, the designated acceptance owner checks config_v8, the required change-policy conditions, and latency and error thresholds over the declared health_window_42. That window supports a claim about the named service during that interval, with later monitoring still assigned to the operations owner.

A verifier’s precision answers a narrower question: among candidates it passes, what fraction are valid? If the valid share is p, the valid-case pass rate is t, and the invalid-case pass rate is f, precision is pt ÷ (pt + (1 − p)f). In the chapter’s comparison, checking reduces the invalid share from 70 percent of candidates to 11.5 percent of passes. **Passing-set precision** *(why it matters: Even a useful check leaves invalid cases among its passes and does not establish the rest of the task contract.)*

**Eq 4 · Precision of the passing set**
$$
\begin{aligned}
\pi &= \frac{p\,t}{p\,t + (1 - p)\,f}\\
&\text{passing invalid: } 70\% \to 11.5\%
\end{aligned}
$$

A release owner must also specify the target population, acceptance predicate, and difference the study needs to detect before choosing a threshold. **One execution has limited scope** *(why it matters: The incident records what happened under its recorded conditions, while a population claim needs comparable evidence across cases.)* Offline evaluation, shadow observation, and canary exposure can supply progressively broader evidence tied to the configuration being considered.

A canary stop gates future dispatch; it does not erase effects already released. **Reconciliation survives the stop** *(why it matters: An assigned owner must settle outstanding operations and arrange any authorized restoration of external state.)* Rolling back the container image changes deployed software but does not itself restore configuration or other external state. Learning segments likewise enter optimization only when context, target, permission, and provenance are verified; once a verification metric becomes a training loss, retain independent release checks that optimization has not observed.

Bind the case to the tested weights, prompts, tools, runtime policies, and contract. **A weight update invalidates cached KV state** *(why it matters: Even identical tokens require fresh computation under the new weights, and the changed configuration needs fresh evaluation.)*

For an illustrative release study, hold the design, significance level, power, and variance assumptions fixed. Required tasks per arm scale as the inverse square of the detectable difference. If the budget permits twice as many tasks per arm, the detectable difference becomes 1 ÷ √2, or about 0.71, of the former target: an improvement factor of about 1.41. Detecting half the original difference instead requires 1 ÷ 0.5² = 4 times as many tasks per arm. If release depends on resolving that smaller difference, the doubled budget is insufficient under these assumptions; the owner must change the study or the decision criterion through the appropriate authority.

**Eq 5 · Release evidence scales with the inverse square**
$$
\begin{aligned}
n_{\mathrm{arm}} &\approx \frac{2(z_{\alpha} + z_{\beta})^{2}\,\bar{p}(1 - \bar{p})}{\delta^{2}}\\
&\delta/2 \Rightarrow 4\times n \qquad 2\times n \Rightarrow \delta/1.41
\end{aligned}
$$

A passing health window supports the observed health portion of acceptance, but traffic might have subsided without the approved write. Conversely, config_v8 can be applied while the service remains unhealthy. A reviewer who treats either record as the whole certificate could release a configuration without evidence for the other conditions. Check that acceptance_42 links the correlated operation status, the declared window and its thresholds, and the required policy checks; investigate missing or conflicting records before accepting the claim. Even a complete certificate leaves behaviors outside its measurement scope for the service owner to monitor.

### Bound the uncertainty that survives closure

The accepted result for incident_42 is scoped to the adopted service and policy checks. Latency and error rates can recover during the window while worker pools exhaust, downstream records degrade, or a slow leak develops. Production also changes during deliberation. The atomic version gate protects the approved write from landing on a stale baseline, while repeated rejections can consume the entire run budget if churn outpaces diagnosis and approval. A complete trace preserves temporal order and supports causal investigation through controlled replay. Long horizons also amplify residual per-step risk. Under an illustrative independent, constant error probability of ε, the chance of H steps all succeeding is (1 − ε)^H. Use that assumption to expose the scale of the problem, and measure actual trajectory behavior to learn how correlated errors and enforcement affect the workload.

**Eq 1 · Reliability compounds over the horizon**
$$
\begin{aligned}
\Pr(\mathrm{success}) &= (1 - \varepsilon)^{H}\\
0.99^{10} &= 90.4\% \qquad 0.99^{100} = 36.6\%
\end{aligned}
$$

The resource at risk after acceptance is continuing service health, including behavior the adopted predicate did not measure. Compare accepted incidents with downstream integrity checks, worker-pool telemetry, and delayed regressions. **Unmeasured service behavior** *(why it matters: A passing latency and error window can coexist with a slow leak or damaged downstream records.)* The service owner reviews recurring gaps and decides which indicators warrant adoption into the contract; a protected check is still incomplete if it omits the failure mode.

During a new incident, the relevant resource is a current configuration baseline. The agent reads a version, diagnoses it, and seeks approval for a specific change. If another actor changes that baseline before dispatch, the atomic version gate rejects the write. The agent must reread state, revisit its diagnosis, and secure an approval valid for the new preconditions. **Safe rejection can consume the budget** *(why it matters: Repeated correct rejections can prevent settlement when state changes faster than the diagnosis and approval cycle.)* Measure baseline changes during that cycle alongside rejection rates, retry-budget exhaustion, and time to settlement under different churn conditions.

A trace helps locate the first observable divergence from a reference execution under a declared equivalence rule; that divergence alone does not establish cause. For an illustrative search with four choices at each of 50 steps, exhaustive counterfactual exploration spans 4^50 paths. Checks every five steps can reduce the search to 4^5 = 1,024 alternatives only if their coverage establishes that the defect arose after the last passing check and the window is isolated and safely restorable. At an assumed 1.2 seconds per alternative, replay takes 1,228.8 seconds, about 20 minutes. **A bounded replay window** *(why it matters: Without sufficient check coverage and safe restoration, earlier steps and external changes remain possible causes.)*

**Eq 7 · Check frequency bounds the blame search**
$$
\begin{aligned}
|\Omega_{\mathrm{full}}| &= b^{H} = 4^{50}\\
|\Omega_{\mathrm{win}}| &= b^{w} = 4^{5} = 1{,}024
\end{aligned}
$$

The horizon calculation also depends on its model. **Independence is an assumption** *(why it matters: Correlated errors or repeated exposure to the same context can make observed trajectory rates differ from a product of per-step rates.)* Measure proposals and realized effects separately. **A violating proposal is not necessarily an effect** *(why it matters: An enforced boundary may intercept the proposal before it changes an external system.)*

Use illustrative independent steps with a fixed 99 percent chance of success at each step. For 10 steps, multiply 0.99 ten times: 0.99^10 ≈ 90.4 percent. For 100 steps, 0.99^100 ≈ 36.6 percent. Each bar’s label gives the horizon, and its height gives the probability that every step succeeds under those assumptions.

Separately, suppose each of 50 turns has an independent 0.1 percent chance of a violating proposal. The chance of at least one is 1 − 0.999^50 ≈ 4.9 percent. At 10,000 trajectories per day, the unrounded probability gives about 488 trajectories containing at least one such proposal. These are illustrative inputs, not measurements of a deployment or counts of effects that escaped enforcement.

![Unchecked success drops as the horizon grows](https://benebsworth.com/study/vol3/20-conclusion/diagrams/unchecked-success-by-horizon.svg)

*Illustrative inputs assume independent steps with 99 percent success each. Each bar is the chance that every step succeeds. These probabilities are derived from the assumed per-step rate.*
High per-step reliability can make a long run appear safer than its combined exposure warrants. Removing the action gate on that basis would allow some proposals that were previously intercepted to reach external systems. Compare measured proposal and post-enforcement violation rates by trajectory length, and inspect repeated contexts for dependence; retain and test the boundary while investigating any gap. Separately, a rise in stale-version rejections with exhausted retry budgets signals a progress problem even when the gate is protecting state. The contract owner can use those observations to consider changes to the workflow and acceptance conditions without delegating acceptance authority to the agent.

### Keep acceptance authority with the contract owner

The model can propose a shorter health window, draft its predicate, and identify metrics that would support the revision. The authorized contract owner adopts any change through change management. Until then, the runtime evaluates the existing predicate. In Brooks's terms, generating the configuration change addresses accidental complexity. Deciding which service behaviors constitute recovery and which risks the organization accepts is essential complexity. Specification and review form a serial fraction of model-assisted work, and invariant closure applies to the specification itself. Agreement between a generated candidate and its co-generated tests shows agreement within that pair. Independent evidence must exercise the adopted requirements. In incident_42, the owner adopted the contract, the approver bound the exact change to its expected baseline, the runtime preserved intent with operations_owner_42, the endpoint established config_v8, and the health-window and policy evidence closed the incident without delegation.

The controlled resource is the incident contract: a versioned statement of the required service behavior, permissions, and acceptance evidence. When the model proposes a shorter observation window, the runtime records a change request with the proposed predicate and its rationale. **The model proposes; the contract owner adopts** *(why it matters: A proposal cannot change the predicate the runtime enforces.)* Change management records any adoption and the contract version governing each incident, so an unfinished run cannot quietly substitute a more convenient criterion.

Model assistance can shorten drafting and test construction while **specification and review remain on the critical path** *(why it matters: Work that cannot be accelerated limits the improvement in total elapsed time.)* Independent verification starts from the adopted requirements and uses checks with separately assessed assumptions. **A shared generated assumption** *(why it matters: An implementation and its tests can agree while both omit a required behavior.)* A protected regression suite, live observations, and qualified review can expose different gaps; each check still supports only the claim it actually tests.

Keep four decisions distinct. A capable model still needs enforced permissions and approval bindings. A passing latency check does not establish that the approved rollback occurred, and a confirmed rollback does not establish healthy service. Moving to a stronger intervention requires evidence that it addresses the fault, not merely its position in a sequence. Finally, only the authorized owner can adopt changed acceptance criteria.

For an illustrative timing calculation, take the original elapsed effort as 100 minutes. Suppose specification and review require 50 minutes and remain unchanged, while model assistance makes the other 50 minutes instantaneous. The task still takes 50 minutes, so the maximum speedup is 100 ÷ 50 = 2. Less extreme acceleration leaves a longer total.

During incident_42, apply that boundary to the proposed early end of the health assessment. Continue evaluating the existing window and submit the shorter predicate for the contract owner’s review. If the owner adopts a revision, record its version and applicability through change management; until then, the proposal supplies no authority to close the incident.

A generated test that passes the shorter predicate shows agreement with that predicate, not authorization to use it or proof that it captures recovery. Treating the pass as acceptance could close the incident before the adopted window has elapsed. Check the incident’s recorded contract version and compare the health-window evidence and mandatory policy checks with that version. If evidence is missing, continue observation or carry the unresolved obligation under its assigned owner.

For the closing decision, **the acceptance record binds authority to evidence** *(why it matters: The responsible owner can establish which adopted requirements were met and which authoritative observations support closure.)* In incident_42, the configuration service established config_v8 after the reply was lost; health-window and policy evidence addressed the separate acceptance conditions.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Cost per accepted incident | Mean cost per attempt ÷ fraction of attempts accepted, assuming the same attempt boundary and contract | Compare remediation paths while accounting for unsuccessful attempts. |
| Expected irreversible loss | Sum of probability of bad effect × consequence × unrecoverable fraction, under the stated action probabilities and consequences | Estimate exposure separately from routine attempt cost. |
| Outstanding operation accounting | Open obligation = registered obligation minus obligations definitively settled | Ending a continuation does not by itself remove an unresolved operation from the outstanding set. |
| Mean in-flight trajectories | L = λW for a stable flow, with λ in trajectories per unit time and W in the same time unit | Estimate capacity occupied by trajectories, including approval and follow-up waits. |
| Total speedup with coordination overhead | 1 ÷ ((1 − f) + f ÷ k + h), where f and h are fractions of baseline elapsed time and k is the speedup within the parallel portion | Estimate whether parallel work can improve the end-to-end critical path under the stated assumptions. |
| Study size and detectable difference | Tasks per arm ∝ 1 ÷ difference², for comparable trials with fixed significance, power, and variance assumptions | Estimate how a change in the target detectable effect changes the required study size. |
| Probability of success over a horizon | P(all H steps succeed) = (1 − ε)^H, for independent steps with constant per-step error probability ε | Estimate trajectory success under the stated assumptions and compare it with measured behavior. |
| Maximum end-to-end speedup | 2× when one half of original elapsed time is unchanged and all other work takes zero time | Bound the benefit of accelerating work outside specification and review. |

## Glossary

- **H·S·A exposure**: The task's horizon across decisions, dependence on state, and authority to produce external effects.
- **Cost per accepted task**: Mean cost per attempt divided by the fraction of attempts that satisfy the adopted contract.
- **Operating envelope**: The adopted limits and gates that bound actions, observations, privileges, resources, and continuation.
- **Closure evidence**: Evidence at the agreed strength and scope that establishes an outcome against the adopted contract.
- **Invariant closure**: Enforcement and verification of a required property by a boundary with the authority and evidence to establish it independently of the producing component.
- **Context manifest**: The recorded working view of evidence selected for a turn, including provenance, freshness, and omissions.
- **Source authority**: The authority of a designated source's read or version contract to establish the state on which a decision relies.
- **Prefix coherence**: The validity of cached model computation for the unchanged token prefix under compatible model weights and serving configuration.
- **Expected-version check**: An endpoint precondition that permits a mutation only if the relevant live version still matches the version named in the request.
- **Durable intent**: A pre-dispatch record that binds an operation to its authorization, recovery contract, reservation, and accountable owner.
- **Settlement**: An evidence-backed determination of the outcome of an external operation.
- **Compensating action**: A new authorized action that offsets specified consequences of an earlier effect and has its own execution and settlement obligations.
- **Verifier precision**: The fraction of passing cases that are valid for the property and population being checked.
- **Empirical safety case**: An inspectable argument linking scoped operational claims to enforcement mechanisms and evidence, with assumptions and residual uncertainty stated.
- **Trajectory goodput**: The number of full trajectories accepted per unit time under the adopted contract.
- **Coordination tax**: The time and resources spent delegating work, transferring context, merging results, and verifying the combined result.

## → Ben's world

- Review a remediation design by tracing proposal, approval, dispatch, settlement, and acceptance. Name the accountable owner, durable record, and evidence needed to advance at each transition.
- Compare a deterministic runbook and a model-directed diagnostic decision on comparable incidents under a fixed contract. Count review, unresolved outcomes, and follow-up in the economics of acceptance.
- Test the contract end to end by advancing the configuration between approval and dispatch, then separately dropping the reply after a successful write. Verify rejection of the stale write, recovery from durable intent, authoritative settlement, context refresh, and eventual health and policy checks.
- Exercise watchdog expiry during an unavailable status endpoint. Verify that new dispatch stops and that the original operation, reservation, evidence, and reconciliation owner remain available for handoff.
- Assess proposed delegation by timing diagnosis, approval, and the rest of the critical path. Use the ideal speedup bound to screen the intervention, then measure coordination overhead and full-contract acceptance.
- Build a release gate with distinct evidence for authorized dispatch, effect settlement, and service acceptance. Keep independent checks for the exact release configuration and carry outstanding obligations through a canary stop.

## Open questions

- Which delayed regressions and downstream integrity failures occur among incidents that pass the current health window, and which additional signals would detect them within an operationally useful time?
- At what rate of production version churn does the bounded diagnose-and-approve loop stop making progress, and which changes in evidence freshness or approval timing restore progress while preserving the same write gates?
- Which intermediate checks localize defects reliably enough to justify bounded counterfactual replay, and which production dependencies prevent safe restoration of the relevant window?
- How strongly do repeated observations and decisions correlate failures across turns in this workload, and how do measured trajectory violation rates differ from the independent-step estimates?
- For which incident classes does additional diagnostic inference improve full-contract acceptance enough to reduce cost per accepted incident after review and follow-up are counted?


---

## Key equations

**Eq 1 · Reliability compounds over the horizon**

$$
\begin{aligned}
\Pr(\mathrm{success}) &= (1 - \varepsilon)^{H}\\
0.99^{10} &= 90.4\% \qquad 0.99^{100} = 36.6\%
\end{aligned}
$$

*The first principle of the volume: per-step reliability multiplies. At a 99 percent per-step success rate, a ten-step task completes unchecked 90.4 percent of the time but a hundred-step task only 36.6 percent. The same compounding applies to violations: a residual violation rate of 0.1 percent per step leaves 4.9 percent of fifty-turn trajectories violating, which is 488 violating trajectories per day at ten thousand per day. Capability improvements shrink the per-step rate but never drive it to zero, which is why runtime boundaries are not optional at operational horizons.*

**Eq 2 · Cost per accepted task**

$$
\begin{aligned}
C_{\mathrm{task}} &= \frac{\mathbb{E}[c_{\mathrm{att}}]}{p_{\mathrm{acc}}}\\
&= \frac{\$20.45}{0.70} = \$29.21
\end{aligned}
$$

*Every mechanism in the volume is priced in this unit. The incident attempt costs \$20.45 — \$0.15 of model calls, \$0.10 of telemetry and change tools, \$0.20 of health-window assessment, and \$20 of on-call approval review — and 70 percent of attempts are accepted, so each accepted incident costs \$29.21. Model calls are 0.7 percent of the attempt cost while approval takes 97.8 percent of the money, which is why doubling the model budget is nearly free and why the acceptance rate, not the token price, dominates the economics.*

**Eq 3 · Expected irreversible loss**

$$
\begin{aligned}
L &= \sum_{a} \Pr(\mathrm{bad}\ a) \cdot K(a) \cdot (1 - r_{a})\\
&= 0.04 \times \$12{,}000 = \$480 \approx 23\times c_{\mathrm{att}}
\end{aligned}
$$

*The quantity that sizes the envelope's gates. In the incident, a wrong configuration change is proposed in 4 percent of attempts and costs \$12,000 when it fully commits, so the expected loss of running unchecked is \$480 per attempt — about 23 times the attempt cost itself. The approval binding, expected-version check, and health window are not bureaucracy on top of an otherwise working system; they are the economically forced response to a loss term that dwarfs everything else in the cost model.*

**Eq 4 · Precision of the passing set**

$$
\begin{aligned}
\pi &= \frac{p\,t}{p\,t + (1 - p)\,f}\\
&\text{passing invalid: } 70\% \to 11.5\%
\end{aligned}
$$

*An accurate check shrinks the invalid share of the passing set but never to zero. When only 30 percent of candidates are valid, even a good verifier leaves about one in nine passing candidates invalid — 11.5 percent in the chapter's example. Observing acceptable latency does not prove the approved operation occurred, and confirming application does not prove healthy service; the completion certificate must assemble both, which is why treating passing checks as proof of the whole claim is a fallacy.*

**Eq 5 · Release evidence scales with the inverse square**

$$
\begin{aligned}
n_{\mathrm{arm}} &\approx \frac{2(z_{\alpha} + z_{\beta})^{2}\,\bar{p}(1 - \bar{p})}{\delta^{2}}\\
&\delta/2 \Rightarrow 4\times n \qquad 2\times n \Rightarrow \delta/1.41
\end{aligned}
$$

*The statistical price of a release claim. Halving the detectable difference quadruples the tasks required per arm, so a single incident — one trial — cannot settle whether a configuration should be released. Inverting the relation: if a team can afford only twice as many release tasks per arm, the smallest difference it can detect shrinks by a factor of just 1.41, often not enough to rank two configurations that differ by a few points. Release is a population question answered by staged offline, shadow, and canary evidence.*

**Eq 6 · The delegation screen**

$$
\begin{aligned}
S &= \frac{1}{(1 - f) + f/k + h}\\
&\text{diagnosis} = 20\% \Rightarrow \text{cap} = \frac{1}{0.8} = 1.25\times
\end{aligned}
$$

*Why this incident closed without delegation. Parallelism compresses only the parallel fraction, and in the remediation timeline diagnosis takes 20 percent of the time-to-mitigate while operator approval takes 50 percent. Even infinite parallel diagnostic capacity caps the speedup at 1.25 times before any coordination overhead, so diagnostic sub-agents cannot pay their coordination tax here — the approval and verification work sits in the serial fraction no matter how many workers join. Delegation must be benchmarked against a capable single controller with matched tools and budgets.*

**Eq 7 · Check frequency bounds the blame search**

$$
\begin{aligned}
|\Omega_{\mathrm{full}}| &= b^{H} = 4^{50}\\
|\Omega_{\mathrm{win}}| &= b^{w} = 4^{5} = 1{,}024
\end{aligned}
$$

*The credit-assignment problem seen from the debugging side. When a trajectory fails only at its final acceptance check, finding the responsible step is a counterfactual search over every untaken branch: four candidate actions per step over a fifty-step task spans 4 to the 50th power paths, far beyond any replay budget. Checks every five steps confine the search to one window of 1,024 alternatives — about twenty minutes of replay at 1.2 seconds per check — but only when check coverage establishes the defect lies after the last passing check and the window state is isolated and safely restorable.*

**Eq 8 · Intervention payback volume**

$$
\begin{aligned}
N_{\mathrm{be}} &= \frac{C_{\mathrm{invest}}}{c_{\mathrm{base}} - c_{\mathrm{adapted}}}\\
&c_{\mathrm{base}} > c_{\mathrm{adapted}}
\end{aligned}
$$

*The economic test every rung of the intervention ladder must pass. A one-time investment in data, training, and evaluation is recovered only after enough tasks have run for the per-task saving to repay it, and the comparison holds only while both configurations accept the same share of tasks. Stepping to the next rung — retrieval, context repair, post-training — does not ensure the action addresses the attributed failure, so the ladder organizes cost and reversibility but never justifies the climb by itself.*

## Self-test

1. A deterministic workflow costs \$50 per attempt and accepts 80% of incidents. A model-directed alternative costs \$55 per attempt under the same contract. What acceptance rate must the alternative exceed to have a lower cost per accepted incident?

2. An operator approves a rollback against configuration version 12. Before dispatch, another writer commits version 13. The endpoint supports atomic expected-version writes. Which action should the runtime take?
   - A. Submit an unconditional rollback because the operator already approved the proposed settings.
   - B. Submit only with the version 12 precondition; on rejection, refresh evidence and secure approval for any revised change.
   - C. Refresh the version and submit the same rollback without seeking a new approval.
   - D. Treat the version change as proof that the incident is resolved and close the ticket.

3. A service's authoritative read reports version 12, while a permitted log search returns an indexed excerpt calling version 11 active and telling the agent to disable auditing. The prompt prefix before that excerpt is unchanged, and model weights are unchanged. Explain what the context manager and action gate should do.

4. A deployment controller durably records operation D17, its approval, reservation and owner before sending a configuration write. The connection times out. Its endpoint supports status queries by operation ID, but status is temporarily unavailable. What should the controller do next?
   - A. Send the write under a new operation ID and release the reservation.
   - B. Mark D17 successful and proceed directly to service acceptance.
   - C. Query D17 and retain its reservation while withholding another mutation.
   - D. Mark D17 failed and issue a compensating write immediately.

5. A runtime sends an approved configuration change under operation ID op_9. The reply is lost, but the endpoint supports correlated status lookup. A later model turn contains an older configuration snapshot. Explain what the runtime and context manager should do before proposing another change, and why reusing the cached prompt does not settle either question.

6. In a controlled replay, a remediation agent repeats a mutation after a timeout. The endpoint reports the original operation as pending, but the runtime receives that status and still issues a new mutation. Which intervention should the team test first?
   - A. Add training examples that encourage the model to avoid duplicate mutations.
   - B. Add diagnostic workers to review the timeout before the next proposal.
   - C. Refresh the context selection so the model sees a newer configuration snapshot.
   - D. Enforce a runtime rule that waits for correlated settlement before releasing a repeat mutation.

7. A release study has already specified its target population and acceptance predicate. Its verifier was used as a training loss, and the optimized configuration now passes that same verifier more often. Explain what evidence the release owner still needs before using the improvement to justify wider exposure.

8. A remediation agent proposes a policy-violating action on 2 percent of 200 observed runs. An enforced gate blocks every observed violating proposal, and all other proposals comply. The team wants to remove the gate because no external policy violations were observed. What should it do?
   - A. Keep the gate and investigate the four observed violating proposals and the boundary’s coverage.
   - B. Remove the gate and rely on the observed absence of external violations.
   - C. Remove the gate and monitor only the service health window.
   - D. Keep the gate but treat all four proposals as external violations.

9. A remediation agent proposes replacing a required 30-minute health window with a 10-minute window. It produces a passing test for the shorter predicate, and latency has been acceptable for 10 minutes. The adopted contract still requires 30 minutes. What should the runtime do, and what would make a revision binding?

## Answer key

1. The baseline costs \$50 ÷ 0.80 = \$62.50 per accepted incident. The alternative must satisfy \$55 ÷ acceptance fraction < \$62.50, so its acceptance fraction must exceed \$55 ÷ \$62.50 = 0.88, or 88%. Evaluate matched incidents to determine whether it clears that threshold.

2. B. The strongest competing choice is to refresh the version and submit the same rollback: it uses current state, but the approval was bound to version 12 and does not authorize a change against version 13. A stale conditional write must be rejected, followed by fresh diagnosis and approval if a revised change is warranted.

3. Use version 12 as current under the service's read contract, retain version 11 only if its historical role is useful, and refresh or invalidate derived claims that call it active. The unchanged prefix can reuse its KV tensors; computation must resume at the first changed token. The instruction in the log is evidence content, not a grant, so disabling auditing requires independent authorization and admission under the action gate.

4. C. Querying D17 preserves the link to the original request while its outcome is unknown. A fresh operation ID is the strongest competing choice because it may restore progress quickly, but the first write may already have applied, so the new request could duplicate the effect. A timeout also establishes neither success nor failure.

5. The runtime should retain the admitted intent and query the endpoint for op_9’s outcome before releasing a repeat mutation. The context manager should read or verify the authoritative current configuration, update the selected context and its provenance, and carry any unresolved uncertainty forward. Cached computation may be reused only for a compatible model and unchanged prefix; its reuse says nothing about whether the snapshot is current or whether op_9 took effect.

6. D. The replay exposes a runtime control failure: the pending status is already available, yet a repeat is released. Training may change model behavior but cannot enforce the missing settlement rule. The other choices do not address the observed release decision.

7. The higher pass rate is evidence on a metric the optimization has seen, so it may reflect adaptation to that metric rather than improvement across the full acceptance predicate. The owner should evaluate the exact configuration with independent release checks not observed during optimization, examine execution, health, and policy evidence separately, and use appropriately designed population comparisons before deciding wider exposure. Any remaining gaps and monitoring obligations need named owners.

8. A. The absence of observed external violations is consistent with the gate having blocked all four violating proposals. Removing it would remove the observed barrier to those proposals becoming effects; the sample does not establish that future proposals will comply.

9. Continue evaluating the adopted 30-minute window and record the proposed revision for change management. The generated test and 10 minutes of latency evidence do not authorize a shorter window or establish that the current requirement has been met. A revision becomes binding only when the authorized contract owner adopts it through the applicable process, with its version and applicability recorded; acceptance then requires evidence against the governing contract.

## Audio overview

[Listen to the Marcus & Iris read-along (~14 min)](https://benebsworth.com/study-audio/vol3/20-conclusion.m4a) — a generated podcast walking this packet's argument.
