/**
 * The Ewald construction for a cubic crystal in a monochromatic beam, and the rotation method.
 *
 * Conventions
 * - Lengths are in ångströms (Å), reciprocal lengths in Å⁻¹, angles in radians unless a name ends
 *   in `Degrees`.
 * - Crystallographer's wavevectors: |k| = 1/λ and G = (h, k, l)/a for a cubic cell of edge a. There
 *   is NO factor of 2π anywhere in this file.
 * - Lab frame, right-handed, matching the Lab's world axes: the incident beam travels along +x, so
 *   k_in = (1/λ, 0, 0). The reciprocal-lattice origin O is the lab origin. The Ewald sphere has
 *   radius 1/λ and centre C = −k_in = (−1/λ, 0, 0), so O is always on it, and a lattice point G on
 *   it gives the diffracted wavevector k_out = k_in + G = G − C, of the same length 1/λ.
 * - The crystal turns about +y, which is its c* axis, [001]. At rotation angle φ = 0 the a* axis
 *   points along the beam (+x) and b* along −z, so (a*, b*, c*) is right-handed. Positive φ is a
 *   right-handed turn about +y: anticlockwise seen from above.
 * - Excitation error s = |k_in + G| − 1/λ, the signed radial distance of a lattice point from the
 *   sphere, positive OUTSIDE it. (Electron-microscopy texts measure s along the foil normal and
 *   count it positive inside the sphere; only |s| is used here.) A reflection counts as excited
 *   when |s| ≤ tolerance. The tolerance is a model parameter standing for finite crystal size,
 *   mosaic spread and bandwidth. A perfect infinite crystal in a perfectly monochromatic beam has
 *   tolerance zero.
 * - Lattice centring only: P allows every hkl, I needs h + k + l even, F needs h, k, l all even or
 *   all odd. There are no structure factors, so every allowed reflection counts the same.
 */
import type { Vec3 } from '../types'

const TAU = 2 * Math.PI

/** Cu Kα1 and Mo Kα1 wavelengths in Å, rounded to four decimals from Deslattes et al. (2003). */
export const CU_K_ALPHA_1 = 1.5406
export const MO_K_ALPHA_1 = 0.7093

// SI constants: h, e and c are exact since 2019; the electron mass is the CODATA 2022 value.
const PLANCK = 6.62607015e-34
const ELEMENTARY_CHARGE = 1.602176634e-19
const ELECTRON_MASS = 9.1093837139e-31
const LIGHT_SPEED = 299792458

/** Relativistic de Broglie wavelength in Å of an electron accelerated through `volts`. */
export function electronWavelength(volts: number) {
  const energy = ELEMENTARY_CHARGE * volts
  const momentum = Math.sqrt(2 * ELECTRON_MASS * energy * (1 + energy / (2 * ELECTRON_MASS * LIGHT_SPEED ** 2)))
  return PLANCK / momentum * 1e10
}

export const CENTRINGS = ['P', 'I', 'F'] as const
export type Centring = typeof CENTRINGS[number]
/** Lattice points in the conventional cubic cell. Allowed hkl fill 1/n of the integer triples. */
export const LATTICE_POINTS_PER_CELL: Record<Centring, number> = { P: 1, I: 2, F: 4 }

/** Systematic absences of the lattice centring. Indices are integers and may be negative. */
export function isAllowed(h: number, k: number, l: number, centring: Centring) {
  if (centring === 'P') return true
  if (centring === 'I') return ((h + k + l) & 1) === 0
  return (h & 1) === (k & 1) && (k & 1) === (l & 1)
}

/** Interplanar spacing d = a/√(h² + k² + l²) in Å, taking the sum of squares `n2`. */
export const dSpacing = (a: number, n2: number) => a / Math.sqrt(n2)

/** Bragg angle θ from λ = 2d sin θ, in radians. NaN when λ > 2d and the reflection cannot occur. */
export const braggAngle = (lambda: number, d: number) => Math.asin(lambda / (2 * d))

/** Scattering angle 2θ in degrees for a cubic reflection, NaN beyond the limiting sphere. */
export const twoThetaDegrees = (a: number, lambda: number, n2: number) => 2 * braggAngle(lambda, dSpacing(a, n2)) * 360 / TAU

/** Reciprocal-lattice vector of hkl in the lab frame, in Å⁻¹, after the crystal has turned by φ. */
export function reciprocalVector(a: number, h: number, k: number, l: number, phi: number): Vec3 {
  const cos = Math.cos(phi), sin = Math.sin(phi)
  return [(h * cos - k * sin) / a, l / a, (-h * sin - k * cos) / a]
}

/** Diffracted wavevector k_out = k_in + G in Å⁻¹. Its length is 1/λ only when hkl is on the sphere. */
export function diffractedWavevector(a: number, lambda: number, h: number, k: number, l: number, phi: number): Vec3 {
  const [gx, gy, gz] = reciprocalVector(a, h, k, l, phi)
  return [1 / lambda + gx, gy, gz]
}

/**
 * Excitation error s = |k_in + G| − 1/λ in Å⁻¹, positive outside the sphere. Evaluated as
 * (G² + 2 k_in·G)/(|k_in + G| + 1/λ) so that a 40 Å⁻¹ electron sphere loses no digits.
 */
export function excitationError(a: number, lambda: number, h: number, k: number, l: number, phi: number) {
  const k0 = 1 / lambda
  const [gx, gy, gz] = reciprocalVector(a, h, k, l, phi)
  return (gx * gx + gy * gy + gz * gz + 2 * k0 * gx) / (Math.hypot(k0 + gx, gy, gz) + k0)
}

/** Angle between k_in and k_in + G, in radians: the scattering angle read off the construction. */
export function scatteringAngle(a: number, lambda: number, h: number, k: number, l: number, phi: number) {
  const [x, y, z] = diffractedWavevector(a, lambda, h, k, l, phi)
  return Math.atan2(Math.hypot(y, z), x)
}

const wrap = (angle: number) => ((angle % TAU) + TAU) % TAU

/**
 * Rotation angles in [0, 2π) at which hkl lies exactly on the sphere. In cylindrical coordinates
 * about the rotation axis, ξ = √(h² + k²)/a and ζ = l/a, the beam component of G is
 * ξ cos(φ + α) with α = atan2(k, h), and s = 0 needs cos(φ + α) = −λG²/(2ξ). That has two
 * solutions when (ξ − 1/λ)² + ζ² < 1/λ², one on the boundary and none outside.
 */
export function crossingAngles(a: number, lambda: number, h: number, k: number, l: number): number[] {
  const planar = h * h + k * k
  if (planar === 0) return []
  const cosine = -lambda * (planar + l * l) / (2 * a * Math.sqrt(planar))
  if (cosine < -1) return []
  const u = Math.acos(cosine), alpha = Math.atan2(k, h)
  return cosine === -1 ? [wrap(u - alpha)] : [wrap(u - alpha), wrap(-u - alpha)].sort((p, q) => p - q)
}

/** True when a full turn carries hkl through the sphere: the solid horn torus of the rotation method. */
export const inHornTorus = (a: number, lambda: number, h: number, k: number, l: number) =>
  lambda * (h * h + k * k + l * l) <= 2 * a * Math.sqrt(h * h + k * k)

/** Volume of that horn torus over the volume of the limiting sphere: 2π²/λ³ ÷ 32π/(3λ³). */
export const HORN_TORUS_FRACTION = 3 * Math.PI / 16

/**
 * Sub-intervals of the turn [0, 2π] during which |s| ≤ tolerance for hkl, in ascending order and
 * split where they wrap. From (1/λ ± τ)² = 1/λ² + G² + (2ξ/λ) cos(φ + α), solved for the cosine.
 */
export function excitedIntervals(a: number, lambda: number, h: number, k: number, l: number, tolerance: number): [number, number][] {
  const k0 = 1 / lambda, g2 = (h * h + k * k + l * l) / (a * a), xi = Math.sqrt(h * h + k * k) / a
  if (xi === 0) return Math.abs(Math.sqrt(k0 * k0 + g2) - k0) <= tolerance ? [[0, TAU]] : []
  const low = ((k0 - tolerance) ** 2 - k0 * k0 - g2) / (2 * k0 * xi)
  const high = ((k0 + tolerance) ** 2 - k0 * k0 - g2) / (2 * k0 * xi)
  if (low > 1 || high < -1) return []
  // Excited where uNear ≤ |φ + α| ≤ uFar (mod 2π).
  const uNear = Math.acos(Math.min(1, high)), uFar = Math.acos(Math.max(-1, low))
  if (uNear === 0 && uFar === Math.PI) return [[0, TAU]]
  const arcs: [number, number][] = uNear === 0 ? [[-uFar, uFar]] : uFar === Math.PI ? [[uNear, TAU - uNear]] : [[uNear, uFar], [-uFar, -uNear]]
  const alpha = Math.atan2(k, h)
  const intervals: [number, number][] = []
  for (const [from, to] of arcs) {
    const start = wrap(from - alpha), end = start + (to - from)
    if (end <= TAU) intervals.push([start, end])
    else intervals.push([start, TAU], [0, end - TAU])
  }
  return intervals.sort((p, q) => p[0] - q[0])
}

export type Reflection = { h: number; k: number; l: number; n2: number }

/**
 * Every allowed reflection with 0 < |G| ≤ gMax, sorted by h² + k² + l² and then with the larger
 * indices first, so 111 leads its family.
 */
export function enumerateReflections(a: number, gMax: number, centring: Centring): Reflection[] {
  const limit = (a * gMax) ** 2 * (1 + 1e-12)
  const top = Math.floor(Math.sqrt(limit))
  const list: Reflection[] = []
  for (let h = top; h >= -top; h--) for (let k = top; k >= -top; k--) for (let l = top; l >= -top; l--) {
    const n2 = h * h + k * k + l * l
    if (n2 > 0 && n2 <= limit && isAllowed(h, k, l, centring)) list.push({ h, k, l, n2 })
  }
  // Array.prototype.sort is stable, so the descending loop order survives inside each family.
  return list.sort((p, q) => p.n2 - q.n2)
}

/**
 * Exact number of allowed reflections with 0 < |G| ≤ gMax, by summing whole columns of l over the
 * disc of (h, k). It never builds the list, so it stays fast for the 10⁷ points an electron beam allows.
 */
export function countReflections(a: number, gMax: number, centring: Centring) {
  const limit = (a * gMax) ** 2 * (1 + 1e-12)
  const top = Math.floor(Math.sqrt(limit))
  let count = 0
  for (let h = -top; h <= top; h++) for (let k = -top; k <= top; k++) {
    const rest = limit - h * h - k * k
    if (rest < 0) continue
    const reach = Math.floor(Math.sqrt(rest))
    const evens = 2 * Math.floor(reach / 2) + 1, odds = 2 * Math.floor((reach + 1) / 2)
    if (centring === 'P') count += evens + odds
    else if (centring === 'I') count += ((h + k) & 1) === 0 ? evens : odds
    else if ((h & 1) === (k & 1)) count += (h & 1) === 0 ? evens : odds
  }
  return count - 1
}

/** Continuum estimate of the same count: ball volume (4/3)π gMax³ times a³/n points per Å⁻³. */
export const estimateReflections = (a: number, gMax: number, centring: Centring) =>
  4 / 3 * Math.PI * (a * gMax) ** 3 / LATTICE_POINTS_PER_CELL[centring]

/**
 * Expected number of excited reflections for a crystal held still at a random orientation. A
 * point at radius G is uniform on its sphere, and |s| ≤ τ confines it to a zone of axial width 2τ,
 * so by the hat-box theorem its chance is τ/G = τd. The zone is clipped at the poles for the few
 * points within τ of the origin or of the limiting sphere.
 */
export function expectedExcited(a: number, lambda: number, centring: Centring, tolerance: number) {
  const k0 = 1 / lambda
  let total = 0
  for (const { n2 } of enumerateReflections(a, 2 * k0 + tolerance, centring)) {
    const g = Math.sqrt(n2) / a
    // cos χ, with χ the angle between G and −k_in, at s = +τ and at s = −τ.
    const low = (k0 * k0 + g * g - (k0 + tolerance) ** 2) / (2 * k0 * g), high = (k0 * k0 + g * g - (k0 - tolerance) ** 2) / (2 * k0 * g)
    total += Math.max(0, Math.min(1, high) - Math.max(-1, low)) / 2
  }
  return total
}

export type Family = {
  /** h² + k² + l², shared by every reflection at this Bragg angle. */
  n2: number
  /** Distinct forms at this angle, largest index first, for example `511/333`. */
  forms: string
  /** Number of reflections at this angle. */
  multiplicity: number
  /** Ascending rotation angles at which each member is first excited. Shorter than `multiplicity` if some never are. */
  firstAngles: number[]
}

export type RotationRecord = {
  reflections: Reflection[]
  /** First angle in [0, 2π] at which each reflection is excited, Infinity if it never is. */
  firstAngle: number[]
  /** The finite entries of `firstAngle`, ascending. */
  sortedFirst: number[]
  families: Family[]
  /** Disjoint ascending intervals of the turn during which at least one reflection is excited. */
  litIntervals: [number, number][]
  /** Their total length over 2π. */
  litFraction: number
  /** Number of excited reflections averaged over the turn. */
  meanExcited: number
}

const records = new Map<string, RotationRecord>()

/**
 * One full turn about [001] for every allowed reflection out to gMax: when each is first excited,
 * the totals per Bragg angle and the part of the turn during which anything diffracts. Memoised on
 * its arguments because the Lab asks for it on every animation tick.
 */
export function rotationRecord(a: number, lambda: number, centring: Centring, tolerance: number, gMax: number): RotationRecord {
  const key = [a, lambda, centring, tolerance, gMax].join('|')
  const cached = records.get(key)
  if (cached) return cached
  const reflections = enumerateReflections(a, gMax, centring)
  const firstAngle: number[] = []
  const all: [number, number][] = []
  const families: Family[] = []
  let total = 0
  for (const { h, k, l, n2 } of reflections) {
    const intervals = excitedIntervals(a, lambda, h, k, l, tolerance)
    const first = intervals.length ? intervals[0][0] : Infinity
    firstAngle.push(first)
    for (const interval of intervals) { all.push(interval); total += interval[1] - interval[0] }
    let family = families[families.length - 1]
    if (!family || family.n2 !== n2) families.push(family = { n2, forms: '', multiplicity: 0, firstAngles: [] })
    family.multiplicity++
    if (first < Infinity) family.firstAngles.push(first)
    const form = [h, k, l].map(Math.abs).sort((p, q) => q - p).join(' ')
    if (!family.forms.split('/').includes(form)) family.forms += (family.forms ? '/' : '') + form
  }
  for (const family of families) {
    family.firstAngles.sort((p, q) => p - q)
    family.forms = family.forms.split('/').sort().reverse().map(form => /\d\d/.test(form) ? form : form.replaceAll(' ', '')).join('/')
  }
  all.sort((p, q) => p[0] - q[0])
  const litIntervals: [number, number][] = []
  for (const [start, end] of all) {
    const last = litIntervals[litIntervals.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else litIntervals.push([start, end])
  }
  const record: RotationRecord = {
    reflections, firstAngle, families, litIntervals,
    sortedFirst: firstAngle.filter(Number.isFinite).sort((p, q) => p - q),
    litFraction: litIntervals.reduce((sum, [start, end]) => sum + end - start, 0) / TAU,
    meanExcited: total / TAU,
  }
  if (records.size >= 12) records.delete(records.keys().next().value as string)
  records.set(key, record)
  return record
}

/** How many entries of an ascending list are ≤ φ: the reflections recorded by that angle. */
export function countUpTo(sorted: number[], phi: number) {
  let low = 0, high = sorted.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (sorted[mid] <= phi) low = mid + 1
    else high = mid
  }
  return low
}

/** Indices of the reflections excited at angle φ, plus the one closest to the sphere and its error. */
export function sphereState(reflections: Reflection[], a: number, lambda: number, tolerance: number, phi: number) {
  const k0 = 1 / lambda, cos = Math.cos(phi), sin = Math.sin(phi)
  const excited: number[] = []
  let nearest = -1, error = Infinity
  for (let i = 0; i < reflections.length; i++) {
    const { h, k, n2 } = reflections[i]
    const gx = (h * cos - k * sin) / a, g2 = n2 / (a * a)
    const s = (g2 + 2 * k0 * gx) / (Math.sqrt(k0 * k0 + g2 + 2 * k0 * gx) + k0)
    if (Math.abs(s) <= tolerance) excited.push(i)
    if (Math.abs(s) < Math.abs(error)) { nearest = i; error = s }
  }
  return { excited, nearest, error }
}

/** Miller indices as text: `111`, `11−1`, and spaced out once any index has two digits. */
export function formatIndices({ h, k, l }: Pick<Reflection, 'h' | 'k' | 'l'>) {
  const parts = [h, k, l].map(n => (n < 0 ? '−' : '') + Math.abs(n))
  return parts.join([h, k, l].some(n => Math.abs(n) > 9) ? ' ' : '')
}

/** Legendre: n is a sum of three squares unless n = 4^a (8b + 7). Those n have no cubic reflection at all. */
export function isSumOfThreeSquares(n: number) {
  let m = n
  while (m > 0 && m % 4 === 0) m /= 4
  return m % 8 !== 7
}

/** The Lab's radiation choices. Index 2 is the relativistic wavelength at 200 kV, 0.02508 Å. */
export const RADIATIONS = [
  { name: 'Cu Kα1', lambda: CU_K_ALPHA_1 },
  { name: 'Mo Kα1', lambda: MO_K_ALPHA_1 },
  { name: '200 kV electrons', lambda: electronWavelength(200e3) },
] as const

/**
 * Reflections are tracked out to the limiting sphere, radius 2/λ, or to this radius in Å⁻¹
 * (d = 1/3 Å) when the limiting sphere is larger. Of the three radiations only the electron beam
 * reaches the cap: its limiting sphere holds about 2.5 × 10⁷ copper reflections.
 */
export const TRACKING_LIMIT = 3

/**
 * Decode the Lab's numeric controls: `radiation` and `centring` are choice indices, `a` is in Å
 * and `tolerance` is in units of 10⁻³ Å⁻¹.
 */
export function experimentFrom({ radiation, centring, a, tolerance }: Record<string, number>) {
  const source = RADIATIONS[Math.min(RADIATIONS.length - 1, Math.max(0, Math.round(radiation)))]
  const lattice = CENTRINGS[Math.min(CENTRINGS.length - 1, Math.max(0, Math.round(centring)))]
  const tau = tolerance / 1000
  const gMax = Math.min(2 / source.lambda, TRACKING_LIMIT)
  return {
    source, lambda: source.lambda, centring: lattice, a, tolerance: tau, gMax,
    /** True when gMax is the limiting sphere itself, so the tracked set is the whole pattern. */
    complete: 2 / source.lambda <= TRACKING_LIMIT,
    record: rotationRecord(a, source.lambda, lattice, tau, gMax),
  }
}
