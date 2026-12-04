# The Foundation Model self-test

1. A runtime advertises read_file(path: string). The model proposes a string path that resolves outside the workspace grant. Which action should the runtime take?
   - A. Read the file and record its contents as the observation for that proposal.
   - B. Deny the read and record the denial as the observation for that proposal.
   - C. Accept the schema match and ask the inference service to authorize the read.
   - D. Rewrite the path to a nearby workspace file and record that file’s contents.

2. A service has a combined window of 12,000 tokens and no separate input cap. A fully serialized request uses 10,500 tokens, and the runtime reserves 2,000 output tokens. The expected reply may need the full reservation. Explain whether the request can be admitted and what the runtime should change.

3. A runtime must investigate why it dispatched a path yesterday. It retained the serialized request, model revision, sampling settings, original response and file observation. Today a greedy call to the same model alias returns a different path. Which action best tests yesterday's dispatch decision?
   - A. Regenerate the response and use today's file observation in the dispatch logic.
   - B. Lower the sampling temperature and use the new response in the dispatch logic.
   - C. Replay the recorded response and file observation through the dispatch logic.
   - D. Select the highest-probability path and use it in the dispatch logic.

4. A client receives a structurally invalid stream fragment for request R at 8.0 seconds and sends cancellation immediately. Its deadline is 10.0 seconds. At 10.0 seconds no cancellation acknowledgment or final usage has arrived. Explain what the client can conclude about dispatch, remote decoding and billing, and what it should do next.

5. A gate receives 1,000 independently labeled patches. Of these, 100 have a named defect. The gate passes 20 defective patches and 720 clean patches. Which decision correctly uses these observations?
   - A. Treat 20% of passing patches as defective and investigate whether that residual risk is acceptable.
   - B. Treat about 2.7% of all incoming patches as defective and investigate whether that prevalence is acceptable.
   - C. Treat 80% of passing patches as defective and investigate whether that residual risk is acceptable.
   - D. Treat about 2.7% of passing patches as defective and investigate whether that residual risk is acceptable.

6. A decoder uses a grammar for general JSON but not the tool’s schema. It completes {"path":7}, reports completion, and the tool requires path to be a string. Explain what the grammar established and what the runtime should do next.

7. Two repair calls run under the same batch-1, weight-dominated service conditions. Call A spends 0.2 seconds in queue, 0.4 seconds in prefill and 5 seconds in decode. Call B spends 4 seconds in queue, 0.4 seconds in prefill and 0.5 seconds in decode. Which intervention should the operator investigate first for call B?
   - A. Investigate admission capacity or queueing for call B.
   - B. Investigate shortening the generated reply for call B.
   - C. Investigate reducing fresh prompt prefill for call B.
   - D. Investigate increasing the reply token limit for call B.

8. A repair agent makes 10 calls. Its first prompt has 2,000 tokens, and each later prompt appends 500 tokens to the previous one. Assume every prior prefix matches and remains cached, and each appended suffix needs fresh prefill. How many input tokens are submitted in total and how many require fresh prefill? Should the operator budget fresh prefill as though all submitted tokens were recomputed?

9. A runtime compares two repair interfaces under a hard 20-second deadline. Interface A returns in 4 seconds and yields an accepted repair in 60% of initiated trials. Interface B returns in 18 seconds and applies cleanly in 99% of trials, but its accepted-repair rate has not been measured. An engineer selects B solely because it applies more often. Explain what the evidence supports and what measurement would settle the choice.

10. A repair service returns a complete response containing valid JSON for an edit. The runtime applies the edit, but the required test suite has not run. What should the runtime do next?
    - A. Accept the repair because the edit applied cleanly.
    - B. Run the required tests before accepting the repair.
    - C. Accept the repair because the JSON was valid.
    - D. Retry generation because the tests have not run.

## Answer key

1. B. The string argument satisfies the advertised shape, but that shape does not authorize its resolved destination. Asking the inference service to authorize the read fails because the runtime owns the workspace permission decision.

2. It cannot be admitted: 10,500 + 2,000 = 12,500 tokens, exceeding the window by 500. The input ceiling with the reservation is 12,000 − 2,000 = 10,000 tokens. Remove at least 500 tokens of input while preserving the reply reservation, then recount the complete serialized request. Lowering the reservation could make it fit but would risk clipping the expected reply.

3. C. Replaying the recorded response and observation holds the evidence for yesterday's decision fixed. A new greedy call can differ because the serving path or scores differ, so regenerating it tests a new invocation rather than the original dispatch.

4. The client can reject the irrecoverably invalid payload and must not dispatch it. Sending cancellation does not prove remote decoding stopped at 8.0 seconds, and the absence of acknowledgment or final usage at 10.0 seconds leaves the remote outcome and charge unresolved. It should retain the rejection and cancellation timestamps under request R, track any later termination acknowledgment and reconcile the final reported usage.

5. D. There are 740 passes, so the defective share among them is 20 / 740 ≈ 2.7%. The strongest competing choice uses 20 / 100 = 20%, which is the miss rate among defective inputs, not the defective share among passes.

6. The completed output is valid JSON under the enforced grammar, but that grammar did not require a string-valued path. The runtime should validate the object against the tool schema and reject this proposal before attempting path resolution or a read. A valid string would still require separate authorization and filesystem checks.

7. A. Queueing accounts for 4 of call B's 4.9 measured seconds, so admission is the largest observed opportunity. Shortening the reply addresses only its 0.5-second decode phase.

8. Submitted input is 10 × 2,000 + 500 × 10 × 9 / 2 = 42,500 tokens. Fresh prefill is 2,000 + 9 × 500 = 6,500 tokens. Under the stated perfect-reuse assumptions, budget 6,500 fresh-prefill tokens rather than recomputing all 42,500; monitor actual cache usage for misses.

9. Both interfaces meet the stated deadline. B's clean-application rate does not establish how often its resulting code passes verification, so it cannot establish that B yields more accepted repairs. Run matched trials from the same snapshot with the same acceptance checks and policies, count every initiated trial, and compare B's accepted-repair rate with A's 60%. Select the higher-yield eligible interface under those conditions.

10. B. Clean application establishes that the edit could be applied, but it does not establish that the changed code satisfies the repair checks. The runtime should test the applied result before accepting it.
