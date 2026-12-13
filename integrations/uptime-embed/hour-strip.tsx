'use client'

import { useState } from 'react'
import { hourlySlots } from './hourly'
import type { Reading } from './quick-check'
import styles from './uptime-checks.module.css'

const when = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
})

function describe({ start, reading }: ReturnType<typeof hourlySlots>[number]) {
  const time = when.format(start) + ' UTC'
  if (!reading) return time + ' · No data'
  const state = reading.status === 'up' ? 'Up' : reading.status === 'timeout' ? 'Timeout' : 'Failed'
  return time + ' · ' + state + (reading.http ? ' ' + reading.http : '') + (reading.ms != null ? ' · ' + reading.ms + ' ms' : '')
}

export function HourStrip({ label, path, observations, end }: {
  label: string; path: string; observations: readonly Reading[]; end: number
}) {
  const slots = hourlySlots(observations, path, end)
  const [active, setActive] = useState<number | null>(null)
  return (
    <div className={styles.strip} onMouseLeave={() => setActive(null)}>
      <div className={styles.bar} role="group" aria-label={label + ' hourly status'}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(null) }}
        onKeyDown={event => {
          const index = active ?? 23
          const next = event.key === 'ArrowLeft' ? Math.max(0, index - 1)
            : event.key === 'ArrowRight' ? Math.min(23, index + 1)
            : event.key === 'Home' ? 0 : event.key === 'End' ? 23 : null
          if (next === null) return
          event.preventDefault()
          const target = event.currentTarget.children[next] as HTMLButtonElement
          target.focus()
        }}>
        {slots.map((slot, index) => (
          <button type="button" key={index} data-sample={slot.reading?.status ?? 'unavailable'}
            aria-label={describe(slot)} tabIndex={index === (active ?? 23) ? 0 : -1}
            onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)}
            onClick={() => setActive(index)} data-active={active === index} />
        ))}
      </div>
      <div className={styles.axis}>
        {active == null ? <><span>{when.format(slots[0].start)}</span><span>{when.format(end)} UTC</span></>
          : <span>{describe(slots[active])}</span>}
      </div>
    </div>
  )
}
