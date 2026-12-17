/**
 * Exact spin-1/2 projective measurement and coherent recombination across three
 * sequential Stern-Gerlach magnetic analysers.
 *
 * Conventions and units.
 * - Physical coordinates (x, y, z): the neutral silver-107 atomic beam travels along +y
 *   through three Stern-Gerlach magnets. Each magnet's field-gradient axis lies in the
 *   transverse x-z plane at polar angle θ ∈ [0, π] measured from +z toward +x:
 *       n̂(θ) = (sin θ, 0, cos θ).
 * - Spin-1/2 Hilbert space in the {|+z⟩, |−z⟩} computational basis:
 *       |+θ⟩ = U_y(θ)|+z⟩ = (cos(θ/2), sin(θ/2))ᵀ,
 *       |−θ⟩ = U_y(θ)|−z⟩ = (−sin(θ/2), cos(θ/2))ᵀ,
 *   where U_y(θ) = exp(−i (θ/2) σ_y) is the SU(2) rotation about the beam axis +y.
 * - Stage 1 is fixed at θ₁ = 0° (+z) and blocks |−z⟩, projecting the unpolarised oven
 *   density matrix ρ₀ = ½ I onto |+z⟩⟨+z| with transmission P₁ = ½ (50%).
 * - Stage 2 is rotated to θ ∈ [0°, 180°]. In Blocked mode (mode = 0) a physical beam stop
 *   absorbs |−θ⟩ and passes |+θ⟩ with conditional probability P₂|₁ = cos²(θ/2). In Coherent
 *   recombine mode (mode = 1) a symmetric four-zone gradient profile (+G, −G, −G, +G)
 *   reunites both branches with zero net path phase (Δφ = 0), applying Π₊ + Π₋ = I and
 *   restoring |+z⟩ with 100% conditional transmission.
 * - Stage 3 is rotated to θ₃ ∈ [0°, 180°] (default 180°, n̂₃ = −ẑ, selecting |−z⟩) and
 *   measures transmission into its |+θ₃⟩ detector port.
 * - All probabilities P₂, P₃ are dimensionless in [0, 1] relative to the Stage-1 prepared
 *   |+z⟩ beam unless prefixed with `oven`, which includes Stage 1's factor of ½.
 * - Angles are in radians internally unless suffixed `Deg`. Physical beam deflection uses SI
 *   units (metres, seconds, tesla, kelvin) for a 1000 K silver-107 beam.
 */
import type { Vec3 } from '../types'

export const DEG = Math.PI / 180

export type Complex = readonly [number, number]
export type Spinor = readonly [Complex, Complex]
export type Matrix2 = readonly [readonly [Complex, Complex], readonly [Complex, Complex]]
export type Stage2Mode = 0 | 1

/** CODATA constants and textbook Stern-Gerlach silver-107 beam parameters (SI units). */
export const AG_BEAM = {
  atomicMassKg: 107.8682 * 1.6605390666e-27,
  bohrMagnetonJPerT: 9.2740100783e-24,
  boltzmannJPerK: 1.380649e-23,
  ovenTempK: 1000,
  gradientTPerM: 500,
  stageLengthM: 0.08,
} as const

/** RMS longitudinal beam velocity v = √(3 k_B T / m) in m/s for silver-107 at 1000 K. */
export const AG_SPEED_MS = Math.sqrt(3 * AG_BEAM.boltzmannJPerK * AG_BEAM.ovenTempK / AG_BEAM.atomicMassKg)
/** Transverse acceleration a = μ_B (∂B/∂n) / m in m/s² inside each magnet zone. */
export const AG_ACCEL_MS2 = AG_BEAM.bohrMagnetonJPerT * AG_BEAM.gradientTPerM / AG_BEAM.atomicMassKg
/** Quarter-stage transit time τ = (L / 4) / v in seconds. */
export const AG_QUARTER_TIME_S = (AG_BEAM.stageLengthM / 4) / AG_SPEED_MS
/** Peak midpoint branch deflection d_max = a τ² in metres (each branch from the beam axis). */
export const AG_PEAK_DEFLECTION_M = AG_ACCEL_MS2 * AG_QUARTER_TIME_S * AG_QUARTER_TIME_S

export const cAdd = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d]
export const cSub = ([a, b]: Complex, [c, d]: Complex): Complex => [a - c, b - d]
export const cMul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c]
export const cConj = ([a, b]: Complex): Complex => [a, -b]
export const cScale = (s: number, [a, b]: Complex): Complex => [s * a, s * b]
export const cAbs2 = ([a, b]: Complex): number => a * a + b * b
export const cExp = (phi: number): Complex => [Math.cos(phi), Math.sin(phi)]

export const IDENTITY2: Matrix2 = [[[1, 0], [0, 0]], [[0, 0], [1, 0]]]
export const SIGMA_X: Matrix2 = [[[0, 0], [1, 0]], [[1, 0], [0, 0]]]
export const SIGMA_Y: Matrix2 = [[[0, 0], [0, -1]], [[0, 1], [0, 0]]]
export const SIGMA_Z: Matrix2 = [[[1, 0], [0, 0]], [[0, 0], [-1, 0]]]
export const OVEN_DENSITY: Matrix2 = [[[0.5, 0], [0, 0]], [[0, 0], [0.5, 0]]]

export function matMul(A: Matrix2, B: Matrix2): Matrix2 {
  return [
    [
      cAdd(cMul(A[0][0], B[0][0]), cMul(A[0][1], B[1][0])),
      cAdd(cMul(A[0][0], B[0][1]), cMul(A[0][1], B[1][1])),
    ],
    [
      cAdd(cMul(A[1][0], B[0][0]), cMul(A[1][1], B[1][0])),
      cAdd(cMul(A[1][0], B[0][1]), cMul(A[1][1], B[1][1])),
    ],
  ]
}

export function matAdd(A: Matrix2, B: Matrix2): Matrix2 {
  return [
    [cAdd(A[0][0], B[0][0]), cAdd(A[0][1], B[0][1])],
    [cAdd(A[1][0], B[1][0]), cAdd(A[1][1], B[1][1])],
  ]
}

export function matScale(s: Complex, A: Matrix2): Matrix2 {
  return [
    [cMul(s, A[0][0]), cMul(s, A[0][1])],
    [cMul(s, A[1][0]), cMul(s, A[1][1])],
  ]
}

export function matDagger(A: Matrix2): Matrix2 {
  return [
    [cConj(A[0][0]), cConj(A[1][0])],
    [cConj(A[0][1]), cConj(A[1][1])],
  ]
}

export const matTrace = (A: Matrix2): Complex => cAdd(A[0][0], A[1][1])

export function applyOp(A: Matrix2, psi: Spinor): Spinor {
  return [
    cAdd(cMul(A[0][0], psi[0]), cMul(A[0][1], psi[1])),
    cAdd(cMul(A[1][0], psi[0]), cMul(A[1][1], psi[1])),
  ]
}

/** Unit vector n̂(θ) = (sin θ, 0, cos θ) in the physical transverse x-z plane. */
export const blochAxis = (theta: number): Vec3 => [Math.sin(theta), 0, Math.cos(theta)]

/** Directional Pauli operator σ_n = n̂(θ) · σ = sin θ σ_x + cos θ σ_z. */
export function spinOperator(theta: number): Matrix2 {
  const s = Math.sin(theta), c = Math.cos(theta)
  return [[[c, 0], [s, 0]], [[s, 0], [-c, 0]]]
}

/** SU(2) spin-1/2 rotation operator U_y(θ) = exp(−i (θ/2) σ_y). */
export function rotationY(theta: number): Matrix2 {
  const c = Math.cos(theta / 2), s = Math.sin(theta / 2)
  return [[[c, 0], [-s, 0]], [[s, 0], [c, 0]]]
}

/** Eigenstate |+θ⟩ (branch = +1) or |−θ⟩ (branch = −1) of n̂(θ)·σ. */
export function eigenstate(theta: number, branch: 1 | -1): Spinor {
  const c = Math.cos(theta / 2), s = Math.sin(theta / 2)
  return branch === 1 ? [[c, 0], [s, 0]] : [[-s, 0], [c, 0]]
}

/** Inner product ⟨bra|ket⟩. */
export function innerProduct(bra: Spinor, ket: Spinor): Complex {
  return cAdd(cMul(cConj(bra[0]), ket[0]), cMul(cConj(bra[1]), ket[1]))
}

/** Rank-1 orthogonal projector Π_±(θ) = |±θ⟩⟨±θ| = ½ (I ± n̂(θ)·σ). */
export function projector(theta: number, branch: 1 | -1): Matrix2 {
  const psi = eigenstate(theta, branch)
  return [
    [cMul(psi[0], cConj(psi[0])), cMul(psi[0], cConj(psi[1]))],
    [cMul(psi[1], cConj(psi[0])), cMul(psi[1], cConj(psi[1]))],
  ]
}

/** Expectation value Bloch vector r = (Tr(ρ σ_x), Tr(ρ σ_y), Tr(ρ σ_z)). */
export function blochVector(rho: Matrix2): Vec3 {
  return [
    matTrace(matMul(rho, SIGMA_X))[0],
    matTrace(matMul(rho, SIGMA_Y))[0],
    matTrace(matMul(rho, SIGMA_Z))[0],
  ]
}

/** Purity γ(ρ) = Tr(ρ²) ∈ [1/2, 1] for a 2-level system. */
export const purity = (rho: Matrix2): number => matTrace(matMul(rho, rho))[0]

/** Von Neumann entropy S(ρ) = −Tr(ρ log₂ ρ) in bits, computed from exact eigenvalues ½(1 ± |r|). */
export function vonNeumannEntropyBits(rho: Matrix2): number {
  const [rx, ry, rz] = blochVector(rho)
  const r = Math.min(1, Math.hypot(rx, ry, rz))
  const l1 = 0.5 * (1 + r), l2 = 0.5 * (1 - r)
  const term = (p: number) => (p <= 1e-15 ? 0 : -p * Math.log2(p))
  return term(l1) + term(l2)
}

/**
 * Unitary recombination operator across Stage 2 with relative branch phase Δφ:
 * U_rec(θ, Δφ) = Π₊(θ) + e^{iΔφ} Π₋(θ).
 * At Δφ = 0 this reduces identically to the identity operator I.
 */
export function recombinationUnitary(theta: number, deltaPhi = 0): Matrix2 {
  return matAdd(projector(theta, 1), matScale(cExp(deltaPhi), projector(theta, -1)))
}

/**
 * Output probability P₃(θ, θ₃, Δφ) when Stage 2 splits along θ, adds relative phase Δφ to
 * the |−θ⟩ branch, and recombines coherently before Stage 3 detects |+θ₃⟩.
 */
export function recombinedWithPhase(theta: number, theta3: number, deltaPhi: number): number {
  const psi1 = eigenstate(0, 1)
  const U = recombinationUnitary(theta, deltaPhi)
  const psi2 = applyOp(U, psi1)
  const amp = innerProduct(eigenstate(theta3, 1), psi2)
  return cAbs2(amp)
}

/**
 * Exact dimensionless four-zone Stern-Gerlach recombiner deflection profile f(u) ∈ [0, 1]
 * and its derivative f'(u) for u ∈ [0, 1], solving f''(u) = +16 on [0, 1/4) ∪ (3/4, 1]
 * and f''(u) = −16 on (1/4, 3/4) with f(0) = f'(0) = 0.
 * Reaches peak separation f(1/2) = 1 with f'(1/2) = 0, and returns cleanly to f(1) = f'(1) = 0.
 */
export function recombinerProfile(u: number): { displacement: number; slope: number } {
  const s = Math.min(1, Math.max(0, u))
  if (s <= 0.25) return { displacement: 8 * s * s, slope: 16 * s }
  if (s <= 0.75) return { displacement: 1 - 8 * (s - 0.5) * (s - 0.5), slope: -16 * (s - 0.5) + 0 }
  const r = 1 - s
  return { displacement: 8 * r * r, slope: -16 * r + 0 }
}

/** Piecewise-constant four-zone field gradient sign (+1, −1, −1, +1) on u ∈ [0, 1]. */
export function fourZoneGradientSign(u: number): number {
  return u < 0.25 || u >= 0.75 ? 1 : -1
}

/**
 * Independent RK4 integration of the physical silver-atom transverse equation of motion
 * m d²r_⊥/dt² = branch · μ_B G · s(t/T) over one four-zone stage. Used to cross-check the
 * closed-form deflection profile and recombination closure (r_⊥ = 0, v_⊥ = 0 at exit).
 */
export function integrateFourZoneRk4(branch: 1 | -1, steps = 400): {
  rEndM: number
  vEndMs: number
  rPeakM: number
} {
  const T = AG_BEAM.stageLengthM / AG_SPEED_MS
  const dt = T / steps
  const a0 = branch * AG_ACCEL_MS2
  let r = 0
  let v = 0
  let rPeak = 0
  for (let i = 0; i < steps; i++) {
    const t0 = i * dt
    const uMid = (t0 + 0.5 * dt) / T
    const aStart = a0 * fourZoneGradientSign((t0 + 1e-12 * T) / T)
    const aMid = a0 * fourZoneGradientSign(uMid)
    const aEnd = a0 * fourZoneGradientSign((t0 + dt - 1e-12 * T) / T)

    const k1r = v, k1v = aStart
    const k2r = v + 0.5 * dt * k1v, k2v = aMid
    const k3r = v + 0.5 * dt * k2v, k3v = aMid
    const k4r = v + dt * k3v, k4v = aEnd

    r += (dt / 6) * (k1r + 2 * k2r + 2 * k3r + k4r)
    v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
    if (Math.abs(r) > Math.abs(rPeak)) rPeak = r
  }
  return { rEndM: r, vEndMs: v, rPeakM: rPeak }
}

export type ChainControls = {
  theta: number
  mode: number
  theta3: number
}

export type ProbeStage = {
  fraction: number
  stage: 0 | 1 | 2 | 3
  stageLabel: string
  blochNow: Vec3
  ovenIntensityNow: number
}

export type ChainState = {
  thetaDeg: number
  theta: number
  theta3Deg: number
  theta3: number
  mode: Stage2Mode
  recombined: boolean
  axis1: Vec3
  axis2: Vec3
  axis3: Vec3
  /** Conditional transmission through Stage 2 when blocking |−θ⟩: cos²(θ/2). */
  p2Blocked: number
  /** Blocked lower-branch fraction in Stage 2: sin²(θ/2). */
  p2Minus: number
  /** Active conditional transmission through Stage 2 (1 when recombining, cos²(θ/2) when blocking). */
  p2Active: number
  /** Conditional probability |⟨+θ₃|+θ⟩|² = cos²((θ₃ − θ)/2) inside Stage 3 for the |+θ⟩ branch. */
  p3Given2Blocked: number
  /** Total Stage-3 transmission relative to Stage-1 |+z⟩ beam when Stage 2 blocks |−θ⟩. */
  p3Blocked: number
  /** Total Stage-3 transmission relative to Stage-1 |+z⟩ beam when Stage 2 recombines coherently. */
  p3Recombined: number
  /** Classical/decohered Stage-3 transmission |A₊|² + |A₋|² when Stage 2 measures without blocking. */
  p3Incoherent: number
  /** Active Stage-3 transmission relative to Stage-1 |+z⟩ beam. */
  p3Active: number
  /** Active Stage-3 rejected-port intensity relative to Stage-1 |+z⟩ beam. */
  p3RejectedActive: number
  /** Interfering path amplitude A₊ = ⟨+θ₃|+θ⟩⟨+θ|+z⟩. */
  ampPlus: number
  /** Interfering path amplitude A₋ = ⟨+θ₃|−θ⟩⟨−θ|+z⟩. */
  ampMinus: number
  /** Coherent sum A₊ + A₋ = cos(θ₃/2). */
  ampSum: number
  /** Interference cross-term 2 Re(A₊* A₋) = −½ sin θ sin(θ₃ − θ). */
  interferenceTerm: number
  /** Stage-by-stage beam intensities as fractions of the unpolarised oven beam (Stage 1 = 0.5). */
  waterfall: {
    oven: number
    stage1: number
    stage2Blocked: number
    stage2Recombined: number
    stage3Blocked: number
    stage3Recombined: number
  }
  /** Post-stage Bloch vectors in physical (x, y, z). Zero vector if the beam is extinguished. */
  bloch1: Vec3
  bloch2: Vec3
  bloch2Blocked: Vec3
  bloch2Incoherent: Vec3
  bloch3: Vec3
  purity2Incoherent: number
  entropy2IncoherentBits: number
  stage2Extinguished: boolean
  stage3Extinguished: boolean
  probe: ProbeStage
}

/** Exact closed-form blocked transmission P₃(θ, θ₃) = cos²(θ/2) cos²((θ₃ − θ)/2). */
export function blockedTransmission(theta: number, theta3: number): number {
  const c1 = Math.cos(theta / 2)
  const c2 = Math.cos((theta3 - theta) / 2)
  return c1 * c1 * c2 * c2
}

/** Exact closed-form recombined transmission P₃(θ₃) = cos²(θ₃/2), independent of θ. */
export function recombinedTransmission(theta3: number): number {
  const c = Math.cos(theta3 / 2)
  return c * c
}

export type CurvePoint = {
  thetaDeg: number
  p2: number
  p3Blocked: number
  p3Recombined: number
  p3Incoherent: number
}

/** Sample P₂(θ), P₃_blocked(θ), P₃_recombined(θ) and P₃_incoherent(θ) across θ ∈ [0°, 180°]. */
export function transmissionCurve(theta3Deg: number, samples = 61): CurvePoint[] {
  const theta3 = theta3Deg * DEG
  const p3Rec = recombinedTransmission(theta3)
  const points: CurvePoint[] = []
  for (let i = 0; i < samples; i++) {
    const thetaDeg = 180 * i / (samples - 1)
    const theta = thetaDeg * DEG
    const c = Math.cos(theta / 2), s = Math.sin(theta / 2)
    const c2 = Math.cos((theta3 - theta) / 2), s2 = Math.sin((theta3 - theta) / 2)
    const p2 = c * c
    const p3Blocked = p2 * c2 * c2
    const p3Incoherent = p3Blocked + s * s * s2 * s2
    points.push({ thetaDeg, p2, p3Blocked, p3Recombined: p3Rec, p3Incoherent })
  }
  return points
}

let cached: { key: string; state: ChainState } | undefined

/**
 * Full density-matrix and path-amplitude evaluation of the 3-stage Stern-Gerlach chain,
 * cached on its control inputs and timeline fraction so scene, readouts and plate share
 * one exact calculation per frame.
 */
export function chainState(controls: ChainControls, fraction = 0.85): ChainState {
  const thetaDeg = Math.min(180, Math.max(0, controls.theta))
  const theta3Deg = Math.min(180, Math.max(0, controls.theta3))
  const mode: Stage2Mode = controls.mode >= 0.5 ? 1 : 0
  const frac = Math.min(1, Math.max(0, fraction))
  const key = `${thetaDeg.toFixed(4)}|${mode}|${theta3Deg.toFixed(4)}|${frac.toFixed(5)}`
  if (cached?.key === key) return cached.state

  const theta = thetaDeg * DEG
  const theta3 = theta3Deg * DEG
  const recombined = mode === 1

  // Stage 1: project unpolarised oven density matrix ρ₀ = ½ I onto |+z⟩⟨+z|.
  const pi1 = projector(0, 1)
  const rho1Unnorm = matMul(matMul(pi1, OVEN_DENSITY), pi1)
  const p1 = matTrace(rho1Unnorm)[0]
  const rho1 = matScale([1 / p1, 0], rho1Unnorm)
  const bloch1 = blochVector(rho1)

  // Stage 2: projectors Π₊(θ) and Π₋(θ).
  const pi2Plus = projector(theta, 1)
  const pi2Minus = projector(theta, -1)
  const rho2PlusUnnorm = matMul(matMul(pi2Plus, rho1), pi2Plus)
  const rho2MinusUnnorm = matMul(matMul(pi2Minus, rho1), pi2Minus)
  const p2Blocked = Math.max(0, matTrace(rho2PlusUnnorm)[0])
  const p2Minus = Math.max(0, matTrace(rho2MinusUnnorm)[0])
  const stage2Extinguished = !recombined && p2Blocked < 1e-12

  const rho2Blocked = p2Blocked > 1e-12 ? matScale([1 / p2Blocked, 0], rho2PlusUnnorm) : OVEN_DENSITY
  const uRec = recombinationUnitary(theta, 0)
  const rho2Recombined = matMul(matMul(uRec, rho1), matDagger(uRec))
  const rho2Incoherent = matAdd(rho2PlusUnnorm, rho2MinusUnnorm)

  const bloch2Blocked = blochAxis(theta)
  const bloch2: Vec3 = recombined ? blochVector(rho2Recombined) : (stage2Extinguished ? [0, 0, 0] : blochVector(rho2Blocked))
  const bloch2Incoherent = blochVector(rho2Incoherent)
  const purity2Incoherent = purity(rho2Incoherent)
  const entropy2IncoherentBits = vonNeumannEntropyBits(rho2Incoherent)

  // Stage 3: project onto |+θ₃⟩⟨+θ₃|.
  const pi3 = projector(theta3, 1)
  const p3Given2Blocked = Math.max(0, matTrace(matMul(pi3, projector(theta, 1)))[0])
  const p3Blocked = p2Blocked * p3Given2Blocked
  const p3Recombined = Math.max(0, matTrace(matMul(pi3, rho2Recombined))[0])
  const p3Incoherent = Math.max(0, matTrace(matMul(pi3, rho2Incoherent))[0])
  const p2Active = recombined ? 1 : p2Blocked
  const p3Active = recombined ? p3Recombined : p3Blocked
  const p3RejectedActive = Math.max(0, p2Active - p3Active)
  const stage3Extinguished = p3Active < 1e-12
  const bloch3: Vec3 = stage3Extinguished ? [0, 0, 0] : blochAxis(theta3)

  // Exact Feynman path amplitudes through Stage 2's upper (+) and lower (−) branches.
  const ketZ = eigenstate(0, 1)
  const ket2Plus = eigenstate(theta, 1)
  const ket2Minus = eigenstate(theta, -1)
  const ket3 = eigenstate(theta3, 1)
  const ampPlus = cMul(innerProduct(ket3, ket2Plus), innerProduct(ket2Plus, ketZ))[0]
  const ampMinus = cMul(innerProduct(ket3, ket2Minus), innerProduct(ket2Minus, ketZ))[0]
  const ampSum = ampPlus + ampMinus
  const interferenceTerm = 2 * ampPlus * ampMinus

  const waterfall = {
    oven: 1,
    stage1: p1,
    stage2Blocked: p1 * p2Blocked,
    stage2Recombined: p1,
    stage3Blocked: p1 * p3Blocked,
    stage3Recombined: p1 * p3Recombined,
  }

  // Timeline wavepacket probe across the four regions of the beamline.
  let probe: ProbeStage
  if (frac < 0.14) {
    probe = { fraction: frac, stage: 0, stageLabel: 'Oven · unpolarised', blochNow: [0, 0, 0], ovenIntensityNow: 1 }
  } else if (frac < 0.36) {
    probe = { fraction: frac, stage: 1, stageLabel: 'Stage 1 · |+z⟩ prepared', blochNow: bloch1, ovenIntensityNow: waterfall.stage1 }
  } else if (frac < 0.72) {
    probe = {
      fraction: frac,
      stage: 2,
      stageLabel: recombined ? 'Stage 2 · coherent loop' : 'Stage 2 · |−θ⟩ blocked',
      blochNow: bloch2,
      ovenIntensityNow: recombined ? waterfall.stage2Recombined : waterfall.stage2Blocked,
    }
  } else {
    probe = {
      fraction: frac,
      stage: 3,
      stageLabel: stage3Extinguished ? 'Stage 3 · dark detector' : 'Stage 3 · detector hit',
      blochNow: bloch3,
      ovenIntensityNow: recombined ? waterfall.stage3Recombined : waterfall.stage3Blocked,
    }
  }

  const state: ChainState = {
    thetaDeg,
    theta,
    theta3Deg,
    theta3,
    mode,
    recombined,
    axis1: blochAxis(0),
    axis2: blochAxis(theta),
    axis3: blochAxis(theta3),
    p2Blocked,
    p2Minus,
    p2Active,
    p3Given2Blocked,
    p3Blocked,
    p3Recombined,
    p3Incoherent,
    p3Active,
    p3RejectedActive,
    ampPlus,
    ampMinus,
    ampSum,
    interferenceTerm,
    waterfall,
    bloch1,
    bloch2,
    bloch2Blocked,
    bloch2Incoherent,
    bloch3,
    purity2Incoherent,
    entropy2IncoherentBits,
    stage2Extinguished,
    stage3Extinguished,
    probe,
  }
  cached = { key, state }
  return state
}
