'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import styles from './flaggr.module.css'

// Illustrative browser sessions for the benchmark's checkout-v2 cohort.
// Percentiles are per-segment fixtures. Rates are always calculated from counts.
const mobile = { sessions: [1943, 105], orders: [1360, 53], errors: [25, 4] }
const desktop = { sessions: [1945, 103], orders: [1492, 79], errors: [12, 0] }
const total = (key: keyof typeof mobile) => mobile[key].map((n, i) => n + desktop[key][i])
const segments = [
  { label: 'All devices', sessions: total('sessions'), orders: total('orders'), errors: total('errors'),
    lcp: [1820, 2440], inp: [128, 286], cls: [0.04, 0.09] },
  { label: 'Mobile', ...mobile, lcp: [2030, 2980], inp: [154, 354], cls: [0.06, 0.12] },
  { label: 'Desktop', ...desktop, lcp: [1240, 1270], inp: [92, 97], cls: [0.02, 0.02] },
]
const metrics = [
  { key: 'lcp', label: 'LCP', title: 'Largest Contentful Paint', detail: 'Time until the largest visible element renders.' },
  { key: 'inp', label: 'INP', title: 'Interaction to Next Paint', detail: 'Time from an interaction to the next frame the browser paints.' },
  { key: 'cls', label: 'CLS', title: 'Cumulative Layout Shift', detail: 'How much the page moves unexpectedly during a visit.' },
  { key: 'errors', label: 'JS errors', title: 'Sessions with an error', detail: 'Share of checkout sessions with at least one JavaScript error.' },
  { key: 'orders', label: 'Conversion', title: 'Checkout completion', detail: 'Share of checkout sessions that ended in a completed order.' },
] as const

type Key = typeof metrics[number]['key']
const insights: Record<Key, string> = {
  lcp: 'The largest visible element takes an extra 950 ms to appear on mobile, compared with 30 ms on desktop. Start by checking which element loads last on a phone.',
  inp: 'On mobile, the new checkout takes an extra 200 ms to respond at the 75th percentile. The desktop difference is just 5 ms. Compare conversion before widening the rollout.',
  cls: 'Layout shift doubles on mobile and stays flat on desktop. Check whether the payment form moves as images or validation messages appear.',
  errors: 'All four sessions with JavaScript errors on the new checkout were on mobile. Reproduce the checkout on a phone before expanding the rollout.',
  orders: 'On mobile, 53 of 105 shoppers completed the new checkout. That’s a drop of 19.52 percentage points against the original. Desktop completion barely changed.',
}
const counts = new Intl.NumberFormat('en-AU')
const isRate = (key: Key) => key === 'orders' || key === 'errors'

function format(key: Key, value: number, delta = false) {
  switch (key) {
    case 'lcp': return (value / 1000).toFixed(2) + ' s'
    case 'inp': return value + ' ms'
    case 'cls': return value.toFixed(2)
    default: return value.toFixed(2) + (delta ? ' pp' : '%')
  }
}

export function FlaggrAnalytics({ logoSrc = '/projects/flaggr.svg' }: { logoSrc?: string }) {
  const [device, setDevice] = useState(0)
  const [selected, setSelected] = useState(1)
  const group = segments[device]
  const metric = metrics[selected]
  function values(key: Key) {
    return group[key].map((n, index) => isRate(key) ? n * 100 / group.sessions[index] : n)
  }
  const pair = values(metric.key)
  const change = pair[1] - pair[0]
  const domain = metric.key === 'orders' ? 100 : Math.max(...pair)
  const worse = metric.key === 'orders' ? change < 0 : change > 0
  const difference = change === 0 ? 'No change' : (change > 0 ? '+' : '−') + format(metric.key, Math.abs(change), true)
  return (
    <section className={styles.section} aria-labelledby="flag-browser-analytics">
      <div className={styles.head}>
        <div><p>Browser analytics · Simulated 5% rollout</p><h2 id="flag-browser-analytics">What changed for shoppers?</h2></div>
        <div className={styles.picker} role="group" aria-label="Device type">
          {segments.map(({ label }, i) => (
            <button key={label} type="button" aria-pressed={device === i} onClick={() => setDevice(i)}>{label}</button>
          ))}
        </div>
      </div>
      <div className={styles.console}>
        <div className={styles.topline}>
          <div className={styles.product}>
            <img width={26} height={26} src={logoSrc} alt="" /><strong>Flaggr</strong>
            <code>checkout-v2</code>
          </div>
          <span>New checkout · {group.sessions[1]} of {counts.format(group.sessions[0] + group.sessions[1])} sessions</span>
        </div>
        <div className={styles.metrics} role="group" aria-label="New checkout metrics">
          {metrics.map(({ key, label }, i) => (
            <button type="button" key={key} aria-pressed={selected === i} onClick={() => setSelected(i)}>
              <span>{label}{!isRate(key) && ' · p75'}</span>
              <strong>{format(key, values(key)[1])}</strong>
            </button>
          ))}
        </div>
        <div className={styles.cardBody} aria-live="polite" aria-atomic="true">
          <div className={styles.comparison}>
            <strong>{metric.title}{!isRate(metric.key) && ' · p75'}</strong>
            {pair.map((value, i) => (
              <div key={i}>
                <span>{i ? 'New checkout' : 'Original'} <small>{counts.format(group.sessions[i])} sessions</small></span>
                <b>{format(metric.key, value)}</b>
                <i><span style={{ width: value / domain * 100 + '%' }} /></i>
              </div>
            ))}
          </div>
          <div className={styles.delta} data-worse={worse}>
            <strong>{difference}</strong>
            <span>{isRate(metric.key) ? 'Percentage point difference' : 'Difference at the 75th percentile'}</span>
            <p>{metric.detail} {metric.key === 'orders' ? 'Higher' : 'Lower'} is better.</p>
          </div>
        </div>
      </div>
      <div className={styles.insight}>
        <p>{insights[metric.key]}</p>
        <a href="https://flaggr.dev/docs/guides/browser-analytics">Browser analytics guide <ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>
    </section>
  )
}
