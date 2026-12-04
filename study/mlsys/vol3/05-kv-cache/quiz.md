# KV Cache Management self-test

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
