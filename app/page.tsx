import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ProjectPrint } from '@/components/projects/project-print'
import { SiteFooter } from '@/components/site/site-footer'
import styles from '@/components/projects/projects.module.css'
import { GridNav } from '@/components/landing/grid-nav'
import { LabMatrix } from '@/components/landing/lab-matrix'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { getAllProjects, getPublishedPosts } from '@/lib/content'
import { ReadingEntry } from '@/components/blog/reading-entry'
import { JsonLd, personLd, websiteLd } from '@/components/seo/json-ld'

export const metadata: Metadata = {
  description:
    'Software, platform and hardware engineer in Melbourne — writing on Kubernetes, distributed systems, embedded hardware and AI.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    title: 'Ben Ebsworth · Software, Platform & Hardware Engineer',
    description: 'Software, platform & hardware engineer · Melbourne, Australia.',
    url: '/',
    siteName: 'Ben Ebsworth',
    locale: 'en_AU',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ben Ebsworth · Software, Platform & Hardware Engineer',
    description: 'Software, platform & hardware engineer · Melbourne, Australia.',
    creator: '@benebsworth',
    site: '@benebsworth',
  },
}

export default function Home() {
  const projects = getAllProjects()
  const liveProject = projects.find((project) => project.slug === 'schol')
  const posts = getPublishedPosts().slice(0, 3)
  const latest = posts[0] ?? null
  return (
    <>
      <JsonLd data={[personLd, websiteLd]} />
      <main id="main-content">
        <GridNav
          latest={
            latest
              ? {
                  title: latest.title,
                  href: `/blog/${latest.slug}/`,
                  image: latest.thumbnail || latest.heroImage,
                }
              : null
          }
        />

        <section
          className="latest-writing mx-auto w-full max-w-6xl px-4 pb-14 pt-6 sm:px-8"
          aria-labelledby="projects-heading"
        >
          <header className="latest-writing__header latest-writing__header--featured">
            <h2 id="projects-heading" className="latest-writing__title">
              <span aria-hidden>01</span>Selected projects
            </h2>
            <Link href="/projects/" prefetch={false} className="latest-writing__archive-link">
              All {projects.length} projects →
            </Link>
          </header>
          <div className={styles.selection}>
            {liveProject && (
              <Link
                href={`/projects/${liveProject.slug}/`}
                prefetch={false}
                className={styles.liveLink}
                aria-labelledby="project-schol"
              >
                <ProjectPrint slug={liveProject.slug} />
                <div>
                  <span className={styles.category}>Live project</span>
                  <h3 id="project-schol">
                    {liveProject.title}
                    <ArrowRight size={25} aria-hidden />
                  </h3>
                  <p>{liveProject.description}</p>
                </div>
              </Link>
            )}
            <ul className={styles.homeList}>
              {projects.slice(0, 4).map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/projects/${p.slug}/`}
                    prefetch={false}
                    className={styles.homeEntry}
                    aria-labelledby={`project-${p.slug}`}
                  >
                    <div>
                      {p.homepage && <span className={styles.category}>{p.homepage.category}</span>}
                      <h3 id={`project-${p.slug}`}>
                        {p.title}
                        <ArrowRight size={18} aria-hidden />
                      </h3>
                      <p>{p.homepage?.description ?? p.description}</p>
                    </div>
                    <img src={p.image} className={styles.mark} alt="" width={96} height={96} loading="lazy" decoding="async" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Latest writing ──────────────────────────────────────── */}
        <section
          className="latest-writing relative z-10 mx-auto w-full max-w-6xl px-4 pb-14 pt-4 sm:px-8"
          aria-labelledby="latest-writing-heading"
        >
          <header className="latest-writing__header latest-writing__header--featured">
            <h2 id="latest-writing-heading" className="latest-writing__title">
              <span aria-hidden>02</span>Latest writing
            </h2>
            <Link href="/blog/" prefetch={false} className="latest-writing__archive-link">
              All posts →
            </Link>
          </header>
          <div className="latest-writing__entries">
            {posts.map((post) => (
              <ReadingEntry
                key={post.slug}
                post={post.homepage ? { ...post, ...post.homepage } : post}
                headingLevel="h3"
                showImage
              />
            ))}
          </div>
        </section>

        <section
          className="latest-writing relative z-10 mx-auto w-full max-w-6xl px-4 pb-14 pt-4 sm:px-8"
          aria-labelledby="from-the-lab-heading"
        >
          <header className="latest-writing__header latest-writing__header--featured">
            <h2 id="from-the-lab-heading" className="latest-writing__title">
              <span aria-hidden>03</span>From the lab
            </h2>
            <Link href="/lab/" prefetch={false} className="latest-writing__archive-link">
              All {LAB_DEMO_EFFECTS.length} effects →
            </Link>
          </header>
          <LabMatrix count={6} />
        </section>

        {/* ── Elsewhere ─────────────────────────────────────────────
          The GridNav artwork links the primary sections; these are the
          content areas it does not reach, in the same editorial hierarchy,
          so both readers and crawlers can find the full site from here. */}
        <section
          className="latest-writing relative z-10 mx-auto w-full max-w-6xl px-4 pb-14 pt-4 sm:px-8"
          aria-labelledby="elsewhere-heading"
        >
          <header className="latest-writing__header latest-writing__header--featured">
            <h2 id="elsewhere-heading" className="latest-writing__title">
              <span aria-hidden>04</span>Elsewhere
            </h2>
          </header>
          <ul className="elsewhere-list">
            <li>
              <Link href="/learning/" prefetch={false}>Learning</Link>
              <span>Study notes, diagrams and quizzes on machine learning systems.</span>
            </li>
            <li>
              <Link href="/hiking/" prefetch={false}>Hiking</Link>
              <span>Maps, photos and journals from long walks.</span>
            </li>
            <li>
              <Link href="/knowledge/" prefetch={false}>Knowledge</Link>
              <span>Follow connections between articles, experiments and study notes.</span>
            </li>
            <li>
              <Link href="/vectors/" prefetch={false}>Vectors</Link>
              <span>Adjust a drawing, combine layers and export an SVG.</span>
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
