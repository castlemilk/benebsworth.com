import { describe, expect, it } from 'vitest'
import {
  LINEAR_RADIUS,
  MAX_COMPRESSED_RADIUS,
  PLANTS,
  characteristicPoly,
  compressComplex,
  computeWinding,
  durandKernerRoots,
  evalOpenLoop,
  evalPoly,
  findGainCrossings,
  findPhaseCrossings,
  fractionFromOmega,
  nyquistState,
  omegaFromFraction,
  unwrappedPhaseDeg,
  type Complex,
  type PlantId,
} from './nyquist-contour'

const RAD_TO_DEG = 180 / Math.PI

/** Independent Routh-Hurwitz table count of strictly RHP roots (for non-singular tables). */
function routhRhpCount(coeffs: readonly number[]): number {
  const n = coeffs.length - 1
  const rows: number[][] = []
  const row0: number[] = []
  const row1: number[] = []
  for (let i = 0; i <= n; i += 2) row0.push(coeffs[i])
  for (let i = 1; i <= n; i += 2) row1.push(coeffs[i])
  while (row1.length < row0.length) row1.push(0)
  rows.push(row0, row1)
  for (let r = 2; r <= n; r++) {
    const prev2 = rows[r - 2]
    const prev1 = rows[r - 1]
    const pivot = prev1[0]
    const next: number[] = []
    for (let c = 0; c < prev1.length - 1; c++) {
      next.push((pivot * prev2[c + 1] - prev2[0] * prev1[c + 1]) / pivot)
    }
    next.push(0)
    rows.push(next)
  }
  let signChanges = 0
  let prevSign = Math.sign(rows[0][0])
  for (let r = 1; r <= n; r++) {
    const s = Math.sign(rows[r][0])
    if (s !== 0 && prevSign !== 0 && s !== prevSign) signChanges++
    if (s !== 0) prevSign = s
  }
  return signChanges
}

describe('open-loop plants and transfer-function algebra', () => {
  it('places every declared open-loop pole on D(s) = 0 with exact RHP count P', () => {
    for (const plant of PLANTS) {
      expect(plant.den.length).toBeGreaterThan(plant.num.length)
      for (const pole of plant.openLoopPoles) {
        const [re, im] = evalPoly(plant.den, pole)
        expect(Math.hypot(re, im)).toBeLessThan(1e-10)
      }
      const rhp = plant.openLoopPoles.filter(([re]) => re > 1e-9).length
      expect(rhp).toBe(plant.P)
    }
    expect(PLANTS[0].P).toBe(1)
    expect(PLANTS[1].P).toBe(0)
    expect(PLANTS[2].P).toBe(0)
  })

  it('obeys Hermitian conjugate symmetry L(−jω) = conj(L(jω)) across all plants', () => {
    for (const plant of PLANTS) {
      for (const omega of [0.1, 0.75, 1.5, 4.2, 18.0]) {
        const pos = evalOpenLoop(plant, 6, [0, omega])
        const neg = evalOpenLoop(plant, 6, [0, -omega])
        expect(neg[0]).toBeCloseTo(pos[0], 12)
        expect(neg[1]).toBeCloseTo(-pos[1], 12)
      }
    }
  })

  it('satisfies the exact all-pass magnitude identity |L₀(jω)| = K / √(ω² + 16) for Plant 0', () => {
    const plant = PLANTS[0]
    for (const gain of [2, 6, 14]) {
      for (const omega of [0, 0.5, 1.177, Math.SQRT2, 4.472136, 15]) {
        const [re, im] = evalOpenLoop(plant, gain, [0, omega])
        expect(Math.hypot(re, im)).toBeCloseTo(gain / Math.sqrt(omega * omega + 16), 12)
      }
    }
    // Exact real-part zero at ω = √2.
    const atRoot2 = evalOpenLoop(plant, 6, [0, Math.SQRT2])
    expect(atRoot2[0]).toBeCloseTo(0, 12)
    expect(atRoot2[1]).toBeCloseTo(-Math.SQRT2, 12)
  })

  it('matches finite-difference phase slope d∠L/dω against unwrappedPhaseDeg', () => {
    const h = 1e-6
    for (const plant of PLANTS) {
      for (const omega of [0.35, 1.2, 3.8]) {
        const p1 = evalOpenLoop(plant, 1, [0, omega - h])
        const p2 = evalOpenLoop(plant, 1, [0, omega + h])
        const dth = Math.atan2(p2[1] * p1[0] - p2[0] * p1[1], p2[0] * p1[0] + p2[1] * p1[1])
        const numericDegPerRad = (dth / (2 * h)) * RAD_TO_DEG
        const analyticDegPerRad = (unwrappedPhaseDeg(plant, omega + h) - unwrappedPhaseDeg(plant, omega - h)) / (2 * h)
        expect(analyticDegPerRad).toBeCloseTo(numericDegPerRad, 6)
      }
    }
  })
})

describe('Durand-Kerner characteristic polynomial solver and Vieta invariants', () => {
  it('converges to exact roots satisfying P_cl(r) = 0 and Vieta sum/product laws', () => {
    for (const plant of PLANTS) {
      for (const gain of [0.5, 2, 6, 10, 14]) {
        const poly = characteristicPoly(plant, gain)
        const roots = durandKernerRoots(poly)
        expect(roots).toHaveLength(poly.length - 1)
        const lead = poly[0]
        let sumRe = 0
        let sumIm = 0
        let prodRe = 1
        let prodIm = 0
        for (const r of roots) {
          const val = evalPoly(poly, r)
          expect(Math.hypot(val[0], val[1])).toBeLessThan(1e-9)
          sumRe += r[0]
          sumIm += r[1]
          const pr = prodRe * r[0] - prodIm * r[1]
          const pi = prodRe * r[1] + prodIm * r[0]
          prodRe = pr
          prodIm = pi
        }
        // Vieta: sum(roots) = −a_{n−1}/a_n, prod(roots) = (−1)^n a_0/a_n.
        expect(sumRe).toBeCloseTo(-poly[1] / lead, 10)
        expect(sumIm).toBeCloseTo(0, 10)
        const sign = (poly.length - 1) % 2 === 0 ? 1 : -1
        expect(prodRe).toBeCloseTo((sign * poly[poly.length - 1]) / lead, 9)
        expect(prodIm).toBeCloseTo(0, 9)
      }
    }
  })
})

describe('Cauchy argument principle Z = P + N verified independently against roots and Routh-Hurwitz', () => {
  it('verifies Z_nyquist = P + N === Z_roots === Z_routh across the full gain range for all three plants', () => {
    const gains = [0.5, 0.75, 1.0, 1.75, 2.0, 3.0, 3.5, 4.5, 5.5, 6.0, 7.5, 8.25, 9.5, 11.0, 12.0, 14.0]
    for (const plantId of [0, 1, 2] as PlantId[]) {
      for (const gain of gains) {
        const state = nyquistState({ gain, plant: plantId }, 0.65)
        expect(state.marginal).toBe(false)
        expect(Math.abs(state.windingRaw - state.N)).toBeLessThan(1e-4)
        expect(state.ZNyquist).toBe(state.P + state.N)
        expect(state.ZNyquist).toBe(state.ZRoots)
        expect(state.ZRoots).toBe(routhRhpCount(characteristicPoly(state.plant, gain)))
      }
    }
  })

  it('detects exact marginal stability at K = 4 (Plant 0) and K = 8 (Plant 2)', () => {
    const m0 = nyquistState({ gain: 4, plant: 0 }, 0.5)
    expect(m0.marginal).toBe(true)
    expect(m0.stable).toBe(false)
    expect(m0.imagAxisPoles).toBe(1)
    expect(m0.closedLoopPoles[0][0]).toBeCloseTo(0, 12)
    expect(m0.closedLoopPoles[1][0]).toBeCloseTo(-7, 12)
    expect(m0.vectorMargin).toBeLessThan(1e-9)

    const m2 = nyquistState({ gain: 8, plant: 2 }, 0.65)
    expect(m2.marginal).toBe(true)
    expect(m2.stable).toBe(false)
    expect(m2.imagAxisPoles).toBe(2)
    expect(m2.vectorMargin).toBeLessThan(1e-7)
    // Exact roots at K = 8: s = −3 and s = ±j√3.
    const sortedIm = m2.closedLoopPoles.map(([, im]) => im).sort((a, b) => a - b)
    expect(sortedIm[0]).toBeCloseTo(-Math.sqrt(3), 10)
    expect(sortedIm[1]).toBeCloseTo(0, 10)
    expect(sortedIm[2]).toBeCloseTo(Math.sqrt(3), 10)
  })
})

describe('worked numbers quoted in the essay and Lab', () => {
  it('Plant 0 (Unstable P = 1): stabilises for K > 4 via N = −1 and matches closed-form margins', () => {
    // Default entry state: K = 6.
    const s6 = nyquistState({ gain: 6, plant: 0 }, 0.65)
    expect(s6.P).toBe(1)
    expect(s6.N).toBe(-1)
    expect(s6.ZNyquist).toBe(0)
    expect(s6.ZRoots).toBe(0)
    expect(s6.stable).toBe(true)
    expect(s6.closedLoopPoles[0][0]).toBeCloseTo((-9 + Math.sqrt(73)) / 2, 12)
    expect(s6.closedLoopPoles[1][0]).toBeCloseTo((-9 - Math.sqrt(73)) / 2, 12)
    expect(s6.maxPoleReal).toBeCloseTo(-0.2280, 4)
    expect(s6.phaseMargin?.omega).toBeCloseTo(Math.sqrt(20), 6)
    expect(s6.phaseMargin?.deg).toBeCloseTo((2 * Math.atan(Math.sqrt(20)) - Math.atan(Math.sqrt(20) / 4)) * RAD_TO_DEG, 4)
    expect(s6.phaseMargin?.deg).toBeCloseTo(106.60, 2)
    expect(s6.gainMargin?.linear).toBeCloseTo(4 / 6, 10)
    expect(s6.gainMargin?.dB).toBeCloseTo(20 * Math.log10(4 / 6), 6)
    expect(s6.gainMargin?.lowerFactor).toBeCloseTo(1.5, 10)
    expect(s6.vectorMargin).toBeCloseTo(0.5, 6)
    expect(s6.sensitivityPeak).toBeCloseTo(2.0, 5)

    // Failure case: K = 2 stays unstable even though |L₀(jω)| ≤ 0.5 < 1 everywhere.
    const s2 = nyquistState({ gain: 2, plant: 0 }, 0.65)
    expect(s2.N).toBe(0)
    expect(s2.ZNyquist).toBe(1)
    expect(s2.ZRoots).toBe(1)
    expect(s2.stable).toBe(false)
    expect(s2.closedLoopPoles[0][0]).toBeCloseTo((-5 + Math.sqrt(33)) / 2, 12)
    expect(s2.maxPoleReal).toBeCloseTo(0.3723, 4)
    expect(s2.phaseMargin).toBeNull()
    expect(s2.vectorMargin).toBeCloseTo(0.5, 6)

    // Slider max: K = 14 stays stable with M_s = 1.000 (vector margin 1.000).
    const s14 = nyquistState({ gain: 14, plant: 0 }, 0.65)
    expect(s14.N).toBe(-1)
    expect(s14.ZRoots).toBe(0)
    expect(s14.phaseMargin?.omega).toBeCloseTo(Math.sqrt(180), 6)
    expect(s14.phaseMargin?.deg).toBeCloseTo(98.08, 2)
    expect(s14.gainMargin?.lowerFactor).toBeCloseTo(3.5, 10)
    expect(s14.maxPoleReal).toBeCloseTo((-17 + Math.sqrt(249)) / 2, 12)
    expect(s14.vectorMargin).toBeCloseTo(1.0, 5)
    expect(s14.sensitivityPeak).toBeCloseTo(1.0, 5)
  })

  it('Plant 1 (Conditional P = 0): stable only inside bounded window 1.321 < K < 8.609', () => {
    const crossings = findPhaseCrossings(PLANTS[1], 1)
    expect(crossings).toHaveLength(3)
    expect(crossings[0].omega).toBeCloseTo(0.2633, 3)
    expect(crossings[0].criticalGain).toBeCloseTo(0.1110, 4)
    expect(crossings[1].omega).toBeCloseTo(0.7224, 3)
    expect(crossings[1].criticalGain).toBeCloseTo(1.3207, 4)
    expect(crossings[2].omega).toBeCloseTo(3.5269, 3)
    expect(crossings[2].criticalGain).toBeCloseTo(8.6086, 4)

    // Too little gain (K = 0.5): unstable with N = +2, Z = 2.
    const low = nyquistState({ gain: 0.5, plant: 1 }, 0.65)
    expect(low.N).toBe(2)
    expect(low.ZRoots).toBe(2)
    expect(low.stable).toBe(false)
    expect(low.maxPoleReal).toBeCloseTo(0.0235, 4)

    // Inside bounded window (K = 6): stable with PM = 25.4°, upper GM = 1.435 (+3.14 dB), lower factor 4.54×.
    const mid = nyquistState({ gain: 6, plant: 1 }, 0.65)
    expect(mid.N).toBe(0)
    expect(mid.ZRoots).toBe(0)
    expect(mid.stable).toBe(true)
    expect(mid.phaseMargin?.omega).toBeCloseTo(1.771, 3)
    expect(mid.phaseMargin?.deg).toBeCloseTo(25.40, 1)
    expect(mid.gainMargin?.upperFactor).toBeCloseTo(1.435, 3)
    expect(mid.gainMargin?.lowerFactor).toBeCloseTo(4.543, 3)
    expect(mid.gainMargin?.dB).toBeCloseTo(3.14, 2)
    expect(mid.vectorMargin).toBeCloseTo(0.300, 3)
    expect(mid.sensitivityPeak).toBeCloseTo(3.334, 2)
    expect(mid.maxPoleReal).toBeCloseTo(-0.3886, 4)

    // Too much gain (K = 14): unstable again with N = +2, Z = 2.
    const high = nyquistState({ gain: 14, plant: 1 }, 0.65)
    expect(high.N).toBe(2)
    expect(high.ZRoots).toBe(2)
    expect(high.stable).toBe(false)
    expect(high.phaseMargin?.deg).toBeCloseTo(-45.73, 1)
    expect(high.maxPoleReal).toBeCloseTo(0.5835, 4)
  })

  it('Plant 2 (3rd-order lag P = 0): exact GM = 8/K, ω_pc = √3, and exact vector margin |K−8|/(K+8)', () => {
    for (const gain of [2, 6, 12, 14]) {
      const s = nyquistState({ gain, plant: 2 }, 0.65)
      expect(s.phaseCrossings).toHaveLength(1)
      expect(s.phaseCrossings[0].omega).toBeCloseTo(Math.sqrt(3), 6)
      expect(s.phaseCrossings[0].real).toBeCloseTo(-gain / 8, 6)
      expect(s.gainMargin?.linear).toBeCloseTo(8 / gain, 6)
      const exactWgc = Math.sqrt(gain ** (2 / 3) - 1)
      expect(s.phaseMargin?.omega).toBeCloseTo(exactWgc, 5)
      expect(s.phaseMargin?.deg).toBeCloseTo(180 - 3 * Math.atan(exactWgc) * RAD_TO_DEG, 4)
      // Exact analytical minimum distance to −1 + 0j: |K − 8| / (K + 8).
      expect(s.vectorMargin).toBeCloseTo(Math.abs(gain - 8) / (gain + 8), 4)
      expect(s.sensitivityPeak).toBeCloseTo((gain + 8) / Math.abs(gain - 8), 3)
    }
    const s6 = nyquistState({ gain: 6, plant: 2 }, 0.65)
    expect(s6.N).toBe(0)
    expect(s6.ZRoots).toBe(0)
    expect(s6.gainMargin?.dB).toBeCloseTo(2.50, 2)
    expect(s6.phaseMargin?.deg).toBeCloseTo(10.17, 2)

    const s12 = nyquistState({ gain: 12, plant: 2 }, 0.65)
    expect(s12.N).toBe(2)
    expect(s12.ZRoots).toBe(2)
    expect(s12.gainMargin?.linear).toBeCloseTo(2 / 3, 6)
    expect(s12.gainMargin?.dB).toBeCloseTo(-3.52, 2)
    expect(s12.phaseMargin?.deg).toBeCloseTo(-12.30, 2)
    expect(s12.maxPoleReal).toBeCloseTo(0.1447, 4)

    // Limiting case K = 0.5: |L₂(jω)| ≤ 0.5 < 1 everywhere, no gain crossover.
    expect(findGainCrossings(PLANTS[2], 0.5)).toHaveLength(0)
  })
})

describe('radial diffeomorphism, frequency map, cumulative angle and cache', () => {
  it('compressComplex is exact on |z| ≤ LINEAR_RADIUS, bounded by MAX_COMPRESSED_RADIUS, and preserves winding N', () => {
    const inner: Complex[] = [[0, 0], [-1, 0], [1, 0], [0, -1.5], [-1.2, 1.6]]
    for (const z of inner) {
      expect(Math.hypot(z[0], z[1])).toBeLessThanOrEqual(LINEAR_RADIUS + 1e-12)
      expect(compressComplex(z)).toEqual(z)
    }
    for (const z of [[10, 0], [-50, 20], [1000, -400]] as Complex[]) {
      const c = compressComplex(z)
      expect(Math.hypot(c[0], c[1])).toBeLessThanOrEqual(MAX_COMPRESSED_RADIUS + 1e-12)
      expect(Math.atan2(c[1], c[0])).toBeCloseTo(Math.atan2(z[1], z[0]), 12)
    }
    // Check that the mapped contour preserves the exact winding number around −1 + 0j.
    for (const [plantId, gain] of [[0, 6], [0, 2], [1, 0.5], [1, 6], [1, 14], [2, 6], [2, 12]] as [PlantId, number][]) {
      const state = nyquistState({ gain, plant: plantId }, 0.5)
      let total = 0
      const pts: Complex[] = [[0, 0], ...state.samples.map(s => compressComplex(s.point)), [0, 0]]
      for (let i = 0; i < pts.length - 1; i++) {
        const a: Complex = [1 + pts[i][0], pts[i][1]]
        const b: Complex = [1 + pts[i + 1][0], pts[i + 1][1]]
        total += Math.atan2(b[1] * a[0] - b[0] * a[1], b[0] * a[0] + b[1] * a[1])
      }
      expect(Math.round(-total / (2 * Math.PI)) + 0).toBe(state.N)
    }
  })

  it('round-trips the signed frequency map, accumulates exact winding along the contour and caches frames', () => {
    expect(omegaFromFraction(0.5)).toBe(0)
    for (const f of [0, 0.2, 0.35, 0.5, 0.65, 0.85, 1]) {
      const w = omegaFromFraction(f)
      expect(fractionFromOmega(w)).toBeCloseTo(f, 12)
      expect(omegaFromFraction(1 - f)).toBeCloseTo(-w, 12)
    }
    // Entry DC stop sits at exactly +180° (half a counter-clockwise turn around −1).
    const dc = nyquistState({ gain: 6, plant: 0 }, 0.5)
    expect(dc.cursorCumulativeDeg).toBeCloseTo(180, 1)
    const end0 = nyquistState({ gain: 6, plant: 0 }, 1)
    const tailDeg0 = Math.atan2(end0.cursorOnePlusL[1], end0.cursorOnePlusL[0]) * RAD_TO_DEG
    expect(end0.cursorCumulativeDeg - tailDeg0).toBeCloseTo(360, 2)
    expect(end0.cursorCumulativeDeg).toBeCloseTo(359.34, 1)
    const end2 = nyquistState({ gain: 12, plant: 2 }, 1)
    expect(end2.cursorCumulativeDeg).toBeCloseTo(-720, 1)

    // Caching returns the identical object reference on repeat queries.
    const a = nyquistState({ gain: 6, plant: 0 }, 0.65)
    const b = nyquistState({ gain: 6, plant: 0 }, 0.65)
    expect(b).toBe(a)
    expect(computeWinding(PLANTS[0], 6).windingRaw).toBeCloseTo(-1, 6)
  })
})
