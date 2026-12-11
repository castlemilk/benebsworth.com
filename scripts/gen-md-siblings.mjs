// Generates LLM-friendly plain-Markdown siblings for every published blog
// post. Runs as a postbuild step: reads each content/blog/<slug>/index.mdx,
// strips MDX-only constructs, rewrites image paths to absolute URLs, and
// writes public/blog/<slug>/index.md so it is served at
// https://<site>/blog/<slug>/index.md. Each post page advertises the sibling
// via <link rel="alternate" type="text/markdown" href="..."> in the head.
//
// Why this format:
//   - LLMs (GPTBot, ClaudeBot, PerplexityBot, etc.) handle plain Markdown
//     more reliably than MDX-with-JSX. They get a clean text document with
//     no broken image refs, no missing-component placeholders, and no
//     client-side only behaviour.
//   - Some LLM crawlers also explicitly try fetching `<page>.md` or
//     `<page>/index.md` when they see a rel="alternate" type="text/markdown"
//     hint in the HTML head.

import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { execSync } from 'node:child_process'
import matter from 'gray-matter'

const ROOT = process.cwd()
const SRC = join(ROOT, 'content/blog')
const OUT = join(ROOT, 'public/blog')
const CHECK_ONLY = process.argv.includes('--check')

/**
 * Map of MDX component name → human-readable description, used when we
 * replace a self-closing or paired component tag in the body. The
 * description is appended to the body as a fenced block so the LLM knows
 * the original post had an interactive widget here, and a reader following
 * the markdown link back to the canonical post will see it.
 */
const COMPONENT_DESCRIPTIONS = {
  KolibriExplorers: 'Interactive Kolibri walkthrough: step through embedding, attention, expert routing, and prediction. A toy router compares selection and sigmoid weights. A cache chart compares local and full layers across context lengths and precisions.',
  SpatialLab: 'Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.',
  // NOTE: LabCanvas / LabSide are described further down (near PllDiagram) —
  // a duplicate pair used to live here and the later keys silently won.
  UniverseScale:
    'Embedded "Universe Scale" explorer: a logarithmic zoom across 62 orders of magnitude, from the Planck length to the observable universe (ant, human, whale, skyscraper, Mount Everest, Earth, Sun, galaxy, cosmic web). The `focus` prop sets the initial scale. Markers at the Sun\'s Schwarzschild radius and the Planck length link to the black-hole-cosmology essay. The rendered post has the live, scrollable canvas.',
  BlackHoleSim:
    'Embedded "Black Hole Ray Tracer": a WebGL2 general-relativistic ray tracer that integrates the exact Schwarzschild null-geodesic equation per pixel (RK4), producing the shadow, the photon ring, and the gravitationally lensed accretion disk — with Shakura–Sunyaev disk temperatures, Doppler beaming, and blackbody colour. Presets (Cygnus X-1, Sgr A*, M87*, Gargantua, TON 618) drive a live readout of Schwarzschild radius, shadow angular size vs the EHT measurements, disk temperature, ISCO period, and Eddington luminosity. The rendered post has the live, draggable version; the full lab lives at /lab/black-hole-sim/.',
  ArtifactFrame: 'Embeds a live model-generated HTML artifact from the site\'s LLM benchmark (fetched from /lab-data/llm-benchmark/outputs and run in a sandboxed srcdoc iframe). Props: taskId, modelId, optional version/title/caption/height.',
  SchwarzschildCalculator:
    'Interactive calculator: a mass slider (log scale) computes the Schwarzschild radius r_s = 2GM/c^2, with presets (a person, the Earth, the Sun, Sagittarius A*, the observable universe). It highlights that the observable universe sits at roughly its own Schwarzschild radius. The rendered post has the live widget.',
  HolographicReduction:
    'Interactive diagram of the holographic principle: a 3-D bulk region beside its 2-D boundary, with a radius slider showing volume growing as r^3 while the maximum entropy (information) grows only as the boundary area r^2 (in Planck units). The rendered post has the live version.',
  NestedUniverses:
    'Interactive, clearly-speculative ladder of nested universes: a 4-D bulk universe whose black-hole horizon is our 3+1-D universe, whose black holes in turn encode 2-D "universes", and so on. Click a level to descend; each shows its dimensionality and what plays the role of its Big Bang. The rendered post has the live version.',
  WhiteHoleBounce:
    'Interactive schematic of gravitational collapse with a toggle between two endings: a classical singularity, or an Einstein-Cartan torsion bounce (Poplawski) where collapse rebounds into an expanding new universe whose rebound is a white-hole-like Big Bang. The rendered post has the live version.',
  BenchmarkBars:
    'Interactive multi-series vertical or horizontal comparison bar chart with rounded caps, dashed gridlines, floating tooltips, sibling hover dimming, delta ratio pills, and clickable series legend filters. The rendered post shows the live chart with exact values and comparisons.',
  BenchmarkDumbbell:
    'Interactive paired A/B dumbbell comparison chart plotting individual trial runs as translucent dots beside baseline and optimised medians connected by a directional rail, with hover dimming and per-pair tooltips. The rendered post shows the live trial distribution.',
  BenchmarkProgression:
    'Interactive commit-by-commit monotone spline area chart with a dashed baseline reference line, inline regression and recovery callout pills, and a pointer-tracking crosshair tooltip. The rendered post shows the live progression.',
  BenchmarkRings:
    'Interactive grid of concentric radial ring gauges encoding large overhead reductions (for example 154x fewer exits or 15.4x lower wakeups) as remaining inner arcs against a 100% baseline ring, with hover tooltips showing exact before and after measurements.',
  FlameChart:
    'Interactive icicle CPU flamechart with before/after profile comparison tabs, a Fill-100% vs Proportional-CPU width toggle, live frame search filtering with matched percentage readout, click-to-zoom call-stack inspection, and floating hover tooltips showing inclusive and self sample counts.',
  FfnnFlow:
    'Interactive SVG diagram (feed-forward network). See the rendered post for a live, animated visualisation with input sliders, edge weights, and a per-frame activation readout.',
  RnnFlow:
    'Interactive SVG diagram (recurrent network unrolled across time steps). See the rendered post for the live version.',
  LstmFlow:
    'Interactive SVG diagram (LSTM cell with input / forget / output gates and memory cell). See the rendered post for the live version.',
  VaeFlow:
    'Interactive SVG diagram (variational autoencoder: encoder → μ/σ → sample z → decoder). See the rendered post for the live version.',
  GanFlow:
    'Interactive SVG diagram (generative adversarial network: generator + discriminator). See the rendered post for the live version.',
  TransformerFlow:
    'Interactive SVG diagram (multi-head self-attention). See the rendered post for the live version.',
  IngressFlowBasic:
    'Interactive step-by-step flow diagram (Istio ingress with gateway, virtual service, destination rule). See the rendered post for the live version.',
  EgressFlowBasic:
    'Interactive step-by-step flow diagram (Istio egress with service entry, destination rule, external endpoint). See the rendered post for the live version.',
  EgressFlowAdvanced:
    'Interactive step-by-step flow diagram (Istio advanced egress via egress gateway). See the rendered post for the live version.',
  GithubLink:
    'GitHub link card. The rendered post links to a repository; this card was inlined here for the human reader.',
  Figure:
    'A captioned layout image with optional credit and text-wrap placement (full, left, right, inset). Used for layout imagery with proper figure/caption semantics.',
  Video: 'Looping demo video. The rendered post embeds the video inline.',
  PullQuote:
    'Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.',
  StatGroup:
    'Editorial metric row — a wrapper for 2-4 `<Stat>` components, rendered as a horizontal band that breaks up long prose. The individual stats follow as their own placeholders.',
  Stat:
    'Editorial stat callout. Renders one key metric as large `value` text under a `label` header, with optional smaller `context` subtext beneath. Used inside a `<StatGroup>` to surface the numbers the post hinges on.',
  // Neurual Network Zoo-specific components. These render a clickable
  // mini-map / colour legend at the top of the post as a navigation aid
  // and a visual vocabulary reference. The .md sibling is meant for LLM
  // consumption, so the description is more explicit than the other
  // components: the LLM should understand the role of each section.
  ZooMiniMap:
    'Clickable mini-map of the Neural Network Zoo. A 3×2 grid of SVG thumbnails, one per major architecture (Feed-forward, Recurrent, LSTM, VAE, GAN, Transformer), each acting as a navigation button that scrolls the page to the matching interactive diagram further down. The rendered post has the live, clickable version; this is a placeholder for the markdown-only sibling.',
  ColorLegend:
    'Colour-legend block for the Neural Network Zoo diagrams, modelled on the Asimov Institute poster legend. Renders a 3-column grid of 15 swatches: Input cell, Backfed input cell, Noisy input cell, Hidden cell, Probabilistic hidden cell, Spiking hidden cell, Capsule cell, Output cell, Match input/output cell, Recurrent cell, Memory cell, Gated memory cell, Kernel cell, Convolution or pooling cell, and a generic Neuron. The visual encoding is: colour encodes role (yellow=input, green=hidden, orange=output, blue=memory/recurrent, pink=kernel/conv), shape encodes cell type (circle=standard neuron, triangle=specialised dynamics like noisy/spiking/gated, square=capsule), and fill encodes behaviour variant (hollow ring=probabilistic/memory/pool). A small arc on top marks a recurrent cell.',
  Callout:
    'Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.',
  Equation:
    'Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post\'s argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.',
  LabCanvas:
    'Inline interactive lab canvas. Embeds any effect registered in `lib/lab/registry.ts` (referenced by its `effect` slug) as a live Canvas2D/WebGL visualisation, with the effect\'s own controls rendered below unless `controls={false}`. Optional `params` override the effect\'s defaults and `caption` adds a figcaption. The rendered post has the live, interactive version; this is a static placeholder for the markdown-only sibling — read the matching lab explainer under `/lab/<slug>/` for the full description of what the effect shows.',
  LabSide:
    'Side-by-side lab layout: the same interactive lab effect as LabCanvas (referenced by its `effect` slug) rendered in one column with the post\'s prose (`children`) beside it, stacking vertically on mobile. `reverse` swaps the columns; `params` override defaults and `controls={false}` hides the effect\'s controls. Used to weave explanation and visualisation together rather than dropping the lab as an isolated figure. The rendered post has the live version; this is a placeholder for the markdown-only sibling.',
  PllDiagram:
    'Phase-locked-loop feedback diagram. Renders the PLL block-and-feedback schematic for the "PLL from first principles" post from a JSON definition (`pll-feedback.json`) via the shared `<Diagram>` renderer, showing the phase detector, loop filter, and voltage-controlled oscillator with the feedback path closed back to the detector. The .md sibling substitutes the diagram\'s LLM-text rendering (generated by `scripts/render-diagram.py`) in place of this component, so crawlers get the structural description rather than this placeholder.',
  // Attention post — interactive visualisations driven by anime.js.
  // Both run real arithmetic from components/mdx/attention-data.ts
  // (hand-tuned compatibility scores + exact softmax / √dₖ scaling).
  AttentionHeatmap:
    'Interactive self-attention matrix for the toy sentence "the cat sat because it napped", rendered as an SVG heatmap. Hovering or tapping a query token (left column) draws in connection arcs (via anime.js line-drawing) to each key token (top row), with arc thickness proportional to the attention weight. A toggle switches between raw scaled scores (QKᵀ/√dₖ) and the softmax-normalised probabilities; a slider adjusts the √dₖ scale factor live, showing how under-scaling collapses attention to a near one-hot pick and over-scaling flattens it toward uniform. The default selection lands on the pronoun "it", which resolves to its antecedent "cat". The rendered post has the live, animated version.',
  SoftmaxLab:
    'Animated walkthrough of the four softmax pipeline stages — raw scores → ÷√dₖ → exp(·) → ÷Σ — for the "it" attention row. Renders as signed-axis vertical bars that morph stage-by-stage (driven by an anime.js tween), with a live numeric readout on each bar and a per-stage caption explaining what that step does (positivise via exp, normalise to sum-to-one, why the √dₖ scale keeps the softmax in its well-gradiented range). Clicking a stage button or scrolling into view triggers the morph. The rendered post has the live, animated version.',
  TokenSampler:
    'Interactive next-token sampler for the "Temperature & sampling" section. Renders the model output logits over 8 candidate continuations as horizontal probability bars, plus three sliders: temperature T (divides the logits before the softmax — T→0 is greedy, T→∞ is uniform, exactly analogous to the √dₖ knob in attention), top-k (keep only the k most likely, zero the rest), and top-p / nucleus (keep the smallest set whose cumulative probability ≥ p). A "sample" button draws from the live distribution; anime.js dims the field and pulses the chosen bar. Dimmed rows were truncated by top-k / top-p and can no longer be drawn. The rendered post has the live version.',
  MoEBlock:
    'Interactive Mixture-of-Experts diagram for the "where the parameters live" section. Shows a token flowing through the shared attention block, a router/gate that selects 2 of 64 expert FFNs per token, and the combine→output path. The 64 experts render as an 8×8 grid; the 2 selected experts light up (anime.js stagger + glow) and routing lines draw in from the gate (anime.js line-drawing). A three-cell parameter accounting below shows total params (≈1T, all experts + shared), active-per-token params (≈46B, shared + 2 experts), and the resulting sparsity (~5%). The numbers are illustrative but calibrated (64 × 15B experts + 16B shared, top-2) to reproduce the 46B-active / 1T-total ratio of the DeepSeek-V3 / GLM / Kimi model class. Auto-advances to a new token (new expert pair) every couple of seconds. The rendered post has the live version.',
  // "A transformer reads everything at once" — five interactive explainers
  // built for the deeper transformer post (parallelism, embeddings, position,
  // the residual stream, and the feed-forward sublayer).
  ParallelismRace:
    'Animated comparison of an RNN against a transformer over the same sentence. The RNN row shows a hidden-state "baton" crawling one token at a time (sequential, longest path N−1 hops); the transformer row wires every token to every other in a single parallel step (longest path 1 hop). A sequence-length slider widens the gap — the RNN\'s step count grows with N while the transformer\'s stays at 1 — illustrating the O(n) vs O(1) path length that let attention be trained efficiently on a GPU. The rendered post has the live, animated version.',
  EmbeddingSpace:
    'A hand-placed 2-D map of word embeddings showing that meaning is geometry: similar words (cats by dogs, numbers by numbers, kings by queens) cluster together, and directions carry meaning. Hovering a word lights its three nearest neighbours; a toggle draws the king − man + woman ≈ queen analogy as an exact parallelogram (the man→king "royalty" vector copied onto woman lands on queen). The layout is a toy — real embeddings are high-dimensional — but it conveys the shape of the input space the transformer reads. The rendered post has the live version.',
  PositionalEncoder:
    'Two views of positional encoding, the trick that gives a permutation-blind attention layer a sense of order. The sinusoidal view is the classic heatmap (positions as rows, dimensions as columns) of fast-and-slow sine/cosine waves, with a position slider highlighting one row\'s unique "fingerprint"; nearby positions look alike, distant ones differ. The RoPE view shows three dimension-pairs as clocks rotating by an angle proportional to position, with a ghost arrow for a later token — demonstrating that the angle between two tokens depends only on their relative offset, which is why rotary models extrapolate to longer contexts. The rendered post has the live version.',
  ResidualStream:
    'A diagram of the residual stream — the mental model the other AI posts skip. Each token rides its own vertical lane; a block never overwrites the lane, it reads the current vector, computes a sublayer, and adds the result back at a ⊕ junction. Two sublayers per block: self-attention (mixes across lanes — the only place tokens interact) and feed-forward (per-lane, where most knowledge lives). A depth slider stacks more blocks (real models stack dozens), a highlight toggle isolates attention vs FFN, and a play button raises every token\'s marker up the stack in parallel. The rendered post has the live version.',
  FfnStep:
    'A genuine forward pass of a 4→16→4 feed-forward sublayer (the transformer\'s per-token "thinking" step, where most parameters live). The input vector is projected up into a wider hidden space, gated by an activation (ReLU snaps negatives to zero, GELU eases them — toggleable), then projected back down. Bars show real values from fixed deterministic weights; an input slider shifts the pattern and the readout counts how many of the 16 hidden units fire. The rendered post has the live version.',
  // Lab-expansion posts (CLT, entropy, backprop, diffusion, JPEG, Game of Life)
  GaltonBoard:
    'An interactive Galton board (quincunx) illustrating the Central Limit Theorem for the "why everything becomes a bell curve" post. Balls rain through a triangular array of pegs, each peg deflecting a ball left or right on a fair coin-flip, and pile into n+1 bottom bins to form a binomial histogram with an orange Normal(μ=n/2, σ²=n/4) curve overlaid. The reader presses drop to animate balls falling and drags a rows slider (6–14 peg rows); as the rows increase the histogram tightens onto the bell curve. The rendered post has the live version.',
  ComputeGraph:
    'An interactive computation graph for the expression e = (a + b)·(b + 1), showing that backpropagation is just the chain rule on a DAG (for the "backprop is just the chain rule" post). Inputs a and b feed c = a+b and d = b+1, which multiply into e; a forward/backward toggle switches each node between its value and its gradient ∂e/∂node, with edges labelled by local derivatives. The key beat: because b feeds both c and d, two gradient paths converge on it and its gradient is their sum, ∂e/∂b = d + c. Sliders set a and b. The rendered post has the live version.',
  EntropyMixing:
    'An interactive box of two-colour particles for the "why time only runs forwards" post: teal start on the left, warm-orange on the right, separated. On release every particle drifts and bounces elastically off the walls, interdiffusing into an even mix, while a coarse-grained positional entropy S/k climbs from ~0 (separated) to its maximum N·ln2 (mixed) and plateaus. It dramatises that the arrow of time is a counting argument — the micro-rules are reversible, but mixed arrangements so vastly outnumber separated ones that it never un-mixes. Controls: release/pause, reset, particle count. The rendered post has the live version.',
  DiffusionLoop:
    'An interactive forward-diffusion demo for the "how to paint with noise" post. A procedurally drawn 28×28 image (a smiley) is progressively corrupted by x_t = √ᾱ_t·x₀ + √(1−ᾱ_t)·ε with a fixed seeded Gaussian noise field, marching from a clean image to pure static and back via a timestep slider or an add-noise/denoise play button. The caption makes the honest point that denoising here just replays the same stored noise backward, whereas a real model learns to predict the noise and subtract it. The rendered post has the live version.',
  NoiseSchedule:
    'A small SVG line chart (companion to DiffusionLoop) plotting the two diffusion mixing weights — signal = √ᾱ_t in teal and noise = √(1−ᾱ_t) in orange — across the timesteps, with a marker at the current step. Because the weights sum in quadrature to 1, the image is a pure blend at every step and the curves cross exactly where ᾱ_t = 0.5, anchoring why the schedule trades signal for noise as t grows. The rendered post has the live version.',
  DctBlock:
    'An interactive 8×8 JPEG demonstration for the "what JPEG throws away" post, with three panels: the original grayscale block, its 2-D DCT coefficient magnitudes as a log heatmap (DC top-left, AC ramping right and down), and the reconstruction after quantisation and inverse DCT. A quality slider (1–100) and a sample selector (gradient / edge / texture) let the reader watch high-frequency coefficients round to zero — the kept-coefficient count falls, the block goes blocky, and RMSE rises — making concrete the detail JPEG discards because the eye barely notices it. The rendered post has the live version.',
  GameOfLife:
    "An interactive Conway's Game of Life on a 50×30 toroidal grid running B3/S23 (a live cell with 2–3 neighbours survives, a dead cell with exactly 3 is born) for the \"three rules build a computer\" post. Controls cover play/pause, single step, clear, randomise, speed, and a pattern library (Glider, LWSS, Pulsar, Gosper glider gun); click or drag paints cells, and counters show generation and population. From three local rules emerge gliders, oscillators, and the glider gun — and gliders plus guns are enough to build logic gates, which is why Life is Turing-complete. The rendered post has the live version.",
  LocalityBoundDemo:
    'An interactive rejection test for remote inference. Sliders for payload size, uplink bandwidth, distance, compute time and deadline (plus presets for a drone 4K frame, emergency braking and a wake word) stack the remote-path lower bound — transmission, propagation, compute — against the deadline on a log time axis, with a pass/fail verdict and miss ratio. An infinite-bandwidth readout deletes the transmission term to expose the propagation-plus-compute floor: the residue no network upgrade can buy down. The rendered post has the live version.',
  ConstraintCascadeDemo:
    'An interactive invoice for the day-153 failure. Five stage work-bars (problem definition, data collection, model development, evaluation, deployment) accrue along a 153-day project timeline, and a slider sets the day the 500-megabyte memory constraint is written into the project contract. Work hardened before that day in dependent stages renders amber as exposed — it must be revised, repeated and re-validated — and the readout prices the rework bill in weeks, from zero at kickoff to the whole project plus the six-day repair when never written. A violet ghost line pinned at day zero carries the punchline: the device never changes, only the paperwork does. The rendered post has the live version.',
  ArchitectureLedgerDemo:
    'An interactive architecture budget calculator for the budget-before-program essay. The reader shapes a small fully connected digit network (uniform hidden width 32 to 512, depth 1 to 4 hidden layers, batch 1 to 64) and the demo prices it exactly and live: parameter count, FLOPs per example, a per-layer arithmetic ledger showing the first layer carrying most of the cost because it meets the widest operand, memory footprints in both phases (inference keeps weights plus a rolling activation pair, training adds gradients, optimizer state, and saved activations at several times the footprint), and arithmetic intensity placed on the book reference roofline. The roofline plot shows CPU and accelerator bandwidth slopes with the operating point climbing as batch size grows: about 0.5 FLOP per byte at batch one, memory-bound and hopeless, rising toward 12 at batch 32 for roughly twenty-four times the throughput on the same network at the same accuracy. The rendered post has the live version.',
  DispatchTimelineDemo:
    'An interactive dispatch-overhead timeline for the frameworks essay, built on the fact that a step can cost ten times its device time purely in launch overhead. Two lanes render the sequence proportionally: a host lane of serial launch blocks (15 microseconds of Python dispatch plus driver cost each) and a device lane of kernel executions with the idle gaps visible as empty lane. Three presets span the law: a 24-kernel elementwise chain with a kernel-time slider sweeping the overhead share from about 97 percent down toward the 13 percent large-kernel regime, the GPT-2 XL decode step (576 launches, 900 microseconds of device work, 8.6 milliseconds of host time in eager mode, the essay opening hook), and a GEMM-heavy training step where capture buys almost nothing because the device was already fed. Toggling from eager to captured collapses the host lane into one graph launch and the step into contiguous device execution, with live readouts for host time, device idle share, capture speedup, and the dispatch ratio R against its threshold of one. The rendered post has the live version.',
  TrainingMemoryDemo:
    'An interactive training-memory budget explorer for the iron-law-backwards essay, reproducing the book lighthouse walkthrough on one 80 GB H100. The reader sets batch size and micro-batch count and toggles mixed precision, FlashAttention, and activation checkpointing in any order; a stacked bar shows the four-term budget (weights, gradients, optimizer state, activations) against the red 80 GB capacity line, with a fit verdict that reads does-not-fit-runs-at-no-speed until the configuration fits. The arithmetic reproduces the walkthrough exactly: 598 GB FP32 baseline at batch 32, 311 with mixed precision, about 110 with FlashAttention removing the score matrices, 66.8 with two micro-batches of 16, and 35.5 fully checkpointed at the cost of thirty-three percent more compute, stretching the 35-day run toward 47. Readouts show resident batch, activation memory per sequence, run time, and energy. The rendered post has the live version.',
  SelectionInequalityDemo:
    'An interactive selection-economics explorer for the every-token-costs-the-same essay. The selection inequality, T_select plus subset training time versus full training time, drawn as cumulative-compute curves across a fifty-run campaign: the train-on-everything line climbs straight from zero while the select-then-train line starts at the pipeline one-time cost and climbs at the retained fraction slope, crossing at the break-even run marked in red. The reader sets retained data from 10 to 100 percent and the pipeline one-time cost in epoch-equivalents, and the demo reports saving per run, break-even run, and ROI on the first and fiftieth runs. Defaults reproduce the book dedup anchors exactly: at fifty percent retained and a cost five and a half times the per-run saving, ROI is minus 82 percent on the first run and plus 809 percent by the fiftieth — the amortization rule made visible. The rendered post has the live version.',
  QuantizationTradeoffDemo:
    'An interactive quantization-calibration explorer for the fastest-candidate-fails essay. An illustrative weight distribution with a dense cluster and a sparse tail sits under a live quantization grid: the reader sets bit width from 2 to 8 and the calibration range, and watches grid density, the red clipped region beyond the range, and two probe values requantize live — the book exact cases are reproducible, three bits at range 0-7 mapping 3.1 cleanly to 3 while destroying 9.2 at the clip boundary, and range 0-14 saving 9.2 at 10 while coarsening 3.1 to 4. Readouts show mass clipped, dense-region error, and probe errors. A decode payoff panel prices the same bit width in milliseconds for weight-streaming generation of a 1.5B model at 50 GB/s — FP16 66 ms per token, INT4 21 ms for 3.14 times — plus the unpacking trap: materializing the FP16 copy adds 6 GB of traffic and can make the compressed path slower than FP16. The rendered post has the live version.',
  RooflineExplorerDemo:
    'An interactive two-device roofline explorer for the workload-picks-the-winner essay. Two fictional accelerators on one log-log plot — machine A with 100 TFLOP/s of matrix compute and 500 GB/s of bandwidth against machine B with half the compute and double the bandwidth — their rooflines crossing at an arithmetic intensity of 100 FLOP per byte, marked in red, explicitly not at either device ridge. A batch slider from 1 to 512 moves the operating point of a 4096-square FP16 projection along its intensity curve and flips the winner live: at batch 1 intensity is 1, both machines are memory-bound, and B wins two-to-one at 33.6 against 67.1 microseconds; at batch 256 intensity is 227 and A wins two-to-one; the crossover sits at batch 105 with a one-sample flip either way. Readouts show both time floors, the winner and margin, and which resource binds. The rendered post has the live version.',
  PipelineDilutionDemo:
    'An interactive Amdahl dilution explorer for the every-number-has-a-boundary essay. A request pipeline drawn as stage bars — fixed host preprocessing in one color, shrinking inference in another — with a speedup slider from 1x to 20x applied only to inference. Before and after bars show the inference segment collapsing while preprocessing sits immobile, and a small dilution chart plots the end-to-end gain peeling away from the isolated claim toward the asymptote. Two presets reproduce the book exactly: the canonical 8 ms preprocess plus 10 ms inference pipeline where a heroic 5x becomes 1.8x end-to-end, and the camera trap where the accelerator isolated 7.5x narrows to about 3x because JPEG decode, resize and normalize never leave the host. Readouts show isolated claim, end-to-end gain, the asymptote 1/(1-f), and the inference share of the baseline. The rendered post has the live version.',
  HeadroomKneeDemo:
    'An interactive queueing-knee explorer for the load-is-the-hazard essay. The M/M/1 divergence curve — mean time in system as service time over one minus load — drawn with the chapter reference points at 50, 70, 80, 90 and 95 percent load (2x, 3.3x, 5x, 10x, 20x). The reader sizes the fleet for the chapter image service: replica count 3 to 8 and peak traffic 500 to 1,500 QPS against 285 QPS per-replica capacity, and the operating point walks the knee live. At the default four replicas and 1,000 QPS peak the point stands at 88 percent load in the red zone, mean response about 28 milliseconds from a 3.5 millisecond service — the "just enough" trap made visible. Readouts show per-replica load, latency multiplier, mean response, and the zone verdict; beyond capacity the readout diverges honestly. The rendered post has the live version.',
  StalenessEconDemo:
    'An interactive retraining-economics explorer for the the-machine-is-not-the-model essay. A U-shaped total-cost curve: retraining cost per day falling hyperbolically in amber, staleness cost rising linearly in indigo, their sum as the bold total with a red minimum marker. The reader sets cost per retraining run (1k to 20k dollars) and accuracy decay rate (0.1 to 0.5 percent per day) and the optimum interval T-star moves live. At the defaults — 5,000 dollars a run, one million queries a day, fifty cents per accuracy unit per query, 0.24 percent daily decay — T-star lands at exactly 3.0 days, matching the book. A dashed red line at seven days marks a one-week deployment path, and the verdict reads "outruns the team" whenever the optimum sits left of it: the deployment pipeline as the constraint on model quality. The rendered post has the live version.',
  FairnessCriteriaDemo:
    'An interactive fairness-criteria explorer for the the-specification-never-bounded-the-harm essay. The book credit example live: selection-rate bars for Group A fixed at 55 percent and Group B adjustable 20 to 70 percent, with the four-fifths line marked at 44 percent. Three criteria evaluated side by side — demographic parity ratio against 0.8, the equal-opportunity TPR gap fixed at 30 points (90 versus 60), and calibration passing throughout, the COMPAS shape. The teaching interaction: pushing Group B approvals until parity passes leaves the error-rate gap unmoved — the criteria measure different errors on independent axes. Default state reproduces the book exactly: ratio 0.73 fails the four-fifths line, 30-point gap fails odds, calibration passes. The rendered post has the live version.',
  CohortBlindnessDemo:
    'An interactive cohort-blindness explorer for the the-system-is-the-model essay. The book closing composite made checkable: an aggregate accuracy line that barely moves (94.1 to 93.6 percent over four weeks) against a per-cohort view revealing the firmware cohort the aggregate hides — 10 percent of traffic falling a full point per week. A mode toggle switches between aggregate-only monitoring and per-cohort telemetry; a slider sets the cohort decline rate (0.2 to 2 points per week). The alarm threshold at 0.5 points per week is drawn as a dashed band: the aggregate never crosses it, the cohort crosses in week one at the default rate. Readouts show aggregate move, cohort move, and both alarm verdicts; the footer carries the lesson — the four-point cohort loss is inside the aggregate line, the aggregate is the hiding place. The rendered post has the live version.',
  FloorIsBandwidthDemo:
    'An interactive accelerator-selection explorer for the bandwidth-is-baked-into-the-package essay. The procurement question made answerable: a log-scale batch slider drives per-token latency curves for two fictional parts serving a 2 TB model — part A with 4,000 TFLOP/s FP8 on 8 TB/s HBM3, part B with half the FLOPs on 16 TB/s HBM4. At batch 1 the floor is pure bandwidth: A misses the 150 ms SLO at 250 ms while B passes at 125 ms, the FLOP-heavy spec sheet irrelevant. A dashed red floor line, a crossover marker near batch 250, and two operating-point dots ride the curves as the batch slides; past the crossover the memory term amortizes and part A wins on the peak it can finally reach. Readouts show per-token latency for both parts with pass-fail coloring, the winner at the current batch, and the fraction of the nameplate actually in use — a fraction of a percent at batch 1. The rendered post has the live version.',
  CheckpointIntervalDemo:
    'An interactive checkpoint-economics explorer for the checkpoint-is-the-workload essay. The save interval as an explicit optimization: sliders for checkpoint interval (1 to 60 minutes) and model size (7B to 1T parameters, log scale) drive a cost decomposition — pause cost falling with longer intervals in amber, expected lost work rising in indigo, the bold total curve with its minimum. The optimum marker sits near 4 minutes at 175B, set by the fleet failure rate (50,000 hour device MTTF across 2,048 GPUs). Readouts show save size (2.45 TB at 175B), pause per checkpoint (0.34 s for the local NVMe write), write traffic per 30 days (10.6 PB at the book configuration), and the writes-to-reads ratio — 1.8 thousand times the epoch read volume, the arithmetic behind the essay title. The verdict text explains why the book sits at 10 minutes, right of optimum: checkpoints serve rollback and evaluation too, not just crash recovery. The rendered post has the live version.',
  AlphaBetaDemo:
    'An interactive transport-model explorer for the elephants-move-in-lockstep essay. The alpha-beta model made tangible: a log-scale message-size slider from 1 KB to 500 MB sweeps transfer-time curves for NDR (alpha 1.5 microseconds, 50 GB/s) and RoCEv2 (5 microseconds, 12.5 GB/s) on a log-log plot. The crossover n-star at 75 KB is marked — below it the transfer term is a rounding error and the small-message regime buys latency not bandwidth. A dashed red line marks the measured NCCL floor at 17 microseconds, honest evidence that the model ranks paths but does not predict the floor. Operating-point dots ride both curves; readouts show both transfer times, the gap ratio, and what percent of the NDR time is fixed startup. The verdict text switches across three regimes: alpha-dominated small messages where doubling link rate moves nothing, beta-dominated gradient shards where only bandwidth matters, and the crossover in between. The rendered post has the live version.',
  FleetScalingDemo:
    'An interactive fleet-scaling explorer for the only-one-term-does-arithmetic essay. The opening question made answerable: a fleet-size slider from 256 to 8,192 GPUs drives the step decomposition — compute shrinking as one-over-N while the pipeline bubble and gradient exchange hold constant — with a stacked bar showing compute falling from 83 percent of the step toward 38. Below, actual-versus-ideal speedup curves on a log fleet axis, the lines diverging as the non-arithmetic term eats the scaling. At exactly 2,048 GPUs the footer answers the leadership question: 5.1 seconds against the hoped-for 4.4, a 1.71x speedup not 2x. Readouts show step time, speedup against ideal, compute share, and communication intensity as a percent of fabric balance — 6 percent at 1,024 climbing toward 48 percent at 8,192, the journey toward the network wall. The rendered post has the live version.',
  PrefillDecodeDemo:
    'An interactive two-regime cost explorer for the cost-signature essay, built on the fact that a transformer is two machines sharing one set of weights. The reader picks a model class (GPT-2 small, GPT-2 XL, or a 70B-class stand-in), drags context length from 512 to 65,536 tokens, and sets concurrent requests, and the demo prices everything live in FP16. A log-log memory chart plots three growth rates against an 80 GB accelerator line: weights flat, the KV cache linear in context and concurrency (crossing the weight memory near ten thousand tokens for one request), and materialized attention scores quadratic (one layer of which would fill the device around forty thousand tokens, the reason tiled kernels like FlashAttention refuse the storage). A share bar shows attention fraction of block arithmetic crossing fifty percent exactly at sequence length six times the hidden width, 9,600 tokens for GPT-2 XL. Decode readouts stream the per-token toll: all weights plus the whole cache reread every generated token at about 1 FLOP per byte, with the bandwidth-ceiling token rate at the reference accelerator. The rendered post has the live version.',
  DataBuildDemo:
    'An interactive data-build pipeline for the dataset-as-build-artifact essay. The reader injects one of three defect shapes (a ZIP column retyped as float, a new microphone revision, a fraud corpus six months stale) and chooses a validation level: none, schema only, or schema plus statistical. A packet animates through the pipeline stages (sources, ingest, transform, split and release, train, deploy); schema and statistical gates stop what they can, and whatever passes reaches deployment with every checkmark green while the accuracy readout silently sags, the silence made visible. The rebuild-cost readout prices detection distance in engineer-days: zero when caught at ingestion, 33 when the defect reaches production, because every downstream artifact hardened around a corrupted source. The rendered post has the live version.',
  DriftMonitorDemo:
    'An interactive silent-degradation monitor. A row of infrastructure dashboard tiles (CPU, p99 latency, error rate, uptime) stays green with organic jitter while, below, a live feature distribution drifts away from the training distribution and the recall readout sags from 95 percent through the winter-scenario 85 percent and beyond, the error mass visibly accumulating in the separating tails. Pressing play ages the deployment week by week; nothing in the dashboard row ever flickers, which is the point of the figure. A divergence slider sets the distribution shift directly for inspection. The rendered post has the live version.',
  HashTableDemo:
    'An interactive open-addressing hash table visualiser for the "how Python dicts really work" post. Inserting keys animates the djb2 hash being computed and the probe sequence ricocheting through slots (collisions flashed orange, the landing slot in the blog accent); deletes leave tombstones that lookups must probe past, and crossing the 2/3 load factor triggers an animated 2× resize and rehash. A probe-strategy toggle (Linear, Quadratic, Python-style Perturbed) shows how each walk clusters differently. The rendered post has the live version.',
  StorageEngineSim:
    'A teaching model for the "B-trees vs LSM-trees" post. The B-tree uses top-down node splits. The LSM pane flushes a four-key memtable into L0 runs, then merges three L0 runs with any existing L1 run. This fixed two-level rule is not a full production compaction strategy. Insert one key, Insert ×8, workload and Reset controls change the model. Page-write and SSTable-write counters count simplified operations; byte sizes are notional. The amplification bars are qualitative scores, not measured database I/O or benchmark results. The rendered post has the interactive version.',
  // Memory-chip ecosystem and DRAM follow-up.
  MemoryHierarchyChart:
    'Interactive memory hierarchy chart comparing SRAM, DRAM, HBM, GDDR, LPDDR, CXL memory, and NAND across latency, bandwidth, capacity, power, and cost. The rendered post shows the live comparison surface and lets the reader inspect where each memory technology sits in the trade-off stack.',
  DramRefreshCell:
    'Interactive DRAM cell diagram showing a 1T1C bit cell: an access transistor gates a storage capacitor onto a precharged bitline, a sense amplifier resolves the tiny voltage difference, and the row is restored because the read disturbs the stored charge. The rendered post has the animated version.',
  MemoryPackagingTradeoff:
    'Interactive packaging comparison for DDR/GDDR/HBM-style memory placement. It contrasts board-level DRAM packages with stacked HBM close to logic, making the bandwidth-per-watt trade-off visible as a geometry problem: long fast traces versus short wide package links.',
  AiMemorySizer:
    'Interactive AI memory sizing calculator for model weights and KV cache. It lets the reader vary layers, KV heads, head dimension, context length, batch size, and precision to see why inference throughput is often bounded by memory capacity and bandwidth.',
  MemoryMarketBars:
    'Interactive bar chart for the memory market snapshot used in the memory ecosystem post, showing DRAM and NAND supplier concentration and how a small supplier set shapes allocation under AI-driven demand.',
  MemoryKnowledgeGraph:
    'Interactive supply-chain knowledge graph connecting equipment makers, memory manufacturers, advanced packaging, accelerator vendors, hyperscalers, and memory technologies. Edges distinguish direct disclosures from inferred supply-chain paths so the ecosystem can be explored without overstating public relationships.',
  DeepSpecEli5Flow:
    'Interactive ELI5 walkthrough for the DSpark post. It progressively compares three decoding systems: serial one-token-at-a-time generation, naive speculative decoding where a fast drafter guesses several tokens and the target verifies them, and DSpark scheduled speculation where the fast parallel draft is kept but a confidence scheduler trims low-value suffix tokens before they consume target-model capacity. The rendered component uses buttons to switch between the three stages and shows target work, accepted progress, and wasted or trimmed tokens.',
  DeepSpecArchitecture:
    'Interactive DSpark architecture walkthrough for the DeepSpec speculative-decoding post. It shows the target model producing an anchor token, a DFlash-style parallel drafter proposing a block, a lightweight sequential head improving intra-block coherence, a confidence scheduler multiplying per-token survival probabilities, and the target model verifying only the selected prefix. The system-view tab demonstrates the serving trade-off: light load verifies more of the draft block, while heavy load trims low-confidence suffix tokens before they consume target-model batch capacity.',
  // KV-cache compression post — five interactive explainers.
  KvCacheCompressor:
    'The centrepiece for the KV-cache compression post: frames the cache as a 4-D tensor (2·layers·KV-heads·tokens·head_dim, fp16) and lets the reader select a compression method to see which axis it attacks. Tabs: fp16 (baseline), TurboQuant 4-bit (precision axis — quantise each number to 4 bits), StreamingLLM and H2O (sequence axis — drop middle tokens, keep sinks + recent), Cross-layer sharing/CLA (layers axis), and linear attention/GLA (collapse the sequence into a fixed recurrent state). Selecting a method morphs a schematic of one layer\'s KV slab, updates a relative-footprint bar, and shows a card with the axis attacked, the keep/drop rule, the cost class (zero-shot lossless vs lossy vs needs-retraining), and the measured HumanEval-X Go pass@1. The rendered post has the live version.',
  KvQuantDial:
    'A TurboQuant quantisation explainer. Shows a 16-value group of cached numbers; a bit-width selector (fp16 / 8-bit / 4-bit) draws the quantisation grid and snaps each value to its nearest of 2^bits levels, drawing the residual error; a "rotate" toggle applies a fixed orthogonal (Hadamard) rotation that spreads a lone outlier across the group so the same levels land closer to every value — the trick that makes 4-bit essentially lossless. Read-outs: bits per value (including the per-group scale overhead at group size 32), memory ratio, and mean reconstruction error. The rendered post has the live version.',
  KvEvictionWindow:
    'The eviction failure-mode animation. Plots a token sequence (prompt + generated) along a token axis and shades what a streaming/H2O KV cache keeps (4 attention sinks + a recent window of budget−4 tokens) versus evicts, as generation advances. Controls: budget (64 / 256 / 512), prompt length, a generation scrubber + play, and a streaming/H2O policy toggle. The verdict line states whether the whole prompt is still cached: once the context length (prompt + generated) exceeds the budget, the prompt body scrolls out of the recent window and is evicted — the model writes code for a problem it can no longer see. The rendered post has the live version.',
  KvAblationLedger:
    'The attribution payoff chart. Lists every config from the compound-compression ablation as a pass@1 bar (exact counts out of 164) against the fp16 baseline, grouped as: quantise-only (8-bit and 4-bit sit on the baseline — lossless), evict @ budget 256 (streaming, H2O, and streaming+quant all collapse to the same 37.8% — so the budget is the cause, not the policy or the quantisation), evict @ budget 512 (recovers to baseline; streaming-512 + 4-bit is the recommended best), and needs-training (cross-layer and linear-attention collapse to 0% zero-shot). A toggle switches the bars to relative cache footprint. The rendered post has the live version.',
  KvContextHistogram:
    'Shows why the 15-problem smoke set was blind. A histogram of measured prompt lengths (tokens ≈ chars/4): the smoke set (15 problems, all under 48 tokens) overlaid on the full HumanEval-X Go set (164 problems, median ~100, max 334), with a movable eviction-budget line at 256 or 512. The smoke set never crosses 256, so a 256-token budget never evicted anything there. A "generated so far" slider shifts the distribution right (effective context = prompt + output), showing the count of problems that overflow the budget — and lose their prompt mid-generation — climbing far past the 4-of-164 visible at prefill. The rendered post has the live version.',
  // Delta-rule / linear-attention post.
  AttentionCostCurve:
    'Log-log SVG chart comparing attention work vs sequence length: a quadratic curve (full self-attention) against a linear curve (linear attention), from 1K to 1M tokens, with markers at 128K and 1M showing the exact work ratio at each point.',
  DeltaMemory:
    'Step-through demo of a small associative matrix memory: watch key-value writes accumulate with a plain additive rule versus the delta rule, which removes the old value at a key before writing the new one, so collisions replace instead of smear. Includes query/retrieval readout for both modes.',
  // K3 architecture post.
  AttnResDepth:
    'Contrast diagram of residual connections: a plain residual passes only the previous block\'s output upward, while attention residuals let a block read several earlier blocks\' outputs with different weights (alpha), i.e. selective retrieval across depth. Illustrated weights; K3 details pending the technical report.',
  // Cutting-edge expansion posts (reasoning, state-space models, QEC, diffusion policy).
  ReasoningTree:
    'An interactive reasoning tree for the "why thinking longer makes models smarter" post. It samples up to N chains of thought branching from one prompt, each ending in a final answer, with the majority answer lighting up as you raise N (self-consistency). A mode toggle switches from plain majority vote to a learned-verifier best-of-N, showing the verifier pick the correct chain on a seeded problem where the plurality is wrong. The rendered post has the live version.',
  ComputeScaling:
    'An interactive log-x plot of accuracy against test-time compute for the reasoning post. A small model plus search climbs as accuracy ≈ a + b·log C past a much larger model\'s flat single-shot baseline, with the crossover point marked. A strategy toggle swaps between majority vote, best-of-N, and process-reward beam search to compare how each spends compute. The rendered post has the live version.',
  CostRace:
    'An interactive cost race for the "loop that beats attention" (Mamba) post. A context-length slider drives two growing areas — attention scaling as the square of sequence length, a state-space model scaling linearly — with live counters and a ratio that climbs as you lengthen the context, plus a faint linearly-growing KV-cache overlay. It makes the O(n²) versus O(n) gap something you watch rather than take on faith. The rendered post has the live version.',
  SelectiveScan:
    'A selective-scan visualiser for the Mamba/state-space post. Tokens stream past while a single fixed-size state vector updates each step through an input-dependent gate (Mamba\'s selectivity), lighting up when a token is written/remembered and staying dim when it is ignored, computed from the real recurrence h_t = Δ·write + (1−Δ)·decay·h_{t-1}. A row of all-pairs attention arcs sits above it for contrast, so you can see the difference between reading everything and carrying one steerable summary. The rendered post has the live version.',
  SurfaceCodeLattice:
    'An interactive surface-code lattice for the "remembering a qubit that forgets" post. Data qubits sit on the edges of a square lattice with X- and Z-type stabiliser plaquettes; an X/Z toggle lets the reader click data qubits to inject Pauli errors, and every affected stabiliser lights up as a syndrome computed from the live parity of its neighbours. Because interior checks see an even number of flips, a chain of errors lights only its two endpoints, making concrete that the syndrome is the boundary of the error; a distance slider (3/5/7) grows the patch and an optional decoder runs minimum-weight matching to show when an error chain is corrected versus when it spans the lattice and becomes a logical error. The rendered post has the live version.',
  ThresholdCurve:
    'A log-log threshold-curve plot for the QEC post, showing the logical error rate versus the physical error rate for several code distances (3/5/7/9). All curves cross at the code threshold p_th; below it they fan downward so larger codes suppress errors exponentially, while above it they fan upward so larger codes make things worse — the counter-intuitive heart of the threshold theorem. A draggable operating-point marker reports each distance\'s logical error rate, the per-two-distance suppression factor Λ, and whether you are below or above threshold, echoing Google\'s Willow demonstration of Λ ≈ 2.14. The rendered post has the live version.',
  DenoisingPlanner:
    'An interactive 2D planner for the "robots that act by denoising" (diffusion policy) post. A cloud of random action trajectories refines, step by step over the reverse diffusion schedule, into clean paths that curve around an obstacle to the goal, conditioned on the scene; a multimodality toggle splits them into two valid routes. A regression-baseline toggle overlays the pointwise mean of two valid routes, which drives straight through the obstacle — the mode-averaging failure made visible. The rendered post has the live version.',
  ModeCollapseStrip:
    'A one-dimensional view of why averaging fails, for the diffusion-policy post: a bimodal action distribution p(a|o) with the regression prediction (the conditional mean) pinned in the empty valley between its two peaks, while diffusion samples land on the peaks themselves. A "mode separation" slider widens the gap to show the averaged prediction getting steadily worse as the modes separate. The rendered post has the live version.',
  // Note: the .md sibling script processes these and other MDX components
  // (IngressFlowBasic, EgressFlowBasic, EgressFlowAdvanced) the same way
  // — see entries above for the istio-patterns post.
  TrailMap:
    'Bespoke route map for a hike — a stylised topographic plate (not a geographic map) showing the trail as a smooth line through numbered waypoints over a faint contour backdrop, with a peak marker on the high point and an elevation-profile strip beneath. Driven by the hike\'s normalised waypoints and per-hike accent colour. The `hike` prop names a hike from content/hiking.ts to auto-bind its waypoints; alternatively pass explicit `waypoints`. The rendered post has the live, hoverable version.',
  TrailSummary:
    'Hero "at a glance" card for a trail guide. Shows the headline stats (distance, days on trail, total ascent, high point) with icons, a derived or explicit difficulty band (easy → extreme, trail-grade colour), and optional season window and gear class. An expandable "more" panel reveals secondary figures (avg km/day, ascent/day). The `hike` prop auto-binds the stats and accent colour from content/hiking.ts; an optional inline mini route map can be shown. The rendered post has the live, interactive card.',
  Stages:
    'Wrapper for an ordered list of <Stage> day-segments, rendered as a vertical timeline with a topographic contour spine. Use it to lay out a trail day by day.',
  Stage:
    'One day/segment of a trail: a timeline entry with an optional "Day N" label, a from → to headline, and stat chips for distance, ascent, descent and walking time, followed by narrative prose that may contain <Checkpoint> markers. The structured per-day route detail of the guide.',
  Checkpoint:
    'Inline milestone/checkpoint marker, usable in prose or inside a <Stage>: an icon (pass, summit, water, junction, viewpoint, camp, hut or generic milestone), a name, an optional altitude, and an optional note. Marks the key points along a day\'s walk.',
  TrailGrid:
    'Responsive grid wrapper (1–3 columns) for laying out Stop / Landmark / Flora / Fauna cards side by side.',
  Stop:
    'Accommodation card for a trail guide: a hut, rifugio, campsite, hotel, bivvy or refuge, with an icon, altitude, capacity, water/meals flags, a booking note and a description. Where you sleep along the route.',
  Landmark:
    'Card for a notable feature along the route — a summit, gorge, lake, pass, monument, glacier or viewpoint — with an optional photo, altitude, compass bearing and a "why it matters" note.',
  Quest:
    'A "side-quest" card: an optional detour or side-trip off the main trail (a side summit, a hidden gorge), framed playfully but informatively with the extra distance, ascent and time it costs, how much harder it is, and the payoff for doing it.',
  Flora:
    'Species card for a plant seen along the trail: common name, Latin name, when/where it appears, an optional photo and a short note. A leaf icon marks it.',
  Fauna:
    'Species card for an animal seen along the trail: common name, Latin name, how likely you are to see it (common/occasional/rare), when/where, an optional photo and a note. A track icon marks it.',
  GearList:
    'Gear checklist for the trail, grouped into Worn / In the pack / Safety / Optional. Each <Gear> item can be flagged essential and carry a short note. Renders as a two-column grouped list.',
  Gear:
    'A single gear item inside a <GearList> (name, group, essential flag, note). Data-only — it is rendered by its parent <GearList>.',
  TrailFigure:
    'A real-photo figure for a trail guide: a single bordered photo (a co-located path or an absolute GCS URL) with an optional accent meta eyebrow (e.g. "Day 3 · Pas de Chèvres"), a caption and a credit. The photo-led counterpart to the researched Landmark/Stop cards — drop one inline for a single beat, or wrap several in a <TrailGrid> for a 2-up strip of trip photos. The rendered post shows the actual image.',
  StageProfile:
    'A per-day route-profile minimap for a trail guide: the day\'s up-and-over elevation line with each village, hut, pass and lake pinned at its altitude (icon + name + metres), peaks labelled above the line and valleys below. Driven by an ordered `points` array ({name, elevM, kind}). The at-a-glance "what does today look like" sketch at the top of each <Stage>. The rendered post shows the live SVG profile.',
  // USB Wi-Fi in user space (event-horizon).
  UsbIdentityChain:
    'Interactive three-stage diagram of the USB identities a UGREEN AX900 (AIC8800D80) dongle presents over its life: a69c:5723 ZeroCD mass storage, then a69c:8d80 boot ROM after a SCSI eject, then 368b:8d85 once firmware is uploaded and running. Tapping a stage shows what happens there and what triggers the next transition. The rendered post has the live version.',
  DriverLayerStack:
    'Nine-row stack of everything the user-space driver implements, bottom (USB transport) to top (IP over a utun): what each layer does and which component normally provides it. Rows the kernel or a vendor kernel extension would normally own are shaded amber. A static figure in the rendered post.',
  BringupTimeline:
    'Horizontal timeline of a measured cold-replug bring-up (about 32 s total): flash 344 ms, firmware upload 26.5 s, associate 2.29 s, WPA2 handshake 107 ms, DHCP and utun bridge 3.05 s. Widths are on a square-root scale so the short stages remain visible; hovering a segment shows what happens inside it.',
}

/**
 * Replace MDX-only constructs in `body` with prose equivalents:
 *   - `<Component />` and `<Component ... />` self-closing tags
 *   - `<Component>...</Component>` paired tags
 *   - `import` lines at the top of the file (MDX-only)
 *   - `{...}` JSX expression blocks
 *   - Bare frontmatter escapes that look like JSX
 */
function stripMdx(body, slugDir) {
  let out = body

  // Drop MDX import / export statements.
  out = out.replace(/^(import|export)\s.+$/gm, '')

  // Translate animated diagram iframes into LLM text representations if a JSON definition exists
  out = out.replace(/<iframe\b[^>]*\bsrc=["']\/blog\/([^/]+)\/([^/.]+)\.html["'][^>]*><\/iframe>/gi, (m, iframeSlug, basename) => {
    if (iframeSlug !== slugDir) return m;
    const jsonPath = join(SRC, slugDir, `${basename}.json`);
    if (existsSync(jsonPath)) {
      try {
        const text = execSync(`python3 scripts/render-diagram.py "${jsonPath}" --llm /dev/stdout`, { encoding: 'utf8' });
        return `\n\n${text}\n\n`;
      } catch (e) {
        console.error(`Failed to render LLM text for ${jsonPath}: ${e.message}`);
      }
    }
    return m;
  })

  // Translate PllDiagram component
  out = out.replace(/<PllDiagram\s*\/>/g, (m) => {
    const jsonPath = join(SRC, 'pll-from-first-principles', 'pll-feedback.json');
    if (existsSync(jsonPath)) {
      try {
        const text = execSync(`python3 scripts/render-diagram.py "${jsonPath}" --llm /dev/stdout`, { encoding: 'utf8' });
        return `\n\n${text}\n\n`;
      } catch (e) {
        console.error(`Failed to render LLM text for ${jsonPath}: ${e.message}`);
      }
    }
    return m;
  })

  // Replace self-closing component tags. Match `<Name ... />` where Name
  // starts with an uppercase letter (the convention for a React component,
  // not a native HTML element).
  out = out.replace(/<([A-Z][A-Za-z0-9]*)\b([^>]*?)\/>/g, (_m, name, attrs) => {
    const desc = COMPONENT_DESCRIPTIONS[name] ?? `Interactive component \`${name}\` — see the rendered post.`
    // Try to extract a `url="..."` attribute so the markdown equivalent
    // can include a usable link (only relevant for GithubLink, today).
    const urlMatch = attrs.match(/\burl="([^"]+)"/)
    const extra = urlMatch ? `\n\nLink: ${urlMatch[1]}` : ''
    return `\n\n> [${name} component] ${desc}${extra}\n\n`
  })

  // Replace paired component tags. The contents inside are usually prose
  // (for the Stepper pattern) or render as children; we keep the children
  // and just drop the wrapper tags, leaving a hint that there was a wrapper.
  // For `<Equation>`, also extract the `latex="..."` attribute and surface
  // it after the description so LLM readers get the LaTeX source verbatim
  // — this is the whole point of the component for non-rendering readers.
  out = out.replace(/<([A-Z][A-Za-z0-9]*)\b([^>]*?)>([\s\S]*?)<\/\1>/g, (_m, name, attrs, inner) => {
    const desc = COMPONENT_DESCRIPTIONS[name] ?? `Component \`${name}\` — see the rendered post.`
    let extra = ''
    if (name === 'Equation') {
      const latexMatch = attrs.match(/\blatex="((?:[^"\\]|\\.)*)"/)
      if (latexMatch) extra = `\n\n\`\`\`latex\n${latexMatch[1]}\n\`\`\``
    }
    return `\n\n> [${name} component] ${desc}${extra}\n\n${inner.trim()}\n\n`
  })

  // Drop stray JSX expression blocks like `{ foo }` that are otherwise
  // orphaned (these only appear in MDX). Conservative: only match braces
  // that look like JS expressions (contain an identifier or operator), not
  // arbitrary punctuation.
  out = out.replace(/^\s*\{[A-Za-z_$][\s\S]*?\}\s*$/gm, '')

  // Collapse runs of 3+ blank lines to 2.
  out = out.replace(/\n{3,}/g, '\n\n')

  return out.trim() + '\n'
}

/**
 * Rewrite image and link paths to absolute URLs so the markdown is
 * self-contained when served from /blog/<slug>/index.md. We rewrite:
 *   - `./foo.png` → `/blog/<slug>/foo.png`
 *   - `foo.png` (bare) → `/blog/<slug>/foo.png`
 *   - `/foo.png` (root-relative) → unchanged (already absolute)
 *   - external `http(s)://` → unchanged
 */
function absolutiseImages(body, slug) {
  return body
    // ![alt](./foo.png) or ![alt](foo.png)
    .replace(/(!\[[^\]]*\]\()(\.?\/?)([^)\s]+\.(?:png|jpg|jpeg|gif|webp|svg))(\))/gi, (m, pre, slash, file, post) => {
      if (/^https?:|^data:/.test(file)) return m
      return `${pre}/blog/${slug}/${file}${post}`
    })
    // Plain <img src="./foo.png">
    .replace(/(<img\b[^>]*\bsrc=["'])(\.?\/?)([^"']+\.(?:png|jpg|jpeg|gif|webp|svg))(["'])/gi, (m, pre, slash, file, post) => {
      if (/^https?:|^data:/.test(file)) return m
      return `${pre}/blog/${slug}/${file}${post}`
    })
}

/**
 * Process one post. Returns the path written (relative to ROOT), or null
 * if the post was skipped (draft / release:false).
 */
function processPost(slugDir) {
  const src = join(SRC, slugDir, 'index.mdx')
  if (!existsSync(src)) return null
  const raw = readFileSync(src, 'utf8')
  const { data, content } = matter(raw)

  // Skip drafts / unpublished.
  if (data.release === false || data.draft === true) return null

  // Skip if title/date missing (would've thrown at build time anyway).
  if (!data.title || !data.date) return null

  let body = absolutiseImages(stripMdx(content, slugDir), slugDir)

  // Lead the markdown sibling with a "Key takeaways" section (from the post's
  // `takeaways` frontmatter) so AI crawlers reading the .md get a citable,
  // verbatim summary up front without parsing the whole article.
  if (Array.isArray(data.takeaways) && data.takeaways.length) {
    body =
      '## Key takeaways\n\n' +
      data.takeaways.map((t) => `- ${t}`).join('\n') +
      '\n\n' +
      body
  }

  // Build the markdown frontmatter + body. We keep the original YAML
  // frontmatter so any tooling that consumes it (including the post
  // loader for sanity checks) can parse it back. We add a derived
  // `markdown_url` field so LLM tools that index the frontmatter know
  // where this canonical post lives.
  const out = matter.stringify(body, {
    ...data,
    markdown_url: `/blog/${slugDir}/`,
    canonical_url: `https://benebsworth.com/blog/${slugDir}/`,
  }).replace(/[ \t]+$/gm, '')

  const dest = join(OUT, slugDir, 'index.md')
  if (CHECK_ONLY) {
    if (!existsSync(dest) || readFileSync(dest, 'utf8') !== out) stale.push(relative(ROOT, dest))
  } else {
    mkdirSync(join(OUT, slugDir), { recursive: true })
    // Write-if-changed — the unconditional rewrite bumped mtimes, which
    // invalidates the Turbopack build cache and task fingerprints downstream.
    if (!existsSync(dest) || readFileSync(dest, 'utf8') !== out) writeFileSync(dest, out)
  }
  return relative(ROOT, dest)
}

const written = []
const skipped = []
const stale = []
for (const entry of readdirSync(SRC)) {
  if (!statSync(join(SRC, entry)).isDirectory()) continue
  const result = processPost(entry)
  if (result) written.push(result)
  else skipped.push(entry)
}

if (CHECK_ONLY && existsSync(OUT)) {
  const expected = new Set(written)
  const scan = (dir, prefix = '') => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) scan(join(dir, entry.name), rel)
      else if (entry.name === 'index.md' && !expected.has(relative(ROOT, join(dir, entry.name)))) stale.push(relative(ROOT, join(dir, entry.name)))
    }
  }
  scan(OUT)
}

console.log(`[md-siblings] ${CHECK_ONLY ? 'checked' : 'wrote'} ${written.length} files:`)
for (const w of written) console.log(`  ${w}`)
if (skipped.length) {
  console.log(`[md-siblings] skipped ${skipped.length} (draft / release:false):`)
  for (const s of skipped) console.log(`  ${s}`)
}
if (CHECK_ONLY && stale.length) {
  console.error(`[md-siblings] stale or missing siblings (${stale.length}):`)
  for (const path of stale) console.error(`  ${path}`)
  process.exitCode = 1
}
