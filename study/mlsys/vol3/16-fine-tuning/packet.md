---
title: "Trajectory Fine-Tuning"
chapter: "vol3/16"
description: "Fine-tuning as the decision of what a weight update may change: the three homes for behavior, delivered-input serialization, recovery target masks, token and example averaging, packing isolation, exposure-bias bounds, schema robustness, preference pair arithmetic, distillation, adapter state inventories, and the closed-loop release gate."
openingQuestion: "Why can training on a useful recovery record teach the model to repeat the mistake instead of the correction?"
---

# Trajectory Fine-Tuning: Study Packet

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/16_fine_tuning/16_fine_tuning.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When a recurring procedural failure survives fixes to the prompt, schema, and runtime, fine-tuning can make the verified recovery more likely. Weights carry reusable procedure, delivered context supplies current contracts, and the runtime enforces validation, authorization, containment, and time limits. In trace_r19_01_redacted_v1, the malformed edit and its refusal explain the correction, so they belong in the context that elicited it. The learning signal belongs on the selected schema inspection, corrected edit, and bounded report. The resulting weight update earns release through closed-loop trials in which its proposals determine what happens next.

## Guided notes

### Decide what belongs in the weights

The record trace_r19_01_redacted_v1 entered repair_demonstrations_v1 after the runtime refused a malformed edit proposal, e2, before dispatch. The recovery illustrates three distinct jobs. The weights can learn a durable procedure, such as inspecting the active schema after a refusal and checking unresolved issues before reporting completion. The delivered context supplies the current argument names, permissions, and environment parameters. The runtime applies the active validator and authorization checks to the proposed call, then enforces containment and timeouts. Fine-tuning changes the distribution of proposals. A previously allowed action still requires current authorization, however often it appears in the corpus. Start with the least expensive intervention that addresses the observed failure and consider training when the procedural error recurs with a correct contract and functioning enforcement.

A proposal draws on three resources with different lifetimes. ==Weights can carry the recovery habit=={The habit can transfer across tasks without making an old schema authoritative.} The current schema and permissions come from delivered context; the runtime independently checks the proposed call and controls its execution. Changing weights alters which edit the policy proposes, while the validator and authorization rules remain in force.

First establish whether the agent had the information it needed. If the schema declaration is missing, supply it in context and repeat the task. ==A recurring failure with the correct contract present=={Failures across tasks after cheaper repairs provide evidence that the procedure itself needs intervention.} A broken validator calls for a runtime repair, not a model that merely tends to avoid invalid calls.

Training also involves three separate choices. ==The objective, evidence source, and parameter artifact are independent=={Selecting one does not determine the other two.} Imitation reinforces selected responses; a preference objective compares alternatives. Either can use admitted production traces, teacher demonstrations, on-policy labels, or fault-injected records when those records meet its admission rules. Either can produce a full checkpoint or an adapter.

::fig[three-homes-of-behavior]

Suppose a repair agent repeatedly receives the current schema, has an edit refused, and then guesses another argument name. Across several tasks, inspection confirms that the schema was available and the validator rejected the malformed calls correctly. A suitable demonstration teaches the e3 step: request or inspect the schema before constructing the next edit. The corrected proposal should use the names delivered in that invocation.

Now consider a deployment where edit permission has been revoked. Even if the trained agent proposes an edit with valid arguments, the authorization check must refuse it. The trained habit can improve the proposal; it cannot grant permission.

A refusal is both an enforcement event during collection and useful evidence for a subsequent recovery response. Treating it only as a failure to hide could encourage training on the malformed call or removing the observation that explains the correction. Check whether the rejected call was dispatched and whether the following invocation received the refusal and schema. Preserve those observations as context, select the verified recovery actions as targets, and reconstruct what was actually delivered before assigning loss.

### Rebuild the prompt that elicited each response

Serialization starts from the delivered-input manifest for each invocation. For the corrected edit e4, recover the earlier malformed proposal, runtime refusal, and schema inspection in the form and order the model saw. The check summary e5 arrives after e4 and can inform the bounded report e6. Putting e5 before e4 would leak the result of the edit. Replay the delivered truncations, redactions, and compaction digests, and keep parallel tool replies in delivery order. Render each recovered prefix with the serving checkpoint's versioned chat template and tokenizer. Tool delimiters, role markers, and stop tokens are part of the serving interface. The repair runtime compacts history, so serialization_v1 uses separate invocation examples for the selected responses e3, e4, and e6. Verify the response offsets against the final rendered token arrays and discard examples whose alignment fails.

The raw event log records what happened in the harness; the ==delivered-input manifest=={It identifies the observations and instructions available when that invocation made its decision.} At a compaction boundary, the log may retain an entire earlier exchange even though the next call received only a digest. Replacing that digest with the full exchange gives the training response information it did not have. Preserve the delivered digest and the manifest, template, and tokenizer versions needed to reproduce the input.

For parallel tools, keep ==reply delivery order=={An action must be conditioned on the replies available when it was chosen, not on a tidier ordering by call.} A call initiated first may return second. Reordering those replies can change the apparent evidence for an intervening decision.

A ==single concatenated transcript=={It represents multiple invocations faithfully only when each delivered prefix is a prefix of that same transcript.} Compaction or pruning can break that condition, so separate examples may be necessary even though they repeat tokens. After applying the serving template and tokenizer, ==check offsets in the final token array=={Formatting and tokenization can shift boundaries, so earlier character offsets do not establish the target span.} Reject an example if the selected response cannot be aligned.

::fig[corrected-edit-serialization]

For an illustrative storage estimate, assume 30 complete invocation examples have lengths of 1,000, 2,000, and successive increments through 30,000 tokens, with no separate fixed prefix. Their total is 1,000 × (1 + 2 + … + 30), or 1,000 × 30 × 31 ÷ 2 = 465,000 tokens. A single faithful transcript, if one were possible, would contain 30,000 tokens: separate examples use 15.5 times as many stored tokens in this illustration.

::eq[invocation-expansion]

$$
E = \frac{\sum_{i=1}^{H} L_i}{L_H} = \frac{H+1}{2}
$$

The serialization flow reads left to right. Its e4 manifest identifies the delivered proposal, refusal, inspection, and schema; replay preserves their delivered form and order. Rendering appends e4 using the serving interface, and the final step verifies its token span. The later e5 check can appear in e6's prefix if its manifest records that delivery, but cannot be moved into e4's prefix to make the example look more complete.

A transcript sorted by tool-call order can look orderly while assigning a decision an observation that arrived too late. Compare the invocation manifest's delivery sequence with the rendered prefix, especially around parallel replies and compaction. If they differ, rebuild the example from the manifest and recheck its token offsets. Where pruning, fixed overhead, or variable growth changes the example lengths, sum the actual delivered lengths rather than extrapolating the illustrative series. Faithful prefixes then give loss masking the right material for separating selected model responses from observations.

### Give the recovery tokens the learning signal

A serialized trajectory has two authors. The policy proposes actions and reports results. The environment supplies refusals, tool responses, and checks. In serialization_v1, target_mask_v1 selects policy responses e3, e4, and e6. The malformed e2 proposal, refusal, returned schema, and e5 check summary remain available as delivered context with zero loss. Training on every assistant response rewards e2 along with e4. Training across the entire array rewards predicting environment text and can teach the policy to continue after its own tool call by fabricating the result. For target token t, use the logits produced at t−1 with the label and mask at t. Apply this shift exactly once. Include an authentic policy-generated stop token for a complete selected response. For a truncated response, either mask the response or supervise the observed prefix through the cutoff, with no invented stop or completion token. In the chapter's measured SWE-bench repair trajectories across five configurations, observations account for 56–72 percent of transcript characters and model output for 12–31 percent of transcript characters. Those ranges describe character composition. The worked example uses a separate hypothetical token inventory.

The scarce resource is direct learning signal: each selected token contributes a term to the objective. In this recovery, the ==refused proposal stays as evidence=={Keeping the malformed action in the prefix explains the refusal without rewarding the model for proposing it.} The selected schema inspection and corrected edit are the actions to imitate. The check summary then supplies evidence for the selected report.

A ==tool observation is read, not predicted=={Its contents can influence a later action even when the observation's own tokens contribute no prediction loss.} For example, the returned schema can change the hidden representation used to predict the corrected edit. Masking its labels does not remove it from attention or prevent gradients from reaching computations that use it.

At a response boundary, ==the preceding position predicts the target=={The label and mask belong to the response token, while its prediction comes from the previous position.} Render the example with token indices, labels and masks: inspect the first selected token, the last selected token and the first observation token. Confirm that the observation has zero loss and that the training framework has not shifted labels a second time.

==Ending supervision follows the record=={A real stop token teaches completion, while an invented stop after a cutoff would teach a false ending.} Select the authentic policy-generated stop for a complete admitted response. For a truncated response, either exclude it or select only the observed prefix.

The rationale requires a deployment decision. ==A rationale can be generated, supplied or omitted=={Each choice trains a different conditional behavior.} Selecting its tokens teaches the policy to produce it; retaining it with zero loss trains the action given that plan; removing it changes the prefix. Test the shortened-prefix version directly if deployment will not supply a plan.

Finally, ==loss allocation and compute allocation differ=={Selecting fewer targets changes the loss denominator but does not remove the context from the causal forward pass.} An implementation may skip the vocabulary projection and cross-entropy at masked positions, yet still run the main transformer over stored context so selected predictions can use it.

::fig[repair-trace-target-mask]

Use an illustrative array of 16,384 tokens: 1,200 prompt tokens including the initial boundary, 184 task tokens, 1,400 optional rationale tokens, 960 other response tokens and 12,640 observation tokens. The observations occupy 12,640 ÷ 16,384 = 77.1% of storage. These are hypothetical token counts, separate from the measured character ranges in the core.

Keep the rationale as context and exclude the 160 refused-response tokens. That leaves 960 − 160 = 800 selected targets, or 4.9% of storage. An all-token causal mean has 16,383 terms because the first token has no predecessor. Its coefficient on each selected target is smaller by 16,383 ÷ 800 = 20.5 times. Selecting the rationale as well gives 2,200 targets and a ratio of 7.4. If observations double while the 800 targets and other segments stay fixed, there are 29,023 prediction terms and the ratio becomes 36.3. Divide the selected loss sum by the selected-target count when those targets define the intended objective.

::eq[target-dilution]

$$
D = \frac{N - 1}{T_{\mathrm{sel}}}
$$

A loader can pass an attention test while still training the wrong behavior: if e2 receives loss, the malformed proposal is directly rewarded; if the returned schema receives loss, the objective also rewards predicting an environment reply. Conversely, a zero mask on the schema does not make it invisible to e4. Inspect rendered boundary tokens and compare the admitted spans with the manifest, then correct the mask or the shift before training. After target admission is right, batch reduction must preserve the intended weight of those targets when records are split or packed.

### Control example weight and isolate packed context

Batch formation makes two independent choices. Token averaging divides the summed selected-token loss by the total number of selected tokens, so an example's mean receives weight proportional to its target count. Example averaging takes an equal-weight mean of the individual example means. If one of B examples is replaced by H invocation records, its share under example averaging rises from 1/B to H/(B−1+H), assuming each record has eligible targets. Token averaging preserves the trajectory's share when its selected targets partition across the split. That is the reduction to use when the curriculum is specified in selected target tokens. Packing solves a separate memory problem by sharing buffers. A single causal triangle lets a later example read earlier examples, so use block-diagonal causal attention with cross-example scores set to negative infinity before softmax. Reset label shifts and position indices at example boundaries. Verify packed and unpacked logits under the same model and verify that perturbing one packed example leaves the others' logits unchanged within the numeric tolerance.

Choose the unit of influence before constructing the batch. A ==mixture can be specified per token, record or trajectory=={Those units assign different weight when records contain unequal numbers of selected targets or one task spans several records.} Token averaging sums selected-token losses and divides by their count. Example averaging first computes each nonempty record's mean, then gives those means equal weight.

Suppose the repair trace is serialized into several invocation records. ==Splitting can increase its record weight=={Under example averaging, each new record gets a full share even though the records came from one original trajectory.} Under token averaging, its share remains the same if the original selected targets are partitioned without duplication. Repeated earlier responses in later prefixes must therefore remain masked rather than become targets again.

The same accounting applies across devices and accumulation steps. ==Aggregate numerators and target counts before division=={Averaging local means equally gives a small microbatch the same influence as a large one when their selected-target counts differ.} Sum the selected loss numerators and selected-token denominators over the complete update, then divide once.

Packing changes the buffer layout, not the intended context. Check ==attention, labels and positions at every boundary=={Each check prevents a different way for packing to change the prediction problem.} A query may read only keys from its own example; the last token of one example must not predict the first token of the next; and position indices must match the unpacked convention. A common position offset preserves relative RoPE scores, but that property alone does not establish full implementation equivalence. Compare packed and unpacked logits and perturb one example to test isolation.

::fig[attention-at-packing-boundaries]

For an illustrative batch with 8,192 selected targets in one example and 256 in another, token averaging assigns 8,192 ÷ 8,448 = 96.97% of the weight to the first and 3.03% to the second. Example averaging assigns 50% to each. Choose according to the curriculum's declared unit.

::eq[token-average-weight]

$$
w_i = \frac{T_i}{\sum_j T_j}
$$

For a separate storage example, take lengths of 32,768, 8,192, 4,096, 2,048, 1,024, 1,024, 512 and 512 positions, totaling 50,176. Allocating a 32,768-position buffer to each example uses 262,144 positions, for 19.1% occupancy. Put the seven shorter examples in a second buffer: two buffers allocate 65,536 positions, giving 76.6% occupancy and using four times fewer allocated positions. Adopt that layout after the isolation and equivalence checks pass.

::eq[packing-occupancy]

$$
\eta = \frac{\text{stored positions}}{\text{allocated positions}}
$$

In the attention diagram, rows are queries and columns are keys. The ordinary causal mask permits the later B example to read A; the block-diagonal mask removes that path while retaining causal reads within each example. A correct target mask cannot prevent this leak, so a lookup may appear to learn from information unavailable at serving time. Perturb A and check that B's logits stay unchanged within numeric tolerance; also compare each packed example with its unpacked run. If either check fails, repair the attention mask, boundary labels or positions before using the occupancy gain. Even a faithful batch objective still needs evaluation on states reached by the learned policy.

### Collect evidence where the learned policy can go wrong

Teacher forcing feeds recorded prefixes to the model. Deployment feeds it the history produced by its own proposals and the environment's replies. A policy trained on the malformed-argument recovery in trace_r19_01_redacted_v1 may still encounter a version conflict, replay a stale edit, and exhaust its budget under the conditional-update guard. The finite-horizon imitation bounds explain the gap. With H decisions and per-step cost bounded between zero and one, reference-state disagreement ε gives an excess-cost bound of min(H, H²ε). A divergence can leave every remaining decision on an uncovered path. If ε instead bounds disagreement on learner-visited states, and a single deviation followed by reference recovery adds at most u cost units, the bound is min(H, uHε). Each slip is charged by its bounded downstream disadvantage. When one action can spoil the whole task, u can approach H and the linear-in-H advantage disappears. Dataset aggregation and fault injection address the coverage gap through different sources of evidence.

The resource at risk is the remaining decision budget. After a stale edit meets a version conflict, the policy must use the new observation to choose an action that the recorded prefix did not require. The two bounds hold the horizon and cost scale fixed, but measure disagreement on different states. ==Reference-state disagreement=={An error rate measured on recorded reference states need not describe errors on states reached by the learner.} A low rate on familiar states can therefore miss the sequence that consumes the budget.

Dataset aggregation collects evidence from that missing distribution. Roll out the current policy, sometimes executing an authorized reference action, and reduce the probability of reference execution across rounds. Ask the reference labeler what to do at states actually visited, verify the proposed transitions in a sandbox, add the verified examples, and retrain. This collection loop needs reference-labeling capacity; an offline record cannot supply labels for every state the policy may reach.

==Fault injection and on-policy collection=={Reproduce a known fault class when its trigger is understood, and collect learner rollouts to discover states that were not anticipated.} For a known lost-acknowledgment case, place the observation in the context with zero loss, then supervise a verified diagnosis and corrective call. The observation is evidence for the decision, not behavior to imitate. Before retrying an effectful operation, ==check the effect's durable state=={An acknowledgment can be lost after the operation succeeds, so a blind retry can duplicate the effect.} An idempotency record, operation status, or authoritative resource read can settle the question if the system supports it.

The distinction predates tool-using language models. Teacher forcing trained recurrent models using recorded inputs; behavioral cloning in ALVINN mapped demonstrated road images to steering. Both approaches can perform well on recorded states while leaving recovery after a learner deviation untested.

Use an illustrative horizon of 30 decisions, disagreement ε = 0.02 on the applicable distribution in each comparison, and u = 1 cost unit. The reference-state calculation is min(30, 30² × 0.02) = 18 cost units. The learner-state calculation is min(30, 1 × 30 × 0.02) = 0.6 cost units. Under these assumptions the latter guarantee is 30 times smaller; it is not a prediction that a particular trial will incur either cost.

::eq[imitation-bounds]

$$
\text{ref: } \min(H,\, H^2\varepsilon) \qquad \text{learner: } \min(H,\, uH\varepsilon)
$$

On the chart, the horizontal axis is the decision horizon and the vertical axis is the excess-cost bound. At H = 30, the red reference-state curve is labeled 18 and the green learner-state curve 0.6. The dashed line is the horizon cap. The reference bound meets it at H = 1/0.02 = 50. ==The horizon cap=={A bound equal to the maximum possible horizon cost gives no tighter guarantee, and a disadvantage u approaching H also removes the learner-state bound's advantage.} At H = 30, matching 0.6 using the reference-state bound alone would require ε ≤ 0.6/900, approximately 0.067 percent. Collect verified conflict recoveries and evaluate rollouts that can actually reach the conflict instead of relying on the recorded-state rate alone.

::fig[imitation-bound-by-horizon]

If recorded-state disagreement is 2 percent but trials repeatedly exhaust their allowance after a version conflict, the rate may be measuring the wrong states. Treating it as a deployment error rate could lead the team to ship without recovery coverage. Log the conflict observation and subsequent actions, then check whether the policy reads compatible state before issuing another conditional edit. Add verified recoveries and rerun closed-loop trials; separately test whether the policy follows whatever interface contract is delivered at the next decision.

### Test whether the policy reads the delivered contract

A corpus with one static read_file signature lets a policy associate the task with the key file_path. Suppose a deployment changes the delivered schema to require a string named target_uri and sets additionalProperties to false. A call with file_path is refused even if its value identifies the intended file. Schema augmentation varies interfaces coherently so the model has to read the delivered contract. Change the declarations, selected calls, mock responses, and error text together, execute the derived record under the altered contract, and keep its lineage and fresh execution evidence. Measure schema-following accuracy as the fraction of calls that name a declared tool and satisfy its schema. Measure parametric recall error as the fraction of calls that emit a training-set parameter name absent from the delivered schema. A higher recall error on renamed interfaces alongside higher familiar-schema accuracy points to memorization once serving-template errors have been ruled out.

The delivered schema is the current contract for constructing a tool call. To test whether the policy uses it, hold the underlying task fixed while changing interface identifiers, declaration order, field order, optional arguments, or coherent distractor tools. A renamed call must be accompanied by matching declarations, documentation, mock observations, and error text. ==Re-execute the transformed record=={A coherent-looking transcript can still describe behavior the altered interface does not support.} Preserve its lineage and verify the resulting transitions before admitting it as training evidence.

Evaluate separate regimes: new tasks with familiar schemas, familiar tasks with renamed or restructured interfaces, and new tasks with unfamiliar tool families. Hold out evaluation answers and derived variants. ==Compare transfer regimes=={Success on familiar interfaces alone cannot establish that the policy reads a changed contract.} Track schema-following accuracy and parametric recall error alongside tool choice, authorization, and task acceptance.

Before attributing legacy keys to memory, ==check the serving template=={A missing or incorrectly rendered schema can produce the same apparent failure as stale parametric recall.} Confirm the model received the intended declaration, then compare its behavior across the controlled interface changes.

In an illustrative fixture, read_file requires a string target_uri, forbids extra keys, and resolves paths relative to an authorized directory. A proposal containing only file_path is refused: it omits the required key and supplies an extra one. If file_path appeared in training, that call also counts as a parametric recall error.

A proposal containing a string target_uri passes the depicted schema check. The runtime must still resolve the path and check access, and the trial must determine whether the selected file helps complete the task. ==Structural validity=={A well-formed call can still select the wrong tool or resource, lack authorization, or fail the task.}

::fig[renamed-schema-branches]

If renamed interfaces raise recall error while familiar-schema accuracy remains high, first inspect the actual served context. If it contains the correct schema, examine failed calls and add coherent interface variants, then retest each transfer regime. A valid but unauthorized or unhelpful read calls for a different correction: inspect resource selection and task outcomes rather than treating schema compliance as success. Once admissible paths are reliable, their relative cost and risk can be compared.

### Use preference when two admissible paths differ in cost or risk

Two independently collected continuations of the connection-pool repair start from the same diagnostic context and both fix the leak. One runs the full integration suite after each minor edit. The other runs targeted tests as it works and the full suite once at completion. A preference pair preserves the judgment that both repairs succeed and one uses fewer resources. Direct preference optimization sums policy and frozen-reference log probabilities on the selected policy spans. For each continuation it subtracts the reference sum from the policy sum, then forms z = β × (preferred score − dispreferred score). The pair loss is −ln σ(z). Identical selected tokens with identical conditioning in a shared prefix cancel exactly. Shared parameters can still change predictions elsewhere, so the span mask defines the objective's direct signal and evaluation checks its wider effects. The malformed e2 proposal and corrected e4 edit were generated under different information. The admitted trace supports imitation of e4. A preference pair would require independently collected continuations starting from the same comparison context.

The resource being ranked is verification effort per accepted repair. To construct a pair, replay the same pool-leak diagnosis with the same tool versions, acceptance criterion and budgets, then collect two independent continuations. ==Equivalent starting information=={A preference is interpretable only when neither candidate had an informational advantage at the branch.} After the branch, each path is scored under the observations and tool results it actually received; forcing both through one path's later history would score actions in the wrong circumstances. Check that both repairs pass acceptance before calling one cheaper.

For each path, add the selected policy-token log probabilities and subtract the frozen reference's sum on those same tokens and prefixes. The reference is a baseline for change, not an expert verdict. ==Shared selected tokens with identical prefixes=={Their contributions to the score difference and its gradient cancel exactly.} After divergence, even the same token can have a different prefix and need not cancel. An update also changes shared parameters, so likelihoods at unselected positions can move.

The pair loss uses the Bradley–Terry idea that the probability assigned to a preferred outcome rises with its score advantage. Later systems fitted reward models from comparisons; DPO instead uses policy-to-reference likelihood ratios directly in the comparison loss. ==The gradient coefficient is βσ(−z)=={At fixed β, a growing positive margin reduces this coefficient, but changing β also changes the coefficient directly.} The coefficient alone does not determine the optimizer step, which also depends on the gradient vectors and optimizer state.

Frozen reference scores can be computed once for repeated training passes. ==A reference-score cache belongs to an exact scoring configuration=={Changing the reference weights or how the record is rendered or evaluated requires invalidation or revalidation.} Bind it to the weights, tokenizer, template, rendered tokens, selected indices, attention and position settings, and precision. Compare cached scores with live recomputation under a stated numerical tolerance before using the cache.

For an illustrative pair, suppose the targeted-then-full-suite path has a selected policy log-probability sum of −8 and the repeated-full-suite path has −11. Suppose the reference assigns −10 to each. Subtracting reference from policy gives +2 and −1, the two positions labelled in the figure; their gap is 3.

At β = 0.2, the gap gives z = 0.6, σ(z) = 0.646 and loss −ln(0.646) ≈ 0.437, compared with 0.693 at zero margin. The gradient coefficient is 0.2 × σ(−0.6) ≈ 0.0709, compared with 0.1 at zero margin. Holding the scores fixed and doubling β to 0.4 gives z = 1.2 and σ(z) = 0.769. The saturation factor falls to 0.231, but the coefficient rises to 0.0926 because β doubled. These are objective calculations, not measurements of repair quality.

::eq[dpo-pair-loss]

$$
\mathcal{L} = -\ln \sigma(z), \quad z = \beta\,(s_w - s_l), \quad s = \ln \pi - \ln \pi_{\mathrm{ref}}
$$

::fig[pool-repair-reference-relative-scores]

A rising pair score does not establish that the agent chooses targeted testing more often: lowering the repeated-suite path's likelihood alone can widen the gap. It could also make repairs fail more often. ==Closed-loop acceptance and cost per accepted repair=={These measurements reveal whether the preference produces useful savings while preserving successful repairs.} Run matched trials in which each policy's proposed actions determine subsequent observations; record acceptance, test costs and failures under the same budgets. If cost falls but acceptance degrades, investigate the failures before release. Once behavior is reliable, the next question is whether some of the procedure can be moved from the serving prompt into the weights.

### Reduce serving cost while retaining the evidence for each action

Context distillation first collects verified demonstrations with a detailed procedural prompt, then trains a student to produce the selected actions from a shortened prefix. A static diagnostic checklist is a candidate for removal because its purpose is to teach a reusable habit. The refusal that made e4 necessary, the active schema, and the e5 check that grounds e6 each supply call-specific evidence and stay in the relevant delivered prefix. Teacher distillation uses a stronger model or search harness to collect verified trajectories for a cheaper student. Classical soft-target distillation uses a teacher's probability distribution. An API collector that receives sampled responses can instead perform filtered imitation through the same verification and admission pipeline as other demonstrations. A search-and-filter teacher can supply better examples than its own unguided runs typically produce, and any biases that pass verification can transfer to the student.

The serving resource is repeated prompt processing. Collect candidates with the full checklist, record the teacher or search method and selection rule, and admit only trajectories whose actions and outcomes pass verification. Preserve both prompt versions and the transformation that derives the shorter training artifact.

==Static procedure and causal evidence=={Removing reusable instructions can save input while removing an observation can make the selected action unsupported.} The shortened prefix omits the checklist but retains the refusal and schema needed for the corrected edit, as well as later checks needed to support the report. When an API supplies ==sampled verified trajectories=={The student can imitate selected actions, but those samples do not provide the teacher's full probability distribution.} Test on new tasks and recovery paths that success filtering may have left sparse.

Illustratively, a 600-token checklist sent on each of 12 calls accounts for 600 × 12 = 7,200 input token occurrences. Removing that checklist from each call saves those occurrences before accounting for prefix caching. Keep the refusal and returned schema in the shortened prefix for e4. Compare the full- and short-prefix configurations on matched repairs with the same dynamic observations and serving cache settings.

If the shortened prefix also drops the refusal, the corrected edit loses the observation that explains it; the student may guess a correction when the environment has given no such signal. Inspect delivered prefixes and test recovery after actual refusals, then restore missing evidence and retrain or revise the transformation. ==Prefill cost, time to first token and closed-loop acceptance=={Together under the intended cache configuration, they show whether the shorter prompt saves serving resources while retaining useful behavior.} A raw token reduction alone does not establish that result. The next decision is how to size and package the trained student for release.

### Size parameter state and choose a compatible release artifact

A low-rank adapter represents a weight update as the product of two smaller factors while the base matrix stays frozen. Count resident bytes for every array when deciding whether the run fits. Under the illustrative mixed-precision convention of 16 bytes per trained parameter and 2 bytes per frozen parameter, an 8-billion-parameter full update carries 128 GB of parameter state. The rank-16 adapter setup in the worked example carries 134.22 MB of trainable state alongside 16 GB of frozen weights, for 16.13 GB total. It trains about 0.105 percent as many parameters as the full update while carrying 12.6 percent as much parameter state. Frozen weights account for about 99.2 percent of that total. These inventories exclude activations and other run overhead. The base precision therefore dominates the remaining parameter bytes, which is why QLoRA quantizes the frozen base.

For each selected projection, the forward pass combines the frozen base matrix with a scaled product of two trainable low-rank factors. The input and output dimensions stay fixed; training changes the factors, not the base entries. Each trained entry in this inventory has a 2-byte training weight, a 2-byte gradient, a 4-byte master weight, and two 4-byte optimizer moments. ==Frozen weights remain resident=={They still take part in each forward pass even though they need no gradients or optimizer moments.}

This is a ==parameter-state inventory=={Activations, temporary buffers, and other overhead require additional device memory.} Increasing rank enlarges both factors while leaving the base unchanged. Here, doubling rank adds another 134.22 MB, whereas changing frozen-base precision affects the 16 GB component. ==Base precision is the larger lever=={Reducing adapter state alone cannot remove the frozen base's memory cost.} Even an adapter with zero bytes would leave an eightfold reduction as the limit against the 128 GB full-update inventory under these assumptions.

A release must bind the adapter to the ==base and serving configuration=={A shape-compatible base revision or a different tokenizer can change the behavior of the learned update.} Record the exact base version, target modules, rank, scaling, tokenizer, and precision. Reuse a KV-cache prefix only with the same compatible base and adapter, prefix, and serving settings. Several role adapters can share one resident base, although their process remains a shared failure domain. For one role, folding the delta into the base can remove adapter serving overhead. Mixed precision, optimizer-state partitioning such as ZeRO, and low-rank adaptation address different parts of the training cost.

For an illustrative model, adapt two 4,096-by-4,096 matrices in each of 32 layers. At rank 16, the two factors for one matrix contain 16 × (4,096 + 4,096) entries. Across 64 matrices that is 8,388,608 trainable entries. At 16 bytes each, their state occupies 134,217,728 bytes, or 134.22 MB in decimal units. The frozen eight-billion-parameter base adds 16 GB, giving approximately 16.13 GB. The full update requires 128 GB, about 7.9 times as much parameter state.

::eq[adapter-state]

$$
B = 16\,P_{\mathrm{train}} + 2\,P_{\mathrm{frozen}}
$$

Use these inputs to provision an experiment, allowing separately for activations and overhead. The bar labels compare the full update with the combined frozen base and rank-16 state; neither bar is a total device-memory requirement. To decide whether the smaller candidate is adequate, compare ==closed-loop recovery and retention=={A small state inventory is useful only if the candidate also meets the required behavior under matched trials.} against a full-update reference at matched trial budgets.

::fig[full-versus-adapter-parameter-state]

A trainable fraction near 0.105 percent is a count of updated entries, not a prediction of total memory. Treating it as a memory ratio could lead to provisioning a device that cannot even hold the frozen weights. Inspect the allocation breakdown and peak memory during a representative training step; if the base dominates, evaluate a compatible lower-precision base as well as changes to rank.

A successful allocation still says nothing about recovery quality. Compare candidates on conflict recovery and retained capabilities before choosing a release artifact. The next decision is whether an exact trained policy earns promotion in closed-loop trials.

### Verify trained_policy_v1 in closed-loop trials

In the chapter's illustrative run, trained_policy_v1 is a supervised full-parameter candidate built from repair_demonstrations_v1. The admitted trace supplies a verified correction under its own delivered evidence, so the objective is imitation. In serialization_v1, target_mask_v1 selects e3, e4, and e6 to teach schema inspection, the corrected edit that yields ws_r20, and the bounded report grounded in e5. The corpus covers malformed-argument refusal. The version-conflict state is the first candidate for on-policy labeling. The full update is the case study's capacity choice for a single repair role because the required adapter rank has yet to be established. Under the worked inventory it costs 128 GB of parameter state versus 16.13 GB for the rank-16 run. Release depends on matched closed-loop trials against the incumbent. The scorecard uses budgeted task acceptance across every initiated trial as the primary outcome, alongside call validity, schema robustness, cost per accepted task, and capability retention across the agent's operational scope. The runtime continues to validate, authorize, contain, and time out every proposed action.

The admitted record gives a correction under the information delivered at that point. It supports ==imitation of selected responses=={A preference comparison would require admissible alternatives evaluated under comparable information, which the refused proposal and later correction do not provide.} The refused call and tool observations remain in the input so the selected responses can condition on them; they do not receive direct imitation loss. A version conflict creates a different history. ==That state needs coverage=={The malformed-argument record alone does not establish how the policy will recover from a conflict.} Reach it in evaluation and use an admitted on-policy or fault-injected record if it needs labeling.

The full update is the illustrative reference for one repair role, with adapter capacity still unproven. ==Adapter adequacy is an empirical choice=={A rank sweep that matches the reference on paired recovery and retention can support a smaller candidate.} Each candidate needs its own evidence.

Bind the artifact hash and base weights to corpus contents and lineage, delivered-input manifests, tokenizer and template, selected indices and ending policy, normalization and packing, and optimizer, precision, and seed settings. Bind the evaluation record to that ==exact artifact and comparison=={Without the candidate identity, incumbent, fixtures, budgets, and acceptance criteria, a result cannot establish what was tested.} Include fixture versions and the comparison protocol so another engineer can reconstruct the operating envelope.

Consider an illustrative set of 100 paired tasks with the same bounded budget for each policy. Both pass 62 tasks, the candidate alone passes 8, the incumbent alone passes 3, and both fail 27. The candidate accepts 70 of 100 tasks, or 70 percent; the incumbent accepts 65 of 100, or 65 percent. The paired difference is (8 − 3) ÷ 100, or 5 percentage points. Calculate an interval for that paired difference and apply the prespecified release criteria rather than treating the point estimate as decisive.

==Every initiated trial counts=={Timeouts and exhausted budgets remain in the acceptance denominator and their costs remain in total trial cost.} Divide total trial cost by accepted tasks separately for each policy. Also collect renamed-schema accuracy and parametric recall errors, reach and recovery on version-conflict fixtures, and retention across required incumbent capabilities. These hypothetical counts do not report a run of trained_policy_v1.

If acceptance falls, classify invalid calls as malformed serialization, schema violations, undeclared tools, or truncated proposals. Inspect the delivered template and schema, raw output, tool inventory, stop status, and validator contract for the relevant category. A schema violation, for example, may reflect stale delivered context or an incorrect validator as well as inadequate training coverage; check those possibilities before changing weights.

Compare held-out loss only on the same split, tokenizer, serialization, target mask, and normalization. An all-token objective can improve its dashboard value by predicting repeated environment text while repair behavior worsens. Use common-contract loss to diagnose optimization, then use the paired closed-loop scorecard for promotion. Vary one training factor at a time in ablations, pair tasks with pinned seed schedules, and tighten the per-comparison threshold across planned comparisons. ==Evaluation data becomes development data=={Once its failures influence training or checkpoint choice, fresh trials are needed for release evidence.} Keep runtime validation, authorization, containment, and time limits active after any promotion.

::fig[repair-record-to-release-gate]

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Stored tokens in an arithmetic sequence of separate examples | n × (first length + last length) ÷ 2 tokens, for n examples with evenly spaced lengths | Estimate repeated-prefix storage when complete example lengths follow an arithmetic sequence. |
| Selected-target mean loss | Sum of selected token losses ÷ number of selected target tokens; count must be greater than zero | Preserves the declared per-target weighting as context length changes. |
| Buffer occupancy | Stored positions ÷ allocated positions, for the chosen buffer layout | Quantifies padding saved by packing without implying an equivalent reduction in all compute. |
| Finite-horizon excess-cost bounds | Reference states: min(H, H²ε); learner states: min(H, uHε), with per-step cost in [0, 1] and u bounding one deviation's downstream disadvantage in cost units. | Compare guarantees only when each disagreement rate and the assumed recovery disadvantage apply to its stated state distribution. |
| Schema-following accuracy | Schema-valid calls naming a declared tool ÷ all calls, over the stated evaluation set. | Report structural compliance separately from authorization and task acceptance. |
| Pair-loss gradient coefficient | βσ(−z); equals β/2 at z = 0 | Gauge the scalar weighting of a pair's score-gradient difference, without treating it as the full optimizer step. |
| Removed input token occurrences | Checklist tokens per call × calls, before prefix-cache effects | Account for repeated prompt input removed from a trajectory. |
| Mixed-precision trained parameter state | 16 bytes per trained parameter under the stated convention: 2-byte weight + 2-byte gradient + 4-byte master weight + two 4-byte moments | Estimate resident parameter state before adding activations and other run overhead. |
| Paired acceptance difference | (candidate-only passes − incumbent-only passes) ÷ all initiated paired trials | Estimate the candidate's acceptance improvement while retaining the pairing between tasks. |

## Glossary

- **Proposal distribution**: The probabilities a policy assigns to responses under its current input. The runtime decides whether proposed actions can execute.
- **Delivered-input manifest**: The recorded description of the messages, tool declarations, observations, and history transformations actually delivered for an invocation.
- **Selected target**: A policy-generated token position included in the training loss.
- **Causal label shift**: The alignment in which logits at position t−1 predict the label at t using the mask for position t.
- **Token averaging**: The sum of losses at selected target positions divided by the total selected target count.
- **Example averaging**: The equal-weight mean of per-example losses, each computed over its own selected targets.
- **Block-diagonal causal attention**: Attention that permits causal reads inside each packed example and blocks reads across examples.
- **Teacher forcing**: Training or scoring a policy using recorded prefixes as the conditioning input.
- **Exposure bias**: The mismatch between the states supplied during training and those reached when the learner's own actions drive the interaction.
- **Deviation disadvantage**: The additional expected cost of one deviation at a given state followed by reference recovery.
- **Dataset aggregation**: An iterative method that labels states visited during learner rollouts and adds verified labels to the corpus before retraining.
- **Schema-following accuracy**: The fraction of calls that name a declared tool and satisfy the tool's delivered type schema.
- **Parametric recall error**: The fraction of calls that emit a parameter name seen in training but absent from the delivered schema.
- **Reference-relative score**: The selected policy log-probability sum for a continuation minus the frozen reference sum on the same positions.
- **Context distillation**: Training a student to reproduce a demonstrated behavior from a shorter prefix than the one used to collect it.
- **Low-rank adapter**: A trainable weight delta represented as the product of two small factor matrices associated with a specific base model.
- **Budgeted task acceptance**: The fraction of initiated trials that meet the task's acceptance contract within the fixed execution budget.

## → Ben's world

- Audit a recovery training shard by replaying one delivery manifest, checking the first and last selected targets after tokenization, and confirming that the refused proposal contributes zero loss.
- Estimate storage for an agent with history compaction from its delivered-prefix lengths, then verify that invocation splitting and distributed loss reduction preserve the intended corpus mixture.
- Qualify a packed collator by matching its logits to unpacked execution and perturbing one example while checking that its neighbors' logits stay within tolerance.
- Scope a version-conflict labeling round by identifying which stale-state observations to retain and which diagnostic and repair actions require fresh sandbox evidence.
- Screen a schema-augmentation run with renamed arguments, held-out tasks, and unfamiliar tool families, recording schema-following accuracy and parametric recall error in each regime.
- Use a preference objective for independently collected successful repairs with a documented cost difference, then check acceptance and cost per accepted repair in paired rollouts.
- Compare full and adapter candidates under matched fixtures to determine whether a smaller parameter-state inventory can support the required recovery and retention behavior.

## Open questions

- How often do incumbent and candidate rollouts reach version conflicts under realistic concurrency, and which observations distinguish stale state from an already settled update?
- Which rank and target modules, if any, match the full candidate's recovery and retention within the available run budget?
- How much renamed-interface transfer survives a change in the serving checkpoint and template when the dynamic tool contracts are equivalent?
- How much prefill latency does context distillation save under the actual prefix-cache hit rate, and which task families lose acceptance when the checklist is removed?
- Does the cheaper connection-pool verification path lower cost per accepted repair on new fixtures while still detecting regressions that require the full integration suite?
