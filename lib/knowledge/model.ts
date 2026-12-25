import type { EdgeKind, KGEdge, KGNode, KnowledgeGraph, NodeKind } from './graph'

/** The parts of the graph the browser works with. No build-time imports here. */

export const KINDS: { kind: NodeKind; label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }[] = [
  { kind: 'blog', label: 'blog', tone: 'info' },
  { kind: 'lab', label: 'lab', tone: 'success' },
  { kind: 'study', label: 'study', tone: 'warning' },
  { kind: 'tag', label: 'tags', tone: 'neutral' },
  { kind: 'concept', label: 'concepts', tone: 'danger' },
  { kind: 'category', label: 'categories', tone: 'neutral' },
]

export const isHubKind = (kind: NodeKind) => kind === 'tag' || kind === 'concept' || kind === 'category'

// Chapters on the left feed concepts. Tags bridge into posts and Labs, and
// categories close the right side.
export const LANES: NodeKind[] = ['study', 'concept', 'tag', 'blog', 'lab', 'category']
const LANE_GAP = 560
export const laneX = (kind: NodeKind) => (LANES.indexOf(kind) - (LANES.length - 1) / 2) * LANE_GAP

/** The 128 px copy of a topic engraving that the map and lists use. */
export const markFor = (art: string) => art.replace('/topics/artwork/', '/topics/marks/').replace(/\.png$/, '.webp')

// ── Files ────────────────────────────────────────────────────────────────

const EDGE_KINDS: EdgeKind[] = ['tag', 'concept', 'category', 'companion']
const EVIDENCE = ['authored-glossary', 'shared-tag', 'normalized-tag-match', 'registry-category', 'model-extracted', 'companion-article'] as const

/** What the map needs to draw. Numbers and shared strings, because this is the
 *  one file a visitor waits for. */
export type GraphFile = {
  version: 1
  nodes: [id: string, label: string, href?: string | 0, art?: string][]
  /** source, target, kind and evidence, flattened. */
  edges: number[]
  drift: number[]
}

/** What a visitor sees after choosing something, and the other two layouts. */
export type DetailsFile = {
  version: 1
  nodes: [blurb: string, meta: string, preview: string, thumbnail: string][]
  lanes: number[]
  cloud: number[]
}

export type Layouts = { drift: ArrayLike<number>; lanes?: ArrayLike<number>; cloud?: ArrayLike<number> }

const nodeKind = (id: string) => id.slice(0, id.indexOf(':')) as NodeKind
const usualHref = (id: string, kind: NodeKind) => {
  const rest = id.slice(kind.length + 1)
  return kind === 'concept' ? '/study/concepts/' : isHubKind(kind) ? undefined : `/${kind}/${rest}/`
}
const round = (values: ArrayLike<number>) => Array.from(values, Math.round)

export function packGraph(graph: KnowledgeGraph, layouts: Required<Layouts>): { core: GraphFile; details: DetailsFile } {
  const index = new Map(graph.nodes.map((node, i) => [node.id, i]))
  const nodes = graph.nodes.map((node): GraphFile['nodes'][number] => {
    if (nodeKind(node.id) !== node.kind) throw new Error(`Knowledge node id doesn't start with its kind: ${node.id}`)
    const href = node.href === usualHref(node.id, node.kind) ? undefined : node.href ?? 0
    if (node.art) return [node.id, node.label, href ?? '', node.art]
    return href === undefined ? [node.id, node.label] : [node.id, node.label, href]
  })
  const edges = graph.edges.flatMap(edge => {
    const source = index.get(edge.source)
    const target = index.get(edge.target)
    if (source === undefined || target === undefined) return []
    return [source, target, EDGE_KINDS.indexOf(edge.kind), edge.evidence ? EVIDENCE.indexOf(edge.evidence) : -1]
  })
  return {
    core: { version: 1, nodes, edges, drift: round(layouts.drift) },
    details: {
      version: 1,
      nodes: graph.nodes.map(node => [node.blurb ?? '', node.meta ?? '', node.preview ?? '', node.thumbnail ?? '']),
      lanes: round(layouts.lanes), cloud: round(layouts.cloud),
    },
  }
}

export function unpackGraph(core: GraphFile, details?: DetailsFile | null): KnowledgeGraph {
  if (core.version !== 1 || core.drift.length !== core.nodes.length * 2) throw new Error('Unknown knowledge graph file')
  const nodes = core.nodes.map(([id, label, href, art], i): KGNode => {
    const kind = nodeKind(id)
    const [blurb, meta, preview, thumbnail] = details?.nodes[i] ?? []
    return {
      id, kind, label, href: href === 0 ? undefined : href || usualHref(id, kind), art,
      blurb: blurb || undefined, meta: meta || undefined, preview: preview || undefined, thumbnail: thumbnail || undefined,
    }
  })
  const edges: KGEdge[] = []
  for (let i = 0; i < core.edges.length; i += 4) {
    edges.push({
      source: nodes[core.edges[i]].id, target: nodes[core.edges[i + 1]].id,
      kind: EDGE_KINDS[core.edges[i + 2]], evidence: EVIDENCE[core.edges[i + 3]],
    })
  }
  return { nodes, edges }
}

// ── Questions the console asks ───────────────────────────────────────────

export type Neighbour = { id: string; reasons: Set<string> }
export type Adjacency = Map<string, Map<string, Set<string>>>

export const reasonFor = (edge: KGEdge) =>
  edge.kind === 'companion' ? 'Companion Lab and essay'
  : edge.evidence === 'model-extracted' ? 'Model-extracted concept'
  : edge.evidence === 'normalized-tag-match' ? 'Automatic tag-name match'
  : edge.evidence === 'authored-glossary' ? 'Chapter glossary'
  : edge.kind === 'category' ? 'Registry category' : 'Shared tag'

export function adjacency(edges: readonly KGEdge[]): Adjacency {
  const map: Adjacency = new Map()
  const add = (from: string, to: string, reason: string) => {
    const row = map.get(from) ?? map.set(from, new Map()).get(from)!
    ;(row.get(to) ?? row.set(to, new Set()).get(to)!).add(reason)
  }
  for (const edge of edges) {
    const reason = reasonFor(edge)
    add(edge.source, edge.target, reason)
    add(edge.target, edge.source, reason)
  }
  return map
}

/**
 * The most telling route between two items. Passing through a topic that
 * touches everything says little, so a hub costs more the busier it is.
 */
export function findPath(links: Adjacency, from: string, to: string): string[] | null {
  if (from === to) return links.has(from) ? [from] : null
  const cost = new Map([[from, 0]])
  const previous = new Map<string, string>()
  const open = new Set([from])
  while (open.size) {
    let current = ''
    let best = Infinity
    for (const id of open) if (cost.get(id)! < best) { best = cost.get(id)!; current = id }
    if (current === to) break
    open.delete(current)
    for (const next of links.get(current)?.keys() ?? []) {
      const step = best + 1 + (next === to ? 0 : Math.log2(links.get(next)!.size) / 2)
      if (step >= (cost.get(next) ?? Infinity)) continue
      cost.set(next, step)
      previous.set(next, current)
      open.add(next)
    }
  }
  if (!previous.has(to)) return null
  const path = [to]
  while (path[0] !== from) path.unshift(previous.get(path[0])!)
  return path
}

/**
 * Items that share the most specific neighbours with this one. A rare topic in
 * common counts for more than a common one (Adamic and Adar's measure).
 */
export function closestItems(links: Adjacency, id: string, limit = 4): { id: string; shared: string[] }[] {
  const direct = links.get(id)
  if (!direct) return []
  const scores = new Map<string, { score: number; shared: { id: string; weight: number }[] }>()
  for (const via of direct.keys()) {
    const row = links.get(via)!
    const weight = 1 / Math.log2(1 + row.size)
    for (const other of row.keys()) {
      if (other === id || direct.has(other)) continue
      const entry = scores.get(other) ?? { score: 0, shared: [] }
      entry.score += weight
      entry.shared.push({ id: via, weight })
      scores.set(other, entry)
    }
  }
  return [...scores]
    .filter(([, entry]) => entry.shared.length > 1)
    .sort(([a, x], [b, y]) => y.score - x.score || (a < b ? -1 : 1))
    .slice(0, limit)
    .map(([other, entry]) => ({
      id: other, shared: entry.shared.sort((a, b) => b.weight - a.weight).slice(0, 3).map(item => item.id),
    }))
}

/** Titles a slip or two away from the query, for when the exact search is empty. */
export function similarTitles(nodes: readonly KGNode[], query: string, limit = 5): KGNode[] {
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(word => word.length > 2) ?? []
  if (!words.length) return []
  return nodes
    .map(node => {
      const title = node.label.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
      let score = 0
      for (const word of words) {
        const allowed = word.length < 5 ? 1 : 2
        let best = allowed + 1
        for (const candidate of title) {
          if (Math.abs(candidate.length - word.length) < best) best = Math.min(best, slips(word, candidate, best))
        }
        if (best > allowed) return { node, score: Infinity }
        score += best
      }
      return { node, score: score + title.length / 100 }
    })
    .filter(entry => entry.score < Infinity)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(entry => entry.node)
}

/** Edit distance counting a swapped pair as one slip. Gives up at `limit`. */
function slips(a: string, b: string, limit: number): number {
  let before: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1)
    }
    if (Math.min(...next) >= limit) return limit
    before = row
    row = next
  }
  return row[b.length]
}

/** Rings around a chosen item: direct links, their links, then the rest. */
export function orbitLayout(ids: readonly string[], links: Adjacency, centre: string, shown: (index: number) => boolean) {
  const positions = new Float32Array(ids.length * 2)
  const index = new Map(ids.map((id, i) => [id, i]))
  const hop = new Map([[centre, 0]])
  const angle = new Map([[centre, 0]])
  const rings: string[][] = [[centre], [], []]
  const place = (ring: string[], radius: number) => ring.forEach((id, i) => {
    const turn = (i / ring.length) * Math.PI * 2 - Math.PI / 2
    angle.set(id, turn)
    positions[index.get(id)! * 2] = Math.cos(turn) * radius
    positions[index.get(id)! * 2 + 1] = Math.sin(turn) * radius
  })
  for (const id of links.get(centre)?.keys() ?? []) if (shown(index.get(id)!)) { hop.set(id, 1); rings[1].push(id) }
  rings[1].sort((a, b) => nodeKind(a) < nodeKind(b) ? -1 : nodeKind(a) > nodeKind(b) ? 1 : (links.get(b)!.size - links.get(a)!.size))
  const inner = Math.max(170, rings[1].length * 4.2)
  place(rings[1], inner)
  // Second ring items follow the parent they hang from, so links don't cross.
  for (const parent of rings[1]) for (const id of links.get(parent)?.keys() ?? []) {
    if (!hop.has(id) && shown(index.get(id)!)) { hop.set(id, 2); rings[2].push(id) }
  }
  const outer = Math.max(inner + 170, rings[2].length * 2.6)
  place(rings[2], outer)
  // Everything else waits outside, spread evenly by the golden angle.
  let rest = 0
  ids.forEach((id, i) => {
    if (hop.has(id)) return
    const radius = outer + 130 + Math.sqrt(rest) * 13
    const turn = rest++ * 2.399963
    positions[i * 2] = Math.cos(turn) * radius
    positions[i * 2 + 1] = Math.sin(turn) * radius
  })
  return { positions, rings: rings[2].length ? [inner, outer] : [inner] }
}
