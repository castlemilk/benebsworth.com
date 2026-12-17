/**
 * Exact two-body Keplerian orbital transfer mechanics: Hohmann two-impulse transfers,
 * three-impulse bi-elliptic transfers, circular-orbit phasing (braking to catch up),
 * and Kepler's equation for time-accurate rendezvous motion.
 *
 * Units and conventions.
 * - Canonical dimensionless units: gravitational parameter μ = GM = 1, inner circular
 *   orbit radius r₁ = 1, inner circular speed v₁ = √(μ / r₁) = 1, inner angular speed
 *   ω₁ = 1 and inner orbital period T₁ = 2π. One canonical time unit equals T₁ / 2π
 *   (58.1324 days for Earth at 1 AU, where v₁ = 29.7847 km/s).
 * - Orbital plane is the model (x, y) plane with anticlockwise (prograde) motion.
 * - Burn 1 always fires at periapsis (r₁, 0), true anomaly ν = 0.
 * - In Hohmann mode (mode = 0), the transfer ellipse connects (r₁, 0) to (−r₂, 0) at
 *   true anomaly π. In bi-elliptic mode (mode = 1), leg 1 climbs from (r₁, 0) to
 *   intermediate apoapsis (−r_b, 0) at angle π, Burn 2 raises periapsis to r₂, and
 *   leg 2 descends anticlockwise through y < 0 to periapsis (+r₂, 0) at angle 2π,
 *   where Burn 3 brakes retrograde to circularise.
 * - Launch phase angle φ₀ is the target's angular lead ahead of the spacecraft at t = 0
 *   (radians, positive anticlockwise, wrapped into (−π, π] for bi-elliptic transfers) so
 *   that target and spacecraft rendezvous simultaneously at fraction = 1.
 */

export const DEG = Math.PI / 180
export const TAU = 2 * Math.PI

/** Earth–Mars semi-major axis ratio (1.524 AU / 1 AU) and Earth canonical scale factors. */
export const EARTH_MARS_RATIO = 1.524
export const EARTH_YEAR_DAYS = 365.25636
export const EARTH_ORBITAL_SPEED_KMS = 29.7847

export type TransferMode = 0 | 1

export type TransferControls = {
  radiusRatio: number
  mode: TransferMode
  apogeeRatio: number
}

export type KeplerBodyState = {
  meanAnomaly: number
  eccentricAnomaly: number
  trueAnomaly: number
  x: number
  y: number
  r: number
  vx: number
  vy: number
  speed: number
  energy: number
  angularMomentum: number
}

export type HohmannSolution = {
  radiusRatio: number
  semiMajorAxis: number
  eccentricity: number
  dv1: number
  dv2: number
  totalDv: number
  transferTime: number
  launchPhaseAngle: number
  arrivalAngle: number
  vp: number
  va: number
  v2: number
}

export type EllipticLeg = {
  a: number
  e: number
  time: number
  vp: number
  va: number
}

export type BiEllipticSolution = {
  radiusRatio: number
  apogeeRatio: number
  intermediateApogee: number
  leg1: EllipticLeg
  leg2: EllipticLeg
  dv1: number
  dv2: number
  dv3: number
  totalDv: number
  transferTime: number
  leg1Fraction: number
  launchPhaseAngle: number
  arrivalAngle: number
  v2: number
}

export type PhasingSolution = {
  leadAngle: number
  revolutions: number
  retrograde: {
    semiMajorAxis: number
    periapsis: number
    eccentricity: number
    periodFraction: number
    dvBurn: number
    totalDv: number
    speedAfterBurn: number
    periapsisSpeed: number
  }
  progradeSameBurn: {
    semiMajorAxis: number
    apoapsis: number
    eccentricity: number
    periodFraction: number
    extraLagAngle: number
    apoapsisSpeed: number
  }
}

export type TransferFrame = {
  controls: TransferControls
  fraction: number
  activeMode: 'hohmann' | 'bi-elliptic'
  hohmann: HohmannSolution
  biElliptic: BiEllipticSolution
  biParabolic: number
  activeDv: number
  dvDifference: number
  biEllipticWins: boolean
  activeCrossoverRatio: number
  time: number
  totalTime: number
  leg: 1 | 2
  launchPhaseAngle: number
  spacecraft: KeplerBodyState & { angle: number }
  target: {
    x: number
    y: number
    r: number
    angle: number
    startAngle: number
    arrivalAngle: number
    angularSpeed: number
  }
  departureBody: { x: number; y: number; r: number; angle: number }
  angularGap: number
}

export type DeltaVCurveSample = {
  rho: number
  hohmannDv: number
  biEllipticDv: number
  biParabolicDv: number
}

/** Wrap an angle into (−π, π]. */
export function wrapSignedAngle(angle: number): number {
  let wrapped = ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI
  if (wrapped <= -Math.PI) wrapped += TAU
  return wrapped
}

/** Exact vis-viva speed v = √(2/r − 1/a) in canonical units (μ = 1). */
export function visVivaSpeed(r: number, semiMajorAxis: number): number {
  return Math.sqrt(Math.max(0, 2 / r - 1 / semiMajorAxis))
}

/** Specific mechanical energy ε = ½ v² − 1/r (equals −1/(2a) on an ellipse). */
export function specificEnergy(r: number, speed: number): number {
  return 0.5 * speed * speed - 1 / r
}

/**
 * Solve Kepler's equation E − e sin E = M for the eccentric anomaly E (radians),
 * continuous over all real M and valid for 0 ≤ e < 1. Uses Halley's method with a
 * safeguarded Newton fallback to achieve residual < 1e−14.
 */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  if (eccentricity <= 0) return meanAnomaly
  const turns = Math.floor((meanAnomaly + Math.PI) / TAU)
  const m = meanAnomaly - turns * TAU
  if (Math.abs(m) < 1e-15) return turns * TAU
  if (Math.abs(Math.abs(m) - Math.PI) < 1e-15) return turns * TAU + Math.sign(m) * Math.PI

  // Initial guess in (0, π) for m > 0, mirrored for m < 0.
  const sign = m >= 0 ? 1 : -1
  const mAbs = Math.abs(m)
  let e = eccentricity < 0.8
    ? mAbs + eccentricity * Math.sin(mAbs)
    : Math.min(Math.PI, mAbs + 0.85 * eccentricity)

  for (let i = 0; i < 30; i++) {
    const s = Math.sin(e)
    const c = Math.cos(e)
    const f = e - eccentricity * s - mAbs
    if (Math.abs(f) < 1e-14) break
    const f1 = 1 - eccentricity * c
    const f2 = eccentricity * s
    const denom = f1 - (f * f2) / (2 * f1)
    const step = Math.abs(denom) > 1e-14 ? f / denom : f / f1
    const next = e - step
    // Guard against stepping outside [0, π].
    e = next < 0 ? 0.5 * e : next > Math.PI ? 0.5 * (e + Math.PI) : next
  }
  return turns * TAU + sign * e
}

/**
 * Exact Cartesian position, velocity, true anomaly, energy and angular momentum
 * on a Keplerian ellipse (periapsis on +x) at mean anomaly M.
 */
export function keplerState(semiMajorAxis: number, eccentricity: number, meanAnomaly: number): KeplerBodyState {
  const eccentricAnomaly = solveKepler(meanAnomaly, eccentricity)
  const cosE = Math.cos(eccentricAnomaly)
  const sinE = Math.sin(eccentricAnomaly)
  const root = Math.sqrt(Math.max(0, 1 - eccentricity * eccentricity))
  const x = semiMajorAxis * (cosE - eccentricity)
  const y = semiMajorAxis * root * sinE
  const r = semiMajorAxis * (1 - eccentricity * cosE)
  const rootA = Math.sqrt(semiMajorAxis)
  const vx = -(rootA / r) * sinE
  const vy = (rootA * root / r) * cosE
  const speed = Math.hypot(vx, vy)
  const turns = Math.floor((eccentricAnomaly + Math.PI) / TAU)
  const localE = eccentricAnomaly - turns * TAU
  const halfE = localE / 2
  const trueAnomaly = turns * TAU + 2 * Math.atan2(
    Math.sqrt(1 + eccentricity) * Math.sin(halfE),
    Math.sqrt(1 - eccentricity) * Math.cos(halfE),
  )
  return {
    meanAnomaly,
    eccentricAnomaly,
    trueAnomaly,
    x,
    y,
    r,
    vx,
    vy,
    speed,
    energy: specificEnergy(r, speed),
    angularMomentum: x * vy - y * vx,
  }
}

/** Exact two-impulse Hohmann transfer from circular r₁ = 1 to circular r₂ = radiusRatio > 1. */
export function hohmannTransfer(radiusRatio: number): HohmannSolution {
  const semiMajorAxis = 0.5 * (1 + radiusRatio)
  const eccentricity = (radiusRatio - 1) / (radiusRatio + 1)
  const vp = Math.sqrt((2 * radiusRatio) / (1 + radiusRatio))
  const va = Math.sqrt(2 / (radiusRatio * (1 + radiusRatio)))
  const v2 = Math.sqrt(1 / radiusRatio)
  const dv1 = vp - 1
  const dv2 = v2 - va
  const totalDv = dv1 + dv2
  const transferTime = Math.PI * Math.pow(semiMajorAxis, 1.5)
  const launchPhaseAngle = Math.PI * (1 - Math.pow((1 + radiusRatio) / (2 * radiusRatio), 1.5))
  return {
    radiusRatio,
    semiMajorAxis,
    eccentricity,
    dv1,
    dv2,
    totalDv,
    transferTime,
    launchPhaseAngle,
    arrivalAngle: Math.PI,
    vp,
    va,
    v2,
  }
}

/** Exact three-impulse bi-elliptic transfer from r₁ = 1 via r_b = apogeeRatio · r₂ to r₂. */
export function biEllipticTransfer(radiusRatio: number, apogeeRatio: number): BiEllipticSolution {
  const rb = apogeeRatio * radiusRatio
  const a1 = 0.5 * (1 + rb)
  const e1 = (rb - 1) / (rb + 1)
  const t1 = Math.PI * Math.pow(a1, 1.5)
  const vp1 = Math.sqrt((2 * rb) / (1 + rb))
  const va1 = Math.sqrt(2 / (rb * (1 + rb)))

  const a2 = 0.5 * (radiusRatio + rb)
  const e2 = (rb - radiusRatio) / (rb + radiusRatio)
  const t2 = Math.PI * Math.pow(a2, 1.5)
  const va2 = Math.sqrt((2 * radiusRatio) / (rb * (radiusRatio + rb)))
  const vp2 = Math.sqrt((2 * rb) / (radiusRatio * (radiusRatio + rb)))
  const v2 = Math.sqrt(1 / radiusRatio)

  // Burn 1 (prograde at r₁), Burn 2 (prograde at r_b), Burn 3 (retrograde brake at r₂).
  const dv1 = vp1 - 1
  const dv2 = va2 - va1
  const dv3 = vp2 - v2
  const totalDv = dv1 + dv2 + dv3
  const transferTime = t1 + t2
  const omega2 = Math.pow(radiusRatio, -1.5)
  const launchPhaseAngle = wrapSignedAngle(TAU - omega2 * transferTime)

  return {
    radiusRatio,
    apogeeRatio,
    intermediateApogee: rb,
    leg1: { a: a1, e: e1, time: t1, vp: vp1, va: va1 },
    leg2: { a: a2, e: e2, time: t2, vp: vp2, va: va2 },
    dv1,
    dv2,
    dv3,
    totalDv,
    transferTime,
    leg1Fraction: t1 / transferTime,
    launchPhaseAngle,
    arrivalAngle: TAU,
    v2,
  }
}

/** Bi-parabolic limiting impulse cost Δv_∞(ρ) = (√2 − 1)(1 + 1/√ρ) as r_b → ∞. */
export function biParabolicDv(radiusRatio: number): number {
  return (Math.SQRT2 - 1) * (1 + 1 / Math.sqrt(radiusRatio))
}

/**
 * Exact derivative d(Δv_H)/dρ, which identically equals ∂(Δv_B)/∂r_b evaluated at r_b = ρ⁺.
 * Vanishes at the unique real root of ρ³ − 15ρ² − 9ρ − 1 = 0 (ρ ≈ 15.58171874).
 */
export function hohmannDvDerivative(radiusRatio: number): number {
  return (0.5 / Math.pow(radiusRatio, 1.5)) * (
    (Math.SQRT2 * (3 * radiusRatio + 1)) / Math.pow(1 + radiusRatio, 1.5) - 1
  )
}

/**
 * Exact partial derivative ∂(Δv_B)/∂r_b at fixed target radius ratio ρ and intermediate apogee r_b ≥ ρ.
 * At r_b = ρ⁺ this coincides with d(Δv_H)/dρ; for ρ ≥ 15.58171874 it is strictly negative for all r_b > ρ.
 */
export function biEllipticDvDerivativeRb(radiusRatio: number, intermediateApogee: number): number {
  return (Math.SQRT2 * (3 * intermediateApogee + 1)) / (2 * Math.pow(intermediateApogee, 1.5) * Math.pow(1 + intermediateApogee, 1.5))
    - 1 / (intermediateApogee * intermediateApogee * Math.sqrt(2 / radiusRatio + 2 / intermediateApogee))
}

/** Solve Δv_∞(ρ) = Δv_H(ρ) for the bi-parabolic crossover ratio ρ* ≈ 11.93876547. */
export function solveBiParabolicCrossover(): number {
  let lo = 11
  let hi = 13
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (biParabolicDv(mid) > hohmannTransfer(mid).totalDv) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/** Solve ρ³ − 15ρ² − 9ρ − 1 = 0 for the Hohmann peak and universal bi-elliptic threshold ρ_all ≈ 15.58171874. */
export function solveUniversalBiEllipticRatio(): number {
  let lo = 15
  let hi = 16
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    const poly = mid * mid * mid - 15 * mid * mid - 9 * mid - 1
    if (poly < 0) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

export const BI_PARABOLIC_CROSSOVER = solveBiParabolicCrossover()
export const UNIVERSAL_BIELLIPTIC_RATIO = solveUniversalBiEllipticRatio()

/**
 * Exact target radius ratio ρ above which a bi-elliptic transfer with fixed r_b / r₂ = apogeeRatio
 * uses less total Δv than a Hohmann transfer.
 */
export function crossoverRatioForApogee(apogeeRatio: number): number {
  if (apogeeRatio <= 1) return UNIVERSAL_BIELLIPTIC_RATIO
  let lo = BI_PARABOLIC_CROSSOVER
  let hi = UNIVERSAL_BIELLIPTIC_RATIO
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (biEllipticTransfer(mid, apogeeRatio).totalDv > hohmannTransfer(mid).totalDv) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/**
 * Exact minimum intermediate apogee ratio r_b / r₂ needed for bi-elliptic to beat Hohmann
 * at a given radiusRatio. Returns Infinity for ρ ≤ 11.9388 and 1 for ρ ≥ 15.5817.
 */
export function criticalApogeeForRatio(radiusRatio: number): number {
  if (radiusRatio <= BI_PARABOLIC_CROSSOVER) return Infinity
  if (radiusRatio >= UNIVERSAL_BIELLIPTIC_RATIO) return 1
  const hDv = hohmannTransfer(radiusRatio).totalDv
  let lo = 1
  let hi = 2
  while (biEllipticTransfer(radiusRatio, hi).totalDv > hDv && hi < 1e9) hi *= 2
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (biEllipticTransfer(radiusRatio, mid).totalDv > hDv) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/**
 * Circular-orbit phasing paradox on r₁ = 1: compare firing retrograde (braking) to drop into
 * a shorter-period inner phasing ellipse that catches a target ahead by `leadAngle` radians
 * in `revolutions` orbits against firing the same impulse prograde.
 */
export function phasingOrbit(leadAngle: number, revolutions = 1): PhasingSolution {
  const periodFraction = 1 - leadAngle / (TAU * revolutions)
  const aRetro = Math.pow(periodFraction, 2 / 3)
  const rp = 2 * aRetro - 1
  const eRetro = (1 - rp) / (1 + rp)
  const speedAfterBurn = Math.sqrt(2 - 1 / aRetro)
  const dvBurn = 1 - speedAfterBurn
  const periapsisSpeed = visVivaSpeed(rp, aRetro)

  const vPro = 1 + dvBurn
  const aPro = 1 / (2 - vPro * vPro)
  const raPro = 2 * aPro - 1
  const ePro = (raPro - 1) / (raPro + 1)
  const periodPro = Math.pow(aPro, 1.5)
  const extraLagAngle = TAU * (periodPro - 1) * revolutions
  const apoapsisSpeed = visVivaSpeed(raPro, aPro)

  return {
    leadAngle,
    revolutions,
    retrograde: {
      semiMajorAxis: aRetro,
      periapsis: rp,
      eccentricity: eRetro,
      periodFraction,
      dvBurn,
      totalDv: 2 * dvBurn,
      speedAfterBurn,
      periapsisSpeed,
    },
    progradeSameBurn: {
      semiMajorAxis: aPro,
      apoapsis: raPro,
      eccentricity: ePro,
      periodFraction: periodPro,
      extraLagAngle,
      apoapsisSpeed,
    },
  }
}

let cachedFrame: { key: string; frame: TransferFrame } | undefined

/**
 * Full time-accurate rendezvous state for the Lab scene, readouts and SVG plate.
 * Cached on its inputs so all three consumers share one calculation per frame.
 */
export function transferFrame(controls: TransferControls, fraction: number): TransferFrame {
  const radiusRatio = Math.max(1.05, controls.radiusRatio)
  const mode: TransferMode = controls.mode >= 0.5 ? 1 : 0
  const apogeeRatio = Math.max(1.05, controls.apogeeRatio)
  const f = Math.min(1, Math.max(0, fraction))
  const key = `${radiusRatio}|${mode}|${apogeeRatio}|${f}`
  if (cachedFrame?.key === key) return cachedFrame.frame

  const hohmann = hohmannTransfer(radiusRatio)
  const biElliptic = biEllipticTransfer(radiusRatio, apogeeRatio)
  const biParabolic = biParabolicDv(radiusRatio)
  const isBi = mode === 1
  const activeDv = isBi ? biElliptic.totalDv : hohmann.totalDv
  const dvDifference = biElliptic.totalDv - hohmann.totalDv
  const totalTime = isBi ? biElliptic.transferTime : hohmann.transferTime
  const time = f * totalTime

  let leg: 1 | 2 = 1
  let craftState: KeplerBodyState
  if (!isBi) {
    craftState = keplerState(hohmann.semiMajorAxis, hohmann.eccentricity, Math.PI * f)
  } else if (time <= biElliptic.leg1.time) {
    const legFraction = biElliptic.leg1.time > 0 ? time / biElliptic.leg1.time : 0
    craftState = keplerState(biElliptic.leg1.a, biElliptic.leg1.e, Math.PI * legFraction)
  } else {
    leg = 2
    const legFraction = biElliptic.leg2.time > 0 ? (time - biElliptic.leg1.time) / biElliptic.leg2.time : 1
    craftState = keplerState(biElliptic.leg2.a, biElliptic.leg2.e, Math.PI * (1 + legFraction))
  }

  const craftAngle = Math.atan2(craftState.y, craftState.x)
  const omega2 = Math.pow(radiusRatio, -1.5)
  const arrivalAngle = isBi ? biElliptic.arrivalAngle : hohmann.arrivalAngle
  const targetAngle = arrivalAngle - omega2 * (totalTime - time)
  const targetStartAngle = arrivalAngle - omega2 * totalTime
  const depAngle = time

  const frame: TransferFrame = {
    controls: { radiusRatio, mode, apogeeRatio },
    fraction: f,
    activeMode: isBi ? 'bi-elliptic' : 'hohmann',
    hohmann,
    biElliptic,
    biParabolic,
    activeDv,
    dvDifference,
    biEllipticWins: dvDifference < 0,
    activeCrossoverRatio: crossoverRatioForApogee(apogeeRatio),
    time,
    totalTime,
    leg,
    launchPhaseAngle: isBi ? biElliptic.launchPhaseAngle : hohmann.launchPhaseAngle,
    spacecraft: { ...craftState, angle: craftAngle },
    target: {
      x: radiusRatio * Math.cos(targetAngle),
      y: radiusRatio * Math.sin(targetAngle),
      r: radiusRatio,
      angle: targetAngle,
      startAngle: targetStartAngle,
      arrivalAngle,
      angularSpeed: omega2,
    },
    departureBody: {
      x: Math.cos(depAngle),
      y: Math.sin(depAngle),
      r: 1,
      angle: depAngle,
    },
    angularGap: f >= 1 - 1e-12 ? 0 : wrapSignedAngle(targetAngle - craftAngle),
  }
  cachedFrame = { key, frame }
  return frame
}

const curveCache = new Map<string, DeltaVCurveSample[]>()

/** Log-spaced Δv / v₁ curves from ρ = 1.2 to ρ = 30 for the linked paper plate. */
export function deltaVCurveSamples(apogeeRatio: number, count = 96, rhoMin = 1.2, rhoMax = 30): DeltaVCurveSample[] {
  const key = `${apogeeRatio.toFixed(4)}|${count}|${rhoMin}|${rhoMax}`
  const hit = curveCache.get(key)
  if (hit) return hit
  const logMin = Math.log(rhoMin)
  const logMax = Math.log(rhoMax)
  const samples: DeltaVCurveSample[] = []
  for (let i = 0; i < count; i++) {
    const rho = Math.exp(logMin + ((logMax - logMin) * i) / (count - 1))
    samples.push({
      rho,
      hohmannDv: hohmannTransfer(rho).totalDv,
      biEllipticDv: biEllipticTransfer(rho, apogeeRatio).totalDv,
      biParabolicDv: biParabolicDv(rho),
    })
  }
  if (curveCache.size > 32) curveCache.clear()
  curveCache.set(key, samples)
  return samples
}
