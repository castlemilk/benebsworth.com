/**
 * The brachistochrone and Huygens's tautochrone on an inverted cycloid, compared against a
 * straight ramp, a vertical-start circular arc and a flat-finishing parabola.
 *
 * Conventions.
 * - Physical coordinates live in the vertical plane (x, y) in metres: x runs horizontally right
 *   from the release point (0, 0) to X = ratio * Y, and y runs vertically DOWNWARD from 0 to
 *   Y = 1 m (so greater y means lower elevation and greater speed).
 * - Standard gravitational acceleration is g = 9.81 m s⁻². All beads slide without friction from
 *   rest; energy conservation gives speed v = √(2 g (y − y₀)), with y₀ = 0 for the four racing
 *   beads.
 * - The inverted cycloid is x(θ) = R(θ − sin θ), y(θ) = R(1 − cos θ) for rolling angle
 *   θ ∈ [0, θ_end] ⊂ [0, 2π), where R = Y / (1 − cos θ_end) and θ_end solves
 *   (θ − sin θ) / (1 − cos θ) = X / Y.
 * - When X / Y > π / 2 (≈ 1.5708), θ_end > π so the cycloid passes through its lowest point
 *   (π R, 2 R) below the finish line y = Y and climbs back up to (X, Y), with below-finish dip
 *   2 R − Y > 0.
 * - Along the cycloid the tangent angle from the downward vertical is φ = θ / 2 (so
 *   sin φ = dx / ds = sin(θ / 2)), and the Beltrami / Snell's law invariant is
 *   v / sin φ = √(2 g · 2 R) = 2 √(g R), constant everywhere on the curve.
 * - On the same cycloid, arc length from the lowest point θ = π is s(θ) = −4 R cos(θ / 2) and
 *   height above the lowest point is h = 2 R − y = s² / (8 R), an exact harmonic oscillator with
 *   angular frequency Ω = ½ √(g / R). Any bead released from rest at height fraction f = h₀ / (2 R)
 *   reaches θ = π at T_taut = π √(R / g), independent of f.
 * - Competitors between (0, 0) and (X, Y):
 *   1. Straight ramp: y(x) = (Y / X) x.
 *   2. Parabola (horizontal finish): y(x) = Y (2 u − u²), u = x / X ∈ [0, 1].
 *   3. Circular arc (Galileo's vertical start): x(ψ) = R_c(1 − cos ψ), y(ψ) = R_c sin ψ with
 *      centre (R_c, 0), R_c = (X² + Y²) / (2 X), ψ ∈ [0, 2 arctan(X / Y)].
 * - Angles are in radians unless a name ends in `Deg`. Times are in seconds, lengths in metres.
 */

export const GRAVITY = 9.81
export const DROP = 1
export const CRITICAL_RATIO = Math.PI / 2
export const RAD_TO_DEG = 180 / Math.PI

export type Point2 = { x: number; y: number }
export type TrackKey = 'cycloid' | 'circle' | 'parabola' | 'ramp'

export type TrackKinematics = {
  x: number
  y: number
  speed: number
  /** Sine of the tangent angle φ measured from the downward vertical (dx / ds). */
  sinPhi: number
  /** Beltrami / Snell quantity v / sin φ (m/s); NaN only if sinPhi === 0. */
  snell: number
  arrived: boolean
}

export type TautochroneState = {
  releaseFraction: number
  releaseTheta: number
  releasePoint: Point2
  releaseHeightAboveBottom: number
  theta: number
  point: Point2
  speed: number
  arrived: boolean
}

export type CycloidGeometry = {
  ratio: number
  span: number
  drop: number
  thetaEnd: number
  thetaEndDeg: number
  radius: number
  dipsBelowFinish: boolean
  /** Depth below y = Y at the lowest point on [0, θ_end]; 0 when θ_end ≤ π. */
  dip: number
  lowestPoint: Point2
  cycloidTime: number
  tautochroneTime: number
  snellInvariant: number
  cycloidLength: number
}

export type CurveTable = {
  nodes: number[]
  times: number[]
  totalTime: number
}

export type RaceGeometry = {
  cycloid: CycloidGeometry
  circleRadius: number
  circlePsiEnd: number
  circleDip: number
  times: Record<TrackKey, number>
  lengths: Record<TrackKey, number>
  /** Duration of one full timeline cycle: slow enough for every bead to complete its run. */
  clockDuration: number
  circleTable: CurveTable
  parabolaTable: CurveTable
}

export type LabControls = {
  ratio: number
  release: number
}

export type RaceFrame = {
  geometry: RaceGeometry
  fraction: number
  time: number
  beads: Record<TrackKey, TrackKinematics>
  tautochrone: TautochroneState
}

/** 4-point Gauss-Legendre nodes and weights on [−1, 1], exact up to degree 7 polynomials. */
const GL4_NODES = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526]
const GL4_WEIGHTS = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538]
const TABLE_PANELS = 128

/** Composite 4-point Gauss-Legendre quadrature on [a, b]. */
export function integrateGL4(fn: (s: number) => number, a: number, b: number, panels = TABLE_PANELS): number {
  const h = (b - a) / panels
  let total = 0
  for (let i = 0; i < panels; i++) {
    const mid = a + (i + 0.5) * h
    const half = 0.5 * h
    let local = 0
    for (let k = 0; k < 4; k++) local += GL4_WEIGHTS[k] * fn(mid + half * GL4_NODES[k])
    total += local * half
  }
  return total
}

/** Build a cumulative time table t(s) = ∫₀ˢ dt/ds ds on [0, sEnd] via 4-point Gauss-Legendre per panel. */
function buildTimeTable(dtDs: (s: number) => number, sEnd: number, panels = TABLE_PANELS): CurveTable {
  const nodes = new Array<number>(panels + 1)
  const times = new Array<number>(panels + 1)
  nodes[0] = 0
  times[0] = 0
  const h = sEnd / panels
  let acc = 0
  for (let i = 0; i < panels; i++) {
    const mid = (i + 0.5) * h
    const half = 0.5 * h
    let local = 0
    for (let k = 0; k < 4; k++) local += GL4_WEIGHTS[k] * dtDs(mid + half * GL4_NODES[k])
    acc += local * half
    nodes[i + 1] = (i + 1) * h
    times[i + 1] = acc
  }
  return { nodes, times, totalTime: acc }
}

/** Invert a strictly increasing cumulative time table t(s) to find s(targetTime) via bracket + Newton. */
function invertTimeTable(table: CurveTable, dtDs: (s: number) => number, targetTime: number): number {
  const { nodes, times, totalTime } = table
  if (targetTime <= 0) return 0
  if (targetTime >= totalTime) return nodes[nodes.length - 1]
  let lo = 0
  let hi = times.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= targetTime) lo = mid
    else hi = mid
  }
  const t0 = times[lo], t1 = times[hi]
  const s0 = nodes[lo], s1 = nodes[hi]
  let s = s0 + ((targetTime - t0) / Math.max(1e-15, t1 - t0)) * (s1 - s0)
  // Two safeguarded Newton-Raphson steps using exact panel quadrature from s0.
  let a = s0, b = s1
  for (let iter = 0; iter < 5; iter++) {
    const tAtS = t0 + integrateGL4(dtDs, s0, s, 2)
    const err = tAtS - targetTime
    if (Math.abs(err) < 1e-13) break
    if (err < 0) a = s
    else b = s
    const slope = dtDs(s)
    const next = slope > 1e-15 ? s - err / slope : 0.5 * (a + b)
    s = next > a && next < b ? next : 0.5 * (a + b)
  }
  return s
}

/**
 * Solve (θ − sin θ) / (1 − cos θ) = ratio on (0, 2π).
 *
 * Writing G(θ) = (θ − sin θ) − ratio · (1 − cos θ), G' vanishes only at θ_m = 2 arctan(ratio),
 * where G(θ_m) < 0, and G' > 0 strictly on (θ_m, 2π) with G(2π) = 2π > 0. Safeguarded
 * Newton-Raphson on [θ_m, 2π] converges quadratically to machine precision for every ratio > 0.
 */
export function solveCycloidTheta(ratio: number): number {
  if (!(ratio > 0) || !Number.isFinite(ratio)) throw new RangeError(`Expected positive finite ratio, got ${ratio}`)
  let lo = 2 * Math.atan(ratio)
  let hi = 2 * Math.PI
  let theta = 0.5 * (lo + hi)
  for (let iter = 0; iter < 64; iter++) {
    const gVal = (theta - Math.sin(theta)) - ratio * (1 - Math.cos(theta))
    if (Math.abs(gVal) < 1e-14) return theta
    if (gVal < 0) lo = theta
    else hi = theta
    const gPrime = 1 - Math.cos(theta) - ratio * Math.sin(theta)
    const candidate = gPrime > 1e-14 ? theta - gVal / gPrime : 0.5 * (lo + hi)
    theta = candidate > lo && candidate < hi ? candidate : 0.5 * (lo + hi)
    if (hi - lo < 1e-14) break
  }
  return theta
}

/** Point on the cycloid of rolling radius R at parameter θ. */
export function cycloidPoint(radius: number, theta: number): Point2 {
  return { x: radius * (theta - Math.sin(theta)), y: radius * (1 - Math.cos(theta)) }
}

/** Direct kinematics on the cycloid from its derivatives dx/dθ and dy/dθ (used to verify Snell's law). */
export function cycloidKinematics(radius: number, theta: number, arrived = false, g = GRAVITY): TrackKinematics {
  const { x, y } = cycloidPoint(radius, theta)
  const dx = radius * (1 - Math.cos(theta))
  const dy = radius * Math.sin(theta)
  const ds = Math.hypot(dx, dy)
  const sinPhi = ds > 1e-15 ? dx / ds : 0
  const speed = Math.sqrt(Math.max(0, 2 * g * y))
  const snell = sinPhi > 1e-12 ? speed / sinPhi : Math.sqrt(4 * g * radius)
  return { x, y, speed, sinPhi, snell, arrived }
}

/** Exact cycloid geometry for span ratio X/Y and drop Y. */
export function cycloidGeometry(ratio: number, drop = DROP, g = GRAVITY): CycloidGeometry {
  const thetaEnd = solveCycloidTheta(ratio)
  const radius = drop / (1 - Math.cos(thetaEnd))
  const dipsBelowFinish = thetaEnd > Math.PI
  const dip = dipsBelowFinish ? Math.max(0, 2 * radius - drop) : 0
  return {
    ratio,
    span: ratio * drop,
    drop,
    thetaEnd,
    thetaEndDeg: thetaEnd * RAD_TO_DEG,
    radius,
    dipsBelowFinish,
    dip,
    lowestPoint: { x: Math.PI * radius, y: 2 * radius },
    cycloidTime: thetaEnd * Math.sqrt(radius / g),
    tautochroneTime: Math.PI * Math.sqrt(radius / g),
    snellInvariant: Math.sqrt(4 * g * radius),
    cycloidLength: 4 * radius * (1 - Math.cos(thetaEnd / 2)),
  }
}

/**
 * Unclamped exact tautochrone oscillation θ(t) for a bead released from rest at height fraction
 * f = h₀ / (2 R) ∈ (0, 1) above the lowest point θ = π.
 */
export function tautochroneOscillationTheta(radius: number, releaseFraction: number, time: number, g = GRAVITY): number {
  const clampedF = Math.min(1, Math.max(1e-6, releaseFraction))
  const omega = 0.5 * Math.sqrt(g / radius)
  const cosHalf = Math.sqrt(clampedF) * Math.cos(omega * time)
  return 2 * Math.acos(Math.max(-1, Math.min(1, cosHalf)))
}

/** Tautochrone bead state along the descending cycloid, parking at the lowest point once t ≥ π√(R/g). */
export function tautochroneState(radius: number, releaseFraction: number, time: number, g = GRAVITY): TautochroneState {
  const clampedF = Math.min(1, Math.max(1e-4, releaseFraction))
  const releaseTheta = 2 * Math.acos(Math.sqrt(clampedF))
  const releasePoint = cycloidPoint(radius, releaseTheta)
  const releaseHeightAboveBottom = 2 * radius * clampedF
  const tArrival = Math.PI * Math.sqrt(radius / g)
  const arrived = time >= tArrival
  const theta = arrived ? Math.PI : tautochroneOscillationTheta(radius, clampedF, Math.max(0, time), g)
  const point = cycloidPoint(radius, theta)
  const speed = arrived ? Math.sqrt(2 * g * releaseHeightAboveBottom) : Math.sqrt(Math.max(0, 2 * g * (point.y - releasePoint.y)))
  return { releaseFraction: clampedF, releaseTheta, releasePoint, releaseHeightAboveBottom, theta, point, speed, arrived }
}

/** Circular arc dt/ds integrand after substituting ψ = s², removing the ψ^(−1/2) start singularity. */
function circleDtDs(circleRadius: number, g: number): (s: number) => number {
  const pref = Math.sqrt(circleRadius / (2 * g))
  return (s: number) => {
    if (s < 1e-7) return pref * 2 * (1 + (s ** 4) / 12)
    return pref * (2 * s) / Math.sqrt(Math.sin(s * s))
  }
}

/** Parabola y = Y(2u − u²) dt/ds integrand after substituting u = s², cancelling the √u start singularity. */
function parabolaDtDs(span: number, drop: number, g: number): (s: number) => number {
  const slope0 = (2 * drop) / span
  return (s: number) => {
    const u = s * s
    const dydx = slope0 * (1 - u)
    return (2 * span * Math.sqrt(1 + dydx * dydx)) / Math.sqrt(2 * g * drop * (2 - u))
  }
}

/** Exact closed-form arc length of the parabola y(x) = Y(2(x/X) − (x/X)²). */
export function parabolaArcLength(span: number, drop = DROP): number {
  const a = (2 * drop) / span
  return 0.5 * span * (Math.sqrt(1 + a * a) + Math.asinh(a) / a)
}

/** Exact travel time down the straight ramp from (0, 0) to (X, Y). */
export function rampTravelTime(span: number, drop = DROP, g = GRAVITY): number {
  return Math.sqrt((2 * (span * span + drop * drop)) / (g * drop))
}

const geometryCache = new Map<string, RaceGeometry>()

/** Compute and cache all track geometries, arc lengths and cumulative time tables for a given ratio. */
export function raceGeometry(ratio: number, drop = DROP, g = GRAVITY): RaceGeometry {
  const key = `${ratio.toFixed(6)}|${drop}|${g}`
  const hit = geometryCache.get(key)
  if (hit) return hit

  const cyc = cycloidGeometry(ratio, drop, g)
  const span = cyc.span
  const circleRadius = (span * span + drop * drop) / (2 * span)
  const circlePsiEnd = 2 * Math.atan(ratio)
  const circleDip = ratio > 1 ? circleRadius - drop : 0

  const circleTable = buildTimeTable(circleDtDs(circleRadius, g), Math.sqrt(circlePsiEnd))
  const parabolaTable = buildTimeTable(parabolaDtDs(span, drop, g), 1)
  const rampTime = rampTravelTime(span, drop, g)

  const times: Record<TrackKey, number> = {
    cycloid: cyc.cycloidTime,
    circle: circleTable.totalTime,
    parabola: parabolaTable.totalTime,
    ramp: rampTime,
  }
  const lengths: Record<TrackKey, number> = {
    cycloid: cyc.cycloidLength,
    circle: circleRadius * circlePsiEnd,
    parabola: parabolaArcLength(span, drop),
    ramp: Math.hypot(span, drop),
  }

  const made: RaceGeometry = {
    cycloid: cyc,
    circleRadius,
    circlePsiEnd,
    circleDip,
    times,
    lengths,
    clockDuration: Math.max(rampTime, cyc.tautochroneTime),
    circleTable,
    parabolaTable,
  }
  if (geometryCache.size > 64) geometryCache.clear()
  geometryCache.set(key, made)
  return made
}

/** Evaluate a point and Snell ratio v/sin φ along any of the four tracks at normalized parameter u ∈ [0, 1]. */
export function sampleTrackAt(geom: RaceGeometry, track: TrackKey, u: number, g = GRAVITY): TrackKinematics {
  const clamped = Math.min(1, Math.max(0, u))
  const { span, drop } = geom.cycloid
  if (track === 'cycloid') {
    return cycloidKinematics(geom.cycloid.radius, clamped * geom.cycloid.thetaEnd, clamped >= 1, g)
  }
  if (track === 'ramp') {
    const x = span * clamped, y = drop * clamped
    const sinPhi = span / Math.hypot(span, drop)
    const speed = Math.sqrt(2 * g * y)
    return { x, y, speed, sinPhi, snell: speed / sinPhi, arrived: clamped >= 1 }
  }
  if (track === 'parabola') {
    const x = span * clamped
    const y = drop * (2 * clamped - clamped * clamped)
    const dydx = ((2 * drop) / span) * (1 - clamped)
    const sinPhi = 1 / Math.sqrt(1 + dydx * dydx)
    const speed = Math.sqrt(Math.max(0, 2 * g * y))
    return { x, y, speed, sinPhi, snell: speed / sinPhi, arrived: clamped >= 1 }
  }
  // Circular arc: x(ψ) = Rc(1 − cos ψ), y(ψ) = Rc sin ψ.
  const psi = clamped * geom.circlePsiEnd
  const x = geom.circleRadius * (1 - Math.cos(psi))
  const y = geom.circleRadius * Math.sin(psi)
  const sinPhi = Math.sin(psi)
  const speed = Math.sqrt(Math.max(0, 2 * g * y))
  const snell = sinPhi > 1e-12 ? speed / sinPhi : Infinity
  return { x, y, speed, sinPhi, snell, arrived: clamped >= 1 }
}

/** Evaluate bead kinematics at elapsed physical time t (s) on any of the four tracks. */
export function beadAtTime(geom: RaceGeometry, track: TrackKey, time: number, g = GRAVITY): TrackKinematics {
  const t = Math.max(0, time)
  if (track === 'cycloid') {
    const arrived = t >= geom.times.cycloid
    const theta = arrived ? geom.cycloid.thetaEnd : t * Math.sqrt(g / geom.cycloid.radius)
    return cycloidKinematics(geom.cycloid.radius, theta, arrived, g)
  }
  if (track === 'ramp') {
    const arrived = t >= geom.times.ramp
    const frac = arrived ? 1 : t / geom.times.ramp
    return sampleTrackAt(geom, 'ramp', frac * frac, g)
  }
  if (track === 'parabola') {
    const arrived = t >= geom.times.parabola
    const s = arrived ? 1 : invertTimeTable(geom.parabolaTable, parabolaDtDs(geom.cycloid.span, geom.cycloid.drop, g), t)
    return sampleTrackAt(geom, 'parabola', s * s, g)
  }
  const arrived = t >= geom.times.circle
  const s = arrived ? Math.sqrt(geom.circlePsiEnd) : invertTimeTable(geom.circleTable, circleDtDs(geom.circleRadius, g), t)
  return sampleTrackAt(geom, 'circle', (s * s) / geom.circlePsiEnd, g)
}

/** Sample polyline points along one of the four tracks from start to finish. */
export function sampleTrackProfile(geom: RaceGeometry, track: TrackKey, count = 64): Point2[] {
  return Array.from({ length: count }, (_, i) => {
    const k = sampleTrackAt(geom, track, i / (count - 1))
    return { x: k.x, y: k.y }
  })
}

/**
 * Direct RK4 integration of a frictionless bead sliding on the cycloid in arc-length coordinate
 * s(θ) = −4 R cos(θ / 2), where d²s/dt² = −(g / (4 R)) s, used to cross-check the analytic
 * tautochrone solution independently.
 */
export function integrateTautochroneRK4(radius: number, releaseFraction: number, duration: number, steps = 400, g = GRAVITY): {
  s: number
  v: number
  theta: number
  point: Point2
  energyDrift: number
} {
  const clampedF = Math.min(1, Math.max(1e-4, releaseFraction))
  let s = -4 * radius * Math.sqrt(clampedF)
  let v = 0
  const accel = (pos: number) => -(g / (4 * radius)) * pos
  const energy0 = (g * s * s) / (8 * radius)
  const dt = duration / steps
  let maxDrift = 0
  for (let i = 0; i < steps; i++) {
    const k1s = v, k1v = accel(s)
    const k2s = v + 0.5 * dt * k1v, k2v = accel(s + 0.5 * dt * k1s)
    const k3s = v + 0.5 * dt * k2v, k3v = accel(s + 0.5 * dt * k2s)
    const k4s = v + dt * k3v, k4v = accel(s + dt * k3s)
    s += (dt / 6) * (k1s + 2 * k2s + 2 * k3s + k4s)
    v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
    const energy = 0.5 * v * v + (g * s * s) / (8 * radius)
    maxDrift = Math.max(maxDrift, Math.abs(energy - energy0))
  }
  const cosHalf = Math.max(-1, Math.min(1, -s / (4 * radius)))
  const theta = 2 * Math.acos(cosHalf)
  return { s, v, theta, point: cycloidPoint(radius, theta), energyDrift: maxDrift }
}

let cachedFrame: { key: string; frame: RaceFrame } | undefined

/**
 * Full Lab frame state for controls (ratio, release) and timeline fraction ∈ [0, 1].
 * Cached on its inputs so scene, readouts and plate share one fast calculation.
 */
export function raceFrame({ ratio, release }: LabControls, fraction: number): RaceFrame {
  const f = Math.min(1, Math.max(0, fraction))
  const key = `${ratio.toFixed(6)}|${release.toFixed(6)}|${f.toFixed(8)}`
  if (cachedFrame?.key === key) return cachedFrame.frame

  const geometry = raceGeometry(ratio)
  const time = f * geometry.clockDuration
  const frame: RaceFrame = {
    geometry,
    fraction: f,
    time,
    beads: {
      cycloid: beadAtTime(geometry, 'cycloid', time),
      circle: beadAtTime(geometry, 'circle', time),
      parabola: beadAtTime(geometry, 'parabola', time),
      ramp: beadAtTime(geometry, 'ramp', time),
    },
    tautochrone: tautochroneState(geometry.cycloid.radius, release, time),
  }
  cachedFrame = { key, frame }
  return frame
}
