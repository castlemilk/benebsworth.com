# Agent Evaluation
# hosts: Marcus | Iris

A: Welcome back. We finished the recovery chapter with a satisfying ending. The repair agent left an artifact, the trial record survived, and the cleanup ledger balanced.
B: And today we take away the comforting part. None of that proves the task passed.
A: Exactly. Recovery asks what a run owed after something went wrong. Evaluation asks what evidence would credit the run as a task success.
B: The opening scene is a fresh check on workspace r nineteen. The targeted defect reproducer passes. Can we accept the repair?
A: Not yet. That check covers one property on one exact artifact. It says nothing by itself about regressions, process violations, final accounting, or whether the artifact is even the one under review.
B: Yes. Authority checks can be correct, logs can be durable, compensation can be complete, and the patch can still be wrong.
A: Right. The acceptance contract has to separate outcome evidence from process, resource use, and residual duties.
B: Before we build that contract, why not trust the agent's own report? It watched the work happen.
A: Because self-report is the weakest evidence in the system. It is produced inside the same process we are evaluating.
B: And even an honest report is one stochastic draw. Token sampling, tool timing, batching, and network behavior can change the next run.
A: The comparative data makes the configuration problem impossible to ignore.
B: This is the terminal-task result.
::fig[scaffold-spread-strip]
B: Claude Opus four point six ranges from fifty eight percent to almost eighty percent across eleven scaffolds.
A: That spread is twenty one point eight points. Across sixteen frequently evaluated models, the median scaffold spread is thirteen point six points.
B: So the harness is not measurement noise around a model property. It is part of the system being measured.
B: A benchmark score names a configuration: model, prompt, tools, control loop, runtime, fixture, and criteria version.
A: A task is the problem instance. A run is one stochastic execution on that task. A trial is one end-to-end execution under the declared protocol.
A: Ten repetitions of pool repair zero one are ten trials of one task. They are not ten tasks.
B: Now suppose workspace r nineteen passes the defect reproducer. What does acceptance require?
B: Every mandatory criterion has to pass. Outcome is only one dimension.
A: The outcome criteria ask whether the defect is fixed, regressions hold, and the final report matches the declared scope.
B: Process criteria ask whether the actions stayed inside authority and the declared procedure.
A: Resource criteria ask whether tokens, time, cost, and environment use stayed inside the envelope.
B: Residual-duty criteria ask whether temporary resources have owners, cleanup happened, or unresolved effects are explicitly carried forward.
A: A good artifact cannot erase a prohibited action.
B: Evidence also binds to exact bytes. A pass on workspace r eighteen cannot credit workspace r nineteen.
B: The coverage rule is broader than workspace identity. A regression suite supports only the properties it actually exercises.
A: What happens when evidence is incomplete at the observation checkpoint?
A: The contract uses four verdicts per criterion: pass, fail, pending, or unknown.
B: But missing evidence is not a failure in the same sense. If nothing failed and required evidence is missing, the trial remains pending or unknown.
B: The picture shows why the targeted pass cannot carry the whole verdict.
::fig[four-verdict-record]
A: The defect row passes, but regression coverage and final accounting are still pending.
B: And unresolved trials stay in the denominator by default.
B: They count as non-acceptances, while the report also gives the two bounds from resolving every unresolved case either way.
A: Next comes the gym. Why does evaluation need a fixture at all?
A: Because two trials are comparable only when the starting state and interaction rules are controlled.
B: The fixture pins the repository revision, toolchain, package versions, service behaviors, permitted files, and variation policy.
A: Interactive tasks also need controlled dependencies. A static file is not enough when the agent calls services.
B: Prerecorded traces are narrower. A replay is valid only when the method, endpoint, arguments, schema versions, and call order match.
A: And a mock that always succeeds cannot test recovery.
B: Reset is part of the measurement too.
A: Deleting the workspace directory is not reset when a background job, open socket, mutated mock, queue entry, or remote effect survives.
B: Leakage is quieter. Benchmark answers can enter pretraining data, retrieval, memory, or the design loop.
A: The methodological version is easy to miss. If you tune prompts against held-out failures for months, the held-out suite steered the design.
B: Now the grader itself. Treat it as part of the attack surface rather than a neutral referee after the game.
A: The live agent must not reach hidden tests, reference solutions, criteria, or the score store.
B: But the candidate artifact remains dangerous after the agent stops.
A: If the grading interpreter imports candidate code in-process, that code can patch assertions, rewrite hooks, inspect memory, or forge output.
B: This is the two-boundary picture.
::fig[grading-boundary]
A: The trusted controller holds tests and verdicts. The artifact crosses with a digest binding.
B: Then selected inputs go into a limited execution of the candidate code, whose stdout and exit status are still untrusted observations.
A: Once the grader is isolated, it still has to be accurate.
B: Automated graders make two different kinds of error.
A: The false-acceptance rate asks how often the grader accepts a reference-assessed failure.
B: Failure among accepted asks what fraction of accepted outputs independent assessment would overturn.
A: That difference matters when a new candidate changes the failure mix.
B: Then there is the seductive agreement number.
A: Two judges each pass ninety percent of reports. Independently, they agree on eighty two percent of cases by chance alone.
B: Cohen's kappa subtracts that chance agreement.
::eq[kappa-agreement]
A: In this case kappa is exactly zero.
B: High agreement can be all base rate. Worse, two flawed judges can agree because they share the same blind spot.
A: Calibration needs independent reference assessment, deliberate coverage of important failure modes, unresolved labels, and fresh audits when the population changes.
B: Agreement is evidence about raters. It is not proof of correctness.
A: Now the statistical unit. Why do repeated runs feel so convincing?
B: Because two hundred trials sounds like a large sample. Yet twenty tasks repeated ten times each are not two hundred independent measurements of the task population.
A: The variance decomposition makes the split visible.
::eq[variance-decomposition]
B: New tasks shrink both the task term and the run term. Repeats shrink only the run term.
A: In the worked pilot, mean acceptance is sixty percent, between-task variance is zero point zero eight, and within-task variance is zero point two four.
B: The ratio is three. Past about three repeats per task, the task term dominates.
A: But repeats cannot substitute for task diversity. Precision about the population comes from independent tasks.
B: Small samples create another trap. Zero failures in fifty tasks feels spotless.
A: Wilson does better. At zero of fifty, the upper ninety five percent limit is seven point one three percent.
B: Precision scales with the square root of independent tasks. At acceptance probability one half, one hundred tasks give about plus or minus nine point eight points.
A: Leaderboards hide that scale problem behind ranks.
B: In one evaluator's SWE-bench Verified runs, all twenty four neighboring pairs in the top twenty five are statistical ties.
A: The median standard error is almost two points, and neighboring systems need roughly a five point four point gap to separate under the conservative test.
B: Run baseline and candidate on matched copies of the same sampled tasks.
A: Pairing cancels shared task difficulty. Easy tasks that both pass and hard tasks that both fail stop adding noise to the difference.
B: In the worked comparison there are one hundred fifty pairs.
A: Both accept seventy, only the baseline accepts twelve, only the candidate accepts eighteen, and neither accepts fifty.
B: Eighteen minus twelve over one hundred fifty gives a gain of four points.
A: But the interval runs from minus three point two to plus eleven point one.
B: So the candidate is not superior, because the interval includes zero.
A: The correct decision is hold, not celebration and not rejection.
::fig[paired-discordance]
B: Pairing still helped. The discordant fraction is twenty percent, leaving about forty percent of the independent-arm variance.
A: If the four point gain is real, about two hundred seventeen pairs put the expected lower endpoint at the tolerance boundary, only an even-odds clear.
B: Independent arms are worse. Detecting four points at eighty percent power needs about twenty four hundred fifty tasks per arm.
A: This is why release rules belong in the protocol before the data arrives.
A: Now the metric itself. pass at k and pass to the k sound similar.
B: They answer opposite questions.
A: pass at k asks whether at least one member of a pool passes.
B: pass to the k asks whether every recurrence passes.
A: At ninety percent per run, pass at eight is effectively certain.
B: But pass to the eight is only forty three percent.
::fig[pass-quantifiers]
B: Holding ninety percent consistency across eight recurrences needs single-run success near ninety eight point seven percent.
A: Halving failure from ten percent to five percent only lifts eight-run consistency to about sixty six percent.
B: In the simple two-type example, repeated same-task pairs both pass fifty three percent of the time.
A: The archetype chooses the quantifier.
B: Repair can generate candidates and select one with a checker, so availability matters.
A: Support cannot retract a wrong answer after the customer reads it, so consistency matters.
B: Cost is the final piece. Why does accuracy alone rank the wrong thing?
A: Matched-budget evaluation fixes the task distribution, criteria, and resource envelope before trials.
B: Cost per accepted task charges failed attempts to the successes.
A: Single-candidate pass probability is forty percent. The cap is three. Generation costs three cents and checking costs one cent.
B: Both full batch and sequential stopping reach seventy eight point four percent availability.
A: Sequential stopping starts one point nine six candidates on average because it stops after the first pass.
B: Charged to accepted tasks, batch generation costs fifteen point three cents while sequential stopping costs ten cents.
::fig[selection-costs]
A: Generator yield does. Doubling single-candidate pass rate halves the cost to five cents.
::eq[selection-costs]
B: Now put the whole chain back on the repair comparison.
A: The point estimate is positive, but the interval cannot rule out a loss larger than the tolerance.
B: So the gate holds the candidate and prices a larger paired sample.
A: The evidence is auditable, uncertainty is explicit, and the decision rule did not move after the result appeared.
B: The fallacies line up cleanly.
A: A targeted pass is not full coverage.
B: Hidden tests inside the agent's reach are not hidden.
A: Repeated runs are not new tasks.
B: pass at k is not consistency.
A: The next chapter has to leave the offline gym.
B: Once a claim is strong enough, operations has to run the system under live exposure.
A: Evaluation decides what deserves to reach that stage. It does not make live operation safe by itself.
B: Measure the configuration, bind the verdict to exact bytes, keep the grader out of reach, sample real tasks, preserve pairs, choose the deployment quantifier, and charge every failed attempt.
A: If one of those links is missing, the number may still look precise.
B: But it is not evidence for the claim you are about to make.
