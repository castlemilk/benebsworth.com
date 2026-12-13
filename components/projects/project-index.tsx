'use client'

import { replaceFilters, useFilterParams } from '@/components/site/use-filter-params'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import type { LoadedProject } from '@/lib/content'
import styles from './projects.module.css'

type ProjectSummary = Pick<LoadedProject, 'slug' | 'image' | 'title' | 'description' | 'technologies' | 'website' | 'link'>

export function ProjectIndex({ projects }: { projects: ProjectSummary[] }) {
  const selected = useFilterParams().get('technology') ?? ''
  const options = [...new Set(projects.flatMap(p => p.technologies.map(t => t.text)))]
    .sort((a, b) => a.localeCompare(b, 'en'))
  const technology = options.includes(selected) ? selected : ''
  const visible = technology
    ? projects.filter(p => p.technologies.some(t => t.text === technology))
    : projects

  return <>
    <div className={styles.tools}>
      <p role="status">{visible.length === projects.length ? projects.length : `${visible.length} of ${projects.length}`} projects</p>
      <select aria-label="Filter projects by technology" value={technology} onChange={event => replaceFilters({ technology: event.target.value })}>
        <option value="">All technologies</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </div>
    <ol className={styles.list} aria-label="Selected projects">
      {visible.map((p, i) => {
        const destination = p.website ?? p.link?.url
        const source = destination?.startsWith('https://github.com/')
        return <li key={p.slug} className={styles.entry}>
          <img className={styles.mark} src={p.image} alt="" width={64} height={64} loading={i < 4 ? 'eager' : 'lazy'} />
          <h2 id={`project-${p.slug}`}><Link href={`/projects/${p.slug}/`}>{p.title}</Link></h2>
          {destination && <a href={destination} className={styles.destination} target="_blank" rel="noreferrer"
            aria-label={source ? 'View ' + p.title + ' source' : 'Visit ' + p.title}>
            {source ? 'View source' : 'Visit site'} <ArrowUpRight size={15} aria-hidden="true" />
          </a>}
          <p>{p.description}</p>
          <ul aria-label="Built with" className={styles.stack}>
            {p.technologies.map(t => <li key={t.text} data-selected={t.text === technology}>{t.text}</li>)}
          </ul>
          <ArrowRight size={20} aria-hidden="true" />
        </li>
      })}
    </ol>
  </>
}
