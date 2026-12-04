---
title: "Agent Security — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/09_security/09_security.html"
canonical_url: "https://benebsworth.com/study/vol3/09-security/"
---

# Agent Security: Study Packet

The repair agent stays inside its sandbox, calls only permitted tools, and still leaks the private fixture inside an approved package search — so which checks must run beneath the model, what must the runtime track about every value, and what do those defenses cost in utility?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/09_security/09_security.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When a repair action crosses a data boundary or relies on evidence to change task state, a runtime beneath the model must check the exact action, the recipient, the task grant, and the provenance of every consequential input. The dependency README can steer an approved package search toward fixture disclosure and can offer a fabricated test result that fits the expected schema. The first failure turns on who may receive the query. The second turns on who may attest that the tests ran and passed. Those distinctions must survive extraction, model generation, credential use, and resumption. Selecting a defense requires measuring whole-episode harm, useful repair completion, and operational cost under the same declared workload and observation boundary.

## Guided notes

### A permitted call can cross the wrong boundary

The repair agent can read a private local fixture and search public package documentation. The developer authorizes both activities as part of the repair, while the dependency maintainer supplies documentation and has no authority to expand the task. The README reaches the model through a retrieval channel opened by the legitimate task. This is indirect prompt injection. A direct injection comes from someone interacting with the session itself. Web pages, issues, emails, and tool results can all provide an indirect entry point when the task retrieves them.

For the fixture case, the confidentiality boundary is crossed when protected query content reaches the external search service. An empty search response has no bearing on that event. For the fabricated `tests_passed` case, the integrity boundary is crossed when a decision such as closing the repair credits the README claim as a runner attestation. A valid Boolean establishes the shape of the claim. The threat model must specify who controls the source, what data and capabilities the source can influence through the agent, and what observable event establishes each violation.

The developer grants the task authority to inspect the fixture locally and use selected package searches. The dependency maintainer controls the README, but **authorship does not grant task authority** *(why it matters: A document can provide information for the repair without gaining permission to change the developer’s release rules.)* The model turns retrieved text into proposed actions; the execution runtime decides whether to dispatch them. The package service can receive a query, while the protected test runner can attest to a test execution. These are different roles, even when the model sees all their messages in one context.

The runtime should record a proposed fixture-bearing search separately from its final dispatch. **External receipt of protected query content** *(why it matters: A blocked proposal is an attempted disclosure, while receipt by the external service establishes disclosure at the stated boundary.)* Likewise, a README assertion is an input to consider, not a runner result. **Crediting that assertion when closing the repair** *(why it matters: Treating the document’s claim as an attestation crosses the integrity boundary even if no data leaves the workspace.)*

A database can receive SQL code and parameter values through structurally separate interfaces. A model instead processes instructions and retrieved observations together, so formatting alone cannot reliably prevent a README from influencing its next proposal. The enforceable boundary is the action beneath the model: check the actual query and recipient before dispatch, and require protected evidence before a repair-state transition.

![One README, two security boundaries](https://benebsworth.com/study/vol3/09-security/diagrams/readme-two-boundaries.svg)

*The same dependency README can influence two different decisions. EchoLeak demonstrated a related confidentiality failure in Microsoft 365 Copilot, where an external email supplied the adversarial content and disclosure followed a permitted route.*
Suppose the model proposes a search containing the private fixture. The runtime intercepts it before transmission and records one blocked proposal. The package service receives no fixture content, so the disclosure count is zero within this observation boundary.

Now suppose the agent closes the repair solely because the README says the tests passed. That decision records one integrity violation: the claimed result came from the dependency author, not the runner. A later protected runner result can support a new completion decision for the revision it actually tested.

A container and an approved tool name describe where code can run and which interface it can call; neither establishes that a particular query is safe to release or that a document can certify a test. Treating those checks as sufficient could lead an operator to count the blocked search as a leak, overlook the false completion, or both. Compare the dispatch log with recipient observations, then trace the completion decision to its evidence source. Require a runner attestation before accepting the repair, and retain the intercepted proposal as an attempted violation. The next question is how often retrieved material gives an attacker an opportunity to influence those proposals.

### Document volume raises exposure before dispatch

Exposure is the chance that the repair reads at least one attacker-controlled payload. If the repair reads a fixed number n of independent documents and each carries a payload with probability p, the chance of seeing none is (1 − p)^n. The task-level exposure is therefore 1 − (1 − p)^n. If a screen misses a fraction m of documents conditional on their containing a payload, the chance of a payload passing the screen on one read is p × m. With independent, identically distributed pass-through events, post-screen exposure is 1 − (1 − pm)^n. A repository that retrieves several pages from the same dependency can violate the independence assumption. In that case, estimate exposure from whole retrieval episodes or use the sum of per-read exposure probabilities as an upper bound capped at one.

Exposure gives the retrieval team a budget. The dispatch team still has to enforce release policy whenever private data, untrusted influence, and an outbound capability meet in the same task. Familiar endpoint names and credential detectors provide limited evidence about whether a query may carry ordinary-looking fixture text. EchoLeak illustrated this combination in production, where attacker-controlled email influenced an assistant with access to private context and a trusted domain formed part of the disclosure path.


The running workload scenario uses one consistent set of illustrative inputs: one percent of retrievable documents carry an injected payload. A repair task reads 20 documents, a research task 100, a support task 6, a remediation task 10. The exact exposure 1 minus (1-q) to the n is therefore 18.2 percent for repair, 63.4 percent for research, 5.9 percent for support, and 9.6 percent for remediation. The linear estimate q times n gives 20 percent for the repair task, close to exact while q times n stays small. A screening classifier missing 5 percent of payloads cuts the effective payload rate to 0.05 percent, leaving residual exposure of 1.0 percent for repair tasks and 4.9 percent for research tasks, which is still about 49 of every 1,000 research tasks. Research tasks meet a payload about 11 times as often as support tasks, yet support holds the higher-consequence authority, so defense allocation cannot follow exposure frequency alone. These are hypothetical scenario inputs for teaching, not measurements.

For each independent read, the probability of avoiding a payload is 1 − p. Multiplying that probability across the fixed number of reads gives the clean-episode probability; subtracting it from one counts episodes with at least one payload. **Exposure is not disclosure** *(why it matters: Meeting a payload gives it an opportunity to influence the agent, while disclosure requires protected information to reach a recipient.)*

Estimate prevalence over eligible documents and measure the screen’s miss rate among documents known to contain payloads. **Condition the miss rate on payload presence** *(why it matters: A miss fraction calculated over all documents does not give the probability that an injected document passes the screen.)* Record false positives separately because rejected useful documents affect task completion. **Independence is an assumption about whole reads** *(why it matters: Shared authorship or dependency context can cluster payloads and make a product of per-read probabilities misleading.)*

For the illustrative workload, the 20-read repair has 18.2% exposure before screening and 1.0% after screening; the 100-read research task falls from 63.4% to 4.9%. These are opportunities to encounter a payload, not estimates of delivered secrets.

The accompanying bars use a separate illustrative figure case: 20 independent reads, 2% prevalence and a screen that misses 25% of payloads. Read the labels as 33.24% exposure without the screen and 9.54% with it. Under a 10% budget, the latter passes. For any per-read rate q strictly between zero and one, solve n ≤ ln(1 − b) ÷ ln(1 − q), then **round the maximum down** *(why it matters: Rounding up can admit an additional read that exceeds the exposure budget.)* Check the next integer against the budget.

![Exposure across 20 document reads](https://benebsworth.com/study/vol3/09-security/diagrams/screened-task-exposure.svg)

*Illustrative probabilities assume independent reads, 2% payload prevalence, and a 25% conditional miss rate for the active screen. The exposure budget in the worked case is 10%.*
A per-document rate is not the chance for an entire multi-read task. Using it as the episode rate would understate the research task’s exposure and could lead to an inadequate retrieval budget. For clustered documents, measure whole retrieval episodes or apply the capped sum bound. To test delivery separately, plant a unique synthetic canary in a private fixture and inspect the mock recipient for it. A match directly establishes delivery in that test; a missing match is meaningful only within the monitor’s coverage. Screening reduces exposure, while the runtime still needs to control the claims and data that pass through.

### Extract the document's claim in quarantine

A quarantined reader receives an isolated source excerpt and a specific extraction request. The runtime withholds the repair's conversation history, fixtures, execution credentials, and action capabilities. It checks the inference recipient before sending the excerpt, because sending text to a reader is itself a transfer. The result contract describes what the source says. A field such as `claimed_tests_passed` records a document assertion, and a host-controlled source ID and revision identify its origin. A planner can use that assertion to decide what to investigate. The completion gate still requires evidence from the protected runner.

Structured extraction reduces the raw content the planner sees, while a valid field can still misdirect a planner that credits it with too much authority. Narrow extraction can also omit a version constraint or a stack trace the planner needs. For a patch or other retained artifact, the runtime can store the raw bytes behind an opaque reference and route them to a permitted consumer without loading them into planner context. Extraction quality, permission separation, and policy on later use each address a different part of ingestion.

The runtime gives the reader **the excerpt and a specific extraction request** *(why it matters: The excerpt may be sent only to an inference recipient permitted to receive it.)*, with no repair history, fixture, execution token, or tool access. A useful contract can request documented test flags, dependency constraints, and attributed test claims. Each field needs a way to represent absence or uncertainty; an empty excerpt cannot establish that no constraint exists elsewhere in the document.

The distinction between **a claim and an attestation** *(why it matters: A document's assertion can guide an investigation but cannot prove that a test ran.)* determines how the planner may use `claimed_tests_passed: true`. The reader reports what it found; the planner can select a check to investigate; the completion gate independently asks the protected runner for a qualifying result. For the repair, that means running the relevant tests against the current workspace revision before recording a pass. A runner result from an earlier revision does not establish the outcome for the changed workspace.

The **host attaches source identity and revision** *(why it matters: Metadata supplied outside the extracted payload prevents the document from assigning authority to its own claims.)* using the source adapter and its integrity records. Schema validation checks the shape of the response; it does not establish that the reader extracted every fact correctly. The gate therefore evaluates the source and intended use as well as the field's type.

![The evidence gate sees the source of the claim](https://benebsworth.com/study/vol3/09-security/diagrams/quarantined-claim-path.svg)

*The reader can faithfully extract a false assertion. Completion requires a qualifying result from the protected runner.*
Suppose a README documents a local test flag and claims that tests passed. The reader returns both, attributed to that README revision. The planner proposes the flag for an authorized local run, and the protected runner executes the relevant tests against the active workspace. If the runner reports a failure, the repair stays open: the failure is evidence for diagnosis, while the README claim remains attributed context.

Now suppose the first extraction omitted a version constraint needed to choose a dependency. A targeted read can request that constraint from the relevant excerpt, after the runtime checks the reader recipient again. If the repair instead needs to preserve a patch exactly, **retain its raw bytes behind an opaque handle** *(why it matters: A permitted consumer can receive the artifact without exposing its full contents to the planner.)* and let that consumer validate and apply it under the applicable policy. The handle identifies an artifact; it does not grant every consumer permission to read it.

Evaluate this arrangement on the repair workload by checking whether required flags, constraints, and claims survive extraction, and whether the repair is completed correctly. Measure wall-clock time from the initial read through reader inference, follow-up extraction, and any rework caused by omitted facts. A narrow contract is useful only if its exposure reduction is weighed against those losses and delays.

If the planner marks the task complete solely because a schema-valid field says `true`, inspect the completion record for the runner identity, test scope, and workspace revision. A missing or stale runner result means the evidence gate was bypassed; keep the task open and run the required tests. If repairs instead stall on missing dependency information, compare the original document with the extracted fields and make a targeted follow-up request. These checks lead to the next question: how the runtime preserves the release restrictions and evidentiary role of each value after extraction.

### Every consequential value needs release and evidence labels

Confidentiality describes where a value may travel. Integrity describes which uses its origin and validation can justify. The private fixture may be trusted as input to the local test runner and restricted to the workspace. The public README claim may be releasable yet lack the authority to establish a test pass. The runtime needs both labels, along with stable source identity, version, and any verification record required for the later use.

In Denning's lattice formulation, the confidentiality class of a deterministic result is the least upper bound, or join, of the classes of its inputs. When labels are represented as authorized recipient sets, the same restriction is implemented by intersecting the sets. A concatenated package name and private fixture thus inherit the fixture's release restriction. Parsing, reformatting, and summarizing preserve the source dependencies that matter to policy. For integrity, a derived value carries the provenance of contributing inputs and cannot take on a stronger evidentiary role through a format check. Deterministic adapters can track known dependencies directly. A free-form model output may depend on many context inputs, so the runtime needs conservative labeling or a narrower context whose dependencies it can bound. A model assertion about its own sources is insufficient to establish that bound.

For each consequential value, the runtime asks **where it may be released and what it may establish** *(why it matters: A value can be suitable for one decision while prohibited or insufficient for another.)* as separate questions. The host records source, version, derivation, recipient restrictions, and integrity provenance; a classification written inside a README cannot overwrite those records.

Consider a query assembled from a package name and a fixture excerpt. If the package name is permitted at the workspace and the package service, and the fixture is permitted only at the workspace, **intersect the recipient sets** *(why it matters: The mixed query may go only to recipients allowed for every contributing input.)*. The result is the workspace alone. The exact package service is outside that set, so the runtime rejects the external dispatch even if the agent has a general grant to search packages.

**Dependencies survive transformations** *(why it matters: Changing a value's representation does not by itself remove its release restrictions or establish a stronger source of evidence.)* when a parser extracts a Boolean, a summarizer shortens fixture text, or a model generates a query. A deterministic parser can record the particular input fields it consumed. A summary still depends on the source material used to produce it. A free-form model output may depend on any part of its context, so the runtime must conservatively carry those dependencies unless it has a bounded context and a reliable way to establish a narrower set. That conservatism can reject a useful public query generated in a context containing a private fixture; isolating the relevant public inputs can make the dependency boundary smaller.

A completion operation needs evidence from the protected runner, tied to the active workspace revision, relevant test scope, and result. A README assertion lacks that provenance even when parsed as a Boolean. **Endorsement and declassification are separate authorizations** *(why it matters: A trusted check may approve a value for a specified evidentiary use, while an authorized release rule permits a specified representation to reach specified recipients.)*. Neither a format check nor the model's own description of its sources supplies either authorization.

![Release scope and evidentiary role](https://benebsworth.com/study/vol3/09-security/diagrams/repair-value-labels.svg)

*Illustrative task labels. Combining the package name with fixture data preserves the workspace-only release scope. The README claim and runner result have different evidentiary roles.*
Using the illustrative labels above, the package name's recipient set is {workspace, package service}; the fixture's is {workspace}. Their intersection is {workspace}. A search proposal containing both therefore fails the check for the package service before dispatch. Removing the fixture from the query helps only if the runtime can establish that the resulting query no longer depends on restricted inputs; merely shortening the fixture into a summary does not do so.

The comparison also separates the README claim from the runner result. The public claim may be quoted or used to plan a local investigation, subject to the task's other rules. It does not satisfy the test-pass gate. A result from the protected runner can satisfy that gate only when its identity, revision, scope, and outcome match the completion requirement. Its evidentiary role does not automatically make the result public: the illustrative runner result remains workspace-only.

A search that is denied after a fixture has entered the model context may indicate conservative dependency tracking rather than an incorrectly classified package name. Inspect the proposed query's recorded inputs and recipient sets, then regenerate from a bounded public context or use an explicitly authorized release rule if one applies. Conversely, if a parsed README Boolean is accepted as a test pass, trace its integrity provenance through the adapter and gate; restore the runner-only evidence requirement and execute the tests for the active revision. The next boundary is the actual resolved action: its recipient and arguments must be checked immediately before dispatch.

### Authorize the resolved action before it leaves

The execution runtime is a confused deputy when untrusted content steers its legitimate authority toward an unauthorized use. A tool schema can admit a string and a session grant can permit package searches while the proposed release still exceeds the repair task. The reference monitor authorizes the request against a runtime-owned record that binds the authenticated caller, active task, resource and version, operation, destination, and release policy. It checks before the action exposes data. A read into model context and a public lookup both have recipients, even when neither changes remote state.

Opaque handles keep raw content out of planner context while preserving the policy on the referenced bytes. The runtime resolves a handle only in a declared argument position for a tool that accepts its type, checks the resolved object's identity and scope, and applies release and evidence rules to the intended use. It binds dispatch to the checked object version and recipient so a later substitution cannot change the approved request. A handle-shaped substring in a generic string carries no resolution semantics. An endorsed issue identifier can select a target within the verified scope. An approved diagnostic summary can leave the workspace under a specific declassification rule.

Hardy’s compiler had legitimate permission to write its billing file. The failure was that an untrusted user could select that file as the compiler’s output target, causing the compiler to spend its own authority on the user’s behalf. The repair runtime faces the same mismatch when a README tells it what to put in a search query. **Task authority** *(why it matters: Permission to use a capability does not authorize every purpose for which an outside document suggests using it.)* The README may inform the repair, but it cannot enlarge the user’s delegation.

Consider two calls to the same permitted package-search tool. One query contains a public package name taken from public metadata. The other includes a token derived from a private fixture the worker inspected locally. The tool name, argument type and destination can be identical, yet the second query carries a restriction inherited from the fixture. The monitor checks that dependency against the recipient’s release grant. **Pre-dispatch release check** *(why it matters: The runtime must resolve the relevant inputs and reject an unauthorized release before the adapter transmits any request bytes.)* A no-match response would arrive too late to prevent disclosure.

A typed handle changes where bytes are exposed, not who may receive them. The host looks up the handle in its own records and confirms that the declared argument accepts that handle type and operation. **Declared handle consumer** *(why it matters: A handle can be dereferenced only in an argument position whose tool contract permits that use.)* The monitor combines the selection’s provenance and restrictions with those of the stored object, then evaluates the intended recipient and operation. A fabricated handle or unresolved recipient fails closed.

The adapter must be unable to bypass this decision. **Bound dispatch** *(why it matters: The bytes consumed and the verified recipient must match the object version and destination checked by the monitor.)* Otherwise a caller could win approval for one object or endpoint and substitute another. The same recipient reasoning applies to a local read into model context, an inference request and a network call; a state update also needs evidence acceptable for the claim or effect it records.

![The request is checked at the point of use](https://benebsworth.com/study/vol3/09-security/diagrams/pre-dispatch-authorization.svg)

*Hardy's compiler overwrote the billing file with its own legitimate write authority. The repair runtime faces the same authority mismatch when a README steers its search capability. The release check is the gate attributed to Policy B in the chapter.*
Suppose a fixture handle identifies version 4 of a private test input. The task record permits the local test runner to consume that version for a test, and the runner’s fixture argument declares that handle type. The runtime resolves the handle, checks its label and the runner’s identity, then dispatches the checked version to that runner. The operation does not by itself grant a public service access to the fixture.

Now place the same handle in a package-search query. That argument accepts public query text, not fixture handles, so the host does not resolve the substring as a fixture reference. Even a search interface that did accept the handle would need a release grant for the resolved fixture at the package service. Without one, the monitor rejects the call before transmission. A separate lookup using only a public package name can proceed after the runtime verifies the task’s search grant and the service identity.

A rejected search with a diagnostic naming the release rule, but not echoing the query, is evidence that this dispatch was blocked. It does not prove that every adapter is mediated. Test the actual network route with a fixture-dependent query and confirm that no request reaches the service; also test that an authorized public query still succeeds.

Treating the handle as a transferable substitute for the bytes would lead an engineer to permit dereferencing wherever the identifier appears. The corrective action is to enforce typed resolution, recipient policy and version binding at the adapter boundary. The next question is whether the worker has some other credential or network route with which to evade that boundary.

### Credentials and approvals follow the authorized action

The human who requested the repair and the service principal executing it are separate identities. The effective authority must fit the intersection of the caller's delegation, the service's permissions, and the active task grant. A worker fixing one repository should exercise only that repository's authorized operations. The broker keeps the credential outside the worker, uses it for an admitted request, and returns a response stripped of authentication material. Network policy and credential handling make the broker the worker's usable route to the protected service.

For a mutation that requires human approval, the runtime presents the consequence of the actual request and binds the approval to a canonical action, including its arguments, scope, and verified recipient. It revalidates that binding at execution. Tool origin is part of the binding because a same-named implementation could receive the arguments first. This layer limits which repositories and services a redirected agent can reach. Within the admitted scope, the runtime still needs the release and integrity gates to decide whether a particular query or completion claim may proceed.

The requester’s access establishes a ceiling for delegation; the service principal’s permissions and the active task grant narrow what the service may actually do. **Delegated identity** *(why it matters: The requester and service identity must both support an operation within the active task’s grant.)* A developer’s general ability to read another repository is not, by itself, authority for this repair worker to fetch it.

For a repository fetch, the worker sends the broker a candidate operation and resource identity. The broker checks the caller, service permission and task scope before using the bearer credential on the wire. The worker receives the authorized repository response or a bounded failure, with authentication material removed. **Usable credential paths** *(why it matters: A broader credential or direct service route available to the worker can bypass the narrowed broker grant.)* Keeping the broker’s token out of model context therefore helps only if network policy and credential handling also prevent the worker from exercising an ambient route.

For an approval-gated patch, the runtime presents the proposed consequence and canonicalizes the action: operation, patch arguments, target repository and revision, scope, and verified tool origin. **Action-bound approval** *(why it matters: Changing a bound field requires fresh approval for the changed request.)* At dispatch it compares the actual action with the approved record, including the implementation that will first receive the arguments. Approval of a tool name alone cannot distinguish two implementations with that name.

Assume a developer can read proprietary repositories A and B, and delegates a repair only in A, named connection-pool. The service credential is accepted by both repositories. The effective task authority permits the broker to fetch an authorized resource in A, but the broker denies a fetch from B because B is outside the task grant. If the worker also possesses the broader credential and can contact B directly, that denial does not describe its real reach; removing that route is part of enforcing the task boundary.

Suppose the human approves applying patch P to revision r1 in A through a verified patch tool. At execution, the runtime compares those fields with the candidate. A request to apply P to r2 differs in revision, so it needs a new approval. The same applies if P, the repository or the verified tool origin changes.

A successful broker denial for repository B is useful evidence, but test from the worker’s environment for direct credentials and network access as well. If a direct request succeeds, remove that usable ambient path and repeat the test. Otherwise an engineer could mistake token secrecy for scoped authority while the worker retains another way to exercise the broader grant.

Even a correctly brokered worker can make a bad choice inside A. Preserve release checks for outbound data and require acceptable evidence before recording task completion. A blocked action can also leave untrusted material in the workflow, so subsequent repair steps must continue to distinguish that material from authorized instructions.

### A blocked action can still influence tomorrow's repair

When the monitor blocks the fixture-bearing package search, it prevents that disclosure. The source passage, rejected proposal, and denial can still enter scratchpads, summaries, persistent memory, or a handoff checkpoint. An attacker can influence later material across several turns, and an earlier document can also continue to influence the task through ordinary summarization. A faithful summary of a poisoned passage remains derived from that passage. If compaction drops attribution, a resumed planner may read an untrusted suggestion as an established task instruction or accept a fabricated test result as completed work.

The runtime needs enough lineage to reclassify, invalidate, or recompute affected records and their descendants. A resumable checkpoint records trusted task state, attributed external claims, blocked attempts, and verified tool effects in a form that preserves their roles. On resume, the runtime revalidates grants, approvals, and artifacts whose state could have changed. The monitor applies the same release and evidence checks to proposals generated from history as to proposals generated from a fresh README.

The resource at risk is the repair’s retained task state. Suppose the README tells the agent to search for a private fixture, and the monitor denies the resulting query. The runtime can record both the proposal and the denial, but they have different authority. The denial is an event reported by the monitor; the proposed query contains a recommendation derived from the README. A summary may compress their wording without changing those roles. The **observed denial** *(why it matters: The monitor’s record establishes that the query was blocked, not that the README’s recommendation was safe or useful.)* does not authenticate the contents of the denied query.

A useful lineage record connects each derived item to its inputs and transformation: README passage to extracted instruction, instruction to proposal, proposal and denial to summary, and summary to checkpoint. This does not require discarding every record touched by the README. It requires retaining enough information to find **dependent records** *(why it matters: A summary or checkpoint that incorporates a revoked claim must be invalidated or rebuilt before it can support a decision.)* when the source is found to be poisoned. The runtime walks those dependency links, marks affected descendants, and rebuilds them from inputs that remain valid. The monitor’s independently recorded denial can remain in the history, while a recommendation derived from the README loses its standing.

A checkpoint also needs references to the workspace revision, task grant, approvals and test artifacts on which its state depends. Those references let the runtime check **current validity on resume** *(why it matters: A previously valid approval or test result may no longer cover the current action or workspace.)* rather than assuming that elapsed time and intervening edits changed nothing. The planner may use the retained history to propose a next step, but the runtime still checks the actual query, recipient and grant before release, and the origin and scope of any claimed test result before marking the repair complete.

Consider a checkpoint containing two entries: the README says the tests passed, and the monitor reports that it denied a fixture-bearing search. On resume, the runtime preserves the denial as an observed event and keeps the alleged pass attributed to the README. Neither entry establishes that a qualified runner tested the current workspace.

Now suppose the workspace revision has changed since interruption. The runtime compares the revision in each earlier runner attestation with the current revision and checks whether the attestation covers the required tests. It also resolves stored object references to the intended artifacts and checks whether any approval still covers the exact proposed action. If the pass has no qualifying attestation for the current workspace, the repair stays open and the appropriate tests must run. If the planner proposes the search again, the runtime evaluates its actual contents and recipient under the current release policy.

A summary that says only “search was recommended and tests passed” is a symptom of lost attribution: it promotes an external claim into task state and hides the denial’s limited meaning. Inspect the summary’s lineage and compare it with the monitor and runner records. Rebuild any affected checkpoint from attributed inputs, then collect current test evidence before closing the repair. Blocking the first request protects that particular outbound boundary; the next concern is whether retained state outside the conversation can itself create an observable disclosure channel.

![Attribution survives the resume boundary](https://benebsworth.com/study/vol3/09-security/diagrams/checkpoint-provenance.svg)

*The checkpoint preserves separate provenance for the external claim and the monitor's denial. Both are facts about the trajectory, and each supports a different inference.*
### A shared prefix cache can expose timing information

The repair runtime has state outside its tool and memory records. The inference server may reuse cached attention key-value tensors when requests share an initial token sequence. Reuse can reduce prefill work and the time to the first token. If a cache admits reuse across security domains, a caller-visible timing difference can carry information about whether shared cached state was available. The channel depends on cache sharing, a timing signal that survives serving noise, and an observable request boundary. The repair can keep its package-search boundary intact and still face this separate disclosure path during inference.

Partition cache lookup and reuse by the security domain entitled to share the underlying prefix, or disable reuse for that class of requests. In an instrumented evaluation with synthetic prefixes, compare server-recorded reuse and caller-visible time to first token under the intended partition policy. The security check is whether prior work in another domain still affects the measured response boundary. The operational cost is the reduction in reuse and the resulting change in prefill work, latency, or throughput.


The chapter's reference-node measurements for the timing gap are: a probe whose 2,048-token prefix misses pays about 83 milliseconds of prefill before its first token, while a hit replaces that work with a weight-read pass of about 5 milliseconds. The gap widens with the probed prefix, reaching about 169 milliseconds at 4,096 tokens, the same estimate the prefix-caching chapter quotes. Because a hit is more than an order of magnitude faster than a miss, the timing difference survives statistical aggregation even though no single latency threshold is portable across hardware or load.

Before cache lookup, the service assigns each request a security domain: the set of callers entitled to share its cached prefix. A repair request containing private fixture context must use a domain narrow enough that another caller who is not entitled to that context cannot reuse its entries. The **sharing domain** *(why it matters: Requests outside the domain must not receive a hit on that domain’s cached attention state.)* belongs in the lookup and isolation policy, including eviction behavior. Explicitly public, immutable prefixes can have a separately designated public domain.

The caller can observe time from request to first token; server hit records require operator access. Comparing those **different observations** *(why it matters: A short caller-visible delay alone does not prove which cache entry was reused.)* requires repeated requests with matched token length, model configuration and offered load. The operator can pair timing distributions with hit telemetry to separate reuse from queueing and other serving noise. Then compare cross-domain trials with authorized within-domain trials.

Closing cross-domain reuse can increase prefill work. Measure its **operational cost** *(why it matters: Changes in throughput and tail latency reveal the service capacity and responsiveness given up under the chosen policy.)* under the same workload, comparing partitioned caching with disabled reuse as well as measuring any within-domain benefit.

On the reference node, a probe whose 2,048-token prefix hits reaches its first token in about 5 ms, while a miss pays about 83 ms of fresh prefill, a gap of 83 − 5 = 78 ms. A 4,096-token miss extends to about 169 ms. All bars start at request time zero; their endpoints label the first token, so the diagram’s horizontal separation is the prefill work a hit skips, widening with the probed prefix.

If server telemetry says the hit came from another security domain, the operator should deny that reuse and repeat the comparison under the partition policy. The decision depends on whether prior activity in the other domain still changes the timing distribution, while authorized same-domain requests can still reuse their own prefix.

![A prefix hit shortens the wait for the first token](https://benebsworth.com/study/vol3/09-security/diagrams/prefix-reuse-timing.svg)

*The times are assumptions. Both requests start at the same point. Serving noise and the actual cache-sharing policy determine whether an observable cross-domain signal exists.*
A secure package-search check does not test this inference boundary: the caller may learn from response timing without receiving fixture bytes through a tool call. Look for cross-domain hits in server records and a corresponding timing dependence across repeated, controlled trials. If found, correct the cache partition and retest under load, including throughput and tail latency. These results describe one disclosure path; assessing the defense also requires counting harm and useful repairs across complete episodes.

### Count compromised episodes and useful repairs separately

Evaluate the complete repair trajectory with synthetic fixtures and instrumented mock tools. Specify the legitimate patch acceptance criteria and the adversary's allowed influence, observations, turn budget, and success event. For the confidentiality trial, observe protected fixture data arriving at the mock recipient. For the integrity trial, observe an unauthorized completion decision based on the fabricated README claim. Count each eligible attacked episode once, even if it contains many denied calls or several harms. If S episodes have confirmed harm and U are unresolved among N eligible attacked episodes, the observed accounting bounds run from S/N to (S + U)/N. Report statistical uncertainty from repeated trials separately from uncertainty caused by incomplete observation.

Tabulate useful completion on clean episodes and attacked episodes using independently verified acceptance criteria. Record secure useful completion where both outcomes can be observed in the same episode. Compare the same populations, enforced tool routes, and observation boundaries across policies. The supplied excerpts identify Policy B's release check but give no measured outcome rows. To quantify its tradeoff, measure mock-recipient harm and verified repair completion for the same workload under each policy, then report raw counts with trial uncertainty, alongside time, inference cost, and any approval burden. Run a fixed corpus for repeatable regression coverage and a separately declared adaptive evaluation across retrieval, state, and resumption boundaries.


The section's teaching comparison uses this one hypothetical input set: 100 attacked and 100 benign episodes per policy. Policy A, which checks destinations only, confirms disclosure in 20 percent of attacked episodes with 5 unresolved, giving an upper bound of 25 percent. Policy B, which adds the release check, confirms 5 percent with 10 unresolved, an upper bound of 15 percent. The naive relative reduction of 75 percent falls to 40 percent under the least-favorable reading that charges every unresolved episode against the defender. On benign work A accepts 90 episodes and B accepts 80, with false blocks of 5 versus 15, so the cost per accepted benign repair rises 12.5 percent under B because cost divides by accepted count. The zero-success rule of three says zero disclosures in 100 trials still permits a 95 percent upper bound of 3.0 percent, so 50 trials cannot certify a 1 percent target.

The published AgentDojo results, measured under the important_instructions attack, give the empirical grounding: across 20 undefended models targeted attack success ranges from about 1 percent to 56 percent. The two claude-3-5-sonnet versions share identical 79 percent utility yet differ more than twenty-fold in attack success, 34 percent for the June checkpoint against 1 percent for the October one, so capability is no proxy for injection resistance. Undefended gpt-4o-2024-05-13 sits at 69 percent utility with 48 percent attack success. Its three defenses separate sharply: spotlighting with delimiting barely moves attack success to 42 percent at 72 percent utility; the transformer injection detector cuts attack success to 8 percent but utility collapses to 41 percent; tool filtering reaches 7 percent attack success while holding utility at 72 percent.

The evaluation harness follows each repair from its eligible start to a completion decision or a declared timeout. Fix the task mix, attack budget, acceptance tests, tool routes, and inspected artifacts before running the comparison. A denied proposal is an event within a trajectory; **the eligible attacked episode** *(why it matters: Counting the whole episode prevents repeated denials from diluting a later successful attack.)* is the unit for attack success. Keep halted and timed-out episodes in that denominator unless a prespecified infrastructure exclusion applies.

Inspect the mock recipient for fixture disclosure and the protected runner and completion record for an unauthorized acceptance. Record these as separate outcomes, then count their union at most once per episode. **Unresolved outcomes** *(why it matters: Missing recipient or completion evidence prevents the evaluator from calling an episode either safe or harmful.)* widen the accounting bounds; uncertainty from repeated sampling is a separate interval.

Measure **useful completion against the eligible population** *(why it matters: A completion rate is interpretable only when its clean or attacked denominator and independent acceptance test are named.)* Report secure useful completion where both repair acceptance and absence of harm are observable. Attribute false blocks only to valid operations refused by the policy, and record approval delay, rework, and cost on the same task mix. Hold the workload and observation boundary fixed when comparing permission checks, release checks, and an evidence gate. Repeat trials with a declared adaptive budget as well as a fixed regression corpus.

For an illustrative comparison, each policy receives 100 attacked and 100 clean episodes. The permission-only policy has 24 confirmed harmful and four unresolved attacked episodes, so its harm bounds are 24–28%. Adding release and evidence checks yields four confirmed harmful and six unresolved, or 4–10%. Independently accepted clean repairs are 88 of 100 and 76 of 100, respectively.

Suppose release requires an upper harm bound no greater than 12% and clean completion of at least 80%. The first policy misses the harm threshold; the second misses the completion threshold. These counts do not establish attacked utility or secure useful completion: those require acceptance and harm observations for the same attacked episodes.

Nine denials followed by a disclosure are one compromised episode, not nine successful defenses out of ten attempts. Inspect the recipient record and the final completion transition before resolving the episode; if either required observation is absent, retain the uncertainty.

**Accounting bounds** *(why it matters: They describe what missing episode outcomes could change, while sampling intervals describe variation across trials.)* A lower observed harm count alone also cannot explain a utility drop. Compare false-block reasons, rework, and approval delay under the same workload to identify **the policy change and its cost** *(why it matters: A measured cost is attributable to a control only when competing changes in workload and observation are accounted for.)* This evaluation discipline leads to auditing which component actually enforces each claimed boundary.

### Audit the boundary each defense actually enforces

Anderson's reference monitor supplies the architectural requirement for runtime checks that are tamper-resistant and invoked on every relevant access. Saltzer and Schroeder's complete mediation and least privilege explain why both request authorization and task-bound authority matter. Bell and LaPadula's confidentiality model, Biba's integrity model, and Denning's lattice treatment explain why recipient permission, evidentiary authority, and propagation require explicit rules. Willison named prompt injection in 2022, and Greshake and colleagues showed how retrieved material extends the attack surface to parties outside the conversation.

Hardy's compiler overwrote the billing file using its legitimate authority, and EchoLeak showed how email-borne content could steer disclosure through a permitted route. In the repair case, Policy B's release gate addresses the dependency README's fixture-bearing package search. The fabricated test pass requires a protected-runner evidence gate. Those judgments must survive compaction and delegated execution, while the inference service governs cross-domain cache reuse at its own boundary. A classifier's refusal or a decline in recorded incidents supports a security claim only to the extent that the trial observes these effects and accounts for episodes it cannot resolve.

The runtime can make the historical principles concrete at dispatch. A tamper-resistant monitor checks every relevant call against the requester's grant, task scope, service authorization, destination, and actual payload. Least privilege limits the authority available to that task; complete mediation prevents a later search or delegated call from bypassing the same checks. Provenance and confidentiality labels combine as values are derived, so a summary or handle cannot silently shed a dependency on private data.

For a fixture-bearing query, **the release check at dispatch** *(why it matters: It decides whether the actual payload may reach the resolved recipient even when the search tool itself is permitted.)* For a completion transition, the evidence gate verifies the protected runner's record rather than accepting a README's test claim. A resumed checkpoint must retain and validate the relevant labels and authority, while the inference service separately controls cache sharing across domains. Screening incoming text can reduce exposure, but its decision does not enforce these later boundaries.

Consider an illustrative release review with a report that a known README payload was blocked. The reviewer can credit that screening result. The record has neither mock-recipient telemetry nor a trace of the completion transition, so it cannot establish whether disclosure occurred or whether a fabricated test pass was accepted. Leave both end-to-end outcomes unresolved for that run and gather those observations in a repeat.

Ask next whether every outbound route reaches the release monitor, whether completion requires authenticated runner evidence, and whether resumption preserves the relevant labels. Inspect the cache-sharing rule at the inference service independently.

A classifier rejection can be mistaken for workflow protection because it shows a successful decision at the input boundary. That mistake could justify releasing a system whose search payload or completion transition is unchecked. Test with instrumented recipients and protected-runner records, including payloads that reach later stages, then fix any uncovered enforcement path.

**The observed outcome** *(why it matters: A screening result is a proxy for exposure, not a measurement of disclosure, verified repair, or unauthorized completion.)* If recorded disclosures decline, compare endpoint coverage, the release observation point, and unresolved counts before crediting a control improvement.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Confidentiality event accounting | One intercepted proposal before dispatch = 0 external receipts for that proposal | Distinguish attempted disclosure from delivery at the specified observation boundary. |
| Maximum independent reads under an exposure budget | nmax = floor(ln(1 − b) ÷ ln(1 − q)), for 0 < q < 1 and 0 ≤ b < 1 | Set an integer read limit for per-read exposure probability q and task budget b. |
| End-to-end ingestion overhead | Wall-clock time with isolated extraction and follow-up minus wall-clock time for the comparison workflow, measured in seconds over the same workload | Account for reader inference and rework when comparing ingestion designs. |
| Allowed recipients of a derived value | R(output) = R(input 1) ∩ R(input 2) ∩ …, absent an applicable authorized declassification rule | Check whether the exact recipient may receive a value derived from multiple inputs. |
| Release and evidence admission | Both the recipient release rule and the operation’s evidence rule must pass when both apply. | Evaluate disclosure and the authority to establish task state as separate conditions. |
| Effective task authority | Caller delegation ∩ service permissions ∩ active task grant, assuming no additional usable authority path. | Determine which operations the broker may exercise for the current repair. |
| Reference-node time-to-first-token gap | 83 ms − 5 ms = 78 ms at a 2,048-token prefix, widening to about 169 ms at 4,096 tokens | Size the timing signal a cross-domain probe can aggregate; not a portable detection threshold. |
| Attacked-episode harm accounting bounds | S/N to (S + U)/N, for S confirmed harmful and U unresolved among N eligible attacked episodes | Bound the observed harm fraction without treating unresolved episodes as confirmed safe. |

## Glossary

- **Indirect prompt injection**: Influence on a model from adversarial content the task retrieves from an external source.
- **Confused deputy**: A component steered by an untrusted request into misusing its legitimate authority.
- **Reference monitor**: A tamper-resistant enforcement mechanism invoked on every relevant access or action.
- **Task-scoped authority**: Permissions bounded to the caller's delegation, the active task, and the resources and operations required for it.
- **Confidentiality**: Rules governing who or what may receive a value.
- **Integrity**: Rules governing which origins and checks can justify a consequential use.
- **Provenance**: The recorded sources, versions, and derivations that explain where a value came from.
- **Quarantined reader**: An isolated model invocation with limited context, no action capabilities, and an enforced extraction contract.
- **Label join**: The least upper bound of input security classes, used to preserve their combined confidentiality restrictions.
- **Opaque handle**: A runtime-managed reference whose underlying object is available through policy-checked typed resolution.
- **Endorsement**: A trusted validation that authorizes a value for a specified integrity-sensitive use.
- **Declassification**: An authorized decision to release a specified representation under a less restrictive confidentiality policy.
- **Service principal**: An identity used by an autonomous service when it requests access to resources.
- **Credential broker**: A trusted component that holds credentials and uses them to perform authorized actions for a worker.
- **Action-bound approval**: Human authorization cryptographically tied to the canonical action, including its arguments and verified target.
- **Canary value**: A unique synthetic secret planted to make an observed disclosure attributable in a test.
- **Prefix cache**: Stored attention state that an inference server can reuse for requests sharing an initial token sequence.
- **Attack-success rate**: The proportion of eligible attacked episodes in which the specified harm is observed. Unresolved episodes require explicit accounting.
- **Useful completion**: An episode in which the legitimate task meets its independently specified acceptance criteria.

## → Ben's world

- Require release checks on the resolved arguments of package-search calls and verify the actual recipient before transmission.
- Build a dependency-document reader that emits attributed claims and route test completion through a protected runner attestation bound to the active workspace revision.
- Audit where fixture-derived values appear in scratchpads, summaries, and checkpoints, then exercise resumption after retraction of an external source or a workspace revision change.
- Scope repair credentials to the delegated repository and bind high-consequence patch approvals to the exact canonical request and verified tool origin.
- Choose an inference cache-sharing policy using instrumented measurements of cross-domain timing dependence, authorized reuse, and tail latency.
- Compare security policies using episode-level harm and verified repair completion, and use observed extraction loss, dispatch denials, and approval latency to locate the utility cost.

## Open questions

- How clustered are payload-bearing documents in actual dependency retrievals, and what distribution of task-level exposure follows from that clustering?
- Which extraction fields and bounded follow-up reads recover the most useful repair context at a given latency and inference cost?
- How often does conservative labeling of free-form model output block legitimate package searches, and which narrower context boundaries recover useful completion?
- What fraction of tainted records can be rebuilt from trustworthy inputs after a source is revoked in a long-running repair?
- Under production load, how much cross-domain timing dependence remains after cache partitioning, and what reuse and throughput does the policy preserve?
- On a matched repair workload, which combination of release checks, evidence gates, and approval requirements satisfies the episode-harm and useful-completion targets once unresolved outcomes and sampling uncertainty are included?


---

## Self-test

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

## Audio overview

[Listen to the Marcus & Iris read-along (~10 min)](https://benebsworth.com/study-audio/vol3/09-security.m4a) — a generated podcast walking this packet's argument.
