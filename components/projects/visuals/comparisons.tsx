'use client'

import { useState } from 'react'
import { fruits } from './food-data'
import styles from './comparisons.module.css'

function Choices({ label, options, selected, onSelect }: {
  label: string
  options: string[]
  selected: number
  onSelect: (index: number) => void
}) {
  return (
    <div role="group" aria-label={label}>
      {options.map((name, i) => (
        <button type="button" key={name} aria-pressed={selected === i} onClick={() => onSelect(i)}>{name}</button>
      ))}
    </div>
  )
}

// Each square is one request. Keep the simulated failures in the same places
// when replaying a stage so readers can compare the traffic splits.
const errorSlots = [2, 7, 13, 18, 20, 25, 29, 34, 41, 48, 53, 56, 60, 64, 71, 74, 79, 85, 88, 96]

export function CanarySplit() {
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<'healthy' | 'failing' | 'restored'>('healthy')
  const target = [10, 50, 100][step]
  const share = phase === 'restored' ? 0 : target
  const errors = phase === 'failing' ? errorSlots.filter(slot => slot < share) : []
  function selectStage(index: number) {
    setStep(index)
    setPhase('healthy')
  }
  function advance() {
    if (phase === 'healthy') setPhase('failing')
    else if (phase === 'failing') setPhase('restored')
    else selectStage(0)
  }
  return <>
    <Choices label="Canary traffic" options={['10%', '50%', '100%']} selected={phase === 'restored' ? -1 : step} onSelect={selectStage} />
    <div aria-hidden="true" className={styles.traffic}>
      {Array.from({ length: 100 }, (_, i) => (
        <i key={i} data-canary={i < share} data-error={errors.includes(i) || undefined} />
      ))}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <div className={styles.legend}><strong>Canary v2 · {share}%</strong><span>Stable v1 · {100 - share}%</span></div>
      <div className={styles.checks} data-failed={phase === 'failing'}>
        <span>Pods ready</span>
        <span>GET /checkout · {phase === 'failing' ? '503' : '200'}</span>
      </div>
      {phase === 'failing' && <p>
        <strong className={styles.errorCount}>{errors.length} of {share} v2 requests failed.</strong>{' '}
        Each × marks a 503 response. The pods are ready, but the failed HTTP check triggered automatic rollback.
      </p>}
      {phase === 'restored' && <p>
        Paprika rolled back at {target}%. Stable v1 now handles every request and the checkout check passes again.
      </p>}
      {phase === 'healthy' && <p>{[
        'Each square represents one request. Ten go to v2. Try the next stage or simulate a failed checkout check.',
        'Both versions serve equal traffic. Check the traces for slow requests before promoting v2.',
        'All traffic now goes to v2. The final health check passed.',
      ][step]}</p>}
    </div>
    <button type="button" className={styles.failCheck} onClick={advance}>
      {{ healthy: 'Fail HTTP check', failing: 'Show rollback', restored: 'Reset example' }[phase]}
    </button>
  </>
}

/** Error rates are relative to the control group, whose baseline is one. */
export function RolloutRisk() {
  const [exposure, setExposure] = useState(5)
  const relative = 1 + exposure / 100
  return <>
    <label className={styles.slider}>
      <span>New checkout</span><strong>{exposure}% of visitors</strong>
      <input type="range" min="1" max="100" value={exposure} aria-label="Visitors on new checkout"
        aria-valuetext={exposure + '%'} onChange={event => setExposure(Number(event.currentTarget.value))} />
    </label>
    <div className={styles.rates}>
      <Measure label="Original" value={1} unit="×" max={2} />
      <Measure label="New" value={2} unit="×" max={2} accent />
      <Measure label="Site-wide" value={relative} unit="×" max={2} />
    </div>
    <p aria-live="polite">The new checkout doubles the error rate. At {exposure}% exposure, the site-wide rate rises by {exposure}% if both groups make the same number of requests per visitor.</p>
  </>
}

function Measure({ label, value, unit, max, accent }: {
  label: string; value: number; unit: string; max: number; accent?: boolean
}) {
  return (
    <div className={styles.measure}>
      <span>{label}</span>
      <div aria-hidden="true"><i data-accent={accent} style={{ width: value / max * 100 + '%' }} /></div>
      <strong>{Number(value.toFixed(2))}{unit}</strong>
    </div>
  )
}

export function FoodLabels() {
  const [basis, setBasis] = useState(0)
  const [a, b] = fruits.map(({ fibre, grams }) => basis ? fibre * 100 / grams : fibre)
  return <>
    <Choices label="Comparison basis" options={['Per serving', 'Per 100 g']} selected={basis} onSelect={setBasis} />
    <div className={styles.rates}>
      <Measure label="Apple" value={a} unit=" g" max={5} accent />
      <Measure label="Banana" value={b} unit=" g" max={5} />
    </div>
    <p aria-live="polite">{basis
      ? 'The order reverses. At equal weight, the banana has about 0.3 g more fibre per 100 g.'
      : 'The apple has 2 g more fibre per serving. Its 242 g portion is nearly twice the size of the 126 g banana.'}</p>
  </>
}

export function PositionSlope() {
  const [company, setCompany] = useState(0)
  return <>
    <Choices label="Highlight a company" options={['Company A', 'Company B']} selected={company} onSelect={setCompany} />
    <div className={styles.slope} data-company={company} role="img"
      aria-label="Reported short positions over one month. Company A rises from 2% to 5%. Company B falls from 8% to 5%.">
      <div className={styles.axis}><span>A month ago</span><span>Today</span></div>
      <div className={styles.lines}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0H100 M0 50H100 M0 100H100" stroke="var(--border)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          <path className={styles.a} d="M0 100L100 50" vectorEffect="non-scaling-stroke" />
          <path className={styles.b} d="M0 0L100 50" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className={styles.a}>A · 2%</span>
        <span className={styles.b}>B · 8%</span>
        <strong>5%</strong>
      </div>
    </div>
    <p aria-live="polite">Company {company ? 'B fell' : 'A rose'} by 3 percentage points in a month. Today’s ranking puts the two companies level.</p>
  </>
}
