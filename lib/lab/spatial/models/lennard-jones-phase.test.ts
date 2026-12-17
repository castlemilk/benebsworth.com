import { describe, expect, it } from 'vitest'
import {
  ARGON_EPS_OVER_KB, ARGON_SIGMA_ANGSTROM, BOYLE_TEMPERATURE, CUBOCTAHEDRON_EDGES, FCC_CAGE_INSTABILITY_R,
  FCC_COHESIVE_U0, FCC_EQUILIBRIUM_R, FCC_SITES, FCC_SPINODAL_R, FULL_FCC_SUMS, PAIR_INFLECTION_R, PAIR_MIN_R,
  START_FRACTION, bulkModulus, cohesiveDerivative, cohesiveEnergy, computeFccLatticeSums, crystalPressure,
  einsteinStiffness, pairCurvature, pairForce, pairPotential, phaseState, secondVirial, secondVirialBreakdown,
  secondVirialCurve, secondVirialSeries, thermalDisplacement,
} from './lennard-jones-phase'

const TAU = 2 * Math.PI

describe('Lennard-Jones 12-6 pair potential and derivatives', () => {
  it('vanishes at r = σ, reaches −ε at r₀ = 2^(1/6)σ, and turns at the inflection point', () => {
    expect(pairPotential(1)).toBeCloseTo(0, 12)
    expect(PAIR_MIN_R).toBeCloseTo(1.1224620483, 9)
    expect(pairPotential(PAIR_MIN_R)).toBeCloseTo(-1, 12)
    expect(Math.abs(pairForce(PAIR_MIN_R))).toBeLessThan(1e-12)
    expect(pairForce(1.09)).toBeGreaterThan(0)
    expect(pairForce(1.2)).toBeLessThan(0)
    expect(PAIR_INFLECTION_R).toBeCloseTo(1.244455, 6)
    expect(Math.abs(pairCurvature(PAIR_INFLECTION_R))).toBeLessThan(1e-11)
    expect(pairCurvature(PAIR_MIN_R)).toBeCloseTo(72 * Math.pow(2, -1 / 3), 10)
  })

  it('agrees with central finite differences for force and curvature across [0.92, 2.2]', () => {
    const h = 1e-5
    for (const r of [0.92, 1.0, 1.09, 1.122462, 1.35, 1.6, 2.2]) {
      const fNum = -(pairPotential(r + h) - pairPotential(r - h)) / (2 * h)
      const kNum = (pairPotential(r + h) - 2 * pairPotential(r) + pairPotential(r - h)) / (h * h)
      expect(pairForce(r)).toBeCloseTo(fNum, 6)
      expect(Math.abs(pairCurvature(r) - kNum)).toBeLessThan(1e-4 * Math.max(1, Math.abs(pairCurvature(r))))
    }
  })
})

describe('FCC cluster geometry and exact lattice sums', () => {
  it('enumerates exactly 42 neighbours across shells 1 (12), 2 (6), and 3 (24) with 24 cuboctahedron edges', () => {
    expect(FCC_SITES).toHaveLength(42)
    const s1 = FCC_SITES.filter(s => s.shell === 1)
    const s2 = FCC_SITES.filter(s => s.shell === 2)
    const s3 = FCC_SITES.filter(s => s.shell === 3)
    expect(s1).toHaveLength(12)
    expect(s2).toHaveLength(6)
    expect(s3).toHaveLength(24)
    for (const site of FCC_SITES) {
      const [i, j, k] = site.integer
      expect(Math.abs((i + j + k) % 2)).toBe(0)
      expect(Math.hypot(...site.unit)).toBeCloseTo(site.radiusRatio, 12)
    }
    expect(CUBOCTAHEDRON_EDGES).toHaveLength(24)
    for (const [a, b] of CUBOCTAHEDRON_EDGES) {
      const u = FCC_SITES[a].unit
      const v = FCC_SITES[b].unit
      expect(Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])).toBeCloseTo(1, 12)
    }
  })

  it('reproduces the exact Lennard-Jones & Ingham (1925) FCC sums and inward contraction', () => {
    // Classic FCC lattice sums: A₁₂ = 12.1318802..., A₆ = 14.4539210...
    expect(FULL_FCC_SUMS.a12).toBeCloseTo(12.1318802, 6)
    expect(FULL_FCC_SUMS.a6).toBeCloseTo(14.453921, 5)
    expect(FCC_EQUILIBRIUM_R).toBeCloseTo(1.090173, 5)
    expect(FCC_COHESIVE_U0).toBeCloseTo(-8.6102, 4)

    // Inward contraction from two-atom minimum r₀ = 1.122462 to r_eq = 1.090173 is 2.88%.
    const contractionPct = (1 - FCC_EQUILIBRIUM_R / PAIR_MIN_R) * 100
    expect(contractionPct).toBeCloseTo(2.88, 2)

    // Distant shells deepen binding from −6.000 ε (1st shell) to −8.610 ε (full FCC): +43.5% deeper, 30.3% of total.
    expect((Math.abs(FCC_COHESIVE_U0) / 6 - 1) * 100).toBeCloseTo(43.5, 1)
    expect(((Math.abs(FCC_COHESIVE_U0) - 6) / Math.abs(FCC_COHESIVE_U0)) * 100).toBeCloseTo(30.3, 1)

    // Shell-by-shell convergence check.
    const [shell1, shell2, shell3] = FULL_FCC_SUMS.shells
    expect(shell1).toMatchObject({ shell: 1, m: 1, count: 12 })
    expect(shell1.a12).toBeCloseTo(12, 12)
    expect(shell1.a6).toBeCloseTo(12, 12)
    expect(shell1.rEq).toBeCloseTo(PAIR_MIN_R, 10)
    expect(shell1.u0).toBeCloseTo(-6, 10)

    expect(shell2).toMatchObject({ shell: 2, m: 2, count: 6 })
    expect(shell2.a12).toBeCloseTo(12.09375, 10)
    expect(shell2.a6).toBeCloseTo(12.75, 10)
    expect(shell2.rEq).toBeCloseTo(1.11262, 5)
    expect(shell2.u0).toBeCloseTo(-6.72093, 4)

    expect(shell3).toMatchObject({ shell: 3, m: 3, count: 24 })
    expect(shell3.a12).toBeCloseTo(12.126672, 6)
    expect(shell3.a6).toBeCloseTo(13.638889, 6)
    expect(shell3.rEq).toBeCloseTo(1.100691, 5)
    expect(shell3.u0).toBeCloseTo(-7.66984, 4)

    // Cutoff independence once continuum tail is included.
    const small = computeFccLatticeSums(12)
    const medium = computeFccLatticeSums(20)
    expect(Math.abs(small.a6 - FULL_FCC_SUMS.a6)).toBeLessThan(1e-4)
    expect(Math.abs(medium.a6 - FULL_FCC_SUMS.a6)).toBeLessThan(1e-5)
    expect(Math.abs(small.a12 - FULL_FCC_SUMS.a12)).toBeLessThan(1e-7)
  })

  it('satisfies thermodynamic pressure, bulk modulus, and hydrostatic virial force balance', () => {
    const { a12, a6 } = FULL_FCC_SUMS
    expect(Math.abs(cohesiveDerivative(FCC_EQUILIBRIUM_R, a12, a6))).toBeLessThan(1e-11)
    expect(Math.abs(crystalPressure(FCC_EQUILIBRIUM_R, a12, a6))).toBeLessThan(1e-11)

    // P = −du/dv and B = −v dP/dv verified by central finite differences in spacing r.
    const h = 1e-5
    for (const r of [0.96, 1.05, 1.090173, 1.15, 1.35, 1.6]) {
      const vPlus = Math.pow(r + h, 3) * Math.SQRT1_2
      const vMinus = Math.pow(r - h, 3) * Math.SQRT1_2
      const vMid = Math.pow(r, 3) * Math.SQRT1_2
      const pNum = -(cohesiveEnergy(r + h, a12, a6) - cohesiveEnergy(r - h, a12, a6)) / (vPlus - vMinus)
      const bNum = -vMid * (crystalPressure(r + h, a12, a6) - crystalPressure(r - h, a12, a6)) / (vPlus - vMinus)
      expect(crystalPressure(r, a12, a6)).toBeCloseTo(pNum, 4)
      expect(Math.abs(bulkModulus(r, a12, a6) - bNum)).toBeLessThan(1e-3 * Math.max(1, Math.abs(bulkModulus(r, a12, a6))))
    }

    // Bulk spinodal: B*(r_spin) = 0 at r_spin = 1.18705 σ, and B*(r_eq) ≈ 75.185 ε/σ³.
    expect(FCC_SPINODAL_R).toBeCloseTo(1.187053, 5)
    expect(Math.abs(bulkModulus(FCC_SPINODAL_R, a12, a6))).toBeLessThan(1e-10)
    expect(bulkModulus(FCC_EQUILIBRIUM_R, a12, a6)).toBeCloseTo(75.1851, 3)

    // At FCC equilibrium, every 1st-shell bond pushes outward while 2nd and 3rd shells pull inward!
    const f1 = pairForce(FCC_EQUILIBRIUM_R)
    const f2 = pairForce(FCC_EQUILIBRIUM_R * Math.SQRT2)
    const f3 = pairForce(FCC_EQUILIBRIUM_R * Math.sqrt(3))
    expect(f1).toBeCloseTo(2.5101, 3)
    expect(f2).toBeCloseTo(-0.9865, 3)
    expect(f3).toBeCloseTo(-0.2681, 3)
    // Virial identity: Σ r_j F*(r_j) = 0 at equilibrium, so 12·r·F₁ cancels the entire outer lattice.
    const virial1 = 12 * 1 * f1
    const virial23 = 6 * Math.SQRT2 * f2 + 24 * Math.sqrt(3) * f3
    expect(virial1).toBeCloseTo(30.121, 2)
    expect(virial23).toBeLessThan(0)
    expect(virial1 + virial23).toBeGreaterThan(0) // Shells 4+ supply the remaining −10.61 inward pull.
  })
})

describe('Einstein harmonic cage stiffness and thermal orbit', () => {
  it('matches the finite-difference 3D Laplacian on the 42-atom cluster and stiffens by 64.9% over 1st shell', () => {
    const r = FCC_EQUILIBRIUM_R
    const eps = 1e-4
    const clusterPotential = (ux: number, uy: number, uz: number) =>
      FCC_SITES.reduce((acc, site) => {
        const dx = site.unit[0] * r - ux
        const dy = site.unit[1] * r - uy
        const dz = site.unit[2] * r - uz
        return acc + pairPotential(Math.hypot(dx, dy, dz))
      }, 0)
    const u0 = clusterPotential(0, 0, 0)
    const kxx = (clusterPotential(eps, 0, 0) - 2 * u0 + clusterPotential(-eps, 0, 0)) / (eps * eps)
    const kyy = (clusterPotential(0, eps, 0) - 2 * u0 + clusterPotential(0, -eps, 0)) / (eps * eps)
    const kzz = (clusterPotential(0, 0, eps) - 2 * u0 + clusterPotential(0, 0, -eps)) / (eps * eps)
    // Cubic symmetry: all three diagonal Hessian entries are identical.
    expect(kxx).toBeCloseTo(kyy, 4)
    expect(kxx).toBeCloseTo(kzz, 4)
    // Exact analytic Einstein stiffness for shells 1–3 only:
    const a14Three = 12 + 6 / Math.pow(2, 7) + 24 / Math.pow(3, 7)
    const a8Three = 12 + 6 / Math.pow(2, 4) + 24 / Math.pow(3, 4)
    expect(kxx).toBeCloseTo(einsteinStiffness(r, a14Three, a8Three), 2)

    // Full FCC stiffness at r_eq vs 1st-shell stiffness at r₀.
    const kFull = einsteinStiffness(FCC_EQUILIBRIUM_R, FULL_FCC_SUMS.a14, FULL_FCC_SUMS.a8)
    const kFirst = einsteinStiffness(PAIR_MIN_R, 12, 12)
    expect(kFull).toBeCloseTo(377.04, 1)
    expect(kFirst).toBeCloseTo(228.59, 1)
    expect((kFull / kFirst - 1) * 100).toBeCloseTo(64.9, 1)
    expect(FCC_CAGE_INSTABILITY_R).toBeCloseTo(1.2674, 4)
    expect(Math.abs(einsteinStiffness(FCC_CAGE_INSTABILITY_R, FULL_FCC_SUMS.a14, FULL_FCC_SUMS.a8))).toBeLessThan(1e-9)
  })

  it('gives an exact cycle-RMS displacement equal to visualUrms for the reference atom', () => {
    const n = 256
    const target = 0.097
    let meanSq = 0
    for (let i = 0; i < n; i++) {
      const u = thermalDisplacement(0, [0, 0, 0], (TAU * i) / n, target, false)
      meanSq += u[0] * u[0] + u[1] * u[1] + u[2] * u[2]
    }
    expect(Math.sqrt(meanSq / n)).toBeCloseTo(target, 12)
  })
})

describe('Second virial coefficient B₂*(T*) and Boyle temperature', () => {
  it('agrees with the exact Lennard-Jones (1924) Gamma-function series to < 1e-8 across T* ∈ [0.5, 10]', () => {
    for (const t of [0.5, 0.7, 1.0, 1.2, 1.5, 2.0, 3.0, 3.417928, 4.0, 5.0, 10.0]) {
      const quad = secondVirial(t)
      const series = secondVirialSeries(t)
      expect(Math.abs(quad - series)).toBeLessThan(1e-8)
    }
  })

  it('matches Hirschfelder-Curtiss-Bird benchmarks and exact Boyle temperature T_B* = 3.4179', () => {
    const b0 = (2 * Math.PI) / 3
    expect(secondVirial(1.0) / b0).toBeCloseTo(-2.538081, 5)
    expect(secondVirial(2.0) / b0).toBeCloseTo(-0.627625, 5)
    expect(secondVirial(5.0) / b0).toBeCloseTo(0.243344, 5)

    expect(BOYLE_TEMPERATURE).toBeCloseTo(3.417928, 5)
    expect(Math.abs(secondVirial(BOYLE_TEMPERATURE))).toBeLessThan(1e-11)

    // At Boyle temperature, repulsive core (+1.752 σ³) cancels attractive tail (−1.752 σ³).
    const atBoyle = secondVirialBreakdown(BOYLE_TEMPERATURE)
    expect(atBoyle.repulsive).toBeCloseTo(1.7516, 3)
    expect(atBoyle.attractive).toBeCloseTo(-1.7516, 3)
    expect(Math.abs(atBoyle.total)).toBeLessThan(1e-11)

    // Worked essay values.
    expect(secondVirial(0.5)).toBeCloseTo(-18.2636, 3)
    expect(secondVirial(0.7)).toBeCloseTo(-9.8647, 3)
    expect(secondVirial(1.2)).toBeCloseTo(-3.8452, 3)
    expect(secondVirial(3.42)).toBeCloseTo(0.001, 3)
    expect(secondVirial(5.0)).toBeCloseTo(0.5097, 3)

    // Argon physical benchmarks (σ = 3.405 Å, ε/k_B = 119.8 K).
    expect(FCC_EQUILIBRIUM_R * ARGON_SIGMA_ANGSTROM).toBeCloseTo(3.712, 3)
    expect(BOYLE_TEMPERATURE * ARGON_EPS_OVER_KB).toBeCloseTo(409.5, 1)
    const gasConstantKj = 8.314462618e-3
    expect(Math.abs(FCC_COHESIVE_U0) * ARGON_EPS_OVER_KB * gasConstantKj).toBeCloseTo(8.58, 2)

    expect(secondVirialCurve().length).toBe(91)
  })
})

describe('Cached phaseState for the Lab', () => {
  it('caches frame calculations and reports consistent values across shell modes and slider extremes', () => {
    const def = phaseState({ spacing: 1.09, temperature: 1.2, shells: 2 }, START_FRACTION)
    expect(phaseState({ spacing: 1.09, temperature: 1.2, shells: 2 }, START_FRACTION)).toBe(def)
    expect(def.energy).toBeCloseTo(-8.6102, 4)
    expect(def.pairForce1).toBeCloseTo(2.5278, 3)
    expect(def.pairForce2).toBeCloseTo(-0.9875, 3)
    expect(def.virial.total).toBeCloseTo(-3.8452, 3)
    expect(def.cageStable).toBe(true)

    const stretched = phaseState({ spacing: 1.6, temperature: 1.2, shells: 2 }, START_FRACTION)
    expect(stretched.energy).toBeCloseTo(-1.6368, 4)
    expect(stretched.pairForce1).toBeLessThan(0)
    expect(stretched.pressure).toBeLessThan(0)
    expect(stretched.cageStable).toBe(false)
    expect(stretched.visualUrms).toBeLessThanOrEqual(0.22)

    const compressed = phaseState({ spacing: 0.96, temperature: 1.2, shells: 2 }, START_FRACTION)
    expect(compressed.energy).toBeCloseTo(2.67, 3)
    expect(compressed.pressure).toBeGreaterThan(0)

    const firstShell = phaseState({ spacing: 1.122, temperature: 1.2, shells: 1 }, START_FRACTION)
    expect(firstShell.energy).toBeCloseTo(-6.0, 3)
    expect(firstShell.rEq).toBeCloseTo(PAIR_MIN_R, 6)

    const pairOnly = phaseState({ spacing: 1.122, temperature: 0.7, shells: 0 }, START_FRACTION)
    expect(pairOnly.energy).toBeCloseTo(-1.0, 3)
    expect(pairOnly.virial.total).toBeCloseTo(-9.8647, 3)
  })
})
