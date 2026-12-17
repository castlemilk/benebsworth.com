import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  DEG, FAMILIES, FINITE_CELLS, LATTICES, START_FRACTION, basisFor, braggAngles, dSpacingRatio,
  diffractionState, finiteLatticeSum, laueLatticeFactor, powderPattern, selectionRuleAllowed,
  specularScattering, structureFactor, timelineOrder, type LatticeKind,
} from './bragg-laue-diffraction'

const TAU = 2 * Math.PI
const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2])
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

describe('cubic interplanar spacing and Bragg law', () => {
  it('computes exact d_hkl/a and 2*theta for the worked reflections at lambda/a = 0.50 and 1.20', () => {
    // At lambda/a = 0.50:
    const r100 = braggAngles(0.5, 1, 0, 0)
    expect(r100.dRatio).toBeCloseTo(1, 12)
    expect(r100.accessible).toBe(true)
    expect(r100.thetaDeg).toBeCloseTo(14.477512, 5)
    expect(r100.twoThetaDeg).toBeCloseTo(28.955024, 5)

    const r110 = braggAngles(0.5, 1, 1, 0)
    expect(r110.dRatio).toBeCloseTo(Math.SQRT1_2, 12)
    expect(r110.twoThetaDeg).toBeCloseTo(41.409622, 5)

    const r111 = braggAngles(0.5, 1, 1, 1)
    expect(r111.dRatio).toBeCloseTo(1 / Math.sqrt(3), 12)
    expect(r111.thetaDeg).toBeCloseTo(25.658906, 5)
    expect(r111.twoThetaDeg).toBeCloseTo(51.317813, 5)

    // (200) at lambda/a = 0.50: sin(theta) = 0.5 exactly -> 2*theta = 60.00 deg!
    const r200 = braggAngles(0.5, 2, 0, 0)
    expect(r200.dRatio).toBeCloseTo(0.5, 12)
    expect(r200.thetaDeg).toBeCloseTo(30, 12)
    expect(r200.twoThetaDeg).toBeCloseTo(60, 12)

    // At lambda/a = 1.20: (100) and (110) shift sharply upward; (111) and (200) are cut off.
    const long100 = braggAngles(1.2, 1, 0, 0)
    expect(long100.accessible).toBe(true)
    expect(long100.twoThetaDeg).toBeCloseTo(73.739795, 5)

    const long110 = braggAngles(1.2, 1, 1, 0)
    expect(long110.accessible).toBe(true)
    expect(long110.twoThetaDeg).toBeCloseTo(116.103881, 5)

    const long111 = braggAngles(1.2, 1, 1, 1)
    expect(long111.accessible).toBe(false)
    expect(long111.sinTheta).toBeCloseTo(0.6 * Math.sqrt(3), 12)
    expect(long111.maxOrder).toBeCloseTo(2 / (1.2 * Math.sqrt(3)), 12)
    expect(long111.theta).toBeNull()
    expect(long111.twoThetaDeg).toBeNull()

    const long200 = braggAngles(1.2, 2, 0, 0)
    expect(long200.accessible).toBe(false)
    expect(long200.sinTheta).toBeCloseTo(1.2, 12)

    // Laboratory anchor: copper (FCC, a = 3.6149 A) in Cu K-alpha-1 (lambda = 1.5406 A).
    const cu111 = braggAngles(1.5406 / 3.6149, 1, 1, 1)
    expect(cu111.twoThetaDeg).toBeCloseTo(43.318, 3)
  })

  it('satisfies the exact Bragg derivative d(2*theta)/d(lambda/a) against central finite differences', () => {
    const h = 1e-6
    for (const fam of FAMILIES) {
      const [mi, mj, mk] = fam.hkl
      const lam = 0.45
      const plus = braggAngles(lam + h, mi, mj, mk).twoTheta!
      const minus = braggAngles(lam - h, mi, mj, mk).twoTheta!
      const numeric = (plus - minus) / (2 * h)
      const d = dSpacingRatio(mi, mj, mk)
      const sinT = lam / (2 * d)
      const analytic = 1 / (d * Math.sqrt(1 - sinT * sinT))
      expect(numeric).toBeCloseTo(analytic, 8)
    }
  })

  it('switches sharply across the backscattering Bragg limit lambda = 2 d_hkl', () => {
    const limit111 = 2 / Math.sqrt(3)
    const justBelow = braggAngles(limit111 - 1e-6, 1, 1, 1)
    const justAbove = braggAngles(limit111 + 1e-6, 1, 1, 1)
    expect(justBelow.accessible).toBe(true)
    expect(justBelow.twoThetaDeg!).toBeGreaterThan(179.5)
    expect(justAbove.accessible).toBe(false)
  })
})

describe('geometric structure factor and selection rules', () => {
  it('matches the analytical SC, BCC and FCC selection rules over all integer triples in [-4, 4]^3', () => {
    const kinds: LatticeKind[] = ['SC', 'BCC', 'FCC']
    for (const kind of kinds) {
      const expectedMax = basisFor(kind).length
      for (let h = -4; h <= 4; h++) {
        for (let k = -4; k <= 4; k++) {
          for (let l = -4; l <= 4; l++) {
            const sf = structureFactor(kind, h, k, l, 1)
            const allowed = selectionRuleAllowed(kind, h, k, l)
            expect(Math.abs(sf.im)).toBeLessThan(1e-12)
            if (allowed) {
              expect(sf.re).toBeCloseTo(expectedMax, 12)
              expect(sf.magnitude).toBeCloseTo(expectedMax, 12)
              expect(sf.intensity).toBeCloseTo(expectedMax * expectedMax, 12)
            } else {
              expect(sf.re).toBeCloseTo(0, 12)
              expect(sf.magnitude).toBeCloseTo(0, 12)
              expect(sf.intensity).toBeCloseTo(0, 12)
            }
          }
        }
      }
    }
  })

  it('obeys discrete Parseval conservation over the reciprocal unit cube {0,1}^3', () => {
    // sum_{h,k,l in {0,1}^3} |S(h,k,l)|^2 = 8 * N_basis for any basis on the half-integer grid.
    for (const lat of LATTICES) {
      let sum = 0
      for (let h = 0; h <= 1; h++) {
        for (let k = 0; k <= 1; k++) {
          for (let l = 0; l <= 1; l++) {
            sum += structureFactor(lat.kind, h, k, l, 1).intensity
          }
        }
      }
      expect(sum).toBeCloseTo(8 * lat.basis.length, 10)
    }
  })

  it('produces exact basis phases for FCC (100) cancellation vs FCC (111) and (200) reinforcement', () => {
    const fcc100 = structureFactor('FCC', 1, 0, 0, 1)
    expect(fcc100.phasors.map(p => Math.round(p.re))).toEqual([1, 1, -1, -1])
    expect(fcc100.magnitude).toBe(0)

    const fcc110 = structureFactor('FCC', 1, 1, 0, 1)
    expect(fcc110.phasors.map(p => Math.round(p.re))).toEqual([1, -1, -1, 1])
    expect(fcc110.magnitude).toBe(0)

    const fcc111 = structureFactor('FCC', 1, 1, 1, 1)
    expect(fcc111.phasors.map(p => Math.round(p.re))).toEqual([1, 1, 1, 1])
    expect(fcc111.magnitude).toBe(4)

    const fcc200 = structureFactor('FCC', 2, 0, 0, 1)
    expect(fcc200.phasors.map(p => Math.round(p.re))).toEqual([1, 1, 1, 1])
    expect(fcc200.magnitude).toBe(4)

    const bcc100 = structureFactor('BCC', 1, 0, 0, 1)
    expect(bcc100.phasors.map(p => Math.round(p.re))).toEqual([1, -1])
    expect(bcc100.magnitude).toBe(0)

    const bcc110 = structureFactor('BCC', 1, 1, 0, 1)
    expect(bcc110.phasors.map(p => Math.round(p.re))).toEqual([1, 1])
    expect(bcc110.magnitude).toBe(2)
  })
})

describe('Laue-Bragg equivalence and explicit 3x3x3 finite-lattice summation', () => {
  it('constructs elastic specular wavevectors satisfying Delta k = G_hkl at the Bragg angle', () => {
    for (const lam of [0.35, 0.5, 0.8]) {
      for (const fam of FAMILIES) {
        const [h, k, l] = fam.hkl
        const b = braggAngles(lam, h, k, l)
        if (!b.accessible || b.theta === null) continue
        const { ki, kf, deltaK } = specularScattering(lam, h, k, l, b.theta)
        const k0 = TAU / lam
        expect(norm(ki)).toBeCloseTo(k0, 11)
        expect(norm(kf)).toBeCloseTo(k0, 11)
        // Scattering angle between k_i and k_f equals 2*theta.
        const cos2T = (ki[0] * kf[0] + ki[1] * kf[1] + ki[2] * kf[2]) / (k0 * k0)
        expect(Math.acos(Math.min(1, Math.max(-1, cos2T)))).toBeCloseTo(b.twoTheta!, 11)
        // Exact Laue condition: Delta k = 2*pi * (h, k, l).
        const G: Vec3 = [TAU * h, TAU * k, TAU * l]
        expect(norm(sub(deltaK, G))).toBeLessThan(1e-11)
      }
    }
  })

  it('agrees with direct 3x3x3 brute-force phase summation (27/54/108 atoms) at every Bragg reflection', () => {
    const n3 = FINITE_CELLS ** 3
    expect(n3).toBe(27)
    for (const lat of LATTICES) {
      for (const fam of FAMILIES) {
        const [h, k, l] = fam.hkl
        const G: Vec3 = [TAU * h, TAU * k, TAU * l]
        const direct = finiteLatticeSum(lat.kind, G, FINITE_CELLS)
        const sf = structureFactor(lat.kind, h, k, l, 1)
        expect(direct.atomCount).toBe(n3 * lat.basis.length)
        expect(direct.re).toBeCloseTo(n3 * sf.re, 10)
        expect(direct.im).toBeCloseTo(n3 * sf.im, 10)
        expect(direct.magnitude).toBeCloseTo(n3 * sf.magnitude, 10)
      }
    }
    // Explicit worked amplitudes quoted in the essay:
    expect(finiteLatticeSum('FCC', [TAU, TAU, TAU], 3).magnitude).toBeCloseTo(108, 10)
    expect(finiteLatticeSum('FCC', [TAU, 0, 0], 3).magnitude).toBeCloseTo(0, 10)
    expect(finiteLatticeSum('BCC', [TAU, TAU, 0], 3).magnitude).toBeCloseTo(54, 10)
    expect(finiteLatticeSum('BCC', [TAU, 0, 0], 3).magnitude).toBeCloseTo(0, 10)
    expect(finiteLatticeSum('SC', [TAU, 0, 0], 3).magnitude).toBeCloseTo(27, 10)
  })

  it('satisfies the exact convolution factorisation A(Delta k) = L_N(Delta k) * S(Delta k) off Bragg', () => {
    for (const lat of LATTICES) {
      for (const fam of FAMILIES) {
        const [h, k, l] = fam.hkl
        for (const q of [0.5, 2 / 3, 0.78, 1.0, 1.23, 1.5]) {
          const dk: Vec3 = [TAU * q * h, TAU * q * k, TAU * q * l]
          const direct = finiteLatticeSum(lat.kind, dk, FINITE_CELLS)
          const L = laueLatticeFactor(dk, FINITE_CELLS)
          const S = structureFactor(lat.kind, h, k, l, q)
          const prodRe = L.re * S.re - L.im * S.im
          const prodIm = L.re * S.im + L.im * S.re
          expect(direct.re).toBeCloseTo(prodRe, 10)
          expect(direct.im).toBeCloseTo(prodIm, 10)
          expect(direct.magnitude).toBeCloseTo(L.magnitude * S.magnitude, 10)
        }
      }
    }
    // First 3-cell Laue fringe zero at q = 2/3 for SC (100): 1 + exp(4pi i/3) + exp(8pi i/3) = 0.
    expect(finiteLatticeSum('SC', [TAU * (2 / 3), 0, 0], 3).magnitude).toBeCloseTo(0, 11)
    // Half-wave off-Bragg for FCC (111) at q = 0.5: |L_3| = 1, |S| = |1 - 3| = 2 -> |A| = 2 vs 108 at Bragg.
    expect(finiteLatticeSum('FCC', [Math.PI, Math.PI, Math.PI], 3).magnitude).toBeCloseTo(2, 10)
  })
})

describe('powder diffraction stick pattern and systematic absences', () => {
  it('enumerates exact multiplicities, Legendre gaps and selection rules at lambda/a = 0.50', () => {
    const sc = powderPattern('SC', 0.5)
    const bcc = powderPattern('BCC', 0.5)
    const fcc = powderPattern('FCC', 0.5)

    // n^2 <= 16 omits 7 and 15 (Legendre's three-square theorem), leaving 14 cubic shells.
    expect(sc.lines.map(line => line.n2)).toEqual([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16])
    expect(sc.lines.map(line => line.multiplicity)).toEqual([6, 12, 8, 6, 24, 24, 12, 30, 24, 24, 8, 24, 48, 6])
    expect(sc.allowedCount).toBe(14)
    expect(sc.absentCount).toBe(0)

    // BCC keeps every even n^2 (8 allowed, 6 absent).
    expect(bcc.lines.filter(line => line.allowed).map(line => line.n2)).toEqual([2, 4, 6, 8, 10, 12, 14, 16])
    expect(bcc.allowedCount).toBe(8)
    expect(bcc.absentCount).toBe(6)

    // FCC keeps {3, 4, 8, 11, 12, 16} (6 allowed, 8 absent), with exact weights |S|^2 * m.
    const fccAllowed = fcc.lines.filter(line => line.allowed)
    expect(fccAllowed.map(line => line.n2)).toEqual([3, 4, 8, 11, 12, 16])
    expect(fccAllowed.map(line => line.weight)).toEqual([128, 96, 192, 384, 128, 96])
    expect(fcc.allowedCount).toBe(6)
    expect(fcc.absentCount).toBe(8)

    // Exact special angles at lambda/a = 0.50: {200} = 60 deg, {220} = 90 deg, {222} = 120 deg, {400} = 180 deg.
    const byN2 = new Map(fcc.lines.map(line => [line.n2, line]))
    expect(byN2.get(4)?.twoThetaDeg).toBeCloseTo(60, 10)
    expect(byN2.get(8)?.twoThetaDeg).toBeCloseTo(90, 10)
    expect(byN2.get(12)?.twoThetaDeg).toBeCloseTo(120, 10)
    expect(byN2.get(16)?.twoThetaDeg).toBeCloseTo(180, 10)
    expect(byN2.get(9)?.label).toBe('300+221')

    // Ratio sin^2(theta_200) / sin^2(theta_111) = 4/3 (classic FCC identification fingerprint).
    const s111 = Math.sin((byN2.get(3)!.twoThetaDeg * DEG) / 2) ** 2
    const s200 = Math.sin((byN2.get(4)!.twoThetaDeg * DEG) / 2) ** 2
    expect(s200 / s111).toBeCloseTo(4 / 3, 12)
  })

  it('cuts off all FCC lines at lambda/a = 1.20 while leaving 2 SC lines and 1 BCC line', () => {
    const sc = powderPattern('SC', 1.2)
    const bcc = powderPattern('BCC', 1.2)
    const fcc = powderPattern('FCC', 1.2)
    expect(sc.allowedCount).toBe(2)
    expect(sc.lines.map(line => line.n2)).toEqual([1, 2])
    expect(bcc.allowedCount).toBe(1)
    expect(bcc.lines.filter(line => line.allowed).map(line => line.n2)).toEqual([2])
    expect(fcc.allowedCount).toBe(0)
    expect(fcc.absentCount).toBe(2)
  })

  it('confirms n^2 mod 4 uniquely determines FCC and BCC selection rules up to n^2 = 64', () => {
    const fcc25 = powderPattern('FCC', 0.25)
    const bcc25 = powderPattern('BCC', 0.25)
    for (const line of fcc25.lines) {
      const mod4 = line.n2 % 4
      expect(line.allowed).toBe(mod4 === 0 || mod4 === 3)
    }
    for (const line of bcc25.lines) {
      expect(line.allowed).toBe(line.n2 % 2 === 0)
    }
  })
})

describe('cached Lab state', () => {
  it('maps timeline fraction linearly around exact Bragg order 1.0 at START_FRACTION = 0.5', () => {
    expect(timelineOrder(0)).toBeCloseTo(0.5, 12)
    expect(timelineOrder(START_FRACTION)).toBeCloseTo(1.0, 12)
    expect(timelineOrder(1)).toBeCloseTo(1.5, 12)
    const state = diffractionState({ lambdaRatio: 0.5, lattice: 2, family: 2 }, START_FRACTION)
    expect(diffractionState({ lambdaRatio: 0.5, lattice: 2, family: 2 }, START_FRACTION)).toBe(state)
    expect(state.effectiveOrder).toBeCloseTo(1, 12)
    expect(state.twoAlphaDeg).toBeCloseTo(51.317813, 4)
    expect(state.braggStructure.magnitude).toBe(4)
    expect(state.finiteSum.magnitude).toBeCloseTo(108, 10)
    expect(state.hasHalfPlaneBasis).toBe(false)

    // FCC (100) has interleaved half-plane basis atoms and cancels cleanly to 0.
    const extinct = diffractionState({ lambdaRatio: 0.5, lattice: 2, family: 0 }, START_FRACTION)
    expect(extinct.allowed).toBe(false)
    expect(extinct.hasHalfPlaneBasis).toBe(true)
    expect(extinct.braggStructure.magnitude).toBe(0)
    expect(extinct.finiteSum.magnitude).toBe(0)
  })

  it('stays finite without NaN across the full control grid including cutoff states', () => {
    for (const lambdaRatio of [0.25, 0.5, 0.9, 1.15, 1.2]) {
      for (const lattice of [0, 1, 2]) {
        for (const family of [0, 1, 2, 3]) {
          for (const f of [0, 0.25, 0.5, 0.75, 1]) {
            const s = diffractionState({ lambdaRatio, lattice, family }, f)
            expect(Number.isFinite(s.alphaDeg)).toBe(true)
            expect(Number.isFinite(s.twoAlphaDeg)).toBe(true)
            expect(Number.isFinite(s.effectiveOrder)).toBe(true)
            expect(Number.isFinite(s.liveStructure.magnitude)).toBe(true)
            expect(Number.isFinite(s.finiteSum.magnitude)).toBe(true)
          }
        }
      }
    }
  })
})
