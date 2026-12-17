/**
 * Exact corotating binary Roche potential, inner and outer Lagrange points, Eggleton effective
 * Roche-lobe radius, and RK4 ballistic mass-transfer stream with circularisation diagnostics.
 *
 * Conventions and dimensionless units.
 * - Binary separation a = 1, gravitational parameter G(M₁ + M₂) = 1, orbital angular speed Ω = 1
 *   (orbital period P = 2π), with orbital angular velocity Ω̂ = (0, 0, +1) (anticlockwise in XY).
 * - Mass ratio q = M₂ / M₁ = M_donor / M_accretor, mass fraction μ = q / (1 + q) ∈ (0, 1).
 * - Accretor M₁ (mass 1 − μ) sits at (x₁, 0, 0) = (−μ, 0, 0); donor M₂ (mass μ) sits at
 *   (x₂, 0, 0) = (1 − μ, 0, 0). The centre of mass is at the origin and x₂ − x₁ = 1.
 * - Corotating effective potential:
 *     Φ(x, y, z) = −(1 − μ) / r₁ − μ / r₂ − ½ (x² + y²),
 *   where r₁ = √((x − x₁)² + y² + z²) and r₂ = √((x − x₂)² + y² + z²).
 * - Collinear Lagrange points on the x-axis (y = z = 0, ∂Φ/∂x = 0):
 *     L₁ lies between the stars (x₁ < x_{L1} < x₂) and has the lowest saddle potential Φ_{L1}.
 *     L₂ is the lower outer saddle (behind the less massive star; at q = 1 tied to +x behind M₂).
 *     L₃ is the higher outer saddle (behind the more massive star).
 *     L₄, L₅ sit at (½ − μ, ±√3/2, 0), global maxima of Φ in the equatorial plane.
 * - Corotating ballistic equations of motion (force = −∇Φ minus Coriolis 2 Ω × v):
 *     x'' − 2 y' = −∂Φ/∂x,   y'' + 2 x' = −∂Φ/∂y,   z'' = −∂Φ/∂z.
 *   Along any ballistic trajectory the Jacobi constant C_J = −2 Φ − (x'² + y'² + z'²) is conserved.
 * - Eggleton (1983) effective Roche-lobe radius:
 *     R_L(q) / a = 0.49 q^(2/3) / (0.6 q^(2/3) + ln(1 + q^(1/3))).
 * - Lubow-Shu / Frank-King-Raine circularisation radius:
 *     R_circ(q) / a = (1 + q) (0.500 − 0.227 log₁₀ q)⁴.
 * - Lengths are in units of a, velocities in aΩ, times in Ω⁻¹, potentials in G(M₁ + M₂)/a = a²Ω².
 */

export const TAU = 2 * Math.PI
export const DEG = Math.PI / 180
export const Q_MIN = 0.15
export const Q_MAX = 3.0
export const FILL_MIN = 0.6
export const FILL_MAX = 1.0

export type Vec2 = [number, number]
export type LobeSide = 'donor' | 'accretor'
export type StreamViewMode = 0 | 1

export type BinaryGeometry = {
  q: number
  mu: number
  m1: number
  m2: number
  x1: number
  x2: number
}

export type CollinearHessian = {
  /** Tidal coefficient A = (1 − μ)/r₁³ + μ/r₂³ > 1 at every collinear Lagrange point. */
  A: number
  /** Unstable radial curvature λ_x = ∂²Φ/∂x² = −(2A + 1) < 0. */
  lambdaX: number
  /** Confining in-plane transverse curvature λ_y = ∂²Φ/∂y² = A − 1 > 0. */
  lambdaY: number
  /** Confining vertical transverse curvature λ_z = ∂²Φ/∂z² = A > 0. */
  lambdaZ: number
  /** Half-angle (radians) of the critical equipotential cusp in the equatorial (XY) plane. */
  coneHalfAngleXY: number
  /** Half-angle (radians) of the critical equipotential cusp in the meridional (XZ) plane. */
  coneHalfAngleXZ: number
}

export type UnstableMode = {
  /** Positive exponential growth rate s of the unstable manifold leaving L₁. */
  growthRate: number
  /** Linearised tangent slope dy/dx = −2s / (s² + A − 1) < 0 at L₁ (moves −x, +y toward M₁). */
  slope: number
  /** Launch angle off the −x line of centres toward +y (radians and degrees, Lubow & Shu 1975). */
  launchAngleRad: number
  launchAngleDeg: number
}

export type LagrangePoint = { x: number; y: number; phi: number }

export type LagrangeSystem = {
  l1: LagrangePoint
  l2: LagrangePoint
  l3: LagrangePoint
  l4: LagrangePoint
  l5: LagrangePoint
  /** Distance from accretor M₁ to L₁: b₁ = x_{L1} − x₁. */
  b1: number
  /** Distance from donor M₂ to L₁: b₂ = x₂ − x_{L1}. */
  b2: number
  hessianL1: CollinearHessian
  unstableMode: UnstableMode
}

export type StreamSample = {
  t: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Distance from accretor M₁. */
  r1: number
  /** Speed in the corotating frame (aΩ). */
  speed: number
  /** Jacobi integral C_J = −2Φ − v². */
  jacobi: number
  /** Cumulative arc length from launch point (in units of a). */
  arcLength: number
}

export type BallisticStream = {
  samples: StreamSample[]
  minIndex: number
  /** Closest approach distance to accretor M₁ (units of a). */
  rMin: number
  tMin: number
  vAtMin: number
  periastron: Vec2
  /** Specific inertial angular momentum about M₁ at periastron, j = (r × v_rot)_z + Ω r². */
  jAtMin: number
  /** Dynamical circularisation radius from periastron angular momentum: (1 + q) j_peri². */
  rCircDynamical: number
  /** Ballistic circularisation radius using exact b₁ = x_{L1} − x₁: (1 + q) b₁⁴. */
  rCircExactB1: number
  crossIndex: number
  tCross: number
  /** Distance from M₁ where the ballistic stream self-intersects. */
  rCross: number
  crossPoint: Vec2
  jacobi0: number
  maxJacobiError: number
  launchAngleDeg: number
}

export type DonorFillState = {
  fill: number
  phiStar: number
  /** Potential barrier Φ_{L1} − Φ_star ≥ 0 below the L₁ saddle. */
  potentialGap: number
  /** Spatial distance along the line of centres between the donor nose and L₁. */
  noseGap: number
  overflowing: boolean
  /** Exact 3D volume-equivalent radius of the donor star at Φ_star. */
  starVolumeRadius: number
}

export type RadiusCurveSample = {
  q: number
  log10q: number
  rDonor: number
  rAccretor: number
  rCirc: number
  rMin: number
}

export type RocheControls = {
  q: number
  fill: number
  streamView: StreamViewMode
}

export type ParcelSnapshot = {
  t: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  r1: number
  speed: number
  jacobi: number
  stage: 'launch' | 'infall' | 'periastron' | 'return' | 'impact'
}

export type RocheCoreData = {
  geometry: BinaryGeometry
  lagrange: LagrangeSystem
  /** Eggleton (1983) effective Roche-lobe radius of donor M₂. */
  rDonorEggleton: number
  /** Eggleton (1983) effective Roche-lobe radius of accretor M₁. */
  rAccretorEggleton: number
  /** Direct 3D spherical-quadrature volume-equivalent radius of donor Roche lobe. */
  rDonorVolume: number
  /** Direct 3D spherical-quadrature volume-equivalent radius of accretor Roche lobe. */
  rAccretorVolume: number
  /** Lubow-Shu / Frank-King-Raine circularisation radius (1 + q)(0.500 − 0.227 log₁₀ q)⁴. */
  rCirc: number
  /** Plavec-Kratochvil approximation for b₁/a = 0.500 − 0.227 log₁₀ q. */
  b1Approx: number
  /** Exact RK4 ballistic gas stream from L₁ through periastron to self-intersection. */
  stream: BallisticStream
  /** Conservative mass-transfer orbital exponent d(ln a)/d(ln M₂) = 2(q − 1). */
  orbitalExponent: number
  /** Equatorial critical Roche lobes (closed polylines in model XY). */
  donorCriticalXY: Vec2[]
  accretorCriticalXY: Vec2[]
  /** Stitched equatorial outer contours at Φ_{L2} and Φ_{L3} (and one inner common-envelope shell). */
  outerL2ContoursXY: Vec2[][]
  outerL3ContoursXY: Vec2[][]
  commonEnvelopeXY: Vec2[][]
}

export type RocheState = {
  controls: RocheControls
  fraction: number
  core: RocheCoreData
  donorFill: DonorFillState
  /** Equatorial contour of the donor star photosphere at the active fill factor. */
  donorStarXY: Vec2[]
  parcel: ParcelSnapshot
}

/** Binary mass fractions and star coordinates on the x-axis. */
export function binaryGeometry(q: number): BinaryGeometry {
  const safeQ = Math.max(1e-4, q)
  const mu = safeQ / (1 + safeQ)
  return { q: safeQ, mu, m1: 1 - mu, m2: mu, x1: -mu, x2: 1 - mu }
}

/** Exact corotating Roche potential Φ(x, y, z) in dimensionless binary units. */
export function rochePotential(x: number, y: number, z: number, q: number): number {
  const { mu, m1, m2, x1, x2 } = binaryGeometry(q)
  const r1 = Math.hypot(x - x1, y, z)
  const r2 = Math.hypot(x - x2, y, z)
  void mu
  return -m1 / r1 - m2 / r2 - 0.5 * (x * x + y * y)
}

/** Gradient ∇Φ = (∂Φ/∂x, ∂Φ/∂y, ∂Φ/∂z) of the corotating Roche potential. */
export function rocheGradient(x: number, y: number, z: number, q: number): [number, number, number] {
  const { m1, m2, x1, x2 } = binaryGeometry(q)
  const dx1 = x - x1
  const dx2 = x - x2
  const r1 = Math.hypot(dx1, y, z)
  const r2 = Math.hypot(dx2, y, z)
  const inv1 = m1 / (r1 * r1 * r1)
  const inv2 = m2 / (r2 * r2 * r2)
  return [
    inv1 * dx1 + inv2 * dx2 - x,
    (inv1 + inv2 - 1) * y,
    (inv1 + inv2) * z,
  ]
}

/** ∂Φ/∂x and ∂²Φ/∂x² evaluated along the line of centres (y = z = 0). */
function collinearDerivatives(x: number, q: number): { d1: number; d2: number } {
  const { m1, m2, x1, x2 } = binaryGeometry(q)
  const dx1 = x - x1
  const dx2 = x - x2
  const r1 = Math.abs(dx1)
  const r2 = Math.abs(dx2)
  const d1 = (m1 * Math.sign(dx1)) / (r1 * r1) + (m2 * Math.sign(dx2)) / (r2 * r2) - x
  const d2 = (-2 * m1) / (r1 * r1 * r1) - (2 * m2) / (r2 * r2 * r2) - 1
  return { d1, d2 }
}

/** Exact Hessian eigenvalues of Φ at a collinear Lagrange point (x, 0, 0). */
export function rocheHessianCollinear(x: number, q: number): CollinearHessian {
  const { m1, m2, x1, x2 } = binaryGeometry(q)
  const r1 = Math.abs(x - x1)
  const r2 = Math.abs(x - x2)
  const A = m1 / (r1 * r1 * r1) + m2 / (r2 * r2 * r2)
  const lambdaX = -(2 * A + 1)
  const lambdaY = A - 1
  const lambdaZ = A
  return {
    A,
    lambdaX,
    lambdaY,
    lambdaZ,
    coneHalfAngleXY: Math.atan(Math.sqrt(Math.abs(lambdaX) / Math.max(1e-12, lambdaY))),
    coneHalfAngleXZ: Math.atan(Math.sqrt(Math.abs(lambdaX) / Math.max(1e-12, lambdaZ))),
  }
}

/** Plavec & Kratochvil (1964) / Frank-King-Raine approximation for b₁/a = (x_{L1} − x₁)/a. */
export function plavecKratochvilB1(q: number): number {
  return 0.5 - 0.227 * Math.log10(q)
}

/**
 * Eggleton (1983) effective volume-equivalent Roche-lobe radius R_L(q)/a for the star of mass
 * ratio q = M_star / M_companion. Accurate to better than 1% over all 0 < q < ∞.
 */
export function eggletonRadius(q: number): number {
  const q13 = Math.cbrt(q)
  const q23 = q13 * q13
  return (0.49 * q23) / (0.6 * q23 + Math.log(1 + q13))
}

/**
 * Lubow-Shu / Frank-King-Raine circularisation radius R_circ / a = (1 + q)(0.500 − 0.227 log₁₀ q)⁴,
 * giving the radius of a circular Keplerian ring around M₁ with the L₁ specific angular momentum.
 */
export function circularisationRadius(q: number): number {
  const b1 = plavecKratochvilB1(q)
  return (1 + q) * b1 * b1 * b1 * b1
}

/** Solve a monotonic bracketed root of ∂Φ/∂x = 0 on the x-axis via bisection + Newton-Raphson. */
function solveCollinearRoot(q: number, loInit: number, hiInit: number, initialGuess?: number): number {
  let lo = loInit
  let hi = hiInit
  const fLo = collinearDerivatives(lo, q).d1
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi)
    const fMid = collinearDerivatives(mid, q).d1
    if ((fLo > 0) === (fMid > 0)) lo = mid
    else hi = mid
  }
  let x = initialGuess !== undefined && initialGuess > loInit && initialGuess < hiInit ? initialGuess : 0.5 * (lo + hi)
  for (let i = 0; i < 30; i++) {
    const { d1, d2 } = collinearDerivatives(x, q)
    const next = x - d1 / d2
    if (next <= loInit || next >= hiInit || !Number.isFinite(next)) {
      x = 0.5 * (lo + hi)
      break
    }
    const step = Math.abs(next - x)
    x = next
    if (step < 1e-14) break
  }
  return x
}

/**
 * Solve all five Lagrange points (L₁, L₂, L₃ by Newton-Raphson; L₄, L₅ analytically),
 * plus the L₁ Hessian eigenvalues and the linearised Coriolis-deflected unstable eigenvector.
 */
export function solveLagrangePoints(q: number): LagrangeSystem {
  const { mu, x1, x2 } = binaryGeometry(q)
  const b1Guess = Math.max(0.05, Math.min(0.95, plavecKratochvilB1(q)))
  const xL1 = solveCollinearRoot(q, x1 + 1e-6, x2 - 1e-6, x1 + b1Guess)
  const xRight = solveCollinearRoot(q, x2 + 1e-5, x2 + 2.5)
  const xLeft = solveCollinearRoot(q, x1 - 2.5, x1 - 1e-5)

  const phiL1 = rochePotential(xL1, 0, 0, q)
  const phiRight = rochePotential(xRight, 0, 0, q)
  const phiLeft = rochePotential(xLeft, 0, 0, q)

  // L₂ is the lower outer saddle (behind the lighter star); at q = 1 place L₂ on the +x side.
  const l2IsRight = phiRight <= phiLeft + 1e-12
  const l1: LagrangePoint = { x: xL1, y: 0, phi: phiL1 }
  const l2: LagrangePoint = l2IsRight ? { x: xRight, y: 0, phi: phiRight } : { x: xLeft, y: 0, phi: phiLeft }
  const l3: LagrangePoint = l2IsRight ? { x: xLeft, y: 0, phi: phiLeft } : { x: xRight, y: 0, phi: phiRight }

  const x45 = 0.5 - mu
  const y45 = Math.sqrt(3) / 2
  const phi45 = rochePotential(x45, y45, 0, q)
  const l4: LagrangePoint = { x: x45, y: y45, phi: phi45 }
  const l5: LagrangePoint = { x: x45, y: -y45, phi: phi45 }

  const hessianL1 = rocheHessianCollinear(xL1, q)
  const A = hessianL1.A
  // Linearised planar system around L₁: s⁴ + (2 − A) s² − (2A + 1)(A − 1) = 0.
  const sSquared = 0.5 * ((A - 2) + Math.sqrt((A - 2) * (A - 2) + 4 * (2 * A + 1) * (A - 1)))
  const growthRate = Math.sqrt(sSquared)
  // From s² δy + 2s δx + (A − 1) δy = 0, dy/dx = −2s / (s² + A − 1) < 0.
  const slope = (-2 * growthRate) / (sSquared + A - 1)
  const launchAngleRad = Math.atan(-slope)

  return {
    l1,
    l2,
    l3,
    l4,
    l5,
    b1: xL1 - x1,
    b2: x2 - xL1,
    hessianL1,
    unstableMode: {
      growthRate,
      slope,
      launchAngleRad,
      launchAngleDeg: launchAngleRad / DEG,
    },
  }
}

/**
 * Exact ray-marched radius from a star centre (x_c, 0, 0) along unit vector (ux, uy, uz)
 * to an equipotential surface Φ = phiTarget ≤ Φ_{L1}. Every Roche lobe is strictly star-shaped
 * from its host star with maximum extent rMax = |x_{L1} − x_c| at the L₁ nose.
 */
export function rocheRayRadius(
  q: number,
  lobe: LobeSide,
  ux: number,
  uy: number,
  uz: number,
  phiTarget: number,
  rMax: number,
): number {
  const { x1, x2 } = binaryGeometry(q)
  const xc = lobe === 'donor' ? x2 : x1
  const dirSign = lobe === 'donor' ? -1 : 1
  if (Math.abs(ux - dirSign) < 1e-12 && Math.abs(uy) < 1e-12 && Math.abs(uz) < 1e-12) {
    if (Math.abs(rochePotential(xc + rMax * ux, 0, 0, q) - phiTarget) < 1e-11) return rMax
  }
  let lo = 1e-7
  let hi = rMax
  for (let i = 0; i < 36; i++) {
    const mid = 0.5 * (lo + hi)
    if (rochePotential(xc + mid * ux, mid * uy, mid * uz, q) < phiTarget) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

/**
 * Direct 3D spherical-coordinate quadrature for the volume-equivalent radius (3V / 4π)^(1/3)
 * of an equipotential lobe Φ = phiTarget ≤ Φ_{L1}. Uses symmetry in y and z (octant integration).
 */
export function rocheVolumeRadius(
  q: number,
  lobe: LobeSide,
  phiTarget?: number,
  nTheta = 32,
  nAz = 12,
): number {
  const lagrange = solveLagrangePoints(q)
  const target = phiTarget ?? lagrange.l1.phi
  const rMax = lobe === 'donor' ? lagrange.b2 : lagrange.b1
  const dirSign = lobe === 'donor' ? -1 : 1
  const dTheta = Math.PI / nTheta
  const dAz = (0.5 * Math.PI) / nAz
  let volume = 0
  for (let i = 0; i < nTheta; i++) {
    const theta = (i + 0.5) * dTheta
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)
    let azSum = 0
    for (let j = 0; j < nAz; j++) {
      const az = (j + 0.5) * dAz
      const r = rocheRayRadius(q, lobe, dirSign * cosT, sinT * Math.cos(az), sinT * Math.sin(az), target, rMax)
      azSum += r * r * r
    }
    volume += (4 / 3) * sinT * dTheta * dAz * azSum
  }
  return Math.cbrt((3 * volume) / (4 * Math.PI))
}

/**
 * Solve for the exact hydrostatic equipotential Φ_star ≤ Φ_{L1} whose 3D volume-equivalent radius
 * equals `fill * rDonorVolume`. Computes the potential barrier ΔΦ = Φ_{L1} − Φ_star and nose gap.
 */
export function donorFillEquipotential(
  q: number,
  fill: number,
  lagrangeIn?: LagrangeSystem,
  rDonorVolIn?: number,
): DonorFillState {
  const clampedFill = Math.max(FILL_MIN, Math.min(FILL_MAX, fill))
  const lagrange = lagrangeIn ?? solveLagrangePoints(q)
  const rL = rDonorVolIn ?? rocheVolumeRadius(q, 'donor', lagrange.l1.phi, 28, 10)
  if (clampedFill >= 0.999) {
    return {
      fill: clampedFill,
      phiStar: lagrange.l1.phi,
      potentialGap: 0,
      noseGap: 0,
      overflowing: true,
      starVolumeRadius: rL,
    }
  }
  const { x2 } = binaryGeometry(q)
  const rGrid = rocheVolumeRadius(q, 'donor', lagrange.l1.phi, 20, 8)
  const target = clampedFill * rGrid
  let hi = lagrange.l1.phi
  let lo = rochePotential(x2, 0, 0.38 * target, q)
  while (rocheVolumeRadius(q, 'donor', lo, 20, 8) > target) lo -= 1.0
  for (let i = 0; i < 26; i++) {
    const mid = 0.5 * (lo + hi)
    if (rocheVolumeRadius(q, 'donor', mid, 20, 8) < target) lo = mid
    else hi = mid
  }
  const phiStar = 0.5 * (lo + hi)
  const rNose = rocheRayRadius(q, 'donor', -1, 0, 0, phiStar, lagrange.b2)
  const actualRadius = rocheVolumeRadius(q, 'donor', phiStar, 28, 10)
  return {
    fill: clampedFill,
    phiStar,
    potentialGap: lagrange.l1.phi - phiStar,
    noseGap: Math.max(0, lagrange.b2 - rNose),
    overflowing: false,
    starVolumeRadius: actualRadius,
  }
}

/** Conserved Jacobi integral C_J = −2 Φ(x, y, z) − (vx² + vy² + vz²) in the corotating frame. */
export function jacobiConstant(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  q: number,
): number {
  return -2 * rochePotential(x, y, z, q) - (vx * vx + vy * vy + vz * vz)
}

type State6 = [number, number, number, number, number, number]

function ballisticDeriv(state: State6, q: number): State6 {
  const [x, y, z, vx, vy, vz] = state
  const [px, py, pz] = rocheGradient(x, y, z, q)
  return [vx, vy, vz, 2 * vy - px, -2 * vx - py, -pz]
}

/**
 * Integrate the exact 3D corotating ballistic gas stream leaving L₁ along its linearised
 * Coriolis-deflected unstable manifold using adaptive-step RK4, up to its first self-intersection.
 */
export function integrateBallisticStream(q: number, eps = 2e-3, z0 = 0): BallisticStream {
  const { x1, m1 } = binaryGeometry(q)
  const lagrange = solveLagrangePoints(q)
  const { growthRate, slope, launchAngleDeg } = lagrange.unstableMode

  const dx0 = -eps
  const dy0 = slope * dx0
  let st: State6 = [lagrange.l1.x + dx0, dy0, z0, growthRate * dx0, growthRate * dy0, 0]

  const jacobi0 = jacobiConstant(st[0], st[1], st[2], st[3], st[4], st[5], q)
  const samples: StreamSample[] = []
  let t = 0
  let arcLength = 0
  let rMin = Infinity
  let tMin = 0
  let minIndex = 0
  let maxJacobiError = 0
  let crossIndex = -1
  let tCross = 0
  let rCross = 0
  let crossPoint: Vec2 = [lagrange.l1.x, 0]

  const maxSteps = 5000
  for (let i = 0; i < maxSteps; i++) {
    const [x, y, z, vx, vy, vz] = st
    const r1 = Math.hypot(x - x1, y, z)
    const speed = Math.hypot(vx, vy, vz)
    const cj = jacobiConstant(x, y, z, vx, vy, vz, q)
    const cjErr = Math.abs(cj - jacobi0)
    if (cjErr > maxJacobiError) maxJacobiError = cjErr

    if (i > 0) {
      const prev = samples[i - 1]
      arcLength += Math.hypot(x - prev.x, y - prev.y, z - prev.z)
    }
    samples.push({ t, x, y, z, vx, vy, vz, r1, speed, jacobi: cj, arcLength })

    if (r1 < rMin) {
      rMin = r1
      tMin = t
      minIndex = i
    }

    // Detect the first planar self-intersection after periastron (where the stream shocks onto itself).
    if (i > minIndex + 20 && crossIndex < 0) {
      const p3 = samples[i - 1]
      const p4 = samples[i]
      const d2x = p4.x - p3.x
      const d2y = p4.y - p3.y
      for (let k = 1; k < minIndex; k++) {
        const p1 = samples[k - 1]
        const p2 = samples[k]
        const d1x = p2.x - p1.x
        const d1y = p2.y - p1.y
        const denom = d1x * d2y - d1y * d2x
        if (Math.abs(denom) < 1e-12) continue
        const u1 = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom
        const u2 = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom
        if (u1 >= 0 && u1 <= 1 && u2 >= 0 && u2 <= 1) {
          crossIndex = i
          const ix = p1.x + u1 * d1x
          const iy = p1.y + u1 * d1y
          tCross = p3.t + u2 * (p4.t - p3.t)
          rCross = Math.hypot(ix - x1, iy)
          crossPoint = [ix, iy]
          // Snap final sample to the exact intersection point so curves terminate cleanly.
          const frac = u2
          const iz = p3.z + frac * (p4.z - p3.z)
          const ivx = p3.vx + frac * (p4.vx - p3.vx)
          const ivy = p3.vy + frac * (p4.vy - p3.vy)
          const ivz = p3.vz + frac * (p4.vz - p3.vz)
          const iArc = p3.arcLength + Math.hypot(ix - p3.x, iy - p3.y, iz - p3.z)
          samples[i] = {
            t: tCross,
            x: ix,
            y: iy,
            z: iz,
            vx: ivx,
            vy: ivy,
            vz: ivz,
            r1: rCross,
            speed: Math.hypot(ivx, ivy, ivz),
            jacobi: jacobiConstant(ix, iy, iz, ivx, ivy, ivz, q),
            arcLength: iArc,
          }
          break
        }
      }
      if (crossIndex >= 0) break
    }

    const dt = Math.max(0.00015, Math.min(0.0025, 0.012 * r1 * Math.sqrt(r1 / m1)))
    const k1 = ballisticDeriv(st, q)
    const s2: State6 = [
      st[0] + 0.5 * dt * k1[0],
      st[1] + 0.5 * dt * k1[1],
      st[2] + 0.5 * dt * k1[2],
      st[3] + 0.5 * dt * k1[3],
      st[4] + 0.5 * dt * k1[4],
      st[5] + 0.5 * dt * k1[5],
    ]
    const k2 = ballisticDeriv(s2, q)
    const s3: State6 = [
      st[0] + 0.5 * dt * k2[0],
      st[1] + 0.5 * dt * k2[1],
      st[2] + 0.5 * dt * k2[2],
      st[3] + 0.5 * dt * k2[3],
      st[4] + 0.5 * dt * k2[4],
      st[5] + 0.5 * dt * k2[5],
    ]
    const k3 = ballisticDeriv(s3, q)
    const s4: State6 = [
      st[0] + dt * k3[0],
      st[1] + dt * k3[1],
      st[2] + dt * k3[2],
      st[3] + dt * k3[3],
      st[4] + dt * k3[4],
      st[5] + dt * k3[5],
    ]
    const k4 = ballisticDeriv(s4, q)
    st = [
      st[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      st[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      st[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
      st[3] + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
      st[4] + (dt / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]),
      st[5] + (dt / 6) * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]),
    ]
    t += dt
  }

  const peri = samples[minIndex]
  // Inertial specific angular momentum about M₁: j = (r × v_rot)_z + Ω r² (with Ω = 1).
  const jAtMin = (peri.x - x1) * peri.vy - peri.y * peri.vx + peri.r1 * peri.r1
  const rCircDynamical = (1 + q) * jAtMin * jAtMin
  const rCircExactB1 = (1 + q) * Math.pow(lagrange.b1, 4)

  if (crossIndex < 0) {
    crossIndex = samples.length - 1
    const last = samples[crossIndex]
    tCross = last.t
    rCross = last.r1
    crossPoint = [last.x, last.y]
  }

  return {
    samples,
    minIndex,
    rMin,
    tMin,
    vAtMin: peri.speed,
    periastron: [peri.x, peri.y],
    jAtMin,
    rCircDynamical,
    rCircExactB1,
    crossIndex,
    tCross,
    rCross,
    crossPoint,
    jacobi0,
    maxJacobiError,
    launchAngleDeg,
  }
}

/** Sample the tracked ballistic fluid parcel along timeline fraction ∈ [0, 1].
 *  0 -> L₁ launch, 0.5 -> exact closest approach r_min, 1 -> stream self-intersection. */
export function sampleStreamAtFraction(stream: BallisticStream, fraction: number): ParcelSnapshot {
  const f = Math.max(0, Math.min(1, fraction))
  const samples = stream.samples
  const tTarget = f <= 0.5
    ? (f / 0.5) * stream.tMin
    : stream.tMin + ((f - 0.5) / 0.5) * (stream.tCross - stream.tMin)

  // Binary search on monotonically increasing sample time t.
  let lo = 0
  let hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid].t <= tTarget) lo = mid
    else hi = mid
  }
  const a = samples[lo]
  const b = samples[hi]
  const span = b.t - a.t
  const u = span > 1e-12 ? Math.max(0, Math.min(1, (tTarget - a.t) / span)) : 0
  const x = a.x + u * (b.x - a.x)
  const y = a.y + u * (b.y - a.y)
  const z = a.z + u * (b.z - a.z)
  const vx = a.vx + u * (b.vx - a.vx)
  const vy = a.vy + u * (b.vy - a.vy)
  const vz = a.vz + u * (b.vz - a.vz)
  const r1 = a.r1 + u * (b.r1 - a.r1)
  const speed = Math.hypot(vx, vy, vz)
  const jacobi = a.jacobi + u * (b.jacobi - a.jacobi)
  const stage: ParcelSnapshot['stage'] = f < 0.04
    ? 'launch'
    : f < 0.46
      ? 'infall'
      : f <= 0.54
        ? 'periastron'
        : f < 0.96
          ? 'return'
          : 'impact'
  return { t: tTarget, x, y, z, vx, vy, vz, r1, speed, jacobi, stage }
}

/** Sample a smooth closed equatorial contour of a lobe Φ(x, y, 0) = phiTarget ≤ Φ_{L1}. */
export function equatorialLobeContour(
  q: number,
  lobe: LobeSide,
  phiTarget: number,
  halfSamples = 44,
): Vec2[] {
  const { x1, x2 } = binaryGeometry(q)
  const lagrange = solveLagrangePoints(q)
  const xc = lobe === 'donor' ? x2 : x1
  const dirSign = lobe === 'donor' ? -1 : 1
  const rMax = lobe === 'donor' ? lagrange.b2 : lagrange.b1
  const isCritical = Math.abs(phiTarget - lagrange.l1.phi) < 1e-9

  const upper: Vec2[] = []
  for (let i = 0; i <= halfSamples; i++) {
    // Cluster samples near θ = 0 so the sharp conical L₁ cusp resolves crisply.
    const u = i / halfSamples
    const theta = Math.PI * (isCritical ? Math.pow(u, 1.35) : u)
    const ux = dirSign * Math.cos(theta)
    const uy = Math.sin(theta)
    const r = i === 0 && isCritical ? rMax : rocheRayRadius(q, lobe, ux, uy, 0, phiTarget, rMax)
    upper.push([xc + r * ux, r * uy])
  }
  const contour: Vec2[] = [...upper]
  for (let i = halfSamples - 1; i >= 0; i--) {
    contour.push([upper[i][0], -upper[i][1]])
  }
  return contour
}

/**
 * 2D marching squares on Φ(x, y, 0) = level with segment chaining into continuous polylines.
 * Used for outer common-envelope equipotentials (Φ_{L2}, Φ_{L3}) that enclose both stars.
 */
export function marchingSquaresContours(
  q: number,
  level: number,
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number },
  nx = 64,
  ny = 52,
): Vec2[][] {
  const { xMin, xMax, yMin, yMax } = bounds
  const dx = (xMax - xMin) / nx
  const dy = (yMax - yMin) / ny
  const grid = new Float64Array((nx + 1) * (ny + 1))

  for (let j = 0; j <= ny; j++) {
    const y = yMin + j * dy
    for (let i = 0; i <= nx; i++) {
      const x = xMin + i * dx
      const v = rochePotential(x, y, 0, q)
      // Clamp singular wells near M₁, M₂ so interpolation stays finite.
      grid[j * (nx + 1) + i] = Math.max(-25, Number.isFinite(v) ? v : -25) - level
    }
  }

  type EdgeVertex = { key: string; pt: Vec2 }
  const segments: [EdgeVertex, EdgeVertex][] = []
  const interp = (ax: number, ay: number, va: number, bx: number, by: number, vb: number): Vec2 => {
    const denom = vb - va
    const t = Math.abs(denom) < 1e-12 ? 0.5 : Math.max(0, Math.min(1, -va / denom))
    return [ax + t * (bx - ax), ay + t * (by - ay)]
  }

  for (let j = 0; j < ny; j++) {
    const y0 = yMin + j * dy
    const y1 = y0 + dy
    const row0 = j * (nx + 1)
    const row1 = (j + 1) * (nx + 1)
    for (let i = 0; i < nx; i++) {
      const x0 = xMin + i * dx
      const x1 = x0 + dx
      const v0 = grid[row0 + i]
      const v1 = grid[row0 + i + 1]
      const v2 = grid[row1 + i + 1]
      const v3 = grid[row1 + i]
      const idx = (v0 >= 0 ? 1 : 0) | (v1 >= 0 ? 2 : 0) | (v2 >= 0 ? 4 : 0) | (v3 >= 0 ? 8 : 0)
      if (idx === 0 || idx === 15) continue
      const e0 = (): EdgeVertex => ({ key: `h:${i}:${j}`, pt: interp(x0, y0, v0, x1, y0, v1) })
      const e1 = (): EdgeVertex => ({ key: `v:${i + 1}:${j}`, pt: interp(x1, y0, v1, x1, y1, v2) })
      const e2 = (): EdgeVertex => ({ key: `h:${i}:${j + 1}`, pt: interp(x1, y1, v2, x0, y1, v3) })
      const e3 = (): EdgeVertex => ({ key: `v:${i}:${j}`, pt: interp(x0, y1, v3, x0, y0, v0) })
      switch (idx) {
        case 1: case 14: segments.push([e3(), e0()]); break
        case 2: case 13: segments.push([e0(), e1()]); break
        case 3: case 12: segments.push([e3(), e1()]); break
        case 4: case 11: segments.push([e1(), e2()]); break
        case 6: case 9: segments.push([e0(), e2()]); break
        case 7: case 8: segments.push([e3(), e2()]); break
        case 5: {
          const centre = 0.25 * (v0 + v1 + v2 + v3)
          if (centre >= 0) { segments.push([e3(), e2()]); segments.push([e0(), e1()]) }
          else { segments.push([e3(), e0()]); segments.push([e1(), e2()]) }
          break
        }
        case 10: {
          const centre = 0.25 * (v0 + v1 + v2 + v3)
          if (centre >= 0) { segments.push([e3(), e0()]); segments.push([e1(), e2()]) }
          else { segments.push([e3(), e2()]); segments.push([e0(), e1()]) }
          break
        }
      }
    }
  }

  // Chain adjacent segments by exact integer grid-edge ID for watertight closed contours.
  const adj = new Map<string, number[]>()
  segments.forEach(([a, b], idx) => {
    const la = adj.get(a.key); if (la) la.push(idx); else adj.set(a.key, [idx])
    const lb = adj.get(b.key); if (lb) lb.push(idx); else adj.set(b.key, [idx])
  })

  const used = new Uint8Array(segments.length)
  const chains: Vec2[][] = []

  for (let start = 0; start < segments.length; start++) {
    if (used[start]) continue
    used[start] = 1
    const chain: EdgeVertex[] = [segments[start][0], segments[start][1]]

    while (true) {
      const tailKey = chain[chain.length - 1].key
      const candidates = adj.get(tailKey) ?? []
      let found = -1
      let nextV: EdgeVertex | undefined
      for (const idx of candidates) {
        if (used[idx]) continue
        const [a, b] = segments[idx]
        if (a.key === tailKey) { found = idx; nextV = b; break }
        if (b.key === tailKey) { found = idx; nextV = a; break }
      }
      if (found < 0 || !nextV) break
      used[found] = 1
      chain.push(nextV)
    }

    const prefix: EdgeVertex[] = []
    while (true) {
      const headKey = prefix.length ? prefix[prefix.length - 1].key : chain[0].key
      const candidates = adj.get(headKey) ?? []
      let found = -1
      let prevV: EdgeVertex | undefined
      for (const idx of candidates) {
        if (used[idx]) continue
        const [a, b] = segments[idx]
        if (a.key === headKey) { found = idx; prevV = b; break }
        if (b.key === headKey) { found = idx; prevV = a; break }
      }
      if (found < 0 || !prevV) break
      used[found] = 1
      prefix.push(prevV)
    }

    if (prefix.length) {
      prefix.reverse()
      chains.push([...prefix, ...chain].map(v => v.pt))
    } else {
      chains.push(chain.map(v => v.pt))
    }
  }

  // Keep only substantial contour arcs (drop tiny numerical flecks near box corners).
  return chains.filter(c => c.length >= 10)
}

/** Keep only closed contour loops that enclose the binary inside the outer saddle ridge. */
function closedInnerContours(chains: Vec2[][], maxAbsX: number, maxAbsY: number): Vec2[][] {
  return chains.filter(chain => {
    const first = chain[0]
    const last = chain[chain.length - 1]
    const isClosed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.08
    if (!isClosed) return false
    return chain.every(([x, y]) => Math.abs(x) <= maxAbsX && Math.abs(y) <= maxAbsY)
  })
}

let cachedRadiusCurve: RadiusCurveSample[] | undefined

/** Precomputed Eggleton R_L/a, Lubow-Shu R_circ/a, and RK4 r_min/a across log₁₀(q) ∈ [log₁₀ 0.15, log₁₀ 3.0]. */
export function radiusVsMassRatioCurve(count = 45): RadiusCurveSample[] {
  if (count === 45 && cachedRadiusCurve) return cachedRadiusCurve
  const logMin = Math.log10(Q_MIN)
  const logMax = Math.log10(Q_MAX)
  const samples: RadiusCurveSample[] = []
  for (let i = 0; i < count; i++) {
    const log10q = logMin + ((logMax - logMin) * i) / (count - 1)
    const q = Math.pow(10, log10q)
    const stream = integrateBallisticStream(q)
    samples.push({
      q,
      log10q,
      rDonor: eggletonRadius(q),
      rAccretor: eggletonRadius(1 / q),
      rCirc: circularisationRadius(q),
      rMin: stream.rMin,
    })
  }
  if (count === 45) cachedRadiusCurve = samples
  return samples
}

const coreCache = new Map<string, RocheCoreData>()
const fillCache = new Map<string, { donorFill: DonorFillState; donorStarXY: Vec2[] }>()
let frameCache: { key: string; state: RocheState } | undefined

function computeCore(q: number): RocheCoreData {
  const key = q.toFixed(4)
  const hit = coreCache.get(key)
  if (hit) return hit

  const geometry = binaryGeometry(q)
  const lagrange = solveLagrangePoints(q)
  const rDonorEggleton = eggletonRadius(q)
  const rAccretorEggleton = eggletonRadius(1 / q)
  const rDonorVolume = rocheVolumeRadius(q, 'donor', lagrange.l1.phi, 28, 10)
  const rAccretorVolume = rocheVolumeRadius(q, 'accretor', lagrange.l1.phi, 28, 10)
  const rCirc = circularisationRadius(q)
  const b1Approx = plavecKratochvilB1(q)
  const stream = integrateBallisticStream(q)
  const donorCriticalXY = equatorialLobeContour(q, 'donor', lagrange.l1.phi, 44)
  const accretorCriticalXY = equatorialLobeContour(q, 'accretor', lagrange.l1.phi, 44)

  const bounds = { xMin: -1.42, xMax: 1.42, yMin: -1.12, yMax: 1.12 }
  // Two nested closed common-envelope peanuts between Φ_{L1} and Φ_{L2}, strictly inside the L₂ ridge.
  const phiInnerEnv = lagrange.l1.phi + 0.42 * (lagrange.l2.phi - lagrange.l1.phi)
  const phiNearL2 = lagrange.l1.phi + 0.90 * (lagrange.l2.phi - lagrange.l1.phi)
  const commonEnvelopeXY = closedInnerContours(
    marchingSquaresContours(q, phiInnerEnv, bounds, 64, 50),
    1.30,
    0.96,
  )
  const outerL2ContoursXY = closedInnerContours(
    marchingSquaresContours(q, phiNearL2, bounds, 64, 50),
    1.30,
    1.02,
  )
  // Full L₂ level (including outer wings) trimmed to keep only clean inner/mid arcs for shells mode.
  const outerL3ContoursXY = closedInnerContours(
    marchingSquaresContours(q, lagrange.l1.phi + 0.68 * (lagrange.l2.phi - lagrange.l1.phi), bounds, 64, 50),
    1.30,
    1.0,
  )

  const core: RocheCoreData = {
    geometry,
    lagrange,
    rDonorEggleton,
    rAccretorEggleton,
    rDonorVolume,
    rAccretorVolume,
    rCirc,
    b1Approx,
    stream,
    orbitalExponent: 2 * (q - 1),
    donorCriticalXY,
    accretorCriticalXY,
    outerL2ContoursXY,
    outerL3ContoursXY,
    commonEnvelopeXY,
  }
  if (coreCache.size > 48) coreCache.clear()
  coreCache.set(key, core)
  return core
}

function computeFill(q: number, fill: number, core: RocheCoreData): { donorFill: DonorFillState; donorStarXY: Vec2[] } {
  const key = `${q.toFixed(4)}|${fill.toFixed(4)}`
  const hit = fillCache.get(key)
  if (hit) return hit
  const donorFill = donorFillEquipotential(q, fill, core.lagrange, core.rDonorVolume)
  const donorStarXY = donorFill.overflowing
    ? core.donorCriticalXY
    : equatorialLobeContour(q, 'donor', donorFill.phiStar, 36)
  const entry = { donorFill, donorStarXY }
  if (fillCache.size > 64) fillCache.clear()
  fillCache.set(key, entry)
  return entry
}

/**
 * Full cached Roche binary state for the Lab scene, readouts, and linked SVG plate.
 */
export function rocheState(controls: RocheControls, fraction: number): RocheState {
  const q = Math.max(Q_MIN, Math.min(Q_MAX, controls.q))
  const fill = Math.max(FILL_MIN, Math.min(FILL_MAX, controls.fill))
  const streamView: StreamViewMode = controls.streamView >= 0.5 ? 1 : 0
  const frac = Math.max(0, Math.min(1, fraction))
  const key = `${q.toFixed(4)}|${fill.toFixed(4)}|${streamView}|${frac.toFixed(5)}`
  if (frameCache?.key === key) return frameCache.state

  const core = computeCore(q)
  const { donorFill, donorStarXY } = computeFill(q, fill, core)
  const parcel = sampleStreamAtFraction(core.stream, frac)

  const state: RocheState = {
    controls: { q, fill, streamView },
    fraction: frac,
    core,
    donorFill,
    donorStarXY,
    parcel,
  }
  frameCache = { key, state }
  return state
}
