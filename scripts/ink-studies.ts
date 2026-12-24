/**
 * The vector library's thumbnails as small files: public/ink/studies/<theme>/<id>.svg.
 * Same drawing code as the workbench, without the metadata, one decimal place, and neighbouring
 * strokes in the same pen joined into one path. That is a third of the size, and nothing to
 * compute in the browser. Redrawn only when lib/generative-svg changes.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { STUDIES } from '../lib/generative-svg/model'
import { renderStudySvg } from '../lib/generative-svg/render'

const round = (value: string) => String(Math.round(Number(value) * 10) / 10).replace(/^(-?)0\./, '$1.')
const numbers = (text: string) => (text.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(round)
const join = (values: string[]) => values.map((v, i) => (i && !v.startsWith('-') && !(v.startsWith('.') && values[i - 1].includes('.')) ? ' ' : '') + v).join('')

type Pen = { pen: string; d: string } | { pen: string; tag: string; text?: string }

export function slim(svg: string): string {
  const body = svg.replace(/^[\s\S]*?<\/metadata>/, '').replace(/<\/svg>$/, '')
  const marks: Pen[] = []
  for (const [, tag, raw, text] of body.matchAll(/<(\w+) ([^>]*?)\/?>(?:([^<]*)<\/\1>)?/g)) {
    const a = Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))
    let d = ''
    if (tag === 'polyline' || tag === 'polygon') {
      const p = numbers(a.points)
      d = `M${join(p.slice(0, 2))}${p.length > 2 ? `L${join(p.slice(2))}` : ''}${tag === 'polygon' ? 'Z' : ''}`
      delete a.points
    } else if (tag === 'path') {
      d = a.d.replace(/([MLC])([^MLCZ]*)/g, (_, command: string, values: string) => command + join(numbers(values))).replace(/ ([MLCZ])/g, '$1')
      delete a.d
    } else if (tag === 'circle' && a.fill === 'none') {
      const [x, y, r] = [a.cx, a.cy, a.r].map(Number)
      const s = (n: number) => round(String(n))
      d = `M${join([s(x - r), s(y)])}a${join([s(r), s(r)])} 0 1 0 ${s(2 * r)} 0a${join([s(r), s(r)])} 0 1 0 ${s(-2 * r)} 0`
      delete a.cx
      delete a.cy
      delete a.r
    }
    delete a['stroke-linejoin']
    if (a.stroke === 'none') delete a.stroke
    if (a['stroke-width']) a['stroke-width'] = String(Number(Number(a['stroke-width']).toFixed(2)))
    if (a['stroke-opacity'] === '1') delete a['stroke-opacity']
    if (a.fill === 'none') delete a.fill
    if (a['stroke-linecap'] === 'round') delete a['stroke-linecap']
    const pen = Object.entries(a).map(([key, value]) => `${key}="${value}"`).join(' ')
    const last = marks[marks.length - 1]
    // Fills keep to themselves: joined, they would cut holes in one another.
    if (d && last && 'd' in last && last.pen === pen && !a.fill) last.d += d
    else marks.push(d ? { pen, d } : { pen, tag, text })
  }
  const drawn = marks.map((mark) => ('d' in mark ? `<path d="${mark.d}" ${mark.pen}/>` : `<${mark.tag} ${mark.pen}${mark.text ? `>${mark.text}</${mark.tag}>` : '/>'}`)).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240"><g stroke-linejoin="round" stroke-linecap="round" fill="none">${drawn}</g></svg>`
}

export function writeStudies(out: string) {
  const rules = path.join(process.cwd(), 'lib/generative-svg')
  const hash = createHash('sha256').update(slim.toString())
  for (const file of fs.readdirSync(rules, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort()) {
    hash.update(file).update(fs.readFileSync(path.join(rules, file)))
  }
  const stamp = path.join(out, 'made-from')
  const key = hash.digest('hex')
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === key) return `${STUDIES.length} studies (unchanged)`
  fs.rmSync(out, { recursive: true, force: true })
  let bytes = 0
  for (const theme of ['light', 'dark'] as const) {
    fs.mkdirSync(path.join(out, theme), { recursive: true })
    for (const study of STUDIES) {
      const svg = slim(renderStudySvg(study, {}, { theme }))
      bytes += svg.length
      fs.writeFileSync(path.join(out, theme, `${study.id}.svg`), svg)
    }
  }
  fs.writeFileSync(stamp, key)
  return `${STUDIES.length} studies in two themes (${Math.round(bytes / 1024 / 1024)} MB)`
}
