# Conclusion self-test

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
