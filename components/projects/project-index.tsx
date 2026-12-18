'use client'

import { useRef, type KeyboardEvent } from 'react'
import { replaceFilters, useFilterParams } from '@/components/site/use-filter-params'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Scan } from 'lucide-react'
import type { LoadedProject } from '@/lib/content'
import { ProjectPrint } from './project-print'
import { subjects } from './subjects'
import styles from './project-index.module.css'

type ProjectSummary = Pick<
  LoadedProject,
  'slug' | 'image' | 'title' | 'description' | 'technologies' | 'website' | 'link'
>

function ProjectCaption({
  project,
  technology,
  expanded = false,
}: {
  project: ProjectSummary
  technology: string
  expanded?: boolean
}) {
  const { title, slug, description, website, link, technologies, image } = project
  const destination = website ?? link?.url
  const source = destination?.startsWith('https://github.com/')
  return (
    <div className={styles.caption}>
      <h2 id={`project-${slug}`}>
        <Link href={`/projects/${slug}/`} prefetch={false}>
          {title}
          <ArrowRight size={20} aria-hidden />
        </Link>
      </h2>
      {expanded ? (
        <>
          <p>{description}</p>
          <ul aria-label="Built with" className={styles.stack}>
            {technologies.map((t) => (
              <li key={t.text} data-selected={t.text === technology}>
                {t.text}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={styles.subject}>{subjects[slug] ?? description}</p>
      )}
      {destination && (
        <a
          href={destination}
          className={styles.destination}
          target="_blank"
          rel="noreferrer"
          aria-label={source ? 'View ' + title + ' source' : 'Visit ' + title}
        >
          <img src={image} alt="" width={22} height={22} loading="lazy" decoding="async" />
          {destination.startsWith('/') ? 'Live project' : source ? 'View source' : 'Visit site'}{' '}
          <ArrowUpRight size={15} aria-hidden />
        </a>
      )}
    </div>
  )
}

function FocusRail({
  visible,
  current,
  number,
}: {
  visible: ProjectSummary[]
  current: number
  number: (p: ProjectSummary) => string
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const move = (index: number, focus = false) => {
    const next = (index + visible.length) % visible.length
    replaceFilters({ focus: visible[next].slug })
    if (focus) buttons.current[next]?.focus()
  }
  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const keys: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: visible.length - 1,
    }
    if (keys[e.key] === undefined || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    move(keys[e.key], true)
  }
  if (visible.length < 2) return null

  return (
    <div role="group" aria-label="Choose a project" className={styles.rail}>
      <button type="button" onClick={() => move(current - 1)} aria-label="Previous project">
        <ChevronLeft aria-hidden />
      </button>
      <div className={styles.numbers}>
        {visible.map((p, i) => (
          <button
            type="button"
            key={p.slug}
            aria-pressed={i === current}
            aria-label={`Show ${p.title}`}
            title={p.title}
            tabIndex={i === current ? 0 : -1}
            onClick={() => move(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            ref={(el) => {
              buttons.current[i] = el
            }}
          >
            {number(p)}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => move(current + 1)} aria-label="Next project">
        <ChevronRight aria-hidden />
      </button>
    </div>
  )
}

export function ProjectIndex({ projects }: { projects: ProjectSummary[] }) {
  const params = useFilterParams()
  const selected = params.get('technology') ?? ''
  const options = [...new Set(projects.flatMap((p) => p.technologies.map((t) => t.text)))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  )
  const technology = options.includes(selected) ? selected : ''
  const visible = technology ? projects.filter((p) => p.technologies.some((t) => t.text === technology)) : projects
  const current = visible.findIndex((p) => p.slug === params.get('focus'))
  const project = visible[current]
  const focusButton = useRef<HTMLButtonElement>(null)
  const previousProject = useRef<string | null>(null)

  function showIndex() {
    if (!project) return
    previousProject.current = project.slug
    replaceFilters({ focus: null })
  }
  function showFocus() {
    if (project) return
    const previous = visible.find((p) => p.slug === previousProject.current)
    replaceFilters({ focus: previous?.slug ?? visible[0]?.slug ?? null })
  }
  // Identifiers stay the same when the reader narrows the collection.
  const number = (p: ProjectSummary) => String(projects.indexOf(p) + 1).padStart(2, '0')

  function filter(value: string) {
    const matches = (p: ProjectSummary) => !value || p.technologies.some((t) => t.text === value)
    const focus = project && (matches(project) ? project.slug : projects.find(matches)?.slug)
    replaceFilters({ technology: value, focus: focus ?? null })
  }

  return (
    <div className={styles.collection}>
      <header className={styles.opening}>
        <h1>Projects</h1>
        <p role="status">
          {visible.length === projects.length ? projects.length : `${visible.length} of ${projects.length}`}
          <span className="sr-only"> projects</span>
        </p>
        <div className={styles.tools}>
          <div role="group" aria-label="Project view" className={styles.switcher}>
            <button type="button" aria-pressed={!project} onClick={showIndex}>
              <LayoutGrid size={17} aria-hidden /> Index
            </button>
            <button ref={focusButton} type="button" aria-pressed={!!project} onClick={showFocus}>
              <Scan size={19} aria-hidden /> Focus
            </button>
          </div>
          <div className={styles.filter}>
            <select
              aria-label="Filter projects by technology"
              value={technology}
              onChange={(event) => filter(event.target.value)}
            >
              <option value="">All technologies</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
        </div>
      </header>
      {project ? (
        <div className={styles.focus}>
          <div className={styles.art}>
            <ProjectPrint slug={project.slug} key={project.slug} />
          </div>
          <FocusRail visible={visible} number={number} current={current} />
          <div aria-live="polite" aria-atomic="true">
            <ProjectCaption project={project} technology={technology} expanded />
          </div>
        </div>
      ) : (
        <ol className={styles.list} aria-label="Selected projects">
          {visible.map((p) => (
            <li key={p.slug} className={styles.entry}>
              <button
                type="button"
                className={styles.number}
                aria-label={`Focus on ${p.title}`}
                title={`Focus on ${p.title}`}
                onClick={() => {
                  replaceFilters({ focus: p.slug })
                  focusButton.current?.focus({ preventScroll: true })
                  window.scrollTo(0, 0)
                }}
              >
                {number(p)}
              </button>
              <div className={styles.art}>
                <ProjectPrint slug={p.slug} />
              </div>
              <ProjectCaption project={p} technology={technology} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
