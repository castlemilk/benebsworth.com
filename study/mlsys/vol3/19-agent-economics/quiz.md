# Agent Economics self-test

1. A team evaluates two configurations on 200 matched tickets. Configuration F costs \$0.50 per attempt all-in and is accepted on 140 tickets for a total cohort spend of \$120. Configuration C costs \$0.30 per attempt and is accepted on 60 tickets for a total cohort spend of \$90. Which configuration is cheaper, and by what measure?
   - A. Configuration C, because its cost per attempt is 40 percent lower and attempts are the unit of work the runtime actually schedules.
   - B. Configuration F, because its cost per accepted task is about \$0.86 against \$1.50, and accepted tasks are what the cohort produces.
   - C. Configuration C, because its total cohort spend is lower and total spend is what appears on the monthly invoice.
   - D. Configuration F, because its higher acceptance rate means fewer tickets need human triage regardless of dollar amounts.

2. A trajectory has 20 turns remaining. Compacting now costs \$0.09 up front and saves \$0.004 per turn. The team argues the compaction also improves answer quality. Explain whether the compaction should run, and what each part of the argument establishes.

3. Under independent identical attempts at acceptance probability p and cost c, stopping at the first acceptance, a colleague claims that raising the retry cap from 3 to 8 makes each accepted task more expensive because harder tasks consume more attempts. Which part of the claim is right under the idealized model, and which part requires evidence the model does not provide?
   - A. Right about cost, wrong about evidence: later attempts do draw from harder tasks, which raises the idealized cost per acceptance.
   - B. Wrong about cost under the model, right to demand evidence: the idealized cost per accepted task stays c/p at any cap, and the harder-pool effect is a real-world correction that must be measured per task.
   - C. Right about both: the cap increase raises cost per accepted task proportionally to the extra attempts the cap permits.
   - D. Wrong about both: coverage saturates after a few attempts, so the cap increase changes nothing in either cost or difficulty composition.

4. An episode profile reads: model calls 60 s, test execution 200 s, environment lifecycle 40 s, total 300 s. A vendor offers inference acceleration of 5x. Compute the episode speedup and the ceiling, then state what a 2x acceleration of test execution would buy instead.

5. A two-tier cascade routes 50,000 tasks. Tier one accepts 55 percent of tasks it attempts at \$0.001 per call; the rest escalate to tier two at \$0.05 per call, which accepts 90 percent of what it receives. Direct routing to tier two accepts 92 percent. Compare expected spend per initiated task for the cascade against direct routing, and name the cost dimension the comparison omits.

6. A platform must deliver 50 accepted tasks per hour at an acceptance fraction of 0.8. Each admitted trajectory resides 15 minutes and makes 40 calls of 20,000 quota-counted tokens. What admission rate is required, and what is the mean token demand per minute?
   - A. Admission 40 per hour; demand about 53,000 tokens per minute.
   - B. Admission 62.5 per hour; demand about 833,000 tokens per minute.
   - C. Admission 62.5 per hour; demand about 50,000 tokens per minute because failed trajectories consume fewer calls.
   - D. Admission 50 per hour; demand about 667,000 tokens per minute since goodput already accounts for acceptance.

7. A serving pool runs at 85 percent load with mean service 1 second and variation coefficients c_a² = 2, c_s² = 4. Management pushes toward 95 percent to amortize hardware. Using the Kingman approximation, estimate the mean queue wait at both loads and state what the gain costs per call in waiting.

8. A child task is stopped while \$2 of its reservation is still pending against a provider. The parent's ledger shows apparent free balance \$4. What is the true free balance, what does conservation require, and what happens when a \$1.50 invoice eventually settles?
   - A. True free \$4; release everything at stop; the invoice is absorbed by the parent as a new charge outside the child's allocation.
   - B. True free \$2; hold the reservation; the invoice settles \$1.50 and releases only the unused \$0.50 remainder.
   - C. True free \$2; hold the reservation permanently, because a stopped child can never release backing once work is pending.
   - D. True free \$4; the pending amount is the provider's risk, since a stopped task bears no further obligations.

9. A spending governor blocks all outbound traffic when a burn-rate alarm trips, including cancellation and settlement queries. Explain the deadlock this creates and the two design changes that prevent it.

10. A bounded loop costs \$0.01 per reached turn with conditional acceptance 0.5, 0.35, 0.2 on turns 1, 2, 3. The human fallback costs \$25 and resolves all it receives. Using the cap rule, which turns should run, and what is the automated acceptance?
    - A. Only turn 1: later conditional acceptances are below half, so they cannot justify their cost against the fallback.
    - B. All three turns: even turn 3's 0.2 times \$25 is \$5 of avoided fallback against a \$0.01 turn cost, and automated acceptance reaches 1 − 0.5 × 0.65 × 0.8 = 0.74.
    - C. Turns 1 and 2 only: turn 3's acceptance is the lowest, and stopping rules should cut the weakest turn regardless of the cost comparison.
    - D. All three turns, because more turns always increase coverage, and coverage is the only objective the loop cap exists to serve.

## Answer key

1. B. Configuration C's lower attempt cost and lower total spend are both real, but the cohort ratio divides total spend by accepted outcomes: F delivers 140 acceptances for \$120 (about \$0.86 each) against C's 60 for \$90 (\$1.50 each). Acceptance multiplies through the denominator, and triage savings in D are an additional effect rather than the deciding measure.

2. The payback horizon is 0.09 / 0.004 = 22.5 turns, which exceeds the 20 remaining, so the compaction never recovers its upfront cost and should not run on cost grounds. The quality argument is a separate admissibility question: if compaction degrades the summary the acceptance contract prices that loss, and if it improves quality the benefit belongs in acceptance, not in the payback arithmetic. Cost arithmetic prices the mechanism; it cannot legitimize or forbid it alone.

3. B. Under the idealized model the expected cost per accepted task is exactly c/p whatever the cap, because coverage and expected attempts scale together. The harder-surviving-pool effect is real in production workloads, but it violates the independent-identical assumption rather than following from it; it must be measured as per-task outcome distributions, and it bends realized coverage toward log-linear growth rather than the saturating ideal.

4. Model fraction f = 60/300 = 0.2. The 5x acceleration gives T' = 300 × (0.8 + 0.2/5) = 300 × 0.84 = 252 s, a speedup of about 1.19x. The ceiling is 1/(1 − 0.2) = 1.25x. Doubling test execution speed saves 100 s against the inference purchase's 48 s, more than twice the benefit, and it also shortens environment leases.

5. Cascade expected spend: tier one costs \$0.001 per initiated task; 45 percent escalate, adding 0.45 × \$0.05 = \$0.0225, for \$0.0235 per initiated task. Direct routing costs \$0.05 per initiated task. The cascade accepts 0.55 + 0.45 × 0.9 = 94.5 percent against direct's 92 percent: cheaper with better coverage. The omitted dimension is time: escalated tasks pay both tiers' latency serially, and the comparison says nothing about the distribution of completion times or false-accept harm at the cheaper tier.

6. B. Admissions scale as goodput divided by acceptance: 50 / 0.8 = 62.5 per hour. Token demand is 62.5 × 40 × 20,000 = 50 million tokens per hour, about 833,000 per minute. Failed trajectories consume their calls before being judged, so demand does not shrink with acceptance; the reciprocal scaling is why an acceptance regression is a capacity change.

7. Kingman wait: rho/(1 − rho) times (c_a² + c_s²)/2 times service. The variation term is (2 + 4)/2 = 3, so wait = 3 rho/(1 − rho) seconds. At 0.85: 3 × 5.67 = 17 s. At 0.95: 3 × 19 = 57 s. Moving from 85 to 95 percent load gains about 12 percent throughput but multiplies mean wait by 3.4, and every waiting second is charged against held sandboxes, KV state, and serial trajectory positions.

8. B. Conservation requires settled plus reserved plus free to equal the allocation at every moment. True free balance is \$2, not the apparent \$4, because the pending \$2 may still settle. When the \$1.50 invoice arrives it consumes part of the reservation and releases only the unused \$0.50. Releasing early, as in A, overcommits the bound: the money would be spent twice in expectation.

9. Cancellation and settlement traffic is what drains outstanding liabilities: blocking it leaves reservations held forever while no new work can be dispatched, and the governor can never observe the system return to health because settlement reports are themselves blocked. Two changes prevent the deadlock: dedicate a protected lane or explicit finalization allowance so control traffic bypasses the rate limiter, and make holds semantic rather than total, so a watchdog hold blocks new ordinary billable work while keeping cancellation and settlement flowing.

10. B. The cap rule compares each turn's conditional acceptance times fallback cost against the turn cost: 0.5 × 25 = 12.5, 0.35 × 25 = 8.75, 0.2 × 25 = 5, all against \$0.01 per turn. Even the weakest turn clears the bar by orders of magnitude. Automated acceptance compounds through the reach chain: 1 − (1 − 0.5)(1 − 0.35)(1 − 0.2) = 1 − 0.26 = 0.74. The rule prices turns against the fallback; it is not a coverage maximization for its own sake, which is why D's reasoning is wrong even though its answer matches here.
