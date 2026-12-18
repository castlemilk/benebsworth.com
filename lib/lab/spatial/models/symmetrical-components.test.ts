import { describe, expect, it } from 'vitest'
import {
  A,
  A2,
  CYCLES,
  TAU,
  X1,
  add,
  airgapMmf,
  angleDeg,
  balancedSets,
  complexPowerPhase,
  complexPowerSequence,
  conj,
  div,
  fixedText,
  groundFaultRatio,
  harmonicAmplitude,
  healthyPhaseVoltage,
  instantaneous,
  labImpedances,
  lineTriangle,
  magnitude,
  maxDeviationUnbalance,
  motorCurrentUnbalance,
  mul,
  percentText,
  phaseDomainFault,
  phaseImpedanceMatrix,
  phasorText,
  polar,
  reconstructionError,
  rotorFrameMmf,
  rotorFrequency,
  scale,
  seededRandom,
  selfMutualFromSequence,
  sequenceFault,
  sequenceImpedancesFromSelfMutual,
  signedText,
  spaceVector,
  spaceVectorFromInstants,
  sub,
  symState,
  toPhase,
  toSequence,
  unbalanceFromLineMagnitudes,
  unbalanceFromTriangle,
  worstReconstructionError,
  type Complex,
  type FaultKind,
  type SequenceImpedances,
  type Triple,
} from './symmetrical-components'

const SQRT3 = Math.sqrt(3)
const ZERO: Complex = [0, 0]
const close = (actual: Complex, expected: Complex, digits = 12) => {
  expect(actual[0]).toBeCloseTo(expected[0], digits)
  expect(actual[1]).toBeCloseTo(expected[1], digits)
}
const randomComplex = (random: () => number, span: number): Complex => polar(span * (0.1 + random()), 360 * random())
const KINDS: FaultKind[] = [0, 1, 2, 3]

describe('the Fortescue operator and transform', () => {
  it('has a = e^{j120°} with 1 + a + a² = 0, a³ = 1 and a² = a*', () => {
    close(A, polar(1, 120), 15)
    close(add(add([1, 0], A), A2), ZERO, 15)
    close(mul(A, A2), [1, 0], 15)
    close(mul(A, A), A2, 15)
    close(conj(A), A2, 15)
  })

  it('maps each pure balanced set to a single sequence component', () => {
    const x = polar(1.7, 33)
    close(toSequence([x, mul(A2, x), mul(A, x)])[1], x)
    close(toSequence([x, mul(A2, x), mul(A, x)])[0], ZERO)
    close(toSequence([x, mul(A2, x), mul(A, x)])[2], ZERO)
    close(toSequence([x, mul(A, x), mul(A2, x)])[2], x)
    close(toSequence([x, mul(A, x), mul(A2, x)])[1], ZERO)
    close(toSequence([x, x, x])[0], x)
    close(toSequence([x, x, x])[1], ZERO)
    close(toSequence([x, x, x])[2], ZERO)
  })

  it('is invertible, so the decomposition is unique: synthesis ∘ analysis is the identity', () => {
    const basis: Triple[] = [
      [[1, 0], ZERO, ZERO],
      [ZERO, [1, 0], ZERO],
      [ZERO, ZERO, [1, 0]],
    ]
    for (const [n, unit] of basis.entries()) {
      const back = toPhase(toSequence(unit))
      const there = toSequence(toPhase(unit))
      for (let k = 0; k < 3; k++) {
        close(back[k], k === n ? [1, 0] : ZERO, 15)
        close(there[k], k === n ? [1, 0] : ZERO, 15)
      }
    }
    // The synthesis matrix has determinant 3(a − a²) = j3√3, so it is never singular.
    const one: Complex = [1, 0]
    const t: Complex[][] = [[one, one, one], [one, A2, A], [one, A, A2]]
    const minor = (r1: number, c1: number, r2: number, c2: number) => sub(mul(t[r1][c1], t[r2][c2]), mul(t[r1][c2], t[r2][c1]))
    const det = add(sub(mul(t[0][0], minor(1, 1, 2, 2)), mul(t[0][1], minor(1, 0, 2, 2))), mul(t[0][2], minor(1, 0, 2, 1)))
    close(det, [0, 3 * SQRT3], 14)
    close(det, scale(sub(A, A2), 3), 14)
  })

  it('reconstructs 10,000 seeded random triples to machine precision', () => {
    const worst = worstReconstructionError(10000)
    expect(worst).toBeGreaterThan(0)
    expect(worst).toBeLessThan(1e-14)
    expect(worstReconstructionError(10000)).toBe(worst)
    expect(reconstructionError([polar(6, -90), ZERO, ZERO])).toBeLessThan(1e-14)
  })

  it('gives three balanced sets whose phase-by-phase sum is the original set', () => {
    const random = seededRandom(7)
    for (let n = 0; n < 200; n++) {
      const phase = [0, 1, 2].map(() => randomComplex(random, 5)) as Triple
      const sets = balancedSets(toSequence(phase))
      for (let k = 0; k < 3; k++) {
        close(add(add(sets.positive[k], sets.negative[k]), sets.zero[k]), phase[k], 12)
        expect(magnitude(sets.positive[k])).toBeCloseTo(magnitude(sets.positive[0]), 12)
        expect(magnitude(sets.negative[k])).toBeCloseTo(magnitude(sets.negative[0]), 12)
        close(sets.zero[k], sets.zero[0], 15)
      }
      // b lags a by 120° in the positive set and leads it by 120° in the negative set.
      close(div(sets.positive[1], sets.positive[0]), A2, 10)
      close(div(sets.negative[1], sets.negative[0]), A, 10)
    }
  })

  it('conserves complex power: Σ V·I* over phases is three times the sum over sequences', () => {
    const random = seededRandom(11)
    for (let n = 0; n < 100; n++) {
      const v = [0, 1, 2].map(() => randomComplex(random, 2)) as Triple
      const i = [0, 1, 2].map(() => randomComplex(random, 6)) as Triple
      close(complexPowerPhase(v, i), complexPowerSequence(toSequence(v), toSequence(i)), 10)
    }
  })
})

describe('sequence impedances decouple a symmetric network', () => {
  it('diagonalises a self/mutual matrix into Z0 = Zs + 2Zm and Z1 = Z2 = Zs − Zm', () => {
    const zs: Complex = [0.03, 0.3333]
    const zm: Complex = [0.01, 0.1333]
    const z = sequenceImpedancesFromSelfMutual(zs, zm)
    close(z.z0, [0.05, 0.5999])
    close(z.z1, [0.02, 0.2])
    close(z.z2, z.z1)
    const matrix = phaseImpedanceMatrix(z)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) close(matrix[r][c], r === c ? zs : zm, 14)
    const back = selfMutualFromSequence(z.z0, z.z1)
    close(back.zs, zs, 14)
    close(back.zm, zm, 14)
  })

  it('pins the two networks the essay quotes', () => {
    const source = selfMutualFromSequence([0, 0.1], [0, 0.2])
    close(source.zs, [0, 1 / 6], 14)
    close(source.zm, [0, -1 / 30], 14)
    const line = selfMutualFromSequence([0, 0.6], [0, 0.2])
    close(line.zs, [0, 1 / 3], 14)
    close(line.zm, [0, 2 / 15], 14)
    expect(line.zm[1] / line.zs[1]).toBeCloseTo(0.4, 14)
  })

  it('drops voltage in one sequence only when one sequence of current flows, even with Z1 ≠ Z2', () => {
    const random = seededRandom(23)
    for (let n = 0; n < 50; n++) {
      const z: SequenceImpedances = { z0: randomComplex(random, 1), z1: randomComplex(random, 1), z2: randomComplex(random, 1) }
      const matrix = phaseImpedanceMatrix(z)
      const drop = (current: Triple) =>
        current.map((_, r) => current.reduce<Complex>((sum, value, c) => add(sum, mul(matrix[r][c], value)), ZERO)) as Triple
      const i: Complex = randomComplex(random, 4)
      const cases: [Triple, number, Complex][] = [
        [[i, i, i], 0, z.z0],
        [[i, mul(A2, i), mul(A, i)], 1, z.z1],
        [[i, mul(A, i), mul(A2, i)], 2, z.z2],
      ]
      for (const [current, index, impedance] of cases) {
        const seq = toSequence(drop(current))
        for (let k = 0; k < 3; k++) close(seq[k], k === index ? mul(impedance, i) : ZERO, 10)
      }
    }
  })
})

describe('faults on the Lab network (E = 1, X1 = X2 = 0.20 pu, X0 = k·0.20 pu)', () => {
  it('line-to-ground at k = 0.5: three equal 2.00 pu sets, 6.00 pu in phase a, 1.20 × three-phase', () => {
    const { iSeq, vSeq, iPhase, vPhase } = sequenceFault(0, labImpedances(0.5))
    for (const current of iSeq) close(current, [0, -2])
    close(iPhase[0], [0, -6])
    close(iPhase[1], ZERO)
    close(iPhase[2], ZERO)
    close(vSeq[1], [0.6, 0])
    close(vSeq[2], [-0.4, 0])
    close(vSeq[0], [-0.2, 0])
    close(vPhase[0], ZERO)
    close(vPhase[1], [-0.3, -SQRT3 / 2])
    close(vPhase[2], [-0.3, SQRT3 / 2])
    expect(magnitude(vPhase[1])).toBeCloseTo(0.916515, 6)
    expect(magnitude(vPhase[1])).toBeCloseTo(healthyPhaseVoltage(0.5), 12)
    const threePhase = magnitude(sequenceFault(3, labImpedances(0.5)).iPhase[0])
    expect(threePhase).toBeCloseTo(5, 12)
    expect(magnitude(iPhase[0]) / threePhase).toBeCloseTo(1.2, 12)
    expect(groundFaultRatio(0.5)).toBeCloseTo(1.2, 12)
  })

  it('line-to-ground follows 3/(2 + k) and √3·√(k² + k + 1)/(k + 2) at every ratio', () => {
    for (let k = 0.25; k <= 6; k += 0.25) {
      const { iPhase, vPhase } = sequenceFault(0, labImpedances(k))
      expect(magnitude(iPhase[0])).toBeCloseTo(3 / ((2 + k) * X1), 10)
      expect(magnitude(iPhase[0]) / 5).toBeCloseTo(groundFaultRatio(k), 10)
      expect(magnitude(vPhase[1])).toBeCloseTo(healthyPhaseVoltage(k), 10)
      expect(magnitude(vPhase[2])).toBeCloseTo(healthyPhaseVoltage(k), 10)
    }
    // Worked values: on a line with k = 3 the fault is 3.00 pu and the healthy phases rise to 1.249 pu.
    expect(magnitude(sequenceFault(0, labImpedances(3)).iPhase[0])).toBeCloseTo(3, 12)
    expect(healthyPhaseVoltage(3)).toBeCloseTo(1.249, 3)
    expect(healthyPhaseVoltage(3)).toBeCloseTo((SQRT3 * Math.sqrt(13)) / 5, 14)
    expect(healthyPhaseVoltage(1)).toBeCloseTo(1, 14)
    expect(healthyPhaseVoltage(6)).toBeCloseTo(1.4197, 4)
    expect(healthyPhaseVoltage(1e9)).toBeCloseTo(SQRT3, 6)
    // The ground fault beats the three-phase fault exactly when X0 < X1.
    expect(groundFaultRatio(0.99)).toBeGreaterThan(1)
    expect(groundFaultRatio(1)).toBeCloseTo(1, 14)
    expect(groundFaultRatio(1.01)).toBeLessThan(1)
    expect(magnitude(sequenceFault(0, labImpedances(6)).iPhase[0])).toBeCloseTo(1.875, 12)
  })

  it('line-to-line: I1 = −I2 = −j2.50, no zero sequence, 4.33 pu = (√3/2)·5.00 at any X0', () => {
    for (const k of [0.25, 0.5, 3, 6]) {
      const { iSeq, vSeq, iPhase, vPhase } = sequenceFault(1, labImpedances(k))
      close(iSeq[1], [0, -2.5])
      close(iSeq[2], [0, 2.5])
      close(iSeq[0], ZERO)
      close(iPhase[0], ZERO)
      close(iPhase[1], [-2.5 * SQRT3, 0])
      close(iPhase[2], [2.5 * SQRT3, 0])
      expect(magnitude(iPhase[1])).toBeCloseTo((SQRT3 / 2) * 5, 12)
      expect(magnitude(iPhase[1])).toBeCloseTo(4.3301, 4)
      close(vSeq[1], [0.5, 0])
      close(vSeq[2], [0.5, 0])
      close(vSeq[0], ZERO)
      close(vPhase[0], [1, 0])
      close(vPhase[1], [-0.5, 0])
      close(vPhase[2], [-0.5, 0])
    }
  })

  it('double line-to-ground at k = 0.5: 5.73 pu per faulted phase and 7.50 pu through earth', () => {
    const { iSeq, vSeq, iPhase, vPhase } = sequenceFault(2, labImpedances(0.5))
    close(iSeq[1], [0, -3.75])
    close(iSeq[2], [0, 1.25])
    close(iSeq[0], [0, 2.5])
    close(iPhase[0], ZERO)
    close(iPhase[1], [-2.5 * SQRT3, 3.75])
    close(iPhase[2], [2.5 * SQRT3, 3.75])
    expect(magnitude(iPhase[1])).toBeCloseTo(Math.sqrt(32.8125), 12)
    expect(magnitude(iPhase[1])).toBeCloseTo(5.7282, 4)
    expect(3 * magnitude(iSeq[0])).toBeCloseTo(7.5, 12)
    close(add(iPhase[1], iPhase[2]), scale(iSeq[0], 3))
    for (const voltage of vSeq) close(voltage, [0.25, 0])
    close(vPhase[0], [0.75, 0])
    close(vPhase[1], ZERO)
    close(vPhase[2], ZERO)
  })

  it('three-phase: the positive network alone, 5.00 pu in every phase and no voltage at a bolted fault', () => {
    const { iSeq, iPhase, vPhase } = sequenceFault(3, labImpedances(3))
    close(iSeq[1], [0, -5])
    close(iSeq[0], ZERO)
    close(iSeq[2], ZERO)
    for (const current of iPhase) expect(magnitude(current)).toBeCloseTo(5, 12)
    for (const voltage of vPhase) expect(magnitude(voltage)).toBeLessThan(1e-12)
  })

  it('carries a fault resistance as 3·Rf in the series loop and honours every terminal condition', () => {
    const rf: Complex = [0.1, 0]
    const ground = sequenceFault(0, labImpedances(0.5), rf)
    expect(magnitude(ground.iSeq[0])).toBeCloseTo(1 / Math.hypot(0.3, 0.5), 12)
    expect(magnitude(ground.iPhase[0])).toBeCloseTo(5.145, 3)
    expect(angleDeg(ground.iPhase[0])).toBeCloseTo(-59.036, 3)
    close(ground.vPhase[0], mul(rf, ground.iPhase[0]))

    const line = sequenceFault(1, labImpedances(0.5), rf)
    close(sub(line.vPhase[1], line.vPhase[2]), mul(rf, line.iPhase[1]))
    close(add(line.iPhase[1], line.iPhase[2]), ZERO)
    expect(magnitude(line.iPhase[1])).toBeCloseTo(4.2008, 4)

    const double = sequenceFault(2, labImpedances(0.5), rf)
    close(double.vPhase[1], double.vPhase[2])
    close(double.vPhase[1], mul(rf, add(double.iPhase[1], double.iPhase[2])))
    close(double.iPhase[0], ZERO)

    const three = sequenceFault(3, labImpedances(0.5), [0.3, 0])
    expect(magnitude(three.iPhase[0])).toBeCloseTo(1 / Math.hypot(0.3, 0.2), 12)
    close(three.vPhase[0], mul([0.3, 0], three.iPhase[0]))
  })

  it('agrees with an independent phase-domain solve for random complex networks with Z1 ≠ Z2', () => {
    const random = seededRandom(1918)
    let worst = 0
    for (let n = 0; n < 200; n++) {
      const z: SequenceImpedances = {
        z0: [0.02 + random(), 0.05 + random()],
        z1: [0.02 + 0.2 * random(), 0.1 + 0.4 * random()],
        z2: [0.02 + 0.2 * random(), 0.1 + 0.4 * random()],
      }
      const zf: Complex = [0.3 * random(), 0.1 * random()]
      const e = polar(0.9 + 0.2 * random(), 40 * random() - 20)
      for (const kind of KINDS) {
        const viaSequences = sequenceFault(kind, z, zf, e)
        const viaPhases = phaseDomainFault(kind, z, zf, e)
        for (let k = 0; k < 3; k++) {
          worst = Math.max(
            worst,
            magnitude(sub(viaSequences.iPhase[k], viaPhases.iPhase[k])),
            magnitude(sub(viaSequences.vPhase[k], viaPhases.vPhase[k])),
          )
        }
      }
    }
    expect(worst).toBeLessThan(1e-11)
    // And on the Lab network itself, including a bolted fault.
    for (const kind of KINDS) for (const k of [0.25, 0.5, 1, 3, 6]) for (const r of [0, 0.1, 0.3]) {
      const a = sequenceFault(kind, labImpedances(k), [r, 0])
      const b = phaseDomainFault(kind, labImpedances(k), [r, 0])
      for (let p = 0; p < 3; p++) {
        expect(magnitude(sub(a.iPhase[p], b.iPhase[p]))).toBeLessThan(1e-11)
        expect(magnitude(sub(a.vPhase[p], b.vPhase[p]))).toBeLessThan(1e-11)
      }
    }
  })

  it('stays inside the amplitudes the scene is scaled for over the whole control range', () => {
    let current = 0
    let currentSet = 0
    let voltage = 0
    let voltageSet = 0
    for (let k = 0.25; k <= 6; k += 0.25) for (let r = 0; r <= 0.3001; r += 0.05) for (const kind of KINDS) {
      const s = sequenceFault(kind, labImpedances(k), [r, 0])
      current = Math.max(current, ...s.iPhase.map(magnitude))
      currentSet = Math.max(currentSet, ...s.iSeq.map(magnitude))
      voltage = Math.max(voltage, ...s.vPhase.map(magnitude))
      voltageSet = Math.max(voltageSet, ...s.vSeq.map(magnitude))
    }
    expect(current).toBeLessThan(7.3)
    expect(currentSet).toBeLessThanOrEqual(5 + 1e-12)
    expect(voltage).toBeLessThan(1.5)
    expect(voltageSet).toBeLessThan(0.93)
  })

  it('pins the effectively earthed corner R0 = X1, X0 = 3·X1 at 1.347 pu on the worse healthy phase', () => {
    const { vPhase } = sequenceFault(0, { z0: [0.2, 0.6], z1: [0, 0.2], z2: [0, 0.2] })
    expect(magnitude(vPhase[0])).toBeLessThan(1e-12)
    expect(magnitude(vPhase[1])).toBeCloseTo(1.1898, 4)
    expect(magnitude(vPhase[2])).toBeCloseTo(1.3473, 4)
    expect(magnitude(vPhase[2]) / SQRT3).toBeLessThan(0.8)
    // The essay quotes the worse phase as 78% of the line voltage.
    expect(magnitude(vPhase[2]) / SQRT3).toBeCloseTo(0.7779, 4)
  })

  it('reproduces the worked faults from a self/mutual phase matrix that never touches the transform', () => {
    // Zs = (Z0 + 2Z1)/3 on the diagonal and Zm = (Z0 − Z1)/3 off it, with X1 = X2 = 0.20 pu. The three
    // Thevenin equations and the terminal conditions are solved by elimination in phase coordinates.
    const selfMutual = (x0: number) => ({ xs: (x0 + 2 * X1) / 3, xm: (x0 - X1) / 3 })
    // Line-to-ground on phase a: Ib = Ic = 0, Va = 0, so E = jXs·Ia and Ia = E/(jXs) = 3E/j(X0 + 2X1).
    for (const k of [0.25, 0.5, 1, 3, 6]) {
      const { xs, xm } = selfMutual(k * X1)
      const fault = sequenceFault(0, labImpedances(k))
      close(fault.iPhase[0], [0, -1 / xs], 11)
      // Healthy phase b: Vb = a²E − jXm·Ia with Ia = −j/Xs, so Vb = a² − Xm/Xs.
      close(fault.vPhase[1], [-0.5 - xm / xs, -SQRT3 / 2], 11)
    }
    // Line-to-line b–c: Ib = −Ic = I, Vb = Vc. Subtracting the b and c equations, (a² − a)E = 2j(Xs − Xm)·I.
    const { xs, xm } = selfMutual(0.5 * X1)
    const iLine = div(sub(A2, A), [0, 2 * (xs - xm)])
    close(sequenceFault(1, labImpedances(0.5)).iPhase[1], iLine, 11)
    expect(magnitude(iLine)).toBeCloseTo(4.3301, 4)
    // Double line-to-ground: Ia = 0, Vb = Vc = 0. Adding the b and c equations gives the earth current
    // Ib + Ic = (a² + a)E/(j(Xs + Xm)) = −E/(j(Xs + Xm)), of magnitude 1/(Xs + Xm) = 7.50 pu.
    expect(3 * magnitude(sequenceFault(2, labImpedances(0.5)).iSeq[0])).toBeCloseTo(1 / (xs + xm), 11)
    expect(1 / (xs + xm)).toBeCloseTo(7.5, 12)
  })
})

describe('instantaneous values, the space vector and the rotating field', () => {
  it('takes instantaneous values as Re(X·e^{jθ})', () => {
    expect(instantaneous([0, -6], Math.PI / 2)).toBeCloseTo(6, 12)
    expect(instantaneous([0, -6], 0)).toBeCloseTo(0, 12)
    expect(instantaneous(polar(2, 30), (-30 * Math.PI) / 180)).toBeCloseTo(2, 12)
  })

  it('builds the same space vector from instantaneous values and from the sequence phasors', () => {
    const random = seededRandom(5)
    for (let n = 0; n < 200; n++) {
      const seq = [0, 1, 2].map(() => randomComplex(random, 3)) as Triple
      const theta = TAU * random()
      const instants = toPhase(seq).map(phasor => instantaneous(phasor, theta)) as [number, number, number]
      close(spaceVectorFromInstants(instants), spaceVector(seq, theta), 12)
    }
  })

  it('turns forward for a positive set, backward for a negative set and vanishes for a zero set', () => {
    const x = polar(2, -90)
    const step = 0.01
    const positive: Triple = [ZERO, x, ZERO]
    const negative: Triple = [ZERO, ZERO, x]
    const zero: Triple = [x, ZERO, ZERO]
    for (const theta of [0, 1, 2.5, 4]) {
      const forward = angleDeg(div(spaceVector(positive, theta + step), spaceVector(positive, theta)))
      const backward = angleDeg(div(spaceVector(negative, theta + step), spaceVector(negative, theta)))
      expect(forward).toBeCloseTo((step * 180) / Math.PI, 10)
      expect(backward).toBeCloseTo((-step * 180) / Math.PI, 10)
      expect(magnitude(spaceVector(positive, theta))).toBeCloseTo(2, 12)
      expect(magnitude(spaceVector(negative, theta))).toBeCloseTo(2, 12)
      expect(magnitude(spaceVector(zero, theta))).toBe(0)
    }
  })

  it('traces an ellipse with semi-axes |X1| + |X2| and ||X1| − |X2||, a line when they are equal', () => {
    const seq: Triple = [polar(0.2, 180), polar(0.6, 0), polar(0.4, 180)]
    let longest = 0
    let shortest = Infinity
    for (let n = 0; n < 3600; n++) {
      const radius = magnitude(spaceVector(seq, (TAU * n) / 3600))
      longest = Math.max(longest, radius)
      shortest = Math.min(shortest, radius)
    }
    expect(longest).toBeCloseTo(1.0, 6)
    expect(shortest).toBeCloseTo(0.2, 6)
    const state = symState({ ratio: 0.5, fault: 0, rf: 0, quantity: 1 }, 0)
    expect(state.ellipse.major).toBeCloseTo(1.0, 12)
    expect(state.ellipse.minor).toBeCloseTo(0.2, 12)
    // A line-to-ground fault current has I1 = I2, so its space vector only pulsates, along the phase-a axis.
    const fault = symState({ ratio: 0.5, fault: 0, rf: 0, quantity: 0 }, 0)
    expect(fault.ellipse.major).toBeCloseTo(4, 12)
    expect(fault.ellipse.minor).toBeCloseTo(0, 12)
    for (let n = 0; n < 24; n++) expect(spaceVector(fault.seq, (TAU * n) / 24)[1]).toBeCloseTo(0, 12)
  })

  it('makes the air-gap field (3/2)·Re(s·e^{−jφ}) and a 2f rotor-frame ripple for the negative set only', () => {
    const unit: Complex = [1, 0]
    const sets = {
      positive: balancedSets([ZERO, unit, ZERO]).positive,
      negative: balancedSets([ZERO, ZERO, unit]).negative,
      zero: balancedSets([unit, ZERO, ZERO]).zero,
    }
    const random = seededRandom(3)
    for (let n = 0; n < 50; n++) {
      const seq = [0, 1, 2].map(() => randomComplex(random, 2)) as Triple
      const theta = TAU * random()
      const phi = TAU * random()
      const s = spaceVector(seq, theta)
      expect(airgapMmf(toPhase(seq), theta, phi)).toBeCloseTo(1.5 * (s[0] * Math.cos(phi) + s[1] * Math.sin(phi)), 10)
    }
    const phiRotor = 0.3
    const rotor = (set: Triple, harmonic: number) => harmonicAmplitude(theta => rotorFrameMmf(set, theta, phiRotor), harmonic)
    const stator = (set: Triple, harmonic: number) => harmonicAmplitude(theta => airgapMmf(set, theta, phiRotor), harmonic)
    // Seen from the stator every set alternates at the supply frequency.
    expect(stator(sets.positive, 1)).toBeCloseTo(1.5, 10)
    expect(stator(sets.negative, 1)).toBeCloseTo(1.5, 10)
    expect(stator(sets.zero, 1)).toBeCloseTo(0, 10)
    // Seen from a synchronous rotor the positive field is stationary and the negative field passes twice per cycle.
    expect(rotor(sets.positive, 0)).toBeCloseTo(1.5 * Math.cos(phiRotor), 10)
    expect(rotor(sets.positive, 1)).toBeCloseTo(0, 10)
    expect(rotor(sets.positive, 2)).toBeCloseTo(0, 10)
    expect(rotor(sets.negative, 0)).toBeCloseTo(0, 10)
    expect(rotor(sets.negative, 1)).toBeCloseTo(0, 10)
    expect(rotor(sets.negative, 2)).toBeCloseTo(1.5, 10)
    expect(rotor(sets.negative, 3)).toBeCloseTo(0, 10)
    for (const harmonic of [0, 1, 2, 3]) expect(rotor(sets.zero, harmonic)).toBeCloseTo(0, 10)
  })

  it('puts 100 Hz currents in a 50 Hz synchronous rotor and (2 − s)·f in an induction rotor', () => {
    expect(rotorFrequency(50, 'negative')).toBe(100)
    expect(rotorFrequency(60, 'negative')).toBe(120)
    expect(rotorFrequency(50, 'positive')).toBe(0)
    expect(rotorFrequency(50, 'negative', 0.03)).toBeCloseTo(98.5, 12)
    expect(rotorFrequency(50, 'positive', 0.03)).toBeCloseTo(1.5, 12)
  })

  it('finds the (2 − s)·f and s·f rotor frequencies in the air-gap field itself, not only in the formula', () => {
    // A rotor at slip s sits at φ = φ_r + (1 − s)·θ. Over 100 supply cycles every frequency that is a
    // multiple of f/100 falls on a whole number of cycles, so a direct projection isolates it.
    const slip = 0.03
    const cycles = 100
    const samples = 100 * 360
    const unit: Complex = [1, 0]
    const positive = balancedSets([ZERO, unit, ZERO]).positive
    const negative = balancedSets([ZERO, ZERO, unit]).negative
    const amplitudeAt = (set: Triple, perSupplyCycle: number) => {
      let re = 0
      let im = 0
      for (let n = 0; n < samples; n++) {
        const theta = (TAU * cycles * n) / samples
        const value = airgapMmf(set, theta, 0.3 + (1 - slip) * theta)
        re += value * Math.cos(perSupplyCycle * theta)
        im -= value * Math.sin(perSupplyCycle * theta)
      }
      return Math.hypot(re, im) / (samples / 2)
    }
    expect(amplitudeAt(negative, 2 - slip)).toBeCloseTo(1.5, 9)
    expect(amplitudeAt(negative, 2)).toBeCloseTo(0, 9)
    expect(amplitudeAt(negative, slip)).toBeCloseTo(0, 9)
    expect(amplitudeAt(positive, slip)).toBeCloseTo(1.5, 9)
    expect(amplitudeAt(positive, 2 - slip)).toBeCloseTo(0, 9)
    expect(50 * (2 - slip)).toBeCloseTo(rotorFrequency(50, 'negative', slip), 12)
    expect(50 * slip).toBeCloseTo(rotorFrequency(50, 'positive', slip), 12)
  })
})

describe('voltage unbalance from three line voltage magnitudes', () => {
  it('closes the triangle with the measured magnitudes and no zero sequence', () => {
    const triangle = lineTriangle(410, 400, 390)
    expect(magnitude(triangle[0])).toBeCloseTo(410, 10)
    expect(magnitude(triangle[1])).toBeCloseTo(400, 10)
    expect(magnitude(triangle[2])).toBeCloseTo(390, 10)
    close(add(add(triangle[0], triangle[1]), triangle[2]), ZERO, 10)
    const [v0, v1, v2] = toSequence(triangle)
    expect(magnitude(v0)).toBeLessThan(1e-10)
    expect(magnitude(v1)).toBeCloseTo(399.917, 3)
    expect(magnitude(v2)).toBeCloseTo(11.55, 3)
    // A balanced triangle has Vbc lagging Vab by 120°.
    close(div(lineTriangle(400, 400, 400)[1], lineTriangle(400, 400, 400)[0]), A2, 12)
  })

  it('gives 2.89% for 410, 400 and 390 V by decomposition and by the closed form, against 2.50% by deviation', () => {
    expect(unbalanceFromTriangle(410, 400, 390)).toBeCloseTo(0.02888, 5)
    expect(unbalanceFromLineMagnitudes(410, 400, 390)).toBeCloseTo(unbalanceFromTriangle(410, 400, 390), 12)
    expect(maxDeviationUnbalance(410, 400, 390)).toBeCloseTo(0.025, 14)
    // Which voltmeter reading is which does not matter.
    expect(unbalanceFromLineMagnitudes(390, 410, 400)).toBeCloseTo(unbalanceFromLineMagnitudes(410, 400, 390), 14)
    expect(unbalanceFromTriangle(400, 390, 410)).toBeCloseTo(unbalanceFromTriangle(410, 400, 390), 12)
    expect(unbalanceFromLineMagnitudes(400, 400, 400)).toBeCloseTo(0, 7)
    expect(motorCurrentUnbalance(unbalanceFromTriangle(410, 400, 390), 6)).toBeCloseTo(0.1733, 4)
  })

  it('matches the closed form on 500 seeded random triangles', () => {
    const random = seededRandom(61000)
    for (let n = 0; n < 500; n++) {
      const u = [0, 1, 2].map(() => 350 + 100 * random())
      expect(unbalanceFromLineMagnitudes(u[0], u[1], u[2])).toBeCloseTo(unbalanceFromTriangle(u[0], u[1], u[2]), 10)
    }
  })

  it('has the same factor for the phase voltages behind the line voltages', () => {
    const [vab, , vca] = lineTriangle(410, 400, 390)
    // Phase-to-neutral voltages with no zero sequence: Van = (Vab − Vca)/3, then b and c by subtraction.
    const van = scale(sub(vab, vca), 1 / 3)
    const vbn = sub(van, vab)
    const vcn = add(van, vca)
    const [v0, v1, v2] = toSequence([van, vbn, vcn])
    expect(magnitude(v0)).toBeLessThan(1e-10)
    expect(magnitude(v2) / magnitude(v1)).toBeCloseTo(unbalanceFromTriangle(410, 400, 390), 12)
    expect(magnitude(v1)).toBeCloseTo(399.917 / SQRT3, 2)
  })
})

describe('Lab state and formatting', () => {
  it('reads the entry frame as (2, −1, −1) + (2, −1, −1) + (2, 2, 2) = (6, 0, 0)', () => {
    const state = symState({ ratio: 0.5, fault: 0, rf: 0, quantity: 0 }, 0.625)
    expect(state.thetaDeg).toBe(450)
    expect(state.theta).toBeCloseTo(0.625 * CYCLES * TAU, 14)
    const expected = { positive: [2, -1, -1], negative: [2, -1, -1], zero: [2, 2, 2], total: [6, 0, 0] }
    for (const key of ['positive', 'negative', 'zero', 'total'] as const) {
      state.instants[key].forEach((value, k) => expect(value).toBeCloseTo(expected[key][k], 12))
    }
    close(state.vector.positive, [2, 0])
    close(state.vector.negative, [2, 0])
    close(state.vector.total, [4, 0])
    expect(state.faultCurrent).toBeCloseTo(6, 12)
    expect(state.faultPhase).toBe(0)
    expect(state.earthCurrent).toBeCloseTo(6, 12)
    expect(state.threePhaseCurrent).toBeCloseTo(5, 12)
    expect(state.negativeFactor).toBeCloseTo(1, 12)
    expect(state.zeroFactor).toBeCloseTo(1, 12)
    expect(state.reconstructionError).toBeLessThan(1e-14)
  })

  it('reports the unbalance factors of the fault-point voltages and leaves them undefined when V1 vanishes', () => {
    const near = symState({ ratio: 0.5, fault: 0, rf: 0, quantity: 1 }, 0)
    expect(near.negativeFactor).toBeCloseTo(2 / 3, 12)
    expect(near.zeroFactor).toBeCloseTo(1 / 3, 12)
    const line = symState({ ratio: 3, fault: 0, rf: 0, quantity: 1 }, 0)
    expect(line.negativeFactor).toBeCloseTo(0.25, 12)
    expect(line.zeroFactor).toBeCloseTo(0.75, 12)
    expect(line.peakPhase).toBeCloseTo(healthyPhaseVoltage(3), 12)
    const bolted = symState({ ratio: 0.5, fault: 3, rf: 0, quantity: 1 }, 0)
    expect(Number.isNaN(bolted.negativeFactor)).toBe(true)
    expect(percentText(bolted.negativeFactor)).toBe('undefined')
    const double = symState({ ratio: 0.5, fault: 2, rf: 0, quantity: 0 }, 0)
    expect(double.faultCurrent).toBeCloseTo(5.7282, 4)
    expect(double.earthCurrent).toBeCloseTo(7.5, 12)
    expect(double.negativeFactor).toBeCloseTo(1 / 3, 12)
    expect(double.zeroFactor).toBeCloseTo(2 / 3, 12)
  })

  it('formats signs, zeros and angles the way the readouts print them', () => {
    // Exact decimal halves round up even though binary floating point holds them a hair low.
    expect(fixedText(1.875)).toBe('1.88')
    expect(fixedText(3 / (8 * 0.2))).toBe('1.88')
    expect(fixedText(0.625)).toBe('0.63')
    expect(fixedText(5.144957554275265)).toBe('5.14')
    expect(fixedText(450, 0)).toBe('450')
    expect(signedText(6)).toBe('+6.00')
    expect(signedText(-1)).toBe('−1.00')
    expect(signedText(-0.0004)).toBe('0.00')
    expect(signedText(1e-13)).toBe('0.00')
    expect(phasorText([0, -2])).toBe('2.00∠−90.0°')
    expect(phasorText([-0.4, 0], 3)).toBe('0.400∠180.0°')
    expect(phasorText([-0.4, -1e-17], 3)).toBe('0.400∠180.0°')
    expect(phasorText([0.6, -1e-17], 3)).toBe('0.600∠0.0°')
    // An angle a hair short of −180° rounds to the same direction as +180° and carries no sign.
    expect(phasorText(polar(0.4, -179.97), 3)).toBe('0.400∠180.0°')
    expect(phasorText(polar(0.4, -179.94), 3)).toBe('0.400∠−179.9°')
    expect(phasorText(polar(0.4, 179.97), 3)).toBe('0.400∠180.0°')
    expect(phasorText([1e-9, 1e-9])).toBe('0.00')
    expect(phasorText([0, 2.5], 2, ' at ')).toBe('2.50 at 90.0°')
    expect(percentText(2 / 3)).toBe('66.7%')
    expect(percentText(0.02888, 2)).toBe('2.89%')
  })
})
