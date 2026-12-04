# hosts: Marcus | Iris

A: Today, durable execution, chapter eleven. A repair worker crashes after dispatching the integration test but before the result arrives, and the test may still be running on someone else's cluster. What does the surviving record prove, and what must it never guess?

B: Start with what one crash actually erases. The pending test invocation, the capability tokens, the budget reservations, the operator pause state, all of that lives in the worker's memory. Meanwhile the original test may still be executing remotely, accruing charges, while a freshly restarted model dispatches a conflicting copy of the same command.

A: So restarting from the original prompt is not just slow.

B: It is worse than slow. It resamples a stochastic model and can repeat an effect that already escaped, a deployment or a payment. And the model's context cannot substitute, because the context is a curated transcript. It has no record of in-flight sockets or billing meters.

::fig[crash-worksheet-timeline]

A: What is the answer?

B: An append-only ordered log of every decision, admitted action, and observation, written somewhere that outlives the worker. The replacement rebuilds control state by folding that history through a deterministic reducer. No model calls, no re-execution, just replaying the record.

A: And the test whose result never arrived?

B: The fold keeps the reservation and marks the operation unresolved. It invents no outcome. That honesty is the whole point: the log records decisions and observations, not proof that an external effect settled.

::fig[event-sourcing-fold]

A: The ordering rule is the heart of the chapter, right?

B: Write-ahead intent. The record of an intended action becomes durable before the action is dispatched. Validated proposal, admission decision, durable intent acknowledgment, then dispatch, then evidence. Where the crash lands in that chain determines what recovery may conclude.

A: And a plain write call is not enough?

B: Not even close. A successful write copies into the kernel page cache, and those pages evaporate when the power cuts. The replacement boots to an empty log while a remote test bills away with no record at all. That is a phantom effect. Surviving power loss needs fdatasync with the device cache flushed. Surviving volume loss needs a quorum of replicas in distinct failure domains.

::fig[wal-ordering-chain]

A: There is a subtlety about what absence of evidence means.

B: The completeness rule. Absence of an intent proves the dispatch never happened only against a complete authoritative prefix. A lagging asynchronous replica cannot tell never-sent from not-yet-arrived, so it licenses no inference at all.

A: And once the intent is durable but the outcome is missing?

B: That is an in-doubt action. The log looks identical whether the crash came before sending, in flight, or after a timeout. Only recorded correlated evidence settles it, and the endpoint's retry contract, not the silence, governs whether another attempt is safe.

A: Every dispatch pays this acknowledgment. What does that cost a fleet?

B: Group commit is the mitigation. Sixteen intents share one flush. With a two millisecond timer and a four millisecond quorum round trip, amortized storage work is a quarter millisecond per intent. But here is the catch: the first arrival still waits six milliseconds, and even the last waits the full four. Sharing divides the work, never the wait.

::fig[group-commit-batch]

A: So batching is a throughput tool, not a latency tool.

B: Exactly. And you never weaken the durability domain to shave milliseconds off dispatch.

A: The log protects actions, but what about mutated files?

B: That is what checkpoints add. Each checkpoint binds the record snapshot to a workspace snapshot at a consistent boundary. Recovery restores the bytes and folds the suffix. The representation choice is where the scaling law bites: over five hundred turns growing one hundred twenty eight kilobytes per turn, full snapshots write three point two gigabytes while deltas write sixty four megabytes.

A: Fifty times apart.

B: Fifty point five, because full copies rewrite every byte ever grown. Quadratic against linear. Deltas win on volume but chain on reconstruction, so more artifacts must survive.

::fig[snapshot-write-volume]

A: How often should you checkpoint?

B: Young's approximation. The overhead-minimizing interval is the square root of twice the write time times the mean time between failures. A two second pause and a crash every ten minutes gives about forty nine seconds, with eight point two percent waste split evenly between pausing too much and losing too much.

A: And the useful part is the shape of that minimum.

B: Flat. Miss by a factor of two in either direction and you pay only one point two five times the minimum. Miss by ten and you pay five times. So round numbers near the optimum are fine.

::fig[young-flat-optimum]

A: Does the log change that calculation?

B: Completely. Young assumes crashed work must be recomputed. A logged turn only needs reading and folding at a tenth of a second, against twenty seconds to re-execute it. The best stride lengthens by the square root of the cost ratio, fourteen fold in the scenario. Only work the log does not capture still pays the full price.

A: The replacement worker has the record. Can it act?

B: Not yet. The predecessor may be partitioned, not dead. So ownership is an explicit grant from a lease coordinator, a new owner epoch, and that epoch is a fencing token. The log, the dispatch gate, every resource rejects writes stamped with the stale generation.

A: And the old worker's test still running remotely?

B: Fencing is narrower than settlement. The gateway blocks new dispatches from the zombie, but the escaped operation stays in flight and gets reconciled, not canceled.

A: How does resume end?

B: With a cost databases never pay. Folding the log is cheap, but the next model call needs serving state. If no KV prefix survives, the whole thirty two thousand token context prefills again, a two point three second arithmetic floor that dwarfs everything else in the resume budget.

::fig[resume-stage-latency]

A: Which makes cache-aware placement a recovery concern.

B: Right. Routing the resumed trajectory to a worker that still holds a compatible prefix avoids the recompute entirely.

A: Now replay. What can it actually prove?

B: Three modes, three different claims. Time-travel replay reconstructs what the recorded history represents. Regression replay tests how harness code responds to captured inputs. A counterfactual branch is a genuinely new experiment. None of them establishes an unobserved external outcome. The missing test result stays missing in every mode.

A: And even temperature zero does not save counterfactual reruns?

B: The numbers are brutal. Match each reply ninety nine percent of the time independently, and full-trajectory reproduction is seventy four percent at thirty steps, thirty seven at a hundred, thirteen at two hundred. A ninety percent target at horizon one hundred needs per-step error nine and a half times better, and it is already lost by step eleven.

::fig[rerun-reproduction-decay]

A: So when two runs disagree, you do not compare outcomes.

B: You walk boundaries. Assembled input, model response, harness decision, tool observation, in order, from a verified checkpoint. In the r eighteen example, the revised compaction rule dropped the coverage limitation while keeping the word passed, so the first divergence is at the delivered context, before the model is even invoked. The defect is localized in one step.

A: Last topic: keeping all this data must cost something.

B: Less than intuition says. Thirty turns of envelopes and payloads plus a fifty megabyte workspace snapshot is about fifty four megabytes. A year in standard object storage costs about a cent and a half per trajectory, under one percent of the attempt's cost. And ninety two point seven percent of the bytes are the workspace, not the log.

A: So truncating the log saves almost nothing.

B: And pruning a required artifact forfeits a reconstruction claim to save a twentieth of a percent. Set retention by the recovery and replay promise. Anything cheaper is just a decision about which promises to break.

A: The thread through all of it?

B: Write down what you are about to do before you do it, and never let the record guess what it cannot know.
