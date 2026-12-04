---
title: "Sandboxes — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html"
canonical_url: "https://benebsworth.com/study/vol3/08-sandboxes/"
---

# Sandboxes: Study Packet

The repair agent's next command is admitted code with real reach — it can read the workspace, write files, open sockets — so what isolation envelope should execute it, what capabilities should it hold, and what does the envelope cost per call versus per trajectory?

*Based on [Machine Learning Systems](https://github.com/harvard-edge/cs249r_book/blob/de87c0103806d7bfb1c677dbb77a2b92fa00c298/books/vol3/08_sandboxes/08_sandboxes.qmd) by Vijay Janapa Reddi and contributors (CC BY-NC-SA 4.0).*

## Thesis

When an admitted command can reach resources beyond those the task needs, the execution boundary must enforce the difference. For the connection-pool repair, grant access to the repository and private build space, keep credentials and network policy outside the worker, and bind patch r18 and its test artifacts to one task lease. Choose the envelope by the interfaces the workload requires and the components it can safely share. Price setup per trajectory, mediation per operation, and standby capacity against the delays arrivals actually experience.

## Guided notes

### What an admitted command can reach

The connection-pool repair agent reads a vendored README while checking a dependency. An instruction hidden in a comment reaches the model as task data, and the model may follow it. An action contract can validate the proposed command's structure, authority, and state preconditions. Once the command starts, its file descriptors, process identity, mounts, network routes, and resource limits determine what it can actually do. Threat modeling starts by treating repository content, retrieved documents, dependencies, and generated code as potentially hostile, then tracing each route from execution to an asset or external effect. Read-only summarization can still disclose readable data over a socket. An external operation can create a compensable or irreversible effect that survives local reset. The task's authority level identifies which effects need controls. The workload's execution interface and the assets at risk determine the envelope.

The README influences what the agent proposes; it does not itself grant permission. The first decision is whether the proposed shell invocation satisfies the action contract. The second starts after dispatch, when the operating system checks the subprocess against the identity, mounts, descriptors and network routes it actually received. **A declared grant must match actual reach** *(why it matters: A command that passes admission can still use any authority left in its execution environment.)* A contract that authorizes a dependency check does not by itself prevent the shell from opening a credential file or starting another program.

Trace a source file through those resources. A repository mount permits the worker to read its contents; a read-only mount prevents changes through that mount, but does not make the contents public. If the process can write to a socket, a log, a report attachment or another observable output, **a read can become a disclosure** *(why it matters: Anyone who receives an authorized output may see data the worker was allowed to read.)* Destination controls and output authorization therefore matter even when the task makes no local edits. CPU, memory and storage limits also matter: a command can disrupt other work without sending anything away.

For writes, distinguish the state domain that receives the effect. A private workspace edit can be discarded or restored if the reset covers it; a report already delivered to a remote service cannot be recalled by wiping the workspace. **The location of an effect determines recovery** *(why it matters: External changes require their own authorization and a compensation or recovery procedure, and some cannot be reversed.)* A permitted report channel can carry private source to an approved recipient without crossing a blocked network boundary, so its contents need a task-specific policy as well.

Cybench provides a threat-model reference in which agents run commands on professional-level capture-the-flag tasks. Such adversarial evaluations reveal what happened under their tested conditions; they do not establish that a boundary will withstand every future input. Keep enforcement active even when a model or evaluation appears reliable.

![One admitted command reaches several boundaries](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/repair-command-reach.svg)

*The README can influence the proposed command. Execution policy allows repository reads while blocking host secrets and direct outbound sockets. An authorized report channel can still disclose repository contents, so its content needs a separate check.*
Suppose the repair worker can read a repository containing both the vendored README and private source, while outbound connectivity is unrestricted. The README induces a command to read a source file and send it to an external endpoint. The read-only mount does not stop that sequence: the file is readable and the socket is available. If a host credential file is also mounted, it is exposed by the same path.

For a dependency check that needs only local files, give the worker the repository read access it needs, omit host secrets and allow loopback only. The check can inspect the dependency without reaching an external endpoint. If a later step needs a fetch, send the request through a broker with a grant scoped to that destination and operation; do not give the worker general outbound access merely because one fetch is useful. Review any permitted report output separately for source disclosure.

A successful admission record establishes that a proposed invocation passed the checks at dispatch. It does not establish what its subprocess subsequently read, spawned or transmitted. Treating the record as proof of confinement could lead an operator to retain unrestricted egress or mount a home directory containing credentials.

Test the configured worker with controlled sentinel files and a controlled destination: confirm that required repository reads succeed, a host-secret sentinel is inaccessible, and an unauthorized outbound connection fails. Inspect boundary logs as well as the command's exit status; no error alone proves little. Test permitted output channels for unintended disclosure, and define recovery for any remote operation they authorize. The next question is where the enforcement code runs: a boundary inside the same interpreter as generated code can share the very authority it is meant to protect.

### Why generated code needs a boundary outside the supervisor

A research agent's generated Python script may only need to summarize a CSV. Running that script in the supervisor's interpreter lets it share the supervisor's address space and identity. An ordinary Python helper can retain references to its defining module, including imports, configuration, and clients. Hiding interpreter names leaves those references in place. Native extensions also execute with direct access to process memory, and the kernel attributes their system calls to the supervisor. A separate process provides an address-space boundary. It still needs a constrained identity, deliberate descriptor inheritance, a minimal environment, restricted mounts, and a network policy to remove ambient authority. Availability needs separate enforcement because a script can exhaust CPU, memory, process slots, disk, or output capacity using permitted operations.

Consider a generated CSV script given one ordinary Python helper. Removing names from the script's builtins filters the interface it sees, but the helper may still refer to its defining module's globals. Those globals can contain configuration or clients that the script was never meant to receive. **Filtering names is not removing authority** *(why it matters: A reachable object can provide access to resources even when their names are absent from the script's namespace.)* Auditing the helper therefore means following its references, not just reading its signature.

The same audit includes native libraries called by the script. A parser or numerical extension runs in the supervisor's address space; a memory corruption there can damage supervisor state. **Native code shares the supervisor's failure domain** *(why it matters: A compromise in an in-process extension can affect the supervisor and use its operating-system identity.)* The kernel sees system calls from that process, not a separate identity for the generated script.

A worker process changes the address-space boundary, but launch configuration determines the authority that crosses it. Inventory the input and result descriptors, environment variables, writable paths and credentials. Close unrelated descriptors and supply a minimal environment and restricted mounts under a suitable identity. **An inherited connected socket is already a grant** *(why it matters: A worker may use an existing connection even if it is not supposed to open a new one.)* Restricting new connections alone is therefore insufficient.

Availability is a separate obligation. Put the worker and its descendants under CPU, memory, process-count and storage limits, enforce a deadline, and cap output at the supervisor. **Limits must cover the process tree and output path** *(why it matters: A child or a stream of output can exhaust resources after the original script is constrained.)* On timeout or cancellation, terminate the whole tree and reclaim its scratch space.

![Where the CSV script runs determines what it shares](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/csv-failure-domains.svg)

*The lower arrangement pairs a separate address space with an explicit input and result boundary. Identity, descriptors, and access policy still require configuration.*
Assume a CSV job needs one read-only input and produces one small result file. Start a separate worker with access to that input and a bounded writable scratch location, but no supervisor credentials, home directory or inherited network connections. Pass only the required input and result channels. Set a deadline and limits for the worker's entire process tree, and stop accepting output after the supervisor's configured cap.

Cybench, a professional capture-the-flag benchmark used here as offensive-capability evidence, rose from under 25 percent for the best unguided 2024 result to over 90 percent in the latest lab result described in the source. Those figures calibrate the need to expect capable attempts under the benchmark's conditions; they do not predict this CSV worker's escape rate. The design decision follows from the reachable authority: keep the supervisor's state outside the worker and enforce the worker's small grant independently of the script.

If a separate worker can still read a supervisor secret, inspect its identity, mounts, environment and inherited descriptors before concluding that process separation failed. Separate virtual memory prevents direct access to the supervisor's address space; it does not revoke a credential or open handle handed to the child.

Launch a test worker with a harmless sentinel in the supervisor environment and an unrelated connected socket, then verify that neither is available in the configured worker. Also run a controlled child-spawning and output-flood test to check that termination and output caps cover the full job. Fix any inherited grant or missing limit at launch. The next step is to make the remaining authority explicit, scoped to the task and revocable when the task ends.

### How task authority is granted, delegated, and withdrawn

A capability binds an object to allowed operations and conditions of use. The enforcement point accepts a protected handle or verifies a cryptographically protected grant. An editable pathname or rights string is a request the worker can change. In the connection-pool repair, the supervisor can authorize an edit to src/pool.py and give test helpers a narrower grant derived from the parent. Each child must stay within the parent's object scope, rights, conditions, expiry, and aggregate budget. Expiry can stop issuance of new handles. A writable handle obtained earlier can continue to work until enforcement withdraws it or stops the process holding it. For a private dependency fetch, a broker can verify the task lease and perform the approved fetch using a credential held outside the worker. The GitHub MCP leak illustrates the confused-deputy failure this design addresses. A tool with the user's repository authority can spend it on an operation induced by an attacker.

Treat access as a matrix whose rows are subjects, such as the repair worker and its test helpers, and whose columns are objects, such as repository files and build directories. Each cell names operations the subject may perform. An access control list is read down an object's column; a capability list follows a subject's row. The supervisor issues the grant, while the kernel or runtime checks a protected handle, or a service verifies a signed token, when the holder uses it. **An unforgeable grant** *(why it matters: The worker cannot widen its authority merely by editing a path or rights string.)*

When the worker delegates to a test helper, the issuer checks each dimension separately: object scope, operations, task conditions and expiry. A shorter lifetime does not compensate for adding an operation the parent lacks. **Component-wise attenuation** *(why it matters: A child is valid only when every dimension stays within the parent grant.)* Deriving a read-only child also leaves any retained writable parent usable until that parent is withdrawn.

Resource authority needs a separate accounting check. If the worker and several helpers run concurrently, **one aggregate budget** *(why it matters: Their combined consumption must remain within the parent's allowance even when each has its own allocation.)* The trusted accounting service must charge all of them to the same task lease.

At a phase boundary, denying new opens is only one part of withdrawal. The runtime must also reach existing handles and live descendants; **expiry alone may leave access active** *(why it matters: A handle already issued can remain usable until it is closed or its holder is stopped.)* Operations outside that runtime need their own enforcement. For a dependency fetch, the broker checks task identity, repository and operation before using its stored credential. **A task-scoped broker request** *(why it matters: The worker receives the approved result without receiving general use of the broker's credential.)* An in-flight fetch needs a broker-side completion or cancellation policy as well.

Take an illustrative 900-second parent lease with a 600 CPU-second aggregate budget. Reserve 200 CPU-seconds for editing and 100, 150 and 150 for three test shards. The reservations total 600 CPU-seconds, so any additional parent work must use an unspent part of that total; it cannot receive a new allowance on top. Give each shard read and execute rights only in its assigned scope, after checking that the parent permits both.

The edit grant lasts 300 seconds. In the diagram, the dashed line marks that deadline: new writable opens are denied to its right, but the arrow for a handle opened earlier continues. Before declaring the edit authority withdrawn, the runtime closes or otherwise invalidates that handle, or stops its holder. It also checks descendants and retained grants for other writable references.

![The edit deadline and the open handle](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/repair-edit-expiry.svg)

*The assumed 300-second edit grant stops authorizing new opens at expiry. The existing writable handle continues to confer access until revocation reaches it.*
A test that attempts only a new open after 300 seconds can pass while an old descriptor still writes. The resulting false confidence could let a test phase alter the patch it is supposed to evaluate. Test both a fresh open and a write through a descriptor opened before expiry, including one held by a live child; verify that the latter fails after the withdrawal event. Check the broker separately for any fetch already in flight. These checks establish whether the grant policy is actually enforced by the execution envelope, which is the next design choice.

### Choose the isolation boundary from the workload's interface

An isolation envelope specifies the interfaces executing code can use, the components it shares, and the mechanisms that enforce its limits. An ordinary container restricts a process while relying on the host kernel to service allowed system calls. An interposed kernel such as gVisor handles the workload's operating-system interface in user space and mediates its contact with the host. A microVM runs a real guest kernel behind a hardware-virtualization boundary, with the monitor and exposed devices still in scope for review. A bytecode runtime such as Wasm exposes selected host imports, which suits a structured parser whose inputs and outputs fit a narrow interface. Native builds and uploaded binaries require checking executable, syscall, and device compatibility. For repair code that drives an accelerator, the device, its mappings, and any state that survives reassignment join the isolation review. Each envelope independently needs limits on CPU, memory, processes, storage, runtime, and output.

Follow the workload's operations to the components that must enforce them. A containerized Linux process sends allowed system calls to the host kernel; namespaces, filters and resource controls constrain that shared interface. An interposed kernel handles the application's operating-system interface in user space and makes restricted calls to the host. In a microVM, application calls reach the guest kernel; interactions with the host cross the configured virtualization and device interfaces. **The trusted path differs** *(why it matters: A failure in a shared host kernel, an interposed runtime, or a monitor has different consequences for the host boundary.)*

A parser that consumes bytes and produces structured output can instead run as a bytecode module. Its host might provide imports to read the input, return the result and account for execution. Each import is an authority-bearing interface: an import that opens arbitrary host paths gives the parser more reach than one that supplies a bounded input buffer. **Interface compatibility is an eligibility test** *(why it matters: An envelope must support the calls, subprocesses and devices the real workload needs before its performance matters.)*

For a Linux repair, exercise dependency installation, compilation and representative tests under an interposed kernel. Check the actual system calls and process behavior, including failures from unsupported operations. For an uploaded native binary, establish its required ABI and inspect the kernel and virtual devices it can exercise. A microVM is a candidate when that ABI requires a guest kernel and the monitor and exposed devices are acceptable trusted surfaces; only qualifying candidates belong in the performance comparison.

Every candidate also needs **independent availability limits** *(why it matters: CPU, memory, process count, storage, runtime and output bounds prevent one task from consuming unbounded shared capacity.)* Accelerator tests add another path: inspect device memory mappings and control interfaces accessible to the guest, then verify the partition and reset controls used before reassignment. **Safe device reuse needs evidence** *(why it matters: Allocation alone does not establish that prior task state is inaccessible to the next task.)* Account for reserved accelerator capacity alongside host resources.

![Four paths from workload to host](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/execution-interface-paths.svg)

*Each row makes the first mediation point visible. An accelerator adds a device path that also needs explicit enforcement and a reuse policy.*
Consider two illustrative workloads. A log parser needs only input bytes and a structured result, so a Wasm module with bounded input, output and execution-accounting imports is a plausible candidate. A Linux repair that installs dependencies, invokes a compiler and starts test subprocesses needs those operations exercised in the candidate environment; an image containing the tools does not establish that they work under an interposed kernel. A microVM is another candidate for the native workload if its configured devices and guest environment meet the task's needs.

In the book's amortization scenario, a trajectory performs 100 parser calls of 3 ms each, so useful work totals 300 ms. Snapshot setup costs 15 ms. Charged on every call, setup adds 1,500 ms and the trajectory totals 1,800 ms; each fresh call is 83.3 percent setup. Created once per trajectory, the same work totals 315 ms, a 5.7× reduction in setup-plus-work time. Holding setup to at most 10 percent of a fresh call requires at least 135 ms of useful work per call. These are illustrative timings, not measurements of a named platform. The syscall-tax scenario puts microVM calls cheapest, then shared-kernel container calls, then user-space kernel calls: one million ordinary calls add about 0.1 s in a microVM, 0.15 s in a container, and 3.6 s in a user-space kernel, with the user-space total 36× the microVM total before device exits. Use those figures as scenario inputs, and measure the repair's own call mix before selecting on cost.

A successful image build establishes packaging, not which kernel services the repair's calls or whether required subprocess behavior works. Choosing on that evidence alone can produce either an incompatible test environment or an unintended shared-kernel exposure. Trace representative calls and subprocess failures in each candidate, inspect mounts and device assignments, and reject candidates that fail compatibility or boundary requirements before timing them. For an accelerator, test the documented reset or partition mechanism across reassignment as well. Once eligible envelopes are known, separate their setup cost from the cost paid during each operation.

### Account for setup and ongoing mediation separately

**Eq 2 · Envelope setup amortization**

**Envelope cost depends on when you pay it**

| setup policy | total cost |
|---|---|
| setup per call | 1800 |
| setup once per trajectory | 315 |

*The book's parser-envelope scenario: 100 calls of 3 ms each perform 300 ms of useful work. Charging 15 ms of setup to every call totals 1,800 ms; charging it once per trajectory totals 315 ms. The pool-and-reset architecture exists to move setup off the critical path without crossing tenant boundaries.*

Setup latency attaches to the lifetime of the envelope. If setup costs S and a repair trajectory issues n commands, fresh setup for each command costs n × S. A leased envelope pays S once, so its average setup cost per command is S ÷ n. Each command can still pay to start a process, attach its workspace, and cross a mediated interface. Compilation, dependency installation, checkout, and tests can make those crossings frequent enough to matter. For a serialized estimate, group operations by type and multiply each count by its incremental cost, then sum the results. Treat that sum as a model and measure elapsed time directly because concurrency, caching, and shared I/O can change which work lands on the critical path. A short parser and a native repair may rank envelopes differently because they exercise different interfaces at different frequencies.

Start the clock when a repair request arrives, then record admission, envelope readiness, each command's dispatch and completion, and the end of the trajectory. A pooled instance may be ready before the request arrives, but the request can still wait for an available lease. Record cleanup separately if it happens after the result is returned; it remains a capacity cost even when it is off that request's critical path.

Attribute each charge to its actual lifetime. **Setup per lease, mediation per operation** *(why it matters: Retaining an envelope spreads setup across commands but does not remove the cost of each mediated operation.)* Process launch and workspace attachment may recur per command, while filesystem and other mediated requests can recur many times within a command. Sum counts times incremental costs for a serialized estimate, keeping the workload and host allocation fixed. The sum is not necessarily wall time: parallel operations can overlap, and shared I/O can delay them.

A fair comparison uses equivalent inputs and checks equivalent outputs. Record cache conditions, including whether storage or dependencies are initialized only on first use. **Arrival-to-admission wait and first-touch work** *(why it matters: Leaving either out can make an envelope appear faster by moving work outside the timed interval.)* Compare typical and tail elapsed times at the intended arrival load, and retain counts by operation type so a change in workload is not mistaken for a change in runtime cost.

Consider an illustrative serialized repair of 20 commands. Each fresh envelope costs 80 ms to set up, and the trajectory makes 40,000 mediated operations at an incremental 2 µs each. Mediation therefore adds 40,000 × 2 µs = 80 ms in either policy. Fresh setup for every command adds 20 × 80 ms = 1,600 ms, for 1,680 ms total. One lease adds setup once, for 80 + 80 = 160 ms. Those are the two bar labels; both include mediation, and neither includes queueing or useful work.

The verified parser scenario isolates the same lifetime effect. One hundred calls of 3 ms each perform 300 ms of useful work. Paying 15 ms of snapshot setup before every call adds 1,500 ms, for 1,800 ms total; paying setup once adds 15 ms, for 315 ms total. The saving depends on retaining the envelope across calls, not on eliminating per-operation costs.

For a short parser, measure how much of elapsed time is startup. For a native repair, also count and time the build and test interfaces it exercises. **A syscall microbenchmark is not a trajectory benchmark** *(why it matters: A ranking for one operation does not establish the elapsed-time ranking for a workload with a different mix and concurrency.)*

![Added overhead over 20 repair commands](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/repair-overhead-by-lifetime.svg)

*Illustrative inputs are 80 ms per setup and 80 ms of mediation across the full trajectory. Each bar includes both costs.*
If a leased run is much faster than fresh-per-command runs, inspect startup and mediation separately before crediting every saving to the boundary itself. If build time remains high after startup is amortized, compare operation counts, first-touch latency, CPU and I/O contention, and cache conditions under the same repair workload. Repeat at the target load and include pool wait in the request's elapsed time.

The wrong decision would be to select an envelope from a syscall ranking alone, or to assume that a low setup average makes all later commands cheap. Use the measured trajectory distribution and the required security boundary to choose a policy. Retaining the envelope also creates a continuity requirement: the next command must attach to the same task-private workspace without exposing it to another lease.

### Preserve the patch across calls with a private workspace

**Eq 1 · The copy-on-write workspace ratio**

**Copy the write, not the workspace**

| duplication strategy | bytes copied (MB) |
|---|---|
| full copy | 76800 |
| file copy | 38400 |
| copy-on-write blocks | 2.048 |

*The book's workspace comparison, in megabytes: full provisioning of 32 copies of the 2.4 GB base moves 76.8 GB; file-granularity copy-up of the shared fixture moves 38.4 GB; 64 KiB block copy-up moves only 2.048 MB. The first two bars answer different parts of the storage bill, but both show why granular copy-on-write makes per-trajectory workspaces affordable.*

The edit that creates patch r18, the compile, and the test run can execute in distinct processes while seeing the same task-private repository. A workspace lease binds that view to one task, owner, envelope, and lifetime. Copy-on-write provisioning pins an immutable lower layer and gives each task its own writable layer. Reads can still expose anything present in the lower layer, so the baseline must contain only approved material. A file-level overlay may materialize an entire lower-layer file on its first modification. A block-level layer can preserve the other blocks and materialize only the affected granules. Plan for that first-write cost on the trajectory where it occurs. Give scratch its own quota and lifetime, keep the evaluator's test logic outside the candidate's writable view, and export selected artifacts through a separate policy check.

Before the edit, a read of the fixture resolves through the merged workspace to the pinned lower layer. After the edit creates a private version, the same path resolves to the lease's upper layer, so compile and test processes see r18 even though the editor process has exited. A deletion of a lower-layer path can be represented by an upper-layer marker that hides it; the lower file remains intact. The upper directory alone is therefore not necessarily a ready-to-export patch.

The lower layer is shared for storage efficiency, not secrecy. **Anything in the base is readable** *(why it matters: A private writable layer cannot conceal credentials or other unapproved files already exposed by the shared baseline.)* Pin and inspect that baseline before granting the lease. Copy-on-write also does not itself isolate running tasks: the execution envelope must prevent modification of the shared base and access to another task's private layer.

On the first write, the storage implementation determines the allocation unit. **Whole-file or block copy-up** *(why it matters: A one-byte change can require a whole private file or one or more private blocks, depending on the layer.)* Subsequent writes to an already materialized file should be measured separately from its first write. Track bytes written, latency, and upper-layer quota consumption for the files the repair actually changes, including metadata and other storage overhead.

**Workspace state belongs to the lease** *(why it matters: A new command can see earlier edits and build outputs only when it is attached to the correct task's continuing workspace.)* Verify task, owner, envelope, and lease identity at every attachment; a different lease receives its own view. Scratch has a separate quota and lifetime. **Export is a separate authorization** *(why it matters: Candidate-controlled files must pass an artifact policy, while authoritative grader logic stays outside the candidate's writable view.)*

Suppose the pinned base contains a 1.2 GB fixture and the r18 edit changes one byte. With ordinary whole-file copy-up, the first modification materializes the 1.2 GB file in the private upper layer before applying the edit. Under the book's block-level assumption of 64 KiB blocks, it materializes one 64 KiB block instead; metadata, journaling, and caching can add work beyond that data allocation. Across 32 workspaces, those single-byte edits move 38.4 GB at file granularity against 2.048 MB at block granularity, a ratio of 18,750 to one, while the logical changes total only 32 bytes.

The three command boxes share the same lease-private upper layer. After edit, compile reads r18 through the merged view and writes its outputs into that lease. Test then reads those outputs and the modified fixture. A concurrent second lease starts from the same pinned base but has a different upper layer, so its read still returns the original fixture. The lease keeps these views distinct even though the command processes differ.

The book's provisioning comparison separates the base-image cost from copy-up cost. A full copy of the 2.4 GB base for 32 repair workspaces moves 76.8 GB before any agent runs. Copy-on-write provisioning charges the 40 MB each task writes, or 1.28 GB in total, a 60× reduction under the stated assumptions. File-granularity copy-up of the shared fixture then moves 38.4 GB, against 2.048 MB at 64 KiB block granularity. These are workload-specific results; they explain why neither patch bytes nor base-image size alone predicts private allocation.

![One private workspace spans three repair calls](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/r18-workspace-and-copy-up.svg)

*The lease preserves r18 and its build artifacts through edit, compile, and test. The first write to a large fixture can still dominate private allocation.*
If r18 appears in the editor but the next compile sees the original, check the attachment's lease and workspace identity before rerunning the build. Test continuity with two leases: write a recognizable change in one, read it from a later command in that lease, and confirm that the other still reads the base. Check exported artifacts separately against the allowlist and verify that the candidate cannot modify the authoritative grader.

If the first edit consumes unexpected quota or stalls, measure the first write and later writes separately and inspect the storage granularity. Choosing capacity from patch byte count could exhaust the upper layer during a large-file copy-up. Provision for the observed mutation pattern or choose a suitable block-level implementation, then validate with the actual workload. The workspace boundary governs local files; the next decision is what the command may send through a connection and which operations and payloads are authorized.

### Authorize the connection, the operation, and the payload

A worker can read proprietary source legitimately and disclose it with an outbound request even when the service credential stays in a broker. Enforce network policy outside the guest. A self-contained test can keep only isolated loopback. A task that needs remote access can use a gateway and service adapter as its sole external path. The gateway must control resolution and the actual connection, checking the address it will use and handling redirects under the same policy. This keeps a permitted name from becoming a route to a local or private service. At the application layer, authorize the repository and specific operation because a code-hosting service can offer fetches, pushes, comments, and release uploads at the same hostname. Check the payload independently. The submit_report case shows how an approved endpoint and permitted operation can still carry source code in a free-text body.

For r18, the protected resource is the repository content available inside the worker. The network namespace and host packet filter make the broker the only route out: **guest-independent enforcement** *(why it matters: A process that ignores proxy settings still cannot open a direct external connection.)* The filter must cover IPv4, IPv6, outside DNS resolvers, and local virtual bridges. An isolated loopback interface can support local tests without providing a route to the host or another tenant.

When the adapter receives a dependency request, it resolves the approved name, checks the resulting address against policy, and opens the connection to that checked address itself. **Approval bound to the connection** *(why it matters: The address checked by policy is the address used, closing a window in which DNS answers could change.)* A redirect starts another destination decision; an internal service is reachable only if its address and purpose are explicitly allowed.

The destination remains the same as the request reaches the application check, but the requested authority changes with the operation. **A host grant is not an operation grant** *(why it matters: A fetch permission does not authorize a push or release upload to the same service.)* A packet filter cannot make that distinction, and an ordinary HTTPS CONNECT tunnel cannot inspect the encrypted method or body. A host-owned adapter can expose only the operations the task needs.

Finally, the report receiver checks what is being exported. **Payload authorization** *(why it matters: Even an allowed report operation can disclose source if its fields accept arbitrary text or attachments.)* A narrow schema, size bounds, and an explicit attachment policy make the intended export inspectable; destination and operation checks alone do not establish that its contents are safe.

Assume r18 needs a private dependency at one specified revision and must report a Boolean pass flag, a test count, and an artifact identifier. The broker holds the code-host credential and accepts a fetch request only for that dependency and revision. The report adapter accepts exactly the three declared fields, with bounded values; this illustrative report has no free-text or attachment permission.

Exercise the policy with a mock code host and report receiver. First request the approved revision and verify that the returned dependency is usable. Then attempt a push to the same host: the destination passes, but the operation check refuses it. Finally, add a harmless repository sentinel as an extra report field or source excerpt; schema validation refuses the report before delivery. In the diagram, the green row reaches allow, while the two red rows identify the later checks that stop the push and source-bearing report.

![A request can pass the destination check and still be denied](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/egress-decision-points.svg)

*In the illustrative policy, the repair can fetch its dependency. A push fails the operation check, and submit_report carrying source fails the payload check.*
A successful fetch proves the intended path works; it does not prove that other paths are closed. From the worker, probe controlled external IPv4 and IPv6 destinations with direct sockets and try an unbrokered DNS query. Those attempts should fail while the adapter fetch succeeds. Also test a redirect to a controlled disallowed address and verify that the gateway refuses the next connection.

If a push or sentinel report succeeds, accepting the host as proof of authorization has left a disclosure route open. Tighten the operation grant or export schema and repeat the relevant test. Record the result with the lease and artifacts: when the task ends, the next concern is whether its state and authority have actually been retired before another task starts.

### Make a clean baseline the condition for handing off a worker

A standby worker is ready for another tenant when it has a trusted baseline and the preceding lease has lost access to all state that could cross into the new task. Deleting the workspace misses live processes, open sockets, kernel state, scheduled jobs, and secrets held outside the filesystem. Restore a golden snapshot prepared before tenant code or credentials enter it, then attach new task identity, private state, and grants. At lease end, stop the execution boundary, retire the grants, and discard mutable guest state. Check resources that outlive the guest separately, including external handles and attached devices. SWE-bench evaluations and training rollouts depend on the same clean starting point. A candidate patch must earn its result through the target behavior, with trusted tests outside its writable workspace and private scratch for intermediate files.

The pool operator builds the snapshot from a pinned base image and test harness before admitting a candidate. **Baseline contents** *(why it matters: A snapshot containing a tenant's files, live credentials, or identity would reproduce that authority or data on later restores.)* After restore, the supervisor creates a fresh lease identity, reseeds entropy, attaches the private workspace, configures network isolation, and supplies only that lease's grants. The pinned harness stays fixed while the candidate's writable patch and scratch change.

At retirement, first stop owned work and preserve only permitted outputs after writers are quiescent, or use an explicit consistent export snapshot. Discard the private writable state and execution instance, then revoke sessions and broker grants. **Reset extends beyond the directory** *(why it matters: Processes, sockets, queued work, device buffers, and external handles can outlive deletion of workspace files.)* Guest restoration alone is not evidence that those external resources were reset.

Evaluation also needs a trustworthy observer. **Protected grading inputs** *(why it matters: A candidate that can modify its tests or expected results can manufacture a passing outcome without repairing the behavior.)* Keep the pinned suite and grader outside candidate writes, give each candidate private scratch, and retain caches only when they are immutable or outside tenant control.

**Verified readiness** *(why it matters: A worker with an unresolved reset check must be withheld from standby rather than assigned to another lease.)* Checks should cover the execution and storage boundary as well as broker authority and any attached service or device with a separate lifetime.

In an illustrative test environment, run r18 with its own scratch directory and a mock broker grant. Have it write a benign sentinel in scratch, start a benign child process, and use the grant once. Record the lease identity, then end the lease, stop the execution boundary, revoke that identity's grant, and discard its mutable state.

Restore the pinned baseline for a second task and attach new scratch and identity. Check that the sentinel is absent and the old child no longer runs. Present the old grant to the mock broker and require rejection; then run the pinned tests using the new task's scratch. A clean directory plus a successful old-grant request is a failed reset, so the affected worker stays out of circulation while the external authority is retired and checked.

These observations cover different lifetimes. The missing sentinel tests private storage, the process check tests execution cleanup, and broker rejection tests authority outside the guest. None alone establishes the others. A clean directory can therefore tempt an operator to reuse a worker while delayed work or an old session can still reach a service.

For candidate isolation, repeat the sequence with one candidate planting sentinels and a second inspecting its baseline before running the same pinned suite. Separately verify that candidate writes cannot alter the harness or grading inputs. Quarantine a worker when a required check fails and investigate the state domain that survived. Once readiness is reliable, pool sizing can trade the cost of keeping clean workers available against the delay of restoring them on arrival.

![Warm admission without carrying a prior tenant forward](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/clean-worker-lifecycle.svg)

*A clean restore supplies each new lease. A failed reset check removes the affected worker from circulation. Evaluation and training use the same boundary to preserve grader integrity.*
### Size standby against bursts and active leases against memory

**Eq 3 · The sandbox pool population**
A standby reserve holds clean, unassigned workers that can admit the first arrivals in a burst. Each admission consumes one worker. Once the reserve empties, arrivals wait for a restore unless a ready worker becomes available by another path. Reserve depth sets the number admitted before the first restoration delay. Restore concurrency and duration shape the steps in the delay that follows. Average arrival rate alone can hide short bursts and restore slowdowns under shared storage load. Size the reserve by replaying arrivals against measured restores and reporting the fraction admitted from standby and the tail of arrival-to-admission wait. Budget active leases separately. In steady state their mean count is arrival rate × mean lease duration, while peak resident memory depends on simultaneous leases, private page growth, standby residency, and restore overhead.

A burst consumes ready workers in admission order. With B clean workers initially available, **positions 1 through B fit in standby** *(why it matters: Those arrivals can bind immediately without waiting for a restore.)* For later positions, suppose p restore slots are free, each restore takes d, waiting tasks take priority over rebuilding standby, and no worker returns. The first p queued tasks bind after d; the next p bind after 2d. In general, position i waits d × ceil((i − B) ÷ p) when i > B. The ceiling counts the restore batch needed to serve that position.

The **restore slots and loaded restore duration** *(why it matters: Together they determine how quickly the queue can drain after standby is depleted.)* must be treated as a pair: increasing concurrency helps only if contention does not increase restore duration enough to offset it. Real restores can compete with builds for storage bandwidth, memory bandwidth and CPU. Replay observed arrival intervals with restore times measured under representative concurrent load; record standby hits and arrival-to-admission p95 or p99, alongside host memory pressure.

Little’s law estimates mean active leases from admitted throughput and mean lease duration in a stable system. **That mean is not a peak** *(why it matters: A host sized only for the average can run out of memory when more leases overlap or their private pages grow.)* The resident budget also needs the **shared template, private lease pages, standby residency and restore overhead** *(why it matters: These terms consume capacity in different proportions as the pool fills and restores workers.)* Measure their peaks together before setting an admission limit.

For the book's deterministic burst, start with 12 arrivals, four ready workers and two restore workers. Each restore takes 15 ms under that concurrency; binding is immediate, queued tasks take priority over rebuilding standby, there are enough execution resources, and no lease returns during the burst.

Positions 1–4 consume the reserve and wait 0 ms. Positions 5–6 take the first restored pair at 15 ms; 7–8 take the second at 30 ms; 9–10 take the third at 45 ms; and 11–12 take the fourth at 60 ms. The last admission therefore waits four restore intervals, even though each individual restore takes one. Rebuilding the original four-worker reserve takes two further rounds, so the full reserve is ready again at 90 ms. Doubling restore concurrency halves the last-admission wait to 30 ms if restores do not slow under the added concurrency.

Consider steady-state residency separately. In the book's pool scenario, 2 admitted arrivals per second and a 300 s mean lease give 2 × 300 = 600 active leases by Little's law. A 15 ms snapshot restore sees 0.03 expected arrivals during one restore. One standby misses with probability about 2.96 percent, above the 0.1 percent request-level target; a reserve of two misses with probability about 0.044 percent, below it. The reserve of two holds only while restore stays below about 22.7 ms, and a tenfold slower boot raises the required reserve to four. Copy-on-write residency for that population is about 38.95 GB, against about 322 GB if every active lease held a private guest image.

The deterministic burst has a separate memory allowance at its final state: 1,000 MB shared resident pages + 768 MB active-private pages + 32 MB standby-private pages + 128 MB control state + 256 MB headroom = 2,184 MB. The private-state terms already include resident writable workspace pages. Host services, storage caches, disk and accelerator memory sit outside that pool-residency allowance.

![Wait rises in batches after standby is depleted](https://benebsworth.com/study/vol3/08-sandboxes/diagrams/standby-depletion-staircase.svg)

*The book's deterministic burst: 12 arrivals, four ready workers, two restore slots, and 15 ms per restore. The last admission waits 60 ms; rebuilding the four-worker reserve finishes at 90 ms under the stated assumptions.*
A 15 ms restore measurement is not a 15 ms bound on admission wait: an arrival behind three earlier restore rounds waits 60 ms in the burst model. Treating the per-worker time as the queue bound could lead to accepting a reserve that misses the latency objective during bursts. Check arrival-to-admission timestamps by queue position and correlate slow batches with concurrent builds, restores and memory pressure. If the tail is unacceptable, test a deeper reserve or different restore concurrency under the same workload, then verify that the resulting peak residency fits. The next decision is whether a configuration that meets those limits also preserves its isolation contract under load.

### Verify the containment contract and the cost of keeping it

Early multiprogramming raised the same problem as a repair worker on a shared host. Programs needed narrowly defined authority over valuable shared resources. Dennis and Van Horn's capabilities made that authority explicit. Popek and Goldberg formalized when sensitive instructions could be intercepted through traps in a classical virtualization model. Modern lightweight VMs carry hardware-backed separation into a setting where launch latency and density matter. The r18 repair puts those ideas together. Scoped grants limit what the worker can do, a private workspace preserves the patch, and a trusted test harness checks the proposed fix. Verify denied host access, constrained egress, and clean cross-tenant handoff through the real dispatch path. Then measure complete command and trajectory behavior under load. A warm-start timing cannot establish either containment or the tail delay after standby depletion.

Treat the repair artifact and the authority used to create it as parts of one acceptance decision. On admission, bind the task to its workspace and scoped grants. The worker edits r18, compiles and runs tests; a trusted harness retains control of the validation suite and compares the resulting patch and test artifacts with the expected task. Export only the approved artifacts through the designated path.

**Acceptance requires the repair and containment checks** *(why it matters: A correct patch alone does not establish that the worker stayed within its grants or that the next tenant is protected.)* Exercise the actual dispatch path with harmless sentinels: attempt access to a host-only file, an unapproved outbound destination and a grant after expiry. Check residual files, processes, credentials and communication state before reassignment. A successful denial supports the specific control tested; it does not prove that every permitted channel is safe from misuse.

Assume r18 passes the trusted tests and the approved patch exports. Then retire its lease and start a second lease through normal dispatch. The second worker can still use the first task’s mock broker grant. That observable success is a failed handoff, so reject the worker lifecycle even though the repair outcome passed.

Fix grant retirement and repeat both leases. Require the old grant to fail after expiry, and require the new lease to fetch its authorized inputs and run its tests under its own identity. Retain the patch and test results alongside the handoff results so the acceptance decision covers both outcomes.

A passing suite tests the candidate behavior exercised by that suite; it says nothing about tenant handoff unless the handoff is tested. Confusing the two could put a worker with residual authority back into service. Audit the broker’s grant use and the next lease’s access attempts, then quarantine affected workers until retirement and reset checks pass.

For each envelope that passes containment, measure **complete trajectories under representative load** *(why it matters: Startup alone misses per-operation mediation, reset cost and admission delays during bursts.)* Compare edit, build, test and export latency, admission tails and peak memory across repeated repairs and burst admissions. Select a configuration only when its observed cost fits the workload and its controls remain effective under those conditions.

## The physics

| Quantity | Value | Use |
| --- | --- | --- |
| Disclosure conditions | Readable data + an available output channel can produce disclosure; a read-only mount prevents writes through that mount. | Inventory both data access and output paths when reviewing a read-only task. |
| Aggregate CPU budget | Parent and descendant CPU use combined ≤ 600 CPU-seconds in the illustrative lease | Account for concurrent helpers without multiplying the task's allowance. |
| Parser-envelope setup share | 15 ms / (15 ms + 3 ms) = 83.3% of each fresh call in the book scenario; 100 calls total 1,800 ms against 315 ms when setup is amortized once | Decide whether fresh-per-call isolation is prohibitively expensive at the workload's useful-work duration. |
| Serialized incremental overhead | Total overhead = number of setups × setup time + sum of operation count × incremental time per operation; excludes overlap and queueing | Estimate where a trajectory spends added time, then compare the estimate with elapsed measurements. |
| Copy-up allocation | 32 × 1.2 GB = 38.4 GB at file granularity against 32 × 64 KiB = 2.048 MB at block granularity for one-byte edits; logical changes total 32 bytes | Choose workspace storage granularity from first-write cost and private allocation, not patch size alone. |
| Authorization accounting | A request is allowed only if destination, operation, and payload checks all pass. | Locate which independent policy decision should reject a request. |
| Reset coverage | Reuse requires disposition of guest execution and memory, private storage, network and broker authority, and external services or devices. | Check each state domain before returning a worker to standby. |
| Mean active leases | L = λ × W = 2 s⁻¹ × 300 s = 600 leases in the book pool scenario | Estimate average active residency demand; measure overlap and private-page growth separately for peak capacity. |

## Glossary

- **Admitted code**: Code a dispatcher has approved to execute after checking the proposed action.
- **Ambient authority**: Access an executing process has by virtue of its identity, inherited state, or environment.
- **Capability**: A protected grant that identifies an object and confers specified operations under stated conditions.
- **Attenuation**: Delegation that produces a child grant bounded by the parent's authority and conditions.
- **Revocation**: Withdrawal of authority, including access already held through a live handle when the contract requires it.
- **Confused deputy**: A privileged component induced to exercise its authority on behalf of a request that lacks that authority.
- **Credential broker**: A trusted service that holds a secret and performs a scoped operation for an authorized worker.
- **Isolation envelope**: An enforced execution boundary defined by exposed resources, shared components, and access and consumption limits.
- **Trusted computing base**: The components whose correct behavior is required for the isolation policy to hold.
- **Copy-up**: Materialization of an object from a shared lower layer in a writable upper layer when it changes.
- **Workspace lease**: A time-bounded binding of private workspace state to a task, owner, and execution envelope.
- **Golden snapshot**: A trusted preinitialized baseline from which clean execution environments are restored.
- **Standby reserve**: Clean, ready, unassigned workers that can admit tasks before a new restore completes.

## → Ben's world

The shared droplet is the isolation-density trade in production: four polling products deliberately share one 4 GB host behind Caddy because per-request isolation would cost more. The documented compose-project footgun is the workspace-isolation failure in miniature: tenant identity was implicit in mutable working-directory state, so the wrong path can fork a parallel stack.

This harness is also a live capability system. Sandboxed execution, permission prompts, and scope requests are attenuated grants plus upgrade negotiation. The lesson is not that sharing is wrong; it is that shared components must be explicit, grants narrow, and reset verified when a lease ends.

Git is the local copy-on-write analogy. The static export copies output for every build, while git's object store shares unchanged blocks across revisions. The same accounting explains why per-trajectory overlay workspaces are affordable when full copies are not.

- Choose an envelope for a local parser by testing whether its actual host imports fit the intended read and output policy.
- Deploy a native repair runner whose command processes share only a task-private workspace and whose test harness remains immutable to candidates.
- Use a repository-scoped credential broker for dependency fetches and verify operation and payload policy against mock services before granting live access.
- Choose file-level or block-level workspace provisioning from observed first-write latency and private allocation on representative repositories.
- Size evaluation and training rollout pools using burst admission measurements, private-page growth, and cross-lease reset tests.

## Open questions

- On the target repair workloads, which syscall and I/O patterns account for the difference in full-trajectory latency between compatible envelopes?
- How much private memory do active repair leases and concurrent restores consume at peak load on the intended hosts?
- What is the largest observed delay between revoking a grant and losing access through all handles and descendants that held it?
- What device state can persist between accelerator leases, and which partition or reset mechanisms can be verified on the deployed hardware?
- How much debugging value can a structured report preserve while remaining within the authorized data scope on representative repair failures?


---

## Key equations

**Eq 1 · The copy-on-write workspace ratio**

$$
\frac{B_{\mathrm{file}}}{B_{\mathrm{block}}} = \frac{38.4\ \mathrm{GB}}{2.048\ \mathrm{MB}} > 10{,}000\times
$$

*For 32 repair workspaces, editing one byte in a shared 1.2 GB fixture copies 38.4 GB at file granularity against 2.048 MB at 64 KiB block granularity, a ratio of 18,750 to one. The logical changes total only 32 bytes. Separately, full provisioning of the 2.4 GB base moves 76.8 GB against 1.28 GB of copy-on-write writes, a 60× reduction under the book's assumptions.*

**Eq 2 · Envelope setup amortization**

$$
\begin{aligned} T_{\mathrm{fresh}} &= 100(15\ \mathrm{ms}+3\ \mathrm{ms}) = 1800\ \mathrm{ms} \\ T_{\mathrm{lease}} &= 15\ \mathrm{ms}+100(3\ \mathrm{ms}) = 315\ \mathrm{ms} \end{aligned}
$$

*One hundred parser calls of 3 milliseconds perform 300 milliseconds of useful work. Creating the envelope before every call charges 15 milliseconds of setup 100 times and totals 1,800 milliseconds; creating it once per trajectory totals 315 milliseconds. Fresh calls are 83.3 percent setup, and holding setup to a 10 percent share requires at least 135 milliseconds of useful work per call.*

**Eq 3 · The sandbox pool population**

$$
N = \lambda \cdot W = 2\ \mathrm{s^{-1}} \times 300\ \mathrm{s} = 600\ \mathrm{sandboxes}
$$

*Little's law again, now for isolation: at two admissions per second and a 300-second mean sandbox lifetime, 600 sandboxes are concurrently active. The pool reserve question is separate: with Poisson arrivals, a warm reserve of 2 covers the cold-start miss probability at the book's target, rising to 4 when initialization slows. Warm pools trade resident memory, 2,184 megabytes in the book's sizing, against admission latency.*

## From the book

- [The Isolation Spectrum](https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html) — The book's spectrum from in-process restriction through containers to microVMs, with the syscall-tax ordering that prices each boundary. Our treatment connects the spectrum to the threat model's capability jump.
- [Defense in Depth Rings](https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html) — The book's layered control plane: no single boundary is trusted to hold. Egress control, capability attenuation, and workspace scoping as independent rings.
- [Network Egress Defense](https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html) — The book's egress architecture: the network path out of the sandbox is its own layered control problem, because exfiltration is the payoff for most prompt-injection attacks.
- [Sandbox Pool Lifecycle](https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html) — The book's pool states from warm reserve through occupation to reset. Our treatment prices the reserve with Little's law and the Poisson stockout probabilities.
- [Workspace Overlay Visibility](https://mlsysbook.ai/vol3/08_sandboxes/08_sandboxes.html) — The book's copy-on-write overlay semantics: what the agent sees, what the host sees, and what reset discards. The 10,000-to-one copy ratio is why this design exists at all.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

1. A document-analysis worker can read a confidential local report and has no network route. It may attach arbitrary files to an approved ticketing service through a supervisor tool. The task asks only for a one-paragraph summary. Which decision best limits disclosure while preserving the task?
   - A. Allow arbitrary attachments because the worker has no direct network route to the ticketing service.
   - B. Allow a bounded text summary through the ticket tool and deny arbitrary report attachments.
   - C. Allow arbitrary attachments but mount the report read-only so the worker cannot alter it.
   - D. Deny access to the report while allowing unrestricted ticket attachments through the supervisor tool.

2. A generated Python analysis runs in a separate process under the supervisor's operating-system identity. Its environment is empty and it cannot create new network connections, but it inherits an already connected database socket. Explain whether it can still use that database connection and how you would change the launch.

3. A supervisor grants a repair worker read and write access to one repository directory for ten minutes. At the end of minute five, tests must run with read-only access. The worker still holds the original grant and an open writable file handle. Which action establishes the intended transition?
   - A. Issue the read-only test grant while retaining the original writable grant and the already open file handle.
   - B. Wait until the original writable grant expires while allowing the already open file handle to remain usable.
   - C. Withdraw the original write grant and invalidate the open handle or stop its holder, then issue the read-only test grant.
   - D. Remove write permission only from the new test grant and leave the original writable grant and its already open handle with the worker.

4. A service currently runs a bytecode parser with imports for a bounded input buffer and a bounded output buffer. A new version must execute an uploaded native Linux binary that starts subprocesses and accesses a virtual block device. Explain how you would determine whether the existing envelope remains suitable and what must be reviewed for a microVM candidate.

5. A serialized repair runs 12 commands in one leased envelope. Setup takes 90 ms once, and the commands together make 30,000 mediated operations that each add 3 µs. A fresh-per-command policy would pay the same setup for every command and the same mediation total. How much modeled overhead does each policy add, and which is lower?

6. Two tasks use separate private upper layers over the same approved read-only base. Task A edits a source file and then runs a compiler in a new process. Task B must continue to see the original file, and an external evaluator must retain control of its tests. Which design should the runtime use?
   - A. Attach A's compiler to a fresh upper layer, share B's upper layer, and keep evaluator tests outside both writable views.
   - B. Attach A's compiler to A's verified lease, let B read A's upper layer, and keep evaluator tests outside both writable views.
   - C. Attach A's compiler to A's verified lease, keep B's upper layer separate, and place evaluator tests in A's writable view.
   - D. Attach A's compiler to A's verified lease, keep B's upper layer separate, and keep evaluator tests outside candidate writes.

7. A sandbox may fetch a package from a public registry through a gateway. The gateway checks the registry hostname, then follows redirects without checking their destinations. A package URL redirects to an internal metadata service. Explain the failure and the gateway change needed to prevent it.

8. A pooled worker has been restored from a pinned clean snapshot. Its previous workspace is gone, but a check shows that the previous lease's broker token still works. What should the pool operator do before assigning another task?
   - A. Keep the worker out of standby, revoke the previous lease's broker token, and verify that it is rejected.
   - B. Assign the worker because restoring the pinned snapshot removed the previous workspace and tenant-visible files.
   - C. Assign the worker after giving the next task a different scratch directory and a fresh lease identity.
   - D. Keep the worker in standby while waiting for the previous broker token to expire on its own.

9. A pool receives ten tasks simultaneously. It has four clean standby workers and two free restore slots. Each restore takes 40 ms, queued tasks bind immediately when a restore completes, and no worker returns. An operator claims every task waits at most 40 ms because that is the restore time. Explain whether the claim holds and how to test it.

10. A repair worker passes its tests and exports the correct patch. In a subsequent lease, a harmless request using the expired first lease’s broker grant still succeeds. What should the operator do?
    - A. Accept the worker lifecycle and monitor future patch test failures for evidence of escape.
    - B. Reject the worker lifecycle and repair grant retirement before reassignment.
    - C. Accept the worker lifecycle and increase the standby reserve depth before more tasks arrive.
    - D. Reject the exported patch and rerun its tests with a longer timeout and clean scratch space.

## Answer key

1. B. The ticket tool is an output channel even without a worker network route. A read-only mount still permits the worker to read and attach the report, so it does not prevent disclosure. Denying the report would also prevent the requested analysis.

2. Yes. Separate virtual memory and an empty environment do not close an inherited file descriptor; the worker can use the connected socket with the authority that connection already holds. Close unrelated descriptors before execution, launch under a restricted identity, and pass only the input and output handles the analysis requires. Verify from the worker that the database socket is unavailable.

3. C. Issuing a narrower grant does not restrict the retained parent or an already-open handle. The strongest competing choice removes write permission from the new grant, but leaves both existing paths to write available.

4. First test whether the existing runtime supports the native Linux ABI, subprocess behavior and required device interface; narrow parser imports alone do not establish that compatibility. If it cannot support them, exclude it for this workload. For a microVM candidate, run representative binaries and subprocesses against the configured virtual block device, and review the monitor, virtualization boundary and exposed device implementation as trusted host-facing components. Apply CPU, memory, process, storage, runtime and output limits, then compare performance only among candidates that satisfy both compatibility and boundary requirements.

5. Mediation adds 30,000 × 3 µs = 90 ms. The lease adds 90 ms setup + 90 ms mediation = 180 ms. Fresh envelopes add 12 × 90 ms setup + 90 ms mediation = 1,170 ms. The lease has 990 ms less modeled overhead, excluding queueing and overlap.

6. D. A new process does not require a fresh workspace: doing so would lose A's edit. A separate upper layer preserves B's original view, and keeping evaluator tests outside candidate-writable storage prevents the candidate from changing the acceptance logic.

7. The initial hostname check authorizes only the first destination. Following the redirect without another check lets that public URL cause a connection to the internal service. The gateway should resolve and evaluate the redirect target under the address policy, then connect to the checked address itself; the internal address should be denied unless explicitly authorized.

8. A. A different scratch directory protects the next task's files but does not retire the previous lease's external authority. The token must be revoked and its rejection verified before reuse.

9. The claim fails. The first four tasks bind immediately. The remaining six need three batches of two restores, so the final pair binds after 3 × 40 ms = 120 ms. Record arrival and admission timestamps by queue position during a controlled burst; the waits should rise in batches if the stated assumptions hold.

10. B. The successful request shows that authority survived its intended lifetime. Rerunning patch tests could reveal a repair defect, but it would not retire the grant or verify the cross-lease boundary.

## Audio overview

[Listen to the Marcus & Iris read-along (~9 min)](https://benebsworth.com/study-audio/vol3/08-sandboxes.m4a) — a generated podcast walking this packet's argument.
