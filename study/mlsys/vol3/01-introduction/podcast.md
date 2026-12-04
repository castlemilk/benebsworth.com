# hosts: Marcus | Iris

A: Today we open volume three, agentic machine learning systems, with its introduction chapter. I'm Marcus, and with me is Iris. The opening question: a repository repair agent is correct on ninety-nine percent of its steps and runs for a hundred unchecked turns. What fraction of tasks succeed? And separately, which lowers cost per accepted task more, halving the token price or raising acceptance from forty to sixty percent?

B: The first answer is about thirty-seven percent, and the second is the acceptance gain, but only narrowly. Both answers belong to the loop, not the model, and that is the chapter's whole argument in miniature.

A: Start with what makes this a different kind of system. The chapter walks through three eras.

B: A predictive service returns a score and application code decides what to do with it. A conversational assistant can propose a patch, but the engineer applies it, runs the tests, and reads the results. An agentic system delegates those steps to a runtime. The model still only produces text. What changed is who closes the loop between proposing an action and observing what it did.

A: And this is not a niche arrangement anymore. The production numbers are striking.

B: Across a gateway serving more than two hundred thousand teams, requests ending in a tool call nearly doubled in six months, to twenty-two percent of requests. Because every turn carries the accumulated history along, those requests already consume fifty-nine percent of all production tokens, about five times as many tokens per request as calls without tools. And cheaper tokens did not shrink the bill. Price per token fell fifty-seven percent while usage climbed eightfold and total spend tripled.

A: The chapter maps this system onto a computer. Walk me through it.

B: The foundation model plays the processor, context and external stores play the memory hierarchy, tools play input and output, and the runtime plays the operating system. But the analogy breaks at authority. A classical processor's instructions execute. Here the model's output is only a proposal. The runtime mediates every privileged operation, and it cannot trust the model even to report its own status.

::fig[repair-computer-map]

A: So how do you size the defenses a task needs? The chapter gives a coordinate system.

B: Horizon, state, authority. Horizon is how many dependent turns execution spans. State is what persists and what restoration would have to preserve. Authority is the blast radius of what the credentials can actually change. A single model call sits at the origin of all three.

::eq[trajectory-notation]

A: And the four lighthouse workloads sit in different corners of the space.

B: Exactly. The repair agent lives at long horizon inside a disposable workspace. The research agent is read-only but ingests untrusted content, so injection is its constraint. The remediation agent acts on live production with irreversible authority, where one bad action costs more than all the compute combined. The support agent answers while the user waits, and its authority escalates within a single session from read-only lookup to an irreversible refund.

::fig[hsa-exposure-space]

A: The point being you cannot evaluate a mechanism in the abstract.

B: Right. Context summarization that helps the hundred-turn repair is dead weight for a three-turn support call, and a shortcut that is fine in a sandbox is catastrophic against production. Same model, same prompt, different environment: the coordinate moves, and the closure the runtime must build moves with it.

A: Now the failure mode I found genuinely new. The fail-plausible fault.

B: A fail-stop component crashes and you can detect the crash. A Byzantine component is bounded by redundancy assumptions. But a fail-plausible repair completes with a confident success summary while the bug remains. It can even produce a clean exit code by weakening the test. Nothing crashes, no monitor fires, and sampling the same model again does not help because shared blind spots agree on the wrong answer.

A: Which is why the chapter insists on invariant closure.

B: Bounds close mechanically below the model: the workspace boundary, the scoped credentials, the resolved-path check. Acceptance closes on independent evidence above it: evaluator-controlled tests the agent cannot touch, run against the identified candidate revision. And the five-part task contract ties them together: the goal with its negative scope, the environment, the permitted actions, the observations, and the completion criteria. Leave out the negative scope and deleting the failing assertion counts as a fix.

A: Then the chapter follows one repair turn through six phases. Only one of them belongs to the model.

B: The runtime assembles context, invokes the model, validates and authorizes the proposal, dispatches the permitted tool, records the observation, and assesses against the contract. Phase two is the model. Everything else is the runtime and its tools. A rejected proposal never reaches the tool at all, and a timed-out tool leaves its outcome unknown rather than failed.

::fig[six-phases-of-repair]

A: Now the arithmetic. Ninety-nine percent correct steps, a hundred turns. Why thirty-seven percent?

B: If every turn must be correct and errors are independent with no recovery, success is zero point nine nine raised to the hundredth power. That is thirty-six point six percent. At ten turns it is ninety percent. The exponent is the turn count, so the product of error rate and horizon, not either one alone, sets reliability.

::eq[horizon-compounding]

A: And the design lever hiding inside that math.

B: Halving the unchecked segment buys what halving the error rate buys. A check that catches a mistake, paired with restoration, turns one long exposed run into a sequence of short segments. The model supplies the lower error rate through improvement. Only the runtime can supply the shorter segment.

::fig[unchecked-repair-curve]

A: Meanwhile the tasks are getting longer. This was the measured trend I did not expect.

B: Timed against experts, the length of task a frontier model completes in half its attempts grew from about three seconds in twenty nineteen to over seventeen hours in twenty twenty-six. That is a doubling about every four months since twenty twenty-three. At fixed per-step error, every doubling of the horizon squares the failure problem, so the runtime's checks have to tighten at the rate the tasks grow.

A: Second quantity: the context resend. This one is quadratic.

B: An append-only transcript resubmits the whole history on every call. Take the repair harness: an eight-thousand-token opening prompt, fifteen hundred tokens appended per turn, thirty turns. The final call reads fifty-one thousand five hundred tokens, only forty percent of the window. But cumulative submitted input is eight hundred ninety-two thousand tokens, seventeen times the final context.

::eq[append-only-input]

A: And that is not just a thought experiment.

B: No. In a recorded repair of a real django issue, twenty-two model calls, the per-call context grew from five and a half thousand characters to nearly thirty thousand, and the trajectory transmitted three hundred ninety-seven thousand characters against thirty thousand distinct. Thirteen times retransmission. That is why multi-turn tool use dominates the production token volume we opened with.

::fig[append-only-resend]

A: Now the money question. Cost per accepted repair.

B: A failed attempt consumes tokens, sandbox, tests, and review as completely as a successful one. If an attempt costs two dollars ten and forty percent of attempts are accepted, the honest cost is two dollars ten divided by zero point four, five dollars twenty-five per accepted repair. Counting only the winning trajectory understates the true cost two and a half times.

::eq[cost-per-accepted]

A: So, halve the token price or raise acceptance to sixty percent?

B: Tokens are a dollar thirty of the two dollar ten attempt, sixty-two percent. Halving their price saves sixty-five cents per attempt, giving three dollars sixty-three per accepted repair. Raising acceptance divides the whole attempt cost, giving three dollars fifty. Acceptance wins narrowly because the token share sits just below two thirds, the break-even point. The price cut alone would only match an acceptance of about fifty-eight percent.

::fig[repair-cost-options]

A: The counter-intuitive beat for me: the cut can never beat the share.

B: Exactly. A price cut can remove at most the cheaper component's share of the attempt. Acceptance divides everything, sandbox and review included. And every mechanism in the rest of the volume faces the same test: it pays only if it lowers cost per accepted task, either by cutting attempt cost more than it hurts acceptance or by raising acceptance enough to cover its overhead.

::eq[mechanism-test]

A: There is measured cohort evidence behind the accounting too.

B: A five-hundred-task repair benchmark run accepted sixty-five percent of tasks at a mean cost of thirty-seven cents per initiated task, averaging thirty-seven model calls each. The mean hides the distribution: a few long unresolved trajectories cost several times a quick acceptance, and their spend still belongs in the numerator.

A: One more trap before we close: retries.

B: Independent retries genuinely help. Five fresh attempts at forty percent acceptance reach ninety-two percent success. But retries that append the earlier failure trace tend to repeat the same mistake, and five correlated attempts cost five times the budget for nothing. A fresh attempt needs a new hypothesis, changed state, or fresh evidence, and the workspace has to be rolled back too, because truncating the prompt does not undo effects already on disk.

::eq[retry-success]

A: And the workflow question: when does the model-directed loop earn its keep at all?

B: When the next action requires interpreting open-ended evidence a fixed rule cannot parse. Checkout, dependency installation, linting: declare them in advance and pay no model tax. Diagnosis of an unexpected deadlock trace is where the loop can earn its cost. The comparison is always the same measurement: total spend divided by accepted repairs, on matched tasks, under the same contract.

A: The takeaway in one sentence?

B: The model proposes; the runtime disposes. Reliability and cost are properties of the loop, so that is where the engineering lives.

A: Next time: the foundation model itself, and what the serving layer underneath one of these calls actually costs.
