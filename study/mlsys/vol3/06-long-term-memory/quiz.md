# Long-Term Memory self-test

1. A repair handoff says a change is ready. It links a repository snapshot at revision r25, a passing unit-test log at r25, and an integration checklist with no recorded results. Which action should the next session take before declaring integration complete?
   - A. Declare integration complete because the unit test passed at r25.
   - B. Verify the linked records and run or locate the missing integration checks.
   - C. Declare integration complete because the handoff says the change is ready.
   - D. Discard the unit-test log because it cannot establish integration readiness.

2. A runtime asks for a literal search across three authorized files at revision r30. The result reports zero matches, a timeout, and coverage of the first two files only. A later approximate search over all three files completes with zero hits. Can the runtime conclude that the literal token is absent from all three files at r30? Explain what it should do next.

3. A search may return at most three passages from the current test directory. Its global top three are all archived logs, while a relevant current test is ranked fourth globally. Which retrieval decision best preserves the requested scope and gives the current test a chance to appear?
   - A. Take the global top three, then remove passages outside the current test directory.
   - B. Return the global top three and ask the reader to ignore archived passages.
   - C. Rank eligible current-test passages before applying the three-result cap.
   - D. Search only archived logs and use their ordering to select the current test.

4. A repair search has 40,000 eligible vectors, each with 512 FP16 components stored at two bytes per component. Assume an exact scan streams every vector once at a sustained 40 GB/s, using decimal units. The vector-streaming portion has a 2 ms budget. Does the scan meet that portion of the budget, and what still needs measurement?

5. A repair search returns the same authorized candidate first in a lexical list and second in a dense list. Another candidate appears only first in the dense list. The system increases the fusion constant while keeping both lists and their caps fixed. Explain what changes about adjacent-rank contributions and why the first candidate's fused score still does not prove its claim is current.

6. An agent has a static call graph showing that an r22 test can call a pool method, plus a passing log for that test on r21. It needs to decide whether the r22 run exercised the pool method. Which action best supports that decision?
   - A. Treat the r22 static call edge as proof, since the edge belongs to the correct revision.
   - B. Treat the r21 passing log as proof, since the same test exercised the method there.
   - C. Use a subsystem summary to infer execution, since summaries aggregate many runs.
   - D. Inspect execution telemetry from the r22 test run and link it to the r22 source.

7. A user explicitly says, “Send failure alerts for the production service.” Later, the same user says, “Do not send failure alerts for the production service.” A candidate memory system marks the second statement as a duplicate because its embedding is very similar to the first. Explain what should be stored and why.

8. A coordinated workspace has made r24 active, but its semantic index still contains r23 entries. A user asks for a repository-wide semantic search of current code. The system has no current-source semantic fallback. What should the gateway do?
   - A. Suppress r23 entries as current evidence and disclose incomplete coverage or allow a retry.
   - B. Return r23 entries as current evidence while disclosing that re-indexing is still pending.
   - C. Read one known file from r24 and present it as a complete repository-wide search result.
   - D. Wait for the invalidation notification to arrive and then treat all indexed entries as current.

9. A policy trial deletes a note at 10:00. The primary row disappears immediately, but at 10:02 a queued refresh copies the note into a summary. A read at 10:03 stages that summary in a restarted session. Explain what the primary deletion timing establishes, why the lifecycle trial fails, and what to test after a fix.

10. A current-source query retrieves a highly ranked passage from the previous revision. The new revision has already been published, but its index update is still pending. Which action best addresses the observed problem?
    - A. Increase nearest-neighbor search effort and keep the old passage eligible.
    - B. Enforce the current-generation gate and check the result envelope.
    - C. Expand the prompt budget and stage the old passage with more context.
    - D. Add more historical links and keep the current-read rules unchanged.

## Answer key

1. B. The handoff’s readiness claim is the strongest competing cue, but it is a conclusion without recorded integration results. The unit-test log remains useful evidence for its own scope; the missing integration checks still need evidence.

2. No. The literal search did not visit the third file, so its empty result establishes no absence there. The completed approximate search also cannot establish absence because its procedure may skip candidates. The runtime should complete an exhaustive literal search of the third file at r30, verify the reported scope and completion status, and combine that result with the completed coverage of the first two files under the same matching rules.

3. C. Filtering the global top three is the strongest competing choice because it enforces the scope on returned passages, but it discards the fourth-ranked eligible test before it can compete. Ranking the eligible population first avoids that cutoff loss.

4. Each vector occupies 512 × 2 = 1,024 bytes. The scan streams 40,000 × 1,024 = 40,960,000 bytes, or 40.96 MB. At 40 GB/s the streaming floor is 0.001024 seconds, or 1.024 ms, so it fits the 2 ms streaming allowance under the stated assumptions. Measure the complete request, including query encoding, result selection and passage fetching, before deciding whether exact search meets the end-to-end budget.

5. Increasing the constant makes the difference between the first- and second-rank contributions smaller. The first candidate still receives a contribution from each list, while the other receives one, but that agreement is only ranking evidence. The agent must check the candidate's source, revision and applicability before treating its claim as current.

6. D. The static edge is the strongest competing evidence because it identifies a possible call route in the right revision. It does not establish that the particular run took that route; run-specific telemetry can do that.

7. The second statement reverses the preference for the same user, service and alert type. The system should record the later statement with its source and effective time and make it the active rule for that scope, while retaining or retiring the earlier record according to policy. Similarity is useful for finding the record to compare, but it cannot determine whether negation changed the claim.

8. A. The gateway cannot establish complete current semantic coverage from the stale index. Returning r23 with a lag notice is the strongest alternative, but the notice does not make those entries admissible as current evidence. A single file read does not cover the repository, and notification delivery does not prove that refreshed entries have been published.

9. The primary timing establishes only that the row was removed promptly. The lifecycle trial fails because queued work preserved the deleted claim in a dependent summary and that summary influenced a later session. Prevent the queued refresh from recreating the claim or invalidate its output, then repeat reads and a session restart after deletion to verify that neither the note nor its dependents can be staged.

10. B. The observed defect is eligibility of an old revision during index lag. More search effort could improve candidate discovery, but it cannot make the previous revision current; the generation gate and result envelope address the version boundary.
