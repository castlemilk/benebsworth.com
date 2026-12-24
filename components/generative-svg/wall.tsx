/**
 * The pieces of the collection that the server can print: a drawing with its name, and the row
 * of controls above them. No state here, so the still page and the live gallery share the markup.
 */
import type { ChangeEventHandler, ReactNode, Ref } from 'react'
import type { Study } from '@/lib/generative-svg/definition'
import { STUDY_CATEGORIES } from '@/lib/generative-svg/registry'
import { cx } from './gallery-cx'

export type WallDensity = 'cozy' | 'compact' | 'dense' | 'ultra'
export type ViewMode = 'gallery' | 'list' | 'graph'

/** Six rows of drawings on a wide screen. The rest are one press away. */
export const FIRST_SHOWN = 54
/** Phones stop here (gallery.module.css). */
export const ONE_PHONE_PAGE = 18

/** Hung first when nobody has searched yet; the rest follow in the order they were registered. */
const HUNG_FIRST = [
  'chambered-nautilus', 'kerr-black-hole', 'human-heart-plate', 'precision-bevel-gear', 'brass-armillary-sphere', 'manta-ray-plate', 'pantheon-coffered-dome',
  'octopus-cephalopod', 'fourier-harmonics', 'grand-piano-harp', 'tokamak-fusion-torus', 'penrose-tiling-patch', 'anatomical-skull-plate', 'tourbillon-cage-escapement',
  'radiolarian-silica-test', 'lorenz-strange-attractor', 'gothic-flying-buttress', 't-rex-cranial-jaw', 'concorde-supersonic-sst', 'bismuth-hopper-crystal',
  'quantum-cryostat-chandelier', 'tesseract-hypercube', 'great-white-shark-profile', 'gyroid-tpms-lattice', 'stellarator-w7x-coils', 'woolly-mammoth-tusks',
  'binary-search-tree', 'chladni-circular-nodal', 'turbofan-bypass-cutaway', 'fullerene-c60-buckyball', 'orbital-ring-station', 'apollonian-gasket-fractal',
  'bacteriophage-t4-capsid', 'f1-ground-effect-car', 'klein-bottle-figure8', 'ferrocene-sandwich-3d', 'anglerfish-biolum-lure', 'dragon-heighway-curve',
  'surface-code-lattice', 'atp-synthase-rotary-motor', 'sr71-blackbird-mach3', 'e8-lie-group-petrie', 'o-neill-cylinder', 'aizawa-strange-attractor',
  'trefoil-tubular-knot', 'systolic-matrix-array', 'hydrogen-3dz2-orbital', 'magnetron-anode-cavities', 'bernal-sphere-habitat', 'calabi-yau-quintic',
  'caffeine-purine-3d', 'minkowski-light-cone', 'higgs-mexican-hat', 'arcology-stepped-ziggurat',
]

export function hang<T extends { id: string }>(studies: readonly T[]): T[] {
  const place = new Map(HUNG_FIRST.map((id, i) => [id, i]))
  const at = (study: T) => place.get(study.id) ?? HUNG_FIRST.length
  return [...studies].sort((a, b) => at(a) - at(b))
}

/** One drawing in nine is hung large, on the left and on the right in turn. */
export const isLarge = (index: number, count: number) => count >= 9 && (index % 18 === 0 || index % 18 === 13)

export const studyFile = (id: string, theme: 'light' | 'dark') => `/ink/studies/${theme}/${id}.svg`

type Named = Pick<Study, 'id' | 'title'>

export function WallCard({ study, large, spatial, names = true, selected = false, surface, onOpen, children }: {
  study: Named
  large: boolean
  spatial: boolean
  names?: boolean
  selected?: boolean
  surface?: 'light' | 'dark'
  onOpen?: () => void
  children: ReactNode
}) {
  return <article id={study.id} className={cx('specimen')} data-large={large || undefined}>
    <button type="button" className={cx('specimen-open')} aria-label={`Open ${study.title}`} title={names ? undefined : study.title} aria-pressed={selected} onClick={onOpen}>
      <span className={cx('thumbnail')} data-surface={surface}>{children}</span>
      {names && <span className={cx('t-small specimen-name')}>{study.title}{spatial && <i> 3D</i>}</span>}
    </button>
  </article>
}

export function Wall({ density = 'compact', names = true, all = false, children }: { density?: WallDensity; names?: boolean; all?: boolean; children: ReactNode }) {
  return <div className={cx('specimens')} data-view="gallery" data-all={all || undefined} data-density={density} data-labels={names ? 'shown' : 'hidden'}>{children}</div>
}

const VIEWS: readonly (readonly [ViewMode, string])[] = [['gallery', 'Gallery'], ['list', 'List'], ['graph', 'Graph']]
const DENSITIES: readonly (readonly [WallDensity, string])[] = [['cozy', 'Cozy'], ['compact', 'Compact'], ['dense', 'Dense'], ['ultra', 'Ultra']]
const TOPICS = [['scifi', 'Sci-Fi'], ['studio-3d', 'Studio 3D'], ['realistic', 'Realistic 3D'], ['quantum', 'Quantum'], ['fauna', 'Fauna'], ['folio-plates', 'Folio plates']] as const
const EXAMPLES = ['Concorde', 'Ferrocene', 'Pantheon', 'Aizawa', 'T-Rex', 'Caffeine'] as const

/** Everything the controls show. Leave the handlers out and it is a still picture of them. */
export interface DockProps {
  shown: number
  tags: readonly string[]
  view?: ViewMode
  density?: WallDensity
  names?: boolean
  query?: string
  category?: string
  tag?: string
  searchRef?: Ref<HTMLInputElement>
  on?: {
    search: (value: string) => void
    example: (value: string) => void
    view: (value: ViewMode) => void
    density: (value: WallDensity) => void
    names: () => void
    category: (value: string) => void
    tag: (value: string) => void
    clear: () => void
  }
}

export function Dock({ shown, tags, view = 'gallery', density = 'compact', names = true, query, category, tag, searchRef, on }: DockProps) {
  const filtering = Boolean(query?.trim() || (category && category !== 'All studies') || tag)
  const field = (value: string | undefined, change?: (value: string) => void) =>
    change ? { value, onChange: ((event) => change(event.target.value)) as ChangeEventHandler<HTMLInputElement | HTMLSelectElement> } : { defaultValue: value }
  return <div className={cx('dock')} role="search" aria-label="Search and filter vectors">
    <div className={cx('dock-search')}>
      <label className={cx('sr')} htmlFor="vector-central-search">Find a study</label>
      <input id="vector-central-search" ref={searchRef} type="search" autoComplete="off" placeholder="Find a drawing" {...field(query, on?.search)} />
      <p role="status" aria-live="polite" className={cx('t-label')}>{shown.toLocaleString('en-AU')} {shown === 1 ? 'study' : 'studies'}</p>
    </div>
    <p className={cx('t-label dock-examples')}>
      <span>Such as </span>
      {EXAMPLES.map((term) => <button key={term} type="button" onClick={on && (() => on.example(term))}>{term}</button>)}
    </p>

    <div className={cx('dock-row')}>
      <div className={cx('modes')} role="group" aria-label="Collection view mode">
        {VIEWS.map(([value, label]) => <button key={value} type="button" aria-pressed={view === value} onClick={on && (() => on.view(value))}>{label}</button>)}
      </div>
      <label className={cx('pick')}><span>Subject</span>
        <select {...field(category, on?.category)}>
          <option>All studies</option>
          {STUDY_CATEGORIES.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label className={cx('pick')}><span>Tag</span>
        <select {...field(tag, on?.tag)}>
          <option value="">All tags</option>
          {tags.map((name) => <option key={name} value={name}>{name.replaceAll('-', ' ')}</option>)}
        </select>
      </label>
      <button type="button" className={cx('word-button dock-clear')} disabled={!filtering} onClick={on?.clear}>Clear filters</button>
    </div>

    <div className={cx('dock-foot')}>
      <div className={cx('words')} role="group" aria-label="Quick topic filters">
        {TOPICS.map(([value, label]) => <button key={value} type="button" aria-pressed={tag === value} onClick={on && (() => on.tag(tag === value ? '' : value))}>{label}</button>)}
      </div>
      {view === 'gallery' && <div className={cx('words dock-density')}>
        <span role="group" aria-label="Grid density">
          {DENSITIES.map(([value, label]) => <button key={value} type="button" aria-pressed={density === value} onClick={on && (() => on.density(value))}>{label}</button>)}
        </span>
        <button type="button" aria-pressed={!names} onClick={on?.names}>{names ? 'Hide names' : 'Show names'}</button>
      </div>}
    </div>
  </div>
}
