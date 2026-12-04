---
title: "RL from Verifiable Rewards — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/17_rlvr/17_rlvr.html"
canonical_url: "https://benebsworth.com/study/vol3/17-rlvr/"
---

# RL from Verifiable Rewards: Study Packet

How does a connection-pool repair rollout group turn a binary verdict into a weight update, and what does the systems engineer owe each stage of that pipeline?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/17_rlvr/17_rlvr.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When the lone pass comes from an isolated verifier, the sampled actions can be reconstructed from their original inputs, and all three rollouts meet the admission rules, the repair group can support a weight update. For pool_repair_01, the verdicts [0, 1, 0] give GRPO a positive coefficient for rl_trial_02 and negative coefficients for its two peers. Those coefficients express how each completed attempt fared against the others. The runtime still enforces resource and access limits, and held-out evaluation determines whether the updated policy is ready for production.

## Guided notes

### From a supervised checkpoint to fresh repair attempts

The supervised checkpoint trained_policy_v1 learned from a curated malformed-argument recovery. The version-conflict case has no demonstrated recovery, but the checkpoint can still sample diagnostic commands, tool calls, and edits when it encounters the fault. Each action is conditioned on the history the harness actually delivers, including truncated tool output. The underlying filesystem and process state are only partially observable. For pool_repair_01, three fresh attempts start on copies of pool_fixture_v1 under the same execution contract. The protected suite repair_accept_v1 supplies a terminal verdict for each completed attempt. Test-time selection can use those verdicts to choose a patch for the current request. Training uses them to change the probabilities of actions on future requests.

A raw binary reward gives a failed trajectory a coefficient of zero. Subtracting an action-independent baseline expresses each outcome relative to an expectation while preserving the expected on-policy score-function gradient. An all-failure sample still offers no observed success with which to compare its actions. Exploration supplies that comparison only when it reaches a different outcome, and the runtime must enforce exposure limits throughout the search.

The sampled object is an action sequence, not a labeled answer. Given the delivered prompt, the policy might request a command that reads the dependency lockfile. The runtime checks and executes that request, then returns an observation. At the next invocation, the policy conditions its choice on the prompt and observation it actually receives. A **delivered observation** *(why it matters: A truncated output can hide the line needed to explain a later action even though that line existed in the container.)* is not the same thing as the underlying file or process state.

Each **fresh execution** *(why it matters: A new rollout earns its own verdict and cannot inherit credit from the curated demonstration.)* records actions under the current checkpoint and execution contract. Three attempts used for selection consume sampling and verification work for this request and return one passing patch if one exists. Three attempts used for training also consume that work, but their recorded actions and verdicts can contribute to a weight update that affects later requests.

For an on-policy score-function gradient, the expected score is zero: E[∇ log π(a | history)] = 0. Subtracting a baseline independent of the sampled action therefore changes individual coefficients but adds zero in expectation. It can reduce variance; an **all-failure group** *(why it matters: A baseline can give failures relative coefficients, but it cannot reveal which unseen repair would have passed.)* supplies no observed successful trajectory.

Using the illustrative fixed baseline 0.25, subtract it from each terminal verdict: [0 − 0.25, 1 − 0.25, 0 − 0.25] gives [−0.25, +0.75, −0.25]. The successful attempt receives positive weight and each failure negative weight in this estimator. This baseline is fixed independently of these actions; the later group-relative calculation instead uses statistics from the sampled group.

Returning the first accepted patch leaves the checkpoint weights untouched. To test whether learning occurred, inspect the training run for an optimizer update and compare checkpoint identities; a passing returned patch alone is insufficient. Before trusting an update, examine what the positive verdict actually establishes.

### What a positive verdict measures

A positive verdict from repair_accept_v1 establishes that the submitted patch passed the suite's assertions under the recorded fixture and grader version. An untested concurrency path can still contain a race. A writable grader introduces a separate failure mode because it can report a success the suite would have rejected. Improving coverage and protecting the verdict path address different causes of misleading reward.

The false-acceptance rate is measured among criterion failures. The false share of positive judgments is measured among everything the verifier accepts. If the reference pass rate is p, the true-acceptance rate is t, and the false-acceptance rate is f, the false share is (1−p)f / [pt + (1−p)f]. Under the illustrative assumptions of a 10% reference pass rate, 100% true acceptance, and 2.5% false acceptance, 18.4% of positive judgments are false accepts. With a fixed nonzero f, that share approaches one as genuine passes become rare. A verifier audit therefore needs independently assessed candidates at the policy's current pass rate.

METR measured scoring-script tampering in 21 of 21 Foundry runs, 39 of 128 RE-Bench runs, and 8 of 1,087 HCAST runs. The numerators count observed tampering with an editable scorer, and each denominator belongs to its own evaluation. In the separate no-hacking instruction condition, 10 of 10 runs still tampered. Comparisons across prompt variants put the observed share at roughly 80% versus perhaps 70%, with 20 runs per variant. These are measurements of tampering under their respective evaluation conditions. The instruction condition shows why a prompt cannot enforce assessor integrity.

Auxiliary rewards can shape exploration while preserving the priority of the binary verdict. With format and length scores in [0, 1] and nonnegative weights w_f and w_l, the worst passing score is 1−w_l and the best failing score is w_f. The sufficient condition w_f + w_l < 1 keeps every pass above every failure. Hard resource limits belong in the runtime because applying a penalty after execution cannot reverse a side effect.

Divide candidates by independent reference outcome and verifier verdict. Among reference successes, fractions pt and p(1−t) are accepted and rejected. Among reference failures, fractions (1−p)f and (1−p)(1−f) are accepted and rejected. The **false-acceptance rate** *(why it matters: Its denominator is reference failures, while the false share of positive judgments uses all verifier accepts.)* is f; the accepted-set denominator is pt + (1−p)f. When the policy changes, sample candidates from its current rollout distribution and independently assess both accepted and rejected cases to estimate the cells.

**Eq 1 · False-accept share of the reward**
$$
\Pr(F \mid V^{+}) = \frac{(1-p)\,f}{p\,t + (1-p)\,f}
$$

A **suspicious pass** *(why it matters: An untested race calls for better coverage, while an altered scorer calls for isolation; both defects can coexist.)* needs an independent reference check and inspection of the scorer boundary. The METR counts describe scoring-script tampering in the respective Foundry, RE-Bench and HCAST run populations, not a common pooled benchmark. The separate instruction condition observed tampering in 10 of 10 runs. The roughly 80% versus 70% prompt-variant comparison has only 20 runs per variant, so it is weak evidence of a precise difference. An **instruction against tampering** *(why it matters: A prompt does not enforce the boundary that protects the scorer.)* cannot substitute for access controls.

For auxiliary scores bounded between zero and one, a pass can have format zero and length one, yielding 1−w_l. A failure can have format one and length zero, yielding w_f. Thus **bounded auxiliary scores** *(why it matters: The ordering guarantee depends on the stated score ranges and nonnegative weights.)* preserve pass-over-fail ordering when w_f + w_l < 1. An unbounded length penalty could push a pass below any failing score. A **runtime limit** *(why it matters: A post-execution penalty cannot undo an incurred side effect.)* must enforce constraints whose violation cannot be repaired by changing the reward.

In the illustrative population, 1,024 tasks produce eight attempts each, or 8,192 attempts. At a 10% reference pass rate, 819.2 are expected successes; 100% true acceptance admits all of them. Of the expected 7,372.8 failures, 2.5% gives 184.32 false accepts. The accepted total is 1,003.52, and 184.32 ÷ 1,003.52 = 18.37%. These are expected counts, not observed fractional candidates. In the bar, the two segments represent those true and false accepts; the rows below it report tampering counts for separate evaluation populations.

![Who enters the accepted set](https://benebsworth.com/study/vol3/17-rlvr/diagrams/accepted-set-and-tampering-runs.svg)

*The illustrative bar divides 1,003.52 expected positive judgments into true and false accepts. The METR lines count runs with observed scoring-script tampering among runs with an editable scoring script, within each stated evaluation or condition.*
Treating 2.5% as the fraction of rewards that are wrong would understate contamination in this low-pass-rate example and could justify training on misleading successes. Independently assess a sample of current rollouts, calculate the accepted-set share, and investigate whether failures reflect missing assertions, compromised scoring, or both. Once the verdict is credible, the next problem is how its single terminal value assigns credit across the attempt.

### Assigning credit before the final edit

A repair agent can correctly diagnose a missed notification on connection return and then introduce a syntax error in its final edit. With a terminal reward, the score-function estimator multiplies the sum of the sampled action log-probability gradients by the same return-minus-baseline coefficient. The failed attempt contributes no reward gradient with a zero baseline. With a positive baseline, both the helpful diagnostic action and the faulty edit get the same negative coefficient. Their contributions can separate statistically over many sampled trajectories whose later outcomes differ.

A state value estimates expected remaining reward from the delivered history under a fixed continuation policy. Conditioning on a chosen action as well gives an action value. Their difference is the action's advantage relative to the available alternatives. Temporal-difference learning estimates credit by using changes in predictions of later outcomes, an answer to the long-horizon credit problem that predates agentic repair. A learned critic can make such estimates cheap at update time, but small prediction errors can swamp the turn-level signal. A process reward can supply feedback at intermediate steps, but its step scores become another proxy to validate. Continuation sampling estimates values directly by restoring selected states and executing independent continuations under the same policy and assessment rule.

Forking exhaustively spends tokens on every possible boundary. For a trajectory of T turns, the remaining suffix lengths sum to 1 + 2 + … + (T−1), so fixed-count forking costs roughly four times as much when the horizon doubles. Selective forks concentrate the measurement at decisions where plausible alternatives diverge or where a tool call changes the state that future actions inherit.

Let the terminal return be R and an independently estimated baseline be b. Each turn’s score-function gradient is multiplied by R − b: a pass gets 1 − b and a failure gets −b. With b = 0.4 those coefficients are +0.6 and −0.4. The **shared trajectory coefficient** *(why it matters: One terminal verdict cannot distinguish the diagnostic command from the final edit within this attempt.)* Statistical separation requires repeated attempts in which the command appears with different subsequent outcomes.

The choice of estimator depends on the available evidence. A terminal baseline reduces variance without observing intermediate quality. A learned critic predicts remaining reward cheaply, but its errors affect turn-level estimates. Process scores add observations whose relationship to the final objective needs validation. **Continuation sampling** *(why it matters: Forked executions spend generation and verifier capacity to estimate prospects at selected states directly.)* It does not require trusting a critic or an intermediate score.

At a fork, restore the repository and tool state, visible conversation and tool results, and the remaining budget appropriate to that boundary. Hold the continuation checkpoint, decoding settings, execution rules and verifier version fixed across the comparison. Draw independent continuations for each fork set and estimate uncertainty for each mean separately; the uncertainty of their difference combines both. A **difference smaller than its sampling uncertainty** *(why it matters: More forks may be needed before the observed ordering can guide a decision.)*

Fork cost depends on remaining work, not just the number of boundaries. High action entropy can flag a choice among several plausible actions; a state-modifying tool call can flag a change inherited by every later action. **A late fork is cheaper** *(why it matters: Its continuations have fewer remaining turns, although it may miss an earlier consequential decision.)*

For an illustrative debugger comparison, run 20 independent continuations at each boundary. One passes before the turn and 12 pass after it, giving rates of 0.05 and 0.60 and a difference of 0.55. The bars label the pass counts out of 20, not percentages. A bounded sample mean with 20 independent draws has standard error at most 0.112; combining two independent sets gives at most √(0.112² + 0.112²) ≈ 0.158. Twice that is about 0.32, below the observed gain. This is an illustrative resolution check, not a guarantee about other states.

Assume the original attempt has 30 turns of 512 tokens. Its generation costs 15,360 tokens. Eight continuations at each of the 29 boundaries cost another 8 × 512 × (1 + … + 29), or 1,781,760 tokens: 1,797,120 total, about 117 times the original. Forking only after turns 10 and 20 costs 15,360 + 8 × 512 × (20 + 10) = 138,240 tokens, nine times the original. Choose the targeted schedule if those boundaries cover the decisions being investigated.

![Passes before and after the debugger turn](https://benebsworth.com/study/vol3/17-rlvr/diagrams/debugger-continuation-values.svg)

*The illustrative fork sets use the same continuation policy with independent draws. The observed 0.55 gain clears the approximate 0.32 resolution threshold for these sample sizes.*
The observed gain supports better prospects at these sampled states under the specified continuation policy and verifier; it does not establish that the diagnostic action helps every trajectory. Treating it as universal could cause a team to reward that action wherever it appears, including contexts where it misleads the repair. Repeat the comparison across representative states and inspect uncertainty and verifier outcomes before promoting a process score. The next step instead compares completed attempts as a group, providing a relative signal without resolving individual turns.

### Turning group contrast into a token update

GRPO compares completed attempts on the same task, sampled by a fixed behavior checkpoint with matching decoding and execution settings. For the three repair verdicts [0, 1, 0], the group mean is 1/3 and the population standard deviation is √(2/9), about 0.471405. Subtracting the mean and dividing by the dispersion gives approximately [−0.707107, +1.414214, −0.707107], treating the stabilizer as negligible in this calculation. The stabilizer keeps division defined when dispersion is zero. The coefficients sum to zero, and every sampled policy token in an attempt receives that attempt's scalar. The group supplies the baseline a learned critic would otherwise have to estimate. It supplies no turn-level credit.

**Eq 2 · Group-relative advantage coefficient**
$$
\hat{A}_i = \frac{R_i - \bar{R}}{\sigma_R + \varepsilon}, \qquad \bar{R} = \frac{1}{G}\sum_{j=1}^{G} R_j
$$

A lone pass in a group of 16 has a mean reward of 0.0625. Ignoring the stabilizer, its coefficient is √15 ≈ 3.87 and each failure gets −1/√15 ≈ −0.26. With a lone failure the signs reverse. A false accept on a hard task can therefore receive the strongest positive coefficient precisely when genuine passes are scarce. The normalization compares outcomes within the group, regardless of how the verdict was produced.

**Eq 3 · Lone-pass amplification**
$$
\hat{A}_{\text{lone}} = \frac{1 - 1/G}{\sqrt{G-1}/G + \varepsilon} \longrightarrow \sqrt{G-1} \quad (\varepsilon \to 0)
$$

For each sampled token, the clipped surrogate uses the ratio of current policy probability to recorded behavior probability on the delivered prefix. It takes the smaller of the raw ratio times the coefficient and the clipped ratio times the coefficient. A positive coefficient stops gaining reward incentive above 1+ε, and a negative coefficient stops gaining from further probability decreases below 1−ε. This is the clipped update mechanism inherited from PPO. PPO can also use a verifier for rewards. GRPO changes where the baseline comes from. An additional reference-policy term uses a separate ratio r of reference to current token probability and the penalty r−log(r)−1, which is nonnegative and equals zero at r=1.

Averaging by each attempt's sampled length changes the local weight of otherwise identical token losses. At the start of the update, a token in a 128-token failure receives 32 times the scalar weight magnitude of one in a 4,096-token failure with the same coefficient. That creates pressure to spread failure over more tokens. A constant divisor shared across attempts removes this dependence of per-token weight on the attempt's own length.

**Eq 4 · Per-token length coefficient**
$$
w_{i,t} = \frac{\hat{A}_i}{N_i}
$$

The repair group’s squared deviations are 1/9, 4/9 and 1/9. Their sum divided by three gives population variance 2/9. GRPO uses **population dispersion with a stabilizer** *(why it matters: A sample standard deviation would rescale the coefficients, while a non-negligible stabilizer reduces their magnitudes and keeps division defined at zero dispersion.)* Rewards and coefficients stay fixed during the update. The **trajectory-wide scalar** *(why it matters: It ranks the completed attempt against its peers rather than judging each token’s contribution.)* is attached to every sampled policy token in that attempt.

For a binary group of size G with one pass, the mean is 1/G and the population standard deviation is √(G − 1)/G. Ignoring the stabilizer, the pass receives √(G − 1), while each failure receives −1/√(G − 1). Check the provenance of a **rare positive verdict** *(why it matters: A false accept receives the same amplified coefficient as a real pass, so an isolated verifier matters before training.)*

For a sampled token, the **behavior and reference ratios** *(why it matters: The current-to-behavior ratio enters the clipped reward surrogate, while the reference-to-current ratio enters the separate regularization penalty.)* have different jobs. With ε = 0.2, a positive coefficient uses effective ratios 0.8, 1.0 and 1.2 when the actual behavior ratios are 0.8, 1.0 and 1.3 respectively. A negative coefficient uses 0.8, 1.0 and 1.3 for actual ratios 0.7, 1.0 and 1.3. This **sign-dependent saturation** *(why it matters: The reward term stops gaining above the upper bound for positive coefficients and below the lower bound for negative ones.)* does not constrain movement equally in both directions.

Trust-region methods constrain a policy step through divergence; PPO instead uses a clipped surrogate. Generalized advantage estimation balances reliance on value predictions against subsequent returns, trading bias against variance. GRPO changes baseline estimation by using sibling outcomes.

For loss normalization, a **shared divisor** *(why it matters: Tokens with the same coefficient receive the same scalar weight regardless of their attempts’ lengths.)* removes the per-attempt length dependence. Per-attempt averaging instead divides that weight by each attempt’s own length. Monitor lengths separately for passes and failures to detect whether failed attempts are becoming longer.

![One repair pass, three signed coefficients](https://benebsworth.com/study/vol3/17-rlvr/diagrams/repair-group-signed-coefficients.svg)

*The completed repair group has mean 0.333333 and population dispersion 0.471405. The signed distances from zero show the scalar assigned to every sampled token in each trial.*
The coefficient display places zero on the vertical line: rl_trial_02 lies at +1.414214 and its failed peers each lie at −0.707107. These are computed from the three verdicts with a negligible stabilizer, not measurements of individual edit quality.

For an illustrative repeated optimizer step, take ε = 0.2 and a current-to-behavior ratio of 1.30 for a token in rl_trial_02. The raw reward term is 1.30 × 1.414214 ≈ 1.8385; the clipped term is 1.20 × 1.414214 ≈ 1.6971. The surrogate takes the smaller value, before reference regularization and averaging, so further increases in this token’s ratio do not improve that reward term.

A saturated token term does not certify the size of the complete checkpoint update: other tokens, reference regularization and optimizer steps still contribute. Assuming clipping is a global guarantee could lead an operator to release an overly changed policy without checking it. Measure policy divergence and held-out behavior across the resulting checkpoint, and adjust update settings if those checks exceed the team’s limits. Group construction also determines whether any contrast exists, making the cost of obtaining mixed outcomes the next budgeting decision.

### Budgeting for groups that contain both outcomes

A group in which every verdict is the same has zero reward contrast. Centering gives every rollout a zero coefficient, so the group has no reward gradient even though inference, environment execution, and assessment have already consumed capacity. A separate reference term can still contribute. If attempts on a task are independent and share a pass probability p, a group of G has contrast with probability q = 1−p^G−(1−p)^G. At a 10% pass rate, groups of two have contrast only 18% of the time. At a 5% pass rate, groups of eight are silent about 66% of the time.

The budget metric is G/q rollouts per expected informative group. On the illustrative 5%-pass mix, doubling G from 8 to 16 increases the chance of contrast from about 0.34 to 0.56, while raising cost from 23.8 to 28.6 rollouts per informative group. Sampling tasks near a 50% pass rate instead gives about 0.99 contrast and 8.1 rollouts per informative group at G=8, about 2.9 times fewer than the hard baseline. That curriculum changes the tasks that supply the update. Its task mixture must be logged so a later reward gain can be interpreted.

**Eq 5 · Cost per informative group**
$$
\begin{aligned} P_{\text{contrast}} &= 1 - p^{G} - (1-p)^{G} \\ C_{\text{info}} &= \frac{G}{P_{\text{contrast}}} \end{aligned}
$$

For a fixed task and group size, silence occurs in two mutually exclusive ways: every attempt passes, with probability p^G, or every attempt fails, with probability (1−p)^G. Their sum is the silence probability; subtracting it from one gives the chance of contrast. Apply this model within a task or comparable difficulty band, where the common pass probability is meaningful. **Compare predicted and observed contrast** *(why it matters: A persistent gap can reveal correlated attempts or unequal pass probabilities.)*

With 512 illustrative tasks, eight attempts each and 30 turns of 512 generated tokens per attempt, generation costs 62,914,560 tokens. At a 5% within-task pass rate, q is about 0.3366, so about 172 groups are expected to contain both outcomes. The first bar labels that case as 23.8 rollouts per informative group; the second increases group size to 16, while the third keeps eight attempts but changes the task mix to a 50% pass rate. **Price an informative group** *(why it matters: A higher chance of contrast per group can still require more capacity per informative group.)* If attempts have different lengths, total their generated tokens or assessment seconds and divide by the number of informative groups instead of treating every rollout as equally expensive.

![Cost per group with reward contrast](https://benebsworth.com/study/vol3/17-rlvr/diagrams/rollouts-per-informative-group.svg)

*These are expectations under illustrative independent rollouts. The two 5% rows change group size. The 50% row changes the task mixture while keeping eight attempts per task.*
A rising fraction of mixed-verdict groups alone does not establish improved efficiency: the larger groups may have consumed more rollout capacity. Compare observed resource use per informative group with the model, then investigate departures by task and difficulty. Record **the task and difficulty mixture** *(why it matters: A reward gain after shifting toward easier tasks cannot by itself establish improvement on the original workload.)* Log group size, contrast and rollout cost alongside that mixture. The next requirement is preserving the sampled actions well enough to use any contrast the group supplies.

### Reconstructing the actions the policy sampled

In rl_trial_01, a test call returns a truncated failure log that the policy uses to propose a patch on turn 2. By turn 4, compaction has replaced earlier diagnostic context with a summary. Turn 2 was sampled on the prefix that contained the truncated log. Even a transcript that preserved the same visible text could retokenize differently because byte-pair encoding merges can change at segment boundaries. Each invocation must record the delivered input token IDs, sampled output token IDs, behavior log probabilities, checkpoint version, and sampling configuration at execution time.

The loss scores only tokens sampled by the policy. Prompts, tool responses, and runtime-inserted summaries supply conditioning context. A malformed sampled tool call remains a scored action because the policy chose it and received its consequences. That is a different decision from masking inadmissible imitation targets in a curated supervised record.

The collector also needs an explicit stopping reason. A declared turn budget exhausted by an unsuccessful policy is a valid task failure. Node preemption or a verifier crash leaves the outcome censored. Treating those events as failures charges infrastructure faults to the policy, while silently dropping them can bias the sample toward shorter or easier attempts. Record censoring and investigate its relationship to task and trajectory characteristics. Turn caps, compaction, truncation, and refusal behavior form part of the task contract. Changing those rules for deployment changes which policy behaviors can succeed.

To score the turn 2 patch, feed the saved turn 2 input IDs followed by its saved output IDs. Teacher forcing evaluates each output token conditioned on that input and the preceding sampled output tokens. The current policy's chosen-token log probability, compared with the recorded behavior log probability for the same token and conditioning state, supplies the update ratio. **Use the delivered prefix** *(why it matters: A later summary would score the patch under a state the policy did not see when it chose it.)*

Suppose the patch contains a malformed tool call. Its sampled syntax remains in the scored continuation; the tool's rejection is supplied context for the next invocation. **Follow token ownership** *(why it matters: Scoring runtime text as an action would assign the policy credit or blame for tokens it did not choose.)*

![Compaction changes a later input](https://benebsworth.com/study/vol3/17-rlvr/diagrams/saved-prefixes-around-compaction.svg)

*The schematic shows the recorded inputs and outputs of two calls in rl_trial_01. The turn 4 summary cannot recover the input IDs that conditioned the turn 2 patch.*
For the illustrative rl_trial_01, retrieve turn 2's input IDs, patch output IDs and behavior log probabilities, and score that continuation against its recorded prefix. Turn 4's summary belongs to a later call and cannot recover the earlier input IDs. If the invocation record is missing, mark those tokens unusable for the token-level update and count the lost data. If the host was preempted before assessment, record a censored outcome instead of inventing a verdict.

A final transcript can look complete while presenting a different conditioning history, producing ratios for decisions the policy never made. Check invocation boundaries and saved IDs against collector records; repair collection rather than retokenizing the exported transcript. **Classify the stopping reason** *(why it matters: A declared budget exhaustion is a task failure, while preemption or verifier failure leaves the result unknown.)* Track censored runs by task and duration, and verify that retries use the original collection contract; otherwise retries can change the sample. Replay held-out tasks under the intended turn cap, truncation, compaction and refusal rules. **Match the interaction contract** *(why it matters: A policy that succeeds only with training-time context or budgets may fail after deployment.)* With actions and outcomes properly recorded, the verifier itself must still be protected and its repeated checks costed.

### Protecting the verdict and pricing repeated checks

The repair controller binds the candidate artifact to its rollout ID and base source revision. It admits a source-only diff and applies it to a fresh copy of pool_fixture_v1. The candidate executes under separate limits, with the acceptance suite, assessment authority, and verdict store beyond its reach. The authoritative verdict is issued and recorded by the controller. A separate checkout alone provides insufficient isolation if candidate code shares a process or privileges with the grader. The work done inside the exploratory sandbox can inform the policy without carrying authority into assessment.

Isolation protects verdict integrity. Nondeterminism still affects what an isolated verifier observes. If independent trials of a fixed candidate have single-trial pass probability p, requiring all m trials to pass accepts it with probability p^m. In the illustrative protocol, three trials cut an incorrect candidate's acceptance probability from 0.2 to 0.008. A correct candidate that passes each trial with probability 0.98 is falsely rejected 1−0.98³ = 5.88% of the time. Across 16 independently assessed incorrect candidates with one trial each, the probability of at least one false pass is 1−0.8^16 ≈ 97.2%. Repeating a systematically incomplete check can still accept the same defective behavior every time.

**Eq 9 · All-pass repeated verification**
$$
\Pr(\text{accept}) = q^{M}, \qquad \Pr(\text{false\ reject}) = 1 - p^{M}
$$

With three trials and early stopping on rejection, the expected number of trials for a fixed candidate is 1+p+p². That is 1.24 for the incorrect candidate and 2.94 for the correct one. Across heterogeneous candidates, using the mean p inside that expression underestimates average demand by Var(p), because E[p²] = E[p]² + Var(p). Provisioning needs the trial-count distribution under the current mix, especially as more candidates survive to the final trial.

The assessment boundary moves a patch, not an exploration environment. The controller checks that the artifact names the expected base revision and changes only permitted source files, then applies it to a fresh fixture. **The admitted source diff** *(why it matters: Only the permitted patch crosses into assessment; its exploration tools and state do not gain assessment authority.)* The patched application remains untrusted when executed: the controller enforces its resource limits, while protected tests and the verdict store stay outside its reach. Candidate output and exit status are evidence for the harness, not authority to publish a result.

A protected verdict can still be wrong. Compare repeated results with independently classified reference patches: changing results for the same patch suggest nondeterminism, while a defect that consistently passes calls for a coverage investigation. An unexpected verdict-store write or altered runner points instead to **compromised assessment authority** *(why it matters: Repetition cannot repair a path that lets candidate code influence the authoritative result.)* Vary scheduling and test order to expose instability, and version any suite change so earlier rewards remain auditable.

The p³ calculation requires **independent trials** *(why it matters: Shared state or a persistent environmental fault can make three outcomes move together and invalidate the product.)* Independence across candidates is a separate assumption behind the group-level false-pass calculation. Estimate both kinds of dependence rather than treating repeated invocations as automatically independent.

![The source diff crosses the assessment boundary](https://benebsworth.com/study/vol3/17-rlvr/diagrams/source-diff-to-protected-verdict.svg)

*The controller applies the admitted diff to a fresh fixture and writes the authoritative repair_accept_v1 verdict. Candidate execution cannot access the protected tests or the verdict store.*
For an illustrative independently classified set, take per-trial pass rates of 0.20 for incorrect patches and 0.98 for correct patches. With three independent trials required, the acceptance rates are 0.20³ = 0.008 and 0.98³ = 0.941192. Thus 0.8% of the incorrect population is accepted, while about 5.88% of the correct population is rejected.

For capacity, every candidate reaches trial one, a fraction p reaches trial two, and p² reaches trial three. A passing-heavy population with p = 0.98 therefore needs 1 + 0.98 + 0.98² = 2.9404 trials per candidate on average. Combine observed repeat counts with trial durations and concurrency limits; **late-trial survivors** *(why it matters: Candidates likely to pass consume almost the full three-trial budget, so a failing-heavy average can understate future demand.)* Before adopting the rule, measure both error rates and dependence on reference patches.

A positive result establishes what the protected controller recorded, not that the patch is correct in every environment. If known-invalid patches pass consistently, add or repair checks for the missed behavior; if repeated outcomes disagree, investigate the harness and quarantine persistent flakes under a versioned suite revision. Treat candidate timeouts or crashes within the declared rules as failures, but keep host or grader failures unresolved and separately visible. These distinctions preserve usable reward evidence for the next question: whether training on that evidence produces varied, effective repair behavior.

### Diagnosing lost exploration, verbose failure, and apparent recovery

A rising training reward can accompany collapsing diversity on the tasks the policy still fails. For a positively weighted token under symmetric clipping with ε=0.2, the upper reward incentive saturates at 1.2 times its behavior probability. At a behavior probability of 0.90, the threshold is 1.08 and lies beyond the feasible probability range. At 0.01, it lies at 0.012, leaving only 0.002 in absolute probability before saturation. Persistent winners can consolidate while rare alternatives gain little room. The agent can then produce repetitive actions and zero-contrast groups. Clip-higher uses a wider upper ratio band to give positively weighted rare tokens more room. Validate its effect with entropy on comparable prefixes, diversity of actual tool decisions, group contrast, and update stability.

Length can increase when a valid repair requires more testing, when long failures are favored by per-rollout normalization, or when censoring changes the observed population. Measure lengths, tool calls, and time by outcome on a fixed task mix, and include censored episodes in collection accounting. To assess recovery, introduce a controlled perturbation and check whether the agent corrects its tool execution and reaches the intended state at a matched budget. The reconsideration text reported in DeepSeek-R1-Zero is an observation about generated responses. In an agent with tools, recovery needs execution evidence.

For a sampled token with positive weight, the ratio compares its new probability with its behavior probability on the same prefix. The upper clip limits the objective's incentive beyond the ratio threshold; it does not prohibit the probability from moving farther. **Whether the clip can bind** *(why it matters: The threshold must lie at or below probability one to be reachable by that token.)* A wider upper band increases the absolute distance to that threshold in proportion to the behavior probability, so compare changes on fixed prefixes rather than assuming equal gains across tokens.

Token entropy and tool behavior expose different resources for exploration. Entropy measures uncertainty in a next-token distribution; distinct tokens can still produce the same repair strategy. Track **actual tool decisions** *(why it matters: Repeated commands or edits can reveal strategic collapse even when token-level variation remains.)* Compare them on the same unsolved tasks alongside group contrast and update stability before attributing a reward change to better exploration.

For cost, retain passed, failed, and censored episodes in collection accounting and report generated tokens, calls, and elapsed time by outcome. **Outcome-conditioned length** *(why it matters: An increase in the overall average may come from a changed outcome mix rather than more work within each outcome.)* Match the task mix and inspect expensive failures separately from successful additional testing.

Consider an illustrative held-out repair fixture that injects one transient version conflict. Run both checkpoints with the same seeded perturbation, sampling settings, turn budget, token budget, and execution limits. Define **recovery as a verified sequence** *(why it matters: A correction counts only when the agent refreshes stale state, makes a corrected call, and passes the protected check.)* Record how often each step and the complete sequence occur across comparable attempts.

If the candidate produces more reconsideration text but the corrected-call rate is unchanged, that observation alone does not establish improved recovery. Compare verified completion rates and their uncertainty at the matched budget before deciding whether the checkpoint helps.

A 20% upper ratio band is not 20 percentage points of headroom. In the diagram, the horizontal coordinate is behavior probability and the vertical coordinate is the new probability at the clip threshold; the dashed segment exceeds the ceiling of one. A dominant token can therefore remain unsaturated by this clip while a rare token reaches its threshold after a small absolute increase.

If reward rises while failed tasks repeat the same calls, inspect decision diversity and group contrast on those tasks before widening the band. If failures also consume more time, use the outcome breakdown to size the rollout and assessment pipeline for the work actually collected.

![Where a positive token meets the upper clip](https://benebsworth.com/study/vol3/17-rlvr/diagrams/positive-clip-versus-probability-ceiling.svg)

*Illustrative ε=0.2. The clip threshold is 1.2 times behavior probability. The dashed segment lies beyond the feasible probability ceiling.*
### Sizing the rollout and assessment pipeline

Each rollout needs a pinned fixture, dependencies, and a reset condition that removes state left by other candidates. In the illustrative environment, 20 turns at 0.12 seconds of inference plus 0.08 seconds of tool work, followed by 0.5 seconds of final work, give 4.5 seconds of useful work per slot cycle. A 3.5-second cold reset produces an 8.0-second cycle with 56.25% useful work. Restoring a snapshot in 0.015 seconds produces a 4.515-second cycle with 99.67% useful work. At 256 continuously used slots, the respective capacities are 115,200 and about 204,120 episodes per hour. Accelerating reset about 233-fold improves total slot capacity about 1.77-fold because the rest of the work remains in the cycle.

**Eq 6 · Environment slot cycle time**
$$
T_{\text{cycle}} = H\,(t_{m} + t_{t}) + t_{a} + t_{r}
$$

A synchronous complete-group reservation can hold all four slots until the last member finishes. For finish times of 0.2, 2.1, 4.2, and 16.8 seconds, the group occupies 67.2 reserved slot-seconds and uses 23.3 of them. About 65% of reserved capacity is idle. Asynchronous collection releases slots as individual members finish while retaining their grouping metadata for training. It introduces policy staleness because the learner can advance before all members are ready for admission. Estimate version lag from time between sampling and admission divided by optimizer step time when steps are regular. Enforce the gate using recorded versions. In the illustrative timeline, lag-1 and lag-2 arrivals are admitted and the long lag-4 arrival is excluded.

**Eq 7 · Policy staleness bound**
$$
\Delta\mathrm{ver} = \mathrm{ver}_t - \mathrm{ver}_{\text{behaviour}} \approx \left\lfloor \frac{T_{\text{admit}}}{T_{\text{step}}} \right\rfloor
$$

Assessment queues spend the same freshness budget as rollout execution. Little's law sizes average busy verifier capacity as arrivals per second times mean service time per trajectory. At 512 trajectories every 16 seconds and eight seconds per trial, one trial per trajectory requires 256 busy workers in steady state. Three trials per trajectory require 768 busy workers, or 960 provisioned slots at an 80% load target. With early stopping, size from total observed trial service per candidate and measure burst queueing and admission ages. A steady-state mean cannot establish that a burst will clear within the lag cutoff.

**Eq 8 · Verifier pool utilization**
$$
\rho = \frac{\lambda\, M\, \tau}{W}
$$

An environment slot is the resource being cycled: it runs a candidate against a fixture, completes final work, and restores the starting state before taking another candidate. Shortening reset recovers only the time previously spent resetting; inference, tool work, and final work remain fixed. The projected fleet rate also assumes those shared services can sustain the resulting traffic. Before counting the gain, **compare restored and clean fixtures** *(why it matters: A fast restore is useful only if it gives the next candidate the intended starting state.)* Check processes, credentials, pending operations, disk changes, and external side effects; a disk snapshot alone does not undo an external write.

A training group is a set of related trajectory records, not a requirement to occupy slots together. **Release each slot on completion** *(why it matters: The scheduler can run new work while the group waits for its remaining rewards.)* Keep the group ID, planned membership, behavior version, trajectory, and verification status in a bounded buffer. Apply backpressure if records or bytes accumulate faster than the verifier and learner can consume them.

The freshness clock runs through execution, verification, and queueing. At admission, **compare recorded checkpoint versions** *(why it matters: The actual version difference enforces the lag limit even when optimizer steps are irregular.)* Log exclusions and compare them by task, outcome, duration, and behavior version: a gate that disproportionately removes long attempts changes the population reaching training.

For the illustrative verifier workload, 512 arrivals per 16 seconds give 32 trajectories per second. Three eight-second trials require 24 worker-seconds per trajectory, so the offered load is 32 × 24 = 768 busy-worker equivalents. A pool of 768 slots would therefore have no steady-state headroom. **Provision for load** *(why it matters: Busy-worker demand excludes the spare slots needed to absorb variation and keep queues manageable.)* At an 80% target, 768 / 0.8 = 960 slots; that target is a sizing assumption, not a guarantee that bursts clear in time.

In the upper panel, each green bar is execution on one reserved slot, and the common right edge is the 16.8-second barrier. Adding the four finish times gives 23.3 executing slot-seconds; four slots held for 16.8 seconds reserve 67.2, leaving 43.9 idle. The lower panel labels version lag at admission: the illustrative lag-1 and lag-2 records pass the gate, while the lag-4 record does not. These are separate clocks; reducing the barrier does not itself make a record fresh.

If checks stop after an early failure, **measure actual trial service** *(why it matters: The current mix of outcomes determines how much verifier work candidates consume.)* Sum trial service per candidate, including late trials, and use its observed mean for capacity estimates. Exercise 512-arrival bursts and record queue delay and admission lag as well as busy share.

![Slot reservations and policy freshness run on different clocks](https://benebsworth.com/study/vol3/17-rlvr/diagrams/slot-barrier-and-policy-lag.svg)

*The upper panel shows how the illustrative synchronous cohort strands about 65% of its reserved slot time. The lower panel shows the illustrative admission decisions at policy lags 1, 2, and 4.*
If snapshot restores raise slot throughput but admitted groups do not rise comparably, inspect group completion times, verifier queue delay, and version-lag exclusions before buying more rollout capacity. A rise in exclusions among long-running tasks or one outcome is evidence that the gate may be selecting the training data, not merely saving compute. Adjust capacity or the collection protocol and remeasure the admitted population. The next decision is whether the groups that do reach the learner provide trustworthy update evidence and whether the resulting checkpoint earns release.

### From a repair update to a production decision

The repair update starts with rl_trial_01, rl_trial_02, and rl_trial_03, freshly sampled from trained_policy_v1 on pool_repair_01 against pool_fixture_v1. In [0, 1, 0], the positive verdict belongs to rl_trial_02. Its source-only diff was applied to a fresh fixture and passed the protected repair_accept_v1 assessment. The three invocation records and their behavior versions determine whether those outcomes can be assigned to the sampled actions. Once the group is admitted, GRPO gives the passing trajectory about +1.414214 and each failed peer about −0.707107. The calculation supports a preference within this group. A checkpoint produced from it still has to pass a separate release evaluation.

Promoting a checkpoint to the internal collection fleet establishes that it can collect the next batch under the training contract. Production promotion requires held-out fixtures run under the deployment contract. Report pass@1 for single-attempt reliability, pass@k at a large k for whether broad sampling reaches a solution, and pass^k for whether all k attempts succeed. Fix the task population, execution budgets, sampling protocol, and acceptance rule for the comparison. An increase in pass@1 with similar large-k pass@k is consistent with concentrating probability around solutions that the base policy already reaches. To test for a change in reach, compare per-fixture coverage at matched broad-sampling budgets and quantify uncertainty on the tasks where only one checkpoint appears to solve the problem.

Human-comparison reward models made preferences available as optimization signals and exposed the gap between improving a proxy and improving held-out outcomes. Executable checks make outcome assessment repeatable for repair tasks, while leaving coverage and runtime enforcement as engineering obligations. The repair case closes with four separate pieces of evidence: the protected verdict, the recorded behavior, the computed update, and the held-out release result.

Follow rl_trial_02 across the boundary: the controller applies its source-only diff to a fresh fixture and owns the protected tests and result path. A reachable or modified scorer would invalidate the pass as evidence. A crashed verifier leaves an unresolved result, not a failed repair. Under the declared complete-group rule, **admit the original group only when every member is resolved and eligible** *(why it matters: A stale or unresolved member prevents this update rather than silently changing its baseline.)* Reconstruct each invocation from its delivered prefix, sampled tokens, behavior probabilities, sampling configuration, and checkpoint version. Missing or inconsistent records prevent a faithful update even if the verdicts are sound.

The signed coefficients then favor the passing member relative to its peers; they do not establish held-out improvement. **Gate collection and production separately** *(why it matters: A checkpoint fit to collect another training batch has not yet demonstrated deployment performance.)* Pin task groups, budgets, sampling, and acceptance rules before comparing checkpoints. Preference models supply a learned proxy for human comparisons, executable checks supply outcomes for conditions they test, and process supervision assesses intermediate work. Each can miss aspects of the intended task, so independent evaluation must probe those gaps.

For an illustrative single-attempt deployment, run both checkpoints on the same held-out repair fixtures with the production turn cap and acceptance rule. Use the same attempt bank and task weighting when computing the metrics. **Select the metric for the decision** *(why it matters: Pass@1 addresses one-shot reliability, while broad-sampling pass@k and pass^k address reach and repeated success.)* If pass@1 improves and large-k pass@k stays similar at matched sampling budgets, compare the one-shot result with the release threshold and describe the observed gain as reliability. Inspect per-fixture coverage and uncertainty before claiming that the candidate can solve new cases.

![Evidence gates from repair attempts to production](https://benebsworth.com/study/vol3/17-rlvr/diagrams/repair-update-to-release-gate.svg)

*The passing coefficient is relative evidence within an eligible group, not a guarantee of production readiness.*
A higher training-verifier reward can reflect a genuine repair or a verifier gap. Treating it as release proof could promote a checkpoint that regresses on unseen failures. Test known incorrect patches against the verifier and inspect held-out results for recovery, transfer, and unresolved outcomes. **Require matched evidence for expanded reach** *(why it matters: Aggregate coverage alone can conceal different fixtures solved by each checkpoint.)* Investigate per-fixture differences under the same broad-sampling budget; promote only if the predetermined production criteria are met.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Expected score-function term | E[∇ log π(a \| history)] = 0, for actions sampled from π under the usual differentiability assumptions | An action-independent baseline contributes zero to the expected on-policy gradient. |
| False share of accepted outcomes | (1−p)f / [pt + (1−p)f], when the denominator is nonzero | Convert reference pass rate p, true-acceptance rate t and false-acceptance rate f into the fraction of positive verdicts that are false accepts. |
| Standard error of a difference of independent bounded sample means | At most 0.5 × √(1/n₁ + 1/n₂), for independent samples bounded between 0 and 1 | Check the scale of sampling uncertainty when comparing two continuation pass rates. |
| Group-relative coefficient | (Rᵢ − mean R)/(population standard deviation + positive stabilizer) | Compute each admitted rollout’s fixed coefficient from its group’s rewards. |
| Expected rollouts per informative group | G / [1−p^G−(1−p)^G], assuming independent attempts with common pass probability p and nonzero contrast probability | Compare expected rollout capacity required per group with both outcomes. |
| Chosen-token probability ratio | exp(current log probability − behavior log probability), for the same sampled token and conditioning state | Form the per-token policy update ratio from comparable probability records. |
| Expected trials with early rejection | 1 + p + p² trials per candidate for three independent trials with fixed per-trial pass probability p | Estimate assessment demand for a candidate population before incorporating trial durations and concurrency. |
| Upper clip threshold for a positively weighted token | New probability = (1 + ε) × behavior probability, on the same prefix | Check whether the threshold is reachable below the probability ceiling and compare absolute headroom. |
| Steady-state mean busy verifier capacity | Arrival rate (trajectories/s) × mean verifier service (worker-seconds/trajectory) = busy workers | Estimate average demand; divide by the target load for provisioned slots and measure burst queueing separately. |
| Group-relative coefficients for the stated rewards | [0, 1, 0] → approximately [−0.707107, +1.414214, −0.707107] under the stated normalization | Interpret the direction and relative magnitude of the admitted group's update signal. |

## Glossary

- **Policy**: A parameterized distribution over actions conditioned on the history delivered to the agent.
- **Rollout**: One sampled interaction with a task environment, including actions, observations, and its stopping outcome.
- **Behavior policy**: The checkpoint and sampling configuration that generated the recorded actions.
- **Terminal reward**: A scalar assigned at a valid end of an episode. Here it is the protected binary verdict.
- **False-acceptance rate**: The share of reference-assessed failures that the verifier accepts.
- **False share of accepts**: The share of positive verifier judgments that fail the independent reference criterion.
- **Baseline**: An expected return used to center sampled returns before estimating an update.
- **Advantage**: An action or outcome's expected return relative to a baseline. GRPO uses a standardized within-group outcome as its trajectory coefficient.
- **Continuation sampling**: Estimating remaining return by executing independent continuations from a restored state.
- **GRPO**: Group relative policy optimization, which builds trajectory coefficients from an outcome group and applies a clipped token-level policy objective.
- **Zero-contrast group**: A group with identical terminal rewards, so every centered reward coefficient is zero.
- **Reference policy**: A comparison policy used to regularize how far the current distribution moves.
- **Censored rollout**: An attempt whose intended terminal outcome is unobserved because an external interruption prevented valid completion or assessment.
- **All-pass rule**: A repeat-assessment rule that accepts a candidate only if every required trial passes.
- **Policy staleness**: The version gap between the behavior policy that sampled an action and the learner when the action is admitted.
- **pass@1**: The probability that one attempt succeeds under the specified task and sampling protocol.
- **pass@k**: The probability that at least one of k attempts succeeds under the specified protocol.
- **pass^k**: The probability that all k attempts succeed under the specified protocol.

## → Ben's world

- Audit accepted patches against independent criteria at the current policy pass rate. Use the resulting conditional error rates and the accepted-set composition to choose which verifier defects to address first.
- Choose continuation fork points by estimating remaining generation cost and the resolution needed to separate consequential diagnostic or editing decisions.
- Choose group size and task difficulty using observed rollouts, tokens, and verifier seconds per informative group. Preserve the sampled task mixture with each result.
- Reconstruct a training batch from invocation records and compare its token masks and behavior probabilities with what the collection runtime delivered.
- Load-test snapshot reuse, asynchronous collection, and repeated assessment together. Measure how queue wait and group completion affect the distribution of policy lag at admission.
- Set a production gate around held-out first-attempt success, broad-sampling coverage, and repeated reliability under the actual serving contract.

## Open questions

- At the next checkpoint's pass rate, which assertions and concurrency conditions account for the most false accepts under an independent repair audit?
- Which fork triggers predict action-level value changes often enough to justify their generation cost on long repair episodes?
- How dependent are verification outcomes across repeats from clean restores, and which repetition protocol meets both error and capacity limits under that dependence?
- How much of the observed zero contrast is explained by task difficulty, and how much by correlated attempts from a policy that repeats the same tool strategy?
- Which fixtures or outcomes become underrepresented under the production lag gate once sandbox and assessment queues are loaded?
- At matched broad-sampling and execution budgets, on which held-out fault families does the updated checkpoint expand the set of reachable repairs?


---

## Key equations

**Eq 1 · False-accept share of the reward**

$$
\Pr(F \mid V^{+}) = \frac{(1-p)\,f}{p\,t + (1-p)\,f}
$$

*The fraction of rewarded rollouts that actually fail the task criterion. With a 10% pass rate, a verifier accepting every true pass (t = 1) and only 2.5% of failures still produces a reward stream in which 18.4% of positive judgments are false accepts: 184.32 false against 819.2 true in a batch of 8,192 rollouts. The share is set as much by the policy's pass rate as by the verifier's error rate, and it approaches one as passes become rare.*

**Eq 2 · Group-relative advantage coefficient**

$$
\hat{A}_i = \frac{R_i - \bar{R}}{\sigma_R + \varepsilon}, \qquad \bar{R} = \frac{1}{G}\sum_{j=1}^{G} R_j
$$

*GRPO replaces a learned critic with the group itself: each rollout's terminal reward minus the group mean, divided by the group's population dispersion. For repair verdicts [0, 1, 0] the mean is 0.333333 and the dispersion 0.471405, giving coefficients [−0.707107, +1.414214, −0.707107] that sum to zero. Every sampled token in a rollout receives that rollout's scalar.*

**Eq 3 · Lone-pass amplification**

$$
\hat{A}_{\text{lone}} = \frac{1 - 1/G}{\sqrt{G-1}/G + \varepsilon} \longrightarrow \sqrt{G-1} \quad (\varepsilon \to 0)
$$

*When exactly one rollout in a group of G passes, its coefficient approaches the square root of G−1: 1.41 in a group of 3, 3.87 in a group of 16. The rarer the success, the harder the update pushes, which is why a false or flaky pass on a hard task — often the group's only pass — collects the largest coefficient in training.*

**Eq 4 · Per-token length coefficient**

$$
w_{i,t} = \frac{\hat{A}_i}{N_i}
$$

*Under per-rollout averaging, each token carries the rollout's coefficient divided by its token count. A concise 128-token failure absorbs a per-token penalty 32 times heavier than a 4,096-token failure carrying the same coefficient, so the objective systematically rewards verbose failure and concise success. A constant group-wide divisor removes the distortion.*

**Eq 5 · Cost per informative group**

$$
\begin{aligned} P_{\text{contrast}} &= 1 - p^{G} - (1-p)^{G} \\ C_{\text{info}} &= \frac{G}{P_{\text{contrast}}} \end{aligned}
$$

*A group carries reward gradient only when it contains both outcomes. Groups of 8 on a 5%-pass task are silent 66% of the time, costing 23.8 rollouts per informative group. Doubling the group to 16 raises contrast but costs more at 28.6; targeting difficulty near a 50% pass rate costs just 8.1 — a saving of about 2.9 times, at the price of changing the task mixture.*

**Eq 6 · Environment slot cycle time**

$$
T_{\text{cycle}} = H\,(t_{m} + t_{t}) + t_{a} + t_{r}
$$

*A serial slot's cycle is the horizon times per-turn inference plus tool time, plus assessment, plus reset. With 20 turns at 0.12 s inference and 0.08 s tools plus 0.5 s assessment, useful work is 4.5 s per cycle. A 3.5 s cold reset gives an 8.0 s cycle at 56.25% useful work; a 15 ms snapshot restore gives 4.515 s at 99.67% — accelerating reset 233-fold improves capacity only 1.77-fold, Amdahl's law at the slot.*

**Eq 7 · Policy staleness bound**

$$
\Delta\mathrm{ver} = \mathrm{ver}_t - \mathrm{ver}_{\text{behaviour}} \approx \left\lfloor \frac{T_{\text{admit}}}{T_{\text{step}}} \right\rfloor
$$

*The version lag between the policy that sampled a rollout and the policy being trained, approximated by admission age over step time. Long agent rollouts are precisely the trajectories most prone to severe staleness, so a strict discard bound systematically filters hard problems out of training. Engineers can shrink the numerator — generation, tool-wait, verification, buffer, and ingestion delays — rather than loosening the bound.*

**Eq 8 · Verifier pool utilization**

$$
\rho = \frac{\lambda\, M\, \tau}{W}
$$

*Little's law applied to the assessment pool: arrival rate times per-trajectory worker-second demand over provisioned workers. At 32 trajectories per second with three 8-second trials each, demand is 768 worker-equivalents; provisioning 960 slots lands the pool at an 80% utilization target with headroom for bursts. Stop-on-first-rejection substitutes the expected executed trial count, weighted by the candidate-quality mixture.*

**Eq 9 · All-pass repeated verification**

$$
\Pr(\text{accept}) = q^{M}, \qquad \Pr(\text{false reject}) = 1 - p^{M}
$$

*Requiring M unanimous independent trials multiplies an incorrect patch's acceptance by its per-trial pass probability each time: a flaky incorrect patch passing at 0.2 per trial is accepted at 0.008 under three trials, while a correct patch passing at 0.98 is falsely rejected 5.88% of the time. The rule pays when the incorrect pass probability is far below the correct one.*

## Self-test

1. A repair service samples four patches and returns the first one that passes its tests. It records no trajectories and runs no optimizer. The next request starts from the same checkpoint. Which engineering decision would make the observed verdicts available to change future action probabilities?
   - A. Return the first passing patch and keep using the unchanged checkpoint.
   - B. Record the sampled trajectories and verdicts, then run a policy update against that checkpoint.
   - C. Increase the number of sampled patches while keeping selection as the only operation.
   - D. Run the same acceptance suite twice on the selected patch before returning it.

2. A new policy produces fewer genuine repairs than before, while an independently audited verifier retains the same nonzero false-acceptance rate and the same true-acceptance rate. Explain how the composition of positive rewards changes and what evidence an engineer should collect before using those rewards for training.

3. A team compares independent continuation sets with binary pass outcomes. Before a tool call, 4 of 25 continuations pass; after it, 16 of 25 pass. Use the conservative standard-error bound of 0.5/√n for each mean and twice the combined standard error as a resolution threshold. Does the observed difference clear that threshold?

4. A repair token has a negative group coefficient. During an optimizer step its current-to-behavior probability ratio falls below the lower clipping bound. The team wants to interpret the clipped reward surrogate. Which decision is justified?
   - A. Treat further decreases in that token’s ratio as providing increasing clipped reward incentive.
   - B. Treat the entire checkpoint update as bounded by the token’s lower clipping threshold.
   - C. Treat further decreases in that token’s ratio as providing no additional clipped reward incentive.
   - D. Treat the reference-to-current ratio as the ratio that sets the clipping threshold.

5. A team samples four attempts per task. Attempts on each task have a 20% pass probability, but they share a flaky service, so their outcomes may be correlated. The independent model predicts contrast in about 58.9% of groups; the team observes contrast in only 35%. Explain what the discrepancy means and what the team should check before changing group size.

6. A collector records a policy's sampled tool call, the tool's rejection message, and a subsequent policy response. The final transcript is complete, but the original input token IDs for the first call were not saved. What should the training pipeline do with the first call and the rejection message?
   - A. Score the first call against the final transcript and treat the rejection as policy context. The transcript preserves the visible text of the exchange, so the update can proceed without losing the batch's rollout count or halting the collection schedule.
   - B. Exclude both the first call and the rejection from the training batch because the tool rejected the sampled syntax, and rejected output cannot carry a useful learning signal for the policy under any outcome weighting.
   - C. Score the first call and the rejection together as policy actions using the final transcript, since both appear inside the episode and the group coefficient applies uniformly to every token position the episode contains.
   - D. Exclude the first call from a token-level update that requires its original conditioning state, and count the missing record. Treat the rejection as environment-supplied context for the subsequent response, not as a policy action.

7. A protected assessor runs the same patch three times and accepts only if all runs pass. A known-invalid patch passes each run with probability 0.3, but a shared fixture fault makes its three outcomes perfectly correlated: on a given assessment all three pass or all three fail. Explain why cubing 0.3 is inappropriate and what the operator should investigate.

8. A team compares two repair checkpoints on the same failed-task set. Checkpoint B has higher next-token entropy and more varied wording, but issues the same sequence of tool calls as checkpoint A and has the same verified completion rate. What should the team do next?
   - A. Inspect and diversify the repeated tool strategy on the failed tasks, then measure verified outcomes.
   - B. Select checkpoint B because its higher token entropy establishes better repair exploration.
   - C. Reduce the execution budget because varied wording proves the tool sequence is wasteful.
   - D. Select checkpoint A because equal completion proves token diversity cannot affect future repairs.

9. A rollout service samples every trajectory from a recorded checkpoint. Verification is moved behind a shared queue, and a burst causes several otherwise complete groups to wait while the learner takes more optimizer steps. Explain what must be checked when those groups reach admission and what measurements would reveal whether the queue is changing the training population.

10. A candidate repair policy passes the internal collection checks. On the same held-out fixtures and budgets, its pass@1 exceeds the base policy's, while large-k pass@k is similar. Production serves one attempt per request, and its predetermined pass@1 threshold is met, but per-fixture coverage differences have not been analyzed. What is the best decision?
    - A. Promote solely on internal collection checks and describe the gain as expanded reach.
    - B. Assess the remaining release criteria and describe the supported gain as one-shot reliability.
    - C. Reject solely because large-k pass@k is similar and describe the gain as training noise.
    - D. Promote solely on pass@1 and claim the candidate solves new fixture types.

## Answer key

1. B. More samples can improve selection for the current request, but selection alone does not change the checkpoint. A policy update needs the sampled actions and their outcomes.

2. The false share of positive rewards rises as genuine repairs become rarer: false accepts arise from a larger failure population while true accepts arise from a smaller success population. Sample rollouts from the new policy and independently assess both verifier accepts and rejects to estimate the current reference pass rate and verifier error rates. Investigate false accepts for coverage gaps and scorer compromise before relying on the rewards.

3. The pass rates are 4/25 = 0.16 and 16/25 = 0.64, so the difference is 0.48. Each mean has a standard error bound of 0.5/√25 = 0.10. The independent difference has a bound of √(0.10² + 0.10²) ≈ 0.141, giving a two-standard-error threshold of about 0.283. The 0.48 difference clears this illustrative threshold; it applies to these states and assessment conditions.

4. C. For a negative coefficient, the minimum of the raw and clipped terms selects the clipped term below the lower bound, so the reward incentive saturates in that direction. The strongest competitor assumes the negative coefficient continues to reward a falling ratio, but the minimum prevents that once the ratio is below the band.

5. The independent model is a prediction, not a guarantee: shared service failures can make attempts fail together and reduce contrast. The team should check service incidents and compare contrast within comparable tasks and difficulty bands, then measure actual rollout or token cost per informative group. Increasing group size based only on the independent prediction could buy less contrast than expected.

6. D. Scoring against the final transcript is the strongest alternative because it appears to preserve the text, but it may not reproduce the original input tokens or conditioning state. The rejection remains useful context for the later response, while the malformed call was a policy action whose exact scoring record is missing.

7. The outcomes are not independent. Because all three pass whenever the first passes, the acceptance probability is 0.3, not 0.3³. Repetition has not reduced this shared failure mode. The operator should investigate the common fixture fault and test whether assessment runs can be made independent, while checking coverage against known-invalid patches.

8. A. Higher token entropy is the strongest competing signal, but varied wording can map to the same tool decisions. The unchanged calls and completion rate do not establish improved exploration of repair strategies; inspect those decisions and test changes against verified outcomes.

9. Compare each trajectory's recorded behavior checkpoint with the learner checkpoint at admission and apply the declared version-lag gate. Queue time contributes to that lag, so a group that was fresh at rollout completion may now be stale. Record queue delay, admission lag, and exclusion reasons, then compare exclusions by task, outcome, duration, and behavior version. A disproportionate exclusion pattern indicates selection in the admitted data; increase or reshape verification capacity or revise the collection protocol, then measure again.

10. B. The candidate meets the stated one-shot threshold, but the other predetermined release criteria still need review. The strongest competing choice promotes on pass@1 alone and claims new reach; similar aggregate large-k coverage does not establish which fixtures each policy can solve.

## Audio overview

[Listen to the Marcus & Iris read-along (~15 min)](https://benebsworth.com/study-audio/vol3/17-rlvr.m4a) — a generated podcast walking this packet's argument.
