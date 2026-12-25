import { readFileSync } from 'node:fs'
import { buildKnowledgeGraph, normalizeKnowledgeHub, type KGEdge, type KGNode, type KnowledgeGraph } from './graph'

export const KNOWLEDGE_PUBLIC_PATH = '/knowledge-data'
export const KNOWLEDGE_OUTPUT_DIR = 'public' + KNOWLEDGE_PUBLIC_PATH
export const KNOWLEDGE_CATALOG_PATH = KNOWLEDGE_OUTPUT_DIR + '/catalog.json'

export type KnowledgePreviewLink = {
  id: string
  url: string
  summary: string
  concepts: string[]
  thumbnail?: string
  // Research packets can have a public page before the legacy graph has a node.
  node?: Pick<KGNode, 'id' | 'kind' | 'label' | 'href' | 'meta'>
}

export type KnowledgeCatalog = {
  version: 1
  searchUrl: string
  /** What the map draws, with settled positions. */
  graphUrl: string
  /** Summaries, previews and the other two layouts, read after the map shows. */
  detailsUrl: string
  previews: KnowledgePreviewLink[]
}

export function attachKnowledgePreviews(graph: KnowledgeGraph, previews: readonly KnowledgePreviewLink[]): KnowledgeGraph {
  const nodes = new Map(graph.nodes.map(node => [node.id, node]))
  const edges = [...graph.edges]
  const linked = new Set(edges.map(edge => JSON.stringify([edge.source, edge.target])))
  for (const preview of previews) {
    const existing = nodes.get(preview.id)
    const node = existing ?? preview.node
    if (!node) continue
    nodes.set(node.id, {
      ...node, preview: preview.url, thumbnail: preview.thumbnail,
      blurb: preview.summary || existing?.blurb,
    })
    for (const label of preview.concepts) {
      const key = normalizeKnowledgeHub(label)
      if (!key) continue
      const conceptId = `concept:${key}`
      const hub = nodes.get(conceptId) ?? nodes.get(`tag:${key}`)
        ?? { id: conceptId, label, kind: 'concept' as const }
      nodes.set(hub.id, hub)
      const pair = JSON.stringify([node.id, hub.id])
      if (linked.has(pair)) continue
      linked.add(pair)
      const kind: KGEdge['kind'] = hub.kind === 'tag' ? 'tag' : 'concept'
      edges.push({ source: node.id, target: hub.id, kind, evidence: 'model-extracted' })
    }
  }
  return { nodes: [...nodes.values()], edges }
}

export function loadKnowledgeLibrary(): KnowledgeGraph {
  const graph = buildKnowledgeGraph()
  try {
    const catalog = JSON.parse(readFileSync(KNOWLEDGE_CATALOG_PATH, 'utf8')) as KnowledgeCatalog
    if (catalog.version !== 1 || !catalog.graphUrl) throw new Error('Regenerate the knowledge catalog with task knowledge:index')
    return { ...attachKnowledgePreviews(graph, catalog.previews), searchUrl: catalog.searchUrl, graphUrl: catalog.graphUrl, detailsUrl: catalog.detailsUrl }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' && process.env.NODE_ENV !== 'production') return graph
    throw error
  }
}
