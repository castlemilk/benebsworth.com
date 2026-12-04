// Render the static essay figures of the graduate spatial studies from their lessons.
//
//   node --import tsx scripts/render-graduate-studies.mts [slug ...]            write stills
//   node --import tsx scripts/render-graduate-studies.mts --check [slug ...]    verify both copies
//   node --import tsx scripts/render-graduate-studies.mts --preview <dir> slug  PNGs for inspection
//   node --import tsx scripts/render-graduate-studies.mts --hero [slug ...]     model-drawn hero if none
//
// Each lesson module exports `stills`. A plate still is the linked diagram as SVG; a scene still is
// the projected 3D frame as WebP. Files are written identically to content/ and public/.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { SpatialFallback } from '../components/lab/spatial/fallback'
import { GRADUATE_STUDIES, type SpatialStill } from '../lib/lab/spatial/graduate-studies'
import { TAU } from '../lib/lab/spatial/geometry'
import type { CameraView, SpatialLesson, SpatialParams } from '../lib/lab/spatial/types'

const args = process.argv.slice(2)
const check = args.includes('--check')
const hero = args.includes('--hero')
const previewAt = args.indexOf('--preview')
const preview = previewAt >= 0 ? args[previewAt + 1] : undefined
const wanted = args.filter((arg, i) => !arg.startsWith('--') && (previewAt < 0 || i !== previewAt + 1))
const slugs = wanted.length ? wanted : GRADUATE_STUDIES.map(study => study.slug)

function sceneSvg(lesson: SpatialLesson, params: SpatialParams, fraction: number, view: CameraView) {
  const frame = lesson.build(params, fraction * TAU)
  const plot = renderToStaticMarkup(createElement(SpatialFallback, { frame, title: lesson.title, view }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 460" width="1280" height="920"><defs><radialGradient id="stage" cx="50%" cy="40%" r="72%"><stop offset="0" stop-color="#15233b"/><stop offset="1" stop-color="#080d18"/></radialGradient></defs><rect width="640" height="460" fill="url(#stage)"/>${plot.replace('<svg ', '<svg width="640" height="460" ')}</svg>`
}

async function emit(file: string, data: string | Buffer, failures: string[]) {
  if (!check) return writeFile(file, data)
  const current = existsSync(file) ? await readFile(file) : undefined
  if (!current || !current.equals(Buffer.from(data))) failures.push(file)
}

const failures: string[] = []
for (const slug of slugs) {
  const study = GRADUATE_STUDIES.find(item => item.slug === slug)
  if (!study) throw new Error(`Unknown graduate study: ${slug}`)
  const mod = await import(`../lib/lab/spatial/lessons/${slug}.ts`) as { lesson: SpatialLesson; stills?: SpatialStill[] }
  const { lesson, stills = [] } = mod
  if (lesson.blogSlug !== study.blogSlug) throw new Error(`${slug}: lesson.blogSlug must be ${study.blogSlug}`)
  const folders = ['content', 'public'].map(root => `${root}/blog/${lesson.blogSlug}`)
  if (!check) await Promise.all(folders.map(dir => mkdir(dir, { recursive: true })))
  if (preview) await mkdir(preview, { recursive: true })

  for (const still of stills) {
    const params = { ...lesson.defaults, ...still.params }
    if (still.kind === 'plate') {
      if (!lesson.diagram) throw new Error(`${slug}: plate still ${still.name} needs lesson.diagram`)
      const svg = renderToStaticMarkup(createElement(lesson.diagram, { params, fraction: still.fraction })) + '\n'
      for (const dir of folders) await emit(`${dir}/${still.name}.svg`, svg, failures)
      if (preview) await sharp(Buffer.from(svg), { density: 216 }).png().toFile(`${preview}/${slug}-${still.name}.png`)
    } else {
      const svg = sceneSvg(lesson, params, still.fraction, still.view ?? 'perspective')
      const webp = await sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer()
      for (const dir of folders) await emit(`${dir}/${still.name}.webp`, webp, failures)
      if (preview) await sharp(Buffer.from(svg)).png().toFile(`${preview}/${slug}-${still.name}.png`)
    }
  }

  if (preview) {
    // The entry frame from all three cameras, so an author can inspect what a reader first sees.
    const fraction = lesson.inspectionStart ?? 0
    for (const view of ['perspective', 'front', 'top'] as const) {
      await sharp(Buffer.from(sceneSvg(lesson, lesson.defaults, fraction, view))).png().toFile(`${preview}/${slug}-entry-${view}.png`)
    }
    if (lesson.diagram) {
      const svg = renderToStaticMarkup(createElement(lesson.diagram, { params: lesson.defaults, fraction }))
      await sharp(Buffer.from(svg), { density: 216 }).png().toFile(`${preview}/${slug}-entry-plate.png`)
    }
  }

  if (hero && !check && folders.every(dir => !existsSync(`${dir}/hero.webp`))) {
    const svg = sceneSvg(lesson, lesson.defaults, lesson.inspectionStart ?? 0, lesson.initialView ?? 'perspective')
    const webp = await sharp(Buffer.from(svg)).resize(1536, 1024, { fit: 'cover' }).webp({ quality: 82 }).toBuffer()
    await Promise.all(folders.map(dir => writeFile(`${dir}/hero.webp`, webp)))
  }
  console.log(`${check ? 'checked' : 'rendered'} ${slug}: ${stills.length} still${stills.length === 1 ? '' : 's'}`)
}

if (failures.length) {
  console.error(`Stale or missing stills:\n${failures.map(file => `  ${file}`).join('\n')}\nRun: node --import tsx scripts/render-graduate-studies.mts`)
  process.exit(1)
}
