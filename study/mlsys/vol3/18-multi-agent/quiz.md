# Multi-Agent Coordination self-test

1. A migration trial can use either six or eight workers. Measurements show that the added workers reduce parallel execution by 3 seconds but add 7 seconds to preparation and integration on the critical path. Quality and all other conditions are equal. What should the engineer do for the next matched trial?
   - A. Use eight workers and retain the added coordination.
   - B. Use six workers and investigate the added coordination.
   - C. Use eight workers and count only parallel execution time.
   - D. Use six workers and omit integration from the comparison.

2. An interface worker and a caller worker both inspect repository revision A. The caller sends its completed patch to the supervisor first; the interface worker later publishes revision B with a changed parameter. The supervisor owns both workers and receives both messages reliably. Explain what must happen before the caller patch can be accepted, and which graph controls that decision.

3. A coordinator assigns eight workers identical slices of 30,000 input tokens each. A reference envelope costs 500 input tokens per worker, and all input tokens cost \$4 per million. Each worker retrieves 20,000 tokens total, including retries. How much input cost does the reference approach save for the round, and should it be chosen if the retrieved material covers the work?

4. A caller patch and an interface patch edit separate files. The interface patch is already on the branch. The caller’s dependency record is incomplete, and its private-branch tests passed before the interface patch landed. What should the integration service do next?
   - A. Publish the clean merge using the caller's private-branch test results, since the two patches edit entirely separate files.
   - B. Publish the caller patch first and then inspect the interface dependency afterward in production, rolling the patch back if a caller failure is reported.
   - C. Establish the missing dependency evidence, refresh the caller if needed, and test the exact combined candidate before guarded publication.
   - D. Retry the textual merge against the current head repeatedly until it applies cleanly, then publish the result directly.

5. A team uses five reviewers on defective API patches. Each reviewer has a 10% marginal false-approval rate, but all receive the same incorrect interface summary. They unanimously approve a patch without inspecting the interface. Explain what the agreement establishes and what evidence should be gathered before publication.

6. A supervisor cancels a task after a payment service has accepted a mutation. The local worker exits, but the service has not reported whether the mutation completed or what it charged. Which action should the runtime take?
   - A. Block new descendant actions and release the reservation, because the local worker exit ends the task's obligations to the payment service.
   - B. Allow descendant actions to continue using the existing reservation until the payment service reports a terminal status for the mutation.
   - C. Retry the mutation under a fresh operation identity and release the original reservation once the replacement attempt is accepted.
   - D. Block new descendant actions and retain the operation's owner and reservation until the service resolves the mutation and charges.

7. A pipeline has three credits, all held by admitted diffs. One review times out and will be retried; meanwhile, a completion message for a different diff is delivered twice. Explain how the runtime should handle the credits and why.

8. A release service approved a tested patch for protected branch main at head H1. Before dispatch, main advances to H2, so the approval’s base precondition no longer holds; the worker’s lineage remains current. What should the publication guard do?
   - A. Deny dispatch and require an approval whose binding matches the current preconditions.
   - B. Dispatch the approved patch because its validation result is still recorded against the same content hash.
   - C. Dispatch the approved patch because the worker's lineage and grant remain current at the gateway.
   - D. Treat the approval as proof that the protected branch precondition was already satisfied at review time.

9. A team fits two worker-count trials to the same scaling curve. In a new trace, supervisor receipt-processing time and queue residency rise sharply with worker count, while measured peer reconciliation remains nearly flat. Explain what the fit and trace each establish, and what change the team should investigate first.

10. Two policies each process 100 matched tasks and each accepts 80. Policy A delivers 72 acceptances by the deadline and spends \$14; policy B delivers 76 by the deadline and spends \$17. The only valued difference is on-time acceptance, worth \$1 per additional result. Which decision follows?
    - A. Choose policy A because its lower total spend per cohort always outweighs equal gross acceptance on matched tasks.
    - B. Choose policy B because its four additional on-time results are worth \$4 against \$3 of additional spend.
    - C. Choose policy A because its \$3 saving per cohort exceeds the deadline value of the four additional on-time results.
    - D. Choose policy B because its equal gross acceptance proves that its latency is lower for every task in the cohort.

## Answer key

1. B. The eight-worker configuration adds a net 4 seconds on the critical path. Keeping eight workers because their parallel phase is faster ignores the larger preparation and integration cost.

2. The caller patch must be checked, and updated if necessary, against interface revision B before acceptance. The dependency graph controls readiness because the final compatibility check requires the accepted interface artifact. Reliable delivery and common supervision establish message receipt and lifecycle ownership, but neither establishes compatibility.

3. Pasting costs 8 × 30,000 × \$4 / 1,000,000 = \$0.96. References cost 8 × (500 + 20,000) × \$4 / 1,000,000 = \$0.656. The saving is \$0.304 for the round. Choose references under the stated coverage assumption; the retrieval is also below the 29,500-token break-even per worker.

4. C. The private-branch tests are the strongest competing evidence, but they cover an earlier tree rather than the combined candidate. Separate file edits do not establish interface compatibility, and incomplete dependency observations leave coverage unknown.

5. Unanimity establishes that all five approved, not that their errors were independent or that the interface exists. The shared incorrect summary can cause the same false approval across reviewers, so the independent-vote calculation is unjustified. Inspect the actual interface and run a protected caller-and-interface contract test, then apply the publication gate to the tested candidate.

6. D. The strongest competing choice correctly blocks new actions, but local exit does not establish the remote mutation's outcome or final charges. The accepted operation remains owned until authoritative settlement.

7. Keep the timed-out diff’s credit attached through its retry. Record the other diff’s completion durably and return its credit atomically at most once, ignoring the duplicate. The window then has one free credit and two outstanding credits; admitting more than one new diff would violate the three-credit bound.

8. A. Current lineage is necessary but does not repair an approval whose base precondition has changed. Validation establishes a test result, and approval records permission for a bound operation; neither is a dispatch receipt.

9. The fit describes how capacity changes with worker count, but it does not identify the mechanism behind the overhead. The trace points to serialized receipt handling at the supervisor as a plausible bottleneck in these trials. The team should investigate reducing or parallelizing that processing, then rerun the fixed-work comparison and inspect the traces; the observations do not establish that peer reconciliation is the dominant cost.

10. B. Policy A's lower spend is the strongest competing consideration, but the stated objective values B's four additional on-time results at \$4, exceeding the \$3 premium. Equal gross acceptance does not establish the latency of every task.
