'use client'

import Link from 'next/link'
import { useState } from 'react'
import styles from './benchmarks.module.css'

type Benchmark = {
  label: string
  unit: 'MiB/s' | 'ms' | 'MiB' | 's'
  digits?: number
  rows: [label: string, value: number][]
  takeaway: string
  source: string
}

const flamecharts = '/blog/flamechart-driven-micropod-optimizations/'
const rig = 'https://github.com/castlemilk/micropod/blob/c74ac95f337e366941f179834f2d196453c319a5/docs/benchmarks/2026-11-20/gamma-ci-worker.md'

const benchmarks: Record<'micropod' | 'cuttlefish', Benchmark[]> = {
  micropod: [
    {
      label: 'Network',
      unit: 'MiB/s',
      rows: [['v0.21.0', 1890.9], ['Round 1', 4580.5], ['Round 2', 8527.2]],
      takeaway: 'With two uploads and two downloads running together, total eth0 throughput reached 4.51× the baseline.',
      source: flamecharts + '#all-verified-numbers-at-a-glance',
    },
    {
      label: 'Linux boot',
      unit: 'ms',
      rows: [['v0.20.0', 126.67], ['Optimised', 98.36]],
      takeaway: 'Batching console writes and mapping the kernel into memory cut median cold boot time by 22.3% across five quiet runs.',
      source: '/blog/sub-100ms-linux-vms-and-vmm-performance/#faster-sandboxes-and-persistent-linux-vms',
    },
    {
      label: 'APFS',
      unit: 'MiB',
      rows: [['Standard unpack', 2049], ['Sparse unpack', 64.1]],
      takeaway: 'Only 64 MiB of the 2 GiB image held files. Skipping zero blocks reduced physical space on APFS by 96.9%.',
      source: flamecharts + '#stopping-32x-apfs-disk-inflation-and-fseventsd-churn',
    },
  ],
  cuttlefish: [
    {
      label: 'npm × 16',
      unit: 's', digits: 3,
      rows: [['GitHub Actions · Docker', 4.183], ['Mac · OrbStack', 3.870], ['Mac · Micropod', 1.896]],
      takeaway: 'Sixteen offline npm jobs finished in 2.287 fewer seconds on Micropod than on GitHub. Each container had a fresh workspace and a seeded cache.',
      source: rig + '#offline-npm-and-go',
    },
    {
      label: 'Go × 16',
      unit: 's', digits: 3,
      rows: [['GitHub Actions · Docker', 2.684], ['Mac · OrbStack', 3.025], ['Mac · Micropod', 1.442]],
      takeaway: 'The warm Go builds verified their output without invoking the compiler. Each container had one CPU and 1 GiB of memory.',
      source: rig + '#offline-npm-and-go',
    },
    {
      label: 'Launch × 16',
      unit: 'ms', digits: 0,
      rows: [['GitHub Actions · Docker', 561], ['Mac · OrbStack', 2746], ['Mac · Micropod', 322]],
      takeaway: 'All 16 Alpine containers started and exited. The timer ran from the first client invocation until the last client exited.',
      source: rig + '#warm-launch-and-exit',
    },
    {
      label: 'Full CI',
      unit: 's',
      rows: [['GitHub Actions · Docker', 12.24], ['Mac · OrbStack', 21.66], ['Mac · Micropod', 13.02]],
      takeaway: 'GitHub led across three warm runs. Go and Node ran in parallel, with race checks, a PostgreSQL integration test and a Node rebuild after an edit.',
      source: rig + '#complete-ci-pipeline',
    },
  ],
}

export function Benchmarks({ project }: { project: keyof typeof benchmarks }) {
  const [selected, setSelected] = useState(0)
  const options = benchmarks[project]
  const { rows, unit, takeaway, source } = options[selected]
  const maximum = Math.max(...rows.map(([, value]) => value))
  const digits = options[selected].digits ?? (unit === 'MiB/s' || unit === 'MiB' ? 1 : 2)
  const format = new Intl.NumberFormat('en-AU', { minimumFractionDigits: digits, maximumFractionDigits: digits })

  return (
    <>
      <div role="group" aria-label="Choose benchmark">
        {options.map(({ label }, index) => (
          <button key={label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <ul className={styles.chart}>
          {rows.map(([label, value]) => (
            <li key={label}>
              <span>{label}</span>
              <strong>{format.format(value)}&nbsp;{unit}</strong>
              <span className={styles.track} aria-hidden="true">
                <span style={{ width: `${100 * value / maximum}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className={styles.caption}>
          {takeaway} <Link href={source} prefetch={false}>See measurements</Link>
        </p>
      </div>
    </>
  )
}
