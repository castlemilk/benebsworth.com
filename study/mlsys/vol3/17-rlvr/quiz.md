# RL from Verifiable Rewards self-test

1. A repair service samples four patches and returns the first one that passes its tests. It records no trajectories and runs no optimizer. The next request starts from the same checkpoint. Which engineering decision would make the observed verdicts available to change future action probabilities?
   - A. Return the first passing patch and keep using the unchanged checkpoint.
   - B. Record the sampled trajectories and verdicts, then run a policy update against that checkpoint.
   - C. Increase the number of sampled patches while keeping selection as the only operation.
   - D. Run the same acceptance suite twice on the selected patch before returning it.

2. A new policy produces fewer genuine repairs than before, while an independently audited verifier retains the same nonzero false-acceptance rate and the same true-acceptance rate. Explain how the composition of positive rewards changes and what evidence an engineer should collect before using those rewards for training.

3. A team compares independent continuation sets with binary pass outcomes. Before a tool call, 4 of 25 continuations pass; after it, 16 of 25 pass. Use the conservative standard-error bound of 0.5/√n for each mean and twice the combined standard error as a resolution threshold. Does the observed difference clear that threshold?

4. A repair token has a negative group coefficient. During an optimizer step its current-to-behavior probability ratio falls below the lower clipping bound. The team wants to interpret the clipped reward surrogate. Which decision is justified?
   - A. Treat further decreases in that token’s ratio as providing increasing clipped reward incentive.
   - B. Treat the entire checkpoint update as bounded by the token’s lower clipping threshold.
   - C. Treat further decreases in that token’s ratio as providing no additional clipped reward incentive.
   - D. Treat the reference-to-current ratio as the ratio that sets the clipping threshold.

5. A team samples four attempts per task. Attempts on each task have a 20% pass probability, but they share a flaky service, so their outcomes may be correlated. The independent model predicts contrast in about 58.9% of groups; the team observes contrast in only 35%. Explain what the discrepancy means and what the team should check before changing group size.

6. A collector records a policy's sampled tool call, the tool's rejection message, and a subsequent policy response. The final transcript is complete, but the original input token IDs for the first call were not saved. What should the training pipeline do with the first call and the rejection message?
   - A. Score the first call against the final transcript and treat the rejection as policy context. The transcript preserves the visible text of the exchange, so the update can proceed without losing the batch's rollout count or halting the collection schedule.
   - B. Exclude both the first call and the rejection from the training batch because the tool rejected the sampled syntax, and rejected output cannot carry a useful learning signal for the policy under any outcome weighting.
   - C. Score the first call and the rejection together as policy actions using the final transcript, since both appear inside the episode and the group coefficient applies uniformly to every token position the episode contains.
   - D. Exclude the first call from a token-level update that requires its original conditioning state, and count the missing record. Treat the rejection as environment-supplied context for the subsequent response, not as a policy action.

7. A protected assessor runs the same patch three times and accepts only if all runs pass. A known-invalid patch passes each run with probability 0.3, but a shared fixture fault makes its three outcomes perfectly correlated: on a given assessment all three pass or all three fail. Explain why cubing 0.3 is inappropriate and what the operator should investigate.

8. A team compares two repair checkpoints on the same failed-task set. Checkpoint B has higher next-token entropy and more varied wording, but issues the same sequence of tool calls as checkpoint A and has the same verified completion rate. What should the team do next?
   - A. Inspect and diversify the repeated tool strategy on the failed tasks, then measure verified outcomes.
   - B. Select checkpoint B because its higher token entropy establishes better repair exploration.
   - C. Reduce the execution budget because varied wording proves the tool sequence is wasteful.
   - D. Select checkpoint A because equal completion proves token diversity cannot affect future repairs.

9. A rollout service samples every trajectory from a recorded checkpoint. Verification is moved behind a shared queue, and a burst causes several otherwise complete groups to wait while the learner takes more optimizer steps. Explain what must be checked when those groups reach admission and what measurements would reveal whether the queue is changing the training population.

10. A candidate repair policy passes the internal collection checks. On the same held-out fixtures and budgets, its pass@1 exceeds the base policy's, while large-k pass@k is similar. Production serves one attempt per request, and its predetermined pass@1 threshold is met, but per-fixture coverage differences have not been analyzed. What is the best decision?
    - A. Promote solely on internal collection checks and describe the gain as expanded reach.
    - B. Assess the remaining release criteria and describe the supported gain as one-shot reliability.
    - C. Reject solely because large-k pass@k is similar and describe the gain as training noise.
    - D. Promote solely on pass@1 and claim the candidate solves new fixture types.

## Answer key

1. B. More samples can improve selection for the current request, but selection alone does not change the checkpoint. A policy update needs the sampled actions and their outcomes.

2. The false share of positive rewards rises as genuine repairs become rarer: false accepts arise from a larger failure population while true accepts arise from a smaller success population. Sample rollouts from the new policy and independently assess both verifier accepts and rejects to estimate the current reference pass rate and verifier error rates. Investigate false accepts for coverage gaps and scorer compromise before relying on the rewards.

3. The pass rates are 4/25 = 0.16 and 16/25 = 0.64, so the difference is 0.48. Each mean has a standard error bound of 0.5/√25 = 0.10. The independent difference has a bound of √(0.10² + 0.10²) ≈ 0.141, giving a two-standard-error threshold of about 0.283. The 0.48 difference clears this illustrative threshold; it applies to these states and assessment conditions.

4. C. For a negative coefficient, the minimum of the raw and clipped terms selects the clipped term below the lower bound, so the reward incentive saturates in that direction. The strongest competitor assumes the negative coefficient continues to reward a falling ratio, but the minimum prevents that once the ratio is below the band.

5. The independent model is a prediction, not a guarantee: shared service failures can make attempts fail together and reduce contrast. The team should check service incidents and compare contrast within comparable tasks and difficulty bands, then measure actual rollout or token cost per informative group. Increasing group size based only on the independent prediction could buy less contrast than expected.

6. D. Scoring against the final transcript is the strongest alternative because it appears to preserve the text, but it may not reproduce the original input tokens or conditioning state. The rejection remains useful context for the later response, while the malformed call was a policy action whose exact scoring record is missing.

7. The outcomes are not independent. Because all three pass whenever the first passes, the acceptance probability is 0.3, not 0.3³. Repetition has not reduced this shared failure mode. The operator should investigate the common fixture fault and test whether assessment runs can be made independent, while checking coverage against known-invalid patches.

8. A. Higher token entropy is the strongest competing signal, but varied wording can map to the same tool decisions. The unchanged calls and completion rate do not establish improved exploration of repair strategies; inspect those decisions and test changes against verified outcomes.

9. Compare each trajectory's recorded behavior checkpoint with the learner checkpoint at admission and apply the declared version-lag gate. Queue time contributes to that lag, so a group that was fresh at rollout completion may now be stale. Record queue delay, admission lag, and exclusion reasons, then compare exclusions by task, outcome, duration, and behavior version. A disproportionate exclusion pattern indicates selection in the admitted data; increase or reshape verification capacity or revise the collection protocol, then measure again.

10. B. The candidate meets the stated one-shot threshold, but the other predetermined release criteria still need review. The strongest competing choice promotes on pass@1 alone and claims new reach; similar aggregate large-k coverage does not establish which fixtures each policy can solve.
