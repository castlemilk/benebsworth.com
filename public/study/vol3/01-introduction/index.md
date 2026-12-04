---
title: "Introduction — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/01_introduction/01_introduction.html"
canonical_url: "https://benebsworth.com/study/vol3/01-introduction/"
---

# Introduction: Study Packet

A repository-repair agent is correct on 99 percent of its steps and runs for 100 unchecked turns. What fraction of tasks succeed, and which lowers cost per accepted task more: halving the token price or raising acceptance from 40 percent to 60 percent?

*Working through [Introduction](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html), chapter 1 of Machine Learning Systems volume III by Vijay Janapa Reddi and collaborators (CC BY-NC-SA 4.0).*

## Thesis

When all 100 unchecked turns must be correct, each turn is independently correct with probability 0.99, and there is no recovery, **the product of error rate and horizon decides the answer** *(why it matters: At 1 percent error over 100 turns the exposure product is 1.0 and only e to the minus 1, about 37 percent, of tasks survive; the same product at 10 turns leaves 90 percent.)*: about 36.6 percent succeed. For the cost question, halving the token price beats raising acceptance from 40 to 60 percent only when tokens account for more than two-thirds of the attempt cost; the repair harness sits just below that share, so [the acceptance gain wins narrowly](#fig-repair-cost-options). Both numbers are properties of a loop the runtime governs. The model only proposes actions inside it; the runtime bounds what each turn can change, catches mistakes while they can still be corrected, and requires independent evidence before it accepts the patch. [Calculate the compounding](#fig-unchecked-repair-curve) first, then price the levers.

> **note: Reading the marks**
> Amber dotted phrases carry why-it-matters cards. Hover, tap, or tab to them to open the consequence or boundary they mark; the cards sometimes link to the figure that settles the question.

### What makes a patch an accepted repair?

A predictive service returns a score to application code. A conversational assistant can propose an edit to the connection-pool locking logic, leaving the engineer to apply it and check the result. An agentic repair system delegates those steps to a runtime that can inspect a working copy, authorize edits, run tests, and decide whether the result meets the task contract. These arrangements coexist because they delegate different work. SWE-bench evaluates repository repair on instances drawn from real GitHub issues. Its evaluation boundary is the candidate patch applied to the repository, followed by the unit and integration tests from the fix. The model is denied direct access to those evaluation tests. That protocol supplies a concrete meaning for acceptance on those instances.

In a predictive service, application code supplies the input and decides what to do with the returned score. In a conversational repair, the engineer supplies the issue and relevant context, chooses whether to act on the proposed patch, applies it, and interprets the checks. The same foundation model can participate in either a conversation or an agentic workflow; its deployment determines who has authority to act.

Production traffic shows how quickly the delegated arrangement is overtaking isolated prompts. Across a multi-provider inference gateway serving more than 200,000 production teams, **the share of requests ending in a tool call nearly doubled in six months** *(why it matters: Measured on the Vercel AI Gateway production index: tool-calling requests rose from 11.4 to 22.2 percent of requests between October 2025 and April 2026 across more than 200,000 teams.)*, and because each tool-using turn carries accumulated history and environment output, those 22.2 percent of requests already consumed 58.9 percent of all production tokens, about five times as many tokens per request as calls without tools. Nor did cheaper tokens shrink the bill: over the following five months the average price per token fell 57 percent while usage climbed nearly eightfold and pulled total spend to 3.4 times its April level. The price mechanism expands the loop it feeds, which is why this chapter prices the loop rather than the call.


**Cheaper tokens, more agentic volume**

| month | token usage | total spend | price per token |
|---|---|---|---|
| 2026-04-01 | 100 | 100 | 100 |
| 2026-05-01 | 120.3 | 143.3 | 119.1 |
| 2026-06-01 | 154.6 | 182.3 | 117.9 |
| 2026-07-01 | 245.2 | 249.6 | 101.8 |
| 2026-08-01 | 388.2 | 303.5 | 78.2 |
| 2026-09-01 | 790.8 | 342.7 | 43.3 |

*Monthly production token usage, total inference spend, and average price per token across 200,000+ teams on a multi-provider inference gateway, each indexed to 100 in April 2026. Price falls 57 percent while usage climbs nearly eightfold and pulls spend to 3.4 times. Measured data from the Vercel AI Gateway production index.*

In the delegated workflow, the user supplies the repair objective and the runtime closes the loop. It selects observations to send to the model, checks proposed actions against its permissions, dispatches allowed tool calls, and uses their results to decide what to do next. The **delegated control loop** *(why it matters: The runtime takes over tool execution and result checking that the engineer otherwise performs between model responses.)* can still return a patch for human review, but the model's text alone does not execute an edit.

Tests available to the repair agent can guide diagnosis and iteration. The evaluator-controlled tests serve a different purpose: on the described SWE-bench instances, they judge the candidate after application without being directly exposed to the model. An **independent evaluation boundary** *(why it matters: Passing the evaluator's tests supplies evidence for acceptance beyond the agent's own report.)* does not make an acceptance rate universal: the rate describes the particular issue population and checks used.

Suppose the assistant emits a patch that reverses mutex acquisition order in two connection-pool methods. At that instant the engineer can review the text, but the working copy is unchanged. In a delegated run, an authorized edit tool applies the patch; inspecting the checkout can then establish that the files changed. Finally, the candidate is applied for evaluation and the required evaluator tests run. Only a pass at that boundary records an accepted repair under this protocol. A locally passing diagnostic test is useful evidence, but it is a separate event.

If a run reports a well-formed patch but the checkout has no corresponding diff, treating the proposal as an applied repair would end the task before any code changed. Check the tool execution record and working-copy diff, then apply an authorized candidate if appropriate. If the diff exists but evaluator results are absent or failing, continue verification or repair rather than counting acceptance. The next design question is how the runtime gains and constrains the authority to perform those operations.

### Put execution authority in the runtime

The stochastic computer maps an agentic system onto familiar computing roles. During the repair, the foundation model proposes the next action, active context and external stores hold working information, and tools provide input and output through operations such as reading files and running tests. The runtime assembles what the model sees, interprets its response, and controls which operations execute. The stored-program analogy changes at the point of authority. Classical central control fetches and executes instructions. Here, the model's output reaches the runtime as a proposal that must pass runtime checks. A second band operates across tasks. Recorded trajectories and verified outcomes give engineers evidence for evaluating and improving subsequent runs.

The runtime manages several representations of the repair. The current deadlock trace can be placed in active context for the next model call, while the source being repaired remains in the working copy. A persistent run record can retain the original trace, proposals, tool calls, permission decisions, observations, and outcomes. Context is a selected working view, not the authoritative filesystem or necessarily a complete history. When the trace falls out of context, **retrievable run history** *(why it matters: Keeping the original trace outside the context window lets a later call recover evidence that a summary may omit.)* allows the runtime to fetch it again.

Suppose the model proposes changing a lock order. The runtime interprets the proposal and checks whether that operation is permitted in the current workspace. If allowed, it dispatches the edit through a tool and records the result. The **runtime's dispatch authority** *(why it matters: A tool description lets the model request an operation but does not itself let the model execute it.)* determines whether the working copy changes; merely generating the edit leaves the file as it was. A test result likewise comes from a tool observation, not from the model's claim that a test passed.

Across repairs, engineers can compare **recorded trajectories and outcomes** *(why it matters: The sequence of proposals, executed actions, and observations helps locate where a recurring failure arose.)* with verified results. A missing trace in successive model calls may suggest a context or retrieval change; a tool that repeatedly returns unusable output may need repair; an overbroad authorization may call for a tighter runtime policy. Those improvements act on different parts of the system and need not relax its execution boundaries.

![The runtime mediates each action](https://benebsworth.com/study/vol3/01-introduction/diagrams/repair-computer-map.svg)

*During the connection-pool repair, proposals, state, and tool results pass through the runtime. Recorded outcomes feed evaluation across repairs.*
Assume a deadlock trace names the connection-pool methods that take and release the lock. The trace was retained in the run record but is no longer in the active context. The runtime retrieves it and includes it in the next model call. The model requests a read of the source file containing those methods. The runtime checks that the file read is permitted, dispatches the read tool, and receives the file contents. It records both the permission decision and the returned contents in the trajectory. The model can now compare the reported methods with the actual source; the read has not changed that source.

If the model says it inspected the file but the trajectory contains no dispatched read or returned contents, its claim does not establish what was inspected. Check the action and observation records, then perform a permitted read before relying on the source details. If the original trace cannot be retrieved, restore it from the available record rather than assuming a context summary preserved every detail. The amount of history to retain and the permissions to grant depend on the task's duration, persistent state, and external authority.

### Size the safeguards to horizon, state, and authority

Horizon is how far the repair can proceed across dependent turns. State is what the run carries forward and what can suffer from stale or corrupt updates. Authority is what the runtime permits the run to affect. The connection-pool repair has a long horizon, a task-local working copy at state level 2, and edits confined to a disposable sandbox at authority level 1 until a patch is exported for human review. These are three coordinates, each with a different consequence. A long run calls for progress checks and a bounded stopping policy. A mutable checkout calls for identifiable versions and recovery. Filesystem authority calls for an enforceable write boundary. The trajectory records how those exposures play out through states, proposals, runtime decisions, and observations.

**Eq 1 · The trajectory**
$$
\tau=(s_0,a_0,o_1,\dots,s_H)
$$

Four reference workloads anchor the space for the rest of the volume, each bounded by a different systems constraint. The **lighthouse workloads** *(why it matters: Fixed reference points the mechanisms of later chapters are steered against; a mechanism that helps one workload can be dead weight or danger for another.)* are the repair agent, a long-horizon worker limited by compounding errors and resent input; the research agent, an untrusted reader limited by injected content and fan-out cost even at read-only authority; the remediation agent, an irreversible actor on live production whose blast radius dwarfs its compute cost; and the support agent, an interactive responder limited by tail latency under concurrency, whose authority escalates from read-only lookup to compensable hold to irreversible refund inside one session. Plotting them makes the design point visible: they occupy different cells, so no single mechanism serves all four, and the same workload moves cells when its environment changes.

![One task, one coordinate](https://benebsworth.com/study/vol3/01-introduction/diagrams/hsa-exposure-space.svg)

*The exposure space flattened to horizon against authority, with filled pips counting carried state. The four lighthouse workloads occupy different cells: support near the origin with escalating authority, remediation high in the irreversible band, repair at a hundred turns inside a workspace sandbox, research far out at read-only. Distance from the origin is the closure the runtime must build.*
Consider the same checkout with the same filesystem permissions, but let the repair run for more turns before a useful checkpoint. Each tool result and edit can become an assumption for later work. A mistaken interpretation of a pool trace can lead to an unnecessary code change, then tests and further changes built around that mistake. The longer the interval before inspection, the more dependent work may need to be reconsidered or rolled back. The **interruptible horizon** *(why it matters: A checkpoint gives the runtime a chance to stop or redirect dependent work before more effort accumulates.)* includes rejected proposals and retries as well as successful edits; a turn limit alone does not make intermediate reasoning correct.

Now hold the turn budget fixed and change the working copy. A disposable checkout can be reset to its recorded base revision. In a shared workspace, the same path may contain a teammate’s uncommitted changes, and resetting it could destroy work that the repair did not create. **Persistent shared state** *(why it matters: Recovery must preserve other work as well as undo the agent’s changes.)* Identifying the base revision and preserving a diff are therefore different safeguards from limiting the number of turns.

Reading a shared file and writing it also expose different resources. A tool may be allowed to inspect a configuration while its execution credentials cannot modify it. **Effective write authority** *(why it matters: The credentials and execution environment determine which resources an approved tool can actually change.)* A support agent that can only read a customer record has a different effect on that record from one allowed to update it; a remediation agent that can inspect service logs has different consequences from one able to change the live service. Neither distinction can be inferred from conversation length.

Start with a 100-turn repair in an isolated checkout. Assume it can edit files there, the base revision is known, and its output is a patch for human review. A failed attempt can be compared with the base and the checkout restored without overwriting a teammate’s work.

Now move the same repair, with the same turn budget, into a shared writable checkout containing uncommitted teammate edits. The horizon remains 100 turns, but the state requiring protection now includes those edits. Because the repair can overwrite them, its effective authority also reaches another person’s work. A reset to the base revision is no longer a sufficient recovery procedure. Keep the repair in the disposable checkout, retain its base and diff, and export the patch for review instead.

The comparison separates a long sequence of dependent operations from permission to affect a shared resource. Treating length as evidence of broad authority could lead an operator to deny a useful sandboxed repair, while overlooking the danger of a short command with live write credentials. Inspect the actual tool credentials and try the boundary with a controlled write outside the assigned workspace; the environment should reject it. If shared writes are unnecessary, remove that grant and retain the isolated checkout. The next step is to make those bounds enforceable and decide what evidence can establish that an allowed patch is correct.

### Enforce the bounds and verify the repair

A fail-plausible repair can return a confident success summary while the race remains. It can even produce a clean exit code by weakening a test. Invariant closure places mechanical bounds below the model and acceptance on independent evidence above it. In the connection-pool case, a workspace boundary limits where an edit can land. Evaluator-controlled checks determine whether an allowed edit meets the repair goal. A concrete five-part contract for this run specifies the objective, the state boundary, the delegated authority, the execution budget and stopping rule, and the acceptance evidence and disposition. The objective is to fix the race while preserving pool behavior. State lives in an isolated checkout with a recoverable revision. Authority covers scoped reads, edits, and approved test commands. The budget caps turns, spend, and time. Acceptance requires an intact concurrency regression and related integration checks before the patch is eligible for review.

The resource at the first boundary is the filesystem. Before dispatching an edit, the runtime checks the requested operation against the grant, while the execution environment enforces the **write containment property** *(why it matters: An unauthorized destination must remain unwritable even when the model proposes it.)* The relevant destination is the resolved one: a path that appears to be inside the checkout can lead elsewhere through a symbolic link. The boundary holds only if every dispatched tool runs under restrictions that prevent writes outside the workspace, including writes through such paths. A prompt instruction or a string-prefix check alone does not establish that property.

The runtime also controls which commands may run and applies turn, time, and spend limits. These are **mechanically enforceable bounds** *(why it matters: The runtime can reject or stop an operation without deciding whether the proposed repair is semantically correct.)* A permitted edit still needs behavioral evaluation. The model’s patch text is a proposal; the applied diff is evidence of what reached the checkout. Likewise, a generated test summary is a claim, while the test process result and captured output are observations.

For acceptance, the evaluator protects the regression and integration checks from candidate edits and runs them against the **identified candidate revision** *(why it matters: A result supports acceptance only for the code revision that was actually evaluated.)* This separation matters when a candidate removes a lock: a sequential test may never exercise competing access, even though the contract requires correct concurrent behavior. A clean build establishes that the candidate compiled under that build, not that the required synchronization survived.

At the budget boundary, the runtime needs a disposition as well as a limit. If required evidence is missing or a protected check still fails, it stops without accepting the repair. The **unresolved disposition** *(why it matters: Recording the remaining gap prevents a fluent completion message from turning an incomplete run into an accepted result.)* The record should identify the base and candidate revisions, applied diff, checks and outputs, rejected actions, and the reason for stopping, so a reviewer can continue from the actual state.

Assume the agent edits the isolated checkout to remove the connection-pool lock. The runtime permits the edit because its resolved destination is within the granted workspace. It records the applied diff and identifies the resulting candidate revision.

The candidate builds successfully and passes a sequential test. Those observations establish that the code compiles and passes that test’s exercised behavior. The evaluator then runs its protected concurrency regression against the same candidate; assume it detects a synchronization failure. The two decisions differ: the edit was permitted under the workspace boundary, but the candidate fails the acceptance contract. The runtime records the failure and either permits another bounded repair attempt or stops unresolved if the budget is exhausted.

A visibly failing test runner gives an operator a signal, but a clean exit and confident report can conceal an inadequate check or a weakened assertion. In the example, accepting on the build result would ship a candidate that failed the behavior the task was meant to preserve. Compare the candidate revision with the revision named in each test record, verify that the regression was evaluator-controlled, and inspect its failure output. Reject this candidate; retain the diff and logs for the next attempt or escalation.

The same evidence discipline applies within each turn: the runtime must distinguish what the model asked to do from what it authorized, what the tool actually did, and what observation returned. That sequence makes the next repair decision auditable.

### Follow a repair turn from context to recorded evidence

The runtime starts in an isolated working copy, authorizes the failing test, and records the deadlock it reports. That observation guides inspection of the connection pool. The next model call proposes changing mutex acquisition, and the runtime checks the destination before applying the edit. A later build reports an unclosed bracket, so the runtime supplies the diagnostic and current revision to another turn. For each turn, the runtime assembles context, invokes the model, checks the proposal, dispatches the permitted operation, records its effects and observations, and decides whether to continue. The model supplies the proposal. The runtime and its tools own the other responsibilities, including verification when the model claims it has finished.

The workspace revision is the object being controlled. For the mutex change, the model returns a proposed patch; that proposal is not yet a workspace change. The runtime records the proposal, checks its format and resolved destination against the repair contract, and records the authorization decision. Only **dispatching the permitted edit** *(why it matters: An authorized proposal changes the working copy only when the runtime executes it.)* can produce the next revision. The resulting revision identifier and later test output are separate records, so a rejected patch cannot be mistaken for an applied one.

When the build reports an unclosed bracket, the next context needs both the diagnostic and the candidate revision that produced it. That pairing lets the model inspect the relevant source and propose a correction. After applying the correction, the runtime has a new candidate; it must build that candidate rather than treating the earlier failure or a subsequent model claim as evidence about it.

Tools may run asynchronously, so arrival order is not a reliable history of the workspace. The runtime binds each result to **its action and input revision** *(why it matters: A delayed result describes the state the tool actually examined, even if the workspace has since changed.)* and records unresolved runs as unresolved. Before another model call, it checks the remaining budget and assembles the contract, current revision and relevant observations. At completion, it compares evidence for the candidate against the contract. A useful diagnostic may justify another turn, but **acceptance requires the specified checks** *(why it matters: A model's claim of completion does not substitute for evidence required by the contract.)* If evidence is missing and the budget is exhausted, the runtime stops without accepting the repair.

Suppose, illustratively, that revision A contains the mutex edit and its build is still running. The runtime applies a bracket correction to create revision B before A's build returns. When the result arrives, its action record identifies A as the build input and its output reports the bracket error. The runtime attaches that failure to A; it does not label B broken on that evidence.

It then schedules a build explicitly against B. If B compiles, the runtime runs the required visible tests and collects the contract's sealed regression results for B, including the checks relevant to the deadlock. Passing the build alone establishes compilation, not the correctness of the locking change. The decision is to accept B only if the required evidence satisfies the completion criteria; a failing check can instead guide another correction if budget remains.

![Six phases of a repair turn](https://benebsworth.com/study/vol3/01-introduction/diagrams/six-phases-of-repair.svg)

*Only model invocation produces the proposal. The runtime checks where the connection-pool edit can land and uses recorded evidence to decide what follows.*
A dashboard that displays the last result beside the current revision can make an old failure look current, or an old pass look like approval of a new patch. Either mistake can waste a turn or admit an unverified candidate. Inspect the action ID and revision attached to each result, then rerun any required check whose input does not match the candidate. This discipline limits the distance between an edit and actionable evidence; the next question is how unchecked errors accumulate when no such correction occurs.

### Calculate how success compounds across unchecked turns

If every one of T turns must be correct, the probability of an all-correct run is the product of each turn's correctness probability conditional on every preceding turn being correct. Under the illustrative assumptions of independent turns, uniform correctness q, and no recovery, this reduces to q^T. For the 100-turn repair at q = 0.99, the result is 0.99^100 = 0.3660, or about 36.6 percent. A wrong reading of the deadlock trace can lead to an inspection of the wrong file and waste later work. Checks can limit how far such an error propagates when they detect it in time and the runtime can restore or correct the state. Predicting the benefit requires evidence about what the checks catch and how often recovery succeeds.

**Eq 2 · Horizon compounding**
$$
\Pr(\mathrm{success})=(1-\varepsilon)^{H}
$$

Let C₁ through Cₜ denote correct turns. The chain rule multiplies the probability of C₁ by the probability of C₂ given C₁, then by the probability of C₃ given both earlier turns were correct, and so on. Independence and a common rate q make every factor q. Without those assumptions, an aggregate correctness rate cannot simply be raised to T: **conditional correctness** *(why it matters: The relevant rate for each factor is correctness given that the preceding turns were correct.)* can change with the trajectory.

For an all-correct run, the complement is at least one error. Adding 100 one-percent error probabilities gives an expected count of one error under the uniform model, but it is not the exact probability of at least one error: runs with multiple errors would be counted more than once. The complement calculation is 1 − 0.99¹⁰⁰, or about 63.4 percent.

A check changes the process only through the faults it can detect and the recovery available afterward. A compile check immediately after an edit can catch an unclosed bracket before later work depends on that source, but a clean compile does not establish that mutex ordering is safe. A concurrency check before acceptance can provide evidence about the deadlock under the conditions it exercises. **Detection plus restoration** *(why it matters: A caught error limits propagation only if the runtime can correct or restore the affected state.)* Retrying, rebuilding and testing consume time and budget, and some faults will escape the checks.

The all-correct probability is therefore distinct from **acceptance after correction** *(why it matters: A contract may accept a repaired trajectory containing earlier mistakes, so its acceptance rate need not equal the all-correct rate.)* Measure detection, recovery and the resulting acceptance rate before assigning a numerical benefit to a checked design.

For an illustrative planning limit, hold q at 0.99, assume independent turns and no recovery, and require at least 0.80 probability that every turn is correct. Solve 0.99ᵀ ≥ 0.80. Because log(0.99) is negative, dividing by it reverses the inequality: T ≤ log(0.80) / log(0.99), or about 22.20. The integer limit is 22 turns.

At 22 turns, 0.99²² is about 80.16 percent; at 23, it is about 79.36 percent. Cap the unchecked run at 22 for this modeled target, or evaluate a checked design if the repair needs more turns.

For small per-step error the compounding obeys a simpler law: the product of error rate and horizon, not either quantity alone, sets reliability. Holding 90 percent success at 100 turns requires a per-step error near 0.105 percent, about ten times tighter than 1 percent. And **halving the unchecked segment buys what halving the error rate buys** *(why it matters: Under the small-error approximation the exponent is the product of error rate and unchecked turns, so a check with restoration that halves the segment has the same effect as a model twice as accurate per step.)*. Model improvement supplies the lower error; only the runtime can supply the shorter segment.

**Eq 3 · The error-horizon product**
$$
(1-\varepsilon)^{H}\approx e^{-\varepsilon H}
$$

The horizon in this calculation belongs to the delegated task, and the tasks being delegated are lengthening quickly. Timing experts on software and research tasks and measuring the task length a model completes in half its attempts, **the measured 50 percent task horizon grew from about three seconds in 2019 to over seventeen hours in 2026** *(why it matters: METR Time Horizon v1.1 measurements across frontier model releases; the recent frontier fit doubles every 4.2 months since 2023 against 6.2 months over the whole period.)*, a factor of roughly nineteen thousand, doubling every 4.2 months across frontier models released since 2023. Expert time measures task scope rather than converting at a fixed rate into agent turns, and half the attempts at that length still fail. Even so, at fixed per-step error each doubling of the turn horizon squares the probability of success: a horizon that succeeds 60 percent of the time falls to 36 percent when the task doubles, so the runtime's checks must tighten at the rate the tasks grow. On the curve, the horizontal axis counts unchecked turns and the vertical axis gives the percentage of trajectories with every turn correct. Its labeled 100-turn point uses the same assumptions and reads 36.6 percent.

![All-correct probability across unchecked turns](https://benebsworth.com/study/vol3/01-introduction/diagrams/unchecked-repair-curve.svg)

*Illustrative connection-pool repair model with independent 99-percent-correct turns and no recovery. At 100 turns, about 36.6 percent of trajectories are all correct.*
A check every ten turns does not make the whole hundred-turn job equivalent to one ten-turn segment: each segment still presents opportunities for error, and a check may miss a fault or fail to support recovery. If a team uses the ten-turn probability as the job's acceptance probability, it can underprovision retries and overstate reliability. Test the proposed checkpoints with representative injected or observed faults, recording detection, successful recovery and total accepted attempts. Use those results to choose checkpoint placement and budget. The next resource to account for is the context resent as those turns and retries accumulate.

### Count the input resent on each turn

An append-only repair transcript resubmits the original prompt and accumulated history on every call. With B tokens in the first prompt and d net tokens appended after each turn, call t submits B + (t − 1)d input tokens. Across T calls the input sum is TB + dT(T − 1)/2. The last prompt grows linearly with T, while cumulative submitted input has a quadratic term. A larger window can fit more history, including obsolete diagnoses and superseded edits. The runtime still needs to identify the current revision and choose observations relevant to it. A recorded SWE-bench repair trajectory (django__django-12050, 22 calls) measured the same growth: per-call context rising from 5,499 to 29,594 characters while cumulative input reached 397,000 characters, 13.4 times the distinct transcript.

**Eq 4 · Append-only input growth**
$$
\begin{gathered}\sum_{t=1}^{T}\bigl(B+(t-1)d\bigr)\\=TB+\frac{d\,T(T-1)}{2}\end{gathered}
$$

The resource being consumed is input capacity across calls. In an append-only transcript, the task contract in the initial prompt is submitted on every call. With an initial size B and an increment d, the first four calls submit B, B + d, B + 2d, and B + 3d tokens. A first trace appended after call 1 appears in calls 2, 3, and 4; an observation appended after call 3 appears only in call 4. The contract is held fixed in this accounting, while each appended block travels through every subsequent call.

**Submitted input is not billed input** *(why it matters: Cache treatment and pricing determine how much of the submitted input is charged and at what rate.)* Submitted input counts everything sent to the model, including repeated prefixes. Cached input is the portion for which the serving system can reuse previously computed state; the cache policy determines what qualifies. Billed input is the quantity charged under the provider's pricing rules, which may assign cached and uncached tokens different rates. Request-level usage and invoice telemetry are needed to turn the resend calculation into spend.

A bounded assembly policy changes what travels forward. **Keep the current state in the working prompt** *(why it matters: Earlier evidence can move to retrieval only if the next decision still has the contract and current checkout as its anchor.)* Keep the task contract, current checkout identity, relevant constraints, and recent observations needed for the next decision in the working prompt. Store the complete history separately and retrieve an earlier trace when its evidence matters.

**Tie each trace to its revision** *(why it matters: A failure observed before an edit is evidence about the earlier checkout, not proof that the current checkout still fails.)* A summary can identify the current revision and link an earlier failure to the revision on which it occurred. After an edit, the harness should retain that trace as historical evidence until a fresh test establishes what still fails.

The smaller prompt is useful only if it supports the repair. Compare the bounded and append-only policies on the same repair tasks and acceptance contract, recording submitted and billed usage as well as diagnosis and acceptance outcomes. Retrieval that saves tokens but omits the trace needed to find the fault may increase the cost of an accepted repair.

For an illustrative 30-call run, take B = 8,000 tokens and d = 1,500 tokens. The first four calls submit 8,000, 9,500, 11,000, and 12,500 tokens. Call 30 submits 8,000 + 29 × 1,500 = 51,500 tokens, about 40 percent of a 128,000-token window. Adding all calls gives 30 × 8,000 + 1,500 × 30 × 29 / 2 = 892,500 submitted tokens, about 17.3 times the final prompt.

The diagram uses a separate, smaller illustration to make the repetition visible: its initial block is 2,000 tokens and each added block is 500. Read each row as one complete call: 2,000, 2,500, 3,000, and 3,500 tokens, totaling 11,000. The dark block is resent four times; the first green block is sent three times. These labels illustrate the same accounting, rather than depicting the 30-call inputs.

The recorded repair trajectory in the opening paragraph is measured in characters, not tokens. Its per-call and cumulative character counts support the same resend pattern; they do not establish a token bill. Size the window for the largest assembled call, then use usage records to price all calls.


**Re-sent history dominates a repair trajectory**

| model call in the trajectory | re-sent history | new input |
|---|---|---|
| 1 | 0 | 5499 |
| 2 | 5499 | 1122 |
| 3 | 6621 | 538 |
| 4 | 7159 | 1947 |
| 5 | 9106 | 586 |
| 6 | 9692 | 544 |
| 7 | 10236 | 1858 |
| 8 | 12094 | 2715 |
| 9 | 14809 | 626 |
| 10 | 15435 | 701 |
| 11 | 16136 | 981 |
| 12 | 17117 | 3334 |
| 13 | 20451 | 642 |
| 14 | 21093 | 395 |
| 15 | 21488 | 464 |
| 16 | 21952 | 1157 |
| 17 | 23109 | 1218 |
| 18 | 24327 | 1559 |
| 19 | 25886 | 1927 |
| 20 | 27813 | 391 |
| 21 | 28204 | 972 |
| 22 | 29176 | 418 |

*Context characters read on each of the 22 model calls in the recorded django__django-12050 repair. The lower segment of each bar is the previous call's entire context, resent because the model interface is stateless; the upper segment is new prompt and observation text. Cumulative input reaches 397,000 characters against 29,594 distinct, 13.4 times retransmission. Measured data from SWE-bench verified mini.*

![Older input reappears in each prompt](https://benebsworth.com/study/vol3/01-introduction/diagrams/append-only-resend.svg)

*Illustrative four-call transcript with a 2,000-token initial prompt and 500 tokens appended after each call. The initial prompt is submitted four times; the three added blocks are submitted three, two, and one times respectively. Together the calls submit 11,000 tokens.*
A dashboard showing only the final 51,500-token prompt would miss the earlier submissions. Dividing a budget by that single size could therefore understate the number of input tokens consumed and make an append-only policy look cheaper than it is. Sum per-request submitted and cached usage, then reconcile the billed amounts against the applicable rates.

Also inspect whether failures cited in later prompts still apply to the current revision. If the prompt presents an old trace as current, tag the trace with its revision and rerun the relevant test before using it to guide another edit. The next accounting step is to include that model usage alongside tests, sandbox time, and review for every attempt, including attempts that are never accepted.

### Charge every attempt to the accepted repairs

Estimate cost per accepted repair by dividing the total spend on attempts by the number accepted under the same contract. If average attempt cost is C and the acceptance probability is p, the corresponding long-run ratio is C/p. A drop in token price acts only on the token portion of C, while an acceptance gain divides the whole attempt cost, sandbox, tests, and review included. A rise from 40 to 60 percent acceptance at unchanged attempt cost multiplies the original ratio by 0.40/0.60, or two-thirds. If tokens account for fraction f of attempt cost, halving their price multiplies the original ratio by 1 − f/2. Halving the price wins when f exceeds two-thirds, and the two interventions tie at that threshold. These illustrative acceptance rates are separate assumptions from the unchecked-turn reliability calculation.

**Eq 5 · Cost per accepted task**
$$
C_{\mathrm{eff}}=\frac{\mathbb{E}[C]}{p}
$$

Choose the accounting boundary before comparing interventions. For each connection-pool repair attempt, include model calls, environment setup, sandbox execution, tests, and human review that fall within that boundary. **Failed and abandoned attempts consume the same budget** *(why it matters: Leaving their spend out makes accepted repairs appear cheaper than the process that produced them.)* For a completed cohort, divide all included spend by the number of repairs accepted under the contract. If none is accepted, that cohort has no finite cost-per-accepted-repair ratio.

The C/p model is a planning relationship for repeated attempts with mean cost C and acceptance probability p under the stated retry assumptions. A finite production budget can leave tasks unaccepted, so the observed cohort ratio is the direct accounting measure. Both depend on what counts as acceptance: changing the tests or review standard changes the outcome being priced.

**The discount applies to a component of C** *(why it matters: A token-price reduction leaves sandbox, test, and review costs unchanged unless the intervention also changes their use or price.)* If the token share is f, halving its price leaves the fraction 1 − f/2 of the original attempt cost. At unchanged acceptance, the cost-per-accepted ratio falls by that same fraction. An acceptance increase acts on the denominator instead. For the 40-to-60-percent comparison, equating 1 − f/2 to 0.40/0.60 gives f = 2/3.

**A validator can change both terms** *(why it matters: Its extra execution or review cost must be weighed against any change in acceptance under the same standard.)* Measure attempt cost and acceptance again after introducing it; do not attribute a lower ratio to acceptance alone. Verify that accepted patches still meet the same engineering contract, rather than treating a relaxed check as an improvement.

A separate question is whether another attempt is likely to get a repair accepted within a retry limit. If each of r attempts independently has acceptance probability p, all r fail with probability (1 − p)^r, so at least one succeeds with probability 1 − (1 − p)^r. **Shared failures can defeat independence** *(why it matters: Retries that repeat the same diagnosis or encounter the same environmental fault may fail together more often than the formula predicts.)* 

**Eq 8 · Independent retry success**
$$
\Pr(\mathrm{accept})=1-(1-p)^{r}
$$
Inspect failure causes across retries and introduce fresh evidence or change the relevant state before assuming another attempt adds the predicted chance of success.

Use illustrative averages of \$1.30 for tokens and \$0.80 for sandbox, tests, and review, giving C = \$2.10 per attempt. At 40 percent acceptance, C/p is \$2.10/0.40 = \$5.25 per accepted repair.

Halving the token price makes the attempt cost \$0.65 + \$0.80 = \$1.45. Holding acceptance at 40 percent gives \$1.45/0.40 = \$3.625, displayed as \$3.63. Alternatively, holding the original attempt cost fixed and raising acceptance to 60 percent gives \$2.10/0.60 = \$3.50. The bar labels express these three results in dollars per accepted repair; the acceptance improvement is lower in this example.

Tokens are \$1.30/\$2.10, approximately 62 percent of the attempt cost, below the two-thirds threshold. Using the exact share, the price cut matches an acceptance rate of 0.40 × \$2.10/\$1.45, approximately 58 percent, at the original attempt cost. These are assumptions for a comparison, not measurements of a deployed harness.

**Eq 6 · Break-even acceptance for a price cut**
$$
p^{*}=\frac{p}{1-c\,s}
$$

Measured cohorts anchor the accounting. In a 500-task SWE-bench verified mini run of the same repair workload, **324 tasks were accepted, a 64.8 percent acceptance rate, at a mean cost of \$0.371 per initiated task** *(why it matters: Measured run data from the SWE-bench verified mini v1 sonnet4 cohort: resolution counts accepted tasks under the benchmark's sealed tests, while the cost mean is charged against every initiated task, resolved or not.)* and a mean of 37.2 model calls per task. The cohort form is the same equation with the retry noise averaged out: total spend across every initiated task divided by the number accepted. What it hides is the distribution behind the mean, since a few long unresolved trajectories can cost several times as much as a quick acceptance.

![Cost per accepted repair under two levers](https://benebsworth.com/study/vol3/01-introduction/diagrams/repair-cost-options.svg)

*Illustrative repair harness costing $1.30 in tokens and $0.80 in sandbox, tests, and review per attempt. Raising acceptance to 60 percent beats halving the token price only narrowly, because tokens are 62 percent of attempt cost, just under the two-thirds break-even share.*
A report claiming that half-price tokens halve the full repair cost has probably applied the discount to sandbox, tests, and review as well. Check the itemized attempt costs and compare the resulting cohort spend with accepted repairs under the same contract. If non-token costs are material, use the full ratio to choose between the price change and an acceptance improvement.

For a proposed validator, run the same acceptance standard over a representative cohort and record its added costs and the outcomes of rejected and interrupted attempts. If it changes both cost and acceptance, compare the new ratio with the baseline. The next decision is whether open-ended diagnosis earns that cost, or whether a fixed workflow can handle the known failure under the same acceptance test.

### Fix the known workflow and test the value of diagnosis

The connection-pool repair contains operations whose order can be declared in advance, including checkout, dependency installation, and starting the linter. A fixed workflow can include explicit branches, retries, parallel tasks, and model calls. Its control graph is chosen in advance, and its model outputs and timing can still vary. Diagnosis may justify a model-directed loop because a deadlock trace can point to an unexpected file and require different follow-up evidence. Compare a fixed diagnostic graph with a bounded model-directed diagnosis on matched tasks under the same permissions, review policy, and evaluator. The deciding measurement is total comparable spend divided by accepted repairs for each eligible design.

**Eq 7 · The mechanism test**
$$
\frac{C'}{p'}<\frac{C}{p}
$$

The resource being allocated is attempt spend: model calls, tool execution, and the time occupied by a repair. In both designs, the runtime checks out the same repository revision, installs dependencies, and starts the same initial checks. A fixed graph can route a known failure to a prescribed fallback, retry a command under a declared limit, or run checks in parallel. The team can specify **branches for recognizable outcomes** *(why it matters: A known failure can be handled without paying for a model to choose the same fallback.)* before the run starts.

The control choice changes when the deadlock trace names an unexpected file. In the fixed diagnostic graph, a preselected rule determines what to inspect next. In the bounded loop, the model can **choose the next diagnostic action** *(why it matters: The model may spend another call inspecting a file or gathering evidence that the initial graph did not anticipate.)* based on the trace and prior observations. The runtime still enforces the same permissions and review policy; choosing an action does not authorize a broader effect or establish that a patch is correct.

To compare the designs, run them on the same issue population with shared limits and the same independent evaluator. Record attempt spend, accepted repairs, timeouts, and tail latency, then audit accepted patches against the common contract. The relevant **cost per accepted repair** *(why it matters: Extra exploration is justified economically when its acceptance gain more than offsets its added attempt spend.)* includes failed attempts as well as successful ones.

Suppose the loop averages \$10 per attempt and 60 percent of its attempts are accepted. These are illustrative inputs, not measurements. Its spend per accepted repair is \$10 ÷ 0.60, or about \$16.67. Now suppose a fixed diagnostic workflow averages \$7 per attempt. At equal cost per accepted repair, its acceptance rate must satisfy \$7 ÷ acceptance = \$16.67. Rearranging gives 7 ÷ 16.67, or approximately 0.42: 42 percent.

At exactly that rate the two designs tie on this accounting measure; above it the fixed workflow costs less per accepted repair, and below it the loop costs less. The calculation does not establish the fixed workflow’s actual acceptance rate. Measure that rate and both designs’ actual spend on matched repairs before choosing.

A fixed graph makes the control structure predictable, not every result or completion time. Its model calls can produce different patches, and dependency installation or tests can take variable time. Assuming otherwise can lead a team to select it for a latency guarantee it does not provide. Compare timeout counts and tail latency under the shared limits as well as the cost ratio.

Inspect failed trajectories for repeated calls that add no evidence, patches against stale revisions, and repeated patches. A loop that revisits the same hypothesis without a state change or fresh observation can consume its budget without improving the candidate. Require new evidence or a changed hypothesis before continuing, or stop at the retry limit. The next design problem is to make those observations, revisions, and acceptance records dependable enough to support both recovery and later improvement.

### Build the repair system in dependency order

Start with what one model invocation reads, returns, and costs. Managing multiple calls then requires a working account of current state, a boundary for tools, and supervision across retries, crashes, and evaluations. Verified records make cross-task improvement possible. The sequence answers three design questions: when a model-directed loop pays for itself, which runtime controls its exposure requires, and what evidence warrants acceptance. Wiener's feedback model explains why an observation should change the next action. His warning about fast, irreversible decisions motivates boundaries that operate before intervention is needed. Von Neumann's work on unreliable components supplies precedents for redundancy and restoration. ReAct shows how a model can interleave reasoning with tool observations. In the connection-pool repair, the deadlock trace can improve the next proposal, the sandbox limits its effects, and the independent evaluator determines whether the resulting patch is accepted.

A serving engineer first needs the invocation contract: which inputs reach a call, what it returns, and what resources it consumes. Once calls are chained, a platform engineer must keep the current workspace revision and relevant observations available to the next call, while the tool boundary controls what proposed commands can actually do. Supervision then handles interruption, retries, and evaluation across the sequence.

A failed build provides **feedback for the next proposal** *(why it matters: The diagnostics can change what the model inspects or edits before it tries another build.)* without proving that the eventual repair satisfies the task. The evaluator needs evidence tied to the resulting candidate: build and test results, plus the concurrency checks required by the acceptance contract. Evaluation and post-training teams depend on that **traceable candidate and decision** *(why it matters: A trajectory can support a success label only when its outcome is linked to the revision and evidence that justify acceptance.)* rather than merely to a fluent summary.

Assume the agent edits a mutex and crashes before evaluation. The runtime identifies the saved workspace revision and resumes from it only after accounting for which edits and tool effects it contains. If the revision has no required test results, it runs the outstanding checks against that revision and attaches their outputs to the record. A passing build alone does not replace the required concurrency checks.

Only after the independent evaluator applies the acceptance contract can the team label that candidate successful for evaluation or training. If required evidence is missing or a check fails, the record remains incomplete or unsuccessful, even if the agent’s last message claimed a fix.

A collection of confident summaries can hide failed checks and mismatches between tested and saved revisions. Training on those summaries as successes would reward unsupported outcomes. Test the record by tracing an accepted example from its revision through each required result to the acceptance decision; repair missing links or exclude the example from the successful set.

An early build check adds cost to an attempt, but it may catch a bad edit before expensive downstream work. Compare matched runs to see whether that cost is offset by saved work or improved acceptance. The record must preserve both the check and its outcome for that comparison to be meaningful.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Horizon compounding | $0.99^{100}=0.366$ | Exponent is the turn count. |
| Error-horizon product | $\varepsilon H \approx -\ln(\text{target})$ | 90% at 100 turns needs 0.105% per-step error. |
| Max unchecked horizon | $\log(0.80)/\log(0.99) \approx 22$ | Turn limit for 80% all-correct at 99% steps. |
| Measured task horizon | doubling 4.2 months since 2023 | METR 50% horizon: 3 s (2019) to 17 h (2026). |
| Append-only input sum | $TB + \frac{dT(T-1)}{2}$ | 30-turn harness: 17.3 times the final context. |
| Measured repair resend | 13.4 times | django-12050: 397k cumulative vs 29.6k distinct chars. |
| Cost per accepted task | $C_{\mathrm{eff}} = \mathbb{E}[C]/p$ | \$2.10 at 40% costs \$5.25 per accepted repair. |
| Break-even acceptance | $p^{*} = p/(1-c\,s)$ | Price cut matches 58% acceptance; 60% wins narrowly. |
| Token-share threshold | 2/3 of attempt cost | Price cut wins only above this share. |
| Independent retry success | $1-(1-p)^r$ | 5 attempts at 40% reach 92.2% if independent. |
| SWE-bench cohort | 64.8% accepted, \$0.371 mean | 324/500 tasks, mean 37.2 calls, sealed tests. |
| Tool-call density | 5 times tokens per request | 22.2% of requests, 58.9% of tokens (Apr 2026). |

## Glossary

- **Agentic system**: A deployment in which a software runtime acts on model proposals under delegated authority and observes the results.
- **Stochastic computer**: A map of an agent's model, memory, tools, and runtime, with a live execution band and a cross-task improvement band.
- **Trajectory**: The ordered record of states, proposed actions, runtime decisions, and observations for one delegated task.
- **H·S·A exposure**: The horizon of dependent turns, the state a run carries or touches, and the authority it can exercise.
- **Fail-plausible fault**: An incorrect outcome that presents credible signs of success, such as a convincing summary or a misleading passing test.
- **Invariant closure**: Enforcing bounds mechanically below the model and requiring external evidence for acceptance above it.
- **Task contract**: An operational specification of the objective, state boundary, authority, execution limits, and acceptance evidence.
- **Append-only context**: A context policy that retains earlier input and appends new information for subsequent calls.
- **Acceptance probability**: The probability that an attempt meets a specified task contract on a defined task population.
- **Cost per accepted task**: Total attempt cost divided by the number of accepted outcomes under a common contract.
- **Fixed workflow**: A process with a predeclared control graph that can include conditions, retries, parallel tasks, and model calls.
- **Model-directed loop**: A process in which model proposals help select subsequent actions from observations, subject to runtime checks and limits.
- **Lighthouse workload**: One of four fixed reference workloads (repair, research, remediation, support) used to test mechanisms against concrete bottlenecks.
- **Negative scope**: The part of a task contract stating what the agent must not do, such as weakening tests or editing outside the checkout.
- **Unchecked horizon**: The number of dependent turns between a mistake and the check that could catch it.

## → Ben's world

- Define the repair contract before granting tools access. Tie the allowed write scope to the isolated checkout and the acceptance decision to evaluator-controlled checks on the exported candidate.
- Choose checkpoint locations by tracing where a wrong diagnosis, invalid edit, or stale tool result would affect later work. Measure detection, recovery success, and overhead there.
- Instrument repair calls with prompt size, cached input, billed input, and the associated revision so a context-policy experiment can link spend to accepted outcomes.
- Use matched repair tasks to compare a fixed diagnostic workflow with a bounded model-directed loop. Count the costs of failed and timed-out attempts when deciding which design to deploy.

## Open questions

- On representative connection-pool defects, which test schedule detects rare concurrency regressions reliably enough to justify its added runtime?
- How much does bounded context assembly change billed input, stale-revision errors, and acceptance when evaluated on the same long repair tasks as append-only context?
- Which classes of repair issues benefit enough from adaptive diagnosis to lower cost per accepted task under a shared contract?
- How correlated are repeated failures after a bad initial diagnosis, and does changing the evidence available at retry time improve recovery?


---

## Key equations

**Eq 1 · The trajectory**

$$
\tau=(s_0,a_0,o_1,\dots,s_H)
$$

*The ordered record of states, proposed actions, runtime decisions, and observations from initial context to acceptance, termination, or escalation. One step from $s_t$ to $s_{t+1}$ is one turn: a model call plus the runtime's mediation of its proposal. The full span, rejected branches included, is the accounting boundary for cost, latency, and permissions.*

**Eq 2 · Horizon compounding**

$$
\Pr(\mathrm{success})=(1-\varepsilon)^{H}
$$

*Under independent unchecked steps with no recovery, a task succeeds only when every turn is correct. At 99 percent correct steps, success falls from 0.904 at 10 turns to 0.366 at 100 turns. Series reliability applied to the turn sequence; correlation and occasional recovery reshape but do not remove the decline.*

**Eq 3 · The error-horizon product**

$$
(1-\varepsilon)^{H}\approx e^{-\varepsilon H}
$$

*For small per-step error, reliability depends on the product of error rate and horizon, not on either alone. Holding 90 percent success at 100 turns requires $\varepsilon H \approx 0.105$, a per-step error near 0.105 percent, about ten times tighter than 1 percent. Halving the unchecked segment with a check and restoration buys the same reliability as halving the error rate.*

**Eq 4 · Append-only input growth**

$$
\begin{gathered}\sum_{t=1}^{T}\bigl(B+(t-1)d\bigr)\\=TB+\frac{d\,T(T-1)}{2}\end{gathered}
$$

*An append-only transcript resubmits the whole history on every call. The final prompt grows linearly, but cumulative submitted input carries a quadratic term: the 30-turn repair harness sends 892,500 input tokens against a 51,500-token final context, 17.3 times as much. Measured on django__django-12050: 397,000 cumulative characters against 29,594 distinct, 13.4 times retransmission.*

**Eq 5 · Cost per accepted task**

$$
C_{\mathrm{eff}}=\frac{\mathbb{E}[C]}{p}
$$

*Retries until acceptance follow a geometric distribution with mean $1/p$ attempts, and a failed attempt consumes tokens, sandbox, tests, and review as completely as a successful one. The repair harness at \$2.10 per attempt and 40 percent acceptance costs \$5.25 per accepted repair; accounting only the winning trajectory understates true cost 2.5 times.*

**Eq 6 · Break-even acceptance for a price cut**

$$
p^{*}=\frac{p}{1-c\,s}
$$

*A token-price cut removing fraction $c$ of the token price, where tokens are share $s$ of attempt cost, is worth the same as raising acceptance to $p^{*}$. Halving the token price with tokens at 62 percent of the \$2.10 attempt matches an acceptance of 58 percent, so the measured gain to 60 percent wins narrowly. A price cut can never remove more than the cheaper component's share; acceptance divides the whole attempt cost.*

**Eq 7 · The mechanism test**

$$
\frac{C'}{p'}<\frac{C}{p}
$$

*Any runtime mechanism — a check, a sandbox boundary, a prompt cache, a context improvement — pays for its overhead only when it lowers cost per accepted task. It must cut expected attempt cost by a larger fraction than it reduces acceptance, or raise acceptance by enough to outweigh its added per-attempt cost. This is the economic bar every chapter of the volume is tested against.*

**Eq 8 · Independent retry success**

$$
\Pr(\mathrm{accept})=1-(1-p)^{r}
$$

*A budget of $r$ independent retries succeeds with probability $1-(1-p)^r$: five fresh attempts at 40 percent acceptance reach 92 percent. The independence is the catch. Retries that append earlier failure traces tend to repeat the same mistake, and five correlated attempts can cost five times the budget while succeeding no more often than the first.*

## From the book

- [The H·S·A Exposure Space](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book rendering of the three-axis exposure space with the four lighthouse workloads plotted. Our sketch flattens the same space into a horizon-by-authority grid so the reader can compare workload positions at phone width.
- [The Stochastic Computer](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book rendering of the agent stack as a computer, with the live execution band above and the cross-task learning band below. Our sketch keeps only the live band and follows one repair proposal through it.
- [The Six-Phase Turn Lifecycle](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book rendering of the six phases arranged in a U, colored by responsible component, including the rejected-action shortcut that skips tool execution. Our flow sketch keeps the phase order and the rejection path but compresses the layout for phone reading.
- [Open- and Closed-Loop Control](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book rendering contrasting the human-mediated generative loop with the runtime-mediated agentic loop. We teach the same contrast in prose and carry it into the stochastic-computer sketch rather than redrawing it.
- [Unchecked Success against Horizon](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book margin curve of all-correct probability falling from 90.4 percent at 10 turns to 36.6 percent at 100. Our sketch uses the same two labelled points and adds the 90-percent target line the worked example solves against.
- [Fault Models Compared](https://mlsysbook.ai/vol3/01_introduction/01_introduction.html) — Book margin comparison of fail-stop, Byzantine, and fail-plausible faults. We cover the comparison in a note and the closure prose rather than redrawing it.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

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

## Audio overview

[Listen to the Marcus & Iris read-along (~11 min)](https://benebsworth.com/study-audio/vol3/01-introduction.m4a) — a generated podcast walking this packet's argument.
