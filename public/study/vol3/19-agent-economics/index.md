---
title: "Agent Economics — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/19_agent_economics/19_agent_economics.html"
canonical_url: "https://benebsworth.com/study/vol3/19-agent-economics/"
---

# Agent Economics: Study Packet

A model whose tokens cost a tenth of the frontier price fails three times as often on the repair workload. Before you route traffic to it, which single number tells you whether the switch saves money, and what does the bill behind one accepted repair actually contain?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/19_agent_economics/19_agent_economics.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

The unit of agent economics is the cost per accepted task, not the price per token. The bill behind one accepted repair includes every rejected attempt, every resent token, every sandbox second, every verification run, and the human triage of failures, all divided across the cohort by the count of accepted outcomes. Once the bill is measured honestly, the operational questions of the volume turn into arithmetic: how much of context can be reused before compaction pays, whether retrying a cheap configuration beats one strong call, which spans on the critical path are worth accelerating, when a cascade undercuts a single strong model, how queueing charges interest on load gains, and which architecture resolves tickets cheapest once the human fallback is priced in. Token prices at fixed capability fell at least tenfold per year across the Epoch AI series through early 2025, some by hundreds of times, and every one of those decisions still has to be made because the price decline does not answer any of them.

## Guided notes

### Price the accepted task, not the token

The opening trap is concrete. A hundred repair tickets go through two configurations. The frontier model takes 4 turns per ticket with 16,000 input tokens and 800 output tokens per turn at \$3 per million input and \$15 per million output. The cheap model costs a tenth of those token prices but needs 7 turns at 28,000 input and 1,200 output per turn. Every attempt also runs a sandboxed environment at \$0.03 per turn and a verification pass at \$0.05 per attempt.

The frontier model's per-attempt bill is \$0.240 in model tokens, \$0.410 all-in. The cheap model's is \$0.069 in model tokens, \$0.329 all-in. Token prices fell by a factor of ten and the all-in attempt cost fell by only **19.8 percent** *(why it matters: The per-turn environment charge and the verification charge do not scale with token price, and the cheap model burns more turns at longer contexts.)*, far short of the 66.7 percent cut needed to tie. Then acceptance enters. The frontier configuration is accepted on 75 of 100 tickets; the cheap one on 25. The cohort totals are nearly equal, \$41 against \$32.89, but the cost per accepted task is \$0.55 against \$1.32. **The tenth-price model costs 2.4 times more per accepted task.** *(why it matters: Cost per accepted task divides total cohort spend by accepted count; a cheaper attempt that fails more often can lose on the only quantity the business receives.)*

**Eq 1 · Cost per accepted task**
$$
\begin{aligned}
C_{\mathrm{task}} &= \frac{S_{\mathrm{cohort}}}{N_{\mathrm{acc}}}\\
c_{\mathrm{att}} &= c_{\mathrm{model}} + c_{\mathrm{env}} + c_{\mathrm{verif}}
\end{aligned}
$$

The ratio is a cohort quantity. Dividing each ticket's spend by its own outcome and averaging the ratios is not the same number, because the accepted count is a single shared denominator across all initiated tasks. Add a \$10 human triage charge for each rejection and the comparison widens further: \$3.88 per accepted task against \$31.32, a factor of 8.1. The cheap model generates three failed attempts per acceptance where the frontier generates a third of one, and **every rejection is a liability** *(why it matters: Failed candidates consume sandbox time, verification budget, and human attention without producing any accepted outcome.)* that downstream accounting has to absorb somewhere.

> **note: Reading the marks**
> Amber dotted marks in this packet carry hover cards explaining why a phrase matters. Tap or tab to them.

![The token price fallacy](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/token-price-fallacy.svg)

*Per-attempt cost barely moves (\$0.41 vs \$0.33) when token prices fall tenfold, because environment and verification charges do not scale with tokens. Cost per accepted task reverses the ranking: \$0.55 frontier against \$1.32 cheap, since the cheap configuration is accepted on only 25 of 100 tickets.*
A complete cost report therefore carries more than a single ratio: total spend, the accepted count with its confidence bounds, latency distributions, pending statuses, and outstanding liabilities for work that has been dispatched but not yet settled. A trajectory whose invoice has not arrived is not free; it is an unresolved position on the ledger. The next question is which parts of the per-attempt bill can be attacked directly, and the largest line item is usually resent context.

### Reuse the prefix, then price the compaction

The 30-turn repair trajectory from earlier in the volume resends its growing history on every turn: an 8,000-token first prompt that grows by 1,500 tokens per turn, with 200 output tokens per turn. Across the whole episode the runtime sends 892,500 tokens. Without prefix caching, input alone costs \$2.678 at \$3 per million. With the cache billing 90 percent of input at a tenth of the price, input costs \$0.407, and the total bill falls from \$2.768 to \$0.497, a 5.6-fold reduction. The output tokens, \$0.090, are untouched either way, and **the cache miss is itself a priced event** *(why it matters: A lookup that misses the cache reprocesses those prefix tokens at full input price; the discount applies only to reuse that actually hits.)* at \$0.227 across the trajectory.

Caching shrinks the bill but the context still grows, and long contexts cost attention quality as well as money. Compaction rewrites the history into a summary. At turn 16 the trajectory compresses down to 12,000 tokens using a 1,500-token summary call. The compaction itself costs \$0.0585 up front: writing the summary plus re-priming the cache. Each subsequent turn then saves \$0.00555 because the resent prefix is shorter. The arithmetic is a payback question: the upfront charge divided by the per-turn saving says compaction **breaks even 12 turns after it runs** *(why it matters: A compaction that pays back within the remaining horizon saves money; one that does not is a pure cost, however much it helps attention.)*. With 15 turns left in this trajectory it barely clears, a net saving of \$0.00255 by the end. Halve the cached-input discount and the payback stretches to 23 turns, past the horizon: the same compaction at the same accuracy never pays for itself.

**Eq 2 · Compaction payback horizon**
$$
\begin{aligned}
N_{\mathrm{payback}} &= \frac{C_{\mathrm{compact}}}{\text{per-turn saving}}\\
\text{worth it iff}\quad N_{\mathrm{payback}} &< \text{turns remaining}
\end{aligned}
$$

![Compaction payback arithmetic](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/compaction-payback.svg)

*Cumulative per-turn savings cross the upfront compaction charge at turn 12, inside the 15 remaining turns. At half the cached-input discount the crossing moves to turn 23, past the horizon, and the same compaction never pays for itself.*
Two operational details ride along. First, cached tokens count at full weight toward the provider's token-per-minute rate allowance even though they are billed at a discount: caching lowers the bill without raising the admission ceiling, a point that returns in capacity planning. Second, compaction is lossy. If the summary drops a constraint the repair depends on, the saved cents buy a failed acceptance worth dollars in the other direction. The payback arithmetic prices the mechanism; the acceptance contract decides whether the mechanism is admissible at all.

### Budget retries against acceptance, not against hope

Caching and compaction lower what one trajectory costs. Retry budgets instead buy acceptance: fund more attempts and more of the cohort succeeds. The idealized analysis assumes independent attempts with identical acceptance probability p at all-in cost c each, stopping at the first acceptance or after at most k attempts. Coverage after k attempts is $1-(1-p)^k$. The expected number of attempts executed is the coverage divided by p, and dividing expected spend by expected accepted count collapses to exactly **c/p regardless of the cap** *(why it matters: Under independent identical attempts with early stopping, raising the retry cap buys coverage for free at the margin: cost per accepted task is invariant. Raising the cap is a coverage decision, not a cost-efficiency decision.)*.

**Eq 3 · Coverage and cost under early stopping**
$$
\begin{aligned}
\mathrm{coverage}(k) &= 1-(1-p)^{k}\\
\frac{\mathbb{E}[\text{spend}]}{\mathbb{E}[\text{accepted}]} &= \frac{c}{p}
\end{aligned}
$$

The worked comparison pits a cheap configuration at \$0.10 per attempt with 30 percent acceptance against a strong one at \$0.40 with 70 percent, allowing up to 5 cheap attempts. Sequential retry with early stopping covers 83.2 percent of tasks at 2.773 expected attempts, \$0.277 per submitted task and \$0.333 per accepted task. The single strong call covers only 70 percent at \$0.571 per accepted. Running all 5 cheap attempts in parallel as an unconditional batch reaches the same coverage but pays \$0.601 per accepted, a 1.8-fold premium over sequential, because the batch cannot stop early. **Sequential cheap retry wins on both axes here** *(why it matters: Higher coverage and lower cost per accepted task; the strong model only wins when its acceptance per dollar, c/p, beats the cheap configuration's, or when latency deadlines forbid serial attempts.)*: the parallel burst is a latency purchase, not an economy.

Three corrections keep the theorem honest. Production workloads mix easy and hard tasks; early stopping filters the easy ones out in the first rounds, so later attempts draw from a harder surviving pool and realized coverage grows roughly log-linearly in samples rather than saturating as the single-p model predicts. Repeated sampling also raises false-acceptance risk: more candidates means more chances for a flawed patch to slip through the verifier. And the environment is not stationary, so the independence assumption itself has to be measured per task over repeated runs rather than assumed.

![Coverage under early stopping](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/retry-coverage.svg)

*Five sequential cheap attempts cover 83.2 percent of tasks at \$0.333 per accepted task against the strong call's 70 percent at \$0.571. The idealized curve assumes independent identical attempts; mixed workloads bend it toward log-linear growth as easy tasks filter out early.*
### Accelerate the critical path, not the model

The latency side of the ledger has its own trap. Instrument one short repair episode end to end: all model calls together take 29.25 seconds, required test execution takes 245.6 seconds, sandbox creation and snapshot export take 37.35 seconds, and runtime initialization takes 0.2 seconds, for a 312.4-second whole. Model work is 9.4 percent of elapsed time. A 4-fold acceleration of every model call saves 21.94 seconds and speeds the episode up by **1.08 times, not 4** *(why it matters: Amdahl's law applied to the episode: accelerating a component that is 9.4 percent of elapsed time caps the whole-episode gain at 1/(1-0.094) = 1.10 even at infinite speedup.)*. Even infinitely fast inference caps at 1.10 times. Halving the test suite while keeping the same coverage saves 122.8 seconds, five times more, and it also shortens the sandbox lease, which feeds back into the cost account.

**Eq 4 · Amdahl ceiling on episode acceleration**
$$
\begin{aligned}
T' &= T\left[(1-f) + \frac{f}{s}\right]\\
\text{ceiling:}\quad \lim_{s\to\infty}\frac{T}{T'} &= \frac{1}{1-f}
\end{aligned}
$$

![Amdahl on the repair episode](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/episode-amdahl.svg)

*Model calls are 9.4 percent of the 312.4-second episode. A 4x inference acceleration saves 21.94 seconds (1.08x overall, ceiling 1.10x); halving the test suite saves 122.8 seconds and cuts the sandbox lease as well.*
The general object is the critical path: the longest chain of true dependencies in the execution graph, counting only disjoint non-overlapping intervals. Reading it off a trace requires care, because nested parent spans double-count, concurrent siblings inflate, and uninstrumented gaps must stay explicitly unexplained rather than being attributed to neighbors. Each span type has its own lever. Model input reading shrinks with cache-stable layout and smaller contexts; generation shrinks with shorter outputs, smaller reasoning budgets, and speculative decoding; sandbox time shrinks with warm pools, snapshots, and test selection. Every lever is admissible only if the acceptance contract and its evidence survive unchanged.

Speculative decoding carries two break-evens, not one. Inside the model call, the draft tokens cost compute, so the acceptance rate of draft proposals must be high enough that saved target-model passes cover the drafting overhead; in the chapter's scenario a highly accepted draft yields up to a 3.6-fold generation speedup where a poorly accepted one degrades to 0.3, a slowdown. And on the critical path, even a genuinely faster generating span pays nothing if generation is not on the critical path at all. In this repair episode, it mostly is not.

### Cascade models, and price the gate errors

Routing spreads work across models of different strength. The cascade scenario runs 100,000 code-edit tasks through three tiers costing \$0.0004, \$0.002, and \$0.06 per call with conditional acceptance rates of 60, 70, and 95 percent at each reached tier, plus an output gate at \$0.001 per check. Sending everything straight to the strong model accepts 97,000 tasks for \$6,100, which is \$0.0629 per accepted task. The cascade accepts 60,000 at the first tier, 28,000 of the 40,000 that reach the second, and 11,400 of the 12,000 that reach the third: 99,400 accepted, higher coverage than the direct route, for \$992 total, or \$0.00998 per accepted task, **6.3 times cheaper with better coverage** *(why it matters: The cascade wins on money and coverage simultaneously because cheap tiers handle the easy majority; the tradeoff arrives in time, not in acceptance.)*. The cost shows up in the clock: mean completion time 1.718 seconds against the direct route's faster turnaround, and the tail that traverses all tiers plus the gate takes 6.75 seconds against 4.9 direct.

![The three-tier cascade funnel](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/cascade-funnel.svg)

*100,000 tasks cascade through tiers at \$0.0004, \$0.002, and \$0.06, accepting 60,000 + 28,000 + 11,400 = 99,400 for \$992, 6.3x cheaper per accepted task than direct routing with higher coverage. The tradeoff is time: the all-tiers tail takes 6.75 seconds against 4.9 direct.*
Escalation costs time more than money. Two disciplines keep the cheap money from becoming expensive damage. First, when a tier escalates, pass bounded diagnostic evidence and the identity of the failed candidate, treated as untrusted input. Forwarding the full transcript inflates prompt spend at the expensive tier and biases the stronger model toward repeating the same mistakes. Second, an accepted result is not automatically a correct result. If a false acceptance carries remediation cost H, the honest expected cost per initiated task adds $\Pr(\mathrm{FA})\cdot\mathbb{E}[H\mid\mathrm{FA}]$ to the execution cost, with the false-accept probability evaluated over initiated tasks. A lint gate that passes a broken patch at 0.9 percent with \$10 of harm each adds real money to a cascade whose tier prices are fractions of a cent. And **catastrophic harm is not priced in at all** *(why it matters: Irreversible or catastrophic outcomes stay constrained by authority limits regardless of expected monetary value; expected cost is not the right frame for them.)*, it is forbidden by operational limits whatever the arithmetic says.

The routing rule itself is a comparison of expected values. A candidate policy is worth its extra cost when the acceptance-probability gain times the value of an accepted outcome exceeds the cost difference. After a cheap attempt has already failed, the comparison restarts with the sunk spend excluded: the remaining choice is escalation versus stopping versus human fallback, priced on what is left to gain.

### Size capacity per resource boundary

Admitting one 20-minute repair trajectory per minute holds 20 sandboxes open concurrently while sending 60 model calls per minute to the inference pool. A trajectory is not a request: it is a long-lived resident holding several resources at once, each for a different interval. Little's law, $L = \lambda T$, applies **separately at each resource boundary** *(why it matters: Sandbox leases, retained KV-cache memory, active model workers, and external API calls each have their own arrival rate and holding interval; a single concurrency counter cannot size them all.)*: sandbox leases, attention-state memory, model workers, external calls.

**Eq 5 · Little's law per resource boundary**
$$
\begin{aligned}
L &= \lambda\,\mathbb{E}[T]\\
\text{admissions for goodput } G:\quad \lambda &= \frac{G}{a}
\end{aligned}
$$

The fleet arithmetic runs as follows. One admission per minute, 20 minutes of mean residence, gives 20 concurrent trajectories. Each makes 60 calls of 30,000 quota-counted tokens on average: 1.8 million tokens per trajectory, 1.8 million tokens per minute of demand against a provider allowance of 2 million per minute, **90 percent of the quota at steady state** *(why it matters: The quota counts cached input at full weight even though it bills at a discount; prefix caching cuts the bill but does not move this ceiling.)*. The admission ceiling is 1.11 trajectories per minute. Now the coupling that makes economics and capacity the same subject: if acceptance drops by a tenth, admissions for fixed goodput scale by 1/a, and mean demand rises to consume the entire allowance with zero headroom for bursts. A model or prompt change that lowers acceptance is a capacity change, not just a quality regression.

Queueing prices the other end of the same trade. Driving a serving pool harder lowers the amortized hardware cost per call, but waiting time multiplies silently across every serial step of every resident trajectory. With a 1-second mean service time, arrival variation coefficient squared of 2 and service coefficient squared of 4, the Kingman approximation gives mean queue waits of 7 seconds at 70 percent server load and 27 seconds at 90 percent. At a holding cost of \$0.002 per second for the sandboxes and state kept open while waiting, that is \$0.014 against \$0.054 per call in pure waiting waste: **a 3.9-fold wait increase for a 28.6 percent throughput gain** *(why it matters: Near saturation, small gains in server load are bought with disproportionate queueing delay, and the delay compounds across every serial step of multi-call trajectories while the waiting resources stay leased.)*.

**Eq 6 · Kingman wait and tail compounding**
$$
\begin{aligned}
\mathbb{E}[W_q] &\approx \frac{\rho}{1-\rho}\cdot\frac{c_a^2+c_s^2}{2}\cdot\mathbb{E}[S]\\
P_{\mathrm{tail}}(n) &= 1-(1-p_{\mathrm{tail}})^{n}
\end{aligned}
$$

The tail compounds too. If each model call has a 1 percent chance of a slow-tail response, a 30-call trajectory sees at least one tail with probability $1-0.99^{30}$, which is 26 percent. One slow call in thirty is not a rare event at the trajectory level; it is a quarter of all episodes, and every sandbox in the fleet waits through it.

![The price of queueing](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/queue-price.svg)

*Kingman's approximation with arrival variation 2 and service variation 4: mean wait rises from 7 seconds at 70 percent load to 27 seconds at 90 percent, a 3.9x increase bought by a 28.6 percent throughput gain. Every waiting second leases sandboxes at \$0.002.*
### Buy capacity or rent it: the break-even crossing

Per-token API billing and dedicated capacity price the same inference two ways. The scenario compares a dedicated host at \$28 per hour, serving a reference rate of 1,200 tokens per second, against API pricing at \$3 per million input and \$15 per million output with 80 percent of input cached at \$0.3 per million and an input-to-output ratio of 5. The cache discounts the weighted input price to \$0.84 per million. At 52 percent load the API path costs \$43.13 per hour while the dedicated host costs \$32.49, saving \$10.64 per hour. The crossing sits at **37.7 percent load with the cache discount in force, 23.1 percent without it** *(why it matters: Cache discounts on the API side raise the load at which dedicated capacity wins; pricing comparisons that ignore the cache mix pick the wrong side of the crossing.)*: below the crossing the API is cheaper, above it the dedicated host wins, and the discount on cached input moves the boundary itself because it makes the API cheaper at every load. The comparison only holds while the host can actually serve the load, and burst tolerance, failover, and the residency costs of the previous section all sit outside the simple crossing.

### Govern spend as a conserved quantity

Cost accounting becomes governance when the numbers are enforced before dispatch rather than reported after settlement. The running scenario gives a root repair task \$5, of which planning spends \$0.042. Two children are funded by allocation: \$1.20 to a trace child and \$2.50 to a fuzz child. The conservation law is strict: at every moment, settled plus reserved plus free equals the original \$5, across the whole delegation tree, and **delegation partitions the balance without creating new money** *(why it matters: A child's allocation is an internal partition of the parent's budget, not a fresh allowance; the windowed admission limit likewise spans the whole tree rather than resetting per worker.)*.

The failure mode that makes this machinery necessary is the late invoice. The fuzz child is stopped with \$1 still pending against provider reservations. Its apparent free balance reads \$1.65, but the true free balance is \$0.65 because the pending charge may still settle. Releasing the reservation early overcommits the root's bound. When the invoice finally arrives at \$0.70, less than the \$1 held back, only the unused part is released: free moves from \$0.65 to \$0.95. The final ledger settles exactly once per charge: \$0.042 planning plus \$0.38 trace plus \$0.85 fuzz plus \$0.70 late equals \$1.972 settled, \$3.028 free, zero reserved, **every dollar accounted for exactly once** *(why it matters: The conservation invariant is the testable property: settled plus reserved plus free equals the root budget at every hop and every moment, whatever order invoices arrive in.)*.

![Budget conservation across the delegation tree](https://benebsworth.com/study/vol3/19-agent-economics/diagrams/budget-ledger.svg)

*The root's \$5 splits into child allocations without creating new money. The stopped fuzz child keeps its \$1 reservation against the late invoice: apparent free \$1.65, true free \$0.65. The final ledger settles \$1.972 exactly once per charge with \$3.028 free and nothing reserved.*
Retrospective alarms cannot do this work. A burn-rate alarm over a trailing window stays quiet while expensive requests are in flight and spikes only after the money is gone, because external billing is delayed. The enforceable control is prospective: an admission limit that sums the bounded charges of every billable operation admitted within the trailing window and rejects new dispatches that would exceed it, checked atomically at admission alongside the cumulative balance. The charge bound stays in the window until its admission timestamp ages out, so a fast-completing burst cannot cheat the limit by finishing quickly. Two refinements keep the limit from hurting itself: cancellation and settlement traffic needs a protected lane, because a rate limiter that blocks finalization queries starves the very mechanism that releases reservations; and a semantic watchdog that detects a non-converging loop places the trajectory on admission hold, blocking new ordinary spend while outstanding liabilities stay reserved and the escalation workflow runs.

### Price the architecture, not the ideology

The final decision assembles everything: for a recurring task type, should the system be a deterministic program, a fixed workflow with model calls, a bounded model-directed loop, or a delegated tree? The book's answer is empirical, and the comparison has to hold the acceptance contract constant across candidates. Verification is neither relaxed for the single call nor tightened for the loop.

The scenario prices 10,000 dependency-upgrade tickets a month. A deterministic rule rewriter costs \$0.001 per attempt and accepts 32 percent. A single frontier call costs \$0.045 and accepts 68 percent. A bounded loop on a lightweight model costs \$0.006 per reached turn, caps at three turns, and accepts with conditional probabilities 55, 42, and 30 percent per reached turn. Every candidate pays the same \$0.002 verification, and rejected tickets escalate to a human engineer at \$35 per ticket, resolving 90 percent of what it receives. The service must resolve at least 95 percent of tickets in total.

The loop's automated acceptance compounds across turns: it reaches turn 1 always, turn 2 with probability 0.45, turn 3 with probability 0.45 times 0.58, and accepts 81.73 percent overall while running fewer than two turns on average. But the architecture decision turns on **the difference between cost per automated acceptance and cost per resolved ticket** *(why it matters: Dividing automated spend by automated acceptances hides the human fallback; dividing total spend including fallback by all resolved tickets makes expensive human resolutions masquerade as automated successes. Both numbers are needed, and the resolution floor constrains the choice.)*.

**Eq 7 · Bounded-loop acceptance and resolved cost**
$$
\begin{aligned}
P_{\mathrm{loop}}(T) &= 1-\prod_{t=1}^{T}\left(1-p_t\right)\\
C_{\mathrm{resolved}} &= \frac{\bar{c}+(1-p)\,H}{p+(1-p)\,h}
\end{aligned}
$$

The rule for sizing the loop cap falls out of the same algebra. When the fallback resolves everything it receives, extending the cap by one turn lowers expected spend per resolved ticket whenever that turn's conditional acceptance times the fallback cost exceeds the turn cost, $p_t H > c_t$. Here \$35 of fallback against a \$0.006 turn makes even a weak third turn obviously worth running. Automation-only cost rankings and combined-policy rankings genuinely differ: the rules rewriter is cheapest per automated acceptance, but the loop resolves enough extra tickets to dominate once the fallback bill is included, and the single frontier call is dominated on both. Across 10,000 tickets the loop policy settles at \$64,081.88 for the month and resolves about 9,817 tickets, clearing the 95 percent floor where pure automation cannot.

The H·S·A frame names what every candidate architecture must pay for: horizon multiplies the steps whose expected distribution prices consumption and failure exposure, state costs retrieval and retention wherever it lives, and authority decides which operations need admission checks, evidence collection, and settlement. None of these dictate the architecture. They dictate the obligations the comparison must price.

### Read the bill as a design instrument

The closing synthesis runs the same machinery across contrasting workloads and shows each one bound by a different term. A repair fleet is bounded by acceptance-driven admissions against the token quota. A research workload with long horizon and small acceptance is bounded by the cost per accepted task itself, where false-acceptance harm dominates. A burst fan-out is bounded by the queueing charge and the tail compounding across many parallel calls. A steady high-volume pipeline crosses into dedicated capacity. The price of an agent is not a property of the model; it is a property of the workload meeting the serving arrangement, and the engineering contribution is measuring honestly enough that the arithmetic can be trusted. The remaining question the volume leaves open is what happens when the decline in price at fixed capability, at least tenfold a year across every series measured, meets workloads whose acceptance is itself the scarce resource: capability gets cheaper, but **verification, triage, and trust do not fall with token prices** *(why it matters: The lines of the bill that scale with failures rather than tokens (verification, human triage, false-accept harm, held capacity during waits) become the dominant terms as token prices collapse, which is why the accounting machinery outlives any particular price sheet.)*, and those terms come to dominate the bill.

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


---

## Key equations

**Eq 1 · Cost per accepted task**

$$
\begin{aligned}
C_{\mathrm{task}} &= \frac{S_{\mathrm{cohort}}}{N_{\mathrm{acc}}}\\
c_{\mathrm{att}} &= c_{\mathrm{model}} + c_{\mathrm{env}} + c_{\mathrm{verif}}
\end{aligned}
$$

*The organizing ratio of agent economics: divide the whole cohort's spend, including every rejected attempt, sandbox second, and verification run, by the count of accepted outcomes. In the hundred-ticket comparison the frontier model spends \$41 for 75 accepted tasks (\$0.55 each) while the tenth-price model spends \$32.89 for 25 (\$1.32 each), because the cheap configuration fails three times as often and the environment and verification charges do not scale with token price. Adding \$10 of human triage per rejection widens the ratio to 8.1x. The ratio is a cohort quantity: averaging per-ticket ratios is a different number with a different denominator.*

**Eq 2 · Compaction payback horizon**

$$
\begin{aligned}
N_{\mathrm{payback}} &= \frac{C_{\mathrm{compact}}}{\text{per-turn saving}}\\
\text{worth it iff}\quad N_{\mathrm{payback}} &< \text{turns remaining}
\end{aligned}
$$

*Compaction compresses the trajectory history at turn 16 down to 12,000 tokens for an upfront \$0.0585 (the summary call plus re-priming the cache) and then saves \$0.00555 per turn on the shorter resent prefix. Payback needs 12 further turns; with 15 left in this trajectory it clears by only \$0.00255. Halving the cached-input discount stretches payback to 23 turns, beyond the horizon, and the same compaction never pays. The arithmetic prices the mechanism only: whether compaction is admissible at all depends on the summary preserving what the acceptance contract needs.*

**Eq 3 · Coverage and cost under early stopping**

$$
\begin{aligned}
\mathrm{coverage}(k) &= 1-(1-p)^{k}\\
\frac{\mathbb{E}[\text{spend}]}{\mathbb{E}[\text{accepted}]} &= \frac{c}{p}
\end{aligned}
$$

*With independent identical attempts at acceptance probability p and all-in cost c, stopping at the first acceptance, coverage after at most k attempts is 1-(1-p)^k and the expected cost per accepted task is exactly c/p, independent of the cap. The retry cap is therefore a coverage decision, not an efficiency decision. In the worked comparison the cheap configuration (\$0.10, 30 percent) reaches 83.2 percent coverage in five attempts at \$0.333 per accepted task while the strong model (\$0.40, 70 percent) covers less at \$0.571. Real workloads bend the curve: easy tasks filter out early, later rounds draw from a harder surviving pool, and coverage grows closer to log-linearly than to the saturating ideal.*

**Eq 4 · Amdahl ceiling on episode acceleration**

$$
\begin{aligned}
T' &= T\left[(1-f) + \frac{f}{s}\right]\\
\lim_{s\to\infty}\frac{T}{T'} &= \frac{1}{1-f}
\end{aligned}
$$

*Accelerating one component by factor s when it occupies fraction f of elapsed time bounds the whole-episode gain at 1/(1-f), reached only at infinite speedup. In the instrumented repair episode, model calls are 29.25 of 312.4 seconds (9.4 percent): a 4x inference acceleration saves 21.94 seconds for a 1.08x episode speedup against a hard ceiling of 1.10x, while halving the 245.6-second test suite saves 122.8 seconds and shortens the sandbox lease too. Evaluate the ceiling from the baseline profile before buying faster serving.*

**Eq 5 · Little's law per resource boundary**

$$
\begin{aligned}
L &= \lambda\,\mathbb{E}[T]\\
\text{admissions:}\quad \lambda &= \frac{G}{a}
\end{aligned}
$$

*In a stable population, mean concurrency equals admission rate times mean residence, applied separately at each resource boundary: sandbox leases, retained attention state, model workers, external calls. One admission per minute at 20 minutes residence holds 20 concurrent trajectories, whose 60 calls of 30,000 tokens each demand 1.8 million tokens per minute, 90 percent of the provider allowance. Delivering goodput G at acceptance fraction a requires admitting G/a trajectories, so a tenth of acceptance loss pushes demand to the full quota: acceptance is a capacity variable.*

**Eq 6 · Kingman wait and tail compounding**

$$
\begin{aligned}
\mathbb{E}[W_q] &\approx \frac{\rho}{1-\rho}\cdot\frac{c_a^2+c_s^2}{2}\cdot\mathbb{E}[S]\\
P_{\mathrm{tail}}(n) &= 1-(1-p_{\mathrm{tail}})^{n}
\end{aligned}
$$

*The heavy-traffic approximation for mean queue wait before service in a single-server queue: utilization rho, squared coefficients of variation for arrivals and service, mean service time. In the scenario (1 s service, arrival coefficient squared 2, service squared 4) the wait grows from 7 s at 70 percent load to 27 s at 90 percent, a 3.9x increase for a 28.6 percent throughput gain, charged as pure holding waste at \$0.002 per second of sandbox lease. The tail compounds across the trajectory: thirty calls at 1 percent tail probability each give a 26 percent chance of at least one slow call per episode.*

**Eq 7 · Bounded-loop acceptance and resolved cost**

$$
\begin{aligned}
P_{\mathrm{loop}}(T) &= 1-\prod_{t=1}^{T}(1-p_t)\\
C_{\mathrm{res}} &= \frac{\bar{c}+(1-p)\,H}{p+(1-p)\,h}
\end{aligned}
$$

*A bounded loop's acceptance compounds the conditional per-turn rates through the reach chain, here 55, 42, 30 percent over at most three turns for 81.73 percent automated resolution. The end-to-end cost divides total spend including the human fallback (cost H, resolving fraction h of what it receives) by combined resolution. Automation-only and combined rankings genuinely differ: the \$0.001 rule rewriter is cheapest per automated acceptance, but the loop dominates once the \$35 fallback bill is included. Extending the cap by a turn pays when that turn's conditional acceptance times H exceeds the turn cost.*

## Self-test

1. A team evaluates two configurations on 200 matched tickets. Configuration F costs \$0.50 per attempt all-in and is accepted on 140 tickets for a total cohort spend of \$120. Configuration C costs \$0.30 per attempt and is accepted on 60 tickets for a total cohort spend of \$90. Which configuration is cheaper, and by what measure?
   - A. Configuration C, because its cost per attempt is 40 percent lower and attempts are the unit of work the runtime actually schedules.
   - B. Configuration F, because its cost per accepted task is about \$0.86 against \$1.50, and accepted tasks are what the cohort produces.
   - C. Configuration C, because its total cohort spend is lower and total spend is what appears on the monthly invoice.
   - D. Configuration F, because its higher acceptance rate means fewer tickets need human triage regardless of dollar amounts.

2. A trajectory has 20 turns remaining. Compacting now costs \$0.09 up front and saves \$0.004 per turn. The team argues the compaction also improves answer quality. Explain whether the compaction should run, and what each part of the argument establishes.

3. Under independent identical attempts at acceptance probability p and cost c, stopping at the first acceptance, a colleague claims that raising the retry cap from 3 to 8 makes each accepted task more expensive because harder tasks consume more attempts. Which part of the claim is right under the idealized model, and which part requires evidence the model does not provide?
   - A. Right about cost, wrong about evidence: later attempts do draw from harder tasks, which raises the idealized cost per acceptance.
   - B. Wrong about cost under the model, right to demand evidence: the idealized cost per accepted task stays c/p at any cap, and the harder-pool effect is a real-world correction that must be measured per task.
   - C. Right about both: the cap increase raises cost per accepted task proportionally to the extra attempts the cap permits.
   - D. Wrong about both: coverage saturates after a few attempts, so the cap increase changes nothing in either cost or difficulty composition.

4. An episode profile reads: model calls 60 s, test execution 200 s, environment lifecycle 40 s, total 300 s. A vendor offers inference acceleration of 5x. Compute the episode speedup and the ceiling, then state what a 2x acceleration of test execution would buy instead.

5. A two-tier cascade routes 50,000 tasks. Tier one accepts 55 percent of tasks it attempts at \$0.001 per call; the rest escalate to tier two at \$0.05 per call, which accepts 90 percent of what it receives. Direct routing to tier two accepts 92 percent. Compare expected spend per initiated task for the cascade against direct routing, and name the cost dimension the comparison omits.

6. A platform must deliver 50 accepted tasks per hour at an acceptance fraction of 0.8. Each admitted trajectory resides 15 minutes and makes 40 calls of 20,000 quota-counted tokens. What admission rate is required, and what is the mean token demand per minute?
   - A. Admission 40 per hour; demand about 53,000 tokens per minute.
   - B. Admission 62.5 per hour; demand about 833,000 tokens per minute.
   - C. Admission 62.5 per hour; demand about 50,000 tokens per minute because failed trajectories consume fewer calls.
   - D. Admission 50 per hour; demand about 667,000 tokens per minute since goodput already accounts for acceptance.

7. A serving pool runs at 85 percent load with mean service 1 second and variation coefficients c_a² = 2, c_s² = 4. Management pushes toward 95 percent to amortize hardware. Using the Kingman approximation, estimate the mean queue wait at both loads and state what the gain costs per call in waiting.

8. A child task is stopped while \$2 of its reservation is still pending against a provider. The parent's ledger shows apparent free balance \$4. What is the true free balance, what does conservation require, and what happens when a \$1.50 invoice eventually settles?
   - A. True free \$4; release everything at stop; the invoice is absorbed by the parent as a new charge outside the child's allocation.
   - B. True free \$2; hold the reservation; the invoice settles \$1.50 and releases only the unused \$0.50 remainder.
   - C. True free \$2; hold the reservation permanently, because a stopped child can never release backing once work is pending.
   - D. True free \$4; the pending amount is the provider's risk, since a stopped task bears no further obligations.

9. A spending governor blocks all outbound traffic when a burn-rate alarm trips, including cancellation and settlement queries. Explain the deadlock this creates and the two design changes that prevent it.

10. A bounded loop costs \$0.01 per reached turn with conditional acceptance 0.5, 0.35, 0.2 on turns 1, 2, 3. The human fallback costs \$25 and resolves all it receives. Using the cap rule, which turns should run, and what is the automated acceptance?
    - A. Only turn 1: later conditional acceptances are below half, so they cannot justify their cost against the fallback.
    - B. All three turns: even turn 3's 0.2 times \$25 is \$5 of avoided fallback against a \$0.01 turn cost, and automated acceptance reaches 1 − 0.5 × 0.65 × 0.8 = 0.74.
    - C. Turns 1 and 2 only: turn 3's acceptance is the lowest, and stopping rules should cut the weakest turn regardless of the cost comparison.
    - D. All three turns, because more turns always increase coverage, and coverage is the only objective the loop cap exists to serve.

## Answer key

1. B. Configuration C's lower attempt cost and lower total spend are both real, but the cohort ratio divides total spend by accepted outcomes: F delivers 140 acceptances for \$120 (about \$0.86 each) against C's 60 for \$90 (\$1.50 each). Acceptance multiplies through the denominator, and triage savings in D are an additional effect rather than the deciding measure.

2. The payback horizon is 0.09 / 0.004 = 22.5 turns, which exceeds the 20 remaining, so the compaction never recovers its upfront cost and should not run on cost grounds. The quality argument is a separate admissibility question: if compaction degrades the summary the acceptance contract prices that loss, and if it improves quality the benefit belongs in acceptance, not in the payback arithmetic. Cost arithmetic prices the mechanism; it cannot legitimize or forbid it alone.

3. B. Under the idealized model the expected cost per accepted task is exactly c/p whatever the cap, because coverage and expected attempts scale together. The harder-surviving-pool effect is real in production workloads, but it violates the independent-identical assumption rather than following from it; it must be measured as per-task outcome distributions, and it bends realized coverage toward log-linear growth rather than the saturating ideal.

4. Model fraction f = 60/300 = 0.2. The 5x acceleration gives T' = 300 × (0.8 + 0.2/5) = 300 × 0.84 = 252 s, a speedup of about 1.19x. The ceiling is 1/(1 − 0.2) = 1.25x. Doubling test execution speed saves 100 s against the inference purchase's 48 s, more than twice the benefit, and it also shortens environment leases.

5. Cascade expected spend: tier one costs \$0.001 per initiated task; 45 percent escalate, adding 0.45 × \$0.05 = \$0.0225, for \$0.0235 per initiated task. Direct routing costs \$0.05 per initiated task. The cascade accepts 0.55 + 0.45 × 0.9 = 94.5 percent against direct's 92 percent: cheaper with better coverage. The omitted dimension is time: escalated tasks pay both tiers' latency serially, and the comparison says nothing about the distribution of completion times or false-accept harm at the cheaper tier.

6. B. Admissions scale as goodput divided by acceptance: 50 / 0.8 = 62.5 per hour. Token demand is 62.5 × 40 × 20,000 = 50 million tokens per hour, about 833,000 per minute. Failed trajectories consume their calls before being judged, so demand does not shrink with acceptance; the reciprocal scaling is why an acceptance regression is a capacity change.

7. Kingman wait: rho/(1 − rho) times (c_a² + c_s²)/2 times service. The variation term is (2 + 4)/2 = 3, so wait = 3 rho/(1 − rho) seconds. At 0.85: 3 × 5.67 = 17 s. At 0.95: 3 × 19 = 57 s. Moving from 85 to 95 percent load gains about 12 percent throughput but multiplies mean wait by 3.4, and every waiting second is charged against held sandboxes, KV state, and serial trajectory positions.

8. B. Conservation requires settled plus reserved plus free to equal the allocation at every moment. True free balance is \$2, not the apparent \$4, because the pending \$2 may still settle. When the \$1.50 invoice arrives it consumes part of the reservation and releases only the unused \$0.50. Releasing early, as in A, overcommits the bound: the money would be spent twice in expectation.

9. Cancellation and settlement traffic is what drains outstanding liabilities: blocking it leaves reservations held forever while no new work can be dispatched, and the governor can never observe the system return to health because settlement reports are themselves blocked. Two changes prevent the deadlock: dedicate a protected lane or explicit finalization allowance so control traffic bypasses the rate limiter, and make holds semantic rather than total, so a watchdog hold blocks new ordinary billable work while keeping cancellation and settlement flowing.

10. B. The cap rule compares each turn's conditional acceptance times fallback cost against the turn cost: 0.5 × 25 = 12.5, 0.35 × 25 = 8.75, 0.2 × 25 = 5, all against \$0.01 per turn. Even the weakest turn clears the bar by orders of magnitude. Automated acceptance compounds through the reach chain: 1 − (1 − 0.5)(1 − 0.35)(1 − 0.2) = 1 − 0.26 = 0.74. The rule prices turns against the fallback; it is not a coverage maximization for its own sake, which is why D's reasoning is wrong even though its answer matches here.

## Audio overview

[Listen to the Marcus & Iris read-along (~14 min)](https://benebsworth.com/study-audio/vol3/19-agent-economics.m4a) — a generated podcast walking this packet's argument.
