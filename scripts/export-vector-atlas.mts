/** Run with node --import tsx scripts/export-vector-atlas.mts <new directory>. */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { composeSvg, presets } from '../lib/generative-svg/composition'
import { spatialIds, homeView, spatialSvg } from '../lib/generative-svg/spatial'
import {
  edition,
  neighbours,
  nightInk,
  sheetSvg,
  series,
  atlasInk,
  specimenInk,
} from '../lib/generative-svg/atlas'
import { STUDIES } from '../lib/generative-svg/model'
import { renderStudySvg } from '../lib/generative-svg/render'

const folder = process.argv[2]
if (!folder) throw new Error('Supply a new output directory')
await mkdir(folder)
const write = (name: string, data: string) => writeFile(join(folder, name), data, { flag: 'wx' })
for (const theme of ['light', 'dark'] as const) {
  await mkdir(join(folder, theme))
  await mkdir(join(folder, theme, 'compositions'))
  await mkdir(join(folder, theme, 'sheets'))
  await mkdir(join(folder, theme, 'biology'))
  await mkdir(join(folder, theme, '3d'))
  for (const id of spatialIds) {
    for (const [pose, view] of Object.entries({
      default: homeView,
      side: { ...homeView, yaw: 90, pitch: 0 },
      oblique: { ...homeView, yaw: -38, pitch: 41, roll: 15 },
    })) {
      await write(theme + '/3d/' + id + '-' + pose + '.svg', spatialSvg(id, view, theme))
    }
  }
  for (const study of series.Biology) {
    await write(
      theme + '/biology/' + study.id + '.svg',
      renderStudySvg(study, {}, specimenInk(study, atlasInk(theme))),
    )
  }
  for (const [name, preset] of Object.entries(presets)) {
    await write(theme + '/compositions/' + name + '.svg', composeSvg(preset, atlasInk(theme)))
  }
  for (const [name, collection] of Object.entries(series)) {
    await write(theme + '/sheets/' + name + '.svg', sheetSvg(edition(0, undefined, atlasInk(theme), collection)))
  }
  for (const study of STUDIES) {
    await write(theme + '/' + study.id + '.svg', renderStudySvg(study, {}, { ...nightInk, theme }))
  }
}
const manifest = STUDIES.map((study) => ({
  id: study.id,
  title: study.title,
  subject: study.category,
  spatial: spatialIds.some((id) => id === study.id),
  tags: study.tags,
  aliases: study.aliases,
  parameters: study.parameters,
  related: neighbours(study)
    .slice(0, 6)
    .map((edge) => ({ id: edge.study.id, reason: edge.reason })),
}))
await write('index.json', JSON.stringify(manifest, null, 2))
for (let n = 0; n < 4; n++) {
  const items = edition(n)
  await write('sheet-' + (n + 1) + '.svg', sheetSvg(items))
  if (n) {
    const sub = 'variation-' + (n + 1)
    await mkdir(join(folder, sub))
    for (const item of items) await write(sub + '/' + item.study.id + '.svg', item.svg)
  }
}
await write(
  'README.txt',
  [
    'VECTOR ATLAS',
    '',
    'light/    Dark ink on transparent canvas for light backgrounds.',
    'dark/     Light ink on transparent canvas for dark backgrounds.',
    'Each theme also includes compositions/ and sheets/ in the two-colour palette.',
    'biology/    Individual illustrations in the natural colour palette.',
    '3d/         Three orthographic projections per model, with the camera settings in each SVG.',
    'The life sciences plates are schematic illustrations. The SVGs are static projections.',
    'sheet-1.svg to sheet-4.svg    Four grouped instrument sheets in light ink.',
    'variation-2/ to variation-4/  Individual drawings from those variations.',
    'The individual drawings for sheet 1 are in dark/.',
    '',
    'Each drawing embeds its title, model notes and reproducible parameter recipe.',
    'index.json lists the models, their controls and nearest related studies.',
  ].join('\n'),
)
console.log('Exported', STUDIES.length, 'studies to', folder)
