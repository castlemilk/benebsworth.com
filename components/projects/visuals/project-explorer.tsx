import { Fragment, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import styles from './project-explorer.module.css'

type View = {
  label: string
  title: string
  graphic: ReactNode
  value: string
  caption: string
  explanation: string
  source?: readonly [label: string, href: string]
}

// Native radio groups keep the charts usable before hydration and offline.
export function ProjectExplorer({ id, title, context, views }: {
  id: string
  title: string
  context: string
  views: View[]
}) {
  return (
    <section className={styles.explorer} data-project-explorer={id} aria-labelledby={id}>
      <div className={styles.heading}>
        <p>{context}</p>
        <h2 id={id}>{title}</h2>
      </div>
      <div className={styles.choices} role="group" aria-labelledby={id}>
        {views.map(({ label, graphic, title: chartTitle, value, caption, explanation, source }, index) => {
          const control = id + '-' + index
          return (
            <Fragment key={label}>
              <input type="radio" name={id} value={label} id={control} defaultChecked={index === 0} aria-controls={control + '-view'} />
              <label htmlFor={control}>{label}</label>
              <div className={styles.panel} id={control + '-view'} role="group" aria-label={chartTitle}>
                <div className={styles.chart}>
                  <p>{chartTitle}</p>
                  {graphic}
                </div>
                <div className={styles.reading}>
                  <strong>{value}</strong>
                  <span>{caption}</span>
                  <p>{explanation}</p>
                  {source && <a href={source[1]}>{source[0]}<ArrowUpRight size={15} aria-hidden="true" /></a>}
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>
    </section>
  )
}

type Row = [label: string, value: number, link?: string, icon?: string]
export function Bars({ rows, unit = '', digits = 0, max, highlight = 0 }: {
  rows: Row[]
  unit?: string
  digits?: number
  max?: number
  highlight?: number
}) {
  const limit = max ?? Math.max(...rows.map(([, value]) => value), Number.EPSILON)
  const format = new Intl.NumberFormat('en-AU', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return (
    <ul className={styles.bars}>
      {rows.map(([name, value, href, icon], i) => (
        <li key={name} data-highlight={i === highlight}>
          <span>
            {icon && <img src={icon} width={22} height={22} alt="" />}
            {href ? <a href={href}>{name}<ArrowUpRight size={14} aria-hidden="true" /></a> : name}
          </span>
          <strong>{format.format(value)}{unit}</strong>
          <div aria-hidden="true"><span style={{ width: value / limit * 100 + '%' }} /></div>
        </li>
      ))}
    </ul>
  )
}
