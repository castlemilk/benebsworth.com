import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  RUN_STEPS, angularMomentum, coneBounds, ellipticK, eulerRates, exactSolution, flipIntervalAsymptote, flipIntervalTurns,
  growthPerTurn, growthRate, initialAttitude, initialMomentum, integrateRun, jacobi, linearTilt, polhode, rotate, sampleAt,
  separatrixDirections, study, symmetricStem, tHandleCentreOffset, tHandleMoments, twiceKineticEnergy, wobbleRate,
  type Moments, type SpinAxis,
} from './intermediate-axis'

const DEG = Math.PI / 180
const TAU = 2 * Math.PI
const HANDLE = tHandleMoments(1)
const SHAPES: Moments[] = [HANDLE, tHandleMoments(0.4), tHandleMoments(1.4), [1, 2, 3], [2, 3, 4], [1, 1.2, 2.1]]
const AXES: SpinAxis[] = [1, 2, 3]

/** Composite Simpson rule, used only as an independent check on the AGM routines. */
function simpson(f: (x: number) => number, a: number, b: number, panels: number) {
  const h = (b - a) / panels
  let sum = f(a) + f(b)
  for (let i = 1; i < panels; i++) sum += f(a + i * h) * (i % 2 ? 4 : 2)
  return sum * h / 3
}

describe('thin-rod T-handle', () => {
  it('has moments 3 : 8 : 11 when the stem equals half the crossbar', () => {
    expect([...HANDLE]).toEqual([3, 8, 11])
    expect(tHandleCentreOffset(1)).toBeCloseTo(1 / 6, 14)
  })

  it('matches a brute-force inertia tensor summed over point masses on the two rods', () => {
    for (const stem of [0.4, 0.75, 1, 1.25, 1.4]) {
      // Crossbar from x = −1 to 1 at y = 0; stem from y = 0 down to −stem. Unit linear density, a = 1.
      const count = 4000
      const masses: { m: number; x: number; y: number }[] = []
      for (let i = 0; i < count; i++) {
        masses.push({ m: 2 / count, x: -1 + 2 * (i + 0.5) / count, y: 0 })
        masses.push({ m: stem / count, x: 0, y: -stem * (i + 0.5) / count })
      }
      const total = masses.reduce((sum, p) => sum + p.m, 0)
      const cy = masses.reduce((sum, p) => sum + p.m * p.y, 0) / total
      const cx = masses.reduce((sum, p) => sum + p.m * p.x, 0) / total
      let ixx = 0, iyy = 0, ixy = 0
      for (const p of masses) {
        ixx += p.m * (p.y - cy) ** 2
        iyy += p.m * (p.x - cx) ** 2
        ixy -= p.m * (p.x - cx) * (p.y - cy)
      }
      const [i1, i2, i3] = tHandleMoments(stem)
      expect(cx).toBeCloseTo(0, 12)
      expect(-cy).toBeCloseTo(tHandleCentreOffset(stem), 9)
      expect(ixy).toBeCloseTo(0, 12)
      // The model's unit is ρa³/12, so multiply the brute-force values by 12.
      expect(12 * ixx).toBeCloseTo(i1, 5)
      expect(12 * iyy).toBeCloseTo(i2, 5)
      expect(12 * (ixx + iyy)).toBeCloseTo(i3, 5)
      expect(i3).toBe(i1 + i2)
    }
  })

  it('keeps the stem axis intermediate up to the symmetric stem length 1.4274', () => {
    const critical = symmetricStem()
    expect(critical).toBeCloseTo(1.4274, 4)
    expect(tHandleMoments(critical)[0]).toBeCloseTo(8, 9)
    for (const stem of [0.4, 1, 1.4]) {
      const [i1, i2, i3] = tHandleMoments(stem)
      expect(i1).toBeLessThan(i2)
      expect(i2).toBeLessThan(i3)
    }
    // The values the essay quotes for the nearly symmetric preset.
    expect(tHandleMoments(1.4).map(value => value.toFixed(2))).toEqual(['7.59', '8.00', '15.59'])
  })
})

describe('elliptic functions against published values and quadrature', () => {
  it('reproduces tabulated complete integrals', () => {
    // Abramowitz & Stegun, Table 17.1: K(m = 0) = π/2, K(m = 0.5) = 1.85407 46773, K(m = 0.81) = 2.28054 91384.
    expect(ellipticK(1)).toBeCloseTo(Math.PI / 2, 14)
    expect(ellipticK(0.5)).toBeCloseTo(1.8540746773, 10)
    expect(ellipticK(1 - 0.81)).toBeCloseTo(2.2805491384, 10)
    expect(ellipticK(0)).toBe(Infinity)
  })

  it('agrees with Simpson quadrature of the defining integral', () => {
    for (const m of [0.1, 0.5, 0.9, 0.99]) {
      const direct = simpson(theta => 1 / Math.sqrt(1 - m * Math.sin(theta) ** 2), 0, Math.PI / 2, 4000)
      expect(ellipticK(1 - m)).toBeCloseTo(direct, 9)
    }
  })

  it('approaches ln(4/k′) on the separatrix side', () => {
    for (const kPrime of [1e-2, 1e-4, 1e-6]) expect(ellipticK(kPrime * kPrime) / Math.log(4 / kPrime)).toBeCloseTo(1, 4)
  })

  it('inverts the incomplete integral: sn(u) = sin φ where u = F(φ | m)', () => {
    for (const m of [0.2, 0.7, 0.95, 0.9996]) for (const phi of [0.3, 1, 1.5]) {
      const u = simpson(theta => 1 / Math.sqrt(1 - m * Math.sin(theta) ** 2), 0, phi, 4000)
      const { sn, cn, dn } = jacobi(u, 1 - m)
      expect(sn).toBeCloseTo(Math.sin(phi), 8)
      expect(cn).toBeCloseTo(Math.cos(phi), 8)
      expect(dn).toBeCloseTo(Math.sqrt(1 - m * Math.sin(phi) ** 2), 8)
    }
  })

  it('has the special values of Abramowitz & Stegun 16.5 at u = K/2 and u = K', () => {
    for (const m1 of [0.9, 0.3, 0.01, 3.5e-4]) {
      const K = ellipticK(m1), kPrime = Math.sqrt(m1)
      const half = jacobi(K / 2, m1), full = jacobi(K, m1)
      expect(half.sn).toBeCloseTo(1 / Math.sqrt(1 + kPrime), 9)
      expect(half.cn).toBeCloseTo(Math.sqrt(kPrime / (1 + kPrime)), 9)
      expect(half.dn).toBeCloseTo(Math.sqrt(kPrime), 9)
      expect(full.sn).toBeCloseTo(1, 12)
      expect(full.cn).toBeCloseTo(0, 6)
      expect(full.dn).toBeCloseTo(kPrime, 9)
    }
  })

  it('reduces to circular and hyperbolic functions at the two ends of the modulus', () => {
    for (const u of [0.2, 1.1, 2.5]) {
      expect(jacobi(u, 1).sn).toBeCloseTo(Math.sin(u), 12)
      expect(jacobi(u, 1).dn).toBeCloseTo(1, 12)
      expect(jacobi(u, 1e-14).sn).toBeCloseTo(Math.tanh(u), 9)
      expect(jacobi(u, 1e-14).cn).toBeCloseTo(1 / Math.cosh(u), 9)
    }
  })
})

describe('Euler equations and their invariants', () => {
  it('has zero rate of change of energy and of |L|² at any state, algebraically', () => {
    for (const I of SHAPES) for (const w of [[0.3, -1.1, 0.7], [2, 0.01, -0.4], [-0.2, 0.9, 1.6]] as Vec3[]) {
      const rate = eulerRates(I, w)
      const scale = twiceKineticEnergy(I, w)
      expect((I[0] * w[0] * rate[0] + I[1] * w[1] * rate[1] + I[2] * w[2] * rate[2]) / scale).toBeCloseTo(0, 14)
      expect((I[0] ** 2 * w[0] * rate[0] + I[1] ** 2 * w[1] * rate[1] + I[2] ** 2 * w[2] * rate[2]) / scale).toBeCloseTo(0, 13)
    }
  })

  it('conserves energy, |L| and the lab-frame direction of L under RK4', () => {
    for (const I of SHAPES) for (const axis of AXES) for (const tilt of [0.01, 1, 10]) {
      const turns = 2 * flipIntervalTurns(I, tilt * DEG)
      const run = integrateRun(I, axis, tilt * DEG, turns, RUN_STEPS)
      expect(run.energyDrift).toBeLessThan(1e-8)
      expect(run.momentumDrift).toBeLessThan(1e-8)
      expect(run.labDrift).toBeLessThan(1e-7)
      for (const i of [0, 700, RUN_STEPS]) expect(Math.hypot(...run.attitude.slice(4 * i, 4 * i + 4))).toBeCloseTo(1, 14)
    }
  })

  it('starts with L along the lab +y axis and the spun axis tilted by ε from it', () => {
    for (const axis of AXES) for (const tilt of [0.01 * DEG, 1 * DEG, 0.4]) {
      const q = initialAttitude(axis, tilt)
      const lab = rotate(q, initialMomentum(axis, tilt))
      expect(lab[0]).toBeCloseTo(0, 14)
      expect(lab[1]).toBeCloseTo(1, 14)
      expect(lab[2]).toBeCloseTo(0, 14)
      const spun: Vec3 = [axis === 1 ? 1 : 0, axis === 2 ? 1 : 0, axis === 3 ? 1 : 0]
      expect(Math.acos(rotate(q, spun)[1])).toBeCloseTo(tilt, 10)
    }
  })

  it('keeps a right-handed orthonormal body triad throughout a flip', () => {
    const { run } = study(1, 1, 2)
    for (const i of [0, 600, 1200, 1800, 2400]) {
      const e = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).map(v => rotate(run.attitude, v, 4 * i))
      const cross: Vec3 = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]]
      for (let k = 0; k < 3; k++) expect(cross[k]).toBeCloseTo(e[2][k], 12)
    }
  })
})

describe('linear theory', () => {
  it('gives λ/Ω = √(5/11) = 0.674 and a 69.1-fold growth per turn for 3 : 8 : 11', () => {
    expect(growthRate(HANDLE)).toBeCloseTo(Math.sqrt(5 / 11), 14)
    expect(growthRate(HANDLE)).toBeCloseTo(0.6742, 4)
    expect(growthPerTurn(HANDLE)).toBeCloseTo(69.14, 2)
    expect(growthRate([1, 2, 3])).toBeCloseTo(1 / Math.sqrt(3), 14)
    expect(growthPerTurn(tHandleMoments(1.4))).toBeCloseTo(2.78, 2)
    expect(growthRate(tHandleMoments(1.4))).toBeCloseTo(0.163, 3)
  })

  it('matches the growth rate measured from the nonlinear RK4 run', () => {
    for (const I of SHAPES) {
      // Start one microradian off e2 and time the tilt between two levels still inside the linear regime.
      const tilt = 1e-6, turns = Math.log(1e-2 / tilt) / (TAU * growthRate(I)), steps = 6000
      const run = integrateRun(I, 2, tilt, turns, steps)
      const offAxis = (i: number) => Math.hypot(I[0] * run.omega[3 * i], I[2] * run.omega[3 * i + 2])
      let early = 0, late = 0
      for (let i = 0; i <= steps; i++) {
        if (!early && offAxis(i) > 1e-4) early = i
        if (!late && offAxis(i) > 2e-3) late = i
      }
      expect(late).toBeGreaterThan(early)
      const measured = Math.log(offAxis(late) / offAxis(early)) / ((late - early) * run.dt) * I[1]
      expect(measured / growthRate(I)).toBeCloseTo(1, 3)
    }
  })

  it('predicts the tilt history until the flip becomes nonlinear', () => {
    const state = study(1, 1, 2)
    for (const fraction of [0, 0.05, 0.1, 0.15]) {
      const now = sampleAt(state, fraction)
      expect(linearTilt(HANDLE, state.tilt, now.turns) / now.angle).toBeCloseTo(1, 2)
    }
    expect(linearTilt(HANDLE, DEG, 0)).toBeCloseTo(DEG, 14)
  })

  it('finds the two outer axes stable with the wobble frequencies of the linearised equations', () => {
    for (const I of SHAPES) for (const axis of [1, 3] as const) {
      const rate = wobbleRate(I, axis)
      expect(rate).toBeGreaterThan(0)
      // Period of the exact motion at a tiny tilt, in turns of the spun axis.
      const period = exactSolution(I, axis, 1e-4).period / (TAU * I[axis - 1])
      expect(period * rate).toBeCloseTo(1, 6)
    }
    expect(1 / wobbleRate(HANDLE, 1)).toBeCloseTo(1.483, 3)
  })

  it('makes any flat body wobble about its normal exactly once per turn in its own frame', () => {
    // For a lamina I3 = I1 + I2, so (I3 − I2)(I3 − I1)/(I1 I2) = 1: the body-frame version of the 2 : 1 wobbling plate.
    for (const stem of [0.4, 0.8, 1, 1.4]) expect(wobbleRate(tHandleMoments(stem), 3)).toBeCloseTo(1, 14)
    for (const stem of [0.4, 1, 1.4]) {
      const [i1, i2] = tHandleMoments(stem)
      expect(growthRate(tHandleMoments(stem))).toBeCloseTo(Math.sqrt((i2 - i1) / (i2 + i1)), 14)
    }
  })

  it('gives the 304.5-day Euler period of a rigid Earth from its dynamical ellipticity', () => {
    // Dynamical ellipticity H = (C − A)/C = 3.2737949e-3 (MHB2000 nutation model, as tabulated by the IERS Earth
    // Orientation Centre, hpiers.obspm.fr/eop-pc/models/constants.html). A rigid oblate Earth wobbles once per A/(C − A) turns.
    const H = 3273795e-9
    const earth: Moments = [1 - H, 1 - H, 1]
    expect(growthRate(earth)).toBe(0)
    expect(1 / wobbleRate(earth, 3)).toBeCloseTo(304.46, 1)
  })
})

describe('exact solution in Jacobi elliptic functions', () => {
  it('starts on the prescribed momentum for every axis', () => {
    for (const I of SHAPES) for (const axis of AXES) for (const tilt of [0.01 * DEG, DEG, 0.3]) {
      const w = exactSolution(I, axis, tilt).omega(0)
      const L = angularMomentum(I, w), L0 = initialMomentum(axis, tilt)
      for (let k = 0; k < 3; k++) expect(L[k]).toBeCloseTo(L0[k], 7)
    }
  })

  it('satisfies Euler’s equations to finite-difference accuracy', () => {
    for (const I of SHAPES) for (const axis of AXES) {
      const exact = exactSolution(I, axis, 5 * DEG)
      const h = 1e-5 * exact.period
      for (const fraction of [0.07, 0.31, 0.5, 0.83]) {
        const t = fraction * exact.period
        const before = exact.omega(t - h), after = exact.omega(t + h), rate = eulerRates(I, exact.omega(t))
        const scale = Math.hypot(...exact.omega(t)) ** 2
        for (let k = 0; k < 3; k++) expect(((after[k] - before[k]) / (2 * h) - rate[k]) / scale).toBeCloseTo(0, 6)
      }
    }
  })

  it('agrees with the RK4 run, an independent algorithm, across a full cycle', () => {
    for (const I of SHAPES) for (const axis of AXES) for (const tilt of [0.1, 1, 10]) {
      const exact = exactSolution(I, axis, tilt * DEG)
      const run = integrateRun(I, axis, tilt * DEG, 2 * flipIntervalTurns(I, tilt * DEG), RUN_STEPS)
      for (let i = 0; i <= RUN_STEPS; i += 75) {
        const w = exact.omega(i * run.dt)
        for (let k = 0; k < 3; k++) expect((w[k] - run.omega[3 * i + k]) * I[axis - 1]).toBeCloseTo(0, 6)
      }
    }
  })

  it('has the period of Landau & Lifshitz section 37', () => {
    // T = 4K √(I1 I2 I3 / ((I3 − I2)(M² − 2E·I1))) with k² = (I2 − I1)(2E·I3 − M²) / ((I3 − I2)(M² − 2E·I1)), for M² > 2E·I2.
    for (const I of SHAPES) for (const tilt of [0.5, 3, 20]) {
      const [i1, i2, i3] = I
      const L = initialMomentum(2, tilt * DEG)
      const twoE = L[1] ** 2 / i2 + L[2] ** 2 / i3
      const k2 = (i2 - i1) * (twoE * i3 - 1) / ((i3 - i2) * (1 - twoE * i1))
      const period = 4 * ellipticK(1 - k2) * Math.sqrt(i1 * i2 * i3 / ((i3 - i2) * (1 - twoE * i1)))
      const exact = exactSolution(I, 2, tilt * DEG)
      expect(1 - exact.m1).toBeCloseTo(k2, 12)
      expect(exact.period / period).toBeCloseTo(1, 9)
    }
  })
})

describe('flip period', () => {
  it('is 2.53 turns for the 3 : 8 : 11 handle released 1° off its middle axis', () => {
    const exact = exactSolution(HANDLE, 2, DEG)
    expect(exact.K).toBeCloseTo(5.3592, 4)
    expect(exact.m1).toBeCloseTo(3.544e-4, 7)
    expect(flipIntervalTurns(HANDLE, DEG)).toBeCloseTo(2.5302, 4)
    expect(flipIntervalTurns(HANDLE, 0.1 * DEG)).toBeCloseTo(3.6171, 4)
    expect(flipIntervalTurns(HANDLE, 0.01 * DEG)).toBeCloseTo(4.7043, 4)
    expect(flipIntervalTurns(HANDLE, 10 * DEG)).toBeCloseTo(1.4516, 4)
    expect(flipIntervalTurns(tHandleMoments(1.4), DEG)).toBeCloseTo(8.373, 3)
  })

  it('matches the zero crossings of ω2 found in the RK4 run', () => {
    for (const I of SHAPES) for (const tilt of [0.1, 1, 10]) {
      const expected = flipIntervalTurns(I, tilt * DEG)
      const steps = 8000, run = integrateRun(I, 2, tilt * DEG, 2.2 * expected, steps)
      const crossings: number[] = []
      for (let i = 0; i < steps; i++) {
        const a = run.omega[3 * i + 1], b = run.omega[3 * (i + 1) + 1]
        if (a * b < 0) crossings.push((i + a / (a - b)) * run.turns / steps)
      }
      expect(crossings.length).toBe(2)
      expect(crossings[0] / (expected / 2)).toBeCloseTo(1, 5)
      expect((crossings[1] - crossings[0]) / expected).toBeCloseTo(1, 5)
    }
  })

  it('diverges as the logarithm of 1/tilt: 1.087 more turns per tenfold reduction', () => {
    const perDecade = Math.log(10) / (Math.PI * growthRate(HANDLE))
    expect(perDecade).toBeCloseTo(1.0871, 4)
    expect(flipIntervalTurns(HANDLE, 0.01 * DEG) - flipIntervalTurns(HANDLE, 0.1 * DEG)).toBeCloseTo(perDecade, 4)
    expect(flipIntervalTurns(HANDLE, 0.1 * DEG) - flipIntervalTurns(HANDLE, DEG)).toBeCloseTo(perDecade, 3)
    for (const tilt of [1e-6, 1e-4, 1e-2]) expect(flipIntervalAsymptote(HANDLE, tilt) / flipIntervalTurns(HANDLE, tilt)).toBeCloseTo(1, 4)
    // The asymptote is still within 1% at 10°.
    expect(Math.abs(flipIntervalAsymptote(HANDLE, 10 * DEG) / flipIntervalTurns(HANDLE, 10 * DEG) - 1)).toBeLessThan(0.01)
  })

  it('reaches ω1 = −Ω and L 22.0° from e3 at mid-flip for the flat handle', () => {
    const state = study(1, 1, 2)
    const mid = sampleAt(state, 0.25)
    expect(mid.turns).toBeCloseTo(1.2651, 4)
    expect(mid.omega[1] * 8).toBeCloseTo(0, 8)
    expect(mid.omega[0] * 8).toBeCloseTo(-1, 3)
    expect(mid.angle / DEG).toBeCloseTo(90, 6)
    expect(Math.atan2(-mid.momentum[0], mid.momentum[2]) / DEG).toBeCloseTo(22.0, 1)
    expect(sampleAt(state, 0.5).angle / DEG).toBeCloseTo(179, 6)
    expect(sampleAt(state, 1).angle / DEG).toBeCloseTo(1, 6)
  })

  it('still spins about the normal at mid-flip: ω3 peaks at 0.674 Ω, so ω is 34.0° off the crossbar', () => {
    // Review fix: ω1 = −Ω alone does not make the rotation "about the crossbar". On the separatrix of a flat body
    // ω3/Ω = √((I2 − I1)/I3) = λ/Ω, which is not small.
    const state = study(1, 1, 2)
    const mid = sampleAt(state, 0.25)
    expect(mid.omega[2] * 8).toBeCloseTo(0.674, 3)
    expect(mid.omega[2] * 8).toBeCloseTo(growthRate(HANDLE), 4)
    for (const fraction of [0.2, 0.24, 0.26, 0.3]) expect(sampleAt(state, fraction).omega[2]).toBeLessThan(mid.omega[2])
    expect(Math.atan2(mid.omega[2], -mid.omega[0]) / DEG).toBeCloseTo(34.0, 1)
    // The separatrix is planar in L (great circles) but not circular in ω: the two semi-axes of its ω-image differ.
    const [d] = separatrixDirections(HANDLE)
    expect(Math.hypot(d[0] / HANDLE[0], d[2] / HANDLE[2])).not.toBeCloseTo(1 / HANDLE[1], 3)
  })
})

describe('worked numbers quoted in the essay', () => {
  it('evaluates the small-tilt flip interval for 1° in digits', () => {
    const factor = Math.sqrt(HANDLE[1] * (HANDLE[2] - HANDLE[0]) / (HANDLE[2] * (HANDLE[1] - HANDLE[0])))
    expect(factor).toBeCloseTo(1.079, 3)
    expect(DEG).toBeCloseTo(0.01745, 5)
    expect(factor * DEG).toBeCloseTo(0.0188, 4)
    expect(Math.sqrt(exactSolution(HANDLE, 2, DEG).m1)).toBeCloseTo(0.0188, 4)
    expect(Math.log(4 / (factor * DEG))).toBeCloseTo(5.359, 3)
    expect(exactSolution(HANDLE, 2, DEG).K).toBeCloseTo(5.359, 3)
    expect(5.359 / (Math.PI * 0.674)).toBeCloseTo(2.53, 2)
    expect(flipIntervalAsymptote(HANDLE, DEG)).toBeCloseTo(2.53, 3)
    expect(Math.exp(TAU * 0.674)).toBeCloseTo(69.1, 0)
    expect(flipIntervalTurns(HANDLE, 0.01 * DEG) / flipIntervalTurns(HANDLE, 10 * DEG)).toBeCloseTo(3.24, 2)
  })

  it('takes 1.23 turns for a 0.01° release to reach 1°', () => {
    const state = study(1, 0.01, 2)
    let turns = 0
    for (let i = 0; i <= RUN_STEPS && !turns; i++) if (sampleAt(state, i / RUN_STEPS).angle >= DEG) turns = sampleAt(state, i / RUN_STEPS).turns
    expect(turns).toBeCloseTo(1.23, 2)
    // Linear theory agrees to the width of one timeline sample.
    expect(linearTilt(HANDLE, 0.01 * DEG, turns) / DEG).toBeCloseTo(1, 1)
  })

  it('keeps linear theory within 3% of the full solution up to a 30° tilt', () => {
    const state = study(1, 1, 2)
    for (let i = 0; i <= RUN_STEPS / 4; i++) {
      const now = sampleAt(state, i / RUN_STEPS)
      if (now.angle > 30 * DEG) break
      expect(Math.abs(linearTilt(HANDLE, DEG, now.turns) / now.angle - 1)).toBeLessThan(0.03)
    }
  })

  it('pulses ω1 with alternating sign and ω3 with the same sign on successive flips', () => {
    const state = study(1, 1, 2)
    const first = sampleAt(state, 0.25), second = sampleAt(state, 0.75)
    expect(first.omega[0] * 8).toBeCloseTo(-1, 3)
    expect(second.omega[0] * 8).toBeCloseTo(1, 3)
    expect(first.omega[2] * 8).toBeCloseTo(0.674, 3)
    expect(second.omega[2] * 8).toBeCloseTo(0.674, 3)
    expect(sampleAt(state, 0.5).omega[1] * 8).toBeCloseTo(-1, 3)
  })
})

describe('polhodes and the separatrix', () => {
  it('builds each polhode on both invariant surfaces with no time integration', () => {
    for (const I of SHAPES) for (const axis of AXES) for (const tilt of [1, 20, 60]) {
      const L0 = initialMomentum(axis, tilt * DEG)
      const energy = L0[0] ** 2 / I[0] + L0[1] ** 2 / I[1] + L0[2] ** 2 / I[2]
      for (const L of polhode(I, L0, 48)) {
        expect(Math.hypot(...L)).toBeCloseTo(1, 12)
        expect((L[0] ** 2 / I[0] + L[1] ** 2 / I[1] + L[2] ** 2 / I[2]) / energy).toBeCloseTo(1, 9)
      }
    }
  })

  it('contains every RK4 sample of the body-frame momentum', () => {
    for (const axis of AXES) for (const tilt of [1, 10]) {
      const state = study(1, tilt, axis)
      const curve = polhode(HANDLE, initialMomentum(axis, tilt * DEG), 4000)
      for (let i = 0; i <= RUN_STEPS; i += 120) {
        const L = angularMomentum(HANDLE, [state.run.omega[3 * i], state.run.omega[3 * i + 1], state.run.omega[3 * i + 2]])
        const nearest = Math.min(...curve.map(p => Math.hypot(p[0] - L[0], p[1] - L[1], p[2] - L[2])))
        expect(nearest).toBeLessThan(2e-3)
      }
    }
  })

  it('puts the separatrix on two great circles through ±e2, at the energy of pure e2 spin', () => {
    for (const I of SHAPES) for (const d of separatrixDirections(I)) {
      expect(Math.hypot(...d)).toBeCloseTo(1, 14)
      expect(d[1]).toBe(0)
      for (const angle of [0, 0.4, 1.3, 2.9, 4.4]) {
        const L: Vec3 = [Math.sin(angle) * d[0], Math.cos(angle), Math.sin(angle) * d[2]]
        expect((L[0] ** 2 / I[0] + L[1] ** 2 / I[1] + L[2] ** 2 / I[2]) * I[1]).toBeCloseTo(1, 13)
      }
    }
    // For 3 : 8 : 11 the two planes sit asin(3/8) = 22.02° either side of e3.
    expect(Math.asin(separatrixDirections(HANDLE)[0][0]) / DEG).toBeCloseTo(22.02, 2)
  })

  it('bounds the wobble cone of the two stable axes', () => {
    expect(coneBounds(HANDLE, 1, DEG).map(v => v / DEG)[0]).toBeCloseTo(0.927, 3)
    expect(coneBounds(HANDLE, 3, DEG).map(v => v / DEG)[0]).toBeCloseTo(0.375, 3)
    for (const I of SHAPES) for (const axis of [1, 3] as const) for (const tilt of [0.1, 1, 10]) {
      const [low, high] = coneBounds(I, axis, tilt * DEG)
      const turns = 3 / wobbleRate(I, axis), steps = 6000
      const run = integrateRun(I, axis, tilt * DEG, turns, steps)
      let min = Infinity, max = 0
      for (let i = 0; i <= steps; i++) {
        const L = angularMomentum(I, [run.omega[3 * i], run.omega[3 * i + 1], run.omega[3 * i + 2]])
        const along = L[axis - 1]
        const angle = Math.atan2(Math.sqrt(Math.max(0, L[0] ** 2 + L[1] ** 2 + L[2] ** 2 - along ** 2)), along)
        min = Math.min(min, angle)
        max = Math.max(max, angle)
      }
      expect(max / high).toBeCloseTo(1, 6)
      // The narrow end of the cone is a sharp minimum, sampled at discrete steps.
      expect(min / low).toBeCloseTo(1, 3)
      expect(high).toBeCloseTo(tilt * DEG, 14)
    }
    expect(coneBounds(HANDLE, 2, DEG)).toEqual([DEG, Math.PI - DEG])
  })
})

describe('limiting cases', () => {
  it('has no growth and no motion at all in the body frame when I2 = I3', () => {
    const rod: Moments = [1, 3, 3]
    expect(growthRate(rod)).toBe(0)
    const run = integrateRun(rod, 2, 5 * DEG, 20, 2000)
    const start = [...run.omega.slice(0, 3)]
    for (let i = 0; i <= 2000; i += 250) for (let k = 0; k < 3; k++) expect(run.omega[3 * i + k]).toBeCloseTo(start[k], 13)
    expect(exactSolution(rod, 2, 5 * DEG).period).toBe(Infinity)
  })

  it('swaps exponential growth for a slow precession ∝ tilt when I1 = I2', () => {
    const disc: Moments = [2, 2, 3]
    expect(growthRate(disc)).toBe(0)
    for (const tilt of [1, 2, 4]) {
      const exact = exactSolution(disc, 2, tilt * DEG)
      // k = 0: sn and cn are sine and cosine, and the rate is the free-precession rate L3 (I3 − I1) / (I1 I3).
      expect(exact.m1).toBeCloseTo(1, 12)
      expect(exact.K).toBeCloseTo(Math.PI / 2, 10)
      expect(exact.rate).toBeCloseTo(Math.sin(tilt * DEG) * (3 - 2) / (2 * 3), 12)
      const w = exact.omega(0.3 * exact.period)
      expect(w[1]).toBeCloseTo(Math.cos(tilt * DEG) / 2 * Math.cos(0.6 * Math.PI), 10)
      expect(w[2]).toBeCloseTo(Math.sin(tilt * DEG) / 3, 12)
    }
    // Halving the tilt doubles the turnover time, instead of adding a fixed ln 2 / (π λ/Ω).
    expect(flipIntervalTurns(disc, 1 * DEG) / flipIntervalTurns(disc, 2 * DEG)).toBeCloseTo(2, 3)
  })

  it('slows the flips of the T-handle as its stem approaches the symmetric length', () => {
    const waits = [1, 1.2, 1.4, 1.42].map(stem => flipIntervalTurns(tHandleMoments(stem), DEG))
    for (let i = 1; i < waits.length; i++) expect(waits[i]).toBeGreaterThan(waits[i - 1])
    expect(growthRate(tHandleMoments(symmetricStem()))).toBeLessThan(1e-6)
  })
})

describe('memoised study', () => {
  it('returns the same object for the same controls and spans one full flip cycle', () => {
    const state = study(1, 1, 2)
    expect(study(1, 1, 2)).toBe(state)
    expect(state.run.turns).toBeCloseTo(2 * state.flipTurns, 14)
    expect(state.run.steps).toBe(RUN_STEPS)
    expect(study(1, 1, 1).run.turns).toBeCloseTo(state.run.turns, 14)
    expect(sampleAt(state, -1).turns).toBe(0)
    expect(sampleAt(state, 2).turns).toBeCloseTo(state.run.turns, 12)
  })
})
