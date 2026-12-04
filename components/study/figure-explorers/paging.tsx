'use client'

import { useState } from 'react'
import { pageWrite } from '@/lib/study/figure-models'
import styles from './styles.module.css'

export default function PagingExplorer() {
  const [position, setPosition] = useState(9)
  const write = pageWrite(position)
  return <section className={styles.panel} aria-label="KV block allocator">
    <div className={styles.heading}><h4>Write one token</h4><span>4 slots per block</span></div>
    <div className={styles.pages}>
      <div className={styles.pageRow} aria-hidden="true"><span>Logical</span><span>Physical</span><span>Token positions</span></div>
      {write.pages.map(page => <div className={styles.pageRow} key={page.physical}>
        <span>L{page.logical}</span><strong>#{page.physical}</strong>
        <div className={styles.slots}>{page.tokens.map((token, slot) =>
          <span key={slot} className={token === position ? styles.fresh : token === null ? styles.empty : styles.filled}
            aria-label={token === null ? 'Free slot' : `Token ${token}`}>{token ?? '·'}</span>)}</div>
      </div>)}
    </div>
    <p role="status">Position {position} → block {write.physical}, slot {write.slot}. {write.allocated} blocks allocated · {write.freeSlots} free tail slots.</p>
    <div className={styles.actions}>
      <button disabled={position === 12} onClick={() => setPosition(p => Math.min(12, p + 1))}>{position === 12 ? 'Token 12 written' : `Append token ${position + 1}`}</button>
      <button disabled={position === 9} onClick={() => setPosition(9)}>Reset writes</button>
    </div>
  </section>
}
