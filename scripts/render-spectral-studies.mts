import { mkdir, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { SpatialFallback } from '../components/lab/spatial/fallback'
import { lesson as shear } from '../lib/lab/spatial/lessons/kelvin-shear'
import { lesson as chain } from '../lib/lab/spatial/lessons/hatano-nelson'
import { TAU } from '../lib/lab/spatial/geometry'
import type { SpatialLesson, SpatialParams } from '../lib/lab/spatial/types'

async function render(lesson: SpatialLesson, poses: [string, SpatialParams, number][]) {
  const folders = ['content', 'public'].map(root => `${root}/blog/${lesson.blogSlug}`)
  await Promise.all(folders.map(dir => mkdir(dir, { recursive: true })))
  for (const [name, params, fraction] of poses) {
    const svg = renderToStaticMarkup(createElement(lesson.diagram!, { params, fraction }))
    await Promise.all(folders.map(dir => writeFile(`${dir}/${name}.svg`, svg + '\n')))
  }
  const frame = lesson.build(lesson.defaults, lesson.inspectionStart! * TAU)
  const plot = renderToStaticMarkup(createElement(SpatialFallback, { frame, title: lesson.title, view: 'perspective' }))
  const image = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 380" width="960" height="570"><rect width="640" height="380" fill="#101b29"/><g transform="translate(0 -40)">${plot.replace('<svg ', '<svg width="640" height="460" ')}</g></svg>`
  const webp = await sharp(Buffer.from(image)).webp({ quality: 90 }).toBuffer()
  await Promise.all(folders.map(dir => writeFile(`${dir}/hero.webp`, webp)))
}

await render(shear, [['swing', shear.defaults, 0.5], ['diffusion', { reynolds: 10, tilt: 3 }, 0.5]])
await render(chain, [['ring', { bias: 0.35, boundary: 0 }, chain.inspectionStart!], ['cut', chain.defaults, chain.inspectionStart!]])

// Three equal-scale windows onto lines of constant Fourier phase x + ky*y.
const windows = [3, 0, -3].map((ky, i) => {
  const ridges = Array.from({ length: 13 }, (_, j) => {
    const mid = (j - 6) * 2 * Math.PI
    return `<path d="M${mid - ky * Math.PI} ${-Math.PI} L${mid + ky * Math.PI} ${Math.PI}" stroke="#8be3d0" stroke-width=".17"/>`
  }).join('')
  const x = 9 + i * 105
  return `<svg x="${x}" y="33" width="94" height="47" viewBox="${-2 * Math.PI} ${-Math.PI} ${4 * Math.PI} ${2 * Math.PI}" overflow="hidden"><rect x="-7" y="-4" width="14" height="8" fill="#142330"/>${ridges}</svg><text x="${x + 47}" y="101" text-anchor="middle">St = ${i * 3}</text>`
}).join('')
const tiltFigure = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="111" viewBox="0 0 320 111" font-family="sans-serif" font-size="12" fill="#25332f"><title>Constant-phase ridges at three shear times, x right and y up</title><rect width="320" height="111" fill="#f5f0df"/><text x="9" y="21">Vorticity crests in the flow plane · x right, y up</text>${windows}</svg>`
for (const root of ['content', 'public']) await writeFile(`${root}/blog/${shear.blogSlug}/tilt.svg`, tiltFigure + '\n')
