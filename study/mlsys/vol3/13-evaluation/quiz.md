# Agent Evaluation

1. On the terminal-task benchmark, why does the Claude Opus 4.6 spread from 58.0 to 79.8 percent matter for release evaluation?
   - A. It shows the model is unstable across prompts, so the release should average every row and attribute that pooled mean score to the model weights
   - B. It shows sampling noise dominates scaffold choice, so any convenient scaffold can stand in for the rest when confidence intervals are computed
   - C. It shows the measured unit is the whole configuration, since prompts, tools, control loop, and harness move acceptance far beyond standard error
   - D. It shows the benchmark is contaminated, so the correct response is to discard every scaffold comparison before planning a release

2. A trial passes its defect reproducer, but regression coverage and final accounting remain pending at the observation checkpoint. What is the trial status?
   - A. Pending, because no mandatory criterion has failed but acceptance requires every mandatory criterion to pass
   - B. Accepted, because the candidate-specific defect check is the only outcome criterion that directly concerns the patch bytes
   - C. Failed, because incomplete accounting is treated as a substantive violation of the resource criteria at the checkpoint
   - D. Unknown, because pending rows automatically become unknown whenever more than one required check is incomplete

3. A warm sandbox finishes a trial while an asynchronous remote job it started is still running. When can it return to the pool?
   - A. Immediately, provided the workspace directory has been discarded and the next lease receives a different filesystem view
   - B. After the base image is re-pinned, since a versioned fixture makes later network writes invisible to the next trial
   - C. After one clean health check, because the check proves the remote job can no longer affect shared evaluation state
   - D. Only after the background job terminates or its target resource is destroyed and every mutable resource is scrubbed

4. Why is importing candidate code into the grading interpreter unsafe even when hidden tests are mounted read-only?
   - A. The candidate can alter the artifact digest after capture, making the score cryptographically unbound even if every test outcome is otherwise correct
   - B. The candidate can inspect or monkey-patch the grading process, and read-only mounting prevents overwrite but not inspection or exfiltration
   - C. The hidden tests become visible to the base model weights, so the evaluation is contaminated before the next training run
   - D. The read-only mount slows test execution enough that timeout verdicts become indistinguishable from substantive task failures in the recorded evidence

5. Two independent judges each pass 90 percent of reports. What are their raw agreement and Cohen kappa?
   - A. 90 percent agreement and kappa 0.90, because their shared pass rate measures their agreement about case content
   - B. 82 percent agreement and kappa 0.82, because kappa equals observed agreement when both raters use two categories
   - C. 82 percent agreement and kappa 0, because chance agreement from the marginal rates is also 82 percent
   - D. 68 percent agreement and kappa 0, because the chance calculation uses the failure rate rather than the pass rate

6. A pilot has mean acceptance 0.6 and between-task variance 0.08. Past how many runs per task does the between-task term dominate?
   - A. Three runs per task, because within-task variance is 0.24 and the ratio to between-task variance is 3
   - B. One run per task, because independent tasks always dominate run noise at every positive sample size
   - C. Eight runs per task, because repeated execution noise compounds like eight independent task recurrences
   - D. Fifty runs per task, because the Wilson interval only becomes nonzero after fifty complete verdicts

7. A candidate has zero wrong changes in 50 independent replica tasks. What does the 95 percent Wilson interval support?
   - A. A zero violation rate, because no violations were observed in the trials and the empirical binomial variance at zero successes is exactly zero
   - B. A violation rate between minus 1.43 and 9.43 percent, with the negative endpoint truncated before interpretation
   - C. A decisive release claim, because fifty clean tasks exceed the minimum detectable threshold for safety evidence
   - D. An upper violation rate near 7.13 percent, so the clean record does not justify removing a costly control by itself

8. In the 150-pair comparison, candidate-only wins are 18 and baseline-only wins 12. Why is the candidate held despite the +4 point estimate?
   - A. The exact McNemar p value is below 0.05, which requires the release gate to reject superiority automatically
   - B. The interval from minus 3.2 to plus 11.1 crosses both zero and the minus 2 point noninferiority tolerance
   - C. The concordant pairs outnumber the discordant pairs, so paired analysis cannot be used for this comparison
   - D. The observed gain is below the 5.43 point leaderboard gap, and leaderboard spacing governs release gates

9. A support agent answers correctly on 90 percent of single runs and cannot retract an answer once read. What is pass^8?
   - A. About 90 percent, because each recurrence has the same acceptance probability as the first run
   - B. Effectively 100 percent, because pass-at-k asks whether at least one of the eight candidate runs succeeds before selection
   - C. About 43 percent, because all eight independent recurrences must pass and 0.9^8 compounds the single-run rate
   - D. About 66 percent, because halving the failure rate is already included in the support workload

10. Under sequential stopping with exact checking, generation cost c_g, checking cost c_v, and single-candidate pass rate p, what is cost per accepted task?
    - A. (c_g + c_v) / p, because failed candidates also pay generation and checking before the first pass appears
    - B. k(c_g + c_v) divided by availability q_k, because the sequential policy still generates and checks every candidate up to the cap
    - C. c_g / p plus c_v times k, because checking is performed only after all generation has finished
    - D. q_k divided by (c_g + c_v), because higher availability reduces the number of accepted tasks that must carry the checking bill

## Answer key

1. C. The same model changes by 21.8 points across scaffolds while the median standard error is near 2.7 points. The configuration around the model is part of the system under test.

2. A. The four-verdict rule keeps unfinished evidence pending or unknown rather than turning it into pass or fail. Acceptance requires all mandatory criteria to pass.

3. D. Reset covers processes, sockets, queues, mocks, files, credentials, and remote effects. A filesystem reset alone leaves asynchronous side effects free to contaminate the next trial.

4. B. Submitted code remains untrusted during grading. It can patch assertions or test hooks, inspect the parent process, read mounted secrets, and treat test output as an attack surface.

5. C. Chance agreement is 0.9 squared plus 0.1 squared, or 0.82. Since observed agreement equals chance agreement under independence, kappa is exactly zero.

6. A. Within-task variance is 0.6 times 0.4, or 0.24. Dividing by the between-task variance 0.08 gives 3; beyond that, fresh tasks carry the dominant uncertainty.

7. D. The Wald interval collapses at zero width. The Wilson upper limit for 0 of 50 is z squared over (50 + z squared), about 7.13 percent.

8. B. The paired interval includes zero and extends below the declared minus 2 point tolerance. It establishes neither superiority nor noninferiority, so the prespecified gate holds the candidate.

9. C. pass^8 is 0.9^8, about 43 percent. Near-certain pass@8 measures availability in a pool, not consistency across unchecked recurrences.

10. A. Sequential generation stops at the first pass, so the cap does not set the cost per accepted task in the idealized model. Improving generator yield is the lever.
