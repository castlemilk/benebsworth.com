/**
 * Nyquist stability criterion, Cauchy's argument principle, and direct closed-loop pole verification
 * for three canonical single-input single-output transfer functions L(s) = K · N(s) / D(s).
 *
 * Conventions.
 * - Complex numbers are pairs [re, im]. Polynomials are stored in descending powers of s:
 *   [a_n, a_{n-1}, ..., a_0] represents a_n s^n + ... + a_0.
 * - Frequency ω is in rad/s. Gain K is dimensionless (strictly positive). Phase angles are in
 *   radians internally and degrees where a field ends in `Deg`. Gain margins in dB use 20 log10(GM).
 * - The Nyquist D-contour encloses the open right half-plane {Re(s) > 0} clockwise: it climbs the
 *   imaginary axis s = jω from ω = −∞ to +∞ and closes along a large right-hand semicircle R → ∞.
 *   All three plants are strictly proper (deg D > deg N) with no poles on jℝ, so the large semicircle
 *   maps to L(s) → 0 and contributes zero net phase change to 1 + L(s).
 * - Cauchy's argument principle on the clockwise D-contour gives
 *     N = −(1 / 2π) Δ_D arg(1 + L(s)) = Z − P   ⇒   Z = P + N,
 *   where P is the count of open-loop poles in {Re(s) > 0}, N is the count of clockwise encirclements
 *   of −1 + 0j by L(jω) (negative N means counter-clockwise encirclements), and Z is the count of
 *   closed-loop poles (roots of D(s) + K N(s) = 0) in {Re(s) > 0}.
 * - Closed-loop poles are found independently via the Durand-Kerner simultaneous root-finder on
 *   D(s) + K N(s) = 0 so Z_roots can be cross-checked directly against P + N.
 * - The 3D complex-plane display maps large radii |L| > R_0 through a smooth C¹ radial diffeomorphism
 *   centred at the origin that is the exact identity on |L| ≤ R_0 (preserving −1 + 0j, the unit circle,
 *   orientation, and winding number N identically while keeping all vertices finite and bounded).
 */

export type Complex = [number, number]
export type PlantId = 0 | 1 | 2

export type PlantSpec = {
  id: PlantId
  name: string
  shortName: string
  formula: string
  /** Open-loop right-half-plane pole count P. */
  P: number
  /** Numerator polynomial N(s) in descending powers of s (without K). */
  num: readonly number[]
  /** Denominator polynomial D(s) in descending powers of s. */
  den: readonly number[]
  /** Exact open-loop poles in the s-plane. */
  openLoopPoles: readonly Complex[]
  /** Positive critical gains K where L(jω) passes through −1 + 0j. */
  criticalGains: readonly number[]
}

export type PhaseCrossing = {
  omega: number
  real: number
  criticalGain: number
  /** +1 if Im L crosses from negative to positive (upward), −1 if downward, 0 at DC (ω = 0). */
  direction: 1 | -1 | 0
}

export type GainCrossing = {
  omega: number
  point: Complex
  /** Unwrapped phase angle in degrees (in (−360°, 0°] on the primary branches). */
  phaseDeg: number
  /** 180° + phaseDeg (positive indicates phase lead above −180°). */
  phaseMarginDeg: number
}

export type GainMarginInfo = {
  /** Standard ratio 1 / |L(jω_pc)| at the governing negative-real-axis crossing. */
  linear: number
  dB: number
  omega: number
  crossingReal: number
  /** For plants stabilised above a minimum gain, downward factor K / K_min (> 1 when above K_min). */
  lowerFactor: number | null
  /** For plants with an upper gain ceiling K_max, upward factor K_max / K (> 1 when below K_max). */
  upperFactor: number | null
  kind: 'lower-only' | 'upper-only' | 'window'
}

export type PhaseMarginInfo = {
  deg: number
  omega: number
  point: Complex
}

export type ContourSample = {
  fraction: number
  omega: number
  point: Complex
  onePlusL: Complex
  /** Cumulative unwrapped Δ arg(1 + L(jω)) from ω = −∞ to ω, in radians. */
  cumulativeAngleRad: number
}

export type NyquistControls = {
  gain: number
  plant: number
}

export type NyquistState = {
  plant: PlantSpec
  gain: number
  fraction: number
  /** Live signed cursor frequency ω(fraction) in rad/s. */
  omega: number
  cursor: Complex
  cursorOnePlusL: Complex
  /** Live swept angle Δ arg(1 + L(jω)) from ω = −∞ up to the cursor, in degrees. */
  cursorCumulativeDeg: number
  /** Open-loop RHP poles P. */
  P: number
  /** Unrounded −(1 / 2π) ∫ d arg(1 + L(jω)) from adaptive contour quadrature. */
  windingRaw: number
  /** Rounded clockwise encirclement count N of −1 + 0j. */
  N: number
  /** Nyquist prediction Z = P + N. */
  ZNyquist: number
  /** Independent roots of D(s) + K N(s) = 0 from Durand-Kerner iteration. */
  closedLoopPoles: Complex[]
  /** Strictly open RHP closed-loop poles (Re(s) > 1e−5). */
  ZRoots: number
  /** Poles sitting directly on the imaginary axis (|Re(s)| ≤ 1e−5). */
  imagAxisPoles: number
  /** True when the contour passes directly through −1 + 0j (marginal stability). */
  marginal: boolean
  /** True iff strictly stable (not marginal and ZRoots === 0). */
  stable: boolean
  /** Largest real part among all closed-loop poles (rad/s). */
  maxPoleReal: number
  phaseCrossings: PhaseCrossing[]
  gainCrossings: GainCrossing[]
  gainMargin: GainMarginInfo | null
  phaseMargin: PhaseMarginInfo | null
  /** Minimum Euclidean distance r_min = min_ω |1 + L(jω)| to the critical point −1 + 0j. */
  vectorMargin: number
  vectorMarginOmega: number
  /** Peak sensitivity M_s = 1 / r_min (Infinity on a marginal crossing). */
  sensitivityPeak: number
  /** Pre-sampled contour along ω ∈ (−∞, +∞) with cumulative winding angle. */
  samples: ContourSample[]
}

const TAU = 2 * Math.PI
const RAD_TO_DEG = 180 / Math.PI

/** Timeline frequency map parameters: ω(f) = OMEGA_SCALE · sinh(FREQ_SPAN · (2f − 1)). */
export const OMEGA_SCALE = 0.35
export const FREQ_SPAN = 8.0
export const LINEAR_RADIUS = 2.0
export const MAX_COMPRESSED_RADIUS = 3.0

/** Multiply two descending-power polynomials. */
export function polyMul(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(a.length + b.length - 1).fill(0)
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j]
  }
  return out
}

const CONDITIONAL_NUM = polyMul([3], polyMul([1, 1], [1, 1]))
const CONDITIONAL_DEN = polyMul(
  polyMul([1, 0.1], polyMul([1, 0.1], [1, 0.1])),
  [1, 2, 16],
)

export const PLANTS: readonly PlantSpec[] = [
  {
    id: 0,
    name: 'Open-loop unstable (P = 1)',
    shortName: 'Unstable P=1',
    formula: 'K(s+1) / ((s−1)(s+4))',
    P: 1,
    num: [1, 1],
    den: [1, 3, -4],
    openLoopPoles: [[1, 0], [-4, 0]],
    criticalGains: [4],
  },
  {
    id: 1,
    name: 'Conditionally stable (P = 0)',
    shortName: 'Conditional P=0',
    formula: '3K(s+1)² / ((s+0.1)³(s²+2s+16))',
    P: 0,
    num: CONDITIONAL_NUM,
    den: CONDITIONAL_DEN,
    openLoopPoles: [
      [-0.1, 0],
      [-0.1, 0],
      [-0.1, 0],
      [-1, Math.sqrt(15)],
      [-1, -Math.sqrt(15)],
    ],
    criticalGains: [0.11099395, 1.32070917, 8.60856863],
  },
  {
    id: 2,
    name: '3rd-order lag (P = 0)',
    shortName: '3rd-order lag P=0',
    formula: 'K / (s+1)³',
    P: 0,
    num: [1],
    den: [1, 3, 3, 1],
    openLoopPoles: [[-1, 0], [-1, 0], [-1, 0]],
    criticalGains: [8],
  },
] as const

export function plantOf(raw: number): PlantId {
  const rounded = Math.round(raw)
  if (rounded === 1) return 1
  if (rounded === 2) return 2
  return 0
}

/** Evaluate polynomial with descending real coefficients at complex s via Horner's method. */
export function evalPoly(coeffs: readonly number[], [re, im]: Complex): Complex {
  let r = 0
  let i = 0
  for (let k = 0; k < coeffs.length; k++) {
    const nr = r * re - i * im + coeffs[k]
    const ni = r * im + i * re
    r = nr
    i = ni
  }
  return [r, i]
}

export function complexDiv([ar, ai]: Complex, [br, bi]: Complex): Complex {
  const denom = br * br + bi * bi
  return [(ar * br + ai * bi) / denom, (ai * br - ar * bi) / denom]
}

/** Open-loop transfer function L(s) = K · N(s) / D(s). */
export function evalOpenLoop(plant: PlantSpec, gain: number, s: Complex): Complex {
  const n = evalPoly(plant.num, s)
  const d = evalPoly(plant.den, s)
  const [re, im] = complexDiv(n, d)
  return [gain * re, gain * im]
}

/** Closed-loop characteristic polynomial P_cl(s) = D(s) + K · N(s), descending powers. */
export function characteristicPoly(plant: PlantSpec, gain: number): number[] {
  const out = plant.den.slice()
  const offset = out.length - plant.num.length
  for (let i = 0; i < plant.num.length; i++) out[offset + i] += gain * plant.num[i]
  return out
}

/**
 * Simultaneous root-finding of a real polynomial in descending powers via Durand-Kerner iteration.
 * Roots are sorted by descending real part, then descending imaginary part.
 */
export function durandKernerRoots(coeffs: readonly number[]): Complex[] {
  let start = 0
  while (start < coeffs.length - 1 && Math.abs(coeffs[start]) < 1e-15) start++
  const n = coeffs.length - 1 - start
  if (n <= 0) return []
  const lead = coeffs[start]
  const p = coeffs.slice(start).map(c => c / lead)
  if (n === 1) return [[-p[1], 0]]
  if (n === 2) {
    const b = p[1]
    const c = p[2]
    const disc = b * b - 4 * c
    if (disc >= 0) {
      const sq = Math.sqrt(disc)
      const r1 = (-b + sq) / 2
      const r2 = (-b - sq) / 2
      return r1 >= r2 ? [[r1, 0], [r2, 0]] : [[r2, 0], [r1, 0]]
    }
    const sq = Math.sqrt(-disc) / 2
    return [[-b / 2, sq], [-b / 2, -sq]]
  }
  const maxTail = Math.max(1e-6, ...p.slice(1).map(Math.abs))
  const radius = Math.min(1 + maxTail, 4)
  const roots: Complex[] = Array.from({ length: n }, (_, k) => {
    const angle = (TAU * k) / n + 0.37123
    const rad = radius * (0.65 + 0.11 * k)
    return [rad * Math.cos(angle), rad * Math.sin(angle)]
  })
  for (let iter = 0; iter < 400; iter++) {
    let maxStep = 0
    for (let i = 0; i < n; i++) {
      const val = evalPoly(p, roots[i])
      let dr = 1
      let di = 0
      for (let j = 0; j < n; j++) {
        if (j === i) continue
        const xr = roots[i][0] - roots[j][0]
        const xi = roots[i][1] - roots[j][1]
        const ndr = dr * xr - di * xi
        const ndi = dr * xi + di * xr
        dr = ndr
        di = ndi
      }
      const denom = dr * dr + di * di
      if (denom < 1e-30) continue
      const qr = (val[0] * dr + val[1] * di) / denom
      const qi = (val[1] * dr - val[0] * di) / denom
      roots[i][0] -= qr
      roots[i][1] -= qi
      maxStep = Math.max(maxStep, Math.hypot(qr, qi))
    }
    if (maxStep < 1e-13) break
  }
  // Clean negligible imaginary roundoff on real roots.
  for (const r of roots) {
    if (Math.abs(r[1]) < 1e-10) r[1] = 0
  }
  roots.sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]))
  return roots
}

/**
 * Signed cursor frequency ω(fraction) ∈ [−80.7, +80.7] rad/s, symmetric about ω(0.5) = 0.
 * Its inverse asinh(ω / OMEGA_SCALE) / FREQ_SPAN maps linearly onto the 3D vertical tower.
 */
export function omegaFromFraction(fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  return OMEGA_SCALE * Math.sinh(FREQ_SPAN * (2 * f - 1))
}

export function fractionFromOmega(omega: number): number {
  const raw = 0.5 + Math.asinh(omega / OMEGA_SCALE) / (2 * FREQ_SPAN)
  return Math.min(1, Math.max(0, raw))
}

/**
 * Smooth C¹ radial diffeomorphism of ℂ onto {|z| < maxRadius}:
 * exact identity on |z| ≤ linearRadius (preserving −1 + 0j, the unit circle, orientation,
 * and every winding number around −1 + 0j) while compressing outer DC tails smoothly.
 */
export function compressComplex(
  [re, im]: Complex,
  linearRadius = LINEAR_RADIUS,
  maxRadius = MAX_COMPRESSED_RADIUS,
): Complex {
  const r = Math.hypot(re, im)
  if (r <= linearRadius || r < 1e-15) return [re, im]
  const span = maxRadius - linearRadius
  const compressed = linearRadius + span * Math.tanh((r - linearRadius) / span)
  const scale = compressed / r
  return [re * scale, im * scale]
}

/** Signed angle step Δ arg(z₂ / z₁) ∈ (−π, π]. */
function angleStep([r1, i1]: Complex, [r2, i2]: Complex): number {
  return Math.atan2(i2 * r1 - r2 * i1, r2 * r1 + i2 * i1)
}

/**
 * Adaptive Cauchy winding quadrature of 1 + L(jω) over the full Nyquist contour ω ∈ (−∞, +∞)
 * via ω = 1.5 tan(ψ), ψ ∈ [−π/2, +π/2].
 * Also tracks the closest Euclidean distance r_min = min_ω |1 + L(jω)| to the critical point.
 */
export function computeWinding(
  plant: PlantSpec,
  gain: number,
): { windingRaw: number; minDistance: number; minDistanceOmega: number } {
  const evalAtPsi = (psi: number): { z: Complex; omega: number } => {
    if (Math.abs(Math.abs(psi) - Math.PI / 2) < 1e-12) return { z: [1, 0], omega: psi > 0 ? 1e9 : -1e9 }
    const omega = 1.5 * Math.tan(psi)
    const [re, im] = evalOpenLoop(plant, gain, [0, omega])
    return { z: [1 + re, im], omega }
  }

  let totalAngle = 0
  let minDistance = Infinity
  let minDistanceOmega = 0

  const track = (z: Complex, omega: number) => {
    const d = Math.hypot(z[0], z[1])
    if (d < minDistance) {
      minDistance = d
      minDistanceOmega = Math.abs(omega)
    }
  }

  const integrateSegment = (a: number, b: number, za: Complex, zb: Complex, depth: number) => {
    const dth = angleStep(za, zb)
    if ((Math.abs(dth) < 0.08 && depth >= 1) || depth >= 16) {
      totalAngle += dth
      return
    }
    const mid = 0.5 * (a + b)
    const { z: zm, omega } = evalAtPsi(mid)
    track(zm, omega)
    if (Math.hypot(zm[0], zm[1]) < 1e-11) return
    integrateSegment(a, mid, za, zm, depth + 1)
    integrateSegment(mid, b, zm, zb, depth + 1)
  }

  const basePanels = 128
  for (let k = 0; k < basePanels; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / basePanels
    const b = -Math.PI / 2 + (Math.PI * (k + 1)) / basePanels
    const pa = evalAtPsi(a)
    const pb = evalAtPsi(b)
    track(pa.z, pa.omega)
    track(pb.z, pb.omega)
    integrateSegment(a, b, pa.z, pb.z, 0)
  }

  // Refine minDistance locally around minDistanceOmega with golden-section search.
  if (Number.isFinite(minDistanceOmega) && minDistanceOmega < 1e6) {
    const distAt = (w: number) => {
      const [re, im] = evalOpenLoop(plant, gain, [0, w])
      return Math.hypot(1 + re, im)
    }
    let lo = Math.max(0, minDistanceOmega === 0 ? 0 : minDistanceOmega * 0.85)
    let hi = minDistanceOmega === 0 ? 0.1 : minDistanceOmega * 1.15
    const phi = (Math.sqrt(5) - 1) / 2
    let c = hi - phi * (hi - lo)
    let d = lo + phi * (hi - lo)
    let fc = distAt(c)
    let fd = distAt(d)
    for (let i = 0; i < 40; i++) {
      if (fc < fd) {
        hi = d
        d = c
        fd = fc
        c = hi - phi * (hi - lo)
        fc = distAt(c)
      } else {
        lo = c
        c = d
        fc = fd
        d = lo + phi * (hi - lo)
        fd = distAt(d)
      }
    }
    const bestW = 0.5 * (lo + hi)
    const bestD = distAt(bestW)
    const dcD = distAt(0)
    if (dcD <= bestD && dcD < minDistance) {
      minDistance = dcD
      minDistanceOmega = 0
    } else if (bestD < minDistance) {
      minDistance = bestD
      minDistanceOmega = bestW
    }
  }

  return {
    windingRaw: -totalAngle / TAU,
    minDistance,
    minDistanceOmega: minDistanceOmega >= 1e8 ? Infinity : minDistanceOmega,
  }
}

/** Find all negative-real-axis crossings of L(jω) for ω ≥ 0. */
export function findPhaseCrossings(plant: PlantSpec, gain: number): PhaseCrossing[] {
  const crossings: PhaseCrossing[] = []
  const dc = evalOpenLoop(plant, gain, [0, 0])
  if (dc[0] < -1e-12 && Math.abs(dc[1]) < 1e-12) {
    crossings.push({ omega: 0, real: dc[0], criticalGain: -gain / dc[0], direction: 0 })
  }
  const steps = 800
  const logMin = -2.6
  const logMax = 2.2
  let prevW = 10 ** logMin
  let prev = evalOpenLoop(plant, gain, [0, prevW])
  for (let i = 1; i <= steps; i++) {
    const w = 10 ** (logMin + ((logMax - logMin) * i) / steps)
    const cur = evalOpenLoop(plant, gain, [0, w])
    if (prev[1] * cur[1] <= 0 && (prev[0] < 0 || cur[0] < 0)) {
      let lo = prevW
      let hi = w
      let flo = prev[1]
      for (let k = 0; k < 44; k++) {
        const mid = 0.5 * (lo + hi)
        const fmid = evalOpenLoop(plant, gain, [0, mid])[1]
        if (flo * fmid <= 0) hi = mid
        else {
          lo = mid
          flo = fmid
        }
      }
      const wm = 0.5 * (lo + hi)
      const pt = evalOpenLoop(plant, gain, [0, wm])
      if (pt[0] < -1e-12) {
        const direction: 1 | -1 = cur[1] > prev[1] ? 1 : -1
        crossings.push({ omega: wm, real: pt[0], criticalGain: -gain / pt[0], direction })
      }
    }
    prevW = w
    prev = cur
  }
  return crossings
}

/** Exact unwrapped phase ∠L(jω) in degrees for ω > 0, continuous from the DC phase. */
export function unwrappedPhaseDeg(plant: PlantSpec, omega: number): number {
  if (plant.id === 0) {
    // L₀(s) = K(s+1)/((s−1)(s+4)): DC phase is −180°.
    return (-Math.PI + 2 * Math.atan(omega) - Math.atan(omega / 4)) * RAD_TO_DEG
  }
  if (plant.id === 2) {
    // L₂(s) = K/(s+1)³: DC phase is 0°.
    return -3 * Math.atan(omega) * RAD_TO_DEG
  }
  // L₁(s) = 3K(s+1)² / ((s+0.1)³(s²+2s+16)): DC phase is 0°.
  const phNum = 2 * Math.atan(omega)
  const phTriple = 3 * Math.atan(omega / 0.1)
  const phQuad = Math.atan2(2 * omega, 16 - omega * omega)
  return (phNum - phTriple - phQuad) * RAD_TO_DEG
}

/** Find all unit-circle crossings |L(jω)| = 1 for ω > 0. */
export function findGainCrossings(plant: PlantSpec, gain: number): GainCrossing[] {
  const crossings: GainCrossing[] = []
  const steps = 800
  const logMin = -2.6
  const logMax = 2.4
  let prevW = 10 ** logMin
  let prevM = Math.hypot(...evalOpenLoop(plant, gain, [0, prevW])) - 1
  for (let i = 1; i <= steps; i++) {
    const w = 10 ** (logMin + ((logMax - logMin) * i) / steps)
    const m = Math.hypot(...evalOpenLoop(plant, gain, [0, w])) - 1
    if (prevM * m <= 0) {
      let lo = prevW
      let hi = w
      let flo = prevM
      for (let k = 0; k < 44; k++) {
        const mid = 0.5 * (lo + hi)
        const fmid = Math.hypot(...evalOpenLoop(plant, gain, [0, mid])) - 1
        if (flo * fmid <= 0) hi = mid
        else {
          lo = mid
          flo = fmid
        }
      }
      const wm = 0.5 * (lo + hi)
      const pt = evalOpenLoop(plant, gain, [0, wm])
      const phaseDeg = unwrappedPhaseDeg(plant, wm)
      crossings.push({
        omega: wm,
        point: pt,
        phaseDeg,
        phaseMarginDeg: 180 + phaseDeg,
      })
    }
    prevW = w
    prevM = m
  }
  return crossings
}

function summarizeGainMargin(plant: PlantSpec, gain: number, crossings: PhaseCrossing[]): GainMarginInfo | null {
  if (!crossings.length) return null
  if (plant.id === 0) {
    const c = crossings[0]
    const linear = 1 / Math.abs(c.real)
    return {
      linear,
      dB: 20 * Math.log10(linear),
      omega: c.omega,
      crossingReal: c.real,
      lowerFactor: gain / 4,
      upperFactor: null,
      kind: 'lower-only',
    }
  }
  if (plant.id === 2) {
    const c = crossings[0]
    const linear = 1 / Math.abs(c.real)
    return {
      linear,
      dB: 20 * Math.log10(linear),
      omega: c.omega,
      crossingReal: c.real,
      lowerFactor: null,
      upperFactor: 8 / gain,
      kind: 'upper-only',
    }
  }
  // Conditional plant (P = 0): crossings[1] governs lower stability edge K₂ ≈ 1.321,
  // crossings[2] governs upper stability edge K₃ ≈ 8.609.
  const lowEdge = crossings[1] ?? crossings[0]
  const highEdge = crossings[2] ?? crossings[crossings.length - 1]
  // Pick the crossing closest to −1 + 0j in log-ratio terms as the active governing crossing.
  const dLow = Math.abs(Math.log(Math.abs(lowEdge.real)))
  const dHigh = Math.abs(Math.log(Math.abs(highEdge.real)))
  const governing = gain < lowEdge.criticalGain ? lowEdge : dHigh <= dLow ? highEdge : lowEdge
  const linear = 1 / Math.abs(governing.real)
  return {
    linear,
    dB: 20 * Math.log10(linear),
    omega: governing.omega,
    crossingReal: governing.real,
    lowerFactor: gain / lowEdge.criticalGain,
    upperFactor: highEdge.criticalGain / gain,
    kind: 'window',
  }
}

function summarizePhaseMargin(crossings: GainCrossing[]): PhaseMarginInfo | null {
  if (!crossings.length) return null
  // Pick the crossing with smallest |phaseMarginDeg| (closest angular approach to −180°).
  let best = crossings[0]
  for (const c of crossings.slice(1)) {
    if (Math.abs(c.phaseMarginDeg) < Math.abs(best.phaseMarginDeg)) best = c
  }
  return { deg: best.phaseMarginDeg, omega: best.omega, point: best.point }
}

/**
 * Sample the full Nyquist contour over fraction ∈ [0, 1] with exact cumulative unwrapped
 * argument Δ arg(1 + L(jω)) computed from ω = −∞ via adaptive sub-stepping between samples.
 */
function sampleContour(plant: PlantSpec, gain: number, count = 200): ContourSample[] {
  const samples: ContourSample[] = []
  let cumulative = 0

  const stepAngle = (wA: number, wB: number, zA: Complex, zB: Complex, depth: number): number => {
    const dth = angleStep(zA, zB)
    if (Math.abs(dth) < 0.08 || depth >= 10) return dth
    const wM = 0.5 * (wA + wB)
    const [mr, mi] = evalOpenLoop(plant, gain, [0, wM])
    const zM: Complex = [1 + mr, mi]
    if (Math.hypot(zM[0], zM[1]) < 1e-10) return 0
    return stepAngle(wA, wM, zA, zM, depth + 1) + stepAngle(wM, wB, zM, zB, depth + 1)
  }

  // Tail from ω = −∞ (where 1 + L = 1) to ω(0).
  const wStart = omegaFromFraction(0)
  const pStart = evalOpenLoop(plant, gain, [0, wStart])
  const zStart: Complex = [1 + pStart[0], pStart[1]]
  cumulative += angleStep([1, 0], zStart)
  samples.push({ fraction: 0, omega: wStart, point: pStart, onePlusL: zStart, cumulativeAngleRad: cumulative })

  let prevW = wStart
  let prevZ = zStart
  for (let i = 1; i <= count; i++) {
    const fraction = i / count
    const omega = i * 2 === count ? 0 : omegaFromFraction(fraction)
    const point = evalOpenLoop(plant, gain, [0, omega])
    const onePlusL: Complex = [1 + point[0], point[1]]
    cumulative += stepAngle(prevW, omega, prevZ, onePlusL, 0)
    samples.push({ fraction, omega, point, onePlusL, cumulativeAngleRad: cumulative })
    prevW = omega
    prevZ = onePlusL
  }
  return samples
}

function interpolateCumulativeDeg(samples: ContourSample[], fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  const n = samples.length - 1
  const scaled = f * n
  const idx = Math.min(n - 1, Math.floor(scaled))
  const t = scaled - idx
  const rad = samples[idx].cumulativeAngleRad * (1 - t) + samples[idx + 1].cumulativeAngleRad * t
  return rad * RAD_TO_DEG
}

type BaseState = Omit<NyquistState, 'fraction' | 'omega' | 'cursor' | 'cursorOnePlusL' | 'cursorCumulativeDeg'>

let cachedBase: { key: string; base: BaseState } | undefined
let cachedFrame: { key: string; state: NyquistState } | undefined

function computeBase(plantId: PlantId, gain: number): BaseState {
  const key = `${plantId}|${gain.toFixed(6)}`
  if (cachedBase?.key === key) return cachedBase.base

  const plant = PLANTS[plantId]
  const charPoly = characteristicPoly(plant, gain)
  const closedLoopPoles = durandKernerRoots(charPoly)
  const imagAxisPoles = closedLoopPoles.filter(([re]) => Math.abs(re) <= 1e-5).length
  const ZRoots = closedLoopPoles.filter(([re]) => re > 1e-5).length
  const maxPoleReal = closedLoopPoles.reduce((max, [re]) => Math.max(max, re), -Infinity)

  const { windingRaw, minDistance, minDistanceOmega } = computeWinding(plant, gain)
  const marginal = minDistance < 1e-4 || imagAxisPoles > 0
  const N = marginal ? 0 : Math.round(windingRaw) + 0
  const ZNyquist = plant.P + N
  const stable = !marginal && ZRoots === 0

  const phaseCrossings = findPhaseCrossings(plant, gain)
  const gainCrossings = findGainCrossings(plant, gain)
  const gainMargin = summarizeGainMargin(plant, gain, phaseCrossings)
  const phaseMargin = summarizePhaseMargin(gainCrossings)
  const sensitivityPeak = minDistance > 1e-9 ? 1 / minDistance : Infinity
  const samples = sampleContour(plant, gain, 320)

  const base: BaseState = {
    plant,
    gain,
    P: plant.P,
    windingRaw,
    N,
    ZNyquist,
    closedLoopPoles,
    ZRoots,
    imagAxisPoles,
    marginal,
    stable,
    maxPoleReal,
    phaseCrossings,
    gainCrossings,
    gainMargin,
    phaseMargin,
    vectorMargin: minDistance,
    vectorMarginOmega: minDistanceOmega,
    sensitivityPeak,
    samples,
  }
  cachedBase = { key, base }
  return base
}

/**
 * Complete Lab state for a plant, loop gain K, and timeline fraction ∈ [0, 1].
 * Two-tier cache: heavy contour and polynomial root calculations cache on (plant, gain),
 * while the cursor frame caches on (plant, gain, fraction) so scene, readouts, and plate
 * share one calculation per frame.
 */
export function nyquistState({ gain, plant }: NyquistControls, fraction: number): NyquistState {
  const plantId = plantOf(plant)
  const f = Math.min(1, Math.max(0, fraction))
  const frameKey = `${plantId}|${gain.toFixed(6)}|${f.toFixed(6)}`
  if (cachedFrame?.key === frameKey) return cachedFrame.state

  const base = computeBase(plantId, gain)
  const omega = Math.abs(f - 0.5) < 1e-12 ? 0 : omegaFromFraction(f)
  const cursor = evalOpenLoop(base.plant, gain, [0, omega])
  const cursorOnePlusL: Complex = [1 + cursor[0], cursor[1]]
  const cursorCumulativeDeg = interpolateCumulativeDeg(base.samples, f)

  const state: NyquistState = {
    ...base,
    fraction: f,
    omega,
    cursor,
    cursorOnePlusL,
    cursorCumulativeDeg,
  }
  cachedFrame = { key: frameKey, state }
  return state
}
