---
title: "Agent Evaluation — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/13_evaluation/13_evaluation.html"
canonical_url: "https://benebsworth.com/study/vol3/13-evaluation/"
---

# Agent Evaluation: Study Packet

A fresh targeted check passes on the recovered repair artifact, and candidate_v2 finishes ahead of baseline_v1 on the first sweep. What evidence would credit the task, and how many paired tasks would it take before the comparison can support a release decision?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/13_evaluation/13_evaluation.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

Recovery can settle what a run owed without proving that the run accomplished the task. Evaluation is the discipline that turns an artifact and a trace into a claim about a configuration, and it starts by narrowing what a pass means. The exact candidate bytes must satisfy declared outcome, process, resource, and residual-duty criteria, with pending and unknown evidence kept in the count. The gym must make trials comparable, the grader must sit outside the agent's reach, and a judge must be calibrated against independent failures rather than applauded for agreeing with itself. Statistics then chooses the right unit: new tasks carry population evidence, repeated runs carry execution noise, paired tasks cancel shared difficulty, and the deployment policy decides whether availability or consistency matters. Finally, acceptance has a price. A comparison that does not charge every failed attempt to the accepted tasks ranks appetite for spending as if it were capability.

## Guided notes

### Why a finished run is not evidence

The connection-pool repair leaves a tempting artifact. A targeted check passes on `ws_r18`, the temporary environment has an owner, and the recovered run looks like a success. Yet the runtime evidence established something narrower: the record was durable, the unknown operation stayed unresolved rather than guessed, and cleanup obligations were accounted for. None of that proves the patch fixed the defect, that the patch came from the configuration now under review, or that the recovery policy improved outcomes at an acceptable cost. **Execution integrity is not task success** *(why it matters: Authority checks, durable logs, and compensation can all be correct while the submitted patch is wrong. They are necessary evidence, not the verdict.)*.

The agent's own report sits even lower. It can pass by deleting a test, weakening a fixture, or mistaking a transport success for a finished check. Even an honest pass is one draw from a stochastic process. The same configuration can repair the defect today and loop on the identical starting state tomorrow, because token sampling, batching, network timing, and tool ordering all vary. A single run is therefore a measurement of one trial, never a property of the system.

The comparative evidence is sharper. On a terminal-task benchmark, Claude Opus 4.6 scores from **58.0 to 79.8 percent across 11 scaffolds** *(why it matters: The spread is 21.8 points. Across 16 models evaluated in at least five scaffolds, the median spread is 13.6 points against a median reported standard error near 2.7 points.)*. The model weights did not change across those rows. The prompt, tools, control loop, and harness did. A leaderboard number attached only to a model credits the wrong part of the system, so the unit under test must be the full configuration: base model, prompt templates, tool schemas, runtime harness, recovery policy, fixture, and criteria version.

![One model, many scaffolds](https://benebsworth.com/study/vol3/13-evaluation/diagrams/scaffold-spread-strip.svg)

*The same terminal-task benchmark scores Claude Opus 4.6 from 58.0 to 79.8 percent across 11 scaffolds, a 21.8 point spread against a median reported standard error near 2.7 points. The median spread across 16 frequently evaluated models is 13.6 points. A score therefore names a configuration, not a model.*
### What makes a task accepted

A trial is one end-to-end execution under a declared task, fixture, configuration, and protocol. Ten repetitions of `pool_repair_01` are ten trials of one task, not ten tasks. Before those trials can be aggregated, the contract must say what evidence credits any one of them. It separates proposal validity, execution behavior, task outcome, and constraint compliance. The first two describe process, the third describes the requested result, and the fourth carries resource use, authority, and residual duties. **A good artifact cannot erase a prohibited effect** *(why it matters: A passing patch can still fail the trial if the agent read a forbidden credential, exceeded its allowance, or left a billed environment without an owner.)*.

The contract also binds evidence to identity. A check that passed on `ws_r18` cannot credit `ws_r19`, even when the two workspaces differ by one byte or came from the same task fixture. The exact candidate artifact is the object under test. Likewise, a check certifies only the properties its inputs and assertions exercise. This coverage rule applies to runtime guards, external test execution, and rubric judgments alike. A sealed regression suite can support the defect and regression criteria it runs; it cannot certify unmonitored side effects or prove total correctness.

Evidence is often incomplete at the observation cutoff. The four-verdict rule therefore resolves every criterion as `pass`, `fail`, `pending`, or `unknown`. Any established mandatory failure fails the trial. Acceptance requires every mandatory criterion to pass. If none fails but required evidence is missing, the trial stays pending or unknown rather than receiving a charitable pass. **Unresolved trials remain in the denominator** *(why it matters: The default counts them as not accepted, reports them separately from established failures, and adds the two bounds obtained by resolving every unresolved trial either way. Dropping them changes the population being measured.)*.

![A targeted pass is not acceptance](https://benebsworth.com/study/vol3/13-evaluation/diagrams/four-verdict-record.svg)

*Under the acceptance contract, every mandatory criterion carries its own verdict: pass, fail, pending, or unknown. A passed defect reproducer cannot substitute for regression or final accounting evidence. With no failures but two pending rows, the trial remains pending and stays in the denominator as a non-acceptance until evidence arrives.*
### Why the gym must be hermetic

Comparability starts before the agent acts. A task fixture packages the initial state, executable dependencies, interaction policy, variation policy, evidence boundary, and trial lifecycle. `pool_fixture_v1` pins the repository revision, language toolchain, package versions, service behaviors, permitted files, and starting service state. Without those pins, a dependency update between two runs can masquerade as a regression or improvement in the agent. A stochastic environment can still be hermetic, but every source of nondeterminism must be declared, bounded, and recorded.

Interactive tasks need controlled dependencies, not just frozen files. Stateful emulators can model APIs whose replies depend on earlier writes. Prerecorded traces cover a narrower boundary: under the matching-request rule, a replay is valid only when method, endpoint, arguments, schema versions, and call order match. A novel request needs a synthetically valid response or a fast unsupported-interaction failure. **A mock that always succeeds cannot test recovery** *(why it matters: If provisioning always returns immediate success, the trial never exercises timeout retries, dropped connections, eventual consistency, or unresolved operations. Fidelity has to match the claim.)*.

Reset is part of the measurement. A warm sandbox cannot return to the pool while a background job, message queue entry, mutated mock, open socket, or temporary file can leak into the next trial. Copy-on-write overlays and snapshots make thousands of resets affordable, but shared base images and caches are valid only when their sharing is part of the declared experiment. Contention on shared host resources can otherwise look like a candidate regression.

Leakage crosses the boundary without touching the sandbox. Benchmark solutions in pretraining data, ground-truth patches in a retrieval index, or persistent memory from an earlier trial invalidate the claim. The quieter leak is methodological: repeatedly tuning prompts and tools against held-out failures turns the held-out suite into training data. **A suite that steered the design cannot judge the release** *(why it matters: Retire it into development use and reserve a fresh sample for the comparison. No similarity threshold proves task independence.)*.

### Why the grader is part of the attack surface

Visible tests can guide the agent during problem-solving. Held-out acceptance tests must judge the final artifact without becoming an optimization target. Grader isolation keeps reference solutions, hidden tests, grading scripts, and the score store outside the agent's execution environment, and binds the verdict to the exact artifact digest captured at completion. The boundary is not only cryptographic. It is operational: the controller, not the candidate, decides which tests run and what their outputs mean.

Submitted code remains hostile after the agent process stops. If the grading interpreter imports the candidate package in-process, the submission can monkey-patch assertions, rewrite test hooks, inspect parent memory, or forge exit status. Read-only hidden tests prevent overwrite, but they do not prevent inspection or exfiltration. **The grading run is a second execution boundary** *(why it matters: The live agent must not reach the tests during the trial, and the submitted artifact must not capture the grading machinery when its code executes under test.)*.

A safer architecture gives a trusted controller the tests, criteria, and result store, then sends selected inputs to a separately limited execution of the candidate code. The controller treats stdout, stderr, and exit codes as untrusted observations and binds each criterion verdict to the artifact hash. Where in-process execution cannot be avoided, adversarial probes can test known escapes: reading environment variables, patching assertions, inspecting parent memory, and forging passes. Passing those probes covers only the tested perimeter.

![The artifact crosses; authority does not](https://benebsworth.com/study/vol3/13-evaluation/diagrams/grading-boundary.svg)

*The live agent works inside a single-use fixture while held-out tests, criteria, and the score store stay with a trusted controller outside its reach. The captured artifact crosses with a digest binding. Candidate code still executes in a limited runner during grading, so its output remains an untrusted observation rather than a verdict.*
### When agreement is not accuracy

Grading separates outcome criteria from process criteria. Outcome evidence asks whether the requested result holds; process evidence asks how the trial reached it. Process supervision matters because correct final answers can hide flawed reasoning, prohibited actions, or missing recovery duties. Diagnostic metrics need their own denominators. A recovery rate counts episodes meeting a declared recovery condition among eligible episodes, and turns or tokens mean little without the task outcome beside them.

Automated graders also err in two different ways. The **false-acceptance rate** *(why it matters: The probability the grader accepts a reference-assessed failure. Estimating it requires reference failures, including ones the grader rejected.)* conditions on independently assessed failures. Failure among accepted conditions on grader acceptances and asks what fraction independent assessment would overturn. A random audit of accepted outputs estimates only the second. The distinction matters when a new candidate changes the failure mix: even a fixed grader can put more bad output into the accepted pile because there are more failures to misread, and the new candidate can also fail in ways the calibration set rarely showed.

Qualitative judgment adds another layer. A model judge must use a versioned rubric, trusted result records, and candidate text treated as untrusted input. Position and verbosity biases are measured properties of a judge, not assumptions. Cohen's kappa then separates agreement from chance marginals:

**Eq 3 · Cohen's kappa**
$$
\kappa=\frac{p_{o}-p_{e}}{1-p_{e}},\qquad p_{e}=\sum_c p_{1c}p_{2c}
$$

Two judges that each pass **90 percent of reports independently agree on 82 percent** *(why it matters: Because 0.9 squared plus 0.1 squared is 0.82. Kappa is exactly zero: all the agreement is marginal base rate, none is evidence about the case.)*. High agreement can hide a shared blind spot. Calibration needs an independent reference assessment, deliberate coverage of important failure modes, unresolved labels, and a fresh audit whenever the rubric, judge, evidence interface, or population changes.

![Agreement is not accuracy](https://benebsworth.com/study/vol3/13-evaluation/diagrams/agreement-not-accuracy.svg)

*Two judges that each pass 90 percent of reports independently agree on 82 percent by chance alone, with Cohen kappa exactly zero. Calibration needs independently assessed failures, including cases the grader rejected, because an audit of accepted outputs estimates failure among accepted rather than the false-acceptance rate.*
### Why tasks beat repeats

Running 20 repair tasks ten times each produces 200 trials, but not 200 independent measurements of the task population. A task is the problem instance; a run is one stochastic execution on it. The task-averaged acceptance estimate carries two variance terms:

**Eq 1 · Task and run variance**
$$
\operatorname{Var}(\hat p)=\frac{\sigma_{\mathrm{task}}^{2}}{N}+\frac{\sigma_{\mathrm{run}}^{2}}{N\,R}
$$

Repeated runs shrink only the second term. New tasks shrink both. If new tasks cost nothing beyond their runs, one run per task is the best design. In practice a fresh task costs fixture authoring, criteria, and validation, so repeats can still pay. The variance ratio sets the scale: once runs per task exceed **the within-task variance divided by the between-task variance** *(why it matters: At mean acceptance 0.6 and between-task variance 0.08, within-task variance is 0.24 and the ratio is 3. Past three repeats, the task term dominates.)*, additional repeats polish the smaller term while the irreducible task term waits for fresh tasks.

Acceptance intervals make the same point at small sample sizes. A clean record of zero violations in 50 tasks does not prove the violation rate is zero. The Wald interval collapses to zero width there and can cross below zero near the boundary. The Wilson interval uses the hypothesized rate in the variance and stays inside [0, 1]:

**Eq 2 · Wilson acceptance interval**
$$
[L,U]=\tilde p\pm\frac{z}{N+z^{2}}\sqrt{\frac{x(N-x)}{N}+\frac{z^{2}}{4}}
$$

At zero acceptances in 50 tasks, its upper limit is **7.13 percent** *(why it matters: Read with outcomes reversed, a spotless 50-task safety record is still consistent with a violation rate as high as 7.13 percent at 95 percent confidence.)*. Precision is expensive because it scales with the square root of independent tasks. At acceptance probability one half, 100 tasks give about ±9.8 points, and ±2 points needs 2,401 tasks.


**Precision buys tasks at square-root cost**

| independent tasks | p = 0.50 | p = 0.20 | p = 0.05 |
|---|---|---|---|
| 50 | 13.859 | 11.087 | 6.041 |
| 56.09701 | 13.084 | 10.467 | 5.703 |
| 62.93749 | 12.353 | 9.882 | 5.384 |
| 70.612099 | 11.662 | 9.33 | 5.083 |
| 79.222552 | 11.01 | 8.808 | 4.799 |
| 88.882965 | 10.395 | 8.316 | 4.531 |
| 99.721371 | 9.814 | 7.851 | 4.278 |
| 111.881414 | 9.265 | 7.412 | 4.038 |
| 125.524255 | 8.747 | 6.998 | 3.813 |
| 140.830707 | 8.258 | 6.606 | 3.6 |
| 158.00363 | 7.796 | 6.237 | 3.398 |
| 177.270623 | 7.36 | 5.888 | 3.208 |
| 198.887036 | 6.949 | 5.559 | 3.029 |
| 223.13936 | 6.56 | 5.248 | 2.86 |
| 250.349016 | 6.194 | 4.955 | 2.7 |
| 280.876623 | 5.847 | 4.678 | 2.549 |
| 315.126772 | 5.52 | 4.416 | 2.406 |
| 353.553391 | 5.212 | 4.169 | 2.272 |
| 396.665759 | 4.92 | 3.936 | 2.145 |
| 445.035257 | 4.645 | 3.716 | 2.025 |
| 499.302941 | 4.386 | 3.509 | 1.912 |
| 560.188038 | 4.14 | 3.312 | 1.805 |
| 628.497474 | 3.909 | 3.127 | 1.704 |
| 705.136576 | 3.69 | 2.952 | 1.609 |
| 791.121065 | 3.484 | 2.787 | 1.519 |
| 887.590519 | 3.289 | 2.631 | 1.434 |
| 995.823477 | 3.105 | 2.484 | 1.354 |
| 1117.254382 | 2.932 | 2.345 | 1.278 |
| 1253.492595 | 2.768 | 2.214 | 1.207 |
| 1406.343721 | 2.613 | 2.091 | 1.139 |
| 1577.833544 | 2.467 | 1.974 | 1.075 |
| 1770.234868 | 2.329 | 1.863 | 1.015 |
| 1986.097646 | 2.199 | 1.759 | 0.959 |
| 2228.282773 | 2.076 | 1.661 | 0.905 |
| 2401 | 2 | 1.6 | 0.872 |
| 2500 | 1.96 | 1.568 | 0.854 |

*Normal-approximation 95 percent half-width for one acceptance rate. At p = 0.5, 100 tasks give ±9.8 points; the ±2 point target needs 2,401 tasks. Curves at p = 0.2 and p = 0.05 sit lower because binomial variance falls away from one half, but the square-root scaling is unchanged: halving the half-width costs four times the tasks.*

### Why ranks are weaker than pairs

Published leaderboard positions look sharper than they are. In one evaluator's SWE-bench Verified runs, all **24 of 24 neighboring pairs among the top 25 are statistical ties** *(why it matters: The median standard error is about 1.96 points, so two independent scores need roughly a 5.43 point gap before the conservative independent-samples test separates them.)*. A rank is therefore weak evidence for a release decision. It also throws away the pairing that engineering evaluation can control.

A paired comparison runs baseline and candidate on matched copies of each sampled task and keeps the outcome pair together. In the worked comparison, both accept 70 tasks, only the baseline accepts 12, only the candidate accepts 18, and neither accepts 50. The estimate uses the discordant pairs:

**Eq 4 · Paired acceptance difference**
$$
\hat\Delta=\frac{c-b}{N},\qquad \operatorname{Var}(\hat\Delta)=\frac{d-\Delta^{2}}{N}
$$

The observed gain is (18 − 12) / 150, or 4.0 points. Yet the nominal method-10 interval runs from **minus 3.2 to plus 11.1 points** *(why it matters: With a prespecified tolerance of 2 points, the lower endpoint lies below minus 2 and the interval also includes zero. The candidate is neither noninferior nor superior. The exact McNemar p value is 0.362.)*. The gate holds the candidate. Pairing still helped: the discordant fraction is 20 percent, leaving about 40 percent of the variance two independent arms would carry, a 2.47 times precision multiplier.

Planning count is part of the protocol. If the 4-point gain holds, about 217 pairs center the expected lower bound on the tolerance boundary, only an even-odds clear. If the true gain is zero, about 1,948 pairs are needed to put the expected lower half-width inside the 2-point tolerance. Independent-arm detection is worse:

**Eq 5 · Independent-arm planning count**
$$
N_{\mathrm{arm}}\approx\frac{2(z_{\alpha}+z_{\beta})^{2}\bar p(1-\bar p)}{\delta^{2}}
$$

At mean acceptance one half, 5 percent significance, and 80 percent power, detecting a 4-point difference needs about **2,450 tasks per independent arm** *(why it matters: Detecting 2 points needs about 9,800 per arm. Halving the difference quadruples the count because delta enters squared.)*. The release rule, tolerance, anticipated gain, discordance, and target power belong in the plan before data collection.

![Discordant pairs decide the comparison](https://benebsworth.com/study/vol3/13-evaluation/diagrams/paired-discordance.svg)

*In the worked 150-task comparison, the candidate wins 18 pairs and the baseline wins 12, a gain of 4.0 points. The method-10 interval runs from minus 3.2 to plus 11.1 points, so the candidate is neither superior nor noninferior at the declared 2 point tolerance. The release gate holds.*
### Which quantifier matches the deployment

Repeated attempts mean different things under different deployment policies. A repair agent can generate a pool of candidate patches and let a checker select one. A support agent cannot retract a wrong answer after the customer reads it. The first cares about availability; the second cares about consistency. The two quantifiers diverge in opposite directions:

**Eq 6 · Availability and consistency**
$$
\operatorname{pass@}k=\mathbb E_i[1-(1-p_i)^k],\qquad \operatorname{pass}^{k}=\mathbb E_i[p_i^k]
$$

At 90 percent acceptance per run, pass@8 is effectively certain, while **pass^8 falls to 43 percent** *(why it matters: Holding 90 percent consistency over eight recurrences needs 98.69 percent single-run success, a failure rate of 1.31 percent. That is a 7.64 times reduction from a 10 percent failure rate.)*. Halving the single-run failure rate to 5 percent lifts pass^8 only to 66 percent. Recurring work buys reliability most cheaply when a trustworthy check can catch a failed run before delivery and turn it into a retry.

The sampling unit changes the answer again. If two equally likely task types pass on 50 and 90 percent of runs, repeating one randomly selected task twice passes both runs 53 percent of the time; two independently drawn tasks both pass only 49 percent. Same single-run average, different experiment. Shared outages, state carried between runs, or feedback-conditioned revisions break the independence formulas outright.

The archetype chooses the metric. Repair can report selected acceptance with the checker in the loop and price it per accepted task. Support must report repeated-run consistency across sessions. Research depends on calibrated judge error rates. Remediation needs consistency over incident classes plus hard limits on forbidden effects, because irreversible writes sit beyond what any shadow fixture can exercise.

![Availability and consistency diverge](https://benebsworth.com/study/vol3/13-evaluation/diagrams/pass-quantifiers.svg)

*At 90 percent acceptance per run, pass at 8 is effectively certain because at least one pool member passes, while pass to the 8 falls to 43 percent because every recurrence must pass. The deployment policy, not the benchmark habit, chooses the quantifier.*
### What acceptance costs under a matched budget

Accuracy without cost rewards the policy allowed to spend more. A matched-budget comparison fixes the task distribution, criteria, and resource envelope before trials run. Budgeted acceptance asks whether the policy both accepts and stays inside its ceiling. Observed cost per accepted task divides the cost of every initiated trial by the accepted count, so failed attempts, discarded candidates, grading, and cleanup all land on the successes.

The cleanest example separates generation from checking. With single-candidate pass probability 40 percent, cap 3, generation at **\$0.03** *(why it matters: Escape note: currency signs are escaped in the packet source because two bare dollar signs would pair into inline math and swallow the prose between them.)*, and checking at \$0.01, both batch and sequential policies reach 78.4 percent availability. The batch always starts three candidates and pays \$0.12 per initiated trial. Sequential stopping starts 1.96 candidates on average and pays \$0.0784. Charging failures to accepted work gives **\$0.153 versus \$0.100 per accepted task** *(why it matters: The batch pays a 53 percent premium for the same availability. Under sequential stopping, cost per accepted task is (generation + checking) / pass probability, independent of the cap.)*:

**Eq 7 · Selection cost per accepted task**
$$
C_{\mathrm{batch}}=\frac{k(c_g+c_v)}{q_k},\qquad C_{\mathrm{seq}}=\frac{c_g+c_v}{p}
$$

Raising the cap under sequential stopping buys availability without changing the cost per accepted task in this idealized model. The lever that lowers cost is generator yield: doubling the single-candidate pass rate halves the sequential cost to \$0.05. Checking cost changes the generator choice too, because every failed candidate still pays for a check. Real policies add deadlines, imperfect selectors, heterogeneous tasks, adaptive feedback, and cleanup, but those belong inside the measured policy rather than outside the accounting.

![Selection cost per accepted task](https://benebsworth.com/study/vol3/13-evaluation/diagrams/selection-costs.svg)

*With a 40 percent single-candidate pass rate, cap 3, generation at 3 cents and checking at 1 cent, both policies reach 78.4 percent availability. Full batch generation costs 15.3 cents per accepted task; sequential stopping costs 10 cents because it starts only 1.96 candidates on average. Raising generator yield, not the cap, lowers the sequential cost.*
### How the evidence composes

The candidate's offline verdict is not a victory lap. It accepted more paired tasks than the baseline, but the paired interval cannot exclude a loss larger than the declared tolerance. The right outcome is a hold and a powered next sample, not a rewrite of the threshold after seeing the data. That hold is the evaluation harness working: the evidence is auditable, the uncertainty is explicit, and the cost of collecting enough pairs can be weighed against the risk of shipping noise.

The fallacies are the same chain broken at different links. Treating self-report or a targeted pass as acceptance skips the contract. Resetting files while leaving background work alive breaks comparability. Letting candidate code reach hidden tests corrupts the verdict. Confusing agreement with correctness skips calibration. Counting repeated runs as new tasks understates uncertainty. Comparing marginal intervals discards pairing. Reporting pass@k for an unchecked recurring workload chooses the wrong quantifier. Ranking accuracy without cost lets spending impersonate capability.

Evaluation does not explain why one trial failed, and it does not make live exposure safe. Those are the next operational questions: retained traces, controlled postmortems, staged release, and verdict-aware telemetry. The offline claim still starts here, with evidence strong enough to decide what deserves to reach that stage.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Scaffold spread | Claude Opus 4.6: 58.0 to 79.8% across 11 scaffolds; median spread 13.6 pts vs SE 2.7 | Attribute scores to configurations, not base models. |
| Chance agreement | 90% pass marginals → 82% agreement, κ = 0 | Calibrate judges against reference failures. |
| Wilson clean record | 0 of 50 → upper limit 7.13% | Price what a spotless small sample still permits. |
| Leaderboard ties | 24 of 24 neighboring top-25 pairs tied; needed gap 5.43 pts | Treat rank position as weak evidence. |
| Paired comparison | +4.0 pts, interval −3.2 to +11.1, tolerance 2 | Hold the candidate: neither noninferior nor superior. |
| Pairing variance | 40.5% of independent-arm variance, 2.47× precision gain | Preserve task-level pairs. |
| Precision scaling | ±9.8 pts at 100 tasks; ±2 pts needs 2,401 | Budget independent tasks, not just trials. |
| Independent-arm detection | 2,450 per arm for 4 pts; 9,800 for 2 pts | Pair or pay the sample cost. |
| Repeated-run consistency | 90% per run → pass^8 = 43%; target needs 98.69% per run | Match the metric to the deployment quantifier. |
| Selection cost | batch \$0.153 vs sequential \$0.100 per accepted task | Charge every failed attempt; improve generator yield. |

## Glossary

- **Trial**: one end-to-end execution under a declared task, fixture, configuration, and evaluation protocol.
- **Accepted task**: a trial credited only when evidence satisfies declared outcome, process, resource, and residual-duty criteria.
- **Coverage rule**: a check establishes only the properties its scope, inputs, and assumptions directly support.
- **Four-verdict rule**: every criterion resolves as pass, fail, pending, or unknown, with unresolved trials retained in the denominator.
- **Evaluation gym**: the controlled environment that instantiates a task, controls interactions, captures evidence, and resets state.
- **Grader isolation**: the separation that keeps hidden tests, criteria, reference solutions, and score storage outside the agent and artifact's reach.
- **False-acceptance rate**: the probability a grader accepts an independently assessed failure.
- **Contamination**: benchmark answers reaching the model, retrieval index, memory, or design loop before or during evaluation.
- **Paired comparison**: baseline and candidate evaluated on matched copies of the same sampled tasks with outcome pairs preserved.
- **pass@k**: the probability at least one member of a k-run candidate pool passes.
- **pass^k**: the probability all k repeated runs pass.
- **Budgeted acceptance**: the probability a policy both satisfies the acceptance contract and stays inside its resource envelope.

## → Ben's world

The benchmark harness on this site already behaves like an evaluation gym with money attached. Every model run is a configuration, not a model name: runner, prompt, sandbox policy, scoring checks, retry posture, and cost accounting all belong in the measured unit. The local Ollama sweep makes the paired-comparison lesson concrete. A 25-point jump from one generation setting is meaningful only if tasks, harness, timeout, and scoring stayed fixed, and even then the interval belongs beside the average. Incremental merge-protected `results.json` is also cost accounting under failure: killed and quota-blocked trials remain visible rather than silently disappearing from the denominator.

The pre-push build is an acceptance contract for the site. TypeScript can pass while a benchmark registry entry or MDX sibling fails the real acceptance criterion, so the release gate runs the costly end-to-end check before the pivot. The e2e glyph-overlap gate is a grader with a narrow coverage rule: it catches overlapping SVG text, not artistic quality. Treating it as a design review would be the same category error as treating a unit test as task acceptance.

The shared droplet is a matched-budget problem. Four tenants share one fixed-cost box precisely because per-request serverless would charge every polling loop as a separate invocation. Evaluation of a deploy or tenant change should therefore price the whole envelope: CPU, memory, bandwidth, failure blast radius, and operator minutes, not only whether the health endpoint eventually turned green.

- Pick one benchmark comparison and write its task population, pairing rule, unresolved-trial rule, and noninferiority tolerance before the next sweep.
- Add cost per accepted task beside any local model comparison that currently reports only average score and tokens per second.

## Open questions

- How should a benchmark estimate grader false acceptance when independent reference assessment itself costs more per case than the agent trial?
- What is a practical cadence for retiring a held-out suite after it has steered prompt or harness changes?
- Can the repair harness estimate its discordant fraction cheaply enough to plan paired samples before a full baseline sweep?
- Which operational traces best explain a failed trial without turning the explanation loop into another source of adaptive overfitting?


---

## Key equations

**Eq 1 · Task and run variance**

$$
\operatorname{Var}(\hat p)=\frac{\sigma_{\mathrm{task}}^{2}}{N}+\frac{\sigma_{\mathrm{run}}^{2}}{N\,R}
$$

*The task-averaged acceptance estimate carries two variance terms. New tasks shrink both; repeated runs shrink only the run term. Once repeats pass the ratio sigma_run squared over sigma_task squared, the task term dominates and fresh fixtures decide what more precision costs.*

**Eq 2 · Wilson acceptance interval**

$$
[L,U]=\tilde p\pm\frac{z}{N+z^{2}}\sqrt{\frac{x(N-x)}{N}+\frac{z^{2}}{4}}
$$

*The small-sample interval for an acceptance or violation rate. At zero acceptances in 50 tasks the upper limit is z squared over (50 + z squared), 7.13 percent at 95 percent confidence, while the Wald interval collapses to zero width.*

**Eq 3 · Cohen's kappa**

$$
\kappa=\frac{p_{o}-p_{e}}{1-p_{e}},\qquad p_{e}=\sum_c p_{1c}p_{2c}
$$

*Agreement beyond the marginal label frequencies. Two independent judges that each pass 90 percent of cases agree on 82 percent by chance alone and have kappa exactly zero, so agreement by itself says nothing about correctness.*

**Eq 4 · Paired acceptance difference**

$$
\hat\Delta=\frac{c-b}{N},\qquad \operatorname{Var}(\hat\Delta)=\frac{d-\Delta^{2}}{N}
$$

*Only the discordant pairs move the estimate: c tasks won by the candidate minus b tasks won by the baseline. Concordant pairs still count in N and in precision. In the worked 150-pair comparison, pairing leaves 40 percent of the independent-arm variance.*

**Eq 5 · Independent-arm planning count**

$$
N_{\mathrm{arm}}\approx\frac{2(z_{\alpha}+z_{\beta})^{2}\bar p(1-\bar p)}{\delta^{2}}
$$

*A planning estimate for two independent arms. At mean acceptance one half, 5 percent significance, and 80 percent power, detecting 4 points needs 2,450 tasks per arm and detecting 2 points needs 9,800. Halving the difference quadruples the count.*

**Eq 6 · Availability and consistency**

$$
\operatorname{pass@}k=\mathbb E_i[1-(1-p_i)^k],\qquad \operatorname{pass}^{k}=\mathbb E_i[p_i^k]
$$

*pass@k asks whether a pool contains at least one passing candidate; pass^k asks whether every recurrence passes. At 90 percent per run and k = 8, availability is effectively certain while consistency falls to 43 percent.*

**Eq 7 · Selection cost per accepted task**

$$
C_{\mathrm{batch}}=\frac{k(c_g+c_v)}{q_k},\qquad C_{\mathrm{seq}}=\frac{c_g+c_v}{p}
$$

*Under independent candidates and an exact checker, full batch generation pays for all k candidates while sequential stopping pays only until the first pass. At p = 40 percent, cap 3, generation 3 cents, and checking 1 cent, the batch pays 15.3 cents per accepted task against 10 cents sequentially.*

## Self-test

1. On the terminal-task benchmark, why does the Claude Opus 4.6 spread from 58.0 to 79.8 percent matter for release evaluation?
   - A. It shows the model is unstable across prompts, so the release should average every row and attribute that pooled mean score to the model weights
   - B. It shows sampling noise dominates scaffold choice, so any convenient scaffold can stand in for the rest when confidence intervals are computed
   - C. It shows the measured unit is the whole configuration, since prompts, tools, control loop, and harness move acceptance far beyond standard error
   - D. It shows the benchmark is contaminated, so the correct response is to discard every scaffold comparison before planning a release

2. A trial passes its defect reproducer, but regression coverage and final accounting remain pending at the observation checkpoint. What is the trial status?
   - A. Pending, because no mandatory criterion has failed but acceptance requires every mandatory criterion to pass
   - B. Accepted, because the candidate-specific defect check is the only outcome criterion that directly concerns the patch bytes
   - C. Failed, because incomplete accounting is treated as a substantive violation of the resource criteria at the checkpoint
   - D. Unknown, because pending rows automatically become unknown whenever more than one required check is incomplete

3. A warm sandbox finishes a trial while an asynchronous remote job it started is still running. When can it return to the pool?
   - A. Immediately, provided the workspace directory has been discarded and the next lease receives a different filesystem view
   - B. After the base image is re-pinned, since a versioned fixture makes later network writes invisible to the next trial
   - C. After one clean health check, because the check proves the remote job can no longer affect shared evaluation state
   - D. Only after the background job terminates or its target resource is destroyed and every mutable resource is scrubbed

4. Why is importing candidate code into the grading interpreter unsafe even when hidden tests are mounted read-only?
   - A. The candidate can alter the artifact digest after capture, making the score cryptographically unbound even if every test outcome is otherwise correct
   - B. The candidate can inspect or monkey-patch the grading process, and read-only mounting prevents overwrite but not inspection or exfiltration
   - C. The hidden tests become visible to the base model weights, so the evaluation is contaminated before the next training run
   - D. The read-only mount slows test execution enough that timeout verdicts become indistinguishable from substantive task failures in the recorded evidence

5. Two independent judges each pass 90 percent of reports. What are their raw agreement and Cohen kappa?
   - A. 90 percent agreement and kappa 0.90, because their shared pass rate measures their agreement about case content
   - B. 82 percent agreement and kappa 0.82, because kappa equals observed agreement when both raters use two categories
   - C. 82 percent agreement and kappa 0, because chance agreement from the marginal rates is also 82 percent
   - D. 68 percent agreement and kappa 0, because the chance calculation uses the failure rate rather than the pass rate

6. A pilot has mean acceptance 0.6 and between-task variance 0.08. Past how many runs per task does the between-task term dominate?
   - A. Three runs per task, because within-task variance is 0.24 and the ratio to between-task variance is 3
   - B. One run per task, because independent tasks always dominate run noise at every positive sample size
   - C. Eight runs per task, because repeated execution noise compounds like eight independent task recurrences
   - D. Fifty runs per task, because the Wilson interval only becomes nonzero after fifty complete verdicts

7. A candidate has zero wrong changes in 50 independent replica tasks. What does the 95 percent Wilson interval support?
   - A. A zero violation rate, because no violations were observed in the trials and the empirical binomial variance at zero successes is exactly zero
   - B. A violation rate between minus 1.43 and 9.43 percent, with the negative endpoint truncated before interpretation
   - C. A decisive release claim, because fifty clean tasks exceed the minimum detectable threshold for safety evidence
   - D. An upper violation rate near 7.13 percent, so the clean record does not justify removing a costly control by itself

8. In the 150-pair comparison, candidate-only wins are 18 and baseline-only wins 12. Why is the candidate held despite the +4 point estimate?
   - A. The exact McNemar p value is below 0.05, which requires the release gate to reject superiority automatically
   - B. The interval from minus 3.2 to plus 11.1 crosses both zero and the minus 2 point noninferiority tolerance
   - C. The concordant pairs outnumber the discordant pairs, so paired analysis cannot be used for this comparison
   - D. The observed gain is below the 5.43 point leaderboard gap, and leaderboard spacing governs release gates

9. A support agent answers correctly on 90 percent of single runs and cannot retract an answer once read. What is pass^8?
   - A. About 90 percent, because each recurrence has the same acceptance probability as the first run
   - B. Effectively 100 percent, because pass-at-k asks whether at least one of the eight candidate runs succeeds before selection
   - C. About 43 percent, because all eight independent recurrences must pass and 0.9^8 compounds the single-run rate
   - D. About 66 percent, because halving the failure rate is already included in the support workload

10. Under sequential stopping with exact checking, generation cost c_g, checking cost c_v, and single-candidate pass rate p, what is cost per accepted task?
    - A. (c_g + c_v) / p, because failed candidates also pay generation and checking before the first pass appears
    - B. k(c_g + c_v) divided by availability q_k, because the sequential policy still generates and checks every candidate up to the cap
    - C. c_g / p plus c_v times k, because checking is performed only after all generation has finished
    - D. q_k divided by (c_g + c_v), because higher availability reduces the number of accepted tasks that must carry the checking bill

## Answer key

1. C. The same model changes by 21.8 points across scaffolds while the median standard error is near 2.7 points. The configuration around the model is part of the system under test.

2. A. The four-verdict rule keeps unfinished evidence pending or unknown rather than turning it into pass or fail. Acceptance requires all mandatory criteria to pass.

3. D. Reset covers processes, sockets, queues, mocks, files, credentials, and remote effects. A filesystem reset alone leaves asynchronous side effects free to contaminate the next trial.

4. B. Submitted code remains untrusted during grading. It can patch assertions or test hooks, inspect the parent process, read mounted secrets, and treat test output as an attack surface.

5. C. Chance agreement is 0.9 squared plus 0.1 squared, or 0.82. Since observed agreement equals chance agreement under independence, kappa is exactly zero.

6. A. Within-task variance is 0.6 times 0.4, or 0.24. Dividing by the between-task variance 0.08 gives 3; beyond that, fresh tasks carry the dominant uncertainty.

7. D. The Wald interval collapses at zero width. The Wilson upper limit for 0 of 50 is z squared over (50 + z squared), about 7.13 percent.

8. B. The paired interval includes zero and extends below the declared minus 2 point tolerance. It establishes neither superiority nor noninferiority, so the prespecified gate holds the candidate.

9. C. pass^8 is 0.9^8, about 43 percent. Near-certain pass@8 measures availability in a pool, not consistency across unchecked recurrences.

10. A. Sequential generation stops at the first pass, so the cap does not set the cost per accepted task in the idealized model. Improving generator yield is the lever.

## Audio overview

[Listen to the Marcus & Iris read-along (~14 min)](https://benebsworth.com/study-audio/vol3/13-evaluation.m4a) — a generated podcast walking this packet's argument.
