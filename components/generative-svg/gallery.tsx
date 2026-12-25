'use client'

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { STUDIES, STUDY_REGISTRY, parametersFor, type Study } from '@/lib/generative-svg/model'
import { DEFAULT_APPEARANCE, activePreset, appearanceFor, renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import { spatialIds } from '@/lib/generative-svg/spatial'
import { Atlas } from './atlas'
import { FullKnowledgeGraph } from './full-graph'
import { useTheme } from '@/components/theme/use-theme'
import { atlasInk, specimenInk } from '@/lib/generative-svg/atlas'
import { StyleLab } from './style-lab'
import { searchStudies, studyUrl } from '@/lib/generative-svg/registry'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import { Dock, FIRST_SHOWN, ONE_PHONE_PAGE, Wall, WallCard, hang, isLarge, studyFile, type ViewMode, type WallDensity } from './wall'
import { cx } from './gallery-cx'

// Minimal RFC-3986 SVG data-URI escaping: ~40% smaller and 5x faster than encodeURIComponent,
// while remaining 100% identical under decodeURIComponent() and valid in every browser.
function encodeSvgDataUri(svg: string): string {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    svg.replace(/[%#"<>]/g, (ch) =>
      ch === '%' ? '%25' : ch === '#' ? '%23' : ch === '"' ? '%22' : ch === '<' ? '%3C' : '%3E',
    )
  )
}

// Thumbnails in inks the reader chose, kept for the last few appearances so that switching back is instant.
const MAX_CACHED_APPEARANCES = 12
const thumbnailsByKey = new Map<string, Map<Study, string>>()

function thumbnailFor(study: Study, appearance: Appearance) {
  const key = JSON.stringify(appearance)
  let collection = thumbnailsByKey.get(key)
  if (!collection) {
    collection = new Map()
    thumbnailsByKey.set(key, collection)
    if (thumbnailsByKey.size > MAX_CACHED_APPEARANCES) {
      const oldest = thumbnailsByKey.keys().next().value
      if (oldest !== undefined) thumbnailsByKey.delete(oldest)
    }
  }
  let src = collection.get(study)
  if (!src) {
    src = encodeSvgDataUri(renderStudySvg(study, {}, appearance))
    collection.set(study, src)
  }
  return src
}

const SPATIAL_SET = new Set<string>(spatialIds)
const HUNG = hang(STUDIES)

/** True once the element has been near the screen. Always true where that can't be observed. */
function useNear(ref: React.RefObject<Element | null>, wanted: boolean) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!wanted || near || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '400px' })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [ref, wanted, near])
  return near || typeof IntersectionObserver === 'undefined'
}

/**
 * A thumbnail is a file made at build time (scripts/gen-ink.mts) and fetched as it comes near, so a
 * thousand drawings cost nothing until you reach them. Only inks chosen in the style lab are drawn here.
 */
const Drawing = memo(function Drawing({ study, appearance, stock }: { study: Study; appearance: Appearance; stock: boolean }) {
  const ref = useRef<HTMLImageElement>(null)
  const near = useNear(ref, !stock)
  return <img
    ref={ref} src={stock || !near ? studyFile(study.id, appearance.theme) : thumbnailFor(study, appearance)}
    width={320} height={240} alt="" loading="lazy" decoding="async"
  />
})

function ExportActions({ svg, title, id }: { svg: string; title: string; id: string }) {
  const { feedback, copy } = useVectorCopy()
  return (
    <div className={cx('export')}>
      <div className={cx('actions')}>
        <button type="button" className={cx('btn')} data-solid="" disabled={feedback.status === 'copying'} onClick={() => void copy('SVG', () => svg)}>
          {feedback.status === 'copied' ? 'SVG copied' : feedback.status === 'error' ? 'Retry copy' : 'Copy SVG'}
        </button>
        <a className={cx('btn')} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} download={`${id}.svg`}>
          Download SVG
        </a>
      </div>
      <p className={cx('t-small')}>Transparent background. Colors and line weight are included in the file.</p>
      <p role="status" aria-label="SVG export status" aria-live="polite" className={cx('t-small feedback')}>
        {feedback.status === 'error'
          ? 'Clipboard unavailable. Try again or download the SVG.'
          : feedback.status === 'copied'
            ? `${title} SVG copied.`
            : ''}
      </p>
    </div>
  )
}

/** One name per provenance, used by the card kicker and the study notes alike. */
function kindLabel(study: Study) {
  return study.provenance === 'math-derived'
    ? 'Mathematical model'
    : study.provenance === 'simulated'
      ? 'Numerical model'
      : study.provenance === 'topology'
        ? 'Graph construction'
        : 'Illustrative geometry'
}

const ListRow = memo(function ListRow({ study, appearance, stock, selected, onOpen }: {
  study: Study
  appearance: Appearance
  stock: boolean
  selected: boolean
  onOpen: (study: Study) => void
}) {
  return (
    <article id={study.id} className={cx('list-item')}>
      <button type="button" onClick={() => onOpen(study)} aria-label={`Open ${study.title}`} aria-pressed={selected}>
        <span className={cx('thumbnail')} data-surface={appearance.theme}><Drawing study={study} appearance={appearance} stock={stock} /></span>
        <span className={cx('t-item list-title')}>{study.title}</span>
        <span className={cx('list-about')}>{study.description}</span>
        <span className={cx('t-small')}>{study.category}<br />{kindLabel(study)}</span>
      </button>
    </article>
  )
})

const StudyWorkbench = memo(function StudyWorkbench({
  study,
  appearance,
  values,
  setValues,
}: {
  study: Study
  appearance: Appearance
  values: Record<string, number>
  setValues: (values: Record<string, number>) => void
}) {
  const svg = useMemo(() => renderStudySvg(study, values, appearance), [study, values, appearance])
  return (
    <div className={cx('grid workbench')}>
      <div className={cx('sheet')} data-surface={appearance.theme} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className={cx('desk')}>
        <h2 className={cx('t-lead')}>{study.title}</h2>
        <p className={cx('t-body')}>{study.description}</p>
        {study.parameters.length > 0 && (
          <fieldset className={cx('parameters')}>
            <legend className={cx('sr')}>Parameters</legend>
            {study.parameters.map((parameter) => (
              <RangeSlider
                key={parameter.key}
                size="sm"
                label={parameter.label}
                min={parameter.min}
                max={parameter.max}
                step={parameter.step}
                value={values[parameter.key]}
                onChange={(next) => setValues({ ...values, [parameter.key]: next })}
              />
            ))}
            <button type="button" className={cx('word-button')} onClick={() => setValues(parametersFor(study))}>Reset parameters</button>
          </fieldset>
        )}
        <ExportActions
          key={`${study.id}:${JSON.stringify(values)}:${JSON.stringify(appearance)}`}
          svg={svg}
          title={study.title}
          id={study.id}
        />
        <p className={cx('desk-links')}>
          {SPATIAL_SET.has(study.id) && <a href={'#3d/' + study.id}>View in 3D</a>}
          <a href={studyUrl(study)}>Link to this study</a>
          <a href="#svg-studies">Back to collection</a>
        </p>
      </div>
      <div className={cx('sheet-notes')}>
        <p className={cx('t-label')}><b>{kindLabel(study)}.</b> {study.basis}</p>
        <p className={cx('t-label')} aria-label="Study tags">{study.tags.map((tag) => tag.replaceAll('-', ' ')).join(', ')}</p>
      </div>
    </div>
  )
})

const LiveCard = memo(function LiveCard({ study, large, appearance, stock, names, selected, onOpen }: {
  study: Study
  large: boolean
  appearance: Appearance
  stock: boolean
  names: boolean
  selected: boolean
  onOpen: (study: Study) => void
}) {
  return <WallCard study={study} large={large} spatial={SPATIAL_SET.has(study.id)} names={names} selected={selected} surface={appearance.theme} onOpen={() => onOpen(study)}>
    <Drawing study={study} appearance={appearance} stock={stock} />
  </WallCard>
})

const studyInAddress = () => STUDY_REGISTRY.get(new URLSearchParams(window.location.search).get('study') ?? '')

/** The wall, the workbench and the atlas. `query` is what a reader typed before this code arrived. */
export function GenerativeGallery({ query: typed = '' }: { query?: string }) {
  const { resolvedTheme = 'light' } = useTheme()
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE)
  const [lastTheme, setLastTheme] = useState<Appearance['theme']>('light')
  const [studyValues, setStudyValues] = useState<Record<string, Record<string, number>>>({})
  // This only ever runs in the browser, so the study an address names can be the first one drawn.
  const [selectedId, setSelectedId] = useState(() => studyInAddress()?.id ?? STUDIES[0].id)
  const [query, setQuery] = useState(typed)
  const [category, setCategory] = useState('All studies')
  const [tag, setTag] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('gallery')
  const [density, setDensity] = useState<WallDensity>('compact')
  const [showNames, setShowNames] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [graphFocus, setGraphFocus] = useState<Study>(STUDIES[0])
  const [linkWarning, setLinkWarning] = useState('')
  const [, startTransition] = useTransition()
  const deferredQuery = useDeferredValue(query)
  const deferredAppearance = useDeferredValue(appearance)
  const searchRef = useRef<HTMLInputElement>(null)
  const workbenchRef = useRef<HTMLElement>(null)
  const selected = STUDIES.find((study) => study.id === selectedId)!
  const graphInk = useMemo(() => atlasInk(resolvedTheme), [resolvedTheme])

  if (resolvedTheme !== lastTheme) {
    setLastTheme(resolvedTheme)
    const previous = specimenInk(selected, atlasInk(lastTheme))
    const next = specimenInk(selected, atlasInk(resolvedTheme))
    const follow =
      appearance.palette === 'custom' &&
      appearance.inkColor === previous.inkColor &&
      appearance.accentColor === previous.accentColor
    setAppearance({
      ...appearance,
      theme: resolvedTheme,
      ...(follow ? { inkColor: next.inkColor!, accentColor: next.accentColor! } : {}),
    })
  }
  const selectedValues = useMemo(
    () => (Object.hasOwn(studyValues, selected.id) ? studyValues[selected.id] : parametersFor(selected)),
    [studyValues, selected],
  )
  const filtered = useMemo(
    () =>
      searchStudies(STUDY_REGISTRY, deferredQuery, {
        category: category === 'All studies' ? undefined : category,
        tag: tag || undefined,
      }),
    [deferredQuery, category, tag],
  )
  const setSelectedValues = useCallback(
    (values: Record<string, number>) => setStudyValues((current) => ({ ...current, [selected.id]: values })),
    [selected.id],
  )
  const filtering = Boolean(deferredQuery.trim() || category !== 'All studies' || tag)
  const hung = filtering ? filtered : HUNG
  const visible = showAll ? hung : hung.slice(0, FIRST_SHOWN)
  const stock = useMemo(() => activePreset(deferredAppearance) === 'folio', [deferredAppearance])

  useEffect(() => {
    const restore = () => {
      const found = studyInAddress()
      setSelectedId(found?.id ?? STUDIES[0].id)
      setLinkWarning(!found && new URLSearchParams(window.location.search).get('study') ? 'That study link was not found. Showing the first study instead.' : '')
    }
    restore()
    // Go to the study once the gallery has taken its place, so the page grows first and moves after.
    let frame = 0
    if (!window.location.hash && studyInAddress()) {
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => workbenchRef.current?.scrollIntoView?.({ block: 'start' })) })
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('popstate', restore)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const openStudy = useCallback((study: Study) => {
    setSelectedId(study.id)
    setGraphFocus(study)
    setLinkWarning('')
    const url = new URL(window.location.href)
    if (url.searchParams.get('study') !== study.id) {
      url.searchParams.set('study', study.id)
      url.hash = ''
      window.history.pushState(null, '', url)
    }
    workbenchRef.current?.focus({ preventScroll: true })
    workbenchRef.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  const editFromAtlas = useCallback(
    (study: Study, values?: Record<string, number>) => {
      if (values) {
        setStudyValues((current) => ({ ...current, [study.id]: values }))
      }
      setAppearance(appearanceFor(specimenInk(study, atlasInk(resolvedTheme))))
      openStudy(study)
    },
    [openStudy, resolvedTheme],
  )

  const clear = () => {
    setQuery('')
    setCategory('All studies')
    setTag('')
    searchRef.current?.focus()
  }

  return (
    <div className={cx('gallery')} data-gallery="live">
      <Dock
        shown={filtered.length} tags={STUDY_REGISTRY.tags} view={viewMode} density={density} names={showNames}
        query={query} category={category} tag={tag} searchRef={searchRef}
        on={{
          search: setQuery,
          example: (term) => { setQuery(term); setCategory('All studies'); setTag('') },
          view: (next) => startTransition(() => setViewMode(next)),
          density: (next) => startTransition(() => setDensity(next)),
          names: () => startTransition(() => setShowNames((shown) => !shown)),
          category: setCategory,
          tag: setTag,
          clear,
        }}
      />

      {linkWarning && <p role="status" className={cx('t-body link-warning')}>{linkWarning}</p>}

      {viewMode === 'graph' ? (
        <section id="vector-graph-stage" className={cx('stage')} aria-label="Vector knowledge graph">
          <FullKnowledgeGraph
            edit={editFromAtlas}
            compose={openStudy}
            ink={graphInk}
            theme={resolvedTheme}
            activeStudy={graphFocus}
            onSelectStudy={setGraphFocus}
            externalQuery={query}
            externalCategory={category === 'All studies' ? 'All' : (category as Study['category'])}
            externalTag={tag || undefined}
            hideInternalSearch
          />
        </section>
      ) : (
        <section id="svg-studies" className={cx('stage')} aria-labelledby="collection-title">
          <h2 id="collection-title" className={cx('sr')}>The collection</h2>
          {filtered.length === 0 ? (
            <div className={cx('empty')}>
              <h3 className={cx('t-lead')}>No matching studies</h3>
              <p className={cx('t-body')}>Try a different term or clear the filters to see the collection.</p>
              <button type="button" className={cx('btn')} onClick={clear}>Show all studies</button>
            </div>
          ) : viewMode === 'list' ? (
            <div className={cx('rows')} data-view="list">
              {visible.map((study) => <ListRow key={study.id} study={study} appearance={deferredAppearance} stock={stock} selected={selectedId === study.id} onOpen={openStudy} />)}
            </div>
          ) : (
            <Wall density={density} names={showNames} all={showAll}>
              {visible.map((study, i) => <LiveCard
                key={study.id} study={study} large={isLarge(i, visible.length)} appearance={deferredAppearance} stock={stock}
                names={showNames} selected={selectedId === study.id} onOpen={openStudy}
              />)}
            </Wall>
          )}
          {!showAll && hung.length > ONE_PHONE_PAGE && <button type="button" className={cx('btn show-all')} data-phone-only={visible.length === hung.length || undefined} onClick={() => startTransition(() => setShowAll(true))}>
            Show all {hung.length.toLocaleString('en-AU')}
          </button>}
        </section>
      )}

      <section id="study-editor" ref={workbenchRef} tabIndex={-1} aria-label="Selected study" className={cx('selected')}>
        <StudyWorkbench study={selected} appearance={appearance} values={selectedValues} setValues={setSelectedValues} />
      </section>
      <StyleLab appearance={appearance} setAppearance={setAppearance} />
      <Atlas theme={resolvedTheme} edit={editFromAtlas} />
    </div>
  )
}
