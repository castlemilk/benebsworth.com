'use client'

import { useState } from 'react'
import styles from './paths.module.css'

const routes = [
  { label: 'Docker request', source: 'Docker CLI', via: 'vsock', target: 'Shared VM',
    caption: 'The Mac forwards Docker requests over vsock to the container engine in a single Linux guest.' },
  { label: 'VM restore', source: 'Snapshot', via: 'APFS clone', target: 'Dedicated VM',
    caption: 'APFS lets a worker share the snapshot’s disk blocks until it writes its own changes.' },
]

export function VmDiagram() {
  const [active, setActive] = useState(0)
  return <>
    <div role="group" aria-label="Choose a Micropod path">
      {routes.map(({ label }, i) => (
        <button key={label} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>{label}</button>
      ))}
    </div>
    <div className={styles.layers}>
      <span>macOS host</span>
      {routes.map(({ source, via, target }, i) => (
        <div key={source} className={styles.route} data-active={active === i}>
          <strong>{source}</strong>
          <div>
            <svg width="100%" height="60" aria-hidden="true">
              <svg viewBox="0 0 100 60" preserveAspectRatio="none">
                <path d="M50 4 C50 17 10 8 10 29 S50 41 50 55" vectorEffect="non-scaling-stroke" />
              </svg>
              <circle cx="50%" cy="4" r="3" fill="currentColor" />
              <svg x="50%" y="48" overflow="visible"><path d="M-5 2 L0 8 L5 2" /></svg>
            </svg>
            {via}
          </div>
          <strong>{target}</strong>
        </div>
      ))}
      <span>Linux guests</span>
    </div>
    <p className={styles.caption} aria-live="polite">{routes[active].caption}</p>
  </>
}

const connections = [
  { name: 'SQLite', x: 18, y: 24, bend: '34 47 34 24', evidence: 'Loom queries SQLite through WebAssembly to fetch just the neighbourhood you open.' },
  { name: 'WebGL2', x: 80, y: 19, bend: '53 31 65 19', evidence: 'Loom uses WebGL2 to draw the nodes and links you see on the map.' },
  { name: 'Studio', x: 22, y: 81, bend: '47 70 38 81', evidence: 'Studio sends the same commands as the editor API when you draw nodes and connect them.' },
  { name: 'TypeScript', x: 82, y: 75, bend: '68 54 63 75', evidence: 'Studio can export the graph as a TypeScript project you can embed in an application.' },
]

export function GraphDiagram() {
  const [active, setActive] = useState(0)
  return <>
    <div className={styles.graph} role="region" aria-label="Explore a connection to Loom">
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {connections.map(({ name, x, y, bend }, i) => (
          <path key={name} d={`M50 50 C${bend} ${x} ${y}`} vectorEffect="non-scaling-stroke" data-active={active === i} />
        ))}
      </svg>
      <strong>Loom</strong>
      {connections.map(({ name, x, y }, i) => (
        <button key={name} type="button" style={{ left: `${x}%`, top: `${y}%` }}
          aria-pressed={active === i} onClick={() => setActive(i)}>
          <span data-above={y < 50}>{name}</span>
        </button>
      ))}
    </div>
    <p className={styles.caption} aria-live="polite">{connections[active].evidence}</p>
  </>
}

const outcomes = [
  { label: 'Finished', caption: 'Both check-ins arrived. The refresh finished five minutes before its deadline.' },
  { label: 'No start', caption: 'The page still responds, but the refresh missed its start check-in. Check the scheduler first.' },
  { label: 'Stuck', caption: 'The refresh started at 09:00. By 09:10 the finish check-in was overdue, even though the page still responded.' },
]

export function JobTimeline() {
  const [active, setActive] = useState(0)
  const started = active !== 1
  const finished = active === 0
  return <>
    <div role="group" aria-label="Choose a job outcome">
      {outcomes.map(({ label }, i) => (
        <button key={label} type="button" aria-pressed={i === active} onClick={() => setActive(i)}>{label}</button>
      ))}
    </div>
    <div className={styles.timeline}>
      <div><strong>Page checks</strong><span>HTTP 200</span></div>
      <svg width="100%" height="35" aria-hidden="true">
        <line x2="100%" y1="15" y2="15" stroke="currentColor" />
        {Array.from({ length: 11 }, (_, i) => <circle key={i} cx={`${i * 10}%`} cy="15" r="3.5" fill="currentColor" />)}
      </svg>
      <div><strong>Example refresh</strong><span>{outcomes[active].label}</span></div>
      <svg width="100%" height="80" role="img" aria-label={`Example refresh due at 09:00, deadline 09:10. ${finished ? 'Finished at 09:05.' : started ? 'Started but did not finish.' : 'No start check-in.'}`}>
        <line x2="100%" y1="39" y2="39" stroke="var(--muted)" strokeDasharray="3 4" />
        {started && <line x2={finished ? '50%' : '100%'} y1="39" y2="39" stroke="currentColor" strokeWidth="5" />}
        <circle cy="39" r="5" stroke="currentColor" strokeWidth="2" fill={started ? 'currentColor' : 'var(--bg)'} />
        {finished && <circle cx="50%" cy="39" r="6" fill="currentColor" />}
        <line x1="100%" x2="100%" y1="29" y2="49" stroke="var(--fg)" strokeWidth="2" />
        <text x="0" y="21">{started ? 'Start' : 'Missed'}</text>
        {finished && <text x="50%" y="21" textAnchor="middle">Finish</text>}
        <text x="100%" y="21" textAnchor="end">Deadline</text>
        {['09:00', '09:05', '09:10'].map((time, i) => (
          <text key={time} x={`${i * 50}%`} y="68" textAnchor={(['start', 'middle', 'end'] as const)[i]}>{time}</text>
        ))}
      </svg>
    </div>
    <p className={styles.caption} aria-live="polite">{outcomes[active].caption}</p>
  </>
}
