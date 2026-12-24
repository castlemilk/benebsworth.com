import type { Metadata } from 'next'
import Link from 'next/link'
import { ArtworkCollection } from '@/components/editorial-artwork/collection'
import { GalleryGate } from '@/components/generative-svg/gallery-gate'
import { Dock, FIRST_SHOWN, Wall, WallCard, hang, isLarge, studyFile } from '@/components/generative-svg/wall'
import { Film } from '@/components/ink/film'
import { InkPage } from '@/components/ink/page'
import { JsonLd, SITE_URL, breadcrumbLd, collectionPageLd } from '@/components/seo/json-ld'
import { cx } from '@/components/vectors/library-cx'
import { SeedOpening } from '@/components/vectors/seed-head'
import { ARTWORK, artworkUrl } from '@/lib/editorial-artwork/registry'
import { STUDIES, STUDY_REGISTRY } from '@/lib/generative-svg/model'
import { studyUrl } from '@/lib/generative-svg/registry'
import { spatialIds } from '@/lib/generative-svg/spatial'
import { GROUNDED_ARTWORK, groundedArtworkUrl } from '@/lib/grounded-artwork/registry'
import { GOLDEN, PHONE, seedPaths } from '@/lib/ink/seed-head'

export const metadata: Metadata = {
  title: 'SVG Studies & Editorial Artwork',
  description: 'Tunable SVG studies, fixed Grounded Forms plates and editorial PNG artwork, with searchable tags and transparent downloads.',
  alternates: { canonical: '/vectors/' },
  openGraph: { type: 'website', title: 'SVG Studies & Editorial Artwork · Ben Ebsworth', description: `Geometry first, style second. Explore ${STUDIES.length} tunable SVG studies and ${ARTWORK.length} transparent PNG illustrations.`, url: '/vectors/', siteName: 'Ben Ebsworth', locale: 'en_AU' },
  twitter: { card: 'summary_large_image', title: 'SVG Studies & Editorial Artwork · Ben Ebsworth', creator: '@benebsworth', site: '@benebsworth' },
}

const spatial = new Set<string>(spatialIds)
const first = hang(STUDIES).slice(0, FIRST_SHOWN)
const phone = seedPaths(GOLDEN, 180, PHONE)

export default function VectorsPage() {
  return (
    <>
      <JsonLd data={[
        breadcrumbLd([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Asset library', url: `${SITE_URL}/vectors/` }]),
        collectionPageLd({ name: 'SVG Studies & Editorial Artwork · Ben Ebsworth', description: metadata.description!, url: `${SITE_URL}/vectors/`, items: [...STUDIES.map(study => ({ name: study.title, url: `${SITE_URL}${studyUrl(study)}` })), ...GROUNDED_ARTWORK.map(asset => ({ name: `${asset.title} (fixed SVG)`, url: `${SITE_URL}${groundedArtworkUrl(asset)}` })), ...ARTWORK.map(asset => ({ name: `${asset.title} (PNG artwork)`, url: `${SITE_URL}${artworkUrl(asset)}` }))] }),
      ]} />
      <InkPage className={cx('library')}>
        <SeedOpening title={<>
          <h1 className={cx('t-page')}>Drawing <br /><span>with</span> <br /><em>rules.</em></h1>
          <p className={cx('t-deck deck')}>Pick a drawing, change its geometry or combine it with another. Export the result as an editable SVG.</p>
        </>}>
          <img className={cx('for-light')} src="/ink/seed-light.avif" width={960} height={960} alt="" loading="lazy" fetchPriority="high" />
          <img className={cx('for-dark')} src="/ink/seed-dark.avif" width={960} height={960} alt="" loading="lazy" fetchPriority="high" />
          <svg className={cx('seed-phone')} viewBox="-194 -194 388 388" aria-hidden="true">
            <path data-part="ink" d={phone.ink} />
            <path data-part="red" d={phone.red} />
            <path data-part="vein" d={phone.vein} />
          </svg>
        </SeedOpening>

        <div className={cx('wrap wall')}>
          <GalleryGate>
            <div data-gallery="still">
              <Dock shown={STUDIES.length} tags={STUDY_REGISTRY.tags} />
              <section id="svg-studies" aria-labelledby="collection-title">
                <h2 id="collection-title" className={cx('sr')}>The collection</h2>
                <Wall>
                  {first.map(({ id, title }, i) => <WallCard key={id} study={{ id, title }} large={isLarge(i, first.length)} spatial={spatial.has(id)}>
                    <img className={cx('for-light')} src={studyFile(id, 'light')} width={320} height={240} alt="" loading="lazy" decoding="async" />
                    <img className={cx('for-dark')} src={studyFile(id, 'dark')} width={320} height={240} alt="" loading="lazy" decoding="async" />
                  </WallCard>)}
                </Wall>
              </section>
            </div>
          </GalleryGate>
        </div>

        <div className={cx('wrap after')}><ArtworkCollection /></div>

        <section className={cx('wrap grid after notes')} aria-labelledby="notes-title">
          <h2 className={cx('t-section')} id="notes-title">Geometry first. Style second.</h2>
          <div className={cx('notes-text')}>
            <p className={cx('t-body')}>
              Appearance changes ink, stroke weight, line ends, selection emphasis and construction lines. It never moves
              the underlying points. Solid silhouettes keep their shape while pen weight changes open strokes. Each SVG
              download contains its model notes, current parameters and styling recipe, with no background, external fonts
              or scripts.
            </p>
            <p className={cx('t-body')}>
              The collection preserves all 25 original motifs and can grow through the shared study registry. Original SVG
              artwork remains preserved separately. The editorial PNG masters above are unchanged, with their prompts and
              provenance available as a separate metadata download. Your parameter tuning stays while you browse this
              page and is not saved or transmitted.
            </p>
            <nav className={cx('elsewhere')} aria-label="More in the library">
              <Link className={cx('more')} href="/vectors/grounded/" prefetch={false}>Grounded forms</Link>
              <a className={cx('more')} href="/vectors/originals/">Original vectors</a>
              <a className={cx('more')} href="/schol/">Schol, 3D anatomy</a>
            </nav>
          </div>
          <Film name="plotter" className={cx('closing-film')}>Generated film, a pen plotter at work.</Film>
        </section>
      </InkPage>
    </>
  )
}
