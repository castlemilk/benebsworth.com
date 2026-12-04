/**
 * Twist, writhe and linking number of a closed elastic ribbon: the model behind the supercoiling Lab.
 *
 * Conventions used throughout this file.
 *
 * - Lengths are in units of the relaxed ring's radius R₀ = L/2π, so every curve has contour length 2π.
 * - Crossings are signed by the right-hand rule: the Gauss integrand is (r₁ − r₂)·(dr₁ × dr₂)/|r₁ − r₂|³,
 *   which makes the two strands of right-handed B-DNA link positively. Under-wound DNA has ΔLk < 0, and
 *   its writhe is negative: a right-handed interwound (plectonemic) superhelix.
 * - Twist is Tw = (1/2π)∮(u × u′)·T ds for a unit ribbon normal u ⟂ T; right-handed twist is positive.
 * - Energies are in units of E₀ = 2π²A/L, the bending energy of the relaxed circle, where A is the bending
 *   persistence length. The twist persistence length C enters only through the ratio C/A.
 */
import type { Vec3 } from '../types'

const TAU = 2 * Math.PI

/** B-DNA constants for the readouts: helical repeat, rise, and bending and twisting persistence lengths in nm. */
export const DNA = { basePairsPerTurn: 10.5, risePerBasePair: 0.34, bendPersistence: 50, twistPersistence: 100 } as const

/** Relaxed linking number Lk₀ = N/h of a ring of N base pairs. */
export const relaxedLinking = (basePairs: number) => basePairs / DNA.basePairsPerTurn

/** Superhelical density σ = ΔLk/Lk₀. */
export const superhelicalDensity = (deltaLk: number, basePairs: number) => deltaLk / relaxedLinking(basePairs)

/** E₀ = 2π²A/L in units of k_BT for a ring of N base pairs (A in nm, L = 0.34 nm × N). */
export const energyUnitKT = (basePairs: number) => 2 * Math.PI ** 2 * DNA.bendPersistence / (basePairs * DNA.risePerBasePair)

/** Radius R₀ = L/2π of the relaxed ring in nm. */
export const ringRadiusNm = (basePairs: number) => basePairs * DNA.risePerBasePair / TAU

/**
 * Michell (1889) and Zajac (1962): a twisted circular ring of an isotropic rod buckles out of its plane when
 * its excess linking number exceeds √3·A/C. `stiffnessRatio` is C/A.
 */
export const bucklingThreshold = (stiffnessRatio: number) => Math.sqrt(3) / stiffnessRatio

/** Largest node count and aspect ratio the tabulated landscape covers. */
export const MAX_NODES = 9
export const MAX_ASPECT = 40

const CAP_SHARPNESS = 3
const LIMB_BIAS = 0.3

/** A closed curve sampled at `count` parameter values; vectors are xyz-interleaved. */
export type LoopSample = {
  count: number
  /** Parameter step Δv; quadrature weights are speed × step. */
  step: number
  position: Float64Array
  /** dr/dv and d²r/dv², analytic. */
  velocity: Float64Array
  acceleration: Float64Array
  /** |dr/dv|. */
  speed: Float64Array
  /** Half the distance between the two limbs, in units of R₀. */
  halfWidth: number
  /** Half the end-to-end length along the superhelix axis, in units of R₀. */
  halfLength: number
}

/**
 * The two-parameter loop family. Start from a planar loop of aspect `aspect` (half-length ÷ half-width),
 *
 *   X(u) = (a − 1)·tanh(q cos u)/tanh q + cos u,   Y(u) = sin u,   q = 3(1 − 1/a),
 *
 * which is the unit circle at a = 1, an ellipse to first order in a − 1, and a round-capped capsule when
 * slender. Then wring it about its long axis: (X, Y) ↦ (X, Y cos φ, Y sin φ) with φ = (nπ/2)(X/a), so the two
 * limbs wind around each other through `nodes` = n half-turns (n crossings seen from the side). Positive n
 * is a right-handed interwinding and gives negative writhe. The wringing map is injective on the plane, so
 * the curve never meets itself. The result is rescaled to contour length 2π.
 *
 * The parameter is v, with u = v + 0.3 sin 2v so that samples are spread evenly along the limbs.
 */
export function sampleLoop(nodes: number, aspect: number, count: number): LoopSample {
  const stretch = aspect - 1
  const q = CAP_SHARPNESS * (1 - 1 / aspect)
  const flat = Math.abs(q) < 1e-9
  const gain = flat ? 1 : q / Math.tanh(q)
  const rate = nodes * Math.PI / (2 * aspect)
  const position = new Float64Array(3 * count), velocity = new Float64Array(3 * count), acceleration = new Float64Array(3 * count)
  const speed = new Float64Array(count)
  const step = TAU / count
  let length = 0
  for (let i = 0; i < count; i++) {
    const v = step * i
    const u = v + LIMB_BIAS * Math.sin(2 * v), u1 = 1 + 2 * LIMB_BIAS * Math.cos(2 * v), u2 = -4 * LIMB_BIAS * Math.sin(2 * v)
    const c = Math.cos(u), s = Math.sin(u)
    const th = Math.tanh(q * c), sech2 = 1 - th * th
    const f = flat ? c : th / Math.tanh(q)
    const f1 = -gain * s * sech2
    const f2 = -gain * (c * sech2 + 2 * q * s * s * sech2 * th)
    const x = stretch * f + c, x1 = stretch * f1 - s, x2 = stretch * f2 - c
    const phi = rate * x, cp = Math.cos(phi), sp = Math.sin(phi)
    // w = Y e^{iφ}: w′ = (a1 + i b1) e^{iφ}, w″ = (a2 + i b2) e^{iφ}, derivatives with respect to u.
    const a1 = c, b1 = rate * x1 * s
    const a2 = -s - rate * rate * x1 * x1 * s, b2 = rate * (x2 * s + 2 * x1 * c)
    const dx = x1, dy = a1 * cp - b1 * sp, dz = a1 * sp + b1 * cp
    const ddx = x2, ddy = a2 * cp - b2 * sp, ddz = a2 * sp + b2 * cp
    const k = 3 * i
    position[k] = x; position[k + 1] = s * cp; position[k + 2] = s * sp
    velocity[k] = dx * u1; velocity[k + 1] = dy * u1; velocity[k + 2] = dz * u1
    acceleration[k] = ddx * u1 * u1 + dx * u2; acceleration[k + 1] = ddy * u1 * u1 + dy * u2; acceleration[k + 2] = ddz * u1 * u1 + dz * u2
    speed[i] = Math.hypot(velocity[k], velocity[k + 1], velocity[k + 2])
    length += speed[i] * step
  }
  const scale = TAU / length
  for (let k = 0; k < 3 * count; k++) { position[k] *= scale; velocity[k] *= scale; acceleration[k] *= scale }
  for (let i = 0; i < count; i++) speed[i] *= scale
  return { count, step, position, velocity, acceleration, speed, halfWidth: scale, halfLength: aspect * scale }
}

/** Points of a sample as [x, y, z] triples. */
export function loopPoints(sample: LoopSample): Vec3[] {
  return Array.from({ length: sample.count }, (_, i) => [sample.position[3 * i], sample.position[3 * i + 1], sample.position[3 * i + 2]] as Vec3)
}

/** Bending energy (A/2)∮κ² ds in units of E₀, that is (1/2π)∮κ² ds at contour length 2π. A circle gives 1. */
export function bendingEnergy(sample: LoopSample): number {
  const { velocity: d, acceleration: a, speed, count, step } = sample
  let sum = 0
  for (let i = 0; i < count; i++) {
    const k = 3 * i
    const cx = d[k + 1] * a[k + 2] - d[k + 2] * a[k + 1], cy = d[k + 2] * a[k] - d[k] * a[k + 2], cz = d[k] * a[k + 1] - d[k + 1] * a[k]
    sum += (cx * cx + cy * cy + cz * cz) / speed[i] ** 5
  }
  return sum * step / TAU
}

/**
 * Writhe by the Gauss double integral Wr = (1/4π)∮∮ (r₁ − r₂)·(dr₁ × dr₂)/|r₁ − r₂|³ on the sample's own
 * nodes (trapezoid rule; the integrand vanishes on the diagonal, where it has a kink, so the error is O(h²)).
 */
export function writheIntegral(sample: LoopSample): number {
  const { position: p, velocity: d, count, step } = sample
  let sum = 0
  for (let i = 0; i < count; i++) {
    const a = 3 * i
    const px = p[a], py = p[a + 1], pz = p[a + 2], ax = d[a], ay = d[a + 1], az = d[a + 2]
    for (let j = i + 1; j < count; j++) {
      const b = 3 * j
      const rx = px - p[b], ry = py - p[b + 1], rz = pz - p[b + 2]
      const bx = d[b], by = d[b + 1], bz = d[b + 2]
      const r2 = rx * rx + ry * ry + rz * rz
      sum += (rx * (ay * bz - az * by) + ry * (az * bx - ax * bz) + rz * (ax * by - ay * bx)) / (r2 * Math.sqrt(r2))
    }
  }
  return sum * step * step / TAU
}

/** Writhe of the loop (n, a): the trapezoid sums at `count` and `count`/2 nodes, Richardson-extrapolated to O(h⁴). */
export function writhe(nodes: number, aspect: number, count = 256): number {
  return (4 * writheIntegral(sampleLoop(nodes, aspect, count)) - writheIntegral(sampleLoop(nodes, aspect, count / 2))) / 3
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec3): Vec3 | null => { const n = Math.hypot(a[0], a[1], a[2]); return n < 1e-14 ? null : [a[0] / n, a[1] / n, a[2] / n] }
const arcsin = (x: number) => Math.asin(Math.min(1, Math.max(-1, x)))

/**
 * The Gauss integral over two straight segments p1→p2 and p3→p4 in closed form: the signed solid angle
 * under which one segment sweeps past the other, as a sum of four arcsines (Klenin and Langowski 2000,
 * method 1a). Returned in steradians with the same sign convention as `writheIntegral`.
 */
export function segmentPairAngle(p1: Vec3, p2: Vec3, p3: Vec3, p4: Vec3): number {
  const r13 = sub(p3, p1), r14 = sub(p4, p1), r23 = sub(p3, p2), r24 = sub(p4, p2)
  const n1 = unit(cross(r13, r14)), n2 = unit(cross(r14, r24)), n3 = unit(cross(r24, r23)), n4 = unit(cross(r23, r13))
  if (!n1 || !n2 || !n3 || !n4) return 0
  const angle = arcsin(dot(n1, n2)) + arcsin(dot(n2, n3)) + arcsin(dot(n3, n4)) + arcsin(dot(n4, n1))
  return angle * Math.sign(dot(cross(sub(p4, p3), sub(p2, p1)), r13))
}

/** Exact writhe of a closed polygon: (1/2π) Σ over unordered segment pairs of the pair's solid angle. */
export function polygonWrithe(points: Vec3[]): number {
  const n = points.length
  let sum = 0
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue
    sum += segmentPairAngle(points[i], points[(i + 1) % n], points[j], points[(j + 1) % n])
  }
  return sum / TAU
}

/** Gauss linking number of two disjoint closed polygons, exact up to rounding: (1/4π) Σ over all segment pairs. */
export function polygonLinking(a: Vec3[], b: Vec3[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    sum += segmentPairAngle(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])
  }
  return sum / (2 * TAU)
}

export type Ribbon = {
  /** Unit ribbon direction u at each sample, perpendicular to the tangent, xyz-interleaved. */
  normal: Float64Array
  /** Tw = Θ/2π, where Θ is the total rotation of u against the rotation-minimising frame. */
  twist: number
  /** Angle in radians by which the rotation-minimising frame fails to close after one circuit. */
  holonomy: number
}

/**
 * Frame a sampled loop as a closed ribbon whose two edges link `linking` times.
 *
 * A rotation-minimising (Bishop) frame is carried once round the curve by the double-reflection method
 * (Wang et al. 2008); it comes back rotated by the holonomy angle. The ribbon direction then turns against
 * that frame at a uniform rate per unit length, by a total Θ = 2πm − holonomy, the only angles that close
 * the ribbon. The integer m is chosen as the one nearest `linking − writheValue`, so Tw = Θ/2π follows from
 * the frame and Tw + Wr = Lk is a result to be checked, not an input.
 */
export function closedRibbon(sample: LoopSample, linking: number, writheValue: number): Ribbon {
  const { position: p, velocity: d, speed, count } = sample
  const tangent = (i: number): Vec3 => [d[3 * i] / speed[i], d[3 * i + 1] / speed[i], d[3 * i + 2] / speed[i]]
  const point = (i: number): Vec3 => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]
  const frame = new Float64Array(3 * (count + 1))
  const t0 = tangent(0)
  // Start pointing into the loop along −x, made exactly perpendicular to the tangent.
  let b = unit(sub([-1, 0, 0], [-t0[0] * t0[0], -t0[0] * t0[1], -t0[0] * t0[2]])) as Vec3
  frame.set(b, 0)
  const arc = new Float64Array(count + 1)
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    const ti = tangent(i), tj = tangent(j)
    const v1 = sub(point(j), point(i)), c1 = dot(v1, v1)
    const bl: Vec3 = [b[0] - 2 * dot(v1, b) / c1 * v1[0], b[1] - 2 * dot(v1, b) / c1 * v1[1], b[2] - 2 * dot(v1, b) / c1 * v1[2]]
    const tl: Vec3 = [ti[0] - 2 * dot(v1, ti) / c1 * v1[0], ti[1] - 2 * dot(v1, ti) / c1 * v1[1], ti[2] - 2 * dot(v1, ti) / c1 * v1[2]]
    const v2 = sub(tj, tl), c2 = dot(v2, v2)
    b = c2 < 1e-28 ? bl : [bl[0] - 2 * dot(v2, bl) / c2 * v2[0], bl[1] - 2 * dot(v2, bl) / c2 * v2[1], bl[2] - 2 * dot(v2, bl) / c2 * v2[2]]
    frame.set(b, 3 * (i + 1))
    arc[i + 1] = arc[i] + 0.5 * (speed[i] + speed[j]) * sample.step
  }
  const b0: Vec3 = [frame[0], frame[1], frame[2]]
  const holonomy = Math.atan2(dot(cross(b0, b), t0), dot(b0, b))
  const turns = Math.round(linking - writheValue + holonomy / TAU)
  const total = TAU * turns - holonomy
  const normal = new Float64Array(3 * count)
  for (let i = 0; i < count; i++) {
    const angle = total * arc[i] / arc[count]
    const bi: Vec3 = [frame[3 * i], frame[3 * i + 1], frame[3 * i + 2]]
    const side = cross(tangent(i), bi)
    const ca = Math.cos(angle), sa = Math.sin(angle)
    normal[3 * i] = ca * bi[0] + sa * side[0]; normal[3 * i + 1] = ca * bi[1] + sa * side[1]; normal[3 * i + 2] = ca * bi[2] + sa * side[2]
  }
  return { normal, twist: total / TAU, holonomy }
}

/** The two edges r ± w·u of a ribbon of half-width `halfWidth`, optionally thinned to every `stride`-th sample. */
export function ribbonEdges(sample: LoopSample, ribbon: Ribbon, halfWidth: number, stride = 1): [Vec3[], Vec3[]] {
  const plus: Vec3[] = [], minus: Vec3[] = []
  for (let i = 0; i < sample.count; i += stride) {
    const k = 3 * i
    plus.push([sample.position[k] + halfWidth * ribbon.normal[k], sample.position[k + 1] + halfWidth * ribbon.normal[k + 1], sample.position[k + 2] + halfWidth * ribbon.normal[k + 2]])
    minus.push([sample.position[k] - halfWidth * ribbon.normal[k], sample.position[k + 1] - halfWidth * ribbon.normal[k + 1], sample.position[k + 2] - halfWidth * ribbon.normal[k + 2]])
  }
  return [plus, minus]
}

/**
 * Gauss linking integral of the two ribbon edges r ± w·u by the trapezoid rule on the sample's nodes, with
 * analytic edge tangents: e′ = r′ ± w[α′(T × u) − (u·T′)T], where α′ is the uniform rate at which u turns
 * against the rotation-minimising frame. The integrand is smooth, so the sum converges geometrically once
 * the node spacing is below the ribbon width. Returns a real number that should sit on an integer.
 */
export function ribbonLinking(sample: LoopSample, ribbon: Ribbon, halfWidth: number): number {
  const { position: p, velocity: d, acceleration: a, speed, count, step } = sample
  const plus = new Float64Array(6 * count), minus = new Float64Array(6 * count)
  for (let i = 0; i < count; i++) {
    const k = 3 * i, v = speed[i]
    const tx = d[k] / v, ty = d[k + 1] / v, tz = d[k + 2] / v
    const ux = ribbon.normal[k], uy = ribbon.normal[k + 1], uz = ribbon.normal[k + 2]
    // u·T′ with T′ = (r″ − (r″·T)T)/|r′|; u ⟂ T removes the second term.
    const turn = (ux * a[k] + uy * a[k + 1] + uz * a[k + 2]) / v
    const rate = ribbon.twist * v
    const wx = halfWidth * (rate * (ty * uz - tz * uy) - turn * tx)
    const wy = halfWidth * (rate * (tz * ux - tx * uz) - turn * ty)
    const wz = halfWidth * (rate * (tx * uy - ty * ux) - turn * tz)
    const m = 6 * i
    plus[m] = p[k] + halfWidth * ux; plus[m + 1] = p[k + 1] + halfWidth * uy; plus[m + 2] = p[k + 2] + halfWidth * uz
    plus[m + 3] = d[k] + wx; plus[m + 4] = d[k + 1] + wy; plus[m + 5] = d[k + 2] + wz
    minus[m] = p[k] - halfWidth * ux; minus[m + 1] = p[k + 1] - halfWidth * uy; minus[m + 2] = p[k + 2] - halfWidth * uz
    minus[m + 3] = d[k] - wx; minus[m + 4] = d[k + 1] - wy; minus[m + 5] = d[k + 2] - wz
  }
  let sum = 0
  for (let i = 0; i < 6 * count; i += 6) {
    const px = plus[i], py = plus[i + 1], pz = plus[i + 2], ax = plus[i + 3], ay = plus[i + 4], az = plus[i + 5]
    for (let j = 0; j < 6 * count; j += 6) {
      const rx = px - minus[j], ry = py - minus[j + 1], rz = pz - minus[j + 2]
      const bx = minus[j + 3], by = minus[j + 4], bz = minus[j + 5]
      const r2 = rx * rx + ry * ry + rz * rz
      sum += (rx * (ay * bz - az * by) + ry * (az * bx - ax * bz) + rz * (ax * by - ay * bx)) / (r2 * Math.sqrt(r2))
    }
  }
  return sum * step * step / (2 * TAU)
}

/** Total elastic energy in units of E₀: bending plus twisting, with ΔTw = ΔLk − Wr spread uniformly. */
export const elasticEnergy = (bending: number, writheValue: number, deltaLk: number, stiffnessRatio: number) =>
  bending + stiffnessRatio * (deltaLk - writheValue) ** 2

// ---------------------------------------------------------------------------------------------------------
// The energy landscape over the two shape coordinates, tabulated once and interpolated.

const NODE_STEP = 0.5
const ASPECT_RATIO = 1.2
const NODE_ROWS = Math.round(MAX_NODES / NODE_STEP) + 1
const ASPECT_COLUMNS = Math.ceil(Math.log(MAX_ASPECT) / Math.log(ASPECT_RATIO)) + 1

type ShapeTable = { flatRise: Float64Array; bendingRise: Float64Array; writheRate: Float64Array; halfWidth: Float64Array }
let shapeTable: ShapeTable | undefined

const richardson = (fine: number, coarse: number) => (4 * fine - coarse) / 3

/**
 * Second-order coefficients of the family at the relaxed circle, with e = a − 1:
 * b ≈ 1 + (9/8)e² + (3π²/8)n² and Wr ≈ −(3π/8)·e·n. The tests recover all three by finite differences.
 */
export const CIRCLE_EXPANSION = { ellipticity: 9 / 8, nodes: 3 * Math.PI ** 2 / 8, coupling: -3 * Math.PI / 8 } as const

/**
 * Rows n = −½ … MAX_NODES + ½ and columns ln a = −ln 1.2 … one step past MAX_ASPECT, so every cell has
 * neighbours. With e = a − 1, the table stores three slowly varying functions,
 *
 *   B(a) = (b(0, a) − 1)/e²,   β(n, a) = (b(n, a) − b(0, a))/n²,   Ω(n, a) = Wr(n, a)/(n·e),
 *
 * all finite at the circle and even in n. Writhe carries the factor e because a loop with a = 1 lies on a
 * sphere, and a spherical curve has no writhe. Factoring the leading powers out keeps the quadratic form at
 * the circle exact under interpolation, and that form decides where the ring buckles.
 */
function table(): ShapeTable {
  if (shapeTable) return shapeTable
  const rows = NODE_ROWS + 2, columns = ASPECT_COLUMNS + 2
  const flatRise = new Float64Array(columns)
  const bendingRise = new Float64Array(rows * columns), writheRate = new Float64Array(rows * columns), halfWidth = new Float64Array(rows * columns)
  const counts = (nodes: number) => nodes < 3.25 ? 128 : nodes < 6.25 ? 192 : 320
  for (let j = 0; j < columns; j++) {
    const aspect = ASPECT_RATIO ** (j - 1), e = aspect - 1, round = j === 1
    const flat = bendingEnergy(sampleLoop(0, aspect, 256))
    flatRise[j] = round ? CIRCLE_EXPANSION.ellipticity : (flat - 1) / (e * e)
    const rise = (nodes: number, count: number) => (bendingEnergy(sampleLoop(nodes, aspect, count)) - flat) / (nodes * nodes)
    // Ω at a = 1 is the a-derivative of Wr/n, by a central difference at steps 0.05 and 0.1.
    const rate = (nodes: number, count: number) => {
      if (!round) return writhe(nodes, aspect, count) / (nodes * e)
      const slope = (h: number) => (writhe(nodes, 1 + h, count) - writhe(nodes, 1 - h, count)) / (2 * h * nodes)
      return richardson(slope(0.05), slope(0.1))
    }
    for (let i = 0; i < rows; i++) {
      const nodes = Math.abs((i - 1) * NODE_STEP), k = i * columns + j
      halfWidth[k] = sampleLoop(nodes, aspect, 128).halfWidth
      if (nodes === 0) {
        // The n → 0 limits, extrapolated from n = 0.1 and 0.05; at the circle itself they are known exactly.
        bendingRise[k] = round ? CIRCLE_EXPANSION.nodes : richardson(rise(0.05, 128), rise(0.1, 128))
        writheRate[k] = round ? CIRCLE_EXPANSION.coupling : richardson(rate(0.05, 128), rate(0.1, 128))
      } else {
        bendingRise[k] = rise(nodes, counts(nodes))
        writheRate[k] = rate(nodes, counts(nodes))
      }
    }
  }
  shapeTable = { flatRise, bendingRise, writheRate, halfWidth }
  return shapeTable
}

const catmullRom = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))

const aspectCell = (aspect: number) => {
  const y = Math.min(ASPECT_COLUMNS - 1, Math.max(0, Math.log(aspect) / Math.log(ASPECT_RATIO)))
  const j = Math.min(ASPECT_COLUMNS - 2, Math.floor(y))
  return [j, y - j] as const
}

function interpolate(values: Float64Array, nodes: number, aspect: number): number {
  const columns = ASPECT_COLUMNS + 2
  const x = Math.min(NODE_ROWS - 1, Math.max(0, nodes / NODE_STEP))
  const i = Math.min(NODE_ROWS - 2, Math.floor(x))
  const [j, t] = aspectCell(aspect)
  const row = (r: number) => {
    const k = (i + r) * columns + j
    return catmullRom(values[k], values[k + 1], values[k + 2], values[k + 3], t)
  }
  return catmullRom(row(0), row(1), row(2), row(3), x - i)
}

/** Interpolated bending energy b(n, a) of the family, for 0 ≤ n ≤ MAX_NODES and 1 ≤ a ≤ MAX_ASPECT. */
export function shapeBending(nodes: number, aspect: number): number {
  const { flatRise, bendingRise } = table()
  const [j, t] = aspectCell(aspect)
  const e = aspect - 1
  return 1 + e * e * catmullRom(flatRise[j], flatRise[j + 1], flatRise[j + 2], flatRise[j + 3], t) + nodes * nodes * interpolate(bendingRise, nodes, aspect)
}
/** Interpolated writhe Wr(n, a) of the right-handed family (n ≥ 0, so Wr ≤ 0). */
export const shapeWrithe = (nodes: number, aspect: number) => nodes * (aspect - 1) * interpolate(table().writheRate, nodes, aspect)
/** Interpolated half-separation of the limbs, in units of R₀. */
export const shapeHalfWidth = (nodes: number, aspect: number) => interpolate(table().halfWidth, nodes, aspect)

const GOLDEN = (Math.sqrt(5) - 1) / 2
function goldenMinimum(fn: (x: number) => number, low: number, high: number, tolerance: number): number {
  let a = low, b = high
  let c = b - GOLDEN * (b - a), d = a + GOLDEN * (b - a)
  let fc = fn(c), fd = fn(d)
  while (b - a > tolerance) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - GOLDEN * (b - a); fc = fn(c) } else { a = c; c = d; fc = fd; d = a + GOLDEN * (b - a); fd = fn(d) }
  }
  return 0.5 * (a + b)
}

/** Scan a grid for the lowest value, then refine inside the bracketing cells. */
function scanMinimum(fn: (x: number) => number, low: number, high: number, cells: number, tolerance: number): number {
  let best = 0, bestValue = Infinity
  for (let i = 0; i <= cells; i++) {
    const value = fn(low + (high - low) * i / cells)
    if (value < bestValue) { bestValue = value; best = i }
  }
  const width = (high - low) / cells
  return goldenMinimum(fn, low + width * Math.max(0, best - 1), low + width * Math.min(cells, best + 1), tolerance)
}

/**
 * The aspect that minimises the energy at a fixed number of nodes, for an under-wound ring (pass |ΔLk|; the
 * over-wound case is its mirror image). `aspectCap` bounds the search from above.
 */
export function bestAspect(nodes: number, deltaLk: number, stiffnessRatio: number, aspectCap = MAX_ASPECT): number {
  const top = Math.log(Math.min(MAX_ASPECT, Math.max(1, aspectCap)))
  if (top <= 0 || nodes <= 0) return 1
  const wound = -Math.abs(deltaLk)
  const energy = (x: number) => elasticEnergy(shapeBending(nodes, Math.exp(x)), shapeWrithe(nodes, Math.exp(x)), wound, stiffnessRatio)
  return Math.exp(scanMinimum(energy, 0, top, 24, 1e-6))
}

export type Landscape = {
  /** Number of nodes at the energy minimum of the family; 0 means the flat circle wins. */
  nodes: number
  aspect: number
  /** Interpolated energy, bending and writhe at the minimum, for an under-wound ring (Wr ≤ 0). */
  energy: number
  bending: number
  writhe: number
  /** Energy of the flat circle with all of ΔLk as twist: 1 + (C/A)·ΔLk². */
  flatEnergy: number
  /** Profile over n at the best aspect for each n: nodes, aspect, bending, writhe, on a uniform grid. */
  profile: { nodes: number; aspect: number; bending: number; writhe: number; energy: number }[]
}

const landscapes = new Map<string, Landscape>()

/**
 * Minimise the elastic energy over both shape coordinates for |ΔLk| and C/A, with the aspect capped at
 * `aspectCap`. Results are for the under-wound sign; the over-wound ring is the mirror image, with Wr and
 * the handedness reversed and the same energies.
 */
export function landscape(deltaLk: number, stiffnessRatio: number, aspectCap = MAX_ASPECT): Landscape {
  const magnitude = Math.abs(deltaLk)
  const key = `${magnitude}|${stiffnessRatio}|${aspectCap}`
  const cached = landscapes.get(key)
  if (cached) return cached
  const at = (nodes: number) => {
    const aspect = bestAspect(nodes, magnitude, stiffnessRatio, aspectCap)
    const bending = shapeBending(nodes, aspect), writheValue = shapeWrithe(nodes, aspect)
    return { nodes, aspect, bending, writhe: writheValue, energy: elasticEnergy(bending, writheValue, -magnitude, stiffnessRatio) }
  }
  const cells = 36
  const profile = Array.from({ length: cells + 1 }, (_, i) => at(MAX_NODES * i / cells))
  let lowest = 0
  for (let i = 1; i <= cells; i++) if (profile[i].energy < profile[lowest].energy) lowest = i
  const width = MAX_NODES / cells
  let nodes = goldenMinimum(n => at(n).energy, width * Math.max(0, lowest - 1), width * Math.min(cells, lowest + 1), 1e-6)
  // Below Michell's threshold the circle is the minimum; an interpolated n under 0.05 there is table noise.
  const subcritical = stiffnessRatio * magnitude <= Math.sqrt(3) && nodes < 0.05
  if (nodes < 1e-3 || subcritical || at(nodes).energy >= profile[0].energy) nodes = 0
  const best = at(nodes)
  const result: Landscape = { ...best, flatEnergy: 1 + stiffnessRatio * magnitude * magnitude, profile }
  if (landscapes.size > 64) landscapes.clear()
  landscapes.set(key, result)
  return result
}

export type RibbonState = {
  nodes: number
  aspect: number
  sample: LoopSample
  ribbon: Ribbon
  /** Wr of this frame's curve by the Gauss double integral, and ΔTw of its ribbon from the frame. */
  writhe: number
  twist: number
  bending: number
  energy: number
}

/**
 * One fully evaluated frame: the loop with `nodes` half-turns at the given aspect, wound in the sense that
 * relieves `deltaLk` (right-handed for ΔLk ≤ 0), framed as a ribbon whose edges link `deltaLk` times.
 */
export function ribbonState(nodes: number, aspect: number, deltaLk: number, stiffnessRatio: number, count = 256): RibbonState {
  const signed = deltaLk > 0 ? -nodes : nodes
  const sample = sampleLoop(signed, aspect, count)
  const writheValue = (4 * writheIntegral(sample) - writheIntegral(sampleLoop(signed, aspect, count / 2))) / 3
  const ribbon = closedRibbon(sample, deltaLk, writheValue)
  const bending = bendingEnergy(sample)
  return { nodes, aspect, sample, ribbon, writhe: writheValue, twist: ribbon.twist, bending, energy: elasticEnergy(bending, writheValue, deltaLk, stiffnessRatio) }
}

// ---------------------------------------------------------------------------------------------------------
// The Lab's timeline: one path through the family for each setting of the controls.

/** How far past the energy minimum the timeline runs, in nodes. */
export const OVERSHOOT = 2.5
/** Ring used for the readouts in physical units: 1,050 bp, so Lk₀ = 100. */
export const RING_BASE_PAIRS = 1050
/** Samples per drawn and measured frame. */
export const FRAME_SAMPLES = 384

/** Largest curvature κ = |r′ × r″|/|r′|³ along a sampled loop, in units of 1/R₀. */
export function maxCurvature(sample: LoopSample): number {
  const { velocity: d, acceleration: a, speed, count } = sample
  let tightest = 0
  for (let i = 0; i < count; i++) {
    const k = 3 * i
    const cx = d[k + 1] * a[k + 2] - d[k + 2] * a[k + 1], cy = d[k + 2] * a[k] - d[k] * a[k + 2], cz = d[k] * a[k + 1] - d[k + 1] * a[k]
    tightest = Math.max(tightest, Math.hypot(cx, cy, cz) / speed[i] ** 3)
  }
  return tightest
}

/**
 * Drawn half-width of the ribbon in units of R₀. Three limits: an absolute cap for the open ring, half
 * the half-gap between the limbs so the two passes never overlap, and 0.85 of the tightest radius of curvature
 * so neither edge r ± w·u can fold back on itself (an edge is regular wherever w·κ < 1).
 */
export const ribbonHalfWidth = (sample: LoopSample) => Math.min(0.09, 0.5 * sample.halfWidth, 0.85 / maxCurvature(sample))

export type Frame = {
  state: RibbonState
  landscape: Landscape
  /** Node count at the far end of the timeline. */
  endNodes: number
  /** Gauss linking integral of the two drawn edges. */
  linking: number
}

/**
 * Timeline fraction → node count. The first half runs from the flat ring to the energy minimum n*, the
 * second half from n* to n* + OVERSHOOT, so fraction ½ is the minimum for every setting of the controls.
 */
export function timelineNodes(fraction: number, minimumNodes: number): number {
  const f = Math.min(1, Math.max(0, fraction))
  const end = Math.min(MAX_NODES, minimumNodes + OVERSHOOT)
  return f <= 0.5 ? 2 * f * minimumNodes : minimumNodes + (2 * f - 1) * (end - minimumNodes)
}

let lastFrame: { key: string; frame: Frame } | undefined

/** The frame at a timeline fraction: best aspect for its node count, fully measured. Memoises the last call. */
export function frameAt(deltaLk: number, stiffnessRatio: number, aspectCap: number, fraction: number): Frame {
  const key = `${deltaLk}|${stiffnessRatio}|${aspectCap}|${fraction}`
  if (lastFrame?.key === key) return lastFrame.frame
  const best = landscape(deltaLk, stiffnessRatio, aspectCap)
  const nodes = timelineNodes(fraction, best.nodes)
  const aspect = bestAspect(nodes, deltaLk, stiffnessRatio, aspectCap)
  const state = ribbonState(nodes, aspect, deltaLk, stiffnessRatio, FRAME_SAMPLES)
  const frame: Frame = {
    state, landscape: best, endNodes: Math.min(MAX_NODES, best.nodes + OVERSHOOT),
    linking: ribbonLinking(state.sample, state.ribbon, ribbonHalfWidth(state.sample)),
  }
  lastFrame = { key, frame }
  return frame
}
