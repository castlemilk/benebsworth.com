# Agent Harness self-test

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
