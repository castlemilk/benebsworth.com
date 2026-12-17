import { describe, expect, it } from 'vitest'
import {
  KB_EV,
  KCAL_PER_EV,
  REGIMES,
  evaluateLEPS,
  eyringLog10,
  eyringRate,
  findSaddle,
  getRegimeData,
  integrateTrajectory,
  lepsPotential,
  morseSinglet,
  reactionState,
  satoTriplet,
  traceMEP,
} from './arrhenius-saddle-pes'

describe('Collinear LEPS potential energy surface and dynamics model', () => {
  it('recovers exact Morse diatomics in the reactant, product, and atomisation asymptotes', () => {
    for (const regime of REGIMES) {
      // Reactant asymptote r_AB -> inf: V_rel(r1, r2) -> E_S,BC(r2) + D_BC.
      for (const r2 of [0.60, 0.741, 1.05, 1.60]) {
        const expected = morseSinglet(r2, regime.D[1], regime.re[1], regime.beta[1]) + regime.D[1]
        expect(lepsPotential(15, r2, regime)).toBeCloseTo(expected, 10)
      }
      // Product asymptote r_BC -> inf: V_rel(r1, r2) -> E_S,AB(r1) + D_BC.
      for (const r1 of [0.60, 0.741, 1.05, 1.60]) {
        const expected = morseSinglet(r1, regime.D[0], regime.re[0], regime.beta[0]) + regime.D[1]
        expect(lepsPotential(r1, 15, regime)).toBeCloseTo(expected, 10)
      }
      // Complete three-atom dissociation plateau A + B + C lies at D_BC = 4.75 eV.
      expect(lepsPotential(15, 15, regime)).toBeCloseTo(regime.D[1], 10)
      // Reactant minimum is 0, product minimum is DeltaE = D_BC - D_AB.
      expect(lepsPotential(15, regime.re[1], regime)).toBeCloseTo(0, 10)
      expect(lepsPotential(regime.re[0], 15, regime)).toBeCloseTo(regime.D[1] - regime.D[0], 10)
      // Anti-Morse triplet curve is strictly repulsive everywhere.
      expect(satoTriplet(regime.re[0], regime.D[0], regime.re[0], regime.beta[0], regime.S[0])).toBeGreaterThan(0)
    }

    // Symmetric H + H2 surface satisfies exact exchange symmetry V(r1, r2) === V(r2, r1).
    const sym = REGIMES[0]
    for (const [r1, r2] of [[0.72, 1.35], [0.95, 2.10], [1.18, 0.84], [2.40, 0.66]] as const) {
      expect(lepsPotential(r1, r2, sym)).toBeCloseTo(lepsPotential(r2, r1, sym), 14)
    }
  })

  it('matches finite-difference gradients and Hessians to high precision across all three regimes', () => {
    const hGrad = 1e-6
    const hHess = 1e-5
    const testPoints: [number, number][] = [[0.85, 0.95], [1.20, 0.78], [0.76, 1.45], [1.05, 1.05]]
    for (const regime of REGIMES) {
      for (const [r1, r2] of testPoints) {
        const ev = evaluateLEPS(r1, r2, regime)
        const fdG1 = (lepsPotential(r1 + hGrad, r2, regime) - lepsPotential(r1 - hGrad, r2, regime)) / (2 * hGrad)
        const fdG2 = (lepsPotential(r1, r2 + hGrad, regime) - lepsPotential(r1, r2 - hGrad, regime)) / (2 * hGrad)
        expect(ev.grad[0]).toBeCloseTo(fdG1, 7)
        expect(ev.grad[1]).toBeCloseTo(fdG2, 7)

        const gp1 = evaluateLEPS(r1 + hHess, r2, regime).grad
        const gm1 = evaluateLEPS(r1 - hHess, r2, regime).grad
        const gp2 = evaluateLEPS(r1, r2 + hHess, regime).grad
        const gm2 = evaluateLEPS(r1, r2 - hHess, regime).grad
        expect(ev.hess[0][0]).toBeCloseTo((gp1[0] - gm1[0]) / (2 * hHess), 5)
        expect(ev.hess[1][1]).toBeCloseTo((gp2[1] - gm2[1]) / (2 * hHess), 5)
        expect(ev.hess[0][1]).toBeCloseTo((gp2[0] - gm2[0]) / (2 * hHess), 5)
        expect(ev.hess[0][1]).toBeCloseTo(ev.hess[1][0], 14)
      }
    }
  })

  it('finds exact index-1 saddle points obeying Hammond postulate and benchmark H + H2 numbers', () => {
    const [sym, exo, endo] = REGIMES.map(findSaddle)

    for (const s of [sym, exo, endo]) {
      expect(s.gradNorm).toBeLessThan(1e-12)
      expect(s.lambdaNeg).toBeLessThan(0)
      expect(s.lambdaPos).toBeGreaterThan(0)
      expect(Math.hypot(s.vNeg[0], s.vNeg[1])).toBeCloseTo(1, 12)
      expect(Math.hypot(s.vPos[0], s.vPos[1])).toBeCloseTo(1, 12)
      expect(s.vNeg[0] * s.vPos[0] + s.vNeg[1] * s.vPos[1]).toBeCloseTo(0, 12)
      expect(s.nuImagCm1).toBeGreaterThan(1000)
      expect(s.nuSymCm1).toBeGreaterThan(1500)
    }

    // Standard H + H2 benchmark worked numbers.
    expect(sym.r1).toBeCloseTo(0.9307, 4)
    expect(sym.r2).toBeCloseTo(0.9307, 4)
    expect(sym.r1).toBeCloseTo(sym.r2, 12)
    expect(sym.barrierEv).toBeCloseTo(0.4220, 4)
    expect(sym.barrierKcal).toBeCloseTo(0.4220 * KCAL_PER_EV, 2)
    expect(sym.barrierKcal).toBeCloseTo(9.73, 2)
    expect(sym.barrierFractionOfDe).toBeCloseTo(0.0888, 4)
    expect(sym.barrierFractionOfDe).toBeLessThan(0.09)
    expect(sym.lambdaNeg).toBeCloseTo(-5.06, 2)
    expect(sym.lambdaPos).toBeCloseTo(16.55, 2)
    expect(sym.nuImagCm1).toBeCloseTo(2025, 0)
    expect(sym.nuSymCm1).toBeCloseTo(2113, 0)
    expect(sym.nuReactantCm1).toBeCloseTo(4392.5, 1)
    expect(sym.character).toBe('symmetric')

    // Hammond postulate: exothermic -> early entrance barrier, endothermic -> late exit barrier.
    expect(exo.character).toBe('early')
    expect(exo.reactionEnergyEv).toBeCloseTo(-0.60, 10)
    expect(exo.r1).toBeCloseTo(1.0850, 4)
    expect(exo.r2).toBeCloseTo(0.8308, 4)
    expect(exo.r1).toBeGreaterThan(exo.r2)
    expect(exo.barrierEv).toBeCloseTo(0.2013, 4)
    expect(exo.barrierEv).toBeLessThan(sym.barrierEv)

    expect(endo.character).toBe('late')
    expect(endo.reactionEnergyEv).toBeCloseTo(0.50, 10)
    expect(endo.r1).toBeCloseTo(0.8574, 4)
    expect(endo.r2).toBeCloseTo(1.0408, 4)
    expect(endo.r2).toBeGreaterThan(endo.r1)
    expect(endo.barrierEv).toBeCloseTo(0.7228, 4)
    expect(endo.barrierEv).toBeGreaterThan(sym.barrierEv)
    expect(endo.barrierEv).toBeGreaterThan(endo.reactionEnergyEv)
  })

  it('traces a smooth monotonic Gonzalez-Schlegel MEP descending from the saddle into both valleys', () => {
    for (const regime of REGIMES) {
      const saddle = findSaddle(regime)
      const mep = traceMEP(regime, saddle)
      const mid = mep.findIndex(pt => pt.s === 0)
      expect(mid).toBeGreaterThan(10)
      expect(mid).toBeLessThan(mep.length - 10)
      expect(mep[mid].V).toBeCloseTo(saddle.barrierEv, 12)

      // Energy decreases monotonically stepping away from the saddle along both valleys.
      for (let i = mid; i > 0; i--) expect(mep[i - 1].V).toBeLessThanOrEqual(mep[i].V + 1e-9)
      for (let i = mid; i < mep.length - 1; i++) expect(mep[i + 1].V).toBeLessThanOrEqual(mep[i].V + 1e-9)

      // Valley endpoints sit cleanly on the equilibrium bond floors.
      expect(mep[0].r2).toBeCloseTo(regime.re[1], 2)
      expect(mep[mep.length - 1].r1).toBeCloseTo(regime.re[0], 2)
    }

    // Symmetric MEP obeys exact exchange symmetry r1(-s) === r2(s) and V(-s) === V(s).
    const symData = getRegimeData(0)
    const mid = symData.mep.findIndex(pt => pt.s === 0)
    for (let k = 1; k < Math.min(mid, symData.mep.length - 1 - mid); k++) {
      expect(symData.mep[mid - k].r1).toBeCloseTo(symData.mep[mid + k].r2, 6)
      expect(symData.mep[mid - k].V).toBeCloseTo(symData.mep[mid + k].V, 6)
    }
  })

  it('conserves energy under RK4, separates sub-barrier bounce from reactive crossing, and exhibits Polanyi rules', () => {
    const [symData, exoData, endoData] = [0, 1, 2].map(getRegimeData)

    // Symmetric H + H2: sub-barrier bounce vs reactive crossing.
    const bounce = integrateTrajectory(symData.regime, symData.saddle, 0.30, 0, 0)
    const react55 = integrateTrajectory(symData.regime, symData.saddle, 0.55, 0, 0)
    const react100 = integrateTrajectory(symData.regime, symData.saddle, 1.00, 0, 0)

    expect(bounce.reacted).toBe(false)
    expect(bounce.crossingTimeFs).toBeNull()
    expect(bounce.turningTimeFs).not.toBeNull()
    expect(bounce.maxPotentialEv).toBeLessThanOrEqual(0.30 + 1e-6)
    expect(bounce.maxEnergyDriftEv).toBeLessThan(1e-7)

    expect(react55.reacted).toBe(true)
    expect(react55.totalEnergyEv).toBeCloseTo(0.55, 12)
    expect(react55.excessOverBarrierEv).toBeCloseTo(0.55 - symData.saddle.barrierEv, 10)
    expect(react55.crossingTimeFs).toBeCloseTo(18.3, 1)
    expect(react55.maxEnergyDriftEv).toBeLessThan(1e-7)
    expect(react55.productTransEv).not.toBeNull()
    expect(react55.productVibEv).not.toBeNull()
    expect((react55.productTransEv ?? 0) + (react55.productVibEv ?? 0)).toBeCloseTo(0.55, 4)

    // Higher collision energy (1.00 eV) speeds crossing, increases excess energy, and excites product vibration (bobsled effect).
    expect(react100.reacted).toBe(true)
    expect(react100.crossingTimeFs!).toBeLessThan(react55.crossingTimeFs!)
    expect(react100.crossingTimeFs).toBeCloseTo(12.43, 2)
    expect(react100.excessOverBarrierEv).toBeGreaterThan(react55.excessOverBarrierEv)
    expect(react100.productVibEv!).toBeGreaterThan(0.30)
    expect(react100.maxEnergyDriftEv).toBeLessThan(1e-6)

    // RK4 step-size convergence check (dt = 0.05 vs dt = 0.025 fs).
    const fine = integrateTrajectory(symData.regime, symData.saddle, 0.55, 0, 0, 0.025)
    expect(fine.crossingTimeFs!).toBeCloseTo(react55.crossingTimeFs!, 3)

    // Exothermic early barrier: reacts vigorously at 0.55 eV and releases 0.60 eV exothermicity into products.
    const exoTraj = integrateTrajectory(exoData.regime, exoData.saddle, 0.55, 0, 0)
    expect(exoTraj.reacted).toBe(true)
    expect((exoTraj.productTransEv ?? 0) + (exoTraj.productVibEv ?? 0)).toBeCloseTo(0.55 + 0.60, 3)
    expect(exoTraj.productVibEv!).toBeGreaterThan(0.25)

    // Polanyi's second rule on endothermic late barrier (E_a = 0.7228 eV):
    // Pure translation at 0.85 eV > E_a bounces off the inner repulsive corner wall,
    // whereas 0.55 eV translation + 0.35 eV bond vibration (phase 0 deg) climbs over the late pass!
    const endoPureTrans = integrateTrajectory(endoData.regime, endoData.saddle, 0.85, 0, 0)
    const endoWithVib0 = integrateTrajectory(endoData.regime, endoData.saddle, 0.55, 0.35, 0)
    const endoWithVib90 = integrateTrajectory(endoData.regime, endoData.saddle, 0.55, 0.35, 90)
    expect(endoPureTrans.reacted).toBe(false)
    expect(endoWithVib0.reacted).toBe(true)
    expect(endoWithVib0.maxEnergyDriftEv).toBeLessThan(1e-6)
    expect(endoWithVib90.reacted).toBe(false)
  })

  it('computes exact Eyring transition-state rates and 300 K mountain-pass advantage', () => {
    const symData = getRegimeData(0)
    const k300 = eyringRate(symData.saddle.barrierEv, 300)
    const k1000 = eyringRate(symData.saddle.barrierEv, 1000)
    expect(k300).toBeCloseTo(5.10e5, -3)
    expect(Math.log10(k300)).toBeCloseTo(eyringLog10(symData.saddle.barrierEv, 300), 12)
    expect(Math.log10(k1000)).toBeCloseTo(eyringLog10(symData.saddle.barrierEv, 1000), 12)

    // Direct dissociation rate gain at 300 K matches analytical (D_e - E_a) / (k_B T ln 10).
    const expectedGain = (4.75 - symData.saddle.barrierEv) / (KB_EV * 300 * Math.LN10)
    expect(symData.log10PassGain300).toBeCloseTo(expectedGain, 12)
    expect(symData.log10PassGain300).toBeCloseTo(72.7, 1)
  })

  it('extracts accurate iso-energy contours and caches frame states deterministically', () => {
    const symData = getRegimeData(0)
    expect(symData.saddleContour.polylines.length).toBeGreaterThanOrEqual(2)
    for (const line of symData.saddleContour.polylines) {
      for (const [r1, r2] of line) {
        expect(Math.abs(lepsPotential(r1, r2, symData.regime) - symData.saddle.barrierEv)).toBeLessThan(0.03)
      }
    }

    const a = reactionState({ energy: 0.55, regime: 0, vibration: 0, phase: 0 }, 0.5)
    const b = reactionState({ energy: 0.55, regime: 0, vibration: 0, phase: 0 }, 0.5)
    expect(a).toBe(b)
    expect(a.current.t).toBeCloseTo(24.0, 6)
    expect(a.current.E).toBeCloseTo(0.55, 10)
  })
})
