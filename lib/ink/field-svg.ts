/**
 * The field as a finished picture: the desktop file for each theme (the first paint, no script needed)
 * and a simpler drawing for phones.
 */
import { FW, FH, layout, SPECIES, LEAVES, leaf, mulberry, bend, stemPath, wheat, barley, oats, type Leaf, type Plant, type Stroke, type Works } from './field'

type Ink = { bg: string; ink: string; red: string }
type Ear = Pick<Plant, 'x' | 'h' | 'lean' | 's' | 'flip'>

const hex = (c: string) => c.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16))
const mix = (a: string, b: string, t: number) => '#' + hex(a).map((v, i) => Math.round(v * t + hex(b)[i] * (1 - t)).toString(16).padStart(2, '0')).join('')
export const THEMES: Record<'light' | 'dark', Ink> = { light: { bg: '#f4f1e9', ink: '#17212a', red: '#b32624' }, dark: { bg: '#111312', ink: '#f2f0e8', red: '#ff8f86' } }
const n1 = (n: number) => (Math.round(n * 10) / 10).toString(), n2 = (n: number) => (Math.round(n * 100) / 100).toString()
const deg = (a: number) => n1((a * 180) / Math.PI)
const shapes = (sh: Stroke[], k = 1) => sh.map((q) => `<path d="${q.d}" stroke-width="${n2(q.w * k)}"${q.fill ? '' : ' fill="none"'}/>`).join('')
const placeEar = (id: string, p: Ear, y: number) => {
  const [ex, ey, a] = bend(1, p.lean)
  return `<use href="#${id}" transform="translate(${n1(p.x + ex * p.h)} ${n1(y - ey * p.h)})rotate(${deg(a)})scale(${n2(p.s * p.flip)} ${n2(p.s)})"/>`
}
const placeLeaf = (id: string, p: Ear & { leaf: Leaf }, y: number) => {
  const [x, yy, a] = bend(p.leaf.at, p.lean)
  return `<use href="#${id}" transform="translate(${n1(p.x + x * p.h)} ${n1(y - yy * p.h)})rotate(${deg(a + p.leaf.tilt * p.leaf.flip)})scale(${n2(p.leaf.s * p.leaf.flip)} ${n2(p.leaf.s)})"/>`
}
export function fieldFile(works: Works, c: Ink) {
  let defs = LEAVES.seeds.map((s, i) => `<g id="l${i}">${shapes(leaf(mulberry(s)))}</g>`).join('')
  for (const [k, sp] of Object.entries(SPECIES)) defs += sp.seeds.map((s, i) => `<g id="${k[0]}${i}">${shapes(sp.draw(mulberry(s)))}</g>`).join('')
  defs += `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${FH}" x2="0" y2="190"><stop offset=".12" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bg}" stop-opacity="0"/></linearGradient>`
  let body = ''
  for (const row of layout(works)) {
    const k = row.species[0], last = row.plants.find((p) => p.newest), rest = row.plants.filter((p) => !p.newest)
    body += `<g stroke="${mix(c.ink, c.bg, row.tone)}" fill="${c.bg}"><path fill="none" stroke-width="${row.stem}" d="${rest.map((p) => stemPath(p, row.y)).join('')}"/>`
      + rest.filter((p): p is Plant & { leaf: Leaf } => !!p.leaf).map((p) => placeLeaf('l' + p.leaf.v, p, row.y)).join('') + rest.map((p) => placeEar(k + p.v, p, row.y)).join('') + '</g>'
    if (last) body += `<g stroke="${c.red}" fill="${c.bg}"><path fill="none" stroke-width="1.4" d="${stemPath(last, row.y)}"/>${placeEar(k + last.v, last, row.y)}</g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FW} ${FH}" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}<path fill="url(#g)" d="M0 190H${FW}V${FH}H0z"/></svg>`
}
/**
 * Phones: 680 x 300 units across the screen, so 1 unit is about 0.57 px. Bigger ears, fewer strokes, heavier lines.
 * Printed to a bitmap by scripts/gen-ink.mts: a phone's graphics chip takes many times longer to stroke it than to show a picture of it.
 */
export function fieldForPhones(works: Works, c: Ink) {
  const W = 680, H = 300, rnd = mulberry(12)
  const strip = (sh: Stroke[], keep: (q: Stroke) => boolean) => sh.filter(keep)
  const eW = [3, 23, 57].map((s) => strip(wheat(mulberry(s), 74), (q) => !!q.fill || q.w > 0.35))
  const eB = [5, 29].map((s) => barley(mulberry(s), 60)), eO = [7, 31].map((s) => oats(mulberry(s), 86))
  const merge = (sh: Stroke[], k: number) => {
    // one path for the fine lines behind, then the bodies in order
    const lines = sh.filter((q) => !q.fill && q.w < 0.5), bodies = sh.filter((q) => q.fill)
    return `<path fill="none" stroke-width="${n2(0.5 * k)}" d="${lines.filter((_, i) => i < 40).map((q) => q.d).join('')}"/>` + bodies.map((q) => `<path d="${q.d}"/>`).join('')
  }
  const defs = `<linearGradient id="pf" gradientUnits="userSpaceOnUse" x1="0" y1="178" x2="0" y2="${H - 4}"><stop stop-color="${c.bg}" stop-opacity="0"/><stop offset="1" stop-color="${c.bg}"/></linearGradient>` + eW.map((s, i) => `<g id="pw${i}" stroke-width=".95">${merge(s, 1)}</g>`).join('') + eB.map((s, i) => `<g id="pb${i}" stroke-width=".8">${merge(s, 0.9)}</g>`).join('') + eO.map((s, i) => `<g id="po${i}" stroke-width=".8">${merge(s, 1)}</g>`).join('')
  const posts = works.posts.slice(0, 44).reverse()
  const row = (n: number, x0: number, x1: number, y: number, h: (i: number) => number, sc: number, ids: string[]) => Array.from({ length: n }, (_, i) => ({ x: x0 + ((i + 0.5 + (rnd() - 0.5) * 0.6) / n) * (x1 - x0), h: h(i), lean: 0.07 + (rnd() - 0.5) * 0.17, s: sc * (0.92 + rnd() * 0.16), flip: rnd() < 0.5 ? -1 : 1, id: ids[Math.floor(rnd() * ids.length)], y }))
  const back = row(20, 0, W, 294, () => 158 + rnd() * 46, 0.98, ['po0', 'po1'])
  const mid = row(30, 0, W, 297, () => 104 + rnd() * 48, 0.98, ['pb0', 'pb1'])
  const count = posts.length
  const front = row(count, 4, W - 62, 300, (i) => 52 + 96 * Math.sqrt(Math.min(1, ((posts[i].m ?? 1) - 1) / 22)), 1.02, ['pw0', 'pw1', 'pw2'])
  Object.assign(front[count - 1], { x: W - 44, lean: 0.05, id: 'pw0', flip: 1, h: 92, s: 1.1 })
  const g = (stroke: string, sw: number, ps: typeof front) => `<g stroke="${stroke}"><path fill="none" stroke-width="${sw}" d="${ps.map((p) => stemPath(p, p.y)).join('')}"/>${ps.map((p) => placeEar(p.id, p, p.y)).join('')}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="${c.bg}" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${g(mix(c.ink, c.bg, 0.44), 0.9, back)}${g(mix(c.ink, c.bg, 0.6), 1, mid)}${g(c.ink, 1.35, front.slice(0, -1))}${g(c.red, 1.7, front.slice(-1))}<path fill="url(#pf)" d="M0 178H${W}V${H + 6}H0z"/></svg>`
}
