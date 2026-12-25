import type { Metadata } from 'next'
import Link from 'next/link'
import { InkPage } from '@/components/ink/page'
import { Equation, More, SectionHead } from '@/components/ink/parts'
import { Film } from '@/components/ink/film'
import skyline from '@/components/ink/skylines.module.css'
import { Field } from '@/components/landing/field/field'
import { cx } from '@/components/landing/landing-cx'
import { PrintLink } from '@/components/landing/print-link'
import { SectionReturn } from '@/components/landing/section-return'
import { Words } from '@/components/landing/words'
import { Writing } from '@/components/landing/writing'
import { ProjectPrint } from '@/components/projects/project-print'
import { JsonLd, personLd, websiteLd } from '@/components/seo/json-ld'
import { getAllProjects, getPublishedPosts } from '@/lib/content'
import { hasPlate } from '@/lib/ink/plates'
import { DRAWING_COUNT, DRAWINGS_PER_STALK, fieldWorks } from '@/lib/ink/works'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { topicFor } from '@/lib/topics'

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

/** Five prints: the first two are large. Copy falls back to the project's own summary. */
const PRINTS = ['schol', 'micropod', 'paprika', 'cuttlefish', 'loom']
const PRINT_KIND: Record<string, string> = { schol: 'Interactive anatomy' }

const FIGURES = [
  { slug: 'lorenz-attractor', title: 'Lorenz attractor', subject: 'Mathematics', law: '<i>x</i><sup>′</sup> = 10(<i>y</i> − <i>x</i>)<br><i>y</i><sup>′</sup> = <i>x</i>(28 − <i>z</i>) − <i>y</i><br><i>z</i><sup>′</sup> = <i>xy</i> − 8<i>z</i>/3' },
  { slug: 'hopf-fibration', title: 'The Hopf fibration', subject: 'Mathematics', law: '|<i>z</i><sub>1</sub>|<sup>2</sup> + |<i>z</i><sub>2</sub>|<sup>2</sup> = 1<br><i>z</i><sub>1</sub> : <i>z</i><sub>2</sub> fixed on each circle' },
  { slug: 'smith-chart', title: 'Smith chart', subject: 'Electrical engineering', law: '<i>Γ</i> = (<i>z</i> − 1)/(<i>z</i> + 1)<br><i>z</i> = <i>r</i> + <i>jx</i>' },
  { slug: 'chladni-plate', title: 'Chladni plate', subject: 'Physics', law: 'cos 3<i>πx</i> cos 5<i>πy</i><br>+ cos 5<i>πx</i> cos 3<i>πy</i>\u00a0=\u00a00' },
]
const OSCILLATOR = '<i>θ</i><sup>′′</sup> + 2<i>ζω</i><sub>0</sub><i>θ</i><sup>′</sup> + <i>ω</i><sub>0</sub><sup class="s">2</sup><i>θ</i> = <i>ω</i><sub>0</sub><sup class="s">2</sup><i>u</i>(<i>x</i>, <i>t</i>)'

const ELSEWHERE = [
  ['Learning', '/learning/', 'Study notes, diagrams and quizzes on machine learning systems.'],
  ['Hiking', '/hiking/', 'Maps, photos and journals from long walks.'],
  ['Knowledge', '/knowledge/', 'Follow connections between articles, experiments and study notes.'],
  ['Vectors', '/vectors/', 'Adjust a drawing, combine layers and export an SVG.'],
]

export default function Home() {
  const projects = getAllProjects()
  const prints = PRINTS.flatMap((slug) => projects.find((project) => project.slug === slug) ?? [])
  const posts = getPublishedPosts()
  const works = fieldWorks()
  const newest = works.posts[0]
  const entries = posts.slice(0, 7).map((post) => ({
    slug: post.slug,
    title: post.homepage?.title ?? post.title,
    description: post.homepage?.description ?? post.description,
    image: post.heroImage,
    printed: hasPlate(post),
    meta: `${topicFor(post).label}, ${post.readingTime} min`,
  }))

  return <InkPage home>
    <SectionReturn />
    {/* The first picture on the page. The theme follows the system unless the reader has changed it. */}
    {(['light', 'dark'] as const).map((theme) => <link key={theme} rel="preload" as="image" type="image/avif" href={`/ink/field-phone-${theme}.avif`} media={`(max-width: 899px) and (hover: none) and (prefers-color-scheme: ${theme})`} />)}
    <JsonLd data={[personLd, websiteLd]} />
    <section className={cx('open')}>
      <div className={cx('wrap open-top')}>
        <h1 className={cx('t-name')}><span>Ben</span> <span>Ebsworth</span></h1>
        <p className={cx('t-deck open-intro')}>I’m a software engineer in Melbourne. I build cloud platforms and write about how they work.</p>
      </div>
      {newest && <>
        <Field newest={newest}>
          <Link className={cx('open-note')} href={newest.h} prefetch={false}>
            <span className={cx('note')}>The newest one</span>
            <span className={cx('open-note-title')}>{newest.t}</span>
          </Link>
          <img className={cx('for-light')} src="/ink/field-light.avif" width={1600} height={380} alt="" loading="lazy" decoding="async" />
          <img className={cx('for-dark')} src="/ink/field-dark.avif" width={1600} height={380} alt="" loading="lazy" decoding="async" />
          <img className={cx('field-phone for-light')} src="/ink/field-phone-light.avif" width={1020} height={450} alt="" loading="lazy" decoding="async" />
          <img className={cx('field-phone for-dark')} src="/ink/field-phone-dark.avif" width={1020} height={450} alt="" loading="lazy" decoding="async" />
          <svg className={cx('field-pen pen')} viewBox="0 0 1600 380" aria-hidden="true">
            <path d="M1448 -34C1487 -22 1513 22 1511 96C1511 112 1510 126 1509 141" />
            <path d="M1449 -36C1490 -20 1515 26 1512 98C1512 113 1510 128 1509 142M1499 127C1503 132 1507 138 1509 143C1512 136 1516 130 1521 126" />
          </svg>
        </Field>
        <div className={cx('wrap grid field-cap')}>
          <p className={cx('t-label field-cap-a')}>
            <span className={cx('only-wide')}>
              Every stalk is something I’ve made. Wheat is writing, <Link href="/blog/" prefetch={false}>{works.posts.length} articles</Link>, oldest on the left, taller for a longer read.
              Barley is <Link href="/lab/" prefetch={false}>{works.labs.length} lab experiments</Link>.
              Oats are <Link href="/vectors/" prefetch={false}>{DRAWING_COUNT.toLocaleString('en-AU')} drawings</Link>, one stalk for every {DRAWINGS_PER_STALK}.
            </span>
            <span className={cx('only-phone')}>
              Each stalk of wheat is an article, taller for a longer read. The red one is the newest: <Link href={newest.h} prefetch={false}>{newest.t}</Link>.
            </span>
          </p>
          <p className={cx('t-label field-cap-b only-wide')}>
            Each one bends like a damped spring, so the tall ones answer the wind late.
            <Equation html={OSCILLATOR} />
          </p>
        </div>
      </>}
    </section>

    <section className={cx('section wrap')} aria-labelledby="projects-heading">
      <SectionHead id="projects-heading" title="Selected projects"><More href="/projects/">All {projects.length} projects</More></SectionHead>
      <ul className={cx('grid prints')}>
        {prints.map((project) => <li key={project.slug}>
          <PrintLink slug={project.slug} href={`/projects/${project.slug}/`}>
            <ProjectPrint slug={project.slug} large />
            <div>
              <h3 className={cx('t-lead')}>{project.title}</h3>
              <p className={cx('t-label')}>{project.homepage?.category ?? PRINT_KIND[project.slug]}</p>
              <p className={cx('t-body')}>{project.homepage?.description ?? project.description}</p>
            </div>
          </PrintLink>
        </li>)}
      </ul>
    </section>

    <section className={cx('section wrap')} aria-labelledby="latest-writing-heading">
      <SectionHead id="latest-writing-heading" title="Latest writing"><More href="/blog/">All {posts.length} articles</More></SectionHead>
      {entries.length > 0 && <Writing entries={entries} />}
    </section>

    <section className={cx('section wrap')} aria-labelledby="from-the-lab-heading">
      <SectionHead id="from-the-lab-heading" title="From the lab"><More href="/lab/">All {LAB_DEMO_EFFECTS.length} experiments</More></SectionHead>
      <ul className={cx('figures')}>
        {FIGURES.map((figure) => <li key={figure.slug}>
          <Link href={`/lab/${figure.slug}/`} prefetch={false}>
            <img className={cx('line-art')} src={`/ink/figures/${figure.slug}.svg`} width={400} height={400} alt="" loading="lazy" decoding="async" />
            <h3 className={cx('t-item')}>{figure.title}</h3>
            <p className={cx('t-label')}>{figure.subject}</p>
            <Equation html={figure.law} className={cx('law')} />
          </Link>
        </li>)}
      </ul>
    </section>

    <section className={cx('section horizon')} aria-labelledby="hiking-heading">
      <div className={cx('wrap horizon-sky')}>
        <h2 className={cx('t-page')} id="hiking-heading"><Link href="/hiking/" prefetch={false}>Hiking</Link></h2>
        <p className={cx('t-deck')}>Maps, photos and journals from long walks.</p>
      </div>
      <img
        className={`${cx('horizon-land')} ${skyline['cut-larapinta-red-ridge-dawn']}`}
        src="/hiking/reels/larapinta-red-ridge-dawn-1536.webp"
        srcSet="/hiking/reels/larapinta-red-ridge-dawn-768.webp 768w, /hiking/reels/larapinta-red-ridge-dawn-1536.webp 1536w"
        sizes="100vw" width={1536} height={1152} alt="Red desert ridgeline at dawn on the Larapinta Trail" loading="lazy" decoding="async"
      />
      <div className={cx('horizon-cap')}><p className={cx('t-label')}>Larapinta Trail, West MacDonnell Ranges, July 2025. Photograph, cut along its own skyline.</p></div>
    </section>

    <section className={cx('section wrap grid index')} aria-labelledby="elsewhere-heading">
      <Words />
      <div className={cx('index-list')}>
        <h2 className={cx('t-section')} id="elsewhere-heading">Elsewhere</h2>
        <ul className={cx('rows')}>
          {ELSEWHERE.map(([title, href, summary]) => <li key={href}>
            <Link href={href} prefetch={false}><span className={cx('t-item')}>{title}</span><span className={cx('t-body')}>{summary}</span></Link>
          </li>)}
        </ul>
      </div>
    </section>
    <Film name="sea" className={cx('section')}>Generated film, after a copperplate engraving.</Film>
  </InkPage>
}
