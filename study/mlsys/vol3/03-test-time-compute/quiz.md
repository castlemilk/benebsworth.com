# Test-Time Compute self-test

1. A diagnostic probe is already prepared. Its execution takes 75 ms, and collecting the required trace takes another 225 ms. A speculative analysis takes 9 s. Assuming neither route has other costs and the probe separates the hypotheses, how many times longer is the analysis, and which route supplies the runtime observation?

2. A repair runtime has room for three simultaneous sandbox jobs. The code's lock rules are already known, but the team needs to observe which of three possible event orderings occurs in a running test before revising one patch. Each test takes 2 s and produces a distinct trace; a revision takes 5 s after all traces arrive. Which allocation should the runtime choose to obtain the observations with the shortest dependency path, assuming no queueing?
   - A. Run one longer reasoning call, then revise the patch without test traces.
   - B. Run the three tests concurrently, then revise the patch using their traces.
   - C. Run the three tests sequentially, then revise the patch using their traces.
   - D. Generate three independent patches concurrently, then select one without test traces.

3. A repair service samples four patches for each task and runs the same sealed test on every patch. Across 100 tasks, 70 pools contain at least one passing patch, but a ranker followed by the test returns a passing patch on only 45 tasks. The service can afford to test only the ranker's first choice in production. Explain what these results establish and what you would investigate before increasing the pool size.

4. A team independently labels patches returned by its current policy. Of 200 patches that received PASS, 30 are defective. A separate audit finds the verifier passes 30 of 1,000 invalid candidates. The team wants to estimate the defect risk of deploying a randomly chosen returned PASS. Which action should it take?
   - A. Use 30/1,000 as the estimated defect share for returned passing patches.
   - B. Use 170/200 as the estimated defect share for returned passing patches.
   - C. Use 30/200 as the estimated defect share for returned passing patches.
   - D. Use 30/1,200 as the estimated defect share for returned passing patches.

5. A runtime ranks 100 patches using a scorer whose errors are centered but strongly correlated because every patch triggers the same misleading feature. An engineer applies the independent-error formula and calls the predicted increase proof that the patches improved. Explain what is wrong and how to investigate.

6. A repair plan has a parser change and a separate documentation review. An integration test depends on the parser change and a fixed test fixture; the documentation review depends only on the unchanged public specification. A new trace refutes the parser diagnosis, but the fixture and specification remain unchanged. What should the runtime do?
   - A. Retain the parser branch and rerun only the documentation review against the unchanged specification, since the integration test already passed.
   - B. Replace both branches and reuse the integration test pass recorded for the earlier parser change, because the test itself is unchanged.
   - C. Retain both branches and treat the new trace as an irrelevant observation about the fixture rather than as evidence about the parser.
   - D. Replace the parser branch and rerun the dependent integration test against the replacement; retain the documentation review.

7. A repair search proposes four children from every retained node. A step check independently rejects 70% of children, and there is no width cap. An engineer says the expected frontier must shrink because the check rejects a majority. Explain whether that follows and what operational control is still needed.

8. A runtime has 30 seconds left and 1,200 output tokens unreserved. Two proposed calls each reserve 650 output tokens. Each takes at most 10 seconds to generate, followed by a required 5-second check; they could otherwise run concurrently. Which admission decision respects the stated token and time limits?
   - A. Admit at most one call now, reserving 650 tokens and 15 seconds for its path.
   - B. Admit both calls now, reserving 1,300 tokens and 15 seconds for their paths.
   - C. Admit both calls now, reserving 650 tokens and 30 seconds for their paths.
   - D. Admit neither call, because one complete path needs 30 seconds and neither may run.

9. A repair service must accept at least 70% of initiated tasks within its deadline. Under the same suite and load, policy A accepts 65% and spends \$0.052 per initiated task; policy B accepts 80% and spends \$0.120 per initiated task. An engineer proposes A because its spend per accepted repair is lower. Diagnose the proposal and explain what further evidence matters before deployment.

10. A team samples several patches per task. An independent review finds that a valid patch is usually present, but the automated selector often chooses a plausible invalid patch. Which next action best addresses the observed bottleneck?
    - A. Increase the number of sampled patches.
    - B. Improve and validate the candidate selector.
    - C. Extend every generation with more reasoning.
    - D. Reuse the current winner without checking it.

## Answer key

1. The probe and trace take 75 ms + 225 ms = 300 ms = 0.300 s. The analysis takes 9 s / 0.300 s = 30 times as long. Run the probe to obtain the runtime observation; the analysis alone predicts behavior but does not observe it.

2. B. Concurrent tests provide the required observations in 2 s, followed by a 5 s revision. Sequential tests provide the same traces but take 6 s before revision; concurrency is available and there is no queueing. Reasoning or parallel patch generation alone does not observe the event ordering.

3. The measured pool coverage is 70%, while the tested first-choice policy succeeds on 45%. On 25 tasks a passing patch was available but the policy did not return one, so selection is a substantial bottleneck under this test criterion. Inspect those missed pools and the ranker's ordering, then compare the cost and success of testing additional ranked candidates. More samples may increase availability, but they do not by themselves make the first choice pass; neither result establishes correctness beyond the sealed test.

4. C. The deployment decision is conditioned on a returned PASS, so the relevant observed defect share is 30/200, or 15%. The strongest competing choice, 30/1,000, is the false-acceptance rate among invalid candidates; it has a different denominator and does not measure the composition of returned passes.

5. Centered errors do not imply that a maximum is unbiased, and the independent-error formula does not directly apply to strongly correlated errors. A shared misleading feature may shift scores together without changing their order, while patch-specific errors or systematic bonuses can still affect the winner. Compare selected patches at different pool sizes using an independent regression check, and inspect high-scoring failures for the shared feature before attributing the score increase to repair quality.

6. D. The integration test depends on the invalidated parser branch even though its fixture is unchanged. The strongest competing choice rebuilds both branches, but also reuses a pass tied to the earlier parser change; that pass cannot certify its replacement. The independent documentation review retains its support.

7. It does not follow. Each parent retains 4 × (1 − 0.70) = 1.2 children on average, so expected width grows by a factor of 1.2 per level. A depth or width limit and resource reservations are still needed because the expectation is not a bound on an individual frontier.

8. A. One call fits both limits: 650 tokens is within 1,200 and its 15-second path is within 30 seconds. The strongest competing choice admits both because their paths can overlap, but concurrency does not eliminate their combined 1,300-token commitment.

9. A costs \$0.052 / 0.65 = \$0.080 per accepted repair, while B costs \$0.120 / 0.80 = \$0.150. A is cheaper on average but misses the 70% requirement, so choose B among these two if the measurements hold. Verify that the cohort includes timeouts and cancelled work, that checks finish under representative load, and that suite passes from B remain valid under an independent audit.

10. B. Increasing the sample count is the strongest competing choice, but the valid patch is usually already present. The evidence points to selection, so evaluate and improve the scorer or its checks before spending more on candidates.
