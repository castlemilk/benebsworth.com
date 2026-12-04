---
title: "KV Cache Management — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html"
canonical_url: "https://benebsworth.com/study/vol3/05-kv-cache/"
---

# KV Cache Management: Study Packet

A repair agent's 32,768-token request pauses for a 45-second integration test, pinning 10.7 gigabytes of attention state that generates nothing. Keeping it resident taxes every other request on the node; dropping it costs a 1.3-second recompute; copying it to host memory costs 21 milliseconds each way. Which paused-state policy should the serving engine run, and what decides the answer for a shorter wait or a busier node?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/05_kv_cache/05_kv_cache.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When r18's paused KV blocks can be reclaimed and the host link can restore them within the resume deadline, offload them for the 45-second integration test. Keeping the full state occupies about 10.7 GB of accelerator memory throughout the wait. Offloading and reloading each take about 21 ms at the reference link's peak bandwidth or 84 ms at a quarter of peak bandwidth, while rebuilding the state costs about 1.3 seconds in the reference calculation. A short wait favors retention when release would save little memory time. On a busy node, the decision depends on which resource is scarce. HBM pressure raises the value of release, transfer congestion raises reload latency, and prefill congestion raises recompute latency. The serving engine can make that decision from physical block ownership, expected time until return, and the service available on each restoration path.

## Guided notes

### Context length sets the resident footprint

The r18 request enters the serving engine as 32,768 serialized tokens. For every processed token, the engine keeps key and value vectors at every attention layer so later queries can attend to that history without projecting the earlier tokens again. With uniform layer geometry, the bytes per token are 2 × layers × KV heads per layer × head dimension × bytes per element. The leading factor counts keys and values. Grouped-query attention lets multiple query heads share a KV head, so the number of KV heads sets the stored width. Caching saves projection work while each decode step still attends over the applicable history.

**Eq 1 · KV footprint per token**
$$
\begin{aligned} B_{\mathrm{kv}} &= 2 \times L \times H_{\mathrm{kv}} \times d \times b \\ &= 2 \times 80 \times 8 \times 128 \times 2 = 327{,}680\ \mathrm{B} \end{aligned}
$$


The reference Llama 3 70B configuration uses 327,680 bytes per token, giving r18 about 10.737 GB of tensor payload. At the stated 526 GB KV budget, the modeled node fits 195 unshared 8,192-token contexts or 12 unshared 131,072-token contexts. These are resident-fit limits for equal-length contexts under balanced sharding. Unit conventions matter when reconstructing the pool. Eight devices at 80 GiB each provide about 687.2 decimal GB, which leaves about 526.2 GB after subtracting 141 GB of weights and a 20 GB reserve. Reading the device capacities as 80 decimal GB each yields 479 GB instead. The chapter's fit calculations use the stated 526 GB budget.

At a decode step, the current query reads the applicable earlier keys to calculate attention weights, then uses those weights to combine the corresponding values. The forward pass also produces the new token’s keys and values; once stored, they extend the history available to later steps. The model’s weights stay fixed while this per-request state grows.

Count **stored KV heads** *(why it matters: Query heads that share a KV head do not each require another stored copy of its keys and values.)* when sizing the cache. That sharing is part of the model’s geometry, not a head count the allocator can reduce on demand.

Weights and the runtime reserve take space before the dynamic cache pool is available. **Use consistent byte units** *(why it matters: Subtracting decimal GB from a capacity expressed as GiB without conversion changes the apparent cache budget.)* Aggregate free memory is also insufficient as a fit test when shards or reserves are uneven: each device must fit its own weights, reserve and assigned cache shard.

For r18, 32,768 × 327,680 gives 10,737,418,240 bytes, or about 10.737 decimal GB of payload. At the same bytes per token, an 8,192-token context needs about 2.684 GB; a 131,072-token context needs about 42.950 GB. Dividing the illustrative 526 GB pool by each payload and rounding down yields the two bar labels: 195 and 12 residents.

**Eq 2 · The KV memory pool**
$$
\begin{aligned} M_{\mathrm{pool}} &= M_{\mathrm{HBM}} - M_{\mathrm{weights}} - M_{\mathrm{reserve}} \\ &= 640 - 141 - 20 \approx 526\ \mathrm{GB} \end{aligned}
$$


**Context length is a concurrency decision**

| context length (tokens) | resident requests (scenario) |
|---|---|
| 8192 | 195 |
| 32768 | 48 |
| 131072 | 12 |

*Concurrent resident requests the reference node's 526GB KV pool admits at each context length (book scenario arithmetic on Llama-3-70B geometry, fp16). Doubling context length halves the fleet: 195 requests at 8,192 tokens, 48 at 32,768, 12 at 131,072. The product decision about how much context an agent may carry is simultaneously the capacity decision about how many agents the node serves.*

Those counts use the entire pool for unshared payload at the stated lengths. Before admission, budget for expected output tokens as well as block rounding and metadata. Apply the resulting allocation to each device’s available share; the first device to run out constrains the node.

![The same KV pool fits fewer long contexts](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/context-length-resident-fit.svg)

*Modeled unshared residents on the reference node with a 526 GB KV pool and 327,680 bytes per token. An r18 context sits between these two lengths at 32,768 tokens and about 10.7 GB.*
**Resident fit is a memory bound** *(why it matters: The calculated count says how many stated payloads fit, not how many requests the node can serve at a target latency.)* If an operator treats concurrency as fixed once weights fit, a shift toward longer histories can exhaust the cache while the same weights remain loaded. Check retained tokens, allocated cache bytes and free space per device as the workload changes. Reduce admission or reserve more capacity for growth when the limiting device approaches its budget.

Even with a sound byte budget, allocation policy decides how much of it remains usable as contexts grow.

### Paging lets the repair context grow in place

Static reservation gives every request enough contiguous space to reach its token cap. With a cap of 32,768 and a mixed population whose mean final length is 2,048 tokens, 93.75% of those reserved token slots are unused even at the mean final length. The empty slots belong to allocations, so this is internal fragmentation. Growing contiguous buffers on demand avoids reserving the full cap, but a large allocation can still fail when available space is split across smaller free extents. That is external fragmentation.

A paged engine grows a sequence by appending physical block IDs to its block table. The attention kernel divides a token position by the block size to find the logical block index. The remainder gives the slot within the physical block named by that entry. For KV allocations made from the same fixed-size block pool, any free block can extend the sequence. The last block can still contain empty slots. The chapter's reference comparison gives 780 resident snapshots with paging versus 48 full-cap reservations, a 16.25× gain for that modeled population. Its block-size comparison puts tail waste at 0.39% with 16-token blocks and 1.55% with 64-token blocks. These figures describe that comparison. Actual tail waste follows the workload's length remainders and the fraction's denominator.

**Eq 3 · The paging capacity multiplier**
$$
\frac{N_{\mathrm{paged}}}{N_{\mathrm{reserved}}} \approx \frac{L_{\mathrm{cap}}}{\bar{L}_{\mathrm{final}}} = \frac{32{,}768}{2{,}048} = 16
$$


When the test log adds tokens to r18, the engine evaluates them and stores their KV entries in slots addressed through r18’s table. For each position, division by the block size selects a **logical block index, physical block ID and slot** *(why it matters: The table translates sequence order into a physical location, so adjacent logical blocks need not be adjacent in memory.)* The table entry supplies the physical ID; the division remainder supplies the slot. If the last block fills, the next append takes a free block and adds its ID to the table. Existing blocks do not move.

**Capacity inside an allocation differs from free extents** *(why it matters: Empty reserved slots cannot serve another request, while separated free extents fail only when an allocation needs a larger contiguous region.)* Fixed-size KV blocks avoid that external fragmentation within their pool, but a partly filled last block still occupies a whole block.

For length L and block size B, empty tail slots are ceil(L ÷ B) × B − L. To measure a population’s tail-waste fraction, sum its empty slots and divide by the sum of its allocated slots. Smaller blocks can reduce tail waste and make sharing finer grained, but require more table entries and indexing. **Compare the same population and kernel cost** *(why it matters: A capacity gain is incomplete evidence if the chosen block size also changes attention time.)* Measure both allocated bytes and attention-kernel time before selecting a size.

In the illustrative four-token-block example, a ten-token prefix has table [6, 2, 9]. Positions 0–3 map to physical block 6, positions 4–7 to block 2, and positions 8–11 to block 9. The last two slots are empty. Position 9 divided by 4 gives logical index 2 and remainder 1, so its entry is in block 9, slot 1.

Appending positions 10 and 11 fills that block. Position 12 has logical index 3 and offset 0, so the engine allocates a free physical block and appends its ID to the table. For the original ten-token prefix, ceil(10 ÷ 4) × 4 − 10 = 2 empty slots out of 12 allocated, or one sixth of the allocation.

![A block table maps token order onto physical space](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/logical-to-physical-kv-blocks.svg)

*The ten-token prefix uses physical blocks 6, 2 and 9. Positions 10 and 11 fill block 9. Position 12 needs another block, shown here with illustrative ID 4. A dotted cell is an allocated slot still available for a token.*
A report of free blocks does not mean every allocated slot holds useful state. If paging is assumed to remove all waste, an operator may admit too many sequences or choose a block size without measuring its effect. Inspect allocated blocks and live token slots across the actual length distribution, then compare that waste with kernel time and table overhead for candidate sizes.

The reference snapshot comparison uses the same modeled population for paging and full-cap reservation; it is not a guaranteed live-service multiplier. Paging also makes block-level sharing possible, but the capacity saved by a fork depends on which blocks remain shared and which must become private.

### Branch capacity depends on how much state stays shared

When the repair agent forks several candidate patches from the same history, their block tables can reference the same initialized prefix blocks. Each branch gets private blocks for its continuation. If a branch needs to write into a partly filled block that another branch references, the allocator copies that block before the write. Reference counts keep shared blocks alive until the last owner releases them. In the idealized full-block case with n equal branches, a shared prefix of S bytes, and a private continuation of U bytes per branch, physical storage is S + nU, compared with n(S + U) for private copies.

The support-agent case shares 75% of its context and has a modeled 4× capacity gain. The repair-agent case with 18.75% shared has a reported gain of about 1.25×. A separate repair block-sharing comparison reports 70.6% shared and fits 138 residents versus 41, a 3.37× gain. The fit counts directly establish that last ratio. The shared fraction explains the direction of the effect, while the finite cost of common blocks, private lengths, and allocation granularity determine achievable fit.


**Prefix sharing pays in proportion to what is actually shared**

| workload | without sharing (scenario) | with sharing (scenario) |
|---|---|---|
| support | 195 | 780 |
| repair-shared-prefix | 48 | 60 |
| repair-block-sharing | 41 | 138 |

*Resident fit with and without block sharing for the book's two reference workloads (scenario arithmetic). The support agent shares 75 percent of its 8,192-token prefix — system prompt and tool catalog — and gains 4x capacity (780 versus 195). The repair agent shares only 18.75 percent of its 32,768-token context and gains 1.25x (60 versus 48); with full block-level sharing across forked candidates its shared fraction reaches 70.6 percent and the gain reaches 3.37x (138 versus 41). Sharing economics are workload economics.*

At the fork, each candidate receives a block table, while the initialized KV payload remains in the existing physical blocks. The allocator increments their reference counts; it does not copy their tensors. A **shared logical prefix** *(why it matters: Identical history saves physical memory only where the branches actually reference the same blocks.)* can therefore be longer than the region backed by shared allocations.

For a full tail block, the next append starts a new private block. For a partly filled tail, occupancy and ownership decide the operation: a single owner can append in place, but a shared tail needs a **copy-on-write boundary** *(why it matters: Copying the initialized entries before a private append prevents one branch from changing another branch's history.)* The writing branch redirects its table entry to the copy; other branches keep their original reference. When a branch finishes, it drops its references. A physical block becomes free only after its last owner releases it and no in-flight use still needs it.

For n branches with common prefix S and private continuation U, the ideal storage ratio is n(S + U)/(S + nU). As n grows, it approaches (S + U)/U. Partial-tail copies and block rounding add physical storage, so the **finite-fork calculation** *(why it matters: A capacity model's large-cohort bound does not predict the exact saving for a particular number of branches.)* must account for those allocations separately.

For four support branches, the 8,192-token context comprises 6,144 shared and 2,048 private token slots per branch. Separate copies occupy 4 × 8,192 = 32,768 slots; ideal sharing occupies 6,144 + 4 × 2,048 = 14,336. The finite-fork reduction is about 2.29×, while the large-cohort limit is 8,192/2,048 = 4×. The reported resident comparison is 780 versus 195, also 4× under its model; it is a capacity comparison, not the four-branch storage ratio.

The strips express shared and private fractions on a logical-context scale. The separate repair comparison's 138/41 resident fit gives 3.37×; its 70.6% shared fraction implies a large-cohort limit of about 3.4× under the ideal model. The first repair comparison instead reports 60/48, or 1.25×, with 18.75% shared. These are separate workload comparisons.

![Shared and private context in three capacity comparisons](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/support-and-repair-sharing.svg)

*Each strip uses a 0–100% logical-context scale. The support case reports 75% shared and 4× modeled capacity. The first repair case reports 18.75% and about 1.25×. The separate repair block-sharing comparison reports 70.6% shared and fits 138 residents versus 41, a 3.37× gain.*
If accounting charges every fork for a full physical history, the engine may reject useful candidates despite shared blocks remaining resident. Compare block-table references with unique physical block IDs and their reference counts; include copied tails and private continuations in the tally.

When one repair branch pauses, estimate reclaimable bytes from blocks for which releasing that branch removes the last live reference. Shared blocks still needed by other branches do not become free. Use that physical byte count when comparing retention, offload and recomputation. Across later independent requests, reuse requires an additional lookup and compatibility contract.

### A prefix hit must be compatible, available, and permitted

When r18 returns with the integration-test output, the new request can contain the same system prompt, tool definitions, and earlier observations. A radix prefix cache indexes retained KV by exact token content and execution configuration. It compresses single-child token runs into multi-token edges and traverses those edges from the root to find the longest matching prefix. The engine can attach KV only through the usable boundary. An earlier token change invalidates that position and subsequent state for the new request. A model, adapter, or positional-encoding change can make otherwise identical tokens incompatible.

Even compatible blocks have to be present and authorized for this request. The cache manager can retain dormant entries after execution releases its references. Under pressure, leaf-first eviction reclaims eligible descendants without breaking a shared ancestor path, while active references and in-flight use protect blocks. The reference comparison gives 168.6 ms for rebuilding a 4,096-token invariant prefix and 1.27 ms for the suffix hit path. The chapter focus also gives a 32× comparison without specifying its timing denominator. Dividing the two listed timings yields about 133, so these timings should be retained with their individual work boundaries. A paired measurement from request admission to first token, under matched load and with identical request content, would establish the full-path speedup.

The cache index and the KV blocks have different jobs. A lookup compares the incoming tokens along a compressed edge until the edge ends or a token differs. A mismatch stops the common path at that position; the later matching text cannot reuse KV because its causal history has changed. Before binding any payload, the engine checks **content, configuration, availability and permission** *(why it matters: A match is usable only if the tensors were computed compatibly, remain resident and may be shared with this request.)* Configuration includes model weights, adapter, positions and attention mask; multimodal reuse also depends on the underlying inputs and projections.

The matched token count is not necessarily the attached count. If the engine attaches only complete blocks, it must **round to an attachable boundary** *(why it matters: A matching partial tail may still need prefill when the runtime cannot safely attach it.)* Ownership must be acquired before eviction can reclaim the selected blocks.

A completed request can release its active references while the cache retains its indexed path. Under pressure, the manager can evict an eligible dormant leaf and remove its index entry. A shared ancestor remains while another path needs it, and active or in-flight blocks stay protected. Token-weighted hit rate measures prompt tokens actually served from cached KV divided by all prompt tokens in the same window: eviction, denied sharing and boundary rounding can each reduce its numerator.

![A shared radix path leads to separately evictable leaves](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/radix-prefix-and-eviction.svg)

*Illustrative token paths. A new test log follows the common path before diverging. The cache can release an eligible dormant leaf while preserving the live path and its ancestor. The reference timing is 168.6 ms to rebuild the 4,096-token invariant prefix and 1.27 ms for the suffix hit path. The separate 32× comparison has an unspecified timing boundary.*
Suppose blocks hold 16 tokens and the first 4,090 positions match. If configuration, availability and permission all pass, complete-block attachment yields floor(4,090/16) = 255 blocks, covering 4,080 tokens. Prefill starts at position 4,080, including the ten matching tokens in the unattached partial block. If the adapter differs, this cached state is incompatible and the request needs fresh prefill under the new adapter.

In the illustrated tree, the common path holds the system prompt, tools and history; the two leaves are separate continuations. An eligible dormant leaf can be reclaimed while the live leaf and its needed ancestor remain. The cited 168.6 ms rebuild and 1.27 ms suffix-hit timings cover different work. Their ratio is about 133, but a **matched timing boundary** *(why it matters: Only comparable start and end points support an end-to-end latency ratio.)* is needed to establish a request-level speedup.

A matching prompt alone does not establish a usable hit. If an operator attributes every missed reuse opportunity to token changes, they may rewrite prompts when eviction, a denied sharing scope or an incompatible adapter is the actual cause. Record matched and attached token counts alongside miss reasons, eviction events and configuration identifiers; then adjust retention, permissions or request construction according to the observed cause.

A hit also preserves the inputs' historical meaning, not their freshness: a repeated observation may describe an external system that has since changed. Refresh the observation when the task requires current state. Any remaining prefill still competes with active decoding, making its scheduling relevant even when a large prefix was reused.

### Chunked prefill gives active streams more opportunities to decode

A prefix hit leaves r18's new observation to prefill. Running the full uncached suffix in one forward pass can leave an already decoding stream waiting for that pass to finish. Chunking divides prefill across iterations so decode tokens can run alongside slices of new prompt work. Each chunk keeps the original positions and attends to the cached state of earlier chunks, as well as causally allowed positions in its own chunk. The partially built prefix remains resident between iterations.

For standard autoregressive decode, each scheduled stream uses one position in the iteration budget, while each prefill uses as many positions as the scheduler assigns it. The combined positions must fit both the iteration budget and available memory. In the chapter's 4,096-token prefill comparison, the monolithic pass blocks decode for 167.7 ms. The 512-token configuration interleaves prefill with decode steps timed at 5.3 ms and reduces the reported gap ratio by 7.8×. The 5.3 ms step timing and the gap-ratio reduction describe different quantities. To select a production budget, measure inter-token gaps for existing streams alongside time to first token for new prompts at the same offered load.

Consider a query at global position 700 in the second 512-token chunk. Its attention reads compatible per-layer KV for positions 0–511, then the keys and values for positions 512–700 in its own chunk. The causal mask excludes positions after 700. The query keeps position 700; it does not restart at position 188 merely because that is its offset within the chunk. **Continuous positions and causal attention** *(why it matters: Keeping both preserves the prompt’s attention semantics across chunk boundaries.)* The scheduling order changes, but the intended computation does not, apart from possible floating-point differences from batching and kernel choices.

The scheduler spends an iteration’s token-position budget on both kinds of work. With a budget of 544 and 32 streams selected for ordinary autoregressive decode, it can reserve 32 positions for those streams and assign up to 512 to uncached prefill, provided the combination fits available accelerator memory. A smaller available budget or more selected streams leaves fewer positions for the prompt. The scheduler must also keep the **partially built prefix** *(why it matters: Its KV blocks occupy accelerator memory while the request waits for its next chunk.)* and allow space for the newly produced state; a token budget alone is not an admission check.

Later chunks reread earlier KV from HBM, and smaller chunks create more scheduling and kernel-launch work. Thus a budget that improves responsiveness can also stretch prefill completion or reduce throughput.

In the reference comparison, the arriving prompt has 4,096 uncached tokens and 32 streams are decoding. The monolithic prefill takes 162.4 ms; with the 5.27 ms decode step, the reported blocking gap is about 167.7 ms. Dividing the prompt into 512-token slices gives 4,096 ÷ 512 = 8 chunks. Each mixed iteration takes 21.6 ms, and prefill completes in 172.6 ms in total. That is about 10.2 ms longer than the monolithic prefill, while the reported decode gap ratio improves 7.8×.

Read the eight blue slices as the eight pieces of prompt work and the green markers as opportunities to schedule decode. Their spacing is schematic. The approximately 5.3 ms decode-step timing is a **service duration** *(why it matters: An observed inter-token gap also includes time spent waiting for scheduling and other work.)* and is not a measurement of every gap between markers.

![Decode can run between stretches of prefill work](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/prefill-decode-opportunities.svg)

*The horizontal order is schematic. The reference monolithic 4,096-token prefill blocks decode for 167.7 ms. In the 512-token configuration, decode steps are timed at 5.3 ms and the reported gap ratio falls by 7.8×. The markers represent opportunities to run decode, rather than measurements of individual gaps.*
If a later slice reads only its own KV, the request may still produce tokens, but those tokens are conditioned on an incomplete history. Compare its outputs or logits against a monolithic prefill with the same token sequence, positions, mask and model configuration, allowing for normal numerical differences. A systematic mismatch warrants checking the earlier-block mapping and position offsets before tuning the budget.

For performance, replay the same prompt and decode population at the same offered load with several budgets. Compare tail inter-token gaps, time to first token and tokens per second together: a budget that protects existing streams but indefinitely delays new prompts is not a complete solution. The next decision is what to do with the KV blocks retained when a request stops making progress during a tool call.

### Price the bytes r18 can actually release

The serving engine owns the pause decision because it can see references, transfers, and pool pressure. It first counts physical blocks made reclaimable by removing r18's ownership. Blocks still shared with another request or pinned by in-flight work remain resident. For the baseline, assume the 32,768 tokens are fully materialized, the blocks are full and unshared, and no transfer holds a reference. Then the whole 10.737 GB payload is reclaimable. Keeping it during a 45-second wait occupies about 483 GB·s and adds no KV restoration work. Dropping it releases those bytes once safe and incurs about 1.3 seconds of reference recompute to restore the lost history. Moving it to host memory releases HBM after the outbound copy is safe and requires a reload before decode can resume.

At 512 GB/s, 10.737 GB takes about 21 ms per direction. At one quarter of that rate, 128 GB/s, it takes about 84 ms per direction. The 1.3-second rebuild is about 62× the peak-rate reload or 15.5× the quarter-rate reload. These ratios compare restoration service only. 
**Eq 4 · Recompute versus reload**
$$
\frac{t_{\mathrm{recompute}}}{t_{\mathrm{reload}}} = \frac{1{,}300\ \mathrm{ms}}{21\ \mathrm{ms}} \approx 62
$$

Counting the outbound and inbound transfers together gives about 42 ms at peak or 168 ms at quarter rate, before queueing. For this long wait, offload is the preferred policy when releasing HBM is valuable, host space is available, and the expected reload plus queueing fits the resume deadline. Keeping, copying, and exact recomputation preserve the attention computation. Selectively discarding tokens or using lossy KV representations requires separate model-quality validation.

At pause, the engine examines block references rather than multiplying the request’s token count by bytes per token and assuming the result can be freed. **Uniquely reclaimable blocks** *(why it matters: Shared or in-flight blocks continue to occupy HBM until their other references and operations are finished.)* For an offload, it allocates host space and starts the outbound copy while keeping the device source pinned. Only after the copy completes safely and the host copy is committed can it remove the relevant device ownership and reclaim blocks that have no other references. On return, the engine allocates device blocks, reloads the saved state and waits for the transfer to complete before decode reads it.

The accounting has two clocks. Residency is bytes held in HBM multiplied by time; transfer service is bytes divided by effective bandwidth. The outbound copy consumes link capacity even if it finishes entirely during the tool wait. **Effective bandwidth and queueing** *(why it matters: The reload service time, total two-way copy work and elapsed resume delay are different quantities.)* The last includes any wait for the link, destination blocks and other required work. Host capacity and transfer buffers also need room.

Dropping state requires the exact historical inputs and compatible model configuration to reconstruct it. If a shared prefix remains available, the engine may prefill just the missing suffix; it must verify that the prefix will actually be present and compatible on return. **Exact restoration** *(why it matters: Recomputing or copying the same state preserves the intended attention computation, while lossy changes require separate quality validation.)*

For the full unshared baseline, 10.737 GB held for 45 s costs 10.737 × 45 = 483.165 GB·s, reported as about 483 GB·s. At 512 GB/s, one copy takes 10.737 ÷ 512 s, or about 21 ms. At an effective 128 GB/s it takes about 84 ms; two directions consume about 168 ms of link service before queueing. The timeline places the outbound copy at pause and reload at return, with widths schematic. The 1.3 s rebuild is a separate restoration path, not an extra cost added to reload.

For an illustrative partial-release case, suppose only a 2 GB suffix is uniquely reclaimable and a compatible prefix is guaranteed to remain available. At 128 GB/s, copying that suffix takes 2 ÷ 128 s, or about 15.6 ms each way before queueing. Rebuild work must be estimated for the missing suffix with that prefix available; the full-history 1.3 s figure cannot simply be assigned to it. If the prefix may be evicted, the return plan must account for restoring or rebuilding it too.

![The three policies place HBM use and work at different times](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/r18-pause-policy-timeline.svg)

*Schematic positions for r18's 45-second wait and about 10.7 GB of uniquely reclaimable state. Keep occupies about 483 GB·s. Move takes about 21 ms each way at peak or 84 ms each way at quarter utilization. A 1.3-second rebuild takes about 62× the peak reload time or 15.5× the quarter-rate reload time.*
A graph showing a copy request starting is not evidence that HBM has been freed. Check copy completion, block reference counts and free-pool capacity; if the source remains pinned or another request shares it, count only the blocks that actually become reclaimable. Overstating release can lead the scheduler to admit work that does not fit.

For the long baseline wait, offload is attractive when host capacity and the reload deadline permit it. A short wait with slack HBM may favor keeping state, while a congested link or unavailable host space can make recomputation preferable. Measure the return path under load as well as average wait duration: clustered returns can queue reloads and change the policy for the next pause.

### Short pauses and return bursts change the policy

An isolated copy time is a service estimate. A tool that returns before the outbound copy finishes can force the engine to wait for it or to cancel it safely while keeping a valid copy. As the predicted wait shortens, the interval over which HBM is actually released shrinks. Retention becomes attractive when that interval has little admission value and the resume deadline is tight. A delayed offload can handle this uncertainty by keeping state through a brief grace period and moving it if the tool is still running and memory is needed.

A busy node can also face a queue of returning agents. If 32 r18-sized requests return together, the reload burst is roughly 343 GB. A single shared 512 GB/s bottleneck needs about 0.67 seconds to finish that burst even at peak rate. The last completion under serial service is about 32× the isolated 21 ms reload. With equal sharing, each transfer can instead finish near the burst completion time. The service order determines who waits. Choose between move and drop using queue-adjusted reload and recompute predictions, and retain selectively when pause duration is short and HBM permits it. A heavily loaded prefill queue can make dropping costly even when transfers are congested.

For a paused request, count HBM time saved only after the outbound copy completes and the source blocks can be reclaimed, and stop counting when blocks are allocated for restoration. If the tool returns during the copy, **preserve a valid copy** *(why it matters: The engine must finish the handoff or safely cancel it before changing ownership of the source blocks.)* Host DRAM must also have room for the destination while the source remains pinned.

A wait forecast can justify a grace period: retain briefly, then launch offload if the tool is still running and HBM is needed. Expected restoration demand depends on the probability of return, but an outbound copy consumes link service whenever it is launched, including for a request that never returns. Prefetch reverses the trade: it can hide reload latency but occupies HBM before the request needs it.

An **isolated copy rate** *(why it matters: One transfer's effective bandwidth does not establish the aggregate bandwidth available when many copies and inference traffic compete.)* Measure effective bandwidth, queue delay, and tail resume latency under representative concurrent traffic. Predict reload and recompute separately: **two restoration queues** *(why it matters: Congestion on the host link and congestion in prefill can change independently, so one path can be slow while the other remains viable.)*

For the illustrative burst, 32 returns need approximately 343 GB in total. Dividing by a shared peak of 512 GB/s gives about 0.67 seconds for all copies, before other traffic or queueing overhead. A single 10.7 GB reload takes about 21 ms at that peak; the longer bar represents completion of the entire burst, not an individual transfer under every scheduling order.

For the 45-second wait, the scenario places a released request's prefetch return at 44.96 seconds and its on-demand return at 44.98 seconds. Prefetch can prepare priority state before the tool returns, but those blocks occupy HBM earlier. Compare that byte-time cost with the delay from prefetching too late; bound prefetch concurrency if it would crowd out active work. Staggering deadlines or limiting concurrent pauses can also reduce the burst presented to the link.

A deadline based only on the isolated 21 ms copy ignores work already queued on the shared path. It can lead an operator to offload every pause even when a return burst misses its resume targets. Reproduce the burst alongside active inference, inspect link load and reload queue delay, and compare tail resume latency with the deadline. If reloads are late, adjust admission, scheduling or prefetch; consider dropping only after checking the prefill queue and input availability. The next capacity calculation counts the HBM time those choices release, while keeping restoration service as a separate limit.

![A shared link stretches burst completion](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/r18-reload-burst.svg)

*Modeled at a shared 512 GB/s peak, a single r18 reload takes about 21 ms. A burst of 32 copies roughly 343 GB and takes about 670 ms to complete, about 32× the isolated time. The burst bar describes completion of all reloads.*
### Residence time turns resident fit into a turn-rate bound

Start capacity planning with a physical resident-fit bound. Subtract weights and runtime reserves from HBM, budget for prompt and output growth, round to whole blocks, and charge shared blocks once. Then choose the population and its residence boundary. In a stable stream of comparable turns, Little's law gives average resident count = completed turns per second × mean residence time, provided the count, rate, and residence time refer to the same population and boundary. If each turn stays resident through a tool wait, the wait extends residence even though no model work occurs. The chapter's reference agent cases have a residence factor of about 10–11×. An r18-like turn with five seconds of active residency and a 45-second resident wait illustrates the 10× case.

**Eq 5 · Little's law for residency**
$$
\lambda = \frac{N_{\mathrm{resident}}}{t_{\mathrm{residence}}}
$$


For mixed cache sizes or sizes that change within a turn, integrate physical bytes held over the residence interval. With consistent ownership accounting, multiplying mean GB·s per turn by the stable turn rate gives mean resident GB for that population. Retaining r18 through its test contributes about 483 GB·s to that accounting. Releasing it removes most of this idle HBM cost and shifts load to another restoration resource. A resident-fit or memory-time calculation gives a bound. Sustainable rate also depends on accelerator service, host capacity, link queues, and the headroom needed for arrivals and context growth.

Choose the boundary before counting. For accelerator KV residency, a turn enters when its physical blocks are allocated and leaves when they are safely released. For end-to-end lifetime, it enters at request arrival and leaves at completion or cancellation; a tool wait remains inside that boundary even if KV is offloaded. Use the arrival or departure rate and count for the same boundary. **A stable observation window** *(why it matters: Little's law relates averages for a population whose long-run arrivals and departures balance; a growing backlog is not a steady resident population.)*

A slot model works when each turn holds a comparable full allocation. With mixed or growing contexts, **integrate physical bytes over time** *(why it matters: Byte-time charges each turn for its changing footprint and duration, including shared blocks only once under a consistent ownership rule.)* Multiply the population's mean GB·s per completed turn by its turn rate to estimate mean resident GB.

Inspect the pool by ownership: free blocks, blocks pinned by active work or transfers, paused-request blocks, and dormant but reclaimable blocks. **Reclaimable occupancy** *(why it matters: A cached block that can be evicted for admission does not constrain a new request in the same way as a pinned block.)* Pair these counts with ready work, blocked admissions and reload queues. **Memory is one constraint** *(why it matters: A rate that fits the HBM budget can still exceed accelerator, host-memory or transfer capacity.)*

Assume 48 equal full-cap slots and a stable stream of comparable turns. Each turn occupies a slot for five seconds of active residence and a 45-second test. Retaining the slot throughout gives 50 seconds per turn, so the memory-only bound is 48 ÷ 50 = 0.96 turns/s. The longer bar represents that retained interval.

In a first-pass offload model, remove the entire idle interval and count only five seconds of residence. The shorter bar then gives 48 ÷ 5 = 9.6 turns/s, a tenfold change in the memory-only bound. It excludes the time blocks remain pinned during copies and any early allocation for reload. Measure those intervals, accelerator service and transfer queues before treating the result as an operating target.

![The tool wait dominates retained residence](https://benebsworth.com/study/vol3/05-kv-cache/diagrams/r18-residency-factor.svg)

*Illustrative r18-like turns with a 45-second test and an assumed five seconds of active residence. Removing the idle interval gives a 10× first-pass residency reduction, consistent with the chapter's 10–11× reference range. The shorter bar excludes copy residency.*
A fit of 48 residents is a stock, not a promise of 48 completions each second. Using it directly as a rate would understate the HBM needed when turns hold slots through long waits. Check measured residence from allocation to safe release against completed turns over a stable window; if the observed population approaches the fit limit while admissions block, reduce residence or provision more capacity. Also inspect ready-work and reload queues: low free HBM alone may include dormant blocks that can be reclaimed, while a growing reload queue points to a different constraint.

### Diagnose the pressure before changing the cache

A high occupied fraction can represent dormant prefixes that the allocator can reclaim cheaply or live state that blocks further growth. Check eligible bytes and actual admission stalls before reducing context caps or changing eviction. Likewise, a fast prefix hit shows that the engine reused compatible attention computation. The freshness of a test result still depends on the harness running or validating that test against the current revision. When r18 changes revision, refresh the environment evidence and reuse only the earlier prompt state that remains compatible.

The history of these techniques points to different levers. The Manchester Atlas store used address translation to map contiguous logical addresses onto scattered physical frames, the same relationship that PagedAttention brings to token blocks with copy-on-write. Multi-query and grouped-query attention reduce the cache payload per token. Orca's iteration-level scheduling changes when requests enter and leave batches. Choose between those levers by identifying whether the incident comes from payload size, allocation, scheduling, or the lifetime of paused state.

For a request seeking more KV blocks, compare its promised growth with free blocks plus dormant blocks eligible for eviction. Blocks referenced by active requests or transfers remain unavailable until those references are released. The relevant signal is **admission headroom** *(why it matters: Free and reclaimable blocks determine whether the requested allocation can proceed now.)*, alongside observed allocation stalls, rather than occupancy alone.

For a repair result, trace the repository revision, the test execution and the observation serialized into the next prompt. A **compatible prefix** *(why it matters: Matching tokens and model configuration allow computation reuse but do not establish that an observation is current.)* can still encode an r17 failure after the repository moves to r18. Refresh or validate the observation against r18, then reuse only the unchanged compatible prefix.

Take two illustrative pools, each 90% occupied, so each has 10% free. A new allocation needs 20% of the pool. In the first, dormant evictable blocks account for 60% of the pool: eviction makes up to 70% available, enough for admission. In the second, only 5% is evictable, leaving 15% available. The request must wait unless active owners release enough blocks.

If the second pool stalls, lowering a context cap may help, but first check which requests hold blocks and how long they retain them. Choose the **bottleneck lever** *(why it matters: A change helps admission only if it releases capacity or reduces the demand that exceeds it.)*: shorter retained context should reduce live KV bytes, paging should reduce allocation waste, and releasing paused state should increase available blocks during waits. Confirm the choice by measuring admission stalls and the corresponding byte category before and after the change.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Uniform KV payload | bytes per token = 2 × layers × KV heads per layer × head dimension × bytes per element | Multiply by retained tokens for tensor payload; add allocation overhead and planned growth for admission. |
| Tail slots per sequence | ceil(L ÷ B) × B − L slots, where L is retained tokens and B is tokens per block | Sum tail slots and allocated slots across sequences to calculate the workload’s tail-waste fraction. |
| Ideal physical storage for n branches | S + nU bytes, with one fully shared prefix S and private continuation U per branch | Compare with n(S + U) bytes for private copies; add allocation rounding and copied tails separately. |
| Token-weighted prefix-cache hit rate | Prompt tokens served from cached KV ÷ all prompt tokens in the same measurement window | Measure actual reuse after compatibility, availability, permission and attachment-boundary checks. |
| Iteration token-position budget | Σ prefill chunk positions + number of scheduled autoregressive decode streams ≤ iteration budget | Bound scheduled positions, then separately verify that their KV state fits available memory. |
| Transfer service time | Bytes transferred ÷ effective bandwidth; one direction, excluding queueing | Estimate copy or reload service separately, then add relevant queueing for a resume-latency estimate. |
| Minimum burst transfer time | Bytes transferred ÷ aggregate bandwidth; 343 GB ÷ 512 GB/s ≈ 0.67 s at peak | Bound completion time for a burst sharing one bottleneck before queueing and competing traffic. |
| Little's law for resident turns | Average resident turns = completed turns/s × mean residence in seconds, for a stable matched population | Translate a resident-slot limit into a memory-only turn-rate bound. |
| Immediately available pool capacity | Free capacity + eligible evictable capacity, in bytes or blocks | Compare with the allocation required for admission; exclude blocks held by active or transfer references. |

## Glossary

- **KV cache**: Per-sequence attention keys and values retained for already processed tokens so subsequent queries can reuse those projections.
- **Grouped-query attention**: An attention configuration in which a group of query heads shares a KV head, reducing the stored KV width relative to one KV head per query head.
- **HBM**: High-bandwidth accelerator memory used by model weights, execution state, and device-resident KV.
- **Static reservation**: Allocation of a request's full configured token capacity at admission.
- **Internal fragmentation**: Unused capacity inside an allocation, such as unfilled slots in a reserved context or a final KV block.
- **External fragmentation**: Free capacity split into extents that cannot satisfy a particular contiguous allocation.
- **Paged KV block table**: A per-sequence mapping from logical token-block indices to physical blocks that hold the KV entries.
- **Tail waste**: The unfilled token slots in a sequence's final allocated block.
- **Copy-on-write**: Sharing a referenced block until one owner needs to modify it, then copying it for that owner before the write.
- **Radix prefix cache**: A content-keyed index that compresses runs of token edges and locates the longest matching prefix with compatible retained KV.
- **Token-weighted prefix hit rate**: The fraction of prompt tokens in a workload window served using eligible retained KV.
- **Prefill**: Processing prompt positions to build their attention state before generation continues.
- **Iteration token budget**: The maximum total number of prefill and decode positions that a scheduler admits to one forward iteration, subject to memory availability.
- **Uniquely reclaimable KV**: The physical blocks that can be freed when a request releases them because no other owner or in-flight operation still holds them.
- **Little's law**: The stable-system identity relating average population to throughput multiplied by mean residence time, with all three quantities defined over the same boundary.
- **Residency tax**: Memory occupancy integrated over time, expressed here in GB·s so pauses with different sizes and durations can be compared.

## → Ben's world

The unified-memory contrast runs on this desk. The local qwen3.8-27b-mlx instance serves a 262K context window through MLX's unified memory: there is no HBM-versus-host split, so the KV pool and the weights contend in one memory by construction. The chapter's pool subtraction (640GB HBM minus 141GB weights) collapses to a single trade: every gigabyte of long-context state is a gigabyte unavailable for a larger model. A 131K-token session at Llama-3-70B fp16 geometry would pin 43GB — more than many laptop models weigh.

The measured local rate asymmetry is the pressure chunked prefill manages. On this machine qwen3 8b processes prompts around 2,226 tokens per second against 82.8 decode tokens per second, a 27-fold gap. A monolithic long prefill still blocks every decode stream for its whole duration even at the faster prefill rate; the bench's harness sees this directly when a long-context task queues behind generation.

The registry's contextWindow column (lib/lab/llm-benchmark/registry.ts — Claude 200k, GPT-5 128k, Gemini and Kimi at 1M) is the admission-bound conversation in product form. At the chapter's fp16 geometry, moving an agent fleet from 8k to 131k contexts cuts node concurrency from 195 to 12: the marketing number and the capacity number are the same number.

- Set admission limits from per-device usable HBM, a block-rounded context and output budget, and a measured distribution of private and shared KV footprints.
- Estimate the affordable number of simultaneous repair candidates by charging their common physical blocks once and their private continuations separately.
- Put stable prompt content before changing observations where the application permits it, then measure tokens actually served from authorized, compatible cache entries.
- Tune prefill chunk and iteration budgets against both inter-token latency for running streams and time to first token for newly admitted prompts.
- Implement retain, move, and drop selection using reclaimable bytes, predicted return time, and observed transfer and prefill queues. Validate it with both early returns and return bursts.
- Plan agent turn capacity from residency telemetry and service limits, and check which occupied blocks are safe to reclaim before tightening admission.

## Open questions

- How accurately can the serving engine predict tool completion by tool type and observed progress, and what grace period minimizes HBM occupancy subject to a measured tail-resume target?
- Under production request mixes, how often do tool returns coincide, and which transfer bottleneck sets the observed tail reload time when inference traffic is active?
- What paired request-admission-to-first-token timings explain the reported 32× prefix comparison under matched input, batching, and load?
- Which block size gives the best joint outcome for kernel time, tail waste, and copy-on-write bytes on the repair workload's actual length and fork distributions?
- How much tenant-scoped prefix reuse survives under actual eviction pressure, and how does changing the dormant-cache budget affect both admission stalls and rebuild work?


---

## Key equations

**Eq 1 · KV footprint per token**

$$
\begin{aligned} B_{\mathrm{kv}} &= 2 \times L \times H_{\mathrm{kv}} \times d \times b \\ &= 2 \times 80 \times 8 \times 128 \times 2 = 327{,}680\ \mathrm{B} \end{aligned}
$$

*Retained attention state per token: keys and values, across every layer, for every KV head at its head dimension, in the serving precision. Llama-3-70B in fp16 costs 327,680 bytes per token — a third of a megabyte for every token of context, before any output is generated. A 32,768-token request pins 10.7 gigabytes; attention design decides the constant: multi-head attention costs 67 times what multi-latent attention costs for the same session.*

**Eq 2 · The KV memory pool**

$$
\begin{aligned} M_{\mathrm{pool}} &= M_{\mathrm{HBM}} - M_{\mathrm{weights}} - M_{\mathrm{reserve}} \\ &= 640 - 141 - 20 \approx 526\ \mathrm{GB} \end{aligned}
$$

*The memory actually available for attention state on the reference 8-accelerator node: 640GB of HBM minus 141GB of Llama-3-70B weights in fp16 and a 20GB runtime reserve leaves roughly 526GB. That budget admits 195 concurrent 8,192-token contexts, 48 at 32,768 tokens, or 12 at 131,072 tokens — the context-length decision is a concurrency decision.*

**Eq 3 · The paging capacity multiplier**

$$
\frac{N_{\mathrm{paged}}}{N_{\mathrm{reserved}}} \approx \frac{L_{\mathrm{cap}}}{\bar{L}_{\mathrm{final}}} = \frac{32{,}768}{2{,}048} = 16
$$

*The capacity multiplier from paged allocation, to first order: the ratio of the reserved cap to the mean final length. Full-capacity reservation at a 32,768-token cap against a 2,048-token mean final length strands 94 percent of every reservation; paging to the final-length distribution fits 780 request snapshots where reservation fit 48 — a 16.25x gain. A request that actually grows to the cap gains no final-length capacity; what paging buys it is growth without relocation and memory claimed only as tokens arrive.*

**Eq 4 · Recompute versus reload**

$$
\frac{t_{\mathrm{recompute}}}{t_{\mathrm{reload}}} = \frac{1{,}300\ \mathrm{ms}}{21\ \mathrm{ms}} \approx 62
$$

*The eviction hierarchy for the paused 32,768-token request. Dropping state and recomputing the prefix costs 1.3 seconds of accelerator time; copying it to host memory and back costs 21 milliseconds each way over a 512GB/s link at quarter utilization — recompute is 62 times the reload cost, and still 15.5 times after derating. Reload is almost always right when the wait is long; retain is right when the wait is short and the pool has slack; recompute is almost never right. A burst of 32 simultaneous returns copies 343GB in 0.67 seconds, a 32x slowdown — the pause policy must also be a burst policy.*

**Eq 5 · Little's law for residency**

$$
\lambda = \frac{N_{\mathrm{resident}}}{t_{\mathrm{residence}}}
$$

*Little's law applied to attention state: the sustainable turn rate is the resident count divided by the residence time, where residence includes the waits, not just the compute. Agent trajectories hold state through generation and tool waits alike — the residency factor (wait plus generation over generation alone) runs 10 to 11 for the reference workloads. A node that fits 60 resident repair trajectories with 50-second turn cycles sustains 1.2 turns per second, not the 12 per second that generation time alone suggests.*

## From the book

- [Paged versus Static Allocation](https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html) — The book's comparison of paged incremental allocation against the stranded full-capacity reservation. Our treatment prices both in the 16x capacity multiplier.
- [Radix Prefix Cache Architecture](https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html) — The book's content-keyed radix tree with leaf-first eviction. Our treatment adds the compatibility-availability-permission test that decides whether a matched prefix is actually usable.
- [Reload versus Recompute](https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html) — The book's eviction-hierarchy comparison for paused state. Our equation prices the same trade: 62x undiscounted, 15.5x derated, with the burst-of-32-returns qualifier.
- [The Residency Tax](https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html) — The book's rendering of held memory as a GB-second cost. Our Little's-law treatment converts the same occupancy into a sustainable turn rate.
- [Chunked Prefill Scheduling](https://mlsysbook.ai/vol3/05_kv_cache/05_kv_cache.html) — The book's scheduling timeline: monolithic prefill blocking decodes versus chunks interleaving with them. The 7.8x gap-ratio improvement is the same arithmetic.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

1. A model stores 320 KiB of KV payload per retained token. A request has 4,096 retained tokens and admission must reserve another 1,024 tokens of output growth. Ignoring all other overhead, how many such requests fit in a 10 GiB cache pool?

2. A serving engine uses eight-token KV blocks. A sequence has 16 retained tokens in two private blocks, and a new token is ready to append. Which allocation decision follows if the engine keeps existing blocks in place?
   - A. Reuse the final slot of the second block, since eight-token blocks hold eight entries each.
   - B. Allocate one free block and append its ID to the block table.
   - C. Allocate a larger contiguous buffer and move both existing blocks into it for cache locality.
   - D. Release the first block and reuse it, since earlier tokens matter least.

3. A serving engine forks three candidates after a six-token prefix. Blocks hold four tokens, and the candidates initially share both prefix blocks. One candidate appends a token while the other two remain active. Explain which payload must be copied and when the original tail can be freed. Assume no other owners or in-flight users.

4. A request matches 1,025 initial tokens in a cache using 32-token blocks. The runtime attaches complete blocks only. The cached blocks are resident and sharing is permitted, but they were computed with a different adapter from the request. What should the scheduler do?
   - A. Attach 32 complete blocks and prefill only from token position 1,024 onward.
   - B. Attach all 1,025 matching tokens and prefill from position 1,025.
   - C. Prefill the request under its current adapter instead of attaching.
   - D. Attach the cached blocks once their token IDs are confirmed to match.

5. A prompt is split into two chunks. The first contains global positions 0 through 255; the second contains 256–511. An engineer resets the second chunk’s position indices to 0 through 255 and permits its queries to read only that chunk’s KV. Explain why this can change the result and what the engine must preserve.

6. A paused request has 6 GB of uniquely reclaimable KV state and will wait 30 seconds. Host space is available. Effective bandwidth is 100 GB/s in each direction, with negligible queueing, and exact recomputation takes 0.8 seconds. The node is under HBM pressure and the request can tolerate 0.1 seconds of restoration after the tool returns. Which policy best fits these conditions?
   - A. Keep the state resident in accelerator memory throughout the wait.
   - B. Drop the state and recompute it when the tool returns.
   - C. Discard selected KV entries and resume with the remaining state.
   - D. Offload the state to host memory and reload it on return.

7. A request's outbound KV copy is still running when its tool returns. The source blocks are the only verified copy, and another request is waiting for HBM. Explain what the scheduler must do before reassigning those blocks and how it should assess the resume delay.

8. A stable workload uses 36 equal KV slots. Each completed turn holds one slot for 3 seconds of active work and a 9-second tool wait. Assuming memory is the only constraint and the slot stays allocated throughout, which operating decision follows from the memory-only bound?
   - A. Plan for at most 3 turns/s under these assumptions.
   - B. Plan for at most 4 turns/s under these assumptions.
   - C. Plan for at most 12 turns/s under these assumptions.
   - D. Plan for at most 36 turns/s under these assumptions.

9. A KV pool has 1,000 equal-sized blocks. A request needs 180 blocks. The pool has 80 free blocks and 150 dormant blocks, but 70 of the dormant blocks are still referenced by an active transfer. Explain whether the request can be admitted immediately and what evidence would change that decision.

## Answer key

1. Each request reserves 5,120 × 320 KiB = 1,638,400 KiB = 1.5625 GiB. A 10 GiB pool fits floor(10 ÷ 1.5625) = 6 requests. Admit at most 6 under these assumptions.

2. B. Both existing blocks are full, so reusing a slot in the second block would overwrite retained state. A new fixed-size block extends the sequence without moving or discarding its history.

3. The first block is full and remains shared. The second block contains two initialized tokens and has three owners, so the appending candidate allocates a private block, copies those two entries, redirects its table entry and appends there. The original tail remains allocated for the other two candidates and can be freed only after both release their references.

4. C. Attaching 32 complete blocks would handle the block boundary correctly, but the different adapter makes their KV state incompatible. Matching tokens, residency and permission cannot repair that configuration mismatch.

5. A query in the second chunk loses access to the earlier context and receives a different position index from the one it had in the original prompt. The engine must retain compatible KV for positions 0–255, use the original global positions 256–511, and apply a causal mask so each query can attend to earlier positions and itself but not future positions.

6. D. Reloading takes 6 ÷ 100 = 0.06 seconds, within the 0.1-second restoration allowance, and releases 6 GB during most of the wait. Keeping it avoids restoration but occupies scarce HBM for the full pause. Exact recomputation exceeds the allowance, and selective discard changes the computation without established quality validation.

7. It must keep the source blocks valid until the outbound copy completes and is verified, or safely cancel the transfer while retaining the source as the valid copy. It cannot reassign them while the handoff is unresolved. It should include remaining copy or cancellation time and any subsequent restoration queue in the resume estimate, rather than assuming the isolated reload time applies.

8. A. Each turn holds a slot for 3 + 9 = 12 seconds, so 36 slots ÷ 12 seconds = 3 turns/s. The 4 turns/s choice counts only the nine-second wait and omits active residence; both intervals occupy the slot.

9. Only 80 dormant blocks are currently eligible for eviction, so free and reclaimable capacity totals 160 blocks. The request cannot be admitted immediately because it needs 180. If the transfer releases at least 20 of its referenced blocks and those blocks become evictable, or active requests release at least 20 blocks, admission can proceed. Check reference counts and allocation-stall events to verify the available headroom.

## Audio overview

[Listen to the Marcus & Iris read-along (~8 min)](https://benebsworth.com/study-audio/vol3/05-kv-cache.m4a) — a generated podcast walking this packet's argument.
