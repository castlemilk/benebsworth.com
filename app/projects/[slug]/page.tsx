import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getAllProjects, getProject } from '@/lib/content'
import { MdxContent } from '@/components/mdx/mdx-content'
import { MicropodArchitecture, MicropodTuning, ProjectInsights, projectNotes } from '@/components/projects/project-insights'
import { ArticleScroller } from '@/components/blog/article-scroller'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import styles from '@/components/personal/folio.module.css'
import projectsStyle from '@/components/projects/projects.module.css'
import { JsonLd, SITE_URL, breadcrumbLd, authorLd } from '@/components/seo/json-ld'

export function generateStaticParams() {
  return getAllProjects().map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = getProject(slug)
  const url = `/projects/${slug}/`
  return {
    title: p?.title ?? 'Project',
    description: p?.description,
    alternates: { canonical: url },
    openGraph: { type: 'article', title: p?.title, description: p?.description, url, siteName: 'Ben Ebsworth', locale: 'en_AU' },
    twitter: { card: 'summary_large_image', title: p?.title, description: p?.description },
  }
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const projects = getAllProjects()
  const index = projects.findIndex((candidate) => candidate.slug === slug)
  const p = index === -1 ? undefined : projects[index]
  if (!p) notFound()
  const report = projectNotes(slug, projects.length)
  const source = p.link?.url && new URL(p.link.url).hostname === 'github.com'
  const access = source ? 'Source available' : p.link?.url ? 'Web service' : 'Case study'
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : undefined

  const url = `${SITE_URL}/projects/${slug}/`
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: p.title,
      description: p.description,
      url,
      author: authorLd,
      ...(p.technologies?.length ? { keywords: p.technologies.map((t) => t.text).join(', ') } : {}),
    },
    breadcrumbLd([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: 'Projects', url: `${SITE_URL}/projects/` },
      { name: p.title, url },
    ]),
  ]

  return (
    <>
      <JsonLd data={ld} />
      <SiteNav />
      <ArticleScroller />

      <main id="main-content" className={`${styles.page} ${styles.projectsPage}`}>
        <Breadcrumb
          items={[{ label: 'Home', href: '/' }, { label: 'Projects', href: '/projects/' }, { label: p.title }]}
        />

        <header className={projectsStyle.detail}>
          <div>
            {report && <div className={projectsStyle.identity}>
              <span>{report.field}</span>
              <span>{access}</span>
            </div>}
            <hgroup>
              <h1>{p.title}</h1>
              <p className={report?.introduction ? projectsStyle.headline : undefined}>{p.description}</p>
            </hgroup>
            {report?.introduction && <p>{report.introduction}</p>}
            {p.technologies.length > 0 && (
              <ul className={styles.technologies} aria-label="Built with">
                {p.technologies.map((tech) => (
                  <li key={tech.text} style={{ '--tech-color': tech.color } as CSSProperties}>{tech.text}</li>
                ))}
              </ul>
            )}
            <div className={projectsStyle.outbound}>
              {p.website && <a href={p.website} target="_blank" rel="noreferrer" className={styles.textLink}>
                Visit {p.title} <ArrowUpRight size={16} aria-hidden="true" className={styles.externalArrow} />
              </a>}
              {p.link?.url && (
                <a href={p.link.url} target="_blank" rel="noreferrer" className={styles.textLink}>
                  {source ? 'View source' : 'Visit site'} <ArrowUpRight size={16} aria-hidden="true" className={styles.externalArrow} />
                </a>
              )}
            </div>
          </div>
          <img className={projectsStyle.mark} src={p.image} alt={`${p.title} emblem`} width={192} height={192} />
        </header>

        <article>
          {report && <ProjectInsights report={report} />}
          <div className={slug === 'micropod' ? projectsStyle.withDiagram : undefined}>
            <div className={`research-article ${styles.projectWriteup}`}>
              <MdxContent source={p.body} />
            </div>
            {slug === 'micropod' && (
              <div className={projectsStyle.diagrams}>
                <MicropodArchitecture />
                <MicropodTuning />
              </div>
            )}
          </div>
        </article>

        <nav aria-label="More projects" className={styles.projectFooterNav}>
          <Link href="/projects/" className={styles.textLink}>
            <span aria-hidden="true">←</span> All projects
          </Link>
          {next && (
            <Link href={`/projects/${next.slug}/`} className={styles.textLink}>
              Next project: {next.title} <span aria-hidden="true">→</span>
            </Link>
          )}
        </nav>
      </main>

      <SiteFooter />
    </>
  )
}
