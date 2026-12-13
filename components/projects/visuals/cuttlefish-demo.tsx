'use client'

import { useState } from 'react'
import { Check, CircleDashed, CircleX, LockKeyhole, Play, RotateCcw } from 'lucide-react'
import styles from './cuttlefish-demo.module.css'

// Illustrative job durations, shared by the DAG and the pricing example.
const install = { name: 'Install', seconds: 80 }
const checks = [
  { name: 'Lint', seconds: 35 },
  { name: 'Types', seconds: 70 },
  { name: 'Tests', seconds: 160 },
]
const build = { name: 'Build', seconds: 55 }
const jobs = [install, ...checks, build]
const elapsed = install.seconds + Math.max(...checks.map(job => job.seconds)) + build.seconds
const minutes = jobs.reduce((sum, job) => sum + Math.ceil(job.seconds / 60), 0)
const duration = (seconds: number) => (seconds >= 60 ? Math.floor(seconds / 60) + 'm ' : '') + seconds % 60 + 's'

const states = {
  Waiting: CircleDashed,
  Running: Play,
  Passed: Check,
  Failed: CircleX,
  Blocked: LockKeyhole,
  Retrying: RotateCcw,
}
type Status = keyof typeof states
const stages = {
  install: {
    jobs: ['Running', 'Waiting', 'Waiting', 'Waiting', 'Waiting'],
    info: 'Install prepares the workspace. The three checks wait for its output.',
    action: 'Start checks', next: 'parallel',
  },
  parallel: {
    jobs: ['Passed', 'Running', 'Running', 'Running', 'Waiting'],
    info: 'Three checks share the installed dependencies. Build waits for all three to pass.',
    action: 'Pass checks', next: 'build',
  },
  failure: {
    jobs: ['Passed', 'Passed', 'Passed', 'Failed', 'Blocked'],
    info: 'Tests failed on attempt 1. Build is blocked. The rig still has the workspace, so you can retry just the failed job.',
    action: 'Retry tests', next: 'retry',
  },
  retry: {
    jobs: ['Passed', 'Passed', 'Passed', 'Retrying', 'Waiting'],
    info: 'Only Tests runs again. The first attempt’s log is still available, and the other checks keep their results.',
    action: 'Pass retry', next: 'build',
  },
  build: {
    jobs: ['Passed', 'Passed', 'Passed', 'Passed', 'Running'],
    info: 'All dependencies passed. The rig can now build the application.',
    action: 'Finish build', next: 'done',
  },
  done: {
    jobs: ['Passed', 'Passed', 'Passed', 'Passed', 'Passed'],
    info: 'The build artefact is ready. Open the run history to inspect the logs and outputs for each attempt.',
    action: 'Run again', next: 'install',
  },
} as const

function Job({ index, status }: { index: number; status: Status }) {
  const Icon = states[status]
  return (
    <div className={styles.job} data-state={status}>
      <span><Icon aria-hidden="true" size={16} strokeWidth={2.4} />{jobs[index].name}</span>
      <small>{status === 'Passed' ? 'Passed · ' + duration(jobs[index].seconds) : status}</small>
    </div>
  )
}

function Edges({ join = false, active }: { join?: boolean; active: boolean }) {
  return (
    <svg className={styles.edges} data-join={join} data-active={active} viewBox="0 0 300 300"
      preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 150 C165 150 135 50 300 50 M0 150 H300 M0 150 C165 150 135 250 300 250" />
    </svg>
  )
}

function WorkflowRun() {
  const [stage, setStage] = useState<keyof typeof stages>('parallel')
  const { jobs: status, info, action, next } = stages[stage]
  return (
    <div className={styles.demo} role="group" aria-label="Simulated job execution">
      <div className={styles.summary}>
        <span>Example run · 3 slots</span>
        <span>{status.filter(s => s === 'Passed').length} of {jobs.length} passed</span>
      </div>
      <div className={styles.graph} aria-label="Workflow DAG" role="group">
        <Job index={0} status={status[0]} />
        <Edges active={status[0] === 'Passed'} />
        <div className={styles.checks}>
          {checks.map((job, index) => <Job key={job.name} index={index + 1} status={status[index + 1]} />)}
        </div>
        <Edges join active={stage === 'build' || stage === 'done'} />
        <Job index={4} status={status[4]} />
      </div>
      <p aria-live="polite" aria-atomic="true">{info}</p>
      <div className={styles.actions}>
        <button type="button" onClick={() => setStage(next)}>{action}</button>
        {stage === 'parallel' && <button type="button" onClick={() => setStage('failure')}>Fail tests</button>}
        {stage !== 'parallel' && stage !== 'done' && <button type="button" onClick={() => setStage('parallel')}>Reset</button>}
      </div>
    </div>
  )
}

function LocalRun() {
  const [pool, setPool] = useState(false)
  return (
    <div className={styles.copy}>
      <p className={styles.kicker}>Workflow engine</p>
      <h2 id="workflow-dag">Run CI on your own machine</h2>
      <p>Register your Mac as a runner, or <em>rig</em>. Submit the workflow from your terminal and watch the logs as each job runs. Switch to a shared rig pool with the same YAML.</p>
      <div className={styles.targets} role="group" aria-label="Execution target">
        <button type="button" aria-pressed={!pool} onClick={() => setPool(false)}>This Mac</button>
        <button type="button" aria-pressed={pool} onClick={() => setPool(true)}>Rig pool</button>
      </div>
      <pre><code>{'cuttle run start --workflow ./ci.yaml \\\n  --dispatch manual \\\n  ' + (pool ? '--runner-pool team' : '--runner-id "$RIG_ID"') + ' --wait'}</code></pre>
      <p className={styles.hint}>{pool
        ? 'The control plane selects an eligible rig from a pool named team.'
        : <>Set <code>RIG_ID</code> to the ID of your Mac from <code>cuttle runners list</code>.</>}</p>
      <p>The workflow engine schedules jobs from a directed acyclic graph (DAG). Each line represents a dependency. Once Install finishes, three checks can run in parallel on the same rig.</p>
      <a href="https://cuttlefish.sh/docs/mac-onboarding">Connect a Mac to Cuttlefish</a>
    </div>
  )
}

// Standard GitHub-hosted runner prices in USD per minute, December 2026.
const rates = {
  'Linux x64 · 2 cores': 0.006,
  'Linux ARM64 · 2 cores': 0.005,
  'macOS · standard': 0.062,
  'Public repo · standard runner': 0,
  'Self-hosted Actions runner': 0,
}
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const number = new Intl.NumberFormat('en-US')

function Costs() {
  const [runner, setRunner] = useState<keyof typeof rates>('Linux x64 · 2 cores')
  const [runs, setRuns] = useState('1000')
  const [credit, setCredit] = useState('12')
  const [cost, setCost] = useState('18')
  const rate = rates[runner]
  const valid = [runs, cost, ...(rate ? [credit] : [])].every(value =>
    value !== '' && Number(value) >= 0 && Number(value) <= 1000000
  ) && Number.isInteger(Number(runs))
  const monthly = minutes * Number(runs)
  const hosted = Math.max(0, Math.round((monthly * rate - Number(credit)) * 1000) / 1000)
  const local = Number(cost)
  const difference = (Math.round(hosted * 100) - Math.round(local * 100)) / 100
  const max = Math.max(hosted, local, 0.01)
  return (
    <section className={styles.costs} aria-labelledby="ci-cost">
      <p className={styles.kicker}>Monthly estimate · USD</p>
      <h2 id="ci-cost">What could you save on GitHub Actions?</h2>
      <p className={styles.lead}>
        The five jobs above finish in {duration(elapsed)} with three slots and no retries.
        GitHub rounds each job up to a whole minute, even when they overlap. That makes {minutes} runner minutes per successful run.
      </p>
      <div className={styles.calculator}>
        <div className={styles.inputs}>
          <label>GitHub Actions runner
            <select value={runner} onChange={event => setRunner(event.target.value as keyof typeof rates)}>
              {Object.keys(rates).map(key => <option key={key}>{key}</option>)}
            </select>
          </label>
          <label>Runs moved per month
            <input type="number" min={0} max={1000000} value={runs} onChange={event => setRuns(event.target.value)} />
          </label>
          <label>Unused GitHub credit ($)
            <input type="number" min={0} max={1000000} step="0.01" disabled={!rate} value={rate ? credit : '0'} onChange={event => setCredit(event.target.value)} />
          </label>
          <label>Monthly rig cost ($)
            <input type="number" min={0} max={1000000} step="0.01" value={cost} onChange={event => setCost(event.target.value)} />
          </label>
        </div>
        <div className={styles.estimate} aria-live="polite" aria-atomic="true">
          {valid ? <>
            <strong data-saving={difference > 0}>{money.format(Math.abs(difference))}</strong>
            <span>{difference > 0 ? 'estimated monthly savings' : difference < 0 ? 'more per month to run locally' : 'difference per month'}</span>
            {([['GitHub Actions', hosted], ['Cuttlefish rig', local]] as const).map(([label, amount]) => (
              <div key={label} className={styles.bar}>
                <span>{label}</span><b>{money.format(amount)}</b>
                <div aria-hidden="true"><i style={{ width: amount / max * 100 + '%' }} /></div>
              </div>
            ))}
            <p>{rate
              ? number.format(monthly) + ' min × $' + rate.toFixed(3) + ' less ' + money.format(Math.min(Number(credit), monthly * rate)) + ' of included compute.'
              : 'GitHub charges no runner fee here. Any existing self-hosted infrastructure costs are outside this comparison.'}</p>
          </> : <p>Enter values between 0 and 1,000,000. Use a whole number of runs.</p>}
        </div>
      </div>
      <details className={styles.method}>
        <summary>Job timings, assumptions and rates</summary>
        <table aria-label="Illustrative job durations and rounded minutes">
          <thead><tr><th scope="col">Job</th><th scope="col">Example time</th><th scope="col">Runner min</th></tr></thead>
          <tbody>{jobs.map(({ name, seconds }) => (
            <tr key={name}><th scope="row">{name}</th><td>{duration(seconds)}</td><td>{Math.ceil(seconds / 60)}</td></tr>
          ))}</tbody>
        </table>
        <p>These are illustrative durations for a single successful run. The elapsed time includes Install, the longest parallel check and Build. The estimate counts one GitHub job per node and assumes you move the entire run off GitHub.</p>
        <p>For a private repository, enter the shared compute credit still available to these jobs. The default $12 assumes the full GitHub Free allowance is available. Standard runners on public repositories and self-hosted runners have no GitHub runner fee.</p>
        <p>The $18 rig cost is an example. Include hardware, power, storage, control plane and upkeep in your own figure. The calculation excludes GitHub storage, subscription fees and taxes.</p>
        <p><a href="https://docs.github.com/en/billing/reference/actions-runner-pricing">Runner rates</a> · <a href="https://docs.github.com/en/billing/reference/product-usage-included">Included compute</a> · <a href="https://docs.github.com/en/billing/concepts/product-billing/github-actions">GitHub Actions billing</a></p>
      </details>
    </section>
  )
}

export function CuttlefishDemo() {
  return (
    <div className={styles.cuttlefish} data-cuttlefish-demo="">
      <section className={styles.workflow} aria-labelledby="workflow-dag">
        <LocalRun />
        <WorkflowRun />
      </section>
      <Costs />
    </div>
  )
}
