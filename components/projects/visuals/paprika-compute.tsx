import styles from './paprika-compute.module.css'

const guide = 'https://github.com/paprikacd/paprika/blob/c41018b298301ea028246e45a8da8d7fb34feaeb/docs/guides/compute-console.md'
const micropod = 'https://github.com/castlemilk/micropod/blob/c74ac95f337e366941f179834f2d196453c319a5/'
const providers = {
  Kubernetes: ['https://kubernetes.io/', '/projects/kubernetes.svg'],
  Agent37: ['https://www.agent37.com/', '/projects/agent37.png'],
  Boat: ['https://boat.dev/', '/projects/boat.png'],
}

function Provider({ name }: { name: keyof typeof providers }) {
  const [href, src] = providers[name]
  return <a className={styles.provider} href={href}>
    <img className={name === 'Kubernetes' ? undefined : styles.sandboxMark} src={src} width="32" height="32" alt="" />
    {name}
  </a>
}

// ComputeSDK burst time to interactive, in seconds. These timings share one
// endpoint. The separate workload measurements below have different clocks.
const burst = [
  { name: 'Agent37', seconds: [6.20, 10.74, 11.66] },
  { name: 'Boat', seconds: [4.01, 4.82, 5.07] },
] as const
const percentiles = ['Median', 'p95', 'p99']

export function PaprikaCompute() {
  return (
    <section className={styles.compute} aria-labelledby="compute-provisioning">
      <p className={styles.kicker}>Fleet → Compute</p>
      <h2 id="compute-provisioning">Pod provisioning and sandbox startup</h2>
      <p className={styles.intro}>
        Did a pod wait for a worker, or did its containers take too long to start?
        Paprika tracks startup from pod creation until the last application container starts.
        With a scheduling timestamp you can separate the two, then open the slow pod’s trace.
      </p>
      <p className={styles.scope}>These three tests stop at different milestones. The sandbox comparison below uses the same test for both providers.</p>
      <div className={styles.workloads}>
        <div>
          <Provider name="Kubernetes" />
          <div><strong>630 ms</strong><small>Median · 11 runs</small></div>
          <div>
            <b>Pod launch to Running</b>
            <p>On a ready kind node in Micropod, a preloaded pause image took 0.60–1.54 s to reach Running.</p>
          </div>
        </div>
        <div>
          <Provider name="Agent37" />
          <div><strong>2.21 s</strong><small>Median · 5 runs</small></div>
          <div>
            <b>Apply to first verified HTTP response</b>
            <p>All five warm Micropod runs passed. The timer includes scheduling, container startup and the HTTP check.</p>
          </div>
        </div>
        <div>
          <Provider name="Boat" />
          <div><strong>11.1 s</strong><small>Cached build</small></div>
          <div>
            <b>Job submission to completed Go build</b>
            <p>The first build took 193.3 s. Both runs started fresh containers and included compilation.</p>
          </div>
        </div>
      </div>
      <details className={styles.notes}>
        <summary>How the three workload tests differ</summary>
        <p>The <a href={guide + '#compare-providers'}>Compute view</a> compares p50 and p95 using container start times across providers.
          It excludes restarts and pods with missing timestamps.</p>
        <p><b>Kubernetes · 2 Dec 2026.</b> The <a href={micropod + 'scripts/bench_kind_engines/job-kind.sh'}>test script</a> timed
          kubectl run through the first observation of Running, polling with a 250 ms delay on an Apple M5 Max.
          The node was already up and the image pull policy was Never. <a href={micropod + 'docs/benchmarks/2026-12-02/kind-engines.json'}>Raw results</a></p>
        <p><b>Agent37 · 4 Dec 2026.</b> Paprika Insights recorded five warm runs per runtime.
          Micropod ranged from 2.17 to 2.39 s. Docker ranged from 2.12 to 3.56 s with a median of 2.26 s.</p>
        <p><b>Boat · 5 Dec 2026.</b> The <a href={guide + '#boat-benchmark-on-5-december-2026'}>Kubernetes Job benchmark</a> used
          four CPUs and 6 GiB of memory. It reports total elapsed time, including scheduling and the build. The repeat reused the compiler cache.</p>
      </details>
      <div className={styles.burst}>
        <div>
          <p className={styles.kicker}>ComputeSDK · 11 Dec 2026</p>
          <h2 id="sandbox-burst">100 simultaneous sandbox launches</h2>
          <p>ComputeSDK requested 100 fresh sandboxes per provider and timed each one until its first successful command. Both providers completed all 100.</p>
          <a href="https://www.computesdk.com/benchmarks/sandboxes/burst-tti">See the burst benchmark</a>
        </div>
        <table aria-label="Time to first successful command in seconds">
          <thead>
            <tr>
              <th scope="col">Provider</th>
              {percentiles.map(label => <th key={label} scope="col">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {burst.map(({ name, seconds }) => (
              <tr key={name}>
                <th scope="row"><Provider name={name} /></th>
                {seconds.map((time, index) => (
                  <td key={percentiles[index]}>
                    {time.toFixed(2)} s
                    <span aria-hidden="true"><i style={{ width: time / 12 * 100 + '%' }} /></span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
