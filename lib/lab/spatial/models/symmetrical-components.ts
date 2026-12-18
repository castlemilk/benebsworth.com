/**
 * Symmetrical components (Fortescue) and unsymmetrical fault analysis.
 *
 * Conventions used everywhere in the unit:
 *  - Phasors are complex per-unit values referenced to the prefault phase-a voltage E = 1∠0°.
 *    Instantaneous values are Re(X·e^{jωt}), so a per-unit phasor magnitude is a per-unit peak.
 *  - The phase order is a-b-c: in a positive-sequence set b lags a by 120° (X_b = a²X_a) and c
 *    leads a by 120° (X_c = aX_a), with a = e^{j2π/3}.
 *  - Sequence triples are ordered [zero, positive, negative]; phase triples are [a, b, c].
 *  - Fault currents flow out of the network into the fault at the fault point.
 *  - The network seen from the fault point is a Thevenin source E in the positive-sequence network
 *    only, behind the sequence impedances Z1, Z2 and Z0. It is assumed to be in sinusoidal steady
 *    state: no DC offset, no decay from subtransient to synchronous reactance, no load current.
 *
 * No randomness, no DOM, no React. Every number the unit quotes is computed here.
 */

export type Complex = [number, number]
export type Triple = [Complex, Complex, Complex]
/** 0 line-to-ground (a-g), 1 line-to-line (b-c), 2 double line-to-ground (b-c-g), 3 three-phase. */
export type FaultKind = 0 | 1 | 2 | 3
export type SequenceImpedances = { z0: Complex; z1: Complex; z2: Complex }

const SQRT3 = Math.sqrt(3)
export const TAU = 2 * Math.PI

// ---------------------------------------------------------------------------------------------
// Complex arithmetic
// ---------------------------------------------------------------------------------------------

export const add = (p: Complex, q: Complex): Complex => [p[0] + q[0], p[1] + q[1]]
export const sub = (p: Complex, q: Complex): Complex => [p[0] - q[0], p[1] - q[1]]
export const mul = (p: Complex, q: Complex): Complex => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]]
export const scale = (p: Complex, k: number): Complex => [p[0] * k, p[1] * k]
export const conj = (p: Complex): Complex => [p[0], -p[1]]
export const neg = (p: Complex): Complex => [-p[0], -p[1]]
export const magnitude = (p: Complex): number => Math.hypot(p[0], p[1])
export function div(p: Complex, q: Complex): Complex {
  const d = q[0] * q[0] + q[1] * q[1]
  return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]
}
export const polar = (mag: number, degrees: number): Complex => {
  const rad = (degrees * Math.PI) / 180
  return [mag * Math.cos(rad), mag * Math.sin(rad)]
}
/** Angle in degrees in (−180, 180]. A phasor of zero length has no angle; the caller decides what to show. */
export function angleDeg(p: Complex): number {
  const deg = (Math.atan2(p[1], p[0]) * 180) / Math.PI
  return deg <= -180 + 1e-9 ? 180 : deg
}
export const rotate = (p: Complex, radians: number): Complex => mul(p, [Math.cos(radians), Math.sin(radians)])

/** The Fortescue operator a = e^{j2π/3} and its square. 1 + a + a² = 0. */
export const A: Complex = [-0.5, SQRT3 / 2]
export const A2: Complex = [-0.5, -SQRT3 / 2]
const ONE: Complex = [1, 0]
const ZERO: Complex = [0, 0]

// ---------------------------------------------------------------------------------------------
// The transform
// ---------------------------------------------------------------------------------------------

/**
 * Analysis: [X0, X1, X2] = (1/3)·[[1,1,1],[1,a,a²],[1,a²,a]]·[Xa, Xb, Xc].
 * The matrix is the three-point discrete Fourier transform up to a factor, so it is invertible
 * and the decomposition of any three phasors is unique.
 */
export function toSequence([xa, xb, xc]: Triple): Triple {
  const third = 1 / 3
  return [
    scale(add(add(xa, xb), xc), third),
    scale(add(add(xa, mul(A, xb)), mul(A2, xc)), third),
    scale(add(add(xa, mul(A2, xb)), mul(A, xc)), third),
  ]
}

/** Synthesis: [Xa, Xb, Xc] = [[1,1,1],[1,a²,a],[1,a,a²]]·[X0, X1, X2]. */
export function toPhase([x0, x1, x2]: Triple): Triple {
  return [
    add(add(x0, x1), x2),
    add(add(x0, mul(A2, x1)), mul(A, x2)),
    add(add(x0, mul(A, x1)), mul(A2, x2)),
  ]
}

/** The three balanced sets as phase triples [a, b, c]. Their element-wise sum is the original set. */
export function balancedSets([x0, x1, x2]: Triple): { positive: Triple; negative: Triple; zero: Triple } {
  return {
    positive: [x1, mul(A2, x1), mul(A, x1)],
    negative: [x2, mul(A, x2), mul(A2, x2)],
    zero: [x0, x0, x0],
  }
}

/** Largest |x − synth(analysis(x))| over the three phases. */
export function reconstructionError(phase: Triple): number {
  const back = toPhase(toSequence(phase))
  return Math.max(...phase.map((value, i) => magnitude(sub(value, back[i]))))
}

/** Total complex power Σ V·I* over the three phases. Equals 3·Σ V_s·I_s* over the sequences. */
export function complexPowerPhase(v: Triple, i: Triple): Complex {
  return v.reduce<Complex>((sum, value, k) => add(sum, mul(value, conj(i[k]))), ZERO)
}
export function complexPowerSequence(v: Triple, i: Triple): Complex {
  return scale(complexPowerPhase(v, i), 3)
}

// ---------------------------------------------------------------------------------------------
// Why the sets decouple: sequence impedances of a symmetric three-phase element
// ---------------------------------------------------------------------------------------------

/**
 * A symmetric static element (transposed line, transformer bank) has the phase impedance matrix
 * Zs on the diagonal and Zm everywhere else. The Fortescue vectors are its eigenvectors:
 * Z0 = Zs + 2Zm, Z1 = Z2 = Zs − Zm.
 */
export function sequenceImpedancesFromSelfMutual(zs: Complex, zm: Complex): SequenceImpedances {
  return { z0: add(zs, scale(zm, 2)), z1: sub(zs, zm), z2: sub(zs, zm) }
}

/** Inverse of the above for Z1 = Z2: Zs = (Z0 + 2Z1)/3, Zm = (Z0 − Z1)/3. */
export function selfMutualFromSequence(z0: Complex, z1: Complex): { zs: Complex; zm: Complex } {
  return { zs: scale(add(z0, scale(z1, 2)), 1 / 3), zm: scale(sub(z0, z1), 1 / 3) }
}

/**
 * Phase-domain Thevenin impedance matrix Z_abc = T·diag(Z0, Z1, Z2)·T⁻¹, with T the synthesis
 * matrix. It is circulant: row k is row 0 shifted right by k. Rotating machines give Z1 ≠ Z2,
 * which makes the matrix circulant but not symmetric.
 */
export function phaseImpedanceMatrix({ z0, z1, z2 }: SequenceImpedances): Complex[][] {
  const third = 1 / 3
  const self = scale(add(add(z0, z1), z2), third)
  const ab = scale(add(add(z0, mul(A, z1)), mul(A2, z2)), third)
  const ac = scale(add(add(z0, mul(A2, z1)), mul(A, z2)), third)
  return [
    [self, ab, ac],
    [ac, self, ab],
    [ab, ac, self],
  ]
}

// ---------------------------------------------------------------------------------------------
// Faults by connecting the sequence networks
// ---------------------------------------------------------------------------------------------

export type FaultSolution = {
  /** Sequence currents [I0, I1, I2] into the fault. */
  iSeq: Triple
  /** Sequence voltages [V0, V1, V2] at the fault point. */
  vSeq: Triple
  iPhase: Triple
  vPhase: Triple
}

/**
 * Sequence-network interconnection for the four shunt faults.
 *  - line-to-ground (a to earth through Zf): the three networks in series with 3Zf.
 *  - line-to-line (b to c through Zf): positive and negative in parallel through Zf, zero open.
 *  - double line-to-ground (b and c joined, then to earth through Zf): negative in parallel with
 *    (zero + 3Zf), that combination in series with the positive network.
 *  - three-phase (Zf in each phase): the positive network alone.
 */
export function sequenceFault(kind: FaultKind, z: SequenceImpedances, zf: Complex = ZERO, e: Complex = ONE): FaultSolution {
  const { z0, z1, z2 } = z
  let i0: Complex = ZERO
  let i1: Complex = ZERO
  let i2: Complex = ZERO
  if (kind === 0) {
    i1 = div(e, add(add(add(z0, z1), z2), scale(zf, 3)))
    i2 = i1
    i0 = i1
  } else if (kind === 1) {
    i1 = div(e, add(add(z1, z2), zf))
    i2 = neg(i1)
  } else if (kind === 2) {
    const zg = add(z0, scale(zf, 3))
    const shunt = add(z2, zg)
    i1 = div(e, add(z1, div(mul(z2, zg), shunt)))
    i2 = neg(mul(i1, div(zg, shunt)))
    i0 = neg(mul(i1, div(z2, shunt)))
  } else {
    i1 = div(e, add(z1, zf))
  }
  const iSeq: Triple = [i0, i1, i2]
  const vSeq: Triple = [neg(mul(z0, i0)), sub(e, mul(z1, i1)), neg(mul(z2, i2))]
  return { iSeq, vSeq, iPhase: toPhase(iSeq), vPhase: toPhase(vSeq) }
}

/** Gaussian elimination with partial pivoting on a complex system M·x = rhs. */
export function solveComplex(matrix: Complex[][], rhs: Complex[]): Complex[] {
  const n = rhs.length
  const m = matrix.map((row, r) => [...row.map(value => [...value] as Complex), [...rhs[r]] as Complex])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (magnitude(m[r][col]) > magnitude(m[pivot][col])) pivot = r
    if (magnitude(m[pivot][col]) < 1e-300) throw new Error('singular system')
    ;[m[col], m[pivot]] = [m[pivot], m[col]]
    for (let r = col + 1; r < n; r++) {
      const factor = div(m[r][col], m[col][col])
      for (let c = col; c <= n; c++) m[r][c] = sub(m[r][c], mul(factor, m[col][c]))
    }
  }
  const x: Complex[] = Array.from({ length: n }, () => ZERO)
  for (let r = n - 1; r >= 0; r--) {
    let sum = m[r][n]
    for (let c = r + 1; c < n; c++) sum = sub(sum, mul(m[r][c], x[c]))
    x[r] = div(sum, m[r][r])
  }
  return x
}

/**
 * The same four faults solved without sequence networks: the three Thevenin equations
 * V_abc + Z_abc·I_abc = E_abc and the three terminal conditions of the fault, as one 6 × 6
 * complex system in [Ia, Ib, Ic, Va, Vb, Vc]. Used to check the interconnection rules.
 */
export function phaseDomainFault(kind: FaultKind, z: SequenceImpedances, zf: Complex = ZERO, e: Complex = ONE): { iPhase: Triple; vPhase: Triple } {
  const zabc = phaseImpedanceMatrix(z)
  const source: Triple = [e, mul(A2, e), mul(A, e)]
  const rows: Complex[][] = []
  const rhs: Complex[] = []
  for (let k = 0; k < 3; k++) {
    const row: Complex[] = Array.from({ length: 6 }, () => ZERO)
    for (let j = 0; j < 3; j++) row[j] = zabc[k][j]
    row[3 + k] = ONE
    rows.push(row)
    rhs.push(source[k])
  }
  const blank = (): Complex[] => Array.from({ length: 6 }, () => ZERO)
  const push = (entries: [number, Complex][]) => {
    const row = blank()
    for (const [index, value] of entries) row[index] = value
    rows.push(row)
    rhs.push(ZERO)
  }
  const minusZf = neg(zf)
  const MINUS: Complex = [-1, 0]
  if (kind === 0) {
    push([[1, ONE]]) // Ib = 0
    push([[2, ONE]]) // Ic = 0
    push([[3, ONE], [0, minusZf]]) // Va = Zf·Ia
  } else if (kind === 1) {
    push([[0, ONE]]) // Ia = 0
    push([[1, ONE], [2, ONE]]) // Ib + Ic = 0
    push([[4, ONE], [5, MINUS], [1, minusZf]]) // Vb − Vc = Zf·Ib
  } else if (kind === 2) {
    push([[0, ONE]]) // Ia = 0
    push([[4, ONE], [5, MINUS]]) // Vb = Vc
    push([[4, ONE], [1, minusZf], [2, minusZf]]) // Vb = Zf·(Ib + Ic)
  } else {
    push([[0, ONE], [1, ONE], [2, ONE]]) // no path to earth
    push([[3, ONE], [0, minusZf], [4, MINUS], [1, zf]]) // Va − Zf·Ia = Vb − Zf·Ib
    push([[4, ONE], [1, minusZf], [5, MINUS], [2, zf]]) // Vb − Zf·Ib = Vc − Zf·Ic
  }
  const x = solveComplex(rows, rhs)
  return { iPhase: [x[0], x[1], x[2]], vPhase: [x[3], x[4], x[5]] }
}

/**
 * Healthy-phase voltage magnitude during a bolted line-to-ground fault on a purely reactive
 * network with X1 = X2, as a multiple of the prefault phase voltage. k = X0/X1.
 * |V_b| = |V_c| = √3·√(k² + k + 1)/(k + 2): 1 at k = 1, √3 as k → ∞.
 */
export const healthyPhaseVoltage = (k: number): number => (SQRT3 * Math.sqrt(k * k + k + 1)) / (k + 2)

/** Bolted line-to-ground fault current over bolted three-phase fault current for X1 = X2: 3/(2 + k). */
export const groundFaultRatio = (k: number): number => 3 / (2 + k)

// ---------------------------------------------------------------------------------------------
// Instantaneous values, the space vector and the air-gap field
// ---------------------------------------------------------------------------------------------

/** Instantaneous value Re(X·e^{jθ}) of a phasor at electrical angle θ = ωt. */
export const instantaneous = (phasor: Complex, theta: number): number =>
  phasor[0] * Math.cos(theta) - phasor[1] * Math.sin(theta)

/** Space vector (2/3)(x_a + a·x_b + a²·x_c) of three instantaneous phase values. */
export function spaceVectorFromInstants([xa, xb, xc]: [number, number, number]): Complex {
  return scale(add(add([xa, 0], scale(A, xb)), scale(A2, xc)), 2 / 3)
}

/**
 * The same space vector from the sequence phasors: X1·e^{jθ} + X2*·e^{−jθ}. The positive set
 * turns it forward, the negative set backward, and the zero set contributes nothing.
 */
export function spaceVector([, x1, x2]: Triple, theta: number): Complex {
  return add(rotate(x1, theta), rotate(conj(x2), -theta))
}

/**
 * Fundamental air-gap magnetomotive force of three windings whose magnetic axes sit at electrical
 * angles 0, 120° and 240°, in units of one phase's peak ampere-turns per unit current:
 * F(φ, t) = Σ i_k(t)·cos(φ − φ_k) = (3/2)·Re(s(t)·e^{−jφ}).
 */
export function airgapMmf(phasePhasors: Triple, theta: number, phi: number): number {
  return phasePhasors.reduce((sum, phasor, k) => sum + instantaneous(phasor, theta) * Math.cos(phi - (k * TAU) / 3), 0)
}

/** The same field seen from a rotor turning forward at synchronous speed: φ = φ_r + θ. */
export const rotorFrameMmf = (phasePhasors: Triple, theta: number, phiRotor: number): number =>
  airgapMmf(phasePhasors, theta, phiRotor + theta)

/** Amplitude of harmonic h (cycles per supply period) of a function sampled over one period. */
export function harmonicAmplitude(fn: (theta: number) => number, harmonic: number, samples = 720): number {
  let re = 0
  let im = 0
  for (let n = 0; n < samples; n++) {
    const theta = (TAU * n) / samples
    const value = fn(theta)
    re += value * Math.cos(harmonic * theta)
    im -= value * Math.sin(harmonic * theta)
  }
  const norm = harmonic === 0 ? samples : samples / 2
  return Math.hypot(re, im) / norm
}

/**
 * Frequency of the currents a sequence set induces in a rotor running at slip s (0 for a
 * synchronous machine). The positive set slips past at s·f, the negative set at (2 − s)·f.
 */
export const rotorFrequency = (supplyHz: number, sequence: 'positive' | 'negative', slip = 0): number =>
  supplyHz * (sequence === 'positive' ? slip : 2 - slip)

// ---------------------------------------------------------------------------------------------
// Voltage unbalance from three line voltage magnitudes
// ---------------------------------------------------------------------------------------------

/**
 * Three line voltages always sum to zero, so their magnitudes fix a triangle. Vab is placed on
 * the real axis and the triangle is closed in a-b-c order (Vbc lags Vab by 120° when balanced).
 */
export function lineTriangle(uab: number, ubc: number, uca: number): Triple {
  const cosBeta = (uab * uab + ubc * ubc - uca * uca) / (2 * uab * ubc)
  if (!(Math.abs(cosBeta) <= 1)) throw new Error('magnitudes do not close a triangle')
  const beta = Math.acos(cosBeta)
  const vab: Complex = [uab, 0]
  const vbc: Complex = [ubc * Math.cos(beta - Math.PI), ubc * Math.sin(beta - Math.PI)]
  return [vab, vbc, neg(add(vab, vbc))]
}

/** Voltage unbalance factor |V2|/|V1| by decomposing the closed triangle of line voltages. */
export function unbalanceFromTriangle(uab: number, ubc: number, uca: number): number {
  const [, v1, v2] = toSequence(lineTriangle(uab, ubc, uca))
  return magnitude(v2) / magnitude(v1)
}

/**
 * The closed form that needs no angles: with β = (Σ U⁴)/(Σ U²)², the unbalance factor is
 * √((1 − √(3 − 6β))/(1 + √(3 − 6β))). This is the line-voltage expression used for the
 * negative-sequence unbalance in IEC 61000-4-30.
 */
export function unbalanceFromLineMagnitudes(uab: number, ubc: number, uca: number): number {
  const s2 = uab ** 2 + ubc ** 2 + uca ** 2
  const beta = (uab ** 4 + ubc ** 4 + uca ** 4) / (s2 * s2)
  const root = Math.sqrt(Math.max(0, 3 - 6 * beta))
  return Math.sqrt((1 - root) / (1 + root))
}

/** The simpler workshop figure: largest deviation from the mean line voltage over the mean. */
export function maxDeviationUnbalance(uab: number, ubc: number, uca: number): number {
  const mean = (uab + ubc + uca) / 3
  return Math.max(Math.abs(uab - mean), Math.abs(ubc - mean), Math.abs(uca - mean)) / mean
}

/**
 * Negative-sequence current of an induction motor per unit of its positive-sequence current.
 * Near rated speed the negative-sequence slip is close to 2, so the motor presents roughly its
 * locked-rotor impedance to that set: I2/I1 ≈ (V2/V1)·(locked-rotor current / rated current).
 */
export const motorCurrentUnbalance = (voltageUnbalance: number, lockedRotorRatio: number): number =>
  voltageUnbalance * lockedRotorRatio

// ---------------------------------------------------------------------------------------------
// The Lab's network and state
// ---------------------------------------------------------------------------------------------

/** Positive- and negative-sequence Thevenin reactance at the fault point, per unit. */
export const X1 = 0.2
export const X2 = 0.2
/** Two cycles of the supply are shown: the timeline fraction maps to ωt in [0°, 720°]. */
export const CYCLES = 2
export const SUPPLY_HZ = 50

export type SymControls = { ratio: number; fault: number; rf: number; quantity: number }
export type Instants = [number, number, number]

export type SymState = {
  kind: FaultKind
  /** 0 currents into the fault, 1 voltages at the fault point. */
  quantity: 0 | 1
  ratio: number
  rf: number
  z: SequenceImpedances
  solution: FaultSolution
  /** Sequence phasors [X0, X1, X2] of the displayed quantity. */
  seq: Triple
  /** Phase phasors [a, b, c] of the displayed quantity. */
  phase: Triple
  sets: { positive: Triple; negative: Triple; zero: Triple }
  /** Largest phase current into the fault, per unit, and the index of the phase carrying it. */
  faultCurrent: number
  faultPhase: 0 | 1 | 2
  phaseCurrents: [number, number, number]
  /** Current returning through earth, |3·I0|. */
  earthCurrent: number
  /** Bolted three-phase fault current E/|Z1|, the reference level. */
  threePhaseCurrent: number
  /** |X2|/|X1| and |X0|/|X1| of the displayed quantity; NaN when the positive set vanishes. */
  negativeFactor: number
  zeroFactor: number
  theta: number
  thetaDeg: number
  instants: { positive: Instants; negative: Instants; zero: Instants; total: Instants }
  vector: { positive: Complex; negative: Complex; total: Complex }
  /** Semi-axes of the ellipse the total space vector traces: |X1| + |X2| and ||X1| − |X2||. */
  ellipse: { major: number; minor: number }
  /** Largest phase magnitude and largest sequence magnitude of the displayed quantity. */
  peakPhase: number
  peakSet: number
  reconstructionError: number
}

export const faultKind = (value: number): FaultKind => Math.min(3, Math.max(0, Math.round(value))) as FaultKind

export function labImpedances(ratio: number): SequenceImpedances {
  return { z0: [0, ratio * X1], z1: [0, X1], z2: [0, X2] }
}

export function symState(controls: SymControls, fraction: number): SymState {
  const kind = faultKind(controls.fault)
  const quantity: 0 | 1 = Math.round(controls.quantity) === 1 ? 1 : 0
  const z = labImpedances(controls.ratio)
  const solution = sequenceFault(kind, z, [controls.rf, 0])
  const seq = quantity === 0 ? solution.iSeq : solution.vSeq
  const phase = quantity === 0 ? solution.iPhase : solution.vPhase
  const sets = balancedSets(seq)

  const phaseCurrents = solution.iPhase.map(magnitude) as [number, number, number]
  let faultPhase: 0 | 1 | 2 = 0
  if (phaseCurrents[1] > phaseCurrents[faultPhase] + 1e-12) faultPhase = 1
  if (phaseCurrents[2] > phaseCurrents[faultPhase] + 1e-12) faultPhase = 2

  const clamped = Math.min(1, Math.max(0, fraction))
  const theta = clamped * CYCLES * TAU
  const at = (triple: Triple) => triple.map(phasor => instantaneous(phasor, theta)) as Instants
  const m1 = magnitude(seq[1])
  const m2 = magnitude(seq[2])
  const m0 = magnitude(seq[0])

  return {
    kind,
    quantity,
    ratio: controls.ratio,
    rf: controls.rf,
    z,
    solution,
    seq,
    phase,
    sets,
    faultCurrent: phaseCurrents[faultPhase],
    faultPhase,
    phaseCurrents,
    earthCurrent: 3 * magnitude(solution.iSeq[0]),
    threePhaseCurrent: 1 / magnitude(z.z1),
    negativeFactor: m1 > 1e-9 ? m2 / m1 : Number.NaN,
    zeroFactor: m1 > 1e-9 ? m0 / m1 : Number.NaN,
    theta,
    thetaDeg: clamped * CYCLES * 360,
    instants: { positive: at(sets.positive), negative: at(sets.negative), zero: at(sets.zero), total: at(phase) },
    vector: {
      positive: rotate(seq[1], theta),
      negative: rotate(conj(seq[2]), -theta),
      total: spaceVector(seq, theta),
    },
    ellipse: { major: m1 + m2, minor: Math.abs(m1 - m2) },
    peakPhase: Math.max(...phase.map(magnitude)),
    peakSet: Math.max(m0, m1, m2),
    reconstructionError: reconstructionError(phase),
  }
}

/** Deterministic generator for the reconstruction test (mulberry32). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Largest reconstruction error over `count` seeded random phasor triples with |X| up to `span`. */
export function worstReconstructionError(count: number, seed = 1918, span = 10): number {
  const random = seededRandom(seed)
  let worst = 0
  for (let n = 0; n < count; n++) {
    const triple = [0, 1, 2].map(() => polar(span * random(), 360 * random())) as Triple
    worst = Math.max(worst, reconstructionError(triple))
  }
  return worst
}

// ---------------------------------------------------------------------------------------------
// Shared number formatting, so the readouts, the plate and the essay agree to the digits shown
// ---------------------------------------------------------------------------------------------

const MINUS_SIGN = '−'

/**
 * Fixed-point text of a magnitude, rounding halves away from zero. Several worked values are exact
 * halves in decimal (1.875 pu, 0.625 pu) that binary floating point holds a hair low, and plain
 * toFixed would print them as 1.87 and 0.62.
 */
export function fixedText(value: number, digits = 2): string {
  const factor = 10 ** digits
  return (Math.round((Math.abs(value) + 1e-9) * factor) / factor).toFixed(digits)
}

/** Signed fixed-point text with a true minus sign; a value that rounds to zero is shown unsigned. */
export function signedText(value: number, digits = 2): string {
  const text = fixedText(value, digits)
  if (Number(text) === 0) return text
  return `${value < 0 ? MINUS_SIGN : '+'}${text}`
}

/**
 * Polar text such as 2.00∠−90.0°. A phasor that rounds to zero length is shown without an angle.
 * The plate passes ' at ' as the separator because the angle sign is missing from some SVG fonts.
 */
export function phasorText(phasor: Complex, digits = 2, separator = '∠'): string {
  const text = fixedText(magnitude(phasor), digits)
  if (Number(text) === 0) return text
  const degrees = angleDeg(phasor)
  const angle = fixedText(degrees, 1)
  // −179.96° rounds to 180.0°, which is the same direction as +180.0° and is shown unsigned.
  const unsigned = Number(angle) === 0 || Number(angle) === 180 || degrees > 0
  const shown = unsigned ? angle : `${MINUS_SIGN}${angle}`
  return `${text}${separator}${shown}°`
}

/** A ratio as a percentage, or the word "undefined" when the denominator vanished. */
export const percentText = (ratio: number, digits = 1): string =>
  Number.isFinite(ratio) ? `${fixedText(100 * ratio, digits)}%` : 'undefined'

export const FAULT_NAMES = ['Line-to-ground (a–g)', 'Line-to-line (b–c)', 'Double line-to-ground (b–c–g)', 'Three-phase'] as const
