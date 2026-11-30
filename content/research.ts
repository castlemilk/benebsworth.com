type Evidence = { title: string; url: string; finding: string }
type Review = {
  slug: string
  title: string
  thesis: string
  evidence: Evidence[]
  gap: string
  experiment: string[]
}

export const researchUpdated = '2026-11-30'
export const researchReviews: Review[] = [
  {
    slug: 'small-models-and-verified-loops',
    title: 'Small models and verified loops',
    thesis: 'When can a smaller language model match a larger one once both can observe, act, and independently check their work?',
    evidence: [
      { title: 'Hoffmann et al. · Chinchilla (NeurIPS 2022)', url: 'https://proceedings.neurips.cc/paper_files/paper/2022/file/c1e2faff6f588870935f114ebe04a3e5-Paper-Conference.pdf', finding: 'The 70B Chinchilla model used roughly four times as much training data as 280B Gopher at the same training compute and outperformed it on the reported tasks. That shows the importance of training allocation, not that an inference loop substitutes for scale.' },
      { title: 'Snell et al. · Scaling test-time compute (2024 preprint)', url: 'https://arxiv.org/abs/2408.03314', finding: 'Difficulty-aware search and revision were over four times as compute-efficient as best-of-N in the reported maths setting. At matched FLOPs, a smaller model could beat one 14 times larger on problems the smaller model could already solve some of the time. This is not parity on the hard tail or a wall-clock latency result.' },
      { title: 'Yao et al. · ReAct (ICLR 2023)', url: 'https://ysymyth.github.io/papers/react_llm.pdf', finding: 'Interleaving actions and observations grounded the agent in ALFWorld and WebShop. The reported comparisons motivate testing external feedback rather than treating extra generated tokens as evidence.' },
      { title: 'Yang et al. · SWE-agent (NeurIPS 2024)', url: 'https://proceedings.neurips.cc/paper_files/paper/2024/file/5a7c947568c1b1328ccc5230172e1e7c-Paper-Conference.pdf', finding: 'With GPT-4 Turbo held fixed, removing the purpose-built editing interface dropped SWE-bench Lite resolution from 18.0% to 10.3% (Table 4). That isolates leverage from an interface, not small-model parity.' },
      { title: 'Huang et al. · Large Language Models Cannot Self-Correct Reasoning Yet (ICLR 2024)', url: 'https://proceedings.iclr.cc/paper_files/paper/2024/file/8b4add8b0aa8749d80a34ca5d941c355-Paper-Conference.pdf', finding: 'Ungrounded self-correction sometimes made reasoning performance worse. A second opinion from the same model is not independent verification.' },
    ],
    gap: 'Use “intelligence” as a question, not an outcome metric. The system may be better because its planner, observation or verifier already encodes useful domain knowledge. A credible comparison must assign gains to those components and report cases where a small model never proposes a viable action.',
    experiment: [
      'Use same-family small and larger checkpoints on held-out, seeded, stateful tasks. Hold tool contracts and observation traces fixed between checkpoints.',
      'Compare direct answers, budget-matched self-revision, and an observe → act → verify loop with durable state. Add a deterministic baseline and ablate state and verifier separately. Keep hidden evaluation checks out of the loop.',
      'Preregister a non-inferiority margin and resource ceiling. Report verified completion by difficulty, recovery, p95 latency, peak RAM and energy per verified completion. Compare the quality–cost frontier, not just accuracy or parameter count.',
    ],
  },
  {
    slug: 'world-models-and-persistent-interfaces',
    title: 'World models and persistent interfaces',
    thesis: 'Can a learned model help reshape an interface around intent without making its generated view the authority on what happened?',
    evidence: [
      { title: 'Ha & Schmidhuber · World Models (2018)', url: 'https://arxiv.org/abs/1803.10122', finding: 'The learned dynamics model predicts transitions, separately from the controller that acts. That distinction matters when a simulated transition does not actually change application state.' },
      { title: 'Valevski et al. · GameNGen (ICLR 2025)', url: 'https://proceedings.iclr.cc/paper_files/paper/2025/file/b71ecea210f7159f31e46631fe5c838f-Paper-Conference.pdf', finding: 'Action-conditioned DOOM frame generation ran at 20 frames per second on one TPU, with 29.4 dB next-frame PSNR. Image fidelity does not establish correct object state, permissions or transaction durability.' },
      { title: 'Google DeepMind · Genie 3 (technical preview)', url: 'https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/', finding: 'The team reports 720p at 24 fps, continuous interaction for a few minutes, and visual recall of about a minute. It also notes text-rendering limits. Visual recall is not cross-session application persistence.' },
      { title: 'Cao, Jiang & Xia · JELLY (CHI 2025)', url: 'https://hci.ucsd.edu/papers/jelly.pdf', finding: 'An evolving object model is projected into an interface. Eight participants performed open-ended work, with 14 logged tasks and three observed failures. This is a close design precedent, not a reliability or cross-session test.' },
      { title: 'Chen et al. · Generative user interfaces (Findings ACL 2026)', url: 'https://aclanthology.org/2026.findings-acl.74/', finding: 'Of 380 personal-use queries from 76 participants, 50.8% preferred the generative interface, 41.1% preferred conversation and 8.2% tied. The study measured preference, not backend correctness or persistence.' },
      { title: 'Google · A2UI protocol', url: 'https://developers.googleblog.com/en/a2ui-v0-9-generative-ui/', finding: 'Components and application data have separate representations, with renderer validation and client-to-server data synchronisation. This is a protocol precedent, not a measurement of authorisation or persistence guarantees.' },
      { title: 'Chen et al. · AFS-UI (2026 preprint)', url: 'https://arxiv.org/abs/2611.17355', finding: 'Treats a persistent workspace of resources and operations as the basis for dynamic views. This is direct prior art for projection; the open question here is how to verify recovery and safe rehydration.' },
    ],
    gap: 'Persist typed application events and user-approved layout edits separately. The model can propose an interface, retain user-approved customisations as explicit state, or predict a preview. The executor still checks permissions and versions, performs the commitment, and records a receipt. A plausible preview never counts as a successful action.',
    experiment: [
      'Counterbalance one stateful workspace task across fixed GUI, chat, temporary schema-generated UI, and persistent typed projection. Use the same executor and data. Users pin controls and return after a restart.',
      'Inject a stale save, conflicting edit and missing receipt. Verify committed state as well as visual layout, and record wrong-state actions, recovery, usability, keyboard and focus behaviour, and p95 redraw latency.',
      'Compare a learned transition predictor with a deterministic preview policy in a separate ablation, so persistence and runtime validation are not credited to the predictor.',
    ],
  },
  {
    slug: 'language-models-on-raspberry-pi',
    title: 'Language models on Raspberry Pi',
    thesis: 'Can a CPU-only Raspberry Pi 5 run a useful, verifiable workflow within a fixed memory, latency and power budget?',
    evidence: [
      { title: 'Nguyen & Nguyen · LLM inference on single-board computers (2025 preprint)', url: 'https://arxiv.org/html/2511.07425v1', finding: 'On a headless 8 GB Pi 5 running 64-bit Bookworm and Q4_K_M models through Ollama, the authors report roughly 5–15 generated tokens/s up to 1.5B parameters and 2–5 tokens/s at 3B. The test used three short prompts and four repeats. It did not test task quality, and the runtime comparison in Figure 2 excludes the Pi.' },
      { title: 'Pi5-LLM · Project benchmark', url: 'https://github.com/Jiaming-Liuu/Pi5-LLM#efficiency', finding: 'A self-reported CPU-only 8 GB Pi 5 benchmark used 12 prompts, four 2.4 GHz threads and a 128-token generation cap. Qwen3.5-2B Q4_K_M measured 7.11 tokens/s, 1.00 s to first token and 2,748 MB peak RAM; Q8_0 measured 4.79 tokens/s, 1.42 s and 4,051 MB. Its separate five-tool-task pilot averaged 127 s and completed four of five. These are not independently replicated results.' },
      { title: 'Tummalapalli et al. · Edge inference (2026 preprint)', url: 'https://arxiv.org/html/2603.23640v1#S4.SS2', finding: 'Table 6 reports 6.914 generated tokens/s on a Pi 5 with Hailo-10H for four-bit Qwen2.5-1.5B, a fixed 258-token prompt and 19 warm greedy runs. That is accelerator evidence, not a CPU baseline; the power figure is a whole-system measurement.' },
      { title: 'Liu et al. · KIVI (ICML 2024)', url: 'https://proceedings.mlr.press/v235/liu24bz.html', finding: 'Quantising the attention cache is separate from quantising weights. It motivates controlling context length and cache format; the paper is not a Pi performance claim.' },
      { title: 'Agrawal et al. · Sarathi-Serve (OSDI 2024)', url: 'https://www.usenix.org/conference/osdi24/presentation/agrawal', finding: 'Chunked prefill limits interference with decode on GPUs. It motivates a scheduling baseline, but those throughput gains do not transfer to a CPU-only Pi by assumption.' },
      { title: 'llama.cpp · llama-bench', url: 'https://github.com/ggml-org/llama.cpp/tree/master/tools/llama-bench', finding: 'The runtime benchmarks prompt processing and generation separately and can vary context depth.' },
      { title: 'Raspberry Pi · Pi 5 thermal testing', url: 'https://www.raspberrypi.com/news/heating-and-cooling-raspberry-pi-5/', finding: 'Vendor testing observes throttling under sustained passive CPU load. This establishes a cooling control, not an LLM performance number.' },
    ],
    gap: 'Fitting the model in memory does not make the workflow usable. Prefill, decode, cache growth and sustained temperature can dominate different regimes. Report useful completed tasks, not just generated tokens; a scheduler must not look faster by quietly shedding work.',
    experiment: [
      'Pin the Pi 5 RAM, OS, runtime and weight hashes, cooler, power supply, CPU settings and power measurement boundary. Sweep same-family 0.5B/1.5B/3B at Q4_K_M and compare Q4_K_M with Q8_0 for one checkpoint. Separate cold start, prefill and warm decode.',
      'Start with one 1.5B checkpoint, then compare FIFO with memory-budgeted admission under the same offered arrival trace. Randomise trial order. Count queued and rejected work separately, verify final state and detect silent retry or dropped work.',
      'Report time to first token, p50/p95/p99 completion latency, verified goodput, peak RSS, swap or OOM, temperature and throttling, and joules per verified success. This is a proposed experiment, not a reported Pi run.',
    ],
  },
]

export function researchPath(slug?: string) {
  return slug ? '/research/' + slug + '/' : '/research/'
}
