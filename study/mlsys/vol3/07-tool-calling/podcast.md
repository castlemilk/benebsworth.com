# hosts: Marcus | Iris

A: Today, tool calling, chapter seven. The repair agent issues a mutating command, the reply never comes back, and the obvious move, just retry, can execute the change twice. What should the tool boundary actually guarantee?

B: Start with the boundary itself. A tool call is a proposal until the runtime dispatches it. The model emits structured intent; the runtime decides whether, when, and under what authority it executes. Everything else in the chapter prices what that mediation costs and what it buys.

A: The first cost is subtle: the agent writes code it inspected at one revision, but the workspace may have moved.

B: Revision-conditional writes. The commit binds to the exact revision the agent read, and if the workspace advanced meanwhile, the commit fails rather than silently overwriting. Same lesson as optimistic concurrency in databases, now guarding agent edits.

A: Discovery next: the agent needs a tool it has never used.

B: Three distinct steps that are easy to conflate: discover the tool exists, identify which server owns it, then authorize the call under the principal's scope. MCP standardizes the first two. Authority never transfers with the schema.

A: Now the retry problem. Walk the arithmetic.

B: Two percent loss in each direction. A timeout, meaning any loss in either direction, happens on three point nine six percent of calls. But a duplicate execution requires a specific chain: the request was delivered, the reply was lost, and the blind retry was also delivered. Zero point nine eight times zero point zero two times zero point nine eight: one point nine two percent of mutating calls.

::eq[duplicate-probability]

A: Under two percent, sounds rare.

B: Rare per call, routine per day. The book's fleet runs two hundred thousand mutating calls a day: three thousand eight hundred forty-two duplicate executions daily. At fleet scale the tail is the design constraint, not the mean.


A: The fix is idempotency.

B: A caller-generated nonce, so the executor can deduplicate: same nonce, same operation, executed once. The retry stops being a gamble because the effect contract makes replay safe. The uncomfortable part is that most real tools do not offer this, and then the runtime must choose between retrying a mutation and accepting a stuck workflow.

A: Observation budgets next. The twenty-four megabyte log.

B: Eight million tokens at three bytes per token. Sixty-two and a half full context windows. It can never enter a call raw, so the runtime truncates and shapes, and the shaped selection, a hundred twenty thousand tokens, gets carried forward on every later turn.

::eq[carried-observation-cost]

A: And carrying is where the money goes.

B: Thirty-six cents per turn uncached against three point six cents cached. Tenfold, decided entirely by whether the prefix stays stable. Truncation is not a convenience feature. It is what makes the observation affordable at all, and cache stability is what makes the carrying tolerable.

A: Terminal output normalization: what does the raw stream actually prove?

B: Less than it looks. Control sequences, interleaved streams, partial lines. The terminal evidence has to be matched to the claim the repair needs: a passing test line proves that test passed under those conditions, nothing more. Parsing output into structured evidence is where confidence gets manufactured or destroyed.

A: Async dispatch: the runtime supervises while inference pauses.

B: And the alternative is the polling tax. Five-second checks over a five-minute job: fifty-nine polls, each carrying the growing conversation. One point nine three million input tokens against two thousand three hundred sixty output tokens. Eighty-eight cents to learn not yet, fifty-nine times.

::eq[polling-cost]

A: Input tokens are the expensive kind because they scale with the conversation.

B: Exactly. Completion signaling exists because the model should not spend input tokens on negative evidence. The runtime watches the process; the model hears about it when something changes.

A: Toolkit sizing: why not expose every tool always?

B: Because every descriptor rides every call. Fifty tools at three hundred tokens each: fifteen thousand tokens of static cost per call. Selecting the six the task needs: twenty-two hundred including selection overhead. Twelve thousand eight hundred tokens released back to evidence.

::eq[toolkit-capacity]

A: And the exercise's twist: the single shell tool is a smaller catalog than twelve structured tools, yet loses.

B: Accepted less often, and it risks more unconfined changes. Catalog size is the visible cost; confinement is the invisible one. A structured tool constrains what the model can ask for. A shell constrains nothing.


A: Visual actuation closes the chapter: clicking screens instead of calling schemas.

B: The click lands on a changing surface. Layout shifts, the target moved, the click hits the wrong control. The chapter's discipline: recheck which resource will receive the click at actuation time, because the screenshot that planned it is already stale.

A: Pull the chapter together.

B: The tool boundary is a systems contract. Proposals, not executions. Revision-conditional writes. Discovery separate from authority. Retries safe only under effect contracts. Observations shaped to what the budget can carry. Supervision without polling. Toolkits sized to the task. And every result used only for the decision it actually supports.

::fig[restart-round-trip]

A: Next chapter: agentic reasoning patterns, how the model plans the sequence these tools execute within. Thanks for listening.
