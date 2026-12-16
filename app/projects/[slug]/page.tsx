import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getAllProjects, getProject } from '@/lib/content'
import { MdxContent } from '@/components/mdx/mdx-content'
import {
  MicropodArchitecture,
  MicropodTuning,
  ProjectInsights,
  projectNotes,
} from '@/components/projects/project-insights'
import { ScholViewerLink } from '@/components/projects/visuals/schol-live'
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
    openGraph: {
      type: 'article',
      title: p?.title,
      description: p?.description,
      url,
      siteName: 'Ben Ebsworth',
      locale: 'en_AU',
    },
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
  const access = report?.fullWidth
    ? 'Live project'
    : source
      ? 'Source available'
      : p.link?.url
        ? 'Web service'
        : 'Case study'
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : undefined

  const technologies = p.technologies.length > 0 && (
    <ul className={styles.technologies} aria-label="Built with">
      {p.technologies.map((tech) => (
        <li key={tech.text} style={{ '--tech-color': tech.color } as CSSProperties}>
          {tech.text}
        </li>
      ))}
    </ul>
  )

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
      {!report?.fullWidth && <ArticleScroller />}

      <main id="main-content" className={styles.page}>
        <Breadcrumb
          items={[{ label: 'Home', href: '/' }, { label: 'Projects', href: '/projects/' }, { label: p.title }]}
        />

        <header
          className={report?.fullWidth ? projectsStyle.live : projectsStyle.detail}
          data-pagefind-body
          data-search-description={p.description}
          data-search-topic-icon={p.image}
          data-search-topic-label="Project"
          data-pagefind-meta="description[data-search-description], topicIcon[data-search-topic-icon], topicLabel[data-search-topic-label]"
        >
          <div>
            {report && !report.fullWidth && (
              <div className={projectsStyle.identity}>
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span>{report.field}</span>
                <span>{access}</span>
              </div>
            )}
            <hgroup>
              <h1 data-pagefind-meta="title">{p.title}</h1>
              <p className={report?.introduction ? projectsStyle.headline : undefined}>{p.description}</p>
            </hgroup>
            {report?.introduction && <p>{report.introduction}</p>}
            {!report?.fullWidth && technologies}
            <div className={projectsStyle.outbound} data-pagefind-ignore>
              {p.website && (slug === 'schol' ? (
                <ScholViewerLink className={styles.textLink}>
                  Open full viewer <ArrowUpRight size={16} aria-hidden="true" className={styles.externalArrow} />
                </ScholViewerLink>
              ) : (
                <a href={p.website} target="_blank" rel="noreferrer" className={styles.textLink}>
                  {report?.fullWidth ? 'Open full viewer' : 'Visit ' + p.title}{' '}
                  <ArrowUpRight size={16} aria-hidden="true" className={styles.externalArrow} />
                </a>
              ))}
              {p.link?.url && (
                <a href={p.link.url} target="_blank" rel="noreferrer" className={styles.textLink}>
                  {source ? 'View source' : 'Visit site'}{' '}
                  <ArrowUpRight size={16} aria-hidden="true" className={styles.externalArrow} />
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
          {report?.fullWidth && technologies}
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
