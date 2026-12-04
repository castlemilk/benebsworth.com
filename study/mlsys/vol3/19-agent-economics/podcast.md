# hosts: Marcus | Iris

A: Welcome back to the study readalong. I'm Marcus, and with me as always is Iris. Today we close out the systems arc of volume three with agent economics: what a fleet of agents actually costs to run, and which single number decides almost every design question.

B: And the chapter opens by taking away the number everyone reaches for first. Token price. Marcus, the opening scenario is almost unfair.

A: It is. A hundred repair tickets. The frontier model needs four turns per ticket at three dollars per million input tokens. The cheap model costs a tenth of that per token. Every instinct says route traffic to the cheap one.

B: And the all-in attempt cost does drop. But only by about twenty percent, not ninety, because the sandbox lease and the verification pass do not care what tokens cost. Then acceptance lands. The frontier model is accepted on seventy five tickets. The cheap one on twenty five.

A: Which brings us to the only ratio that matters.

::eq[cost-per-accepted-task]

B: Cost per accepted task. Total cohort spend divided by the count of accepted outcomes. The frontier model spends forty one dollars for seventy five acceptances, fifty five cents each. The cheap model spends thirty three dollars for twenty five acceptances, a dollar thirty two each. The tenth price model costs two point four times more per accepted task.

A: And if every rejection costs ten dollars of human triage, the ratio blows out to eight times. The failures are not free. They are liabilities that land somewhere else in the organization.

::fig[token-price-fallacy]

B: I love how the figure frames it. Per attempt, the cheap model looks fine, even slightly better. Per accepted task, the ranking inverts completely. The denominator is the business.

A: So the first question becomes: what inside the per attempt bill can be attacked? And the biggest line item in a long trajectory is resent context. Thirty turns, every turn resending the whole growing history.

B: Almost nine hundred thousand tokens sent over one episode. Prefix caching cuts the input bill five point six times, from two dollars sixty eight to about forty cents. But caching does not shrink the context, it just discounts the resend.

A: Which is where compaction comes in, and compaction has my favorite piece of arithmetic in the chapter. Compressing the history costs money up front: fifty eight cents worth of summary writing and cache re-priming. Wait, five point eight cents, I should say. And then it saves about half a cent per turn because the prefix is shorter.

::eq[compaction-payback]

B: So the question is just payback. Upfront cost divided by per turn saving says you need twelve more turns to break even. This trajectory has fifteen left, so it barely clears, netting about a quarter of a cent. But halve the cache discount and payback stretches to twenty three turns, past the horizon. Same compaction, same accuracy, never pays for itself.

::fig[compaction-payback]

A: What I take from that is how thin the margin is. Compaction is not obviously good. It is a bet on how much trajectory remains.

B: And notice what is not in the arithmetic: whether the summary keeps the constraints the repair depends on. The payback prices the mechanism. The acceptance contract decides if you are allowed to use it at all.

A: Next lever: instead of making each attempt cheaper, buy more attempts. Retry budgets. And here the chapter has a genuinely counterintuitive theorem.

B: If attempts are independent and identical, acceptance probability p at cost c each, and you stop at the first success, then the expected cost per accepted task is exactly c over p. No matter how many attempts you allow.

::eq[retry-coverage]

A: Which means the retry cap is not an efficiency decision at all. Raising the cap buys coverage, more tasks solved eventually, at constant cost per success. That is a strange and useful result.

B: And the worked comparison is even stronger. Cheap model at ten cents with thirty percent acceptance, retried up to five times, covers eighty three percent of tasks at thirty three cents per accepted task. One strong call at forty cents covers only seventy percent at fifty seven cents. The cheap retry wins on coverage and cost at once.

A: But you flagged the catch when we read this.

::fig[retry-coverage]

B: Two catches. First, real tasks are a mixture. Easy tasks pass in round one and leave the pool, so later rounds draw from harder and harder survivors. Coverage grows closer to log-linear than the saturating curve the theorem predicts. Second, more candidates means more chances for a wrong answer to slip through the verifier. Retries buy coverage and false acceptance risk in the same transaction.

A: Let us turn to latency, because the bill and the clock are coupled everywhere. The chapter instruments one repair episode end to end. Total three hundred twelve seconds. And how much of that is model calls?

B: Twenty nine seconds. Nine percent. The tests take two hundred forty six seconds. Sandbox setup and teardown thirty seven. So a four times acceleration of every model call saves twenty two seconds and speeds the episode by one point zero eight times.

::eq[amdahl-acceleration]

A: Even infinitely fast inference caps at one point one times. Meanwhile halving the test suite saves a hundred twenty three seconds, five times more, and it shortens the sandbox lease, which feeds back into the cost account.

::fig[episode-amdahl]

B: This is the Amdahl screen from the multi-agent chapter wearing a new costume. Measure the profile before buying acceleration. The ceiling is computable before you spend anything, which is exactly what makes it useful.

A: Now the mechanism that ties cost and latency together: cascading. Route everything through cheap models first, escalate what fails. A hundred thousand tasks, three tiers.

B: Direct routing to the strong model accepts ninety seven thousand tasks for sixty one hundred dollars. The cascade accepts more, ninety nine thousand four hundred, for nine hundred ninety two dollars. Six times cheaper per accepted task with better coverage.

::fig[cascade-funnel]

A: That sounds like a free lunch, so what is the cost?

B: Time. Escalation costs time more than money. The tail that traverses all three tiers takes six point seven five seconds against four point nine direct. And there is a second cost hiding in the verification. An accepted result is not automatically a correct result. False accepts carry remediation harm, and the honest ledger adds that expected harm to every initiated task.

A: The chapter also has a lovely operational detail about escalation payloads. When a tier escalates, you pass bounded diagnostics and the identity of the failed candidate, not the full transcript.

B: Right. Forwarding the whole transcript does two kinds of damage: it inflates prompt spend at the expensive tier, and it biases the stronger model toward repeating the same mistakes. The failure context is untrusted input, not evidence.

A: From routing we go to capacity, and this is where the economics becomes physics. One admission per minute, twenty minutes of residence, and Little's law says twenty trajectories are present at any time.

::eq[littles-law]

B: Each trajectory makes sixty calls of thirty thousand tokens. That is one point eight million tokens per minute of demand against a two million token quota. Ninety percent of the allowance at steady state.

A: And here is the coupling I did not see coming. If acceptance drops by a tenth, admissions for fixed goodput scale by one over a. Mean demand rises to consume the entire quota. A prompt change that hurts acceptance is a capacity change.

B: It is the same lesson as the retry section in a different unit: acceptance is the scarce resource, not tokens. And there is a nasty detail, cached tokens count at full weight toward the quota even though they bill at a discount. Caching cuts the bill but does not move the admission ceiling.

A: Then queueing prices the other end. Push the serving pool harder and hardware cost per call drops, but waiting time explodes nonlinearly.

::eq[kingman-wait]

B: The Kingman approximation with the chapter's variability numbers: at seventy percent load, mean wait seven seconds. At ninety percent, twenty seven seconds. Almost four times the wait for a twenty eight percent throughput gain. And every waiting second leases sandboxes and KV memory at real money.

::fig[queue-price]

A: Plus the tail compounding, which is the statistic I keep quoting. If each call has a one percent chance of hitting the slow tail, a thirty call trajectory sees at least one tail call twenty six percent of the time. Rare per call, routine per episode.

B: That one belongs on a wall. Trajectories multiply everything.

A: Now governance, which is where accounting becomes enforcement. The root task gets five dollars. Children get allocations. And the invariant is strict conservation: settled plus reserved plus free equals five dollars, everywhere in the tree, at every moment.

B: Delegation partitions the balance. It never creates money. And the scenario that motivates all of it is the late invoice.

::fig[budget-ledger]

A: The fuzz child is stopped with a dollar of provider work still pending. The ledger shows apparent free balance of a dollar sixty five. The true free balance is sixty five cents. If you release the reservation early and spend it, the late invoice arrives and you have spent the same money twice.

B: When the invoice does arrive, seventy cents against the dollar held back, only the unused thirty cents releases. Final ledger: every charge enters exactly once, reserved is zero, and the conservation invariant never broke. It is double entry bookkeeping as a runtime mechanism.

A: And the enforcement is prospective, not retrospective. A burn rate alarm over settled charges is useless for prevention. It stays quiet while the expensive requests are in flight and spikes after the money is gone.

B: The admission limit instead sums bounded charges at dispatch time inside a trailing window, across the whole delegation tree. And my favorite detail: cancellation and settlement traffic needs its own protected lane, or the rate limiter starves the very mechanism that drains liabilities. A governor that blocks finalization deadlocks itself.

A: Which brings us to the capstone: choosing the architecture itself. Ten thousand dependency upgrade tickets a month. A rules rewriter at a tenth of a cent accepting thirty two percent. A single frontier call at four and a half cents accepting sixty eight percent. Or a bounded loop at six tenths of a cent per turn.

::eq[loop-acceptance]

B: The loop's acceptance compounds through the turns to eighty one point seven percent. But the real lesson is the two metrics. Cost per automated acceptance divides automated spend by the automation's own acceptances. Cost per resolved ticket adds the human fallback, thirty five dollars a ticket, to the numerator and the human resolutions to the denominator.

A: And the rankings genuinely differ. The rules rewriter is cheapest per automated acceptance. But it pushes sixty eight percent of tickets into a thirty five dollar fallback. The loop starves the fallback of volume and wins on the combined number.

B: There is also a clean rule for sizing the loop cap. Extend it one more turn whenever that turn's conditional acceptance times the fallback cost exceeds the turn cost. With a thirty five dollar fallback and six tenths of a cent turns, even a weak third turn is obviously worth running. The human price tag is what makes loops economic.

A: Final synthesis. The chapter closes by pricing contrasting workloads, and each one is bound by a different term. Repair fleets hit the quota. Long horizon research hits false acceptance harm. Burst fanouts hit the queueing charge. Steady high volume pipelines cross into dedicated capacity.

B: Which is the real takeaway. The price of an agent is not a property of the model. It is a property of the workload meeting the serving arrangement. And token prices falling tenfold a year do not answer any of these questions, because verification, triage, queueing, and trust do not fall with token prices.

A: The lines of the bill that scale with failures become the dominant terms. That is why the accounting machinery outlives any particular price sheet, and honestly why this chapter is the right close for the volume.

B: One question left for the listener: look at your own agent workload and find which term binds. Is it acceptance, quota, queueing, or harm? The arithmetic only works once you know.

A: Next time, the conclusion of volume three, where the whole arc from tool calling to economics gets its final integration. Thanks for listening.
