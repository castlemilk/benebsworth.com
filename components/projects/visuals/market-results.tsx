import { ProjectExplorer } from './project-explorer'
import styles from './market-results.module.css'

// Positions by trade date. Each label below the plot links to its daily report.
const dates = ['2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
const reports = 'https://shorted.com.au/market/'
const positions = [
  { code: 'PLS', company: 'PLS Group', values: [19.41, 11.38, 11.98, 10.87, 11.04, 11.33] },
  { code: 'LYC', company: 'Lynas Rare Earths', values: [15.52, 16.03, 16.23, 15.98, 15.99, 15.97] },
  { code: 'LOT', company: 'Lotus Resources', values: [16.99, 16.90, 16.83, 12.58, 12.37, 12.40] },
]

function TradingWeek({ values }: { values: number[] }) {
  // The x coordinates are trading sessions. All companies share the 10–20% range.
  const x = (i: number) => (i + .5) * 100 / dates.length
  const y = (pct: number) => (20 - pct) * 10
  const points = values.map((pct, i) => [x(i), y(pct)].join(',')).join(' ')
  return (
    <div className={styles.market}>
      <svg width="100%" height="153" aria-hidden="true">
        {[20, 15, 10].map(tick => (
          <g key={tick} transform={'translate(0 ' + y(tick) * 1.53 + ')'}>
            <line x2="100%" stroke="var(--border)" strokeDasharray="3 4" />
            <text x="0" y="-5">{tick}%</text>
          </g>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points={'0 100 ' + x(0) + ',100 ' + points + ' ' + x(values.length - 1) + ',100'} fill="var(--ink)" opacity=".09" />
          <polyline points={points} stroke="var(--ink)" strokeWidth="2.75" fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {values.map((pct, i) => <circle key={dates[i]} cx={x(i) + '%'} cy={y(pct) + '%'} r="4" fill="var(--ink)" stroke="var(--bg)" strokeWidth="1.5" />)}
      </svg>
      <ol aria-label="Daily short positions and source reports">
        {values.map((pct, i) => (
          <li key={dates[i]}>
            <a href={reports + dates[i]}>
              <time dateTime={dates[i]}>{new Date(dates[i]).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</time>
              <strong>{pct.toFixed(2)}%</strong>
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function MarketResults() {
  return (
    <ProjectExplorer id="short-positions" title="A week of short positions" context="ASIC snapshots · 27 Nov – 4 Dec 2026"
      views={positions.map(({ code, company, values }) => {
        const change = values[values.length - 1] - values[0]
        const moves = values.slice(1).map((v, i) => v - values[i])
        const biggest = moves.reduce((a, b) => Math.abs(a) > Math.abs(b) ? a : b)
        const day = new Date(dates[moves.indexOf(biggest) + 1]).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
        return {
          label: code,
          title: company + ' · share of issued stock reported short',
          graphic: <TradingWeek values={values} />,
          value: (change < 0 ? '−' : '+') + Math.abs(change).toFixed(2) + ' pp',
          caption: 'Weekly change in percentage points',
          explanation: 'The largest daily move was a ' + (biggest < 0 ? 'fall' : 'rise') + ' of ' + Math.abs(biggest).toFixed(2) + ' percentage points on ' + day + '. Each date links to the positions for that trading day. ASIC publishes the figures later.',
          source: ['Open the 4 December report', reports + dates[dates.length - 1]],
        }
      })} />
  )
}
