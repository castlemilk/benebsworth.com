# Introduction self-test

1. A repair agent emits a valid patch, an authorized tool applies it, and its local diagnostic tests pass. The independent evaluator has not run. What should the operator record?
   - A. An accepted repair, because the patch was applied to the working copy and its local diagnostic tests passed.
   - B. An applied candidate with passing local diagnostics, pending independent evaluation.
   - C. An unapplied proposal, because a patch only counts as applied once independent evaluation has run.
   - D. A rejected repair, because the absence of the evaluator’s pass report already settles the outcome.

2. A repair runtime gives a model a tool description that permits requests to edit a working copy. The model returns an edit request, but the runtime rejects it because the target file is outside the allowed directory. Explain whether the file changes and what evidence an operator should inspect.

3. A support agent is allowed 20 tool calls. It can read customer records but its credentials cannot update them. An operator proposes giving it update permission while keeping the call limit at 20. Which safeguard should the operator add for the newly permitted effect?
   - A. Increase the tool-call limit instead, giving the agent more turns to inspect records before writing.
   - B. Keep the read-only grant and treat the agent’s own update summary as sufficient evidence of the write.
   - C. Require an explicit grant and a checked update procedure for customer-record writes.
   - D. Remove the intermediate checkpoints, since the unchanged call limit already bounds what the agent can do.

4. A repair agent can edit only an isolated checkout. Its candidate passes a build and a protected sequential test. The required concurrency regression was not run because the time budget expired. The agent reports that the race is fixed. Explain the proper disposition and the evidence chain behind it.

5. A repair runtime starts a test on revision C. While it runs, an authorized edit creates revision D. The test for C later passes, and the model says D is complete. The contract requires that test to pass on the submitted revision. What should the runtime do?
   - A. Accept revision D, because the most recently completed required test passed its checks.
   - B. Accept revision D, because the model inspected the outcome and reported the repair complete.
   - C. Reject revision D, because any test that was still running during the edit is invalid evidence.
   - D. Run the required test on revision D before deciding whether to accept it.

6. A team divides a 40-turn repair into four ten-turn segments. Each turn is independently correct with probability 0.99. After each segment, a check detects every error in that segment and restores the correct state before the next segment, but the team allows no retry of a failed segment. An error-free segment advances; a detected error ends the attempt. Explain whether the probability of completing the attempt is the probability of one error-free ten-turn segment.

7. A harness makes five calls. Its initial contract is 4,000 tokens, and it appends 1,000 net tokens after each call. It has no cache. Which action best estimates submitted input for the run?
   - A. Sum the five prompt sizes: 4,000 + 5,000 + 6,000 + 7,000 + 8,000 = 30,000 tokens.
   - B. Use the final prompt size alone, since earlier prompts are contained in it: 8,000 tokens.
   - C. Count the contract once and each appended block once, the distinct content: 8,000 tokens.
   - D. Multiply the final prompt size by the number of calls as an upper bound: 40,000 tokens.

8. A repair attempt costs \$3.00 in tokens and \$2.00 in tests and review. Its acceptance probability is 25 percent. One option halves the token price without changing acceptance; another raises acceptance to 40 percent without changing attempt cost. Under these assumptions, which option has the lower expected cost per accepted repair?

9. A fixed diagnostic workflow and a bounded model-directed loop run under the same permissions and independent acceptance checks. The fixed workflow averages \$8 per attempt and accepts 50 percent of attempts. The loop averages \$12 per attempt and accepts 60 percent. Which design has lower spend per accepted repair, and what observation in failed loop runs would help explain its added spend?

10. A repair agent reports success after editing a connection-pool mutex. The runtime saved the edited revision, but crashed before running the required concurrency test. The build result is attached to that revision. What should the platform do before labeling the trajectory a successful training example?
    - A. Label the trajectory successful, because the saved revision already carries a passing build result.
    - B. Run the required concurrency test against the saved revision before applying the acceptance contract.
    - C. Label the trajectory successful, because the agent inspected its edit and reported the mutex repair worked.
    - D. Discard the saved revision and record the earlier unedited workspace as the successful candidate instead.

## Answer key

1. B. Passing local diagnostics is useful evidence, but the evaluator has not yet checked the candidate at the stated acceptance boundary.

2. The file does not change as a result of that request: the model proposed an operation, but the runtime denied it and did not dispatch the edit tool. The operator should inspect the recorded request and authorization decision, then check the working copy if its state must be confirmed. A permitted target or a separately authorized policy change would be needed before an edit could execute.

3. C. The new risk is modification of customer records, so the runtime needs a controlled write grant and procedure. Keeping read-only permissions while trusting a summary fails because the proposed update requires actual write authority, and a summary cannot enforce or verify that authority.

4. Stop the run unresolved and do not accept the candidate. The workspace boundary establishes where the edit could land, while the build and sequential test provide evidence only for the behavior they exercised. The concurrency requirement lacks its required evidence, and the agent’s report cannot supply it. Record the candidate revision, applied diff, completed test results, missing regression, and budget stop so a reviewer can run the remaining check or continue the repair.

5. D. The pass for C is the strongest competing evidence, but it describes C rather than the candidate D. The contract requires a result from testing D itself.

6. It is not. All four segments must be error-free because a detected error ends the attempt and no retry is allowed. Their probabilities multiply: (0.99¹⁰)⁴ = 0.99⁴⁰, about 66.9%. Restoration prevents a detected error from contaminating later work, but it does not rescue an attempt that the stated policy ends.

7. A. The closest competing approach counts each distinct block once, but earlier blocks are resubmitted on later calls. Multiplying the final size by five instead treats additions as if they were present from the first call.

8. Baseline attempt cost is \$5.00, so the baseline ratio is \$5.00/0.25 = \$20.00 per accepted repair. Half-price tokens reduce attempt cost to \$1.50 + \$2.00 = \$3.50, giving \$3.50/0.25 = \$14.00 per accepted repair. Raising acceptance gives \$5.00/0.40 = \$12.50 per accepted repair. Choose the acceptance improvement: it saves \$1.50 more per accepted repair under the stated assumptions.

9. The fixed workflow averages \$8 ÷ 0.50 = \$16 per accepted repair; the loop averages \$12 ÷ 0.60 = \$20. The fixed workflow is cheaper on these measurements. Inspect loop traces for repeated tool calls or patches that produce no fresh evidence: those calls add spend without necessarily improving acceptance. Also check whether timeouts or stale revisions account for failures before changing the retry policy.

10. B. The passing build is the strongest competing evidence, but it does not satisfy the stated concurrency-test requirement. The test must be run against the saved candidate and evaluated before the trajectory receives a success label.
