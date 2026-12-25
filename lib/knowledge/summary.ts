import type { KGNode, KnowledgeGraph, NodeKind } from './graph'
import { adjacency, isHubKind, KINDS } from './model'

/** The little the page itself carries. The graph follows as a file. */
export type KnowledgeSummary = {
  counts: Record<NodeKind, number>
  links: number
  /** The most connected topics, so there is something to choose straight away. */
  top: { node: Pick<KGNode, 'id' | 'kind' | 'label' | 'art'>; links: number }[]
  graphUrl?: string
  detailsUrl?: string
  searchUrl?: string
}

export function summarizeKnowledge(graph: KnowledgeGraph): KnowledgeSummary {
  const counts = Object.fromEntries(KINDS.map(({ kind }) => [kind, 0])) as Record<NodeKind, number>
  for (const node of graph.nodes) counts[node.kind]++
  const known = new Set(graph.nodes.map(node => node.id))
  const edges = graph.edges.filter(edge => known.has(edge.source) && known.has(edge.target))
  const links = adjacency(edges)
  const top = graph.nodes
    .filter(node => isHubKind(node.kind))
    .map(({ id, kind, label, art }) => ({ node: { id, kind, label, art }, links: links.get(id)?.size ?? 0 }))
    .sort((a, b) => b.links - a.links)
    .slice(0, 8)
  return { counts, links: edges.length, top, graphUrl: graph.graphUrl, detailsUrl: graph.detailsUrl, searchUrl: graph.searchUrl }
}
