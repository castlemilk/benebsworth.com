# Sandboxes self-test

1. A document-analysis worker can read a confidential local report and has no network route. It may attach arbitrary files to an approved ticketing service through a supervisor tool. The task asks only for a one-paragraph summary. Which decision best limits disclosure while preserving the task?
   - A. Allow arbitrary attachments because the worker has no direct network route to the ticketing service.
   - B. Allow a bounded text summary through the ticket tool and deny arbitrary report attachments.
   - C. Allow arbitrary attachments but mount the report read-only so the worker cannot alter it.
   - D. Deny access to the report while allowing unrestricted ticket attachments through the supervisor tool.

2. A generated Python analysis runs in a separate process under the supervisor's operating-system identity. Its environment is empty and it cannot create new network connections, but it inherits an already connected database socket. Explain whether it can still use that database connection and how you would change the launch.

3. A supervisor grants a repair worker read and write access to one repository directory for ten minutes. At the end of minute five, tests must run with read-only access. The worker still holds the original grant and an open writable file handle. Which action establishes the intended transition?
   - A. Issue the read-only test grant while retaining the original writable grant and the already open file handle.
   - B. Wait until the original writable grant expires while allowing the already open file handle to remain usable.
   - C. Withdraw the original write grant and invalidate the open handle or stop its holder, then issue the read-only test grant.
   - D. Remove write permission only from the new test grant and leave the original writable grant and its already open handle with the worker.

4. A service currently runs a bytecode parser with imports for a bounded input buffer and a bounded output buffer. A new version must execute an uploaded native Linux binary that starts subprocesses and accesses a virtual block device. Explain how you would determine whether the existing envelope remains suitable and what must be reviewed for a microVM candidate.

5. A serialized repair runs 12 commands in one leased envelope. Setup takes 90 ms once, and the commands together make 30,000 mediated operations that each add 3 µs. A fresh-per-command policy would pay the same setup for every command and the same mediation total. How much modeled overhead does each policy add, and which is lower?

6. Two tasks use separate private upper layers over the same approved read-only base. Task A edits a source file and then runs a compiler in a new process. Task B must continue to see the original file, and an external evaluator must retain control of its tests. Which design should the runtime use?
   - A. Attach A's compiler to a fresh upper layer, share B's upper layer, and keep evaluator tests outside both writable views.
   - B. Attach A's compiler to A's verified lease, let B read A's upper layer, and keep evaluator tests outside both writable views.
   - C. Attach A's compiler to A's verified lease, keep B's upper layer separate, and place evaluator tests in A's writable view.
   - D. Attach A's compiler to A's verified lease, keep B's upper layer separate, and keep evaluator tests outside candidate writes.

7. A sandbox may fetch a package from a public registry through a gateway. The gateway checks the registry hostname, then follows redirects without checking their destinations. A package URL redirects to an internal metadata service. Explain the failure and the gateway change needed to prevent it.

8. A pooled worker has been restored from a pinned clean snapshot. Its previous workspace is gone, but a check shows that the previous lease's broker token still works. What should the pool operator do before assigning another task?
   - A. Keep the worker out of standby, revoke the previous lease's broker token, and verify that it is rejected.
   - B. Assign the worker because restoring the pinned snapshot removed the previous workspace and tenant-visible files.
   - C. Assign the worker after giving the next task a different scratch directory and a fresh lease identity.
   - D. Keep the worker in standby while waiting for the previous broker token to expire on its own.

9. A pool receives ten tasks simultaneously. It has four clean standby workers and two free restore slots. Each restore takes 40 ms, queued tasks bind immediately when a restore completes, and no worker returns. An operator claims every task waits at most 40 ms because that is the restore time. Explain whether the claim holds and how to test it.

10. A repair worker passes its tests and exports the correct patch. In a subsequent lease, a harmless request using the expired first lease’s broker grant still succeeds. What should the operator do?
    - A. Accept the worker lifecycle and monitor future patch test failures for evidence of escape.
    - B. Reject the worker lifecycle and repair grant retirement before reassignment.
    - C. Accept the worker lifecycle and increase the standby reserve depth before more tasks arrive.
    - D. Reject the exported patch and rerun its tests with a longer timeout and clean scratch space.

## Answer key

1. B. The ticket tool is an output channel even without a worker network route. A read-only mount still permits the worker to read and attach the report, so it does not prevent disclosure. Denying the report would also prevent the requested analysis.

2. Yes. Separate virtual memory and an empty environment do not close an inherited file descriptor; the worker can use the connected socket with the authority that connection already holds. Close unrelated descriptors before execution, launch under a restricted identity, and pass only the input and output handles the analysis requires. Verify from the worker that the database socket is unavailable.

3. C. Issuing a narrower grant does not restrict the retained parent or an already-open handle. The strongest competing choice removes write permission from the new grant, but leaves both existing paths to write available.

4. First test whether the existing runtime supports the native Linux ABI, subprocess behavior and required device interface; narrow parser imports alone do not establish that compatibility. If it cannot support them, exclude it for this workload. For a microVM candidate, run representative binaries and subprocesses against the configured virtual block device, and review the monitor, virtualization boundary and exposed device implementation as trusted host-facing components. Apply CPU, memory, process, storage, runtime and output limits, then compare performance only among candidates that satisfy both compatibility and boundary requirements.

5. Mediation adds 30,000 × 3 µs = 90 ms. The lease adds 90 ms setup + 90 ms mediation = 180 ms. Fresh envelopes add 12 × 90 ms setup + 90 ms mediation = 1,170 ms. The lease has 990 ms less modeled overhead, excluding queueing and overlap.

6. D. A new process does not require a fresh workspace: doing so would lose A's edit. A separate upper layer preserves B's original view, and keeping evaluator tests outside candidate-writable storage prevents the candidate from changing the acceptance logic.

7. The initial hostname check authorizes only the first destination. Following the redirect without another check lets that public URL cause a connection to the internal service. The gateway should resolve and evaluate the redirect target under the address policy, then connect to the checked address itself; the internal address should be denied unless explicitly authorized.

8. A. A different scratch directory protects the next task's files but does not retire the previous lease's external authority. The token must be revoked and its rejection verified before reuse.

9. The claim fails. The first four tasks bind immediately. The remaining six need three batches of two restores, so the final pair binds after 3 × 40 ms = 120 ms. Record arrival and admission timestamps by queue position during a controlled burst; the waits should rise in batches if the stated assumptions hold.

10. B. The successful request shows that authority survived its intended lifetime. Rerunning patch tests could reveal a repair defect, but it would not retire the grant or verify the cross-lease boundary.
