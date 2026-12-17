import { describe, expect, it } from 'vitest'
import {
  FE_CN_DELTA_O,
  FE_H2O_DELTA_O,
  MAGIC_ANGLE_RAD,
  ORBITAL_IDS,
  PAIRING_ENERGY_FE2,
  TETRAHEDRAL_RATIO,
  Y_DZ2_PEAK,
  approachFieldScale,
  approachRadiusRatio,
  crossoverDeltaOOverP,
  crystalFieldState,
  ligandDensities,
  multipoleLatticeSum,
  orbitalEigenvalueInDelta,
  orbitalEigenvalueInDeltaO,
  orbitalOverlapMatrix,
  perturbationMatrix,
  realDOrbital,
  realDOrbitalXYZ,
  spinConfiguration,
  spinOnlyMoment,
  totalEnergyOverP,
  unsoldSum,
} from './crystal-field-splitting'

describe('Crystal field splitting mathematical model', () => {
  it('satisfies exact spherical orthonormality and Unsöld spherical closure for all five real 3d harmonics', () => {
    const overlap = orbitalOverlapMatrix()
    for (let i = 0; i < ORBITAL_IDS.length; i++) {
      for (let j = 0; j < ORBITAL_IDS.length; j++) {
        expect(overlap[i][j]).toBeCloseTo(i === j ? 1 : 0, 12)
      }
    }

    const expectedUnsold = 5 / (4 * Math.PI)
    const testDirections: [number, number, number][] = [
      [1, 0, 0], [0, 1, 0], [0, 0, 1],
      [Math.SQRT1_2, Math.SQRT1_2, 0],
      [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)],
      [0.36, -0.48, 0.8],
      [-0.6, 0.28, -Math.sqrt(1 - 0.36 - 0.0784)],
    ]
    for (const [x, y, z] of testDirections) {
      expect(unsoldSum(x, y, z)).toBeCloseTo(expectedUnsold, 13)
    }

    // Nodal cones of d_z2 lie at the exact magic angle arccos(1/sqrt(3)) = 54.7356... deg.
    expect(realDOrbital('dz2', MAGIC_ANGLE_RAD, 0.7)).toBeCloseTo(0, 14)
    expect(realDOrbital('dz2', Math.PI - MAGIC_ANGLE_RAD, 2.1)).toBeCloseTo(0, 14)
    expect(realDOrbital('dz2', 0, 0)).toBeCloseTo(Y_DZ2_PEAK, 14)
    expect(realDOrbital('dz2', Math.PI / 2, 0)).toBeCloseTo(-0.5 * Y_DZ2_PEAK, 14)
  })

  it('has identically zero quadrupole field and exact -(4/9) hexadecapole inversion between O_h and T_d', () => {
    const sampleAngles = [
      [0.2, 0.5], [0.9, 1.3], [1.4, 2.7], [2.1, 4.2], [Math.PI / 2, Math.PI / 4], [0, 0],
    ]
    for (const [theta, phi] of sampleAngles) {
      const x = Math.sin(theta) * Math.cos(phi)
      const y = Math.sin(theta) * Math.sin(phi)
      const z = Math.cos(theta)
      expect(multipoleLatticeSum('oh', 0, x, y, z)).toBeCloseTo(6, 14)
      expect(multipoleLatticeSum('td', 0, x, y, z)).toBeCloseTo(4, 14)
      expect(multipoleLatticeSum('oh', 2, x, y, z)).toBeCloseTo(0, 14)
      expect(multipoleLatticeSum('td', 2, x, y, z)).toBeCloseTo(0, 14)

      const s4Oh = multipoleLatticeSum('oh', 4, x, y, z)
      const s4Td = multipoleLatticeSum('td', 4, x, y, z)
      const closedOh = (35 / 4) * (x ** 4 + y ** 4 + z ** 4 - 0.6)
      expect(s4Oh).toBeCloseTo(closedOh, 13)
      expect(s4Td).toBeCloseTo(-TETRAHEDRAL_RATIO * s4Oh, 13)
    }
  })

  it('produces diagonal 5x5 point-charge perturbation matrices with exact +0.6/-0.4 splitting, barycentre trace 0, and Delta_t = 4/9 Delta_o', () => {
    for (const geometry of ['oh', 'td'] as const) {
      const mat = perturbationMatrix(geometry)
      let trace = 0
      for (let i = 0; i < ORBITAL_IDS.length; i++) {
        trace += mat[i][i]
        expect(mat[i][i]).toBeCloseTo(orbitalEigenvalueInDeltaO(geometry, ORBITAL_IDS[i]), 12)
        for (let j = 0; j < ORBITAL_IDS.length; j++) {
          if (i !== j) expect(Math.abs(mat[i][j])).toBeLessThan(1e-13)
        }
      }
      // Exact barycentre conservation: sum of all 5 eigenvalues is identically zero.
      expect(trace).toBeCloseTo(0, 13)
    }

    const oh = perturbationMatrix('oh')
    const td = perturbationMatrix('td')
    // O_h: e_g (dx2-y2, dz2) at +0.6 Delta_o, t_2g (dxy, dxz, dyz) at -0.4 Delta_o.
    expect(oh[0][0]).toBeCloseTo(0.6, 13)
    expect(oh[1][1]).toBeCloseTo(0.6, 13)
    expect(oh[2][2]).toBeCloseTo(-0.4, 13)
    expect(oh[3][3]).toBeCloseTo(-0.4, 13)
    expect(oh[4][4]).toBeCloseTo(-0.4, 13)
    expect(2 * oh[0][0] + 3 * oh[2][2]).toBeCloseTo(0, 14)

    // T_d: inverted e at -0.6 Delta_t = -4/15 Delta_o, t_2 at +0.4 Delta_t = +8/45 Delta_o.
    const deltaT = td[2][2] - td[0][0]
    expect(deltaT).toBeCloseTo(TETRAHEDRAL_RATIO, 13)
    expect(td[0][0] / deltaT).toBeCloseTo(-0.6, 13)
    expect(td[1][1] / deltaT).toBeCloseTo(-0.6, 13)
    expect(td[2][2] / deltaT).toBeCloseTo(0.4, 13)
    expect(orbitalEigenvalueInDelta('td', 'dx2y2')).toBe(-0.6)
    expect(orbitalEigenvalueInDelta('td', 'dxy')).toBe(0.4)

    // Despite different shapes, d_z2 and d_x2-y2 sum to the exact same density 15 / (4 pi) at the 6 octahedral ligands.
    const sumDx2y2 = ligandDensities('oh', 'dx2y2').reduce((a, b) => a + b, 0)
    const sumDz2 = ligandDensities('oh', 'dz2').reduce((a, b) => a + b, 0)
    const sumDxy = ligandDensities('oh', 'dxy').reduce((a, b) => a + b, 0)
    expect(sumDx2y2).toBeCloseTo(15 / (4 * Math.PI), 13)
    expect(sumDz2).toBeCloseTo(15 / (4 * Math.PI), 13)
    expect(sumDxy).toBeCloseTo(0, 14)

    // In T_d, e orbitals vanish on all four tetrahedral vertices while t_2 hits every corner equally.
    expect(ligandDensities('td', 'dx2y2').reduce((a, b) => a + b, 0)).toBeCloseTo(0, 14)
    expect(ligandDensities('td', 'dz2').reduce((a, b) => a + b, 0)).toBeCloseTo(0, 14)
    for (const hit of ligandDensities('td', 'dxy')) {
      expect(hit).toBeCloseTo(5 / (12 * Math.PI), 13)
    }
  })

  it('reproduces all worked Fe^2+ (d^6) numbers for [Fe(H2O)6]^2+ and [Fe(CN)6]^4-', () => {
    // Experimental [Fe(H2O)6]^2+: Delta_o = 10,400 cm^-1, P = 17,600 cm^-1.
    const aqua = crystalFieldState(
      { fieldRatio: FE_H2O_DELTA_O / PAIRING_ENERGY_FE2, electrons: 6, orbitalIndex: 0, geometryIndex: 0 },
      1,
    )
    expect(aqua.regime).toBe('high')
    expect(aqua.active.notation).toBe('t2g^4 eg^2')
    expect(aqua.active.unpaired).toBe(4)
    expect(aqua.active.muSpin).toBeCloseTo(Math.sqrt(24), 12)
    expect(aqua.active.muSpin).toBeCloseTo(4.898979, 5)
    expect(aqua.active.cfseCoeffDelta).toBeCloseTo(-0.4, 12)
    expect(aqua.active.extraPairs).toBe(0)
    expect(aqua.groundEnergyCm1).toBeCloseTo(-4160, 8)
    expect(aqua.lowSpinEnergyOverP * PAIRING_ENERGY_FE2).toBeCloseTo(-2.4 * 10400 + 2 * 17600, 8)

    // Lab default ratio Delta_o / P = 0.6 (Delta_o = 10,560 cm^-1).
    const def = crystalFieldState({ fieldRatio: 0.6, electrons: 6, orbitalIndex: 0, geometryIndex: 0 }, 1)
    expect(def.regime).toBe('high')
    expect(def.deltaEffCm1).toBeCloseTo(10560, 8)
    expect(def.active.unpaired).toBe(4)
    expect(def.active.muSpin.toFixed(2)).toBe('4.90')
    expect(def.groundEnergyOverP).toBeCloseTo(-0.24, 12)
    expect(def.groundEnergyCm1).toBeCloseTo(-4224, 8)

    // Experimental [Fe(CN)6]^4-: Delta_o = 33,000 cm^-1, Delta_o / P = 1.875.
    const cyano = crystalFieldState(
      { fieldRatio: FE_CN_DELTA_O / PAIRING_ENERGY_FE2, electrons: 6, orbitalIndex: 2, geometryIndex: 0 },
      1,
    )
    expect(cyano.fieldRatioEq).toBeCloseTo(1.875, 12)
    expect(cyano.regime).toBe('low')
    expect(cyano.active.notation).toBe('t2g^6 eg^0')
    expect(cyano.active.unpaired).toBe(0)
    expect(cyano.active.muSpin).toBe(0)
    expect(cyano.active.cfseCoeffDelta).toBeCloseTo(-2.4, 12)
    expect(cyano.active.extraPairs).toBe(2)
    expect(cyano.groundEnergyOverP).toBeCloseTo(-2.5, 12)
    expect(cyano.groundEnergyCm1).toBeCloseTo(-44000, 8)

    // Slider max Delta_o / P = 2.2: diamagnetic low-spin d^6.
    const atMax = crystalFieldState({ fieldRatio: 2.2, electrons: 6, orbitalIndex: 0, geometryIndex: 0 }, 1)
    expect(atMax.regime).toBe('low')
    expect(atMax.active.unpaired).toBe(0)
    expect(atMax.active.muSpin).toBe(0)
    expect(atMax.groundEnergyOverP).toBeCloseTo(-3.28, 12)
    expect(atMax.groundEnergyCm1).toBeCloseTo(-57728, 8)
  })

  it('places the exact spin crossover at Delta_o / P = 1.0 for O_h d^4..d^7 and at 2.25 for T_d d^3..d^6', () => {
    for (let n = 1; n <= 9; n++) {
      const xOh = crossoverDeltaOOverP('oh', n)
      if (n >= 4 && n <= 7) {
        expect(xOh).toBe(1)
        const hs = spinConfiguration('oh', n, 'high')
        const ls = spinConfiguration('oh', n, 'low')
        // Exact energy degeneracy at Delta_o / P = 1.0.
        expect(totalEnergyOverP(hs, 1.0)).toBeCloseTo(totalEnergyOverP(ls, 1.0), 12)
        expect(totalEnergyOverP(hs, 0.99)).toBeLessThan(totalEnergyOverP(ls, 0.99))
        expect(totalEnergyOverP(ls, 1.01)).toBeLessThan(totalEnergyOverP(hs, 1.01))
      } else {
        expect(xOh).toBeNull()
      }

      const xTd = crossoverDeltaOOverP('td', n)
      if (n >= 3 && n <= 6) {
        expect(xTd).toBeCloseTo(2.25, 12)
        const hs = spinConfiguration('td', n, 'high')
        const ls = spinConfiguration('td', n, 'low')
        expect(totalEnergyOverP(hs, 2.25)).toBeCloseTo(totalEnergyOverP(ls, 2.25), 12)
        // Even at slider max Delta_o / P = 2.2, T_d stays high spin because Delta_t / P = 0.978 < 1.
        const tdAtMax = crystalFieldState({ fieldRatio: 2.2, electrons: n, orbitalIndex: 0, geometryIndex: 1 }, 1)
        expect(tdAtMax.regime).toBe('high')
      } else {
        expect(xTd).toBeNull()
      }
    }

    // Half-filled high-spin d^5 has zero CFSE in both O_h and T_d (spherically symmetric shell).
    const d5Oh = crystalFieldState({ fieldRatio: 0.6, electrons: 5, orbitalIndex: 1, geometryIndex: 0 }, 1)
    const d5Td = crystalFieldState({ fieldRatio: 1.875, electrons: 5, orbitalIndex: 1, geometryIndex: 1 }, 1)
    expect(d5Oh.active.unpaired).toBe(5)
    expect(d5Oh.active.muSpin).toBeCloseTo(Math.sqrt(35), 12)
    expect(d5Oh.groundEnergyOverP).toBeCloseTo(0, 14)
    expect(d5Td.groundEnergyOverP).toBeCloseTo(0, 14)

    // Spin-only moments for u = 0..5.
    const expectedMu = [0, Math.sqrt(3), Math.sqrt(8), Math.sqrt(15), Math.sqrt(24), Math.sqrt(35)]
    expectedMu.forEach((mu, u) => expect(spinOnlyMoment(u)).toBeCloseTo(mu, 14))
  })

  it('follows the inverse-fifth-power bond-stretch law (a/R)^5 and flips [Fe(CN)6]^4- back to high-spin at 15% stretch', () => {
    // Finite-difference check of d ln(Delta)/dR = -5/R.
    const f = 0.6
    const h = 1e-5
    const r = approachRadiusRatio(f)
    const dR = approachRadiusRatio(f + h) - approachRadiusRatio(f - h)
    const dLnScale = Math.log(approachFieldScale(f + h)) - Math.log(approachFieldScale(f - h))
    expect(dLnScale / dR).toBeCloseTo(-5 / r, 7)

    // At f = 0.7 (R = 1.15 a), (1/1.15)^5 = 0.4972 so [Fe(CN)6]^4- drops to Delta_eff/P = 0.932 < 1 (high spin!).
    const stretched = crystalFieldState({ fieldRatio: 1.875, electrons: 6, orbitalIndex: 2, geometryIndex: 0 }, 0.7)
    expect(stretched.approachRadius).toBeCloseTo(1.15, 12)
    expect(stretched.approachScale).toBeCloseTo(1.15 ** -5, 12)
    expect(stretched.deltaEffOverP).toBeCloseTo(1.875 * 1.15 ** -5, 12)
    expect(stretched.deltaEffOverP).toBeLessThan(1)
    expect(stretched.regime).toBe('high')
    expect(stretched.active.unpaired).toBe(4)

    // Exact bond-stretch crossover threshold for [Fe(CN)6]^4-: R/a = 1.875^(1/5) = 1.13397...
    const rFlip = 1.875 ** 0.2
    expect(rFlip).toBeCloseTo(1.134, 3)
    const fFlip = (1.5 - rFlip) / 0.5
    expect(crystalFieldState({ fieldRatio: 1.875, electrons: 6, orbitalIndex: 2, geometryIndex: 0 }, fFlip - 0.002).regime).toBe('high')
    expect(crystalFieldState({ fieldRatio: 1.875, electrons: 6, orbitalIndex: 2, geometryIndex: 0 }, fFlip + 0.002).regime).toBe('low')

    // Caching returns the identical reference on repeated queries.
    const a = crystalFieldState({ fieldRatio: 0.6, electrons: 6, orbitalIndex: 0, geometryIndex: 0 }, 1)
    const b = crystalFieldState({ fieldRatio: 0.6, electrons: 6, orbitalIndex: 0, geometryIndex: 0 }, 1)
    expect(a).toBe(b)

    // Direct XYZ consistency with spherical (theta, phi) form.
    for (const id of ORBITAL_IDS) {
      const th = 1.12, ph = 0.73
      expect(realDOrbital(id, th, ph)).toBeCloseTo(
        realDOrbitalXYZ(id, Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)),
        14,
      )
    }
  })
})
