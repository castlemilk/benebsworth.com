'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Play } from 'lucide-react'
import { evaluateFlag } from '@/vendor/flaggr-evaluator'
import { createVisitors, measureLocalFlags, scenarios } from './flaggr-eval'
import styles from './flaggr.module.css'

const format = new Intl.NumberFormat('en-AU')
const rates = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 })
const go = scenarios.map(item => item.ns)
const details = [
  'With no rules, checkout-v2 returns its default value of false for everyone.',
  'Every test visitor has an Australian account on the Pro plan. Both conditions match.',
  'Both conditions match. Flaggr then uses the visitor key to assign a stable 5% rollout.',
  'Flaggr uses the visitor key to choose between two equally weighted variants.',
]

function duration(ns: number) {
  return ns >= 1000 ? rates.format(ns / 1000) + ' µs' : ns.toFixed(1) + ' ns'
}

function throughput(ns: number) {
  const rate = 1e9 / ns
  return rate >= 1e6 ? (rate / 1e6).toFixed(2) + 'M' : format.format(Math.round(rate))
}

function assignmentMap(index: number) {
  const config = scenarios[index].config
  const cells: string[] = []
  for (const [i, visitor] of createVisitors().entries()) {
    if (evaluateFlag(config, visitor).value === true) {
      cells.push('M' + (i % 64) + ' ' + Math.floor(i / 64) + 'h.7')
    }
  }
  return { d: cells.join(''), count: cells.length }
}

const grid = Array.from({ length: 64 }, (_, row) => 'M0 ' + row + 'h64').join('')

export function FlaggrPerformance({ report = '/projects/flaggr-benchmark.txt' }: { report?: string }) {
  const [selected, setSelected] = useState(2)
  const [timing, setTiming] = useState(false)
  const [local, setLocal] = useState<number[] | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const run = useRef<AbortController | null>(null)
  useEffect(() => () => run.current?.abort(), [])
  const busy = progress !== null
  const times = local ?? go
  const values = times.map(ns => timing ? ns : 1e9 / ns)
  const map = useMemo(() => assignmentMap(selected), [selected])
  const text = timing ? duration : throughput

  async function benchmark() {
    if (run.current) return
    const controller = new AbortController()
    run.current = controller
    setProgress(0)
    setError(false)
    try {
      const result = await measureLocalFlags(controller.signal, setProgress)
      if (!controller.signal.aborted) setLocal(result)
    } catch {
      if (!controller.signal.aborted) setError(true)
    } finally {
      run.current = null
      if (!controller.signal.aborted) setProgress(null)
    }
  }

  return (
    <section className={styles.section} aria-labelledby="flag-performance">
      <div className={styles.head}>
        <div><p>Local evaluation · Benchmark</p><h2 id="flag-performance">How fast is a flag check?</h2></div>
        <div className={styles.picker} role="group" aria-label="Evaluation metric">
          <button type="button" aria-pressed={!timing} onClick={() => setTiming(false)}>Evaluations / sec</button>
          <button type="button" aria-pressed={timing} onClick={() => setTiming(true)}>Time per flag</button>
        </div>
      </div>
      <div className={styles.performance}>
        <div>
          <div className={styles.source} aria-live="polite">
            <strong>{local ? 'TypeScript · This browser' : 'Go · Apple M2 Max'}</strong>
            <span>{timing ? 'Shorter is faster' : 'Longer is faster'}</span>
          </div>
          <div className={styles.bars} role="group" aria-label="Choose a targeting rule">
            {scenarios.map(({ label }, i) => (
              <button type="button" key={label} aria-pressed={selected === i} onClick={() => setSelected(i)}
                aria-label={label + ', ' + text(times[i]) + (timing ? ' per evaluation' : ' evaluations per second')}>
                <span>{label}</span><b>{text(times[i])}</b>
                <i><span style={{ width: values[i] / Math.max(...values) * 100 + '%' }} /></i>
              </button>
            ))}
          </div>
          <div className={styles.tools}>
            <button type="button" onClick={benchmark} disabled={busy}>
              <Play size={15} aria-hidden="true" />
              {busy ? 'Running ' + progress + ' / 7' : local ? 'Run again' : 'Run in this browser'}
            </button>
            {local && <button type="button" disabled={busy} onClick={() => setLocal(null)}>Show Go results</button>}
            <a download="flaggr-benchmark.txt" href={report}><Download size={15} aria-hidden="true" />Go results &amp; code</a>
          </div>
          {error && <p role="alert">This run couldn’t be verified. The chart still shows the previous measurements.</p>}
        </div>
        <div className={styles.assignments} aria-live="polite">
          <svg viewBox="-.15 -.5 64 64" role="img" aria-label={format.format(map.count) + ' of 4,096 visitors assigned to the new checkout'}>
            <path d={grid} strokeDasharray=".7 .3" />
            <path d={map.d} />
          </svg>
          <div>
            <code>checkout-v2</code>
            <strong>{format.format(map.count)} <small>/ 4,096</small></strong>
            <span>visitors on the new checkout</span>
            <p>{details[selected]}</p>
          </div>
        </div>
      </div>
      <div className={styles.method}>
        <p>{scenarios[selected].label} · {duration(times[selected])} per evaluation · {throughput(times[selected])} evaluations/sec</p>
        <p>{local ? 'Flaggr’s TypeScript evaluator ran seven timed passes of 32,768 decisions in this browser after warm-up.'
          : 'Go 1.27.4, one worker, seven runs per rule. Run the TypeScript version here with the same 4,096 synthetic visitor keys.'}
          {' '}The chart uses the median time per decision across runs. Timing excludes configuration sync, network calls and analytics.</p>
      </div>
    </section>
  )
}
