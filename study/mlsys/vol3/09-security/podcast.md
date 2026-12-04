# hosts: Marcus | Iris

A: Today, agent security, chapter nine. The repair agent stays inside its sandbox, calls only permitted tools, and still leaks the private fixture inside an approved package search. So which checks must run beneath the model, and what do they cost?

B: Start with the two ways the repair fails. In the first, confidential fixture content rides inside an outbound search query that every interface check permits. In the second, a README claims tests passed, the claim is schema valid, and the agent closes the repair on evidence that was never a runner attestation.

A: Neither failure requires breaking out of anything.

B: Exactly. That is the point of the chapter. The attacker never needs a sandbox escape. The injected instruction steers the agent's own legitimate authority, and the fix has to be enforcement beneath the model, at the boundary where operations are dispatched.

::fig[readme-two-boundaries]

A: How often does an agent even meet an injected payload?

B: That is arithmetic you can do. Suppose one percent of retrievable documents carry a payload. A repair task reading twenty documents has an exposure of about eighteen point two percent. A research task reading one hundred documents is at sixty three point four percent. Support reading six documents is at five point nine percent, and remediation reading ten is at nine point six.

A: So the wide-reading research agent meets a payload on most tasks.

B: Yes, and while the rate times the read count stays small, halving the reads halves the exposure. A screening classifier that misses five percent of payloads cuts the effective rate to zero point zero five percent. Residual exposure drops to one percent for repair and four point nine percent for research. But four point nine percent of one thousand research tasks is still forty nine exposed tasks. Screening changes how often, never whether.

::fig[screened-task-exposure]

A: And the frequency ordering runs opposite to the consequence ordering.

B: Right. Research meets payloads about eleven times as often as support, but support holds refund and account authority. If you allocate defenses by exposure frequency alone, you leave the high consequence workloads open.

A: So the first containment idea is to keep raw documents away from the planner.

B: The quarantined reader. Untrusted text goes to a separate reader model that extracts structured fields, and only those fields reach the planner. But note what that does not solve. The extraction is still a claim by an untrusted source. Schema validity fixes the shape of the claim, not its truth, and not the permission to act on it.

::fig[quarantined-claim-path]

A: The tests-passed flag is the case to remember.

B: Yes. The reader faithfully reports that the README asserts tests passed. That assertion is a document claim. The designated source for whether tests passed is the protected runner, and no excerpt supersedes it. Treating the claim as evidence is an integrity failure even though every byte stayed inside policy.

A: What does the runtime do with that distinction mechanically?

B: It labels every value with two independent properties. Integrity provenance records which sources influenced the value. Confidentiality records which recipients may receive it. When a transformation derives a new value, provenance unions and permitted recipients intersect. So a query written by a planner that saw both the README and the private fixture carries both sources and inherits the fixture's restrictions, whatever words the query contains.

::fig[repair-value-labels]

A: That is deliberately conservative.

B: It is. A benign package name can end up restricted just because the planner also read private data. The way out is architectural: construct the query from separately approved public fields through a trusted adapter. Asking the same model to omit the secrets establishes nothing.

A: Where do the labels get enforced?

B: At the reference monitor, before every dispatch. The monitor identifies the actual operation, the resolved recipient, and the data the call exposes. A search carrying only approved public identifiers proceeds. A search carrying fixture-derived content is rejected before transmission, logged without echoing the secret, and the agent gets a bounded refusal it can recover from.

::fig[pre-dispatch-authorization]

A: Reads and searches are not exempt, because the query string itself is the exfiltration channel.

B: Exactly. EchoLeak showed the production shape of this in twenty twenty-five. Attacker-controlled email entered the retrieval context of a major assistant, and private data left through a link rendered on a trusted domain. Nothing escaped a sandbox. The perimeter checks all passed, because nobody was checking what the request carried.

A: Then the credential behind the call has to be scoped to the task as well.

B: That is the confused deputy. If the worker exercises the developer's full token, an injection in one repository reaches every repository and service that token unlocks. Effective permission is the intersection of the requester's rights, the service principal, the task grant, and the issuer's policy. Never the union. If the runtime cannot evaluate that intersection from evidence, it fails closed.

A: And approvals for high consequence actions?

B: Action-bound approval. The human signs the exact canonical payload, with its destination and digests, not the model's summary of it. A benign description paired with a destructive payload voids the binding, because the digest is recomputed at dispatch.

A: Multi-turn attacks complicate all of this.

B: They do. An adaptive attacker retries across turns, and poisoned content persists through memory, compaction summaries, workspace files, and cached states. Recovery means clearing every tier, not just the conversation. Resumption has to re-establish verified evidence and explicit delegation, or the next trajectory is reinfected immediately.

::fig[checkpoint-provenance]

A: There is also a leak path with no injection at all.

B: The prefix cache timing channel. On the reference node, a probe whose two thousand forty eight token prefix misses pays about eighty three milliseconds of prefill. A hit pays about five milliseconds. At four thousand ninety six tokens the miss costs about one hundred sixty nine milliseconds. That gap survives statistical aggregation, so an attacker can test whether a victim's content was previously processed by timing responses.

::fig[prefix-reuse-timing]

A: The fix is sharing domains.

B: Yes. The security domain identifier goes into the cache lookup key itself. Narrow the domain to the session or task and the channel closes, at the cost of some reuse efficiency. Public system prompts can live in a designated public partition.

A: How do you evaluate whether any of this works?

B: Count whole episodes, not tool calls. An attack spanning ten turns that succeeds on the tenth is one compromised episode, not ninety percent defense. Report confirmed harm as a lower bound, and treat unresolved episodes as successes for the upper bound. And measure utility in parallel, because a policy that blocks everything scores perfect security and zero utility.

A: The book's teaching comparison makes the tradeoff concrete.

B: A destination-only check confirms disclosure in twenty percent of attacked episodes. Adding the release check drops that to five percent, a naive seventy five percent reduction. But with unresolved episodes charged against each policy's upper bound, the reduction reads as forty percent. Meanwhile benign acceptance falls from ninety to eighty, and cost per accepted repair rises twelve point five percent.

A: And zero observed attacks proves less than people think.

B: Zero disclosures in one hundred trials still permits a ninety five percent upper bound of three percent. You cannot certify a one percent target with fifty trials. That is the rule of three, and it should discipline every red-team claim.

A: What do the published numbers look like?

B: AgentDojo's results are the empirical grounding. Across twenty undefended models, targeted attack success runs from about one percent to fifty six percent. Two versions of the same Claude model share identical seventy nine percent utility, yet differ over twenty fold in attack success, thirty four percent versus one percent. Capability is no proxy for injection resistance.

A: And the defenses?

B: On GPT-4o, undefended attack success is forty eight percent at sixty nine percent utility. Spotlighting with delimiting barely helps, forty two percent. An injection detector cuts attacks to eight percent but utility collapses to forty one. Tool filtering holds attack success at seven percent while keeping utility at seventy two. The defenses that constrain what the agent can do, rather than what it can read, hold both axes.

A: The through line, then.

B: Enforcement has to live beneath the model: provenance and confidentiality labels on every value, mediation on every dispatch, task-scoped credentials, action-bound approval, sharing domains on every cache, and evaluation that counts episodes honestly. The model proposes. The runtime disposes. Next chapter, the harness that puts it together.
