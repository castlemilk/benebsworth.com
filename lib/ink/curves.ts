import type { TopicKey } from '@/lib/topic-catalog'

/**
 * The line under the title on /blog/. One curve per topic, each the real law of something in that subject.
 *   x: [from, to]   y: [bottom, top] of the drawing   f(x): exact value   eq: how it is set   say: what it shows
 *   at: where the red dot rests   note, dir: what is said about that point and on which side   read(x, y): value under the pointer
 *   ends: the two ends of the axis   zero: where to rule the axis (default 0)
 */
export type Curve = {
  x: [number, number]; y: [number, number]; f: (x: number) => number
  eq: string; say: string; at: number; note: string; dir: string; ends: [string, string]
  read: (x: number, y: number) => string
  /** The law is a line of code, not an equation. */
  code?: boolean
}
export type Drawn = { h: Float32Array; zero: number; u: number; top: number }

const v = (s: string) => `<i>${s}</i>`, sub = (s: string) => `<sub>${s}</sub>`, sup = (s: string) => `<sup>${s}</sup>`, frac = (a: string, b: string) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`
const { exp, cos, sin, PI, abs, sqrt, log10, ceil, floor, pow } = Math
const f1 = (n: number) => n.toFixed(1), f2 = (n: number) => n.toFixed(2)

/** Φ(x), by series: good to 1e-12 over the range used. */
const Phi = (x: number) => { let s = x, t = x; for (let k = 1; k < 80; k++) { t *= (-x * x) / (2 * k); s += t / (2 * k + 1) } return 0.5 + s / sqrt(2 * PI) }
const square = (x: number, n: number) => { let s = 0; for (let k = 1; k <= n; k++) s += sin((2 * k - 1) * x) / (2 * k - 1); return (4 / PI) * s }
const pH = (V: number) => { const d = (0.1 * 25 - 0.1 * V) / (25 + V); return d >= 0 ? -log10(d / 2 + sqrt((d * d) / 4 + 1e-14)) : 14 + log10(-d / 2 + sqrt((d * d) / 4 + 1e-14)) }
const hpa = (c: number) => { const r = c / 50; return abs(r - 1) <= 0.1 ? 4 : Math.max(1, ceil(4 * r - 1e-9)) }
const Z = 0.1, W = sqrt(1 - Z * Z)                       // damping ratio, and ω_d / ω₀
const START = [1, 8, 14, 19.5]                            // hours at which the cluster is started in the example day
const T = 14.7653                                        // days from one spring tide to the next, 1 / (1/12.0000 − 1/12.4206) h

export const CURVES: Partial<Record<TopicKey, Curve>> = {
  software: { x: [0, 0.95], y: [0, 19], f: (r) => r / (1 - r), eq: `${v('L')} = ${frac(v('ρ'), `1 − ${v('ρ')}`)}`, say: 'Work inside a one-server queue, on average, against how busy the server is.', at: 0.8, note: '80% busy, four in the system', dir: 'ul', ends: ['idle', '95% busy'], read: (x, y) => `${(x * 100).toFixed(0)}% busy, ${f1(y)} in the system` },
  physics: { x: [-4, 4], y: [-1, 1], f: (x) => exp(-x * x / 2) * cos(6 * x), eq: `Re ${v('ψ')} = ${v('e')}${sup(`−${v('x')}²/2${v('σ')}²`)} cos ${v('kx')}`, say: 'A particle that is somewhere near the middle. Here kσ = 6.', at: 0, note: 'most likely here', dir: 'ur', ends: ['−4σ', '4σ'], read: (x, y) => `x = ${f2(x)}σ, Re ψ = ${f2(y)}` },
  ee: { x: [0, 8], y: [-1, 1], f: (t) => exp((-2 * PI * Z * t) / W) * cos(2 * PI * t), eq: `${v('V')} = ${v('V')}${sub('0')}${v('e')}${sup(`−${v('αt')}`)} cos ${v('ω')}${sub('d')}${v('t')}`, say: 'An RLC circuit ringing down, with a damping ratio of 0.1.', at: 1, note: '53% left after one swing', dir: 'ur', ends: ['t = 0', '8 swings'], read: (x, y) => `${f2(x)} swings, ${(y * 100).toFixed(0)}% of V₀` },
  maths: { x: [0, 4 * PI], y: [-1.18, 1.18], f: (x) => square(x, 9), eq: `${frac('4', v('π'))} ( sin ${v('x')} + ${frac(`sin 3${v('x')}`, '3')} + … + ${frac(`sin 17${v('x')}`, '17')} )`, say: 'A square wave built from its first nine sine waves.', at: PI / 18, note: 'more terms never remove this overshoot', dir: 'ur', ends: ['0', '4π'], read: (x, y) => `x = ${f2(x / PI)}π, sum = ${f2(y)}` },
  cosmology: { x: [0, 1], y: [-0.93, 0.93], f: (u) => { const X = 420 * (1 - u) + 1.35; return pow(X, -0.25) * cos(2 * pow(X, 0.625)) }, eq: `${v('h')} ∝ ${v('τ')}${sup('−1/4')} cos( ${v('φ')} − 2(${v('τ')}/5${v('t')}${sub('c')})${sup('5/8')} )`, say: 'Two black holes spiralling together, τ before they merge. Gravitational waves to leading order.', at: 1 - (PI ** 1.6 - 1.35) / 420, note: 'then they merge', dir: 'ul', ends: ['', 'merger'], read: (u) => `${((1 - u) * 100).toFixed(0)}% of the time left` },
  ai: { x: [0, 200], y: [0, 1], f: (t) => (pow(0.5, 2 * t) + pow(0.95, 2 * t) + pow(0.995, 2 * t)) / 3, eq: `${v('L')}${sub(v('t'))} = ½ Σ ${v('λ')}${sub(v('i'))}${v('c')}${sub(v('i'))}${sup('2')} (1 − ${v('ηλ')}${sub(v('i'))})${sup(`2${v('t')}`)}`, say: 'Loss under gradient descent in a valley with one steep side, one gentle and one nearly flat.', at: 100, note: 'the flattest side sets the pace', dir: 'ur', ends: ['step 0', 'step 200'], read: (x, y) => `step ${x.toFixed(0)}, ${(y * 100).toFixed(0)}% of the first loss` },
  kubernetes: { x: [1, 100], y: [0, 8], f: hpa, eq: `replicas = ⌈ 4 × ${frac('CPU', '50%')} ⌉`, say: 'The autoscaler’s answer for four pods and a 50% target. Within a tenth of the target it does nothing.', at: 55, note: 'nothing happens until 55%', dir: 'ul', ends: ['1% CPU', '100% CPU'], read: (x, y) => `${x.toFixed(0)}% CPU, ${y} ${y === 1 ? 'pod' : 'pods'}` },
  earth: { x: [0, T], y: [-1.46, 1.46], f: (d) => cos((2 * PI * d * 24) / 12.4206) + 0.46 * cos(2 * PI * d * 2), eq: `${v('h')} = cos ${v('ω')}${sub('Moon')}${v('t')} + 0.46 cos ${v('ω')}${sub('Sun')}${v('t')}`, say: 'The tide from one spring to the next: the Moon every 12.42 hours, the Sun every 12.', at: 0, note: 'spring tide, Moon and Sun together', dir: 'ur', ends: ['day 0', '14.8 days'], read: (x, y) => `day ${f1(x)}, height ${f2(y)}` },
  biology: { x: [0, 50], y: [0, 0.5], f: (n) => 0.5 / (1 + 0.5 * n), eq: `${v('q')}${sub(v('n'))} = ${frac(`${v('q')}${sub('0')}`, `1 + ${v('nq')}${sub('0')}`)}`, say: 'How common a recessive gene is after n generations, when nobody who has two copies passes it on.', at: 50, note: 'still here after 50 generations', dir: 'ul', ends: ['half of all copies', '50 generations'], read: (x, y) => `generation ${x.toFixed(0)}, ${(y * 100).toFixed(1)}%` },
  chemistry: { x: [0, 50], y: [0, 14], f: pH, eq: `[H${sup('+')}] = ${frac('Δ', '2')} + √<span class="rad">Δ²/4 + ${v('K')}${sub('w')}</span>`, say: 'pH while 0.1 M sodium hydroxide drips into 25 mL of 0.1 M hydrochloric acid.', at: 25, note: 'two drops take it from 4 to 10', dir: 'ul', ends: ['0 mL', '50 mL'], read: (x, y) => `${f1(x)} mL, pH ${f1(y)}` },
  algorithms: { x: [-4, 2], y: [-0.17, 2], f: (x) => x * Phi(x), eq: `GELU(${v('x')}) = ${v('x')} Φ(${v('x')})`, say: 'The switch between the layers of a transformer. Φ is the normal distribution.', at: -0.7518, note: 'dips below zero first', dir: 'ul', ends: ['−4', '2'], read: (x, y) => `x = ${f2(x)}, output ${f2(y)}` },
  hiking: { x: [-0.6, 0.6], y: [0, 6], f: (s) => 6 * exp(-3.5 * abs(s + 0.05)), eq: `${v('W')} = 6${v('e')}${sup(`−3.5|${v('S')} + 0.05|`)}`, say: 'Tobler’s hiking function: walking speed in km/h against the slope of the path.', at: -0.05, note: 'fastest slightly downhill, 6 km/h', dir: 'ur', ends: ['60% down', '60% up'], read: (x, y) => `${(abs(x) * 100).toFixed(0)}% ${x < 0 ? 'down' : 'up'}, ${f1(y)} km/h` },
  istio: { x: [1, 200], y: [0, 1], f: (n) => 1 - pow(0.99, n), eq: `${v('P')} = 1 − (1 − ${v('p')})${sup(v('n'))}`, say: 'The chance that at least one of n calls is slow, when each is slow one time in a hundred.', at: 69, note: '69 calls and the odds are even', dir: 'ul', ends: ['1 call', '200 calls'], read: (x, y) => `${x.toFixed(0)} calls, ${(y * 100).toFixed(0)}%` },
  gcp: { x: [0, 24], y: [0, 3.6], f: (h) => { const from = START.filter((s) => s <= h).pop(); return from !== undefined && floor(h / 6) === floor(from / 6) && h < 24 ? 3 : 0 }, eq: `0 */6 * * *`, code: true, say: 'Nodes in a three-node cluster over an example day. A schedule sets the count to zero every six hours.', at: 15.5, note: 'up only when I start it', dir: 'ur', ends: ['midnight', 'midnight'], read: (x, y) => `${floor(x)}:${String(floor((x % 1) * 60)).padStart(2, '0')}, ${y} nodes` },
  tekton: { x: [1, 32], y: [0, 5], f: (n) => 1 / (0.2 + 0.8 / n), eq: `${v('S')} = ${frac('1', `(1 − ${v('p')}) + ${v('p')}/${v('n')}`)}`, say: 'How much faster a pipeline gets on n workers when 80% of it can run side by side.', at: 32, note: 'never reaches 5×', dir: 'dl', ends: ['1 worker', '32 workers'], read: (x, y) => `${x.toFixed(0)} workers, ${f1(y)}×` },
  minikube: { x: [0, 1], y: [0, 2], f: () => 1, eq: `${v('N')} = 1`, say: 'Nodes in a cluster on your own laptop, over time.', at: 0.5, note: 'just the one', dir: 'ur', ends: ['', ''], read: () => '1 node' },
  react: { x: [0, 12], y: [0, 12], f: (n) => Math.min(12, floor(n)), eq: `${v('c')}${sub(`${v('n')}+1`)} = ${v('c')}${sub(v('n'))} + 1`, say: 'A counter held in state. One click, one render, one more.', at: 6, note: 'click', dir: 'ul', ends: ['no clicks', '12 clicks'], read: (x) => `click ${floor(x)}` },
  general: { x: [0, 5], y: [0, 1], f: (t) => exp(-t), eq: `${v('R')} = ${v('e')}${sup(`−${v('t')}/${v('S')}`)}`, say: 'The forgetting curve at its simplest: what you still remember after a time t.', at: 1, note: '37% left', dir: 'ur', ends: ['now', '5S'], read: (x, y) => `${f1(x)}S, ${(y * 100).toFixed(0)}% left` },
}

/** All topics: the archive itself, articles published against time. */
export function archive(dates: readonly string[]): Curve {
  const t = dates.map((d) => +new Date(d)).sort((a, b) => a - b), a = Date.UTC(2026, 2, 1), z = t[t.length - 1]
  const n = (x: number) => { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m + 1; else hi = m } return lo }
  const month = (x: number) => new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(x)
  return { x: [a, z], y: [0, t.length], f: n, eq: `${v('N')}(${v('t')}) = articles published by ${v('t')}`, say: `Everything I’ve published here since March 2026. ${n(a)} came before, back to 2019.`, at: z, note: `${t.length} so far`, dir: 'ul', ends: ['March 2026', month(z)], read: (x, y) => `${month(x)}, ${y} ${y === 1 ? 'article' : 'articles'}` }
}

export const WIDE = 1296, TALL = 220
/** Heights at 1297 even steps, in drawing units from the top, with the axis and the resting point. */
export function sample(c: Curve): Drawn {
  const Y = (q: number) => TALL - ((q - c.y[0]) / (c.y[1] - c.y[0])) * TALL, X = (i: number) => c.x[0] + (i / WIDE) * (c.x[1] - c.x[0])
  const h = new Float32Array(WIDE + 1); for (let i = 0; i <= WIDE; i++) h[i] = Y(c.f(X(i)))
  const u = (c.at - c.x[0]) / (c.x[1] - c.x[0])
  return { h, zero: Y(0), u, top: Y(c.f(c.at)) }
}
/** Straight runs are left out: the drawn line is the same, the path is much shorter. */
export function path(h: Float32Array, tol = 0.12) {
  let d = `M0 ${h[0].toFixed(1)}`, a = 0
  for (let i = 1; i < h.length; i++) {
    const j = i + 1; let ok = j < h.length && j - a < 200
    if (ok) for (let k = a + 1; k < j; k += Math.max(1, (j - a) >> 4)) if (Math.abs(h[a] + ((h[j] - h[a]) * (k - a)) / (j - a) - h[k]) > tol) { ok = false; break }
    if (!ok) { d += `L${i} ${h[i].toFixed(1)}`; a = i }
  }
  return d
}
