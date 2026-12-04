# hosts: Marcus | Iris

A: Today, KV cache management, chapter five of the agentic systems volume. The repair agent's request pauses for a forty-five-second integration test, and ten point seven gigabytes of attention state sits pinned in accelerator memory, generating nothing. What should the serving engine do with it?

B: That question only makes sense once you realize attention state is a physical resource claim. Every token of context costs real memory, real bandwidth, real capacity decisions. The chapter prices all of it.

A: Start with the footprint. Why ten point seven gigabytes for one request?

B: Keys and values, stored at every layer, for every KV head, in serving precision. For Llama 3 70B in fp16 that is two times eighty layers times eight KV heads times one twenty-eight dimensions times two bytes: three hundred twenty-seven thousand, six hundred eighty bytes per token.

::eq[kv-footprint]

A: A third of a megabyte per token. So a thirty-two thousand token request pins ten point seven gigabytes before generating anything.

B: And the attention design decides the constant. Grouped-query attention shares KV heads across query heads. Multi-latent attention compresses further: the same session costs sixty-seven times more under multi-head attention than under MLA.

A: Now put that on a real node. Eight eighty-gigabyte accelerators, six hundred forty gigabytes of HBM.

B: Subtract a hundred forty-one gigabytes of weights and a twenty-gigabyte runtime reserve: five hundred twenty-six gigabytes is the actual KV pool. That budget admits a hundred ninety-five concurrent eight-thousand-token contexts, forty-eight at thirty-two thousand, or twelve at a hundred thirty-one thousand.

::eq[kv-pool]

A: The context-length decision is a concurrency decision. Marketing says the model supports a million tokens; the node says twelve agents at a time.

B: Exactly. And that is before allocation waste. Naively you reserve each request's full cap contiguously. At a thirty-two thousand cap with a two thousand mean final length, ninety-four percent of every reservation is stranded.

A: Which is where paging comes in, borrowed straight from virtual memory.

B: Fixed-size blocks, a per-sequence block table, memory claimed as tokens actually arrive. The capacity multiplier is roughly the cap over the mean final length: sixteen times in the reference population, seven hundred eighty resident snapshots where reservation fit forty-eight.

::eq[paged-gain]

A: And block size is its own trade: sixteen-token blocks waste zero point four percent on tail slots, sixty-four-token blocks waste one point six percent but amortize bookkeeping.

B: Paging also enables the next win. Forked candidates, say four parallel patch hypotheses, share their prefix blocks by reference count. Copy-on-write only when a branch writes into a shared partial block.

A: The sharing payoff depends entirely on the workload though. This is the comparison I found most useful.

B: The support agent shares seventy-five percent of its context, system prompt and tool catalog: four times the capacity, seven hundred eighty residents versus a hundred ninety-five. The repair agent shares under nineteen percent: one point two five times. But give repair full block-level sharing across forks and it reaches seventy percent shared, three point three seven times the capacity.

::fig[support-and-repair-sharing]

A: Sharing economics are workload economics. Then across requests, the radix prefix cache: a content-keyed tree finding the longest common prefix.

B: With the critical caveat: reusable is not applicable. A cached prefix must be compatible, same model, same configuration; available, not evicted; and permitted, the tenant or policy must allow sharing it. A hit on all three is money. A hit on two is a bug or a leak.

A: Whatever the cache misses must be prefilled, and prefill is a scheduling problem. A four-thousand-token monolithic prefill blocks thirty-two decode streams for a hundred sixty-seven milliseconds.

B: Chunked at five hundred twelve tokens per iteration, each mixed iteration is twenty-one milliseconds and decodes interleave. The prefill itself finishes slightly later but the decode gap improves seven point eight times. You sacrifice a little prefill latency to protect everyone's token-to-token latency.

::fig[prefill-decode-opportunities]

A: Now the pause itself. Forty-five seconds of integration test. Three options.

B: Retain: pin the ten point seven gigabytes idle. That is four hundred eighty-three gigabyte-seconds of residency tax. Drop: recompute the prefix on return, one point three seconds of accelerator time. Offload: copy to host memory, twenty-one milliseconds each way over the link.

A: Sixty-two to one against recompute. The offload wins almost always.

B: Almost. The ratios compare restoration service only. Recompute still wins in one corner: when the link is congested or host memory is unavailable. And retain wins when the wait is short and the pool has slack. But the default answer for a long wait is offload, and it is not close.

::eq[recompute-over-reload]

A: The burst problem though: thirty-two requests return at once.

B: Three hundred forty-three gigabytes to copy back. Even over the full link that is two-thirds of a second, thirty-two times the single-request reload. The pause policy must be a burst policy: stagger resume deadlines, prefetch during the wait, cap concurrent pauses.

::fig[r18-reload-burst]

A: Last piece: capacity planning. Little's law.

B: Sustainable turn rate equals resident count over residence time. Residence includes the waits, not just the compute. The reference agent workloads run a residency factor of ten or eleven: fifty seconds resident for five seconds of generation. A node fitting sixty resident repair trajectories sustains one point two turns per second, not the twelve that generation time alone suggests.

::eq[littles-law-residency]

A: Which is why the residency tax is priced in gigabyte-seconds, not gigabytes.

B: Right. Memory held is memory times time. Offloading r18 removes most of that idle cost and shifts it onto the link, which is exactly the resource that is cheap during the wait.

A: Pull the chapter together. What does the serving engine own?

B: Four decisions. How to size state from model geometry, the footprint. How to allocate it, paging and sharing. How to reuse it, the radix cache with its three tests. And what to do when generation pauses, the offload decision priced against recompute and retention. Capacity planning converts all of it into the turn rate the service can actually sustain.

A: And the unifying mistake?

B: Treating attention state as free because it is invisible. It is the largest memory consumer in agentic serving, it decides concurrency, it decides what pauses cost, and its bytes are as real as the weights.

::fig[context-length-resident-fit]

A: Next chapter: long-term memory, what happens when state must survive not just a tool wait but the whole session boundary. Thanks for listening.
