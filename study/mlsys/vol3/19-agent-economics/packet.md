---
title: "Agent Economics"
chapter: "vol3/19"
description: "Agent economics as cost per accepted task: why a tenth-price model can cost more per accepted repair, prefix-cache and compaction payback arithmetic, retry budgets under early stopping, critical-path acceleration bounds, cascade cost-versus-time accounting with false-accept harm, capacity sizing per resource boundary, budget conservation across a delegation tree, and pricing the choice between a deterministic program, a single call, and a bounded loop."
openingQuestion: "A model whose tokens cost a tenth of the frontier price fails three times as often on the repair workload. Before you route traffic to it, which single number tells you whether the switch saves money, and what does the bill behind one accepted repair actually contain?"
---

# Agent Economics: Study Packet

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/19_agent_economics/19_agent_economics.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

The unit of agent economics is the cost per accepted task, not the price per token. The bill behind one accepted repair includes every rejected attempt, every resent token, every sandbox second, every verification run, and the human triage of failures, all divided across the cohort by the count of accepted outcomes. Once the bill is measured honestly, the operational questions of the volume turn into arithmetic: how much of context can be reused before compaction pays, whether retrying a cheap configuration beats one strong call, which spans on the critical path are worth accelerating, when a cascade undercuts a single strong model, how queueing charges interest on load gains, and which architecture resolves tickets cheapest once the human fallback is priced in. Token prices at fixed capability fell at least tenfold per year across the Epoch AI series through early 2025, some by hundreds of times, and every one of those decisions still has to be made because the price decline does not answer any of them.

## Guided notes

### Price the accepted task, not the token

The opening trap is concrete. A hundred repair tickets go through two configurations. The frontier model takes 4 turns per ticket with 16,000 input tokens and 800 output tokens per turn at \$3 per million input and \$15 per million output. The cheap model costs a tenth of those token prices but needs 7 turns at 28,000 input and 1,200 output per turn. Every attempt also runs a sandboxed environment at \$0.03 per turn and a verification pass at \$0.05 per attempt.

The frontier model's per-attempt bill is \$0.240 in model tokens, \$0.410 all-in. The cheap model's is \$0.069 in model tokens, \$0.329 all-in. Token prices fell by a factor of ten and the all-in attempt cost fell by only ==19.8 percent=={The per-turn environment charge and the verification charge do not scale with token price, and the cheap model burns more turns at longer contexts.}, far short of the 66.7 percent cut needed to tie. Then acceptance enters. The frontier configuration is accepted on 75 of 100 tickets; the cheap one on 25. The cohort totals are nearly equal, \$41 against \$32.89, but the cost per accepted task is \$0.55 against \$1.32. ==The tenth-price model costs 2.4 times more per accepted task.=={Cost per accepted task divides total cohort spend by accepted count; a cheaper attempt that fails more often can lose on the only quantity the business receives.}

::eq[cost-per-accepted-task]

$$
\begin{aligned}
C_{\mathrm{task}} &= \frac{S_{\mathrm{cohort}}}{N_{\mathrm{acc}}}\\
c_{\mathrm{att}} &= c_{\mathrm{model}} + c_{\mathrm{env}} + c_{\mathrm{verif}}
\end{aligned}
$$

The ratio is a cohort quantity. Dividing each ticket's spend by its own outcome and averaging the ratios is not the same number, because the accepted count is a single shared denominator across all initiated tasks. Add a \$10 human triage charge for each rejection and the comparison widens further: \$3.88 per accepted task against \$31.32, a factor of 8.1. The cheap model generates three failed attempts per acceptance where the frontier generates a third of one, and ==every rejection is a liability=={Failed candidates consume sandbox time, verification budget, and human attention without producing any accepted outcome.} that downstream accounting has to absorb somewhere.

> [!note] Reading the marks
> Amber dotted marks in this packet carry hover cards explaining why a phrase matters. Tap or tab to them.

::fig[token-price-fallacy]

A complete cost report therefore carries more than a single ratio: total spend, the accepted count with its confidence bounds, latency distributions, pending statuses, and outstanding liabilities for work that has been dispatched but not yet settled. A trajectory whose invoice has not arrived is not free; it is an unresolved position on the ledger. The next question is which parts of the per-attempt bill can be attacked directly, and the largest line item is usually resent context.

### Reuse the prefix, then price the compaction

The 30-turn repair trajectory from earlier in the volume resends its growing history on every turn: an 8,000-token first prompt that grows by 1,500 tokens per turn, with 200 output tokens per turn. Across the whole episode the runtime sends 892,500 tokens. Without prefix caching, input alone costs \$2.678 at \$3 per million. With the cache billing 90 percent of input at a tenth of the price, input costs \$0.407, and the total bill falls from \$2.768 to \$0.497, a 5.6-fold reduction. The output tokens, \$0.090, are untouched either way, and ==the cache miss is itself a priced event=={A lookup that misses the cache reprocesses those prefix tokens at full input price; the discount applies only to reuse that actually hits.} at \$0.227 across the trajectory.

Caching shrinks the bill but the context still grows, and long contexts cost attention quality as well as money. Compaction rewrites the history into a summary. At turn 16 the trajectory compresses down to 12,000 tokens using a 1,500-token summary call. The compaction itself costs \$0.0585 up front: writing the summary plus re-priming the cache. Each subsequent turn then saves \$0.00555 because the resent prefix is shorter. The arithmetic is a payback question: the upfront charge divided by the per-turn saving says compaction ==breaks even 12 turns after it runs=={A compaction that pays back within the remaining horizon saves money; one that does not is a pure cost, however much it helps attention.}. With 15 turns left in this trajectory it barely clears, a net saving of \$0.00255 by the end. Halve the cached-input discount and the payback stretches to 23 turns, past the horizon: the same compaction at the same accuracy never pays for itself.

::eq[compaction-payback]

$$
\begin{aligned}
N_{\mathrm{payback}} &= \frac{C_{\mathrm{compact}}}{\text{per-turn saving}}\\
\text{worth it iff}\quad N_{\mathrm{payback}} &< \text{turns remaining}
\end{aligned}
$$

::fig[compaction-payback]

Two operational details ride along. First, cached tokens count at full weight toward the provider's token-per-minute rate allowance even though they are billed at a discount: caching lowers the bill without raising the admission ceiling, a point that returns in capacity planning. Second, compaction is lossy. If the summary drops a constraint the repair depends on, the saved cents buy a failed acceptance worth dollars in the other direction. The payback arithmetic prices the mechanism; the acceptance contract decides whether the mechanism is admissible at all.

### Budget retries against acceptance, not against hope

Caching and compaction lower what one trajectory costs. Retry budgets instead buy acceptance: fund more attempts and more of the cohort succeeds. The idealized analysis assumes independent attempts with identical acceptance probability p at all-in cost c each, stopping at the first acceptance or after at most k attempts. Coverage after k attempts is $1-(1-p)^k$. The expected number of attempts executed is the coverage divided by p, and dividing expected spend by expected accepted count collapses to exactly ==c/p regardless of the cap=={Under independent identical attempts with early stopping, raising the retry cap buys coverage for free at the margin: cost per accepted task is invariant. Raising the cap is a coverage decision, not a cost-efficiency decision.}.

::eq[retry-coverage]

$$
\begin{aligned}
\mathrm{coverage}(k) &= 1-(1-p)^{k}\\
\frac{\mathbb{E}[\text{spend}]}{\mathbb{E}[\text{accepted}]} &= \frac{c}{p}
\end{aligned}
$$

The worked comparison pits a cheap configuration at \$0.10 per attempt with 30 percent acceptance against a strong one at \$0.40 with 70 percent, allowing up to 5 cheap attempts. Sequential retry with early stopping covers 83.2 percent of tasks at 2.773 expected attempts, \$0.277 per submitted task and \$0.333 per accepted task. The single strong call covers only 70 percent at \$0.571 per accepted. Running all 5 cheap attempts in parallel as an unconditional batch reaches the same coverage but pays \$0.601 per accepted, a 1.8-fold premium over sequential, because the batch cannot stop early. ==Sequential cheap retry wins on both axes here=={Higher coverage and lower cost per accepted task; the strong model only wins when its acceptance per dollar, c/p, beats the cheap configuration's, or when latency deadlines forbid serial attempts.}: the parallel burst is a latency purchase, not an economy.

Three corrections keep the theorem honest. Production workloads mix easy and hard tasks; early stopping filters the easy ones out in the first rounds, so later attempts draw from a harder surviving pool and realized coverage grows roughly log-linearly in samples rather than saturating as the single-p model predicts. Repeated sampling also raises false-acceptance risk: more candidates means more chances for a flawed patch to slip through the verifier. And the environment is not stationary, so the independence assumption itself has to be measured per task over repeated runs rather than assumed.

::fig[retry-coverage]

### Accelerate the critical path, not the model

The latency side of the ledger has its own trap. Instrument one short repair episode end to end: all model calls together take 29.25 seconds, required test execution takes 245.6 seconds, sandbox creation and snapshot export take 37.35 seconds, and runtime initialization takes 0.2 seconds, for a 312.4-second whole. Model work is 9.4 percent of elapsed time. A 4-fold acceleration of every model call saves 21.94 seconds and speeds the episode up by ==1.08 times, not 4=={Amdahl's law applied to the episode: accelerating a component that is 9.4 percent of elapsed time caps the whole-episode gain at 1/(1-0.094) = 1.10 even at infinite speedup.}. Even infinitely fast inference caps at 1.10 times. Halving the test suite while keeping the same coverage saves 122.8 seconds, five times more, and it also shortens the sandbox lease, which feeds back into the cost account.

::eq[amdahl-acceleration]

$$
\begin{aligned}
T' &= T\left[(1-f) + \frac{f}{s}\right]\\
\text{ceiling:}\quad \lim_{s\to\infty}\frac{T}{T'} &= \frac{1}{1-f}
\end{aligned}
$$

::fig[episode-amdahl]

The general object is the critical path: the longest chain of true dependencies in the execution graph, counting only disjoint non-overlapping intervals. Reading it off a trace requires care, because nested parent spans double-count, concurrent siblings inflate, and uninstrumented gaps must stay explicitly unexplained rather than being attributed to neighbors. Each span type has its own lever. Model input reading shrinks with cache-stable layout and smaller contexts; generation shrinks with shorter outputs, smaller reasoning budgets, and speculative decoding; sandbox time shrinks with warm pools, snapshots, and test selection. Every lever is admissible only if the acceptance contract and its evidence survive unchanged.

Speculative decoding carries two break-evens, not one. Inside the model call, the draft tokens cost compute, so the acceptance rate of draft proposals must be high enough that saved target-model passes cover the drafting overhead; in the chapter's scenario a highly accepted draft yields up to a 3.6-fold generation speedup where a poorly accepted one degrades to 0.3, a slowdown. And on the critical path, even a genuinely faster generating span pays nothing if generation is not on the critical path at all. In this repair episode, it mostly is not.

### Cascade models, and price the gate errors

Routing spreads work across models of different strength. The cascade scenario runs 100,000 code-edit tasks through three tiers costing \$0.0004, \$0.002, and \$0.06 per call with conditional acceptance rates of 60, 70, and 95 percent at each reached tier, plus an output gate at \$0.001 per check. Sending everything straight to the strong model accepts 97,000 tasks for \$6,100, which is \$0.0629 per accepted task. The cascade accepts 60,000 at the first tier, 28,000 of the 40,000 that reach the second, and 11,400 of the 12,000 that reach the third: 99,400 accepted, higher coverage than the direct route, for \$992 total, or \$0.00998 per accepted task, ==6.3 times cheaper with better coverage=={The cascade wins on money and coverage simultaneously because cheap tiers handle the easy majority; the tradeoff arrives in time, not in acceptance.}. The cost shows up in the clock: mean completion time 1.718 seconds against the direct route's faster turnaround, and the tail that traverses all tiers plus the gate takes 6.75 seconds against 4.9 direct.

::fig[cascade-funnel]

Escalation costs time more than money. Two disciplines keep the cheap money from becoming expensive damage. First, when a tier escalates, pass bounded diagnostic evidence and the identity of the failed candidate, treated as untrusted input. Forwarding the full transcript inflates prompt spend at the expensive tier and biases the stronger model toward repeating the same mistakes. Second, an accepted result is not automatically a correct result. If a false acceptance carries remediation cost H, the honest expected cost per initiated task adds $\Pr(\mathrm{FA})\cdot\mathbb{E}[H\mid\mathrm{FA}]$ to the execution cost, with the false-accept probability evaluated over initiated tasks. A lint gate that passes a broken patch at 0.9 percent with \$10 of harm each adds real money to a cascade whose tier prices are fractions of a cent. And ==catastrophic harm is not priced in at all=={Irreversible or catastrophic outcomes stay constrained by authority limits regardless of expected monetary value; expected cost is not the right frame for them.}, it is forbidden by operational limits whatever the arithmetic says.

The routing rule itself is a comparison of expected values. A candidate policy is worth its extra cost when the acceptance-probability gain times the value of an accepted outcome exceeds the cost difference. After a cheap attempt has already failed, the comparison restarts with the sunk spend excluded: the remaining choice is escalation versus stopping versus human fallback, priced on what is left to gain.

### Size capacity per resource boundary

Admitting one 20-minute repair trajectory per minute holds 20 sandboxes open concurrently while sending 60 model calls per minute to the inference pool. A trajectory is not a request: it is a long-lived resident holding several resources at once, each for a different interval. Little's law, $L = \lambda T$, applies ==separately at each resource boundary=={Sandbox leases, retained KV-cache memory, active model workers, and external API calls each have their own arrival rate and holding interval; a single concurrency counter cannot size them all.}: sandbox leases, attention-state memory, model workers, external calls.

::eq[littles-law]

$$
\begin{aligned}
L &= \lambda\,\mathbb{E}[T]\\
\text{admissions for goodput } G:\quad \lambda &= \frac{G}{a}
\end{aligned}
$$

The fleet arithmetic runs as follows. One admission per minute, 20 minutes of mean residence, gives 20 concurrent trajectories. Each makes 60 calls of 30,000 quota-counted tokens on average: 1.8 million tokens per trajectory, 1.8 million tokens per minute of demand against a provider allowance of 2 million per minute, ==90 percent of the quota at steady state=={The quota counts cached input at full weight even though it bills at a discount; prefix caching cuts the bill but does not move this ceiling.}. The admission ceiling is 1.11 trajectories per minute. Now the coupling that makes economics and capacity the same subject: if acceptance drops by a tenth, admissions for fixed goodput scale by 1/a, and mean demand rises to consume the entire allowance with zero headroom for bursts. A model or prompt change that lowers acceptance is a capacity change, not just a quality regression.

Queueing prices the other end of the same trade. Driving a serving pool harder lowers the amortized hardware cost per call, but waiting time multiplies silently across every serial step of every resident trajectory. With a 1-second mean service time, arrival variation coefficient squared of 2 and service coefficient squared of 4, the Kingman approximation gives mean queue waits of 7 seconds at 70 percent server load and 27 seconds at 90 percent. At a holding cost of \$0.002 per second for the sandboxes and state kept open while waiting, that is \$0.014 against \$0.054 per call in pure waiting waste: ==a 3.9-fold wait increase for a 28.6 percent throughput gain=={Near saturation, small gains in server load are bought with disproportionate queueing delay, and the delay compounds across every serial step of multi-call trajectories while the waiting resources stay leased.}.

::eq[kingman-wait]

$$
\begin{aligned}
\mathbb{E}[W_q] &\approx \frac{\rho}{1-\rho}\cdot\frac{c_a^2+c_s^2}{2}\cdot\mathbb{E}[S]\\
P_{\mathrm{tail}}(n) &= 1-(1-p_{\mathrm{tail}})^{n}
\end{aligned}
$$

The tail compounds too. If each model call has a 1 percent chance of a slow-tail response, a 30-call trajectory sees at least one tail with probability $1-0.99^{30}$, which is 26 percent. One slow call in thirty is not a rare event at the trajectory level; it is a quarter of all episodes, and every sandbox in the fleet waits through it.

::fig[queue-price]

### Buy capacity or rent it: the break-even crossing

Per-token API billing and dedicated capacity price the same inference two ways. The scenario compares a dedicated host at \$28 per hour, serving a reference rate of 1,200 tokens per second, against API pricing at \$3 per million input and \$15 per million output with 80 percent of input cached at \$0.3 per million and an input-to-output ratio of 5. The cache discounts the weighted input price to \$0.84 per million. At 52 percent load the API path costs \$43.13 per hour while the dedicated host costs \$32.49, saving \$10.64 per hour. The crossing sits at ==37.7 percent load with the cache discount in force, 23.1 percent without it=={Cache discounts on the API side raise the load at which dedicated capacity wins; pricing comparisons that ignore the cache mix pick the wrong side of the crossing.}: below the crossing the API is cheaper, above it the dedicated host wins, and the discount on cached input moves the boundary itself because it makes the API cheaper at every load. The comparison only holds while the host can actually serve the load, and burst tolerance, failover, and the residency costs of the previous section all sit outside the simple crossing.

### Govern spend as a conserved quantity

Cost accounting becomes governance when the numbers are enforced before dispatch rather than reported after settlement. The running scenario gives a root repair task \$5, of which planning spends \$0.042. Two children are funded by allocation: \$1.20 to a trace child and \$2.50 to a fuzz child. The conservation law is strict: at every moment, settled plus reserved plus free equals the original \$5, across the whole delegation tree, and ==delegation partitions the balance without creating new money=={A child's allocation is an internal partition of the parent's budget, not a fresh allowance; the windowed admission limit likewise spans the whole tree rather than resetting per worker.}.

The failure mode that makes this machinery necessary is the late invoice. The fuzz child is stopped with \$1 still pending against provider reservations. Its apparent free balance reads \$1.65, but the true free balance is \$0.65 because the pending charge may still settle. Releasing the reservation early overcommits the root's bound. When the invoice finally arrives at \$0.70, less than the \$1 held back, only the unused part is released: free moves from \$0.65 to \$0.95. The final ledger settles exactly once per charge: \$0.042 planning plus \$0.38 trace plus \$0.85 fuzz plus \$0.70 late equals \$1.972 settled, \$3.028 free, zero reserved, ==every dollar accounted for exactly once=={The conservation invariant is the testable property: settled plus reserved plus free equals the root budget at every hop and every moment, whatever order invoices arrive in.}.

::fig[budget-ledger]

Retrospective alarms cannot do this work. A burn-rate alarm over a trailing window stays quiet while expensive requests are in flight and spikes only after the money is gone, because external billing is delayed. The enforceable control is prospective: an admission limit that sums the bounded charges of every billable operation admitted within the trailing window and rejects new dispatches that would exceed it, checked atomically at admission alongside the cumulative balance. The charge bound stays in the window until its admission timestamp ages out, so a fast-completing burst cannot cheat the limit by finishing quickly. Two refinements keep the limit from hurting itself: cancellation and settlement traffic needs a protected lane, because a rate limiter that blocks finalization queries starves the very mechanism that releases reservations; and a semantic watchdog that detects a non-converging loop places the trajectory on admission hold, blocking new ordinary spend while outstanding liabilities stay reserved and the escalation workflow runs.

### Price the architecture, not the ideology

The final decision assembles everything: for a recurring task type, should the system be a deterministic program, a fixed workflow with model calls, a bounded model-directed loop, or a delegated tree? The book's answer is empirical, and the comparison has to hold the acceptance contract constant across candidates. Verification is neither relaxed for the single call nor tightened for the loop.

The scenario prices 10,000 dependency-upgrade tickets a month. A deterministic rule rewriter costs \$0.001 per attempt and accepts 32 percent. A single frontier call costs \$0.045 and accepts 68 percent. A bounded loop on a lightweight model costs \$0.006 per reached turn, caps at three turns, and accepts with conditional probabilities 55, 42, and 30 percent per reached turn. Every candidate pays the same \$0.002 verification, and rejected tickets escalate to a human engineer at \$35 per ticket, resolving 90 percent of what it receives. The service must resolve at least 95 percent of tickets in total.

The loop's automated acceptance compounds across turns: it reaches turn 1 always, turn 2 with probability 0.45, turn 3 with probability 0.45 times 0.58, and accepts 81.73 percent overall while running fewer than two turns on average. But the architecture decision turns on ==the difference between cost per automated acceptance and cost per resolved ticket=={Dividing automated spend by automated acceptances hides the human fallback; dividing total spend including fallback by all resolved tickets makes expensive human resolutions masquerade as automated successes. Both numbers are needed, and the resolution floor constrains the choice.}.

::eq[loop-acceptance]

$$
\begin{aligned}
P_{\mathrm{loop}}(T) &= 1-\prod_{t=1}^{T}\left(1-p_t\right)\\
C_{\mathrm{resolved}} &= \frac{\bar{c}+(1-p)\,H}{p+(1-p)\,h}
\end{aligned}
$$

The rule for sizing the loop cap falls out of the same algebra. When the fallback resolves everything it receives, extending the cap by one turn lowers expected spend per resolved ticket whenever that turn's conditional acceptance times the fallback cost exceeds the turn cost, $p_t H > c_t$. Here \$35 of fallback against a \$0.006 turn makes even a weak third turn obviously worth running. Automation-only cost rankings and combined-policy rankings genuinely differ: the rules rewriter is cheapest per automated acceptance, but the loop resolves enough extra tickets to dominate once the fallback bill is included, and the single frontier call is dominated on both. Across 10,000 tickets the loop policy settles at \$64,081.88 for the month and resolves about 9,817 tickets, clearing the 95 percent floor where pure automation cannot.

The H·S·A frame names what every candidate architecture must pay for: horizon multiplies the steps whose expected distribution prices consumption and failure exposure, state costs retrieval and retention wherever it lives, and authority decides which operations need admission checks, evidence collection, and settlement. None of these dictate the architecture. They dictate the obligations the comparison must price.

### Read the bill as a design instrument

The closing synthesis runs the same machinery across contrasting workloads and shows each one bound by a different term. A repair fleet is bounded by acceptance-driven admissions against the token quota. A research workload with long horizon and small acceptance is bounded by the cost per accepted task itself, where false-acceptance harm dominates. A burst fan-out is bounded by the queueing charge and the tail compounding across many parallel calls. A steady high-volume pipeline crosses into dedicated capacity. The price of an agent is not a property of the model; it is a property of the workload meeting the serving arrangement, and the engineering contribution is measuring honestly enough that the arithmetic can be trusted. The remaining question the volume leaves open is what happens when the decline in price at fixed capability, at least tenfold a year across every series measured, meets workloads whose acceptance is itself the scarce resource: capability gets cheaper, but ==verification, triage, and trust do not fall with token prices=={The lines of the bill that scale with failures rather than tokens (verification, human triage, false-accept harm, held capacity during waits) become the dominant terms as token prices collapse, which is why the accounting machinery outlives any particular price sheet.}, and those terms come to dominate the bill.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Cost per accepted task | Total cohort spend ÷ accepted count, undefined when no tasks are accepted | The single comparison quantity for configurations evaluated under the same acceptance contract. |
| All-in attempt cost | Model tokens + environment lease + verification charge per attempt | Explains why a 71.3 percent token-price cut became only a 19.8 percent attempt-cost cut. |
| Independent-trials coverage | coverage(k) = 1 − (1 − p)ᵏ for k attempts at per-attempt acceptance p | Coverage planning under early stopping; cost per accepted stays c/p regardless of k. |
| Sequential vs batch retry premium | k ÷ expected sequential attempts, here 5 ÷ 2.773 ≈ 1.8× | The latency purchase made by parallel batches; justified by deadlines, not cost. |
| Amdahl ceiling for one component | 1 ÷ (1 − f) for component fraction f of elapsed time | Screen any acceleration purchase before buying: here 1.10× for all of inference. |
| Compaction payback horizon | Upfront compaction cost ÷ per-turn saving, here 12 turns against 15 remaining | Compaction is worth running only when payback fits inside the remaining horizon. |
| Little's law per boundary | L = λT applied separately at each resource boundary | Sandbox concurrency, quota demand, and model-pool load each size from their own arrival rate and holding interval. |
| Goodput admission scaling | λ = G ÷ a for goodput G at acceptance fraction a | A relative drop in acceptance is a capacity change: a tenth of acceptance loss here saturates the full token quota. |
| Kingman mean wait | ρ/(1−ρ) · (cₐ²+cₛ²)/2 · E[S]; 7 s at ρ=0.7 vs 27 s at ρ=0.9 in the scenario | Prices load gains in waiting waste before pushing a serving pool harder. |
| Tail compounding | 1 − (1 − p_tail)ⁿ; 1% per call × 30 calls = 26% per trajectory | Trajectory-level tail exposure is far higher than per-call rates suggest. |
| Cascade expected cost per initiated task | Sum over tiers of reach probability × tier cost, plus gate and escalation charges | Compares routing policies on money; compare latency distributions separately. |
| False-accept harm | E[cost] + Pr(FA) · E[harm given FA], probability over initiated tasks | Prices gate errors into the cascade; catastrophic harm stays governed by authority, not price. |
| Bounded-loop acceptance | 1 − ∏(1 − p_t) over reached turns with conditional acceptance p_t | Converts per-turn acceptance into whole-loop automated resolution. |
| Loop cap rule | Extend the cap one turn when p_t · H > c_t (fallback resolves all it receives) | Sizes the retry budget against the price of the human fallback. |
| Combined cost per resolved ticket | [c̄ + (1 − p)H] ÷ [p + (1 − p)h] | The honest end-to-end metric once human escalation is part of the policy. |

## Glossary

- **Cost per accepted task**: Total spend across all attempted tasks in a cohort divided by the number meeting the acceptance contract.
- **Cohort ratio**: A ratio computed from aggregate numerator and denominator over a population, distinct from the mean of individual ratios.
- **All-in attempt cost**: The full cost of one execution attempt: model tokens, environment lease, orchestration, and verification.
- **Outstanding liability**: Spend committed but not yet settled, such as in-flight provider calls whose invoices have not arrived.
- **Prefix caching**: Reuse of a shared prompt prefix's computed attention state across calls, billed at a discount on reuse.
- **Compaction**: Rewriting a trajectory's history into a shorter summary, trading an upfront cost and information loss against per-turn savings.
- **Coverage**: The fraction of tasks accepted at least once within the attempt budget.
- **Critical path**: The longest chain of true dependencies in the execution graph, setting the lower bound on completion time.
- **Speculative decoding**: Generation accelerated by a cheap draft model whose token proposals the target model verifies in parallel.
- **Model cascade**: A routing policy that tries cheap models first and escalates unresolved tasks to stronger tiers.
- **False acceptance**: A candidate accepted by the verification gate that violates an independently assessed operational criterion.
- **Trajectory goodput**: The number of distinct tasks accepted under a declared contract per unit of observation time.
- **Kingman approximation**: A heavy-traffic estimate of mean queue wait from server load and the squared coefficients of variation of arrivals and service.
- **Squared coefficient of variation**: Variance divided by squared mean; measures burstiness of interarrival or service times.
- **Budget conservation**: The invariant that settled plus reserved plus free balances equal the root allocation at every node of a delegation tree.
- **Admission limit**: A prospective control that rejects new billable dispatches whose bounded charges would exceed a windowed spending rate.
- **Spending alarm**: A retrospective monitor of settled charges over a trailing window; useful for alerting, incapable of prevention.
- **Semantic watchdog**: A runtime component that detects a non-converging loop from progress evidence and places the trajectory on admission hold.
- **Combined resolution**: The end-to-end probability that a ticket is resolved by automation or human fallback in cascade.
- **Sunk cost**: Spend already incurred, which must be excluded when pricing the remaining escalation decision.

## → Ben's world

- The benchmark harness already measures per-task cost per model; extending it to cost per accepted task means dividing total run spend including failed structural parses by accepted completions, which changes model rankings whenever EMPTY or broken outputs are common. The harness's honest-sweep discipline is the same cohort accounting this chapter prices.
- The shared droplet is a dedicated-capacity decision already made: four polling services on one fixed-cost box because per-request serverless pricing loses above the crossing load for steady workloads. The crossing calculation here is the same arithmetic with the cache-discount twist.
- Doc-analyser's crawl fan-out is the queueing problem verbatim: a burst of concurrent renders multiplies per-render API reads while every render holds resources open, and the waiting waste compounds exactly like the sandbox leases in the Kingman calculation.
- Greenveil's bot-gating of secondary reads is admission control in this chapter's sense: rejecting work before dispatch based on what it would commit, rather than alarming on the settled bill afterward.

## Open questions

- In the benchmark harness, how large is the false-acceptance term: scored tasks that pass structural checks while being operationally wrong, and what remediation cost should they carry when comparing runners?
- For droplet-hosted services, where does the actual load sit relative to the 37.7 percent-style crossing, and how sensitive is the answer to the cached-input share of real traffic?
- Across real repair workloads, how quickly does the surviving-pool effect bend retry coverage away from the independent-trials prediction, and at what attempt count does the single-p model become useless for budgeting?
- When token prices fall another tenfold, which term of the bill becomes dominant: verification compute, human triage, held capacity during queueing, or false-accept harm?
