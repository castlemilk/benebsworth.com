'use client'

import { memo, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Image from 'next/image'
import { ARTWORK, ARTWORK_TAGS, searchArtwork } from '@/lib/editorial-artwork/registry'
import { SEARCH_ANCHOR_EVENT } from '@/components/search/search-navigation'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { SearchField } from '@/components/gamma/SearchField'
import styles from '../generative-svg/gallery.module.css'

const ARTWORK_TAG_OPTIONS = [
  { value: '', label: 'All artwork tags' },
  ...ARTWORK_TAGS.map((value) => ({ value, label: value.replaceAll('-', ' ') })),
]

const ARTWORK_SURFACE_OPTIONS = [
  { value: 'light', label: 'Warm paper' },
  { value: 'dark', label: 'Charcoal' },
]

/** Native anchors and downloads remain useful without JavaScript. PNGs are not SVG models.
 * Eager low-priority originals prevent blank unvisited rows in native print output. */
export const ArtworkCollection = memo(function ArtworkCollection() {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [surface, setSurface] = useState('light')
  const searchRef = useRef<HTMLInputElement>(null)
  const filtered = searchArtwork(query, tag)
  const clear = () => {
    setQuery('')
    setTag('')
    searchRef.current?.focus()
  }
  useEffect(() => {
    const reveal = (hash: string) => {
      const asset = ARTWORK.find((asset) => hash === `#artwork-${asset.id}`)
      if (asset) {
        // Reveal a filtered card before native-history navigation scrolls to it.
        flushSync(() => {
          setQuery('')
          setTag('')
        })
        const target = document.getElementById(`artwork-${asset.id}`)
        target?.focus({ preventScroll: true })
        target?.scrollIntoView?.({ block: 'start' })
      }
    }
    const onHashChange = () => reveal(window.location.hash)
    const onSearchAnchor = (event: Event) => reveal((event as CustomEvent<string>).detail)
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener(SEARCH_ANCHOR_EVENT, onSearchAnchor)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener(SEARCH_ANCHOR_EVENT, onSearchAnchor)
    }
  }, [])
  return (
    <section id="artwork" className={styles.collection} aria-labelledby="artwork-title">
      <div className={styles.collectionHeader}>
        <h2 id="artwork-title">Editorial artwork</h2>
        <p>{ARTWORK.length} transparent PNGs. Ready for article openers and thumbnails.</p>
      </div>
      <p className={styles.artworkIntro}>
        Generated illustrations in graphite, ivory and red. These are raster artwork, not editable SVGs or validated
        scientific diagrams. The SVG styling controls above do not recolor these files.
      </p>
      <div className={styles.filters}>
        <SearchField
          label="Find artwork"
          inputRef={searchRef}
          className={styles.filterSearch}
          value={query}
          onChange={setQuery}
          placeholder="Name, tag or alias…"
        />
        <GammaSelect
          label="Artwork tag"
          className={styles.filterSelect}
          value={tag}
          options={ARTWORK_TAG_OPTIONS}
          onChange={(e) => setTag(e.target.value)}
        />
        <GammaSelect
          label="Artwork preview surface"
          className={styles.filterSelect}
          value={surface}
          options={ARTWORK_SURFACE_OPTIONS}
          onChange={(e) => setSurface(e.target.value)}
        />
        <GammaButton type="button" variant="secondary" size="md" className={styles.clearBtn} onClick={clear}>
          Clear artwork filters
        </GammaButton>
        <p role="status" aria-live="polite" className={styles.filterCount}>
          {filtered.length} {filtered.length === 1 ? 'artwork' : 'artworks'}
        </p>
      </div>
      <div className={styles.artworkGrid}>
        {ARTWORK.map((asset) => (
          <article
            key={asset.id}
            id={`artwork-${asset.id}`}
            tabIndex={-1}
            hidden={!filtered.includes(asset)}
            className={styles.artworkCard}
          >
            <div className={styles.artworkImage} data-surface={surface}>
              <Image
                src={asset.src}
                width={asset.width}
                height={asset.height}
                alt={asset.alt}
                unoptimized
                loading="eager"
                fetchPriority="low"
                decoding="async"
              />
            </div>
            <div className={styles.artworkBody}>
              <h3>{asset.title}</h3>
              <p className={styles.tags}>
                {asset.tags.map((value) => (
                  <span key={value} className={styles.tagChip}>
                    {value.replaceAll('-', ' ')}
                  </span>
                ))}
              </p>
              <p className={styles.artworkMeta}>
                Generated PNG · {asset.width} × {asset.height} · {(asset.bytes / 1024 / 1024).toFixed(2)} MB ·
                Transparent
              </p>
              <p>{asset.use}</p>
              <p className={styles.artworkBasis}>{asset.basis}</p>
              <div className={styles.actions}>
                <a
                  className="gamma-button gamma-button-primary gamma-button-sm"
                  href={asset.src}
                  download={asset.src.split('/').pop()}
                  aria-label={`Download ${asset.title} PNG`}
                >
                  Download PNG
                </a>
                <a
                  className="gamma-button gamma-button-secondary gamma-button-sm"
                  href={`#artwork-${asset.id}`}
                  aria-label={`Link to ${asset.title}`}
                >
                  Link to artwork
                </a>
              </div>
              <details className={styles.artworkProvenance}>
                <summary>Generation and provenance</summary>
                <p>
                  {asset.generator}, {asset.generatedAt}. Unmodified master; original alpha retained. A preview surface
                  is not part of the download.
                </p>
                <p>
                  SHA-256: <span className={styles.assetHash}>{asset.sha256}</span>
                </p>
                <p>{asset.prompt}</p>
              </details>
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && (
        <div className={styles.empty}>
          <h3>No matching artwork</h3>
          <p>Try another name or tag.</p>
          <GammaButton type="button" variant="primary" size="md" onClick={clear}>
            Show all artwork
          </GammaButton>
        </div>
      )}
      <p className={styles.provenanceLink}>
        <a
          className={styles.permalink}
          href="/artwork/editorial/provenance.json"
          download="editorial-artwork-provenance.json"
        >
          Download artwork metadata and prompts
        </a>
      </p>
    </section>
  )
})
