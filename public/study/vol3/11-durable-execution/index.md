---
title: "Durable Execution — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/11_durable_execution/11_durable_execution.html"
canonical_url: "https://benebsworth.com/study/vol3/11-durable-execution/"
---

# Durable Execution: Study Packet

A repair worker crashes after dispatching the integration test but before the result arrives, and the test may still be running on someone else's cluster. What does the surviving record prove, what must it never guess, and what does that discipline cost on every dispatch?

## Thesis

A model's context is a curated transcript, not operational state. The admitted operations, held reservations, pending approvals, and job handles that tell a successor what may already have escaped into the world live in the worker's memory, and one crash erases them while the work they describe keeps billing and mutating remotely. Durable execution answers with an ordering discipline inherited from transaction processing: append every decision and observation to a log that outlives the worker, make each intended action durable before it is dispatched, and rebuild control state by folding that history rather than by asking the model again. The log still cannot say what happened to a request whose reply never arrived, and keeping that ambiguity visible, instead of guessing it away, is what lets state survive a long horizon without corrupting the world the agent acts on.

## Guided notes

### What does one crash erase mid-trajectory

The repair agent has admitted and dispatched an integration test against ws_r18, a fixed workspace snapshot of candidate patch r18. Before the test runner reports, the worker process crashes, or the host suffers a spot preemption. A replacement worker cannot simply re-invoke the model with the original prompt. Starting over discards the pending test invocation, the active capability tokens and resource reservations, any operator pause state, and any evidence of whether the remote executor accepted, completed, or failed the job. Worse, the original test may still be executing on a remote cluster, accruing charges and mutating sandbox state, while a freshly launched model redundantly dispatches a conflicting command.

**Restarting is worse than slow** *(why it matters: A fresh invocation resamples a stochastic model and can repeat an external effect, a deployment or a payment, that already escaped.)*. The model's context window cannot substitute for the lost state either: it is an episodic transcript shaped by bounded observation windows and compaction, with no record of in-flight sockets, admitted capability tokens, or active billing meters. As the horizon stretches across dozens of turns and long-running external tasks, crashes, preemptions, and rolling updates stop being rare anomalies and become operational certainties.

A trajectory has durable execution when a different worker, after any failure the runtime declares it tolerates, can reconstruct the trajectory's control state and outstanding obligations from surviving records and continue it without losing an effect that already escaped or repeating one unsafely. The definition is conditional on a **failure domain** *(why it matters: The set of faults across which a persistence guarantee holds; durability is meaningless without naming it.)*: the declared set of faults the stored history must survive. Three tiers recur: a process crash with host storage intact, replacement of the worker node with a shared volume surviving, and permanent loss of that storage tier. Each tier demands a stronger acknowledgment, and the declared tier sets the latency floor of every dispatch.

![The crash strands a dispatched test in ambiguity](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/crash-worksheet-timeline.svg)

*The worker admits and dispatches test_r18 against ws_r18, then crashes mid-flight. The test keeps executing on the remote cluster through the ambiguity window: it may never have been sent, may still be running, or may have finished. The replacement worker folding the log must hold all three open rather than guess.*
### What outlives the worker

The replacement worker can rebuild only from what the failed worker wrote somewhere that outlived it, so the first structure is an append-only, ordered log of every decision, admitted action, and received observation. When the agent refines a hypothesis or meets an unexpected tool error, it appends fresh evidence to the tail rather than mutating history in place. The active trajectory record is a projection over this stream: starting from a base state, a deterministic reducer applies each recorded event in sequence, and folding reconstructs the precise control state without invoking the model or re-executing any tool. This is event sourcing applied to a trajectory, and it inherits the log-structured lesson that appends never overwrite evidence a future recovery pass needs.

The fold's discipline matters as much as its determinism. If the latest durable entry says a test was authorized and dispatched but no completion event follows, the reconstructed record marks the operation **unresolved rather than inventing its outcome** *(why it matters: The log records decisions and observations, not automatic proof that an external effect settled or a task succeeded.)*. For the worksheet crash, the fold keeps the held reservation and the dispatched test intent, and it invents no outcome for the test. Recording only tool results while omitting dispatches is the classic pitfall: a tool call that crashes mid-execution or drops its response leaves the recovery worker unaware that anything escaped.

The log is not the context window. Context assembly is selective and ephemeral; compaction replaces verbose outputs with summaries. The log instead preserves the exact delivered inputs the replay contract requires: for a truncated observation, the exact byte slice exposed to the model, not the full stream the tool emitted. State reconstruction reproduces only what was durably captured. A compacted summary replays as a summary, and a logged hash verifies bytes only while the payload itself survives.

![Folding the log rebuilds control state without the model](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/event-sourcing-fold.svg)

*The live record in worker memory is a volatile projection, lost on a crash. The durable append-only log survives, and folding its events in order through a deterministic reducer rebuilds the record: reservation held, admission intact, and the test marked unresolved because the suffix ends at intent with no result.*
### What must an event remember

A log entry that records only that a tool was called, without the worker lease, control epoch, or reservation bound, leaves a replacement unable to tell whether a late callback belongs to an invalidated turn or how much budget remains locked. The event schema is what makes reconstruction answer those questions. Every envelope carries a trajectory identifier, a unique event identifier, a monotonically increasing sequence number, schema version tags, and issuer provenance, plus the reducer version and the worker lease under which appends were accepted.

Two epoch fields do different work. The control epoch is the harness's control fence: it advances whenever a pause, cancellation, or interruption invalidates in-flight continuations, so an observation stamped with an older epoch cannot advance the current one. The **owner epoch** *(why it matters: Counts grants of trajectory ownership, so storage can reject appends from a worker whose ownership has passed to another.)* counts ownership handoffs and becomes the fencing token at recovery. Neither alters the logical identity of an in-flight operation: operation_id test_r18 designates the logical test invocation, attempt_id attempt1 tracks the specific network transport attempt, and the executor's cluster job handle job_tests_18 correlates future callbacks with the original operation, but only if that acknowledgment was durably flushed before the crash.

The event families group by reconstruction role. TaskStarted establishes scope, grants, deadlines, and the accounting contract. ContextBuilt and ModelReplied preserve what was supplied and observed, including the immutable delivered-input manifest: the exact bytes on the wire, never mutable file paths or URLs that could mutate before recovery. Authorized, BudgetReserved, and BudgetSettled rebuild admission accounting, not merely a remaining-balance scalar. ToolIntent and ToolResult preserve possible dispatch and its evidence, where a pending, partial, or timeout result does not establish settlement. ControlChanged and PlanChanged restore the continuation separately from work that remains unresolved. Approval events restore a held decision without treating an old approval as current dispatch permission. Checkpoint events name the exact covered log boundary and the compatible record and workspace manifests. High-throughput runtimes may coalesce several of these into one batched write, provided the reducer preserves their causal dependencies and storage acknowledges the batch before dispatch.

### Why write down intent before dispatch

Suppose the worker appends the test_r18 intent with a standard write() call, sees a successful return, and dispatches immediately. The host then loses power. A successful write() guarantees only that the kernel copied the payload into its page cache; those dirty pages evaporate before writeback, the replacement boots to an empty log, and a remote test is already accruing charges with no surviving record. An external mutation that occurs without a recoverable record of intent is a **phantom effect** *(why it matters: The failure the ordering exists to eliminate: an escaped action no recovery can account for.)*, and eliminating it requires two guarantees together: strict write-ahead ordering in the runtime, and storage that outlives the declared failure domain.

The ordering inserts an acknowledged intent write between admission and network release: validated proposal, then admission decision, then durable intent acknowledgment, then dispatch, then the later evidence record. The position of a crash in this chain determines what recovery may conclude. A crash before the acknowledgment means the attempt was never dispatched, though an intent may already be durable if the acknowledgment itself was lost in transit. Once the intent is durable, a crash at any point before adequate outcome evidence lands leaves an **in-doubt action** *(why it matters: An admitted operation whose outcome the surviving evidence cannot settle; the log looks identical whether the crash came before sending, in flight, or after a timeout.)*. That window is the tool layer's uncertain outcome seen from the recovery side, and only recorded, correlated evidence resolves it.

The acknowledgment must match the declared failure domain, and each step up the hierarchy adds latency to every dispatch. A returned write() covers only a process crash on an intact host. Surviving power loss requires fdatasync or fsync, which return only after the storage device reports stable media, with the drive's volatile write cache flushed or bypassed; fdatasync skips the metadata flush a preallocated log file does not need. Surviving permanent volume loss requires a replicated store that acknowledges only after a quorum of replicas in distinct failure domains commits the record. The worksheet's policy is two durable copies outside the worker volume before dispatch. Two corollaries follow. An asynchronous replica updated out of band cannot satisfy the **completeness rule** *(why it matters: Absence of an intent proves dispatch never happened only against a complete authoritative prefix; a lagging replica cannot distinguish never-sent from not-yet-arrived.)*, because it cannot distinguish an operation never dispatched from an intent still crossing the network. And when an acknowledgment fails or times out ambiguously, the runtime holds dispatch and re-reads the authoritative log: if the intent is present it was admitted but unsent; if a complete prefix lacks it, the worker appends again under the same event identity, which storage deduplicates if the first append landed.

Durable intent records permission to dispatch, not an irrevocable obligation. An operator pause can still intercept an admitted but unsent request at the dispatch-time recheck, and a withheld request keeps its operation-table entry and reservation until evidence confirms nothing escaped. Model calls get the same rigor: the ContextBuilt record and budget reservation become durable before the invocation leaves, so a crash mid-stream leaves a logged invocation in doubt only for its charge, settled later from provider usage evidence. The lost reply itself is never replayed, because stochastic sampling would produce a different completion; any retry is a separately admitted invocation with a fresh identity.

![Crash position determines what recovery may conclude](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/wal-ordering-chain.svg)

*Write-ahead ordering inserts the durable intent acknowledgment between admission and dispatch. A crash before the acknowledgment means the attempt was never dispatched; a crash after it but before outcome evidence leaves the operation in doubt. Durable intent is permission to dispatch, not an obligation, so the dispatch-time recheck can still withhold.*
### What does the acknowledgment cost the fleet

Intent before effect puts one durable acknowledgment on the critical path of every dispatch. For a single trajectory the price is small beside turns that spend seconds on model and tool work. The price that matters is throughput: a runtime managing dozens of concurrent trajectories pays that barrier separately for each dispatch, and under a quorum contract every barrier is a network round trip to remote storage nodes. Group commit coalesces pending intent records into one shared flush: a batch coordinator aggregates records, issues a single consolidated write, and unblocks individual dispatches only after the quorum acknowledges. Every member still satisfies write-ahead ordering individually, because no dispatch precedes its own record's inclusion in an acknowledged batch.

The arithmetic of sharing is narrower than it first appears, and the scenario numbers make it concrete. With a 2 ms batch timer and a 4 ms quorum flush, a batch of 16 intents incurs only **0.25 ms of amortized storage work per intent** *(why it matters: The 4 ms flush divided by 16 records; amortization divides the work, never the wait.)*. Yet the first arrival waits the full 6 ms, the timer plus the round trip, and even the final arrival waits the whole 4 ms of storage latency. Every batch member waits the whole shared flush; only the storage work divides. Larger batches reduce per-record overhead while increasing the queueing delay of early arrivals, so under light traffic the aggregation delay dominates and the flush timer is what bounds tail latency. A sound design sizes the timer inside the dispatch latency budget, instruments queueing delay separately from storage service time, and never weakens the declared durability domain to shave milliseconds off dispatch.

![Sharing a barrier divides its work, never its wait](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/group-commit-batch.svg)

*Sixteen intents join one batch behind a 2 ms aggregation timer and a 4 ms quorum flush. Amortized storage work falls to 0.25 ms per intent, but the first arrival still waits 6 ms and the last waits the full 4 ms round trip. Batching buys throughput, never latency.*
### How checkpoints bind record to workspace

Write-ahead logging protects the identity and liabilities of escaped actions, but an event history alone cannot reconstruct mutated files. A log entry stating that an edit succeeded cannot restore the bytes unless those bytes, or reconstructible deltas against a known base, survive in storage. Durable execution therefore couples each checkpoint to a consistent recovery boundary: the checkpoint at a log position binds the record snapshot to the workspace snapshot ws_r18, and the suffix after it captures the prompts, reservations, and intents that followed. A recovering worker restores the workspace bytes and folds the suffix over the record snapshot, reconstructing the pending obligations without any model call. Because the worksheet test executed against an immutable snapshot in isolated scratch storage, the main workspace experienced zero mutations during the suffix, and restoration is exact.

The choice of snapshot representation decides what this costs over a long horizon. Full snapshots copy the entire state each time; incremental snapshots write only the deltas since the last checkpoint. For a hypothetical 500-turn trajectory whose state grows 128 KB per turn with a checkpoint every 5 turns, the difference is not a constant factor but a different scaling law. Full snapshots write the growing state again at every checkpoint, a quadratic total of **3.232 GB against 64 MB for deltas** *(why it matters: 100 checkpoints; the full copies re-write every byte ever grown, the deltas write each byte once. A 50.5 times ratio.)*, a 50.5 times ratio for this trace. Deltas win on write volume, but they make reconstruction a chain: recovery must fetch the base and every intervening delta, so the representation choice trades write volume against reconstruction complexity and the number of artifacts whose loss breaks the chain.

![Full snapshots scale quadratically, deltas linearly](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/snapshot-write-volume.svg)

*Over a 500-turn trajectory with 128 KB of growth per turn and a checkpoint every 5 turns, full snapshots write 3.232 GB because every copy rewrites every byte ever grown, while deltas write each byte once for 64 MB total, a 50.5 times ratio.*
### How often should the trajectory pause

Checkpointing after every turn pauses the trajectory on every step to copy state the log already recorded; never checkpointing forces a recovering worker to fold an entire run's suffix or recompute unlogged work from scratch. The classical balance is Young's approximation. Assume failures are rare, Poisson, and independent of progress, and each crash discards on average half an interval of useful work. The overhead-minimizing interval is the square root of twice the checkpoint write time times the mean time between failures. For a 2-second pause and a failure every 10 minutes, the optimum is **about 49 seconds** *(why it matters: The square root of 2 times 2 times 600. At the optimum the write share and the rework share balance at 4.1 percent each, 8.2 percent total waste.)*, and the waste at that optimum splits evenly between checkpointing too often and losing work too long, 4.1 percent each.

The minimum is flat, and that is the operationally useful part. An interval off by a factor of 2 in either direction raises overhead by only a quarter; a factor-of-10 miss raises it to about five times the optimum. Overhead is forgiving near the optimum and steep far from it, so approximate intervals chosen from round numbers lose little. What changes the answer is the log itself. Young's regime assumes crashed work must be recomputed, but a trajectory whose turns are durably logged pays only reconstruction: reading, validating, folding, and applying records, with no model inference. The best stride lengthens by the square root of the cost ratio. In the trace scenario, re-executing an unlogged turn costs 20 seconds of resampled model calls while rebuilding a logged turn costs 0.1 seconds, and the **square-root balance stretches the best stride 14-fold** *(why it matters: Only the square root of the 200 times cost ratio enters the stride, which is why even a large logging advantage moves the cadence by one order, not two.)*: only work the log does not capture, unlogged workspace writes or in-memory analysis, still pays the full re-execution price, and an in-flight call is never lost work at all, since recovery treats it as in doubt.

Averages hide how a particular failure trace spends its time, so the balance is checked against traces. On a 100-turn run with crashes after turns 37 and 83, a 0.5-second pause per checkpoint, a 1-second restore per crash, and reconstruction at 0.1 seconds per logged turn: stride 10 spends 5 seconds capturing and 3 recovering for 8 total; stride 25 spends 2 and 4 for **6 seconds, the best of the three** *(why it matters: Stride 50 spends only 1 capturing but 9 recovering for 10 total. Checkpointing every turn costs 52 seconds on the same trace, worse than never crashing at all.)*; stride 50 spends 1 and 9 for 10 total. Checkpointing every turn costs 52 seconds on the same trace. The middle stride wins because it sits near the square-root balance, not because it is careful.

![The checkpoint optimum is flat near, steep far](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/young-flat-optimum.svg)

*Overhead falls steeply to a flat minimum at the 49-second Young interval and rises slowly after. Missing the optimum by a factor of 2 in either direction costs only 1.25 times the minimum overhead, while a factor-of-10 miss costs 5.05 times. At the optimum the waste of 8.2 percent splits evenly between pauses and rework.*
### How a replacement worker earns the right to continue

Holding the reconstructed record is not yet permission to act on it. Another worker may still believe it owns the trajectory, because the predecessor may be network-partitioned rather than dead, and the budgets and approvals recorded before the crash may no longer match current policy. Resume therefore proceeds in five stages: validate the authoritative log and take exclusive ownership, restore the record and workspace, reconcile outstanding external operations and budgets, and only then admit new work, rebuilding serving state if that work starts with a model call.

Ownership is an explicit grant from a strongly consistent lease coordinator, which issues a new owner epoch. The epoch bump assigns execution responsibility while leaving operation identities unchanged, and it is the trajectory's **fencing token** *(why it matters: A monotonically increasing ownership generation that stateful resources compare against the newest they have seen, rejecting anything stamped with a stale epoch.)*: the log, the dispatch gate, and each participating resource reject writes stamped with an older epoch, which is what excludes the zombie predecessor rather than merely hoping it expired. Fencing is narrower than settlement, though. The gateway can reject the old worker's new dispatches while its previously dispatched test still runs remotely, so passing the ownership check never licenses re-dispatching test_r18.

Reconciliation settles what it can. A durable result inbox, independent of any single host, retains authenticated completion records indexed by trajectory, operation, and attempt, because the remote runner may have reported while no worker was alive to receive it. Where the inbox holds nothing, the worker queries the endpoint by logical operation identity, and the endpoint's retry contract, not the absence of a response, governs whether another attempt is safe. Budgets follow the same rule: usage evidence settles the verified fraction, and **missing usage is never released as unspent budget** *(why it matters: External providers do not refund a crashed orchestrator; the unverified remainder stays reserved as liability until final usage evidence arrives.)*. Recovered control state stays authoritative across the crash: a paused trajectory remains paused, a held action returns to awaiting-approval, and an expired or revoked approval stays void under every owner.

The resume budget ends with a cost classical database recovery never pays. Folding the log is cheap local logic, but dispatching the next model call requires serving state, and if no compatible KV prefix survives, the entire recovered context must be prefilled again. For the reference model and accelerator, the arithmetic floor alone for a 32,768-token context is **about 2.3 seconds of peak tensor throughput** *(why it matters: The weight-only compute floor, before memory bandwidth, kernel launches, or queueing. Attention state is a pure function of the token prefix, so a lost cache discards reusable computation while the causal knowledge survives in the log.)*, before bandwidth overheads, kernel launches, or queueing. Routing the resumed trajectory to a worker that still holds a compatible cached prefix can avoid the recompute entirely, which makes cache-aware placement a recovery concern and not only a serving optimization.

![Cold prefill dominates the resume latency budget](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/resume-stage-latency.svg)

*Ownership acquisition and log read, the suffix fold, workspace restore, and reconciliation are small serial stages that can overlap. When no KV prefix survives, prefilling the recovered 32,768-token context costs a 2.34-second arithmetic floor that dwarfs the rest of the resume budget combined.*
### What can replay actually prove

Resume admits fresh work under current conditions; replay asks what the runtime recorded and how the harness responded, and those are different questions. A recorded trajectory serves three distinct purposes, and confusing them is the source of most false debugging confidence. Time-travel replay folds retained events with the original reducer to reconstruct what state the recorded history represents. Harness regression replay runs harness logic against captured inputs with live effects disabled, establishing how that implementation responds to those inputs. A counterfactual branch restores a compatible starting state, changes a declared condition, and observes a genuinely new experiment. None of the three establishes an unobserved external outcome: the missing test result stays missing in every mode.

The counterfactual mode has a quantitative honesty limit worth internalizing. Even at temperature zero, a rerun that matches each recorded reply with 99 percent independent probability reproduces the full trajectory only as the product of those matches: **74 percent over 30 steps, 37 over 100, 13 over 200** *(why it matters: Reproduction compounds downward exactly like instruction persistence; matching every step of a long trajectory is exponentially unlikely even when each step is nearly certain.)*. Hitting a 90 percent reproduction target at horizon 100 requires per-step error of about a tenth of a percent, nine and a half times better than the 1 percent baseline, and the 90 percent target is already lost by step 11. Temperature zero does not even deliver determinism in practice, because floating-point reduction order in parallel kernels, cluster scheduling, and silent provider-side model updates all vary beneath an identical request.

When two executions disagree, effective debugging pinpoints the first boundary where they diverge rather than comparing final outcomes. A divergence point is the first observable mismatch under a declared equivalence relation, and the comparison walks forward from a verified checkpoint, checking each intra-turn stage in order: assembled model input, model response, harness admission decision, tool observation. In the r18 regression replay, the revised context-compaction rule drops the scope limitation while preserving the word "passed," so the first divergence appears at the delivered context input, before the model is ever invoked, localizing the defect to assembly in one step. Whether that omission then misled the model is a separate causal question. Localization granularity is bounded by what artifacts survive: a cryptographic digest confirms bytes changed but hides which lines, and matching digests cannot explain why identical prompts yielded different replies. A sound report names the earliest mismatch, catalogs what was verified identical, and flags missing evidence rather than blaming whichever component appears last in the trace. Replaying deterministically also requires hermetic capture: if admission consults an unrecorded clock or an unversioned feature flag, the boundary leaks and the comparison means nothing.

![Even greedy reruns rarely reproduce long trajectories](https://benebsworth.com/study/vol3/11-durable-execution/diagrams/rerun-reproduction-decay.svg)

*A temperature-zero rerun matching each recorded reply with 99 percent independent probability reproduces the full trajectory only 74 percent of the time at 30 steps, 37 percent at 100, and 13 percent at 200. Counterfactual rerun evidence decays exponentially with horizon.*
### Which bytes the promises require

An event that points to a deleted workspace snapshot restores nothing, and megabytes of retained compiler output are useless if the intent record was discarded. Retention follows from the recovery contract, not storage convenience, and the contract changes as a trajectory ages, so a production runtime separates three lifetimes. Current recovery needs the minimum set to resume now: the latest checkpoint, the committed suffix, every referenced artifact, and the operation table, obligations that frequently outlive the worker. Historical replay serves audits and regression tests months later, needing delivered prompts and recorded completions long since superseded online. Diagnostics, raw packet dumps and profiler traces, may be useful for days. Expiring everything on one timer either breaks audit replay or banks terabytes of telemetry forever.

Bulk bytes live outside the log envelopes in **content-addressed storage** *(why it matters: Payloads identified and verified by cryptographic digest, so duplicates coalesce and many trajectories over one repository share a workspace base; deletion must then track references across tasks, not per task.)*, with envelopes carrying only digest, length, schema, and location. The write ordering matters as much as the layout: a required payload must be durably acknowledged before any committed envelope or checkpoint publishes a reference to it, or a crash leaves a dangling reference to bytes that never landed. Retrieval validates integrity and tenant permissions separately, because a digest identifies bytes without granting read permission, and a shared payload can be reclaimed only when no active retention contract in any trajectory requires it.

The pricing surprise is how cheap the promise is. A 30-turn repair trajectory appending 4 KB of envelopes and 128 KB of payloads per turn, plus one pinned 50 MB workspace snapshot, retains about 54 MB. A year in standard object storage at \$23 per TB-month costs **about a cent and a half per trajectory** *(why it matters: 0.7 percent of the \$2.10 repair attempt; the log alone is a twentieth of that, and the workspace snapshot is 92.7 percent of the bytes.)*, under 1 percent of the attempt's cost, and 92.7 percent of the bytes are the workspace snapshot, not the log. The bill grows linearly with retention months and bytes per turn, so the effective lever is sharing workspace bases by content address across trajectories of the same repository. Truncating the log saves almost nothing, and pruning a required artifact forfeits a reconstruction claim to save a twentieth of a percent. Set retention by the recovery and replay promise, and treat any cheaper policy as a decision about which promises to break.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Group-commit amortized work | 4 ms flush ÷ 16 intents = 0.25 ms per record | Justify batching for throughput, never for latency. |
| Group-commit elapsed wait | first arrival 6 ms, last 4 ms | Remember amortization divides work, not waiting. |
| Snapshot write volume | full 3.232 GB vs delta 64 MB over 500 turns, 50.5× | Choose delta representation before the quadratic bites. |
| Young optimal interval | √(2 × 2 s × 600 s) ≈ 49 s | Set the first cadence from pause and failure rate. |
| Overhead at optimum | 4.1% write + 4.1% rework = 8.2% waste | Budget the irreducible cost of crash tolerance. |
| Flat-optimum penalty | 2× miss costs 1.25×, 10× miss costs 5.05× | Prefer round-number intervals near the optimum. |
| Logged stride gain | √(20 s ÷ 0.1 s) ≈ 14-fold lengthening | Credit the log for cheaper reconstruction. |
| Two-crash trace totals | stride 10: 8 s; stride 25: 6 s best; stride 50: 10 s; every turn: 52 s | Check averaged balances against concrete traces. |
| Resume prefill floor | 32,768 tokens × 2P/rate ≈ 2.34 s | Price cache loss in the resume latency budget. |
| Rerun reproduction | 0.99³⁰ ≈ 74%, 0.99¹⁰⁰ ≈ 37%, 0.99²⁰⁰ ≈ 13% | Discount counterfactual rerun evidence by horizon. |
| Retention cost | 54 MB × \$23/TB/mo × 12 mo ≈ 1.5 cents, 0.7% of the \$2.10 attempt | Set retention by promise, not by storage anxiety. |

## Glossary

- **Durable execution**: the property that a different worker can reconstruct control state and outstanding obligations from surviving records after any tolerated failure, continuing without losing or unsafely repeating an escaped effect.
- **Failure domain**: the declared set of faults a persistence guarantee survives; every durability claim is meaningless without one.
- **Trajectory log**: the append-only ordered record of decisions, admitted actions, and observations whose deterministic fold rebuilds control state without model calls.
- **Durable intent**: the immutable record of an admitted operation, acknowledged by storage surviving the failure domain before dispatch.
- **Phantom effect**: an external mutation with no recoverable record of intent; the failure write-ahead ordering exists to eliminate.
- **In-doubt action**: an admitted operation whose outcome surviving evidence cannot settle, including a timeout or pending result.
- **Completeness rule**: absence of an intent proves non-dispatch only against a complete authoritative log prefix.
- **Group commit**: coalescing pending log records into one shared storage acknowledgment; divides work per record, never elapsed wait.
- **Young's interval**: the checkpoint cadence √(2·T_save·MTBF) balancing pause overhead against expected re-executed work.
- **Fencing token**: a monotonic ownership generation checked at every stateful boundary to exclude a stale owner; the owner epoch serves as the trajectory's.
- **Divergence point**: the first observable mismatch between two executions under a declared equivalence relation.
- **Content-addressed storage**: payload storage keyed by cryptographic digest, deduplicating across trajectories and decoupling bulk bytes from log envelopes.

## → Ben's world

Every Devin session is already a crude durable-execution system, and this packet is evidence. The session summary you are reading from is a checkpoint: it binds a compressed control record to a workspace state so a successor context can continue without re-deriving everything. The handoff notes in the study cache are the trajectory log, append-only, written before the acts they describe. The chapters that recovered cleanly across sessions are the ones where intent was written down before dispatch; the ones that cost rework are the ones where state lived only in the context window, which is exactly the episodic transcript the chapter warns about. Context compaction is lossy snapshotting with no integrity manifest, and the 26 percent of long sessions that drift off-task is what Young's rework term feels like from inside.

The benchmark harness already practices write-ahead durability for money. Results merge incrementally and are merge-protected precisely so a killed run cannot destroy completed work: the evidence of each completed task is durable before the next task dispatches. The study pipeline's dirty-worktree discipline is the same instinct for artifacts. And the droplet's hard block on destructive remote operations is the in-doubt action made policy: a client-side timeout says nothing about whether the remote mutation committed, so the system refuses to guess and makes a human reconcile.

The counterfactual-replay lesson bites the benchmark program directly. A 1 percent per-step mismatch compounds to 63 percent divergence by horizon 100, which is why comparing agents by rerunning them and eyeballing outcomes is nearly evidence-free at real task lengths. The honest instrument is boundary-by-boundary comparison against recorded inputs, and the harness's per-task records are the capture that makes that possible.

- Instrument one long automation run with an append-only intent log before its next execution, and check which escaped effects would currently be phantoms.
- Compute the Young interval for the droplet's actual failure rate and compare it against how often deploy state is checkpointed.

## Open questions

- Where should the durable result inbox live when the executor fleet itself spans failure domains, and what quorum does its acknowledgment need?
- Cache-aware resume placement trades prefill recompute against queueing and transfer delay. What load data would make that routing decision quantitative rather than by intuition?
- How much of a real production harness's admission logic actually depends on uncaptured environmental inputs, and what would a hermetic-capture audit of one week of trajectories reveal?


---

## Self-test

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

## Audio overview

[Listen to the Marcus & Iris read-along (~9 min)](https://benebsworth.com/study-audio/vol3/11-durable-execution.m4a) — a generated podcast walking this packet's argument.
