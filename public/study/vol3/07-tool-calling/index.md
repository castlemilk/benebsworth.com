---
title: "Tool Calling — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html"
canonical_url: "https://benebsworth.com/study/vol3/07-tool-calling/"
---

# Tool Calling: Study Packet

When the repair agent runs a mutating command and the reply never arrives, the safe-looking retry can execute the change twice — so what should the tool boundary guarantee, who pays for retries and polling and truncation, and how small should the active toolkit be?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/07_tool_calling/07_tool_calling.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When a mutating call can take effect before its reply reaches the caller, the runtime must preserve the attempt as unresolved until the endpoint contract or subsequent evidence settles its outcome. The runtime mediates each call against the task's authority and current state. The endpoint must cooperate if retries are to represent one intended effect, while the runtime owns job supervision, polling, and output budgets. The model receives enough evidence to make the next decision. The right active toolkit is the smallest one that reliably completes representative tasks within their authority, latency, and context budgets, including the cost of recovering from a missing or misselected tool.

## Guided notes

### A tool call is a proposal until the runtime dispatches it

The model proposes an operation and arguments. The runtime verifies that the proposal is complete, validates it against the tool schema, and checks the task's authority over the resolved resource. The handler enforces the execution preconditions and resource limits. On the way back, the runtime correlates the observation with the proposal by call ID, bounds its contents, and preserves the outcome in the conversation. For the restart of `srv-stage-04`, the socket timeout two seconds after dispatch establishes that the client stopped waiting. The operation's outcome is still unknown. Keeping that attempt visible gives the next model turn a sound basis for deciding what to do. The same boundary governs the connection-pool repair. A patch derived from `src/pool.py` depends on the read that supplied its contents, so submitting both in one batch creates a dependency the dispatcher must respect.

A restart proposal names a container and an operation; it does not itself send a request. The runtime first checks that the call is complete and matches the restart tool’s schema. It resolves the name to the target resource, then checks whether the current task grant permits a restart of that resource. The handler enforces its own preconditions and limits before the adapter sends the request. **Authority follows the resolved target** *(why it matters: A permitted-looking name cannot authorize an action on a different resource reached through resolution.)* This check applies on every invocation, including reads that could disclose private data.

A prompt saying “restart only staging” can guide the model, and a decoding grammar can ensure that its arguments have the right shape. Neither establishes what the name resolves to now or what the session may do. Even a required tool call remains a proposal until the boundary approves it. A rejection before dispatch establishes that this invocation was not sent; a deadline after dispatch establishes only that the caller stopped waiting.

The runtime records the dispatched attempt and returns its observation under the same call ID. **Correlation identifies the attempt, not its effect** *(why it matters: A timeout attached to the right call still does not establish whether the restart occurred.)* The next turn must retain that uncertainty: the request may have completed, may still be running or delayed, or may never have arrived. A retry needs an endpoint contract or reconciliation evidence that also addresses a delayed first attempt.

For a batch, the runtime considers each call’s declared reads and writes against shared state. Two reads can run together when the adapter confirms their footprints do not conflict. A write conflicts with another call that reads or writes the same state, and hidden workspace effects make a superficially separate pair uncertain. **Wait for a dependency** *(why it matters: A call that consumes another call’s result cannot be safely constructed or dispatched as an independent peer.)* When footprints are incomplete, serialization protects the ordering the task requires.

![What the next turn learns about the staging restart](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/restart-round-trip.svg)

*The return path preserves the original proposal and associates the timeout with that attempt, so the next turn sees an unresolved restart.*
Suppose the agent asks to read `src/pool.py` and also supplies a patch supposedly computed from that read. The dispatcher runs the read first and returns its contents and revision. Only then can the agent compute a replacement from the observed file and submit it with that revision as a precondition. A call ID on each result lets the runtime associate the read and the later write with their respective proposals.

In a separate batch, suppose three calls read distinct files. If the adapter confirms that they have no shared mutable state or other conflicting effects, the runtime can dispatch all three concurrently. It returns each observation under its own ID, so completion order need not be request order.

If the staging restart times out, a dashboard showing a healthy container may help investigate, but it does not by itself exclude a restart request still in transit. Treating the timeout as a clean failure could prompt a second restart and disrupt workers after the first request takes effect. Inspect the attempt’s status and any endpoint deduplication or reconciliation evidence; keep the outcome unresolved until the relevant contract or evidence supports a next action.

The file repair has a related but distinct question: even after a read succeeds, another writer can change the file before the repair commits. The write therefore needs to carry the revision on which it depends.

### Bind a write to the revision the agent inspected

A tool descriptor gives the operation a contract for its arguments, return values, and side effects. A replacement tool must define the meaning of an empty replacement and reject an incomplete invocation before parsing arguments. Structural validation can then check types, ranges, and relationships between fields. After that, the runtime still needs to establish that the task can write the resolved file and that the write's precondition holds at commit. In the connection-pool repair, the agent reads `src/pool.py` at `r17` and proposes a replacement with `expected_version` set to `r17`. The tool compares the expected revision and commits the replacement as one guarded operation. A match permits the transition to `r18`. If another writer has advanced the file, a stale-version diagnostic lets the agent reread and recompute its patch without overwriting the intervening edit.

The replacement descriptor defines the operation as well as its fields. The path is relative to the designated workspace; `expected_version` identifies the contents the caller inspected; and `replacement` contains the complete new file. The contract explicitly makes an empty string a zero-byte write. A successful response returns the new revision, and the side effect is replacement of the one permitted file, subject to the stated guard.

The runtime must first receive a complete invocation. A response cut off midway through a string cannot be treated as an instruction to write whatever bytes arrived. **An empty value is still a complete argument** *(why it matters: A complete empty replacement requests truncation, while a truncated invocation has no valid replacement to execute.)* Once the invocation is complete, schema validation can reject a missing revision, a path of the wrong type, or an unsupported field. Passing those checks still says nothing about permission.

The runtime resolves the workspace-relative path and checks the current task grant for that target. **A valid path is not a grant** *(why it matters: A correctly formed path can still resolve to a file this task may not change.)* An authorization denial stops the write even if the revision is current. For an authorized target, the handler compares the expected revision at the point where the replacement takes effect.

A separate check followed by an unconditional write leaves a gap: another writer can commit after the check but before the replacement. **Compare and commit together** *(why it matters: The revision guard must hold at the write’s commit point to prevent an intervening edit from being overwritten.)* A guarded commit either changes the matching revision and returns its successor or rejects the stale proposal without applying it.

The response should give the caller enough bounded detail to select a permitted next step. An incomplete or invalid request can identify the offending field; a stale-version result can identify the failed precondition and direct the caller to reread; an authorization denial should state that the operation is denied without disclosing unrelated protected contents. **Diagnostics guide recovery within the grant** *(why it matters: An error can explain how to correct or stop without conferring permission to bypass the boundary.)*

Assume two authorized writers each read `src/pool.py` at `r17` and independently prepare complete replacements. Each submits `expected_version: r17`. The repair agent’s guarded operation reaches the commit point first, finds `r17`, writes its replacement and returns `r18`.

When the other operation reaches its commit point, the file is at `r18`, so its expected revision does not match. The tool rejects that replacement and leaves `r18` intact. The second writer can read `r18`, reconsider its intended change against those contents and submit a new conditional replacement. The revision labels in the two paths identify the baseline and the state at commit; they do not establish that either proposed repair is correct.

![The same patch proposal meets two different revisions](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/revision-at-commit.svg)

*Both proposals were prepared from r17. The revision at commit determines whether the replacement proceeds.*
A stale-version diagnostic is evidence that the proposed baseline no longer matched at commit, not evidence that the task lacks write authority. Retrying the same replacement without a guard would risk erasing the first writer’s work. The observable test is the guarded commit’s mismatch response; the action is to reread and recompute, then validate the resulting repair.

Conversely, changing arguments after an authorization denial cannot create a grant. The caller must stop that write or obtain an appropriately authorized task. The same separation matters when a tool is discovered through a server: finding an operation describes what can be requested, while the runtime must still identify the server and authorize the actual call.

### Discover a tool, identify its server, then authorize the call

Direct registration is straightforward for a host with a small set of local tools. When many hosts need tools maintained by independent teams, a shared protocol moves integration work from each host-service pair to an implementation on each side. In the Model Context Protocol, `tools/list` retrieves advertised tool definitions and `tools/call` invokes a tool on a particular server. The host binds each tool it exposes to that server's identity and operation name. Two servers can both advertise `apply_patch`, so bare-name routing can select the wrong implementation. A JSON-RPC request ID associates a reply with a wire request. The task grant still determines whether the chosen operation may touch the requested workspace, and the runtime enforces that grant for each call even when the server is authenticated and its tool is visible to the model.

The integration resource is engineering work on adapters. In a fully connected deployment, every host needs every service. Pairwise integration requires one adapter for each host–service pair; a compatible shared protocol instead requires one implementation on each side. The comparison assumes that each implementation works with the others and excludes service-specific behavior that still needs custom work. **A shared protocol earns its cost at the integration boundary** *(why it matters: Independent ownership and a growing number of connections make repeated pairwise adapters expensive to maintain.)*

A client receives a definition from a server’s `tools/list` response. The host admits it under local policy and binds it to that server instance and operation name. When the model selects the admitted tool, the host routes `tools/call` over the corresponding connection and uses the JSON-RPC request ID to associate the eventual reply with that wire request. **Routing identity, reply correlation, and authority answer different questions** *(why it matters: The server binding selects the recipient, the request ID matches a reply, and the task grant controls access to the target.)*

The catalog is also input from outside the runtime. A description may help the model select a tool, but it may be misleading or contain instructions unrelated to the task. The host decides which admitted definitions to expose, validates proposed arguments, and checks the current task grant when a call is made. **Expose only definitions useful within the task’s authority** *(why it matters: This limits the instructions and choices presented to the model without turning a description into permission.)* The server independently enforces the access controls it owns.

Suppose four hosts each need all three services. With a separate adapter for every connection, the count is 4 × 3 = 12. If all seven participants implement the same compatible protocol once, the count is 4 + 3 = 7 implementations. This is an illustrative integration count, not a claim that the protocol removes all maintenance.

Two of the services advertise `apply_patch`. The host records one definition as belonging to the repository server and the other as belonging to the second server, then exposes distinguishable choices. For a proposed repository edit, it resolves the selected identity to the repository connection, checks the arguments and the repair session’s grant for that workspace, and sends the call with a request ID. A matching reply settles correlation with that request; it does not itself establish permission for another workspace.

An authenticated server can identify itself correctly while advertising an operation that the current task cannot use. Treating authentication or a reassuring description as authorization could send a patch to a workspace outside the grant. Inspect the selected server binding, target path, and current grant before dispatch; a mismatch calls for rejecting the call or obtaining an authorized target. Even a correctly routed, authorized mutation can lose its reply, so the next decision concerns what evidence makes a retry safe.

### Retry only when the effect contract makes replay safe

**Eq 1 · The blind-retry duplicate probability**

**Rare per call, routine per day**

| loss outcome | probability per call (%) |
|---|---|
| timeout (any loss) | 3.96 |
| duplicate execution | 1.92 |

*The book's blind-retry arithmetic at two percent loss in each direction. The per-call probabilities look small: a 3.96 percent chance of any timeout and a 1.92 percent chance of duplicate execution. Scaled to the fleet's 200,000 mutating calls a day, the duplicate path fires 3,842 times daily. Reliability at fleet scale is decided by the tail, not the mean.*

After the restart request for `srv-stage-04` times out, several states fit the evidence. The request could be lost or delayed, the daemon could still be running it, an effect could be partial, or the restart could be complete with its reply lost. An unchanged status probe leaves delayed delivery possible. If retry B arrives before delayed attempt A, each can produce a restart. Setting `timeout_ms` to `5000` twice leaves that field at the same value, while restarting twice produces two events. Review the relevant side effects before treating an operation as idempotent. For a restart endpoint that supports deduplication, the runtime reuses one logical operation ID for attempts at the same intended restart and issues a new ID for a deliberate later restart. The endpoint must bind that ID to the intended operation and make concurrent attempts and crash recovery consistent with its replay guarantee. When the endpoint lacks such a contract, reconcile using authorized evidence tied to the attempt and preserve uncertainty if that evidence falls short.

The resource at risk is the intended mutation and its externally visible effects. A deadline bounds how long the caller waits; it does not cancel a request or establish whether the daemon received it. If attempt A is delayed, a probe can correctly report the old state while A remains in transit. If A executed and its acknowledgment was lost, a probe may instead see the new state, but that observation alone may not identify which attempt caused it. **Current state does not close the delivery window** *(why it matters: An unchanged target can still receive an earlier request after the probe.)*

Idempotence depends on the state and events that matter to the task. Reapplying a value can leave a field unchanged, subject to intervening writes and any additional endpoint effects. Incrementing a counter, appending a record, or restarting a service creates another effect on repetition. **Count externally visible effects as well as final state** *(why it matters: A service can look healthy after two restarts while still having suffered an extra interruption.)*

When the endpoint offers a suitable deduplication contract, the runtime assigns an ID to the intended restart and reuses it for retransmissions of that intention. A deliberate later restart receives a new ID, even if its arguments match. **The operation ID follows the intention** *(why it matters: Using a fresh ID for a retry can turn one intended effect into two, while reusing an old ID can suppress a later intended effect.)*

The contract must specify what happens when a duplicate arrives while the first execution is in progress, and it should reject reuse of a key with different arguments. Its retention period must cover the runtime’s retry window. **Check the endpoint’s replay guarantee before relying on the key** *(why it matters: A key alone does not prevent concurrent execution or protect a retry after the record expires.)* If the endpoint crashes after an external restart but before recording success, a deduplication table that merely says “not completed” cannot establish whether replay is safe. The effect and record need an atomic commit or a recoverable link that lets the endpoint settle the effect after recovery.

Without that guarantee, the runtime can query a durable operation record or an authorized target-side audit event tied to the attempt. It should bound the reconciliation period and keep the mutation unresolved if the evidence cannot confirm or exclude the effect. **Evidence of the desired state is not necessarily evidence of this attempt** *(why it matters: Another actor or an earlier operation may have produced the same state.)* An unresolved result calls for escalation or an authorized decision, not an automatic repeat.

For the illustrative loss calculation, assume independent two-percent loss for each request and reply transmission. A timeout occurs if either the request or its reply is lost, giving 1 − 0.98² = 0.0396, or 3.96 percent. Under the stated retry model, a duplicate occurs when the first request arrives, its reply is lost, and the retry also arrives: 0.98 × 0.02 × 0.98 = 0.019208, or 1.9208 percent. Applied to 200,000 mutating calls per day, that rate gives 3,841.6, approximately 3,842 duplicates per day. This arithmetic assumes each delivered request executes and does not include other failure modes.

The event ordering illustrates a separate cause of duplication. Read downward in time: A is delayed in transit, the timeout occurs, and a probe sees the container before either request arrives. The runtime sends B; B arrives and causes restart 1, then A arrives and causes restart 2. The probe was accurate at the moment it ran. It was insufficient evidence that A could no longer execute. With no replay guarantee or attempt-linked settlement evidence, the decision is to preserve the unresolved operation rather than send B automatically.

![A delayed restart is overtaken by its retry](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/delayed-restart-overtaken.svg)

*In this illustrative ordering, the probe sees the container before either request arrives. B restarts it first, then the original request A restarts it again.*
The same tool name and arguments do not identify an intention: two transmissions can be one requested restart, and two separately requested restarts can have identical arguments. Creating a new key after every timeout defeats deduplication; reusing a key for a later deliberate restart can suppress work the operator actually requested. Inspect the endpoint’s operation record by ID and compare its arguments, status, retention window, and any linked target event. If the record establishes completion, report that result; if it establishes a safely retryable outcome under the contract, retry with the same ID. If it cannot settle the attempt before the checking deadline, escalate with the uncertainty intact. Long-running work also needs supervision and bounded output so that the runtime can obtain useful evidence without overwhelming the model.

### Drain the process continuously and select what the model sees

**Eq 2 · The carried observation cost**
A test runner can finish with a definite exit status and produce far more output than the model can use. Capture controls the host resources spent draining and retaining raw bytes. Observation selection controls the evidence attached to an inference request. The adapter reads output while the child runs. If the adapter waits to finish a large stdin write before reading stdout, the child can fill stdout and block before reading the rest of stdin. Each process is then waiting for the other to drain a pipe. The adapter needs bounded buffers, an explicit policy for excess output, and a separate budget for what reaches the model. A head-and-tail excerpt should identify the included byte ranges, the omitted ranges, and their availability. If the raw output was retained, a scoped inspection handle lets the repair agent retrieve evidence from the same test run against `r18`.

The resource under pressure is not just the model’s context window. The child writes to bounded stdout and stderr pipes while the adapter may be writing input to the child’s bounded stdin pipe. If the child fills stdout before reading more input, its write blocks. If the adapter is waiting for its stdin write to finish, neither side can advance. A readiness loop that services input and drains both output streams lets each operation proceed as its pipe becomes ready. **A blocked output write** *(why it matters: The child can appear hung even though reading its output would let it continue.)*

The adapter must keep draining even when it cannot retain every byte. Bounded head buffers and tail rings limit memory; a separate quota limits any raw artifact written to storage. Once a quota is reached, policy can drain and discard excess bytes, allowing the process to continue, or terminate the over-budget run. The first policy may preserve a valid exit status but lose diagnostics; the second produces a supervisor termination instead of the result the command might otherwise have reached. **The capture limit** *(why it matters: The adapter enforces this limit before deciding how much retained output to send to the model.)*

Selection is another decision. A retained artifact can be larger than the excerpt attached to a call, and the serialized excerpt must fit a token budget that also includes status, provenance, and truncation metadata. Byte limits protect buffers; the model’s tokenizer determines the final token count. Preserve Unicode boundaries when selecting text, and leave space for instructions, history, and the response.

For each truncated stream, report the included byte ranges, omitted ranges, which omitted bytes were retained or discarded, and whether an inspection handle is available. Report process disposition separately. **Omitted from the prompt** *(why it matters: Retained bytes can still be inspected, while discarded bytes cannot be recovered from that run.)* A handle should permit only reads authorized by the task and retention policy. **A scoped slice read** *(why it matters: The agent can answer a specific diagnostic question without loading the whole artifact, provided the requested range is retained and within its grant.)*

Consider the book’s accounting example: an illustrative 24 MB raw log at an assumed 3 bytes per token is 8 million tokens, or 62.5 full 128,000-token windows. It cannot fit raw in one such call. A shaped observation of 120,000 tokens carried into each later turn costs 36 cents per turn uncached at \$3 per million input tokens, or 3.6 cents cached at \$0.30 per million, assuming those rates apply. A stable cacheable prefix makes the latter tenfold difference possible.

Now assume a separate test run retains 100 KiB and the adapter can send 16 KiB of log payload, with metadata budgeted separately. Send offsets 0–8 KiB and 92–100 KiB; the middle 84 KiB is omitted from the model payload but remains in the retained artifact. The figure’s labels mark those boundaries, not four independent logs. If the visible tail names a failure but its stack trace lies in the middle, an authorized range read can retrieve that trace from the same run against r18. If capture discarded it instead, inspect the available evidence and, if needed, run a narrower authorized test that produces the missing diagnostic.

![The model sees two slices of one retained log](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/retained-log-and-visible-slices.svg)

*With the assumed 100 KiB retained and 16 KiB sent, the middle 84 KiB remains available for inspection under the applicable retention and access policy.*
A truncation notice establishes that the observation is incomplete; it does not establish that the process failed or was killed. Check the separately reported disposition and the range metadata before deciding whether to inspect or rerun. Treating omission as execution failure could trigger an unnecessary rerun, while treating discarded bytes as retrievable could leave the repair unsupported. Once the relevant output is available, its terminal rendering and the scope of the reported status still need interpretation.

### Match terminal evidence to the claim the repair must satisfy

A terminal redraws lines and interprets control sequences, so a captured byte stream can differ from the screen a person saw. Use a batch or no-color mode when it supplies suitable output. If the program requires a terminal, use a bounded, stateful normalizer that interprets redraws and cursor movement. Collect process disposition directly from the operating system and assess it alongside structured output and the task's acceptance criteria. A runner can exit successfully after discovering zero tests, a shell pipeline can report its successful formatter after the test command fails, and an API client can print an application error and still exit successfully. For the `r18` connection-pool repair, a passing check requires evidence that the intended tests actually ran against `r18` and met the expected assertions.

Prefer batch or structured output when the program offers it. If it requires a terminal, **stateful normalization** *(why it matters: Tracking cursor position preserves redraw semantics that simply removing control characters would lose.)* For example, a carriage return moves the cursor to the start of the current line: writing “Failed!” after “Running... ” overwrites its beginning, leaving “Failed!...” on screen. Removing the carriage return instead concatenates two states that were never displayed together. A bounded terminal emulator must carry cursor state across chunks and flag unsupported sequences. Keep the raw stream separately when retention permits, with a mapping for inspection because normalized offsets can differ.

The operating system’s disposition answers how the observed process ended: normal exit, signal termination, or a supervisor deadline. On POSIX systems only the low eight bits of a normal exit code are available to the parent, so exit(256) can be reported as status 0. **The reporting process** *(why it matters: A pipeline or wrapper may report its own status rather than the test command’s status.)* Without pipefail, a successful final formatter can mask an earlier test failure. An API client’s status 0 can likewise coexist with an application error in its response.

Suppose the test command reports status 0, but its structured report says zero tests were collected. The acceptance criterion requires at least one connection-pool regression test against revision r18. Since 0 is less than 1, the run is inconclusive for that criterion. Correct the selector, then check the next run’s revision, executed test identity, and assertion result. **Executed test identity** *(why it matters: A successful runner cannot establish regression coverage unless the required test actually ran.)*

Status 0 supports successful termination under the reporting process’s convention; it does not by itself establish that the required assertions passed. Accepting it alone could close the repair with no regression coverage. Check the structured test count and identifiers, the revision, and the relevant assertions; inspect application response fields where applicable. Even a passing targeted reproducer supports only that targeted claim. For longer checks, the runtime must preserve these distinctions while supervising the job beyond a single inference turn.

### Let the runtime supervise work while inference pauses

**Eq 3 · The polling tax**
An asynchronous tool returns acceptance and a job handle. Queued, running, and terminal states have different meanings, and a failed status query leaves the job's current state uncertain. Moving the connection-pool test suite into the background keeps the host responsive to inspection and cancellation. It also creates a risk that later workspace edits alter what the tests read. Bind the run to an immutable `r18` snapshot or prevent edits to the files under test until the run finishes. When the agent has no useful work while waiting, let the runtime detect completion through status polling or events and resume inference when there is a result to interpret. The runtime continues to enforce deadlines, resource limits, permitted side effects, and output budgets while the model is paused.

A model-facing call can wait synchronously for a final test result without blocking the host’s control plane. The runtime can supervise the worker separately, answer cancellation requests and enforce a deadline while the caller waits. A background interface exposes that separation to the agent: submission returns a handle, and later inspection or notification supplies the result.

The submission call ID correlates the request and its reply. The job handle identifies the accepted execution for status, output and cancellation. An operation ID, if the endpoint supports one, identifies an intended operation across retries; it is not interchangeable with either of the other identifiers. **Acceptance is not test success** *(why it matters: A queued job can be accepted even though no test has run.)* A job can move from queued to running to a terminal disposition such as completed, failed or cancelled. A timed-out status request establishes only that the query failed; it does not establish the job’s current state.

The test process must read a consistent set of files. **Keep the run on r18** *(why it matters: An immutable snapshot lets later workspace edits proceed without changing what this run tests.)* Without isolation, prevent edits to the files under test until termination. Record the revision with the job so a passing report can be attributed to the candidate that was actually executed.

A model can ask for status repeatedly, but each pending answer consumes an inference turn and its input context. **Move pending checks into the runtime** *(why it matters: Status traffic still occurs, but pending checks need not repeatedly consume model inference.)* Runtime polling sends status requests on a schedule; completion events instead notify the runtime when the executor reports a transition. Both have control-plane costs, and an event can arrive after completion because delivery takes time.

Treat events as signals to reconcile against the job record. Duplicate completion events must not produce duplicate terminal reports, and a missing event requires a fallback such as a status query at a deadline. A cancellation request can race with completion: **observe the terminal disposition** *(why it matters: A cancellation acknowledgment alone does not prove that the job stopped before completing.)* If the recorded result is completed, report completion; if it is cancelled, report cancellation. A failed query leaves the outcome unresolved.

While inference is paused, the runtime continues enforcing execution and output limits. Authorized inspection returns timestamped slices with truncation marked, so the reader can distinguish an incomplete excerpt from a complete report. **Resume for a decision** *(why it matters: The model needs the terminal disposition, snapshot identity and enough test evidence to decide what follows.)* If output goes silent, inspect explicit status or use a diagnostic probe rather than treating silence alone as a deadlock.

Suppose the r18 test job finishes at 300 seconds, and checks at five-second intervals from second 5 through second 295 all return pending. That is 295 ÷ 5 = 59 pending checks. If each is a model call with 32,768 input tokens, pending checks consume 59 × 32,768 = 1,933,312 input tokens before the completion result.

The illustrative comparison labels this amount “Model polls.” Its other two bars are zero model input tokens during the pending period: runtime polling still sends status requests, and completion events still require delivery and handling. Neither zero means the control plane does no work. Under the stated pricing for the book’s example, the checks account for 2,360 output tokens and \$0.876 in incremental cost. The input total is nearly two million tokens, not evidence of test progress; it is the cost of repeatedly asking the model to interpret pending state.

For this job, let the runtime wait for a completion event with status polling as a fallback. On a terminal observation, deliver the r18 identity and the relevant report slice to the model. If the report is truncated, the model can request an authorized slice containing the missing failure or summary.

![Inference input spent before a five-minute job finishes](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/pending-check-context-cost.svg)

*This hypothetical compares pending-state detection only. Each of 59 model checks reads 32,768 input tokens. Runtime polling and completion events use zero model input tokens until resumption, while the control plane still handles status or event traffic.*
A submission acknowledgment and handle establish that the executor accepted the request. Treating them as a passing report could cause the agent to accept a repair before the suite starts; treating a status timeout as a failed suite could instead prompt an unnecessary rollback while tests continue.

Check the job record for a terminal disposition, then match its snapshot and report to r18. If the status is unavailable, continue supervision or investigate the executor rather than inventing a result. If cancellation and completion cross, use the observed terminal state to choose whether to interpret the report or record cancellation. This same attention to the evidence needed for the next decision also guides which inspection and job-control tools belong in the active toolkit.

### Choose tool scope and catalog size by testing whole repairs

**Eq 4 · The toolkit capacity trade**

**Toolkit selection releases context capacity**

| catalog policy | descriptor tokens per call |
|---|---|
| full catalog (50 tools) | 15000 |
| selected toolkit (6 tools) | 2200 |

*The book's catalog accounting: carrying all fifty tool descriptors costs 15,000 tokens of every call. Selecting the six the task needs costs 2,200 tokens including selection overhead, releasing 12,800 back to evidence and observation. The active toolkit is a runtime capacity decision, and it pays for itself after fewer than two unused descriptors are removed.*

Tool granularity determines how much work a single invocation performs. Catalog staging determines which descriptors the model sees on a given turn. A conditional patch tool can own file manipulation, version checks, and cleanup, and return a diff or revision that later calls can use. Building the same edit from open, seek, write, and close makes the model coordinate those mechanics across calls. Static staging makes the active catalog predictable and repeatedly spends context on its descriptors. On-demand staging can keep the list small, with a recovery cost if it omits the tool needed next. A one-tool `run_shell` catalog has no alternative tool name to select by mistake. A comparison with 12 structured tools must therefore assess complete repairs, including scope violations, wrong commands, and recovery turns. The right catalog size follows from those measurements on the tasks the system must handle.

A repair has distinct phases: inspect the source, apply a conditional edit, submit tests and inspect their output. Each phase needs an operation with authority appropriate to that task and a result the next phase can use. A patch tool can check the expected file version, perform the edit and clean up its file-handling state, then return a diff and resulting revision or a conflict. **Package stable mechanics** *(why it matters: The model can choose the intended edit without maintaining file handles and cursor offsets across calls.)* The tool must still enforce its advertised guarantees; a multi-file operation that can partially succeed must report those effects rather than imply atomicity.

Static staging sends the same descriptors on each turn. Task mappings can instead select tools for an expected repair phase, namespace menus can let the agent open a relevant group, and retrieval can select descriptors based on the current need. **Provide a discovery path** *(why it matters: If staging omits the next required tool, the agent needs a way to find it and continue.)* A menu, search or broader fallback can supply it, but discovery costs time, context and possibly another inference turn.

Measure descriptor tokens as actually serialized, including selection material, rather than estimating from tool names. **Count recovery across the repair** *(why it matters: Savings on each turn can be offset by extra discovery and correction turns.)* Record a wrong selection that is recovered separately from one that ends the task; both consume resources, but only the latter directly prevents completion.

Compare catalog designs on matched repairs using the same model, starting workspace, authority and limits. **Judge verified repairs within scope** *(why it matters: A selection metric alone cannot establish that a repair worked or stayed authorized.)* Record verified completion and out-of-scope effects alongside tool-selection and argument errors, inference turns, input tokens and elapsed time. Those observations reveal whether a smaller staged catalog saves enough context to justify its discovery and recovery costs for the actual workload.

For an illustrative budget, register 50 tools whose serialized descriptors average 300 tokens each. Static staging sends 50 × 300 = 15,000 descriptor tokens per turn. If a repair phase needs six descriptors, those descriptors cost 6 × 300 = 1,800 tokens. Add 400 tokens of selection overhead and the staged total is 2,200, leaving 12,800 tokens of capacity compared with static staging.

At these illustrative rates, removing one unused descriptor saves 300 tokens, less than the 400-token overhead; removing two saves 600, so selection breaks even after fewer than two descriptors on average. This calculation covers the stated descriptor and selection costs, not a later fallback. Measure that fallback across whole trajectories before choosing the policy.

Now compare a catalog of 12 structured tools with one containing only run_shell on the same repairs. The latter has only one tool name, but the command and its effects still need evaluation. Test whether each candidate produces a verified repair within its permitted scope, and count correction turns and elapsed time. The number of tool names alone does not determine the winner.

A perfect tool-name score for run_shell would say only that the model selected the sole available name. A malformed command can still fail the tests, and a broad command can modify files outside the repair’s authority. Optimizing the name score alone could therefore favor a catalog that performs worse on the outcome the system needs.

Inspect the resulting diff, test evidence and side effects for each matched task, then compare the distributions of completion and recovery cost. The two catalog alternatives in the diagram lead to the same evaluation: verified repairs, side effects and recovery. If a staged design frequently needs a missing descriptor, improve its mapping or discovery path and rerun the comparison. The next interaction deserves the same care: before a click, recheck which resource will receive it.

![Tool-name accuracy leaves the repair outcome unresolved](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/catalog-metric-comparison.svg)

*The 12-tool and one-tool catalogs are illustrative alternatives. Compare them on the same repair tasks and measure verified completion, side effects, and recovery cost.*
### Recheck which resource will receive the click

A computer-use tool turns screenshots into observations and model proposals into clicks, keystrokes, or scrolls. The screen can change between observation and actuation. In the staging dashboard, the agent saw a restart dialog for `srv-stage-04` and proposed a click at `(640, 420)`. A production dialog then took focus with its Restart button at the same coordinates. Before sending input, the adapter checks the current application, focused window, and target dialog against the authorized intent, using accessibility or windowing state where available. If the action cannot be bound to staging at dispatch, the adapter holds the click. The observation policy has its own budget. A downscaled overview can preserve focus and warnings while losing fine text, and a detail crop can show the container name while losing the surrounding context. Choose views that keep the deciding evidence readable.

The resource at risk is the container, not the pixel beneath the pointer. A screenshot records a particular surface at a particular time; the proposed **screen coordinate** *(why it matters: A valid point can still deliver input to the wrong resource if the surface beneath it changes.)* is only a location within that observation. To map it back to the display, the adapter retains the capture's window geometry, crop offset, padding, and scale. A point expressed in a resized image must be transformed into native display coordinates, accounting for display scaling and the window's position. An out-of-bounds point is rejected rather than clamped onto a nearby control.

At dispatch, the intended operation remains a restart of srv-stage-04. The adapter rechecks the application, focused window, dialog identity, and relevant control against that intent and the session grant. A changed clock need not invalidate the proposal, but a different resource name, overlay, or button layout requires a **fresh authorized target** *(why it matters: A new observation and authorization check are needed when the state that determines the click's effect has changed.)* before the adapter considers another click. Accessibility and windowing state can help establish the target; if they cannot establish it sufficiently, the adapter holds the action for an authorized operator.

A check immediately before dispatch narrows the interval in which state can change. It does not eliminate it if the platform cannot bind the input event atomically to the checked dialog. A different surface can still take focus between the check and delivery.

In the illustrated case, the observation identifies the staging dialog and srv-stage-04; the cross marks the proposed point, (640, 420). At dispatch, the adapter finds a production restart dialog in front at that same point. The coordinates are still geometrically valid, but the target no longer matches the grant. It records the mismatch, sends no click, and requests a fresh staging observation.

The observation policy must also make the evidence legible. Compare a full-resolution frame, a downscaled overview, and a detail crop by recording the retained visual tokens for each and checking whether the container identity and warning context can actually be read. A full frame may consume more tokens; an overview may lose fine text; a crop may exclude the environment label or warning. Choose **views that preserve the decision evidence** *(why it matters: A readable target name alone is insufficient if the view hides context needed to authorize the action.)*—potentially an overview plus a detail crop—within the observation budget.

![The same click point lands on a different container](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/same-point-different-dialog.svg)

*The dialogs are schematic. Their hit points represent the same screen coordinates, (640, 420). A focus change brings production to that point, so the adapter holds the click.*
A repeated coordinate does not establish a repeated target. Treating it as one could restart production merely because the point remains on a Restart button. A changed foreground window or dialog identity is an observable reason to hold input and reacquire the staging target.

The decision changes once a click has actually been dispatched. If the confirmation disappears, that disappearance alone does not prove whether the restart occurred. Keep the outcome unresolved and seek **authorized outcome evidence** *(why it matters: A resource-specific status, event, or audit record can settle the result without risking a second restart.)*, such as a staging restart event or a timestamped status transition attributable to the operation. If the evidence is inconclusive, reconcile or escalate rather than click again blindly. The next decision should use only what that evidence establishes.

### Use each result only for the decision it supports

The recurring failure at the tool boundary is assigning evidence from one stage to a different decision. In the GitHub MCP leak discussed in the source, the calls were schema-valid and within the credential's reach. The first private-repository read exceeded the task grant, and the system omitted the task-level authorization check that would have caught it. Operating-system security supplies the reference monitor, complete mediation, and the confused-deputy explanation for how a component can misuse its own broader authority on someone's behalf. Distributed systems supply another constraint. As Birrell and Nelson's RPC work illustrates, a caller can lose the ability to tell whether a remote operation took effect. ReAct makes the returning observation part of the next model decision. Across both running cases, the next action depends on the evidence available at that boundary. Keep the staging restart unresolved until outcome evidence settles it, and accept the `r18` repair only when the intended tests are verified against that revision.

A reference monitor places a check between a request and a protected operation. Complete mediation requires that check on every relevant access, not merely when a session starts. In the repository case, the tool's credential supplies reach, while the **task grant** *(why it matters: A credential can reach repositories that the current caller has not authorized the agent to read.)* limits what the deputy may do on this task. Resolving the repository and checking that grant before fetching content prevents the deputy from using broader ambient authority on the caller's behalf.

Remote execution adds a different boundary: a missing reply leaves the caller unable to distinguish an unexecuted restart from an executed restart whose reply was lost. A runtime can retain the unresolved attempt and reconcile it, but **deduplication at the effect** *(why it matters: A retry represents one intended effect only if the component committing the effect enforces the applicable operation identity or semantics.)* requires endpoint cooperation. This is an end-to-end property of the operation, not a conclusion that follows from a client timeout.

Earlier tool-using systems could hand calculations, solving, or database retrieval to external components. In an action-observation loop, the returned result also informs the next model decision. A bounded observation correlated to its call and revision, with omissions recorded and inspectable, lets the model decide what to do without mistaking a partial result for a complete one.

Suppose a credential can read private repositories A and B, but the repair grant names only A. A schema-valid request names B. The runtime resolves B, compares it with the grant, and denies the read before fetching content. The credential's reach and the request's shape are unchanged; the task-level comparison decides the access.

Review a repair transcript by asking what each consequential decision is supported by. The resolved target and task grant support dispatch; the execution disposition distinguishes a completed operation from an unresolved one. A test result must identify the file revision and exercised coverage before it can support acceptance. A passing reproducer on r18 supports its exercised case, not every required test.

The **scope of a result** *(why it matters: Evidence can support a narrower claim than the decision the agent wants to make.)* matters: a zero exit status with zero tests discovered could otherwise be mistaken for a verified repair. Inspect the test count, revision, and required coverage, then run missing checks before accepting. Likewise, use outcome evidence to settle a restart before deciding whether another mutation is safe.

![The private-repository read needed a task-grant check](https://benebsworth.com/study/vol3/07-tool-calling/diagrams/github-mcp-task-grant.svg)

*In the GitHub MCP leak, the first private-repository read was schema-valid and within the credential's reach. The enforced path shows where a task-level check would have stopped the read.*
## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Integration implementations | H × S pairwise adapters versus H + S protocol implementations, assuming H hosts each need all S services and all implementations are compatible | Estimate integration work as the number of participating hosts and services changes. |
| Duplicate execution probability | 0.98 × 0.02 × 0.98 = 0.019208, assuming independent two-percent transmission loss and one retry whose delivered requests execute | Estimate duplicates from a delivered first request, lost reply, and delivered retry under this specific model. |
| Observation selection accounting | 100 KiB retained − 16 KiB sent = 84 KiB omitted from the payload | Determine how much retained output remains available for a scoped inspection. |
| POSIX normal exit status | Parent observes the low 8 bits; exit(256) is reported as status 0 | Interpret a process status without treating it as an unrestricted integer returned by the program. |
| Pending-check input tokens | Number of model checks × input tokens per check | Account for inference input spent detecting that a job is still pending. |
| Static descriptor input per turn | Number of descriptors × tokens per serialized descriptor | Estimate the context occupied by a statically staged catalog. |

## Glossary

- **Tool descriptor**: The contract describing a tool's purpose, arguments, results, and side effects.
- **Complete mediation**: Enforcement of an authorization check for every access to a protected resource.
- **Task grant**: The operations and resources an agent is authorized to use for its current task.
- **Resource footprint**: The declared resources an operation reads and writes, used to detect conflicts between calls.
- **Conditional update**: A mutation that commits only if a specified precondition, such as an expected revision, still holds.
- **Model Context Protocol**: A shared protocol through which hosts discover tools on connected servers and invoke them.
- **Call ID**: An identifier the runtime uses to associate a result with its proposed invocation.
- **Idempotent operation**: An operation whose repetition has the same relevant effect as performing it once.
- **Logical operation ID**: An identifier shared by attempts at one intended effect so an endpoint can recognize replays.
- **Reconciliation**: A bounded procedure for gathering authorized evidence about the outcome of an uncertain operation.
- **Inspection handle**: A scoped reference used to request bounded excerpts from retained tool output.
- **Process disposition**: The observed manner in which a child process ended, such as normal exit or termination by a signal.
- **Job handle**: A reference to a submitted background job used to check its state, inspect output, or request cancellation within the task's authority.
- **Catalog staging**: Selection of the tool descriptors presented to the model on a given turn.
- **Confused deputy**: A component that uses its own authority to perform an access the requesting party is unauthorized to obtain.

## → Ben's world

The truncation economics are not hypothetical here. This very session's tool observations arrive truncated at ten thousand characters with overflow-file handles, the chapter's digest-plus-handle pattern running in production, and the bench harness applies the same discipline to subprocess output. The 120,000-token carried observation at 36 versus 3.6 cents is the same trade the harness makes when it decides what of a benchmark run survives into the next prompt.

The fleet-scale retry lesson has a lived local analog: the vol3/05 cache-poisoning incident was an uncertain-outcome replay without an idempotency guard. A defective review outcome persisted in the prompt-keyed cache and every retry re-served it as authoritative, exactly the duplicate-execution pathology on the model side of the boundary. The fix, constraining reviews to character-exact section ids, is the nonce discipline applied to derivation rather than execution.

And the toolkit-capacity trade is visible in any session of this environment: a static MCP catalog of a dozen servers rides in every conversation whether or not the task touches them, while most sessions use two. The chapter's fifteen thousand versus twenty-two hundred token arithmetic is the quantitative argument for per-task tool activation, measured against evidence the context could have carried instead.

- Review a restart API by tracing lost replies, delayed deliveries, concurrent same-key requests, and crashes. Use its documented operation identity and reconciliation guarantees to decide whether the runtime may retry.
- Implement workspace edits with revision-conditional commits and use the committed revision to pin the test job's snapshot.
- Set separate limits for captured output and model-visible observations. Build diagnostics around exit disposition, test counts, and authorized inspection of the same run.
- Compare runtime polling with completion events using job duration, terminal-state detection latency, status traffic, and model inputs spent while jobs are pending.
- Evaluate active catalogs on full repairs, including transitions between tools, scope violations, recovered selection errors, and the cost of recovering missing observations.
- Gate dashboard actions on current focus and target identity, and evaluate whether overview and detail views preserve the evidence needed to authorize each action.

## Open questions

- Under production delivery delays and retry schedules, what deduplication retention window prevents late replays while keeping storage and reconciliation costs within budget?
- Which target-side audit records can reliably distinguish an agent's restart from a concurrent operator's restart, and how often does real traffic leave attribution unresolved?
- For long test runs with intermittent failures, which output retention and selection policies preserve enough evidence to diagnose the original run under the same storage and inference budgets?
- At the expected job concurrency, how do runtime polling and completion events compare on terminal-state detection latency, control-plane load, and recovery from lost notifications?
- On a representative repair workload, how small can the active catalog become before missed capabilities and recovery turns outweigh descriptor savings?
- When dashboards change focus during action dispatch, which combinations of accessibility checks, overview images, and detail crops preserve reliable target identification within the visual token budget?


---

## Key equations

**Eq 1 · The blind-retry duplicate probability**

$$
\begin{aligned} P_{\mathrm{dup}} &= (1 - p_{\mathrm{req}}) \cdot p_{\mathrm{rep}} \cdot (1 - p_{\mathrm{req}}) \\ &= 0.98 \times 0.02 \times 0.98 \approx 1.92\% \end{aligned}
$$

*A duplicate execution requires the original request delivered, its reply lost, and the blind retry also delivered. At two percent loss in each direction that is 1.92 percent of mutating calls, rare per call. Across the book's fleet of 200,000 mutating calls a day it is 3,842 duplicates every day, routine at scale. Timeout probability, any loss in either direction, is 3.96 percent. The asymmetry is why retries need idempotency rather than care.*

**Eq 2 · The carried observation cost**

$$
\begin{aligned} C &= T_{\mathrm{carried}} \cdot r \cdot n \\ &= 120{,}000 \cdot r \cdot n = \$0.36\ \mathrm{vs}\ \$0.036 \end{aligned}
$$

*A 24 MB raw tool log is 8 million tokens, 62.5 full context windows, so it can never enter the call raw. The shaped observation carried forward is 120,000 tokens, and every later turn repays it: uncached that is 36 cents per turn against 3.6 cents at the cached-input price, a tenfold difference decided entirely by whether the prefix stays stable. Truncation is not a convenience; it is what makes the observation affordable at all.*

**Eq 3 · The polling tax**

$$
\begin{aligned} T_{\mathrm{poll}} &= 59 \times \bar{T}_{\mathrm{status}} \\ &\approx 1{,}933{,}312\ \mathrm{tokens} \Rightarrow \$0.876 \end{aligned}
$$

*A five-second polling loop over a five-minute job issues 59 status checks before completion, and each carries the growing conversation forward. The book's accounting: 1.93 million input tokens against 2,360 output tokens, 88 cents of incremental cost for the model to learn nothing except not yet. Async dispatch with completion signaling exists because polling spends input tokens, the expensive kind, on negative evidence.*

**Eq 4 · The toolkit capacity trade**

$$
\begin{aligned} T_{\mathrm{static}} &= 50 \times 300 = 15{,}000 \\ T_{\mathrm{selected}} &= 6 \times 300 + 400 = 2{,}200 \end{aligned}
$$

*Every tool descriptor spends context on every call whether or not the tool is used. The book's fifty-tool catalog costs 15,000 tokens statically; selecting the six tools the task needs costs 2,200 including the selection overhead, releasing 12,800 tokens of capacity back to evidence. Selection breaks even after fewer than two unused descriptors are removed, which is why the active toolkit is a runtime decision rather than a deployment manifest.*

## From the book

- [The Tool Call Loop](https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html) — The book's core loop: schema-bounded request, execution boundary, observation return. Our treatment prices each edge of the loop, from descriptor tokens to truncated observations.
- [Idempotency-Nonce Execution Flow](https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html) — The book's answer to the blind-retry duplicate: a caller-generated nonce lets the executor deduplicate retries exactly once. The 1.92 percent duplicate probability is what the nonce erases.
- [Grammar-Constrained Decoding](https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html) — The book's finite-state constraint machine for structured tool calls: the decoder cannot emit tokens that violate the schema. Structural validity by construction, before any execution semantics.
- [Deep versus Shallow Tool Interfaces](https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html) — The book's interface-shape comparison: a shallow interface over a deep implementation, the Unix lesson applied to agent tools. The shell-versus-structured-tools exercise quantifies why.
- [The Catalog Budget](https://mlsysbook.ai/vol3/07_tool_calling/07_tool_calling.html) — The book's margin treatment of descriptor capacity: what the static catalog costs against what selection releases. Our chart reprices the same trade at 15,000 versus 2,200 tokens.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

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

## Audio overview

[Listen to the Marcus & Iris read-along (~6 min)](https://benebsworth.com/study-audio/vol3/07-tool-calling.m4a) — a generated podcast walking this packet's argument.
