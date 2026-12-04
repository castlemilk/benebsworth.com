# Failure Recovery

1. A provisioning request times out after dispatch, and a status query returns nothing. What may the runtime conclude, and what must it do?
   - A. Treat the operation as failed because no confirming evidence exists, close out its reservation, and redispatch the provisioning request immediately to keep the task moving
   - B. Keep the outcome unknown: retain the liability reservation and the named owner, and block every forward action that presupposes either the success or the failure of the provisioning request
   - C. Treat the operation as succeeded but unconfirmed, proceed with the integration testing it blocks, and let a background process keep polling for the missing acknowledgment meanwhile
   - D. Hold the record open for a fixed grace period, then close it as abandoned, because indefinite uncertainty otherwise blocks all forward progress on the task in the incident window that follows under the same admission rules

2. Why does the trajectory saga register the cleanup template before dispatching the provisioning request, when the environment handle it must target does not yet exist?
   - A. Because pre-registration lets the endpoint pre-allocate teardown capacity alongside the provisioning request, which measurably reduces the latency of any later release call the runtime must make
   - B. Because registering the cleanup only after the reply arrives would couple the recovery bookkeeping to forward success, making compensation conditional on exactly the wrong event in the failure cases that matter
   - C. Because a crash between dispatch and registration would orphan a live, billed environment with no local recovery record; the endpoint-generated identifier is bound later, when correlated evidence arrives
   - D. Because the write-ahead log cannot accept new records once dispatch of an operation has begun, so every piece of recovery metadata for the operation must be appended before it

3. Releasing the test environment env_r18_01 returns success. Which claim does semantic compensation actually support?
   - A. The environment now matches its pre-provisioning state in every observable respect, since a successful release reverses the allocation along with the billing records and audit entries the provisioning created
   - B. The declared postcondition predicates hold, such as the environment being unallocated and no admitted test depending on it, while billing residue and audit history follow their own settlement lifecycles
   - C. The release is final and the cleanup obligation may be fully closed without further checks, because a success return from the endpoint constitutes verifiable outcome evidence of the declared postconditions
   - D. The compensation may be rerun safely any number of times without coordination, because release operations are inherently idempotent on cloud provider endpoints regardless of their contracts

4. Unwinding and rebuilding costs 86.6 seconds, and one bounded repair attempt costs 4.09 seconds. At what repair success probability does attempting repair first become cheaper in expectation on time?
   - A. Above roughly 50 percent, because the repair must be more likely than not before diverting effort from the known fallback path can be justified on expected value grounds
   - B. Above roughly 21 percent, since the attempt costs about one fifth of the fallback once its validation time is included in the comparison alongside the pure model generation time
   - C. Above roughly 4.7 percent, since the break-even is the attempt cost divided by the fallback cost, and even one success in sixteen attempts already justifies trying repair first on time
   - D. Only when success is certain, because any failed repair adds its full cost on top of the unchanged fallback cost and therefore can never pay for itself in expectation in the incident window that follows

5. In the remediation scenario, expected irreversible loss falls from \$480 rollout-first to \$134 canary-first. What accounts for most of the remaining \$134?
   - A. Imperfect reversion of the defective changes the canary catches, because rolling back the canary slice cannot recall the client requests it already served during the exposure window
   - B. Defective changes the canary check misses entirely, which recover nothing because they proceed to the fleet-wide rollout in fully unrecoverable form with no compensating action available
   - C. The dollar cost of running the canary infrastructure itself, which the expected-loss definition counts as irreversible because it is spent regardless of whether a defect is present
   - D. Human approval latency at the pivot boundary, which the analysis prices as additional exposure while the fleet rollout waits for the engineer's review to complete in the incident window that follows

6. An agent oscillates between two edits for dozens of turns, every call returning success. Why do cumulative budget ceilings alone fail to address this failure well?
   - A. Because the ceilings halt the loop only after nearly the whole budget is consumed, while progress evidence can stop it after a handful of turns at a small fraction of that cost
   - B. Because budget ceilings are enforced through instructions in the prompt rather than at admission, and a looping agent has effectively learned to disregard its own operating instructions
   - C. Because each oscillating edit resets the consumption counters whenever the workspace state returns to a digest the trajectory has already recorded in an earlier turn
   - D. Because the loop's cost is dominated by output token generation, which the cumulative budget ceilings deliberately exclude from their accounting to avoid penalizing verbose tasks

7. The agent loop, the gateway, and the client library each retry three times against a degraded test service. What is the correct architectural response?
   - A. Reduce each layer's allowance from three attempts to two, which more than halves the worst-case amplification from twenty-seven wire attempts down to eight at full exhaustion
   - B. Designate one retry owner per dependency and have the other layers surface failure upward, because independent allowances multiply to 27 attempts where a coordinated owner sends 3
   - C. Add decorrelated jitter independently at every layer in the stack, so overlapping retry cohorts spread out in time even though the total attempt count they produce is unchanged
   - D. Open a single global circuit breaker after the first observed failure, so no operation of any kind reaches the dependency until a probe shows it has recovered in the incident window that follows

8. A burst of 256 blocking calls arrives against a stalled tool on a 300-worker fleet. What does capping the tool at 64 workers with a 32-deep queue actually buy?
   - A. It guarantees the queued calls eventually complete once the tool recovers, because the bounded queue preserves their ordering and none of them are dropped under load
   - B. It reduces total latency for the burst itself, because fewer concurrently occupied workers mean each blocking call is served faster by the remaining fleet capacity in the incident window that follows
   - C. It converts slow cascading failure into fast bounded rejection: 160 calls fail cheaply at admission while 236 workers stay available for every other tenant of the fleet
   - D. It prevents retry amplification across the stack, because callers whose invocations sit inside the bounded queue are unable to issue retries until those calls complete

9. Knight Capital's operators responded to the runaway router by uninstalling the new code from the seven correctly deployed servers, which routed all remaining traffic into the defective path. Which runtime obligation does this failure most directly violate?
   - A. The finalization contract, because the operators intervened in live trading without first declaring the hard deadlines and resource bounds a finalization phase requires
   - B. The outbox pattern, because the rollback intent should have been staged in durable local storage atomically with the incident record before any server was touched
   - C. The settlement rule, because the operators acted while the router's state was still unknown rather than waiting for correlated evidence of which servers were defective
   - D. The rule that recovery actions are registered in advance and pass the same admission checks as forward work, so an unvetted rollback cannot activate an untested path

10. During an incident, several independent restriction actions are available, each with its own confirmation time. Which ordering minimizes total accumulated exposure?
    - A. Order by exposure removed per minute of confirmation time, subject to never destroying the incident record and never stranding a registered cleanup by revoking its grant
    - B. Order strictly by blast radius of the leak, because the most severe source always costs the most per minute of delay regardless of how long its restriction takes to confirm
    - C. Order by reverse dependency in the architecture, because downstream restrictions cannot meaningfully hold while upstream sources of the same exposure remain active
    - D. Issue every available restriction in parallel rather than sequencing them, because containment obligations overlap in practice and ordering is therefore unnecessary

## Answer key

1. B. A timeout and an empty status query are both compatible with the request being delayed, running, or completed. Only correlated evidence read through the endpoint's contract settles an outcome; unknown keeps its reservation, its owner, and its block on presupposing actions.

2. C. The crash window is the reason. The template is durable before the effect, the logical operation identity is stable across retries, and the endpoint-generated handle binds only when correlated evidence supports it.

3. B. Compensation establishes agreement on an explicitly declared predicate set only. Accrued charges and history sit outside it, asynchronous acceptance is not outcome evidence, and endpoint repeat contracts rather than assumptions govern safe retries.

4. C. Expected cost of repair-first is R + (1-p)F, which beats immediate fallback whenever p exceeds R/F. With R at 4.09 s and F at 86.6 s the break-even is 4.7 percent; the failed attempt's cost is already inside the formula.

5. B. The recoverable fraction is the product of catch rate and revert fidelity, and 71 percent of the residual comes from the missed-catch factor. Raising the catch rate to 0.9 cuts the residual to \$91, which is why catch rate is the investment that matters.

6. A. Caps respond to consumption, and consumption says nothing about progress. In the scenario the ceiling spends \$4.42 and 500 seconds while a watchdog stop at turn 4 spends 5 cents and 40 seconds, an 89 times difference driven by detection latency.

7. B. Amplification is multiplicative across layers, so trimming allowances only reduces the constant. The single-owner rule removes the multiplication itself; jitter spreads timing but not count, and a global breaker punishes healthy operations alongside degraded ones.

8. C. The bulkhead is capacity isolation, not a latency optimization. Uncapped, the burst occupies 256 workers and evicts every other tenant; capped, most of the fleet stays protected and rejection at admission costs nothing like occupancy.

9. D. The improvised rollback bypassed every control a forward deployment would have faced and activated the stale Power Peg path across the whole cluster. Recovery operations receive no admission exemptions, precisely because they are executed under stress.

10. A. Every unconfirmed source keeps leaking in parallel, and a minute spent confirming one restriction delays all the rest. The ratio rule means a fast restriction on a moderate leak can rightly precede a slow restriction on a severe one, subject to the two safety overrides.
