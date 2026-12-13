import type { Metadata } from 'next'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import styles from '@/components/personal/folio.module.css'
import { getAllProjects } from '@/lib/content'
import { ProjectIndex } from '@/components/projects/project-index'
import projectsStyle from '@/components/projects/projects.module.css'
import { JsonLd, SITE_URL, breadcrumbLd, collectionPageLd } from '@/components/seo/json-ld'

export const metadata: Metadata = {
  title: 'Projects',
  description: 'Selected platforms, tools and product work across software, cloud infrastructure and embedded hardware.',
  alternates: { canonical: '/projects/' },
  openGraph: {
    type: 'website',
    title: 'Projects · Ben Ebsworth',
    description: 'Selected projects across software, cloud and hardware.',
    url: '/projects/',
    siteName: 'Ben Ebsworth',
    locale: 'en_AU',
  },
  twitter: { card: 'summary_large_image', title: 'Projects · Ben Ebsworth' },
}

export default function ProjectsPage() {
  const projects = getAllProjects()
  return <>
    <JsonLd data={[
      breadcrumbLd([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Projects', url: `${SITE_URL}/projects/` }]),
      collectionPageLd({ name: 'Projects · Ben Ebsworth', description: 'Selected projects across software, cloud and hardware.', url: `${SITE_URL}/projects/`, items: projects.map(p => ({ name: p.title, url: `${SITE_URL}/projects/${p.slug}/` })) }),
    ]} />
    <SiteNav />
    <main id="main-content" className={`${styles.page} ${styles.projectsPage}`}>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Projects' }]} />
      <header className={projectsStyle.opening}>
        <h1>Projects</h1>
        <p>I build tools for running software and making sense of data, from Linux VMs on a Mac to a graph of the ideas on this site.</p>
      </header>
      <ProjectIndex projects={projects.map(({ slug, title, description, image, technologies, website, link }) =>
        ({ slug, title, description, image, technologies, website, link }))} />
    </main>
    <SiteFooter />
  </>
}
