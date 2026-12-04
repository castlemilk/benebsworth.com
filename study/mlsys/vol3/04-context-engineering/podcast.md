# hosts: Marcus | Iris

A: Today, context engineering, chapter four of the agentic systems volume. What the runtime owes the model on every single call, and why pasting in the whole transcript is the most expensive lazy answer in agent systems.

B: And it is the natural one. The model is stateless across turns, so the obvious design is append everything, send everything. The transcript is the memory.

A: Except the reference repair in the book overflows the 128,000-token window at turn twenty-one. Thirty turns planned, and the naive policy dies with nine to go.

B: Right, and even before it dies, it bills 3.03 million input tokens against 1.41 million for a selecting policy. More than double the cost for a trajectory it cannot finish.

::eq[append-bill]

A: So the chapter's opening move is the working-set partition. Before each call, the input allowance gets divided among roles.

B: In the reference budget: three thousand tokens of system instructions, twelve thousand of tool declarations, twenty-four thousand of task state, thirty-nine thousand fixed, leaving eighty-one thousand for observations. The observation share is the term that grows, and it is the one that has to be managed.

::eq[working-set-partition]

A: Say I accept the partition. Can I not just use all eighty-one thousand? The window fits it.

B: That is the second trap, and it is the one I find most interesting. Fitting is not using. Attention is a softmax: every key competes with every other key.

A: The toy calculation makes this brutally concrete.

B: One relevant key with a logit advantage of eight over background keys: among a hundred keys, the target keeps ninety-six point eight percent of the attention weight. Among a hundred thousand keys, two point nine percent.

::eq[attention-dilution]

A: And the measured version, the Fiction.LiveBench long-context scores, shows real models collapsing. One open model drops to twenty-eight percent of its short-context score by eight thousand tokens, while a strong reasoning model holds ninety-seven percent at the same length. Usable context is a property you measure per model, per workload, never a number you read off the spec sheet.

B: Which means the working budget is empirical. You sweep candidate lengths on your actual repair fixtures and measure accepted repairs, not planted-fact retrieval. Retrieval can stay high while integration collapses.

A: Now the layout. Once you have selected the evidence, order matters, because of prefix caching.

B: Serialize by change rate: stable root, slower trunk, volatile leaf. In the book's staging comparison, stable ordering hits a seventy-six point eight percent cache hit rate and bills a dollar thirty-one over the trajectory. Put volatile material early and the same work bills four twenty-three.

::fig[stable-prefix-layout]

A: Three point two times the cost, from layout alone. Same content, same model, same task.

B: A timestamp in the first line poisons reuse from token zero. The same timestamp in the leaf costs nothing. It is the cheapest performance work you will ever do.

A: But even well-laid-out, well-selected context grows. Thirty turns of a real investigation will outgrow any budget. So, compaction.

B: And compaction is where the chapter gets really careful, because compaction is lossy. Every pass can silently drop exactly the evidence a later decision needs.

A: The watermark design first. When do you compact?

B: Hysteresis: a trigger up high, a target down low. Trigger at ninety-two thousand, target at forty-seven thousand, so the sawtooth cycles every twelve turns. A shallow target like eighty-one thousand compacts every three turns, four times as often, and every pass is another chance to lose something.

::fig[compaction-watermark-gaps]

A: And the loss arithmetic is brutal. If each compaction round independently drops a given constraint with five percent probability.

B: Then across ten rounds a constraint survives with only sixty percent probability, and across forty rounds, thirteen percent. Survival below half arrives at round fourteen. Compaction loss compounds like interest in reverse.

::eq[constraint-survival]

A: Which is why the progress record cannot be a free-form summary. The model writes a candidate continuation record, and the host audits it before it replaces active history.

B: Twelve required constraints in the reference scenario, three compaction rounds. Unchecked, constraint survival is thirty-three percent and twenty percent of repairs get accepted. With the audit, detection at ninety percent, survival is eighty-nine point seven percent and acceptance rises to fifty-four.

::fig[constraint-survival-across-rounds]

A: Here is the part I love. The audit costs money: fifteen cents per attempt on top of a two-dollar attempt. Naively that is pure overhead.

B: But cost per accepted repair falls from nine dollars ninety-eight unchecked to three ninety-nine checked. The audit does not cost money, it prints money, because you are no longer paying full price for repairs that were doomed the moment a constraint evaporated.

::eq[cost-per-accepted-context]

A: That reframe, cost per accepted task rather than cost per attempt, is the chapter's evaluative spine.

B: Retention ratios, compression ratios, those are diagnostics, not verdicts. The verdict is always cost per accepted outcome under a fixed model, tools, and fixture.

A: Last mechanism: invalidation. The agent edits pool.py and revision eighteen lands. Now every observation gathered against revision seventeen is suspect.

B: And here is the cache trap. The correct thing is to mark the r17 evidence superseded. You can do it two ways. Edit the history in place, which rewrites the suffix and invalidates thirty-one thousand cached tokens. Or append a hundred-twenty-eight-token notice saying the excerpt is now historical.

::fig[rewrite-versus-notice]

A: Two hundred forty-three times the cost, for the same truthful result.

B: Correctness always wins over cache economics, but the append-only notice achieves correctness for nearly nothing. Writes withdraw current-state authority from the observations bound to them. They do not erase history. The r17 failure still truthfully describes r17.

::eq[invalidation-suffix-cost]

A: Which is why provenance labels matter so much. Every observation carries its revision, its run identifier, its configuration.

B: Otherwise the model cannot tell current evidence from historical evidence, and you get patches built against a codebase that no longer exists.

A: Pull the whole chapter together for the listener. What does the runtime actually own?

B: Five things. One: the working-set decision, what this call needs, partitioned by role. Two: the honest budget, measured on accepted repairs, not read off the spec sheet. Three: the layout, stable first, volatile last, because layout is money. Four: compaction with hysteresis and audited protected fields, because lossy compression of your memory needs a verifier. Five: invalidation by append, because the world changes underneath your evidence.

A: And the failure mode that unifies them?

B: Treating context as a passive transcript. The transcript is the raw material. The working set is a per-decision construction, the most consequential thing the runtime builds, rebuilt on every single call.

::fig[repair-window-and-trajectory]

A: The append-only log feels free because the first ten turns are cheap. The bill, and the overflow, and the diluted attention, and the lost constraints, all arrive later.

B: Everything in this chapter is paying a small cost now to avoid a large cost per accepted repair later. The selection work, the audit, the notices, they are all the same shape of investment.

A: Next chapter: the KV cache, what actually happens underneath all this prefix reuse we have been treating as magic. Thanks for listening.
