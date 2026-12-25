'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Network, Columns3, Orbit, Cloud, Search, ChevronRight, Undo2, Route, X } from 'lucide-react'
import { buildKnowledgeSearchIndex, searchKnowledge, type KnowledgeSearchIndex } from 'loom-core/knowledge'
import type { KGNode, KnowledgeGraph, NodeKind } from '@/lib/knowledge/graph'
import {
  adjacency, closestItems, findPath, isHubKind, KINDS, markFor, similarTitles, unpackGraph,
  type DetailsFile, type GraphFile, type Layouts,
} from '@/lib/knowledge/model'
import type { KnowledgeSummary } from '@/lib/knowledge/summary'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Display } from '@/components/ui/display'
import { Lcd, LcdDigits } from '@/components/ui/lcd'
import { haptic } from '@/lib/haptics'
import { DPad } from '@/components/ui/dpad'
import { Slider } from '@/components/ui/slider'
import { BarGraph } from '@/components/ui/bar-graph'
import { ItemList } from '@/components/ui/item-list'
import { SegmentedPicker } from '@/components/fluid/SegmentedPicker'
import { SpringSwitch } from '@/components/fluid/SpringSwitch'
import { SpringButton } from '@/components/fluid/SpringButton'
import { Button } from '@/components/ui/hardware/button'
import { Badge } from '@/components/ui/hardware/badge'
import { GraphMap, ZOOM_MAX, ZOOM_MIN, type LayoutMode } from './graph-map'
import { KnowledgeBootConstellation } from './knowledge-boot-constellation'
import { KnowledgePreview } from './knowledge-preview'
import './knowledge-console.css'

type ListedNode = Pick<KGNode, 'id' | 'kind' | 'label' | 'art'>
type Loaded = { graph: KnowledgeGraph; layouts: Layouts }

/** Row marker mirroring the canvas: art hubs get their engraving disc, other
 *  hubs a kind-coloured ring, content kinds a filled square. */
function NodeMark({ node }: { node: ListedNode }) {
  if (node.art)
    return <img src={markFor(node.art)} alt="" loading="lazy" decoding="async" data-kind={node.kind} className="kg-mark-art" width={30} height={30} />
  return <span data-kind={node.kind} data-shape={isHubKind(node.kind) ? 'disc' : 'square'} className="kg-mark" aria-hidden />
}

async function readJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Couldn't read ${url}`)
  return await response.json() as T
}

/** The map's file first. Summaries and the other layouts follow it. */
function useGraph({ graphUrl, detailsUrl }: KnowledgeSummary) {
  const [loaded, setLoaded] = React.useState<Loaded | 'unavailable' | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  React.useEffect(() => {
    if (!graphUrl) return
    const controller = new AbortController()
    const { signal } = controller
    const load = async () => {
      const core = await readJson<GraphFile>(graphUrl, signal)
      if (signal.aborted) return
      setLoaded({ graph: unpackGraph(core), layouts: { drift: core.drift } })
      if (!detailsUrl) return
      const details = await readJson<DetailsFile>(detailsUrl, signal).catch(() => null)
      if (details && !signal.aborted) {
        setLoaded({ graph: unpackGraph(core, details), layouts: { drift: core.drift, lanes: details.lanes, cloud: details.cloud } })
      }
    }
    load().catch(() => { if (!signal.aborted) setLoaded('unavailable') })
    return () => controller.abort()
  }, [graphUrl, detailsUrl, attempt])
  return {
    loaded: loaded === 'unavailable' ? null : loaded,
    failed: loaded === 'unavailable' || !graphUrl,
    retry: () => { setLoaded(null); setAttempt(value => value + 1) },
  }
}

const NOTHING: KnowledgeGraph = { nodes: [], edges: [] }

/** The full-text index loads the first time someone reaches for the search. */
function useSearchIndex(url: string | undefined, wanted: boolean) {
  const [index, setIndex] = React.useState<KnowledgeSearchIndex | 'unavailable' | null>(null)
  React.useEffect(() => {
    if (!url || !wanted) return
    const controller = new AbortController()
    readJson<KnowledgeSearchIndex>(url, controller.signal)
      .then(value => {
        if (value.version !== 1 || !Array.isArray(value.documents) || !Array.isArray(value.terms)) throw new Error('Invalid knowledge search index')
        if (!controller.signal.aborted) setIndex(value)
      })
      .catch(() => { if (!controller.signal.aborted) setIndex('unavailable') })
    return () => controller.abort()
  }, [url, wanted])
  return index
}

type Hit = { node: KGNode; inside: boolean }

/** A field with its results. Arrow keys move between the two. */
function NodeSearch({ label, placeholder, listLabel, icon, query, setQuery, hits, close, status, onPick, onReach, onCancel, inputRef }: {
  label: string
  placeholder: string
  listLabel: string
  icon: React.ReactNode
  query: string
  setQuery(value: string): void
  hits: Hit[]
  /** The hits are near misses, not matches. */
  close: boolean
  status: string | null
  onPick(node: KGNode): void
  onReach?(): void
  onCancel?(): void
  inputRef: React.RefObject<HTMLInputElement | null>
}) {
  const list = React.useRef<HTMLUListElement>(null)
  const step = (event: React.KeyboardEvent, from: number) => {
    const buttons = [...list.current?.querySelectorAll('button') ?? []]
    const to = event.key === 'ArrowDown' ? from + 1 : event.key === 'ArrowUp' ? from - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : null
    if (to === null || !buttons.length) return
    event.preventDefault()
    if (to < 0) inputRef.current?.focus()
    else buttons[Math.min(to, buttons.length - 1)].focus()
  }
  const cancel = () => { setQuery(''); inputRef.current?.focus(); onCancel?.() }
  return (
    <div className="kg-find">
      <Field data-kit="field">
        <FieldLabel data-kit="label">{icon} {label}</FieldLabel>
        <Input
          ref={inputRef}
          data-kit="input"
          value={query}
          placeholder={placeholder}
          onFocus={onReach}
          maxLength={256}
          spellCheck={false}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && hits[0]) onPick(hits[0].node)
            else if (event.key === 'Escape') cancel()
            else if (event.key === 'ArrowDown') step(event, -1)
          }}
        />
      </Field>
      {hits.length > 0 && (
        <div className="kg-hits">
          {close && <p className="kg-hits-note" role="status">No exact match. Close titles:</p>}
          <ul aria-label={listLabel} ref={list}>
            {hits.map(({ node, inside }, i) => (
              <li key={node.id}>
                <button type="button" onClick={() => onPick(node)} onKeyDown={(event) => event.key === 'Escape' ? cancel() : step(event, i)}>
                  <NodeMark node={node} />
                  <span className="kg-hit-label">{node.label}<small>{node.kind}{inside ? ' · found in the text' : ''}</small></span>
                  <ChevronRight size={15} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {status && <p className="kg-search-status" role="status">{status}</p>}
    </div>
  )
}

/** The zoom changes many times a second, so only this part follows it. */
function Deck({ map, zoomed, onReset }: {
  map: React.RefObject<GraphMap | null>
  zoomed: React.RefObject<((zoom: number) => void) | null>
  onReset(): void
}) {
  const [zoom, setZoom] = React.useState(1)
  React.useEffect(() => {
    zoomed.current = value => setZoom(Math.round(value * 20) / 20)
    return () => { zoomed.current = null }
  }, [zoomed])
  return (
    <div className="kg-deck">
      <DPad label="Pan map" onUp={() => map.current?.panBy(0, 60)} onDown={() => map.current?.panBy(0, -60)} onLeft={() => map.current?.panBy(60, 0)} onRight={() => map.current?.panBy(-60, 0)} />
      <Slider label="zoom" value={zoom} min={ZOOM_MIN} max={ZOOM_MAX} step={0.05} onValueChange={(value) => { setZoom(value); map.current?.zoomTo(value) }} />
      <SpringButton variant="quiet" onClick={() => map.current?.fit()}>Fit map</SpringButton>
      <SpringButton variant="quiet" onClick={onReset}>Reset view</SpringButton>
    </div>
  )
}

const LAYOUTS = [
  { value: 'drift' as const, label: <><span data-kit="segment-icon" aria-hidden><Network /></span> drift</> },
  { value: 'lanes' as const, label: <><span data-kit="segment-icon" aria-hidden><Columns3 /></span> lanes</> },
  { value: 'orbit' as const, label: <><span data-kit="segment-icon" aria-hidden><Orbit /></span> orbit</> },
  { value: 'cloud' as const, label: <><span data-kit="segment-icon" aria-hidden><Cloud /></span> cloud</> },
]

const hashFor = (node: string | null, to?: string) =>
  node ? '#' + new URLSearchParams(to ? { node, to } : { node }).toString() : ''

export function KnowledgeConsole({ summary }: { summary: KnowledgeSummary }) {
  const router = useRouter()
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const screenRef = React.useRef<HTMLDivElement>(null)
  const map = React.useRef<GraphMap | null>(null)
  const zoomed = React.useRef<((zoom: number) => void) | null>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const routeRef = React.useRef<HTMLInputElement>(null)

  const { loaded, failed, retry } = useGraph(summary)
  const graph = loaded?.graph ?? NOTHING
  // The page arrives drawn. Its controls wait for the script that runs them.
  const [awake, setAwake] = React.useState(false)
  React.useEffect(() => setAwake(true), [])

  const [enabled, setEnabled] = React.useState<ReadonlySet<NodeKind>>(() => new Set(KINDS.map((k) => k.kind)))
  const [selected, showSelected] = React.useState<string | null>(null)
  const [destination, setDestination] = React.useState<string | null>(null)
  const [routing, setRouting] = React.useState(false)
  const [canGoBack, setCanGoBack] = React.useState(false)
  const [mode, setMode] = React.useState<LayoutMode>('drift')
  const [paused, setPaused] = React.useState(false)
  const [mapReady, setMapReady] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [routeQuery, setRouteQuery] = React.useState('')
  const [reached, setReached] = React.useState(false)

  // ── Selection lives in the address, so Back and shared links work ──────

  const go = React.useCallback((id: string | null, to: string | null = null) => {
    const url = new URL(window.location.href)
    const hash = hashFor(id, to ?? undefined)
    if (url.hash !== hash) {
      url.hash = hash
      window.history.pushState({ graphStep: true }, '', url)
      setCanGoBack(true)
    }
    showSelected(id)
    setDestination(to)
    setRouting(false)
    setRouteQuery('')
  }, [])
  const select = React.useCallback((id: string | null) => go(id), [go])

  const known = loaded !== null
  const nodesRef = React.useRef(graph.nodes)
  React.useEffect(() => { nodesRef.current = graph.nodes }, [graph])
  React.useEffect(() => {
    if (!known) return
    const restore = () => {
      const params = new URLSearchParams(location.hash.slice(1))
      const find = (name: string) => nodesRef.current.find(item => item.id === params.get(name))
      const node = find('node')
      const to = node && find('to')
      const kinds = [node?.kind, to?.kind].filter(kind => kind !== undefined)
      if (kinds.length) setEnabled(previous => kinds.every(kind => previous.has(kind)) ? previous : new Set([...previous, ...kinds]))
      showSelected(node?.id ?? null)
      setDestination(to?.id ?? null)
      setCanGoBack(Boolean(window.history.state?.graphStep))
    }
    const move = () => { restore(); setQuery(''); setRouting(false) }
    // Not `move`: someone may have started typing while the graph was on its way.
    restore()
    window.addEventListener('popstate', move)
    window.addEventListener('hashchange', move)
    return () => {
      window.removeEventListener('popstate', move)
      window.removeEventListener('hashchange', move)
    }
  }, [known])

  // ── What's visible, and how it connects ────────────────────────────────

  const { counts } = summary
  const byId = React.useMemo(() => new Map(graph.nodes.filter(node => enabled.has(node.kind)).map(node => [node.id, node])), [graph, enabled])
  const edges = React.useMemo(() => graph.edges.filter(edge => byId.has(edge.source) && byId.has(edge.target)), [graph, byId])
  const links = React.useMemo(() => adjacency(edges), [edges])
  const visibleCount = KINDS.reduce((sum, k) => sum + (enabled.has(k.kind) ? counts[k.kind] : 0), 0)
  const selectedNode = selected === null ? undefined : byId.get(selected)
  const connections = selected === null ? undefined : links.get(selected)

  // Companions, then things to read, then topics with the most specific first.
  const neighbours = React.useMemo(() => {
    const rank = (node: KGNode) => connections?.get(node.id)?.has('Companion Lab and essay') ? 0 : isHubKind(node.kind) ? 2 : 1
    return [...connections?.keys() ?? []]
      .map(id => byId.get(id)!)
      .sort((a, b) => rank(a) - rank(b) || (isHubKind(a.kind) ? links.get(a.id)!.size - links.get(b.id)!.size : 0))
  }, [connections, byId, links])
  const closest = React.useMemo(() => selected && !destination ? closestItems(links, selected) : [], [links, selected, destination])
  const path = React.useMemo(
    () => selected && destination && byId.has(selected) && byId.has(destination) ? findPath(links, selected, destination) : null,
    [links, byId, selected, destination],
  )
  const topHubs = React.useMemo(() => {
    if (!loaded) return summary.top
    return graph.nodes
      .filter((node) => isHubKind(node.kind) && enabled.has(node.kind))
      .map((node) => ({ node: node as ListedNode, links: links.get(node.id)?.size ?? 0 }))
      .sort((a, b) => b.links - a.links)
      .slice(0, 8)
  }, [loaded, summary.top, graph, enabled, links])

  // ── Search ─────────────────────────────────────────────────────────────

  const searching = reached || Boolean(query || routeQuery)
  const fullIndex = useSearchIndex(summary.searchUrl, searching)
  const titleIndex = React.useMemo(() => searching && known ? buildKnowledgeSearchIndex(graph.nodes.map(node => ({
    id: node.id, kind: node.kind, title: node.label, summary: node.blurb,
  }))) : null, [graph, known, searching])
  const lookUp = React.useCallback((text: string): { hits: Hit[]; close: boolean } => {
    const index = fullIndex && fullIndex !== 'unavailable' ? fullIndex : titleIndex
    if (!index || !text.trim()) return { hits: [], close: false }
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
    const hits = searchKnowledge(index, text, { kinds: [...enabled], limit: 7 })
      .map(id => byId.get(id)).filter((node): node is KGNode => Boolean(node))
      .map(node => ({ node, inside: !words.every(word => node.label.toLowerCase().includes(word)) }))
    if (hits.length || (summary.searchUrl && fullIndex === null)) return { hits, close: false }
    return { hits: similarTitles([...byId.values()], text).map(node => ({ node, inside: false })), close: true }
  }, [fullIndex, titleIndex, enabled, byId, summary.searchUrl])
  const deferred = React.useDeferredValue(query)
  const found = React.useMemo(() => lookUp(deferred), [lookUp, deferred])
  const routeFound = React.useMemo(() => {
    const result = lookUp(routeQuery)
    return { ...result, hits: result.hits.filter(hit => hit.node.id !== selected) }
  }, [lookUp, routeQuery, selected])
  const statusFor = (text: string, hits: Hit[]) => !text.trim() || hits.length ? null
    : !known || (summary.searchUrl && fullIndex === null) ? 'Loading document search…' : 'No matching nodes'

  // Slash reaches the search from anywhere on the page that isn't a text box.
  React.useEffect(() => {
    const reach = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
      if ((event.target as HTMLElement).closest?.('input, textarea, select, [contenteditable], [role="dialog"]')) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', reach)
    return () => window.removeEventListener('keydown', reach)
  }, [])

  // ── The map ────────────────────────────────────────────────────────────

  const wanted = React.useRef({ enabled, mode, paused, selected, path, layouts: loaded?.layouts })
  React.useEffect(() => { wanted.current = { enabled, mode, paused, selected, path, layouts: loaded?.layouts } })
  React.useEffect(() => {
    if (!known || !canvasRef.current || !screenRef.current) return
    const { layouts } = wanted.current
    if (!layouts) return
    const view = new GraphMap(canvasRef.current, screenRef.current, {
      graph: { nodes: nodesRef.current, edges: edgesRef.current }, layouts,
      onSelect: select,
      onZoom: zoom => zoomed.current?.(zoom),
      onReady: () => setMapReady(true),
    })
    map.current = view
    view.setKinds(wanted.current.enabled)
    view.setMode(wanted.current.mode)
    return () => { view.destroy(); map.current = null }
  }, [known, select])
  const edgesRef = React.useRef(graph.edges)
  React.useLayoutEffect(() => { edgesRef.current = graph.edges; nodesRef.current = graph.nodes }, [graph])
  React.useEffect(() => { if (loaded) map.current?.setLayouts(loaded.layouts) }, [loaded])
  React.useEffect(() => map.current?.setKinds(enabled), [enabled, known])
  React.useEffect(() => map.current?.setMode(mode), [mode, known])
  React.useEffect(() => map.current?.select(selectedNode ? selected : null), [selected, selectedNode, known])
  React.useEffect(() => map.current?.setPath(path ?? []), [path, known])

  const toggleKind = (kind: NodeKind, on: boolean) => {
    if (!on && selectedNode?.kind === kind) select(null)
    setEnabled((previous) => {
      const next = new Set(previous)
      if (on) next.add(kind)
      else next.delete(kind)
      return next
    })
  }

  const focusNode = (id: string) => {
    select(id)
    setQuery('')
    if (window.matchMedia('(max-width: 860px)').matches) document.getElementById('kg-details')?.focus()
  }

  const onCanvasKey = (event: React.KeyboardEvent) => {
    const step = 44
    if (event.key === 'ArrowUp') map.current?.panBy(0, step)
    else if (event.key === 'ArrowDown') map.current?.panBy(0, -step)
    else if (event.key === 'ArrowLeft') map.current?.panBy(step, 0)
    else if (event.key === 'ArrowRight') map.current?.panBy(-step, 0)
    else if (event.key === '+' || event.key === '=') map.current?.zoomBy(1.2)
    else if (event.key === '-') map.current?.zoomBy(1 / 1.2)
    else if (event.key === 'Escape') select(null)
    else if (event.key === 'Enter' && selectedNode?.href) router.push(selectedNode.href)
    else return
    event.preventDefault()
  }

  const picture = selectedNode && (selectedNode.thumbnail || (selectedNode.art && markFor(selectedNode.art)))
  const most = Math.max(1, ...KINDS.map((k) => counts[k.kind]))
  const linkCount = connections?.size ?? 0

  return (
    <div className="kg-console" aria-label="knowledge console" inert={!awake} data-pagefind-ignore="all">
      <header className="kg-plate">
        <span className="kg-power" aria-hidden />
        <strong>Map controls</strong>
        <nav className="kg-section-nav" aria-label="Graph sections">
          {[['kg-map','Map'],['kg-details','Details'],['kg-layers','Layers']].map(([id, label]) => (
            <button type="button" key={id} onClick={() => document.getElementById(id)?.focus()}>{label}</button>
          ))}
        </nav>
        <Button aria-pressed={paused} onClick={() => {
          setPaused(!paused)
          map.current?.setPaused(!paused)
        }}>{paused ? 'Resume layout' : 'Pause layout'}</Button>
      </header>
      <div className="kg-top">
        <Lcd tag="View" size="sm" className="kg-status">
          <span className="kg-status-line">
            <b>{mode}</b>
            <span aria-hidden>·</span>
            <LcdDigits value={String(visibleCount)} ghost="888" /> nodes
            <span aria-hidden>·</span>
            {loaded ? edges.length : summary.links} links
            {mode === 'orbit' && !selectedNode && <span className="kg-hint"> · Choose a centre</span>}
            {mode === 'drift' && !selectedNode && <span className="kg-hint"> · Drag to pan</span>}
            {mode === 'cloud' && <span className="kg-hint"> · Drag to rotate</span>}
          </span>
        </Lcd>
        <NodeSearch
          label="Search graph" placeholder="Title, topic or phrase" listLabel="Search results" icon={<Search size={13} aria-hidden />}
          query={query} setQuery={setQuery} hits={found.hits} close={found.close} status={statusFor(query, found.hits)}
          onReach={() => setReached(true)} onPick={(node) => focusNode(node.id)} inputRef={searchRef}
        />
        {query.trim() && fullIndex === 'unavailable' && (
          <p className="sr-only" role="status">Document search unavailable. Searching titles and summaries.</p>
        )}
      </div>

      <div className="kg-body">
        <div className="kg-rail" id="kg-layers" tabIndex={-1} role="group" aria-label="Layer switches">
          <BarGraph label="nodes per layer" values={KINDS.map((k) => (enabled.has(k.kind) ? counts[k.kind] / most : 0))} segments={16} />
          {KINDS.map((k) => (
            <div key={k.kind} className="kg-rail-row">
              <SpringSwitch
                label={`${k.label} ${counts[k.kind]}`}
                checked={enabled.has(k.kind)}
                onChange={(on) => {
                  haptic('medium')
                  toggleKind(k.kind, on)
                }}
              />
            </div>
          ))}
        </div>

        <div className="kg-display" id="kg-map" tabIndex={-1} aria-label="Map">
          <Display label={`map · ${visibleCount} nodes`} aspect="auto">
            <div ref={screenRef} className="kg-screen">
              <canvas
                ref={canvasRef}
                role="img"
                tabIndex={0}
                aria-label={`Knowledge graph: ${counts.blog} posts, ${counts.lab} lab studies, ${counts.study} chapters, linked by tags and concepts. Arrow keys pan or tumble, plus and minus zoom, Enter opens the selected node.`}
                onKeyDown={onCanvasKey}
              />
              <div className="kg-map-boot" data-ready={mapReady} aria-hidden={mapReady} role={mapReady ? undefined : 'status'}>
                {failed
                  ? <p>The map couldn’t load. <Button onClick={retry}>Try again</Button></p>
                  : <><KnowledgeBootConstellation /><span>drawing the map</span></>}
              </div>
            </div>
          </Display>
        </div>

        <aside className="kg-panel" id="kg-details" tabIndex={-1} aria-label="Node details">
          <span data-kit="label" className="kg-layout-label">Layout</span>
          <SegmentedPicker
            label="layout"
            value={mode}
            onChange={(value) => {
              haptic('selection')
              setMode(value)
            }}
            options={LAYOUTS}
          />
          <div className="kg-panel-head"><h2>{selectedNode ? 'Selected item' : 'Browse topics'}</h2>
            {canGoBack && <button type="button" onClick={() => window.history.back()}><Undo2 size={14} aria-hidden /> Back</button>}
          </div>
          <p className="sr-only" aria-live="polite">
            {selectedNode && `${selectedNode.label}, ${selectedNode.kind}, ${linkCount} ${linkCount === 1 ? 'link' : 'links'}`}
          </p>
          {selectedNode && <Lcd size="md" className="kg-readout">
            <div className="kg-selection" key={selectedNode.id}>
              <div className="kg-sel-head">
                {picture && <img src={picture} alt="" width={56} height={56} data-kind={selectedNode.kind} className="kg-sel-art" decoding="async" />}
                <Badge tone={KINDS.find((k) => k.kind === selectedNode.kind)?.tone ?? 'neutral'}>{selectedNode.kind}</Badge>
                {selectedNode.meta && <span className="kg-meta">{selectedNode.meta}</span>}
                <span className="kg-meta">{linkCount} link{linkCount === 1 ? '' : 's'}</span>
              </div>
              <div className="kg-sel-title">{selectedNode.label}</div>
              {selectedNode.blurb && <p className="kg-sel-blurb">{selectedNode.blurb}</p>}
              <div className="kg-sel-actions">
                {selectedNode.preview && <KnowledgePreview node={selectedNode} />}
                {selectedNode.href && (
                  <Button tone={selectedNode.preview ? 'secondary' : 'primary'} render={<Link href={selectedNode.href} prefetch={false} />}>Open page</Button>
                )}
                {linkCount > 0 && !destination && !routing && (
                  <Button onClick={() => { setRouting(true); setReached(true); requestAnimationFrame(() => routeRef.current?.focus()) }}>
                    <Route size={14} aria-hidden /> Find a route
                  </Button>
                )}
              </div>
            </div>
          </Lcd>}
          {selectedNode && routing && (
            <NodeSearch
              label="Route to" placeholder="Another title or topic" listLabel="Route destinations" icon={<Route size={13} aria-hidden />}
              query={routeQuery} setQuery={setRouteQuery} hits={routeFound.hits} close={routeFound.close} status={statusFor(routeQuery, routeFound.hits)}
              onPick={(node) => go(selectedNode.id, node.id)} onCancel={() => setRouting(false)} inputRef={routeRef}
            />
          )}
          {selectedNode && destination && (
            <section className="kg-route" aria-label="Route">
              <div className="kg-route-head">
                <h3>{path ? `${path.length - 1} ${path.length === 2 ? 'step' : 'steps'} to ${byId.get(destination)?.label}` : 'No route through the visible layers'}</h3>
                <button type="button" aria-label="Clear route" onClick={() => select(selectedNode.id)}><X size={15} aria-hidden /></button>
              </div>
              {path && <ol>
                {path.map((id, i) => {
                  const node = byId.get(id)!
                  return (
                    <li key={id}>
                      <button type="button" aria-current={id === selected || undefined} onClick={() => focusNode(id)}>
                        <NodeMark node={node} />
                        <span>{node.label}<small className="kg-row-sub">{i ? [...links.get(path[i - 1])!.get(id)!].join(', ') : node.kind}</small></span>
                      </button>
                    </li>
                  )
                })}
              </ol>}
            </section>
          )}
          <div className="kg-neighbors">
            {selectedNode && neighbours.length === 0 ? (
              <p className="kg-empty">This item has no connections in the visible layers.</p>
            ) : selectedNode ? (
              <ItemList
                label="Connections"
                rows={neighbours}
                rowKey={(node) => node.id}
                value={selected ?? ''}
                onValueChange={select}
                columns={[
                  { key: 'mark', label: '', width: '2.1rem', render: (node: KGNode) => <NodeMark node={node} /> },
                  { key: 'label', label: 'Connected items', width: 'minmax(0, 1fr)', render: (node: KGNode) => <span title={node.label}>{node.label}<small className="block kg-row-sub">{node.kind} · {[...(connections?.get(node.id) ?? [])].join(', ')}</small></span> },
                ]}
              />
            ) : (
              <ItemList
                label="Topics by link count"
                rows={topHubs}
                rowKey={(row) => row.node.id}
                value={selected ?? ''}
                onValueChange={focusNode}
                columns={[
                  { key: 'mark', label: '', width: '2.1rem', render: (row: typeof topHubs[number]) => <NodeMark node={row.node} /> },
                  { key: 'label', label: 'Topic', width: 'minmax(0, 1fr)', render: (row: typeof topHubs[number]) => <span title={row.node.label}>{row.node.label}<small className="block kg-row-sub">{row.node.kind}</small></span> },
                  { key: 'links', label: 'links', width: '2.2rem', align: 'end', render: (row: typeof topHubs[number]) => <span className="kg-links">{row.links}</span> },
                ]}
              />
            )}
          </div>
          {selectedNode && closest.length > 0 && (
            <section className="kg-closest" aria-label="Closest items">
              <h3>Closest items</h3>
              <ul>
                {closest.map(({ id, shared }) => (
                  <li key={id}>
                    <button type="button" onClick={() => focusNode(id)}>
                      <NodeMark node={byId.get(id)!} />
                      <span>{byId.get(id)!.label}<small className="kg-row-sub">shares {[...new Set(shared.map(via => byId.get(via)!.label))].join(', ')}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <Deck map={map} zoomed={zoomed} onReset={() => { select(null); map.current?.reset() }} />
    </div>
  )
}
