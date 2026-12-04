/**
 * A charged particle trapped in a centred dipole field: the Størmer problem and its three adiabatic clocks.
 *
 * Conventions
 * - Lengths are in Earth radii (R_E = 6371.2 km). L is the equatorial crossing distance of a field line,
 *   r = L cos²λ, with magnetic latitude λ measured from the dipole equator and positive north.
 * - Axes match the scene: +y is magnetic north, x and z span the equatorial plane. East longitude φ runs from +x
 *   toward −z, so a point at latitude λ and longitude φ sits at r (cos λ cos φ, sin λ, −cos λ sin φ).
 * - The dipole moment points south (−y): the field points north at the equator and into the Earth at the north pole.
 * - Pitch angle α is the angle between velocity and field, 0 to 90° by symmetry; α_eq is its value at the equator.
 * - Dimensionless dynamics: time in units of 1/Ω₀ with Ω₀ = |q| B₀ / (γ m) the gyrofrequency at the equatorial
 *   surface, field in units of B₀. Then dv/dτ = s v × b with s = sign(q), and the conserved speed is
 *   ε = p / (|q| B₀ R_E), the full-momentum gyroradius at the equatorial surface in Earth radii.
 * - `eta` = ε L² is the same gyroradius measured in the equatorial field of shell L, as a fraction of L. It is the
 *   small parameter of adiabatic theory: gyro, bounce and drift periods stand roughly as 1 : 1/η : 1/η².
 * - SI periods use the relativistic momentum; angles are radians unless a name ends in `Deg`.
 */

export const EARTH_RADIUS_M = 6.3712e6
/**
 * Equatorial surface field of the centred dipole, B₀ = 0.311 G: the textbook value, which matches the reference
 * field of about 1960. With it the drift constant below is 5288 s MeV, against the 5300 printed by Walt (1994).
 */
export const EQUATORIAL_SURFACE_FIELD_T = 3.11e-5
/** First-degree Gauss coefficients g₁⁰, g₁¹, h₁¹ of IGRF-13 at epoch 2020.0, in nT (Alken et al. 2021). */
export const IGRF13_DIPOLE_2020_NT = [-29404.8, -1450.9, 4652.5] as const
/** Equatorial surface field of the 2020 centred dipole, √(g₁⁰² + g₁¹² + h₁¹²): 2.98 × 10⁻⁵ T, 4% below the textbook value. */
export const EQUATORIAL_SURFACE_FIELD_2020_T = Math.hypot(...IGRF13_DIPOLE_2020_NT) * 1e-9
export const SPEED_OF_LIGHT = 299_792_458
export const PROTON_REST_MEV = 938.27208816
export const ELECTRON_REST_MEV = 0.51099895

export type Species = { name: string; restMeV: number; kineticMeV: number; sign: 1 | -1 }
/** The two reference particles of the lesson, one for each belt. */
export const REFERENCE_PARTICLES: { proton: Species; electron: Species } = {
  proton: { name: '10 MeV proton', restMeV: PROTON_REST_MEV, kineticMeV: 10, sign: 1 },
  electron: { name: '1 MeV electron', restMeV: ELECTRON_REST_MEV, kineticMeV: 1, sign: -1 },
}

const HALF_PI = Math.PI / 2

// ---------------------------------------------------------------------------------------------------------------
// Field geometry
// ---------------------------------------------------------------------------------------------------------------

/** B(λ)/B_eq along a dipole field line: √(1 + 3 sin²λ) / cos⁶λ. */
export function fieldRatio(latitude: number) {
  const s = Math.sin(latitude), c = Math.cos(latitude)
  return Math.sqrt(1 + 3 * s * s) / c ** 6
}

/** ln(B(λ)/B_eq), written with log1p so differences between nearby latitudes keep their precision. */
const logFieldRatio = (sinSquared: number) => 0.5 * Math.log1p(3 * sinSquared) - 3 * Math.log1p(-sinSquared)

/**
 * Mirror latitude from the first invariant: sin²α_eq = B_eq / B(λ_m) = cos⁶λ_m / √(1 + 3 sin²λ_m).
 * The right-hand side falls monotonically from 1 at the equator to 0 at the pole, so bisection is safe.
 */
export function mirrorLatitude(equatorialPitch: number) {
  const target = Math.sin(equatorialPitch) ** 2
  if (target >= 1) return 0
  if (target <= 0) return HALF_PI
  let low = 0, high = HALF_PI
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (low + high)
    if (1 / fieldRatio(mid) > target) low = mid
    else high = mid
  }
  return 0.5 * (low + high)
}

/** Inverse of `mirrorLatitude`: the equatorial pitch angle that mirrors at latitude λ. */
export const pitchForMirrorLatitude = (latitude: number) => Math.asin(1 / Math.sqrt(fieldRatio(latitude)))

/** Latitude at which the field line of shell L meets the sphere of radius `radius` (Earth radii): cos²λ = radius / L. */
export const footLatitude = (shell: number, radius = 1) => Math.acos(Math.sqrt(Math.min(1, radius / shell)))

/**
 * Equatorial loss-cone half-angle: particles with α_eq below it mirror at or below `radius`.
 * At the surface (radius 1) this is the closed form sin²α_lc = 1 / √(4L⁶ − 3L⁵).
 */
export function lossConeAngle(shell: number, radius = 1) {
  const x = Math.min(1, radius / shell)
  return Math.asin(Math.sqrt(x ** 3 / Math.sqrt(4 - 3 * x)))
}

/** The dimensionless dipole field b = [3 (m̂·r̂) r̂ − m̂] / r³ with m̂ = −ŷ; |b| = 1 at the equatorial surface. */
export function dipoleField(x: number, y: number, z: number): [number, number, number] {
  const r2 = x * x + y * y + z * z
  const r5 = r2 * r2 * Math.sqrt(r2)
  return [-3 * x * y / r5, (r2 - 3 * y * y) / r5, -3 * z * y / r5]
}

/** |b| = √(1 + 3 sin²λ) / r³ without building the vector. */
export const dipoleStrength = (x: number, y: number, z: number) => {
  const r2 = x * x + y * y + z * z
  return Math.sqrt(r2 + 3 * y * y) / (r2 * r2)
}

/**
 * Eastward component of the gradient-curvature drift velocity at a point, for a particle with parallel and
 * perpendicular speeds squared `parallel2` and `perpendicular2` (same dimensionless units as v):
 * u_φ = −s (v∥² + ½ v⊥²) / (|b| R_c), with 1/R_c = 3 cos λ (1 + sin²λ) / [r (1 + 3 sin²λ)^{3/2}] for a dipole.
 * The field is curl-free, so the gradient and curvature drifts share this one direction: west for positive charge.
 */
export function driftSpeedEast(x: number, y: number, z: number, parallel2: number, perpendicular2: number, sign: number) {
  const r2 = x * x + y * y + z * z
  const s2 = y * y / r2
  return -sign * (parallel2 + 0.5 * perpendicular2) * 3 * r2 * Math.sqrt(1 - s2) * (1 + s2) / (1 + 3 * s2) ** 2
}

// ---------------------------------------------------------------------------------------------------------------
// Bounce-averaged integrals
// ---------------------------------------------------------------------------------------------------------------

/** Gauss–Legendre nodes and weights on [0, 1], by Newton iteration on P_n. */
function gaussLegendre(n: number) {
  const nodes: number[] = [], weights: number[] = []
  for (let i = 0; i < n; i++) {
    let x = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), slope = 1
    for (let iteration = 0; iteration < 50; iteration++) {
      let p0 = 1, p1 = x
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * x * p1 - (k - 1) * p0) / k]
      slope = n * (x * p1 - p0) / (x * x - 1)
      const step = p1 / slope
      x -= step
      if (Math.abs(step) < 1e-15) break
    }
    nodes.push(0.5 * (x + 1))
    weights.push(1 / ((1 - x * x) * slope * slope))
  }
  return { nodes, weights }
}
const QUADRATURE = gaussLegendre(48)

type BounceIntegrals = { bounce: number; drift: number; gyration: number }
const integralCache = new Map<number, BounceIntegrals>()

/**
 * The three quarter-bounce integrals of a dipole, as functions of the equatorial pitch angle:
 *
 *   T(α) = ∫₀^{λm} cos λ √(1 + 3 sin²λ) / √(1 − B/B_m) dλ                  bounce period = 4 L R_E T / v
 *   D(α) = ∫₀^{λm} cos³λ (1 + sin²λ) (1 − B/2B_m) / [(1 + 3 sin²λ)^{3/2} √(1 − B/B_m)] dλ
 *                                                    bounce-averaged drift rate = 3 L γ m v² D / (q B₀ R_E² T)
 *   G(α) = ∫₀^{λm} (B/B_eq) cos λ √(1 + 3 sin²λ) / √(1 − B/B_m) dλ          gyrations per bounce = 2 G / (π η)
 *
 * The substitution λ = λ_m sin θ removes the inverse-square-root singularity at the mirror point, leaving a smooth
 * integrand for 48-point Gauss–Legendre. Limits: T(90°) = π√2/6, D(90°) = T/2, T(0) = 1 + ln(2 + √3)/(2√3).
 */
export function bounceIntegrals(equatorialPitch: number): BounceIntegrals {
  const cached = integralCache.get(equatorialPitch)
  if (cached) return cached
  const mirror = mirrorLatitude(equatorialPitch)
  let result: BounceIntegrals
  if (mirror < 1e-9) {
    const limit = Math.PI * Math.SQRT2 / 6
    result = { bounce: limit, drift: limit / 2, gyration: limit }
  } else {
    const sinMirror = Math.sin(mirror) ** 2
    const logMirror = logFieldRatio(sinMirror)
    let bounce = 0, drift = 0, gyration = 0
    for (let i = 0; i < QUADRATURE.nodes.length; i++) {
      const theta = HALF_PI * QUADRATURE.nodes[i]
      const latitude = mirror * Math.sin(theta)
      const s2 = Math.sin(latitude) ** 2, c = Math.cos(latitude)
      const ratioToMirror = Math.exp(logFieldRatio(s2) - logMirror)
      const parallel = Math.sqrt(-Math.expm1(logFieldRatio(s2) - logMirror))
      const jacobian = HALF_PI * QUADRATURE.weights[i] * mirror * Math.cos(theta) / parallel
      const arc = c * Math.sqrt(1 + 3 * s2)
      bounce += jacobian * arc
      drift += jacobian * c ** 3 * (1 + s2) * (1 - 0.5 * ratioToMirror) / (1 + 3 * s2) ** 1.5
      gyration += jacobian * arc * Math.exp(logFieldRatio(s2))
    }
    result = { bounce, drift, gyration }
  }
  if (integralCache.size > 512) integralCache.clear()
  integralCache.set(equatorialPitch, result)
  return result
}

/** Exact end points of T: T(0) is the equator-to-pole arc length of a field line in units of L; T(90°) is the small-oscillation limit. */
export const BOUNCE_INTEGRAL_AT_0 = 1 + Math.log(2 + Math.sqrt(3)) / (2 * Math.sqrt(3))
export const BOUNCE_INTEGRAL_AT_90 = Math.PI * Math.SQRT2 / 6

/** Hamlin, Karplus, Vik & Watson (1961): T ≈ 1.30 − 0.56 sin α, and drift factor D/T ≈ 0.35 + 0.15 sin α. */
export const hamlinBounce = (equatorialPitch: number) => 1.30 - 0.56 * Math.sin(equatorialPitch)
export const hamlinDriftRatio = (equatorialPitch: number) => 0.35 + 0.15 * Math.sin(equatorialPitch)

// ---------------------------------------------------------------------------------------------------------------
// A real particle: kinematics and the three periods in seconds
// ---------------------------------------------------------------------------------------------------------------

/** Relativistic kinematics from rest energy and kinetic energy in MeV. */
export function kinematics(restMeV: number, kineticMeV: number) {
  const totalMeV = restMeV + kineticMeV
  const momentumMeV = Math.sqrt(kineticMeV * (kineticMeV + 2 * restMeV))
  return { gamma: totalMeV / restMeV, beta: momentumMeV / totalMeV, momentumMeV, totalMeV }
}

/** Størmer's parameter ε = p / (|q| B₀ R_E) for a singly charged particle: gyroradius at the equatorial surface in R_E. */
export const stormerEpsilon = (species: Species) =>
  kinematics(species.restMeV, species.kineticMeV).momentumMeV * 1e6 / (SPEED_OF_LIGHT * EQUATORIAL_SURFACE_FIELD_T * EARTH_RADIUS_M)

/** η = ε L²: the full-momentum gyroradius in the equatorial field of shell L, as a fraction of L. */
export const adiabaticity = (species: Species, shell: number) => stormerEpsilon(species) * shell * shell

export type Periods = { gyro: number; bounce: number; drift: number }

/**
 * Gyration, bounce and drift periods in seconds for a singly charged particle on shell L.
 * gyro = 2π γ m L³ / (|q| B₀) at the equator; bounce = 4 L R_E T(α) / v;
 * drift = 2π |q| B₀ R_E² T / (3 L γ m v² D). Protons drift west, electrons east.
 */
export function periods(species: Species, shell: number, equatorialPitch: number): Periods {
  const { beta, momentumMeV, totalMeV } = kinematics(species.restMeV, species.kineticMeV)
  const { bounce, drift } = bounceIntegrals(equatorialPitch)
  const surfaceGyrofrequency = EQUATORIAL_SURFACE_FIELD_T * SPEED_OF_LIGHT ** 2 / (totalMeV * 1e6)
  return {
    gyro: 2 * Math.PI * shell ** 3 / surfaceGyrofrequency,
    bounce: 4 * shell * EARTH_RADIUS_M * bounce / (beta * SPEED_OF_LIGHT),
    drift: 2 * Math.PI * EQUATORIAL_SURFACE_FIELD_T * EARTH_RADIUS_M ** 2 * bounce / (3 * shell * momentumMeV * 1e6 * beta * drift),
  }
}

/** Turns of the gyration in one full bounce, 2 G(α) / (π η), and bounces in one drift orbit, π / (6 η D(α)). */
export const gyrationsPerBounce = (equatorialPitch: number, eta: number) => 2 * bounceIntegrals(equatorialPitch).gyration / (Math.PI * eta)
export const bouncesPerDrift = (equatorialPitch: number, eta: number) => Math.PI / (6 * eta * bounceIntegrals(equatorialPitch).drift)

/** Dimensionless twins of the periods, in units of 1/Ω₀, for a particle with adiabaticity η on shell L. */
export function dimensionlessPeriods(shell: number, equatorialPitch: number, eta: number): Periods {
  const { bounce, drift } = bounceIntegrals(equatorialPitch)
  const epsilon = eta / (shell * shell)
  return {
    gyro: 2 * Math.PI * shell ** 3,
    bounce: 4 * shell * bounce / epsilon,
    drift: 2 * Math.PI * bounce / (3 * shell * epsilon * epsilon * drift),
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Full orbit: Boris pusher in the dimensionless dipole
// ---------------------------------------------------------------------------------------------------------------

export type OrbitInput = {
  /** L shell of the launch guiding centre, Earth radii. */
  shell: number
  /** Equatorial pitch angle, radians. */
  pitch: number
  /** Sign of the charge. */
  sign: 1 | -1
  /** η = ε L², the drawn gyroradius as a fraction of L. */
  eta: number
  /** Run length in guiding-centre bounce periods. */
  bounces?: number
  /** East longitude of the launch guiding centre, radians. */
  startLongitude?: number
  /** Gyrophase at launch, radians, measured from the outward radial direction toward east. */
  gyrophase?: number
  /** Gyro-angle advanced per step, radians. Raised automatically if the run would exceed `maxSteps`. */
  stepAngle?: number
  maxSteps?: number
}

export type OrbitEnd = 'runs' | 'lost' | 'escaped'

export type Orbit = {
  input: Required<OrbitInput>
  /** Number of steps taken; every array holds `steps + 1` samples. */
  steps: number
  /** Time in units of 1/Ω₀. */
  time: Float64Array
  /** Particle position, Earth radii, packed xyz. */
  position: Float64Array
  /** First-order guiding-centre latitude and unwrapped east longitude, radians. */
  latitude: Float64Array
  longitude: Float64Array
  /** First-order magnetic moment μ ∝ |v⊥ − u_drift|²/|b| at the particle; the launch value is close to sin²α L³ ε². */
  moment: Float64Array
  /** Intended run length and the guiding-centre bounce period, units of 1/Ω₀. */
  duration: number
  bouncePeriod: number
  end: OrbitEnd
  /** Time at which the run stopped. Equals `duration` when the particle stays trapped. */
  endTime: number
  /** Gyro-angle per step actually used, radians. */
  stepAngle: number
  /** max |v| / ε − 1 over the run: the Boris rotation should hold this at round-off. */
  speedDrift: number
  /** max |p_φ − p_φ(0)| / |p_φ(0)| for the canonical angular momentum about the dipole axis. */
  canonicalDrift: number
  /** Half the peak-to-peak range of the gyro-averaged μ, divided by its mean. */
  momentSpread: number
  /**
   * |latitude| of the guiding centre at each completed turning point, in order: the largest excursion between
   * successive equator crossings. Empty when the particle is absorbed before its first return, or never leaves the equator.
   */
  turningLatitudes: number[]
}

export const DEFAULT_BOUNCES = 4
export const DEFAULT_STEP_ANGLE = 0.1
export const DEFAULT_MAX_STEPS = 40_000
/** The run stops as "escaped" beyond this multiple of L: the Størmer trapping region has opened. */
export const ESCAPE_FACTOR = 1.2

/** Canonical angular momentum about the dipole axis, p_φ = (r × (v + s A))·ŷ with A = (−z, 0, x)/r³. */
export function canonicalMomentum(x: number, y: number, z: number, vx: number, vz: number, sign: number) {
  const r = Math.sqrt(x * x + y * y + z * z)
  return z * vx - x * vz - sign * (x * x + z * z) / r ** 3
}

/**
 * Launch a particle whose guiding centre starts on the equator of shell L and integrate it with the Boris
 * scheme in drift–rotate–drift form. The step is dτ = θ/|b|, so every step turns the velocity through the same
 * gyro-angle whether the particle is at the equator or deep in a mirror point. The rotation preserves |v| exactly.
 * The run stops at the surface (r ≤ 1, "lost"), beyond 1.2 L ("escaped") or after `bounces` guiding-centre bounce
 * periods; the final step is shortened to land on that time.
 */
export function integrateOrbit(raw: OrbitInput): Orbit {
  const input: Required<OrbitInput> = {
    bounces: DEFAULT_BOUNCES, startLongitude: 0, gyrophase: 0, stepAngle: DEFAULT_STEP_ANGLE, maxSteps: DEFAULT_MAX_STEPS, ...raw,
  }
  const { shell, pitch, sign, eta } = input
  const epsilon = eta / (shell * shell)
  const integrals = bounceIntegrals(pitch)
  const bouncePeriod = 4 * shell * integrals.bounce / epsilon
  const duration = input.bounces * bouncePeriod
  // Total gyro-angle of the run, from the G integral, sets the step so the arrays cannot overflow.
  const totalAngle = input.bounces * 4 * integrals.gyration / eta
  const stepAngle = Math.max(input.stepAngle, 1.15 * totalAngle / input.maxSteps)
  const capacity = input.maxSteps + 1

  const time = new Float64Array(capacity), position = new Float64Array(3 * capacity)
  const latitude = new Float64Array(capacity), longitude = new Float64Array(capacity), moment = new Float64Array(capacity)

  // Launch: guiding centre on the equator, velocity at pitch angle α to the northward field.
  const cosLongitude = Math.cos(input.startLongitude), sinLongitude = Math.sin(input.startLongitude)
  const radial = [cosLongitude, 0, -sinLongitude], east = [-sinLongitude, 0, -cosLongitude]
  const perpendicular = epsilon * Math.sin(pitch), cosPhase = Math.cos(input.gyrophase), sinPhase = Math.sin(input.gyrophase)
  let vx = perpendicular * (cosPhase * radial[0] + sinPhase * east[0])
  let vy = epsilon * Math.cos(pitch)
  let vz = perpendicular * (cosPhase * radial[2] + sinPhase * east[2])
  // r = r_gc − s (v × b)/b² with b = ŷ/L³ at the launch guiding centre, using the gyration velocity alone.
  const cube = shell ** 3
  let x = shell * radial[0] - sign * cube * (-vz)
  let y = 0
  let z = shell * radial[2] - sign * cube * vx
  // The pitch angle belongs to the guiding centre, so the particle also carries the drift velocity. Rescale to speed ε.
  const launchDrift = driftSpeedEast(shell * radial[0], 0, shell * radial[2], vy * vy, perpendicular * perpendicular, sign)
  vx += launchDrift * east[0]; vz += launchDrift * east[2]
  const rescale = epsilon / Math.sqrt(vx * vx + vy * vy + vz * vz)
  vx *= rescale; vy *= rescale; vz *= rescale

  const canonicalStart = canonicalMomentum(x, y, z, vx, vz, sign)
  let speedDrift = 0, canonicalDrift = 0, previousLongitude = input.startLongitude
  let end: OrbitEnd = 'runs', steps = 0, now = 0

  const record = (index: number) => {
    const [bx, by, bz] = dipoleField(x, y, z)
    const b2 = bx * bx + by * by + bz * bz
    const along = (vx * bx + vy * by + vz * bz) / b2
    const speed2 = vx * vx + vy * vy + vz * vz
    const parallel2 = along * along * b2
    // Gyration velocity: the perpendicular velocity measured relative to the drifting guiding centre.
    const cylinder = Math.hypot(x, z)
    const drift = driftSpeedEast(x, y, z, parallel2, speed2 - parallel2, sign) / cylinder
    const wx = vx - along * bx - drift * z, wy = vy - along * by, wz = vz - along * bz + drift * x
    moment[index] = (wx * wx + wy * wy + wz * wz) / Math.sqrt(b2)
    // Guiding centre r + s (w × b)/b².
    const gx = x + sign * (wy * bz - wz * by) / b2
    const gy = y + sign * (wz * bx - wx * bz) / b2
    const gz = z + sign * (wx * by - wy * bx) / b2
    latitude[index] = Math.atan2(gy, Math.hypot(gx, gz))
    const wrapped = Math.atan2(-gz, gx)
    const unwrapped = wrapped + 2 * Math.PI * Math.round((previousLongitude - wrapped) / (2 * Math.PI))
    longitude[index] = unwrapped
    previousLongitude = unwrapped
    time[index] = now
    position[3 * index] = x; position[3 * index + 1] = y; position[3 * index + 2] = z
    speedDrift = Math.max(speedDrift, Math.abs(Math.sqrt(speed2) / epsilon - 1))
    canonicalDrift = Math.max(canonicalDrift, Math.abs((canonicalMomentum(x, y, z, vx, vz, sign) - canonicalStart) / canonicalStart))
  }
  record(0)

  while (steps < input.maxSteps && now < duration) {
    const dt = Math.min(stepAngle / dipoleStrength(x, y, z), duration - now)
    const hx = x + 0.5 * dt * vx, hy = y + 0.5 * dt * vy, hz = z + 0.5 * dt * vz
    const [bx, by, bz] = dipoleField(hx, hy, hz)
    const tx = 0.5 * dt * sign * bx, ty = 0.5 * dt * sign * by, tz = 0.5 * dt * sign * bz
    const scale = 2 / (1 + tx * tx + ty * ty + tz * tz)
    const px = vx + vy * tz - vz * ty, py = vy + vz * tx - vx * tz, pz = vz + vx * ty - vy * tx
    const nvx = vx + scale * (py * tz - pz * ty), nvy = vy + scale * (pz * tx - px * tz), nvz = vz + scale * (px * ty - py * tx)
    const nx = hx + 0.5 * dt * nvx, ny = hy + 0.5 * dt * nvy, nz = hz + 0.5 * dt * nvz
    const radius = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (radius <= 1) {
      // Stop on the surface: interpolate the last chord to r = 1.
      const before = Math.sqrt(x * x + y * y + z * z)
      const fraction = Math.min(1, Math.max(0, (before - 1) / (before - radius)))
      x += fraction * (nx - x); y += fraction * (ny - y); z += fraction * (nz - z)
      vx = nvx; vy = nvy; vz = nvz
      now += fraction * dt
      end = 'lost'
      steps += 1
      record(steps)
      break
    }
    x = nx; y = ny; z = nz; vx = nvx; vy = nvy; vz = nvz
    now = duration - now - dt < 1e-12 * duration ? duration : now + dt
    steps += 1
    record(steps)
    if (radius > ESCAPE_FACTOR * shell) { end = 'escaped'; break }
  }

  // Gyro-averaged μ: a boxcar one gyration wide (steps are uniform in gyro-angle).
  const window = Math.max(1, Math.round(2 * Math.PI / (2 * Math.atan(stepAngle / 2))))
  let momentSpread = 0
  if (steps >= window) {
    let sum = 0, low = Infinity, high = -Infinity, total = 0, count = 0
    for (let i = 0; i <= steps; i++) {
      sum += moment[i]
      if (i >= window) sum -= moment[i - window]
      if (i >= window - 1) {
        const mean = sum / window
        low = Math.min(low, mean); high = Math.max(high, mean); total += mean; count += 1
      }
    }
    momentSpread = 0.5 * (high - low) / (total / count)
  }

  // Turning points: the largest |latitude| of the gyro-averaged guiding centre between successive equator crossings.
  const turningLatitudes: number[] = []
  const formulaMirror = mirrorLatitude(pitch)
  if (steps >= window && formulaMirror > 1e-6) {
    let sum = 0, previous = 0, extreme = 0
    for (let i = 0; i <= steps; i++) {
      sum += latitude[i]
      if (i >= window) sum -= latitude[i - window]
      if (i < window - 1) continue
      const mean = sum / window
      if (previous !== 0 && mean * previous < 0) {
        // A wobble back across the equator is not a bounce: demand a real excursion before counting one.
        if (extreme > 0.3 * formulaMirror) turningLatitudes.push(extreme)
        extreme = 0
      }
      extreme = Math.max(extreme, Math.abs(mean))
      if (mean !== 0) previous = mean
    }
  }

  return {
    input, steps, duration, bouncePeriod, end, endTime: now, stepAngle, speedDrift, canonicalDrift, momentSpread, turningLatitudes,
    time: time.subarray(0, steps + 1), position: position.subarray(0, 3 * (steps + 1)),
    latitude: latitude.subarray(0, steps + 1), longitude: longitude.subarray(0, steps + 1), moment: moment.subarray(0, steps + 1),
  }
}

/** Index of the last sample at or before `time` (binary search on the monotone time array). */
export function sampleIndex(orbit: Orbit, time: number) {
  let low = 0, high = orbit.steps
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (orbit.time[mid] <= time) low = mid
    else high = mid - 1
  }
  return low
}

/** Guiding-centre latitude and longitude at `time`, linearly interpolated between samples; frozen after the run ends. */
export function guidingCentreAt(orbit: Orbit, time: number) {
  const clamped = Math.min(Math.max(time, 0), orbit.endTime)
  const i = sampleIndex(orbit, clamped)
  if (i >= orbit.steps) return { latitude: orbit.latitude[orbit.steps], longitude: orbit.longitude[orbit.steps], index: orbit.steps, weight: 0 }
  const span = orbit.time[i + 1] - orbit.time[i]
  const weight = span > 0 ? (clamped - orbit.time[i]) / span : 0
  return {
    latitude: orbit.latitude[i] + weight * (orbit.latitude[i + 1] - orbit.latitude[i]),
    longitude: orbit.longitude[i] + weight * (orbit.longitude[i + 1] - orbit.longitude[i]),
    index: i, weight,
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The lesson's state: one cached run per parameter set, shared by the scene, the plate and the readouts
// ---------------------------------------------------------------------------------------------------------------

/** Lesson parameters: L shell, equatorial pitch angle in degrees, species (0 proton, 1 electron), drawn η. */
export type BeltParams = { shell: number; pitch: number; species: number; gyro: number }

const DEG = Math.PI / 180
const orbitCache = new Map<string, Orbit>()

export const speciesOf = (params: { species: number }) => params.species >= 0.5 ? REFERENCE_PARTICLES.electron : REFERENCE_PARTICLES.proton

/** The run for a parameter set, integrated once and reused by every frame, readout and plate. */
export function beltOrbit(params: BeltParams): Orbit {
  const key = `${params.shell}|${params.pitch}|${params.species >= 0.5 ? 1 : 0}|${params.gyro}`
  const cached = orbitCache.get(key)
  if (cached) return cached
  const orbit = integrateOrbit({ shell: params.shell, pitch: params.pitch * DEG, sign: speciesOf(params).sign, eta: params.gyro })
  if (orbitCache.size >= 24) orbitCache.delete(orbitCache.keys().next().value as string)
  orbitCache.set(key, orbit)
  return orbit
}

export type BeltState = {
  species: Species
  /** Mirror latitude from the first invariant, radians, whether or not it lies above the surface. */
  mirror: number
  /** B_m / B_eq = 1 / sin²α_eq. */
  mirrorRatio: number
  /** Latitude where the shell meets the surface, radians, and the loss-cone half-angle there. */
  foot: number
  lossCone: number
  /** True when the invariant formula puts the mirror point at or below the surface. */
  insideLossCone: boolean
  /** The real particle's periods in seconds and its true η on this shell. */
  periods: Periods
  realEta: number
  orbit: Orbit
  /** Elapsed run time (1/Ω₀) at this timeline fraction, clamped to the end of the run. */
  time: number
  /** Elapsed time in guiding-centre bounce periods. */
  bouncesElapsed: number
  /** True once the timeline has passed the point where the particle was absorbed or left the shell. */
  ended: boolean
  /** Guiding-centre latitude now and eastward drift since launch, radians. */
  latitude: number
  drift: number
}

/** Everything the readouts and the plate need at one timeline fraction. */
export function beltState(params: BeltParams, fraction: number): BeltState {
  const species = speciesOf(params)
  const pitch = params.pitch * DEG
  const orbit = beltOrbit(params)
  const wanted = Math.min(1, Math.max(0, fraction)) * orbit.duration
  const time = Math.min(wanted, orbit.endTime)
  const centre = guidingCentreAt(orbit, time)
  const mirror = mirrorLatitude(pitch)
  const foot = footLatitude(params.shell)
  const real = periods(species, params.shell, pitch)
  return {
    species, mirror, foot, orbit, time,
    mirrorRatio: 1 / Math.sin(pitch) ** 2,
    lossCone: lossConeAngle(params.shell),
    insideLossCone: mirror >= foot,
    periods: real,
    realEta: adiabaticity(species, params.shell),
    bouncesElapsed: time / orbit.bouncePeriod,
    ended: orbit.end !== 'runs' && wanted >= orbit.endTime,
    latitude: centre.latitude,
    drift: centre.longitude - orbit.longitude[0],
  }
}

/** A period in seconds as a short string with a sensible unit: µs, ms, s, min or h. */
export function formatPeriod(seconds: number) {
  if (seconds < 1e-3) return `${(seconds * 1e6).toPrecision(3)} µs`
  if (seconds < 1) return `${(seconds * 1e3).toPrecision(3)} ms`
  if (seconds < 60) return `${seconds.toPrecision(3)} s`
  if (seconds < 3600) return `${(seconds / 60).toPrecision(3)} min`
  return `${(seconds / 3600).toPrecision(3)} h`
}

/** A signed latitude in degrees as text: 33.2° N, 12.0° S or 0.0°. */
export const latitudeText = (radians: number) => {
  const degrees = radians / DEG
  return Math.abs(degrees) < 0.05 ? '0.0°' : `${Math.abs(degrees).toFixed(1)}° ${degrees > 0 ? 'N' : 'S'}`
}

/**
 * True when the drawn orbit and the first invariant disagree about trapping. The surface loss cone belongs to the
 * guiding centre of a small-gyroradius particle. The drawn helix is much wider, so within a few degrees of the cone
 * it can touch the surface while its guiding centre mirrors above it, or mirror although the invariant puts the
 * mirror point underground. Readouts and plate must then say which statement belongs to the drawn orbit.
 */
export const drawnOrbitDisagrees = (state: BeltState) => (state.orbit.end === 'lost') !== state.insideLossCone

/** How the run ended, once the timeline has passed that moment; null while the particle is still in flight. */
export function fateText(state: BeltState) {
  if (!state.ended) return null
  const bounces = (state.orbit.endTime / state.orbit.bouncePeriod).toFixed(2)
  if (state.orbit.end !== 'lost') return `left the shell after ${bounces} bounce periods`
  return state.insideLossCone
    ? `absorbed at ${latitudeText(state.latitude)} after ${bounces} bounce periods`
    : `drawn orbit absorbed at ${latitudeText(state.latitude)} after ${bounces} bounce periods; the real particle mirrors`
}
