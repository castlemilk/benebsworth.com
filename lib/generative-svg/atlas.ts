import type { Study } from './definition'
import { STUDIES } from './model'
import { renderStudySvg, type Appearance } from './render'

export const instruments = STUDIES.filter((s) => s.tags.includes('instrument-series'))
export const series = {
  'Life sciences': STUDIES.filter((s) => s.category === 'Biology' || s.category === 'Anatomy'),
  Biology: STUDIES.filter((s) => s.category === 'Biology'),
  Anatomy: STUDIES.filter((s) => s.category === 'Anatomy'),
  Instruments: instruments,
  'Design collection': STUDIES.filter((s) =>
    [
      'circuit-boards',
      'curve-studies',
      'spatial-structures',
      'optical-patterns',
      'symbol-forms',
      'print-cards',
    ].includes(s.tags[0]),
  ),
  Circuits: STUDIES.filter((s) => s.tags.includes('circuits')),
  Mathematics: STUDIES.filter(
    (s) =>
      s.tags.includes('curve-studies') || s.tags.includes('polar-curves') || s.tags.includes('parametric-curves'),
  ),
  Structures: STUDIES.filter((s) => s.tags.includes('spatial-structures') || s.tags.includes('wireframe')),
  Patterns: STUDIES.filter((s) => s.tags.includes('optical-patterns') || s.tags.includes('pattern')),
  Symbols: STUDIES.filter((s) => s.tags.includes('glyph')),
  Cards: STUDIES.filter((s) => s.tags.includes('print-cards')),
}
export function atlasInk(theme: Appearance['theme']): Partial<Appearance> {
  return { theme, palette: 'folio', weight: 2.2, guideOpacity: 0.75 }
}
export function specimenInk(study: Study, ink: Partial<Appearance>): Partial<Appearance> {
  if (study.category !== 'Biology' || ink.palette !== 'folio') return ink
  const dark = ink.theme === 'dark'
  const [inkColor, accentColor] = study.tags.includes('botanical')
    ? dark
      ? ['#d1e5bd', '#97cf92']
      : ['#183d32', '#427246']
    : study.tags.includes('marine') || study.id === 'diatom-valve' || study.id === 'double-helix'
      ? dark
        ? ['#cadfeb', '#77ced0']
        : ['#153e56', '#247979']
      : dark
        ? ['#f4daca', '#f19d89']
        : ['#51332e', '#b04e38']
  return { ...ink, palette: 'custom', inkColor, accentColor, weight: 1.8 }
}
export const nightInk: Partial<Appearance> = {
  theme: 'dark',
  palette: 'monochrome',
  weight: 1.8,
  guideOpacity: 0.8,
}

// Cross a large part of the range per step without skipping any attainable value.
function stride(count: number) {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  let n = Math.max(1, Math.round(count * 0.382))
  while (gcd(count, n) !== 1) n++
  return n
}

// A contact sheet is a deterministic sequence. Edition zero is the authored set.
export function edition(
  number: number,
  root?: Study,
  ink: Partial<Appearance> = nightInk,
  collection: readonly Study[] = instruments,
) {
  if (!Number.isSafeInteger(number) || number < 0 || number > 9999) throw new Error('Invalid edition')
  const studies = root
    ? [
        root,
        ...neighbours(root)
          .slice(0, 15)
          .map((edge) => edge.study),
      ]
    : collection
  return studies.map((study) => {
    const values = Object.fromEntries(
      study.parameters.map((p) => {
        const count = 1 + Math.round((p.max - p.min) / p.step)
        const offset = Math.round((p.initial - p.min) / p.step)
        const index = (offset + number * stride(count)) % count
        return [p.key, Number((p.min + index * p.step).toFixed(10))]
      }),
    )
    return { study, values, svg: renderStudySvg(study, values, specimenInk(study, ink)) }
  })
}

// Nested SVG viewports retain titles and recipes, and can be ungrouped independently.
export function sheetSvg(items: ReturnType<typeof edition>) {
  const height = 240 * Math.ceil(items.length / 4)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="${height}" viewBox="0 0 1280 ${height}"><title>Vector atlas</title>${items.map(({ study, svg }, i) => `<g id="${study.id}" transform="translate(${(i % 4) * 320} ${Math.floor(i / 4) * 240})">${svg}</g>`).join('')}</svg>`
}

const frequency = new Map<string, number>()
for (const study of STUDIES) for (const tag of study.tags) frequency.set(tag, (frequency.get(tag) ?? 0) + 1)

// Prefer specific shared concepts over ubiquitous series tags. Every edge has a readable reason.
export function neighbours(root: Study) {
  return STUDIES.filter((s) => s.id !== root.id)
    .map((study) => {
      const shared = study.tags
        .filter((t) => root.tags.includes(t))
        .sort((a, b) => frequency.get(a)! - frequency.get(b)!)
      const subject = root.category === study.category
      const method = root.provenance === study.provenance
      const score =
        shared.reduce((sum, t) => sum + Math.log(STUDIES.length / frequency.get(t)!), 0) +
        (subject ? 1 : 0) +
        (method ? 0.25 : 0)
      const reason = shared[0] ?? (subject ? study.category : study.provenance)
      return { study, score, reason: reason.replaceAll('-', ' ') }
    })
    .filter((edge) => edge.score > 0)
    .sort((a, b) => b.score - a.score)
}
