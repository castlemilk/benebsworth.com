'use client'

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { STUDIES, STUDY_REGISTRY, parametersFor, type Study } from '@/lib/generative-svg/model'
import { DEFAULT_APPEARANCE, appearanceFor, renderStudySvg, type Appearance } from '@/lib/generative-svg/render'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import styles from './gallery.module.css'
import { spatialIds } from '@/lib/generative-svg/spatial'
import { Atlas } from './atlas'
import { FullKnowledgeGraph } from './full-graph'
import { useTheme } from '@/components/theme/use-theme'
import { atlasInk, specimenInk } from '@/lib/generative-svg/atlas'
import { StyleLab } from './style-lab'
import { ArtworkCollection } from '@/components/editorial-artwork/collection'
import { searchStudies, studyUrl, STUDY_CATEGORIES } from '@/lib/generative-svg/registry'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import { Badge } from '@/components/gamma/Badge'

// Minimal RFC-3986 SVG data-URI escaping: ~40% smaller HTML and 5x faster than encodeURIComponent,
// while remaining 100% identical under decodeURIComponent() and valid in every browser.
function encodeSvgDataUri(svg: string): string {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    svg.replace(/[%#"<>]/g, (ch) =>
      ch === '%' ? '%25' : ch === '#' ? '%23' : ch === '"' ? '%22' : ch === '<' ? '%3C' : '%3E',
    )
  )
}

// Canonical appearance-keyed LRU thumbnail cache (up to 12 appearances) so toggling light/dark
// or switching back to a prior preset hits memory in O(1) without regenerating 220 SVGs.
const MAX_CACHED_APPEARANCES = 12
const thumbnailsByKey = new Map<string, Map<Study, string>>()

function appearanceCacheKey(a: Appearance): string {
  return `${a.palette}|${a.theme}|${a.weight}|${a.guides ? 1 : 0}|${a.inkColor}|${a.accentColor}|${a.linecap}|${a.guideOpacity}|${a.emphasis}`
}

function thumbnailFor(study: Study, appearance: Appearance) {
  const key = appearanceCacheKey(appearance)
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

const SPOTLIGHT_TAGS = [
  { tag: 'scifi', label: 'Sci-Fi' },
  { tag: 'studio-3d', label: 'Studio 3D' },
  { tag: 'realistic', label: 'Realistic 3D' },
  { tag: 'quantum', label: 'Quantum' },
  { tag: 'fauna', label: 'Fauna' },
  { tag: 'folio-plates', label: 'Folio plates' },
] as const

const EXAMPLE_SEARCHES = [
  'Concorde',
  'Ferrocene',
  'Pantheon',
  'Aizawa',
  'Bishop Ring',
  'T-Rex',
  'Caffeine',
] as const

const FEATURED_MASONRY_IDS = new Set([
  'fourier-harmonics',
  'binary-search-tree',
  'chambered-nautilus',
  'human-heart-plate',
  'anatomical-skull-plate',
  'precision-bevel-gear',
  'manta-ray-plate',
  'octopus-cephalopod',
  'kerr-black-hole',
  'tokamak-fusion-torus',
  'orbital-ring-station',
  'starship-propulsion-nozzle',
  'neural-lace-implant',
  'quantum-cryostat-chandelier',
  'tesseract-hypercube',
  'penrose-tiling-patch',
  'bismuth-hopper-crystal',
  'apollonian-gasket-fractal',
  'lorenz-strange-attractor',
  'icosahedral-capsule-pod',
  'dyson-ring-hab',
  'o-neill-cylinder',
  'quasar-blazar-jet',
  'surface-code-lattice',
  'higgs-mexican-hat',
  'calabi-yau-quintic',
  'cybernetic-optic-lens',
  'mecha-head-sensor-pod',
  'starship-deck-blueprint',
  'warp-core-telemetry-ring',
  'systolic-matrix-array',
  'e8-lie-group-petrie',
  'dragon-heighway-curve',
  'cyber-torii-portal',
  'stargate-chevron-ring',
  'radiolarian-silica-test',
  'anglerfish-biolum-lure',
  'bacteriophage-t4-capsid',
  'nuclear-thermal-rocket',
  'vasimr-plasma-thruster',
  'stellarator-w7x-coils',
  'klein-bottle-figure8',
  'trefoil-tubular-knot',
  'fullerene-c60-buckyball',
  'gyroid-tpms-lattice',
  'tourbillon-cage-escapement',
  'great-white-shark-profile',
  'atp-synthase-rotary-motor',
  'arcology-stepped-ziggurat',
  'turbofan-bypass-cutaway',
  'hydrogen-3dz2-orbital',
  'chladni-circular-nodal',
  'gaafet-nanosheet',
  'hbm4-tsv-stack',
  'minkowski-light-cone',
  'concorde-supersonic-sst',
  'sr71-blackbird-mach3',
  'f1-ground-effect-car',
  'grand-piano-harp',
  'brass-armillary-sphere',
  't-rex-cranial-jaw',
  'woolly-mammoth-tusks',
  'bishop-ring-habitat',
  'bernal-sphere-habitat',
  'magnetron-anode-cavities',
  'caffeine-purine-3d',
  'ferrocene-sandwich-3d',
  'pantheon-coffered-dome',
  'eva-manned-maneuvering-unit',
  'aizawa-strange-attractor',
  'morris-thorne-wormhole-throat',
  'monolith-glyph-datapylon',
  'gothic-flying-buttress',
])

const CARD_ACCENT_CACHE = new WeakMap<Study, string>()
function cardAccentFor(study: Study): string {
  const cached = CARD_ACCENT_CACHE.get(study)
  if (cached) return cached
  let accent: string
  if (study.tags.includes('quantum') || (study.tags.includes('scifi') && study.category === 'Physics')) accent = '#0e7490'
  else if (study.tags.includes('cybernetics') || study.tags.includes('hud')) accent = '#4f46e5'
  else if (study.tags.includes('scifi') && study.tags.includes('fauna')) accent = '#0d9488'
  else if (study.tags.includes('scifi')) accent = '#6d28d9'
  else if (study.tags.includes('fauna')) accent = '#b45309'
  else {
    switch (study.category) {
      case 'Physics':
        accent = '#0f766e'
        break
      case 'Mathematics':
        accent = '#2563eb'
        break
      case 'Electronics':
        accent = '#7c3aed'
        break
      case 'Algorithms':
        accent = '#be123c'
        break
      case 'Distributed systems':
        accent = '#0284c7'
        break
      case 'Biology':
        accent = '#15803d'
        break
      case 'Anatomy':
        accent = '#b91c1c'
        break
      default:
        accent = '#9a3412'
    }
  }
  CARD_ACCENT_CACHE.set(study, accent)
  return accent
}

/** Deterministic editorial aspect cadence so the dense masonry wall interlocks cleanly without cropping any SVG. */
const MASONRY_ASPECT_CACHE = new WeakMap<Study, 'std' | 'tall' | 'wide' | 'square'>()
function masonryAspect(study: Study, index: number): 'std' | 'tall' | 'wide' | 'square' {
  const cached = MASONRY_ASPECT_CACHE.get(study)
  if (cached) return cached
  const hash = (study.id.charCodeAt(0) * 7 + study.id.charCodeAt(study.id.length - 1) * 13 + index * 5) % 12
  const aspect: 'std' | 'tall' | 'wide' | 'square' =
    hash === 0 || hash === 5 ? 'square' : hash === 2 || hash === 8 ? 'tall' : hash === 4 || hash === 10 ? 'wide' : 'std'
  MASONRY_ASPECT_CACHE.set(study, aspect)
  return aspect
}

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

const MasonryCard = memo(function MasonryCard({
  study,
  index,
  aspect,
  featured,
  appearance,
  density,
  showNames,
  isSelected,
  onOpen,
}: {
  study: Study
  index: number
  aspect: 'std' | 'tall' | 'wide' | 'square'
  featured: boolean
  appearance: Appearance
  density: 'cozy' | 'compact' | 'dense' | 'ultra'
  showNames: boolean
  isSelected: boolean
  onOpen: (study: Study) => void
}) {
  const accent = cardAccentFor(study)
  return (
    <article
      id={study.id}
      className={styles.specimen}
      data-aspect={aspect}
      data-featured={featured ? 'true' : undefined}
      style={{ '--card-accent': accent } as React.CSSProperties}
    >
      <button
        type="button"
        className={styles.specimenBtn}
        onClick={() => onOpen(study)}
        aria-label={`Open ${study.title}`}
        title={study.title}
        aria-pressed={isSelected}
      >
        <span className={styles.cardGlow} aria-hidden />
        <span className={styles.thumbnail} data-surface={appearance.theme}>
          <span className={styles.plateChrome} aria-hidden>
            <span className={styles.plateIndex}>{String(index + 1).padStart(3, '0')}</span>
            <span className={styles.plateRight}>
              {SPATIAL_SET.has(study.id) && <span className={styles.plateBadge}>3D</span>}
              <span className={styles.plateArrow}>↗</span>
            </span>
          </span>
          <Drawing study={study} appearance={appearance} />
          {!showNames && (
            <span className={styles.hoverCaption} aria-hidden>
              {study.title}
            </span>
          )}
        </span>
        {showNames && (
          <span className={styles.cardBody}>
            <span className={styles.cardMetaRow}>
              <span className={styles.accentDot} aria-hidden />
              <span className={styles.kind}>{study.category}</span>
            </span>
            <span className={styles.specimenTitle}>{study.title}</span>
            <span className={styles.tags}>
              {study.tags.slice(0, density === 'dense' || density === 'ultra' ? 2 : 3).map((t) => (
                <span key={t} className={styles.tagChip}>
                  {t.replaceAll('-', ' ')}
                </span>
              ))}
            </span>
          </span>
        )}
      </button>
    </article>
  )
})

const ListRow = memo(function ListRow({
  study,
  appearance,
  isSelected,
  onOpen,
}: {
  study: Study
  appearance: Appearance
  isSelected: boolean
  onOpen: (study: Study) => void
}) {
  return (
    <article id={study.id} className={styles.listItem}>
      <button
        type="button"
        className={styles.listBtn}
        onClick={() => onOpen(study)}
        aria-label={`Open ${study.title}`}
        title={study.title}
        aria-pressed={isSelected}
      >
        <span className={styles.listThumb} data-surface={appearance.theme}>
          <Drawing study={study} appearance={appearance} />
        </span>
        <span className={styles.listMain}>
          <span className={styles.listTitleRow}>
            <span className={styles.listTitle}>{study.title}</span>
            <span className={styles.listCategory}>{study.category}</span>
            {SPATIAL_SET.has(study.id) && <span className={styles.spatialBadge}>3D</span>}
          </span>
          <span className={styles.listDesc}>{study.description}</span>
        </span>
        <span className={styles.listMeta}>
          <span className={styles.listKind}>{kindLabel(study)}</span>
          <span className={styles.listTags}>
            {study.tags.slice(0, 3).map((t) => (
              <span key={t} className={styles.tagChip}>
                {t.replaceAll('-', ' ')}
              </span>
            ))}
          </span>
        </span>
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
          <a className={styles.permalink} href="#svg-studies">
            Back to collection ↑
          </a>
          {SPATIAL_SET.has(study.id) && (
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
})

const MasonryWall = memo(function MasonryWall({
  studies,
  appearance,
  density,
  showNames,
  selectedId,
  onOpen,
}: {
  studies: readonly Study[]
  appearance: Appearance
  density: 'cozy' | 'compact' | 'dense' | 'ultra'
  showNames: boolean
  selectedId: string
  onOpen: (study: Study) => void
}) {
  const allowFeatured = studies.length >= 12
  return (
    <div
      className={styles.specimens}
      data-view="gallery"
      data-density={density}
      data-labels={showNames ? 'shown' : 'hidden'}
    >
      {studies.map((study, idx) => (
        <MasonryCard
          key={study.id}
          study={study}
          index={idx}
          aspect={masonryAspect(study, idx)}
          featured={allowFeatured && FEATURED_MASONRY_IDS.has(study.id)}
          appearance={appearance}
          density={density}
          showNames={showNames}
          isSelected={selectedId === study.id}
          onOpen={onOpen}
        />
      ))}
    </div>
  )
})

const ListView = memo(function ListView({
  studies,
  appearance,
  selectedId,
  onOpen,
}: {
  studies: readonly Study[]
  appearance: Appearance
  selectedId: string
  onOpen: (study: Study) => void
}) {
  return (
    <div className={styles.listView} data-view="list">
      {studies.map((study) => (
        <ListRow
          key={study.id}
          study={study}
          appearance={appearance}
          isSelected={selectedId === study.id}
          onOpen={onOpen}
        />
      ))}
    </div>
  )
})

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
  const [viewMode, setViewMode] = useState<'gallery' | 'list' | 'graph'>('gallery')
  const [density, setDensity] = useState<'cozy' | 'compact' | 'dense' | 'ultra'>('compact')
  const [showNames, setShowNames] = useState(true)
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
  const hasFilters = Boolean(query.trim() || category !== 'All studies' || tag)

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
    <div className={styles.gallery}>
      <header className={styles.opening}>
        <div className={styles.heroEyebrow}>
          <span className={styles.heroEyebrowDot} aria-hidden />
          Rule-drawn vector studio · {STUDIES.length} specimens · {spatialIds.length} 3D models
        </div>
        <div className={styles.openingTitle}>
          <h1>
            Drawing with <em>rules.</em>
          </h1>
          <span className={styles.openingCount}>{STUDIES.length}</span>
        </div>
        <p>
          Algorithmic SVG specimens across physics, mathematics, fauna, anatomy, electronics and sci-fi. Explore the
          wall, inspect relationships, tune live geometry or export clean transparent vectors.
        </p>
      </header>

      <section id="svg-studies" className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.collectionHeader}>
          <h2 id="collection-title" className={styles.srOnly}>
            The collection
          </h2>
        </div>

        {/* Top Central Search, Filter & View Switcher Command Bar */}
        <div className={styles.commandDock} role="search" aria-label="Search and filter vectors">
          <div className={styles.centralSearchRow}>
            <div className={styles.centralSearchShell}>
              <span className={styles.centralSearchIcon} aria-hidden>
                ⌕
              </span>
              <label htmlFor="vector-central-search" className={styles.srOnly}>
                Find a study
              </label>
              <input
                id="vector-central-search"
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search all ${STUDIES.length} vectors — e.g. black hole, skull, fractal, BST…`}
                className={styles.centralSearchInput}
              />
              {query && (
                <button
                  type="button"
                  className={styles.searchClearIcon}
                  aria-label="Clear search query"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                >
                  <span aria-hidden>×</span>
                </button>
              )}
              <span className={styles.searchShortcut} aria-hidden>
                /
              </span>
              <p role="status" aria-live="polite" className={styles.filterCount}>
                {filtered.length} {filtered.length === 1 ? 'study' : 'studies'}
              </p>
            </div>
          </div>

          <div className={styles.searchExamples}>
            <span>Try a discovery</span>
            {EXAMPLE_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term)
                  setCategory('All studies')
                  setTag('')
                }}
              >
                {term}
              </button>
            ))}
          </div>

          <div className={styles.quickFilterPills} role="group" aria-label="Quick topic filters">
            <button
              type="button"
              className={styles.quickPill}
              aria-pressed={!hasFilters}
              onClick={clear}
            >
              All <span>{STUDIES.length}</span>
            </button>
            {SPOTLIGHT_TAGS.map((item) => (
              <button
                key={item.tag}
                type="button"
                className={styles.quickPill}
                data-spotlight="true"
                aria-pressed={tag === item.tag}
                onClick={() => setTag((cur) => (cur === item.tag ? '' : item.tag))}
              >
                {item.label}
              </button>
            ))}
            <span className={styles.pillDivider} aria-hidden />
            {STUDY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={styles.quickPill}
                aria-pressed={category === cat}
                onClick={() => setCategory((cur) => (cur === cat ? 'All studies' : cat))}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className={styles.commandControlsRow}>
            <div className={styles.viewSwitcher} role="group" aria-label="Collection view mode">
              <button
                type="button"
                data-view-tab="gallery"
                aria-pressed={viewMode === 'gallery'}
                onClick={() => startTransition(() => setViewMode('gallery'))}
              >
                Gallery
              </button>
              <button
                type="button"
                data-view-tab="list"
                aria-pressed={viewMode === 'list'}
                onClick={() => startTransition(() => setViewMode('list'))}
              >
                List
              </button>
              <button
                type="button"
                data-view-tab="graph"
                aria-pressed={viewMode === 'graph'}
                onClick={() => startTransition(() => setViewMode('graph'))}
              >
                Graph
              </button>
            </div>

            {viewMode === 'gallery' && (
              <div className={styles.displayCluster}>
                <div className={styles.densityGroup} role="group" aria-label="Grid density">
                  {(
                    [
                      ['cozy', 'Cozy'],
                      ['compact', 'Compact'],
                      ['dense', 'Dense'],
                      ['ultra', 'Ultra'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={density === value}
                      onClick={() => startTransition(() => setDensity(value))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={styles.namesToggle}
                  aria-pressed={!showNames}
                  onClick={() => startTransition(() => setShowNames((v) => !v))}
                >
                  {showNames ? 'Hide names' : 'Show names'}
                </button>
              </div>
            )}

            <div className={styles.selectCluster}>
              <GammaSelect
                label="Subject"
                layout="inline"
                size="sm"
                className={styles.inlineSelect}
                value={category}
                options={SUBJECT_OPTIONS}
                onChange={(e) => setCategory(e.target.value)}
              />
              <GammaSelect
                label="Tag"
                layout="inline"
                size="sm"
                className={styles.inlineSelect}
                value={tag}
                options={TAG_OPTIONS}
                onChange={(e) => setTag(e.target.value)}
              />
              <GammaButton
                type="button"
                variant="secondary"
                size="sm"
                className={styles.clearBtn}
                onClick={clear}
              >
                Clear filters
              </GammaButton>
            </div>
          </div>
        </div>

        {linkWarning && (
          <p role="status" className={styles.linkWarning}>
            {linkWarning}
          </p>
        )}

        {/* Primary Stage: Dense Masonry Gallery | List Index | Full 1,000-Item Knowledge Graph */}
        {viewMode === 'graph' ? (
          <div id="vector-graph-stage" className={styles.graphStage} role="region" aria-label="Vector knowledge graph">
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
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            <h3>No matching studies</h3>
            <p>Try a different term or clear the filters to see the collection.</p>
            <GammaButton type="button" variant="primary" size="md" onClick={clear}>
              Show all studies
            </GammaButton>
          </div>
        ) : viewMode === 'list' ? (
          <ListView
            studies={filtered}
            appearance={deferredAppearance}
            selectedId={selectedId}
            onOpen={openStudy}
          />
        ) : (
          <MasonryWall
            studies={filtered}
            appearance={deferredAppearance}
            density={density}
            showNames={showNames}
            selectedId={selectedId}
            onOpen={openStudy}
          />
        )}
      </section>

      {/* Style Lab & Selected Study Workbench */}
      <div className={styles.studioDivider}>
        <span>Vector workbench &amp; style lab</span>
      </div>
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
          setValues={setSelectedValues}
        />
      </section>

      {/* Atlas Studio: 3D Studio (40 models), Composer, Contact Sheets & Local Graph */}
      <div className={styles.studioDivider}>
        <span>Atlas · 3D studio, composer &amp; contact sheets</span>
      </div>
      <Atlas theme={resolvedTheme} edit={editFromAtlas} />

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
          page and is not saved or transmitted.
        </p>
      </footer>
    </div>
  )
}
