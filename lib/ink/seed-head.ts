/**
 * One rule, 900 times: seed n sits at r = c√n, θ = n × angle.
 * Shared by the still drawings (a bitmap from scripts/gen-ink.mts, the phone's inline SVG) and the living one.
 *
 * The head is turned so that the last red seed (`pin`) never moves. Changing the angle then winds
 * the inside while the outline stands still, at about 15 px/s instead of 40.
 */
export interface SeedSpec {
  /** How many seeds. */
  N: number
  /** The seed that stays put. */
  pin: number
  /** Where it sits, in degrees. */
  at: number
  /** Every arm-th seed is red. */
  arm: number
}

export const GOLDEN = 180 * (3 - Math.sqrt(5)) // 137.50776…°
/** Fractions of a turn on either side of the golden angle: 137.455° and 137.647°. */
export const LINES = [[21, 55], [13, 34]] as const
export const RAD = Math.PI / 180
export const DESK: SeedSpec = { N: 900, pin: 884, at: -52, arm: 34 }
export const PHONE: SeedSpec = { N: 260, pin: 238, at: -52, arm: 34 }

export type Pair = readonly [number, number]
type Curve = readonly [Pair, Pair, Pair]

/** Seed n of a head of radius R: distance, direction in degrees, size. */
export function seed(n: number, angle: number, R: number, { N, pin, at }: SeedSpec) {
  const q = Math.sqrt(n / N)
  return { r: R * q, a: at + (n - pin) * angle, s: (R / Math.sqrt(N)) * (0.84 + 0.5 * q) }
}

// The seed, lying along x with its point outwards. Unit length is `s` above.
const W = 0.62
export const SHAPE: readonly [Pair, Pair, Pair, Pair, Pair, Pair] = [[1, 0], [0.36, W * 1.16], [-0.58, W], [-0.84, 0], [-0.58, -W], [0.36, -W * 1.16]] // two cubics
export const STRIPES: readonly Curve[] = [[[0.72, 0.02], [0, W * 0.56], [-0.6, 0.03]], [[0.56, -0.05], [0, -W * 0.2], [-0.5, -0.05]]] // two quadratics

const short = (v: number) => (Math.round(v * 10) / 10).toString().replace(/^(-?)0\./, '$1.')
const join = (values: readonly number[]) => values.map(short).map((v, i) => (i && v[0] !== '-' ? ' ' : '') + v).join('')

/** Path data for a whole head: relative commands, one decimal place. The large head has two stripes to a seed. */
export function seedPaths(angle: number, R: number, spec: SeedSpec) {
  const stripes = STRIPES.slice(0, spec.N > 500 ? 2 : 1)
  const out = { ink: '', red: '', vein: '' }
  for (let n = spec.N; n >= 1; n--) {
    const { r, a, s } = seed(n, angle, R, spec)
    const c = Math.cos(a * RAD)
    const z = Math.sin(a * RAD)
    const at = ([x, y]: Pair): Pair => [r * c + (x * c - y * z) * s, r * z + (x * z + y * c) * s]
    const run = (from: Pair, points: readonly Pair[]) => {
      const o = at(from)
      return points.flatMap((p) => {
        const q = at(p)
        return [q[0] - o[0], q[1] - o[1]]
      })
    }
    const [tip, c1, c2, end, d1, d2] = SHAPE
    out[n % spec.arm ? 'ink' : 'red'] += `M${join(at(tip))}c${join(run(tip, [c1, c2, end]))}c${join(run(end, [d1, d2, tip]))}`
    if (n > 20) for (const [p, q, g] of stripes) out.vein += `M${join(at(p))}q${join(run(p, [q, g]))}`
  }
  return out
}

/** What the drawing says about itself at a given angle. */
export function seedReading(angle: number, count: number) {
  const line = LINES.find(([a, b]) => Math.abs(angle - (a / b) * 360) < 0.0015)
  if (line) return `${line[0]}/${line[1]} of a turn. The seeds fall into ${line[1]} straight lines.`
  const off = Math.abs(angle - GOLDEN)
  return off < 0.0015 ? `${count} seeds. At the golden angle no two line up.` : `${off.toFixed(3)}° from the golden angle.`
}
