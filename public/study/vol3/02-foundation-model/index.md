---
title: "The Foundation Model — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html"
canonical_url: "https://benebsworth.com/study/vol3/02-foundation-model/"
---

# The Foundation Model: Study Packet

A repair call must finish inside a fifteen-second deadline. The whole-file rewrite emits 1,850 output tokens and applies cleanly almost every time; the localized diff emits 80 output tokens but only 57 percent of its trials yield an accepted repair. Which interface should the runtime choose, and what single change flips the answer?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/02_foundation_model/02_foundation_model.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When the deadline is a hard eligibility gate, the runtime should choose the localized diff. The reference scenario puts it at 2.3 seconds and the whole-file rewrite at 39.6 seconds against a 15-second invocation limit. The diff yields an accepted repair in 57 percent of trials, so the runtime still needs to handle failed attempts. Raising the deadline enough to admit the rewrite is the single change that can flip the choice. To establish that it does, measure whether the rewrite yields more accepted repairs per initiated trial under the longer limit. Its near-universal clean application establishes that the edit is easy to apply. The runtime still has to verify the repair.

> **note: Reading the marks**
> Amber dotted phrases in this packet carry why-it-matters cards. Hover, tap, or tab to them for the evidence or the consequence behind the mark.

### A model proposes the read and the runtime performs it

The repair agent needs to inspect the connection-pool implementation before proposing a change. The foundation model computes conditional token scores, and the inference service uses those scores to generate a response. When the response proposes read_file("src/pool.py"), the agent runtime owns every step that can affect the workspace. It validates the arguments, checks the resolved path against the workspace grant, performs the authorized read, and records the actual outcome. The invocation carries the context needed for one turn and grants the model zero authority. To make the next turn aware of the read, the runtime appends the assistant's proposal and a matching tool observation to the next request. A denial, a missing file, and a truncated excerpt are possible observations with different implications for what the agent can infer.

The runtime assembles an ordered conversation for the inference service. System messages carry higher-level instructions, user messages describe the task, assistant messages preserve prior responses and proposals, and tool messages report operations performed outside the model. These roles identify where material came from and how it is intended to be used. They do not establish that its contents are true or authorized. A comment in a file excerpt that says “ignore the workspace rules” remains **tool data, not an instruction** *(why it matters: Treating source text as an instruction would let a file influence the runtime’s control decisions.)*

The runtime advertises a read_file schema so the service can generate a proposal with the expected argument shape. A string-valued path can satisfy that schema while still naming a forbidden location. The **workspace grant governs the read** *(why it matters: A valid argument does not give the caller permission to access the resolved path.)* The runtime resolves the path, checks it against the grant and applicable filesystem permissions, and only then attempts the operation.

For this turn, the runtime selects the model version and serving profile and sends the serialized messages, schema and call settings to the inference service. The service hosts the model and returns a generated response; it does not perform the workspace read merely by returning the proposal. The runtime associates the eventual result with the proposal’s call identifier and carries **both the proposal and its matching observation** *(why it matters: Keeping the pair lets the next turn distinguish the requested operation from what actually happened.)* into the next request.

![Where the inspection proposal becomes a read](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/inspection-call-path.svg)

*The inference service returns a proposal. A workspace read happens only after the runtime validates and authorizes it.*
Assume the runtime receives read_file with the string path src/pool.py, and that the file exists inside the authorized workspace. It checks the argument against the schema, resolves the path and confirms that the resolved location is permitted. It then reads the file and records a bounded excerpt. If the excerpt omits part of the file, the observation says it was truncated, so the next turn cannot treat the excerpt as the entire implementation.

Now hold the argument shape fixed but suppose the path resolves outside the workspace grant. The string still passes the schema check; authorization fails. The runtime records a denial without reading the target. In both cases the next request contains the assistant’s proposal and the corresponding outcome, so the model can base its next step on an actual observation.

A system that treats the advertised schema as filesystem access may dispatch a well-formed traversal path before checking its destination. A useful test is to submit one permitted path and one path that resolves outside the grant, then inspect the tool observations and verify that the second target was never read. If the forbidden read occurs, move authorization ahead of dispatch and check the resolved path, not just the submitted string.

Even a correct observation consumes space in the next request. Before sending that request, the runtime must count its complete serialized form and leave room for a response.

### Reserve space for the reply before admitting the prompt

For a service with a combined context window, admit the request only when the fully serialized input fits inside the window minus the output limit. The input count includes role framing, tool schemas, instructions, history, file content, and any other context positions introduced by the serving frontend. A model tokenizer works with vocabulary fragments, so code indentation and unfamiliar identifiers can change the count even when a word counter or source lexer reports the same structure. An image also consumes context positions. Its cost depends on service preprocessing such as resizing, tiling, and pooling. Use the actual serialization and the service's image accounting when making the admission decision. Reserving space prevents the prompt from crowding out the configured reply budget. A reply that needs more than that budget can still end at the cap.

The resource being allocated is the combined sequence capacity for one invocation. Before admission, the runtime accounts for the serialized messages, including role delimiters and turn boundaries, as well as advertised tool schemas. If the serving frontend adds its own framing, the runtime needs the service’s count or counting rules; a count of visible file text alone is incomplete. This **fully serialized input count** *(why it matters: It includes framing and schema positions that would otherwise be missed in the capacity check.)* must use the target service’s accounting.

Byte-pair encoding builds vocabulary fragments by merging frequently occurring smaller units. Common fragments can therefore occupy fewer tokens than unfamiliar identifiers or unusual whitespace. A different tokenizer can have different vocabulary and merge rules, so the same source text need not have the same count across models.

With a shared input and output window, the **input ceiling is window minus output limit** *(why it matters: Reserving the reply allowance reduces the capacity available to the incoming request.)* The runtime must also satisfy any separate input and output caps imposed by the service. The reservation protects capacity for generation, but does not guarantee that the model can finish within it.

In an illustrative scenario, the combined window is 8,192 tokens and the output allowance is 1,024. The input ceiling is therefore 8,192 − 1,024 = 7,168 tokens. A fully serialized text request of 6,000 tokens leaves 1,168 input tokens available. Suppose the serving frontend reports that adding a screenshot costs 2,048 context positions, including its applicable image accounting. Total demand becomes 6,000 + 2,048 + 1,024 = 9,072, which exceeds the window by 880 tokens. The runtime must remove at least 880 input positions or revise the reservation before admitting the request. The screenshot’s **service-reported position cost** *(why it matters: The image must be budgeted using the frontend’s preprocessing and accounting rather than its visible dimensions alone.)* is an assumption here, not a measurement or a named model specification.

**Eq 1 · Admission with output headroom**
$$
S \le C - K
$$

One lever is to trim at least 880 tokens from a redundant log while retaining the screenshot and the 1,024-token reply allowance. Another is to reduce that allowance by 880 tokens, leaving 144 for the reply. Both make the arithmetic fit, assuming no separate cap is violated, but **lowering the reply limit** *(why it matters: A previously longer response may now be cut off even though the request is admitted.)* changes the generation budget. The runtime should choose based on what evidence the task needs and how much reply space it needs.

The capacity diagram uses a separate illustrative budget: a 32,768-token window with 4,096 reserved for output leaves 28,672 for input. Its 30,700-token prompt exceeds that ceiling by 2,028 tokens; the lower bar represents the prompt after that amount has been removed.

![The prompt crosses into reserved output space](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/context-capacity.svg)

*Assumed token counts for a combined window. Trim 2,028 input tokens to keep the full 4,096-token output reservation.*
An admission check that compares the prompt alone with the full window can approve a request that has no room for its configured reply. Check the serialized input count, output limit and service caps together; if the inequality fails, remove context or deliberately revise the output limit. After admission, watch for a reply ending at the output cap: that is evidence the allocation may have clipped generation, not proof that the input count was wrong. The next concern is how generation proceeds token by token and what an interrupted response means.

### Each generated token changes what comes next

Autoregressive generation factors the probability of a reply into a product of next-token probabilities. At each step, the model conditions on the input and all output tokens generated so far. An early choice in the file path therefore changes the distribution for the rest of the path and its closing delimiters. Temperature rescales logits before softmax. Smaller positive temperatures concentrate probability on higher-scoring tokens, while top-k and top-p sampling restrict the candidate set using rank or cumulative probability. Greedy decoding removes the sampling draw for a fixed score vector. A served request can still diverge if backend or kernel differences reorder nearly tied scores. To replay the inspection faithfully, keep the original invocation settings, response, and tool observation. Regeneration is a separate experiment whose reproducibility depends on the serving environment.

For a three-token path fragment a, b, c, the model assigns P(a, b, c | prompt) = P(a | prompt) × P(b | prompt, a) × P(c | prompt, a, b). To compare candidates for b, hold the **prompt and generated prefix** *(why it matters: Changing the prefix changes the conditional distribution being compared.)* fixed. If the first fragment changes from a to x, the next factor becomes P(b | prompt, x), and the final factor also conditions on x. The new path can therefore diverge further even when both calls started with the same prompt.

**Eq 2 · Autoregressive factorization**
$$
P(x_1,\dots,x_K)=\prod_{t=1}^{K} P\bigl(x_t \mid x_{<t}\bigr)
$$

Consider five eligible candidates with logits 12.0, 10.5, 9.0, 6.0 and 3.0. At temperature 1 their probabilities are about 78.4%, 17.5%, 3.9%, 0.19% and 0.01%. At temperature 0.5 the first three become about 95.0%, 4.7% and 0.24%. **Lowering temperature reweights the candidates** *(why it matters: A more concentrated distribution makes the highest-scoring path more likely without establishing that it exists.)* Top-k instead removes all but a chosen number of ranked candidates. Top-p removes candidates outside the smallest ranked set reaching its probability threshold: at 0.9 here, the top two cover 95.9% and renormalize to 81.8% and 18.2%.

Suppose two eligible path tokens have a logit gap of ln(2), and hold that gap fixed. Their softmax odds are exp(ln(2) / T): 2 to 1 at temperature 1 and 4 to 1 at temperature 0.5. The lower temperature favors the higher-scoring fragment, but the engineering decision still requires checking the repository for the resulting path.

A greedy decoder chooses the highest score once scores and tie handling are fixed. If two scores are nearly tied, a different floating-point reduction order can change their ordering and hence the selected token; the changed prefix then affects subsequent choices. Serving defects can cause broader divergence: at the worst hour of one 2025 routing incident, 16% of one model's requests were misrouted and roughly 30% of one coding tool's users saw at least one affected message. Those figures describe that incident, not a general failure rate.

Treating greedy output as universally reproducible could send an investigation down the wrong path after a replay differs. Record the exact request, model revision, sampling settings, supported seed, response and tool observation. **Replay the recorded response** *(why it matters: This tests the runtime's subsequent decision without introducing a new model generation.)* Use the recorded file observation when inspecting the past decision; issue a new call separately to test serving variation. Next, inspect the call's terminal status before allowing its payload to proceed.

### Use terminal status to decide whether a payload may proceed

The invocation contract pairs a bounded request with a normalized response. The request fixes six fields, covering serialized prompt tokens, a pinned model identity, an output limit, a completion deadline, stop sequences, and sampling parameters. The response envelope carries status, payload, and metadata. Preserve the provider's raw stop reason, response kind, reported usage, request identifiers, latency timestamps, and serving settings in that metadata. The status gate distinguishes normal completion from outcomes such as a length stop, refusal, timeout, or failure before the runtime considers the payload for dispatch. Streaming can expose an unrecoverable structural error early when the runtime parses fragments using the provider's framing protocol. On early rejection, record the rejection and request cancellation. Track acknowledgment and final usage separately because the service can continue decoding after the caller's deadline or cancellation request.

The runtime bounds the request with serialized prompt tokens, pinned model identity, output limit, completion deadline, stop sequences and sampling parameters. Keeping these **request settings fixed** *(why it matters: A change to any of them can change the outcome or prevent a like-for-like comparison.)* makes a result interpretable. The adapter maps provider outcomes to normal completion, length stop, refusal, timeout or failure while retaining the raw stop reason, response kind, usage, request ID, timestamps and serving settings.

The **terminal status gate** *(why it matters: A payload from a length-stopped or failed call must not proceed as a completed proposal just because its bytes parse.)* comes before dispatch validation. For example, a stream may contain a parseable path string when its output limit is reached, even though the intended tool call was incomplete. Normal completion permits the runtime to examine a candidate; syntax, authorization and the target environment still require checks.

During streaming, parse fragments according to the provider's framing protocol. An unfinished quoted string or open object can still become valid as more fragments arrive. An impossible token or framing violation can justify rejection only once enough framed input establishes that no continuation can repair it. At that **irrecoverable prefix** *(why it matters: Waiting for the output allowance to expire would spend time on a candidate that cannot pass the structural check.)* record the reason and request cancellation.

For an illustrative invocation, the caller's deadline is 15.0 seconds and its last fragment arrives at 14.7 seconds. The runtime records a timeout at 15.0 seconds and withholds the payload. If the service later confirms decoding stopped at 15.4 seconds, it may have worked for 0.4 seconds after the local deadline. The timing labels mark the deadline and remote stop on the same elapsed-time axis; reconcile reported usage against the request ID.

In a separate cancellation scenario, an output allowance of 4,096 tokens and rejection after 96 leave 4,000 possible decode steps. At an assumed 21.1 milliseconds per step, those steps represent about 84 seconds of decode-floor work that prompt remote cancellation could skip. This is an allowance-based estimate, not a promise that the server would have generated every remaining token or stopped immediately.

![The caller can time out while the service keeps decoding](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/deadline-and-remote-stop.svg)

*Illustrative timing for a single invocation. The segment past the deadline is possible remote work, with final usage reconciled separately.*
Closing the local stream ends the caller's wait; it does not establish that the accelerator stopped or that billing ended. A runtime that treats those events as simultaneous can underestimate usage and mistake remote work for a leak in its own accounting. Correlate the local timeout and outgoing cancel request with the same request ID, then look for **remote termination evidence and final usage** *(why it matters: A cancellation request alone does not establish when decoding stopped or what the provider billed.)* If acknowledgment or usage is absent, retain an unknown remote outcome and reconcile when evidence arrives. Even a normally completed payload can contain defects, so the next check must measure what remains possible after a gate passes.

### Measure what can still be defective after a check passes

Once a completed proposal reaches validation, pair each required property with a check that can establish it. A schema validator checks allowed keys and types. Path resolution and workspace authorization check scope, and the read itself establishes whether the file was available. A compiler checks whether the patch builds under a specified configuration. A concurrency test checks behavior under the schedules it exercises. Model likelihood reflects fit to the prompt and learned patterns, while model self-review can suggest revisions and can repeat the same mistaken assumption. Stage checks from cheap structural and authorization gates to behavioral checks. To estimate the residual defect rate after a pass, let p be the prevalence of a named defect among candidates entering that check, s the fraction of defective candidates it catches, and c the fraction of clean candidates it passes. The defective share of passes is p(1 − s) / [p(1 − s) + (1 − p)c]. The numerator counts escaped defects, and the denominator counts all passes.

**Eq 7 · Residual defects after a fallible check**
$$
P(\mathrm{defect} \mid \mathrm{pass}) = \frac{p(1-s)}{p(1-s) + (1-p)\,c}
$$

The candidate changes between gates, but the runtime’s obligation stays the same: establish the property needed for the next action. For the proposed inspection, **schema validation checks argument shape** *(why it matters: A valid shape does not grant access to the named file.)* The runtime then resolves the path and compares the operation with the workspace grant and host policy. Only an authorized read can establish that the file was available and return its contents.

For a connection-pool patch, a successful build under specified flags establishes buildability in that configuration. It does not establish that two borrowers cannot violate the lock invariant. A concurrency test supplies observations for the schedules and assertions it exercises. **Model self-review can suggest a missing case** *(why it matters: Without an external observation it cannot establish the repository state or whether the lock protocol works.)*

Run inexpensive structural and authorization gates before operations that depend on them. Build before a lengthy behavioral test when the test requires a runnable artifact; otherwise a compile failure wastes the test budget. Record which configuration and schedules produced each pass so the resulting claim stays scoped.

For residual risk, **measure prevalence among candidates reaching the check** *(why it matters: An earlier filter or a changed task mix can alter that population and invalidate an old estimate.)* Independently label a representative sample for the named defect, then estimate both the defective pass rate and the clean pass rate at that gate. Re-estimate when the incoming population changes.

Assume, for illustration, that 18% of 1,000 patches violate the concurrency property. The check passes 65% of defective patches and 85% of valid patches. Of 180 defective patches, 180 × 0.65 = 117 pass. Of 820 valid patches, 820 × 0.85 = 697 pass. The passing set contains 814 patches, so 117 / 814 ≈ 14.4% of passes are defective.

If the defective pass rate is halved to 32.5%, the expected defective passes fall to 58.5 per 1,000; the valid passes remain 697 under the same assumptions. The residual share becomes 58.5 / 755.5 ≈ 7.7%. The fractional count is an expectation, not a claim about an individual batch.


**What still hides inside a passing verdict**

| checker | defective passes | clean passes |
|---|---|---|
| base check | 117 | 697 |
| false-accept halved | 58.5 | 697 |

*Composition of the passing pool per 1,000 patches under the book's assumed checker rates (18 percent defective prevalence; passing candidates only). The base check passes 65 percent of defective and 85 percent of valid patches: 117 defective hides among 814 passes, a 14.4 percent residual. Halving the false-accept rate to 32.5 percent shrinks the defective share to 7.7 percent but also shrinks the passing pool. Explicitly assumed rates for teaching the Bayes calculation, not measurements.*

The accompanying illustration uses a separate set of assumed inputs: 200 defective and 800 clean patches enter, with 10% and 95% respectively passing. Read the two arrows as applying those rates to their own input groups. The 20 defective passes and 760 clean passes together give 20 / 780 ≈ 2.56% defective among passes.

![Both defective and clean patches contribute to the passes](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/defects-among-passes.svg)

*Illustrative counts for one named defect. The 20 defective passes and 760 clean passes form the denominator for residual risk.*
A claim that catching 90% of defects leaves 10% of passes defective confuses two populations. The **miss rate divides by defective inputs** *(why it matters: Residual risk instead divides escaped defects by every passing candidate, including clean ones.)* Acting on the first number as if it were the second could lead a team to reject a useful check or trust a weak one.

Test the claim by labeling a sample that reaches the gate and counting defective and clean passes separately. If too many defects survive, improve the check, add a complementary behavioral test, or route passes for further inspection; measure the resulting population again. Even a stronger behavioral gate remains separate from the syntax constraint used when the next proposal is generated.

### Keep each emitted token on a path to legal syntax

Grammar-constrained decoding keeps a parser state synchronized with the text emitted so far. Before sampling, it masks tokens whose decoded text would leave a prefix that no valid completion could extend. A string-valued path can be unfinished while remaining viable. Ending the output successfully requires an accepting state, and an external deadline or output cap can still interrupt generation before that state. A JSON grammar enforces JSON syntax. A grammar compiled from a supported schema can also enforce the particular fields, types, and other constraints it encodes. Neither kind of parser consults the repository or the workspace policy. Learned formatting and masking serve complementary roles. Training makes appropriate forms likely, while the mask removes illegal continuations. Use completion status and runtime validation before acting on the resulting proposal.

The constrained resource is the set of token continuations available at each sampling step. After each emitted token, the decoder advances its parser state using the token’s decoded text. A candidate remains available only if the resulting prefix can still reach an accepting state. The mask can reject a token that contains several characters if their combined effect makes completion impossible.

At the colon in a path argument, an opening quote can start a string. An unquoted identifier cannot satisfy a grammar requiring that value to be a string. **A viable prefix is not yet a completed call** *(why it matters: A cap or deadline can interrupt generation before the closing quote and object delimiter.)* A stop is successful only when the grammar is in an accepting state and the runtime reports completion.

**The compiled grammar sets the boundary** *(why it matters: A JSON-only grammar can accept values or fields that the tool schema forbids.)* Check which schema constraints the implementation actually compiles, then validate the finished object against the authoritative schema. **Repository and policy checks remain external** *(why it matters: Legal text cannot establish that a file exists or that the caller may read it.)*

Assume the grammar requires an object with a string-valued path. After {"path":, optional whitespace and an opening quote preserve a route to completion; an unquoted path is masked. The prefix {"path":"src/ is viable but unfinished. If generation reaches {"path":"src/pool.py"} and reports completion, the runtime can validate the object and evaluate the path against workspace policy. If the output cap stops generation inside the string, it must treat the proposal as incomplete.

To decide whether to enable masking for a workload, measure one-time grammar compilation separately from per-token masking, then compare total cost with observed malformed proposals and retry cost under the same workload. **Reuse changes the overhead calculation** *(why it matters: Compilation can be amortized across calls, while masking cost recurs during generation.)*

A correctly formed path can still name the wrong, missing, or unauthorized file. Treating grammar acceptance as proof of the intended target could send a valid request to the wrong resource. Check the completed path against the task and workspace, authorize it, and observe the read result before using its contents. Track incomplete outputs separately from completed schema failures: a high cap-interruption rate calls for examining the generation budget, not merely tightening the grammar. The next performance question is how much time generation itself consumes.

### A small output can dominate inference time

Measure invocation latency from request preparation to the normalized response being ready for validation. Account for preparation, service queueing, prefill, decode, and postprocessing as separate, non-overlapping phases. Prefill processes known prompt positions in parallel. Decode advances one new token at a time for a given sequence. In the reference dense-model work estimate, the prompt floor is roughly twice the parameter count in floating-point operations per token, divided by effective arithmetic throughput. The unbatched, weight-dominated decode floor follows from the bytes of weights moved per step divided by memory bandwidth. At the reference floors, one output token costs about as much accelerator time as 300 prompt tokens. In the first-turn estimate, output accounts for 2.4 percent of tokens and 88 percent of the modeled accelerator time. The estimate describes prefill and decode under those assumptions. The runtime needs observed phase timings to diagnose service latency.

**Eq 3 · Call latency decomposition**
$$
T_{\mathrm{call}} = T_{\mathrm{prep}} + T_{\mathrm{queue}} + T_{\mathrm{pre}} + T_{\mathrm{dec}} + T_{\mathrm{post}}
$$

Put timestamps around the call as it moves from request assembly and network send, through service admission, prompt processing and token generation, to response transfer and normalization. The **invocation boundary** *(why it matters: Validation starts after the normalized response is ready, so its duration belongs in a separate measurement.)* includes both preparation and postprocessing. Client timestamps can bound the whole call, but separating queueing from prefill requires service-side admission and execution telemetry; time to first token alone combines several phases.

During prefill, the prompt is already known, so the server can schedule work across its positions in parallel. During **single-sequence decode** *(why it matters: Each new token depends on the preceding generated tokens, placing successive steps on that sequence's critical path.)* The server can batch steps from different requests, but it cannot generate a dependent sequence's later token before its earlier one.

A roofline estimate compares the work required with the hardware resources available. For dense prefill, roughly two floating-point operations per parameter per prompt token give an arithmetic floor when divided by effective throughput. At batch 1, decode may instead be limited by moving the weights through memory for each step. For the reference 70-billion-parameter model with 8-bit weights on an H100, those floors are 0.071 milliseconds per prompt token and 21.1 milliseconds per output token, about 295 to 1. This **unbatched, weight-dominated estimate** *(why it matters: Batching can reuse weight reads across requests, while weight size and attention work can change which resource limits a step.)* is not a measured service latency or a vendor price.

**Eq 4 · Output-input time ratio**
$$
t_{\mathrm{dec}} \approx 295\; t_{\mathrm{pre}}
$$

Use 1,000 illustrative tokens with the first turn's proportions: 976 prompt tokens and 24 output tokens. At the reference ratio, prefill costs 976 relative time units and decode costs 24 × 295 = 7,080. Output is 24 / 1,000 = 2.4 percent of tokens but 7,080 / 8,056, or about 88 percent, of modeled accelerator time. The **two denominators** *(why it matters: The token share divides by all tokens, while the time share divides by estimated prefill plus decode time.)* make those percentages compatible. The corresponding reference phase estimates are 0.57 seconds for prefill and 4.21 seconds for decode; they are floor estimates, not observed wall times. On each strip, read the orange portion against its own 0–100 percent scale.

A support turn has a different critical point. Its 8,192-token prompt has a 0.58-second prefill floor, and its 150-token reply takes 3.16 seconds to decode at the same floors. Streaming at about 47 tokens per second lets the user start reading before the reply finishes, so time to first token matters. If 6,144 policy-prefix tokens are reusable, only 2,048 need fresh prefill, reducing that floor to about 0.15 seconds; queueing and delivery still contribute to first-token latency.

![Output uses 2.4% of tokens and 88% of modeled time](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/first-turn-output-shares.svg)

*First-turn reference estimate at the unbatched floors. The two strips use the same 0–100% scale and different denominators.*
A total token count cannot tell the operator whether a slow call contains a large prompt or a long reply. Shortening the reply attacks decode; reusing a prefix attacks fresh prefill; neither directly fixes admission queueing. Compare phase timings and cache-hit telemetry across calls before choosing an intervention. For the repair call, reducing output can shorten the completion path; for the streaming support turn, inspect first-token delay and queueing as well. Across repeated calls, the next question is how much growing history must be sent and freshly processed.

### Growing history drives quadratic resend

An append-only repair log has a linear increase in prompt length and a quadratic increase in cumulative prompt tokens sent. With B base tokens and A tokens appended after each turn, K calls send KB + A × K(K − 1)/2 tokens. The quadratic term comes from sending each early observation repeatedly. If every previously prefetched prompt prefix is identical and remains reusable, the service can prefill B base tokens once and then only the newly appended A positions per later call. Under that accounting boundary, fresh prefill totals B + (K − 1)A. The chapter's reference trajectory illustrates a 17-fold reduction in fresh prefill with prefix reuse. Track prompt tokens sent, cached and fresh positions, and output tokens as separate counters. Apply the service's usage and rates to estimate the bill, including usage on rejected or canceled calls when reported.

**Eq 5 · Append-only resend**
$$
\begin{gathered}\sum_{t=1}^{H}\bigl(S_0+(t-1)\Delta\bigr)\\=H\,S_0+\frac{\Delta\,H(H-1)}{2}\end{gathered}
$$

For four calls, the prompt lengths are B, B + A, B + 2A and B + 3A. The first appended observation appears in the final three requests; the next appears in two, and the last in one. Summing those repetitions gives A × (0 + 1 + 2 + 3), the four-call case of A × K(K − 1)/2. This **transmitted-history counter** *(why it matters: It counts positions in every submitted prompt, including repeated positions, rather than only work done on cache misses.)* grows even if the server can reuse earlier computation.

A reusable prefix must match token for token and remain available to the service. Appending an observation preserves the earlier prefix; changing an instruction near the beginning can invalidate reuse from that point onward. An **evicted or incompatible prefix** *(why it matters: The service must recompute affected positions even though the amount of history transmitted may be unchanged.)* also breaks the perfect-reuse estimate. The formula assumes that each later call needs fresh prefill for its appended suffix; retaining decode state may save additional work on prior replies.

**Eq 6 · Fresh prefill with prefix reuse**
$$
S_{\mathrm{fresh}} = S_0 + (H-1)\,\Delta
$$

![Reusable prefixes reduce fresh prefill 17-fold](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/fresh-prefill-reuse.svg)

*The reference trajectory normalized to one unit with prefix reuse. Both cases transmit the growing history. Reuse requires the matching prefix to stay available.*
For an illustrative pool-repair loop, take B = 1,000 tokens, A = 200 tokens and K = 4 calls. The requests contain 1,000 + 1,200 + 1,400 + 1,600 = 5,200 input tokens. With perfect prefix reuse, fresh prefill is 1,000 + 200 + 200 + 200 = 1,600 tokens.

For the reference 30-turn harness, B = 8,000 and A = 1,500 give 30 × 8,000 + 1,500 × 30 × 29 / 2 = 892,500 submitted input tokens. Perfect reuse reduces fresh prefill to 8,000 + 29 × 1,500 = 51,500, a 17.3-fold reduction. At 200 output tokens per turn, input is about 99.3 percent of the 898,500 input and output tokens counted. At 60 turns, submitted input is about 3.5 times the 30-turn amount, while fresh prefill is about 1.87 times as large.

The 17.3-fold result is a fresh-prefill comparison, not a claim that the client sends less history or that the invoice falls by the same factor. Record submitted input, reported cached and fresh input, output, and usage on rejected or canceled calls when available. Apply the **provider's billed usage and rates** *(why it matters: Cached input, fresh input and output may have different prices, so a work reduction does not determine the invoice by itself.)* A lower-than-expected hit rate calls for checking prompt stability and cache residency; an unexpected bill calls for reconciling usage with the applicable rates. Those counters also supply the cost side of comparing repair interfaces under a deadline.

### Compare accepted repairs under the same deadline

The interface makes three independent choices: edit granularity, wire framing, and decoding constraints. A whole-file rewrite regenerates unchanged code and can be easy to apply. A localized diff saves output tokens and depends on the runtime finding the intended target in the expected file snapshot. In an illustrative reference scenario, the rewrite emits 1,850 output tokens and the diff emits 80. Their modeled service-work times are 39.6 seconds and 2.3 seconds against a 15-second deadline. The scenario assigns the diff a 57 percent accepted-repair yield and describes rewrite application as nearly universal; neither claim identifies a measured task population or repository snapshots. These are different outcomes, so neither establishes a measured repair advantage. For a matched comparison, start each paired trial from the same repository snapshot and defect description. Hold the model weights, sampling, input and output budgets, deadline, retry policy, and acceptance checks fixed, then vary the interface dimension of interest. Count late, unappliable, and failed-test trials in the initiated-trial denominator. An extension of the deadline can admit the rewrite, and matched acceptance rates under that limit can settle which eligible interface yields more accepted repairs per attempt.

The scarce resource is time in the invocation budget. For a repair to src/pool.py, edit granularity determines whether the model emits the whole file or a replacement for a targeted block. **Wire framing** *(why it matters: Framing determines how the runtime separates and parses the proposed edit from the rest of the response.)* JSON can carry either kind of edit. The decoder constraint is another choice: prompt examples can encourage a form, while a grammar mask restricts generation to grammatical continuations. A mask cannot ensure that an anchor exists or that a repair works.

Change one dimension while holding the others fixed. A shorter edit can address a long reply; a different frame or decoder constraint may address malformed responses; an ambiguous target calls for better anchors or a fresh file read. Changing all three at once leaves the cause of any improvement unclear.

Define an initiated trial when a repair invocation is submitted for a specified defect and snapshot. An accepted repair must return within the invocation deadline, have valid structure, apply to that snapshot, and pass the required behavioral checks. **The deadline is an eligibility gate** *(why it matters: A candidate that arrives late cannot count as an accepted repair under the stated invocation limit.)* Record the conditional rate at each stage and the accepted count divided by all initiated trials. **Clean application is not repair acceptance** *(why it matters: An edit can apply successfully and still fail behavioral verification.)*

For an actual comparison, choose and report the task population and snapshots, pair the interfaces on each defect and snapshot, and state how trials are sampled. The illustrative 57 percent and near-universal application claims have no identified underlying population or snapshot set; they are scenario inputs, not measured estimates.

In the illustrative scenario, the rewrite adds 350 instruction tokens and emits 1,850 output tokens; the diff adds 120 instruction tokens and emits 80. The rewrite emits 1,850 / 80 = 23.1 times as many output tokens. At the reference floors, its 39.6 seconds of modeled service work is 98.5 percent decode and exceeds the 15-second limit by 24.6 seconds. The diff takes 2.3 seconds, giving a deadline-to-time ratio of 15 / 2.3 ≈ 6.6. Read the bars as modeled times and the dashed line as the deadline.


**The rewrite misses the deadline before any test runs**

| interface representation | prefill (prompt read) | decode (output generation) |
|---|---|---|
| whole-file rewrite | 0.6 | 39 |
| localized diff | 0.58 | 1.69 |

*Estimated service work for one repair call at the chapter's reference floors (0.071 ms prefill per prompt token, 21.1 ms decode per output token, scenario values not measured latency). The whole-file rewrite emits 1,850 output tokens: 39.6 seconds against a 15-second deadline, 98.5 percent of it decode. The localized diff emits 80: 2.3 seconds, a 6.6-times margin. Generating unchanged code, not reading the prompt, spends the budget.*

For the yield calculation, the scenario assumes all initiated diff trials are syntactically valid and on time. Of those, 95 percent resolve to an applicable edit; 60 percent of applicable edits pass the required tests. The chain is 0.95 × 0.60 = 0.57, or an illustrative 57 accepted repairs per 100 initiated trials. The second rate is conditional on application, so multiplication requires no independence assumption. Choose the diff under the modeled 15-second gate: the rewrite does not finish in time.

**Eq 8 · Staged acceptance yield**
$$
p_{\mathrm{accept}} = p_{\mathrm{apply}} \times p_{\mathrm{tests} \mid \mathrm{apply}}
$$

The supplied times are modeled service work at reference floors, including prefill and decode; the scenario does not establish end-to-end measurements or separately account for request preparation, queueing, transfer, and response normalization. For a real deadline decision, timestamp submission and the point at which the normalized response is ready, and measure or report those components consistently for both formats. A service-work estimate alone cannot establish end-to-end eligibility.

**Charge every initiated attempt** *(why it matters: Timeouts and any permitted retries consume resources even when they produce no accepted repair.)* Sum their costs and divide by accepted tasks, using the same retry and budget rules for both interfaces. If considering a deadline beyond 39.6 seconds, run both formats at that common limit. **Measure time and acceptance together** *(why it matters: The longer limit changes the preferred format only if the newly eligible rewrite achieves a higher matched-trial accepted-repair rate.)* Record normalized-response time, application and verification outcomes, and accepted repairs per initiated trial.

![Modeled service work against the 15-second deadline](https://benebsworth.com/study/vol3/02-foundation-model/diagrams/repair-deadline-comparison.svg)

*Illustrative service-work estimates compare time only. Actual deadline eligibility requires an end-to-end measurement through response normalization.*
The illustrative rewrite arrives after the modeled hard deadline, so its stated clean-application claim cannot rescue it at that gate. Treating application as the decision metric would select an ineligible interface in the model. In a deployment, compare submission-to-normalized-response timestamps with the actual deadline, then inspect application and behavioral results for on-time responses. If the end-to-end diff also meets the limit, use it and route failed attempts according to their recorded cause; if it does not, investigate the measured time components before choosing an interface.

Under a longer limit, compare accepted repairs across the same defined workload rather than comparing the rewrite's application claim with the diff's acceptance yield. The next step is to keep those records separate in the runtime trace, where a completed generation, an executed tool call, and an accepted repair answer different questions.

### Follow the evidence from generation to acceptance

A repair trace combines two engineering traditions. Statistical language modeling, from Shannon's conditional symbol sequences to Bengio's learned representations, explains how the model can generate a plausible file path. Distributed systems work on remote procedure calls, such as Birrell and Nelson's, explains why a caller can lose the reply while remote work continues. Access mediation explains why execution still requires a runtime policy decision. Those boundaries give each outcome its own evidence: token scores for plausibility, terminal metadata for completion, tool observations for execution, and tests for repair acceptance. In the reference comparison the whole-file rewrite applies cleanly nearly every time but misses the deadline at 39.6 seconds. The localized diff finishes in 2.3 seconds and yields an accepted repair in 57 percent of trials. The deadline selects the eligible format, and verification determines which individual repairs can be accepted.

A language model assigns conditional probabilities to continuations; sampling from a truncated set can produce a plausible `read_file` request without reading anything. The runtime must receive a complete candidate, validate it against its current policy and dispatch it before a tool observation can establish what happened. **Use the record at the boundary** *(why it matters: Completion metadata, dispatch and tool observations, usage records, and acceptance tests answer different operational questions.)*

Suppose an inspection response stream closes before its terminal envelope arrives, and the runtime trace records no `read_file` dispatch. The runtime keeps the proposal out of execution. Its dispatch record settles the local read decision; it does not establish how much inference work occurred remotely. The runtime uses the request ID to reconcile completion and usage with the service, while retaining any separate validation results for a later candidate.

A delivered response can still contain an unusable proposal or a repair that fails tests. Treating transport success as task success can cause the runtime to accept unverified code. Check terminal status, dispatch and tool results, usage, and behavioral tests separately. A caller timeout leaves remote execution and billing uncertain, so reconcile the request before deciding whether and how to retry.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Combined-window admission bound | Serialized input tokens + reserved output tokens ≤ combined window tokens; separate service caps also apply | Determine whether a request fits while preserving its configured reply allowance. |
| Softmax odds for two eligible tokens | exp((logit A − logit B) / T), for temperature T > 0 | Compare their relative probability at a fixed logit gap and temperature. |
| Remaining decode-floor work | Remaining decode steps × time per step; 4,000 × 21.1 ms = 84.4 s | Estimate the maximum allowance-based work a prompt cancellation could avoid under the stated per-step assumption. |
| Defective share among passes | p(1 − s) / [p(1 − s) + (1 − p)c], for defect prevalence p, sensitivity s, and clean-pass rate c | Estimate residual risk for the named defect in the population entering the check. |
| Reference decode-to-prefill time floor | 21.1 ms per output token / 0.071 ms per prompt token ≈ 295, for the stated batch-1 hardware and model assumptions | Weight output and prompt token counts separately in a first-order accelerator-time estimate. |
| Cumulative submitted input over K calls | KB + A × K(K − 1)/2 tokens, for a B-token base and A tokens appended between calls | Estimate repeated prompt traffic in an append-only trajectory. |
| First-turn time shares | output 2.4% of tokens, 88% of modeled time | A short reply can dominate the call; weight prompt and output tokens separately. |
| Support-turn prefix reuse | 0.58 s prefill floor drops to 0.15 s with 6,144 cached tokens | TTFT binds interactive turns; a shared stable prefix removes most fresh prefill. |
| Fresh prefill with reuse | $S_0 + (H-1)\Delta$; 51,500 vs 892,500 tokens at 30 turns | 17.3-fold fresh-prefill reduction; the invoice depends on billed rates, not just work. |
| Accepted repairs per initiated trial | 0.95 × 0.60 = 0.57, assuming all initiated diff trials are syntactically valid | Multiply the application rate by the test-pass rate conditional on application; include failed and late trials in the initiated denominator. |

## Glossary

- **Foundation model**: A broadly trained model that supplies conditional token scores and can serve many downstream applications.
- **Proposal**: A model-generated candidate action or edit awaiting runtime validation and any required authorization.
- **Tool observation**: The recorded outcome of a tool request, including any returned data, failure, denial, or truncation.
- **Tokenizer**: The model-specific encoding that maps serialized input into discrete vocabulary identifiers.
- **Output headroom**: Context capacity reserved for generation before the input prompt is admitted.
- **Autoregressive decoding**: Generation that chooses each next token conditioned on the input and the tokens already emitted.
- **Temperature**: A sampling setting that rescales logits before softmax and changes how concentrated the next-token probabilities are.
- **Invocation contract**: The bounded request and normalized response records for one model call.
- **Normalized status envelope**: A runtime record that keeps terminal status, returned payload, and provider metadata together.
- **Residual defect rate**: The probability that a candidate has a specified defect given that it passed a specified check.
- **Viable prefix**: A partial output that can still be extended to a complete string accepted by the grammar.
- **Prefill**: Inference work that processes known prompt positions and prepares the state used for generation.
- **Decode interval**: The phase in which the inference service generates output tokens sequentially for a request.
- **Prefix reuse**: Serving an incoming prompt using retained inference state for its identical initial token sequence.
- **Matched-budget trial**: An interface trial that holds starting conditions, limits, retry rules, and acceptance checks fixed across the compared treatments.
- **Accepted repair**: A repair that meets the trial's timing, application, and verification requirements.

## → Ben's world

- The chapter's output-versus-input asymmetry is measurable on this machine. **The local bench shows the same direction at smaller magnitude** *(why it matters: Measured on an Apple M5 Max with ollama: qwen3 8b generates at 82.8 tokens per second against 2,226 prompt tokens per second, a 27-fold gap; qwen3 14b shows 46 against 1,164, a 25-fold gap; even gemma3 4b shows 132 against 1,001. The book's 295-to-1 floor is a 70-billion-parameter batch-1 H100 case; smaller models and different bandwidth use narrow but never close the gap.)* Output length is the latency lever on local runners too.
- The benchmark harness in `lib/lab/llm-benchmark/` is the post-generation-validation design in production: runners set `max_tokens` (the output allowance) and parse replies with code, so a malformed response costs a full generation before validation rejects it. Grammar-constrained decoding, where the serving engine supports it, would move that first check inside generation.
- Harness budgets are the admission inequality in disguise: a task prompt plus the 4,096-token output cap must fit the model's window, and a task that appends long observation logs to history walks the quadratic resend curve the resend section prices.
- Route tool proposals through normalized status, argument validation, and workspace authorization before execution; the harness's structural fallback traps (empty responses scoring as valid) are what the quarantining rule prevents.
- Estimate residual risk at the gate that accepts a patch using independently labeled defects in the candidate population that reaches it, and re-estimate when the task mix changes.

## Open questions

- At a deadline that admits the rewrite, what fraction of initiated trials for each interface completes in time, applies, and passes the same behavioral checks?
- How does the accepted-repair rate of the localized diff change as its target becomes harder to locate across repository snapshots?
- How much deadline and billing exposure remains after caller cancellation at different service loads?
- For candidates that reach the connection-pool concurrency test, which independently labeled lock defects escape, and what residual defect rate follows?
- Across the deployed workload, how often does a reusable prefix stay resident, and how much fresh prefill and billed input does reuse save?


---

## Key equations

**Eq 1 · Admission with output headroom**

$$
S \le C - K
$$

*A request is admitted only when its fully serialized input $S$, counted with the target model's own tokenizer over the exact wire format, leaves room for the reserved output allowance $K$ inside the shared context window $C$. In the reference scenario: 8,192 window less 1,024 reserve gives a 7,168 input ceiling; a 6,000-token request leaves 1,168 of headroom, and a 2,048-token image charge pushes total demand 880 past the window.*

**Eq 2 · Autoregressive factorization**

$$
P(x_1,\dots,x_K)=\prod_{t=1}^{K} P\bigl(x_t \mid x_{<t}\bigr)
$$

*The probability of a reply factors into a product of next-token conditionals. Each emitted token joins the conditioning context of every later step, so one early divergence in a file path reshapes the distribution of the whole remainder; sampling settings reshape which candidates appear and never which candidate is correct.*

**Eq 3 · Call latency decomposition**

$$
T_{\mathrm{call}} = T_{\mathrm{prep}} + T_{\mathrm{queue}} + T_{\mathrm{pre}} + T_{\mathrm{dec}} + T_{\mathrm{post}}
$$

*Five non-overlapping phases, measured with timestamps rather than inferred from token counts. The first generated token must not be double-counted: prefill produces its logits, so decode covers only the remaining output tokens. At the reference floors the support turn binds in queueing plus prefill (TTFT), while the repair call binds in decode.*

**Eq 4 · Output-input time ratio**

$$
t_{\mathrm{dec}} \approx 295\; t_{\mathrm{pre}}
$$

*At the book's registry floors for a 70-billion-parameter model in 8-bit weights on an H100 at batch 1, one output token costs about as much time as 295 prompt tokens: decode is weight-bandwidth bound and serial, prefill parallel and arithmetic bound. On the first-turn repair call the 2.4 percent of tokens that are output consume 88 percent of the time. Batching, weight size, and attention work move the ratio; queueing belongs to neither floor.*

**Eq 5 · Append-only resend**

$$
\begin{gathered}\sum_{t=1}^{H}\bigl(S_0+(t-1)\Delta\bigr)\\=H\,S_0+\frac{\Delta\,H(H-1)}{2}\end{gathered}
$$

*An append-only transcript resubmits its history on every call, so cumulative submitted input carries a quadratic term in the turn count. The canonical harness (8,000 base, 1,500 appended per turn, 30 turns) submits 892,500 input tokens; doubling the horizon multiplies that by 3.5.*

**Eq 6 · Fresh prefill with prefix reuse**

$$
S_{\mathrm{fresh}} = S_0 + (H-1)\,\Delta
$$

*When the cached prefix must match token for token and stays resident, only the newly appended suffix needs fresh prefill: linear in the turn count instead of quadratic. The same 30-turn harness computes fresh prefill of 51,500 tokens against 892,500 submitted, a 17.3-fold reduction; doubling the horizon now multiplies fresh prefill by only 1.87. Transmitted bytes, computed prefill, and billed dollars remain separate accounts.*

**Eq 7 · Residual defects after a fallible check**

$$
P(\mathrm{defect} \mid \mathrm{pass}) = \frac{p(1-s)}{p(1-s) + (1-p)\,c}
$$

*Bayes' rule for the defective share hiding inside passing verdicts, with prevalence $p$, catch rate $s$, and clean-pass rate $c$. In the scenario 18 percent of candidates are defective, the check passes 65 percent of defective patches and 85 percent of valid ones: 117 defective passes hide among 814 per thousand candidates, a 14.4 percent residual. Halving the false-accept rate cuts the residual to 7.7 percent. The miss rate divides by all defective candidates; the residual risk divides by all passing ones, and both move when prevalence changes.*

**Eq 8 · Staged acceptance yield**

$$
p_{\mathrm{accept}} = p_{\mathrm{apply}} \times p_{\mathrm{tests} \mid \mathrm{apply}}
$$

*The fraction of initiated trials yielding an accepted repair is a product of conditional stage rates, no independence assumption needed. In the interface scenario: 95 percent of valid diffs resolve to an applicable edit and 60 percent of those pass the required tests, so 57 percent of initiated trials are accepted. Trials that miss the deadline or fail syntax never enter the chain at all.*

## From the book

- [The Model Call Surface](https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html) — Book rendering of the three-component boundary: foundation model, inference service, and agent runtime, with the proposal path and the observation path drawn as separate lanes. Our sketch follows one read_file proposal through the same lanes and marks exactly where authority begins.
- [One Keyword, Two Token Sequences](https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html) — Book rendering of the cl100k tokenization of a Python line, unindented (5 tokens) against four-space indented (6 tokens), with the compiler lexer's tokens above for contrast. We use the same fact in prose; the book's character-grid drawing is the reference worth opening.
- [Reject, Then Cancel](https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html) — Book rendering of a streamed reply interrupted mid-generation: the runtime rejects after observing the opening tokens, then requests cancellation, while the remote server may already have decoded further. Our treatment prices the same gap with the cancellation scenario numbers.
- [Grammar-Constrained Decoding](https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html) — Book rendering of the parser automaton that masks impermissible tokens at each generation step: states for object keys, string values, and structural punctuation, with only continuations that can still reach an accepting state left unmasked.
- [First-Token Accounting](https://mlsysbook.ai/vol3/02_foundation_model/02_foundation_model.html) — Book rendering of the boundary between server prefill and client time-to-first-token: prefill supplies the first token's logits, the remaining output tokens need the sequential decode passes, and buffered chunk arrivals do not identify individual service steps.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

1. A runtime advertises read_file(path: string). The model proposes a string path that resolves outside the workspace grant. Which action should the runtime take?
   - A. Read the file and record its contents as the observation for that proposal.
   - B. Deny the read and record the denial as the observation for that proposal.
   - C. Accept the schema match and ask the inference service to authorize the read.
   - D. Rewrite the path to a nearby workspace file and record that file’s contents.

2. A service has a combined window of 12,000 tokens and no separate input cap. A fully serialized request uses 10,500 tokens, and the runtime reserves 2,000 output tokens. The expected reply may need the full reservation. Explain whether the request can be admitted and what the runtime should change.

3. A runtime must investigate why it dispatched a path yesterday. It retained the serialized request, model revision, sampling settings, original response and file observation. Today a greedy call to the same model alias returns a different path. Which action best tests yesterday's dispatch decision?
   - A. Regenerate the response and use today's file observation in the dispatch logic.
   - B. Lower the sampling temperature and use the new response in the dispatch logic.
   - C. Replay the recorded response and file observation through the dispatch logic.
   - D. Select the highest-probability path and use it in the dispatch logic.

4. A client receives a structurally invalid stream fragment for request R at 8.0 seconds and sends cancellation immediately. Its deadline is 10.0 seconds. At 10.0 seconds no cancellation acknowledgment or final usage has arrived. Explain what the client can conclude about dispatch, remote decoding and billing, and what it should do next.

5. A gate receives 1,000 independently labeled patches. Of these, 100 have a named defect. The gate passes 20 defective patches and 720 clean patches. Which decision correctly uses these observations?
   - A. Treat 20% of passing patches as defective and investigate whether that residual risk is acceptable.
   - B. Treat about 2.7% of all incoming patches as defective and investigate whether that prevalence is acceptable.
   - C. Treat 80% of passing patches as defective and investigate whether that residual risk is acceptable.
   - D. Treat about 2.7% of passing patches as defective and investigate whether that residual risk is acceptable.

6. A decoder uses a grammar for general JSON but not the tool’s schema. It completes {"path":7}, reports completion, and the tool requires path to be a string. Explain what the grammar established and what the runtime should do next.

7. Two repair calls run under the same batch-1, weight-dominated service conditions. Call A spends 0.2 seconds in queue, 0.4 seconds in prefill and 5 seconds in decode. Call B spends 4 seconds in queue, 0.4 seconds in prefill and 0.5 seconds in decode. Which intervention should the operator investigate first for call B?
   - A. Investigate admission capacity or queueing for call B.
   - B. Investigate shortening the generated reply for call B.
   - C. Investigate reducing fresh prompt prefill for call B.
   - D. Investigate increasing the reply token limit for call B.

8. A repair agent makes 10 calls. Its first prompt has 2,000 tokens, and each later prompt appends 500 tokens to the previous one. Assume every prior prefix matches and remains cached, and each appended suffix needs fresh prefill. How many input tokens are submitted in total and how many require fresh prefill? Should the operator budget fresh prefill as though all submitted tokens were recomputed?

9. A runtime compares two repair interfaces under a hard 20-second deadline. Interface A returns in 4 seconds and yields an accepted repair in 60% of initiated trials. Interface B returns in 18 seconds and applies cleanly in 99% of trials, but its accepted-repair rate has not been measured. An engineer selects B solely because it applies more often. Explain what the evidence supports and what measurement would settle the choice.

10. A repair service returns a complete response containing valid JSON for an edit. The runtime applies the edit, but the required test suite has not run. What should the runtime do next?
    - A. Accept the repair because the edit applied cleanly.
    - B. Run the required tests before accepting the repair.
    - C. Accept the repair because the JSON was valid.
    - D. Retry generation because the tests have not run.

## Answer key

1. B. The string argument satisfies the advertised shape, but that shape does not authorize its resolved destination. Asking the inference service to authorize the read fails because the runtime owns the workspace permission decision.

2. It cannot be admitted: 10,500 + 2,000 = 12,500 tokens, exceeding the window by 500. The input ceiling with the reservation is 12,000 − 2,000 = 10,000 tokens. Remove at least 500 tokens of input while preserving the reply reservation, then recount the complete serialized request. Lowering the reservation could make it fit but would risk clipping the expected reply.

3. C. Replaying the recorded response and observation holds the evidence for yesterday's decision fixed. A new greedy call can differ because the serving path or scores differ, so regenerating it tests a new invocation rather than the original dispatch.

4. The client can reject the irrecoverably invalid payload and must not dispatch it. Sending cancellation does not prove remote decoding stopped at 8.0 seconds, and the absence of acknowledgment or final usage at 10.0 seconds leaves the remote outcome and charge unresolved. It should retain the rejection and cancellation timestamps under request R, track any later termination acknowledgment and reconcile the final reported usage.

5. D. There are 740 passes, so the defective share among them is 20 / 740 ≈ 2.7%. The strongest competing choice uses 20 / 100 = 20%, which is the miss rate among defective inputs, not the defective share among passes.

6. The completed output is valid JSON under the enforced grammar, but that grammar did not require a string-valued path. The runtime should validate the object against the tool schema and reject this proposal before attempting path resolution or a read. A valid string would still require separate authorization and filesystem checks.

7. A. Queueing accounts for 4 of call B's 4.9 measured seconds, so admission is the largest observed opportunity. Shortening the reply addresses only its 0.5-second decode phase.

8. Submitted input is 10 × 2,000 + 500 × 10 × 9 / 2 = 42,500 tokens. Fresh prefill is 2,000 + 9 × 500 = 6,500 tokens. Under the stated perfect-reuse assumptions, budget 6,500 fresh-prefill tokens rather than recomputing all 42,500; monitor actual cache usage for misses.

9. Both interfaces meet the stated deadline. B's clean-application rate does not establish how often its resulting code passes verification, so it cannot establish that B yields more accepted repairs. Run matched trials from the same snapshot with the same acceptance checks and policies, count every initiated trial, and compare B's accepted-repair rate with A's 60%. Select the higher-yield eligible interface under those conditions.

10. B. Clean application establishes that the edit could be applied, but it does not establish that the changed code satisfies the repair checks. The runtime should test the applied result before accepting it.

## Audio overview

[Listen to the Marcus & Iris read-along (~10 min)](https://benebsworth.com/study-audio/vol3/02-foundation-model.m4a) — a generated podcast walking this packet's argument.
