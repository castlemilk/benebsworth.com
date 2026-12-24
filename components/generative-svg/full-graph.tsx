'use client'

import { memo, useMemo, useRef, useState } from 'react'
import { Maximize2, Minus, Plus, RotateCcw, Search, Sparkles, Tag } from 'lucide-react'
import { STUDIES, type Study } from '@/lib/generative-svg/model'
import { STUDY_CATEGORIES } from '@/lib/generative-svg/registry'
type StudyCategory = Study['category']
import { neighbours, specimenInk } from '@/lib/generative-svg/atlas'
import { renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
import { GammaButton } from '@/components/gamma/GammaButton'
import { Badge } from '@/components/gamma/Badge'
import styles from './full-graph.module.css'

type Edit = (study: Study, values?: Record<string, number>) => void

interface GraphNode {
  study: Study
  x: number
  y: number
  clusterIndex: number
  degree: number
}

interface GraphEdge {
  source: string
  target: string
  reason: string
  cross: boolean
}

const CATEGORY_COLORS: Record<StudyCategory, { light: string; dark: string }> = {
  Physics: { light: '#0f766e', dark: '#5eead4' },
  Mathematics: { light: '#1d4ed8', dark: '#93c5fd' },
  Illustration: { light: '#b45309', dark: '#fcd34d' },
  Electronics: { light: '#7c3aed', dark: '#c4b5fd' },
  Algorithms: { light: '#be123c', dark: '#fda4af' },
  'Distributed systems': { light: '#0369a1', dark: '#7dd3fc' },
  Biology: { light: '#15803d', dark: '#86efac' },
  Anatomy: { light: '#b91c1c', dark: '#fca5a5' },
}

const CANVAS_W = 1960
const CANVAS_H = 1240
const CX = CANVAS_W / 2
const CY = CANVAS_H / 2

const thumbnail = (svg: string) =>
  'data:image/svg+xml;charset=utf-8,' +
  svg.replace(/[%#"<>]/g, (ch) =>
    ch === '%' ? '%25' : ch === '#' ? '%23' : ch === '"' ? '%22' : ch === '<' ? '%3C' : '%3E',
  )

function buildGraphLayout() {
  const groups = new Map<StudyCategory, Study[]>()
  for (const cat of STUDY_CATEGORIES) groups.set(cat, [])
  for (const study of STUDIES) groups.get(study.category)!.push(study)

  // Spacious non-overlapping constellation layout engineered for 1,000 vectors across 8 disciplines
  const slots: Record<StudyCategory, [number, number]> = {
    Illustration: [1490, 620],
    Mathematics: [820, 960],
    Physics: [355, 790],
    Electronics: [320, 275],
    Biology: [670, 185],
    Anatomy: [950, 175],
    Algorithms: [870, 480],
    'Distributed systems': [1360, 175],
  }

  const clusterMeta: Array<{ category: StudyCategory; cx: number; cy: number; radius: number; count: number }> =
    STUDY_CATEGORIES.map((category) => {
      const items = groups.get(category) ?? []
      const [cx, cy] = slots[category]
      const radius = Math.sqrt(items.length) * 14.8 + 24
      return { category, cx, cy, radius, count: items.length }
    })

  const nodes: GraphNode[] = []
  const byId = new Map<string, GraphNode>()
  const goldenAngle = 2.399963229728653

  clusterMeta.forEach((cluster, clusterIndex) => {
    const items = groups.get(cluster.category) ?? []
    const sorted = [...items].sort((a, b) => (a.tags[0] ?? '').localeCompare(b.tags[0] ?? '') || a.id.localeCompare(b.id))
    sorted.forEach((study, idx) => {
      const r = idx === 0 ? 0 : Math.sqrt((idx + 0.4) / sorted.length) * (cluster.radius * 0.9)
      const theta = idx * goldenAngle + clusterIndex * 0.7
      const x = Math.round(Math.max(48, Math.min(CANVAS_W - 48, cluster.cx + r * Math.cos(theta))) * 10) / 10
      const y = Math.round(Math.max(48, Math.min(CANVAS_H - 48, cluster.cy + r * Math.sin(theta))) * 10) / 10
      const node: GraphNode = { study, x, y, clusterIndex, degree: 0 }
      nodes.push(node)
      byId.set(study.id, node)
    })
  })

  // Build deduplicated semantic edges (top 2 strongest neighbors per study)
  const edgeMap = new Map<string, GraphEdge>()
  for (const study of STUDIES) {
    const top = neighbours(study).slice(0, 2)
    for (const edge of top) {
      const a = study.id < edge.study.id ? study.id : edge.study.id
      const b = study.id < edge.study.id ? edge.study.id : study.id
      const key = `${a}::${b}`
      if (!edgeMap.has(key)) {
        const cross = study.category !== edge.study.category
        edgeMap.set(key, { source: a, target: b, reason: edge.reason, cross })
        byId.get(a)!.degree++
        byId.get(b)!.degree++
      }
    }
  }

  // Pre-build compound SVG path strings so 700+ edges render as 2 DOM nodes instead of 700 <line> nodes!
  const edges = [...edgeMap.values()]
  let intraPath = ''
  let crossPath = ''
  for (const edge of edges) {
    const a = byId.get(edge.source)!
    const b = byId.get(edge.target)!
    const seg = `M${a.x} ${a.y}L${b.x} ${b.y}`
    if (edge.cross) crossPath += seg
    else intraPath += seg
  }

  return { nodes, byId, edges, intraPath, crossPath, clusterMeta }
}

type GraphData = ReturnType<typeof buildGraphLayout>
let cachedGraphData: GraphData | null = null
function getGraphData(): GraphData {
  if (!cachedGraphData) cachedGraphData = buildGraphLayout()
  return cachedGraphData
}

const BaseEdgesLayer = memo(function BaseEdgesLayer({
  graphData,
  matchingIds,
}: {
  graphData: GraphData
  matchingIds: Set<string> | null
}) {
  const { activePath, dimPath } = useMemo(() => {
    if (!matchingIds) return { activePath: '', dimPath: '' }
    let active = ''
    let dim = ''
    for (const edge of graphData.edges) {
      const a = graphData.byId.get(edge.source)!
      const b = graphData.byId.get(edge.target)!
      const seg = `M${a.x} ${a.y}L${b.x} ${b.y}`
      if (matchingIds.has(edge.source) && matchingIds.has(edge.target)) active += seg
      else dim += seg
    }
    return { activePath: active, dimPath: dim }
  }, [graphData, matchingIds])

  if (!matchingIds) {
    return (
      <g className={styles.baseEdges} aria-hidden="true">
        <path d={graphData.intraPath} fill="none" stroke="currentColor" strokeWidth={0.65} strokeOpacity={0.18} />
        <path d={graphData.crossPath} fill="none" stroke="currentColor" strokeWidth={0.75} strokeOpacity={0.12} />
      </g>
    )
  }
  return (
    <g className={styles.baseEdges} aria-hidden="true">
      {dimPath && <path d={dimPath} fill="none" stroke="currentColor" strokeWidth={0.55} strokeOpacity={0.03} />}
      {activePath && <path d={activePath} fill="none" stroke="currentColor" strokeWidth={0.85} strokeOpacity={0.28} />}
    </g>
  )
})

export const FullKnowledgeGraph = memo(function FullKnowledgeGraph({
  edit,
  compose,
  ink,
  theme,
  activeStudy,
  onSelectStudy,
  externalQuery,
  externalCategory,
  externalTag,
  hideInternalSearch = false,
}: {
  edit: Edit
  compose: (study: Study) => void
  ink: Partial<Appearance>
  theme: Appearance['theme']
  activeStudy: Study
  onSelectStudy: (study: Study) => void
  externalQuery?: string
  externalCategory?: StudyCategory | 'All'
  externalTag?: string
  hideInternalSearch?: boolean
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [internalCategory, setInternalCategory] = useState<StudyCategory | 'All'>('All')
  const [internalQuery, setInternalQuery] = useState('')
  const [showLabels, setShowLabels] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  const query = externalQuery !== undefined ? externalQuery : internalQuery
  const categoryFilter = externalCategory !== undefined ? externalCategory : internalCategory

  const graphData = useMemo(() => getGraphData(), [])
  const focusId = hoveredId ?? activeStudy.id
  const focusNode = graphData.byId.get(focusId) ?? graphData.nodes[0]
  const focusNeighbors = useMemo(() => neighbours(focusNode.study).slice(0, 8), [focusNode.study])
  const focusNeighborIds = useMemo(() => new Set(focusNeighbors.map((e) => e.study.id)), [focusNeighbors])

  const normalizedQuery = query.trim().toLowerCase()
  const matchingIds = useMemo(() => {
    if (!normalizedQuery && categoryFilter === 'All' && !externalTag) return null
    const set = new Set<string>()
    for (const node of graphData.nodes) {
      const s = node.study
      const catOk = categoryFilter === 'All' || s.category === categoryFilter
      const tagOk = !externalTag || s.tags.includes(externalTag)
      const qOk =
        !normalizedQuery ||
        s.title.toLowerCase().includes(normalizedQuery) ||
        s.id.toLowerCase().includes(normalizedQuery) ||
        s.tags.some((t) => t.toLowerCase().includes(normalizedQuery)) ||
        s.aliases.some((a) => a.toLowerCase().includes(normalizedQuery))
      if (catOk && tagOk && qOk) set.add(s.id)
    }
    return set
  }, [graphData, normalizedQuery, categoryFilter, externalTag])

  const previewSvg = useMemo(
    () => thumbnail(renderStudySvg(activeStudy, {}, specimenInk(activeStudy, ink))),
    [activeStudy, ink],
  )

  const activeNeighbors = useMemo(() => neighbours(activeStudy).slice(0, 6), [activeStudy])

  const resetCamera = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const colorFor = (cat: StudyCategory) => CATEGORY_COLORS[cat][theme === 'dark' ? 'dark' : 'light']

  const viewW = CANVAS_W / zoom
  const viewH = CANVAS_H / zoom
  const viewX = CX - viewW / 2 - pan.x
  const viewY = CY - viewH / 2 - pan.y

  return (
    <div className={styles.wrapper} data-theme={theme}>
      <div className={styles.controlsBar}>
        {!hideInternalSearch ? (
          <label className={styles.searchBox}>
            <Search size={14} aria-hidden />
            <input
              type="search"
              value={internalQuery}
              onChange={(e) => setInternalQuery(e.target.value)}
              placeholder={`Search all ${STUDIES.length} nodes (e.g. black hole, skull, fractal)…`}
              aria-label="Filter knowledge graph nodes"
            />
          </label>
        ) : (
          <span className={styles.syncedStatus}>
            Showing {matchingIds ? matchingIds.size : STUDIES.length} of {STUDIES.length} nodes · Click any node to inspect
          </span>
        )}

        <div className={styles.controlCluster}>
          <button
            type="button"
            className={styles.pillToggle}
            aria-pressed={showLabels}
            onClick={() => setShowLabels((v) => !v)}
          >
            <Tag size={13} aria-hidden />
            {showLabels ? 'Hide names' : 'Show names'}
          </button>

          <div className={styles.zoomGroup} role="group" aria-label="Graph zoom controls">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z / 1.25).toFixed(2))))}
            >
              <Minus size={14} aria-hidden />
            </button>
            <span className={styles.zoomReadout}>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(3.5, Number((z * 1.25).toFixed(2))))}
            >
              <Plus size={14} aria-hidden />
            </button>
            <button type="button" aria-label="Reset graph view" title="Reset view" onClick={resetCamera}>
              <RotateCcw size={13} aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {!hideInternalSearch && (
        <div className={styles.categoryPills} role="group" aria-label="Filter graph by discipline">
          <button
            type="button"
            className={styles.catPill}
            aria-pressed={categoryFilter === 'All'}
            onClick={() => setInternalCategory('All')}
          >
            All disciplines <span>{STUDIES.length}</span>
          </button>
          {graphData.clusterMeta.map((cluster) => (
            <button
              key={cluster.category}
              type="button"
              className={styles.catPill}
              aria-pressed={categoryFilter === cluster.category}
              onClick={() => setInternalCategory((cur) => (cur === cluster.category ? 'All' : cluster.category))}
            >
              <i style={{ background: colorFor(cluster.category) }} aria-hidden />
              {cluster.category} <span>{cluster.count}</span>
            </button>
          ))}
        </div>
      )}

      <div className={styles.stageGrid}>
        <div
          className={styles.canvasShell}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('[data-graph-node]')) return
            dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return
            const dx = (e.clientX - dragRef.current.x) / zoom
            const dy = (e.clientY - dragRef.current.y) / zoom
            setPan({ x: dragRef.current.px + dx, y: dragRef.current.py + dy })
          }}
          onPointerUp={() => {
            dragRef.current = null
          }}
          onPointerLeave={() => {
            dragRef.current = null
          }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return
            e.preventDefault()
            setZoom((z) => Math.max(0.75, Math.min(3.5, Number((z * (e.deltaY < 0 ? 1.12 : 0.89)).toFixed(2)))))
          }}
        >
          <svg
            className={styles.svgCanvas}
            viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
            role="region"
            aria-label={`Full vector knowledge graph of all ${STUDIES.length} studies`}
          >
            {/* Subtle orbital blueprint guides */}
            <g className={styles.guides} aria-hidden="true">
              <circle cx={CX} cy={CY} r={220} fill="none" stroke="currentColor" strokeDasharray="3 6" />
              <circle cx={CX} cy={CY} r={390} fill="none" stroke="currentColor" strokeDasharray="2 7" />
              <line x1={60} y1={CY} x2={CANVAS_W - 60} y2={CY} stroke="currentColor" strokeDasharray="2 8" />
              <line x1={CX} y1={40} x2={CX} y2={CANVAS_H - 40} stroke="currentColor" strokeDasharray="2 8" />
            </g>

            {/* Cluster halos and labels */}
            <g aria-hidden="true">
              {graphData.clusterMeta.map((cluster) => {
                const col = colorFor(cluster.category)
                const dimmed = categoryFilter !== 'All' && categoryFilter !== cluster.category
                return (
                  <g key={cluster.category} opacity={dimmed ? 0.14 : 0.9}>
                    <circle
                      cx={cluster.cx}
                      cy={cluster.cy}
                      r={cluster.radius + 10}
                      fill={col}
                      fillOpacity={theme === 'dark' ? 0.055 : 0.045}
                      stroke={col}
                      strokeOpacity={0.22}
                      strokeWidth={1}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={cluster.cx}
                      y={cluster.cy - cluster.radius - 16}
                      textAnchor="middle"
                      fill={col}
                      className={styles.clusterLabel}
                    >
                      {cluster.category.toUpperCase()} · {cluster.count}
                    </text>
                  </g>
                )
              })}
            </g>

            {/* Memoized base semantic graph edges (never re-reconciled on hover) */}
            <BaseEdgesLayer graphData={graphData} matchingIds={matchingIds} />

            {/* Highlighted active-node semantic arcs */}
            <g aria-hidden="true">
              {focusNeighbors.map(({ study }) => {
                const target = graphData.byId.get(study.id)
                if (!target) return null
                const mx = (focusNode.x + target.x) / 2
                const my = (focusNode.y + target.y) / 2
                const dx = target.x - focusNode.x
                const dy = target.y - focusNode.y
                const cxCtrl = mx - dy * 0.11
                const cyCtrl = my + dx * 0.11
                return (
                  <path
                    key={`focus-${study.id}`}
                    d={`M ${focusNode.x} ${focusNode.y} Q ${cxCtrl} ${cyCtrl} ${target.x} ${target.y}`}
                    fill="none"
                    stroke={colorFor(focusNode.study.category)}
                    strokeWidth={1.75 / Math.sqrt(zoom)}
                    strokeOpacity={0.85}
                  />
                )
              })}
            </g>

            {/* All 220 study nodes */}
            <g>
              {graphData.nodes.map((node) => {
                const s = node.study
                const isSelected = s.id === activeStudy.id
                const isHovered = s.id === hoveredId
                const isNeighbor = focusNeighborIds.has(s.id)
                const isMatch = !matchingIds || matchingIds.has(s.id)
                const col = colorFor(s.category)
                const baseR = isSelected ? 7.5 : isHovered ? 6.5 : isNeighbor ? 5.2 : s.tags.includes('scifi') ? 4.3 : 3.8
                const radius = baseR / Math.pow(zoom, 0.35)
                const showNodeLabel =
                  showLabels || isSelected || isHovered || (isNeighbor && zoom >= 1.15) || (matchingIds !== null && matchingIds.size <= 18 && isMatch)

                return (
                  <g
                    key={s.id}
                    data-graph-node={s.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${s.title} (${s.category})`}
                    className={styles.nodeGroup}
                    opacity={isMatch || isSelected || isNeighbor ? 1 : 0.16}
                    onMouseEnter={() => setHoveredId(s.id)}
                    onMouseLeave={() => setHoveredId((cur) => (cur === s.id ? null : cur))}
                    onClick={() => onSelectStudy(s)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onSelectStudy(s)
                      }
                    }}
                  >
                    {(isSelected || isHovered) && (
                      <circle cx={node.x} cy={node.y} r={radius * 2.15} fill={col} fillOpacity={0.18} />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={isSelected ? col : isNeighbor ? col : theme === 'dark' ? '#141b20' : '#faf8f3'}
                      stroke={col}
                      strokeWidth={(isSelected || isHovered ? 2.2 : 1.4) / Math.pow(zoom, 0.35)}
                    />
                    {showNodeLabel && (
                      <text
                        x={node.x + radius + 4}
                        y={node.y + 3.5}
                        className={isSelected || isHovered ? styles.nodeLabelActive : styles.nodeLabel}
                        fontSize={10.5 / Math.pow(zoom, 0.4)}
                      >
                        {s.title}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          </svg>

          <div className={styles.canvasFooter}>
            <span>
              <Sparkles size={12} aria-hidden /> {STUDIES.length} vectors · {graphData.edges.length} semantic links
              {matchingIds ? ` · ${matchingIds.size} highlighted` : ''}
            </span>
            <span>Drag to pan · Click any node to inspect</span>
          </div>
        </div>

        {/* Docked specimen inspector */}
        <aside className={styles.inspector} aria-label="Selected graph node">
          <div className={styles.inspectorPlate} data-surface={theme}>
            <img src={previewSvg} width={320} height={240} alt="" />
          </div>
          <div className={styles.inspectorHead}>
            <Badge tone="accent" variant="soft" size="sm">
              {activeStudy.category}
            </Badge>
            <h3>{activeStudy.title}</h3>
            <p className={styles.inspectorDesc}>{activeStudy.description}</p>
          </div>
          <div className={styles.inspectorTags}>
            {activeStudy.tags.slice(0, 5).map((t) => (
              <span key={t} className={styles.inspectorTag}>
                {t.replaceAll('-', ' ')}
              </span>
            ))}
          </div>
          <div className={styles.inspectorActions}>
            <GammaButton type="button" variant="primary" size="sm" onClick={() => edit(activeStudy)}>
              <Maximize2 size={13} aria-hidden />
              Edit in workbench
            </GammaButton>
            <GammaButton type="button" variant="secondary" size="sm" onClick={() => compose(activeStudy)}>
              Related sheet
            </GammaButton>
          </div>
          <div className={styles.neighborSection}>
            <h4>Nearest semantic neighbors</h4>
            <ul>
              {activeNeighbors.map(({ study, reason }) => (
                <li key={study.id}>
                  <button type="button" onClick={() => onSelectStudy(study)}>
                    <span>{study.title}</span>
                    <small>{reason}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
})
