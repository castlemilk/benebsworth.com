import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { JsonLd, SITE_URL, breadcrumbLd, personLd } from '@/components/seo/json-ld'
import { researchPath, researchReviews, researchUpdated } from '@/content/research'
import folio from '@/components/personal/folio.module.css'
import styles from '../research.module.css'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => researchReviews.map(({ slug }) => ({ slug }))

async function reviewFor(params: Props['params']) {
  const { slug } = await params
  const review = researchReviews.find(item => item.slug === slug)
  if (!review) notFound()
  return review
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const review = await reviewFor(params)
  const url = researchPath(review.slug)
  return { title: review.title, description: review.thesis, alternates: { canonical: url },
    openGraph: { title: review.title, description: review.thesis, url, type: 'article' } }
}

export default async function ReviewPage({ params }: Props) {
  const review = await reviewFor(params)
  const url = SITE_URL + researchPath(review.slug)
  return <>
    <JsonLd data={[
      breadcrumbLd([{ name: 'Home', url: SITE_URL + '/' }, { name: 'Research', url: SITE_URL + researchPath() }, { name: review.title, url }]),
      { '@context': 'https://schema.org', '@type': 'Article', headline: review.title, description: review.thesis,
        url, mainEntityOfPage: url, author: personLd,
        dateModified: researchUpdated, citation: review.evidence.map(source => source.url) },
    ]} />
    <SiteNav />
    <main id="main-content" className={folio.page}>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Research', href: researchPath() }, { label: review.title }]} />
      <article>
        <header className={folio.hero}>
          <p className={folio.label}>Literature review</p>
          <h1 className={folio.title}>{review.title}</h1>
          <p className={styles.lede}>{review.thesis}</p>
          <p className={styles.byline}><Link href="/about/">Ben Ebsworth</Link> · <time dateTime={researchUpdated}>30 November 2026</time></p>
        </header>
        <section className={folio.section} aria-labelledby="evidence">
          <div className={folio.sectionHead}><h2 id="evidence">What the evidence shows</h2></div>
          <ul className={styles.notes}>
            {review.evidence.map(source => <li key={source.url}><a href={source.url}>{source.title}</a><p>{source.finding}</p></li>)}
          </ul>
        </section>
        <section className={folio.section} aria-labelledby="gap">
          <div className={folio.sectionHead}><h2 id="gap">What remains unproven</h2></div>
          <p className={styles.lede}>{review.gap}</p>
        </section>
        <section className={folio.section} aria-labelledby="method">
          <div className={folio.sectionHead}><h2 id="method">Proposed experiment</h2><p>Study design only. No new results.</p></div>
          <ol className={styles.method}>{review.experiment.map(step => <li key={step}>{step}</li>)}</ol>
          <p className={styles.byline}><Link href={researchPath()}>All research reviews</Link></p>
        </section>
      </article>
    </main>
    <SiteFooter />
  </>
}
