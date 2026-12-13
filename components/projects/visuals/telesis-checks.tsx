'use client'

import { useState } from 'react'
import { ArrowUpRight, Check, Globe, MonitorPlay, Radio, ShieldCheck, X } from 'lucide-react'
import styles from './telesis-checks.module.css'

const cases = [
  {
    label: 'HTTP', icon: Globe, url: '/products/uptime', heading: 'A 200 response can hide a failure',
    detail: 'Check the response body as well as the status code. Here the checkout API still answers requests, but its payment dependency reports a degraded state.',
    title: 'GET /checkout/health', start: 9, recovered: 11, failure: 'Body mismatch', success: 'Checks passed',
    rows: [['HTTP status', '200 OK', '200 OK'], ['Expected body text', 'healthy', 'healthy'], ['Received body text', 'degraded', 'healthy']],
  },
  {
    label: 'gRPC', icon: Radio, url: '/docs/api', heading: 'Follow a check as its status changes',
    detail: 'Subscribe to the checkout service over gRPC. Telesis streams check results, status changes and alerts to the dashboard. The bars show the underlying HTTP check.',
    title: 'StreamCheckResults', start: 9, recovered: 11, failure: 'Failure reported', success: 'Success reported',
    rows: [['Service filter', 'checkout', 'checkout'], ['Event', 'RESULT', 'RESULT'], ['HTTP check result', 'FAILURE', 'SUCCESS']],
  },
  {
    label: 'Playwright', icon: MonitorPlay, url: '/products/playwright', heading: 'Can a customer reach checkout?',
    detail: 'Run a Playwright script in a sandbox. It adds an item to the basket, opens checkout and waits for the payment form. The final assertion catches a broken page even when the API is healthy.',
    title: 'Basket → Checkout', start: 14, recovered: 16, failure: 'Assertion failed', success: 'Journey passed',
    rows: [['Add item to basket', 'Added', 'Added'], ['Click Checkout', 'Clicked', 'Clicked'], ['Payment form visible', 'Timed out', 'Visible']],
  },
  {
    label: 'Endpoint security', icon: ShieldCheck, url: '/products/security', heading: 'Catch a missing security header',
    detail: 'Check the certificate chain, expiry and security headers on the public endpoint. In this example a release drops the Content-Security-Policy header. Restoring it clears the finding.',
    title: 'checkout.example', start: 17, recovered: 20, failure: 'Header missing', success: 'Checks passed',
    rows: [['Certificate chain', 'Valid', 'Valid'], ['HSTS', 'Present', 'Present'], ['Content-Security-Policy', 'Missing', 'Present']],
  },
] as const

const hours = Array.from({ length: 24 }, (_, hour) => hour)
const clock = (hour: number) => String(hour).padStart(2, '0') + ':00'

export function TelesisChecks() {
  const [current, setCurrent] = useState(0)
  const example = cases[current]
  const [selected, setSelected] = useState<number>(example.start)
  const fails = (hour: number) => hour >= example.start && hour < example.recovered
  const failed = fails(selected)
  const outcome = failed ? example.failure : example.success
  return (
    <section className={styles.showcase} aria-labelledby="telesis-checks">
      <p>Interactive example · Checkout service</p>
      <h2 id="telesis-checks">What broke at checkout?</h2>
      <div role="group" aria-label="Telesis features" className={styles.tabs}>
        {cases.map(({ label, icon: Icon, start }, index) => (
          <button type="button" key={label} aria-pressed={current === index}
            onClick={() => { setCurrent(index); setSelected(start) }}>
            <Icon size={18} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className={styles.layout}>
        <div className={styles.copy}>
          <strong>{example.heading}</strong>
          <p>{example.detail}</p>
          <a href={'https://telesis.dev' + example.url}>
            {current === 1 ? 'Telesis API reference' : 'Explore ' + example.label + ' monitoring'}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div className={styles.demo}>
          <div className={styles.heading}><span>Simulated day · UTC</span><span>Select an hour</span></div>
          <div className={styles.hours} role="group" aria-label="Simulated hourly results">
            {hours.map(hour => (
              <button key={hour} type="button" data-failed={fails(hour)} aria-pressed={hour === selected}
                aria-label={clock(hour) + ' UTC · ' + (fails(hour) ? example.failure : example.success)}
                tabIndex={hour === selected ? 0 : -1} onClick={() => setSelected(hour)}
                onKeyDown={event => {
                  const next = event.key === 'ArrowRight' ? Math.min(23, hour + 1)
                    : event.key === 'ArrowLeft' ? Math.max(0, hour - 1)
                    : event.key === 'Home' ? 0 : event.key === 'End' ? 23 : null
                  if (next === null) return
                  event.preventDefault()
                  setSelected(next)
                  const button = event.currentTarget.parentElement!.children[next] as HTMLButtonElement
                  button.focus()
                }} />
            ))}
          </div>
          <div className={styles.axis} aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
          <div aria-live="polite" aria-atomic="true">
            <div className={styles.result}>
              <code>{example.title}</code><strong data-failed={failed}>{clock(selected)} · {outcome}</strong>
            </div>
            <ul>
              {example.rows.map(([label, error, success]) => {
                const problem = failed && error !== success
                const Icon = problem ? X : Check
                return (
                  <li key={label}>
                    <span>{label}</span>
                    <b data-failed={problem}>{problem ? error : success}<Icon size={16} aria-hidden="true" /></b>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
