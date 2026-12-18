import { MomentumRavineDiagram } from '../../../../components/lab/spatial/diagrams/momentum-ravine'
import type { SpatialStill } from '../graduate-studies'
import {
  ENTRY_FRACTION,
  ITERATIONS,
  START,
  TAU,
  formatFactor,
  formatKappa,
  formatSteps,
  loss,
  momentumRavineState,
  type MethodState,
  type Vec2,
} from '../models/momentum-ravine'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const VIOLET = '#b392ff'
const CYAN = '#4ee2d4'
const WHITE = '#eef6ff'
const GREY = '#8a95ad'

/**
 * Scene orientation (right-handed, y up).
 * - World +x runs along the valley: the shallow coordinate x of the model, drawn from x = −1.15 on
 *   the left to x = +0.75 on the right. World +z, towards the default camera, is the steep coordinate
 *   y of the model, from −0.6 to +0.6. Both use the same scale, so level curves keep their true
 *   √κ : 1 shape.
 * - World +y is the loss, linear, from the minimum at y = FLOOR up to the loss at the box corner.
 * - The staff gauge past the right end of the valley reads log₁₀ of loss ÷ starting loss.
 */
export const X_MIN = -1.15
export const X_MAX = 0.75
export const Y_HALF = 0.6
export const SCALE = 5.4 / (X_MAX - X_MIN)
export const FLOOR = -0.9
export const HEIGHT = 1.8
const X_MID = (X_MIN + X_MAX) / 2

/** Staff gauge: decades of loss ÷ starting loss, from +1.5 at the top to −8.5 at the floor. */
export const GAUGE_X = 2.84
export const GAUGE_TOP_DECADE = 1.5
export const GAUGE_BOTTOM_DECADE = -8.5
const GAUGE_TOP = 1.0
const GAUGE_Z = { gd: -0.4, hb: 0.4 } as const

const SUBSTEPS = 8
const LEVEL_HALF_WIDTHS = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6] as const

const inBox = (w: readonly [number, number]) => w[0] >= X_MIN && w[0] <= X_MAX && Math.abs(w[1]) <= Y_HALF

/**
 * Liang–Barsky clip of the segment p → q to the drawn box. Returns the visible part as its two end
 * points with the parameters they sit at. A diverging run jumps between iterates that are 10⁴⁰ apart,
 * where p + t (q − p) loses every digit, so the coordinate fixed by the wall an end point lies on is
 * set exactly instead of computed.
 */
function clipToBox(
  p: readonly [number, number],
  q: readonly [number, number],
): { from: Vec2; to: Vec2; t0: number; t1: number } | null {
  let t0 = 0
  let t1 = 1
  let enter = -1
  let leave = -1
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  const edges: [number, number][] = [[-dx, p[0] - X_MIN], [dx, X_MAX - p[0]], [-dy, p[1] + Y_HALF], [dy, Y_HALF - p[1]]]
  for (const [edge, [a, b]] of edges.entries()) {
    if (a === 0) {
      if (b < 0) return null
    } else {
      const t = b / a
      if (a < 0) {
        if (t > t0) {
          t0 = t
          enter = edge
        }
      } else if (t < t1) {
        t1 = t
        leave = edge
      }
    }
  }
  if (!(t0 <= t1)) return null
  const at = (t: number, edge: number): Vec2 => {
    const x = edge === 0 ? X_MIN : edge === 1 ? X_MAX : p[0] + dx * t
    const y = edge === 2 ? -Y_HALF : edge === 3 ? Y_HALF : p[1] + dy * t
    return [Math.max(X_MIN, Math.min(X_MAX, x)), Math.max(-Y_HALF, Math.min(Y_HALF, y))]
  }
  return { from: at(t0, enter), to: at(t1, leave), t0, t1 }
}

const signedPerStep = (method: MethodState) =>
  `${method.rate.toFixed(4)}/step${method.stable ? '' : method.rate > 1 + 1e-9 ? ' (diverges)' : ' (marginal)'}`

export const lesson: SpatialLesson = {
  slug: 'momentum-ravine',
  blogSlug: 'why-momentum-crosses-a-ravine-that-stalls-gradient-descent',
  title: 'Momentum in a ravine',
  category: 'ai',
  description:
    'Race gradient descent against heavy-ball momentum down a quadratic ravine with condition number 100 and watch 691 iterations become 86.',
  accent: '#7c5cff',
  diagram: MomentumRavineDiagram,
  cameraDistance: 8.8,
  inspectionStart: ENTRY_FRACTION,
  timelineLabel: 'Animation timeline · iterations k = 0 to 120 from the same start',
  defaults: { logKappa: 2, stepFactor: 1, momentumOffset: 0 },
  controls: [
    { key: 'logKappa', label: 'Condition number log₁₀ κ', min: 0.5, max: 3, step: 0.05 },
    { key: 'stepFactor', label: 'Step size ÷ each method’s own optimal step', min: 0.2, max: 1.2, step: 0.01 },
    { key: 'momentumOffset', label: 'Momentum β (−1 none · 0 Polyak’s β* · towards 1)', min: -1, max: 0.95, step: 0.05 },
  ],
  presets: [
    { label: 'Both tuned (κ = 100)', params: { logKappa: 2, stepFactor: 1, momentumOffset: 0 } },
    { label: 'Too much momentum (β = 0.95)', params: { logKappa: 2, stepFactor: 1, momentumOffset: 0.85 } },
    { label: 'Momentum off, same step (β = 0)', params: { logKappa: 2, stepFactor: 1, momentumOffset: -1 } },
    { label: 'Step 5% past the limit', params: { logKappa: 2, stepFactor: 1.05, momentumOffset: 0 } },
  ],
  stops: [
    { label: 'Start (k = 0)', fraction: 0 },
    { label: 'Transient peak (k = 4)', fraction: 4 / ITERATIONS },
    { label: 'k = 30', fraction: ENTRY_FRACTION },
    { label: 'Heavy ball at 10⁻⁶ (k = 86)', fraction: 86 / ITERATIONS },
    { label: 'k = 120', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Gradient descent: its path, iterates every 10 steps and loss-gauge reading' },
    { color: VIOLET, label: 'Heavy ball: its path, first 40 iterates and loss-gauge reading' },
    { color: CYAN, label: 'Level curves of the loss, ellipses √κ : 1; the bright one passes through the start' },
    { color: WHITE, label: 'Shared start, the minimum, and the starting-loss tick on each gauge' },
    { color: GREY, label: 'Loss surface (height = loss), axes and gauge posts with one tick per decade' },
  ],
  explanation:
    'The surface is the loss f = (λ₁x² + λ₂y²)/2 drawn to scale over the (x, y) plane, with the valley along x and the steep walls along y. Both methods leave the same white start at rest. Amber is gradient descent at its best constant step: it flips from wall to wall inside a narrowing wedge and creeps along the floor, keeping 98.02% of its distance each step at κ = 100. Violet is Polyak’s heavy ball, which adds β times the previous step. It first swings out across the walls to 3.71 times its starting offset, which lifts its loss 9.70-fold by iteration 4, then closes on the minimum with spectral radius 0.8182. The two staffs past the valley mouth read the loss on a logarithmic scale, one tick per decade below the white starting tick. Press Play or pick a stop, then change the condition number, scale both steps, or move the momentum away from Polyak’s value.',
  limitation:
    'The model is an exact two-coordinate quadratic with known curvatures, exact gradients and constant parameters; step sizes are in units of 1/λ₂ and the start (−1, 0.15) is fixed. A path that leaves the drawn box is cut at the wall and its crossings between two outside iterates are drawn faint, and each gauge spans 1.5 decades above the starting loss and 8.5 below it. The tuning needs λ₁ and λ₂ in advance, the rate 0.8182 is asymptotic (the count to 10⁻⁶ is 86 here, 83 to 95 over all starts), and none of it carries over unchanged to non-quadratic losses, where the same tuning can fail to converge, or to noisy minibatch gradients.',
  readouts(params, fraction = ENTRY_FRACTION) {
    const state = momentumRavineState(
      { logKappa: params.logKappa, stepFactor: params.stepFactor, momentumOffset: params.momentumOffset },
      fraction,
    )
    const line = (method: MethodState) =>
      `${signedPerStep(method)} · distance ${formatFactor(method.distanceNow)} · loss ${formatFactor(method.lossNow)} (k = ${state.k})`
    const rateAlone = Number.isFinite(state.hb.rateOnly) ? ` (rate alone: ${formatSteps({ steps: state.hb.rateOnly, capped: false })})` : ''
    return [
      { label: 'Gradient descent · factor per step, distance and loss left', value: line(state.gd) },
      { label: 'Heavy ball · spectral radius, distance and loss left', value: line(state.hb) },
      {
        label: 'Iterations to cut the distance 10⁶-fold (GD vs heavy ball)',
        value: `${formatSteps(state.gd.tolerance)} vs ${formatSteps(state.hb.tolerance)}${rateAlone}`,
      },
      {
        label: 'Step α·λ₂ against its stability limit (κ, β)',
        value: `GD ${state.gd.alpha.toFixed(3)} of ${state.gd.limit.toFixed(3)} · heavy ball ${state.hb.alpha.toFixed(3)} of ${state.hb.limit.toFixed(3)} (κ = ${formatKappa(state.kappa)}, β = ${state.beta.toFixed(4)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = momentumRavineState(
      { logKappa: params.logKappa, stepFactor: params.stepFactor, momentumOffset: params.momentumOffset },
      fraction,
    )
    const [l1, l2] = state.lambda
    const reference = loss([X_MIN, Y_HALF], l1, l2)
    const place = (x: number, y: number, lift = 0): Vec3 => [
      SCALE * (x - X_MID),
      FLOOR + HEIGHT * Math.min(1.05, loss([x, y], l1, l2) / reference) + lift,
      SCALE * y,
    ]

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Loss surface over the drawn box.
    const nx = 38
    const ny = 16
    const vertices: Vec3[] = []
    const indices: number[] = []
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= ny; j++) {
        vertices.push(place(X_MIN + ((X_MAX - X_MIN) * i) / nx, -Y_HALF + (2 * Y_HALF * j) / ny))
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = i * (ny + 1) + j
        const b = a + ny + 1
        indices.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
    surfaces.push({ vertices, indices, color: GREY, opacity: 0.16 })

    // 2. Axes on the surface: the valley floor and the steep cross-section through the minimum.
    lines.push({ points: Array.from({ length: 25 }, (_, i) => place(X_MIN + ((X_MAX - X_MIN) * i) / 24, 0, 0.004)), color: GREY, opacity: 0.6 })
    lines.push({ points: Array.from({ length: 25 }, (_, i) => place(0, -Y_HALF + (2 * Y_HALF * i) / 24, 0.004)), color: GREY, opacity: 0.6 })
    // Rim of the drawn box.
    const rim: Vec3[] = []
    for (let i = 0; i <= 24; i++) rim.push(place(X_MIN + ((X_MAX - X_MIN) * i) / 24, -Y_HALF))
    for (let i = 0; i <= 16; i++) rim.push(place(X_MAX, -Y_HALF + (2 * Y_HALF * i) / 16))
    for (let i = 0; i <= 24; i++) rim.push(place(X_MAX - ((X_MAX - X_MIN) * i) / 24, Y_HALF))
    for (let i = 0; i <= 16; i++) rim.push(place(X_MIN, Y_HALF - (2 * Y_HALF * i) / 16))
    lines.push({ points: rim, color: GREY, opacity: 0.45 })

    // 3. Level curves f = c²/2: ellipses with semi-axes c√κ along the valley and c across it.
    const startLevel = Math.sqrt(2 * loss(START, l1, l2))
    for (const [index, half] of [...LEVEL_HALF_WIDTHS, startLevel].entries()) {
      const bright = index === LEVEL_HALF_WIDTHS.length
      const along = half * Math.sqrt(state.kappa)
      const closedRight = along < X_MAX
      const closedLeft = -along > X_MIN
      const from = Math.acos(Math.min(1, X_MAX / along))
      const to = Math.acos(Math.max(-1, X_MIN / along))
      const arc = (sign: number): Vec3[] =>
        Array.from({ length: 29 }, (_, i) => {
          const t = from + ((to - from) * i) / 28
          return place(along * Math.cos(t), Math.min(Y_HALF, half * Math.sin(t)) * sign, 0.006)
        })
      const upper = arc(1)
      const lower = arc(-1)
      const style = { color: CYAN, opacity: bright ? 0.95 : 0.42 }
      if (closedLeft && closedRight) lines.push({ points: [...upper, ...lower.reverse(), upper[0]], ...style })
      else if (closedRight) lines.push({ points: [...upper.reverse(), ...lower], ...style })
      else if (closedLeft) lines.push({ points: [...upper, ...lower.reverse()], ...style })
      else lines.push({ points: upper, ...style }, { points: lower, ...style })
    }

    // 4. The two paths, laid on the surface and cut where they leave the box.
    const trace = (method: MethodState, color: string, lift: number, gaugeZ: number, dots: (k: number) => boolean) => {
      const through: Vec2[] = method.path.slice(0, state.k + 1)
      if (state.kReal > state.k) through.push(method.position)
      let piece: Vec3[] = []
      let last: Vec3 = place(START[0], START[1], lift)
      const flush = () => {
        if (piece.length >= 2) lines.push({ points: piece, color, opacity: 0.95 })
        piece = []
      }
      for (let i = 0; i + 1 < through.length; i++) {
        const p = through[i]
        const q = through[i + 1]
        const clip = clipToBox(p, q)
        if (!clip) {
          flush()
          continue
        }
        const { from, to, t0, t1 } = clip
        if (t0 > 0) flush()
        if (t0 > 0 && t1 < 1) {
          // Both iterates are outside the box: keep the crossing as a faint stroke, not as path.
          lines.push({ points: [place(from[0], from[1], lift), place(to[0], to[1], lift)], color, opacity: 0.2 })
          continue
        }
        for (let j = piece.length ? 1 : 0; j <= SUBSTEPS; j++) {
          const u = j / SUBSTEPS
          last = place(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, lift)
          piece.push(last)
        }
        if (t1 < 1) flush()
      }
      flush()
      for (let k = 1; k <= state.k; k++) {
        const w = method.path[k]
        if (dots(k) && inBox(w)) points.push({ position: place(w[0], w[1], lift), color, size: 0.03 })
      }
      // Current iterate, or the place it left the box.
      points.push({ position: inBox(method.position) ? place(method.position[0], method.position[1], lift) : last, color, size: 0.085 })

      // Staff gauge: log₁₀ of loss ÷ starting loss, clamped to the staff.
      const span = GAUGE_TOP_DECADE - GAUGE_BOTTOM_DECADE
      const height = (decade: number) => GAUGE_TOP - ((GAUGE_TOP_DECADE - decade) / span) * (GAUGE_TOP - FLOOR)
      const decade = Math.max(GAUGE_BOTTOM_DECADE, Math.min(GAUGE_TOP_DECADE, Math.log10(Math.max(method.lossNow, 1e-300))))
      lines.push({ points: [[GAUGE_X, FLOOR, gaugeZ], [GAUGE_X, GAUGE_TOP, gaugeZ]], color: GREY, opacity: 0.7 })
      for (let d = 1; d >= -8; d--) {
        // A small cross per decade, so the ticks read from the side and from the front.
        const reach = d === 0 ? 0.14 : 0.07
        const style = { color: d === 0 ? WHITE : GREY, opacity: d === 0 ? 0.95 : 0.7 }
        lines.push({ points: [[GAUGE_X, height(d), gaugeZ - reach], [GAUGE_X, height(d), gaugeZ + reach]], ...style })
        lines.push({ points: [[GAUGE_X - reach, height(d), gaugeZ], [GAUGE_X + reach, height(d), gaugeZ]], ...style })
      }
      lines.push({ points: [[GAUGE_X, height(0), gaugeZ], [GAUGE_X, height(decade), gaugeZ]], color, opacity: 0.95 })
      points.push({ position: [GAUGE_X, height(decade), gaugeZ], color, size: 0.07 })
    }
    trace(state.gd, AMBER, 0.012, GAUGE_Z.gd, k => k % 10 === 0)
    trace(state.hb, VIOLET, 0.02, GAUGE_Z.hb, k => k <= 40)

    // 5. Shared start and the minimum.
    points.push({ position: place(START[0], START[1], 0.03), color: WHITE, size: 0.075 })
    points.push({ position: place(0, 0, 0.03), color: WHITE, size: 0.06 })
    lines.push({ points: [place(0, 0, 0), place(0, 0, 0.3)], color: WHITE, opacity: 0.8 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'ravine-race-at-30-iterations', kind: 'scene', fraction: ENTRY_FRACTION, view: 'perspective' },
  { name: 'too-much-momentum-overshoot', kind: 'scene', params: { logKappa: 2, stepFactor: 1, momentumOffset: 0.85 }, fraction: ENTRY_FRACTION, view: 'top' },
  { name: 'error-decay-and-stability-map', kind: 'plate', fraction: 86 / ITERATIONS },
]
