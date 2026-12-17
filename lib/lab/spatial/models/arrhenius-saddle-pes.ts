/**
 * Exact collinear A + BC -> AB + C London-Eyring-Polanyi-Sato (LEPS) potential energy surface,
 * first-order saddle analysis, Gonzalez-Schlegel minimum-energy path (MEP), Wilson GF normal modes,
 * Eyring transition-state rate constant, and RK4 classical trajectory dynamics.
 *
 * Units and conventions.
 * - Bond lengths r1 = r_AB and r2 = r_BC are in Angstroms (A), with collinear third distance
 *   r3 = r_AC = r1 + r2 (bond angle 180 deg).
 * - Energies are in electron-volts (eV), referenced to the reactant valley minimum A + BC(r_e,BC) = 0:
 *     V_rel(r1, r2) = V_LEPS(r1, r2, r1 + r2) + D_BC.
 *   Thus the three-atom dissociation plateau A + B + C lies at V_rel = D_BC (4.75 eV for H2),
 *   and the product valley minimum AB(r_e,AB) + C lies at DeltaE = D_BC - D_AB.
 * - Atomic masses are in unified atomic mass units (u / Da), with m_H = 1.007825 u.
 * - Time is in femtoseconds (fs). Acceleration uses 1 eV / (u * A^2) = 0.009648533212331002 fs^-2.
 * - Normal-mode frequencies are reported as spectroscopic wavenumbers in cm^-1; the saddle's
 *   unstable reaction mode has negative curvature and imaginary wavenumber i * nu_imag.
 * - Internal-coordinate kinetic energy uses the exact collinear Wilson G-matrix:
 *     T = (1/2) rdot^T G^-1 rdot,   rdotdot = -G grad V(r),
 *   where G = [[1/mA + 1/mB, -1/mB], [-1/mB, 1/mB + 1/mC]].
 * - The dividing surface through the saddle (r1*, r2*) is (r - r*) . v_minus = 0, where v_minus is
 *   the unit unstable Hessian eigenvector oriented from reactants toward products (v2 - v1 > 0).
 */

/** Exact SI/CODATA conversion: 1 eV / (u * A^2) in fs^-2. */
export const EV_TO_U_A2_FS2 = 0.009648533212331
/** Angular frequency (rad/fs) to spectroscopic wavenumber (cm^-1). */
export const RAD_FS_TO_CM1 = 1e15 / (2 * Math.PI * 2.99792458e10)
/** Thermochemical kcal/mol per eV. */
export const KCAL_PER_EV = 23.06054783
/** Boltzmann constant in eV/K (exact SI 2019). */
export const KB_EV = 8.617333262e-5
/** Planck constant in eV*s (exact SI 2019). */
export const H_EV_S = 4.135667696e-15
/** Hydrogen-1 atomic mass in u. */
export const M_H = 1.007825

/** Plotting window for bond lengths r_AB and r_BC in Angstroms. */
export const R_MIN = 0.50
export const R_MAX = 3.00
/** Energy ceiling for clipping the 3D surface mesh (eV above reactant valley). */
export const V_CEILING = 2.15
/** Fixed timeline duration mapped across fraction in [0, 1], in fs. */
export const T_WINDOW_FS = 48
/** Starting reactant Jacobi separation R0 = r_AB + (mC/(mB+mC)) r_BC, in Angstroms. */
export const INITIAL_JACOBI_R = 3.15
/** Exit clipping boundary in (r_AB, r_BC) for the visible trajectory window, in Angstroms. */
export const EXIT_CLIP_R = 2.98

export type Vec2 = [number, number]

export type RegimeIndex = 0 | 1 | 2

export type RegimeSpec = {
  readonly index: RegimeIndex
  readonly id: 'symmetric' | 'exothermic' | 'endothermic'
  readonly label: string
  readonly shortLabel: string
  /** Pair dissociation energies [D_AB, D_BC, D_AC] in eV. */
  readonly D: readonly [number, number, number]
  /** Pair equilibrium bond lengths [r_e,AB, r_e,BC, r_e,AC] in Angstroms. */
  readonly re: readonly [number, number, number]
  /** Pair Morse range parameters [beta_AB, beta_BC, beta_AC] in A^-1. */
  readonly beta: readonly [number, number, number]
  /** Pair Sato parameters [S_AB, S_BC, S_AC] (dimensionless). */
  readonly S: readonly [number, number, number]
  /** Atomic masses [m_A, m_B, m_C] in u. */
  readonly m: readonly [number, number, number]
  /** Initial Newton guess [r1, r2] for the first-order saddle point. */
  readonly saddleGuess: Vec2
}

/**
 * Three benchmark collinear LEPS surfaces:
 * 0. Symmetric H + H2 standard benchmark (D_e = 4.75 eV, r_e = 0.741 A, beta = 1.94 A^-1, S = 0.135)
 *    giving E_a = 0.422 eV (9.73 kcal/mol, 8.88% of D_e) at r* = (0.931, 0.931) A.
 * 1. Exothermic early barrier (DeltaE = -0.60 eV): saddle lies in the entrance valley (Hammond's postulate).
 * 2. Endothermic late barrier (DeltaE = +0.50 eV): saddle lies in the exit valley, requiring reactant
 *    bond vibration to turn the corner cleanly (Polanyi's rule).
 */
export const REGIMES: readonly RegimeSpec[] = [
  {
    index: 0,
    id: 'symmetric',
    label: 'Symmetric H + H₂',
    shortLabel: 'Symmetric H + H₂',
    D: [4.75, 4.75, 4.75],
    re: [0.741, 0.741, 0.741],
    beta: [1.94, 1.94, 1.94],
    S: [0.135, 0.135, 0.135],
    m: [M_H, M_H, M_H],
    saddleGuess: [0.93, 0.93],
  },
  {
    index: 1,
    id: 'exothermic',
    label: 'Exothermic · early pass',
    shortLabel: 'Exothermic · early',
    D: [5.35, 4.75, 4.75],
    re: [0.741, 0.741, 0.741],
    beta: [1.94, 1.94, 1.94],
    S: [0.15, 0.11, 0.135],
    m: [M_H, M_H, M_H],
    saddleGuess: [1.08, 0.83],
  },
  {
    index: 2,
    id: 'endothermic',
    label: 'Endothermic · late pass',
    shortLabel: 'Endothermic · late',
    D: [4.25, 4.75, 4.75],
    re: [0.741, 0.741, 0.741],
    beta: [1.94, 1.94, 1.94],
    S: [0.10, 0.16, 0.135],
    m: [M_H, M_H, M_H],
    saddleGuess: [0.86, 1.04],
  },
] as const

export function regimeFor(index: number): RegimeSpec {
  const clamped = Math.max(0, Math.min(2, Math.round(index))) as RegimeIndex
  return REGIMES[clamped]
}

/** Bonding Morse singlet curve E_S(r) = D (x^2 - 2x), where x = exp(-beta (r - r_e)). */
export function morseSinglet(r: number, D: number, re: number, beta: number): number {
  const x = Math.exp(-beta * (r - re))
  return D * (x * x - 2 * x)
}

/** Sato anti-Morse triplet curve E_T(r) = (D/2) (x^2 + 2x), scaled by (1 - S) / (1 + S). */
export function satoTriplet(r: number, D: number, re: number, beta: number, S: number): number {
  const x = Math.exp(-beta * (r - re))
  return 0.5 * D * (x * x + 2 * x) * ((1 - S) / (1 + S))
}

function pairQJ(r: number, D: number, re: number, beta: number, S: number) {
  const x = Math.exp(-beta * (r - re))
  const x2 = x * x
  const fac = (1 - S) / (1 + S)
  const Es = D * (x2 - 2 * x)
  const Et = 0.5 * D * (x2 + 2 * x)
  return {
    q: 0.5 * (Es + fac * Et),
    j: 0.5 * (Es - fac * Et),
  }
}

function pairQJDeriv1(r: number, D: number, re: number, beta: number, S: number) {
  const x = Math.exp(-beta * (r - re))
  const x2 = x * x
  const fac = (1 - S) / (1 + S)
  const Es = D * (x2 - 2 * x)
  const Et = 0.5 * D * (x2 + 2 * x)
  const dEs = -2 * beta * D * (x2 - x)
  const dEt = -beta * D * (x2 + x)
  return {
    q: 0.5 * (Es + fac * Et),
    j: 0.5 * (Es - fac * Et),
    dq: 0.5 * (dEs + fac * dEt),
    dj: 0.5 * (dEs - fac * dEt),
  }
}

function pairQJDeriv2(r: number, D: number, re: number, beta: number, S: number) {
  const x = Math.exp(-beta * (r - re))
  const x2 = x * x
  const fac = (1 - S) / (1 + S)
  const Es = D * (x2 - 2 * x)
  const Et = 0.5 * D * (x2 + 2 * x)
  const dEs = -2 * beta * D * (x2 - x)
  const dEt = -beta * D * (x2 + x)
  const b2 = beta * beta
  const d2Es = 2 * b2 * D * (2 * x2 - x)
  const d2Et = b2 * D * (2 * x2 + x)
  return {
    q: 0.5 * (Es + fac * Et),
    j: 0.5 * (Es - fac * Et),
    dq: 0.5 * (dEs + fac * dEt),
    dj: 0.5 * (dEs - fac * dEt),
    d2q: 0.5 * (d2Es + fac * d2Et),
    d2j: 0.5 * (d2Es - fac * d2Et),
  }
}

/** Fast value-only LEPS energy V(r1, r2) in eV relative to the reactant minimum A + BC(r_e). */
export function lepsPotential(r1: number, r2: number, regime: RegimeSpec): number {
  const t1 = pairQJ(r1, regime.D[0], regime.re[0], regime.beta[0], regime.S[0])
  const t2 = pairQJ(r2, regime.D[1], regime.re[1], regime.beta[1], regime.S[1])
  const t3 = pairQJ(r1 + r2, regime.D[2], regime.re[2], regime.beta[2], regime.S[2])
  const u1 = t1.j - t2.j
  const u2 = t2.j - t3.j
  const u3 = t3.j - t1.j
  const rad = Math.sqrt(0.5 * (u1 * u1 + u2 * u2 + u3 * u3))
  return t1.q + t2.q + t3.q - rad + regime.D[1]
}

/** LEPS energy and exact analytical gradient [dV/dr1, dV/dr2] in eV and eV/A. */
export function lepsPotentialAndGrad(r1: number, r2: number, regime: RegimeSpec): { V: number; grad: Vec2 } {
  const t1 = pairQJDeriv1(r1, regime.D[0], regime.re[0], regime.beta[0], regime.S[0])
  const t2 = pairQJDeriv1(r2, regime.D[1], regime.re[1], regime.beta[1], regime.S[1])
  const t3 = pairQJDeriv1(r1 + r2, regime.D[2], regime.re[2], regime.beta[2], regime.S[2])
  const u1 = t1.j - t2.j
  const u2 = t2.j - t3.j
  const u3 = t3.j - t1.j
  const g2 = 0.5 * (u1 * u1 + u2 * u2 + u3 * u3)
  const rad = Math.sqrt(Math.max(g2, 1e-30))
  const V = t1.q + t2.q + t3.q - rad + regime.D[1]
  const a1 = 2 * t1.j - t2.j - t3.j
  const a2 = 2 * t2.j - t3.j - t1.j
  const a3 = 2 * t3.j - t1.j - t2.j
  const g1 = t1.dq + t3.dq - (a1 * t1.dj + a3 * t3.dj) / (2 * rad)
  const g2v = t2.dq + t3.dq - (a2 * t2.dj + a3 * t3.dj) / (2 * rad)
  return { V, grad: [g1, g2v] }
}

export type LEPSEval = {
  V: number
  grad: Vec2
  hess: [[number, number], [number, number]]
}

/** Exact analytical LEPS energy, gradient, and 2x2 Hessian matrix. */
export function evaluateLEPS(r1: number, r2: number, regime: RegimeSpec): LEPSEval {
  const t1 = pairQJDeriv2(r1, regime.D[0], regime.re[0], regime.beta[0], regime.S[0])
  const t2 = pairQJDeriv2(r2, regime.D[1], regime.re[1], regime.beta[1], regime.S[1])
  const t3 = pairQJDeriv2(r1 + r2, regime.D[2], regime.re[2], regime.beta[2], regime.S[2])
  const u1 = t1.j - t2.j
  const u2 = t2.j - t3.j
  const u3 = t3.j - t1.j
  const g2 = 0.5 * (u1 * u1 + u2 * u2 + u3 * u3)
  const rad = Math.sqrt(Math.max(g2, 1e-30))
  const V = t1.q + t2.q + t3.q - rad + regime.D[1]

  const a1 = 2 * t1.j - t2.j - t3.j
  const a2 = 2 * t2.j - t3.j - t1.j
  const a3 = 2 * t3.j - t1.j - t2.j
  const dg21 = a1 * t1.dj + a3 * t3.dj
  const dg22 = a2 * t2.dj + a3 * t3.dj
  const g1 = t1.dq + t3.dq - dg21 / (2 * rad)
  const g2v = t2.dq + t3.dq - dg22 / (2 * rad)

  const d2g211 = (2 * t1.dj - t3.dj) * t1.dj + a1 * t1.d2j + (2 * t3.dj - t1.dj) * t3.dj + a3 * t3.d2j
  const d2g222 = (2 * t2.dj - t3.dj) * t2.dj + a2 * t2.d2j + (2 * t3.dj - t2.dj) * t3.dj + a3 * t3.d2j
  const d2g212 = (-t2.dj - t3.dj) * t1.dj + (2 * t3.dj - t2.dj) * t3.dj + a3 * t3.d2j
  const H11 = t1.d2q + t3.d2q - (d2g211 / (2 * rad) - (dg21 * dg21) / (4 * rad * g2))
  const H22 = t2.d2q + t3.d2q - (d2g222 / (2 * rad) - (dg22 * dg22) / (4 * rad * g2))
  const H12 = t3.d2q - (d2g212 / (2 * rad) - (dg21 * dg22) / (4 * rad * g2))
  return { V, grad: [g1, g2v], hess: [[H11, H12], [H12, H22]] }
}

export type SaddlePoint = {
  /** Saddle bond lengths (r_AB*, r_BC*) in Angstroms. */
  r1: number
  r2: number
  /** Classical activation barrier E_a = V(r1*, r2*) in eV. */
  barrierEv: number
  /** Classical barrier in kcal/mol. */
  barrierKcal: number
  /** Ratio E_a / D_BC (fraction of full reactant bond dissociation energy). */
  barrierFractionOfDe: number
  /** Reaction energy DeltaE = D_BC - D_AB in eV (negative = exothermic). */
  reactionEnergyEv: number
  /** Residual gradient norm |grad V| at converged saddle in eV/A. */
  gradNorm: number
  /** Geometric Hessian eigenvalues [lambda_neg < 0, lambda_pos > 0] in eV/A^2. */
  lambdaNeg: number
  lambdaPos: number
  /** Unit unstable reaction eigenvector oriented from reactants toward products. */
  vNeg: Vec2
  /** Unit bound symmetric-stretch eigenvector. */
  vPos: Vec2
  /** Magnitude of the imaginary reaction-mode wavenumber (cm^-1) from Wilson GF analysis. */
  nuImagCm1: number
  /** Real symmetric-stretch wavenumber at the transition state (cm^-1). */
  nuSymCm1: number
  /** Reactant BC harmonic vibrational wavenumber (cm^-1). */
  nuReactantCm1: number
  /** Hammond character: early (r1* > r2*), symmetric, or late (r2* > r1*). */
  character: 'early' | 'symmetric' | 'late'
}

/** Exact first-order saddle point via damped Newton-Raphson on grad V = 0 plus Wilson GF analysis. */
export function findSaddle(regime: RegimeSpec): SaddlePoint {
  let [r1, r2] = regime.saddleGuess
  for (let it = 0; it < 60; it++) {
    const { grad, hess } = evaluateLEPS(r1, r2, regime)
    const det = hess[0][0] * hess[1][1] - hess[0][1] * hess[1][0]
    const d1 = -(hess[1][1] * grad[0] - hess[0][1] * grad[1]) / det
    const d2 = -(-hess[1][0] * grad[0] + hess[0][0] * grad[1]) / det
    const step = Math.hypot(d1, d2)
    const scale = step > 0.1 ? 0.1 / step : 1
    r1 += d1 * scale
    r2 += d2 * scale
    if (step < 1e-13) break
  }
  const ev = evaluateLEPS(r1, r2, regime)
  const tr = ev.hess[0][0] + ev.hess[1][1]
  const det = ev.hess[0][0] * ev.hess[1][1] - ev.hess[0][1] * ev.hess[1][0]
  const disc = Math.sqrt(Math.max(0, tr * tr - 4 * det))
  const lambdaNeg = 0.5 * (tr - disc)
  const lambdaPos = 0.5 * (tr + disc)

  // Unstable reaction eigenvector oriented toward products (dr2 - dr1 > 0).
  let vnx = ev.hess[0][1]
  let vny = lambdaNeg - ev.hess[0][0]
  if (Math.hypot(vnx, vny) < 1e-12) {
    vnx = lambdaNeg - ev.hess[1][1]
    vny = ev.hess[0][1]
  }
  const vnNorm = Math.hypot(vnx, vny)
  vnx /= vnNorm
  vny /= vnNorm
  if (vny - vnx < 0) {
    vnx = -vnx
    vny = -vny
  }
  // Orthogonal symmetric-stretch eigenvector oriented with dr1 + dr2 > 0.
  let vpx = -vny
  let vpy = vnx
  if (vpx + vpy < 0) {
    vpx = -vpx
    vpy = -vpy
  }

  // Mass-weighted Wilson GF eigenvalues: G F v = omega^2 v.
  const [mA, mB, mC] = regime.m
  const G11 = 1 / mA + 1 / mB
  const G12 = -1 / mB
  const G22 = 1 / mB + 1 / mC
  const gf00 = G11 * ev.hess[0][0] + G12 * ev.hess[1][0]
  const gf01 = G11 * ev.hess[0][1] + G12 * ev.hess[1][1]
  const gf10 = G12 * ev.hess[0][0] + G22 * ev.hess[1][0]
  const gf11 = G12 * ev.hess[0][1] + G22 * ev.hess[1][1]
  const trGF = gf00 + gf11
  const detGF = gf00 * gf11 - gf01 * gf10
  const discGF = Math.sqrt(Math.max(0, trGF * trGF - 4 * detGF))
  const w2Neg = 0.5 * (trGF - discGF) * EV_TO_U_A2_FS2
  const w2Pos = 0.5 * (trGF + discGF) * EV_TO_U_A2_FS2
  const nuImagCm1 = Math.sqrt(Math.max(0, -w2Neg)) * RAD_FS_TO_CM1
  const nuSymCm1 = Math.sqrt(Math.max(0, w2Pos)) * RAD_FS_TO_CM1

  // Reactant BC Morse harmonic frequency at r_e,BC.
  const muBC = (mB * mC) / (mB + mC)
  const kBC = 2 * regime.D[1] * regime.beta[1] * regime.beta[1]
  const nuReactantCm1 = Math.sqrt((kBC / muBC) * EV_TO_U_A2_FS2) * RAD_FS_TO_CM1

  const diff = r1 - r2
  const character: SaddlePoint['character'] = Math.abs(diff) < 1e-3 ? 'symmetric' : diff > 0 ? 'early' : 'late'

  return {
    r1,
    r2,
    barrierEv: ev.V,
    barrierKcal: ev.V * KCAL_PER_EV,
    barrierFractionOfDe: ev.V / regime.D[1],
    reactionEnergyEv: regime.D[1] - regime.D[0],
    gradNorm: Math.hypot(ev.grad[0], ev.grad[1]),
    lambdaNeg,
    lambdaPos,
    vNeg: [vnx, vny],
    vPos: [vpx, vpy],
    nuImagCm1,
    nuSymCm1,
    nuReactantCm1,
    character,
  }
}

export type MEPPoint = {
  /** Signed geometric arc length from the saddle in Angstroms (negative = reactants, positive = products). */
  s: number
  r1: number
  r2: number
  V: number
}

/**
 * Exact minimum-energy path (MEP) via the Gonzalez-Schlegel constrained-circle algorithm
 * in (r_AB, r_BC), stepping smoothly down both valleys from the saddle without stiff-wall wobble.
 */
export function traceMEP(regime: RegimeSpec, saddle: SaddlePoint, rMax = R_MAX): MEPPoint[] {
  const stepH = 0.04
  const golden = (Math.sqrt(5) - 1) / 2
  const branch = (sign: -1 | 1): MEPPoint[] => {
    const pts: MEPPoint[] = []
    let r1 = saddle.r1 + sign * 0.5 * stepH * saddle.vNeg[0]
    let r2 = saddle.r2 + sign * 0.5 * stepH * saddle.vNeg[1]
    let s = sign * 0.5 * stepH
    let dir: Vec2 = [sign * saddle.vNeg[0], sign * saddle.vNeg[1]]
    pts.push({ s, r1, r2, V: lepsPotential(r1, r2, regime) })

    for (let k = 0; k < 140; k++) {
      const rad = 0.5 * stepH
      const p1 = r1 + rad * dir[0]
      const p2 = r2 + rad * dir[1]
      const baseAngle = Math.atan2(dir[1], dir[0])
      let a = baseAngle - 1.15
      let b = baseAngle + 1.15
      const evalCircle = (ang: number) => lepsPotential(p1 + rad * Math.cos(ang), p2 + rad * Math.sin(ang), regime)
      let c = b - golden * (b - a)
      let d = a + golden * (b - a)
      let fc = evalCircle(c)
      let fd = evalCircle(d)
      for (let it = 0; it < 30; it++) {
        if (fc < fd) {
          b = d; d = c; fd = fc; c = b - golden * (b - a); fc = evalCircle(c)
        } else {
          a = c; c = d; fc = fd; d = a + golden * (b - a); fd = evalCircle(d)
        }
      }
      const ang = 0.5 * (a + b)
      const nr1 = p1 + rad * Math.cos(ang)
      const nr2 = p2 + rad * Math.sin(ang)
      const ds = Math.hypot(nr1 - r1, nr2 - r2)
      if (ds < 1e-12) break
      dir = [(nr1 - r1) / ds, (nr2 - r2) / ds]
      r1 = nr1
      r2 = nr2
      s += sign * ds
      pts.push({ s, r1, r2, V: lepsPotential(r1, r2, regime) })
      if (r1 >= rMax || r2 >= rMax) break
    }
    return pts
  }

  const reactants = branch(-1).reverse()
  const products = branch(1)
  return [...reactants, { s: 0, r1: saddle.r1, r2: saddle.r2, V: saddle.barrierEv }, ...products]
}

/** Classical Eyring transition-state rate constant k(T) = (k_B T / h) exp(-E_a / (k_B T)) in s^-1. */
export function eyringRate(barrierEv: number, temperatureK: number): number {
  return (KB_EV * temperatureK / H_EV_S) * Math.exp(-barrierEv / (KB_EV * temperatureK))
}

/** Base-10 logarithm of k(T) in s^-1 (safe against underflow at huge barriers such as D_e at 300 K). */
export function eyringLog10(barrierEv: number, temperatureK: number): number {
  return Math.log10(KB_EV * temperatureK / H_EV_S) - barrierEv / (KB_EV * temperatureK * Math.LN10)
}

export type ArrheniusPoint = {
  invT1000: number
  temperatureK: number
  log10Pass: number
  log10Dissoc: number
}

export function buildArrheniusCurve(barrierEv: number, dissociationEv: number, count = 32): ArrheniusPoint[] {
  const minX = 0.5 // 2000 K
  const maxX = 1000 / 300 // 300 K
  return Array.from({ length: count }, (_, i) => {
    const invT1000 = minX + (maxX - minX) * (i / (count - 1))
    const temperatureK = 1000 / invT1000
    return {
      invT1000,
      temperatureK,
      log10Pass: eyringLog10(barrierEv, temperatureK),
      log10Dissoc: eyringLog10(dissociationEv, temperatureK),
    }
  })
}

export type ContourLevel = {
  energy: number
  polylines: Vec2[][]
}

/**
 * Marching-squares iso-energy contour extractor on [R_MIN, R_MAX]^2, chaining cell segments into
 * continuous polylines so both the 3D scene and 2D plate stay well within line budgets.
 */
export function extractContours(regime: RegimeSpec, levels: readonly number[], gridN = 36): ContourLevel[] {
  const dr = (R_MAX - R_MIN) / gridN
  const values: number[][] = Array.from({ length: gridN + 1 }, (_, i) =>
    Array.from({ length: gridN + 1 }, (_, j) => lepsPotential(R_MIN + i * dr, R_MIN + j * dr, regime)),
  )

  const interp = (a: Vec2, b: Vec2, va: number, vb: number, level: number): Vec2 => {
    const t = Math.abs(vb - va) < 1e-12 ? 0.5 : (level - va) / (vb - va)
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
  }

  return levels.map(level => {
    const segs: [Vec2, Vec2][] = []
    for (let i = 0; i < gridN; i++) {
      const x0 = R_MIN + i * dr
      const x1 = x0 + dr
      for (let j = 0; j < gridN; j++) {
        const y0 = R_MIN + j * dr
        const y1 = y0 + dr
        const v00 = values[i][j]
        const v10 = values[i + 1][j]
        const v11 = values[i + 1][j + 1]
        const v01 = values[i][j + 1]
        const mask = (v00 >= level ? 1 : 0) | (v10 >= level ? 2 : 0) | (v11 >= level ? 4 : 0) | (v01 >= level ? 8 : 0)
        if (mask === 0 || mask === 15) continue
        const p00: Vec2 = [x0, y0]
        const p10: Vec2 = [x1, y0]
        const p11: Vec2 = [x1, y1]
        const p01: Vec2 = [x0, y1]
        const e0 = () => interp(p00, p10, v00, v10, level) // bottom
        const e1 = () => interp(p10, p11, v10, v11, level) // right
        const e2 = () => interp(p01, p11, v01, v11, level) // top
        const e3 = () => interp(p00, p01, v00, v01, level) // left
        switch (mask) {
          case 1: case 14: segs.push([e3(), e0()]); break
          case 2: case 13: segs.push([e0(), e1()]); break
          case 3: case 12: segs.push([e3(), e1()]); break
          case 4: case 11: segs.push([e1(), e2()]); break
          case 5: {
            const center = 0.25 * (v00 + v10 + v11 + v01)
            if (center >= level) { segs.push([e3(), e2()], [e0(), e1()]) }
            else { segs.push([e3(), e0()], [e1(), e2()]) }
            break
          }
          case 6: case 9: segs.push([e0(), e2()]); break
          case 7: case 8: segs.push([e3(), e2()]); break
          case 10: {
            const center = 0.25 * (v00 + v10 + v11 + v01)
            if (center >= level) { segs.push([e3(), e0()], [e1(), e2()]) }
            else { segs.push([e3(), e2()], [e0(), e1()]) }
            break
          }
        }
      }
    }

    // Chain adjoining segments into continuous polylines.
    const keyOf = ([x, y]: Vec2) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)}`
    const adj = new Map<string, number[]>()
    segs.forEach(([a, b], idx) => {
      for (const k of [keyOf(a), keyOf(b)]) {
        const list = adj.get(k)
        if (list) list.push(idx)
        else adj.set(k, [idx])
      }
    })
    const used = new Uint8Array(segs.length)
    const polylines: Vec2[][] = []
    const extend = (chain: Vec2[], fromEnd: boolean) => {
      for (;;) {
        const tip = fromEnd ? chain[chain.length - 1] : chain[0]
        const k = keyOf(tip)
        const candidates = adj.get(k)
        if (!candidates) break
        let nextIdx = -1
        for (const c of candidates) if (!used[c]) { nextIdx = c; break }
        if (nextIdx < 0) break
        used[nextIdx] = 1
        const [a, b] = segs[nextIdx]
        const nextPt = keyOf(a) === k ? b : a
        if (fromEnd) chain.push(nextPt)
        else chain.unshift(nextPt)
      }
    }
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue
      used[i] = 1
      const chain: Vec2[] = [segs[i][0], segs[i][1]]
      extend(chain, true)
      extend(chain, false)
      if (chain.length >= 2) polylines.push(chain)
    }
    return { energy: level, polylines }
  })
}

export type TrajectorySample = {
  t: number
  r1: number
  r2: number
  v1: number
  v2: number
  V: number
  T: number
  E: number
  /** Projection (r - r*) . v_minus onto the reaction axis (negative = reactant, positive = product). */
  sProj: number
}

export type TrajectoryResult = {
  /** Visible trajectory samples within [0, T_WINDOW_FS] and inside the plotting domain. */
  samples: TrajectorySample[]
  /** Whether the trajectory crossed into the product valley AB + C. */
  reacted: boolean
  /** Exact conserved total energy E_col + E_vib in eV. */
  totalEnergyEv: number
  /** Excess energy above the saddle barrier E_tot - E_a in eV. */
  excessOverBarrierEv: number
  /** Maximum energy conservation drift |E(t) - E(0)| across the entire RK4 integration in eV. */
  maxEnergyDriftEv: number
  /** Maximum potential energy reached along the trajectory in eV. */
  maxPotentialEv: number
  /** Closest approach of the forming bond r_AB in Angstroms. */
  minR1: number
  /** Exact time of dividing-surface crossing (fs), or null if non-reactive or never crossed. */
  crossingTimeFs: number | null
  /** Turning-point time along r_AB (fs) for non-reactive rebounds, or null if reactive. */
  turningTimeFs: number | null
  /** Time when the trajectory exits the visible box (fs), or null if still inside at T_WINDOW_FS. */
  exitTimeFs: number | null
  /** Asymptotic product translational energy (eV) if reactive, else null. */
  productTransEv: number | null
  /** Asymptotic product vibrational energy (eV) if reactive, else null. */
  productVibEv: number | null
}

/**
 * Exact 4th-order Runge-Kutta integration of collinear A + BC Newtonian dynamics using the
 * Wilson G-matrix kinetic coupling. Starts at Jacobi separation R0 = INITIAL_JACOBI_R with
 * exact Morse oscillator BC state (E_vib, phaseDeg) and asymptotic collision energy E_col.
 */
export function integrateTrajectory(
  regime: RegimeSpec,
  saddle: SaddlePoint,
  collisionEv: number,
  vibrationEv: number,
  phaseDeg: number,
  dt = 0.05,
): TrajectoryResult {
  const [mA, mB, mC] = regime.m
  const M = mA + mB + mC
  const muBC = (mB * mC) / (mB + mC)
  const muABC = (mA * (mB + mC)) / M
  const cBC = mC / (mB + mC)
  const G11 = (1 / mA + 1 / mB) * EV_TO_U_A2_FS2
  const G12 = (-1 / mB) * EV_TO_U_A2_FS2
  const G22 = (1 / mB + 1 / mC) * EV_TO_U_A2_FS2
  const Ginv11 = (mA * (mB + mC) / M) / EV_TO_U_A2_FS2
  const Ginv12 = (mA * mC / M) / EV_TO_U_A2_FS2
  const Ginv22 = (mC * (mA + mB) / M) / EV_TO_U_A2_FS2

  // Exact classical Morse oscillator initial (r2, v2) for reactant BC at energy E_vib and phase phi.
  const evib = Math.max(0, Math.min(regime.D[1] * 0.5, vibrationEv))
  const phase = (phaseDeg * Math.PI) / 180
  const eps = evib / regime.D[1]
  const r20 = evib <= 1e-12
    ? regime.re[1]
    : regime.re[1] + Math.log((1 + Math.sqrt(eps) * Math.cos(phase)) / (1 - eps)) / regime.beta[1]
  const x2 = Math.exp(-regime.beta[1] * (r20 - regime.re[1]))
  const vBC0 = regime.D[1] * (1 - x2) * (1 - x2)
  const v2Mag = Math.sqrt(Math.max(0, (2 * (evib - vBC0) * EV_TO_U_A2_FS2) / muBC))
  const v20 = evib <= 1e-12 ? 0 : (Math.sin(phase) >= 0 ? -v2Mag : v2Mag)

  // Place A at fixed Jacobi distance R0 and compensate for the small asymptotic interaction tail
  // so total energy equals E_col + E_vib to machine precision.
  const r10 = INITIAL_JACOBI_R - cBC * r20
  const v0 = lepsPotential(r10, r20, regime)
  const tTrans0 = Math.max(1e-6, collisionEv - (v0 - vBC0))
  const vR0 = -Math.sqrt((2 * tTrans0 * EV_TO_U_A2_FS2) / muABC)
  const v10 = vR0 - cBC * v20

  const kinetic = (v1: number, v2: number) => 0.5 * (Ginv11 * v1 * v1 + 2 * Ginv12 * v1 * v2 + Ginv22 * v2 * v2)
  const proj = (r1: number, r2: number) => (r1 - saddle.r1) * saddle.vNeg[0] + (r2 - saddle.r2) * saddle.vNeg[1]

  let r1 = r10, r2 = r20, v1 = v10, v2 = v20
  const T0 = kinetic(v1, v2)
  const E0 = T0 + v0
  let prevProj = proj(r1, r2)
  let prevR1 = r1

  const samples: TrajectorySample[] = [{
    t: 0, r1, r2, v1, v2, V: v0, T: T0, E: E0, sProj: prevProj,
  }]

  let maxEnergyDriftEv = 0
  let maxPotentialEv = v0
  let minR1 = r1
  let crossingTimeFs: number | null = null
  let turningTimeFs: number | null = null
  let exitTimeFs: number | null = null

  const maxSteps = Math.round(76 / dt)
  const accel = (a1: number, a2: number): Vec2 => {
    const { grad } = lepsPotentialAndGrad(a1, a2, regime)
    return [-(G11 * grad[0] + G12 * grad[1]), -(G12 * grad[0] + G22 * grad[1])]
  }

  for (let i = 1; i <= maxSteps; i++) {
    const t = i * dt
    const a1 = accel(r1, r2)
    const k1r1 = v1, k1r2 = v2, k1v1 = a1[0], k1v2 = a1[1]

    const a2 = accel(r1 + 0.5 * dt * k1r1, r2 + 0.5 * dt * k1r2)
    const k2r1 = v1 + 0.5 * dt * k1v1, k2r2 = v2 + 0.5 * dt * k1v2, k2v1 = a2[0], k2v2 = a2[1]

    const a3 = accel(r1 + 0.5 * dt * k2r1, r2 + 0.5 * dt * k2r2)
    const k3r1 = v1 + 0.5 * dt * k2v1, k3r2 = v2 + 0.5 * dt * k2v2, k3v1 = a3[0], k3v2 = a3[1]

    const a4 = accel(r1 + dt * k3r1, r2 + dt * k3r2)
    const k4r1 = v1 + dt * k3v1, k4r2 = v2 + dt * k3v2, k4v1 = a4[0], k4v2 = a4[1]

    r1 += (dt / 6) * (k1r1 + 2 * k2r1 + 2 * k3r1 + k4r1)
    r2 += (dt / 6) * (k1r2 + 2 * k2r2 + 2 * k3r2 + k4r2)
    v1 += (dt / 6) * (k1v1 + 2 * k2v1 + 2 * k3v1 + k4v1)
    v2 += (dt / 6) * (k1v2 + 2 * k2v2 + 2 * k3v2 + k4v2)

    const V = lepsPotential(r1, r2, regime)
    const T = kinetic(v1, v2)
    const E = T + V
    maxEnergyDriftEv = Math.max(maxEnergyDriftEv, Math.abs(E - E0))
    if (V > maxPotentialEv) maxPotentialEv = V
    if (r1 < minR1) minR1 = r1

    const curProj = proj(r1, r2)
    if (crossingTimeFs === null && prevProj <= 0 && curProj > 0) {
      const alpha = -prevProj / (curProj - prevProj)
      crossingTimeFs = (i - 1 + alpha) * dt
    }
    if (turningTimeFs === null && t > 2 && r1 > prevR1 && curProj < 0) {
      turningTimeFs = t
    }
    prevProj = curProj
    prevR1 = r1

    if (exitTimeFs === null && t > 4 && (r1 > EXIT_CLIP_R || r2 > EXIT_CLIP_R)) {
      exitTimeFs = t
    }

    // Store subsampled visible trajectory every 0.20 fs (every 4 RK4 steps) up to T_WINDOW_FS.
    if (t <= T_WINDOW_FS + 1e-9 && exitTimeFs === null && (i % 4 === 0 || t >= T_WINDOW_FS - 1e-9)) {
      samples.push({ t, r1, r2, v1, v2, V, T, E, sProj: curProj })
    }

    if (t > 6 && (r1 > 3.6 || r2 > 3.6)) break
  }

  const reacted = r2 > r1 && r2 > 1.85
  let productTransEv: number | null = null
  let productVibEv: number | null = null
  if (reacted) {
    const muCAB = (mC * (mA + mB)) / M
    const vRprod = v2 + (mA / (mA + mB)) * v1
    productTransEv = (0.5 * muCAB * vRprod * vRprod) / EV_TO_U_A2_FS2
    productVibEv = Math.max(0, E0 - saddle.reactionEnergyEv - productTransEv)
  } else {
    crossingTimeFs = null
  }

  return {
    samples,
    reacted,
    totalEnergyEv: E0,
    excessOverBarrierEv: E0 - saddle.barrierEv,
    maxEnergyDriftEv,
    maxPotentialEv,
    minR1,
    crossingTimeFs,
    turningTimeFs: reacted ? null : turningTimeFs,
    exitTimeFs,
    productTransEv,
    productVibEv,
  }
}

export type RegimeCache = {
  regime: RegimeSpec
  saddle: SaddlePoint
  mep: MEPPoint[]
  contours: ContourLevel[]
  saddleContour: ContourLevel
  arrhenius: ArrheniusPoint[]
  log10Rate300Pass: number
  log10Rate300Dissoc: number
  log10PassGain300: number
}

const regimeCache = new Map<RegimeIndex, RegimeCache>()

/** Standard iso-energy contour levels drawn on the 3D surface and 2D plate (eV). */
export const CONTOUR_LEVELS = [-0.45, -0.15, 0.15, 0.45, 0.75, 1.15, 1.60, 2.05] as const

export function getRegimeData(index: number): RegimeCache {
  const regime = regimeFor(index)
  const hit = regimeCache.get(regime.index)
  if (hit) return hit
  const saddle = findSaddle(regime)
  const mep = traceMEP(regime, saddle, R_MAX)
  const activeLevels = CONTOUR_LEVELS.filter(level => level > saddle.reactionEnergyEv + 0.05 || level > 0.05)
  const contours = extractContours(regime, activeLevels, 38)
  const [saddleContour] = extractContours(regime, [saddle.barrierEv], 44)
  const arrhenius = buildArrheniusCurve(saddle.barrierEv, regime.D[1], 32)
  const log10Rate300Pass = eyringLog10(saddle.barrierEv, 300)
  const log10Rate300Dissoc = eyringLog10(regime.D[1], 300)
  const built: RegimeCache = {
    regime,
    saddle,
    mep,
    contours,
    saddleContour,
    arrhenius,
    log10Rate300Pass,
    log10Rate300Dissoc,
    log10PassGain300: log10Rate300Pass - log10Rate300Dissoc,
  }
  regimeCache.set(regime.index, built)
  return built
}

export type LabControls = {
  energy: number
  regime: number
  vibration: number
  phase: number
}

export type ReactionFrameState = {
  regimeData: RegimeCache
  trajectory: TrajectoryResult
  fraction: number
  timeFs: number
  current: TrajectorySample
  /** Index of the last trajectory sample with t <= timeFs (for slicing the travelled ribbon). */
  travelledIndex: number
  stageLabel: 'approaching' | 'at pass' | 'product valley' | 'rebounding'
}

const trajCache = new Map<string, TrajectoryResult>()
let frameCache: { key: string; state: ReactionFrameState } | undefined

function getTrajectory(controls: LabControls): { regimeData: RegimeCache; trajectory: TrajectoryResult } {
  const regimeData = getRegimeData(controls.regime)
  const key = `${regimeData.regime.index}|${controls.energy.toFixed(4)}|${controls.vibration.toFixed(4)}|${controls.phase.toFixed(2)}`
  const hit = trajCache.get(key)
  if (hit) return { regimeData, trajectory: hit }
  const trajectory = integrateTrajectory(
    regimeData.regime,
    regimeData.saddle,
    controls.energy,
    controls.vibration,
    controls.phase,
  )
  if (trajCache.size > 32) trajCache.clear()
  trajCache.set(key, trajectory)
  return { regimeData, trajectory }
}

/**
 * Compute and cache the complete physical state for the active controls and timeline fraction in [0, 1].
 * Shared by the 3D scene, quantitative readouts, and linked SVG plate.
 */
export function reactionState(controls: LabControls, fraction: number): ReactionFrameState {
  const clamped = Math.min(1, Math.max(0, fraction))
  const key = `${controls.regime}|${controls.energy.toFixed(4)}|${controls.vibration.toFixed(4)}|${controls.phase.toFixed(2)}|${clamped.toFixed(5)}`
  if (frameCache?.key === key) return frameCache.state

  const { regimeData, trajectory } = getTrajectory(controls)
  const timeFs = clamped * T_WINDOW_FS
  const { samples } = trajectory
  const last = samples[samples.length - 1]

  let travelledIndex = samples.length - 1
  let current: TrajectorySample = last

  if (timeFs <= samples[0].t) {
    travelledIndex = 0
    current = samples[0]
  } else if (timeFs < last.t) {
    // Binary search for the bracketing sample interval.
    let lo = 0
    let hi = samples.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (samples[mid].t <= timeFs) lo = mid
      else hi = mid
    }
    travelledIndex = lo
    const a = samples[lo]
    const b = samples[hi]
    const u = b.t > a.t ? (timeFs - a.t) / (b.t - a.t) : 0
    const r1 = a.r1 + u * (b.r1 - a.r1)
    const r2 = a.r2 + u * (b.r2 - a.r2)
    const v1 = a.v1 + u * (b.v1 - a.v1)
    const v2 = a.v2 + u * (b.v2 - a.v2)
    const V = lepsPotential(r1, r2, regimeData.regime)
    const T = Math.max(0, trajectory.totalEnergyEv - V)
    const sProj = (r1 - regimeData.saddle.r1) * regimeData.saddle.vNeg[0]
      + (r2 - regimeData.saddle.r2) * regimeData.saddle.vNeg[1]
    current = { t: timeFs, r1, r2, v1, v2, V, T, E: trajectory.totalEnergyEv, sProj }
  }

  let stageLabel: ReactionFrameState['stageLabel']
  if (Math.abs(current.sProj) < 0.16 && Math.hypot(current.r1 - regimeData.saddle.r1, current.r2 - regimeData.saddle.r2) < 0.35) {
    stageLabel = 'at pass'
  } else if (current.sProj > 0 && trajectory.reacted) {
    stageLabel = 'product valley'
  } else if (!trajectory.reacted && trajectory.turningTimeFs !== null && current.t >= trajectory.turningTimeFs) {
    stageLabel = 'rebounding'
  } else {
    stageLabel = 'approaching'
  }

  const state: ReactionFrameState = {
    regimeData,
    trajectory,
    fraction: clamped,
    timeFs,
    current,
    travelledIndex,
    stageLabel,
  }
  frameCache = { key, state }
  return state
}
