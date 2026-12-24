import type { Metadata } from 'next'
import Link from 'next/link'
import { InkPage } from '@/components/ink/page'
import { More, SectionHead } from '@/components/ink/parts'
import skyline from '@/components/ink/skylines.module.css'
import { HeightProfile, monotone, round } from '@/components/hiking/height-profile'
import { cx } from '@/components/hiking/hiking-cx'
import { IndexLine, type Segment } from '@/components/hiking/index-line'
import { SunReading, SunSky } from '@/components/hiking/sun-sky'
import { JsonLd, SITE_URL, breadcrumbLd, collectionPageLd } from '@/components/seo/json-ld'
import { completedHikes, guideForHike, plannedHikes } from '@/content/hiking'
import { hikeImagery } from '@/content/hiking-imagery'
import { SHORT_NAME, engravingOf, skylineOf, walks, type Point } from '@/content/hiking-places'
import type { Hike } from '@/lib/gen/content'

export const metadata: Metadata = {
  title: 'Hiking',
  description:
    'Long-distance hikes including the Haute Route, Overland Track, Larapinta and Dolomites — maps, stats and galleries.',
  alternates: { canonical: '/hiking/' },
  openGraph: {
    type: 'website',
    title: 'Hiking · Ben Ebsworth',
    description: 'Long-distance hikes & treks — journey maps, stats and galleries.',
    url: '/hiking/',
    siteName: 'Ben Ebsworth',
    locale: 'en_AU',
  },
  twitter: { card: 'summary_large_image', title: 'Hiking · Ben Ebsworth' },
}

const number = (n: number) => n.toLocaleString('en-AU')
const plain = (text: string) => text.replaceAll(' · ', ', ')
const length = (hikes: Hike[]) => hikes.reduce((sum, hike) => sum + hike.distanceKm, 0)

/** One unit is one kilometre. Walked parts are the skylines, planned parts the height profiles, joined end to end. */
function drawLine() {
  const hikes = [...completedHikes, ...plannedHikes]
  let x = 0
  let y = 0
  const parts = hikes.map((hike) => {
    const km = hike.distanceKm
    const walked = hike.status === 'completed'
    const shape: Point[] = walked
      ? skylineOf(hike.slug).map(([a, b]) => [a * km, b * km])
      : hike.waypoints.map((stop, i) => [(i / (hike.waypoints.length - 1)) * km, -stop.elev / 62])
    const points = shape.map(([a, b]): Point => [x + a, y + b - shape[0][1]])
    const part = { hike, walked, x, points }
    x += km
    y = points[points.length - 1][1]
    return part
  })
  const heights = parts.flatMap(({ points }) => points.map(([, b]) => b))
  const top = Math.min(...heights) - 6
  const segments = parts.map(({ hike, walked, x: start, points }): Segment => {
    const placed = points.map(([a, b]): Point => [a, b - top])
    return {
      slug: hike.slug, name: SHORT_NAME[hike.slug] ?? hike.name, km: hike.distanceKm, walked,
      left: Number(round((start / x) * 100)),
      path: walked ? `M${placed.map((point) => point.map(round).join(' ')).join('L')}` : monotone(placed),
    }
  })
  return { segments, width: x, height: Number(round(Math.max(...heights) - top + 6)) }
}

function Walk({ hike }: { hike: Hike }) {
  const { cut, caption, place, title } = walks[hike.slug]
  const photo = hikeImagery(hike)
  const href = `/hiking/${hike.slug}/`
  const guide = guideForHike(hike.slug)
  const facts = [
    ['Where', `${plain(hike.region)}, ${plain(hike.country)}`], ['When', hike.dates],
    ['Distance', `${number(hike.distanceKm)} km in ${hike.days} days`], ['High point', `${number(hike.maxAltitudeM)} m`],
  ]
  return <SunSky id={hike.slug} place={place} className={cx(`walk walk-${hike.slug}`)}>
    <dl className={cx('wrap facts')}>{facts.map(([term, fact]) => <div key={term}><dt>{term}</dt><dd>{fact}</dd></div>)}</dl>
    <h2 className={cx('wrap')}><Link className={cx('t-page')} href={href} prefetch={false}>{title ?? hike.name}</Link></h2>
    <Link className={cx('land')} href={href} prefetch={false} tabIndex={-1}>
      <img
        className={skyline[`cut-${cut}`]} src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 700px) 100vw, 140vw"
        width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
      />
    </Link>
    <div className={cx('wrap grid below')}>
      <p className={cx('t-label below-cap')}>{caption}. Photograph, cut along its own skyline.</p>
      <SunReading />
      <p className={cx('t-deck below-text')}>{hike.summary}</p>
      <div className={cx('below-links')}>
        <More href={href}>Open the journal</More>
        {guide && <More href={`/blog/${guide}/`}>Read the guide</More>}
      </div>
      <div className={cx('below-profile')}>
        <HeightProfile hike={hike} className={cx('profile')} />
        <p className={cx('t-small')}>Heights at the stops. The line between them is schematic.</p>
      </div>
    </div>
  </SunSky>
}

function Plan({ hike }: { hike: Hike }) {
  const picture = engravingOf(hike.slug)
  return <li>
    <article className={cx('plan')} id={hike.slug}>
      <Link href={`/hiking/${hike.slug}/`} prefetch={false}>
        <img
          className={cx('engraving')} src={`${picture}.webp`} srcSet={`${picture}-768.webp 768w, ${picture}.webp 1440w`} sizes="(min-width: 700px) 46vw, 92vw"
          width={1536} height={1024} alt={`Generated illustration of ${hike.name}`} loading="lazy" decoding="async"
        />
        <h3 className={cx('t-lead')}>{plain(hike.name)}</h3>
        <p className={cx('t-label')}>{plain(hike.region)}, {plain(hike.country)}. {number(hike.distanceKm)} km in {hike.days} days, high point {number(hike.maxAltitudeM)} m.</p>
        <p className={cx('t-body')}>{hike.summary}</p>
      </Link>
    </article>
  </li>
}

export default function HikingPage() {
  return <InkPage className={cx('trail')}>
    <JsonLd data={[
      collectionPageLd({ name: 'Hiking', description: 'Long-distance hikes and treks by Ben Ebsworth.', url: `${SITE_URL}/hiking/`, items: [...completedHikes, ...plannedHikes].map(h => ({ name: h.name, url: `${SITE_URL}/hiking/${h.slug}/` })) }),
      breadcrumbLd([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Hiking', url: `${SITE_URL}/hiking/` }]),
    ]} />
    <header className={cx('wrap grid trail-head')}>
      <h1 className={cx('t-page')}>Hiking</h1>
      <p className={cx('t-deck')}>Trail journals, maps and photos from the Australian desert to the Italian Alps, plus the walks I’m planning next.</p>
    </header>
    <nav className={cx('wrap')} aria-label="Hiking sections">
      <IndexLine {...drawLine()} />
      <p className={cx('t-label line-cap')}>
        Drawn to length. Solid is <a href="#completed">{length(completedHikes)} km walked</a>, along the skylines in my photographs.
        Dashed is <a href="#planned">{length(plannedHikes)} km on the list</a>.
      </p>
    </nav>
    <section id="completed" aria-label="Completed">{completedHikes.map((hike) => <Walk key={hike.slug} hike={hike} />)}</section>
    <section id="planned" className={cx('wrap section')} aria-labelledby="planned-heading">
      <SectionHead id="planned-heading" title="On the list"><p className={cx('t-label plan-note')}>Generated illustrations, until I’ve walked them.</p></SectionHead>
      <ul className={cx('grid plans')}>{plannedHikes.map((hike) => <Plan key={hike.slug} hike={hike} />)}</ul>
    </section>
  </InkPage>
}
