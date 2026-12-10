'use client'

import dynamic from 'next/dynamic'
import * as React from 'react'
import type { KnowledgeGraph } from '@/lib/knowledge/graph'
import { KnowledgeBootConstellation } from './knowledge-boot-constellation'
import './knowledge-console.css'

const BOOT_LINES = [
  'powering the phosphor map',
  'linking posts, labs and studies',
  'balancing the constellation',
]

function KnowledgeConsoleBoot() {
  const [line, setLine] = React.useState(0)
  React.useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setLine((value) => (value + 1) % BOOT_LINES.length), 760)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="kg-console kg-boot" role="status" aria-live="polite" aria-label="Loading knowledge graph">
      <span className="sr-only">Loading the knowledge graph console.</span>
      <header className="kg-plate" aria-hidden="true">
        <span className="kg-power" aria-hidden />
        <strong>Map controls</strong>
        <span className="kg-boot-id">KG-01 · cold start</span>
      </header>

      <div className="kg-boot-grid" aria-hidden="true">
        <div className="kg-boot-rail">
          <span /><span /><span /><span /><span />
        </div>
        <div className="kg-boot-screen">
          <KnowledgeBootConstellation />
          <div className="kg-boot-scanline" />
          <div className="kg-boot-caption">
            <span>document universe</span>
            <strong>{BOOT_LINES[line]}</strong>
          </div>
        </div>
        <div className="kg-boot-panel">
          <i /><i /><i /><i />
        </div>
      </div>

      <div className="kg-boot-progress"><span /></div>
    </div>
  )
}

// The console is the heaviest component on the site (canvas + both force
// libs); dynamic ssr:false keeps it out of the route's initial render and
// hydrates it only once its chunk arrives.
const KnowledgeConsole = dynamic(() =>
  import('@/components/knowledge/knowledge-console').then((m) => m.KnowledgeConsole),
  { ssr: false, loading: KnowledgeConsoleBoot },
)

export function KnowledgeConsoleLoader({ graph }: { graph: KnowledgeGraph }) {
  return <KnowledgeConsole graph={graph} />
}
