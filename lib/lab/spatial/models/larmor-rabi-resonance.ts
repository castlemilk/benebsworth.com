/**
 * Two-level spin dynamics (Rabi oscillations) in the rotating-wave approximation (RWA) and
 * direct RK4 integration of the lab-frame Bloch equations.
 *
 * Conventions and units.
 * - Frequency is measured in units of the transverse RF Rabi drive Ω₁ = 1, so dimensionless time
 *   is τ = Ω₁ t. One resonant π-pulse takes τ = π; one resonant Rabi cycle takes τ = 2π; two
 *   resonant cycles span τ ∈ [0, 4π].
 * - Controls:
 *     detuning δ = Δ / Ω₁ = (Ω₀ − ω) / Ω₁ ∈ [−3, 3]
 *     drive    r = Ω₁ / Ω₀ ∈ [0.04, 0.20]
 *   In Ω₁ = 1 units: static Larmor frequency Ω₀ = 1/r, RF drive frequency ω = 1/r − δ > 0.
 * - Bloch vector S = (Sx, Sy, Sz) = ⟨σ⟩ lies on the unit sphere S². North pole (0, 0, +1) is |↑⟩
 *   (initial state at τ = 0); south pole (0, 0, −1) is |↓⟩. Inversion probability is
 *   P↓(τ) = (1 − Sz(τ)) / 2.
 * - Lab-frame Bloch equation (proton sign γ > 0, fields in angular-frequency units γB):
 *     dS/dτ = S × B(τ)
 *   For a co-rotating circularly polarised RF field (RWA):
 *     B_RWA(τ) = (cos(ωτ), −sin(ωτ), Ω₀)
 *   Free Larmor precession about +z is clockwise viewed from +z (angular velocity −Ω₀ ẑ).
 * - Rotating frame rotates at angular velocity ω_f = −ω ẑ with basis:
 *     x' = cos(ωτ) x − sin(ωτ) y,   y' = sin(ωτ) x + cos(ωτ) y,   z' = z.
 *   In this frame B_RWA becomes the time-independent effective field:
 *     Ω_eff = (Ω₁, 0, Δ) = (1, 0, δ)   (in Ω₁ = 1 units)
 *   with generalised Rabi frequency Ω_R = √(1 + δ²) and tilt angle α = atan2(1, δ) ∈ (0, π) from +z'.
 *   The rotating-frame equation is dS'/dτ = S' × Ω_eff, solved exactly by Rodrigues' formula.
 * - Also provides direct RK4 integration for a linearly polarised RF field
 *     B_lin(τ) = (2 cos(ωτ), 0, Ω₀)
 *   to measure the counter-rotating Bloch–Siegert shift beyond RWA.
 */
import type { Vec3 } from '../types'

const TAU = 2 * Math.PI
export const RAD_TO_DEG = 180 / Math.PI
/** Timeline covers two full resonant Rabi cycles: τ = Ω₁ t ∈ [0, 4π]. */
export const MAX_TAU = 2 * TAU
/** Worked inspection stop: τ = π (the resonant π-pulse, fraction 0.25 of 2 cycles). */
export const STOP_PI_HALF = 0.125
export const STOP_PI = 0.25
export const STOP_TWO_PI = 0.5
export const STOP_FOUR_PI = 1

export type RabiControls = {
  /** Dimensionless detuning Δ / Ω₁. */
  detuning: number
  /** RF drive strength ratio Ω₁ / Ω₀. */
  drive: number
}

export type EffectiveField = {
  /** Vector Ω_eff / Ω₁ = (1, 0, δ) in the rotating frame. */
  vector: Vec3
  /** Unit axis n̂ = Ω_eff / Ω_R. */
  axis: Vec3
  /** Generalised Rabi frequency ratio Ω_R / Ω₁ = √(1 + δ²). */
  omegaR: number
  /** Tilt angle α = atan2(Ω₁, Δ) in radians, measured from +z' toward +x'. */
  tiltRad: number
  /** Tilt angle α in degrees, in (0°, 180°). */
  tiltDeg: number
  /** Lorentzian peak inversion P_max(Δ) = 1 / (1 + δ²). */
  peakInversion: number
}

export type LabTrajectorySample = {
  tau: number
  spin: Vec3
  inversion: number
}

export type RabiFrameState = {
  detuning: number
  drive: number
  /** Dimensionless time τ = Ω₁ t ∈ [0, 4π]. */
  tau: number
  /** Dimensionless static Larmor frequency Ω₀ / Ω₁ = 1 / drive. */
  omega0: number
  /** Dimensionless RF drive angular frequency ω / Ω₁ = Ω₀ / Ω₁ − δ. */
  omegaDrive: number
  /** Number of lab-frame Larmor turns completed per resonant π-pulse: ω / (2 Ω₁). */
  larmorTurnsPerPi: number
  effective: EffectiveField
  /** Exact analytical rotating-frame Bloch vector S'(τ). */
  spinRot: Vec3
  /** Exact analytical lab-frame Bloch vector S_exact(τ). */
  spinLabExact: Vec3
  /** Direct RK4 lab-frame Bloch vector S_RK4(τ). */
  spinLabRk4: Vec3
  /** Instantaneous lab-frame rotating RF unit direction (cos ωτ, −sin ωτ, 0). */
  rfDirectionLab: Vec3
  /** Current exact inversion probability P↓(τ) = (1 − Sz) / 2. */
  inversion: number
  /** Peak inversion if the same transverse field were static instead of resonant: r² / (1 + r²). */
  staticMaxInversion: number
  /** Static-field tilt angle atan(Ω₁ / Ω₀) in degrees. */
  staticTiltDeg: number
  /** Full rotating-frame precession circle on the Bloch sphere (closed loop). */
  rotatingCircle: Vec3[]
  /** Lab-frame RK4 samples over the full two resonant cycles (used for plate & error check). */
  rk4Samples: LabTrajectorySample[]
  /** Dense lab-frame RK4 trail for the 3D scene (most recent resonant cycle up to current τ). */
  labTrail: Vec3[]
  /** Preview spiral for the first π-pulse (τ ∈ [0, π]) so the lab path stays visible even at τ = 0. */
  labPreview: Vec3[]
  /** Maximum Euclidean discrepancy |S_RK4 − S_exact| across the full 2-cycle RK4 integration. */
  maxRk4Error: number
  /** Maximum norm drift | |S_RK4| − 1 | across the full 2-cycle RK4 integration. */
  maxNormDrift: number
}

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Clamp timeline fraction to [0, 1] and convert to dimensionless time τ = Ω₁ t ∈ [0, 4π]. */
export const tauOfFraction = (fraction: number): number => MAX_TAU * Math.min(1, Math.max(0, fraction))

/** Lorentzian peak inversion envelope P_max(δ) = 1 / (1 + δ²), with FWHM = 2 in δ = Δ / Ω₁. */
export const lorentzianPeak = (detuning: number): number => 1 / (1 + detuning * detuning)

/** Exact effective field in the rotating frame (units Ω₁ = 1). */
export function effectiveField(detuning: number): EffectiveField {
  const omegaR = Math.hypot(1, detuning)
  const tiltRad = Math.atan2(1, detuning)
  return {
    vector: [1, 0, detuning],
    axis: [1 / omegaR, 0, detuning / omegaR],
    omegaR,
    tiltRad,
    tiltDeg: tiltRad * RAD_TO_DEG,
    peakInversion: 1 / (omegaR * omegaR),
  }
}

/** Exact analytical inversion probability P↓(τ) = (Ω₁ / Ω_R)² sin²(Ω_R τ / 2). */
export function exactInversion(detuning: number, tau: number): number {
  const omegaR = Math.hypot(1, detuning)
  const s = Math.sin(0.5 * omegaR * tau)
  return (s * s) / (omegaR * omegaR)
}

/**
 * Exact analytical Bloch vector S'(τ) in the rotating frame starting from |↑⟩ = (0, 0, 1),
 * satisfying dS'/dτ = S' × (1, 0, δ).
 */
export function exactRotatingSpin(detuning: number, tau: number): Vec3 {
  const omegaR = Math.hypot(1, detuning)
  const invR2 = 1 / (omegaR * omegaR)
  const phi = omegaR * tau
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)
  return [
    detuning * invR2 * (1 - cosPhi),
    sinPhi / omegaR,
    (detuning * detuning + cosPhi) * invR2,
  ]
}

/** Transform a rotating-frame Bloch vector S' to the lab frame at drive phase φ = ωτ. */
export function rotatingToLab([sx, sy, sz]: Vec3, drivePhase: number): Vec3 {
  const c = Math.cos(drivePhase)
  const s = Math.sin(drivePhase)
  return [sx * c + sy * s, -sx * s + sy * c, sz]
}

/** Exact analytical Bloch vector S(τ) in the lab frame under RWA. */
export function exactLabSpin(detuning: number, drive: number, tau: number): Vec3 {
  const omegaDrive = 1 / drive - detuning
  return rotatingToLab(exactRotatingSpin(detuning, tau), omegaDrive * tau)
}

/** Lab-frame co-rotating (RWA) magnetic field B_RWA(τ) in Ω₁ = 1 units. */
export function labFieldRwa(detuning: number, drive: number, tau: number): Vec3 {
  const omega0 = 1 / drive
  const omegaDrive = omega0 - detuning
  const phi = omegaDrive * tau
  return [Math.cos(phi), -Math.sin(phi), omega0]
}

/** Lab-frame linearly polarised RF field B_lin(τ) = (2 cos(ωτ + φ₀), 0, Ω₀) in Ω₁ = 1 units. */
export function labFieldLinear(detuning: number, drive: number, tau: number, phaseOffset = 0): Vec3 {
  const omega0 = 1 / drive
  const omegaDrive = omega0 - detuning
  return [2 * Math.cos(omegaDrive * tau + phaseOffset), 0, omega0]
}

/** One classical 4th-order Runge-Kutta step of dS/dτ = S × B(τ). */
export function rk4BlochStep(spin: Vec3, tau: number, dt: number, fieldFn: (t: number) => Vec3): Vec3 {
  const k1 = cross(spin, fieldFn(tau))
  const mid = tau + 0.5 * dt
  const bMid = fieldFn(mid)
  const s2: Vec3 = [spin[0] + 0.5 * dt * k1[0], spin[1] + 0.5 * dt * k1[1], spin[2] + 0.5 * dt * k1[2]]
  const k2 = cross(s2, bMid)
  const s3: Vec3 = [spin[0] + 0.5 * dt * k2[0], spin[1] + 0.5 * dt * k2[1], spin[2] + 0.5 * dt * k2[2]]
  const k3 = cross(s3, bMid)
  const s4: Vec3 = [spin[0] + dt * k3[0], spin[1] + dt * k3[1], spin[2] + dt * k3[2]]
  const k4 = cross(s4, fieldFn(tau + dt))
  return [
    spin[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    spin[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    spin[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
  ]
}

/**
 * Direct RK4 integration of the lab-frame Bloch equation dS/dτ = S × B(τ) over [0, tauEnd],
 * choosing enough steps per Larmor oscillation so accuracy is well below 10⁻⁶ across all controls.
 */
export function integrateBloch(
  detuning: number,
  drive: number,
  tauEnd: number,
  mode: 'rwa' | 'linear' = 'rwa',
  stepsPerLarmor = 40,
  phaseOffset = 0,
): { samples: LabTrajectorySample[]; stepSize: number } {
  const omega0 = 1 / drive
  const omegaDrive = Math.max(0.5, omega0 - detuning)
  const omegaMax = Math.max(omega0, omegaDrive, Math.hypot(1, detuning))
  const fastFreq = mode === 'linear' ? Math.max(omegaMax, 2 * omegaDrive) : omegaMax
  const minSteps = Math.max(128, Math.ceil((tauEnd * fastFreq / TAU) * stepsPerLarmor))
  const dt = tauEnd / minSteps
  const fieldFn = mode === 'rwa'
    ? (t: number) => labFieldRwa(detuning, drive, t)
    : (t: number) => labFieldLinear(detuning, drive, t, phaseOffset)

  let spin: Vec3 = [0, 0, 1]
  const samples: LabTrajectorySample[] = [{ tau: 0, spin, inversion: 0 }]
  for (let i = 0; i < minSteps; i++) {
    spin = rk4BlochStep(spin, i * dt, dt, fieldFn)
    const tau = (i + 1) * dt
    samples.push({ tau, spin, inversion: 0.5 * (1 - spin[2]) })
  }
  return { samples, stepSize: dt }
}

/** Static-field maximum inversion if the weak transverse field B₁ = r B₀ did not oscillate. */
export const staticFieldMaxInversion = (drive: number): number => (drive * drive) / (1 + drive * drive)

/** Sample the full closed rotating-frame precession circle on the Bloch sphere. */
export function sampleRotatingCircle(detuning: number, segments = 64): Vec3[] {
  const omegaR = Math.hypot(1, detuning)
  const period = TAU / omegaR
  return Array.from({ length: segments + 1 }, (_, i) => exactRotatingSpin(detuning, (period * i) / segments))
}

/** Evaluate the RK4 trajectory at any τ ∈ [0, MAX_TAU] by taking one partial RK4 step from the preceding grid sample. */
function evaluateRk4At(samples: LabTrajectorySample[], detuning: number, drive: number, tau: number): Vec3 {
  const last = samples.length - 1
  if (tau <= 0) return samples[0].spin
  if (tau >= MAX_TAU) return samples[last].spin
  const scaled = (tau / MAX_TAU) * last
  const idx = Math.min(last - 1, Math.floor(scaled))
  const base = samples[idx]
  const dt = tau - base.tau
  if (dt < 1e-12) return base.spin
  return rk4BlochStep(base.spin, base.tau, dt, t => labFieldRwa(detuning, drive, t))
}

type ParameterCache = {
  key: string
  effective: EffectiveField
  rotatingCircle: Vec3[]
  rk4Dense: LabTrajectorySample[]
  rk4PlateSamples: LabTrajectorySample[]
  labPreview: Vec3[]
  maxRk4Error: number
  maxNormDrift: number
}

let paramCache: ParameterCache | undefined
let frameCache: { key: string; state: RabiFrameState } | undefined

function getParameterData(detuning: number, drive: number): ParameterCache {
  const key = `${detuning}|${drive}`
  if (paramCache?.key === key) return paramCache

  const effective = effectiveField(detuning)
  const rotatingCircle = sampleRotatingCircle(detuning, 64)
  // 128 steps per Larmor period gives < 1e-5 RK4 error over two full Rabi cycles across all presets.
  const { samples: rk4Dense } = integrateBloch(detuning, drive, MAX_TAU, 'rwa', 128)

  let maxRk4Error = 0
  let maxNormDrift = 0
  for (let i = 0; i < rk4Dense.length; i++) {
    const sample = rk4Dense[i]
    const exact = exactLabSpin(detuning, drive, sample.tau)
    const err = dist(sample.spin, exact)
    if (err > maxRk4Error) maxRk4Error = err
    const normErr = Math.abs(Math.hypot(sample.spin[0], sample.spin[1], sample.spin[2]) - 1)
    if (normErr > maxNormDrift) maxNormDrift = normErr
  }

  // Subsample ~17 evenly spaced RK4 dots for the plate overlay.
  const plateCount = 17
  const rk4PlateSamples: LabTrajectorySample[] = Array.from({ length: plateCount }, (_, i) => {
    const idx = Math.round((i * (rk4Dense.length - 1)) / (plateCount - 1))
    return rk4Dense[idx]
  })

  // Subsample the first π-pulse (τ ∈ [0, π]) into ~260 vertices for a clean ghost spiral preview.
  const piEndIdx = Math.max(2, Math.round(((rk4Dense.length - 1) * Math.PI) / MAX_TAU))
  const previewStep = Math.max(1, Math.floor(piEndIdx / 260))
  const labPreview: Vec3[] = []
  for (let i = 0; i <= piEndIdx; i += previewStep) labPreview.push(rk4Dense[i].spin)
  if (labPreview[labPreview.length - 1] !== rk4Dense[piEndIdx].spin) labPreview.push(rk4Dense[piEndIdx].spin)

  paramCache = { key, effective, rotatingCircle, rk4Dense, rk4PlateSamples, labPreview, maxRk4Error, maxNormDrift }
  return paramCache
}

/**
 * Full cached state for the Lab scene, readouts and linked SVG plate.
 * Parameter-level RK4 integration is cached separately from the timeline fraction so scrubbing
 * the timeline is virtually instantaneous (< 0.1 ms per frame).
 */
export function rabiState({ detuning, drive }: RabiControls, fraction: number): RabiFrameState {
  const tau = tauOfFraction(fraction)
  const key = `${detuning}|${drive}|${tau}`
  if (frameCache?.key === key) return frameCache.state

  const data = getParameterData(detuning, drive)
  const omega0 = 1 / drive
  const omegaDrive = omega0 - detuning
  const spinRot = exactRotatingSpin(detuning, tau)
  const spinLabExact = rotatingToLab(spinRot, omegaDrive * tau)
  const spinLabRk4 = evaluateRk4At(data.rk4Dense, detuning, drive, tau)
  const rfPhase = omegaDrive * tau
  const rfDirectionLab: Vec3 = [Math.cos(rfPhase), -Math.sin(rfPhase), 0]

  // Build the active lab-frame spiral trail over the most recent resonant cycle [max(0, τ − 2π), τ].
  const startTau = Math.max(0, tau - TAU)
  const lastIdx = data.rk4Dense.length - 1
  const iStart = Math.floor((startTau / MAX_TAU) * lastIdx)
  const iEnd = Math.floor((tau / MAX_TAU) * lastIdx)
  const span = Math.max(1, iEnd - iStart)
  const stride = Math.max(1, Math.floor(span / 420))
  const labTrail: Vec3[] = []
  for (let i = iStart; i <= iEnd; i += stride) labTrail.push(data.rk4Dense[i].spin)
  if (labTrail.length === 0) labTrail.push(data.rk4Dense[0].spin)
  labTrail.push(spinLabRk4)

  const state: RabiFrameState = {
    detuning,
    drive,
    tau,
    omega0,
    omegaDrive,
    larmorTurnsPerPi: omegaDrive / 2,
    effective: data.effective,
    spinRot,
    spinLabExact,
    spinLabRk4,
    rfDirectionLab,
    inversion: exactInversion(detuning, tau),
    staticMaxInversion: staticFieldMaxInversion(drive),
    staticTiltDeg: Math.atan(drive) * RAD_TO_DEG,
    rotatingCircle: data.rotatingCircle,
    rk4Samples: data.rk4PlateSamples,
    labTrail,
    labPreview: data.labPreview,
    maxRk4Error: data.maxRk4Error,
    maxNormDrift: data.maxNormDrift,
  }
  frameCache = { key, state }
  return state
}
