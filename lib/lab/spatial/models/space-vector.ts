/**
 * Pulse-width modulation of a two-level three-phase inverter, as geometry in the cube of leg duties.
 *
 * Conventions. Everything is averaged over one switching period with ideal switches.
 * - Leg duty d_x in [0, 1] is the fraction of the period leg x (a, b or c) is tied to the positive
 *   rail, so the averaged pole voltage measured from the NEGATIVE rail is d_x · V_dc. All voltages
 *   returned here are in units of V_dc unless a comment says otherwise.
 * - Positive sequence a → b → c: phase x peaks at θ = φ_x with φ = (0°, 120°, 240°). θ = 0 is the
 *   positive peak of phase a, and the space vector turns anticlockwise as θ grows.
 * - Clarke transform with the amplitude-invariant 2/3 scaling: a balanced set of peak value V̂ maps
 *   to a vector of length V̂. The zero-sequence component is the mean of the three inputs.
 * - Modulation index M = V̂_phase / (V_dc / 2). References u_x = M cos(θ − φ_x) and the injected
 *   zero-sequence v0 are in units of V_dc / 2, so d_x = ½ + (u_x + v0) / 2.
 * - Sectors run 1 to 6 anticlockwise from the α axis: sector k covers (k − 1)·60° ≤ θ < k·60°.
 *   T1 is the dwell fraction on the active state that opens the sector, T2 on the one that closes
 *   it, and T0 = 1 − T1 − T2 is shared by the zero states 000 and 111.
 */

export type Triple = [number, number, number]

const SQRT3 = Math.sqrt(3)
const SEXTANT = Math.PI / 3
const TAU = 2 * Math.PI

/** Scheme ids, stored as numbers because the Lab's choice control stores a number. */
export const SCHEME = { sine: 0, thirdHarmonic: 1, minMax: 2, discontinuous: 3 } as const
export type Scheme = typeof SCHEME[keyof typeof SCHEME]
export const SCHEME_NAMES = ['sine PWM', 'one-sixth third harmonic', 'min-max injection', 'discontinuous DPWM1'] as const
export const toScheme = (value: number): Scheme => Math.min(3, Math.max(0, Math.round(value))) as Scheme

/** Fixed decimals with a typographic minus and no negative zero, shared by the readouts and the plate. */
export const fixed = (value: number, digits = 3) => {
  const text = value.toFixed(digits)
  return Number(text) === 0 ? (0).toFixed(digits) : text.replace('-', '−')
}

/** Peak angles of the three phase references, radians. */
export const PHASE_ANGLES: Triple = [0, TAU / 3, 2 * TAU / 3]

/** Largest M that keeps every duty inside [0, 1] once the zero sequence is free: 2/√3. */
export const SPACE_VECTOR_LIMIT = 2 / SQRT3
/** Length of each active vector, in V_dc (amplitude-invariant Clarke scaling). */
export const ACTIVE_VECTOR_LENGTH = 2 / 3
/** Inscribed radius of the hexagon the cube casts along its diagonal, in V_dc. */
export const SHADOW_INRADIUS = 1 / SQRT3
/** Inscribed radius of the hexagon the mid-plane cuts from the cube, in V_dc. */
export const SECTION_INRADIUS = 1 / 2
/** Six-step (square-wave) operation: fundamental phase and line-to-line amplitudes, in V_dc. */
export const SIX_STEP_PHASE = 2 / Math.PI
export const SIX_STEP_LINE = 2 * SQRT3 / Math.PI
/** Mean output of an ideal six-pulse diode rectifier per volt of line-to-line RMS input: 3√2/π. */
export const RECTIFIER_GAIN = 3 * Math.SQRT2 / Math.PI

/** The eight switch states V0 to V7 as (a, b, c) leg positions: the corners of the duty cube. */
export const SWITCH_STATES: Triple[] = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1],
]
/** V1 to V6 in anticlockwise order; ACTIVE_STATES[k] points along k·60°. */
export const ACTIVE_STATES: Triple[] = SWITCH_STATES.slice(1, 7)
export const stateLabel = (state: Triple) => state.join('')

/** Amplitude-invariant Clarke transform of any three-phase triple. */
export function clarke([a, b, c]: Triple) {
  return { alpha: (2 * a - b - c) / 3, beta: (b - c) / SQRT3, zero: (a + b + c) / 3 }
}

export function inverseClarke(alpha: number, beta: number, zero: number): Triple {
  return [zero + alpha, zero - alpha / 2 + SQRT3 / 2 * beta, zero - alpha / 2 - SQRT3 / 2 * beta]
}

/** Sinusoidal references u_x = M cos(θ − φ_x), in units of V_dc / 2. */
export function references(m: number, theta: number): Triple {
  return PHASE_ANGLES.map(phi => m * Math.cos(theta - phi)) as Triple
}

/**
 * Zero-sequence signal added to all three references, in units of V_dc / 2.
 * - sine: none.
 * - third harmonic: −(M/6) cos 3θ, the amplitude that maximises the linear range.
 * - min-max: −(max + min)/2, which centres the references between the rails (space-vector PWM).
 * - DPWM1: whichever reference has the largest magnitude is pushed onto its rail and held there.
 */
export function zeroSequence(scheme: Scheme, m: number, theta: number): number {
  if (scheme === SCHEME.sine) return 0
  if (scheme === SCHEME.thirdHarmonic) return -m / 6 * Math.cos(3 * theta)
  const u = references(m, theta)
  const high = Math.max(...u), low = Math.min(...u)
  if (scheme === SCHEME.minMax) return -(high + low) / 2
  return high + low >= 0 ? 1 - high : -1 - low
}

/** Leg duties d_x = ½ + (u_x + v0)/2. Values outside [0, 1] mean the request cannot be realised. */
export function legDuties(scheme: Scheme, m: number, theta: number): Triple {
  const v0 = zeroSequence(scheme, m, theta)
  return references(m, theta).map(u => 0.5 + (u + v0) / 2) as Triple
}

/** What a carrier comparison does with an out-of-range request: each leg saturates at its rail. */
export const clipDuties = (d: Triple): Triple => d.map(v => Math.min(1, Math.max(0, v))) as Triple

export const insideCube = (d: Triple, tolerance = 1e-9) => d.every(v => v >= -tolerance && v <= 1 + tolerance)

/** Largest M for which the scheme keeps all three duties inside [0, 1] over the whole cycle. */
export const linearLimit = (scheme: Scheme) => scheme === SCHEME.sine ? 1 : SPACE_VECTOR_LIMIT

const wrap = (theta: number) => ((theta % TAU) + TAU) % TAU

/** Sector 1 to 6 of the reference angle. A tiny bias keeps exact boundaries in the sector they open. */
export const sectorOf = (theta: number) => Math.floor(wrap(theta) / SEXTANT + 1e-9) % 6 + 1

export type Dwell = {
  sector: number
  /** Dwell fraction on `first`, the active state that opens the sector. */
  t1: number
  /** Dwell fraction on `second`, the active state that closes the sector. */
  t2: number
  /** Total zero-state fraction, shared between 000 and 111. */
  t0: number
  first: Triple
  second: Triple
}

/**
 * Space-vector dwell fractions for a reference of modulation index M at angle θ:
 * T1 = (√3 M/2) sin(60° − γ), T2 = (√3 M/2) sin γ, with γ the angle inside the sector.
 * T0 goes negative when the reference pokes out of the hexagon.
 */
export function dwellTimes(m: number, theta: number): Dwell {
  const sector = sectorOf(theta)
  const gamma = Math.min(SEXTANT, Math.max(0, wrap(theta) - (sector - 1) * SEXTANT))
  const scale = SQRT3 * m / 2
  const t1 = scale * Math.sin(SEXTANT - gamma), t2 = scale * Math.sin(gamma)
  return { sector, t1, t2, t0: 1 - t1 - t2, first: ACTIVE_STATES[sector - 1], second: ACTIVE_STATES[sector % 6] }
}

/** Leg duties rebuilt from dwell fractions, with `share111` of the zero time spent at 111. */
export function dutiesFromDwell({ t1, t2, t0, first, second }: Dwell, share111 = 0.5): Triple {
  return [0, 1, 2].map(i => t1 * first[i] + t2 * second[i] + t0 * share111) as Triple
}

export type Decomposition = {
  /** Fractions of the period at 000, with one leg high, with two legs high, and at 111. */
  t000: number
  tOne: number
  tTwo: number
  t111: number
  oneHigh: Triple
  twoHigh: Triple
}

/**
 * Split a duty point into its switching sequence by SORTING the three duties, with no trigonometry:
 * the leg with the largest duty turns on first and off last, so the period divides into
 * 000 for 1 − d_max, one leg high for d_max − d_mid, two legs high for d_mid − d_min and 111 for d_min.
 * These are the barycentric coordinates of the point in the tetrahedron 000, oneHigh, twoHigh, 111.
 */
export function decomposeDuties(d: Triple): Decomposition {
  const order = [0, 1, 2].sort((i, j) => d[j] - d[i])
  const oneHigh: Triple = [0, 0, 0], twoHigh: Triple = [0, 0, 0]
  oneHigh[order[0]] = 1
  twoHigh[order[0]] = 1
  twoHigh[order[1]] = 1
  return { t000: 1 - d[order[0]], tOne: d[order[0]] - d[order[1]], tTwo: d[order[1]] - d[order[2]], t111: d[order[2]], oneHigh, twoHigh }
}

export type Frame = Dwell & {
  theta: number
  duty: Triple
  /** Zero time spent at 000 and at 111; either goes negative when the request leaves the cube. */
  t000: number
  t111: number
  inside: boolean
}

/**
 * Everything the scene, the plate and the readouts show for one instant: the leg duties of the
 * chosen scheme, the dwell fractions (the same for every scheme) and how the scheme splits T0.
 */
export function frameAt(scheme: Scheme, m: number, theta: number): Frame {
  const duty = legDuties(scheme, m, theta)
  const { t000, t111 } = decomposeDuties(duty)
  return { ...dwellTimes(m, theta), theta: wrap(theta), duty, t000, t111, inside: insideCube(duty) }
}

/** Amplitude of harmonic `n` of a 2π-periodic function, by the rectangle rule over one period. */
export function harmonicAmplitude(fn: (theta: number) => number, n = 1, samples = 1440) {
  let re = 0, im = 0
  for (let i = 0; i < samples; i++) {
    const theta = TAU * (i + 0.5) / samples, value = fn(theta)
    re += value * Math.cos(n * theta)
    im += value * Math.sin(n * theta)
  }
  return 2 * Math.hypot(re, im) / samples
}

/**
 * Fundamental amplitude of the averaged line-to-line voltage v_ab, in V_dc, by numerical Fourier
 * integral. With `clip` the duties saturate at the rails first, which is what the inverter delivers.
 * Inside the linear range the answer is √3 M / 2 whatever the scheme.
 */
export function lineFundamental(scheme: Scheme, m: number, clip = true, samples = 1440) {
  return harmonicAmplitude(theta => {
    const raw = legDuties(scheme, m, theta), d = clip ? clipDuties(raw) : raw
    return d[0] - d[1]
  }, 1, samples)
}

/** Smallest and largest leg duty requested anywhere in the cycle (unclipped). */
export function dutyRange(scheme: Scheme, m: number, samples = 720) {
  let min = Infinity, max = -Infinity
  for (let i = 0; i < samples; i++) {
    // Offset by a hair so DPWM1 is sampled inside its clamp intervals, never on a jump.
    for (const d of legDuties(scheme, m, TAU * i / samples + 1e-7)) { min = Math.min(min, d); max = Math.max(max, d) }
  }
  return { min, max }
}

/** Six-step operation: each leg is a 180° square wave, so the inverter sits on one active corner per sextant. */
export const sixStepState = (theta: number): Triple => PHASE_ANGLES.map(phi => Math.cos(theta - phi) > 0 ? 1 : 0) as Triple

/** Voltage a balanced star load sees on phase a (line to load neutral), in V_dc. */
export const phaseToNeutral = (d: Triple) => d[0] - (d[0] + d[1] + d[2]) / 3

const CUBE_EDGES: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1], [0, 3], [0, 5], [7, 2], [7, 4], [7, 6]]
/** The twelve cube edges as pairs of switch states; neighbours differ in exactly one leg. */
export const cubeEdges = (): [Triple, Triple][] => CUBE_EDGES.map(([i, j]) => [SWITCH_STATES[i], SWITCH_STATES[j]])

/**
 * Polygon cut from the unit cube by the plane d_a + d_b + d_c = 3·level, perpendicular to the
 * (1, 1, 1) diagonal. Found by intersecting the plane with all twelve edges, then ordering the hits
 * anticlockwise about the diagonal. level = ½ gives the mid-plane hexagon.
 */
export function cubeSection(level: number): Triple[] {
  const hits: Triple[] = []
  for (const [p, q] of cubeEdges()) {
    const sp = p[0] + p[1] + p[2], sq = q[0] + q[1] + q[2]
    if (sp === sq) continue
    const t = (3 * level - sp) / (sq - sp)
    if (t < -1e-12 || t > 1 + 1e-12) continue
    const hit = [0, 1, 2].map(i => p[i] + t * (q[i] - p[i])) as Triple
    if (!hits.some(h => Math.hypot(h[0] - hit[0], h[1] - hit[1], h[2] - hit[2]) < 1e-9)) hits.push(hit)
  }
  const angle = (d: Triple) => { const { alpha, beta } = clarke(d); return wrap(Math.atan2(beta, alpha)) }
  return hits.sort((p, q) => angle(p) - angle(q))
}

/**
 * The duty trajectory over one electrical cycle as six arcs, each spanning 30° + 60°k to 90° + 60°k.
 * Continuous schemes join end to end; DPWM1 jumps along the diagonal between arcs, so the ends of
 * each arc are evaluated just inside it.
 */
export function dutyArcs(scheme: Scheme, m: number, stepsPerArc = 30): { theta: number; duty: Triple }[][] {
  return Array.from({ length: 6 }, (_, k) => {
    const start = SEXTANT / 2 + k * SEXTANT
    return Array.from({ length: stepsPerArc + 1 }, (_, j) => {
      const nudge = j === 0 ? 1e-9 : j === stepsPerArc ? -1e-9 : 0
      const theta = start + SEXTANT * j / stepsPerArc
      return { theta, duty: legDuties(scheme, m, theta + nudge) }
    })
  })
}
