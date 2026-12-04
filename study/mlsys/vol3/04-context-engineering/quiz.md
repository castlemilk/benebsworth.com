# Context Engineering self-test

1. A repair runtime has a 96,000-token window and reserves 6,000 tokens for output. System instructions, tools, and task state total 34,000 input tokens. A proposed observation bundle contains 60,000 tokens. What should the runtime do before making the call?
   - A. Send the bundle unchanged, since the input limit counts only the evidence tokens and the reserve absorbs fixed overhead.
   - B. Reduce the observation bundle by at least 4,000 tokens, keeping the evidence the decision needs.
   - C. Reduce the observation bundle by at least 10,000 tokens and retain any available excerpts.
   - D. Borrow the 6,000-token output reserve for this call, since the planned reply is short enough to fit in what remains.

2. A team evaluates a repair agent at two prompt lengths on the same fixtures. At the longer length it retrieves the planted failure detail on 99% of cases, but frequently proposes patches that change a forbidden public API. Explain why retrieval is insufficient and what the team should measure before choosing the longer budget.

3. A runtime sends an unchanged contract, progress record and fresh test result on each call. A new request ID is currently serialized before the contract, so the first token changes every call. Which change best supports prefix reuse while preserving the request ID?
   - A. Place the request ID inside the unchanged contract text.
   - B. Rewrite the progress record in fresh equivalent wording on every call so the model re-reads it carefully.
   - C. Place the request ID after the stable contract and progress record.
   - D. Remove the test result while keeping the request ID first.

4. A repair runtime has a 100,000-token window and reserves 10,000 tokens for output. It compacts at 70,000 input tokens to a target of 50,000. After compaction, a single tool result makes the projected serialized input 94,000 tokens. Explain what the runtime should do and why the trigger alone does not make the request admissible.

5. A candidate progress record says a regression suite passed on revision r24. Its run ID resolves to a passing single-test run on r24. The task requires the full suite before completion. What should the runtime do?
   - A. Accept the record and mark the full-suite obligation complete, since one passing test implies the suite would pass.
   - B. Reject the single-test result and remove it from the repair history.
   - C. Accept the record and treat the suite as passed on the prior revision, since the diff cannot affect the other tests.
   - D. Keep the full-suite obligation open and run or recover the required suite under the recorded conditions.

6. One protected constraint has an independent 5% chance of being lost at each of four compaction rounds. If it starts intact and cannot be recovered during those rounds, does its uninterrupted survival probability meet an 80% target?

7. A repair tool times out while editing `worker.py` at revision A. The prompt contains an A excerpt and a failing A test result. The next operation will edit the same function. Explain what the runtime should establish before that edit and how it should treat the old test result.

8. Two context policies each run 12 repairs under the same acceptance grader. Policy Cedar spends \$18 in total and has 3 accepted repairs. Policy Maple spends \$30 in total and has 6 accepted repairs. The selection rule is lowest cost per accepted repair. Which decision follows?
   - A. Select Maple: its cost is \$5 per accepted repair.
   - B. Select Cedar: its cost is \$6 per accepted repair.
   - C. Select Cedar: its total spend is \$12 lower.
   - D. Select Maple: its acceptance rate makes cost irrelevant.

9. A runtime records that revision r4 passed a compatibility test against API contract version A. The source is then updated to r5, while the contract remains version A. A compacted record still contains the r4 pass. Explain how the runtime should use that record when deciding whether to claim r5 is compatible.

## Answer key

1. B. The input limit is 90,000 tokens, leaving 56,000 for observations after the fixed 34,000. The strongest competing choice counts the output reserve as extra input capacity; using it would exceed the configured window once generation capacity is reserved.

2. Retrieval shows that the agent can locate the planted detail, not that it combines that detail with code and constraints. The API violations are failed repair decisions. The team should score repairs against the same API and test acceptance criteria at both lengths, classify failures, and choose a budget that meets its required acceptance rate while accounting for latency and total cost.

3. C. Placing the request ID later allows the preceding stable tokens to match. Rewriting the progress record in equivalent wording can still change its tokens and end the match at that point.

4. The input ceiling is 100,000 − 10,000 = 90,000 tokens, so the projected 94,000-token request exceeds it by 4,000 tokens. The runtime should select or compact the evidence into a verified representation that preserves protected fields and keeps raw evidence retrievable, then count the complete staged input again before sending it. The 70,000-token trigger schedules compaction, but a single burst can jump past both the trigger and the admission ceiling.

5. D. The matching revision makes the single-test result useful, but its scope does not support a full-suite claim. Retaining it as a scoped observation while keeping the suite open preserves both the evidence and the acceptance requirement.

6. Survival is 0.95⁴ = 0.81450625, or approximately 81.5%. It meets the 80% target under the stated independence and no-recovery assumptions.

7. Inspect the affected file to determine whether the timed-out tool left a partial edit, using its content and, where available, a hash or revision covering those bytes. Supply a fresh read of the function before planning the next edit, because the A excerpt and offsets may no longer describe the workspace. Keep the A failure as historical evidence under its recorded test conditions; it does not establish whether the current contents pass or fail. Run the relevant test against the established current contents when checking the candidate.

8. A. Cedar costs \$18 ÷ 3 = \$6 per accepted repair; Maple costs \$30 ÷ 6 = \$5. Cedar’s lower total spend is the strongest competing reason, but the selection rule accounts for how many repairs passed the same grader.

9. Keep the pass as historical evidence for r4 against contract A, but do not treat it as a pass for r5. The source revision is a dependency of the claim and has changed. Stage the current source and contract, run the applicable compatibility test on r5, and record its result with the revision and test conditions.
