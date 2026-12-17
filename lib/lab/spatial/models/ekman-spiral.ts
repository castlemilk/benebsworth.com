/**
 * Exact Ekman (1905) steady turbulent wind-driven ocean surface boundary layer.
 *
 * Conventions and units.
 * - Right-handed geophysical coordinates: x east, y north, z upward with z = 0 at the sea surface
 *   and z <= 0 inside a deep, horizontally homogeneous ocean.
 * - Horizontal velocity is w(z) = u(z) + i v(z) (m/s), where u is eastward and v is northward.
 * - Steady surface wind stress points strictly northward: tau_x = 0, tau_y = WIND_STRESS (0.10 N/m^2,
 *   representative of a steady ~8 m/s wind). Seawater density is RHO_WATER = 1025 kg/m^3.
 * - Earth rotation rate OMEGA = 7.292115e-5 rad/s. Signed Coriolis parameter f = 2 * OMEGA * s * sin(|phi|),
 *   where phi is latitude magnitude in [10, 70] deg and s = sgn(hemisphere) in {+1 (NH), -1 (SH)}.
 * - Governing momentum balance: -f v = A_z d^2u/dz^2, +f u = A_z d^2v/dz^2, equivalently
 *   i f w(z) = A_z d^2w/dz^2, subject to rho_0 A_z dw/dz|_{z=0} = i tau_y and w(z -> -inf) = 0.
 * - Depth scales: e-folding scale d_E = sqrt(2 A_z / |f|) (m), and Ekman reversal depth
 *   D_E = pi * d_E = pi * sqrt(2 A_z / |f|) (m) where current points 180 deg opposite to the surface
 *   at speed exp(-pi) = 4.321% of the surface speed V_0 = tau_y / (rho_0 sqrt(A_z |f|)).
 * - Exact solution for z <= 0 with xi = z / d_E <= 0:
 *     u(z) = s * V_0 * exp(xi) * cos(pi/4 + xi),   v(z) = V_0 * exp(xi) * sin(pi/4 + xi).
 *   In NH (s = +1), surface flow is 45 deg clockwise (right, northeast) of the northward wind and
 *   spirals clockwise with depth; in SH (s = -1), surface flow is 45 deg anticlockwise (left,
 *   northwest) and spirals anticlockwise with depth.
 * - Exact net Ekman mass transport: M_E = int_{-inf}^0 rho_0 w(z) dz = tau_y / f (kg/(m s)), purely
 *   zonal (M_x = tau_y / f, M_y = 0): 90 deg right (east) in NH, 90 deg left (west) in SH, and
 *   strictly independent of vertical eddy viscosity A_z. Volume transport is U_E = M_E / rho_0 (m^2/s).
 * - Deflection angles are measured clockwise from north (the wind direction) in degrees, so positive
 *   angles lie to the right of the wind and negative angles lie to the left.
 */

export const OMEGA = 7.292115e-5
export const RHO_WATER = 1025
export const WIND_STRESS = 0.10
export const DEG = Math.PI / 180

/** Vertical extent drawn in the 3D scene and profile plate, in units of the e-folding depth d_E. */
export const MAX_DEPTH_RATIO = 3.5
/** Timeline fraction for one e-folding depth (z = -d_E). */
export const E_FOLD_FRACTION = 1 / MAX_DEPTH_RATIO
/** Timeline fraction for the Ekman reversal depth (z = -D_E = -pi * d_E). */
export const REVERSAL_FRACTION = Math.PI / MAX_DEPTH_RATIO

export type EkmanControls = {
  /** Latitude magnitude in degrees, strictly positive to exclude the equatorial singularity. */
  latitude: number
  /** Constant vertical turbulent eddy viscosity A_z in m^2/s. */
  viscosity: number
  /** Hemisphere sign: >= 0 for Northern (+1), < 0 for Southern (-1). */
  hemisphere: number
}

export type EkmanScales = {
  latitudeDeg: number
  signedLatitudeDeg: number
  viscosity: number
  sign: 1 | -1
  f: number
  absF: number
  /** e-folding depth scale d_E = sqrt(2 A_z / |f|) in metres. */
  dE: number
  /** Ekman reversal depth D_E = pi * d_E in metres. */
  DE: number
  /** Surface current speed V_0 = tau_y / (rho_0 sqrt(A_z |f|)) in m/s. */
  surfaceSpeed: number
  /** Bottom of the drawn water column (3.5 * d_E) in metres (positive magnitude). */
  maxDepth: number
}

export type VelocitySample = {
  /** Depth coordinate z <= 0 in metres. */
  z: number
  /** Dimensionless depth xi = z / d_E <= 0. */
  xi: number
  /** Eastward velocity u(z) in m/s. */
  u: number
  /** Northward velocity v(z) in m/s. */
  v: number
  /** Horizontal speed sqrt(u^2 + v^2) in m/s. */
  speed: number
  /** Fraction of surface speed exp(z / d_E). */
  speedRatio: number
  /** Cumulative turning angle clockwise from north (the wind direction), in degrees. */
  deflectionDeg: number
  /** Eastward turbulent vertical shear stress tau_x(z) in N/m^2. */
  tauX: number
  /** Northward turbulent vertical shear stress tau_y(z) in N/m^2. */
  tauY: number
}

export type TransportVector = {
  /** Eastward mass transport M_x in kg/(m s). */
  mx: number
  /** Northward mass transport M_y in kg/(m s). */
  my: number
  /** Eastward volume transport U_x = M_x / rho_0 in m^2/s. */
  ux: number
  /** Northward volume transport U_y = M_y / rho_0 in m^2/s. */
  uy: number
  /** Total mass transport magnitude in kg/(m s). */
  magnitudeMass: number
  /** Total volume transport magnitude in m^2/s. */
  magnitudeVolume: number
  /** Direction clockwise from north in degrees (+90 east, -90 west). */
  angleDeg: number
}

export type EkmanState = {
  scales: EkmanScales
  fraction: number
  /** Active depth coordinate z <= 0 set by the timeline, in metres. */
  activeDepth: number
  active: VelocitySample
  surface: VelocitySample
  eFold: VelocitySample
  reversal: VelocitySample
  transport: TransportVector
  cumulative: TransportVector
  /** Twenty stacked horizontal velocity layers from z = 0 to z = -3.5 d_E. */
  layers: VelocitySample[]
  /** Dense curve of velocity samples for the 3D helix and 2D hodograph. */
  spiral: VelocitySample[]
}

export function hemisphereSign(hemisphere: number): 1 | -1 {
  return hemisphere >= 0 ? 1 : -1
}

/** Signed Coriolis parameter f = 2 * OMEGA * sin(signedLatitude) in s^-1. */
export function coriolisParameter(latitudeDeg: number, hemisphere: number): number {
  const sign = hemisphereSign(hemisphere)
  return 2 * OMEGA * sign * Math.sin(Math.abs(latitudeDeg) * DEG)
}

/** Characteristic depth scales and surface speed for the steady Ekman boundary layer. */
export function ekmanScales({ latitude, viscosity, hemisphere }: EkmanControls): EkmanScales {
  const sign = hemisphereSign(hemisphere)
  const latitudeDeg = Math.abs(latitude)
  const f = coriolisParameter(latitudeDeg, sign)
  const absF = Math.abs(f)
  const dE = Math.sqrt((2 * viscosity) / absF)
  const DE = Math.PI * dE
  const surfaceSpeed = WIND_STRESS / (RHO_WATER * Math.sqrt(viscosity * absF))
  return {
    latitudeDeg,
    signedLatitudeDeg: sign * latitudeDeg,
    viscosity,
    sign,
    f,
    absF,
    dE,
    DE,
    surfaceSpeed,
    maxDepth: MAX_DEPTH_RATIO * dE,
  }
}

/** Evaluate the exact Ekman (1905) velocity and turbulent shear stress at depth z <= 0 (metres). */
export function ekmanVelocity(controls: EkmanControls, z: number): VelocitySample {
  const { sign, dE, surfaceSpeed } = ekmanScales(controls)
  return sampleFromScales(sign, dE, surfaceSpeed, z)
}

function sampleFromScales(sign: 1 | -1, dE: number, surfaceSpeed: number, z: number): VelocitySample {
  const xi = z / dE
  const decay = Math.exp(xi)
  const phase = Math.PI / 4 + xi
  const u = sign * surfaceSpeed * decay * Math.cos(phase)
  const v = surfaceSpeed * decay * Math.sin(phase)
  const speed = surfaceSpeed * decay
  const deflectionDeg = sign * (45 - (xi * 180) / Math.PI)
  const tauX = -sign * WIND_STRESS * decay * Math.sin(xi)
  const tauY = WIND_STRESS * decay * Math.cos(xi)
  return { z, xi, u, v, speed, speedRatio: decay, deflectionDeg, tauX, tauY }
}

/** Exact full-column Ekman transport integrated from z = -infinity to z = 0. */
export function ekmanTransport(controls: EkmanControls): TransportVector {
  const { f, sign } = ekmanScales(controls)
  const mx = WIND_STRESS / f
  const my = 0
  const ux = mx / RHO_WATER
  const uy = 0
  return {
    mx,
    my,
    ux,
    uy,
    magnitudeMass: Math.abs(mx),
    magnitudeVolume: Math.abs(ux),
    angleDeg: sign * 90,
  }
}

/** Exact cumulative Ekman transport integrated from depth z <= 0 up to the sea surface z = 0. */
export function cumulativeTransport(controls: EkmanControls, z: number): TransportVector {
  const { f, absF, dE } = ekmanScales(controls)
  const xi = z / dE
  const decay = Math.exp(xi)
  const mx = (WIND_STRESS / f) * (1 - decay * Math.cos(xi))
  const my = -(WIND_STRESS / absF) * decay * Math.sin(xi)
  const ux = mx / RHO_WATER
  const uy = my / RHO_WATER
  const magnitudeMass = Math.hypot(mx, my)
  const magnitudeVolume = magnitudeMass / RHO_WATER
  const angleDeg = magnitudeMass > 1e-12 ? Math.atan2(mx, my) / DEG : 0
  return { mx, my, ux, uy, magnitudeMass, magnitudeVolume, angleDeg }
}

/**
 * Independent composite Simpson quadrature of int_{-depthRatio*dE}^0 rho_0 (u(z), v(z)) dz,
 * used to verify the closed-form vertical transport integral numerically.
 */
export function numericalTransport(controls: EkmanControls, depthRatio = 18, steps = 2000): { mx: number; my: number } {
  const { sign, dE, surfaceSpeed } = ekmanScales(controls)
  const n = steps % 2 === 0 ? steps : steps + 1
  const depth = depthRatio * dE
  const dz = depth / n
  let sumU = 0
  let sumV = 0
  for (let i = 0; i <= n; i++) {
    const z = -i * dz
    const weight = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2
    const sample = sampleFromScales(sign, dE, surfaceSpeed, z)
    sumU += weight * sample.u
    sumV += weight * sample.v
  }
  return { mx: (RHO_WATER * sumU * dz) / 3, my: (RHO_WATER * sumV * dz) / 3 }
}

/**
 * Surface mechanical power input tau_y * v(0) and numerically integrated turbulent viscous
 * dissipation int rho_0 A_z (|du/dz|^2 + |dv/dz|^2) dz (both in W/m^2).
 */
export function energyBudget(controls: EkmanControls, depthRatio = 12, steps = 3000): { windPowerIn: number; viscousDissipation: number } {
  const { sign, dE, surfaceSpeed, viscosity } = ekmanScales(controls)
  const surface = sampleFromScales(sign, dE, surfaceSpeed, 0)
  const windPowerIn = WIND_STRESS * surface.v
  const depth = depthRatio * dE
  const dz = depth / steps
  // Analytical |dw/dz|^2 = (2 / d_E^2) * V_0^2 * exp(2 z / d_E), checked via central differences here.
  const h = 1e-4 * dE
  let sum = 0
  for (let i = 0; i < steps; i++) {
    const z = -(i + 0.5) * dz
    const up = sampleFromScales(sign, dE, surfaceSpeed, z + h)
    const down = sampleFromScales(sign, dE, surfaceSpeed, z - h)
    const dudz = (up.u - down.u) / (2 * h)
    const dvdz = (up.v - down.v) / (2 * h)
    sum += dudz * dudz + dvdz * dvdz
  }
  return { windPowerIn, viscousDissipation: RHO_WATER * viscosity * sum * dz }
}

/** Sample `count` equally spaced horizontal velocity layers across z in [0, -3.5 d_E]. */
export function sampleColumn(controls: EkmanControls, count: number): VelocitySample[] {
  const { sign, dE, surfaceSpeed, maxDepth } = ekmanScales(controls)
  return Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? i / (count - 1) : 0
    return sampleFromScales(sign, dE, surfaceSpeed, -t * maxDepth)
  })
}

/** Timeline fraction in [0, 1] -> active depth coordinate z in [0, -3.5 d_E] (metres). */
export function depthAtFraction(controls: EkmanControls, fraction: number): number {
  const clamped = Math.min(1, Math.max(0, fraction))
  return -clamped * ekmanScales(controls).maxDepth
}

let cached: { key: string; state: EkmanState } | undefined

/**
 * Full cached Ekman boundary-layer state for one parameter setting and timeline position.
 * Scene, readouts and SVG plate share this single evaluation per frame.
 */
export function ekmanState(controls: EkmanControls, fraction: number): EkmanState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const sign = hemisphereSign(controls.hemisphere)
  const key = `${controls.latitude}|${controls.viscosity}|${sign}|${clamped}`
  if (cached?.key === key) return cached.state
  const scales = ekmanScales(controls)
  const activeDepth = -clamped * scales.maxDepth
  const active = sampleFromScales(scales.sign, scales.dE, scales.surfaceSpeed, activeDepth)
  const surface = sampleFromScales(scales.sign, scales.dE, scales.surfaceSpeed, 0)
  const eFold = sampleFromScales(scales.sign, scales.dE, scales.surfaceSpeed, -scales.dE)
  const reversal = sampleFromScales(scales.sign, scales.dE, scales.surfaceSpeed, -scales.DE)
  const transport = ekmanTransport(controls)
  const cumulative = cumulativeTransport(controls, activeDepth)
  const layers = sampleColumn(controls, 20)
  const spiral = sampleColumn(controls, 96)
  const state: EkmanState = {
    scales,
    fraction: clamped,
    activeDepth,
    active,
    surface,
    eFold,
    reversal,
    transport,
    cumulative,
    layers,
    spiral,
  }
  cached = { key, state }
  return state
}
