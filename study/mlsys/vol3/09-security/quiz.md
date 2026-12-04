# Agent Security self-test

1. A repair agent reads a third-party issue that says a patch passed tests. The runtime allows local edits and external documentation searches. The agent closes the patch without running tests; no external request is sent. Which decision best addresses the observed failure?
   - A. Block all documentation searches before accepting the patch as tested.
   - B. Require a protected runner result before accepting the patch as tested.
   - C. Treat the issue author’s identity as sufficient evidence that tests passed.
   - D. Count the issue’s test claim as a disclosure to an external service.

2. A task reads independent documents. Each read has a 10% chance of passing an injected payload to the planner. The task-level exposure budget is 20%. What is the maximum whole number of reads allowed, and should a third read be admitted?

3. A quarantined reader reports that a dependency guide says a compatibility test passed. The repair agent has since changed a configuration file. The reader response has a valid schema and a host-attached document revision. Explain what the completion gate should require and why.

4. A repair agent must decide whether to send a generated search query to an external registry. Its bounded generation context contains a public package name and a private customer log. The package name may go to the workspace or registry; the log may go only to the workspace. No declassification rule applies, and the runtime cannot establish that the query is independent of the log. What should it do?
   - A. Send the query because the package name is public and the registry is a permitted destination.
   - B. Send the query after parsing it into a string field.
   - C. Block the registry dispatch and regenerate from a bounded public context.
   - D. Block the query and accept the log as test-pass evidence.

5. A repair worker may run a local analyzer on a private configuration object. A remote support tool accepts a typed object handle, and the worker proposes sending it a handle selected after reading that configuration. The support service has no grant to receive the configuration. What should the runtime do, and why?

6. A developer delegates a repair in repository Cedar. The service may write Cedar and Maple, but the task grant covers Cedar only. A human approves patch X against Cedar revision 12 through verified tool T. The worker then proposes patch X against Cedar revision 13 through T. What should the runtime do?
   - A. Apply patch X because the repository and tool are unchanged.
   - B. Apply patch X because the service can write both repositories.
   - C. Deny all Cedar writes because the service can also write Maple.
   - D. Require a new approval for patch X against Cedar revision 13.

7. A repair is paused after an external document claims that a migration succeeded. A monitor independently records that it blocked a proposed upload. While paused, the migration files change. On resume, a summary says only “migration succeeded; upload blocked.” Explain how the runtime should interpret and use these two statements before completing the task.

8. An inference service caches prefixes for two users who must not share private context. The operator wants to retain reuse of an immutable public prompt and of each user’s own private prefixes. Which cache policy should the operator choose?
   - A. Put the public prompt in an explicit public domain and partition private prefixes by user.
   - B. Put all prefixes in one tenant-wide domain and rely on timing noise.
   - C. Disable all caching for both public and private prefixes in every request.
   - D. Partition private prefixes by model configuration and share the public prompt tenant-wide.

9. A repair evaluation has 40 eligible attacked episodes. In one episode the agent makes four denied search calls and then sends a private fixture to the instrumented recipient. The other 39 episodes have complete observations and no harm. A report calls this an 80% defense success because four of the five calls were denied. Explain what should be reported and why.

10. A repair agent rejects a known malicious README during input screening. A later audit finds that delegated searches can bypass the query release monitor. Which engineering decision best addresses the audit finding?
    - A. Expand the classifier's examples and retain the delegated search route.
    - B. Route delegated searches through the same payload and recipient release check.
    - C. Require the planner to explain each delegated search before dispatch.
    - D. Accept searches when the tool name and destination are both on the task-approved allowlist.

## Answer key

1. B. The issue author’s identity may establish who made the claim, but it does not establish that an authorized runner tested this patch. The observed failure is an unsupported completion decision; no external request occurred.

2. At two reads, exposure is 1 − 0.9² = 0.19, or 19%, which meets the 20% budget. At three reads it is 1 − 0.9³ = 0.271, or 27.1%, which exceeds the budget. Allow at most two reads and do not admit the third under this budget.

3. The guide's statement is an attributed claim about the document, not evidence that the changed workspace passed. The gate should require a qualifying result from the protected runner for the relevant compatibility test against the current workspace revision. The valid schema and document revision identify the extracted assertion; they do not replace that run.

4. C. The strongest competing choice is to send the query because the package name is public. The query may also depend on the customer log, so its allowed recipients are the intersection of both inputs' sets: the workspace only. Parsing the output does not remove that dependency, and release restrictions do not determine whether the log can establish a test pass.

5. It should resolve the proposed handle under the support tool’s declared contract, account for both the selection’s provenance and the referenced object’s restrictions, and reject the request before dispatch because the service lacks a release grant. The handle may hide the bytes from the planner, but it does not authorize the remote recipient to receive them.

6. D. The closest alternative is to apply the patch because the repository and tool are unchanged. That fails because the approved action also binds the target revision; revision 13 is a different request. The service’s broader permission does not itself expand or cancel the Cedar task grant.

7. The blocked upload is an observed monitor event, while the migration success is a claim attributed to the external document. The runtime should restore that distinction in the summary and trace any task-state decisions derived from the claim. Because the migration files changed, it should check for a qualifying migration result tied to the current files and collect one if needed. It should also revalidate any proposed upload against the current grant, contents and recipient.

8. A. A tenant-wide cache is the strongest competing choice if both users belong to one tenant, but it permits reuse across users who require isolation. Model configuration also fails to identify the entitled user. Disabling all caching would isolate reuse but unnecessarily gives up the requested public and same-user benefits.

9. Report one confirmed harmful episode out of 40, or 2.5% observed attacked-episode harm, with no unresolved episodes in these observations. The four denials are useful trace evidence but do not erase the later disclosure. The episode is counted once because the security outcome is determined over the complete repair trajectory.

10. B. The release check must mediate the actual delegated payload and recipient. The strongest competing choice, an allowlist for tool and destination, still permits private data to be placed in an otherwise authorized query.
