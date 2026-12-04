# Durable Execution

1. A worker appends the test_r18 intent, receives a successful write() return, dispatches the test, and the host then loses power before writeback. What does the replacement worker recover, and why?
   - A. The intent, because a successful write() return means the kernel has committed the bytes to the storage device before the system call is allowed to return to the caller.
   - B. The intent, because the remote executor retains every request it receives and reports them back to any replacement worker that authenticates and asks.
   - C. Nothing, because write() only copies into the kernel page cache, which evaporates with the power; the escaped dispatch is a phantom effect.
   - D. Nothing, because the log file itself is destroyed along with the worker host volume in every power-loss scenario, regardless of where the writes had reached.

2. A batch coordinator uses a 2 ms aggregation timer and a 4 ms quorum flush, and 16 intents fill the batch. In milliseconds, what is the amortized storage work per intent, and how long does the first arrival wait? Answer as work,wait.

3. Explain to a colleague why the recovering worker folds the log instead of re-running the trajectory, and what the fold does with the dispatched test whose result never arrived.

4. After a failover, a replacement worker reads an asynchronously replicated copy of the log and finds no intent for test_r18. What may it conclude?
   - A. Nothing yet, because a lagging replica cannot distinguish never-dispatched from intent-not-yet-arrived; only a complete authoritative prefix licenses the inference.
   - B. The test was never dispatched, because write-ahead ordering guarantees the intent record would always precede any dispatch through the mediated path.
   - C. The test was dispatched but its record lost, because the replica would otherwise show a completion or timeout record for the operation in question.
   - D. The test is in doubt, because any missing record after a failover implies the operation escaped onto a remote runner and must be reconciled by its logical operation identity before anything else can proceed.

5. Checkpointing costs a 2-second pause and failures arrive every 10 minutes. An operator who cannot measure precisely picks a checkpoint interval roughly twice the Young optimum. What does that choice cost?
   - A. About twice the minimum overhead, because expected rework loss scales linearly with the chosen interval and the interval dominates the total cost.
   - B. About five times the minimum overhead, matching the penalty the flat-optimum formula assigns to any large deviation in either direction.
   - C. Nothing measurable, because failures are Poisson and independent of progress, so the expected loss is insensitive to where checkpoints land.
   - D. About a quarter more than the minimum, because the optimum is flat: a factor-of-2 miss costs (x + 1/x)/2 = 1.25 times in either direction.

6. A 500-turn trajectory grows 128 KB of state per turn with a checkpoint every 5 turns. Why do full snapshots write 50 times the bytes of deltas here?
   - A. Full snapshots include the model weights in every capture, while delta snapshots capture only the workspace files that changed since the previous checkpoint.
   - B. Delta compression algorithms achieve a fixed ratio of roughly fifty-to-one on workspace text, independent of how the state grows across the trajectory.
   - C. Full copies rewrite the entire accumulated state at every checkpoint, so total writes grow quadratically, while deltas write each new byte once, linearly.
   - D. Full snapshots are written to replicated quorum storage while deltas are written once to local disk, multiplying the byte count by the replication factor.

7. A temperature-zero rerun independently matches each recorded reply with 99 percent probability. What fraction of full trajectories does it reproduce at horizon 100, and what per-step error would a 90 percent reproduction target at that horizon require?

8. A replacement worker has folded the log and acquired a new owner epoch from the coordinator. The old worker, merely network-partitioned, resumes and tries to append. What stops it, and what does that not settle?
   - A. The lease expiry alone stops it, because an expired lease invalidates every write the old worker attempts from that point onward, and its in-flight work cancels with the lease.
   - B. The completeness rule stops it, because the new owner holds the authoritative log prefix and the old worker cannot prove to the storage layer that its writes are current.
   - C. The durable result inbox stops it, because authenticated completion records are indexed to the replacement worker rather than the original owner, so the old writes have no valid destination.
   - D. Fencing at each boundary rejects the stale epoch. In-flight work already dispatched is unaffected and still needs reconciliation.

9. A 30-turn trajectory retains 4 KB of envelopes plus 128 KB of payloads per turn and one 50 MB workspace snapshot. At \$23 per TB-month over 12 months, what does a year of full recovery and replay retention cost, and which artifact class dominates the bytes?

10. In regression replay the recorded test output is byte-identical, yet the run departs from the recording. Explain how boundary-by-boundary comparison finds the defect, using the r18 compaction example, and what the localization does not prove.

## Answer key

1. C. A returned write() covers only a process crash on an intact host. Power loss requires fdatasync or fsync with the device cache flushed. The remote test may be running with no surviving record, which is exactly a phantom effect.

2. 0.25 ms, 6 ms. The 4 ms flush divides across 16 records for 0.25 ms of amortized work each. The first arrival waits the full timer plus the full flush, 2 + 4 = 6 ms. Amortization divides the work, never the elapsed wait.

3. Re-running re-samples a stochastic model and can repeat external effects that already escaped, so it neither reconstructs what happened nor stays safe. Folding applies recorded events in order through a deterministic reducer, rebuilding admissions, reservations, and control state with no model call at all. The fold is honest about the gap: the suffix ends at the test intent with no result, so the reconstructed record keeps the reservation and marks the operation unresolved rather than inventing an outcome.

4. A. The completeness rule: absence of an intent proves non-dispatch only against a complete authoritative prefix. An asynchronous replica cannot tell the two cases apart, so the worker must first establish that its copy is complete.

5. D. The minimum is flat: w(xT*)/w(T*) = (x + 1/x)/2, so x = 2 costs 1.25 times the minimum. The 5.05 times penalty belongs to a factor-of-10 miss. The optimum itself is about 49 seconds with 8.2 percent waste split evenly.

6. C. The 100 full checkpoints each copy the grown-so-far state, which itself grows linearly, giving a quadratic total of 3.232 GB against 64 MB for deltas. The trade is reconstruction complexity: deltas chain, so more artifacts must survive.

7. About 37 percent, since 0.99^100 = 0.366. The target needs step error near 0.105 percent, because 0.99895^100 is about 0.9; that is roughly 9.5 times better than the 1 percent baseline. Counterfactual rerun evidence decays exponentially with horizon.

8. D. Expiry alone is not exclusion, because a stalled holder can outlive its lease and resume writing. The fencing token excludes stale writers at each verifying boundary, but fencing is narrower than settlement: operations already escaped stay in flight and are reconciled, not canceled.

9. About 1.5 cents. The log holds 30 times 132 KB, about 4 MB, and the workspace brings the total near 54 MB; 54 MB times \$23 per TB-month times 12 months is about \$0.0149. The workspace snapshot is 92.7 percent of the bytes, so sharing workspace bases by content address is the real lever and truncating the log saves almost nothing.

10. The comparison walks forward from a verified checkpoint and checks each intra-turn stage in order: assembled model input, model response, harness decision, tool observation. The revised compaction rule dropped the coverage limitation while keeping the word passed, so the first mismatch appears at the delivered context input before the model is ever invoked, isolating the defect to assembly in one step. What it does not prove is causation downstream: whether the omission actually misled the model is a separate experimental question, and the report should name the earliest mismatch, what was verified identical, and any missing evidence rather than blame the last component in the trace.
