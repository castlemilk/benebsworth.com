# hosts: Marcus | Iris

A: Today, test-time compute, chapter three of the agentic systems volume. I'm Marcus, with me is Iris. The opening question: a repair task has a seventy-five-second deadline and a single attempt passes forty percent of the time. Breadth-of-eight passes ninety-eight percent of tasks but costs three times more per accepted repair. A feedback loop passes sixty-one percent at nearly the single attempt's cost per pass. Which policy should the runtime choose, and what evidence decides?

B: There is no universal answer, and that is the point. It depends on the required timely acceptance rate. Below roughly sixty percent, feedback dominates: nearly the single attempt's cost per pass, one and a half times its acceptance. Require ninety-five percent and only breadth can get there, at three times the cost per accepted repair. The policy is an operating point on a cost-acceptance-deadline frontier, not a virtue.

A: The chapter starts somewhere even more basic: before spending on any deliberation, ask whether generation is even the right tool.

B: The repair agent faces two hypotheses for stalled clients: an aggressive timeout or a lost notification. The model happily proposes extending the timeout, and the patch is plausible, syntactically valid, and wrong. Generating a speculative thousand-token explanation takes twenty-one point six seconds at the decode floor. A prepared test that forces the interleaving settles it in forty milliseconds. Five hundred forty times faster, and only the test produces an observation.

::eq[probe-generation-asymmetry]

A: Because generation can only re-evaluate what the prompt already contains.

B: Exactly. Pure computation cannot create new empirical facts. The test observes the running process. And notice the asymmetry of failure: acting on the first guess masks the symptom while the defect survives; checking first spends forty milliseconds to learn which hypothesis lives.

::fig[probe-explanation-time]

A: Once you do decide to spend on deliberation, the chapter gives three axes to spend it on: depth, breadth, feedback.

B: Same output ceiling, three very different bills. Take a four thousand ninety-six token prompt and a four thousand ninety-six token output ceiling. Depth generates all of it along one chain: eighty-six point three seconds, seven point four cents. Breadth runs four concurrent thousand-token candidates: the critical path drops to twenty-one point six seconds, but every stream re-reads the prompt, so input quadruples and the bill is eleven cents, one point five times depth. Feedback runs three rounds with a checker report appended each time: input grows to sixteen thousand tokens because history resends, sixty-nine seconds including the checks, nine point five cents.

::fig[equal-output-critical-paths]

A: The input column is the surprise in that table.

B: It is. Breadth and feedback both transmit about four times the base prompt, for entirely different reasons: breadth duplicates across concurrent streams, feedback resends growing history. And only feedback adds information the prompt and weights lack. Depth re-evaluates what is present; breadth re-rolls the dice; feedback observes.

::eq[feedback-input-growth]

A: Breadth sounds great though: sample eight candidates and one of them is probably right.

B: Careful. That reasoning conflates coverage with selection, and the measured data destroys it. Large Language Monkeys measured Gemma-7B on MATH across ten thousand samples per problem. Coverage, a correct answer exists somewhere in the pool, climbs from twenty percent at one sample to ninety-eight percent at ten thousand. Majority vote over the same pools plateaus near forty-one percent. Fifty-seven points of correct answers sitting in pools the vote never returns.

::fig[pool-coverage-and-vote]

A: Wait, walk through why the vote plateaus.

B: Pass-at-k counts whether any pool member passes. The vote must pick the right one. Repeated wrong answers correlate: the model's blind spots are shared across samples, so a popular wrong answer outvotes a single correct one. The pool's ceiling is not the runtime's return. Spending on breadth is justified by the selector, not the pool. This is why the repair agent's breadth works at all: tests can identify the passing candidate.

::eq[pass-at-k]

A: There's also a statistical trap in how people compute pass-at-k itself.

B: The mixed-workload fallacy. If half your tasks pass at sixty percent and half never pass, the workload average is thirty percent. Plug point-three into one-minus-one-minus-p-to-the-k and you predict ninety-four percent coverage at eight samples. The true rate is fifty percent, because sampling never solves the half where p is zero. Always compute pass-at-k per task and average after.

A: So you have a pool, and a check that identifies passing candidates. Can you trust the check?

B: Bayes says: less than you think. The reference pool: five percent of candidates genuinely valid, the check falsely accepts two percent of broken ones, falsely rejects ten percent of valid ones. Run the arithmetic on ten thousand candidates and a passing verdict is only seventy point three percent precise. A first-passing selector returns a broken repair on twenty-nine percent of attempts. And the expected incident loss is a hundred forty-nine times the generation bill.

::eq[verifier-precision]

A: What moves the needle more: a better check or a better generator?

B: Roughly equal, and that is surprising. Halving the false-acceptance rate lifts precision to eighty-two point six percent. Doubling the valid base rate lifts it to eighty-three point three. On hard tasks the generator's base rate matters as much as the check's error rates. Also note the denominator trap: false-acceptance rate divides by broken candidates; imprecision divides by passing candidates. Reports that confuse them cannot even be converted.

::fig[composition-of-positive-verdicts]

A: Then there's a subtler failure: even a perfect-ranking scorer misleads you under selection.

B: Selection pressure. Pick the maximum of N noisy scores and the winner's error inflates like sigma times root two log N. At four candidates, about one sigma of inflated noise; at sixty-four, two point three sigma. And exploits: a checker loophole present in half a percent of candidates appears in twenty-seven percent of sixty-four-candidate pools. Argmax is a magnet for exactly the candidates that game the check.

::eq[argmax-noise]

A: Which is why the chapter insists the highest-scoring candidate in a failed search is still a failure.

B: Right. When the budget runs out with no candidate passing the acceptance check, the top scorer is the best failure of a defective pool. Returning it is false acceptance with extra steps. Abstain or escalate instead.

::fig[noise-scale-by-pool-size]

A: Revision is the third axis. How do you revise without regenerating everything?

B: Record the candidate as a dependency graph: the diagnosis depends on the source excerpt and the failure observation; the pool patch depends on the diagnosis; the release note depends on both patches. When a new observation refutes the diagnosis, exactly its descendants invalidate. In the book's twelve-node example, replacing three nodes costs twenty-five percent of the full regeneration output. The rest keeps its evidence.

::fig[timeout-plan-invalidation]

A: Search ties this all together, and the key quantity is the effective branching factor.

::eq[effective-branching]

B: A step check that rejects fraction r of b children gives effective branching b times one-minus-r. The tree stays finite on its own only when that drops below one, meaning rejection above one-minus-one-over-b. Branching five with sixty-eight percent rejection gives one point six: still growing, just slower. It saves eighty-three percent of nodes but does not make the tree finite. Below critical rejection, only hard caps bound the search.

::fig[branching-at-critical-rejection]

A: And beam search, which sounds strictly smarter than flat sampling, has a hidden bill.

B: The input premium. Beam saves forty-four percent of output tokens in the reference scenario, but re-reads the growing prefixes every expansion step: a hundred fifty-six thousand input tokens against flat's sixty-five thousand. The beam costs fifty-four cents against flat's thirty-two. Beam wins on wall time and output, loses on the bill unless input is cheap or cached. The breakeven sits near a seventeen percent input share.

A: The accounting discipline underneath all of this.

B: Four separate accounts: money, work, wall time, live state. They are non-interchangeable. Reserve each request's maximum charge before dispatch, release on settlement. Charge every pruned branch, every repeated prefill, every scorer call, every canceled-but-still-billing request to the accepted tasks. Pricing only the returned answer hides most of the spend.

::eq[cost-per-acceptance]

A: Which brings us back to the opening decision. Walk the three policies.

B: Seventy-five-second deadline. Single attempt: forty percent pass, five point three cents per accepted repair. Breadth-of-eight concurrent: ninety-eight point three percent pass, but seventeen point two cents per pass, three point two five times the single attempt. Feedback, capped at three rounds: sixty-one percent pass, five point nine cents per pass, mean completion under fifty seconds. And note the cap matters: uncapped three rounds would sometimes request ninety-three seconds, blowing the deadline.

::fig[deadline-policy-operating-points]

A: The evaluation discipline that makes any of this believable.

B: Controlled comparisons: same model, same tasks, same ceilings, vary only the deliberation rule. Charge every initiated trial including timeouts. Report false acceptance, abstention, and deadline exhaustion separately. And grade final quality with an independent check, never the score that guided the search, or you measure Goodhart instead of quality.

A: This one is measurable at home too.

B: It is. On this machine, qwen3.8-27b with thinking enabled, the depth axis, scores ninety-four point seven on the local benchmark against sixty-nine point one without. Plus twenty-five point six points, at the cost of generating at thirty-one instead of fifty tokens per second, multi-minute tasks. Depth pays when the bottleneck is reasoning. If the bottleneck were missing runtime evidence, the same spend would buy nothing. That is the whole chapter in one measurement.

A: The takeaway in one sentence?

B: Deliberation is a budgeted resource with an operating point, not a virtue: spend it where uncertainty actually lives, let an independent check decide what the spending bought, and charge every discarded branch to the work it enabled.

A: Next time: context engineering, and what deserves a place in the window at all.
