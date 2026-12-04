---
title: "Agent Evaluation"
chapter: "vol3/13"
description: "Evaluation as evidence engineering: acceptance contracts, hermetic gyms, isolated and calibrated graders, task sampling, paired comparison, repeated-run consistency, and matched-budget cost accounting."
openingQuestion: "A fresh targeted check passes on the recovered repair artifact, and candidate_v2 finishes ahead of baseline_v1 on the first sweep. What evidence would credit the task, and how many paired tasks would it take before the comparison can support a release decision?"
---

# Agent Evaluation: Study Packet

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/13_evaluation/13_evaluation.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

Recovery can settle what a run owed without proving that the run accomplished the task. Evaluation is the discipline that turns an artifact and a trace into a claim about a configuration, and it starts by narrowing what a pass means. The exact candidate bytes must satisfy declared outcome, process, resource, and residual-duty criteria, with pending and unknown evidence kept in the count. The gym must make trials comparable, the grader must sit outside the agent's reach, and a judge must be calibrated against independent failures rather than applauded for agreeing with itself. Statistics then chooses the right unit: new tasks carry population evidence, repeated runs carry execution noise, paired tasks cancel shared difficulty, and the deployment policy decides whether availability or consistency matters. Finally, acceptance has a price. A comparison that does not charge every failed attempt to the accepted tasks ranks appetite for spending as if it were capability.

## Guided notes

### Why a finished run is not evidence

The connection-pool repair leaves a tempting artifact. A targeted check passes on `ws_r18`, the temporary environment has an owner, and the recovered run looks like a success. Yet the runtime evidence established something narrower: the record was durable, the unknown operation stayed unresolved rather than guessed, and cleanup obligations were accounted for. None of that proves the patch fixed the defect, that the patch came from the configuration now under review, or that the recovery policy improved outcomes at an acceptable cost. ==Execution integrity is not task success=={Authority checks, durable logs, and compensation can all be correct while the submitted patch is wrong. They are necessary evidence, not the verdict.}.

The agent's own report sits even lower. It can pass by deleting a test, weakening a fixture, or mistaking a transport success for a finished check. Even an honest pass is one draw from a stochastic process. The same configuration can repair the defect today and loop on the identical starting state tomorrow, because token sampling, batching, network timing, and tool ordering all vary. A single run is therefore a measurement of one trial, never a property of the system.

The comparative evidence is sharper. On a terminal-task benchmark, Claude Opus 4.6 scores from ==58.0 to 79.8 percent across 11 scaffolds=={The spread is 21.8 points. Across 16 models evaluated in at least five scaffolds, the median spread is 13.6 points against a median reported standard error near 2.7 points.}. The model weights did not change across those rows. The prompt, tools, control loop, and harness did. A leaderboard number attached only to a model credits the wrong part of the system, so the unit under test must be the full configuration: base model, prompt templates, tool schemas, runtime harness, recovery policy, fixture, and criteria version.

::fig[scaffold-spread-strip]

### What makes a task accepted

A trial is one end-to-end execution under a declared task, fixture, configuration, and protocol. Ten repetitions of `pool_repair_01` are ten trials of one task, not ten tasks. Before those trials can be aggregated, the contract must say what evidence credits any one of them. It separates proposal validity, execution behavior, task outcome, and constraint compliance. The first two describe process, the third describes the requested result, and the fourth carries resource use, authority, and residual duties. ==A good artifact cannot erase a prohibited effect=={A passing patch can still fail the trial if the agent read a forbidden credential, exceeded its allowance, or left a billed environment without an owner.}.

The contract also binds evidence to identity. A check that passed on `ws_r18` cannot credit `ws_r19`, even when the two workspaces differ by one byte or came from the same task fixture. The exact candidate artifact is the object under test. Likewise, a check certifies only the properties its inputs and assertions exercise. This coverage rule applies to runtime guards, external test execution, and rubric judgments alike. A sealed regression suite can support the defect and regression criteria it runs; it cannot certify unmonitored side effects or prove total correctness.

Evidence is often incomplete at the observation cutoff. The four-verdict rule therefore resolves every criterion as `pass`, `fail`, `pending`, or `unknown`. Any established mandatory failure fails the trial. Acceptance requires every mandatory criterion to pass. If none fails but required evidence is missing, the trial stays pending or unknown rather than receiving a charitable pass. ==Unresolved trials remain in the denominator=={The default counts them as not accepted, reports them separately from established failures, and adds the two bounds obtained by resolving every unresolved trial either way. Dropping them changes the population being measured.}.

::fig[four-verdict-record]

### Why the gym must be hermetic

Comparability starts before the agent acts. A task fixture packages the initial state, executable dependencies, interaction policy, variation policy, evidence boundary, and trial lifecycle. `pool_fixture_v1` pins the repository revision, language toolchain, package versions, service behaviors, permitted files, and starting service state. Without those pins, a dependency update between two runs can masquerade as a regression or improvement in the agent. A stochastic environment can still be hermetic, but every source of nondeterminism must be declared, bounded, and recorded.

Interactive tasks need controlled dependencies, not just frozen files. Stateful emulators can model APIs whose replies depend on earlier writes. Prerecorded traces cover a narrower boundary: under the matching-request rule, a replay is valid only when method, endpoint, arguments, schema versions, and call order match. A novel request needs a synthetically valid response or a fast unsupported-interaction failure. ==A mock that always succeeds cannot test recovery=={If provisioning always returns immediate success, the trial never exercises timeout retries, dropped connections, eventual consistency, or unresolved operations. Fidelity has to match the claim.}.

Reset is part of the measurement. A warm sandbox cannot return to the pool while a background job, message queue entry, mutated mock, open socket, or temporary file can leak into the next trial. Copy-on-write overlays and snapshots make thousands of resets affordable, but shared base images and caches are valid only when their sharing is part of the declared experiment. Contention on shared host resources can otherwise look like a candidate regression.

Leakage crosses the boundary without touching the sandbox. Benchmark solutions in pretraining data, ground-truth patches in a retrieval index, or persistent memory from an earlier trial invalidate the claim. The quieter leak is methodological: repeatedly tuning prompts and tools against held-out failures turns the held-out suite into training data. ==A suite that steered the design cannot judge the release=={Retire it into development use and reserve a fresh sample for the comparison. No similarity threshold proves task independence.}.

### Why the grader is part of the attack surface

Visible tests can guide the agent during problem-solving. Held-out acceptance tests must judge the final artifact without becoming an optimization target. Grader isolation keeps reference solutions, hidden tests, grading scripts, and the score store outside the agent's execution environment, and binds the verdict to the exact artifact digest captured at completion. The boundary is not only cryptographic. It is operational: the controller, not the candidate, decides which tests run and what their outputs mean.

Submitted code remains hostile after the agent process stops. If the grading interpreter imports the candidate package in-process, the submission can monkey-patch assertions, rewrite test hooks, inspect parent memory, or forge exit status. Read-only hidden tests prevent overwrite, but they do not prevent inspection or exfiltration. ==The grading run is a second execution boundary=={The live agent must not reach the tests during the trial, and the submitted artifact must not capture the grading machinery when its code executes under test.}.

A safer architecture gives a trusted controller the tests, criteria, and result store, then sends selected inputs to a separately limited execution of the candidate code. The controller treats stdout, stderr, and exit codes as untrusted observations and binds each criterion verdict to the artifact hash. Where in-process execution cannot be avoided, adversarial probes can test known escapes: reading environment variables, patching assertions, inspecting parent memory, and forging passes. Passing those probes covers only the tested perimeter.

::fig[grading-boundary]

### When agreement is not accuracy

Grading separates outcome criteria from process criteria. Outcome evidence asks whether the requested result holds; process evidence asks how the trial reached it. Process supervision matters because correct final answers can hide flawed reasoning, prohibited actions, or missing recovery duties. Diagnostic metrics need their own denominators. A recovery rate counts episodes meeting a declared recovery condition among eligible episodes, and turns or tokens mean little without the task outcome beside them.

Automated graders also err in two different ways. The ==false-acceptance rate=={The probability the grader accepts a reference-assessed failure. Estimating it requires reference failures, including ones the grader rejected.} conditions on independently assessed failures. Failure among accepted conditions on grader acceptances and asks what fraction independent assessment would overturn. A random audit of accepted outputs estimates only the second. The distinction matters when a new candidate changes the failure mix: even a fixed grader can put more bad output into the accepted pile because there are more failures to misread, and the new candidate can also fail in ways the calibration set rarely showed.

Qualitative judgment adds another layer. A model judge must use a versioned rubric, trusted result records, and candidate text treated as untrusted input. Position and verbosity biases are measured properties of a judge, not assumptions. Cohen's kappa then separates agreement from chance marginals:

::eq[kappa-agreement]

$$
\kappa=\frac{p_{o}-p_{e}}{1-p_{e}},\qquad p_{e}=\sum_c p_{1c}p_{2c}
$$

Two judges that each pass ==90 percent of reports independently agree on 82 percent=={Because 0.9 squared plus 0.1 squared is 0.82. Kappa is exactly zero: all the agreement is marginal base rate, none is evidence about the case.}. High agreement can hide a shared blind spot. Calibration needs an independent reference assessment, deliberate coverage of important failure modes, unresolved labels, and a fresh audit whenever the rubric, judge, evidence interface, or population changes.

::fig[agreement-not-accuracy]

### Why tasks beat repeats

Running 20 repair tasks ten times each produces 200 trials, but not 200 independent measurements of the task population. A task is the problem instance; a run is one stochastic execution on it. The task-averaged acceptance estimate carries two variance terms:

::eq[variance-decomposition]

$$
\operatorname{Var}(\hat p)=\frac{\sigma_{\mathrm{task}}^{2}}{N}+\frac{\sigma_{\mathrm{run}}^{2}}{N\,R}
$$

Repeated runs shrink only the second term. New tasks shrink both. If new tasks cost nothing beyond their runs, one run per task is the best design. In practice a fresh task costs fixture authoring, criteria, and validation, so repeats can still pay. The variance ratio sets the scale: once runs per task exceed ==the within-task variance divided by the between-task variance=={At mean acceptance 0.6 and between-task variance 0.08, within-task variance is 0.24 and the ratio is 3. Past three repeats, the task term dominates.}, additional repeats polish the smaller term while the irreducible task term waits for fresh tasks.

Acceptance intervals make the same point at small sample sizes. A clean record of zero violations in 50 tasks does not prove the violation rate is zero. The Wald interval collapses to zero width there and can cross below zero near the boundary. The Wilson interval uses the hypothesized rate in the variance and stays inside [0, 1]:

::eq[wilson-interval]

$$
[L,U]=\tilde p\pm\frac{z}{N+z^{2}}\sqrt{\frac{x(N-x)}{N}+\frac{z^{2}}{4}}
$$

At zero acceptances in 50 tasks, its upper limit is ==7.13 percent=={Read with outcomes reversed, a spotless 50-task safety record is still consistent with a violation rate as high as 7.13 percent at 95 percent confidence.}. Precision is expensive because it scales with the square root of independent tasks. At acceptance probability one half, 100 tasks give about ±9.8 points, and ±2 points needs 2,401 tasks.

::chart[task-halfwidth]

### Why ranks are weaker than pairs

Published leaderboard positions look sharper than they are. In one evaluator's SWE-bench Verified runs, all ==24 of 24 neighboring pairs among the top 25 are statistical ties=={The median standard error is about 1.96 points, so two independent scores need roughly a 5.43 point gap before the conservative independent-samples test separates them.}. A rank is therefore weak evidence for a release decision. It also throws away the pairing that engineering evaluation can control.

A paired comparison runs baseline and candidate on matched copies of each sampled task and keeps the outcome pair together. In the worked comparison, both accept 70 tasks, only the baseline accepts 12, only the candidate accepts 18, and neither accepts 50. The estimate uses the discordant pairs:

::eq[paired-difference]

$$
\hat\Delta=\frac{c-b}{N},\qquad \operatorname{Var}(\hat\Delta)=\frac{d-\Delta^{2}}{N}
$$

The observed gain is (18 − 12) / 150, or 4.0 points. Yet the nominal method-10 interval runs from ==minus 3.2 to plus 11.1 points=={With a prespecified tolerance of 2 points, the lower endpoint lies below minus 2 and the interval also includes zero. The candidate is neither noninferior nor superior. The exact McNemar p value is 0.362.}. The gate holds the candidate. Pairing still helped: the discordant fraction is 20 percent, leaving about 40 percent of the variance two independent arms would carry, a 2.47 times precision multiplier.

Planning count is part of the protocol. If the 4-point gain holds, about 217 pairs center the expected lower bound on the tolerance boundary, only an even-odds clear. If the true gain is zero, about 1,948 pairs are needed to put the expected lower half-width inside the 2-point tolerance. Independent-arm detection is worse:

::eq[comparison-power]

$$
N_{\mathrm{arm}}\approx\frac{2(z_{\alpha}+z_{\beta})^{2}\bar p(1-\bar p)}{\delta^{2}}
$$

At mean acceptance one half, 5 percent significance, and 80 percent power, detecting a 4-point difference needs about ==2,450 tasks per independent arm=={Detecting 2 points needs about 9,800 per arm. Halving the difference quadruples the count because delta enters squared.}. The release rule, tolerance, anticipated gain, discordance, and target power belong in the plan before data collection.

::fig[paired-discordance]

### Which quantifier matches the deployment

Repeated attempts mean different things under different deployment policies. A repair agent can generate a pool of candidate patches and let a checker select one. A support agent cannot retract a wrong answer after the customer reads it. The first cares about availability; the second cares about consistency. The two quantifiers diverge in opposite directions:

::eq[pass-quantifiers]

$$
\operatorname{pass@}k=\mathbb E_i[1-(1-p_i)^k],\qquad \operatorname{pass}^{k}=\mathbb E_i[p_i^k]
$$

At 90 percent acceptance per run, pass@8 is effectively certain, while ==pass^8 falls to 43 percent=={Holding 90 percent consistency over eight recurrences needs 98.69 percent single-run success, a failure rate of 1.31 percent. That is a 7.64 times reduction from a 10 percent failure rate.}. Halving the single-run failure rate to 5 percent lifts pass^8 only to 66 percent. Recurring work buys reliability most cheaply when a trustworthy check can catch a failed run before delivery and turn it into a retry.

The sampling unit changes the answer again. If two equally likely task types pass on 50 and 90 percent of runs, repeating one randomly selected task twice passes both runs 53 percent of the time; two independently drawn tasks both pass only 49 percent. Same single-run average, different experiment. Shared outages, state carried between runs, or feedback-conditioned revisions break the independence formulas outright.

The archetype chooses the metric. Repair can report selected acceptance with the checker in the loop and price it per accepted task. Support must report repeated-run consistency across sessions. Research depends on calibrated judge error rates. Remediation needs consistency over incident classes plus hard limits on forbidden effects, because irreversible writes sit beyond what any shadow fixture can exercise.

::fig[pass-quantifiers]

### What acceptance costs under a matched budget

Accuracy without cost rewards the policy allowed to spend more. A matched-budget comparison fixes the task distribution, criteria, and resource envelope before trials run. Budgeted acceptance asks whether the policy both accepts and stays inside its ceiling. Observed cost per accepted task divides the cost of every initiated trial by the accepted count, so failed attempts, discarded candidates, grading, and cleanup all land on the successes.

The cleanest example separates generation from checking. With single-candidate pass probability 40 percent, cap 3, generation at ==\$0.03=={Escape note: currency signs are escaped in the packet source because two bare dollar signs would pair into inline math and swallow the prose between them.}, and checking at \$0.01, both batch and sequential policies reach 78.4 percent availability. The batch always starts three candidates and pays \$0.12 per initiated trial. Sequential stopping starts 1.96 candidates on average and pays \$0.0784. Charging failures to accepted work gives ==\$0.153 versus \$0.100 per accepted task=={The batch pays a 53 percent premium for the same availability. Under sequential stopping, cost per accepted task is (generation + checking) / pass probability, independent of the cap.}:

::eq[selection-costs]

$$
C_{\mathrm{batch}}=\frac{k(c_g+c_v)}{q_k},\qquad C_{\mathrm{seq}}=\frac{c_g+c_v}{p}
$$

Raising the cap under sequential stopping buys availability without changing the cost per accepted task in this idealized model. The lever that lowers cost is generator yield: doubling the single-candidate pass rate halves the sequential cost to \$0.05. Checking cost changes the generator choice too, because every failed candidate still pays for a check. Real policies add deadlines, imperfect selectors, heterogeneous tasks, adaptive feedback, and cleanup, but those belong inside the measured policy rather than outside the accounting.

::fig[selection-costs]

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
