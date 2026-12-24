/**
 * The field on the landing page: one stalk per page on the site. The build (static SVG, see
 * field-svg.ts) and the browser (live drawing) share this file, so both draw the same field.
 * Field space is 1600 x 380 units with the ground at y = 380, scaled with the viewport.
 */
export type Work = { t: string; h: string; m?: number }
export type Works = { posts: Work[]; labs: Work[]; drawings: Work[] }
export type Stroke = { d: string; w: number; fill?: 1 }
type Random = () => number
type Point = (x: number, y: number) => number[]
export type Species = 'wheat' | 'barley' | 'oats'
export type Leaf = { at: number; v: number; flip: number; s: number; tilt: number }
export type Plant = {
  x: number; h: number; lean: number; s: number; v: number; flip: number; leaf: Leaf | null; jit: number
  it: Work; newest?: boolean
}
export type Row = { key: keyof Works; species: Species; y: number; h: number[]; scale: number[]; stem: number; tone: number }

export const FW = 1600, FH = 380

export function mulberry(seed: number): Random {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const f = (n: number) => (Math.abs(n) < 0.05 ? '0' : (Math.round(n * 10) / 10).toString())
const rot = (x: number, y: number, a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]

/** shapes: [{d, fill:1|0, w}] painted in order, origin at the ear base, up is -y */
// every ear nods a little: points are carried sideways by c * (height above base)^2 / L
const nod = (c: number, L: number): Point => (x, y) => [x + (c * y * y) / L, y]
function blade(P: Point, bx: number, by: number, l: number, w: number, a: number, side: number) {
  const Q = (x: number, y: number) => { const [u, v] = rot(x, -y, a); const [X, Y] = P(bx + u, by + v); return f(X) + ' ' + f(Y) }
  const o = side * w * 0.55
  return {
    Q,
    body: `M${Q(0, 0)}C${Q(-w + o * 0.3, l * 0.2)} ${Q(-w * 0.9 + o, l * 0.68)} ${Q(o * 0.8, l)}C${Q(w * 0.98 + o, l * 0.66)} ${Q(w + o * 0.3, l * 0.2)} ${Q(0, 0)}Z`,
  }
}
export function wheat(rnd: Random, L = 76): Stroke[] {
  const out: Stroke[] = [], n = 19, P = nod((rnd() - 0.32) * 0.2, L)
  const at = (x: number, y: number) => P(x, y).map(f).join(' ')
  out.push({ d: `M0 0Q${at(0, -L * 0.5)} ${at(0, -L * 0.9)}`, w: 0.8 })
  const items: { t: number; side: number; y: number; l: number; w: number; a: number }[] = []
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), side = k % 2 ? 1 : -1
    const sz = 0.72 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12))
    items.push({ t, side, y: -t * L * 0.82, l: 16 * sz * (0.93 + rnd() * 0.14), w: 2.75 * sz, a: side * (0.4 - 0.26 * t) + (rnd() - 0.5) * 0.09 })
  }
  for (const g of items) {
    const [tx, ty] = rot(0, -g.l, g.a), al = (9 + 19 * g.t) * (0.7 + rnd() * 0.5), a2 = g.a * 0.7 + (rnd() - 0.5) * 0.06
    const x0 = g.side * 1.1 + tx, y0 = g.y + ty
    out.push({ d: `M${at(x0, y0)}L${at(x0 + Math.sin(a2) * al, y0 - Math.cos(a2) * al)}`, w: 0.36 })
  }
  out.push({ d: blade(P, 0, -L * 0.84, 13, 2.3, (rnd() - 0.5) * 0.08, 0).body, fill: 1, w: 0.62 })
  for (let i = items.length - 1; i >= 0; i--) {
    const g = items[i], b = blade(P, g.side * 1.1, g.y, g.l, g.w, g.a, g.side), Q = b.Q, s = g.side
    out.push({ d: b.body, fill: 1, w: 0.62 })
    let fine = `M${Q(s * g.l * 0.02, g.l * 0.14)}Q${Q(s * g.l * 0.17, g.l * 0.52)} ${Q(s * g.l * 0.09, g.l * 0.9)}`
    // light falls from the left: the right-hand grains carry the burin's shading
    if (s > 0) for (let h = 0; h < 4; h++) { const v = 0.2 + h * 0.155; fine += `M${Q(g.w * 0.5, g.l * v)}L${Q(g.w * (1.12 - h * 0.07), g.l * (v + 0.1))}` }
    out.push({ d: fine, w: 0.34 })
  }
  return out
}
export function barley(rnd: Random, L = 60): Stroke[] {
  const out: Stroke[] = [], n = 22, P = nod((rnd() - 0.25) * 0.3, L)
  const at = (x: number, y: number) => P(x, y).map(f).join(' ')
  out.push({ d: `M0 0Q${at(0, -L * 0.5)} ${at(0, -L * 0.9)}`, w: 0.6 })
  const items: { t: number; side: number; y: number; l: number; w: number; a: number }[] = []
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), side = k % 2 ? 1 : -1
    const sz = 0.66 + 0.44 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.14))
    items.push({ t, side, y: -t * L * 0.88, l: 10.5 * sz, w: 1.7 * sz, a: side * (0.28 - 0.15 * t) })
  }
  let awn = ''
  items.forEach((g, i) => {
    if (i % 4 > 1) return
    const [tx, ty] = rot(0, -g.l, g.a), al = Math.max(16, L * 1.5 + rnd() * 10 + g.y - g.l)
    const sp = g.side * (0.06 + 0.2 * (1 - g.t)), x0 = g.side * 1.5 + tx, y0 = g.y + ty
    awn += `M${at(x0, y0)}Q${at(x0 + Math.sin(sp) * al * 0.6, y0 - al * 0.5)} ${at(x0 + Math.sin(sp * 0.75) * al, y0 - Math.cos(sp) * al)}`
  })
  out.push({ d: awn, w: 0.34 })
  for (let i = items.length - 1; i >= 0; i--) {
    const g = items[i], b = blade(P, g.side * 1.5, g.y, g.l, g.w, g.a, g.side), Q = b.Q
    out.push({ d: b.body, fill: 1, w: 0.55 })
    if (g.side > 0) out.push({ d: `M${Q(g.w * 0.7, g.l * 0.18)}Q${Q(g.w * 1.1, g.l * 0.5)} ${Q(g.w * 0.75, g.l * 0.85)}`, w: 0.34 })
  }
  return out
}
export function oats(rnd: Random, L = 88): Stroke[] {
  const out: Stroke[] = [], P = nod((rnd() - 0.3) * 0.22, L)
  const at = (x: number, y: number) => P(x, y).map(f).join(' ')
  out.push({ d: `M0 0Q${at(0, -L * 0.5)} ${at(1.5, -L)}`, w: 0.55 })
  const nodes = 6, drops: number[][] = []
  let br = ''
  for (let i = 0; i < nodes; i++) {
    const t = i / (nodes - 1), y = -L * (0.06 + 0.8 * t), span = (1 - t * 0.74) * 25
    for (const side of [-1, 1]) for (let j = 0; j < (t < 0.5 ? 2 : 1); j++) {
      const sx = side * span * (0.58 + 0.44 * j) * (0.82 + rnd() * 0.36), up = 10 + rnd() * 9 - j * 5
      br += `M${at(0, y)}Q${at(sx * 0.55, y - up * 1.8)} ${at(sx, y - up * 0.5)}`
      drops.push([...P(sx, y - up * 0.5), side])
    }
  }
  out.push({ d: br, w: 0.36 })
  drops.push([...P(1.5, -L), 1])
  const id: Point = (x, y) => [x, y]
  for (const [x, y, side] of drops) {
    const a = Math.PI - side * 0.18 + (rnd() - 0.5) * 0.3
    out.push({ d: blade(id, x, y, 11.5, 1.7, a + 0.19, 1).body, fill: 1, w: 0.5 })
    out.push({ d: blade(id, x, y, 11.5, 1.7, a - 0.19, -1).body, fill: 1, w: 0.5 })
  }
  return out
}
export function leaf(rnd: Random, len = 74): Stroke[] {
  const x1 = len * (0.2 + rnd() * 0.14), y1 = -len * (0.66 + rnd() * 0.16)
  const x2 = len * (0.62 + rnd() * 0.24), y2 = -len * (0.36 + rnd() * 0.34)
  const N = 16, up: number[][] = [], dn: number[][] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t
    const x = 2 * u * t * x1 + t * t * x2, y = 2 * u * t * y1 + t * t * y2
    const dx = 2 * u * x1 + 2 * t * (x2 - x1), dy = 2 * u * y1 + 2 * t * (y2 - y1), m = Math.hypot(dx, dy) || 1
    const w = 2.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.9)
    up.push([x - (dy / m) * w, y + (dx / m) * w]); dn.push([x + (dy / m) * w, y - (dx / m) * w])
  }
  const pts = up.concat(dn.reverse())
  return [
    { d: 'M' + pts.map((p) => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z', fill: 1, w: 0.5 },
    { d: `M0 0Q${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)}`, w: 0.32 },
  ]
}

export const SPECIES: Record<Species, { draw: (rnd: Random) => Stroke[]; seeds: number[]; leaves: number; cell: number[] }> = {
  wheat: { draw: wheat, seeds: [3, 11, 23, 42, 57, 64], leaves: 0.42, cell: [52, 118, 26, 116] },
  barley: { draw: barley, seeds: [5, 17, 29, 41], leaves: 0.26, cell: [76, 170, 34, 168] },
  oats: { draw: oats, seeds: [7, 19, 31, 43], leaves: 0.2, cell: [92, 132, 44, 124] },
}
export const LEAVES = { seeds: [90, 91, 92], cell: [92, 76, 8, 70] }

/** Rows, back to front. y is the ground line, h the stem length below the ear, tone the ink strength. */
export const ROWS: Row[] = [
  { key: 'drawings', species: 'oats', y: 372, h: [206, 262], scale: [0.84, 1.06], stem: 0.65, tone: 0.42 },
  { key: 'labs', species: 'barley', y: 376, h: [142, 200], scale: [0.84, 1.08], stem: 0.75, tone: 0.55 },
  { key: 'posts', species: 'wheat', y: 380, h: [84, 196], scale: [0.94, 1.1], stem: 1.05, tone: 1 },
]
/** The newest article stands on the right-hand text margin (72 px in at 1440). */
export const NEWEST_X = 1508

/**
 * works = { posts: [{t,h,m}] newest first, labs: [{t,h}], drawings: [{t,h}] }
 * Deterministic: the static drawing, the live one and the phone one agree to a tenth of a unit.
 */
export function layout(works: Works, seed = 7): (Row & { plants: Plant[] })[] {
  const rnd = mulberry(seed)
  return ROWS.map((row) => {
    const items = row.key === 'posts' ? [...works.posts].reverse() : works[row.key], n = items.length
    const sp = SPECIES[row.species], x0 = 6, x1 = row.key === 'posts' ? NEWEST_X - 22 : FW - 6
    const plants = items.map((it, i) => {
      const x = x0 + ((i + 0.5 + (rnd() - 0.5) * 0.62) / n) * (x1 - x0)
      // wheat height is the reading time (1 to 23 minutes, square root); the other rows only vary
      const h = row.key === 'posts'
        ? row.h[0] + (row.h[1] - row.h[0]) * Math.sqrt(Math.min(1, ((it.m ?? 1) - 1) / 22))
        : row.h[0] + (row.h[1] - row.h[0]) * (0.5 + 0.3 * Math.sin(i * 0.23 + 1) + (rnd() - 0.5) * 0.4)
      const p: Plant = {
        x, h, lean: 0.075 + (rnd() - 0.5) * 0.17,
        s: row.scale[0] + rnd() * (row.scale[1] - row.scale[0]),
        v: Math.floor(rnd() * sp.seeds.length), flip: rnd() < 0.5 ? -1 : 1,
        leaf: rnd() < sp.leaves ? { at: 0.42 + rnd() * 0.34, v: Math.floor(rnd() * 3), flip: rnd() < 0.5 ? -1 : 1, s: 0.7 + rnd() * 0.45, tilt: (rnd() - 0.5) * 0.4 } : null,
        jit: (rnd() - 0.5) * 0.7, it,
      }
      if (row.key === 'posts' && i === n - 1) Object.assign(p, { x: NEWEST_X, lean: 0.05, flip: 1, s: 1.08, leaf: null, newest: true })
      return p
    })
    return { ...row, plants }
  })
}

/* ── Mechanics ──────────────────────────────────────────────────────────────
   Each stem is a cantilever loaded at the tip: slope along it is T·g(s), g = 2s − s².
   Position is the integral of (sin, cos) of the slope, taken to third order, so the
   stem keeps its length to better than 0.2 % for T up to 0.6 rad. */
export function bend(s: number, T: number): [number, number, number] {
  const s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s, s6 = s5 * s, s7 = s6 * s
  const G1 = s2 - s3 / 3, G2 = (4 * s3) / 3 - s4 + s5 / 5, G3 = 2 * s4 - 2.4 * s5 + s6 - s7 / 7
  return [T * G1 - (T * T * T * G3) / 6, s - (T * T * G2) / 2, T * (2 * s - s2)]
}

/** Four gusts: wavelength (units), speed (units per second), amplitude (radians), phase. */
export const GUSTS = [
  { len: 1180, c: 88, a: 0.085, ph: 0.4 },
  { len: 640, c: 76, a: 0.052, ph: 2.1 },
  { len: 390, c: 70, a: 0.022, ph: 4.4 },
  { len: 2100, c: 98, a: 0.05, ph: 5.2 },
].map((g) => ({ ...g, k: (2 * Math.PI) / g.len, w: (2 * Math.PI * g.c) / g.len }))
export const ZETA = 0.28
/** Natural frequency falls with height^(3/2): a light stem carrying a heavy ear. */
export const omega0 = (h: number) => 2 * Math.PI * 0.3 * Math.pow(100 / h, 1.5)

/** Exact steady-state answer of θ'' + 2ζω₀θ' + ω₀²θ = ω₀²u(x − ct) to the four gusts. */
export function sway(p: Plant, t: number) {
  const w0 = omega0(p.h)
  let q = 0
  for (const g of GUSTS) {
    const r = g.w / w0, re = 1 - r * r, im = 2 * ZETA * r
    q += (g.a / Math.hypot(re, im)) * Math.cos(g.k * p.x - g.w * t + g.ph + p.jit - Math.atan2(im, re))
  }
  return q * Math.pow(p.h / 150, 0.6)
}

export function stemPath(p: Pick<Plant, 'x' | 'h' | 'lean'>, base: number, T = p.lean) {
  const [ex, ey, ang] = bend(1, T), X = p.x + ex * p.h, Y = base - ey * p.h, a = p.h * 0.36
  return `M${f(p.x)} ${f(base)}C${f(p.x)} ${f(base - a)} ${f(X - Math.sin(ang) * a * 0.92)} ${f(Y + Math.cos(ang) * a * 0.92)} ${f(X)} ${f(Y)}`
}
