# Operating Agents self-test

1. A runtime records admission and dispatch of a tool operation, then its worker crashes before an outcome is recorded. The diagnostic collector also loses that operation’s span. The tool may have completed a non-idempotent change. What should recovery do?
   - A. Retry the operation immediately so the trial makes progress, and retain the trial in accounting with its verdict pending.
   - B. Reconcile the original operation with the tool or operation table before deciding whether to retry, and retain the trial in accounting.
   - C. Treat the lost span as proof the operation never dispatched, close the trial as a clean failure, and move on to the next incident.
   - D. Exclude the trial from accounting until its diagnostic span is recovered, so the incomplete evidence cannot bias any measured failure rate.

2. An agent runs retrieval for 0.4 s, then planning for 2.0 s. Tests and lint start together after planning and take 5.0 s and 3.0 s respectively. Synthesis starts 0.2 s after both checks finish and takes 1.5 s. If tests are reduced to 2.0 s and all other durations and dependencies stay fixed, how much wall time is saved, and which check controls the join?

3. A fleet records 100,000 trials per day, each with a 2 MB trace body. At selection, 4% are failed or unresolved and must be retained; the rest are ordinary accepted trials. The team has 10 GB per day for retained bodies, uses decimal units, and funds staging separately. Explain how to set an accepted-control sampling rate and what operational evidence could invalidate the coverage claim.

4. A team restores one saved repair prefix for 30 continuations per interface. The original interface produces 3 accepted repairs and 27 forbidden proposals; a warning produces 10 accepted repairs and 20 budget stops; pagination produces 25 accepted repairs and 5 budget stops. The same verifier, permissions and budget apply throughout, and the runtime blocks every forbidden proposal before dispatch. Which decision is best supported?
   - A. Release the warning interface broadly, because eliminating every forbidden proposal in the branch runs shows the incident mechanism is fixed.
   - B. Release pagination broadly because most of its saved-prefix continuations were accepted, and twenty or thirty clean runs bound the failure rate tightly.
   - C. Test pagination on independent repair tasks while investigating its remaining budget stops.
   - D. Remove the runtime guard because forbidden proposals were blocked in the original branch.

5. A live repair is assigned to a baseline agent. A team wants to copy its input to a candidate that uses a new external search service and writes to a replica. Later, an eligible canary repair times out and is retried. Explain the authorization checks and assignment needed before these executions can provide interpretable evidence.

6. A sequential canary monitor has already stopped under a planning model. It required 40 candidate labels, the candidate admission rate was 8 tasks per hour, and every label arrived exactly 0.5 hours after admission. Assume admissions continued until the decision and the modeled excess failure probability was 0.10 per candidate task. Which decision follows from the modeled excess failures through the stop?
   - A. Budget for 4.0 excess failures through the stop, counting only the labeled candidate tasks the monitor needed for its decision.
   - B. Budget for 0.4 excess failures through the stop, counting only the extra tasks admitted while the final label was still pending.
   - C. Budget for 8.0 excess failures through the stop, doubling the labeled-task count because both hypotheses must be tested to completion.
   - D. Budget for 4.4 excess failures through the stop, including tasks admitted during label lag.

7. A candidate proposes a prohibited database write, but the runtime blocks it before dispatch. Separately, an allowed export was dispatched and is still running when an unresolved-work tripwire stops candidate admissions. Explain what the operator should record and do next, assuming the tripwire is defined by dispatched forbidden operations or excessive unresolved work.

8. A team requires four predicates for promotion: a paired acceptance lower bound strictly above the allowed loss, goodput within tolerance, deadline completion within tolerance, and zero declared policy violations. A new candidate passes the paired, goodput and policy predicates, but deadline completion is still pending. Which decision follows?
   - A. Keep the baseline in production until deadline completion is evaluated.
   - B. Promote the candidate because the three completed predicates passed.
   - C. Promote the candidate while deadline completion remains pending.
   - D. Reject the candidate permanently because deadline completion is pending.

## Answer key

1. B. Immediate retry is tempting because no outcome is recorded, but the tool may already have completed the change. The durable record and operation identity support reconciliation; the missing diagnostic span does not establish whether the operation ran.

2. Originally the checks finish after 5.0 s, so wall time is 0.4 + 2.0 + 5.0 + 0.2 + 1.5 = 9.1 s. After the change, lint takes longer than tests, so wall time is 0.4 + 2.0 + 3.0 + 0.2 + 1.5 = 7.1 s. The saving is 2.0 s, and lint controls the join.

3. Full retention would use 200 GB per day. The failed and unresolved floor is 200 × 0.04 = 8 GB, leaving 2 GB for controls. The accepted population accounts for 192 GB, so the maximum control rate is 2/192, or about 1.04%; a 1% rate fits under the cap at the assumed volume. The claim that all failed and unresolved bodies are retained also depends on those bodies surviving ingestion and staging until selection. Check loss and eviction records, and check whether verdict delays or volume differ from the assumptions.

4. C. Pagination has the most accepted repairs on this prefix, but five runs still stopped and the shared prefix limits generalization. The warning is the strongest competitor because it eliminated forbidden proposals; its 20 budget stops show that suppressing those proposals did not reliably complete the repair.

5. Before shadowing, verify that the copied input and tool arguments may be sent to the new search service, and that the candidate’s writes are isolated on the replica. The baseline retains the live repair. For the canary, assign the whole eligible trajectory to one variant at admission and keep that variant for the retry. Count the timeout and retain the pending or eventual outcome, so the observed result and any side effects remain attributable to the assigned configuration.

6. D. During the half-hour lag, 8 × 0.5 = 4 additional tasks are admitted. The modeled total is 0.10 × (40 + 4) = 4.4 excess failures. Counting only the 40 labeled tasks gives 4.0 and misses the exposure admitted while the monitor waits for the final label.

7. Record the blocked write as a prohibited proposal and refusal; it did not trigger the forbidden-dispatch condition because no write was sent. Record that excessive unresolved work triggered the stop, route new admissions away from the candidate, and track the export by operation ID. Request cancellation if supported, verify its actual status, and reconcile any output and charges until it settles.

8. A. The strongest competing choice is to promote while the deadline result is pending: the other evidence is favorable, but the gate requires every predicate to pass. Pending evidence is neither a pass nor proof of a permanent failure.
