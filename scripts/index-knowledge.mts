import { createHash, randomUUID } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { buildKnowledgeSearchIndex } from 'loom-core/knowledge'
import { createOpenAIKnowledgeModel, indexKnowledge, type KnowledgeCacheRecord } from 'loom-core/knowledge-index'
import { loadKnowledgeDocuments } from '../lib/knowledge/documents'
import { buildKnowledgeGraph } from '../lib/knowledge/graph'
import {
  attachKnowledgePreviews, KNOWLEDGE_CATALOG_PATH, KNOWLEDGE_OUTPUT_DIR, KNOWLEDGE_PUBLIC_PATH,
  type KnowledgeCatalog, type KnowledgePreviewLink,
} from '../lib/knowledge/library'
import { settleLayouts } from '../lib/knowledge/layout'
import { packGraph } from '../lib/knowledge/model'

const CACHE_FILE = 'content/knowledge/enrichment.json'
const LOCK_FILE = '.knowledge-index.lock'
const json = (value: unknown) => JSON.stringify(value) + '\n'
const cacheJson = (cache: Record<string, KnowledgeCacheRecord>) =>
  JSON.stringify(Object.fromEntries(Object.keys(cache).sort().map(id => [id, cache[id]])), null, 2) + '\n'
const digest = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 24)

function read(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

function write(file: string, value: string) {
  if (read(file) === value) return
  mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, value, { flag: 'wx' })
    renameSync(temporary, file)
  } finally {
    rmSync(temporary, { force: true })
  }
}

function loadCache(): Record<string, KnowledgeCacheRecord> {
  const source = read(CACHE_FILE)
  if (!source) return Object.create(null)
  const entries = JSON.parse(source)
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new Error(`Invalid cache: ${CACHE_FILE}`)
  return Object.assign(Object.create(null), entries)
}

async function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { only: { type: 'string', multiple: true } },
  })
  const [mode = 'index'] = positionals
  if (positionals.length > 1 || !['index', 'reindex', 'check'].includes(mode) || (values.only && mode !== 'reindex')) {
    throw new Error('Usage: index-knowledge.mts [index | check | reindex [--only <node-id>]...]')
  }
  const graph = buildKnowledgeGraph()
  const documents = loadKnowledgeDocuments(graph)
  const only = new Set(values.only)
  for (const id of only) {
    if (!documents.some(document => document.id === id)) throw new Error(`Unknown published knowledge document: ${id}`)
  }

  let model
  if (mode === 'reindex') {
    const modelId = process.env.KNOWLEDGE_MODEL
    const baseUrl = process.env.KNOWLEDGE_OPENAI_BASE_URL
    const apiKey = process.env.KNOWLEDGE_API_KEY ?? (baseUrl ? undefined : process.env.OPENAI_API_KEY)
    if (!modelId || (!baseUrl && !apiKey)) throw new Error('Set KNOWLEDGE_MODEL and OPENAI_API_KEY in .env or the environment for model reindexing')
    model = createOpenAIKnowledgeModel({ model: modelId, apiKey, baseUrl })
  }

  const cache = loadCache()
  let requests = 0
  const result = await indexKnowledge(documents, {
    cache,
    model,
    shouldEnrich: document => !only.size || only.has(document.id),
    onEnriched(document, record) {
      cache[document.id] = record
      write(CACHE_FILE, cacheJson(cache))
      requests++
      console.log(`Enriched ${document.id}`)
    },
  })
  if (model) write(CACHE_FILE, cacheJson(result.cache))

  const files = new Map<string, string>()
  const saveArtifact = (kind: 'preview' | 'search' | 'graph' | 'details', value: unknown) => {
    const text = json(value)
    const name = `${kind}-${digest(text)}.json`
    files.set(`${KNOWLEDGE_OUTPUT_DIR}/${name}`, text)
    return `${KNOWLEDGE_PUBLIC_PATH}/${name}`
  }

  const existing = new Set(graph.nodes.map(node => node.id))
  const previews: KnowledgePreviewLink[] = result.previews.map(preview => ({
    id: preview.id,
    url: saveArtifact('preview', preview),
    thumbnail: preview.thumbnail,
    summary: preview.summary,
    concepts: preview.concepts,
    node: existing.has(preview.id) ? undefined : {
      id: preview.id, kind: 'study', label: preview.title, href: preview.href, meta: 'research notes',
    },
  }))
  const projected = attachKnowledgePreviews(graph, previews)
  const byId = new Map(result.searchDocuments.map(document => [document.id, document]))
  const degrees = new Map<string, number>()
  for (const { source, target } of projected.edges) {
    degrees.set(source, (degrees.get(source) ?? 0) + 1)
    degrees.set(target, (degrees.get(target) ?? 0) + 1)
  }
  const search = buildKnowledgeSearchIndex(projected.nodes.map(node => ({
    ...(byId.get(node.id) ?? { id: node.id, kind: node.kind, title: node.label, summary: node.blurb }),
    priority: degrees.get(node.id) ?? 0,
  })))
  // The map opens on these settled positions, so visitors don't wait for a layout.
  const place = new Map(projected.nodes.map((node, i) => [node.id, i]))
  const { core, details } = packGraph(projected, settleLayouts({
    kinds: projected.nodes.map(node => node.kind),
    art: projected.nodes.map(node => Boolean(node.art)),
    links: projected.edges.flatMap(({ source, target, kind }) => {
      const from = place.get(source)
      const to = place.get(target)
      return from === undefined || to === undefined ? [] : [{ source: from, target: to, kind }]
    }),
  }))
  const catalog: KnowledgeCatalog = {
    version: 1, searchUrl: saveArtifact('search', search),
    graphUrl: saveArtifact('graph', core), detailsUrl: saveArtifact('details', details), previews,
  }
  files.set(KNOWLEDGE_CATALOG_PATH, json(catalog))

  const obsolete = (existsSync(KNOWLEDGE_OUTPUT_DIR) ? readdirSync(KNOWLEDGE_OUTPUT_DIR) : [])
    .filter(name => /^(?:preview|search|graph|details)-[a-f0-9]{24}\.json$/.test(name))
    .map(name => `${KNOWLEDGE_OUTPUT_DIR}/${name}`)
    .filter(file => !files.has(file))
  if (mode === 'check') {
    const stale = [...files].filter(([file, value]) => read(file) !== value).length + obsolete.length
    if (stale) throw new Error(`${stale} stale knowledge artifacts. Run task knowledge:index.`)
  } else {
    for (const [file, value] of files) write(file, value)
    for (const file of obsolete) rmSync(file)
  }
  console.log(`${mode}: ${previews.length} previews, ${search.documents.length} searchable nodes, ${search.terms.length} terms, ${requests} model requests`)
}

const lock = openSync(LOCK_FILE, 'wx')
let lockReleased = false
const releaseLock = () => {
  if (lockReleased) return
  lockReleased = true
  closeSync(lock)
  rmSync(LOCK_FILE, { force: true })
}
process.once('SIGINT', () => {
  releaseLock()
  process.exit(130)
})
process.once('SIGTERM', () => {
  releaseLock()
  process.exit(143)
})
try {
  await run()
} finally {
  releaseLock()
}
