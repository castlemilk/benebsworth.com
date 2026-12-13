# Micropod benchmark summary

Updated 13 December 2026 · Gamma, Apple M5 Max · [Full article](https://benebsworth.com/blog/micropod-ci-on-apple-silicon/)

## Micropod vs Docker Desktop vs OrbStack

On 2 December I ran the same workloads on an M5 Max, giving each engine eight virtual CPUs and 16 GiB of memory. The Docker-in-Docker job started a nested Docker 28 daemon, loaded Alpine and ran it to completion. Micropod finished before Docker Desktop in 13 of 19 rounds.

| Median time | Micropod v0.14.3 | Docker Desktop v4.101.0 | OrbStack v2.2.5 |
| --- | ---: | ---: | ---: |
| Docker-in-Docker | 1.40 s | 1.58 s | 1.44 s |
| First pod in a CI job | 25.16 s | 25.42 s | 27.75 s |
| Load 212 MiB onto three nodes | 3.96 s | 4.30 s | 3.77 s |
| Deploy 30 replicas | 1.57 s | 1.29 s | 1.90 s |

The Kubernetes medians cover 11 interleaved rounds. Docker Desktop deployed 30 replicas fastest. OrbStack loaded the image fastest. The [recorded Micropod build](https://github.com/castlemilk/micropod/blob/7f9c1d6025d3cc8f5506980732b56e84c4334c89/docs/benchmarks/2026-12-02/kind-engines.json) matches the [v0.14.3 tag](https://github.com/castlemilk/micropod/tree/v0.14.3). [Compare all four workloads](https://benebsworth.com/projects/micropod/#engine-comparison).

## 12 December · Docker Engine API

On the shared CI worker with 16 vCPUs and 47 GiB, Micropod v0.23.3 took a median 131.35 ms to create an Alpine container, start it, execute a command, read logs, stop it gracefully and remove it. A separate batch of ten concurrent lifecycles with immediate shutdown finished in 635.5 ms with zero errors.

The [Micropod v0.23.4 release notes](https://github.com/castlemilk/micropod/releases/tag/v0.23.4) put that batch alongside Docker Desktop’s 2.62 seconds. The [raw measurements](https://github.com/castlemilk/micropod/blob/v0.23.4/docs/benchmarks/2026-12-12/wave1-wave2-docker-lifecycle-and-engine.json) identify the tested engine as v0.23.3. The release summary draws on several shutdown settings, which explains the range of start times.

| Operation | Micropod v0.23.3 | Docker Desktop reference |
| --- | ---: | ---: |
| Create a container | 2.02 ms | 45.20 ms |
| Start a container, range of medians | 28.15–53.59 ms | 69.60 ms |
| Start a command | 4.57 ms | 19.60 ms |
| Ten concurrent lifecycles, wall time | 635.50 ms | 2,620.00 ms |
| List containers | 0.40 ms | 35.20 ms |
| Read container metadata | 0.45 ms | 1.80 ms |
| Full disk report, warm | 139.94 ms | 9,003.10 ms |
| Full lifecycle with a two-second shutdown wait | 2,266.56 ms | 2,252.00 ms |

The [12 December report](https://github.com/castlemilk/micropod/blob/7f9c1d6025d3cc8f5506980732b56e84c4334c89/docs/benchmarks/2026-12-12/wave1-wave2-docker-lifecycle-and-engine.json) pairs Micropod on a live 16-vCPU, 47 GiB worker with September Docker Desktop measurements from another Mac. It doesn’t identify the Desktop version or include OrbStack for these calls. The lifecycle row uses `sleep` with the same two-second timeout on both engines. Waiting for shutdown accounts for most of the time.

## 26 November · Service readiness and checkout timings

Micropod’s native Linux CI worker uses Apple’s Hypervisor.framework. Recent work improved VM startup, cache reuse on Mac-mounted checkouts and Docker networking across container restarts. On the integrated engine, stock Docker containers running as two different users shared exact Go cache bytes. Stock Buildx loaded an image, reused a cached step and exported the expected contents. [Integrated engine verification](https://github.com/castlemilk/micropod/blob/7b73d35b25470bf3e611fd828103e813bbcce787/docs/benchmarks/2026-11-26/native-engine-landing-verification.json)

Docker Desktop did not run the November eight-service test. The original article covers that experiment and links to the measurements. In a separate five-restore test, a warm worker answered Docker’s ping in 10.68 ms and completed its first Alpine container in 126.1 ms. Both clocks started at VM process launch. [Paired CI measurements](https://github.com/castlemilk/micropod/blob/7b73d35b25470bf3e611fd828103e813bbcce787/docs/benchmarks/2026-11-26/workspace-reply-wait-and-native-network.md) · [Snapshot results](https://github.com/castlemilk/micropod/blob/7b73d35b25470bf3e611fd828103e813bbcce787/docs/benchmarks/2026-11-25/phase-b5-results.md)

On a quiet host, Interactive QoS lowered fresh-request p95 from 10.187 to 6.356 ms. Standard QoS carried more bulk traffic, 7,934 versus 6,294 MiB/s. At Interactive priority, two relay workers delivered 6,505 MiB/s and four delivered 5,845 MiB/s. [Controlled relay study](https://github.com/castlemilk/micropod/blob/7b73d35b25470bf3e611fd828103e813bbcce787/docs/benchmarks/2026-11-24/gamma-qos-and-workers/results.md)

The pinned Docker API 1.47 comparison matched 16 of 27 groups. The fixed suite and supplemental probes exercised 49 of 107 operations, some partially. Release qualification still includes a sustained mixed-CI soak and a clean Developer ID installation. [Compatibility and release plan](https://github.com/castlemilk/micropod/blob/7b73d35b25470bf3e611fd828103e813bbcce787/docs/research/2026-11-25-phase-b4-plan.md)
