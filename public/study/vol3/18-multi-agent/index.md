---
title: "Multi-Agent Coordination — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/18_multi_agent/18_multi_agent.html"
canonical_url: "https://benebsworth.com/study/vol3/18-multi-agent/"
---

# Multi-Agent Coordination: Study Packet

When the repair agent's next task is too wide for one context, what does splitting it across workers actually cost, and which runtime controls make delegation governable enough to be worth measuring?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/18_multi_agent/18_multi_agent.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

Delegation earns its coordination tax when a matched trial shows that independent worker contexts improve acceptance, coverage, or deadline performance enough to pay for the extra handoffs. In the authentication migration, a caller patch can merge cleanly and still depend on an interface that has changed. The runtime must carry that dependency through assignment, review, and publication while keeping authority and outstanding work bounded. Only then can a trial tell whether the split beats a single controller that already searches, tests, and explores candidates concurrently.

## Guided notes

### Screen the split before paying for it

The connection-pool repair fit inside one module and one controller’s context. The authentication migration reaches every caller of the interface, so separate contexts could keep interface design and caller diagnostics from crowding one another out. A delegated worker owns a bounded, multi-turn trajectory with its own model-and-tool loop, task contract, and lifecycle. The capable single-controller baseline already runs concurrent candidate calls and tools, retrieves evidence, and compacts context within one trajectory. The proposed split therefore buys separate context, task ownership, and narrower grants. It also adds assignment preparation, duplicated input, receipt validation, reconciliation, and time at the join. Some of that work costs money without delaying completion. Work on the critical path raises both spend and deadline risk.

Amdahl’s argument puts an upper bound on the benefit before any fleet is built. In the illustrative fixed-work model, a parallel fraction of 0.8 and a normalized overhead of 0.02 per extra worker give T(N) = 0.2 + 0.8/N + 0.02(N − 1). Four workers take 0.46 of serial time. Six minimize the integer model at 0.433, about 2.3× speedup, and eight regress to 0.44. The serial fraction caps speedup at 5×. The continuous minimum lies at √(p/γ), where p is the parallel fraction and γ is the overhead coefficient. Halving γ to 0.01 moves the best integer count to nine and gives about 2.7× speedup. Reducing serial planning and integration also raises the ceiling itself.

**Eq 1 · Speedup with coordination overhead**
$$
\begin{aligned}
\mathrm{Speedup}(N) &= \frac{1}{(1-p) + p/N + c(N)}\\
\text{net gain requires}\quad c(N) &< p\left(1 - \frac{1}{N}\right)
\end{aligned}
$$

Suppose a compiler reports that a caller passes the wrong authentication argument. In one trajectory, the controller can retrieve the interface, inspect the caller, run the compiler and retain the diagnostic alongside its other migration evidence. In a split, a caller worker follows the diagnostic in its own multi-turn context while an interface worker revises the contract. Both still need the baseline interface, repository revision and relevant tests; supplying those inputs twice consumes tokens even if the workers run simultaneously. The caller also needs the interface revision that ultimately lands.

**A separate managed trajectory** *(why it matters: A worker needs its own task boundary and lifecycle; concurrent calls inside the controller do not by themselves create one.)* Assignment and receipt validation consume resources in either case. **Handoffs on the critical path** *(why it matters: Preparation or reconciliation delays completion when downstream work must wait for it.)* Duplicated input processed concurrently may add spend without adding elapsed time.

In the fixed-work model, adding a worker saves approximately p/N² of normalized time at N workers and adds overhead γ. Equating them gives N = √(p/γ); compare the neighboring integers, then respect the actual worker limit. **The integer optimum** *(why it matters: The fastest available worker count can be far below the maximum speedup allowed by the serial fraction.)* Amdahl’s bound assumes the stated fixed work and exposes that serial ceiling. A particular greedy list schedule can behave less intuitively: adding resources can change its choices and produce a later finish, so the bound alone does not certify a scheduler’s result.

![The best worker count moves when handoffs get cheaper](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/fixed-work-minima.svg)

*Illustrative fixed-work model with an 80% parallel fraction and a zoomed time axis. At 0.02 overhead per extra worker, four workers take 0.46 of serial time, six take 0.433, and eight take 0.44. At 0.01, nine take 0.369. The serial reference is 1.0.*
For an illustrative 300 s serial job, hold the 0.8 parallel fraction and 0.02 overhead per extra worker fixed. At six workers, 300 × (0.2 + 0.8/6 + 0.02 × 5) = 130 s. At eight, 300 × (0.2 + 0.8/8 + 0.02 × 7) = 132 s. The plotted labels are those normalized terms before multiplication by 300; the vertical axis is zoomed and does not show the 1.0 serial reference. Trial six first, subject to the worker ceiling, and measure whether the partition and handoffs actually match the assumptions.

If an eight-worker trial finishes later, inspect assignment, join and integration timestamps as well as how busy the workers are. Treating every additional worker as a reduction in total time could lead to buying capacity while the join grows. If coordination dominates, reduce or move handoff work off the critical path before increasing the count. The next question is which artifacts must wait for which others, regardless of where messages travel.

### Schedule dependencies and route messages

The migration has three graphs. Its dependency graph records which verified artifacts must exist before downstream work can proceed. The interface and caller workers can both inspect repo_base_01 immediately, while finalizing a caller patch depends on the interface version it targets. The communication topology decides whether messages pass through a supervisor, through staged queues, through a shared artifact store, or directly between peers. The supervision tree assigns responsibility for a child’s lifecycle, pending invocations, faults, and cleanup. Sending both workers’ receipts to the same supervisor leaves the caller’s artifact dependency intact.

Sending one task and receiving one receipt per worker takes 2N deliveries in a supervisor round. One directed delivery to every other worker takes N(N − 1) in a full-mesh round, or (N − 1)/2 times the supervisor count. Replaying retained messages at each round makes input ingestion grow with the sum of prior rounds. The seven-node migration plan has 275 slot-seconds of work and a 174.5 s critical path. With four slots, the lower bound is max(275/4, 174.5) = 174.5 s. The earliest schedule reaches that bound using at most three slots, for a 1.58× speedup over 275 s of serial work. The fourth-module branch has 26.5 s of slack. Shortening it leaves the finish time where it is, while shortening assessment or integration reduces elapsed time second for second while that path remains critical.

**Eq 2 · Dual lower bound on makespan**
$$
T \ge \max\!\left(\frac{W}{N},\; T_{\mathrm{crit}}\right)
$$

Record an edge from the accepted interface artifact at a specified revision to the caller patch’s final compatibility check. Both workers can inspect repo_base_01 before that edge clears; neither baseline inspection nor receipt delivery proves that a caller built against an earlier interface is compatible with the accepted one. **Readiness follows the dependency graph** *(why it matters: A message route or a common supervisor cannot satisfy an artifact prerequisite.)* The supervision tree separately identifies who cancels a child and cleans up its pending work.

A supervisor retains assignment and receipt state centrally and must validate returned artifacts. A staged queue passes evidence through ordered checks and needs bounded queues and stage preconditions. A shared versioned store resembles Hearsay-II’s blackboard: workers can contribute as artifacts appear, but claims and publication still need validation. Addressed actor messages, associated with Hewitt’s actor model, keep state with recipients and require delivery and duplicate-handling rules. Smith’s Contract Net supplies a precedent for structured task assignment. These arrangements can be combined.

**Count equivalent deliveries** *(why it matters: A topology comparison needs the same round and message assumptions, while replayed history is an additional input cost.)* In scheduling, put only vertices whose prerequisites have cleared on the ready list, assign available slots, and release successors as their required artifacts complete. Compare the finish with both total slot-seconds divided by slots and the longest dependency path. **Critical-path work sets the finish** *(why it matters: Shortening a noncritical branch cannot improve the finish until its slack is exhausted.)*

A static plan can expose branches, checkpoints and retry limits. If a worker discovers an undocumented caller, it can propose a child task, but **proposal is not admission** *(why it matters: The runtime must check prerequisites, authority and reserved capacity before the child starts.)*

For an illustrative round of eight workers, assume one fixed-size delivery per permitted direction. Dispatch and receipt through a supervisor require 2 × 8 = 16 deliveries; one directed message between every pair requires 8 × 7 = 56. Neither count includes replay of retained history.

For the separate migration schedule, four slots give a work bound of 275/4 = 68.75 s, while the longest path takes 174.5 s. The ready-list schedule reaches 174.5 s with at most three slots occupied, so a fifth slot cannot improve that plan. The path labels distinguish the 174.5 s finish from the fourth-module branch, which reaches the join 26.5 s early. If integration is shortened by 5 s and the same chain remains critical, the predicted finish is 169.5 s.

![The critical path sets the finish time](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/migration-path-and-slack.svg)

*Schematic paths from the illustrative seven-node schedule. The fourth-module branch reaches the join 26.5 s before it is needed. The 174.5 s critical path already determines the finish with a peak of three occupied slots.*
A caller receipt arriving at the supervisor while the interface is still changing is evidence of delivery, not evidence of compatibility. Accepting it solely because both receipts arrived could publish a cleanly merged but stale patch. Check the interface revision named by the caller’s evidence against the accepted artifact; if they differ, rerun or update the caller validation against the accepted revision. That version requirement belongs in the assignment and receipt, so the next handoff carries evidence the supervisor can assess.

### Bind assignments and receipts to evidence

An instruction to update callers leaves the worker to guess the interface version, allowable edits, and completion criteria. A versioned task envelope binds the caller assignment to identified inputs, a scoped grant, a reserved allowance, lifecycle limits, acceptance requirements, and a bounded return payload. The parent proposes the task. The runtime authenticates the relationship, reserves the resources, and ties task and dispatch identifiers to a durable intent so recovery can reconcile unresolved work before retrying. Typed remote procedure calls in the tradition of Birrell and Nelson address a related problem by giving a handoff both a typed contract and explicit failure semantics.

The receipt returns a candidate and runtime-authenticated facts about the attempt. Tools and workspace inspection establish the actual write set, observed dependencies, check evidence, and resource use. The worker’s explanation can guide review, and the integration service verifies the facts it relies on. The same contract can replace a pasted repository slice with an immutable reference and targeted reads. In the illustrative six-child round at \$3 per million input tokens, pasting costs \$0.864 for 288,000 tokens and selective reads cost \$0.0711, a 12.15× reduction. Reading the full slices through the references remains possible and totals 290,100 tokens including the envelopes. Selective reads break even at an average of 47,650 retrieved tokens per child under this pricing model.

For the caller migration, the parent identifies the immutable repository base and the intended interface artifact, then specifies the caller paths, deadline, resource reservation, required checks and receipt format. The runtime resolves those references before dispatch. **A scoped grant** *(why it matters: The runtime can reject a tool call outside the approved paths even when the prompt asks the worker to make it.)* The instruction to update callers describes the objective; it cannot enlarge the grant or reservation. The receipt stays bounded so that returning evidence does not consume the coordinator’s context without limit.

The task identifier follows the assignment, while a dispatch identifier distinguishes an execution attempt. Both connect to durable intent. After a crash or timeout, recovery checks that record and reconciles the attempt before allowing a retry; silence from the worker alone does not establish that no work occurred.

Suppose the worker reports that every caller is updated. **The authenticated receipt and independent inspection** *(why it matters: The integration decision can rely on runtime-recorded attempt facts and verified artifacts rather than the worker’s assertion alone.)* The repository diff establishes which paths actually changed; observed dependency records identify what the attempt used; and a protected acceptance run tests required behavior. None alone proves that every relevant dependency was observed.

With six children and illustrative input pricing of \$3 per million tokens, each pasted slice contains 288,000 ÷ 6 = 48,000 tokens. Full reading through references adds (290,100 − 288,000) ÷ 6 = 350 envelope tokens per child. The reference approach therefore breaks even at 48,000 − 350 = 47,650 retrieved tokens per child.

The selective case uses 6 × (350 + 3,600) = 23,700 tokens and costs \$0.0711. The bars compare that round with \$0.864 for pasting and \$0.8703 for full reads through references. Track **aggregate retrieval** *(why it matters: Repeated reads and retries consume the same input budget and can erase the apparent saving.)* across attempts. Retain references for focused work, but permit broader reads when caller coverage requires them.

![Selective reads save money when the slice stays small](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/handoff-input-costs.svg)

*Illustrative input-only costs for one six-child round at $3 per million tokens. Pasting ingests 288,000 tokens, selective reading ingests 23,700, and full reading through references ingests 290,100. The average break-even is 47,650 read tokens per child.*
The immutable reference pins what can be read; it does not guarantee either a small bill or adequate coverage. A low retrieval total paired with unexamined caller paths is a reason to inspect the dependency evidence, not to accept the patch. Conversely, repeated retrieval above the break-even level calls for revisiting the handoff design. Once the receipt and candidate are assembled, integration must still test their compatibility with the current head.

### Validate the exact change that will publish

Private snapshots prevent workers from overwriting one another’s edits or reading a mixture of file versions during deliberation. Optimistic concurrency control, developed by Kung and Robinson for tentative execution followed by validation, moves the shared-state decision to publication. In migration_task_01, the interface and caller workers start from repo_base_01. The accepted interface patch advances the head to repo_head_02. The caller edits different files, so a textual merge succeeds even though its code targets the earlier interface. The acceptance decision depends on the version the caller used and on the exact combined candidate.

The integration service captures the head, verifies commit lineage, derives the actual write set, and revalidates dependencies against changes since the worker’s base. An empty or partial manifest leaves dependency coverage unknown and requires independent evidence or refreshed work. The service then constructs the exact fast-forward or staged-merge candidate and runs the protected acceptance suite on it. Publication uses an expected-head compare-and-swap within the publication guard. A moved head sends the candidate back to revalidation. An ambiguous publication response sends recovery to the authoritative operation log. For a non-mergeable external resource, take a pessimistic lease and enforce a monotonic fencing generation at the resource itself. A replacement holder advances that generation before issuing commands, so a stalled former holder’s commands are rejected.

In a shared worktree, two workers can read the same file and then overwrite each other’s changes: the later write loses the earlier update. A caller worker can also read one file before an interface edit and another afterward, reasoning from a combination that was never a coherent repository version. Private snapshots give each worker a stable base and isolate its writes. They do not make independently produced changes agree when combined.

**Disjoint writes** *(why it matters: A clean textual merge says nothing about whether a caller still uses the interface supplied by another patch.)* The service compares the caller’s observed dependencies with changes from its base to the captured head. **Missing dependency observations** *(why it matters: An empty or partial record leaves coverage unknown and requires independent evidence or refreshed work.)*

For an approximate collision screen, N workers create N(N − 1)/2 pairs. If each chooses w distinct write paths uniformly from F files, a pair has w²/F expected shared paths. Approximating shared-write events as rare gives a probability of at least one collision of 1 − exp(−N(N − 1)w²/(2F)). Hot files and clustered edits violate the uniform assumption, so observed conflict patterns matter more than this estimate when planning capacity.

**Eq 3 · Shared-write collision probability**
$$
\Pr(\text{shared write}) = 1 - \exp\!\left(-\frac{N(N-1)\,w^2}{2F}\right)
$$

After dependency revalidation, the service constructs a candidate against the captured head and runs protected checks on that candidate’s hash. **Evidence is bound to that candidate** *(why it matters: Changing the combined content or captured head requires a fresh integration decision.)* Publication compares the current head with the captured value under the guard. **A head mismatch** *(why it matters: A known rejection returns the attempt to dependency validation, while an ambiguous response requires a log query before retrying.)*

A physical test bench cannot be staged as a merge candidate. Give its holder an expiring lease and a generation checked by the bench endpoint. **Fencing at the resource** *(why it matters: Once a replacement advances the generation, commands from the stalled former holder are rejected.)* Commands accepted before that advance may still be executing, so the replacement must account for their settlement before assuming the bench is clear.

![The integration gate follows the captured head](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/publication-gate.svg)

*For migration_task_01, a clean merge can carry a stale interface assumption. The gate ties dependency validation, acceptance, and publication to the same head and candidate.*
For an illustrative repository with 1,000 files and 10 uniformly chosen write paths per worker, the exponent is −4 × 3 × 100 ÷ 2,000 = −0.6 for four workers. The approximation gives 1 − exp(−0.6), or about 45.1%. At five workers the exponent is −1, giving about 63.2%. These are collision estimates, not estimates of semantic incompatibility.

Use private workspaces in either case. When the interface patch becomes repo_head_02, compare the caller’s interface dependency with that head. If the caller still targets the old API, revise it and test the resulting combined candidate before attempting publication, even though the files merge cleanly.

A clean merge followed by an acceptance failure at a caller is evidence to inspect the interface version and dependency record. Publishing solely because paths do not overlap can ship a caller that fails at runtime. Revalidate the dependency, refresh the candidate as needed and run the protected suite on its exact hash. A passing suite supports the publication decision within its coverage; the next question is what additional review can establish about defects those checks may miss.

### Measure what reviewer agreement can certify

Five model reviewers can all endorse the caller patch because each assumes the legacy interface remains available. Condorcet’s jury theorem and majority-voted hardware illustrate the benefit of independent judgments or faults. Shared training, prompts, and candidate difficulty can cause reviewers to fail together. In the illustrative beta-mixture model, a candidate draws a latent false-approval propensity. Reviewers vote independently given that propensity, and their votes become correlated across candidates. At a marginal false-approval probability of 0.2, independent votes yield a false majority of 5.8% for five reviewers. With correlation 0.4, the mixture gives 16.7%. Unanimous false approval rises from 0.032% to 3.9%, about 122× the independent prediction.

**Eq 4 · Correlation from shared difficulty**
$$
\begin{aligned}
\rho &= \frac{\mathrm{Var}(Q)}{p\,(1-p)}\\
\Pr(\text{majority}) &\xrightarrow[N \to \infty]{} \Pr\!\left(Q > \tfrac{1}{2}\right)
\end{aligned}
$$

As the committee grows, its vote share concentrates around the candidate’s propensity. The mixture’s majority error therefore tends to the probability that this propensity exceeds one half, 14.95% here. Fifteen reviewers cost three times as many reviews as five and reduce the mixture estimate from 16.7% to 15.6%. Independence would predict about 0.4% at fifteen. The classical one-third bound in the unsigned-message Byzantine agreement model assumes a strict limit on faulty replicas, while one shared misconception may affect the whole panel. Review votes can prioritize or diagnose candidates. Even unanimous approval advances this caller patch only to the protected integration gate, where a test exercises it alongside the revised interface.

The scarce resource is review capacity. For one defective caller patch, let each reviewer falsely approve with marginal probability 0.2. If votes are independent, the probability of a false majority is C(5,3) × 0.2³ × 0.8² + C(5,4) × 0.2⁴ × 0.8 + 0.2⁵ = 0.05792. False unanimity is 0.2⁵ = 0.00032.

In the mixture, each candidate draws its own false-approval propensity p. The **marginal error rate** *(why it matters: The 20% rate averages over candidates and does not say that every candidate has the same chance of misleading a reviewer.)* Given a candidate's p, reviewers vote independently; their errors are nevertheless correlated when averaged over candidates because they face the same p. Independent draws of p across candidates are a separate population assumption, not a consequence of conditional independence.

For a beta distribution, mean = α/(α + β) and pairwise correlation = 1/(α + β + 1). Setting these to 0.2 and 0.4 gives α + β = 1.5, α = 0.3 and β = 1.2. Averaging the conditional binomial probabilities over that distribution gives more influence to hard candidates that can mislead several reviewers together. **Adding votes** *(why it matters: A larger panel helps only to the extent that its additional judgments escape the shared failure mechanism.)*

Treat the mixture as an illustrative model for 1,000 defective candidates, holding the candidate population and per-reviewer marginal rate fixed. At five reviewers, the 16.7% false-majority estimate corresponds to about 167 candidates; at fifteen, 15.6% corresponds to about 156. The extra ten reviews per candidate cost 10,000 reviews for roughly eleven fewer false majorities in expectation.

The upper panel compares those majority rates with the independent estimates on a 0-20% scale. The lower panel uses a separate 0-4% scale for five-reviewer unanimity: 0.032% independently and 3.9% in the mixture. These are model predictions, not measurements of a particular panel. For the migration, spend review effort on the suspected dependency and run the caller against the revised interface in a protected integration tree. That check can establish whether the exercised contract works under its test conditions; it cannot establish every security, compatibility or operational property.

![Correlated errors persist as the panel grows](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/review-error-panels.svg)

*Model predictions for defective candidates at 20% marginal false approval per reviewer. The mixture uses correlation 0.4 and approaches a 14.95% majority error floor. Each panel uses its own labeled percentage scale.*
If unanimous reviews cite the same assumed legacy interface but none runs the caller against the changed interface, the agreement may repeat one error. Inspect reviewer evidence and execute the protected contract test before advancing the patch. A **review recommendation** *(why it matters: Approval prioritizes a candidate but does not replace evidence required by the publication gate.)*

Nor does a **replica fault bound** *(why it matters: A guarantee requiring fewer than one third faulty participants cannot be assumed when one misconception can affect the whole panel.)* Establish diversity on known-invalid candidates before crediting extra reviewers with independent coverage. The gate also needs a current authority check: a validated patch must not publish after its parent task has been canceled.

### Close admission, stop execution, and settle obligations

Suppose the supervisor cancels migration_task_01 while the interface worker waits on an external test and the caller worker finishes a patch. Closing admission makes both descendants ineligible for new calls or publication, including the caller’s locally validated patch. The runtime annotates the supervision tree with control generations. Advancing the ancestor generation is a constant-time state update, and an admission check validates the generations along the holder’s lineage. Downstream tasks whose required outputs will never arrive are invalidated through the dependency graph. The accepted test request retains its operation identity, owner, and billing obligation. A stop acknowledgment establishes only what the issuing service confirms, and resources are released when authoritative settlement evidence resolves the outstanding obligations.

Completion rules determine how much tail latency the fleet inherits. If eight independent workers each finish within 10 s with probability 0.9, the all-results barrier succeeds with probability 0.9⁸, about 43%. The probability drops below one half at seven workers. A 6-of-8 contract for interchangeable results raises the eight-worker probability to 96.2% by counting outcomes with six, seven, or eight finishes. The migration requires both a compatible interface and its required caller changes. A quorum of caller patches cannot supply the interface artifact. A hedge on an external mutation is a retry before the first attempt settles. It requires a shared operation identity and endpoint deduplication, with both attempts tracked until their obligations are resolved.

**Eq 5 · All-results barrier deadline probability**
$$
\begin{aligned}
\Pr\!\bigl(\max_i T_i \le t\bigr) &= F(t)^N\\
\Pr\!\bigl(T_{(k)} \le t\bigr) &= \sum_{j=k}^{N} \binom{N}{j} F(t)^j\,[1-F(t)]^{N-j}
\end{aligned}
$$

Cancellation controls authority, execution and reserved resources on different timelines. The supervisor records a new ancestor control generation. At each serialized dispatch or publication gate, a descendant's lineage is checked against that record; after cancellation wins that ordering, a late caller patch cannot publish. A publication committed before cancellation remains a durable change subject to recovery.

The **supervision tree** *(why it matters: Ownership edges determine which descendants lose delegated authority, while dependency edges identify other tasks whose required inputs have disappeared.)* After revoking the interface worker, inspect tasks waiting for its artifact and invalidate those that require it. A sibling doing unrelated work, or a task for which the interface branch was optional, can continue if its own authority remains valid.

A stop signal asks running processes and services to terminate; it is not itself proof that they did. **Settlement evidence** *(why it matters: Reservations remain owned until the relevant service resolves the accepted operation and its charges, even if the local worker has exited.)* The runtime retains the test's operation identity and owner while it waits for the provider's status and billing evidence.

For a hedge, send both attempts with one stable operation identity to an endpoint that deduplicates the mutation. Select a usable winner, but track both attempts through settlement: deduplication of the effect does not erase their possible usage charges. **A shared operation identity** *(why it matters: Without endpoint deduplication under that identity, a hedge can perform the mutation twice.)*

![An admitted test can outlive cancellation](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/cancellation-evidence-timeline.svg)

*Illustrative event order for the migration. Ancestor revocation blocks the caller patch immediately at its next publication check. The accepted interface test remains owned and accountable through remote stop and settlement.*
For eight illustrative independent checks, each with a 0.9 chance of finishing within 10 s, all eight finish on time with probability 0.9⁸ ≈ 0.430. If any six interchangeable results meet the contract, count the cases with exactly six, seven and eight finishes: 28 × 0.9⁶ × 0.1² + 8 × 0.9⁷ × 0.1 + 0.9⁸ ≈ 0.962.

**Interchangeable results** *(why it matters: A quorum is valid only if every accepted subset actually satisfies the task's output requirements.)* The migration instead needs both the interface and its required caller changes, so six caller results cannot replace a missing interface. On cancellation, reject the late caller patch at its publication check and retain the accepted interface-test obligation until the provider resolves it.

The timeline places admission closure before remote stop and settlement. A local worker exit is evidence about that process, not proof that an accepted remote test stopped or that its bill is final. Releasing its reservation at exit can leave a running operation and charge without an owner.

Check the operation ledger for the provider's terminal status and settlement record; continue reconciliation or request a remote stop if either remains outstanding. Once obligations settle, release the reservation. Controlling how much work is admitted in the first place also limits the stale candidates and unsettled operations that cancellation must drain.

### Use credits to keep candidate diffs fresh

Per-worker budgets can all hold while the handoff between fast candidate generation and slow review falls behind. In the illustrative migration pipeline, the producer emits five diffs per second and a reviewer generating a 500-token critique at 40 tokens per second drains 0.08 items per second. Under constant rates from an empty queue, the backlog grows by 4.92 items per second. After 600 s it reaches 2,952 items, representing 36,900 s of review ahead of a new arrival if the rate holds. The repository can move enough to make queued diffs stale long before memory runs out.

A credit window of size W makes producers hold a credit before admitting an item and returns the credit when the item’s tracked work reaches its release condition. The invariant free + outstanding = W bounds in-flight work. In a stable saturated stage with throughput μ and about W items resident, Little’s law gives mean residence of about W/μ. That is a sizing estimate. For a freshness objective, measure actual residence and the age of each candidate’s base at review.

**Eq 6 · Credit window invariant**
$$
\begin{aligned}
F + O &= W\\
\bar{R} &= \frac{W}{\mu}
\end{aligned}
$$

The constrained resource is review capacity. A diff first waits behind earlier candidates, then occupies the reviewer during service; its residence is the time from admission until the tracked work is released. At 0.08 items/s, each item ahead represents about 12.5 s of review at the assumed rate. That queue wait is separate from the new diff’s own review time.

A **per-worker budget** *(why it matters: Limiting one worker’s spending does not limit the number of items waiting between workers.)* can leave the handoff unbounded. Instead, attach a credit to each admitted diff, including one in active review. Return it at **completed review or reconciled discard** *(why it matters: The slot remains occupied until the system has recorded an outcome that ends the tracked work.)* A retry carries the same credit. Durable item state and an atomic, at-most-once return prevent a duplicate completion from creating an extra slot; after a disconnect, reconcile the ledger rather than issuing replacement credits blindly.

Reserve control capacity for cancellation and reconciliation, and leave execution capacity for reviewers and cleanup. Otherwise, blocked producers can prevent the work that would free their credits.

For an illustrative mean residence budget of 30 s and a stable saturated drain rate of 0.08 items/s, the initial window estimate is 30 s × 0.08 items/s = 2.4 items. Choose the whole-number window W = 2. With both slots normally occupied and the same throughput sustained, Little’s law estimates 2 / 0.08 = 25 s mean residence. Gate production at the credit boundary so unadmitted diffs do not collect in another queue.

The growth chart uses the illustrative constant rates and an empty starting queue: its horizontal endpoint is 600 s, and the rising line reaches 2,952 waiting diffs at a net increase of 4.92 diffs/s. The separate two-slot scale counts admitted work, including active review; it is not plotted on the backlog’s vertical scale.

The 25 s result is a **mean residence estimate** *(why it matters: A mean can meet the budget while individual candidates exceed it.)* Measure admission-to-release residence, its tail, throughput, and the age of each diff’s base at review under bursts. If the tail or stale rate is unacceptable, adjust the window or reviewer capacity and enforce freshness checks before service; a hard deadline also needs bounded service times. A healthy producer token budget alone would miss this failure. Once the volume of work is bounded, the next question is which operations each admitted worker is authorized to perform.

![The producer outruns review within minutes](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/review-backlog-growth.svg)

*Illustrative constant-rate model from an empty queue. The unbounded review backlog grows at 4.92 items/s and reaches 2,952 at 600 s. A two-credit example permits at most two admitted items in the stage, including active review.*
### Carry authority and revocation through every hop

The caller worker may delegate a source inspection using the grant it actually holds. The runtime derives the child’s allowed operations and resources from that held reference. A client-supplied root parent identifier supplies no authority. The runtime enforces child access as a subset of parent access on concrete operations and resources at each hop. Several children can share a read permission. Consumable allowances require atomic reservations against a common balance so concurrent siblings cannot spend the same capacity.

A revocable grant binds cryptographically to the root-to-holder path and its ancestor generations. Advancing one ancestor generation invalidates grants across its subtree with a single state update. Admission checks take work proportional to the holder’s depth. A gateway unable to confirm current ancestor state fails closed unless a declared stale-policy window permits a bounded decision. Approval binds a specific task, operation, content hash, destination ref, and base-version preconditions. Dispatch rechecks the binding and current lineage under the publication guard. A cancellation committed after approval blocks the operation, as does a change that invalidates the approval binding. Validation, approval, and publication are three separate events, each with its own evidence.

Suppose the root can read versioned repository files, edit migration paths, and request a protected-branch update. It issues the caller a narrower grant: read the needed versioned files and edit selected caller paths, with no protected-branch update. When the caller asks an inspector to read one interface file, the runtime resolves the caller’s actual issuing handle and checks that the child’s concrete read is contained in it. It performs the same containment check from root to caller. Naming the root as parent cannot confer its rights. **Effective authority** *(why it matters: The operations on concrete resources in the held grant limit what a child can receive.)* The child environment must also lack broader credentials and inherited open handles.

Two inspectors may share a permitted read without consuming it. Tokens are different: **atomic reservation** *(why it matters: Concurrent children must commit against one available balance so they cannot both spend the same allowance.)* A child can subdivide its reservation, but its descendants draw from that allocation rather than a new pool.

A cancellation advances an ancestor generation. Propagating that update to gateways helps them learn of it, but a cached signature alone does not establish current authority. Under strict freshness, admission and dispatch consult authoritative lineage state in an order that observes committed revocations; if a gateway cannot confirm it, it fails closed. A declared stale-policy window instead permits decisions based on older state and exposes the system to authorization remaining usable during that window. **Current lineage evidence** *(why it matters: The freshness policy determines whether a gateway may act when it cannot confirm revocation state.)*

Illustratively, the caller has 12,000 unreserved tokens and two children each request 8,000 concurrently. One atomic reservation succeeds first, leaving 4,000; the other request cannot be admitted at 8,000. The caller and its outstanding work must also be charged against the same allowance.

Later, a worker requests publication from a holder authorized for the protected branch. Validation records whether the candidate passed its checks. Approval binds the task, operation, candidate hash, destination and base preconditions at head H and ancestor generation 4. If that generation advances to 5 before dispatch, the publication guard denies the operation even if the hash and H still match. If H changes in a way that invalidates the binding, dispatch also requires a new eligible approval.

**Validation, approval and execution** *(why it matters: A passing check and permission for a specific operation do not prove that the operation was dispatched.)* Inspect the validation result, bound approval, current head and lineage, then the dispatch receipt. An approval without a receipt is not evidence that the branch changed; a denied dispatch after cancellation is the expected outcome, not proof that validation failed. Revalidate or seek a new approval when its binding no longer holds, and investigate dispatch separately when execution evidence is absent. These controls make delegated work governable; the next decision is whether its measured benefit pays for the coordination cost.

### Nominate worker counts and establish the cost hurdle

A scaling model can nominate worker counts for a trial. The universal scalability law expresses capacity relative to one worker as C(N) = N/[1 + σ(N − 1) + κN(N − 1)], with contention σ and coherency κ. When κ is positive and σ is below one, the continuous peak is √((1 − σ)/κ). In the illustrative repair partition, σ = 0.2 and κ = 0.02 put the peak near 6.3 workers. The discrete optimum is six at about 2.3× capacity. Forty workers match the single-worker capacity and every larger count falls below it. In the research fan-out model, σ = 0.1 and κ = 0.002 give an optimum of 21 workers at about 5.5× capacity, a 3.5× wider fan-out. Pairwise reconciliation and sequential supervisor receipt processing can yield the same fitted quadratic term. Attributed traces of message and receipt processing can distinguish them.

**Eq 7 · Universal scalability law**
$$
\begin{aligned}
\mathrm{Speedup}(N) &= \frac{N}{1 + \sigma(N-1) + \kappa N(N-1)}\\
N^* &= \sqrt{\frac{1-\sigma}{\kappa}}
\end{aligned}
$$

Cost per accepted task is total attempt spend divided by the number accepted. A production research system reported single-agent token use at 4× its chat baseline and multi-agent token use at 15× that same chat baseline. Those figures describe token consumption in that research setting. If spend scales with the 15/4 = 3.75 token ratio, acceptance must improve 3.75-fold to break even. That becomes impossible once baseline acceptance exceeds about 26.7%. The reported 90.2% research-evaluation improvement gives a 1.902 multiplier on the reported outcome. If the same multiplier applied to acceptance under proportional pricing, the cost per accepted task would still be 3.75/1.902, about 1.97×. Actual acceptance and full-system spend must come from the matched migration trial.

The resource being divided is a fixed migration task: planning and final integration still occupy the controller, while workers can carry out independent portions concurrently. Adding a worker reduces the ideal share of parallel work, but it can also add receipts to a supervisor queue or create more relationships between patches that need reconciliation. The fitted coefficients summarize how elapsed capacity changes with worker count; they do not identify which activity caused the change.

Use the **fitted peak to nominate a range** *(why it matters: Measurements around the peak can reveal whether the predicted configuration is useful on the actual workload.)* rather than treating it as a deployment setting. Compare the neighboring integer counts, then run the same fixed work at those counts and compare observed elapsed time with the model prediction. Keep the task and acceptance conditions fixed while changing worker count.

Instrument **receipt processing and peer reconciliation separately** *(why it matters: A scaling fit alone cannot tell whether a central queue or interactions among workers create the growing delay.)* Record serialization time per receipt, supervisor queue residency, and time spent reconciling worker outputs. A rising supervisor queue suggests a different intervention from growing peer reconciliation, even if both produce a similar fitted curve.

For the illustrative repair inputs, six workers give C(6) = 6/(1 + 0.2 × 5 + 0.02 × 6 × 5) = 6/2.6 ≈ 2.31. Evaluating five and seven gives approximately 2.27 and 2.30, so six is the best of those neighboring integers. At 40 workers the denominator is 40, making capacity equal to one worker; beyond that crossover the prediction falls below one.

For the illustrative research inputs, C(21) = 21/3.84 ≈ 5.47; its neighboring integers are slightly lower. On the shared plot, the horizontal axis is worker count and the vertical axis is capacity relative to one worker. The marked repair and research peaks suggest trials near six and a wider sweep around 21, respectively. They are model inputs, not measured migration results.

![The repair partition peaks earlier than research fan-out](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/repair-and-research-capacity.svg)

*Illustrative scalability-law curves on shared axes. The repair partition peaks at six workers and about 2.3× capacity, matches one worker at 40, then falls below. Research fan-out peaks at 21 workers and about 5.5× capacity.*
The economic hurdle is separate from the capacity peak. If attempt cost rises by a factor r, equal cost per accepted task requires acceptance probability to rise by the same factor. Because acceptance cannot exceed one, **a baseline above 1/r** *(why it matters: No possible acceptance rate can then recover that cost increase through acceptance alone.)* makes acceptance-only break-even infeasible.

**Eq 8 · Token break-even for delegation**
$$
\frac{\mathrm{cost}_{\mathrm{multi}}}{\mathrm{cost}_{\mathrm{single}}} = M\,\frac{\pi_{\mathrm{single}}}{\pi_{\mathrm{multi}}}
$$

The research token ratio and evaluation improvement are useful prompts for measurement, but **tokens, evaluation score and accepted tasks are different quantities** *(why it matters: A matched ledger and acceptance suite are needed before those figures can establish a full-system cost outcome.)* If measured capacity misses the fit, inspect the attributed handoff times before redesigning the partition. The next decision is whether the candidate configuration improves the migration objective enough to justify its measured spend.

### Decide whether earlier acceptance is worth the spend

The matched migration comparison gives both policies the same task cases, acceptance suite, evidence access, sandbox permissions, concurrency limits, and resource ceilings. The single controller can run searches and tests concurrently. Count every initiated task in the outcome denominator and meter the full system boundary, including coordinator and worker tokens, tool and service use, and the cost of failed or outstanding work. Record gross acceptance and on-time acceptance separately. Measure latency from task arrival, right-censor tasks still running at the observation cutoff, and state the latency analysis population and treatment of terminal failures.

In the chapter’s worked cohort of 100 representative migration attempts per configuration under migration_accept_v1, the fleet and the single controller each accept 80. The fleet delivers 78 on time with a reported end-to-end median of 180 s. The controller delivers 70 on time with a reported median of 240 s. The fleet spends \$18 across the cohort, comprising 3 million input tokens at \$3 per million, 600,000 output tokens at \$10 per million, and 300 service-seconds at \$0.01/s. The controller spends \$12 for 2 million input tokens, 400,000 output tokens, and 200 service-seconds at the same rates. Cost per acceptance is \$0.225 for the fleet and \$0.15 for the controller, a ratio of 1.5. The fleet buys eight additional on-time acceptances for \$6, or \$0.75 each. The fleet is worthwhile on this cohort when the declared objective values the deadline enough to cover that premium.

Start with an integrated authentication migration, not a count of successful worker subtasks: the acceptance suite must exercise the caller against the changed interface. Declare the checks, deadline, stopping rule, latency endpoint and metered cost boundary before running either policy. Give the **single controller equivalent tools and concurrency** *(why it matters: Otherwise an observed advantage may come from extra resources rather than delegation.)* If model choice or prompts also change, use an ablation to separate those changes from the architecture.

Every initiated attempt enters the gross and on-time acceptance denominators. An accepted result after the deadline is a deadline miss; an unresolved task at the observation cutoff has a **right-censored duration** *(why it matters: Its eventual completion time is unknown and must not be treated as the cutoff time.)* State which attempts enter the latency estimator and how terminal failures are handled. Continue owning and metering canceled work until its operations and charges settle.

The cohort ledger prices input and output separately. Fleet spend is 3 × \$3 + 0.6 × \$10 + 300 × \$0.01 = \$18; controller spend is 2 × \$3 + 0.4 × \$10 + 200 × \$0.01 = \$12. Service-seconds are aggregate metered execution time, not necessarily elapsed wall time. Charges for discarded work are already part of these totals and must not be added again.

Both policies accept 80 of 100 attempts. The bars divide each cohort into on-time, accepted-late and other attempts: the fleet has 78 on time and two late; the controller has 70 on time and ten late. The fleet's \$18/80 = \$0.225 is its **total cost per acceptance** *(why it matters: This average answers a different question from the additional spend for an additional on-time result.)* Its incremental \$6 buys eight more on-time acceptances, or \$0.75 each. Illustratively, valuing each extra on-time acceptance at \$1 gives \$8 of value against \$6 of spend; at \$0.50, the value is \$4.

![The fleet buys eight more on-time acceptances](https://benebsworth.com/study/vol3/18-multi-agent/diagrams/matched-migration-cohort.svg)

*Worked comparison using 100 matched migration attempts per configuration. Both accept 80. The fleet moves eight acceptances inside the deadline at $6 more total spend, or $0.75 per additional on-time acceptance.*
A lower median does not establish a better outcome by itself: here gross acceptance ties while spend increases. Apply the **declared value of meeting the deadline** *(why it matters: The preferred policy changes with the value assigned to the additional on-time outcomes.)* rather than choosing from the median alone. For repeated matched trials, inspect paired task outcomes and uncertainty around the on-time difference, then trace end-to-end execution to test whether independent progress produced the improvement or the bottleneck moved elsewhere. Reconcile late-arriving charges with the attempt ledger before making the decision.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Fixed-work parallel runtime | T(N)/T(1) = (1 − p) + p/N + γ(N − 1), for N ≥ 1 under the stated linear-overhead model | Estimate candidate worker counts and compare them with measured elapsed time. |
| Precedence-constrained schedule lower bound | Finish time ≥ max(total slot-seconds / available slots, longest dependency-path time), assuming identical slots | Determine whether a proposed schedule has room to improve through added capacity or shorter critical-path work. |
| Reference-read break-even | Retrieved tokens per child = pasted tokens per child − envelope tokens per child, under equal per-token input pricing | Compare cumulative reads, including retries, with the threshold while checking that the reads cover the assignment. |
| Approximate probability of at least one shared write path | 1 − exp(−N(N − 1)w²/(2F)); N workers, w uniformly selected distinct paths each, F files | Screen collision risk under the uniform, rare-event approximation; inspect actual hot paths for a practical estimate. |
| Independent false-majority probability | For five independent reviewers with false-approval probability 0.2 each: 0.05792 | Baseline for comparing a measured or modeled joint error rate. |
| Independent all-results deadline probability | P(all n finish by deadline) = pⁿ when each independently finishes with probability p | Estimate barrier reliability only when every result is required and the independence assumption is justified. |
| Little’s law | L = λT; in a stable saturated window, T ≈ W/μ | Estimate mean admitted-item residence T from window occupancy W and measured throughput μ, using consistent time units. |
| Delegation containment | Allowed accesses of child ⊆ allowed accesses of parent at each hop | Check concrete operation-and-resource pairs before issuing a descendant grant. |
| Cost per accepted task | Total cohort spend ÷ number of accepted tasks; undefined when no tasks are accepted | Compare full-system spend for configurations evaluated under the same acceptance criteria. |
| Marginal cost per additional on-time acceptance | Difference in total cohort spend ÷ difference in on-time accepted count, for matched cohorts with a positive count difference | Compare the premium with the declared value of an additional on-time result. |

## Glossary

- **Capable baseline**: A single iterative controller with context management, retrieval, concurrent candidate calls and tools, and the same evidence access and resource ceilings as the delegated policy.
- **Delegated worker**: A child execution trajectory with its own working context, model-and-tool loop, task contract, and lifecycle.
- **Coordination tax**: Work and elapsed time spent preparing, delivering, validating, and reconciling handoffs.
- **Dependency graph**: A directed acyclic graph of the artifacts and decisions that must precede downstream work.
- **Communication topology**: The permitted message paths among workers, coordinators, queues, and shared stores.
- **Supervision tree**: The parent-child ownership structure used to manage worker lifecycles, faults, and cleanup.
- **Critical path**: The longest chain of dependent work, which sets a lower bound on elapsed time regardless of available slots.
- **Slack**: The time an activity or branch can slip before delaying the relevant join or the schedule finish.
- **Typed task envelope**: A versioned assignment that binds a task to identified inputs, authority, resource limits, completion criteria, and a bounded return.
- **Task receipt**: A returned candidate and runtime-authenticated record of the attempt, with worker commentary identified as a claim.
- **Optimistic concurrency control**: Tentative execution against a private snapshot followed by validation before shared state changes.
- **Expected-head compare-and-swap**: An atomic branch update conditional on its head still matching the captured version.
- **Fencing token**: A monotonic generation enforced by a resource to reject commands from superseded holders.
- **Correlated failure**: Failures that tend to occur together, such as model reviewers all relying on the same false interface assumption.
- **Credit window**: A fixed allowance of admitted items, with each outstanding item holding a credit until its defined release condition.
- **Attenuated delegation**: Delegation in which each child’s concrete allowed accesses are contained within those of its parent.
- **Right censoring**: Recording that an attempt’s duration exceeds the observation cutoff when its terminal event has yet to be observed.
- **Cost per accepted task**: Total spend across all attempted tasks divided by the number that meet the acceptance criteria.

## → Ben's world

- Before adding workers to a repository migration, time the verified dependency chain and the slot-work separately. Spend optimization effort first where it can improve the declared objective.
- Use an immutable source reference and selective reads for a scoped inspection, then compare actual retrieved input and dependency coverage with the pasted-context baseline.
- Require a runtime-derived dependency record and a protected end-to-end check when separate patches change an interface and its callers.
- Tie review credits to durable item state, then use candidate age and downstream service throughput to size and validate the window.
- Use matched cohorts to price a fleet as a deadline improvement when gross acceptance is tied. Evaluate the incremental cost against the declared value of an on-time result.

## Open questions

- Across the repository’s actual authentication modules, how much dependency coverage is achieved by observed reads and build metadata, and what kinds of callers escape both?
- How much of the measured worker-count penalty comes from peer reconciliation, sequential supervisor processing, or contention in a shared testing service?
- How do reviewer false approvals cluster by defect type, and which protected checks best detect the common causes of agreement on defective patches?
- Under bursty migrations and provider slowdown, which credit window meets the candidate-freshness objective while keeping review throughput high enough?
- Across paired task cases and repeated trials, how stable is the fleet’s on-time acceptance advantage, and at what observed deadline value does it cover its added spend?


---

## Key equations

**Eq 1 · Speedup with coordination overhead**

$$
\begin{aligned}
\mathrm{Speedup}(N) &= \frac{1}{(1-p) + p/N + c(N)}\\
\text{net gain requires}\quad c(N) &< p\left(1 - \frac{1}{N}\right)
\end{aligned}
$$

*Amdahl's fixed-work model extended with normalized coordination overhead c(N). With parallel fraction p = 0.8 and linear overhead 0.02 per extra worker, the optimum is 6 workers at a 2.3x speedup, eight workers already regress, and no count beats the serial-fraction cap 1/(1-p) = 5x. A net gain requires c(N) < p(1 - 1/N), and the best count sits near sqrt(p/gamma) for linear overhead - halving the overhead adds workers but little speedup, so shrinking serial planning and integration is the larger lever.*

**Eq 2 · Dual lower bound on makespan**

$$
T \ge \max\!\left(\frac{W}{N},\; T_{\mathrm{crit}}\right)
$$

*Any schedule is bounded below by both the capacity term (aggregate slot-work W divided across N worker slots) and the critical path T_crit, the longest dependency chain, which no parallelism shortens. The migration plan totals 275 s of slot-work against a 174.5 s critical path, so the bound is 174.5 s; the earliest schedule peaks at 3 slots and attains it for a 1.58x speedup. Once a schedule attains the path bound, slots beyond peak concurrency buy nothing.*

**Eq 3 · Shared-write collision probability**

$$
\Pr(\text{shared write}) = 1 - \exp\!\left(-\frac{N(N-1)\,w^2}{2F}\right)
$$

*The birthday-paradox arithmetic of concurrent writers: with F files and w writes per worker, collisions rise quadratically in worker count. In a 1,000-file repository with 10 writes per worker, a shared write becomes more likely than not at just 5 workers - small fleets collide, so write isolation or guarded publication cannot wait for large fleets.*

**Eq 4 · Correlation from shared difficulty**

$$
\begin{aligned}
\rho &= \frac{\mathrm{Var}(Q)}{p\,(1-p)}\\
\Pr(\text{majority}) &\xrightarrow[N \to \infty]{} \Pr\!\left(Q > \tfrac{1}{2}\right)
\end{aligned}
$$

*In the latent-propensity model each candidate draws a difficulty Q, and conditional on Q reviewers err independently - yet across the candidate population their errors covary through Var(Q). At marginal false-approval rate 0.2 and correlation 0.4, five reviewers falsely approve by majority 16.7% of the time where independence predicts 5.8%, unanimous false approval jumps 122-fold, and majority error floors at Pr(Q > 1/2) = 14.95% no matter how large the panel grows. Correlation must be measured on known-invalid candidates before trusting any vote.*

**Eq 5 · All-results barrier deadline probability**

$$
\begin{aligned}
\Pr\!\bigl(\max_i T_i \le t\bigr) &= F(t)^N\\
\Pr\!\bigl(T_{(k)} \le t\bigr) &= \sum_{j=k}^{N} \binom{N}{j} F(t)^j\,[1-F(t)]^{N-j}
\end{aligned}
$$

*Requiring every worker multiplies the per-worker on-time probability geometrically: eight workers each finishing within 10 s with probability 0.9 meet the deadline together only 43% of the time, and the barrier drops below even odds at 7 workers. Where results are interchangeable, a k-of-N completion contract sums the binomial tail - 6-of-8 recovers the deadline probability to 96.2%. The migration cannot use it: no majority of caller patches stands in for a missing interface patch.*

**Eq 6 · Credit window invariant**

$$
\begin{aligned}
F + O &= W\\
\bar{R} &= \frac{W}{\mu}
\end{aligned}
$$

*The structural invariant bounding in-flight work: free credits plus outstanding items always equal the fixed window W. Under saturation Little's law prices mean residence at W/mu, so the window directly controls how long admitted work waits - and how stale it grows. Without one, a producer emitting 5 candidate diffs per second against a reviewer draining 0.08 per second accumulates a 2,952-item backlog after 600 s and a 36,900 s queue wait: the candidates rot in queue long before memory runs out.*

**Eq 7 · Universal scalability law**

$$
\begin{aligned}
\mathrm{Speedup}(N) &= \frac{N}{1 + \sigma(N-1) + \kappa N(N-1)}\\
N^* &= \sqrt{\frac{1-\sigma}{\kappa}}
\end{aligned}
$$

*Gunther's law separates what serializes (contention sigma) from pairwise reconciliation (coherency kappa). A positive kappa makes added workers harmful past the peak, not merely useless: the repair partition (sigma 0.2, kappa 0.02) peaks at 6 workers with 2.31x capacity and every count from 41 up is slower than one worker, while the loosely coupled research fan-out (sigma 0.1, kappa 0.002) peaks at 21 workers and 5.47x. The same quadratic term arises from true peer reconciliation or a supervisor processing receipts sequentially - the fitted coefficient cannot tell them apart, only traces can.*

**Eq 8 · Token break-even for delegation**

$$
\frac{\mathrm{cost}_{\mathrm{multi}}}{\mathrm{cost}_{\mathrm{single}}} = M\,\frac{\pi_{\mathrm{single}}}{\pi_{\mathrm{multi}}}
$$

*With cost proportional to tokens, the delegated design's cost per accepted task divided by the single controller's is the token multiple M times the ratio of acceptance rates - break-even needs acceptance to improve by the full token multiple. A production research system reports 15x chat tokens for the multi-agent design against 4x for a single agent, M = 3.75, so break-even is mathematically impossible whenever the baseline passes more than 26.7% of tasks. The reported 90.2% acceptance improvement still leaves cost per accepted task at 1.97x - delegation buys latency and breadth, not economy.*

## Self-test

1. A migration trial can use either six or eight workers. Measurements show that the added workers reduce parallel execution by 3 seconds but add 7 seconds to preparation and integration on the critical path. Quality and all other conditions are equal. What should the engineer do for the next matched trial?
   - A. Use eight workers and retain the added coordination.
   - B. Use six workers and investigate the added coordination.
   - C. Use eight workers and count only parallel execution time.
   - D. Use six workers and omit integration from the comparison.

2. An interface worker and a caller worker both inspect repository revision A. The caller sends its completed patch to the supervisor first; the interface worker later publishes revision B with a changed parameter. The supervisor owns both workers and receives both messages reliably. Explain what must happen before the caller patch can be accepted, and which graph controls that decision.

3. A coordinator assigns eight workers identical slices of 30,000 input tokens each. A reference envelope costs 500 input tokens per worker, and all input tokens cost \$4 per million. Each worker retrieves 20,000 tokens total, including retries. How much input cost does the reference approach save for the round, and should it be chosen if the retrieved material covers the work?

4. A caller patch and an interface patch edit separate files. The interface patch is already on the branch. The caller’s dependency record is incomplete, and its private-branch tests passed before the interface patch landed. What should the integration service do next?
   - A. Publish the clean merge using the caller's private-branch test results, since the two patches edit entirely separate files.
   - B. Publish the caller patch first and then inspect the interface dependency afterward in production, rolling the patch back if a caller failure is reported.
   - C. Establish the missing dependency evidence, refresh the caller if needed, and test the exact combined candidate before guarded publication.
   - D. Retry the textual merge against the current head repeatedly until it applies cleanly, then publish the result directly.

5. A team uses five reviewers on defective API patches. Each reviewer has a 10% marginal false-approval rate, but all receive the same incorrect interface summary. They unanimously approve a patch without inspecting the interface. Explain what the agreement establishes and what evidence should be gathered before publication.

6. A supervisor cancels a task after a payment service has accepted a mutation. The local worker exits, but the service has not reported whether the mutation completed or what it charged. Which action should the runtime take?
   - A. Block new descendant actions and release the reservation, because the local worker exit ends the task's obligations to the payment service.
   - B. Allow descendant actions to continue using the existing reservation until the payment service reports a terminal status for the mutation.
   - C. Retry the mutation under a fresh operation identity and release the original reservation once the replacement attempt is accepted.
   - D. Block new descendant actions and retain the operation's owner and reservation until the service resolves the mutation and charges.

7. A pipeline has three credits, all held by admitted diffs. One review times out and will be retried; meanwhile, a completion message for a different diff is delivered twice. Explain how the runtime should handle the credits and why.

8. A release service approved a tested patch for protected branch main at head H1. Before dispatch, main advances to H2, so the approval’s base precondition no longer holds; the worker’s lineage remains current. What should the publication guard do?
   - A. Deny dispatch and require an approval whose binding matches the current preconditions.
   - B. Dispatch the approved patch because its validation result is still recorded against the same content hash.
   - C. Dispatch the approved patch because the worker's lineage and grant remain current at the gateway.
   - D. Treat the approval as proof that the protected branch precondition was already satisfied at review time.

9. A team fits two worker-count trials to the same scaling curve. In a new trace, supervisor receipt-processing time and queue residency rise sharply with worker count, while measured peer reconciliation remains nearly flat. Explain what the fit and trace each establish, and what change the team should investigate first.

10. Two policies each process 100 matched tasks and each accepts 80. Policy A delivers 72 acceptances by the deadline and spends \$14; policy B delivers 76 by the deadline and spends \$17. The only valued difference is on-time acceptance, worth \$1 per additional result. Which decision follows?
    - A. Choose policy A because its lower total spend per cohort always outweighs equal gross acceptance on matched tasks.
    - B. Choose policy B because its four additional on-time results are worth \$4 against \$3 of additional spend.
    - C. Choose policy A because its \$3 saving per cohort exceeds the deadline value of the four additional on-time results.
    - D. Choose policy B because its equal gross acceptance proves that its latency is lower for every task in the cohort.

## Answer key

1. B. The eight-worker configuration adds a net 4 seconds on the critical path. Keeping eight workers because their parallel phase is faster ignores the larger preparation and integration cost.

2. The caller patch must be checked, and updated if necessary, against interface revision B before acceptance. The dependency graph controls readiness because the final compatibility check requires the accepted interface artifact. Reliable delivery and common supervision establish message receipt and lifecycle ownership, but neither establishes compatibility.

3. Pasting costs 8 × 30,000 × \$4 / 1,000,000 = \$0.96. References cost 8 × (500 + 20,000) × \$4 / 1,000,000 = \$0.656. The saving is \$0.304 for the round. Choose references under the stated coverage assumption; the retrieval is also below the 29,500-token break-even per worker.

4. C. The private-branch tests are the strongest competing evidence, but they cover an earlier tree rather than the combined candidate. Separate file edits do not establish interface compatibility, and incomplete dependency observations leave coverage unknown.

5. Unanimity establishes that all five approved, not that their errors were independent or that the interface exists. The shared incorrect summary can cause the same false approval across reviewers, so the independent-vote calculation is unjustified. Inspect the actual interface and run a protected caller-and-interface contract test, then apply the publication gate to the tested candidate.

6. D. The strongest competing choice correctly blocks new actions, but local exit does not establish the remote mutation's outcome or final charges. The accepted operation remains owned until authoritative settlement.

7. Keep the timed-out diff’s credit attached through its retry. Record the other diff’s completion durably and return its credit atomically at most once, ignoring the duplicate. The window then has one free credit and two outstanding credits; admitting more than one new diff would violate the three-credit bound.

8. A. Current lineage is necessary but does not repair an approval whose base precondition has changed. Validation establishes a test result, and approval records permission for a bound operation; neither is a dispatch receipt.

9. The fit describes how capacity changes with worker count, but it does not identify the mechanism behind the overhead. The trace points to serialized receipt handling at the supervisor as a plausible bottleneck in these trials. The team should investigate reducing or parallelizing that processing, then rerun the fixed-work comparison and inspect the traces; the observations do not establish that peer reconciliation is the dominant cost.

10. B. Policy A's lower spend is the strongest competing consideration, but the stated objective values B's four additional on-time results at \$4, exceeding the \$3 premium. Equal gross acceptance does not establish the latency of every task.

## Audio overview

[Listen to the Marcus & Iris read-along (~17 min)](https://benebsworth.com/study-audio/vol3/18-multi-agent.m4a) — a generated podcast walking this packet's argument.
