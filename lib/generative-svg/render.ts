import { geometryFor, parametersFor, type FillTone, type Geometry, type Mark, type StrokeTier, type Study } from './model'
import { FILL_TONES, validatePathMark } from './path'

const TONE_OPACITY: Record<FillTone, number> = { mist: 0.07, wash: 0.13, shade: 0.35, deep: 0.62 }
const STROKE_SCALE: Record<StrokeTier, number> = { fine: 0.4, hairline: 0.22 }

export interface Appearance {
  palette: 'folio' | 'monochrome' | 'custom'
  theme: 'light' | 'dark'
  weight: number
  guides: boolean
  inkColor: string
  accentColor: string
  linecap: 'round' | 'butt'
  guideOpacity: number
  emphasis: number
}
export const DEFAULT_APPEARANCE: Appearance = { palette: 'folio', theme: 'light', weight: 2.4, guides: true, inkColor: '#28343b', accentColor: '#b32624', linecap: 'round', guideOpacity: 1, emphasis: 1.65 }
export const APPEARANCE_PRESETS = [
  { id: 'folio', label: 'Folio', values: {} },
  { id: 'engraving', label: 'Engraving', values: { weight: 1.8, linecap: 'round', guideOpacity: 0.55, emphasis: 1.55 } },
  { id: 'technical', label: 'Technical', values: { weight: 1.5, linecap: 'butt', guideOpacity: 0.7, emphasis: 1.5 } },
  { id: 'bold', label: 'Bold', values: { weight: 3.2, guideOpacity: 0.5, emphasis: 1.8 } },
] as const
export function appearanceFor(values: Partial<Appearance> = {}): Appearance {
  for (const key of Object.keys(values)) if (!(Object.hasOwn(DEFAULT_APPEARANCE, key))) throw new Error('Unknown appearance setting')
  const value = { ...DEFAULT_APPEARANCE, ...values }
  if (!['folio', 'monochrome', 'custom'].includes(value.palette) || !['light', 'dark'].includes(value.theme) || typeof value.guides !== 'boolean' || !['round', 'butt'].includes(value.linecap) || !/^#[0-9a-f]{6}$/i.test(value.inkColor) || !/^#[0-9a-f]{6}$/i.test(value.accentColor)) throw new Error('Invalid appearance')
  for (const [number, min, max] of [[value.weight, 1.5, 4], [value.guideOpacity, 0.2, 1], [value.emphasis, 1.25, 2]]) if (!Number.isFinite(number) || number < min || number > max) throw new Error('Invalid appearance')
  return { ...value, inkColor: value.inkColor.toLowerCase(), accentColor: value.accentColor.toLowerCase() }
}
export function presetAppearance(id: string, theme: Appearance['theme']): Appearance {
  const preset = APPEARANCE_PRESETS.find(p => p.id === id)
  if (!preset) throw new Error('Unknown appearance preset')
  return appearanceFor({ ...DEFAULT_APPEARANCE, ...preset.values, theme })
}
export function activePreset(appearance: Appearance): string {
  return APPEARANCE_PRESETS.find(p => JSON.stringify(presetAppearance(p.id, appearance.theme)) === JSON.stringify(appearance))?.id ?? 'custom'
}
export function inksFor(appearance: Appearance) {
  const ink = appearance.palette === 'custom' ? appearance.inkColor : appearance.theme === 'dark' ? '#f4f1e8' : '#28343b'
  return { ink, accent: appearance.palette === 'custom' ? appearance.accentColor : appearance.palette === 'monochrome' ? ink : appearance.theme === 'dark' ? '#ffaaa5' : '#b32624', guide: appearance.theme === 'dark' ? '#9ba8ae' : '#707b80' }
}
export function contrastRatio(a: string, b: string): number {
  const luminance = (color: string) => {
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  }
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
export function lowContrastInks(appearance: Appearance): string[] {
  const inks = inksFor(appearance), surface = appearance.theme === 'dark' ? '#11171b' : '#f4f1e8'
  return (['ink', 'accent'] as const).filter(role => contrastRatio(inks[role], surface) < 4.5)
}
const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)
const number = (n: number) => String(Math.round(n * 10000) / 10000)

export function validateMarkStyle(mark: Mark): void {
  if (mark.kind === 'path') { validatePathMark(mark); return }
  if (mark.role !== 'ink' && mark.role !== 'accent' && mark.role !== 'guide') throw new Error('Invalid mark role')
  if (mark.kind === 'circle') {
    const paint = mark.paint ?? 'stroke'
    if (paint !== 'stroke' && paint !== 'fill') throw new Error('Invalid circle paint')
    if (paint === 'fill') {
      if (mark.stroke !== undefined || mark.emphasis !== undefined || mark.dash !== undefined) throw new Error('Invalid circle paint')
      if (mark.tone !== undefined && !(FILL_TONES as readonly string[]).includes(mark.tone)) throw new Error('Invalid fill tone')
      return
    }
    if (mark.tone !== undefined) throw new Error('Invalid circle paint')
  }
  if (mark.stroke !== undefined && mark.stroke !== 'fine' && mark.stroke !== 'hairline') throw new Error('Invalid stroke tier')
  if (mark.dash !== undefined && mark.dash !== 'dashed' && mark.dash !== 'dotted') throw new Error('Invalid dash style')
  if (mark.emphasis !== undefined && typeof mark.emphasis !== 'boolean') throw new Error('Invalid emphasis')
}

function serializeGeometryMarkup(geometry: Geometry, appearance: Appearance, skipValidation: boolean): string {
  const inks = inksFor(appearance)
  const marks = geometry.marks
  if (!skipValidation) {
    for (let i = 0; i < marks.length; i++) validateMarkStyle(marks[i])
  }
  const guideOpacityStr = number(appearance.guideOpacity)
  const linecap = appearance.linecap
  const baseWeight = appearance.weight
  const emphasisScale = appearance.emphasis
  const showGuides = appearance.guides
  const chunks: string[] = []

  for (let i = 0; i < marks.length; i++) {
    const mark = marks[i]
    if (!showGuides && mark.role === 'guide') continue
    const color = inks[mark.role]
    const tier = mark.stroke ? STROKE_SCALE[mark.stroke] : 1
    const weight = baseWeight * tier * (mark.role === 'guide' ? 0.6 : mark.emphasis ? emphasisScale : 1)
    const dashAttr = mark.dash
      ? ` stroke-dasharray="${mark.dash === 'dashed' ? `${number(weight * 4)} ${number(weight * 3)}` : `${number(weight * 1.1)} ${number(weight * 2.4)}`}"`
      : ''
    const attributes = `fill="none" stroke="${color}" stroke-width="${number(weight)}" stroke-linecap="${linecap}" stroke-linejoin="round"${dashAttr}${mark.role === 'guide' ? ` stroke-opacity="${guideOpacityStr}"` : ''}`

    if (mark.kind === 'path') {
      const cmds = mark.commands
      let d = ''
      for (let j = 0; j < cmds.length; j++) {
        const command = cmds[j]
        if (j > 0) d += ' '
        if (command.op === 'M' || command.op === 'L') {
          d += `${command.op}${number(command.to[0])},${number(command.to[1])}`
        } else if (command.op === 'C') {
          d += `C${number(command.control1[0])},${number(command.control1[1])} ${number(command.control2[0])},${number(command.control2[1])} ${number(command.to[0])},${number(command.to[1])}`
        } else {
          d += 'Z'
        }
      }
      if (mark.paint === 'stroke') {
        chunks.push(`<path d="${d}" ${attributes}/>`)
      } else {
        const tone = mark.tone ? TONE_OPACITY[mark.tone] : 1
        const opacity = tone * (mark.role === 'guide' ? appearance.guideOpacity : 1)
        chunks.push(`<path d="${d}" fill="${color}" fill-rule="evenodd" stroke="none"${mark.role === 'guide' || tone < 1 ? ` fill-opacity="${number(opacity)}"` : ''}/>`)
      }
      continue
    }
    if (mark.kind === 'circle') {
      if (mark.paint === 'fill') {
        const tone = mark.tone ? TONE_OPACITY[mark.tone] : 1
        const opacity = tone * (mark.role === 'guide' ? appearance.guideOpacity : 1)
        chunks.push(`<circle cx="${number(mark.center[0])}" cy="${number(mark.center[1])}" r="${number(mark.radius)}" fill="${color}" stroke="none"${mark.role === 'guide' || tone < 1 ? ` fill-opacity="${number(opacity)}"` : ''}/>`)
      } else {
        chunks.push(`<circle cx="${number(mark.center[0])}" cy="${number(mark.center[1])}" r="${number(mark.radius)}" ${attributes}/>`)
      }
      continue
    }
    if (mark.kind === 'text') {
      chunks.push(`<text x="${number(mark.at[0])}" y="${number(mark.at[1] + 5)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="14" font-weight="${mark.emphasis ? 700 : 400}" fill="${color}">${escape(mark.text)}</text>`)
      continue
    }
    const pts = mark.points
    let ptsStr = ''
    for (let j = 0; j < pts.length; j++) {
      if (j > 0) ptsStr += ' '
      ptsStr += `${number(pts[j][0])},${number(pts[j][1])}`
    }
    chunks.push(`<${mark.closed ? 'polygon' : 'polyline'} points="${ptsStr}" ${attributes}/>`)
  }
  return chunks.join('')
}

export function geometryMarkup(geometry: Geometry, options: Partial<Appearance> = {}): string {
  return serializeGeometryMarkup(geometry, appearanceFor(options), false)
}

/** Self-contained, transparent SVG with concrete colors and no scripts or external resources. */
export function renderStudySvg(study: Study, values: Readonly<Record<string, number>> = {}, options: Partial<Appearance> = {}): string {
  const parameters = parametersFor(study, values), appearance = appearanceFor(options)
  const description = `${study.description} ${study.basis} Parameters: ${JSON.stringify(parameters)}. Provenance: ${study.provenance}.`
  const recipe = { version: 1, study: study.id, parameters, appearance }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240" role="img" aria-label="${escape(study.title)}"><title>${escape(study.title)}</title><desc>${escape(description)}</desc><metadata>${escape(JSON.stringify(recipe))}</metadata>${serializeGeometryMarkup(geometryFor(study, parameters), appearance, true)}</svg>`
}
