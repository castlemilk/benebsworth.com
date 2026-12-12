'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { trials } from './engine-trials'
import { dockerGroups, engineReport, formatOperation } from './docker-operations'
import styles from './engine-comparison.module.css'

const source = '/blog/running-cuttlefish-ci-rigs-on-micropod/#running-kind-and-docker-in-docker-inside-ci-jobs'
const engines = [
  { id: 'micropod', name: 'Micropod', version: 'ded6407fa', href: 'https://castlemilk.github.io/micropod/' },
  { id: 'docker-desktop', name: 'Docker Desktop', version: '4.101.0', href: 'https://www.docker.com/products/docker-desktop/' },
  { id: 'orbstack', name: 'OrbStack', version: '2.2.5', href: 'https://orbstack.dev/' },
] as const

type Engine = typeof engines[number]

function EngineLink({ engine, version = false }: { engine: Engine; version?: boolean }) {
  return (
    <a className={styles.product} href={engine.href} target="_blank" rel="noreferrer" aria-label={engine.name}>
      <img src={`/projects/${engine.id}.png`} alt="" width={40} height={40} />
      <span>
        <span>{engine.name}<ArrowUpRight aria-hidden="true" size={15} /></span>
        {version && <small>{engine.version}</small>}
      </span>
    </a>
  )
}

export function DockerOperations() {
  const [suite, setSuite] = useState(dockerGroups[0].suites[0])
  const { comparison, rows } = suite
  const percentiles = comparison === 'percentiles'
  return (
    <section className={styles.operations} aria-labelledby="docker-operations">
      <div className={styles.header}>
        <h2 id="docker-operations">Everyday Docker performance</h2>
        <div className={styles.suites}>
          {dockerGroups.map(group => (
            <div key={group.label}>
              <span>{group.label}</span>
              <div role="group" aria-label={group.label}>
                {group.suites.map(item => (
                  <button key={item.label} type="button" aria-pressed={suite === item} onClick={() => setSuite(item)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className={styles.conditions}>{suite.conditions}</p>
        <table aria-label={suite.label} aria-describedby="operation-scale">
          <thead>
            <tr>
              <th scope="col">Operation</th>
              {percentiles ? (
                <>
                  <th scope="col">Median<small>p50</small></th>
                  <th scope="col">95th percentile<small>p95</small></th>
                </>
              ) : typeof comparison === 'string' ? (
                <>
                  <th scope="col"><EngineLink engine={engines[0]} /></th>
                  <th scope="col"><EngineLink engine={comparison === 'orbstack' ? engines[2] : engines[1]} /></th>
                </>
              ) : (
                <>
                  <th scope="col">Newer build<small>{comparison.newer}</small></th>
                  <th scope="col">Earlier build<small>{comparison.earlier}</small></th>
                </>
              )}
              {!percentiles && <th scope="col" className={styles.change}>Change</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const [current, baseline] = row.values
              const maximum = Math.max(...row.values)
              const time = row.unit === 'ms' || row.unit === 'µs'
              return (
                <tr key={row.name}>
                  <th scope="row">
                    <a href={row.source} target="_blank" rel="noreferrer" title="Open benchmark source">
                      {row.name}<ArrowUpRight aria-hidden="true" size={14} />
                    </a>
                    <small>{row.detail}</small>
                  </th>
                  {row.values.map((value, i) => (
                    <td key={i}>
                      {formatOperation(row, value)}
                      <span className={styles.track} aria-hidden="true">
                        <span style={{ width: `${value / maximum * 100}%` }} />
                      </span>
                    </td>
                  ))}
                  {!percentiles && <Change current={current} baseline={baseline} time={time} />}
                </tr>
              )
            })}
          </tbody>
        </table>
        <p id="operation-scale" className={styles.scale}>
          Each row has its own scale. Lower times and higher throughput are better. Operation names link to the original results.
        </p>
        <p className={styles.method}>{suite.note}</p>
      </div>
    </section>
  )
}

// Timings are medians from the pinned report's JSON. Host resource figures
// come from the separate idle-cluster windows described in the same report.
type Workload = {
  label: string
  unit: 's' | '%' | 'GiB'
  sample: string
  values: Record<Engine['id'], number>
  description: string
}

const workloads: Workload[] = [
  {
    label: 'Docker-in-Docker', unit: 's', sample: 'Median of 19 runs',
    values: { micropod: 1.40, 'docker-desktop': 1.58, orbstack: 1.44 },
    description: 'Start a nested Docker 28 daemon, load an Alpine image and run it. Micropod and OrbStack finished within 0.04 s of each other.',
  },
  {
    label: 'Image load', unit: 's', sample: 'Median of 11 runs',
    values: { micropod: 3.96, 'docker-desktop': 4.30, orbstack: 3.77 },
    description: 'Load a 212 MiB image onto all three nodes of a kind cluster. OrbStack had the lowest median.',
  },
  {
    label: 'First pod', unit: 's', sample: 'Median of 11 runs',
    values: { micropod: 25.16, 'docker-desktop': 25.42, orbstack: 27.75 },
    description: 'Create a Kubernetes cluster inside a CI job and wait for its first pod to start running. The job timed both steps together.',
  },
  {
    label: '30 replicas', unit: 's', sample: 'Median of 11 runs',
    values: { micropod: 1.57, 'docker-desktop': 1.29, orbstack: 1.90 },
    description: 'Deploy 30 replicas to a running three-node cluster. Docker Desktop reached the Kubernetes Available condition first by median time.',
  },
  {
    label: 'Idle CPU', unit: '%', sample: '4 × 90 s windows',
    values: { micropod: 16.9, 'docker-desktop': 19.4, orbstack: 10.9 },
    description: 'Host CPU use for one idle Kubernetes node, starting 30 s after it was ready. A full core counts as 100%.',
  },
  {
    label: 'Memory', unit: 'GiB', sample: '4 × 90 s windows',
    values: { micropod: 4.2, 'docker-desktop': 6.1, orbstack: 3.1 },
    description: 'Resident memory of each engine’s macOS processes with one idle node. This includes guest memory the VM touched and kept.',
  },
]

export function EnginePerformance() {
  const [selected, setSelected] = useState(workloads[0])
  const { unit, sample, values, description } = selected
  const maximum = Math.max(...Object.values(values))
  const timings = unit === 's'
  return (
    <div className={styles.performance} id="performance">
      <div role="group" aria-label="Choose performance benchmark">
        {workloads.map(workload => (
          <button key={workload.label} type="button" aria-pressed={selected === workload} onClick={() => setSelected(workload)}>
            {workload.label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className={styles.sample}>{sample} · Lower is better</div>
        <ul aria-label={selected.label}>
          {engines.map(engine => (
            <li key={engine.id}>
              <EngineLink engine={engine} />
              <span className={styles.track} aria-hidden="true">
                <span style={{ width: `${values[engine.id] / maximum * 100}%` }} />
              </span>
              <strong>{values[engine.id].toFixed(timings ? 2 : 1)}{unit === '%' ? '' : ' '}{unit}</strong>
            </li>
          ))}
        </ul>
        <p>{description}{' '}
          <a href={engineReport + (timings ? '.json' : '.md#idle-cost-best-effort')} target="_blank" rel="noreferrer">
            {timings ? 'See raw timings' : 'See sampling method'}
          </a>
        </p>
      </div>
    </div>
  )
}

function Change({ current, baseline, time, against }: { current: number; baseline: number; time: boolean; against?: string }) {
  const percent = Math.abs(current / baseline - 1) * 100
  const rounded = current < baseline && percent >= 99.5 ? '>99' : percent < 1 ? percent.toFixed(1) : Math.round(percent)
  return (
    <td className={styles.change} data-against={against} data-improved={current !== baseline && time === (current < baseline)}>
      {current === baseline ? 'Same median' : rounded + '% ' + (current < baseline ? 'less' : 'more') + (time ? ' time' : ' throughput')}
    </td>
  )
}

export function EngineComparison() {
  const [trial, setTrial] = useState(trials[0])
  return (
    <section className={styles.operations + ' ' + styles.matched} aria-labelledby="engine-comparison">
      <div className={styles.header}>
        <h2 id="engine-comparison">Micropod <i>vs</i> <span>Docker Desktop</span> <i>vs</i> OrbStack</h2>
        <div role="group" aria-label="Choose a workload">
          {trials.map(item => (
            <button key={item.label} type="button" aria-pressed={item === trial} onClick={() => setTrial(item)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className={styles.conditions}>{trial.conditions} Each engine had 8 vCPUs and 16 GiB on the same Apple M5 Max. Percentages show how much more or less time Micropod took than each engine.</p>
        <table aria-label={trial.label + ' median times'} aria-describedby="comparison-scale">
          <thead>
            <tr>
              <th scope="col">Operation</th>
              {engines.map(engine => <th key={engine.id} scope="col"><EngineLink engine={engine} version /></th>)}
              <th scope="col" className={styles.change}>vs Docker Desktop</th>
              <th scope="col" className={styles.change}>vs OrbStack</th>
            </tr>
          </thead>
          <tbody>
            {trial.rows.map(({ name, detail, seconds }) => (
              <tr key={name}>
                <th scope="row">{name}<small>{detail}</small></th>
                {seconds.map((value, i) => (
                  <td key={engines[i].id}>
                    {value.toFixed(2)} s
                    <span className={styles.track} aria-hidden="true">
                      <span style={{ width: value / Math.max(...seconds) * 100 + '%' }} />
                    </span>
                  </td>
                ))}
                <Change current={seconds[0]} baseline={seconds[1]} against="Docker Desktop" time />
                <Change current={seconds[0]} baseline={seconds[2]} against="OrbStack" time />
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.scale} id="comparison-scale">
          Shorter is faster. Each row has its own scale.
        </p>
        <p className={styles.method}>{trial.result}</p>
      </div>
      <div className={styles.result}>
        <a href={engineReport + '.json'} target="_blank" rel="noreferrer">Raw timings · 2 Dec 2026 <ArrowUpRight aria-hidden="true" size={15} /></a>
        <Link href={source} prefetch={false}>See all four engines and test setup</Link>
      </div>
    </section>
  )
}
