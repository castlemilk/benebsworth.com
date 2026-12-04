'use client'

import * as React from 'react'
import {
  Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger,
} from '@ui-sdk/react/dialog'
import type { KnowledgePreview as DocumentPreview } from 'loom-core/knowledge-index'
import type { KGNode } from '@/lib/knowledge/graph'
import { Button } from '@/components/ui/hardware/button'

function PreviewBody({ node }: { node: KGNode }) {
  const [state, setState] = React.useState<DocumentPreview | 'unavailable' | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const { id, preview } = node

  React.useEffect(() => {
    if (!preview) return
    const controller = new AbortController()
    fetch(preview, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Preview unavailable')
        const document = await response.json() as DocumentPreview
        if (document.id !== id || !Array.isArray(document.blocks)) throw new Error('Preview has the wrong document')
        if (!controller.signal.aborted) setState(document)
      })
      .catch(() => { if (!controller.signal.aborted) setState('unavailable') })
    return () => controller.abort()
  }, [attempt, id, preview])

  return (
    <div className="kg-preview-scroll" tabIndex={0} role="region" aria-label="Preview content">
      {node.thumbnail && <img className="kg-preview-image" src={node.thumbnail} alt="" />}
      {node.blurb && <p className="kg-preview-summary">{node.blurb}</p>}
      {state === null && <p role="status">Loading preview…</p>}
      {state === 'unavailable' && (
        <div>
          <p role="status">The preview couldn’t load.</p>
          <Button onClick={() => { setState(null); setAttempt(value => value + 1) }}>Retry preview</Button>
        </div>
      )}
      {state && state !== 'unavailable' && (
        <>
          {state.summarySource === 'model' && <p className="kg-preview-meta">Model-generated summary</p>}
          {state.concepts.length > 0 && <p className="kg-preview-meta">Concepts · {state.concepts.join(' · ')}</p>}
          <div className="kg-preview-prose">
            {state.blocks.map(({ kind, text }, index) => {
              const key = `${index}-${kind}`
              if (kind === 'heading') {
                if (index === 0 && text === node.label) return null
                return <h3 key={key}>{text}</h3>
              }
              if (kind === 'code') return <pre key={key}><code>{text}</code></pre>
              if (kind === 'list-item') return <p key={key} className="kg-preview-list-item">{text}</p>
              return <p key={key}>{text}</p>
            })}
          </div>
        </>
      )}
    </div>
  )
}

export function KnowledgePreview({ node }: { node: KGNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button tone="primary" />}>Read preview</DialogTrigger>
      <DialogBackdrop className="kg-preview-backdrop" />
      <DialogContent className="kg-preview" initialFocus="content">
        <header className="kg-preview-header">
          <div>
            <p className="kg-preview-meta">{node.kind}{node.meta ? ` · ${node.meta}` : ''}</p>
            <DialogTitle>{node.label}</DialogTitle>
          </div>
          <DialogClose render={<Button />}>Close</DialogClose>
        </header>
        {open && <PreviewBody node={node} />}
        <footer className="kg-preview-footer">
          <a href={node.href}>Open full page</a>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
