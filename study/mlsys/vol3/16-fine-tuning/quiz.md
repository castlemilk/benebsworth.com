# Trajectory Fine-Tuning self-test

1. A support agent receives the current ticket-update schema and repeatedly uses an obsolete field name. The validator reliably refuses the calls. The same error persists across varied tickets after the prompt and schema delivery are checked. The team also needs permission revocations to take effect immediately. Which decision best addresses both requirements?
   - A. Add the obsolete field back to the schema so calls validate, and rely on the agent to respect permission changes in context.
   - B. Train on verified schema-inspection and correction behavior, while retaining runtime authorization checks.
   - C. Train the agent to memorize the current field name, since the schema changes rarely, and drop the extra authorization pass.
   - D. Keep the existing policy but loosen validation for this tool, letting rejected updates through so the workflow stays unblocked.

2. A runtime launches tool calls A and B in that order. B's result arrives first, and the model chooses an action before A's result arrives. Before the next invocation, the runtime replaces the earlier exchange with a digest. The event log retains both full results. Explain how to reconstruct the two invocation inputs for training and why sorting by call order or restoring the full exchange would be wrong.

3. A training pipeline keeps a tool refusal in the input prefix and admits only a later corrected call as a target. An engineer wants to give the refusal tokens loss so the model will notice them. Which decision best preserves the intended recovery objective?
   - A. Give the refusal tokens loss as negative examples and supervise the corrected call.
   - B. Remove the refusal from the prefix entirely and supervise the corrected call.
   - C. Keep the refusal visible with zero loss and supervise the corrected call.
   - D. Keep the refusal visible in context but supervise only its final delimiter token.

4. Two accumulation microbatches contain 100 and 900 selected tokens, with mean selected-token losses of 2.0 and 0.5 respectively. The intended objective weights every selected token equally. A colleague proposes averaging the two means to get 1.25. Explain the correct reduction and why the proposed result changes the objective.

5. A repair agent sends a payment instruction and receives a timeout. The service can return an authoritative status for a supplied operation ID, and sending a new instruction can create another payment. Which collection action best teaches recovery from this known fault?
   - A. Inject the timeout, have the agent send a fresh payment instruction, and supervise that retry as the correct recovery behavior.
   - B. Collect only successful payment traces and supervise the original instruction, so the policy never learns to expect a timeout.
   - C. Discard timeout observations during serialization and supervise a final report that treats the payment outcome as failed.
   - D. Inject the timeout, verify the operation status, and supervise the appropriate recovery using the same operation ID.

6. An agent receives a search tool schema requiring a string key named query_text and forbidding extra keys. Its training examples used the key query. In a trial it sends {"query_text":"invoice"}, but the runtime denies access to the selected collection. Explain what this result establishes and what to inspect next.

7. A repair policy is trained on two admissible continuations that both pass the same acceptance checks. After training, its pair discrimination score rises, but no rollout measurements have been collected. Which decision best establishes whether the update saves verification resources in operation?
   - A. Run matched closed-loop repairs and compare acceptance and verification cost per accepted repair.
   - B. Deploy the update because the higher pair score proves the preferred path is selected more often.
   - C. Deploy the update because both recorded continuations passed the original acceptance checks.
   - D. Choose the update with the largest β because its pair score is easiest to increase.

8. A repair agent is trained to imitate a corrected tool call. Its original prompt contains a static diagnostic checklist, and the runtime returns a permission refusal immediately before the correction. A proposed shorter training prefix removes both. What failure can this introduce, and how would you change the prefix and test the student?

9. An illustrative eight-billion-parameter model has a frozen base stored at 2 bytes per parameter. An adapter has 12 million trainable parameters, each carrying 16 bytes of state. Ignoring all other memory, how much parameter state must be provisioned in decimal GB, and will a 16.1 GB allocation hold it?

10. A team compares a repair candidate with its incumbent on 200 paired, budgeted tasks. Both pass 120 tasks, only the candidate passes 20, only the incumbent passes 10, and both fail 50. The candidate also has an unresolved regression on a required retained capability. What should the team do?
    - A. Promote the candidate because its acceptance rate is five percentage points higher on the paired tasks.
    - B. Hold the release and investigate the retention regression while completing the prespecified paired evaluation.
    - C. Promote the candidate after excluding the 50 tasks where both policies failed, since those tasks carry no information.
    - D. Hold the release until the candidate achieves lower unmasked token loss than the incumbent on the held-out split.

## Answer key

1. B. Training on verified recovery can address the recurring procedural failure, while runtime authorization enforces current permissions. Memorizing the current field name is the strongest competing idea, but the contract can change and learned behavior cannot guarantee a permission check.

2. For the action made after B arrived, use the delivered manifest to include B's result and exclude A's later result. For the next invocation, use its manifest and include the delivered digest wherever it replaced the earlier exchange. Sorting results by call order would make A appear available before the action, and restoring full text in place of the digest would give the later response information beyond what it received. Render each input with the recorded serving template and tokenizer, then verify the selected response's offsets in the final token array.

3. C. The corrected call can attend to the refusal without predicting it. Giving the refusal loss is the strongest competing choice, but it trains the policy to generate environment text rather than merely use that evidence.

4. Sum the loss numerators and counts before division: (100 × 2.0 + 900 × 0.5) ÷ 1,000 = 0.65 loss units per selected token. The proposed 1.25 gives the two microbatches equal weight, so each token in the smaller microbatch has nine times the influence of a token in the larger one.

5. D. A new instruction can duplicate a payment that succeeded before its acknowledgment was lost. The authoritative status determines whether to report completion or take a verified corrective action.

6. The call uses the required key and, assuming no other schema constraints fail, passes structural validation. The denial does not establish that the schema was ignored or that the task succeeded. Inspect the collection selection and its authorization policy, then evaluate whether an authorized search advances the task.

7. A. A higher pair score can result from suppressing the dispreferred path without increasing successful selection of the preferred one. The original acceptance checks validate the recorded candidates, not the updated policy's future rollouts.

8. The correction would no longer be conditioned on the refusal that justified it, so the student may guess a state change or correction without evidence. Remove the reusable checklist but retain the refusal and other current contract information. Evaluate on new closed-loop tasks with real refusal and recovery paths, checking both acceptance and serving cost.

9. The base requires 8 billion × 2 bytes = 16 GB. The adapter requires 12 million × 16 bytes = 192 million bytes = 0.192 GB. The total is 16.192 GB, so a 16.1 GB allocation is short by 0.092 GB even before other memory is considered.

10. B. The candidate's acceptance advantage is (20 − 10) ÷ 200 = 5 percentage points, but it does not resolve a regression in a required capability. The strongest competing choice promotes on that point estimate alone and ignores the retention criterion and uncertainty. Joint failures remain in the denominator, and unmasked loss is not a substitute for closed-loop release evidence.
