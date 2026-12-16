import { geometryFor, parametersFor, STUDY_REGISTRY } from './model'
import { geometryMarkup, inksFor, appearanceFor, type Appearance } from './render'

export const effects = ['Single', 'Orbit', 'Echo', 'Mirror', 'Tiles'] as const
export const frames = ['Open', 'Disc', 'Hexagon', 'Card', 'Diamond'] as const
export type Composition = {
  baseValues?: Record<string, number>
  overlayValues?: Record<string, number>
  base: string
  overlay: string
  effect: (typeof effects)[number]
  frame: (typeof frames)[number]
  count: number
  rotation: number
  scale: number
  opacity: number
}
export const presets: Record<string, Composition> = {
  'Retinal print': {
    base: 'retinal-vessels',
    overlay: 'iris-fibres',
    effect: 'Single',
    frame: 'Disc',
    count: 6,
    rotation: 0,
    scale: 100,
    opacity: 37,
  },
  'Fern study': {
    base: 'fern-frond',
    overlay: 'diatom-valve',
    effect: 'Orbit',
    frame: 'Card',
    count: 10,
    rotation: 58,
    scale: 48,
    opacity: 100,
  },
  'Signal seal': {
    base: 'radial-board',
    overlay: 'circle-bloom',
    effect: 'Single',
    frame: 'Disc',
    count: 8,
    rotation: 12,
    scale: 55,
    opacity: 83,
  },
  'Silk weave': {
    base: 'wave-cloth',
    overlay: 'moire-lenses',
    effect: 'Mirror',
    frame: 'Card',
    count: 6,
    rotation: 35,
    scale: 96,
    opacity: 70,
  },
  'Folded light': {
    base: 'facet-cut',
    overlay: 'vector-flare',
    effect: 'Echo',
    frame: 'Hexagon',
    count: 6,
    rotation: 13,
    scale: 40,
    opacity: 100,
  },
  'Garden grid': {
    base: 'pinwheel-petals',
    overlay: '',
    effect: 'Tiles',
    frame: 'Card',
    count: 4,
    rotation: 18,
    scale: 58,
    opacity: 100,
  },
  'Orbital relay': {
    base: 'relay-card',
    overlay: 'iris-wheel',
    effect: 'Orbit',
    frame: 'Open',
    count: 9,
    rotation: 30,
    scale: 48,
    opacity: 100,
  },
}

function placements(c: Composition) {
  const { effect, count: n, rotation: a } = c
  const place = (x: number, y: number, k: number, angle: number, flip = 1) =>
    `translate(${x} ${y}) rotate(${angle}) scale(${k * flip} ${k}) translate(-160 -120)`
  const repeat = (count: number, fn: (i: number) => string) => Array.from({ length: count }, (_, i) => fn(i))
  switch (effect) {
    case 'Single':
      return [place(160, 120, 1, a)]
    case 'Mirror':
      return [place(96, 120, 0.64, a), place(224, 120, 0.64, -a, -1)]
    case 'Orbit':
      return repeat(n, (i) => {
        const t = (i * 360) / n,
          r = (t * Math.PI) / 180
        return place(160 + 72 * Math.cos(r), 120 + 72 * Math.sin(r), 0.27, t + a)
      })
    case 'Echo':
      return repeat(n, (i) => place(160, 120, 1 - (0.76 * i) / n, i * a))
    case 'Tiles':
      return repeat(n * n, (i) =>
        place(
          (320 * ((i % n) + 0.5)) / n,
          (240 * (Math.floor(i / n) + 0.5)) / n,
          1 / n,
          (i + Math.floor(i / n)) % 2 ? a : -a,
        ),
      )
    default:
      throw new Error('Unknown effect')
  }
}

// All markup comes from registered, validated geometry. Only numeric transforms vary per instance.
export function composeSvg(c: Composition, options: Partial<Appearance>) {
  const appearance = appearanceFor(options),
    { ink, accent } = inksFor(appearance)
  for (const [v, min, max] of [
    [c.count, 2, c.effect === 'Tiles' ? 6 : 12],
    [c.rotation, -180, 180],
    [c.scale, 10, 140],
    [c.opacity, 0, 100],
  ]) {
    if (!Number.isInteger(v) || v < min || v > max) throw new Error('Invalid composition control')
  }
  const layer = (id: string, highlight: boolean) => {
    const study = STUDY_REGISTRY.get(id)
    if (!study) throw new Error('Unknown study')
    const parameters = parametersFor(study, highlight ? c.overlayValues : c.baseValues)
    const marks = geometryFor(study, parameters)
    return {
      id,
      parameters,
      markup: geometryMarkup(
        marks,
        highlight ? { ...appearance, palette: 'custom', inkColor: accent, accentColor: accent } : appearance,
      ),
    }
  }
  const base = layer(c.base, false),
    top = c.overlay ? layer(c.overlay, true) : null
  const masks = {
    Open: '',
    Disc: '<circle cx="160" cy="120" r="105"/>',
    Hexagon: '<polygon points="43,120 101.5,19 218.5,19 277,120 218.5,221 101.5,221"/>',
    Card: '<rect x="21" y="17" width="278" height="206" rx="10"/>',
    Diamond: '<polygon points="160,12 304,120 160,228 16,120"/>',
  }
  if (!Object.hasOwn(masks, c.frame)) throw new Error('Unknown frame')
  const mask = masks[c.frame]
  const recipe = {
    version: 1,
    base: base.id,
    overlay: top?.id ?? '',
    effect: c.effect,
    frame: c.frame,
    count: c.count,
    rotation: c.rotation,
    scale: c.scale,
    opacity: c.opacity,
    baseValues: base.parameters,
    overlayValues: top?.parameters,
    appearance,
  }
  const copies = placements(c)
    .map((t) => `<use href="#motif" transform="${t}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><title>Vector composition</title><metadata>${JSON.stringify(recipe)}</metadata><defs><g id="motif">${base.markup}</g>${mask ? `<clipPath id="frame">${mask}</clipPath>` : ''}</defs><g${mask ? ' clip-path="url(#frame)"' : ''}><g id="base">${copies}</g>${top ? `<g id="overlay" opacity="${c.opacity / 100}" transform="translate(160 120) scale(${c.scale / 100}) translate(-160 -120)">${top.markup}</g>` : ''}</g><g fill="none" stroke="${ink}" stroke-width="1.2">${mask}</g></svg>`
}
