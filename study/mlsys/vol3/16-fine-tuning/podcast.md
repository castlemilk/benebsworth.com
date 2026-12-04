# hosts: Marcus | Iris

A: Welcome back to the study readalong. I'm Marcus, with Iris as always. Last time we curated: one repair record survived the admission cascade and earned a place in the corpus. Today the obvious next step: train on it. And the opening question is a trap. Why can training on a useful recovery record teach the model to repeat the mistake instead of the correction?

B: Hi everyone, I'm Iris. That question sounds paradoxical until you look at what a serialized trajectory actually is. It is not a clean input-output pair. It is two authors interleaved: the policy proposing actions, the environment replying with refusals, tool results, checks. If you blur that authorship even slightly, the gradient rewards the wrong author.

A: Before any of that, though, the chapter insists on a division of responsibility. Three homes for behavior. Weights hold procedure: durable habits like inspect the schema after a refusal. Context holds contracts: current argument names, permissions, environment parameters. Runtime holds enforcement: validation, authorization, containment, timeouts.

B: And fine-tuning only touches the first one. It changes the distribution of proposals. It cannot make a revoked permission unrevoked, and it should not memorize an API signature, because the next deployment changes the interface and now your weights are confidently wrong. So the intervention ladder from last chapter still governs: training is justified when a procedural failure survives cheaper fixes.

A: Suppose it does. Step one is serialization, and the rule is fidelity to what was delivered. Not what happened in the harness; what the model actually received. If compaction replaced an earlier exchange with a digest, the training example gets the digest, not the cleaner full text. If two parallel tool calls returned out of order, the replies stay in arrival order. Re-sorting them by call order invents a prompt the model never saw.

B: And because the runtime compacts history between turns, one concatenated transcript stops being faithful. Each invocation becomes its own training example with its exact delivered prefix. Now the cost arrives. Prefixes grow roughly linearly over the episode, so separate examples store the triangular number of tokens.

::eq[invocation-expansion]

A: Over a thirty-turn horizon that expansion factor is fifteen and a half times the token volume of a single transcript. Fifteen and a half times the storage, before you've even started training. That is the price of honesty about what the model saw.

B: Now the example is serialized and we reach the heart of the opening paradox: which tokens get loss. In the running record, the selected responses are the schema inspection e3, the corrected edit e4, the bounded report e6. The malformed proposal e2 and the refusal stay in the prefix as context, zero loss. Miss that distinction and you supervise the malformed proposal alongside its correction. You have literally trained the mistake.

A: Or worse: unmask everything, and now the policy learns to predict environment text. Compiler output, tool results. The failure mode is lovely and horrible: the model learns to continue past its own tool call and fabricate the result, instead of emitting the stop token and waiting.

::fig[repair-trace-target-mask]

B: And the arithmetic of what you'd be diluting into is brutal. Take the chapter's sixteen-thousand-token inventory. Observations are seventy-seven percent of it. The selected response targets: eight hundred tokens, under five percent. An unmasked causal mean spreads the objective across more than sixteen thousand prediction terms, so each real target's influence is diluted twenty-fold.

::eq[target-dilution]

A: Twenty-fold, and it gets worse fast. Double the observation volume and the dilution is thirty-six times. And this is not hypothetical trimming: measured SWE-bench repair trajectories put observations at fifty-six to seventy-two percent of transcript characters, model output at twelve to thirty-one. The learning signal is the scarcest resource in the corpus.

B: Two mechanical details decide whether the mask even means what you think. First, the causal label shift: the hidden state at position t minus one predicts token t, so the loader pairs logits at t minus one with the label and mask at t. Shift twice and every tool boundary is corrupt. Second, termination: supervise the authentic stop token of a complete response, but never invent one after a truncation. An invented stop teaches emitting "completed" after partial output.

A: Now batching, two independent choices hiding inside it. First, loss normalization. Token averaging weights each example by its target count; example averaging weights each record equally. The chapter's illustration: eight thousand targets in one example, two hundred fifty-six in another. Token averaging gives the long one thirty-two times the weight.

::eq[token-average-weight]

B: And here is the trap interaction: per-invocation serialization splits one trajectory into many records. Under example averaging, that one trajectory's influence explodes with its record count. Under token averaging the share is preserved, because the targets partition disjointly. So a curriculum specified in target tokens only survives contact with the data loader under token averaging, summed across microbatches before dividing.

A: Second choice: memory layout. Packing the chapter's eight example lengths into shared buffers: per-example padding gives nineteen percent occupancy, packing gives seventy-seven. Four times fewer allocated positions.

::eq[packing-occupancy]

B: But an ordinary causal mask lets every query in one packed example read the previous example's context. Cross-contamination, and your target mask cannot stop it. Block-diagonal attention, per-example label shifts, position resets, and then the property is tested, not assumed: packed logits must equal unpacked logits, and perturbing one example must leave the others untouched.

::fig[attention-at-packing-boundaries]

A: Even with perfect batching, a deeper gap remains. Training feeds the model reference prefixes. Deployment feeds it the consequences of its own proposals. That's exposure bias, and the chapter gives it teeth with the imitation bounds.

B: Reference-state disagreement epsilon gives the quadratic bound: horizon squared times epsilon, capped at the horizon. Learner-state disagreement with bounded recovery cost u gives the linear bound: u times horizon times epsilon. Plug in horizon thirty, epsilon two percent, u of one. Eighteen cost units versus zero point six.

::eq[imitation-bounds]

A: Thirty times apart. The same measured error rate, two completely different guarantees, differing only in which states the measurement covered. And the reference-state bound saturates at fifty steps: beyond that it constrains nothing. To match the learner-state guarantee using only reference states, you'd need a disagreement rate of zero point zero six seven percent.

::fig[imitation-bound-by-horizon]

B: The engineering answers are coverage. Dataset aggregation rolls out the current policy, labels the states it actually visits, verifies each label in a sandbox, retraining each round. Fault injection synthesizes the failures you can anticipate. My favorite detail: for a lost acknowledgment, the injected error goes in as an observation with zero loss, and the corrective diagnosis is the target. A record that answers a lost acknowledgment with a blind retry teaches duplicating the payment.

A: Next, schema robustness. If every training example uses the same read_file signature, the policy memorizes the argument key in its weights. Deployment renames it, the validator refuses, and the failure looks mysterious unless you measure the right things.

B: Two metrics. Schema-following accuracy: fraction of calls naming a declared tool and satisfying its schema. Parametric recall error: fraction emitting training-set parameter names absent from the delivered schema. Rising accuracy on familiar schemas alongside climbing recall error on renamed ones means the weights are recalling rather than reading. But check the serving template first, because a missing rendered schema produces exactly the same signature.

::fig[renamed-schema-branches]

A: Augmentation is the fix, but it has to be coherent. Rename the key and you must rename it everywhere: declarations, the selected calls, mock observations, error messages. And re-execute the transformed record, because a coherent-looking transcript can still describe behavior the altered interface doesn't support.

B: Now preference. Sometimes two continuations both succeed but differ in cost: the pool repair where one path runs the full integration suite after every minor edit, the other runs targeted tests and the full suite once. Imitating both teaches wasteful habits alongside disciplined ones. DPO instead contrasts reference-relative scores over the selected spans.

A: The arithmetic is clean. Policy sums minus eight on the preferred path, minus eleven on the dispreferred; reference minus ten on both. Relative scores plus two and minus one, gap of three. At beta zero point two the margin is zero point six, logistic score zero point six four six, and the gradient coefficient is already down from its zero-margin value.

::eq[dpo-pair-loss]

B: Two warnings. The logistic score is pairwise discrimination, not operational success: it moves when you change beta, and the margin can widen by suppressing the dispreferred path rather than improving the preferred one. And a valid pair must branch from identical information. The malformed e2 and correction e4 can never be a pair, because e4 saw the refusal e2 lacked.

::fig[pool-repair-reference-relative-scores]

A: Then distillation, two flavors. Context distillation strips the static checklist from the prompt after training the student to reproduce the behavior without it: the six-hundred-token checklist over twelve calls is seventy-two hundred input tokens reclaimed. But the refusal that caused the correction is dynamic evidence and stays, or the student learns to guess. Teacher distillation is filtered imitation, not classical soft-target matching, because the collector receives sampled tokens, not logits.

B: Finally the parameter artifact. Here is the fallacy the chapter kills with an inventory. Rank-sixteen adapters on the eight-billion model: eight point four million trainable parameters, zero point one percent of the base. Sounds like training is nearly free. Count bytes instead. Sixteen bytes of state per trained parameter under mixed precision: weights, gradient, master copy, two optimizer moments. The adapter state is a hundred thirty-four megabytes. But the frozen base still sits resident at sixteen gigabytes.

::eq[adapter-state]

A: Total sixteen point one three gigabytes versus a hundred twenty-eight for the full update. That's a seven point nine fold reduction, not the thousand-fold the parameter fraction suggests. And ninety-nine point two percent of what remains is the frozen base, which is why the real lever is base precision, the QLoRA trick. Adapters buy modularity, not isolation.

::fig[full-versus-adapter-parameter-state]

B: The case study settles it for trained_policy_v1: imitation, because e2 and e4 share no comparable context. The admitted corpus as source, with the uncovered version-conflict state first in line for on-policy labeling. A full-parameter artifact, because small rank is unproven for new recovery behavior. And then the release gate.

A: The gate is closed-loop. A hundred paired tasks in the illustration: both pass sixty-two, candidate alone eight, incumbent alone three, both fail twenty-seven. The paired difference is five percentage points, computed from the discordant pairs. Every initiated trial counts, timeouts included. And a retention regression on a required capability holds the release regardless of the point estimate.

::fig[repair-record-to-release-gate]

B: And the deep rule: compare held-out loss only under identical split, tokenizer, serialization, mask, normalization. The all-token run's better dashboard loss rewards predicting environment boilerplate. And once a test suite's failures feed back into training, it is development data, not release evidence.

A: What survives the whole pipeline is a division of responsibility with sharper edges. The weights now carry a verified recovery habit. The context still carries the contract of the day. The runtime still validates, authorizes, contains, times out. The model got better at proposing. Nothing else about the boundary moved.

B: Next chapter, evaluation gets its own treatment: benchmarks, harnesses, and what a leaderboard number can and cannot certify. The release gate we just walked through is the small version of a much bigger question.

A: That's the readalong for this chapter. The packet, figures, and self-test are on the site. We'll see you for the next one.
