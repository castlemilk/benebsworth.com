'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowLeft, ChevronDown, ChevronLeft, Download, Shuffle, Tag } from 'lucide-react'
import { STUDIES, type Study } from '@/lib/generative-svg/model'
import { SpatialViewer } from './spatial-viewer'
import { FullKnowledgeGraph } from './full-graph'
import { homeView, spatialIds, type SpatialId } from '@/lib/generative-svg/spatial'
import { Composer } from './composer'
import { useNear } from '@/components/motion/use-near'
import { presets } from '@/lib/generative-svg/composition'
import { renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { Badge } from '@/components/gamma/Badge'
import {
  edition,
  instruments,
  neighbours,
  atlasInk,
  specimenInk,
  series,
  sheetSvg,
} from '@/lib/generative-svg/atlas'
import styles from './atlas.module.css'

type Edit = (study: Study, values?: Record<string, number>) => void
const thumbnail = (svg: string) =>
  'data:image/svg+xml;charset=utf-8,' +
  svg.replace(/[%#"<>]/g, (ch) =>
    ch === '%' ? '%25' : ch === '#' ? '%23' : ch === '"' ? '%22' : ch === '<' ? '%3C' : '%3E',
  )

function downloadSheet(items: ReturnType<typeof edition>, number: number) {
  const url = URL.createObjectURL(new Blob([sheetSvg(items)], { type: 'image/svg+xml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = items[0].study.id + '-sheet-' + number + '.svg'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function Graph({
  edit,
  ink,
  trail,
  setTrail,
  compose,
}: {
  edit: Edit
  ink: Partial<Appearance>
  trail: Study[]
  setTrail: (history: Study[]) => void
  compose: (study: Study) => void
}) {
  const root = trail[trail.length - 1]
  const edges = neighbours(root).slice(0, 6)
  const visit = (study: Study) => setTrail([...trail, study])
  return (
    <>
      <div className={styles.toolbar}>
        <GammaSelect
          label="Explore"
          layout="inline"
          size="sm"
          className={styles.toolbarSelect}
          value={root.id}
          onChange={(e) => visit(STUDIES.find((s) => s.id === e.target.value)!)}
          options={STUDIES.map((s) => ({ value: s.id, label: s.title }))}
        />
        <div className={styles.toolbarActions}>
          <GammaButton
            type="button"
            variant="secondary"
            size="sm"
            disabled={trail.length === 1}
            onClick={() => setTrail(trail.slice(0, -1))}
          >
            <ArrowLeft size={14} aria-hidden />
            Back one step
          </GammaButton>
          <GammaButton type="button" variant="primary" size="sm" onClick={() => compose(root)}>
            Build related sheet
          </GammaButton>
        </div>
      </div>
      <div className={styles.graph}>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          {edges.map(({ study }, i) => (
            <line
              key={study.id}
              x1="50"
              y1="50"
              x2={i % 2 ? 83 : 17}
              y2={17 + Math.floor(i / 2) * 33}
              stroke="currentColor"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <button type="button" className={styles.hub} onClick={() => edit(root)}>
          <span className={styles.graphThumb}>
            <img src={thumbnail(renderStudySvg(root, {}, specimenInk(root, ink)))} width={320} height={240} alt="" />
          </span>
          <strong aria-live="polite">{root.title}</strong>
          <small>Edit study ↗</small>
        </button>
        {edges.map(({ study, reason }, i) => (
          <button key={i} type="button" className={styles.node} onClick={() => visit(study)}>
            <span className={styles.graphThumb}>
              <img
                src={thumbnail(renderStudySvg(study, {}, specimenInk(study, ink)))}
                width={320}
                height={240}
                alt=""
              />
            </span>
            <span className={styles.nodeMeta}>
              <span className={styles.nodeTitle}>{study.title}</span>
              <Badge tone="accent" variant="soft" size="sm">
                {reason}
              </Badge>
            </span>
          </button>
        ))}
      </div>
      <p className={styles.caption}>
        Follow a thumbnail to move through the graph. Shared tags, subject and drawing method determine the nearest
        studies.
      </p>
    </>
  )
}

/** One drawing of the sheet, worked out only once it is near the screen. */
function SheetDrawing({ item }: { item: ReturnType<typeof edition>[number] }) {
  const ref = useRef<HTMLImageElement>(null)
  const near = useNear(ref)
  return <img ref={ref} src={near ? thumbnail(item.svg) : undefined} width={320} height={240} alt="" />
}

export const Atlas = memo(function Atlas({ edit, theme }: { edit: Edit; theme: Appearance['theme'] }) {
  const ink = useMemo(() => atlasInk(theme), [theme])
  const [recipe, setRecipe] = useState(presets['Retinal print'])
  const [group, setGroup] = useState<keyof typeof series>('Folio plates')
  const [spatial, setSpatial] = useState<SpatialId>('jellyfish-bell')
  const [view, setView] = useState(homeView)
  const [mode, setMode] = useState<'sheet' | 'graph' | 'compose' | 'spatial'>('sheet')
  const [atlasDensity, setAtlasDensity] = useState<'4' | '6' | '8'>('6')
  const [showTileLabels, setShowTileLabels] = useState(true)
  const [graphScope, setGraphScope] = useState<'all' | 'local'>('local')
  useEffect(() => {
    function follow() {
      if (location.hash === '#atlas-graph') {
        setMode('graph')
        setGraphScope('all')
        document.getElementById('atlas')?.scrollIntoView?.({ block: 'start' })
        return
      }
      const id = spatialIds.find((id) => location.hash === '#3d/' + id)
      if (id) {
        setSpatial(id)
        setMode('spatial')
        setView(homeView)
        document.getElementById('atlas')?.scrollIntoView?.({ block: 'start' })
      }
    }
    follow()
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  function tab(next: typeof mode, id = spatial) {
    if (next === 'spatial' || location.hash.startsWith('#3d/')) {
      history.replaceState(history.state, '', next === 'spatial' ? '#3d/' + id : '#atlas')
    }
    setMode(next)
  }
  const [collections, setCollections] = useState(false)
  const [number, setNumber] = useState(0)
  const [trail, setTrail] = useState<Study[]>([instruments[0]])
  const [source, setSource] = useState<Study>()
  const compose = (study?: Study) => {
    setNumber(0)
    setSource(study)
    setMode('sheet')
  }
  const items = useMemo(() => edition(number, source, ink, series[group]), [number, source, ink, group])
  return (
    <section className={styles.atlas} aria-label="Vector atlas" id="atlas" data-theme={theme}>
      <div className={styles.bar}>
        <div className={styles.switches} role="group" aria-label="Atlas workspace mode">
          <button type="button" aria-pressed={mode === 'sheet'} onClick={() => tab('sheet')}>
            {source ? 'Related sheet' : 'Gallery'}
          </button>
          <button type="button" aria-pressed={mode === 'spatial'} onClick={() => tab('spatial')}>
            3D studio
          </button>
          <button type="button" aria-pressed={mode === 'compose'} onClick={() => tab('compose')}>
            Compose
          </button>
          <button
            type="button"
            aria-pressed={mode === 'graph'}
            aria-label="Knowledge graph"
            onClick={() => tab('graph')}
          >
            <span className={styles.switchText}>
              <span className={styles.longLabel}>Knowledge </span>graph
            </span>
          </button>
        </div>
        <div className={styles.browse}>
          <a href="#svg-studies" className={styles.browseLink}>
            All {STUDIES.length} studies <ArrowDown size={14} aria-hidden />
          </a>
          <GammaButton
            type="button"
            variant="secondary"
            size="sm"
            className={styles.collectionsToggle}
            aria-expanded={collections}
            aria-controls="library-collections"
            onClick={() => setCollections(!collections)}
          >
            Collections <ChevronDown size={15} aria-hidden className={styles.collectionsChevron} />
          </GammaButton>
        </div>
      </div>
      <nav
        id="library-collections"
        hidden={!collections}
        aria-label="Library collections"
        className={styles.collections}
      >
        <a href="#study-editor">SVG editor</a>
        <a href="#artwork">PNG artwork</a>
        <Link href="/vectors/grounded/" prefetch={false}>
          Grounded forms
        </Link>
        <a href="/vectors/originals/">Original vectors</a>
        <a href="/schol/">Schol · 3D anatomy</a>
      </nav>
      {mode === 'spatial' ? (
        <SpatialViewer
          id={spatial}
          select={(id) => {
            setSpatial(id)
            tab('spatial', id)
          }}
          view={view}
          setView={setView}
          theme={theme}
        />
      ) : mode === 'compose' ? (
        <Composer recipe={recipe} setRecipe={setRecipe} appearance={ink} />
      ) : mode === 'graph' ? (
        <>
          <div className={styles.graphScopeBar}>
            <div className={styles.miniSwitch} role="group" aria-label="Knowledge graph scope">
              <button type="button" aria-pressed={graphScope === 'all'} onClick={() => setGraphScope('all')}>
                All {STUDIES.length} items
              </button>
              <button type="button" aria-pressed={graphScope === 'local'} onClick={() => setGraphScope('local')}>
                Local focus
              </button>
            </div>
            <span className={styles.scopeHint}>
              {graphScope === 'all'
                ? 'Full constellation across all 8 disciplines — filter, pan, zoom, and inspect.'
                : 'Step neighbor-by-neighbor around one study.'}
            </span>
          </div>
          {graphScope === 'all' ? (
            <FullKnowledgeGraph
              edit={edit}
              compose={compose}
              ink={ink}
              theme={theme}
              activeStudy={trail[trail.length - 1]}
              onSelectStudy={(study) => setTrail([...trail, study])}
            />
          ) : (
            <Graph ink={ink} edit={edit} trail={trail} setTrail={setTrail} compose={compose} />
          )}
        </>
      ) : (
        <>
          {source && (
            <div className={styles.relatedBanner}>
              <span>Related to <strong>{source.title}</strong></span>
              <GammaButton type="button" variant="secondary" size="sm" onClick={() => compose()}>
                Back to gallery
              </GammaButton>
            </div>
          )}
          <div className={`${styles.toolbar} ${styles.sheets}`}>
            {!source && (
              <GammaSelect
                label="Series"
                layout="inline"
                size="sm"
                className={styles.seriesSelect}
                value={group}
                onChange={(e) => {
                  setGroup(e.target.value as keyof typeof series)
                  setNumber(0)
                }}
                options={Object.keys(series).map((name) => ({ value: name, label: name }))}
              />
            )}
            <span className={styles.sheetCounter} aria-live="polite">
              <Badge tone="neutral" variant="soft">
                Sheet {String(number + 1).padStart(3, '0')} / {items.length} SVGs
              </Badge>
            </span>
            <div className={styles.toolbarActions}>
              <div className={styles.miniSwitch} role="group" aria-label="Atlas grid density">
                {(['4', '6', '8'] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    aria-pressed={atlasDensity === cols}
                    onClick={() => setAtlasDensity(cols)}
                  >
                    {cols}×
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={styles.labelToggle}
                aria-pressed={!showTileLabels}
                onClick={() => setShowTileLabels((v) => !v)}
              >
                <Tag size={13} aria-hidden />
                {showTileLabels ? 'Hide names' : 'Show names'}
              </button>
              <GammaButton
                type="button"
                variant="secondary"
                size="sm"
                className={styles.iconBtn}
                disabled={!number}
                aria-label="Previous sheet"
                onClick={() => setNumber(number - 1)}
              >
                <ChevronLeft size={16} aria-hidden />
              </GammaButton>
              <GammaButton
                type="button"
                variant="secondary"
                size="sm"
                aria-label="Generate variation"
                title="Generate variation"
                disabled={number === 9999}
                onClick={() => setNumber(number + 1)}
              >
                <Shuffle size={15} aria-hidden /> <span className={styles.actionText}>Generate variation</span>
              </GammaButton>
              <GammaButton
                type="button"
                variant="primary"
                size="sm"
                aria-label="Download sheet"
                title="Download sheet"
                onClick={() => downloadSheet(items, number + 1)}
              >
                <Download size={15} aria-hidden /> <span className={styles.actionText}>Download sheet</span>
              </GammaButton>
            </div>
          </div>
          <div
            className={styles.grid}
            data-density={atlasDensity}
            data-labels={showTileLabels ? 'shown' : 'hidden'}
          >
            {items.map((item, i) => (
              <button
                key={item.study.id}
                type="button"
                className={styles.tile}
                aria-label={'Edit ' + item.study.title}
                title={item.study.title}
                onClick={() => edit(item.study, item.values)}
              >
                <span className={styles.tilePlate}>
                  <SheetDrawing item={item} />
                </span>
                {showTileLabels && (
                  <span className={styles.tileLabel}>
                    <small aria-hidden>{String(i + 1).padStart(2, '0')}</small>
                    <span>{item.study.title}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className={styles.caption}>
            Pick a drawing to edit it. The transparent SVG contains {items.length} separate groups using the
            current theme.
          </p>
        </>
      )}
    </section>
  )
})
