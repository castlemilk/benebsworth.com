import { describe, expect, it } from 'vitest'
import {
  ANGLE_BINS,
  DIMENSIONS,
  ENTRY_FRACTION,
  MAX_SAMPLE,
  SAMPLE_COUNTS,
  SAMPLE_SEED,
  SHELL_DEPTH,
  angleCdf,
  angleDensity,
  angleHistogram,
  angleSd,
  angleVariance,
  bandFraction,
  bandHalfWidth,
  bandTail,
  chordMean,
  chordSd,
  coordinateCdf,
  coordinateDensity,
  densityPeak,
  densityShape,
  drawSphereRows,
  erf,
  gaussianBandFraction,
  gaussianBandQuantile,
  gaussianDensity,
  gaussianShape,
  lnGamma,
  mulberry32,
  nearestCount,
  nearestDimension,
  neighbourContrast,
  poleDirection,
  regularizedIncompleteBeta,
  shadowPoints,
  shadowRadiusCdf,
  shadowRms,
  shellFraction,
  sphereSample,
  sphereState,
  tailBound,
  unionBoundCapacity,
} from './high-dimensional-sphere'

const DEG = 180 / Math.PI

/** Composite Simpson rule on [a, b] with an even number of panels: the independent check on every integral. */
function simpson(f: (x: number) => number, a: number, b: number, panels = 4000): number {
  const h = (b - a) / panels
  let sum = f(a) + f(b)
  for (let i = 1; i < panels; i++) sum += f(a + i * h) * (i % 2 === 0 ? 2 : 4)
  return (sum * h) / 3
}

/** One-sample Kolmogorov–Smirnov statistic of `values` against the distribution function `cdf`. */
function ksStatistic(values: number[], cdf: (x: number) => number): number {
  const sorted = [...values].sort((a, b) => a - b)
  let worst = 0
  sorted.forEach((value, i) => {
    const f = cdf(value)
    worst = Math.max(worst, Math.abs(f - i / sorted.length), Math.abs((i + 1) / sorted.length - f))
  })
  return worst
}

describe('special functions behind the band', () => {
  it('evaluates ln Γ against factorials, Γ(1/2) = √π and independent high-precision values', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 14)
    expect(lnGamma(2)).toBeCloseTo(0, 14)
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 13)
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 14)
    // mpmath loggamma at 40 digits.
    expect(lnGamma(0.25)).toBeCloseTo(1.2880225246980774, 13)
    expect(lnGamma(10.5)).toBeCloseTo(13.940625219403763, 12)
    expect(lnGamma(49.5)).toBeCloseTo(142.61728282114598, 11)
    expect(lnGamma(499.5) / 2602.009296812898).toBeCloseTo(1, 14)
    expect(lnGamma(500) / 2605.115850361734).toBeCloseTo(1, 14)
    // Γ(x + 1) = x Γ(x) and the duplication formula Γ(x) Γ(x + 1/2) = 2^(1 − 2x) √π Γ(2x).
    for (const x of [0.3, 1.7, 12.25, 240.5]) {
      expect(lnGamma(x + 1) - lnGamma(x)).toBeCloseTo(Math.log(x), 11)
      expect(lnGamma(x) + lnGamma(x + 0.5)).toBeCloseTo((1 - 2 * x) * Math.LN2 + 0.5 * Math.log(Math.PI) + lnGamma(2 * x), 10)
    }
  })

  it('matches the regularised incomplete beta function to its closed forms', () => {
    for (const x of [0.001, 0.04, 0.3, 0.5, 0.77, 0.96, 0.999]) {
      // I_x(1, b) = 1 − (1 − x)^b and I_x(a, 1) = x^a.
      for (const b of [0.5, 1, 3.5, 49.5]) expect(regularizedIncompleteBeta(x, 1, b)).toBeCloseTo(1 - (1 - x) ** b, 13)
      for (const a of [0.5, 1, 3.5, 49.5]) expect(regularizedIncompleteBeta(x, a, 1)).toBeCloseTo(x ** a, 13)
      // I_x(1/2, 1/2) = (2/π) asin √x, the arcsine law.
      expect(regularizedIncompleteBeta(x, 0.5, 0.5)).toBeCloseTo((2 / Math.PI) * Math.asin(Math.sqrt(x)), 13)
      // I_x(2, 3) = 6x² − 8x³ + 3x⁴, by integrating 12 t (1 − t)².
      expect(regularizedIncompleteBeta(x, 2, 3)).toBeCloseTo(6 * x ** 2 - 8 * x ** 3 + 3 * x ** 4, 13)
      // Reflection I_x(a, b) + I_(1 − x)(b, a) = 1.
      expect(regularizedIncompleteBeta(x, 2.5, 7.25) + regularizedIncompleteBeta(1 - x, 7.25, 2.5)).toBeCloseTo(1, 13)
    }
    expect(regularizedIncompleteBeta(0, 2, 3)).toBe(0)
    expect(regularizedIncompleteBeta(1, 2, 3)).toBe(1)
    // mpmath betainc(regularized=True) at 40 digits.
    expect(regularizedIncompleteBeta(0.3, 2.5, 7.25)).toBeCloseTo(0.6604822735819073, 13)
    expect(regularizedIncompleteBeta(0.9, 40, 3.5)).toBeCloseTo(0.2758748906628958, 13)
    expect(regularizedIncompleteBeta(0.01, 0.5, 49.5)).toBeCloseTo(0.6802515258606986, 13)
    expect(regularizedIncompleteBeta(0.04, 0.5, 499.5)).toBeCloseTo(0.9999999998279532, 14)
    expect(regularizedIncompleteBeta(0.96, 499.5, 0.5) / 1.7204676893701134e-10).toBeCloseTo(1, 10)
  })

  it('evaluates erf and the two-sided Gaussian quantile', () => {
    expect(erf(0)).toBe(0)
    expect(erf(0.1)).toBeCloseTo(0.11246291601828488, 15)
    expect(erf(-0.1)).toBeCloseTo(-0.11246291601828488, 15)
    expect(erf(4)).toBeCloseTo(0.9999999845827421, 14)
    expect(gaussianBandFraction(1)).toBeCloseTo(0.6826894921370859, 14)
    expect(gaussianBandFraction(1.96)).toBeCloseTo(0.9500042097035591, 14)
    expect(gaussianBandFraction(3)).toBeCloseTo(0.9973002039367398, 14)
    expect(gaussianBandQuantile(0.5)).toBeCloseTo(0.6744897501960817, 12)
    expect(gaussianBandQuantile(0.9)).toBeCloseTo(1.6448536269514726, 12)
    expect(gaussianBandQuantile(0.99)).toBeCloseTo(2.575829303548901, 12)
  })
})

describe('the density of one coordinate', () => {
  it('is uniform for d = 3 (Archimedes) and the arcsine law for d = 2', () => {
    for (const x of [-0.99, -0.4, 0, 0.3, 0.9]) {
      expect(coordinateDensity(x, 3)).toBeCloseTo(0.5, 14)
      expect(coordinateDensity(x, 2)).toBeCloseTo(1 / (Math.PI * Math.sqrt(1 - x * x)), 13)
      expect(coordinateCdf(x, 3)).toBeCloseTo((x + 1) / 2, 14)
    }
    expect(densityPeak(3)).toBeCloseTo(0.5, 14)
    expect(densityPeak(5)).toBeCloseTo(0.75, 14)
    expect(densityPeak(100)).toBeCloseTo(3.959414585026761, 11)
    expect(densityPeak(1000)).toBeCloseTo(12.606198102580354, 10)
    expect(coordinateDensity(1.2, 100)).toBe(0)
  })

  it('integrates to 1 with mean 0 and variance exactly 1/d, checked by Simpson quadrature', () => {
    for (const d of [3, 5, 10, 30, 100, 300, 1000]) {
      const reach = Math.min(1, 12 / Math.sqrt(d))
      expect(simpson(x => coordinateDensity(x, d), -reach, reach)).toBeCloseTo(1, 9)
      expect(simpson(x => x * coordinateDensity(x, d), -reach, reach)).toBeCloseTo(0, 12)
      expect(simpson(x => x * x * coordinateDensity(x, d), -reach, reach) * d).toBeCloseTo(1, 8)
    }
  })

  it('has the shape (1 − x²)^((d − 3)/2) and approaches the Gaussian N(0, 1/d)', () => {
    expect(densityShape(0.5, 3)).toBe(1)
    expect(densityShape(1, 3)).toBe(1)
    expect(densityShape(0.5, 5)).toBeCloseTo(0.75, 15)
    expect(densityShape(0.1, 100)).toBeCloseTo(0.99 ** 48.5, 14)
    expect(densityShape(1, 100)).toBe(0)
    expect(densityShape(1.01, 100)).toBe(0)
    expect(gaussianShape(0.1, 100)).toBeCloseTo(Math.exp(-0.5), 15)
    expect(gaussianDensity(0, 100)).toBeCloseTo(Math.sqrt(100 / (2 * Math.PI)), 14)
    // The exact peak sits below the Gaussian peak √(d/2π) and the ratio tends to 1 like 1 − 3/(4d).
    for (const d of [10, 100, 1000]) {
      const ratio = densityPeak(d) / Math.sqrt(d / (2 * Math.PI))
      expect(ratio).toBeLessThan(1)
      expect(ratio).toBeCloseTo(1 - 3 / (4 * d), d >= 100 ? 4 : 2)
    }
    // Scaled by √d, the exact density at one standard deviation converges on the Gaussian value.
    const gaussianAtOne = Math.exp(-0.5) / Math.sqrt(2 * Math.PI)
    const gap = (d: number) => Math.abs(coordinateDensity(1 / Math.sqrt(d), d) / Math.sqrt(d) - gaussianAtOne)
    expect(gap(3)).toBeGreaterThan(0.04)
    expect(gap(100)).toBeLessThan(0.002)
    expect(gap(1000)).toBeLessThan(gap(100))
  })
})

describe('area of an equatorial band', () => {
  it('reduces to elementary closed forms in low dimensions', () => {
    for (const e of [0.05, 0.1, 0.2, 0.5, 0.9, 0.99]) {
      expect(bandFraction(e, 2)).toBeCloseTo((2 / Math.PI) * Math.asin(e), 13)
      expect(bandFraction(e, 3)).toBeCloseTo(e, 14)
      expect(bandFraction(e, 4)).toBeCloseTo((2 / Math.PI) * (Math.asin(e) + e * Math.sqrt(1 - e * e)), 13)
      expect(bandFraction(e, 5)).toBeCloseTo((3 * e - e ** 3) / 2, 13)
      expect(bandFraction(e, 7)).toBeCloseTo((15 * e - 10 * e ** 3 + 3 * e ** 5) / 8, 13)
    }
    expect(bandFraction(0, 100)).toBe(0)
    expect(bandFraction(1, 100)).toBe(1)
    expect(bandTail(1, 100)).toBe(0)
  })

  it('agrees with direct quadrature of the density and with its own complement', () => {
    for (const d of [10, 30, 100, 300, 1000]) {
      for (const e of [0.02, 0.1, 0.2, 0.4]) {
        expect(bandFraction(e, d)).toBeCloseTo(simpson(x => coordinateDensity(x, d), -e, e), 9)
        expect(bandFraction(e, d) + bandTail(e, d)).toBeCloseTo(1, 12)
      }
    }
  })

  it('pins the fractions the essay quotes at ε = 0.1 and ε = 0.2', () => {
    // mpmath betainc at 40 digits.
    expect(bandFraction(0.1, 3)).toBeCloseTo(0.1, 14)
    expect(bandFraction(0.1, 100)).toBeCloseTo(0.680251525860699, 12)
    expect(bandFraction(0.1, 300)).toBeCloseTo(0.916737213714389, 12)
    expect(bandFraction(0.1, 1000)).toBeCloseTo(0.998464286157864, 12)
    expect(bandFraction(0.2, 3)).toBeCloseTo(0.2, 14)
    expect(bandFraction(0.2, 100)).toBeCloseTo(0.95506527478737, 12)
    expect(bandFraction(0.2, 1000)).toBeCloseTo(0.999999999827953, 14)
    expect(bandTail(0.1, 1000)).toBeCloseTo(0.0015357138421364, 13)
    expect(bandTail(0.2, 100)).toBeCloseTo(0.0449347252126304, 13)
    expect(bandTail(0.2, 1000) / 1.72046768937011e-10).toBeCloseTo(1, 10)
    // As printed in the essay.
    expect((bandFraction(0.1, 100) * 100).toFixed(2)).toBe('68.03')
    expect((bandFraction(0.1, 1000) * 100).toFixed(2)).toBe('99.85')
    expect((bandFraction(0.2, 100) * 100).toFixed(2)).toBe('95.51')
    expect((bandTail(0.1, 100) * 100).toFixed(2)).toBe('31.97')
    expect((bandTail(0.1, 1000) * 100).toFixed(3)).toBe('0.154')
    // One coordinate has standard deviation 1/√d: 0.1 at d = 100 and 0.032 at d = 1000.
    expect((1 / Math.sqrt(100)).toFixed(1)).toBe('0.1')
    expect((1 / Math.sqrt(1000)).toFixed(3)).toBe('0.032')
    expect((bandTail(0.2, 100) * 100).toFixed(2)).toBe('4.49')
    expect(bandTail(0.2, 1000).toExponential(2)).toBe('1.72e-10')
    // The band |x| ≤ 0.1 reaches latitude 5.74°, and |x| ≤ 0.2 reaches 11.54°.
    expect((Math.asin(0.1) * DEG).toFixed(2)).toBe('5.74')
    expect((Math.asin(0.2) * DEG).toFixed(2)).toBe('11.54')
    // A band of half-width exactly 1/√d climbs towards the Gaussian 68.27% from below.
    expect((bandFraction(1 / Math.sqrt(3), 3) * 100).toFixed(2)).toBe('57.74')
    let previous = 0
    for (const d of [2, 3, 4, 5, 7, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 10000, 100000]) {
      const share = bandFraction(1 / Math.sqrt(d), d)
      expect(share).toBeGreaterThan(previous)
      expect(share).toBeLessThan(gaussianBandFraction(1))
      previous = share
    }
    expect(gaussianBandFraction(1) - previous).toBeLessThan(1e-5)
    // Gaussian limit at one and two standard deviations, for comparison with d = 100.
    expect((gaussianBandFraction(1) * 100).toFixed(2)).toBe('68.27')
    expect((gaussianBandFraction(2) * 100).toFixed(2)).toBe('95.45')
  })

  it('never exceeds the bound 2 exp(−d ε²/2), which is vacuous until d ε² passes 2 ln 2', () => {
    let tightest = Infinity
    for (let d = 2; d <= 1200; d += d < 60 ? 1 : 19) {
      for (let i = 1; i < 100; i++) {
        const e = i / 100
        const ratio = tailBound(e, d) / bandTail(e, d)
        expect(ratio).toBeGreaterThan(1)
        tightest = Math.min(tightest, ratio)
      }
    }
    // On this grid the bound is never within a factor of 2 of the exact area.
    expect(tightest).toBeGreaterThan(2)
    expect((tailBound(0.1, 3) * 100).toFixed(0)).toBe('197')
    expect((tailBound(0.1, 100) * 100).toFixed(0)).toBe('121')
    expect((tailBound(0.1, 1000) * 100).toFixed(2)).toBe('1.35')
    expect((tailBound(0.2, 3) * 100).toFixed(0)).toBe('188')
    expect((tailBound(0.2, 100) * 100).toFixed(1)).toBe('27.1')
    expect(tailBound(0.2, 1000).toExponential(2)).toBe('4.12e-9')
    expect(tailBound(Math.sqrt((2 * Math.LN2) / 100), 100)).toBeCloseTo(1, 14)
  })

  it('inverts the band: the half-width that holds a given share', () => {
    // d = 3 is exact, d = 5 solves (3ε − ε³)/2 = 0.9, the rest are mpmath bisections at 30 digits.
    expect(bandHalfWidth(0.9, 3)).toBeCloseTo(0.9, 14)
    expect(bandHalfWidth(0.5, 3)).toBeCloseTo(0.5, 14)
    expect(bandHalfWidth(0.9, 5)).toBeCloseTo(0.7292992756568324, 13)
    expect(bandHalfWidth(0.9, 10)).toBeCloseTo(0.5214043647428, 12)
    expect(bandHalfWidth(0.9, 30)).toBeCloseTo(0.300897649108, 12)
    expect(bandHalfWidth(0.9, 100)).toBeCloseTo(0.1645994880618, 12)
    expect(bandHalfWidth(0.9, 300)).toBeCloseTo(0.09498852990585, 12)
    expect(bandHalfWidth(0.9, 1000)).toBeCloseTo(0.05201864615266, 12)
    expect(bandHalfWidth(0.5, 100)).toBeCloseTo(0.06788170702018, 12)
    expect(bandHalfWidth(0.99, 100)).toBeCloseTo(0.2552218671524, 12)
    expect(bandHalfWidth(0.99, 1000)).toBeCloseTo(0.08138078980648, 12)
    expect(bandHalfWidth(0, 100)).toBe(0)
    expect(bandHalfWidth(1, 100)).toBe(1)
    for (const d of DIMENSIONS) {
      for (const share of [0.5, 0.75, 0.9, 0.99]) expect(bandFraction(bandHalfWidth(share, d), d)).toBeCloseTo(share, 12)
    }
    // ε √d climbs from 1.559 at d = 3 towards the Gaussian quantile 1.645 from above after d = 10.
    expect((bandHalfWidth(0.9, 3) * Math.sqrt(3)).toFixed(3)).toBe('1.559')
    expect((bandHalfWidth(0.9, 100) * 10).toFixed(3)).toBe('1.646')
    expect((bandHalfWidth(0.9, 1000) * Math.sqrt(1000)).toFixed(3)).toBe('1.645')
    expect(gaussianBandQuantile(0.9).toFixed(3)).toBe('1.645')
    expect(Math.abs(bandHalfWidth(0.9, 1e5) * Math.sqrt(1e5) - gaussianBandQuantile(0.9))).toBeLessThan(1e-4)
  })
})

describe('angles, chords and shells', () => {
  it('gives the angle variance ψ₁(d/2)/2 in closed form, by quadrature and by its asymptotic series', () => {
    expect(angleVariance(2)).toBeCloseTo(Math.PI ** 2 / 12, 14)
    expect(angleVariance(3)).toBeCloseTo(Math.PI ** 2 / 4 - 2, 14)
    expect(angleVariance(4)).toBeCloseTo(Math.PI ** 2 / 12 - 0.5, 14)
    // mpmath polygamma(1, d/2)/2.
    expect(angleVariance(100)).toBeCloseTo(0.010100666613348562, 14)
    expect(angleVariance(1000)).toBeCloseTo(0.0010010006666661333, 14)
    for (const d of [3, 10, 100, 1000]) {
      const variance = simpson(t => (t - Math.PI / 2) ** 2 * angleDensity(t, d), 0, Math.PI, 20000)
      expect(variance / angleVariance(d)).toBeCloseTo(1, 8)
      expect(simpson(t => angleDensity(t, d), 0, Math.PI, 20000)).toBeCloseTo(1, 9)
      expect(simpson(t => t * angleDensity(t, d), 0, Math.PI, 20000)).toBeCloseTo(Math.PI / 2, 9)
    }
    // ψ₁(z) = 1/z + 1/(2z²) + 1/(6z³) − 1/(30z⁵) + …, so the variance is 1/d + 1/d² + O(d⁻³).
    for (const d of [100, 300, 1000]) {
      const z = d / 2
      expect(angleVariance(d)).toBeCloseTo((1 / z + 1 / (2 * z * z) + 1 / (6 * z ** 3) - 1 / (30 * z ** 5)) / 2, 13)
      expect(Math.abs(angleVariance(d) - (1 / d + 1 / d ** 2))).toBeLessThan(1 / d ** 3)
    }
  })

  it('pins the standard deviations of the angle that the essay quotes', () => {
    expect((angleSd(3) * DEG).toFixed(2)).toBe('39.17')
    expect((angleSd(100) * DEG).toFixed(2)).toBe('5.76')
    expect((angleSd(1000) * DEG).toFixed(2)).toBe('1.81')
    expect((DEG / Math.sqrt(3)).toFixed(2)).toBe('33.08')
    expect((DEG / Math.sqrt(100)).toFixed(2)).toBe('5.73')
    expect((DEG / Math.sqrt(1000)).toFixed(2)).toBe('1.81')
    expect(angleSd(100)).toBeCloseTo(0.100502072682, 12)
    expect(angleSd(1000)).toBeCloseTo(0.0316385945748, 12)
    // Always a little wider than 1/√d: by 18% at d = 3 and 0.5% at d = 100.
    for (const d of DIMENSIONS) expect(angleSd(d) * Math.sqrt(d)).toBeGreaterThan(1)
    expect((angleSd(3) * Math.sqrt(3)).toFixed(3)).toBe('1.184')
    expect((angleSd(100) * 10).toFixed(3)).toBe('1.005')
  })

  it('has an exact distribution function for the angle', () => {
    for (const d of [3, 10, 100]) {
      expect(angleCdf(0, d)).toBe(0)
      expect(angleCdf(Math.PI, d)).toBe(1)
      expect(angleCdf(Math.PI / 2, d)).toBeCloseTo(0.5, 14)
      for (const t of [0.6, 1.2, 1.5, 1.7, 2.4]) {
        expect(angleCdf(t, d)).toBeCloseTo(simpson(u => angleDensity(u, d), 0, t, 8000), 9)
        expect(angleCdf(t, d) + angleCdf(Math.PI - t, d)).toBeCloseTo(1, 13)
      }
    }
    // On the ordinary sphere the angle to a fixed pole has distribution (1 − cos θ)/2.
    expect(angleCdf(1, 3)).toBeCloseTo((1 - Math.cos(1)) / 2, 14)
  })

  it('gives the mean and spread of the chord distance between two random points', () => {
    expect(chordMean(2)).toBeCloseTo(4 / Math.PI, 13)
    expect(chordMean(3)).toBeCloseTo(4 / 3, 13)
    expect(chordSd(3)).toBeCloseTo(Math.sqrt(2) / 3, 12)
    expect(chordMean(100)).toBeCloseTo(1.4124291190652298, 11)
    expect(chordMean(1000)).toBeCloseTo(1.4140366198460699, 10)
    expect(chordSd(100)).toBeCloseTo(0.07102100827655851, 9)
    expect(chordSd(1000)).toBeCloseTo(0.02237046567019779, 8)
    expect(simpson(t => 2 * Math.sin(t / 2) * angleDensity(t, 100), 0, Math.PI, 20000)).toBeCloseTo(chordMean(100), 9)
    // E[D²] = 2 exactly, since D² = 2 − 2 cos θ and the cosine has mean 0.
    expect(simpson(t => (2 - 2 * Math.cos(t)) * angleDensity(t, 100), 0, Math.PI, 20000)).toBeCloseTo(2, 9)
    // As printed: 1.4140 ± 0.0224 at d = 1000, with the spread close to 1/√(2d).
    expect(chordMean(1000).toFixed(4)).toBe('1.4140')
    expect(chordSd(1000).toFixed(4)).toBe('0.0224')
    expect(chordSd(1000) * Math.sqrt(2000)).toBeCloseTo(1, 2)
    expect(chordMean(1000)).toBeLessThan(Math.SQRT2)
  })

  it('puts the ball in its outer shell: 1 − (1 − δ)^d, against radial quadrature', () => {
    expect(SHELL_DEPTH).toBe(0.01)
    for (const d of DIMENSIONS) {
      expect(shellFraction(0.01, d)).toBeCloseTo(1 - 0.99 ** d, 13)
      expect(shellFraction(0.01, d)).toBeCloseTo(simpson(r => d * r ** (d - 1), 0.99, 1), 10)
    }
    expect((shellFraction(0.01, 3) * 100).toFixed(2)).toBe('2.97')
    expect((shellFraction(0.01, 100) * 100).toFixed(1)).toBe('63.4')
    expect((shellFraction(0.01, 1000) * 100).toFixed(3)).toBe('99.996')
    expect(shellFraction(0.01, 100)).toBeCloseTo(0.633967658727, 12)
    expect(shellFraction(0, 100)).toBe(0)
    expect(shellFraction(1, 100)).toBe(1)
  })

  it('describes the three-coordinate shadow: RMS radius √(3/d), uniform in the ball at d = 5', () => {
    expect(shadowRms(3)).toBe(1)
    expect(shadowRms(100).toFixed(3)).toBe('0.173')
    expect(shadowRms(1000).toFixed(4)).toBe('0.0548')
    for (const r of [0.1, 0.5, 0.9]) expect(shadowRadiusCdf(r, 5)).toBeCloseTo(r ** 3, 13)
    expect(shadowRadiusCdf(0.99, 3)).toBe(0)
    expect(shadowRadiusCdf(1, 3)).toBe(1)
    // E[r²] = ∫ 2r (1 − F(r)) dr = 3/d.
    for (const d of [5, 30, 100]) expect(simpson(r => 2 * r * (1 - shadowRadiusCdf(r, d)), 0, 1) * d).toBeCloseTo(3, 8)
  })

  it('counts how many nearly perpendicular directions a union bound allows', () => {
    const exact = unionBoundCapacity(bandTail(0.2, 1000))
    const bounded = unionBoundCapacity(tailBound(0.2, 1000))
    expect(exact).toBe(107818)
    expect(bounded).toBe(22026)
    // The defining inequality holds at n and fails at n + 1.
    for (const [n, tail] of [[exact, bandTail(0.2, 1000)], [bounded, tailBound(0.2, 1000)]] as const) {
      expect(((n * (n - 1)) / 2) * tail).toBeLessThan(1)
      expect((((n + 1) * n) / 2) * tail).toBeGreaterThanOrEqual(1)
    }
    // With the bound the condition is n(n − 1) < e²⁰ = 485,165,195.4.
    expect(22026 * 22025).toBeLessThan(Math.exp(20))
    expect(22027 * 22026).toBeGreaterThan(Math.exp(20))
    expect(unionBoundCapacity(0)).toBe(Infinity)
  })
})

describe('the seeded sample', () => {
  it('is deterministic, reproducible from its seed and made of unit vectors', () => {
    const next = mulberry32(SAMPLE_SEED + 3)
    const radius = Math.sqrt(-2 * Math.log(1 - next()))
    const angle = 2 * Math.PI * next()
    const third = Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())
    const norm = Math.hypot(radius * Math.cos(angle), radius * Math.sin(angle), third)
    const first = sphereSample(3).rows[0]
    expect(first[0]).toBeCloseTo((radius * Math.cos(angle)) / norm, 14)
    expect(first[1]).toBeCloseTo((radius * Math.sin(angle)) / norm, 14)
    expect(first[2]).toBeCloseTo(third / norm, 14)
    expect(sphereSample(100)).toBe(sphereSample(100))
    for (const d of DIMENSIONS) {
      const { rows, cosines } = sphereSample(d)
      expect(rows).toHaveLength(MAX_SAMPLE)
      for (const row of rows) {
        expect(row).toHaveLength(d)
        expect(Math.hypot(...row)).toBeCloseTo(1, 12)
      }
      expect(cosines[0]).toBe(1)
      expect(cosines[1]).toBe(cosines[MAX_SAMPLE])
      expect(Math.max(...cosines)).toBeLessThanOrEqual(1)
      expect(Math.min(...cosines)).toBeGreaterThanOrEqual(-1)
    }
    // A smaller sample is the leading rows of the larger one.
    expect(shadowPoints(100, 50)).toEqual(shadowPoints(100, 150).slice(0, 50))
    expect(shadowPoints(3, 150).every(p => Math.abs(Math.hypot(...p) - 1) < 1e-12)).toBe(true)
  })

  it('draws uniformly: 20,000 points pass Kolmogorov–Smirnov tests against the exact laws', () => {
    // Twelve tests at a family-wise 1% level: each at α = 0.01/12, critical value √(−ln(α/2)/2)/√n.
    const critical = Math.sqrt(-Math.log(0.01 / 12 / 2) / 2) / Math.sqrt(20000)
    expect(critical).toBeLessThan(0.014)
    for (const d of [3, 30, 100]) {
      const rows = drawSphereRows(d, 20000, SAMPLE_SEED + d)
      for (const k of [0, 1, 2]) expect(ksStatistic(rows.map(row => row[k]), x => coordinateCdf(x, d))).toBeLessThan(critical)
      // A tilted pole is as good as an axis: 45° between x₁ and x₂.
      expect(ksStatistic(rows.map(row => (row[0] + row[1]) / Math.SQRT2), x => coordinateCdf(x, d))).toBeLessThan(critical)
    }
  })

  it('keeps the 150 points the Lab draws consistent with the exact laws', () => {
    // 36 tests on the Lab's own sample at a family-wise 1% level (Bonferroni): each at α = 0.01/36.
    const critical = Math.sqrt(-Math.log(0.01 / 36 / 2) / 2) / Math.sqrt(MAX_SAMPLE)
    expect(critical).toBeLessThan(0.18)
    for (const d of DIMENSIONS) {
      const { rows } = sphereSample(d)
      for (const k of [0, 1, 2]) expect(ksStatistic(rows.map(row => row[k]), x => coordinateCdf(x, d))).toBeLessThan(critical)
      expect(ksStatistic(rows.map(row => (row[0] + row[1]) / Math.SQRT2), x => coordinateCdf(x, d))).toBeLessThan(critical)
      if (d > 3) expect(ksStatistic(rows.map(row => Math.hypot(row[0], row[1], row[2])), r => shadowRadiusCdf(r, d))).toBeLessThan(critical)
    }
    // Archimedes: at d = 3 each coordinate is uniform on [−1, 1]; at d = 5 the shadow is uniform in the ball.
    expect(ksStatistic(sphereSample(3).rows.map(row => row[0]), x => (x + 1) / 2)).toBeLessThan(critical)
    expect(ksStatistic(sphereSample(5).rows.map(row => Math.hypot(row[0], row[1], row[2]) ** 3), u => u)).toBeLessThan(critical)
  })

  it('reproduces the exact spread of pairwise angles to a few percent', () => {
    for (const d of DIMENSIONS) {
      for (const count of SAMPLE_COUNTS) {
        const histogram = angleHistogram(d, count)
        expect(histogram.pairs).toBe((count * (count - 1)) / 2)
        expect(histogram.counts).toHaveLength(ANGLE_BINS)
        expect(histogram.counts.reduce((sum, value) => sum + value, 0)).toBe(histogram.pairs)
        expect(histogram.exact.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 12)
        expect(Math.abs(histogram.meanDeg - 90)).toBeLessThan(1.5)
        expect(histogram.sdDeg / (angleSd(d) * DEG)).toBeGreaterThan(0.95)
        expect(histogram.sdDeg / (angleSd(d) * DEG)).toBeLessThan(1.07)
      }
      const full = angleHistogram(d, MAX_SAMPLE)
      full.counts.forEach((value, bin) => expect(Math.abs(value / full.pairs - full.exact[bin])).toBeLessThan(0.03))
    }
    // As printed: 11,175 pairs among 150 points, spread 5.81° at d = 100 and 1.79° at d = 1000.
    expect(angleHistogram(100, 150).pairs).toBe(11175)
    expect(angleHistogram(100, 150).sdDeg.toFixed(2)).toBe('5.81')
    expect(angleHistogram(1000, 150).sdDeg.toFixed(2)).toBe('1.79')
    expect(angleHistogram(3, 150).sdDeg.toFixed(2)).toBe('38.94')
  })

  it('loses the contrast between nearest and farthest neighbours as d grows', () => {
    for (const count of SAMPLE_COUNTS) {
      const contrasts = DIMENSIONS.map(d => neighbourContrast(d, count).contrast)
      for (let i = 1; i < contrasts.length; i++) expect(contrasts[i]).toBeLessThan(contrasts[i - 1])
    }
    // Independent route: Euclidean distances between the rows themselves, not through the cached cosines.
    for (const d of DIMENSIONS) {
      const { rows } = sphereSample(d)
      const distances = rows.slice(1).map(row => Math.sqrt(row.reduce((sum, value, k) => sum + (value - rows[0][k]) ** 2, 0)))
      const result = neighbourContrast(d, MAX_SAMPLE)
      expect(result.nearest).toBeCloseTo(Math.min(...distances), 10)
      expect(result.farthest).toBeCloseTo(Math.max(...distances), 10)
      expect(result.contrast).toBeCloseTo((Math.max(...distances) - Math.min(...distances)) / Math.min(...distances), 9)
      expect(2 * Math.sin(result.nearestDeg / DEG / 2)).toBeCloseTo(result.nearest, 10)
      expect(2 * Math.sin(result.farthestDeg / DEG / 2)).toBeCloseTo(result.farthest, 10)
    }
    const at = (d: number) => neighbourContrast(d, 150)
    expect([at(3).nearest.toFixed(3), at(3).farthest.toFixed(3), at(3).contrast.toFixed(1)]).toEqual(['0.069', '1.993', '27.9'])
    expect([at(100).nearest.toFixed(3), at(100).farthest.toFixed(3), at(100).contrast.toFixed(3)]).toEqual(['1.236', '1.603', '0.297'])
    expect([at(1000).nearest.toFixed(3), at(1000).farthest.toFixed(3), at(1000).contrast.toFixed(3)]).toEqual(['1.349', '1.459', '0.082'])
    expect(DIMENSIONS.map(d => at(d).contrast.toFixed(3))).toEqual(['27.916', '5.221', '1.659', '0.543', '0.297', '0.167', '0.082'])
    expect([at(100).nearestDeg.toFixed(1), at(100).farthestDeg.toFixed(1)]).toEqual(['76.3', '106.5'])
  })
})

describe('the pole of the band and the assembled state', () => {
  it('turns the pole through x₁, x₂ and x₃ along great circles', () => {
    expect(poleDirection(0)).toEqual([1, 0, 0])
    const close = (actual: number[], expected: number[]) => actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 12))
    close(poleDirection(1 / 6), [Math.SQRT1_2, Math.SQRT1_2, 0])
    close(poleDirection(1 / 3), [0, 1, 0])
    close(poleDirection(1 / 2), [0, Math.SQRT1_2, Math.SQRT1_2])
    close(poleDirection(2 / 3), [0, 0, 1])
    close(poleDirection(5 / 6), [Math.SQRT1_2, 0, Math.SQRT1_2])
    close(poleDirection(1), [1, 0, 0])
    close(poleDirection(-2), [1, 0, 0])
    close(poleDirection(7), [1, 0, 0])
    for (let i = 0; i <= 300; i++) {
      const here = poleDirection(i / 300)
      expect(Math.hypot(...here)).toBeCloseTo(1, 13)
      if (i > 0) {
        const before = poleDirection((i - 1) / 300)
        expect(Math.hypot(here[0] - before[0], here[1] - before[1], here[2] - before[2])).toBeLessThan(0.016)
      }
    }
  })

  it('assembles the entry frame the Lab opens on', () => {
    const state = sphereState({ dim: 100, share: 90, count: 150 }, ENTRY_FRACTION)
    expect(ENTRY_FRACTION).toBe(0)
    expect(state.dim).toBe(100)
    expect(state.share).toBe(0.9)
    expect(state.halfWidth.toFixed(4)).toBe('0.1646')
    expect(state.scaledHalfWidth.toFixed(3)).toBe('1.646')
    expect(state.gaussianQuantile.toFixed(3)).toBe('1.645')
    expect(state.bandLatitudeDeg.toFixed(2)).toBe('9.47')
    expect(state.tail).toBeCloseTo(0.1, 12)
    expect((state.tailBound * 100).toFixed(1)).toBe('51.6')
    expect(state.tailBound).toBeCloseTo(2 * Math.exp(-50 * state.halfWidth ** 2), 14)
    expect(state.coordinateSd).toBe(0.1)
    expect(state.shadowRms.toFixed(3)).toBe('0.173')
    expect(state.angleSdDeg.toFixed(2)).toBe('5.76')
    expect(state.inverseRootDeg.toFixed(2)).toBe('5.73')
    expect((state.shell * 100).toFixed(1)).toBe('63.4')
    expect(state.countSd.toFixed(2)).toBe('3.67')
    expect(state.pole).toEqual([1, 0, 0])
    expect(state.shadow).toHaveLength(150)
    expect(state.insideCount).toBe(129)
    expect(state.inside.filter(Boolean)).toHaveLength(129)
    state.heights.forEach((height, i) => {
      expect(height).toBe(state.shadow[i][0])
      expect(state.inside[i]).toBe(Math.abs(height) <= state.halfWidth)
    })
    // The same band about three other poles.
    expect([1 / 6, 1 / 3, 2 / 3].map(f => sphereState({ dim: 100, share: 90, count: 150 }, f).insideCount)).toEqual([139, 144, 133])
    expect(sphereState({ dim: 100, share: 90, count: 150 }, 1).insideCount).toBe(129)
  })

  it('keeps the count inside the band within binomial scatter for every dimension and pole', () => {
    for (const d of DIMENSIONS) {
      for (const count of SAMPLE_COUNTS) {
        for (const share of [50, 90, 99]) {
          for (let i = 0; i <= 12; i++) {
            const state = sphereState({ dim: d, share, count }, i / 12)
            expect(Math.abs(state.insideCount - count * state.share)).toBeLessThan(4 * state.countSd + 1)
          }
        }
      }
    }
  })

  it('pins the presets and snaps or clamps controls that are off their steps', () => {
    const archimedes = sphereState({ dim: 3, share: 90, count: 150 })
    expect(archimedes.halfWidth).toBeCloseTo(0.9, 14)
    expect(archimedes.insideCount).toBe(140)
    expect((archimedes.tailBound * 100).toFixed(1)).toBe('59.3')
    expect(archimedes.shadowRms).toBe(1)
    const ball = sphereState({ dim: 5, share: 90, count: 150 })
    expect(ball.halfWidth.toFixed(4)).toBe('0.7293')
    expect(ball.insideCount).toBe(131)
    expect(ball.shadowRms.toFixed(3)).toBe('0.775')
    const half = sphereState({ dim: 100, share: 50, count: 150 })
    expect(half.halfWidth.toFixed(4)).toBe('0.0679')
    expect(half.scaledHalfWidth.toFixed(3)).toBe('0.679')
    expect(half.insideCount).toBe(79)
    expect((half.tailBound * 100).toFixed(1)).toBe('158.8')
    const embedding = sphereState({ dim: 1000, share: 99, count: 150 })
    expect(embedding.halfWidth.toFixed(4)).toBe('0.0814')
    expect(embedding.scaledHalfWidth.toFixed(3)).toBe('2.573')
    expect(embedding.insideCount).toBe(148)
    expect((embedding.tailBound * 100).toFixed(1)).toBe('7.3')
    expect(embedding.angleSdDeg.toFixed(2)).toBe('1.81')
    expect(embedding.neighbours.contrast.toFixed(3)).toBe('0.082')
    expect((embedding.shell * 100).toFixed(3)).toBe('99.996')
    expect(sphereState({ dim: 1000, share: 90, count: 150 }).halfWidth.toFixed(4)).toBe('0.0520')
    expect(sphereState({ dim: 100, share: 99, count: 150 }).halfWidth.toFixed(4)).toBe('0.2552')

    expect(nearestDimension(120)).toBe(100)
    expect(nearestDimension(-5)).toBe(3)
    expect(nearestDimension(1e9)).toBe(1000)
    expect(nearestCount(90)).toBe(100)
    const clamped = sphereState({ dim: 97, share: 120, count: 149 }, 3)
    expect([clamped.dim, clamped.sharePercent, clamped.count, clamped.fraction]).toEqual([100, 99, 150, 1])
    expect(sphereState({ dim: 100, share: 10, count: 150 }).sharePercent).toBe(50)
  })
})
