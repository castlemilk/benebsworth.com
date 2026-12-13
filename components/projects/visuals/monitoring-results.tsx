import type { ComponentProps } from 'react'
import { ProjectExplorer } from './project-explorer'
import styles from './monitoring-results.module.css'

type View = ComponentProps<typeof ProjectExplorer>['views'][number]

function flagView(flags: 100 | 50 | 10): View {
  const paths = [
    ['Uncached remote', flags],
    ['One batch', 1],
    ['Local', 0],
  ] as const
  return {
    label: flags + ' flags',
    title: 'Each filled dot represents one evaluation request',
    graphic: (
      <ul className={styles.requests}>
        {paths.map(([name, count]) => (
          <li key={name}>
            <span>{name}</span>
            <div aria-hidden="true" className={styles.matrix}>
              {/* Fill whole rows of ten for remote calls, one cell for the batch. */}
              <div style={{ clipPath: count === 1 ? 'inset(0 90% 90% 0)' : `inset(0 0 ${100 - count}% 0)` }} />
            </div>
            <strong>{count} {count === 1 ? 'request' : 'requests'}</strong>
          </li>
        ))}
      </ul>
    ),
    value: (flags - 1) / flags * 100 + '%',
    caption: 'fewer requests with batching',
    explanation: 'For one user, a batch can evaluate up to 100 flags in one call. After the SDK downloads the configuration, it can evaluate these flags locally. This example excludes cohort and existence rules, which require a server call.',
    source: ['How Flaggr evaluates flags', 'https://flaggr.dev/docs/guides/performance'],
  }
}

export function FlagResults() {
  return (
    <ProjectExplorer
      id="flag-requests"
      title="How many calls reach Flaggr?"
      context="Calculated example · Flag evaluation"
      views={[flagView(100), flagView(50), flagView(10)]}
    />
  )
}

const intervals = [
  { seconds: 30, label: '30 sec', duration: '30 seconds' },
  { seconds: 60, label: '1 min', duration: 'minute' },
  { seconds: 300, label: '5 min', duration: 'five minutes' },
] as const

function intervalView(selected: typeof intervals[number]): View {
  const checks = 30 * 24 * 60 * 60 / selected.seconds
  return {
    label: selected.label,
    title: 'Scheduled HTTP checks over ten minutes',
    graphic: (
      <div className={styles.timeline}>
        <ul>
          {intervals.map(({ seconds, duration }) => {
            const count = 600 / seconds
            return (
              <li key={seconds} data-selected={selected.seconds === seconds}>
                <span>Every {duration}</span>
                <strong>{count} checks</strong>
                <div className={styles.ticks} aria-hidden="true">
                  {Array.from({ length: count }, (_, i) => <i key={i} style={{ left: i / count * 100 + '%' }} />)}
                </div>
              </li>
            )
          })}
        </ul>
        <div className={styles.axis} aria-hidden="true"><span>0 min</span><span>5 min</span><span>10 min</span></div>
      </div>
    ),
    value: checks.toLocaleString('en-AU'),
    caption: 'scheduled checks in 30 days',
    explanation: `One location checks one endpoint every ${selected.duration}, without retries. If an outage starts just after a check, it can go unnoticed until the next one. Timeouts and alert rules can delay notification further.`,
    source: ['Compare Telesis monitoring intervals', 'https://telesis.dev/'],
  }
}

export function TelesisResults() {
  return (
    <ProjectExplorer
      id="monitor-frequency"
      title="How often should a service be checked?"
      context="Calculated example · One endpoint"
      views={[intervalView(intervals[0]), intervalView(intervals[1]), intervalView(intervals[2])]}
    />
  )
}
