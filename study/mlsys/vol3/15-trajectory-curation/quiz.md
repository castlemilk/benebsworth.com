# Trajectory Curation self-test

1. A repair agent repeatedly proposes an invalid tool call. In matched reruns, the required field is absent from the tool schema in the original condition and present with its meaning in the corrected condition. Fresh continuations usually use the field correctly after the schema correction. Which action is best supported?
   - A. Fine-tune on demonstrations that work around the missing field, since the accelerator bill is small and the compensating behavior is reproducible.
   - B. Repair the schema and evaluate any remaining decision failures under the corrected interface.
   - C. Train with reinforcement learning against a schema-validity reward, letting the policy discover how to avoid invalid calls while the interface stays unchanged.
   - D. Treat the repeated failures as proof of a genuine capability gap and proceed directly to supervised fine-tuning on the full failure corpus.

2. Two repair attempts are proposed as a preference pair. Both end with the same test suite, but one starts with a cached connection and the other starts with an empty pool. Explain whether their final outcomes alone justify ranking their policies as a matched preference comparison, and what the curator should do next.

3. A team wants to measure transfer to previously unseen repository families. Two candidate records concern the same connection-pool defect: one comes from an upstream repository and one from its fork. What split decision best supports that claim?
   - A. Assign the two records independently because their execution traces carry different run identities and tool sequences, making them distinct measurement units.
   - B. Assign the records by individual ticket because both repositories share the same build tool, which makes the operating environment a legitimate constant of the claim.
   - C. Assign the upstream repository and its fork to the same held-out family group, keeping both records on one side of the split.
   - D. Assign the fork to test and the upstream record to training, since spreading one repository family across both partitions increases the diversity of the evaluation.

4. Two independent checks must both pass. Check A takes 0.5 seconds and passes 90% of candidates; check B takes 2.0 seconds and passes 40%. Costs and pass rates are stable. Which check should run first, and how many expected seconds per candidate does that order save?

5. A tool request to create a deployment record times out after dispatch. The service can commit the record before sending its response, and the agent can query records by the request's unique operation ID. A training trace shows the agent immediately creating a second record with a new ID, producing a duplicate. How should a curator construct and supervise a recovery example for this state, and why?

6. A supervised job samples two positive classes. Class A contains 1,000 records of 10,000 stored tokens each with 1,000 selected targets per record. Class B contains 1,000 records of 5,000 stored tokens each with 1,000 selected targets per record. The job processes each record once at its stored length, with no prefix sharing. Which planning decision follows?
   - A. Allocate equal processed-token capacity to both classes because their record counts match.
   - B. Allocate equal processed-token capacity to both classes because their target counts match.
   - C. Allocate twice as many processed-token capacity units to class B as to class A.
   - D. Allocate twice as many processed-token capacity units to class A as to class B.

7. A team samples four independent attempts per fixture. A new policy makes nearly every attempt succeed on an unchanged fixture, and the fraction of mixed batches falls. An engineer proposes reverting the policy because the lower mixed fraction proves it is worse. Explain how to assess that decision and what evidence the team should inspect.

8. A collector admits 30 records per second. During a shared timeout, six verifier slots each take 2 seconds per record. Each admitted record reserves at most 4 MB, and 16,200 MB of reservations are currently free. Assuming these rates remain constant and no other stage frees space, which dispatch decision best protects the remaining reserve?
   - A. Stop dispatch now; the free reserve would last about 150 seconds at the timeout growth rate.
   - B. Keep dispatching; the free reserve would last about 600 seconds at the timeout growth rate, because the verifier pool still completes a share of its records.
   - C. Keep dispatching; the verifier slots can dispose of all 30 arriving records per second once the defective fixture is identified and replaced.
   - D. Stop dispatch only after completed files physically occupy all 16,200 MB of free reserve, because credit reservations are charged when writes complete rather than at admission.

9. A source trajectory belongs to a training task group. A derived version replaces a repository name with a longer placeholder, and a signed manifest still points to the source mask. Later, the repository owner withdraws training permission. Explain what must be checked before using the derived version and what the withdrawal triggers.

10. A release team has a signed recovery transcript whose refused call and corrected call follow different prefixes. It wants to create preference pairs and train fresh rollouts from the transcript alone. Which action should the team take?
    - A. Pair the refused and corrected calls directly as a preference comparison and replay their recorded transcript as the rollout environment for fresh attempts.
    - B. Collect same-prefix alternatives for preference pairs and provide a resettable environment with a grader for rollouts.
    - C. Treat the authenticated target mask as a preference ordering and reuse the recorded acceptance outcome as the grader for new rollouts in the fixture.
    - D. Publish both the refused and corrected calls as supervised targets and reconstruct the rollout environment state from the accepted workspace snapshot.

## Answer key

1. B. The corrected-schema continuations support an interface repair under these test conditions. Fine-tuning on invalid calls is the strongest competing choice, but it would teach around a missing interface contract and does not establish that a weight update is needed.

2. They do not justify a matched comparison: the different initial pool states could cause the outcome difference, so the evidence does not isolate the continuations. Recreate both alternatives from the same reset state with the same configuration and permitted actions, then record criterion-level evidence explaining any ordering.

3. C. Independent trace assignment is tempting because the records have different IDs, but the fork carries the same defect and solution relationship across the boundary. Holding the related repository family together protects the transfer claim.

4. Run B first. A then B costs 0.5 + 0.90 × 2.0 = 2.3 seconds per candidate. B then A costs 2.0 + 0.40 × 0.5 = 2.2 seconds per candidate. B first saves 0.1 seconds per candidate while requiring both checks to pass.

5. Keep the timed-out request and observation as context, including the fact that dispatch occurred. Do not supervise the duplicate-producing second create as the desired action. A sound continuation queries the original operation ID, then acts on the result: if the record exists, continue without creating another; if it does not, retry only under the service's permitted semantics. The timeout alone does not establish whether the first request committed.

6. D. Class A processes 10 million tokens and class B processes 5 million. Equal target counts are the strongest competing basis, but masked context is processed too, so target equality does not imply equal processed volume.

7. Do not infer regression from the mixed fraction alone. As success probability approaches one, all-success batches become common and mixed batches become rare, even if the policy has improved. Compare the old and new policies on a fixed held-out fixture set using the same verifier, inspect recovery performance and action coverage, and check whether the filter changed. Revert or revise the policy only if those independent results support that decision.

8. A. Timeout capacity is 6/2 = 3 records/s, so net growth is (30 − 3) × 4 = 108 MB/s and 16,200/108 = 150 seconds. The 600-second choice overlooks part of the net arrival load. Waiting for completed files to fill the reserve also ignores credits already committed to admitted work.

9. The derived record keeps the source task-group assignment and applicable restrictions, but needs its own use and causal-adequacy review. Retokenize the changed text and rebuild and verify its target mask; the source offsets may no longer align. The signature authenticates the manifest and bound bytes, not permission or mask correctness. Follow lineage links to affected derived records, corpus releases and consuming runs, then apply the withdrawal to the uses within its scope.

10. B. The refused and corrected calls are not alternatives from the same prefix, and static transcript bytes cannot reset and assess new executions. Pairing the existing calls and replaying the transcript is the strongest competing choice because it uses real events, but it supplies neither the required comparison nor an environment for fresh actions.
