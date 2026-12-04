---
title: "System Paradigms — ML Systems study packet"
source: "Machine Learning Systems, Vijay Janapa Reddi (Harvard CS249r), CC-BY-NC-SA 4.0"
book_url: "https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html"
canonical_url: "https://benebsworth.com/study/vol1/02-system-paradigms/"
---

# System Paradigms: Study Packet

A drone needs a collision decision in 100 milliseconds. The frame is 24 megabytes, the uplink 20 megabits a second, the datacenter 2,000 km away. What do you move — the data or the model?

*Working through Machine Learning Systems (Reddi, Harvard CS249r, mlsysbook.ai, CC-BY-NC-SA 4.0).
Chapter 2 of Volume I: the four deployment tiers, the physical walls that set them, and the screens for choosing one.*

## Thesis

Where a model runs is not a preference, it is a physics result. Every machine offers
a **silicon contract** *(why it matters: Three iron-law terms (bandwidth, peak compute, fixed overhead) plus two preconditions (memory capacity, energy budget) that decide whether the workload can run at all. Chapter 1's terms, priced per tier.)*:
a memory bandwidth, a peak compute rate, and a fixed overhead entering the iron
law's three terms, plus a memory capacity and an energy budget that act as
feasibility preconditions. Three physical walls set the envelope of each tier: the
light barrier (distance puts a floor under any remote path), the power wall
(dynamic power is roughly cubic in frequency), and the memory wall (compute
outgrows bandwidth ~1.33× a year). Cloud, edge, mobile, and TinyML are not four
kinds of deployment but four constraint regimes spanning ~9 orders of magnitude
in power and memory. The chapter's method: classify the workload by which wall it
hits first (four archetypes), screen candidate tiers against privacy, latency,
resource, and cost in that order, and when no tier survives, partition the
pipeline across tiers.

## Guided notes

### Four regimes, nine orders of magnitude

- Tiers as operating envelopes: cloud ~3 MW facility power, edge ~200 W site
  hardware, mobile ~5 W (2-5 W TDP) handsets, TinyML ~1 mW microcontrollers.
  Memory runs TB down to KB in step. A wake-word model on a smartwatch and a
  DLRM recommender differ by nine orders of magnitude and are the same kind of
  system only in that both obey the iron law.
- The silicon contract has two parts: three terms that go into the time
  equation, and two preconditions (capacity, energy) checked before the
  equation is even evaluated. **A workload can be infeasible before it can be
  slow** *(why it matters: Feasibility precedes speed. Capacity-bound (doesn't fit) and power-bound (can't afford to run it) workloads fail the screen, not the benchmark. This is why the archetype table has four rows, not two.)*.
- The single-node stack layers a host as: application target, framework
  translation, OS/driver/runtime, hardware. The hardware layer is where the
  contract terms are set; everything above negotiates with them.

> [Book figure] [The distributed intelligence spectrum](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Five-position continuum spanning nine orders of magnitude of power, with the TinyML, edge, and cloud spans marked. Our tier-ladder.svg redraws the same tiers as a constraint ladder (power x memory).
![Four regimes, nine orders of magnitude](https://benebsworth.com/study/vol1/02-system-paradigms/diagrams/tier-ladder.svg)

*Power on the horizontal log axis, on-site memory rising vertically. Each tier is the operating regime left over after one wall binds hardest: capacity and energy for TinyML, the power wall for mobile, the light barrier for edge's purpose, the memory wall for cloud.*
### The three walls

- **Light barrier**: remote latency has a propagation floor. California
  to Virginia is a ~40 ms round trip before routing, queuing, or compute.
  A 10 ms safety budget physically cannot use remote cloud: no amount of remote
  silicon buys back propagation time.

**Eq 1 · Light barrier: minimum round-trip latency**
$$
T_{\mathrm{RTT}} \ge \frac{2\,D}{c_{\mathrm{fiber}}} \approx \frac{2\,D}{200{,}000\ \mathrm{km/s}}
$$
- **Power wall**: dynamic power is cubic in frequency once voltage scaling is
  counted. Doubling the clock can cost ~8× the power, and every watt is
  heat the chassis must shed. Dennard scaling ended ~2005: transistors grew
  ~190× since, top clocks stayed near ~4.7 GHz, single-thread performance rose
  ~5× (against ~21× the decade before). The slack went to cores and
  specialized units, which is why phones throttle at 2-5 W instead of racing.

**Eq 2 · Power wall: dynamic power is cubic in frequency**
$$
P \propto C\,V^{2}\,f \quad\xrightarrow{\ V\propto f\ }\quad P \propto f^{3}
$$
- **Memory wall**: compute outgrows bandwidth every year.
  Compounded over a decade the gap opens ~16×. Movement dominates both time and
  energy budgets: an off-chip DRAM byte already costs orders of magnitude more
  than the arithmetic it feeds.

**Eq 3 · Memory wall: compute outgrows bandwidth**
$$
\rho_{\mathrm{wall}} = \frac{g_{\mathrm{compute}}}{g_{\mathrm{mem}}} \approx \frac{1.6}{1.2} \approx 1.33\ \text{per year}
$$

> **observation: The walls are why tiers exist**
> Cloud, edge, mobile, TinyML are not product categories. Each is the operating
> regime left over after one wall binds hardest: light barrier for edge's whole
> purpose, power wall for mobile, memory wall (as capacity) for TinyML.

> [Book figure] [Fifty years of microprocessor trends](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Transistors keep rising past ~2005 while frequency and typical power plateau and cores take over: the end of Dennard scaling in one scatter (data: rupp2022microprocessor).

**The memory wall compounds**

| Year | Compute (~1.6x/yr) | Memory bandwidth (~1.2x/yr) |
|---|---|---|
| 2015-01-01 | 1 | 1 |
| 2016-01-01 | 1.6 | 1.2 |
| 2017-01-01 | 2.56 | 1.44 |
| 2018-01-01 | 4.1 | 1.73 |
| 2019-01-01 | 6.55 | 2.07 |
| 2020-01-01 | 10.49 | 2.49 |
| 2021-01-01 | 16.78 | 2.99 |
| 2022-01-01 | 26.84 | 3.58 |
| 2023-01-01 | 42.95 | 4.3 |
| 2024-01-01 | 68.72 | 5.16 |
| 2025-01-01 | 109.95 | 6.19 |

*Illustrative annual growth factors sustained over a decade: compute ~1.6x per year, memory bandwidth ~1.2x per year. The widening vertical gap is why data movement keeps claiming a larger share of execution time.*

> [Book figure] [Memory-wall divergence](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Compute growth pulling away from memory-bandwidth growth; the same ~1.33x ratio our memory-wall chart compounds over a decade.
### Workload archetypes: regimes, not model families

- Classify by the first wall hit: **compute-bound** (ResNet-50 training,
  ~8 GFLOP/image), **bandwidth-bound** (batch-1 LLM decode: all weights streamed
  per token, little reuse), **capacity-bound** (DLRM embedding tables past local
  memory), **power-bound** (keyword spotting on ~1 mW).
- Two archetypes are iron-law terms; two are preconditions. That is the clean
  structure: bandwidth and compute set *time*, capacity and energy set
  *feasibility*.
- The archetype is a regime, not a property of the model. ResNet-50 is
  compute-bound at batch 256 (weights reused across samples, arithmetic
  intensity above the ridge point) and bandwidth-bound at batch 1 (same weights
  streamed for one image). **Change the batch, the precision, or the hardware,
  and the model changes archetype** *(why it matters: This is why 'my model is memory-bound' is shorthand. Bound to what, at what batch, on what hardware balance? The question has a quantitative answer: arithmetic intensity vs the platform's R_peak/BW ridge point.)*.
- Two forms of the iron law do different work. The additive form prices one
  request's serialized path; the max form prices the interval between
  completions of an overlapped stream. Speeding a non-limiting stage buys
  nothing for the stream, though it still shortens one request's latency.
  Know which metric you are serving before you optimize.

**Eq 4 · Iron law, additive form: one request end to end**
$$
T = \frac{D_{\mathrm{vol}}}{BW} + \frac{O}{R_{\mathrm{peak}}\,\eta_{\mathrm{hw}}} + L_{\mathrm{lat}}
$$

**Eq 5 · Bottleneck principle: overlapped stream bound**
$$
T_{\mathrm{stream}} \ge \max\!\left(T_{\mathrm{mem}},\ T_{\mathrm{comp}},\ T_{\mathrm{IO}}\right) + L_{\mathrm{lat}}
$$

> **method: Two-step hardware screen**
> Coarse test: any operation whose latency exceeds the deadline cannot sit on
> the critical path at all (a 200 ms WAN call inside a 100 ms budget fails by
> construction). Fine test: compare the workload's arithmetic intensity to the
> platform's ridge point to name the binding term. Roofline
> formalism arrives in ch11; the comparison works now.

**Eq 6 · System balance: the ridge point**
$$
I^{*} = \frac{R_{\mathrm{peak}}}{BW}
$$

![Archetypes: two time terms, two preconditions](https://benebsworth.com/study/vol1/02-system-paradigms/diagrams/archetype-map.svg)

*Compute- and bandwidth-bound are iron-law terms that set how fast a workload runs. Capacity- and power-bound are feasibility preconditions that decide whether it runs at all. The archetype is a regime, not a model property.*
### The tiers themselves

- **Cloud**: elastic compute and capacity for the price of WAN latency, egress,
  and a recurring bill. Data gravity pulls compute to the data: shipping a
  dataset grows with volume, shipping the program does not.
- **Edge**: deletes the WAN round trip and keeps data on premises, but the box
  is fixed capacity (5-50 W modules, ~1-8 GB, LPDDR not HBM) and ops are
  hands-on: a failed firmware push across a thousand stores has no aisle to
  walk down.
- **Mobile**: two distinct energy limits people conflate. The battery budget
  (15 Wh: ~15 h at 1 W, ~3 h at 5 W) is fixable by duty cycling or a lighter
  model. The thermal ceiling (~2.5-5 W sustained) throttles regardless of
  charge. Quantization shrinks footprint ~4× but leakage and switching energy
  do not scale with it.
- **TinyML**: not scaled-down mobile. ESP32-class parts carry ~512 KB SRAM and
  MBs of flash at ~\$5 and ~1 mW average. RAM is ~10,000× smaller than a phone's.
  Below ~64 KB of working memory the answer is algorithmic redesign, not
  another quantization pass.
- The doorbell scorecard shows the discipline: screen storage first (weights
  fit flash?), then latency (iron-law estimate meets the SLA?), then SRAM for
  activations. Feasibility before speed, in order.

### The data locality invariant

- If even the idealized lower bound misses the deadline, the remote path is
  rejected outright; transmission and propagation cannot be bought down with
  faster remote compute.

**Eq 7 · Data locality invariant: remote-path lower bound**
$$
T_{\mathrm{remote}} \ge \frac{D_{\mathrm{vol}}}{BW_{\mathrm{net}}} + L_{\mathrm{net}} + \frac{O}{R_{\mathrm{rem}}\,\eta_{\mathrm{rem}}}
$$
- Worked anchor: a 4K drone frame is 24.9 MB (199 Mbit). Over a 100 Mbps uplink
  that is ~2,000 ms of transmission alone, plus ~110 ms of network and compute:
  ~2.1 s against a 16.7 ms frame deadline. Off by two orders of magnitude.
- **5G does not repeal this** *(why it matters: 5G raises BW_net but does nothing for L_net propagation and protocol floor. A tight deadline kills the remote path either way; a loose one never needed it. The bandwidth arms race and the latency wall are different variables.)*.
- What every local tier gains by deleting the WAN terms: closed-loop latency
  you can actually bound, uplink traffic drops to event telemetry, a smaller
  transmission attack surface, and function through wide-area outages. Local is
  not automatically private; it just removes one exposure path.


**Remote-path lower bound vs the deadline**

| Path | Transmission (D_vol / BW_net) | Network RTT + protocol (L_net) | Compute (O / R·eta) |
|---|---|---|---|
| Remote path (cloud offload) | 1992 | 60 | 50 |
| Local path (edge inference) | 0 | 0 | 16 |

*A 4K drone frame (199 Mbit) over a 100 Mbps uplink: transmission alone is ~2,000 ms against a 16.7 ms frame budget. The bar barely shows the local path because the remote bound is ~125x larger.*

### Screen, then cost

- Check zero is not a tier check: does this need ML at all? A 50-line heuristic
  at 90% accuracy maintained an hour a month, versus an ML system at 95% that
  drags ~2,000 lines of supporting infrastructure and ~40 maintenance
  hours/month: the **complexity tax** *(why it matters: The whole lifecycle premium of a learned system over a deterministic baseline: infra code, drift monitoring, retraining, GPU dependencies. ML must repay it, not just win on accuracy.)* is ~40× for five
  points. ML must repay it, not just beat the baseline's score.
- Then four filters in order of how fast they kill a candidate: privacy
  (legal prohibition beats measurement), latency (the locality lower bound),
  resource (capacity, sustained compute, energy), cost (matched lifecycle
  budgets only; hourly rates hide most of TCO). Survivors move on; an empty set
  means redesign or partition, and a bound-pass still needs complete-path
  measurement.
- Emergency braking makes it concrete: 100 km/h × 100 ms = 2.8 m of travel.
  Remote delay of 50-150 ms eats half to all of the budget before detection
  runs. Local detection at 10 GFLOP/frame × 30 fps needs 300 GFLOP/s sustained:
  an edge-box number, not a cloud one.

> **caution: Accuracy-first selection is the named failure**
> Picking a tier on model accuracy and treating hardware as a downstream detail
> is the chapter's recurrent fallacy. The 99%-accurate model that pages on
> mobile RAM or throttles in seconds was never viable; it just hadn't met the
> preconditions yet.

> [Book figure] [The screen-then-cost chain](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Privacy, latency, resource, cost in that order, each check excluding candidates before the next runs. Our screen-funnel.svg draws the same filters as a funnel with the cost of checking on the right.
![Screen, then cost](https://benebsworth.com/study/vol1/02-system-paradigms/diagrams/screen-funnel.svg)

*Four filters ordered by cost of rejection: privacy (a law answers it), latency (one inequality), resource (device specs), then cost (TCO compares only survivors). An empty set means redesign or partition across tiers.*
> [Book figure] [Smart doorbell feasibility scorecard](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Demand/supply per constraint for the responsive chime: latency demand is 202% of supply (fails), flash only 11.9% (passes). The two-level screen as a bar plot.
### Hybrid: partition the pipeline

- When no tier survives intact, put each stage where its limiting term is
  cheapest. Three patterns: **train-serve split** (training keeps ~16 B/param
  of state vs 2 B for FP16 weights: 8× memory asymmetry makes cloud-train,
  local-serve the default), **hierarchical processing** (local filter first,
  escalate low-confidence inputs: a confidence cascade), **progressive
  deployment** (one architecture, tier-specific variants).
- The price is synchronized state: feature definitions, model versions,
  preprocessing must match across tiers or you reintroduce training-serving
  skew at the boundary.
- The voice-assistant wall prices the cascade: cloud wake-word detection for
  1B devices means ~32 TB/s of streamed audio and ~\$500M/yr for a free feature.
  Local detection cuts uploads ~860×; the residual post-wake load (20
  queries/device/day at ~200 ms GPU time) still wants ~20-60 datacenters at
  peak. Hybrid is not a compromise, it is the only shape that works at that
  scale.

### Fallacies worth quoting

- One paradigm solves all problems: sub-10 ms robotics cannot use a WAN path;
  a billion parameters cannot fit in 512 KB.
- Closer is always faster: thermally throttled edge compute can lose to a
  distant accelerator. Separate end-to-end from model-execution latency.
- Model optimization beats power limits: INT8 is ~4× the footprint, not ~4×
  the battery life. Static leakage does not quantize.
- TinyML is scaled-down mobile ML: the memory and energy discontinuities
  (10^5-10^6 B SRAM, ~1 mW) force different runtimes, not smaller versions.
- Minimum compute minimizes cost: TCO includes power, cooling, egress, ops
  labor, and idle capacity; the cheapest box per inference can be the most
  expensive per year.

## The physics

| Quantity | Value | Use |
|---|---|---|
| Fiber propagation floor | $2D/200{,}000$ km/s (~5 ms/1,000 km RTT) | latency check before remote is considered |
| Cross-country RTT | ~40 ms CA-VA | a 10 ms budget cannot be met remotely |
| Dynamic power | $P \propto f^3$ under $V\propto f$ | why mobile throttles; why clocks froze ~2005 |
| Mobile TDP | 2-5 W sustained | the ceiling a model lives under |
| Memory wall ratio | $1.6/1.2 \approx 1.33$/yr, ~16×/decade | movement keeps gaining share of time |
| Drone frame offload | 199 Mbit @ 100 Mbps ≈ 2,000 ms | locality rejects cloud by ~125× |
| Braking distance | 2.8 m at 100 km/h × 100 ms | latency is a physical quantity |
| Train/serve state | ~16 B vs 2 B per param | why train-serve split amortizes |
| Voice fleet (cloud WW) | ~32 TB/s, ~\$500M/yr | hierarchical cascade is mandatory |
| Post-wake cloud load | ~M GPU-hrs/day, ~20-60 DCs | hybrid still needs the cloud |

## Glossary

- **Silicon contract**: the BW, $R_{\mathrm{peak}}$, and $L_{\mathrm{lat}}$ a
  machine offers, plus capacity and energy preconditions.
- **Light barrier**: the $2D/c$ propagation floor under any remote path.
- **Power wall**: thermal ceiling on sustained compute; $P\propto f^3$ is its
  engine.
- **Memory wall**: compute outpacing memory bandwidth, ~1.33×/yr.
- **Workload archetype**: a workload classified by its first binding wall:
  compute, bandwidth, capacity, power.
- **Arithmetic intensity**: FLOPs moved per byte; the workload side of the
  ridge point.
- **System balance / ridge point**: $R_{\mathrm{peak}}/BW$; the platform side.
- **Data locality invariant**: reject remote when its idealized lower bound
  misses the deadline; transmission can't be bought down.
- **Data gravity**: datasets pull computation toward them as volume grows.
- **Complexity tax**: the lifecycle premium of ML over a deterministic
  baseline.
- **TCO**: capex plus recurring opex (power, cooling, egress, labor) over the
  system's life.
- **Confidence cascade**: hierarchical serving that escalates only
  low-confidence inputs.
- **Throttling**: hardware reducing its own rate to shed heat.
- **Dennard scaling**: the ended era when shrinking transistors kept power
  density flat and clocks could rise freely.

## → Ben's world

- **The laptop is the bandwidth-bound tier.** `qwen3.8:27b-mlx` at batch 1 on
  the Mac is the textbook archetype: ~27B weights streamed per token, decode
  speed set by memory bandwidth, not compute. The think/no-think toggle is a
  compute-budget lever on a bandwidth-bound workload; the 200W+ GPU box vs the
  ~30W laptop is exactly the silicon-contract comparison the chapter draws.
- **The benchmark harness is a confidence cascade in waiting.** A cheap local
  model as first-pass filter with escalation to frontier models on hard/low-
  confidence cases is the hierarchical pattern: same routed-accuracy trade-off
  the book prices.
- **The droplet is the edge tier.** Fixed capacity, no aisle to walk down,
  intermittent ops; the voice-assistant-wall arithmetic is why it stays a
  preprocessing/filtering node rather than a serving tier for anything
  latency-critical to Sydney users.
- **doc-analyser / greenveil**: the privacy screen fires before latency is
  measured; that is the book's ordering (legal prohibition beats numbers).
  On-device prefiltering is how it keeps raw documents off the wire.

> **connection: Same structure in two places**
> The harness's think/no-think budget knob and the book's archetype regimes are
> the same move: you are reclassifying the workload by which term binds, then
> pricing it. The book just gives it a name and a formula.

## Open questions

1. Where does Apple's unified memory sit in this taxonomy: one shared pool
   erases the CPU/GPU copy stage ($T_{\mathrm{IO}}$), so does the max-form
   bound collapse to two terms on Apple silicon, or does coherence traffic
   just re-enter through bandwidth?
2. The locality invariant omits remote queueing and serialization. At what
   payload size does the omitted stuff dominate the *bound* rather than the
   bound being tight?
3. Confidence cascades trade median latency for routed accuracy. Is there a
   clean formula for the escalation threshold, or is it purely empirical?
4. TinyML training-adjacent work (on-device fine-tuning, federated updates)
   breaks the inference-only assumption the chapter leans on. Which
   precondition moves first: SRAM or energy?


---

## Key equations

**Eq 1 · Light barrier: minimum round-trip latency**

$$
T_{\mathrm{RTT}} \ge \frac{2\,D}{c_{\mathrm{fiber}}} \approx \frac{2\,D}{200{,}000\ \mathrm{km/s}}
$$

*The propagation floor under any remote path, before routing, queuing, or compute. At ~5 ms per 1,000 km round trip, a 10 ms budget dies on distance alone.*

**Eq 2 · Power wall: dynamic power is cubic in frequency**

$$
P \propto C\,V^{2}\,f \quad\xrightarrow{\ V\propto f\ }\quad P \propto f^{3}
$$

*Raising the clock also raises the voltage needed to switch reliably. Both effects multiply, so doubling f can cost ~8x the power: why clocks froze ~2005 and phones throttle.*

**Eq 3 · Memory wall: compute outgrows bandwidth**

$$
\rho_{\mathrm{wall}} = \frac{g_{\mathrm{compute}}}{g_{\mathrm{mem}}} \approx \frac{1.6}{1.2} \approx 1.33\ \text{per year}
$$

*Annual growth factors, not speeds. A ratio above 1 compounds: over a decade the compute-to-bandwidth gap opens ~16x, so movement takes a rising share of time and energy.*

**Eq 4 · Iron law, additive form: one request end to end**

$$
T = \frac{D_{\mathrm{vol}}}{BW} + \frac{O}{R_{\mathrm{peak}}\,\eta_{\mathrm{hw}}} + L_{\mathrm{lat}}
$$

*Use this when memory, compute, and overhead all sit on one dependent path: they add. This is what a single request's latency pays.*

**Eq 5 · Bottleneck principle: overlapped stream bound**

$$
T_{\mathrm{stream}} \ge \max\!\left(T_{\mathrm{mem}},\ T_{\mathrm{comp}},\ T_{\mathrm{IO}}\right) + L_{\mathrm{lat}}
$$

*For an ideally overlapped stream, the interval between completions is set by the single slowest stage. Speeding any other stage buys nothing for throughput.*

**Eq 6 · System balance: the ridge point**

$$
I^{*} = \frac{R_{\mathrm{peak}}}{BW}
$$

*The platform's balance point in FLOPs per byte. A workload whose arithmetic intensity sits above I* is compute-bound; below it, bandwidth-bound. Same model, different batch, different side.*

**Eq 7 · Data locality invariant: remote-path lower bound**

$$
T_{\mathrm{remote}} \ge \frac{D_{\mathrm{vol}}}{BW_{\mathrm{net}}} + L_{\mathrm{net}} + \frac{O}{R_{\mathrm{rem}}\,\eta_{\mathrm{rem}}}
$$

*An idealized bound that omits remote queueing, serialization, and memory movement. If even this misses the deadline, the remote path is rejected; surviving it only earns a complete-path measurement.*

## From the book

- [The distributed intelligence spectrum](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Five-position continuum spanning nine orders of magnitude of power, with the TinyML, edge, and cloud spans marked. Our tier-ladder.svg redraws the same tiers as a constraint ladder (power x memory).
- [Fifty years of microprocessor trends](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Transistors keep rising past ~2005 while frequency and typical power plateau and cores take over: the end of Dennard scaling in one scatter (data: rupp2022microprocessor).
- [Memory-wall divergence](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Compute growth pulling away from memory-bandwidth growth; the same ~1.33x ratio our memory-wall chart compounds over a decade.
- [The screen-then-cost chain](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Privacy, latency, resource, cost in that order, each check excluding candidates before the next runs. Our screen-funnel.svg draws the same filters as a funnel with the cost of checking on the right.
- [Smart doorbell feasibility scorecard](https://mlsysbook.ai/vol1/02_system_paradigms/02_system_paradigms.html) — Demand/supply per constraint for the responsive chime: latency demand is 202% of supply (fails), flash only 11.9% (passes). The two-level screen as a bar plot.

*Reference figures from Machine Learning Systems (Vijay Janapa Reddi). Images are not republished here; consult the source book alongside the original sketches.*

## Self-test

Six book questions, three Feynman prompts, one numeric. Answer before reading
the key at the bottom.

## Section A: book questions

**Q1.** A safety-critical braking system has a 10 ms end-to-end budget and a
cloud data center 1,500 km away. Light in fiber moves at ~200,000 km/s. Why is
cloud offload physically impossible?

- a) Cloud queue latency always adds ≥25 ms regardless of load
- b) The fiber round trip fits in 5 ms, but weight serialization takes 15 ms
- c) Minimum propagation alone is 15 ms: the whole budget and more, before compute
- d) Wireless protocols require a ≥50 ms handshake first

**Q2.** Which pairing matches workload archetype, dominant bottleneck, and
lighthouse?

- a) Compute-bound → irregular table lookups and cache misses → DLRM
- b) Bandwidth-bound → dense weight streaming in autoregressive decode → GPT-2/Llama
- c) Capacity-bound → dense FLOP throughput at high arithmetic intensity → ResNet-50
- d) Power-bound → petabyte distributed training → KWS

**Q3.** Under dynamic CMOS scaling with $V \propto f$, doubling clock frequency
raises dynamic power by a factor of 8. True or false?

**Q4.** When does the additive iron law apply versus the bottleneck max form?

- a) Additive for one request's serialized latency; max for the steady-state
  completion interval of an overlapped stream
- b) Additive for cloud, max for TinyML
- c) Additive above batch 128, max at batch 1
- d) Additive in training, max in quantization

**Q5.** A drone at 60 fps (16.7 ms frame budget) captures uncompressed 4K
frames (~24.9 MB) over a 100 Mbps uplink. Remote round trip plus inference is
110 ms. Applying the data locality invariant, cloud offload is:

- a) Feasible: the cloud GPU infers in under 10 ms
- b) Feasible with 5G network slicing enabled
- c) Infeasible: drones can't speak cloud telemetry protocols
- d) Infeasible: transmission alone is ~2,000 ms, so even the lower bound
  (~2,100 ms) misses the deadline by two orders of magnitude

**Q6.** How does the memory wall manifest given historical growth rates?

- a) Bandwidth doubles every 18 months while compute grows 20%/yr
- b) Both grow ~60%/yr but capacity limits model size
- c) Thermal limits hit absolute while memory signaling energy is near zero
- d) Compute doubles ~every 18 months (~60%/yr) while bandwidth grows ~20%/yr,
  so the gap compounds

## Section B: Feynman prompts

**F1.** Explain to a junior dev why "the model is memory-bound" is an
incomplete statement. What else must be specified for the claim to mean
something?

**F2.** Why does the screening order put privacy before latency and cost last?
What happens if you run the checks in the wrong order?

**F3.** A colleague proposes fixing a phone's thermal throttling by
quantizing the model to INT8. Explain why that helps the footprint and still
fails the sustained workload.

## Section C: numeric

**N1.** A warehouse camera records 1080p RGB frames (1920×1080×3 B ≈ 6.2 MB)
at 30 fps for defect flagging over a 50 Mbps uplink. The per-frame deadline is
one frame interval. (a) Transmission time per frame? (b) Does the remote path
survive the locality screen, and if not what is the cheapest fix that keeps
cloud analytics?

--- answer key ---

**Q1: c.** $2 \times 1500 / 200{,}000 = 0.015$ s = 15 ms of pure propagation,
over the 10 ms budget before routing, queuing, or a single FLOP. Propagation
is a floor, not a parameter.

**Q2: b.** Autoregressive decode streams the whole weight set per token with
little reuse: bandwidth-bound. (a) DLRM is capacity-bound; (c) ResNet-50 is
compute-bound; (d) KWS is ~200 KB and ~1 mW, the opposite of petabyte training.

**Q3: True.** $P \propto C V^2 f$, $V \propto f$ gives $P \propto f^3$;
$2^3 = 8$. This is the engine behind the power wall and the ~2005 clock freeze.

**Q4: a.** The additive form prices one dependent path end to end. The max
form prices the interval between completions of an overlapped stream: the
slowest stage hides the rest, overhead sits outside the max.

**Q5: d.** $199.2$ Mbit $/ 100$ Mbps $= 1{,}992$ ms transmission alone; +110 ms
remote ≈ 2.1 s vs 16.7 ms. 5G raises bandwidth, not propagation; either way
the bound fails, so the path is rejected without measuring the remote compute.

**Q6: d.** The ~1.6× vs ~1.2× annual divergence (ratio ≈ 1.33) is the memory
wall: movement gains share of time and energy every generation.

**F1:** The bound is a property of (workload × batch × precision × hardware),
not the model. ResNet-50 is compute-bound at batch 256 and bandwidth-bound at
batch 1. To say "memory-bound" you must name the machine's balance point
($R_{\mathrm{peak}}/BW$) and the workload's arithmetic intensity under these
execution conditions.

**F2:** The order ranks how quickly a check can invalidate a candidate for
free. A legal prohibition removes a tier before any number is computed;
latency needs one lower bound; resources need device specs; cost is the only
check that compares rather than rejects, so it belongs last, run only on
survivors. Reordering wastes effort costing out paths that physics or law
already killed.

**F3:** INT8 quarters the *footprint*, which helps the capacity check and
moves fewer bytes per inference. But sustained power is the binding term:
switching energy and static leakage don't scale with weight precision, so a
continuous pipeline above the ~2.5-5 W thermal envelope still throttles. The
fix is a lower duty cycle, different silicon, or a different architecture.

**N1:** (a) $6.2\text{ MB} \times 8 = 49.8$ Mbit $/ 50$ Mbps $\approx 996$ ms
per frame. (b) The frame interval is $1/30$ s ≈ 33 ms, so transmission alone
misses by ~30×: the remote path is rejected. Cheapest fix keeping cloud
analytics: local flagging/filtering (send defect frames or crops only), the
hierarchical pattern: transmission drops ~100×+, and the surviving frames'
upload fits easily inside any deadline.

## Audio overview

[Listen to the Marcus & Iris read-along (~5 min)](https://benebsworth.com/study-audio/vol1/02-system-paradigms.m4a) — a generated podcast walking this packet's argument.
