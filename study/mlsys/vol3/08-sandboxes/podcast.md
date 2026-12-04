# hosts: Marcus | Iris

A: Today, sandboxes, chapter eight. The repair agent's next command is admitted code with real reach. It can read the workspace, write files, and open sockets. So what envelope should execute it, what capabilities should it hold, and what does that envelope cost?

B: Start by separating admission from execution. Admission checks the proposal. Execution reach is whatever the process can actually touch after dispatch: mounts, descriptors, identity, routes, and limits. A valid command can still inherit far too much authority.

::fig[repair-command-reach]

A: The key example is not even a write. It is a read plus an output channel.

B: Exactly. A read-only repository mount prevents modification through that mount. It does not make the contents public or safe. If the worker can attach files to an approved ticket, or write to a socket, the read becomes disclosure. That is why egress is a payload and operation decision, not just a destination decision.

A: The threat model also cannot assume the injected code is clumsy.

B: The book uses Cybench as calibration. The best unguided result among models released in twenty twenty-four was under one quarter of professional capture-the-flag tasks. The latest reported lab result is over ninety percent. Treat that as evidence about capability under evaluation conditions, not as a predicted escape rate for your worker.

A: Why not just run generated code inside the supervisor with a restricted namespace?

B: Because names are not authority. A helper object can carry references back to module globals, clients, and configuration. Native extensions share the same address space and failure domain. A separate process helps only if you also control identity, inherited descriptors, environment, mounts, and network policy.

::fig[csv-failure-domains]

A: The inherited socket example is the one to remember.

B: Yes. An empty environment and no permission to open new connections mean nothing if the child inherits an already connected database socket. That socket is already a grant.

A: Once the boundary is outside the supervisor, the next question is what authority crosses it.

B: Task-scoped capability grants. Parent authority can be attenuated into child grants, but the aggregate budget still counts parent and descendants together. Revocation is the hard part: issuing a read-only test grant does nothing while the worker still holds the writable parent grant or an open writable handle.

::fig[repair-edit-expiry]

A: Then the envelope itself. Container, user-space kernel, microVM, bytecode runtime. How do you choose?

B: By interface and trusted boundary first, cost second. A parser that consumes bytes and returns structured output fits a narrow bytecode runtime. A Linux repair that installs packages, compiles, and starts subprocesses needs those behaviors tested in the candidate environment. A microVM gives a real guest kernel, but the monitor and exposed devices remain part of the trusted computing base.

::fig[execution-interface-paths]

A: The syscall tax gives the performance ordering.

B: In the book's illustrative scenario, one million ordinary calls add about zero point one seconds in a microVM, zero point one five seconds in a container, and three point six seconds in a user-space kernel. The user-space total is thirty-six times the microVM total before device exits. Those are not universal constants. They explain where the latency lives.

A: Setup cost has its own arithmetic.

B: One hundred parser calls of three milliseconds each perform three hundred milliseconds of useful work. A fifteen millisecond snapshot setup charged on every call adds fifteen hundred milliseconds, so the trajectory totals eighteen hundred milliseconds. Create the envelope once and the total is three hundred fifteen milliseconds.

::eq[envelope-amortization]

A: So fresh isolation per call is mostly setup.

B: Eighty-three point three percent setup at those inputs. If you want setup to be at most ten percent of a fresh call, the call needs at least one hundred thirty-five milliseconds of useful work. Below that, retain the envelope across the trajectory and manage the state deliberately.

A: But do not amortize by reusing across tenants.

B: Never. Reuse within one task lease. Reset and verify before the next lease. Those are different lifetimes.

A: The workspace is the state worth preserving inside the lease.

B: Patch r eighteen, compile outputs, and test artifacts all need continuity across processes. Copy-on-write gives that continuity without copying the whole world. The book's comparison has thirty-two repair workspaces on a two point four gigabyte base.

::fig[r18-workspace-and-copy-up]

A: Walk the numbers.

B: Full provisioning copies seventy-six point eight gigabytes. Copy-on-write provisioning carries the forty megabytes each task writes, one point two eight gigabytes total, sixty times less. Then the fixture edit: thirty-two one-byte edits copy thirty-eight point four gigabytes at file granularity, against two point zero four eight megabytes at sixty-four kibibyte block granularity.

::eq[cow-workspace-ratio]

A: That ratio is the whole argument for overlays.

B: File against block is eighteen thousand seven hundred fifty to one, while the logical changes total thirty-two bytes. But the lower layer is shared for efficiency, not secrecy. Anything in the base is still readable, so the base has to be approved.

A: Egress next. A request can pass the destination check and still be wrong.

B: Destination, operation, and payload are independent checks. Fetching a pinned package revision may be allowed. Pushing to the same service may not. A report containing a pass flag, test count, and artifact identifier may be allowed while a report containing source is denied. Redirects have to be checked at the resolved destination, not only at the first hostname.

::fig[egress-decision-points]

A: Reset is broader than deleting files.

B: Much broader. Stop the process tree, discard private storage, revoke broker grants, close sockets, clear device state, and verify each domain. A clean directory plus a still-valid old broker token is a failed reset.

::fig[clean-worker-lifecycle]

A: And once reset works, the pool question is capacity.

B: Little's law first. Two admissions per second times a three hundred second lease means six hundred active leases on average. That is the residency problem.

::eq[pool-littles-law]

A: The warm reserve is a different calculation.

B: With fifteen millisecond snapshot restores, only zero point zero three arrivals are expected during one restore. One standby still misses too often for the book's zero point one percent target. Two standbys bring the modeled miss probability below target. If restore becomes ten times slower, the reserve rises to four.

A: The burst staircase makes the queue visible.

B: Twelve arrivals, four ready workers, two restore slots, fifteen milliseconds per restore. The first four bind immediately. The last pair waits sixty milliseconds. Rebuilding the four-worker reserve finishes at ninety milliseconds. Doubling restore concurrency halves the drain only if contention does not slow each restore.

::fig[standby-depletion-staircase]

A: Memory closes the loop.

B: The burst's final resident allowance is two thousand one hundred eighty-four megabytes after shared pages, active-private pages, standby-private pages, control state, and headroom. In the steady pool, copy-on-write residency is about thirty-nine gigabytes against about three hundred twenty-two gigabytes if every active lease held a private guest image.

A: Pull the chapter together.

B: Admission is not confinement. Names are not authority. Choose the envelope by interface and trusted boundary. Amortize setup inside a lease, never across tenants. Preserve workspace state with copy-on-write. Authorize egress by destination, operation, and payload. Reset every state domain. Then size standby from arrivals and restore behavior, not from average load alone.

A: Next chapter: agentic reasoning patterns, how the model sequences work inside the boundaries this chapter builds. Thanks for listening.
