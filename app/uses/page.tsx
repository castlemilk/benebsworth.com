import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import styles from '@/components/personal/folio.module.css'
import { USES } from '@/content/uses'
import { JsonLd, SITE_URL, breadcrumbLd } from '@/components/seo/json-ld'

const link = 'underline decoration-fg/30 underline-offset-4 transition-colors hover:decoration-fg/70'

export const metadata: Metadata = {
  title: 'Uses',
  description:
    'The languages, infrastructure and AI tools Ben Ebsworth uses, including how he builds and deploys this site.',
  alternates: { canonical: '/uses/' },
  openGraph: {
    type: 'website',
    title: 'Uses · Ben Ebsworth',
    description: 'My everyday tools and how I build and deploy this site.',
    url: '/uses/',
    siteName: 'Ben Ebsworth',
    locale: 'en_AU',
  },
  twitter: { card: 'summary_large_image', title: 'Uses · Ben Ebsworth', creator: '@benebsworth', site: '@benebsworth' },
}

/**
 * Uses shares About's clean profile language (#129): the same type pair, cool
 * neutral surfaces, readable section headings instead of tracked mono labels,
 * and a ledger of name → note rows. The authored entries live in content/uses.
 */
export default function UsesPage() {
  const ld = [
    breadcrumbLd([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: 'Uses', url: `${SITE_URL}/uses/` },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Uses · Ben Ebsworth',
      url: `${SITE_URL}/uses/`,
      description: metadata.description,
    },
  ]

  return (
    <>
      <JsonLd data={ld} />
      <SiteNav />

      <main id="main-content" className={`${styles.page} ${styles.aboutPage} ${styles.notesPage}`}>
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Uses' }]} />

        <header className={`${styles.hero} ${styles.notesHero}`}>
          <h1 className={styles.title}>What I use</h1>
          <p className={styles.intro}>
            My everyday tools, plus a colophon of exactly how this site is built and shipped.
          </p>
          <nav aria-label="Uses sections" className={styles.jumpLinks}>
            {USES.map((group) => <a key={group.id} href={`#${group.id}`}>{group.group}</a>)}
          </nav>
        </header>

        {USES.map((group) => (
          <section key={group.id} id={group.id} className={styles.section}>
            <div className={styles.sectionHead}><h2>{group.group}</h2></div>
            <dl className={styles.notesList}>
              {group.items.map((item) => (
                <div key={item.name}>
                  <dt>{item.name}</dt>
                  <dd>{item.note}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        <footer className={styles.notesFooter}>
          <p>Inspired by <a href="https://uses.tech" target="_blank" rel="noreferrer" className={link}>uses.tech</a>.</p>
          <nav aria-label="More about Ben">
            <Link href="/projects/" className={link}>My projects</Link>
            <Link href="/now/" className={link}>What I’m doing now</Link>
          </nav>
        </footer>
      </main>

      <SiteFooter />
    </>
  )
}
