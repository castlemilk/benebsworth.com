import { describe, expect, it } from 'vitest'
import {
  RING_SIZES,
  TAU,
  applyCyclicAdjacency,
  buildRingSpectrum,
  continuousWaveValue,
  coulsonBondOrders,
  cyclicAdjacencyMatrix,
  cyclicEigenResidual,
  cyclicEigenvalue,
  fillSpectrumEnergy,
  huckelState,
  jacobiEigenvalues,
  linearAdjacencyMatrix,
  linearChainEigenvalues,
  localisedEigenvalues,
  nodalPlaneAngles,
  ringStability,
  stationaryEigenvector,
} from './huckel-benzene'

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0)

describe('cyclic Hückel eigenproblem and orthonormality', () => {
  it('verifies Hc = Ec by direct cyclic matrix-vector multiplication for every n = 3..8, every orbital and every phase', () => {
    for (const n of RING_SIZES) {
      for (let k = 0; k < n; k++) {
        for (const phase of [0, 0.37, Math.PI / 4, Math.PI / 2, 2.31, Math.PI, 5.1]) {
          const { x, vector, m } = stationaryEigenvector(n, k, phase)
          expect(x).toBeCloseTo(2 * Math.cos((TAU * m) / n), 13)
          expect(Math.hypot(...vector)).toBeCloseTo(1, 13)
          const ac = applyCyclicAdjacency(vector)
          for (let j = 0; j < n; j++) {
            expect(ac[j]).toBeCloseTo(x * vector[j], 12)
          }
          expect(cyclicEigenResidual(vector, x)).toBeLessThan(1e-13)
        }
      }
    }
  })

  it('produces a complete real orthonormal eigenbasis C^T C = I_n = C C^T for every n = 3..8', () => {
    for (const n of RING_SIZES) {
      const basis = Array.from({ length: n }, (_, k) => stationaryEigenvector(n, k, 0).vector)
      for (let a = 0; a < n; a++) {
        for (let b = 0; b < n; b++) {
          expect(dot(basis[a], basis[b])).toBeCloseTo(a === b ? 1 : 0, 12)
        }
      }
      // Completeness: Σ_k c_{k,i} c_{k,j} = δ_{ij}.
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const sum = basis.reduce((acc, vec) => acc + vec[i] * vec[j], 0)
          expect(sum).toBeCloseTo(i === j ? 1 : 0, 12)
        }
      }
    }
  })

  it('agrees with an independent numerical Jacobi eigensolver on both cyclic A_n and linear P_n matrices', () => {
    for (const n of RING_SIZES) {
      const A = cyclicAdjacencyMatrix(n)
      const numericCyclic = jacobiEigenvalues(A)
      const analyticCyclic = Array.from({ length: n }, (_, k) => stationaryEigenvector(n, k, 0).x)
      expect(numericCyclic).toHaveLength(n)
      for (let k = 0; k < n; k++) {
        expect(analyticCyclic[k]).toBeCloseTo(numericCyclic[k], 11)
      }
      // Spectral trace invariants: Tr(A_n) = 0, Tr(A_n^2) = 2n (each carbon has degree 2).
      expect(analyticCyclic.reduce((s, v) => s + v, 0)).toBeCloseTo(0, 12)
      expect(analyticCyclic.reduce((s, v) => s + v * v, 0)).toBeCloseTo(2 * n, 12)

      const P = linearAdjacencyMatrix(n)
      const numericLinear = jacobiEigenvalues(P)
      const analyticLinear = linearChainEigenvalues(n)
      expect(numericLinear).toHaveLength(n)
      for (let r = 0; r < n; r++) {
        expect(analyticLinear[r]).toBeCloseTo(numericLinear[r], 11)
      }
      // Spectral trace invariants for path graph P_n: Tr(P_n) = 0, Tr(P_n^2) = 2(n − 1).
      expect(analyticLinear.reduce((s, v) => s + v, 0)).toBeCloseTo(0, 12)
      expect(analyticLinear.reduce((s, v) => s + v * v, 0)).toBeCloseTo(2 * (n - 1), 12)
    }
  })

  it('matches continuous angular wave u(θ, φ) to discrete coefficients and vanishes on every nodal plane', () => {
    for (const n of RING_SIZES) {
      for (let k = 0; k < n; k++) {
        for (const fraction of [0, 0.17, 0.25, 0.5, 0.83]) {
          const state = huckelState({ n, orbital: k, charge: 0 }, fraction)
          for (let j = 0; j < n; j++) {
            const theta = (TAU * j) / n
            expect(continuousWaveValue(n, k, theta, state.phase)).toBeCloseTo(state.coefficients[j], 12)
          }
          const planes = nodalPlaneAngles(n, k, state.phase)
          expect(planes).toHaveLength(state.active.m)
          for (const angle of planes) {
            expect(angle).toBeGreaterThanOrEqual(0)
            expect(angle).toBeLessThan(Math.PI)
            expect(Math.abs(continuousWaveValue(n, k, angle, state.phase))).toBeLessThan(1e-12)
            expect(Math.abs(continuousWaveValue(n, k, angle + Math.PI, state.phase))).toBeLessThan(1e-12)
          }
        }
      }
    }
  })
})

describe('worked chemistry numbers, Hund filling and aromaticity', () => {
  it('reproduces benzene (n = 6, 6π) exactly: E_π = 6α + 8β, DE = +2.000β, +1.012β over hexatriene', () => {
    const s = huckelState({ n: 6, orbital: 1, charge: 0 }, 0)
    expect(s.speciesName).toBe('Benzene')
    expect(s.formula).toBe('C₆H₆')
    expect(s.electrons).toBe(6)
    expect(s.classification).toBe('aromatic')
    expect(s.closedShell).toBe(true)
    expect(s.unpaired).toBe(0)
    expect(s.bCyclic).toBeCloseTo(8, 12)
    expect(s.bLocalised).toBeCloseTo(6, 12)
    expect(s.deLocalised).toBeCloseTo(2, 12)
    expect(s.bLinear).toBeCloseTo(6.9879184, 6)
    expect(s.deLinear).toBeCloseTo(1.0120816, 6)
    expect(s.deLinear.toFixed(3)).toBe('1.012')
    expect(s.homoLumoGap).toBeCloseTo(2, 12)
    expect(s.piBondOrder).toBeCloseTo(2 / 3, 12)
    expect(s.active.x).toBeCloseTo(1, 12)

    // Canonical e_1g HOMO coefficients at φ = 0 (bond-bisecting node) and φ = π/2 (atom-piercing node).
    const invSqrt3 = 1 / Math.sqrt(3)
    expect(s.coefficients[0]).toBeCloseTo(invSqrt3, 12)
    expect(s.coefficients[1]).toBeCloseTo(invSqrt3 / 2, 12)
    expect(s.coefficients[2]).toBeCloseTo(-invSqrt3 / 2, 12)
    expect(s.coefficients[3]).toBeCloseTo(-invSqrt3, 12)

    const s90 = huckelState({ n: 6, orbital: 1, charge: 0 }, 0.25)
    expect(s90.coefficients[0]).toBeCloseTo(0, 12)
    expect(s90.coefficients[1]).toBeCloseTo(0.5, 12)
    expect(s90.coefficients[2]).toBeCloseTo(0.5, 12)
    expect(s90.coefficients[3]).toBeCloseTo(0, 12)
    expect(s90.coefficients[4]).toBeCloseTo(-0.5, 12)
    expect(s90.coefficients[5]).toBeCloseTo(-0.5, 12)
    expect(s90.eigenResidual).toBeLessThan(1e-13)
  })

  it('reproduces cyclobutadiene (n = 4, 4π) exactly: E_π = 4α + 4β, 0.000β vs ethylenes, −0.472β below butadiene', () => {
    const s = huckelState({ n: 4, orbital: 1, charge: 0 }, 0)
    expect(s.speciesName).toBe('Cyclobutadiene')
    expect(s.formula).toBe('C₄H₄')
    expect(s.electrons).toBe(4)
    expect(s.classification).toBe('antiaromatic')
    expect(s.closedShell).toBe(false)
    expect(s.unpaired).toBe(2)
    expect(s.homoLumoGap).toBe(0)
    expect(s.bCyclic).toBeCloseTo(4, 12)
    expect(s.bLocalised).toBeCloseTo(4, 12)
    expect(s.deLocalised).toBeCloseTo(0, 12)
    // Linear 1,3-butadiene has exact B_lin = 4 cos(π/5) + 4 cos(2π/5) = 2√5 ≈ 4.472136.
    expect(s.bLinear).toBeCloseTo(2 * Math.sqrt(5), 12)
    expect(s.deLinear).toBeCloseTo(4 - 2 * Math.sqrt(5), 12)
    expect(s.deLinear.toFixed(3)).toBe('-0.472')
    // Nonbonding SOMO pair carries one parallel-spin electron in each degenerate orbital (Hund's rule).
    expect(s.orbitals[1].x).toBe(0)
    expect(s.orbitals[2].x).toBe(0)
    expect(s.orbitals[1].occupation).toBe(1)
    expect(s.orbitals[2].occupation).toBe(1)
    expect(s.orbitals[1].spins).toBe('up')
    expect(s.orbitals[2].spins).toBe('up')
    expect(s.piBondOrder).toBeCloseTo(0.5, 12)
  })

  it('confirms ionic 4k+2 aromatics (C₅H₅⁻, C₃H₃⁺, C₇H₇⁺) and planar 4k antiaromatics (C₈H₈, C₅H₅⁺)', () => {
    // Cyclopentadienyl anion: n = 5, q = −1, 6π electrons (aromatic).
    const cpAnion = ringStability(5, -1)
    expect(cpAnion.electrons).toBe(6)
    expect(cpAnion.classification).toBe('aromatic')
    expect(cpAnion.unpaired).toBe(0)
    expect(cpAnion.bCyclic).toBeCloseTo(2 + 2 * Math.sqrt(5), 12)
    expect(cpAnion.deLocalised).toBeCloseTo(2 * Math.sqrt(5) - 2, 12)
    expect(cpAnion.deLinear).toBeCloseTo(2 * Math.sqrt(5) - 2 * Math.sqrt(3), 12)
    expect(cpAnion.deLinear.toFixed(3)).toBe('1.008')
    expect(cpAnion.homoLumoGap).toBeCloseTo(Math.sqrt(5), 12)

    // Cyclopentadienyl cation: n = 5, q = +1, 4π electrons (antiaromatic triplet).
    const cpCation = ringStability(5, 1)
    expect(cpCation.electrons).toBe(4)
    expect(cpCation.classification).toBe('antiaromatic')
    expect(cpCation.unpaired).toBe(2)
    expect(cpCation.deLinear).toBeLessThan(-0.2)
    expect(cpCation.deLinear.toFixed(3)).toBe('-0.228')

    // Cyclopropenyl cation: n = 3, q = +1, 2π electrons (smallest Hückel aromatic, k = 0).
    const c3Cat = ringStability(3, 1)
    expect(c3Cat.electrons).toBe(2)
    expect(c3Cat.classification).toBe('aromatic')
    expect(c3Cat.bCyclic).toBeCloseTo(4, 12)
    expect(c3Cat.deLocalised).toBeCloseTo(2, 12)
    expect(c3Cat.deLinear).toBeCloseTo(4 - 2 * Math.SQRT2, 12)
    expect(c3Cat.homoLumoGap).toBeCloseTo(3, 12)

    // Tropylium cation: n = 7, q = +1, 6π electrons (aromatic).
    const tropylium = ringStability(7, 1)
    expect(tropylium.electrons).toBe(6)
    expect(tropylium.classification).toBe('aromatic')
    expect(tropylium.bCyclic).toBeCloseTo(4 + 8 * Math.cos(TAU / 7), 12)
    expect(tropylium.deLocalised).toBeCloseTo(2.9879184, 6)
    expect(tropylium.deLinear).toBeCloseTo(0.9332, 4)

    // Planar cyclooctatetraene: n = 8, q = 0, 8π electrons (antiaromatic triplet, zero gap).
    const cot = ringStability(8, 0)
    expect(cot.electrons).toBe(8)
    expect(cot.classification).toBe('antiaromatic')
    expect(cot.unpaired).toBe(2)
    expect(cot.homoLumoGap).toBe(0)
    expect(cot.bCyclic).toBeCloseTo(4 + 4 * Math.SQRT2, 12)
    expect(cot.deLocalised).toBeCloseTo(4 * Math.SQRT2 - 4, 12)
    expect(cot.deLinear).toBeCloseTo(0.1393, 4)
  })

  it('satisfies the Coulson bond-order energy identity Σ_j 2 p_{j,j+1} = B_cyc across every ring and charge', () => {
    for (const n of RING_SIZES) {
      for (const charge of [-1, 0, 1]) {
        const electrons = n - charge
        const spec = buildRingSpectrum(n, electrons)
        const orders = coulsonBondOrders(spec.orbitals)
        const energyFromOrders = orders.reduce((sum, p) => sum + 2 * p, 0)
        expect(energyFromOrders).toBeCloseTo(spec.bCyclic, 12)
        // Closed-shell (4k+2) and symmetrically half-filled (4k) rings have uniform bond orders on every bond!
        if (electrons % 2 === 0) {
          for (const p of orders) expect(p).toBeCloseTo(spec.bCyclic / (2 * n), 12)
        }
      }
    }
  })

  it('verifies localised reference equals nβ for every neutral even ring and matches exact orbital sum', () => {
    for (const n of [4, 6, 8]) {
      expect(fillSpectrumEnergy(localisedEigenvalues(n), n)).toBeCloseTo(n, 12)
    }
    expect(cyclicEigenvalue(6, 0)).toBe(2)
    expect(cyclicEigenvalue(6, 3)).toBe(-2)
    expect(cyclicEigenvalue(4, 1)).toBe(0)
    expect(cyclicEigenvalue(8, 2)).toBe(0)
  })

  it('caches frame states by controls and fraction and cleanly clamps orbital index k to n − 1', () => {
    const a = huckelState({ n: 6, orbital: 1, charge: 0 }, 0.25)
    const b = huckelState({ n: 6, orbital: 1, charge: 0 }, 0.25)
    expect(a).toBe(b)

    const clamped = huckelState({ n: 4, orbital: 7, charge: 0 }, 0)
    expect(clamped.clampedOrbital).toBe(true)
    expect(clamped.requestedOrbital).toBe(7)
    expect(clamped.k).toBe(3)
    expect(clamped.active.x).toBeCloseTo(-2, 12)
  })
})
