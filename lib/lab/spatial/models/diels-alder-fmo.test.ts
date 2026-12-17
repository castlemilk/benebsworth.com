import { describe, expect, it } from 'vitest'
import {
  INSPECTION_START,
  WOLFSBERG_HELMHOLZ_K,
  ZETA_EFF,
  Z_BOND,
  Z_DEFAULT,
  Z_MAX,
  Z_MIN,
  Z_TS,
  activeSeparation,
  fmoState,
  huckelCoefficient,
  huckelEnergy,
  huckelMatrix,
  huckelOrbital,
  jacobiEigen,
  overlapCurve,
  polyeneOrbitals,
  roothaan2pSigmaOverlap,
  slaterOverlap,
  slaterOverlapDerivative,
  supermoleculeMatrix,
  woodwardHoffmannCheck,
} from './diels-alder-fmo'

describe('Woodward–Hoffmann FMO & Hückel linear polyene model', () => {
  it('matches exact analytical Hückel eigenvalues and eigenvectors against Jacobi diagonalisation', () => {
    for (const n of [2, 4, 6, 8]) {
      const h = huckelMatrix(n)
      const numeric = jacobiEigen(h)
      const analytic = polyeneOrbitals(n)

      expect(numeric.values).toHaveLength(n)
      for (let idx = 0; idx < n; idx++) {
        expect(analytic[idx].energy).toBeCloseTo(numeric.values[idx], 12)
        // Verify H c = λ c directly on analytical vector.
        const c = analytic[idx].coefficients
        for (let row = 0; row < n; row++) {
          let hc = 0
          for (let col = 0; col < n; col++) hc += h[row][col] * c[col]
          expect(hc).toBeCloseTo(analytic[idx].energy * c[row], 12)
        }
        // Up to an overall ±1 sign, numerical eigenvector agrees with analytical vector.
        const dot = c.reduce((sum, val, j) => sum + val * numeric.vectors[idx][j], 0)
        expect(Math.abs(dot)).toBeCloseTo(1, 12)
      }
    }
  })

  it('satisfies orthonormality, Coulson–Rushbrooke pairing, and σ_v mirror parity', () => {
    for (const n of [2, 4, 6]) {
      const mos = polyeneOrbitals(n)
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const inner = mos[i].coefficients.reduce((s, val, k) => s + val * mos[j].coefficients[k], 0)
          expect(inner).toBeCloseTo(i === j ? 1 : 0, 13)
        }
        // Mirror symmetry under j ↔ N + 1 − j: parity is (−1)^(m − 1).
        const expectedSign = i % 2 === 0 ? 1 : -1
        expect(mos[i].paritySign).toBe(expectedSign)
        for (let k = 0; k < n; k++) {
          expect(mos[i].coefficients[n - 1 - k]).toBeCloseTo(expectedSign * mos[i].coefficients[k], 13)
        }
        // Coulson–Rushbrooke pairing theorem for alternant hydrocarbons: x_{N+1-m} = −x_m.
        const partner = mos[n - 1 - i]
        expect(mos[i].energy + partner.energy).toBeCloseTo(0, 13)
        for (let k = 0; k < n; k++) {
          expect(Math.abs(mos[i].coefficients[k])).toBeCloseTo(Math.abs(partner.coefficients[k]), 13)
        }
      }
    }
  })

  it('reproduces exact golden-ratio energies and coefficients for 1,3-butadiene and ethylene', () => {
    const phi = (1 + Math.sqrt(5)) / 2
    expect(huckelEnergy(4, 1)).toBeCloseTo(-phi, 12)
    expect(huckelEnergy(4, 2)).toBeCloseTo(-1 / phi, 12)
    expect(huckelEnergy(4, 3)).toBeCloseTo(1 / phi, 12)
    expect(huckelEnergy(4, 4)).toBeCloseTo(phi, 12)

    const psi2 = huckelOrbital(4, 2)
    expect(psi2.coefficients[0]).toBeCloseTo(0.601500955, 7)
    expect(psi2.coefficients[1]).toBeCloseTo(0.371748034, 7)
    expect(psi2.coefficients[2]).toBeCloseTo(-0.371748034, 7)
    expect(psi2.coefficients[3]).toBeCloseTo(-0.601500955, 7)
    expect(psi2.coefficients[0] / psi2.coefficients[1]).toBeCloseTo(phi, 12)
    expect(psi2.parity).toBe('A')
    expect(psi2.nodes).toBe(1)

    const eth1 = huckelOrbital(2, 1)
    const eth2 = huckelOrbital(2, 2)
    expect(eth1.energy).toBeCloseTo(-1, 12)
    expect(eth2.energy).toBeCloseTo(1, 12)
    expect(eth1.coefficients[0]).toBeCloseTo(Math.SQRT1_2, 12)
    expect(eth1.coefficients[1]).toBeCloseTo(Math.SQRT1_2, 12)
    expect(eth2.coefficients[0]).toBeCloseTo(Math.SQRT1_2, 12)
    expect(eth2.coefficients[1]).toBeCloseTo(-Math.SQRT1_2, 12)
    expect(huckelCoefficient(2, 2, 2)).toBeCloseTo(-Math.SQRT1_2, 12)
  })

  it('evaluates Slater overlap, its analytical derivative, and calibration against Roothaan 2pσ overlap', () => {
    expect(slaterOverlap(0)).toBeCloseTo(1, 14)
    expect(slaterOverlapDerivative(0)).toBeCloseTo(0, 14)

    // Strict monotonic decay and central finite-difference derivative verification.
    const h = 1e-6
    let previous = slaterOverlap(0)
    for (const z of [0.5, 1.0, Z_BOND, Z_MIN, Z_TS, Z_DEFAULT, 3.0, Z_MAX]) {
      const value = slaterOverlap(z)
      expect(value).toBeGreaterThan(0)
      expect(value).toBeLessThan(previous)
      previous = value

      const fd = (slaterOverlap(z + h) - slaterOverlap(z - h)) / (2 * h)
      expect(slaterOverlapDerivative(z)).toBeCloseTo(fd, 8)
    }

    // Effective ζ = 1.85 Å⁻¹ matches exact carbon 2pσ–2pσ Roothaan overlap within 5% across 2.2–2.4 Å.
    for (const z of [Z_TS, Z_DEFAULT]) {
      const sEnv = slaterOverlap(z, ZETA_EFF)
      const sExact = roothaan2pSigmaOverlap(z)
      expect(Math.abs(sEnv - sExact) / sExact).toBeLessThan(0.05)
    }

    // Exact worked Slater overlap values quoted in the essay.
    expect(slaterOverlap(Z_MAX)).toBeCloseTo(0.0163, 4)
    expect(slaterOverlap(Z_DEFAULT)).toBeCloseTo(0.1417, 4)
    expect(slaterOverlap(Z_TS)).toBeCloseTo(0.1809, 4)
    expect(slaterOverlap(Z_MIN)).toBeCloseTo(0.3565, 4)
    expect(slaterOverlap(Z_BOND)).toBeCloseTo(0.3795, 4)
  })

  it('proves exact worked FMO numbers for thermal [4+2], forbidden thermal [2+2], and allowed UV [2+2]*', () => {
    const phi = (1 + Math.sqrt(5)) / 2
    const c42Term = Math.sqrt((5 + Math.sqrt(5)) / 10) // 2 · c_{2,1}(4) · c_{2,1}(2) = 0.8506508

    // 1. Entry state: Thermal [4+2] at z = 2.40 Å.
    const entry42 = fmoState({ separation: Z_DEFAULT, pathway: 0, pair: 0 }, INSPECTION_START)
    expect(entry42.z).toBeCloseTo(2.4, 12)
    expect(entry42.allowed).toBe(true)
    expect(entry42.energyGap).toBeCloseTo(phi, 12)
    expect(entry42.sLeft).toBeCloseTo(0.0603, 4)
    expect(entry42.sRight).toBeCloseTo(0.0603, 4)
    expect(entry42.sTotal).toBeCloseTo(c42Term * slaterOverlap(2.4), 12)
    expect(entry42.sTotal).toBeCloseTo(0.1205, 4)
    expect(entry42.deltaEExact).toBeCloseTo(-0.0541, 4)
    expect(entry42.deltaEPerturb).toBeCloseTo(-0.0550, 4)

    // Inverse electron-demand [4+2] has identical overlap and gap by pairing symmetry.
    const inverse42 = fmoState({ separation: Z_DEFAULT, pathway: 0, pair: 1 }, INSPECTION_START)
    expect(inverse42.allowed).toBe(true)
    expect(inverse42.sLeft).toBeCloseTo(entry42.sLeft, 12)
    expect(inverse42.sRight).toBeCloseTo(entry42.sRight, 12)
    expect(inverse42.sTotal).toBeCloseTo(entry42.sTotal, 12)
    expect(inverse42.energyGap).toBeCloseTo(entry42.energyGap, 12)
    expect(inverse42.deltaEExact).toBeCloseTo(entry42.deltaEExact, 12)

    // Thermal [4+2] at transition state z = 2.20 Å and separated z = 4.00 Å.
    const ts42 = fmoState({ separation: Z_TS, pathway: 0, pair: 0 }, INSPECTION_START)
    expect(ts42.sLeft).toBeCloseTo(0.0769, 4)
    expect(ts42.sRight).toBeCloseTo(0.0769, 4)
    expect(ts42.sTotal).toBeCloseTo(0.1539, 4)
    expect(ts42.deltaEExact).toBeCloseTo(-0.0873, 4)

    const far42 = fmoState({ separation: Z_MAX, pathway: 0, pair: 0 }, INSPECTION_START)
    expect(far42.sTotal).toBeCloseTo(0.0139, 4)
    expect(far42.deltaEExact).toBeCloseTo(-0.0007, 4)
    expect(entry42.sTotal / far42.sTotal).toBeCloseTo(8.69, 1)

    // 2. Thermal [2+2]: EXACT cancellation S_total = 0.000 at every separation and both pairs.
    for (const pair of [0, 1] as const) {
      for (const z of [Z_MIN, Z_TS, Z_DEFAULT, 3.0, Z_MAX]) {
        const st = fmoState({ separation: z, pathway: 1, pair }, INSPECTION_START)
        expect(st.allowed).toBe(false)
        expect(st.energyGap).toBeCloseTo(2, 12)
        expect(st.sLeft).toBeCloseTo(0.5 * slaterOverlap(z), 12)
        expect(st.sRight).toBeCloseTo(-0.5 * slaterOverlap(z), 12)
        expect(st.sTotal).toBe(0)
        expect(st.deltaEExact).toBe(0)
        expect(st.deltaEPerturb).toBe(0)
      }
    }
    const ts22 = fmoState({ separation: Z_TS, pathway: 1, pair: 0 }, INSPECTION_START)
    expect(ts22.sLeft).toBeCloseTo(0.0904, 4)
    expect(ts22.sRight).toBeCloseTo(-0.0904, 4)

    // 3. Photochemical [2+2]*: SOMO ψ₂* + LUMO ψ₂* in-phase at both ends, first-order stabilisation.
    const uvTs = fmoState({ separation: Z_TS, pathway: 2, pair: 0 }, INSPECTION_START)
    expect(uvTs.allowed).toBe(true)
    expect(uvTs.perturbationOrder).toBe(1)
    expect(uvTs.energyGap).toBeCloseTo(0, 12)
    expect(uvTs.sLeft).toBeCloseTo(0.0904, 4)
    expect(uvTs.sRight).toBeCloseTo(0.0904, 4)
    expect(uvTs.sTotal).toBeCloseTo(0.1809, 4)
    expect(uvTs.deltaEExact).toBeCloseTo(-WOLFSBERG_HELMHOLZ_K * slaterOverlap(Z_TS), 12)
    expect(uvTs.deltaEExact).toBeCloseTo(-0.3165, 4)

    // Lower SOMO–HOMO complementary pair in UV [2+2]* is also constructive and degenerate.
    const uvInverse = fmoState({ separation: Z_TS, pathway: 2, pair: 1 }, INSPECTION_START)
    expect(uvInverse.allowed).toBe(true)
    expect(uvInverse.sTotal).toBeCloseTo(uvTs.sTotal, 12)
    expect(uvInverse.deltaEExact).toBeCloseTo(uvTs.deltaEExact, 12)
  })

  it('agrees with full coupled supermolecule Hückel diagonalisation for [4+2], [2+2], and UV [2+2]*', () => {
    // 1. Coupled 4×4 [2+2] supermolecule has exact eigenvalues −(1+h), −(1−h), +(1−h), +(1+h).
    // For h < 1, ground-state 4-electron sum = 2(−1−h) + 2(−1+h) = −4 identically (zero net stabilisation!).
    // Meanwhile UV excited 4-electron sum (2, 1, 1, 0) = 2(−1−h) + (−1+h) + (1−h) = −2 − 2h (linear drop!).
    for (const z of [Z_MAX, 3.0, Z_DEFAULT, Z_TS, Z_BOND]) {
      const h = WOLFSBERG_HELMHOLZ_K * slaterOverlap(z)
      expect(h).toBeLessThan(1)
      const { values } = jacobiEigen(supermoleculeMatrix(2, 2, z))
      expect(values[0]).toBeCloseTo(-(1 + h), 11)
      expect(values[1]).toBeCloseTo(-(1 - h), 11)
      expect(values[2]).toBeCloseTo(1 - h, 11)
      expect(values[3]).toBeCloseTo(1 + h, 11)

      const ground4e = 2 * values[0] + 2 * values[1]
      const separatedGround4e = -4
      expect(ground4e - separatedGround4e).toBeCloseTo(0, 11)

      const uv4e = 2 * values[0] + values[1] + values[2]
      const separatedUv4e = -2
      // Both degenerate UV pairs (SOMO–LUMO and lower SOMO–HOMO) contribute −h each → total −2h!
      expect(uv4e - separatedUv4e).toBeCloseTo(-2 * h, 11)
    }

    // 2. Coupled 6×6 [4+2] supermolecule lowers its 6-electron ground-state energy strictly as z decreases,
    // and in the weak-overlap limit agrees with the sum of normal + inverse FMO second-order perturbation!
    const separated6e = 2 * huckelEnergy(4, 1) + 2 * huckelEnergy(4, 2) + 2 * huckelEnergy(2, 1)
    const farValues = jacobiEigen(supermoleculeMatrix(4, 2, Z_MAX)).values
    const tsValues = jacobiEigen(supermoleculeMatrix(4, 2, Z_TS)).values
    const dEFarSuper = 2 * (farValues[0] + farValues[1] + farValues[2]) - separated6e
    const dETsSuper = 2 * (tsValues[0] + tsValues[1] + tsValues[2]) - separated6e
    expect(dETsSuper).toBeLessThan(dEFarSuper)
    expect(dEFarSuper).toBeLessThan(0)

    // In the weak-coupling limit (z = 4.0 Å), full 6×6 stabilisation matches 2 × (second-order FMO
    // pair from HOMO_d–LUMO_e + LUMO_d–HOMO_e) plus tiny non-frontier ψ₁–ψ₂* and ψ₁–ψ₄* contributions.
    // Specifically, verify exact sum over all filled(A)-empty(B) and filled(B)-empty(A) pairs!
    const hFar = WOLFSBERG_HELMHOLZ_K * slaterOverlap(Z_MAX)
    const dMos = polyeneOrbitals(4)
    const eMos = polyeneOrbitals(2)
    let allPairsSecondOrder = 0
    for (const dm of dMos) {
      for (const em of eMos) {
        const dOcc = dm.m <= 2 ? 2 : 0
        const eOcc = em.m <= 1 ? 2 : 0
        if (dOcc === eOcc) continue
        const sTerm = dm.coefficients[0] * em.coefficients[0] + dm.coefficients[3] * em.coefficients[1]
        const v = hFar * sTerm
        const gap = Math.abs(dm.energy - em.energy)
        allPairsSecondOrder += (-2 * v * v) / gap
      }
    }
    expect(dEFarSuper).toBeCloseTo(allPairsSecondOrder, 5)
  })

  it('enforces the general Woodward–Hoffmann 4q+2 thermal / 4q photochemical selection rule', () => {
    const cases: [number, number, boolean, boolean][] = [
      [2, 2, false, false],
      [2, 2, true, true],
      [4, 2, false, true],
      [4, 2, true, false],
      [4, 4, false, false],
      [4, 4, true, true],
      [6, 2, false, false],
      [6, 2, true, true],
      [6, 4, false, true],
      [6, 4, true, false],
    ]
    for (const [nA, nB, photo, expected] of cases) {
      const check = woodwardHoffmannCheck(nA, nB, photo, Z_TS)
      expect(check.allowed).toBe(expected)
      if (expected) {
        expect(check.sTotal).toBeGreaterThan(0.05)
        expect(check.sLeft).toBeCloseTo(check.sRight, 12)
      } else {
        expect(Math.abs(check.sTotal)).toBeLessThan(1e-14)
        expect(check.sLeft).toBeCloseTo(-check.sRight, 12)
      }
    }
  })

  it('maps the timeline separation monotonically with uniform speed at default 2.4 Å and generates valid overlap curves', () => {
    expect(activeSeparation(Z_DEFAULT, 0)).toBeCloseTo(Z_MAX, 12)
    expect(activeSeparation(Z_DEFAULT, INSPECTION_START)).toBeCloseTo(Z_DEFAULT, 12)
    expect(activeSeparation(Z_DEFAULT, 1)).toBeCloseTo(Z_BOND, 12)
    expect(activeSeparation(Z_MAX, INSPECTION_START)).toBeCloseTo(Z_MAX, 12)
    expect(activeSeparation(Z_MIN, INSPECTION_START)).toBeCloseTo(Z_MIN, 12)

    // Monotonic non-increasing over [0, 1] for any target separation in [Z_MIN, Z_MAX].
    for (const target of [Z_MIN, Z_TS, Z_DEFAULT, 3.2, Z_MAX]) {
      let prev = activeSeparation(target, 0)
      for (let i = 1; i <= 20; i++) {
        const cur = activeSeparation(target, i / 20)
        expect(cur).toBeLessThanOrEqual(prev + 1e-12)
        prev = cur
      }
    }

    const curve22 = overlapCurve(1, 0, 33)
    expect(curve22).toHaveLength(33)
    expect(curve22[0].z).toBeCloseTo(Z_BOND, 12)
    expect(curve22[curve22.length - 1].z).toBeCloseTo(Z_MAX, 12)
    for (const sample of curve22) {
      expect(sample.sTotal).toBe(0)
      expect(sample.sLeft).toBeGreaterThan(0)
      expect(sample.sRight).toBeCloseTo(-sample.sLeft, 12)
    }
  })
})
