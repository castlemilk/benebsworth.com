import { describe, expect, it } from 'vitest'
import type { KnowledgeGraph } from './graph'
import { FlatLayout, settleLayouts } from './layout'
import { adjacency, closestItems, findPath, orbitLayout, packGraph, similarTitles, unpackGraph } from './model'

const graph: KnowledgeGraph = {
  nodes: [
    { id: 'blog:waves', kind: 'blog', label: 'A wave packet has two speeds', href: '/blog/waves/', blurb: 'Crests and groups', meta: '2026-09', preview: '/knowledge-data/preview-a.json' },
    { id: 'lab:group-velocity', kind: 'lab', label: 'Group velocity', href: '/lab/group-velocity/' },
    { id: 'lab:prism', kind: 'lab', label: 'Prism', href: '/lab/prism/' },
    { id: 'lab:lonely', kind: 'lab', label: 'Lonely', href: '/somewhere/else/' },
    { id: 'tag:optics', kind: 'tag', label: 'optics', art: '/topics/artwork/optics.png' },
    { id: 'tag:interactive', kind: 'tag', label: 'interactive' },
    { id: 'concept:dispersion', kind: 'concept', label: 'Dispersion', href: '/study/concepts/' },
    { id: 'concept:model-only', kind: 'concept', label: 'Model only' },
    ...['a', 'b', 'c', 'd', 'e', 'f'].map(slug => ({ id: `lab:${slug}`, kind: 'lab' as const, label: slug, href: `/lab/${slug}/` })),
  ],
  edges: [
    { source: 'lab:group-velocity', target: 'blog:waves', kind: 'companion', evidence: 'companion-article' },
    { source: 'blog:waves', target: 'concept:dispersion', kind: 'concept', evidence: 'normalized-tag-match' },
    { source: 'lab:prism', target: 'concept:dispersion', kind: 'concept', evidence: 'model-extracted' },
    { source: 'lab:prism', target: 'tag:optics', kind: 'tag', evidence: 'shared-tag' },
    { source: 'blog:waves', target: 'tag:optics', kind: 'tag', evidence: 'shared-tag' },
    ...['blog:waves', 'lab:prism', 'lab:a', 'lab:b', 'lab:c', 'lab:d', 'lab:e', 'lab:f'].map(source => (
      { source, target: 'tag:interactive', kind: 'tag' as const, evidence: 'shared-tag' as const }
    )),
  ],
}
const links = adjacency(graph.edges)
const layoutGraph = {
  kinds: graph.nodes.map(node => node.kind),
  art: graph.nodes.map(node => Boolean(node.art)),
  links: graph.edges.map(edge => ({
    source: graph.nodes.findIndex(node => node.id === edge.source), target: graph.nodes.findIndex(node => node.id === edge.target), kind: edge.kind,
  })),
}

describe('knowledge files', () => {
  it('unpacks to the graph it was given', () => {
    const { core, details } = packGraph(graph, settleLayouts(layoutGraph))
    const text = JSON.parse(JSON.stringify({ core, details }))
    const defined = (value: unknown) => JSON.parse(JSON.stringify(value))
    expect(defined(unpackGraph(text.core, text.details))).toEqual(defined(graph))
    expect(unpackGraph(text.core).nodes[0]).toMatchObject({ id: 'blog:waves', kind: 'blog', href: '/blog/waves/' })
  })

  it('settles the same way every time and keeps every node on the map', () => {
    const first = settleLayouts(layoutGraph)
    expect(settleLayouts(layoutGraph)).toEqual(first)
    expect(first.cloud).toHaveLength(graph.nodes.length * 3)
    for (const positions of Object.values(first)) expect(positions.every(Number.isFinite)).toBe(true)
  })
})

describe('moving the map', () => {
  it('leaves hidden nodes alone and lets the rest rebalance', () => {
    const { drift } = settleLayouts(layoutGraph)
    const layout = new FlatLayout(layoutGraph, drift)
    layout.arrange('drift', i => graph.nodes[i].kind !== 'lab', 0.5)
    layout.tick(20)
    const moved = graph.nodes.map((_, i) => layout.positions[i * 2] !== drift[i * 2])
    expect(moved.map((value, i) => value ? graph.nodes[i].kind : null).filter(kind => kind === 'lab')).toEqual([])
    expect(moved.some(Boolean)).toBe(true)
  })

  it('holds a dragged node under the pointer and lets go of it', () => {
    const layout = new FlatLayout(layoutGraph, settleLayouts(layoutGraph).drift)
    layout.arrange('drift', () => true, 0.2)
    layout.hold(0, 500, -300)
    layout.tick(5)
    expect([...layout.positions.slice(0, 2)]).toEqual([500, -300])
    layout.release()
    layout.tick(60)
    expect(Math.hypot(layout.positions[0], layout.positions[1])).toBeLessThan(400)
  })

  it('puts direct links on the first ring of an orbit', () => {
    const { positions, rings } = orbitLayout(graph.nodes.map(node => node.id), links, 'blog:waves', () => true)
    const distance = (id: string) => {
      const i = graph.nodes.findIndex(node => node.id === id)
      return Math.hypot(positions[i * 2], positions[i * 2 + 1])
    }
    expect(distance('blog:waves')).toBe(0)
    expect(distance('tag:optics')).toBeCloseTo(rings[0], 1)
    expect(distance('lab:prism')).toBeCloseTo(rings[1], 1)
    expect(distance('lab:lonely')).toBeGreaterThan(rings[1])
  })
})

describe('questions about the graph', () => {
  it('finds a route through specific topics before busy ones', () => {
    expect(findPath(links, 'lab:group-velocity', 'lab:prism')).toEqual(['lab:group-velocity', 'blog:waves', 'concept:dispersion', 'lab:prism'])
    expect(findPath(links, 'lab:prism', 'lab:lonely')).toBeNull()
  })

  it('ranks close items by the rarest things they share', () => {
    expect(closestItems(links, 'blog:waves')).toEqual([
      { id: 'lab:prism', shared: ['concept:dispersion', 'tag:optics', 'tag:interactive'] },
    ])
  })

  it('forgives a slip in a title but not a different word', () => {
    expect(similarTitles(graph.nodes, 'dispersoin').map(node => node.id)).toEqual(['concept:dispersion'])
    expect(similarTitles(graph.nodes, 'group velocty').map(node => node.id)).toEqual(['lab:group-velocity'])
    expect(similarTitles(graph.nodes, 'kubernetes')).toEqual([])
  })
})
