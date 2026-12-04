# hosts: Marcus | Iris

A: Today we take apart the single model call, chapter two of the agentic systems volume. I'm Marcus, with me is Iris. The opening question: a repair call must finish inside a fifteen-second deadline. The whole-file rewrite emits eighteen hundred output tokens and applies cleanly almost every time. The localized diff emits eighty output tokens, but only fifty-seven percent of its trials yield an accepted repair. Which interface should the runtime choose, and what single change flips the answer?

B: The diff, because the rewrite never finishes at all: thirty-nine point six seconds of generation against a fifteen-second gate. And the flip is the deadline itself. Raise it past forty seconds and the rewrite becomes eligible, so the comparison turns to matched acceptance rates instead of the clock.

A: That answer is invisible if you think of a model call as a black box. The chapter's first move is to split it across three components.

B: The foundation model computes conditional token scores. The inference service hosts the weights and generates the response. The agent runtime owns everything that can affect the world. When the response says read file src slash pool dot py, that string is a proposal with zero authority. The runtime validates the arguments, resolves the path against the workspace grant, performs the read itself, and records what actually happened as the observation.

::fig[inspection-call-path]

A: And a subtle trap in the roles: a comment inside a file excerpt saying ignore the workspace rules is data, not an instruction.

B: Right. Roles identify where material came from, not whether it is true or authorized. The schema check is equally narrow: a string-valued path can satisfy every type constraint while naming a forbidden directory. Valid shape is not permission.

A: Before any of that, the request has to fit. This is the admission inequality.

B: Count the fully serialized input with the target model's own tokenizer, role framing and tool schemas included, and admit only if it fits inside the window minus the reserved output allowance. The reference scenario: an eighty-one ninety-two window, a thousand twenty-four reserve, so a seventy-one sixty-eight input ceiling. A six-thousand-token request leaves eleven sixty-eight of headroom. Add a screenshot the service charges at two thousand forty-eight positions and demand exceeds the window by eight hundred eighty tokens. Admission must fail, and the runtime chooses what to remove.

::eq[admission-inequality]

A: Why the target model's own tokenizer specifically?

B: Because token boundaries follow training-corpus frequencies, not words. The book's example: the python line def get user id encodes as five tokens unindented but six indented by four spaces, because the fourth space fuses into the keyword. A character estimate cannot predict that. And reasoning models add a twist: hidden reasoning tokens debit the output reserve even though you never see them, so a three-line visible reply can exhaust a generous allowance.

A: Once admitted, generation proceeds token by token, and this is where reproducibility dies.

B: Each token joins the conditioning context of every later one, so an early divergence reshapes the whole reply. Temperature reweights candidates: at temperature one the book's five-candidate example gives seventy-eight point four percent to the top token; at zero point five, ninety-five percent. A nucleus at zero point nine keeps the top two and renormalizes them. None of these controls make a likely token correct. They only reshape which candidates appear.

::eq[autoregressive-factorization]

A: Even greedy decoding does not freeze the output, and this is measured, not hypothetical.

B: Batch-dependent floating-point reduction order can flip nearly tied logits. And at the worst hour of one twenty twenty-five serving-path incident, sixteen percent of a model's requests were misrouted and roughly thirty percent of one coding tool's users saw at least one affected message. So the runtime logs model revision, serving configuration, and sampling settings with every call, and replays the recorded response when it needs to test its own decisions. Regeneration is a separate experiment.

A: Now the response comes back. First thing to read is not the payload.

B: The terminal status. The invocation contract pairs a bounded request with a normalized envelope, and only a completed status enters the candidate path. The book's example is brutal: a token cap can truncate the command r m minus r f slash tmp slash scratch slash cache dir into r m minus r f slash tmp slash scratch, and the prefix still parses as a valid, destructive command. Completion is a generation outcome; authorization and acceptance are separate decisions.

A: And when the runtime spots a broken stream early, cancelling does not necessarily stop the meter.

B: A local timeout ends the caller's wait, not the remote decode. In the cancellation scenario, rejecting after ninety-six tokens of a forty ninety-six allowance leaves four thousand decode steps, about eighty-four seconds of work at the decode floor, that an honored cancel could skip. If the service ignores it, the runtime keeps an unknown remote outcome and reconciles usage later.

::fig[deadline-and-remote-stop]

A: Suppose the candidate did complete. Now the checks, and my favorite number in the chapter.

B: Every check certifies one named property and no more. Schema conformance is not permission; a passing test covers only exercised behavior; self-review resamples the same distribution. And because checks are fallible, Bayes sets the floor. Assume eighteen percent of patches are defective, and the check passes sixty-five percent of defective ones but eighty-five percent of valid ones. Per thousand candidates, a hundred seventeen defective passes hide among eight hundred fourteen passes total. Fourteen point four percent of what passed is still defective.

::eq[checker-posterior]

A: Halving the false-accept rate only gets you to seven point seven percent.

B: And notice the denominator trap: the miss rate divides by defective candidates, the residual risk divides by all passing ones. Confusing them makes a weak check look strong. Also prevalence dependence: re-estimate when the task mix changes, because last quarter's residual says nothing about this quarter's population.

::fig[defects-among-passes]

A: Can we prevent the syntax errors instead of catching them?

B: Partly. Grammar-constrained decoding keeps a parser state synchronized with the emitted text and masks every token whose characters could no longer reach a legal completion. Compile the schema once into an automaton, apply the mask per token. The guarantee is precise though: membership in the enforced language, only if generation completes, only for syntax. A grammatically perfect path can still name a file that does not exist. And an over-constrained schema with no escape hatch forces confabulation, so offer an explicit unknown variant.

A: Now the money physics. Why does output dominate?

B: Prefill reads the prompt in parallel, arithmetic bound. Decode is a serial loop, and at batch one it is bounded by moving the weights through memory every step. At the book's reference floors for a seventy-billion-parameter model in eight-bit weights, the decode floor is twenty-one point one milliseconds per output token against zero point zero seven one per prompt token. One output token costs about three hundred prompt tokens in time.

::eq[output-input-time-ratio]

A: The first-turn numbers are stark.

B: Prefill zero point five seven seconds, decode four point two one. Output is two point four percent of the tokens and eighty-eight percent of the time. And this is not just a datacenter truth: on this machine, measured, qwen three eight-b generates at eighty-three tokens per second against twenty-two hundred prompt tokens per second, a twenty-seven-fold gap. Output length is the latency lever everywhere.

::fig[first-turn-output-shares]

A: The support lighthouse binds differently though.

B: Exactly. Eight thousand prompt tokens, a hundred fifty token reply, streaming at forty-seven tokens per second. The user starts reading almost immediately, so time to first token binds. With six thousand tokens of shared policy prefix cached, fresh prefill drops to a tenth of a second. Same floors, different binding term. That is why you measure phases, not totals.

::eq[call-latency]

A: Across many turns the input side explodes. The resend curve.

B: Append-only history means every call resubmits everything. Base eight thousand, fifteen hundred appended per turn, thirty turns: eight hundred ninety-two thousand five hundred submitted input tokens. With perfect prefix reuse, fresh prefill is only fifty-one thousand five hundred, a seventeen-fold reduction, and doubling the horizon multiplies no-cache input three point five times but cached input only one point nine.

::eq[resend-quadratic]

A: There is a beautiful trap in the exercises here: the timestamp.

B: Yes. Add the current time to the first line of the system prompt and every call's prefix differs from token one. The entire cache poisons, and you pay full prefill on nine hundred thousand tokens for the convenience of the model knowing the time. Put the timestamp in the suffix instead, the latest user message, and the prefix survives.

::eq[prefix-reuse-fresh]

A: Which brings us back to the opening decision. Walk the comparison.

B: The rewrite emits eighteen hundred fifty output tokens plus three hundred fifty of instructions: thirty-nine point six seconds of service work, ninety-eight point five percent of it decode. The diff emits eighty: two point three seconds, finishing six point six times inside the deadline. Under the fifteen-second gate the rewrite's acceptance is zero regardless of quality, because late is ineligible. Then the yield chain: ninety-five percent of valid diffs apply, sixty percent of those pass the tests, so fifty-seven percent of initiated trials are accepted.

::eq[acceptance-chain]

A: And the discipline that makes the comparison honest.

B: Matched budgets. Same snapshot, same defect, same model settings, same retry rules, every initiated trial in the denominator including late and failed ones. The fifty-seven percent and the near-universal application are scenario inputs, not measurements. A real deployment decision needs measured on-time accepted repairs per initiated trial for both formats.

::fig[repair-deadline-comparison]

A: The takeaway in one sentence?

B: The model proposes tokens; everything the system can rely on lives in the contract around the call: admission, status, checks, timing, and accounting. Output tokens are the expensive ones, so spend them like they are three hundred times the price of input, because at the floor, they are.

A: Next time: test-time compute, and when paying for more generation actually buys correctness.
