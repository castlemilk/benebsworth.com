'use client'

import { memo, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronLeft, Download, Shuffle } from 'lucide-react'
import { STUDIES, type Study } from '@/lib/generative-svg/model'
import { SpatialViewer } from './spatial-viewer'
import { homeView, spatialIds, type SpatialId } from '@/lib/generative-svg/spatial'
import { Composer } from './composer'
import { presets } from '@/lib/generative-svg/composition'
import { renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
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
const thumbnail = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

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
      <div className={styles.controls}>
        <label>
          Explore{' '}
          <select value={root.id} onChange={(e) => visit(STUDIES.find((s) => s.id === e.target.value)!)}>
            {STUDIES.map((s) => (
              <option value={s.id} key={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <button type="button" disabled={trail.length === 1} onClick={() => setTrail(trail.slice(0, -1))}>
          ← Back one step
        </button>
        <button type="button" onClick={() => compose(root)}>
          Build related sheet
        </button>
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
          <img src={thumbnail(renderStudySvg(root, {}, specimenInk(root, ink)))} width={320} height={240} alt="" />
          <strong aria-live="polite">{root.title}</strong>
          <small>Edit study ↗</small>
        </button>
        {edges.map(({ study, reason }, i) => (
          <button key={i} type="button" className={styles.node} onClick={() => visit(study)}>
            <img
              src={thumbnail(renderStudySvg(study, {}, specimenInk(study, ink)))}
              width={320}
              height={240}
              alt=""
            />
            <span>
              {study.title}
              <small>{reason}</small>
            </span>
          </button>
        ))}
      </div>
      <p>
        Follow a thumbnail to move through the graph. Shared tags, subject and drawing method determine the nearest
        studies.
      </p>
    </>
  )
}

export const Atlas = memo(function Atlas({ edit, theme }: { edit: Edit; theme: Appearance['theme'] }) {
  const ink = useMemo(() => atlasInk(theme), [theme])
  const [recipe, setRecipe] = useState(presets['Retinal print'])
  const [group, setGroup] = useState<keyof typeof series>('Life sciences')
  const [spatial, setSpatial] = useState<SpatialId>('jellyfish-bell')
  const [view, setView] = useState(homeView)
  const [mode, setMode] = useState<'sheet' | 'graph' | 'compose' | 'spatial'>('sheet')
  useEffect(() => {
    function follow() {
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
        <div className={styles.switches}>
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
            <span className={styles.longLabel}>Knowledge </span>graph
          </button>
        </div>
        <div className={styles.browse}>
          <a href="#svg-studies">All {STUDIES.length} studies ↓</a>
          <button
            type="button"
            aria-expanded={collections}
            aria-controls="library-collections"
            onClick={() => setCollections(!collections)}
          >
            Collections <ChevronDown size={16} aria-hidden />
          </button>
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
        <Graph ink={ink} edit={edit} trail={trail} setTrail={setTrail} compose={compose} />
      ) : (
        <>
          {source && (
            <div className={styles.controls}>
              <span>Related to {source.title}</span>
              <button type="button" onClick={() => compose()}>
                Back to gallery
              </button>
            </div>
          )}
          <div className={`${styles.controls} ${styles.sheets}`}>
            {!source && (
              <label>
                Series
                <select
                  value={group}
                  onChange={(e) => {
                    setGroup(e.target.value as keyof typeof series)
                    setNumber(0)
                  }}
                >
                  {Object.keys(series).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
            )}
            <span aria-live="polite">
              Sheet {String(number + 1).padStart(3, '0')} / {items.length} SVGs
            </span>
            <button
              type="button"
              disabled={!number}
              aria-label="Previous sheet"
              onClick={() => setNumber(number - 1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Generate variation"
              title="Generate variation"
              disabled={number === 9999}
              onClick={() => setNumber(number + 1)}
            >
              <Shuffle size={16} aria-hidden /> <span>Generate variation</span>
            </button>
            <button
              type="button"
              aria-label="Download sheet"
              title="Download sheet"
              onClick={() => downloadSheet(items, number + 1)}
            >
              <Download size={17} aria-hidden /> <span>Download sheet</span>
            </button>
          </div>
          <div className={styles.grid}>
            {items.map(({ study, values, svg }, i) => (
              <button
                key={study.id}
                type="button"
                aria-label={'Edit ' + study.title}
                onClick={() => edit(study, values)}
              >
                <img src={thumbnail(svg)} width={320} height={240} alt="" />
                <span>
                  <small aria-hidden>{String(i + 1).padStart(2, '0')}</small>
                  {study.title}
                </span>
              </button>
            ))}
          </div>
          <p>
            Pick a drawing to edit it. The transparent SVG contains {items.length} separate groups using the
            current theme.
          </p>
        </>
      )}
    </section>
  )
})
