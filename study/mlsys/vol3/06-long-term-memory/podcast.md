# hosts: Marcus | Iris

A: Today, long-term memory, chapter six. The repair agent's session ends, the context window dies with it, and the next session has to reconstruct everything: the candidate code at r18, the original failure at r17, the passing test run, and a note saying where to resume. What should the memory system have kept?

B: The chapter's answer starts with a correction. Those artifacts are not one pool of memory. They play different roles in an evidence chain, and confusing them is how a stale r17 test log ends up read as current truth.

A: Break down the roles.

B: Source records, the repository at a revision, establish what the code contains. Observation logs establish what one execution recorded under its conditions. Agent-written notes organize work and inherit the authority of their supporting evidence. And search indexes are derived views over all of it. Every claim downstream gets validated against its source of record.

A: The Air Canada case makes this concrete, right?

B: Exactly. Their support chatbot invented a bereavement refund policy contradicting the airline's actual published policy. The tribunal held the airline liable: the chatbot's output binds whoever deployed it. Now imagine that wrong answer kept in memory and read again in later sessions. Persisted error compounds.

A: So given distinct roles, what does a read owe the caller?

B: A retrieval contract. Every read is a bounded request, and the envelope reports the scope and snapshot actually searched, the completion status, and per-item provenance. The critical subtlety: an empty result proves nonexistence only for a complete search of the declared scope. Partial coverage means absence is unknown, not absent.

A: And the budget arithmetic bites immediately. The payload budget example.

B: A thirty-two thousand token call reserves two thousand for output and carries twenty-four and a half thousand of other input. Six thousand one hundred forty-four tokens remain for retrieval. Each record costs five hundred twelve body plus sixty-four metadata, five seventy-six serialized. Exactly ten complete records fit.

::eq[retrieval-allowance]

A: And if the staging policy counts only the bodies?

B: It admits twelve records that serialize to seven thousand forty tokens, an eight hundred ninety-six token overshoot discovered at dispatch. Metadata is not decoration. The version labels are how the model tells r17 from r18.

A: Who formulates the query, the runtime or the model?

B: Depends on the clue. A named target gets a direct read. A predictable unnamed set gets pre-staged. But a chain where each item is found only from the one before forces model-directed probing at one model round per dependent hop. That latency is the price of following evidence you cannot name in advance.

A: Then the matching methods. Lexical first.

B: BM25 with exact terms. The worked example is satisfying: a short file with one occurrence of a rare term outscores a long file with six, fourteen point six against eight point five, because length normalization deflates the long document's term saturation. Lexical search fails on vocabulary mismatch, not on relevance.

A: Dense retrieval fixes the vocabulary problem. What does it cost?

B: Start with the exact scan floor. Ten million seven hundred sixty-eight-dimensional FP16 vectors occupy fifteen point three six gigabytes. At one FLOP per byte the scan is bandwidth-bound, so memory bandwidth floors it: three hundred seven milliseconds per search on the reference host.

::eq[exact-scan-floor]

A: Twenty searches in a trajectory is six seconds. Infeasible.

B: Unless scope filtering shrinks the candidate set. Ten thousand eligible vectors scan in a third of a millisecond, and a ten-millisecond budget supports about three hundred twenty-five thousand. The floor is a feasibility screen: exact search often wins inside a tight scope, and the approximate index has to earn its maintenance cost.

A: The approximate indexes, HNSW and product quantization, compress twenty-four-fold in the book's example.

B: At a recall price, plus a filtering hazard: restricting traversal mid-walk can strand the search at a graph boundary, while filtering afterward can return an empty set. And hybrid retrieval joins lexical and dense candidates on full identity, then fuses by rank. Two second-place finishes beat one first.

A: Multi-hop retrieval is where agents really differ from search engines. Following citations, call graphs, evidence chains.

B: And where budgets die. Neighborhoods grow geometrically: the book's exact tree holds one, four, thirteen, forty cumulative nodes by depth. At a hundred eighty tokens a node, depth two costs two thousand four hundred forty tokens and fits the allowance. Depth three needs seventy-three hundred and overflows.

::eq[neighborhood-expansion]

A: Which is why traversal ships with depth and visited-node bounds. Now the write path: the model says "remember this." What actually happens?

B: The runtime decides, not the model. Admission checks first, then deduplication, then compare-and-swap supersession within scope. And deletion is a lifecycle event the store must honor: on request, on withdrawn consent, at the end of a recorded retention period.

A: The invalidation problem: a source file changes, and the derived index still serves the old version.

B: The book's trace is the cautionary tale. The agent reads a stale r17 excerpt, concludes its own completed edit was lost, and re-applies it, pushing the repo further from a reviewed state. One unlabeled stale read cost three turns.

A: The fix is generation-gating. What does that cost?

B: Compare the write paths. Synchronous re-indexing of the book's eight-file edit blocks for eighty-eight milliseconds locally, or over a second remote per-file. Coordinated exclusion, marking the stale generation ineligible, costs zero point four microseconds to write. A two hundred twenty thousand-fold difference.

::eq[write-path-ratio]

A: Exclusion moves the freshness cost off the write path into background rebuilding plus tiny per-query checks.

B: Right, and it defines what a read during refresh means: the gateway rejects stale-generation entries for current requests but can still serve them as historical evidence. Same record, different applicability.

A: Storage amplification closes the cost accounting.

B: Same fifty thousand files, forty megabytes of source. A lexical-plus-graph store adds fourteen megabytes, amplification zero point three six. A lexical-plus-dense store adds three hundred forty-one megabytes, eight point five two times the source, twenty-four times more auxiliary bytes. Re-indexing follows: thirty-four milliseconds against six hundred twelve.

::eq[storage-amplification]

A: Dense retrieval is a cost curve, not a feature.

B: Which is why the evaluation section insists the unit of evaluation is the whole memory policy: isolated multi-session trials with lifecycle fixtures, scored by task acceptance and cost per accepted task including background maintenance. Recall at k cannot go down as k grows, but task success does not follow it.

A: Pull it together. What does a memory system owe an agent?

B: Four things. Record roles that keep sources, observations, notes, and indexes distinct. A retrieval contract whose envelopes report scope, snapshot, and completeness honestly. Matching methods chosen per clue, priced by their floors and their maintenance. And a write lifecycle with generation-gated invalidation, so a stale derived claim can never masquerade as current truth.

::fig[repair-handoff-evidence]

A: Next chapter: tool calling, where the agent stops reading the world and starts changing it. Thanks for listening.
