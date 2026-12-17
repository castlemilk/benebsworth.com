import { describe, expect, it } from 'vitest'
import {
  CAPITULUM_RADIUS,
  DEG,
  FIBONACCI_CONVERGENTS,
  FLAT_HEX_IN_C,
  GOLDEN_ANGLE_DEG,
  GOLDEN_ASYMPTOTIC_IN_C,
  GOLDEN_FRACTION,
  HEX_PACKING_LIMIT,
  MAX_FLORETS,
  MIN_FLORETS,
  PHI,
  VOGEL_SCALE,
  analyticalParastichyMinimumIndex,
  bestSmallRational,
  capitulumState,
  continuedFraction,
  convergentsFromCF,
  fibonacci,
  fibonacciErrors,
  goldenConvergentTwistDeg,
  packingUniformity,
  paraboloidCapArea,
  parastichyCurvePoints,
  uniformityLandscape,
  vogelPosition,
  wrapDeg,
} from './phyllotaxis-golden-angle'

describe('Vogel phyllotaxis and golden-angle model', () => {
  it('satisfies exact golden-ratio, continued-fraction and convergent identities', () => {
    expect(PHI * PHI - PHI - 1).toBeCloseTo(0, 14)
    expect(GOLDEN_FRACTION).toBeCloseTo(1 - 1 / PHI, 15)
    expect(GOLDEN_FRACTION).toBeCloseTo(2 - PHI, 15)
    expect(GOLDEN_ANGLE_DEG).toBeCloseTo(137.50776405003785, 11)

    expect(continuedFraction(PHI, 10)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    expect(continuedFraction(GOLDEN_FRACTION, 10)).toEqual([0, 2, 1, 1, 1, 1, 1, 1, 1, 1])

    const goldenConvs = convergentsFromCF(continuedFraction(GOLDEN_FRACTION, 10))
    // Convergents of [0; 2, 1, 1, ...] are F_{j-2}/F_j: 0/1, 1/2, 1/3, 2/5, 3/8, 5/13, 8/21, 13/34, 21/55, 34/89.
    expect(goldenConvs.slice(3, 8)).toEqual([
      { p: 2, q: 5 },
      { p: 3, q: 8 },
      { p: 5, q: 13 },
      { p: 8, q: 21 },
      { p: 13, q: 34 },
    ])

    // Default slider value 137.50 deg is the exact Fibonacci ratio 55/144 = F_10/F_12.
    const defaultConvs = convergentsFromCF(continuedFraction(137.5 / 360, 14))
    expect(defaultConvs[defaultConvs.length - 1]).toEqual({ p: 55, q: 144 })
    expect(fibonacci(10)).toBe(55)
    expect(fibonacci(12)).toBe(144)

    // Exact rational spoke fractions at slider endpoints.
    expect(convergentsFromCF(continuedFraction(135 / 360, 10)).at(-1)).toEqual({ p: 3, q: 8 })
    expect(convergentsFromCF(continuedFraction(140 / 360, 10)).at(-1)).toEqual({ p: 7, q: 18 })
  })

  it('obeys the exact Binet angular-step identity F_j / phi^2 - F_{j-2} = (-1)^j * phi^{-j}', () => {
    const errors = fibonacciErrors(GOLDEN_ANGLE_DEG)
    expect(errors).toHaveLength(FIBONACCI_CONVERGENTS.length)
    for (const entry of errors) {
      const exactSignedSlip = entry.q * GOLDEN_FRACTION - entry.p
      const binet = ((-1) ** entry.index) * Math.pow(PHI, -entry.index)
      expect(exactSignedSlip).toBeCloseTo(binet, 13)
      expect(entry.twistDeg).toBeCloseTo(goldenConvergentTwistDeg(entry.index), 11)
      expect(entry.error).toBeCloseTo(entry.goldenError, 14)
      // Odd Fibonacci indices (5, 13, 34) turn clockwise (< 0); even indices (8, 21) turn anticlockwise (> 0).
      expect(Math.sign(entry.twistDeg)).toBe(entry.index % 2 === 0 ? 1 : -1)
    }
    // Check specific worked angular drifts at the golden angle.
    expect(errors.find(e => e.q === 8)?.twistDeg).toBeCloseTo(20.062, 3)
    expect(errors.find(e => e.q === 13)?.twistDeg).toBeCloseTo(-12.399, 3)
    expect(errors.find(e => e.q === 21)?.twistDeg).toBeCloseTo(7.663, 3)
    expect(errors.find(e => e.q === 34)?.twistDeg).toBeCloseTo(-4.736, 3)
  })

  it('matches Simpson numerical quadrature for paraboloid surface area and is smooth as h_0 -> 0', () => {
    const simpsonArea = (rVis: number, h0: number, panels = 400) => {
      const h = rVis / panels
      let sum = 0
      const f = (r: number) => 2 * Math.PI * r * Math.sqrt(1 + ((2 * h0 * r) / (CAPITULUM_RADIUS * CAPITULUM_RADIUS)) ** 2)
      for (let i = 0; i <= panels; i++) {
        const w = i === 0 || i === panels ? 1 : i % 2 === 1 ? 4 : 2
        sum += w * f(i * h)
      }
      return (sum * h) / 3
    }

    for (const h0 of [0, 1e-6, 1e-3, 0.3, 0.55, 1.2]) {
      for (const rVis of [0.8, 1.5, CAPITULUM_RADIUS]) {
        expect(paraboloidCapArea(rVis, h0)).toBeCloseTo(simpsonArea(rVis, h0), 9)
      }
    }
    // Continuity across the small-slope Taylor branch threshold (slope = 1e-4).
    const hBelow = (0.99e-4 * CAPITULUM_RADIUS) / 2
    const hAbove = (1.01e-4 * CAPITULUM_RADIUS) / 2
    expect(Math.abs(paraboloidCapArea(CAPITULUM_RADIUS, hAbove) - paraboloidCapArea(CAPITULUM_RADIUS, hBelow))).toBeLessThan(1e-8)

    // Worked area ratios at full radius R_MAX = 2.2.
    const flatFull = Math.PI * CAPITULUM_RADIUS * CAPITULUM_RADIUS
    expect(paraboloidCapArea(CAPITULUM_RADIUS, 0.55) / flatFull).toBeCloseTo(1.0601, 4)
    expect(paraboloidCapArea(CAPITULUM_RADIUS, 1.2) / flatFull).toBeCloseTo(1.2554, 4)
  })

  it('preserves constant projected area per floret and analytical Vogel geometry', () => {
    const state = capitulumState({ alpha: GOLDEN_ANGLE_DEG, dome: 0 }, 1)
    expect(state.visibleCount).toBe(MAX_FLORETS)
    for (const floret of state.florets) {
      // Exact Vogel radius-squared law: pi * r_k^2 / k = pi * c^2.
      expect((Math.PI * floret.r * floret.r) / floret.k).toBeCloseTo(Math.PI * VOGEL_SCALE * VOGEL_SCALE, 12)
      expect(floret.position[2]).toBeCloseTo(0, 14)
    }

    // Exact closed-form distance between core florets 1 and 4 on the flat disc: c * sqrt(5 - 4 cos(3 alpha)).
    const d14Exact = Math.sqrt(5 - 4 * Math.cos(3 * GOLDEN_ANGLE_DEG * DEG))
    expect(state.minPair).toEqual([1, 4])
    expect(state.minNNInC).toBeCloseTo(d14Exact, 12)
    expect(state.minNNInC).toBeCloseTo(1.602, 3)
    expect(state.dHexInC).toBeCloseTo(FLAT_HEX_IN_C, 12)
    expect(state.dHexInC).toBeCloseTo(1.9046, 4)
    expect(state.uniformity).toBeCloseTo(d14Exact / FLAT_HEX_IN_C, 12)
    expect(state.packingEfficiency).toBeCloseTo(HEX_PACKING_LIMIT * state.uniformity * state.uniformity, 14)

    // Asymptotic analytical parastichy minimum distance agrees with c * sqrt(2 pi / sqrt(5)).
    const k21 = Math.round(analyticalParastichyMinimumIndex(21, GOLDEN_ANGLE_DEG))
    expect(k21).toBe(79)
    const pA = vogelPosition(k21, GOLDEN_ANGLE_DEG, 0)
    const pB = vogelPosition(k21 + 21, GOLDEN_ANGLE_DEG, 0)
    const d21InC = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) / VOGEL_SCALE
    expect(d21InC).toBeCloseTo(GOLDEN_ASYMPTOTIC_IN_C, 2)
  })

  it('peaks in packing uniformity near 137.508 deg and plunges off-golden into radial spokes', () => {
    const golden = capitulumState({ alpha: GOLDEN_ANGLE_DEG, dome: 0.55 }, 1)
    const def = capitulumState({ alpha: 137.5, dome: 0.55 }, 1)
    const lowHalf = capitulumState({ alpha: 137.0, dome: 0.55 }, 1)
    const highHalf = capitulumState({ alpha: 138.0, dome: 0.55 }, 1)
    const spokes13 = capitulumState({ alpha: 138.45, dome: 0.55 }, 1)
    const spokes8 = capitulumState({ alpha: 135.0, dome: 0.55 }, 1)
    const spokes18 = capitulumState({ alpha: 140.0, dome: 0.55 }, 1)
    const flat = capitulumState({ alpha: 137.5, dome: 0 }, 1)
    const steep = capitulumState({ alpha: 137.5, dome: 1.2 }, 1)

    // Exact worked numbers quoted in the essay and lab readouts.
    expect(def.uniformity).toBeCloseTo(0.8174, 4)
    expect(golden.uniformity).toBeCloseTo(0.8176, 4)
    expect(def.packingEfficiency).toBeCloseTo(0.6060, 3)
    expect(lowHalf.uniformity).toBeCloseTo(0.6323, 4)
    expect(highHalf.uniformity).toBeCloseTo(0.6134, 4)
    expect(spokes13.uniformity).toBeCloseTo(0.3464, 4)
    expect(spokes8.uniformity).toBeCloseTo(0.2111, 4)
    expect(spokes18.uniformity).toBeCloseTo(0.4837, 4)
    expect(flat.uniformity).toBeCloseTo(0.8409, 4)
    expect(steep.uniformity).toBeCloseTo(0.7537, 4)

    // Uniformity drops sharply on both sides of the golden angle.
    expect(lowHalf.uniformity).toBeLessThan(def.uniformity * 0.8)
    expect(highHalf.uniformity).toBeLessThan(def.uniformity * 0.8)
    expect(spokes13.uniformity).toBeLessThan(def.uniformity * 0.45)
    expect(spokes8.uniformity).toBeLessThan(def.uniformity * 0.3)
    expect(spokes18.uniformity).toBeLessThan(def.uniformity * 0.65)

    // Fast packingUniformity agrees with full capitulumState to machine precision.
    expect(packingUniformity(137.5, 0.55, MAX_FLORETS)).toBeCloseTo(def.uniformity, 14)
    expect(packingUniformity(138.45, 0.55, MAX_FLORETS)).toBeCloseTo(spokes13.uniformity, 14)

    // Landscape contains all exact rational landmarks and places its top values right around 137.5 deg.
    const curve = uniformityLandscape(0.55)
    expect(curve.length).toBeGreaterThan(160)
    const peak = curve.reduce((best, cur) => (cur.uniformity > best.uniformity ? cur : best))
    expect(Math.abs(peak.alphaDeg - GOLDEN_ANGLE_DEG)).toBeLessThan(0.12)
  })

  it('detects Fibonacci parastichy transitions along growth and radial spokes at rational angles', () => {
    const young = capitulumState({ alpha: 137.5, dome: 0.55 }, 0)
    const mid = capitulumState({ alpha: 137.5, dome: 0.55 }, 0.25)
    const mature = capitulumState({ alpha: 137.5, dome: 0.55 }, 1)
    const flatMature = capitulumState({ alpha: 137.5, dome: 0 }, 1)

    expect(young.visibleCount).toBe(MIN_FLORETS)
    expect(young.parastichy.cwStride).toBe(5)
    expect(young.parastichy.ccwStride).toBe(8)
    expect(young.parastichy.isFibonacciPair).toBe(true)

    expect(mid.visibleCount).toBe(45)
    expect(mid.parastichy.cwStride).toBe(13)
    expect(mid.parastichy.ccwStride).toBe(8)
    expect(mid.parastichy.isFibonacciPair).toBe(true)

    expect(mature.visibleCount).toBe(MAX_FLORETS)
    expect(mature.parastichy.cwStride).toBe(13)
    expect(mature.parastichy.ccwStride).toBe(21)
    expect(mature.parastichy.isFibonacciPair).toBe(true)

    // Flattening the dome contracts radial arc length at the rim, advancing the outer pair to (21, 34).
    expect(flatMature.parastichy.cwStride).toBe(34)
    expect(flatMature.parastichy.ccwStride).toBe(21)
    expect(flatMature.parastichy.isFibonacciPair).toBe(true)

    // Half a degree below golden angle: 21-spirals flip from anticlockwise (+7.66 deg) to clockwise (-3.00 deg).
    const lowHalf = capitulumState({ alpha: 137.0, dome: 0.55 }, 1)
    expect(lowHalf.parastichy.primaryOffset).toBe(21)
    expect(lowHalf.parastichy.primaryTwistDeg).toBeCloseTo(-3.0, 6)
    expect(lowHalf.parastichy.isFibonacciPair).toBe(false)
    expect(bestSmallRational(137.0, 34)).toMatchObject({ p: 8, q: 21 })

    // Rational spoke angles are flagged cleanly with exact spoke multiplicities.
    const spokes8 = capitulumState({ alpha: 135.0, dome: 0.55 }, 1)
    expect(spokes8.parastichy.isRadialSpoke).toBe(true)
    expect(spokes8.parastichy.cwStride).toBe(8)
    expect(spokes8.bestRational).toMatchObject({ p: 3, q: 8 })

    const spokes13 = capitulumState({ alpha: 138.45, dome: 0.55 }, 1)
    expect(spokes13.parastichy.isRadialSpoke).toBe(true)
    expect(spokes13.parastichy.cwStride).toBe(13)
    expect(spokes13.bestRational).toMatchObject({ p: 5, q: 13 })

    const spokes18 = capitulumState({ alpha: 140.0, dome: 0.55 }, 1)
    expect(spokes18.parastichy.isRadialSpoke).toBe(true)
    expect(spokes18.parastichy.cwStride).toBe(18)
    expect(spokes18.bestRational).toMatchObject({ p: 7, q: 18 })
  })

  it('interpolates parastichy curves cleanly through floret positions along the dome', () => {
    const lift = 0.01
    const curve = parastichyCurvePoints(1, 13, MAX_FLORETS, 137.5, 0.55, 4, lift)
    expect(curve.length).toBeGreaterThan(30)
    const startFloret = vogelPosition(1, 137.5, 0.55)
    const endFloret = vogelPosition(1 + 9 * 13, 137.5, 0.55) // 118 <= 120
    expect(curve[0][0]).toBeCloseTo(startFloret[0], 12)
    expect(curve[0][1]).toBeCloseTo(startFloret[1], 12)
    expect(curve[0][2]).toBeCloseTo(startFloret[2] + lift, 12)
    expect(curve.at(-1)?.[0]).toBeCloseTo(endFloret[0], 12)
    expect(curve.at(-1)?.[1]).toBeCloseTo(endFloret[1], 12)
    expect(curve.at(-1)?.[2]).toBeCloseTo(endFloret[2] + lift, 12)

    // Angle wrapping keeps values in (-180, 180].
    expect(wrapDeg(180)).toBe(180)
    expect(wrapDeg(-180)).toBe(180)
    expect(wrapDeg(13 * 137.5)).toBeCloseTo(-12.5, 10)
    expect(wrapDeg(21 * 137.5)).toBeCloseTo(7.5, 10)
  })
})
