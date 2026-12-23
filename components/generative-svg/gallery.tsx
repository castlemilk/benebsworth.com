'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { STUDIES, STUDY_REGISTRY, parametersFor, type Study } from '@/lib/generative-svg/model'
import { DEFAULT_APPEARANCE, appearanceFor, renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import styles from './gallery.module.css'
import { spatialIds } from '@/lib/generative-svg/spatial'
import { Atlas } from './atlas'
import { useTheme } from '@/components/theme/use-theme'
import { atlasInk, specimenInk } from '@/lib/generative-svg/atlas'
import { StyleLab } from './style-lab'
import { ArtworkCollection } from '@/components/editorial-artwork/collection'
import { searchStudies, studyUrl, STUDY_CATEGORIES } from '@/lib/generative-svg/registry'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { SearchField } from '@/components/gamma/SearchField'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import { Badge } from '@/components/gamma/Badge'

// Filtering unmounts cards. Reuse their default drawings when the filter is
// cleared. Each style change creates a new appearance object, so discarded
// presets and intermediate slider positions can be garbage collected.
const thumbnails = new WeakMap<Appearance, Map<Study, string>>()

function thumbnailFor(study: Study, appearance: Appearance) {
  let collection = thumbnails.get(appearance)
  if (!collection) {
    collection = new Map()
    thumbnails.set(appearance, collection)
  }
  let src = collection.get(study)
  if (!src) {
    src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderStudySvg(study, {}, appearance))
    collection.set(study, src)
  }
  return src
}

const SUBJECT_OPTIONS = ['All studies', ...STUDY_CATEGORIES].map((value) => ({
  value,
  label: value,
}))

const TAG_OPTIONS = [
  { value: '', label: 'All tags' },
  ...STUDY_REGISTRY.tags.map((value) => ({
    value,
    label: value.replaceAll('-', ' '),
  })),
]

const Drawing = memo(function Drawing({ study, appearance }: { study: Study; appearance: Appearance }) {
  // Keep the growing collection's thousands of path nodes out of the page DOM.
  // The thumbnail remains vector SVG; only the selected workbench is inline.
  // Eager data-URI images are also available for printing unvisited rows.
  return (
    <div className={styles.drawing}>
      <img src={thumbnailFor(study, appearance)} width={320} height={240} alt="" loading="eager" decoding="async" />
    </div>
  )
})

function ExportActions({ svg, title, id }: { svg: string; title: string; id: string }) {
  const { feedback, copy } = useVectorCopy()
  return (
    <div className={styles.export}>
      <div className={styles.actions}>
        <GammaButton
          type="button"
          variant="primary"
          size="md"
          disabled={feedback.status === 'copying'}
          onClick={() => void copy('SVG', () => svg)}
        >
          {feedback.status === 'copied' ? 'SVG copied' : feedback.status === 'error' ? 'Retry copy' : 'Copy SVG'}
        </GammaButton>
        <a
          className="gamma-button gamma-button-secondary gamma-button-md"
          href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
          download={`${id}.svg`}
        >
          Download SVG
        </a>
      </div>
      <p>Transparent background. Colors and line weight are included in the file.</p>
      <p role="status" aria-label="SVG export status" aria-live="polite" className={styles.feedback}>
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

function StudyWorkbench({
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
    <div className={styles.workbench}>
      <div className={styles.sheet} data-surface={appearance.theme}>
        <div className={styles.drawing} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <div className={styles.studyDetails}>
        <p className={styles.kicker}>
          <Badge tone="accent" variant="soft">
            {kindLabel(study)}
          </Badge>
        </p>
        <h2>{study.title}</h2>
        <p className={styles.tags} aria-label="Study tags">
          {study.tags.map((tag) => (
            <span key={tag} className={styles.tagChip}>
              {tag.replaceAll('-', ' ')}
            </span>
          ))}
        </p>
        <div className={styles.permalinkRow}>
          <a className={styles.permalink} href={studyUrl(study)}>
            Link to this study
          </a>
          <a className={styles.permalink} href="#atlas">
            Back to atlas ↑
          </a>
          {spatialIds.some((id) => id === study.id) && (
            <a className={styles.permalink} href={'#3d/' + study.id}>
              View in 3D ↗
            </a>
          )}
        </div>
        <p className={styles.studyLead}>{study.description}</p>
        <p className={styles.basis}>
          <strong>{kindLabel(study)}</strong>
          {study.basis}
        </p>
        {study.parameters.length > 0 && (
          <fieldset className={styles.parameters}>
            <legend>Parameters</legend>
            <div className={styles.parameterList}>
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
            </div>
            <div className={styles.parametersFoot}>
              <GammaButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setValues(parametersFor(study))}
              >
                Reset parameters
              </GammaButton>
            </div>
          </fieldset>
        )}
        <ExportActions
          key={`${study.id}:${JSON.stringify(values)}:${JSON.stringify(appearance)}`}
          svg={svg}
          title={study.title}
          id={study.id}
        />
      </div>
    </div>
  )
}

/** One route-local workbench. No modal, animation loop, network fetch or WebGL dependency. */
export function GenerativeGallery() {
  const { resolvedTheme = 'light' } = useTheme()
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE)
  const [lastTheme, setLastTheme] = useState<Appearance['theme']>('light')
  const [studyValues, setStudyValues] = useState<Record<string, Record<string, number>>>({})
  const [selectedId, setSelectedId] = useState(STUDIES[0].id)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All studies')
  const [tag, setTag] = useState('')
  const [linkWarning, setLinkWarning] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const workbenchRef = useRef<HTMLElement>(null)
  const selected = STUDIES.find((study) => study.id === selectedId)!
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
  const filtered = searchStudies(STUDY_REGISTRY, query, {
    category: category === 'All studies' ? undefined : category,
    tag: tag || undefined,
  })
  useEffect(() => {
    const restore = () => {
      const id = new URLSearchParams(window.location.search).get('study')
      const found = id ? STUDY_REGISTRY.get(id) : undefined
      setSelectedId(found?.id ?? STUDIES[0].id)
      setLinkWarning(id && !found ? 'That study link was not found. Showing the first study instead.' : '')
    }
    restore()
    const entry = new URL(window.location.href)
    if (!entry.hash && STUDY_REGISTRY.get(entry.searchParams.get('study') ?? '')) {
      workbenchRef.current?.scrollIntoView?.({ block: 'start' })
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const openStudy = useCallback((study: Study) => {
    setSelectedId(study.id)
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
    <div className={styles.gallery}>
      <header className={styles.opening}>
        <div className={styles.openingTitle}>
          <h1>
            Drawing with <em>rules.</em>
          </h1>
          <span className={styles.openingCount}>{STUDIES.length}</span>
        </div>
        <p>
          Pick a drawing, change its geometry or combine it with another. Export the result as an editable SVG.
        </p>
      </header>

      <Atlas theme={resolvedTheme} edit={editFromAtlas} />
      {linkWarning && (
        <p role="status" className={styles.linkWarning}>
          {linkWarning}
        </p>
      )}
      <StyleLab appearance={appearance} setAppearance={setAppearance} />

      <section
        id="study-editor"
        ref={workbenchRef}
        tabIndex={-1}
        aria-label="Selected study"
        className={styles.selected}
      >
        <StudyWorkbench
          study={selected}
          appearance={appearance}
          values={selectedValues}
          setValues={(values) => setStudyValues((current) => ({ ...current, [selected.id]: values }))}
        />
      </section>

      <section id="svg-studies" className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.collectionHeader}>
          <h2 id="collection-title">The collection</h2>
          <p>
            {STUDIES.length} studies · <a href="#atlas">Back to the atlas ↑</a>
          </p>
        </div>
        <div className={styles.filters}>
          <SearchField
            label="Find a study"
            inputRef={searchRef}
            className={styles.filterSearch}
            value={query}
            onChange={setQuery}
            placeholder="Name, tag or alias, such as BST…"
          />
          <GammaSelect
            label="Subject"
            className={styles.filterSelect}
            value={category}
            options={SUBJECT_OPTIONS}
            onChange={(e) => setCategory(e.target.value)}
          />
          <GammaSelect
            label="Tag"
            className={styles.filterSelect}
            value={tag}
            options={TAG_OPTIONS}
            onChange={(e) => setTag(e.target.value)}
          />
          <GammaButton type="button" variant="secondary" size="md" className={styles.clearBtn} onClick={clear}>
            Clear filters
          </GammaButton>
          <p role="status" aria-live="polite" className={styles.filterCount}>
            {filtered.length} {filtered.length === 1 ? 'study' : 'studies'}
          </p>
        </div>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <h3>No matching studies</h3>
            <p>Try a different term or clear the filters to see the collection.</p>
            <GammaButton type="button" variant="primary" size="md" onClick={clear}>
              Show all studies
            </GammaButton>
          </div>
        ) : (
          <div className={styles.specimens}>
            {filtered.map((study) => (
              <article key={study.id} id={study.id} className={styles.specimen}>
                <button
                  type="button"
                  className={styles.specimenBtn}
                  onClick={() => openStudy(study)}
                  aria-label={`Open ${study.title}`}
                  aria-pressed={selectedId === study.id}
                >
                  <span className={styles.thumbnail} data-surface={appearance.theme}>
                    <Drawing study={study} appearance={appearance} />
                  </span>
                  <span className={styles.kind}>{kindLabel(study)}</span>
                  <span className={styles.specimenTitle}>{study.title}</span>
                  <span className={styles.tags}>
                    {study.tags.map((t) => (
                      <span key={t} className={styles.tagChip}>
                        {t.replaceAll('-', ' ')}
                      </span>
                    ))}
                  </span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <ArtworkCollection />
      <footer className={styles.notes}>
        <h2>Geometry first. Style second.</h2>
        <p>
          Appearance changes ink, stroke weight, line ends, selection emphasis and construction lines. It never moves
          the underlying points. Solid silhouettes keep their shape while pen weight changes open strokes. Each SVG
          download contains its model notes, current parameters and styling recipe, with no background, external fonts
          or scripts.
        </p>
        <p>
          The collection preserves all 25 original motifs and can grow through the shared study registry. Original SVG
          artwork remains preserved separately. The editorial PNG masters above are unchanged, with their prompts and
          provenance available as a separate metadata download. Your parameter tuning stays while you browse this
          page. Sampled curves are approximations; illustrative studies are labelled individually.
        </p>
      </footer>
    </div>
  )
}
