import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { JsonLd, SITE_URL, breadcrumbLd, personLd } from '@/components/seo/json-ld'
import { researchPath, researchReviews } from '@/content/research'
import folio from '@/components/personal/folio.module.css'
import styles from './research.module.css'

const description = 'Ben Ebsworth’s research portfolio on verified small-model loops, persistent model-driven interfaces, and language models on constrained hardware.'
export const metadata: Metadata = {
  title: 'Research',
  description,
  alternates: { canonical: researchPath() },
  openGraph: { title: 'Research · Ben Ebsworth', description, url: researchPath(), type: 'website' },
}

export default function ResearchPage() {
  return <>
    <JsonLd data={[
      breadcrumbLd([{ name: 'Home', url: SITE_URL + '/' }, { name: 'Research', url: SITE_URL + researchPath() }]),
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Research · Ben Ebsworth',
        url: SITE_URL + researchPath(), description, about: personLd,
        hasPart: researchReviews.map(review => ({ '@type': 'WebPage', name: review.title, url: SITE_URL + researchPath(review.slug) })) },
    ]} />
    <SiteNav />
    <main id="main-content" className={folio.page}>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Research' }]} />
      <header className={folio.hero}>
        <p className={folio.label}>Research portfolio · Ben Ebsworth</p>
        <h1 className={folio.title}>Intelligence under constraints</h1>
        <p className={styles.lede}>I work across software, infrastructure and hardware. These notes ask what the model must learn, what the surrounding system can verify, and what can run on a small machine.</p>
      </header>
      <section className={folio.section} aria-labelledby="reviews">
        <div className={folio.sectionHead}><h2 id="reviews">Literature reviews</h2><p>A selective review of primary papers, technical reports and benchmark artefacts, checked 30 November 2026. It is not a systematic review.</p></div>
        <ol className={styles.index}>
          {researchReviews.map((review, i) => <li key={review.slug}>
            <span className={styles.number} aria-hidden="true">0{i + 1}</span>
            <div><h3><Link href={researchPath(review.slug)}>{review.title}</Link></h3><p>{review.thesis}</p></div>
          </li>)}
        </ol>
      </section>
      <section className={folio.section} aria-labelledby="prior-work">
        <div className={folio.sectionHead}><h2 id="prior-work">Selected prior work</h2></div>
        <ul className={styles.notes}>
          <li><Link href="/blog/repair-is-just-solving/">Repair is just solving</Link><p>A negative result from the Tekhne experiments. Read the method, comparison and limits before interpreting the result.</p></li>
          <li><Link href="/blog/micropod-ci-on-apple-silicon/">Micropod CI on Apple Silicon</Link><p>A systems benchmark on Apple Silicon, separate from the proposed Pi inference study.</p></li>
        </ul>
      </section>
      <section className={folio.section} aria-labelledby="first-study">
        <div className={folio.sectionHead}><h2 id="first-study">First proposed study</h2></div>
        <p className={styles.lede}>Replay identical stateful tasks on one small model and a CPU-only Raspberry Pi. Compare basic request queuing with memory-aware admission, and measure verified completion, tail latency, memory and energy. Then use the same tasks to test how much verification and persistent state contribute. No new benchmark results are claimed here.</p>
        <p className={styles.byline}><Link href="/about/">About Ben Ebsworth</Link></p>
      </section>
    </main>
    <SiteFooter />
  </>
}
