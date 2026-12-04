import { readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CurveDiagram, curveDiagramStills } from '../components/lab/spatial/curve-diagram'
import { SPATIAL_CATALOG } from '../lib/lab/spatial/catalog'

for (const [slug, pose] of Object.entries(curveDiagramStills)) {
  const { blogSlug } = SPATIAL_CATALOG.find(lesson => lesson.slug === slug)!
  const svg = renderToStaticMarkup(createElement(CurveDiagram, { slug, ...pose })) + '\n'
  for (const root of ['content', 'public']) {
    const file = `${root}/blog/${blogSlug}/measurement.svg`
    if (process.argv.includes('--check')) {
      if (await readFile(file, 'utf8') !== svg) throw new Error(`Outdated diagram: ${file}`)
    } else await writeFile(file, svg)
  }
}
