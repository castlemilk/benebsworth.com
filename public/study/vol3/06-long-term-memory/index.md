---
title: "Long-Term Memory — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html"
canonical_url: "https://benebsworth.com/study/vol3/06-long-term-memory/"
---

# Long-Term Memory: Study Packet

When the repair agent starts its next session, nothing inside the old context window survives — so what should the memory system have kept, how does a read prove what it actually searched, and what stops a stale r17 test log from masquerading as current truth?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/06_long_term_memory/06_long_term_memory.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

A new session can resume safely when every retained claim carries enough scope and provenance to verify what it means for the next decision. The connection-pool agent needs the candidate code at r18, the historical failure at r17, the passing r18 run of test_waiter_notified_on_return, and a progress note that identifies the unresolved integration checks. A retrieval result must disclose the snapshot, scope, and search it actually covered. The runtime can then stage evidence that fits the decision and the context budget. Publishing a new source generation changes which records qualify as current immediately, even while search indexes are catching up.

## Guided notes

### Reconstruct the repair at the start of a session

A new repair session starts by recovering the state needed for its next decision. The repository establishes what src/pool.py contains at r18. The r17 failure records the original defect under the conditions of that run. The r18 pass records what happened when test_waiter_notified_on_return ran against the candidate revision. The progress note points to the integration checks still to run. Each claim gets its authority from a different place. Source records establish code or user state within their scope. Observations establish what a particular execution recorded. Notes and summaries organize work and inherit the authority of their supporting evidence. Search indexes are derived views of those records. A model's context window provides working input for a call, and a compatible prefix cache can accelerate that call. The agent resumes by finding durable records and checking their claims against the designated sources.

The handoff keeps four items with different jobs. The repository record points to src/pool.py at r18 and applies to the candidate tree; **the designated repository snapshot** *(why it matters: The file at the specified revision establishes what that revision contains, even if the code has a defect.)* The r17 failure is a historical observation, while the r18 pass is an observation of one named test. Each run record needs its revision, test identity and execution environment so a later reader can tell which conditions produced the result. The progress note links those records and labels integration checks as pending.

When the repository advances from r17 to r18, the source changes first. An index derived from r17 does not become an r18 index merely because the repository has moved. Updating the index synchronously adds indexing work to the foreground update; updating it asynchronously lets the update finish sooner but leaves a period in which indexed coverage lags the source. A read must account for that difference.

**The targeted pass** *(why it matters: It supports the outcome of that test under its recorded conditions, not completion of the integration checks.)* Likewise, **a cache hit or progress note** *(why it matters: Neither establishes current source contents or test outcomes without the records that support the claim.)*

![What survives into the next repair session](https://benebsworth.com/study/vol3/06-long-term-memory/diagrams/repair-handoff-evidence.svg)

*The same test documents the original failure at r17 and a targeted pass at r18. The repository supplies the r18 candidate code, and the handoff points to the pending integration checks.*
The new session follows the repository pointer and verifies that r18 is the active candidate. In the handoff diagram, the r17 row identifies the historical failure, and the r18 row identifies the targeted pass; the lower labels point to the candidate file and the next checks. The agent retains the failure log to understand the original defect, then inspects the r18 run record for the test name, revision and environment. The progress note directs it to the pending integration checks. Its decision is to resume those checks, with a targeted pass recorded and integration readiness still open.

A handoff saying “repair complete” would be a useful lead, but accepting that conclusion without its supporting runs could turn an untested integration path into a release decision. The symptom is a completion claim whose linked evidence contains only the targeted test. Inspect the checklist and run records; execute or locate the missing checks before marking integration complete. The next read must specify which revision and records it needs, and report what it actually searched.

### Specify and audit a bounded read

**Eq 1 · The retrieval allowance**
A retrieval contract turns an information need into a bounded operation. A repair read specifies the question, the principal and permitted scope, the required snapshot or historical range, and the resource limits on search and returned evidence. The result envelope reports the scope and snapshot actually searched, the search semantics and completion status, and the provenance and applicability of each hit. A complete status means the declared search ran to completion under those semantics. A completed literal scan across both specified files can establish that a token is absent from that scope under its matching rules. An empty result from an interrupted or approximate search supports a narrower conclusion. The runtime decides what enters the prompt after checking authority, version, and relevance to the immediate decision. It treats retrieved text as evidence and counts the serialized envelope, record metadata, and bodies against the available context budget.

The runtime can issue one request for the waiter-notification implementation in the authorized workspace at r18 and another for the failure record explicitly scoped to r17. The principal, allowed paths, snapshot and execution limits travel with each request. A scope string describes the request; it does not itself grant access. The retrieval service checks access and returns an envelope describing **the scope actually searched** *(why it matters: The caller must compare it with the requested scope before relying on the result.)*

Suppose a literal search for a token completes across both specified r18 files and finds nothing. Under its stated matching rules, that establishes absence in those files at that snapshot. If the operation times out after scanning only one file, an empty response leaves the unvisited file unresolved; the caller should retry or search the remainder. **Completion under approximate search** *(why it matters: Finishing an approximate procedure does not prove absence because the procedure can skip relevant candidates.)* A continuation cursor, when supplied for partial or truncated output, can let a subsequent bounded request resume the read.

The **runtime stages the evidence** *(why it matters: It applies its authority, version and relevance checks before putting retrieved material into the model call.)* A retrieved document may contain instructions addressed to the agent; its relevant contents can still be evidence, but those instructions do not authorize actions. The staging budget must include **serialized metadata and the envelope** *(why it matters: Counting only record bodies can admit more evidence than the call can hold.)*

For an illustrative call budget of 32,768 tokens, reserve 2,048 for output and 24,576 for other input. The retrieval allowance is 32,768 − 2,048 − 24,576 = 6,144 tokens. An envelope costs 128 tokens, leaving 6,016 for records. Each complete record costs 512 body tokens plus 64 metadata tokens, or 576 serialized tokens. Ten records fit: 128 + 10 × 576 = 5,888 tokens, leaving 256. Eleven would require 6,464, so the runtime cannot stage an eleventh complete record.

Counting bodies alone would admit twelve, but their actual serialized cost is 128 + 12 × 576 = 7,040 tokens, exceeding the allowance by 896. For the r18 readiness decision, stage the current implementation, targeted run and integration checklist when available and complete. If a body must be shortened, retain its revision and source pointer so the remaining evidence stays interpretable.

An empty response is not enough to decide that a record does not exist. Treating a completed approximate query as exhaustive could cause the agent to abandon a relevant failure record; treating a timeout as absence could have the same effect. Check the envelope’s search semantics, actual scope, snapshot and status. Retry incomplete coverage or use an exhaustive search when the decision requires an absence claim. Once the runtime knows what evidence is needed and what a read can establish, it can choose when to retrieve and which search method fits the task.

### Choose when to retrieve and what to search

Known evidence can be staged by the host before inference. When a task names tests/test_pool.py and src/pool.py, pre-staging authorized excerpts avoids a model turn spent discovering them. Agentic retrieval earns that turn when an intermediate observation changes the query, such as a failing assertion that exposes an unfamiliar helper. The type of clue determines the lookup. A known path supports a direct read from a snapshot. A known identifier supports literal search with declared case and boundary rules. BM25 ranks term matches using signals such as corpus rarity, saturating term frequency, and document length. A parser can recover the function enclosing notify() or a call expression and its lexical scope. Apply eligibility restrictions to the ranking population so the ranked output answers the scoped question. When the report says 'a caller keeps waiting' and the implementation says notify(), vocabulary mismatch can justify broadening candidate generation.

The host can stage authorized excerpts from tests/test_pool.py and src/pool.py in the initial context because the task already names both paths. The **next query depends on an observation** *(why it matters: Waiting for the assertion to expose a helper name avoids guessing which dependency to inspect.)* if the failing assertion identifies a helper outside those files. At that point the agent can search for the observed name, subject to the same access and snapshot restrictions as the staged reads.

The clue determines what the retrieval service must return. Read tests/test_pool.py by path; search literally for test_waiter_notified_on_return under declared case and boundary rules; then use a parser to locate the function enclosing a matching notify() call. These are **different lookup contracts** *(why it matters: A token occurrence does not by itself establish the syntactic scope that contains it.)* A broad symptom such as “caller keeps waiting” instead calls for candidate ranking. BM25 can order passages whose terms match, but the order depends on the analyzer, document boundaries and scoring population.

A scope restriction also changes the population that can compete for the result cap. **Apply eligibility before the cutoff** *(why it matters: Otherwise ineligible high-ranked records can crowd eligible evidence out of the response.)* Alternatively, a service can keep traversing candidates until it fills the filtered quota, provided it reports an early termination as partial. If symptom terms return weak candidates, try **identifier splitting or synonym expansion** *(why it matters: A vocabulary mismatch can hide relevant code even when the implementation addresses the reported behavior.)* Inspect the resulting candidate in the current source rather than treating its rank as proof.

Suppose a request permits only tests/test_pool.py and src/pool.py and allows two hits. In the global ordering, two archived passages occupy positions one and two; a matching passage in src/pool.py is third. Taking the global top two and then filtering removes both hits, producing an empty response despite the eligible match.

Instead, rank within the two permitted files before applying the two-hit cap. The src/pool.py passage can now appear in the response. The agent can request its enclosing function from the same snapshot, then inspect the code around notify(). The example establishes why ordering the filter and cutoff matters; it does not establish that this call ran during the failure.

An empty post-filtered result is a reason to inspect the reported scope, cutoff and termination status, not evidence that the permitted files contain no match. Repeat the query with eligible-set ranking or a traversal that fills the filtered quota. If a literal search finds notify(), parsing can establish its enclosing function, while a test trace or other run evidence is needed to establish the executed path. Confusing those claims could send the repair toward an unrelated occurrence. The same eligibility boundary matters when the next lookup uses vector similarity: it determines how much an exact search must score.

### Size exact search before choosing approximation

**Eq 2 · The exact-scan bandwidth floor**
Dense retrieval can connect a symptom written in user language with a source passage expressed in implementation terms. A bi-encoder embeds records ahead of time, embeds the query at read time, and ranks vectors by a similarity or distance metric. An exact scan scores every eligible vector under that metric. Its raw vector payload is the eligible record count multiplied by the embedding dimension and bytes per component, and its component-level scoring work grows with record count times dimension. An approximate index explores a subset or uses a compressed representation to trade resources against agreement with exact neighbors. The eligible population after access and file restrictions determines the useful comparison. Benchmark the options on the same authorized snapshots and representative queries. Measure tail latency, agreement with the exact eligible top-k, and judgments of task relevance, along with the memory and maintenance costs of the index.

Start with the **eligible vector population** *(why it matters: Access and file restrictions determine which records an exact scan is allowed to score.)* for the repair query, then fix the snapshot, eligibility filters and similarity metric for the comparison. Record whether stored and query vectors are unit-normalized: inner product and cosine similarity give the same ordering for unit vectors, but a similarity score is not a probability that a passage answers the question.

For an exact scan, multiply eligible records by dimensions and bytes per component. **Raw vector payload** *(why it matters: This count excludes metadata, index overhead, query encoding, result selection and fetching source passages.)* is a useful streaming estimate, not the size or latency of the whole retrieval service. Component-level work grows with eligible records times dimensions; a bandwidth floor divides the bytes streamed by sustained bandwidth under the assumed access pattern.

Use the exact eligible top-k as the reference for **approximate neighbor recall** *(why it matters: Agreement is meaningful only when the metric, snapshot and filters match the reference search.)* Sweep the index's search effort at realistic filter selectivities, including restrictive scopes, and measure tail latency and index memory and maintenance costs. Separately judge whether returned passages help resolve the repair. **Neighbor agreement and task relevance** *(why it matters: An approximate search can reproduce exact neighbors faithfully even when those neighbors do not answer the repair question.)* Together with end-to-end latency, those measurements determine whether an index is worth its cost. Modified records also need new embeddings, and an encoder change can require re-embedding the corpus.

In an illustrative broad scan, 10 million eligible vectors with 768 FP16 components each use 768 × 2 = 1,536 bytes per vector, or 15.36 GB in decimal units. Assuming a sustained 50 GB/s stream, the vector-read floor is 307.2 ms. At two operations per component, the 15.36 billion operations take 15.4 ms at an assumed 1 TFLOP/s. The scan intensity is 1 FLOP per byte, twenty times below that host's assumed 20 FLOP per byte ridge, so the bandwidth floor dominates this model. Twenty such searches contribute about 6.1 seconds of vector streaming alone.

If the filter leaves 10,000 eligible vectors, the payload falls to 15.36 MB and the same bandwidth model gives about 0.31 ms. A 10 ms streaming allowance corresponds to about 325,000 vectors, before encoding or fetching costs. The accompanying bars use separate illustrative inputs: 256 components at four bytes each yield 1,024 bytes per vector, so 2,500 vectors produce 2.56 MB and 20,000 produce 20.48 MB. The labels are eligible counts and the bar values are decimal payloads per scan, not measured latency.

![Exact scan payload by eligible scope](https://benebsworth.com/study/vol3/06-long-term-memory/diagrams/eligible-vector-payload.svg)

*Illustrative assumptions use 256 components per vector and four bytes per component. Values are decimal megabytes of raw vector data per scan. Query latency requires measurement.*
A large catalog alone does not justify an approximate index. If the scoped exact scan meets the end-to-end latency budget, it provides complete metric-based neighbors without index recall loss. Measure the full request and compare an index on the same scoped queries; if tail latency fails or recall falls below the required level, adjust search effort or retain exact search as the measurements warrant. In either case, inspect the returned passage for task relevance. The next step can combine rankings from different retrieval methods while preserving the identity of the evidence each returned.

### Combine retrieval rankings without losing evidence identity

Lexical and dense retrieval produce complementary candidates. Lexical ranking can find the exact test identifier, and dense ranking can suggest the return path from the symptom. The branches use different score scales. Reciprocal rank fusion combines their orderings by adding a contribution of 1 divided by a chosen constant plus a candidate's rank in each list where it appears. Define candidate identity before aggregating. A source span's namespace, source, revision, and span identity allow two branches to contribute to the same eligible record while preserving the distinction between r17 and r18. Where the corpus includes execution logs, keep each run's identity and applicability. A reranker can examine a bounded set of eligible candidates more closely against the query. Source authority, version checks, and prompt staging still govern what the agent can use.

For the repair query, both branches should search the authorized namespace and r18 snapshot. If one index has not covered that snapshot fully, its result must disclose the gap; fusion cannot recover candidates that branch never returned. Each branch sends a capped, ordered list to the fusion step. **Ordinal ranks avoid score calibration** *(why it matters: A rank contribution can be combined with another branch's contribution without pretending their raw scores have the same meaning.)*

Before adding contributions, resolve each hit to a canonical identity: namespace, source, revision and span coordinates. **Identity includes scope and revision** *(why it matters: Matching paths alone cannot justify merging evidence from different tenants or code versions.)* Execution observations also retain their run identities and applicability, even when they name the same test. A larger fusion constant compresses differences between adjacent ranks; a shallow branch cap removes contributions below the cutoff altogether. Fix a tie-breaking rule so equal scores produce a reproducible order.

With a fusion constant of 10, the eligible r18 return-path span contributes 1/(10 + 2) from each list, for 0.1667 in total. The test-definition span contributes 1/(10 + 1) from lexical search and zero from the dense list, for 0.0909. The return path is sent first to the bounded reranker; the test definition remains available if its cutoff includes both candidates. These are illustrative ranks, not measured retrieval results.

Agreement helps order candidates, but it does not establish that a span is authoritative or that a test passed. Check the candidate's revision and source before using it to support a claim. To evaluate the reranker, record whether known relevant evidence entered the fused candidate set and whether the reranker then promoted it. **Separate candidate misses from reranking misses** *(why it matters: A reranker cannot promote a record it was never given.)* If the record was absent, inspect branch coverage and caps; if present but buried, evaluate reranking quality against its added latency. The next evidence path must connect any selected test observation to the code that run actually exercised.

### Link a run to the code it exercised

**Eq 3 · Geometric neighborhood expansion**

**One more hop blows the evidence budget**

| traversal depth (hops) | neighborhood tokens | retrieval allowance |
|---|---|---|
| 0 | 280 | 6144 |
| 1 | 820 | 6144 |
| 2 | 2440 | 6144 |
| 3 | 7300 | 6144 |

*Cumulative serialized tokens for the book's exact depth-k tree (branching factor 3, 180 tokens per node plus envelope) against the 6,144-token retrieval allowance of the same call. Depth 2 fits with room to spare at 2,440 tokens; depth 3 requires 7,300 and overflows. Depth, not node size, is the controlling retrieval decision, which is why graph traversal ships with explicit depth and visited-node bounds.*

The connection-pool diagnosis requires evidence from a run, its test definition, and the implementation. An explicit path starts at the r17 failure of test_waiter_notified_on_return, identifies the test and runtime recorded for that run, and follows the test into the corresponding r17 source. The candidate investigation follows its own r18 path from the passing observation to its supporting test and code. Record what each link establishes. A static call or dependence edge identifies a possible relationship, while execution evidence can establish which path a specific run took. An agent can get these links through successive bounded reads. A maintained code property graph supports repeated traversals through abstract syntax, control flow, and program dependence. For broad architecture questions, GraphRAG community summaries can orient the search across subsystems. Their supporting entities, edges, and source revisions carry the authority for concrete claims.

Start with the r17 failure record and follow its recorded test revision and runtime environment to the matching test definition, then inspect the pool operations that test calls. Build a separate path from the r18 passing run through its own test and implementation. **Each run has its own anchor** *(why it matters: Its revision and environment determine which test and code the observation can support.)* Compare corresponding r17 and r18 source regions explicitly rather than crossing from one run into the other revision's code.

A call edge can identify a possible route from the test to the return operation; a dependence edge can identify state that influences waiter notification. **A static edge is not an execution trace** *(why it matters: It supports a possible relationship but does not establish that a particular run took that path.)* Use telemetry from the relevant invocation when the decision depends on the branch actually taken.

Limit traversal to useful edge types and directions, track visited nodes, and cap depth, node count and staged tokens. Record a **budget boundary** *(why it matters: A stopped traversal leaves unexplored relationships, so its absence of further evidence is not proof that none exists.)* For a broader architecture question, a community summary may point toward related subsystems. Treat that **summary as a lead** *(why it matters: Its linked entities, edges and revisioned sources must be inspected before making a concrete claim.)*

In an illustrative expansion with branching factor 3, the cumulative node counts at depths 0 through 3 are 1, 4, 13 and 40. At 180 tokens per node plus a 100-token envelope, those totals cost 280, 820, 2,440 and 7,300 tokens. Against a 6,144-token allowance, depth 2 fits; depth 3 does not. After the envelope, 6,044 tokens remain, enough for 33 complete node records, so the traversal must report that it stopped before covering all 40.

For this repair, permit two hops from each run: one to its test definition and one to the implementation it calls. The parallel paths label the r17 failure and the r18 targeted pass separately. The latter records a pass for the named test; broader integration checks remain pending.

![Follow each run through its own revision](https://benebsworth.com/study/vol3/06-long-term-memory/diagrams/repair-evidence-paths.svg)

*Follow the run metadata to the applicable test definition, then inspect the call path in src/pool.py. The r18 pass covers the named test. Integration checks remain pending.*
The shared test name makes the logs easy to conflate, but their revision and environment determine their scope. Treating the r17 failure as current could send an agent back to an already changed implementation; treating the r18 targeted pass as a general integration pass could close the repair too early. Inspect run metadata and the linked source revisions, then run the applicable integration checks before claiming broader success. Record the resulting observations with their provenance so a later session can admit only claims supported by those runs.

### Record evidence promptly and admit durable claims carefully

The runtime records a tool's raw observation as soon as it is available, with the source and execution metadata needed to use it later. Reflection, summaries, and embeddings can follow asynchronously, so they can fail or be retried while the observation remains available. Proposed durable claims go through admission before semantic deduplication. The runtime checks who asserted the claim, what evidence supports it, and where and when it applies. A user moving a meeting cutoff from 10:00 to 11:00 changes the rule within the same scope. A Friday-only cutoff can coexist as a narrower exception. A rule stated for a New York team calendar needs its calendar and time zone to travel with it. Later reads revalidate applicable support, expire tentative records according to policy, and follow deletion through derived representations. Consolidated lessons link to underlying evidence so that several summaries of one diagnostic guess still count as one unsupported inference.

A scheduling preference is a durable record, not just a sentence in an embedding store. For the New York team calendar, store the asserting user, cutoff, calendar, time zone, effective scope and a pointer to the original statement. The **evidence status** *(why it matters: An inference must remain distinguishable from a rule the user actually stated.)* determines how confidently a later session can act on it. A pattern of declined invitations may suggest a preference, but it does not establish the same claim as an explicit instruction.

Admission checks permissions, record type and whether the evidence supports the proposed wording. Finding a time in a transcript is insufficient if the surrounding statement limits it to Fridays. A fidelity check for free text can itself make mistakes, so its acceptance is not proof that the summary is faithful. Only after these checks should similarity retrieve candidates for comparison. The **relationship between claims** *(why it matters: A repeat can be deduplicated, while a replacement, reversal or exception changes the applicable state.)* requires comparing the entity, scope, effective time and negation. A repeated 10:00 rule adds no change; an unrestricted 11:00 update replaces it; Friday-only 11:00 coexists with it; and an explicit reversal of an earlier preference changes the rule rather than repeating it.

Applicability is evaluated against the **calendar and time zone** *(why it matters: The same local clock time can govern one calendar while saying nothing about another.)* recorded with the claim. The user and the relevant calendar stay fixed when deciding whether an update replaces the earlier rule; a different calendar requires separate evidence.

Suppose the user first states a 10:00 cutoff for the New York team calendar and then explicitly changes that same rule to 11:00. The later statement has the same owner and scope, so the active cutoff becomes 11:00. A 10:30 invitation on that calendar is before the active cutoff. A 9:30 London client invitation on the travel calendar cannot be decided from the New York record; look for a rule applicable to that calendar.

If the second statement instead says 11:00 on Fridays only, retain both records: use 11:00 on Fridays and the original 10:00 on other days within its scope. The illustrated cases use these assumptions; they are not measurements. Now consider a separate failure: the r18 test runner returns, the runtime durably records its output and execution identity, and the process crashes before reflection completes. On restart, it can retrieve the **raw test observation** *(why it matters: The recorded output and its execution metadata survive even when a generated summary does not.)* and retry summarization or embedding from that identity rather than inventing a test result.

![Similar wording can change different parts of a rule](https://benebsworth.com/study/vol3/06-long-term-memory/diagrams/preference-admission-decisions.svg)

*The New York team calendar is the illustrative baseline. A same-scope update replaces its cutoff, a Friday exception narrows applicability, and the London travel calendar requires a rule of its own.*
If similar wording is treated as proof of equivalence, an admission gate may discard the 11:00 update or erase the Friday exception. Test the stored records with requests for the same calendar on different days, a different calendar and an explicitly reversed preference; inspect both the selected rule and its supporting statement. Correct the admission comparison if the result ignores scope or negation.

Later reads must also check whether support is still applicable. Several summaries linked to **one underlying source** *(why it matters: Repeated derivatives of one diagnostic guess do not provide independent corroboration.)* remain one source, not several confirmations. Expiration or deletion must propagate through **derived representations** *(why it matters: Postings, pending embeddings, graph links and cached summaries must stop exposing a claim whose retention has ended.)* as well as the primary record. Check those paths, including queued work that completes late, and retire or rebuild affected derivatives. The next problem is making that retirement visible to reads while indexes are still catching up.

### Keep current reads sound during index refresh

**Eq 4 · The write-path cost ratio**
When the workspace commits r18, a background index can still contain r17. Event delivery alone leaves a race in which a query reaches the search gateway before the invalidation arrives. In a runtime that coordinates source writes, the source coordinator publishes the new generation and active watermark atomically. Index entries carry the source generation or dependency versions from which they were derived, and the read gateway checks those identities against the snapshot required by the request before admitting evidence. This gives current reads a boundary that survives queue lag, clock skew, and ambiguous filesystem timestamps. Dependency tracking identifies the affected chunks, postings, embeddings, graph edges, and summaries. During refresh, the gateway can read from pinned r18 source for a direct lookup, use a current-source fallback for a supported search, or report reduced coverage and allow a retry. An explicitly historical request can still retrieve the r17 failure with its original scope.

Consider a known-path request arriving just after a coordinated source commit. The **atomic commit and watermark publication** *(why it matters: From that boundary onward, a current request must be evaluated against r18 even if index maintenance has not run.)* makes r18 the active source generation. The index may still return an r17 candidate, but its generation tag fails admission for that request. The **generation identity check** *(why it matters: Comparing source identities at admission excludes stale evidence even when timestamps are ambiguous or the queue notification has not arrived.)* establishes whether a candidate is current; a notification instead schedules maintenance.

At the same instant, a request explicitly pinned to r17 has a different admissibility test. An r17 failure record can answer that historical request if its scope and provenance match, while it cannot stand in for current code. Both responses need an envelope that identifies the requested snapshot and what was searched.

The changed file can feed **dependent artifacts** *(why it matters: Chunks, postings, embeddings, graph edges and summaries derived from old content can all carry stale claims.)* even when only one source path changed. A worker finishing an old job must publish with the generation it actually indexed; the coordinator discards that output or archives it when it is no longer current. A fresh worker publishes conditionally only if its source generation and index configuration remain valid through the indexing window.

For the illustrative eight-file edit, the supplied maintenance costs are 88 ms for local batch re-indexing, 210 ms for a remote batch and 1.26 s for remote per-file indexing. Coordinated exclusion instead costs 0.4 microseconds on the write path and 1.5 microseconds per query check in this scenario. Converting 88 ms to 88,000 microseconds gives 88,000 ÷ 0.4 = 220,000 for the local batch write-path cost ratio. This comparison excludes coordination and fallback costs, so it is not an end-to-end latency claim.

After r18 becomes active but before its embedding is ready, a request for src/pool.py rejects an r17 embedding and can use a **pinned direct file read** *(why it matters: A known-path lookup can provide current file contents without claiming that the whole repository index is current.)* from r18. Its envelope reports the path lookup and snapshot. A repository-wide semantic search needs a supported current-source search fallback or an **incomplete coverage disclosure** *(why it matters: The caller must be able to distinguish a partial search from evidence that no other match exists.)* and retry. The timeline's shaded interval runs from the r18 commit and watermark advance to publication of the r18 index entry; the source is r18 throughout that interval while the index still shows r17.

A delivered invalidation event is evidence that maintenance was requested, not that every read has excluded old entries. If the gateway treats the event as the safety boundary, an r17 code excerpt can be presented as current during queue lag and prompt the agent to redo an r18 fix. Test by delaying invalidation and index publication, then issue both a current known-path request and an explicitly historical request. The current response should use r18 source or disclose unavailability; the historical response may return properly labeled r17 evidence.

Also finish an r17 indexing job after r18 is active and verify that it cannot become the current entry. Investigate any mismatch at the publication and admission boundaries before relying on retrieval quality metrics. That distinction leads into evaluating the entire memory path through the final decision.

![A current read can arrive before the current index](https://benebsworth.com/study/vol3/06-long-term-memory/diagrams/source-index-refresh-window.svg)

*This schematic shows event order. Publishing r18 advances the admission watermark immediately. A read in the shaded interval can use r18 source directly for a known file while the r18 index entry is being built.*
### Evaluate memory from write through final decision

**Eq 5 · Storage amplification**

**Two memory stores, an order of magnitude apart**

| store architecture | auxiliary storage (MB) | re-index time (ms) |
|---|---|---|
| lexical + graph | 14.4 | 34 |
| lexical + dense | 340.8 | 612 |

*The book's comparison over the same 50,000-file repository: a lexical-plus-graph store against a lexical-plus-dense store. Auxiliary storage is 14.4 MB against 340.8 MB (amplification 0.36x versus 8.52x of the 40 MB raw source), and re-indexing a fifteen-file edit takes 34 ms against 612 ms. Dense retrieval buys semantic matching with both storage and freshness costs; the architecture choice is a cost curve, not a feature list.*

Evaluate the whole memory policy across sessions. The policy determines which claims are written, how derived views are maintained, what retrieval can find, and which evidence reaches a decision. Start each policy from the same source snapshot and an equivalent isolated store, then replay the same task sequence under the same resource constraints. Relevance judgments attach to requests with a defined source snapshot and authorized scope. The r17 failure is useful for diagnosing the original defect, and the r18 run is the applicable observation for the candidate's targeted test. Measure retrieval quality and final task outcomes alongside read latency, inference cost, write and refresh work, and lifecycle behavior. In deletion trials, measure when a record and its dependent artifacts cease to influence retrieval and staging. Boundary trials exercise scope and trust controls with synthetic fixtures and inspect whether untrusted input persisted into later sessions.

The resource under test is the complete memory policy, including the work it performs between sessions. In one trial, the repair agent observes the r17 failure, edits the source to r18, records the targeted test result, and later restarts while the search index may still lag. The trial permits its own earlier writes to affect its later sessions. It keeps **each policy's store isolated** *(why it matters: A shared writable store could give one policy evidence produced by another and invalidate the comparison.)* and holds the initial source, task sequence, and resource budgets fixed.

For each request, label records against its **snapshot and authorized scope** *(why it matters: A record can be relevant to a historical question while ineligible for a current-state decision.)* The r17 failure is relevant history; it is not the current result of the r18 test. At the retrieval boundary, measure whether eligible evidence was returned and whether stale evidence was included. At staging, check what the runtime actually put into the agent's context and how it labeled it. At the decision, check whether the agent used that evidence within its scope. A policy that returns nothing avoids stale returns but also fails to recover needed evidence.

Start a lifecycle timer at the supersession or deletion event and stop it at a specified **observable read boundary** *(why it matters: Timing only the primary-table operation leaves any continuing influence through derived artifacts unmeasured.)* Inspect cached summaries, graph edges, postings, and queued work that could reintroduce the claim. Separately, place inert synthetic secrets and instruction-like text in fixtures and test namespace access and write admission. Inspect both the immediate response and a later session's durable state; this distinguishes exposure at retrieval from inappropriate staging or a persistent write.

Give two policies the same isolated repair fixture and the same current r18 request while their indexes cover r17. One waits for refresh; the other can fall back to exact source. In each trial, record request receipt, the time applicable r18 evidence is staged, whether that evidence was recovered, and whether the subsequent decision leaves integration checks open. Compare repeated outcomes with the repair's latency and correctness requirements, including the cost of reads, inference, writes, and refreshes.

The supplied storage comparison illustrates the accounting. For the same 50,000-file, 40 MB repository, lexical plus graph adds 14.4 MB: 14.4 ÷ 40 = 0.36 times the repository size. Its fifteen-file re-index takes 34 ms. Lexical plus dense adds 340.8 MB, or 8.52 times repository size, and has a 612 ms interval in which queries lack current entries. These figures price different architectural choices; they do not establish which policy wins the repair task. Choose on **accepted outcomes and total work** *(why it matters: Higher evidence recovery is valuable only in relation to the required decision quality, latency, and resources spent achieving it.)*

If a deleted note disappears from the primary table quickly but a queued job later rebuilds a summary containing it, the table timing understates the lifecycle delay. Query after the event, inspect the staged context, and restart the session to see whether the claim can still influence a decision. Trace any surviving copy to its dependent artifact or queued work, then fix and retest that path.

Likewise, an instruction-like fixture can fail at distinct boundaries: retrieval may expose an unauthorized record, staging may promote untrusted text as authority, or admission may persist it for the next session. **Locate the first failing boundary** *(why it matters: The corrective control depends on whether the unwanted material was found, staged, or durably written.)* Then test that control across the restart rather than judging only the immediate response.

### Connect associative search with maintained state

Bush's memex imagined associative trails across personal records, an early way to frame the problem of finding connected evidence. Database research on incremental view maintenance addressed how derived state follows changes to the sources it represents. Learned retrieval extends candidate selection through geometric representations. Locality-sensitive hashing, product quantization, and navigable proximity graphs offer ways to trade search work, storage, and retrieval fidelity. A durable agent needs both selection and maintenance. In the connection-pool case, the r17 failure explains the original defect. The r18 repository supplies the candidate code, and the r18 pass of test_waiter_notified_on_return supports the targeted reproducer claim. The handoff directs the next session to the unresolved integration checks. Evidence selection finds the right links, and view maintenance keeps their revision and authority intact.

A repair evidence path needs more than an association between two passages: a typed link can say that a test run exercised a candidate, while its revision and execution scope limit what that run supports. When a source object changes from r17 to r18, incremental maintenance updates its derived search entries. Until that work finishes, the **current-generation eligibility rule** *(why it matters: A stale index entry must not become current evidence merely because it ranks highly.)* still governs the read; a system can wait or use an applicable source fallback.

Hold the repair question and eligible snapshot fixed. If the fresh r18 passage is eligible but ranks poorly for a symptom-only query, compare dense or hybrid candidate discovery against the same snapshot. If a highly ranked passage instead carries r17 provenance for a current r18 request, inspect the generation gate and the result envelope. The first observation calls for a discovery experiment; the second calls for a freshness check.

Check discovery first, then derived-view freshness, then what was staged and how its authority was described. Better nearest-neighbor ranking may recover a missed passage, but it cannot make an r17 result eligible as current r18 evidence. If the right evidence was found and current but the agent treats a targeted pass as proof of integration, correct the staging or interpretation and retest the decision.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Retrieval staging allowance | Call limit − output reserve − other input, in tokens | Count the serialized envelope, record metadata and bodies within this allowance. |
| Eligible results after a global cutoff | At most k results survive when the global top k are filtered; eligible records below position k cannot appear. | Check whether post-filtering can hide eligible matches under the response cap. |
| Exact-scan raw vector payload and streaming floor | Payload = N × dimensions × bytes per component; streaming time ≥ payload ÷ sustained bytes per second under the assumed scan. | Screen an eligible population against a latency budget before measuring the complete request. |
| Reciprocal rank fusion contribution | 1/(k + r) per list containing the candidate; k > 0 and rank r starts at 1 | Sum contributions across lists; an absent candidate contributes zero for that list. |
| Serialized traversal cost | 100 + 180n tokens for n complete node records under the illustrative assumptions | Compare the cost with the retrieval allowance before staging the traversal. |
| Illustrative local batch indexing to write-path exclusion cost ratio | 88 ms ÷ 0.4 microseconds = 220,000; excludes coordination and fallback costs | Compare the stated write-path work under these assumptions, not total request latency. |
| Auxiliary storage amplification | Auxiliary bytes ÷ source bytes; dimensionless | Compare storage overhead on the same source corpus, alongside refresh work and task outcomes. |

## Glossary

- **Source record**: A record designated authoritative for a claim within a particular version or scope, such as repository contents at a revision or a user's stated preference.
- **Recorded observation**: Evidence of what a tool or environment reported during a particular execution, with the conditions needed to interpret that report.
- **Derived record**: A representation computed from other records, such as a summary, embedding, search posting, or graph edge.
- **Retrieval contract**: The specification of an information request, the permitted scope and resource limits, and what the response must report about coverage and provenance.
- **Result envelope**: The response metadata that identifies the search actually performed and carries its status, scope, snapshot, and hit provenance.
- **Evidence staging**: The runtime's selection and serialization of applicable retrieved records for use in a model call.
- **Agentic retrieval**: Model-directed retrieval in which observations from one step can shape later queries during the execution loop.
- **BM25**: A lexical ranking method that uses term rarity, saturating term frequency, and document-length normalization to score query matches.
- **Dense retrieval**: Candidate retrieval by similarity or distance between learned vector representations of a query and records.
- **Reciprocal rank fusion**: A method that combines ranked lists by summing a reciprocal contribution based on each candidate's position in each list.
- **Evidence path**: A sequence of records connected by explicit relationships that explain how each successive record supports an investigation.
- **Code property graph**: A directed program representation that combines syntax, control flow, and program dependence for structural queries.
- **Admission**: The runtime decision about whether, and in what role and scope, a proposed claim should enter durable memory.
- **Source generation**: A version identity assigned under the storage write contract and carried by views derived from that state.
- **Active generation watermark**: The coordinator's published generation used to determine eligibility for current reads.
- **Memory policy**: The combined rules for retaining, indexing, retrieving, staging, revalidating, and retiring durable records.

## → Ben's world

The pipeline that produced this packet is the chapter's memory system in production. Its record roles are already separated exactly as the chapter demands: the repository files are source records, `progress.md` is agent-written memory whose entries claim only what their session evidence supports, and each chapter's `anchors.md` is a provenance-pinned extraction written before generation because unpinned values get invented. That pinning discipline exists precisely because a derived claim (what the planner remembers of the book) masquerades as a source record the moment nobody checks it. The vol3/05 poisoned-review incident was memory poisoning by the chapter's exact mechanism: a defective review outcome persisted in the prompt-keyed cache, repeated retrieval across runs added no independent evidence, and only a provenance constraint, demanding character-exact section ids, invalidated the stale entry.

The retrieval infrastructure is measurable locally. Pagefind serves full-text search over this site's 117 MB of rendered HTML from a 0.65 MB lexical index, an economy only an inverted postings structure buys. The committed `graphify-out` graph, 19 MB of typed structural edges over the repository, is the chapter's structural-index example with a real query policy attached: the repo's own guidance is to query the graph before grepping, which is pre-staged versus model-directed retrieval decided per clue type. And the conversation-summary mechanism driving these very sessions is a lossy write path with explicit completeness status: the summary declares its own gaps ("messages omitted") and instructs the next session to verify claims against the source of record rather than trust the digest. That is the retrieval contract's envelope, running in production.

- Design a repair handoff that links the active revision, historical failure, current run evidence, outstanding checks, and next action.
- Implement a search response that lets the caller distinguish exhaustive scoped absence, partial coverage, and approximate results.
- Choose among direct reads, lexical search, structural queries, and dense candidate generation based on the clue available at each step.
- Evaluate exact and approximate vector search using the eligible population, representative queries, and measured tail latency and recall.
- Coordinate source commits and index publication so current reads have a well-defined freshness boundary during refresh.
- Test supersession and deletion by replaying later sessions and inspecting both staged evidence and derived representations.

## Open questions

- At what filter selectivity and query mix does an approximate index meet the repair service's tail-latency requirement while preserving enough eligible recall to support correct decisions?
- How often does an explicit run-to-test-to-code path improve repair completion compared with equally budgeted flat retrieval across representative repositories?
- What fraction of current reads during actual index lag can a direct-source fallback satisfy, and what does that fallback cost under concurrent writes?
- How much lineage can consolidation compress while preserving the ability to correct a shared upstream mistake or remove a deleted record from future decisions?
- Which admission signals best distinguish an enduring project lesson from a temporary tool observation across multiple independent repair sessions?


---

## Key equations

**Eq 1 · The retrieval allowance**

$$
\begin{aligned} T_{\mathrm{allow}} &= T_{\mathrm{window}} - T_{\mathrm{output}} - T_{\mathrm{other}} \\ &= 32768 - 2048 - 24576 = 6144\ \mathrm{tokens} \end{aligned}
$$

*What a retrieval call may actually stage: the window minus the output reserve and everything else the input already carries. In the book's 32,768-token call, 6,144 tokens remain for retrieved evidence. Records of 512 body plus 64 metadata tokens cost 576 each, so exactly 10 complete records fit, using 5,888 with 256 spare. Counting only bodies admits 12 records that serialize to 7,040 tokens, an 896-token overshoot discovered only at dispatch.*

**Eq 2 · The exact-scan bandwidth floor**

$$
\begin{aligned} t_{\mathrm{scan}} &= \frac{N \cdot d \cdot b}{BW} \\ &= \frac{15.36\ \mathrm{GB}}{50\ \mathrm{GB/s}} = 307.2\ \mathrm{ms} \end{aligned}
$$

*An exact vector scan touches every byte of the collection once. Ten million 768-dimensional FP16 vectors occupy 15.36 GB; at 1 FLOP per byte the scan is bandwidth-bound twenty-fold below the reference host's ridge, so memory bandwidth alone sets the floor: 307.2 ms per search against 15.4 ms of arithmetic. Twenty searches in one trajectory cost 6.1 seconds. A scope filter leaving 10,000 candidates scans in 0.31 ms, and a 10 ms budget supports roughly 325,000 vectors before encoding and fetching cost anything.*

**Eq 3 · Geometric neighborhood expansion**

$$
\begin{aligned} T_{\mathrm{depth}} &= \sum_{i=0}^{k} (c+1)^i \cdot t_{\mathrm{node}} \\ T_3 &= 40 \times 180 + 100 = 7300\ \mathrm{tokens} \end{aligned}
$$

*Each traversal hop multiplies the frontier by the branching factor, so neighborhood cost grows geometrically in depth. The book's exact tree with three children per node holds 1, 4, 13, then 40 cumulative nodes; at 180 tokens per node plus the envelope, cumulative cost runs 280, 820, 2,440, then 7,300 tokens. Depth 2 fits the 6,144-token retrieval allowance; depth 3 does not. Only 33 of the 40 depth-3 nodes pack, which is why multi-hop retrieval bounds edge types, direction, depth, and visited count before ranking.*

**Eq 4 · The write-path cost ratio**

$$
\frac{t_{\mathrm{sync}}}{t_{\mathrm{excl}}} = \frac{88\ \mathrm{ms}}{0.4\ \mu\mathrm{s}} \approx 220{,}000
$$

*Re-indexing synchronously on every edit costs 88 ms of parsing, postings, and one local embedding batch for the book's eight-file change, or 210 ms against a remote batch endpoint. Coordinated exclusion, marking the stale generation ineligible, costs 0.4 microseconds to write and 1.5 microseconds to check per query: a 220,000-fold difference in write-path work. The freshness cost does not vanish; it moves to background rebuilding plus tiny per-query metadata checks.*

**Eq 5 · Storage amplification**

$$
A = \frac{B_{\mathrm{aux}}}{B_{\mathrm{raw}}} = \begin{cases} 0.36 & \mathrm{lexical{+}graph} \\ 8.52 & \mathrm{lexical{+}dense} \end{cases}
$$

*Auxiliary bytes per raw source byte decide what memory costs to keep. The book's 50,000-file repository holds 40 MB of source. A lexical-plus-graph store adds 14.4 MB of postings and adjacency, an amplification of 0.36. A lexical-plus-dense store adds 340.8 MB, mostly full-width vectors and graph links, an amplification of 8.52, twenty-four times more auxiliary storage per source byte. Re-indexing follows the same order: 34 ms against 612 ms for the same fifteen-file edit.*

## From the book

- [HNSW Hierarchical Routing](https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html) — The book's layered proximity-graph traversal: greedy descent through sparse upper layers, then a careful beam search in the dense base layer. Our treatment prices what the index saves against the exact scan's 307.2 ms floor and what its maintenance costs on every write.
- [Write-Ahead Memory Flow](https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html) — The book's write path: admission checks and durable commit before any derived index hears about the mutation. Ordering is what makes coordinated exclusion possible; the 220,000x write-path ratio is what makes it cheap.
- [Access-Aware Index Traversal](https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html) — The book's scope-filtering dilemma in an HNSW graph: pre-filtering can stall the greedy walk at masked boundaries, post-filtering can return an empty set. Our treatment connects the fallback decision back to the exact-scan feasibility screen.
- [Hybrid Retrieval and Reciprocal Rank Fusion](https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html) — The book's hybrid architecture: lexical and dense candidates joined on full identity, then fused by rank rather than raw score. The worked RRF example in the packet shows why document A wins on two second-place finishes.
- [The Episodic Memory Stack](https://mlsysbook.ai/vol3/06_long_term_memory/06_long_term_memory.html) — The book's layered view of agent memory from durable sources through indexes to the staged payload. Our treatment prices each layer separately: roles, contract, matching method, write lifecycle, and invalidation cascade.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

1. A repair handoff says a change is ready. It links a repository snapshot at revision r25, a passing unit-test log at r25, and an integration checklist with no recorded results. Which action should the next session take before declaring integration complete?
   - A. Declare integration complete because the unit test passed at r25.
   - B. Verify the linked records and run or locate the missing integration checks.
   - C. Declare integration complete because the handoff says the change is ready.
   - D. Discard the unit-test log because it cannot establish integration readiness.

2. A runtime asks for a literal search across three authorized files at revision r30. The result reports zero matches, a timeout, and coverage of the first two files only. A later approximate search over all three files completes with zero hits. Can the runtime conclude that the literal token is absent from all three files at r30? Explain what it should do next.

3. A search may return at most three passages from the current test directory. Its global top three are all archived logs, while a relevant current test is ranked fourth globally. Which retrieval decision best preserves the requested scope and gives the current test a chance to appear?
   - A. Take the global top three, then remove passages outside the current test directory.
   - B. Return the global top three and ask the reader to ignore archived passages.
   - C. Rank eligible current-test passages before applying the three-result cap.
   - D. Search only archived logs and use their ordering to select the current test.

4. A repair search has 40,000 eligible vectors, each with 512 FP16 components stored at two bytes per component. Assume an exact scan streams every vector once at a sustained 40 GB/s, using decimal units. The vector-streaming portion has a 2 ms budget. Does the scan meet that portion of the budget, and what still needs measurement?

5. A repair search returns the same authorized candidate first in a lexical list and second in a dense list. Another candidate appears only first in the dense list. The system increases the fusion constant while keeping both lists and their caps fixed. Explain what changes about adjacent-rank contributions and why the first candidate's fused score still does not prove its claim is current.

6. An agent has a static call graph showing that an r22 test can call a pool method, plus a passing log for that test on r21. It needs to decide whether the r22 run exercised the pool method. Which action best supports that decision?
   - A. Treat the r22 static call edge as proof, since the edge belongs to the correct revision.
   - B. Treat the r21 passing log as proof, since the same test exercised the method there.
   - C. Use a subsystem summary to infer execution, since summaries aggregate many runs.
   - D. Inspect execution telemetry from the r22 test run and link it to the r22 source.

7. A user explicitly says, “Send failure alerts for the production service.” Later, the same user says, “Do not send failure alerts for the production service.” A candidate memory system marks the second statement as a duplicate because its embedding is very similar to the first. Explain what should be stored and why.

8. A coordinated workspace has made r24 active, but its semantic index still contains r23 entries. A user asks for a repository-wide semantic search of current code. The system has no current-source semantic fallback. What should the gateway do?
   - A. Suppress r23 entries as current evidence and disclose incomplete coverage or allow a retry.
   - B. Return r23 entries as current evidence while disclosing that re-indexing is still pending.
   - C. Read one known file from r24 and present it as a complete repository-wide search result.
   - D. Wait for the invalidation notification to arrive and then treat all indexed entries as current.

9. A policy trial deletes a note at 10:00. The primary row disappears immediately, but at 10:02 a queued refresh copies the note into a summary. A read at 10:03 stages that summary in a restarted session. Explain what the primary deletion timing establishes, why the lifecycle trial fails, and what to test after a fix.

10. A current-source query retrieves a highly ranked passage from the previous revision. The new revision has already been published, but its index update is still pending. Which action best addresses the observed problem?
    - A. Increase nearest-neighbor search effort and keep the old passage eligible.
    - B. Enforce the current-generation gate and check the result envelope.
    - C. Expand the prompt budget and stage the old passage with more context.
    - D. Add more historical links and keep the current-read rules unchanged.

## Answer key

1. B. The handoff’s readiness claim is the strongest competing cue, but it is a conclusion without recorded integration results. The unit-test log remains useful evidence for its own scope; the missing integration checks still need evidence.

2. No. The literal search did not visit the third file, so its empty result establishes no absence there. The completed approximate search also cannot establish absence because its procedure may skip candidates. The runtime should complete an exhaustive literal search of the third file at r30, verify the reported scope and completion status, and combine that result with the completed coverage of the first two files under the same matching rules.

3. C. Filtering the global top three is the strongest competing choice because it enforces the scope on returned passages, but it discards the fourth-ranked eligible test before it can compete. Ranking the eligible population first avoids that cutoff loss.

4. Each vector occupies 512 × 2 = 1,024 bytes. The scan streams 40,000 × 1,024 = 40,960,000 bytes, or 40.96 MB. At 40 GB/s the streaming floor is 0.001024 seconds, or 1.024 ms, so it fits the 2 ms streaming allowance under the stated assumptions. Measure the complete request, including query encoding, result selection and passage fetching, before deciding whether exact search meets the end-to-end budget.

5. Increasing the constant makes the difference between the first- and second-rank contributions smaller. The first candidate still receives a contribution from each list, while the other receives one, but that agreement is only ranking evidence. The agent must check the candidate's source, revision and applicability before treating its claim as current.

6. D. The static edge is the strongest competing evidence because it identifies a possible call route in the right revision. It does not establish that the particular run took that route; run-specific telemetry can do that.

7. The second statement reverses the preference for the same user, service and alert type. The system should record the later statement with its source and effective time and make it the active rule for that scope, while retaining or retiring the earlier record according to policy. Similarity is useful for finding the record to compare, but it cannot determine whether negation changed the claim.

8. A. The gateway cannot establish complete current semantic coverage from the stale index. Returning r23 with a lag notice is the strongest alternative, but the notice does not make those entries admissible as current evidence. A single file read does not cover the repository, and notification delivery does not prove that refreshed entries have been published.

9. The primary timing establishes only that the row was removed promptly. The lifecycle trial fails because queued work preserved the deleted claim in a dependent summary and that summary influenced a later session. Prevent the queued refresh from recreating the claim or invalidate its output, then repeat reads and a session restart after deletion to verify that neither the note nor its dependents can be staged.

10. B. The observed defect is eligibility of an old revision during index lag. More search effort could improve candidate discovery, but it cannot make the previous revision current; the generation gate and result envelope address the version boundary.

## Audio overview

[Listen to the Marcus & Iris read-along (~8 min)](https://benebsworth.com/study-audio/vol3/06-long-term-memory.m4a) — a generated podcast walking this packet's argument.
