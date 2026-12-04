import { describe, expect, it } from 'vitest'
import { buildKnowledgeSearchIndex, searchKnowledge } from 'loom-core/knowledge'
import { indexKnowledge } from 'loom-core/knowledge-index'
import { buildKnowledgeGraph } from './graph'
import { extractKnowledgeBody, loadKnowledgeDocuments } from './documents'
import { attachKnowledgePreviews } from './library'

describe('knowledge library', () => {
  it('extracts readable blocks and candidate art without evaluating MDX', () => {
    const body = extractKnowledgeBody(`import Demo from './demo'

## Throughput

A **host** submits \`work\` to [the device](https://example.com).

<Demo secret="not article prose" />

![Board](./board.webp)

- First step
- Second step`)
    expect(body.blocks).toEqual([
      { kind: 'heading', text: 'Throughput' },
      { kind: 'paragraph', text: 'A host submits work to the device.' },
      { kind: 'list-item', text: 'First step' },
      { kind: 'list-item', text: 'Second step' },
    ])
    expect(body.images).toEqual(['./board.webp'])
  })

  it('indexes published studies, research notes, labs and blog entries', async () => {
    const graph = buildKnowledgeGraph()
    const docs = loadKnowledgeDocuments(graph)
    const note = docs.find(doc => doc.id === 'study:research/kolibri')
    expect(note?.thumbnail).toBe('/study-research/kolibri/token-path.svg')
    expect(docs.some(doc => doc.kind === 'blog' && doc.thumbnail)).toBe(true)
    expect(docs.some(doc => doc.kind === 'lab' && doc.thumbnail)).toBe(true)
    const { searchDocuments } = await indexKnowledge(docs)
    const index = buildKnowledgeSearchIndex(searchDocuments)
    expect(searchKnowledge(index, 'sandwich normalisation', { kinds: ['study'] })).toContain(note?.id)
  }, 60_000)

  it('projects model concepts into the live graph without duplicating authored links', () => {
    const graph = {
      nodes: [{ id: 'blog:a', kind: 'blog' as const, label: 'Post' }, { id: 'tag:rmsnorm', kind: 'tag' as const, label: 'RMSNorm' }],
      edges: [{ source: 'blog:a', target: 'tag:rmsnorm', kind: 'tag' as const, evidence: 'shared-tag' as const }],
    }
    const result = attachKnowledgePreviews(graph, [{
      id: 'blog:a', summary: 'Summary', url: '/knowledge-data/preview-a.json', concepts: ['RMSNorm', 'Sparse capacity'],
    }])
    expect(result.nodes.find(node => node.id === 'blog:a')).toMatchObject({ blurb: 'Summary', preview: '/knowledge-data/preview-a.json' })
    expect(result.edges).toEqual([...graph.edges, {
      source: 'blog:a', target: 'concept:sparse-capacity', kind: 'concept', evidence: 'model-extracted',
    }])
  })
})
