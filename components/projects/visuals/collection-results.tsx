import { statSync } from 'node:fs'
import { join } from 'node:path'
import { getAllProjects, getPublishedPosts } from '@/lib/content'
import { CATEGORIES, LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { getAllVectors } from '@/lib/vectors/registry'
import { Bars, ProjectExplorer } from './project-explorer'
import styles from './collection-results.module.css'

export function BrandResults() {
  const vectors = getAllVectors()
  function example(id: string, label: string, alt: string) {
    const item = vectors.find(vector => vector.id === id)
    if (!item) throw new Error(`Missing BrandBrain illustration: ${id}`)
    const png = statSync(join(process.cwd(), 'public', item.pngPath)).size
    const svg = statSync(join(process.cwd(), 'public', item.svgPath)).size
    return {
      label,
      title: item.name,
      graphic: (
        <div className={styles.pair}>
          <img src={item.pngPath} alt={alt} width={192} height={192} loading="lazy" />
          <Bars rows={[['PNG', png / 1000, item.pngPath], ['SVG', svg / 1000, item.svgPath]]} unit=" kB" digits={3} />
        </div>
      ),
      value: `${Math.round((1 - png / svg) * 100)}%`,
      caption: 'smaller as a PNG',
      explanation: 'BrandBrain separates each illustration from a contact sheet and traces its curves into SVG paths. These are the original file sizes before HTTP compression.',
      source: ['Explore the vector pipeline', '/vectors/originals/#pipeline-heading'] as const,
    }
  }

  return (
    <ProjectExplorer id="brand-outputs" title="One illustration, two formats" context="BrandBrain Flow Engine · File sizes"
      views={[
        example('prism-dispersion', 'Prism', 'A triangular prism splitting a beam of light into a spectrum.'),
        example('binary-search-tree', 'Binary tree', 'A branching tree with a path highlighted in blue.'),
        example('black-hole-geodesic', 'Black hole', 'Blue and violet lines curving around a black hole.'),
      ]}
    />
  )
}

export function SiteResults() {
  const posts = getPublishedPosts()
  const count = (min: number, max: number) => posts.filter(p => p.readingTime >= min && p.readingTime <= max).length
  const short = count(1, 5)
  const medium = count(6, 10)
  const categories = CATEGORIES.map(({ label, key }) => ({
    label, key, count: LAB_DEMO_EFFECTS.filter(effect => effect.category === key).length,
  })).sort((a, b) => b.count - a.count)
  const [first, second] = categories
  const projects = getAllProjects()
  const totals = new Map<string, number>()
  for (const project of projects) {
    for (const name of new Set(project.technologies.map(technology => technology.text))) {
      totals.set(name, (totals.get(name) ?? 0) + 1)
    }
  }
  const popular = [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).slice(0, 5)
  const [technology, projectCount] = popular[0]

  return (
    <ProjectExplorer id="site-collections" title="Inside the collections" context="Calculated at build time"
      views={[
        {
          label: 'Writing',
          title: 'Published posts by reading time',
          graphic: <Bars rows={[
            ['1–5 minutes', short], ['6–10 minutes', medium],
            ['11–15 minutes', count(11, 15)], ['16 minutes or more', count(16, Infinity)],
          ]} highlight={1} />,
          value: `${Math.round((short + medium) / posts.length * 100)}%`,
          caption: 'of posts take ten minutes or less to read',
          explanation: 'The estimate allows 230 words per minute for prose and skips code blocks and equations.',
          source: ['Browse the writing', '/blog/'],
        },
        {
          label: 'Lab',
          title: 'The five largest collections of interactive demos',
          graphic: <Bars rows={categories.slice(0, 5).map(({ label, count, key }) => [label, count, `/lab/#cat-${key}`])} />,
          value: `${Math.round((first.count + second.count) / LAB_DEMO_EFFECTS.length * 100)}%`,
          caption: 'of demos come from two subjects',
          explanation: `${first.label} and ${second.label} account for ${first.count + second.count} experiments. Each demo belongs to one subject, even when its tags span several.`,
          source: ['Explore the Lab', '/lab/'],
        },
        {
          label: 'Projects',
          title: 'Projects using each technology',
          graphic: <Bars rows={popular.map(([name, total]) => [name, total, `/projects/?technology=${encodeURIComponent(name)}`])} />,
          value: `${projectCount} of ${projects.length}`,
          caption: `projects use ${technology}`,
          explanation: 'A project can use several technologies. Follow a bar label to see the projects that share that part of the stack.',
          source: ['Browse all projects', '/projects/'],
        },
      ]}
    />
  )
}
