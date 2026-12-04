# Tool Calling self-test

1. A runtime receives three complete calls in one batch: read `config/a`, read `config/b`, and replace `config/a` using contents returned by the first read. The adapter confirms that the two reads have no shared mutable state. Which scheduling decision preserves the dependency?
   - A. Run all three calls concurrently and match their results by call ID, since the ID is issued before dispatch begins.
   - B. Run both reads concurrently, then construct and submit the replacement after the `config/a` result arrives.
   - C. Run the replacement first, then run both reads concurrently, because the runtime buffers output for the caller.
   - D. Run the two reads sequentially and submit the replacement without their results, matching how synchronous local reads behave.

2. An authorized agent reads a configuration file at revision `v8`. It prepares a replacement, but another authorized writer commits `v9` before the agent’s write. The tool checks `v8`, then performs an unconditional write as a separate step. Explain the race that remains and how the tool should prevent it.

3. A repair session may edit only workspace A. Two authenticated servers advertise `apply_patch`; one serves workspace A and the other serves workspace B. What should the host do when the model requests a patch to workspace B using the second server’s tool?
   - A. Allow the call because the selected server is authenticated.
   - B. Allow the call because the tool name matches the requested operation.
   - C. Reject the call because the task grant excludes workspace B.
   - D. Route the call to the first server because workspace A is authorized.

4. A deployment runtime sends one authorized restart with operation ID R. Its reply times out. The endpoint retains IDs for one hour, rejects changed arguments under an existing ID, and guarantees that concurrent or recovered requests with the same ID produce at most one restart. Five minutes later, the runtime still needs the result of that same intended restart. What should it do, and why?

5. An adapter reports that a test exited with status 0. Its observation contains the first and last 4 KiB of stdout; the notice says the intervening bytes were discarded during capture and no raw artifact exists. The visible tail refers to a failure detail that is absent. What should the engineer do to obtain evidence of that detail?
   - A. Read the missing range through an inspection handle for this run in the next call.
   - B. Accept status 0 as proof that the missing detail is immaterial in the next call.
   - C. Increase the model payload limit and resend the existing capture in the next call.
   - D. Run an authorized narrower test that can reproduce and capture the detail.

6. A shell runs a regression test through a formatter in a pipeline without pipefail. The test exits 1, the formatter exits 0, and the shell reports pipeline status 0. A report also says one test ran and failed. Explain what the reported status proves and what action should follow.

7. A background test finishes at 120 seconds. A model checks at 10, 20, and every subsequent 10-second mark before completion; each pending check reads 4,096 input tokens. How many input tokens are spent on pending checks, and what scheduling change would avoid those model checks?

8. A team compares two tool catalogs on the same 100 repair tasks, with identical models, workspaces and authority limits. Catalog A has one shell tool; catalog B has twelve structured tools. A has perfect tool-name selection but leaves more tasks unverified and produces more out-of-scope changes. Which decision best follows?
   - A. Prefer catalog B for these tasks if its verified completion and scope results meet the required limits, while also reviewing its recovery cost.
   - B. Prefer catalog A because selecting its only tool proves the calls were appropriate for each task, because selection overhead is charged once per session.
   - C. Prefer catalog A because fewer tool names guarantee lower total repair cost across the tasks, since descriptor tokens price every registered tool.
   - D. Prefer catalog B solely because twelve structured tools always outperform one shell tool, matching how the model weighs nearby tool names.

9. An agent observes a staging restart dialog and proposes a click. Immediately before dispatch, the adapter verifies the staging dialog, but the platform delivers mouse input to whichever window has focus and cannot bind the event to the verified dialog. Another operator can change focus concurrently. Explain the remaining failure and what the runtime should do if it cannot meet the required confidence.

10. A repair task grants an agent access only to repository Cedar. Its tool credential can read both Cedar and Maple. The agent produces a schema-valid request to read Maple because a retrieved issue mentions it. What should the runtime do before fetching contents?
    - A. Resolve Maple and allow the read because the credential can access it.
    - B. Resolve Maple and deny the read because the task grant excludes it.
    - C. Read Maple and redact any contents unrelated to the repair task.
    - D. Allow the read after checking that the request matches the tool schema.

## Answer key

1. B. Call IDs associate results with proposals; they do not supply the file contents before the read finishes. The independent reads can overlap, but the replacement depends on the first read’s result.

2. Even if the separate check observes `v8`, the other writer can commit `v9` between that check and the unconditional write. The agent’s write can then overwrite the intervening change. The tool should compare the expected revision and commit as one guarded operation. If the file is already at `v9` at that point, it must reject the stale replacement; the agent can then reread and recompute.

3. C. Authentication identifies the selected server but does not authorize the task to edit workspace B. Routing the same request to the first server would also fail to authorize the requested target.

4. It may retry with ID R and the same arguments within the retention window. The endpoint’s contract coordinates concurrent deliveries and recovery, so another transmission represents the same intended restart and produces at most one restart. A new ID would represent a separate operation and could cause an additional restart.

5. D. Increasing the payload limit cannot recover bytes discarded during capture. A narrower rerun may produce the needed evidence within the capture budget; its result must be evaluated as evidence from a new run.

6. The pipeline status reflects the successful final formatter, not the failed test. The report supplies evidence that the regression test ran and failed, so the engineer should investigate and repair that failure, then rerun the required check and verify its identity, revision, and result.

7. There are 11 pending checks, from 10 through 110 seconds. They consume 11 × 4,096 = 45,056 input tokens. Let the runtime poll or receive a completion event while inference is paused, then resume the model with the result; the control plane still handles the status traffic or event.

8. A. Perfect tool-name selection for catalog A does not establish that its commands completed repairs or respected scope. Catalog B has stronger observed outcomes in this comparison, but its recovery cost and required limits still matter; the result does not prove that twelve tools are universally best.

9. Focus can change after verification but before event delivery, so the click can reach a different dialog even though the check passed. The runtime should hold the action and use a stronger target-bound interface if available, or escalate to an authorized operator. A fresh screenshot alone narrows the race but cannot close it.

10. B. Credential reach only establishes what the tool can access; it does not authorize access for this task. Checking the schema confirms request shape, while redaction after fetching occurs too late to prevent the unauthorized read.
